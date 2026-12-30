<?php
// Spielstände je Benutzer auf bis zu fünf Plätzen (gzip-komprimiert), mit Revision je Platz gegen Überschreiben
// von anderen Geräten. Gelöschte Plätze werden beim nächsten Speichern mit Revision 1 neu angelegt.
declare(strict_types=1);

namespace App;

final class Saves
{
    public const MAX_BYTES = 4 * 1024 * 1024; // Spielstände sind typischerweise 5–300 KB
    public const SLOTS = 5;
    public const MAX_INFO = 600;              // kurze Beschreibung für die Auswahlliste (JSON vom Spiel)
    private const KEEP_HISTORY = 10;
    private const HISTORY_EVERY_SECONDS = 1800;

    public static function validSlot(mixed $slot): bool
    {
        return is_int($slot) && $slot >= 1 && $slot <= self::SLOTS;
    }

    /** alle belegten Plätze (ohne Daten) */
    public static function list(int $uid): array
    {
        $st = Db::pdo()->prepare('SELECT slot, rev, size, info, game_version, updated_at FROM save_slots WHERE user_id = ? ORDER BY slot');
        $st->execute([$uid]);
        return array_map(static fn (array $r) => self::metaRow($r), $st->fetchAll());
    }

    public static function meta(int $uid, int $slot = 1): ?array
    {
        $st = Db::pdo()->prepare('SELECT slot, rev, size, info, game_version, updated_at FROM save_slots WHERE user_id = ? AND slot = ?');
        $st->execute([$uid, $slot]);
        $r = $st->fetch();
        return $r ? self::metaRow($r) : null;
    }

    private static function metaRow(array $r): array
    {
        return ['slot' => (int) $r['slot'], 'rev' => (int) $r['rev'], 'size' => (int) $r['size'], 'info' => $r['info'], 'version' => $r['game_version'], 'updated_at' => $r['updated_at']];
    }

    public static function load(int $uid, int $slot = 1): ?array
    {
        $st = Db::pdo()->prepare('SELECT slot, rev, data, info, game_version, updated_at FROM save_slots WHERE user_id = ? AND slot = ?');
        $st->execute([$uid, $slot]);
        $r = $st->fetch();
        if (!$r) {
            return null;
        }
        $data = gzdecode($r['data']);
        return ['slot' => (int) $r['slot'], 'rev' => (int) $r['rev'], 'info' => $r['info'], 'version' => $r['game_version'], 'updated_at' => $r['updated_at'], 'data' => $data === false ? '' : $data];
    }

    /** Spielstand prüfen: JSON-Objekt im Spielstandformat */
    public static function valid(string $data): bool
    {
        if ($data === '' || strlen($data) > self::MAX_BYTES) {
            return false;
        }
        $o = json_decode($data, true, 64);
        return is_array($o) && ($o['format'] ?? null) === 'gipfelglueck';
    }

