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
    const v = new Float32Array(len), V = new Int32Array(33 * 33); let p = 0, acc = 0, nb = 0; // acc: die nächsten nb Bits, linksbündig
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
    const G = (M.fels = { nc, cs: M.world / nc, cell, r, cl, v, list });
    for (const k of list) felsEdge(G, k);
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
