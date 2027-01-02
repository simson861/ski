'use strict';
// Skidoo (Winter) und Quad (Sommer) frei durch die Landschaft fahren. Die Fahrzeuge stehen an jeder Pistenraupen-Garage, im Modus
// „Landschaft prüfen“ in jedem Ort; ein Tipp darauf und man sitzt drauf. Spielart von Ride (ride.js) mit Ride.r.kfz = Art: Leiste,
// Tasten, Knöpfe und Neigen kommen von dort, Physik, Modelle, Kamera und Ton von hier. Läuft in echten Sekunden ohne Zeitraffer, neben
// der Simulation; nichts davon wird gespeichert. Modelle: fahrzeuge.js. Richtung h wie bei Ride: vorn = (cos h, sin h), rechts = (−sin h, cos h)

const FAHR = {
  s: 1.1, g: 9.81,                 // Maßstab wie die Figuren (MAN)
  sturz: 20,                       // erst ab diesem Tempo gegen ein Hindernis (m/s) stürzt man
  sicht: 700, tipp: 30,            // abgestellte Fahrzeuge: sichtbar bis (m), Tippfläche (Bildpunkte)
  // P Leistung je kg (W), luft Luftwiderstand, L Radstand, ein größter Lenkeinschlag, einV Tempo, bei dem er sich halbiert, zieh Anzug in der Ebene höchstens (g), gier wie schnell
  // es dreht, hs Schwerpunkthöhe zu halber Spur (kippt ab Seitenkraft 1/hs g), mbr Motorbremse, unter Untersteuern unter Gas, rueck Rückwärtstempo
  skidoo: { name: 'Skidoo', icon: '🛷', P: 84, luft: 0.0028, zieh: 0.5, L: 1.75, ein: 0.5, einV: 7, gier: 5, hs: 0.72, mbr: 1.5, unter: 0.3, rueck: 3.5, wank: 0.12, breit: 0.62, lang: [1.35, -1.35], stoss: [1.15, 0, -1.15], dreh: [1500, 7800, 1.5] },
  quad: { name: 'Quad', icon: '🏍️', P: 42, luft: 0.003, zieh: 0.5, L: 1.39, ein: 0.56, einV: 7.5, gier: 7, hs: 0.95, mbr: 1.1, unter: 0.06, rueck: 5.5, wank: 0.17, breit: 0.64, lang: [0.85, -0.85], stoss: [0.63, -0.63], dreh: [1400, 7600, 0.5] },
  // Untergründe je Art: zug Antrieb, brems Bremse, quer Seitenhalt hinten, vorn Seitenhalt vorn (alle × Gewichtskraft), roll Rollwiderstand, luft Zusatz mal v²;
  // staub Farbe der Fahne, spur Abdruck im Boden, laut Rollgeräusch
  grund: {
    quad: {
      asphalt: { zug: 0.8, brems: 0.8, quer: 0.86, vorn: 0.8, roll: 0.02, luft: 0, laut: 0.35 }, weg: { zug: 0.58, brems: 0.55, quer: 0.6, vorn: 0.66, roll: 0.032, luft: 0.0002, staub: [0.62, 0.55, 0.44], spur: 0.5, laut: 1 },
      wiese: { zug: 0.64, brems: 0.5, quer: 0.62, vorn: 0.65, roll: 0.055, luft: 0.0008, spur: 1, laut: 0.55 }, wald: { zug: 0.62, brems: 0.46, quer: 0.58, vorn: 0.6, roll: 0.08, luft: 0.002, spur: 0.8, laut: 0.8 },
      bach: { zug: 0.42, brems: 0.5, quer: 0.45, vorn: 0.45, roll: 0.2, luft: 0.02, wasser: 1, laut: 1 },
    },
    skidoo: {
      piste: { zug: 0.72, brems: 0.5, quer: 0.72, vorn: 0.72, roll: 0.042, luft: 0, staub: [0.97, 0.98, 1], spur: 1, laut: 0.7 }, tief: { zug: 0.68, brems: 0.6, quer: 0.62, vorn: 0.6, roll: 0.1, luft: 0.0022, staub: [0.97, 0.98, 1], spur: 1, tief: 1, laut: 0.4 },
      weg: { zug: 0.68, brems: 0.5, quer: 0.66, vorn: 0.66, roll: 0.05, luft: 0, staub: [0.95, 0.96, 1], spur: 1, laut: 0.8 }, strasse: { zug: 0.66, brems: 0.45, quer: 0.58, vorn: 0.54, roll: 0.085, luft: 0.0006, staub: [0.9, 0.92, 0.96], spur: 0.4, laut: 1.2 },
      eis: { zug: 0.24, brems: 0.16, quer: 0.15, vorn: 0.2, roll: 0.02, luft: 0, spur: 0.3, laut: 0.9 }, aper: { zug: 0.5, brems: 0.6, quer: 0.55, vorn: 0.4, roll: 0.18, luft: 0.002, laut: 1.3 }, bach: { zug: 0.35, brems: 0.5, quer: 0.45, vorn: 0.4, roll: 0.26, luft: 0.02, wasser: 1, laut: 1 },
    },
  },
  fest: { bank: 0.5, weiser: 0.15, bus: 0.1, kreuz: 0.3, bildstock: 0.5, brocken: 0.9, stein: 0.4, laterne: 0.15, tisch: 0.7, post: 0.3, hochsitz: 1, brunnen: 1, tafel: 0.4, findling: 0.5, kugelbaum: 0.15, baum: 0.2, schirm: 0.1, ortstafel: 0.1 }, // kleine Dinge mit Halbmesser
  fliegt: new Set(['ride', 'inside', 'gone', 'air', 'rodel', 'queue']), // Gäste in diesem Zustand stehen nicht im Weg
};

