<?php
// Tests ohne Fremdpakete: php tests/run.php
declare(strict_types=1);

$tmp = sys_get_temp_dir() . '/pistengaudi-test-' . getmypid();
putenv('APP_DATA_DIR=' . $tmp);
putenv('GOOGLE_CLIENT_ID=test-client.apps.googleusercontent.com');
putenv('GOOGLE_CLIENT_SECRET=geheim');
require __DIR__ . '/../src/bootstrap.php';

use App\Auth;
use App\Config;
use App\Http;
use App\Migrator;
use App\Paths;
use App\Saves;

ob_start(); // Ausgabe puffern, damit Sitzungsfunktionen wie im Webserver arbeiten (Header noch nicht gesendet)
$fail = 0;
$n = 0;
function check(string $name, bool $ok): void
{
    global $fail, $n;
    $n++;
    if (!$ok) {
        $fail++;
    }
    echo ($ok ? '  ok   ' : '  FEHLER ') . $name . PHP_EOL;
}

echo "Datenverzeichnis\n";
check('angelegt', is_dir(Paths::data()) && is_dir(Paths::sessions()));
check('liegt unter APP_DATA_DIR', str_starts_with(Paths::database(), $tmp));

echo "Migrationen\n";
check('vor dem ersten Lauf offen', count(Migrator::pending()) >= 1);
$ran = Migrator::migrate();
check('migrate führt 001_init aus', in_array('001_init', $ran, true));
check('zweiter Lauf ändert nichts', Migrator::migrate() === []);
check('keine offenen Migrationen', Migrator::pending() === []);

echo "Konfiguration\n";
putenv('ALLOWED_EMAILS=');
putenv('ALLOWED_DOMAINS=');
check('ohne Freigabeliste darf jeder', Auth::allowed('a@b.de'));
putenv('ALLOWED_EMAILS=Anna@Example.de, bob@test.de');
check('Freigabe per E-Mail (Groß/klein egal)', Auth::allowed('anna@example.de') && !Auth::allowed('eve@example.de'));
putenv('ALLOWED_EMAILS=');
putenv('ALLOWED_DOMAINS=verein.de');
check('Freigabe per Domain', Auth::allowed('x@verein.de') && !Auth::allowed('x@fremd.de'));
putenv('ALLOWED_DOMAINS=');
check('Config::bool', (putenv('X_TEST=ja') && Config::bool('X_TEST')) && !(putenv('X_TEST=0') && Config::bool('X_TEST')));

echo "Proxy-Header\n";
$_SERVER['HTTP_X_FORWARDED_PROTO'] = 'https';
check('HTTPS über X-Forwarded-Proto', Http::isHttps());
$_SERVER['HTTP_X_FORWARDED_PROTO'] = 'http';
check('HTTP über X-Forwarded-Proto', !Http::isHttps());
$_SERVER['REMOTE_ADDR'] = '172.18.0.2';
$_SERVER['HTTP_X_FORWARDED_FOR'] = '203.0.113.7, 10.0.0.1';
check('Client-IP aus X-Forwarded-For', Http::clientIp() === '203.0.113.7');
$_SERVER['HTTP_CF_CONNECTING_IP'] = '198.51.100.9';
check('CF-Connecting-IP hat Vorrang', Http::clientIp() === '198.51.100.9');
$_SERVER['HTTP_CF_CONNECTING_IP'] = 'kaputt';
check('ungültige Header werden ignoriert', Http::clientIp() === '203.0.113.7');

echo "Google-ID-Token\n";
$b64 = static fn (array $a): string => rtrim(strtr(base64_encode(json_encode($a)), '+/', '-_'), '=');
$tok = static fn (array $c): string => $b64(['alg' => 'RS256']) . '.' . $b64($c) . '.sig';
$good = ['iss' => 'https://accounts.google.com', 'aud' => 'test-client.apps.googleusercontent.com', 'exp' => time() + 300, 'nonce' => 'n1', 'sub' => '123', 'email' => 'a@b.de', 'email_verified' => true];
check('gültiges Token', is_array(Auth::claims($tok($good), 'n1')));
check('falscher Empfänger', Auth::claims($tok(['aud' => 'andere'] + $good), 'n1') === 'Empfänger');
check('falscher Aussteller', Auth::claims($tok(['iss' => 'evil.com'] + $good), 'n1') === 'Aussteller');
check('abgelaufen', Auth::claims($tok(['exp' => time() - 3600] + $good), 'n1') === 'abgelaufen');
check('falsche Nonce', Auth::claims($tok($good), 'n2') === 'Nonce');
check('E-Mail unbestätigt', is_string(Auth::claims($tok(['email_verified' => false] + $good), 'n1')));

echo "Spielstände\n";
$_SERVER['HTTP_X_FORWARDED_PROTO'] = 'https';
$uid = Auth::login('sub-1', 'a@b.de', 'Anna', '');
$uid2 = Auth::login('sub-2', 'c@d.de', 'Carl', '');
check('Benutzer angelegt', $uid > 0 && $uid2 > $uid && Auth::login('sub-1', 'a@b.de', 'Anna B.', '') === $uid);
$save = json_encode(['format' => 'gipfelglueck', 'v' => 2, 'money' => 100]);
check('gültiger Spielstand', Saves::valid($save) && !Saves::valid('{"format":"anders"}') && !Saves::valid('kein json'));
$r1 = Saves::store($uid, $save, null, '2.16.0');
check('erstes Speichern rev 1', $r1['ok'] && $r1['rev'] === 1);
$r2 = Saves::store($uid, $save, 1, '2.16.0');
check('Speichern auf rev 1 ergibt rev 2', $r2['ok'] && $r2['rev'] === 2);
$r3 = Saves::store($uid, $save, 1, '2.16.0');
check('veralteter Stand wird abgelehnt (Konflikt)', !$r3['ok'] && $r3['rev'] === 2);
$r4 = Saves::store($uid, str_replace('100', '200', $save), 'force', '2.16.0');
check('erzwungen überschreiben', $r4['ok'] && $r4['rev'] === 3);
$l = Saves::load($uid);
check('Laden liefert den neuesten Stand', $l !== null && $l['rev'] === 3 && str_contains($l['data'], '200'));
check('Spielstände sind je Benutzer getrennt', Saves::load($uid2) === null && Saves::meta($uid2) === null);
$hist = (int) App\Db::pdo()->query('SELECT COUNT(*) FROM save_history WHERE user_id = ' . $uid)->fetchColumn();
check('Sicherung eines älteren Stands', $hist >= 1);

// aufräumen
array_map('unlink', glob($tmp . '/sessions/*') ?: []);
@rmdir($tmp . '/sessions');
array_map('unlink', glob($tmp . '/*') ?: []);
@rmdir($tmp);

echo PHP_EOL . ($fail ? $fail . ' von ' . $n . ' Tests fehlgeschlagen' : 'Alle ' . $n . ' Tests bestanden') . PHP_EOL;
exit($fail ? 1 : 0);
