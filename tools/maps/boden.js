// Boden und Grün der Orte: Bodenflächen (Asphalt, Pflaster, Gehwege, Höfe, Rasen, Beete, Hecken) und einzelne Bäume
// in public/data/maps/<id>.boden, aus dem Liegenschaftskataster ALKIS (Tatsächliche Nutzung), dem Luftbild DOP20 und der Höhe über dem Boden
// (Oberflächenmodell DOM1 minus Geländemodell DGM1). Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0. Dazu Straßenachsen und
// -beläge aus OpenStreetMap. Aufruf: node tools/maps/build.js --boden [id …], nur Regionen mit `lod2`.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { isMainThread, parentPort, workerData, ...WT } = require('worker_threads');
const { tif, inside, teile, lauf, holeBild } = require('./formen');

const ZELLE = 0.5, KACHEL = 128, NK = KACHEL / ZELLE, BLOCK = 512, NB = BLOCK / ZELLE; // Bodenraster 0,5 m, Kacheln zu 128 m, gerechnet in Blöcken zu 512 m
// Klassen des Bodenrasters (public/js/boden.js hat dieselbe Liste)
const K = { frei: 0, asphalt: 1, pflaster: 2, gehweg: 3, hof: 4, rasen: 5, beet: 6, hecke: 7, busch: 8, becken: 9, schatten: 10, band: 11, wasser: 12, einfahrt: 13, ufer: 14 };
const TB = 500;

// Vieleck mit Löchern (Ringe in Zellen) in ein Raster malen, Zellmitten zählen
function fuelle(A, n, ringe, wert, wenn) {
  let y0 = Infinity, y1 = -Infinity; for (const r of ringe) for (const q of r) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  for (let j = Math.max(0, Math.ceil(y0 - 0.5)); j <= Math.min(n - 1, Math.floor(y1 - 0.5)); j++) {
    const y = j + 0.5, X = [];
    for (const r of ringe) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if ((a[1] > y) !== (b[1] > y)) X.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    X.sort((a, b) => a - b);
    for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.ceil(X[q] - 0.5)); i <= Math.min(n - 1, Math.floor(X[q + 1] - 0.5)); i++) if (!wenn || wenn(j * n + i)) A[j * n + i] = wert;
  }
}
// Abstand (in Zellen) jeder Zelle zur nächsten, für die an(k) gilt; höchstens max
function abstand(n, an, max) {
  const D = new Float32Array(n * n).fill(max), s = Math.SQRT2;
  for (let k = 0; k < n * n; k++) if (an(k)) D[k] = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let d = D[k]; if (i) d = Math.min(d, D[k - 1] + 1); if (j) { d = Math.min(d, D[k - n] + 1); if (i) d = Math.min(d, D[k - n - 1] + s); if (i < n - 1) d = Math.min(d, D[k - n + 1] + s); } D[k] = d; }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let d = D[k]; if (i < n - 1) d = Math.min(d, D[k + 1] + 1); if (j < n - 1) { d = Math.min(d, D[k + n] + 1); if (i < n - 1) d = Math.min(d, D[k + n + 1] + s); if (i) d = Math.min(d, D[k + n - 1] + s); } D[k] = d; }
  return D;
}
// Kastenfilter (Summe und Anzahl der gültigen Zellen) mit Radius r
function mittel(n, V, W, r) {
  const T = new Float32Array(n * n), U = new Float32Array(n * n), O = new Float32Array(n * n);
  for (let j = 0; j < n; j++) { let s = 0, w = 0; for (let i = -r; i < n; i++) { if (i + r < n) { const k = j * n + i + r; s += V[k] * W[k]; w += W[k]; } if (i - r - 1 >= 0) { const k = j * n + i - r - 1; s -= V[k] * W[k]; w -= W[k]; } if (i >= 0) { T[j * n + i] = s; U[j * n + i] = w; } } }
  for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = -r; j < n; j++) { if (j + r < n) { const k = (j + r) * n + i; s += T[k]; w += U[k]; } if (j - r - 1 >= 0) { const k = (j - r - 1) * n + i; s -= T[k]; w -= U[k]; } if (j >= 0) O[j * n + i] = w > 0.5 ? s / w : NaN; } }
  return O;
}
// zusammenhängende Flecken einer Klasse unter min Zellen durch die häufigste Nachbarklasse ersetzen
function flecken(n, A, darf, min) {
  const seen = new Uint8Array(n * n), st = [], L = [];
  for (let k0 = 0; k0 < n * n; k0++) {
    if (seen[k0]) continue; const c = A[k0]; if (!darf(c)) { seen[k0] = 1; continue; }
    st.length = L.length = 0; st.push(k0); seen[k0] = 1; const N = {};
    while (st.length) { const k = st.pop(), i = k % n, j = (k - i) / n; L.push(k); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= n || y >= n) continue; const q = y * n + x; if (A[q] === c) { if (!seen[q]) { seen[q] = 1; st.push(q); } } else N[A[q]] = (N[A[q]] || 0) + 1; } }
    if (L.length < min) { const b = Object.entries(N).sort((a, b) => b[1] - a[1])[0]; if (b) for (const k of L) A[k] = +b[0]; }
  }
}

