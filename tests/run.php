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
use App\Guestbook;
use App\Http;
use App\Migrator;
use App\Paths;
use App\Saves;
use App\Track;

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
$r1 = Saves::store($uid, 1, $save, null, '2.16.0');
check('erstes Speichern rev 1', $r1['ok'] && $r1['rev'] === 1);
$r2 = Saves::store($uid, 1, $save, 1, '2.16.0');
check('Speichern auf rev 1 ergibt rev 2', $r2['ok'] && $r2['rev'] === 2);
$r3 = Saves::store($uid, 1, $save, 1, '2.16.0');
check('veralteter Stand wird abgelehnt (Konflikt)', !$r3['ok'] && $r3['rev'] === 2);
$r4 = Saves::store($uid, 1, str_replace('100', '200', $save), 'force', '2.16.0');
check('erzwungen überschreiben', $r4['ok'] && $r4['rev'] === 3);
$own = str_replace('100', '201', $save);
Saves::store($uid2, 5, $save, null, '3.11.0');
Saves::store($uid2, 5, $own, 1, '3.11.0'); // Antwort (rev 2) geht verloren, das Gerät kennt nur rev 1
$r5 = Saves::store($uid2, 5, str_replace('100', '202', $save), 1, '3.11.0', '', [hash('sha256', $own)]);
check('eigener Stand mit verlorener Antwort ist kein Konflikt', $r5['ok'] && $r5['rev'] === 3);
$r6 = Saves::store($uid2, 5, $save, 1, '3.11.0', '', [hash('sha256', $own)]);
check('fremder Stand dazwischen bleibt ein Konflikt', !$r6['ok'] && $r6['rev'] === 3 && str_contains(Saves::load($uid2, 5)['data'], '202'));
Saves::delete($uid2, 5);
$l = Saves::load($uid, 1);
check('Laden liefert den neuesten Stand', $l !== null && $l['rev'] === 3 && str_contains($l['data'], '200'));
check('Spielstände sind je Benutzer getrennt', Saves::load($uid2, 1) === null && Saves::meta($uid2, 1) === null && Saves::list($uid2) === []);
$hist = (int) App\Db::pdo()->query('SELECT COUNT(*) FROM save_slot_history WHERE user_id = ' . $uid)->fetchColumn();
check('Sicherung eines älteren Stands', $hist >= 1);

echo "Spielstand-Plätze\n";
$s3 = Saves::store($uid, 3, str_replace('100', '333', $save), null, '2.20.0', '{"map":"Skiarena Donautal"}');
check('eigener Platz beginnt mit rev 1', $s3['ok'] && $s3['rev'] === 1);
check('Plätze sind getrennt', str_contains(Saves::load($uid, 3)['data'], '333') && str_contains(Saves::load($uid, 1)['data'], '200'));
$list = Saves::list($uid);
check('Liste der Plätze mit Beschreibung', count($list) === 2 && $list[0]['slot'] === 1 && $list[1]['slot'] === 3 && $list[1]['info'] === '{"map":"Skiarena Donautal"}' && !isset($list[0]['data']));
check('nur Plätze 1–5', Saves::validSlot(1) && Saves::validSlot(5) && !Saves::validSlot(0) && !Saves::validSlot(6) && !Saves::validSlot('2'));
check('Löschen mit veralteter Revision scheitert', !Saves::delete($uid, 3, 7) && Saves::load($uid, 3) !== null);
check('Platz löschen', Saves::delete($uid, 3, 1) && Saves::load($uid, 3) === null && count(Saves::list($uid)) === 1);
$s3b = Saves::store($uid, 3, $save, 1, '2.20.0');
check('gelöschter Platz startet neu mit rev 1', $s3b['ok'] && $s3b['rev'] === 1);
check('lange Beschreibung wird gekürzt', Saves::store($uid, 4, $save, null, '2.20.0', str_repeat('x', 5000))['ok'] && mb_strlen(Saves::meta($uid, 4)['info']) === Saves::MAX_INFO);

echo "Übernahme alter Spielstände (Migration 002)\n";
$pdo = App\Db::pdo();
$pdo->prepare('INSERT INTO saves (user_id, rev, data, size, game_version, updated_at) VALUES (?, 7, ?, 10, ?, ?)')->execute([$uid2, gzencode($save), '2.16.0', '2026-01-01 10:00:00']);
$pdo->exec(file_get_contents(__DIR__ . '/../migrations/002_save_slots.sql'));
$m2 = Saves::meta($uid2, 1);
check('alter Spielstand wird Platz 1 (Revision bleibt)', $m2 !== null && $m2['rev'] === 7 && Saves::load($uid2, 1)['data'] === $save);
check('Migration erneut ausführbar, ändert nichts', Saves::load($uid, 1)['rev'] === 3 && count(Saves::list($uid)) === 3);

echo "Version\n";
check('Version aus dem Service Worker', preg_match('/^\d+\.\d+\.\d+$/', App\App::version()) === 1);