const Fahrt = {
  parkt: new Map(), wo: new Map(), M: {}, mats: null, k: null, schau: null, // gezeichnete Abgestellte; verlassene Fahrzeuge (Platz → Lage); Modelle; Werkstoffe; Aufbau der laufenden Fahrt
  art(G) { return G.season === 'summer' ? 'quad' : 'skidoo'; },
  get innen() { return Store.get('pistengaudi-fahrt-innen') !== '0'; },
  set innen(v) { Store.set('pistengaudi-fahrt-innen', v ? '1' : '0'); },
  laeuft() { return Ride.active && !!Ride.r && !!Ride.r.kfz; },

  // ---------- Stellplätze ----------
  // [{ key, x, y, z, h, name }]: je fertige Pistenraupen-Garage einer, beim Landschaft-Prüfen je Ort einer
  plaetze(G) { const L = this.stellen(G); return Wagen.liste.length ? L.concat(Wagen.liste) : L; }, // dazu alle Autos, die man bewegt hat (wagen.js)
  kfz(p, G) { return p.kfz || this.art(G); },
  stellen(G) {
    if (!G || Game.demo || Bench.on) return [];
    const sig = G.buildings.length + '|' + G.buildings.reduce((s, b) => s + (b.type === 'pistenraupe' ? b.id * 7 + b.x + b.z + (b.build ? 0.5 : 0) + (b.rot || 0) : 0), 0) + '|' + (Game.viewing && Game.viewing.land ? 1 : 0) + G.season;
    if (this.pG === G && this.pS === sig) return this.pL;
    if (this.pG !== G || (this.pS && this.pS.slice(-6) !== sig.slice(-6))) { this.wo.clear(); Wagen.leeren(); } // anderes Spiel oder andere Jahreszeit: alle wieder am Platz
    const L = []; this.pG = G; this.pS = sig; this.pL = L;
    for (const b of G.buildings) {
      if (b.type !== 'pistenraupe' || b.build) continue;
      const s = BUILDINGS.pistenraupe.ms || 1, c = Math.cos(b.rot), n = Math.sin(b.rot), lx = -4.5 * s, lz = 5.9 * s;
      L.push({ key: 'b' + b.id, x: b.x + lx * c - lz * n, z: b.z + lx * n + lz * c, y: b.y + 0.03, h: b.rot + Math.PI / 2, name: b.name || bName(b) });
      if (G.season === 'winter') L.push({ key: 'b' + b.id + 'r', kfz: 'raupe', x: b.x + (3 * c - 8.4 * n) * s, z: b.z + (3 * n + 8.4 * c) * s, y: b.y + 0.03, h: b.rot + Math.PI / 2, name: b.name || bName(b) });
    }
    if (Game.viewing && Game.viewing.land) {
      const P = CURMAP ? (CURMAP.places || []).filter((p) => p.name) : [{ ...VILLAGE, name: 'Dorf' }];
      for (const p of P) { const q = this.frei(G, p.x, p.z, 160); if (q) L.push({ key: 'o' + Math.round(p.x) + '_' + Math.round(p.z), ...q, name: p.name }); const w = q && G.season === 'winter' && this.frei(G, q.x, q.z, 120, 4, q); if (w) L.push({ key: 'o' + Math.round(p.x) + '_' + Math.round(p.z) + 'r', kfz: 'raupe', ...w, name: p.name }); }
    }
    return L;
  },
  // nächste freie, ebene Stelle um (x, z), gern neben einer Straße: { x, y, z, h } oder null
  // m: Abstand zu Hindernissen, weg: Stelle, die frei bleiben muss
  frei(G, x0, z0, weit = 120, m = 2, weg = null) {
    const obs = obstacles(G, null, { x: x0, z: z0, r: weit + 30 }).filter((o) => Math.hypot(o.x - x0, o.z - z0) < weit + 40); let best = null;
    for (let r = 0; r <= weit; r += 4) {
      const n = r ? Math.ceil(r * 1.4) : 1;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
        if (x < 260 || z < 260 || x > WORLD - 260 || z > WORLD - 260 || tslope(G, x, z) > 0.3 || inLake(x, z, 3) || treesNear(G, x, z, m + 1).length || obs.some((o) => pointInRect(o, x, z, m)) || (weg && Math.hypot(weg.x - x, weg.z - z) < 8)) continue;
        const M = CURMAP; let w = r + tslope(G, x, z) * 60, h = 0;
        if (M && M.segGrid) { if (Maps.onRoad(M, x, z, 1)) continue; if (!Maps.onRoad(M, x, z, 5)) w += 40; }
        if (best && best.w <= w) continue;
        if (M && M.gruen && this.dicht(x, z)) continue;
        const [gx, gz] = tgrad(G, x, z); h = M && M.segGrid && Maps.roadSeg ? this.entlang(M, x, z) : Math.atan2(gx, -gz); best = { x, z, h, y: this.hoch(x, z), w };
      }
      if (best && best.w < r) break;
    }
    if (best) best.h = this.vorn(best.x, best.z, best.h);
    return best;
  },
  // in welche Richtung ist am meisten Platz? Freie Strecke bis 45 m, im Zweifel entlang der Straße (h0)
  vorn(x, z, h0) {
    const alt = this.um; this.um = null; const U = this.sammeln(x, z); this.um = alt; let best = h0, w = -1;
    for (let i = 0; i < 32; i++) {
      const h = h0 + i / 32 * Math.PI * 2, c = Math.cos(h), n = Math.sin(h); let d = 2;
      for (; d < 45; d += 1.5) { const a = x + c * d, b = z + n * d; if (inLake(a, b, 1) || U.eck.some((o) => pointInRect(o, a, b, 1)) || U.rund.some((o) => Math.hypot(a - o[0], b - o[1]) < o[2] + 1) || U.lang.some((o) => distSeg(a, b, o[0], o[1], o[2], o[3])[0] < o[4] + 1)) break; }
      const q = d + 8 * Math.abs(Math.cos(h - h0)) - 40 * Math.abs(this.hoch(x + c * 8, z + n * 8) - this.hoch(x, z)) / 8; if (q > w) { w = q; best = h; }
    }
    return best;
  },
  dicht(x, z) { // Bäume, Hecken, Autos der Orte näher als 2,5 m?
    const O = CURMAP.gruen; if (!this.gN || this.gN.O !== O) { const T = new Map(); for (let i = 0; i < O.n; i++) { const k = (O.z[i] >> 5) * 1024 + (O.x[i] >> 5); let l = T.get(k); if (!l) T.set(k, (l = [])); l.push(i); } this.gN = { O, T }; }
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const q of this.gN.T.get(((z >> 5) + j) * 1024 + (x >> 5) + i) || []) if (Math.hypot(O.x[q] - x, O.z[q] - z) < 2.5) return true;
    const T = O.tile.get((z >> 8) * 256 + (x >> 8)); if (T && T.h.some((q) => pointInRect({ x: q[0], z: q[1], w: q[2], d: q[3], rot: q[5] }, x, z, 1.8))) return true;
    return O.autos.some((a) => Math.hypot(a[0] - x, a[1] - z) < 3.5);
  },
  entlang(M, x, z) { // Richtung der nächsten Straße
    const g = M.segGrid, i = Math.floor(x / g.GS), j = Math.floor(z / g.GS); let h = 0, b = 1e9;
    for (const [ax, az, bx, bz] of g.cells.get(j * g.gn + i) || []) { const d = distSeg(x, z, ax, az, bx, bz)[0]; if (d < b) { b = d; h = Math.atan2(bz - az, bx - ax); } }
    return h;
  },
  hoch(x, z) { return S3.terrainGeo ? S3.walkH(x, z) : th(Game.G, x, z); },
  ort(p) { return this.wo.get(p.key) || p; },

  // ---------- Modelle ----------
  modell(art, p) {
    if (FZ[art].auto) return Wagen.modell(art, p || {}); if (this.M[art]) return this.M[art]; if (art === 'raupe') return (this.M.raupe = Raupe.modell());
    const m = art === 'skidoo' ? makeSkidoo() : makeQuad(), F = FZ[art];
    // abgestellt: alles fest in einem Netz
    const E = [m.fest, this.an(m.lenker, ...F.lenk)];
    if (m.ski) E.push(this.an(m.ski, ...F.ski), this.an(m.ski, -F.ski[0], F.ski[1], F.ski[2]), m.raupe[0]); else F.rad.forEach(([x, z], i) => E.push(this.an(m.rad[i], x, F.r, z), this.an(m.rad[i], -x, F.r, z, Math.PI)));
    m.steht = this.eins(E); for (const k in m) for (const g of [].concat(m[k])) if (g) { g.shared = true; g.computeBoundingSphere(); }
    return (this.M[art] = m);
  },
  an(g, x, y, z, ry = 0) { const c = g.clone(); c.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); return c; },
  eins(L) {
    // manche Modelle haben weniger Attribute (z. B. ohne Muster): fehlende mit Nullen auffüllen
    const g = new THREE.BufferGeometry(), V = {}, n = L.reduce((s, q) => s + q.attributes.position.count, 0); for (const q of L) for (const k in q.attributes) V[k] = q.attributes[k];
    for (const k in V) { const m = V[k].itemSize, a = new V[k].array.constructor(n * m); let o = 0; for (const q of L) { const b = q.attributes[k]; if (b) a.set(b.array, o); o += q.attributes.position.count * m; } g.setAttribute(k, new THREE.BufferAttribute(a, m, V[k].normalized)); }
    return g;
  },
  // Werkstoffe für die Ich-Sicht: Das Fahrzeug liegt dicht vor den Augen, die Szene beginnt aber erst 0,8 m davor (sonst flimmert die Ferne).
  // Deshalb bekommt es eine eigene Tiefe: 0,1–12 m in den vordersten Hundertstel des Tiefenbereichs gelegt, immer vor allem anderen
  stoffe() {
    if (this.mats) return this.mats;
    const nah = (m, key) => {
      const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.vertexShader = sh.vertexShader.replace(/\}\s*$/, '  { float fw = gl_Position.w; gl_Position.z = -fw + 0.01 * (2.01681 * fw - 0.201681); }\n}'); };
      m.customProgramCacheKey = () => key; return m;
    };
    const koerper = S3.matBody.clone(); S3.patchBuildings(koerper); S3.patchSun(koerper);
    const glas = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }); S3.patchSun(glas);
    const glasNah = glas.clone(); S3.patchSun(glasNah); glasNah.opacity = 0.13;
    return (this.mats = { unsicht: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), glas, koerperNah: nah(koerper, 'fahrt-nah'), glasNah: nah(glasNah, 'fahrt-glas'), anzeigeNah: nah(new THREE.MeshBasicMaterial({ fog: false }), 'fahrt-anz') });
  },
  // Die Shader der Fahrersicht übersetzt der Browser beim allerersten Mal eine Sekunde und länger. Angemeldet werden sie, sobald ein Fahrzeug
  // in der Nähe steht. Bis sie fertig sind, bleibt die Ansicht von hinten (bis 3.32 stand das Bild so lange still)
  fertig() {
    if (!this.P) {
      const W = this.stoffe(), E = S3.renderer.properties, L = [W.koerperNah, W.glasNah, W.anzeigeNah, W.unsicht]; if (!W.anzeigeNah.map) W.anzeigeNah.map = S3.leerTex(0);
      S3.anmelden(L.map((m) => [m, 0]), true); this.P = L.flatMap((m) => [...E.get(m).programs.values()]);
    }
    return this.P.every((p) => p.isReady());
  },
  sicht(r) { r.fp = this.innen && (!!r.fuss || this.fertig()); this.stoffwahl(); if (r.fuss) Lauf.zeichnen(r, 0); this.kameraZiel(1); },
  netz(g, mat, eltern, y) { const m = new THREE.Mesh(g, mat); m.castShadow = mat === S3.matBody; m.receiveShadow = true; if (y) m.position.set(...y); eltern.add(m); return m; },
  lage(grp, x, y, z, h, nick = 0, roll = 0) { grp.position.set(x, y, z); grp.rotation.set(-nick, Math.PI / 2 - h, roll, 'YXZ'); },
  // abgestellte Fahrzeuge in Kameranähe zeigen (aus S3.frame)
  zeigen() {
    const G = S3.G; if (!G || !S3.terrainGeo) return;
    if (this.sG !== S3.root) { this.sG = S3.root; this.parkt.clear(); }
    const c = S3.camera.position, want = new Map(), fort = this.laeuft() ? Ride.r.platz : null;
    for (const p of this.plaetze(G)) { if (p.key === fort) continue; const q = this.ort(p), d = Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z); if (d < FAHR.sicht) want.set(p.key, [q, this.kfz(p, G), p]); }
    for (const [k, g] of this.parkt) { const [q, art] = want.get(k) || []; if (!q || g.userData.art !== art || g.userData.q !== q) { S3.drop(g); this.parkt.delete(k); } }
    for (const [k, [q, art, p]] of want) {
      if (this.parkt.has(k)) continue;
      const m = this.modell(art, p), g = new THREE.Group(); this.netz(m.steht, S3.matBody, g); if (m.glas) this.netz(m.glas, this.stoffe().glas, g).renderOrder = 4;
      g.scale.setScalar(FAHR[art].s || FAHR.s); const [n, r] = q.nick === undefined ? this.hang(q.x, q.z, q.h, art) : [q.nick, q.roll]; this.lage(g, q.x, q.y + (q.nick === undefined ? FAHR[art].hub || 0 : 0), q.z, q.h, q.key && q.key[0] === 'b' ? 0 : n, q.key && q.key[0] === 'b' ? 0 : r);
      g.userData.art = art; g.userData.q = q; g.userData.p = p; S3.root.add(g); this.parkt.set(k, g); this.fertig();
    }
  },
  hang(x, z, h, art) { const A = FZ[art].achse[0], s = FZ[art].spur, c = Math.cos(h), n = Math.sin(h), H = (a, b) => this.hoch(x + c * a - n * b, z + n * a + c * b); return [Math.atan2(H(A, 0) - H(-A, 0), 2 * A), -Math.atan2(H(0, s) - H(0, -s), 2 * s)]; },
  // abgestelltes Fahrzeug unter dem Finger: Stellplatz oder null
  amPunkt(px, py) {
    if (!S3.G || Game.demo) return null; let best = null, bd = 1e9; const c = S3.camera.position;
    for (const p of this.plaetze(S3.G)) {
      const g = this.parkt.get(p.key); if (!g) continue;
      const q = g.position, a = S3.toScreen(q.x, q.y + 0.8, q.z); if (!a.vis) continue;
      const d = Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z), R = Math.max(FAHR.tipp, 1.9 * S3.H / (2 * Math.tan(S3.camera.fov * Math.PI / 360)) / d), w = Math.hypot(a.x - px, a.y - py); if (w < R && w < bd) { bd = w; best = p; }
    }
    return best;
  },
  tippen(px, py) { const p = this.amPunkt(px, py); if (!p) return Wagen.tippen(px, py); this.start(p); return true; },
  // Schildchen über den Fahrzeugen in der Nähe (UI.updateLabels)
  schilder(want) {
    if (S3.cam.dist > 520) return;
    for (const [k, g] of this.parkt) { const a = g.userData.art; want.set('f' + k, { x: g.position.x, y: g.position.y + 3, z: g.position.z, txt: FAHR[a].icon + ' ' + FAHR[a].name + ' fahren', cls: 'lbl fahrt', fahrt: k }); }
  },
  vonSchild(k) { const p = this.plaetze(S3.G).find((q) => q.key === k); if (p) this.start(p); },
  // Landschaft prüfen: aufsteigen, wo man gerade hinsieht
  hier(art) { const G = Game.G, q = this.frei(G, S3.cam.x, S3.cam.z, 200, art === 'raupe' ? 4 : 2); if (!q) { UI.toast('Hier ist kein Platz für ein Fahrzeug – schau auf eine freie, flache Stelle.', 'warn', null, 3500); return; } this.start({ key: 'hier', kfz: art, ...q }); },

  // ---------- Fahrt ----------
  start(p) {
    const G = Game.G; if (!G || Game.demo || !S3.terrainGeo) return;
    if (Ride.active) Ride.stop();
    const art = this.kfz(p, G); Track.ride('fahren', { type: art });
    Ride.enter(); S3.photo = false; // Nahstufen nur rings ums Fahrzeug: überall wie im Fotomodus wäre im Ort zu langsam
    if (Game.viewing && Game.viewing.land) G.speed = 0; // dort steht die Zeit
    this.leiste(art); this.aufbau(art, p); this.setze(p); this.platzP = p; this.knopf(); this.fertig();
    Ride.r.ende = false; S3.ride = Ride.r; this.zeigen(); this.kameraZiel(1); this.hud(true);
  },
  setze(p) {
    const G = Game.G, art = this.kfz(p, G), q = this.ort(p);
    Ride.r = { kfz: art, platz: p.key, season: G.season, x: q.x, z: q.z, y: q.y, h: q.h, camH: q.h, v: 0, vx: 0, vz: 0, vy: 0, u: 0, w: 0, gier: 0, lenk: 0, gas: 0, bre: 0, steer: 0, brake: 0, lean: 0, fall: 0, off: false, lift: null, ci: 0,
      nick: 0, roll: 0, wank: 0, wankV: 0, fed: 0, fedV: 0, nickF: 0, aF: 0, aL: 0, luft: 0, kipp: 0, sturz: 0, seite: 1, hand: 0, rueck: 0, dreh: 0, rad: 0, rpm: 0, heb: 0, km: 0, t: 0, vmax: 0, grund: 'weg', U: FAHR.grund[art].weg, tief: 0,
      trocken: { x: q.x, z: q.z, h: q.h }, fp: this.innen && this.fertig(), eyeY: 0, lookY: 0, pitch: 0, slow: 1, hm: 0, blickX: 0, blickY: 0, blickT: 0, pid: null };
    const r = Ride.r; S3.ride = r; this.um = null; this.sammeln(r.x, r.z); this.stand(r, true); r.y = Math.max(r.gy, q.y - 0.05); Ride.keys.clear(); Ride.touch.clear(); Ride.padOn.clear(); Ride.tilt.zero = null; this.spurLos();
  },
  neu() { if (!Ride.r) return; const r = Ride.r; if (r.platz !== 'hier') this.wo.delete(r.platz); const zf = !!r.fuss; this.setze(this.platzP); if (zf) Lauf.wechsel(Ride.r); this.kameraZiel(1); this.stoffwahl(); this.hud(true); },
  // aus Ride.stop: Fahrzeug bleibt stehen, wo man absteigt; die Kamera auch
  ende(r) {
    this.ton(null); this.schau = null; Lauf.ende(); const F = r.fuss || r;
    const G = Game.G; if (r.platz !== 'hier' && G && r.season === G.season) this.wo.set(r.platz, { x: r.x, y: r.y, z: r.z, h: r.h, nick: r.nick, roll: r.roll, key: 'w' });
    if (this.k) { S3.drop(this.k.grp); S3.drop(this.k.spur); this.k.anz.map.dispose(); freeCanvas(this.k.cv); S3.sunU.uLampP.value.w = 0; for (const s of [...this.k.schein, ...this.k.rueck]) s.material.dispose(); this.k = null; }
    return { x: F.x, z: F.z, y: F.y, dist: 60, pitch: 0.45, yaw: F.h + Math.PI / 2, hold: null };
  },
  leiste(art) {
    const b = Ride.bar, zf = !!(Ride.r && Ride.r.fuss); if (Ride.hands) Ride.hands.hidden = true;
    const v = b.querySelector('.rd-view'); v.classList.add('rd-blick'); if (!b.querySelector('.rd-um')) { const u = el('button', 'btn rd-blick rd-um', ''); u.onclick = () => Lauf.um(); v.before(u); } b.querySelector('.rd-again').setAttribute('aria-label', 'Zurück zum Stellplatz'); b.querySelector('.rd-again').title = 'Zurück zum Stellplatz'; this.knopf();
    const tip = b.querySelector('.rd-tip'), hk = Ride.pad && Ride.pad.querySelector('[data-a=b]'); if (hk) { hk.textContent = zf ? '🏃' : '▼'; hk.setAttribute('aria-label', zf ? 'Rennen' : 'Bremsen'); } if (zf) { tip.classList.remove('fade'); clearTimeout(this.tipT); this.tipT = setTimeout(() => tip.classList.add('fade'), 8000); }
    Raupe.knopf(); const grob = matchMedia('(pointer: coarse)').matches ? 1 : 0; tip.textContent = !zf && FAHR[art].tip ? FAHR[art].tip[grob] : zf ? (matchMedia('(pointer: coarse)').matches ? '◀ ▶ drehen · ▲ gehen · 🏃 rennen · wischen: umsehen' : '← → drehen · ↑ ↓ gehen · Umschalt rennen · Leertaste springen · Maus ziehen: umsehen · E einsteigen oder aufsteigen · V Ansicht · Esc beenden') : matchMedia('(pointer: coarse)').matches ? '◀ ▶ lenken (oder Handy neigen) · ▲ Gas · ▼ Bremse, im Stand rückwärts · mit dem Finger wischen: umsehen'
      : '← → lenken · ↑ Gas · ↓ Bremse, im Stand rückwärts · Leertaste ' + (FAHR[art].hand ? 'Handbremse' : 'Vollbremsung') + ' · V Ansicht · Maus ziehen: umsehen · R Stellplatz · E ' + (FZ[art].auto ? 'aussteigen' : 'absteigen') + ' · Esc beenden';
  },
  knopf() { if (Ride.r && Ride.r.kfz) Lauf.knopf(Ride.r); const v = Ride.bar && Ride.bar.querySelector('.rd-view'); if (!v) return; const i = this.innen; v.innerHTML = ICON('camera') + '<span>' + (i ? (Ride.r && Ride.r.fuss ? 'Ich-Sicht' : 'Fahrersicht') : 'Von hinten') + '</span>'; v.title = i ? 'Zur Ansicht schräg von hinten' : 'Zur Sicht des Fahrers'; v.setAttribute('aria-label', 'Ansicht wechseln, jetzt: ' + (i ? 'Fahrersicht' : 'von hinten')); },
  ansicht() { this.innen = !this.innen; const r = Ride.r; r.blickX = r.blickY = 0; this.knopf(); this.sicht(r); },

  aufbau(art, p) {
    const m = this.modell(art, p), F = FZ[art], W = this.stoffe(), grp = new THREE.Group(), auf = new THREE.Group(), k = (this.k = { grp, auf, art, raeder: [], ski: [], raupe: [], koerper: [] }), K = (g, e, y) => { const n = this.netz(g, S3.matBody, e, y); n.frustumCulled = false; k.koerper.push(n); return n; };
    grp.scale.setScalar(FAHR[art].s || FAHR.s); grp.add(auf); K(m.fest, auf); k.wagen = !!F.auto; if (k.wagen) { k.innen = [K(m.vorn, auf), K(m.innen, auf)]; for (const n of k.innen) n.castShadow = false; }
    if (m.glas) { k.glas = this.netz(m.glas, W.glas, auf); k.glas.renderOrder = 5; k.glas.frustumCulled = false; k.glas.castShadow = false; }
    // Lenker mit Armen; die Lenksäule ist nach hinten geneigt
    k.lenker = new THREE.Group(); k.lenker.position.set(...F.lenk); k.lenker.rotation.order = 'XYZ'; auf.add(k.lenker); K(m.lenker, k.lenker); k.sitzt = [K(m.arme, k.lenker)]; // was nur zu sehen ist, solange jemand drauf sitzt
    // Person: Oberkörper dreht sich um die Hüfte, der Kopf um den Hals, die Arme folgen dem Lenker (person)
    const g = (k.gelenk = m.gelenk || fzGelenke(art)), P = (q, e) => (q ? K(q, e) : e.add(new THREE.Object3D()).children.at(-1)); k.fahrer = new THREE.Group(); k.fahrer.position.set(...g.huefte); auf.add(k.fahrer); P(m.fahrer, k.fahrer); k.kopf = new THREE.Group(); k.kopf.position.set(...g.hals); k.fahrer.add(k.kopf); P(m.kopf, k.kopf); k.sitzt.push(P(m.beine, auf));
    k.ober = [1, -1].map(() => P(m.oberarm, auf)); k.unter = [1, -1].map(() => K(m.unterarm, auf)); k.halt = { e: 0, n: 0, f: 0 };
    if (m.ski) { for (const s of [1, -1]) { const n = K(m.ski, grp, [F.ski[0] * s, F.ski[1], F.ski[2]]); n.scale.x = s; k.ski.push(n); } k.raupe = m.raupe.map((g, i) => { const n = K(g, grp); n.visible = i === 0; return n; }); }
    else if (F.rad) F.rad.forEach(([x, z], i) => { for (const s of [1, -1]) { const halt = new THREE.Group(); halt.position.set(x * s, F.r, z); grp.add(halt); const n = K(m.rad[i], halt); n.rotation.order = 'YXZ'; k.raeder.push({ halt, n, s, vorn: i === 0 }); } });
    // Anzeige: Tempo, Drehzahl, gefahrene Kilometer
    const [ax, ay, az, ab, ah, aw, ay2 = 0] = F.anzeige, cv = (k.cv = document.createElement('canvas')); cv.width = 256; cv.height = 128; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    k.anz = new THREE.MeshBasicMaterial({ map: tx, fog: false }); W.anzeigeNah.map = tx; W.anzeigeNah.needsUpdate = true; k.tafel = new THREE.Mesh(new THREE.PlaneGeometry(ab, ah), k.anz); k.tafel.position.set(ax, ay, az); k.tafel.rotation.set(aw, Math.PI + ay2, 0, 'YXZ'); k.tafel.frustumCulled = false; auf.add(k.tafel);
    // Scheinwerfer: heller Fleck am Fahrzeug; was sie beleuchten, rechnet lampe() in scene.js
    const punkt = (p, farbe, s0) => { const s = new THREE.Sprite(glowBlend(new THREE.SpriteMaterial({ map: S3.glowTex, color: farbe, depthWrite: false, transparent: true, opacity: 0, fog: false }))); s.position.set(...p); s.scale.set(s0, s0, 1); auf.add(s); return s; };
    k.rueck = F.schluss.map((p) => punkt(p, 0xff2a18, 0.5));
    k.schein = F.licht.map((p) => punkt([p[0], p[1], p[2] + 0.12], 0xfff2d8, 1.1));
    if (art === 'raupe') Raupe.aufbau(k, m, grp, auf, K); grp.userData.bewegt = true; S3.root.add(grp); if (art === 'raupe') Raupe.spurNetz(k); else this.spurNetz(k); this.tafelZeit = 0; this.stoffwahl();
  },
  stoffwahl() { const k = this.k, r = Ride.r, W = this.stoffe(), zf = !!(r && r.fuss), fp = zf ? false : r ? r.fp : this.innen; if (!k) return; for (const o of k.sitzt) o.visible = !zf; for (const n of k.koerper) n.material = fp ? W.koerperNah : S3.matBody; if (k.glas) k.glas.material = fp ? W.glasNah : W.glas; k.tafel.material = fp ? W.anzeigeNah : k.anz; k.fahrer.visible = !fp && !zf; for (const o of k.ober) o.visible = !fp && !zf; for (const o of k.unter) o.visible = !zf; for (const s of [...k.schein, ...k.rueck]) s.visible = !fp;
    // Auto: Von innen sieht man Haube, Spiegel und Innenraum, das Blech wirft nur noch Schatten; von außen sind die Scheiben dunkel
    if (k.wagen) { for (const n of k.koerper) if (!k.innen.includes(n)) n.material = fp ? W.unsicht : S3.matBody; for (const o of [...k.innen, ...k.sitzt, ...k.unter, k.lenker, k.tafel]) o.visible = fp; for (const o of [...k.sitzt, ...k.unter, ...k.lenker.children]) o.material = W.koerperNah; } },

  // ---------- Umgebung ----------
  // Hindernisse im Umkreis (alle 20 m neu): rechtecke, kreise, strecken, büsche, ebene Höfe
  sammeln(x, z) {
    if (this.um && Math.hypot(x - this.um.x, z - this.um.z) < 20) return this.um;
    const G = Game.G, R = 60, M = CURMAP, U = (this.um = { x, z, eck: [], rund: [], lang: [], busch: [], laub: [], hof: [] }), nah = (a, b, p = 0) => Math.abs(a - x) < R + p && Math.abs(b - z) < R + p, S = S3;
    for (const o of obstacles(G, null, { x, z, r: R + 40 })) {
      const q = o.ref; if (!nah(o.x, o.z, Math.max(o.w, o.d) / 2) || (q && (q.yard || q.dead))) continue;
      if (q && q.type && BUILDINGS[q.type]) U.hof.push({ x: o.x, z: o.z, w: o.w, d: o.d, rot: o.rot, y: q.y });
      if (q && q.type === 'pistenraupe') { const s = BUILDINGS.pistenraupe.ms || 1, c = Math.cos(o.rot), n = Math.sin(o.rot), da = (lx, lz, w, d) => U.eck.push({ x: o.x + (lx * c - lz * n) * s, z: o.z + (lx * n + lz * c) * s, w: w * s, d: d * s, rot: o.rot, hart: 1 }); da((q.level || 1) > 1 ? -2.3 : 0, -1.5, (q.level || 1) > 1 ? 20 : 15, 10.3); continue; } // davor ist Platz
      if (q && (q.dop || kleinWeg(q))) continue; // wird nicht gezeichnet
      const W = q && this.waende(q, x, z); if (W) { for (const w of W) U.lang.push(w); continue; }
      U.eck.push({ x: o.x, z: o.z, w: o.w, d: o.d, rot: o.rot || 0, hart: 1 });
    }
    Wagen.hindernis(U, nah);
    for (const k of treesNear(G, x, z, R)) U.rund.push([G.trees[k * 4], G.trees[k * 4 + 1], 0.32, 1]);
    // alles, was sonst als Baum gezeichnet ist (Begleit-, Füll- und Ortsbäume)
    if (S.treeGeo) {
      if (!this.bG || this.bG.v !== S.treeGeo) { this.bG = { v: S.treeGeo, s: new Set(Object.keys(S.treeGeo).filter((k) => /^(\d|f\d|o)[sw]$/.test(k)).map((k) => S.treeGeo[k])) }; }
      for (const ch of S.treeChunks || []) { if (!nah(ch.x, ch.z, 260)) continue; for (const me of [...(ch.nears || []), ...(ch.comps || [])]) { const fels = me.geometry === S.treeGeo.boulder; if (!fels && !this.bG.s.has(me.geometry)) continue; const a = me.instanceMatrix.array; for (let i = 0; i < me.instanceMatrix.count; i++) { const o = i * 16; if (a[o + 5] < (fels ? 0.5 : 0.3) || !nah(a[o + 12], a[o + 14], -20)) continue; U.rund.push([a[o + 12], a[o + 14], fels ? 0.7 * a[o + 5] : 0.15 + 0.17 * Math.min(1.2, a[o + 5]), 1]); } } }
    }
    for (const b of S.brueckL || []) if (nah(b.cx, b.cz, b.h)) for (const q of [-1, 1]) { const o = q * (b.b - 0.12); U.lang.push([b.cx - b.ux * b.h - b.uz * o, b.cz - b.uz * b.h + b.ux * o, b.cx + b.ux * b.h - b.uz * o, b.cz + b.uz * b.h + b.ux * o, 0.05, 1, Math.min(b.y0, b.y1)]); } // Geländer, darunter kommt man durch
    for (const l of G.lifts) for (const s of l.supports || []) if (nah(s.x, s.z)) U.rund.push([s.x, s.z, 0.7, 1]);
    const frei = (a, b) => !S.ortFrei || S.ortFrei(a, b);
    if (M && M.gruen) {
      for (const a of M.gruen.autos) if (nah(a[0], a[1]) && !Wagen.geholt.has(a) && frei(a[0], a[1]) && !gartenHier(a[0], a[1])) U.eck.push({ x: a[0], z: a[1], w: 3.75, d: 1.2, k: 0.3, rot: a[2], hart: 1 });
      for (const a of gartenAutos()) if (nah(a[0], a[1]) && !Wagen.geholt.has(a) && frei(a[0], a[1])) U.eck.push({ x: a[0], z: a[1], w: 3.75, d: 1.2, k: 0.3, rot: a[2], hart: 1 });
      for (let j = (z - R) >> 8; j <= (z + R) >> 8; j++) for (let i = (x - R) >> 8; i <= (x + R) >> 8; i++) {
        const T = M.gruen.tile.get(j * 256 + i); if (!T) continue;
        for (const q of T.h) if (nah(q[0], q[1]) && frei(q[0], q[1]) && !gartenHier(q[0], q[1])) U.eck.push({ x: q[0], z: q[1], w: q[2], d: Math.max(0.3, q[3] * 0.7), rot: q[5], hart: 0 });
        for (const q of T.b) if (nah(q[0], q[1]) && frei(q[0], q[1]) && !gartenHier(q[0], q[1])) U.busch.push([q[0], q[1], q[2]]);
      }
      const L = S.kleinPrep && S.kleinPrep();
      if (L) {
        const kl = (k, TS, off) => { for (let j = Math.floor((z - R) / TS); j <= Math.floor((z + R) / TS); j++) for (let i = Math.floor((x - R) / TS); i <= Math.floor((x + R) / TS); i++) for (const e of k.get(j * off + i) || []) { if (e[0] === 'garten') { this.klein(U, e, nah, frei); continue; } if (!FAHR.fest[e[0]] || !nah(e[1], e[2])) continue; const [a, b, ry] = S.kleinOrt(e); if (S.kleinFrei(a, b, e[0] === 'laterne' ? 0.3 : 0.1)) this.klein(U, [e[0], a, b, e[3], ry], nah, frei); } }; // dort, wo es gezeichnet ist
        kl(L, 256, 256); if (L.garten) kl(L.garten, GARTEN_S, 1024);
      }
    }
    return U;
  },
  // Wände eines Hauses, wie sie gezeichnet sind: [[ax, az, bx, bz, halbe Dicke, hart]], null = das Rechteck aus der Karte gilt. Das Rechteck reicht
  // bei verwinkelten Häusern bis auf die Straße, und im Stadttor steckte man fest
  waende(o, x, z) {
    if (!this.wG || this.wG.G !== Game.G) this.wG = { G: Game.G, T: new Map() }; const T = this.wG.T, alt = T.get(o); if (alt && alt.y === o.fy) return alt.L; let L = null;
    if (o.fh && STADT[o.fh] && S3.houseSets) { // Modell nach Fotos: Schnitt 0,7 m über dem Boden
      if (Math.hypot(o.x - x, o.z - z) > 45 + Math.hypot(o.w, o.d) / 2 || !isFinite(o.fy)) return null;
      const m = STADT[o.fh](), g = m.body.index ? m.body.toNonIndexed() : m.body, P = g.attributes.position.array, c = Math.cos(o.rot), n = Math.sin(o.rot), S = [], H = (a, b) => { const k = S3.brueckY ? S3.brueckY(a, b) : null; return k !== null ? k : S3.groundH(a, b); };
      for (let i = 0; i < P.length; i += 9) {
        const y0 = Math.min(P[i + 1], P[i + 4], P[i + 7]), y1 = Math.max(P[i + 1], P[i + 4], P[i + 7]); if (y1 - y0 < 0.25) continue;
        const mx = (P[i] + P[i + 3] + P[i + 6]) / 3, mz = (P[i + 2] + P[i + 5] + P[i + 8]) / 3; if (y0 > 12) continue; const h = H(o.x + mx * c - mz * n, o.z + mx * n + mz * c) + 0.7 - o.fy; if (h <= y0 || h >= y1) continue;
        const Q = []; for (let k = 0; k < 3; k++) { const a = i + k * 3, b = i + (k + 1) % 3 * 3, u = P[a + 1] - h, v = P[b + 1] - h; if (u * v < 0) { const t = u / (u - v); Q.push(P[a] + (P[b] - P[a]) * t, P[a + 2] + (P[b + 2] - P[a + 2]) * t); } }
        if (Q.length === 4) S.push([o.x + Q[0] * c - Q[1] * n, o.z + Q[0] * n + Q[1] * c, o.x + Q[2] * c - Q[3] * n, o.z + Q[2] * n + Q[3] * c]);
      }
      // Sprossen, Steine und Zierleisten stecken in der Wand: nur behalten, was nicht schon von einem längeren Stück abgedeckt ist
      const l = (s) => Math.hypot(s[2] - s[0], s[3] - s[1]); S.sort((a, b) => l(b) - l(a)); L = []; for (const s of S) { if (!L.some((w) => nahSeg(s[0], s[1], w[0], w[1], w[2], w[3], 0.2) && nahSeg(s[2], s[3], w[0], w[1], w[2], w[3], 0.2))) L.push([...s, 0.05, 1]); }
      for (const k of ['body', 'roof', 'win']) if (m[k]) m[k].dispose();
    } else if (o.fo && !o.fh) { L = []; for (const q of o.fo.T) for (const F of q.F) F.Q.forEach((a, i) => { const b = F.Q[(i + 1) % F.Q.length]; if (F.e[i] === 1 || F.e[i] === 2 || !o.fo.T.some((t) => t.F.some((f) => f !== F && f.Q.some((c) => Math.hypot(c[0] - a[0], c[2] - a[2]) < 0.3) && f.Q.some((c) => Math.hypot(c[0] - b[0], c[2] - b[2]) < 0.3)))) L.push([o.x + a[0], o.z + a[2], o.x + b[0], o.z + b[2], 0.05, 1]); }); }
    T.set(o, { y: o.fy, L }); return L;
  },
  klein(U, [art, x, z, zu, ry = 0], nah, frei) {
    // Bank, Tisch und Haltestelle so, wie sie gezeichnet sind (Strecken im Modell, gedreht wie Klein.an)
    const form = art === 'bank' ? [[-0.75, -0.05, 0.75, -0.05, 0.2]] : art === 'tisch' ? [[-0.45, 0, 0.45, 0, 0.6]] : art === 'bus' ? [[zu ? 2.4 : 0, 0.3, zu ? 2.41 : 0.01, 0.3, 0.08], ...(zu ? [[-1.8, -1.5, 1.8, -1.5, 0.05], [-1.8, -1.5, -1.8, -0.3, 0.05], [1.8, -1.5, 1.8, -0.3, 0.05]] : [])] : null;
    if (form) { if (nah(x, z) && frei(x, z)) { const c = Math.cos(ry), n = Math.sin(ry); for (const [a, b, d, e, w] of form) U.lang.push([x + a * c + b * n, z - a * n + b * c, x + d * c + e * n, z - d * n + e * c, w, 1]); } return; }
    if (art !== 'garten') { if (FAHR.fest[art] && nah(x, z) && frei(x, z)) U.rund.push([x, z, FAHR.fest[art], 1]); return; }
    const { a, q } = zu; if (a === 'busch') { if (q[2] > 0.6 && nah(x, z)) U.laub.push([x, z, q[3], q[2]]); return; } // Sträucher der Vorgärten: nur für Fußgänger und ihre Kamera (laufen.js)
    const zug = (P, w, hart) => { for (let i = 0; i < P.length - 1; i++) if (nah(P[i][0], P[i][1], 20)) U.lang.push([...P[i], ...P[i + 1], w, hart]); };
    if (a === 'mauer') { if (q[1] > 0.28) zug(q[2], 0.15, 1); } else if (a === 'hecke') zug(q[3], q[2] * 0.35, 0); else if (a === 'zaun') { if (q[0] > 0.3) zug(q[1], 0.06, 1); } else if (a === 'gelaender') zug(q[0], 0.05, 1); else if (FAHR.fest[a] && nah(x, z)) U.rund.push([x, z, FAHR.fest[a], 1]);
  },
  // Bodenklasse der Orte (boden.js) an einer Stelle, −1 ohne Daten
  klasse(x, z) {
    const B = CURMAP && CURMAP.boden; if (!B) return -1; const S = ORT.kachel, k = Math.floor(z / S) * 256 + Math.floor(x / S), at = B.fein.get(k); if (!at || !at[1]) return -1;
    if (!this.kK || this.kK.B !== B) this.kK = { B, T: new Map() }; let T = this.kK.T.get(k);
    if (!T) { T = new Uint8Array(ORT.n * ORT.n); Maps.bodenKachel(B.D, at, ORT.n, T); if (this.kK.T.size > 8) this.kK.T.delete(this.kK.T.keys().next().value); this.kK.T.set(k, T); }
    return T[Math.min(255, Math.floor((z % S) * 2)) * ORT.n + Math.min(255, Math.floor((x % S) * 2))];
  },
  // Untergrund: [Schlüssel in FAHR.grund, Höhe der gezeichneten Lage über dem Gelände, tiefes Wasser?]
  untergrund(r) {
    const G = Game.G, x = r.x, z = r.z, M = CURMAP, W = G.season === 'winter', kl = this.klasse(x, z);
    const bruecke = (S3.brueckY && S3.brueckY(x, z) !== null) || S3.onBridge(x, z), str = bruecke || kl === 1 || kl === 2 || kl === 3 || kl === 7 || kl === 9, land = !str && M && M.segGrid && Maps.onRoad(M, x, z, 0);
    if (str || land) return [W ? 'strasse' : 'asphalt', land && kl < 0 ? 0.13 : 0, false];
    if (kl === 8 || (kl < 0 && inLake(x, z))) {
      const see = !M || (M.lakes && Maps.maskAt(M, M.lakes, x, z)); if (W && see) return ['eis', 0, false];
      if (!M && Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.25) > LAKE.r) return [W ? 'tief' : 'wiese', 0, false];
      return ['bach', 0, !(M && mountainStream(x, z))];
    }
    let p = null; for (const q of G.paths) if (q.pts.length > 1 && (!q.bb || true) && Math.abs(q.pts[0].x - x) < 6000) { const [d] = distToPath(q, x, z); if (d < q.width / 2 + 0.5) { p = q; if (q.type === 'piste') break; } }
    if (W) { if (p) return [p.type === 'piste' || p.type === 'rodel' ? 'piste' : 'weg', 0.12, false]; if (snowDepth(G, r.y) < 6) return ['aper', 0, false]; if (kl === 4 || (M && M.segGrid && Maps.onTrack(M, x, z, 0.5))) return ['weg', kl < 0 ? 0.08 : 0, false]; return ['tief', 0, false]; }
    if (p) return [p.type === 'piste' ? 'wiese' : 'weg', 0.12, false]; if (kl === 4 || (M && M.segGrid && Maps.onTrack(M, x, z, 0.3))) return ['weg', kl < 0 ? 0.08 : 0, false];
    return [treesNear(G, x, z, 9).length > 1 ? 'wald' : 'wiese', 0, false];
  },
  // Höhe der befahrbaren Fläche: Gelände, Pistenbank, Brücken, ebene Höfe der Gebäude
  flaeche(x, z, y) {
    const b = S3.brueckY ? S3.brueckY(x, z) : null; if (b !== null && y > b - 1.6) return b;
    let h = S3.walkH(x, z); const L = this.um ? this.um.hof : []; for (let i = 0; i < L.length; i++) if (L[i].y > h && pointInRect(L[i], x, z, 0.5)) h = L[i].y;
    if (!CURMAP && Ride.r.grund === 'eis') h = Math.max(h, BASE_ALT - 1.6); return h;
  },
  // Standfläche: Höhen unter Rädern oder Ski und Raupe → r.gy, Steigung längs r.sl und quer r.sq (rechts höher = +)
  stand(r, fest) {
    const F = FZ[r.kfz], ma = FAHR[r.kfz].s || FAHR.s, A = F.achse[0] * ma, B = F.achse[1] * ma, S = F.spur * ma, c = Math.cos(r.h), n = Math.sin(r.h), y = r.y + 0.4, H = (a, b) => this.flaeche(r.x + c * a - n * b, r.z + n * a + c * b, y);
    const vl = H(A, -S), vr = H(A, S), hl = H(B, -S), hr = H(B, S), t = -B / (A - B); // t: Anteil der Mitte zwischen Hinter- und Vorderachse
    r.gy = lerp((hl + hr) / 2, (vl + vr) / 2, t); if (FAHR[r.kfz].kette) r.gy += Math.max(0, H(0, 0) - r.gy) * 0.7; r.gy += r.heb + (FAHR[r.kfz].hub || 0); // lange Kette: über eine Kuppe trägt die Mitte
     r.sl = ((vl + vr) - (hl + hr)) / 2 / (A - B); r.sq = ((vr + hr) - (vl + hl)) / 2 / (2 * S);
    r.verw = clamp((vr - vl) - (hr - hl), -0.3, 0.3); if (fest) { r.nick = Math.atan(r.sl); r.roll = -Math.atan(r.sq); r.y = r.gy; }
  },

  // ---------- Physik ----------
  eingabe(r, dt) {
    const c = Ride.controls(), P = Ride.padOn, hand = Ride.keys.has('Space') ? 1 : 0; let s = c.steer;
    if (!c.soft) s /= RIDE.keySteer; else if (P.has('l') || P.has('r')) s = Math.sign(s) * 0.85; else s /= RIDE.tiltMax;
    const ks = c.soft && !P.has('l') && !P.has('r') ? 9 : Math.abs(s) < Math.abs(r.steer) || s * r.steer < 0 ? 6.5 : 3.4; // zurück in die Mitte geht schneller als einlenken
    r.steer += clamp(clamp(s, -1, 1) - r.steer, -ks * dt, ks * dt); const hb = FAHR[r.kfz].hand, b = c.brake && !(hand && hb) ? 1 : 0;
    r.gas += clamp((c.push ? 1 : 0) - r.gas, -7 * dt, 3.2 * dt); r.bre += clamp(b - r.bre, -9 * dt, 6 * dt); r.hand = hand && hb ? 1 : 0; r.brake = r.bre;
    // Rückwärtsgang: Bremse im Stand weiter halten
    if (c.push || r.hand) r.rueck = 0; else if (b && Math.abs(r.u) < 0.4) { r.rueckT = (r.rueckT || 0) + dt; if (r.rueckT > 0.3) r.rueck = 1; } else if (!b) { r.rueckT = 0; if (Math.abs(r.u) < 0.3) r.rueck = 0; }
  },
  tick(dt) {
    const r = Ride.r, G = Game.G;
    if (G.season !== r.season) { Ride.stop(); return; }
    if (!$('#modal').hidden) { this.ton(null); return; }
    if (r.fuss) { Lauf.tick(r, dt); return; }
    if (r.fp !== this.innen && this.fertig()) this.sicht(r);
    this.sammeln(r.x, r.z); this.um.dicht = this.um.lang.filter((o) => (o[6] === undefined || r.y > o[6] - 1.6) && nahSeg(r.x, r.z, o[0], o[1], o[2], o[3], (FAHR[r.kfz].reich || 5) + r.v * 0.1)); // nur diese prüft jeder Teilschritt
    const [g, heb, tief] = this.untergrund(r); r.grund = g; r.U = FAHR.grund[r.kfz][g]; r.heb += (heb - r.heb) * Math.min(1, dt * 7); r.off = false; r.t += dt;
    if (r.fall <= 0) this.eingabe(r, dt); this.gaeste(r); if (r.kfz === 'raupe') Raupe.tick(r, dt);
    if (r.ab) { if (r.fall > 0) r.ab = false; else { r.gas = 0; r.rueck = 0; r.bre = r.brake = 1; if (r.v < 0.5 && !r.luft) { Lauf.ab(r); if (r.fuss) return; } } } // absteigen: erst anhalten
    const n = Math.max(1, Math.ceil(dt / 0.0125)); for (let i = 0; i < n && Ride.active; i++) this.schritt(r, dt / n);
    this.nass(r, tief, dt); if (r.blickT > 0) r.blickT -= dt; else if (Math.abs(r.u) > 1.5) { const k = Math.exp(-dt * 3); r.blickX *= k; r.blickY *= k; }
    this.zeichnen(r, dt); this.kameraZiel(1 - Math.exp(-dt * 4)); this.fahne(r, dt); this.spurZug(r); this.lichtTick(r); this.ton(r); this.hud();
  },
  schritt(r, dt) {
    const K = FAHR[r.kfz], U = r.U, g = FAHR.g, fx = Math.cos(r.h), fz = Math.sin(r.h), rx = -fz, rz = fx;
    let u = r.vx * fx + r.vz * fz, w = r.vx * rx + r.vz * rz;
    if (r.fall > 0) { // gestürzt: rutscht aus, richtet sich dann wieder auf
      r.fall -= dt; const k = Math.exp(-dt * 2.6); r.vx *= k; r.vz *= k; r.gier *= k; r.gas = r.bre = 0; r.sturz += ((r.fall > 0.55 ? 1 : 0) - r.sturz) * Math.min(1, dt * 7); u *= k;
      if (r.fall <= 0) { r.vx = r.vz = r.vy = r.gier = 0; r.sturz = 0; r.kipp = 0; if (r.zurueck) this.zurueck(r); }
    } else if (!r.luft) {
      const N = 1 / Math.sqrt(1 + r.sl * r.sl + r.sq * r.sq), gN = g * N, grenze = r.stopp ? 0 : 1;
      // Antrieb: unten raus begrenzt die Haftung, oben die Leistung
      let a = r.rueck ? (u > -K.rueck ? -Math.min(2.4 + g * N * Math.max(0, -r.sl) + U.roll * gN + (K.kette ? 0.6 : 0), U.zug * gN) * r.bre : 0) : r.gas * grenze * Math.min(K.P / Math.max(Math.abs(u), 2.2), U.zug * gN, (K.zieh || 9) * g + g * Math.max(0, r.sl) * N);
      const vm = K.vmax ? K.vmax * (r.werk ? K.arbeit : 1) : 0; if (vm && !r.rueck) a *= clamp((vm - u) * 1.5, 0, 1); a -= g * r.sl * N; // Kettenantrieb: fester Höchstwert, hält auch bergab
      let br = U.roll * gN + (U.luft + K.luft) * u * u + (r.gas < 0.1 && !r.rueck ? K.mbr * Math.min(1, Math.abs(u) / 3) : 0) + (r.rueck ? 0 : r.bre * (K.kette ? Math.min(U.brems, 0.8) * gN + g * Math.max(0, -r.sl) * N : U.brems * gN)) + r.hand * U.brems * 0.55 * gN + (r.stopp ? U.brems * gN : 0);
      if (vm) { br += Math.max(0, Math.abs(u) - vm) * 4 + Math.abs(r.gier) * 0.5 + (r.werk ? 0.35 + 0.5 * (r.walze || 0) : 0); if (r.gas < 0.1 || Math.abs(u) > vm) br += g * Math.abs(r.sl) * N; br = Math.min(br, U.brems * gN); }
      if (Math.abs(u) < 0.5 && r.gas < 0.05 && !r.rueck) br = Math.max(br, U.zug * 0.85 * gN); // steht: Motor und Fliehkraftkupplung halten am Hang
      const u0 = u; u += a * dt; u = Math.sign(u) * Math.max(0, Math.abs(u) - br * dt); r.aL = (u - u0) / dt;
      // Seitenkraft: hält bis zur Haftgrenze, darüber rutscht es
      w -= g * r.sq * N * dt; const halt = U.quer * gN * (r.hand ? 0.45 : 1) * (1 - 0.28 * r.gas * (K.hand && U.quer < 0.7 ? 1 : 0.3)), w0 = w; w = Math.sign(w) * Math.max(0, Math.abs(w) - halt * dt); r.aF = (w - w0) / dt;
      // Lenken: Einschlag nach Tempo, begrenzt durch den Halt vorn. Gas entlastet die Ski (untersteuert), Gaswegnehmen und Bremsen drücken sie in den Boden
      const ein = r.steer * K.ein / (1 + (u / K.einV) ** 2 * 0.5); let z = u * Math.tan(ein) / K.L; const m = U.vorn * (1 - K.unter * r.gas * Math.min(1, K.P / Math.max(3, Math.abs(u)) / 8) + 0.14 * r.bre) * gN / Math.max(Math.abs(u), 2) * (r.hand ? 1.7 : 1); z = clamp(z, -m, m);
      if (Math.abs(u) > 3) z += 1.1 * Math.atan2(w, Math.abs(u)) * Math.sign(u); // Selbststabilisierung im Rutschen
      r.hakt = Math.abs(u) < 0.6 && (r.gas > 0.5 || r.rueck) ? (r.hakt || 0) + dt : 0; if (r.hakt > (K.hakt || 0) && Math.abs(r.steer) > 0.3) z = r.steer * 0.9 * (r.rueck ? -1 : 1); if (K.kette) z = r.steer * K.dreht * U.vorn * (1 - 0.35 * Math.min(1, Math.abs(u) / K.vmax)) * (r.werk ? 0.7 : 1) * (r.rueck && u < -0.2 ? -1 : 1); // hängt fest: das Heck herumsetzen, wie man es von Hand täte
      r.gier += (z - r.gier) * Math.min(1, dt * K.gier);
      // Kippen: Seitenkraft gegen Spurbreite
      const ki = Math.abs(r.aF) * K.hs / gN; r.kipp = ki > 1 ? r.kipp + dt : Math.max(0, r.kipp - dt * 3); if (r.kipp > 0.4 || Math.abs(r.sq) > (K.kette ? 1.9 : 1.25)) { r.seite = r.aF > 0 ? -1 : 1; this.stuerzen(r, 'Umgekippt! Am Hang lieber gerade hinauf oder hinunter.'); }
      r.vx = fx * u + rx * w; r.vz = fz * u + rz * w;
    } else { r.vy -= g * dt; r.aL = r.aF = 0; r.gier *= Math.exp(-dt * 0.8); r.nick += (clamp(Math.atan2(r.vy, Math.max(4, Math.abs(u))), -0.7, 0.6) * 0.6 - r.nick) * Math.min(1, dt * 1.6); r.luftT += dt; }
    const vx = r.x, vz = r.z, vh = r.h; r.h += r.gier * dt; r.x += r.vx * dt; r.z += r.vz * dt; r.u = u; r.w = w; r.v = Math.hypot(r.vx, r.vz); r.km += Math.abs(u) * dt; r.vmax = Math.max(r.vmax, r.v);
    this.anstoss(r);
    // Höhe: aufsetzen, abheben, landen
    const g0 = r.gy; this.stand(r); let vg = (r.gy - g0) / dt;
    // Felswand, Mauer oder Böschung: höher als eine Stufe steigt der Boden nicht unter den Rädern an
    if (r.gy - Math.max(r.y, g0) > 0.35 + Math.hypot(r.x - vx, r.z - vz) * 1.9) { const l = r.v || 1; r.x = vx; r.z = vz; r.h = vh; this.prall(r, -r.vx / l, -r.vz / l, true); r.gier = 0; this.stand(r); if (!r.luft) { r.y = r.gy; r.vy = 0; } vg = 0; }
    vg = clamp(vg, -25, 14); const vf = r.luft ? r.vy : r.vy - g * dt, yf = r.y + vf * dt;
    if (yf > r.gy + 0.02) { r.y = yf; r.vy = vf; if (!r.luft && yf > r.gy + 0.14) { r.luft = 1; r.luftT = 0; } }
    else {
      const st = vg - vf; if (r.luft) { r.luft = 0; if (st > 10.5) this.stuerzen(r, 'Harte Landung!'); else if (r.luftT > 0.25) { this.knall(Math.min(1, st / 9)); this.wolke(r, 10 + st * 3); } }
      r.fedV -= clamp(st - g * dt, -2, 6) * 0.35; r.y = r.gy; r.vy = vg * 0.85;
    }
    if (!r.luft) { const k = Math.min(1, dt * (K.kette ? 6 : 11)); r.nick += (Math.atan(r.sl) - r.nick) * k; r.roll += (-Math.atan(r.sq) - r.roll) * k; }
    // Aufbau federt, nickt beim Bremsen und neigt sich nach außen
    r.fedV += (-150 * r.fed - 15 * r.fedV) * dt; r.fed = clamp(r.fed + r.fedV * dt, -0.13, 0.07); r.wankV += ((-r.aF / g * K.wank - r.wank) * 90 - 11 * r.wankV) * dt; r.wank = clamp(r.wank + r.wankV * dt, -0.2, 0.2); r.nickF += (clamp(r.aL / g, -1, 1) * 0.085 - r.nickF) * Math.min(1, dt * 7);
    r.lean = r.roll;
  },
  // Aufprall gegen eine Fläche mit Richtung nach außen n: Das Fahrzeug bleibt stehen oder gleitet ab. Nur wer mit vollem Tempo frontal dagegen fährt
  // (FAHR.sturz), stürzt
  prall(r, nx, nz, hart) {
    const K = FAHR[r.kfz], vn = r.vx * nx + r.vz * nz; if (vn >= 0) return; const s = -vn;
    if (hart && s > (K.sturz || FAHR.sturz) && r.fall <= 0) { r.vx -= nx * vn * 1.2; r.vz -= nz * vn * 1.2; r.seite = Math.sign(r.vx * Math.sin(r.h) - r.vz * Math.cos(r.h)) || 1; this.stuerzen(r, 'Autsch – das war ein Aufprall!'); return; }
    const f = hart ? 1.12 : 0.85; r.vx -= nx * vn * f; r.vz -= nz * vn * f; const reib = Math.exp(-Math.min(0.6, s * 0.05)); r.vx *= reib; r.vz *= reib; if (s > 1.5) { const q = Math.min(s, 11); this.knall(Math.min(1, s / 9)); r.fedV -= q * 0.05; r.wankV += q * 0.15 * (Math.random() - 0.5); if (s > 6) this.wolke(r, 6 + s); }
  },
  anstoss(r) {
    const K = FAHR[r.kfz], U = this.um, c = Math.cos(r.h), n = Math.sin(r.h), rein = (dx, dz, t, hart, arm) => { r.x += dx * t; r.z += dz * t; const q = (c * dz - n * dx) * arm, vn = r.vx * dx + r.vz * dz; if (vn < -0.5) r.gier += clamp(q * -vn * 0.06, -0.25, 0.25); this.prall(r, dx, dz, hart); };
    for (const S of K.stoss) { // Kreise an Bug und Heck, die genau so weit reichen wie das Modell; [längs, quer, Halbmesser] oder nur längs
      const [arm, quer, R] = S.length ? S : [S, 0, K.breit], px = () => r.x + c * arm - n * quer, pz = () => r.z + n * arm + c * quer;
      for (const o of U.eck) {
        const a = Math.cos(o.rot), b = Math.sin(o.rot), dx = px() - o.x, dz = pz() - o.z, lx = dx * a + dz * b, lz = -dx * b + dz * a, ex = Math.abs(lx) - o.w / 2, ez = Math.abs(lz) - o.d / 2, m = R + (o.k || 0); if (ex > m || ez > m) continue;
        let nx, nz, t; if (ex > 0 && ez > 0) { const d = Math.hypot(ex, ez); if (d > m) continue; nx = Math.sign(lx) * ex / d; nz = Math.sign(lz) * ez / d; t = m - d; } else if (ex > ez) { nx = Math.sign(lx) || 1; nz = 0; t = m - ex; } else { nx = 0; nz = Math.sign(lz) || 1; t = m - ez; }
        rein(nx * a - nz * b, nx * b + nz * a, Math.min(t, 0.6), o.hart, arm);
      }
      for (const o of U.rund) { const dx = px() - o[0], dz = pz() - o[1], d = Math.hypot(dx, dz), m = R + o[2]; if (d < m && d > 1e-4) rein(dx / d, dz / d, m - d, o[3], arm); }
      for (const o of U.dicht || U.lang) { const [d, t] = distSeg(px(), pz(), o[0], o[1], o[2], o[3]), m = R + o[4]; if (d >= m) continue; const qx = px() - lerp(o[0], o[2], t), qz = pz() - lerp(o[1], o[3], t), l = Math.hypot(qx, qz) || 1; rein(qx / l, qz / l, m - d, o[5], arm); }
      for (const a of S3.cars || []) if (a.wx !== undefined) { const dx = px() - a.wx, dz = pz() - a.wz, d = Math.hypot(dx, dz); if (d < R + 1.3 && d > 1e-4) rein(dx / d, dz / d, R + 1.3 - d, 1, arm); }
    }
    for (const o of U.busch) if (Math.hypot(r.x - o[0], r.z - o[1]) < o[2] + 0.4) { const k = Math.max(0, 1 - 0.03 * Math.min(1, r.v / 4)); r.vx *= k; r.vz *= k; }
    if (r.x < 240 || r.z < 240 || r.x > WORLD - 240 || r.z > WORLD - 240) { r.x = clamp(r.x, 240, WORLD - 240); r.z = clamp(r.z, 240, WORLD - 240); r.vx = r.vz = 0; this.sagen('Hier endet das Gebiet.'); }
  },
  // Gäste voraus: Das Fahrzeug bremst von selbst, niemand wird angefahren
  gaeste(r) {
    const G = Game.G, d = Math.abs(r.u) * 0.55 + r.u * r.u / 11 + 1.75 + FAHR[r.kfz].lang[0], halb = Math.max(1.5, FAHR[r.kfz].breit + 0.6), s = r.u < -0.2 ? -1 : 1, c = Math.cos(r.h) * s, n = Math.sin(r.h) * s; r.stopp = false;
    for (const q of G.skiers) { const dx = q.x - r.x, dz = q.z - r.z; if (Math.abs(dx) > d || Math.abs(dz) > d || FAHR.fliegt.has(q.st)) continue; const v = dx * c + dz * n; if (v > 0 && v < d && Math.abs(-dx * n + dz * c) < halb) { r.stopp = true; break; } }
    for (const q of Verkehr.leute) { const dx = q.x - r.x, dz = q.z - r.z, v = dx * c + dz * n; if (v > 0 && v < d && Math.abs(-dx * n + dz * c) < FAHR[r.kfz].breit + 0.45) { r.stopp = true; break; } }
    if (r.stopp && Math.abs(r.u) < 1) { r.vx = r.vz = 0; } if (r.stopp) this.sagen('Achtung, Leute! Erst vorbeilassen.');
  },
  // steht das eigene Fahrzeug dicht vor diesem Auto? (Verkehr, scene.js)
  imWeg(a) { const r = S3.ride; return !!r && !!r.kfz && ((r.fuss && this.vorAuto(a, r.fuss)) || this.vorAuto(a, r)); },
  vorAuto(a, r) { const d = Math.hypot(r.x - a.wx, r.z - a.wz); if (d > 11) return false; const v = a.vor || (a.vor = [0, 0]), dx = a.wx - (a.ox ?? a.wx), dz = a.wz - (a.oz ?? a.wz), l = Math.hypot(dx, dz); if (l > 0.02) { v[0] = dx / l; v[1] = dz / l; a.ox = a.wx; a.oz = a.wz; } else if (a.ox === undefined) { a.ox = a.wx; a.oz = a.wz; } return (r.x - a.wx) * v[0] + (r.z - a.wz) * v[1] > 0.5 * d; },
  // Wasser: Bäche und den Uferrand kann man furten, im tiefen Fluss oder See säuft der Motor ab
  nass(r, tief, dt) {
    if (tief) { r.tief += Math.max(0.6, r.v) * dt; if (r.tief > 4.5 && r.fall <= 0) { r.zurueck = true; r.fall = 1.1; this.knall(0.7); this.sagen('Zu tief – der Motor ist abgesoffen! Weiter geht es am Ufer.', true); } }
    else { r.tief = 0; if (!r.luft && r.fall <= 0 && r.grund !== 'bach' && (r.trT = (r.trT || 0) + dt) > 0.7) { r.trT = 0; r.trocken = r.tr1 || r.trocken; r.tr1 = { x: r.x, z: r.z, h: r.h }; } }
  },
  zurueck(r) { const t = r.trocken; r.zurueck = false; r.x = t.x; r.z = t.z; r.h = t.h + Math.PI; r.tief = 0; r.tr1 = null; r.vx = r.vz = r.vy = 0; this.um = null; this.sammeln(r.x, r.z); this.stand(r, true); this.spurLos(); this.kameraZiel(1); },
  stuerzen(r, text) { if (r.fall > 0) return; r.fall = 1.9; r.sturz = Math.max(r.sturz, 0.05); r.kipp = 0; r.gas = 0; r.rueck = 0; this.knall(1); this.wolke(r, 26); this.sagen(text, true); },
  sagen(t, gleich) { const n = performance.now(); if (!gleich && n - (this.sagT || 0) < 3500) return; this.sagT = n; UI.toast(t, 'warn', null, 2400); },

  // ---------- Bild ----------
  zeichnen(r, dt) {
    const k = this.k, F = FZ[r.kfz]; if (!k) return; const um = r.sturz * r.seite * 1.25;
    this.lage(k.grp, r.x, r.y + Math.abs(Math.sin(um)) * 0.35, r.z, r.h, r.nick, r.roll + um);
    k.auf.position.y = r.fed; k.auf.rotation.set(-r.nickF, 0, r.wank);
    const e = r.steer; k.lenker.rotation.set(F.lenkX || 0, -e * F.lenkW, 0);
    this.person(r, dt); r.rad += r.u * dt / (F.r || 0.3) / (FAHR[r.kfz].s || FAHR.s); r.dreh = r.hand && Math.abs(r.u) > 1 ? 0 : r.u;
    for (const q of k.raeder) { q.halt.rotation.y = (q.s < 0 ? Math.PI : 0) + (q.vorn ? -e * 0.5 : 0); q.n.rotation.x = q.s * (q.vorn || !r.hand ? r.rad : 0); q.halt.position.y = F.r + (q.vorn ? 1 : -1) * r.verw * 0.12 * (q.s > 0 ? -1 : 1); }
    k.ski.forEach((n, i) => { n.rotation.y = -e * 0.42; n.position.y = (i ? 1 : -1) * r.verw * 0.2; });
    if (k.raupe.length) { const p = ((r.rad * 0.3 / F.teilung) % 1 + 1) % 1, i = Math.floor(p * 4); k.raupe.forEach((n, j) => { n.visible = j === i; }); } if (k.ketten) Raupe.zeichnen(r, k, dt);
    const now = performance.now(); if (now - this.tafelZeit > 140) { this.tafelZeit = now; this.tafel(r); }
  },
  // Haltung: in die Kurve lehnen, beim Bremsen und Beschleunigen gegenhalten, mit dem Kopf in die Kurve schauen; Arme vom Rumpf zum Lenker
  person(r, dt) {
    const k = this.k, g = k.gelenk, h = k.halt, v = Math.min(1, Math.abs(r.u) / 9), s = Math.min(1, dt * 7), A = this.pv || (this.pv = [new THREE.Vector3(), new THREE.Vector3()]);
    h.e += (r.steer * (0.25 + 0.75 * v) - h.e) * s; h.n += (clamp((r.aL || 0) / 9.8, -1, 1) * 0.16 + 0.1 * Math.min(1, Math.abs(r.u) / 24) + (r.luft ? 0.1 : 0) - h.n) * Math.min(1, dt * 5); h.f += ((r.fedV || 0) * 0.05 - h.f) * Math.min(1, dt * 12);
    k.fahrer.rotation.set((g.lehne || 0) + h.n * (g.lehne ? 0.3 : 1) + clamp(h.f, -0.06, 0.06), -h.e * 0.1, h.e * (r.kfz === 'quad' ? 0.24 : k.wagen || k.ketten ? 0.03 : 0.19)); k.fahrer.position.x = g.huefte[0] - h.e * 0.035;
    k.kopf.rotation.set(-h.n * 0.8 - clamp(h.f, -0.06, 0.06), (r.rueck ? 0.9 : 0) - h.e * 0.42, -h.e * 0.14, 'YXZ'); k.fahrer.updateMatrix(); k.lenker.updateMatrix();
    for (const i of [0, 1]) { const q = i ? -1 : 1; fzArm(A[0].set(g.schulter[0] * q, g.schulter[1], g.schulter[2]).applyMatrix4(k.fahrer.matrix), A[1].set(g.hand[0] * q, g.hand[1], g.hand[2]).applyMatrix4(k.lenker.matrix), q, k.ober[i], k.unter[i]); }
  },
  tafel(r) {
    const c = this.k.cv, g = c.getContext('2d'), v = Math.round(Math.abs(r.u) * 3.6), rp = clamp((r.rpm || 0) / (FAHR[r.kfz].anzeige || 9000), 0, 1); g.fillStyle = '#0a1016'; g.fillRect(0, 0, 256, 128); g.textBaseline = 'middle';
    for (let i = 0; i < 22; i++) { g.fillStyle = i / 22 < rp ? (i > 18 ? '#ff5a3c' : '#6fe3ff') : '#1d2a35'; g.fillRect(12 + i * 10.6, 12, 7.5, 16); }
    g.fillStyle = '#f2f8fc'; g.font = '700 66px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(v, 150, 72); g.font = '600 20px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#9fb4c2'; g.fillText('km/h', 160, 88);
    g.fillStyle = r.rueck ? '#ffb02e' : '#7fe08a'; g.font = '700 30px system-ui, sans-serif'; g.fillText(r.rueck ? 'R' : Math.abs(r.u) < 0.3 && r.gas < 0.1 ? 'N' : r.kfz === 'quad' ? 'H' : 'D', 162, 56); g.fillStyle = '#9fb4c2'; g.font = '500 17px system-ui, sans-serif'; g.fillText((r.km / 1000).toFixed(1).replace('.', ',') + ' km', 14, 115); g.textAlign = 'right'; g.fillText(fmtTime(Game.G.time), 242, 115);
    const t = this.k.anz.map; t.needsUpdate = true;
  },
  // Kamera: aus den Augen des Fahrers oder weich nachgezogen schräg dahinter. Gerechnet je Bild in r.cam, gesetzt in kamera() (S3.syncCamera)
  kameraZiel(k) {
    if (Ride.r.fuss) { Lauf.kamera(Ride.r, k); return; }
    const r = Ride.r, c = S3.cam, C = r.cam || (r.cam = { x: 0, y: 0, z: 0, yaw: r.h, nick: 0, roll: 0, d: 6 }); c.follow = null; c.hold = null;
    const ri = r.v > 2.5 && r.u > 0 && !r.luft ? Math.atan2(r.vz, r.vx) : r.h; let d = ri - r.camH; d = Math.atan2(Math.sin(d), Math.cos(d)); r.camH += d * (k >= 1 ? 1 : k * 0.95);
    S3.camera.fov = (r.fp ? 66 : 56) + Math.min(r.v, 32) * (r.fp ? 0.32 : 0.42);
    if (r.fp) {
      const A = FZ[r.kfz].auge, v = this._v || (this._v = new THREE.Vector3()); this.zeichnen(r, 0); this.k.grp.updateMatrixWorld(true); v.set(A[0], A[1] + r.fed * 0.3, A[2]).applyMatrix4(this.k.grp.matrixWorld);
      const f = k >= 1 ? 1 : Math.min(1, k * 4.5); C.x = v.x; C.y = k >= 1 ? v.y : C.y + (v.y - C.y) * Math.min(1, f * 1.5); C.z = v.z;
      C.yaw = r.h + r.blickX + clamp(r.gier * 0.14, -0.12, 0.12); C.nick += (r.nick * 0.85 + r.nickF * 0.5 - 0.1 - C.nick) * f; C.roll += ((r.roll * 0.75 + r.sturz * r.seite * 0.9) - r.steer * 0.05 * Math.min(1, r.v / 8) - C.roll) * f; C.blick = r.blickY; // der Fahrer lehnt sich in die Kurve
    } else {
      const yaw0 = r.camH + r.blickX, hoch = 0.27 + r.blickY - (FAHR[r.kfz].kette ? clamp(r.nick, 0, 0.9) * 0.55 : 0), // bergauf tiefer: So sieht man Glättbrett und Rillen statt des Dachs
         zd = (6.1 + Math.min(r.v, 32) * 0.055) * (FAHR[r.kfz].zd || FAHR.s) * (S3.camera.aspect < 1 ? 1.35 : 1), ch = Math.cos(hoch), tx = r.x, ty = r.y + (FAHR[r.kfz].zielY || 1.25), tz = r.z, W = this.um.eck.filter((o) => o.hart && o.w > 5 && Math.hypot(o.x - tx, o.z - tz) < zd + (o.w + o.d) / 2);
      C.d += (zd - C.d) * (k >= 1 ? 1 : k); const X = (t, y) => tx - Math.cos(y) * ch * t - Math.sin(y) * 1.15 * t / zd, Z = (t, y) => tz - Math.sin(y) * ch * t + Math.cos(y) * 1.15 * t / zd;
      const weit = (y) => { for (let t = 2; t < C.d; t += 0.5) { const x = X(t, y), z = Z(t, y); if (W.some((o) => pointInRect(o, x, z, 0.35))) return Math.max(2.2, t - 0.5); } return C.d; };
      // Wand im Rücken: zur freieren Seite schwenken (r.schw), erst dann näher heran und etwas höher
      let ziel = 0, gut = weit(yaw0); if (gut < C.d * 0.85) for (const q of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.3, -1.3]) { const d = weit(yaw0 + q) - Math.abs(q) * 0.8 - (q * (r.schw || 0) < 0 ? 1 : 0); if (d > gut + 0.3) { gut = d; ziel = q; } }
      r.schw = k >= 1 ? ziel : (r.schw || 0) + (ziel - (r.schw || 0)) * Math.min(1, k * 0.6); const yaw = yaw0 + r.schw, fx = Math.cos(yaw), fz = Math.sin(yaw), dd = weit(yaw);
      C.x = X(dd, yaw); C.z = Z(dd, yaw); const y = Math.max(ty + Math.sin(hoch) * dd + 0.55 + Math.max(0, C.d - dd) * 0.3, this.hoch(C.x, C.z) + 0.7); C.y = k >= 1 ? y : C.y + (y - C.y) * Math.min(1, k * 2.4); C.zx = tx + fx * 2.5; C.zy = ty + 0.25; C.zz = tz + fz * 2.5;
    }
    c.x = r.x; c.z = r.z; c.y = r.y + 1; c.yaw = r.camH + Math.PI / 2; c.dist = 10; c.pitch = 0.2;
  },
  kamera() {
    const r = Ride.r, C = r.cam, cam = S3.camera; cam.position.set(C.x, C.y, C.z);
    if (r.fp) { cam.rotation.set(C.nick + C.blick, Math.atan2(-Math.cos(C.yaw), -Math.sin(C.yaw)), -C.roll, 'YXZ'); } else cam.lookAt(C.zx, C.zy, C.zz);
    cam.near = r.fuss ? 0.3 : 0.8; cam.far = CURMAP ? 46000 : 26000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); S3.sky.position.copy(cam.position); S3.stars.position.copy(cam.position);
  },
  // Umsehen: Maus oder Finger ziehen (Ride.pdown … leiten weiter)
  pdown(e) { if (e.pointerType === 'touch' && Ride.pad) Ride.pad.hidden = false; this.schau = { id: e.pointerId, x: e.clientX, y: e.clientY }; },
  pmove(e) { const s = this.schau, r = Ride.r; if (!s || s.id !== e.pointerId || !r) return; r.blickX += (e.clientX - s.x) * 0.0045 * (r.fp ? 1 : 1.2); r.blickX = r.fp ? clamp(r.blickX, -2.2, 2.2) : Math.atan2(Math.sin(r.blickX), Math.cos(r.blickX)); r.blickY = clamp(r.blickY + (e.clientY - s.y) * 0.003 * (r.fp ? -1 : 1), r.fp ? -0.8 : -0.25, r.fp ? 0.7 : 1); s.x = e.clientX; s.y = e.clientY; r.blickT = 1.4; },
  pup(e) { if (this.schau && this.schau.id === e.pointerId) this.schau = null; },

  // Schnee- und Staubfahne, Spritzwasser
  fahne(r, dt) {
    if (r.luft || r.fall > 0.6) return; if (r.kfz === 'raupe') { Raupe.fahne(r, dt); return; } const U = r.U, sl = Math.min(1, Math.abs(r.w) / 4) + (r.gas > 0.5 && r.v < 5 ? 0.5 : 0); if (!U.staub && !U.wasser) return;
    let n = (Math.min(1, r.v / 16) * (U.tief ? 70 : U.wasser ? 60 : S3.G.season === 'winter' ? 26 : 16) + sl * 45) * dt * (S3.Q.powder === false ? 0.4 : 1); if (r.v < 1 && r.gas < 0.5) return; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    const c = Math.cos(r.h), s = Math.sin(r.h), K = FAHR[r.kfz], W = S3.G.season === 'winter';
    for (; n > 0; n--) {
      const vorn = (U.tief || U.wasser) && Math.random() < 0.35, seite = Math.random() < 0.5 ? -1 : 1, a = vorn ? 0.9 : K.lang[1] - 0.3, b = seite * (vorn ? 0.5 : Math.random() * 0.45), q = vorn ? 1.5 + Math.random() * 2.5 : (Math.random() - 0.5) * 2, v = r.u * (vorn ? 0.45 : 0.12) - (r.gas > 0.4 ? 2 : 0);
      S3.emit('soft', { x: r.x + c * a - s * b, y: r.y + 0.12, z: r.z + s * a + c * b, vx: c * v - s * seite * q - s * r.w * 0.5, vz: s * v + c * seite * q + c * r.w * 0.5, vy: (W || U.wasser ? 1.4 + Math.random() * 2.2 : 0.5 + Math.random() * 0.9) * (0.5 + Math.min(1, r.v / 14)),
        life: U.staub && !W ? 1.1 : 0.7, max: U.staub && !W ? 1.1 : 0.8, size: 0.25 + Math.random() * 0.5, grow: U.staub && !W ? 2.2 : 1.5, col: U.staub || [0.85, 0.9, 0.95], g: W || U.wasser ? -6 : -0.6, drag: 0.94 });
    }
  },
  wolke(r, n) { const f = r.U.staub || (r.U.wasser ? [0.85, 0.9, 0.95] : [0.6, 0.55, 0.45]); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; S3.emit('soft', { x: r.x + Math.cos(a) * 0.7, y: r.y + 0.1, z: r.z + Math.sin(a) * 0.7, vx: r.vx * 0.3 + Math.cos(a) * v, vy: 0.8 + Math.random() * 2, vz: r.vz * 0.3 + Math.sin(a) * v, life: 0.8, max: 0.8, size: 0.4 + Math.random() * 0.5, grow: 1.8, col: f, g: -4, drag: 0.93 }); } },
  // Spuren im Boden: Ring aus flachen Vierecken je Kufe, Raupe oder Reifen
  spurNetz(k) {
    const n = (k.sn = 420), B = (k.sb = k.art === 'skidoo' ? [[-0.55, 0.1], [0.55, 0.1], [0, 0.6]] : k.wagen ? [[-FZ[k.art].spur, 0.19], [FZ[k.art].spur, 0.19]] : [[-0.47, 0.22], [0.47, 0.22]]), g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n * B.length; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * B.length * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * B.length * 16), 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
    k.spur = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); k.spur.frustumCulled = false; k.spur.renderOrder = 2; S3.root.add(k.spur); k.si = 0; k.sl = null;
  },
  spurLos() { if (this.k) this.k.sl = null; },
  spurZug(r) {
    if (this.k.ketten) { Raupe.spurZug(r, this.k); return; } const k = this.k, c = Math.cos(r.h), n = Math.sin(r.h), rut = Math.abs(r.w) > 1.2 || (r.hand && r.v > 2), al = r.luft || r.fall > 0 ? 0 : r.U.spur ? 0.3 * r.U.spur : rut ? 0.28 : 0; if (!al) { k.sl = null; return; }
    if (k.sl && Math.hypot(r.x - k.sl.x, r.z - k.sl.z) < 0.55) return; const hint = FAHR[r.kfz].lang[1] * 0.7, W = S3.G.season === 'winter', f = W ? [0.05, 0.085, 0.15] : r.U.spur ? [0.035, 0.03, 0.014] : [0.006, 0.006, 0.006];
    const P = k.sb.map(([q, b]) => [q - b / 2, q + b / 2].map((s) => { const x = r.x + c * hint - n * s, z = r.z + n * hint + c * s; return [x, this.flaeche(x, z, r.y + 0.4) + r.heb + 0.025, z]; }));
    if (k.sl && Math.hypot(r.x - k.sl.x, r.z - k.sl.z) < 6) {
      const p = k.spur.geometry.attributes.position, q = k.spur.geometry.attributes.color, N = k.sn;
      k.sb.forEach((_, j) => { const i = (j * N + k.si) * 4, a = al * (W && j === 2 ? 0.7 : 1); [k.sl.P[j][0], k.sl.P[j][1], P[j][0], P[j][1]].forEach((v, m) => { p.setXYZ(i + m, ...v); q.setXYZW(i + m, ...f, m < 2 ? k.sl.a[j] : a); }); k.sa = k.sa || []; k.sa[j] = a; p.addUpdateRange(i * 3, 12); q.addUpdateRange(i * 4, 16); });
      p.needsUpdate = q.needsUpdate = true; k.si = (k.si + 1) % N;
    }
    k.sl = { x: r.x, z: r.z, P, a: k.sb.map((_, j) => (k.sa && k.sa[j]) || 0) };
  },
  // Scheinwerfer: Die Lichtrechnung steckt in allen beleuchteten Materialien (lampe in scene.js), sie trifft also auch Hecken, Häuser und Bäume
  lichtTick(r) {
    const k = this.k, n = S3.night || 0, U = S3.sunU, c = Math.cos(r.h), s = Math.sin(r.h), Q = FAHR[r.kfz], v = Math.sin(r.nick) + (Q.lampeV || -0.05), a = r.fall > 0 ? 0 : 1;
    for (const q of k.schein) q.material.opacity = 0.15 + n * 0.75; for (const q of k.rueck) q.material.opacity = r.bre > 0.2 && !r.rueck ? 0.95 : n * 0.5;
    if (k.blink) Raupe.licht(r, k, n); const vo = Q.lampe || 1.2; U.uLampP.value.set(r.x + c * vo, r.y + (Q.lampeY || 1), r.z + s * vo, n > 0.05 ? n * a * (Q.hell || 1.5) : 0); U.uLampD.value.set(c, v, s).normalize();
  },

  hud(force) {
    const r = Ride.r, now = performance.now(), b = Ride.bar; if (!b || !r || (!force && now - (this.hudAt || 0) < 120)) return; this.hudAt = now;
    const bh = b.offsetHeight; if (bh && bh !== Ride.barH) { Ride.barH = bh; document.documentElement.style.setProperty('--rideh', bh + 'px'); }
    const F = r.fuss || r; b.querySelector('.rd-v').textContent = Math.round(Math.abs(r.fuss ? F.v : r.u) * 3.6) + ' km/h'; b.querySelector('.rd-t').textContent = (F.km / 1000).toFixed(1).replace('.', ',') + ' km'; b.querySelector('.rd-h').textContent = fmtNum(Math.round(F.y)) + ' m';
  },

  // ---------- Ton ----------
  // Motor: Sägezahn in Zündfrequenz, Rechteck eine Oktave tiefer, dazu Ansauggeräusch; Drehzahl wie bei einem stufenlosen Getriebe: steigt mit dem Gas, kaum mit dem Tempo
  tonBau() {
    const ac = Sound.ctx; if (!ac) return null; if (this.T && this.T.ac === ac) return this.T;
    const aus = ac.createGain(), tp = ac.createBiquadFilter(), g = (v, z) => { const q = ac.createGain(); q.gain.value = v; q.connect(z); return q; }; aus.gain.value = 0; aus.connect(ac.destination); tp.type = 'lowpass'; tp.frequency.value = 500; tp.Q.value = 0.8; tp.connect(aus);
    const osz = (type, v) => { const o = ac.createOscillator(); o.type = type; o.connect(g(v, tp)); o.start(); return o; }, a = osz('sawtooth', 0.5), b = osz('square', 0.3), c = osz('sawtooth', 0.22);
    const n = ac.sampleRate * 2, bu = ac.createBuffer(1, n, ac.sampleRate), d = bu.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const rau = (f, q, z) => { const s = ac.createBufferSource(); s.buffer = bu; s.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const v = g(0, z); s.connect(bp); bp.connect(v); s.start(0, Math.random()); return { f: bp, g: v }; };
    return (this.T = { ac, aus, tp, a, b, c, an: rau(420, 0.8, aus), roll: rau(700, 0.5, ac.destination), rut: rau(1500, 1.1, ac.destination), t: 0, still: true });
  },
  ton(r) {
    if (!r || !Sound.on || !Sound.ctx || Sound.ctx.state !== 'running' || document.hidden) { const T = this.T; if (T && !T.still) { T.still = true; for (const q of [T.aus, T.an.g, T.roll.g, T.rut.g, ...(T.raupe ? [T.raupe.aus] : [])]) q.gain.setTargetAtTime(0, T.ac.currentTime, 0.08); } this.drehzahl(r); return; }
    const T = this.tonBau(), K = FAHR[r.kfz], n = T.ac.currentTime; this.drehzahl(r); if (!T.still && n - T.t < 0.03) return; T.t = n; T.still = false; if (T.raupe || r.kfz === 'raupe') Raupe.ton(r, T, n); const f = r.rpm / 60 * K.dreh[2], x = (r.rpm - K.dreh[0]) / (K.dreh[1] - K.dreh[0]), last = r.gas, set = (p, v, t = 0.05) => p.setTargetAtTime(v, n, t);
    set(T.a.frequency, f * 1.0); set(T.b.frequency, f * 0.5); set(T.c.frequency, f * 2.02); set(T.tp.frequency, 260 + 1500 * x * (0.5 + 0.5 * last)); const eigen = r.kfz === 'raupe' ? 0 : 1; set(T.aus.gain, eigen * (0.045 + 0.05 * x + 0.05 * last) * (r.fp ? 1 : 0.8) * (K.leise || 1)); set(T.an.g.gain, eigen * (0.25 * last * x + 0.03) * (K.leise || 1)); set(T.an.f.frequency, 300 + 900 * x);
    const boden = r.luft || r.fall > 0 ? 0 : 1, v = Math.min(1, r.v / 25); set(T.roll.g.gain, 0.05 * v * r.U.laut * boden); set(T.roll.f.frequency, 350 + 900 * v); set(T.rut.g.gain, boden * Math.min(1, Math.max(0, Math.abs(r.w) - 0.6) / 4 + (r.bre * Math.min(1, r.v / 8)) * 0.35) * (r.U.staub ? 0.05 : 0.04)); set(T.rut.f.frequency, r.grund === 'asphalt' ? 1900 : 900);
  },
  drehzahl(r) { if (!r) return; const K = FAHR[r.kfz], [lo, hi] = K.dreh, v = clamp((Math.abs(r.u) + (K.kette ? Math.abs(r.gier) * 3 : 0)) / (K.vmax || 28), 0, 1), z = lo + (hi - lo) * clamp(r.gas * (0.62 + 0.38 * v) + (1 - r.gas) * v * 0.5 + (r.rueck ? 0.25 : 0) + (r.luft && r.gas > 0.3 ? 0.2 : 0), 0, 1); r.rpm = r.rpm ? r.rpm + (z - r.rpm) * (K.kette ? 0.045 : 0.1) : lo; r.rpm += (Math.random() - 0.5) * (K.kette ? 3 : 50); // der große Diesel dreht träge und gleichmäßig
   },
  knall(s) { if (s > 0.5) Sound.play('boom'); else if (Sound.on && s > 0.12) Sound.noise(0.18, 0.18 * s + 0.04, 320); },
};