// Mehrheit im Quadrat mit Radius r (gleitendes Histogramm): glatte Ränder ohne einzelne Zellen. Straßen und Gehwege bleiben, wo sie sind
function mehrheit(n, A, r) {
  const O = A.slice(), z = new Uint16Array(15), halb = ((2 * r + 1) ** 2) >> 1;
  for (let j = r; j < n - r; j++) {
    z.fill(0); for (let v = -r; v <= r; v++) for (let u = 0; u < 2 * r + 1; u++) z[O[(j + v) * n + u]]++;
    for (let i = r; i < n - r; i++) {
      const c = O[j * n + i]; if (z[c] <= halb && c !== K.asphalt && c !== K.gehweg && c !== K.wasser || z[c] < halb * 0.6) { let e = c; for (let q = 0; q < 15; q++) if (z[q] > z[e]) e = q; A[j * n + i] = e; }
      if (i < n - r - 1) for (let v = -r; v <= r; v++) { z[O[(j + v) * n + i - r]]--; z[O[(j + v) * n + i + r + 1]]++; }
    }
  }
}
// Einzelbäume: höchste Stellen der Höhe über dem Boden, Krone = Einzugsgebiet darum herum. { i, j (Zellen), h (m), r (Kronenradius, m), f (Farbe 0–7) }
function baeume(n, H, gr, lum, haus, dHaus, rgb, weg) {
  // Raster von 1 m reicht (so fein ist das Oberflächenmodell)
  const m = n >> 1, h = new Float32Array(m * m), sm = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * 2 * n + i * 2; h[j * m + i] = haus[k] || haus[k + n + 1] || dHaus[k] < 1.6 || !(H[k] > 2.4) || H[k] > 45 ? 0 : H[k]; }
  for (let j = 1; j < m - 1; j++) for (let i = 1; i < m - 1; i++) { const k = j * m + i; if (!h[k]) continue; let s = 0, w = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const q = h[k + v * m + u], g = u && v ? 1 : u || v ? 2 : 4; if (q) { s += q * g; w += g; } } sm[k] = s / w; }
  const L = []; for (let k = 0; k < m * m; k++) if (sm[k]) L.push(k); L.sort((a, b) => sm[b] - sm[a]);
  const id = new Int32Array(m * m).fill(-1), T = [];
  for (const k of L) { // von oben nach unten: Zelle gehört zum höchsten Nachbarn oder beginnt einen neuen Baum
    let b = -1; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const q = k + v * m + u; if (id[q] >= 0 && (b < 0 || T[id[q]].h > T[b].h)) b = id[q]; }
    const i = k % m, j = (k - i) / m;
    if (b >= 0 && Math.hypot(T[b].i - i, T[b].j - j) < 2.2 + T[b].h * 0.32) { id[k] = b; T[b].n++; T[b].sx += i; T[b].sz += j; }
    else { // zu dicht an einem höheren Gipfel: dieselbe Krone
      let c = -1; for (const q of T.length > 60 ? T.nah(i, j) : T.map((_, x) => x)) if (Math.hypot(T[q].i - i, T[q].j - j) < 1.6 + T[q].h * 0.13) { c = q; break; }
      if (c >= 0) { id[k] = c; T[c].n++; T[c].sx += i; T[c].sz += j; } else { id[k] = T.length; T.push({ i, j, h: sm[k], n: 1, sx: i, sz: j }); }
      if (!T.nah) { const Z = new Map(), z = (a, b) => a * 4096 + b; T.reg = 0; T.nah = (a, b) => { for (; T.reg < T.length; T.reg++) { const t = T[T.reg], q = z(t.i >> 3, t.j >> 3); if (!Z.has(q)) Z.set(q, []); Z.get(q).push(T.reg); } const o = []; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) o.push(...(Z.get(z((a >> 3) + u, (b >> 3) + v)) || [])); return o; }; }
    }
  }
  const out = [];
  for (const t of T) {
    if (t.n < 5 || t.h < 2.8) continue;
    // Farbe aus dem besonnten Teil der Krone: 0 mittel, 1 hell, 2 gelblich, 3 dunkel (Nadelbaum), 4 rotlaubig, 5 blaugrün
    const x = Math.round(t.sx / t.n), y = Math.round(t.sz / t.n), C = [0, 0, 0, 0], R = Math.max(1, Math.round(Math.sqrt(t.n / 3.14) * 0.7));
    let g = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const k = (y + v) * 2 * n + (x + u) * 2; if (y + v < 0 || x + u < 0 || y + v >= m || x + u >= m) continue; if (lum[k] > 42) { for (let c = 0; c < 3; c++) C[c] += rgb[c][k]; C[3]++; } if (gr[k] > 0.02) g++; }
    if (C[3] < 2) { C[0] = 60; C[1] = 80; C[2] = 60; C[3] = 1; }
    const r = C[0] / C[3], gg = C[1] / C[3], b = C[2] / C[3], l = r * 0.3 + gg * 0.59 + b * 0.11, ro = (r - gg) / (l + 1);
    if (g < (2 * R + 1) ** 2 * 0.3 && ro < 0.04) continue; // kein Grün: Mast, Kran, Zelt, Lastwagen
    const kk = y * 2 * n + x * 2, dh = dHaus[kk] * ZELLE; // rotlaubig und klein an der Hauswand: Dachüberstand; auf der Straße muss es deutlich grün sein
    if (ro > 0.17) continue; // Ziegel, kein Laub
    if (ro > 0.02 && (dh < 3.5 || t.n < 12 || weg(kk))) continue;
    if ((dh < 2.6 || weg(kk)) && (g < (2 * R + 1) ** 2 * 0.6 || t.n < 7)) continue;
    const f = ro > 0.04 ? 4 : l < 74 ? (b > r ? 5 : 3) : l > 105 ? (r > gg * 0.93 ? 2 : 1) : 0;
    out.push({ i: x * 2 + 1, j: y * 2 + 1, h: t.h, r: Math.min(9, Math.sqrt(t.n / 3.14)), f });
  }
  return out;
}

// Hecken und Büsche aus den Zellen der Klassen hecke/busch: schmale Stücke als Kasten { i, j, l, w, h, a } (Winkel a = Richtung der Länge),
// runde als Busch { i, j, r, h }
function hecken(n, A, H) {
  const seen = new Uint8Array(n * n), out = [], ist = (k) => A[k] === K.hecke || A[k] === K.busch;
  const teile = (L) => {
    if (L.length < 5) return;
    let mx = 0, mz = 0; for (const k of L) { mx += k % n + 0.5; mz += ((k / n) | 0) + 0.5; } mx /= L.length; mz /= L.length;
    let a = 0, b = 0, c = 0; for (const k of L) { const x = k % n + 0.5 - mx, z = ((k / n) | 0) + 0.5 - mz; a += x * x; b += x * z; c += z * z; }
    const w = 0.5 * Math.atan2(2 * b, a - c), dx = Math.cos(w), dz = Math.sin(w), U = [], V = []; for (const k of L) { const x = k % n + 0.5 - mx, z = ((k / n) | 0) + 0.5 - mz; U.push(x * dx + z * dz); V.push(-x * dz + z * dx); }
    const us = U.slice().sort((p, q) => p - q), vs = V.slice().sort((p, q) => p - q), q = (S, f) => S[Math.min(S.length - 1, Math.floor(S.length * f))], u0 = us[0], u1 = us[us.length - 1], v0 = q(vs, 0.06), v1 = q(vs, 0.94);
    const l = (u1 - u0 + 1) * ZELLE, br = (v1 - v0 + 1) * ZELLE, voll = L.length * ZELLE * ZELLE / (l * br), hs = L.map((k) => H[k]).sort((p, r) => p - r), h = Math.min(3, hs[Math.floor(hs.length * 0.7)]);
    const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, i = mx + um * dx - vm * dz, j = mz + um * dz + vm * dx;
    if (br <= 2.6 && l >= 2.5 && l > br * 1.5 && voll > 0.62) { out.push({ i, j, l, w: Math.max(0.7, br * 0.9), h, a: w }); return; }
    if (Math.max(l, br) <= 3.6) { out.push({ i: mx, j: mz, r: Math.max(0.5, Math.sqrt(L.length * ZELLE * ZELLE / Math.PI)), h }); return; }
    const P = [], Q = []; L.forEach((k, m) => (U[m] < (us[us.length >> 1]) ? P : Q).push(k)); if (P.length && Q.length) { teile(P); teile(Q); }
  };
  for (let k0 = 0; k0 < n * n; k0++) {
    if (seen[k0] || !ist(k0)) continue; const st = [k0], L = []; seen[k0] = 1;
    while (st.length) { const k = st.pop(), i = k % n; L.push(k); for (const m of [k - 1, k + 1, k - n, k + n, k - n - 1, k - n + 1, k + n - 1, k + n + 1]) if (m >= 0 && m < n * n && !seen[m] && Math.abs(m % n - i) < 2 && ist(m)) { seen[m] = 1; st.push(m); } }
    teile(L);
  }
  return out;
}

