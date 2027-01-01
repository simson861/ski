'use strict';
// Fahrzeuge zum Selberfahren: Skidoo (Winter) und Quad (Sommer). Nur Modelle, ohne Szene und DOM; gefahren wird in fahren.js.
// Maße in Metern nach üblichen Arbeitsfahrzeugen dieser Art, ohne Marken und Schriftzüge. Vorn ist +z, oben y, Boden y = 0, links +x.
// makeSkidoo/makeQuad geben Teile zurück: fest (Aufbau), glas (Scheibe), lenker (dreht um FZ[art].lenk), rad/ski (je Seite eines,
// um seine Aufhängung), raupe (Stollen in vier Stellungen), arme (Hände am Lenker, drehen mit), fahrer (Körper für die Außensicht)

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
// Hände in Handschuhen und Unterarme am Lenker (Ich-Sicht und Außensicht); ell: Ellbogen gegenüber dem Griff
function fzArme(w, hoch, zurueck, jacke, ell) {
  const B = new GB(), HS = 0x1b1d21, HG = 0x2c3036;
  fzPaar((v) => {
    const g = [w * 0.83 * v, hoch + 0.006, -zurueck * 0.82], e = [g[0] + ell[0] * v, g[1] + ell[1], g[2] + ell[2]], t = (k, x = 0, y = 0, z = 0) => [lerp(g[0], e[0], k) + x * v, lerp(g[1], e[1], k) + y, lerp(g[2], e[2], k) + z];
    // Handrücken, vier Finger um den Griff, Daumen nach innen
    B.mt(MT.POLSTER); B.sphere(0.052, g[0] + 0.004 * v, g[1] + 0.03, g[2] - 0.022, HS, 0.72, 12); B.mt(0);
    for (let k = 0; k < 4; k++) { const x = g[0] + (k - 1.5) * 0.023; B.tube([[x, g[1] + 0.046, g[2] - 0.012], [x, g[1] + 0.04, g[2] + 0.026], [x, g[1] + 0.01, g[2] + 0.037], [x, g[1] - 0.018, g[2] + 0.024]], 0.0115, k % 2 ? HG : HS, 6); }
    B.tube([[g[0] - 0.03 * v, g[1] + 0.03, g[2] - 0.03], [g[0] - 0.062 * v, g[1] + 0.008, g[2] - 0.016], [g[0] - 0.07 * v, g[1] - 0.012, g[2] + 0.008]], 0.013, HS, 7);
    B.rbox(0.07, 0.014, 0.04, g[0], g[1] + 0.058, g[2] - 0.012, HG, 0.006); // Knöchelschutz
    // Stulpe und Ärmel
    const rohr = (a, b, ra, rb, f) => { const p = t(a, 0, 0.022, -0.02), q = t(b, 0, 0.022, -0.02), A = new THREE.Vector3(...p), E = new THREE.Vector3(...q), D = E.clone().sub(A), L = D.length(); B.round(new THREE.CylinderGeometry(rb, ra, L, 12, 1, false), f, new THREE.Matrix4().compose(A.add(E).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1))); };
    rohr(0.1, 0.3, 0.04, 0.05, HS); rohr(0.27, 0.31, 0.052, 0.053, 0xd9dde1); rohr(0.3, 1, 0.048, 0.064, jacke); rohr(0.5, 0.56, 0.0575, 0.0585, 0xe9edf0);
  });
  return B.build();
}
// Fahrer für die Außensicht: sitzt auf Höhe sy bei z = sz, Füße bei fuss, Oberarme bis zum Ellbogen der Arme (aus fzArme, in Modellkoordinaten)
function fzFahrer(sy, sz, fuss, ell, jacke, hose) {
  const B = new GB(), HE = 0xf1f3f4, SW = 0x191b1f, glied = (a, b, ra, rb, f) => { const A = new THREE.Vector3(...a), E = new THREE.Vector3(...b), D = E.clone().sub(A), L = D.length(); B.round(new THREE.CylinderGeometry(rb, ra, L, 10, 1, true), f, new THREE.Matrix4().compose(A.clone().add(E).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1))); for (const [p, r] of [[a, ra], [b, rb]]) B.round(new THREE.SphereGeometry(r, 10, 8), f, B.mat(...p)); };
  const H = [0, sy + 0.1, sz], S = [0, sy + 0.53, sz + 0.14];
  // Rumpf als gewölbte Haut: Hüfte, Taille, Brust, Schultern, Hals
  const ri = (y, z, a, b) => Array.from({ length: 9 }, (_, j) => { const w = Math.PI * j / 8; return [Math.sin(w) * a, y, z + Math.cos(w) * b]; });
  const M = [[H[1] - 0.06, sz, 0.17, 0.14], [H[1] + 0.1, sz + 0.02, 0.165, 0.13], [H[1] + 0.28, sz + 0.07, 0.19, 0.14], [S[1] - 0.06, S[2] - 0.02, 0.215, 0.13], [S[1] + 0.04, S[2], 0.15, 0.1], [S[1] + 0.1, S[2] + 0.02, 0.075, 0.07]];
  fzHaut(B, M.map((q) => ri(...q)), (j) => [j === 3 || j === 4 ? SW : jacke, 0], (i) => [0, M[i][0], M[i][1]]);
  for (const y of [0.24, 0.36]) fzHaut(B, [0, 0.03].map((d) => ri(H[1] + y + d, sz + 0.055 + (y + d) * 0.07, 0.193 + (y - 0.24) * 0.12, 0.147)), () => [0xe9edf0, 0], () => [0, H[1] + y, sz + 0.06]); // Reflexstreifen
  fzPaar((v) => {
    glied([0.2 * v, S[1] - 0.01, S[2]], [ell[0] * v, ell[1], ell[2]], 0.07, 0.06, jacke);
    const knie = [(0.27 + 0.02) * v, sy + 0.1, sz + 0.44], fu = [fuss[0] * v, fuss[1] + 0.13, fuss[2] - 0.06];
    glied([0.1 * v, sy + 0.07, sz + 0.02], knie, 0.1, 0.075, hose); glied(knie, fu, 0.072, 0.058, hose);
    B.rbox(0.1, 0.1, 0.29, fuss[0] * v, fuss[1], fuss[2], SW, 0.03); glied([fuss[0] * v, fuss[1] + 0.09, fuss[2] - 0.07], [fuss[0] * v, fuss[1] + 0.26, fuss[2] - 0.05], 0.062, 0.066, SW);
  });
  // Helm mit Schirm und Brille
  const K = [0, S[1] + 0.24, S[2] + 0.05]; B.round(new THREE.SphereGeometry(0.145, 18, 14), HE, B.mat(...K, 0, 0, 0, 0.94, 1.04, 1.1)); B.rbox(0.16, 0.1, 0.12, 0, K[1] - 0.14, K[2] + 0.12, HE, 0.035);
  B.mt(MT.AUTOGLAS).round(new THREE.SphereGeometry(0.138, 16, 6, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.36, Math.PI * 0.2), 0x201a14, B.mat(K[0], K[1], K[2] + 0.014, 0, 0, 0, 1, 1.04, 1.12)).mt(0);
  B.rbox(0.19, 0.018, 0.12, 0, K[1] + 0.08, K[2] + 0.17, SW, 0.008, 0, 0.12); fzPaar((v) => B.rbox(0.012, 0.03, 0.2, 0.135 * v, K[1] + 0.01, K[2], SW, 0.005));
  return B.build();
}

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
  return { fest: B.build(), glas: G.build(), lenker: H.build(), ski: fzSki(), raupe: [0, 1, 2, 3].map((k) => fzStollen(L, k / 4)), arme: fzArme(0.4, 0.13, 0.12, 0xd9482a, [0.13, -0.12, -0.3]), fahrer: fzFahrer(0.9, -0.42, [0.34, 0.37, 0.12], [0.47, 1.07, -0.2], 0xd9482a, 0x24272d) };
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
  return { fest: B.build(), lenker: H.build(), rad: [fzRad(0.2), fzRad(0.25)], arme: fzArme(0.42, 0.14, 0.13, 0x2f5f7a, [0.14, -0.1, -0.3]), fahrer: fzFahrer(0.86, -0.36, [0.4, 0.315, 0.12], [0.49, 1.07, -0.13], 0x2f5f7a, 0x2b2e33) };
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
