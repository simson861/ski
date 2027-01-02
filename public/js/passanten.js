'use strict';
// Modelle für den Verkehr beim Fahren (verkehr.js, seit 3.40.0): Linienbus und Fußgänger. Ohne Marken; die Maße sind die üblicher Busse und
// Erwachsener. Nur Geometrie, nichts davon braucht S3 (model-check baut sie ohne Bild)

// ---------- Linienbus ----------
// 12 m, Niederflur, fährt nach +x, Türen rechts (+z), Räder auf y = 0. Stufen: 0 nah (Räder einzeln als rad, um die Nabe), 1 mittel (mit Rädern).
// Gibt wie makeAuto lack (weiß, je Bus eingefärbt) und rest zurück
const BUS = { x: [-6, 6], ax: [-2.62, 3.28], W: 1.275, H: 3.05, r: 0.48, tuer: [[4.05, 5.35], [0.2, 1.5]] };
// Punktschrift der Zielanzeige, fünf mal sieben Lampen
const BUS_SCHRIFT = { 7: '11111000010001000100010000100001000', B: '11110100011000111110100011000111110', A: '01110100011000111111100011000110001', H: '10001100011000111111100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', F: '11111100001000011110100001000010000' };
function busRad(nah) { // linkes Rad um seine Nabe, außen = +z
  const B = new GB(), n = nah ? 28 : 12, q = new THREE.Matrix4().makeRotationX(Math.PI / 2), SW = 0x141518, FE = 0xa9b0b6, r = BUS.r;
  B.lathe([[r * 0.6, -0.14], [r * 0.93, -0.14], [r, -0.1], [r, 0.1], [r * 0.93, 0.14], [r * 0.62, 0.145], [r * 0.6, 0.11]], n, SW, q);
  B.lathe([[r * 0.61, 0.13], [r * 0.56, 0.09], [r * 0.5, 0.0], [r * 0.3, -0.02], [r * 0.27, 0.07], [r * 0.2, 0.12], [0.001, 0.125]], n, FE, q);
  if (nah) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28319; B.round(new THREE.CylinderGeometry(0.014, 0.014, 0.04, 6), 0x6f767c, new THREE.Matrix4().makeTranslation(Math.cos(a) * r * 0.39, Math.sin(a) * r * 0.39, 0.005).multiply(q)); B.round(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8), 0x1b1d20, new THREE.Matrix4().makeTranslation(Math.cos(a + 0.31) * r * 0.44, Math.sin(a + 0.31) * r * 0.44, -0.004).multiply(q)); }
  return B.build();
}
function makeLinienbus(stufe = 0) {
  const nah = stufe === 0, B = new Blech(), [x0, x1] = BUS.x, W = BUS.W, WS = 0xffffff, SW = 0x15171a, GR = 0x2a2e33, GL = 0x0d1318, LA = MT.AUTOLACK, AG = MT.AUTOGLAS, R = BUS.r + 0.09, u0 = 0.3, TO = 2.86;
  const lin = (P, x) => { for (let i = 1; i < P.length; i++) if (x <= P[i][0] || i === P.length - 1) return lerp(P[i - 1][1], P[i][1], clamp((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), 0, 1)); };
  const bug = (y) => x1 - lin([[0.3, 0.07], [0.55, 0], [1.05, 0.02], [1.8, 0.07], [2.45, 0.17], [TO, 0.3]], y), heck = (y) => x0 + lin([[0.3, 0.06], [0.6, 0], [1.6, 0.01], [2.5, 0.06], [TO, 0.14]], y), breit = (y) => W * lin([[0.3, 0.985], [0.6, 1], [1.1, 1], [2.45, 0.978], [TO, 0.945]], y);
  const T = nah ? [0, 0.3, 0.56, 0.74, 0.87, 0.95, 1] : [0, 0.56, 0.87, 1], ecke = (t, a) => 0.04 * t * t + a * Math.pow(Math.max(0, (t - 0.55) / 0.45), 2.3), BU = 0.4, HE = 0.24;
  const S = T.map((t) => ({ b: 1, t })), bogen = (c) => { const n = nah ? 12 : 6; S.push({ x: c + R, u: u0 }); for (let i = 0; i <= n; i++) { const w = Math.PI * i / n; S.push({ x: c + Math.cos(w) * R, u: BUS.r + Math.sin(w) * R }); } S.push({ x: c - R, u: u0 }); };
  const [t1, t2] = BUS.tuer; for (const x of [t1[1], (t1[0] + t1[1]) / 2, t1[0]]) S.push({ x, u: u0 }); bogen(BUS.ax[1]); for (const x of [t2[1], (t2[0] + t2[1]) / 2, t2[0], -1.0]) S.push({ x, u: u0 }); bogen(BUS.ax[0]); for (const x of [-3.7, -4.8]) S.push({ x, u: u0 }); for (const t of [...T].reverse()) S.push({ b: -1, t });
  const punkt = (s, y) => s.b === 1 ? [bug(y) - ecke(s.t, BU), y, s.t * breit(y)] : s.b === -1 ? [heck(y) + ecke(s.t, HE), y, s.t * breit(y)] : [s.x, y, breit(y)];
  const Y = [u0, 0.55, 0.62, 0.84, 1.04, 1.12, 2.4, 2.46, 2.7, TO], tuer = (x) => BUS.tuer.some(([a, b]) => x > a && x < b);
  const belag = (s, n, y, v) => {
    const t = s.b && n.b ? (s.t + n.t) / 2 : 1;
    if (s.b === 1 && n.b === 1) { if (y > 1.04 && y < 2.46) return [GL, AG, 0]; if (y > 2.46 && y < 2.7) return [0x0a0b0d, AG, 0]; if (y > 0.62 && y < 0.84 && t > 0.56) return [0x20262b, AG, 0]; if (y < 0.55) return [GR, 0, 0]; return [WS, LA, 1]; }
    if (s.b === -1 && n.b === -1) { if (y > 1.12 && y < 2.4 && t < 0.87) return [GL, AG, 0]; if (y > 0.62 && y < 1.04 && t > 0.74) return [0x8f1014, AG, 0]; if (y < 0.55) return [GR, 0, 0]; return [WS, LA, 1]; }
    const x = ((s.x ?? (s.b === 1 ? 5.6 : -5.76)) + (n.x ?? (n.b === -1 ? -5.76 : 5.6))) / 2; if (v > 0 && tuer(x) && y > 0.55 && y < 2.46) return [GL, AG, 0]; if (y > 1.12 && y < 2.4) return [GL, AG, 0]; if (y < 0.55) return [GR, 0, 0]; return [WS, LA, 1];
  };
  for (const v of [-1, 1]) {
    const M = (p) => [p[0], p[1], p[2] * v];
    for (let i = 0; i < S.length - 1; i++) { const s = S[i], n = S[i + 1]; for (let j = 0; j < Y.length - 1; j++) { const a = clamp(Y[j], s.u || u0, TO), b = clamp(Y[j + 1], s.u || u0, TO), c = clamp(Y[j + 1], n.u || u0, TO), d = clamp(Y[j], n.u || u0, TO), [f, m, l] = belag(s, n, (Y[j] + Y[j + 1]) / 2, v); B.q(M(punkt(s, a)), M(punkt(s, b)), M(punkt(n, c)), M(punkt(n, d)), f, m, l, s.b && n.b ? [s.b, 0, s.t * v] : [0, 0, v]); } }
    for (const c of BUS.ax) { const n = nah ? 12 : 6; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, P = (w, z) => [c + Math.cos(w) * R, BUS.r + Math.sin(w) * R, z * v], m = (a + b) / 2; B.q(P(a, W), P(b, W), P(b, W - 0.42), P(a, W - 0.42), 0x0c0d0f, 0, 0, [-Math.cos(m), -Math.sin(m), 0]); B.q([c, BUS.r, (W - 0.41) * v], P(a, W - 0.41), P(b, W - 0.41), [c, BUS.r, (W - 0.41) * v], 0x0c0d0f, 0, 0, [0, 0, v]); } B.q([c - R, u0, (W - 0.41) * v], [c + R, u0, (W - 0.41) * v], [c + R, BUS.r, (W - 0.41) * v], [c - R, BUS.r, (W - 0.41) * v], 0x0c0d0f, 0, 0, [0, 0, v]); }
  }
  // Dach: quer gewölbt, vorn und hinten abfallend; Boden
  const QQ = [...T.slice(1).reverse().map((t) => -t), ...T], woelb = (q) => TO + (BUS.H - TO) * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 3)), XS = [0, 0.12, 0.45, 0.55, 0.9, 1];
  const dach = (k, q) => { const a = Math.abs(q), xa = bug(TO) - ecke(a, BU), xb = heck(TO) + ecke(a, HE), z = q * breit(TO), f = [0, 0.62, 1, 1, 0.7, 0][k], x = k === 0 ? xa : k === 5 ? xb : k === 1 ? xa - 0.14 : k === 4 ? xb + 0.12 : k === 2 ? 5.0 : -5.3; return [x, lerp(TO, woelb(q), f), z]; };
  for (let k = 0; k < XS.length - 1; k++) for (let j = 0; j < QQ.length - 1; j++) B.q(dach(k, QQ[j]), dach(k + 1, QQ[j]), dach(k + 1, QQ[j + 1]), dach(k, QQ[j + 1]), WS, LA, 1, [0, 1, 0]);
  B.q([x0 + 0.1, u0, -W * 0.98], [x1 - 0.3, u0, -W * 0.98], [x1 - 0.3, u0, W * 0.98], [x0 + 0.1, u0, W * 0.98], 0x0c0d0f, 0, 0, [0, -1, 0]);
  // flache Aufbauten: Klimagerät und Batteriekasten mit schrägen Flanken
  const buckel = (a, b, w, y0, y1, f, l) => { const e = 0.16, P = [[a, y0, -w], [b, y0, -w], [b, y0, w], [a, y0, w]], Q = [[a + e, y1, -w + e], [b - e, y1, -w + e], [b - e, y1, w - e], [a + e, y1, w - e]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.q(P[i], P[j], Q[j], Q[i], f, l ? LA : 0, l, [[0, 0.3, -1], [1, 0.3, 0], [0, 0.3, 1], [-1, 0.3, 0]][i]); } B.q(...Q, f, l ? LA : 0, l, [0, 1, 0]); };
  buckel(-0.9, 1.9, 0.82, 2.98, 3.27, WS, 1); buckel(-4.9, -2.6, 0.9, 2.98, 3.24, WS, 1); if (nah) for (const x of [0, 1]) B.q([x - 0.35, 3.274, -0.34], [x + 0.35, 3.274, -0.34], [x + 0.35, 3.274, 0.34], [x - 0.35, 3.274, 0.34], 0x1b1e22, 0, 0, [0, 1, 0]);
  const kasten = (x, y, z, a, h, t, f, m = 0, l = 0) => { const P = (i, j, k) => [x + i * a / 2, y + j * h / 2, z + k * t / 2]; for (const s of [-1, 1]) { B.q(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), f, m, l, [s, 0, 0]); B.q(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), f, m, l, [0, s, 0]); B.q(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), f, m, l, [0, 0, s]); } };
  // flache Streifen knapp vor der Seitenwand, von (xa, ya) bis (xb, yb)
  const seite = (v, xa, ya, xb, yb, f, m = 0, d = 0.006) => B.q([xa, ya, (breit(ya) + d) * v], [xa, yb, (breit(yb) + d) * v], [xb, yb, (breit(yb) + d) * v], [xb, ya, (breit(ya) + d) * v], f, m, 0, [0, 0, v]);
  const vorn = (t, y, d) => { const p = punkt({ b: 1, t: Math.abs(t) }, y); return [p[0] + d, y, (p[2] + d * Math.abs(t)) * Math.sign(t || 1)]; }, hint = (t, y, d) => { const p = punkt({ b: -1, t: Math.abs(t) }, y); return [p[0] - d, y, (p[2] + d * Math.abs(t)) * Math.sign(t || 1)]; };
  for (const v of [-1, 1]) {
    for (const x of v > 0 ? [3.95, 1.56, 0.14, -1.25, -2.65, -4.05, -5.35] : [5.35, 3.95, 2.55, 1.15, -0.25, -1.65, -3.05, -4.45, -5.45]) seite(v, x - 0.045, 1.12, x + 0.045, 2.4, 0x050607, 0); // Fensterstege
    seite(v, -5.55, 0.9, v > 0 ? 0.14 : 5.3, 0.97, 0xdfe3e6); if (v > 0) seite(v, 1.56, 0.9, 3.95, 0.97, 0xdfe3e6); // heller Zierstreifen
    // Scheinwerfer: zwei Linsen und Tagfahrlicht, Blinker; Rückleuchten übereinander
    for (const t of [0.66, 0.8]) { const c = vorn(t * v, 0.73, 0.012), n = nah ? 14 : 6, K = Array.from({ length: n }, (_, i) => vorn((t + Math.cos(i / n * 6.28319) * 0.052) * v, 0.73 + Math.sin(i / n * 6.28319) * 0.066, 0.008)); for (let i = 0; i < n; i++) B.tri(c, K[i], K[(i + 1) % n], 0xe9eff2, AG, 0, [1, 0, 0]); }
    B.q(vorn(0.6 * v, 0.632, 0.008), vorn(0.6 * v, 0.65, 0.008), vorn(0.87 * v, 0.65, 0.008), vorn(0.87 * v, 0.632, 0.008), 0xf4f8fa, 0, 0, [1, 0, 0]);
    for (const [y, f] of [[0.66, 0xd8302a], [0.78, 0xe98a1e], [0.9, 0xd8302a]]) B.q(hint(0.78 * v, y, 0.008), hint(0.78 * v, y + 0.085, 0.008), hint(0.93 * v, y + 0.085, 0.008), hint(0.93 * v, y, 0.008), f, AG, 0, [-1, 0, 0.3 * v]);
    // Außenspiegel an Bügeln, wie Fühler nach vorn
    const bx = bug(2.5) - ecke(0.9, BU); B.q([bx, 2.58, 1.06 * v], [bx, 2.64, 1.06 * v], [6.18, 2.56, 1.26 * v], [6.18, 2.5, 1.26 * v], SW, 0, 0, [0, 0, v]); B.q([bx, 2.58, 1.03 * v], [bx, 2.64, 1.03 * v], [6.18, 2.56, 1.22 * v], [6.18, 2.5, 1.22 * v], SW, 0, 0, [0, 0, -v]); B.q([bx, 2.64, 1.03 * v], [bx, 2.64, 1.06 * v], [6.18, 2.56, 1.26 * v], [6.18, 2.56, 1.22 * v], SW, 0, 0, [0, 1, 0]);
    kasten(6.2, 2.3, 1.3 * v, 0.1, 0.52, 0.25, SW); B.q([6.146, 2.08, 1.2 * v], [6.146, 2.52, 1.2 * v], [6.146, 2.52, 1.4 * v], [6.146, 2.08, 1.4 * v], 0x59656e, AG, 0, [-1, 0, 0]);
  }
  kasten(bug(0.45) + 0.01, 0.45, 0, 0.03, 0.12, 0.52, 0xeceeec); kasten(heck(0.75) - 0.01, 0.75, 0, 0.03, 0.12, 0.52, 0xeceeec); // Kennzeichen ohne Schrift
  // Zielanzeige: vorn und rechts über der Tür bernsteinfarbene Punkte
  const anzeige = (text, br, ort) => { const n = text.length * 6 - 1, d = br / n; [...text].forEach((c, i) => { const Z = BUS_SCHRIFT[c]; if (Z) for (let k = 0; k < 35; k++) if (Z[k] === '1') ort(((i * 6 + k % 5) + 0.5) * d - br / 2, 3 - Math.floor(k / 5), d); }); };
  if (nah) { const e = 0.4; anzeige('7 BAHNHOF', 1.7, (z, r, d) => { const y = 2.58 + r * d, p = (dz, dy) => { const q = vorn((-z + dz) / breit(y), y + dy, 0.012); return [q[0], q[1], -z + dz]; }; B.q(p(-d * e, -d * e), p(-d * e, d * e), p(d * e, d * e), p(d * e, -d * e), 0xffae2b, 0, 0, [1, 0, 0]); }); seite(1, 2.0, 2.16, 3.5, 2.38, 0x0a0b0d, 0, 0.008); anzeige('7 BAHNHOF', 1.35, (x, r, d) => { const q = 2.75 + x, y = 2.27 + r * d; seite(1, q - d * e, y - d * e, q + d * e, y + d * e, 0xffae2b, 0, 0.012); }); }
  else B.q(...[[-0.7, 2.53], [-0.7, 2.64], [0.7, 2.64], [0.7, 2.53]].map(([t, y]) => vorn(t, y, 0.01)), 0x9a6a1e, 0, 0, [1, 0, 0]);
  if (nah) {
    // Türen: Rahmen, Mittelfuge mit Gummi, Griffstangen hinter dem Glas
    for (const [a, b] of BUS.tuer) { const m = (a + b) / 2; for (const x of [a + 0.03, b - 0.03]) seite(1, x - 0.03, 0.34, x + 0.03, 2.5, SW); seite(1, m - 0.025, 0.34, m + 0.025, 2.46, 0x070809); seite(1, a, 2.45, b, 2.51, SW); seite(1, a, 0.33, b, 0.57, 0x34393f, 0, 0.004); for (const s of [-1, 1]) seite(1, m + s * 0.11 - 0.014, 0.95, m + s * 0.11 + 0.014, 1.75, 0xe2b32c, 0, 0.007); }
    // Klappen und Fugen, Tankdeckel, Dachkante
    for (const v of [-1, 1]) { for (const x of [-3.72, -4.35, -4.98, -5.5, ...(v < 0 ? [4.6, 1.9, 0.6, -0.7] : [2.05, -0.3, -1.3])]) seite(v, x - 0.005, 0.57, x + 0.005, 1.06, 0x0b0c0e, 0, 0.004); seite(v, -5.6, 0.548, v > 0 ? 0.2 : 5.5, 0.56, 0x0b0c0e, 0, 0.004); for (const y of [0.64, 0.7, 0.76, 0.82]) seite(v, -5.44, y, -5.04, y + 0.025, 0x16181b, 0, 0.007); for (const x of [4.4, 1.0, -1.6, -5.2]) seite(v, x - 0.05, 0.42, x + 0.05, 0.47, 0xe98a1e, 0, 0.01); }
    // Front: Wischer, Mittelsteg der Scheibe, Grill; Heck: Motorklappe mit Lamellen, Haltewunsch-Kamera, Bremslicht oben
    for (const s of [-1, 1]) { const a = vorn(0.06 * s, 1.1, 0.03), b = vorn(0.62 * s, 1.24, 0.03); B.q(a, [a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.02, b[2]], b, 0x070809, 0, 0, [1, 0.2, 0]); const c = vorn(0.34 * s, 1.19, 0.035), d = vorn(0.4 * s, 1.02, 0.03); B.q(c, d, [d[0], d[1], d[2] + 0.03], [c[0], c[1], c[2] + 0.03], 0x070809, 0, 0, [1, 0, 0]); }
    for (const y of [0.9, 0.95, 1.0]) B.q(vorn(-0.5, y, 0.006), vorn(-0.5, y + 0.02, 0.006), vorn(0.5, y + 0.02, 0.006), vorn(0.5, y, 0.006), 0x14171a, 0, 0, [1, 0, 0]);
    for (let i = 0; i < 6; i++) { const y = 0.9 + i * 0.032; B.q(hint(-0.45, y, 0.006), hint(-0.45, y + 0.018, 0.006), hint(0.45, y + 0.018, 0.006), hint(0.45, y, 0.006), 0x14171a, 0, 0, [-1, 0, 0]); }
    for (const t of [-0.68, 0.68]) B.q(hint(t - 0.004, 0.58, 0.006), hint(t - 0.004, 1.1, 0.006), hint(t + 0.004, 1.1, 0.006), hint(t + 0.004, 0.58, 0.006), 0x0b0c0e, 0, 0, [-1, 0, 0]); B.q(hint(-0.18, 2.55, 0.008), hint(-0.18, 2.59, 0.008), hint(0.18, 2.59, 0.008), hint(0.18, 2.55, 0.008), 0xb01a18, AG, 0, [-1, 0, 0]);
  }
  const E = B.build(); if (nah) { E.rad = busRad(true); return E; }
  const r = busRad(false), X = new GB(), q = new THREE.Matrix4(); X.merge(E.rest, q); if (E.rest.attributes.aMat) X.mats = Array.from(E.rest.attributes.aMat.array);
  for (const x of BUS.ax) for (const v of [1, -1]) X.merge(r, q.makeRotationY(v < 0 ? Math.PI : 0).setPosition(x, BUS.r, v * (W - 0.17)));
  E.rest = X.build(); return E;
}

