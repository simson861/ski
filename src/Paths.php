<?php
// Schreibbare Orte: nur das Datenverzeichnis (APP_DATA_DIR, z. B. /data) – der Code-Ordner bleibt schreibgeschützt
declare(strict_types=1);

namespace App;

final class Paths
{
    /** Datenverzeichnis; lokal ohne Umgebungsvariable wie bisher im Projektordner (var/) */
    public static function data(): string
    {
        return rtrim(Config::get('APP_DATA_DIR') ?? ROOT . '/var', '/');
    }

    public static function sessions(): string
    {
        return self::data() . '/sessions';
    }

    public static function database(): string
    {
        return self::data() . '/pistengaudi.sqlite';
    }

    /** fehlende Unterordner beim Start anlegen */
    public static function ensure(): void
    {
        foreach ([self::data(), self::sessions()] as $dir) {
            if (!is_dir($dir) && !@mkdir($dir, 0770, true) && !is_dir($dir)) {
                throw new \RuntimeException('Datenverzeichnis nicht beschreibbar: ' . $dir . ' (APP_DATA_DIR prüfen)');
            }
        }
    }
}
