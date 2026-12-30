'use strict';
// Fridingen außerhalb der Altstadt, nach eigenen Luftaufnahmen eines Fridingers nachgebaut (die Fotos sind nicht enthalten):
// Schulzentrum, Freibad, Tennis- und Sportplätze, Festhalle mit überdachtem Donausteg, Sägewerk, Kraftwerk an der Bära,
// Hammerwerk, Fabrikhallen, moderne Häuser am Barbaraweg und die Ruine Maria Hilf. Lage und Grundrisse: amtliches Luftbild (DOP20)
// und 3D-Gebäudemodell (LoD2) des LGL Baden-Württemberg. Baukasten, Koordinaten und Wandnummern wie in fridingen.js.
// Flache Dächer, Plätze und Becken tragen MT.PLATZ: im Sommer genau die angegebene Farbe, im Winter Schnee.

const AN = { weiss: 0xf1f1ee, beton: 0xb9b7b1, kies: 0x7c7a77, kiesd: 0x55524f, glas: 0x9fb6c2, solar: 0x1d2c52, sand: 0xe0cfa2, rot: 0xb5503f, asche: 0xcf7747 };

// Haus zum Eintrag in FRIDINGEN_ANL_AT; h.P rechnet Weltkoordinaten um, h.T setzt einen Teilbau an Weltkoordinaten (Drehung wr)
function an(id, tief = 3) {
  const [x, z, r, L, T, e, f] = FRIDINGEN_ANL_AT[id], h = new FHaus(L, T, e, f), c = Math.cos(r), s = Math.sin(r); h.tief = tief;
  h.P = (a, b) => [(a - x) * c + (b - z) * s, (b - z) * c - (a - x) * s];
  h.T = (a, b, wr, ...m) => { const p = h.P(a, b); return beTeil(h, p[0], p[1], wr - r, ...m); };
  return h;
}
// Quader ohne Boden im Hausraster (auch in gedrehten Teilbauten)
function anQ(h, x0, x1, y0, y1, z0, z1, c, m = MT.PLAIN, G = h.B, oben = true) {
  const W = (x, y, z) => h.w3(x, y, z); G.mt(m);
  if (oben) h.fl(G, [W(x0, y1, z1), W(x1, y1, z1), W(x1, y1, z0), W(x0, y1, z0)], c);
  h.fl(G, [W(x0, y0, z1), W(x1, y0, z1), W(x1, y1, z1), W(x0, y1, z1)], c); h.fl(G, [W(x1, y0, z0), W(x0, y0, z0), W(x0, y1, z0), W(x1, y1, z0)], c);
  h.fl(G, [W(x1, y0, z1), W(x1, y0, z0), W(x1, y1, z0), W(x1, y1, z1)], c); h.fl(G, [W(x0, y0, z0), W(x0, y0, z1), W(x0, y1, z1), W(x0, y1, z0)], c); G.mt(MT.PLAIN);
}
// waagrechte Fläche (Platz, Dach, Linie)
function anP(h, x0, x1, z0, z1, y, c, G = h.R, m = MT.PLATZ) { G.mt(m); h.fl(G, [h.w3(x0, y, z1), h.w3(x1, y, z1), h.w3(x1, y, z0), h.w3(x0, y, z0)], c); G.mt(MT.PLAIN); }
// Flachdach mit Attika: o Überstand, hh Höhe der Kante, br deren Farbe
function anFl(h, c, o = {}) {
  const u = o.o ?? 0.25, hh = o.hh ?? 0.5, [x0, x1, z0, z1] = o.r || [-h.x, h.x, -h.z, h.z], y = o.y ?? h.f;
  anQ(h, x0 - u, x1 + u, y - hh + 0.2, y + 0.2, z0 - u, z1 + u, o.br ?? 0x4a4c4e); if (u > 0.4) { h.B.mt(MT.PLAIN); h.fl(h.B, [h.w3(x0 - u, y - hh + 0.2, z0 - u), h.w3(x1 + u, y - hh + 0.2, z0 - u), h.w3(x1 + u, y - hh + 0.2, z1 + u), h.w3(x0 - u, y - hh + 0.2, z1 + u)], o.br ?? 0x4a4c4e); }
  anP(h, x0 - u + 0.2, x1 + u - 0.2, z0 - u + 0.2, z1 + u - 0.2, y + 0.24, c);
}
// Fensterband: n Scheiben zwischen u0 und u1
function anB(h, s, u0, u1, y, hh, n, o = {}) {
  const t = o.t ?? 0.09, w = (u1 - u0) / n; h.B.mt(MT.PLAIN); h.wf(h.B, s, [[u0, y], [u1, y], [u1, y + hh], [u0, y + hh]], 0.06, o.f ?? 0xe9e9e6, o.at); h.W.mt(MT.PLAIN);
  for (let i = 0; i < n; i++) for (let k = 0; k < (o.r ?? 1); k++) { const a = u0 + i * w + t, c = y + hh * k / (o.r ?? 1) + t, d = hh / (o.r ?? 1) - 2 * t; h.wf(h.W, s, [[a, c], [a + w - 2 * t, c], [a + w - 2 * t, c + d], [a, c + d]], 0.1, PAL.win, o.at); }
}
// Lichtfirst auf dem Flachdach: entlang x (oder z) von a bis b, Mitte m, Breite w, Höhe hh
function anR(h, a, b, m, w, hh, y, o = {}) {
  const W = (l, yy, q) => (o.z ? h.w3(q, yy, l) : h.w3(l, yy, q)), B = h.B, S = o.saege; B.mt(MT.GLAS);
  const F = [[W(a, y, m + w / 2), W(b, y, m + w / 2), W(b, y + hh, S ? m + w / 2 : m), W(a, y + hh, S ? m + w / 2 : m)], [W(b, y, m - w / 2), W(a, y, m - w / 2), W(a, y + hh, S ? m + w / 2 : m), W(b, y + hh, S ? m + w / 2 : m)], [W(b, y, m + w / 2), W(b, y, m - w / 2), W(b, y + hh, S ? m + w / 2 : m)], [W(a, y, m - w / 2), W(a, y, m + w / 2), W(a, y + hh, S ? m + w / 2 : m)]];
  F.forEach((P, i) => { B.mt(i > 1 ? MT.PLAIN : MT.GLAS); h.fl(B, o.z ? P.reverse() : P, i > 1 ? 0x8d8f90 : o.c ?? AN.glas); }); B.mt(MT.PLAIN);
}
// Solarfeld flach geneigt
function anS(h, x0, x1, z0, z1, y, d = 0.35) { h.B.mt(MT.GLAS); h.fl(h.B, [h.w3(x0, y, z1), h.w3(x1, y, z1), h.w3(x1, y + d, z0), h.w3(x0, y + d, z0)], AN.solar); h.B.mt(MT.PLAIN); }
// Rechteck auf einer Satteldachseite q (±1), t 0 = Traufe … 1 = First
function anD(h, q, x0, x1, t0, t1, c, m, G = h.B) {
  const e = h.e[q < 0 ? 0 : 1], P = (x, t) => h.w3(x, lerp(e, h.f, t) + 0.26, lerp(q * h.z, h.v, t)), L = [P(x0, t0), P(x1, t0), P(x1, t1), P(x0, t1)]; G.mt(m); h.fl(G, q > 0 ? L : L.reverse(), c); G.mt(MT.PLAIN);
}
// Pultdach: von e[0] (Wand 1) nach e[1] (Wand 0)
function anPu(h, c, o = {}) {
  const u = o.o ?? 0.7, g = o.g ?? u, [a, b] = h.e, m = (b - a) / (2 * h.z), X = h.x + g, Z = h.z + u, y = (z) => a + m * (z + h.z), W = (x, z, d) => h.w3(x, y(z) + d, z), br = o.br ?? 0x5c6066, B = h.B;
  h.R.mt(MT.PLATZ); h.fl(h.R, [W(-X, Z, 0.32), W(X, Z, 0.32), W(X, -Z, 0.32), W(-X, -Z, 0.32)], c); h.R.mt(MT.PLAIN); B.mt(MT.PLAIN);
  h.fl(B, [W(-X, -Z, 0), W(X, -Z, 0), W(X, Z, 0), W(-X, Z, 0)], o.un ?? 0xa8794e); const E = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]];
  for (let i = 0; i < 4; i++) { const p = E[i], q = E[(i + 1) % 4]; h.fl(B, [W(p[0], p[1], 0), W(q[0], q[1], 0), W(q[0], q[1], 0.32), W(p[0], p[1], 0.32)], br); }
}
const anPult = (h, a, b) => { h.e = [a, b]; h.f = Math.max(a, b); h.v = (b > a ? 1 : -1) * (h.z - 0.01); return h; };
// Stützen entlang x bei z
const anSt = (h, n, x0, x1, z, y0, y1, c, w = 0.24) => { for (const x of beN(n, x0, x1)) anQ(h, x - w / 2, x + w / 2, y0, y1, z - w / 2, z + w / 2, c, MT.PLAIN, h.B, false); };
// Platz als niedriges Podest mit Farbe
function anPl(h, x0, x1, z0, z1, y, c, rand = AN.beton) { anQ(h, x0, x1, -h.tief, y, z0, z1, rand, MT.PLAIN, h.B, false); anP(h, x0, x1, z0, z1, y, c); }
// Vieleck um u nach außen versetzt (Reihenfolge wie beMauer: Nord → West → Süd → Ost)
function anVer(P, u) {
  const n = P.length, N = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  return P.map((p, i) => { const a = N[(i + n - 1) % n], b = N[i], d = u / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * d, p[1] + (a[1] + b[1]) * d]; });
}
// Körper über einem Vieleck: Wände bis zur Dachfläche Y (Zahl oder Funktion von x, z), darauf eine Dachplatte mit Kante
function anVk(h, P, y0, Y, c, o = {}) {
  const y = typeof Y === 'number' ? () => Y : Y, n = P.length, B = h.B; B.mt(o.m ?? MT.PLASTER);
  for (let i = 0; i < n; i++) { if (o.nur && !o.nur.includes(i)) continue; const a = P[i], b = P[(i + 1) % n]; h.fl(B, [h.w3(a[0], y0, a[1]), h.w3(b[0], y0, b[1]), h.w3(b[0], y(...b), b[1]), h.w3(a[0], y(...a), a[1])], c); }
  if (o.dach == null) { B.mt(MT.PLAIN); return P; }
  const Q = anVer(P, o.u ?? 0.3), t = o.t ?? 0.35, br = o.br ?? 0x8296a3; B.mt(MT.PLAIN);
  for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i + 1) % n]; h.fl(B, [h.w3(a[0], y(...a) - 0.1, a[1]), h.w3(b[0], y(...b) - 0.1, b[1]), h.w3(b[0], y(...b) + t, b[1]), h.w3(a[0], y(...a) + t, a[1])], br); }
  if ((o.u ?? 0.3) > 0.4) h.fl(B, Q.slice().reverse().map(([x, z]) => h.w3(x, y(x, z) - 0.1, z)), o.un ?? br);
  h.R.mt(o.dm ?? MT.PLATZ); h.fl(h.R, Q.map(([x, z]) => h.w3(x, y(x, z) + t, z)), o.dach); h.R.mt(MT.PLAIN); return P;
}
// Bruchsteinmauerwerk als Quader: unregelmäßige Steine auf dunkler Fuge (nur für kleine, auffällige Bauteile wie den Kamin)
function anBruch(h, x0, x1, y0, y1, z0, z1, F = [0xb9b2a4, 0xa39c8f, 0xcac4b7, 0x938a7c], g = 0.5) {
  anQ(h, x0, x1, y0, y1, z0, z1, 0x877e70, MT.PLASTER); const B = h.B; B.mt(MT.PLAIN); let n = 1;
  for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z0], [x0, z0]], [[x1, z1], [x1, z0]], [[x0, z0], [x0, z1]]]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u, y) => h.w3(a[0] + ux * u - uz * 0.03, y, a[1] + uz * u + ux * 0.03);
    for (let y = Math.max(y0, 0); y < y1 - 0.1; ) { const hh = Math.min(g * (0.7 + (n * 29 % 13) / 20), y1 - y); for (let u = 0; u < L - 0.05; ) { n++; let w = g * (0.8 + (n * 17 % 11) / 9); if (L - u - w < 0.2) w = L - u; const j = (n * 7 % 5) * 0.012; h.fl(B, [P(u + 0.03, y + 0.03 + j), P(u + w - 0.03, y + 0.03), P(u + w - 0.04, y + hh - 0.02 - j), P(u + 0.04 + j, y + hh - 0.02)], F[n * 13 % 7 % F.length]); u += w; } y += hh; }
  }
}
// Findling: kantiger Block aus wenigen Flächen
const anFind = (h, x, y, z, r, i, c) => { const p = h.w3(x, y, z), k = (i * 37 % 11) / 11; h.B.mt(MT.PLAIN).cyl(r * (0.45 + k * 0.25), r, r * (1 + k * 0.5), 5, p[0], p[1], p[2], c ?? [0xa9a59b, 0x97938a, 0xb7b2a6][i % 3], (k - 0.5) * 0.5, (k - 0.4) * 0.6, i * 1.7); };
// Sonnenschirm, offen oder geschlossen
const anSchirm = (h, x, y, z, c, zu) => { const p = h.w3(x, y, z); h.B.mt(MT.PLAIN).cyl(0.04, 0.04, 2.7, 5, p[0], p[1], p[2], 0xd0d0cc); if (zu) h.B.cone(0.22, 1.9, 6, p[0], p[1] + 1, p[2], c); else h.B.cone(1.8, 0.6, 8, p[0], p[1] + 2.2, p[2], c); };
// Tisch mit vier Stühlen
const anTisch = (h, x, y, z, c = 0x9b9b98) => { anQ(h, x - 0.6, x + 0.6, y + 0.7, y + 0.76, z - 0.4, z + 0.4, c); anQ(h, x - 0.05, x + 0.05, y, y + 0.7, z - 0.05, z + 0.05, 0x6a6a68, MT.PLAIN, h.B, false); for (const [a, b] of [[-0.35, -0.7], [0.35, -0.7], [-0.35, 0.7], [0.35, 0.7]]) { anQ(h, x + a - 0.2, x + a + 0.2, y + 0.4, y + 0.46, z + b - 0.2, z + b + 0.2, 0x3b3d40); anQ(h, x + a - 0.2, x + a + 0.2, y + 0.4, y + 0.85, z + b * 1.28 - 0.03, z + b * 1.28 + 0.03, 0x3b3d40); } };
// Tennisfeld: Mitte, Länge entlang x; Linien und Netz
function anTennis(h, cx, cz, y, c) {
  const l = 11.9, w = 5.5, L = (a, b, d, e) => anP(h, cx + a, cx + b, cz + d, cz + e, y + 0.05, 0xf2f0ea); if (c != null) anP(h, cx - l - 1.5, cx + l + 1.5, cz - w - 1.5, cz + w + 1.5, y + 0.02, c);
  for (const q of [-1, 1]) { L(-l, l, q * w - 0.07, q * w + 0.07); L(-l, l, q * 4.1 - 0.06, q * 4.1 + 0.06); L(q * l - 0.08, q * l + 0.08, -w, w); L(q * 6.4 - 0.06, q * 6.4 + 0.06, -4.1, 4.1); } L(-6.4, 6.4, -0.06, 0.06);
  anQ(h, cx - 0.04, cx + 0.04, y, y + 0.95, cz - 6.2, cz + 6.2, 0x7d8a84);
}
// Ballfangzaun: Pfosten und zwei Holme
function anZaun(h, P, y, hh, c = 0x3f6b52) {
  for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 6)); for (let k = 0; k < n; k++) { const x = lerp(a[0], b[0], k / n), z = lerp(a[1], b[1], k / n); anQ(h, x - 0.05, x + 0.05, y, y + hh, z - 0.05, z + 0.05, c, MT.PLAIN, h.B, false); } for (const q of [hh * 0.5, hh]) anQ(h, Math.min(a[0], b[0]) - 0.03, Math.max(a[0], b[0]) + 0.03, y + q - 0.06, y + q, Math.min(a[1], b[1]) - 0.03, Math.max(a[1], b[1]) + 0.03, c); }
}
// Hallentor
const anTor = (h, s, us, w, hh, c, at) => { for (const u of us) { h.B.mt(MT.METAL); h.wf(h.B, s, [[u - w / 2, 0], [u + w / 2, 0], [u + w / 2, hh], [u - w / 2, hh]], 0.07, c, at); h.B.mt(MT.PLAIN); } };

