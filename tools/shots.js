#!/usr/bin/env node
'use strict';
// Bilder fester Ansichten für Vorher-nachher-Vergleiche bei Grafikänderungen – Entwicklungswerkzeug.
// Baut das Benchmark-Gebiet (immer gleich) und ein echtes Gebiet und speichert je Ansicht und Uhrzeit ein PNG.
//   node tools/shots.js --gpu --out /tmp/vorher [--q hoch] [--t 660,1010] [--size 1280x720] [--sommer] [--map sonnenkopf]
// --gpu: sichtbares Chromium mit echter Grafikkarte (wie tools/bench-run.js); ohne: Software-WebGL (langsamer, gleiches Bild).
// Wolken ziehen mit der echten Zeit und werden vor jedem Bild auf ihren Anfang gesetzt; Gäste bewegen sich nicht (Pause).

const fs = require('fs'), path = require('path');
const { loadPlaywright, startServer, BROWSER_ARGS, login, waitFor } = require('./testlib');

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const gpu = argv.includes('--gpu');
const out = opt('out', '/tmp/pg-shots'), q = opt('q', 'hoch'), times = opt('t', '660,1010').split(',').map(Number);
const [w, h] = opt('size', '1280x720').split('x').map(Number);
const MAP = opt('map', 'sonnenkopf'), summer = argv.includes('--sommer');

