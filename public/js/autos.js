'use strict';
// Autos (geparkt und im Verkehr): vier Karosserien – Kompaktwagen, Kombi, SUV, Van – als gewölbte Blechflächen aus wenigen Maßen.
// Vorbild sind Fotos üblicher Wagen in Seiten- und Schrägansicht, ohne Marken und Zeichen.
// Nach vorn ist +x, oben y, Mitte des Wagens im Ursprung, Räder auf y = 0. Stufen: 0 nah, 1 mittel, 2 fern.
// makeAuto gibt zwei Netze: lack (weiß, wird je Wagen eingefärbt) und rest (Scheiben, Räder, Leuchten in festen Farben)

// Maße in Metern. x: Heck, Bug; ax: Achsen hinten, vorn; W halbe Breite; r Reifen; g Gürtellinie [Bug, Kotflügel, Scheibe, Heck];
// ws: Frontscheibe unten/oben; hs: Heckscheibe unten/oben; B, C: Säulen an der Gürtellinie; q: hinteres Seitenfenster bis; re: Dachreling; pl: Kunststoffbeplankung
const AUTO_TYP = {
  kompakt: { x: [-2.1, 2.14], ax: [-1.33, 1.3], W: 0.895, H: 1.47, r: 0.317, g: [0.765, 0.845, 0.94, 0.98], ws: [1.0, 0.24], hs: [-2.0, -1.68], B: -0.24, C: -1.2, q: 0, re: 0, pl: 0 },
  kombi: { x: [-2.36, 2.38], ax: [-1.34, 1.45], W: 0.915, H: 1.49, r: 0.325, g: [0.76, 0.84, 0.94, 0.99], ws: [1.1, 0.28], hs: [-2.26, -1.92], B: -0.2, C: -1.14, q: -1.98, re: 1, pl: 0 },
  suv: { x: [-2.22, 2.24], ax: [-1.33, 1.35], W: 0.92, H: 1.66, r: 0.355, g: [0.9, 0.97, 1.05, 1.1], ws: [1.0, 0.34], hs: [-2.1, -1.78], B: -0.24, C: -1.12, q: -1.72, re: 1, pl: 1 },
  van: { x: [-2.18, 2.2], ax: [-1.38, 1.3], W: 0.9, H: 1.65, r: 0.32, g: [0.79, 0.88, 1.0, 1.04], ws: [1.24, 0.42], hs: [-2.08, -1.86], B: -0.16, C: -1.08, q: -1.84, re: 1, pl: 0 },
};
const AUTO_ARTEN = Object.keys(AUTO_TYP), AUTO_STUFE = [45, 170]; // bis zu dieser Entfernung nah bzw. mittel

// Blech: sammelt Dreiecke und glättet zum Schluss die Normalen über alle Kanten unter etwa 38°, schärfere bleiben scharf
class Blech {
  constructor() { this.t = []; }
  tri(a, b, c, f, m, l, hin) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-7) return;
    if (n[0] * hin[0] + n[1] * hin[1] + n[2] * hin[2] < 0) { [b, c] = [c, b]; for (let i = 0; i < 3; i++) n[i] = -n[i]; }
    this.t.push({ p: [a, b, c], n, f, m, l });
  }
  // Viereck a b c d; hin: Richtung nach außen (sonst weg von der Wagenmitte); l: 1 = Lack
  q(a, b, c, d, f, m = 0, l = 0, hin) {
    if (!hin) { const x = (a[0] + b[0] + c[0] + d[0]) / 4; hin = [x * 0.5, (a[1] + b[1] + c[1] + d[1]) / 4 - 0.6, (a[2] + b[2] + c[2] + d[2]) / 4]; }
    this.tri(a, b, c, f, m, l, hin); this.tri(a, c, d, f, m, l, hin);
  }
  build() {
    const K = new Map(), key = (p) => Math.round(p[0] * 500) + ',' + Math.round(p[1] * 500) + ',' + Math.round(p[2] * 500), G = [new GB(), new GB()], c = new THREE.Color();
    for (const t of this.t) { t.e = Math.hypot(...t.n); for (const p of t.p) { const k = key(p); if (!K.has(k)) K.set(k, []); K.get(k).push(t); } }
    for (const t of this.t) {
      const g = G[t.l ? 0 : 1]; c.set(t.f);
      for (const p of t.p) {
        let x = 0, y = 0, z = 0; for (const o of K.get(key(p))) if ((o.n[0] * t.n[0] + o.n[1] * t.n[1] + o.n[2] * t.n[2]) / o.e / t.e > 0.79) { x += o.n[0]; y += o.n[1]; z += o.n[2]; }
        const l = Math.hypot(x, y, z) || 1; g.pos.push(p[0], p[1], p[2]); g.nor.push(x / l, y / l, z / l); g.col.push(c.r, c.g, c.b); g.mats.push(t.m);
      }
    }
    return { lack: G[0].build(), rest: G[1].build() };
  }
}

