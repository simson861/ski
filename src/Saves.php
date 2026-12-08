<?php
// Spielstände je Benutzer (gzip-komprimiert), mit Revision gegen Überschreiben von anderen Geräten
declare(strict_types=1);

namespace App;

final class Saves
{
    public const MAX_BYTES = 4 * 1024 * 1024; // Spielstände sind typischerweise 5–300 KB
    private const KEEP_HISTORY = 10;
    private const HISTORY_EVERY_SECONDS = 1800;

    public static function meta(int $uid): ?array
    {
        $st = Db::pdo()->prepare('SELECT rev, size, game_version, updated_at FROM saves WHERE user_id = ?');
        $st->execute([$uid]);
        $r = $st->fetch();
        return $r ? ['rev' => (int) $r['rev'], 'size' => (int) $r['size'], 'version' => $r['game_version'], 'updated_at' => $r['updated_at']] : null;
    }

    public static function load(int $uid): ?array
    {
        $st = Db::pdo()->prepare('SELECT rev, data, game_version, updated_at FROM saves WHERE user_id = ?');
        $st->execute([$uid]);
        $r = $st->fetch();
        if (!$r) {
            return null;
        }
        $data = gzdecode($r['data']);
        return ['rev' => (int) $r['rev'], 'version' => $r['game_version'], 'updated_at' => $r['updated_at'], 'data' => $data === false ? '' : $data];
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
     * @return array{ok: bool, rev: int, updated_at: string}
     */
    public static function store(int $uid, string $data, int|string|null $base, string $version): array
    {
        $pdo = Db::pdo();
        $pdo->exec('BEGIN IMMEDIATE');
        try {
            $st = $pdo->prepare('SELECT rev, data, game_version, updated_at FROM saves WHERE user_id = ?');
            $st->execute([$uid]);
            $cur = $st->fetch() ?: null;
            if ($cur && $base !== 'force' && (int) $base !== (int) $cur['rev']) {
                $pdo->exec('ROLLBACK');
                return ['ok' => false, 'rev' => (int) $cur['rev'], 'updated_at' => $cur['updated_at']];
            }
            $now = Db::now();
            $rev = $cur ? (int) $cur['rev'] + 1 : 1;
            // ältere Stände gelegentlich als Sicherung behalten
            if ($cur) {
                $last = $pdo->prepare('SELECT saved_at FROM save_history WHERE user_id = ? ORDER BY id DESC LIMIT 1');
                $last->execute([$uid]);
                $lastAt = $last->fetchColumn();
                if ($lastAt === false || strtotime($now) - strtotime((string) $lastAt) >= self::HISTORY_EVERY_SECONDS) {
                    $pdo->prepare('INSERT INTO save_history (user_id, rev, data, game_version, saved_at) VALUES (?, ?, ?, ?, ?)')
                        ->execute([$uid, $cur['rev'], $cur['data'], $cur['game_version'], $cur['updated_at']]);
                    $pdo->prepare('DELETE FROM save_history WHERE user_id = ? AND id NOT IN (SELECT id FROM save_history WHERE user_id = ? ORDER BY id DESC LIMIT ' . self::KEEP_HISTORY . ')')
                        ->execute([$uid, $uid]);
                }
            }
            $gz = gzencode($data, 6);
            $up = $pdo->prepare('INSERT INTO saves (user_id, rev, data, size, game_version, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET rev = excluded.rev, data = excluded.data, size = excluded.size, game_version = excluded.game_version, updated_at = excluded.updated_at');
            $up->bindValue(1, $uid, \PDO::PARAM_INT);
            $up->bindValue(2, $rev, \PDO::PARAM_INT);
            $up->bindValue(3, $gz, \PDO::PARAM_LOB);
            $up->bindValue(4, strlen($data), \PDO::PARAM_INT);
            $up->bindValue(5, substr($version, 0, 20));
            $up->bindValue(6, $now);
            $up->execute();
            $pdo->exec('COMMIT');
            return ['ok' => true, 'rev' => $rev, 'updated_at' => $now];
        } catch (\Throwable $e) {
            $pdo->exec('ROLLBACK');
            throw $e;
        }
    }
}
