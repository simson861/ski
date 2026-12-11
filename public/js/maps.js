'use strict';
// Echte Gebiete: Kartendaten laden und aufbereiten (Höhen, Wald, Wasser, Tal, Gebäude, Straßen, Lifte)

const Maps = {
  index: null, cache: {},
  async list() {
    if (this.index) return this.index;
    // Version: sonst liefert der Browser-Cache nach einem Update die alte Gebietsliste (ohne neue Gebiete)
    try { this.index = await (await fetch('data/maps/index.json?v=' + GAME_VERSION)).json(); } catch (e) { this.index = []; }
    return this.index;
  },
  get(id) { return this.cache[id] || null; },
  async load(id) {
    if (this.cache[id]) return this.cache[id];
    const r = await fetch('data/maps/' + id + '.json?v=' + GAME_VERSION); // Version: nach Updates keine alte Karte aus Zwischenspeichern
    if (!r.ok) throw new Error('Karte „' + id + '“ konnte nicht geladen werden.');
    return (this.cache[id] = this.prepare(await r.json()));
  },
  prepare(M) {
    const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const hq = new Uint16Array(b64(M.heights).buffer), n = M.hn;
    M.H = new Float32Array(n * n); for (let i = 0; i < hq.length; i++) M.H[i] = hq[i] / 4;
    const N = M.mask.n, unbit = (s) => { const b = b64(s), m = new Uint8Array(N * N); for (let i = 0; i < m.length; i++) m[i] = (b[i >> 3] >> (i & 7)) & 1; return m; };
    M.forest = unbit(M.mask.forest); M.water = unbit(M.mask.water); M.rock = unbit(M.mask.rock);
    const cellM = M.world / N, put = (m, x, z, r) => {
      const i0 = Math.max(0, Math.floor((x - r) / cellM)), i1 = Math.min(N - 1, Math.floor((x + r) / cellM)), j0 = Math.max(0, Math.floor((z - r) / cellM)), j1 = Math.min(N - 1, Math.floor((z + r) / cellM));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) m[j * N + i] = 1;
    };
    const line = (m, pts, w) => { for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), st = Math.max(1, Math.ceil(L / (cellM * 0.5))); for (let q = 0; q <= st; q++) put(m, ax + (bx - ax) * q / st, az + (bz - az) * q / st, w / 2); } };
    // Flüsse in die Wassermaske, Straßen/Bahn/Gebäude in die Sperrmaske. M.lakes: nur die Wasserflächen aus OSM (Seen,
    // breite Flüsse als Fläche); M.flow (unten): als Linie eingetragene Flüsse ab 6 m
    M.lakes = M.water.slice();
    for (const r of M.rivers) if (r.w >= 6) line(M.water, r.p, r.w);
    M.built = new Uint8Array(N * N);
    for (const [x, z, w, d] of M.buildings) put(M.built, x, z, Math.max(w, d) / 2 + 2);
    // Straßen und Gleise als Segmente in einem 100-m-Raster (genaue Abstandsprüfung)
    const GS = 100, gn = Math.ceil(M.world / GS);
    M.segGrid = { GS, gn, cells: new Map() };
    const addSeg = (ax, az, bx, bz, hw) => {
      const sg = [ax, az, bx, bz, hw];
      for (let j = Math.max(0, Math.floor((Math.min(az, bz) - hw - 12) / GS)); j <= Math.min(gn - 1, Math.floor((Math.max(az, bz) + hw + 12) / GS)); j++)
        for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - hw - 12) / GS)); i <= Math.min(gn - 1, Math.floor((Math.max(ax, bx) + hw + 12) / GS)); i++) {
          const key = j * gn + i; let c = M.segGrid.cells.get(key); if (!c) M.segGrid.cells.set(key, (c = [])); c.push(sg);
        }
    };
    for (const r of M.roads) for (let k = 0; k < r.p.length - 1; k++) addSeg(r.p[k][0], r.p[k][1], r.p[k + 1][0], r.p[k + 1][1], r.w / 2);
    for (const r of M.rails) for (let k = 0; k < r.length - 1; k++) addSeg(r[k][0], r[k][1], r[k + 1][0], r[k + 1][1], 4);
    // Talboden: wenig über dem tiefsten Punkt der Umgebung (ca. 1 km) und eher flach
    const cell = M.world / (n - 1), rad = Math.max(2, Math.round(900 / cell)), tmp = new Float32Array(n * n), lo = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = Infinity; for (let q = Math.max(0, i - rad); q <= Math.min(n - 1, i + rad); q++) m = Math.min(m, M.H[j * n + q]); tmp[j * n + i] = m; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = Infinity; for (let q = Math.max(0, j - rad); q <= Math.min(n - 1, j + rad); q++) m = Math.min(m, tmp[q * n + i]); lo[j * n + i] = m; }
    // nur Talböden auf Höhe des Hauptorts oder bei Ortschaften (keine flachen Almböden hoch oben)
    const hAt = (x, z) => M.H[Math.round(clamp(z / cell, 0, n - 1)) * n + Math.round(clamp(x / cell, 0, n - 1))];
    const towns = M.places.filter((p) => p.kind === 'town' || p.kind === 'village').map((p) => ({ x: p.x, z: p.z, y: hAt(p.x, p.z) }));
    M.valley = new Uint8Array(n * n);
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i, gx = (M.H[k + 1] - M.H[k - 1]) / (2 * cell), gz = (M.H[k + n] - M.H[k - n]) / (2 * cell);
      if (!(M.H[k] - lo[k] < 70 && Math.hypot(gx, gz) < 0.24)) continue;
      const x = i * cell, z = j * cell;
      M.valley[k] = M.H[k] < M.town.y + 150 || towns.some((p) => Math.hypot(p.x - x, p.z - z) < 700 && Math.abs(p.y - M.H[k]) < 80) ? 1 : 0;
    }
    M.towns = towns;
    M.spawn = { x: M.town.x, z: M.town.z };
    // Talfluss oder Bergbach: Ein Fluss, der irgendwo näher als 450 m an einem Ort vorbeifließt, ist ein Talfluss (Ill,
    // Alfenz, Trisanna, Donau); die übrigen sind am Berg Bergbäche. M.flow: 1 = Talfluss, 2 = möglicher Bergbach
    const nearTown = (r) => r.p.some(([x, z]) => Math.hypot(x - M.town.x, z - M.town.z) < 450 || towns.some((t) => Math.hypot(t.x - x, t.z - z) < 450));
    M.flow = new Uint8Array(N * N);
    for (const r of M.rivers) r.valley = nearTown(r);
    const lineV = (m, pts, w, v) => { for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), st = Math.max(1, Math.ceil(L / (cellM * 0.5))); for (let q = 0; q <= st; q++) { const x = ax + (bx - ax) * q / st, z = az + (bz - az) * q / st, rr = w / 2, i0 = Math.max(0, Math.floor((x - rr) / cellM)), i1 = Math.min(N - 1, Math.floor((x + rr) / cellM)), j0 = Math.max(0, Math.floor((z - rr) / cellM)), j1 = Math.min(N - 1, Math.floor((z + rr) / cellM)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (m[j * N + i] !== 1) m[j * N + i] = v; } } };
    for (const r of M.rivers) if (r.w >= 6) lineV(M.flow, r.p, r.w, r.valley ? 1 : 2);
    return M;
  },
  // Abfragen auf den Masken (Weltkoordinaten)
  maskAt(M, m, x, z) { const N = M.mask.n, i = Math.floor(x / M.world * N), j = Math.floor(z / M.world * N); return i < 0 || j < 0 || i >= N || j >= N ? 0 : m[j * N + i]; },
  // liegt (x, z) auf einer Straße oder einem Gleis (plus Abstand pad)?
  // minW: nur Straßen ab dieser Breite (z. B. 8 = Landesstraße), Gleise zählen immer
  onRoad(M, x, z, pad = 0, minW = 0) {
    const g = M.segGrid, i = Math.floor(x / g.GS), j = Math.floor(z / g.GS);
    if (i < 0 || j < 0 || i >= g.gn || j >= g.gn) return false;
    const c = g.cells.get(j * g.gn + i);
    if (c) for (const [ax, az, bx, bz, hw] of c) if (hw * 2 >= minW && distSeg(x, z, ax, az, bx, bz)[0] < hw + pad) return true;
    return false;
  },
  // nächstes Straßen- oder Gleisstück an (x, z): [ax, az, bx, bz, halbe Breite] oder null (Parameter wie onRoad)
  roadSeg(M, x, z, pad = 0, minW = 0) {
    const g = M.segGrid, i = Math.floor(x / g.GS), j = Math.floor(z / g.GS);
    if (i < 0 || j < 0 || i >= g.gn || j >= g.gn) return null;
    let best = null, bd = Infinity;
    for (const sg of g.cells.get(j * g.gn + i) || []) { const d = distSeg(x, z, sg[0], sg[1], sg[2], sg[3])[0]; if (sg[4] * 2 >= minW && d < sg[4] + pad && d < bd) { bd = d; best = sg; } }
    return best;
  },
  // Geländehöhe der Kartendaten (bilinear)
  hAt(M, x, z) {
    const n = M.hn, fx = clamp(x / M.world * (n - 1), 0, n - 1.001), fz = clamp(z / M.world * (n - 1), 0, n - 1.001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, H = M.H;
    return (H[j * n + i] * (1 - tx) + H[j * n + i + 1] * tx) * (1 - tz) + (H[(j + 1) * n + i] * (1 - tx) + H[(j + 1) * n + i + 1] * tx) * tz;
  },
  // Bergbach statt Fluss im Tal: außerhalb des Talbodens und deutlich über dem Ort (die Donau in Engstellen bleibt ein Fluss)
  streamUp(M, x, z) { return !this.valleyAt(M, x, z) && this.hAt(M, x, z) > M.town.y + 60; },
  valleyAt(M, x, z) { const n = M.hn, i = Math.round(x / M.world * (n - 1)), j = Math.round(z / M.world * (n - 1)); return i < 0 || j < 0 || i >= n || j >= n ? 0 : M.valley[j * n + i]; },
};
