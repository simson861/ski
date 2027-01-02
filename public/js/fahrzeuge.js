'use strict';
// Fahrzeuge zum Selberfahren: Skidoo (Winter) und Quad (Sommer). Nur Modelle, ohne Szene und DOM; gefahren wird in fahren.js.
// Maße in Metern nach üblichen Arbeitsfahrzeugen dieser Art, ohne Marken und Schriftzüge. Vorn ist +z, oben y, Boden y = 0, links +x.
// makeSkidoo/makeQuad geben Teile zurück: fest (Aufbau), glas (Scheibe), lenker (dreht um FZ[art].lenk), rad/ski (je Seite eines,
// um seine Aufhängung), raupe (Stollen in vier Stellungen) und die Person (fzPerson): arme (Hände am Lenker, drehen mit), fahrer (Oberkörper um die
// Hüfte), kopf (um den Hals), beine, oberarm und unterarm (je einmal für beide Seiten). fahren.js stellt sie je Bild (Fahrt.person)

const FZ = {
  skidoo: { lenk: [0, 1.06, 0.2], lenkW: 0.5, auge: [0, 1.58, -0.56], anzeige: [0, 1.198, 0.372, 0.2, 0.1, -0.85], licht: [[0.17, 0.84, 1.08], [-0.17, 0.84, 1.08]],
    ski: [0.5, 0, 1.02], achse: [1.0, -0.75], schluss: [[0.1, 0.6, -1.66], [-0.1, 0.6, -1.66]], spur: 0.45, teilung: 0.128 },
  quad: { lenk: [0, 1.02, 0.28], lenkW: 0.55, auge: [0, 1.6, -0.5], anzeige: [0, 1.125, 0.4, 0.15, 0.085, -0.95], licht: [[0.3, 0.8, 0.98], [-0.3, 0.8, 0.98]],
    rad: [[0.43, 0.63], [0.41, -0.63]], r: 0.305, schluss: [[0.3, 0.74, -1.14], [-0.3, 0.74, -1.14]], achse: [0.63, -0.63], spur: 0.43 },
};

// gewölbte Fläche aus Querschnitten P[i][j] = [x, y, z]; farbe(j) = [Farbe, Oberfläche] je Band; spiegelt auf die andere Seite.
// Längs weich, zwischen den Bändern mit Kante (kante = false: auch quer weich). Die Normalen zeigen von mitte(i) weg, der Umlauf passt dazu
function fzHaut(B, P, farbe, mitte, doppelt = true, kante = false) {
  const n = P.length, m = P[0].length, kr = (a, b, c, d, p, q) => {
    const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(x, y, z) || 1;
    const s = x * (p[0] - q[0]) + y * (p[1] - q[1]) + z * (p[2] - q[2]) < 0 ? -1 / l : 1 / l; return [x * s, y * s, z * s];
  };
  const nor1 = (i, j, j0) => kante ? kr(P[Math.min(n - 1, i + 1)][j], P[Math.max(0, i - 1)][j], P[i][j0 + 1], P[i][j0], P[i][j], mitte(i)) : kr(P[Math.min(n - 1, i + 1)][j], P[Math.max(0, i - 1)][j], P[i][Math.min(m - 1, j + 1)], P[i][Math.max(0, j - 1)], P[i][j], mitte(i));
  for (let j = 0; j < m - 1; j++) for (const v of doppelt ? [1, -1] : [1]) {
    const pos = [], nor = [], [f, mt] = farbe(j);
    for (let i = 0; i < n - 1; i++) {
      const E = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => { const p = P[a][b], q = nor1(a, b, j); return [[p[0] * v, p[1], p[2]], [q[0] * v, q[1], q[2]]]; });
      for (const D of [[0, 1, 2], [0, 2, 3]]) {
        const [a, b, c] = D.map((k) => E[k]), u = [0, 1, 2].map((k) => b[0][k] - a[0][k]), w = [0, 1, 2].map((k) => c[0][k] - a[0][k]), q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const um = [0, 1, 2].reduce((t, k) => t + q[k] * (a[1][k] + b[1][k] + c[1][k]), 0) < 0; for (const e of um ? [a, c, b] : [a, b, c]) { pos.push(...e[0]); nor.push(...e[1]); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex([...Array(pos.length / 3).keys()]);
    B.mt(mt).round(g, f); B.mt(0);
  }
}
// weicher Linienzug durch Stützpunkte (für Rohre)
function fzBogen(pts, n = 4) { return new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints((pts.length - 1) * n).map((p) => [p.x, p.y, p.z]); }
const fzPaar = (f) => { f(1); f(-1); };

// Lenker mit Griffen, Hebeln und Schaltern; w halbe Breite, Nullpunkt = Drehachse
function fzLenker(B, w, hoch, zurueck) {
  const SW = 0x15171a, ST = 0x24272c;
  B.tube(fzBogen([[-w, hoch, -zurueck], [-w * 0.62, hoch + 0.015, -zurueck * 0.55], [-w * 0.28, hoch - 0.02, 0], [w * 0.28, hoch - 0.02, 0], [w * 0.62, hoch + 0.015, -zurueck * 0.55], [w, hoch, -zurueck]], 3), 0.0125, ST, 8);
  B.mt(MT.POLSTER).rbox(0.15, 0.04, 0.05, 0, hoch - 0.06, 0, SW, 0.016).mt(0);
  B.tube([[0, -0.22, 0.05], [0, hoch - 0.02, 0]], 0.022, ST, 8);
  fzPaar((v) => {
    const a = [w * 0.66 * v, hoch + 0.014, -zurueck * 0.6], b = [w * v, hoch, -zurueck], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], at = (t, y = 0, z = 0) => [a[0] + d[0] * t, a[1] + d[1] * t + y, a[2] + d[2] * t + z];
    B.tube([at(0.06), at(1.03)], 0.0185, SW, 10); for (const t of [0.06, 1.03]) B.tube([at(t - 0.02), at(t + 0.02)], 0.025, SW, 10);
    for (let k = 0; k < 5; k++) B.tube([at(0.2 + k * 0.17), at(0.23 + k * 0.17)], 0.0205, 0x202226, 10);
    B.rbox(0.055, 0.05, 0.05, ...at(-0.14, -0.022), SW, 0.012); // Schaltergehäuse
    B.tube(fzBogen([at(-0.05, 0, 0.03), at(0.25, -0.005, 0.062), at(0.85, -0.008, 0.05)], 2), 0.006, 0x8a9096, 6); // Hebel: links Bremse, rechts Gas
    B.rbox(0.014, 0.014, 0.012, ...at(-0.14, 0.012, -0.026), v > 0 ? 0xc22a1c : 0xd8a020, 0.003); B.rbox(0.014, 0.014, 0.012, ...at(-0.08, 0.008, -0.026), 0x5d6268, 0.003);
  });
}
// ---------- Person ----------
// Weicher Schlauch mit wechselndem Querschnitt: st = Stützstellen [x, y, z, halbe Breite, halbe Tiefe], dazwischen ein Linienzug. o.ts: Lage der
// Ringe (0…1), o.seg: Punkte je Ring, o.falte(t, w): Aufmaß in m, o.farbe(t, w) = [Farbe, Oberfläche], o.eck: 2 = Ellipse, größer = kantiger,
// o.ref: Richtung der Breite. Winkel w: 0 = vorn (Breite × Achse), π/2 = auf der Seite von ref. Beide Enden sind rund geschlossen
function fzForm(B, st, o = {}) {
  const C = (k) => new THREE.CatmullRomCurve3(st.map((p) => new THREE.Vector3(p[k], p[k + 1] ?? 0, p[k + 2] ?? 0)), false, 'catmullrom', 0.5), K = C(0), R = C(3), m = o.seg || 14, ref = new THREE.Vector3(...(o.ref || [1, 0, 0])), ex = 2 / (o.eck || 2);
  let ts = o.ts || 12; if (!Array.isArray(ts)) ts = Array.from({ length: ts + 1 }, (_, i) => i / ts); const ring = [], po = (c) => Math.sign(c) * Math.abs(c) ** ex;
  const rund = o.rund ?? 0.6, enden = [[0, 0.05], [0, 0.55], [0, 0.88]], alle = [...enden.map(([t, f]) => [t, f, -1]), ...ts.map((t) => [t, 1, 0]), ...enden.slice().reverse().map(([, f]) => [1, f, 1])];
  for (const [t, f, e] of alle) {
    const p = K.getPoint(t), q = R.getPoint(t), T = K.getTangent(t).normalize(), X = ref.clone().addScaledVector(T, -ref.dot(T)).normalize(), Z = new THREE.Vector3().crossVectors(X, T), r = [];
    if (e) p.addScaledVector(T, e * Math.sqrt(1 - f * f) * Math.min(q.x, q.y) * rund);
    for (let j = 0; j < m; j++) { const w = 2 * Math.PI * j / m, d = o.falte && !e ? o.falte(t, w) : 0; r.push(p.clone().addScaledVector(X, po(Math.sin(w)) * (q.x * f + d)).addScaledVector(Z, po(Math.cos(w)) * (q.y * f + d))); }
    ring.push({ t, r });
  }
  const n = ring.length, N = ring.map(({ r }, i) => r.map((_, j) => { const a = ring[Math.min(n - 1, i + 1)].r[j].clone().sub(ring[Math.max(0, i - 1)].r[j]), b = r[(j + 1) % m].clone().sub(r[(j + m - 1) % m]); return b.cross(a).normalize(); })), F = new Map();
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const [f, mt] = o.farbe((ring[i].t + ring[i + 1].t) / 2, 2 * Math.PI * (j + 0.5) / m), k = f + '|' + (mt || 0), L = F.get(k) || F.set(k, { f, mt: mt || 0, p: [], n: [] }).get(k), E = [[i, j], [i, (j + 1) % m], [i + 1, (j + 1) % m], [i + 1, j]];
    for (const D of [[0, 1, 2], [0, 2, 3]]) {
      const V = D.map((d) => ring[E[d][0]].r[E[d][1]]), W = D.map((d) => N[E[d][0]][E[d][1]]), g = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])); if (g.lengthSq() < 1e-16) continue;
      const u = g.dot(W[0]) + g.dot(W[1]) + g.dot(W[2]) < 0 ? [0, 2, 1] : [0, 1, 2]; for (const d of u) { L.p.push(V[d].x, V[d].y, V[d].z); L.n.push(W[d].x, W[d].y, W[d].z); }
    }
  }
  for (const { f, mt, p, n: q } of F.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex([...Array(p.length / 3).keys()]); B.mt(mt).round(g, f); }
  B.mt(0);
}
// Falten im Stoff: Wellen quer zur Achse um die Stelle t0 (Breite b), am Winkel w0 am stärksten
const fzFalte = (t, w, t0, b, h, w0 = 0, k = 46, v = 1.4) => h * Math.exp(-(((t - t0) / b) ** 2)) * (0.55 + 0.45 * Math.cos(w - w0)) * Math.sin(t * k + Math.cos(w - w0) * v);
// Ringe: gleichmäßig verteilt, dazu genaue Ränder für Streifen
const fzRinge = (n, ...x) => [...new Set([...Array.from({ length: n + 1 }, (_, i) => i / n), ...x])].sort((a, b) => a - b).filter((t, i, L) => !i || t - L[i - 1] > 0.004);

