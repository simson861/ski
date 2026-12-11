<?php
// Hall of Fame: je Spieler und Gebiet die Bestwerte aus Karriere-Spielen. Angezeigt wird der selbst gewählte Nickname
// (Spieler ohne Nickname: Vorname mit Anfangsbuchstaben des Nachnamens); wer nicht erscheinen möchte, blendet sich aus.
declare(strict_types=1);

namespace App;

final class Fame
{
    private const PER_MAP = 50;
    public const TOP = 50;     // Gesamtliste

    /** Bestwerte übernehmen (je Wert das Maximum). Ungültige Angaben werden ignoriert. */
    public static function record(int $uid, mixed $f): bool
    {
        if (!is_array($f) || !is_string($f['map'] ?? null) || !preg_match('/^[a-z0-9_-]{1,32}$/', $f['map'])) {
            return false;
        }
        $num = static fn ($v, float $max): float => is_int($v) || is_float($v) ? max(0.0, min($max, (float) $v)) : 0.0;
        $km = round($num($f['km'] ?? 0, 1000), 2);
        $lifts = (int) $num($f['lifts'] ?? 0, 500);
        $guests = (int) $num($f['guests'] ?? 0, 200000);
        $rating = round($num($f['rating'] ?? 0, 1), 3);
        $money = (int) $num($f['money'] ?? 0, 1e12); // höchster Kontostand (Schulden zählen als 0)
        if ($km <= 0 && $lifts <= 0) {
            return false;
        }
        $st = Db::pdo()->prepare('INSERT INTO fame (user_id, map, piste_km, lifts, guests, rating, money, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, map) DO UPDATE SET piste_km = MAX(piste_km, excluded.piste_km), lifts = MAX(lifts, excluded.lifts),
              guests = MAX(guests, excluded.guests), rating = MAX(rating, excluded.rating), money = MAX(money, excluded.money), updated_at = excluded.updated_at');
        $st->execute([$uid, $f['map'], $km, $lifts, $guests, $rating, $money, Db::now()]);
        return true;
    }

    /** Ranglisten je Gebiet (nach Pistenkilometern), ausgeblendete Spieler nur für sich selbst sichtbar */
    public static function board(int $uid): array
    {
        $st = Db::pdo()->prepare('SELECT f.user_id, f.map, f.piste_km, f.lifts, f.guests, f.rating, u.name, n.nickname, COALESCE(p.hidden, 0) AS hidden
            FROM fame f JOIN users u ON u.id = f.user_id LEFT JOIN fame_prefs p ON p.user_id = f.user_id LEFT JOIN nicknames n ON n.user_id = f.user_id
            WHERE (COALESCE(p.hidden, 0) = 0 AND f.user_id NOT IN (SELECT user_id FROM user_blocks)) OR f.user_id = ? ORDER BY f.map, f.piste_km DESC');
        $st->execute([$uid]);
        $maps = [];
        foreach ($st->fetchAll() as $r) {
            if (count($maps[$r['map']] ?? []) >= self::PER_MAP && (int) $r['user_id'] !== $uid) {
                continue;
            }
            $maps[$r['map']][] = [
                'uid' => (int) $r['user_id'], 'name' => self::display($r['nickname'], (string) $r['name']), 'km' => (float) $r['piste_km'], 'lifts' => (int) $r['lifts'],
                'guests' => (int) $r['guests'], 'rating' => (float) $r['rating'], 'me' => (int) $r['user_id'] === $uid, 'hidden' => (bool) $r['hidden'],
            ];
        }
        return $maps;
    }

    /**
     * Gesamtliste über alle Gebiete: je Spieler sein bestes Gebiet (meiste Pistenkilometer), die besten TOP.
     * Ausgeblendete Spieler nur für sich selbst. Steht man selbst nicht unter den besten, kommt der eigene Platz als 'me'.
     * @return array{top: list<array>, me: ?array}
     */
    public static function top(int $uid): array
    {
        $st = Db::pdo()->prepare('SELECT * FROM (
              SELECT f.user_id, f.map, f.piste_km, f.lifts, f.guests, f.rating, f.money, u.name, n.nickname, COALESCE(p.hidden, 0) AS hidden,
                ROW_NUMBER() OVER (PARTITION BY f.user_id ORDER BY f.piste_km DESC, f.money DESC, f.updated_at DESC) AS best
              FROM fame f JOIN users u ON u.id = f.user_id LEFT JOIN fame_prefs p ON p.user_id = f.user_id LEFT JOIN nicknames n ON n.user_id = f.user_id
              WHERE (COALESCE(p.hidden, 0) = 0 AND f.user_id NOT IN (SELECT user_id FROM user_blocks)) OR f.user_id = ?
            ) WHERE best = 1 ORDER BY piste_km DESC, money DESC, user_id');
        $st->execute([$uid]);
        $top = [];
        $me = null;
        $meInTop = false;
        foreach ($st->fetchAll() as $i => $r) {
            $isMe = (int) $r['user_id'] === $uid;
            $meInTop = $meInTop || ($isMe && $i < self::TOP);
            $e = [
                'rank' => $i + 1, 'uid' => (int) $r['user_id'], 'name' => self::display($r['nickname'], (string) $r['name']), 'map' => $r['map'],
                'km' => (float) $r['piste_km'], 'money' => (int) $r['money'], 'lifts' => (int) $r['lifts'], 'guests' => (int) $r['guests'],
                'rating' => (float) $r['rating'], 'me' => $isMe, 'hidden' => (bool) $r['hidden'],
            ];
            if ($i < self::TOP) {
                $top[] = $e;
            } elseif ($isMe) {
                $me = $e;
                break;
            }
            if ($i >= self::TOP - 1 && $meInTop) {
                break;
            }
        }
        return ['top' => $top, 'me' => $me];
    }

    /**
     * Skigebiet eines Spielers zum Ansehen: der Karriere-Spielstand auf diesem Gebiet mit den meisten Pistenkilometern.
     * Nur für Spieler mit Hall-of-Fame-Eintrag auf diesem Gebiet, die sich nicht ausgeblendet haben.
     * @return array{name: string, data: string, slot: int}|null
     */
    public static function viewSave(int $viewer, int $owner, string $map): ?array
    {
        if (!preg_match('/^[a-z0-9_-]{1,32}$/', $map) || ($owner !== $viewer && (self::hidden($owner) || Admin::blocked($owner) !== null))) {
            return null;
        }
        $pdo = Db::pdo();
        $st = $pdo->prepare('SELECT u.name, n.nickname FROM fame f JOIN users u ON u.id = f.user_id LEFT JOIN nicknames n ON n.user_id = f.user_id WHERE f.user_id = ? AND f.map = ?');
        $st->execute([$owner, $map]);
        $who = $st->fetch();
        if ($who === false) {
            return null;
        }
        $best = null;
        $bestKm = -1.0;
        $st = $pdo->prepare('SELECT slot, info FROM save_slots WHERE user_id = ?');
        $st->execute([$owner]);
        foreach ($st->fetchAll() as $r) {
            $info = json_decode((string) $r['info'], true);
            if (!is_array($info) || ($info['mode'] ?? '') !== 'karriere' || (($info['map'] ?? null) ?: 'fantasie') !== $map) {
                continue;
            }
            $km = is_numeric($info['km'] ?? null) ? (float) $info['km'] : 0.0;
            if ($km > $bestKm) {
                $bestKm = $km;
                $best = (int) $r['slot'];
            }
        }
        if ($best === null) {
            return null;
        }
        $s = Saves::load($owner, $best);
        return $s ? ['name' => self::display($who['nickname'], (string) $who['name']), 'data' => $s['data'], 'slot' => $best] : null;
    }

    /** Anzeigename: Nickname, sonst (noch nicht gewählt) der gekürzte Name aus dem Google-Konto */
    private static function display(mixed $nickname, string $name): string
    {
        return is_string($nickname) && $nickname !== '' ? $nickname : self::shortName($name);
    }

    // ---------- Nickname ----------

    /** Wörter, die in keinem Nickname vorkommen dürfen (auch als Teil, nach Vereinfachung von 4→a, 0→o usw.) */
    private const BLOCKED = ['admin', 'moderator', 'pistengaudi', 'anonym', 'arsch', 'fick', 'fotze', 'hure', 'nutte', 'wichs', 'schlampe', 'spast',
        'missgeburt', 'hurensohn', 'nazi', 'hitler', 'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'nigg', 'neger', 'porn', 'penis', 'vagina', 'titte', 'kanake', 'schwuchtel'];

    /** Vergleichsschlüssel: kleingeschrieben, nur Buchstaben und Ziffern */
    public static function nickKey(string $nick): string
    {
        return (string) preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower($nick));
    }

    /** Prüft einen Nickname; liefert den bereinigten Namen oder einen Fehlercode (Präfix „!“) */
    public static function cleanNickname(mixed $in): string
    {
        if (!is_string($in)) {
            return '!ungueltig';
        }
        $nick = trim((string) preg_replace('/\s+/u', ' ', $in));
        $len = mb_strlen($nick);
        if ($len < 3 || $len > 20) {
            return '!laenge';
        }
        // Buchstaben, Ziffern, Leerzeichen und . _ - ; Anfang und Ende Buchstabe oder Ziffer
        if (!preg_match('/^[\p{L}\p{N}](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}])?$/u', $nick) || preg_match('/[ ._-]{2}/', $nick)) {
            return '!zeichen';
        }
        $key = self::nickKey($nick);
        $plain = strtr($key, ['0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't', '8' => 'b', '@' => 'a']);
        foreach (self::BLOCKED as $w) {
            if (str_contains($plain, $w) || str_contains($key, $w)) {
                return '!wort';
            }
        }
        return mb_strlen($key) >= 3 ? $nick : '!zeichen';
    }

    public static function nickname(int $uid): ?string
    {
        $st = Db::pdo()->prepare('SELECT nickname FROM nicknames WHERE user_id = ?');
        $st->execute([$uid]);
        $n = $st->fetchColumn();
        return $n === false ? null : (string) $n;
    }

    /** Nickname setzen; ok oder Fehlercode (laenge, zeichen, wort, vergeben) */
    public static function setNickname(int $uid, mixed $in): array
    {
        $nick = self::cleanNickname($in);
        if (str_starts_with($nick, '!')) {
            return ['ok' => false, 'error' => substr($nick, 1)];
        }
        $key = self::nickKey($nick);
        $st = Db::pdo()->prepare('SELECT user_id FROM nicknames WHERE nick_key = ?');
        $st->execute([$key]);
        $owner = $st->fetchColumn();
        if ($owner !== false && (int) $owner !== $uid) {
            return ['ok' => false, 'error' => 'vergeben'];
        }
        try {
            Db::pdo()->prepare('INSERT INTO nicknames (user_id, nickname, nick_key, updated_at) VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET nickname = excluded.nickname, nick_key = excluded.nick_key, updated_at = excluded.updated_at')
                ->execute([$uid, $nick, $key, Db::now()]);
        } catch (\PDOException $e) {
            return ['ok' => false, 'error' => 'vergeben']; // gleichzeitig von jemand anderem gewählt
        }
        return ['ok' => true, 'nickname' => $nick];
    }

    /** „Anna Berger“ → „Anna B.“ */
    public static function shortName(string $name): string
    {
        $parts = preg_split('/\s+/u', trim($name)) ?: [];
        $parts = array_values(array_filter($parts, static fn ($p) => $p !== ''));
        if (!$parts) {
            return 'Anonym';
        }
        $first = mb_substr($parts[0], 0, 20);
        return count($parts) > 1 ? $first . ' ' . mb_strtoupper(mb_substr($parts[count($parts) - 1], 0, 1)) . '.' : $first;
    }

    public static function hidden(int $uid): bool
    {
        $st = Db::pdo()->prepare('SELECT hidden FROM fame_prefs WHERE user_id = ?');
        $st->execute([$uid]);
        return (bool) $st->fetchColumn();
    }

    public static function setHidden(int $uid, bool $hidden): void
    {
        Db::pdo()->prepare('INSERT INTO fame_prefs (user_id, hidden) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET hidden = excluded.hidden')
            ->execute([$uid, $hidden ? 1 : 0]);
    }
}
