<?php
// Konfiguration ausschließlich aus Umgebungsvariablen (Docker env_file); keine .env-Datei, keine Geheimnisse im Code
declare(strict_types=1);

namespace App;

final class Config
{
    public static function get(string $name, ?string $default = null): ?string
    {
        $v = getenv($name);
        if ($v === false || $v === '') {
            return $default;
        }
        return trim($v);
    }

    public static function bool(string $name, bool $default = false): bool
    {
        $v = self::get($name);
        if ($v === null) {
            return $default;
        }
        return in_array(strtolower($v), ['1', 'true', 'yes', 'on', 'ja'], true);
    }

    public static function int(string $name, int $default): int
    {
        $v = self::get($name);
        return $v !== null && is_numeric($v) ? (int) $v : $default;
    }

    /** Kommagetrennte Liste, klein geschrieben */
    public static function list(string $name): array
    {
        $v = self::get($name);
        if ($v === null) {
            return [];
        }
        return array_values(array_filter(array_map(static fn ($s) => strtolower(trim($s)), explode(',', $v)), static fn ($s) => $s !== ''));
    }

    public static function isDev(): bool
    {
        return in_array(strtolower(self::get('APP_ENV', 'production')), ['dev', 'development', 'local'], true);
    }
}
