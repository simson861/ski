#!/usr/bin/env node
'use strict';
// Abnahmetest der Content-Security-Policy – Entwicklungswerkzeug, nicht Teil des Spiels.
// Prüft, dass die Seiten den Header senden, und klickt sich durch möglichst viel vom Spiel, während jeder
// CSP-Verstoß (Ereignis securitypolicyviolation) und jeder Konsolenfehler mitgeschrieben wird:
// Anmelde- und Rechtsseiten, Startbildschirm mit Vorführgebiet, Neuigkeiten, Hall of Fame, freies Spiel mit allen
// Bau-Kategorien und Menü-Reitern, Fotomodus mit Foto, Export, Benchmark (Bilder als data:) und ein echtes Gebiet.
// Aufruf: node tools/csp-test.js   (PG_URL=… für einen laufenden Server; Playwright mit Chromium nötig)

const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, startGame, waitFor } = require('./testlib');

(async () => {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  const rep = reporter(), { check } = rep;
  const violations = [], errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 }, serviceWorkers: 'block', acceptDownloads: true });
    // Verstöße schon vor den Spielskripten mitschreiben (Init-Skripte von Playwright unterliegen nicht der CSP)
    await ctx.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => {
        (window.__csp = window.__csp || []).push(e.effectiveDirective + ' ' + e.blockedURI + ' @ ' + (e.sourceFile || '') + ':' + e.lineNumber);
      });
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    const collect = async (where) => { const v = await page.evaluate(() => window.__csp || []).catch(() => []); for (const x of v) violations.push(where + ': ' + x); await page.evaluate(() => { window.__csp = []; }).catch(() => {}); };

    // ---------- Header ----------
    for (const p of ['/login', '/impressum', '/datenschutz']) {
      const r = await page.goto(server.url + p);
      const h = r.headers()['content-security-policy'] || '';
      check('Header auf ' + p, /script-src 'self'(;|$)/.test(h) && /object-src 'none'/.test(h), h ? h.slice(0, 60) + ' …' : 'fehlt');
      await collect(p);
    }
    await login(page, server.url);
    const r = await page.goto(server.url + '/');
    check('Header auf der Spielseite', /script-src 'self'(;|$)/.test(r.headers()['content-security-policy'] || ''), 'vorhanden');
    await waitFor(page, () => typeof Game !== 'undefined' && Game.demo && S3.terrainTiles, null, { timeout: 120000, polling: 300 });
    await page.waitForTimeout(1500);
    await collect('Startbildschirm');

    // ---------- Startbildschirm ----------
    await page.evaluate(() => { document.querySelector('#s-help').click(); News.show(); });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const c = document.querySelector('#modal .close, .news-card .close'); if (c) c.click(); return News.fame(); }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.evaluate(() => { for (const b of document.querySelectorAll('#modal button')) if (/schließen|zurück|ok/i.test(b.textContent)) { b.click(); break; } UI.closeSheet && UI.closeSheet(); });
    await collect('Neuigkeiten/Hall of Fame');

    // ---------- freies Spiel: Bauleiste, Menü, Fotomodus, Export ----------
    await page.evaluate(() => { document.querySelector('#modal').hidden = true; });
    await startGame(page, null);
    await page.evaluate(() => S3.setQuality('ultra', false, true));
    for (const c of ['path', 'lift', 'build', 'land', 'natur', 'abriss', 'view']) { await page.evaluate((id) => UI.openCat(id), c); await page.waitForTimeout(150); }
    await page.evaluate(() => UI.cancelTool());
    for (const t of ['overview', 'finance', 'pisten', 'lifte', 'village', 'events', 'stats', 'log', 'game']) { await page.evaluate((id) => UI.openMenu(id), t); await page.waitForTimeout(250); }
    await page.evaluate(() => UI.closeSheet());
    await page.evaluate(() => { Game.G.speed = 4; Game.G.weather = 'schnee'; });
    await page.waitForTimeout(1500);
    // Abenddämmerung neben einem Weihnachtsmarkt (bis 3.10.0 brach dort jedes Bild ab: „setting 'opacity'“)
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), G = Game.G;
      G.speed = 0; Xmas.force = 4; S3.syncAll(); S3.focus(VILLAGE.x, VILLAGE.z, 350);
      for (let i = 0; i < 40 && !(Xmas.st && Xmas.st.sites.some((s) => s.near)); i++) { Game.lastInput = performance.now(); await wait(100); }
      S3.nightList = null;
      for (let t = 1000; t < 1100; t += 10) { G.time = t; Game.lastInput = performance.now(); await wait(60); }
      Xmas.force = null; G.time = 700; G.speed = 4;
    });
    await collect('Spiel');
    await page.evaluate(() => Photo.open());
    await page.waitForTimeout(300);
    const dl1 = page.waitForEvent('download', { timeout: 15000 }).then(() => true, () => false);
    await page.evaluate(() => Photo.shot());
    check('Fotomodus: Foto wird gespeichert', await dl1, 'Download');
    await page.evaluate(() => Photo.close());
    const dl2 = page.waitForEvent('download', { timeout: 15000 }).then(() => true, () => false);
    await page.evaluate(() => SaveFile.export());
    check('Export: Spielstand wird heruntergeladen', await dl2, 'Download');
    await collect('Fotomodus/Export');

    // ---------- echtes Gebiet ----------
    await page.evaluate(() => { S3.setQuality('niedrig', false, true); Game.start('sandbox', 'sonnenkopf', true, 2); });
    await waitFor(page, () => Game.G && Game.G.map === 'sonnenkopf' && S3.G === Game.G && S3.terrainTiles, null, { timeout: 300000, polling: 500 });
    await page.waitForTimeout(1000);
    await collect('Echtes Gebiet');

    // ---------- Benchmark (Ergebnisbilder als data:-URL) ----------
    await page.goto(server.url + '/?bench=1&q=niedrig&w=3&n=3');
    await waitFor(page, () => window.BENCH && window.BENCH.done && document.querySelector('#bench img'), null, { timeout: 600000, polling: 500 });
    const imgOk = await page.evaluate(() => [...document.querySelectorAll('#bench img')].every((i) => i.complete && i.naturalWidth > 0));
    check('Benchmark: Bilder werden angezeigt', imgOk, 'data:-Bilder');
    await collect('Benchmark');

    const errs = errors.slice(); // die Gegenprobe erzeugt absichtlich einen Konsolenfehler
    // Gegenprobe: ein eingeschleustes Inline-Skript muss blockiert und gemeldet werden
    const blocked = await page.evaluate(async () => {
      window.__ran = false; window.__csp = [];
      const s = document.createElement('script'); s.textContent = 'window.__ran = true'; document.body.appendChild(s);
      await new Promise((r) => setTimeout(r, 300));
      return { ran: window.__ran, seen: window.__csp.slice() };
    });
    await page.evaluate(() => { window.__csp = []; });
    check('Gegenprobe: Inline-Skript wird blockiert und erkannt', !blocked.ran && blocked.seen.some((v) => v.startsWith('script-src')), blocked.ran ? 'lief trotzdem' : blocked.seen.join(' | '));
    check('Keine CSP-Verstöße', violations.length === 0, violations.length ? violations.slice(0, 5).join(' | ') : 'keine');
    check('Keine Fehler im Browser', errs.length === 0, errs.length ? errs.slice(0, 4).join(' | ') : 'keine');
  } catch (e) {
    check('Test lief durch', false, e.message.split('\n')[0]);
  } finally {
    await browser.close(); server.stop();
  }
  rep.finish();
})();
