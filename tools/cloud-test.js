#!/usr/bin/env node
'use strict';
// Abnahmetest „Spielstand auf dem Server“ – Entwicklungswerkzeug, nicht Teil des Spiels.
// Prüft im echten Spiel, wann das Fenster „Zwei Spielstände“ erscheint:
//   1. Antwort auf das Hochladen geht verloren (App geschlossen, Funkloch), danach wird weiter gespeichert: kein Fenster
//   2. dasselbe, aber die Seite wird neu geladen, bevor das Gerät die neue Revision kennt: kein Fenster
//   3. ein anderes Gerät hat wirklich neuer gespeichert: Fenster erscheint, der fremde Stand bleibt unangetastet
//   4. Antwort verloren UND danach ein anderes Gerät: Fenster erscheint
// Aufruf: node tools/cloud-test.js   (PG_URL=… für einen laufenden Server; Playwright mit Chromium nötig)

const { loadPlaywright, startServer, BROWSER_ARGS, reporter, openGame, waitFor } = require('./testlib');

(async () => {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  const rep = reporter(), { check } = rep;
  try {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 400 }, serviceWorkers: 'block' })).newPage();
    await openGame(page, server.url);
    // „lose“: Der Server bekommt und speichert das Paket, die Antwort erreicht das Gerät aber nie
    let lose = false, lost = 0;
    await page.route('**/api/save', async (route) => {
      if (route.request().method() !== 'PUT' || !lose) return route.continue();
      await route.fetch(); lost++; await route.abort();
    });
    // Spiel ändern und speichern, wie es das Spiel selbst tut; danach sofort hochladen statt 2,5 s zu warten
    const change = (money) => page.evaluate(async (m) => {
      Game.G.price = m; Game.save(); clearTimeout(Cloud.timer); clearTimeout(Cloud.retryTimer);
      const f = Cloud.flush(); await Promise.race([f, new Promise((r) => setTimeout(r, 1500))]);
      clearTimeout(Cloud.retryTimer);
    }, money);
    const state = () => page.evaluate(async () => {
      const n = Game.slot, r = await (await fetch('/api/save?slot=' + n, { headers: { 'X-Pistengaudi': '1' } })).json();
      return { dlg: !document.querySelector('#modal').hidden && /Zwei Spielstände/.test(document.querySelector('#modal').textContent), n, rev: r.save && r.save.rev, price: r.save && JSON.parse(r.save.data).price, meta: Cloud.slotMeta(n) };
    });
    const other = (n, price) => page.evaluate(async ([s, p]) => { // „anderes Gerät“: speichert am Spiel vorbei auf denselben Platz
      const o = await (await fetch('/api/save?slot=' + s, { headers: { 'X-Pistengaudi': '1' } })).json(), d = JSON.parse(o.save.data); d.price = p;
      await fetch('/api/save', { method: 'PUT', headers: { 'X-Pistengaudi': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: s, data: JSON.stringify(d), base: o.save.rev, version: '0.0.0', info: '' }) });
    }, [n, price]);
    const txt = (s) => 'Revision Server ' + s.rev + ', Gerät ' + s.meta.rev + ', Preis ' + s.price + (s.dlg ? ', Fenster offen' : ', kein Fenster');
    await page.evaluate(() => {
      for (let z = 4700; z > 3600; z -= 100) for (let x = 2800; x < 3700; x += 100) { const p = planBuilding(Game.G, 'huette', x, z, 0); if (p.ok) { placeBuilding(Game.G, p); return; } }
    });

    await change(41);
    const s0 = await state();
    check('Vorbereitung: Spielstand liegt auf dem Server', s0.price === 41 && s0.meta.rev === s0.rev && !s0.dlg, txt(s0));

    lose = true; await change(42); await change(43); lose = false;
    const s1 = await state();
    check('Vorbereitung: Server hat gespeichert, das Gerät weiß es nicht', lost >= 1 && s1.meta.rev < s1.rev, lost + '× Antwort verloren, ' + txt(s1));
    await change(44);
    const s2 = await state();
    check('Antwort verloren, weiter gespeichert: kein Fenster, neuer Stand liegt oben', !s2.dlg && s2.price === 44 && s2.meta.rev === s2.rev, txt(s2));

    if (s2.dlg) await page.evaluate(() => { [...document.querySelectorAll('#modal button')].find((b) => b.textContent === 'Dieses Gerät').click(); });
    await page.waitForTimeout(400);
    lose = true; await change(45); lose = false;
    await page.evaluate(() => { Game.G.price = 46; Game.save(); clearTimeout(Cloud.timer); });
    await page.reload();
    await waitFor(page, () => typeof Cloud !== 'undefined' && (Cloud.ready || Cloud.conflictOpen), null, { timeout: 60000 });
    const s3 = await page.evaluate(async () => {
      const n = Slots.latest(), r = await (await fetch('/api/save?slot=' + n, { headers: { 'X-Pistengaudi': '1' } })).json();
      return { dlg: Cloud.conflictOpen, rev: r.save.rev, price: JSON.parse(r.save.data).price, meta: Cloud.slotMeta(n), local: JSON.parse(Slots.data(n)).price };
    });
    check('Antwort verloren, Seite neu geladen: kein Fenster, kein Fortschritt verloren', !s3.dlg && s3.price === 46 && s3.local === 46, txt(s3) + ', auf dem Gerät ' + s3.local);
    if (s3.dlg) { await page.evaluate(() => { [...document.querySelectorAll('#modal button')].find((b) => b.textContent === 'Dieses Gerät').click(); }); await page.waitForTimeout(400); }

    // ab hier ohne offenes Spiel: Speichern direkt über Slots und Cloud, das genügt für den Abgleich
    const local = (price) => page.evaluate(async (p) => {
      const n = Slots.latest(), d = JSON.parse(Slots.data(n)); d.price = p; Slots.write(n, JSON.stringify(d)); Cloud.queue(n); clearTimeout(Cloud.timer); clearTimeout(Cloud.retryTimer);
      await Promise.race([Cloud.flush(), new Promise((r) => setTimeout(r, 1500))]); clearTimeout(Cloud.retryTimer); return n;
    }, price);
    const st = () => page.evaluate(async () => {
      const n = Slots.latest(), r = await (await fetch('/api/save?slot=' + n, { headers: { 'X-Pistengaudi': '1' } })).json();
      return { dlg: Cloud.conflictOpen, rev: r.save.rev, price: JSON.parse(r.save.data).price, meta: Cloud.slotMeta(n) };
    });
    const close = async () => { await page.evaluate(() => { [...document.querySelectorAll('#modal button')].find((b) => b.textContent === 'Dieses Gerät').click(); }); await page.waitForTimeout(500); };
    const slot = await local(47);
    await other(slot, 90);
    await local(48);
    const s4 = await st();
    check('Anderes Gerät hat neuer gespeichert: Fenster erscheint, fremder Stand unangetastet', s4.dlg && s4.price === 90, txt(s4));
    if (s4.dlg) await close();
    const s5 = await st();
    check('… „Dieses Gerät“ gewählt: eigener Stand liegt oben', !s5.dlg && s5.price === 48, txt(s5));

    lose = true; await local(49); lose = false;
    await other(slot, 91);
    await local(50);
    const s6 = await st();
    check('Antwort verloren und danach anderes Gerät: Fenster erscheint', s6.dlg && s6.price === 91, txt(s6));
  } catch (e) {
    check('Test lief durch', false, e.message.split('\n')[0]);
  } finally {
    await browser.close(); server.stop();
  }
  rep.finish();
})();
