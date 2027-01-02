'use strict';
// Skidoo und Quad (public/js/fahren.js) im echten Spiel: Anklicken, Gas, Bremse, beide Ansichten, Absteigen, Gehen, Aufsteigen, in
// „Landschaft prüfen“ (Sommer und Winter) und im normalen Spiel an der Pistenraupen-Garage; nichts davon wird gespeichert.
// --bilder <Ordner> legt Bildschirmfotos ab.
const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, waitFor, startGame } = require('./testlib');
const path = require('path');
// --teil sommer|winter|spiel: nur ein Teil; die drei sind unabhängig und können gleichzeitig laufen
const ti = process.argv.indexOf('--teil'), TEIL = ti > 0 ? process.argv[ti + 1] : '';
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
  // zu Fuß in ein geparktes Auto steigen, fahren, aussteigen
  const raupe = async (page) => { // Pistenraupe: nur im Winter
    await page.click('#viewbar .land-raupe'); await waitFor(page, () => Ride.r && Ride.r.kfz === 'raupe' && Fahrt.fertig(), null, { timeout: 60000 }); await waitFor(page, () => !S3.baut(), null, { timeout: 60000 });
    const a = await page.evaluate(() => { const q = Fahrt.frei(Game.G, Ride.r.x, Ride.r.z, 600, 12), r = Ride.r; if (q) { r.x = q.x; r.z = q.z; r.h = q.h; r.vx = r.vz = r.u = 0; Fahrt.um = null; Fahrt.sammeln(r.x, r.z); Fahrt.stand(r, true); } return [r.x, r.z, r.h]; });
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(1500); await page.keyboard.up('ArrowRight'); const b = await page.evaluate(() => [Ride.r.x, Ride.r.z, Ride.r.h]);
    ok(Math.abs(b[2] - a[2]) > 0.3 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 1, 'Pistenraupe: dreht auf der Stelle', (b[2] - a[2]).toFixed(2));
    await page.keyboard.press('KeyF'); await page.keyboard.down('ArrowUp'); await waitFor(page, () => Ride.r.hebS < 0.1 && Ride.r.hebF < 0.1 && Ride.r.walze > 0.02 && Fahrt.k.si > 0, null, { timeout: 15000 }).catch(() => {}); const c = await page.evaluate(() => [Ride.r.werk, Ride.r.hebS, Ride.r.hebF, Ride.r.u, Ride.r.walze, Ride.r.fall, Fahrt.k.si, Ride.r.grund]); await page.keyboard.up('ArrowUp');
    ok(c[0] && c[1] < 0.1 && c[2] < 0.1 && c[3] > 0.8 && c[4] > 0.02 && !c[5] && c[6] > 0, 'Pistenraupe: fährt mit Schild und Fräse, hinterlässt Rillen', JSON.stringify(c));
    // Steilhang: am steilsten baumfreien Hang der Karte bergauf, ohne zu rutschen
    const s = await page.evaluate(() => { const G = Game.G, F = Fahrt, r = Ride.r, echt = Ride.tick; let b = null; for (let i = 0; i < 60000; i++) { const x = 800 + Math.random() * (WORLD - 1600), z = 800 + Math.random() * (WORLD - 1600), q = tslope(G, x, z); if (q < 0.7 || q > 1.05 || treesNear(G, x, z, 9).length || inLake(x, z, 15)) continue; const [a, c] = tgrad(G, x, z), h = Math.atan2(c, a); if ([8, 16, -8].some((d) => Math.abs(tslope(G, x + Math.cos(h) * d, z + Math.sin(h) * d) - q) > 0.3 || treesNear(G, x + Math.cos(h) * d, z + Math.sin(h) * d, 6).length)) continue; b = { x, z, h, q }; break; } if (!b) return null;
      Ride.tick = () => {}; const alt = [r.x, r.z, r.h]; Object.assign(r, { x: b.x, z: b.z, h: b.h, vx: 0, vz: 0, vy: 0, u: 0, w: 0, gas: 0 }); F.um = null; F.sammeln(r.x, r.z); F.stand(r, true); r.y = r.gy; Ride.keys.clear(); for (let i = 0; i < 30; i++) F.tick(1 / 30); const rutsch = Math.hypot(r.x - b.x, r.z - b.z), y = r.y; Ride.keys.add('KeyW'); for (let i = 0; i < 120; i++) F.tick(1 / 30); Ride.keys.clear(); const e = [Math.round(b.q * 100), rutsch, r.y - y];
      [r.x, r.z, r.h] = alt; r.vx = r.vz = r.u = 0; F.um = null; F.sammeln(r.x, r.z); F.stand(r, true); r.y = r.gy; Ride.tick = echt; return e; });
    ok(s && s[1] < 0.3 && s[2] > 4, 'Pistenraupe: hält und klettert am Steilhang', JSON.stringify(s));
    await page.keyboard.press('KeyV'); await page.waitForTimeout(600); await page.click('#ridebar .rd-werk'); ok(await page.evaluate(() => !Ride.r.werk), 'Pistenraupe: Knopf hebt das Schild'); await page.keyboard.press('KeyV');
    await page.keyboard.press('KeyE'); await waitFor(page, () => Ride.r.fuss, null, { timeout: 8000 }); await page.waitForTimeout(300); await page.keyboard.press('KeyE'); await waitFor(page, () => !Ride.r.fuss, null, { timeout: 8000 }); ok(await page.evaluate(() => Ride.r.kfz === 'raupe'), 'Pistenraupe: aussteigen und wieder einsteigen');
    await page.keyboard.press('Escape'); await waitFor(page, () => !Ride.active, null, { timeout: 8000 });
  };
  // Verkehr und Fußgänger (verkehr.js): sind da, fahren rechts, stoßen nicht zusammen, halten vor einem an, verschwinden am Ende
  const verkehr = async (page, name) => {
    await page.evaluate(() => { Game.G.time = 660; const o = CURMAP.places.find((p) => /Fridingen/.test(p.name)) || CURMAP.places[0]; let b = null, d = 1e9; for (const e of Verkehr.netz().kanten) { const q = Math.hypot(e.mx - o.x, e.mz - o.z); if (e.a > 1 && e.l0 > 60 && q < d) { d = q; b = e; } } const L = Verkehr.spur(b, 0), m = L[L.length >> 1], n = L[(L.length >> 1) + 1], h = Math.atan2(n[1] - m[1], n[0] - m[0]), x = m[0] - Math.sin(h) * 5, z = m[1] + Math.cos(h) * 5; S3.focus(x, z); Fahrt.start({ key: 'hier', x, z, h, y: Fahrt.hoch(x, z) }); });
    await waitFor(page, () => Ride.active && Verkehr.autos.length > 3 && Verkehr.leute.length > 3 && Verkehr.N && !Verkehr.N.offen.length, null, { timeout: 40000 }).catch(() => {});
    const e = await page.evaluate(() => { const V = Verkehr, echt = S3.updateTraffic, rt = Ride.tick, E = { autos: V.autos.length, leute: V.leute.length, links: 0, rechts: 0, ueber: 0, weg: 0, fest: 0, naechste: 99 }; S3.updateTraffic = () => {}; Ride.tick = () => {}; const s0 = new Map(V.autos.map((a) => [a, a.s]));
      const in_ = (a, x, z) => { const dx = x - a.x, dz = z - a.z, l = dx * Math.cos(a.h) + dz * Math.sin(a.h), q = -dx * Math.sin(a.h) + dz * Math.cos(a.h); return l > a.A.x[0] + 0.1 && l < a.A.x[1] - 0.1 && Math.abs(q) < a.A.W * 0.85; };
      for (let i = 0; i < 1500; i++) { V.tick(1 / 30); if (i % 15) continue; for (const a of V.autos) { E.fest = Math.max(E.fest, a.steht); let b = null, d = 9; for (const t of a.T) if (t.e.P && !t.e.eng) t.e.P.forEach((p, k) => { const q = Math.hypot(p[0] - a.x, p[1] - a.z); if (q < d && k > 2 && k < t.e.P.length - 3) { d = q; b = [t, k]; } }); if (b) { const p = b[0].e.P[b[1]], T = b[0].e.T[b[1]], s = (-(a.x - p[0]) * T[1] + (a.z - p[1]) * T[0]) * (b[0].dir ? -1 : 1); E[s > 0.2 ? 'rechts' : 'links']++; } for (const o of V.autos) if (o !== a) for (let l = o.A.x[0] + 0.3; l < o.A.x[1]; l += 0.6) if (in_(a, o.x + Math.cos(o.h) * l, o.z + Math.sin(o.h) * l)) { E.ueber++; break; } } }
      for (const a of V.autos) if (s0.has(a)) E.weg = Math.max(E.weg, a.s - s0.get(a));
      // dem nächsten fahrenden Auto 30 m voraus in den Weg stellen
      const r = Ride.r, a = V.autos.filter((q) => !q.bus && q.u > 5 && q.W.s[q.W.s.length - 1] > q.s + 40)[0]; if (a) { const q = V.bei(a.W, a.s + 34, [0, 0, 0, 0]); r.x = q[0]; r.z = q[1]; r.h = a.h; r.u = r.vx = r.vz = 0; for (let i = 0; i < 180; i++) { V.tick(1 / 30); E.naechste = Math.min(E.naechste, Math.hypot(a.x - r.x, a.z - r.z)); } } S3.updateTraffic = echt; Ride.tick = rt; return E; });
    ok(e.autos > 3 && e.leute > 3, name + ': Autos und Fußgänger sind da', e.autos + ' / ' + e.leute); ok(e.weg > 60 && e.links < 0.03 * e.rechts, name + ': Verkehr fährt rechts', e.rechts + ' rechts, ' + e.links + ' links, ' + e.weg.toFixed(0) + ' m'); ok(e.ueber === 0 && e.fest < 25, name + ': keine Zusammenstöße, nichts steht fest', e.ueber + ' / ' + e.fest.toFixed(0) + ' s'); ok(e.naechste > 2.6, name + ': hält vor dem eigenen Fahrzeug', e.naechste.toFixed(1) + ' m'); await bild(page, name + '-verkehr');
    await page.keyboard.press('Escape'); await waitFor(page, () => !Ride.active && !Verkehr.autos.length && !Verkehr.leute.length, null, { timeout: 8000 }).catch(() => {}); ok(await page.evaluate(() => !Ride.active && !Verkehr.autos.length && !Verkehr.leute.length && !Verkehr.an), name + ': am Ende wieder leer');
  };
  const auto = async (page, name) => {
    await page.evaluate(() => { S3.setQuality('mittel', false, true); const P = CURMAP.gruen.autos.filter((a) => (!S3.ortFrei || S3.ortFrei(a[0], a[1])) && !gartenHier(a[0], a[1])), a = P[Math.floor(P.length / 2)]; S3.focus(a[0], a[1]); Fahrt.start({ key: 'hier', ...Fahrt.frei(Game.G, a[0], a[1], 200) }); });
    await waitFor(page, () => S3.autoN && !Ride.r.luft && !S3.baut(), null, { timeout: 30000 }).catch(() => {}); const t0 = Date.now(); await page.keyboard.press('e'); await waitFor(page, () => Ride.r.fuss, null, { timeout: 15000 }).catch(() => {});
    const c = await page.evaluate(() => { const f = Ride.r.fuss, L = f ? Wagen.um(f.x, f.z, 400).filter((q) => q[4].park) : []; L.sort((a, b) => Math.hypot(a[0] - f.x, a[1] - f.z) - Math.hypot(b[0] - f.x, b[1] - f.z)); const c = L[0]; if (!c) return null; f.x = c[0] + Math.sin(c[2]) * 1.8; f.z = c[1] - Math.cos(c[2]) * 1.8; return { x: c[0], z: c[1], art: c[3] }; });
    ok(c, name + ': geparktes Auto in der Nähe', c ? c.art + ', abgestiegen nach ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s' : await page.evaluate(() => JSON.stringify({ an: Ride.active, ab: Ride.r && Ride.r.ab, v: Ride.r && Ride.r.v, luft: Ride.r && Ride.r.luft }))); if (!c) { await page.keyboard.press('Escape'); return; }
    await waitFor(page, () => /Einsteigen/.test(document.querySelector('.rd-um').textContent), null, { timeout: 8000 }).catch(() => {}); ok(await page.evaluate(() => /Einsteigen/.test(document.querySelector('.rd-um').textContent)), name + ': Knopf „Einsteigen“'); await page.keyboard.press('e'); await waitFor(page, () => !Ride.r.fuss, null, { timeout: 8000 }).catch(() => {});
    ok(await page.evaluate((q) => Ride.r.kfz === q.art && !Ride.r.fuss && Math.hypot(Ride.r.x - q.x, Ride.r.z - q.z) < 0.6 && Wagen.geholt.size === 1 && Wagen.liste.length === 2, c), name + ': im Auto, das Fahrzeug davor bleibt stehen');
    const los = async (t) => { await page.keyboard.down(t); await waitFor(page, () => Math.abs(Ride.r.u) > 1.2, null, { timeout: 8000 }).catch(() => {}); const u = await page.evaluate(() => Ride.r.u); await bild(page, name + '-auto' + t); await page.keyboard.up(t); return Math.abs(u); };
    const u = Math.max(await los('w'), await los('s')); ok(u > 1.2, name + ': Auto fährt', (u * 3.6).toFixed(0) + ' km/h');
    await page.keyboard.press('v'); await page.waitForTimeout(500); await bild(page, name + '-auto'); await page.keyboard.press('e'); await waitFor(page, () => Ride.r.fuss, null, { timeout: 15000 }).catch(() => {}); ok(await page.evaluate(() => !!Ride.r.fuss), name + ': aussteigen');
    await page.keyboard.press('Escape'); await page.waitForTimeout(600); ok(await page.evaluate(() => !Ride.active && Fahrt.parkt.size > 1 && Wagen.liste.every((p) => Fahrt.parkt.has(p.key))), name + ': Auto bleibt stehen');
    await page.evaluate(() => S3.setQuality('niedrig', false, true));
  };
  const landschaft = async (jahr) => {
    const page = await seite(), fertig = () => waitFor(page, () => $('#loading').hidden && Game.viewing && Game.viewing.land, null, { timeout: 60000 }), name = jahr === 'winter' ? 'Winter' : 'Sommer';
    await page.evaluate((j) => { Land.season = j; Land.start('donautal', 'Donautal'); }, jahr); await fertig();
    ok(await page.evaluate(() => Fahrt.plaetze(Game.G).length > 10), name + ': Landschaft prüfen hat ein Fahrzeug in jedem Ort');
    await runde(page, jahr === 'winter' ? 'skidoo' : 'quad', name); await auto(page, name); await verkehr(page, name); if (jahr === 'winter') await raupe(page);
    await page.click('#viewbar .land-tabs button:has-text("' + (jahr === 'winter' ? 'Sommer' : 'Winter') + '")'); await page.waitForTimeout(200); await fertig();
    ok(await page.evaluate(() => { Fahrt.plaetze(Game.G); return !Wagen.liste.length && !Wagen.geholt.size; }), name + ': nach dem Wechsel der Jahreszeit stehen die Autos wieder am Platz');
    ok(await page.evaluate(() => Game.G.speed === 0 && Slots.used().length === 0), name + ': Zeit steht weiter, nichts gespeichert');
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
  try { await Promise.all([['sommer', () => landschaft('summer')], ['winter', () => landschaft('winter')], ['spiel', spiel]].filter(([n]) => !TEIL || TEIL === n).map(([, f]) => f())); } catch (e) { ok(false, 'Ablauf', e.message.slice(0, 300)); } finally { await browser.close(); server.stop(); }
  ok(!fehler.length, 'keine Fehler im Browser' + (fehler.length ? ': ' + fehler.slice(0, 3).join(' | ') : ''));
  R.finish();
})().catch((e) => { console.error(e); process.exit(1); });
