<?php
// Nur für lokale Tests mit dem eingebauten PHP-Server, verhält sich wie FrankenPHP:
//   APP_ENV=development php -S localhost:8080 -t public tests/dev-router.php
// Vorhandene Dateien unter public/ direkt ausliefern, alles andere an public/index.php.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if ($path !== '/' && is_file(__DIR__ . '/../public' . $path)) {
    return false;
}
require __DIR__ . '/../public/index.php';
