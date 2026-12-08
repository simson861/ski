<?php
// Eigenes kleines Migrationssystem: migrations/NNN_name.sql in Reihenfolge, jede Datei genau einmal.
// Läuft nur per CLI (php bin/console migrate), nie beim normalen Seitenaufruf.
declare(strict_types=1);

namespace App;

final class Migrator
{
    public static function files(): array
    {
        $files = glob(ROOT . '/migrations/*.sql') ?: [];
        sort($files, SORT_STRING);
        return $files;
    }

    /** angewendete Migrationen; legt nichts an (auch für den Health-Check) */
    public static function applied(): array
    {
        $pdo = Db::pdo();
        $has = $pdo->query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'")->fetchColumn();
        return $has ? $pdo->query('SELECT version FROM schema_migrations ORDER BY version')->fetchAll(\PDO::FETCH_COLUMN) : [];
    }

    /** @return string[] neu ausgeführte Migrationen */
    public static function migrate(): array
    {
        $pdo = Db::pdo();
        $pdo->exec('CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
        $done = array_flip(self::applied());
        $ran = [];
        foreach (self::files() as $file) {
            $version = basename($file, '.sql');
            if (isset($done[$version])) {
                continue;
            }
            $sql = file_get_contents($file);
            $pdo->beginTransaction();
            try {
                $pdo->exec($sql);
                $st = $pdo->prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)');
                $st->execute([$version, Db::now()]);
                $pdo->commit();
            } catch (\Throwable $e) {
                $pdo->rollBack();
                throw new \RuntimeException('Migration ' . $version . ' fehlgeschlagen: ' . $e->getMessage(), 0, $e);
            }
            $ran[] = $version;
        }
        return $ran;
    }

    /** offene Migrationen (für Health-Check und Status) */
    public static function pending(): array
    {
        $done = array_flip(self::applied());
        return array_values(array_filter(array_map(static fn ($f) => basename($f, '.sql'), self::files()), static fn ($v) => !isset($done[$v])));
    }
}