// Maße der Person: Oberarm und Unterarm (bis zum Handgelenk); je Fahrzeug: sitz [y, z], Knie, Fuß (links), Farben
const FZ_ARM = [0.3, 0.27];
const FZ_MENSCH = {
  skidoo: { sitz: [0.9, -0.42], knie: [0.3, 0.97, -0.06], fuss: [0.365, 0.37, -0.1], griff: [0.4, 0.13, 0.12], jacke: 0xd9482a, hose: 0x24272d, akzent: 0xf2b632, pack: true },
  quad: { sitz: [0.86, -0.36], knie: [0.29, 0.95, 0.08], fuss: [0.4, 0.315, 0.12], griff: [0.42, 0.14, 0.13], jacke: 0x2f5f7a, hose: 0x2b2e33, akzent: 0xe0612c, pack: false },
};
// Gelenke in Modellkoordinaten: Hüfte (Drehpunkt des Oberkörpers), Schulter und Hals darüber, Handgelenk gegenüber der Lenkachse
function fzGelenke(art) {
  const q = FZ_MENSCH[art], [y, z] = q.sitz, [w, h, zu] = q.griff;
  return { huefte: [0, y + 0.05, z], schulter: [0.188, 0.44, 0.115], hals: [0, 0.548, 0.155], hand: [w * 0.83 + 0.012, h + 0.02, -zu * 0.82 - 0.085] };
}
// Hände in Handschuhen am Lenker (beide Ansichten), Nullpunkt = Lenkachse
function fzHaende(art) {
  const B = new GB(), q = FZ_MENSCH[art], [w, hoch, zurueck] = q.griff, HS = 0x1b1d21, HG = 0x30343a, h = fzGelenke(art).hand;
  fzPaar((v) => {
    const g = [w * 0.83 * v, hoch + 0.004, -zurueck * 0.82], P = (x, y, z) => [g[0] + x * v, g[1] + y, g[2] + z];
    // Handrücken vom Handgelenk zu den Knöcheln, mit Schutz und Naht in der Farbe der Jacke
    fzForm(B, [[...P(0.014, 0.014, -0.1), 0.031, 0.024], [...P(0.008, 0.03, -0.06), 0.043, 0.025], [...P(0, 0.04, -0.018), 0.049, 0.023], [...P(-0.002, 0.034, 0.014), 0.046, 0.019]], { ts: 7, seg: 12, eck: 2.6, farbe: () => [HS, 0] });
    B.rbox(0.072, 0.014, 0.034, ...P(-0.001, 0.061, -0.018), HG, 0.006, 0, -0.1); B.rbox(0.05, 0.012, 0.03, ...P(0.005, 0.054, -0.055), q.jacke, 0.005, 0, -0.35);
    // vier Finger in drei Gliedern um den Griff, Daumen von unten
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.0235, l = [0.94, 1.02, 1, 0.9][k], F = [[x, 0.04, 0.008], [x, 0.036 * l, 0.032 * l], [x, 0.008, 0.041 * l], [x, -0.02 * l, 0.028], [x, -0.026, 0.008]]; B.tube(fzBogen(F.map((p) => P(...p)), 2), 0.0118, HS, 7); B.rbox(0.017, 0.017, 0.009, ...P(x, 0.03 * l, 0.043 * l), HG, 0.004, 0, 0.7); }
    B.tube(fzBogen([P(-0.032, 0.022, -0.045), P(-0.056, 0.006, -0.03), P(-0.06, -0.016, -0.008), P(-0.046, -0.026, 0.012)], 2), 0.0135, HS, 7);
    // Stulpe mit Klettband
    fzForm(B, [[h[0] * v + 0.01 * v, h[1] - 0.006, h[2] - 0.062, 0.058, 0.054], [h[0] * v + 0.004 * v, h[1], h[2] - 0.01, 0.045, 0.04], [h[0] * v, h[1] + 0.004, h[2] + 0.02, 0.034, 0.028]], { ts: [0, 0.2, 0.45, 0.7, 1], seg: 12, rund: 0.2, farbe: (t) => [t > 0.45 && t < 0.7 ? HG : HS, 0] });
  });
  return B.build();
}
// Arm in zwei Teilen, je vom oberen Gelenk bei 0 nach +y; +z zeigt zur Außenseite des Ellbogens. Ein Modell für beide Seiten
function fzOberarm(art) {
  const B = new GB(), q = FZ_MENSCH[art], SW = 0x23262c, L = FZ_ARM[0];
  fzForm(B, [[0, -0.01, 0, 0.078, 0.082], [0, L * 0.25, 0.004, 0.073, 0.076], [0, L * 0.6, 0.004, 0.064, 0.066], [0, L * 0.86, 0.002, 0.06, 0.062], [0, L + 0.01, 0, 0.058, 0.06]], { ts: fzRinge(18, 0.56, 0.64), seg: 16, ref: [1, 0, 0],
    falte: (t, w) => fzFalte(t, w, 0.9, 0.16, 0.006, 0, 62) + fzFalte(t, w, 0.35, 0.3, 0.0025, 2.2, 30),
    farbe: (t, w) => (t > 0.56 && t < 0.64 ? [0xe4e8ea, 0] : t > 0.64 || Math.cos(w - Math.PI) > 0.72 && t > 0.12 ? [SW, 0] : [q.jacke, 0]) });
  return B.build();
}
function fzUnterarm(art) {
  const B = new GB(), q = FZ_MENSCH[art], SW = 0x23262c, L = FZ_ARM[1];
  fzForm(B, [[0, -0.008, 0, 0.058, 0.061], [0, L * 0.22, 0.004, 0.061, 0.062], [0, L * 0.6, 0.002, 0.052, 0.053], [0, L * 0.84, 0, 0.041, 0.041], [0, L - 0.012, 0, 0.032, 0.03]], { ts: fzRinge(16, 0.5, 0.58), seg: 16,
    falte: (t, w) => fzFalte(t, w, 0.06, 0.15, 0.0055, 0, 58) + fzFalte(t, w, 0.68, 0.08, 0.0022, 1, 70),
    farbe: (t, w) => (t > 0.5 && t < 0.58 ? [0xe4e8ea, 0] : t < 0.2 ? [SW, 0] : [q.jacke, 0]) });
  // Ellbogenschutz
  B.add(new THREE.SphereGeometry(0.043, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), 0x3a3e45, new THREE.Matrix4().makeTranslation(0, 0.014, -0.033).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)));
  return B.build();
}
// Oberkörper, Nullpunkt = Hüfte: Jacke mit Kragen, Reißverschluss, Taschen und Reflexstreifen, beim Skidoo ein Rucksack
function fzRumpf(art) {
  const B = new GB(), q = FZ_MENSCH[art], SW = 0x23262c, RE = 0xe4e8ea, HG = 0x3a3e45;
  const St = [[0, -0.06, -0.012, 0.182, 0.152], [0, 0.05, -0.006, 0.176, 0.145], [0, 0.16, 0.012, 0.168, 0.136], [0, 0.29, 0.047, 0.187, 0.143], [0, 0.4, 0.09, 0.2, 0.138], [0, 0.475, 0.122, 0.168, 0.116], [0, 0.53, 0.142, 0.098, 0.088], [0, 0.57, 0.155, 0.077, 0.08]];
  fzForm(B, St, { ts: fzRinge(30, 0.035, 0.415, 0.465, 0.575, 0.625), seg: 32, eck: 2.35, rund: 0.15,
    falte: (t, w) => fzFalte(t, w, 0.2, 0.13, 0.0065, 0, 54, 1.1) + fzFalte(t, w, 0.24, 0.12, 0.004, Math.PI, 44, 2) + fzFalte(t, w, 0.7, 0.12, 0.0035, 0.8, 50, 2) + (t < 0.035 ? 0.005 : 0) + (t > 0.415 && t < 0.465 || t > 0.575 && t < 0.625 ? 0.0015 : 0),
    farbe: (t, w) => { const c = Math.cos(w), s = Math.abs(Math.sin(w)); if (t < 0.035) return [SW, 0]; if (t > 0.415 && t < 0.465 || t > 0.575 && t < 0.625 && c < 0.2) return [RE, 0]; if (s > 0.9 && t < 0.66 || t > 0.77) return [SW, 0]; return [q.jacke, 0]; } });
  // Kragen und Halstuch
  fzForm(B, [[0, 0.527, 0.141, 0.109, 0.1], [0, 0.56, 0.152, 0.094, 0.096], [0, 0.596, 0.164, 0.087, 0.091]], { ts: 5, seg: 32, eck: 2.35, rund: 0.1, farbe: () => [q.jacke, 0] }); fzForm(B, [[0, 0.56, 0.155, 0.068, 0.07], [0, 0.62, 0.172, 0.064, 0.067], [0, 0.68, 0.185, 0.064, 0.068]], { ts: 6, seg: 16, falte: (t) => 0.003 * Math.sin(t * 40), farbe: () => [SW, 0] });
  // vordere Mittellinie: Punkt auf der Jacke bei Höhe y, seitlich x, d davor
  const R = new THREE.CatmullRomCurve3(St.map((p) => new THREE.Vector3(p[1], p[2], p[4])), false, 'catmullrom', 0.5), T = R.getPoints(60), B2 = new THREE.CatmullRomCurve3(St.map((p) => new THREE.Vector3(p[1], p[3], 0)), false, 'catmullrom', 0.5).getPoints(60);
  const vorn = (y, x = 0, d = 0, hin = 1) => { let i = 0; while (i < 59 && T[i + 1].x < y) i++; const f = clamp((y - T[i].x) / (T[i + 1].x - T[i].x || 1), 0, 1), a = lerp(B2[i].y, B2[i + 1].y, f), e = 2.35; return [x, y, lerp(T[i].y, T[i + 1].y, f) + hin * (lerp(T[i].z, T[i + 1].z, f) * (1 - Math.min(0.98, Math.abs(x) / a) ** e) ** (1 / e) + d)]; };
  B.tube(Array.from({ length: 13 }, (_, i) => vorn(-0.03 + i * 0.044, 0, 0.002)), 0.0055, HG, 6); B.rbox(0.011, 0.026, 0.008, ...vorn(0.478, 0, 0.011), RE, 0.003);
  fzPaar((v) => { B.tube([vorn(0.08, 0.062 * v, 0.001), vorn(0.11, 0.082 * v, 0.001), vorn(0.17, 0.112 * v, 0.001)], 0.0045, HG, 5); }); // Taschen
  B.rbox(0.062, 0.05, 0.014, ...vorn(0.335, 0.078, 0.003), SW, 0.005, 0.35, -0.25); B.rbox(0.03, 0.014, 0.008, ...vorn(0.327, -0.07, 0.003), q.akzent, 0.003, -0.35, -0.25);
  if (q.pack) { // Rucksack mit Trägern, Deckelfach, Seitenriemen und Schaufelstiel
    const hi = (y, d, x = 0) => vorn(y, x, d, -1), PA = 0x30353d;
    fzForm(B, [[...hi(0.06, 0.05), 0.118, 0.056], [...hi(0.15, 0.072), 0.132, 0.078], [...hi(0.3, 0.074), 0.13, 0.08], [...hi(0.41, 0.058), 0.112, 0.062]], { ts: fzRinge(14, 0.3, 0.335), seg: 20, eck: 3.2, rund: 0.7, falte: (t, w) => fzFalte(t, w, 0.5, 0.4, 0.0025, Math.PI, 36, 2), farbe: (t, w) => [t > 0.3 && t < 0.335 ? RE : Math.abs(Math.sin(w)) > 0.86 ? SW : PA, 0] });
    fzForm(B, [[...hi(0.37, 0.085), 0.098, 0.05], [...hi(0.42, 0.072), 0.105, 0.062], [...hi(0.455, 0.05), 0.09, 0.045]], { ts: 6, seg: 16, eck: 2.8, farbe: () => [q.akzent, 0] }); B.rbox(0.12, 0.1, 0.03, ...hi(0.17, 0.148), SW, 0.012, 0, 0.12); B.rbox(0.1, 0.006, 0.008, ...hi(0.205, 0.168), RE, 0.002);
    fzPaar((v) => {
      const G = [[0.43, -1], [0.475, -1], [0.497, -0.2], [0.478, 1], [0.42, 1], [0.34, 1], [0.24, 1], [0.15, 1]].map(([y, h], i) => { const x = (i < 4 ? 0.098 : 0.108 + (i - 4) * 0.012) * v, p = vorn(y, x, 0.006, h < 0 ? -1 : 1); if (i === 2) p[2] = vorn(0.475, 0)[2] - 0.11; return p; });
      fzBand(B, fzBogen(G, 3), 0.04, 0.011, SW, v); B.rbox(0.03, 0.02, 0.012, ...vorn(0.3, 0.128 * v, 0.014), HG, 0.004, 0.5 * v);
    });
    B.tube([vorn(0.365, -0.112, 0.014), vorn(0.365, 0, 0.007), vorn(0.365, 0.112, 0.014)], 0.006, SW, 6); B.rbox(0.03, 0.018, 0.012, ...vorn(0.365, 0, 0.01), HG, 0.004); B.tube([hi(0.08, 0.06, 0.137), hi(0.5, 0.075, 0.118)], 0.011, 0xb9bec4, 8); for (const y of [0.16, 0.34]) B.rbox(0.03, 0.02, 0.05, ...hi(y, 0.064, 0.133), SW, 0.006);
  } else { // Kapuze, zusammengerollt im Nacken, und Brustgurt mit Funkgerät
    fzForm(B, [[0.1, 0.515, 0.1, 0.028, 0.028], [0.085, 0.5, 0.05, 0.036, 0.036], [0, 0.485, 0.022, 0.05, 0.046], [-0.085, 0.5, 0.05, 0.036, 0.036], [-0.1, 0.515, 0.1, 0.028, 0.028]], { ts: 16, seg: 12, ref: [0, 1, 0], falte: (t, w) => fzFalte(t, w, 0.5, 0.4, 0.004, 1, 40, 2), farbe: () => [q.jacke, 0] });
    B.rbox(0.05, 0.085, 0.03, ...vorn(0.36, -0.095, 0.012), 0x17191c, 0.008, -0.4, -0.25); B.tube([vorn(0.4, -0.113, 0.016), vorn(0.475, -0.12, 0.03)], 0.005, 0x17191c, 6);
  }
  return B.build();
}
// flaches Band entlang P (Gurte): Breite quer zur Laufrichtung in x
function fzBand(B, P, b, d, f) {
  for (let i = 0; i < P.length - 1; i++) { const A = new THREE.Vector3(...P[i]), E = new THREE.Vector3(...P[i + 1]), D = E.clone().sub(A), L = D.length(), y = D.normalize(), x = new THREE.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = new THREE.Vector3().crossVectors(x, y); B.add(new THREE.BoxGeometry(b, L * 1.12, d), f, new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(E).multiplyScalar(0.5))); }
}
// Kopf, Nullpunkt = Hals: Helm mit Kinnbügel, Schirm, Lüftung und Streifen, darunter Sturmhaube, Gesicht und Brille mit Band
function fzKopf(art) {
  const B = new GB(), q = FZ_MENSCH[art], HE = 0xf1f3f4, SW = 0x191b1f, HG = 0x3a3e45, M = [0, 0.168, 0.058], D = Math.PI / 180;
  // Schale: th von oben, ph von vorn; unten vorn zum Kinnbügel ausgezogen
  const P = (th, ph, f = 1, d = 0) => { const s = Math.sin(th), c = Math.cos(th), vo = Math.max(0, Math.cos(ph)), kinn = vo ** 1.6 * smoothstep(96 * D, 124 * D, th) * 0.062, na = Math.max(0, -Math.cos(ph)) * smoothstep(105 * D, 150 * D, th) * 0.018; return [M[0] + (0.129 * s * f + d * s) * Math.sin(ph), M[1] + 0.142 * c * f + d * c, M[2] + (0.158 * s * f + kinn * f - na + d * s) * Math.cos(ph)]; };
  const offen = (th, ph) => Math.abs(ph) < 66 * D && th > 62 * D && th < 113 * D;
  const netz = (T, H, f, d, farbe, weg) => { const nor = (a, b) => { const e = 0.02, u = new THREE.Vector3(...P(a + e, b, f, d)).sub(new THREE.Vector3(...P(Math.max(0.001, a - e), b, f, d))), v = new THREE.Vector3(...P(a, b + e, f, d)).sub(new THREE.Vector3(...P(a, b - e, f, d))), n = u.cross(v).normalize(), p = P(a, b, f, d); return n.dot(new THREE.Vector3(p[0] - M[0], p[1] - M[1], p[2] - M[2])) < 0 ? n.negate() : n; }, F = new Map();
    for (let i = 0; i < T.length - 1; i++) for (let j = 0; j < H.length - 1; j++) { const a = (T[i] + T[i + 1]) / 2, b = (H[j] + H[j + 1]) / 2; if (weg && weg(a, b)) continue; const [fa, mt] = farbe(a, b), k = fa + '|' + mt, L = F.get(k) || F.set(k, { fa, mt, p: [], n: [] }).get(k), E = [[T[i], H[j]], [T[i], H[j + 1]], [T[i + 1], H[j + 1]], [T[i + 1], H[j]]];
      for (const Q of [[0, 1, 2], [0, 2, 3]]) { const V = Q.map((e) => new THREE.Vector3(...P(Math.max(0.001, E[e][0]), E[e][1], f, d))), N = Q.map((e) => nor(Math.max(0.03, E[e][0]), E[e][1])), g = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])); if (g.lengthSq() < 1e-16) continue; for (const e of g.dot(N[0]) + g.dot(N[1]) < 0 ? [0, 2, 1] : [0, 1, 2]) { L.p.push(V[e].x, V[e].y, V[e].z); L.n.push(N[e].x, N[e].y, N[e].z); } } }
    for (const { fa, mt, p, n } of F.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex([...Array(p.length / 3).keys()]); B.mt(mt).round(g, fa); } B.mt(0); };
  const gr = (...L) => L.map((v) => v * D), TH = gr(0, 9, 18, 28, 38, 46, 54, 62, 71, 80, 89, 97, 105, 113, 121, 129, 137, 145), PH = gr(-180, -168, -156, -144, -132, -120, -108, -96, -86, -76, -66, -55, -44, -33, -22, -11, 0, 11, 22, 33, 44, 55, 66, 76, 86, 96, 108, 120, 132, 144, 156, 168, 180);
  netz(TH, PH, 1, 0, (a, b) => { const g = Math.abs(b) / D, t = a / D; if (t > 137) return [SW, 0]; if (g > 66 && g < 144 && t > 97 && t < 121) return [q.jacke, MT.LACK]; if (g < 22 && t > 113) return [HG, 0]; return [HE, MT.LACK]; }, offen);
  // Streifen über den Scheitel, am Hinterkopf schmaler
  { const Q = []; for (let i = 0; i <= 18; i++) { const w = lerp(-60, 104, i / 18) * D, br = lerp(0.034, 0.02, i / 18); Q.push([-1, -0.72, -0.68, 0, 0.68, 0.72, 1].map((x) => { const u = x * br, k = Math.sqrt(1 - (u / 0.129) ** 2) * 1.008; return [u, M[1] + 0.142 * k * Math.cos(w), M[2] - 0.158 * k * Math.sin(w)]; })); } fzHaut(B, Q, (j) => [j === 0 || j === 5 ? q.akzent : q.jacke, MT.LACK], () => M, false); }
  // Rand der Öffnung, Dichtung am Hals, innen Polster und Gesicht
  const rand = []; for (let i = 0; i <= 12; i++) rand.push(P(62 * D, (-66 + 11 * i) * D, 1, 0.001)); for (let i = 1; i <= 6; i++) rand.push(P((62 + 8.5 * i) * D, 66 * D, 1, 0.001)); for (let i = 1; i <= 12; i++) rand.push(P(113 * D, (66 - 11 * i) * D, 1, 0.001)); for (let i = 1; i <= 6; i++) rand.push(P((113 - 8.5 * i) * D, -66 * D, 1, 0.001)); B.tube(rand, 0.0055, SW, 6);
  B.tube(Array.from({ length: 25 }, (_, i) => P(145 * D, i * 15 * D, 0.97)), 0.011, SW, 6); B.round(new THREE.SphereGeometry(1, 20, 14), SW, B.mat(M[0], M[1] - 0.006, M[2] - 0.006, 0, 0, 0, 0.116, 0.128, 0.143));
  B.round(new THREE.SphereGeometry(1, 16, 12), 0xd9a684, B.mat(0, M[1] - 0.018, M[2] + 0.052, 0, 0, 0, 0.074, 0.07, 0.092)); fzForm(B, [[0, M[1] + 0.004, M[2] + 0.136, 0.01, 0.01], [0, M[1] - 0.022, M[2] + 0.148, 0.014, 0.014], [0, M[1] - 0.036, M[2] + 0.145, 0.015, 0.012]], { ts: 4, seg: 8, farbe: () => [0xd9a684, 0] }); // Nase
  // Brille: Rahmen, verspiegelte Scheibe, Band um den Helm mit Schnalle
  const bt = gr(69, 74, 80, 86, 92, 98, 103), bp = gr(-56, -46, -35, -23, -12, 0, 12, 23, 35, 46, 56), unten = (b) => 103 * D - 9 * D * Math.max(0, 1 - Math.abs(b) / (16 * D)); // Ausschnitt für die Nase
  { const V = [], N = [], I = [], m = bp.length; for (const a of bt) for (const b of bp) { const t = lerp(69 * D, unten(b), (a - 69 * D) / (34 * D)), p = P(t, b, 1, 0.006); V.push(...p); const n = new THREE.Vector3((p[0] - M[0]) / 0.0166, (p[1] - M[1]) / 0.06, (p[2] - M[2]) / 0.025).normalize(); N.push(n.x, n.y, n.z); } for (let i = 0; i < bt.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); B.mt(MT.AUTOGLAS).round(g, 0x7a4a1c).mt(0); }
  const ra = [...bp.map((b) => P(68 * D, b, 1, 0.004)), P(78 * D, 61 * D, 1, 0.003), P(94 * D, 61 * D, 1, 0.003), ...bp.slice().reverse().map((b) => P(unten(b) + 1.5 * D, b, 1, 0.004)), P(94 * D, -61 * D, 1, 0.003), P(78 * D, -61 * D, 1, 0.003)]; ra.push(ra[0]); B.tube(ra, 0.0095, HG, 8);
  netz(gr(78, 83, 89, 94), [...gr(60, 72, 84, 96, 108, 120, 132, 144, 156, 168, 180, 192, 204, 216, 228, 240, 252, 264, 276, 288, 300)], 1, 0.005, (a) => [a > 83 * D && a < 89 * D ? q.akzent : SW, 0]); B.rbox(0.014, 0.034, 0.03, ...P(86 * D, 69 * D, 1, 0.006), HG, 0.004, 0.35); B.rbox(0.014, 0.034, 0.03, ...P(86 * D, -69 * D, 1, 0.006), HG, 0.004, -0.35);
  // Schirm: gewölbte Platte mit Mittelrippe, seitlich verschraubt
  { const O = [], U = []; for (let i = 0; i <= 5; i++) { const t = i / 5, br = 0.118 - 0.034 * t * t, z = M[2] + 0.088 + 0.155 * t, y = M[1] + 0.112 + 0.03 * t - 0.022 * t * t, R = []; for (let j = 0; j <= 10; j++) { const x = (j / 5 - 1), zi = z - Math.abs(x) ** 2.4 * 0.05 * (0.5 + t); R.push([x * br, y - x * x * 0.04, zi]); } O.push(R); U.push(R.map((p) => [p[0], p[1] - 0.007, p[2]])); }
    fzHaut(B, O, (j) => [j > 3 && j < 6 ? HE : q.jacke, MT.LACK], () => [0, -3, 0], false); fzHaut(B, U, () => [SW, 0], () => [0, 9, 0], false); B.tube([...O.map((R) => R[0]), ...O[5].slice(1, 10), ...O.slice().reverse().map((R) => R[10])].map((p) => [p[0], p[1] - 0.0035, p[2]]), 0.0045, SW, 6); fzPaar((v) => { B.tube([[0.116 * v, M[1] + 0.07, M[2] + 0.085], [0.12 * v, M[1] + 0.045, M[2] + 0.04]], 0.012, q.jacke, 6); B.sphere(0.013, 0.122 * v, M[1] + 0.045, M[2] + 0.04, HG, 1, 8); }); }
  // Lüftungsschlitze an Kinn, Stirn und hinten
  for (const y of [0, 1, 2]) B.rbox(0.05 - y * 0.008, 0.006, 0.012, ...P((118 + y * 5) * D, 0, 1, 0.001), SW, 0.002); fzPaar((v) => { for (const [a, b] of [[120, 32], [126, 30]]) B.rbox(0.028, 0.008, 0.01, ...P(a * D, b * D * v, 1, 0), SW, 0.002, 0.55 * v); B.rbox(0.016, 0.008, 0.04, ...P(40 * D, 42 * D * v, 1, 0.001), SW, 0.003, 0.2 * v, 0.55); B.rbox(0.03, 0.01, 0.014, ...P(64 * D, 155 * D * v, 1, 0.001), SW, 0.003); });
  return B.build();
}
// Becken, Beine und Stiefel (sitzen fest auf dem Fahrzeug)
function fzBeine(art) {
  const B = new GB(), q = FZ_MENSCH[art], [sy, sz] = q.sitz, HO = q.hose, SW = 0x17191c, HG = 0x3a3e45, RE = 0xe4e8ea;
  fzForm(B, [[0, sy - 0.03, sz - 0.02, 0.155, 0.125], [0, sy + 0.02, sz - 0.012, 0.163, 0.132], [0, sy + 0.08, sz - 0.004, 0.15, 0.12]], { ts: 6, seg: 20, eck: 2.5, farbe: () => [HO, 0] });
  fzPaar((v) => {
    const k = [q.knie[0] * v, q.knie[1], q.knie[2]], f = [q.fuss[0] * v, q.fuss[1], q.fuss[2]], h = [0.078 * v, sy + 0.035, sz + 0.03], kn = [k[0], f[1] + 0.2, f[2] - 0.055], mi = (a, b, t, x = 0, y = 0, z = 0) => [lerp(a[0], b[0], t) + x * v, lerp(a[1], b[1], t) + y, lerp(a[2], b[2], t) + z]; kn[0] = lerp(k[0], f[0], 0.72);
    // Oberschenkel, Knie mit Schoner, Unterschenkel
    fzForm(B, [[...h, 0.088, 0.085], [...mi(h, k, 0.35, 0.008, 0.012), 0.094, 0.092], [...mi(h, k, 0.72, 0.004, 0.008), 0.08, 0.08], [...k, 0.071, 0.073]], { ts: 18, seg: 16, falte: (t, w) => fzFalte(t, w, 0.12, 0.16, 0.007, 0, 50, 2) + fzFalte(t, w, 0.9, 0.14, 0.006, Math.PI, 56, 1.5), farbe: (t, w) => [v * Math.sin(w) > 0.9 && t > 0.15 && t < 0.86 ? q.jacke : HO, 0] });
    fzForm(B, [[k[0], k[1] - 0.004, k[2], 0.07, 0.072], [...mi(k, kn, 0.3, 0.004, 0, -0.012), 0.069, 0.073], [...mi(k, kn, 0.7, 0, 0, -0.01), 0.062, 0.068], [...kn, 0.062, 0.066]], { ts: fzRinge(18, 0.62, 0.69), seg: 16, falte: (t, w) => fzFalte(t, w, 0.08, 0.12, 0.006, Math.PI, 60, 1.5) + fzFalte(t, w, 0.9, 0.18, 0.008, 1, 44, 2), farbe: (t) => [t > 0.62 && t < 0.69 ? RE : HO, 0] });
    { const n = new THREE.Vector3(0.25 * v, 0.55, 0.8).normalize(), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); for (const [r, d, fa] of [[0.064, 0.022, HG], [0.05, 0.036, SW]]) B.round(new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), fa, new THREE.Matrix4().compose(new THREE.Vector3(...k).addScaledVector(n, d), Q, new THREE.Vector3(1, 0.72, 1.1))); }
    // Stiefel: Schaft mit drei Schnallen, Fuß, Sohle mit Absatz
    const a = [f[0], f[1] + 0.045, f[2] - 0.07], ob = [lerp(f[0], kn[0], 0.8), f[1] + 0.25, f[2] - 0.062];
    fzForm(B, [[...a, 0.05, 0.062], [lerp(a[0], ob[0], 0.4), f[1] + 0.12, a[2] + 0.002, 0.05, 0.06], [...ob, 0.064, 0.072]], { ts: fzRinge(10, 0.9), seg: 16, rund: 0.1, falte: (t) => (t > 0.9 ? 0.004 : 0.002 * Math.sin(t * 30)), farbe: (t) => [t > 0.9 ? HG : SW, 0] });
    fzForm(B, [[f[0], f[1] + 0.006, f[2] - 0.11, 0.041, 0.044], [f[0], f[1] + 0.02, f[2] - 0.05, 0.047, 0.056], [f[0] + 0.004 * v, f[1] + 0.004, f[2] + 0.04, 0.05, 0.042], [f[0] + 0.006 * v, f[1] - 0.008, f[2] + 0.11, 0.047, 0.033], [f[0] + 0.005 * v, f[1] - 0.012, f[2] + 0.145, 0.037, 0.026]], { ts: 12, seg: 14, eck: 2.5, farbe: (t) => [t > 0.84 ? HG : SW, 0] });
    for (const [z, l, w] of [[0.07, 0.17, 0.103], [-0.095, 0.085, 0.092]]) B.rbox(w, 0.026, l, f[0] + 0.003 * v, f[1] - 0.038, f[2] + z, 0x0e0f11, 0.008); B.rbox(0.088, 0.014, 0.1, f[0], f[1] - 0.03, f[2] - 0.02, 0x0e0f11, 0.004);
    for (const [t, r] of [[0.25, 0.062], [0.52, 0.066], [0.8, 0.072]]) { const c = [lerp(a[0], ob[0], t), lerp(a[1], ob[1], t), lerp(a[2], ob[2], t)]; B.tube(Array.from({ length: 9 }, (_, i) => { const w = -0.6 + i * 0.4; return [c[0] + Math.sin(w) * r * 0.9 * v, c[1] + 0.006, c[2] + Math.cos(w) * (r + 0.004)]; }), 0.0065, HG, 6); B.rbox(0.014, 0.024, 0.036, c[0] + r * 0.9 * v, c[1] + 0.006, c[2] + 0.012, 0xc9ced3, 0.004); }
  });
  return B.build();
}
// Arm zwischen Schulter S und Handgelenk H (THREE.Vector3): Lage und Drehung von Oberarm o und Unterarm u (Object3D). Der Ellbogen weicht nach
// außen, unten und hinten aus; reicht die Länge nicht, strecken sich beide Teile ein wenig
const FZ_V = Array.from({ length: 6 }, () => new THREE.Vector3()), FZ_M = new THREE.Matrix4();
function fzArm(S, H, v, o, u) {
  const [D, K, E, X, Y, Z] = FZ_V, [a, b] = FZ_ARM; D.copy(H).sub(S); const d0 = D.length(), f = Math.max(1, d0 / (a + b) / 0.985), A = a * f, C = b * f, d = Math.max(d0, 0.08); D.normalize();
  const c = clamp((A * A + d * d - C * C) / (2 * A * d), -1, 1); K.set(0.62 * v, -0.72, -0.32).addScaledVector(D, -K.dot(D)).normalize(); E.copy(S).addScaledVector(D, A * c).addScaledVector(K, A * Math.sqrt(1 - c * c));
  for (const [t, p, q, l] of [[o, S, E, a], [u, E, H, b]]) { Y.copy(q).sub(p); const L = Y.length(); Y.normalize(); Z.copy(K).addScaledVector(Y, -K.dot(Y)).normalize(); X.crossVectors(Y, Z); t.position.copy(p); t.quaternion.setFromRotationMatrix(FZ_M.makeBasis(X, Y, Z)); t.scale.set(1, L / l, 1); }
}
// Zu Fuß (laufen.js): [Becken, Oberschenkel, Unterschenkel, Stiefel, Hand], je vom oberen Gelenk bei 0 nach unten (−y), die Hand nach +y wie der
// Unterarm; links gebaut, rechts gespiegelt. FZ_BEIN: Länge Oberschenkel, Unterschenkel, Höhe des Knöchels
const FZ_BEIN = [0.43, 0.42, 0.095];
function fzGehen(art) {
  const q = FZ_MENSCH[art], HO = q.hose, SW = 0x17191c, HG = 0x3a3e45, RE = 0xe4e8ea, HS = 0x1b1d21, [A, L, K] = FZ_BEIN, be = new GB(), os = new GB(), us = new GB(), st = new GB(), ha = new GB();
  fzForm(be, [[0, -0.1, -0.008, 0.15, 0.118], [0, -0.03, -0.012, 0.172, 0.135], [0, 0.05, -0.004, 0.168, 0.13], [0, 0.11, 0, 0.158, 0.122]], { ts: 9, seg: 20, eck: 2.5, rund: 0.4, falte: (t, w) => fzFalte(t, w, 0.3, 0.3, 0.004, 0, 40, 2), farbe: () => [HO, 0] });
  fzForm(os, [[0, 0.05, 0, 0.078, 0.09], [0.004, -0.06, 0.004, 0.092, 0.1], [0.002, -A * 0.55, 0.006, 0.082, 0.088], [0, -A * 0.9, 0.002, 0.071, 0.075], [0, -A - 0.01, 0, 0.068, 0.071]], { ts: 18, seg: 16, falte: (t, w) => fzFalte(t, w, 0.16, 0.16, 0.005, 0, 50, 2) + fzFalte(t, w, 0.92, 0.12, 0.005, Math.PI, 56, 1.5), farbe: (t, w) => [Math.sin(w) > 0.9 && t > 0.2 && t < 0.88 ? q.jacke : HO, 0] });
  for (const [r, d, f] of [[0.06, 0.03, HG], [0.046, 0.044, SW]]) os.round(new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), f, new THREE.Matrix4().compose(new THREE.Vector3(0, -A + 0.01, d), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.1, 1).normalize()), new THREE.Vector3(1, 0.72, 1.15))); // Knieschoner
  fzForm(us, [[0, 0.02, 0, 0.066, 0.068], [0.002, -L * 0.25, -0.012, 0.07, 0.076], [0, -L * 0.6, -0.008, 0.066, 0.072], [0, -L * 0.72, -0.004, 0.07, 0.076]], { ts: fzRinge(16, 0.55, 0.64), seg: 16, falte: (t, w) => fzFalte(t, w, 0.1, 0.12, 0.005, Math.PI, 60, 1.5) + fzFalte(t, w, 0.9, 0.18, 0.007, 1, 44, 2), farbe: (t) => [t > 0.55 && t < 0.64 ? RE : HO, 0] });
  // Schaft des Stiefels gehört zum Unterschenkel, Fuß und Sohle drehen um den Knöchel
  fzForm(us, [[0, -L + 0.01, 0, 0.049, 0.059], [0, -L * 0.82, -0.004, 0.052, 0.062], [0, -L * 0.62, -0.006, 0.064, 0.071]], { ts: fzRinge(10, 0.88), seg: 16, rund: 0.3, falte: (t) => (t > 0.88 ? 0.004 : 0.002 * Math.sin(t * 30)), farbe: (t) => [t > 0.88 ? HG : SW, 0] });
  for (const y of [0.9, 0.78, 0.67]) us.tube(Array.from({ length: 9 }, (_, i) => { const w = -0.8 + i * 0.4, r = 0.058 + (0.9 - y) * 0.06; return [Math.sin(w) * r * 0.9, -L * y, Math.cos(w) * (r + 0.008) - 0.003]; }), 0.0065, HG, 6);
  fzForm(st, [[0, -0.036, -0.062, 0.042, 0.046], [0, -0.016, -0.004, 0.05, 0.062], [0.003, -0.036, 0.085, 0.05, 0.043], [0.005, -0.048, 0.155, 0.047, 0.033], [0.004, -0.052, 0.19, 0.036, 0.026]], { ts: 12, seg: 14, eck: 2.5, farbe: (t) => [t > 0.84 ? HG : SW, 0] });
  for (const [z, l, w] of [[0.115, 0.17, 0.103], [-0.055, 0.09, 0.092]]) st.rbox(w, 0.026, l, 0.003, -K, z, 0x0e0f11, 0.008); st.rbox(0.088, 0.016, 0.12, 0, -K + 0.012, 0.03, 0x0e0f11, 0.004);
  // Hand im Handschuh, locker gekrümmt
  fzForm(ha, [[0, -0.05, 0, 0.044, 0.046], [0, -0.015, 0, 0.036, 0.036], [0, 0.03, 0, 0.027, 0.042], [0, 0.075, 0.002, 0.026, 0.046], [-0.003, 0.1, 0.002, 0.02, 0.043]], { ts: fzRinge(10, 0.2, 0.34), seg: 14, eck: 2.5, rund: 0.4, farbe: (t) => [t > 0.2 && t < 0.34 ? 0x30343a : HS, 0] });
  for (let k = 0; k < 4; k++) { const z = (k - 1.5) * 0.022, l = [0.9, 1, 0.97, 0.82][k]; ha.tube(fzBogen([[-0.003, 0.085, z], [-0.006, 0.115 * l + 0.008, z], [-0.022, 0.145 * l, z], [-0.042, 0.152 * l, z]], 2), 0.0115, HS, 7); }
  ha.tube(fzBogen([[0, 0.025, 0.03], [-0.012, 0.055, 0.052], [-0.024, 0.088, 0.054]], 2), 0.0125, HS, 7); ha.rbox(0.012, 0.05, 0.05, 0.025, 0.05, 0, q.jacke, 0.004);
  return [be, os, us, st, ha].map((b) => b.build());
}
const fzPerson = (art) => ({ gehen: fzGehen(art), arme: fzHaende(art), fahrer: fzRumpf(art), kopf: fzKopf(art), beine: fzBeine(art), oberarm: fzOberarm(art), unterarm: fzUnterarm(art) });

