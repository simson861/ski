<?php
// Gästebuch / Feedback: angemeldete Spieler schreiben kurze Einträge, alle Angemeldeten sehen die letzten SHOW.
// Angezeigt wird derselbe Name wie in der Hall of Fame (Nickname, sonst gekürzter Name). Admins können löschen.
// Einträge gesperrter Spieler sieht nur noch der Spieler selbst (wie in der Hall of Fame).
declare(strict_types=1);

namespace App;

final class Guestbook
{
    public const SHOW = 200;
    public const MAX_LEN = 500;
    public const WAIT_SECONDS = 30;  // Mindestabstand zwischen zwei Einträgen eines Spielers
    public const PER_DAY = 20;       // höchstens so viele Einträge je Spieler und Tag

    /** die neuesten Einträge zuerst */
    public static function list(int $viewer): array
    {
        $st = Db::pdo()->prepare('SELECT g.id, g.user_id, g.text, g.created_at, u.name, n.nickname
            FROM guestbook g JOIN users u ON u.id = g.user_id LEFT JOIN nicknames n ON n.user_id = g.user_id
            WHERE g.user_id NOT IN (SELECT user_id FROM user_blocks) OR g.user_id = ?
            ORDER BY g.id DESC LIMIT ' . self::SHOW);
        $st->execute([$viewer]);
        return array_map(static fn (array $r) => [
            'id' => (int) $r['id'], 'name' => Fame::display($r['nickname'], (string) $r['name']), 'text' => (string) $r['text'],
            'at' => (string) $r['created_at'], 'mine' => (int) $r['user_id'] === $viewer,
        ], $st->fetchAll());
    }

    /** Text bereinigen: Steuerzeichen raus (Zeilenumbrüche bleiben, höchstens eine Leerzeile), Länge prüfen. Fehler mit „!“ */
    public static function clean(mixed $in): string
    {
        if (!is_string($in) || !mb_check_encoding($in, 'UTF-8')) {
            return '!ungueltig';
        }
        $t = str_replace(["\r\n", "\r"], "\n", $in);
        $t = (string) preg_replace('/[^\P{C}\n]/u', '', $t);          // Steuer- und Formatzeichen außer \n
        $t = (string) preg_replace('/[ \t\x{00A0}]+/u', ' ', $t);
        $t = (string) preg_replace('/ *\n */', "\n", $t);
        $t = trim((string) preg_replace('/\n{3,}/', "\n\n", $t));
        if ($t === '') {
            return '!leer';
        }
        return mb_strlen($t) > self::MAX_LEN ? '!laenge' : $t;
    }

    /**
     * Eintrag schreiben.
     * @return array{ok: bool, error?: string, entry?: array}
     */
    public static function add(int $uid, mixed $text): array
    {
        $t = self::clean($text);
        if (str_starts_with($t, '!')) {
            return ['ok' => false, 'error' => substr($t, 1)];
        }
        $pdo = Db::pdo();
        $last = $pdo->prepare('SELECT created_at FROM guestbook WHERE user_id = ? ORDER BY id DESC LIMIT 1');
        $last->execute([$uid]);
        $lastAt = $last->fetchColumn();
        if ($lastAt !== false && time() - strtotime((string) $lastAt) < self::WAIT_SECONDS) {
            return ['ok' => false, 'error' => 'zu_schnell'];
        }
        $day = $pdo->prepare('SELECT COUNT(*) FROM guestbook WHERE user_id = ? AND created_at >= ?');
        $day->execute([$uid, date('Y-m-d H:i:s', time() - 86400)]);
        if ((int) $day->fetchColumn() >= self::PER_DAY) {
            return ['ok' => false, 'error' => 'zu_viele'];
        }
        $now = Db::now();
        $pdo->prepare('INSERT INTO guestbook (user_id, text, created_at) VALUES (?, ?, ?)')->execute([$uid, $t, $now]);
        $id = (int) $pdo->lastInsertId();
        return ['ok' => true, 'entry' => ['id' => $id, 'name' => Fame::display(Fame::nickname($uid), self::userName($uid)), 'text' => $t, 'at' => $now, 'mine' => true]];
    }

    /** Eintrag löschen (nur Admins, das prüft die API) */
    public static function delete(int $adminId, int $id): bool
    {
        $st = Db::pdo()->prepare('DELETE FROM guestbook WHERE id = ?');
        $st->execute([$id]);
        if ($st->rowCount() > 0) {
            error_log('Admin #' . $adminId . ': Gästebuch-Eintrag #' . $id . ' gelöscht');
            return true;
        }
        return false;
    }

    private static function userName(int $uid): string
    {
        $st = Db::pdo()->prepare('SELECT name FROM users WHERE id = ?');
        $st->execute([$uid]);
        return (string) $st->fetchColumn();
    }
}