// ---------- Fußgänger ----------
// Teile um ihre Gelenke, vorn = +z wie die Person auf dem Quad (fzPerson), dazu passend FZ_BEIN und FZ_ARM. Farbe −1 bis −3: dieser Teil bekommt die
// Farbe der Instanz (matFig, aTint), −2 und −3 etwas dunkler. nah: 1 fein, 0 für die Ferne
class Stoff {
  constructor(nah) { this.J = new GB(); this.O = new GB(); this.nah = nah; }
  z(f) { return f < 0 ? [this.J, [0, 0xffffff, 0xd2d2d2, 0x9c9c9c][-f]] : [this.O, f]; }
  mt() { return this; }
  round(g, f, m) { const [B, c] = this.z(f); B.round(g, c, m); return this; }
  tube(P, r, f, s) { if (!this.nah) return this; const [B, c] = this.z(f); B.tube(P, r, c, Math.min(s, 5)); return this; }
  rbox(w, h, d, x, y, z, f, ...r) { const [B, c] = this.z(f); B.rbox(w, h, d, x, y, z, c, ...r); return this; }
  kugel(x, y, z, a, b, c, f, n = 10, ...w) { n = this.nah ? Math.min(n, 10) : 5; this.round(new THREE.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.7)), ...w), f, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(a, b, c))); return this; }
  form(st, o) { const k = this.nah, jede = k ? 1 : Math.ceil((o.ts.length || 0) / 7); fzForm(this, st, { ...o, ts: Array.isArray(o.ts) ? o.ts.filter((_, i, L) => i % jede === 0 || i === L.length - 1) : Math.max(2, Math.round(o.ts * (k ? 0.72 : 0.3))), seg: k ? Math.max(8, Math.round(o.seg * 0.72)) : 7, falte: k ? o.falte : null }); return this; }
  build() { return figMerge({ jacket: this.J.build(), other: this.O.build() }); }
}
const LEUTE_HAUT = [0xd9a684, 0xcf9876, 0xe2b091, 0xdcaa88, 0xd9a684, 0x8a5a3c]; // Haut je Kopf
function leuteRumpf(art, winter, nah) { // 0 gerade geschnitten, 1 tailliert, 2 Mantel (Winter) oder Kleid (Sommer); Nullpunkt = Hüfte
  const B = new Stoff(nah), KR = winter ? -2 : -1;
  const St = [
    [[0, -0.07, -0.01, 0.176, 0.145], [0, 0.05, -0.004, 0.168, 0.138], [0, 0.17, 0.006, 0.164, 0.13], [0, 0.3, 0.02, 0.184, 0.138], [0, 0.4, 0.028, 0.197, 0.13], [0, 0.455, 0.03, 0.188, 0.114], [0, 0.493, 0.032, 0.145, 0.095], [0, 0.522, 0.034, 0.088, 0.078], [0, 0.545, 0.038, 0.068, 0.068]],
    [[0, -0.07, -0.014, 0.174, 0.146], [0, 0.04, -0.008, 0.156, 0.128], [0, 0.15, 0.004, 0.134, 0.11], [0, 0.285, 0.026, 0.158, 0.134], [0, 0.34, 0.032, 0.164, 0.14], [0, 0.415, 0.026, 0.176, 0.114], [0, 0.456, 0.028, 0.168, 0.1], [0, 0.492, 0.03, 0.128, 0.086], [0, 0.524, 0.034, 0.074, 0.07], [0, 0.545, 0.038, 0.06, 0.062]],
    [[0, winter ? -0.38 : -0.37, 0.02, winter ? 0.21 : 0.24, winter ? 0.262 : 0.28], [0, -0.16, 0.008, 0.19, 0.208], [0, 0.03, -0.006, 0.164, 0.134], [0, 0.15, 0.004, 0.14, 0.114], [0, 0.29, 0.024, 0.166, 0.134], [0, 0.4, 0.026, 0.18, 0.118], [0, 0.456, 0.028, 0.172, 0.102], [0, 0.492, 0.03, 0.13, 0.088], [0, 0.526, 0.034, 0.076, 0.07], [0, 0.545, 0.038, 0.062, 0.062]],
  ][art].map((p) => { const d = winter ? 0 : -0.012 * clamp((p[1] - 0.05) / 0.12, 0, 1); return [p[0], p[1], p[2], p[3] + d, p[4] + d]; });
  const stepp = winter && art < 2; // Steppjacke: pralle Wülste quer; sonst Falten in der Taille
  B.form(St, { ts: fzRinge(stepp ? 44 : 26, 0.03, 0.97), seg: 28, eck: 2.25, rund: 0.15, falte: (t, w) => (stepp && t > 0.03 && t < 0.86 ? 0.0075 * Math.abs(Math.sin(t * Math.PI * 9)) : 0) + fzFalte(t, w, art === 2 ? 0.45 : 0.2, 0.12, 0.004, 0, 50, 1.2) + (art === 2 ? (1 - t) ** 2 * 0.012 * Math.sin(w * 7) : 0), farbe: (t) => [t < 0.03 ? -2 : -1, 0] });
  const R = new THREE.CatmullRomCurve3(St.map((p) => new THREE.Vector3(p[1], p[2] + p[4], 0)), false, 'catmullrom', 0.5).getPoints(40), vz = (y) => { let i = 0; while (i < 39 && R[i + 1].x < y) i++; return lerp(R[i].y, R[i + 1].y, clamp((y - R[i].x) / (R[i + 1].x - R[i].x || 1), 0, 1)); };
  if (winter) { B.form([[0, 0.5, 0.036, 0.094, 0.09], [0, 0.54, 0.042, 0.082, 0.084], [0, 0.582, 0.048, 0.079, 0.082]], { ts: 4, seg: 20, rund: 0.1, farbe: () => [KR, 0] }); if (art > 0) { const F = art === 1 ? 0xa8483e : 0x46536a; B.form([[0, 0.512, 0.044, 0.088, 0.088], [0, 0.535, 0.05, 0.096, 0.1], [0, 0.558, 0.048, 0.094, 0.096], [0, 0.58, 0.046, 0.08, 0.082]], { ts: 9, seg: 18, falte: (t, w) => 0.004 * Math.sin(t * 16 + w * 2), farbe: () => [F, 0] }); B.form([[0.03, 0.53, 0.135, 0.03, 0.014], [0.045, 0.42, 0.16, 0.034, 0.012], [0.05, 0.27, 0.17, 0.036, 0.011]], { ts: 7, seg: 8, eck: 3, falte: (t, w) => 0.002 * Math.sin(w * 4), farbe: () => [F, 0] }); } }
  if (!nah) return B.build();
  const y0 = art === 2 ? -0.36 : -0.05;
  if (winter || art === 0) B.tube(Array.from({ length: 11 }, (_, i) => { const y = lerp(y0, winter ? 0.5 : 0.44, i / 10); return [0, y, vz(y) + (stepp ? 0.006 : 0.001)]; }), winter ? 0.0055 : 0.003, winter ? 0x3b3f45 : -2, 5); // Reißverschluss oder Knopfleiste
  if (winter) fzPaar((v) => B.tube([[0.07 * v, 0.02, vz(0.02) - 0.008], [0.105 * v, 0.1, vz(0.1) - 0.022]], 0.005, -3, 5)); else if (art === 0) fzPaar((v) => B.round(new THREE.BoxGeometry(0.055, 0.02, 0.05), -2, new THREE.Matrix4().makeRotationZ(-0.7 * v).setPosition(0.035 * v, 0.512, 0.1))); // Taschen; Hemdkragen
  return B.build();
}
// Kopf mit Hals, Nullpunkt = Hals. 0 kurzes Haar, 1 älter mit Brille und Bart, 2 langes Haar, 3 Pferdeschwanz, 4 Mütze, 5 krauses Haar. Haare in der Instanzfarbe
function leuteKopf(k, winter, nah) {
  const B = new Stoff(nah), H = LEUTE_HAUT[k], HD = new THREE.Color(H).multiplyScalar(0.72).getHex(), frau = k === 2 || k === 3, br = frau ? 0.94 : 1, z0 = 0.012, muetze = k === 4 || (winter && (k === 1 || k === 3));
  B.form([[0, -0.05, -0.012, 0.056 * br, 0.056 * br], [0, 0.03, -0.006, 0.051 * br, 0.053 * br], [0, 0.085, 0.004, 0.05 * br, 0.056 * br]], { ts: 5, seg: 14, rund: 0.1, farbe: () => [H, 0] });
  // Schädel: Kinn vorn, Wangen, Stirn, Scheitel
  B.form([[0, 0.046, z0 + 0.048, 0.026 * br, 0.03], [0, 0.066, z0 + 0.034, 0.045 * br, 0.05], [0, 0.1, z0 + 0.016, 0.061 * br, 0.074], [0, 0.145, z0 + 0.008, 0.07 * br, 0.087], [0, 0.19, z0, 0.073 * br, 0.094], [0, 0.235, z0 - 0.006, 0.066 * br, 0.084], [0, 0.258, z0 - 0.01, 0.045 * br, 0.058]], { ts: 18, seg: 26, eck: 2.15, rund: 0.3, farbe: () => [H, 0] });
  // Gesicht
  if (nah) {
    B.form([[0, 0.172, z0 + 0.09, 0.0085, 0.009], [0, 0.148, z0 + 0.097, 0.0105, 0.011], [0, 0.132, z0 + 0.099, 0.0145, 0.012], [0, 0.125, z0 + 0.092, 0.0105, 0.008]], { ts: 7, seg: 10, farbe: () => [H, 0] });
    fzPaar((v) => {
      const x = 0.0285 * v; B.kugel(x, 0.166, z0 + 0.0775, 0.0135, 0.0078, 0.01, 0xf3efe9, 12); B.kugel(x * 0.98, 0.1655, z0 + 0.0842, 0.0062, 0.0066, 0.0042, [0x4a3222, 0x3d566b, 0x4f6a4a, 0x5a3c26, 0x3d566b, 0x24150e][k], 10); B.kugel(x * 0.98, 0.1655, z0 + 0.0872, 0.0028, 0.003, 0.0018, 0x08080a, 8);
      B.tube([[x - 0.0165 * v, 0.1705, z0 + 0.083], [x, 0.1755, z0 + 0.0875], [x + 0.0165 * v, 0.169, z0 + 0.077]], 0.0024, frau ? 0x2a1c16 : HD, 5); // Lid
      B.tube([[x - 0.016 * v, 0.186, z0 + 0.087], [x + 0.002 * v, 0.1915, z0 + 0.0865], [x + 0.021 * v, 0.186, z0 + 0.075]], frau ? 0.0024 : 0.0036, -3, 5); // Braue
      B.round(new THREE.SphereGeometry(1, 10, 8), H, new THREE.Matrix4().compose(new THREE.Vector3(0.0735 * br * v, 0.155, z0 - 0.004), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.45 * v, 0)), new THREE.Vector3(0.0075, 0.03, 0.018)));
    });
    B.tube([[-0.022, 0.0985, z0 + 0.0835], [-0.008, 0.1005, z0 + 0.0915], [0.008, 0.1005, z0 + 0.0915], [0.022, 0.0985, z0 + 0.0835]], 0.0036, frau ? 0xb0504c : 0xa9655a, 5); B.tube([[-0.016, 0.0935, z0 + 0.085], [0, 0.0915, z0 + 0.0915], [0.016, 0.0935, z0 + 0.085]], 0.0042, frau ? 0xb95a54 : 0xb06c60, 5);
    if (k === 1) { // Brille
      const C = (v) => Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 6.28319; return [0.0295 * v + Math.cos(a) * 0.0215, 0.164 + Math.sin(a) * 0.0165, z0 + 0.0955 - Math.max(0, Math.cos(a) * v) * 0.007]; }); for (const v of [-1, 1]) { B.tube(C(v), 0.0019, 0x1c1d20, 5); B.tube([[0.051 * v, 0.168, z0 + 0.088], [0.074 * br * v, 0.17, z0 + 0.05], [0.0775 * br * v, 0.166, z0 - 0.005]], 0.0018, 0x1c1d20, 5); } B.tube([[-0.008, 0.166, z0 + 0.0955], [0.008, 0.166, z0 + 0.0955]], 0.0019, 0x1c1d20, 5);
    }
  }
  if (k === 1) B.form([[0, 0.048, z0 + 0.05, 0.034, 0.034], [0, 0.072, z0 + 0.034, 0.053, 0.056], [0, 0.1, z0 + 0.012, 0.0655, 0.066]], { ts: 7, seg: 20, rund: 0.3, farbe: (t, w) => [Math.cos(w) > -0.55 ? -1 : H, 0] }); // Bart
  // Haar: Schale um den Hinterkopf, vorn höher als hinten (um die Querachse gekippt)
  const schale = (a, b, c, th, kipp, f, dy = 0) => B.round(new THREE.SphereGeometry(1, nah ? 26 : 10, nah ? 14 : 6, 0, Math.PI * 2, 0, th), f, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.185 + dy, z0 - 0.001), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), kipp), new THREE.Vector3(a, b, c)));
  if (!muetze) schale(0.082 * br, 0.114, 0.114, 1.7, -0.5, -1); if (!muetze && !frau && k !== 5) B.form([[-0.05, 0.255, z0 + 0.05, 0.024, 0.02], [0.005, 0.274, z0 + 0.056, 0.032, 0.022], [0.052, 0.252, z0 + 0.046, 0.022, 0.02]], { ts: 8, seg: 12, ref: [0, 1, 0], falte: (t, w) => 0.002 * Math.sin(w * 6 + t * 8), farbe: () => [-1, 0] }); // Tolle
  if (k === 5) for (let i = 0; i < (nah ? 46 : 14); i++) { const a = i * 2.39996, t = Math.acos(1 - (i + 0.5) / (nah ? 46 : 14) * 1.05), y = Math.cos(t), s = Math.sin(t), cz = Math.cos(a) * s; if (cz > 0.55 && y < 0.55) continue; B.kugel(Math.sin(a) * s * 0.078, 0.195 + y * 0.088, z0 - 0.008 + cz * 0.097, 0.024, 0.022, 0.024, -1, 7); }
  if (k === 2) { B.form([[0, 0.235, z0 - 0.062, 0.062, 0.045], [0, 0.15, z0 - 0.072, 0.083, 0.05], [0, 0.04, z0 - 0.066, 0.088, 0.046], [0, -0.06, z0 - 0.072, 0.074, 0.034]], { ts: 14, seg: 22, eck: 2.3, falte: (t, w) => 0.0035 * Math.sin(w * 9 + t * 3), farbe: (t) => [t > 0.9 ? -2 : -1, 0] }); fzPaar((v) => B.form([[0.03 * v, 0.262, z0 + 0.058, 0.02, 0.016], [0.066 * v, 0.215, z0 + 0.05, 0.016, 0.022], [0.0735 * v, 0.13, z0 + 0.03, 0.014, 0.026], [0.071 * v, 0.03, z0 + 0.012, 0.013, 0.028]], { ts: 12, seg: 10, falte: (t, w) => 0.0015 * Math.sin(w * 5 + t * 9), farbe: () => [-1, 0] })); } // langes Haar mit Strähnen neben dem Gesicht
  if (k === 3) { B.kugel(0, 0.2, z0 - 0.112, 0.022, 0.022, 0.018, 0x8e2f3a, 10); B.form([[0, 0.205, z0 - 0.112, 0.021, 0.021], [0, 0.17, z0 - 0.145, 0.032, 0.03], [0, 0.09, z0 - 0.148, 0.029, 0.027], [0, 0.01, z0 - 0.128, 0.012, 0.012]], { ts: 12, seg: 14, falte: (t, w) => 0.002 * Math.sin(w * 7), farbe: () => [-1, 0] }); }
  if (muetze) { // Strickmütze mit Umschlag und Bommel
    const M = [0, 0x34506b, 0, 0xc2453c, 0x3b4a3f, 0][k], U = new THREE.Color(M).multiplyScalar(1.35).getHex(); B.form([[0, 0.196, z0 - 0.004, 0.084, 0.104], [0, 0.24, z0 - 0.01, 0.083, 0.1], [0, 0.285, z0 - 0.018, 0.064, 0.076], [0, 0.305, z0 - 0.022, 0.03, 0.036]], { ts: 14, seg: 36, falte: (t, w) => 0.0018 * Math.sin(w * 18), farbe: () => [M, 0] });
    B.form([[0, 0.19, z0 - 0.003, 0.088, 0.108], [0, 0.208, z0 - 0.005, 0.091, 0.111], [0, 0.226, z0 - 0.008, 0.088, 0.107]], { ts: 5, seg: 36, rund: 0.2, falte: (t, w) => 0.0022 * Math.sin(w * 18), farbe: () => [U, 0] }); if (k !== 4) B.kugel(0, 0.328, z0 - 0.024, 0.027, 0.026, 0.027, 0xe9e5dc, 12);
    if (k !== 5) B.form([[0, 0.2, z0 - 0.05, 0.066, 0.046], [0, 0.13, z0 - 0.05, 0.066, 0.046], [0, 0.06, z0 - 0.042, 0.058, 0.04]], { ts: 6, seg: 16, falte: (t, w) => 0.002 * Math.sin(w * 8), farbe: () => [-1, 0] }); // Haar unter der Mütze
  }
  return B.build();
}
// Becken, Beine, Schuhe, Arme: links gebaut (die Seiten sind fast gleich)
function leuteGlieder(winter, nah) {
  const [A, L, K] = FZ_BEIN, N = () => new Stoff(nah), be = N(), os = N(), us = N(), st = N(), oa = N(), ua = N(), SO = winter ? 0x1a1b1d : 0xe6e3dc, SH = winter ? 0x4a3426 : 0x3a3f47, a = FZ_ARM[0], u = FZ_ARM[1], dk = winter ? 0.006 : -0.004;
  be.form([[0, -0.11, -0.008, 0.136, 0.108], [0, -0.03, -0.012, 0.15, 0.122], [0, 0.04, -0.006, 0.136, 0.11], [0, 0.09, 0, 0.11, 0.09]], { ts: 8, seg: 20, eck: 2.4, rund: 0.4, farbe: () => [-1, 0] });
  os.form([[0, 0.05, 0, 0.07, 0.084], [0.003, -0.07, 0.003, 0.081, 0.09], [0.002, -A * 0.55, 0.005, 0.071, 0.077], [0, -A * 0.9, 0.002, 0.06, 0.064], [0, -A - 0.012, 0, 0.057, 0.061]], { ts: 16, seg: 16, falte: (t, w) => fzFalte(t, w, 0.14, 0.14, 0.0035, 0, 50, 2) + fzFalte(t, w, 0.93, 0.1, 0.0035, Math.PI, 56, 1.5), farbe: () => [-1, 0] });
  us.form([[0, 0.018, 0, 0.056, 0.06], [0.001, -L * 0.25, -0.012, 0.057, 0.064], [0, -L * 0.6, -0.008, 0.05, 0.056], [0, -L * 0.97, 0, 0.049, 0.057]], { ts: fzRinge(16, 0.96), seg: 16, rund: 0.1, falte: (t, w) => fzFalte(t, w, 0.1, 0.1, 0.0035, Math.PI, 60, 1.5) + fzFalte(t, w, 0.9, 0.12, 0.004, 0.5, 48, 2), farbe: (t) => [t > 0.96 ? -2 : -1, 0] });
  // Schuh: Schaft, Spann, Kappe, Sohle, Schnürung
  st.form([[0, 0.02, -0.012, 0.038, 0.046], [0, -0.03, -0.014, 0.041, 0.052]], { ts: 3, seg: 14, farbe: () => [SH, 0] });
  st.form([[0, -0.046, -0.07, 0.033, 0.035], [0, -0.03, -0.02, 0.04, 0.05], [0.002, -0.044, 0.06, 0.042, 0.038], [0.004, -0.056, 0.13, 0.041, 0.027], [0.003, -0.06, 0.165, 0.03, 0.02]], { ts: 12, seg: 14, eck: 2.4, farbe: () => [SH, 0] });
  st.form([[0, -K + 0.012, -0.088, 0.036, 0.014], [0, -K + 0.012, 0, 0.037, 0.014], [0.003, -K + 0.012, 0.1, 0.044, 0.014], [0.003, -K + 0.016, 0.178, 0.03, 0.012]], { ts: 8, seg: 10, eck: 3.5, rund: 0.5, farbe: () => [SO, 0] });
  if (nah) for (let i = 0; i < 4; i++) { const z = 0.03 + i * 0.022, y = -0.004 - i * 0.0105; st.tube([[-0.02, y - 0.004, z], [0.001, y + 0.001, z + 0.003], [0.022, y - 0.004, z]], 0.0026, winter ? 0xb9a27c : 0xf2f0ea, 5); }
  oa.form([[0, -0.004, 0, 0.055 + dk, 0.06 + dk], [0, a * 0.25, 0.003, 0.058 + dk, 0.061 + dk], [0, a * 0.65, 0.003, 0.053 + dk, 0.055 + dk], [0, a + 0.008, 0, winter ? 0.053 : 0.05, winter ? 0.055 : 0.053]], { ts: 16, seg: 16, falte: (t, w) => (winter ? 0.005 * Math.abs(Math.sin(t * Math.PI * 5)) : 0) + fzFalte(t, w, 0.9, 0.14, 0.0035, 0, 60), farbe: () => [-1, 0] });
  if (winter) ua.form([[0, -0.008, 0, 0.053, 0.055], [0, u * 0.3, 0.003, 0.055, 0.056], [0, u * 0.7, 0, 0.046, 0.047], [0, u - 0.02, 0, 0.041, 0.042]], { ts: 12, seg: 16, falte: (t) => 0.0045 * Math.abs(Math.sin(t * Math.PI * 4)), farbe: () => [-1, 0] });
  else ua.form([[0, -0.01, 0, 0.037, 0.039], [0, u * 0.25, 0.003, 0.041, 0.043], [0, u * 0.7, 0, 0.031, 0.033], [0, u, 0, 0.0245, 0.029]], { ts: 10, seg: 14, farbe: () => [-1, 0] });
  // Hand: im Winter im Handschuh
  const HF = winter ? 0x24272c : -1; ua.form([[0, u - 0.01, 0, 0.026, 0.03], [0, u + 0.03, 0, 0.021, 0.036], [0, u + 0.07, 0.002, 0.02, 0.039], [-0.003, u + 0.092, 0.002, 0.016, 0.036]], { ts: 7, seg: 12, eck: 2.4, rund: 0.4, farbe: () => [HF, 0] });
  if (nah) { for (let k = 0; k < 4; k++) { const z = (k - 1.5) * 0.0185, l = [0.9, 1, 0.97, 0.82][k]; ua.tube(fzBogen([[-0.003, u + 0.082, z], [-0.006, u + 0.108 * l + 0.006, z], [-0.02, u + 0.138 * l, z], [-0.036, u + 0.145 * l, z]], 2), winter ? 0.0105 : 0.0084, HF, 7); } ua.tube(fzBogen([[0, u + 0.02, 0.024], [-0.012, u + 0.05, 0.044], [-0.022, u + 0.082, 0.046]], 2), winter ? 0.0115 : 0.0095, HF, 7); }
  else ua.form([[-0.004, u + 0.085, 0, 0.014, 0.034], [-0.022, u + 0.14, 0, 0.011, 0.028]], { ts: 3, seg: 6, farbe: () => [HF, 0] });
  return { be, os, us, st, oa, ua };
}
function leuteRucksack(nah) {
  const B = new Stoff(nah); B.form([[0, 0.07, -0.175, 0.115, 0.05], [0, 0.17, -0.185, 0.128, 0.072], [0, 0.31, -0.172, 0.126, 0.074], [0, 0.42, -0.146, 0.1, 0.052]], { ts: 12, seg: 20, eck: 3, rund: 0.7, farbe: (t) => [t > 0.72 ? -2 : -1, 0] });
  B.rbox(0.15, 0.13, 0.045, 0, 0.12, -0.25, -2, 0.018); fzPaar((v) => fzBand({ add: (g, f, m) => B.round(g, f, m) }, fzBogen([[0.085 * v, 0.44, -0.12], [0.1 * v, 0.512, -0.02], [0.105 * v, 0.5, 0.07], [0.112 * v, 0.4, 0.165], [0.13 * v, 0.27, 0.155], [0.165 * v, 0.14, 0.06], [0.15 * v, 0.1, -0.1]], nah ? 3 : 1), 0.034, 0.012, 0x25282d)); return B.build();
}
// alle Teile einer Jahreszeit und Stufe: { rumpf: [3], kopf: [6], be, os, us, st, oa, ua, pack }
function makeLeute(winter, nah) {
  const g = leuteGlieder(winter, nah), E = { rumpf: [0, 1, 2].map((a) => leuteRumpf(a, winter, nah)), kopf: [0, 1, 2, 3, 4, 5].map((k) => leuteKopf(k, winter, nah)), pack: leuteRucksack(nah) };
  for (const k in g) E[k] = g[k].build(); return E;
}
