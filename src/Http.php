<?php
// Anfrage und Antwort hinter dem Proxy (Cloudflare): HTTPS und Client-IP nur aus den Proxy-Headern
declare(strict_types=1);

namespace App;

final class Http
{
    public static function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    public static function path(): string
    {
        $p = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        $p = is_string($p) ? rawurldecode($p) : '/';
        return $p === '' ? '/' : $p;
    }

    /** HTTPS endet vor der App: X-Forwarded-Proto auswerten */
    public static function isHttps(): bool
    {
        $proto = strtolower(trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
        if ($proto !== '') {
            return $proto === 'https';
        }
        return !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    }

    /** Client-IP: CF-Connecting-IP, sonst erster Eintrag aus X-Forwarded-For, sonst die Verbindung */
    public static function clientIp(): string
    {
        $cf = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
        if ($cf !== '' && filter_var($cf, FILTER_VALIDATE_IP)) {
            return $cf;
        }
        $xff = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''))[0]);
        if ($xff !== '' && filter_var($xff, FILTER_VALIDATE_IP)) {
            return $xff;
        }
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    }

    /** öffentliche Basis-URL (für die Google-Rückleitung): APP_URL, sonst aus Proxy-Headern */
    public static function baseUrl(): string
    {
        $u = Config::get('APP_URL');
        if ($u !== null) {
            return rtrim($u, '/');
        }
        $host = (string) ($_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost');
        return (self::isHttps() ? 'https' : 'http') . '://' . explode(',', $host)[0];
    }

    public static function securityHeaders(): void
    {
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: same-origin');
        header('X-Frame-Options: SAMEORIGIN');
    }

    public static function json(int $status, array $data): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    public static function text(int $status, string $text): void
    {
        http_response_code($status);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo $text;
    }

    public static function redirect(string $to): void
    {
        header('Location: ' . $to, true, 302);
        header('Cache-Control: no-store');
    }

    /** Anfragekörper lesen, höchstens $max Bytes */
    public static function body(int $max): ?string
    {
        $len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($len > $max) {
            return null;
        }
        $in = fopen('php://input', 'rb');
        $data = stream_get_contents($in, $max + 1);
        fclose($in);
        return $data === false || strlen($data) > $max ? null : $data;
    }
}