const ANLAGEN = {
  // ---------- Schulzentrum ----------
  // Schule: quadratischer Holzbau mit weißem Blechdach, dunkler Dachhof mit Oberlichtern, verglaster Eingang im Osten; überdachter Gang
  schule_f() {
    const h = an('schule_f'), y = 10, w = 0xa96a3f; h.wand([[0.4, AN.beton], [y, w, MT.BOARD]]); anFl(h, 0xe8eaec, { o: 0.7, hh: 0.45, br: 0xf4f4f2 });
    anP(h, -6, 19.3, -6, 11, y + 0.3, 0x4b4c4e); for (const x of [-3, 1.5, 6, 10.5]) anR(h, -4.2, 9.2, x, 1.9, 0.75, y + 0.3, { z: 1 });
    for (const s of [0, 1, 3]) for (const q of [1.1, 4.3, 7.4]) anB(h, s, -h.hb(s) + 1.2, h.hb(s) - 1.2, q, 1.65, 13, { f: 0x6a4630 });
    for (const [a, b] of [[-17, -12], [7.2, 17]]) for (const q of [1.1, 4.3, 7.4]) anB(h, 2, a, b, q, 1.65, 4, { f: 0x6a4630 });
    anB(h, 2, -11, 6, 0.1, 9.2, 9, { f: 0x35383b, r: 3 }); anQ(h, 18.9, 22.4, 3, 3.3, -5, 0.5, 0xb03a30); anSt(h, 2, 22, 22, -4.7, 0, 3, 0x55585a); anSt(h, 1, 22, 22, 0.2, 0, 3, 0x55585a);
    const g = h.T(5990, 6010, -0.58, 62, 4.6, 3.2, 3.2); anFl(g, AN.kiesd, { o: 0.2, br: 0x3f3d3c }); anSt(g, 13, -30, 30, 2, -2, 2.9, 0x4a4846); anSt(g, 13, -30, 30, -2, -2, 2.9, 0x4a4846);
    return h.fertig();
  },
  // zwei dunkle Pavillons mit schrägen Reihen von Sheds
  pav_f() {
    const h = an('pav_f'), y = 8.3; mhWand(h); h.wand([[3.6, 0x8d857b, MT.CONCRETE], [4.4, 0x4a4542], [y, 0x5f5953, MT.BOARD]]); anFl(h, AN.kiesd, { o: 0.5, hh: 1.1, br: 0x45403c });
    for (const s of [0, 1, 2, 3]) { anB(h, s, -h.hb(s) + 1.5, h.hb(s) - 1.5, 0.9, 2.1, 9, { f: 0x3d3936 }); anB(h, s, -h.hb(s) + 0.8, h.hb(s) - 0.8, 5, 1.7, 11, { f: 0x3d3936 }); }
    const t = h.T(5996, 5988.5, 0.02, 20, 20, y, y); [[-9, 7.5, 4.6], [-6, 9, 8], [-3, 9.5, 9.5], [0, 9.5, 9.5], [3, 8.5, 9.5], [6, 6, 8]].forEach(([z, a, b]) => anR(t, -a, b, z, 1.7, 0.8, y + 0.24));
    return h.fertig();
  },
  pavb_f() {
    const h = an('pavb_f'), y = 8.8, P = [[6060.4, 5943.5], [6037, 5954], [6037, 5967.5], [6065.5, 5979.5], [6079, 5968], [6070, 5957]].map((p) => h.P(...p)), O = (k) => P.map(([x, z]) => [x * k, z * k]);
    beMauer(h, P, -3, 3.6, 0x8d857b, MT.CONCRETE); beMauer(h, P, 3.6, 7.9, 0x5f5953, MT.BOARD); beMauer(h, O(1.025), 7.7, y + 0.25, 0x45403c, MT.PLAIN); h.B.mt(MT.PLAIN); h.fl(h.B, O(1.025).reverse().map(([x, z]) => h.w3(x, 7.7, z)), 0x45403c); h.R.mt(MT.PLATZ); h.fl(h.R, O(1.02).map(([x, z]) => h.w3(x, y + 0.2, z)), AN.kiesd); h.R.mt(MT.PLAIN);
    for (let i = 0; i < P.length; i++) { const w = beWand(h, P[i], P[(i + 1) % P.length], y), n = Math.round(w.x * 2 / 2.2); anB(w, 0, -w.x + 0.8, w.x - 0.8, 0.9, 2.1, n, { f: 0x3d3936, at: 0 }); anB(w, 0, -w.x + 0.8, w.x - 0.8, 5, 1.7, n, { f: 0x3d3936, at: 0 }); }
    const t = h.T(6058, 5961, 1.36, 30, 30, y, y); [[-14, -3, 3.5], [-9.5, -6, 9], [-5, -8.5, 11.5], [-0.5, -10.5, 10], [4, -12, 8.5], [8.5, -11, 6.5], [13, -9.5, 4.5], [17.5, -5, 2.5]].forEach(([z, a, b]) => anR(t, a, b, z, 2, 0.9, y + 0.22));
    return h.fertig();
  },
  // Sport- und Festhalle: hohe Halle mit Lichtbändern und Solarreihen, flacher Umkleidetrakt im Nordwesten
  sport_f() {
    const h = an('sport_f'), y = 8.9; mhWand(h); h.wand([[3.4, 0xa39c92, MT.CONCRETE], [y, 0x4c5654, MT.METAL]]); anFl(h, 0xb4b6b4, { o: 0.9, hh: 1.3, br: 0x3f4b49 });
    for (const x of [-14.5, 0, 14.5]) anR(h, -14.5, 14.5, x, 3.4, 1.1, y + 0.24, { z: 1, c: 0xe4e6e2 }); for (const x of [-9.6, -5.4, 4.9, 9.1]) for (let k = 0; k < 8; k++) anS(h, x - 1.8, x + 1.8, -14 + k * 3.6, -11.3 + k * 3.6, y + 0.34, 0.5);
    anB(h, 0, -20, 20, 0.6, 2.4, 14, { f: 0x3a3f40 }); anB(h, 2, -14, 14, 4.6, 2.2, 12, { f: 0x3a3f40 });
    const f = mhWand(h.teil(-1, -23.6, 50, 11, 4, 4)); f.wand([[4, 0x9d968c, MT.CONCRETE]], [1, 2, 3]); anFl(f, 0xa3a4a2, { br: 0x4a4c4b, r: [-25, 25, -5.5, 4.6] }); anB(f, 1, -22, 22, 1.4, 1.5, 18, { f: 0x3a3f40 }); f.to(1, 3, 3, 2.6, 0x37424a, { gl: 1 });
    return h.fertig();
  },
  klub_f() {
    const h = an('klub_f'), w = 0xf2efe8; h.rc = 0xc6c9ca; h.wand([[99, w]]); h.dach(MT.PLATZ, { o: 0.9, g: 0.6, br: 0xe6e6e2 }); for (const [a, b] of [[-12.5, -4.6], [-4, 4], [4.6, 12.5]]) anD(h, -1, a, b, 0.12, 0.92, AN.solar, MT.GLAS);
    for (const s of [0, 1]) { h.fe(s, [-11, -8, 2, 5, 8, 11], 1, 1.4, 1.2, { f: 0x6b4a34, si: 0 }); h.to(s, -3, 1.6, 2.2, 0x6b4a34, { gl: 1 }); } anQ(h, -9, 9, 2.7, 2.8, h.z, h.z + 4, 0xd8ddd8); anSt(h, 4, -8.8, 8.8, h.z + 3.9, -1, 2.7, 0x8a8c8e, 0.12); return h.fertig();
  },
  // ---------- Freibad ----------
  bad_f() {
    const h = an('bad_f'), y = 3.2; mhWand(h); h.wand([[y, 0x7c5b44, MT.BOARD]]); anFl(h, 0x8b857c, { o: 1.2, hh: 0.6, br: 0x4a3b32 }); for (const z of [-4.5, -2.6, 2.4, 4.3]) anS(h, -13, 13, z - 0.55, z + 0.55, y + 0.3, 0.45); for (const x of [-8, -2, 4, 10]) anQ(h, x - 0.6, x + 0.6, y + 0.2, y + 0.7, -0.6, 0.6, 0xdfe3e4);
    anB(h, 1, -13, 13, 0.8, 1.8, 13, { f: 0x3d2f28 }); anB(h, 0, -13, 13, 0.8, 1.8, 13, { f: 0x3d2f28 }); anB(h, 2, -5, 5, 0.1, 2.6, 5, { f: 0x3d2f28 });
    for (const [x, z, c] of [[19, -3.5, 0xf4f4f0], [19.5, 1, 0xd2503c], [23, -1.5, 0xf4f4f0], [22.5, 3, 0xd2503c], [18.5, 5, 0xf4f4f0]]) { const p = h.w3(x, 0, z); h.B.cyl(0.05, 0.05, 2.5, 5, p[0], 0, p[2], 0x8a8c8e); h.B.cone(1.6, 0.7, 8, p[0], 2.3, p[2], c); anQ(h, x - 0.5, x + 0.5, 0, 0.75, z + 0.4, z + 1.4, 0x8a5a3a); }
    return h.fertig();
  },
  becken_f() {
    const h = an('becken_f', 2), y = 0.35, bl = 0x3fb9dc; anPl(h, -h.x, h.x, -h.z, h.z, y, 0xd6d0c6);
    const M = (x0, x1, z0, z1, c) => { anP(h, x0, x1, z0, z1, y + 0.06, c); };
    anP(h, -9.7, 13.5, -11, 7.4, y + 0.03, 0xf0f1ef); anP(h, 4, 17.7, 7.4, 14.2, y + 0.03, 0xf0f1ef); M(-9.2, 13, -10.5, 6.9, bl); M(4.5, 17.2, 6.9, 13.7, 0x7fd3e6); anP(h, -9.2, 2, -10.5, 6.9, y + 0.08, 0x2fa3d0);
    for (let i = 1; i < 7; i++) anP(h, -8.5, 12, -10.5 + i * 2.45 - 0.1, -10.5 + i * 2.45 + 0.1, y + 0.1, 0x1f5f94);
    anQ(h, -13.4, -12.8, y, 1.35, 3.3, 4.1, 0x9aa2a6); anQ(h, -13.4, -8.4, 1.35, 1.45, 3.45, 3.95, 0xf2f3f1); for (let i = 0; i < 6; i++) anQ(h, -10.6, -10, y, 0.8, -9.6 + i * 2.45, -9 + i * 2.45, 0xf4f4f2);
    { // Wendelrutsche: grüne Rinne um einen Mast, Turm mit Treppe
      const cx = 4, cz = 10, R = 2.1, g = 0x4fb39c, N = 30, U = Math.PI * 3.4, st = (x0, y0, z0, x1, y1, z1, b, t, c, o = 0) => { const p = h.w3(x0, 0, z0), q = h.w3(x1, 0, z1), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), L = Math.hypot(l, y1 - y0) + 0.06; h.B.add(new THREE.BoxGeometry(L, t, b), c, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -Math.atan2(dz, dx), Math.atan2(y1 - y0, l), 'YZX')).setPosition((p[0] + q[0]) / 2, (y0 + y1) / 2 + o, (p[2] + q[2]) / 2)); };
      h.B.mt(MT.PLAIN); const P = (i, r) => { const w = Math.PI + U * i / N; return [cx + Math.cos(w) * r, 4.4 - 3.7 * i / N, cz - Math.sin(w) * r]; };
      for (let i = 0; i < N; i++) { const a = P(i, R), b = P(i + 1, R); st(...a, ...b, 0.95, 0.08, g); for (const r of [R - 0.45, R + 0.45]) st(...P(i, r), ...P(i + 1, r), 0.07, 0.5, g, 0.25); }
      anQ(h, cx - 0.12, cx + 0.12, y, 5.2, cz - 0.12, cz + 0.12, 0xe4e8e8); for (let i = 3; i < N; i += 5) { const a = P(i, R); st(cx, a[1] - 0.1, cz, a[0], a[1] - 0.1, a[2], 0.1, 0.1, 0xe4e8e8); }
      anQ(h, -0.2, 1.9, 4.3, 4.42, cz - 0.9, cz + 0.9, 0xb9c0c0); for (const x of [-0.1, 1.5]) for (const z of [cz - 0.8, cz + 0.7]) anQ(h, x, x + 0.1, y, 5.4, z, z + 0.1, 0xe4e8e8); for (const z of [cz - 0.8, cz + 0.7]) anQ(h, -0.1, 1.6, 5.3, 5.4, z, z + 0.1, 0xe4e8e8);
      for (let i = 0; i < 14; i++) anQ(h, -0.5 - i * 0.3, -0.18 - i * 0.3, 4.05 - i * 0.29, 4.15 - i * 0.29, cz - 0.5, cz + 0.5, 0xb9c0c0); for (const z of [cz - 0.55, cz + 0.55]) { st(-0.2, 4.1, z, -4.4, 0.3, z, 0.06, 0.2, 0xe4e8e8); st(-0.2, 5.1, z, -4.4, 1.3, z, 0.05, 0.05, 0xe4e8e8); }
    }
    anQ(h, -h.x, 0.5, y, y + 0.9, h.z - 0.5, h.z, 0x3f6636); anQ(h, -h.x, -h.x + 0.5, y, y + 0.9, -h.z, h.z, 0x3f6636); return h.fertig();
  },
  // ---------- Sportplätze ----------
  tennis_f() {
    const h = an('tennis_f', 2), y = 0.3, A = [6068.5, 6083], B = [6051, 6120], C = [6037, 6108.5], fl = (p, L, T, c) => { const [x, z] = h.P(...p); anPl(h, x - L / 2, x + L / 2, z - T / 2, z + T / 2, y, c); return [x, z]; };
    const a = fl(A, 41, 37, AN.asche), b = fl(B, 37, 18.4, AN.asche), c = fl(C, 37, 18.4, 0x8d9a68); for (const q of [-9, 9]) anTennis(h, a[0], a[1] + q, y); anTennis(h, b[0], b[1], y); anTennis(h, c[0], c[1], y, 0xb35a41);
    const x0 = Math.min(b[0], c[0]) - 18.6, x1 = a[0] + 20.6, z0 = a[1] - 18.6, z1 = a[1] + 18.6; anZaun(h, [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], y, 3.2); return h.fertig();
  },
  tennisb_f() { const h = an('tennisb_f', 2), y = 0.3, X = h.x, Z = h.z; anPl(h, -X, X, -Z, Z, y, 0xa9ab78); for (const q of [-9, 9]) anTennis(h, 0, q, y); anZaun(h, [[-X, -Z], [X, -Z], [X, Z], [-X, Z], [-X, -Z]], y, 3.2); return h.fertig(); },
  // rotes Kleinspielfeld, Geräteschuppen, Beachplatz
  spiel_f() {
    const h = an('spiel_f', 2), y = 0.25, a = h.T(5983.5, 6201.5, -0.733, 28, 15.5, 1, 1), s = h.T(6005, 6173, 0.785, 34, 15, 1, 1), g = h.T(5992, 6178, 0.757, 25, 9, 2.6, 3.9);
    anPl(a, -14, 14, -7.7, 7.7, y, AN.rot); for (const q of [-1, 1]) { anP(a, -13, 13, q * 6.9 - 0.06, q * 6.9 + 0.06, y + 0.04, 0xf2f0ea); anP(a, q * 13 - 0.06, q * 13 + 0.06, -6.9, 6.9, y + 0.04, 0xf2f0ea); anQ(a, q * 13.3 - 0.05, q * 13.3 + 0.05, y, y + 2.1, -1.6, -1.5, 0xf4f4f4); anQ(a, q * 13.3 - 0.05, q * 13.3 + 0.05, y, y + 2.1, 1.5, 1.6, 0xf4f4f4); anQ(a, q * 13.3 - 0.05, q * 13.3 + 0.05, y + 2, y + 2.1, -1.6, 1.6, 0xf4f4f4); } anP(a, -0.06, 0.06, -6.9, 6.9, y + 0.04, 0xf2f0ea);
    anPl(s, -17, 17, -7.5, 7.5, y, AN.sand); for (const q of [-1, 1]) anQ(s, -0.06, 0.06, y, y + 2.4, q * 5, q * 5 + 0.12, 0x6b5a4a); anQ(s, -0.03, 0.03, y + 1.5, y + 2.4, -5, 5, 0x4a4c4e);
    g.rc = 0x9a4a44; g.wand([[99, 0xe8e2d6]]); g.dach(MT.PLATZ, { o: 0.6, br: 0x7a3a34 }); anTor(g, 1, [-9, -3, 3, 9], 3.4, 2.2, 0x8a4038); return h.fertig();
  },
  lauf_f() { const h = an('lauf_f', 3), y = 0.2; anPl(h, -h.x, h.x, -h.z, h.z, y, AN.rot); for (let i = 0; i <= 5; i++) { const z = -3 + i * 1.2; anP(h, -h.x + 3, h.x - 3, z - 0.05, z + 0.05, y + 0.04, 0xf2f0ea); } for (const x of [-50, 50]) anP(h, x - 0.1, x + 0.1, -3, 3, y + 0.05, 0xf2f0ea); return h.fertig(); },
  // ---------- an der Donaubrücke ----------
  // Festhalle: flaches Satteldach aus braunem Wellblech, verglaster Giebel zur Donau, dunkler Schornsteinturm
  fest_f() {
    const h = an('fest_f'), w = AN.weiss; h.rc = 0x6e4d45; h.wand([[99, w]]); h.dach(MT.PLATZ, { o: 0.5, g: 0.6, br: 0xe4e2dc });
    for (const [a, b] of [[-9.3, -4.9], [-4.6, -0.2], [0.2, 4.6]]) anB(h, 2, a, b, 0.5, 3.6, 2, { f: 0xdfe3e2 }); anB(h, 2, 4.9, 8.6, 0.5, 3.6, 2, { f: 0x2f3234 }); h.B.mt(MT.PLAIN); for (const u of [-9.6, -4.75, 0, 4.75, 9]) h.wf(h.B, 2, [[u - 0.12, 0], [u + 0.12, 0], [u + 0.12, 5], [u - 0.12, 5]], 0.16, 0xffffff);
    anB(h, 1, -10, 10, 2.6, 1.4, 10, { f: 0xc9cdcc }); h.to(1, 0, 3, 2.5, 0x3b4146, { gl: 1 }); anB(h, 3, -7, 7, 0.3, 2.6, 7, { f: 0xc9cdcc });
    const a = mhWand(h.teil(-6, 17, 13.5, 9, 3.6, 3.6)); a.wand([[99, w]], [0, 2, 3]); anFl(a, 0xb7b3a8, { br: 0xe4e2dc }); anB(a, 0, -5, 3, 1, 1.4, 4); a.to(0, 5, 1.2, 2.2, 0x6b4a34);
    anQ(h, -14.6, -12.4, -2, 11.5, 13.6, 15.8, 0x3e4247, MT.METAL); return h.fertig();
  },
  schuppen_f() { const h = an('schuppen_f'); h.rc = 0x8b9197; h.wand([[99, 0xd9d4c4]]); h.B.mt(MT.BOARD); for (const s of [2, 3]) h.wf(h.B, s, [[-4.6, 4.6], [4.6, 4.6], [0, 6.4]], 0.04, 0xa98456); h.dach(MT.PLATZ, { o: 0.6, br: 0x7a7e82 }); anTor(h, 1, [-7.5, -2.5, 2.5, 7.5], 4, 3.6, 0x9aa09a); anB(h, 0, -9, 9, 2.6, 1, 9); return h.fertig(); },
  // überdachter Holzsteg über die Donau, zwei Quergiebel
  steg_f() {
    const h = an('steg_f', 0), B = h.B, X = h.x, hz = 0x8a5a38, D = 1.2; h.e = [D + 3.2, D + 3.2]; h.f = D + 4.9; h.rc = undefined; h.dach(MT.ROOF_R, { o: 0.7, g: 0.5, br: hz });
    anQ(h, -X, X, D - 0.5, D, -2.1, 2.1, 0x6b4a34, MT.DECK); B.mt(MT.BOARD); h.fl(B, [h.w3(-X, D - 0.5, -2.1), h.w3(X, D - 0.5, -2.1), h.w3(X, D - 0.5, 2.1), h.w3(-X, D - 0.5, 2.1)], 0x4a3626); B.mt(MT.PLAIN);
    for (const q of [-1, 1]) { anQ(h, -X, X, D + 0.1, D + 1.15, q * 2.05 - 0.05, q * 2.05 + 0.05, hz, MT.BOARD); anQ(h, -X, X, D + 2.95, D + 3.25, q * 2.05 - 0.1, q * 2.05 + 0.1, hz); const n = 16; anSt(h, n, -X + 0.2, X - 0.2, q * 2.05, D - 0.5, D + 3, hz, 0.22); const s = q > 0 ? 0 : 1; for (let i = 0; i < n - 1; i++) { const a = -X + 0.2 + i * (2 * X - 0.4) / (n - 1), b = a + (2 * X - 0.4) / (n - 1), k = i < n / 2 ? 0 : 1; h.wf(B, s, k ? [[b - 0.2, D + 1.2], [b, D + 1.2], [a + 0.2, D + 2.95], [a, D + 2.95]] : [[a, D + 1.2], [a + 0.2, D + 1.2], [b, D + 2.95], [b - 0.2, D + 2.95]], -0.02, hz, 2.05); } }
    for (const x of [-21.4, 8.1]) { const t = h.teil(x, 0, 6.6, 4.6, D + 3.2, D + 4.9, 0, true); t.dach(MT.ROOF_R, { o: 0.4, g: 0.3, br: hz }); B.mt(MT.BOARD); for (const s of [2, 3]) h.fl(B, [t.p(s, -2.3, D + 3.2), t.p(s, 2.3, D + 3.2), t.p(s, 0, D + 4.9)], hz); B.mt(MT.PLAIN); }
    for (const x of [-X + 1.5, -21.4, 8.1, X - 1.5]) anQ(h, x - 0.5, x + 0.5, -7, D - 0.5, -2, 2, AN.beton, MT.CONCRETE); return h.fertig();
  },
  // Bauhof und Feuerwehr: dunkle Halle mit Lichtkuppeln, brauner Mittelbau, rot gedeckte Halle mit Solardach
  feuer_f() {
    const h = an('feuer_f', 5), w = 0xe9e7e0, a = h.T(6260, 5720, -0.408, 40, 17.5, 5.2, 7), b = h.T(6274, 5740, -0.408, 22, 18, 5.6, 7.2), c = h.T(6291.6, 5744.4, -0.3, 22, 11, 4.6, 6); a.rc = 0x484d55; b.rc = 0x74605a; c.rc = 0x8f4038;
    for (const t of [a, b, c]) { t.wand([[1, 0xb5b0a5], [99, w]]); t.dach(MT.PLATZ, { o: 0.4, g: 0.4, br: 0xd4d2ca }); } for (const q of [-1, 1]) { for (const x of [-13, -8, -3, 2, 7, 12]) anD(a, q, x - 1.2, x + 1.2, 0.35, 0.62, 0xe6e9ea, MT.PLAIN); for (const x of [-7.2, 0, 7.2]) anD(c, q, x - 3.4, x + 3.4, 0.1, 0.92, AN.solar, MT.GLAS); for (const x of [-6, 0, 6]) anD(b, q, x - 0.7, x + 0.7, 0.4, 0.6, 0xe6e9ea, MT.PLAIN); }
    anB(a, 1, -18, 18, 2.4, 1.4, 14); anB(a, 0, -18, -2, 2.4, 1.4, 7); anTor(a, 2, [-4.4, 0, 4.4], 3.8, 4, 0xb03a30); anTor(b, 2, [-4.5, 0, 4.5], 3.8, 4, 0xb03a30); anTor(c, 1, [-7.5, -2.5, 2.5, 7.5], 4, 3.6, 0x9aa09a); anB(b, 0, -9, 9, 1, 1.4, 8); return h.fertig();
  },
  // ---------- Sägewerk ----------
  // lange offene Halle, braunes Blech in zwei Tönen, davor Rundholzpolter
  saege_f() {
    const h = an('saege_f'), X = h.x, hz = 0x6d523f, B = h.B; h.rc = 0x8a6d64; h.wand([[0.5, AN.beton], [99, hz, MT.BOARD]], [1, 2, 3]); h.dach(MT.PLATZ, { o: 1.4, g: 0.6, br: 0x54413a }); anD(h, 1, -26, X + 0.5, -0.12, 0.985, 0x54433b, MT.PLATZ, h.R);
    B.mt(MT.PLAIN); h.wf(B, 0, [[-X, -3], [X, -3], [X, 4.6], [-X, 4.6]], -3.2, 0x2f2622); anSt(h, 20, -X + 0.3, X - 0.3, h.z - 0.2, -3, 4.5, hz, 0.35); anQ(h, -X, -26, 0, 4.4, h.z - 0.5, h.z - 0.3, hz, MT.BOARD);
    for (const q of [-1, 1]) for (const x of [-46, -34, -14, 4, 22, 40]) anD(h, q, x - 1.1, x + 1.1, 0.35, 0.65, 0xc9c6b4, MT.PLAIN); anTor(h, 1, [-40, -20, 20, 44], 5, 4, 0x4a5a50);
    const s = h.T(6713, 4739, 1.04, 9, 7, 4, 5); anPult(s, 3.6, 4.6); s.wand([[99, 0x6a7a70, MT.METAL]]); anPu(s, 0xd3d8da, { o: 0.4 });
    for (const [x, z, l, k, c] of [[-38, 19, 22, 3.2, 0x94744f], [-14, 19.5, 20, 3.6, 0x866846], [8, 19, 18, 2.8, 0x9c7c56], [30, 19.5, 22, 3.4, 0x866846], [-26, 28, 24, 3, 0x94744f], [0, 28, 20, 3.4, 0x9c7c56], [24, 28, 22, 2.6, 0x8d7050]]) { // Polter: Stämme quer, obere Lage einzeln zu sehen, Stirnseiten hell
      const n = Math.round(l / 1.1), P = [[x - l / 2, -1]]; for (let i = 0; i < n; i++) { const a = x - l / 2 + i * l / n, w = l / n, t = Math.min(1, i / 2.2, (n - 1 - i) / 2.2), y = 0.5 + (k - 0.5) * t + Math.sin(i * 2.3 + x) * 0.12; P.push([a + 0.06, y - 0.25], [a + w * 0.28, y + 0.1], [a + w * 0.72, y + 0.1], [a + w - 0.06, y - 0.25]); } P.push([x + l / 2, -1]);
      B.mt(MT.PLAIN); for (let i = 1; i < P.length - 2; i++) { const [a, y] = P[i], [b, v] = P[i + 1]; h.fl(B, [h.w3(a, y, z + 2.4), h.w3(b, v, z + 2.4), h.w3(b, v, z - 2.4), h.w3(a, y, z - 2.4)], i % 4 === 2 ? c : 0x5f4a36); for (const q of [-1, 1]) { const Q = [h.w3(a, -1, z + q * 2.4), h.w3(b, -1, z + q * 2.4), h.w3(b, v, z + q * 2.4), h.w3(a, y, z + q * 2.4)]; B.mt(MT.STONE); h.fl(B, q > 0 ? Q : Q.reverse(), 0xc9a97c); B.mt(MT.PLAIN); } }
    }
    return h.fertig();
  },
  saegeb_f() {
    const h = an('saegeb_f'), hz = 0x6d523f, a = h.T(6741, 4685, 1.0, 24, 14, 5, 6.8), b = h.T(6750, 4701, 1.24, 19, 16, 7.2, 7.2), c = h.T(6737, 4707, -0.55, 21, 10, 6.4, 6.4); a.rc = 0x96644e; a.wand([[99, hz, MT.BOARD]]); a.dach(MT.PLATZ, { o: 0.8, br: 0x54413a }); anTor(a, 1, [-7, 0, 7], 4.5, 3.6, 0x3a2e28); for (const x of [-8, 0, 8]) anD(a, 1, x - 1, x + 1, 0.35, 0.65, 0xc9c6b4, MT.PLAIN);
    anFl(b, 0x8f6a55, { o: 0.4, hh: 0.7, br: 0x5a463c }); for (const q of [-7.6, 7.6]) anSt(b, 5, -9, 9, q, -3, 6.8, 0x55605a, 0.35); anQ(b, -9.2, 0, 0, 4, -7.4, -7.1, 0x9a3a30, MT.METAL); anQ(b, 1, 7, 0, 2.4, -4, 3, 0xc79a62, MT.LOG); anQ(b, -8, -2, 0, 2, -2, 4, 0xd0a870, MT.LOG);
    anFl(c, 0xa2473c, { o: 0.3, hh: 0.6, br: 0x7a3a34 }); for (const q of [-4.6, 4.6]) anSt(c, 5, -10, 10, q, -3, 6, 0x55605a, 0.35); return h.fertig();
  },
  saegec_f() { const h = an('saegec_f'); anFl(h, 0x8f7058, { o: 0.4, hh: 0.8, br: 0x5a463c }); for (const q of [-7.5, 0, 7.5]) anSt(h, 5, -10.4, 10.4, q, -3, 6.6, 0x55605a, 0.35); anQ(h, -10.6, 10.6, 0, 6.4, -7.8, -7.5, 0x77604e, MT.BOARD); for (const [x, z, k] of [[-7, -3, 2.6], [-1, -3, 3.2], [6, -3, 2.2], [-5, 4, 2.4]]) anQ(h, x - 2.4, x + 2.4, 0, k, z - 1.8, z + 1.8, 0xd0a870, MT.LOG); return h.fertig(); },
  // ---------- Kraftwerk an der Bära ----------
  // Turbinenhaus mit hohen Gitterfenstern zum Kanal (−x), rote Walmdächer
  kraft_f() {
    const h = an('kraft_f'), B = h.B, w = 0xf5f3ec, a = h.teil(0, -4, 26.8, 15.6, 8.3, 14.9), b = h.teil(3, 7.6, 20, 7.8, 7, 11); h.rc = a.rc = b.rc = undefined; beWalm(b, 6.8, 10.2, -7, 7, [[0.8, 0xc9c4b6], [99, w]], { o: 0.5, br: 0xe9e6dc }); beWalm(a, 8.3, 14.4, -5.6, 5.6, [[0.9, 0xc9c4b6], [99, w]], { o: 0.7, br: 0xe9e6dc });
    for (const u of [-5.4, -1.8, 1.8, 5.4]) anB(a, 3, u - 1.3, u + 1.3, 1.6, 5.2, 4, { f: 0x4c5254, r: 5 }); B.mt(MT.PLAIN); for (const u of [-7.2, -3.6, 0, 3.6, 7.2]) a.ka(B, 3, u, 0.9, 0.5, 6.9, 0, 0.16, 0xffffff); a.ka(B, 3, 0, 7.3, 15.7, 0.35, 0, 0.25, 0xe9e6dc);
    beF(a, 1, [-9, -3, 3, 9], 2, 1.5, 3.4, { f: 0x4c5254, k: null, r: 4 }); beF(a, 2, [-4, 0, 4], 2, 1.5, 3.4, { f: 0x4c5254, k: null, r: 4 }); beF(b, 0, [-6, -2, 2, 6], 1.4, 1.1, 1.5, { k: null }); beF(b, 0, [-6, -2, 2, 6], 4.4, 1.1, 1.3, { k: null }); b.to(3, 0, 1.6, 2.4, 0x5a6a62);
    anQ(h, -17.5, -13.4, -3, 0.6, -12, 4, AN.beton, MT.CONCRETE); for (const z of [-10.5, -6.5, -2.5, 1.5]) anQ(h, -17.2, -16.8, 0.6, 2.2, z - 0.15, z + 0.15, 0x4c5254); anQ(h, -17.3, -16.7, 2, 2.3, -10.7, 1.7, 0x5f6a66); return h.fertig();
  },
  trafo_f() { const h = an('trafo_f'), y = 3.5; mhWand(h); h.wand([[99, AN.weiss]]); anFl(h, 0x4f4d49, { o: 0.9, hh: 0.6, br: 0xe6e4dc }); for (const s of [0, 1]) { for (const u of [-10.5, -3.5, 3.5, 10.5]) h.to(s, u, 1.8, 2.5, 0x6f7a76, { t: 1 }); h.B.mt(MT.PLAIN); for (let i = 0; i <= 4; i++) h.ka(h.B, s, -13.4 + i * 6.7, 0, 0.45, 3.1, 0, 0.2, 0xffffff); } for (const s of [2, 3]) anB(h, s, -7, 7, 2.1, 0.7, 6); anQ(h, -0.6, 0.6, y + 0.2, y + 1, -0.6, 0.6, 0xdfe3e4); return h.fertig(); },
  // ---------- Hammerwerk ----------
  // weiße Hochhalle mit grünen Lisenen
  hama_f() {
    const h = an('hama_f'), B = h.B, a = mhWand(h.teil(0, -9, 46, 19, 21.6, 21.6)), b = mhWand(h.teil(1, 10, 44, 19, 8, 8)); a.wand([[99, 0xf0f1ec, MT.METAL]]); b.wand([[99, AN.weiss, MT.METAL]], [0, 2, 3]); anFl(a, 0xf0f1f0, { br: 0xf4f5f2 }); anFl(b, 0xeceeec, { br: 0xf4f5f2 });
    B.mt(MT.METAL); for (const s of [0, 1]) for (let i = 0; i < 9; i++) h.wf(B, s, [[-20.4 + i * 5, s ? 1 : 8.4], [-18.6 + i * 5, s ? 1 : 8.4], [-18.6 + i * 5, 20.6], [-20.4 + i * 5, 20.6]], 0.08, 0x8fa08c, s ? 18.5 : 0.5); for (const s of [2, 3]) for (const u of [-6.5, 0, 6.5]) a.wf(B, s, [[u - 0.9, 1], [u + 0.9, 1], [u + 0.9, 20.6], [u - 0.9, 20.6]], 0.08, 0x8fa08c); B.mt(MT.PLAIN);
    for (const x of [-14, -5, 4, 13]) anQ(b, x - 1.2, x + 1.2, 8.2, 8.8, -3, 3, 0xdfe3e4); anTor(b, 0, [-14, -4, 14], 4.6, 5, 0x9aa8a0); anB(b, 0, 2, 9, 4, 1.4, 5); { const p = h.w3(19, 0, 21); B.cyl(0.7, 0.8, 27, 10, p[0], -2, p[2], 0xb9c4ca); } return h.fertig();
  },
  // Shedhalle: acht Zähne, vier hell, vier rotbraun
  hamb_f() {
    const h = an('hamb_f'), B = h.B, X = h.x, Z = h.z, n = 8, b = 2 * Z / n; mhWand(h); h.e = [5.6, 5.6]; h.wand([[1, 0x9b8f84], [99, 0xb8aca0]]);
    for (let i = 0; i < n; i++) { const z = -Z + i * b, c = i < 4 ? 0xc3beb4 : 0x8e5f54, y = 5.6, W = (x, yy, q) => h.w3(x, yy, q); h.R.mt(MT.PLATZ); h.fl(h.R, [W(-X - 0.3, y, z + b), W(X + 0.3, y, z + b), W(X + 0.3, y + 2.7, z + 1.4), W(-X - 0.3, y + 2.7, z + 1.4)], c); h.R.mt(MT.PLAIN); B.mt(MT.GLAS); h.fl(B, [W(X, y, z), W(-X, y, z), W(-X, y + 2.7, z + 1.4), W(X, y + 2.7, z + 1.4)], AN.glas); B.mt(MT.PLASTER); h.fl(B, [W(X, y, z + b), W(X, y, z), W(X, y + 2.7, z + 1.4)], 0xb8aca0); h.fl(B, [W(-X, y, z), W(-X, y, z + b), W(-X, y + 2.7, z + 1.4)], 0xb8aca0); B.mt(MT.PLAIN); }
    for (const s of [2, 3]) { anB(h, s, -Z + 2, Z - 2, 2.2, 1.8, 16, { f: 0x6a6f6c }); } anTor(h, 0, [-16, 0, 16], 4.6, 4.4, 0x6f7f78); return h.fertig();
  },
  // lange Halle mit grüner Westfassade, vorn rot gedeckter Teil; +x = Süden
  hamc_f() {
    const h = an('hamc_f', 7), a = mhWand(h.teil(11.5, -1.5, 81, 31, 8.6, 8.6)), b = mhWand(h.teil(-40.5, -1.5, 23, 34, 9.6, 9.6)), c = mhWand(h.teil(0, 16.2, 100, 4.4, 6.6, 6.6)), g = 0x9dbb94; for (const t of [a, b, c]) t.wand([[0.8, AN.beton], [99, g, MT.METAL]]); anFl(a, 0x6f6c69, { br: 0x86a27e, hh: 1.2 }); anFl(b, 0xb04a42, { br: 0x9a4038 }); anFl(c, 0xb9cfae, { br: 0x86a27e });
    anR(a, 0, 20, -0.5, 2.4, 0.9, 8.84, { c: 0xe4e6e2 }); const p = h.teil(33, 0, 6, 26, 1, 1); anQ(p, -1.6, 1.6, 8.8, 9.7, -11, 11, 0xe9ebe9); anTor(a, 2, [9, -9], 5, 5.4, 0x6f8a68); anB(a, 2, -5, 5, 4.6, 1.4, 6); anQ(h, 52.4, 58, 4, 4.4, -4, 11, 0xeceeec); anSt(h, 2, 57.6, 57.6, -3.6, -2, 4, 0x8a8c8e); anSt(h, 1, 57.6, 57.6, 10.6, -2, 4, 0x8a8c8e); anB(c, 0, -46, 46, 3.6, 1.6, 30, { f: 0x7a9472 }); anTor(c, 0, [-30, 5, 34], 4.4, 3.4, 0x6f8a68); return h.fertig();
  },
  hamd_f() { const h = an('hamd_f'), y = 7; mhWand(h); h.wand([[0.7, 0x8d8f8f], [99, 0xa9adac, MT.METAL]]); anFl(h, 0x93b08e, { br: 0x7f8584, hh: 0.8 }); for (const s of [0, 1]) for (const q of [1, 4.2]) anB(h, s, -24, 24, q, 1.7, 22, { f: 0x5f6664 }); for (const s of [2, 3]) for (const q of [1, 4.2]) anB(h, s, -6, 6, q, 1.7, 6, { f: 0x5f6664 }); for (const x of [-18, -14]) anQ(h, x - 0.8, x + 0.8, y + 0.2, y + 0.9, -1, 1, 0xdfe3e4); return h.fertig(); },
  // Schmiedehalle: Satteldach, helle Wände mit grünen Streifen
  hame_f() {
    const h = an('hame_f'), B = h.B; h.rc = 0x80524a; h.wand([[1, AN.beton], [99, 0xe2e0d6, MT.METAL]]); h.dach(MT.PLATZ, { o: 0.4, g: 0.4, br: 0x5f4a44 }); for (const s of [0, 1, 2, 3]) { const b = h.hb(s), n = Math.round(b / 2.6); B.mt(MT.METAL); for (let i = 0; i < n; i++) { const u = -b + (i + 0.5) * 2 * b / n; h.wf(B, s, [[u - 0.8, 1.2], [u + 0.8, 1.2], [u + 0.8, 14.4], [u - 0.8, 14.4]], 0.08, 0x6f8a76); } } B.mt(MT.PLAIN);
    for (const x of [-9, 0, 9]) { const p = h.teil(x, 0, 1, 1, 1, 1); anQ(p, -1.2, 1.2, 20, 22.6, -5, 5, 0x4e4644); } for (const [x, q] of [[-14, 1], [14, 1], [-14, -1], [14, -1]]) anD(h, q, x - 1, x + 1, 0.3, 0.45, 0xd9dcda, MT.PLAIN); anTor(h, 2, [-10, 4], 6, 6, 0x55625c); anTor(h, 0, [-12, 12], 6, 6, 0x55625c); return h.fertig();
  },
  // ---------- Fabriken ----------
  // Maschinenfabrik: vier Hallenschiffe mit Lichtkuppeln, weiße Montagehalle, Bürozeile im Südosten (+x)
  fabrik_f() {
    const h = an('fabrik_f', 5), w = 0xe9ebec; for (let i = 0; i < 3; i++) { const t = h.teil(-7, -29.5 + i * 19.6, 79, 19.6, 6.2, 8.4); t.rc = i === 1 ? 0x43484f : 0x4d535a; t.wand([[1, AN.beton], [99, w, MT.METAL]], i === 0 ? [1, 2, 3] : [2, 3]); t.dach(MT.PLATZ, { o: 0.05, g: 0.3, br: 0xd4d7d8 }); for (const q of [-1, 1]) for (let k = 0; k < 9; k++) anD(t, q, -36 + k * 8.4, -33.6 + k * 8.4, 0.4, 0.62, 0xdfe6ea, MT.PLAIN); if (!i) anB(t, 1, -36, 36, 2.4, 1.8, 24); }
    const a = h.teil(-20, 29.6, 53, 19.6, 9, 11.2), b = h.teil(20.5, 29.6, 28, 19.6, 6.2, 8); a.rc = 0xd8dcdf; b.rc = 0x7d8488; for (const t of [a, b]) { t.wand([[1, AN.beton], [99, w, MT.METAL]]); t.dach(MT.PLATZ, { o: 0.3, g: 0.3, br: 0xd4d7d8 }); } anD(a, 1, -18, 18, 0.45, 0.6, 0xf2f6f8, MT.PLAIN); anTor(a, 3, [-4, 5], 5, 5.6, 0xb9c0c4); anB(a, 0, -24, 24, 4.6, 1.8, 16); anTor(b, 0, [-7, 5], 5, 4.6, 0xb9c0c4);
    const c = mhWand(h.teil(40.5, 0, 12, 77, 7, 7)); c.wand([[1, AN.beton], [99, 0xf0f1f0]]); anFl(c, 0x6b655e, { br: 0xdfe2e2 }); for (const q of [1.2, 4.2]) anB(c, 2, -37, 37, q, 1.8, 32, { f: 0x7d868c }); for (const s of [0, 1]) for (const q of [1.2, 4.2]) anB(c, s, -5, 5, q, 1.8, 4, { f: 0x7d868c }); return h.fertig();
  },
  // Bürohaus mit gefalteten hellblauen Blechdächern und gläsernem Eingangsturm (Wand 0 = Straße)
  buero_f() {
    const h = an('buero_f'), w = 0xf3f4f1, rc = 0x9db0bf, gr = 0xa9cdb4, B = h.B;
    for (const [x, r] of [[-11.5, 0.16], [11.5, -0.16]]) { const t = beTeil(h, x, 1.5, r, 21, 25, 10.4, 12.6); t.rc = rc; mhWand(t); t.wand([[99, w]]); mhWalm(t, -10.5, 10.5, -12.5, 12.5, 10.4, 13, -0.4, 0.4, 0, { m: MT.PLATZ, o: 1, br: 0xc4ccd2 }); for (const s of [0, 1, x < 0 ? 3 : 2]) for (const y of [0.9, 4.1, 7.3]) { const b = t.hb(s) - 0.7, n = s < 2 ? 6 : 8; anB(t, s, -b, b, y, 2.1, n, { f: 0xf6f7f5, t: 0.28 }); B.mt(MT.PLAIN); for (const q of [y - 0.25, y + 2.15]) t.wf(B, s, [[-b, q], [b, q], [b, q + 0.14], [-b, q + 0.14]], 0.12, gr); } }
    const g = beTeil(h, 0, 13.4, Math.PI / 4, 9.4, 9.4, 13, 13); mhWand(g); g.rc = rc; g.wand([[99, w]]); for (const s of [0, 2]) { anB(g, s, -4.3, 4.3, 0.1, 2.9, 5, { f: 0xf6f7f5, r: 2 }); for (const y of [3.7, 6.9]) anB(g, s, -3.7, 3.7, y, 2.6, 5, { f: 0xf6f7f5, r: 2 }); anB(g, s, -4.4, 4.4, 10.1, 2.7, 5, { f: 0xf6f7f5, r: 2 }); } for (const s of [1, 3]) anB(g, s, -4.2, 4.2, 11, 1.8, 5, { f: 0xf6f7f5 }); mhWalm(g, -4.7, 4.7, -4.7, 4.7, 13, 14.6, -0.05, 0.05, 0, { m: MT.PLATZ, o: 1.3, br: 0xc4ccd2 }); { const p = g.w3(0, 0, 0); B.cone(1.3, 1, 4, p[0], 14.6, p[2], 0xe2eaee, Math.PI / 4); }
    const f = mhWand(h.teil(-1, -17.5, 38, 17, 4, 4)); f.wand([[99, w]], [1, 2, 3]); anFl(f, 0x8f9496, { br: 0xdfe2e2 }); for (let k = 0; k < 7; k++) anS(f, -17, 17, -7.6 + k * 2.2, -6.2 + k * 2.2, 4.3, 0.4); anB(f, 1, -17, 17, 1.4, 1.4, 14); for (const [i, c] of [[-1, 0x8cc05a], [0, 0x3b3f44], [1, 0xf2f3f1]].entries()) { const x = 9 + i * 2, p = h.w3(x, 0, 21); B.cyl(0.05, 0.06, 7, 5, p[0], 0, p[2], 0xd8dcdc); anQ(h, x + 0.06, x + 1.2, 3.4, 6.9, 20.98, 21.02, c[1]); } return h.fertig();
  },
  // ---------- moderne Häuser am Barbaraweg ----------
  // Holzhaus mit Solardach, Glasfront zum Schwimmteich, Betongarage mit Kiesdach
  barba_f() {
    const h = an('barba_f', 5), B = h.B, t = anPult(h.T(5745, 5306, 1.0, 13.4, 9.4, 1, 1), 6.6, 7.6), hz = 0xb46a35; t.wand([[2.9, 0xa85f30, MT.BOARD], [99, hz, MT.LOG]]); anPu(t, 0x7a838a, { o: 1, un: 0xb98a58 }); { const P = (x, z) => t.w3(x, 6.6 + (z + 4.7) / 9.4 + 0.4, z); B.mt(MT.GLAS); h.fl(B, [P(-6.6, 4.8), P(6.6, 4.8), P(6.6, -3.4), P(-6.6, -3.4)], 0x274a86); B.mt(MT.PLAIN); }
    for (const y of [0.1, 3.1]) anB(t, 0, -4.2, 6.2, y, 2.6, 8, { f: 0x5c4a38 }); anQ(t, -4.4, 6.6, 2.75, 2.95, 4.7, 6.1, 0x8a6a48, MT.DECK); beBalkon(t, 0, 1.1, 2.95, 11, 1.4, 0x9a9c9c, { eisen: 1 }); beF(t, 2, [-2, 2], 3.6, 1, 1.4, { k: null, f: 0x4a4c4e }); beF(t, 1, [-4, 0, 4], 3.8, 1.2, 1, { k: null, f: 0x4a4c4e });
    const g = mhWand(h.T(5735.5, 5309.6, 1.0, 8.4, 7, 3, 3)); g.wand([[99, 0xc4c2bb, MT.CONCRETE]]); anFl(g, 0x9a8c78, { o: 0.1, br: 0x8a8c8c, hh: 0.3 }); const d = h.T(5740, 5315, 1.0, 9, 8, 1, 1); anPl(d, -4.5, 4.5, -4, 4, 0.15, 0x9a6f4c, 0x8a6a4a); anP(d, -3.6, 3.6, -1.6, 1.8, 0.2, 0x2f6a5c); return h.fertig();
  },
  barbb_f() { // kräftig rosa Kubus mit Pultdach, weiße Ecke
    const h = anPult(an('barbb_f', 5), 6, 5.4), c = 0xc65a6c; h.wand([[99, c]]); anPu(h, 0x767d84, { o: 0.6, br: 0xd8dada }); h.B.mt(MT.PLASTER); h.ka(h.B, 0, -4.6, -2, 2.8, 7.2, 0, 0.35, 0xf0eeea); for (const y of [0.3, 3.1]) { h.fe(0, [-0.6, 3.2], y, 2, 2, { f: 0x5a5c60, si: 0, r: 1 }); h.fe(2, [-1.6, 1.6], y + 0.5, 1.2, 1.4, { f: 0x5a5c60, si: 0, r: 1 }); h.fe(1, [-3, 2], y + 0.7, 1.2, 1.1, { f: 0x5a5c60, si: 0, r: 1 }); } anS(h, -5, 5, -3, 2.6, 6.2, 0.3); return h.fertig();
  },
  barbc_f() { // weißes Haus mit grauem Pultdach aus Blech
    const h = anPult(an('barbc_f', 5), 5.8, 7); h.wand([[99, 0xf5f4f0]]); anPu(h, 0x868d94, { o: 0.9, br: 0x6c7278 }); h.fe(0, [-3, 0.5, 3.4], 0.3, 1.5, 2.1, { f: 0x4a4c50, si: 0, r: 1 }); h.fe(0, [-3, 0, 3], 3.6, 1.1, 1.5, { f: 0x4a4c50, si: 0, r: 1 }); h.fe(3, [-2, 1.8], 3.6, 1, 1.4, { f: 0x4a4c50, si: 0, r: 1 }); h.fe(2, [0], 4.8, 3, 0.5, { f: 0x4a4c50, si: 0, r: 1, n: 3 }); h.fe(2, [-2, 2], 1, 1, 1.2, { f: 0x4a4c50, si: 0, r: 1 }); h.fe(1, [-3, 0, 3], 3.6, 1, 1, { f: 0x4a4c50, si: 0, r: 1 }); h.kamin(2, -1, 0.6, 0.6, 1.2); return h.fertig();
  },
  barbd_f() { // orange Holzhaus, dunkelgraues Blechdach, Terrasse
    const h = anPult(an('barbd_f', 6), 6.4, 7.6), c = 0xc8602a; h.wand([[99, c, MT.BOARD]]); anPu(h, 0x5d666e, { o: 0.8, br: 0x4a5258 }); for (const [y, hh] of [[0.2, 2.2], [3.5, 1.9]]) h.fe(0, [-5, -1.6, 1.8, 5.2], y, 1.7, hh, { f: 0x3f444a, si: 0, r: 1 }); h.fe(2, [-1.8, 1.8], 3.6, 0.8, 1.9, { f: 0x3f444a, si: 0, r: 1 }); h.fe(3, [-1.6, 1.6], 1, 1, 1.4, { f: 0x3f444a, si: 0, r: 1 }); h.fe(1, [-5, 0, 5], 3.8, 1.2, 1, { f: 0x3f444a, si: 0, r: 1 }); anPl(h.teil(0, 6.8, 12, 4.4, 1, 1), -6, 6, -2.2, 2.2, 0.1, 0x8a6448, 0x7a583e); h.kamin(1, 0.6, 0.6, 0.6, 1); return h.fertig();
  },
  barbe_f() { // Holzhaus mit steilem Pultdach und blauem Becken
    const h = anPult(an('barbe_f', 6), 6.6, 9.2), c = 0xb06238, t = h.teil(-1.6, 0, 10.8, 8, 1, 1); h.wand([[2.6, 0xb9b5ab, MT.CONCRETE], [99, c, MT.LOG]]); anPu(h, 0x757069, { o: 0.9, br: 0x9a9c9c }); anB(h, 0, -6, -1, 2.9, 4.6, 4, { f: 0x4a4c50, r: 2 }); anB(h, 0, 0.4, 6, 3.6, 1.4, 5, { f: 0x4a4c50 }); h.fe(0, [2.5, 5], 0.4, 1.6, 1.8, { f: 0x4a4c50, si: 0, r: 1 }); beBalkon(h, 0, -3.4, 2.8, 5.6, 1.5, 0x9a9c9c, { eisen: 1 }); h.fe(2, [-1.5, 1.6], 3.6, 1.2, 1.6, { f: 0x4a4c50, si: 0, r: 1 }); h.fe(1, [-4, 0, 4], 3.6, 1.2, 1, { f: 0x4a4c50, si: 0, r: 1 }); { const P = (x, z) => h.w3(x, 6.6 + (z + 4) * 0.325 + 0.42, z); h.B.mt(MT.GLAS); h.fl(h.B, [P(-2.5, 1.6), P(1.5, 1.6), P(1.5, -0.4), P(-2.5, -0.4)], 0x274a86); h.B.mt(MT.PLAIN); }
    const d = h.T(5781, 5248.5, -0.54, 8, 9, 1, 1); anPl(d, -4, 4, -4.5, 4.5, 1.2, 0x9a7350, 0x7a583e); anP(d, -2.2, 2.2, -3.6, 3.4, 1.26, 0x2d8fd6); return h.fertig();
  },
  barbf_f() { // Doppelhaus: zwei weiße Pulthäuser, dazwischen flacher Verbindungsbau
    const h = an('barbf_f', 7), w = 0xf4f5f3;
    for (const x of [-6.4, 6.4]) { const t = h.teil(x, 0, 6.6, 10.6, 9.8, 9.8); t.e = [9.8, 7.2]; t.f = 9.8; t.v = -5.29; t.wand([[99, w]]); const u = anPult(t, 9.8, 7.2); u.v = -5.29; anPu(u, 0x55483f, { o: 0.4, g: 0.4, br: 0x4a4038 }); for (let k = 0; k < 2; k++) { const P = (a, z) => t.w3(a, 9.8 - (z + 5.3) * 2.6 / 10.6 + 0.4, z); h.B.mt(MT.GLAS); h.fl(h.B, [P(-2.8 + k * 2.9, 4.4), P(-0.1 + k * 2.9, 4.4), P(-0.1 + k * 2.9, 0.6), P(-2.8 + k * 2.9, 0.6)], AN.solar); h.B.mt(MT.PLAIN); } t.fe(0, [-1.6, 1.6], 4.3, 1.4, 1.9, { f: 0x4a4c50, si: 0, r: 1 }); t.fe(0, [-1.4, 1.5], 0.3, 1.5, 2.1, { f: 0x4a4c50, si: 0, r: 1 }); beBalkon(t, 0, 0, 2.9, 6.6, 2, 0x5a6066, { eisen: 1 }); t.fe(1, [-1.6, 1.6], 4.6, 1, 1.2, { f: 0x4a4c50, si: 0, r: 1 }); t.fe(x < 0 ? 3 : 2, [-3, 0, 3], 4.4, 0.8, 1.3, { f: 0x4a4c50, si: 0, r: 1 }); t.kamin(0.6, -1.4, 0.6, 0.6, 1); }
    const m = mhWand(h.teil(0, -0.4, 6.4, 9, 5.6, 5.6)); m.wand([[99, w]], [0, 1]); anFl(m, 0xa09c94, { o: 0, br: 0xd8dada, hh: 0.3 }); m.fe(0, [-1.6, 1.6], 0.3, 1.2, 2.1, { f: 0x4a4c50, si: 0, r: 1 }); m.fe(0, [-1.6, 1.6], 3.4, 1.1, 1.3, { f: 0x4a4c50, si: 0, r: 1 }); m.B.mt(MT.METAL); m.wf(m.B, 1, [[-2.8, 0], [2.8, 0], [2.8, 2.5], [-2.8, 2.5]], 0.07, 0xa8332c); m.B.mt(MT.PLAIN); return h.fertig();
  },
  barbg_f() { // weißer Sockelbau, darauf eine rostrote Box mit Gründach
    const h = an('barbg_f', 7), a = mhWand(h.teil(0, 0, 15, 12, 3.1, 3.1)), b = mhWand(h.teil(2.6, 0.6, 9, 9.4, 6.4, 6.4)), r = 0x8c4028; a.wand([[99, 0xf2f1ed]]); anFl(a, 0xcfccc4, { o: 0.05, br: 0xd8dada, hh: 0.3 }); b.tief = -3.2; b.wand([[99, r, MT.BOARD]]); anFl(b, 0x8a8a4a, { o: 0.3, br: 0x6c3220, hh: 0.7 }); anQ(b, -0.7, 0.7, 6.6, 7, -0.7, 0.7, 0xf0f2f2); anB(b, 0, -2.6, 3.2, 3.9, 1.8, 3, { f: 0x3f3432 }); anB(b, 3, -2, 2, 3.5, 2.2, 3, { f: 0x3f3432 }); b.fe(2, [0], 4, 2.4, 1.2, { f: 0x3f3432, si: 0, r: 1 }); for (const u of [-4.8, -1, 3]) a.fe(0, [u], 0.2, 2.4, 2.2, { f: 0x4a4c50, si: 0, r: 1 }); a.fe(3, [-2.4, 2], 0.8, 1.4, 1.4, { f: 0x4a4c50, si: 0, r: 1 }); anTor(a, 1, [3.6], 5, 2.3, 0xd6d8d8); return h.fertig();
  },
  // ---------- Evangelische Kreuzkirche und der Bergsteig ----------
  kreuz_f() { // Wände aus hellem Bruchstein, ein Pultdach steigt nach Süden an, an der hohen Ecke der Glockenstuhl mit Kreuz (+z = Süden)
    const h = anPult(an('kreuz_f', 4), 3.6, 8.8), B = h.B, w = 0xe6e1d6, d = 0x4b4346; h.wand([[99, w, MT.STONE]]); anPu(h, 0x5a4f50, { o: 0.45, g: 0.45, br: 0x4a3f3c, un: 0x8a6444 });
    beF(h, 3, [-6, -4.7], 1.9, 0.95, 0.85, { k: null, f: 0xf2f2ee, r: 1 }); anB(h, 1, -7.6, 3.4, 1.7, 0.95, 9, { f: 0x5a463a }); h.to(1, 6.6, 1.9, 2.3, 0x5a4030, { t: 1 }); anB(h, 2, -6.6, -4.2, 0.4, 5.6, 2, { f: 0x4a3c34, r: 4 }); anB(h, 0, 2, 7.6, 1.2, 1.1, 5, { f: 0x5a463a });
    const x = -6.9, z = 5.5; anQ(h, x - 2.4, x + 2.2, 5.6, 9.2, z - 2, z + 2.3, w, MT.STONE, B, false); anQ(h, x - 2.4, x + 2.2, 9.2, 11.3, z - 2, z + 2.3, d, MT.BOARD); B.mt(MT.PLAIN);
    for (let i = 0; i < 9; i++) { anQ(h, x - 2.5, x - 2.4, 9.35, 11.1, z - 1.8 + i * 0.47, z - 1.62 + i * 0.47, 0x2c2627); anQ(h, x - 2.1 + i * 0.47, x - 1.92 + i * 0.47, 9.35, 11.1, z - 2.1, z - 2, 0x2c2627); }
    anQ(h, x - 2.75, x + 2.5, 11.3, 11.5, z - 2.35, z + 2.6, 0x6a5a55); anQ(h, x - 0.06, x + 0.06, 11.5, 14, z - 0.06, z + 0.06, 0x3a3c3e); anQ(h, x - 0.06, x + 0.06, 13.1, 13.22, z - 0.6, z + 0.6, 0x3a3c3e); return h.fertig();
  },
  bergg_f() { // Landhaus: weißes Giebelhaus, darum ein flacher Anbau mit rotem Ziegelkranz, Terrasse mit weißem Zaun (+x = Osten)
    const h = an('bergg_f', 3), B = h.B, R = h.R, w = 0xf3f0e8, ro = 0x8c2f28, gr = 0x24503f, a = h.teil(-6.6, 4.4, 15, 18, 5.4, 10.6); a.rc = 0xa9614a; a.wand([[99, w]]); a.dach(MT.BIBER, { o: 0.7, g: 0.8, br: 0x6e6a62 });
    for (const s of [2, 3]) { beF(a, s, [-1.7, 1.7], 6.3, 1.2, 1.15, { k: null, s: gr }); beF(a, s, [-5.5, 0, 5.5], 3.5, 1.2, 1.2, { k: null, s: gr }); } for (const s of [0, 1]) for (const y of [0.9, 3.3]) beF(a, s, [-5, -1.7, 1.7, 5], y, 1.15, 1.2, { k: null, s: gr }); a.kamin(6.9, -2.2, 0.9, 1.6, 0xf0ece2); a.kamin(1, 1, 0.8, 1.2, 0xb0775c);
    B.mt(MT.GLAS); for (const x of [-0.8, 0.8]) { const P = (u, z) => a.w3(x + u, a.hoehe(z) + 0.32, z); h.fl(B, [P(-0.45, 6.2), P(0.45, 6.2), P(0.45, 4.8), P(-0.45, 4.8)], 0x31404a); } B.mt(MT.PLAIN);
    // Anbau: Kiesdach, außen der schräge Ziegelkranz
    const T = [[[1.2, -3.5], [13.4, 7.6], 3.2], [[-0.6, 4.4], [8, 19.4], 3.2]]; for (const [[x0, z0], [x1, z1], y] of T) { anQ(h, x0, x1, -3, y, z0, z1, 0xefe9dc, MT.PLASTER, B, false); anP(h, x0, x1, z0, z1, y + 0.55, 0xa9a596); }
    const K = (P, y0 = 2.75, y1 = 3.95, u = 1.15) => { for (let i = 0; i < P.length - 1; i++) { const [a0, b0] = P[i], [a1, b1] = P[i + 1], l = Math.hypot(a1 - a0, b1 - b0), nx = (b1 - b0) / l, nz = -(a1 - a0) / l, o = (p, q, d) => [p + nx * d, q + nz * d]; const A = o(a0, b0, u), C = o(a1, b1, u), D = o(a1, b1, -0.35), E = o(a0, b0, -0.35), F = [h.w3(A[0], y0, A[1]), h.w3(C[0], y0, C[1]), h.w3(D[0], y1, D[1]), h.w3(E[0], y1, E[1])]; R.mt(MT.BIBER); h.fl(R, F.slice().reverse(), 0xc25a40); R.mt(MT.PLAIN); B.mt(MT.PLAIN); h.fl(B, F.map((p) => [p[0], p[1] - 0.08, p[2]]), 0xe9e2d2); } };
    K([[13.4, -3.5], [13.4, 7.6], [8, 7.6], [8, 19.4], [-0.6, 19.4]]);
    // Wände des Anbaus: weiß mit rotem Holz, große Fenster
    const O = mhWand(h.teil(7.3, 2, 12.2, 11.2, 3, 3)), Sx = mhWand(h.teil(3.7, 11.9, 8.6, 15, 3, 3)); for (const [t, s, n, b] of [[O, 2, 5, 5], [O, 0, 2, 2.2], [Sx, 2, 5, 5.4], [Sx, 0, 3, 3.6]]) { for (let i = 0; i <= n; i++) t.ka(B, s, lerp(-b, b, i / n), 0, 0.16, 2.7, 0, 0.06, ro); beF(t, s, beN(n, -b + b / n, b - b / n), 0.9, 1.3, 1.3, { k: null, f: 0xf0ece2, r: 2 }); t.ka(B, s, 0, 0.72, b * 2, 0.12, 0, 0.07, ro); }
    for (const z of [9.4, 12.4, 15.4, 18.4]) anQ(h, 10.6, 10.75, -1, 2.8, z - 0.07, z + 0.07, 0xf1eee6);
    // Terrasse: weißer Lattenzaun, Schirme
    const Z = []; for (let i = 0; i <= 14; i++) { const t = -0.2 + i / 14 * 3.3; Z.push([9.6 + Math.sin(t) * 5.6 * 0.8, 13.4 - Math.cos(t) * 5.4]); } for (let i = 0; i < 14; i++) { const [a0, b0] = Z[i], [a1, b1] = Z[i + 1]; for (let k = 0; k < 4; k++) { const x = lerp(a0, a1, k / 4), z = lerp(b0, b1, k / 4); anQ(h, x - 0.05, x + 0.05, -1, 1, z - 0.05, z + 0.05, 0xf5f4f0); } }
    anP(h, 8, 14, 8, 19, 0.12, 0xb0a596, B, MT.CONCRETE); for (const [x, z] of [[11.6, 11], [11.6, 15.4], [-8, 23.8], [-2, 24.6], [2.6, 23]]) { const p = h.w3(x, 0, z), f = x > 5 ? 0xf0efe9 : 0xb9a7ae; B.cyl(0.04, 0.04, 3, 5, p[0], -0.4, p[2], 0xd8d8d4); B.cone(x > 5 ? 1.5 : 2, 0.7, 8, p[0], 2.3, p[2], f); }
    // Garagenbau im Norden
    const g = mhWand(h.teil(2.2, -12, 23, 14.6, 3.6, 3.6)); g.wand([[99, 0xe6e0d2]]); anFl(g, 0xa5a08f, { o: 0.2, br: 0x6d6a64, hh: 0.4 }); for (const u of [-5, 0, 5]) g.to(2, u, 2.8, 2.3, 0xc9c5ba); return h.fertig();
  },
  bergh_f() { // altes Gasthaus: ockergelb, Laube über dem grünen Tor, Quergiebel zur Straße (Wand 1 = Straße im Osten, +x = Süden)
    const h = an('bergh_f', 3), B = h.B, c = 0xe9cf98, gr = 0x3f7a66, so = 0x8f959c, fe = { k: null, f: 0xf2f2ee, r: 2 }; h.rc = 0xa85c42; h.wand([[0.9, so], [99, c]]); const t = h.teil(4.9, -4.6, 9.6, 7.4, 5.7, 9.9, 0, true); t.rc = h.rc; t.wand([[0.9, so], [99, c]], [0, 1, 2]);
    h.dach(MT.BIBER, { o: 0.6, g: 0.35, br: 0x6e5a48, l: [-1, 1.2, 8.6] }); t.dach(MT.BIBER, { o: 0.4, g: 0.35, br: 0x6e5a48 });
    // Laube im Obergeschoss, darunter Tor und Fenster
    h.B.mt(MT.PLAIN); h.ka(B, 1, 4.1, 3.3, 9.6, 2.3, 0, 0.02, 0x4a3f33); beBalkon(h, 1, 4.1, 3.2, 9.8, 1.1, 0xc9d8cf); for (const u of [-0.7, 4.1, 8.9]) h.ka(B, 1, u, 3.2, 0.16, 2.5, 0.95, 1.1, 0xc9d8cf); for (let i = 0; i < 9; i++) h.ka(B, 1, 0 + i * 1.02, 4.15, 0.6, 0.24, 1.05, 1.3, i % 3 ? 0xc8303a : 0xd9486a);
    h.to(1, 4.6, 3, 2.5, gr, { t: 1, gl: 1 }); beF(h, 1, [0.2, 1.4], 1.1, 0.95, 1.3, fe); beF(h, 1, [7.4], 1.1, 1, 1.3, fe); h.ka(B, 3, -2.5, 1.6, 1.6, 2, 0, 0.08, 0x1f4a38); h.ka(B, 3, -2.5, 1.75, 1.3, 1.7, 0.08, 0.1, 0x3a6a54);
    beF(t, 2, [-2.2, 0, 2.2], 3.6, 0.95, 1.25, { ...fe, s: gr }); beF(t, 2, [-2.2, -1.1], 1.1, 0.95, 1.3, fe); beF(t, 2, [-0.8, 0.8], 6.5, 0.8, 1, { ...fe, s: gr }); t.to(2, 2, 1.1, 2.2, 0x5a4232, { y: 0.6 }); { const p = t.w3(6.2, 0, -2); B.box(2, 0.6, 1.6, p[0], -0.1, p[2], 0x9a9a96); t.ka(B, 2, 2, 3, 1.9, 0.12, 0, 1.2, 0x6b4a34); }
    for (const s of [0, 2]) for (const y of [1.1, 3.6]) beF(h, s, [-6, -2, 2, 6].map((u) => (s ? u * 0.8 : u)), y, 1, 1.25, { ...fe, s: gr }); beF(h, 2, [-1.6, 1.6], 6.8, 0.9, 1.1, { ...fe, s: gr }); beF(h, 3, [0], 8.2, 0.8, 0.9, fe); h.kamin(-1, 0.5); return h.fertig();
  },
  // ---------- Berggasthof am Knopfmacherfelsen, Mattheiser Kapelle, Tankstelle, Naturbühne ----------
  // Berggasthof: geschwungenes Obergeschoss mit blaugrauer Schalung über der verglasten Gaststube, Kamin aus Bruchstein vor der weißen
  // Nordwand, dahinter verwinkelte Flügel; Terrasse mit Laternenpfosten und Glasdach über einer Böschung aus Felsblöcken (Osten = +x)
  knopf_f() {
    const h = an('knopf_f', 5), B = h.B, K = (...l) => l.map((p) => h.P(...p)), w = 0xf2f1ec, bl = 0x7f97a6, br = 0xa6bcc9, hg = 0x9aa2a6, dg = 0x6b6e6e, gn = 0x8c9a72, kf = 0xf4f4f1;
    const fw = (a, b, y, n, x = 1, hh = 1.2, o = {}) => { const t = beWand(h, a, b, 9), l = t.x - 0.9; beF(t, 0, beN(n, -l + l / n, l - l / n), y, x, hh, { at: 0, k: null, f: kf, r: 1, si: 0, ...o }); return t; };
    // Obergeschoss: Bogen nach Osten
    const U = K([7941.3, 4821.6], [7933.2, 4821], [7930.4, 4826], [7927.2, 4834.2], [7936, 4841.8], [7939.5, 4836.6], [7941.4, 4832], [7942.1, 4827]), Y = (x) => 8 + (x - 10) * 0.09;
    anVk(h, U, -5, Y, w, { nur: [0, 1, 2, 3] }); anVk(h, U, 3.6, Y, bl, { nur: [4, 5, 6, 7], m: MT.BOARD, dach: hg, u: 0.55, br, t: 0.4 });
    for (const [i, n] of [[4, 1], [5, 1], [6, 1], [7, 2]]) fw(U[i], U[(i + 1) % 8], 4.55, n, 1.3, 1.95, { n: 2 }); fw(U[2], U[3], 5.6, 2);
    { const t = beWand(h, U[0], U[1], 9), l = 2.6; t.text(0, -l, 5.9, 'BERGHAUS', 0.62, 0x6e6257, 0); }
    // Gaststube: Glasfront unter vorspringendem Dach mit hellblauer Blende, gelbe Markisen
    const V = K([7937.4, 4844], [7942, 4838.6], [7944.7, 4833.6], [7946.1, 4828], [7946.3, 4822]), D = K([7938.4, 4844.9], [7943.2, 4839.3], [7946, 4834], [7947.5, 4828], [7947.7, 4822]), I = [U[4], U[5], U[6], U[7], U[0]];
    for (let i = 0; i < 4; i++) {
      const t = beWand(h, V[i], V[i + 1], 3.6), l = t.x, a = D[i], b = D[i + 1], p = I[i], q = I[i + 1], W = (e, y) => h.w3(e[0], y, e[1]); t.wf(B, 0, [[-l, -5], [l, -5], [l, 0.25], [-l, 0.25]], 0, 0xb9b7b0, 0); anB(t, 0, -l, l, 0.25, 3.1, 3, { f: kf, at: 0 }); t.wf(B, 0, [[-l, 2.45], [l, 2.45], [l, 2.6], [-l, 2.6]], 0.13, kf, 0); for (const u of [-l, -l / 3, l / 3]) t.ka(B, 0, u + 0.16, -0.2, 0.32, 3.7, 0, 0.24, kf, 0);
      h.R.mt(MT.PLATZ); h.fl(h.R, [W(a, 4.05), W(b, 4.05), W(q, 4.75), W(p, 4.75)], dg); h.R.mt(MT.PLAIN); B.mt(MT.PLAIN); h.fl(B, [W(a, 3.5), W(b, 3.5), W(b, 4.35), W(a, 4.35)], 0xa3bac8); h.fl(B, [W(b, 4.35), W(b, 4.05), W(a, 4.05), W(a, 4.35)], 0xa3bac8); h.fl(B, [W(a, 3.5), W(p, 3.5), W(q, 3.5), W(b, 3.5)], 0xdfe5e8);
      if (i < 3) { const c = beWand(h, a, b, 3), m = c.x - 0.2; B.mt(MT.PLAIN); for (const z of [0, 1]) { const Q = [c.w3(-m, 3.35, 0.02), c.w3(m, 3.35, 0.02), c.w3(m, 2.75, 2.1), c.w3(-m, 2.75, 2.1)]; h.fl(B, z ? Q : Q.reverse(), 0xe9b93c); } }
    }
    // Eingang im Norden: Fensterband mit blauen Pfosten, runde weiße Ecke
    const E = K([7944.6, 4818.4], [7940, 4818.2], [7931.4, 4818], [7931.4, 4821.4], [7941.3, 4822], [7947.4, 4822.4], [7947.3, 4820.6], [7946.4, 4819.2]); anVk(h, E, -5, 3.35, w, { dach: 0x85898b, u: 0.45, t: 0.5, br });
    { const t = beWand(h, E[1], E[2], 3.4), l = t.x - 0.2; B.mt(MT.PLAIN); t.wf(B, 0, [[-l, 0], [l, 0], [l, 3.2], [-l, 3.2]], 0.03, 0xcfd3d4, 0); anB(t, 0, -l, l, 0.9, 2.1, 8, { f: bl, at: 0, r: 2 }); t.to(0, 0.6, 1.7, 2.6, 0x35302b, { at: 0, gl: 1 }); for (let i = 0; i <= 8; i++) t.ka(B, 0, -l + i * l / 4, 0, 0.18, 3.2, 0, 0.16, bl, 0); }
    { const t = beWand(h, E[4], E[5], 3.4); anB(t, 0, -2.6, 2.6, 0.2, 2.7, 3, { f: bl, at: 0 }); }
    anBruch(h, 8.6, 11, 3.4, 9.9, -23.8, -22); { const p = h.w3(...((q) => [q[0], 9.8, q[1]])(h.P(7941.3, 4820.6))); B.cyl(0.22, 0.22, 0.7, 6, p[0], p[1], p[2], 0x6d6a66); const q = h.w3(...((q) => [q[0], 3.4, q[1]])(h.P(7945, 4823.4))); B.cyl(0.24, 0.24, 3.4, 6, q[0], q[1], q[2], 0x8d8a85); }
    // Flügel im Westen und Süden
    const F = (P, H, c, o = {}) => anVk(h, P, -5, H, o.w ?? w, { br, t: 0.3, ...o, dach: c }), H1 = (x, z) => 8.9 - 0.12 * ((x + 7.5) * 0.65 + (z + 6.5) * 0.76);
    const W = F(K([7927, 4834.2], [7921.3, 4839.6], [7930, 4849.6], [7936, 4841.9]), H1, 0x777b7c, { u: 0.5 }); fw(W[2], W[3], 5.35, 4); fw(W[1], W[2], 6.4, 2, 1, 1); fw(W[0], W[1], 6.5, 2, 1, 1.1);
    const N = F(K([7930, 4826], [7922.3, 4823.8], [7919.8, 4831], [7926.6, 4834.2]), 5.3, 0x8f979b); fw(N[0], N[1], 3, 2, 1.2, 1.1); fw(N[1], N[2], 3.6, 2, 1.1, 1);
    const O = F(K([7914.8, 4829.3], [7912.5, 4834.2], [7920.5, 4838], [7926.3, 4834.3]), 5.7, 0x8f979b); fw(O[0], O[1], 3.9, 1); { const t = beWand(h, O[3], O[0], 6); t.to(0, 1.5, 2.6, 2.3, bl, { at: 0, y: 2.1 }); beF(t, 0, [-3.2], 3.4, 1.2, 1.1, { at: 0, k: null, f: kf, r: 1 }); }
    const P1 = F(K([7912.5, 4834.2], [7908.8, 4844.3], [7917.8, 4847.3], [7921.3, 4838.4]), 6, dg); fw(P1[0], P1[1], 4.2, 3, 1.1, 1.1); const P2 = F(K([7909, 4844.6], [7903.6, 4855.2], [7912, 4859.2], [7917, 4848]), 7, 0x464544, { w: bl, m: MT.BOARD }); fw(P2[0], P2[1], 5, 4, 1.1, 1.2); fw(P2[1], P2[2], 4, 3, 1.1, 1.2);
    F(K([7921.4, 4839], [7917.8, 4847.3], [7926.8, 4846]), 7, hg); const P3 = F(K([7926.6, 4845.6], [7916, 4853], [7925, 4862.3], [7934.6, 4854.4], [7930, 4849.6]), 6.2, 0x74777a); fw(P3[1], P3[2], 3.6, 4, 1.2, 1.4);
    // neue Bauten mit begrünten Dächern, Dachterrasse und Becken
    const C = F(K([7936, 4843.6], [7930, 4849.8], [7935.2, 4853.8], [7939.8, 4848.6]), 4.9, gn, { br: 0x5b5f62 }); const G = F(K([7942, 4841.4], [7937.8, 4845.8], [7946.2, 4853.8], [7950.6, 4847.6]), 3.7, gn, { br: 0x5b5f62, u: 0.6 }); { const t = beWand(h, G[2], G[3], 3.7); anB(t, 0, -t.x + 0.2, t.x - 0.2, 0.1, 3, 4, { f: 0x4c5054, at: 0 }); const q = beWand(h, G[3], G[0], 3.7); anB(q, 0, -q.x + 0.3, q.x - 0.3, 0.1, 3, 5, { f: 0x4c5054, at: 0 }); }
    for (const [x, z] of [[7941.7, 4845.5], [7946, 4848.3]]) { const p = h.P(x, z); anQ(h, p[0] - 0.6, p[0] + 0.6, 3.9, 4.4, p[1] - 0.6, p[1] + 0.6, 0xe6ebec); } { const p = h.P(7934.6, 4848.6); anQ(h, p[0] - 0.5, p[0] + 0.5, 5.1, 5.6, p[1] - 0.5, p[1] + 0.5, 0xe6ebec); }
    const L = F(K([7934.6, 4854.6], [7925, 4862.8], [7932.5, 4869.8], [7942, 4860.4]), 5.2, gn, { br: 0x5b5f62 }), T = F(K([7942, 4857.4], [7932.5, 4869.8], [7937.3, 4871.6], [7947.2, 4861]), 3, 0xcfccc4, { br: 0x5b5f62 }); fw(L[1], L[2], 1.2, 3, 2, 2.2, { n: 3 }); { const t = beWand(h, T[2], T[3], 3); anB(t, 0, -t.x + 0.3, t.x - 0.3, 0.1, 2.5, 6, { f: 0x4c5054, at: 0 }); for (const [a, b] of [[T[1], T[2]], [T[2], T[3]], [T[3], T[0]]]) { const g = beWand(h, a, b, 5); g.ka(B, 0, 0, 4.25, g.x * 2, 0.07, -0.05, 0.05, 0x55595c, 0); for (let i = 0; i <= 5; i++) g.ka(B, 0, lerp(-g.x, g.x, i / 5), 3.3, 0.06, 1, -0.04, 0.03, 0x55595c, 0); } }
    { const p = K([7926.5, 4863.4], [7923.6, 4865.8], [7927.6, 4870.2], [7930.4, 4867.6]); anVk(h, p, -5, 0.15, 0xc9c6bf, { m: MT.PLAIN, dach: 0x59b9d6, u: 0.05, t: 0.02, br: 0xd6d3cc }); anVk(h, anVer(p, 1.6), -5, 0, 0xb5a58c, { m: MT.PLAIN, dach: 0xb39a78, u: 0, t: 0.02, br: 0xb39a78 }); }
    // Terrasse, Rasen, Felsböschung
    const TR = K([7957, 4815.8], [7930.6, 4815.2], [7930.6, 4822], [7937, 4846], [7950.5, 4854], [7955.6, 4840], [7959, 4826]); anVk(h, TR, -6, -0.1, 0xa29f97, { m: MT.CONCRETE, dach: 0xc4c1b8, u: 0, t: 0.05, br: 0xa29f97 }); h.R.mt(MT.PLATZ); h.fl(h.R, K([7950.2, 4832], [7947.4, 4839.6], [7952.4, 4844.4], [7955.4, 4838.5], [7957.2, 4832.2]).map((p) => h.w3(p[0], 0.02, p[1])), 0x6f8f45); h.R.mt(MT.PLAIN);
    { const l = K([7959.6, 4825], [7958, 4832], [7956.4, 4839.5], [7953.6, 4847.5], [7951, 4855]); let n = 0; for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const x = lerp(l[i][0], l[i + 1][0], k / 6), z = lerp(l[i][1], l[i + 1][1], k / 6); anFind(h, x - 0.3, -0.75, z, 0.8, n++); anFind(h, x + 0.7, -1.7, z + 0.6, 1, n++); if (k % 2) anFind(h, x + 1.7, -2.9, z, 1.1, n++); } }
    // Zaun: weiße Laternenpfosten mit Holzbohlen, Treppe zum Parkplatz
    const za = (a, b, n) => { for (let i = 0; i <= n; i++) { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n), p = h.w3(x, 0, z); anQ(h, x - 0.15, x + 0.15, -0.2, 1.35, z - 0.15, z + 0.15, 0xf1f1ee); B.cyl(0.2, 0.13, 0.32, 6, p[0], 1.35, p[2], 0xf7f6ee); B.cone(0.26, 0.2, 6, p[0], 1.67, p[2], 0xf1f1ee); } const t = beWand(h, a, b, 2); B.mt(MT.BOARD); for (const y of [0.3, 0.8]) t.ka(B, 0, 0, y, t.x * 2, 0.24, -0.04, 0.04, 0x9a6b3c, 0); B.mt(MT.PLAIN); };
    za(...K([7953.4, 4815.9], [7931, 4815.4]), 6); za(...K([7958.8, 4825.6], [7957, 4816]), 3); for (let i = 0; i < 9; i++) { const p = h.P(7955.2, 4815.6 - i * 0.36); anQ(h, p[0] - 1.2, p[0] + 1.2, -6, -0.05 - i * 0.33, p[1] - 0.36, p[1], 0xb4b0a7, MT.PLAIN); }
    // Glasdächer: schwarzer Stahl, weißes Tuch
    const st = 0x2f3336, gd = (P, y0, y1, tu) => { const Q = K(...P), m = Q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]), y = (i) => (i === 0 || i === 3 ? y1 : y0); for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4]; anQ(h, p[0] - 0.09, p[0] + 0.09, -0.1, y(i), p[1] - 0.09, p[1] + 0.09, st, MT.PLAIN, B, false); B.mt(MT.PLAIN); B.tube([h.w3(p[0], y(i), p[1]), h.w3(q[0], y((i + 1) % 4), q[1])], 0.11, st, 4); B.tube([h.w3((p[0] + q[0]) / 2, (y(i) + y((i + 1) % 4)) / 2, (p[1] + q[1]) / 2), h.w3(m[0], (y0 + y1) / 2, m[1])], 0.07, st, 4); } h.R.mt(MT.PLATZ); h.fl(h.R, Q.map((p, i) => h.w3(p[0], y(i) - 0.02, p[1])), tu); h.R.mt(MT.PLAIN); B.mt(MT.PLAIN); h.fl(B, Q.map((p, i) => h.w3(p[0], y(i) - 0.06, p[1])).reverse(), 0xe6e4dc); };
    gd([[7955.8, 4818.4], [7948.4, 4817.8], [7947.8, 4824.4], [7955.2, 4825.4]], 3.2, 3, 0xf3f2ee); gd([[7957.8, 4825.8], [7948, 4824.8], [7947.4, 4830.6], [7956.8, 4831.8]], 3.2, 3, 0xf3f2ee); gd([[7950, 4831.4], [7947, 4830.4], [7943.8, 4838.2], [7946.8, 4839.8]], 3.3, 2.9, 0xece4d2); gd([[7944, 4838.6], [7942.3, 4840.8], [7950.6, 4846.8], [7952, 4844.4]], 3.4, 3, 0xf0eee8);
    for (const x of [7937, 7943.5]) { const p = h.P(x, 4816.6); anSchirm(h, p[0], -0.05, p[1], 0x2b2c30, 1); } for (const [x, z] of [[7951, 4820], [7954, 4821.6], [7951, 4823], [7950.6, 4827.4], [7953.6, 4828.6], [7955.4, 4830], [7948.4, 4832.4], [7947, 4836], [7935, 4816.7], [7940.2, 4816.7], [7951.8, 4849]]) { const p = h.P(x, z); anTisch(h, p[0], -0.05, p[1]); } return h.fertig();
  },
  // Mattheiser Kapelle: Rautenfachwerk im Südgiebel, Vorhalle mit Rundbogen unter lang gezogenem Dach nach Westen, Dachreiter mit
  // grünem Helm; daneben Bildstock, Bänke und Steinsäule (+x = Osten, +z = Süden)
  matth_f() {
    const h = an('matth_f', 3), B = h.B, w = 0xeeebe2, zi = 0x9c6a56, st = 0xcdbf9f, dk = 0x3a2c22, a = h.teil(0.8, -0.45, 7.3, 5.6, 2.5, 5.6, 0, true); a.rc = zi; a.wand([[99, w]]); a.dach(MT.BIBER, { o: 0.45, g: 0.4, br: 0x5a4632 });
    a.ba(3, [-2.8, 2.62], [2.8, 2.62], 0.2, 0x5a5148); for (let i = -6; i <= 6; i++) for (const q of [-1, 1]) { let u = i * 0.8, y = 2.62; const u0 = u, y0 = y, hw = (v) => 2.72 * (5.55 - v) / 2.95; let e = null, b = null; for (; y < 5.4; y += 0.05, u += q * 0.045) if (Math.abs(u) <= hw(y)) { b ??= [u, y]; e = [u, y]; } if (b && e && e[1] - b[1] > 0.3) a.ba(3, b, e, 0.13, 0x6a6258, 0.06); }
    for (const [u, y] of [[0, 3.5], [-0.8, 3.5], [0.8, 3.5], [0, 4.4]]) a.ka(B, 3, u, y - 0.12, 0.24, 0.24, 0, 0.08, 0x2a2622); beF(a, 3, [-0.4, 0.2, 1.7], 1, 0.36, 0.7, { b: 1, n: 1, r: 1, k: st, kb: 0.08, si: 0 }); a.ka(B, 3, 0.9, 0.8, 0.3, 1.1, 0, 0.05, 0xb4705c); beF(a, 0, [-0.6, 1.4], 1.05, 0.45, 0.8, { b: 1, n: 1, r: 1, k: st, kb: 0.1, si: 0 }); beF(a, 1, [-2.4], 1.05, 0.45, 0.75, { b: 1, n: 1, r: 1, k: st, kb: 0.1, si: 0 });
    // Vorhalle
    const Y = (x) => 2.45 + (x + 3.2) * 0.56, P = [[0.6, -0.4], [-3.2, -0.4], [-3.2, 4.6], [0.6, 4.6]]; anVk(h, P, -3, Y, w, { dach: zi, dm: MT.BIBER, u: 0.6, t: 0.14, br: dk, un: 0x4a382a });
    { const t = beWand(h, P[1], P[2], 2.5), v = beWand(h, P[2], P[3], 4); B.mt(MT.PLAIN); t.to(0, 0.5, 1.8, 2.2, 0x2b2621, { b: 1, k: st, at: 0 }); for (const [q, u] of [[t, 2.2], [t, -2.2], [v, -1.65]]) for (let i = 0; i < 7; i++) q.ka(B, 0, u + (i % 2 ? 0.08 : 0) * Math.sign(-u), i * 0.34, i % 2 ? 0.42 : 0.6, 0.31, 0, 0.04, i % 3 ? st : 0xb9ab8b, 0); t.ka(B, 0, -1.3, 1.2, 0.35, 0.6, 0, 0.12, 0x6a4a30, 0);
      v.ka(B, 0, 0.1, 1.75, 0.5, 0.6, 0, 0.04, 0xb4644e, 0); for (let i = 0; i < 9; i++) { const g = Math.PI * i / 8; v.ka(B, 0, 0.1 - Math.cos(g) * 0.95, 2.1 - Math.sin(g) * 0.85, 0.14, 0.18, 0, 0.03, 0xb4644e, 0); } B.tube([v.w3(0.1, 2.35, 0.02), v.w3(0.35, 1.5, 0.7)], 0.02, 0x4a4238, 4); beF(v, 0, [1.25], 1, 0.36, 0.7, { b: 1, n: 1, r: 1, k: st, kb: 0.08, si: 0, at: 0 }); anQ(h, -4.6, -3.2, -2, 0.06, 0, 4.4, 0xb9b2a4); }
    // Dachreiter
    anQ(h, 0.3, 1.3, 4.7, 6.5, 1.3, 2.3, 0x40342c, MT.BOARD); for (const [x, z, q] of [[0.29, 1.8, 0], [1.31, 1.8, 0], [0.8, 2.31, 1]]) anQ(h, x - (q ? 0.16 : 0.02), x + (q ? 0.16 : 0.02), 5.75, 6.07, z - (q ? 0.02 : 0.16), z + (q ? 0.02 : 0.16), 0x14110e);
    { const g = 0x5f9a86, R = [[0.95, 6.45], [0.62, 6.85], [0.34, 7.45], [0.14, 8.2], [0.04, 8.9]]; B.mt(MT.PLAIN); for (let i = 0; i < 4; i++) for (const [e, f] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) { const W = (p, r) => h.w3(0.8 + p[0] * r[0], r[1], 1.8 + p[1] * r[0]); h.fl(B, [W(e, R[i]), W(f, R[i]), W(f, R[i + 1]), W(e, R[i + 1])], g); } h.fl(B, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p) => h.w3(0.8 + p[0] * 0.95, 6.45, 1.8 + p[1] * 0.95)), 0x4a6a5e); const p = h.w3(0.8, 0, 1.8); B.sphere(0.13, p[0], 8.95, p[2], FH.gold, 1, 6); B.box(0.05, 0.8, 0.05, p[0], 9, p[2], FH.gold); B.box(0.42, 0.05, 0.05, p[0], 9.45, p[2], FH.gold); }
    // Bildstock, Bänke, Steinsäule
    { const b = h.T(7598, 5972, 0.2, 1.9, 2.1, 2, 2.95); b.rc = zi; b.wand([[99, w]]); b.dach(MT.BIBER, { o: 0.35, g: 0.35, br: dk }); b.to(0, 0, 0.75, 1.2, 0x4a4238, { b: 1, y: 0.7, k: st }); b.ka(B, 0, 0, 0.75, 0.34, 0.8, 0.1, 0.2, 0xb89a78); beF(b, 3, [0], 1.1, 0.3, 0.6, { b: 1, n: 1, r: 1, k: st, kb: 0.08, si: 0 }); }
    for (const x of [-4.9, -2.1]) { const y = x < -4 ? -0.65 : -0.45; anQ(h, x - 1.25, x + 1.25, y + 0.42, y + 0.5, 5.5, 5.95, 0x8a6238, MT.BOARD); for (const q of [-0.9, 0.9]) anQ(h, x + q - 0.2, x + q + 0.2, -2, y + 0.42, 5.55, 5.9, 0xa9a294); } { const p = h.w3(5.7, 0, 2.6); B.mt(MT.PLASTER).cyl(0.42, 0.52, 3.6, 9, p[0], -1.5, p[2], 0xc9c2b2); B.mt(MT.PLAIN).cyl(0.58, 0.58, 0.14, 9, p[0], 2.1, p[2], 0xb5ad9c); anQ(h, 5.5, 5.9, 1.45, 1.95, 3.02, 3.09, 0x3a332b); }
    return h.fertig();
  },
  // Tankstelle an der Straße nach Norden: weißes Flachdach auf Stützen über den Zapfsäulen, dahinter Laden und Werkstatt (Wand 1 = Straße)
  tank_f() {
    const h = an('tank_f', 4), B = h.B, w = 0xefece4, gl = { k: null, f: 0xe9e9e6 }; anQ(h, -4.9, 7.1, 4.35, 5, -6.9, 0.5, 0xf4f4f2); anP(h, -4.8, 7, -6.8, 0.4, 5.02, 0xf2f3f2); for (const x of [-0.9, 3.1]) anQ(h, x - 0.03, x + 0.03, 5.02, 5.06, -6.8, 0.4, 0xb9bcbd); anQ(h, -4.8, 7, 5.02, 5.06, -3.2, -3.1, 0xb9bcbd);
    for (const x of [-2.6, 4.8]) anQ(h, x - 0.17, x + 0.17, -2, 4.4, -3.4, -3.05, 0xdfe1e2, MT.PLAIN, B, false); anQ(h, -3.4, 5.6, -1, 0.16, -3.85, -2.6, 0xb5b3ad); for (const x of [-0.6, 2.8]) { anQ(h, x - 0.5, x + 0.5, 0.16, 1.9, -3.5, -2.95, 0xf1f1ee); for (const z of [-3.52, -2.93]) anQ(h, x - 0.36, x + 0.36, 1.2, 1.65, z - 0.01, z + 0.01, 0x26343c); anQ(h, x - 0.5, x + 0.5, 1.9, 2.1, -3.55, -2.9, 0x3d6d9a); for (const q of [-0.42, 0.42]) anQ(h, x + q - 0.05, x + q + 0.05, 0.5, 1.5, -3.6, -2.85, 0x22262a); }
    for (const [x, z] of [[-3.2, -5.4], [1.1, -5.4], [5.4, -5.4], [-3.2, -1], [1.1, -1], [5.4, -1]]) anQ(h, x - 0.35, x + 0.35, 4.3, 4.35, z - 0.35, z + 0.35, 0xfff8e2);
    const k = h.teil(1.2, 4.4, 7, 6, 4.5, 6.8); k.rc = 0x8f6252; k.wand([[99, w]]); k.dach(MT.BIBER, { o: 0.4, g: 0.25, br: 0x6e5a48 }); anB(k, 1, -2.9, 0.9, 0.5, 2.1, 3, { f: 0xdfe1e2 }); k.to(1, 2.1, 1.1, 2.3, 0x8d9aa2, { gl: 1, m: MT.PLAIN }); k.ka(B, 1, 0, 2.8, 6.6, 0.55, 0, 0.12, 0x3d6d9a); k.kamin(-1.6, 1, 0.7, 1.2, 0xb9a596);
    const g = mhWand(h.teil(-6.8, 3.2, 7.6, 6.2, 5, 5)); g.wand([[99, w]]); anFl(g, 0xa8483e, { o: 0.35, br: 0x8d3a32, hh: 0.4 }); for (const u of [-1.9, 1.7]) { g.to(1, u, 3, 3.1, 0xc9cfd2, { m: MT.METAL }); g.ka(B, 1, u, 1.4, 2.6, 0.5, 0.1, 0.13, 0x33424a); } beF(g, 1, [-1.9, 1.7], 3.7, 1.4, 0.7, gl); beF(g, 2, [0], 1.4, 1.4, 1.1, gl); beF(g, 3, [-1.4, 1.4], 1.4, 1.2, 1.1, gl);
    { const p = h.P(6761, 5212.4); anQ(h, p[0] - 0.12, p[0] + 0.12, -1.5, 5.2, p[1] - 0.8, p[1] + 0.8, 0xf1f1ee); for (const q of [-1, 1]) { anQ(h, p[0] + q * 0.13 - 0.01, p[0] + q * 0.13 + 0.01, 4.2, 5, p[1] - 0.65, p[1] + 0.65, 0x3d6d9a); for (const y of [1.7, 2.45, 3.2]) anQ(h, p[0] + q * 0.13 - 0.01, p[0] + q * 0.13 + 0.01, y, y + 0.5, p[1] - 0.6, p[1] + 0.6, 0x20262a); } } return h.fertig();
  },
  // Ölbergkapelle neben der Kirche: offener Bau in Apricot mit violettbraunen Leisten, zwei runde Schrifttafeln im Giebel (Wand 3 = Westen)
  oel_f() {
    const h = an('oel_f', 2), B = h.B, c = 0xe8a877, ro = 0xb5605a, vi = 0x6d4a50; h.rc = 0x9a6a5c; anQ(h, -0.4, 2.5, -2, 2.75, -1.8, 1.8, c, MT.PLASTER); anQ(h, -0.42, -0.39, 0.7, 2.5, -1.15, 1.15, 0x2a3440); anQ(h, -0.45, -0.4, 0.62, 0.7, -1.25, 1.25, ro); for (const z of [-0.45, 0.3]) anQ(h, -0.47, -0.42, 0.95, 1.7, z - 0.12, z + 0.12, 0xb89a78);
    for (const q of [-1, 1]) { anQ(h, -2.5, -1.8, -2, 2.75, q * 1.45 - 0.35, q * 1.45 + 0.35, c, MT.PLASTER); anQ(h, -2.56, -1.74, 2.2, 2.75, q * 1.45 - 0.41, q * 1.45 + 0.41, ro); anQ(h, -2.54, -1.76, -2, 0.35, q * 1.45 - 0.39, q * 1.45 + 0.39, 0xa9a095); for (const z of [-0.2, 0, 0.2]) anQ(h, -2.6, -2.56, 2.25, 2.7, q * 1.45 + z - 0.05, q * 1.45 + z + 0.05, 0xf0c9a2); anQ(h, -1.8, -0.4, -2, 0.5, q * 1.6 - 0.15, q * 1.6 + 0.15, c, MT.PLASTER); }
    anQ(h, -2.5, -0.4, -2, 0.25, -1.1, 1.1, 0xb9a08a); for (const [x, y] of [[-3.1, -0.02], [-2.8, 0.12]]) anQ(h, x, -2.4, -1.5, y, -1.35, 1.35, 0xb5b1a9); anQ(h, -1.5, -0.9, 0.62, 0.7, -0.75, 0.75, 0x5a3a2e); for (const z of [-0.65, 0.65]) anQ(h, -1.4, -1, 0.2, 0.62, z - 0.05, z + 0.05, 0x5a3a2e);
    B.mt(MT.PLASTER); for (const s of [2, 3]) h.fl(B, [[-1.8, 2.7], [1.8, 2.7], [0, 4.35]].map(([u, y]) => h.p(s, u, y, 0)), c); B.mt(MT.PLAIN); h.wf(B, 3, [[-1.85, 2.7], [1.85, 2.7], [1.85, 2.95], [-1.85, 2.95]], 0.06, ro); h.ka(B, 3, 0, 2.9, 0.14, 1.4, 0, 0.1, vi); h.fl(B, [h.w3(-2.5, 2.7, 1.8), h.w3(-2.5, 2.7, -1.8), h.w3(-0.4, 2.7, -1.8), h.w3(-0.4, 2.7, 1.8)], 0x8a5a4a);
    for (const u of [-0.62, 0.62]) for (const [r, k, o] of [[0.36, ro, 0.08], [0.3, 0x7f9aa6, 0.11]]) h.wf(B, 3, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * r, 3.35 + Math.sin(i * Math.PI / 6) * r]), o, k); h.dach(MT.BIBER, { o: 0.55, g: 0.45, br: vi }); return h.fertig();
  },
  // ---------- Naturbühne ----------
  // Torbau über dem Tälchen: Bruchstein, Rundblick nach Westen, darüber auskragendes Fachwerk unter breitem Schindeldach (Wand 0 = Westen, außen)
  tor_f() {
    const h = an('tor_f', 4), B = h.B, bk = 0x43281f, st = 0xb1aca1; h.rc = 0xa08a72; anQ(h, -h.x + 0.3, h.x - 0.3, -4, 3.4, -h.z + 0.5, h.z - 0.5, 0x8f887b, MT.PLASTER); for (const q of [1, -1]) beBruch(h, [-h.x + 0.3, q * (h.z - 0.5)], [h.x - 0.3, q * (h.z - 0.5)], -1.4, [[0, 3.3], [1, 3.3]], 0.62, -q); B.mt(MT.BOARD); h.fl(B, [h.w3(-h.x, 3.3, -h.z), h.w3(h.x, 3.3, -h.z), h.w3(h.x, 3.3, h.z), h.w3(-h.x, 3.3, h.z)], bk);
    const o = mhWand(h.teil(0, 0, h.x * 2, h.z * 2, h.e[0], h.f)); o.tief = -3.3; o.wand([[99, 0xeeebe3]]); for (const s of [0, 1]) o.fa(s, 3.3, h.e[0], 'v/v\\v/', bk, { r: 1, k: 8, d: 0 }); for (const s of [2, 3]) o.fa(s, 3.3, h.e[0], 'v/', bk, { r: 1 }); h.dach(MT.DACH, { o: 1, g: 0.7, br: 0x3a2a20 });
    for (const s of [0, 1]) for (const u of [-3.3, 0, 3.3]) { o.ka(B, s, u, 4.25, 1.15, 1.05, 0.02, 0.08, 0x4d352a); for (const q of [-0.28, 0.28]) o.ka(B, s, u + q, 4.32, 0.05, 0.9, 0.08, 0.1, 0x2e1f18); }
    const W = beTeil(h, 0, 0, 0, h.x * 2, h.z * 2 - 1, 3.4, 3.4); for (const s of [0, 1]) { W.wf(B, s, [[-2.1, -1], [0.1, -1], [0.1, 2.35], [-2.1, 2.35]], 0.07, 0x15120f); W.ka(B, s, -1, 2.35, 2.5, 0.3, 0, 0.1, 0x8f887a); } for (const q of [-1, 1]) { const b = beTeil(h, -1 + q * 1.62, h.z - 0.3, q * 0.35, 1.05, 0.09, 1, 1); anQ(b, -0.52, 0.52, -0.1, 2.3, -0.05, 0.05, 0x8f8a80, MT.BOARD); } W.ka(B, 0, 0.9, 1, 0.8, 0.8, 0, 0.06, 0x7a2f28); W.ka(B, 0, -2.6, 2.4, 0.28, 0.45, 0.1, 0.38, 0xd9d6c4);
    for (let i = 0; i < 7; i++) anQ(h, -2, 0, -3, i * 0.24 - 0.2, -h.z - 0.1 - i * 0.4, -h.z + 0.3 - i * 0.4, 0xa39b8d); return h.fertig();
  },
  // Langes schmales Haus für Licht und Ton über den Sitzreihen (Wand 0 = Süden, zu den Reihen)
  licht_f() {
    const h = an('licht_f', 4), B = h.B, bk = 0x43281f; anPult(h, 3.1, 2.7); mhWand(h); h.wand([[1.3, 0xeeebe3], [99, 0x5a4232, MT.BOARD]]); anPu(h, 0x6e655a, { o: 0.7, g: 0.5, br: 0x3a2a20 }); for (let i = 0; i <= 8; i++) h.ka(B, 0, lerp(-h.x + 0.1, h.x - 0.1, i / 8), 0, 0.18, 2.65, 0, 0.08, bk); for (let i = 0; i < 8; i++) h.ba(0, [lerp(-h.x + 0.1, h.x - 0.1, i / 8), 0.05], [lerp(-h.x + 0.1, h.x - 0.1, (i + 0.55) / 8), 1.25], 0.14, bk, 0.05); h.ka(B, 0, 0, 1.22, h.x * 2, 0.16, 0, 0.09, bk); for (let i = 1; i < 7; i++) h.ka(B, 0, lerp(-h.x, h.x, (i + 0.5) / 8), 1.5, 1.5, 0.85, 0.02, 0.05, 0x17140f); h.to(3, 0, 0.9, 2, 0x4a3424); return h.fertig();
  },
  // Spielfläche: Bretterscheune mit Balustrade, offener Unterstand, Stützmauern mit Efeu und Stufen (−z = Norden, zu den Sitzreihen)
  buehne_f() {
    const h = an('buehne_f', 5), B = h.B, ho = 0x7a5b40, st = 0xb1aca1, gr = 0x47643a, a = h.teil(4, 1.6, 6, 4.4, 5.7, 7.9); a.tief = 3; a.rc = 0xa08a72; a.wand([[2.9, 0x9a9387, MT.STONE], [99, ho, MT.BOARD]]); a.dach(MT.DACH, { o: 0.7, g: 0.6, br: 0x3a2a20 }); a.to(1, 0.6, 2.2, 2.2, 0x5b4634, { y: 3, t: 1 }); a.to(3, 0, 1, 2, 0x5b4634, { y: 3 }); beF(a, 1, [-2.1], 4.1, 0.7, 0.8, { k: null, f: 0x4a3424 });
    anQ(h, 0.8, 7, 2.8, 3, -3, -0.6, 0x8a6b4c, MT.BOARD); for (const x of [1, 4, 6.8]) anQ(h, x - 0.1, x + 0.1, -3, 2.8, -2.95, -2.75, ho); anQ(h, 0.8, 7, 3.85, 3.97, -3, -2.86, 0x9a7a58); for (let i = 0; i <= 20; i++) { const x = 0.9 + i * 0.3; anQ(h, x - 0.06, x + 0.06, 3, 3.85, -2.98, -2.88, 0x9a7a58, MT.PLAIN, B, false); }
    // Unterstand und Mauern
    for (const x of [-6.4, -3.6, -0.8]) for (const [z, y] of [[-0.4, 2.5], [2.2, 2]]) anQ(h, x - 0.1, x + 0.1, -3, y, z - 0.1, z + 0.1, ho); { const Q = [[-7, 2.55, -1], [-0.2, 2.55, -1], [-0.2, 1.95, 2.8], [-7, 1.95, 2.8]].map((p) => h.w3(...p)); h.R.mt(MT.DACH); h.fl(h.R, Q.slice().reverse().map((p) => [p[0], p[1] + 0.12, p[2]]), 0xa08a72); h.R.mt(MT.PLAIN); B.mt(MT.BOARD); h.fl(B, Q, 0x5b4634); B.mt(MT.PLAIN); } anQ(h, -6.5, -0.7, -3, 2, 2.1, 2.3, 0x6a4f38, MT.BOARD);
    beMauerwerk(h, [8.6, -3.2], [1.4, -3.4], -5, [[0, 1.25], [0.5, 1.15], [1, 0.9]], 0.6, 0x8b8474, { top: gr, b: 0.5, b1: -4.8 }); beMauerwerk(h, [1.2, -4.4], [-8, -4.6], -5, [[0, 0.35], [0.4, 0.2], [0.7, 0.4], [1, 0]], 0.6, 0x8b8474, { top: gr, b: 0.5, b1: -4.8 }); beMauerwerk(h, [-1, 3.6], [-8.4, 3.2], -5, [[0, 1.7], [0.6, 1.3], [1, 0.9]], 0.6, 0x8b8474, { top: gr, b: 0.5, b1: -4.8 });
    anQ(h, -8, 1.2, -5, 0.02, -4.2, 3, 0x9b8a70, MT.PLASTER); beBruch(h, [-8, -4.6], [-8, 3.2], -4.8, [[0, 0], [1, 0]], 0.5, -1); beBruch(h, [-8, -4.6], [-8, 3.2], -4.8, [[0, 0], [1, 0]], 0.5, 1); for (let i = 0; i < 12; i++) anQ(h, -0.2, 0.9, -3, 0.25 + i * 0.25, -4 + i * 0.3, -3.65 + i * 0.3, 0xa39b8d); return h.fertig();
  },
  // weißes Häuschen mit roter Rundbogentür am Rand der Spielfläche (Wand 1 = Nordosten)
  hut_f() { const h = an('hut_f', 4), B = h.B; h.rc = 0xa08a72; h.wand([[99, 0xefece4]]); h.dach(MT.DACH, { o: 0.45, g: 0.4, br: 0x4a382a }); h.to(1, 0.4, 1, 2.05, 0x9a2c30, { b: 1, k: 0xd9d2c4 }); for (let i = 0; i < 3; i++) h.ka(B, 1, 0.4, 0.35 + i * 0.5, 0.7, 0.08, 0.1, 0.14, 0xe0c9b0); h.ka(B, 1, -1.9, 1, 0.8, 0.9, 0, 0.06, 0x5b4634); return h.fertig(); },
  // ---------- Reste zweier Burgen ----------
  // Burgstall auf der Schlosshalde: die 6 m hohe Westmauer, der Bergfried aus kleinen Quadern, eine Ecke des Palas (+x = Osten)
  schlossh_f() {
    const h = an('schlossh_f', 9), st = 0x736c5f, M = (a, b, kr, d = 1.4, g = 0.85) => beMauerwerk(h, h.P(...a), h.P(...b), -9, kr, d, st, { top: 0x48522e, b: g, b1: g > 0.7 ? -7 : -0.8 });
    M([7620.4, 6147], [7619, 6158], [[0, 0.4], [0.15, 1.6], [0.5, 2.4], [0.75, 1.9], [1, 2.6]]); M([7619, 6158], [7619.2, 6169], [[0, 2.6], [0.3, 2.9], [0.55, 2.2], [0.8, 2.5], [1, 1.7]]); M([7619.2, 6169], [7620.6, 6178], [[0, 1.7], [0.4, 1.9], [0.7, 0.9], [1, 0.1]]);
    const q = [[7625, 6157], [7624.6, 6164.4], [7632, 6164.8], [7632.4, 6157.4]], K = [[[0, 1.2], [0.4, 2.1], [0.8, 1.6], [1, 1.9]], [[0, 1.9], [0.3, 1.2], [0.6, 0.5], [1, 0.9]], [[0, 0.9], [0.5, 0.4], [1, 0.2]], [[0, 0.2], [0.3, 0.9], [0.7, 0.6], [1, 1.2]]]; for (let i = 0; i < 4; i++) M(q[i], q[(i + 1) % 4], K[i], 1.6, 0.42);
    M([7634, 6148.4], [7627, 6148], [[0, 1.5], [0.3, 1], [0.6, 0.5], [1, 0]], 1.1, 0.6); M([7634.4, 6153], [7634, 6148.4], [[0, 0], [0.5, 0.7], [1, 1.5]], 1.1, 0.6); for (let i = 0; i < 16; i++) anFind(h, (i * 53 % 19) - 8, -0.35, (i * 31 % 23) - 11, 0.5 + (i % 4) * 0.15, i, i % 3 ? 0x9b937f : 0x7d7f5c); return h.fertig();
  },
  // ---------- Ruine Maria Hilf auf dem Welschenberg ----------
  // Wallfahrtskirche von 1751, seit 1811 Ruine: Mauerpfeiler des Langhauses, im alten Chor die Kapelle mit rosa Zwiebelturm (+z = Süden)
  hilf_f() {
    const h = an('hilf_f', 6), B = h.B, R = h.R, st = 0xcbbb98, st2 = 0xb9a888, M = (a, b, kr, d = 1.5, c = st) => beMauerwerk(h, h.P(...a), h.P(...b), -6, kr, d, c, { top: 0x8f8a68 }), pf = (l) => l.flatMap(([a, b, y, k = 0.4]) => [[a, y - k * 0.4], [lerp(a, b, 0.22), y + k * 0.5], [lerp(a, b, 0.7), y + k * 0.35], [b, y - k * 0.7]]);
    M([4393, 5478.5], [4385.5, 5502], pf([[0, 0.17, 8.2], [0.172, 0.3, 2.3, 0], [0.302, 0.45, 9.8, 0.9], [0.452, 0.62, 2.1, 0], [0.622, 0.76, 9.4, 0.7], [0.762, 1, 2.4, 0]])); // Westwand: hohe Pfeiler zwischen den ausgebrochenen Fenstern
    M([4398.8, 5514.6], [4408.4, 5481.5], pf([[0, 0.22, 9.6, 0.3], [0.222, 0.3, 2.2, 0], [0.302, 0.42, 7.4, 0.6], [0.422, 0.5, 1.8, 0], [0.502, 0.62, 7.8, 0.4], [0.622, 0.74, 2, 0], [0.742, 0.86, 7.2, 0.5], [0.862, 1, 3.2, 0]]));
    M([4382.5, 5508], [4398.8, 5514.6], pf([[0, 0.14, 10.4, 0.6], [0.142, 0.4, 11.6, 0.7], [0.402, 0.62, 12.6, 0.4], [0.622, 1, 11, 0.8]])); M([4385.3, 5502.4], [4382.5, 5508], pf([[0, 1, 8.6, 0.8]]));
    { const a = h.P(4382.5, 5508), b = h.P(4398.8, 5514.6), w = beWand(h, a, b, 12); for (const u of [-5.4, 0, 5.4]) { B.mt(MT.PLAIN); w.wf(B, 0, w.bogen(u, 3.4, 1.8, 4.8, 1), 0.04, 0x4c463b, 0); w.wf(B, 0, w.bogen(u, 9, 1.2, 1.3, 2), 0.04, 0x4c463b, 0); } const v = beWand(h, b, a, 12); for (const u of [-5.4, 0, 5.4]) { v.wf(B, 0, v.bogen(u, 3.4, 1.8, 4.8, 1), 1.54, 0x4c463b, 0); v.wf(B, 0, v.bogen(u, 9, 1.2, 1.3, 2), 1.54, 0x4c463b, 0); } }
    // Sakristei im Nordwesten: zwei Geschosse mit leeren Rundbogenfenstern
    for (const [a, b] of [[[4387.5, 5469], [4385.2, 5478.4]], [[4385.2, 5478.4], [4393, 5480]], [[4394.4, 5471.4], [4387.5, 5469]]]) { M(a, b, pf([[0, 0.3, 7.4, 0.3], [0.302, 0.5, 6.2, 0.5], [0.502, 1, 7, 0.4]]), 0.9, st2); const w = beWand(h, h.P(...a), h.P(...b), 7), n = w.x > 4 ? [-2.6, 0.2, 2.8] : [-1.8, 1.4]; B.mt(MT.PLAIN); for (const u of n) for (const y of [1, 4]) w.wf(B, 0, w.bogen(u, y, 1, 1.7, 1), 0.04, 0x4c463b, 0); }
    // Kapelle
    const P = [[4403, 5466.3], [4398, 5468], [4394, 5476.5], [4404.8, 5479.4], [4409.2, 5476], [4408, 5467.6]].map((p) => h.P(...p)), c = [P.reduce((s, p) => s + p[0], 0) / 6, P.reduce((s, p) => s + p[1], 0) / 6], O = (k) => P.map(([x, z]) => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k]), A = h.P(4400.6, 5474), E = h.P(4403.8, 5471.2);
    beMauer(h, P, -6, 6.6, 0xc4b28c, MT.STONE); beMauer(h, O(1.05), 6.2, 6.7, 0xe6ddc6, MT.PLAIN); { const K = O(1.09), T = [E, E, A, A, E, E]; h.rc = 0xffb0a8; R.mt(MT.ROOF_R); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, Q = [h.w3(K[i][0], 6.6, K[i][1]), h.w3(K[j][0], 6.6, K[j][1]), h.w3(T[j][0], 11.4, T[j][1])]; if (T[i] !== T[j]) Q.push(h.w3(T[i][0], 11.4, T[i][1])); h.fl(R, Q, PAL.snow); } R.mt(MT.PLAIN); }
    for (const i of [0, 1, 2, 5]) { const w = beWand(h, P[i], P[(i + 1) % 6], 7); beF(w, 0, [0], 2.4, 1.1, 2.6, { b: 1, k: 0xe6ddc6, at: 0 }); }
    const t = h.P(4408.3, 5477.2), ro = 0xd99a9c, TW = (r, y0, y1, col) => { const Q = Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 8 - i * Math.PI / 4; return [t[0] + Math.cos(a) * r, t[1] + Math.sin(a) * r]; }); beMauer(h, Q, y0, y1, col); if (y1 - y0 < 1) { h.fl(B, Q.map(([x, z]) => h.w3(x, y1, z)), col); h.fl(B, Q.slice().reverse().map(([x, z]) => h.w3(x, y0, z)), col); } }; TW(2.75, -6, 11.6, ro); for (const y of [6.4, 11.4]) TW(3, y, y + 0.35, 0xf4efe6);
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4, w = beTeil(h, t[0], t[1], i * Math.PI / 4, 2.1, 5.08, 11, 11), x = Math.cos(a) * 2.72, z = Math.sin(a) * 2.72; anQ(h, t[0] + x - 0.16, t[0] + x + 0.16, 0, 11.5, t[1] + z - 0.16, t[1] + z + 0.16, 0xf6f1e8, MT.PLAIN, B, false); if (i % 2 === 0) { beF(w, 0, [0], 7.6, 0.85, 2, { b: 1, k: 0xf6f1e8, si: 0, r: 2 }); beF(w, 0, [0], 3.4, 0.7, 1.2, { b: 1, k: 0xf6f1e8, si: 0, r: 2 }); } }
    beDreh(h, [[3.5, 0], [3.35, 0.35], [2.7, 1.1], [2.9, 2], [2.7, 3.2], [1.9, 4.3], [1.25, 4.8]], 8, t[0], 11.7, t[1], 0x4e565e); beDreh(h, [[1.15, 0], [1.15, 1.9]], 8, t[0], 16.4, t[1], 0x7a4a34); beDreh(h, [[1.7, 0], [1.25, 0.6], [1.45, 1.3], [1.1, 2.1], [0.4, 2.7], [0.12, 3.6], [0.05, 4.8]], 8, t[0], 18.2, t[1], 0x55707e); { const q = h.w3(t[0], 0, t[1]); B.mt(MT.PLAIN).box(0.1, 1.1, 0.1, q[0], 22.8, q[2], FH.gold); B.box(0.6, 0.1, 0.1, q[0], 23.4, q[2], FH.gold); }
    const v = h.T(4413, 5479, 0.31, 5.4, 5.4, 3.4, 5.4); mhWand(v); v.wand([[99, ro]], [0, 1, 2]); v.rc = 0x8e98a6; mhWalm(v, -2.7, 2.7, -2.7, 2.7, 3.4, 6, -0.05, 0.05, 0, { o: 0.5 }); v.to(2, 0, 2.2, 2.6, 0x4a3226, { b: 1, k: 0xf6f1e8 }); { const q = v.w3(0, 0, 0); fhHelm(B, [[0.45, 0], [0.45, 0.6], [0.7, 0.65], [0.3, 1.2], [0.05, 2]], 6, q[0], 6, q[2], 0x55707e); }
    // Bankreihen und Tische
    for (const r of [7.5, 10, 12.5]) for (let i = 0; i < 5; i++) { const a = -0.75 + i * 0.32, b = beTeil(h, v.w3(0, 0, 0)[0] + Math.cos(a) * r, v.w3(0, 0, 0)[2] + Math.sin(a) * r, a + Math.PI / 2, 2.2, 0.5, 1, 1); anQ(b, -1.1, 1.1, 0.35, 0.5, -0.22, 0.22, 0x7d4436); anQ(b, -0.9, -0.7, -1, 0.35, -0.2, 0.2, 0x8a857b); anQ(b, 0.7, 0.9, -1, 0.35, -0.2, 0.2, 0x8a857b); }
    for (const [x, z] of [[4392, 5490], [4399.7, 5493.5], [4389.2, 5500.3]]) { const p = h.P(x, z); anQ(h, p[0] - 0.7, p[0] + 0.7, -1, 0.75, p[1] - 0.7, p[1] + 0.7, 0x9a5a48, MT.STONE); }
    return h.fertig();
  },
};
// Fernmodelle (siehe fridFern): Dach d, Farbe rc, Wand w
const ANLAGEN_FERN = (() => {
  const P = MT.PLATZ, M = MT.METAL, B = MT.BOARD;
  return {
    schule_f: { d: P, rc: 0xe0e2e4, w: 0xa96a3f, m: B }, pav_f: { d: P, rc: AN.kiesd, w: 0x5f5953, m: B }, pavb_f: { d: P, rc: AN.kiesd, w: 0x5f5953, m: B, L: 36, T: 28 }, sport_f: { d: P, rc: 0xa9acab, w: 0x5c6462, q: [[-1, -23.6, 50, 11, 4, 4]], L: 46, T: 36.5, e: 8.9, f: 8.9 }, klub_f: { d: P, rc: 0x7f8896, w: 0xf2efe8 },
    bad_f: { d: P, rc: 0x6d6a66, w: 0x7c5b44, m: B }, becken_f: { d: P, rc: 0x4fbfdd, w: AN.beton }, tennis_f: { d: P, rc: AN.asche, w: AN.beton }, tennisb_f: { d: P, rc: 0xa9ab78, w: AN.beton }, spiel_f: { d: P, rc: AN.rot, w: AN.beton, L: 28, T: 15.5, cx: 0.5, cz: 17 }, lauf_f: { d: P, rc: AN.rot, w: AN.beton },
    fest_f: { d: P, rc: 0x6e4d45, w: AN.weiss, q: [[-6, 17, 13.5, 9, 3.6, 3.6]] }, schuppen_f: { d: P, rc: 0x8b9197, w: 0xd9d4c4 }, steg_f: { of: 1, d: MT.ROOF_R, w: 0x8a5a38, m: B, T: 4, e: 4.4, f: 6.1, tief: -0.6 }, feuer_f: { d: P, rc: 0x50545b, w: 0xe9e7e0, L: 40, T: 17.5, cx: -8, cz: -12, q: [[-1, 10, 22, 18, 5.6, 7.2], [17, 20, 22, 11, 4.6, 6]] },
    saege_f: { of: 1, d: P, rc: 0x74594f, w: 0x5a463a, m: B }, saegeb_f: { of: 1, d: P, rc: 0x96644e, w: 0x6d523f, m: B, L: 24, T: 14, cx: -9, cz: -3, q: [[7, -3, 19, 16, 7, 7.2]] }, saegec_f: { of: 1, d: P, rc: 0x8f7058, w: 0x6d5a4c, m: B }, kraft_f: { d: MT.ROOF_R, w: 0xf5f3ec, walm: 1 }, trafo_f: { d: P, rc: 0x4f4d49, w: AN.weiss },
    hama_f: { of: 1, d: P, rc: 0xf0f1f0, w: 0xe4e8e0, m: M, L: 46, T: 19, cz: -9, e: 21.6, f: 21.7, q: [[1, 10, 44, 19, 8, 8.1]] }, hamb_f: { of: 1, d: P, rc: 0xa98f86, w: 0xb8aca0, e: 5.6, f: 7.6 }, hamc_f: { of: 1, d: P, rc: 0x6f6c69, w: 0x9dbb94, m: M }, hamd_f: { d: P, rc: 0x93b08e, w: 0xa9adac }, hame_f: { of: 1, d: P, rc: 0x80524a, w: 0xc4c8bc, m: M },
    fabrik_f: { d: P, rc: 0x4d535a, w: 0xe9ebec, L: 79, T: 58.8, cx: -7, cz: -9.9, e: 6.2, f: 8, q: [[-20, 29.6, 53, 19.6, 9, 11.2], [40.5, 0, 12, 77, 7, 7.1]] }, buero_f: { d: P, rc: 0x9db0bf, w: 0xf3f4f1, L: 44, T: 25, cz: 1.5, e: 10.4, f: 12.6, q: [[-1, -17.5, 38, 17, 4, 4.1], [0, 15, 9, 9, 13, 14]] },
    barba_f: { d: P, rc: 0x3a527e, w: 0xb46a35, L: 13.4, T: 9.4, cx: 2.4, cz: -4.2, e: 7, f: 7.4, m: B }, barbb_f: { d: P, rc: 0x767d84, w: 0xc65a6c }, barbc_f: { d: P, rc: 0x868d94, w: 0xf5f4f0 }, barbd_f: { d: P, rc: 0x5d666e, w: 0xc8602a, m: B }, barbe_f: { d: P, rc: 0x757069, w: 0xb06238, m: B }, barbf_f: { d: P, rc: 0x55483f, w: 0xf4f5f3, L: 19.4, T: 10.6, e: 7.4, f: 9 }, barbg_f: { d: P, rc: 0x8a8a4a, w: 0xb08070, L: 13, T: 11, e: 5.4, f: 5.5 },
    hilf_f: { leer: 1 },
    kreuz_f: { of: 1, d: P, rc: 0x5a4f50, w: 0xe6e1d6, e: 5.4, f: 6.4, q: [[-6.9, 5.5, 4.6, 4.4, 11.3, 11.4]] }, bergg_f: { d: MT.ROOF_R, w: 0xf3f0e8, L: 15, T: 18, cx: -6.6, cz: 4.4, e: 5.4, f: 10.6, q: [[7, 6, 13, 20, 3.5, 3.6], [2.2, -12, 23, 14.6, 3.6, 3.7]] }, bergh_f: { d: MT.ROOF_R, w: 0xe9cf98 },
    matth_f: { of: 1, d: MT.ROOF_R, w: 0xeeebe2, L: 5.6, T: 7.3, cx: 0.8, cz: -0.4, e: 3.4, f: 4.6, q: [[-1.3, 2.1, 3.8, 5, 2.9, 3.6]] }, tank_f: { of: 1, d: P, rc: 0xf2f3f2, w: 0xf4f4f2, L: 12, T: 7.4, cx: 1.1, cz: -3.2, e: 4.9, f: 5, tief: -4.3, q: [[1.2, 4.4, 7, 6, 4.5, 5.4], [-6.8, 3.2, 7.6, 6.2, 5, 5.1]] }, oel_f: { of: 1, d: MT.ROOF_R, w: 0xe8a877 },
    tor_f: { of: 1, d: P, rc: 0x6e6050, w: 0xc9c2b4, T: 4.4 }, licht_f: { of: 1, d: P, rc: 0x6e655a, w: 0xb9b0a2 }, buehne_f: { of: 1, d: P, rc: 0x6e6050, w: 0x7a5b40, L: 6, T: 4.4, cx: 4, cz: 1.6, e: 5.7, f: 7.7 }, hut_f: { of: 1, d: P, rc: 0x6e6050, w: 0xefece4 }, schlossh_f: { leer: 1 },
    knopf_f: { of: 1, d: P, rc: 0x8d9598, w: 0xe9ebe8, L: 14, T: 21, cx: 4, cz: -11, e: 7.4, f: 7.8, q: [[-12, 2, 20, 26, 6.2, 6.3], [4.5, 20, 17, 15, 5, 5.1], [12.5, 4, 11, 11, 3.9, 4], [15, -9, 3, 24, 4, 4.1]] },
  };
})();
