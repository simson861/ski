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
        if ($p === '/' || $p === '/index.html') {
            if ($m !== 'GET' && $m !== 'HEAD') {
                Http::text(405, 'Methode nicht erlaubt');
                return;
            }
            self::page();
            return;
        }
        if ($p === '/login') {
            self::loginPage(null);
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
            Api::handle($m, substr($p, 4));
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
            $missing = array_values(array_diff(['users', 'save_slots', 'save_slot_history', 'fame', 'fame_prefs'], $have));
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

    /** Spielseite nur angemeldet */
    private static function page(): void
    {
        if (Auth::user() === null) {
            Http::redirect('/login');
            return;
        }
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-cache');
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