// Autos aus dem Luftbild: Flecken von Autogröße, die sich auf besonntem Belag deutlich abheben (hell, dunkel oder farbig). { i, j, a, f }
// (f = Lack 0–6: weiß, silber, grau, schwarz, rot, blau, dunkelgrün). Pfeile und Zebrastreifen sind schmaler, Baumschatten größer
function autos(n, A, nutz, haus, dHaus, H, lum, gr, rgb) {
  const boden = (k) => !haus[k] && dHaus[k] > 1.2 && (A[k] === K.asphalt || A[k] === K.pflaster || A[k] === K.gehweg || A[k] === K.hof) && (nutz[k] === 1 || nutz[k] === 3 || nutz[k] === 6 || nutz[k] === 2) && !(H[k] > 2.8);
  const W = new Float32Array(n * n); for (let k = 0; k < n * n; k++) W[k] = boden(k) && lum[k] > 112 && lum[k] < 215 ? 1 : 0;
  const ml = mittel(n, lum, W, 9), out = [], [R, , B] = rgb, bunt = (k) => R[k] > rgb[1][k] * 1.45 && R[k] > 90 ? 4 : B[k] > R[k] * 1.35 && lum[k] > 45 && lum[k] < 150 ? 5 : 0;
  const masken = [(k) => lum[k] > ml[k] + 26, (k) => lum[k] < ml[k] - 48 && !bunt(k), (k) => bunt(k) > 0];
  for (let q = 0; q < 3; q++) {
    const M = new Uint8Array(n * n), seen = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) M[k] = boden(k) && ml[k] > 0 && gr[k] < 0.045 && masken[q](k) ? 1 : 0;
    for (let k0 = n; k0 < n * n - n; k0++) {
      if (!M[k0] || seen[k0]) continue; const st = [k0], L = []; seen[k0] = 1;
      while (st.length) { const k = st.pop(); L.push(k); for (const m of [k - 1, k + 1, k - n, k + n]) if (M[m] && !seen[m]) { seen[m] = 1; st.push(m); } }
      if (L.length < 18 || L.length > 56) continue; // 4,5–14 m² (dunkle samt eigenem Schatten)
      let mx = 0, mz = 0; for (const k of L) { mx += k % n + 0.5; mz += ((k / n) | 0) + 0.5; } mx /= L.length; mz /= L.length;
      let a = 0, b = 0, c = 0; for (const k of L) { const x = k % n + 0.5 - mx, z = ((k / n) | 0) + 0.5 - mz; a += x * x; b += x * z; c += z * z; }
      const w = 0.5 * Math.atan2(2 * b, a - c), dx = Math.cos(w), dz = Math.sin(w); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const k of L) { const x = k % n + 0.5 - mx, z = ((k / n) | 0) + 0.5 - mz, u = x * dx + z * dz, v = -x * dz + z * dx; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const l = (u1 - u0 + 1) * ZELLE, d = (v1 - v0 + 1) * ZELLE; if (l < 3.2 || l > 6.6 || d < 1.6 || d > 3.4 || l < d * 1.35 || L.length * ZELLE * ZELLE < l * d * 0.58) continue;
      let y = 0, F = 0; for (const k of L) { y += lum[k]; F += bunt(k); } y /= L.length;
      if (out.some((o) => Math.hypot(o.i - mx, o.j - mz) < 4)) continue;
      out.push({ i: mx, j: mz, a: w, f: q === 2 ? Math.round(F / L.length) : q === 0 ? (y > 196 ? 0 : 1) : y > 78 ? 2 : Math.round(mx * 7 + mz) % 6 ? 3 : 6 });
    }
  }
  return out;
}
// Strich der Breite b (m) von p nach q (Zellen)
function strich(n, A, p, q, b, wert, wenn) {
  const r = b / 2 / ZELLE, dx = q[0] - p[0], dz = q[1] - p[1], L = dx * dx + dz * dz || 1;
  for (let j = Math.max(0, Math.floor(Math.min(p[1], q[1]) - r)); j <= Math.min(n - 1, Math.max(p[1], q[1]) + r); j++) for (let i = Math.max(0, Math.floor(Math.min(p[0], q[0]) - r)); i <= Math.min(n - 1, Math.max(p[0], q[0]) + r); i++) {
    const t = Math.max(0, Math.min(1, ((i + 0.5 - p[0]) * dx + (j + 0.5 - p[1]) * dz) / L)); if (Math.hypot(i + 0.5 - p[0] - t * dx, j + 0.5 - p[1] - t * dz) <= r && wenn(j * n + i)) A[j * n + i] = wert;
  }
}