echo "Hall of Fame\n";
check('Kurzname', App\Fame::shortName('Anna Maria Berger') === 'Anna B.' && App\Fame::shortName('Carl') === 'Carl' && App\Fame::shortName('  ') === 'Anonym');
check('Bestwerte eintragen', App\Fame::record($uid, ['map' => 'donautal', 'km' => 12.5, 'lifts' => 6, 'guests' => 900, 'rating' => 0.7]));
App\Fame::record($uid, ['map' => 'donautal', 'km' => 8, 'lifts' => 9, 'guests' => 1200, 'rating' => 0.5]);
App\Fame::record($uid2, ['map' => 'donautal', 'km' => 20, 'lifts' => 3, 'guests' => 300, 'rating' => 0.9]);
$b = App\Fame::board($uid)['donautal'] ?? [];
check('je Wert das Maximum', count($b) === 2 && $b[1]['km'] === 12.5 && $b[1]['lifts'] === 9 && $b[1]['guests'] === 1200 && $b[1]['rating'] === 0.7 && $b[1]['me']);
check('sortiert nach Pistenkilometern, Namen gekürzt', $b[0]['km'] === 20.0 && $b[0]['name'] === 'Carl' && !$b[0]['me']);
check('ungültige Angaben werden ignoriert', !App\Fame::record($uid, ['map' => '../x', 'km' => 5]) && !App\Fame::record($uid, 'kaputt') && !App\Fame::record($uid, ['map' => 'x', 'km' => 0, 'lifts' => 0]));
App\Fame::record($uid, ['map' => 'ischgl', 'km' => 99999, 'lifts' => 2]);
check('Werte werden begrenzt', (App\Fame::board($uid)['ischgl'][0]['km'] ?? 0) === 1000.0);
App\Fame::setHidden($uid2, true);
check('ausgeblendet für andere', count(App\Fame::board($uid)['donautal']) === 1 && count(App\Fame::board($uid2)['donautal']) === 2 && App\Fame::hidden($uid2));
App\Fame::setHidden($uid2, false);
check('wieder sichtbar', count(App\Fame::board($uid)['donautal']) === 2);

echo "Skigebiete ansehen\n";
$info = static fn (string $map, string $mode, float $km): string => json_encode(['map' => $map, 'mode' => $mode, 'km' => $km]);
Saves::store($uid2, 1, str_replace('100', '111', $save), null, '2.22.0', $info('donautal', 'karriere', 3));
Saves::store($uid2, 2, str_replace('100', '222', $save), null, '2.22.0', $info('donautal', 'karriere', 9));
Saves::store($uid2, 3, str_replace('100', '333', $save), null, '2.22.0', $info('donautal', 'sandbox', 50));
$v = App\Fame::viewSave($uid, $uid2, 'donautal');
check('bester Karriere-Spielstand des Gebiets', $v !== null && $v['slot'] === 2 && str_contains($v['data'], '222') && $v['name'] === 'Carl');
check('Board liefert die Kennung zum Ansehen', (App\Fame::board($uid)['donautal'][0]['uid'] ?? 0) === $uid2);
check('ohne Eintrag oder Spielstand nichts', App\Fame::viewSave($uid, $uid2, 'ischgl') === null && App\Fame::viewSave($uid, 999, 'donautal') === null && App\Fame::viewSave($uid, $uid2, '../x') === null);
App\Fame::setHidden($uid2, true);
check('ausgeblendete Spieler kann man nicht ansehen', App\Fame::viewSave($uid, $uid2, 'donautal') === null && App\Fame::viewSave($uid2, $uid2, 'donautal') !== null);
App\Fame::setHidden($uid2, false);

echo "Nickname\n";
$nick = static fn ($v) => App\Fame::cleanNickname($v);
check('gültige Nicknames', $nick('Pistenfuchs') === 'Pistenfuchs' && $nick('  Ski   Hase 7 ') === 'Ski Hase 7' && $nick('Jörg_99') === 'Jörg_99' && $nick('a.bc') === 'a.bc' && $nick('a.b') === '!zeichen');
check('zu kurz / zu lang', $nick('ab') === '!laenge' && $nick(str_repeat('x', 21)) === '!laenge' && $nick(5) === '!ungueltig');
check('ungültige Zeichen', $nick('<b>Max</b>') === '!zeichen' && $nick('-Max') === '!zeichen' && $nick('Ma__x') === '!zeichen' && $nick('😀😀😀') === '!zeichen');
check('gesperrte Wörter, auch verschleiert', $nick('Admin123') === '!wort' && $nick('F4ck_Fuck') === '!wort' && $nick('Pisten Gaudi') === '!wort' && $nick('n4zi') === '!wort');
check('ohne Nickname gekürzter Name', App\Fame::nickname($uid2) === null && App\Fame::board($uid)['donautal'][0]['name'] === 'Carl');
check('Nickname setzen', App\Fame::setNickname($uid2, 'Schneekönig') === ['ok' => true, 'nickname' => 'Schneekönig'] && App\Fame::nickname($uid2) === 'Schneekönig');
check('in der Hall of Fame und beim Ansehen', App\Fame::board($uid)['donautal'][0]['name'] === 'Schneekönig' && App\Fame::viewSave($uid, $uid2, 'donautal')['name'] === 'Schneekönig');
check('schon vergeben (Groß-/Kleinschreibung, Leerzeichen egal)', App\Fame::setNickname($uid, 'schnee könig') === ['ok' => false, 'error' => 'vergeben']);
check('eigenen Nickname anders schreiben', App\Fame::setNickname($uid2, 'SchneeKönig')['ok'] && App\Fame::nickname($uid2) === 'SchneeKönig');
check('ändern gibt den alten frei', App\Fame::setNickname($uid2, 'Talfahrer')['ok'] && App\Fame::setNickname($uid, 'Schneekönig')['ok']);
check('Fehler beim Setzen ändert nichts', App\Fame::setNickname($uid, 'x')['error'] === 'laenge' && App\Fame::nickname($uid) === 'Schneekönig');

