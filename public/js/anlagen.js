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
  anP(h, x0 - u + 0.2, x1 + u - 0.2, z0 - u + 0.2, z1 + u - 0.2, y + 0.24, c, h.R, MT.KIES);
  if ((x1 - x0) * (z1 - z0) > 100) { const a = x0 - u, b = x1 + u, e = z0 - u, f = z1 + u, k = o.br ?? 0x4a4c4e, Y = y + 0.52; anQ(h, a, b, y + 0.2, Y, e, e + 0.28, k); anQ(h, a, b, y + 0.2, Y, f - 0.28, f, k); anQ(h, a, a + 0.28, y + 0.2, Y, e + 0.28, f - 0.28, k); anQ(h, b - 0.28, b, y + 0.2, Y, e + 0.28, f - 0.28, k); } // Attika
}
// Fensterband: n Scheiben zwischen u0 und u1
function anB(h, s, u0, u1, y, hh, n, o = {}) {
  const t = o.t ?? 0.09, w = (u1 - u0) / n; h.B.mt(MT.PLAIN); h.wf(h.B, s, [[u0, y], [u1, y], [u1, y + hh], [u0, y + hh]], 0.06, o.f ?? 0xe9e9e6, o.at); h.W.mt(MT.PLAIN);
  // Jede Scheibe ist ein echtes Fenster des Fenster-Shaders (Laibung, Flügel, Zimmer dahinter); einzelne Rollläden halb unten
  const d = hh - 2 * t, b = w - 2 * t, fl = clamp(Math.round(b / 1.15), 1, 3);
  for (let i = 0; i < n; i++) { const a = u0 + i * w + t, c = y + t, p = (u, v, q = 0.13) => h.p(s, u, v, q, o.at), z = hash01(Math.round(a * 20) + s * 900, Math.round(y * 20), Math.round(h.x * 40)), A = p(a, c), N = p(a, c, 1.13); h.W.win(A, p(a + b, c), p(a + b, c + d), p(a, c + d), [N[0] - A[0], 0, N[2] - A[2]], o.f ?? 0xe9e9e6, b, d, fenArt(fl, o.r ?? 1, !o.r && d > 1.2 && d < 2.3 && z * 7.3 % 1 < 0.14 ? 1 + Math.floor(z * 31 % 3) : 0), z); }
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
function anD(h, q, x0, x1, t0, t1, c, m, G = h.B, dy = 0.26) {
  const e = h.e[q < 0 ? 0 : 1], P = (x, t) => h.w3(x, lerp(e, h.f, t) + dy, lerp(q * h.z, h.v, t)), L = [P(x0, t0), P(x1, t0), P(x1, t1), P(x0, t1)]; G.mt(m); h.fl(G, q > 0 ? L : L.reverse(), c); G.mt(MT.PLAIN);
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
  h.R.mt(o.dm ?? MT.KIES); h.fl(h.R, Q.map(([x, z]) => h.w3(x, y(x, z) + t, z)), o.dach); h.R.mt(MT.PLAIN); return P;
}
// Dachplatte über einem Vieleck (Reihenfolge wie anVk): Oberseite auf Y(x, z), Blende ringsum, Untersicht
function anPlatte(h, P, Y, c, o = {}) {
  const t = o.t ?? 0.32, n = P.length, B = h.B, W = (p, d) => h.w3(p[0], Y(p[0], p[1]) + d, p[1]); h.R.mt(o.m ?? MT.DACH); h.fl(h.R, P.map((p) => W(p, 0)), c); h.R.mt(MT.PLAIN); B.mt(MT.PLAIN);
  h.fl(B, P.slice().reverse().map((p) => W(p, -t)), o.un ?? 0x5b463a); for (let i = 0; i < n; i++) { if (o.ohne && o.ohne.includes(i)) continue; const a = P[i], b = P[(i + 1) % n]; h.fl(B, [W(a, -t), W(b, -t), W(b, 0.02), W(a, 0.02)], o.br ?? 0x3f312b); }
}
// Solarfeld auf einer Dachfläche Y: n Spalten ab x0 mit Breite w, Reihen entlang z; ab(i) = erste Reihe der Spalte
function anSf(h, x0, w, n, z0, d, m, Y, o = {}) {
  const B = h.B, F = (a, b, c, e, k) => [h.w3(a, Y(a, e) + k, e), h.w3(b, Y(b, e) + k, e), h.w3(b, Y(b, c) + k, c), h.w3(a, Y(a, c) + k, c)]; B.mt(MT.PLAIN);
  for (let i = 0; i < n; i++) { const a = o.ab ? o.ab(i) : 0, x = x0 + i * w; h.fl(B, F(x, x + w - (o.fu ?? 0.05), z0 + a * d, z0 + m * d, 0.09), o.ra ?? 0xdfe4e6); for (let k = a; k < m; k++) h.fl(B, F(x + 0.04, x + w - (o.fu ?? 0.05) - 0.04, z0 + k * d + 0.04, z0 + (k + 1) * d - 0.04, 0.12), o.c ?? ((i + k) % 3 ? 0x5674a6 : 0x5f7dae)); }
}
// Zwei versetzt aneinandergebaute Häuser am oberen Ifflinger Weg: A oben, B davor und tiefer, dunkle asymmetrische Satteldächer.
// A/B = [x0, x1, z0, z1, Firstlage z, Firsthöhe, Neigung nach −z, nach +z]; B beginnt vor A erst an dessen Traufe, rechts davon bei B[2]
function anPaar(id, A, D, o) {
  const h = an(id, 5), g = h.teil(...o.v, 1, 1, 1, 1), B = h.B, w = 0xf4f3ef, br = 0x3b2d28, c = o.c, Y = (q, d = 0) => (x, z) => q[5] + d - (z < q[4] ? (q[4] - z) * q[6] : (z - q[4]) * q[7]), u = 0.6;
  // A
  { const [x0, x1, z0, z1, v] = A, y = Y(A); anVk(g, [[x1 - 0.35, z0 + 0.5], [x0 + u, z0 + 0.5], [x0 + u, v], [x0 + u, z1 - 1.1], [x1 - 0.35, z1 - 1.1], [x1 - 0.35, v]], -5, Y(A, -0.3), w); anPlatte(g, [[x1, z0], [x0, z0], [x0, v], [x1, v]], y, c, { br, ohne: [2] }); anPlatte(g, [[x1, v], [x0, v], [x0, z1], [x1, z1]], y, c, { br, ohne: [0] }); }
  // B
  { const [x0, x1, z0, z1, v] = D, xa = A[1], y = Y(D); anVk(g, [[x1 - u, z0], [xa - 0.4, z0], [xa - 0.4, v], [x0 + 0.5, v], [x0 + 0.5, z1 - 1], [x1 - u, z1 - 1], [x1 - u, v]], -5, Y(D, -0.3), w); anPlatte(g, [[x1, z0], [xa - 0.36, z0], [xa - 0.36, v], [x1, v]], y, c, { br, ohne: [1, 2] }); anPlatte(g, [[x1, v], [x0, v], [x0, z1], [x1, z1]], y, c, { br, ohne: [0] }); }
  const wa = g.teil((A[0] + u + A[1] - 0.35) / 2, (A[2] + 0.5 + A[3] - 1.1) / 2, A[1] - 0.35 - A[0] - u, A[3] - 1.6 - A[2], 9, 9), wb = g.teil((D[0] + 0.5 + D[1] - u) / 2, (D[2] + D[3] - 1) / 2, D[1] - u - D[0] - 0.5, D[3] - 1 - D[2], 9, 9);
  return { h, g, B, w, br, ya: Y(A), yb: Y(D), wa, wb, ka: (x, z, y0, y1, k) => { anQ(g, x - 0.4, x + 0.4, y0, y1, z - 0.4, z + 0.4, k, MT.PLASTER); anQ(g, x - 0.5, x + 0.5, y1, y1 + 0.12, z - 0.5, z + 0.5, 0xe6e4de); } };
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
const anTor = (h, s, us, w, hh, c, at) => {
  const B = h.B; for (const u of us) {
    B.mt(MT.LADEN); h.wf(B, s, [[u - w / 2, 0], [u + w / 2, 0], [u + w / 2, hh], [u - w / 2, hh]], 0.07, c, at); B.mt(MT.PLAIN);
    for (const q of [-1, 1]) h.ka(B, s, u + q * (w / 2 + 0.08), -0.4, 0.16, hh + 0.4, 0, 0.16, 0x6b7074, at); h.ka(B, s, u, hh, w + 0.32, 0.26, 0, 0.26, 0x6b7074, at); // Zargen, Rollladenkasten
    if (w < 3.5) continue; const p = (x, y) => h.p(s, x, y, 0.1, at), N = h.p(s, u, 1.5, 1.1, at), A = p(u, 1.5), g = w * 0.4; h.W.win(p(u - g, 1.5), p(u + g, 1.5), p(u + g, 1.95), p(u - g, 1.95), [N[0] - A[0], 0, N[2] - A[2]], 0x6b7074, g * 2, 0.45, fenArt(4, 1), 0.3); // Lichtband, Rammschutz
    for (const q of [-1, 1]) for (const [y, f] of [[-0.3, 0xe3b21c], [0.35, 0x26282a], [0.7, 0xe3b21c]]) h.ka(B, s, u + q * (w / 2 + 0.4), y, 0.16, y < 0 ? 0.65 : 0.35, 0.5, 0.66, f, at);
  }
};
// Dachrinnen und Fallrohre an den Traufen (Wände 0 und 1), o Dachüberstand, n Rohre je Seite
const anRi = (h, n = 3, o = 0.3, wo = [0, 1]) => { const B = h.B, c = 0x7e868a; B.mt(MT.PLAIN); for (const s of wo) { const e = h.e[s ? 0 : 1], b = h.hb(s); h.ka(B, s, 0, e - 0.12, b * 2, 0.17, o, o + 0.16, c); for (const u of beN(n, -b + 0.4, b - 0.4)) h.ka(B, s, u, -1, 0.12, e + 0.95, 0, 0.14, c); } };
// Lüfter auf dem First, Klimageräte auf dem Flachdach ([x, z])
const anLu = (h, xs) => { for (const x of xs) { anQ(h, x - 0.55, x + 0.55, h.f - 0.2, h.f + 0.85, h.v - 0.55, h.v + 0.55, 0xb9bfc2, MT.LADEN); anQ(h, x - 0.7, x + 0.7, h.f + 0.85, h.f + 0.97, h.v - 0.7, h.v + 0.7, 0x8f979c); } };
const anKl = (h, P, y) => { for (const [x, z, w = 2.6, d = 1.7, k = 1.3] of P) { anQ(h, x - w / 2, x + w / 2, y + 0.15, y + k, z - d / 2, z + d / 2, 0xc4c9cb, MT.LADEN); anP(h, x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + k + 0.01, 0xb4babd, h.B, MT.PLAIN); } };

const ANLAGEN = {
  // ---------- Schulzentrum ----------
  // Schule: quadratischer Holzbau mit weißem Blechdach, dunkler Dachhof mit Oberlichtern, verglaster Eingang im Osten; überdachter Gang
  schule_f() {
    const h = an('schule_f'), y = 10, w = 0xa96a3f; h.wand([[0.4, AN.beton], [y, w, MT.BOARD]]); anFl(h, 0xe8eaec, { o: 0.7, hh: 0.45, br: 0xf4f4f2 });
    anP(h, -6, 19.3, -6, 11, y + 0.3, 0x4b4c4e); for (const x of [-3, 1.5, 6, 10.5]) anR(h, -4.2, 9.2, x, 1.9, 0.75, y + 0.3, { z: 1 });
    for (const s of [0, 1, 3]) for (const q of [1.1, 4.3, 7.4]) anB(h, s, -h.hb(s) + 1.2, h.hb(s) - 1.2, q, 1.65, 13, { f: 0x6a4630 });
    for (const [a, b] of [[-17, -12], [7.2, 17]]) for (const q of [1.1, 4.3, 7.4]) anB(h, 2, a, b, q, 1.65, 4, { f: 0x6a4630 });
    anB(h, 2, -11, 6, 0.1, 9.2, 9, { f: 0x35383b, r: 3 }); anQ(h, 18.9, 22.4, 3, 3.3, -5, 0.5, 0xb03a30); anSt(h, 2, 22, 22, -4.7, 0, 3, 0x55585a); anSt(h, 1, 22, 22, 0.2, 0, 3, 0x55585a);
    // Raffstorekästen über den Bändern, Fallrohre, Eingangstüren mit Stufen, Geräte auf dem Dach
    h.B.mt(MT.PLAIN); for (const s of [0, 1, 3]) { const b = h.hb(s); for (const q of [1.1, 4.3, 7.4]) h.ka(h.B, s, 0, q + 1.65, 2 * b - 2.3, 0.2, 0, 0.22, 0x5b4636); for (const u of [-b + 0.6, b - 0.6]) h.ka(h.B, s, u, -1.5, 0.13, y + 1.1, 0, 0.15, 0x7e868a); }
    for (const q of [-3.6, -1.2]) h.to(2, q, 2, 2.4, 0x2c3033, { m: MT.PLAIN, t: 1, gl: 1, at: 0.06 }); for (let i = 0; i < 3; i++) anQ(h, 18.9, 20.2 + i * 0.35, -2, 0.02 - i * 0.16, -5.5, 1, 0xa9a59c, MT.CONCRETE);
    anKl(h, [[-13, -11], [-13, 3, 3.4, 2], [-12, 12], [6, -13, 3, 1.8]], y + 0.2);
    const g = h.T(5990, 6010, -0.58, 62, 4.6, 3.2, 3.2); anFl(g, AN.kiesd, { o: 0.2, br: 0x3f3d3c }); anSt(g, 13, -30, 30, 2, -2, 2.9, 0x4a4846); anSt(g, 13, -30, 30, -2, -2, 2.9, 0x4a4846);
    return h.fertig();
  },
  // zwei dunkle Pavillons mit schrägen Reihen von Sheds
  pav_f() {
    const h = an('pav_f'), y = 8.3; mhWand(h); h.wand([[3.6, 0x8d857b, MT.CONCRETE], [4.4, 0x4a4542], [y, 0x5f5953, MT.BOARD]]); anFl(h, AN.kiesd, { o: 0.5, hh: 1.1, br: 0x45403c });
    for (const s of [0, 1, 2, 3]) { anB(h, s, -h.hb(s) + 1.5, h.hb(s) - 1.5, 0.9, 2.1, 9, { f: 0x3d3936 }); anB(h, s, -h.hb(s) + 0.8, h.hb(s) - 0.8, 5, 1.7, 11, { f: 0x3d3936 }); }
    const t = h.T(5996, 5988.5, 0.02, 20, 20, y, y); [[-9, 7.5, 4.6], [-6, 9, 8], [-3, 9.5, 9.5], [0, 9.5, 9.5], [3, 8.5, 9.5], [6, 6, 8]].forEach(([z, a, b]) => anR(t, -a, b, z, 1.7, 0.8, y + 0.24));
    anKl(h, [[-10, -12], [9.5, 11.5]], y + 0.2); h.B.mt(MT.PLAIN); for (const s of [0, 1, 2, 3]) for (const q of [-1, 1]) h.ka(h.B, s, q * (h.hb(s) - 0.45), -1, 0.12, y + 0.4, 0, 0.14, 0x3d3936);
    return h.fertig();
  },
  pavb_f() { // Festhalle neben der Sporthalle: drei gestaffelte Dachstreifen mit Solarreihen, ringsum niedrige Trakte mit Blechkante, Lichtkuppeln und verglaster Eingang
    const h = an('pavb_f'), B = h.B, k = 0x2f4038, hz = 0x4d4843, kies = 0x625e5b, V = (P, y, o = {}) => { const Q = P.map((p) => h.P(...p)); anVk(h, Q, -3.2, y - 0.75, o.w ?? hz, { m: o.m ?? MT.BOARD, dach: o.d ?? kies, u: o.u ?? 0.3, t: 0.75, br: k }); return Q; };
    // niedrige Trakte: Nordwesten (Kies, teils rötlich), Verbindung zur Sporthalle, Osten
    const n1 = V([[6059, 5936.5], [6041.5, 5949], [6045.5, 5955.8], [6061.6, 5944.6]], 3.3, { w: 0xc9c2b4, m: MT.CONCRETE }), n2 = V([[6041.5, 5949], [6037, 5958], [6036.8, 5961.9], [6045.5, 5955.8]], 4.1, { w: 0xc9c2b4, m: MT.CONCRETE, d: 0x7b5c50 });
    V([[6066.5, 5939.5], [6059, 5936.5], [6061.6, 5944.6], [6069.1, 5955.5], [6080.3, 5953.6], [6068, 5944.1]], 3.25, { d: 0x857b72 }); const v = V([[6069.1, 5955.5], [6068.3, 5960.5], [6074.7, 5962.5], [6075.3, 5955.8], [6080.3, 5953.6]], 3.28, { d: 0x857b72 }), o = V([[6068.3, 5960.5], [6066.8, 5971], [6065.2, 5979], [6074.5, 5976.5], [6078, 5971], [6074.7, 5962.5]], 3.32);
    // Hauptdach in drei Stufen
    const s1 = V([[6050.5, 5952.3], [6036.8, 5961.9], [6035.4, 5968.8], [6037.6, 5971.3], [6046.4, 5975.1]], 6.7), s2 = V([[6061.6, 5944.6], [6050.5, 5952.3], [6046.4, 5975.1], [6050.3, 5975.4], [6056, 5975.9]], 5.9), s3 = V([[6061.6, 5944.6], [6056, 5975.9], [6055.8, 5978.7], [6064.8, 5980.3], [6066.8, 5971], [6069.1, 5955.5]], 5);
    // Solarreihen quer zu den Streifen, nach Süden geneigt
    const reihen = (a, b, n, L, y) => { for (let i = 0; i < n; i++) { const f = n < 2 ? 0 : i / (n - 1), l = L[Math.min(i, L.length - 1)], t = h.T(lerp(a[0], b[0], f), lerp(a[1], b[1], f), 0.17, l, 1.7, 1, 1), m = Math.round(l / 1.02), q = l / m, W = (x, z, d) => t.w3(x, y + 0.25 + (0.8 - z) * 0.4 + d, z); B.mt(MT.PLAIN); h.fl(B, [W(-l / 2, 0.8, 0), W(l / 2, 0.8, 0), W(l / 2, -0.8, 0), W(-l / 2, -0.8, 0)], 0xd4d9da); h.fl(B, [W(l / 2, -0.8, -0.03), t.w3(l / 2, y, -0.8), t.w3(-l / 2, y, -0.8), W(-l / 2, -0.8, -0.03)], 0x4a4c4c); B.mt(MT.GLAS); for (let j = 0; j < m; j++) { const x = -l / 2 + j * q; h.fl(B, [W(x + 0.05, 0.74, 0.04), W(x + q - 0.05, 0.74, 0.04), W(x + q - 0.05, -0.74, 0.04), W(x + 0.05, -0.74, 0.04)], j % 3 ? 0x7f8d98 : 0x8895a0); } B.mt(MT.PLAIN); } };
    reihen([6046.4, 5958.4], [6042, 5971.2], 5, [5.6, 6.6, 7.6, 7.6, 7.6], 6.72); reihen([6056.6, 5950.8], [6051.6, 5973.6], 9, [4.6, 6.6], 5.92); reihen([6064.4, 5953], [6060.2, 5976.8], 9, [4.8, 6.2, 6.6], 5.02); reihen([6072, 5964], [6071.8, 5970.6], 3, [3.8, 5.4, 6.6], 3.34);
    // Lichtkuppeln, Lüfter, Oberlicht vor der hohen Wand
    for (const [x, z] of [[6063.4, 5943.4], [6065.2, 5944.6], [6063.9, 5945.6]]) { const q = h.P(x, z); beDreh(h, [[0.85, 0], [0.85, 0.35], [0.6, 0.68], [0.2, 0.82], [0.02, 0.84]], 10, q[0], 3.24, q[1], 0xd9cfc2); }
    for (const [x, z] of [[6054, 5943.8], [6048, 5947.4], [6070.6, 5949.2]]) { const q = h.P(x, z); beDreh(h, [[0.22, 0], [0.22, 0.6], [0.4, 0.62], [0.4, 0.8], [0.05, 0.95]], 8, q[0], 3.24, q[1], 0xe8e8e6); }
    { const t = h.T(6054.4, 5948.4, -0.61, 2, 1.6, 1, 1); B.mt(MT.GLAS); h.fl(B, [t.w3(-1, 3.4, -1.1), t.w3(1, 3.4, -1.1), t.w3(1, 4.9, 0.7), t.w3(-1, 4.9, 0.7)].reverse(), 0x9fb6c2); B.mt(MT.PLAIN); }
    // Wände: Straßenseite Beton mit Fensterband, Ost- und Südseite dunkles Holz mit Glas
    const wa = (P, i, y, hh, br, op) => { const w = beWand(h, P[i], P[(i + 1) % P.length], 9); anB(w, 0, -w.x + 0.7, w.x - 0.7, y, hh, Math.max(1, Math.round(w.x * 2 / br)), { f: 0x3d3936, at: 0, ...op }); };
    wa(n1, 0, 1.3, 1, 2.1); wa(n2, 0, 1.5, 1.1, 2.2); wa(s1, 1, 1, 1.7, 2); wa(s1, 2, 1, 1.7, 1.6); wa(s1, 3, 0.4, 2.2, 1.9); wa(s2, 3, -0.4, 2.8, 1.9); wa(s3, 2, -1.4, 3.2, 1.8); wa(s3, 3, -1.4, 3.2, 1.9); wa(o, 2, -1.8, 2.7, 1.8); wa(o, 3, -1.8, 2.7, 1.6); wa(o, 4, -1.8, 2.7, 1.7); wa(v, 2, -1.9, 3.9, 1.3, { r: 2 }); wa(v, 3, -1.9, 3.9, 1.3, { r: 2 });
    // schräge Verglasung über dem Eingang, davor Stufen
    { const G = (a, b, c, d) => { const A = [[a, 3.6], [b, 3.6], [c, 1.5], [d, 1.5]].map(([p, y]) => { const q = h.P(...p); return h.w3(q[0], y, q[1]); }), M = (s, t, dy) => { const f = (i) => lerp(lerp(A[0][i], A[1][i], s), lerp(A[3][i], A[2][i], s), t); return [f(0), f(1) + dy, f(2)]; }; B.mt(MT.PLAIN); h.fl(B, [M(0, 1, 0), M(1, 1, 0), M(1, 0, 0), M(0, 0, 0)].reverse(), 0x3a4a44); B.mt(MT.GLAS); for (let i = 0; i < 6; i++) h.fl(B, [M(i / 6 + 0.015, 0.95, 0.05), M((i + 1) / 6 - 0.015, 0.95, 0.05), M((i + 1) / 6 - 0.015, 0.05, 0.05), M(i / 6 + 0.015, 0.05, 0.05)].reverse(), 0xa9bdc6); B.mt(MT.PLAIN); };
      G([6075.1, 5955.9], [6074.7, 5962.9], [6077, 5963.2], [6077, 5957.3]); G([6080.4, 5953.5], [6075.1, 5955.9], [6077, 5957.3], [6081.4, 5955.2]); }
    for (let i = 0; i < 4; i++) { const q = [[6077.2, 5957.4], [6077.2, 5963.4 + i * 0.3], [6080.5 + i * 1.6, 5962.4 + i * 0.2], [6086 + i * 0.4, 5959.8 + i * 0.4], [6081.6, 5955.3]].map((p) => h.P(...p)); anVk(h, q, -4, -1.75 - i * 0.18, 0xa49c90, { m: MT.CONCRETE }); B.mt(MT.PLAIN); h.R.mt(MT.PLATZ); h.fl(h.R, q.map(([x, z]) => h.w3(x, -1.75 - i * 0.18, z)), i % 2 ? 0x9b948a : 0xaaa399); h.R.mt(MT.PLAIN); }
    return h.fertig();
  },
  // Sporthalle: helles Dach mit drei Lichttonnen und Solarfeldern (Luftbild nach der Dachsanierung), weiße Felder zwischen braunen Betonpfeilern, flacher Trakt an der Straße
  sport_f() {
    const h = an('sport_f'), B = h.B, y = 7.7, k = 0x35473f, dh = 0xd3d6d3, pf = 0x86796d, w = 0xe9e7e0; mhWand(h); h.wand([[-0.6, 0xa39c92, MT.CONCRETE], [6.5, w], [y, 0x3b3a38]], [0, 2]); h.wand([[4.6, 0x9d968c, MT.CONCRETE], [y, k, MT.BOARD]], [1, 3]);
    anFl(h, dh, { o: 0.85, hh: 1.25, br: k }); anQ(h, -19, 19, 4, y + 0.2, -20.9, -16.4, k, MT.BOARD); anP(h, -19, 19, -20.9, -16.9, y + 0.21, dh); anQ(h, -19, 19, y + 0.2, y + 0.42, -17.1, -16.85, 0xb9bcb9);
    for (const x of [15, 0.4, -14]) { const n = 7, r = 1.65, P = beN(n + 1, 0, Math.PI).map((a) => [x + Math.cos(a) * r, y + 0.25 + Math.sin(a) * 1.15]); for (const [m, a, b, c, d] of [[MT.PLAIN, -10, 14.7, 0xeff1ef, 0]]) { B.mt(m); for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const z0 = lerp(a, b, j / 6) + 0.06, z1 = lerp(a, b, (j + 1) / 6) - 0.06; h.fl(B, [h.w3(P[i][0], P[i][1] + d, z1), h.w3(P[i][0], P[i][1] + d, z0), h.w3(P[i + 1][0], P[i + 1][1] + d, z0), h.w3(P[i + 1][0], P[i + 1][1] + d, z1)], c); } } anQ(h, x - r - 0.1, x + r + 0.1, y + 0.2, y + 0.5, -10.15, 14.85, 0xc9ccc9); B.mt(MT.PLAIN); h.fl(B, P.map(([a, b]) => h.w3(a, b, 14.65)), 0xdfe2e0); h.fl(B, P.slice().reverse().map(([a, b]) => h.w3(a, b, -9.95)), 0xdfe2e0); }
    const feld = (x0, x1, z0, z1, n, m) => { const Y = y + 0.42; anQ(h, x0, x1, y + 0.2, Y, z0, z1, 0xb9bec0); B.mt(MT.PLAIN); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = lerp(x0, x1, i / n) + 0.06, b = lerp(x0, x1, (i + 1) / n) - 0.06, c = lerp(z0, z1, j / m) + (j % 2 ? 0.03 : 0.12), d = lerp(z0, z1, (j + 1) / m) - (j % 2 ? 0.12 : 0.03); h.fl(B, [h.w3(a, Y + 0.04, d), h.w3(b, Y + 0.04, d), h.w3(b, Y + 0.04, c), h.w3(a, Y + 0.04, c)], (i + j) % 3 ? 0x26303c : 0x2d3845); } B.mt(MT.PLAIN); };
    feld(3, 11.2, -13.2, 11.8, 5, 22); feld(-11.8, -3.4, -13.2, 11.8, 5, 22); feld(17, 18.6, -11, -3.4, 1, 4); feld(-18.4, -16.8, -13.3, 12, 1, 10);
    // Pfeiler und Fugen; Schriftzug an der Nordostseite
    for (const [s, n] of [[2, 5], [0, 7]]) { const b = h.hb(s); for (const u of beN(n + 1, -b + 0.35, b - 0.35)) { B.mt(MT.CONCRETE); h.ka(B, s, u, -3, 0.7, 9.5, 0, 0.45, pf); } B.mt(MT.PLAIN); for (const q of [1.7, 4.1]) h.wf(B, s, [[-b, q], [b, q], [b, q + 0.06], [-b, q + 0.06]], 0.02, 0xc4c0b6); }
    h.text(2, -5.6, 3, 'SPORTHALLE', 1.5, 0x26282a); h.to(2, -14.6, 1.8, 2.3, 0x3a3634, { m: MT.PLAIN }); h.to(0, 19.8, 2, 2.3, 0x3a3634, { m: MT.PLAIN });
    // flacher Trakt mit Fensterband und weißen Feldern zwischen den Pfeilern
    const T = [[33.9, -26.7], [-20.7, -24.7], [-20.1, -17], [23.2, -17], [23.2, -5.3], [24.5, -5.3], [32.1, -12.1]]; anVk(h, T, -3, 4.3, 0x9d968c, { m: MT.CONCRETE, dach: dh, u: 0.5, t: 0.75, br: k });
    { const t = beWand(h, T[0], T[1], 4.3), n = 12, b = t.x * 2 / n; for (let i = 0; i < n; i++) { const u = -t.x + (i + 0.5) * b; if (i === 7) { B.mt(MT.PLAIN); t.wf(B, 0, [[u - 1.6, 0.8], [u + 1.6, 0.8], [u + 1.6, 4], [u - 1.6, 4]], 0.06, 0x3a4a44, 0); anB(t, 0, u - 1.5, u + 1.5, 1.4, 2.4, 3, { f: 0x3a4a44, at: 0.03, r: 2 }); continue; } B.mt(MT.PLASTER); t.wf(B, 0, [[u - b / 2 + 0.3, 1], [u + b / 2 - 0.3, 1], [u + b / 2 - 0.3, 4], [u - b / 2 + 0.3, 4]], 0.04, w, 0); B.mt(MT.PLAIN); anB(t, 0, u - b / 2 + 0.4, u + b / 2 - 0.4, 2.8, 1.1, 3, { f: 0x3a3f40, at: 0.02 }); } B.mt(MT.CONCRETE); for (let i = 0; i <= n; i++) t.ka(B, 0, clamp(-t.x + i * b, -t.x + 0.3, t.x - 0.3), -2, 0.5, 6.2, 0, 0.3, pf, 0); B.mt(MT.PLAIN); }
    { const t = beWand(h, T[6], T[0], 4.3); B.mt(MT.PLASTER); t.wf(B, 0, [[-t.x + 0.5, 0.4], [t.x - 0.5, 0.4], [t.x - 0.5, 4], [-t.x + 0.5, 4]], 0.04, w, 0); B.mt(MT.PLAIN); anB(t, 0, -5, 3, 2.4, 1.2, 4, { f: 0x3a3f40, at: 0.02 }); }
    anQ(h, -7.2, -0.8, -3, 4.6, -30.2, -25.2, w, MT.PLASTER); anQ(h, -7.6, -0.4, 4.4, 4.95, -30.6, -25.4, k); anP(h, -7.4, -0.6, -30.4, -25.4, 4.97, dh); { const t = h.teil(-4, -27.7, 6.4, 5, 9, 9); anB(t, 1, -2.6, 2.6, 1.6, 2.5, 4, { f: 0x3a4a44, r: 2 }); }
    for (const [x, z] of [[27.4, -21.6], [28.2, -20], [24.6, -20.6]]) anQ(h, x - 0.45, x + 0.45, 5, 5.35, z - 0.45, z + 0.45, 0xb9bcba);
    return h.fertig();
  },
  klub_f() { // Sportheim: flaches Satteldach, im Norden beidseits Solar, tiefer gezogen zum Platz, Glasdach vor dem Südgiebel (x entlang des Firsts nach Norden, +z = Platz)
    const h = an('klub_f', 1.5), B = h.B, w = 0xf3f1ea, br = 0x6d4a34, g = h.teil(0, -2.25, 28.5, 13, [3.05, 3.8], 5.3, 1), dk = 0x867b74; g.rc = dk; g.wand([[99, w]], [0, 1, 2, 3]); g.dach(MT.DACH, { o: 0.4, g: 0.35, br: 0x7a5a44 });
    const n = anPult(h.teil(8.1, 6.5, 12.4, 4.5, 1, 1), 3.75, 3.05); n.wand([[99, w]], [0, 2, 3]); anPu(n, dk, { o: 0.35, g: 0.35, br: 0x7a5a44 }); const s = mhWand(h.teil(-7.9, 6.4, 12.6, 4.3, 3.2, 3.2)); s.wand([[99, w]], [0, 2, 3]); anFl(s, 0x6f6964, { o: 0.15, br: 0x5c4a3e, hh: 0.3 });
    // Solarfelder: Westdach und Ostdach samt Verlängerung
    const tafel = (q, i, t0, t1) => anD(g, q, -2.6 + i * 1.38, -1.3 + i * 1.38, t0, t1, i % 5 === 3 ? 0x5a7ea8 : 0x4f729c, MT.GLAS, B, 0.3); for (const q of [-1, 1]) { anD(g, q, -2.7, 14.1, 0.02, 0.96, 0xd6dcdf, MT.PLAIN, B, 0.27); const r = q < 0 ? 4 : 3; for (let i = 0; i < 12; i++) for (let k = 0; k < r; k++) tafel(q, i, 0.03 + k * 0.93 / r, 0.03 + (k + 0.93) * 0.93 / r); }
    { const P = (x, z, d) => n.w3(x, 3.75 - (z + 2.25) * 0.7 / 4.5 + 0.33 + d, z); B.mt(MT.PLAIN); h.fl(B, [P(-6, 2.4, 0), P(6.1, 2.4, 0), P(6.1, -2, 0), P(-6, -2, 0)], 0xd6dcdf); B.mt(MT.GLAS); for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) { const a = -5.95 + i * 1.34, z = -1.95 + k * 1.44; h.fl(B, [P(a, z + 1.34, 0.03), P(a + 1.26, z + 1.34, 0.03), P(a + 1.26, z, 0.03), P(a, z, 0.03)], i < 2 && k ? 0x8fa3ae : 0x4f729c); } B.mt(MT.PLAIN); } anD(g, 1, -9.4, -6.6, 0.3, 0.75, 0x3f66ad, MT.GLAS);
    for (const x of [-11.6, -5.4]) g.kamin(x, 0.6, 0.6, 0.7, 0x6f6a66);
    const fe = { k: null, f: br, si: 0 }; beF(g, 1, [-12.4, -9.8, -7.2], 1.1, 1.5, 1.2, fe); beF(g, 1, [-3.4, -0.6, 2.2], 1.6, 0.9, 0.7, { ...fe, n: 1, r: 1 }); beF(g, 1, [8.6, 11.2], 1.1, 1.4, 1.2, fe); g.to(1, 5.4, 1.2, 2.2, br, { gl: 1 }); beF(g, 2, [-3.4, 0.6], 1.1, 1.3, 1.2, fe); g.to(2, 3.8, 1, 2.1, br, {}); beF(g, 3, [-4.4], 1.1, 1.4, 1.2, fe); g.fe(3, [0.4], 0.1, 2.6, 2.2, { f: br, si: 0, n: 3, r: 1 });
    beF(n, 0, [-4.6, -2.2, 2.6, 5], 1, 1.7, 1.3, { ...fe, r: 2 }); n.to(0, 0.3, 1.8, 2.15, br, { gl: 1, t: 1 }); n.wf(B, 0, [[-6, 0], [6, 0], [6, 0.5], [-6, 0.5]], 0.03, 0xa39c90); beF(s, 0, [-5, -2.8, -0.6], 1, 1.4, 1.2, fe); for (const u of [2.4, 4.6]) s.to(0, u, 1, 2.1, br, {});
    // Glasdach mit weißen Sparren im Süden, flacher Schuppen im Norden, Bänke vor der Gaststube
    for (let i = 0; i <= 8; i++) anQ(h, -18, -14.4, 2.75, 2.9, -5.3 + i * 1.1, -5.2 + i * 1.1, 0xf4f4f1); B.mt(MT.GLAS); h.fl(B, [h.w3(-18.1, 2.92, 3.6), h.w3(-14.4, 2.98, 3.6), h.w3(-14.4, 2.98, -5.3), h.w3(-18.1, 2.92, -5.3)], 0xdfe6e8); B.mt(MT.PLAIN); for (const z of [-5.2, -0.8, 3.5]) anQ(h, -18, -17.9, -0.5, 2.8, z, z + 0.1, 0xf4f4f1); anTisch(h, -16.2, 0.05, -2.6, 0x9a7044); anTisch(h, -16.2, 0.05, 1.4, 0x9a7044);
    const a = mhWand(h.teil(20.6, -4.7, 3.6, 6, 2.5, 2.5)); a.wand([[99, 0xe4e0d6]]); anFl(a, 0xa39c94, { o: 0.25, br: 0x6b5a4c, hh: 0.3 }); a.to(3, 0.6, 1.8, 2, br, {}); return h.fertig();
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
    anPl(a, -14, 14, -7.7, 7.7, y, AN.rot); for (const q of [-1, 1]) { anP(a, -13, 13, q * 6.9 - 0.06, q * 6.9 + 0.06, y + 0.04, 0xf2f0ea); anP(a, q * 13 - 0.06, q * 13 + 0.06, -6.9, 6.9, y + 0.04, 0xf2f0ea); anQ(a, q * 13.3 - 0.05, q * 13.3 + 0.05, y, y + 2.1, -1.6, -1.5, 0xf4f4f4); anQ(a, q * 13.3 - 0.05, q * 13.3 + 0.05, y, y + 2.1, 1.5, 1.6, 0xf4f4f4); anQ(a, q * 13.3 - 0.05, q * 13.3 + 0.05, y + 2, y + 2.1, -1.6, 1.6, 0xf4f4f4); } anP(a, -0.05, 0.05, -6.9, 6.9, y + 0.04, 0xd9a05a);
    // Wurfkreise (außen weiß, Neunmeter gestrichelt), Mittelkreis und Basketballkörbe über den Toren
    const bo = (cx, R, w0, w1, n, c, d = 0) => { a.B.mt(MT.PLATZ); for (let i = 0; i < n; i++) { if (d && i % 2) continue; const P = (w, r) => a.w3(cx + Math.cos(w) * r, y + 0.045, Math.sin(w) * r), u = lerp(w0, w1, i / n), v = lerp(w0, w1, (i + 1) / n); h.fl(h.R.mt(MT.PLATZ), [P(u, R - 0.05), P(v, R - 0.05), P(v, R + 0.05), P(u, R + 0.05)], c); h.fl(h.R, [P(u, R + 0.05), P(v, R + 0.05), P(v, R - 0.05), P(u, R - 0.05)], c); } h.R.mt(MT.PLAIN); };
    bo(0, 1.8, 0, 6.2832, 20, 0xd9a05a); for (const q of [-1, 1]) { const k = q < 0 ? 0 : Math.PI; bo(q * 13, 5.6, k - 1.5, k + 1.5, 16, 0xf2f0ea); bo(q * 13, 8, k - 1.02, k + 1.02, 17, 0xf2f0ea, 1); bo(q * 8.6, 1.8, 0, 6.2832, 16, 0xd9a05a); anQ(a, q * 14.1 - 0.07, q * 14.1 + 0.07, y, y + 2.9, -0.07, 0.07, 0x6f8f88, MT.METAL); anQ(a, q * 13.6 - 0.5, q * 13.6 + 0.5, y + 2.8, y + 2.92, -0.05, 0.05, 0x6f8f88, MT.METAL); anQ(a, q * 13.1 - 0.03, q * 13.1 + 0.03, y + 2.6, y + 3.65, -0.9, 0.9, 0xf4f5f3); anQ(a, q * 12.8 - 0.23, q * 12.8 + 0.23, y + 2.85, y + 2.88, -0.23, 0.23, 0xd0502c); }
    anPl(s, -17, 17, -7.5, 7.5, y, AN.sand); for (const q of [-1, 1]) anQ(s, -0.06, 0.06, y, y + 2.4, q * 5, q * 5 + 0.12, 0x6b5a4a); anQ(s, -0.03, 0.03, y + 1.5, y + 2.4, -5, 5, 0x4a4c4e);
    g.rc = 0x9a4a44; g.wand([[0.3, 0xb9b4aa], [99, 0x7a5238, MT.LOG]]); g.dach(MT.DACH, { o: 0.9, g: 0.5, br: 0x8a3a38 }); for (const s of [0, 1]) { const q = s ? 1 : -1; g.wf(g.B, s, [[Math.min(q * 7.6, q * 12.4), 0], [Math.max(q * 7.6, q * 12.4), 0], [Math.max(q * 7.6, q * 12.4), 2.6], [Math.min(q * 7.6, q * 12.4), 2.6]], 0.04, 0xc3c8cb); anTor(g, s, [q * 8.9, q * 11.3], 2, 2, 0xa8323a); g.wf(g.B, s, [[-2.4, 0], [0.4, 0], [0.4, 2.6], [-2.4, 2.6]], 0.05, 0xeeefec); for (const u of [-3.1, 1.1]) g.to(s, u, 1, 2.05, 0xa8323a, { m: MT.PLAIN }); anB(g, s, -11.6, -4.4, 1.7, 0.7, 4, { f: 0x5a4030 }); } return h.fertig();
  },
  lauf_f() { const h = an('lauf_f', 3), y = 0.2; anPl(h, -h.x, h.x, -h.z, h.z, y, AN.rot); for (let i = 0; i <= 5; i++) { const z = -3 + i * 1.2; anP(h, -h.x + 3, h.x - 3, z - 0.05, z + 0.05, y + 0.04, 0xf2f0ea); } for (const x of [-50, 50]) anP(h, x - 0.1, x + 0.1, -3, 3, y + 0.05, 0xf2f0ea); return h.fertig(); },
  // ---------- an der Donaubrücke ----------
  // Festhalle: flaches Satteldach aus braunem Wellblech, verglaster Giebel zur Donau, dunkler Schornsteinturm
  fest_f() { // alte Festhalle an der Donaubrücke (+x = Donaugiebel, −z = Festplatz)
    const h = an('fest_f'), B = h.B, w = 0xf2f3f0, ro = 0x6a2a26, gr = 0x9b968c; h.rc = 0x5f4b45; h.wand([[99, w]]); h.dach(MT.TRAPEZ, { o: 0.32, g: 0.3, br: 0xe9ebe9 });
    // Lüfterziegel in Reihen
    for (const q of [-1, 1]) for (const t of [0.12, 0.55, 0.9]) for (let i = 0; i < 6; i++) anD(h, q, -11.4 + i * 4.4, -10.9 + i * 4.4, t, t + 0.03, 0x33231f, MT.PLAIN, B, 0.3);
    // Donaugiebel: weißer Rahmen mit fünf verglasten Feldern, oben graubraune Blenden
    B.mt(MT.PLASTER); h.ka(B, 2, -2.35, 4.95, 15.5, 0.35, 0, 0.3, 0xffffff); for (const u of [-9.95, -7.85, -4.55, -1.3, 1.95, 5.25]) h.ka(B, 2, u, -1.5, 0.34, 6.5, 0, 0.3, 0xffffff); h.ka(B, 2, -2.35, -0.05, 15.5, 0.3, 0, 0.22, 0xe4e4df); B.mt(MT.PLAIN);
    [[-9.78, -8.02], [-7.68, -4.72], [-4.38, -1.47], [-1.13, 1.78], [2.12, 5.08]].forEach(([a, b], i) => { h.wf(B, 2, [[a, 3.6], [b, 3.6], [b, 4.95], [a, 4.95]], 0.05, gr); for (const e of [0.33, 0.66]) h.wf(B, 2, [[lerp(a, b, e) - 0.02, 3.6], [lerp(a, b, e) + 0.02, 3.6], [lerp(a, b, e) + 0.02, 4.95], [lerp(a, b, e) - 0.02, 4.95]], 0.06, 0x857f75);
      h.wf(B, 2, [[a, 0.25], [b, 0.25], [b, 3.6], [a, 3.6]], 0.05, 0xb9bcb8); h.W.mt(MT.PLAIN); const U = [a, a + (b - a) * 0.3, a + (b - a) * 0.72, b]; for (let j = 0; j < 3; j++) for (const [c, d] of [[0.3, 1.25], [1.38, 3.52]]) { const x0 = U[j] + 0.06, x1 = U[j + 1] - 0.06; if ((i === 2 || i === 3) && j < 3) { B.mt(MT.PLAIN); for (let q = 0; q < 4; q++) h.wf(B, 2, [[lerp(x0, x1, q / 4) + 0.02, c], [lerp(x0, x1, (q + 1) / 4) - 0.02, c], [lerp(x0, x1, (q + 1) / 4) - 0.02, d], [lerp(x0, x1, q / 4) + 0.02, d]], 0.08, q % 2 ? 0xd7ddd6 : 0xc6cec8); } else h.wf(h.W, 2, [[x0, c], [x1, c], [x1, d], [x0, d]], 0.08, PAL.win); } });
    for (const [u, q] of [[-0.5, 8.7], [0, 8.8], [0.5, 8.7], [-0.6, 8.2], [0.6, 8.2]]) h.wf(B, 2, [[u - 0.08, q], [u + 0.08, q], [u + 0.08, q + 0.14], [u - 0.08, q + 0.14]], 0.03, 0x55504a); for (const q of [-1, 1]) h.ka(B, 2, q * 10.15, 0, 0.14, 5.9, 0, 0.14, 0xb9bcba);
    // Festplatzseite: dunkelrot gerahmte Verglasung mit Windfang
    anB(h, 1, -9.6, 9.6, 3.4, 2.1, 12, { f: ro }); anB(h, 1, -9.6, -2.2, 0.15, 3.1, 5, { f: ro, r: 2 }); anB(h, 1, 2.2, 9.6, 0.15, 3.1, 5, { f: ro, r: 2 });
    { const t = mhWand(h.teil(0.4, -11.4, 4.4, 2.2, 5.3, 5.3)); t.wand([[5.3, ro]], [1, 2, 3]); anFl(t, 0x6f6a66, { o: 0.1, hh: 0.3, br: ro }); anB(t, 1, -2.05, 2.05, 0.1, 5, 3, { f: ro, r: 4 }); for (const s of [2, 3]) anB(t, s, -1, 1, 0.1, 5, 1, { f: ro, r: 4 }); }
    // Westgiebel zur Altstadt: weiß, nur eine kleine Lüftungsöffnung unter dem First
    h.ka(B, 3, 0, 7.2, 1, 1.4, 0, 0.08, 0xcfd2cf); for (let i = 0; i < 4; i++) h.wf(B, 3, [[-0.4, 7.3 + i * 0.32], [0.4, 7.3 + i * 0.32], [0.4, 7.52 + i * 0.32], [-0.4, 7.52 + i * 0.32]], 0.1, 0x6d7274); h.to(3, -6.6, 1.1, 2.1, 0x8a8f90, { m: MT.PLAIN });
    // flacher Anbau im Süden und Schlauchturm
    const a = mhWand(h.teil(1.75, 13.9, 22.5, 7, 3, 3)); a.wand([[99, w]], [0, 2, 3]); anFl(a, 0xa9a397, { br: 0xe4e2dc, o: 0.3, hh: 0.4 }); anB(a, 0, -9.5, 3.5, 1, 1.4, 7, { f: 0xe9ebe9 }); a.to(0, 6.5, 1.2, 2.2, 0x6b4a34); anB(a, 2, -2.4, 2.4, 1, 1.4, 3, { f: 0xe9ebe9 });
    { const p = h.P(6286.1, 5819.1), t = mhWand(h.teil(p[0], p[1], 2.7, 2.7, 13.8, 13.8)); t.wand([[13.8, 0x4a4e54, MT.BOARD]]); anFl(t, 0xf1f2f0, { o: 0.25, hh: 0.3, br: 0xf4f5f3 }); }
    return h.fertig();
  },
  schuppen_f() { const h = an('schuppen_f'); h.rc = 0x8b9197; h.wand([[99, 0xd9d4c4]]); h.B.mt(MT.BOARD); for (const s of [2, 3]) h.wf(h.B, s, [[-4.6, 4.6], [4.6, 4.6], [0, 6.4]], 0.04, 0xa98456); h.dach(MT.TRAPEZ, { o: 0.6, br: 0x7a7e82 }); anTor(h, 1, [-7.5, -2.5, 2.5, 7.5], 4, 3.6, 0x9aa09a); anB(h, 0, -9, 9, 2.6, 1, 9); return h.fertig(); },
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
    for (const t of [a, b, c]) { t.wand([[1, 0xb5b0a5], [99, w]]); t.dach(MT.TRAPEZ, { o: 0.4, g: 0.4, br: 0xd4d2ca }); } for (const q of [-1, 1]) { for (const x of [-13, -8, -3, 2, 7, 12]) anD(a, q, x - 1.2, x + 1.2, 0.35, 0.62, 0xe6e9ea, MT.PLAIN); for (const x of [-7.2, 0, 7.2]) anD(c, q, x - 3.4, x + 3.4, 0.1, 0.92, AN.solar, MT.GLAS); for (const x of [-6, 0, 6]) anD(b, q, x - 0.7, x + 0.7, 0.4, 0.6, 0xe6e9ea, MT.PLAIN); }
    anB(a, 1, -18, 18, 2.4, 1.4, 14); anB(a, 0, -18, -2, 2.4, 1.4, 7); anTor(a, 2, [-4.4, 0, 4.4], 3.8, 4, 0xb03a30); anTor(b, 2, [-4.5, 0, 4.5], 3.8, 4, 0xb03a30); anTor(c, 1, [-7.5, -2.5, 2.5, 7.5], 4, 3.6, 0x9aa09a); anB(b, 0, -9, 9, 1, 1.4, 8); for (const t of [a, b, c]) anRi(t, t === a ? 5 : 3, 0.4); anLu(a, [-15.5, 15.5]); anLu(b, [-3, 3]); h.B.mt(MT.PLAIN); a.to(1, 19, 1, 2.1, 0x6b7074, { m: MT.PLAIN }); b.to(0, 10.1, 1, 2.1, 0x6b7074, { m: MT.PLAIN }); return h.fertig();
  },
  // ---------- Sägewerk ----------
  // lange offene Halle, braunes Blech in zwei Tönen, davor Rundholzpolter
  saege_f() {
    const h = an('saege_f'), X = h.x, hz = 0x6d523f, B = h.B; h.rc = 0x8a6d64; h.wand([[0.5, AN.beton], [99, hz, MT.BOARD]], [1, 2, 3]); h.dach(MT.TRAPEZ, { o: 1.4, g: 0.6, br: 0x54413a }); anD(h, 1, -26, X + 0.5, -0.12, 0.985, 0x54433b, MT.PLATZ, h.R);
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
    const h = an('saegeb_f'), hz = 0x6d523f, a = h.T(6741, 4685, 1.0, 24, 14, 5, 6.8), b = h.T(6750, 4701, 1.24, 19, 16, 7.2, 7.2), c = h.T(6737, 4707, -0.55, 21, 10, 6.4, 6.4); a.rc = 0x96644e; a.wand([[99, hz, MT.BOARD]]); a.dach(MT.TRAPEZ, { o: 0.8, br: 0x54413a }); anTor(a, 1, [-7, 0, 7], 4.5, 3.6, 0x3a2e28); for (const x of [-8, 0, 8]) anD(a, 1, x - 1, x + 1, 0.35, 0.65, 0xc9c6b4, MT.PLAIN);
    anFl(b, 0x8f6a55, { o: 0.4, hh: 0.7, br: 0x5a463c }); for (const q of [-7.6, 7.6]) anSt(b, 5, -9, 9, q, -3, 6.8, 0x55605a, 0.35); anQ(b, -9.2, 0, 0, 4, -7.4, -7.1, 0x9a3a30, MT.METAL); anQ(b, 1, 7, 0, 2.4, -4, 3, 0xc79a62, MT.LOG); anQ(b, -8, -2, 0, 2, -2, 4, 0xd0a870, MT.LOG);
    anFl(c, 0xa2473c, { o: 0.3, hh: 0.6, br: 0x7a3a34 }); for (const q of [-4.6, 4.6]) anSt(c, 5, -10, 10, q, -3, 6, 0x55605a, 0.35); return h.fertig();
  },
  saegec_f() { const h = an('saegec_f'); anFl(h, 0x8f7058, { o: 0.4, hh: 0.8, br: 0x5a463c }); for (const q of [-7.5, 0, 7.5]) anSt(h, 5, -10.4, 10.4, q, -3, 6.6, 0x55605a, 0.35); anQ(h, -10.6, 10.6, 0, 6.4, -7.8, -7.5, 0x77604e, MT.BOARD); for (const [x, z, k] of [[-7, -3, 2.6], [-1, -3, 3.2], [6, -3, 2.2], [-5, 4, 2.4]]) anQ(h, x - 2.4, x + 2.4, 0, k, z - 1.8, z + 1.8, 0xd0a870, MT.LOG); return h.fertig(); },
  // ---------- Kraftwerk an der Bära ----------
  // Turbinenhaus (1922): hohe Gitterfenster in braunem Sandstein, gelber Putz, Zwerchgiebel mit Schriftzug zur Straße (−z), rotes Walmdach
  kraft_f() {
    const h = an('kraft_f'), B = h.B, w = 0xf1e8bd, br = 0x80584a, so = 0xa27060, zg = 0xc0603a, a = h.teil(0, -4, 26.8, 15.6, 8.3, 14.4), b = h.teil(3, 7.6, 20, 7.8, 7, 11), sp = { f: 0x3d4246, k: br, kb: 0.28, si: 0 };
    for (const t of [h, a, b]) t.rc = zg; const st = [[1.3, so, MT.STONE], [99, w]];
    beWalm(b, 6.8, 10.2, -7, 7, st, { o: 0.5, br: 0x5b4236, m: MT.DACH }); beWalm(a, 8.3, 14.4, -5.6, 5.6, st, { o: 0.75, br: 0x5b4236, m: MT.DACH });
    for (const s of [0, 1, 2, 3]) { const l = a.hb(s) * 2; a.ka(B, s, 0, 1.25, l + 0.2, 0.18, 0, 0.12, br); a.ka(B, s, 0, 6.55, l + 0.2, 0.4, 0, 0.12, br); for (const q of [-1, 1]) a.ka(B, s, q * (l / 2 - 0.22), 1.4, 0.44, 5.4, 0, 0.1, br); }
    // Schauseite: je ein Doppelfenster außen, zwei einzelne, in der Mitte der Eingang mit Vordach
    for (const u of [-10.75, -9.25, -4.7, 4.7, 9.25, 10.75]) beF(a, 1, [u], 1.75, 1.12, 4.75, { ...sp, n: 4, r: 6 });
    beF(a, 1, [-0.95, 0, 0.95], 3.6, 0.8, 2.9, { ...sp, n: 2, r: 5, kb: 0.16 }); a.to(1, 0, 2.2, 2.4, 0x5a4638, { k: br, t: 1, gl: 1 }); a.ka(B, 1, 0, 2.95, 3.4, 0.35, 0, 1.3, 0x4a4442);
    a.text(1, -3.2, 7.08, 'DONAUKRAFTWERK', 0.56, 0x3a2a24); for (const u of [-6.6, 6.6]) a.fallrohr(1, u);
    { const g = a.teil(0, -a.z + 3.35, 6.5, 9.4, 8.6, 13, 0, true); g.tief = -8.4; g.rc = zg; g.wand([[99, w]], [2]); g.dach(MT.DACH, { o: 0.5, g: 0.35, br: 0x5b4236, ein: -1, rinne: 1 }); beF(g, 2, [0], 9.15, 3.1, 1.75, { b: 1, f: 0x3d4246, k: br, kb: 0.32, n: 6, r: 3, si: 0 }); }
    for (const [s, us] of [[3, [-5.6, -1.9, 1.9, 5.6]], [2, [-4.6, 0, 4.6]]]) beF(a, s, us, 1.75, s === 3 ? 1.9 : 1.7, 4.75, { ...sp, n: 5, r: 6 });
    beF(b, 0, [-6, -2, 2, 6], 1.7, 1.1, 1.5, { k: br }); beF(b, 0, [-6, -2, 2, 6], 4.4, 1.1, 1.3, { k: br }); b.to(3, 0, 1.6, 2.4, 0x5a4638, { k: br });
    anQ(h, -17.5, -13.4, -3, 0.6, -12, 4, AN.beton, MT.CONCRETE); for (const z of [-10.5, -6.5, -2.5, 1.5]) anQ(h, -17.2, -16.8, 0.6, 2.2, z - 0.15, z + 0.15, 0x4c5254); anQ(h, -17.3, -16.7, 2, 2.3, -10.7, 1.7, 0x5f6a66); return h.fertig();
  },
  // Bahnwärterhaus im Donautal: Bruchsteinsockel, cremefarbene Bretter, braun verschindelter Giebel; daneben der Schuppen mit roter Tür. +x = Tal
  waerter_f() {
    const h = an('waerter_f', 6), B = h.B, cr = 0xe9dcaa, sc = 0x6a4436, dk = 0x4a2f28, la = 0xf0ece0; h.rc = 0xa8948c;
    h.wand([[2.2, 0xb7a68a, MT.STONE], [4.75, cr, MT.BOARD], [99, sc, MT.SCHINDEL]]); h.dach(MT.ROOF_R, { o: 0.9, g: 1.0, br: dk });
    for (const s of [0, 1, 2, 3]) { const l = h.hb(s) * 2; h.ka(B, s, 0, 2.15, l + 0.16, 0.14, 0, 0.1, 0xd8c795); h.ka(B, s, 0, 4.7, l + 0.2, 0.16, 0, 0.14, dk); for (let i = 0; i < l / 0.8 - 1; i++) h.ka(B, s, -l / 2 + 0.6 + i * 0.8, 4.52, 0.16, 0.2, 0, 0.16, dk); }
    for (const s of [2, 3]) { h.fe(s, [0], 2.75, 1.05, 1.45, { f: dk, k: dk, kb: 0.12, s: la, si: dk }); h.fe(s, [0], 5.75, 1.15, 1.45, { f: dk, k: dk, kb: 0.12, s: la, si: dk }); h.ka(B, s, 0, 0.3, 0.8, 1.2, 0, 0.06, 0x7a5a48); // verzierter Giebel: Hängewerk unter dem Ortgang
      const at = h.x + 0.8; for (const q of [-1, 1]) { h.fl(B, [h.p(s, q * 1.35, 8.35, 0, at), h.p(s, q * 1.5, 8.2, 0, at), h.p(s, 0, 9.45, 0, at), h.p(s, 0, 9.65, 0, at)], dk); h.fl(B, [h.p(s, 0, 9.65, 0, at), h.p(s, 0, 9.45, 0, at), h.p(s, q * 1.5, 8.2, 0, at), h.p(s, q * 1.35, 8.35, 0, at)], dk); } h.ka(B, s, 0, 8.25, 2.7, 0.14, -0.05, 0.03, dk, at); h.ka(B, s, 0, 8.0, 0.14, 1.5, -0.05, 0.04, dk, at); h.ka(B, s, 0, 8.6, 0.5, 0.5, -0.02, 0.06, la, at); }
    h.fe(0, [-2, 1.6], 2.75, 0.95, 1.4, { f: dk, k: dk, kb: 0.12, s: la, si: dk }); h.fe(1, [1.8], 2.75, 0.95, 1.4, { f: dk, k: dk, kb: 0.12, si: dk }); h.to(1, -1.6, 0.95, 2.1, 0x5a3a2c, { y: 2.2, k: dk, gl: 1 }); h.kamin(-1.2, -0.7, 0.6, 1.1, 0x9aa0a2);
    { const g = h.teil(3.2, -6.3, 2.9, 2.5, 1.2, 2.5); g.rc = 0x9a8c84; g.tief = 6; g.wand([[99, 0xc9bfa8, MT.STONE]]); g.dach(MT.ROOF_R, { o: 0.35, g: 0.4, br: 0xb8493a }); g.to(2, 0, 0.95, 2.0, 0xc4483a, { y: -0.6, k: 0xd8cfbb }); }
    return h.fertig();
  },
  // Turm auf dem Gansnest: Rest des Pumpspeicherwerks, quadratisch aus grob behauenen Quadern, flaches Blechdach, Efeu am Fuß
  gans_f() {
    const h = an('gans_f', 4), B = h.B, c = 0xb4b2aa; h.rc = 0x8f979a; beWalm(h, 11.6, 13, -0.2, 0.2, [[10.1, c, MT.STONE], [99, 0x2b2622]], { o: 0.55, br: 0x5c5f5e, m: MT.DACH });
    for (const s of [0, 1, 2, 3]) { for (let i = 0; i < 6; i++) h.ka(B, s, -2.25 + i * 0.9, 9.0 + (i % 2) * 0.22, 0.9, 0.5, 0, 0.14, 0xc6c3ba); h.ka(B, s, 0, 10.0, 5.6, 0.16, 0, 0.14, 0xc6c3ba); B.mt(MT.STONE); for (const q of [-1, 1]) h.ka(B, s, q * 2.4, 10.1, 0.62, 1.25, 0, 0.1, c); B.mt(MT.PLAIN); h.ka(B, s, 0, 11.3, 5.6, 0.3, 0, 0.14, 0x4a4038); beF(h, s, [0], 8.0, 0.75, 1.05, { f: 0x3a3733, k: 0xcbc5b6, n: 1, r: 1 }); beEck(h, s, 0, 8.9, 0xbfbcb3, { h: 0.55 }); }
    B.mt(MT.LAUB); for (const [s, a, n, hh] of [[0, 0.1, 6, 6.6], [2, -2.6, 9, 7.2], [1, -2.6, 7, 5.4], [3, 0.4, 5, 3.6]]) for (let i = 0; i < n; i++) { const g = hh * (0.55 + 0.45 * Math.sin((i + 0.7) / n * Math.PI)) - hash01(i, s, 3) * 1.3; h.wf(B, s, [[a + i * 0.43 - 0.05, -2], [a + i * 0.43 + 0.5, -2], [a + i * 0.43 + 0.44, g * 0.8], [a + i * 0.43 + 0.24, g], [a + i * 0.43, g * 0.84]], 0.1 + (i % 2) * 0.05, 0x4a5f38); } B.mt(MT.PLAIN); h.to(0, -1.2, 0.95, 2, 0x4a3a2c, { k: 0xcbc5b6 });
    return h.fertig();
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
    const h = an('hame_f'), B = h.B; h.rc = 0x80524a; h.wand([[1, AN.beton], [99, 0xe2e0d6, MT.METAL]]); h.dach(MT.TRAPEZ, { o: 0.4, g: 0.4, br: 0x5f4a44 }); for (const s of [0, 1, 2, 3]) { const b = h.hb(s), n = Math.round(b / 2.6); B.mt(MT.METAL); for (let i = 0; i < n; i++) { const u = -b + (i + 0.5) * 2 * b / n; h.wf(B, s, [[u - 0.8, 1.2], [u + 0.8, 1.2], [u + 0.8, 14.4], [u - 0.8, 14.4]], 0.08, 0x6f8a76); } } B.mt(MT.PLAIN);
    for (const x of [-9, 0, 9]) { const p = h.teil(x, 0, 1, 1, 1, 1); anQ(p, -1.2, 1.2, 20, 22.6, -5, 5, 0x4e4644); } for (const [x, q] of [[-14, 1], [14, 1], [-14, -1], [14, -1]]) anD(h, q, x - 1, x + 1, 0.3, 0.45, 0xd9dcda, MT.PLAIN); anTor(h, 2, [-10, 4], 6, 6, 0x55625c); anTor(h, 0, [-12, 12], 6, 6, 0x55625c); return h.fertig();
  },
  // ---------- Fabriken ----------
  // Maschinenfabrik: vier Hallenschiffe mit Lichtkuppeln, weiße Montagehalle, Bürozeile im Südosten (+x)
  fabrik_f() {
    const h = an('fabrik_f', 5), w = 0xe9ebec; for (let i = 0; i < 3; i++) { const t = h.teil(-7, -29.5 + i * 19.6, 79, 19.6, 6.2, 8.4); t.rc = i === 1 ? 0x43484f : 0x4d535a; t.wand([[1, AN.beton], [99, w, MT.METAL]], i === 0 ? [1, 2, 3] : [2, 3]); t.dach(MT.TRAPEZ, { o: 0.05, g: 0.3, br: 0xd4d7d8 }); for (const q of [-1, 1]) for (let k = 0; k < 9; k++) anD(t, q, -36 + k * 8.4, -33.6 + k * 8.4, 0.4, 0.62, 0xdfe6ea, MT.PLAIN); if (!i) anB(t, 1, -36, 36, 2.4, 1.8, 24); }
    const a = h.teil(-20, 29.6, 53, 19.6, 9, 11.2), b = h.teil(20.5, 29.6, 28, 19.6, 6.2, 8); a.rc = 0xd8dcdf; b.rc = 0x7d8488; for (const t of [a, b]) { t.wand([[1, AN.beton], [99, w, MT.METAL]]); t.dach(MT.TRAPEZ, { o: 0.3, g: 0.3, br: 0xd4d7d8 }); } anD(a, 1, -18, 18, 0.45, 0.6, 0xf2f6f8, MT.PLAIN); anTor(a, 3, [-4, 5], 5, 5.6, 0xb9c0c4); anB(a, 0, -24, 24, 4.6, 1.8, 16); anTor(b, 0, [-7, 5], 5, 4.6, 0xb9c0c4);
    const c = mhWand(h.teil(40.5, 0, 12, 77, 7, 7)); c.wand([[1, AN.beton], [99, 0xf0f1f0]]); anFl(c, 0x6b655e, { br: 0xdfe2e2 }); for (const q of [1.2, 4.2]) anB(c, 2, -37, 37, q, 1.8, 32, { f: 0x7d868c }); for (const s of [0, 1]) for (const q of [1.2, 4.2]) anB(c, s, -5, 5, q, 1.8, 4, { f: 0x7d868c }); anRi(a, 6, 0.3, [0]); anRi(b, 3, 0.3, [0]); anRi(h.teil(-7, -29.5, 79, 19.6, 6.2, 8.4), 8, 0.05, [1]); anLu(a, [-20, -7, 7, 20]); for (let i = 0; i < 3; i++) anLu(h.teil(-7, -29.5 + i * 19.6, 79, 19.6, 6.2, 8.4), [-30, -10, 12, 31]); anLu(b, [-6, 7]);
    anKl(c, [[-2, -30], [2, -16, 3.4, 2], [-2.5, 2], [1.5, 17, 3.4, 2], [-1, 31]], 7.2); anB(c, 2, -2.4, 2.4, 0.05, 2.9, 3, { f: 0x4d5358, r: 2, at: 0.1 }); h.B.mt(MT.PLAIN); c.ka(h.B, 2, 0, 3, 6, 0.24, 0, 2.2, 0x5c666e); for (const q of [-2.8, 2.8]) c.ka(h.B, 2, q, -1, 0.14, 4, 1.9, 2.04, 0x5c666e); return h.fertig();
  },
  // Bürohaus mit gefalteten hellblauen Blechdächern und gläsernem Eingangsturm (Wand 0 = Straße)
  buero_f() {
    const h = an('buero_f'), w = 0xf3f4f1, rc = 0x9db0bf, gr = 0xa9cdb4, B = h.B;
    for (const [x, r] of [[-11.5, 0.16], [11.5, -0.16]]) { const t = beTeil(h, x, 1.5, r, 21, 25, 10.4, 12.6); t.rc = rc; mhWand(t); t.wand([[99, w]]); mhWalm(t, -10.5, 10.5, -12.5, 12.5, 10.4, 13, -0.4, 0.4, 0, { m: MT.TRAPEZ, o: 1, br: 0xc4ccd2 }); for (const s of [0, 1, x < 0 ? 3 : 2]) for (const y of [0.9, 4.1, 7.3]) { const b = t.hb(s) - 0.7, n = s < 2 ? 6 : 8; anB(t, s, -b, b, y, 2.1, n, { f: 0xf6f7f5, t: 0.28 }); B.mt(MT.PLAIN); for (const q of [y - 0.25, y + 2.15]) t.wf(B, s, [[-b, q], [b, q], [b, q + 0.14], [-b, q + 0.14]], 0.12, gr); } }
    const g = beTeil(h, 0, 13.4, Math.PI / 4, 9.4, 9.4, 13, 13); mhWand(g); g.rc = rc; g.wand([[99, w]]); for (const s of [0, 2]) { anB(g, s, -4.3, 4.3, 0.1, 2.9, 5, { f: 0xf6f7f5, r: 2 }); for (const y of [3.7, 6.9]) anB(g, s, -3.7, 3.7, y, 2.6, 5, { f: 0xf6f7f5, r: 2 }); anB(g, s, -4.4, 4.4, 10.1, 2.7, 5, { f: 0xf6f7f5, r: 2 }); } for (const s of [1, 3]) anB(g, s, -4.2, 4.2, 11, 1.8, 5, { f: 0xf6f7f5 }); mhWalm(g, -4.7, 4.7, -4.7, 4.7, 13, 14.6, -0.05, 0.05, 0, { m: MT.TRAPEZ, o: 1.3, br: 0xc4ccd2 }); { const p = g.w3(0, 0, 0); B.cone(1.3, 1, 4, p[0], 14.6, p[2], 0xe2eaee, Math.PI / 4); }
    const f = mhWand(h.teil(-1, -17.5, 38, 17, 4, 4)); f.wand([[99, w]], [1, 2, 3]); anFl(f, 0x8f9496, { br: 0xdfe2e2 }); for (let k = 0; k < 7; k++) anS(f, -17, 17, -7.6 + k * 2.2, -6.2 + k * 2.2, 4.3, 0.4); anB(f, 1, -17, 17, 1.4, 1.4, 14); for (const [i, c] of [[-1, 0x8cc05a], [0, 0x3b3f44], [1, 0xf2f3f1]].entries()) { const x = 9 + i * 2, p = h.w3(x, 0, 21); B.cyl(0.05, 0.06, 7, 5, p[0], 0, p[2], 0xd8dcdc); anQ(h, x + 0.06, x + 1.2, 3.4, 6.9, 20.98, 21.02, c[1]); } for (const q of [0, 2]) { B.mt(MT.PLAIN); g.ka(B, q, 0, 3.12, 6.4, 0.22, 0, 1.9, 0xc4ccd2); } anKl(f, [[-15, -6.5], [15.5, 6]], 4.2); return h.fertig();
  },
  // Schreinerei: flache Halle unter dunklem Blechdach mit sieben Reihen aufgeständerter Module, verglaste Ecke zur Straße (x entlang des Firsts nach Süden, −z = Straße)
  schrein_f() {
    const h = an('schrein_f', 1.2), B = h.B, w = 0xb4b9bc, y = (z) => 6.6 - Math.abs(z) * 2.45 / 11.4 + 0.28; h.rc = 0x4d575f; h.wand([[0.3, 0x9d9a94, MT.CONCRETE], [99, w, MT.BOARD]]); h.dach(MT.DACH, { o: 0.7, g: 0.9, br: 0x8f989d });
    for (let i = 0; i < 7; i++) for (const q of [-1, 1]) { const x = -11.6 + i * 3.75, a = 1, b = (i === 3 && q > 0) || (i === 4 && q < 0) ? 5.4 : 10.8, P = [[x + 0.55, 0.12], [x - 0.6, 0.72]], F = [h.w3(P[0][0], y(b) + P[0][1], q * b), h.w3(P[0][0], y(a) + P[0][1], q * a), h.w3(P[1][0], y(a) + P[1][1], q * a), h.w3(P[1][0], y(b) + P[1][1], q * b)]; const U = F.map(([a, b, c]) => [a, b - 0.05, c]); B.mt(MT.LACK); h.fl(B, q > 0 ? F : F.slice().reverse(), 0x2b303c); B.mt(MT.PLAIN); h.fl(B, q > 0 ? U.reverse() : U, 0x9aa1a5); for (let k = 0; k <= 4; k++) { const z = q * lerp(a, b, k / 4); anQ(h, x - 0.6, x - 0.54, y(z) - 0.3, y(z) + 0.7, z - 0.03, z + 0.03, 0xb6bcbf); } }
    h.kamin(2.2, 0.3, 0.6, 0.8, 0xc2c7c9); anB(h, 3, -10.9, -4.6, 0.3, 3.1, 4, { f: 0x9aa1a5 }); anB(h, 1, 9.4, 12.8, 0.3, 3, 2, { f: 0x9aa1a5 }); anTor(h, 3, [4.2], 3.6, 3.6, 0xa7adb1); anB(h, 3, 2.6, 5.8, 2.1, 0.7, 4, { f: 0x8d959a, t: 0.1 }); h.to(3, 7.6, 1, 2.1, 0xa7adb1, { m: MT.PLAIN }); h.wf(B, 3, [[-1.6, 3.5], [0.3, 3.5], [0.3, 4.9], [-1.6, 4.9]], 0.09, 0x2456a8); h.wf(B, 3, [[-0.2, 2.9], [1.2, 2.9], [1.2, 3.9], [-0.2, 3.9]], 0.12, 0xf0b62c); anB(h, 1, -10, 6, 1.4, 1.1, 8, { f: 0x8d959a }); anB(h, 0, -9, 9, 1.4, 1.1, 8, { f: 0x8d959a });
    const e = anPult(h.teil(18.3, 4, 10.7, 11, 1, 1), 4.6, 3.4); e.wand([[99, 0xaeb4b8, MT.BOARD]]); anPu(e, 0x5f7a90, { o: 0.3, g: 0.3, br: 0x8f989d }); anTor(e, 2, [0], 4, 3, 0xa7adb1); return h.fertig();
  },
  // Haus am Waldrand im Bangelt: vorn ein Giebelhaus über der Garage, dahinter quer am Hang der lange Wohntrakt mit Terrasse (−z = Tal, 0 = Garagenhof)
  bang_f() {
    const h = an('bang_f', 3), B = h.B, w = 0xf4f4f1, gr = 0x84888d, dk = 0x54565a, f = { f: 0xf2f2ef, si: 0, r: 1 }, so = (y) => [[y, gr], [99, w]];
    const m = h.teil(-3.7, 4.6, 18.6, 9.4, [6.4, 6.4], 7.6); m.tief = 1; m.rc = dk; m.wand(so(3.4)); m.dach(MT.DACH, { o: 0.5, g: 0.45, br: 0xe6e6e2 }); m.kamin(1.6, 0.4, 0.4, 0.6, 0x5d6064); m.fe(1, [1, -1.8], 4.6, 1, 1, f); m.fe(1, [4.9], 3.75, 1.7, 2.1, f); m.fe(1, [7.4], 3.75, 1.7, 2.1, f); m.fe(3, [-1.6, 1.8], 4, 1.3, 1.8, f); m.fe(0, [-5, 0, 5], 5, 1.1, 0.8, f);
    const v = h.T(7021.5, 5034.5, 1.03, 11.6, 8.3, 5.1, 6.1); v.rc = dk; v.tief = 1.5; v.wand(so(2.5)); v.dach(MT.DACH, { o: 0.55, g: 0.7, br: 0xe6e6e2 }); anQ(v, -1.6, -0.6, 5.9, 6.7, -1.2, -0.2, 0xaab0b3, MT.METAL); beF(v, 3, [-1.8, 1.7], 3.3, 1.5, 1.05, { k: null, f: 0xc6cbce, n: 2, r: 1, si: 0 }); for (const u of [-1.8, 1.7]) v.wf(B, 3, [[u - 0.7, 3.35], [u + 0.7, 3.35], [u + 0.7, 4.3], [u - 0.7, 4.3]], 0.13, 0xb9bfc3); anTor(v, 3, [1.5], 2.6, 2.1, 0x9c2230); v.fe(3, [-2.2], 1.3, 0.8, 0.6, f); v.fe(0, [-3.4, 0], 3.3, 1.2, 1.1, f); v.fe(0, [-3.2], 1, 1, 0.7, f);
    anQ(v, -6.8, -6.2, 0.4, 0.5, 4.3, 6, 0xb5202c, MT.BOARD); anQ(v, -6.3, -6.2, 0.5, 0.95, 4.3, 6, 0xb5202c, MT.BOARD);
    // Stahltreppe zur Haustür zwischen den Trakten, offener Doppelstellplatz unter weißem Blech
    for (let i = 0; i < 12; i++) anQ(v, -1.2 + i * 0.32, -0.85 + i * 0.32, 0.5 + i * 0.27, 0.56 + i * 0.27, 4.5, 5.9, 0x9ba6a8); for (const z of [4.5, 5.9]) B.tube([v.w3(-1.2, 1.5, z), v.w3(2.6, 4.7, z)], 0.04, 0x8fa3a2, 4); anQ(v, 2.6, 4.6, 3.55, 3.7, 4.2, 6.2, 0x9ba6a8); v.to(0, 3.6, 1, 2.1, 0x9c2230, { y: 3.7, m: MT.PLAIN });
    const c = mhWand(h.T(7028, 5031.3, 0.92, 10.6, 6, 2.75, 2.75)); c.tief = 1; c.wand([[99, 0xdad8d2]], [1, 2]); anFl(c, 0xf3f4f4, { o: 0.15, br: 0xe9ebeb, hh: 0.25 }); for (const z of [-2.8, 0]) anQ(c, -5.2, -5.05, -1, 2.75, z, z + 0.15, 0xe3e4e2); for (let i = 0; i < 9; i++) anQ(c, -5.3, 5.3, 3, 3.05, -2.8 + i * 0.68, -2.72 + i * 0.68, 0xdfe2e3);
    // Terrasse um die Südwestecke: Holzdeck über Schotterkörben, Stahlgeländer
    const D = (x0, x1, z0, z1) => { anQ(m, x0, x1, -1, 3.35, z0 + 0.3, z1 - 0.3, 0xb3ada2, MT.STONE); anQ(m, x0, x1, 3.35, 3.55, z0, z1, 0x745a50, MT.BOARD); anP(m, x0, x1, z0, z1, 3.57, 0x826a60); }; D(-13.8, -9.3, -6.4, 4.4); D(-9.3, -2.6, -6.4, -4.7);
    for (const y of [3.95, 4.3, 4.6]) { anQ(m, -13.8, -2.6, y, y + 0.04, -6.42, -6.38, 0x9ba3a6); anQ(m, -13.82, -13.78, y, y + 0.04, -6.4, 4.4, 0x9ba3a6); } for (let i = 0; i <= 8; i++) anQ(m, -13.8 + i * 1.4, -13.74 + i * 1.4, 3.5, 4.62, -6.43, -6.37, 0x9ba3a6); for (let i = 1; i <= 7; i++) anQ(m, -13.83, -13.77, 3.5, 4.62, -6.4 + i * 1.5, -6.34 + i * 1.5, 0x9ba3a6); anTisch(m, -11.6, 3.57, -1.6, 0x3e4145); anSchirm(m, -11.6, 3.57, 1.8, 0x6b6f74, 1); return h.fertig();
  },
  // ---------- moderne Häuser am Barbaraweg ----------
  // Flachgeneigtes Satteldach auf Lärchenholz, zum Garten zwei Geschosse Glas mit Laufsteg, Garage als L aus Sichtbeton mit Kiesdach,
  // Holzdeck mit langem Naturbecken, Hecke auf Stahlwänden (g: x entlang des Firsts nach Südosten, +z = Garten, 0 = Höhe des Decks)
  barba_f() {
    const h = an('barba_f', 3.2), B = h.B, g = h.teil(0, -6, 13.4, 7.75, [5.9, 6.05], 6.95, 0.23), st = 0x51565c, bl = 0x8a959c, Q = (...a) => anQ(g, ...a); g.rc = 0x5b636c;
    g.wand([[0.1, 0x9b9993, MT.PLASTER], [99, 0xb58358, MT.LOG]], [0]); g.wand([[0.1, 0x9b9993, MT.PLASTER], [99, 0x7f6a59, MT.LOG]], [1]); g.wand([[0.1, 0x9b9993, MT.PLASTER], [99, 0x9c735a, MT.LOG]], [2]); g.wand([[0, 0x6a6863, MT.CONCRETE], [4.7, 0x66574c, MT.LOG], [99, 0x86624c, MT.LOG]], [3]);
    g.dach(MT.DACH, { o: 0.8, g: 0.5, br: 0x7d8388 });
    // Solarfeld: zwei Reihen zu zwanzig Tafeln, auf der Straßenseite drei Kollektoren
    anD(g, 1, -6.45, 6.35, 0, 0.97, 0xd3d8db, MT.PLAIN); for (let i = 0; i < 20; i++) for (const t of [0.015, 0.5]) anD(g, 1, -6.4 + i * 0.635, -5.81 + i * 0.635, t, t + 0.455, [0x4a72b8, 0x426aae, 0x5079bd][i * 7 % 3], MT.GLAS, B, 0.29);
    anD(g, -1, 2.9, 6, 0.22, 0.72, 0x9aa0a4, MT.PLAIN); for (let i = 0; i < 3; i++) anD(g, -1, 2.95 + i * 1.02, 3.92 + i * 1.02, 0.24, 0.7, 0x17254c, MT.GLAS, B, 0.29); g.kamin(1.7, -0.55, 0.62, 0.75, 0xb4b8ba);
    // Glasfront über Eck (Vorhänge zeichnet der Fenster-Shader), Laufsteg mit Drahtgeländer
    for (const [y, hh, n] of [[0.08, 2.62, 10], [3.02, 2.6, 12]]) {
      anB(g, 0, -3.3, 6.65, y, hh, n, { f: st, t: 0.06 }); anB(g, 2, -3.84, -2.5, y, hh, 2, { f: st, t: 0.06 });
    }
    Q(-3.7, 6.75, 2.74, 2.98, 3.87, 4.85, bl); Q(6.7, 6.95, 2.74, 2.98, 2.4, 4.85, bl); for (let i = 0; i <= 7; i++) Q(-3.68 + i * 1.485, -3.62 + i * 1.485, 2.98, 3.95, 4.78, 4.84, 0xa3abb0); for (const y of [3.15, 3.35, 3.55, 3.75]) Q(-3.68, 6.75, y, y + 0.02, 4.8, 4.82, 0xa3abb0); Q(-3.68, 6.75, 3.93, 3.98, 4.77, 4.85, 0xa3abb0);
    // Straßengiebel: Haustür unter Blechdach, liegendes Fenster, oben eines
    g.to(3, -2.35, 1.05, 2.1, 0x59646b, { y: -0.05, gl: 1, m: MT.PLAIN }); Q(-8, -6.7, 2.35, 2.47, -3.3, -1.5, 0x98a4aa); Q(-8, -7.9, -0.6, 2.35, -3.3, -3.2, 0x98a4aa); Q(-8.1, -6.7, -1, -0.08, -3.4, -1.4, 0x9c978e, MT.CONCRETE); beF(g, 3, [-1.7], 3.5, 1, 1.5, { k: null, f: 0xb9b1a2, n: 1, r: 1, si: 0 }); anB(g, 3, 0.7, 2.8, 0.9, 0.5, 2, { f: 0xb9b1a2 }); g.wand([], []);
    for (const s of [1]) { beF(g, s, [-4.6, -1.4], 3.6, 1, 1.2, { k: null, f: 0x4a4c4e, n: 1, r: 1, si: 0 }); } g.fallrohr(0, -6.55);
    // Garage: offene Einfahrt zur Straße, Betonscheiben, blaugraue Tafeln mit Oberlicht
    const be = 0xc2c0b9, C = MT.PLASTER; Q(-5.95, 1.8, -3.2, 2.65, 15.62, 15.9, be, C); Q(1.52, 1.8, -3.2, 2.65, 9.9, 15.7, be, C); Q(-2.6, 1.6, -1, 2.65, 9.9, 10.15, be, C); Q(-5.95, -5.55, -1, 2.65, 9.9, 10.7, be, C); Q(-5.95, 1.6, -1.2, -0.24, 10, 15.7, 0x9b958c);
    Q(-5.92, -5.8, -1, 2.05, 3.9, 9.95, 0x6f8494, MT.METAL); Q(-5.9, -5.82, 2.05, 2.62, 3.9, 9.95, 0x2d3a42, MT.GLAS); for (let i = 1; i < 6; i++) Q(-5.96, -5.92, -0.6, 2.6, 3.9 + i, 3.95 + i, 0x5b6e7c); Q(-2.75, -2.6, -0.3, 2.62, 3.9, 9.95, 0x7d6a58, MT.BOARD); for (let i = 0; i < 4; i++) Q(-2.6, -2.2, 2.1, 2.3, 4.9 + i * 1.4, 5.05 + i * 1.4, 0xe9ebea); Q(-2.3, -2.18, 2.3, 2.62, 3.9, 9.95, 0xaab4ba);
    anVk(g, [[-2.5, 9.9], [-2.5, 3.9], [-5.95, 3.9], [-5.95, 15.9], [1.8, 15.9], [1.8, 9.9]], 2.6, 2.7, 0, { nur: [], dach: 0x7b7a77, u: 0.1, t: 0.24, br: 0x8197a6 }); h.fl(B, [[-5.9, 2.62, 15.8], [1.7, 2.62, 15.8], [1.7, 2.62, 10], [-5.9, 2.62, 10]].map(([x, y, z]) => g.w3(x, y, z)).reverse(), 0x8f8c86);
    // Deck, Becken mit Tiefe, Kiesstreifen, Beet auf geschwungenen Stahlwänden
    const D = (x0, x1, z0, z1) => { Q(x0, x1, -1.4, 0.02, z0, z1, 0x6f5a4c, MT.BOARD); anP(g, x0, x1, z0, z1, 0.04, 0x9a7f70, h.R, MT.PLATZ); }; D(-2.55, 9.2, 3.9, 5.75); D(-2.55, 1.75, 5.75, 9.9); B.mt(MT.PLAIN); for (let i = 0; i < 13; i++) g.fl(B, [g.w3(-2.5, 0.05, 4.05 + i * 0.14), g.w3(9.2, 0.05, 4.05 + i * 0.14), g.w3(9.2, 0.05, 4.02 + i * 0.14), g.w3(-2.5, 0.05, 4.02 + i * 0.14)], 0x7d6557);
    { const x0 = 1.9, x1 = 9.1, z0 = 5.9, z1 = 8.5, y = -0.05, t = 0x3c5f58, W = (...P) => g.fl(B, P.map((p) => g.w3(...p)), t); W([x0, y - 0.2, z0], [x1, y - 0.2, z0], [x1, 0.02, z0], [x0, 0.02, z0]); W([x1, y - 0.2, z1], [x0, y - 0.2, z1], [x0, 0.02, z1], [x1, 0.02, z1]); W([x0, y - 0.2, z1], [x0, y - 0.2, z0], [x0, 0.02, z0], [x0, 0.02, z1]); W([x1, y - 0.2, z0], [x1, y - 0.2, z1], [x1, 0.02, z1], [x1, 0.02, z0]); anP(g, x0, x1, z0, z1, y, 0x1f5a50, B, MT.LACK); Q(x0, x1, -0.4, 0.05, z1, z1 + 0.2, 0xa9aba6); }
    const U = [[1.8, 13.3], [4.6, 13.4], [7.2, 13], [9.3, 12], [10.8, 10.3], [11.4, 8], [11.4, 4.4]], erde = 0x6f6a45, S = { nur: [], dach: erde, u: 0, t: 0.02, br: 0x4a4f54 };
    anVk(g, [[9.3, 8.7], [1.8, 8.7], U[0], U[1], U[2], U[3]], -2.4, -0.04, 0, S); anVk(g, [[11.4, 4.4], [9.2, 4.4], U[3], U[4], U[5]], -2.4, -0.04, 0, S); anP(g, 3.4, 9.2, 9.4, 12.3, 0, 0xa9a69d); anP(g, 1.8, 9.1, 8.7, 9.2, 0, 0xb2ada0);
    const stahl = (P, y0, y1) => { B.mt(MT.METAL); for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], F = [g.w3(a[0], y0, a[1]), g.w3(b[0], y0, b[1]), g.w3(b[0], y1, b[1]), g.w3(a[0], y1, a[1])]; g.fl(B, F, 0x4c5359); g.fl(B, F.slice().reverse(), 0x4c5359); } B.mt(MT.PLAIN); }; stahl(U, -2.6, 0.12); stahl([[5.4, 14.9], [7.6, 14.7], [9.7, 14.1]], -2.6, -0.85);
    const laub = (x, y, z, r, c, sy = 1) => { const p = g.w3(x, y, z); B.mt(MT.LAUB).add(new THREE.IcosahedronGeometry(r, 1), c, B.mat(p[0], p[1], p[2], x, 0, 0, 1, sy, 1)); B.mt(MT.PLAIN); }; // Kirschlorbeer
    for (const [i, [x, z]] of [[2.5, 12.7], [3.4, 12.85], [4.3, 12.85], [5.2, 12.75], [6.1, 12.65], [7, 12.4], [7.9, 12], [8.8, 11.5], [9.6, 10.8], [10.2, 9.9], [10.6, 8.9], [10.7, 7.8], [10.7, 6.7]].entries()) laub(x, 0.55, z, 0.62, [0x3c5f2a, 0x456b2f, 0x365625][i % 3], 1.15 + (i * 7 % 4) * 0.08); for (const [x, z] of [[2.6, 9.7], [2.3, 10.9], [9.9, 7.3], [2.9, 11.5]]) laub(x, 0.2, z, 0.42, 0x6b8040, 0.8);
    for (const [x, z] of [[2.7, 11.9], [4.2, 9.9]]) { const p = g.w3(x, 0, z); B.cyl(0.04, 0.05, 1.7, 5, p[0], 0, p[2], 0x8d7a5e); for (const q of [-0.25, 0.25]) { const s = g.w3(x + q, 0, z + 0.15); B.cyl(0.03, 0.03, 1.5, 4, s[0], 0, s[2], 0xb48a58); } laub(x, 2, z, 0.55, 0x9aa88c, 1.1); laub(x + 0.3, 2.35, z - 0.1, 0.38, 0xa6b397); } // Weidenbirnen am Pfahl
    // Sitzecke, Tisch unter dem Schirm, Liege, Bank, Holztruhe, Backofen, Sichtschutz
    const so = 0xa7abb0; Q(4.6, 8.3, 0, 0.42, 11.05, 11.85, so); Q(4.6, 9.1, 0, 0.8, 11.85, 12.1, so); Q(8.3, 9.1, 0, 0.42, 9.6, 11.85, so); Q(8.95, 9.15, 0, 0.8, 9.6, 11.9, so); Q(5.7, 7, 0.32, 0.4, 9.9, 10.6, 0xb98a55, MT.BOARD); for (const x of [5.75, 6.9]) Q(x, x + 0.06, 0, 0.32, 9.95, 10.55, 0x3a3d40);
    anSchirm(g, -0.6, 0.04, 7.5, 0xf4f3ef); anTisch(g, -0.7, 0.04, 7.6, 0x8b7b6c); Q(1.4, 2.9, 0.22, 0.36, 4.7, 5.3, 0x3bb9bb); Q(1.2, 1.5, 0.3, 0.75, 4.7, 5.3, 0x3bb9bb); Q(3.9, 5.5, 0.4, 0.47, 4.5, 4.95, 0x8d9295, MT.BOARD); Q(3.9, 5.5, 0.55, 0.85, 4.42, 4.48, 0x8d9295, MT.BOARD); for (const x of [3.95, 5.35]) Q(x, x + 0.08, 0, 0.6, 4.45, 4.9, 0x4a4d50);
    Q(9.15, 9.95, -0.05, 0.85, 5.8, 8.6, 0xa66d42, MT.BOARD); { const o = g.teil(10.3, 5.1, 1.25, 1.15, 1.45, 2.15); o.tief = 1.2; o.rc = 0xa9623f; o.wand([[99, 0xf1efe9]]); o.dach(MT.BIBER, { o: 0.15, g: 0.12, br: 0xe9e5dc, rinne: 1 }); anQ(o, -0.2, 0.2, 1.6, 2.85, -0.2, 0.2, 0xf1efe9); o.wf(B, 3, o.bogen(0, 0.55, 0.6, 0.55, 1), 0.03, 0x2b2623); }
    Q(1.9, 3.7, -0.3, 1.75, 13, 13.08, 0x7d6350, MT.BOARD); return h.fertig();
  },
  barbb_f() { // weißes Haus aus zwei versetzten Hälften unter einem Pultdach aus grauem Blech, darauf aufgeständerte Kollektoren (+z = Süden, hohe Seite)
    const h = an('barbb_f', 3), B = h.B, w = 0xf2f2ef, f = { f: 0x4a4e54, si: 0, r: 1 }, a = anPult(h.teil(0, -1.97, 11.4, 4.1, 1, 1), 5.2, 5.7), b = anPult(h.teil(0, 2.05, 9.2, 3.95, 1, 1), 5.7, 6.2), jal = (H, s, u, y, ww, hh) => { H.wf(B, s, [[u - ww / 2, y], [u + ww / 2, y], [u + ww / 2, y + hh], [u - ww / 2, y + hh]], 0.16, 0xaeb4b8); };
    a.wand([[0.1, 0xa8a6a1, MT.CONCRETE], [99, w]]); b.wand([[0.1, 0xa8a6a1, MT.CONCRETE], [99, w]], [0, 2, 3]); anPu(a, 0x5f6972, { o: 0.55, g: 0.45, br: 0x565f67 }); anPu(b, 0x5f6972, { o: 0.55, g: 0.45, br: 0x565f67 });
    b.fe(0, [-1.6, 2.1], 3.1, 1.7, 2.1, f); jal(b, 0, 2.1, 4.1, 1.7, 1.1); anB(b, 0, -2.6, 1.4, 0.15, 2.25, 3, { f: 0x4a4e54 }); jal(b, 0, -0.6, 1.3, 1.25, 1.05); b.fe(0, [3.2], 0.15, 1.4, 2.25, f); b.fe(3, [-0.2], 3.1, 1.5, 2, f); b.fe(3, [-0.1], 0.15, 2, 2.2, f); jal(b, 3, -0.6, 0.6, 0.9, 1.7); b.fe(2, [0.4], 3.4, 1, 1.4, f);
    a.fe(3, [0], 3.5, 0.8, 1.3, f); a.fe(2, [-0.6], 3.4, 0.9, 1.3, f); a.fe(1, [-4, -1.2, 4], 3.5, 1, 1.1, f); a.to(1, 1.6, 1.1, 2.2, 0x4a4e54, { m: MT.PLAIN, gl: 1 }); anB(a, 1, 0.8, 1.3, 2.5, 2.6, 1, { f: 0x4a4e54 }); a.fe(1, [-3.6], 1, 1.4, 0.8, f); b.fallrohr(0, -4.45);
    for (let i = 0; i < 4; i++) { const x = -2.8 + i * 1.4, y = 6.05; B.mt(MT.GLAS); h.fl(B, [h.w3(x, y, 1.9), h.w3(x + 1.32, y, 1.9), h.w3(x + 1.32, y + 1, 1.1), h.w3(x, y + 1, 1.1)], 0x24344f); B.mt(MT.PLAIN); h.fl(B, [h.w3(x + 1.32, y - 0.05, 1.86), h.w3(x, y - 0.05, 1.86), h.w3(x, y + 0.95, 1.06), h.w3(x + 1.32, y + 0.95, 1.06)], 0x7b8287); anQ(h, x + 0.1, x + 0.16, y - 0.2, y + 0.95, 1.1, 1.16, 0x7b8287); }
    for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) { const y = (z) => 5.7 + (z + 1.975) * 0.5 / 3.95 + 0.36, a = -4.1 + i * 1.15, z0 = -0.6 + k * 0.88 + (k ? 0.1 : 0); if (!k) continue; B.mt(MT.LACK); b.fl(B, [b.w3(a, y(z0 + 0.84), z0 + 0.84), b.w3(a + 1.1, y(z0 + 0.84), z0 + 0.84), b.w3(a + 1.1, y(z0), z0), b.w3(a, y(z0), z0)], 0x20283a); B.mt(MT.PLAIN); }
    const ga = mhWand(h.T(5770.6, 5308.6, -0.527, 4.6, 6.4, 2.5, 2.5)); ga.wand([[99, 0xc9c6bf]]); anFl(ga, 0x9a968e, { o: 0.05, br: 0x7d8388, hh: 0.3 }); anTor(ga, 0, [0], 2.6, 2.1, 0x8b9094); anS(ga, -2.1, 0.3, -2.8, 2.8, 2.72);
    const d = h.teil(-1.2, 6, 11.6, 4, 1, 1); d.tief = 2.4; anPl(d, -5.8, 5.8, -2, 2, 0.02, 0xb7b2aa); for (const [x0, x1, z0, z1] of [[-5.8, 5.8, 1.94, 2], [-5.8, -5.74, -2, 2]]) anQ(d, x0, x1, 0.02, 0.95, z0, z1, 0x7f878c, MT.METAL); anSchirm(d, -4.2, 0.02, 0.2, 0xf4f3ef); anTisch(d, -1.6, 0.02, 0.2, 0x5a6066); return h.fertig();
  },
  barbc_f() { // weißer Würfel, weit überstehendes Pultdach aus dunklem Blech (+z = Garten, hohe Seite)
    const h = anPult(an('barbc_f', 3), 5.2, 6.3), f = { f: 0x33373c, si: 0, r: 1 }; h.wand([[0.05, 0xaaa8a2, MT.CONCRETE], [99, 0xf4f4f1]]); anPu(h, 0x6d7278, { o: 0.95, g: 0.95, br: 0x4b4644, un: 0x8d8379 });
    h.to(1, -2.7, 1, 2.25, 0x3b4046, { m: MT.PLAIN }); h.wf(h.B, 1, [[-2, 0.2], [-1.75, 0.2], [-1.75, 5], [-2, 5]], 0.06, 0x5a6066); h.fe(1, [0.6], 3.9, 1.5, 0.7, f); h.fe(1, [3.4], 0.9, 0.8, 1.3, f); h.fe(1, [3.4], 3.9, 0.8, 0.7, f); h.fe(3, [-0.9, 0.8], 3.1, 1, 1.5, f); h.fe(3, [-2.6], 0.8, 0.8, 1.2, f); h.fe(3, [1.6], 0.1, 2.1, 2.1, f);
    h.fe(0, [-2.6], 0.1, 2.3, 2.2, f); h.fe(0, [1.2], 0.1, 1.8, 2.2, f); anB(h, 0, 0.2, 3.4, 4.3, 0.6, 2, { f: 0x33373c }); h.fe(0, [-2.8], 3.1, 1.1, 1.9, f); h.fe(2, [-1.4, 1.6], 3.2, 0.9, 1.3, f); h.kamin(0.4, -0.6, 0.6, 0.9, 0x767c81);
    const d = h.teil(-0.6, 5.9, 8.6, 3.8, 1, 1); d.tief = 2; anPl(d, -4.3, 4.3, -1.9, 1.9, 0, 0x8d6b56, 0x6b5344); anTisch(d, -2, 0, 0.2, 0x5a6066); anQ(d, -4.3, 4.3, 0, 0.9, 1.86, 1.9, 0x8d9499, MT.METAL); return h.fertig();
  },
  barbh_f() { // Doppelgarage zwischen den Häusern: Pultdach aus grauem Blech mit Solarfeld, Bretterseiten, weißes Tor zur Straße (−z)
    const h = anPult(an('barbh_f', 3), 2.9, 3.7), B = h.B; h.wand([[2.45, 0xe9e8e4], [99, 0xa58160, MT.BOARD]], [0, 1]); h.wand([[0.3, 0xb5b2ac, MT.CONCRETE], [99, 0xa58160, MT.BOARD]], [2, 3]); anPu(h, 0x767f86, { o: 0.5, g: 0.45, br: 0x6b747b, un: 0xa58160 }); anTor(h, 1, [-1.7, 1.7], 3, 2.2, 0xf1f1ee); h.to(3, 2.6, 0.95, 2.05, 0xe5e4df, { m: MT.PLAIN });
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { const y = (z) => 2.9 + (z + 4.4) * 0.8 / 8.8 + 0.36, a = -1.6 + i * 1.24, z0 = -4.3 + k * 1.72; B.mt(MT.LACK); h.fl(B, [h.w3(a, y(z0 + 1.66), z0 + 1.66), h.w3(a + 1.2, y(z0 + 1.66), z0 + 1.66), h.w3(a + 1.2, y(z0), z0), h.w3(a, y(z0), z0)], 0x222b3e); } B.mt(MT.PLAIN); return h.fertig();
  },
  barbi_f() { // weißes Haus mit dunklem Satteldach, im Süden Balkon und Freisitz unter einem Glasdach, das weit oben am Dach ansetzt (+z = Süden)
    const h = an('barbi_f', 3), B = h.B, w = 0xf4f4f1, f = { f: 0xf2f2ef, si: 0 }, st = 0x9aa2a7; h.rc = 0x4a5056; h.wand([[0.05, 0xaaa8a2, MT.CONCRETE], [99, w]]); h.dach(MT.DACH, { o: 0.6, g: 0.5, br: 0xe9e9e6 });
    // Freisitz: zurückgesetzte Glasfront, weißer Balkon, Glasdach auf Stahl
    const g = mhWand(h.teil(0.9, 5.9, 5.6, 1.6, 6.4, 6.4)); g.wand([[99, w]], [2, 3]); anB(g, 0, -2.6, 2.6, 0.1, 2.3, 4, { f: 0xe4e6e5 }); anB(g, 0, -2.6, 2.6, 2.95, 2.9, 4, { f: 0xe4e6e5 }); anQ(h, -2.1, 3.9, 2.55, 2.75, 6.7, 8.6, w); for (const y of [3.1, 3.4, 3.7]) anQ(h, -2.1, 3.9, y, y + 0.04, 8.52, 8.58, st); for (const x of [-2.1, 0.9, 3.8]) anQ(h, x, x + 0.1, -0.5, 6.1, 8.5, 8.6, st);
    { const P = (x, y, z) => h.w3(x, y, z), a = -2.4, b = 4.2; B.mt(MT.GLAS); h.fl(B, [P(a, 6.15, 8.9), P(b, 6.15, 8.9), P(b, 8.75, 1.6), P(a, 8.75, 1.6)], 0xa9bcc4); B.mt(MT.PLAIN); h.fl(B, [P(b, 6.1, 8.9), P(a, 6.1, 8.9), P(a, 8.7, 1.6), P(b, 8.7, 1.6)], 0xb8c0c3); for (let i = 0; i <= 6; i++) { const x = a + i * 1.1; B.tube([P(x, 6.2, 8.9), P(x, 8.8, 1.6)], 0.045, st, 4); } for (const s of [a, b]) for (const q of [1, -1]) { const F = [P(s, 6.05, 5.2), P(s, 6.05, 6.7), P(s, 6.93, 6.7), P(s, 7.45, 5.2)]; h.fl(B, q > 0 ? F : F.reverse(), w); } }
    h.fe(0, [-4.2], 3.1, 1.3, 1.4, f); h.fe(0, [-4.2], 0.2, 1.8, 2.1, f); h.fe(0, [4.9], 3.1, 0.9, 1.4, f); h.fe(0, [4.9], 0.6, 0.9, 1.5, f); for (const s of [2, 3]) { h.fe(s, [-2.6, 1.6], 3.2, 1.2, 1.4, f); h.fe(s, [-2.4, 2], 0.8, 1.2, 1.4, f); h.fe(s, [-0.5], 6.3, 1.3, 1.3, f); } h.fe(1, [-3.6, 0.6, 3.8], 3.3, 1.1, 1.1, f); h.kamin(-1.4, -0.9, 0.6, 0.9, 0x6d7378);
    anD(h, 1, -5.3, -2.7, 0.35, 0.8, 0x2d3c5c, MT.GLAS); anD(h, 1, 4.3, 5.4, 0.25, 0.9, 0x2d3c5c, MT.GLAS); const d = h.teil(0, 8.6, 11.6, 6, 1, 1); d.tief = 2; anPl(d, -5.8, 5.8, -3, 3, 0, 0xcfc8bc); anTisch(d, 0.6, 0, -1, 0x5a6066); anFl(mhWand(h.teil(-8.1, 0.4, 4.4, 9, 2.4, 2.4)), 0xd4cfc6, { o: 0.05, br: 0xe9e8e4, hh: 0.3 }); mhWand(h.teil(-8.1, 0.4, 4.4, 9, 2.4, 2.4)).wand([[99, w]]);
    const n = anPult(h.teil(1.6, -7.6, 8, 4, 1, 1), 2.7, 3.7); n.wand([[99, w]], [1, 2, 3]); anPu(n, 0x565d63, { o: 0.3, g: 0.3, br: 0x9aa2a7 }); return h.fertig();
  },
  barbd_f() { // orange lasiertes Holzhaus mit Satteldach und Solarfeld, daneben Garage und Carport mit Flachdach (+z = Garten)
    const h = an('barbd_f', 3), B = h.B, g = h.teil(3.65, 0, 11.4, 8.7, [6.35, 6.45], 7.75, 0.2), f = { f: 0x3f444a, si: 0, r: 1, n: 1 }; g.rc = 0x575f67; g.wand([[0.1, 0x8f8d88, MT.CONCRETE], [99, 0xb9693f, MT.BOARD]]); g.dach(MT.DACH, { o: 0.75, g: 0.6, br: 0x5b6268 });
    g.fe(0, [-4.2, -1.4, 1.6, 4.3], 0.05, 1.75, 2.3, { ...f, n: 2 }); g.fe(0, [-4.2, 1.6, 4.3], 3.1, 1.6, 2.2, f); g.fe(0, [-1.4], 3.1, 0.7, 2.2, f); for (const u of [-4.2, 1.6, 4.3]) g.wf(B, 0, [[u - 0.76, 3.7], [u + 0.76, 3.7], [u + 0.76, 5.26], [u - 0.76, 5.26]], 0.17, 0xe3e4e1);
    g.fe(2, [-1.4, 1.3], 3.2, 0.7, 2, f); g.fe(2, [0.2], 0.4, 0.7, 2, f); g.fe(2, [2.6], 0.9, 1.6, 0.7, f); g.fe(1, [-4, 0.4, 3.8], 3.7, 1.2, 1, f); g.fe(1, [-3.6, 2.6], 1, 1, 1.2, f); g.fe(3, [-1.2, 1.8], 3.7, 0.9, 1.3, f); g.kamin(0.6, 0.35, 0.65, 0.85, 0x6d7378);
    anD(g, 1, -5.5, 5.2, 0.04, 0.94, 0xcdd2d5, MT.PLAIN); for (let i = 0; i < 10; i++) for (let k = 0; k < 3; k++) if (!(k > 1 && i > 4 && i < 7)) anD(g, 1, -5.45 + i * 1.06, -4.43 + i * 1.06, 0.055 + k * 0.295, 0.335 + k * 0.295, 0x4468a8, MT.GLAS, B, 0.29);
    anQ(h, -5.65, -2.05, -1, 2.75, -4.4, 1.5, 0x6d7277, MT.PLASTER); anTor(h.teil(-3.85, -1.45, 3.6, 5.9, 2.8, 2.8), 0, [0], 2.7, 2.2, 0x7e8489); anSt(h, 2, -9.15, -6.4, 1.3, -1, 2.7, 0x7e868c, 0.14); anSt(h, 2, -9.15, -6.4, -4.2, -1, 2.7, 0x7e868c, 0.14); anFl(h.teil(-5.7, -1.45, 7.3, 5.9, 2.85, 2.85), 0x98a0a3, { o: 0.15, br: 0x6e7780, hh: 0.3 });
    const d = g.teil(0, 6.4, 11.4, 4, 1, 1); d.tief = 2.6; anPl(d, -5.7, 5.7, -2, 2, 0, 0x6e5244, 0x5b4436); for (const [x0, x1, z0, z1] of [[-5.7, 5.7, 1.95, 2], [5.65, 5.7, -2, 2]]) { anQ(d, x0, x1, 0.92, 0.98, z0, z1, 0xa3abb0); anQ(d, x0, x1, 0.45, 0.48, z0, z1, 0xa3abb0); } for (let i = 0; i <= 6; i++) anQ(d, -5.7 + i * 1.88, -5.64 + i * 1.88, 0, 0.95, 1.94, 2, 0xa3abb0); anTisch(d, -1.5, 0, 0, 0x5a6066); anSchirm(d, 2.4, 0, 0.2, 0xe9e6dc, 1); return h.fertig();
  },
  barbe_f() { // Lärchenholz unter einem Pultdach, das nach Süden ansteigt; Loggia mit Stahltreppe, verglaste Ecken, Becken auf dem Holzdeck am Hang (+z = Süden)
    const h = an('barbe_f', 3.4), B = h.B, c = 0xa87350, st = 0x3e4349, Q = (...a) => anQ(h, ...a), t = anPult(h.teil(1.35, 0, 11.5, 7.85, 1, 1), 5.4, 7.5), lo = h.teil(-5.75, 0, 2.7, 7.85, 2.75, 2.75), Y = (z) => 6.45 + z * 0.2675;
    t.wand([[-0.05, 0xf0efeb], [99, c, MT.LOG]]); mhWand(lo).wand([[-0.05, 0xf0efeb], [99, 0xb58a62, MT.LOG]], [0, 1, 3]); { const d = anPult(h.teil(0, 0, 14.2, 7.85, 1, 1), 5.4, 7.5); anPu(d, 0x71675f, { o: 1.1, g: 0.75, br: 0x9ba1a5, un: 0xb07a50 }); }
    // Loggia im Westen: Brüstung, Pfosten, Boden
    Q(-7.1, -4.4, 2.6, 2.8, -3.9, 3.9, 0x9a7a5c, MT.DECK); for (const [x0, x1, z0, z1] of [[-7.1, -7, -3.9, 3.9], [-7.1, -4.4, -3.92, -3.82]]) Q(x0, x1, 2.6, 3.85, z0, z1, 0xb58a62, MT.LOG); for (const [x, z] of [[-7.1, 3.62], [-7.1, -3.9], [-7.1, -0.2]]) Q(x, x + 0.28, 2.7, Y(z) - 0.05, z, z + 0.28, 0xb58a62, MT.LOG);
    anB(t, 3, -3.2, 2.9, 2.85, 2.35, 4, { f: st }); anB(lo, 3, -0.6, 2.2, 1.15, 0.8, 2, { f: st });
    // Südseite: hohes Fenster an der Loggia, Läden darunter, liegendes Fenster, Glasecke über beide Geschosse
    anB(t, 0, -5.7, -3.1, 2.85, 3.9, 2, { f: st, r: 2 }); t.wf(B, 0, [[-5.4, 0.05], [-3.3, 0.05], [-3.3, 2.35], [-5.4, 2.35]], 0.08, 0x555c63); for (const u of [-5.38, -4.33]) t.wf(B, 0, [[u, 0.1], [u + 1, 0.1], [u + 1, 2.3], [u, 2.3]], 0.1, 0x3d434a); anB(t, 0, 0.6, 2.3, 1.35, 0.5, 1, { f: st }); anB(t, 0, 3.5, 5.7, 0.7, 6.2, 2, { f: st, r: 4 }); anB(t, 2, -3.9, -1.6, 0.7, 5.6, 2, { f: st, r: 4 }); t.fe(2, [1.4], 3.4, 1, 1.3, { f: st, si: 0, r: 1 }); anB(t, 2, -3.3, 2.6, -2.5, 2.2, 5, { f: 0x4a4f55 }); t.fe(1, [-3.6, 0, 3.4], 3.2, 1.2, 1, { f: st, si: 0, r: 1 });
    // Stahltreppe zur Terrasse
    for (let i = 0; i < 14; i++) Q(-6.9, -5.9, 2.6 - i * 0.19, 2.65 - i * 0.19, 3.95 + i * 0.26, 4.2 + i * 0.26, 0x9da4a8); for (const x of [-6.95, -5.88]) { const P = (y, z) => h.w3(x, y, z); B.tube([P(2.7, 3.95), P(0.05, 7.6)], 0.06, 0x9da4a8, 4); B.tube([P(3.7, 3.95), P(1.05, 7.6)], 0.035, 0x9da4a8, 4); for (let i = 0; i < 5; i++) B.tube([P(2.6 - i * 0.6, 4.1 + i * 0.83), P(3.55 - i * 0.6, 4.1 + i * 0.83)], 0.025, 0x9da4a8, 4); }
    const d = h.teil(-1.4, 6.4, 8.6, 5, 1, 1); d.tief = 1.6; anPl(d, -4.3, 4.3, -2.5, 2.5, -0.04, 0xa79c90, 0x8a7a6a); anTisch(d, -0.6, -0.04, 0.6, 0x9a8468); anSchirm(d, 0.9, -0.04, 0.6, 0xc9bfae); for (let i = 0; i < 9; i++) Q(3.2 + i * 0.36, 3.6 + i * 0.36, -2.6, -0.1 - i * 0.27, 4, 5.4, 0xb8b4ab, MT.CONCRETE);
    for (const x of [0.3, 2.05]) { const y = Y(0.6) + 0.35; B.mt(MT.GLAS); h.fl(B, [h.w3(x, y, 1.5), h.w3(x + 1.68, y, 1.5), h.w3(x + 1.68, y + 1.1, 0.7), h.w3(x, y + 1.1, 0.7)], 0x35579c); B.mt(MT.PLAIN); h.fl(B, [h.w3(x + 1.68, y - 0.05, 1.46), h.w3(x, y - 0.05, 1.46), h.w3(x, y + 1.05, 0.66), h.w3(x + 1.68, y + 1.05, 0.66)], 0xb9bfc2); for (const q of [0.05, 1.58]) Q(x + q, x + q + 0.06, y - 0.4, y + 1.05, 0.7, 0.76, 0xb9bfc2); } Q(-2.1, -1.55, 6, 7.7, -0.3, 0.25, 0xa8adb0);
    const ga = mhWand(h.T(5761.2, 5259, -0.525, 5, 8, 2.8, 2.8)); ga.wand([[99, 0xefeeea]]); anFl(ga, 0x7f8385, { o: 0.08, br: 0x8d9296, hh: 0.35 }); anTor(ga, 0, [0], 3.6, 2.2, 0xb0522c);
    const p = h.T(5782.3, 5249.4, -0.27, 8.4, 9.6, 1, 1); p.tief = 4; anPl(p, -4.2, 4.2, -4.8, 4.8, -2.35, 0xa07a5e, 0x6b5240); anP(p, -2.3, 2.3, -3.7, 3.7, -2.3, 0xdfe3e2); anP(p, -2.1, 2.1, -3.5, 3.5, -2.28, 0x35b4e6); return h.fertig();
  },
  barbf_f() { // Doppelhaus: Straßendach und höheres Gartendach mit Lichtband dazwischen, in der Mitte rote Garagen mit Dachterrasse (−z = Straße, +z = Garten, ein Geschoss tiefer)
    const h = an('barbf_f', 4), B = h.B, w = 0xf3f4f2, f = { f: 0x4a4e54, si: 0, r: 1 }, ro = 0x4d4946;
    for (const q of [-1, 1]) {
      const x = q * 7.18, n = anPult(h.teil(x, -2.68, 7.75, 5.75, 1, 1), 5.4, 6.85), s = anPult(h.teil(x, 2.87, 7.75, 5.35, 1, 1), 7.75, 5.65); for (const t of [n, s]) t.wand([[-2.3, 0xa8a6a1, MT.CONCRETE], [99, w]], t === n ? [1, 2, 3] : [0, 1, 2, 3]); anPu(n, ro, { o: 0.35, g: 0.3, br: 0x3f393a }); anPu(s, ro, { o: 0.4, g: 0.3, br: 0xe6e6e3 });
      s.fe(1, [-2.3, 0, 2.3], 7.22, 1.2, 0.36, { ...f, n: 1 }); for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { const y = (z) => 7.75 - (z + 2.68) * 2.1 / 5.35 + 0.37, a = -3 + i, z0 = 0.4 + k * 1.05, z1 = z0 + 0.98; B.mt(MT.PLAIN); h.fl(B, [s.w3(a, y(z1), z1), s.w3(a + 0.95, y(z1), z1), s.w3(a + 0.95, y(z0), z0), s.w3(a, y(z0), z0)], (i + k) % 2 ? 0x4b5356 : 0x535b5d); B.mt(MT.PLAIN); } anQ(s, 0.4, 0.95, 6.8, 7.9, -0.9, -0.35, 0xb4b9bb);
      n.fe(1, [-1.9, 1.9], 3.3, 1.1, 1.05, f); n.to(1, q * 0.4, 1.1, 2.2, 0x3b4046, { m: MT.PLAIN }); n.fe(1, [q * -1.4], 0.9, 0.7, 1.2, f); n.fe(1, [q * 2.4], 0.9, 0.9, 1.2, f); n.fe(q < 0 ? 3 : 2, [-1.6, 1.2], 3.2, 0.8, 1.2, f); s.fe(q < 0 ? 3 : 2, [-1.5, 0.9], 0.2, 1.1, 2.1, f); s.fe(q < 0 ? 3 : 2, [-1.5, 0.9], 3.2, 0.8, 1.4, f);
      s.fe(0, [-1.7, 1.7], 3, 1.3, 1.75, f); anB(s, 0, -3.3, 0.9, 0.1, 2.3, 3, { f: 0x4a4e54 }); s.fe(0, [2.4], 0.6, 1.1, 1.5, f); s.fe(0, [q * 2], -2.1, 1.6, 1.9, f); s.fe(0, [q * -1.8], -1.6, 0.8, 1, f);
      // Balkon über Eck, graue Blechbrüstung
      const b = h.teil(x + q * 0.55, 6.55, 8.8, 2.1, 1, 1), g = 0x737b82; anQ(b, -4.4, 4.4, -0.25, 0.02, -1.05, 1.05, 0x8f7257, MT.DECK); anQ(b, -4.4, 4.4, 0.02, 0.98, 1, 1.05, g, MT.METAL); for (const e of [-4.4, 4.35]) anQ(b, e, e + 0.05, 0.02, 0.98, -1.05, 1.05, g, MT.METAL); anSt(b, 2, -4.1, 4.1, 0.85, -4, -0.2, 0xe6e8e6, 0.18); anTisch(b, -1.4, 0.02, -0.1, 0x6b5a48);
    }
    const m = mhWand(h.teil(0, -0.3, 6.7, 9.6, 2.9, 2.9)); m.wand([[-2.3, 0xa8a6a1, MT.CONCRETE], [99, w]], [0, 1]); B.mt(MT.PLASTER); m.wf(B, 1, [[-3.3, -0.4], [3.3, -0.4], [3.3, 2.88], [-3.3, 2.88]], 0.07, 0xb02a26); B.mt(MT.PLAIN); anTor(m, 1, [-1.55, 1.55], 2.6, 2.1, 0x3c4146); m.wf(B, 1, [[-3.35, 2.8], [3.35, 2.8], [3.35, 3.25], [-3.35, 3.25]], 0.09, 0xf3f4f2); anFl(m, 0xbdb9b0, { o: 0.02, br: 0xf3f4f2, hh: 0.4 }); m.fe(0, [-1.7, 1.7], 0.4, 1.1, 1.4, f); m.fe(0, [-2.2, 2.2], -2.1, 1.2, 1.9, f); m.fe(0, [-0.7, 0.7], -1.5, 0.6, 1, f); return h.fertig();
  },
  barbg_f() { // rostrote Holzkiste mit schrägem Gründach auf weißem Hanggeschoss, daneben Dachterrasse (+x = Straße, −x = Garten, −z = Westen)
    const h = an('barbg_f', 4), B = h.B, g = h.teil(0, 2.5, 13, 7, 4.8, 4.8), ro = 0xb25c38, w = 0xf2f2ef, f = { f: 0x34383d, si: 0, r: 1 }, Y = (x) => 4.8 - x * 0.077, Q = (...a) => anQ(g, ...a);
    Q(-5.9, 6.3, -3.4, 0.5, -3.4, 3.4, w, MT.PLASTER); anVk(g, [[6.5, -3.5], [-6.5, -3.5], [-6.5, 3.5], [6.5, 3.5]], 0.35, Y, ro, { m: MT.BOARD, dach: 0x7e7c55, u: 0.12, t: 0.3, br: 0xc3cacd, dm: MT.PLATZ }); g.fl(B, [[6.5, -3.5], [6.5, 3.5], [-6.5, 3.5], [-6.5, -3.5]].map(([x, z]) => g.w3(x, 0.35, z)), 0x7a6a5e); { const P = (x, z) => g.w3(x, Y(x) + 0.34, z), R = h.R; R.mt(MT.PLATZ); for (const [a, b, c, d, k] of [[-5.9, -1, -2.9, 0.4, 0x6b7749], [-1.6, 3.4, -0.6, 2.9, 0x85735a], [2.2, 5.9, -2.8, -0.2, 0x747e4e]]) g.fl(R, [P(a, d), P(b, d), P(b, c), P(a, c)], k); R.mt(MT.PLAIN); } Q(0.2, 1.6, Y(1) + 0.3, Y(1) + 0.75, -0.7, 0.7, 0xf0f3f4);
    // Straße, Westseite an der Terrasse, Gartenseite, Eingang im Osten
    anB(g, 2, 0.6, 2.9, 2, 0.75, 2, { f: 0x34383d }); anB(g, 1, 1.4, 4, 1.6, 2.3, 2, { f: 0xe3e5e3 }); g.wf(B, 1, [[1.5, 1.7], [2.65, 1.7], [2.65, 3.8], [1.5, 3.8]], 0.12, 0xd9dcdb); g.fe(1, [-2.2], 1.5, 1.2, 2.1, f); g.fe(1, [-4.6], 2.4, 0.8, 0.8, f); anB(g, 3, -1.9, 1.7, 2.2, 1.9, 3, { f: 0x34383d }); g.wf(B, 3, [[-1.8, 3.1], [1.6, 3.1], [1.6, 4.05], [-1.8, 4.05]], 0.13, 0x6d7378); anB(g, 3, -2.6, 2.6, -2.2, 2, 4, { f: 0x34383d, at: 5.9 }); g.fe(0, [-2.4, 3.2], 2.2, 1.4, 1, f); g.to(0, 0.6, 1.1, 2.1, 0x3b4046, { y: 0.4, m: MT.PLAIN });
    // Anbau mit Terrasse im Westen, zwei große Tore zum Garten; Bretterwand an der Einfahrt; schmaler Anbau im Osten
    const t = mhWand(h.teil(-2.05, -4.45, 6.1, 6.9, 1.3, 1.3)); t.wand([[99, w]], [1, 2, 3]); anFl(t, 0xb6b1a7, { o: 0, br: 0xe7e8e5, hh: 0.25 }); anB(t, 3, -3, -0.2, -2.2, 2.1, 2, { f: 0x34383d }); anB(t, 3, 0.2, 3, -2.2, 2.1, 2, { f: 0x34383d }); for (const [x0, x1, z0, z1] of [[-3, 3, -3.42, -3.38], [-3.04, -3, -3.4, 3.4]]) { anQ(t, x0, x1, 2.35, 2.4, z0, z1, 0xa3abb0); anQ(t, x0, x1, 1.9, 1.93, z0, z1, 0xa3abb0); } anQ(t, 2.95, 3.05, -1, 3.1, -3.4, 3.4, 0x6a4a38, MT.BOARD); anTisch(t, -0.6, 1.5, 0.2, 0x7b5a40);
    const o = mhWand(h.teil(-2.05, 6.9, 6.1, 1.9, 1.4, 1.4)); o.wand([[99, w]], [0, 2, 3]); anFl(o, 0xb6b1a7, { o: 0, br: 0xe7e8e5, hh: 0.25 }); o.to(3, 0, 1, 2, 0x9aa0a4, { y: -2.1, m: MT.METAL }); for (const y of [0, 3]) { const p = g.w3(-6.3, y, 2.3); B.cyl(0.13, 0.13, 3.6, 7, p[0], y, p[2], 0xc3c8ca); } return h.fertig();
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
    const K = (P, y0 = 2.75, y1 = 3.95, u = 1.15) => { for (let i = 0; i < P.length - 1; i++) { const [a0, b0] = P[i], [a1, b1] = P[i + 1], l = Math.hypot(a1 - a0, b1 - b0), nx = (b1 - b0) / l, nz = -(a1 - a0) / l, o = (p, q, d) => [p + nx * d, q + nz * d]; const A = o(a0, b0, u), C = o(a1, b1, u), D = o(a1, b1, -0.35), E = o(a0, b0, -0.35), F = [h.w3(A[0], y0, A[1]), h.w3(C[0], y0, C[1]), h.w3(D[0], y1, D[1]), h.w3(E[0], y1, E[1])]; R.mt(MT.BIBER); h.fl(R, F.slice().reverse(), 0xa8493c); R.mt(MT.PLAIN); B.mt(MT.PLAIN); h.fl(B, F.map((p) => [p[0], p[1] - 0.08, p[2]]), 0xe9e2d2); } };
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
    const h = an('tank_f', 4), B = h.B, w = 0xefece4, gl = { k: null, f: 0xe9e9e6 }; anQ(h, -4.9, 7.1, 4.35, 5, -6.9, 0.5, 0xf4f4f2); anP(h, -4.8, 7, -6.8, 0.4, 5.02, 0xf2f3f2);
    // Vordach: Blende dunkelblau über Türkis, unten geripptes Blech
    anQ(h, -4.94, 7.14, 4.33, 4.62, -6.94, 0.54, 0x5cc4b0); anQ(h, -4.95, 7.15, 4.62, 5.01, -6.95, 0.55, 0x323b70); h.fl(B, [h.w3(-4.9, 4.31, -6.9), h.w3(7.1, 4.31, -6.9), h.w3(7.1, 4.31, 0.5), h.w3(-4.9, 4.31, 0.5)], 0xb0a196);
    for (let i = 0; i < 40; i++) { const x = -4.8 + i * 0.3; h.fl(B, [h.w3(x, 4.27, -6.85), h.w3(x + 0.15, 4.27, -6.85), h.w3(x + 0.15, 4.27, 0.45), h.w3(x, 4.27, 0.45)], 0xe0d0c2); }
    for (const x of [-0.9, 3.1]) anQ(h, x - 0.03, x + 0.03, 5.02, 5.06, -6.8, 0.4, 0xb9bcbd); anQ(h, -4.8, 7, 5.02, 5.06, -3.2, -3.1, 0xb9bcbd);
    for (const x of [-2.6, 4.8]) anQ(h, x - 0.17, x + 0.17, -2, 4.4, -3.4, -3.05, 0xdfe1e2, MT.PLAIN, B, false); anQ(h, -3.4, 5.6, -1, 0.16, -3.85, -2.6, 0xb5b3ad); for (const x of [-0.6, 2.8]) { anQ(h, x - 0.5, x + 0.5, 0.16, 1.9, -3.5, -2.95, 0xf1f1ee); for (const z of [-3.52, -2.93]) anQ(h, x - 0.36, x + 0.36, 1.2, 1.65, z - 0.01, z + 0.01, 0x26343c); anQ(h, x - 0.5, x + 0.5, 1.9, 2.1, -3.55, -2.9, 0x3d6d9a); for (const q of [-0.42, 0.42]) anQ(h, x + q - 0.05, x + q + 0.05, 0.5, 1.5, -3.6, -2.85, 0x22262a); }
    for (const [x, z] of [[-3.2, -5.4], [1.1, -5.4], [5.4, -5.4], [-3.2, -1], [1.1, -1], [5.4, -1]]) anQ(h, x - 0.35, x + 0.35, 4.2, 4.27, z - 0.35, z + 0.35, 0xfff8e2);
    const k = h.teil(1.2, 4.4, 7, 6, 4.5, 6.8); k.rc = 0x8f6252; k.wand([[99, w]]); k.dach(MT.BIBER, { o: 0.4, g: 0.25, br: 0x6e5a48 }); anB(k, 1, -2.9, 0.9, 0.5, 2.1, 3, { f: 0xdfe1e2 }); k.to(1, 2.1, 1.1, 2.3, 0x8d9aa2, { gl: 1, m: MT.PLAIN }); k.ka(B, 1, 0, 3, 6.6, 0.5, 0, 0.13, 0x323b70); k.ka(B, 1, 0, 2.7, 6.6, 0.3, 0, 0.12, 0x5cc4b0); k.kamin(-1.6, 1, 0.7, 1.2, 0xb9a596);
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
  // ---------- Oberer Ifflinger Weg, nach Luftaufnahmen (Lage und Höhen: LoD2, DOM1, DOP20) ----------
  iw1_f() { // Hanghaus: langes Satteldach mit Solarfeld, vorgezogener Flügel mit Walm und Kollektoren, braune Lattenbrüstung über dem Brennholz (+z = Süden, talwärts)
    const h = an('iw1_f', 5), g = h.teil(0, -1.05, 1, 1, 1, 1), B = h.B, w = 0xf4f3ef, d = 0x6c625b, br = 0x3a2c26, f = { f: 0x3f2d24, si: 0, r: 1 }, Y = (x, z) => 6.1 - Math.abs(z + 0.37) * 0.32, Q = (...a) => anQ(g, ...a);
    anVk(g, [[7.1, -4.2], [-7.1, -4.2], [-7.1, -0.37], [-7.1, 3.6], [7.1, 3.6], [7.1, -0.37]], -5, (x, z) => Y(x, z) - 0.3, w); anPlatte(g, [[7.8, -5.1], [-7.95, -5.1], [-7.95, -0.37], [7.8, -0.37]], Y, d, { br, ohne: [2] }); anPlatte(g, [[7.8, -0.37], [-7.95, -0.37], [-7.95, 4.6], [7.8, 4.6]], Y, d, { br, ohne: [0] });
    // Flügel
    Q(1.25, 7.1, -5, 4.3, 3.5, 6.4, w, MT.PLASTER); Q(-0.9, 1.25, -5, 1.25, 3.5, 6.4, w, MT.PLASTER); const e = 4.42, F = (P, c, m) => { h.R.mt(m ?? MT.DACH); h.fl(h.R, P.map((p) => g.w3(...p)), c); h.R.mt(MT.PLAIN); }, a = [0.6, e, 7.15], b = [7.85, e, 7.15], p = [4.22, 5.78, 3.45], k = [4.22, 5.78, 0.6], v1 = [0.6, 4.56, 4.62], v2 = [7.85, 4.56, 4.62];
    F([a, b, p], d); F([a, p, k, v1], d); F([b, v2, k, p], d); Q(0.6, 7.85, e - 0.34, e, 4.3, 7.15, br); for (const q of [a, b]) B.tube([g.w3(q[0], q[1] + 0.05, 7.15), g.w3(4.22, 5.83, 3.45)], 0.09, 0x6d625a, 4); B.tube([g.w3(4.22, 5.83, 3.45), g.w3(4.22, 5.83, 0.6)], 0.09, 0x6d625a, 4); B.tube([g.w3(7.85, 4.62, 4.62), g.w3(4.22, 5.86, 0.6)], 0.09, 0x9aa1a4, 4); B.tube([g.w3(0.55, e, 7.22), g.w3(7.9, e, 7.22)], 0.08, 0x8f9699, 5);
    { const L = (x, z, q) => g.w3(x, lerp(5.78, e, (z - 3.45) / 3.7) + q, z); B.mt(MT.PLAIN); for (const x of [3.05, 4.3]) { h.fl(B, [L(x, 6.75, 0.14), L(x + 1.15, 6.75, 0.14), L(x + 1.15, 4.75, 0.14), L(x, 4.75, 0.14)], 0x9aa4ac); h.fl(B, [L(x + 0.06, 6.69, 0.17), L(x + 1.09, 6.69, 0.17), L(x + 1.09, 4.81, 0.17), L(x + 0.06, 4.81, 0.17)], 0x39434f); } }
    anSf(g, -7.6, 1.74, 4, 0.2, 0.7, 6, Y, { ab: (i) => (i < 2 ? 0 : 1) }); { B.mt(MT.PLAIN); const P = (x, z) => g.w3(x, Y(x, z) + 0.12, z); h.fl(B, [P(-1.9, 0.75), P(-1.35, 0.75), P(-1.35, 0.1), P(-1.9, 0.1)], 0x97a3a8); }
    // Kamin mit gewölbter Blechhaube
    Q(0.7, 1.65, 4.6, 6.95, 1.2, 2.1, 0x3b3431, MT.PLASTER); { const n = 6, R = beN(n + 1, 0, Math.PI).map((q) => [1.175 + Math.cos(q) * 0.62, 6.95 + Math.sin(q) * 0.5]); B.mt(MT.PLAIN); for (let i = 0; i < n; i++) { const s = [g.w3(R[i][0], R[i][1], 2.25), g.w3(R[i][0], R[i][1], 1.05), g.w3(R[i + 1][0], R[i + 1][1], 1.05), g.w3(R[i + 1][0], R[i + 1][1], 2.25)]; h.fl(B, s, i % 2 ? 0xd4d9db : 0xc3c9cc); h.fl(B, s.slice().reverse(), 0x8f9699); } }
    // Terrasse auf Stützen, darunter Brennholz
    Q(-8.1, 1.25, 1.2, 1.45, 3.5, 7.1, 0x5a3d30); anP(g, -8, 1.25, 3.5, 7, 1.47, 0x9b6049); for (let i = 0; i < 5; i++) { const y = 1.5 + i * 0.2; Q(-8.15, 1.25, y, y + 0.15, 7.05, 7.12, 0x4a352b); Q(-8.18, -8.11, y, y + 0.15, 3.8, 7.1, 0x4a352b); } anSt(g, 5, -8, 1, 7.02, -5, 2.5, 0x4a352b, 0.12); Q(-7.8, -2.2, -5, 0.75, 5.5, 6.75, 0xb48c5e, MT.STONE); Q(-2.1, -1.9, -5, 0.9, 5.2, 7.6, w, MT.PLASTER);
    Q(-2.9, -1.2, 1.9, 2, 5, 5.5, 0xa8282c); Q(-2.9, -1.2, 1.95, 2.45, 4.9, 5, 0xa8282c);
    // Fenster
    const s = g.teil(0, -0.3, 14.2, 7.8, 9, 9), t = g.teil(4.175, 4.95, 5.85, 2.9, 9, 9); s.fe(0, [-3.6], 1.5, 5.4, 2.25, { ...f, n: 3 }); s.fe(0, [0.4], 1.5, 1.3, 2.25, f); t.fe(0, [-1.4], 2.15, 1.55, 1.4, { ...f, n: 1 }); t.fe(0, [1.75], 2.15, 1.45, 1.35, { ...f, n: 1 }); t.fe(0, [-4, -1.35, 1.75], -0.75, 1.55, 1, f); t.fe(2, [-0.2], 2.1, 1, 1.3, f); s.fe(2, [-1.5, 1.9], 2.1, 1.2, 1.3, f); s.fe(1, [-5, -1.6], 2.2, 1.3, 1.1, f); s.fe(1, [4.6], 2.6, 0.8, 0.7, f); s.to(1, 1.6, 1.2, 2.2, 0x4a352b, { y: 1.5, gl: 1 }); s.fe(3, [0.5], 2, 1.4, 1.2, f);
    // Anbau im Westen mit tieferem Dach und Glasvordach
    Q(-10.6, -7.1, -5, 3.3, -4.9, -0.9, w, MT.PLASTER); anPlatte(g, [[-7.6, -5.6], [-11.2, -5.6], [-11.2, -0.5], [-7.6, -0.5]], (x, z) => 4.05 - Math.abs(z + 3.2) * 0.22, d, { br }); B.mt(MT.GLAS); h.fl(B, [g.w3(-11, 2.85, 1.5), g.w3(-8, 2.85, 1.5), g.w3(-8, 3.4, -0.5), g.w3(-11, 3.4, -0.5)], 0x9db3b0); h.fl(B, [g.w3(-11, 2.82, 1.5), g.w3(-11, 3.37, -0.5), g.w3(-8, 3.37, -0.5), g.w3(-8, 2.82, 1.5)], 0x9db3b0); B.mt(MT.PLAIN); for (const x of [-10.9, -8.1]) Q(x - 0.05, x + 0.05, -5, 2.85, 1.35, 1.45, 0x4a352b);
    // Pizzaofen mit Ziegeldach westlich der Terrasse
    Q(-11.7, -10.3, -5, 0.9, 4.2, 5.6, w, MT.PLASTER); anPlatte(g, [[-10, 3.9], [-12, 3.9], [-12, 5.9], [-10, 5.9]], (x, z) => 1.6 - Math.abs(z - 4.9) * 0.6, 0x9a5a42, { t: 0.12 }); return h.fertig();
  },
  iw2_f() { // moderner Kubus mit hellem Blechpult, flacher Teil mit Kiesdach, Betongarage an der Straße, abgesetztes Freisitzdach mit Mauer (−x = Westen, +z = Garten)
    const h = an('iw2_f', 5), g = h.teil(-2, 1.4, 1, 1, 1, 1), B = h.B, w = 0xf3f1ea, bt = 0xb4b2ac, f = { f: 0x2b2e31, si: 0, r: 1 }, Q = (...a) => anQ(g, ...a), Y = (x) => 6.62 - x * 0.07;
    anVk(g, [[9.5, -5.7], [-3.4, -5.7], [-3.4, 3], [9.5, 3]], -5, (x) => Y(x) - 0.2, w); anPlatte(g, [[9.85, -6], [-3.7, -6], [-3.7, 3.35], [9.85, 3.35]], (x) => Y(x) + 0.05, 0xc9d3d9, { m: MT.PLATZ, t: 0.26, br: 0x9ba4a9, un: 0xd6d6d2 }); B.mt(MT.PLAIN); for (let i = 0; i < 16; i++) { const z = -5.7 + i * 0.58; h.fl(B, [g.w3(-3.68, Y(-3.68) + 0.09, z + 0.05), g.w3(9.8, Y(9.8) + 0.09, z + 0.05), g.w3(9.8, Y(9.8) + 0.09, z), g.w3(-3.68, Y(-3.68) + 0.09, z)], 0xaab6bd); }
    Q(-8, -3.4, -5, 3.75, -5.4, 3, w, MT.PLASTER); Q(-8.06, -3.4, 3.7, 3.82, -5.46, 3.06, 0xaeb4b7); anP(g, -7.75, -3.5, -5.15, 2.75, 3.84, 0x9c948c); // Attika
    const m = g.teil(3.05, -1.35, 12.9, 8.7, 9, 9), a = g.teil(-5.7, -1.2, 4.6, 8.4, 9, 9); m.fe(0, [0.8], 4.1, 8, 1.15, { ...f, n: 6 }); m.fe(0, [-3], 0.05, 4.4, 2.35, f); m.fe(0, [1.4], 0.05, 2.2, 2.35, f); a.fe(0, [-0.4], 0.05, 2.5, 2.3, { ...f, n: 1 }); m.fe(1, [-3.6, 3.4], 4.1, 1.3, 1.2, f); m.fe(1, [0.2], 4.4, 2.6, 0.6, f); m.fe(1, [-4, 1.5], 0.9, 1.2, 1.2, f); m.to(2, 1.8, 1.3, 2.3, 0x2b2e31, { m: MT.PLAIN, gl: 1 }); m.fe(2, [-1.4], 3.6, 1.6, 1.7, f); m.fe(2, [3], 0.3, 0.6, 2, { ...f, n: 1 }); a.fe(3, [0.4], 0.8, 2.6, 1.4, f); m.fe(3, [-2], 4.3, 1, 1.4, f);
    { const q = g.w3(-3.75, 0, 3.35); B.mt(MT.PLAIN).cyl(0.13, 0.13, 7.9, 8, q[0], 0, q[2], 0xbfc6c9); const k = g.w3(8.3, 0, 0.2); B.cyl(0.16, 0.16, 0.9, 7, k[0], 5.95, k[2], 0x5f676b); }
    // Garage aus Sichtbeton, Tor zur Straße
    Q(6.2, 12, -5, 2.6, 3, 11, bt, MT.PLASTER); Q(6.12, 12.08, 2.5, 2.75, 2.92, 11.08, 0xa3a7a8); anP(g, 6.3, 11.9, 3.1, 10.9, 2.77, 0x8a837c); const G = g.teil(9.1, 7, 5.8, 8, 9, 9); G.to(2, 0.4, 5, 2.2, 0x3a3e42, { m: MT.PLAIN, y: -0.4 }); G.to(3, 0.5, 1, 2.1, 0x2b2e31, { m: MT.PLAIN });
    // Terrasse, Freisitz im Westen mit Rückwand
    Q(-14.6, 6.2, -5, 0.06, 3, 5.9, 0xcfc8bb); anP(g, -8, 6.2, 3, 5.9, 0.08, 0xd6cfc2); anP(g, -14.6, -8, -1.6, 5.4, 0.07, 0xb9b0a2); Q(-14.6, -8, -5, 0.05, -1.6, 5.4, 0xb9b0a2, MT.PLAIN, B, false); Q(-18.4, -8, -5, 2.35, -5.4, -5.15, bt, MT.PLASTER); Q(-18.4, -18.15, -5, 2.5, -5.4, 2.9, bt, MT.PLASTER); Q(-18.5, -14.5, 2.5, 2.78, -5.5, 3, 0xa3a7a8); anP(g, -18.35, -14.65, -5.35, 2.85, 2.8, 0x8f8880); Q(-18.15, -14.6, -5, 0.05, -5.15, 2.9, 0xc4beb2); for (const z of [-5, -2.4, 0.2, 2.8]) Q(-14.72, -14.64, 0, 2.5, z - 0.04, z + 0.04, 0x8b9296, MT.PLAIN, B, false);
    anSchirm(g, -0.6, 0.06, 5, 0xf2f0ea); anTisch(g, -0.6, 0.06, 5, 0x8a6a4c); Q(3.2, 5.6, 0.06, 0.5, 3.8, 4.6, 0x5d6063); return h.fertig();
  },
  iw3_f() { // niedriges Haus auf vieleckigem Grundriss: leicht gefaltetes graubraunes Dach mit breiter dunkler Blende, weiße Wände, Garage an der Kehre
    const h = an('iw3_f', 6), B = h.B, w = 0xf4f3ef, D = [[5502.2, 5429.6, 4.1], [5491.4, 5431, 3.7], [5485.7, 5439.2, 4.6], [5493.8, 5443.9, 4.1], [5500.9, 5441.7, 4.35], [5502.8, 5436.8, 4.55]], P = D.map((p) => h.P(p[0], p[1])), Y = (d) => (x, z) => { let b = 0, m = 1e9; P.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - z); if (q < m) { m = q; b = i; } }); return D[b][2] + d; };
    const W = anVer(P, -0.95); anVk(h, W, -6, Y(-0.4), w); const M = h.P(5493.6, 5436.3), n = P.length; h.R.mt(MT.DACH); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; h.fl(h.R, [h.w3(a[0], D[i][2], a[1]), h.w3(b[0], D[(i + 1) % n][2], b[1]), h.w3(M[0], 4.2, M[1])], i % 2 ? 0x776e67 : 0x6b625c); } h.R.mt(MT.PLAIN);
    B.mt(MT.PLAIN); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], j = (i + 1) % n; h.fl(B, [h.w3(a[0], D[i][2] - 0.42, a[1]), h.w3(b[0], D[j][2] - 0.42, b[1]), h.w3(b[0], D[j][2] + 0.03, b[1]), h.w3(a[0], D[i][2] + 0.03, a[1])], 0x3f3530); } h.fl(B, P.slice().reverse().map(([x, z]) => h.w3(x, Y(-0.42)(x, z), z)), 0x6d5140);
    const f = { f: 0x4a3a30, si: 0, r: 1, at: 0 }, t = (i) => beWand(h, W[i], W[(i + 1) % n], 9); { const a = t(0); a.fe(0, [-3, 0], 1.6, 1.3, 1.1, f); a.to(0, 2.8, 1.1, 2.1, 0x5a4030, { y: 0.5, at: 0, gl: 1 }); } t(1).fe(0, [-2, 1.6], 1.8, 1.4, 1.1, f); { const a = t(2); a.fe(0, [-2.2], 1, 2, 1.9, f); a.fe(0, [1.4], 0.5, 3.2, 2.6, { ...f, n: 3 }); } { const a = t(3); a.fe(0, [-0.6], 0.5, 2.8, 2.6, { ...f, n: 3 }); a.fe(0, [0.2], -2.3, 1.2, 0.9, f); } t(4).fe(0, [0], 1.5, 1, 1.9, { ...f, n: 1 }); t(5).fe(0, [-2, 1.2], 1.7, 1.3, 1.2, f); t(5).fe(0, [1.2], -1.6, 1.2, 1, f);
    { const q = h.P(5492.6, 5436.6); anQ(h, q[0] - 0.35, q[0] + 0.35, 4, 5.3, q[1] - 0.35, q[1] + 0.35, 0xe9e7e1, MT.PLASTER); anQ(h, q[0] - 0.45, q[0] + 0.45, 5.3, 5.4, q[1] - 0.45, q[1] + 0.45, 0x5a5552); }
    // Sitzplatz im Osten, Garage
    { const q = h.P(5511, 5437), s = h.teil(q[0], q[1], 1, 1, 1, 1); s.w3 = ((c, d) => (x, y, z) => h.w3(q[0] + x * c - z * d, y, q[1] + x * d + z * c))(Math.cos(0.79), Math.sin(0.79)); anQ(s, -6, 4, -6, -1.75, -2.6, 2.6, 0xb7ada0, MT.PLASTER); anP(s, -5.8, 3.8, -2.4, 2.4, -1.73, 0xc9b49c); } return h.fertig();
  },
  iw4_f() { // weiße Kiste mit Gründach und Solarreihen, graue Füllung in der gerahmten Südostseite, Terrasse mit Schirmen (+z = Straße)
    const h = an('iw4_f', 4), B = h.B, w = 0xf3f3f0, gr = 0x8f8c88, f = { f: 0x26292c, si: 0, r: 1 }, Q = (...a) => anQ(h, ...a);
    Q(-10.3, 9.9, -4, 7.5, -3.6, 3.6, w, MT.PLASTER); Q(-10.45, 10.45, 7.35, 7.85, -3.8, 3.8, w, MT.PLASTER); Q(9.9, 10.45, -1.6, 7.4, 3.3, 3.8, w, MT.PLASTER); Q(9.9, 10.45, -1.6, 7.4, -3.8, -3.3, w, MT.PLASTER); anP(h, -10, 10, -3.35, 3.35, 7.87, 0x8b9b72); Q(9.86, 9.95, -1.5, 7.35, -3.3, 3.3, gr, MT.PLASTER); Q(9.9, 10.45, 4.2, 4.6, -3.3, 3.3, w, MT.PLASTER);
    const o = h.teil(-0.17, 0, 20.24, 6.6, 9, 9); o.fe(2, [0.2], 4.75, 4.6, 1.9, { ...f, n: 3 }); o.fe(2, [0.4], 1.5, 5, 2.5, { ...f, n: 3 }); o.fe(2, [0], -1, 2, 1.1, f);
    const s = h.teil(-0.2, 0, 20.2, 7.2, 9, 9); s.fe(0, [5.2], 1.6, 6.6, 2.4, { ...f, n: 4 }); s.fe(0, [-0.6], 1.6, 2.6, 2.4, f); s.to(0, -6.4, 1.3, 2.4, 0x3a3e42, { y: 1.6, m: MT.PLAIN }); s.fe(0, [-5.1], 1.6, 0.7, 2.4, { ...f, n: 1 }); s.fe(0, [-7.6, -2.6, 2.6, 7.4], 5, 1.7, 1.5, f); s.fe(1, [-7, -2, 3, 7.4], 5, 1.4, 1.3, f); s.fe(1, [-5, 1, 6], 2, 1.4, 1.3, f); s.fe(1, [-6, 5], -0.8, 1.4, 0.9, f); s.fe(3, [0], 5, 1.6, 1.4, f);
    // Solarmodule, einzelne Lücken im Grün
    for (let i = 0; i < 10; i++) for (let k = 0; k < 2; k++) { if ((i === 2 && k) || (i === 9 && !k)) continue; const x = -8.4 + i * 1.42, z = -1.9 + k * 1.75; B.mt(MT.PLAIN); h.fl(B, [h.w3(x, 7.95, z + 1.6), h.w3(x + 1.3, 7.95, z + 1.6), h.w3(x + 1.3, 8.22, z), h.w3(x, 8.22, z)], (i + k) % 3 ? 0x2a3546 : 0x323e50); h.fl(B, [h.w3(x + 1.3, 8.2, z), h.w3(x + 1.3, 7.87, z), h.w3(x, 7.87, z), h.w3(x, 8.2, z)], 0x9aa1a4); }
    // Terrasse
    Q(-3.4, 15, -4, 1.42, 3.6, 8.2, 0xb9b3a8, MT.PLASTER); Q(9.9, 15, -4, 1.4, -2.6, 3.7, 0xb9b3a8, MT.PLASTER); anP(h, -3.3, 14.9, 3.6, 8.1, 1.44, 0xcfc6b8); anP(h, 10.4, 14.9, -2.5, 3.7, 1.43, 0xcfc6b8); anSchirm(h, 8, 1.42, 5.6, 0xf2efe8); anSchirm(h, 13, 1.42, 3, 0xf2efe8); anTisch(h, 8, 1.42, 5.6, 0x8a6a4c); anTisch(h, 13, 1.42, 3, 0x8a6a4c); Q(2, 4.6, 1.42, 1.9, 6.6, 7.5, 0x66696c); return h.fertig();
  },
  iw5_f() { // Doppelhaus im Westen: tieferer Teil mit Kiesdach und Lichtkuppeln im Norden, Eingang im Ostgiebel
    const A = [-9.6, 3.6, -8.7, 4, -2.5, 4.75, 0.25, 0.28], D = [-1.6, 11.9, -2.8, 10.8, 3.2, 3.05, 0.22, 0.26], H = anPaar('iw5_f', A, D, { v: [-1.15, -1.05], c: 0x71645d }), { h, g, B, w, wa, wb, ka, yb } = H, hz = 0x8a5426, f = { f: hz, si: 0, r: 1 }, Q = (...a) => anQ(g, ...a);
    Q(3.4, 11.3, -5, 1.45, -8.3, -2.8, w, MT.PLASTER); Q(3.3, 11.75, 1.4, 1.75, -8.75, -2.6, 0x3b2d28); anP(g, 3.4, 11.65, -8.65, -2.7, 1.77, 0x6c6863); for (const [x, z] of [[5.6, -7.2], [6.8, -5.4], [8.6, -4.2]]) Q(x - 0.5, x + 0.5, 1.75, 2.1, z - 0.4, z + 0.4, 0xf2f2ee);
    wb.to(2, wb.oz - g.oz - 1.4, 1.6, 2.1, 0x9a6226, { y: -0.6, gl: 1 }); wb.fe(2, [wb.oz - g.oz + 1], 0.25, 1.4, 1.1, f); const n = g.teil(7.35, -5.55, 7.9, 5.5, 9, 9); n.fe(2, [0.6], -0.1, 1.5, 1.3, f); n.to(2, -2.2, 0.9, 2, 0x9a6226, { y: -0.6 }); n.fe(1, [-2, 1.6], 0, 1.4, 1.1, f);
    wa.fe(0, [-3.4], 0, 3.2, 2.2, { ...f, n: 3 }); wa.fe(0, [-0.6], 0.8, 1.3, 1.3, f); wa.fe(1, [-3.6, 0, 3.6], 0.9, 1.5, 1.2, f); wa.fe(3, [-2.6, 2], 0.7, 1.4, 1.2, f); wb.fe(0, [-3.6, 0], -1.5, 1.7, 1.4, f); wb.fe(0, [3.8], -1.9, 2.4, 2, { ...f, n: 3 }); wb.fe(3, [4.6], -1.1, 1.2, 1.3, f);
    ka(-3.4, -3.1, 3.9, 5.7, 0x8f5a42); ka(2.6, 2.9, 2.4, 4, 0xc3b7a6); anSf(g, 5.2, 1.05, 6, 5.2, 1.65, 2, yb, { c: 0x26303f, ra: 0x3a4450 });
    Q(-9, -1.2, -5, 0.06, 2.9, 5.6, 0x9d7a58, MT.PLASTER); anP(g, -8.9, -1.3, 2.9, 5.5, 0.08, 0xb5764a); return h.fertig();
  },
  iw6_f() { // Doppelhaus daneben: Terrasse mit weißer Brüstung im Westen, Ofenrohr, zwei Fenster im Ostgiebel
    const A = [-11.8, 2, -9.8, 4.2, -3, 5.4, 0.28, 0.27], D = [-1.6, 13, -2, 10.5, 3.2, 4, 0.28, 0.28], H = anPaar('iw6_f', A, D, { v: [-0.6, -0.35], c: 0x71645d }), { h, g, B, w, wa, wb, ka, ya } = H, f = { f: 0x5a3a26, si: 0, r: 1 }, Q = (...a) => anQ(g, ...a);
    wb.fe(2, [wb.oz - g.oz - 1.2], 0.9, 1.5, 1.2, f); wb.fe(2, [wb.oz - g.oz + 0.6], 1, 1, 1.3, f); wb.to(2, wb.oz - g.oz - 3.6, 1, 2.1, 0x8a9aa6, { y: 0, gl: 1 }); wa.fe(0, [-4], 1.02, 3.4, 1.95, { ...f, n: 3 }); wa.fe(0, [-0.4], 1.5, 1.3, 1.2, f); wa.fe(1, [-4, 0, 3.8], 1.4, 1.5, 1.2, f); wa.fe(3, [-3, 2], 1.1, 1.4, 1.2, f); wb.fe(0, [-4.4, -1], -0.6, 1.8, 1.5, f); wb.fe(0, [3.6], -1.2, 2.6, 2.2, { ...f, n: 3 }); wb.fe(3, [4.4], -0.2, 1.3, 1.3, f);
    ka(-3.2, -2.6, 4.6, 6.2, 0xc3b7a6); { const q = g.w3(-3.2, 0, -2.6); B.mt(MT.PLAIN).cyl(0.13, 0.13, 1.5, 7, q[0], 6.3, q[2], 0x3b3b3c); } ka(3.6, 2.8, 3.3, 5, 0xc3b7a6); { const P = (x, z) => g.w3(x, ya(x, z) + 0.12, z); B.mt(MT.PLAIN); h.fl(B, [P(-2.4, -0.6), P(-1.5, -0.6), P(-1.5, -1.7), P(-2.4, -1.7)], 0x9fb0b8); }
    Q(-10.6, -1.4, -5, 0.98, 3, 7.6, 0xe9e6de, MT.PLASTER); anP(g, -10.5, -1.5, 3, 7.5, 1, 0xe2d9c8); Q(-10.7, -1.4, 0.95, 1.6, 7.5, 7.7, w, MT.PLASTER); Q(-10.7, -10.5, 0.95, 1.6, 3, 7.7, w, MT.PLASTER); anTisch(g, -4, 0.98, 5.4, 0x8a5a38); anSchirm(g, -7, 0.98, 5.6, 0xd8d2c4, 1); Q(2.6, 4.2, -5, 0.9, -4.2, -2.4, 0xa9b0b2); return h.fertig();
  },
  iw7_f() { // weißes Haus mit dunklem Dach: Balkon mit Glasbrüstung über Eck, Seitenflügel mit eigenem Giebel, Solarreihen, Schwimmbecken (−z = Straße, +z = Garten)
    const h = an('iw7_f', 6), g = h.teil(-1.2, -2.2, 1, 1, 1, 1), B = h.B, w = 0xf5f5f3, d = 0x4b4c4f, br = 0xe9e9e6, f = { f: 0x34383c, si: 0, r: 1 }, Q = (...a) => anQ(g, ...a), Y = (x, z) => (z < 3.9 ? 5.6 - (3.9 - z) * 0.27 : 5.6 - (z - 3.9) * 0.33), Z = (x, z) => 4.05 - Math.abs(z + 0.8) * 0.26, U = (x, z) => 4.25 - Math.abs(z + 1) * 0.22, m = { br, t: 0.28, un: 0xe4e2dc };
    anVk(g, [[6.7, -2.1], [-7.7, -2.1], [-7.7, 3.9], [-7.7, 6.3], [-3, 6.3], [-3, 8.8], [6.7, 8.8], [6.7, 3.9]], -6, (x, z) => Y(x, z) - 0.25, w); anPlatte(g, [[7.2, -2.8], [-8.3, -2.8], [-8.3, 3.9], [7.2, 3.9]], Y, d, { ...m, ohne: [2] }); anPlatte(g, [[7.2, 3.9], [-8.3, 3.9], [-8.3, 9.5], [7.2, 9.5]], Y, d, { ...m, ohne: [0] });
    anVk(g, [[13.6, -4.5], [6.6, -4.5], [6.6, 3], [13.6, 3], [13.6, -0.8]], -6, (x, z) => Z(x, z) - 0.25, w); anPlatte(g, [[14.1, -5], [6.9, -5], [6.9, -0.8], [14.1, -0.8]], Z, d, { ...m, ohne: [2] }); anPlatte(g, [[14.1, -0.8], [6.9, -0.8], [6.9, 3.5], [14.1, 3.5]], Z, d, { ...m, ohne: [0] });
    Q(-11.4, -7.7, -6, 3.2, -4.2, 1, w, MT.PLASTER); anPlatte(g, [[-7.8, -4.8], [-12, -4.8], [-12, -1], [-7.8, -1]], U, d, { ...m, ohne: [2] }); anPlatte(g, [[-7.8, -1], [-12, -1], [-12, 1.5], [-7.8, 1.5]], U, d, { ...m, ohne: [0] });
    for (let k = 0; k < 5; k++) anSf(g, -6.9, 1.68, 8, 4.35 + k * 1.02, 0.72, 1, Y, { c: 0x2b3543, ra: 0x59636c, fu: 0.03 });
    // Balkon
    Q(-8.2, -3, 0.55, 0.78, 6.3, 9.2, 0xd9dcdc); for (const [x, z] of [[-8, 9], [-3.2, 9], [-8, 6.6]]) Q(x - 0.09, x + 0.09, -6, x < -7 ? 3.6 : 0.6, z - 0.09, z + 0.09, 0xf0f1ef, MT.PLAIN, B, false); B.mt(MT.GLAS); for (const [a, b] of [[[-8.2, 9.2], [-3, 9.2]], [[-8.2, 6.3], [-8.2, 9.2]]]) { const P = [g.w3(a[0], 0.8, a[1]), g.w3(b[0], 0.8, b[1]), g.w3(b[0], 1.7, b[1]), g.w3(a[0], 1.7, a[1])]; h.fl(B, P, 0x9cc4d6); h.fl(B, P.slice().reverse(), 0x9cc4d6); } B.mt(MT.PLAIN); Q(-8.24, -3, 1.7, 1.76, 9.17, 9.23, 0xb4bcc0); Q(-8.24, -8.17, 1.7, 1.76, 6.3, 9.2, 0xb4bcc0);
    // Fenster und Türen
    const l = g.teil(-5.35, 2.1, 4.7, 8.4, 9, 9), r = g.teil(1.85, 3.35, 9.7, 10.9, 9, 9), s = g.teil(10.1, -0.75, 7, 7.5, 9, 9); l.fe(0, [-0.6], 0.85, 2.4, 2.2, { ...f, n: 3 }); l.fe(0, [1.6], 0.85, 0.9, 2.2, { ...f, n: 1 }); l.fe(0, [0], -2, 3, 2, { ...f, n: 3 }); r.fe(0, [-2.6], 1.6, 1.8, 1.3, f); r.fe(0, [2.1], 1.3, 1.9, 1.6, f); r.B.mt(MT.PLAIN); r.ka(B, 0, 2.1, 2, 1.8, 0.95, 0.1, 0.16, 0xf0f0ee); r.fe(0, [-2], -2.05, 1.7, 2, f); r.fe(0, [2.6], -1.6, 1.2, 1.4, f);
    r.fe(2, [-1.6], 0.8, 1, 2.2, { ...f, n: 1 }); r.fe(2, [0.6], 1.6, 1.1, 1.4, { ...f, n: 1 }); r.to(2, 0.4, 1, 2.1, 0xa3242a, { y: -2.1, m: MT.PLAIN }); s.fe(0, [-0.4], 1.5, 1.7, 1.4, f); s.fe(0, [-2.2, 0.2], -1.5, 1.1, 1.2, { ...f, n: 1 }); s.to(0, 2.2, 1.1, 2.1, 0x3b4046, { y: -2.1, m: MT.PLAIN }); s.fe(2, [-1.8], -0.6, 0.5, 0.7, { ...f, n: 1 }); s.fe(1, [-1.6, 1.4], 1.7, 1.3, 1.1, f); r.fe(1, [-3, 3.2], 1.7, 1.4, 1.2, f); r.to(1, 0.2, 1.2, 2.2, 0x3b4046, { y: 0.6, gl: 1 }); g.teil(-9.55, -1.6, 3.7, 5.2, 9, 9).to(1, 0, 2.6, 2.2, 0xd9dbd9, { y: 0.55, m: MT.PLAIN });
    { const q = g.w3(-2.6, 0, 2.6); B.mt(MT.PLAIN).cyl(0.2, 0.2, 1.2, 8, q[0], 5.1, q[2], 0x9aa3a7); B.cyl(0.32, 0.32, 0.12, 8, q[0], 6.35, q[2], 0xb9c0c3); }
    // Becken mit Plattenrand, roter Schuppen
    { const y = -1.95; Q(-8.6, 3, -6, y, 11.4, 17.8, 0xcfc8bb); anP(g, -8.5, 2.9, 11.5, 17.7, y + 0.02, 0xd9d2c5); Q(-6.6, 2, -6, y + 0.12, 12.4, 16.4, 0xe9e6de); anP(g, -6.4, 1.8, 12.6, 16.2, y + 0.14, 0x86b6da, B, MT.PLAIN); } Q(-14.6, -11, -6, 0.1, 13.6, 16.6, 0xa02a2a, MT.BOARD); anPlatte(g, [[-10.5, 13.2], [-15, 13.2], [-15, 15.1], [-10.5, 15.1]], (x, z) => 0.95 - Math.abs(z - 15.1) * 0.4, d, { ohne: [2], t: 0.14 }); anPlatte(g, [[-10.5, 15.1], [-15, 15.1], [-15, 17], [-10.5, 17]], (x, z) => 0.95 - Math.abs(z - 15.1) * 0.4, d, { ohne: [0], t: 0.14 }); return h.fertig();
  },
  iw0_f() { // Terrassenhaus mit fünf zurückgestaffelten Geschossen über dem Sockel: zwei weiße Flügel mit grauen Brüstungen, dazwischen die Treppe unter Glas (+z = talwärts, oben an der Straße ein Geschoss)
    const h = an('iw0_f', 4), B = h.B, w = 0xf4f5f6, gr = 0x59616c, gd = 0x3c424b, f = { f: 0x23272c, si: 0, r: 1 }, Q = (...a) => anQ(h, ...a), GR = [0x4f7238, 0x6f8440, 0x3f6233, 0x6d5a44], H = [2.8, 5.55, 8.3, 11.05, 13.8], D = 16.5;
    [[-14, -1.2, 19.7], [2.6, 13.9, 18.9]].forEach(([x0, x1, z0], s) => {
      const Z = [0, 1, 2, 3, 4, 5].map((i) => z0 - i * 5.2), m = (x0 + x1) / 2, sd = s ? 2 : 3, ax = s ? x1 : x0, U = h.teil(m, 0, x1 - x0, 2, 9, 9);
      // Sockel mit Lüftungsbändern und offener Einfahrt
      Q(x0, x1, -4, H[0], -19.6, z0 - 0.5, w, MT.PLASTER); const S = h.teil(m, z0 - 1.5, x1 - x0, 2, 9, 9); for (const u of s ? [-3.6, 0, 3.6] : [1, 4.3]) { B.mt(MT.PLAIN); S.wf(B, 0, [[u - 1.4, 1.1], [u + 1.4, 1.1], [u + 1.4, 1.95], [u - 1.4, 1.95]], 0.03, 0x2b2f34); for (let k = 0; k < 4; k++) S.ka(B, 0, u, 1.16 + k * 0.2, 2.8, 0.07, 0.03, 0.09, 0xe6e8ea); }
      if (!s) { B.mt(MT.PLAIN); S.wf(B, 0, [[-4.4, 0], [-1, 0], [-1, 2.3], [-4.4, 2.3]], 0.03, 0x35393d); S.to(0, -5.3, 0.95, 2.1, 0x8d949b, { m: MT.PLAIN }); }
      for (let i = 0; i < 5; i++) {
        const y = H[i], vo = Z[i + 1] + (i < 4 ? -0.9 : -0.6), za = Z[i], yo = i < 4 ? H[i + 1] : D;
        Q(x0, x1, y, yo, -19.6, vo, w, MT.PLASTER); anP(h, x0 + 0.15, x1 - 0.15, vo, za - 0.15, y + 0.03, 0xa9a49b);
        // graue Brüstung, vorn durchgehend und seitlich um die Ecke
        Q(x0 - 0.12, x1 + 0.12, y - 0.35, y + 0.95, za - 0.16, za + 0.12, i % 2 ? gd : gr); for (const x of [x0 - 0.12, x1 - 0.06]) Q(x, x + 0.18, y - 0.35, y + 0.95, vo + 0.1, za - 0.16, i % 2 ? gd : gr);
        for (let k = 1; k < 4; k++) { const x = lerp(x0, x1, k / 4); Q(x - 0.02, x + 0.02, y - 0.3, y + 0.92, za + 0.12, za + 0.135, 0x9aa1aa); }
        for (const x of [x0 + 0.1, x1 - 0.16]) { B.mt(MT.GLAS); Q(x, x + 0.06, y + 0.95, y + 2.1, vo + 0.05, vo + 1.7, 0xbcd0d4, MT.GLAS); }
        // Pflanzen hinter der Brüstung
        for (let k = 0; k < 9; k++) { const q = (k * 37 + i * 53 + s * 29) % 17 / 17; if (q < 0.3) continue; const x = x0 + 0.5 + k * (x1 - x0 - 1.4) / 9; Q(x, x + 1, y + 0.7, y + 1 + q * 0.6, za - 0.65, za - 0.17, GR[(k * 3 + i) % 4], MT.LAUB); }
        // Fensterfront zur Terrasse
        const t = h.teil(m, vo - 2, x1 - x0, 4, 9, 9), l = (x1 - x0) / 2; t.fe(0, [s ? -2.2 : 2.4], y + 0.06, 5, 2.25, { ...f, n: 4 }); t.fe(0, [s ? 2.9 : -2.2], y + 0.06, 2.4, 2.25, { ...f, n: 2 }); if (l > 6) t.fe(0, [-4.9], y + 0.85, 1.3, 1.35, f);
        if ((i + s * 2) % 3 === 0) { const c = i || s ? 0xe9e6de : 0xe2a53a, a = m - 4.4, b = m + 4.2, P = [h.w3(a, y + 2.1, vo + 2.6), h.w3(b, y + 2.1, vo + 2.6), h.w3(b, y + 2.6, vo + 0.05), h.w3(a, y + 2.6, vo + 0.05)]; B.mt(MT.PLAIN); h.fl(B, P, c); h.fl(B, P.slice().reverse(), c); }
        if ((i + s) % 2) anTisch(h, m + 2, y, za - 2.6, 0x8a6a4c); else anSchirm(h, m - 3, y, za - 2.4, 0xe9e4d8, i === 2);
        // Seitenwand: dunkle Fenster, mit dem Hang gestuft
        for (const d of [1.7, 4.3, 8.2, 11.4, 15]) { const z = vo - d, bo = 733.2 - 720.5 - Math.max(0, z + 12) * 0.5; if (z < -18.6 || y + 0.9 < bo) continue; U.fe(sd, [s ? -z : z], y + (d === 4.3 ? 1.25 : 0.95), d === 4.3 ? 0.8 : 1.15, d === 4.3 ? 0.75 : 1.2, f); }
        if (i) { const z = vo - 0.9; Q(s ? ax + 0.02 : ax - 0.12, s ? ax + 0.12 : ax - 0.02, H[i - 1], yo - 0.2, z - 0.05, z + 0.05, 0x8d949b); }
      }
      // Flachdach mit dunkler Kante, oben an der Straße kleine dunkle Fenster
      Q(x0 - 0.12, x1 + 0.12, D - 0.02, D + 0.22, -19.75, Z[5] + 0.3, 0x3a3f45); anP(h, x0 + 0.15, x1 - 0.15, -19.5, Z[5] + 0.05, D + 0.24, 0x8a8782, h.R, MT.KIES);
      const o = h.teil(m, -18.6, x1 - x0, 2, 9, 9); o.fe(1, s ? [-3.6, -0.4] : [-4.2, 0.6], 14.75, 1.5, 1.15, f); B.mt(MT.PLAIN); o.ka(B, 1, s ? -2 : -1.8, 12.4, 0.09, 4, 0.02, 0.1, 0x8d949b);
    });
    // Treppenhaus zwischen den Flügeln: gestufte Mitte mit hellem Glasdach, oben offener Eingang mit flachem Giebel und Stufen
    for (let i = 0; i < 5; i++) { const a = 13.6 - i * 5.2, b = i === 4 ? -15.5 : a - 5.2, y = H[i] + 1.5; Q(-1.2, 2.6, -4, y, b, a, w, MT.PLASTER); B.mt(MT.GLAS); h.fl(B, [h.w3(-1.2, y + 0.25, a), h.w3(2.6, y + 0.25, a), h.w3(2.6, y + 2.6, b), h.w3(-1.2, y + 2.6, b)], 0xd5e6e2); h.fl(B, [h.w3(-1.2, y, a), h.w3(2.6, y, a), h.w3(2.6, y + 0.25, a), h.w3(-1.2, y + 0.25, a)], 0xd5e6e2); B.mt(MT.PLAIN); }
    const E = h.teil(0.7, 12.6, 3.8, 2, 9, 9); E.to(0, 0, 1.9, 2.3, 0x2b3036, { m: MT.PLAIN, gl: 1 });
    for (let k = 0; k < 6; k++) Q(-1.1, 2.5, 11.5, 13.8 - k * 0.18, -15.5 - 1.2 - (k + 1) * 0.32, -15.5 - 1.2 - k * 0.32, 0xc3c1bb, MT.PLASTER); Q(-1.2, 2.6, 11.5, 13.8, -16.7, -15.5, 0xc3c1bb, MT.PLASTER);
    for (const q of [-1, 1]) { const P = [h.w3(0.7, 17.5, -20.6), h.w3(0.7, 17.5, -13), h.w3(0.7 + q * 3.4, 16.85, -13), h.w3(0.7 + q * 3.4, 16.85, -20.6)]; B.mt(MT.PLAIN); h.fl(B, P, 0xe4ece8); h.fl(B, P.slice().reverse(), 0xe4ece8); const e = [h.w3(0.7, 17.3, -20.62), h.w3(0.7, 17.52, -20.62), h.w3(0.7 + q * 3.4, 16.87, -20.62), h.w3(0.7 + q * 3.4, 16.65, -20.62)]; h.fl(B, q > 0 ? e : e.slice().reverse(), 0x9aa1a6); h.fl(B, q > 0 ? e.slice().reverse() : e, 0x9aa1a6); }
    for (const x of [-1, 2.4]) Q(x, x + 0.06, 13.8, 14.75, -17.9, -16.8, 0xaab0b5); return h.fertig();
  },
  iw8_f() { // Terrassenhaus am Hang: zwei Reihen gestufter Wohnungen mit einer Treppe dazwischen, jede mit Terrasse, Betonbrüstung und Pflanzen (+z = talwärts)
    const h = an('iw8_f', 9), g = h.teil(-0.55, -1.5, 1, 1, 1, 1), B = h.B, w = 0xf5f4f1, be = 0xb3afa8, f = { f: 0x33302e, si: 0, r: 1 }, Q = (...a) => anQ(g, ...a), GR = [0x4f7238, 0x64823c, 0x3f6233], MK = [0xe8dcc0, 0, 0xf0ead8, 0xd98a3a, 0];
    const H = [9.5, 6.7, 3.9, 1.1, -1.8], S = [[-8, 0.5, -17.8, [-5.3, -0.8, 3.8, 8.3, 12.8, 16.8]], [3.5, 10, -16, [-3.8, 1.1, 5.9, 10.1, 14.9, 19.7]]];
    S.forEach(([x0, x1, zb, F], s) => {
      Q(x0, x1, -9, 12.05, zb, F[0], w, MT.PLASTER);
      for (let i = 0; i < 5; i++) {
        const y = H[i], a = F[i], b = F[i + 1]; Q(x0, x1, -9, y, a, b, w, MT.PLASTER); anP(g, x0 + 0.2, x1 - 0.2, a, b - 0.2, y + 0.02, i % 2 ? 0xb7ab9c : s ? 0x8d8782 : 0xc08a6c);
        Q(x0, x1, y - 0.25, y + 0.85, b - 0.16, b + 0.12, be, MT.PLASTER); for (const x of [x0, x1 - 0.18]) Q(x, x + 0.18, y, y + 0.95, a, b, w, MT.PLASTER);
        for (let k = 0; k < 6; k++) { const q = (k * 37 + i * 53 + s * 29) % 17 / 17; if (q < 0.25) continue; const x = x0 + 0.5 + k * (x1 - x0 - 1) / 6; Q(x, x + 0.9, y + 0.6, y + 0.95 + q * 0.5, b - 0.55, b - 0.12, GR[(k + i) % 3], MT.LAUB); }
        const m = g.teil((x0 + x1) / 2, a - 2, x1 - x0, 4, 9, 9); m.fe(0, [s ? -0.6 : -1.2], y + 0.05, s ? 3.6 : 4.6, 2.25, { ...f, n: 4 }); m.fe(0, [s ? 2.3 : 2.9], y + 0.8, s ? 1 : 1.7, 1.5, f);
        const c = MK[(i + s * 3) % 5]; if (c) { const P = [g.w3(x0 + 0.6, y + 2.05, a + 2), g.w3(x1 - 0.6, y + 2.05, a + 2), g.w3(x1 - 0.6, y + 2.55, a + 0.05), g.w3(x0 + 0.6, y + 2.55, a + 0.05)]; B.mt(MT.PLAIN); h.fl(B, P, c); h.fl(B, P.slice().reverse(), c); }
        if ((i + s) % 2) anTisch(g, x0 + 2.6, y, a + 2.7, 0x8a6a4c); else anSchirm(g, x1 - 2.2, y, a + 2.6, s ? 0x9a86b0 : 0xe9e4d8, i === 3);
      }
      // Dach mit Kies und heller Kante
      Q(x0 - 0.12, x1 + 0.12, 12, 12.4, zb - 0.12, F[0] + 0.5, 0x8c8781); anP(g, x0 + 0.12, x1 - 0.12, zb + 0.12, F[0] + 0.26, 12.42, 0x6f6a69);
      // Fenster der Außenwand, mit dem Hang gestuft
      const u = g.teil((x0 + x1) / 2, 0, x1 - x0, 2, 9, 9), sd = s ? 2 : 3; for (let i = 0; i < 5; i++) for (const d of [1.6, 5, 8.4]) { const z = F[i] - d; if (z < zb + 1 || H[i] < 6.4 - (z + 17) * 0.36) continue; u.fe(sd, [s ? -z : z], H[i] + 0.95, d === 5 ? 0.7 : 1.1, d === 5 ? 0.8 : 1.35, { ...f, n: 1 }); }
    });
    Q(0.4, 3.6, -9, 12.05, -17, -8, w, MT.PLASTER); Q(0.4, 3.6, 12, 12.4, -17.1, -7.8, 0x8c8781); anP(g, 0.4, 3.6, -16.9, -8, 12.42, 0x6f6a69); Q(-2.2, -1.6, 12.4, 13, -16, -15.4, 0x5a5552);
    // Treppe in der Mitte
    for (let i = 0; i < 24; i++) { const z = -8 + i * 1.08, y = 6.7 - i * 0.355; Q(0.5, 3.5, -9, y, z, z + 1.1, 0xa8a39b, MT.PLASTER); } for (let i = 0; i < 5; i++) Q(1.9, 1.98, 5.5 - i * 1.8, 7 - i * 1.8, -5.5 + i * 5, -5.4 + i * 5, 0x4a4d50, MT.PLAIN, B, false);
    // Bergseite: Eingang und kleine Fenster
    const n = g.teil(-3.75, -7.8, 8.5, 20, 9, 9), o = g.teil(6.75, -6, 6.5, 20, 9, 9); n.fe(1, [-2.6, 0.2, 2.8], 10.4, 1.2, 1, f); o.fe(1, [-1.8, 1.6], 10.4, 1.2, 1, f); g.teil(2, -7, 3.2, 20, 9, 9).to(1, 0, 1.6, 2.3, 0x5a4030, { y: 9.2, gl: 1 });
    // Garagen vorn: unter den untersten Terrassen und in den beiden Flügeln mit begehbarem Dach
    const v = g.teil(-3.75, 14.8, 8.5, 4, 9, 9), e = g.teil(6.75, 17.7, 6.5, 4, 9, 9); for (const u of [-2.3, 1.6]) v.to(0, u, 2.6, 2.1, 0x7a7d80, { y: -4.75 }); for (const u of [-1.5, 1.5]) e.to(0, u, 2.6, 2.1, 0x7a7d80, { y: -4.75 });
    Q(10, 15.6, -9, -2.1, 13.6, 19.4, w, MT.PLASTER); Q(9.9, 15.75, -2.3, -1.85, 13.5, 19.55, be, MT.PLASTER); anP(g, 10.1, 15.5, 13.8, 19.2, -1.83, 0x8a8580); Q(11.4, 13.2, -1.83, -1.6, 15.2, 17.8, 0x2b3543); const q = g.teil(12.8, 16.5, 5.6, 5.8, 9, 9); for (const u of [-1.35, 1.35]) q.to(0, u, 2.4, 2.1, 0x7a7d80, { y: -4.75 });
    Q(-14.4, -8, -9, -2.1, 14.6, 20.8, w, MT.PLASTER); Q(-14.5, -7.9, -2.3, -1.85, 14.5, 20.95, be, MT.PLASTER); anP(g, -14.3, -8.1, 14.7, 20.7, -1.83, 0x9a9484); const p = g.teil(-11.2, 17.7, 6.4, 6.2, 9, 9); for (const u of [-1.5, 1.5]) p.to(0, u, 2.5, 2.1, 0x7a7d80, { y: -4.75 }); return h.fertig();
  },
  iw9_f() { // unterster Ifflinger Weg: steiles dunkles Dach mit zwei breiten Schleppgauben, tief über die Veranda gezogen, Glasdächer an beiden Enden, Flügel mit Pultdach zur Straße (+z = talwärts)
    const h = an('iw9_f', 5), g = h.teil(-1.7, -3, 1, 1, 1, 1), B = h.B, w = 0xf4f3ef, d = 0x625555, br = 0x4a342a, f = { f: 0x4a2f24, si: 0, r: 1 }, Q = (...a) => anQ(g, ...a), Y = (x, z) => (z < 1.9 ? 7.5 - (1.9 - z) * 1.1 : 7.5 - (z - 1.9) * 0.57), m = { br, t: 0.24 };
    anVk(g, [[6.2, -2], [-9.9, -2], [-9.9, 1.9], [-9.9, 7.4], [6.2, 7.4], [6.2, 1.9]], -5, (x, z) => Y(x, z) - 0.22, w); anPlatte(g, [[6.7, -2.6], [-10.5, -2.6], [-10.5, 1.9], [6.7, 1.9]], Y, d, { ...m, ohne: [2] }); anPlatte(g, [[6.7, 1.9], [-10.5, 1.9], [-10.5, 8.4], [6.7, 8.4]], Y, d, { ...m, ohne: [0, 2] }); anPlatte(g, [[2.4, 8.4], [-4.4, 8.4], [-4.4, 11.3], [2.4, 11.3]], Y, d, { ...m, ohne: [0] });
    // Schleppgauben
    for (const [a, b] of [[-7.6, -2], [-0.9, 4.9]]) { const D = (x, z) => 7.2 - (z - 2.4) * 0.24; anVk(g, [[b - 0.2, 2.6], [a + 0.2, 2.6], [a + 0.2, 6.9], [b - 0.2, 6.9]], 4, (x, z) => D(x, z) - 0.15, 0x5a4a44, { m: MT.PLASTER }); anPlatte(g, [[b, 2.4], [a, 2.4], [a, 7.4], [b, 7.4]], D, d, { ...m, t: 0.18 }); g.teil((a + b) / 2, 4.75, b - a - 0.4, 4.3, 9, 9).fe(0, [-1.7, 0, 1.7], 4.95, 1.5, 0.75, { ...f, n: 2 }); }
    // Glasdächer
    for (const [a, b, c] of [[-10.5, -4.4, 0xa9bcc6], [2.4, 6.7, 0xdde6e4]]) { B.mt(MT.GLAS); const P = [g.w3(a, Y(0, 11.3), 11.3), g.w3(b, Y(0, 11.3), 11.3), g.w3(b, Y(0, 8.4) - 0.05, 8.4), g.w3(a, Y(0, 8.4) - 0.05, 8.4)]; h.fl(B, P, c); h.fl(B, P.slice().reverse(), c); B.mt(MT.PLAIN); for (let i = 0; i <= 6; i++) { const x = lerp(a, b, i / 6); B.tube([g.w3(x, Y(0, 11.3) + 0.03, 11.3), g.w3(x, Y(0, 8.4), 8.4)], 0.05, 0xc9d0d2, 4); } }
    // Veranda aus Holz
    Q(-10.4, 6.6, -5, 0, 7.4, 10.9, 0xa3978a, MT.PLASTER); anP(g, -10.3, 6.5, 7.4, 10.8, 0.02, 0x9c8068); Q(-10.4, 6.6, 1.95, 2.15, 10.85, 11, br); for (let i = 0; i < 8; i++) { const x = -10.3 + i * 2.4; Q(x - 0.07, x + 0.07, 0, 2.1, 10.85, 10.99, br, MT.PLAIN, B, false); } Q(-10.4, 2.4, 0.1, 0.9, 10.9, 10.97, 0x6a4632, MT.BOARD); Q(2.4, 6.6, -1.8, 2, 10.9, 11, 0x8a5636, MT.BOARD); Q(6.55, 6.65, -1.8, 2, 8, 11, 0x8a5636, MT.BOARD); Q(-9.8, -4.6, 0.9, 1.6, 10.5, 10.85, 0x4f7238, MT.LAUB);
    const s = g.teil(-1.85, 2.7, 16.1, 9.4, 9, 9); s.fe(0, [-5.6, -1.4, 3], 0.05, 3, 2.2, { ...f, n: 3 }); s.fe(3, [-1.6, 1.6], 1.2, 1.2, 1.2, f); s.fe(3, [0], 4.6, 1.3, 1.2, f); s.fe(1, [-3, 2], 1.4, 1, 0.8, f);
    // Flügel mit Pultdach
    const Z = (x) => 7.55 - (x - 4.3) * 0.56; anVk(g, [[13.4, -5.2], [4.6, -5.2], [4.6, 1.2], [13.4, 1.2]], -5, (x) => Z(x) - 0.22, w); anPlatte(g, [[14, -5.7], [4.3, -5.7], [4.3, 1.6], [14, 1.6]], (x) => Z(x), d, m); const a = g.teil(9, -2, 8.8, 6.4, 9, 9); a.fe(0, [-0.6, 0.8], 3.5, 0.95, 0.6, { ...f, n: 2 }); a.to(0, -0.7, 1, 2.1, 0x6a3226, { y: 0.1 }); a.fe(0, [0.9], 1.1, 0.7, 0.7, { ...f, n: 1 }); a.fe(1, [2.4, -0.6], 1.6, 1.2, 1.1, f); a.fe(1, [2.6], 4.2, 1.1, 1, f); a.to(2, 0, 2.6, 2.1, 0x5a3a2a, { y: 0.4 });
    Q(-1.9, -1.2, 5.6, 8.3, 1.5, 2.2, 0x6a5650, MT.PLASTER); Q(-2, -1.1, 8.3, 8.4, 1.4, 2.3, 0x8f9699); return h.fertig();
  },
};
// Fernmodelle (siehe fridFern): Dach d, Farbe rc, Wand w
const ANLAGEN_FERN = (() => {
  const P = MT.PLATZ, M = MT.METAL, B = MT.BOARD;
  return {
    schule_f: { d: P, rc: 0xe0e2e4, w: 0xa96a3f, m: B }, pav_f: { d: P, rc: AN.kiesd, w: 0x5f5953, m: B }, pavb_f: { of: 1, d: P, rc: 0x625e5b, w: 0x4d4843, m: B, L: 27, T: 25, e: 5.8, f: 5.9, tief: 3, q: [[13, 3, 14, 20, 3.2, 3.3], [-1, -14.5, 24, 12, 3.2, 3.3]] }, sport_f: { of: 1, d: P, rc: 0xc6cac9, w: 0xc9c5bc, e: 7.8, f: 7.9, q: [[6, -21.5, 54, 9.5, 5, 5.1]] }, klub_f: { d: P, rc: 0x6b7f94, w: 0xf2efe8, L: 28.5, T: 13, cz: -2.25, e: 3.3, f: 5.3, q: [[8.1, 6.5, 12.4, 4.5, 3.1, 3.3], [-7.9, 6.4, 12.6, 4.3, 3.2, 3.3]] },
    bad_f: { d: P, rc: 0x6d6a66, w: 0x7c5b44, m: B }, becken_f: { d: P, rc: 0x4fbfdd, w: AN.beton }, tennis_f: { d: P, rc: AN.asche, w: AN.beton }, tennisb_f: { d: P, rc: 0xa9ab78, w: AN.beton }, spiel_f: { d: P, rc: AN.rot, w: AN.beton, L: 28, T: 15.5, cx: 0.5, cz: 17 }, lauf_f: { d: P, rc: AN.rot, w: AN.beton },
    fest_f: { of: 1, d: P, rc: 0x5f4b45, w: AN.weiss, q: [[1.75, 13.9, 22.5, 7, 3.1, 3.2], [-13.5, 13.7, 2.7, 2.7, 13.8, 13.9]] }, schuppen_f: { d: P, rc: 0x8b9197, w: 0xd9d4c4 }, steg_f: { of: 1, d: MT.ROOF_R, w: 0x8a5a38, m: B, T: 4, e: 4.4, f: 6.1, tief: -0.6 }, feuer_f: { d: P, rc: 0x50545b, w: 0xe9e7e0, L: 40, T: 17.5, cx: -8, cz: -12, q: [[-1, 10, 22, 18, 5.6, 7.2], [17, 20, 22, 11, 4.6, 6]] },
    saege_f: { of: 1, d: P, rc: 0x74594f, w: 0x5a463a, m: B }, saegeb_f: { of: 1, d: P, rc: 0x96644e, w: 0x6d523f, m: B, L: 24, T: 14, cx: -9, cz: -3, q: [[7, -3, 19, 16, 7, 7.2]] }, saegec_f: { of: 1, d: P, rc: 0x8f7058, w: 0x6d5a4c, m: B }, kraft_f: { d: MT.DACH, rc: 0xc0603a, w: 0xf1e8bd, walm: 1 }, waerter_f: { rc: 0xa8948c, w: 0xe9dcaa, m: MT.BOARD, s: 2.2, k: 0xbfa67e, km: MT.STONE, d: MT.ROOF_R }, gans_f: { d: MT.DACH, rc: 0x8f979a, w: 0xb9b4a6, m: MT.STONE, walm: 1 }, trafo_f: { d: P, rc: 0x4f4d49, w: AN.weiss },
    hama_f: { of: 1, d: P, rc: 0xf0f1f0, w: 0xe4e8e0, m: M, L: 46, T: 19, cz: -9, e: 21.6, f: 21.7, q: [[1, 10, 44, 19, 8, 8.1]] }, hamb_f: { of: 1, d: P, rc: 0xa98f86, w: 0xb8aca0, e: 5.6, f: 7.6 }, hamc_f: { of: 1, d: P, rc: 0x6f6c69, w: 0x9dbb94, m: M }, hamd_f: { d: P, rc: 0x93b08e, w: 0xa9adac }, hame_f: { of: 1, d: P, rc: 0x80524a, w: 0xc4c8bc, m: M },
    fabrik_f: { d: P, rc: 0x4d535a, w: 0xe9ebec, L: 79, T: 58.8, cx: -7, cz: -9.9, e: 6.2, f: 8, q: [[-20, 29.6, 53, 19.6, 9, 11.2], [40.5, 0, 12, 77, 7, 7.1]] }, buero_f: { d: P, rc: 0x9db0bf, w: 0xf3f4f1, L: 44, T: 25, cz: 1.5, e: 10.4, f: 12.6, q: [[-1, -17.5, 38, 17, 4, 4.1], [0, 15, 9, 9, 13, 14]] },
    schrein_f: { of: 1, d: P, rc: 0x46505a, w: 0xb4b9bc, m: B, q: [[18.3, 4, 10.7, 11, 3.8, 4.2]] }, bang_f: { of: 1, d: P, rc: 0x54565a, w: 0xe6e6e4, L: 18.6, T: 9.4, cx: -3.7, cz: 4.6, e: 6.4, f: 7.6, q: [[4.4, -5.45, 8.3, 11.6, 5.1, 6.1, 1], [10, -4.1, 6, 10, 2.8, 2.9]] },
    barba_f: { d: P, rc: 0x4d6590, w: 0x966a4e, m: B, T: 7.75, cz: -6, e: 5.95, f: 6.95, q: [[-2.1, 6.9, 7.7, 6, 2.7, 2.8], [-4.2, 0.9, 3.4, 6, 2.7, 2.8]] }, barbb_f: { d: P, rc: 0x5f6972, w: 0xf2f2ef, T: 8, e: 5.4, f: 5.9 }, barbc_f: { d: P, rc: 0x6d7278, w: 0xf4f4f1, e: 5.4, f: 6 }, barbi_f: { d: P, rc: 0x4a5056, w: 0xf4f4f1, q: [[-8.1, 0.4, 4.4, 9, 2.4, 2.5]] }, barbh_f: { of: 1, d: P, rc: 0x4b5562, w: 0xa58160, m: B, e: 3.1, f: 3.5 }, barbd_f: { d: P, rc: 0x4a6089, w: 0xb9693f, m: B, L: 11.4, T: 8.7, cx: 3.65, e: 6.4, f: 7.75, q: [[-5.7, -1.45, 7.3, 5.9, 2.8, 2.9]] }, barbe_f: { d: P, rc: 0x71675f, w: 0xa87350, m: B, e: 6, f: 6.8 },
    barbf_f: { d: P, rc: 0x51484a, w: 0xf3f4f2, L: 7.75, T: 11.1, cx: -7.18, e: 5.5, f: 7.6, q: [[7.18, 0, 7.75, 11.1, 5.5, 7.6], [0, -0.3, 6.7, 9.6, 2.9, 3]] }, barbg_f: { d: P, rc: 0x8b8a48, w: 0xb25c38, m: B, L: 13, T: 7, cz: 2.5, e: 4.8, f: 4.9, q: [[-2.05, -4.45, 6.1, 6.9, 1.3, 1.4]] },
    hilf_f: { leer: 1 },
    // Ifflinger Weg
    iw9_f: { of: 1, d: MT.DACH, rc: 0x625555, w: 0xf4f3ef, L: 16.6, T: 13.2, cx: -3.6, cz: 1.4, e: 2.7, f: 7.4, q: [[7.3, -5, 8.8, 6.4, 4, 6]] },
    iw0_f: { of: 1, d: P, rc: 0x8a8782, w: 0xf4f5f6, L: 27.9, T: 12.4, cx: 0, cz: -13.4, e: 16.5, f: 16.6, tief: 4, q: [[-7.6, 11.0, 12.8, 5.2, 5.55, 5.6], [-7.6, 5.8, 12.8, 5.2, 8.3, 8.350000000000001], [-7.6, 0.6, 12.8, 5.2, 11.05, 11.100000000000001], [-7.6, -4.6, 12.8, 5.2, 13.8, 13.850000000000001], [-7.6, 16.4, 12.8, 5.6, 3.6, 3.65], [8.25, 10.2, 11.3, 5.2, 5.55, 5.6], [8.25, 5.0, 11.3, 5.2, 8.3, 8.350000000000001], [8.25, -0.2, 11.3, 5.2, 11.05, 11.100000000000001], [8.25, -5.4, 11.3, 5.2, 13.8, 13.850000000000001], [8.25, 15.6, 11.3, 5.6, 3.6, 3.65]] },
    iw8_f: { of: 1, d: P, rc: 0x6f6a69, w: 0xf5f4f1, L: 18, T: 13, cx: 0.45, cz: -12.6, e: 12.3, f: 12.4, tief: 9, q: [[-4.30, -4.55, 8.5, 4.5, 9.5, 9.55], [-4.30, 0.00, 8.5, 4.6, 6.7, 6.75], [-4.30, 4.55, 8.5, 4.5, 3.9, 3.95], [-4.30, 9.05, 8.5, 4.5, 1.1, 1.15], [6.20, -2.85, 6.5, 4.9, 9.5, 9.55], [6.20, 2.00, 6.5, 4.8, 6.7, 6.75], [6.20, 6.50, 6.5, 4.2, 3.9, 3.95], [6.20, 11.00, 6.5, 4.8, 1.1, 1.15], [0.05, 15.00, 30.0, 5.8, -1.8, -1.75]] },
    iw1_f: { of: 1, d: MT.DACH, rc: 0x6c625b, w: 0xf4f3ef, L: 14.4, T: 8, cz: -1.35, e: 4.6, f: 6, q: [[4.2, 3.9, 5.9, 3, 4.3, 4.4], [-8.85, -3.95, 3.5, 4, 3.3, 4]] }, iw2_f: { of: 1, d: P, rc: 0xc9d3d9, w: 0xf3f1ea, L: 13.2, T: 9, cx: 1.05, cz: 0.05, e: 6.2, f: 6.3, q: [[-7.7, 0.2, 4.6, 8.4, 3.7, 3.8], [7.1, 8.4, 5.8, 8, 2.6, 2.7]] }, iw3_f: { of: 1, d: P, rc: 0x6b625c, w: 0xf4f3ef, L: 13, T: 9, e: 3.8, f: 4.1 }, iw4_f: { of: 1, d: P, rc: 0x7d8a6c, w: 0xf3f3f0, e: 7.7, f: 7.8 },
    iw5_f: { of: 1, d: MT.DACH, rc: 0x71645d, w: 0xf4f3ef, L: 12.2, T: 11.1, cx: -4, cz: -3.7, e: 3.1, f: 4.7, q: [[4, 5.6, 12.4, 6.6, 1.2, 2.8], [6.2, -3.75, 7.9, 9, 1.5, 1.6]] }, iw6_f: { of: 1, d: MT.DACH, rc: 0x71645d, w: 0xf4f3ef, L: 12.8, T: 12.4, cx: -5.4, cz: -3.7, e: 3.5, f: 5.3, q: [[5.1, 4, 13.5, 10.8, 2.3, 3.9]] }, iw7_f: { of: 1, d: MT.DACH, rc: 0x4b4c4f, w: 0xf5f5f3, L: 14.4, T: 10.9, cx: -1.7, cz: 1.15, e: 3.9, f: 5.5, q: [[8.9, -2.95, 7, 7.5, 3, 4]] },
    kreuz_f: { of: 1, d: P, rc: 0x5a4f50, w: 0xe6e1d6, e: 5.4, f: 6.4, q: [[-6.9, 5.5, 4.6, 4.4, 11.3, 11.4]] }, bergg_f: { d: MT.ROOF_R, w: 0xf3f0e8, L: 15, T: 18, cx: -6.6, cz: 4.4, e: 5.4, f: 10.6, q: [[7, 6, 13, 20, 3.5, 3.6], [2.2, -12, 23, 14.6, 3.6, 3.7]] }, bergh_f: { d: MT.ROOF_R, w: 0xe9cf98 },
    matth_f: { of: 1, d: MT.ROOF_R, w: 0xeeebe2, L: 5.6, T: 7.3, cx: 0.8, cz: -0.4, e: 3.4, f: 4.6, q: [[-1.3, 2.1, 3.8, 5, 2.9, 3.6]] }, tank_f: { of: 1, d: P, rc: 0xf2f3f2, w: 0xf4f4f2, L: 12, T: 7.4, cx: 1.1, cz: -3.2, e: 4.9, f: 5, tief: -4.3, q: [[1.2, 4.4, 7, 6, 4.5, 5.4], [-6.8, 3.2, 7.6, 6.2, 5, 5.1]] }, oel_f: { of: 1, d: MT.ROOF_R, w: 0xe8a877 },
    tor_f: { of: 1, d: P, rc: 0x6e6050, w: 0xc9c2b4, T: 4.4 }, licht_f: { of: 1, d: P, rc: 0x6e655a, w: 0xb9b0a2 }, buehne_f: { of: 1, d: P, rc: 0x6e6050, w: 0x7a5b40, L: 6, T: 4.4, cx: 4, cz: 1.6, e: 5.7, f: 7.7 }, hut_f: { of: 1, d: P, rc: 0x6e6050, w: 0xefece4 }, schlossh_f: { leer: 1 },
    knopf_f: { of: 1, d: P, rc: 0x8d9598, w: 0xe9ebe8, L: 14, T: 21, cx: 4, cz: -11, e: 7.4, f: 7.8, q: [[-12, 2, 20, 26, 6.2, 6.3], [4.5, 20, 17, 15, 5, 5.1], [12.5, 4, 11, 11, 3.9, 4], [15, -9, 3, 24, 4, 4.1]] },
  };
})();
