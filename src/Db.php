<?php
// SQLite im Datenverzeichnis
declare(strict_types=1);

namespace App;

use PDO;

final class Db
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $pdo = new PDO('sqlite:' . Paths::database(), null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            $pdo->exec('PRAGMA busy_timeout = 5000');
            $pdo->exec('PRAGMA journal_mode = WAL');
            $pdo->exec('PRAGMA foreign_keys = ON');
            self::$pdo = $pdo;
        }
        return self::$pdo;
    }

    /** SQLITE_BUSY/SQLITE_LOCKED: ein anderer Schreibvorgang hält die Sperre länger als busy_timeout */
    public static function busy(\Throwable $e): bool
    {
        $code = $e instanceof \PDOException ? (int) ($e->errorInfo[1] ?? 0) : 0;
        return $code === 5 || $code === 6 || str_contains($e->getMessage(), 'database is locked');
    }

    /** für Tests: andere Datenbank verwenden */
    public static function reset(): void
    {
        self::$pdo = null;
    }

    public static function now(): string
    {
        return date('Y-m-d H:i:s');
    }
}