echo "Admin\n";
putenv('ADMIN_EMAILS=Boss@Example.de, a@b.de');
check('Admin aus ADMIN_EMAILS (Groß/klein egal)', App\Admin::isAdmin('boss@example.de') && App\Admin::isAdmin('a@b.de') && !App\Admin::isAdmin('c@d.de') && !App\Admin::isAdmin(''));
Auth::login('sub-1', 'a@b.de', 'Anna B.', '');
check('/me meldet Admin', (Auth::user()['admin'] ?? false) === true);
$list = App\Admin::users();
$carl = array_values(array_filter($list, static fn ($u) => $u['id'] === $uid2))[0] ?? null;
check('Benutzerliste mit vollem Namen, E-Mail, Nickname und Spielständen', $carl !== null && $carl['name'] === 'Carl' && $carl['email'] === 'c@d.de' && $carl['nickname'] === 'Talfahrer' && count($carl['slots']) >= 2 && in_array('donautal', array_map(static fn ($x) => $x['info']['map'] ?? null, $carl['slots']), true) && $carl['blocked'] === null);
check('Admins lassen sich nicht sperren', App\Admin::setBlocked($uid, $uid, true) === 'admin' && App\Admin::setBlocked($uid, 99999, true) === 'unbekannt');
check('Benutzer sperren', App\Admin::setBlocked($uid, $uid2, true, 'Test') === null && App\Admin::blocked($uid2)['reason'] === 'Test');
check('gesperrt: nicht in der Hall of Fame, nicht ansehbar', count(App\Fame::board($uid)['donautal']) === 1 && App\Fame::viewSave($uid, $uid2, 'donautal') === null);
Auth::login('sub-2', 'c@d.de', 'Carl', '');
Auth::$blocked = false;
check('gesperrte Sitzung wird beendet', Auth::user() === null && Auth::$blocked);
Auth::$blocked = false;
check('Benutzer entsperren', App\Admin::setBlocked($uid, $uid2, false) === null && App\Admin::blocked($uid2) === null && count(App\Fame::board($uid)['donautal']) === 2);
Auth::login('sub-2', 'c@d.de', 'Carl', '');
check('nach dem Entsperren wieder angemeldet, kein Admin', (Auth::user()['id'] ?? 0) === $uid2 && (Auth::user()['admin'] ?? true) === false);
putenv('ADMIN_EMAILS');

echo "Impressum und Datenschutz\n";
$legal = static function (string $page): string { ob_start(); require __DIR__ . '/../templates/legal.php'; return (string) ob_get_clean(); };
$imp = $legal('impressum'); $ds = $legal('datenschutz');
check('Impressum mit Anschrift und E-Mail', str_contains($imp, 'Moritz Epple') && str_contains($imp, '78567 Fridingen') && str_contains($imp, 'mailto:mo@epple-online.de') && str_contains($imp, '§ 5 DDG'));
check('Datenschutz nennt Google, Cloudflare und Rechte', str_contains($ds, 'Google Ireland') && str_contains($ds, 'Cloudflare') && str_contains($ds, 'Art. 15 DSGVO') && str_contains($ds, 'Baden-Württemberg'));

echo "Content-Security-Policy\n";
$csp = [];
foreach (explode(';', Http::CSP) as $part) {
    $w = preg_split('/\s+/', trim($part)) ?: [];
    if ($w && $w[0] !== '') {
        $csp[array_shift($w)] = $w;
    }
}
check('Skripte nur von hier, ohne Inline und eval', ($csp['script-src'] ?? null) === ["'self'"]);
check('keine fremden Quellen außer data:/blob:', !preg_match('#https?:|\*#', Http::CSP));
check('object-src none, base-uri none, frame-ancestors self', ($csp['object-src'] ?? null) === ["'none'"] && ($csp['base-uri'] ?? null) === ["'none'"] && ($csp['frame-ancestors'] ?? null) === ["'self'"]);
$rep = Http::cspReportLine('{"csp-report":{"document-uri":"https://x.de/?code=geheim","violated-directive":"script-src-elem","effective-directive":"script-src-elem","blocked-uri":"inline","source-file":"https://x.de/","line-number":12}}');
check('Bericht (csp-report) wird eine Logzeile ohne Abfrageteil', $rep === 'CSP-Verstoß: script-src-elem blockiert inline auf https://x.de/ (https://x.de/:12)');
$rep2 = Http::cspReportLine('[{"type":"csp-violation","body":{"documentURL":"https://x.de/","effectiveDirective":"img-src","blockedURL":"https://evil.example/a.png"}}]');
check('Bericht (Reporting-API) wird gelesen', $rep2 !== null && str_contains($rep2, 'img-src blockiert https://evil.example/a.png'));
check('unbrauchbarer Bericht wird ignoriert', Http::cspReportLine('kaputt') === null && Http::cspReportLine('{"x":1}') === null);
check('Steuerzeichen werden entfernt', !str_contains((string) Http::cspReportLine('{"csp-report":{"blocked-uri":"a\nb"}}'), "\n"));
$js = Http::jsReportLine('{"v":"2.53.0","where":"Bildschleife","msg":"x is undefined","stack":"TypeError: x is undefined\\n    at f (https://x.de/js/ui.js?v=2:10:5)\\n    at g (https://x.de/js/main.js:3:1)"}', 'Mozilla/5.0 (iPhone)');
check('JS-Fehlerbericht wird eine Logzeile mit Version, Ort, Stapel und Browser', $js === 'JS-Fehler 2.53.0 [Bildschleife]: x is undefined | TypeError: x is undefined < at f (/js/ui.js?v=2:10:5) < at g (/js/main.js:3:1) | Mozilla/5.0 (iPhone)');
check('unbrauchbarer JS-Fehlerbericht wird ignoriert', Http::jsReportLine('kaputt') === null && Http::jsReportLine('{"msg":""}') === null && Http::jsReportLine('{"msg":3}') === null);
check('JS-Fehlerbericht ohne Zeilenumbrüche', !str_contains((string) Http::jsReportLine('{"msg":"a\\nb","where":"c\\nd"}', "u\na"), "\n"));

