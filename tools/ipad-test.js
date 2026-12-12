#!/usr/bin/env node
'use strict';
// Abnahmetest „älteres iPad“ – Entwicklungswerkzeug, nicht Teil des Spiels. Ein echtes iPad ersetzt er nicht: Er prüft,
// dass das Spiel ein iPad erkennt (es meldet sich als Mac) und mit dem Speicher sparsam umgeht.
//   1. iPad-Kennung: Stufe „Mittel“, Geländetextur 2048 statt 4096
//   2. Bäume der größten Karte: 3D-Netze nur in Kameranähe; nach dem Wegfahren werden sie wieder freigegeben
//   3. Spielwechsel: Texturen und Netze auf der Grafikkarte werden nicht mehr
//   4. Absturz (Seite ohne Abschied beendet): nächster Start mit sparsamer Grafik und Hinweis; normales Neuladen nicht
// Aufruf: node tools/ipad-test.js   (PG_URL=… für einen laufenden Server; Playwright mit Chromium nötig)

const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, startGame, waitFor } = require('./testlib');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

(async () => {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  const rep = reporter(), { check } = rep, errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 512, height: 384 }, deviceScaleFactor: 1, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
    await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }));
    const open = async () => {
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
      return page;
    };
    const ready = (page) => waitFor(page, () => typeof Game !== 'undefined' && typeof S3 !== 'undefined' && S3.renderer && S3.G, null, { timeout: 180000, polling: 300 });
    const state = (page) => page.evaluate(() => ({ mobile: S3.isMobile(), q: S3.quality, tex: S3.splat.width, low: !!S3.lowMem, toast: document.querySelector('#toasts').textContent }));
    let page = await open();
    await login(page, server.url);
    await page.goto(server.url + '/', { waitUntil: 'commit', timeout: 120000 });
    await ready(page);

    // 1) Erkennung
    const s = await state(page);
    check('iPad wird erkannt: „Mittel“ und 2048er-Textur', s.mobile && s.q === 'mittel' && s.tex === 2048 && !s.low, 'Stufe ' + s.q + ', Textur ' + s.tex);

    // 2) und 3) große Karte, kleine Karte, wieder die große
    const mem = () => page.evaluate(() => {
      S3.autoQ = false; Game.G.speed = 0;
      const count = () => { let n = 0; for (const c of S3.treeChunks) for (const o of [...(c.nears || []), ...(c.comps || [])]) n += o.count; return n; };
      const cam = (f) => { Object.assign(S3.cam, { x: WORLD * f, z: WORLD * f, dist: 700, pitch: 0.9, yaw: 0, follow: null }); S3.cam.y = th(S3.G, S3.cam.x, S3.cam.z); S3.syncCamera(); S3.updateTreeLod(true); S3.frame(0.016); };
      const all = S3.treeChunks.reduce((a, c) => a + c.byKind[0].length + c.byKind[1].length + c.byKind[2].length, 0);
      let most = 0; for (const f of [0.3, 0.4, 0.5, 0.6, 0.7, 0.3]) { cam(f); most = Math.max(most, count()); }
      const i = S3.renderer.info.memory; return { all, most, tex: i.textures, geo: i.geometries };
    });
    const runs = [];
    for (const m of ['sellaronda', 'montafon', 'sellaronda', 'sellaronda']) { await startGame(page, m); runs.push(await mem()); }
    const big = runs[0], last = runs[3];
    check('Große Karte: 3D-Bäume nur in Kameranähe', big.all > 100000 && big.most < big.all * 0.15, 'höchstens ' + big.most + ' von ' + big.all + ' Bäumen als Netz');
    check('Spielwechsel: Grafikspeicher wächst nicht', last.tex <= runs[0].tex + 1 && last.geo <= runs[0].geo * 1.3, 'Texturen ' + runs.map((r) => r.tex).join(' → ') + ', Netze ' + runs.map((r) => r.geo).join(' → '));

    // 4) normales Neuladen: alles wie vorher; Absturz: sparsam
    await page.reload({ waitUntil: 'commit' }); await ready(page);
    const r1 = await state(page);
    check('Normales Neuladen: Grafik bleibt', !r1.low && r1.q === 'mittel', 'Stufe ' + r1.q);
    const cdp = await ctx.newCDPSession(page);
    cdp.send('Page.crash').catch(() => {}); // beendet die Seite wie bei vollem Speicher, ohne pagehide
    await page.waitForEvent('crash', { timeout: 20000 });
    page = await open();
    await page.goto(server.url + '/', { waitUntil: 'commit', timeout: 120000 }); await ready(page);
    const r2 = await state(page);
    check('Nach einem Absturz: sparsame Grafik mit Hinweis', r2.low && r2.q === 'niedrig' && /sparsamer/.test(r2.toast), 'Stufe ' + r2.q + ', Hinweis ' + (r2.toast ? 'da' : 'fehlt'));
    await page.evaluate(() => S3.setQuality('mittel'));
    await page.reload({ waitUntil: 'commit' }); await ready(page);
    const r3 = await state(page);
    check('Von Hand gewählte Stufe hebt die Sparstufe auf', !r3.low && r3.q === 'mittel', 'Stufe ' + r3.q);
    check('Keine Fehler im Browser', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'keine');
  } catch (e) {
    check('Test lief durch', false, e.message.split('\n')[0]);
  } finally {
    await browser.close(); server.stop();
  }
  rep.finish();
})();
