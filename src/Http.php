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

    /**
     * Content-Security-Policy: Skripte nur von der eigenen Adresse (alle Spieldateien liegen unter public/,
     * Cloudflares E-Mail-Schutz lädt ebenfalls von hier), keine Inline-Skripte und kein eval.
     * Inline-Styles bleiben erlaubt: die Seiten haben <style>-Blöcke, das Spiel setzt style-Attribute in HTML-Text.
     * Bilder auch als data:/blob: (Fotomodus, Vorschaubilder, Benchmark). Verstöße meldet der Browser an /csp-report.
     */
    public const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
        . "connect-src 'self'; media-src 'self' data: blob:; worker-src 'self'; manifest-src 'self'; font-src 'self'; "
        . "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'; report-uri /csp-report";

    public static function securityHeaders(): void
    {
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: same-origin');
        header('X-Frame-Options: SAMEORIGIN');
        header('Content-Security-Policy: ' . self::CSP);
    }

    /**
     * Verstoß-Bericht des Browsers (application/csp-report oder Reporting-API) als eine kurze Logzeile,
     * null bei unbrauchbarem Inhalt. Nur Richtlinie, blockierte Quelle und Seite – keine weiteren Daten.
     */
    public static function cspReportLine(string $body): ?string
    {
        $d = json_decode($body, true);
        if (!is_array($d)) {
            return null;
        }
        $r = $d['csp-report'] ?? ($d[0]['body'] ?? null);
        if (!is_array($r)) {
            return null;
        }
        $get = static fn (string ...$keys): string => (string) (array_values(array_filter(array_map(static fn ($k) => $r[$k] ?? null, $keys), 'is_scalar'))[0] ?? '?');
        $clean = static fn (string $s): string => mb_substr(preg_replace('/[^\P{C}]+/u', ' ', $s) ?? '', 0, 160);
        $dir = $clean($get('effective-directive', 'effectiveDirective', 'violated-directive'));
        $blocked = $clean($get('blocked-uri', 'blockedURL'));
        $page = $clean(preg_replace('/[?#].*$/', '', $get('document-uri', 'documentURL')) ?? '');
        $where = $clean($get('source-file', 'sourceFile')) . ':' . $clean($get('line-number', 'lineNumber'));
        return 'CSP-Verstoß: ' . $dir . ' blockiert ' . $blocked . ' auf ' . $page . ' (' . $where . ')';
    }

    /**
     * Fehlerbericht des Spiels (window.onerror, Bildschleife, …) als eine Logzeile, null bei unbrauchbarem Inhalt.
     * Version, Ort, Meldung, die ersten Stapelzeilen und eine gekürzte Browserkennung (iPhone oder Android?) – mehr nicht.
     */
    public static function jsReportLine(string $body, string $ua = ''): ?string
    {
        $d = json_decode($body, true);
        if (!is_array($d) || !is_string($d['msg'] ?? null) || $d['msg'] === '') {
            return null;
        }
        $clean = static fn ($s, int $n): string => mb_substr(trim(preg_replace('/[^\P{C}]+/u', ' ', is_scalar($s) ? (string) $s : '') ?? ''), 0, $n);
        $stack = is_string($d['stack'] ?? null) ? array_slice(array_filter(array_map('trim', explode("\n", $d['stack']))), 0, 4) : [];
        $stack = array_map(static fn ($l) => preg_replace('#https?://[^/\s)]+#', '', $l) ?? $l, $stack); // ohne Domain, kürzer
        return 'JS-Fehler ' . $clean($d['v'] ?? '?', 20) . ' [' . $clean($d['where'] ?? '?', 40) . ']: ' . $clean($d['msg'], 300)
            . ($stack ? ' | ' . $clean(implode(' < ', $stack), 600) : '')
            . ' | ' . $clean($ua, 160);
    }

    public static function json(int $status, array $data): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** leere Antwort (z. B. 204, 410) */
    public static function empty(int $status): void
    {
        http_response_code($status);
        header('Cache-Control: no-store');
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

    /** Anfragekörper ersetzen – nur für Tests (auf der Kommandozeile ist php://input leer) */
    public static ?string $input = null;

    /** Anfragekörper lesen, höchstens $max Bytes */
    public static function body(int $max): ?string
    {
        if (self::$input !== null) {
            return strlen(self::$input) > $max ? null : self::$input;
        }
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
