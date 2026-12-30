'use strict';
// Leistungsmessung für die Entwicklung: /?bench=1[&q=minimal|niedrig|mittel|hoch|ultra][&w=Aufwärm-Frames][&n=Mess-Frames]
// Baut deterministisch ein Testgebiet auf dem Fantasieberg (10 Lifte, 13 Pisten, rund 90 Gebäude),
// spult bis 11 Uhr vor, fährt drei feste Kameraansichten an und misst je Ansicht Draw-Calls und
// Dreiecke (Bild und Schattenpass getrennt), JS-Zeit und GPU-Zeit pro Frame und einen Screenshot.
// t=Spielminuten stellt nur das Licht auf eine Uhrzeit, s=1 zeigt das Gebiet im Sommer (Betrieb bleibt der Winter-Vormittag). ab=1 vergleicht alt und neu (ohne/mit Bergschatten) im selben Lauf. Alle Stufen messen und vergleichen: tools/bench-run.js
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
    refreshLiftsNear(G);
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
      // flacher Blick über Fels und Wald bis zum Panorama: hier rechnet der Gelände-Shader am meisten
      { name: 'Flach', cam: { x: 3200, z: 3000, dist: 2600, pitch: 0.22, yaw: 0.3 } },
    ];
  },
  frames: (n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }),
  instrument() {
    const R = S3.renderer, info = R.info, sm = R.shadowMap, st = this.st = { on: false };
    info.autoReset = false;
    const now = () => performance.now();
    const add = (k, v) => { if (st.on) st[k] = (st[k] || 0) + v; };
    // GPU-Zeit: die JS-Zeit von render() ist nur das Abschicken der Befehle. Was die Grafikkarte daran rechnet
    // (Shader, Füllrate), zeigt nur die Zeitabfrage – die Ergebnisse kommen einige Frames später (pollGpu).
    const gl = this.gl = R.getContext();
    const ext = this.gpuExt = (gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2')) || null;
    this.gpuPending = [];
    const origRender = R.render.bind(R);
    R.render = (scene, cam) => {
      info.reset(); st.fShadowCalls = 0; st.fShadowTris = 0;
      this.pollGpu();
      const q = ext && st.on && this.gpuPending.length < 200 ? gl.createQuery() : null;
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const t = now(); origRender(scene, cam); const d = now() - t;
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.gpuPending.push(q); }
      add('render', d);
      if (st.on) { st.renderT.push(d); st.stamps.push(t); }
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
  // fertige GPU-Zeitabfragen abholen (Millisekunden nach st.gpuT); nach einer Störung (GPU_DISJOINT) alle verwerfen
  pollGpu() {
    const gl = this.gl, ext = this.gpuExt, P = this.gpuPending;
    if (!ext || !P.length) return;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { for (const q of P) gl.deleteQuery(q); P.length = 0; return; }
    while (P.length && gl.getQueryParameter(P[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = P.shift();
      this.st.gpuT.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
  },
  // Belastungsmessung ohne Zeitabfrage (geht auf jedem Gerät, auch iPhone): n Bilder direkt hintereinander
  // zeichnen, dann einen Pixel zurücklesen – das wartet, bis die Grafikkarte fertig ist. Ergebnis: ms je Bild
  // (Abschicken + Grafikkarte, ohne Warten auf den Bildschirm); bester aus sechs Durchgängen.
  gpuSync(n = 20) {
    const R = S3.renderer, gl = this.gl, px = new Uint8Array(4), runs = [];
    const read = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    R.render(S3.scene, S3.camera); read();
    for (let k = 0; k < 6; k++) {
      const t = performance.now();
      for (let i = 0; i < n; i++) R.render(S3.scene, S3.camera);
      read();
      runs.push((performance.now() - t) / n);
    }
    return Math.min(...runs); // Störungen machen nur langsamer: der schnellste Durchgang ist der verlässlichste Wert
  },
  quant(a, p) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; },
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
    const arg = (k, d) => +((location.search.match(new RegExp('[?&]' + k + '=(\\d+)')) || [])[1] || d);
    // t=Spielminuten: nur das Licht auf diese Uhrzeit stellen (z. B. t=1150 für Nacht mit Fenstern und Leuchten);
    // Betrieb und Gäste bleiben auf 11 Uhr, damit die Last vergleichbar ist
    const tArg = arg('t', 0);
    if (tArg) S3.photoT = clamp(tArg, 0, 1440);
    // s=1: dasselbe Gebiet im Sommer zeichnen (mehr Fels und Wiese frei); die Simulation steht dafür still
    if (arg('s', 0)) { G.speed = 0; G.season = 'summer'; S3.onSeason(); for (const o of S3.objs.values()) o.sig = ''; S3.syncAll(); }
    // ab=1: alt und neu im selben Lauf vergleichen (Shader ohne/mit Bergschatten, abwechselnd alt, neu, alt, neu) –
    // auf demselben Gerät im selben Zustand, daher aussagekräftiger als Messungen zu verschiedenen Zeiten
    // ab=2: zusätzlich zwei Varianten für Objekte (Bäume, Gebäude, Pisten, Figuren): 'vert' liest die Schatten je
    // Eckpunkt statt je Bildpunkt, 'ohne' lässt sie dort weg (zeigt, was die Objekte überhaupt kosten)
    const abN = arg('ab', 0), order = abN >= 2 ? ['alt', 'neu', 'vert', 'ohne'] : ['alt', 'neu'];
    const passes = abN ? [...order, ...order] : [null];
    const res = [];
    for (const variant of passes) for (const v of this.views(G)) {
      if (variant) S3.setLegacy(variant);
      Object.assign(S3.cam, v.cam, { follow: null, y: th(G, v.cam.x, v.cam.z) });
      await this.frames(arg('w', 45));
      const st = this.st;
      for (const k of ['calls', 'tris', 'shadowCalls', 'shadowTris', 'sim', 'frame', 'render', 'ui']) st[k] = 0;
      st.renderT = []; st.stamps = []; st.gpuT = [];
      const N = arg('n', 90); st.on = true; const t1 = performance.now();
      await this.frames(N);
      st.on = false;
      const wall = (performance.now() - t1) / N, r = (k) => Math.round(st[k] / N);
      const ms = (k) => +(st[k] / N).toFixed(2);
      // ausstehende GPU-Zeitabfragen abholen (kommen einige Frames verzögert)
      for (let k = 0; k < 60 && this.gpuPending.length; k++) { await this.frames(1); this.pollGpu(); }
      const gaps = st.stamps.slice(1).map((t, i) => t - st.stamps[i]);
      const q2 = (a, p) => { const x = this.quant(a, p); return x === null ? null : +x.toFixed(2); };
      const row = {
        view: v.name, variant: variant || undefined, quality: S3.quality, canvas: S3.renderer.domElement.width + '×' + S3.renderer.domElement.height,
        calls: r('calls') - r('shadowCalls'), tris: r('tris') - r('shadowTris'), shadowCalls: r('shadowCalls'), shadowTris: r('shadowTris'),
        totalCalls: r('calls'), totalTris: r('tris'),
        ms: {
          sim: ms('sim'), scene: +((st.frame - st.render) / N).toFixed(2), render: ms('render'), renderP95: q2(st.renderT, 0.95), ui: ms('ui'),
          frame: +wall.toFixed(1), frameMed: q2(gaps, 0.5), frameP95: q2(gaps, 0.95),
          gpu: q2(st.gpuT, 0.5), gpuLo: q2(st.gpuT, 0.1), gpuP95: q2(st.gpuT, 0.95), gpuSync: +this.gpuSync().toFixed(2),
        },
        gpuSamples: st.gpuT.length,
        guests: G.skiers.length,
      };
      S3.clouds.forEach((c, i) => { c.position.x = clouds[i]; });
      S3.renderer.render(S3.scene, S3.camera);
      row.shot = S3.renderer.domElement.toDataURL('image/jpeg', 0.85);
      res.push(row);
      console.log('BENCH ' + JSON.stringify({ ...row, shot: undefined }));
    }
    const dbg = this.gl.getExtension('WEBGL_debug_renderer_info');
    const device = { gpu: dbg ? this.gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '', ua: navigator.userAgent, dpr: window.devicePixelRatio || 1, gpuTimer: !!this.gpuExt };
    window.BENCH = { done: true, version: GAME_VERSION, device, cutsDone: !S3.cutPending, time: tArg || Math.round(G.time), setupMs: setup, seed: this.SEED, lifts: G.lifts.length, paths: G.paths.length, buildings: G.buildings.length, trees: G.treeAlive.reduce((a, b) => a + b, 0), results: res };
    this.show(window.BENCH);
  },
  show(B) {
    const f = (n) => n.toLocaleString('de-DE');
    const g = (v) => (v === null || v === undefined ? '–' : v);
    // A/B-Lauf: je Ansicht und Variante der beste Wert beider Durchgänge, Abweichung gegenüber alt
    let ab = '';
    if (B.results[0].variant) {
      const vars = [...new Set(B.results.map((r) => r.variant))], views = [...new Set(B.results.map((r) => r.view))];
      const best = (view, va, k) => Math.min(...B.results.filter((r) => r.view === view && r.variant === va).map((r) => (r.ms[k] === null ? Infinity : r.ms[k])));
      const cells = (v, k) => vars.map((va) => { const a = best(v, 'alt', k), n = best(v, va, k); return '<td>' + (isFinite(n) ? n.toFixed(2) + (va !== 'alt' && isFinite(a) ? ' <small>(' + (n - a >= 0 ? '+' : '') + ((n - a) / a * 100).toFixed(0) + ' %)</small>' : '') : '–') + '</td>'; }).join('');
      const tab = (k, name) => '<table style="width:100%;border-collapse:collapse;margin-top:6px;text-align:right"><tr><th style="text-align:left">' + name + '</th>' + vars.map((va) => '<th>' + va + '</th>').join('') + '</tr>' + views.map((v) => '<tr><td style="text-align:left">' + v + '</td>' + cells(v, k) + '</tr>').join('') + '</table>';
      ab = tab('gpuSync', 'GPU sync ms') + (B.device.gpuTimer ? tab('gpuLo', 'GPU ms') : '') + tab('frame', 'Bild ms');
    }
    const rows = B.results.map((r) => '<tr><td>' + r.view + (r.variant ? ' (' + r.variant + ')' : '') + '</td><td>' + f(r.tris) + '</td><td>' + f(r.calls) + '</td><td>' + f(r.shadowTris) + '</td><td>' + f(r.shadowCalls) + '</td><td>' + r.ms.sim + '</td><td>' + r.ms.scene + '</td><td>' + r.ms.render + '</td><td>' + r.ms.ui + '</td><td>' + g(r.ms.gpu) + '</td><td>' + r.ms.gpuSync + '</td><td>' + g(r.ms.frameP95) + '</td><td>' + r.guests + '</td></tr>').join('');
    const el = document.createElement('div');
    el.id = 'bench';
    el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99;background:rgba(255,255,255,.95);border-radius:14px;padding:10px;font:12px/1.35 system-ui;max-height:60vh;overflow:auto;box-shadow:0 6px 24px rgba(0,0,0,.2)';
    el.innerHTML = '<button class="btn" id="bench-copy" style="float:right;margin:0 0 6px 8px">Ergebnis kopieren</button><b>Benchmark</b> · Grafik ' + B.results[0].quality + ' · ' + B.results[0].canvas + ' px · ' + B.lifts + ' Lifte, ' + B.paths + ' Pisten, ' + B.buildings + ' Gebäude, ' + f(B.trees) + ' Bäume · Aufbau ' + B.setupMs + ' ms' +
      '<table style="width:100%;border-collapse:collapse;margin-top:6px;text-align:right"><tr><th style="text-align:left">Ansicht</th><th>Dreiecke Bild</th><th>Calls Bild</th><th>Dreiecke Schatten</th><th>Calls Schatten</th><th>Sim ms</th><th>Szene ms</th><th>Render ms</th><th>UI ms</th><th>GPU ms</th><th>GPU sync ms</th><th>Bild p95 ms</th><th>Gäste</th></tr>' + rows + '</table>' + ab +
      '<div style="margin-top:4px;color:#555">GPU ms: Zeitabfrage der Grafikkarte (– = vom Browser nicht unterstützt) · GPU sync: Bild zeichnen und auf die Grafikkarte warten · ' + escapeHtml(B.device.gpu || 'Grafikkarte unbekannt') + '</div>' +
      '<div style="display:flex;gap:6px;margin-top:6px">' + B.results.filter((r) => r.variant !== 'alt').slice(-3).map((r) => '<img src="' + r.shot + '" style="height:120px;border-radius:8px" alt="' + r.view + '">').join('') + '</div>';
    document.body.appendChild(el);
    // Ergebnis ohne Bilder in die Zwischenablage (z. B. vom Handy auf den PC bringen, für tools/bench-run.js --compare)
    el.querySelector('#bench-copy').onclick = async (e) => {
      const b = e.currentTarget, txt = JSON.stringify({ ...B, results: B.results.map((r) => ({ ...r, shot: undefined })) });
      let ok = false;
      try { await navigator.clipboard.writeText(txt); ok = true; } catch (err) {
        const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) { /* egal */ }
        ta.remove();
      }
      b.textContent = ok ? 'Kopiert' : 'Kopieren nicht möglich';
    };
  },
};
