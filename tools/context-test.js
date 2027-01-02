#!/usr/bin/env node
'use strict';
// Abnahmetest „Grafik verloren“ (WebGL-Kontext) – Entwicklungswerkzeug, nicht Teil des Spiels.
// Spielt mit der Erweiterung WEBGL_lose_context nach, was Handys tun, wenn sie den Grafikspeicher freigeben:
//   1. Kontext weg und wieder da: Hinweis erscheint und verschwindet, Zeit steht still, dasselbe Spiel zeichnet weiter
//   2. Kontext kommt nicht zurück: Spiel wird gespeichert, die Seite lädt neu und öffnet denselben Stand mit derselben Kamera
//   3. gleich danach noch einmal: kein endloses Neuladen, sondern ein Knopf „Neu laden“
//   4. im Hintergrund verloren: erst neu laden, wenn die App wieder zu sehen ist
//   5. dreimal kurz hintereinander verloren und jedes Mal zurück (Grafikspeicher voll): einmal neu laden, danach nicht wieder
// 1–3 und 4–5 laufen gleichzeitig in zwei Browsern (unabhängig voneinander), sonst dauert der Test mit Software-Grafik über zwei Minuten.
// Aufruf: node tools/context-test.js   (PG_URL=… für einen laufenden Server; Playwright mit Chromium nötig)

const { loadPlaywright, startServer, BROWSER_ARGS, reporter, openGame, waitFor } = require('./testlib');

