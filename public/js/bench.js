'use strict';
// Leistungsmessung für die Entwicklung: /?bench=1[&q=mittel|hoch|niedrig|ultra][&w=Aufwärm-Frames][&n=Mess-Frames]
// Baut deterministisch ein Testgebiet auf dem Fantasieberg (10 Lifte, 13 Pisten, rund 90 Gebäude),
// spult bis 11 Uhr vor, fährt drei feste Kameraansichten an und misst je Ansicht Draw-Calls und
// Dreiecke (Bild und Schattenpass getrennt), JS-Zeit pro Frame und einen Screenshot.
// Ergebnis: Tabelle im Bild, console.log und window.BENCH (für automatische Messungen).

const Bench = {
  on: typeof location !== 'undefined' && /[?&]bench=1/.test(location.search),
  SEED: 20261208,

  // ---------- Testgebiet (ohne DOM, auch headless nutzbar) ----------
  layout(G) {
    const out = { lifts: [], paths: [], buildings: [] };
    // Talstationen: im Talboden, nebeneinander; Lifte führen bergauf (Richtung mit größtem Höhengewinn)
    const tryLift = (type, a, lens, angs) => {
      let best = null;
      for (const L of lens) for (const ang of angs) {
        const b = { x: a.x + Math.cos(ang) * L, z: a.z + Math.sin(ang) * L };
        const p = planLift(G, type, a, b);
        if (p.ok && Math.hypot(p.a.x - a.x, p.a.z - a.z) < 1 && (!best || p.rise > best.rise)) best = p;
      }
      if (!best) return null;
      const l = buildLift(G, best); out.lifts.push(l); return l;
    };
    const up = []; for (let k = -5; k <= 5; k++) up.push(-Math.PI / 2 + k * 0.12);
    const valley = [];
    for (let x = 900; x <= 5500; x += 40) for (let z = 4900; z <= 5600; z += 40) if (inValley(G, x, z) && !inLake(x, z, 40) && !inVillage(x, z)) valley.push({ x, z });
    const types = ['gondel', 'sessel6', 'gondel', 'sessel6', 'sessel6', 'gondel', 'sessel6'];
    const used = [];
    for (const type of types) {
      let done = false;
      for (const a of valley) {
        if (used.some((u) => Math.abs(u.x - a.x) < 380)) continue;
        if (tryLift(type, a, [1900, 1600, 1300], up)) { used.push(a); done = true; break; }
      }
      if (!done) break;
    }
    // drei Sessellifte weiter oben, Talstation neben der Bergstation eines Tallifts
    const base = out.lifts.slice();
    for (const lo of base) {
      if (out.lifts.length >= 10) break;
      for (const [dx, dz] of [[60, -40], [-60, -40], [80, 0], [-80, 0], [0, -70]]) {
        if (tryLift('sessel6', { x: lo.b.x + dx, z: lo.b.z + dz }, [1500, 1200, 900], up)) break;
      }
    }
    // Pisten: von der Bergstation zur eigenen Talstation, mit Schwung; dann drei lange Talabfahrten
    const docks = () => liftDocks(G);
    const dock = (l, top) => docks().find((d) => d.lift === l && d.top === top);
    const piste = (A, B, width) => {
      for (const bend of [220, -220, 340, -340, 120, -120, 0]) {
        const ctrl = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6, s = Math.sin(t * Math.PI) * bend, dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1;
          ctrl.push([A.x + dx * t - dz / L * s, A.z + dz * t + dx / L * s]);
        }
        const p = planPath(G, 'piste', ctrl, width);
        if (p.ok) { const q = buildPath(G, p); out.paths.push(q); return q; }
      }
      return null;
    };
    for (const l of out.lifts) piste(dock(l, true), dock(l, false), 40);
    for (const l of out.lifts.slice(7)) {
      if (out.paths.length >= 13) break;
      const lower = base.slice().sort((p, q) => Math.hypot(p.a.x - l.b.x, p.a.z - l.b.z) - Math.hypot(q.a.x - l.b.x, q.a.z - l.b.z));
      for (const t of lower) if (piste(dock(l, true), dock(t, false), 36)) break;
    }
    for (const l of base) {
      if (out.paths.length >= 13) break;
      const other = base.find((o) => o !== l && Math.abs(o.a.x - l.a.x) < 900 && !out.paths.some((p) => p.ctrl && Math.hypot(p.ctrl[0][0] - dock(l, true).x, p.ctrl[0][1] - dock(l, true).z) < 5 && Math.hypot(p.ctrl[p.ctrl.length - 1][0] - dock(o, false).x, p.ctrl[p.ctrl.length - 1][1] - dock(o, false).z) < 5));
      if (other) piste(dock(l, true), dock(other, false), 34);
    }
    // Gebäude: Gastro an den Bergstationen, Service im Tal, Kanonen und Flutlicht entlang der Pisten
    const place = (type, x, z, rot = 0) => {
      for (const [ox, oz] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [45, 45], [-45, 45], [45, -45], [-45, -45], [70, 0], [-70, 0]]) {
        const p = planBuilding(G, type, x + ox, z + oz, rot);
        if (p.ok) { const b = placeBuilding(G, p); out.buildings.push(b); return b; }
      }
      return null;
    };
    const gastro = ['restaurant', 'huette', 'schirmbar', 'kiosk'];
    out.lifts.forEach((l, i) => { place(gastro[i % 4], l.b.x + 55, l.b.z + 25, l.g.ang); place('huette', l.b.x - 60, l.b.z + 40, l.g.ang); });
    base.forEach((l, i) => {
      for (const t of ['parkplatz', 'verleih', 'skischule', 'hotel', 'restaurant', 'rettung']) if (i < 4 || t === 'parkplatz' || t === 'hotel') place(t, l.a.x + (i % 2 ? 90 : -90), l.a.z + 60, 0);
    });
    for (const p of out.paths) {
      for (let k = 6; k < p.pts.length - 6; k += 9) {
        if (out.buildings.length >= 92) break;
        const q = p.pts[k], r = p.pts[k + 1], dx = r.x - q.x, dz = r.z - q.z, L = Math.hypot(dx, dz) || 1;
        place(k % 2 ? 'kanone' : 'flutlicht', q.x - dz / L * (p.width / 2 + 4), q.z + dx / L * (p.width / 2 + 4));
      }
    }
    return out;
  },
  // Testgebiet samt Betrieb bis 11 Uhr (deterministisch: Zufall vorher neu gesät)
  buildGame() {
    Math.random = mulberry32(this.SEED);
    setWorld(null);
    const G = newGame('sandbox', 20261207);
    this.layout(G);
    for (const id of ['bus', 'road']) startVillageProject(G, id);
    G.village.houses = 35; // so viele Tagesgäste, dass um 11 Uhr gut 300 Gäste-Agenten am Berg sind
    buildNav(G); updatePathStatus(G); computePlan(G);
    G.speed = 1; G.tutorial = -1;
    while (G.time < 660) simStep(G, 0.2);
    return G;
  },

  // ---------- Messung im Browser ----------
  views(G) {
    const l = G.lifts[1] || G.lifts[0], yaw = Math.atan2(l.b.x - l.a.x, -(l.b.z - l.a.z));
    return [
      { name: 'Start', cam: { x: 3200, z: 4650, dist: S3.W < 600 ? 1500 : 1300, pitch: 0.5, yaw: 0 } },
      { name: 'Talstation', cam: { x: l.a.x, z: l.a.z, dist: 230, pitch: 0.38, yaw: yaw + 0.5 } },
      { name: 'Übersicht', cam: { x: 3200, z: 3600, dist: 4200, pitch: 0.95, yaw: 0 } },
    ];
  },
  frames: (n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }),
  instrument() {
    const R = S3.renderer, info = R.info, sm = R.shadowMap, st = this.st = { on: false };
    info.autoReset = false;
    const now = () => performance.now();
    const add = (k, v) => { if (st.on) st[k] = (st[k] || 0) + v; };
    const origRender = R.render.bind(R);
    R.render = (scene, cam) => {
      info.reset(); st.fShadowCalls = 0; st.fShadowTris = 0;
      const t = now(); origRender(scene, cam); add('render', now() - t);
      add('calls', info.render.calls); add('tris', info.render.triangles);
      add('shadowCalls', st.fShadowCalls); add('shadowTris', st.fShadowTris);
    };
    const origShadow = sm.render.bind(sm);
    sm.render = (...a) => { const c = info.render.calls, t = info.render.triangles; origShadow(...a); st.fShadowCalls += info.render.calls - c; st.fShadowTris += info.render.triangles - t; };
    const wrap = (obj, name, key) => { const f = obj[name].bind(obj); obj[name] = (...a) => { const t = now(); const r = f(...a); add(key, now() - t); return r; }; };
    const simOrig = window.simStep;
    window.simStep = (G, dt) => { const t = now(); simOrig(G, dt); add('sim', now() - t); };
    wrap(S3, 'frame', 'frame');
    wrap(UI, 'updateHud', 'ui'); wrap(UI, 'updateLabels', 'ui');
  },
  async run() {
    // Wolken unabhängig vom übrigen Zufall setzen (neue three.js-Objekte verbrauchen Zufallszahlen für ihre UUID)
    // und fürs Bild jeweils auf diesen Anfang zurück (sie ziehen mit der echten Zeit)
    const cr = mulberry32(this.SEED + 1);
    for (const c of S3.clouds) { c.position.set(cr() * WORLD * 1.4 - WORLD * 0.2, 3400 + cr() * 700, cr() * WORLD * 1.2 - WORLD * 0.3); const sc = 900 + cr() * 900; c.scale.set(sc, sc * 0.45, 1); }
    const clouds = S3.clouds.map((c) => c.position.x);
    const q = (location.search.match(/[?&]q=(\w+)/) || [])[1];
    S3.autoQ = false;
    if (q && QUAL[q]) S3.setQuality(q, false, true);
    Game.loading(true, 'Benchmark: Testgebiet wird aufgebaut …');
    await this.frames(2);
    const t0 = performance.now();
    const G = this.buildGame();
    Game.use(G); G.speed = 1;
    $('#tut').hidden = true;
    Game.loading(false);
    const setup = Math.round(performance.now() - t0);
    this.instrument();
    const res = [];
    for (const v of this.views(G)) {
      Object.assign(S3.cam, v.cam, { follow: null, y: th(G, v.cam.x, v.cam.z) });
      const arg = (k, d) => +((location.search.match(new RegExp('[?&]' + k + '=(\\d+)')) || [])[1] || d);
      await this.frames(arg('w', 45));
      const st = this.st;
      for (const k of ['calls', 'tris', 'shadowCalls', 'shadowTris', 'sim', 'frame', 'render', 'ui']) st[k] = 0;
      const N = arg('n', 90); st.on = true; const t1 = performance.now();
      await this.frames(N);
      st.on = false;
      const wall = (performance.now() - t1) / N, r = (k) => Math.round(st[k] / N);
      const ms = (k) => +(st[k] / N).toFixed(2);
      const row = {
        view: v.name, quality: S3.quality, canvas: S3.renderer.domElement.width + '×' + S3.renderer.domElement.height,
        calls: r('calls') - r('shadowCalls'), tris: r('tris') - r('shadowTris'), shadowCalls: r('shadowCalls'), shadowTris: r('shadowTris'),
        totalCalls: r('calls'), totalTris: r('tris'),
        ms: { sim: ms('sim'), scene: +((st.frame - st.render) / N).toFixed(2), render: ms('render'), ui: ms('ui'), frame: +wall.toFixed(1) },
        guests: G.skiers.length,
      };
      S3.clouds.forEach((c, i) => { c.position.x = clouds[i]; });
      S3.renderer.render(S3.scene, S3.camera);
      row.shot = S3.renderer.domElement.toDataURL('image/jpeg', 0.85);
      res.push(row);
      console.log('BENCH ' + JSON.stringify({ ...row, shot: undefined }));
    }
    window.BENCH = { done: true, setupMs: setup, seed: this.SEED, lifts: G.lifts.length, paths: G.paths.length, buildings: G.buildings.length, trees: G.treeAlive.reduce((a, b) => a + b, 0), results: res };
    this.show(window.BENCH);
  },
  show(B) {
    const f = (n) => n.toLocaleString('de-DE');
    const rows = B.results.map((r) => '<tr><td>' + r.view + '</td><td>' + f(r.tris) + '</td><td>' + f(r.calls) + '</td><td>' + f(r.shadowTris) + '</td><td>' + f(r.shadowCalls) + '</td><td>' + r.ms.sim + '</td><td>' + r.ms.scene + '</td><td>' + r.ms.render + '</td><td>' + r.ms.ui + '</td><td>' + r.guests + '</td></tr>').join('');
    const el = document.createElement('div');
    el.id = 'bench';
    el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99;background:rgba(255,255,255,.95);border-radius:14px;padding:10px;font:12px/1.35 system-ui;max-height:60vh;overflow:auto;box-shadow:0 6px 24px rgba(0,0,0,.2)';
    el.innerHTML = '<b>Benchmark</b> · Grafik ' + B.results[0].quality + ' · ' + B.results[0].canvas + ' px · ' + B.lifts + ' Lifte, ' + B.paths + ' Pisten, ' + B.buildings + ' Gebäude, ' + f(B.trees) + ' Bäume · Aufbau ' + B.setupMs + ' ms' +
      '<table style="width:100%;border-collapse:collapse;margin-top:6px;text-align:right"><tr><th style="text-align:left">Ansicht</th><th>Dreiecke Bild</th><th>Calls Bild</th><th>Dreiecke Schatten</th><th>Calls Schatten</th><th>Sim ms</th><th>Szene ms</th><th>Render ms</th><th>UI ms</th><th>Gäste</th></tr>' + rows + '</table>' +
      '<div style="display:flex;gap:6px;margin-top:6px">' + B.results.map((r) => '<img src="' + r.shot + '" style="height:120px;border-radius:8px" alt="' + r.view + '">').join('') + '</div>';
    document.body.appendChild(el);
  },
};
