<?php
// Einstiegspunkt: alle Pfade ohne passende Datei unter public/ landen hier
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

App\App::run();
