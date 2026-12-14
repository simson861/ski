'use strict';
// Gemeinsame Helfer für die Browser-Tests unter tools/ (Entwicklungswerkzeuge, nicht Teil des Spiels).
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');

// Playwright: lokal installiert oder global (npm root -g)
function loadPlaywright() {
  try { return require('playwright'); } catch (e) { /* weiter */ }
  try { return require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); } catch (e) { /* weiter */ }
  console.error('Playwright nicht gefunden (npm i -D playwright oder global installieren).'); process.exit(2);
}

// Testserver: PG_URL nutzen oder selbst einen PHP-Server mit Dev-Anmeldung und leerem Datenordner starten
async function startServer() {
  if (process.env.PG_URL) return { url: process.env.PG_URL.replace(/\/$/, ''), stop() {} };
  const root = path.join(__dirname, '..'), data = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-test-'));
  const env = { ...process.env, APP_ENV: 'development', APP_DATA_DIR: data, DEV_LOGIN_EMAIL: 'browser-test@example.invalid' };
  cp.execFileSync('php', ['bin/console', 'migrate'], { cwd: root, env, stdio: 'ignore' });
  const port = 18000 + Math.floor(Math.random() * 2000);
  const srv = cp.spawn('php', ['-S', '127.0.0.1:' + port, '-t', 'public', 'tests/dev-router.php'], { cwd: root, env: { ...env, PHP_CLI_SERVER_WORKERS: '4' }, stdio: 'ignore' });
  const url = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) { try { await fetch(url + '/health'); break; } catch (e) { await new Promise((r) => setTimeout(r, 200)); } }
  return { url, stop() { srv.kill(); fs.rmSync(data, { recursive: true, force: true }); } };
}

// Chromium mit Software-WebGL (läuft auch ohne Grafikkarte)
const BROWSER_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// Warten, bis fn(arg) im Spiel wahr ist. Ersatz für page.waitForFunction: Das wertet mit Zeitintervall Text per eval
// aus, was die Content-Security-Policy des Spiels (script-src 'self') verbietet; page.evaluate ist davon nicht betroffen.
async function waitFor(page, fn, arg, opts = {}) {
  const timeout = opts.timeout || 30000, every = opts.polling || 100, end = Date.now() + timeout;
  for (;;) {
    let ok = false;
    // nur wahr/falsch zurückholen (das Ergebnis kann ein großes Objekt sein, z. B. die Geländekacheln)
    try { const h = await page.evaluateHandle(fn, arg); ok = await h.evaluate((v) => !!v); await h.dispose(); } catch (e) { if (!/context was destroyed|navigation|Target closed/i.test(e.message)) throw e; }
    if (ok) return true;
    if (Date.now() > end) throw new Error('waitFor: nach ' + timeout + ' ms nicht erfüllt: ' + String(fn).slice(0, 120));
    await new Promise((r) => setTimeout(r, every));
  }
}

// Prüfungen sammeln und ausgeben
function reporter() {
  const results = [];
  return {
    results,
    check(name, ok, detail) { results.push({ name, ok, detail }); console.log((ok ? '✔' : '✘') + ' ' + name + ' – ' + detail); },
    finish() {
      const bad = results.filter((r) => !r.ok);
      console.log(bad.length ? '\n' + bad.length + ' von ' + results.length + ' Prüfungen fehlgeschlagen.' : '\nAlle ' + results.length + ' Prüfungen bestanden.');
      process.exit(bad.length ? 1 : 0);
    },
  };
}

// Spiel öffnen (Dev-Anmeldung) und ein freies Spiel starten; Grafik niedrig, pausiert, Tutorial zu
async function openGame(page, url, map) {
  await login(page, url);
  await page.goto(url + '/');
  await waitFor(page, () => typeof Game !== 'undefined' && typeof S3 !== 'undefined' && S3.renderer, null, { timeout: 120000 });
  await startGame(page, map);
}
async function startGame(page, map) {
  await page.evaluate((m) => { S3.autoQ = false; S3.setQuality('niedrig', false, true); Game.start('sandbox', m, false); }, map || null);
  // auch den Ladebalken „Modelle werden vorbereitet“ abwarten: Er liegt über dem Spiel und fängt Klicks ab
  await waitFor(page, () => Game.G && !Game.demo && S3.G === Game.G && S3.terrainTiles && !Game.pre, null, { timeout: 600000, polling: 500 });
  await page.evaluate(() => { Game.G.speed = 0; Game.G.tutorial = -1; for (const s of ['#tut', '#tray']) { const e = document.querySelector(s); if (e) e.hidden = true; } UI.cancelTool(); });
}

// Dev-Anmeldung; der Testspieler bekommt gleich einen Nickname, sonst verdeckt die Nickname-Abfrage das Spiel
async function login(page, url) {
  await page.goto(url + '/auth/dev');
  await page.evaluate(async () => {
    await fetch('/api/nickname', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Pistengaudi': '1' }, body: JSON.stringify({ nickname: 'Testspieler' }) });
  });
}

module.exports = { waitFor, loadPlaywright, startServer, BROWSER_ARGS, reporter, openGame, startGame, login };
