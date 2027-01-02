'use strict';
// Echte Gebiete: Kartendaten laden und aufbereiten (Höhen, Wald, Wasser, Tal, Gebäude, Straßen, Lifte)

// Straßen im feinen Gelände (Maps.strEben): Querneigung, Anteil des Einschnitts bis zur Talseite, höchstens so viele Meter tiefer als die Mitte
const EBEN = { quer: 0.02, tief: 0.85, max: 2.5 };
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
    const M = this.prepare(await r.json());
    // Boden und Grün der Orte (boden.js): eigene Datei, nur Bild – fehlt sie (offline), geht es ohne weiter
    if (M.bodenV && this.bodenPrep) try { const b = await fetch('data/maps/' + id + '.boden?v=' + M.bodenV); if (b.ok && !/html/.test(b.headers.get('content-type') || '')) this.bodenPrep(M, new Uint8Array(await b.arrayBuffer())); } catch (e) { M.boden = null; }
    return (this.cache[id] = M);
  },
  prepare(M) {
    const b64 = (s) => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a; };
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
    // Feldwege (M.tracks, nur Bild: Bodentextur, Straßenband, keine Begleit- und Füllbäume darauf): eigenes Raster, die
    // Simulation kennt sie nicht
    if (WEG_OHNE[M.id] && M.tracks) M.tracks = M.tracks.filter((t) => { const n = t.length; return !WEG_OHNE[M.id].some(([x, z]) => Math.hypot((t[1] + t[n - 2]) / 2 - x, (t[2] + t[n - 1]) / 2 - z) < 6); });
    M.trackGrid = { GS, gn, cells: new Map() };
    for (const t of M.tracks || []) for (let k = 3; k + 1 < t.length; k += 2) {
      const sg = [t[k - 2], t[k - 1], t[k], t[k + 1], TRACK_W / 2];
      for (let j = Math.max(0, Math.floor((Math.min(sg[1], sg[3]) - 9) / GS)); j <= Math.min(gn - 1, Math.floor((Math.max(sg[1], sg[3]) + 9) / GS)); j++)
        for (let i = Math.max(0, Math.floor((Math.min(sg[0], sg[2]) - 9) / GS)); i <= Math.min(gn - 1, Math.floor((Math.max(sg[0], sg[2]) + 9) / GS)); i++) {
          const key = j * gn + i; let c = M.trackGrid.cells.get(key); if (!c) M.trackGrid.cells.set(key, (c = [])); c.push(sg);
        }
    }
    // Talboden: wenig über dem tiefsten Punkt der Umgebung (ca. 1 km) und eher flach
    const cell = M.world / (n - 1), rad = Math.max(2, Math.round(900 / cell)), tmp = new Float32Array(n * n), lo = new Float32Array(n * n);
    // gleitendes Minimum über 2 · rad + 1 Werte ab Stelle o im Abstand d: das Minimum bleibt, bis es aus dem Fenster fällt oder ein kleineres kommt
    const gleit = (A, B, o, d) => { let at = -1, m = Infinity; for (let i = 0; i < n; i++) { const a = Math.max(0, i - rad), b = Math.min(n - 1, i + rad); if (at < a) { m = Infinity; for (let q = a; q <= b; q++) if (A[o + q * d] <= m) { m = A[o + q * d]; at = q; } } else if (A[o + b * d] <= m) { m = A[o + b * d]; at = b; } B[o + i * d] = m; } };
    for (let j = 0; j < n; j++) gleit(M.H, tmp, j * n, 1);
    for (let i = 0; i < n; i++) gleit(tmp, lo, i, n);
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
    // Orte weiter oben (Stuben, Alpe Rauz, Zürs …) haben meist Parkplätze und Talstationen, liegen aber nicht im
    // Talgrund: Um jeden Ort mit Straße und einigen Häusern zählt das nicht zu steile Gelände auf etwa seiner Höhe
    // ebenfalls als Talboden (Dörfer 450 m, Weiler 300 m Umkreis), soweit es höchstens 120 m von Häusern oder Straßen
    // entfernt ist (folgt der Ortschaft statt eines Kreises). Almen ohne Straße (Idalpe, Maisäße) bleiben Berg.
    // Häuser und Straßen als Rasterzellen; „in der Nähe“ = Zelle im Umkreis m (plus halbe Zelle wegen des Rasters)
    const gi = (v) => Math.min(n - 1, Math.max(0, Math.round(v / cell))), sB = new Uint16Array(n * n), sR = new Uint8Array(n * n);
    for (const b of M.buildings) sB[gi(b[1]) * n + gi(b[0])]++;
    for (const r of M.roads) for (let k = 0; k < r.p.length - 1; k++) {
      const a = r.p[k], b = r.p[k + 1], st = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / cell));
      for (let q = 0; q <= st; q++) sR[gi(a[1] + (b[1] - a[1]) * q / st) * n + gi(a[0] + (b[0] - a[0]) * q / st)] = 1;
    }
    const around = (i, j, m, f) => {
      const rr = m / cell + 0.5, ri = Math.floor(rr);
      for (let q = Math.max(0, j - ri); q <= Math.min(n - 1, j + ri); q++) for (let o = Math.max(0, i - ri); o <= Math.min(n - 1, i + ri); o++)
        if ((o - i) * (o - i) + (q - j) * (q - j) <= rr * rr && f(q * n + o)) return true;
      return false;
    };
    for (const p of M.places) {
      const big = p.kind === 'town' || p.kind === 'village';
      if (!big && p.kind !== 'hamlet') continue;
      const pi = gi(p.x), pj = gi(p.z);
      let nb = 0; around(pi, pj, 250, (k) => { nb += sB[k]; return false; });
      if (nb < 8 || !around(pi, pj, 120, (k) => sR[k])) continue;
      const y = hAt(p.x, p.z), R = big ? 450 : 300, dy = big ? 60 : 40, r = Math.ceil(R / cell);
      for (let j = Math.max(1, pj - r); j <= Math.min(n - 2, pj + r); j++) for (let i = Math.max(1, pi - r); i <= Math.min(n - 2, pi + r); i++) {
        const k = j * n + i;
        if (M.valley[k] || Math.hypot(i * cell - p.x, j * cell - p.z) > R || Math.abs(M.H[k] - y) > dy) continue;
        const gx = (M.H[k + 1] - M.H[k - 1]) / (2 * cell), gz = (M.H[k + n] - M.H[k - n]) / (2 * cell);
        if (Math.hypot(gx, gz) < 0.3 && around(i, j, 120, (q) => sB[q] || sR[q])) M.valley[k] = 1;
      }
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
    if (M.fels) this.felsPrep(M); else this.cliffPrep(M); // echte Konturen ersetzen die geschätzten Wände
    return M;
  },
  // Felsen nach dem amtlichen Geländemodell (M.fels, tools/maps/build.js --konturen): je Rasterfeld mit Fels und einem Ring
  // darum die Abweichung des echten Geländes vom 50-m-Raster in feinen Stufen. th() zählt sie dazu (felsRes), damit gelten die
  // Konturen für Simulation und Grafik; das Raster selbst bleibt unverändert (Baumliste, Grundstückspreise, alte Spielstände).
  // Ergebnis M.fels: cell (Feld → Anfang in v, −1 = kein Fels), r (Teile je Feldseite), v (Meter), cl (Klasse 1 Flusslauf, 2 Rand, 3 und 4 Fels),
  // sag (Meter je Rasterpunkt, um die das grobe Netz unter die Felsen sinkt), near (Felder in der Nähe: dort zeichnet
  // S3.meshHeight linear, damit die Ränder zusammenpassen)
  felsPrep(M) {
    const F = M.fels; if (F.cell) return;
    const nc = M.hn - 1, bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };
    const code = bytes(F.c), D = bytes(F.d), cell = new Int32Array(nc * nc).fill(-1), r = new Uint8Array(nc * nc), cl = new Uint8Array(nc * nc), list = [];
    let len = 0; for (let k = 0; k < nc * nc; k++) { const c = code[k >> 1] >> (k & 1) * 4 & 15; if (!c) continue; cl[k] = c; r[k] = FELS_R[c]; cell[k] = len; len += (r[k] + 1) ** 2; list.push(k); }
    let v = new Float32Array(len); const V = new Int32Array(33 * 33); let p = 0, acc = 0, nb = 0; // acc: die nächsten nb Bits, linksbündig
    for (const k of list) {
      const n = r[k] + 1, o0 = cell[k]; let mean = 4;
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
        const o = b * n + a, L = a ? V[o - 1] : 0, U = b ? V[o - n] : 0, UL = a && b ? V[o - n - 1] : 0, pr = !a ? U : !b ? L : UL >= Math.max(L, U) ? Math.min(L, U) : UL <= Math.min(L, U) ? Math.max(L, U) : L + U - UL;
        let rk = 0; while (rk < 12 && 1 << rk + 1 < mean) rk++;
        while (nb <= 24) { acc |= D[p++] << 24 - nb; nb += 8; }
        let z = Math.clz32(~acc), m = rk; // Einsen bis zur ersten Null (ab 24: 16 Bits am Stück), dann m Bits
        if (z < 24) { acc <<= z + 1; nb -= z + 1; } else { acc <<= 24; nb -= 24; z = 0; m = 16; }
        if (m) { while (nb <= 24) { acc |= D[p++] << 24 - nb; nb += 8; } z = z << m | acc >>> 32 - m; acc <<= m; nb -= m; }
        mean += (z * 1.4 + 0.6 - mean) * 0.125;
        V[o] = pr + (z & 1 ? -(z + 1) / 2 : z / 2); v[o0 + o] = V[o] * F.q;
      }
    }
    // Felder unter Straßen feiner machen, damit strEben die Fahrbahn dort einebnen kann: unter Landes- und Bundesstraßen auch Felder ohne feine Daten
    // (Abweichung 0), sonst die groben am Fluss auf 8 Teile, und wo es neben der Fahrbahn steil abbricht, auf 16
    for (const k of list) felsEdge({ nc, r, cell, v }, k); // vor dem Verfeinern: danach passen die Ränder von selbst zusammen
    const cs = M.world / nc, auf = new Map();
    const steil = (k) => { const n = r[k] + 1, o = cell[k]; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const q = o + b * n + a; if ((a && a < n - 1 && Math.abs(v[q - 1] + v[q + 1] - 2 * v[q]) > 1.2) || (b && b < n - 1 && Math.abs(v[q - n] + v[q + n] - 2 * v[q]) > 1.2)) return true; } return false; };
    for (const w of this.strNetz(M).W) for (let i = 0; i < w.q.length - 1; i++) {
      const [a, b] = [w.q[i], w.q[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.ceil(l / 4), dx = (b[0] - a[0]) / l * 8, dz = (b[1] - a[1]) / l * 8;
      for (let t = 0; t <= n; t++) for (const e of [-1, 0, 1]) {
        const x = Math.floor((lerp(a[0], b[0], t / n) - dz * e) / cs), z = Math.floor((lerp(a[1], b[1], t / n) + dx * e) / cs), k = z * nc + x;
        if (x < 2 || z < 2 || x >= nc - 2 || z >= nc - 2 || (auf.get(k) >= (w.a ? 1 : 0))) continue; const alt = w.a ? r[k] > 8 ? 0 : r[k] && steil(k) ? 16 : r[k] === 8 || (!r[k] && w.a < 3) ? 0 : 8 : 0; if (!r[k] && !alt) continue; auf.set(k, Math.max(alt, auf.get(k) || 0));
      }
    }
    // kleine Straßen und Feldwege: feine Punkte auch dort, wo die Fahrbahn an den Linien des 50-m-Rasters knickt, und am Fluss statt der groben
    for (const w of this.strNetz(M).W) if (w.a < 3) {
      const X = []; let rest = 0; for (let i = 0; i < w.q.length - 1; i++) { const [a, b] = [w.q[i], w.q[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; rest < l; rest += 5) X.push([lerp(a[0], b[0], rest / l), lerp(a[1], b[1], rest / l)]); rest -= l; }
      const Y = X.map(([x, z]) => this.hAt(M, x, z)), feld = ([x, z]) => { const i = Math.floor(x / cs), j = Math.floor(z / cs), k = j * nc + i; if (i < 2 || j < 2 || i >= nc - 2 || j >= nc - 2 || r[k] > 4 || auf.get(k) >= 8) return; auf.set(k, 8); };
      // quer zum Hang: Dort schneidet strEben die Straße ins Gelände ein, das geht nur mit feinen Punkten (sonst bliebe ein Damm, strBank)
      X.forEach((p, i) => { const a = X[Math.max(0, i - 1)], b = X[Math.min(X.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * (w.hw + 2), nz = (b[0] - a[0]) / l * (w.hw + 2), q = Math.abs(this.hAt(M, p[0] + nx, p[1] + nz) - this.hAt(M, p[0] - nx, p[1] - nz)) / (2 * w.hw + 4); if (q > (w.a ? 0.08 : 0.14)) { feld(p); feld([p[0] + nx, p[1] + nz]); feld([p[0] - nx, p[1] - nz]); } });
      X.forEach((p, i) => { if (r[Math.floor(p[1] / cs) * nc + Math.floor(p[0] / cs)] === 4) feld(p); let m = 0, n = 0; for (let k = -3; k <= 3; k++) { const q = Math.min(i, X.length - 1 - i); if (Math.abs(k) <= q) { m += Y[i + k]; n++; } } if (Math.abs(Y[i] - m / n) > (w.a ? 0.25 : 0.32)) for (let k = Math.max(0, i - 4); k <= Math.min(X.length - 1, i + 4); k++) feld(X[k]); });
    }
    // ringsum mindestens ein grobes Feld: Nur dann lässt sich das Geländenetz an allen vier Ecken unter die Straße absenken (sag)
    for (const k of [...auf.keys()]) for (const d of [-nc - 1, -nc, 1 - nc, -1, 1, nc - 1, nc, nc + 1]) if (!r[k + d] && !auf.has(k + d)) auf.set(k + d, 4);
    for (const [k, n] of auf) if (n) len += (n + 1) ** 2;
    const u = new Float32Array(len); u.set(v); let ende = v.length; v = u;
    for (const [k, n] of auf) if (n) {
      const m = r[k], o = cell[k], c = (cell[k] = ende); ende += (n + 1) ** 2; r[k] = n; if (!m) { cl[k] = n > 4 ? 2 : 1; list.push(k); continue; } if (n > 8 && cl[k] < 3) cl[k] = 2;
      for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = a * m / n, y = b * m / n, i = Math.min(m - 1, Math.floor(x)), j = Math.min(m - 1, Math.floor(y)), q = o + j * (m + 1) + i; v[c + b * (n + 1) + a] = lerp(lerp(v[q], v[q + 1], x - i), lerp(v[q + m + 1], v[q + m + 2], x - i), y - j); }
    }
    list.sort((a, b) => a - b);
    const G = (M.fels = { nc, cs, cell, r, cl, v, list });
    this.strEben(M);
    // Absenkung des groben Netzes: an Rasterpunkten im Inneren so viel, dass es überall unter dem Fels liegt
    const hn = M.hn, sag = (G.sag = new Float32Array(hn * hn)), inn = new Uint8Array(hn * hn);
    for (let j = 1; j < nc; j++) for (let i = 1; i < nc; i++) if (r[(j - 1) * nc + i - 1] && r[(j - 1) * nc + i] && r[j * nc + i - 1] && r[j * nc + i]) { inn[j * hn + i] = 1; sag[j * hn + i] = 2; }
    const senke = (k) => { // ein Feld: true, wenn noch etwas fehlte
      const i = k % nc, j = (k - i) / nc, c0 = j * hn + i, c1 = c0 + 1, c2 = c0 + hn, c3 = c2 + 1, q = r[k], st = Math.max(1, q >> 4), W0 = inn[c0], W1 = inn[c1], W2 = inn[c2], W3 = inn[c3]; let bad = false;
      for (let b = 0; b <= q; b += st) for (let a = 0; a <= q; a += st) {
        const x = a / q, y = b / q, w0 = (1 - x) * (1 - y), w1 = x * (1 - y), w2 = (1 - x) * y, w3 = x * y, res = v[cell[k] + b * (q + 1) + a];
        const s = w0 * sag[c0] + w1 * sag[c1] + w2 * sag[c2] + w3 * sag[c3], e = w0 * W0 + w1 * W1 + w2 * W2 + w3 * W3, need = Math.max(0, -res) + 1.8 * e - s; if (need <= 0.01) continue;
        const e2 = w0 * w0 * W0 + w1 * w1 * W1 + w2 * w2 * W2 + w3 * w3 * W3; if (e2 < 1e-4) continue;
        bad = true; if (W0) sag[c0] += Math.min(60, need * 1.05 * w0 / e2); if (W1) sag[c1] += Math.min(60, need * 1.05 * w1 / e2); if (W2) sag[c2] += Math.min(60, need * 1.05 * w2 / e2); if (W3) sag[c3] += Math.min(60, need * 1.05 * w3 / e2);
      }
      return bad;
    };
    let offen = list.filter((k) => { const i = k % nc, g = (k - i) / nc * hn + i; return inn[g] || inn[g + 1] || inn[g + hn] || inn[g + hn + 1]; });
    for (let it = 0; it < 40 && offen.length; it++) offen = offen.filter(senke); // die Absenkung wächst nur: Wo nichts mehr fehlt, fehlt auch später nichts
    G.near = new Uint8Array(nc * nc);
    for (const k of list) { const i = k % nc, j = (k - i) / nc; for (let b = Math.max(0, j - 1); b <= Math.min(nc - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nc - 1, i + 1); a++) G.near[b * nc + a] = 1; }
  },
  strArt(k) { return k === 'tertiary' ? 2 : k === 'secondary' ? 3 : k === 'primary' || k === 'trunk' || k === 'motorway' ? 4 : 1; },
  // Linienzug ohne Zittern: Punkte, die weniger als 0,8 m neben der Geraden liegen, fallen weg (Douglas-Peucker). Was gerade gemeint ist, wird gerade;
  // danach die Ecken runden, so weit es ohne mehr als 0,5 m Abstand geht
  strGlatt(P) {
    if (P.length < 3) return P; const an = new Uint8Array(P.length), st = [[0, P.length - 1]]; an[0] = an[P.length - 1] = 1;
    while (st.length) { const [a, b] = st.pop(); let m = -1, md = 0.8; for (let i = a + 1; i < b; i++) { const d = distSeg(P[i][0], P[i][1], P[a][0], P[a][1], P[b][0], P[b][1])[0]; if (d > md) { md = d; m = i; } } if (m > 0) { an[m] = 1; st.push([a, m], [m, b]); } }
    return this.strRund(P.filter((_, i) => an[i]));
  },
  strRund(P) {
    if (P.length < 3) return P; const Q = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const [a, b, c] = [P[i - 1], P[i], P[i + 1]], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); if (l1 < 0.5 || l2 < 0.5) { Q.push(b); continue; }
      const u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], w = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], f = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1)); if (f < 0.004) { Q.push(b); continue; }
      const d = Math.min(l1 * 0.49, l2 * 0.49, 1 / Math.sin(f / 2), 60), n = Math.max(2, Math.ceil(f / 0.11));
      for (let k = 0; k <= n; k++) { const t = k / n, p = (1 - t) * (1 - t), q = 2 * t * (1 - t), r = t * t; Q.push([p * (b[0] - u[0] * d) + q * b[0] + r * (b[0] + w[0] * d), p * (b[1] - u[1] * d) + q * b[1] + r * (b[1] + w[1] * d)]); }
    }
    Q.push(P[P.length - 1]); return Q;
  },
  // Straßennetz fürs Bild und fürs Einebnen: Straßenstücke gleicher Art, die geradeaus ineinander übergehen, bilden eine Kette und werden am Stück geglättet
  // (sonst bliebe an jeder Nahtstelle ein Knick). W: Stücke { p Karte, q geglättet, hw, a Art (0 Feldweg), n Nachbarn [Nummer, Ende] je Ende } in der
  // Reihenfolge M.roads, M.tracks; K: Ketten [[Nummer, rückwärts] …]; V: Punkt → Stücke. Die Simulation rechnet weiter mit M.roads
  strNetz(M) {
    if (M.strK) return M.strK;
    const W = []; for (const r of M.roads) W.push({ p: r.p, hw: r.w / 2, a: this.strArt(r.k) }); for (const t of M.tracks || []) { const p = []; for (let i = 1; i + 1 < t.length; i += 2) p.push([t[i], t[i + 1]]); W.push({ p, hw: TRACK_W / 2, a: 0 }); }
    const key = (q) => Math.round(q[0]) + ',' + Math.round(q[1]), V = new Map(), E = new Map(); // V: Punkte, E: Enden
    W.forEach((w, i) => { w.p.forEach((q, k) => { const s = key(q); (V.get(s) || V.set(s, []).get(s)).push([i, k]); if (!k || k === w.p.length - 1) (E.get(s) || E.set(s, []).get(s)).push([i, k ? 1 : 0]); }); w.n = [null, null]; });
    const aus = (w, e) => { const p = w.p, a = e ? p[p.length - 1] : p[0], b = (e ? p[p.length - 2] : p[1]) || a, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    for (const L of E.values()) { const C = []; for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const A = W[L[i][0]], B = W[L[k][0]]; if (A === B || Math.min(A.a, 1) !== Math.min(B.a, 1)) continue; const a = aus(A, L[i][1]), b = aus(B, L[k][1]), c = a[0] * b[0] + a[1] * b[1]; if (c < -0.8) C.push([c + Math.abs(A.a - B.a) * 0.1, L[i], L[k]]); }
      C.sort((a, b) => a[0] - b[0]); for (const [, a, b] of C) if (!W[a[0]].n[a[1]] && !W[b[0]].n[b[1]]) { W[a[0]].n[a[1]] = b; W[b[0]].n[b[1]] = a; } }
    // Ketten: von einem freien Ende aus (oder irgendwo in einem Ring) durchlaufen
    const K = [], da = new Uint8Array(W.length), geh = (i, e) => { const L = []; while (!da[i]) { da[i] = 1; L.push([i, e]); const f = W[i].n[e ? 0 : 1]; if (!f) break; [i, e] = f; } K.push(L); };
    for (const r of [0, 1]) W.forEach((w, i) => { if (da[i]) return; if (!w.n[0]) geh(i, 0); else if (!w.n[1]) geh(i, 1); else if (r) geh(i, 0); });
    // glätten und an den Nahtstellen wieder teilen; Kreuzungspunkte wandern mit, damit einmündende Straßen anschließen
    const neu = new Map(), nah = (Q, p, k0) => { let b = [k0, 0], bd = 1e9; for (let k = k0; k < Q.length - 1; k++) { const [d, t] = distSeg(p[0], p[1], Q[k][0], Q[k][1], Q[k + 1][0], Q[k + 1][1]); if (d < bd) { bd = d; b = [k, t]; } else if (bd < 4 && d > 60) break; } const [k, t] = b, q = Q[k], r = Q[k + 1]; return [k, [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]]; };
    K.sort((a, b) => Math.max(...b.map(([i]) => W[i].a)) - Math.max(...a.map(([i]) => W[i].a)) || b.length - a.length);
    for (const L of K) {
      const P = []; L.forEach(([i, e], m) => { const p = e ? W[i].p.slice().reverse() : W[i].p; P.push(...(m ? p.slice(1) : p)); });
      for (const e of [0, P.length - 1]) { const n = neu.get(key(P[e])); if (n) P[e] = n; }
      const Q = this.strGlatt(P); let k0 = 0, von = Q[0];
      for (const [i, e] of L) {
        const w = W[i], p = e ? w.p.slice().reverse() : w.p, letzt = i === L[L.length - 1][0]; let k1 = k0;
        for (let m = 1; m < p.length - 1; m++) { const s = key(p[m]); if (V.get(s).length > 1 && !neu.has(s)) { const [k, q] = nah(Q, p[m], k1); k1 = k; neu.set(s, q); } }
        const [k, bis] = letzt ? [Q.length - 2, Q[Q.length - 1]] : nah(Q, p[p.length - 1], k1), R = [von, ...Q.slice(k0 + 1, k + 1), bis].filter((q, m, A) => !m || Math.hypot(q[0] - A[m - 1][0], q[1] - A[m - 1][1]) > 0.01);
        if (R.length < 2) R.push(bis); if (!letzt) neu.set(key(p[p.length - 1]), bis); w.q = e ? R.reverse() : R; k0 = k; von = bis;
      }
    }
    return (M.strK = { M, W, V, K, key });
  },
  // Straßen im fein vermessenen Gelände einebnen: Die Punkte liegen dort 1,5 bis 12 m auseinander und tragen jede Unebenheit des Bodens in die Fahrbahn.
  // Je Kette ein Höhenprofil in Mitte und beiden Kanten, geglättet über die Fahrstrecke, danach die Punkte ringsum gerade so weit verschieben, dass
  // die Fahrbahn darauf liegt (wiederholtes Verteilen des Fehlers auf die vier Ecken). Große Straßen zuerst, kleinere schließen an. An Brücken, Gleisen und
  // am Rand zum groben Raster bleibt das Gelände, wie es ist. Gehört zur Karte: Simulation, Bild und Fahrt sehen dasselbe
  strEben(M) {
    const F = M.fels, { nc, cs, r, cell, v } = F, hn = M.hn, H = M.H, N = nc * 32 + 1, ids = new Map(), D = [], fest = []; // ids: Punkt im 1/32-Feldraster → Nummer
    const roh = (x, z) => { const fx = clamp(x / cs, 0, nc - 0.001), fz = clamp(z / cs, 0, nc - 0.001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * hn + i; return (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + hn] * (1 - tx) + H[k + hn + 1] * tx) * tz; };
    // Rasterpunkt, an dem ringsum feine Felder liegen: Nur dort lässt sich das grobe Netz absenken (sag); Punkte auf einer Feldkante ohne einen solchen bleiben fest
    const innen = (i, j) => i > 0 && j > 0 && i < nc && j < nc && r[(j - 1) * nc + i - 1] > 0 && r[(j - 1) * nc + i] > 0 && r[j * nc + i - 1] > 0 && r[j * nc + i] > 0;
    const id = (gi, gj) => { const k = gj * N + gi; let n = ids.get(k); if (n === undefined) { ids.set(k, (n = D.length)); D.push(0); const i = gi >> 5, j = gj >> 5, a = gi & 31 ? 0 : 1, b = gj & 31 ? 0 : 1; let f = 0; for (let q = j - b; q <= j; q++) for (let p = i - a; p <= i; p++) if (p < 0 || q < 0 || p >= nc || q >= nc || !r[q * nc + p]) f = 1; if (!f && (a || b) && !innen(i, j) && !(a && !b && innen(i, j + 1)) && !(b && !a && innen(i + 1, j))) f = 1; fest.push(f); } return n; };
    // Stelle: liefert die Höhe samt bisheriger Verschiebung und legt die Punkte mit ihren Gewichten in A.I, A.W ab (Anfang je Stelle in A.S, Ziel − Höhe in A.Z);
    // ix = Nummer der Stelle oder −1 außerhalb des feinen Geländes
    let A = null, ix = -1, i0 = 0;
    const nimm = (gx, gz, g) => { if (g < 1e-9) return; const k = id(gx, gz), I = A.I; for (let m = i0; m < I.length; m++) if (I[m] === k) { A.W[m] += g; return; } I.push(k); A.W.push(g); };
    // am Rand zu einem gröberen Feld liegt ein Zwischenpunkt auf der Linie zwischen dessen Punkten (felsEdge)
    const ecke = (gx, gz, g, q, n, x0, z0) => {
      const quer = gx === x0 || gx === x0 + 32, m = quer ? r[q + (gx === x0 ? -1 : 1)] : gz === z0 ? r[q - nc] : gz === z0 + 32 ? r[q + nc] : 0, S = m && m < n ? 32 / m : 0, e = S ? (quer ? gz : gx) % S : 0;
      if (!e) nimm(gx, gz, g); else if (quer) { nimm(gx, gz - e, g * (1 - e / S)); nimm(gx, gz - e + S, g * e / S); } else { nimm(gx - e, gz, g * (1 - e / S)); nimm(gx - e + S, gz, g * e / S); }
    };
    const probe = (x, z) => {
      const i = Math.floor(x / cs), j = Math.floor(z / cs), q = j * nc + i; ix = -1; if (i < 0 || j < 0 || i >= nc || j >= nc || !r[q]) return roh(x, z);
      const n = r[q], s = 32 / n, tx = x / cs - i, tz = z / cs - j, a = Math.min(n - 1, Math.floor(tx * n)), b = Math.min(n - 1, Math.floor(tz * n)), u = tx * n - a, w = tz * n - b, x0 = i * 32, z0 = j * 32, gi = x0 + a * s, gj = z0 + b * s;
      i0 = A.I.length; ecke(gi, gj, (1 - u) * (1 - w), q, n, x0, z0); ecke(gi + s, gj, u * (1 - w), q, n, x0, z0); ecke(gi, gj + s, (1 - u) * w, q, n, x0, z0); ecke(gi + s, gj + s, u * w, q, n, x0, z0);
      ix = A.S.length; A.S.push(i0); A.Z.push(0); let y = roh(x, z) + felsRes(F, q, tx, tz); for (let m = i0; m < A.I.length; m++) y += D[A.I[m]] * A.W[m]; return y;
    };
    // Flüsse und Gleise, die eine Straße kreuzt: dort stehen Brücken mit festen Höhen
    const GS = 100, kreuz = new Map(), dazu = (P, hw) => { for (let k = 0; k < P.length - 1; k++) { const [a, b] = [P[k], P[k + 1]]; for (let j = Math.floor(Math.min(a[1], b[1]) / GS); j <= Math.floor(Math.max(a[1], b[1]) / GS); j++) for (let i = Math.floor(Math.min(a[0], b[0]) / GS); i <= Math.floor(Math.max(a[0], b[0]) / GS); i++) { const g = j * 4096 + i; (kreuz.get(g) || kreuz.set(g, []).get(g)).push([a[0], a[1], b[0], b[1], hw]); } } };
    for (const e of M.rivers) if (e.w >= 6) dazu(e.p, e.w / 2 + 12);
    const br = (M.brueck || []).map((q) => [q[0] / 10, q[1] / 10, q[2] / 10, q[3] / 10]).concat(typeof BRUECK_DAZU === 'undefined' || (M.id !== 'donautal' && M.id !== 'fridingen') ? [] : BRUECK_DAZU.map((q) => (M.id === 'donautal' ? q : [...friUm(q), ...friUm([q[2], q[3]])])));
    for (const [x0, z0, x1, z1] of br) { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l * 6, nz = -(x1 - x0) / l * 6; dazu([[mx - nx, mz - nz], [mx + nx, mz + nz]], l / 2 + 4); } // quer über die Mitte jeder Brücke
    const schnitt = (a, b) => { const A = []; for (let j = Math.floor(Math.min(a[1], b[1]) / GS); j <= Math.floor(Math.max(a[1], b[1]) / GS); j++) for (let i = Math.floor(Math.min(a[0], b[0]) / GS); i <= Math.floor(Math.max(a[0], b[0]) / GS); i++) for (const q of kreuz.get(j * 4096 + i) || []) { const ux = b[0] - a[0], uz = b[1] - a[1], wx = q[2] - q[0], wz = q[3] - q[1], n = ux * wz - uz * wx; if (Math.abs(n) < 1e-9) continue; const t = ((q[0] - a[0]) * wz - (q[1] - a[1]) * wx) / n, s = ((q[0] - a[0]) * uz - (q[1] - a[1]) * ux) / n; if (t >= 0 && t <= 1 && s >= 0 && s <= 1) A.push([t, q[4]]); } return A; };
    const { W, K } = this.strNetz(M), fein = (x, z) => { const i = Math.floor(x / cs), j = Math.floor(z / cs); return i >= 0 && j >= 0 && i < nc && j < nc && r[j * nc + i] > 0; };
    for (const klasse of [3, 1, 0]) {
      A = { I: [], W: [], S: [], Z: [] }; const hub = klasse === 3 ? 6 : klasse ? 4 : 2.5; // hub: so weit wird höchstens verschoben (Pfade durch Felsen bleiben)
      for (const L of K) {
        const a = Math.max(...L.map(([i]) => W[i].a)); if ((a > 2 ? 3 : a ? 1 : 0) !== klasse) continue;
        // Querschnitte alle 3 m; Abschnitte, in denen feines Gelände liegt, mit Anlauf davor und dahinter
        const Q = [], sp = []; let rest = 0, s = 0;
        for (const [i, e] of L) { const w = W[i], p = e ? w.q.slice().reverse() : w.q; for (let k = 0; k < p.length - 1; k++) { const A = p[k], B = p[k + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 1e-6) continue; for (const [t, pad] of schnitt(A, B)) sp.push([s + l * t, pad]); const dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l; for (; rest < l; rest += 3) Q.push({ s: s + rest, x: A[0] + dx * rest, z: A[1] + dz * rest, dx, dz, hw: w.hw }); rest -= l; s += l; } }
        const R = Q.length; if (R < 5) continue; for (const q of Q) q.f = fein(q.x, q.z); if (!Q.some((q) => q.f)) continue;
        const m = klasse === 3 ? 11 : klasse ? 8 : 7; // halbes Fenster in Querschnitten (33, 24, 21 m)
        let n = 1e9; for (let k = 0; k < R; k++) { n = Q[k].f ? 0 : n + 1; Q[k].g = n; } n = 1e9; for (let k = R - 1; k >= 0; k--) { n = Q[k].f ? 0 : n + 1; Q[k].g = Math.min(Q[k].g, n); }
        for (const [t, pad] of sp) for (const q of Q) if (Math.abs(q.s - t) < pad) q.zu = true;
        for (let k0 = 0; k0 < R;) {
          if (Q[k0].zu || Q[k0].g > m * 2) { k0++; continue; } let k1 = k0; while (k1 < R && !Q[k1].zu && Q[k1].g <= m * 2) k1++;
          const T = Q.slice(k0, k1), nT = T.length; k0 = k1; if (nT < 4) continue;
          // Mitte und Querneigung getrennt glätten, zweimal gemittelt; das Fenster schrumpft an den Enden, dort bleibt die Höhe
          for (const q of T) { q.P = [0, 0, 0]; q.Y = [0, 0, 0]; for (let k = 0; k < 3; k++) { q.Y[k] = probe(q.x - q.dz * (k - 1) * q.hw, q.z + q.dx * (k - 1) * q.hw); q.P[k] = ix; } }
          const mittel = (A) => { // über die Enden hinaus punktgespiegelt: Dort bleibt die Höhe, und trotzdem wird bis zum Ende geglättet
            for (let t = 0; t < 2; t++) { const n = nT + 2 * m, a = A[0], b = A[nT - 1], C = new Float64Array(n + 1), B = new Float64Array(nT); for (let i = 0; i < n; i++) { const k = i - m; C[i + 1] = C[i] + (k < 0 ? 2 * a - A[Math.min(nT - 1, -k)] : k >= nT ? 2 * b - A[Math.max(0, 2 * nT - 2 - k)] : A[k]); } for (let i = 0; i < nT; i++) B[i] = (C[i + 2 * m + 1] - C[i]) / (2 * m + 1); A = B; } return A; };
          // Am Hang liegt die Fahrbahn nicht auf halber Höhe, sondern fast auf der Höhe der Talseite: Sie ist in den Hang eingelassen statt aufgeschüttet
          // (EBEN.tief; in den Orten nur gemittelt, dort stehen Häuser und Gärten daneben)
          const c = mittel(T.map((q) => { const m = (q.Y[0] + q.Y[1] + q.Y[2]) / 3; return this.maskAt(M, M.built, q.x, q.z) ? m : m - Math.min(EBEN.max, Math.abs(q.Y[2] - q.Y[0]) / 2 * EBEN.tief); })), g = mittel(T.map((q) => clamp((q.Y[2] - q.Y[0]) / 2, -EBEN.quer * q.hw, EBEN.quer * q.hw))); // quer fast eben
          let d = 1e9; const rand = new Float64Array(nT).fill(1e9); for (let i = 0; i < nT; i++) { d = T[i].f ? d + 3 : 0; rand[i] = d; } d = 1e9; for (let i = nT - 1; i >= 0; i--) { d = T[i].f ? d + 3 : 0; rand[i] = Math.min(rand[i], d); }
          const soll = (p, Y, y, f) => { if (p >= 0) A.Z[p] = clamp(y - Y, -hub, hub) * f; }, ffs = T.map((q, i) => { const f = Math.min(1, rand[i] / 24); return f * f * (3 - 2 * f); });
          T.forEach((q, i) => {
            q.P.forEach((p, k) => soll(p, q.Y[k], c[i] + g[i] * (k - 1), ffs[i])); if (!q.f || r[Math.floor(q.z / cs) * nc + Math.floor(q.x / cs)] < 16) return;
            // in fein aufgelösten Feldern dichter, sonst blieben einzelne Punkte dazwischen als Zacken stehen
            const o = T[i + 1], dicht = (x, z, k, y, f) => { const Y = probe(x - q.dz * k * q.hw, z + q.dx * k * q.hw); soll(ix, Y, y, f); };
            for (const k of [-1.25, -0.5, 0.5, 1.25]) dicht(q.x, q.z, k, c[i] + g[i] * k, ffs[i]);
            if (o) for (const k of [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25]) dicht((q.x + o.x) / 2, (q.z + o.z) / 2, k, (c[i] + c[i + 1] + (g[i] + g[i + 1]) * k) / 2, (ffs[i] + ffs[i + 1]) / 2);
          });
        }
      }
      // kleinste Quadrate mit konjugierten Gradienten: so wenig Verschiebung wie nötig (lam), dass die Stellen auf ihrer Zielhöhe liegen.
      // Nur die Punkte dieser Klasse, die noch frei sind, mit eigener Nummer
      const n = A.S.length, lam = 0.01, nr = new Int32Array(D.length).fill(-1), P = [], I = new Int32Array(A.I.length), W2 = new Float64Array(A.I.length), O = new Int32Array(n + 1); let c = 0;
      for (let m = 0; m < n; m++) { O[m] = c; for (let k = A.S[m], e = m + 1 < n ? A.S[m + 1] : A.I.length; k < e; k++) { const i = A.I[k]; if (fest[i]) continue; if (nr[i] < 0) { nr[i] = P.length; P.push(i); } I[c] = nr[i]; W2[c++] = A.W[k]; } } O[n] = c;
      const N1 = P.length, E = new Float64Array(N1), g = new Float64Array(N1), d = new Float64Array(N1), V = new Float64Array(N1), q = new Float64Array(N1); let rz = 0;
      for (let m = 0; m < n; m++) for (let k = O[m]; k < O[m + 1]; k++) { V[I[k]] += W2[k] * W2[k]; g[I[k]] += W2[k] * A.Z[m]; }
      for (let i = 0; i < N1; i++) { V[i] = 1 / (V[i] + lam); d[i] = g[i] * V[i]; rz += g[i] * d[i]; }
      for (let it = 0, soll = rz * 1e-5; it < 40 && rz > soll; it++) {
        let dq = 0, r2 = 0; for (let i = 0; i < N1; i++) q[i] = lam * d[i];
        for (let m = 0; m < n; m++) { const a = O[m], b = O[m + 1]; let t = 0; for (let k = a; k < b; k++) t += d[I[k]] * W2[k]; for (let k = a; k < b; k++) q[I[k]] += W2[k] * t; }
        for (let i = 0; i < N1; i++) dq += d[i] * q[i]; const al = rz / dq;
        for (let i = 0; i < N1; i++) { E[i] += al * d[i]; g[i] -= al * q[i]; r2 += g[i] * g[i] * V[i]; } const be = r2 / rz; rz = r2; for (let i = 0; i < N1; i++) d[i] = g[i] * V[i] + be * d[i];
      }
      for (let i = 0; i < N1; i++) { D[P[i]] += clamp(E[i], -hub * 1.5, hub * 1.5); fest[P[i]] = 1; } // kleinere Straßen richten sich nach dem, was liegt
    }
    // zurückschreiben, in jedes Feld, zu dem der Punkt gehört
    const zellen = new Set();
    for (const [k, n] of ids) { const d = D[n]; if (!d) continue; const gi = k % N, gj = (k - gi) / N; for (let j = (gj >> 5) - (gj & 31 ? 0 : 1); j <= gj >> 5; j++) for (let i = (gi >> 5) - (gi & 31 ? 0 : 1); i <= gi >> 5; i++) { const q = j * nc + i; if (i < 0 || j < 0 || i >= nc || j >= nc || !r[q]) continue; const s = 32 / r[q], a = (gi - i * 32) / s, b = (gj - j * 32) / s; if (a % 1 || b % 1) continue; v[cell[q] + b * (r[q] + 1) + a] += d; zellen.add(q); } }
    for (const q of [...zellen]) for (const d of [0, -1, 1, -nc, nc]) if (r[q + d]) felsEdge(F, q + d);
  },
  // Felswände (M.cliffs aus OSM, Talseite rechts): Das 50-m-Raster zeigt sie nur als geglätteten Hang. Talseitig wird es
  // abgetragen (Wandfuß, darunter eine steile Schutthalde bis zum natürlichen Hangfuß), dazu die bergseitigen Ecken der
  // Rasterfelder, durch die die Wand läuft. th() gibt bergseitig die abgetragene Höhe wieder dazu (cliffAdd): Bergseits
  // bleibt das natürliche Gelände, talseits das abgetragene, dazwischen springt die Höhe an der Linie – die Wand, für
  // Simulation und Grafik gleich. M.Hnat: Raster vor dem Abtragen, M.cl: D (abgetragene Meter je Rasterpunkt), Zellen mit
  // den Wandstücken in der Nähe (Seitentest), die Linien mit Wandhöhe für die Darstellung (S3.buildCliffs).
  cliffPrep(M) {
    if (!M.cliffs || !M.cliffs.length) return;
    const n = M.hn, cell = M.world / (n - 1), Hn = M.Hnat || (M.Hnat = Float32Array.from(M.H)), H = Float32Array.from(Hn);
    const hn = (x, z) => {
      const fx = clamp(x / cell, 0, n - 1.001), fz = clamp(z / cell, 0, n - 1.001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
      return (Hn[j * n + i] * (1 - tx) + Hn[j * n + i + 1] * tx) * (1 - tz) + (Hn[(j + 1) * n + i] * (1 - tx) + Hn[(j + 1) * n + i + 1] * tx) * tz;
    };
    // Längen sind für 50-m-Raster gewählt und wachsen mit gröberen Rastern mit (Sellaronda: rund 100 m)
    const kc = Math.max(1, cell / 50), ST = 5 * kc, Wmax = M.cliffMax || 85, lines = [], segs = [];
    for (const c of M.cliffs) {
      const pts = []; for (let k = 0; k < c.length; k += 2) pts.push([c[k], c[k + 1]]);
      const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const L = cum[cum.length - 1]; if (L < 20) continue;
      // Punkt, Richtung und Normale (talwärts) bei Bogenlänge s
      const at = (s) => {
        let k = 1; while (k < pts.length - 1 && cum[k] < s) k++;
        const [ax, az] = pts[k - 1], [bx, bz] = pts[k], l = cum[k] - cum[k - 1] || 1, t = (s - cum[k - 1]) / l;
        return [ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l];
      };
      // Wandhöhe je 5 m: Höhe an der Kante, natürlicher Hang talwärts bis dahin, wo er flacher als 0,3 wird (Hangfuß)
      const ns = Math.max(2, Math.ceil(L / ST) + 1), top = new Float32Array(ns), W = new Float32Array(ns), foot = new Float32Array(ns), Ds = new Float32Array(ns);
      for (let q = 0; q < ns; q++) {
        const s = Math.min(L, q * ST), [x, z, dx, dz] = at(s), nx = -dz, nz = dx;
        top[q] = hn(x - nx * 4, z - nz * 4);
        let D = 250 * kc, prev = hn(x, z);
        for (let d = 10 * kc; d <= 250 * kc; d += 10 * kc) { const h = hn(x + nx * d, z + nz * d); if (d >= 30 * kc && prev - h < 3 * kc) { D = d - 10 * kc; break; } prev = h; }
        Ds[q] = D; foot[q] = Math.min(top[q], hn(x + nx * D, z + nz * D));
        W[q] = clamp(0.6 * (top[q] - foot[q]) - 6, 0, Math.min(Wmax, L * 0.8));
      }
      // längs glätten, an den Enden auslaufen
      const Wsm = new Float32Array(ns), F = new Float32Array(ns);
      for (let q = 0; q < ns; q++) {
        let a = 0; for (let r = -3; r <= 3; r++) a += W[clamp(q + r, 0, ns - 1)];
        const s = Math.min(L, q * ST); F[q] = smoothstep(0, 25 * kc, s) * smoothstep(0, 25 * kc, L - s); Wsm[q] = a / 7 * F[q];
      }
      let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity; for (const [x, z] of pts) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
      const line = { pts, cum, L, ST, top, W: Wsm, F, foot, D: Ds, at, box: [bx0, bz0, bx1, bz1], s0: segs.length / 6 };
      lines.push(line);
      for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], l = Math.hypot(bx - ax, bz - az); if (l > 0.01) segs.push(ax, az, bx, bz, -(bz - az) / l, (bx - ax) / l); }
      line.s1 = segs.length / 6;
    }
    if (!lines.length) return;
    // Abtragen je Linie (mehrere Linien: das Tiefste gilt)
    for (const ln of lines) {
      const { pts, cum, L, ST: st } = ln, par = (arr, s) => { const f = clamp(s / st, 0, arr.length - 1), q = Math.min(arr.length - 2, Math.floor(f)); return arr.length < 2 ? arr[0] : arr[q] + (arr[q + 1] - arr[q]) * (f - q); };
      // bergseitige Ecken der Rasterfelder, durch die die Wand läuft
      const corner = new Set();
      for (let s = 0; s <= L; s += 4) { const [x, z] = ln.at(s), i = Math.floor(x / cell), j = Math.floor(z / cell); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) corner.add((j + b) * n + i + a); }
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const i0 = Math.max(0, Math.floor((x0 - 260 * kc) / cell)), i1 = Math.min(n - 1, Math.ceil((x1 + 260 * kc) / cell)), j0 = Math.max(0, Math.floor((z0 - 260 * kc) / cell)), j1 = Math.min(n - 1, Math.ceil((z1 + 260 * kc) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i * cell, pz = j * cell;
        let best = Infinity, bs = 0, bd = 0, out = false;
        for (let k = 0; k < pts.length - 1; k++) {
          const [ax, az] = pts[k], [bx, bz] = pts[k + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, tr = ((px - ax) * dx + (pz - az) * dz) / l2, t = clamp(tr, 0, 1);
          const qx = ax + dx * t, qz = az + dz * t, dd = Math.hypot(px - qx, pz - qz);
          if (dd < best) { best = dd; const l = Math.sqrt(l2); bs = cum[k] + t * l; bd = ((px - qx) * -dz + (pz - qz) * dx) / l; out = (k === 0 && tr < 0) || (k === pts.length - 2 && tr > 1); }
        }
        if (out) continue; // vor dem Anfang oder hinter dem Ende der Wand
        const k = j * n + i, h = Hn[k], Wv = par(ln.W, bs);
        if (Wv < 0.5) continue;
        // Abtrag läuft an den Enden und bei niedrigen Wänden weich aus
        const tp = par(ln.top, bs), ft = par(ln.foot, bs), D = Math.max(20 * kc, par(ln.D, bs)), fade = par(ln.F, bs) * smoothstep(0.5, 8, Wv);
        let tgt;
        if (bd >= 0) { if (bd >= D) continue; tgt = Math.max(ft, tp - Wv - Math.max(0, tp - Wv - ft) * Math.pow(bd / D, 0.7)); }
        else { if (!corner.has(k) || -bd > 75 * kc) continue; tgt = tp - Wv; }
        if (tgt < h) H[k] = Math.min(H[k], h - (h - tgt) * fade);
      }
    }
    const D = new Float32Array(n * n); let any = false;
    for (let k = 0; k < D.length; k++) { const v = Hn[k] - H[k]; if (v > 0.01) { D[k] = v; any = true; } else H[k] = Hn[k]; } // kein Abtrag unter 1 cm
    if (!any) return;
    M.H = H;
    // Zellen mit abgetragenen Ecken: Wandstücke im Umkreis von 200 m für den Seitentest
    const nc = n - 1, cellIdx = new Int32Array(nc * nc).fill(-1), list = [], S = Float32Array.from(segs), sn = S.length / 6;
    for (let j = 0; j < nc; j++) for (let i = 0; i < nc; i++) {
      const k = j * n + i; if (!(D[k] || D[k + 1] || D[k + n] || D[k + n + 1])) continue;
      const cx = (i + 0.5) * cell, cz = (j + 0.5) * cell; cellIdx[j * nc + i] = list.length;
      for (const ln of lines) {
        const [bx0, bz0, bx1, bz1] = ln.box; if (cx < bx0 - 200 * kc || cx > bx1 + 200 * kc || cz < bz0 - 200 * kc || cz > bz1 + 200 * kc) continue;
        for (let s = ln.s0; s < ln.s1; s++) if (nahSeg(cx, cz, S[s * 6], S[s * 6 + 1], S[s * 6 + 2], S[s * 6 + 3], 200 * kc)) list.push(s);
      }
      list.push(-1);
    }
    // Felder, deren bikubische Umgebung (± 2 Punkte) einen abgetragenen Punkt enthält: dort zeichnet S3.meshHeight linear
    const nearC = new Uint8Array(nc * nc);
    for (let k = 0; k < D.length; k++) if (D[k]) { const pi = k % n, pj = Math.floor(k / n); for (let j = Math.max(0, pj - 2); j <= Math.min(nc - 1, pj + 1); j++) for (let i = Math.max(0, pi - 2); i <= Math.min(nc - 1, pi + 1); i++) nearC[j * nc + i] = 1; }
    M.cl = { D, S, cell: cellIdx, list: Int32Array.from(list), lines, nc, cs: cell, near: nearC, kc };
    // Felder ohne Wand darin, deren Ecken und Mitte auf derselben Seite liegen: ohne Seitentest (-1 talseitig, -3 bergseitig)
    const C = M.cl, near = (cx, cz) => { for (const ln of lines) { const [bx0, bz0, bx1, bz1] = ln.box; if (cx < bx0 - cell || cx > bx1 + cell || cz < bz0 - cell || cz > bz1 + cell) continue; for (let s = ln.s0; s < ln.s1; s++) if (nahSeg(cx, cz, S[s * 6], S[s * 6 + 1], S[s * 6 + 2], S[s * 6 + 3], cell * 0.75)) return true; } return false; };
    for (let j = 0; j < nc; j++) for (let i = 0; i < nc; i++) {
      if (cellIdx[j * nc + i] < 0) continue;
      const sd = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].map(([a, b]) => this.cliffSide(C, (i + a) * cell, (j + b) * cell) < 0);
      if (sd.every((v) => v === sd[0]) && !near((i + 0.5) * cell, (j + 0.5) * cell)) cellIdx[j * nc + i] = sd[0] ? -3 : -1;
    }
    // bergseitige Rasterpunkte (für Bergschatten und Reliefschattierung, die das natürliche Gelände sehen sollen)
    const hi = []; for (let k = 0; k < D.length; k++) if (D[k] && this.cliffSide(M.cl, (k % n) * cell, Math.floor(k / n) * cell) < 0) hi.push(k);
    M.cl.hi = Int32Array.from(hi);
  },
  // Seite einer Felswand an (x, z): < 0 bergseitig (Abstand zur Linie), > 0 talseitig, 1e9 ohne Wand in der Nähe
  cliffSide(C, x, z) {
    const i = Math.floor(x / C.cs), j = Math.floor(z / C.cs);
    if (i < 0 || j < 0 || i >= C.nc || j >= C.nc) return 1e9;
    let o = C.cell[j * C.nc + i]; if (o < 0) return o === -3 ? -1 : 1e9;
    const S = C.S, Ls = C.list; let best = Infinity, side = 1e9;
    for (let s = Ls[o]; s >= 0; s = Ls[++o]) {
      const b = s * 6, ax = S[b], az = S[b + 1], dx = S[b + 2] - ax, dz = S[b + 3] - az, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), qx = x - ax - dx * t, qz = z - az - dz * t, d2 = qx * qx + qz * qz;
      if (d2 < best) { best = d2; side = qx * S[b + 4] + qz * S[b + 5]; }
    }
    return side;
  },
  // Abfragen auf den Masken (Weltkoordinaten)
  maskAt(M, m, x, z) { const N = M.mask.n, i = Math.floor(x / M.world * N), j = Math.floor(z / M.world * N); return i < 0 || j < 0 || i >= N || j >= N ? 0 : m[j * N + i]; },
  // liegt (x, z) auf einer Straße oder einem Gleis (plus Abstand pad)?
  // minW: nur Straßen ab dieser Breite (z. B. 8 = Landesstraße), Gleise zählen immer
  onRoad(M, x, z, pad = 0, minW = 0) {
    const g = M.segGrid, i = Math.floor(x / g.GS), j = Math.floor(z / g.GS);
    if (i < 0 || j < 0 || i >= g.gn || j >= g.gn) return false;
    const c = g.cells.get(j * g.gn + i);
    if (c) for (const s of c) if (s[4] * 2 >= minW && nahSeg(x, z, s[0], s[1], s[2], s[3], s[4] + pad)) return true;
    return false;
  },
  // liegt (x, z) auf einem Feldweg (plus Abstand pad)?
  onTrack(M, x, z, pad = 0) {
    const g = M.trackGrid; if (!g) return false;
    const i = Math.floor(x / g.GS), j = Math.floor(z / g.GS);
    if (i < 0 || j < 0 || i >= g.gn || j >= g.gn) return false;
    const c = g.cells.get(j * g.gn + i);
    if (c) for (const s of c) if (nahSeg(x, z, s[0], s[1], s[2], s[3], s[4] + pad)) return true;
    return false;
  },
  // Ragt eine Krone mit Radius r, deren Äste fast bis zum Boden reichen (Fichte, Lärche), über einen Weg oder eine Straße?
  ragtInWeg(M, x, z, r) { return this.onTrack(M, x, z, r) || this.onRoad(M, x, z, r); },
  // Liegt (x, z) auf einer Fahrbahn oder einem Feldweg (plus Abstand pad)? In den Orten zählt der wirkliche Belag, die Linien der Karte liegen bis zu
  // 2 m daneben; außerhalb die Linie. Hier steht kein Baum (terrain.js, scene.js, tools/maps/frei.js)
  belagAt(M, x, z, pad = 0) {
    if (this.onTrack(M, x, z, pad)) return true; const k = M.boden ? this.bodenAt(M, x, z) : 0; if (k === 1 || k === 7 || k === 9) return true;
    return this.onRoad(M, x, z, k ? (k === 5 || k === 6 || k === 10 ? -1.2 : -0.4) : pad);
  },
  // liegt (x, z) unter oder dicht neben einer Brücke auf Straßenhöhe (BRUECK_DAZU)? Dort wächst kein Baum
  unterBruecke(M, x, z, pad = 3) { for (const q of M.brueck || []) if (q.lang && nahSeg(x, z, q[0] / 10, q[1] / 10, q[2] / 10, q[3] / 10, q[4] / 20 + pad)) return true; for (const q of M.stegFrei || []) if (nahSeg(x, z, q[0], q[1], q[2], q[3], q[4] / 2 + pad)) return true; return false; },
  // echter Asphalt der Orte, auch abseits der Linien der Karte: breite Straßen, Parkplätze, Zufahrten
  aufAsphalt(M, x, z) { if (!M.boden) return false; if (this.unterBruecke(M, x, z)) return true; const k = this.bodenAt(M, x, z); return k === 1 || k === 7 || k === 9; },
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
