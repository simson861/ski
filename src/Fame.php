<?php
// Hall of Fame: je Spieler und Gebiet die Bestwerte aus Karriere-Spielen. Angezeigt wird nur der Vorname mit
// Anfangsbuchstaben des Nachnamens; wer nicht erscheinen möchte, blendet sich aus (fame_prefs).
declare(strict_types=1);

namespace App;

final class Fame
{
    private const PER_MAP = 50;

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
        if ($km <= 0 && $lifts <= 0) {
            return false;
        }
        $st = Db::pdo()->prepare('INSERT INTO fame (user_id, map, piste_km, lifts, guests, rating, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, map) DO UPDATE SET piste_km = MAX(piste_km, excluded.piste_km), lifts = MAX(lifts, excluded.lifts),
              guests = MAX(guests, excluded.guests), rating = MAX(rating, excluded.rating), updated_at = excluded.updated_at');
        $st->execute([$uid, $f['map'], $km, $lifts, $guests, $rating, Db::now()]);
        return true;
    }

    /** Ranglisten je Gebiet (nach Pistenkilometern), ausgeblendete Spieler nur für sich selbst sichtbar */
    public static function board(int $uid): array
    {
        $st = Db::pdo()->prepare('SELECT f.user_id, f.map, f.piste_km, f.lifts, f.guests, f.rating, u.name, COALESCE(p.hidden, 0) AS hidden
            FROM fame f JOIN users u ON u.id = f.user_id LEFT JOIN fame_prefs p ON p.user_id = f.user_id
            WHERE COALESCE(p.hidden, 0) = 0 OR f.user_id = ? ORDER BY f.map, f.piste_km DESC');
        $st->execute([$uid]);
        $maps = [];
        foreach ($st->fetchAll() as $r) {
            if (count($maps[$r['map']] ?? []) >= self::PER_MAP && (int) $r['user_id'] !== $uid) {
                continue;
            }
            $maps[$r['map']][] = [
                'uid' => (int) $r['user_id'], 'name' => self::shortName((string) $r['name']), 'km' => (float) $r['piste_km'], 'lifts' => (int) $r['lifts'],
                'guests' => (int) $r['guests'], 'rating' => (float) $r['rating'], 'me' => (int) $r['user_id'] === $uid, 'hidden' => (bool) $r['hidden'],
            ];
        }
        return $maps;
    }

    /**
     * Skigebiet eines Spielers zum Ansehen: der Karriere-Spielstand auf diesem Gebiet mit den meisten Pistenkilometern.
     * Nur für Spieler mit Hall-of-Fame-Eintrag auf diesem Gebiet, die sich nicht ausgeblendet haben.
     * @return array{name: string, data: string, slot: int}|null
     */
    public static function viewSave(int $viewer, int $owner, string $map): ?array
    {
        if (!preg_match('/^[a-z0-9_-]{1,32}$/', $map) || ($owner !== $viewer && self::hidden($owner))) {
            return null;
        }
        $pdo = Db::pdo();
        $st = $pdo->prepare('SELECT u.name FROM fame f JOIN users u ON u.id = f.user_id WHERE f.user_id = ? AND f.map = ?');
        $st->execute([$owner, $map]);
        $name = $st->fetchColumn();
        if ($name === false) {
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
        return $s ? ['name' => self::shortName((string) $name), 'data' => $s['data'], 'slot' => $best] : null;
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
