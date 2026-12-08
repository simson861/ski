#!/usr/bin/env node
'use strict';
// Abnahmetest der Kamerasteuerung am PC (Maus und Tastatur) – Entwicklungswerkzeug, nicht Teil des Spiels.
//
// Aufruf aus dem Projektordner:
//   node tools/camera-test.js                      startet selbst einen PHP-Testserver (php im PATH nötig)
//   PG_URL=http://127.0.0.1:8080 node tools/camera-test.js   nutzt einen laufenden Server mit Dev-Login
//                                                  (APP_ENV=development, DEV_LOGIN_EMAIL gesetzt)
// Voraussetzung: Playwright mit Chromium (lokal installiert oder global: NODE_PATH=$(npm root -g)).
// Endet mit Code 1, wenn ein Kriterium verfehlt wird.

const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');

function loadPlaywright() {
  try { return require('playwright'); } catch (e) { /* weiter */ }
  try { return require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); } catch (e) { /* weiter */ }
  console.error('Playwright nicht gefunden (npm i -D playwright oder global installieren).'); process.exit(2);
}

async function startServer() {
  if (process.env.PG_URL) return { url: process.env.PG_URL.replace(/\/$/, ''), stop() {} };
  const root = path.join(__dirname, '..'), data = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-camtest-'));
  const env = { ...process.env, APP_ENV: 'development', APP_DATA_DIR: data, DEV_LOGIN_EMAIL: 'kamera-test@example.invalid' };
  cp.execFileSync('php', ['bin/console', 'migrate'], { cwd: root, env, stdio: 'ignore' });
  const port = 18000 + Math.floor(Math.random() * 2000);
  const srv = cp.spawn('php', ['-S', '127.0.0.1:' + port, '-t', 'public', 'tests/dev-router.php'], { cwd: root, env: { ...env, PHP_CLI_SERVER_WORKERS: '4' }, stdio: 'ignore' });
  const url = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) { try { await fetch(url + '/health'); break; } catch (e) { await new Promise((r) => setTimeout(r, 200)); } }
  return { url, stop() { srv.kill(); fs.rmSync(data, { recursive: true, force: true }); } };
}