// ---------- Skidoo ----------
function makeSkidoo() {
  const F = FZ.skidoo, B = new GB(), SW = 0x17191c, GR = 0x2a2d32, OR = 0xe9731a, WS = 0xeceeef, AL = 0x8c9298, LA = MT.AUTOLACK, OL = MT.LACK;
  // Haube und Seitenteile: Querschnitte von der Sitzbank bis zur Nase, je von unten außen zur Mitte oben
  const Q = [
    [-0.14, [[0.24, 0.46], [0.3, 0.54], [0.33, 0.66], [0.325, 0.715], [0.3, 0.86], [0.17, 0.955], [0, 0.965]]],
    [0.1, [[0.29, 0.42], [0.4, 0.5], [0.455, 0.69], [0.45, 0.76], [0.39, 0.93], [0.22, 1.035], [0, 1.045]]],
    [0.36, [[0.32, 0.38], [0.46, 0.47], [0.525, 0.72], [0.515, 0.79], [0.43, 0.955], [0.25, 1.06], [0, 1.075]]],
    [0.62, [[0.31, 0.37], [0.46, 0.45], [0.53, 0.7], [0.515, 0.775], [0.42, 0.925], [0.24, 1.0], [0, 1.03]]],
    [0.86, [[0.26, 0.4], [0.39, 0.47], [0.465, 0.665], [0.45, 0.74], [0.37, 0.87], [0.2, 0.925], [0, 0.965]]],
    [1.06, [[0.19, 0.46], [0.28, 0.52], [0.35, 0.64], [0.34, 0.7], [0.29, 0.81], [0.15, 0.86], [0, 0.9]]],
    [1.19, [[0.11, 0.54], [0.16, 0.57], [0.21, 0.63], [0.205, 0.67], [0.17, 0.755], [0.09, 0.8], [0, 0.835]]],
    [1.24, [[0.07, 0.58], [0.1, 0.6], [0.13, 0.64], [0.125, 0.67], [0.1, 0.73], [0.05, 0.765], [0, 0.785]]],
  ].map(([z, P]) => P.map(([x, y]) => [x, y, z]));
  const band = [[SW, 0], [WS, LA], [OR, LA], [SW, 0], [GR, 0], [SW, 0]], mi = (i) => [0, 0.68, Q[i][0][2] - (i > 5 ? 0.3 : 0)];
  fzHaut(B, Q, (j) => band[j], mi, true, true);
  // Nase mit Kühlergitter; schwarzer Keil und oranger Streifen auf den Seitenteilen
  B.rbox(0.2, 0.17, 0.06, 0, 0.575, 1.22, SW, 0.02); for (let k = 0; k < 4; k++) B.rbox(0.17, 0.012, 0.02, 0, 0.6 + k * 0.034, 1.252, GR, 0.004);
  fzPaar((v) => { B.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([[0.457, 0.53, 0.06], [0.545, 0.685, 0.44], [0.482, 0.49, 0.5], [0.482, 0.49, 0.5], [0.545, 0.685, 0.44], [0.515, 0.57, 0.72]].flatMap(([x, y, z]) => [x * v, y, z]), 3)), SW); });
  B.rbox(0.5, 0.1, 0.9, 0, 0.34, 0.66, SW, 0.03); // Wanne
  // Scheinwerfer: dunkles Gehäuse, je zwei LED-Felder
  fzPaar((v) => {
    B.rbox(0.25, 0.085, 0.13, 0.205 * v, 0.755, 1.07, 0x0d0f11, 0.025, 0.6 * v, 0.25, -0.2 * v); B.mt(MT.AUTOGLAS); for (const k of [0, 1]) B.rbox(0.09, 0.042, 0.04, (0.155 + k * 0.088) * v, 0.785 - k * 0.018, 1.155 - k * 0.062, 0xf4f7fa, 0.01, 0.6 * v, 0.25, -0.2 * v); B.mt(0);
    // Luftschlitze und Zierlinien der Seitenteile, Fußraum
    for (let k = 0; k < 4; k++) B.rbox(0.02, 0.018, 0.17, (0.497 - k * 0.018) * v, 0.8 + k * 0.03, 0.5 - k * 0.02, 0x0b0c0e, 0.006, 0, -0.1, 0.42 * v);
    B.rbox(0.03, 0.05, 0.2, 0.37 * v, 0.95, 0.16, GR, 0.01, 0, 0, 0.9 * v);
  });
  // Armaturenträger und Anzeige
  B.rbox(0.44, 0.11, 0.2, 0, 1.03, 0.4, SW, 0.035, 0, -0.62); B.rbox(0.26, 0.05, 0.15, 0, 1.125, 0.385, 0x0c0d0f, 0.012, 0, -0.72);
  fzPaar((v) => { B.round(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), GR, B.mat(0.17 * v, 1.092, 0.325, 0, -0.62)); B.rbox(0.07, 0.03, 0.06, 0.19 * v, 1.055, 0.27, SW, 0.01, 0, -0.5); });
  // Tunnel, Trittbretter mit Rand und Zacken, Schneelappen
  B.mt(MT.METAL).rbox(0.48, 0.24, 1.75, 0, 0.46, -0.66, 0x3a3e44, 0.03).mt(0);
  fzPaar((v) => {
    B.rbox(0.22, 0.03, 1.5, 0.35 * v, 0.335, -0.42, GR, 0.008); B.tube([[0.455 * v, 0.355, 0.34], [0.455 * v, 0.355, -1.16]], 0.014, AL, 6); for (let k = 0; k < 11; k++) B.rbox(0.15, 0.014, 0.022, 0.35 * v, 0.362, 0.2 - k * 0.128, AL, 0.004);
    B.rbox(0.03, 0.14, 1.5, 0.245 * v, 0.34, -0.42, 0x3a3e44, 0.008);
    B.tube(fzBogen([[0.43 * v, 0.36, 0.3], [0.46 * v, 0.52, 0.4], [0.4 * v, 0.58, 0.44]], 3), 0.016, OR, 7); // Zehenbügel
  });
  B.rbox(0.56, 0.38, 0.02, 0, 0.2, -1.6, 0x131416, 0.006, 0, 0.16); B.rbox(0.36, 0.05, 0.02, 0, 0.57, -1.56, 0xa51a14, 0.006, 0, 0.16); // Schneelappen, Rücklicht
  // Raupe: Band um Antrieb vorn oben, Umlenkrollen und Gleitkufen
  const L = fzRaupe(); for (const [r, z, y] of [[0.14, 0.3, 0.36], [0.11, -1.36, 0.2], [0.085, -0.1, 0.13], [0.085, -0.55, 0.12], [0.085, -1.0, 0.12]]) fzPaar((v) => { B.round(new THREE.CylinderGeometry(r, r, 0.03, 16), 0x3b3f45, B.mat(0.2 * v, y, z, 0, 0, Math.PI / 2)); B.round(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.04, 10), AL, B.mat(0.2 * v, y, z, 0, 0, Math.PI / 2)); });
  B.tube([[-0.21, 0.36, 0.3], [0.21, 0.36, 0.3]], 0.02, AL, 6); B.tube([[-0.21, 0.2, -1.36], [0.21, 0.2, -1.36]], 0.018, AL, 6);
  fzPaar((v) => { B.tube([[0.12 * v, 0.1, 0.02], [0.12 * v, 0.07, -0.15], [0.12 * v, 0.07, -1.34]], 0.022, GR, 6); B.tube([[0.12 * v, 0.07, -1.3], [0.12 * v, 0.2, -1.36]], 0.018, GR, 6); B.tube([[0.14 * v, 0.1, -0.35], [0.17 * v, 0.5, -0.05]], 0.02, AL, 6); B.tube([[0.14 * v, 0.1, -0.95], [0.17 * v, 0.5, -0.65]], 0.02, AL, 6); B.tube([[0.1 * v, 0.14, -0.6], [0.1 * v, 0.48, -0.9]], 0.032, OR, 8); });
  { // geschlossenes Band
    const n = 64, pos = [], nor = [], q = (s, x, d) => { const p = L.at(s * L.len / n); return [[x, p.y + p.ny * d, p.z + p.nz * d], [0, p.ny, p.nz]]; };
    for (let i = 0; i < n; i++) for (const [d, s] of [[0, 1], [-0.016, -1]]) for (const [a, x] of [[i, -0.3], [i, 0.3], [i + 1, 0.3], [i, -0.3], [i + 1, 0.3], [i + 1, -0.3]]) { const [p, m] = q(a, x, d); pos.push(...p); nor.push(0, m[1] * s, m[2] * s); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex([...Array(pos.length / 3).keys()]); B.round(g, 0x131417);
  }
  // Vorderachse: Querlenker und Federbeine bis zu den Ski
  fzPaar((v) => {
    const k = [0.47 * v, 0.27, 1.02]; for (const z of [0.82, 1.14]) B.tube([[0.2 * v, 0.4, Math.min(z, 1.04)], k], 0.014, SW, 6); B.tube([[0.2 * v, 0.54, 0.98], [0.46 * v, 0.38, 1.02]], 0.014, SW, 6);
    B.tube([[0.26 * v, 0.64, 0.97], [0.42 * v, 0.3, 1.02]], 0.02, AL, 8); B.tube([[0.27 * v, 0.62, 0.972], [0.38 * v, 0.385, 1.007]], 0.036, OR, 10); for (let j = 0; j < 6; j++) { const t = j / 5; B.round(new THREE.TorusGeometry(0.037, 0.007, 5, 12), 0xc85f12, B.mat(lerp(0.275, 0.378, t) * v, lerp(0.61, 0.39, t), lerp(0.974, 1.006, t), 0, Math.PI / 2, -0.43 * v)); }
  });
  // Rammbügel vorn und Schutzbügel an den Seiten
  B.tube(fzBogen([[-0.4, 0.5, 0.98], [-0.34, 0.52, 1.26], [-0.2, 0.53, 1.42], [0.2, 0.53, 1.42], [0.34, 0.52, 1.26], [0.4, 0.5, 0.98]], 4), 0.018, OR, 8); B.tube(fzBogen([[-0.2, 0.53, 1.42], [-0.17, 0.68, 1.37], [0.17, 0.68, 1.37], [0.2, 0.53, 1.42]], 3), 0.014, OR, 7);
  fzPaar((v) => { B.tube([[0.08 * v, 0.6, 1.2], [0.19 * v, 0.53, 1.415]], 0.015, OR, 6); B.tube([[0.385 * v, 0.5, 0.98], [0.24 * v, 0.44, 0.9]], 0.015, OR, 6); });
  // Sitzbank in zwei Stufen, Rückenlehne
  const sitz = [[0.06, 0.1, 0.9, 0.14], [-0.1, 0.17, 0.9, 0.17], [-0.34, 0.2, 0.89, 0.19], [-0.56, 0.2, 0.91, 0.2], [-0.66, 0.2, 0.96, 0.2], [-0.94, 0.19, 0.965, 0.2], [-1.0, 0.17, 0.94, 0.19]].map(([z, a, y, b]) => [[b + 0.01, 0.68, z], [b + 0.03, 0.78, z], [b + 0.01, y - 0.05, z], [a * 0.72, y - 0.006, z], [0, y, z]]);
  fzHaut(B, sitz, (j) => [j > 1 ? 0x202327 : SW, j > 1 ? MT.POLSTER : 0], (i) => [0, 0.72, sitz[i][0][2]]); B.rbox(0.38, 0.27, 0.03, 0, 0.68, -0.995, SW, 0.01); fzPaar((v) => B.tube([[0.215 * v, 0.8, 0], [0.235 * v, 0.8, -0.95]], 0.006, OR, 5));
  // Träger, Transportkiste mit Deckel und Spannverschlüssen
  B.tube([[-0.36, 0.72, -0.98], [-0.36, 0.72, -1.58], [0.36, 0.72, -1.58], [0.36, 0.72, -0.98], [-0.36, 0.72, -0.98]], 0.016, OR, 7); for (const z of [-1.1, -1.28, -1.46]) B.tube([[-0.36, 0.72, z], [0.36, 0.72, z]], 0.011, SW, 6); B.rbox(0.44, 0.05, 0.5, 0, 0.685, -1.28, SW, 0.01);
  B.rbox(0.78, 0.33, 0.5, 0, 0.735, -1.32, 0x1d1f23, 0.045); B.rbox(0.82, 0.085, 0.54, 0, 1.055, -1.32, 0x24272b, 0.035); for (const x of [-0.24, 0, 0.24]) B.rbox(0.1, 0.02, 0.44, x, 1.135, -1.32, SW, 0.008);
  for (const x of [-0.26, 0.26]) { B.rbox(0.05, 0.1, 0.02, x, 1.0, -1.048, AL, 0.006); B.rbox(0.05, 0.1, 0.02, x, 1.0, -1.592, AL, 0.006); } fzPaar((v) => B.rbox(0.02, 0.05, 0.2, 0.4 * v, 0.93, -1.32, SW, 0.008));
  // Bügel hinter der Sitzbank mit Arbeitsscheinwerfern
  const bu = fzBogen([[-0.43, 0.36, -0.9], [-0.44, 0.8, -0.96], [-0.42, 1.2, -1.0], [-0.33, 1.55, -1.02], [-0.22, 1.86, -1.03], [-0.17, 1.93, -1.03], [0.17, 1.93, -1.03], [0.22, 1.86, -1.03], [0.33, 1.55, -1.02], [0.42, 1.2, -1.0], [0.44, 0.8, -0.96], [0.43, 0.36, -0.9]], 3);
  B.tube(bu, 0.019, OR, 9); fzPaar((v) => { B.tube(fzBogen([[0.43 * v, 1.0, -0.98], [0.45 * v, 0.98, -1.3], [0.42 * v, 0.72, -1.56]], 4), 0.015, OR, 7); B.tube([[0.42 * v, 0.72, -1.56], [0.36 * v, 0.72, -1.56]], 0.015, OR, 6); B.tube([[0.44 * v, 0.72, -0.95], [0.36 * v, 0.72, -1.0]], 0.014, OR, 6); });
  B.tube([[-0.26, 1.975, -1.03], [0.26, 1.975, -1.03]], 0.015, SW, 7); fzPaar((v) => { B.tube([[0.1 * v, 1.92, -1.03], [0.1 * v, 1.98, -1.03]], 0.012, SW, 6); B.rbox(0.2, 0.075, 0.08, 0.15 * v, 1.975, -1.03, 0x0f1113, 0.02); B.mt(MT.AUTOGLAS).rbox(0.17, 0.05, 0.02, 0.15 * v, 1.988, -0.985, 0xeef2f5, 0.006).rbox(0.17, 0.05, 0.02, 0.15 * v, 1.988, -1.075, 0xeef2f5, 0.006).mt(0); });
  // Scheibe: gewölbt, unten breit
  const G = new GB(), sch = [[0, 1.04, 0.66, 0.36], [0.35, 1.16, 0.6, 0.35], [0.7, 1.32, 0.5, 0.31], [1, 1.47, 0.39, 0.235]].map(([, y, z, w]) => Array.from({ length: 11 }, (_, i) => { const a = (i / 5 - 1); return [a * w, y, z - a * a * 0.2]; }));
  fzHaut(G, sch, () => [0xcfdde6, 0], () => [0, 1.2, 0], false); B.tube(sch[3].map((p) => [p[0], p[1], p[2]]), 0.006, SW, 5); for (const i of [0, 10]) B.tube(sch.map((R) => R[i]), 0.006, SW, 5); B.tube(sch[0], 0.012, SW, 6);
  for (const i of [2, 8]) { B.tube([sch[1][i], [sch[1][i][0] * 0.95, 1.06, 0.42]], 0.008, SW, 6); }
  // Lenker und Ski
  const H = new GB(); fzLenker(H, 0.4, 0.13, 0.12); H.rbox(0.1, 0.05, 0.09, 0, 0.02, 0.02, SW, 0.015);
  fzPaar((v) => H.add(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI, Math.PI * 0.2, Math.PI * 0.42), SW, H.mat(0.33 * v, 0.095, -0.03, 0, 0, 0, 1.15, 1, 1.05)));
  return { fest: B.build(), glas: G.build(), lenker: H.build(), ski: fzSki(), raupe: [0, 1, 2, 3].map((k) => fzStollen(L, k / 4)), ...fzPerson('skidoo') };
}
// Lauf der Raupe als Schleife: gerade Stücke und Bögen um Antrieb und Umlenkrolle; at(s) = Punkt und Normale nach außen
function fzRaupe() {
  const P = []; const bogen = (z, y, r, a, b, n) => { for (let i = 0; i <= n; i++) { const w = a + (b - a) * i / n; P.push([z + Math.cos(w) * r, y + Math.sin(w) * r]); } };
  bogen(0.3, 0.36, 0.165, 1.75, -0.72, 10); P.push([0.12, 0.085]); P.push([-0.02, 0.04]); P.push([-0.3, 0.036]); P.push([-1.2, 0.036]); bogen(-1.36, 0.2, 0.165, -1.5, -4.55, 10);
  const S = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const len = S[P.length];
  return { len, at(s) { s = ((s % len) + len) % len; let i = 0; while (S[i + 1] < s) i++; const a = P[i], b = P[(i + 1) % P.length], l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l, dz = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; return { z: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, nz: -dy, ny: dz, dz, dy }; } };
}
// Stollen quer über das Band, um den Anteil ph einer Teilung verschoben (vier Stellungen, im Wechsel gezeigt läuft die Raupe)
function fzStollen(L, ph) {
  const B = new GB(), n = Math.round(L.len / FZ.skidoo.teilung), d = L.len / n;
  for (let i = 0; i < n; i++) {
    const p = L.at((i + ph) * d), w = Math.atan2(p.nz, p.ny), q = (x, b) => B.box(b, 0.036, 0.018, x, 0, 0, 0x1e2024);
    void q; for (const [x, b] of i % 2 ? [[-0.2, 0.17], [0.2, 0.17]] : [[0, 0.2], [-0.25, 0.08], [0.25, 0.08]]) B.add(new THREE.BoxGeometry(b, 0.036, 0.018), 0x1e2024, B.mat(x, p.y + p.ny * 0.016, p.z + p.nz * 0.016, 0, w));
  }
  return B.build();
}
// ein Ski um seine Lenkachse (Nullpunkt am Boden unter dem Federbein)
function fzSki() {
  const B = new GB(), SW = 0x15171a, OR = 0xe9731a, P = [[-0.5, 0.045, 0.055], [-0.4, 0.014, 0.075], [0, 0.012, 0.08], [0.32, 0.014, 0.078], [0.46, 0.05, 0.072], [0.56, 0.12, 0.06], [0.61, 0.19, 0.04]];
  fzHaut(B, P.map(([z, y, w]) => [[w, y, z], [w, y + 0.035, z], [w * 0.55, y + 0.022, z], [w * 0.45, y + 0.05, z], [0, y + 0.055, z]]), (j) => [j === 1 ? 0x2a2d32 : SW, 0], (i) => [0, P[i][1], P[i][0]]);
  B.rbox(0.014, 0.02, 0.62, 0, -0.006, -0.05, 0x8c9298, 0.004); // Kufe aus Stahl
  B.tube(fzBogen([[0, 0.09, 0.3], [0, 0.19, 0.42], [0, 0.27, 0.56], [0, 0.22, 0.61]], 4), 0.012, OR, 7); // Haltebügel an der Spitze
  B.rbox(0.07, 0.12, 0.17, 0, 0.055, 0, 0x2a2d32, 0.02); B.tube([[0, 0.14, 0], [-0.03, 0.42, -0.04]], 0.024, 0x8c9298, 8); B.round(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), 0xb4b9be, B.mat(0, 0.12, 0, 0, 0, Math.PI / 2));
  return B.build();
}