// Ansichten auf dem Benchmark-Gebiet (Fantasieberg) und dem echten Gebiet
const FANTASY = [
  { name: 'uebersicht', cam: { x: 3200, z: 3600, dist: 4200, pitch: 0.95, yaw: 0 } },
  { name: 'start', cam: { x: 3200, z: 4650, dist: 1300, pitch: 0.5, yaw: 0 } },
  { name: 'tal', cam: { x: 3000, z: 4300, dist: 600, pitch: 0.32, yaw: 0.4 } },
  { name: 'horizont', cam: { x: 3200, z: 4800, dist: 1500, pitch: 0.2, yaw: Math.PI } },
  { name: 'flach', cam: { x: 3200, z: 3000, dist: 2600, pitch: 0.22, yaw: 0.3 } },
  { name: 'sonne', cam: { x: 3200, z: 3400, dist: 1800, pitch: 0.12, sun: true } }, // Blick zur Sonne
  { name: 'see', cam: { x: 2080, z: 5470, dist: 650, pitch: 0.32, sun: true } }, // Bergsee, Blick zur Sonne
];
const REAL = [
  { name: 'echt-uebersicht', cam: { dist: 5200, pitch: 0.75, yaw: 0.2 } },
  { name: 'echt-flach', cam: { dist: 2600, pitch: 0.24, yaw: 0.9 } },
  { name: 'echt-sonne', cam: { dist: 2600, pitch: 0.1, sun: true } },
  { name: 'echt-tal', cam: { village: true, dist: 900, pitch: 0.34, sun: true } }, // Ort im Tal (Fluss), Blick zur Sonne
  { name: 'echt-tal-oben', cam: { village: true, dist: 1400, pitch: 1.2, yaw: 0 } },
  { name: 'echt-bach', cam: { stream: true, dist: 900, pitch: 0.6, yaw: 0.4 } }, // ein Bergbach (falls die Karte einen hat)
  // Landschaft (Wald, Fels, Flur, Feldweg): je der dichteste Wald, die längste Felswand und die meisten Wiesenschläge im Spielgebiet
  { name: 'echt-wald-nah', cam: { spot: 'wald', dist: 420, pitch: 0.3, yaw: 0.5 } },
  { name: 'echt-wald-mittel', cam: { spot: 'wald', dist: 1100, pitch: 0.42, yaw: 0.5 } },
  { name: 'echt-fels', cam: { spot: 'fels', dist: 700, pitch: 0.28, yaw: 0.3 } },
  { name: 'echt-fels-oben', cam: { spot: 'fels', dist: 1000, pitch: 0.95, yaw: 0.3 } },
  { name: 'echt-flur', cam: { spot: 'flur', dist: 600, pitch: 0.3, yaw: 0.2 } },
  { name: 'echt-weg', cam: { spot: 'weg', dist: 160, pitch: 0.32, yaw: 0.8 } },
];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const env = { ...process.env };
  if (gpu && !env.GALLIUM_DRIVER && fs.existsSync('/usr/lib/wsl/lib/libd3d12.so')) env.GALLIUM_DRIVER = 'd3d12';
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch(gpu ? { headless: false, env, args: ['--ignore-gpu-blocklist', '--use-angle=gl', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-size=1300,820'] } : { args: BROWSER_ARGS });
  try {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
    page.on('pageerror', (e) => console.error('Fehler im Spiel: ' + e.message));
    await login(page, server.url);
    await page.goto(server.url + '/?bench=1&q=' + q + '&w=2&n=2');
    await waitFor(page, () => window.BENCH && window.BENCH.done, null, { timeout: 900000, polling: 500 });
    const info = await page.evaluate(() => { const b = document.querySelector('#bench'); if (b) b.remove(); return S3.renderer.getContext().getParameter(S3.renderer.getContext().VERSION) + ' / ' + (window.BENCH.device.gpu || '?'); });
    console.log('Grafik: ' + info);
    const shoot = async (file, cam, t) => {
      await page.evaluate(([c, tt]) => {
        Game.G.speed = 0; S3.photoT = tt;
        if (window.__summer && Game.G.season !== 'summer') { Game.G.season = 'summer'; S3.onSeason(); for (const o of S3.objs.values()) o.sig = ''; S3.syncAll(); }
        Object.assign(S3.cam, c, { follow: null });
        delete S3.cam.sun; delete S3.cam.village;
        if (c.village) { S3.cam.x = VILLAGE.x; S3.cam.z = VILLAGE.z; }
        delete S3.cam.stream; delete S3.cam.spot;
        if (c.spot && window.__spots && window.__spots[c.spot]) { S3.cam.x = window.__spots[c.spot][0]; S3.cam.z = window.__spots[c.spot][1]; }
        if (c.stream && CURMAP) { // längster Abschnitt eines Bergbachs (ab 6 m Breite), Mitte
          const M = CURMAP, N = M.mask.n, cm = M.world / N; let best = null;
          for (let j = 0; j < N && !best; j += 2) for (let i = 0; i < N; i += 2) { const x = (i + 0.5) * cm, z = (j + 0.5) * cm; if (inPlay(x, z) && mountainStream(x, z)) { best = [x, z]; break; } }
          if (best) { S3.cam.x = best[0]; S3.cam.z = best[1]; }
        }
        if (c.sun) { S3.updateLighting(0); const d = S3.sunDir; S3.cam.yaw = Math.atan2(d.x, -d.z); } // Kamera blickt zur Sonne
        if (c.y === undefined) S3.cam.y = th(Game.G, S3.cam.x, S3.cam.z);
        for (const k of ['#hud', '#toolbar', '#tray', '#hint', '#b-compass', '#b-tilt', '#toasts', '#tut']) { const e = document.querySelector(k); if (e) e.style.visibility = 'hidden'; }
        if (Bench.cloudStart) S3.clouds.forEach((s, i) => { s.position.x = Bench.cloudStart[i]; });
      }, [cam, t]);
      await page.waitForTimeout(700); // Schatten, Detailstufen und Bäume nachziehen lassen
      // Füllbäume, Begleitbäume und Straßenband entstehen in Zeitscheiben: abwarten, bis alles in Reichweite steht
      await waitFor(page, () => !S3.fillNext && !S3.lodMore && !S3.roadsPending() && !S3.townBusy, null, { timeout: 120000, polling: 250 }).catch(() => console.log('  (Landschaft nicht ganz fertig: ' + file + ')'));
      await page.evaluate(() => { if (Bench.cloudStart) S3.clouds.forEach((s, i) => { s.position.x = Bench.cloudStart[i]; }); if (S3.sm) S3.sm.cloudT = 0; S3.frame(0); });
      await page.locator('#game').screenshot({ path: path.join(out, file) });
    };
    await page.evaluate((s) => { window.__summer = s; Bench.cloudStart = S3.clouds.map((c) => c.position.x); }, summer);
    for (const t of times) for (const v of FANTASY) await shoot(v.name + '-' + t + '.png', v.cam, t);
    // echtes Gebiet: Kamera vom Ort Richtung Berg (wie beim Spielstart), dann Ansichten relativ dazu
    await page.evaluate((m) => Game.start('sandbox', m, true, 2), MAP);
    await waitFor(page, () => Game.G && Game.G.map && S3.G === Game.G && S3.terrainTiles && document.querySelector('#loading').hidden, null, { timeout: 600000, polling: 500 });
    const base = await page.evaluate(() => ({ x: S3.cam.x, z: S3.cam.z, yaw: S3.cam.yaw }));
    await page.evaluate(() => { // Orte der Landschaftsansichten (siehe REAL)
      const G = Game.G, M = CURMAP, sp = {}, most = (pts, cs) => { const m = new Map(); let bn = 0, b = null; for (const [x, z] of pts) if (inPlay(x, z)) { const k = Math.floor(x / cs) + ',' + Math.floor(z / cs), n = (m.get(k) || 0) + 1; m.set(k, n); if (n > bn) { bn = n; b = k; } } return b && b.split(',').map((v) => (+v + 0.5) * cs); };
      sp.wald = most(Array.from({ length: G.treeCount }, (_, k) => [G.trees[k * 4], G.trees[k * 4 + 1]]), 200);
      const cl = M.cliffs && M.cliffs.length ? M.cliffs.slice().sort((p, q) => q.length - p.length)[0] : null;
      if (cl) { const i = Math.floor(cl.length / 4) * 2; sp.fels = [cl[i], cl[i + 1]]; }
      sp.flur = most(S3.flurCells().map((c) => [(c.p[0] + c.p[4]) / 2, (c.p[1] + c.p[5]) / 2]), 800);
      if (sp.flur && M.tracks) { let bd = Infinity; for (const t of M.tracks) for (let i = 1; i + 1 < t.length; i += 2) { const d = Math.hypot(t[i] - sp.flur[0], t[i + 1] - sp.flur[1]); if (d < bd) { bd = d; sp.weg = [t[i], t[i + 1]]; } } }
      window.__spots = sp;
    });
    await page.evaluate(() => { Bench.cloudStart = S3.clouds.map((c) => c.position.x); });
    for (const t of times) for (const v of REAL) await shoot(v.name + '-' + t + '.png', { x: base.x, z: base.z, ...v.cam, yaw: base.yaw + (v.cam.yaw || 0) }, t);
    console.log('Bilder: ' + out);
  } finally {
    await browser.close(); server.stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
