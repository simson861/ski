<?php
// Start der Server-App: Zeitzone, Fehlerbehandlung, Autoloader, Datenverzeichnis
declare(strict_types=1);

namespace App;

const ROOT = __DIR__ . '/..';

date_default_timezone_set('Europe/Berlin');

// eigener Autoloader (keine Fremdpakete nötig); Composers vendor/autoload.php wird mitgenommen, falls vorhanden
spl_autoload_register(static function (string $class): void {
    if (str_starts_with($class, 'App\\')) {
        $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, 4)) . '.php';
        if (is_file($file)) {
            require $file;
        }
    }
});
if (is_file(ROOT . '/vendor/autoload.php')) {
    require ROOT . '/vendor/autoload.php';
}

// Fehler nie im Browser anzeigen (außer ausdrücklich in der Entwicklung), immer ins Container-Log (error_log ohne Zieldatei)
ini_set('display_errors', Config::isDev() && Config::bool('APP_DEBUG') ? '1' : '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);
set_error_handler(static function (int $no, string $msg, string $file, int $line): bool {
    if (!(error_reporting() & $no)) {
        return false;
    }
    throw new \ErrorException($msg, 0, $no, $file, $line);
});
set_exception_handler(static function (\Throwable $e): void {
    error_log((string) $e);
    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, $e->getMessage() . PHP_EOL);
        exit(1);
    }
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
    }
    echo Config::isDev() && Config::bool('APP_DEBUG') ? (string) $e : 'Interner Fehler. Bitte später erneut versuchen.';
});

Paths::ensure();