// ---------- Quad ----------
function makeQuad() {
  const B = new GB(), SW = 0x17191b, GR = 0x25282b, OL = 0x3d4a38, LA = MT.AUTOLACK, AL = 0x7d8388, R = FZ.quad.r;
  // Haube vom Lenker bis zum Grill, oben flach mit Knick zur Seite
  const Q = [
    [0.12, [[0.2, 0.72], [0.235, 0.8], [0.2, 0.9], [0.12, 0.945], [0, 0.95]]], [0.34, [[0.25, 0.74], [0.3, 0.82], [0.25, 0.925], [0.15, 0.965], [0, 0.975]]],
    [0.6, [[0.3, 0.74], [0.37, 0.82], [0.31, 0.905], [0.17, 0.94], [0, 0.95]]], [0.82, [[0.34, 0.73], [0.41, 0.795], [0.34, 0.865], [0.18, 0.9], [0, 0.91]]], [0.97, [[0.34, 0.72], [0.385, 0.765], [0.32, 0.815], [0.17, 0.845], [0, 0.855]]], [1.03, [[0.3, 0.71], [0.33, 0.74], [0.28, 0.775], [0.15, 0.795], [0, 0.8]]],
  ].map(([z, P]) => P.map(([x, y]) => [x, y, z]));
  fzHaut(B, Q, (j) => (j === 0 ? [GR, 0] : j === 3 ? [0x35412f, LA] : [OL, LA]), (i) => [0, 0.74, Q[i][0][2] - 0.1], true, true);
  // Kotflügel: breite Bögen über den Rädern, außen nach unten gezogen; innen schwarz
  const kot = (zc, r, a0, a1, xi, xa) => {
    const n = 14, P = (off) => Array.from({ length: n + 1 }, (_, i) => { const w = a0 + (a1 - a0) * i / n, f = Math.sin(w), s = (d, e = 0) => [R + 0.06 + Math.sin(w) * (r + d + off), zc + Math.cos(w) * (r + d + off) * 1.08 + e]; const [y1, z1] = s(0.015 + f * 0.02), [y2, z2] = s(0.012), [y3, z3] = s(-0.055); return [[xi, y1, z1], [xa - 0.1, y1, z1], [xa - 0.02, y2, z2], [xa, y3, z3]]; });
    const m = () => [0.3, R, zc]; fzHaut(B, P(0), (j) => (j === 2 ? [SW, 0] : [OL, LA]), m, true, true); // außen
    const I = P(-0.014); fzHaut(B, I, () => [0x0e0f11, 0], (i) => { const p = I[i][1]; return [p[0], p[1] * 2 - R, p[2] * 2 - zc]; });
  };
  kot(0.63, 0.43, 0.28, 3.0, 0.2, 0.585); kot(-0.63, 0.44, 0.1, 2.7, 0.16, 0.6);
  fzPaar((v) => {
    // Seitenteile zwischen den Rädern, Trittwannen mit Rippen
    B.rbox(0.3, 0.13, 0.05, 0.42 * v, 0.29, -0.17, SW, 0.02); B.rbox(0.3, 0.13, 0.05, 0.42 * v, 0.29, 0.2, SW, 0.02);
    B.rbox(0.28, 0.035, 0.5, 0.41 * v, 0.285, 0.06, SW, 0.012); for (let k = 0; k < 6; k++) B.rbox(0.22, 0.016, 0.02, 0.41 * v, 0.318, -0.12 + k * 0.07, AL, 0.004); B.rbox(0.03, 0.06, 0.52, 0.55 * v, 0.285, 0.06, GR, 0.01);
    B.rbox(0.04, 0.3, 0.55, 0.24 * v, 0.4, -0.02, GR, 0.015); B.tube([[0.25 * v, 0.34, 0.14], [0.5 * v, 0.34, 0.14]], 0.012, AL, 6);
    // Scheinwerfer mit hellem Streifen, darunter schwarze Maske
    B.rbox(0.2, 0.095, 0.12, 0.295 * v, 0.715, 0.97, 0x0f1113, 0.025, 0.42 * v, 0.1); B.mt(MT.AUTOGLAS).rbox(0.15, 0.03, 0.03, 0.305 * v, 0.765, 1.025, 0xf5f8fa, 0.008, 0.42 * v, 0.1).rbox(0.07, 0.028, 0.03, 0.27 * v, 0.728, 1.038, 0xdfe6ec, 0.008, 0.42 * v, 0.1); B.mt(0); B.round(new THREE.SphereGeometry(0.018, 8, 6), 0xd98a1a, B.mat(0.385 * v, 0.738, 0.985));
    // Stoßfänger
    B.tube(fzBogen([[0.14 * v, 0.34, 0.93], [0.2 * v, 0.44, 1.06], [0.28 * v, 0.6, 1.09], [0.34 * v, 0.68, 0.98]], 4), 0.018, SW, 8);
    // Rücklichter, Spritzschutz, Auspuff
    B.mt(MT.AUTOGLAS).rbox(0.12, 0.035, 0.03, 0.3 * v, 0.72, -1.085, 0xa51a14, 0.008, -0.2 * v).mt(0); B.rbox(0.27, 0.2, 0.015, 0.42 * v, 0.33, -1.05, SW, 0.005, 0, 0.25); B.tube([[0.36 * v, 0.36, -1.045], [0.28 * v, 0.66, -1.05]], 0.012, SW, 6);
  });
  // Grill mit Wabenmuster, Blende, Seilwinde mit Haken und Gurt
  B.rbox(0.44, 0.2, 0.08, 0, 0.56, 0.98, 0x0c0d0f, 0.02); for (let k = -4; k <= 4; k++) for (const s of [1, -1]) B.rbox(0.008, 0.2, 0.012, k * 0.05, 0.56, 1.022, GR, 0.003, 0, 0, s * 0.55); B.rbox(0.48, 0.03, 0.06, 0, 0.745, 1.0, SW, 0.01);
  B.tube(fzBogen([[-0.28, 0.6, 1.09], [-0.2, 0.58, 1.12], [0.2, 0.58, 1.12], [0.28, 0.6, 1.09]], 3), 0.018, SW, 8); B.tube([[-0.2, 0.44, 1.06], [0.2, 0.44, 1.06]], 0.018, SW, 8); B.rbox(0.42, 0.18, 0.05, 0, 0.3, 0.96, SW, 0.015, 0, -0.35);
  B.rbox(0.2, 0.08, 0.1, 0, 0.44, 0.99, GR, 0.02); B.round(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 12), AL, B.mat(0, 0.48, 1.055, 0, 0, Math.PI / 2)); B.tube(fzBogen([[0, 0.47, 1.08], [0.014, 0.44, 1.1], [0, 0.4, 1.1], [-0.016, 0.42, 1.1]], 3), 0.007, 0xb9bec3, 6); B.rbox(0.03, 0.16, 0.006, 0, 0.26, 1.1, 0x2aa3b8, 0.002);
  // Rahmen, Motor, Achsen mit Federbeinen
  B.rbox(0.36, 0.3, 0.95, 0, 0.3, -0.02, 0x1b1d20, 0.04); B.rbox(0.3, 0.28, 0.36, 0, 0.36, -0.1, 0x3a3e43, 0.04); for (let k = 0; k < 5; k++) B.rbox(0.34, 0.012, 0.26, 0, 0.44 + k * 0.035, -0.08, AL, 0.003); B.rbox(0.3, 0.2, 0.5, 0, 0.5, -0.72, 0x1b1d20, 0.03); B.rbox(0.44, 0.03, 1.5, 0, 0.25, 0, GR, 0.01);
  fzPaar((v) => B.tube([[0.17 * v, 0.7, 0.56], [0.13 * v, 0.62, 0.5], [0.13 * v, 0.38, 0.4]], 0.018, GR, 6)); // Rahmen zwischen Motor und vorderen Federbeinen
  for (const z of [0.63, -0.63]) { B.rbox(0.18, 0.16, 0.22, 0, 0.27, z, 0x2d3034, 0.04); fzPaar((v) => {
    for (const d of [-0.11, 0.11]) { B.tube([[0.1 * v, 0.27, z + d], [0.35 * v, R - 0.06, z]], 0.014, SW, 6); B.tube([[0.1 * v, 0.44, z + d], [0.34 * v, R + 0.09, z]], 0.012, SW, 6); } B.tube([[0.06 * v, R, z], [0.4 * v, R, z]], 0.018, AL, 8);
    B.tube([[0.17 * v, 0.7, z - 0.07], [0.28 * v, 0.3, z - 0.06]], 0.018, AL, 8); B.tube([[0.18 * v, 0.68, z - 0.07], [0.245 * v, 0.42, z - 0.063]], 0.034, 0x33373c, 10); for (let j = 0; j < 6; j++) B.round(new THREE.TorusGeometry(0.035, 0.007, 5, 12), 0x90959a, B.mat(lerp(0.18, 0.243, j / 5) * v, lerp(0.67, 0.43, j / 5), z - 0.067, 0, Math.PI / 2, -0.25 * v)); }); }
  B.mt(MT.METAL).round(new THREE.CylinderGeometry(0.075, 0.08, 0.42, 14), 0x4a4e53, B.mat(-0.24, 0.6, -0.83, 0, Math.PI / 2)).mt(0); B.round(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10), 0x0d0e0f, B.mat(-0.24, 0.6, -1.06, 0, Math.PI / 2)); B.tube([[-0.16, 0.5, -0.2], [-0.24, 0.58, -0.65]], 0.022, 0x5a5e63, 7);
  // Sitzbank, hinten Haube
  const sitz = [[0.16, 0.1, 0.94, 0.15], [0.04, 0.13, 0.87, 0.18], [-0.2, 0.17, 0.845, 0.2], [-0.42, 0.18, 0.86, 0.205], [-0.52, 0.18, 0.9, 0.2], [-0.74, 0.17, 0.915, 0.19], [-0.8, 0.15, 0.89, 0.18]].map(([z, a, y, b]) => [[b + 0.03, 0.62, z], [b + 0.035, 0.74, z], [b + 0.01, y - 0.05, z], [a * 0.74, y - 0.006, z], [0, y, z]]);
  fzHaut(B, sitz, (j) => (j > 1 ? [0x1c1e21, MT.POLSTER] : [j ? SW : GR, 0]), (i) => [0, 0.68, sitz[i][0][2]]); B.rbox(0.36, 0.26, 0.03, 0, 0.62, -0.795, SW, 0.01);
  B.mt(LA).rbox(0.56, 0.07, 0.34, 0, 0.75, -0.92, OL, 0.03).mt(0); B.rbox(0.62, 0.12, 0.05, 0, 0.66, -1.06, SW, 0.02);
  // Gepäckträger vorn und hinten: Rohrrahmen mit Streben
  const traeger = (z0, z1, y, w, f) => { B.tube(fzBogen([[-w, y, z0], [-w - 0.02, y, (z0 + z1) / 2], [-w + 0.02, y, z1 - f * 0.05], [-w + 0.1, y, z1], [w - 0.1, y, z1], [w - 0.02, y, z1 - f * 0.05], [w + 0.02, y, (z0 + z1) / 2], [w, y, z0], [w - 0.06, y, z0 - f * 0.01], [-w + 0.06, y, z0 - f * 0.01], [-w, y, z0]], 3), 0.0135, 0x121315, 8); for (let k = 1; k < 4; k++) { const z = lerp(z0, z1, k / 4); B.tube([[-w - 0.01, y, z], [w + 0.01, y, z]], 0.01, 0x121315, 6); } for (const x of [-w * 0.5, w * 0.5]) B.rbox(0.05, 0.014, Math.abs(z1 - z0) * 0.96, x, y - 0.008, (z0 + z1) / 2, 0x121315, 0.004); fzPaar((v) => { for (const z of [lerp(z0, z1, 0.15), lerp(z0, z1, 0.8)]) B.tube([[w * 0.72 * v, y, z], [w * 0.62 * v, y - (f > 0 ? 0.15 : 0.22), z - f * 0.02]], 0.013, 0x121315, 7); }); };
  traeger(0.5, 1.02, 0.99, 0.43, 1); traeger(-0.66, -1.12, 0.97, 0.45, -1); fzPaar((v) => B.tube([[0.28 * v, 0.84, -0.7], [0.28 * v, 0.78, -1.02]], 0.013, 0x121315, 6));
  // Anzeige auf dem Lenkkopf
  B.rbox(0.2, 0.1, 0.16, 0, 0.99, 0.43, SW, 0.035, 0, -0.62); B.rbox(0.19, 0.03, 0.13, 0, 1.065, 0.395, 0x0c0d0f, 0.012, 0, -0.62); B.rbox(0.24, 0.12, 0.2, 0, 0.9, 0.36, SW, 0.03);
  // Lenker mit Handschützern und Spiegeln
  const H = new GB(); fzLenker(H, 0.42, 0.14, 0.13);
  fzPaar((v) => {
    const P = [[0.14, 0.03], [0.24, 0.075], [0.36, 0.085], [0.47, 0.04], [0.5, -0.05]].map(([x, z]) => [[x, 0.07, z], [x + 0.005, 0.11, z + 0.03], [x, 0.19, z + 0.02], [x - 0.01, 0.215, z - 0.005]].map((p) => [p[0] * v, p[1], p[2]])); fzHaut(H, P, (j) => (j === 2 ? [0x33373b, 0] : [SW, 0]), (i) => [P[i][0][0], 0.14, P[i][0][2] - 0.3], false); H.tube([[0.25 * v, 0.14, 0], [0.26 * v, 0.14, 0.085]], 0.009, SW, 6);
    H.tube(fzBogen([[0.25 * v, 0.14, -0.02], [0.3 * v, 0.24, 0.02], [0.37 * v, 0.36, 0.03]], 4), 0.007, SW, 6);
    const m = H.mat(0.4 * v, 0.415, 0.03, 0.12 * v, 0, -0.5 * v), sp = (r, d, f, mt) => H.mt(mt).round(new THREE.SphereGeometry(r, 14, 10), f, m.clone().multiply(new THREE.Matrix4().makeScale(0.72, 1.2, 0.3)).multiply(new THREE.Matrix4().makeTranslation(0, 0, d))); sp(0.072, 0, SW, 0); sp(0.064, -0.05, 0x8fa4b4, MT.AUTOGLAS); H.mt(0);
  });
  return { fest: B.build(), lenker: H.build(), rad: [fzRad(0.2), fzRad(0.25)], ...fzPerson('quad') };
}
// Rad mit grobem Stollenprofil und Leichtmetallfelge (Achse entlang x, Nullpunkt in der Nabe, Außenseite +x)
function fzRad(b) {
  const B = new GB(), R = FZ.quad.r, r0 = 0.165, GU = 0x17181a, FE = 0x1f2225, AL = 0x6c7277, n = 28, q = Math.PI / 2;
  B.lathe([[r0, -b * 0.42], [R - 0.07, -b * 0.5], [R - 0.03, -b * 0.47], [R - 0.016, -b * 0.3], [R - 0.014, 0], [R - 0.016, b * 0.3], [R - 0.03, b * 0.47], [R - 0.07, b * 0.5], [r0, b * 0.42]], n, GU, B.mat(0, 0, 0, 0, 0, -q));
  for (let i = 0; i < 18; i++) for (const s of [-1, 1]) { // Stollen: schräge Mittelstollen, Schulterstollen
    const w = (i + (s > 0 ? 0.5 : 0)) / 18 * Math.PI * 2, m = (x, r, ry, rz) => new THREE.Matrix4().makeRotationX(w).multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, r, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(1, 1, 1)));
    B.add(new THREE.BoxGeometry(b * 0.36, 0.026, 0.034), 0x1d1e20, m(s * b * 0.17, R - 0.011, s * 0.45, 0)); B.add(new THREE.BoxGeometry(b * 0.16, 0.05, 0.042), 0x1b1c1e, m(s * b * 0.44, R - 0.036, 0, -s * 0.5));
  }
  B.lathe([[r0 - 0.012, -b * 0.4], [r0, -b * 0.42], [r0 - 0.02, -b * 0.2], [r0 - 0.02, b * 0.25], [r0 + 0.004, b * 0.42], [r0 - 0.014, b * 0.43], [r0 - 0.03, b * 0.3]], n, FE, B.mat(0, 0, 0, 0, 0, -q));
  B.round(new THREE.CylinderGeometry(r0 - 0.018, r0 - 0.018, 0.01, n), 0x0d0e10, B.mat(b * 0.1, 0, 0, 0, 0, q));
  for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2; for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.022, 0.125, 0.02), AL, new THREE.Matrix4().makeRotationX(w).multiply(B.mat(b * 0.27, 0.09, s * 0.019, 0, s * 0.16))); B.round(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 6), 0xb9bec3, B.mat(b * 0.37, Math.cos(w) * 0.035, Math.sin(w) * 0.035, 0, 0, q)); }
  B.round(new THREE.CylinderGeometry(0.04, 0.052, 0.07, 14), FE, B.mat(b * 0.27, 0, 0, 0, 0, -q)); B.round(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10), AL, B.mat(b * 0.27 + 0.04, 0, 0, 0, 0, q)); B.round(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16), 0x8d9398, B.mat(-b * 0.05, 0, 0, 0, 0, q));
  return B.build();
}

