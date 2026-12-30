'use strict';
// Ortshäuser in ihrer echten Form (Karten mit M.formen, erzeugt mit tools/maps/build.js --formen; Aufbau der Daten siehe
// tools/maps/formen.js): Grundriss und Dachflächen aus dem amtlichen Gebäudemodell, Gauben, Kamine, Solarfelder und Dachfarbe aus
// Oberflächenmodell und Luftbild, Wandfarbe aus Schrägluftbildern, wo es welche gibt. Nur Zeichnung: Für die Simulation bleibt jedes
// Haus das Rechteck aus M.buildings bzw. M.neben. makeTownBlocks (models.js) ruft formHaus statt des einfachen Hauses auf.

// Liest M.formen: Map Hausnummer → { wc: Wandfarbe oder 0, T: [{ rc, F: [{ Q: [[x, y, z] …], e: [Kantenart …] }], Z: [Zusätze] }] } in Metern
function formenLesen(M) {
  if (M.fo) return M.fo;
  M.fo = new Map(); if (!M.formen) return M.fo;
  const s = atob(M.formen), n = s.length, b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = s.charCodeAt(i);
  let p = 0, id = 0;
  const v = () => { let r = 0, k = 0, c; do { c = b[p++]; r |= (c & 127) << k; k += 7; } while (c > 127); return r; }, z = () => { const r = v(); return r & 1 ? -(r + 1) / 2 : r / 2; }, rgb = () => (b[p++] << 16) | (b[p++] << 8) | b[p++];
  for (let i = v(); i > 0; i--) {
    id += v(); const h = { wc: rgb(), T: [] }; M.fo.set(id, h);
    for (let t = v(); t > 0; t--) {
      const T = { rc: rgb(), F: [], Z: [] }, V = []; let x = 0, y = 0, q = 0; h.T.push(T);
      for (let k = v(); k > 0; k--) { x += z(); q += z(); y += z(); V.push([x / 10, y / 10, q / 10]); }
      for (let k = v(); k > 0; k--) { const F = { Q: [], e: [] }; T.F.push(F); for (let m = v(); m > 0; m--) { const w = v(); F.Q.push(V[w >> 2]); F.e.push(w & 3); } }
      for (let k = v(); k > 0; k--) T.Z.push({ t: b[p++], f: v(), u0: z() / 10, u1: z() / 10, v0: z() / 10, v1: z() / 10, h: v() / 10 });
    }
  }
  return M.fo;
}
// Ebene einer Dachfläche: Höhe y(x, z), Neigung g, Richtung talwärts (dx, dz)
function formEbene(Q) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; nx += (p[2] - q[2]) * (p[1] + q[1]); ny += (p[1] - q[1]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[2] + q[2]); }
  const a = -nx / nz, b = -ny / nz, g = Math.hypot(a, b), [x0, y0, z0] = Q[0];
  return { y: (x, z) => y0 + a * (x - x0) + b * (z - z0), g, dx: g > 0.02 ? -a / g : 1, dz: g > 0.02 ? -b / g : 0, x0, z0 };
}
// Dachfarbe des Luftbilds (besonnt, blass) → Farbe des Materials: dunkler und kräftiger, dass sie im Spiel in der Sonne wieder so aussieht
function formDach(c) {
  const f = (q) => Math.pow(q / 255, 2.2), r = f(c >> 16), g = f((c >> 8) & 255), b = f(c & 255), l = r * 0.3 + g * 0.59 + b * 0.11, k = 0.62 / (1 + 0.55 * l), s = r > b * 1.12 ? 1.5 : 1.2;
  const h = (q) => Math.round(255 * Math.pow(clamp((l + (q - l) * s) * k, 0.004, 1), 1 / 2.2));
  return (h(r) << 16) | (h(r > b * 1.12 ? g * 0.92 : g) << 8) | h(b);
}
const FORM_WAND = [0xf6f3ec, 0xf4efe4, 0xf7f4ee, 0xf1e9d8, 0xf5efdc, 0xf3e6c8, 0xf4f1ea, 0xf6f1e8, 0xecd9b4, 0xe9e4da, 0xf2ddc8, 0xdfe3e4];

