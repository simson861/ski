'use strict';
// Skidoo und Quad (public/js/fahren.js) im echten Spiel: Anklicken, Gas, Bremse, beide Ansichten, Absteigen, Gehen, Aufsteigen, in
// „Landschaft prüfen“ (Sommer und Winter) und im normalen Spiel an der Pistenraupen-Garage; nichts davon wird gespeichert.
// --bilder <Ordner> legt Bildschirmfotos ab.
const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, waitFor, startGame } = require('./testlib');
const path = require('path');
const bi = process.argv.indexOf('--bilder'), BILDER = bi > 0 ? process.argv[bi + 1] : null;
(async () => {
  const { chromium } = loadPlaywright(), R = reporter(), ok = (b, name, was) => R.check(name, !!b, was === undefined ? (b ? 'ja' : 'nein') : was);
  const fehler = [], server = await startServer({ ADMIN_EMAILS: 'browser-test@example.invalid' }), browser = await chromium.launch({ args: process.env.PG_GPU ? [] : BROWSER_ARGS });
  const seite = async (opt) => {
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 }, locale: 'de-DE', serviceWorkers: 'block', ...opt })).newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => fehler.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fehler.push(m.text()); });
    await login(page, server.url); await page.goto(server.url + '/');
    await waitFor(page, () => typeof Game !== 'undefined' && Game.demo && !Game.boot && Cloud.user, null, { timeout: 90000 });
    await page.evaluate(() => { $('#modal').hidden = true; const n = $('#news .close'); if (n) n.click(); S3.autoQ = false; S3.setQuality('niedrig', false, true); });
    return page;
  };
  const bild = (page, n) => (BILDER ? page.screenshot({ path: path.join(BILDER, n + '.png') }) : null);
  const z = (page) => page.evaluate(() => { const r = Ride.r, k = Fahrt.k; return { an: Fahrt.laeuft(), art: r && r.kfz, u: r ? r.u : 0, km: r ? r.km : 0, fp: r && r.fp, fahrer: !!k && k.fahrer.visible, hoehe: r ? r.y - S3.walkH(r.x, r.z) : 0 }; });
  // zum nächsten Stellplatz sehen und das Fahrzeug anklicken
  const aufsteigen = async (page, tap) => {
    await page.evaluate(() => { const q = Fahrt.plaetze(Game.G)[0]; window.Q0 = q; S3.focus(q.x, q.z); Object.assign(S3.cam, { dist: 40, pitch: 0.7, yaw: q.h + 2.4 }); });
    await waitFor(page, () => Fahrt.parkt.get(window.Q0.key) && !S3.fly, null, { timeout: 20000 }); await page.waitForTimeout(1500);
    const s = await page.evaluate(() => { const g = Fahrt.parkt.get(window.Q0.key).position, a = S3.toScreen(g.x, g.y + 0.7, g.z); return [a.x, a.y]; });
    if (tap) await page.touchscreen.tap(...s); else await page.mouse.click(...s);
    await waitFor(page, () => Fahrt.laeuft(), null, { timeout: 8000 });
  };
  const runde = async (page, art, name) => {
    await aufsteigen(page); let a = await z(page); ok(a.an && a.art === art, name + ': Anklicken startet ' + art); ok(Math.abs(a.hoehe) < 0.3, name + ': steht auf dem Boden', a.hoehe.toFixed(2) + ' m');
    await page.keyboard.down('ArrowUp'); await waitFor(page, () => Ride.r.u > 4, null, { timeout: 25000 }).catch(() => {}); a = await z(page); await page.keyboard.up('ArrowUp');
    ok(a.u > 4, name + ': Gas', (a.u * 3.6).toFixed(0) + ' km/h'); await bild(page, art + '-1');
    await page.keyboard.press('v'); await waitFor(page, (fp) => Ride.r.fp !== fp, a.fp, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(600); const b = await z(page); // die Fahrersicht wartet beim ersten Mal auf ihre Shader
    ok(b.fp !== a.fp && b.fahrer !== a.fahrer, name + ': Ansicht wechseln'); await bild(page, art + '-2');
    await page.keyboard.down('ArrowDown'); await waitFor(page, () => Ride.r.u < -0.5, null, { timeout: 25000 }).catch(() => {}); a = await z(page); await page.keyboard.up('ArrowDown'); ok(a.u < -0.5, name + ': bremsen, dann rückwärts', (a.u * 3.6).toFixed(0) + ' km/h');
    // absteigen, ein Stück gehen, wieder aufsteigen
    await page.keyboard.press('e'); await waitFor(page, () => Ride.r.fuss, null, { timeout: 15000 }).catch(() => {}); const w = await page.evaluate(() => { const r = Ride.r, f = r.fuss; return f && { x: f.x, z: f.z, sitzt: Fahrt.k.fahrer.visible || Fahrt.k.sitzt.some((o) => o.visible), da: !!Lauf.N, h: f.y - Fahrt.flaeche(f.x, f.z, f.y + 0.4), t: document.querySelector('.rd-um').textContent }; });
    ok(w && !w.sitzt && w.da && Math.abs(w.h) < 0.3 && /Aufsteigen/.test(w.t), name + ': zu Fuß neben dem Fahrzeug', w ? w.t : 'nein');
    if (w) {
      await page.keyboard.down('w'); await waitFor(page, (q) => Math.hypot(Ride.r.fuss.x - q.x, Ride.r.fuss.z - q.z) > 2, w, { timeout: 20000 }).catch(() => {}); await bild(page, art + '-3'); await page.keyboard.up('w');
      const g = await page.evaluate((q) => { const r = Ride.r, f = r.fuss; return { weg: Math.hypot(f.x - q.x, f.z - q.z), frei: Lauf.frei(r, f.x, f.z), u: r.v }; }, w); ok(g.weg > 1 && g.frei && g.u === 0, name + ': gehen', g.weg.toFixed(1) + ' m');
      await page.evaluate((q) => { Ride.r.fuss.x = q.x; Ride.r.fuss.z = q.z; }, w); await page.keyboard.press('e'); await page.waitForTimeout(300); ok(await page.evaluate(() => !Ride.r.fuss && Fahrt.k.sitzt.every((o) => o.visible) && !Lauf.N.grp.visible), name + ': wieder aufsteigen');
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => !Ride.active && !S3.ride && !S3.photo && !Fahrt.k && !Lauf.N), name + ': beenden');
    ok(await page.evaluate(() => { const o = Fahrt.wo.get(window.Q0.key), g = Fahrt.parkt.get(window.Q0.key); return !!o && !!g && Math.hypot(g.position.x - o.x, g.position.z - o.z) < 0.5; }), name + ': bleibt stehen, wo man absteigt');
  };
  const pruefen = async () => {
    const page = await seite(), fertig = () => waitFor(page, () => $('#loading').hidden && Game.viewing && Game.viewing.land, null, { timeout: 60000 });
    await page.evaluate(() => { Land.season = 'summer'; Land.start('donautal', 'Donautal'); }); await fertig();
    ok(await page.evaluate(() => Fahrt.plaetze(Game.G).length > 10), 'Landschaft prüfen: ein Fahrzeug in jedem Ort');
    await runde(page, 'quad', 'Sommer');
    await page.click('#viewbar .land-tabs button:has-text("Winter")'); await page.waitForTimeout(200); await fertig();
    await runde(page, 'skidoo', 'Winter');
    ok(await page.evaluate(() => Game.G.speed === 0 && Slots.used().length === 0), 'Landschaft prüfen: Zeit steht weiter, nichts gespeichert');
  };
  const spiel = async () => {
    const page = await seite({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await startGame(page);
    ok(await page.evaluate(() => Fahrt.plaetze(Game.G).length === 0), 'normales Spiel: ohne Garage kein Fahrzeug');
    const gebaut = await page.evaluate(() => {
      const G = Game.G; G.money = 1e8; for (let r = 60; r < 1500; r += 40) for (let i = 0; i < 16; i++) { const p = planBuilding(G, 'pistenraupe', VILLAGE.x + Math.cos(i / 2.546) * r, VILLAGE.z + Math.sin(i / 2.546) * r, 0); if (p.ok) { placeBuilding(G, p); const b = G.buildings[G.buildings.length - 1]; b.build = 0; buildNav(G); S3.syncAll(); return b.type; } } return null;
    });
    ok(gebaut === 'pistenraupe', 'normales Spiel: Garage gebaut'); await page.waitForTimeout(500);
    const vorher = await page.evaluate(() => JSON.stringify(serialize(Game.G)));
    await aufsteigen(page, true); await page.waitForTimeout(500); await bild(page, 'handy');
    const art = await page.evaluate(() => [Ride.r.kfz, Game.G.season]); ok(art[0] === (art[1] === 'winter' ? 'skidoo' : 'quad'), 'Handy: Antippen startet das Fahrzeug der Jahreszeit', art.join(', '));
    ok(await page.evaluate(() => { const r = Ride.bar.getBoundingClientRect(), b = [...Ride.bar.querySelectorAll('button')].filter((q) => q.offsetWidth).every((q) => { const k = q.getBoundingClientRect(); return k.left >= 0 && k.right <= innerWidth; }); return r.left >= 0 && r.right <= innerWidth && b; }), 'Handy: Leiste passt');
    await page.evaluate(() => { Game.G.speed = 0; }); await page.click('.rd-view'); await page.waitForTimeout(400); await bild(page, 'handy-2');
    await page.click('.rd-um'); await waitFor(page, () => Ride.r.fuss, null, { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(500); ok(await page.evaluate(() => !!Ride.r.fuss), 'Handy: absteigen mit dem Knopf'); await bild(page, 'handy-3'); await page.evaluate(() => { Ride.stop(); });
    ok(await page.evaluate((v) => { const a = JSON.parse(v), b = JSON.parse(JSON.stringify(serialize(Game.G))); return a.money === b.money && JSON.stringify(a.buildings) === JSON.stringify(b.buildings) && !/skidoo|quad|kfz/.test(JSON.stringify(b)); }, vorher), 'Spielstand unverändert');
  };
  try { await Promise.all([pruefen(), spiel()]); } catch (e) { ok(false, 'Ablauf', e.message.slice(0, 300)); } finally { await browser.close(); server.stop(); }
  ok(!fehler.length, 'keine Fehler im Browser' + (fehler.length ? ': ' + fehler.slice(0, 3).join(' | ') : ''));
  R.finish();
})().catch((e) => { console.error(e); process.exit(1); });