// ---------- Autos zum Selberfahren (wagen.js) ----------
// Die vier Karosserien aus autos.js, gedreht nach +z vorn: fest (ohne Räder, mit eingefärbtem Lack), rad, lenker, vorn (was man vom Sitz aus vom
// eigenen Wagen sieht: Haube und Außenspiegel), innen (Innenraum) und arme (Hände am Lenkrad). FZ[Karosserie] wie bei Skidoo und Quad
for (const a of AUTO_ARTEN) {
  const A = AUTO_TYP[a], [wu] = A.ws, gb = A.g[2], W = A.W;
  FZ[a] = { auto: true, lenk: [0.36, gb - 0.07, wu - 0.6], lenkX: -1.17, lenkW: 1.05, auge: [0.36, A.H - 0.235, wu - 1.06], anzeige: [0.36, gb + 0.014, wu - 0.468, 0.21, 0.105, -0.3], licht: [[W * 0.74, A.g[0] - 0.09, A.x[1] - 0.1], [-W * 0.74, A.g[0] - 0.09, A.x[1] - 0.1]],
    rad: [[W - 0.13, A.ax[1]], [W - 0.13, A.ax[0]]], r: A.r, achse: [A.ax[1], A.ax[0]], spur: W - 0.13, schluss: [[W * 0.8, A.g[3] - 0.1, A.x[0]], [-W * 0.8, A.g[3] - 0.1, A.x[0]]] };
}
// Dreiecke einer Geometrie auswählen: f(x-, y-, z-Werte der drei Ecken)
function fzTeil(g, f) {
  g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position.array, I = []; for (let i = 0; i < P.length; i += 9) if (f([P[i], P[i + 3], P[i + 6]], [P[i + 1], P[i + 4], P[i + 7]], [P[i + 2], P[i + 5], P[i + 8]])) I.push(i / 3, i / 3 + 1, i / 3 + 2);
  const r = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], m = a.itemSize, o = new a.array.constructor(I.length * m); I.forEach((q, i) => { for (let j = 0; j < m; j++) o[i * m + j] = a.array[q * m + j]; }); r.setAttribute(k, new THREE.BufferAttribute(o, m, a.normalized)); } return r;
}
// GB, dessen rbox die Mitte statt der Unterkante nimmt
function fzMitte() { const B = new GB(), f = B.rbox; B.rbox = (w, h, d, x, y, ...r) => f.call(B, w, h, d, x, y - h / 2, ...r); return B; }
function fzLenkrad() {
  const B = fzMitte(), SW = 0x17191c, R = 0.182; B.tube(Array.from({ length: 33 }, (_, i) => [Math.cos(i * Math.PI / 16) * R, 0, Math.sin(i * Math.PI / 16) * R]), 0.0165, SW, 10);
  B.rbox(0.15, 0.045, 0.12, 0, -0.03, -0.005, 0x1d2024, 0.018); B.rbox(0.045, 0.012, 0.03, 0, -0.006, 0.005, 0x8d949a, 0.005); B.tube([[0, -0.03, 0], [0, -0.26, 0.03]], 0.035, 0x1b1d20, 10);
  for (const [x, z] of [[1, 0.08], [-1, 0.08], [0, -1]]) { B.tube([[x * 0.05, -0.028, z * 0.05], [x * 0.12, -0.014, z * 0.12], [x * R, 0, z * R]], 0.0125, x ? 0x24272b : 0x8d949a, 8); }
  for (const v of [1, -1]) { B.rbox(0.03, 0.01, 0.04, 0.062 * v, -0.004, 0.012, 0x3a3f45, 0.004); B.tube([[0.03 * v, -0.085, 0.03], [0.2 * v, -0.075, 0.07]], 0.0085, SW, 7); } // Tasten, Hebel für Blinker und Wischer
  return B.build();
}
function fzInnen(art) {
  const A = AUTO_TYP[art], P = new Blech(), B = fzMitte(), [wu, wt] = A.ws, [hu, ht] = A.hs, W = A.W, gb = A.g[2], gh = A.g[3], gz = W * 0.945 - 0.065, tz = W * (A.pl ? 0.7 : 0.68), da = A.H - 0.1, SW = 0x42454b, GR = 0x62676f, HE = 0xd4d5d9, AL = 0xa9afb5, e = FZ[art].auge, b = gz - 0.015;
  // Armaturenbrett: Querschnitt [x, y] von der Scheibe zum Fahrer und nach unten (Wagenmaße: +x vorn)
  const Q = [[wu + 0.13, gb - 0.01], [wu - 0.08, gb + 0.012], [wu - 0.28, gb + 0.008], [wu - 0.37, gb - 0.015], [wu - 0.4, gb - 0.055], [wu - 0.4, gb - 0.1], [wu - 0.395, gb - 0.125], [wu - 0.35, gb - 0.22], [wu - 0.27, gb - 0.38], [wu - 0.05, gb - 0.42]], X = [-b, -0.5, 0, 0.5, b];
  for (let i = 0; i < Q.length - 1; i++) for (let j = 0; j < 4; j++) { const [xa, ya] = Q[i], [xb, yb] = Q[i + 1]; P.q([xa, ya, X[j]], [xb, yb, X[j]], [xb, yb, X[j + 1]], [xa, ya, X[j + 1]], i === 5 ? AL : i < 4 ? SW : 0x53575e, 0, 0, [(xa + xb) / 2 - wu, (ya + yb) / 2 - (gb - 0.3), 0]); }
  // Boden, Himmel, Türen, Heck
  P.q([hu + 0.1, 0.27, -b], [wu + 0.1, 0.27, -b], [wu + 0.1, 0.27, b], [hu + 0.1, 0.27, b], 0x2b2d31, 0, 0, [0, 1, 0]); P.q([ht, da, -tz], [wt + 0.06, da, -tz], [wt + 0.06, da, tz], [ht, da, tz], HE, 0, 0, [0, -1, 0]);
  for (const v of [-1, 1]) { const Y = [0.27, 0.5, gb - 0.26, gb - 0.1, gb + 0.01], F = [SW, GR, 0x7a7f87, SW]; for (let i = 0; i < 4; i++) P.q([hu + 0.1, Y[i], b * v], [wu + 0.1, Y[i], b * v], [wu + 0.1, Y[i + 1], b * v], [hu + 0.1, Y[i + 1], b * v], F[i], 0, 0, [0, 0, -v]); }
  P.q([hu + 0.14, 0.27, -b], [hu + 0.14, gh, -b], [hu + 0.14, gh, b], [hu + 0.14, 0.27, b], SW, 0, 0, [1, 0, 0]);
  for (const v of [1, -1]) {
    // Säulen mit Verkleidung, Brüstung der Türen, Armlehnen, Griffe
    const s = (xu, xo, r, yu = gb) => B.tube([[gz * v, yu, xu], [lerp(gz, tz, 0.55) * v + 0.014 * v, lerp(yu, da, 0.55), lerp(xu, xo, 0.55)], [tz * v, da + 0.02, xo]], r, HE, 10); s(wu + 0.03, wt + 0.03, 0.027); s(A.B, A.B - 0.08, 0.05); s(A.C - 0.06, A.C - 0.08, 0.055, gh); s(hu + 0.1, ht + 0.06, 0.07, gh);
    B.tube([[tz * v, da + 0.008, wt + 0.03], [tz * v, da + 0.015, (wt + ht) / 2], [tz * v, da + 0.008, ht + 0.06]], 0.036, HE, 10); B.tube([[gz * v, gb + 0.008, wu + 0.06], [gz * v, gb + 0.012, A.B], [gz * v, gh, hu + 0.1]], 0.026, SW, 8);
    for (const z of [wu - 0.78, A.B - 0.55]) { B.rbox(0.07, 0.05, 0.42, (b - 0.025) * v, gb - 0.25, z, SW, 0.018); B.tube([[(b - 0.005) * v, gb - 0.14, z + 0.2], [(b - 0.035) * v, gb - 0.13, z + 0.17], [(b - 0.035) * v, gb - 0.13, z + 0.1]], 0.008, AL, 6); }
    B.cyl(0.085, 0.085, 0.02, 18, (b - 0.01) * v, 0.43, wu - 0.45, 0x0f1012, 0, Math.PI / 2); // Lautsprecher
    // Luftdüsen, Sonnenblende, Vordersitz
    for (const x of [0.66, 0.15]) { B.rbox(0.12, 0.05, 0.02, x * v, gb - 0.078, wu - 0.403, 0x0c0d0f, 0.006); for (const y of [-0.012, 0.002, 0.016]) B.box(0.1, 0.004, 0.006, x * v, gb - 0.08 + y, wu - 0.415, 0x3c4147); }
    B.rbox(0.32, 0.016, 0.15, 0.36 * v, da - 0.018, wt - 0.03, 0xaaa8a1, 0.007, 0, -0.1);
    const z = e[2] - 0.02, S = MT.POLSTER; B.mt(S).rbox(0.5, 0.15, 0.52, 0.36 * v, 0.5, z + 0.04, GR, 0.055, 0, -0.08).rbox(0.48, e[1] - 0.68, 0.13, 0.36 * v, (e[1] + 0.48) / 2 + 0.02, z - 0.34, GR, 0.05, 0, -0.16).mt(0); B.rbox(0.25, 0.17, 0.09, 0.36 * v, e[1] + 0.0, z - 0.43, GR, 0.035, 0, -0.1);
    for (const x of [-0.06, 0.06]) B.tube([[0.36 * v + x, e[1] - 0.22, z - 0.4], [0.36 * v + x, e[1] - 0.05, z - 0.43]], 0.007, AL, 6); B.rbox(0.44, 0.16, 0.5, 0.36 * v, 0.35, z + 0.02, SW, 0.02);
  }
  B.tube([[-tz, da + 0.004, wt + 0.06], [0, da + 0.03, wt + 0.1], [tz, da + 0.004, wt + 0.06]], 0.03, HE, 10); B.tube([[-tz, da, ht + 0.03], [tz, da, ht + 0.03]], 0.04, HE, 8);
  // Rückbank
  { const z = Math.max(A.C - 0.2, hu + 0.62); B.mt(MT.POLSTER).rbox(1.24, 0.15, 0.5, 0, 0.5, z + 0.2, GR, 0.05, 0, -0.08).rbox(1.24, gb - 0.42, 0.14, 0, gb / 2 + 0.3, z - 0.1, GR, 0.05, 0, -0.2).mt(0); B.rbox(1.2, 0.17, 0.46, 0, 0.35, z + 0.18, SW, 0.02); for (const x of [-0.4, 0.4]) B.rbox(0.24, 0.13, 0.08, x, gb + 0.13, z - 0.2, GR, 0.03, 0, -0.15); for (const x of [-0.45, -0.35, 0.35, 0.45]) B.tube([[x, gb - 0.05, z - 0.16], [x, gb + 0.1, z - 0.19]], 0.007, AL, 6); }
  // Haube über den Instrumenten, Bildschirm in der Mitte, Mittelkonsole mit Wählhebel
  B.rbox(0.33, 0.024, 0.13, 0.36, gb + 0.08, wu - 0.345, SW, 0.01); for (const v of [1, -1]) B.rbox(0.02, 0.11, 0.12, 0.36 + 0.155 * v, gb + 0.025, wu - 0.355, SW, 0.008); B.rbox(0.3, 0.13, 0.03, 0.36, gb + 0.02, wu - 0.425, 0x0c0d0f, 0.008, 0, 0.3);
  B.rbox(0.27, 0.16, 0.024, -0.02, gb + 0.065, wu - 0.395, 0x0d0f12, 0.009, 0, 0.12); B.mt(MT.AUTOGLAS).rbox(0.25, 0.14, 0.004, -0.02, gb + 0.065, wu - 0.409, 0x16324a, 0.001, 0, 0.12).mt(0);
  for (const x of [-0.07, 0, 0.07]) B.cyl(0.017, 0.019, 0.022, 14, x, gb - 0.17, wu - 0.385, AL, Math.PI / 2); B.rbox(0.3, 0.13, 0.012, -0.5, gb - 0.2, wu - 0.362, 0x24272c, 0.006, 0, -0.45); // Regler, Handschuhfach
  B.rbox(0.19, 0.3, 0.95, 0, 0.42, wu - 0.85, SW, 0.03); B.rbox(0.15, 0.012, 0.3, 0, 0.574, wu - 0.66, AL, 0.005); B.tube([[0, 0.57, wu - 0.66], [0, 0.67, wu - 0.68]], 0.011, AL, 8); B.rbox(0.045, 0.075, 0.05, 0, 0.69, wu - 0.685, SW, 0.018); B.rbox(0.17, 0.09, 0.34, 0, 0.61, wu - 1.14, GR, 0.03);
  for (const z of [-0.79, -0.87]) B.cyl(0.036, 0.036, 0.01, 16, 0, 0.567, wu + z, 0x08090a);
  B.rbox(0.23, 0.065, 0.028, 0, da - 0.085, wt + 0.03, SW, 0.012); B.mt(MT.AUTOGLAS).rbox(0.21, 0.05, 0.004, 0, da - 0.085, wt + 0.014, 0x8fa4b4, 0.001).mt(0); B.tube([[0, da - 0.07, wt + 0.045], [0, da + 0.01, wt + 0.08]], 0.011, SW, 7); // Innenspiegel
  const p = P.build().rest; p.rotateY(-Math.PI / 2); return [p, B.build()];
}
// Hände am Lenkrad bei Viertel vor drei: die Hände von fzHaende, vom Griff abgenommen und an den Kranz gedreht. Gibt auch das linke Handgelenk zurück
function fzHaendeRad(mensch) {
  const a = -FZ.kompakt.lenkX, [w, hoch, zu] = FZ_MENSCH[mensch].griff, g = fzHaende(mensch), R = 0.182, L = [], H = new THREE.Vector3(0.012, 0.016, -0.085), M = (v) => new THREE.Matrix4().makeTranslation(R * v, 0, 0.035).multiply(new THREE.Matrix4().makeRotationX(a)).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 * v)).multiply(new THREE.Matrix4().makeTranslation(-w * 0.83 * v, -hoch - 0.004, zu * 0.82));
  for (const v of [1, -1]) { const t = fzTeil(g, (x) => x[0] * v > 0); t.applyMatrix4(M(v)); L.push(t); }
  H.set(w * 0.83 + 0.012, hoch + 0.02, -zu * 0.82 - 0.085).applyMatrix4(M(1)); return { L, hand: [H.x, H.y, H.z] };
}
// lack: Farbe; box: mit Skibox (Autos im Verkehr). fest, innen, arme sind Listen, die Fahrt.modell zusammenlegt
function makeFahrAuto(art, lack, box) {
  const A = AUTO_TYP[art], g = makeAuto(art, 0, true), c = new THREE.Color(lack), C = g.lack.attributes.color, [wu] = A.ws, E = [g.lack, g.rest]; for (let i = 0; i < C.count; i++) C.setXYZ(i, c.r, c.g, c.b); if (box) E.push(makeSkibox());
  for (const q of [...E, g.rad]) q.rotateY(-Math.PI / 2); const ho = A.g[2] + 0.056;
  const vorn = [g.lack, g.rest].map((q) => fzTeil(q, (x, y, z) => (Math.min(...z) > wu - 0.03 && Math.max(...y) < ho && Math.min(...y) > 0.5) || (Math.min(...x.map(Math.abs)) > A.W - 0.12 && Math.min(...y) > A.g[2] - 0.03 && Math.min(...z) > wu - 0.5)));
  return { fest: E, rad: g.rad, lenker: fzLenkrad(), vorn, innen: fzInnen(art) };
}
function makeSkibox() {
  const box = new GB(); for (const x of [0, -1.0]) box.box(0.06, 0.05, 1.1, x, 1.5, 0, 0x1c1f24); box.mt(MT.LACK).ext([[-1.3, 1.55], [0.2, 1.55], [0.42, 1.65], [0.15, 1.78], [-1.2, 1.8], [-1.34, 1.7]], 0.68, 0x2b2f36); return box.build();
}