// Ortsstraße am Straßengrundstück ausrichten: Die Achse aus OSM liegt oft einen Meter daneben. Alle 3 m quer messen, wie weit das Grundstück reicht
// (Einmündungen auslassen, Median über 27 m), Fahrbahn in die Mitte; ab 7,4 m Breite beidseits ein Gehweg, ab 6,3 m einer. Rückgabe: Stücke { p, w }
function ausrichten(s, an) {
  if (s.w > 7) return [s];
  const Q = [], T = 3;
  for (let i = 0; i + 1 < s.p.length; i++) {
    const [x0, z0] = s.p[i], [x1, z1] = s.p[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.5) continue;
    const c = (x1 - x0) / l, v = (z1 - z0) / l, m = Math.max(1, Math.round(l / T));
    for (let k = i ? 1 : 0; k <= m; k++) {
      const x = x0 + (x1 - x0) * k / m, z = z0 + (z1 - z0) * k / m, at = (q) => an(x - v * q, z + c * q); let q0 = null, L = null;
      for (const q of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) if (at(q) === 1) { q0 = q; break; }
      if (q0 !== null) { let a = q0, b = q0; while (a > -9 && at(a - 0.25) === 1) a -= 0.25; while (b < 9 && at(b + 0.25) === 1) b += 0.25; if (a > -9 && b < 9 && at(a - 0.25) === 0 && at(b + 0.25) === 0 && b - a < 12.5 && b - a > 3) L = [a, b]; }
      Q.push({ x, z, c, v, L });
    }
  }
  // Gehwege je Messpunkt (0, 1 oder 2 Seiten); Abschnitte unter 40 m bekommen, was daneben gilt, sonst flattert der Rand
  const med = (V) => { V.sort((a, b) => a - b); return V[V.length >> 1]; }, out = []; let teil = null;
  for (let i = 0; i < Q.length; i++) {
    const N = Q.slice(Math.max(0, i - 4), i + 5).filter((q) => q.L), q = Q[i]; q.g = -1;
    if (N.length > 2) { q.a = med(N.map((e) => e.L[0])); q.b = med(N.map((e) => e.L[1])); const B = q.b - q.a; q.g = B >= 7.4 ? 2 : B >= 6.3 ? 1 : 0; q.r = q.a + q.b > 0 ? -0.7 : 0.7; }
  }
  for (const lang of [6, 13]) for (let i = 0; i < Q.length;) { let j = i; while (j < Q.length && Q[j].g === Q[i].g) j++; if (j - i < lang && Q[i].g > 0 && (i || j < Q.length)) { const n = i && j < Q.length ? Math.min(Math.max(Q[i - 1].g, 0), Math.max(Q[j].g, 0)) : i ? Q[i - 1].g : Q[j].g; for (let k = i; k < j; k++) Q[k].g = Math.max(0, Math.min(n, Q[k].b - Q[k].a >= 7.4 ? 2 : 1)); } i = j; }
  for (let i = 0; i < Q.length; i++) {
    const q = Q[i]; let m = 0, w = s.w, x = q.x, z = q.z;
    if (q.g >= 0) { const B = q.b - q.a; m = (q.a + q.b) / 2; if (q.g === 2) w = Math.max(4.8, B - 2 * Math.min(1.7, (B - 4.8) / 2)); else if (q.g === 1) { const E = Math.min(1.7, Math.max(1.2, B - 5)), R = Q.slice(Math.max(0, i - 13), i + 14).reduce((t, e) => t + (e.r || 0), 0) > 0 ? 1 : -1; w = B - E; m += R * E / 2; } else w = B + 0.8; x -= q.v * m; z += q.c * m; }
    if (teil && Math.abs(teil.w - w) < 0.3) teil.p.push([x, z]); else { if (teil) teil.p.push([x, z]); out.push(teil = { p: [[x, z]], w }); }
  }
  return out.filter((t) => t.p.length > 1);
}
// ein Block von 512 m (mit Rand): Klassen und Bäume
function block(D, bx, bz) {
  const RA = 16, n = NB + RA * 2 / ZELLE, x0 = bx * BLOCK - RA, z0 = bz * BLOCK - RA, n2 = n * n, { dop, dom, dgm, zuUtm } = D;
  const G = (x, z) => [(x - x0) / ZELLE, (z - z0) / ZELLE];
  // Umrechnung Karte → UTM ist auf 500 m linear genug (unter 2 cm)
  const o = zuUtm(x0, z0), ex = zuUtm(x0 + n * ZELLE, z0), ez = zuUtm(x0, z0 + n * ZELLE), ax = [(ex[0] - o[0]) / n, (ex[1] - o[1]) / n], az = [(ez[0] - o[0]) / n, (ez[1] - o[1]) / n];
  const Rr = new Float32Array(n2), Gg = new Float32Array(n2), Bb = new Float32Array(n2), H = new Float32Array(n2), ok = new Uint8Array(n2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const e = o[0] + ax[0] * (i + 0.5) + az[0] * (j + 0.5), m = o[1] + ax[1] * (i + 0.5) + az[1] * (j + 0.5), k = j * n + i; let r = 0, g = 0, b = 0, c = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = dop(e + u * 0.18, m + v * 0.18); if (q) { r += q[0]; g += q[1]; b += q[2]; c++; } }
    if (c) { Rr[k] = r / c; Gg[k] = g / c; Bb[k] = b / c; ok[k] = 1; }
    H[k] = dom(e, m) - dgm(e, m);
  }
  const haus = new Uint8Array(n2), nutz = new Uint8Array(n2); // nutz: 1 Straße, 2 Weg, 3 Platz, 4 Garten/Grün, 5 Friedhof, 6 bebaut, 7 Acker/Wiese, 8 Wald, 9 Wasser, 10 Bahn, 11 Sport
  const trifft = (q) => q[2] > x0 && q[0] < x0 + n * ZELLE && q[3] > z0 && q[1] < z0 + n * ZELLE;
  for (const p of D.haeuser) if (trifft(p.b)) fuelle(haus, n, [p.G.map((q) => G(q[0], q[1]))], 1);
  for (const p of D.nutzung) if (trifft(p.b)) fuelle(nutz, n, p.r.map((r) => r.map((q) => G(q[0], q[1]))), p.a);
  const dHaus = abstand(n, (k) => haus[k], 60);
  const lum = new Float32Array(n2), gr = new Float32Array(n2), rot = new Float32Array(n2);
  for (let k = 0; k < n2; k++) { const s = Rr[k] + Gg[k] + Bb[k] + 1; lum[k] = Rr[k] * 0.3 + Gg[k] * 0.59 + Bb[k] * 0.11; gr[k] = (2 * Gg[k] - Rr[k] - Bb[k]) / s; rot[k] = (Rr[k] - Bb[k]) / s; }
  D.probe && D.probe({ n, x0, z0, Rr, Gg, Bb, H, haus, nutz, lum, gr, rot });
  // Pflanze? Im Schatten ist alles blauer und das Grün schwächer
  const gruen = (k) => gr[k] > (lum[k] < 70 ? 0.045 : 0.055);
  // --- Straßenraum: Belag nach der Farbe im weiten Umkreis (nur besonnte Zellen ohne Bäume und Autos), sonst Asphalt
  const strasse = (k) => nutz[k] === 1 || nutz[k] === 2 || nutz[k] === 3;
  const W = new Float32Array(n2); for (let k = 0; k < n2; k++) W[k] = strasse(k) && !haus[k] && H[k] < 0.6 && lum[k] > 105 && !gruen(k) && lum[k] < 215 ? 1 : 0;
  const Wr = mittel(n, rot, W, 3), A = new Uint8Array(n2), dFahr = new Float32Array(n2).fill(99);
  // Abstand zur Straßenachse (Fahrbahn) in Metern minus halbe Breite
  for (const s0 of D.strassen) for (const s of ausrichten(s0, (x, z) => { const [i, j] = G(x, z); return i < 0 || j < 0 || i >= n || j >= n ? -1 : nutz[(j | 0) * n + (i | 0)] === 1 ? 1 : 0; })) for (let i = 0; i + 1 < s.p.length; i++) {
    const a = G(...s.p[i]), b = G(...s.p[i + 1]), hw = s.w / 2 / ZELLE, r = hw + 14, L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    for (let j = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); j <= Math.min(n - 1, Math.ceil(Math.max(a[1], b[1]) + r)); j++) for (let q = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)); q <= Math.min(n - 1, Math.ceil(Math.max(a[0], b[0]) + r)); q++) {
      const t = L ? Math.max(0, Math.min(1, ((q + 0.5 - a[0]) * (b[0] - a[0]) + (j + 0.5 - a[1]) * (b[1] - a[1])) / L)) : 0, d = Math.hypot(q + 0.5 - a[0] - t * (b[0] - a[0]), j + 0.5 - a[1] - t * (b[1] - a[1])) * ZELLE - s.w / 2; if (d < dFahr[j * n + q]) dFahr[j * n + q] = d;
    }
  }
  // Altstadt nach altstadt.js: Umriss und Asphaltfahrbahnen
  const alt2 = new Uint8Array(n2); if (D.pflaster) { fuelle(alt2, n, [D.pflaster.flaeche.map((q) => G(...q))], 1); for (const [P, b] of D.pflaster.asphalt) for (let i = 0; i + 1 < P.length; i++) strich(n, alt2, G(...P[i]), G(...P[i + 1]), b, 2, (k) => alt2[k] > 0); }
  const dRand = abstand(n, (k) => !strasse(k), 30);
  for (let k = 0; k < n2; k++) {
    const h = H[k], g = gruen(k), l = lum[k], s = Rr[k] + Gg[k] + Bb[k] + 1;
    if (strasse(k)) {
      const alt = D.altstadt && D.altstadt(x0 + (k % n + 0.5) * ZELLE, z0 + (((k / n) | 0) + 0.5) * ZELLE);
      if (alt2[k]) { A[k] = g && h > 0.7 && h < 2.2 ? (h > 1.4 ? K.busch : K.hecke) : alt2[k] === 2 ? K.asphalt : K.pflaster; continue; }
      if (alt && Wr[k] > 0.035 && !(nutz[k] === 1 && dFahr[k] < -0.2 && Wr[k] < 0.05)) A[k] = K.pflaster;
      else if (g && h < 2.2 && dFahr[k] > 0.8) A[k] = h > 0.7 ? (h > 1.4 ? K.busch : K.hecke) : l < 60 ? K.beet : K.rasen;
      else if (nutz[k] === 1 && dFahr[k] > 0.6 && dFahr[k] < 90 && dHaus[k] * ZELLE > 12 && (h > 1.5 || l < 125 || dFahr[k] > 3)) A[k] = K.rasen; // Böschung und Bankett neben der freien Strecke (auch unter Bäumen und im Schatten)
      else if (nutz[k] === 2 && dFahr[k] > 0 && D.gehweg(k)) A[k] = K.gehweg;
      else A[k] = dFahr[k] > 0.3 && dRand[k] * ZELLE < 2 && nutz[k] === 1 && dFahr[k] < 4 ? K.gehweg : K.asphalt;
      continue;
    }
    if (nutz[k] === 9) { A[k] = K.wasser; continue; }
    if (h > 2.6 && !haus[k]) { A[k] = K.schatten; continue; }        // unter Bäumen
    if (g) { A[k] = h > 0.65 && dHaus[k] > 1.5 ? (h > 1.4 ? K.busch : K.hecke) : gr[k] > 0.05 && l > 50 ? K.rasen : K.beet; continue; }
    if (Bb[k] > Rr[k] * 1.4 && Gg[k] > Rr[k] * 1.2 && l > 105 && h < 1.4) { A[k] = K.becken; continue; }
    if (rot[k] > 0.105 && l < 150 && l > 50) { A[k] = K.beet; continue; } // Erde
    A[k] = l > 165 ? K.hof : l < 60 && dHaus[k] > 14 ? K.beet : K.asphalt;
  }
  // außerhalb der Orte (weder bebaut noch Straße, weiter als 30 m vom nächsten Haus) bleibt die Wiese des Spiels; Hecken bleiben stehen
  const frei = new Uint8Array(n2);
  const dWas = abstand(n, (k) => nutz[k] === 9, 80); // Uferstreifen mitnehmen: Wo das Raster etwas zeigt, gilt seine Wasserfläche
  for (let k = 0; k < n2; k++) if (dWas[k] < 1) A[k] = K.wasser; else if (dWas[k] * ZELLE < 32 && (nutz[k] === 0 || nutz[k] > 6)) { if (A[k] !== K.hecke && A[k] !== K.busch) A[k] = K.ufer; } else if ((nutz[k] === 0 || nutz[k] === 7 || nutz[k] === 8 || nutz[k] === 10) && dHaus[k] * ZELLE > (nutz[k] === 7 ? 12 : 25)) { frei[k] = 1; if (A[k] !== K.hecke && A[k] !== K.busch) A[k] = K.frei; }
  // Mauerstreifen und Hausflächen: nächste sichere Zelle weiterführen (Dachüberstände verfälschen den Rand)
  { const zu = (k) => haus[k] || dHaus[k] < 2.2, q = [], V = new Uint8Array(n2); for (let k = 0; k < n2; k++) if (!zu(k)) { V[k] = 1; if (k > n && k < n2 - n && (zu(k - 1) || zu(k + 1) || zu(k - n) || zu(k + n))) q.push(k); }
    for (let a = 0; a < q.length; a++) { const k = q[a], i = k % n; for (const m of [k - 1, k + 1, k - n, k + n]) if (m >= 0 && m < n2 && !V[m] && Math.abs((m % n) - i) < 2) { V[m] = 1; const c = A[k]; A[m] = strasse(m) && !haus[m] ? (c === K.pflaster || c === K.gehweg ? c : A[m] === K.pflaster ? c : A[m]) : c === K.hecke || c === K.busch || c === K.schatten || c === K.becken ? K.rasen : c === K.gehweg ? K.asphalt : c; q.push(m); } } }
  // glätten: Mehrheit in 3 × 3 (zweimal), kleine Flecken auflösen
  for (let r = 0; r < 2; r++) { const O = A.slice(), z = new Uint8Array(15); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, c = O[k]; let e = 0; z.fill(0); for (let v = -n; v <= n; v += n) for (let u = -1; u < 2; u++) { const w = O[k + v + u]; if (++z[w] > z[e]) e = w; } if (z[e] > 5 && z[c] < 4) A[k] = e; } }
  flecken(n, A, (c) => c === K.becken, 24); flecken(n, A, (c) => c === K.hecke || c === K.busch, 6); flecken(n, A, (c) => c !== K.hecke && c !== K.busch && c !== K.frei && c !== K.becken, 14);
  const B = baeume(n, H, gr, lum, haus, dHaus, [Rr, Gg, Bb], (k) => nutz[k] === 1).filter((b) => { // Kronen ragen über den Fluss: Stamm ans Ufer rücken; am Ufer wachsen Laubbäume (Erle, Weide), keine Fichten
    const i = b.i | 0, j = b.j | 0, k = j * n + i; if (nutz[k] === 8 && b.h < 5) return false; if (dWas[k] < 40 && (b.f === 3 || b.f === 5)) b.f = 0; if (nutz[k] !== 9) return true;
    let e = null, d = 100; for (let v = -9; v < 10; v++) for (let u = -9; u < 10; u++) { const q = (j + v) * n + i + u; if (q >= 0 && q < n2 && nutz[q] !== 9 && !haus[q] && u * u + v * v < d) { d = u * u + v * v; e = [i + u, j + v]; } }
    if (e) { b.i = e[0]; b.j = e[1]; } return !!e;
  }).map((b) => ({ ...b, x: x0 + b.i * ZELLE, z: z0 + b.j * ZELLE })).filter((b) => b.x >= bx * BLOCK && b.x < (bx + 1) * BLOCK && b.z >= bz * BLOCK && b.z < (bz + 1) * BLOCK);
  const S = hecken(n, A, H).filter((s) => { const k = Math.min(n - 1, s.j | 0) * n + Math.min(n - 1, s.i | 0), d = dHaus[k] * ZELLE; return (s.l || s.r > 0.62) && (nutz[k] !== 7 || d < 25) && nutz[k] !== 8 && nutz[k] !== 9; }).map((s) => ({ ...s, x: x0 + s.i * ZELLE, z: z0 + s.j * ZELLE })).filter((b) => b.x >= bx * BLOCK && b.x < (bx + 1) * BLOCK && b.z >= bz * BLOCK && b.z < (bz + 1) * BLOCK);
  const V = autos(n, A, nutz, haus, dHaus, H, lum, gr, [Rr, Gg, Bb]).map((s) => ({ ...s, x: x0 + s.i * ZELLE, z: z0 + s.j * ZELLE })).filter((b) => b.x >= bx * BLOCK && b.x < (bx + 1) * BLOCK && b.z >= bz * BLOCK && b.z < (bz + 1) * BLOCK);
  const C = A.slice(); // Boden ohne Hecken, Baumschatten und Becken
  for (let k = 0; k < n2; k++) if (A[k] === K.hecke || A[k] === K.busch) C[k] = frei[k] ? K.frei : dWas[k] < 64 ? K.ufer : K.beet; else if (A[k] === K.schatten) C[k] = K.rasen; else if (A[k] === K.becken) C[k] = K.hof;
  mehrheit(n, C, 2); mehrheit(n, C, 2); flecken(n, C, (c) => c !== K.frei && c !== K.wasser, 60);
  for (let k = 0; k < n2; k++) if (C[k] === K.asphalt && !strasse(k) && !alt2[k] && nutz[k] !== 0) C[k] = K.einfahrt; // Asphaltgrau auf Grundstücken: Einfahrten und Höfe, meist Betonpflaster
  // helle Streifen und Ringe im Altstadtpflaster (regions.js), nur auf befestigtem Boden
  const fest = (k) => !haus[k] && (C[k] === K.pflaster || C[k] === K.asphalt || C[k] === K.gehweg); if (D.pflaster) for (const L of D.pflaster.streifen) for (let i = 0; i + 1 < L.length; i++) strich(n, C, G(...L[i]), G(...L[i + 1]), 0.62, K.band, fest);
  if (D.pflaster) for (const L of D.pflaster.hell || []) { fuelle(C, n, [L.map((q) => G(...q))], K.band, (k) => strasse(k) && fest(k)); }
  if (D.pflaster) for (const L of D.pflaster.kies || []) fuelle(C, n, [L.map((q) => G(...q))], K.hof, (k) => !haus[k]);
  return { n, A, B, S, V, C, H, nutz, haus, lum, gr, rot, rgb: [Rr, Gg, Bb], x0, z0 };
}