    /**
     * Speichern. $base = zuletzt bekannte Revision des Geräts (null = noch keine), 'force' = überschreiben.
     * $sent = Prüfsummen (SHA-256) der Stände, die dieses Gerät zuletzt hochgeladen hat: Ging nur die Antwort verloren
     * (App geschlossen, Funkloch), kennt das Gerät seine eigene Revision nicht. Liegt genau so ein Stand auf dem Platz,
     * hat kein anderes Gerät dazwischen gespeichert – dann ist es kein Konflikt.
     * @param list<string> $sent
     * @return array{ok: bool, rev: int, updated_at: string}
     */
    public static function store(int $uid, int $slot, string $data, int|string|null $base, string $version, string $info = '', array $sent = []): array
    {
        $pdo = Db::pdo();
        // Komprimieren vor der Schreibsperre: die Sperre gilt für alle Spieler, sie soll nur so kurz wie nötig gehalten werden
        $gz = gzencode($data, 6);
        // BEGIN IMMEDIATE holt die Schreibsperre sofort: Schreibvorgänge laufen nacheinander (andere warten bis
        // busy_timeout), und Revisionsprüfung und Schreiben sind ein Schritt – kein Gerät überschreibt ein anderes
        $pdo->exec('BEGIN IMMEDIATE');
        try {
            $st = $pdo->prepare('SELECT rev, updated_at FROM save_slots WHERE user_id = ? AND slot = ?');
            $st->execute([$uid, $slot]);
            $cur = $st->fetch() ?: null;
            if ($cur && $base !== 'force' && (int) $base !== (int) $cur['rev'] && !self::isOwn($pdo, $uid, $slot, $sent)) {
                $pdo->exec('ROLLBACK');
                return ['ok' => false, 'rev' => (int) $cur['rev'], 'updated_at' => $cur['updated_at']];
            }
            $now = Db::now();
            $rev = $cur ? (int) $cur['rev'] + 1 : 1;
            // ältere Stände gelegentlich als Sicherung behalten
            if ($cur) {
                $last = $pdo->prepare('SELECT saved_at FROM save_slot_history WHERE user_id = ? AND slot = ? ORDER BY id DESC LIMIT 1');
                $last->execute([$uid, $slot]);
                $lastAt = $last->fetchColumn();
                if ($lastAt === false || strtotime($now) - strtotime((string) $lastAt) >= self::HISTORY_EVERY_SECONDS) {
                    // direkt in der Datenbank kopieren, ohne den alten Stand erst nach PHP zu laden
                    $pdo->prepare('INSERT INTO save_slot_history (user_id, slot, rev, data, game_version, saved_at)
                        SELECT user_id, slot, rev, data, game_version, updated_at FROM save_slots WHERE user_id = ? AND slot = ?')
                        ->execute([$uid, $slot]);
                    $pdo->prepare('DELETE FROM save_slot_history WHERE user_id = ? AND slot = ? AND id NOT IN (SELECT id FROM save_slot_history WHERE user_id = ? AND slot = ? ORDER BY id DESC LIMIT ' . self::KEEP_HISTORY . ')')
                        ->execute([$uid, $slot, $uid, $slot]);
                }
            }
            $up = $pdo->prepare('INSERT INTO save_slots (user_id, slot, rev, data, size, info, game_version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, slot) DO UPDATE SET rev = excluded.rev, data = excluded.data, size = excluded.size, info = excluded.info, game_version = excluded.game_version, updated_at = excluded.updated_at');
            $up->bindValue(1, $uid, \PDO::PARAM_INT);
            $up->bindValue(2, $slot, \PDO::PARAM_INT);
            $up->bindValue(3, $rev, \PDO::PARAM_INT);
            $up->bindValue(4, $gz, \PDO::PARAM_LOB);
            $up->bindValue(5, strlen($data), \PDO::PARAM_INT);
            $up->bindValue(6, mb_substr($info, 0, self::MAX_INFO));
            $up->bindValue(7, substr($version, 0, 20));
            $up->bindValue(8, $now);
            $up->execute();
            $pdo->exec('COMMIT');
            return ['ok' => true, 'rev' => $rev, 'updated_at' => $now];
        } catch (\Throwable $e) {
            $pdo->exec('ROLLBACK');
            throw $e;
        }
    }

    /** Stammt der gespeicherte Stand von diesem Gerät? (nur bei abweichender Revision gefragt, also selten) */
    private static function isOwn(\PDO $pdo, int $uid, int $slot, array $sent): bool
    {
        if ($sent === []) {
            return false;
        }
        $st = $pdo->prepare('SELECT data FROM save_slots WHERE user_id = ? AND slot = ?');
        $st->execute([$uid, $slot]);
        $data = gzdecode((string) $st->fetchColumn());
        return $data !== false && in_array(hash('sha256', $data), $sent, true);
    }

    /** Platz löschen (die Sicherungen bleiben erhalten). Mit $base nur, wenn der Stand noch dieser Revision entspricht. */
    public static function delete(int $uid, int $slot, ?int $base = null): bool
    {
        $pdo = Db::pdo();
        if ($base === null) {
            $st = $pdo->prepare('DELETE FROM save_slots WHERE user_id = ? AND slot = ?');
            $st->execute([$uid, $slot]);
        } else {
            $st = $pdo->prepare('DELETE FROM save_slots WHERE user_id = ? AND slot = ? AND rev = ?');
            $st->execute([$uid, $slot, $base]);
        }
        return $st->rowCount() > 0;
    }
}