// radab: für die Fahrt (makeFahrAuto) – ohne Räder, dafür das linke Vorderrad einzeln als rad, um seine Nabe
// Mitte des vorderen und hinteren Kennzeichens [x, y, x, y] für schilder.js
function autoSchild(art) { if (!AUTO_TYP[art].kz) makeAuto(art, 2); return AUTO_TYP[art].kz; }
function makeAuto(art, stufe = 0, radab = false) {
  const BR = radab ? new Blech() : null, A = AUTO_TYP[art], B = new Blech(), nah = stufe === 0, fern = stufe === 2, WS = 0xffffff, SW = 0x17191c, GL = 0x0d1318, CH = 0xb9bec3, LA = MT.AUTOLACK, AG = MT.AUTOGLAS;
  const [x0, x1] = A.x, W = A.W, sill = A.pl ? 0.26 : 0.2, R = A.r + 0.055, auf = A.pl ? 0.11 : art === 'van' ? 0.03 : 0; // auf: um so viel höher sitzt alles beim SUV
  const lin = (P, x) => { for (let i = 1; i < P.length; i++) if (x <= P[i][0] || i === P.length - 1) return lerp(P[i - 1][1], P[i][1], clamp((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), 0, 1)); };
  // Seitenriss: Gürtellinie über x, Bug- und Hecklinie über y, Breite über y
  const gurt = (x) => lin([[x0, A.g[3]], [A.ws[0], A.g[2]], [x1 - 0.42, A.g[1]], [x1, A.g[0]]], x);
  const bugX = (y) => x1 - lin([[0.18, 0.1], [0.34, 0.015], [0.52, 0], [0.62 + auf, 0.02], [0.72 + auf, 0.04], [A.g[0], 0.085], [1.2, 0.3]], y), heckX = (y) => x0 + lin([[0.18, 0.13], [0.34, 0.02], [0.56, 0], [0.7 + auf, 0.045], [A.g[3], 0.075], [1.3, 0.1]], y);
  const breit = (y) => W * lin([[0.18, 0.93], [0.32, 0.975], [0.55, 1], [0.72 + auf, 0.992], [0.8 + auf, 0.972], [A.g[3], 0.945], [1.4, 0.9]], y);
  const T = fern ? [0, 0.62, 1] : nah ? [0, 0.3, 0.58, 0.72, 0.84, 0.93, 1] : [0, 0.58, 0.84, 1]; // Teilung quer über Bug und Heck
  const ecke = (t, a) => 0.05 * t * t + a * Math.pow(Math.max(0, (t - 0.5) / 0.5), 2.4), BUG = 0.29, HECK = 0.2;
  // Spalten der Karosserie von der Bugmitte über die Seite zur Heckmitte: {t} auf Bug (b = 1) oder Heck (b = -1), {x} auf der Seite, u = Unterkante
  const S = T.map((t) => ({ b: 1, t })), nB = fern ? 3 : nah ? 9 : 5; let sx = [];
  const bogen = (c) => { sx.push([c + R, sill]); for (let i = 0; i <= nB; i++) { const w = Math.PI * i / nB; sx.push([c + Math.cos(w) * R, A.r + Math.sin(w) * R]); } sx.push([c - R, sill]); };
  bogen(A.ax[1]); if (!fern) for (const x of nah ? [0.62, 0.2, A.B, -0.55] : [A.B]) if (x < A.ax[1] - R - 0.08 && x > A.ax[0] + R + 0.08) sx.push([x, sill]); bogen(A.ax[0]);
  for (const [x, u] of sx) S.push({ x, u }); for (const t of [...T].reverse()) S.push({ b: -1, t });
  const punkt = (s, y) => { // Punkt der Außenhaut in Spalte s auf Höhe y
    if (s.b === 1) return [bugX(y) - ecke(s.t, BUG), y, s.t * breit(y) * (0.985 + 0.015 * (1 - s.t))]; if (s.b === -1) return [heckX(y) + ecke(s.t, HECK), y, s.t * breit(y) * 0.985];
    return [s.x, y, breit(y) * lin([[x0 + 0.25, 0.985], [-1, 1], [0.9, 1], [x1 - 0.41, 0.985]], s.x)];
  };
  const oben = (s) => s.b === 1 ? lerp(A.g[0], gurt(x1 - 0.5), Math.pow(s.t, 3.5)) : s.b === -1 ? A.g[3] : gurt(s.x), unten = (s) => s.u || sill;
  const Y = fern ? [sill, 0.45, 0.62 + auf, 0.72 + auf, 9] : nah ? [sill, 0.29, 0.36, 0.44, 0.55, 0.62 + auf, 0.72 + auf, 0.8 + auf, 9] : [sill, 0.32, 0.44, 0.62 + auf, 0.72 + auf, 0.8 + auf, 9];
  // Welcher Belag auf welchem Feld: Lack, Grill, Scheinwerfer, Lufteinlass, Rückleuchte, Schweller
  const belag = (s, n, y) => {
    const t = s.b && n.b ? (s.t + n.t) / 2 : s.b || n.b ? 1 : 2, vorn = s.b === 1, hint = n.b === -1;
    if (y < 0.27 + auf * 0.6 || (A.pl && y < 0.42 && !(s.b && n.b))) return [SW, 0, 0];
    if (vorn && t <= 1) { if (y > 0.62 + auf && y < 0.72 + auf) return t > 0.58 ? [fern ? 0x8d969d : t > 0.93 && t < 1 ? 0x9a5f38 : 0x3b4248, AG, 0] : [0x141619, 0, 0]; if (y > 0.29 && y < 0.44 && t < 0.8) return [0x1b1e22, 0, 0]; }
    if (hint && t <= 1) { if (y > 0.8 + auf && t > 0.6) return [0x9c1216, AG, 0]; if (y < 0.36) return [SW, 0, 0]; }
    return [WS, LA, 1];
  };
  for (const v of [-1, 1]) {
    const M = (p) => [p[0], p[1], p[2] * v];
    for (let i = 0; i < S.length - 1; i++) {
      const s = S[i], n = S[i + 1];
      for (let j = 0; j < Y.length - 1; j++) {
        const ya = clamp(Y[j], unten(s), oben(s)), yb = clamp(Y[j + 1], unten(s), oben(s)), yc = clamp(Y[j + 1], unten(n), oben(n)), yd = clamp(Y[j], unten(n), oben(n)), [f, m, l] = belag(s, n, (ya + yb + yc + yd) / 4);
        B.q(M(punkt(s, ya)), M(punkt(s, yb)), M(punkt(n, yc)), M(punkt(n, yd)), f, m, l);
      }
    }
    // Radhäuser: Innenseite dunkel, beim SUV ein Kunststoffrand um den Ausschnitt
    for (const c of A.ax) for (let i = 0; i < nB; i++) {
      const a = Math.PI * i / nB, b = Math.PI * (i + 1) / nB, P = (w, r, z) => [c + Math.cos(w) * r, A.r + Math.sin(w) * r, z * v], za = breit(A.r + Math.sin(a) * R), zb = breit(A.r + Math.sin(b) * R), mi = (a + b) / 2;
      B.q(P(a, R, za), P(b, R, zb), P(b, R, W - 0.34), P(a, R, W - 0.34), 0x0c0d0f, 0, 0, [-Math.cos(mi), -Math.sin(mi), 0]);
      if (!fern) B.q(P(a, 0, W - 0.33), P(a, R, W - 0.33), P(b, R, W - 0.33), P(b, 0, W - 0.33), 0x0c0d0f, 0, 0, [0, 0, v]);
      if (A.pl && !fern) { const R2 = R + 0.075, z = (w) => breit(A.r + Math.sin(w) * R2) + 0.012; B.q(P(a, R, za + 0.012), P(a, R2, z(a)), P(b, R2, z(b)), P(b, R, zb + 0.012), SW, 0, 0, [0, 0, v]); }
    }
  }
  // Boden
  B.q([x0 + 0.25, sill, -W * 0.93], [x1 - 0.3, sill, -W * 0.93], [x1 - 0.3, sill, W * 0.93], [x0 + 0.25, sill, W * 0.93], 0x0e0f11, 0, 0, [0, -1, 0]);
  // Motorhaube: Netz von der Bugkante bis zur Frontscheibe, zur Mitte leicht gewölbt
  const TT = [...[...T].reverse().map((t) => -t), ...T.slice(1)], gz = W * 0.945 - 0.065, gb = A.g[2], wo = 0.05; // gz: halbe Breite des Glashauses unten
  const seite = S.filter((s) => !s.b && s.x > A.ws[0] + 0.05 && s.x < punkt({ b: 1, t: 1 }, oben({ b: 1, t: 1 }))[0] - 0.02).map((s) => s.x), hx = [...new Set((fern ? [x1 - 0.45] : seite).map((x) => Math.round(x * 100) / 100))];
  const haube = (t, i) => { // i = 0 Bugkante … hx.length + 1 Scheibe
    const a = Math.abs(t), F = punkt({ b: 1, t: a }, oben({ b: 1, t: a })), E = [A.ws[0] + 0.12 * (1 - a * a), gb + wo * (1 - a * a), a * W * 0.945], x = i === 0 ? null : i > hx.length ? A.ws[0] : hx[i - 1]; let p;
    if (i === 0) p = F; else if (i > hx.length) p = E; else { const xa = punkt({ b: 1, t: 1 }, oben({ b: 1, t: 1 }))[0], k = (xa - x) / (xa - A.ws[0]), y = gurt(x); p = [lerp(F[0], E[0], k), lerp(y, y + wo * (0.25 + 0.75 * Math.sqrt(Math.max(0, k))), 1 - a * a), a * punkt({ x }, y)[2]]; }
    return [p[0], p[1], p[2] * (t < 0 ? -1 : 1)];
  };
  for (let i = 0; i <= hx.length; i++) for (let j = 0; j < TT.length - 1; j++) B.q(haube(TT[j], i), haube(TT[j + 1], i), haube(TT[j + 1], i + 1), haube(TT[j], i + 1), WS, LA, 1, [0.1, 1, 0]);
  // Glashaus: Spalten von der Scheibenmitte über die Säulen zur Heckscheibe, je Spalte ein Punkt unten und oben; k = Feld bis zur nächsten Spalte
  const dach = A.H - 0.095, tz = W * (A.pl ? 0.7 : 0.68), xm = (A.ws[1] + A.hs[1]) / 2, xh = (A.ws[1] - A.hs[1]) / 2, dy = (x) => -0.045 * Math.pow(Math.abs(x - xm) / xh, 2.2), C = [];
  const [wu, wt] = A.ws, [hu, ht] = A.hs;
  for (const t of T) C.push({ u: [wu + 0.12 * (1 - t * t), gb + wo * (1 - t * t), t * gz], o: [wt + 0.07 * (1 - t * t), 0, t * tz], t, k: t < 0.9 ? 'v' : 'l', n: [1, 0] });
  const sp = (xu, xo, k) => C.push({ u: [xu, gurt(xu), gz], o: [xo, 0, tz], t: 1, k, n: [0, 1] });
  sp(wu - 0.17, wt - 0.1, 'g'); sp(A.B + 0.05, A.B - 0.04, 'b'); sp(A.B - 0.05, A.B - 0.12, 'g');
  if (A.q) { sp(A.C + 0.03, A.C - 0.05, 'b'); sp(A.C - 0.04, A.C - 0.11, 'g'); sp(A.q, A.q + 0.2, 'l'); } else sp(A.C - 0.12, A.C - 0.1, 'l');
  for (const t of [...T].reverse()) C.push({ u: [hu + ecke(t, HECK) * 0.8 - 0.02, A.g[3] - 0.01, t * gz], o: [ht + 0.09 * t * t - 0.03, 0, t * tz], t, k: t > 0.9 ? 'l' : 'h', n: [-1, 0] });
  for (const c of C) c.o[1] = dach + dy(c.o[0]) + 0.05 * (1 - c.t * c.t);
  const V = fern ? [0, 0.88, 1] : [0, 0.06, 0.45, 0.87, 1], gp = (c, v) => { const w = 0.028 * Math.sin(Math.PI * v); return [lerp(c.u[0], c.o[0], v) + c.n[0] * w, lerp(c.u[1], c.o[1], v), lerp(c.u[2], c.o[2], v) + c.n[1] * w]; };
  for (const v of [-1, 1]) { const M = (p) => [p[0], p[1], p[2] * v]; for (let i = 0; i < C.length - 1; i++) for (let j = 0; j < V.length - 1; j++) {
    const k = C[i].k, y = (V[j] + V[j + 1]) / 2, letzte = j === V.length - 2, F = k === 'l' || (letzte && k !== 'v') ? [WS, LA, 1] : k === 'b' ? [0x0c0e10, AG, 0] : j === 0 && !fern ? [k === 'g' && A.re ? CH : SW, k === 'g' ? AG : 0, 0] : [GL, AG, 0];
    if (k === 'v' && letzte) F[0] = 0x111417; void y; B.q(M(gp(C[i], V[j])), M(gp(C[i], V[j + 1])), M(gp(C[i + 1], V[j + 1])), M(gp(C[i + 1], V[j])), F[0], F[1], F[2]);
  } }
  // Schulter zwischen Karosserie und Glashaus, hinten der Rand der Heckklappe
  for (const v of [-1, 1]) for (let i = 0; i < S.length - 1; i++) {
    const s = S[i], n = S[i + 1]; if (s.b === 1 || (!s.b && s.x > wu + 0.35)) continue;
    const P = (c) => { const p = punkt(c, oben(c)); return [p[0], p[1], p[2] * v]; }, I = (c) => c.b ? [hu + ecke(c.t, HECK) * 0.8 + 0.05, A.g[3] + 0.012, c.t * gz * v] : [c.x, gurt(c.x) + 0.012, (gz - 0.02) * v];
    B.q(P(s), I(s), I(n), P(n), WS, LA, 1, [0, 1, 0]);
  }
  // Dach: rundet von der Dachkante zur Mitte
  const D = C.filter((c) => c.t === 1).slice(1, -1), xo = D.map((c) => c.o[0]), nD = [C[0], ...D, C[C.length - 1]];
  const dp = (t, i) => { const a = Math.abs(t), vo = i === 0, hi = i === nD.length - 1, x = vo ? wt + 0.07 * (1 - a * a) : hi ? ht + 0.09 * a * a - 0.03 : xo[i - 1]; return [x, dach + dy(x) + 0.05 * (1 - a * a) + (vo || hi ? 0 : 0.036 * (1 - Math.pow(a, 6))), t * tz]; };
  for (let i = 0; i < nD.length - 1; i++) for (let j = 0; j < TT.length - 1; j++) B.q(dp(TT[j], i), dp(TT[j + 1], i), dp(TT[j + 1], i + 1), dp(TT[j], i + 1), WS, LA, 1, [0, 1, 0]);

  // ---- Räder: Reifen mit runder Schulter, Felge mit fünf Doppelspeichen
  const kreis = (n, r, x, z) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28319) * r, A.r + Math.sin(i / n * 6.28319) * r, z]);
  for (const c of A.ax) for (const v of [-1, 1]) {
    if (BR && (c !== A.ax[1] || v > 0)) continue; const RB = BR || B;
    const n = fern ? 8 : nah ? 24 : 12, za = (W - 0.02) * v, zi = (W - 0.24) * v, ring = (a, b, f, m, h) => { for (let i = 0; i < n; i++) { const k = (i + 1) % n, w = (i + 0.5) / n * 6.28319; RB.q(a[i], b[i], b[k], a[k], f, m, 0, h ? [0, 0, v] : [Math.cos(w), Math.sin(w), 0]); } };
    const ro = kreis(n, A.r, c, za - 0.03 * v), sch = kreis(n, A.r - 0.03, c, za), fe = kreis(n, A.r * 0.71, c, za - 0.004 * v); ring(kreis(n, A.r, c, zi), ro, 0x131416, 0); ring(ro, sch, 0x16171a, 0, 1); ring(sch, fe, 0x1a1b1e, 0, 1);
    const tief = kreis(n, A.r * 0.66, c, za - (fern ? 0.01 : 0.055) * v); if (!fern) ring(fe, tief, CH, AG, 1); { const m = [c, A.r, za - (fern ? 0.01 : 0.055) * v], rd = fern ? fe : tief; for (let i = 0; i < n; i++) RB.tri(m, rd[i], rd[(i + 1) % n], fern ? 0x70767b : 0x26292d, 0, 0, [0, 0, v]); }
    if (fern) continue;
    const spe = nah ? 10 : 5, zo = za - 0.012 * v; for (let i = 0; i < spe; i++) {
      const w = nah ? Math.floor(i / 2) * 1.25664 + (i % 2 ? 0.2 : -0.2) : i * 1.25664, e = nah ? (i % 2 ? 0.1 : -0.1) : 0, br = nah ? 0.017 : 0.034, p = (r, s, z) => { const a = w + (r < 0.1 ? 0 : e * 0.6); return [c + Math.cos(a) * r - Math.sin(a) * s, A.r + Math.sin(a) * r + Math.cos(a) * s, z]; }, r1 = 0.03, r2 = A.r * 0.69;
      RB.q(p(r1, -br, zo), p(r2, -br * 1.25, zo - 0.012 * v), p(r2, br * 1.25, zo - 0.012 * v), p(r1, br, zo), 0x959ba0, AG, 0, [0, 0, v]);
      if (nah) for (const s of [-1, 1]) RB.q(p(r1, s * br, zo), p(r2, s * br * 1.25, zo - 0.012 * v), p(r2, s * br * 1.25, zo - 0.045 * v), p(r1, s * br, zo - 0.045 * v), 0x7d8388, 0, 0, [-Math.sin(w) * s, Math.cos(w) * s, 0]);
    }
    const na = kreis(nah ? 10 : 6, 0.05, c, zo + 0.004 * v); for (let i = 0; i < na.length; i++) RB.tri([c, A.r, zo + 0.008 * v], na[i], na[(i + 1) % na.length], 0x9aa0a5, AG, 0, [0, 0, v]);
  }
  // ---- Anbauteile
  const kasten = (x, y, z, l, h, b, f, m = 0, lk = 0, sch = 0) => { // Quader um (x, y, z); sch: oben um so viel nach hinten geneigt
    const P = (i, j, k) => [x + i * l / 2 - (j > 0 ? sch : 0), y + j * h / 2, z + k * b / 2];
    for (const s of [-1, 1]) { B.q(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), f, m, lk, [s, 0, 0]); B.q(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), f, m, lk, [0, s, 0]); B.q(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), f, m, lk, [0, 0, s]); }
  };
  kasten(x1 + 0.004, 0.41, 0, 0.02, 0.11, 0.52, 0xeceeec); const ky = A.re && !A.pl ? 0.8 + auf : 0.62 + auf * 0.6; kasten(heckX(ky) - 0.004, ky, 0, 0.02, 0.11, 0.52, 0xeceeec); A.kz = [x1 + 0.0165, 0.41, heckX(ky) - 0.0165, ky]; // Kennzeichen, die Schrift legt schilder.js davor
  if (fern) return B.build();
  // Scheinwerfer: zwei Linsen je Seite hinter dunklem Glas, darunter das Tagfahrlicht; Rückleuchten mit hellem Streifen
  for (const v of [-1, 1]) {
    const pt = (t, y, d) => { const p = punkt({ b: 1, t }, y); return [p[0] + d, p[1], (p[2] + d * t) * v]; }, hp = (t, y, d) => { const p = punkt({ b: -1, t }, y); return [p[0] - d, p[1], (p[2] + d * t) * v]; }, y0 = 0.67 + auf, n = nah ? 12 : 6;
    for (const t of [0.67, 0.81]) { const m = pt(t, y0 + 0.004, 0.006), K = Array.from({ length: n }, (_, i) => { const a = i / n * 6.28319; return pt(t + Math.cos(a) * 0.045, y0 + 0.004 + Math.sin(a) * 0.036, 0.004); }); for (let i = 0; i < n; i++) B.tri(m, K[i], K[(i + 1) % n], 0xe9eff2, AG, 0, [1, 0, t * 0.6 * v]); }
    const Z = nah ? [0.6, 0.72, 0.84, 0.93] : [0.6, 0.84]; for (let i = 0; i < Z.length - 1; i++) { const a = Z[i], b = Z[i + 1]; B.q(pt(a, y0 - 0.048, 0.005), pt(a, y0 - 0.036, 0.005), pt(b, y0 - 0.036, 0.005), pt(b, y0 - 0.048, 0.005), 0xf4f8fa, 0, 0, [1, 0, b * v]); }
    const ho = oben({ b: -1 }) - 0.05, H2 = nah ? [0.62, 0.72, 0.84, 0.93] : [0.62, 0.84]; for (let i = 0; i < H2.length - 1; i++) { const a = H2[i], b = H2[i + 1]; B.q(hp(a, ho - 0.055, 0.005), hp(a, ho - 0.035, 0.005), hp(b, ho - 0.035, 0.005), hp(b, ho - 0.055, 0.005), 0xd8524a, 0, 0, [-1, 0, b * v]); }
  }
  // Heckspoiler, Außenspiegel
  { const x = ht - 0.02, y = dach + dy(ht) + 0.034, z = tz * 0.86, P = [[x + 0.12, y + 0.004], [x - 0.085, y - 0.022], [x - 0.08, y - 0.046], [x + 0.03, y - 0.05]]; for (let i = 0; i < 4; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % 4]; B.q([a, b, -z], [c, d, -z], [c, d, z], [a, b, z], WS, LA, 1, [i === 0 ? 0 : i === 1 ? -1 : 0, i === 0 ? 1 : i === 1 ? 0 : -1, 0]); } for (const s of [-1, 1]) B.q(...P.map(([a, b]) => [a, b, s * z]), WS, LA, 1, [0, 0, s]); kasten(x - 0.084, y - 0.036, 0, 0.012, 0.018, 0.3, 0x8e1114, AG); }
  for (const v of [-1, 1]) {
    const mx = wu - 0.26, my = gurt(mx) + 0.1, mz = W + 0.075, n = nah ? 10 : 6, E = (i, j) => { const a = i / n * 6.28319, r = [0.72, 1, 0.8, 0.35][j], x = [-0.055, -0.02, 0.05, 0.085][j]; return [mx + x, my + Math.sin(a) * 0.068 * r, (mz + Math.cos(a) * 0.105 * r) * v]; };
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const w = (i + 0.5) / n * 6.28319; B.q(E(i, j), E(i + 1, j), E(i + 1, j + 1), E(i, j + 1), WS, LA, 1, [j === 2 ? 0.8 : 0, Math.sin(w), Math.cos(w) * v]); }
    for (let i = 0; i < n; i++) { B.tri([mx - 0.05, my, mz * v], E(i, 0), E(i + 1, 0), 0x39444d, AG, 0, [-1, 0, 0]); B.tri([mx + 0.09, my, mz * v], E(i, 3), E(i + 1, 3), WS, LA, 1, [1, 0, 0]); }
    kasten(mx + 0.02, my - 0.065, (W - 0.03) * v, 0.07, 0.035, 0.16, SW);
    // Dachreling
    if (A.re) { const X = [wt - 0.12, xm + 0.3, xm - 0.3, ht + 0.2], P = X.map((x) => [x, dach + dy(x) + 0.055, tz * 0.95 * v]); for (let i = 0; i < 3; i++) { const a = P[i], b = P[i + 1], e = 0.014; for (const [o, h] of [[[0, 1, 0], [[0, e, -e], [0, e, e]]], [[0, 0, 1], [[0, -e, e], [0, e, e]]], [[0, 0, -1], [[0, -e, -e], [0, e, -e]]]]) B.q([a[0], a[1] + h[0][1], a[2] + h[0][2]], [b[0], b[1] + h[0][1], b[2] + h[0][2]], [b[0], b[1] + h[1][1], b[2] + h[1][2]], [a[0], a[1] + h[1][1], a[2] + h[1][2]], A.pl ? CH : 0x24272b, AG, 0, o); } for (const p of [P[0], P[3]]) kasten(p[0], p[1] - 0.022, p[2], 0.12, 0.05, 0.03, A.pl ? CH : 0x24272b, AG); }
  }
  if (!nah) return B.build();
  // ---- nur nah: Türfugen, Griffe, Zierleisten im Grill, Wischer, Haubenfuge, Antenne
  const fuge = (P, w = 0.007) => { for (const v of [-1, 1]) for (let i = 0; i < P.length - 1; i++) { const [xa, ya] = P[i], [xb, yb] = P[i + 1], l = Math.hypot(xb - xa, yb - ya) || 1, ox = -(yb - ya) / l * w / 2, oy = (xb - xa) / l * w / 2, q = (x, y) => { const p = punkt({ x }, y); return [x, y, (p[2] + 0.003) * v]; }; B.q(q(xa - ox, ya - oy), q(xb - ox, yb - oy), q(xb + ox, yb + oy), q(xa + ox, ya + oy), 0x0b0c0e, 0, 0, [0, 0, v]); } };
  const yT = [sill + 0.12, 0.44, 0.55, 0.62 + auf, 0.72 + auf, 0.8 + auf], linie = (x, x2 = x) => [...yT.map((y, i) => [lerp(x2, x, Math.min(1, i / 3)), y]), [x, gurt(x) - 0.004]], tv = wu - 0.2, th2 = A.ax[0] + R + 0.02;
  fuge(linie(tv)); fuge(linie(A.B)); fuge([[Math.max(th2, A.C + 0.1), sill + 0.12], [Math.max(th2, A.C + 0.1), 0.5], [A.C - 0.02 + (A.C < A.ax[0] + 0.3 ? 0 : 0.02), 0.78 + auf], [A.C - 0.03, gurt(A.C) - 0.004]]);
  { const xs = [tv, 0.62, 0.2, A.B, -0.55, Math.max(th2, A.C + 0.1)].filter((x, i, L) => i === 0 || x < L[i - 1]); fuge(xs.map((x) => [x, sill + 0.12])); }
  for (const x of [A.B + 0.14, A.C + 0.16]) for (const v of [-1, 1]) kasten(x, 0.835 + auf, (breit(0.835 + auf) + 0.012) * v, 0.19, 0.028, 0.03, WS, LA, 1);
  for (const y of [0.645 + auf, 0.685 + auf]) for (let i = 0; i < T.length - 1; i++) if (T[i + 1] < 0.6) for (const v of [-1, 1]) { const a = punkt({ b: 1, t: T[i] }, y), b = punkt({ b: 1, t: T[i + 1] }, y), e = 0.007; B.q([a[0] + 0.006, a[1] - e, a[2] * v], [a[0] + 0.006, a[1] + e, a[2] * v], [b[0] + 0.006, b[1] + e, b[2] * v], [b[0] + 0.006, b[1] - e, b[2] * v], CH, AG, 0, [1, 0, 0]); }
  for (const v of [-1, 1]) for (let i = 0; i < hx.length + 1; i++) { const a = haube(0.93 * v, i), b = haube(0.93 * v, i + 1), e = 0.004; B.q([a[0], a[1] + 0.003, a[2] - e], [b[0], b[1] + 0.003, b[2] - e], [b[0], b[1] + 0.003, b[2] + e], [a[0], a[1] + 0.003, a[2] + e], 0x0b0c0e, 0, 0, [0, 1, 0]); }
  for (const [z0, z1] of [[0.52, -0.08], [-0.1, -0.62]]) { const p = (z, h) => { const t = Math.abs(z) / gz, w = h; return [lerp(wu + 0.12 * (1 - t * t), wt + 0.07 * (1 - t * t), w) + 0.03, lerp(gb + wo * (1 - t * t), dach, w) + 0.018, z]; }, a = p(z0, 0.02), b = p(z1, 0.07); B.q(a, [a[0], a[1] + 0.022, a[2]], [b[0], b[1] + 0.022, b[2]], b, 0x0d0e10, 0, 0, [1, 0.6, 0]); }
  { const a = [hu - 0.045, A.g[3] + 0.05, 0], b = [lerp(hu, ht, 0.22) - 0.05, lerp(A.g[3], dach, 0.22), 0.36]; B.q(a, [a[0], a[1] + 0.025, 0], [b[0], b[1] + 0.02, b[2]], b, 0x0d0e10, 0, 0, [-1, 0.4, 0]); }
  { const x = ht + 0.22, y = dach + dy(x) + 0.084, P = [[x + 0.09, y], [x - 0.07, y], [x - 0.075, y + 0.06]]; for (const v of [-1, 1]) B.tri(...P.map(([a, b], i) => [a, b, i < 2 ? 0.022 * v : 0]), WS, LA, 1, [0, 0.2, v]); }
  const E = B.build(); if (BR) { const r = BR.build().rest; r.translate(-A.ax[1], -A.r, W - 0.13); E.rad = r; } return E;
}