// ---------- Pistenraupe (raupe.js) ----------
// Arbeitsgerät für die Piste, ohne Marke: breite Ketten mit Stegen, rote Kabine mit großer Panoramascheibe, Räumschild mit Seitenflügeln, Fräse mit
// Glättbrett. Der Fahrer sitzt links. Teile: fest, glas, lenker, schild (um FZ.raupe.schild), fraese (um FZ.raupe.fraese), rolle und stern (Laufrad,
// Antrieb; drehen um x), raupe (Stege einer Kette um x = 0 in vier Stellungen), walze (Schnee vor dem Schild, Breite 1), dazu die Person
FZ.raupe = { lenk: [0.42, 1.96, 1.2], lenkX: -1.17, lenkW: 1.3, auge: [0.42, 2.44, 0.7], anzeige: [-0.053, 1.903, 1.603, 0.34, 0.17, -0.2, -0.3], licht: [[0.86, 3.03, 1.74], [0.5, 3.03, 1.76], [-0.5, 3.03, 1.76], [-0.86, 3.03, 1.74], [0.86, 1.36, 2.08], [-0.86, 1.36, 2.08]],
  achse: [1.45, -1.45], spur: 1.38, schluss: [[1.0, 1.3, -2.42], [-1.0, 1.3, -2.42]], teilung: 0.2, r: 0.3, kette: 1.38, schild: [0, 0.66, 2.05], fraese: [0, 0.82, -2.3],
  rollen: [[0.4, 1.12], [0.4, 0.37], [0.4, -0.38], [0.4, -1.13]], sterne: [[0.6, -1.95], [0.55, 1.88]], blink: [-0.82, 3.2, -0.05] };