// Zeichnet ein Haus. Z: { B, R, W, tri, quad, wand(an) } aus makeTownBlocks, y0 = Boden, ST = Stil des Orts, kern = Altstadt.
// detail: nur die Zusätze der Nahstufe (Fenster, Läden, Kamine, Stirnbretter, Balkon), das einfache Haus bleibt dabei stehen
function formHaus(Z, o, y0, ST, kern, detail) {
  const { B, R, W } = Z, nix = () => {}, qN = Z.quad, tri = detail ? nix : Z.tri, quad = detail ? nix : Z.quad, fo = o.fo, hh = Math.imul(o.h + 1, 2654435761) >>> 0, sp = ((hh >>> 10) % 1000) / 1000, X = o.x, Y = y0, S = o.z;
  const G2 = (T) => T.F.reduce((s, F) => s + Math.abs(F.Q.reduce((a, q, i) => { const n = F.Q[(i + 1) % F.Q.length]; return a + q[0] * n[2] - n[0] * q[2]; }, 0)) / 2, 0);
  const FA = o.fa, FD = FA && FA.D; // Fassade nach Fotos (fassaden.js)
  const A = fo.T.map(G2), gross = Math.max(...A), haupt = A.indexOf(gross), wc = FD ? FD.w : fo.wc || FORM_WAND[hh % FORM_WAND.length];
  const fach = !fo.wc && kern && !FD ? ST.fach : 0, um = sp < fach ? MT.FACH : MT.PLASTER, uc = um === MT.FACH ? 0xf4efe4 : wc;
  const ziegel = kern ? MT.BIBER : MT.DACH;
  const shut = (FD && FD.s) || [0x2f5d3a, 0x8a2a24, 0x2f4f7a, 0x5a3620, 0x6b7a3a, 0x7a5a3a][(hh >>> 6) % 6], fc = (FD && FD.fc) || [0xf4f2ec, 0xf4f2ec, 0x6b4a30, 0xf4f2ec][(hh >>> 14) & 3], laeden = FD ? !!FD.s : o.w * o.d < 420 && ((hh >>> 9) % 10) < (kern ? 6 : 3);
  let tuer = null, balkon = null;
  // Wo Haustür, Terrasse und Garagentore sitzen: die Tür zur Straße hin, die Terrasse nach Süden oder Westen und von der Straße weg.
  // Angenommen, wo kein Foto die Fassade zeigt. Schlüssel einer Wand: Teil·10000 + Fläche·100 + Kante
  const wohn = !kern && !FD && o.w * o.d < 420, sg = Maps.roadSeg(CURMAP, X, S, 26); let rx = 0, rz = 0, tw = -1, te = -1, tb = -9, tt = 0.2;
  if (sg) { const t = distSeg(X, S, sg[0], sg[1], sg[2], sg[3])[1], a = sg[0] + (sg[2] - sg[0]) * t - X, b = sg[1] + (sg[3] - sg[1]) * t - S, l = Math.hypot(a, b) || 1; rx = a / l; rz = b / l; }
  const teil = fo.T.map((T, ti) => { const lo = Math.min(...T.F.map((F) => Math.min(...F.Q.map((q) => q[1])))); return A[ti] < 48 && lo < 3.9 && (ti !== haupt || A[ti] < 40); });
  const waende = (fn) => fo.T.forEach((T, ti) => T.F.forEach((F, fi) => F.Q.forEach((a, i) => { if (F.e[i] !== 1) return; const b = F.Q[(i + 1) % F.Q.length], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L > 2.2) fn(T, ti, ti * 10000 + fi * 100 + i, L, Math.min(a[1], b[1]), (b[2] - a[2]) / L, -(b[0] - a[0]) / L, Math.abs(a[1] - b[1])); })));
  waende((T, ti, k, L, mn, nx, nz, dy) => {
    if (teil[ti]) { if (mn > 2 && L > 2.6 && L < 7.5 && dy < 1.2) { const p = nx * rx + nz * rz; if (T.tp === undefined || p > T.tp + 0.01) { T.tp = p; T.tk = k; } } return; }
    const p = (ti === haupt ? 1 : 0) + Math.min(L, 8) / 8 + (nx * rx + nz * rz) * 1.6; if (mn > 2.3 && p > tb + 0.01) { tb = p; tw = k; }
  });
  if (wohn) waende((T, ti, k, L, mn, nx, nz) => { if (teil[ti] || k === tw || L < 4.5 || mn < 2.3) return; const p = nz - nx * 0.5 - (nx * rx + nz * rz) * 0.6; if (p > tt + 0.01) { tt = p; te = k; } });
  const rollo = wohn && !laeden && (hh >>> 5) % 10 < 8, rw = [0xe2dfd8, 0xc9c5bb, 0xa9a59c][(hh >>> 7) % 3];
  fo.T.forEach((T, ti) => {
    const neben = teil[ti], rc = formDach(T.rc), halle = A[ti] > 420;
    const Es = T.F.map((F) => formEbene(F.Q));
    // ---- Dachflächen mit Überstand
    T.F.forEach((F, fi) => {
      const Q = F.Q, n = Q.length, E = Es[fi], flach = E.g < 0.12, ov = flach ? 0.12 : neben ? 0.25 : halle ? 0.3 : 0.5, N = [];
      const dir = Q.map((a, i) => { const b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / L, (b[2] - a[2]) / L]; });
      for (let i = 0; i < n; i++) {
        const j = (i + n - 1) % n, a = dir[j], b = dir[i], da = F.e[j] === 1 ? ov : 0, db = F.e[i] === 1 ? ov : 0, cr = a[0] * b[1] - a[1] * b[0]; let x = Q[i][0], z = Q[i][2];
        if (da || db) {
          // Schnitt der beiden nach außen (dz, -dx) verschobenen Kanten
          if (Math.abs(cr) > 0.15) { x += (da * b[0] - db * a[0]) / cr * -1; z += (da * b[1] - db * a[1]) / cr * -1; } else { const m = Math.max(da, db); x += b[1] * m; z -= b[0] * m; }
          const l = Math.hypot(x - Q[i][0], z - Q[i][2]); if (l > 1.4) { x = Q[i][0] + (x - Q[i][0]) * 1.4 / l; z = Q[i][2] + (z - Q[i][2]) * 1.4 / l; }
        }
        N.push([X + x, Y + E.y(x, z) + 0.04, S + z]);
      }
      const l = Math.hypot(E.g, 1), nn = [E.dx * E.g / l, 1 / l, E.dz * E.g / l], rm = flach ? MT.PLATZ : ziegel;
      if (n === 3) tri(R, N[0], N[2], N[1], nn, rc, rm);
      else for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(N.map((q) => new THREE.Vector2(q[0] - X, q[2] - S)), [])) {
        const p = N[a], q = N[b], r = N[c], o2 = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
        if (o2 > 0) tri(R, p, r, q, nn, rc, rm); else tri(R, p, q, r, nn, rc, rm);
      }
      // Stirnbrett an Traufe und Ortgang
      if (detail && !neben) for (let i = 0; i < n; i++) if (F.e[i] === 1) {
        const a = N[i], b = N[(i + 1) % n], d = dir[i], t = flach ? 0.35 : 0.24, c = flach ? 0x8d8f92 : fc === 0x6b4a30 ? 0x6b4a30 : [0x7a5638, 0xe9e5dc][(hh >>> 21) & 1];
        qN(B, [b[0], b[1] - t, b[2]], [a[0], a[1] - t, a[2]], a, b, [d[1], 0, -d[0]], c, flach ? MT.METAL : MT.PLAIN);
      }
    });
    // ---- Wände unter allen freien Dachkanten
    T.F.forEach((F, fi) => {
      const Q = F.Q, n = Q.length;
      for (let i = 0; i < n; i++) {
        const k = F.e[i]; if (k !== 1 && k !== 2) continue;
        const a = Q[i], b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.1) continue;
        const tx = (b[0] - a[0]) / L, tz = (b[2] - a[2]) / L, nn = [tz, 0, -tx], mn = Math.min(a[1], b[1]), P = (t, y, off = 0) => [X + b[0] - tx * t + tz * off, Y + y, S + b[2] - tz * t - tx * off]; // t von links (außen gesehen) nach rechts
        const wk = ti * 10000 + fi * 100 + i, e = FA && FA.k.get(wk);
        if (e) { fassadeWand({ B, R, W, tri, quad, qN, tN: Z.tri, wand: Z.wand }, e, P, nn, detail); if (e.s.D !== undefined) continue; }
        const gb = Z.boden ? Z.boden(X + (a[0] + b[0]) / 2 + nn[0] * 0.5, S + (a[2] + b[2]) / 2 + nn[2] * 0.5) - Y : 0; // Boden vor dieser Wand: am Hang liegt er bergseits höher als die Nullhöhe
        const split = um === MT.FACH && !neben && mn > 4.6, ys = split ? 3.3 : -0.6; Z.wand(true); if (!e) {
        if (split) quad(B, P(0, -0.6), P(L, -0.6), P(L, ys), P(0, ys), nn, wc, MT.PLASTER);
        quad(B, P(0, ys), P(L, ys), P(L, a[1]), P(0, b[1]), nn, neben ? wc : uc, neben ? MT.PLASTER : um); } Z.wand(false);
        if (k !== 1) continue;
        if (neben) { // Garage: Tor auf der Schmalseite, sonst glatte Wände
          if (T.tk === wk) { const c = L / 2, w = Math.min(2.6, L - 0.6) / 2; const g0 = clamp(gb, 0, Math.max(0, mn - 2.2)); quad(B, P(c - w, g0, 0.06), P(c + w, g0, 0.06), P(c + w, g0 + 2.1, 0.06), P(c - w, g0 + 2.1, 0.06), nn, (FD && FD.nt) || [0xe4e4e0, 0x7a5a3e, 0x8f979c, 0x5f4a3a][(hh >>> 12) & 3], MT.BOARD); }
          continue;
        }
        // Fenster je Geschoss, nur wo die Wand hoch genug ist (am Giebel wird die Reihe nach oben schmaler)
        const fh = halle ? 3.6 : 2.75, top = Math.max(a[1], b[1]), g = (a[1] - b[1]) / L, wh = halle ? 1.3 : 1.2;
        const g0 = mn - gb > 2.3 ? Math.max(0, gb) : 0; if (!FD && wk === tw) tuer = { L, P, nn, mn, g0 };
        for (let f = 0, y = 1.15; y + wh + 0.35 < top; f++, y += fh) {
          if (y < gb + 0.5) continue; // im Hang
          let t0 = 0.75, t1 = L - 0.75; const y2 = y + wh + 0.45; // Wandhöhe an t: b[1] + g·t
          if (g > 0.02) t0 = Math.max(t0, (y2 - b[1]) / g); else if (g < -0.02) t1 = Math.min(t1, (y2 - b[1]) / g);
          if (t1 - t0 < 0.9 || (b[1] + g * (t0 + t1) / 2 < y2 - 0.01)) continue;
          if (!detail) { quad(W, P(t0 + 0.15, y, 0.045), P(t1 - 0.15, y, 0.045), P(t1 - 0.15, y + wh, 0.045), P(t0 + 0.15, y + wh, 0.045), nn, PAL.glassD, 0); continue; }
          const m = Math.max(1, Math.round((t1 - t0) / (halle ? 3.4 : 2.7))), hf = halle ? 0.9 : 0.5, u2 = split && y > ys;
          const a0 = t0 < 0.76 ? 0 : t0 + 0.09, a1 = t1 > L - 0.76 ? L : t1 - 0.09; // über die ganze Wand, sonst zeichnet sich das Stück als Rechteck ab
          Z.wand(true); qN(B, P(a0, y - 0.03, 0.07), P(a1, y - 0.03, 0.07), P(a1, y + wh + 0.03, 0.07), P(a0, y + wh + 0.03, 0.07), nn, u2 || !split ? uc : wc, u2 || !split ? um : MT.PLASTER); Z.wand(false);
          if (f && !balkon && !halle && !kern && nn[2] > 0.5 && L > 5 && mn > 4.8 && (hh >>> 19) % 5 < 2) balkon = { P, nn, L, y, tx, tz, f };
          const re = (G, c, yy, h2, hw, off, cl, mt) => qN(G, P(c - hw, yy, off), P(c + hw, yy, off), P(c + hw, yy + h2, off), P(c - hw, yy + h2, off), nn, cl, mt);
          for (let q = 0; q < m; q++) {
            const c = t0 + (q + 0.5) * (t1 - t0) / m, zu = (k) => hash01(wk + f * 31 + q * 7, hh % 9973, k); let w2 = hf, y1 = y, h2 = wh; if (y < (tuer ? tuer.g0 : 0) + 2 && tuer && tuer.P === P && Math.abs(c - L / 2) < 1.35) continue;
            let tuere = false;
            if (wohn) { // Terrassen- und Balkontür, breite Fenster zum Garten, kleine Fenster von Bad und Treppenhaus im Norden
              const z = zu(1), br = (t1 - t0) / m / 2 - 0.2;
              if ((wk === te && y - 1.15 < gb + 0.5 && q === (m >> 1)) || (balkon && balkon.P === P && f === balkon.f && q === (m >> 1))) { w2 = Math.min(1.05, br); y1 = y - 0.95; h2 = wh + 0.95; tuere = true; }
              else if (nn[2] < -0.5) { if (z < 0.2 && m > 1) continue; if (z < 0.55) { w2 = 0.32; y1 = y + 0.5; h2 = 0.7; } }
              else if (nn[2] > 0.5 ? z < 0.45 : z < 0.2) w2 = Math.min(0.85, br); else if (z > 0.86) { w2 = 0.36; y1 = y + 0.2; h2 = 1; }
            }
            re(B, c, y1 - 0.1, h2 + 0.2, w2 + 0.1, 0.14, fc, 0); re(W, c, y1, h2, w2, 0.18, PAL.glassD, 0); if (w2 > 0.4) re(B, c, y1, h2, 0.03, 0.22, fc, 0);
            if (laeden && w2 > 0.4 && w2 < 0.7) for (const s of [-1, 1]) re(B, c + s * (w2 + 0.36), y1 - 0.05, h2 + 0.1, 0.24, 0.15, shut, MT.BOARD);
            else if (rollo && zu(2) < 0.34) { const l = h2 * [0.22, 0.35, 0.6, 1][Math.floor(zu(3) * 4)]; re(B, c, y1 + h2 - l, l + 0.06, w2 + 0.03, 0.235, rw, MT.PLAIN); }
            if (tuere && wk === te && (hh >>> 22) % 4 === 0) { const mc = [0xd9793a, 0xd8c9a0, 0xb8483a, 0x8a9a6a][(hh >>> 11) & 3], u = w2 + 0.7; qN(B, P(c - u, y1 + h2 - 0.2, 2), P(c + u, y1 + h2 - 0.2, 2), P(c + u, y1 + h2 + 0.35, 0.1), P(c - u, y1 + h2 + 0.35, 0.1), [nn[0] * 0.27, 0.96, nn[2] * 0.27], mc, (hh >>> 13) % 4 ? MT.PLAIN : MT.MARKISE); qN(B, P(c + u, y1 + h2 - 0.22, 2), P(c - u, y1 + h2 - 0.22, 2), P(c - u, y1 + h2 + 0.33, 0.1), P(c + u, y1 + h2 + 0.33, 0.1), [0, -1, 0], mc, MT.PLAIN); qN(B, P(c - u, y1 + h2 - 0.42, 2), P(c + u, y1 + h2 - 0.42, 2), P(c + u, y1 + h2 - 0.2, 2), P(c - u, y1 + h2 - 0.2, 2), nn, mc, MT.PLAIN); }
          }
        }
      }
    });
    // ---- Zusätze: Gauben, Kamine, Solarfelder
    for (const q of T.Z) {
      const E = Es[q.f]; if (!E) continue;
      const P = (u, v, y) => { const x = E.x0 + v * E.dx - u * E.dz, z = E.z0 + v * E.dz + u * E.dx; return [X + x, Y + E.y(x, z) + y, S + z]; }, fn = [E.dx, 0, E.dz], sl = [-E.dz, 0, E.dx], l = Math.hypot(E.g, 1), nn = [E.dx * E.g / l, 1 / l, E.dz * E.g / l];
      const up = (p, y) => [p[0], y, p[2]];
      if (q.t === 3) { const a = P(q.u0, q.v1, 0.16), b = P(q.u1, q.v1, 0.16), c = P(q.u1, q.v0, 0.16), d = P(q.u0, q.v0, 0.16); quad(B, b, a, d, c, nn, 0x1d2c52, MT.GLAS); continue; }
      if (q.t === 2) {
        if (!detail) continue;
        const r = 0.28, p = P(q.u0, q.v0, 0), t = p[1] + q.h, bo = p[1] - 0.6, K = [[-r, r], [r, r], [r, -r], [-r, -r]].map(([a, b]) => [p[0] + a, p[2] + b]), c = [0xa65a45, 0xcfc8bc, 0x8d8a86, 0x7a4a3c][(hh >>> 17) & 3];
        for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4]; qN(B, [a[0], bo, a[1]], [b[0], bo, b[1]], [b[0], t, b[1]], [a[0], t, a[1]], [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i], c, MT.PLASTER); }
        qN(R, [K[0][0], t, K[0][1]], [K[1][0], t, K[1][1]], [K[2][0], t, K[2][1]], [K[3][0], t, K[3][1]], [0, 1, 0], 0x6a6764, MT.PLATZ); continue;
      }
      // Gaube: Front bei v1 (talwärts), Höhe h über dem Dach; hinten läuft sie ins Dach
      const w = q.u1 - q.u0, tief = Math.max(0.8, q.v1 - q.v0), h = Math.min(q.h, E.g * tief * 0.97), yv = P(q.u0, q.v1, 0)[1], gc = FD && FD.dg ? FD.dg : (hh >>> 24) % 5 < 2 ? wc : rc, gm = gc === wc || (FD && FD.dg) ? MT.PLASTER : MT.SCHINDEL, vn = q.v1;
      const pt = (u, v, y) => { const p = P(u, v, 0); p[1] = y; return p; };
      if (q.t === 0) { // Giebel: First in der Mitte, Traufen an den Seiten
        const he = Math.max(h * 0.35, h - w * 0.42), yf = yv + h, ye = yv + he, um0 = (q.u0 + q.u1) / 2, vb = vn - h / E.g, ve = vn - he / E.g, fr = vn + 0.25, ue = 0.22, sn = (h - he) / (w / 2);
        const L0 = pt(q.u0, vn, yv), R0 = pt(q.u1, vn, yv), L1 = pt(q.u0, vn, ye), R1 = pt(q.u1, vn, ye), T1 = pt(um0, vn, yf);
        quad(B, R0, L0, L1, R1, fn, gc, gm); tri(B, R1, L1, T1, fn, gc, gm);
        tri(B, L0, pt(q.u0, ve, ye), L1, [-sl[0], 0, -sl[2]], gc, gm); tri(B, R0, R1, pt(q.u1, ve, ye), sl, gc, gm);
        const s2 = Math.hypot(sn, 1), yl = ye - ue * sn;
        for (const s of [-1, 1]) { const u = s < 0 ? q.u0 - ue : q.u1 + ue, a = pt(u, fr, yl), b = pt(um0, fr, yf), c = pt(um0, vb, yf), d = pt(u, vn - (yl - yv) / E.g, yl), m = [s * sl[0] * sn / s2, 1 / s2, s * sl[2] * sn / s2]; if (s < 0) quad(R, a, d, c, b, m, rc, ziegel); else quad(R, a, b, c, d, m, rc, ziegel); }
      } else { // Schleppgaube
        const s = clamp(E.g - h / tief, 0.03, E.g * 0.6), vb = vn - h / (E.g - s), yf = yv + h, L0 = pt(q.u0, vn, yv), R0 = pt(q.u1, vn, yv), L1 = pt(q.u0, vn, yf), R1 = pt(q.u1, vn, yf), yb = yf + s * (vn - vb), s2 = Math.hypot(s, 1);
        quad(B, R0, L0, L1, R1, fn, gc, gm); tri(B, L0, pt(q.u0, vb, yb), L1, [-sl[0], 0, -sl[2]], gc, gm); tri(B, R0, R1, pt(q.u1, vb, yb), sl, gc, gm);
        const a = pt(q.u0 - 0.15, vn + 0.25, yf - 0.25 * s + 0.05), b = pt(q.u1 + 0.15, vn + 0.25, yf - 0.25 * s + 0.05), c = pt(q.u1 + 0.15, vb, yb + 0.05), d = pt(q.u0 - 0.15, vb, yb + 0.05); quad(R, b, a, d, c, [E.dx * s / s2, 1 / s2, E.dz * s / s2], rc, ziegel);
      }
      const hw = q.t === 0 ? Math.max(h * 0.35, h - w * 0.42) + 0.25 : h, wy = Math.min(1.1, hw - 0.35), nf = Math.max(1, Math.round(w / 1.7)), y1 = yv + Math.max(0.15, hw - wy - 0.2);
      if (wy > 0.35) for (let i = 0; i < nf; i++) { const c = q.u0 + (i + 0.5) * w / nf, f = Math.min(0.5, w / nf / 2 - 0.15); if (f > 0.15) quad(W, pt(c + f, vn + 0.05, y1), pt(c - f, vn + 0.05, y1), pt(c - f, vn + 0.05, y1 + wy), pt(c + f, vn + 0.05, y1 + wy), fn, PAL.glassD, 0); }
    }
  });
  // ---- Haustür, Balkon
  if (tuer) { const { L, nn, g0 } = tuer, P = (t, y, v) => tuer.P(t, y + g0, v), c = L / 2, cl = [0x5b4030, 0x8f979c, 0x34506b, 0x6a2f24, 0xe4e4e0][(hh >>> 25) % 5]; quad(B, P(c - 0.55, 0, 0.08), P(c + 0.55, 0, 0.08), P(c + 0.55, 2.15, 0.08), P(c - 0.55, 2.15, 0.08), nn, cl, MT.BOARD);
    if (detail) { qN(B, P(c - 1, 2.45, 1.1), P(c + 1, 2.45, 1.1), P(c + 1, 2.55, 0), P(c - 1, 2.55, 0), [0, 1, 0], 0x6b5a4a, MT.PLAIN); qN(B, P(c - 1, 2.35, 1.1), P(c + 1, 2.35, 1.1), P(c + 1, 2.45, 1.1), P(c - 1, 2.45, 1.1), nn, 0x6b5a4a, MT.PLAIN); } }
  if (balkon) {
    const { P, nn, L, y, tx, tz } = balkon, a = L * 0.12, b = L * 0.88, u = y - 0.95, c = [PAL.wood, 0xe6e2d8, PAL.woodD, 0x8a5a36][(hh >>> 27) & 3], t = 1.3, rl = [MT.BOARD, MT.ZIER, MT.BOARD, MT.ZIER3][(hh >>> 16) & 3];
    qN(B, P(a, u, t), P(b, u, t), P(b, u, 0), P(a, u, 0), [0, 1, 0], 0xb9b4aa, MT.PLAIN); qN(B, P(a, u - 0.16, t), P(b, u - 0.16, t), P(b, u + 0.95, t), P(a, u + 0.95, t), nn, c, rl); qN(B, P(b, u + 0.95, t - 0.06), P(a, u + 0.95, t - 0.06), P(a, u, t - 0.06), P(b, u, t - 0.06), [-nn[0], 0, -nn[2]], c, MT.BOARD);
    qN(B, P(a, u - 0.16, 0), P(a, u - 0.16, t), P(a, u + 0.95, t), P(a, u + 0.95, 0), [tx, 0, tz], c, rl); qN(B, P(b, u - 0.16, t), P(b, u - 0.16, 0), P(b, u + 0.95, 0), P(b, u + 0.95, t), [-tx, 0, -tz], c, rl);
    qN(B, P(b, u - 0.16, t), P(a, u - 0.16, t), P(a, u - 0.16, 0), P(b, u - 0.16, 0), [0, -1, 0], 0xb9b4aa, MT.PLAIN);
  }
}