// ---------- Daten ----------
const NUTZ = { 'Straßenverkehr': 1, 'Weg': 2, 'Platz': 3, 'Friedhof': 5, 'Wohnbaufläche': 6, 'Industrie- und Gewerbefläche': 6, 'Fläche gemischter Nutzung': 6, 'Fläche besonderer funktionaler Prägung': 6, 'Landwirtschaft': 7, 'Wald': 8, 'Gehölz': 8, 'Fließgewässer': 9, 'Stehendes Gewässer': 9, 'Bahnverkehr': 10, 'Sport-, Freizeit- und Erholungsfläche': 4, 'Unland/Vegetationslose Fläche': 4, 'Halde': 4, 'Tagebau, Grube, Steinbruch': 4 };
const huelle = (r) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const q of r) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
// ALKIS „Tatsächliche Nutzung“ je Quadratkilometer (UTM), in Kartenmetern: { a: Art (NUTZ), r: Ringe, b: Hülle }
async function nutzung(kacheln, P, { cached, get, utm32 }) {
  const out = [], seen = new Set();
  for (const k of kacheln) {
    const [e, n] = k.split('_').map((v) => v * 1000), J = JSON.parse(await cached('alkis_' + k + '.json', () => get('https://owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LGL-BW_ALKIS?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=nora:v_al_tatsaechliche_nutzung&SRSNAME=urn:ogc:def:crs:EPSG::25832&COUNT=20000&OUTPUTFORMAT=application/json&BBOX=' + [e, n, e + 1000, n + 1000].join(',') + ',urn:ogc:def:crs:EPSG::25832')));
    for (const f of J.features) {
      if (!f.geometry || seen.has(f.id)) continue; seen.add(f.id);
      const p = f.properties, a = /Sportanlage/.test(p.unterart_name) ? 11 : NUTZ[p.objektname] || 6;
      for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) { const r = poly.map((ring) => ring.map((q) => P.xz(...utm32(q[0], q[1])))); out.push({ a, r, b: huelle(r[0]) }); }
    }
  }
  return out;
}
// Bildkacheln, Oberflächen- und Geländemodell mit kleinem Zwischenspeicher: dop(E, N) → [r, g, b], dom(E, N), dgm(E, N)
function quellen({ CACHE, decodePNG, unzip }) {
  const lru = (max, laden) => { const M = new Map(); let lk = null, lv = null; return (k) => { if (k === lk) return lv; let v = M.get(k); if (v === undefined) { v = laden(k); if (M.size >= max) M.delete(M.keys().next().value); } else M.delete(k); M.set(k, v); lk = k; lv = v; return v; }; };
  const da = (f) => fs.existsSync(path.join(CACHE, f));
  const bild = lru(9, (k) => (da('dopg_' + k + '.png') ? decodePNG(fs.readFileSync(path.join(CACHE, 'dopg_' + k + '.png'))) : null));
  const ho = lru(4, (k) => { const [e, n] = k.split('_').map(Number), z = 'dom1_' + (Math.floor((e - 1) / 2) * 2 + 1) + '_' + Math.floor(n / 2) * 2 + '.zip'; if (!da(z)) return null; for (const [name, read] of unzip(fs.readFileSync(path.join(CACHE, z)))) if (name.includes('dom1_32_' + k + '_1_bw') && /\.tif$/.test(name)) return tif(read()); return null; });
  const bo = lru(4, (k) => (da('dgm1_' + k + '.u16') ? new Uint16Array(new Uint8Array(fs.readFileSync(path.join(CACHE, 'dgm1_' + k + '.u16'))).buffer) : null));
  return {
    dop(e, n) { const i = Math.floor(e / TB), j = Math.floor(n / TB), t = bild(i + '_' + j); if (!t) return null; const o = ((t.h - 1 - Math.floor((n - j * TB) * 5)) * t.w + Math.floor((e - i * TB) * 5)) * t.bpp; return [t.data[o], t.data[o + 1], t.data[o + 2]]; },
    dom(e, n) { const i = Math.floor(e / 1000), j = Math.floor(n / 1000), t = ho(i + '_' + j); if (!t) return NaN; const v = t.d[(999 - Math.floor(n - j * 1000)) * 1000 + Math.floor(e - i * 1000)]; return v > 200 && v < 3000 ? v : NaN; },
    dgm(e, n) { const i = Math.floor(e / 1000), j = Math.floor(n / 1000), t = bo(i + '_' + j); if (!t) return NaN; return t[Math.floor(n - j * 1000) * 1000 + Math.floor(e - i * 1000)] / 40 || NaN; },
  };
}
// ---------- Ausgabe ----------
// Datei <id>.boden (Zahlen niedrigstes Byte zuerst; gelesen von Maps.bodenPrep in public/js/boden.js):
//   u16 Anzahl der Bodenkacheln zu 128 m, je Kachel u8 Spalte, u8 Zeile, u16 Länge fein, u16 Länge grob
//   die groben Kacheln (32 × 32 Zellen zu 4 m, für die Ansicht aus der Ferne), danach die feinen (256 × 256 Zellen zu 0,5 m)
//   der Rest: Bäume, Hecken und Büsche
// Kachel = Bitstrom, Zellen zeilenweise. Vorhersage aus links (l), oben (o) und schräg oben (s): s = l → o, sonst l. Es folgen
// abwechselnd die Länge des Laufs richtiger Vorhersagen (Exp-Golomb, k = 3) und die abweichende Klasse (1 Bit: der andere der
// beiden Nachbarn, sonst 4 Bit Klasse). Klassen: 0 frei, 1 Asphalt, 2 Pflaster, 3 Gehweg, 4 Hof, 5 Rasen, 6 Beet, 7 Streifen im Pflaster, 8 Wasser, 9 Einfahrt (befestigt, aber keine Straße), 10 Ufer (Wiese wie ringsum, aber sicher kein Wasser)
class Bits { constructor() { this.b = []; this.v = 0; this.n = 0; } put(v, n) { for (let i = n - 1; i >= 0; i--) { this.v = this.v << 1 | (v >> i & 1); if (++this.n === 8) { this.b.push(this.v); this.v = this.n = 0; } } } eg(v, k) { v += 1 << k; const n = 32 - Math.clz32(v); this.put(0, n - 1 - k); this.put(v, n); } ende() { while (this.n) this.put(0, 1); return Buffer.from(this.b); } }
function packe(T, n) {
  const B = new Bits(); let lauf = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, l = i ? T[k - 1] : j ? T[k - n] : 0, o = j ? T[k - n] : l, s = i && j ? T[k - n - 1] : o, p = s === l ? o : l;
    if (T[k] === p) { lauf++; continue; }
    B.eg(lauf, 3); lauf = 0; const a = p === l ? o : l; if (a !== p) { if (T[k] === a) { B.put(1, 1); continue; } B.put(0, 1); } B.put(T[k], 4);
  }
  B.eg(lauf, 3); return B.ende();
}
// grobe Kachel: häufigste Klasse je 4 m, Asphalt und Pflaster zählen etwas mehr (schmale Straßen sollen nicht zerreißen)
function groeber(T) {
  const n = NK / 8, O = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) z[T[(j * 8 + v) * NK + i * 8 + u]]++; z[2] += z[7]; z[7] = 0; z[1] *= 1.3; let e = 0; for (let q = 1; q < 11; q++) if (z[q] > z[e]) e = q; O[j * n + i] = e; }
  return O;
}
const ZU = [0, 1, 2, 3, 4, 5, 6, 0, 0, 0, 0, 7, 8, 9, 10];