echo "Gleichzeitiges Schreiben\n";
// ein anderer Vorgang hält die Schreibsperre: Speichern wartet, scheitert dann als „belegt“ und schreibt nichts
$before = Saves::meta($uid, 1);
$other = new PDO('sqlite:' . Paths::database(), null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$other->exec('BEGIN IMMEDIATE');
App\Db::pdo()->exec('PRAGMA busy_timeout = 200');
$busyErr = null;
try {
    Saves::store($uid, 1, str_replace('100', '999', $save), $before['rev'], '2.50.0');
} catch (\PDOException $e) {
    $busyErr = $e;
}
check('belegte Datenbank wird als „belegt“ erkannt', $busyErr !== null && App\Db::busy($busyErr));
check('andere Fehler sind nicht „belegt“', !App\Db::busy(new \PDOException('no such table: x')) && !App\Db::busy(new \RuntimeException('x')));
$other->exec('ROLLBACK');
check('dabei wurde nichts geschrieben', Saves::meta($uid, 1)['rev'] === $before['rev'] && !str_contains(Saves::load($uid, 1)['data'], '999'));
check('nach dem Freigeben klappt derselbe Versuch', Saves::store($uid, 1, str_replace('100', '999', $save), $before['rev'], '2.50.0')['ok']);
// Sicherung wird in der Datenbank kopiert (nicht über PHP): Inhalt bleibt lesbar
App\Db::pdo()->exec("UPDATE save_slot_history SET saved_at = '2000-01-01 00:00:00' WHERE user_id = " . $uid);
$h0 = (int) App\Db::pdo()->query('SELECT COUNT(*) FROM save_slot_history WHERE user_id = ' . $uid . ' AND slot = 1')->fetchColumn();
$revH = Saves::meta($uid, 1)['rev'];
Saves::store($uid, 1, str_replace('100', '777', $save), $revH, '2.50.0');
$hrow = App\Db::pdo()->query('SELECT rev, data FROM save_slot_history WHERE user_id = ' . $uid . ' AND slot = 1 ORDER BY id DESC LIMIT 1')->fetch();
check('Sicherung enthält den vorigen Stand', (int) $hrow['rev'] === $revH && str_contains((string) gzdecode($hrow['data']), '999') && (int) App\Db::pdo()->query('SELECT COUNT(*) FROM save_slot_history WHERE user_id = ' . $uid . ' AND slot = 1')->fetchColumn() === min(10, $h0 + 1));
App\Db::pdo()->exec('PRAGMA busy_timeout = 5000');

echo "Hall of Fame: Gesamtliste\n";
$ta = Auth::login('top-a', 'top-a@x.de', 'Toni Alpin', '');
App\Fame::record($ta, ['map' => 'soelden', 'km' => 30, 'lifts' => 4, 'money' => 500000]);
App\Fame::record($ta, ['map' => 'ischgl', 'km' => 45, 'lifts' => 5, 'money' => 100000]);
App\Fame::record($ta, ['map' => 'ischgl', 'km' => 40, 'lifts' => 5, 'money' => 2000000]);
App\Fame::record($ta, ['map' => 'sellaronda', 'km' => 10, 'lifts' => 2, 'money' => -50000]);
$mine = array_values(array_filter(App\Fame::top($ta)['top'], static fn ($e) => $e['uid'] === $ta));
check('je Spieler eine Zeile mit dem besten Gebiet', count($mine) === 1 && $mine[0]['map'] === 'ischgl' && $mine[0]['km'] === 45.0 && $mine[0]['me']);
check('Geld ist der höchste Kontostand', $mine[0]['money'] === 2000000);
check('Schulden zählen als 0', (int) App\Db::pdo()->query("SELECT money FROM fame WHERE user_id = $ta AND map = 'sellaronda'")->fetchColumn() === 0);
$t = App\Fame::top($uid)['top'];
$sorted = array_map(static fn ($e) => $e['km'], $t);
$desc = $sorted; rsort($desc);
check('sortiert nach Pistenkilometern, Plätze fortlaufend', $sorted === $desc && array_column($t, 'rank') === range(1, count($t)) && $t[0]['km'] === 1000.0 && $t[0]['me']);
App\Fame::setHidden($ta, true);
check('ausgeblendet: nur für sich selbst in der Gesamtliste', !in_array($ta, array_column(App\Fame::top($uid)['top'], 'uid'), true) && in_array($ta, array_column(App\Fame::top($ta)['top'], 'uid'), true));
App\Fame::setHidden($ta, false);
for ($i = 0; $i < 55; $i++) {
    $u = Auth::login('top-x' . $i, 'x' . $i . '@x.de', 'Spieler ' . $i, '');
    App\Fame::record($u, ['map' => 'arlberg', 'km' => 100 + $i, 'lifts' => 3, 'money' => 1000 * $i]);
}
$tt = App\Fame::top($ta);
check('höchstens 50 Plätze', count($tt['top']) === App\Fame::TOP && count(App\Fame::top($uid)['top']) === App\Fame::TOP);
check('eigener Platz außerhalb der Top 50 kommt dazu', $tt['me'] !== null && $tt['me']['uid'] === $ta && $tt['me']['rank'] > App\Fame::TOP && !in_array($ta, array_column($tt['top'], 'uid'), true));
check('in den Top 50 kein Extraplatz', App\Fame::top($uid)['me'] === null);

echo "Gästebuch\n";
check('Text wird bereinigt', Guestbook::clean("  Hallo\r\n\r\n\r\n\r\nWelt \x07 ") === "Hallo\n\nWelt" && Guestbook::clean("a\u{202E}b") === 'ab');
check('leer, zu lang, kein Text', Guestbook::clean(" \n ") === '!leer' && Guestbook::clean(str_repeat('ä', Guestbook::MAX_LEN + 1)) === '!laenge'
    && Guestbook::clean(str_repeat('ä', Guestbook::MAX_LEN)) === str_repeat('ä', Guestbook::MAX_LEN) && Guestbook::clean(42) === '!ungueltig' && Guestbook::clean("\xff") === '!ungueltig');
$g1 = Guestbook::add($uid, 'Tolles Spiel! <b>fett</b>');
check('Eintrag schreiben', $g1['ok'] && $g1['entry']['mine'] && $g1['entry']['text'] === 'Tolles Spiel! <b>fett</b>');
check('Mindestabstand zwischen zwei Einträgen', Guestbook::add($uid, 'gleich noch einer') === ['ok' => false, 'error' => 'zu_schnell']);
check('leerer Eintrag abgelehnt', Guestbook::add($uid2, '   ') === ['ok' => false, 'error' => 'leer']);
$g2 = Guestbook::add($uid2, 'Mehr Lifte bitte');
$gl = Guestbook::list($uid);
check('neueste zuerst, mit Anzeigenamen', $g2['ok'] && $gl[0]['id'] === $g2['entry']['id'] && $gl[1]['id'] === $g1['entry']['id'] && !$gl[0]['mine'] && $gl[1]['mine'] && $gl[0]['name'] === App\Fame::display(App\Fame::nickname($uid2), 'Carl'));
App\Admin::setBlocked($uid, $uid2, true, 'Test');
check('Einträge gesperrter Spieler sieht nur er selbst', !in_array($g2['entry']['id'], array_column(Guestbook::list($uid), 'id'), true) && in_array($g2['entry']['id'], array_column(Guestbook::list($uid2), 'id'), true));
App\Admin::setBlocked($uid, $uid2, false);
App\Db::pdo()->exec("UPDATE guestbook SET created_at = '2000-01-01 00:00:00'");
for ($i = 0; $i < Guestbook::PER_DAY; $i++) {
    App\Db::pdo()->prepare('INSERT INTO guestbook (user_id, text, created_at) VALUES (?, ?, ?)')->execute([$ta, 'Nr. ' . $i, date('Y-m-d H:i:s', time() - 3600 - $i * 60)]);
}
check('höchstens ' . Guestbook::PER_DAY . ' Einträge am Tag', Guestbook::add($ta, 'noch einer')['error'] === 'zu_viele');
for ($i = 0; $i < Guestbook::SHOW; $i++) {
    App\Db::pdo()->prepare('INSERT INTO guestbook (user_id, text, created_at) VALUES (?, ?, ?)')->execute([$uid2, 'Alt ' . $i, '2001-01-01 00:00:00']);
}
check('es werden höchstens ' . Guestbook::SHOW . ' gezeigt', count(Guestbook::list($uid)) === Guestbook::SHOW);
check('löschen', Guestbook::delete($uid, $g1['entry']['id']) && !Guestbook::delete($uid, $g1['entry']['id']) && !in_array($g1['entry']['id'], array_column(Guestbook::list($uid), 'id'), true));

echo "Spielauswertung\n";
// API-Aufruf wie im Webserver: Status und Ausgabe
$api = static function (string $method, string $path, ?string $body = null, bool $csrf = true): array {
    $_SERVER['HTTP_X_PISTENGAUDI'] = $csrf ? '1' : '';
    $_SERVER['CONTENT_TYPE'] = 'application/json';
    Http::$input = $body;
    $_GET = [];
    parse_str((string) parse_url($path, PHP_URL_QUERY), $_GET);
    $path = (string) parse_url($path, PHP_URL_PATH);
    http_response_code(200);
    ob_start();
    App\Api::handle($method, $path);
    $out = (string) ob_get_clean();
    Http::$input = null;
    return [http_response_code(), $out];
};
$pkt = static fn (array $ev, array $over = []): string => (string) json_encode($over + ['se' => 'k3f9x2', 'g' => 812734551, 'platz' => 1, 'modus' => 'karriere', 'karte' => 'montafon', 'v' => '2.58.0', 'ev' => $ev]);
$evBau = [12, 'bau', '1w3', ['aktion' => 'neu', 'art' => 'lift', 'typ' => 'schlepp', 'kosten' => 85000, 'geld' => 215000]];
$evTag = [301, 'tag', '1w3', ['gaeste' => 120, 'zufr' => 62.5, 'wetter' => 'sonne', 'besch' => ['queue', 'hunger'], 'tempo' => [0, 40, 150, 0, 0, 0], 'ruf' => null]];
$month = Track::dir() . '/' . gmdate('Y-m') . '.jsonl';
$lines = static fn (): array => is_file($month) ? array_values(array_filter(explode("\n", (string) file_get_contents($month)))) : [];
// Kopf einer ZIP-Datei lesen (eigener kleiner Leser: prüft das selbst geschriebene Format, auch ohne Erweiterung zip)
$unzip = static function (string $zip): array {
    $eocd = strrpos($zip, pack('V', 0x06054b50));
    if ($eocd === false) {
        return [];
    }
    $e = unpack('Vsig/vd/vdc/ven/vtot/Vsize/Voff/vcl', substr($zip, $eocd, 22));
    $out = [];
    $pos = $e['off'];
    for ($i = 0; $i < $e['tot']; $i++) {
        $c = unpack('Vsig/vmade/vneed/vflag/vmeth/vtime/vdate/Vcrc/Vcsize/Vsize/vnlen/vxlen/vclen/vdisk/viattr/Veattr/Voff', substr($zip, $pos, 46));
        $name = substr($zip, $pos + 46, $c['nlen']);
        $l = unpack('Vsig/vneed/vflag/vmeth/vtime/vdate/Vcrc/Vcsize/Vsize/vnlen/vxlen', substr($zip, $c['off'], 30));
        $data = (string) gzinflate(substr($zip, $c['off'] + 30 + $l['nlen'] + $l['xlen'], $c['csize']));
        $out[$name] = ['data' => $data, 'ok' => $l['sig'] === 0x04034b50 && crc32($data) === $c['crc'] && $l['crc'] === $c['crc'] && strlen($data) === $c['size'] && $l['size'] === $c['size']];
        $pos += 46 + $c['nlen'] + $c['xlen'] + $c['clen'];
    }
    return $out;
};
check('Datenschutz beschreibt die Auswertung (Pseudonym, 6 Monate, Widerspruch, KI)', str_contains($ds, 'Auswertung des Spielverlaufs') && str_contains($ds, 'Pseudonym') && str_contains($ds, '6 Monate') && str_contains($ds, 'Art. 21 DSGVO') && str_contains($ds, 'Anthropic') && !str_contains($ds, 'ohne Analyse- oder Tracking-Dienste'));
putenv('ADMIN_EMAILS=a@b.de');
Auth::logout();
check('ohne Anmeldung 401', $api('POST', '/track', $pkt([$evBau]))[0] === 401);
Auth::login('sub-2', 'c@d.de', 'Carl', '');
check('ohne X-Pistengaudi abgelehnt', $api('POST', '/track', $pkt([$evBau]), false)[0] === 403);
check('nach der Installation aus: 410', !Track::enabled() && $api('POST', '/track', $pkt([$evBau]))[0] === 410);
check('dabei entsteht keine Datei (auch kein Salz)', !is_dir(Track::dir()) || glob(Track::dir() . '/*') === []);
check('Schalter und Größe nur für Admins', $api('GET', '/admin/track')[0] === 403 && $api('PUT', '/admin/track', '{"an":true}')[0] === 403 && !Track::enabled());
check('Download nur für Admins', $api('GET', '/admin/auswertung')[0] === 403);
Auth::login('sub-1', 'a@b.de', 'Anna B.', '');
[$st, $out] = $api('PUT', '/admin/track', '{"an":true}');
$u = json_decode($out, true);
check('Admin schaltet ein', $st === 200 && Track::enabled() && $u['an'] === true && $u['bytes'] === 0 && $u['monate'] === [] && $u['grenzeMonat'] === Track::MAX_MONTH && $u['aufbewahrung'] === 6);
check('ungültiger Schalter abgelehnt', $api('PUT', '/admin/track', '{"an":"ja"}')[0] === 422 && Track::enabled());
Auth::login('sub-2', 'c@d.de', 'Carl', '');
$_SERVER['REMOTE_ADDR'] = '192.0.2.44';
$_SERVER['HTTP_USER_AGENT'] = 'Mozilla/5.0 (iPhone) Testbrowser';
check('eingeschaltet: gültiges Paket 204', $api('POST', '/track', $pkt([$evBau, $evTag]))[0] === 204);
$L = $lines();
$row = json_decode($L[0] ?? '', true);
check('eine Zeile mit Pseudonym und Serverzeit', count($L) === 1 && $row['p'] === Track::pseudonym($uid2) && preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/', $row['ts']) === 1 && $row['g'] === 812734551 && count($row['ev']) === 2 && $row['ev'][1][3]['besch'] === ['queue', 'hunger']);
check('ohne E-Mail, Name, IP und Browserkennung', !str_contains($L[0], 'c@d.de') && !str_contains($L[0], 'Carl') && !str_contains($L[0], '192.0.2.44') && !str_contains($L[0], '198.51.100.9') && !str_contains($L[0], 'iPhone') && !isset($row['ip']));
check('Pseudonym: 12 Zeichen, gleiches Konto gleich, anderes Konto anders', preg_match('/^[0-9a-f]{12}$/', Track::pseudonym($uid)) === 1 && Track::pseudonym($uid2) === $row['p'] && Track::pseudonym($uid) !== Track::pseudonym($uid2));
check('Salz mit 32 Byte, nur für den Server lesbar', strlen((string) file_get_contents(Track::dir() . '/salz')) === 32 && (fileperms(Track::dir() . '/salz') & 0077) === 0);
check('zu großer Körper: 413, nichts geschrieben', $api('POST', '/track', $pkt([$evBau], ['x' => str_repeat('a', Track::MAX_BODY)]))[0] === 413 && count($lines()) === 1);
check('unbekannter Typ: nichts geschrieben', $api('POST', '/track', $pkt([[5, 'klick', '1w3', ['x' => 1]]]))[0] === 204 && count($lines()) === 1);
check('Freitext in den Daten: nichts geschrieben', $api('POST', '/track', $pkt([[5, 'bau', '1w3', ['typ' => 'Hallo Welt!']], [6, 'nein', '1w3', ['was' => 'lift', 'mail' => 'a@b.de']]]))[0] === 204 && count($lines()) === 1);
check('zu tief, Liste statt Objekt, ungültige Spielzeit: nichts geschrieben', $api('POST', '/track', $pkt([[5, 'bau', '1w3', ['a' => [['b' => 1]]]], [5, 'bau', '1w3', [1, 2]], [5, 'bau', 'Jahr 1', ['typ' => 'lift']], [-1, 'bau', '1w3', []]]))[0] === 204 && count($lines()) === 1);
check('ungültige Kopfangaben oder mehr als 100 Ereignisse: nichts geschrieben', $api('POST', '/track', $pkt([$evBau], ['modus' => 'cheat']))[0] === 204 && $api('POST', '/track', $pkt([$evBau], ['v' => '<b>']))[0] === 204
    && $api('POST', '/track', $pkt(array_fill(0, 101, $evBau)))[0] === 204 && $api('POST', '/track', 'kein json')[0] === 204 && count($lines()) === 1);
check('ungültige Ereignisse fallen weg, gültige bleiben', $api('POST', '/track', $pkt([[5, 'klick', '1w3', []], [7, 'ui', '', ['reiter_finance' => 2]]]))[0] === 204 && count($lines()) === 2 && count(json_decode($lines()[1], true)['ev']) === 1 && str_contains($lines()[1], '"ui","",{"reiter_finance":2}'));
Auth::login('sub-1', 'a@b.de', 'Anna B.', '');
$api('POST', '/track', $pkt([$evBau], ['platz' => 3, 'modus' => 'sandbox', 'karte' => 'fantasie']));
[$st, $out] = $api('GET', '/admin/track');
$u = json_decode($out, true);
clearstatcache();
check('Größenanzeige stimmt mit der Datei überein', $st === 200 && count($lines()) === 3 && $u['bytes'] === filesize($month) && $u['monate'][0]['monat'] === gmdate('Y-m') && $u['monate'][0]['bytes'] === filesize($month) && $u['aeltester'] === gmdate('Y-m'));
// Monatsgrenze: Datei auf MAX_MONTH aufblähen (dünn, belegt keinen Platz)
$big = Track::dir() . '/' . gmdate('Y-m', strtotime('+40 days')) . '.jsonl';
$h = fopen($big, 'w'); ftruncate($h, Track::MAX_MONTH); fclose($h);
check('volle Monatsdatei: nichts mehr geschrieben', !Track::store($uid, $pkt([$evBau]), strtotime('+40 days')) && filesize($big) === Track::MAX_MONTH);
unlink($big);
// Widerspruch
$pCarl = Track::exclude($uid2);
Auth::login('sub-2', 'c@d.de', 'Carl', '');
check('Konto auf der Widerspruchsliste: 410, nichts geschrieben', Track::excluded($pCarl) && $api('POST', '/track', $pkt([$evBau]))[0] === 410 && count($lines()) === 3);
check('Widerspruchsliste ohne doppelte Einträge', Track::exclude($uid2) === $pCarl && count(file(Track::dir() . '/ohne')) === 1);
file_put_contents(Track::dir() . '/ohne', '');
// Kennzahlen eines Spielstands (Quelle A)
$snap = Track::snapshot(['format' => 'gipfelglueck', 'mode' => 'karriere', 'map' => 'montafon', 'year' => 3, 'season' => 'winter', 'day' => 11, 'money' => 412000.4, 'loan' => 0, 'reputation' => 0.7123, 'record' => 840, 'price' => 44, 'tutorial' => -1,
    'lifts' => [['type' => 'schlepp', 'name' => 'Annas Lift'], ['type' => 'schlepp'], ['type' => 'sessel4', 'build' => ['days' => 3]], ['type' => 'gondel', 'feeder' => true]],
    'paths' => [['type' => 'piste', 'name' => 'Geheimtipp'], ['type' => 'rodel']], 'buildings' => [['type' => 'huette', 'level' => 2, 'name' => 'Zur Gams'], ['type' => 'huette'], ['type' => 'kanone'], ['type' => '<script>']],
    'village' => ['done' => ['bus']], 'goalsDone' => ['lift1', 'piste2'], 'seals' => ['x'], 'history' => [[], []], 'seasonLog' => [['year' => 1, 'season' => 'winter', 'income' => 310000, 'costs' => 240000, 'pause' => 10000, 'tax' => 9000, 'guests' => 8200, 'build' => 5]]]);
check('Spielstand: Zahlen und Typen je Art', $snap['modus'] === 'karriere' && $snap['karte'] === 'montafon' && $snap['tag'] === 12 && $snap['geld'] === 412000 && $snap['ruf'] === 0.71
    && $snap['lifte'] === ['schlepp' => 2, 'sessel4' => 1] && $snap['zubringer'] === 1 && $snap['wege'] === ['piste' => 1, 'rodel' => 1] && $snap['gebaeude'] === ['huette' => ['1' => 1, '2' => 1], 'kanone' => ['1' => 1]] && $snap['baustellen'] === 1
    && $snap['dorf'] === ['bus'] && $snap['ziele'] === 2 && $snap['siegel'] === 1 && $snap['tage'] === 2 && $snap['saisons'][0] === ['j' => 1, 's' => 'winter', 'ein' => 310000, 'aus' => 250000, 'steuer' => 9000, 'bau' => 5, 'gaeste' => 8200]);
check('Spielstand: keine frei vergebenen Namen, fehlende Felder bleiben weg', !str_contains((string) json_encode($snap), 'Anna') && !str_contains((string) json_encode($snap), 'Gams') && !str_contains((string) json_encode($snap), 'script')
    && !isset(Track::snapshot(['format' => 'gipfelglueck'])['geld']) && Track::snapshot(['format' => 'gipfelglueck'])['karte'] === 'fantasie');
// Download
Saves::store($uid2, 2, json_encode(['format' => 'gipfelglueck', 'v' => 2, 'mode' => 'karriere', 'map' => 'montafon', 'year' => 2, 'money' => 5000, 'lifts' => [['type' => 'schlepp', 'name' => 'Carls Lift']]]), 'force', '2.58.0', '{"name":"Carls Gebiet"}');
Auth::login('sub-1', 'a@b.de', 'Anna B.', '');
[$st, $zip] = $api('GET', '/admin/auswertung?monate=3');
$Z = $unzip($zip);
$salt = (string) file_get_contents(Track::dir() . '/salz');
$all = implode("\n", array_column($Z, 'data'));
check('Download: ZIP mit den erwarteten Dateien', $st === 200 && array_keys($Z) === ['LIESMICH.md', 'ereignisse-' . gmdate('Y-m') . '.jsonl', 'spielstaende.jsonl', 'gaestebuch.jsonl'] && !in_array(false, array_column($Z, 'ok'), true));
check('Download: Ereignisse unverändert, kein Salz', $Z['ereignisse-' . gmdate('Y-m') . '.jsonl']['data'] === file_get_contents($month) && !str_contains($zip, 'salz') && !str_contains($zip, $salt) && !str_contains($all, $salt) && !str_contains($all, bin2hex($salt)));
check('Download: ohne E-Mail-Adressen und Namen', !str_contains($all, 'a@b.de') && !str_contains($all, 'c@d.de') && !str_contains($all, 'Carl') && !str_contains($all, 'Talfahrer') && !str_contains($all, 'Anna'));
$sl = array_map(static fn ($l) => json_decode($l, true), array_filter(explode("\n", $Z['spielstaende.jsonl']['data'])));
$carlSave = array_values(array_filter($sl, static fn ($r) => $r['p'] === Track::pseudonym($uid2) && $r['platz'] === 2))[0] ?? null;
check('Download: Spielstände mit Pseudonym (Quelle A)', count($sl) === count(App\Db::pdo()->query('SELECT 1 FROM save_slots')->fetchAll()) && $carlSave !== null && $carlSave['lifte'] === ['schlepp' => 1] && $carlSave['v'] === '2.58.0' && $carlSave['geld'] === 5000);
$gl = array_map(static fn ($l) => json_decode($l, true), array_filter(explode("\n", $Z['gaestebuch.jsonl']['data'])));
check('Download: Gästebuch mit Pseudonym statt Namen', count($gl) > 0 && in_array(Track::pseudonym($uid2), array_column($gl, 'p'), true) && in_array('Mehr Lifte bitte', array_column($gl, 'text'), true) && !isset($gl[0]['name']));
check('Download: LIESMICH beschreibt alle Ereignistypen', !array_filter(array_keys(Track::TYPES), static fn ($t) => !str_contains($Z['LIESMICH.md']['data'], '### `' . $t . '`')) && str_contains($Z['LIESMICH.md']['data'], 'spielstaende.jsonl'));
if (class_exists('ZipArchive')) {
    $zf = tempnam(sys_get_temp_dir(), 'pgzip');
    file_put_contents($zf, $zip);
    $za = new ZipArchive();
    check('Download: ZipArchive liest das Paket', $za->open($zf) === true && $za->numFiles === 4 && $za->getFromName('gaestebuch.jsonl') === $Z['gaestebuch.jsonl']['data']);
    $za->close();
    unlink($zf);
}
App\Admin::setBlocked($uid, $uid2, true, 'Test');
$Zb = $unzip(file_get_contents($f = Track::export(0)) ?: '');
unlink($f);
check('Download: gesperrte Konten fehlen in Spielständen und Gästebuch', !str_contains($Zb['spielstaende.jsonl']['data'], Track::pseudonym($uid2)) && !str_contains($Zb['gaestebuch.jsonl']['data'], Track::pseudonym($uid2)));
App\Admin::setBlocked($uid, $uid2, false);
// Löschen, Aufbewahrung, Abschalten
$before = count($lines());
Track::store($uid2, $pkt([$evTag]));
$mine = static fn (int $u): int => count(array_filter($lines(), static fn ($l) => json_decode($l, true)['p'] === Track::pseudonym($u)));
$nCarl = $mine($uid2);
$nAnna = $mine($uid);
check('forget entfernt genau die Zeilen eines Kontos', $nCarl >= 2 && $nAnna >= 1 && Track::forget($uid2) === $nCarl && $mine($uid2) === 0 && $mine($uid) === $nAnna && count($lines()) === $before + 1 - $nCarl);
$old = Track::dir() . '/' . gmdate('Y-m', gmmktime(0, 0, 0, (int) gmdate('n') - 6, 1, (int) gmdate('Y'))) . '.jsonl';
$keep = Track::dir() . '/' . gmdate('Y-m', gmmktime(0, 0, 0, (int) gmdate('n') - 5, 1, (int) gmdate('Y'))) . '.jsonl';
file_put_contents($old, "{}\n");
file_put_contents($keep, "{}\n");
Track::prune();
check('prune löscht Monate älter als 6 Monate', !is_file($old) && is_file($keep) && is_file($month));
file_put_contents($old, "{}\n");
$next = gmmktime(0, 0, 0, (int) gmdate('n') + 1, 15, (int) gmdate('Y'));
Track::store($uid, $pkt([$evBau]), $next);
check('neue Monatsdatei räumt auf', !is_file($old) && !is_file($keep) && is_file(Track::dir() . '/' . gmdate('Y-m', $next) . '.jsonl'));
unlink(Track::dir() . '/' . gmdate('Y-m', $next) . '.jsonl');
check('Download nur der letzten Monate', array_keys($unzip(file_get_contents($f = Track::export(1)) ?: ''))[1] === 'ereignisse-' . gmdate('Y-m') . '.jsonl');
unlink($f);
exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/../bin/console') . ' track:forget a@b.de 2>&1', $cout, $crc);
check('Konsole: track:forget löscht und setzt auf die Widerspruchsliste', $crc === 0 && $mine($uid) === 0 && Track::excluded(Track::pseudonym($uid)) && str_contains(implode("\n", $cout), 'Widerspruchsliste'));
exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/../bin/console') . ' track:forget niemand@x.de 2>&1', $cout2, $crc2);
check('Konsole: unbekannte E-Mail-Adresse', $crc2 === 1);
[$st, $out] = $api('PUT', '/admin/track', '{"an":false}');
check('Abschalten löscht nichts, danach 410', $st === 200 && json_decode($out, true)['an'] === false && is_file($month) && $api('POST', '/track', $pkt([$evBau]))[0] === 410);
putenv('ADMIN_EMAILS');
array_map('unlink', glob(Track::dir() . '/*') ?: []);
@rmdir(Track::dir());

// aufräumen
array_map('unlink', glob($tmp . '/sessions/*') ?: []);
@rmdir($tmp . '/sessions');
array_map('unlink', glob($tmp . '/*') ?: []);
@rmdir($tmp);

echo PHP_EOL . ($fail ? $fail . ' von ' . $n . ' Tests fehlgeschlagen' : 'Alle ' . $n . ' Tests bestanden') . PHP_EOL;
exit($fail ? 1 : 0);