FZ_MENSCH.raupe = { ...FZ_MENSCH.skidoo, jacke: 0xc9302a, akzent: 0xf1f1ee, pack: false };
// Lauf der Kette: Antrieb hinten, Umlenkrad vorn, unten auf den Laufrädern; at wie fzRaupe
function fzKette() {
  const P = [], bogen = (z, y, r, a, b, n) => { for (let i = 0; i <= n; i++) { const w = a + (b - a) * i / n; P.push([z + Math.cos(w) * r, y + Math.sin(w) * r]); } };
  bogen(1.88, 0.55, 0.36, 1.62, -0.85, 9); P.push([1.3, 0.05]); for (const z of [0.75, 0, -0.75]) P.push([z, 0.045]); P.push([-1.3, 0.05]); bogen(-1.95, 0.6, 0.38, -2.25, -4.66, 9); P.push([-1.1, 0.93]); P.push([-0.1, 0.905]); P.push([0.9, 0.885]);
  const S = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const len = S[P.length];
  return { len, at(s) { s = ((s % len) + len) % len; let i = 0; while (S[i + 1] < s) i++; const a = P[i], b = P[(i + 1) % P.length], l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l, dz = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; return { z: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, nz: -dy, ny: dz }; } };
}
// Stege aus Aluminium mit Greifkante und Führungshörnern, um den Anteil ph einer Teilung verschoben
function fzStege(L, ph) {
  const B = new GB(), n = Math.round(L.len / FZ.raupe.teilung), d = L.len / n, AL = 0x7f868d, HE = 0xa8afb5;
  for (let i = 0; i < n; i++) {
    const p = L.at((i + ph) * d), w = Math.atan2(p.nz, p.ny), m = (x, h) => B.mat(x, p.y + p.ny * h, p.z + p.nz * h, 0, w);
    B.quader(1.0, 0.03, 0.075, AL, m(0, 0.012)); B.quader(0.98, 0.055, 0.016, HE, m(0, 0.05)); for (const x of [-0.14, 0.14]) B.quader(0.03, 0.08, 0.05, 0x3a3e44, m(x, -0.045));
  }
  return B.build();
}
function fzRolle() {
  const B = new GB(), SW = 0x1a1c1f, FE = 0x33373c, K = (r, r2, l, x, f, n = 20) => B.round(new THREE.CylinderGeometry(r, r2, l, n), f, B.mat(x, 0, 0, 0, 0, Math.PI / 2));
  for (const x of [-0.2, 0.2]) { K(0.345, 0.345, 0.15, x, SW); K(0.235, 0.235, 0.158, x, FE); K(0.1, 0.1, 0.19, x, 0x565c63, 12); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; B.round(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), 0x8b9299, B.mat(x, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0, 0, Math.PI / 2)); B.quader(0.164, 0.06, 0.025, 0x0e0f11, B.mat(x, Math.cos(a + 0.52) * 0.19, Math.sin(a + 0.52) * 0.19, 0, a + 0.52)); } }
  K(0.06, 0.06, 0.5, 0, FE, 10); return B.build();
}
function fzStern() {
  const B = new GB(), K = (r, l, x, f, n = 20) => B.round(new THREE.CylinderGeometry(r, r, l, n), f, B.mat(x, 0, 0, 0, 0, Math.PI / 2));
  for (const x of [-0.2, 0.2]) { K(0.28, 0.05, x, 0x3d4248); K(0.13, 0.12, x, 0x70777e, 12); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; B.quader(0.05, 0.1, 0.075, 0x50565d, B.mat(x, Math.cos(a) * 0.305, Math.sin(a) * 0.305, 0, a)); } for (let i = 0; i < 5; i++) { const a = i * Math.PI / 2.5; B.quader(0.056, 0.085, 0.085, 0x17191b, B.mat(x, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, a)); } }
  K(0.07, 0.5, 0, 0x33373c, 10); return B.build();
}
// Räumschild, Nullpunkt am Drehpunkt der Hubarme (FZ.raupe.schild)
function fzSchild() {
  const B = fzMitte(), SW = 0x1c1e22, GR = 0x2c3035, ST = 0xb4bac0, RO = 0xc8271f, Y = -0.64, P = [[1.1, 0], [0.99, 0.14], [0.93, 0.34], [0.92, 0.56], [0.97, 0.78], [1.08, 0.96]], dick = 0.045;
  // gewölbtes Blech von (x0, z-Versatz) nach (x1, …), vorn glatt, hinten Rippen
  const blech = (x0, v0, x1, v1, ri) => {
    const R = (x, v, d) => P.map(([z, y]) => [x, y + Y, z + v - d]), a = R(x0, v0, 0), b = R(x1, v1, 0), c = R(x0, v0, dick), e = R(x1, v1, dick), fl = (L, M, f, s) => { for (let i = 0; i < P.length - 1; i++) { const T = [L[i], M[i], M[i + 1], L[i + 1]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((s ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).flatMap((k) => T[k]), 3)); B.add(g, f); } };
    B.mt(MT.LACK); fl(a, b, GR, false); B.mt(0); fl(c, e, SW, true); fl(a, c, SW, true); fl(b, e, SW, false);
    const t = (q, x, v, h, d = 0) => [x, P[q][1] + Y + h, P[q][0] + v - d]; B.tube([t(5, x0, v0, 0, 0.02), t(5, x1, v1, 0, 0.02)], 0.035, SW, 8); B.tube([t(2, x0, v0, 0, 0.1), t(2, x1, v1, 0, 0.1)], 0.055, SW, 6);
    // Schürfleiste mit Zähnen, Schrauben
    const l = Math.hypot(x1 - x0, v1 - v0), w = -Math.atan2(v1 - v0, x1 - x0), n = Math.round(l / 0.11); B.quader(l, 0.12, 0.03, ST, B.mat((x0 + x1) / 2, Y + 0.07, (v0 + v1) / 2 + 1.065, w, -0.55));
    for (let i = 0; i < n; i++) { const q = (i + 0.5) / n; B.quader(0.06, 0.07, 0.02, 0x8d949a, B.mat(lerp(x0, x1, q), Y - 0.005, lerp(v0, v1, q) + 1.1, w, -0.5)); }
    for (let i = 0; i <= ri; i++) { const q = i / ri, x = lerp(x0, x1, q), v = lerp(v0, v1, q); B.ext([[0.9 + v, 0.1 + Y], [0.85 + v, 0.34 + Y], [0.84 + v, 0.56 + Y], [0.93 + v, 0.92 + Y], [0.98 + v, 0.8 + Y], [0.89 + v, 0.55 + Y], [0.9 + v, 0.34 + Y], [0.96 + v, 0.14 + Y]], 0.03, SW, 'x', x); }
    // Schutzgitter oben
    const o = (q, h) => [lerp(x0, x1, q), 0.96 + Y + h, lerp(v0, v1, q) + 1.06 + h * 0.15], m = Math.round(l / 0.16); B.tube([o(0, 0.02), o(0, 0.26), o(1, 0.26), o(1, 0.02)], 0.016, SW, 6); for (const h of [0.1, 0.18]) B.tube([o(0, h), o(1, h)], 0.006, SW, 4); for (let i = 1; i < m; i++) B.tube([o(i / m, 0), o(i / m, 0.26)], 0.006, SW, 4);
  };
  blech(-1.55, 0, 1.55, 0, 7); blech(1.55, 0, 2.2, 0.34, 2); blech(-2.2, 0.34, -1.55, 0, 2);
  // Schubrahmen mit Hubarmen, Schwenkkopf und Zylindern
  fzPaar((v) => {
    B.tube([[0.55 * v, 0, -0.1], [0.55 * v, -0.06, 0.45], [0.42 * v, -0.14, 0.8]], 0.065, SW, 8); B.tube([[0.66 * v, 0.02, 0], [0.5 * v, 0.02, 0]], 0.09, GR, 10); B.tube([[0.2 * v, 0.1, 0.35], [1.0 * v, -0.06, 0.86]], 0.045, GR, 8); B.tube([[0.5 * v, 0.03, 0.54], [1.0 * v, -0.06, 0.86]], 0.026, 0xc9ced3, 8);
    B.tube([[1.5 * v, -0.1, 0.84], [2.02 * v, -0.08, 1.12]], 0.035, GR, 8); B.tube([[1.66 * v, -0.1, 0.92], [2.1 * v, -0.08, 1.16]], 0.02, 0xc9ced3, 8);
    B.rbox(0.05, 0.34, 0.1, 2.2 * v, 0.28, 1.34, RO, 0.01); B.tube([[2.18 * v, 0.1, 1.3], [2.18 * v, 0.95, 1.32]], 0.012, RO, 6); // Randmarken, damit man die Breite sieht
    B.tube(fzBogen([[0.3 * v, 0.1, 0.05], [0.34 * v, 0.3, 0.3], [0.22 * v, 0.02, 0.72]], 4), 0.016, 0x0f1012, 6);
  });
  B.rbox(1.1, 0.16, 0.16, 0, -0.06, 0.42, GR, 0.03); B.rbox(0.5, 0.42, 0.2, 0, -0.14, 0.76, GR, 0.04); B.rbox(0.2, 0.5, 0.1, 0, -0.12, 0.88, SW, 0.02); return B.build();
}
// Fräse mit Glättbrett, Nullpunkt an der Heckaufhängung (FZ.raupe.fraese)
function fzFraese() {
  const B = fzMitte(), SW = 0x1a1c1f, GR = 0x30343a, RO = 0xc8271f, GE = 0xf0c11e, Y = -0.8;
  fzPaar((v) => { B.tube([[0.5 * v, 0, 0.1], [0.5 * v, 0, -0.3], [0.62 * v, -0.18, -0.72]], 0.06, SW, 8); B.tube([[0.3 * v, 0.3, 0.05], [0.34 * v, 0.02, -0.62]], 0.045, GR, 8); B.tube([[0.31 * v, 0.24, -0.1], [0.36 * v, -0.12, -0.74]], 0.024, 0xc9ced3, 8); B.tube(fzBogen([[0.14 * v, 0.1, 0], [0.18 * v, 0.24, -0.3], [0.2 * v, -0.1, -0.7]], 4), 0.016, 0x0f1012, 6); });
  B.rbox(1.5, 0.14, 0.14, 0, -0.16, -0.72, GR, 0.03); B.rbox(1.1, 0.1, 0.12, 0, 0, -0.3, GR, 0.02);
  for (const v of [1, -1]) { // zwei Hälften, in der Mitte gelenkig
    const x = 1.1 * v, w = 2.12;
    B.mt(MT.LACK).ext([[-0.62, 0.3], [-0.66, 0.46], [-0.78, 0.58], [-0.98, 0.6], [-1.16, 0.5], [-1.24, 0.34], [-1.2, 0.33], [-1.13, 0.46], [-0.97, 0.55], [-0.8, 0.53], [-0.7, 0.43], [-0.66, 0.3]].map(([z, y]) => [z, y + Y]), w, RO, 'x', x).mt(0);
    for (const e of [-1, 1]) B.ext([[-0.62, 0.16], [-0.66, 0.46], [-0.78, 0.58], [-0.98, 0.6], [-1.16, 0.5], [-1.26, 0.2]].map(([z, y]) => [z, y + Y]), 0.03, e === v ? GE : SW, 'x', x + e * w / 2);
    B.round(new THREE.CylinderGeometry(0.1, 0.1, w - 0.04, 14), GR, B.mat(x, Y + 0.24, -0.93, 0, 0, Math.PI / 2)); for (let i = 0; i < 26; i++) for (const q of [0, Math.PI]) { const a = i * 0.72 + q; B.quader(0.024, 0.13, 0.045, 0x9aa1a8, B.mat(x - w / 2 + 0.06 + i * (w - 0.12) / 25, Y + 0.24 + Math.cos(a) * 0.14, -0.93 + Math.sin(a) * 0.14, 0, a)); }
    B.rbox(w, 0.045, 0.08, x, Y + 0.57, -0.9, GE, 0.012); B.tube([[x - w / 2, Y + 0.36, -1.24], [x + w / 2, Y + 0.36, -1.24]], 0.028, SW, 8);
    // Glättbrett aus Gummi: biegsame Matte, unten die Rippen für die Rillen
    const M = [[-1.24, 0.34], [-1.38, 0.2], [-1.55, 0.085], [-1.78, 0.04], [-1.98, 0.035]]; B.ext([...M, ...M.map(([z, y]) => [z, y + 0.025]).reverse()].map(([z, y]) => [z, y + Y]), w, 0x24272b, 'x', x);
    for (let i = 0; i < 17; i++) { const q = x - w / 2 + 0.065 + i * (w - 0.13) / 16; B.ext([[-1.5, 0.11], [-1.78, 0.02], [-2.06, 0.006], [-2.06, 0.05], [-1.8, 0.085], [-1.5, 0.14]].map(([z, y]) => [z, y + Y]), 0.05, i % 2 ? 0x1b1d20 : 0x2b2e33, 'x', q); }
    B.rbox(w, 0.02, 0.05, x, Y + 0.075, -1.72, GE, 0.005); B.quader(0.22, 0.03, 0.9, RO, B.mat(x + v * (w / 2 + 0.1), Y + 0.06, -1.6, v * 0.16)); B.tube([[x + v * w / 2, Y + 0.3, -1.1], [x + v * (w / 2 + 0.1), Y + 0.08, -1.45]], 0.022, SW, 6);
  }
  return B.build();
}
function fzKopfFrei() { // Kopf ohne Helm: Strickmütze, Sonnenbrille, Gehörschutz (Nullpunkt am Hals)
  const B = new GB(), HA = 0xd9a07c, BR = 0x14161a, K = (r, x, y, z, f, a = 1, b = 1, c = 1, t0 = 0, t1 = Math.PI) => B.round(new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, t0, t1), f, B.mat(x, y, z, 0, 0, 0, a, b, c));
  B.round(new THREE.CylinderGeometry(0.056, 0.064, 0.14, 12), HA, B.mat(0, 0.03, 0.01)); K(0.1, 0, 0.17, 0.045, HA, 0.84, 1.18, 1.02); K(0.06, 0, 0.092, 0.07, HA, 0.95, 0.75, 1.0); K(0.021, 0, 0.155, 0.148, HA, 0.8, 1.3, 1); K(0.03, 0, 0.113, 0.128, 0xb86f5c, 0.9, 0.28, 0.5);
  K(0.112, 0, 0.196, 0.035, 0x27486b, 0.88, 1.1, 1.04, 0, 1.45); B.round(new THREE.CylinderGeometry(0.103, 0.101, 0.045, 18, 1, true), 0xe8e6df, B.mat(0, 0.212, 0.036, 0, 0.1, 0, 0.9, 1, 1.05)); K(0.026, 0, 0.318, 0.03, 0xe8e6df);
  fzPaar((v) => { B.mt(MT.AUTOGLAS); K(0.03, 0.036 * v, 0.178, 0.132, BR, 1.05, 0.78, 0.5); B.mt(0); B.tube([[0.064 * v, 0.184, 0.126], [0.088 * v, 0.184, 0.03]], 0.004, BR, 5); B.round(new THREE.CylinderGeometry(0.036, 0.036, 0.035, 14), 0xd8a51c, B.mat(0.098 * v, 0.165, 0.025, 0, 0, Math.PI / 2)); });
  B.tube([[-0.014, 0.184, 0.143], [0.014, 0.184, 0.143]], 0.004, BR, 5); B.tube(fzBogen([[0.1, 0.18, 0.025], [0.104, 0.27, 0.025], [0, 0.332, 0.03], [-0.104, 0.27, 0.025], [-0.1, 0.18, 0.025]], 4), 0.008, BR, 6); return B.build();
}
function makeRaupe() {
  const B = fzMitte(), G = fzMitte(), RO = 0xc8271f, SW = 0x17191c, GR = 0x2b2f34, GM = 0x4b5157, AL = 0x9aa1a8, HE = 0xdfe2e4, LA = MT.AUTOLACK, L = fzKette();
  // Rahmen, Kettenträger, Bodenwanne
  B.ext([[-2.3, 0.62], [-1.9, 0.38], [1.75, 0.38], [2.15, 0.62], [2.1, 1.08], [-2.3, 1.08]], 1.5, GR, 'x'); B.rbox(2.5, 0.07, 2.35, 0, 1.11, -1.2, SW, 0.02); B.rbox(2.2, 0.16, 2.6, 0, 1.13, 0.85, SW, 0.04);
  fzPaar((v) => {
    B.rbox(0.14, 0.2, 3.3, 0.84 * v, 0.55, -0.05, GM, 0.03); for (const [y, z] of [...FZ.raupe.rollen, ...FZ.raupe.sterne]) B.tube([[0.74 * v, y, z], [1.2 * v, y, z]], 0.05, GM, 8);
    for (const [, z] of FZ.raupe.rollen) B.tube([[0.9 * v, 0.56, z + 0.22], [0.98 * v, 0.4, z]], 0.045, GM, 8);
    // Gummibänder der Kette
    for (const x of [-0.36, 0, 0.36]) { const n = 60, pos = [], nor = []; for (let i = 0; i < n; i++) for (const [d, s] of [[0.0, 1], [-0.022, -1]]) for (const [a, o] of [[i, -0.1], [i, 0.1], [i + 1, 0.1], [i, -0.1], [i + 1, 0.1], [i + 1, -0.1]]) { const p = L.at(a * L.len / n); pos.push(1.38 * v + x + o, p.y + p.ny * d, p.z + p.nz * d); nor.push(0, p.ny * s, p.nz * s); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex([...Array(pos.length / 3).keys()]); for (let t = 0; t < n * 4; t++) if (t % 4 > 1) { const I = g.index.array, a = I[t * 3]; I[t * 3] = I[t * 3 + 1]; I[t * 3 + 1] = a; } B.round(g, 0x1b1d20); }
    // Trittstufe, Griff, Schmutzfänger
    B.rbox(0.5, 0.04, 0.5, 1.4 * v, 1.13, 0.55, GM, 0.01); for (const z of [0.4, 0.5, 0.6, 0.7]) B.rbox(0.46, 0.015, 0.025, 1.4 * v, 1.155, z, AL, 0.004); B.tube([[1.1 * v, 1.12, 0.3], [1.2 * v, 1.12, 0.35]], 0.03, GM, 6); B.tube([[1.1 * v, 1.12, 0.78], [1.2 * v, 1.12, 0.72]], 0.03, GM, 6);
  });
  // Kabine: Querschnitt in Seitenansicht, unten breiter als oben
  const w = (y) => (y < 1.75 ? 1.14 : 1.14 - (y - 1.75) * 0.095), P3 = (v, y, z, d = 0) => [v * (w(y) + d), y, z], R = (L0, r, f, s = 8) => fzPaar((v) => B.tube(L0.map(([y, z]) => P3(v, y, z)), r, f, s));
  const flaeche = (Z, E, f, mt, hin) => { const g = new THREE.BufferGeometry(), a = E[0], b = E[1], c = E[2], n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])], s = n[0] * hin[0] + n[1] * hin[1] + n[2] * hin[2] < 0, I = []; for (let i = 1; i < E.length - 1; i++) I.push(...(s ? [0, i + 1, i] : [0, i, i + 1])); g.setAttribute('position', new THREE.Float32BufferAttribute(I.flatMap((i) => E[i]), 3)); Z.mt(mt).add(g, f).mt(0); };
  // Blech mit Innenseite
  const blech = (E, hin, f = RO) => { flaeche(B, E, f, LA, hin); flaeche(B, E.map((p) => p.map((q, i) => q - hin[i] * 0.03)), GM, 0, hin.map((q) => -q)); };
  fzPaar((v) => {
    blech([P3(v, 1.18, -0.42), P3(v, 1.18, 1.98), P3(v, 1.56, 2.13), P3(v, 1.56, -0.4)], [v, 0, 0]); blech([P3(v, 1.56, -0.4), P3(v, 1.56, 0.3), P3(v, 2.9, -0.02), P3(v, 2.9, -0.3)], [v, 0, 0]); // Seitenwand, schräges Heckfeld
    for (let i = 0; i < 3; i++) { const y = 1.72 + i * 0.27, z = -0.06 - i * 0.05; flaeche(B, [P3(v, y, z - 0.2, 0.012), P3(v, y, z + 0.15 - i * 0.03, 0.012), P3(v, y + 0.17, z + 0.1 - i * 0.03, 0.012), P3(v, y + 0.17, z - 0.21, 0.012)], HE, LA, [v, 0, 0]); for (const o of [0.05, 0.1]) B.tube([P3(v, y + o, z - 0.19, 0.016), P3(v, y + o, z + 0.08 - i * 0.03, 0.016)], 0.006, GM, 4); } // Luftschlitze
    flaeche(G, [P3(v, 1.58, 0.36), P3(v, 1.58, 2.1), P3(v, 2.88, 1.72), P3(v, 2.88, 0.03)], 0xb9cbd6, 0, [v, 0, 0]); // Türscheibe
    B.tube([P3(v, 1.57, 0.33), P3(v, 2.9, 0.0)], 0.032, SW, 8); B.tube([P3(v, 1.57, 1.28, 0.006), P3(v, 2.88, 1.12, 0.006)], 0.014, SW, 6); B.tube([P3(v, 1.2, 0.34, 0.01), P3(v, 1.57, 0.34, 0.01)], 0.008, SW, 5); B.tube([P3(v, 1.2, 1.3, 0.01), P3(v, 1.57, 1.3, 0.01)], 0.008, SW, 5); B.rbox(0.03, 0.04, 0.16, 1.165 * v, 1.47, 0.5, SW, 0.01); B.tube(fzBogen([P3(v, 1.62, 0.3, 0.02), P3(v, 1.75, 0.3, 0.07), P3(v, 2.25, 0.18, 0.07), P3(v, 2.4, 0.13, 0.02)], 4), 0.013, SW, 7);
  });
  R([[1.18, 1.98], [1.57, 2.13], [2.9, 1.74]], 0.034, SW); // A-Säulen
  blech([[-1.14, 1.18, 1.98], [1.14, 1.18, 1.98], [1.14, 1.56, 2.13], [-1.14, 1.56, 2.13]], [0, -0.3, 0.95]); flaeche(G, [[-1.14, 1.58, 2.13], [1.14, 1.58, 2.13], [w(2.88), 2.88, 1.74], [-w(2.88), 2.88, 1.74]], 0xb9cbd6, 0, [0, 0.3, 0.95]); // Bug und Panoramascheibe
  B.tube([[-1.14, 1.57, 2.135], [1.14, 1.57, 2.135]], 0.03, SW, 8); blech([[-1.14, 1.18, -0.42], [1.14, 1.18, -0.42], [1.14, 1.8, -0.4], [-1.14, 1.8, -0.4]], [0, 0, -1]); flaeche(G, [[-1.1, 1.8, -0.4], [1.1, 1.8, -0.4], [1.0, 2.88, -0.3], [-1.0, 2.88, -0.3]], 0xb9cbd6, 0, [0, 0, -1]); B.tube([[-1.13, 1.8, -0.4], [1.13, 1.8, -0.4]], 0.025, SW, 7); R([[1.2, -0.42], [1.8, -0.4], [2.9, -0.3]], 0.03, SW);
  for (const x of [-0.5, 0, 0.5]) B.tube([[x, 1.8, -0.43], [x * 0.95, 2.88, -0.34]], 0.014, SW, 6); // Steinschlaggitter
  // Dach mit Lichtleiste, Himmel, Klimagerät, Rundumlicht, Funkantenne
  B.mt(LA).rbox(2.24, 0.13, 2.24, 0, 2.95, 0.73, RO, 0.045).mt(0); B.rbox(2.0, 0.02, 2.0, 0, 2.877, 0.72, 0xc9c8c2, 0.006); B.rbox(2.02, 0.05, 0.1, 0, 3.0, 1.72, SW, 0.015); B.mt(LA).rbox(1.0, 0.12, 0.8, -0.1, 3.05, 0.4, HE, 0.04).mt(0); for (let i = 0; i < 5; i++) B.rbox(0.84, 0.012, 0.03, -0.1, 3.113, 0.14 + i * 0.13, GM, 0.004);
  for (const [x, y, z] of FZ.raupe.licht) { const o = y > 2; B.rbox(0.25, 0.14, 0.12, x, y, z - 0.03, SW, 0.03); B.mt(MT.AUTOGLAS).rbox(0.21, 0.1, 0.03, x, y, z + 0.035, 0xf4f1e4, 0.01).mt(0); if (!o) B.rbox(0.29, 0.18, 0.05, x, y, z - 0.06, HE, 0.02); }
  for (const x of [-0.7, 0.7]) { B.rbox(0.22, 0.12, 0.1, x, 3.0, -0.4, SW, 0.03); B.mt(MT.AUTOGLAS).rbox(0.18, 0.08, 0.03, x, 3.0, -0.455, 0xf4f1e4, 0.01).mt(0); } // Arbeitslicht nach hinten
  B.round(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 14), SW, B.mat(FZ.raupe.blink[0], 3.035, -0.05)); B.mt(MT.LACK).round(new THREE.CylinderGeometry(0.055, 0.07, 0.15, 14), 0xf08a12, B.mat(FZ.raupe.blink[0], 3.13, -0.05)).mt(0); B.tube([[0.8, 3.0, -0.1], [0.82, 3.75, -0.3]], 0.006, SW, 5);
  // Spiegel an Bügeln, Wischer, Handlauf am Dach
  fzPaar((v) => { B.tube(fzBogen([[1.03 * v, 2.84, 1.72], [1.34 * v, 2.84, 1.98], [1.42 * v, 2.72, 2.02], [1.42 * v, 2.1, 2.05], [1.34 * v, 1.94, 2.08], [1.12 * v, 1.8, 2.07]], 4), 0.016, SW, 7); B.rbox(0.22, 0.42, 0.07, 1.42 * v, 2.46, 2.04, SW, 0.03, 0, 0, 0); B.mt(MT.AUTOGLAS).rbox(0.19, 0.38, 0.012, 1.42 * v, 2.46, 2.0, 0x8fa4b4, 0.004).mt(0); B.rbox(0.18, 0.13, 0.06, 1.41 * v, 2.14, 2.05, SW, 0.02);
    B.tube([[0.5 * v, 1.57, 2.17], [0.16 * v, 2.36, 1.935]], 0.011, SW, 6); B.tube([[0.28 * v, 1.9, 2.06], [0.1 * v, 2.62, 1.85]], 0.013, SW, 5); B.rbox(0.07, 0.05, 0.05, 0.5 * v, 1.57, 2.16, SW, 0.012); });
  // Motorhaube mit Gittern, Auspuff, Luftfilter, Ladefläche mit Geländer, Tank
  B.mt(LA).rbox(1.75, 0.56, 0.86, 0, 1.42, -0.9, 0x24272b, 0.06).mt(0); fzPaar((v) => { for (let i = 0; i < 7; i++) B.rbox(0.015, 0.03, 0.6, 0.878 * v, 1.24 + i * 0.06, -0.9, GM, 0.004); }); for (let i = 0; i < 6; i++) B.rbox(1.2, 0.012, 0.04, 0, 1.704, -1.18 + i * 0.1, GM, 0.004);
  B.tube([[-0.98, 1.1, -0.62], [-0.98, 2.55, -0.62], [-0.98, 2.68, -0.72]], 0.055, AL, 12); B.round(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 14), GM, B.mat(-0.98, 1.85, -0.62)); B.rbox(0.14, 0.05, 0.05, -0.9, 1.6, -0.62, GM, 0.01); B.round(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 16), GR, B.mat(0.98, 1.4, -0.64)); B.round(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 16), SW, B.mat(0.98, 1.6, -0.64));
  B.rbox(2.4, 0.05, 1.0, 0, 1.17, -1.86, GM, 0.01); for (let i = 0; i < 9; i++) B.rbox(2.3, 0.012, 0.03, 0, 1.2, -2.28 + i * 0.105, AL, 0.004);
  B.tube([[1.18, 1.18, -1.38], [1.18, 1.56, -1.38], [1.18, 1.56, -2.32], [-1.18, 1.56, -2.32], [-1.18, 1.56, -1.38], [-1.18, 1.18, -1.38]], 0.02, SW, 8); for (const [x, z] of [[1.18, -1.85], [-1.18, -1.85], [1.18, -2.32], [-1.18, -2.32], [0.4, -2.32], [-0.4, -2.32]]) B.tube([[x, 1.18, z], [x, 1.56, z]], 0.016, SW, 6); B.tube([[1.18, 1.37, -1.38], [1.18, 1.37, -2.32], [-1.18, 1.37, -2.32], [-1.18, 1.37, -1.38]], 0.013, SW, 6);
  B.rbox(0.8, 0.28, 0.42, 0.55, 1.34, -1.66, RO, 0.03); B.rbox(0.84, 0.05, 0.46, 0.55, 1.49, -1.66, 0xa51f18, 0.015); B.rbox(0.1, 0.06, 0.03, 0.55, 1.42, -1.44, AL, 0.008); for (let i = 0; i < 4; i++) B.tube([[-0.95 + i * 0.07, 1.22, -1.5], [-0.95 + i * 0.07, 1.22, -2.25]], 0.022, [0xe0762a, 0x2f6a9a][i % 2], 6); // Werkzeugkiste, Markierungsstangen
  for (const [x, y, z] of FZ.raupe.schluss) { B.rbox(0.2, 0.1, 0.05, x, y, z + 0.06, SW, 0.015); B.mt(MT.AUTOGLAS).rbox(0.16, 0.07, 0.02, x, y, z + 0.03, 0xb3160f, 0.006).mt(0); } B.rbox(1.6, 0.34, 0.06, 0, 0.9, -2.31, GM, 0.015); // Heckplatte
  // Innenraum: Boden, zwei Sitze, Armaturenbrett, Armlehne mit Steuerknüppel, Bildschirm
  B.rbox(2.2, 0.04, 2.36, 0, 1.23, 0.8, 0x24262a, 0.01); B.ext([[2.06, 1.24], [2.1, 1.58], [1.98, 1.66], [1.72, 1.64], [1.66, 1.55], [1.8, 1.24]], 2.1, 0x3a3e44, 'x');
  for (const s of [1, -1]) { const x = 0.42 * s, z = 0.5; B.rbox(0.44, 0.3, 0.46, x, 1.4, z, SW, 0.03); B.mt(MT.POLSTER).rbox(0.52, 0.14, 0.54, x, 1.62, z + 0.04, 0x26292e, 0.05, 0, -0.06).rbox(0.3, 0.03, 0.44, x, 1.692, z + 0.06, RO, 0.012, 0, -0.06).rbox(0.5, 0.74, 0.13, x, 2.02, z - 0.28, 0x26292e, 0.05, 0, -0.12).rbox(0.28, 0.6, 0.03, x, 2.03, z - 0.205, RO, 0.012, 0, -0.12).rbox(0.27, 0.2, 0.1, x, 2.5, z - 0.35, 0x26292e, 0.04, 0, -0.1).mt(0); for (const q of [-0.07, 0.07]) B.tube([[x + q, 2.3, z - 0.32], [x + q, 2.46, z - 0.35]], 0.008, AL, 6); }
  B.rbox(0.13, 0.06, 0.52, 0.06, 1.86, 0.66, 0x33373c, 0.02); B.tube([[0.06, 1.3, 0.56], [0.06, 1.84, 0.6]], 0.03, GM, 8); B.tube([[0.06, 1.88, 0.86], [0.06, 2.02, 0.88]], 0.016, SW, 8); B.rbox(0.05, 0.1, 0.06, 0.06, 2.06, 0.885, SW, 0.02); for (const [x, f] of [[0.03, RO], [0.06, 0xe8c020], [0.09, 0x3a9a4a]]) B.rbox(0.018, 0.012, 0.018, x, 1.895, 0.76, f, 0.004);
  B.rbox(0.38, 0.21, 0.03, -0.06, 1.9, 1.625, SW, 0.01, -0.3, 0.2); B.tube([[-0.07, 1.62, 1.74], [-0.065, 1.84, 1.65]], 0.018, SW, 7); B.tube([[0.42, 1.55, 1.66], [0.42, 1.92, 1.24]], 0.03, SW, 8);
  for (let i = 0; i < 6; i++) B.rbox(0.03, 0.012, 0.03, -0.75 + i * 0.07, 1.665, 1.84, i % 3 ? AL : RO, 0.004); for (const x of [-0.85, 0.9]) B.rbox(0.22, 0.02, 0.06, x, 1.66, 1.95, 0x0c0d0f, 0.006); B.rbox(0.12, 0.17, 0.05, 0.25, 1.34, 1.52, GM, 0.01, 0, 0.5); B.rbox(0.12, 0.17, 0.05, 0.58, 1.34, 1.52, GM, 0.01, 0, 0.5); B.rbox(0.5, 0.08, 0.16, 0, 2.83, 1.5, SW, 0.02); for (const x of [-0.14, 0, 0.14]) B.rbox(0.05, 0.02, 0.05, x, 2.785, 1.5, AL, 0.005);
  // Fahrer: sitzt aufrecht, ohne Helm
  const H = new GB(), HO = 0x23262b, hu = [0.42, 1.79, 0.42]; fzPaar((v) => { const x = hu[0] + 0.11 * v, kx = hu[0] + 0.16 * v; fzForm(H, [[x, 1.78, 0.4, 0.095, 0.085], [kx, 1.81, 0.68, 0.082, 0.078], [kx, 1.8, 0.9, 0.066, 0.066]], { farbe: () => [HO, 0] }); fzForm(H, [[kx, 1.82, 0.89, 0.066, 0.066], [kx, 1.56, 1.08, 0.06, 0.06], [kx, 1.36, 1.2, 0.062, 0.062]], { farbe: () => [HO, 0] }); H.rbox(0.105, 0.11, 0.29, kx, 1.25, 1.3, 0x191b1e, 0.03); });
  // Schneewalze: weiche Klumpen
  const W = new GB(); { const n = 40, m = 12, pos = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const x = i / n - 0.5, a = j / m * Math.PI, r = (0.9 + 0.09 * Math.sin(i * 1.3 + j * 0.8) + 0.07 * Math.sin(i * 2.9 - j * 1.7)) * Math.sqrt(Math.max(0, 1 - (2 * x) ** 8)); pos.push(x, Math.sin(a) * r, Math.cos(a) * r * 0.9); if (i < n && j < m) { const k = i * (m + 1) + j; I.push(k, k + m + 2, k + m + 1, k, k + 1, k + m + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(I); g.computeVertexNormals(); W.round(g, 0xf3f7fc); }
  const hr = fzHaendeRad('skidoo');
  return { fest: B.build(), glas: G.build(), lenker: fzLenkrad(), schild: fzSchild(), fraese: fzFraese(), rolle: fzRolle(), stern: fzStern(), raupe: [0, 1, 2, 3].map((k) => fzStege(L, k / 4)), walze: W.build(), arme: hr.L, fahrer: fzRumpf('raupe'), kopf: fzKopfFrei(), beine: H.build(), oberarm: fzOberarm('raupe'), unterarm: fzUnterarm('raupe'),
    gelenk: { ...fzGelenke('skidoo'), huefte: hu, hand: hr.hand, lehne: -0.2 } };
}
