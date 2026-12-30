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

/* global LAB -- Helfer im Browser, siehe Abschnitt 9 */
const PATH_NAME = { wander: 'Wanderweg', piste: 'Piste' };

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
      // Karte zurückholen: Bei flüssiger Bildrate trägt der Schwung sie weit weg, die Station läge außerhalb des Bilds
      await page.evaluate((c) => { Input.stopMotion(); Object.assign(S3.cam, c, { follow: null }); S3.cam.y = th(S3.G, c.x, c.z); S3.syncCamera(); }, c1); await page.waitForTimeout(150);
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

    // 9) Fehler aus 2.53.0: hängende Finger, Sprünge im Steilgelände, vertauschte Baupunkte. Die Finger gehen hier direkt
    //    an die Handler – ein verlorenes pointerup oder 120 Gesten am Stück lassen sich über CDP nicht nachstellen
    {
      await page.evaluate(() => {
        let id = 100, T = 1e6;
        const L = window.LAB = {
          ev: (i, x, y, t, prim) => ({ pointerId: i, pointerType: 'touch', clientX: x, clientY: y, timeStamp: t, target: {}, isPrimary: prim !== false, preventDefault() {} }),
          T: (d) => (T += d || 900), id: () => ++id,
          at: (x, z) => { S3.syncCamera(); const s = S3.toScreen(x, th(S3.G, x, z), z); return [s.x, s.y]; },
          tap: (x, z) => { const [a, b] = L.at(x, z), i = L.id(), t = L.T(); Input.lastType = 'touch'; Input.tDown(L.ev(i, a, b, t)); Input.tUp(L.ev(i, a, b, t + 60)); },
          move: (from, to, n = 30) => { const i = L.id(), t = L.T(); Input.tDown(L.ev(i, from[0], from[1], t)); for (let k = 1; k <= n; k++) Input.tMove(L.ev(i, from[0] + (to[0] - from[0]) * k / n, from[1] + (to[1] - from[1]) * k / n, t + 16 * k)); Input.tUp(L.ev(i, to[0], to[1], t + 900)); },
          cam: () => { Input.stopMotion(); Object.assign(S3.cam, { x: 3200, z: 4300, dist: 1500, pitch: 1.2, yaw: 0, follow: null }); S3.cam.y = th(S3.G, 3200, 4300); S3.syncCamera(); },
          tool: (o) => { UI.cancelTool(); L.cam(); UI.setTool(o); },
          ctrl: () => (UI.tool.ctrl || []).map(([x, z]) => Math.round(x) + '/' + Math.round(z)).join(' '),
          near: (p, x, z, r = 25) => !!p && Math.hypot((p.x === undefined ? p[0] : p.x) - x, (p.z === undefined ? p[1] : p.z) - z) < r,
        };
        Input.inertiaOn = false;
      });
      // pointerup kommt nie an (iOS): der nächste einzelne Finger verschiebt nur; ebenso, wenn erst touchend aufräumt
      const lost = await page.evaluate(() => {
        LAB.cam(); let t = LAB.T(); const c0 = { ...S3.cam };
        Input.tDown(LAB.ev(1, 100, 300, t)); t = LAB.T(3000);
        Input.tDown(LAB.ev(2, 250, 500, t)); for (let i = 1; i <= 10; i++) Input.tMove(LAB.ev(2, 250 - i * 8, 500, t + 16 * i)); Input.tUp(LAB.ev(2, 170, 500, t + 900));
        const r = { rot: S3.cam.yaw - c0.yaw, zoom: S3.cam.dist / c0.dist, left: Input.T.pts.size };
        Input.tDown(LAB.ev(3, 100, 300, LAB.T()));
        Input.tSync({ type: 'touchend', touches: [] }); r.sync = Input.T.pts.size;
        return r;
      });
      check('Verlorener Finger: nächste Geste dreht und zoomt nicht', Math.abs(deg(lost.rot)) < 0.1 && lost.zoom > 0.9 && lost.zoom < 1.1 && !lost.left && !lost.sync, 'Drehung ' + deg(lost.rot).toFixed(1) + '°, Zoom ' + lost.zoom.toFixed(2) + '×, hängende Finger ' + (lost.left + lost.sync));
      // Steilgelände: kein Sprung der Kamera je 5 px Fingerweg (in 2.53.0 bis zum Dreifachen des Kameraabstands)
      const jump = await page.evaluate(() => {
        let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
        const pos = () => { S3.syncCamera(); const p = S3.camera.position; return [p.x, p.y, p.z]; }, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const out = { pan: 0, two: 0, idle: 0 };
        UI.cancelTool();
        for (let n = 0; n < 160; n++) {
          const c = S3.cam, d0 = 400 + rnd() * 3000;
          Input.stopMotion(); Object.assign(c, { x: WORLD * (0.1 + 0.8 * rnd()), z: WORLD * (0.1 + 0.8 * rnd()), dist: d0, pitch: 0.2 + rnd() * 0.9, yaw: rnd() * 6.28, follow: null }); c.y = th(S3.G, c.x, c.z);
          const t = LAB.T(5000), x0 = 80 + rnd() * 230, y0 = 150 + rnd() * 450, a = rnd() * 6.28, two = n % 2, dir = rnd() < 0.5 ? -1 : 1, i1 = LAB.id(), i2 = LAB.id();
          let prev = pos();
          Input.tDown(LAB.ev(i1, x0 - (two ? 60 : 0), y0, t)); if (two) Input.tDown(LAB.ev(i2, x0 + 60, y0, t + 5, false));
          for (let i = 1; i <= 20; i++) {
            if (two) { const w = dir * i * 0.05, dx = Math.cos(w) * 60, dy = Math.sin(w) * 60; Input.tMove(LAB.ev(i1, x0 - dx, y0 - dy, t + 16 * i)); Input.tMove(LAB.ev(i2, x0 + dx, y0 + dy, t + 16 * i)); }
            else Input.tMove(LAB.ev(i1, x0 + Math.cos(a) * 5 * i, y0 + Math.sin(a) * 5 * i, t + 16 * i));
            S3.updateCamera(); const q = pos(), k = two ? 'two' : 'pan'; out[k] = Math.max(out[k], D(q, prev) / d0); prev = q;
          }
          Input.tUp(LAB.ev(i1, 0, 0, t + 900)); if (two) Input.tUp(LAB.ev(i2, 0, 0, t + 900));
          const q0 = pos(); for (let i = 0; i < 40; i++) S3.updateCamera(); out.idle = Math.max(out.idle, D(pos(), q0) / d0);
        }
        return out;
      });
      check('Steilgelände: Karte springt bei keiner Geste', jump.pan < 0.5 && jump.two < 0.4 && jump.idle < 0.1, 'größter Schritt je 5 px: Schieben ' + jump.pan.toFixed(2) + ', Drehen ' + jump.two.toFixed(2) + ' × Abstand, Nachwandern ' + jump.idle.toFixed(2));
      // Punkte behalten die Reihenfolge, in der getippt wurde, auch bergauf und bergab gemischt; ↶ nimmt den letzten
      const P = [[3000, 4600], [3080, 4450], [3250, 4560], [3350, 4400]];
      for (const type of ['wander', 'piste']) {
        const r = await page.evaluate(([type, P]) => {
          LAB.tool({ kind: 'path', type, width: PATHS[type].width[0] }); for (const p of P) LAB.tap(...p);
          const ok = UI.tool.ctrl.length === P.length && P.every((p, i) => LAB.near(UI.tool.ctrl[i], p[0], p[1])), all = LAB.ctrl();
          UI.undoPoint(); return { ok, all, undo: UI.tool.ctrl.length === 3 && LAB.near(UI.tool.ctrl[2], P[2][0], P[2][1]) };
        }, [type, P]);
        check('Reihenfolge der Punkte bleibt (' + PATH_NAME[type] + ')', r.ok && r.undo, r.all + (r.undo ? '' : ', ↶ nahm den falschen Punkt'));
      }
      // Griff über die Höhe des anderen Endes hinweg ziehen: der andere Punkt bleibt stehen
      const drag = await page.evaluate(() => {
        LAB.tool({ kind: 'path', type: 'piste', width: 30 }); LAB.tap(3200, 4100); LAB.tap(3200, 4400);
        LAB.move(LAB.at(...UI.tool.ctrl[0]), LAB.at(3350, 4620));
        return { ok: LAB.near(UI.tool.ctrl[0], 3350, 4620) && LAB.near(UI.tool.ctrl[1], 3200, 4400, 5), all: LAB.ctrl() };
      });
      check('Griff ziehen: der andere Punkt bleibt stehen', drag.ok, drag.all);
      // Zoomen mit zwei Fingern neben einem Griff und ein wackliger Tipp verschieben keinen Punkt
      const calm = await page.evaluate(() => {
        LAB.tool({ kind: 'path', type: 'piste', width: 30 }); LAB.tap(3200, 4100); LAB.tap(3200, 4400);
        const v = LAB.ctrl(), [a, b] = LAB.at(3200, 4100), i = LAB.id(), j = LAB.id(); let t = LAB.T();
        Input.tDown(LAB.ev(i, a + 15, b, t)); Input.tMove(LAB.ev(i, a + 35, b + 4, t + 16)); Input.tDown(LAB.ev(j, a + 120, b + 60, t + 30, false));
        for (let k = 1; k <= 8; k++) { Input.tMove(LAB.ev(i, a + 35 - k * 3, b + 4, t + 30 + 16 * k)); Input.tMove(LAB.ev(j, a + 120 + k * 3, b + 60, t + 30 + 16 * k)); }
        Input.tUp(LAB.ev(i, 0, 0, t + 400)); Input.tUp(LAB.ev(j, 0, 0, t + 400));
        const zoom = LAB.ctrl() === v; LAB.cam();
        const [c, d] = LAB.at(3200, 4100), k = LAB.id(); t = LAB.T();
        Input.tDown(LAB.ev(k, c + 12, d + 12, t)); Input.tMove(LAB.ev(k, c + 18, d + 16, t + 30)); Input.tUp(LAB.ev(k, c + 18, d + 16, t + 80));
        return { zoom, tap: LAB.ctrl() === v, v, n: LAB.ctrl() };
      });
      check('Zoomen und Wackeln am Griff verschiebt nichts', calm.zoom && calm.tap, calm.v + ' → ' + calm.n);
      // Lift: weitere Tipps versetzen immer die zuletzt gesetzte Station
      const lift = await page.evaluate(() => {
        LAB.tool({ kind: 'lift', type: 'sessel4' }); const log = [];
        for (const p of [[3200, 4400], [3200, 4000], [3100, 4650], [3300, 4100]]) { LAB.tap(...p); const t = UI.tool; log.push([t.a, t.b].filter(Boolean).map((q) => Math.round(q.x) + '/' + Math.round(q.z)).join(' ')); }
        const t = UI.tool, ok = LAB.near(t.a, 3200, 4400) && LAB.near(t.b, 3300, 4100); UI.cancelTool();
        return { ok, log };
      });
      check('Lift: weitere Tipps lassen die erste Station stehen', lift.ok, lift.log.join(' | '));
      // Zip-Line (2.58.0): Start und Landung tippen, weiterer Tipp versetzt die Landung, Griff ziehen, bauen
      const zip = await page.evaluate(() => {
        // Das freie Spiel hat jedes Mal anderes Gelände, und das Seil hängt durch (braucht eine Mulde): Strecke auf der
        // ganzen Karte suchen (ohne Wege muss die Landung im Tal liegen) und die Kamera darauf richten
        const G = S3.G; let A = null, B = null;
        const ok = (ax, az, bx, bz) => planZip(G, { x: ax, z: az }, { x: bx, z: bz }).ok;
        for (let ax = 600; ax <= WORLD - 600 && !B; ax += 150) for (let az = 600; az <= WORLD - 600 && !B; az += 150) {
          for (const len of [500, 800, 1100, 1400]) for (let a = 0; a < 360 && !B; a += 15) {
            const bx = Math.round(ax + Math.cos(a * Math.PI / 180) * len), bz = Math.round(az + Math.sin(a * Math.PI / 180) * len);
            if (ok(ax, az, bx, bz)) { A = [ax, az]; B = [bx, bz]; }
          }
        }
        if (!A) return { found: false };
        LAB.tool({ kind: 'zip', type: 'zipline' }); // setzt die Kamera zurück, darum danach auf die Strecke richten
        { Input.stopMotion(); Object.assign(S3.cam, { x: (A[0] + B[0]) / 2, z: (A[1] + B[1]) / 2, dist: Math.max(1500, Math.hypot(B[0] - A[0], B[1] - A[1]) * 2.8), pitch: 1.2, yaw: 0, follow: null }); S3.cam.y = th(G, S3.cam.x, S3.cam.z); S3.syncCamera(); }
        LAB.tap(...A); LAB.tap(...B);
        const off = Math.round(S3.cam.dist / 25); // gut 30 Pixel neben die Landung, außerhalb ihres Griffs
        const ok1 = !!(UI.tool.plan && UI.tool.plan.ok), err = UI.tool.plan && UI.tool.plan.err;
        LAB.tap(B[0] + off, B[1]);
        const keep = LAB.near(UI.tool.a, A[0], A[1]) && LAB.near(UI.tool.b, B[0] + off, B[1]);
        LAB.move(LAB.at(B[0] + off, B[1]), LAB.at(B[0], B[1]));
        const moved = LAB.near(UI.tool.a, A[0], A[1]) && LAB.near(UI.tool.b, B[0], B[1], 30);
        const n0 = G.buildings.length;
        if (UI.tool.plan && UI.tool.plan.ok) UI.confirm();
        const z = G.buildings.find((b) => b.type === 'zipline');
        return { found: true, ok1, err, keep, moved, built: !!z && isFinite(z.ex) && G.buildings.length === n0 + 1, tool: !!UI.tool };
      });
      check('Zip-Line: Start und Landung tippen, versetzen und bauen', zip.found && zip.ok1 && zip.keep && zip.moved && zip.built && !zip.tool,
        !zip.found ? 'keine gültige Strecke gefunden' : 'Plan ' + (zip.ok1 ? 'ok' : zip.err) + ', Start bleibt ' + zip.keep + ', Griff ' + zip.moved + ', gebaut ' + zip.built);
    }

    // 10) Hilfe und Tutorial beschreiben die neuen Gesten
    {
      const t = await page.evaluate(() => ({ help: HELP_HTML, tut: TUT_STEPS[0].text(S3.G) + ' ' + TUT_STEPS[2].text(S3.G) }));
      const ok = /parallel/.test(t.help) && /Doppeltipp/.test(t.help) && /Zwei-Finger-Tipp/.test(t.help) && /Pinsel/.test(t.help) && /parallel/.test(t.tut) && /Bergstation/.test(t.tut) && /Tippe/.test(t.tut);
      check('Hilfe und Tutorial beschreiben die Gesten', ok, ok ? 'ja' : 'Text fehlt');
    }
    // 11) Starthilfe im freien Bauen: Lift, Piste, fertig; Tipp bei bergauf gezeichneter erster Piste
    {
      const r = await page.evaluate(() => {
        const G = S3.G, box = document.querySelector('#tut'), lifts = G.lifts, paths = G.paths, o = {};
        try {
          G.lifts = []; G.paths = [];
          Tutorial.start(G, true); o.s1 = !box.hidden && /1\/3/.test(box.textContent) && /Lift/.test(box.textContent);
          UI.setTool({ kind: 'path', type: 'piste', width: 30, ctrl: [[0, 0], [100, 0]], snaps: [], added: [] });
          UI.tool.plan = { ok: false, err: 'Zwischendurch geht es bergauf.', uphill: true }; UI.hint();
          o.tip = /oben am Berg/.test(document.querySelector('#hint').textContent);
          UI.cancelTool();
          G.lifts = [{ feeder: false }]; Tutorial.check(G); o.s2 = /2\/3/.test(box.textContent) && /Piste/.test(box.textContent);
          G.paths = [{ type: 'piste' }]; Tutorial.check(G); o.s3 = /3\/3/.test(box.textContent);
          box.querySelector('.btn.primary').click(); o.end = box.hidden && G.tutorial === -1;
        } finally { G.lifts = lifts; G.paths = paths; G.tutorial = -1; box.hidden = true; }
        return o;
      });
      check('Starthilfe im freien Bauen', r.s1 && r.tip && r.s2 && r.s3 && r.end, JSON.stringify(r));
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
