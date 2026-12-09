<?php
// Admin-Bereich: Übersicht aller Benutzer mit Spielständen, Benutzer sperren und entsperren.
// Admins sind die Google-Konten in ADMIN_EMAILS (Umgebungsvariable, kommagetrennt).
declare(strict_types=1);

namespace App;

final class Admin
{
    public static function isAdmin(string $email): bool
    {
        return $email !== '' && in_array(strtolower($email), Config::list('ADMIN_EMAILS'), true);
    }

    public static function blocked(int $uid): ?array
    {
        $st = Db::pdo()->prepare('SELECT reason, blocked_at FROM user_blocks WHERE user_id = ?');
        $st->execute([$uid]);
        $r = $st->fetch();
        return $r ? ['reason' => (string) $r['reason'], 'at' => (string) $r['blocked_at']] : null;
    }

    /** Sperren oder entsperren; Admins lassen sich nicht sperren. Gibt null oder einen Fehlercode zurück. */
    public static function setBlocked(int $adminId, int $uid, bool $blocked, string $reason = ''): ?string
    {
        $pdo = Db::pdo();
        $st = $pdo->prepare('SELECT email FROM users WHERE id = ?');
        $st->execute([$uid]);
        $email = $st->fetchColumn();
        if ($email === false) {
            return 'unbekannt';
        }
        if ($blocked && (self::isAdmin((string) $email) || $uid === $adminId)) {
            return 'admin';
        }
        if ($blocked) {
            $pdo->prepare('INSERT INTO user_blocks (user_id, reason, blocked_at, blocked_by) VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET reason = excluded.reason, blocked_at = excluded.blocked_at, blocked_by = excluded.blocked_by')
                ->execute([$uid, mb_substr(trim($reason), 0, 200), Db::now(), $adminId]);
        } else {
            $pdo->prepare('DELETE FROM user_blocks WHERE user_id = ?')->execute([$uid]);
        }
        error_log('Admin #' . $adminId . ': Benutzer #' . $uid . ' ' . ($blocked ? 'gesperrt' : 'entsperrt'));
        return null;
    }

    /** alle Benutzer mit Spielständen (nur Metadaten), neueste Aktivität zuerst */
    public static function users(): array
    {
        $pdo = Db::pdo();
        $slots = [];
        foreach ($pdo->query('SELECT user_id, slot, size, info, game_version, updated_at FROM save_slots ORDER BY slot')->fetchAll() as $r) {
            $info = json_decode((string) $r['info'], true);
            $slots[(int) $r['user_id']][] = ['slot' => (int) $r['slot'], 'size' => (int) $r['size'], 'version' => $r['game_version'], 'updated_at' => $r['updated_at'], 'info' => is_array($info) ? $info : null];
        }
        $fame = [];
        foreach ($pdo->query('SELECT user_id, COUNT(*) AS n FROM fame GROUP BY user_id')->fetchAll() as $r) {
            $fame[(int) $r['user_id']] = (int) $r['n'];
        }
        $rows = $pdo->query('SELECT u.id, u.email, u.name, u.created_at, u.last_login_at, n.nickname, b.reason, b.blocked_at
            FROM users u LEFT JOIN nicknames n ON n.user_id = u.id LEFT JOIN user_blocks b ON b.user_id = u.id')->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $id = (int) $r['id'];
            $s = $slots[$id] ?? [];
            $lastSave = array_reduce($s, static fn ($m, $x) => max($m, (string) $x['updated_at']), '');
            $out[] = [
                'id' => $id, 'email' => $r['email'], 'name' => $r['name'], 'nickname' => $r['nickname'],
                'created_at' => $r['created_at'], 'last_login_at' => $r['last_login_at'], 'last_save_at' => $lastSave ?: null,
                'last_active' => max((string) $r['last_login_at'], $lastSave),
                'admin' => self::isAdmin((string) $r['email']), 'fame' => $fame[$id] ?? 0, 'slots' => $s,
                'blocked' => $r['blocked_at'] !== null ? ['reason' => (string) $r['reason'], 'at' => (string) $r['blocked_at']] : null,
            ];
        }
        usort($out, static fn ($a, $b) => strcmp($b['last_active'], $a['last_active']));
        return $out;
    }
}