// Altstadt aus altstadt.js in Meter dieser Karte
function umrechnen(P, { proj }) {
  const A = require('./altstadt'), P0 = proj({ lat: 48.015, lon: 8.930, world: 12800 }), u = (q) => P.xz(...P0.ll(...q));
  return { flaeche: A.flaeche.map(u), asphalt: A.asphalt.map(([L, b]) => [L.map(u), b]), streifen: A.streifen.map((L) => L.map(u)), hell: A.hell.map((L) => L.map(u)), kies: A.kies.map((L) => L.map(u)) };
}
// Brücken: wo Straßen und Wege das Wasser kreuzen, als [x0, z0, x1, z1, Breite, Art] (Dezimeter; Art 0 Weg, 1 Straße, 2 mit Mittellinie)
function bruecken(M, nass) {
  const at = (x, z) => { const T = nass.get(Math.floor(x / KACHEL) + '_' + Math.floor(z / KACHEL)); return T && T[Math.floor((z % KACHEL) / ZELLE) * NK + Math.floor((x % KACHEL) / ZELLE)] === 8; }, out = [];
  const zug = (P, w, art) => {
    let a = null, e = null; const zu = () => { if (a && Math.hypot(e[0] - a[0], e[1] - a[1]) > 2.5) { const q = [...a, ...e, w, art].map((v, i) => (i < 5 ? Math.round(v * 10) : v)); if (!out.some((o) => Math.hypot((o[0] + o[2] - q[0] - q[2]) / 2, (o[1] + o[3] - q[1] - q[3]) / 2) < 45)) out.push(q); } a = null; };
    for (let i = 0; i + 1 < P.length; i++) {
      const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dz), n = Math.ceil(L), s = w / 2 + 2.5; if (!n) continue;
      for (let q = 0; q < n; q++) { const x = P[i][0] + dx * q / n, z = P[i][1] + dz * q / n, u = -dz / L * s, v = dx / L * s; if (at(x, z) || (at(x + u, z + v) && at(x - u, z - v))) { if (!a) a = [x, z]; e = [x, z]; } else if (a && Math.hypot(x - e[0], z - e[1]) > 4) zu(); }
    }
    zu();
  };
  for (const r of [...M.roads].sort((a, b) => b.w - a.w)) zug(r.p, r.w, /^(primary|secondary|trunk)/.test(r.k) ? 2 : 1);
  for (const t of M.tracks || []) { const p = []; for (let i = 1; i + 1 < t.length; i += 2) p.push([t[i], t[i + 1]]); zug(p, 3, 0); }
  return out;
}
module.exports = async function refreshBoden(R, deps) {
  if (!R.lod2) return;
  const { OUT, proj, cached, get, unzip, utm32, toUtm32, overpass, lglQuelle } = deps, f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R), zuUtm = (x, z) => toUtm32(...P.ll(x, z));
  const tl = await teile(R, P, deps), haeuser = tl.map((p) => ({ G: p.G, b: huelle(p.G) })), cnt = new Map();
  for (const h of haeuser) { const x = Math.floor((h.b[0] + h.b[2]) / 2 / BLOCK), z = Math.floor((h.b[1] + h.b[3]) / 2 / BLOCK), k = x + '_' + z; if (x >= 0 && z >= 0 && (x + 1) * BLOCK <= R.world && (z + 1) * BLOCK <= R.world) cnt.set(k, (cnt.get(k) || 0) + 1); }
  const L = [...cnt].filter((q) => q[1] > 1).map((q) => q[0].split('_').map(Number)), km = new Set(), dk = new Set(), bk = new Set();
  for (const [x, z] of L) for (let a = -16; a <= BLOCK + 16; a += 34) for (let b = -16; b <= BLOCK + 16; b += 34) { const [e, n] = zuUtm(x * BLOCK + a, z * BLOCK + b), i = Math.floor(e / 1000), j = Math.floor(n / 1000); km.add(i + '_' + j); dk.add((Math.floor((i - 1) / 2) * 2 + 1) + '_' + Math.floor(j / 2) * 2); bk.add(Math.floor(e / TB) + '_' + Math.floor(n / TB)); }
  await lauf([...bk], (k) => holeBild(k, cached, get), 4);
  await lauf([...dk], (k) => cached('dom1_' + k + '.zip', () => get('https://opengeodata.lgl-bw.de/data/dom1/dom1_32_' + k + '_2_bw.zip')), 2);
  await deps.dgmSampler([...dk]).load();
  const nutz = await nutzung([...km], P, deps), strassen = M.roads.map((r) => ({ p: r.p, w: r.w }));
  const jobs = L.slice(), res = [], W = Math.min(6, Math.max(1, Math.floor(os.cpus().length / 2)), jobs.length);
  await Promise.all(Array.from({ length: W }, () => new Promise((ok, no) => {
    const w = new WT.Worker(__filename, { workerData: { boden: 1, R: { id: R.id, lat: R.lat, lon: R.lon, world: R.world }, nutzung: nutz, haeuser, strassen, pflaster: umrechnen(P, deps), alt: (R.pflaster || []).map(([la, lo, r]) => [...P.xz(la, lo), r]) } });
    const next = () => { const j = jobs.shift(); w.postMessage(j || null); if (!j) ok(); };
    w.on('message', (m) => { if (m.r) res.push(m.r); next(); }); w.on('error', no); next();
  })));
  res.sort((a, b) => a.bz - b.bz || a.bx - b.bx);
  // Wo der Wald des Spiels steht (OSM-Maske samt Umgebung), braucht es keine einzelnen Bäume
  const wm = Buffer.from(M.mask.forest, 'base64'), wn = M.mask.n, wd = (x, z) => { const i = Math.floor(x / M.world * wn), j = Math.floor(z / M.world * wn), k = j * wn + i; return i >= 0 && j >= 0 && i < wn && j < wn && (wm[k >> 3] >> (k & 7) & 1); }, imWald = (b) => wd(b.x, b.z) && wd(b.x + 18, b.z) && wd(b.x - 18, b.z) && wd(b.x, b.z + 18) && wd(b.x, b.z - 18);
  // Häuser aus OSM, die es im LoD2 nicht gibt, zeichnet das Spiel als Rechteck: Dort dürfen keine Bäume und Autos stehen
  const inEck = (Q, x, z) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > z) !== (Q[j][1] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; };
  const oGrid = new Map(); for (const b of M.buildings) { const [x, z] = b; if (haeuser.some((h) => x > h.b[0] - 3 && x < h.b[2] + 3 && z > h.b[1] - 3 && z < h.b[3] + 3 && (inEck(h.G, x, z) || h.G.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3)))) continue; const k = Math.floor(x / 128) + '_' + Math.floor(z / 128); if (!oGrid.has(k)) oGrid.set(k, []); oGrid.get(k).push(b); }
  const ohneForm = ({ x, z }) => { for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) for (const [bx, bz, w, d, a] of oGrid.get((Math.floor(x / 128) + u) + '_' + (Math.floor(z / 128) + v)) || []) { const c = Math.cos(a), s = Math.sin(a), dx = x - bx, dz = z - bz; if (Math.abs(c * dx + s * dz) < w / 2 + 0.5 && Math.abs(-s * dx + c * dz) < d / 2 + 0.5) return true; } return false; };
  // Bodenkacheln; nass: Kacheln mit Wasser, für die Brücken
  const nass = new Map();
  const kach = [], G = []; const Z = { baeume: 0, hecken: 0, buesche: 0, autos: 0 }, N = Math.round(BLOCK / KACHEL), T = new Uint8Array(NK * NK);
  for (const r of res) for (let tz = 0; tz < N; tz++) for (let tx = 0; tx < N; tx++) {
    let n = 0; for (let j = 0; j < NK; j++) for (let i = 0; i < NK; i++) { const c = ZU[r.C[(tz * NK + j) * NB + tx * NK + i]]; T[j * NK + i] = c; if (c) n++; }
    const X = r.bx * N + tx, Y = r.bz * N + tz, x0 = X * KACHEL, z0 = Y * KACHEL, drin = (b) => b.x >= x0 && b.x < x0 + KACHEL && b.z >= z0 && b.z < z0 + KACHEL;
    if (T.includes(8)) nass.set(X + '_' + Y, T.slice());
    if (n > 40) kach.push({ X, Y, f: packe(T, NK), g: packe(groeber(T), NK / 8) });
    // Grün: je Kachel Spalte, Zeile, dann Bäume (Anzahl u16; x, z je 0,5 m, Höhe 0,2 m, Radius 0,3 m · 8 + Farbe), Hecken (Anzahl u16; x, z,
    // Länge 0,25 m, Breite 0,2 m · 16 + Höhe 0,2 m, Winkel π/256) Büsche (Anzahl u16; x, z, Radius 0,15 m · 16 + Höhe 0,2 m)
    // und Autos (Anzahl u16; x, z, Winkel π/31 · 8 + Lack)
    const b = r.B.filter((q) => drin(q) && !imWald(q) && !ohneForm(q)), h = r.S.filter((s) => s.l && drin(s)), u = r.S.filter((s) => !s.l && drin(s)), v = r.V.filter((q) => drin(q) && !ohneForm(q)); if (!b.length && !h.length && !u.length && !v.length) continue;
    const c8 = (v, m = 255) => Math.max(0, Math.min(m, Math.round(v))), p = (q) => G.push(Math.min(255, Math.floor((q.x - x0) * 2)), Math.min(255, Math.floor((q.z - z0) * 2))), w2 = (v) => G.push(v & 255, v >> 8);
    G.push(X, Y); w2(b.length); for (const q of b) { p(q); G.push(c8(q.h * 5), c8(q.r / 0.3, 31) * 8 + q.f); } w2(h.length); for (const q of h) { p(q); G.push(c8(q.l * 4), c8(q.w * 5, 15) * 16 + c8(q.h * 5, 15), c8(((q.a / Math.PI) % 1 + 1) % 1 * 256) & 255); } w2(u.length); for (const q of u) { p(q); G.push(c8(q.r / 0.15, 15) * 16 + c8(q.h * 5, 15)); }
    w2(v.length); for (const q of v) { p(q); G.push(c8(((q.a / Math.PI) % 1 + 1) % 1 * 31, 31) * 8 + q.f); } Z.autos += v.length;
    Z.baeume += b.length; Z.hecken += h.length; Z.buesche += u.length;
  }
  const kopf = Buffer.alloc(2 + kach.length * 6); kopf.writeUInt16LE(kach.length, 0); kach.forEach((q, i) => { const o = 2 + i * 6; kopf[o] = q.X; kopf[o + 1] = q.Y; kopf.writeUInt16LE(q.f.length, o + 2); kopf.writeUInt16LE(q.g.length, o + 4); });
  const roh = Buffer.concat([kopf, ...kach.map((q) => q.g), ...kach.map((q) => q.f), Buffer.from(G)]);
  // M.bodenV = Prüfsumme für die Adresse (Zwischenspeicher)
  M.brueck = bruecken(M, nass);
  delete M.boden; delete M.gruen; M.bodenV = require('crypto').createHash('sha1').update(roh).digest('hex').slice(0, 8); fs.writeFileSync(path.join(OUT, R.id + '.boden'), roh);
  lglQuelle(M); fs.writeFileSync(f, JSON.stringify(M));
  console.log('▶', R.name, '· Boden', kach.length, 'Kacheln', Math.round((roh.length - G.length) / 1024) + ' KB · Bäume', Z.baeume, '· Hecken', Z.hecken, '· Büsche', Z.buesche, '· Autos', Z.autos, '·', Math.round(G.length / 1024) + ' KB');
};
if (!isMainThread && workerData && workerData.boden) {
  const { DEPS } = require('./build'), D = workerData, P = DEPS.proj(D.R);
  const Q = { ...quellen(DEPS), zuUtm: (x, z) => DEPS.toUtm32(...P.ll(x, z)), nutzung: D.nutzung, haeuser: D.haeuser, strassen: D.strassen, pflaster: D.pflaster, gehweg: () => true, altstadt: (x, z) => D.alt.some((a) => Math.hypot(x - a[0], z - a[1]) < a[2]) };
  parentPort.on('message', (j) => {
    if (!j) { parentPort.close(); return; }
    const r = block(Q, j[0], j[1]), ra = (r.n - NB) / 2, C = new Uint8Array(NB * NB); for (let y = 0; y < NB; y++) for (let x = 0; x < NB; x++) C[y * NB + x] = r.C[(y + ra) * r.n + x + ra];
    parentPort.postMessage({ r: { bx: j[0], bz: j[1], C, B: r.B.map(({ x, z, h, r, f }) => ({ x, z, h, r, f })), S: r.S, V: r.V } });
  });
}
Object.assign(module.exports, { packe, umrechnen, nutzung, quellen, huelle, NUTZ, block, fuelle, abstand, mittel, flecken, K, ZELLE, KACHEL, BLOCK, NB, tif, inside });