(async () => {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const results = [];
  const check = (name, ok, detail) => { results.push({ name, ok, detail }); console.log((ok ? '✔' : '✘') + ' ' + name + ' – ' + detail); };
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.goto(server.url + '/auth/dev');
    await page.goto(server.url + '/');
    await page.waitForFunction(() => typeof Game !== 'undefined' && typeof S3 !== 'undefined' && S3.renderer, null, { timeout: 120000 });

    // Spiel starten (Fantasieberg, freies Bauen), Grafik niedrig, Spiel pausiert
    const startGame = async (map) => {
      await page.evaluate((m) => { S3.autoQ = false; S3.setQuality('niedrig', false, true); Game.start('sandbox', m, false); }, map);
      await page.waitForFunction(() => Game.G && !Game.demo && S3.G === Game.G && S3.terrainTiles, null, { timeout: 600000, polling: 500 });
      await page.evaluate(() => { Game.G.speed = 0; for (const s of ['#tut', '#tray']) { const e = document.querySelector(s); if (e) e.hidden = true; } UI.cancelTool(); Input.inertiaOn = false; });
    };
    const setCam = (o) => page.evaluate((o) => { Input.stopMotion(); Object.assign(S3.cam, o, { follow: null }); S3.cam.y = th(S3.G, S3.cam.x, S3.cam.z); S3.syncCamera(); }, o);
    const settle = () => page.waitForFunction(() => !Input.zoomLog && !Input.fly && !Input.inert, null, { timeout: 60000, polling: 50 }).then(() => page.waitForTimeout(150));
    const pick = (x, y) => page.evaluate(([x, y]) => { S3.syncCamera(); const g = S3.pickGround(x, y); return g && { x: g.x, y: g.y, z: g.z }; }, [x, y]);
    const screenOf = (p) => page.evaluate((p) => { S3.syncCamera(); const s = S3.toScreen(p.x, p.y, p.z); return { x: s.x, y: s.y }; }, p);
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    await startGame(null);
    const view = { x: 3200, z: 3900, dist: 1500, pitch: 0.75, yaw: 0.3 };

    // 1) Zoom mit dem Cursor in der Bildecke: der Geländepunkt unter dem Cursor bleibt stehen
    for (const [name, x, y, dy] of [['oben links, hinein', 70, 120, -100], ['unten rechts, hinein', 890, 480, -100], ['oben links, hinaus', 70, 120, 100]]) {
      await setCam(view);
      await page.mouse.move(x, y);
      const P = await pick(x, y);
      const d0 = await page.evaluate(() => S3.cam.dist);
      for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, dy); await page.waitForTimeout(40); }
      await settle();
      const s = await screenOf(P), d = dist(s, { x, y });
      const f = d0 / (await page.evaluate(() => S3.cam.dist));
      check('Zoom zum Cursor (' + name + ', 5 Rastungen)', d < 5 && Math.abs(Math.log(f)) > 0.3, 'Drift ' + d.toFixed(1) + ' px, Zoomfaktor ' + f.toFixed(2));
    }
    // Trackpad-Pinch (wheel mit ctrlKey) zoomt feiner als das Mausrad
    {
      await setCam(view);
      const d0 = await page.evaluate(() => S3.cam.dist);
      await page.mouse.move(480, 270);
      await page.keyboard.down('Control'); await page.mouse.wheel(0, -10); await page.keyboard.up('Control');
      await settle();
      const d1 = await page.evaluate(() => S3.cam.dist);
      const f = d0 / d1;
      check('Trackpad-Pinch fein (−10 px)', f > 1.02 && f < 1.25, 'Faktor ' + f.toFixed(3));
    }

    // 2) 300 px mit links ziehen: der gegriffene Punkt bleibt unter dem Cursor
    for (const [name, x0, y0, dx, dy] of [['waagrecht', 330, 300, 300, 0], ['senkrecht', 480, 150, 0, 300], ['schräg', 250, 400, 300, -200]]) {
      await setCam(view);
      const P = await pick(x0, y0), c0 = await page.evaluate(() => ({ x: S3.cam.x, y: S3.cam.z }));
      await page.mouse.move(x0, y0); await page.mouse.down();
      const n = 15;
      for (let i = 1; i <= n; i++) { await page.mouse.move(x0 + dx * i / n, y0 + dy * i / n); }
      await page.waitForTimeout(100);
      const s = await screenOf(P), d = dist(s, { x: x0 + dx, y: y0 + dy });
      const mv = dist(c0, await page.evaluate(() => ({ x: S3.cam.x, y: S3.cam.z })));
      await page.mouse.up();
      check('Greifen mit links (' + name + ', ' + Math.round(Math.hypot(dx, dy)) + ' px)', d < 5 && mv > 50, 'Abstand ' + d.toFixed(1) + ' px, Kamera ' + mv.toFixed(0) + ' m verschoben');
    }

    // 3) Rechts waagrecht ziehen: der Drehpunkt bleibt an seiner Bildschirmstelle; senkrecht kippt in den Grenzen
    {
      await setCam(view);
      const x0 = 300, y0 = 330, P = await pick(x0, y0);
      await page.mouse.move(x0, y0); await page.mouse.down({ button: 'right' });
      for (let i = 1; i <= 15; i++) await page.mouse.move(x0 + 250 * i / 15, y0);
      await page.waitForTimeout(100);
      const marker = await page.evaluate(() => !!(S3.pivotSp && S3.pivotSp.visible));
      const s = await screenOf(P), d = dist(s, { x: x0, y: y0 });
      const yaw = await page.evaluate(() => S3.cam.yaw);
      await page.mouse.up({ button: 'right' });
      check('Drehen mit rechts (250 px waagrecht)', d < 5 && Math.abs(yaw - view.yaw) > 1, 'Pivot-Drift ' + d.toFixed(1) + ' px, Drehung ' + ((yaw - view.yaw) * 180 / Math.PI).toFixed(0) + '°');
      check('Pivot-Marker beim Drehen sichtbar', marker, marker ? 'ja' : 'nein');
      const gone = await page.evaluate(() => !(S3.pivotSp && S3.pivotSp.visible));
      check('Pivot-Marker nach dem Loslassen weg', gone, gone ? 'ja' : 'nein');
    }
    {
      await setCam(view);
      const x0 = 480, y0 = 300, P = await pick(x0, y0);
      await page.mouse.move(x0, y0); await page.mouse.down({ button: 'right' });
      for (let i = 1; i <= 10; i++) await page.mouse.move(x0, y0 - 80 * i / 10);
      await page.waitForTimeout(100);
      const s = await screenOf(P), d = dist(s, { x: x0, y: y0 });
      const pitch = await page.evaluate(() => S3.cam.pitch);
      await page.mouse.up({ button: 'right' });
      check('Kippen mit rechts (80 px senkrecht)', d < 5 && pitch < view.pitch - 0.2, 'Pivot-Drift ' + d.toFixed(1) + ' px, Neigung ' + view.pitch + ' → ' + pitch.toFixed(2));
      // Grenzen: weit nach oben/unten ziehen
      await page.mouse.move(x0, 100); await page.mouse.down({ button: 'right' });
      for (let i = 1; i <= 10; i++) await page.mouse.move(x0, 100 + 400 * i / 10);
      const pmax = await page.evaluate(() => S3.cam.pitch);
      await page.mouse.up({ button: 'right' });
      check('Kippen bleibt in den Grenzen', pmax <= 1.4501, 'Neigung max ' + pmax.toFixed(3));
    }
    // Alt + links dreht ebenfalls
    {
      await setCam(view);
      await page.keyboard.down('Alt');
      await page.mouse.move(300, 330); await page.mouse.down();
      for (let i = 1; i <= 10; i++) await page.mouse.move(300 + 150 * i / 10, 330);
      await page.mouse.up(); await page.keyboard.up('Alt');
      const yaw = await page.evaluate(() => S3.cam.yaw);
      check('Alt + links dreht', Math.abs(yaw - view.yaw) > 0.5, 'Drehung ' + ((yaw - view.yaw) * 180 / Math.PI).toFixed(0) + '°');
    }

    // 4) Tastatur: W eine Sekunde halten – gleichmäßig; Shift+W schneller; Strg+D bewegt nichts
    const hold = (keys, ms) => page.evaluate(async ([keys, ms]) => {
      const log = [], c = S3.cam, orig = S3.frame.bind(S3);
      // Kameraposition (nicht das Blickziel: das wird nach jedem Schritt entlang des Sichtstrahls auf den Boden gelegt)
      const P = S3.camera.position;
      S3.frame = (dt) => { const d0 = c.dist; orig(dt); log.push({ t: performance.now(), x: P.x, z: P.z, dt, dist: d0 }); };
      const ev = (type, code, key, mods) => window.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, ...mods }));
      const mods = { shiftKey: keys.includes('Shift'), ctrlKey: keys.includes('Control') };
      for (const k of keys) ev('keydown', k, k === 'KeyW' ? (mods.shiftKey ? 'W' : 'w') : k === 'KeyD' ? 'd' : k, mods);
      await new Promise((r) => setTimeout(r, ms));
      for (const k of keys.slice().reverse()) ev('keyup', k, k, {});
      await new Promise((r) => setTimeout(r, 600));
      S3.frame = orig;
      return log;
    }, [keys, ms]);
    {
      // kleines Fenster, damit der Software-Renderer genug Bilder pro Sekunde schafft
      await page.setViewportSize({ width: 480, height: 270 });
      await setCam(view);
      const log = await hold(['KeyW'], 1000);
      const steps = []; for (let i = 1; i < log.length; i++) steps.push({ d: Math.hypot(log[i].x - log[i - 1].x, log[i].z - log[i - 1].z), dt: log[i].dt, t: log[i].t - log[0].t, dist: log[i - 1].dist });
      const total = Math.hypot(log[log.length - 1].x - log[0].x, log[log.length - 1].z - log[0].z);
      // Tempo pro Frame im Haltebereich (nach dem Anfahren, vor dem Loslassen), bezogen auf den Kameraabstand
      // (das Tempo ist gewollt proportional zur Zoomstufe, und der Abstand ändert sich über Berg und Tal)
      const mid = steps.filter((s) => s.t > 400 && s.t < 950 && s.dt > 0).map((s) => s.d / s.dt / s.dist);
      const vmin = Math.min(...mid), vmax = Math.max(...mid);
      // kein Einzelschritt größer als die Fahrt von 0,1 s bei vollem Tempo (dt ist auf 0,1 s begrenzt)
      const jump = Math.max(...steps.map((s) => s.d / (s.dist * 0.9 * 0.1)));
      // Anfahren und Abbremsen: Schritte steigen erst an und fallen nach dem Loslassen ab, ohne Sprung
      check('W 1 s halten: gleichmäßig', mid.length >= 5 && vmax / vmin < 1.1 && jump < 1.02, steps.length + ' Frames, Tempo ' + vmin.toFixed(2) + '–' + vmax.toFixed(2) + ' × Abstand/s, größter Schritt ' + (jump * 100).toFixed(0) + ' % von 0,1 s Fahrt, gesamt ' + total.toFixed(0) + ' m');
      await setCam(view);
      // kürzer halten, sonst fährt man bei dreifachem Tempo an den Kartenrand
      const log2 = await hold(['Shift', 'KeyW'], 600);
      const mid2 = []; for (let i = 1; i < log2.length; i++) { const t = log2[i].t - log2[0].t; if (t > 400 && t < 580 && log2[i].dt > 0) mid2.push(Math.hypot(log2[i].x - log2[i - 1].x, log2[i].z - log2[i - 1].z) / log2[i].dt / log2[i - 1].dist); }
      const v1 = mid.reduce((a, b) => a + b, 0) / mid.length, v2 = mid2.reduce((a, b) => a + b, 0) / Math.max(1, mid2.length);
      check('Shift+W schneller', mid2.length >= 2 && v2 > v1 * 2.5, 'Tempo ' + v1.toFixed(2) + ' → ' + v2.toFixed(2) + ' × Abstand/s (' + (v2 / v1).toFixed(1) + '×)');
      await setCam(view);
      const log3 = await hold(['Control', 'KeyD'], 600);
      const total3 = Math.hypot(log3[log3.length - 1].x - log3[0].x, log3[log3.length - 1].z - log3[0].z);
      check('Strg+D bewegt nichts', total3 < 0.01, total3.toFixed(2) + ' m');
      // Fokus in einem Eingabefeld: keine Bewegung
      await setCam(view);
      const moved = await page.evaluate(async () => {
        const inp = document.createElement('input'); document.body.appendChild(inp); inp.focus();
        const c = S3.cam, x0 = c.x, z0 = c.z;
        inp.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
        await new Promise((r) => setTimeout(r, 400));
        inp.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));
        inp.remove();
        return Math.hypot(c.x - x0, c.z - z0);
      });
      check('Eingabefeld hat Vorrang', moved < 0.01, moved.toFixed(2) + ' m');
      await page.setViewportSize({ width: 960, height: 540 });
    }

    // 5) Echte Karte: bis 7.000 m herauszoomen (Mausrad)
    {
      await startGame('ischgl');
      await page.mouse.move(480, 270);
      for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(20); }
      await settle();
      const d = await page.evaluate(() => S3.cam.dist);
      check('Echte Karte: Herauszoomen bis 7.000 m', d > 6990, 'Abstand ' + Math.round(d) + ' m');
    }
    check('Keine Konsolenfehler', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'keine');
  } catch (e) {
    check('Testlauf', false, e.message.split('\n')[0]);
  } finally {
    await browser.close();
    server.stop();
  }
  const bad = results.filter((r) => !r.ok);
  console.log(bad.length ? '\n' + bad.length + ' von ' + results.length + ' Prüfungen fehlgeschlagen.' : '\nAlle ' + results.length + ' Prüfungen bestanden.');
  process.exit(bad.length ? 1 : 0);
})();
