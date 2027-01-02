'use strict';
// „Landschaft prüfen“ (public/js/land.js) im echten Spiel: Knopf nur für Admins, Sommer/Winter, Uhrzeit, Ort, nichts wird
// gebaut oder gespeichert, danach läuft ein normales Spiel. --bilder <Ordner> legt Bildschirmfotos ab.
const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, waitFor } = require('./testlib');
const path = require('path');
const bi = process.argv.indexOf('--bilder'), BILDER = bi > 0 ? process.argv[bi + 1] : null;
(async () => {
  const { chromium } = loadPlaywright(), R = reporter(), ok = (b, name) => R.check(name, !!b, b ? 'ja' : 'nein');
  const fehler = [];
  const start = async (env) => {
    const server = await startServer(env), browser = await chromium.launch({ args: BROWSER_ARGS });
    const page = await (await browser.newContext({ viewport: { width: 1100, height: 720 }, locale: 'de-DE', serviceWorkers: 'block' })).newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => fehler.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fehler.push(m.text()); });
    await login(page, server.url); await page.goto(server.url + '/');
    await waitFor(page, () => typeof Game !== 'undefined' && Game.demo && !Game.boot && Cloud.user, null, { timeout: 90000 });
    return { page, ende: async () => { await browser.close(); server.stop(); } };
  };
  const spieler = async () => {
    const { page, ende } = await start({ ADMIN_EMAILS: '' });
    try { ok(await page.evaluate(() => $('#s-land').hidden), 'normale Spieler sehen den Knopf nicht'); await page.evaluate(() => Land.open()); ok(await page.evaluate(() => $('#s-area').hidden), 'und können den Modus nicht öffnen'); } finally { await ende(); }
  };
  const admin = async () => {
    const { page, ende } = await start({ ADMIN_EMAILS: 'browser-test@example.invalid' });
    const bild = (n) => (BILDER ? page.screenshot({ path: path.join(BILDER, n + '.png') }) : null), ruhe = () => page.waitForTimeout(2500);
    const fertig = () => waitFor(page, () => $('#loading').hidden && Game.viewing && Game.viewing.land, null, { timeout: 60000 });
    try {
      await page.evaluate(() => { const n = $('#news .close, #modal .close'); if (n) n.click(); $('#modal').hidden = true; });
      await page.click('#s-land');
      await waitFor(page, () => document.querySelectorAll('#s-area-list .area').length > 1, null, { timeout: 20000 });
      ok(await page.evaluate(() => !$('#s-season').hidden && $('#s-feed-row').hidden), 'Auswahl mit Jahreszeit, ohne Zubringerlifte');
      await bild('auswahl');
      await page.click('#s-area-list .area:has-text("Donautal")'); await fertig(); await ruhe();
      const z = () => page.evaluate(() => ({ s: Game.G.season, t: Game.G.time, l: Game.G.lifts.length, sp: Game.G.skiers.length, v: Game.G.speed, hud: getComputedStyle($('#hud')).display, slots: Slots.used().length, w: S3.terrU.uWinter.value, x: S3.cam.x, d: S3.cam.dist }));
      let a = await z();
      ok(a.s === 'summer' && a.w === 0, 'Sommer'); ok(a.l === 0 && a.sp === 0 && a.v === 0 && a.hud === 'none', 'ohne Lifte, Gäste, Anzeigen; die Zeit steht');
      await page.selectOption('.land-ort', { label: 'Fridingen an der Donau' }); await ruhe(); await bild('sommer');
      const x = (await z()).x; ok(x !== a.x, 'zum Ort springen');
      await page.mouse.click(550, 300); ok(await page.evaluate(() => $('#sheet').hidden || getComputedStyle($('#sheet')).display === 'none'), 'Antippen öffnet nichts');
      await page.keyboard.press('Space'); ok((await z()).v === 0, 'Leertaste startet die Zeit nicht');
      await page.click('#viewbar .land-tabs button:has-text("Winter")'); await page.waitForTimeout(200); await fertig(); await ruhe(); await bild('winter');
      a = await z(); ok(a.s === 'winter' && a.w === 1 && a.x === x, 'Winter an derselben Stelle');
      ok(await page.evaluate(() => $('.land-kfz').getAttribute('aria-label') === 'Skidoo fahren'), 'im Winter steht das Skidoo auf dem Knopf');
      await page.evaluate(() => { const r = $('.land-zeit input'); r.value = 1260; r.dispatchEvent(new Event('input')); }); await ruhe(); await bild('nacht');
      ok((await z()).t === 1260, 'Uhrzeit einstellbar');
      const q = () => page.evaluate(() => ({ q: S3.quality, auto: S3.autoQ, tx: $('.land-stufe').selectedOptions[0].text, st: Store.get('gipfelglueck-quality') })), q0 = await q();
      for (const k of ['ultra', 'minimal', 'mittel']) { await page.selectOption('.land-stufe', k); await page.waitForTimeout(200); await fertig(); await ruhe(); const b = await q(); ok(b.q === k && !b.auto && b.st === q0.st, 'Grafikstufe ' + b.tx + ', ohne sie zu merken'); await bild('stufe-' + k); }
      a = await z(); ok(a.s === 'winter' && a.t === 1260 && a.x === x, 'Ort, Jahreszeit und Uhrzeit bleiben dabei');
      await page.click('#viewbar button[aria-label="Fotomodus"]'); ok(await page.evaluate(() => Photo.active), 'Fotomodus'); await page.click('.ph-close');
      ok((await z()).slots === 0, 'nichts gespeichert');
      await page.setViewportSize({ width: 390, height: 780 }); await page.waitForTimeout(500); await bild('handy');
      ok(await page.evaluate(() => { const r = $('#viewbar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), 'Leiste passt aufs Handy');
      await page.setViewportSize({ width: 1100, height: 720 });
      await page.click('#viewbar button:has-text("Zurück")'); await page.waitForTimeout(600);
      ok(await page.evaluate(() => Game.demo && !$('#s-area').hidden && !document.body.classList.contains('land')), 'Zurück führt zur Auswahl');
      ok(await page.evaluate((o) => S3.quality === o.q && S3.autoQ === o.auto, q0), 'danach gilt wieder die eigene Grafikstufe');
      await page.click('#s-back'); await page.click('#s-sandbox'); await page.waitForTimeout(500);
      ok(await page.evaluate(() => $('#s-season').hidden && !$('#s-feed-row').hidden), 'normale Auswahl unverändert');
      await page.click('#s-area-list .area'); await waitFor(page, () => !Game.demo && Game.G && $('#loading').hidden, null, { timeout: 60000 });
      ok(await page.evaluate(() => !Game.viewing && !$('#toolbar').hidden && getComputedStyle($('#hud')).display !== 'none'), 'danach läuft ein normales Spiel');
    } finally { await ende(); }
  };
  await Promise.all([spieler(), admin()]);
  ok(!fehler.length, 'keine Fehler im Browser' + (fehler.length ? ': ' + fehler.slice(0, 3).join(' | ') : ''));
  R.finish();
})().catch((e) => { console.error(e); process.exit(1); });
