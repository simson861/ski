<?php
// Anmeldung mit Google (OpenID Connect, Authorization-Code-Flow) und Sitzung im Datenverzeichnis
declare(strict_types=1);

namespace App;

final class Auth
{
    private const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';

    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $days = Config::int('SESSION_LIFETIME_DAYS', 90);
        ini_set('session.save_handler', 'files');
        ini_set('session.save_path', Paths::sessions());
        ini_set('session.gc_maxlifetime', (string) ($days * 86400));
        ini_set('session.gc_probability', '1');
        ini_set('session.gc_divisor', '200');
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        session_name('pistengaudi');
        session_set_cookie_params([
            'lifetime' => $days * 86400,
            'path' => '/',
            'secure' => Http::isHttps(),
            'httponly' => true,
            'samesite' => 'Lax', // Lax, damit die Rückleitung von Google die Sitzung mitbringt
        ]);
        session_start();
    }

    public const BLOCKED_MSG = 'Dieses Konto wurde gesperrt. Bei Fragen wende dich an den Betreiber von Pistengaudi.';

    /** wurde bei dieser Anfrage eine gesperrte Sitzung beendet? */
    public static bool $blocked = false;

    public static function userId(): ?int
    {
        // ohne Sitzungs-Cookie keine Sitzung anlegen (keine leeren Sitzungsdateien für Besucher)
        if (session_status() !== PHP_SESSION_ACTIVE && !isset($_COOKIE['pistengaudi'])) {
            return null;
        }
        self::startSession();
        return isset($_SESSION['uid']) ? (int) $_SESSION['uid'] : null;
    }

    public static function user(): ?array
    {
        $id = self::userId();
        if ($id === null) {
            return null;
        }
        $st = Db::pdo()->prepare('SELECT id, email, name, picture FROM users WHERE id = ?');
        $st->execute([$id]);
        $u = $st->fetch();
        if (!$u) {
            self::logout();
            return null;
        }
        // gesperrt (Admin-Bereich): Sitzung sofort beenden
        if (!Admin::isAdmin((string) $u['email']) && Admin::blocked((int) $u['id']) !== null) {
            self::$blocked = true;
            self::logout();
            return null;
        }
        return ['id' => (int) $u['id'], 'email' => $u['email'], 'name' => $u['name'], 'picture' => $u['picture'], 'nickname' => Fame::nickname((int) $u['id']), 'admin' => Admin::isAdmin((string) $u['email'])];
    }

    public static function configured(): bool
    {
        return Config::get('GOOGLE_CLIENT_ID') !== null && Config::get('GOOGLE_CLIENT_SECRET') !== null;
    }

    public static function redirectUri(): string
    {
        return Http::baseUrl() . '/auth/callback';
    }

    /** Weiterleitung zu Google */
    public static function googleUrl(): string
    {
        self::startSession();
        $_SESSION['oauth_state'] = bin2hex(random_bytes(16));
        $_SESSION['oauth_nonce'] = bin2hex(random_bytes(16));
        return self::AUTH_URL . '?' . http_build_query([
            'client_id' => Config::get('GOOGLE_CLIENT_ID'),
            'redirect_uri' => self::redirectUri(),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $_SESSION['oauth_state'],
            'nonce' => $_SESSION['oauth_nonce'],
            'prompt' => 'select_account',
        ]);
    }

    /** Rückkehr von Google: Code gegen ID-Token tauschen, prüfen, Benutzer anmelden. Gibt eine Fehlermeldung zurück oder null. */
    public static function callback(array $q): ?string
    {
        self::startSession();
        if (isset($q['error'])) {
            return 'Die Anmeldung wurde abgebrochen.';
        }
        $state = (string) ($q['state'] ?? '');
        if ($state === '' || !isset($_SESSION['oauth_state']) || !hash_equals((string) $_SESSION['oauth_state'], $state)) {
            return 'Die Anmeldung ist abgelaufen. Bitte noch einmal versuchen.';
        }
        unset($_SESSION['oauth_state']);
        $code = (string) ($q['code'] ?? '');
        if ($code === '') {
            return 'Google hat keinen Anmeldecode geliefert.';
        }
        $res = self::post(self::TOKEN_URL, [
            'code' => $code,
            'client_id' => Config::get('GOOGLE_CLIENT_ID'),
            'client_secret' => Config::get('GOOGLE_CLIENT_SECRET'),
            'redirect_uri' => self::redirectUri(),
            'grant_type' => 'authorization_code',
        ]);
        if (!isset($res['id_token'])) {
            error_log('Google-Token-Austausch fehlgeschlagen: ' . json_encode($res));
            return 'Google hat die Anmeldung nicht bestätigt.';
        }
        // Das ID-Token kommt direkt per TLS vom Token-Endpunkt; Aussteller, Empfänger, Ablauf und Nonce werden geprüft
        $claims = self::claims((string) $res['id_token'], (string) ($_SESSION['oauth_nonce'] ?? ''));
        unset($_SESSION['oauth_nonce']);
        if (is_string($claims)) {
            error_log('Google-ID-Token ungültig: ' . $claims);
            return 'Die Anmeldung konnte nicht geprüft werden.';
        }
        $email = strtolower((string) ($claims['email'] ?? ''));
        if (!self::allowed($email, (string) ($claims['hd'] ?? ''))) {
            error_log('Anmeldung abgelehnt (nicht freigegeben): ' . $email . ' von ' . Http::clientIp());
            return 'Dieses Google-Konto (' . $email . ') ist für Pistengaudi nicht freigeschaltet.';
        }
        $st = Db::pdo()->prepare('SELECT b.user_id FROM users u JOIN user_blocks b ON b.user_id = u.id WHERE u.google_sub = ?');
        $st->execute([(string) $claims['sub']]);
        if ($st->fetchColumn() !== false && !Admin::isAdmin($email)) {
            error_log('Anmeldung abgelehnt (gesperrt): ' . $email . ' von ' . Http::clientIp());
            return self::BLOCKED_MSG;
        }
        self::login((string) $claims['sub'], $email, (string) ($claims['name'] ?? ''), (string) ($claims['picture'] ?? ''));
        return null;
    }

    /** ID-Token-Inhalt prüfen; gibt die Angaben oder eine Fehlerbeschreibung zurück */
    public static function claims(string $jwt, string $nonce, ?int $now = null): array|string
    {
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) {
            return 'Format';
        }
        $json = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $c = $json === false ? null : json_decode($json, true);
        if (!is_array($c)) {
            return 'Inhalt';
        }
        $now ??= time();
        if (!in_array($c['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) {
            return 'Aussteller';
        }
        $aud = $c['aud'] ?? '';
        if (!(is_array($aud) ? in_array(Config::get('GOOGLE_CLIENT_ID'), $aud, true) : $aud === Config::get('GOOGLE_CLIENT_ID'))) {
            return 'Empfänger';
        }
        if ((int) ($c['exp'] ?? 0) < $now - 60) {
            return 'abgelaufen';
        }
        if ($nonce === '' || !hash_equals($nonce, (string) ($c['nonce'] ?? ''))) {
            return 'Nonce';
        }
        if (empty($c['sub']) || empty($c['email']) || !in_array($c['email_verified'] ?? false, [true, 'true'], true)) {
            return 'E-Mail nicht bestätigt';
        }
        return $c;
    }

    /** Freigabe: ohne Liste darf jedes Google-Konto spielen; sonst nur die genannten Adressen bzw. Domains */
    public static function allowed(string $email, string $hd = ''): bool
    {
        $emails = Config::list('ALLOWED_EMAILS');
        $domains = Config::list('ALLOWED_DOMAINS');
        if (!$emails && !$domains) {
            return true;
        }
        if (in_array($email, $emails, true)) {
            return true;
        }
        $dom = substr((string) strrchr($email, '@'), 1);
        return $dom !== '' && (in_array($dom, $domains, true) || ($hd !== '' && in_array(strtolower($hd), $domains, true)));
    }

    public static function login(string $sub, string $email, string $name, string $picture): int
    {
        $pdo = Db::pdo();
        $now = Db::now();
        $ip = Http::clientIp();
        $pdo->prepare('INSERT INTO users (google_sub, email, name, picture, created_at, last_login_at, last_login_ip) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture, last_login_at = excluded.last_login_at, last_login_ip = excluded.last_login_ip')
            ->execute([$sub, $email, mb_substr($name, 0, 120), mb_substr($picture, 0, 500), $now, $now, $ip]);
        $st = $pdo->prepare('SELECT id FROM users WHERE google_sub = ?');
        $st->execute([$sub]);
        $id = (int) $st->fetchColumn();
        self::startSession();
        session_regenerate_id(true);
        $_SESSION['uid'] = $id;
        error_log('Anmeldung: ' . $email . ' (#' . $id . ') von ' . $ip);
        return $id;
    }

    public static function logout(): void
    {
        if (session_status() !== PHP_SESSION_ACTIVE && !isset($_COOKIE['pistengaudi'])) {
            return;
        }
        self::startSession();
        $_SESSION = [];
        $p = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Lax']);
        session_destroy();
    }

    private static function post(string $url, array $fields): array
    {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query($fields),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        $body = curl_exec($ch);
        $err = curl_error($ch);
        curl_close($ch);
        if ($body === false) {
            error_log('Google nicht erreichbar: ' . $err);
            return [];
        }
        $d = json_decode((string) $body, true);
        return is_array($d) ? $d : [];
    }
}
