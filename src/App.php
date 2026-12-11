<?php
// Routen der Server-App. Statische Dateien unter public/ liefert FrankenPHP (Caddy) selbst aus,
// alle anderen Pfade landen hier.
declare(strict_types=1);

namespace App;

final class App
{
    public static function run(): void
    {
        Http::securityHeaders();
        $m = Http::method();
        $p = Http::path();

        if ($p === '/health') {
            self::health();
            return;
        }
        if ($p === '/sw.js') {
            self::serviceWorker();
            return;
        }
        if ($p === '/csp-report') {
            // Verstöße gegen die Content-Security-Policy ins Container-Log (ohne Anmeldung, höchstens 8 KB)
            if ($m === 'POST') {
                $line = Http::cspReportLine((string) file_get_contents('php://input', false, null, 0, 8192));
                if ($line !== null) {
                    error_log($line);
                }
            }
            http_response_code(204);
            return;
        }
        if ($p === '/js-report') {
            // Fehler im Spiel (Ausnahmen im Browser) ins Container-Log – wie /csp-report ohne Anmeldung, höchstens 8 KB
            if ($m === 'POST') {
                $line = Http::jsReportLine((string) file_get_contents('php://input', false, null, 0, 8192), (string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
                if ($line !== null) {
                    error_log($line);
                }
            }
            http_response_code(204);
            return;
        }
        if ($p === '/version') {
            Http::text(200, self::version());
            return;
        }
        if ($p === '/' || $p === '/index.html') {
            if ($m !== 'GET' && $m !== 'HEAD') {
                Http::text(405, 'Methode nicht erlaubt');
                return;
            }
            self::page();
            return;
        }
        if ($p === '/impressum' || $p === '/datenschutz') {
            // ohne Anmeldung erreichbar
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-cache');
            $page = substr($p, 1);
            require ROOT . '/templates/legal.php';
            return;
        }
        if ($p === '/login') {
            self::loginPage(isset($_GET['gesperrt']) ? Auth::BLOCKED_MSG : null);
            return;
        }
        if ($p === '/auth/google') {
            if (!Auth::configured()) {
                self::loginPage('Die Google-Anmeldung ist auf dem Server noch nicht eingerichtet (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET fehlen).');
                return;
            }
            Http::redirect(Auth::googleUrl());
            return;
        }
        if ($p === '/auth/callback') {
            $err = Auth::callback($_GET);
            if ($err !== null) {
                self::loginPage($err);
                return;
            }
            Http::redirect('/');
            return;
        }
        if ($p === '/auth/dev') {
            self::devLogin();
            return;
        }
        if ($p === '/logout') {
            Auth::logout();
            Http::redirect('/login');
            return;
        }
        if (str_starts_with($p, '/api/')) {
            try {
                Api::handle($m, substr($p, 4));
            } catch (\PDOException $e) {
                // Datenbank gerade von einem anderen Schreibvorgang belegt (länger als busy_timeout): nichts wurde
                // geschrieben, das Spiel versucht es später noch einmal
                if (!Db::busy($e) || headers_sent()) {
                    throw $e;
                }
                error_log('Datenbank belegt: ' . $m . ' ' . $p);
                header('Retry-After: 5');
                Http::json(503, ['error' => 'busy', 'retry' => 5]);
            }
            return;
        }
        Http::text(404, 'Nicht gefunden');
    }

    /** Health-Check ohne Anmeldung: kurze Datenbankabfrage */
    private static function health(): void
    {
        try {
            // die benötigten Tabellen prüfen – egal ob die Migrationen per bin/console oder vom Server eingespielt wurden
            $have = Db::pdo()->query("SELECT name FROM sqlite_master WHERE type = 'table'")->fetchAll(\PDO::FETCH_COLUMN);
            $missing = array_values(array_diff(['users', 'save_slots', 'save_slot_history', 'fame', 'fame_prefs', 'nicknames', 'user_blocks', 'guestbook'], $have));
            if ($missing) {
                Http::text(503, 'Datenbank nicht eingerichtet (fehlt: ' . implode(', ', $missing) . ') – php bin/console migrate ausführen');
                return;
            }
            Http::text(200, 'ok');
        } catch (\Throwable $e) {
            error_log('Health-Check: ' . $e->getMessage());
            Http::text(503, 'Datenbank nicht erreichbar');
        }
    }

    /**
     * Service Worker über PHP statt als statische Datei: so steht nie ein alter Stand in einem Zwischenspeicher
     * (Cloudflare speichert .js-Dateien ohne Cache-Angabe sonst stundenlang – dann sehen alle Browser die alte
     * sw.js, behalten den alten Service Worker und zeigen weiter die alte Spielversion).
     */
    private static function serviceWorker(): void
    {
        header('Content-Type: application/javascript; charset=utf-8');
        header('Cache-Control: no-cache, no-store, must-revalidate');
        header('CDN-Cache-Control: no-store');
        header('Service-Worker-Allowed: /');
        readfile(ROOT . '/templates/sw.js');
    }

    /** ausgelieferte Spielversion (aus dem Cache-Namen des Service Workers), z. B. zum Prüfen nach dem Deploy */
    public static function version(): string
    {
        $src = (string) @file_get_contents(ROOT . '/templates/sw.js');
        return preg_match("/const CACHE = 'pistengaudi-([0-9.]+)'/", $src, $m) ? $m[1] : 'unbekannt';
    }

    /** Spielseite nur angemeldet */
    private static function page(): void
    {
        if (Auth::user() === null) {
            Http::redirect(Auth::$blocked ? '/login?gesperrt=1' : '/login');
            return;
        }
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-cache');
        header('CDN-Cache-Control: no-store');
        readfile(ROOT . '/templates/app.html');
    }

    private static function loginPage(?string $error): void
    {
        if ($error === null && Auth::user() !== null) {
            Http::redirect('/');
            return;
        }
        http_response_code($error === null ? 200 : 400);
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-store');
        $configured = Auth::configured();
        $dev = Config::isDev() && Config::get('DEV_LOGIN_EMAIL') !== null;
        require ROOT . '/templates/login.php';
    }

    /** nur in der Entwicklung (APP_ENV=development und DEV_LOGIN_EMAIL gesetzt): ohne Google anmelden */
    private static function devLogin(): void
    {
        $email = Config::get('DEV_LOGIN_EMAIL');
        if (!Config::isDev() || $email === null) {
            Http::text(404, 'Nicht gefunden');
            return;
        }
        Auth::login('dev:' . strtolower($email), strtolower($email), 'Testspieler', '');
        Http::redirect('/');
    }
}
