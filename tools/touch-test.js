#!/usr/bin/env node
'use strict';
// Abnahmetest der Touch-Steuerung – Entwicklungswerkzeug, nicht Teil des Spiels.
// Gesten werden über das Chrome DevTools Protocol (Input.dispatchTouchEvent) simuliert, Fenster 390×844 (CSS-Pixel).
//
// Aufruf aus dem Projektordner:
//   node tools/touch-test.js                       startet selbst einen PHP-Testserver (php im PATH nötig)
//   PG_URL=http://127.0.0.1:8080 node tools/touch-test.js   nutzt einen laufenden Server mit Dev-Login
// Voraussetzung: Playwright mit Chromium (lokal installiert oder global: NODE_PATH=$(npm root -g)).
// Endet mit Code 1, wenn ein Kriterium verfehlt wird.

const { loadPlaywright, startServer, BROWSER_ARGS, reporter, openGame, waitFor } = require('./testlib');

(async () => {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  const R = reporter(), check = R.check, errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await openGame(page, server.url, null);
    const cdp = await ctx.newCDPSession(page);

    // ---------- Helfer ----------
    const pts = (list) => list.map(([x, y], i) => ({ x, y, id: i, radiusX: 6, radiusY: 6, force: 1 }));
    // Zeitstempel immer aufsteigend (eigene Uhr, damit Tipps realistische Abstände haben)
    let clock = 0;
    const now = () => { clock = Math.max(clock + 0.001, Date.now() / 1000); return clock; };
    const touch = (type, list, ts) => { const t = ts || now(); clock = Math.max(clock, t); return cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts(list), timestamp: t }); };
    // Chrome bündelt Bewegungen pro Bild: vor dem Messen zwei Bilder abwarten
    const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    // Finger von a nach b in n Schritten bewegen (alle Finger gleichzeitig); vor dem Loslassen messen
    const onMap = (x, y) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.id === 'game'; }, [x, y]);
    const gesture = async (fingers, n = 12, measure) => {
      for (const f of fingers) if (!(await onMap(f[0][0], f[0][1]))) throw new Error('Startpunkt ' + f[0].join(',') + ' liegt nicht auf der Karte');
      await touch('touchStart', fingers.map((f) => f[0]));
      for (let i = 1; i <= n; i++) await touch('touchMove', fingers.map(([a, b]) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]));
      await frames();
      const m = measure ? await measure() : null;
      await touch('touchEnd', []);
      return m;
    };
    // Tippen mit echten Zeitabständen (die Ereignisse tragen Zeitstempel; der Software-Renderer ist langsamer als ein Finger)
    const tap = async (x, y, ts) => { const t = ts || now(); await touch('touchStart', [[x, y]], t); await touch('touchEnd', [], t + 0.06); clock = Math.max(clock, t + 0.06); };
    const view = { x: 3200, z: 4100, dist: 1400, pitch: 0.8, yaw: 0.2 };
    const setCam = (o) => page.evaluate((o) => { Input.stopMotion(); UI.cancelTool(); Object.assign(S3.cam, o, { follow: null }); S3.cam.y = th(S3.G, S3.cam.x, S3.cam.z); S3.syncCamera(); }, o || view);
    const cam = () => page.evaluate(() => ({ x: S3.cam.x, z: S3.cam.z, dist: S3.cam.dist, pitch: S3.cam.pitch, yaw: S3.cam.yaw }));
    const pick = (x, y) => page.evaluate(([x, y]) => { S3.syncCamera(); const g = S3.pickGround(x, y); return g && { x: g.x, y: g.y, z: g.z }; }, [x, y]);
    const screenOf = (p) => page.evaluate((p) => { S3.syncCamera(); const s = S3.toScreen(p.x, p.y, p.z); return { x: s.x, y: s.y }; }, p);
    const settle = () => waitFor(page, () => !Input.zoomLog && !Input.fly && !Input.inert, null, { timeout: 60000, polling: 50 }).then(() => page.waitForTimeout(100));
    const deg = (r) => r * 180 / Math.PI;
    const camShift = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    await page.evaluate(() => { Input.inertiaOn = true; });

    // 1) Pinch unten links: der Punkt zwischen den Fingern bleibt stehen
    {
      await setCam();
      const mx = 100, my = 690, P = await pick(mx, my), c0 = await cam();
      const s = await gesture([[[mx - 35, my], [mx - 95, my]], [[mx + 35, my], [mx + 95, my]]], 12, () => screenOf(P));
      const c1 = await cam(), d = Math.hypot(s.x - mx, s.y - my);
      check('Pinch unten links (spreizen)', d < 10 && c0.dist / c1.dist > 1.8, 'Drift ' + d.toFixed(1) + ' px, Zoom ' + (c0.dist / c1.dist).toFixed(2) + '×');
      await setCam();
      const P2 = await pick(mx, my), c2 = await cam();
      const s2 = await gesture([[[mx - 90, my], [mx - 30, my]], [[mx + 90, my], [mx + 30, my]]], 12, () => screenOf(P2));
      const c3 = await cam(), d2 = Math.hypot(s2.x - mx, s2.y - my);
      check('Pinch unten links (zusammen)', d2 < 10 && c3.dist / c2.dist > 1.8, 'Drift ' + d2.toFixed(1) + ' px, Zoom ' + (c3.dist / c2.dist).toFixed(2) + '× heraus');
    }
    // 2) Pinch mit 12 px senkrechter Abweichung: weder Kippen noch Drehen
    {
      await setCam();
      const c0 = await cam();
      await gesture([[[150, 420], [80, 420]], [[240, 420], [310, 432]]]);
      const c1 = await cam(), tilt = Math.abs(deg(c1.pitch - c0.pitch)), rot = Math.abs(deg(c1.yaw - c0.yaw));
      check('Pinch mit 12 px Abweichung', tilt < 0.5 && rot < 0.5 && c0.dist / c1.dist > 1.3, 'Kippen ' + tilt.toFixed(2) + '°, Drehen ' + rot.toFixed(2) + '°, Zoom ' + (c0.dist / c1.dist).toFixed(2) + '×');
    }
    // 3) Paralleles Zwei-Finger-Ziehen nach oben: nur Kippen
    {
      await setCam();
      const c0 = await cam();
      await gesture([[[150, 520], [150, 370]], [[240, 520], [240, 370]]]);
      const c1 = await cam();
      check('Zwei Finger parallel nach oben', Math.abs(deg(c1.pitch - c0.pitch)) > 10 && Math.abs(c1.dist / c0.dist - 1) < 0.01 && camShift(c0, c1) < 1 && Math.abs(deg(c1.yaw - c0.yaw)) < 0.1,
        'Kippen ' + deg(c1.pitch - c0.pitch).toFixed(1) + '°, Zoom ' + (c1.dist / c0.dist).toFixed(3) + ', Verschiebung ' + camShift(c0, c1).toFixed(2) + ' m');
      // Sperre: nach dem Erkennen als Kippen zoomt späteres Spreizen nicht
      await setCam();
      const c2 = await cam();
      await touch('touchStart', [[150, 520], [240, 520]]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [[150, 520 - 10 * i], [240, 520 - 10 * i]]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [[150 - 10 * i, 460], [240 + 10 * i, 460]]);
      await touch('touchEnd', []);
      const c3 = await cam();
      check('Kippen sperrt Zoom bis zum Loslassen', Math.abs(c3.dist / c2.dist - 1) < 0.01 && camShift(c2, c3) < 1, 'Zoom ' + (c3.dist / c2.dist).toFixed(3) + ', Verschiebung ' + camShift(c2, c3).toFixed(2) + ' m');
    }
    // 4) Paralleles Zwei-Finger-Ziehen waagrecht und schräg: Karte folgt den Fingern, kein Kippen
    for (const [name, dx, dy] of [['waagrecht', 140, 0], ['schräg', 110, -110], ['steil nach unten links (38°)', -110, 140]]) {
      await setCam();
      const mx = 195, my = 450, P = await pick(mx, my), c0 = await cam();
      const s = await gesture([[[mx - 45, my], [mx - 45 + dx, my + dy]], [[mx + 45, my], [mx + 45 + dx, my + dy]]], 12, () => screenOf(P));
      const c1 = await cam(), d = Math.hypot(s.x - mx - dx, s.y - my - dy);
      // mehr als 30° von der Senkrechten ist Karte, nicht Kippen
      check('Zwei Finger parallel ' + name, d < 10 && Math.abs(deg(c1.pitch - c0.pitch)) < 0.1 && camShift(c0, c1) > 20, 'Punkt ' + d.toFixed(1) + ' px neben den Fingern, Kippen ' + deg(c1.pitch - c0.pitch).toFixed(2) + '°, Karte ' + camShift(c0, c1).toFixed(0) + ' m verschoben');
    }
    // Drehen erst ab 12°
    {
      await setCam();
      const c0 = await cam();
      // 8° verdrehen: nichts
      const r = 70, a8 = 8 * Math.PI / 180;
      await gesture([[[195 - r, 450], [195 - r * Math.cos(a8), 450 - r * Math.sin(a8)]], [[195 + r, 450], [195 + r * Math.cos(a8), 450 + r * Math.sin(a8)]]]);
      const c1 = await cam();
      // 45° verdrehen: dreht (abzüglich der Schwelle)
      const a45 = 45 * Math.PI / 180;
      await setCam();
      const c2 = await cam();
      const steps = 15;
      await touch('touchStart', [[195 - r, 450], [195 + r, 450]]);
      for (let i = 1; i <= steps; i++) { const a = a45 * i / steps; await touch('touchMove', [[195 - r * Math.cos(a), 450 - r * Math.sin(a)], [195 + r * Math.cos(a), 450 + r * Math.sin(a)]]); }
      await touch('touchEnd', []);
      const c3 = await cam();
      check('Drehen erst ab 12°', Math.abs(deg(c1.yaw - c0.yaw)) < 0.5 && Math.abs(deg(c3.yaw - c2.yaw)) > 25, '8° Verdrehung → ' + deg(c1.yaw - c0.yaw).toFixed(1) + '°, 45° → ' + deg(c3.yaw - c2.yaw).toFixed(1) + '°');
    }

    // 5) Wischen und loslassen: Karte gleitet nach und bremst ab
    {
      await setCam();
      // schneller Wischer: 10 Bewegungen im Abstand von 16 ms (Zeitstempel der Ereignisse), dann loslassen
      const t0 = Date.now() / 1000;
      await touch('touchStart', [[195, 600]], t0);
      for (let i = 1; i <= 10; i++) await touch('touchMove', [[195, 600 - 22 * i]], t0 + 0.016 * i);
      await touch('touchEnd', [], t0 + 0.016 * 11);
      const track = await page.evaluate(async () => {
        const out = [], t0 = performance.now(), c = S3.cam;
        while (performance.now() - t0 < 2500) { out.push({ t: performance.now() - t0, x: c.x, z: c.z, inert: !!Input.inert }); await new Promise((r) => requestAnimationFrame(r)); }
        return out;
      });
      const moved = Math.hypot(track[track.length - 1].x - track[0].x, track[track.length - 1].z - track[0].z);
      const sp = []; for (let i = 1; i < track.length; i++) sp.push(Math.hypot(track[i].x - track[i - 1].x, track[i].z - track[i - 1].z));
      const first = sp.slice(0, 3).reduce((a, b) => a + b, 0), last = sp.slice(-3).reduce((a, b) => a + b, 0);
      const stopped = !track[track.length - 1].inert;
      check('Wischen: Schwung mit Abbremsen', moved > 50 && first > last * 3 && stopped, 'Nachlauf ' + moved.toFixed(0) + ' m, Tempo anfangs ' + first.toFixed(1) + ' → zuletzt ' + last.toFixed(2) + ' m/Frame, ' + (stopped ? 'steht' : 'läuft noch'));
      await settle();
    }

    // 6) Doppeltipp, Zwei-Finger-Tipp, Einhand-Zoom
    {
      await setCam();
      const c0 = await cam(), P = await pick(120, 300);
      const t1 = now();
      await tap(120, 300, t1); await tap(122, 302, t1 + 0.2);
      await settle();
      const c1 = await cam(), s = await screenOf(P);
      check('Doppeltipp zoomt zum Punkt hinein', c0.dist / c1.dist > 1.8 && Math.hypot(s.x - 120, s.y - 300) < 10, 'Zoom ' + (c0.dist / c1.dist).toFixed(2) + '×, Punkt ' + Math.hypot(s.x - 120, s.y - 300).toFixed(1) + ' px');
      await setCam();
      const c2 = await cam();
      const t2 = now();
      await touch('touchStart', [[150, 450], [240, 450]], t2); await touch('touchEnd', [], t2 + 0.1);
      await settle();
      const c3 = await cam();
      check('Zwei-Finger-Tipp zoomt heraus', c3.dist / c2.dist > 1.8, 'Zoom ' + (c3.dist / c2.dist).toFixed(2) + '× heraus');
      await setCam();
      const c4 = await cam();
      let t3 = now();
      await tap(195, 450, t3);
      await touch('touchStart', [[195, 450]], t3 + 0.2);
      for (let i = 1; i <= 10; i++) await touch('touchMove', [[195, 450 + 12 * i]], t3 + 0.2 + 0.016 * i);
      await touch('touchEnd', [], t3 + 0.4);
      await settle();
      const c5 = await cam();
      t3 = now() + 1;
      await tap(195, 450, t3);
      await touch('touchStart', [[195, 450]], t3 + 0.2);
      for (let i = 1; i <= 10; i++) await touch('touchMove', [[195, 450 - 12 * i]], t3 + 0.2 + 0.016 * i);
      await touch('touchEnd', [], t3 + 0.4);
      await settle();
      const c6 = await cam();
      check('Einhand-Zoom (Doppeltipp halten, ziehen)', c4.dist / c5.dist > 2 && c6.dist / c5.dist > 2, 'nach unten ' + (c4.dist / c5.dist).toFixed(2) + '× hinein, nach oben ' + (c6.dist / c5.dist).toFixed(2) + '× heraus');
    }

    // 7) Baumodus auf Touch: Lift per Tippen–Tippen, 1-Finger-Ziehen verschiebt die Karte, Griffe ziehen
    {
      await setCam({ x: 3200, z: 4420, dist: 1900, pitch: 1.1, yaw: 0 });
      await page.evaluate(() => UI.setTool({ kind: 'lift', type: 'sessel6' }));
      const A = await page.evaluate(() => { const s = S3.toScreen(3200, th(S3.G, 3200, 4750), 4750); return { x: s.x, y: s.y }; });
      const B = await page.evaluate(() => { const s = S3.toScreen(3200, th(S3.G, 3200, 4050), 4050); return { x: s.x, y: s.y }; });
      // Ziehen vor dem ersten Tipp: verschiebt die Karte, setzt keine Station
      const c0 = await cam();
      await gesture([[[200, 300], [200, 380]]]); await settle();
      const st0 = await page.evaluate(() => ({ a: !!UI.tool.a, c: { x: S3.cam.x, z: S3.cam.z } }));
      check('Lift-Werkzeug: Ziehen verschiebt die Karte', !st0.a && camShift(c0, st0.c) > 20, 'Station gesetzt: ' + (st0.a ? 'ja' : 'nein') + ', Karte ' + camShift(c0, st0.c).toFixed(0) + ' m');
      await setCam({ x: 3200, z: 4420, dist: 1900, pitch: 1.1, yaw: 0 });
      await page.evaluate(() => UI.setTool({ kind: 'lift', type: 'sessel6' }));
      // warten, bis die Hinweisleiste fertig eingeblendet ist und beide Punkte frei auf der Karte liegen
      for (let i = 0; i < 40 && !((await onMap(A.x, A.y)) && (await onMap(B.x, B.y))); i++) await page.waitForTimeout(150);
      await page.waitForTimeout(300);
      const t4 = now() + 1;
      await tap(A.x, A.y, t4); await tap(B.x, B.y, t4 + 0.6);
      const st = await page.evaluate(() => { const t = UI.tool; return { a: t.a && [Math.round(t.a.x), Math.round(t.a.z)], b: t.b && [Math.round(t.b.x), Math.round(t.b.z)], ok: !!(t.plan && t.plan.ok), err: t.plan && t.plan.err }; });
      check('Lift auf Touch: Talstation tippen, Bergstation tippen', !!(st.a && st.b && st.ok), 'Tal ' + JSON.stringify(st.a) + ', Berg ' + JSON.stringify(st.b) + (st.ok ? ', Plan ok' : ', ' + st.err));
      // 1 Finger ziehen abseits der Griffe: Karte verschiebt sich, Stationen bleiben
      const c1 = await cam();
      await gesture([[[60, 250], [60, 330]]]); await settle();
      const st2 = await page.evaluate(() => { const t = UI.tool; return { a: [Math.round(t.a.x), Math.round(t.a.z)], b: [Math.round(t.b.x), Math.round(t.b.z)], c: { x: S3.cam.x, z: S3.cam.z } }; });
      check('Baumodus: 1 Finger verschiebt die Karte', camShift(c1, st2.c) > 20 && JSON.stringify(st2.a) === JSON.stringify(st.a) && JSON.stringify(st2.b) === JSON.stringify(st.b), 'Karte ' + camShift(c1, st2.c).toFixed(0) + ' m, Stationen unverändert');
      // auf dem Griff der Bergstation starten: verschiebt die Station
      const Bs = await page.evaluate(() => { const t = UI.tool, s = S3.toScreen(t.b.x, th(S3.G, t.b.x, t.b.z), t.b.z); return { x: s.x, y: s.y }; });
      const c2 = await cam();
      await gesture([[[Bs.x + 12, Bs.y + 10], [Bs.x + 12, Bs.y + 70]]]);
      const st3 = await page.evaluate(() => { const t = UI.tool; return { b: [Math.round(t.b.x), Math.round(t.b.z)], c: { x: S3.cam.x, z: S3.cam.z } }; });
      check('Griff (Trefferfläche ≥ 44 px) zieht die Station', JSON.stringify(st3.b) !== JSON.stringify(st.b) && camShift(c2, st3.c) < 1, 'Bergstation ' + JSON.stringify(st.b) + ' → ' + JSON.stringify(st3.b) + ', Karte ' + camShift(c2, st3.c).toFixed(1) + ' m');
      // zwei Finger navigieren auch im Baumodus (oberhalb des Lift-Panels)
      const c3 = await cam();
      await gesture([[[150, 170], [100, 170]], [[240, 170], [290, 170]]]);
      const c4 = await cam();
      check('Baumodus: zwei Finger zoomen', c3.dist / c4.dist > 1.3, 'Zoom ' + (c3.dist / c4.dist).toFixed(2) + '×');
      await page.evaluate(() => UI.cancelTool());
    }
    // Bäume: ohne Pinsel verschiebt Ziehen die Karte, mit Pinsel wird gemalt
    {
      await setCam();
      await page.evaluate(() => UI.setTool({ kind: 'trees', mode: 'plant' }));
      const n0 = await page.evaluate(() => S3.G.treeCount), c0 = await cam();
      await gesture([[[195, 400], [195, 480]]]); await settle();
      const n1 = await page.evaluate(() => S3.G.treeCount), c1 = await cam();
      const brushBtn = await page.evaluate(() => [...document.querySelectorAll('#hint .hint-btns button')].some((b) => b.textContent.includes('🖌')));
      await page.evaluate(() => { UI.tool.brush = true; UI.hint(); });
      const c2 = await cam();
      await gesture([[[195, 400], [195, 480]]]); await settle();
      const n2 = await page.evaluate(() => S3.G.treeCount), c3 = await cam();
      check('Bäume: ohne Pinsel verschieben, mit Pinsel malen', n1 === n0 && camShift(c0, c1) > 20 && n2 > n1 && camShift(c2, c3) < 1 && brushBtn,
        'ohne Pinsel ' + (n1 - n0) + ' Bäume / ' + camShift(c0, c1).toFixed(0) + ' m, mit Pinsel ' + (n2 - n1) + ' Bäume / ' + camShift(c2, c3).toFixed(1) + ' m, Umschalter ' + (brushBtn ? 'da' : 'fehlt'));
      await page.evaluate(() => UI.cancelTool());
    }

    // 8) Kompass: Tipp = Norden, Langdruck = auch Standardneigung; 2D/3D-Knopf
    {
      await setCam({ ...view, yaw: 1.1, pitch: 1.2 });
      const cb = await page.evaluate(() => { const r = document.querySelector('#b-compass').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
      await tap(cb.x, cb.y); await settle();
      const c1 = await cam();
      await setCam({ ...view, yaw: 1.1, pitch: 1.2 });
      await touch('touchStart', [[cb.x, cb.y]]); await page.waitForTimeout(700); await touch('touchEnd', []); await settle();
      const c2 = await cam();
      check('Kompass: Tipp richtet nach Norden aus', Math.abs(c1.yaw) < 0.01 && Math.abs(c1.pitch - 1.2) < 0.01, 'Richtung ' + deg(c1.yaw).toFixed(1) + '°, Neigung bleibt ' + c1.pitch.toFixed(2));
      check('Kompass: Langdruck setzt auch die Neigung', Math.abs(c2.yaw) < 0.01 && Math.abs(c2.pitch - 0.62) < 0.01, 'Richtung ' + deg(c2.yaw).toFixed(1) + '°, Neigung ' + c2.pitch.toFixed(2));
      check('Kompass-Knopf ≥ 44 px', cb.w >= 44 && cb.h >= 44, cb.w + '×' + cb.h + ' px');
      const tb = await page.evaluate(() => { const r = document.querySelector('#b-tilt').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
      await tap(tb.x, tb.y); await settle();
      const p2d = (await cam()).pitch;
      await tap(tb.x, tb.y); await settle();
      const p3d = (await cam()).pitch;
      check('2D/3D-Umschalter', p2d > 1.4 && Math.abs(p3d - 0.62) < 0.01 && tb.w >= 44, 'Draufsicht ' + p2d.toFixed(2) + ', zurück ' + p3d.toFixed(2));
    }

    // 9) Hilfe und Tutorial beschreiben die neuen Gesten
    {
      const t = await page.evaluate(() => ({ help: HELP_HTML, tut: TUT_STEPS[0].text(S3.G) + ' ' + TUT_STEPS[2].text(S3.G) }));
      const ok = /parallel/.test(t.help) && /Doppeltipp/.test(t.help) && /Zwei-Finger-Tipp/.test(t.help) && /Pinsel/.test(t.help) && /parallel/.test(t.tut) && /Bergstation/.test(t.tut) && /Tippe/.test(t.tut);
      check('Hilfe und Tutorial beschreiben die Gesten', ok, ok ? 'ja' : 'Text fehlt');
    }
    check('Keine Konsolenfehler', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'keine');
  } catch (e) {
    check('Testlauf', false, e.message.split('\n')[0]);
  } finally {
    await browser.close();
    server.stop();
  }
  R.finish();
})();
