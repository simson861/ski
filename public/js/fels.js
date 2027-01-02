'use strict';
// Felsen nach dem amtlichen Geländemodell zeichnen (Karten mit M.fels, siehe Maps.felsPrep und felsSync in terrain.js).
// Das grobe Geländenetz sinkt in den Feldern mit Fels ein Stück ab (S3.felsSag), darüber liegt je Bündel von 6 × 6 Feldern ein
// eigenes Netz mit den echten Konturen und dem Geländematerial (Fels nach der Steilheit, Schnee, Bergschatten). Am Rand
// geht es genau in das Geländenetz über. Vier Stufen nach der Entfernung: 3 = jeder vierte Messpunkt (immer da), 2, 1 = alle
// Messpunkte, 0 = doppelt so fein. Stufe 0 und 1 bekommen Pfeiler, Risse und Bänke dazu, die das 1-m-Raster nicht zeigt.
const FELS = {
  n: 6,                    // Felder je Bündelseite
  block: 5,                // Bündel je Blockseite: Zeigen alle die Stufe 3, zeichnet ein einziges Netz den ganzen Block (weniger Aufrufe)
  far: [170, 620, 1700],   // Meter bis zur Kamera (ab Rand des Bündels): bis dahin Stufe 0, 1, 2
  q: { minimal: [2, 0.4], niedrig: [2, 0.6], mittel: [1, 0.75], hoch: [0, 1], ultra: [0, 1.35] }, // feinste Stufe, Faktor für far
  part: [[0, 4, 8, 32, 64], [0, 4, 8, 16, 32], [0, 2, 4, 8, 16], [0, 1, 2, 4, 8]], // Teile je Feldseite nach Stufe und Klasse
};
Object.assign(S3, {
  // liegt der Punkt in einem Feld mit eigenem Felsnetz?
  inFels(x, z) { const F = this.G.fels; return !!F && F.cell[clamp(Math.floor(z / F.cs), 0, F.nc - 1) * F.nc + clamp(Math.floor(x / F.cs), 0, F.nc - 1)] !== -1; },
  // Absenkung des Geländenetzes an einem Netzpunkt (Meter)
  felsSag(gi, gj) {
    const F = CURMAP && CURMAP.fels; if (!F) return 0;
    const f = this.Q.mesh, x = gi / f, z = gj / f, i = Math.min(HN - 2, Math.floor(x)), j = Math.min(HN - 2, Math.floor(z)), a = x - i, b = z - j, k = j * HN + i, s = F.sag;
    return (s[k] * (1 - a) + s[k + 1] * a) * (1 - b) + (s[k + HN] * (1 - a) + s[k + HN + 1] * a) * b;
  },
  // alle Bündel anlegen, Stufe 3 sofort (zusammen rund 100.000 Dreiecke), der Rest entsteht in der Nähe (updateFelsen)
  buildFelsen() {
    if (this.felsGrp) { this.drop(this.felsGrp); this.felsGrp = null; }
    this.felsen = null; this.felsJob = null;
    const F = CURMAP && CURMAP.fels; if (!F || !this.terrainMat) return;
    const t0 = performance.now(), n = FELS.n, map = new Map();
    for (const k of F.list) {
      const i = k % F.nc, j = (k - i) / F.nc, key = Math.floor(j / n) * 1000 + Math.floor(i / n);
      let c = map.get(key); if (!c) map.set(key, (c = { cells: [], x: (Math.floor(i / n) + 0.5) * n * F.cs, z: (Math.floor(j / n) + 0.5) * n * F.cs, lv: [null, null, null, null], on: 3, sig: 0, dirty: false }));
      c.cells.push(k);
    }
    this.felsGrp = new THREE.Group(); this.root.add(this.felsGrp);
    this.felsen = [...map.values()];
    const bs = n * FELS.block * F.cs, blk = new Map();
    for (const c of this.felsen) {
      c.sig = this.felsSig(c);
      const bi = Math.floor(c.x / bs), bj = Math.floor(c.z / bs), key = bj * 1000 + bi; let b = blk.get(key);
      if (!b) blk.set(key, (b = { x: (bi + 0.5) * bs, z: (bj + 0.5) * bs, cs: [], lv: [null, null, null, null] })); b.cs.push(c); c.blk = b;
    }
    for (const b of blk.values()) { const M = new Map(); for (const c of b.cs) this.felsLevel(c, 3, M); this.felsBlock(b, M); this.felsShow(b.cs[0], 3); } // Bündel und Block brauchen dieselben Punkte (M)
    this.felsSpots();
    this.felsMs = performance.now() - t0;
  },
  felsSig(c) { const m = this.G.fels && this.G.fels.mask; let s = 0; if (m) for (const k of c.cells) if (m.has(k)) s += m.get(k) + 1; return s; },
  // Wege, Gebäude, Stationen geändert: betroffene Bündel neu, in der gezeigten Stufe (höchstens Stufe 1, die feinste kommt nach)
  syncFelsen() {
    if (!this.felsen) return;
    const blk = new Set(), F = CURMAP.fels;
    for (const c of this.felsen) {
      const s = this.felsSig(c); if (s === c.sig && !c.dirty) continue;
      c.sig = s; c.dirty = false; const on = Math.max(1, c.on);
      const h = FELS.n * F.cs / 2; this.touchRoads(c.x - h, c.x + h, c.z - h, c.z + h); // Straßenband liegt auf dieser Fläche
      if (this.felsJob && this.felsJob.c === c) this.felsJob = null;
      for (let l = 0; l < 4; l++) if (c.lv[l]) { this.felsDrop(c.lv[l]); c.lv[l] = null; }
      this.felsLevel(c, 3); if (on < 3) this.felsLevel(c, on); c.on = on; blk.add(c.blk);
    }
    for (const b of blk) { this.felsBlock(b); this.felsShow(b.cs[0], b.cs[0].on); }
  },
  // Gelände in einem Bereich geändert (Einebnen): dort neu bauen
  felsTouch(x0, x1, z0, z1) { if (this.felsen) { const r = FELS.n * CELL / 2; for (const c of this.felsen) if (c.x + r >= x0 && c.x - r <= x1 && c.z + r >= z0 && c.z - r <= z1) c.dirty = this.felsDirty = true; } },
  felsBlock(b, M) { const B = this.felsBuf(); for (const c of b.cs) for (const k of c.cells) this.felsCell(B, b, k, 3, M); this.felsMesh(b, 3, B); },
  felsShow(c, l) {
    c.on = l; const b = c.blk, far = b.cs.every((q) => q.on === 3);
    b.lv[3].visible = far;
    for (const q of b.cs) for (let i = 0; i < 4; i++) if (q.lv[i]) q.lv[i].visible = i === q.on && !far;
    this.castersDirty = true;
  },
  updateFelsen() {
    if (!this.felsen) return;
    if (this.felsDirty) { this.felsDirty = false; this.syncFelsen(); }
    const J = this.felsJob;
    if (J) { // ein Bündel über mehrere Bilder bauen, Feld für Feld
      const until = this.bgUntil(5);
      do this.felsCell(J.B, J.c, J.c.cells[J.at++], J.l); while (J.at < J.c.cells.length && performance.now() < until);
      if (J.at < J.c.cells.length) return;
      this.felsMesh(J.c, J.l, J.B); this.felsShow(J.c, J.l); this.felsJob = null;
    }
    const p = this.camera.position, [min, fq] = FELS.q[this.photo || (this.ride && !this.ride.kfz) ? 'ultra' : this.quality] || FELS.q.hoch;
    let best = null, bd = Infinity;
    for (const c of this.felsen) {
      const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) - c.r, lim = (l) => FELS.far[l] * fq;
      let l = 3; for (let i = min; i < 3; i++) if (d < lim(i) * (c.on <= i ? 1.12 : 1)) { l = i; break; }
      if (l === c.on) continue;
      if (c.lv[l]) this.felsShow(c, l); else if (d < bd) { bd = d; best = [c, l]; }
      // feine Stufen weit weg wieder freigeben
      for (let i = 0; i < 2; i++) if (c.lv[i] && i < c.on && d > lim(i) * 1.6) { this.felsDrop(c.lv[i]); c.lv[i] = null; this.castersDirty = true; }
    }
    if (best) this.felsJob = { c: best[0], l: best[1], at: 0, B: this.felsBuf() };
    this.felsBusy = !!best;
  },
  // S3.drop löst nur aus der Szenenwurzel: hier zusätzlich aus der Gruppe nehmen, sonst bliebe das alte Netz im Bild
  felsDrop(m) { this.felsGrp.remove(m); this.drop(m); },
  felsBuf() { return { p: [], n: [], w: [], i: [] }; },
  felsLevel(c, l, M) { const B = this.felsBuf(); for (const k of c.cells) this.felsCell(B, c, k, l, M); this.felsMesh(c, l, B); },
  felsMesh(c, l, B) {
    const g = new THREE.BufferGeometry(), n = B.p.length / 3, P = new Float32Array(B.p), U = new Float32Array(n * 2), U1 = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = P[i * 3] + c.x, z = P[i * 3 + 2] + c.z; U[i * 2] = x / WORLD; U[i * 2 + 1] = z / WORLD; U1[i * 2] = x / 9; U1[i * 2 + 1] = z / 9; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('uv1', new THREE.BufferAttribute(U1, 2)); g.setAttribute('aIn', new THREE.Float32BufferAttribute(B.w, 1));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(B.i, 1) : new THREE.Uint16BufferAttribute(B.i, 1));
    g.computeBoundingSphere();
    if (c.r === undefined) { c.y = g.boundingSphere.center.y; c.r = g.boundingSphere.radius; }
    const m = new THREE.Mesh(g, this.felsMat); m.position.set(c.x, 0, c.z); m.receiveShadow = true; m.castShadow = l < 3; m.visible = false; m.updateMatrix();
    if (c.lv[l]) this.felsDrop(c.lv[l]);
    c.lv[l] = m; this.felsGrp.add(m); this.castersDirty = true;
  },
  // Punkt der gezeichneten Felsoberfläche: Höhe, Normale und (rau) Versatz längs der Normale. Hängt nur vom Ort ab, damit
  // Nachbarfelder verschiedener Feinheit an ihren gemeinsamen Punkten genau zusammenpassen. out: x, y, z, nx, ny, nz, Fels 0…1
  felsPt(x, z, rau, out) {
    const G = this.G, F = G.fels, H = G.H, nc = F.nc, cs = F.cs, N = this.terrainGeo.attributes.normal.array, mn = this.meshN, ms = CELL / this.Q.mesh;
    const fx = clamp(x / cs, 0, nc - 1e-6), fz = clamp(z / cs, 0, nc - 1e-6), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * HN + i;
    const y = (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + HN] * (1 - a) + H[k + HN + 1] * a) * b + felsAbw(F, x, z);
    // Normale: geglättete Normale des Geländenetzes plus Steigung der Felsform (am Rand 0: kein sichtbarer Übergang)
    const gx = clamp(x / ms, 0, mn - 1.0001), gz = clamp(z / ms, 0, mn - 1.0001), gi = Math.floor(gx), gj = Math.floor(gz), u = gx - gi, v = gz - gj, g = (gj * mn + gi) * 3, g2 = g + mn * 3, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v;
    const nx = N[g] * w0 + N[g + 3] * w1 + N[g2] * w2 + N[g2 + 3] * w3, ny = N[g + 1] * w0 + N[g + 4] * w1 + N[g2 + 1] * w2 + N[g2 + 4] * w3, nz = N[g + 2] * w0 + N[g + 5] * w1 + N[g2 + 2] * w2 + N[g2 + 5] * w3;
    const e = 1.2, sx = -nx / ny + (felsAbw(F, x + e, z) - felsAbw(F, x - e, z)) / (2 * e), sz = -nz / ny + (felsAbw(F, x, z + e) - felsAbw(F, x, z - e)) / (2 * e), sl = Math.hypot(sx, sz), L = 1 / Math.hypot(sl, 1);
    out[0] = x; out[1] = y; out[2] = z; out[3] = -sx * L; out[4] = L; out[5] = -sz * L;
    const rock = (out[6] = felsOhne(x, z) ? 0 : smoothstep(1, 1.9, sl));
    if (rau && rock > 0) { // Kalk: Pfeiler und senkrechte Risse (Rauschen in der Karte: an der Wand lotrecht), schwache waagrechte Bänke
      const nz1 = this.cliffNoise || (this.cliffNoise = makeNoise(9091)), cr = Math.abs(nz1.n2(x / 6.5 + 40, z / 6.5) * 2 - 1);
      const st = smoothstep(1.4, 3.6, sl), d = rock * ((nz1.fbm(x / 9, z / 9, 2) - 0.5) * (0.8 + 2.4 * st) - (1 - smoothstep(0, 0.22, cr)) * 1.3 * st + (nz1.n2(y / 2.6, (x + z) / 40) - 0.5) * 0.9);
      out[0] += out[3] * d; out[1] += out[4] * d; out[2] += out[5] * d;
    }
    return out;
  },
  // ein Feld in den Puffer: Raster mit einem Rand (Normalen aus der versetzten Fläche), Kanten zu gröberen Nachbarn begradigt,
  // Schürzen an den Bündelgrenzen (Nachbarbündel können eine andere Stufe zeigen). M: merkt sich die Punkte je Feld (gleiche Stufe)
  felsCell(B, c, k, l, M) {
    const F = this.G.fels, nc = F.nc, cs = F.cs, part = FELS.part[l], teile = (q) => part[Math.max(F.cl[q], 30 - Math.clz32(F.r[q]))], n = teile(k), i0 = k % nc, j0 = (k - i0) / nc, x0 = i0 * cs, z0 = j0 * cs, st = cs / n, rau = l < 2, W = n + 3, S = F.sag, hk = j0 * HN + i0, inn = [S[hk], S[hk + 1], S[hk + HN], S[hk + HN + 1]].map((v) => (v > 0 ? 1 : 0));
    const at = (a, b) => ((b + 1) * W + a + 1) * 7; let Q = M && M.get(k);
    if (!Q) {
      Q = new Float32Array(W * W * 7); const o = new Float32Array(7); if (M) M.set(k, Q);
      for (let b = -1; b <= n + 1; b++) for (let a = -1; a <= n + 1; a++) Q.set(this.felsPt(x0 + a * st, z0 + b * st, rau, o), ((b + 1) * W + a + 1) * 7);
      const nb = [[-1, (t) => at(0, t), i0 > 0], [1, (t) => at(n, t), i0 < nc - 1], [-nc, (t) => at(t, 0), j0 > 0], [nc, (t) => at(t, n), j0 < nc - 1]];
      for (const [d, q] of nb) {
        // Nachbar ohne Fels: seine Kante ist die Gerade zwischen den Rasterpunkten (dort liegt das Geländenetz)
        const m = F.cell[k + d] === -1 ? 1 : teile(k + d); if (m >= n) continue;
        const s = n / m; for (let t = 0; t < n; t++) if (t % s) { const p = q(t), p0 = q(t - t % s), p1 = q(t - t % s + s), f = (t % s) / s; for (let e = 0; e < 7; e++) Q[p + e] = Q[p0 + e] + (Q[p1 + e] - Q[p0 + e]) * f; }
      }
    }
    const v0 = B.p.length / 3;
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
      const p = at(a, b); let nx = Q[p + 3], ny = Q[p + 4], nz = Q[p + 5]; const r = Q[p + 6];
      if (rau && r > 0) { // auf Fels die Normale der versetzten Fläche
        const A = at(a - 1, b), C = at(a + 1, b), D = at(a, b - 1), E = at(a, b + 1), ux = Q[C] - Q[A], uy = Q[C + 1] - Q[A + 1], uz = Q[C + 2] - Q[A + 2], wx = Q[E] - Q[D], wy = Q[E + 1] - Q[D + 1], wz = Q[E + 2] - Q[D + 2];
        const mx = wy * uz - wz * uy, my = wz * ux - wx * uz, mz = wx * uy - wy * ux, ml = Math.hypot(mx, my, mz) || 1, f = r * 0.85;
        nx += (mx / ml - nx) * f; ny += (my / ml - ny) * f; nz += (mz / ml - nz) * f; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q;
      }
      const u = a / n, v = b / n, w = (inn[0] * (1 - u) + inn[1] * u) * (1 - v) + (inn[2] * (1 - u) + inn[3] * u) * v;
      B.p.push(Q[p] - c.x, Q[p + 1], Q[p + 2] - c.z); B.n.push(nx, ny, nz); B.w.push(felsOhne(Q[p], Q[p + 2]) ? -1 : w * w * (3 - 2 * w)); // −1: Böschung ohne Fels
    }
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const p = v0 + b * (n + 1) + a, q = p + n + 1, h = (e) => B.p[e * 3 + 1];
      // Diagonale dort, wo sie weniger steigt: Kanten laufen dann längs der Wand statt gezackt
      if (Math.abs(h(q) - h(p + 1)) <= Math.abs(h(p) - h(q + 1))) B.i.push(p, q, p + 1, p + 1, q, q + 1); else B.i.push(p, q, q + 1, p, q + 1, p + 1);
    }
    const T = FELS.n, deep = [4, 6, 9, 14][l];
    for (const [d, other, ed] of [[-1, i0 % T === 0, (t) => v0 + t * (n + 1)], [1, i0 % T === T - 1, (t) => v0 + (n - t) * (n + 1) + n], [-nc, j0 % T === 0, (t) => v0 + n - t], [nc, j0 % T === T - 1, (t) => v0 + n * (n + 1) + t]]) {
      if (!other || F.cell[k + d] === -1 || F.cell[k + d] === undefined) continue;
      const s0 = B.p.length / 3;
      for (let t = 0; t <= n; t++) { const e = ed(t); B.p.push(B.p[e * 3], B.p[e * 3 + 1] - deep, B.p[e * 3 + 2]); B.n.push(B.n[e * 3], B.n[e * 3 + 1], B.n[e * 3 + 2]); B.w.push(B.w[e]); }
      for (let t = 0; t < n; t++) B.i.push(ed(t), s0 + t, ed(t + 1), ed(t + 1), s0 + t, s0 + t + 1);
    }
  },
  // Bewuchs an Felsen (buildTrees setzt ihn mit den Begleitbäumen, nur aus der Nähe): auf Absätzen und Köpfen zwischen steilem
  // Fels kleine Kiefern und Gebüsch. Je Baum-Chunk flach [x, y, z, Zufall, Fuß 0/1], wie bei buildCliffs
  felsSpots() {
    const F = CURMAP.fels, spots = (this.cliffSpots = new Map()), cn0 = Math.ceil(WORLD / TREE_CHUNK);
    for (const k of F.list) {
      if (F.cl[k] < 3) continue;
      const i = k % F.nc, j = (k - i) / F.nc, m = F.cl[k] === 4 ? 60 : 30;
      for (let t = 0; t < m; t++) {
        const x = (i + hash01(k, t, 71)) * F.cs, z = (j + hash01(k, t, 72)) * F.cs, h = hash01(k, t, 73), s = felsSteil(x, z);
        if (s > 1.7 || s < 0.45) continue;
        let up = 0, dn = 0; for (let a = 0; a < 4; a++) { const q = felsSteil(x + [6, -6, 0, 0][a], z + [0, 0, 6, -6][a]); if (q > 1.6) up++; else if (q < 0.9) dn++; }
        if (!up || h > (s > 1.2 ? 0.35 : 0.6)) continue;
        const key = Math.floor(z / TREE_CHUNK) * cn0 + Math.floor(x / TREE_CHUNK); let a = spots.get(key); if (!a) spots.set(key, (a = []));
        a.push(x, th(this.G, x, z), z, hash01(k, t, 74), dn > 1 && s < 0.9 ? 1 : 0);
      }
    }
  },
});