const { chromium } = loadPlaywright(), rep = reporter(), { check } = rep;
async function run(part) {
  const server = await startServer();
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  const errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 800, height: 500 }, serviceWorkers: 'block' })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await openGame(page, server.url);
    // etwas bauen: Ein unberührtes neues Spiel wird nicht gespeichert und nach dem Neuladen absichtlich nicht wieder geöffnet
    const built = await page.evaluate(() => {
      for (let z = 4700; z > 3600; z -= 100) for (let x = 2800; x < 3700; x += 100) { const p = planBuilding(Game.G, 'huette', x, z, 0); if (p.ok) { placeBuilding(Game.G, p); S3.afterChange(false); return !Game.pristine(); } }
      return false;
    });
    check('Teil ' + part + ', Vorbereitung: Hütte gebaut, Spiel wird gespeichert', built, built ? 'ja' : 'nein');
    await page.evaluate(() => { Game.CTX_WAIT = 600; Game.G.speed = 1; Object.assign(S3.cam, { x: 2800, z: 4300, dist: 900, yaw: 0.7, pitch: 0.55 }); });
    await page.waitForTimeout(800);
    // Bild als 8×8-Raster mittlerer Helligkeit (direkt nach dem Zeichnen gelesen)
    const grab = () => page.evaluate(() => {
      const R = S3.renderer, gl = R.getContext();
      R.render(S3.scene, S3.camera);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const g = [];
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { let s = 0, n = 0; for (let y = Math.floor(j * h / 8); y < (j + 1) * h / 8; y += 4) for (let x = Math.floor(i * w / 8); x < (i + 1) * w / 8; x += 4) { const o = (y * w + x) * 4; s += px[o] + px[o + 1] + px[o + 2]; n++; } g.push(s / n / 3); }
      return g;
    });
    const meanDiff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
    const ext = () => page.evaluateHandle(() => S3.renderer.getContext().getExtension('WEBGL_lose_context'));
    const state = () => page.evaluate(() => ({ lost: !!Game.ctxLost, overlay: !document.querySelector('#loading').hidden, text: document.querySelector('#loading .lt').textContent, time: Game.G && Game.G.time, demo: Game.demo, slot: Game.slot, cam: { ...S3.cam, follow: null }, frame: S3.renderer.info.render.frame, isLost: S3.renderer.getContext().isContextLost(), button: !!document.querySelector('#loading .lt button') }));

    // läuft das Spiel wieder? Nach dem Verlust übersetzt der Browser die Shader nebenher neu; so lange steht die Anzeige (shader.js)
    const wieder = (zeit = -1) => waitFor(page, (z) => !Game.ctxLost && !S3.renderer.getContext().isContextLost() && document.querySelector('#loading').hidden && Game.G.time > z, zeit, { timeout: 60000, polling: 100 }).catch(() => false);

    const slotBefore = (await state()).slot;
    let E, reloaded = false; const onNav = () => { reloaded = true; };
    if (part === 1) {
    // ---------- 1. verloren und zurück ----------
    const before = await grab();
    E = await ext();
    await page.evaluate((e) => e.loseContext(), E);
    await page.waitForTimeout(150);
    const s1 = await state();
    check('Verlust: Hinweis erscheint', s1.lost && s1.overlay && /wiederhergestellt/.test(s1.text), s1.text);
    await page.waitForTimeout(300);
    const s1b = await state();
    check('Verlust: Zeit steht still', s1b.time === s1.time, 'Spielzeit ' + s1.time.toFixed(1) + ' → ' + s1b.time.toFixed(1));
    await page.evaluate((e) => e.restoreContext(), E);
    await wieder(s1.time);
    const s2 = await state();
    check('Zurück: Hinweis weg, Spiel läuft weiter', !s2.lost && !s2.overlay && !s2.isLost && s2.time > s1.time, 'Spielzeit ' + s2.time.toFixed(1));
    await page.evaluate(() => { Game.G.speed = 0; });
    const after = await grab();
    const d = meanDiff(before, after);
    check('Zurück: Bild wie vorher', d < 12, 'mittlere Abweichung ' + d.toFixed(1) + ' (von 255)');

    // ---------- 2. verloren, kommt nicht zurück ----------
    await page.evaluate(() => { Game.G.speed = 1; });
    await page.waitForTimeout(300);
    const camBefore = (await state()).cam;
    const dayBefore = await page.evaluate(() => Game.G.day);
    E = await ext();
    const nav = page.waitForNavigation({ timeout: 20000 }).then(() => true, () => false);
    await page.evaluate((e) => e.loseContext(), E);
    check('Ohne Rückkehr: Seite lädt neu', await nav, 'nach ' + 600 + ' ms Wartezeit');
    await waitFor(page, () => typeof Game !== 'undefined' && Game.G && !Game.demo && S3.G === Game.G && S3.terrainTiles && document.querySelector('#loading').hidden, null, { timeout: 120000, polling: 300 });
    const s3 = await state();
    const camOk = Math.abs(s3.cam.x - camBefore.x) < 1 && Math.abs(s3.cam.z - camBefore.z) < 1 && Math.abs(s3.cam.yaw - camBefore.yaw) < 1e-3 && Math.abs(s3.cam.dist - camBefore.dist) < 1;
    check('Ohne Rückkehr: derselbe Spielstand offen', s3.slot === slotBefore && !s3.demo && (await page.evaluate(() => Game.G.day)) === dayBefore, 'Platz ' + s3.slot + ', Tag ' + dayBefore);
    check('Ohne Rückkehr: Kamera an derselben Stelle', camOk, 'x ' + Math.round(s3.cam.x) + '/' + Math.round(camBefore.x) + ', z ' + Math.round(s3.cam.z) + '/' + Math.round(camBefore.z));
    // mit Software-Grafik dauert das erste Bild nach dem Laden (Shader übersetzen) auch einmal mehrere Sekunden
    const f0 = s3.frame, drawn = await waitFor(page, (n) => S3.renderer.info.render.frame > n && !S3.renderer.getContext().isContextLost(), f0, { timeout: 30000, polling: 200 }).catch(() => false);
    check('Ohne Rückkehr: es wird wieder gezeichnet', drawn, 'Bilder gezählt');

    // ---------- 3. gleich noch einmal: nicht endlos neu laden ----------
    await page.evaluate(() => { Game.CTX_WAIT = 600; });
    E = await ext();
    reloaded = false; page.on('framenavigated', onNav);
    await page.evaluate((e) => e.loseContext(), E);
    await page.waitForTimeout(1600);
    const s4 = await state();
    check('Zweiter Verlust kurz danach: kein Neuladen, Knopf „Neu laden“', !reloaded && s4.overlay && s4.button, s4.text);
    await page.evaluate((e) => e.restoreContext(), E);
    await wieder();
    check('Zweiter Verlust: kommt der Kontext doch zurück, geht es weiter', !(await state()).overlay && !(await state()).lost, 'Hinweis weg');
    page.off('framenavigated', onNav);
    } else {
    // ---------- 4. im Hintergrund verloren ----------
    await page.evaluate(() => { window.sessionStorage.removeItem('pg-ctx-reload'); Game.CTX_WAIT = 600; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    E = await ext();
    reloaded = false; page.on('framenavigated', onNav);
    await page.evaluate((e) => e.loseContext(), E);
    await page.waitForTimeout(1500);
    check('Im Hintergrund: kein Neuladen', !reloaded, 'gewartet 1,5 s');
    const nav2 = page.waitForNavigation({ timeout: 20000 }).then(() => true, () => false);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    check('Wieder sichtbar: dann wird neu geladen', await nav2, 'Neuladen nach dem Zurückkehren');
    page.off('framenavigated', onNav);
    await waitFor(page, () => typeof Game !== 'undefined' && Game.G && !Game.demo && S3.terrainTiles, null, { timeout: 120000, polling: 300 });

    // ---------- 5. immer wieder verloren, kommt jedes Mal zurück ----------
    await waitFor(page, () => document.querySelector('#loading').hidden && !Game.pre && !Game.ctxLost, null, { timeout: 120000, polling: 300 });
    const flap = async () => { const H = await ext(); await page.evaluate((e) => e.loseContext(), H); await page.waitForTimeout(250); await page.evaluate((e) => e.restoreContext(), H).catch(() => {}); await page.waitForTimeout(500); };
    reloaded = false; page.on('framenavigated', onNav);
    await flap(); await flap(); await wieder();
    const s5 = await state();
    check('Zweimal kurz verloren und zurück: Spiel läuft weiter', !reloaded && !s5.lost && !s5.overlay, reloaded ? 'neu geladen' : 'kein Neuladen');
    const nav3 = page.waitForNavigation({ timeout: 20000 }).then(() => true, () => false);
    await flap();
    check('Beim dritten Mal: Seite lädt einmal neu', await nav3, 'Grafikspeicher wird frei');
    await waitFor(page, () => typeof Game !== 'undefined' && Game.G && !Game.demo && S3.G === Game.G && S3.terrainTiles && document.querySelector('#loading').hidden && !Game.pre, null, { timeout: 120000, polling: 300 });
    const s6 = await state();
    check('… derselbe Spielstand ist wieder offen', s6.slot === slotBefore && !s6.demo, 'Platz ' + s6.slot);
    reloaded = false;
    await flap(); await flap(); await flap();
    await page.waitForTimeout(1200); await wieder();
    const s7 = await state();
    check('Danach wieder dreimal: kein endloses Neuladen, Spiel läuft weiter', !reloaded && !s7.lost && !s7.overlay, reloaded ? 'neu geladen' : 'kein Neuladen');
    page.off('framenavigated', onNav);
    }
    check('Teil ' + part + ': Keine Fehler im Browser', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : 'keine');
  } catch (e) {
    check('Teil ' + part + ' lief durch', false, e.message.split('\n')[0]);
  } finally {
    await browser.close(); server.stop();
  }
}
Promise.all([run(1), run(2)]).then(() => rep.finish());
