<?php
// JSON-API für das Spiel: angemeldeter Benutzer und Spielstände (Plätze 1–5)
declare(strict_types=1);

namespace App;

final class Api
{
    public static function handle(string $method, string $path): void
    {
        $user = Auth::user();
        if ($user === null) {
            Http::json(401, Auth::$blocked ? ['error' => 'blocked', 'login' => '/login?gesperrt=1'] : ['error' => 'login', 'login' => '/login']);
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
        if (str_starts_with($path, '/admin/')) {
            self::admin($user, $method, substr($path, 6));
            return;
        }
        if ($path === '/nickname' && $method === 'PUT') {
            // Nickname für die Hall of Fame wählen oder ändern
            $in = json_decode((string) Http::body(4096), true);
            $r = Fame::setNickname($user['id'], is_array($in) ? ($in['nickname'] ?? null) : null);
            Http::json($r['ok'] ? 200 : 422, $r);
            return;
        }
        if ($path === '/fame/view' && $method === 'GET') {
            // Skigebiet eines anderen Spielers ansehen (nur lesen)
            $owner = ctype_digit((string) ($_GET['user'] ?? '')) ? (int) $_GET['user'] : 0;
            $v = Fame::viewSave($user['id'], $owner, (string) ($_GET['map'] ?? ''));
            Http::json($v ? 200 : 404, $v ? ['view' => $v] : ['error' => 'nicht_verfuegbar']);
            return;
        }
        if ($path === '/fame') {
            if ($method === 'GET') {
                // maps: Listen je Gebiet (ältere Spielversionen), top/me: Gesamtliste
                Http::json(200, ['maps' => Fame::board($user['id'])] + Fame::top($user['id']) + ['hidden' => Fame::hidden($user['id'])]);
                return;
            }
            if ($method === 'PUT') {
                $in = json_decode((string) Http::body(4096), true);
                Fame::setHidden($user['id'], is_array($in) && !empty($in['hidden']));
                Http::json(200, ['hidden' => Fame::hidden($user['id'])]);
                return;
            }
        }
        if ($path === '/guestbook') {
            self::guestbook($user, $method);
            return;
        }
        if ($path === '/track' && $method === 'POST') {
            self::track($user);
            return;
        }
        if ($path === '/saves' && $method === 'GET') {
            Http::json(200, ['slots' => Saves::list($user['id']), 'max' => Saves::SLOTS]);
            return;
        }
        if ($path === '/save') {
            // Platz 1–5; ohne Angabe Platz 1 (ältere Spielversionen kennen nur einen Spielstand)
            $slot = isset($_GET['slot']) ? (ctype_digit((string) $_GET['slot']) ? (int) $_GET['slot'] : 0) : 1;
            if ($method === 'GET' || $method === 'DELETE') {
                if (!Saves::validSlot($slot)) {
                    Http::json(422, ['error' => 'slot']);
                    return;
                }
                if ($method === 'GET') {
                    self::getSave($user['id'], $slot, isset($_GET['meta']));
                } else {
                    $base = isset($_GET['base']) && ctype_digit((string) $_GET['base']) ? (int) $_GET['base'] : null;
                    Http::json(200, ['deleted' => Saves::delete($user['id'], $slot, $base)]);
                }
                return;
            }
            if ($method === 'PUT') {
                self::putSave($user['id']);
                return;
            }
        }
        Http::json(404, ['error' => 'not_found']);
    }

    /** Gästebuch: lesen und schreiben für alle Angemeldeten, löschen nur für Admins */
    private static function guestbook(array $user, string $method): void
    {
        if ($method === 'GET') {
            Http::json(200, ['entries' => Guestbook::list($user['id']), 'admin' => !empty($user['admin']), 'max' => Guestbook::MAX_LEN]);
            return;
        }
        if ($method === 'POST') {
            $in = json_decode((string) Http::body(8192), true);
            $r = Guestbook::add($user['id'], is_array($in) ? ($in['text'] ?? null) : null);
            $status = $r['ok'] ? 201 : (in_array($r['error'], ['zu_schnell', 'zu_viele'], true) ? 429 : 422);
            Http::json($status, $r);
            return;
        }
        if ($method === 'DELETE') {
            if (empty($user['admin'])) {
                Http::json(403, ['error' => 'kein_admin']);
                return;
            }
            $id = ctype_digit((string) ($_GET['id'] ?? '')) ? (int) $_GET['id'] : 0;
            Http::json(200, ['deleted' => $id > 0 && Guestbook::delete($user['id'], $id)]);
            return;
        }
        Http::json(405, ['error' => 'methode']);
    }

    /**
     * Spielauswertung: ein Paket mit Ereignissen aus dem Spiel. Abgeschaltet oder widersprochen: 410 (das Spiel hört
     * dann in dieser Sitzung auf), nichts wird gelesen oder geschrieben. Sonst immer 204, auch wenn verworfen wurde.
     * Die Datenbank wird nur für die Anmeldung gebraucht, das Paket landet in einer Datei.
     */
    private static function track(array $user): void
    {
        if (!Track::enabled() || Track::excluded(Track::pseudonym($user['id']))) {
            Http::empty(410);
            return;
        }
        $body = Http::body(Track::MAX_BODY);
        if ($body === null) {
            Http::empty(413);
            return;
        }
        Track::store($user['id'], $body);
        Http::empty(204);
    }

    /** Admin-Bereich: nur für Konten aus ADMIN_EMAILS */
    private static function admin(array $user, string $method, string $path): void
    {
        if (empty($user['admin'])) {
            Http::json(403, ['error' => 'kein_admin']);
            return;
        }
        if ($path === '/users' && $method === 'GET') {
            Http::json(200, ['users' => Admin::users()]);
            return;
        }
        if ($path === '/block' && $method === 'PUT') {
            $in = json_decode((string) Http::body(4096), true);
            $uid = is_array($in) && is_int($in['user'] ?? null) ? $in['user'] : 0;
            $err = Admin::setBlocked($user['id'], $uid, is_array($in) && !empty($in['blocked']), is_array($in) && is_string($in['reason'] ?? null) ? $in['reason'] : '');
            Http::json($err === null ? 200 : 422, $err === null ? ['ok' => true, 'blocked' => Admin::blocked($uid)] : ['error' => $err]);
            return;
        }
        if ($path === '/track' && ($method === 'GET' || $method === 'PUT')) {
            // Spielauswertung ein-/ausschalten und gesammelte Menge anzeigen
            if ($method === 'PUT') {
                $in = json_decode((string) Http::body(4096), true);
                if (!is_array($in) || !is_bool($in['an'] ?? null)) {
                    Http::json(422, ['error' => 'an']);
                    return;
                }
                Track::enable($in['an']);
                error_log('Admin #' . $user['id'] . ': Spielauswertung ' . ($in['an'] ? 'eingeschaltet' : 'abgeschaltet'));
            }
            Http::json(200, Track::usage());
            return;
        }
        if ($path === '/auswertung' && $method === 'GET') {
            // Download für die Auswertung (ZIP): Ereignisse, Kennzahlen der Spielstände, Gästebuch – mit Pseudonym, ohne Salz
            $months = ctype_digit((string) ($_GET['monate'] ?? '')) ? (int) $_GET['monate'] : 0;
            $file = Track::export($months);
            try {
                http_response_code(200);
                header('Content-Type: application/zip');
                header('Content-Disposition: attachment; filename="pistengaudi-auswertung-' . date('Y-m-d') . '.zip"');
                header('Content-Length: ' . filesize($file));
                header('Cache-Control: no-store');
                readfile($file);
            } finally {
                @unlink($file);
            }
            return;
        }
        if ($path === '/save' && $method === 'GET') {
            // Spielstand eines Benutzers zum Ansehen (nur lesen)
            $uid = ctype_digit((string) ($_GET['user'] ?? '')) ? (int) $_GET['user'] : 0;
            $slot = ctype_digit((string) ($_GET['slot'] ?? '')) ? (int) $_GET['slot'] : 0;
            $s = Saves::validSlot($slot) ? Saves::load($uid, $slot) : null;
            Http::json($s ? 200 : 404, $s ? ['save' => ['data' => $s['data'], 'info' => $s['info']]] : ['error' => 'nicht_gefunden']);
            return;
        }
        Http::json(404, ['error' => 'not_found']);
    }

    private static function getSave(int $uid, int $slot, bool $metaOnly): void
    {
        if ($metaOnly) {
            $m = Saves::meta($uid, $slot);
            Http::json($m ? 200 : 404, $m ? ['save' => $m] : ['save' => null]);
            return;
        }
        $s = Saves::load($uid, $slot);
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
        $slot = $in['slot'] ?? 1;
        if (!Saves::validSlot($slot)) {
            Http::json(422, ['error' => 'slot']);
            return;
        }
        $info = $in['info'] ?? '';
        // Prüfsummen der letzten Uploads dieses Geräts (ab 3.11.0; ältere Fassungen schicken keine)
        $sent = array_slice(array_values(array_filter(is_array($in['sent'] ?? null) ? $in['sent'] : [], static fn ($h) => is_string($h) && preg_match('/^[0-9a-f]{64}$/D', $h) === 1)), 0, 8);
        $r = Saves::store($uid, $slot, $data, $base, (string) ($in['version'] ?? ''), is_string($info) ? $info : '', $sent);
        // Bestwerte aus Karriere-Spielen für die Hall of Fame
        // (der Spielstand ist dann schon gespeichert: eine belegte Datenbank darf hier keinen Fehler mehr melden, sonst
        // schickt das Spiel den Stand mit alter Revision noch einmal und sieht einen falschen Konflikt; die Bestwerte
        // kommen mit dem nächsten Speichern wieder mit)
        if ($r['ok'] && isset($in['fame'])) {
            try {
                Fame::record($uid, $in['fame']);
            } catch (\PDOException $e) {
                if (!Db::busy($e)) {
                    throw $e;
                }
                error_log('Hall of Fame übersprungen, Datenbank belegt');
            }
        }
        Http::json($r['ok'] ? 200 : 409, ['rev' => $r['rev'], 'updated_at' => $r['updated_at'], 'conflict' => !$r['ok']]);
    }
}
