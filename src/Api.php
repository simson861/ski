<?php
// JSON-API für das Spiel: angemeldeter Benutzer und Spielstand
declare(strict_types=1);

namespace App;

final class Api
{
    public static function handle(string $method, string $path): void
    {
        $user = Auth::user();
        if ($user === null) {
            Http::json(401, ['error' => 'login', 'login' => '/login']);
            return;
        }
        // Schreibende Aufrufe nur vom Spiel selbst (eigener Header + JSON, dazu SameSite-Cookie) – Schutz vor CSRF
        if ($method !== 'GET' && $method !== 'HEAD' && (($_SERVER['HTTP_X_PISTENGAUDI'] ?? '') !== '1' || !str_starts_with((string) ($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json'))) {
            Http::json(403, ['error' => 'csrf']);
            return;
        }
        if ($path === '/me' && $method === 'GET') {
            Http::json(200, ['user' => $user]);
            return;
        }
        if ($path === '/save') {
            if ($method === 'GET') {
                self::getSave($user['id'], isset($_GET['meta']));
                return;
            }
            if ($method === 'PUT') {
                self::putSave($user['id']);
                return;
            }
        }
        Http::json(404, ['error' => 'not_found']);
    }

    private static function getSave(int $uid, bool $metaOnly): void
    {
        if ($metaOnly) {
            $m = Saves::meta($uid);
            Http::json($m ? 200 : 404, $m ? ['save' => $m] : ['save' => null]);
            return;
        }
        $s = Saves::load($uid);
        Http::json($s ? 200 : 404, ['save' => $s]);
    }

    private static function putSave(int $uid): void
    {
        $raw = Http::body(Saves::MAX_BYTES + 4096);
        if ($raw === null) {
            Http::json(413, ['error' => 'zu_gross']);
            return;
        }
        $in = json_decode($raw, true);
        $data = is_array($in) ? ($in['data'] ?? null) : null;
        if (!is_string($data) || !Saves::valid($data)) {
            Http::json(422, ['error' => 'ungueltig']);
            return;
        }
        $base = $in['base'] ?? null;
        if (!($base === null || $base === 'force' || is_int($base))) {
            Http::json(422, ['error' => 'base']);
            return;
        }
        $r = Saves::store($uid, $data, $base, (string) ($in['version'] ?? ''));
        Http::json($r['ok'] ? 200 : 409, ['rev' => $r['rev'], 'updated_at' => $r['updated_at'], 'conflict' => !$r['ok']]);
    }
}
