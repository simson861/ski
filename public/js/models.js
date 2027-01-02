'use strict';
// Low-Poly-Modelle aus Grundkörpern (Vertexfarben). Maße in Metern, Ursprung = Bodenmitte, Tür zeigt nach +z.

const _col = new THREE.Color();
// jede Farbzahl nur einmal umrechnen (sRGB → linear): Jeder Quader und jedes Fenster fragt danach
_col.tab = new Map();
_col.set = function (c, g, b) {
  if (typeof c !== 'number' || g !== undefined) return THREE.Color.prototype.set.call(this, c, g, b);
  let e = this.tab.get(c); if (!e) { THREE.Color.prototype.set.call(this, c); if (this.tab.size > 9999) this.tab.clear(); this.tab.set(c, (e = [this.r, this.g, this.b])); }
  this.r = e[0]; this.g = e[1]; this.b = e[2]; return this;
};
// Oberflächen (vom Gebäude-Shader als Muster gezeichnet): 0 glatt
// 15–23 (ab 3.2): Zierbretter in drei Arten, Fachwerk, Schindelfassade, rotes Ziegel- und graues Schieferdach, Blumenkasten,
// gestreifte Markise – alles Muster im Gebäude-Shader (S3.patchBuildings), kostet keine zusätzlichen Flächen
const MT = { PLAIN: 0, LOG: 1, BOARD: 2, STONE: 3, PLASTER: 4, ROOF: 5, METAL: 6, SNOW: 7, CONCRETE: 8, DECK: 9, ASPHALT: 10, SAND: 11, GLAS: 12, LACK: 13, POLSTER: 14,
  ZIER: 15, ZIER2: 16, ZIER3: 17, FACH: 18, SCHINDEL: 19, ROOF_R: 20, ROOF_G: 21, BLUMEN: 22, MARKISE: 23, PLATZ: 24, DACH: 25, LAUB: 26, BIBER: 27, LADEN: 28, SCHNEE: 29, KIES: 30, TRAPEZ: 31, PANEEL: 32, PFLASTER: 33, SPLITT: 34, AUTOGLAS: 35, AUTOLACK: 36 }; // 30 Flachdach mit Kies und Bahnen, 31 Blechdach (Rippen talwärts), 32 Fassadenpaneele von Hallen, 33 Hofpflaster (Steine 30 × 20 cm in wechselndem Grau), 34 Splitt und Rindenmulch in Beeten, 35 Scheiben, Leuchten und Felgen der Autos (Glanz wie Lack, spiegelt stärker), 36 Autolack (spiegelt blasser als LACK, sonst wird Schwarz blau); // 28 Lamellenladen, 29 Schneewulst (verschwindet ohne Schnee)
// Fensterläden je Haus; dieselben Farben stehen für die Fernstufe im Fenster-Shader (S3.patchWindows, lad)
const LADEN = [0x2f5d3a, 0x8a2a24, 0x2f4f7a, 0x5a3620, 0x6b7a3a, 0x7a5a3a];
// Kennzahl eines Fensters für GB.win: n Flügel, r Scheibenreihen (7 = ein Kämpfer auf zwei Dritteln), rollo 0–4 Viertel geschlossen
const fenArt = (n, r = 1, rollo = 0) => Math.min(n, 7) + 8 * Math.min(r, 7) + 64 * rollo;
// Fensterreihe der Fernstufe: m Fenster in einer Fläche, laden 0 = keine, sonst Farbe 1–6 aus LADEN
const fenReihe = (m, laden = 0) => 512 * Math.min(m, 60) + laden;
// Zwischenspeicher der Bauhilfe: Lage, Drehung, Größe, Matrizen und die umgerechneten Ecken
const _gp = new THREE.Vector3(), _gq = new THREE.Quaternion(), _ge = new THREE.Euler(), _gs = new THREE.Vector3(), _gm = new THREE.Matrix4(), _gn = new THREE.Matrix3();
let _gP = new Float32Array(3072), _gN = new Float32Array(3072);
const _gV = new Float32Array(24), _gH = new Float32Array(6);
// Ecken P mit der Matrix m umrechnen (wie BufferGeometry.applyMatrix4), nach _gP
function gbLage(P, m) {
  if (_gP.length < P.length) { _gP = new Float32Array(P.length * 2); _gN = new Float32Array(P.length * 2); }
  if (!m) { _gP.set(P); return _gP; }
  const e = m.elements, Q = _gP;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    Q[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; Q[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; Q[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  }
  return Q;
}
let _gB = null; // Ecken eines Quaders in der Reihenfolge von BoxGeometry: je Ecke Bit 0 = +x, 1 = +y, 2 = +z
class GB {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.mats = []; this.m = 0; }
  mt(id) { this.m = id; return this; }
  // Geometrie mit flachen Normalen übernehmen. Rechnet wie three.js (toNonIndexed, applyMatrix4, computeVertexNormals, auch
  // dessen Rundung auf 32 Bit), aber jede Ecke nur einmal und ohne Zwischengeometrien; geo bleibt unverändert
  add(geo, color, m) {
    const P = geo.attributes.position.array, I = geo.index ? geo.index.array : null, n = I ? I.length : P.length / 3, Q = gbLage(P, m);
    _col.set(color);
    for (let t = 0; t < n; t += 3) if (I) this.eck(Q, I[t] * 3, I[t + 1] * 3, I[t + 2] * 3); else this.eck(Q, t * 3, t * 3 + 3, t * 3 + 6);
    return this;
  }
  // ein Dreieck aus den Ecken Q (Stellen a, b, c) in der Farbe _col
  eck(Q, a, b, c) {
    const ax = Q[a], ay = Q[a + 1], az = Q[a + 2], bx = Q[b], by = Q[b + 1], bz = Q[b + 2], cx = Q[c], cy = Q[c + 1], cz = Q[c + 2];
    const ux = cx - bx, uy = cy - by, uz = cz - bz, vx = ax - bx, vy = ay - by, vz = az - bz;
    _gH[0] = uy * vz - uz * vy; _gH[1] = uz * vx - ux * vz; _gH[2] = ux * vy - uy * vx;
    const l = 1 / (Math.sqrt(_gH[0] * _gH[0] + _gH[1] * _gH[1] + _gH[2] * _gH[2]) || 1); _gH[3] = _gH[0] * l; _gH[4] = _gH[1] * l; _gH[5] = _gH[2] * l;
    const x = _gH[3], y = _gH[4], z = _gH[5], r = _col.r, g = _col.g, d = _col.b, M = this.m;
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz); this.nor.push(x, y, z, x, y, z, x, y, z); this.col.push(r, g, d, r, g, d, r, g, d); this.mats.push(M, M, M);
  }
  // Quader um den Ursprung der Matrix m: dasselbe wie add(new THREE.BoxGeometry(w, h, d), color, m), nur viel schneller
  quader(w, h, d, color, m) {
    if (!_gB) { const P = new THREE.BoxGeometry(2, 2, 2).toNonIndexed().attributes.position.array; _gB = []; for (let i = 0; i < 108; i += 3) _gB.push(3 * ((P[i] > 0 ? 1 : 0) + (P[i + 1] > 0 ? 2 : 0) + (P[i + 2] > 0 ? 4 : 0))); }
    for (let i = 0; i < 8; i++) { _gV[i * 3] = i & 1 ? w / 2 : -w / 2; _gV[i * 3 + 1] = i & 2 ? h / 2 : -h / 2; _gV[i * 3 + 2] = i & 4 ? d / 2 : -d / 2; }
    const Q = gbLage(_gV, m); _col.set(color); for (let i = 0; i < 36; i += 3) this.eck(Q, _gB[i], _gB[i + 1], _gB[i + 2]);
    return this;
  }
  mat(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, m = new THREE.Matrix4()) { return m.compose(_gp.set(x, y, z), _gq.setFromEuler(_ge.set(rx, ry, rz)), _gs.set(sx, sy, sz)); }
  // Fenster als eine Fläche: Ecken unten links, unten rechts, oben rechts, oben links (von außen gesehen), Breite und Höhe in m,
  // art aus fenArt/fenReihe, z Zufall 0–1. Laibung, Rahmen, Vorhänge und Spiegelung zeichnet S3.patchWindows aus aWin (Lage in m, Größe)
  win(A, B, C, D, n, color, w, h, art, z) {
    const a = this.aw || (this.aw = []); while (a.length < this.mats.length * 4) a.push(0);
    _col.set(color); const m = art + 0.02 + 0.9 * z;
    for (const [p, u, v] of [[A, 0, 0], [B, w, 0], [C, w, h], [A, 0, 0], [C, w, h], [D, 0, h]]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(_col.r, _col.g, _col.b); this.mats.push(m); a.push(u, v, w, h); }
    return this;
  }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) { return this.quader(w, h, d, color, this.mat(x, y + h / 2, z, ry, rx, rz, 1, 1, 1, _gm)); }
  cyl(rt, rb, h, seg, x, y, z, color, rx = 0, rz = 0, ry = 0) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, this.mat(x, y + h / 2, z, ry, rx, rz)); }
  cone(r, h, seg, x, y, z, color, ry = 0) { return this.add(new THREE.ConeGeometry(r, h, seg), color, this.mat(x, y + h / 2, z, ry)); }
  sphere(r, x, y, z, color, sy = 1, seg = 8) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), color, this.mat(x, y, z, 0, 0, 0, 1, sy, 1)); }
  // Prisma (Dreiecksquerschnitt) entlang x: Breite w (x), Tiefe d (z), Höhe h
  prism(w, d, h, x, y, z, color, ry = 0, skewTop = 0) {
    const g = new THREE.BufferGeometry();
    const a = [-w / 2, 0, -d / 2], b = [-w / 2, 0, d / 2], c = [-w / 2, h, skewTop], e = [w / 2, 0, -d / 2], f = [w / 2, 0, d / 2], k = [w / 2, h, skewTop];
    const P = [...a, ...b, ...c, ...e, ...k, ...f, ...a, ...c, ...k, ...a, ...k, ...e, ...b, ...f, ...k, ...b, ...k, ...c, ...a, ...e, ...f, ...a, ...f, ...b];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, color, this.mat(x, y, z, ry));
  }
  // Satteldach mit Überstand: First entlang x
  roof(w, d, h, x, y, z, color, ry = 0, o = 0.8, th = 0.5) {
    const W = w + o * 2, D = d / 2 + o, ang = Math.atan2(h, d / 2), L = Math.hypot(D, h * D / (d / 2));
    const m1 = this.mat(x, y + h / 2, z, ry).multiply(new THREE.Matrix4().makeTranslation(0, 0, -D / 2 * Math.cos(0)).multiply(new THREE.Matrix4().makeRotationX(ang)));
    void m1; void L;
    // zwei geneigte Platten
    for (const s of [-1, 1]) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(s * ang, ry, 0, 'YXZ'));
      const len = Math.hypot(d / 2 + o, (d / 2 + o) * Math.tan(ang));
      const cz = s * (d / 2 + o) / 2, cy = h - (d / 2 + o) / 2 * Math.tan(ang);
      const pos = new THREE.Vector3(0, cy, cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, y, z));
      m.compose(pos, q, new THREE.Vector3(1, 1, 1));
      this.quader(W, th, len, color, m);
    }
    return this;
  }
  // gebogene Schale (Bogen in x-y um Mittelpunkt, Breite entlang z); m: optional danach angewandte Matrix
  arc(cx, cy, r, a0, a1, z0, z1, seg, color, m) {
    const g = new THREE.BufferGeometry(), P = [];
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
      const x0 = cx + Math.cos(t0) * r, y0 = cy + Math.sin(t0) * r, x1 = cx + Math.cos(t1) * r, y1 = cy + Math.sin(t1) * r;
      P.push(x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y0, z1);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, color, m);
  }
  // Profil (Punkte [u, v]) ausgezogen, mittig: axis 'z' = Profil in x-y, Tiefe entlang z; 'x' = Profil in z-y, Tiefe entlang x
  ext(pts, depth, color, axis = 'z', x = 0, y = 0, z = 0, ry = 0) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2);
    if (axis === 'x') g.rotateY(-Math.PI / 2);
    return this.add(g, color, this.mat(x, y, z, ry));
  }
  // Mantel zwischen zwei Ringen gleicher Punktzahl ([x, y, z]); cap: Ring b als Fläche schließen; open: Streifen statt Ring
  loft(a, b, color, cap = false, open = false) {
    const P = [], n = a.length;
    for (let i = 0; i < n - (open ? 1 : 0); i++) { const j = (i + 1) % n; P.push(...a[i], ...a[j], ...b[j], ...a[i], ...b[j], ...b[i]); }
    if (cap) for (let i = 1; i < n - 1; i++) P.push(...b[0], ...b[i], ...b[i + 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, color);
  }
  // wie add, behält aber die Normalen der Geometrie (weich schattiert): für Rohre, Zylinder, Kugeln
  round(geo, color, m) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index ? geo.index.array : null, n = I ? I.length : P.length / 3, Q = gbLage(P, m), R = _gN;
    if (m) { // wie BufferAttribute.applyNormalMatrix
      const e = _gn.getNormalMatrix(m).elements;
      for (let i = 0; i < N.length; i += 3) { const a = N[i], b = N[i + 1], c = N[i + 2], x = e[0] * a + e[3] * b + e[6] * c, y = e[1] * a + e[4] * b + e[7] * c, z = e[2] * a + e[5] * b + e[8] * c, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); R[i] = x * l; R[i + 1] = y * l; R[i + 2] = z * l; }
    } else R.set(N);
    _col.set(color);
    for (let k = 0; k < n; k++) { const i = (I ? I[k] : k) * 3; this.pos.push(Q[i], Q[i + 1], Q[i + 2]); this.nor.push(R[i], R[i + 1], R[i + 2]); this.col.push(_col.r, _col.g, _col.b); this.mats.push(this.m); }
    return this;
  }
  // Rohr entlang einer Punktfolge [[x, y, z], …]: offene Zylinder, an jedem Knick eine kleine Kugel.
  // Gestänge wird als Weg beschrieben – Lücken zwischen den Abschnitten kann es so nicht geben.
  tube(pts, r, color, seg = 5) {
    const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < pts.length - 1; i++) {
      a.set(...pts[i]); b.set(...pts[i + 1]); d.subVectors(b, a);
      const len = d.length(), m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), one);
      this.round(new THREE.CylinderGeometry(r, r, len, seg, 1, true), color, m);
      if (i > 0) this.round(new THREE.SphereGeometry(r, seg, 2), color, this.mat(...pts[i]));
    }
    return this;
  }
  // Quader mit gefasten Kanten (Fase b), Ursprung wie box (Unterkante): Polster, Kabinen, Rümpfe
  rbox(w, h, d, x, y, z, color, b = 0.04, ry = 0, rx = 0, rz = 0) {
    b = Math.min(b, w / 2.2, h / 2.2, d / 2.2);
    const sh = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b;
    sh.moveTo(-a, -c); sh.lineTo(a, -c); sh.lineTo(a, c); sh.lineTo(-a, c); sh.lineTo(-a, -c);
    const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 });
    g.translate(0, 0, -(d - 2 * b) / 2);
    return this.add(g, color, this.mat(x, y + h / 2, z, ry, rx, rz));
  }
  // Drehkörper um die y-Achse aus einem Profil [[r, y], …] (weich schattiert): Helme, Köpfe, Reifen, Federn
  lathe(profile, seg, color, m) { return this.round(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), color, m); }
  // fertige Geometrie (mit Farben) verschoben und gedreht übernehmen, Oberfläche glatt
  merge(geo, m) {
    // eine Vorlage, die auch als Instanz dient, hat inzwischen vielleicht geteilte Ecken (S3.teilen)
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array;
    for (let i = 0; i < p.length; i += 3) { this.pos.push(p[i], p[i + 1], p[i + 2]); this.nor.push(n[i], n[i + 1], n[i + 2]); this.col.push(c[i], c[i + 1], c[i + 2]); this.mats.push(0); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.mats.some((v) => v)) g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mats, 1));
    if (this.aw) { while (this.aw.length < this.mats.length * 4) this.aw.push(0); g.setAttribute('aWin', new THREE.Float32BufferAttribute(this.aw, 4)); }
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  get empty() { return !this.pos.length; }
}

const PAL = {
  wood: 0x9c6640, woodD: 0x6b4229, woodL: 0xc08a5c, stone: 0x9a9894, stoneD: 0x7a7874, snow: 0xf3f6fb, red: 0xc8443a,
  cream: 0xf1e7d4, white: 0xf4f4f4, metal: 0x8a939e, metalD: 0x4f5864, dark: 0x2c2c34, green: 0x2f6a4a, glass: 0x9fc7e8,
  win: 0x4d6074, yellow: 0xf2c230, glassD: 0x34404e, asphalt: 0x55565c, shingle: 0x7a4a3a,
};

// Gebäude: liefert {body, roof, win, lights: [[x,y,z,size]], h}

// ---------- Bauhelfer für realistische Gebäude ----------
// Schneewulst an einer Dachkante von a nach b: liegt innen auf dem Dach auf, wölbt sich und hängt über die Kante. aus = nach außen
// (waagrecht, Länge 1), st = Anstieg des Dachs je Meter nach innen, d Dicke, s Zufall. T(p, q, r, Normalen) zeichnet ein Dreieck.
// Unregelmäßig dick, wie abgerutschter und angewehter Schnee; Muster MT.SCHNEE, ohne Schneelage verschwindet er
const WULST = [[0.75, -0.3, -0.1, 1], [0.3, 0.75, 0, 1], [0.02, 0.95, 0.35, 0.94], [-0.13, 0.35, 1, 0.2], [-0.07, -0.55, 0.7, -0.7]]; // [nach innen, hoch (× Dicke), Normale außen, oben]
function schneeWulst(T, a, b, aus, st, d, s, tl = 3.2) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = clamp(Math.round(L / tl), 1, 12); let v = null; if (L < 0.4) return;
  if ((b[2] - a[2]) * aus[0] - (b[0] - a[0]) * aus[1] < 0) { const q = a; a = b; b = q; } // Umlaufsinn: Oberseite außen
  const N = WULST.map(([, , o, u]) => { const y = u, x = o + st * Math.max(0, u), l = Math.hypot(x, y); return [aus[0] * x / l, y / l, aus[1] * x / l]; });
  for (let i = 0; i <= n; i++) {
    const t = i / n, h = d * (0.7 + 0.6 * hash01(i, Math.round(s * 977), 71)), k = 0.8 + 0.5 * hash01(i, Math.round(s * 977), 72);
    const Q = WULST.map(([q, y]) => { const w = q < 0 ? q * k : q; return [lerp(a[0], b[0], t) - aus[0] * w, lerp(a[1], b[1], t) + st * Math.max(0, w) + y * h, lerp(a[2], b[2], t) - aus[1] * w]; });
    if (v) for (let j = 0; j < Q.length - 1; j++) { T(v[j], Q[j], Q[j + 1], [N[j], N[j], N[j + 1]]); T(v[j], Q[j + 1], v[j + 1], [N[j], N[j + 1], N[j + 1]]); }
    v = Q;
  }
}
// waagrechter Zylinder entlang x oder z
function hcyl(G, r, len, x, y, z, color, axis, seg = 8) {
  G.add(new THREE.CylinderGeometry(r, r, len, seg), color, G.mat(x, y, z, 0, axis === 'z' ? Math.PI / 2 : 0, axis === 'x' ? Math.PI / 2 : 0));
}
// Satteldach mit Schneeauflage, Holzuntersicht und runden Schneekanten.
// First entlang z (Giebel zeigt nach vorne) wenn alongZ, sonst entlang x. w = Breite (x), d = Tiefe (z)
// Erscheinungsbild der Wohnhaus-Modelle: Dachdeckung, Balkonbrüstung, Blumenkästen am Balkon. makeHouse setzt es je
// Stilvariante und stellt es danach zurück; alle anderen Modelle bauen mit dem Standard.
const THEME0 = { roof: MT.ROOF, rail: MT.BOARD, flowers: 0 };
let THEME = THEME0;
function snowRoof(B, R, cx, y, cz, w, d, rise, over, alongZ, gableCol, gableMt = MT.BOARD) {
  const ry = alongZ ? Math.PI / 2 : 0, L = alongZ ? d : w, S = alongZ ? w : d;
  R.mt(THEME.roof).roof(L, S, rise, cx, y + 0.12, cz, PAL.snow, ry, over, 0.5);
  B.mt(MT.BOARD).roof(L, S, rise, cx, y - 0.14, cz, PAL.woodD, ry, over - 0.08, 0.14);
  B.mt(gableMt).prism(L - 0.04, S - 0.04, rise * 0.97, cx, y, cz, gableCol, ry);
  const D = S / 2 + over, eave = y + 0.12 - over * rise / (S / 2);
  R.mt(MT.SNOW);
  for (const sg of [-1, 1]) {
    if (alongZ) hcyl(R, 0.3, L + over * 2, cx + sg * D, eave + 0.12, cz, PAL.snow, 'z');
    else hcyl(R, 0.3, L + over * 2, cx, eave + 0.12, cz + sg * D, PAL.snow, 'x');
  }
  if (alongZ) hcyl(R, 0.32, L + over * 2, cx, y + rise + 0.32, cz, PAL.snow, 'z'); else hcyl(R, 0.32, L + over * 2, cx, y + rise + 0.32, cz, PAL.snow, 'x');
  // Ortgangbretter (Giebelkanten)
  B.mt(MT.PLAIN);
  const ang = Math.atan2(rise, S / 2), len = Math.hypot(S / 2 + over, (S / 2 + over) * Math.tan(ang));
  for (const e of [-1, 1]) for (const sg of [-1, 1]) {
    const m = new THREE.Matrix4(), off = e * (L / 2 + over);
    const pos = alongZ ? new THREE.Vector3(cx + sg * D / 2, y + rise - D / 2 * Math.tan(ang) - 0.05, cz + off) : new THREE.Vector3(cx + off, y + rise - D / 2 * Math.tan(ang) - 0.05, cz + sg * D / 2);
    const q = new THREE.Quaternion().setFromEuler(alongZ ? new THREE.Euler(0, 0, -sg * ang) : new THREE.Euler(sg * ang, 0, 0));
    m.compose(pos, q, new THREE.Vector3(1, 1, 1));
    B.add(alongZ ? new THREE.BoxGeometry(len, 0.32, 0.14) : new THREE.BoxGeometry(0.14, 0.32, len), PAL.woodD, m);
  }
  B.mt(MT.PLAIN); R.mt(MT.PLAIN);
}
// Fenster mit Rahmen, Sprossen, Bank, optional Läden und Blumenkasten. face: 0 +z, 1 -z, 2 +x, 3 -x; y = Unterkante
function winF(B, W, lights, x, y, z, ww, wh, face, o = {}) {
  const n = [[0, 1], [0, -1], [1, 0], [-1, 0]][face], ax = face < 2;
  const bx = (G, a, h, t, da, dy, dn, col) => { if (ax) G.box(a, h, t, x + da, y + dy, z + n[1] * dn, col); else G.box(t, h, a, x + n[0] * dn, y + dy, z + da, col); };
  W.mt(MT.PLAIN); bx(W, ww, wh, 0.08, 0, 0, 0.0, PAL.win);
  const fc = o.frame ?? 0xf1ede4, f = 0.09;
  B.mt(MT.PLAIN);
  bx(B, ww + f * 2, f, 0.16, 0, -f, 0.05, fc); bx(B, ww + f * 2, f, 0.16, 0, wh, 0.05, fc);
  bx(B, f, wh, 0.16, -(ww + f) / 2, 0, 0.05, fc); bx(B, f, wh, 0.16, (ww + f) / 2, 0, 0.05, fc);
  if (o.cross !== false) { bx(B, 0.05, wh, 0.1, 0, 0, 0.06, fc); bx(B, ww, 0.05, 0.1, 0, wh * 0.58, 0.06, fc); }
  bx(B, ww + 0.36, 0.07, 0.32, 0, -0.16, 0.14, o.sill ?? 0xd9d4ca);
  if (o.shutter) { B.mt(MT.BOARD); bx(B, ww * 0.52, wh + 0.1, 0.06, -(ww * 0.76 + f + 0.06), -0.05, 0.08, o.shutter); bx(B, ww * 0.52, wh + 0.1, 0.06, ww * 0.76 + f + 0.06, -0.05, 0.08, o.shutter); B.mt(MT.PLAIN); }
  if (o.flowers) {
    B.mt(MT.BOARD); bx(B, ww + 0.2, 0.28, 0.3, 0, -0.48, 0.26, 0x6b4229); B.mt(MT.PLAIN);
    // Blüten als Muster (MT.BLUMEN) auf einem flachen Polster: 12 statt knapp 200 Dreiecke je Fenster
    B.mt(MT.BLUMEN); bx(B, ww + 0.14, 0.2, 0.3, 0, -0.21, 0.27, o.flowers === true ? 0xd6453a : o.flowers); B.mt(MT.PLAIN);
  }
  if (o.glow && lights) lights.push([x + n[0] * 0.5, y + wh * 0.5, z + n[1] * 0.5, o.glow]);
}
// Tür mit Rahmen (face wie winF)
function doorF(B, W, x, y, z, dw, dh, face, col = 0x5a3620) {
  const n = [[0, 1], [0, -1], [1, 0], [-1, 0]][face], ax = face < 2;
  const bx = (a, h, t, da, dy, dn, c) => { if (ax) B.box(a, h, t, x + da, y + dy, z + n[1] * dn, c); else B.box(t, h, a, x + n[0] * dn, y + dy, z + da, c); };
  B.mt(MT.BOARD); bx(dw, dh, 0.1, 0, 0, 0.02, col); B.mt(MT.PLAIN);
  bx(dw + 0.24, 0.12, 0.18, 0, dh, 0.06, 0xf1ede4); bx(0.12, dh, 0.18, -dw / 2 - 0.06, 0, 0.06, 0xf1ede4); bx(0.12, dh, 0.18, dw / 2 + 0.06, 0, 0.06, 0xf1ede4);
  bx(0.08, 0.08, 0.1, dw * 0.32, dh * 0.48, 0.1, 0xc8a24a);
}
// Holzbalkon vor einer Fassade (face 0 = +z, 2 = +x); y = Bodenhöhe
function balconyF(B, x, y, z, len, depth, face) {
  const ax = face < 2, s = face === 1 || face === 3 ? -1 : 1;
  const bx = (a, h, t, da, dy, dn, c) => { if (ax) B.box(a, h, t, x + da, y + dy, z + s * dn, c); else B.box(t, h, a, x + s * dn, y + dy, z + da, c); };
  B.mt(MT.DECK); bx(len, 0.16, depth, 0, -0.16, depth / 2, PAL.woodL);
  B.mt(THEME.rail); bx(len, 1.0, 0.06, 0, 0, depth - 0.03, PAL.wood);
  bx(0.06, 1.0, depth, -len / 2 + 0.03, 0, depth / 2, PAL.wood); bx(0.06, 1.0, depth, len / 2 - 0.03, 0, depth / 2, PAL.wood);
  B.mt(MT.PLAIN); bx(len + 0.1, 0.08, 0.16, 0, 1.0, depth - 0.03, PAL.woodD);
  if (THEME.flowers) { B.mt(MT.BLUMEN); bx(len - 0.5, 0.22, 0.26, 0, 0.98, depth + 0.1, THEME.flowers); B.mt(MT.PLAIN); }
  for (let i = 0; i <= Math.floor(len / 2.2); i++) bx(0.14, 0.5, 0.14, -len / 2 + 0.2 + i * (len - 0.4) / Math.max(1, Math.floor(len / 2.2)), -0.66, depth * 0.6, PAL.woodD);
}
// Plätze für sichtbare Gäste an der Gastronomie: [x, y, z, Blickwinkel, Art] in Modellkoordinaten (vor BSCALE), Art
// 0 = sitzt auf einer Bank (y = Boden, Sitzhöhe 0,5), 1 = steht. makeBuilding sammelt sie und gibt sie als `spots`
// zurück; die Szene setzt je nach Belegung Figuren darauf (S3.drawTerrace). Rein optisch, die Simulation weiß nichts davon.
let SPOTS = null;
function spot(x, y, z, a, kind = 0) { if (SPOTS) SPOTS.push([x, y, z, a, kind]); }
// n Stehplätze im Kreis um einen Stehtisch oder eine Theke (Blick zur Mitte); a0 = Winkel des ersten, arc = Bogen
function spotRing(x, y, z, r, n, a0 = 0, arc = Math.PI * 2) { for (let k = 0; k < n; k++) { const a = a0 + (arc >= 6.28 ? k / n : n > 1 ? k / (n - 1) : 0.5) * arc; spot(x + Math.cos(a) * r, y, z + Math.sin(a) * r, a + Math.PI, 1); } }
// Terrassentisch mit zwei Bänken und Sonnenschirm (y0 = Bodenhöhe)
function tableSet(B, x, z, rot, umb, y0 = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), p = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c];
  for (const sg of [-1, 1]) for (const lx of [-0.5, 0.5]) { const [a, b] = p(lx, sg * 0.75); spot(a, y0, b, rot - sg * Math.PI / 2, 0); }
  { const [a, b] = p(0, 0); B.mt(MT.DECK); B.box(1.8, 0.08, 0.8, a, y0 + 0.72, b, PAL.woodL, -rot); B.mt(MT.PLAIN); B.box(0.12, 0.72, 0.6, a, y0, b, PAL.woodD, -rot); }
  for (const sg of [-1, 1]) { const [a, b] = p(0, sg * 0.75); B.mt(MT.DECK); B.box(1.8, 0.06, 0.32, a, y0 + 0.44, b, PAL.woodL, -rot); B.mt(MT.PLAIN); B.box(0.1, 0.44, 0.3, a, y0, b, PAL.woodD, -rot); }
  if (umb) { const [a, b] = p(0, 0); B.cyl(0.04, 0.04, 2.6, 4, a, y0 + 0.8, b, 0xeeeeee); B.add(new THREE.ConeGeometry(1.7, 0.7, 10, 1, true), umb, B.mat(a, y0 + 3.1, b)); }
}

function makeBuilding(type, level = 1) {
  const B = new GB(), R = new GB(), W = new GB();
  const lights = [], spots0 = SPOTS, spots = SPOTS = [];
  const house = (w, d, h, wall, roofH, opt = {}) => {
    if (opt.base) B.box(w + 0.4, opt.base, d + 0.4, 0, 0, 0, PAL.stone);
    const y0 = opt.base || 0;
    B.box(w, h, d, 0, y0, 0, wall);
    R.roof(w, d, roofH, 0, y0 + h, 0, PAL.snow, 0, opt.o ?? 0.9);
    B.prism(w - 0.05, d - 0.05, roofH * 0.98, 0, y0 + h, 0, opt.gable || wall);
    return y0 + h;
  };
  const windowsFront = (w, d, y, n, ww = 1.4, wh = 1.4) => {
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; W.box(ww, wh, 0.2, x, y, d / 2 + 0.05, PAL.win); lights.push([x, y + wh / 2, d / 2 + 1.5, 6]); }
  };
  const windowsSide = (w, d, y, n, ww = 1.4, wh = 1.4) => {
    for (let i = 0; i < n; i++) { const z = -d / 2 + (i + 0.5) * d / n; W.box(0.2, wh, ww, w / 2 + 0.05, y, z, PAL.win); }
  };
  let h = 8;
  switch (type) {
    case 'huette': {
      const w = 9.5, d = 7.6, fz = d / 2;
      B.mt(MT.STONE).box(w + 0.3, 1.0, d + 0.3, 0, 0, 0, PAL.stone);
      B.mt(MT.PLASTER).box(w, 2.5, d, 0, 1.0, 0, 0xf1ebe0);
      B.mt(MT.LOG).box(w + 0.12, 2.5, d + 0.12, 0, 3.5, 0, PAL.wood);
      snowRoof(B, R, 0, 6.0, 0, w, d, 2.4, 1.3, true, PAL.wood);
      for (const x of [-2.9, 2.9]) winF(B, W, lights, x, 1.75, fz, 1.2, 1.15, 0, { shutter: 0x2f5d3a, flowers: true });
      doorF(B, W, 0, 1.0, fz, 1.15, 2.15, 0);
      for (const sd of [2, 3]) for (const z of [-2, 1.8]) { winF(B, W, lights, sd === 2 ? w / 2 : -w / 2, 1.75, z, 1.1, 1.1, sd, { shutter: 0x2f5d3a, light: false }); winF(B, W, null, sd === 2 ? w / 2 + 0.06 : -w / 2 - 0.06, 4.1, z, 1.0, 1.0, sd, { frame: 0x5a3620 }); }
      balconyF(B, 0, 3.55, fz + 0.06, w + 0.5, 1.3, 0);
      for (const x of [-2.4, 2.4]) winF(B, W, lights, x, 3.85, fz + 0.06, 1.0, 1.25, 0, { frame: 0x5a3620, flowers: true });
      B.mt(MT.BOARD).box(2.6, 0.55, 0.1, 0, 3.0, fz + 0.12, 0x5a3620); B.mt(MT.PLAIN).box(2.2, 0.08, 0.04, 0, 3.24, fz + 0.18, 0xe8d6a8);
      // Kamin mit Schneehaube
      B.mt(MT.STONE).box(0.8, 2.4, 0.8, 2.1, 7.1, -1.6, PAL.stoneD); R.mt(MT.SNOW).box(1.0, 0.25, 1.0, 2.1, 9.5, -1.6, PAL.snow);
      lights.push([2.1, 9.9, -1.6, 0]);
      // Terrasse auf Steinsockel mit Treppe
      B.mt(MT.STONE).box(w + 1.6, 0.85, 2.3, 0, 0, fz + 1.2, PAL.stone); B.mt(MT.DECK).box(w + 1.6, 0.15, 2.3, 0, 0.85, fz + 1.2, PAL.woodL);
      for (let k = 0; k < 3; k++) B.mt(MT.STONE).box(1.6, 0.33 * (k + 1), 0.45, w / 2 + 1.6, 0, fz + 0.5 + k * 0.45, PAL.stone);
      tableSet(B, -2.6, fz + 1.3, 0, null, 1.0); tableSet(B, 2.6, fz + 1.3, 0, null, 1.0);
      // Skiständer und Holzstoß
      B.mt(MT.PLAIN).box(0.1, 0.9, 3.2, -w / 2 - 1.0, 0, 0.5, PAL.woodD); B.box(0.1, 0.1, 3.2, -w / 2 - 1.0, 0.9, 0.5, PAL.woodD);
      [PAL.red, 0x2f74e0, 0xffffff, PAL.yellow, 0x3b3b4a, 0x2f9d6a].forEach((c, i) => B.box(0.08, 1.7, 0.1, -w / 2 - 0.95, 0, -0.8 + i * 0.5, c, 0, 0, 0.18));
      B.mt(MT.BOARD).box(2.4, 1.2, 0.9, -1.5, 0, -fz - 0.5, 0x7a4a2a); R.mt(MT.SNOW).box(2.6, 0.2, 1.0, -1.5, 1.2, -fz - 0.5, PAL.snow);
      B.mt(MT.PLAIN); R.mt(MT.PLAIN);
      // Laternen, Pflanzkübel, Fußmatte und Dachflächenfenster
      laterne(B, -3.2, fz + 2.05, 2.4, 1.0); laterne(B, 3.2, fz + 2.05, 2.4, 1.0);
      kuebel(B, R, -4.7, fz + 0.7, 0.34, 1.0); kuebel(B, R, 4.7, fz + 0.7, 0.34, 1.0);
      B.mt(MT.PLAIN).box(1.5, 0.04, 0.75, 0, 1.0, fz + 0.42, 0x5a4a3a);
      W.mt(MT.PLAIN).box(1.5, 0.12, 1.3, -2.3, 7.28, 0.5, PAL.glassD, 0, 0, 0.47);
      B.mt(MT.PLAIN); W.mt(MT.PLAIN);
      h = 9.2; break;
    }
    case 'alm': {
      // Sennhütte: Stall im gemauerten Sockel, Wohnteil aus dunklem Holz, flaches Legschindeldach mit Steinen,
      // davor Terrasse mit Hausbank, Käsestand, Milchkannen, Brunnentrog und ein Stück Weidezaun
      const w = 10, d = 7, cx = -1.5, cz = -2.5, fz = cz + d / 2, wood = 0x7d5232;
      B.mt(MT.STONE).box(w + 0.2, 2.4, d + 0.2, cx, 0, cz, PAL.stone);
      B.mt(MT.LOG).box(w + 0.1, 2.2, d + 0.1, cx, 2.4, cz, wood);
      snowRoof(B, R, cx, 4.6, cz, w, d, 1.9, 1.2, true, wood);
      // Steine auf dem Dach (je Dachseite zwei Reihen)
      B.mt(MT.PLAIN);
      for (const sg of [-1, 1]) for (const f of [0.35, 0.75]) for (let k = 0; k < 4; k++) {
        const x = cx + sg * f * (w / 2), z = cz - d / 2 + 0.6 + k * (d - 1.2) / 3;
        B.sphere(0.26, x, 4.72 + 1.9 * (1 - f) + 0.12, z, k % 2 ? PAL.stoneD : PAL.stone, 0.6, 6);
      }
      // Vorderseite: Tür, Fenster mit roten Läden, Balkon im Giebel, Schild
      doorF(B, W, cx + 2.6, 0.2, fz, 1.1, 2.1, 0, 0x4a2f1c);
      for (const x of [cx - 2.8, cx - 0.4]) winF(B, W, lights, x, 0.95, fz, 1.0, 1.0, 0, { shutter: 0x9c2b25, flowers: true });
      for (const x of [cx - 1.8, cx + 1.8]) winF(B, W, lights, x, 2.85, fz + 0.06, 0.9, 1.0, 0, { frame: 0x5a3620, shutter: 0x9c2b25 });
      B.mt(MT.BOARD).box(3.2, 0.6, 0.1, cx, 4.0, fz + 0.12, 0x4a2f1c); B.mt(MT.PLAIN).box(2.7, 0.1, 0.04, cx, 4.25, fz + 0.18, 0xe8d6a8);
      // Seite: zweiflügelige Stalltür, kleine Stallfenster
      for (const z of [cz - 0.6, cz + 0.6]) { B.mt(MT.BOARD).box(0.1, 2.0, 1.15, cx - w / 2 - 0.08, 0, z, 0x5a3a22); }
      B.mt(MT.PLAIN).box(0.14, 0.12, 2.5, cx - w / 2 - 0.1, 2.0, cz, 0xf1ede4);
      for (const z of [cz - 2.5, cz + 2.4]) winF(B, W, null, cx - w / 2 - 0.1, 1.2, z, 0.6, 0.5, 3, { cross: false });
      for (const z of [cz - 1.8, cz + 1.8]) winF(B, W, lights, cx + w / 2 + 0.06, 2.9, z, 0.9, 0.95, 2, { frame: 0x5a3620, shutter: 0x9c2b25, light: false });
      // Kamin
      B.mt(MT.STONE).box(0.7, 2.0, 0.7, cx + 2.2, 5.6, cz - 1.5, PAL.stoneD); R.mt(MT.SNOW).box(0.9, 0.22, 0.9, cx + 2.2, 7.6, cz - 1.5, PAL.snow);
      lights.push([cx + 2.2, 8.0, cz - 1.5, 0]);
      // Terrasse mit drei Tischen, Hausbank an der Wand
      B.mt(MT.DECK).box(11.2, 0.2, 4.4, cx, 0, fz + 2.3, PAL.woodL); B.mt(MT.PLAIN);
      for (const x of [cx - 3.6, cx, cx + 3.6]) tableSet(B, x, fz + 2.6, 0, null, 0.2);
      bank(B, cx - 2.8, fz + 0.45, 0, 0.2); bank(B, cx - 0.4, fz + 0.45, 0, 0.2);
      for (const x of [cx - 3.2, cx - 2.4, cx - 0.8, cx]) spot(x, 0.2, fz + 0.45, Math.PI / 2, 0);
      // Käsestand mit Laiben, Tafel „Bergkäse“
      B.mt(MT.BOARD).box(2.4, 0.95, 0.9, 6.2, 0, 2.6, wood); B.mt(MT.DECK).box(2.6, 0.08, 1.0, 6.2, 0.95, 2.6, PAL.woodL); B.mt(MT.PLAIN);
      for (const [x, z, r] of [[5.5, 2.5, 0.34], [6.2, 2.75, 0.3], [6.9, 2.45, 0.34], [6.55, 2.6, 0.26]]) { B.cyl(r, r, 0.22, 12, x, 1.03, z, 0xe9b949); B.cyl(r * 0.96, r * 0.96, 0.23, 12, x, 1.03, z, 0xf6d673); }
      B.cyl(0.32, 0.32, 0.22, 12, 6.55, 1.25, 2.6, 0xe9b949);
      for (const x of [5.1, 7.3]) B.box(0.1, 1.4, 0.1, x, 1.0, 2.2, wood);
      B.mt(MT.BOARD).box(2.5, 0.12, 1.2, 6.2, 2.4, 2.5, 0x9c2b25, 0, 0.12); B.mt(MT.PLAIN);
      tafel(B, 6.2, 0, 4.4, 1.6, 1.0, 0, 0x4a2f1c);
      spotRing(6.2, 0, 2.6, 1.2, 2, 1.2, 0.7);
      // Milchkannen
      for (const [x, z] of [[4.4, 0.4], [4.9, 0.7], [4.5, 1.0]]) { B.cyl(0.2, 0.22, 0.55, 10, x, 0, z, 0xc5ccd3); B.cyl(0.1, 0.16, 0.14, 10, x, 0.55, z, 0xc5ccd3); B.cyl(0.11, 0.11, 0.05, 10, x, 0.69, z, 0x8a939e); }
      // Brunnentrog aus einem Stamm mit Röhre
      B.mt(MT.LOG).box(0.8, 0.6, 2.6, -8.1, 0, 5.2, 0x6b4229); B.mt(MT.PLAIN).box(0.6, 0.04, 2.4, -8.1, 0.5, 5.2, 0x5f8fb0);
      B.box(0.25, 1.2, 0.25, -8.1, 0, 3.75, 0x6b4229); B.cyl(0.04, 0.04, 0.5, 6, -8.1, 1.05, 4.0, PAL.metalD, Math.PI / 2);
      // Holzstoß an der Rückseite, Weidezaun hinten und rechts
      B.mt(MT.BOARD).box(4.0, 1.2, 0.6, cx - 1.5, 0, cz - d / 2 - 0.4, 0x7a4a2a); R.mt(MT.SNOW).box(4.2, 0.2, 0.7, cx - 1.5, 1.2, cz - d / 2 - 0.4, PAL.snow); R.mt(MT.PLAIN);
      B.mt(MT.BOARD);
      for (let x = -8.6; x <= 8.7; x += 2.15) B.box(0.14, 1.15, 0.14, x, 0, -6.8, 0x6b4229);
      for (let z = -6.8; z <= -0.8; z += 2) B.box(0.14, 1.15, 0.14, 8.7, 0, z, 0x6b4229);
      for (const y of [0.5, 0.95]) { B.box(17.4, 0.1, 0.07, 0, y, -6.8, PAL.wood); B.box(0.07, 0.1, 6.0, 8.7, y, -3.8, PAL.wood); }
      B.mt(MT.PLAIN);
      h = 7.8; break;
    }
    case 'restaurant': {
      const w = 19, d = 11, zc = -3.5, fz = zc + d / 2;
      B.mt(MT.STONE).box(w + 0.4, 3.3, d + 0.4, 0, 0, zc, PAL.stone);
      B.mt(MT.LOG).box(w + 0.1, 3.2, d + 0.1, 0, 3.3, zc, PAL.wood);
      snowRoof(B, R, 0, 6.5, zc, w, d, 2.9, 1.6, false, PAL.wood);
      // Panoramaverglasung im Erdgeschoss
      W.mt(MT.PLAIN).box(w - 2, 2.2, 0.08, 0, 0.7, fz + 0.22, PAL.win);
      for (let i = 0; i <= 8; i++) B.mt(MT.PLAIN).box(0.14, 2.3, 0.2, -(w - 2) / 2 + i * (w - 2) / 8, 0.65, fz + 0.25, 0x3b3b44);
      for (let i = 0; i < 6; i++) winF(B, W, lights, -7.5 + i * 3, 4.0, fz + 0.06, 1.3, 1.4, 0, { frame: 0x5a3620, flowers: true, light: i % 2 === 0 });
      for (const sd of [2, 3]) for (const z of [zc - 2.5, zc + 2.5]) { winF(B, W, lights, sd === 2 ? w / 2 + 0.2 : -w / 2 - 0.2, 1.1, z, 1.6, 1.4, sd, { light: false }); winF(B, W, null, sd === 2 ? w / 2 + 0.06 : -w / 2 - 0.06, 4.0, z, 1.3, 1.3, sd, { frame: 0x5a3620 }); }
      // Sonnenterrasse auf Stützen mit Geländer
      const tz0 = fz + 0.3, tz1 = 9.6;
      B.mt(MT.DECK).box(w + 2, 0.22, tz1 - tz0, 0, 0.75, (tz0 + tz1) / 2, PAL.woodL);
      for (let i = 0; i < 6; i++) for (const z of [tz0 + 1, tz1 - 0.6]) B.mt(MT.PLAIN).box(0.3, 0.75, 0.3, -w / 2 + i * w / 5, 0, z, PAL.woodD);
      B.mt(MT.BOARD).box(w + 2, 0.95, 0.06, 0, 0.97, tz1 - 0.03, PAL.wood); B.box(0.06, 0.95, tz1 - tz0, -w / 2 - 1, 0.97, (tz0 + tz1) / 2, PAL.wood); B.box(0.06, 0.95, tz1 - tz0 - 2, w / 2 + 1, 0.97, (tz0 + tz1) / 2 + 1, PAL.wood);
      B.mt(MT.PLAIN).box(w + 2.1, 0.08, 0.16, 0, 1.92, tz1 - 0.03, PAL.woodD);
      for (let k = 0; k < 3; k++) B.mt(MT.STONE).box(2, 0.25 * (k + 1), 0.5, w / 2 + 2, 0, tz0 + 0.3 + k * 0.5, PAL.stone);
      [[-6.5, PAL.red], [0, 0xf2f2f2], [6.5, PAL.red]].forEach(([x, c]) => tableSet(B, x, (tz0 + tz1) / 2 + 0.3, 0, c, 0.97));
      tableSet(B, -3.2, tz1 - 1.1, 0, null, 0.97); tableSet(B, 3.2, tz1 - 1.1, 0, null, 0.97);
      // Eingang auf der Terrasse, Karte, Laternen und Gauben
      doorF(B, W, 6.4, 0.97, fz + 0.24, 1.6, 2.4, 0, 0x3b3b44);
      B.mt(MT.PLAIN).box(2.4, 0.05, 0.9, 6.4, 0.97, fz + 0.75, 0x4a4a52);
      tafel(B, 4.6, 0.97, fz + 1.0, 1.5, 1.0, 0, 0x4a3a2a);
      for (const x of [-8, -3, 3, 8]) laterne(B, x, tz1 - 0.35, 2.2, 0.97);
      kuebel(B, R, 8.6, tz0 + 0.9, 0.36, 0.97); kuebel(B, R, -8.6, tz0 + 0.9, 0.36, 0.97);
      gaubeZ(B, R, W, 1, 0.9, 6.7, 2.2, 1.9, -6.2);
      gaubeZ(B, R, W, 1, 0.9, 6.7, 2.2, 1.9, 6.2);
      // Schild und Kamin
      B.mt(MT.BOARD).box(6, 0.8, 0.12, 0, 6.65, fz + 1.3, 0x5a3620); B.mt(MT.PLAIN).box(5.2, 0.12, 0.05, 0, 7.0, fz + 1.38, 0xe8d6a8);
      B.mt(MT.STONE).box(1.0, 3.2, 1.0, -5.5, 7.6, zc - 1.8, PAL.stoneD); R.mt(MT.SNOW).box(1.2, 0.25, 1.2, -5.5, 10.8, zc - 1.8, PAL.snow);
      lights.push([-5.5, 11.2, zc - 1.8, 0]);
      B.mt(MT.PLAIN); R.mt(MT.PLAIN);
      h = 10.5; break;
    }
    case 'kiosk': {
      B.mt(MT.BOARD).box(3.6, 2.6, 3.0, 0, 0, -0.3, PAL.wood);
      snowRoof(B, R, 0, 2.6, -0.3, 3.6, 3.0, 0.9, 0.5, false, PAL.wood);
      W.mt(MT.PLAIN).box(2.4, 1.0, 0.08, 0, 1.15, 1.22, PAL.win); lights.push([0, 1.7, 2.4, 5]);
      B.mt(MT.DECK).box(2.8, 0.1, 0.5, 0, 1.05, 1.45, PAL.woodL);
      for (let i = 0; i < 6; i++) B.mt(MT.PLAIN).box(0.62, 0.06, 1.1, -1.55 + i * 0.62, 2.35, 1.65, i % 2 ? 0xffffff : PAL.red, 0, 0.42);
      for (const x of [-1.2, 1.2]) { B.cyl(0.05, 0.05, 1.05, 6, x, 0, 2.9, PAL.metalD); B.cyl(0.35, 0.35, 0.05, 12, x, 1.05, 2.9, PAL.woodL); spotRing(x, 0, 2.9, 0.75, 2, x < 0 ? 1.9 : 0.3, 1.6); }
      spot(0, 0, 2.15, -Math.PI / 2, 1);
      B.mt(MT.BOARD).box(1.6, 0.4, 0.08, 0, 2.15, 1.25, 0x5a3620);
      // Sitzbank, Mülleimer, Laterne und Karte
      bank(B, 2.9, 0.9, -0.5); laterne(B, -2.4, 1.9, 2.6);
      B.mt(MT.PLAIN).cyl(0.22, 0.2, 0.85, 8, 2.4, 0, 2.5, 0x3b4a3a); B.box(0.5, 0.08, 0.5, 2.4, 0.85, 2.5, 0x2b2b33);
      tafel(B, -2.0, 0, 1.9, 1.1, 0.85, 0.3);
      B.mt(MT.PLAIN); R.mt(MT.PLAIN);
      h = 4; break;
    }
    case 'gaudialm': {
      // Große Après-Ski-Alm an der Talstation (Vorbild: die großen Tiroler Party-Almen): weißes Sockelgeschoss, dunkles
      // Holz-Obergeschoss, großes Satteldach mit Quergiebel und Leuchtschild, umlaufende Balkone mit Blumenkästen.
      // Davor eine große Terrasse mit Außenbar, Bühne mit Lichttraverse, Stehtischen, Heizstrahlern und Schirmen.
      // Stufe 2: Partyzelt rechts auf der Terrasse. Grundfläche 34 × 26 (Front +z).
      const L = Math.min(2, level), log = 0x6e4426, zc = -6, fz = 1.0, wf = 3.5, yd = 0.4;
      // Haupthaus x −12…12, z −13…1
      B.mt(MT.STONE).box(24.4, 1.1, 14.4, 0, 0, zc, PAL.stone);
      B.mt(MT.PLASTER).box(24, 3.4, 14, 0, 1.1, zc, 0xf3ede2);
      B.mt(MT.LOG).box(24.24, 3.2, 14.24, 0, 4.5, zc, log);
      snowRoof(B, R, 0, 7.7, zc, 24, 14, 4.6, 1.6, false, log);
      // Quergiebel in der Mitte, nach vorn vorgezogen (z bis 3,5)
      B.mt(MT.STONE).box(10.4, 1.1, 2.9, 0, 0, 2.2, PAL.stone);
      B.mt(MT.PLASTER).box(10, 3.4, 2.5, 0, 1.1, 2.25, 0xf3ede2);
      B.mt(MT.LOG).box(10.24, 3.2, 2.74, 0, 4.5, 2.25, log);
      snowRoof(B, R, 0, 7.7, -1.2, 10, 9.4, 3.9, 1.2, true, log);
      // Leuchtschild im Giebel
      B.mt(MT.BOARD).box(6.4, 1.3, 0.2, 0, 8.3, wf + 0.12, 0x7a1f24); B.mt(MT.PLAIN);
      W.box(5.8, 0.62, 0.08, 0, 8.6, wf + 0.26, 0xffd84a);
      for (let k = 0; k < 9; k++) W.sphere(0.12, -3 + k * 0.75, 9.85, wf + 0.3, [0xffd84a, 0xff7aa8, 0x7ad0ff][k % 3], 1, 5);
      lights.push([0, 8.9, wf + 1.2, 12]);
      // Fenster: unten mit Läden, oben mit Blumenkästen; Eingang mit Doppeltür im Quergiebel
      for (const x of [-10, -7.2, 7.2, 10]) { winF(B, W, lights, x, 1.9, fz, 1.3, 1.4, 0, { shutter: 0x2f5d3a, glow: 6 }); winF(B, W, lights, x, 5.2, fz, 1.2, 1.3, 0, { flowers: true, glow: 5 }); }
      for (const x of [-3.2, 3.2]) { winF(B, W, lights, x, 1.9, wf, 1.3, 1.4, 0, { shutter: 0x2f5d3a, glow: 6 }); winF(B, W, lights, x, 5.2, wf, 1.2, 1.3, 0, { flowers: true }); }
      winF(B, W, lights, 0, 5.2, wf, 1.2, 1.3, 0, { flowers: true });
      doorF(B, W, -0.6, 1.1, wf, 1.1, 2.4, 0); doorF(B, W, 0.6, 1.1, wf, 1.1, 2.4, 0);
      for (const z of [-10.5, -6, -1.5]) for (const sx of [2, 3]) { const x = sx === 2 ? 12 : -12; winF(B, W, lights, x, 1.9, z, 1.3, 1.4, sx, { shutter: 0x2f5d3a }); winF(B, W, lights, x, 5.2, z, 1.2, 1.3, sx, { flowers: true }); }
      // Balkone: Haupthaus links/rechts, Quergiebel, Seiten
      balconyF(B, -8.6, 4.5, fz, 6.8, 1.4, 0); balconyF(B, 8.6, 4.5, fz, 6.8, 1.4, 0); balconyF(B, 0, 4.5, wf, 10, 1.4, 0);
      balconyF(B, 12, 4.5, zc, 12, 1.2, 2); balconyF(B, -12, 4.5, zc, 12, 1.2, 3);
      // Kamin
      B.mt(MT.STONE).box(1.2, 3.0, 1.2, 6.5, 10.6, -9, PAL.stone); R.mt(MT.SNOW).box(1.4, 0.2, 1.4, 6.5, 13.6, -9, PAL.snow); R.mt(MT.PLAIN); B.mt(MT.PLAIN);
      // Terrasse z 1…12,8 mit Geländer und Eingang vorn in der Mitte
      B.mt(MT.BOARD).box(33.4, 0.18, 12.2, 0, 0, 6.9, PAL.woodD); B.mt(MT.DECK).box(33, yd, 11.8, 0, 0, 6.9, PAL.woodL);
      B.mt(MT.BOARD);
      for (const sg of [-1, 1]) { B.box(13.6, 1.0, 0.1, sg * 9.7, yd, 12.75, PAL.wood); B.box(0.1, 1.0, 11.8, sg * 16.45, yd, 6.9, PAL.wood); }
      B.mt(MT.PLAIN);
      for (let k = 0; k <= 12; k++) { const x = -16.4 + k * 2.73; if (Math.abs(x) > 3) B.box(0.16, 1.15, 0.16, x, yd, 12.75, PAL.woodD); }
      for (const sg of [-1, 1]) { B.box(0.35, 2.6, 0.35, sg * 2.9, yd, 12.75, PAL.woodD); }
      B.mt(MT.BOARD).box(6.2, 0.8, 0.2, 0, yd + 2.6, 12.75, 0x7a1f24); B.mt(MT.PLAIN); W.box(5.4, 0.36, 0.06, 0, yd + 2.82, 12.88, 0xffd84a);
      // Außenbar mit Dach
      const bx = 7, bz = 7.6;
      B.mt(MT.BOARD).box(7, 1.1, 1.6, bx, yd, bz, 0x5a3620); B.mt(MT.DECK).box(7.5, 0.1, 2.0, bx, yd + 1.1, bz, PAL.woodL); B.mt(MT.PLAIN);
      B.box(6.6, 1.6, 0.5, bx, yd, bz - 2.1, 0x4a3a2a);
      for (let k = 0; k < 10; k++) B.cyl(0.05, 0.07, 0.3, 5, bx - 3 + k * 0.66, yd + 1.6, bz - 2.0, [0x2f7d4a, 0xb8742a, 0xe8e8e8, 0x7a1f24][k % 4]);
      for (const [x, z] of [[bx - 3.6, bz - 2.6], [bx + 3.6, bz - 2.6], [bx - 3.6, bz + 1.4], [bx + 3.6, bz + 1.4]]) B.box(0.22, 3.2, 0.22, x, yd, z, PAL.woodD);
      snowRoof(B, R, bx, yd + 3.2, bz - 0.6, 7.6, 4.4, 1.1, 0.4, false, PAL.wood);
      for (let k = 0; k < 7; k++) { const x = bx - 3 + k; B.cyl(0.05, 0.05, 0.9, 5, x, yd, bz + 1.4, PAL.metalD); B.cyl(0.24, 0.24, 0.1, 8, x, yd + 0.9, bz + 1.4, 0x7a1f24); if (k < 6) spot(x + 0.5, yd, bz + 1.75, -Math.PI / 2, 1); }
      for (let k = 0; k < 14; k++) W.sphere(0.11, bx - 3.4 + k * 0.52, yd + 3.0, bz + 1.6, [0xffd84a, 0xff7aa8, 0x7ad0ff][k % 3], 1, 5);
      lights.push([bx, yd + 2.4, bz + 1.6, 10]);
      // Bühne mit Lichttraverse, Boxen und Rückwand
      const sx = -10.6, sz = 7.6;
      B.mt(MT.BOARD).box(8.4, 0.9, 5, sx, yd, sz, 0x3a2a1e); B.mt(MT.PLAIN);
      B.box(8.4, 3.0, 0.2, sx, yd + 0.9, sz - 2.4, 0x4a4656);
      W.box(6.4, 0.9, 0.06, sx, yd + 2.7, sz - 2.27, 0xff7aa8); W.box(6.0, 0.12, 0.06, sx, yd + 2.4, sz - 2.25, 0xffd84a);
      for (const [x, z] of [[sx - 4, sz - 2.4], [sx + 4, sz - 2.4], [sx - 4, sz + 2.3], [sx + 4, sz + 2.3]]) B.box(0.25, 5.2, 0.25, x, yd, z, PAL.metal);
      for (const z of [sz - 2.4, sz + 2.3]) B.box(8.3, 0.28, 0.28, sx, yd + 5.2, z, PAL.metal);
      for (const x of [sx - 4, sx + 4]) B.box(0.28, 0.28, 4.7, x, yd + 5.2, sz, PAL.metal);
      for (const x of [sx - 3.6, sx + 3.6]) { B.box(0.9, 1.7, 0.8, x, yd + 0.9, sz + 1.7, PAL.dark); B.cyl(0.25, 0.25, 0.06, 8, x, yd + 2.0, sz + 2.12, 0x555560, Math.PI / 2); }
      for (let k = 0; k < 6; k++) W.sphere(0.2, sx - 3.2 + k * 1.3, yd + 4.95, sz + 2.3, [0xff4a6a, 0x4ab0ff, 0xffd84a][k % 3], 1, 6);
      B.box(0.6, 1.0, 0.4, sx, yd + 0.9, sz + 0.4, 0x2b2b33); // Mischpult
      lights.push([sx, yd + 4.6, sz + 2.6, 14]);
      // Stehtische aus Fässern, Heizstrahler, Skiständer
      for (const [x, z] of [[-4.5, 6.2], [-2, 9.5], [-5.2, 10.6], [1.8, 6.5], [2.4, 10.8], [-1.0, 12.0]]) {
        B.mt(MT.BOARD).cyl(0.42, 0.42, 1.0, 8, x, yd, z, PAL.woodD); B.mt(MT.PLAIN); for (const y of [0.25, 0.75]) B.cyl(0.44, 0.44, 0.05, 8, x, yd + y, z, PAL.metalD);
        B.mt(MT.DECK).cyl(0.64, 0.64, 0.07, 10, x, yd + 1.0, z, PAL.woodL); B.mt(MT.PLAIN); B.cyl(0.07, 0.07, 0.18, 5, x + 0.2, yd + 1.07, z, 0xf2c230);
        spotRing(x, yd, z, 1.0, 4, x * 0.7 + z);
      }
      // Publikum vor der Bühne (Blick zur Bühne)
      for (const [x, z] of [[-9.6, 11.2], [-11.8, 11.5], [-8.0, 12.0], [-13.2, 12.1], [-10.6, 12.3]]) spot(x, yd, z, Math.atan2(sz - z, sx - x), 1);
      for (const [x, z] of [[-6, 4], [4.5, 4.2], [-15.6, 12], [15.6, 12]]) { B.cyl(0.07, 0.09, 2.2, 6, x, yd, z, PAL.metal); B.cone(0.45, 0.35, 8, x, yd + 2.2, z, PAL.metalD); lights.push([x, yd + 2.1, z, 5]); }
      for (const [x, z] of [[-15.5, 2.5], [15.5, 2.5]]) laterne(B, x, z, 2.6, yd);
      B.box(0.1, 1.1, 0.1, 4.2, 0, 13.6, PAL.woodD); B.box(0.1, 1.1, 0.1, 6.6, 0, 13.6, PAL.woodD); B.box(2.6, 0.08, 0.08, 5.4, 1.1, 13.6, PAL.woodD);
      [PAL.red, 0x2f74e0, PAL.yellow, 0x2f9d6a, 0xf4f4f4].forEach((c, k) => B.box(0.1, 1.75, 0.03, 4.4 + k * 0.45, 0, 13.5, c, 0, 0.12));
      tafel(B, -4.3, 0, 13.7, 1.0, 1.2, 0);
      if (L >= 2) {
        // Partyzelt rechts auf der Terrasse: weiße Plane mit Fenstern, rot-weißes Dach, Lichterkette
        const tx = 13.2, tz = 6.6;
        B.mt(MT.PLAIN).box(5.8, 2.7, 9.6, tx, yd, tz, 0xf4f4f2);
        for (let k = 0; k < 4; k++) W.box(0.08, 0.9, 1.3, tx - 2.95, yd + 1.2, tz - 3.3 + k * 2.2, 0xfff1c8);
        B.prism(9.7, 5.9, 1.8, tx, yd + 2.7, tz, PAL.red, Math.PI / 2);
        R.mt(MT.SNOW).roof(9.7, 5.8, 1.8, tx, yd + 2.75, tz, PAL.snow, Math.PI / 2, 0.25, 0.2); R.mt(MT.PLAIN);
        for (let k = 0; k < 12; k++) W.sphere(0.1, tx - 2.95, yd + 2.55, tz - 4.6 + k * 0.84, [0xffd84a, 0xff7aa8][k % 2], 1, 5);
        lights.push([tx - 3.2, yd + 1.6, tz, 10]);
      } else {
        for (const [x, z] of [[13.4, 4.5], [13.4, 9.6]]) tableSet(B, x, z, Math.PI / 2, PAL.red, yd);
      }
      h = 14; break;
    }
    case 'schirmbar': {
      // Stufe 1 Schirmbar: runde Theke unter dem großen Schirm. Stufe 2 Après-Ski-Alm: größer, Doppelschirm, Windschutz aus Glas,
      // DJ-Pult, Feuerschalen. Stufe 3 Partystadl: Rundbau mit Pfostenkranz, Stufendach mit Lichtband, Portal und Lichtanlage.
      const L = Math.min(3, level), rD = [0, 7.0, 7.9, 8.6][L], rU = [0, 6.4, 7.5, 4.3][L], yU = [0, 6.3, 7.0, 9.9][L], TAU = Math.PI * 2;
      const ring = (n, r, fn, a0 = 0) => { for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU; fn(Math.cos(a) * r, Math.sin(a) * r, a, k); } };
      B.mt(MT.BOARD).cyl(rD + 0.25, rD + 0.25, 0.16, 24, 0, 0, 0, PAL.woodD); B.mt(MT.DECK).cyl(rD, rD, 0.3, 24, 0, 0, 0, PAL.woodL);
      // Theke: Ring mit Platte und Fußleiste, innen Rückbuffet mit Flaschenregal um den Mast, Zapfhähne
      B.mt(MT.BOARD).cyl(3.3, 3.3, 1.15, 16, 0, 0.3, 0, PAL.woodD); B.mt(MT.DECK).cyl(3.7, 3.7, 0.12, 16, 0, 1.45, 0, PAL.woodL);
      B.mt(MT.PLAIN).cyl(3.42, 3.42, 0.08, 16, 0, 0.55, 0, PAL.metal);
      B.mt(MT.BOARD).cyl(1.1, 1.1, 2.3, 10, 0, 0.3, 0, 0x5a3620); B.mt(MT.DECK).cyl(1.32, 1.32, 0.07, 10, 0, 1.5, 0, PAL.woodL); B.cyl(1.32, 1.32, 0.07, 10, 0, 2.1, 0, PAL.woodL); B.mt(MT.PLAIN);
      ring(10, 1.2, (x, z, a, k) => { B.cyl(0.04, 0.07, 0.34, 5, x, 1.57, z, [0x2f7d4a, 0xb8742a, 0xe8e8e8, 0x7a1f24][k % 4]); if (k % 2) B.cyl(0.04, 0.07, 0.3, 5, x, 2.17, z, [0xb8742a, 0x2f7d4a, 0xe8e8e8][k % 3]); });
      ring(3, 3.2, (x, z) => { B.box(0.1, 0.42, 0.1, x, 1.57, z, PAL.metal); B.box(0.2, 0.07, 0.2, x, 1.99, z, 0xf2c230); }, 0.5);
      ring(L * 3 + 3, 3.3, (x, z, a, k) => B.cyl(0.07, 0.06, 0.16, 6, x, 1.57, z, k % 2 ? 0xf2c230 : 0xf4f0e0), 0.2);
      // Barhocker
      ring(6 + L * 2, 4.4, (x, z) => { B.cyl(0.05, 0.05, 0.95, 5, x, 0.3, z, PAL.metalD); B.cyl(0.26, 0.2, 0.05, 6, x, 0.3, z, PAL.metalD); B.mt(MT.BOARD).cyl(0.3, 0.3, 0.12, 8, x, 1.25, z, 0x7a1f24); B.mt(MT.PLAIN); }, 0.3);
      // Stehtische aus Fässern mit Krügen
      ring(L * 2 + 1, rD - 1.35, (x, z, a, k) => {
        B.mt(MT.BOARD).cyl(0.4, 0.4, 0.95, 8, x, 0.3, z, PAL.woodD); B.mt(MT.PLAIN); for (const y of [0.5, 1.0]) B.cyl(0.42, 0.42, 0.05, 8, x, y, z, PAL.metalD);
        B.mt(MT.DECK).cyl(0.62, 0.62, 0.07, 10, x, 1.25, z, PAL.woodL); B.mt(MT.PLAIN);
        B.cyl(0.07, 0.07, 0.18, 5, x + 0.2, 1.32, z + 0.1, 0xf2c230); if (k % 2) B.cyl(0.07, 0.07, 0.18, 5, x - 0.22, 1.32, z - 0.05, 0xf2c230);
        spotRing(x, 0.3, z, 0.95, 3, a + 1.9, 2.5);
      }, 0.9);
      // Gäste an der Theke: zwischen den Barhockern
      spotRing(0, 0.3, 0, 4.35, 6 + L * 2, 0.3 + Math.PI / (6 + L * 2));
      ring(6, rD - 0.35, (x, z) => laterne(B, x, z, 2.4, 0.3), 0.26); ring(4, rD - 0.6, (x, z) => kuebel(B, R, x, z, 0.34, 0.3), 2.0);
      // Skiständer und Tafel neben dem Eingang
      B.box(0.1, 1.1, 0.1, 4.2, 0.3, 5.0, PAL.woodD); B.box(0.1, 1.1, 0.1, 5.8, 0.3, 3.4, PAL.woodD); B.box(2.3, 0.08, 0.08, 5.0, 1.3, 4.2, PAL.woodD, Math.PI / 4);
      [PAL.red, 0x2f74e0, PAL.yellow, 0x2f9d6a].forEach((c, k) => B.box(0.1, 1.75, 0.03, 4.45 + k * 0.36, 0.3, 4.9 - k * 0.36, c, Math.PI / 4, 0, 0.1));
      tafel(B, -4.9, 0.3, 4.9, 0.9, 1.1, -0.7);
      // Mast
      B.cyl(0.2, 0.26, yU + 2.3, 8, 0, 0, 0, PAL.dark);
      const schirm = (r, y, hh, n, ca, cb) => {
        for (let k = 0; k < n; k++) {
          const a0 = k / n * TAU, c = k % 2 ? ca : cb;
          B.add(new THREE.ConeGeometry(r, hh, 1, 1, true, a0, TAU / n), c, B.mat(0, y + hh / 2, 0));
          B.add(new THREE.CylinderGeometry(r, r, 0.42, 1, 1, true, a0, TAU / n), k % 2 ? cb : ca, B.mat(0, y - 0.2, 0));
        }
      };
      if (L < 3) {
        schirm(rU, yU, 2.0, 12, 0xfff4e6, PAL.red);
        ring(12, rU * 0.5, (x, z, a) => B.box(rU, 0.06, 0.06, x, yU + 0.9, z, PAL.metalD, -a, 0, -Math.atan2(2.0, rU)), 0);
        if (L === 2) schirm(2.7, yU + 2.35, 1.1, 12, PAL.red, 0xfff4e6);
        B.sphere(0.24, 0, yU + (L === 2 ? 3.6 : 2.4), 0, 0xe8c66a, 1, 6);
        ring(L === 2 ? 20 : 16, rU - 0.15, (x, z, a, k) => W.sphere(0.17, x, yU - 0.55, z, [0xffd84a, 0xff7aa8, 0x7ad0ff][k % 3], 1, 5));
        ring(4, 2.4, (x, z, a) => { B.box(0.5, 0.1, 0.24, x, yU - 0.05, z, PAL.metalD, -a + Math.PI / 2); W.box(0.44, 0.05, 0.18, x, yU - 0.1, z, 0xff9a4a, -a + Math.PI / 2); }, 0.4);
      }
      // Lautsprecher
      for (const sx of [-1, 1]) { B.box(0.9, 1.5, 0.8, sx * 4.2, 0.3, -5.0, PAL.dark, sx * 0.5); B.cyl(0.28, 0.28, 0.06, 8, sx * 3.98, 0.95, -4.62, 0x4a4a55, Math.PI / 2, 0, sx * 0.5); }
      lights.push([0, 5, 0, 18]);
      // Wand zwischen Pfosten: Brettersockel, Glas darüber; Lücke am Eingang (+z)
      const wand = (r, n, y0, hb, hg, hp) => ring(n, r, (x, z, a, k) => {
        B.mt(MT.BOARD).box(hp > 4 ? 0.34 : 0.16, hp, hp > 4 ? 0.34 : 0.16, x, y0, z, PAL.woodD, -a);
        const a1 = a + TAU / n, am = a + Math.PI / n, len = 2 * r * Math.sin(Math.PI / n) - 0.2;
        if (Math.abs(Math.atan2(Math.sin(am - Math.PI / 2), Math.cos(am - Math.PI / 2))) < TAU / n * 1.2) return;
        const mx = (x + Math.cos(a1) * r) / 2, mz = (z + Math.sin(a1) * r) / 2;
        B.box(len, hb, 0.1, mx, y0, mz, PAL.wood, -am + Math.PI / 2); B.box(len, 0.07, 0.14, mx, y0 + hb + hg, mz, PAL.woodD, -am + Math.PI / 2);
        W.box(len, hg, 0.05, mx, y0 + hb, mz, 0xbfd9ee, -am + Math.PI / 2);
      }, Math.PI / 2 - Math.PI / n);
      if (L >= 2) {
        if (L === 2) wand(rD - 0.3, 14, 0.3, 0.8, 1.2, 2.1);
        // DJ-Pult mit Plattentellern, Boxenturm, Feuerschalen und Fahnen am Eingang
        B.mt(MT.PLAIN).box(3, 1.1, 1.1, 0, 0.3, -5.7, PAL.dark); B.box(3.2, 0.1, 1.3, 0, 1.4, -5.7, 0x9b59d0);
        for (const sx of [-1, 1]) { B.cyl(0.36, 0.36, 0.05, 10, sx * 0.9, 1.5, -5.7, 0x1c1c20); B.cyl(0.1, 0.1, 0.06, 6, sx * 0.9, 1.5, -5.7, PAL.red); }
        B.box(0.6, 0.4, 0.04, 0, 1.5, -5.9, 0x3b4a5a, 0, -0.3); W.box(0.52, 0.32, 0.02, 0, 1.54, -5.86, 0x7ad0ff, 0, -0.3);
        for (const sx of [-1, 1]) {
          const fx = sx * 2.6, fz = rD - 0.9;
          B.cyl(0.08, 0.14, 0.7, 5, fx, 0.3, fz, PAL.dark); B.cyl(0.5, 0.28, 0.3, 8, fx, 1.0, fz, 0x3a3a42); W.cone(0.3, 0.7, 5, fx, 1.25, fz, 0xff8a2a); lights.push([fx, 1.8, fz, 9]);
          B.cyl(0.05, 0.05, 5.2 + L, 5, sx * 3.4, 0.3, rD - 0.4, PAL.metal); B.box(1.5, 0.95, 0.04, sx * 3.4 + 0.78, 4.3 + L, rD - 0.4, sx > 0 ? PAL.red : 0xe8c66a);
        }
      }
      if (L >= 3) {
        // Partystadl: Pfostenkranz mit Wand und Fensterband, Ringbalken, Stufendach mit leuchtendem Lichtband, Schirmkrone
        wand(8.2, 14, 0.3, 1.0, 1.7, 5.7);
        ring(14, 8.2 * Math.cos(Math.PI / 14), (x, z, a) => { B.mt(MT.BOARD).box(2 * 8.2 * Math.sin(Math.PI / 14) + 0.2, 0.36, 0.3, x, 5.7, z, PAL.woodD, -a + Math.PI / 2); }, Math.PI / 2);
        R.mt(MT.ROOF).add(new THREE.CylinderGeometry(3.6, 9.1, 2.7, 14, 1, true), PAL.snow, R.mat(0, 6.0 + 1.35, 0)); R.mt(MT.PLAIN);
        B.mt(MT.BOARD).cyl(9.0, 9.0, 0.2, 14, 0, 5.92, 0, PAL.woodD); B.mt(MT.PLAIN);
        W.add(new THREE.CylinderGeometry(3.5, 3.5, 1.15, 14, 1, true), 0xffe2a0, W.mat(0, 8.7 + 0.58, 0));
        ring(7, 3.52, (x, z, a) => B.box(0.16, 1.2, 0.16, x, 8.7, z, PAL.woodD, -a));
        B.mt(MT.BOARD).cyl(4.4, 4.4, 0.16, 14, 0, 9.82, 0, PAL.woodD); B.mt(MT.PLAIN);
        schirm(rU, yU + 0.2, 2.3, 14, 0xfff4e6, PAL.red);
        B.sphere(0.34, 0, yU + 2.9, 0, 0xe8c66a, 1, 8); B.cyl(0.04, 0.04, 1.6, 4, 0, yU + 3.1, 0, PAL.metal); B.box(1.2, 0.7, 0.04, 0.62, yU + 3.9, 0, PAL.red);
        ring(14, 9.0, (x, z, a, k) => W.sphere(0.2, x, 5.75, z, [0xffd84a, 0xff7aa8, 0x7ad0ff][k % 3], 1, 5), 0.1);
        // Portal mit Giebeldach und Leuchtschild, roter Teppich
        for (const sx of [-1, 1]) B.mt(MT.BOARD).box(0.42, 4.4, 0.42, sx * 2.3, 0.3, 8.9, PAL.woodD);
        B.box(5.2, 0.4, 0.4, 0, 4.5, 8.9, PAL.woodD); R.mt(MT.ROOF).roof(5.6, 2.2, 1.3, 0, 4.9, 8.6, PAL.snow, 0, 0.3, 0.25); R.mt(MT.PLAIN); B.prism(5.4, 2.0, 1.25, 0, 4.9, 8.6, PAL.wood);
        B.mt(MT.PLAIN).box(3.8, 0.95, 0.14, 0, 3.45, 9.0, 0x7a1f24); W.box(3.2, 0.36, 0.05, 0, 3.75, 9.1, 0xffd84a);
        B.box(3.4, 0.05, 3.6, 0, 0.3, 7.4, 0xb81c1c);
        // Lichtanlage: Discokugel und bunte Strahler am Ringbalken
        B.cyl(0.02, 0.02, 1.4, 4, 2.2, 4.3, 0.4, PAL.metalD); W.sphere(0.5, 2.2, 4.0, 0.4, 0xe6eeff, 1, 8);
        ring(7, 7.6, (x, z, a, k) => { B.box(0.3, 0.3, 0.4, x, 5.3, z, PAL.dark, -a + Math.PI / 2); W.box(0.22, 0.22, 0.06, x - Math.cos(a) * 0.22, 5.34, z - Math.sin(a) * 0.22, [0xff5a8a, 0x5ab0ff, 0xffd84a, 0x8aff8a][k % 4], -a + Math.PI / 2); }, 0.3);
        lights.push([0, 4.6, 0, 22], [0, 3.2, 9.6, 10]);
      }
      h = [0, 9.5, 11.5, 14.5][L]; break;
    }
    case 'parkplatz': {
      // Asphalt mit Randsteinen, Stellplatzlinien, Fahrgasse mit Pfeilen, Einfahrt mit Schranke und Kassenhäuschen
      B.mt(MT.ASPHALT).box(40, 0.25, 30, 0, 0, 0, PAL.asphalt);
      B.mt(MT.STONE); for (const s of [-1, 1]) { B.box(40.4, 0.36, 0.3, 0, 0, s * 15.05, 0xa8a6a2); B.box(0.3, 0.36, 22, -20.05, 0, s * 4 - (s > 0 ? 0 : 0), 0xa8a6a2); }
      B.box(0.3, 0.36, 30, -20.05, 0, 0, 0xa8a6a2); for (const s of [-1, 1]) B.box(0.3, 0.36, 11, 20.05, 0, s * 9.5, 0xa8a6a2);
      B.mt(MT.PLAIN);
      for (let i = 0; i <= 9; i++) for (const z of [-10, 10]) B.box(0.16, 0.03, 6, -18 + i * 4, 0.25, z, 0xf4f4f4);
      for (const z of [-7, 7]) B.box(36.2, 0.03, 0.16, 0, 0.25, z, 0xf4f4f4);
      for (const [x, d] of [[-9, 1], [3, 1], [13, 1]]) { B.box(2.4, 0.03, 0.22, x, 0.25, 0, 0xf4f4f4); B.ext([[0, 0.7], [0, -0.7], [1.1 * d, 0]], 0.03, 0xf4f4f4, 'z', x + 1.2 * d, 0.27, 0, 0); }
      B.box(3.7, 0.03, 5.6, 16, 0.252, 10, 0x2f74e0); B.box(1.1, 0.03, 1.1, 16, 0.262, 10, 0xf4f4f4);
      // Einfahrt (+x): Schranke, Kassenhäuschen, Parkscheinautomat
      B.box(0.36, 1.1, 0.36, 19.4, 0.25, 3.6, 0xf2c230); B.box(0.12, 0.12, 6.6, 19.4, 1.2, 0.3, 0xf4f4f4); for (let k = 0; k < 3; k++) B.box(0.13, 0.13, 0.9, 19.4, 1.2, 2.4 - k * 2.2, PAL.red);
      B.box(2.2, 2.3, 2.2, 18.6, 0.25, -5.6, 0xe8e4da); R.mt(MT.ROOF).box(2.8, 0.18, 2.8, 18.6, 2.55, -5.6, PAL.snow); R.mt(MT.PLAIN);
      W.box(1.5, 0.9, 0.08, 18.6, 1.3, -4.47, PAL.win); W.box(0.08, 0.9, 1.5, 17.47, 1.3, -5.6, PAL.win); B.box(0.8, 1.9, 0.06, 18.6, 0.25, -6.72, 0x4a5a6a);
      B.box(0.7, 1.7, 0.5, 19.2, 0.25, 5.6, 0x3b4a5a); B.box(0.5, 0.4, 0.04, 19.2, 1.3, 5.87, 0xf2f2f2); B.box(0.9, 0.08, 0.7, 19.2, 1.95, 5.6, 0x2b2b33);
      // „P“-Schild, Mülleimer, Fahrradbügel, Schneestangen, Schneehaufen vom Räumen
      B.cyl(0.06, 0.06, 3.0, 5, 19.5, 0.25, 8.2, PAL.metalD); B.box(1.2, 1.2, 0.08, 19.5, 2.4, 8.2, 0x2f74e0);
      for (const [dx, dy, w2, h2] of [[-0.22, 0.2, 0.16, 0.8], [0.02, 0.84, 0.5, 0.16], [0.02, 0.52, 0.5, 0.16], [0.24, 0.6, 0.16, 0.36]]) B.box(w2, h2, 0.03, 19.5 + dx, 2.4 + dy, 8.25, 0xffffff);
      B.cyl(0.24, 0.2, 0.9, 6, 17.2, 0.25, -7.6, 0x2f4a3a); B.box(0.55, 0.06, 0.55, 17.2, 1.15, -7.6, 0x2b2b33);
      for (let k = 0; k < 4; k++) { B.box(0.05, 0.8, 0.05, -19.2, 0.25, -1.5 + k, PAL.metal); B.box(0.05, 0.05, 0.7, -19.2, 1.05, -1.5 + k, PAL.metal); B.box(0.05, 0.8, 0.05, -19.2, 0.25, -0.85 + k, PAL.metal); }
      for (let k = 0; k < 8; k++) { B.box(0.07, 1.8, 0.07, -19.6 + k * 5.6, 0.25, 14.6, 0xf2c230); B.box(0.09, 0.22, 0.09, -19.6 + k * 5.6, 1.9, 14.6, PAL.red); }
      R.mt(MT.SNOW).sphere(2.2, -17.6, 0.2, -13.2, PAL.snow, 0.55, 6); R.sphere(1.5, -14.6, 0.2, -13.9, PAL.snow, 0.5, 6); R.sphere(1.7, 17.6, 0.2, 13.4, PAL.snow, 0.5, 6); R.mt(MT.PLAIN);
      const cars = [PAL.red, 0x2f74e0, PAL.yellow, 0xe8e8e8, PAL.dark, 0x2f9d6a, 0x9b59d0, 0xe8e8e8, 0xf07c28, 0x18a0b8, 0x7a7a7a, PAL.red];
      cars.forEach((c, i) => {
        const x = -16 + (i % 6) * 4 + (i >= 6 ? 4 : 0), z = i < 6 ? -10 : 10;
        if ((i * 7) % 5 === 3 || (x === 16 && z === 10)) return;
        parkAuto(B, R, x, 0.25, z + (i % 3) * 0.25 - 0.2, c, (i * 5) % 3 === 0 ? Math.PI : 0, i % 4 === 1);
      });
      h = 3; break;
    }
    case 'hotel': case 'resort': {
      // Resorthotel: gleicher Baustil, aber doppelt so lang, ein Geschoss mehr und mit hohem Mittelbau
      const big = type === 'resort', w = big ? 54 : 26, d = 14, fz = d / 2, fl = Math.min(3, level) + (big ? 1 : 0);
      B.mt(MT.STONE).box(w + 0.4, 3.0, d + 0.4, 0, 0, 0, PAL.stone);
      B.mt(MT.PLASTER).box(w, 3.1 * fl, d, 0, 3.0, 0, 0xf3ede2);
      const top = 3.0 + 3.1 * fl;
      B.mt(MT.LOG).box(w + 0.1, 3.0, d + 0.1, 0, top, 0, PAL.wood);
      snowRoof(B, R, 0, top + 3.0, 0, w, d, 4.0, 1.6, false, PAL.wood);
      // Erdgeschoss: Eingang mit Vordach, große Fenster
      doorF(B, W, 0, 0.3, fz + 0.2, 2.2, 2.4, 0, 0x4a2c18);
      B.mt(MT.PLAIN); for (const x of [-1.8, 1.8]) B.box(0.22, 3.0, 0.22, x, 0, fz + 2.6, PAL.woodD);
      R.mt(MT.ROOF).box(4.6, 0.3, 3.0, 0, 3.0, fz + 1.5, PAL.snow); B.mt(MT.BOARD).box(4.4, 0.25, 2.9, 0, 2.75, fz + 1.5, PAL.woodD);
      B.mt(MT.PLAIN).box(6.5, 0.9, 0.12, 0, 3.4, fz + 3.0, 0x7a1f24); B.box(5.8, 0.14, 0.05, 0, 3.75, fz + 3.07, 0xe8c66a);
      // Freitreppe, Fußmatte, Laternen am Eingang, Gauben und Lüftung auf dem Dach
      for (let k = 0; k < 2; k++) B.mt(MT.STONE).box(5.2 - k * 0.4, 0.16 * (k + 1), 0.9, 0, 0, fz + 3.4 + k * 0.9, PAL.stoneD);
      B.mt(MT.PLAIN).box(2.6, 0.05, 0.9, 0, 0.3, fz + 0.9, 0x4a4a52);
      for (const x of [-3.4, 3.4]) laterne(B, x, fz + 1.6, 2.6);
      for (const gx of big ? [-21, -13, 13, 21] : [-8.5, 8.5]) gaubeZ(B, R, W, 1, 4.6, top + 4.1, 2.4, 2.0, gx);
      if (big) {
        // Mittelbau: ein Geschoss höher, mit eigenem Giebel zur Vorderseite
        B.mt(MT.PLASTER).box(13, 3.1, d + 0.2, 0, top, 0, 0xf3ede2);
        B.mt(MT.LOG).box(13.1, 3.0, d + 0.3, 0, top + 3.1, 0, PAL.wood);
        snowRoof(B, R, 0, top + 6.1, 0, 13, d + 0.2, 4.4, 1.6, true, PAL.wood);
        for (const x of [-3.6, 0, 3.6]) { winF(B, W, lights, x, top + 0.5, fz + 0.1, 1.4, 1.9, 0, { frame: 0xf1ede4, cross: false, light: x === 0, glow: 4 }); winF(B, W, lights, x, top + 3.5, fz + 0.16, 1.2, 1.7, 0, { frame: 0x5a3620, cross: false, light: x !== 0, glow: 4 }); }
        balconyF(B, 0, top + 0.1, fz + 0.1, 12, 1.4, 0);
      }
      R.mt(MT.METAL).box(1.4, 0.8, 1.4, 0, top + 6.6, -3.6, 0xb8bcc2);
      R.mt(MT.PLAIN);
      for (const x of big ? [-25, -22, -19, -16, -13, -10, 10, 13, 16, 19, 22, 25] : [-11, -8, -5, 5, 8, 11]) winF(B, W, lights, x, 1.0, fz + 0.2, 1.8, 1.6, 0, { light: x % 2 !== 0 });
      // Obergeschosse mit durchgehenden Balkonen
      for (let f = 0; f <= fl; f++) {
        const y = 3.0 + f * 3.1, wood = f === fl;
        for (let i = 0; i < (big ? 17 : 8); i++) winF(B, W, lights, (big ? -24 : -10.5) + i * 3, y + 0.45, fz + (wood ? 0.06 : 0), 1.2, 1.9, 0, { frame: wood ? 0x5a3620 : 0xf1ede4, shutter: wood ? null : 0x2f5d3a, cross: false, light: (i + f) % 3 === 0, glow: 4 });
        balconyF(B, 0, y + 0.1, fz + (wood ? 0.06 : 0), w - 1, 1.4, 0);
        for (const sd of [2, 3]) for (const z of [-3.5, 0, 3.5]) winF(B, W, null, sd === 2 ? w / 2 + (wood ? 0.06 : 0) : -w / 2 - (wood ? 0.06 : 0), y + 0.6, z, 1.1, 1.4, sd, { frame: wood ? 0x5a3620 : 0xf1ede4, shutter: wood ? null : 0x2f5d3a });
      }
      for (const x of big ? [-18, 18] : [-7, 7]) { B.mt(MT.STONE).box(1.1, 3.6, 1.1, x, top + 4.0, -2.5, PAL.stoneD); R.mt(MT.SNOW).box(1.3, 0.25, 1.3, x, top + 7.6, -2.5, PAL.snow); }
      lights.push([0, 3.6, fz + 2, 10]);
      B.mt(MT.PLAIN); R.mt(MT.PLAIN);
      h = top + (big ? 10.6 : 7.6); break;
    }
    case 'verleih': case 'skischule': case 'rettung': case 'bikeshop': {
      const w = 11, d = 8, fz = d / 2;
      const wallMt = type === 'verleih' || type === 'bikeshop' ? MT.LOG : MT.PLASTER;
      const wall = type === 'rettung' ? 0xf4f2ee : type === 'skischule' ? 0xf0e6cc : wallMt === MT.LOG ? PAL.wood : 0xf1ebe0;
      const accent = type === 'rettung' ? PAL.red : type === 'skischule' ? 0x2f74e0 : type === 'bikeshop' ? 0x2f9d6a : 0xd6453a;
      B.mt(MT.STONE).box(w + 0.3, 0.6, d + 0.3, 0, 0, 0, PAL.stone);
      B.mt(wallMt).box(w, 3.6, d, 0, 0.6, 0, wall);
      snowRoof(B, R, 0, 4.2, 0, w, d, 2.2, 1.1, false, wallMt === MT.LOG ? PAL.wood : wall, wallMt === MT.LOG ? MT.LOG : MT.BOARD);
      // Schaufenster, Tür, Schild
      W.mt(MT.PLAIN).box(3.4, 2.0, 0.08, -3.0, 1.0, fz + 0.04, PAL.win); W.box(3.4, 2.0, 0.08, 3.0, 1.0, fz + 0.04, PAL.win);
      for (const x of [-4.8, -1.2, 1.2, 4.8]) B.mt(MT.PLAIN).box(0.14, 2.1, 0.18, x, 0.95, fz + 0.08, 0x3b3b44);
      lights.push([-3, 2, fz + 1.4, 6], [3, 2, fz + 1.4, 6]);
      doorF(B, W, 0, 0.6, fz, 1.4, 2.3, 0, 0x3b3b44);
      B.mt(MT.PLAIN).box(8.6, 0.9, 0.14, 0, 3.3, fz + 0.12, accent); B.box(7.6, 0.14, 0.05, 0, 3.68, fz + 0.2, 0xffffff);
      for (const x of [-3.6, 0, 3.6]) B.box(1.0, 0.07, 1.4, x, 3.12, fz + 0.75, accent, 0, -0.35);
      for (const sd of [2, 3]) for (const z of [-2, 1.6]) winF(B, W, null, sd === 2 ? w / 2 : -w / 2, 1.6, z, 1.1, 1.2, sd, { shutter: wallMt === MT.LOG ? null : accent });
      if (type === 'rettung') { B.box(1.8, 0.45, 0.1, 4.5, 2.4, fz + 0.14, PAL.red); B.box(0.45, 1.8, 0.1, 4.5, 1.72, fz + 0.14, PAL.red); B.box(3, 0.6, 1, -3, 0, fz + 2, PAL.red); }
      if (type === 'verleih') { B.box(9, 0.12, 0.3, 0, 1.3, fz + 1.3, PAL.woodD); [PAL.red, 0x2f74e0, PAL.yellow, 0x2f9d6a, 0x9b59d0, 0x18a0b8, 0xffffff, 0x3b3b4a].forEach((c, i) => B.box(0.1, 1.75, 0.12, -3.8 + i * 1.1, 0, fz + 1.42, c, 0, 0.12)); }
      if (type === 'skischule') [PAL.red, PAL.yellow, 0x2f74e0, 0x2f9d6a].forEach((c, i) => { B.cyl(0.05, 0.05, 3.2, 4, -6 + i * 4, 0, fz + 3, PAL.dark); B.box(1.2, 0.7, 0.05, -5.4 + i * 4, 2.4, fz + 3, c); });
      bank(B, -2.2, fz + 2.4, Math.PI); laterne(B, 5.6, fz + 1.5, 2.4);
      B.mt(MT.PLAIN).box(1.8, 0.04, 0.8, 0, 0.6, fz + 0.55, 0x4a4a52);
      W.mt(MT.PLAIN).box(1.4, 0.12, 1.1, 2.2, 5.15, 1.9, PAL.glassD, 0, 0, 0.42);
      B.mt(MT.PLAIN); W.mt(MT.PLAIN);
      if (type === 'bikeshop') for (let i = 0; i < 3; i++) { hcyl(B, 0.5, 0.08, -3 + i * 2.5, 0.5, fz + 1.6, PAL.dark, 'z', 12); hcyl(B, 0.5, 0.08, -3 + i * 2.5 + 1.1, 0.5, fz + 1.6, PAL.dark, 'z', 12); B.box(1.1, 0.1, 0.1, -2.45 + i * 2.5, 0.9, fz + 1.6, [PAL.red, 0x2f74e0, PAL.yellow][i]); }
      B.mt(MT.PLAIN); R.mt(MT.PLAIN);
      h = 7.6; break;
    }
    case 'zeitmessung': {
      // Kompakte Rennstrecke, nur noch als Vorschaubild im Baumenü (gebaut wird sie aus zm-start, zm-gate-*, zm-finish).
      // Starthaus auf Stelzen, Torstangen, Zielbogen mit Lichtschranke und Anzeigetafel.
      // Steht auf der geneigten Piste – alle Pfosten reichen deshalb tief in den Boden.
      const U = -4;
      // Starthaus (bergseitig, z < 0)
      for (const sx of [-1.4, 1.4]) for (const sz of [-8.2, -6.0]) B.mt(MT.BOARD).box(0.24, 2.4 - U, 0.24, sx, U, sz, PAL.woodD);
      B.mt(MT.DECK).box(3.4, 0.2, 2.8, 0, 2.3, -7.1, PAL.woodL);
      B.mt(MT.BOARD).box(3.2, 2.2, 0.14, 0, 2.5, -8.4, PAL.wood);
      for (const sx of [-1, 1]) B.box(0.14, 2.2, 2.6, sx * 1.6, 2.5, -7.1, PAL.wood);
      R.box(3.9, 0.3, 3.3, 0, 4.7, -7.0, PAL.snow);
      B.mt(MT.PLAIN).box(3.2, 0.5, 0.08, 0, 4.15, -5.76, 0xd6453a); B.box(2.2, 0.12, 0.05, 0, 4.34, -5.7, 0xf4f4f4);
      // Startstab und Rampe aus Schnee
      B.box(1.5, 0.06, 0.06, 0.2, 2.95, -5.7, 0xf2c230); B.box(0.1, 0.5, 0.1, -0.6, 2.5, -5.7, PAL.metalD);
      B.mt(MT.SNOW).ext([[-5.8, 2.4], [-3.2, U], [-5.8, U]], 3.0, 0xffffff, 'x', 0, 0, 0); B.mt(MT.PLAIN);
      // Tore: abwechselnd rot und blau, je zwei Stangen mit Flagge
      [[-2.6, -2.2, 0xd6453a], [2.0, 0.8, 0x2f74e0], [-2.4, 3.6, 0xd6453a]].forEach(([gx, gz, c]) => {
        for (const dx of [0, 1.1]) B.cyl(0.05, 0.05, 1.9 - U, 5, gx + dx, U, gz, c);
        B.box(1.1, 0.55, 0.04, gx + 0.55, 1.2, gz, c); B.box(1.1, 0.12, 0.05, gx + 0.55, 1.42, gz, 0xf4f4f4);
      });
      // Zielbogen
      for (const sx of [-1, 1]) { B.cyl(0.22, 0.26, 5.2 - U, 8, sx * 4.6, U, 6.4, 0xd6453a); B.cyl(0.3, 0.3, 0.25, 8, sx * 4.6, 5.2, 6.4, 0xf4f4f4); }
      B.box(9.8, 1.1, 0.5, 0, 4.3, 6.4, 0xd6453a); B.box(9.0, 0.16, 0.54, 0, 5.05, 6.4, 0xf4f4f4);
      for (let k = 0; k < 8; k++) B.box(0.55, 0.5, 0.56, -1.95 + k * 0.56, 4.4 + (k % 2) * 0.5 - 0.0, 6.4, k % 2 ? 0xf4f4f4 : 0x22252b);
      // Lichtschranke und Ziellinie
      for (const sx of [-1, 1]) { B.box(0.16, 0.9 - U, 0.16, sx * 3.9, U, 6.4, PAL.metalD); B.box(0.2, 0.2, 0.26, sx * 3.9, 0.9, 6.4, 0x22252b); }
      // Anzeigetafel mit leuchtender Zeit, daneben Lautsprecher
      B.cyl(0.14, 0.16, 3.0 - U, 6, 4.9, U, 8.3, PAL.metalD);
      B.box(3.0, 1.7, 0.3, 4.9, 3.0, 8.3, 0x1e2126, 0.35);
      for (let k = 0; k < 4; k++) W.box(0.42, 0.8, 0.06, 4.9 + (k - 1.5) * 0.6 + (k > 1 ? 0.12 : 0), 3.6, 8.3, 0xffd23f, 0.35, 0, 0);
      W.box(1.6, 0.22, 0.06, 4.9, 3.2, 8.3, 0xff5a4a, 0.35);
      lights.push([4.6, 3.6, 7.2, 5]);
      B.cyl(0.07, 0.07, 3.4 - U, 4, -5.2, U, 8.0, PAL.dark); B.box(0.5, 0.7, 0.4, -5.2, 3.2, 8.0, 0x3b4a5a, -0.4);
      // Fahnen am Ziel
      for (const [fx, c] of [[-5.6, 0x2f74e0], [5.6, PAL.yellow]]) { B.cyl(0.05, 0.05, 4.2 - U, 4, fx, U, 5.2, PAL.dark); B.box(1.3, 0.8, 0.05, fx + 0.65, 3.3, 5.2, c); }
      h = 6.5; break;
    }
    // Rennstrecke (300 m, scene.js setzt die Teile einzeln aufs Gelände): Starthaus, Tore, Ziel. Lokal +z = bergab.
    // Alle Pfosten reichen tief in den Boden, weil die Teile auf der geneigten Piste stehen.
    case 'zm-start': {
      const U = -4;
      for (const sx of [-1.4, 1.4]) for (const sz of [-2.2, 0]) B.mt(MT.BOARD).box(0.24, 2.4 - U, 0.24, sx, U, sz, PAL.woodD);
      B.mt(MT.DECK).box(3.4, 0.2, 2.8, 0, 2.3, -1.1, PAL.woodL);
      B.mt(MT.BOARD).box(3.2, 2.2, 0.14, 0, 2.5, -2.4, PAL.wood);
      for (const sx of [-1, 1]) B.box(0.14, 2.2, 2.6, sx * 1.6, 2.5, -1.1, PAL.wood);
      R.box(3.9, 0.3, 3.3, 0, 4.7, -1.0, PAL.snow);
      B.mt(MT.PLAIN).box(3.2, 0.5, 0.08, 0, 4.15, 0.24, 0xd6453a); B.box(2.2, 0.12, 0.05, 0, 4.34, 0.3, 0xf4f4f4);
      B.box(1.5, 0.06, 0.06, 0.2, 2.95, 0.3, 0xf2c230); B.box(0.1, 0.5, 0.1, -0.6, 2.5, 0.3, PAL.metalD);
      B.mt(MT.SNOW).ext([[0.2, 2.4], [2.8, U], [0.2, U]], 3.0, 0xffffff, 'x', 0, 0, 0); B.mt(MT.PLAIN);
      // Startbanner über der Rampe und Fahnen
      for (const sx of [-1, 1]) B.cyl(0.1, 0.12, 4.6 - U, 6, sx * 3.4, U, 2.6, PAL.metalD);
      B.box(7.0, 0.8, 0.12, 0, 3.8, 2.6, 0x2f74e0); B.box(5.8, 0.14, 0.14, 0, 4.12, 2.6, 0xf4f4f4);
      for (const [fx, c] of [[-4.6, 0xd6453a], [4.6, PAL.yellow]]) { B.cyl(0.05, 0.05, 4.2 - U, 4, fx, U, 0.6, PAL.dark); B.box(1.3, 0.8, 0.05, fx + 0.65, 3.3, 0.6, c); }
      h = 6; break;
    }
    case 'zm-gate-r': case 'zm-gate-b': {
      const U = -4, c = type === 'zm-gate-r' ? 0xd6453a : 0x2f74e0;
      for (const dx of [-0.55, 0.55]) B.cyl(0.05, 0.05, 1.9 - U, 5, dx, U, 0, c);
      B.box(1.1, 0.55, 0.04, 0, 1.2, 0, c); B.box(1.1, 0.12, 0.05, 0, 1.42, 0, 0xf4f4f4);
      h = 2; break;
    }
    case 'zm-finish': {
      const U = -4;
      for (const sx of [-1, 1]) { B.cyl(0.22, 0.26, 5.2 - U, 8, sx * 4.6, U, 0, 0xd6453a); B.cyl(0.3, 0.3, 0.25, 8, sx * 4.6, 5.2, 0, 0xf4f4f4); }
      B.box(9.8, 1.1, 0.5, 0, 4.3, 0, 0xd6453a); B.box(9.0, 0.16, 0.54, 0, 5.05, 0, 0xf4f4f4);
      for (let k = 0; k < 8; k++) B.box(0.55, 0.5, 0.56, -1.95 + k * 0.56, 4.4 + (k % 2) * 0.5, 0, k % 2 ? 0xf4f4f4 : 0x22252b);
      // Lichtschranke
      for (const sx of [-1, 1]) { B.box(0.16, 0.9 - U, 0.16, sx * 3.9, U, 0, PAL.metalD); B.box(0.2, 0.2, 0.26, sx * 3.9, 0.9, 0, 0x22252b); }
      // Anzeigetafel mit leuchtender Zeit, daneben Lautsprecher
      B.cyl(0.14, 0.16, 3.0 - U, 6, 4.9, U, 1.9, PAL.metalD);
      B.box(3.0, 1.7, 0.3, 4.9, 3.0, 1.9, 0x1e2126, 0.35);
      for (let k = 0; k < 4; k++) W.box(0.42, 0.8, 0.06, 4.9 + (k - 1.5) * 0.6 + (k > 1 ? 0.12 : 0), 3.6, 1.9, 0xffd23f, 0.35, 0, 0);
      W.box(1.6, 0.22, 0.06, 4.9, 3.2, 1.9, 0xff5a4a, 0.35);
      lights.push([4.6, 3.6, 0.8, 5]);
      B.cyl(0.07, 0.07, 3.4 - U, 4, -5.2, U, 1.6, PAL.dark); B.box(0.5, 0.7, 0.4, -5.2, 3.2, 1.6, 0x3b4a5a, -0.4);
      for (const [fx, c] of [[-5.6, 0x2f74e0], [5.6, PAL.yellow]]) { B.cyl(0.05, 0.05, 4.2 - U, 4, fx, U, -1.2, PAL.dark); B.box(1.3, 0.8, 0.05, fx + 0.65, 3.3, -1.2, c); }
      // Zielraum: Werbebanden zu beiden Seiten
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) B.box(0.12, 1.0 - U, 2.4, sx * 6.2, U, 1.8 + k * 2.6, k % 2 ? 0xf4f4f4 : 0xd6453a);
      h = 6.5; break;
    }
    case 'funpark': {
      // Kicker mit runder Anfahrt, Tisch und Landung (Profil in z-y), farbige Absprungkante und Linien
      const ramp = (x, z, w, hh, c) => {
        B.mt(MT.SNOW).ext([[-3.5, 0], [-2.4, 0.08 * hh], [-1.3, 0.3 * hh], [-0.3, 0.66 * hh], [0.4, hh], [1.6, hh], [2.4, 0.6 * hh], [3.5, 0]], w, 0xffffff, 'x', x, 0, z);
        B.mt(MT.PLAIN).box(w, 0.06, 0.25, x, hh, z + 0.5, c);
        for (const s of [-1, 1]) { B.box(0.12, 0.04, 2.6, x + s * (w / 2 - 0.3), 0.36 * hh, z - 1.1, c, 0, -Math.atan2(0.7 * hh, 2.6)); B.cyl(0.04, 0.04, 1.5, 4, x + s * (w / 2 + 0.4), 0, z + 0.4, PAL.dark); B.box(0.5, 0.5, 0.04, x + s * (w / 2 + 0.4), 1.2, z + 0.4, c); }
      };
      ramp(-6, -10, 6, 3, PAL.yellow); ramp(6, 2, 8, 4.5, PAL.red); ramp(-5, 10, 5, 2.4, 0x2f74e0);
      // Rails auf Stützen mit Anfahrtskeil
      const rail = (x, y, z0, z1, legs) => {
        B.mt(MT.PLAIN).box(0.2, 0.2, z1 - z0, x, y, (z0 + z1) / 2, PAL.metal); B.box(0.24, 0.05, z1 - z0, x, y + 0.2, (z0 + z1) / 2, 0xd6453a);
        for (const z of legs) { B.box(0.18, y, 0.18, x, 0, z, PAL.metalD); B.box(0.9, 0.08, 0.5, x, 0, z, PAL.metalD); }
        B.mt(MT.SNOW).ext([[z0 - 2.2, 0], [z0, y + 0.1], [z0, 0]], 1.6, 0xffffff, 'x', x, 0, 0); B.mt(MT.PLAIN);
      };
      rail(7, 1.1, -14.5, -5.5, [-13.5, -10, -6.5]); rail(2, 1.2, -8, 2, [-7, -3, 1]);
      // Butter-Boxen mit farbiger Deckplatte und Kufenkanten
      for (const [x, z, w, hh, d, ry, c] of [[-9, 6, 4, 1.4, 3, 0.4, 0x18a0b8], [10, 8, 3.2, 1.1, 2.4, -0.3, 0x9b59d0]]) {
        B.mt(MT.SNOW).box(w + 0.6, hh * 0.6, d + 0.6, x, 0, z, 0xf4f7fb, ry);
        B.mt(MT.PLAIN).box(w, hh, d, x, 0, z, 0x3a4048, ry); B.box(w + 0.06, 0.08, d + 0.06, x, hh, z, c, ry); B.box(w + 0.1, 0.1, 0.1, x, hh - 0.04, z, PAL.metal, ry);
      }
      // Regenbogen-Rail
      B.arc(-11.5, -1.2, 3.4, 0.36, Math.PI - 0.36, -4.3, -3.9, 12, 0xf2c230); B.arc(-11.5, -1.2, 3.3, 0.36, Math.PI - 0.36, -4.25, -3.95, 12, 0x3a4048);
      // Fahnen, Starttor mit Banner
      for (const [x, z, c] of [[-13, -18, 0x9b59d0], [13, -18, 0x18a0b8], [-13, 18, PAL.yellow], [13, 18, PAL.red]]) { B.cyl(0.06, 0.06, 4, 4, x, 0, z, PAL.dark); B.box(1.6, 1, 0.05, x + 0.8, 2.8, z, c); }
      for (const s2 of [-1, 1]) { B.mt(MT.BOARD).box(0.22, 3.6, 0.22, s2 * 3.2, 0, 14.5, PAL.woodD); B.box(0.16, 1.5, 0.16, s2 * 2.7, 2.2, 14.5, PAL.woodD, 0, 0, s2 * 0.7); }
      B.mt(MT.BOARD).box(6.8, 1.0, 0.14, 0, 3.4, 14.5, 0xd6453a); B.mt(MT.PLAIN).box(6.0, 0.14, 0.05, 0, 3.85, 14.58, 0xf2f2f2); B.box(4.2, 0.1, 0.05, 0, 3.6, 14.58, 0xf2f2f2);
      // Fangzäune an den Seiten
      for (const s of [-1, 1]) {
        B.box(0.04, 0.9, 30, s * 13.4, 0.25, -1, 0xf07c28);
        for (let z = -16; z <= 14; z += 3) B.box(0.08, 1.4, 0.08, s * 13.4, 0, z, PAL.dark);
      }
      // Shaper-Hütte mit Boards, Liegestühlen und Lautsprecher
      B.mt(MT.BOARD).box(3.2, 2.3, 2.6, -10.5, 0, 15.5, PAL.wood);
      R.mt(MT.ROOF).box(3.8, 0.25, 3.2, -10.5, 2.4, 15.5, PAL.snow, 0, 0.12); R.mt(MT.PLAIN);
      doorF(B, W, -11.2, 0, 14.2, 0.8, 1.9, 1); winF(B, W, lights, -9.7, 1.0, 14.2, 0.8, 0.7, 1, { cross: false });
      B.mt(MT.PLAIN);
      [0xd6453a, 0x2f74e0, 0xf2c230, 0x2f9d6a].forEach((c, i) => B.box(0.28, 1.5, 0.04, -8.5 + i * 0.36, 0, 15.2 + i * 0.1, c, 0.3, -0.18));
      for (const x of [-7.4, -6.1]) { B.mt(MT.DECK).box(0.7, 0.06, 1.3, x, 0.3, 12.4, 0xd9a05a, 0, 0.3); B.box(0.7, 0.06, 0.8, x, 0.28, 13.3, 0xd9a05a, 0, -0.5); B.mt(MT.PLAIN).box(0.6, 0.3, 0.05, x, 0, 12.2, PAL.woodD); }
      B.box(0.5, 0.9, 0.45, -12.6, 0, 14.3, 0x22242a); hcyl(B, 0.17, 0.47, -12.6, 0.6, 14.3, 0x55595f, 'z', 8);
      h = 5; break;
    }
    case 'kanone': {
      // Fundament, Mast mit Leiter und Arbeitsbühne, Schwenkgabel
      B.mt(MT.CONCRETE).box(2.0, 0.3, 2.0, 0, 0, 0, 0x9aa4ae); B.mt(MT.PLAIN).box(1.2, 0.25, 1.2, 0, 0.3, 0, PAL.metalD);
      B.cyl(0.18, 0.24, 6.6, 8, 0, 0.5, 0, PAL.metal);
      for (const a of [0, 1, 2, 3]) B.box(0.06, 0.7, 0.5, Math.cos(a * Math.PI / 2) * 0.35, 0.5, Math.sin(a * Math.PI / 2) * 0.35, PAL.metalD, -a * Math.PI / 2 + Math.PI / 2, 0, 0);
      leiter(B, -0.32, 0.6, 0, 5.3, Math.PI / 2);
      B.cyl(1.05, 1.05, 0.08, 10, -0.2, 5.9, 0, 0x4f5864);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.4; if (Math.cos(a) > 0.75) continue; B.cyl(0.03, 0.03, 0.95, 4, -0.2 + Math.cos(a) * 1.0, 5.98, Math.sin(a) * 1.0, PAL.metalD); }
      B.add(new THREE.TorusGeometry(1.0, 0.03, 4, 14, Math.PI * 1.55), PAL.metalD, B.mat(-0.2, 6.93, 0, 0, Math.PI / 2, Math.PI * 0.225));
      B.box(0.5, 0.22, 2.1, 0.15, 6.9, 0, PAL.metalD);
      for (const s of [-1, 1]) { B.box(0.5, 1.3, 0.1, 0.4, 7.0, s * 1.0, PAL.metalD, 0, 0, -0.25); hcyl(B, 0.14, 0.16, 0.6, 8.05, s * 1.02, 0x22242a, 'z', 8); }
      // Propellerkanone: Mantel, Düsenkranz, Lüfter mit Schutzgitter, Motor
      {
        const H = new GB(), ye = PAL.yellow;
        H.add(new THREE.CylinderGeometry(0.9, 0.84, 1.7, 14, 1, true), ye);
        H.add(new THREE.CylinderGeometry(0.97, 0.97, 0.14, 14, 1, true), 0x22242a, H.mat(0, 0.82, 0));
        H.add(new THREE.CylinderGeometry(0.93, 0.93, 0.1, 14, 1, true), 0x22242a, H.mat(0, -0.8, 0));
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; H.box(0.07, 0.1, 0.07, Math.cos(a) * 0.93, 0.86, Math.sin(a) * 0.93, 0xcfd6dd); }
        H.cyl(0.84, 0.84, 0.04, 14, 0, 0.3, 0, 0x30343b); H.cyl(0.2, 0.26, 0.4, 8, 0, 0.34, 0, 0x9aa4ae);
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; H.box(0.62, 0.04, 0.24, Math.cos(a) * 0.48, 0.44, Math.sin(a) * 0.48, 0xcfd6dd, -a, 0.35); }
        for (const ry of [0, Math.PI / 2]) H.box(1.76, 0.04, 0.04, 0, 0.8, 0, 0x22242a, ry);
        H.cyl(0.84, 0.84, 0.04, 14, 0, -0.7, 0, 0x30343b); H.cyl(0.36, 0.44, 0.55, 10, 0, -1.3, 0, 0x4f5864);
        for (const ry of [0, Math.PI / 3, 2 * Math.PI / 3]) H.box(1.7, 0.04, 0.05, 0, -0.78, 0, 0x7d8794, ry);
        H.box(0.5, 0.06, 0.06, 0, 0.3, -0.95, 0x22242a); H.box(0.06, 0.06, 0.2, -0.25, 0.3, -0.87, 0x22242a); H.box(0.06, 0.06, 0.2, 0.25, 0.3, -0.87, 0x22242a);
        B.merge(H.build(), B.mat(0.6, 8.05, 0, 0, 0, -1.2));
      }
      // Schlauch, Hydrant, Steuerkasten und Warnschild
      B.mt(MT.PLAIN).cyl(0.075, 0.075, 6.2, 5, 1.0, 0.5, 0.55, 0x22242a);
      B.cyl(0.075, 0.075, 1.6, 5, 1.0, 6.4, 0.55, 0x22242a, 0.8);
      B.cyl(0.14, 0.16, 0.7, 8, 1.0, 0, -0.75, 0x2f74e0); B.cyl(0.2, 0.2, 0.06, 8, 1.0, 0.7, -0.75, PAL.red); hcyl(B, 0.07, 0.4, 1.15, 0.45, -0.75, 0x9aa4ae, 'x', 6);
      B.box(0.6, 0.9, 0.4, 1.15, 0.5, 0.5, 0x3b4a5a); B.box(0.5, 0.28, 0.05, 1.15, 1.0, 0.72, PAL.snow); B.box(0.7, 0.06, 0.5, 1.15, 1.4, 0.5, 0x2b3642);
      for (let k = 0; k < 3; k++) B.box(0.46, 0.06, 0.02, 1.15, 1.06 + k * 0.14, 0.75, k % 2 ? 0x2f74e0 : 0xf2f2f2);
      B.cyl(0.05, 0.05, 1.4, 4, -1.1, 0.2, 1.0, PAL.metalD); B.box(0.5, 0.4, 0.05, -1.1, 1.4, 1.0, 0xf2c230); B.box(0.08, 0.26, 0.06, -1.1, 1.47, 1.0, 0x22242a);
      B.mt(MT.SNOW).sphere(1.1, -1.4, 0, -0.9, PAL.snow, 0.4, 8);
      B.mt(MT.PLAIN); lights.push([1.4, 8, 0, 0]);
      h = 9; break;
    }
    case 'teich': {
      const rx = 21, rz = 15, N = 40;
      B.add(new THREE.CylinderGeometry(0.9, 1, 2.4, N, 1, true), 0x7c8566, B.mat(0, 1.2, 0, 0, 0, 0, rx, 1, rz));
      B.add(new THREE.CylinderGeometry(0.9, 0.76, 2.4, N, 1, true), 0x6d685a, B.mat(0, 1.2, 0, 0, 0, 0, rx, 1, rz));
      B.add(new THREE.CylinderGeometry(1, 1, 0.3, N), 0x37444c, B.mat(0, 0.15, 0, 0, 0, 0, rx * 0.77, 1, rz * 0.77));
      for (let k = 0; k < N; k++) {
        const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
        const x0 = Math.cos(a0) * rx * 0.95, z0 = Math.sin(a0) * rz * 0.95, x1 = Math.cos(a1) * rx * 0.95, z1 = Math.sin(a1) * rz * 0.95;
        R.box(Math.hypot(x1 - x0, z1 - z0) + 0.3, 0.25, 2, (x0 + x1) / 2, 2.4, (z0 + z1) / 2, PAL.snow, -Math.atan2(z1 - z0, x1 - x0));
        if (k % 2 === 0) B.box(0.12, 1.2, 0.12, Math.cos(a0) * rx * 1.01, 1.6, Math.sin(a0) * rz * 1.01, PAL.woodD);
      }
      // Entnahmebauwerk mit Steg
      B.box(4, 2.8, 3.4, rx * 0.97, 1.2, 0, PAL.stone); R.roof(4, 3.4, 1.2, rx * 0.97, 4, 0, PAL.snow, Math.PI / 2, 0.4);
      B.box(6, 0.25, 1.2, rx * 0.72, 2.2, 0, PAL.metal);
      B.cyl(0.35, 0.35, 8, 8, rx * 0.97 + 4, 0.3, 0, PAL.metalD, 0, Math.PI / 2);
      // Geländer am Steg, Pegellatte, Bank und Schneestangen auf dem Damm
      B.mt(MT.PLAIN);
      for (const s2 of [-1, 1]) { B.box(6, 0.08, 0.06, rx * 0.72, 3.0, s2 * 0.58, PAL.metal); for (let k = 0; k <= 4; k++) B.box(0.08, 1.05, 0.08, rx * 0.72 - 2.8 + k * 1.4, 2.45, s2 * 0.58, PAL.metal); }
      B.box(0.35, 1.6, 0.12, rx * 0.95, 1.4, rz * 0.55, 0xf2f2f2);
      for (let k = 0; k < 6; k++) B.box(0.3, 0.06, 0.02, rx * 0.95, 1.5 + k * 0.25, rz * 0.55 + 0.08, 0x2b2b33);
      bank(B, rx * 0.86, rz * 0.62, 1.4);
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; B.cyl(0.05, 0.05, 2.2, 4, Math.cos(a) * rx * 1.03, 2.4, Math.sin(a) * rz * 1.03, 0xf2c230); B.box(0.09, 0.18, 0.09, Math.cos(a) * rx * 1.03, 4.4, Math.sin(a) * rz * 1.03, PAL.red, 0, 0, 0.1); }
      B.mt(MT.PLAIN);
      h = 5; break;
    }
    case 'sprengmast': {
      B.box(2.2, 0.8, 2.2, 0, 0, 0, PAL.stoneD);
      B.cyl(0.32, 0.42, 6.4, 8, 0, 0.8, 0, PAL.metalD);
      B.cyl(0.45, 0.45, 3.8, 10, 0, 5.2, 1.3, 0xa8b0b8, 1.0);
      B.add(new THREE.ConeGeometry(0.95, 1.3, 10, 1, true), 0xa8b0b8, B.mat(0, 6.2, 3.1, 0, -2.15, 0));
      B.box(1.3, 1, 0.9, 0.9, 2.4, 0, PAL.yellow); B.box(1.3, 0.1, 0.95, 0.9, 3.4, 0, PAL.metalD);
      B.box(1.5, 0.06, 1.1, -0.7, 7.3, -0.4, 0x24344f, 0, 0.55); B.cyl(0.03, 0.03, 2.2, 3, -0.2, 7.3, -0.2, PAL.dark);
      W.box(0.25, 0.25, 0.25, 0.9, 3.5, 0.3, 0xff4a3a); lights.push([0.9, 3.7, 0.3, 2.5]);
      // Warnschild, Kabel zum Mast und Gasflaschen neben dem Sockel
      B.mt(MT.PLAIN).cyl(0.05, 0.05, 1.7, 4, -1.6, 0, 1.5, PAL.metalD); B.box(0.6, 0.5, 0.05, -1.6, 1.6, 1.5, 0xf2c230);
      B.box(0.42, 0.06, 0.02, -1.6, 1.85, 1.53, 0x2b2b33); B.box(0.42, 0.06, 0.02, -1.6, 1.72, 1.53, 0x2b2b33);
      B.cyl(0.06, 0.06, 2.6, 5, -0.9, 0, 1.1, 0x22242a, 0.5, 0, 0.6);
      for (let k = 0; k < 3; k++) { B.cyl(0.17, 0.17, 1.0, 8, 1.4 + k * 0.36, 0.2, -0.9, [0x2f6a9a, 0xc8443a, 0x2f6a9a][k]); B.cyl(0.07, 0.07, 0.2, 6, 1.4 + k * 0.36, 1.2, -0.9, PAL.metalD); }
      h = 9; break;
    }
    case 'pistenraupe': {
      B.mt(MT.CONCRETE).box(15, 6, 10, 0, 0, -1.5, 0x9aa4ae);
      // zwei Rolltore mit Lamellen, Nebentür und Fenster
      B.mt(MT.PLAIN);
      for (const tx of [-4.6, 3.4]) {
        B.box(4.6, 4.6, 0.22, tx, 0, 3.55, 0x5f6873);
        for (let k = 1; k < 8; k++) B.box(4.5, 0.07, 0.26, tx, k * 0.56, 3.6, 0x7d8794);
        B.box(5.2, 0.3, 0.3, tx, 4.7, 3.58, 0x3b3b44);
      }
      doorF(B, W, 0.2, 0, 3.62, 1.2, 2.2, 0, 0x3b3b44);
      W.box(1.8, 1.1, 0.2, -4.6, 4.9, 3.58, PAL.win); W.box(1.8, 1.1, 0.2, 3.4, 4.9, 3.58, PAL.win);
      lights.push([-4.6, 5.4, 4.2, 7], [3.4, 5.4, 4.2, 7]);
      // Wandlampen, Werkstattfenster an der Seite, Dachlüfter, Schild
      for (const x of [-7.2, 0.2, 7.2]) { B.box(0.4, 0.28, 0.5, x, 4.5, 3.66, 0x2b2b33); B.box(0.3, 0.4, 0.12, x, 4.45, 3.9, 0xffe9a8); }
      for (const z of [-4.2, -0.6]) winF(B, W, null, 7.55, 3.4, z, 1.2, 1.0, 2, { frame: 0xf1ede4 });
      R.mt(MT.METAL).box(2.2, 1.1, 2.2, -4.5, 6, -3.2, 0xb8bcc2); R.mt(MT.METAL).box(1.4, 0.7, 1.4, 3.2, 6, -4.4, 0xb8bcc2);
      R.box(16, 0.4, 11, 0, 6, -1.5, PAL.snow); R.mt(MT.PLAIN);
      B.mt(MT.PLAIN).box(4.4, 0.8, 0.12, 0, 5.1, 3.66, 0x2f6a9a); B.box(3.6, 0.14, 0.05, 0, 5.45, 3.74, 0xf2f2f2);
      // Fässer, Reifenstapel und Schild neben dem Tor
      for (let k = 0; k < 3; k++) { B.cyl(0.32, 0.32, 0.95, 10, 7.9, 0, 5.0 - k * 0.75, [0x2f6a9a, 0xc8443a, 0x4a4a52][k]); B.cyl(0.33, 0.33, 0.06, 10, 7.9, 0.6, 5.0 - k * 0.75, 0x2b2b33); }
      B.cyl(0.05, 0.05, 1.6, 4, -6.6, 0, 4.4, PAL.metalD); B.box(0.6, 0.45, 0.05, -6.6, 1.5, 4.4, 0xf2c230);
      addCat(B, 3, 0, 7.3, 0);
      h = 7; break;
    }
    case 'flutlicht': {
      B.box(1.4, 0.4, 1.4, 0, 0, 0, PAL.metalD); B.cyl(0.18, 0.28, 17, 6, 0, 0.4, 0, PAL.metal);
      B.box(3.4, 1.2, 0.6, 0, 17.2, 0, 0xdddddd);
      // Steuerkasten mit Kabel, Leiter am Mast und Abspannung
      B.mt(MT.PLAIN).box(0.9, 1.1, 0.6, 1.35, 0, 0.2, 0x8a939e); B.box(0.7, 0.06, 0.02, 1.35, 0.85, 0.52, 0x2b2b33);
      B.cyl(0.06, 0.06, 1.6, 5, 1.05, 0, 0.35, 0x22242a, 0, 1.1);
      leiter(B, -0.34, 2.4, 0, 13.5);
      B.cyl(0.03, 0.03, 8, 3, 0.5, 8.5, 0.3, PAL.metalD, 0, 0.12);
      for (let i = 0; i < 3; i++) W.box(0.9, 0.8, 0.15, -1.1 + i * 1.1, 17.4, 0.32, 0xfff6cc);
      lights.push([0, 17.8, 0.8, 16]);
      h = 19; break;
    }
    case 'spielplatz': {
      // Sandfläche mit Holzeinfassung, Zaun mit Tor; Schaukel, Spielturm mit Rutsche, Sandkasten, Wippe, Karussell, Federtier, Balancierstämme
      B.mt(MT.SAND).box(20, 0.15, 16, 0, 0, 0, 0xd9c48a);
      B.mt(MT.BOARD); for (const s of [-1, 1]) { B.box(20.4, 0.3, 0.2, 0, 0, s * 8.1, PAL.woodD); B.box(0.2, 0.3, 16, s * 10.1, 0, 0, PAL.woodD); }
      const zaun = (x0, z0, x1, z1) => {
        const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(z0 - z1, x1 - x0), n = Math.max(1, Math.round(L / 2.3));
        for (const y of [0.3, 0.62, 0.94]) B.box(L, 0.1, 0.04, (x0 + x1) / 2, y, (z0 + z1) / 2, PAL.woodL, ry);
        for (let i = 0; i <= n; i++) B.box(0.12, 1.15, 0.12, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, PAL.woodD);
      };
      zaun(-11.4, -9.4, 11.4, -9.4); zaun(-11.4, -9.4, -11.4, 9.4); zaun(11.4, -9.4, 11.4, 9.4); zaun(-11.4, 9.4, 1.6, 9.4); zaun(4.0, 9.4, 11.4, 9.4);
      B.box(0.16, 2.3, 0.16, 1.6, 0, 9.4, PAL.woodD); B.box(0.16, 2.3, 0.16, 4.0, 0, 9.4, PAL.woodD); B.box(3.0, 0.5, 0.1, 2.8, 2.0, 9.4, PAL.red);
      // Schaukel: zwei A-Böcke, Querbalken, zwei Sitze an Ketten
      for (const x of [-8.6, -3.4]) for (const d of [-1, 1]) B.box(0.16, 3.5, 0.16, x, 0, -5.4 + d * 0.9, PAL.wood, 0, d * 0.26);
      B.box(5.6, 0.18, 0.18, -6, 3.3, -5.4, PAL.woodD);
      B.mt(MT.PLAIN);
      [[-7.2, PAL.red, 0.5], [-4.8, 0x2f74e0, -0.35]].forEach(([x, c, sw]) => { B.box(0.7, 0.07, 0.3, x, 0.75, -5.4 + sw, c); for (const d of [-0.3, 0.3]) B.box(0.03, 2.62, 0.03, x + d, 0.75, -5.4 + sw / 2, PAL.metalD, 0, -Math.atan2(sw, 2.6)); });
      // Spielturm: vier Pfosten, Podest, Brüstung, Dach, Leiter, Kletterwand und geschwungene Rutsche
      B.mt(MT.BOARD);
      for (const [x, z] of [[3.6, -5.4], [6.4, -5.4], [3.6, -2.6], [6.4, -2.6]]) B.box(0.2, 4.2, 0.2, x, 0, z, PAL.wood);
      B.mt(MT.DECK).box(3.0, 0.14, 3.0, 5, 2.1, -4, PAL.woodL); B.mt(MT.BOARD);
      B.box(2.8, 0.8, 0.06, 5, 2.3, -5.42, PAL.woodL); B.box(0.06, 0.8, 2.8, 6.42, 2.3, -4, PAL.woodL); B.box(0.06, 0.8, 1.0, 3.58, 2.3, -3.1, PAL.woodL);
      R.mt(MT.ROOF).roof(3.4, 3.4, 1.3, 5, 4.2, -4, PAL.snow, 0, 0.3, 0.2); R.mt(MT.PLAIN); B.prism(3.2, 3.2, 1.25, 5, 4.2, -4, PAL.red);
      leiter(B, 3.3, 0, -4.6, 2.3, Math.PI / 2);
      B.mt(MT.BOARD).box(0.08, 2.5, 2.0, 6.95, 0, -4, 0xc9a56b, 0, 0, -0.2); B.mt(MT.PLAIN);
      [[0.5, -4.6, PAL.red], [1.0, -3.6, 0x2f74e0], [1.5, -4.3, PAL.yellow], [1.9, -3.4, 0x2f9d6a], [0.9, -4.9, 0x9b59d0]].forEach(([y, z, c]) => B.box(0.12, 0.14, 0.14, 7.02 - y * 0.2, y, z, c));
      { const P = [[-2.6, 2.24], [-1.7, 2.05], [-0.4, 1.2], [1.0, 0.5], [2.0, 0.34], [2.9, 0.34]];
        for (let i = 0; i < P.length - 1; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; B.loft([[4.5, y0, z0], [5.5, y0, z0]], [[4.5, y1, z1], [5.5, y1, z1]], PAL.yellow, false, true); for (const x of [4.5, 5.5]) B.loft([[x, y0, z0], [x, y0 + 0.28, z0]], [[x, y1, z1], [x, y1 + 0.28, z1]], 0xe0a820, false, true); }
        B.box(0.1, 0.34, 0.1, 5, 0, 2.4, PAL.metalD); B.box(0.1, 0.9, 0.1, 5, 0, 0.2, PAL.metalD); }
      // Sandkasten mit Holzrahmen, Eimer, Schaufel und Sandburg
      B.mt(MT.BOARD); for (const s of [-1, 1]) { B.box(4.6, 0.42, 0.22, -5.6, 0, 4.6 + s * 2.2, PAL.wood); B.box(0.22, 0.42, 4.2, -5.6 + s * 2.2, 0, 4.6, PAL.wood); }
      B.mt(MT.SAND).box(4.2, 0.3, 4.2, -5.6, 0, 4.6, 0xeedfa6); B.mt(MT.PLAIN);
      B.cyl(0.2, 0.15, 0.3, 6, -6.4, 0.3, 5.3, PAL.red); B.box(0.1, 0.03, 0.5, -5.1, 0.31, 5.5, 0x2f74e0, 0.6); B.cone(0.42, 0.5, 6, -4.7, 0.3, 3.7, 0xe2cf90); B.cone(0.3, 0.36, 6, -5.3, 0.3, 3.4, 0xe2cf90);
      // Wippe mit Griffen
      B.box(0.3, 0.6, 0.5, 0.5, 0, 5.8, PAL.woodD); B.box(3.6, 0.1, 0.36, 0.5, 0.62, 5.8, 0x2f9d6a, 0, 0, 0.14);
      for (const d of [-1, 1]) { B.box(0.5, 0.06, 0.38, 0.5 + d * 1.5, 0.7 + d * 0.21, 5.8, PAL.red, 0, 0, 0.14); B.box(0.05, 0.3, 0.3, 0.5 + d * 1.15, 0.74 + d * 0.16, 5.8, PAL.metalD); }
      // Karussell: Drehscheibe mit Mittelsäule und Haltebügeln
      B.cyl(1.35, 1.35, 0.12, 10, 0.2, 0.2, -4.6, 0x2f74e0); B.cyl(0.09, 0.09, 1.1, 5, 0.2, 0.3, -4.6, PAL.metal); B.cyl(0.35, 0.35, 0.05, 8, 0.2, 1.4, -4.6, PAL.yellow);
      for (let k = 0; k < 3; k++) { const a = k * 2.094, x = 0.2 + Math.cos(a) * 1.15, z = -4.6 + Math.sin(a) * 1.15; B.box(0.05, 0.85, 0.05, x, 0.3, z, PAL.metal); B.box(1.15, 0.05, 0.05, 0.2 + Math.cos(a) * 0.58, 1.12, -4.6 + Math.sin(a) * 0.58, PAL.metal, -a); }
      // Federtier
      B.cyl(0.1, 0.1, 0.45, 5, -0.8, 0.15, 0.6, PAL.metalD); B.box(1.1, 0.4, 0.3, -0.8, 0.6, 0.6, PAL.yellow); B.box(0.34, 0.4, 0.3, -0.34, 0.92, 0.6, PAL.yellow); B.box(0.05, 0.05, 0.7, -0.5, 1.0, 0.6, PAL.red);
      // Balancierstämme auf Stümpfen und Hüpfstümpfe
      B.mt(MT.LOG);
      for (let k = 0; k < 3; k++) { B.cyl(0.2, 0.22, 0.4, 6, -3 + k * 2.2, 0.15, -7.2, PAL.woodD); if (k < 2) B.cyl(0.13, 0.13, 2.2, 6, -1.9 + k * 2.2, 0.48, -7.2, PAL.wood, 0, Math.PI / 2); }
      for (let k = 0; k < 4; k++) B.cyl(0.26, 0.28, 0.3 + (k % 2) * 0.22, 6, 8.6 - (k % 2) * 0.7, 0.15, -1.4 + k * 1.0, PAL.wood);
      B.mt(MT.PLAIN);
      bank(B, -1.6, 7.6, Math.PI); B.cyl(0.22, 0.18, 0.8, 6, -3.2, 0.15, 7.6, 0x2f4a3a);
      h = 6; break;
    }
    case 'therme': {
      // Badehalle hinten (flaches Dach mit Schnee, Glasfront talwärts), davor Außenbecken mit Holzdeck und Liegen
      const hz = -9, hw = 32, hd = 18, hh = 7;
      B.mt(MT.CONCRETE).box(hw + 1, 0.6, hd + 1, 0, 0, hz, 0xd9d2c2);
      B.mt(MT.PLASTER).box(hw, hh, hd, 0, 0.6, hz, 0xf1ebe0);
      B.mt(MT.BOARD).box(hw + 0.2, 2.2, hd + 0.2, 0, 0.6 + hh - 2.2, hz, PAL.woodL);
      R.box(hw + 2.4, 0.5, hd + 2.4, 0, 0.6 + hh, hz, PAL.snow);
      B.mt(MT.METAL).box(hw + 2.6, 0.35, hd + 2.6, 0, 0.6 + hh - 0.1, hz, PAL.metalD);
      // Glasfront mit Sprossen und Eingang an der Seite
      W.box(hw - 2, hh - 3, 0.2, 0, 1.2, hz + hd / 2 + 0.05, 0x9fd2ee);
      for (let k = 0; k <= 8; k++) B.mt(MT.METAL).box(0.18, hh - 3, 0.3, -(hw - 2) / 2 + k * (hw - 2) / 8, 1.2, hz + hd / 2 + 0.1, PAL.metalD);
      for (let k = 0; k < 5; k++) lights.push([-12 + k * 6, 3.2, hz + hd / 2 + 1.5, 7]);
      for (let k = 0; k < 4; k++) W.box(0.2, 2.2, 2.6, hw / 2 + 0.05, 2.4, hz - 6 + k * 4, PAL.win);
      doorF(B, W, -hw / 2 - 0.05, 0.6, hz + 4, 2.2, 2.6, 3);
      B.mt(MT.BOARD).box(0.2, 1.1, 8, -hw / 2 - 0.3, 4.6, hz + 4, 0x2f74e0); B.mt(MT.PLAIN).box(0.1, 0.5, 6.4, -hw / 2 - 0.45, 4.9, hz + 4, 0xf4f4f4);
      // Außenbecken: Steinrand, dampfend blaues Wasser, Holzdeck, Liegen und Sonnenschirme
      B.mt(MT.DECK).box(40, 0.3, 17, 0, 0, 9, PAL.woodL);
      B.mt(MT.STONE).box(22, 0.7, 10, -3, 0, 9.5, 0xd9d2c2);
      B.mt(MT.PLAIN).box(21, 0.1, 9, -3, 0.62, 9.5, 0x4fb4e6);
      B.box(6, 0.1, 4, -3, 0.66, 9.5, 0x7fd0f0);
      for (const x of [12, 14.2, 16.4]) { B.box(1.1, 0.35, 2.2, x, 0.3, 6, 0xf4f4f4); B.box(1.1, 0.6, 0.15, x, 0.6, 5, 0xf4f4f4, 0, -0.5); }
      for (const x of [12, 16.4]) { B.cyl(0.07, 0.07, 2.6, 4, x + 1.1, 0.3, 9.5, PAL.dark); B.cone(1.8, 0.8, 8, x + 1.1, 2.9, 9.5, x > 13 ? 0x2f74e0 : 0xf4f4f4); }
      for (const z of [3, 15]) B.box(40, 0.9, 0.12, 0, 0.3, z + 1.4, PAL.woodD);
      h = 8; break;
    }
    case 'gleitschirm': {
      // Startrampe auf Stelzen in Falllinie (+z talwärts) mit Kunstrasen, Windsack-Mast, kleine Hütte bergseitig
      const U = -8;
      for (const z of [-6, -1, 4, 8]) for (const x of [-4.5, 4.5]) B.mt(MT.BOARD).box(0.3, 2.4 - z * 0.22 - U, 0.3, x, U, z, PAL.woodD);
      const L = 18, a = Math.atan2(2.6, L);
      B.mt(MT.DECK).box(10, 0.3, L, 0, 0.9, 0, PAL.woodL, 0, a);
      B.mt(MT.PLAIN).box(9.4, 0.08, L - 0.6, 0, 1.22, 0, 0x5fae4a, 0, a);
      for (const x of [-4.9, 4.9]) B.mt(MT.BOARD).box(0.12, 0.9, L, x, 1.2, 0, PAL.wood, 0, a);
      for (let k = 0; k < 5; k++) B.mt(MT.PLAIN).box(9.4, 0.04, 0.3, 0, 1.3 + (2 - k) * 0.55, -6 + k * 3, 0xf4f4f4, 0, a);
      // Windsack (rot-weiß) und Infotafel
      B.cyl(0.09, 0.12, 8 - U, 6, 6.6, U, -2, PAL.metal);
      for (let k = 0; k < 4; k++) B.cyl(0.42 - k * 0.07, 0.48 - k * 0.07, 0.75, 8, 6.6 + 0.4 + k * 0.72, 7.2 - k * 0.1, -2, k % 2 ? 0xf4f4f4 : 0xe0522f, 0, Math.PI / 2 + 0.1);
      B.mt(MT.BOARD).box(1.6, 1.0, 0.1, -6.4, 1.6, -7, 0x6b4229); B.cyl(0.06, 0.06, 1.8 - U, 4, -6.4, U, -7, PAL.woodD);
      // Hütte für Schirme und Gurtzeug
      B.mt(MT.BOARD).box(4.2, 2.6 - U, 3.2, 0, U, -8.4, PAL.wood);
      snowRoof(B, R, 0, 2.6, -8.4, 4.2, 3.2, 1.0, 0.5, false, PAL.wood);
      doorF(B, W, 0, 0.2, -6.8, 1.0, 2.0, 0);
      h = 8; break;
    }
    case 'zipline': {
      // Startturm: vier Stahlstützen, Plattform auf 6 m mit Geländer, Dach, Seilanker auf 8 m vorn, Treppe bergseitig
      const U = -4, P = 6;
      for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) { B.mt(MT.METAL).box(0.36, P - U, 0.36, x, U, z, PAL.metalD); B.mt(MT.CONCRETE).box(0.8, 0.4, 0.8, x, 0, z, 0xbdb7ad); }
      for (const s of [-1, 1]) { B.mt(MT.METAL).box(0.1, 0.1, Math.hypot(5.2, 5), s * 2.6, 0.7, 0, PAL.metal, 0, Math.atan2(5, 5.2)); B.box(Math.hypot(5.2, 5), 0.1, 0.1, 0, 0.7, s * 2.6, PAL.metal, 0, 0, Math.atan2(5, 5.2)); }
      B.mt(MT.DECK).box(6.4, 0.3, 6.4, 0, P, 0, PAL.woodL);
      for (const [x, z, w, d] of [[-3.1, 0, 0.1, 6.2], [3.1, 0, 0.1, 6.2], [0, -3.1, 3.6, 0.1]]) { B.mt(MT.METAL).box(w, 1.1, d, x + (z ? 1.3 : 0), P + 0.3, z, PAL.metal); }
      for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) B.box(0.14, 9.2 - P, 0.14, x, P, z, PAL.metalD);
      R.box(7, 0.35, 7, 0, 9.2, 0, PAL.snow);
      B.mt(MT.METAL).box(1.2, 0.5, 1.6, 0, 7.6, 1.6, 0xd6453a); B.box(0.2, 0.2, 3.4, 0, 7.9, 0.8, PAL.dark);
      // Treppe nach hinten hinunter
      const sl = Math.hypot(P, 7), sa = Math.atan2(P, 7);
      for (const sx of [-0.7, 0.7]) B.mt(MT.METAL).box(0.1, 0.3, sl, -2.0 + sx, P / 2 - 0.1, -3.2 - 3.5, PAL.metalD, 0, -sa);
      B.mt(MT.DECK); for (let k = 0; k < 14; k++) B.box(1.4, 0.06, 0.35, -2.0, P - (k + 1) * P / 15, -3.4 - (k + 0.5) * 7 / 15, PAL.woodL);
      B.mt(MT.PLAIN).box(1.8, 0.7, 0.08, 0, P + 1.5, -3.15, 0x2f9d6a); B.box(1.2, 0.18, 0.1, 0, P + 1.7, -3.1, 0xf4f4f4);
      h = 9.5; break;
    }
    case 'zip-end': {
      // Landeturm: Portal mit Seilanker auf 4,5 m, Bremsmatten, Ausstiegspodest, kleine Kasse
      for (const x of [-2.4, 2.4]) { B.mt(MT.METAL).box(0.32, 5.2, 0.32, x, -0.5, 0, PAL.metalD); B.mt(MT.CONCRETE).box(0.8, 0.4, 0.8, x, 0, 0, 0xbdb7ad); }
      B.mt(MT.METAL).box(5.4, 0.4, 0.4, 0, 4.4, 0, PAL.metalD); B.box(1.0, 0.6, 1.2, 0, 4.0, 0, 0xd6453a);
      for (const s of [-1, 1]) B.box(0.12, 0.12, Math.hypot(4.4, 3.2), s * 2.4, 2.1, 1.6, PAL.metal, 0, Math.atan2(4.4, 3.2));
      B.mt(MT.PLAIN); for (let k = 0; k < 3; k++) B.box(2.4, 1.2, 0.5, 0, 0, -1.2 - k * 1.2, k % 2 ? 0x2f74e0 : 0xf2c230);
      B.mt(MT.DECK).box(4, 0.8, 3, 0, 0, 2.4, PAL.woodL);
      B.mt(MT.BOARD).box(2.4, 2.4, 2, 3.4, 0, 3.5, PAL.wood); R.box(3, 0.25, 2.6, 3.4, 2.4, 3.5, PAL.snow);
      W.box(1.2, 0.8, 0.1, 3.4, 1.2, 4.52, PAL.win);
      h = 5; break;
    }
    case 'aussicht': {
      // Holzturm: Pfosten mit Kreuzstreben und Riegeln, Plattform aus Bohlen, Geländer mit Pfosten und Füllung
      B.mt(MT.BOARD);
      for (const [x, z] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]]) { B.box(0.42, 5, 0.42, x, 0, z, PAL.woodD); B.mt(MT.STONE).box(0.8, 0.3, 0.8, x, 0, z, PAL.stoneD); B.mt(MT.BOARD); }
      const L = Math.hypot(7.6, 3.6), a = Math.atan2(3.6, 7.6);
      for (const s of [-1, 1]) {
        B.box(7.6, 0.24, 0.2, 0, 1.0, s * 3.8, PAL.woodD); B.box(0.2, 0.24, 7.6, s * 3.8, 1.0, 0, PAL.woodD);
        for (const d of [-1, 1]) { B.box(L, 0.16, 0.12, 0, 2.9, s * 3.86, PAL.wood, 0, 0, d * a); B.box(0.12, 0.16, L, s * 3.86, 2.9, 0, PAL.wood, 0, d * a, 0); }
      }
      for (const x of [-3, -1, 1, 3]) B.box(0.2, 0.3, 8.6, x, 4.72, 0, PAL.woodD);
      B.mt(MT.DECK).box(9.2, 0.2, 9.2, 0, 5, 0, PAL.woodL); B.mt(MT.BOARD);
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const ax = dz !== 0, gap = (dz > 0 || (dz < 0 && level >= 2)) ? 0.95 : 0; // Treppe vorn, ab Stufe 2 der Steg hinten
        for (const sg of gap ? [-1, 1] : [0]) {
          const len = gap ? 4.5 - gap : 9, c = gap ? sg * (gap + len / 2) : 0;
          const bx = (l, hh, t, y, col) => (ax ? B.box(l, hh, t, c, y, dz * 4.5, col) : B.box(t, hh, l, dx * 4.5, y, c, col));
          bx(len, 0.1, 0.18, 6.25, PAL.woodD); bx(len, 0.5, 0.06, 5.3, PAL.wood); bx(len, 0.07, 0.08, 5.95, PAL.woodD);
          for (let k = 0; k <= Math.round(len / 1.5); k++) { const p = c - len / 2 + k * len / Math.round(len / 1.5); if (ax) B.box(0.14, 1.1, 0.14, p, 5.2, dz * 4.5, PAL.woodD); else B.box(0.14, 1.1, 0.14, dx * 4.5, 5.2, p, PAL.woodD); }
        }
      }
      // Treppe mit Wangen, Stufen und Handläufen
      const sl = Math.hypot(5, 5.2), sa = Math.atan2(5.2, 5);
      for (const s of [-1, 1]) {
        B.box(0.1, 0.34, sl, s * 0.85, 2.43, 7.1, PAL.woodD, 0, sa); B.box(0.08, 0.08, sl, s * 0.85, 3.5, 7.1, PAL.woodD, 0, sa);
        for (const [y, z] of [[0, 9.5], [2.5, 7.1]]) B.box(0.1, 1.05, 0.1, s * 0.85, y + 0.1, z, PAL.woodD);
      }
      B.mt(MT.DECK); for (let k = 0; k < 13; k++) B.box(1.6, 0.07, 0.42, 0, (k + 1) * 0.4 - 0.07, 9.6 - (k + 0.5) * 5 / 13, PAL.woodL);
      // Fahne, Bank, Fernrohr auf Münzautomat, Infotafel, Abfalleimer
      B.mt(MT.PLAIN).cyl(0.06, 0.06, 2.6, 4, 3.8, 5.2, -3.8, PAL.dark); B.box(1.4, 0.9, 0.05, 4.5, 6.9, -3.8, PAL.red); B.box(1.4, 0.3, 0.06, 4.5, 7.2, -3.8, 0xf4f4f4);
      bank(B, -1.6, 2.6, Math.PI, 5.2); bank(B, -2.9, -1.0, -Math.PI / 2, 5.2);
      B.mt(MT.PLAIN).cyl(0.12, 0.14, 1.3, 8, 2.6, 5.2, 2.6, PAL.metalD); B.cyl(0.1, 0.17, 0.7, 8, 2.6, 6.5, 2.6, 0x3b4a5a, 1.2); B.cyl(0.18, 0.18, 0.06, 8, 2.6, 6.75, 2.95, 0x9fc7e8, 1.2);
      B.box(0.5, 0.5, 0.4, 2.1, 5.2, 2.6, 0x2b2b33);
      B.mt(MT.BOARD).box(1.8, 0.8, 0.1, -3.4, 6.2, -4.3, 0x6b4229, 1.0); B.mt(MT.PLAIN).box(1.5, 0.55, 0.03, -3.4, 6.32, -4.24, 0xf2ede0, 1.0);
      B.cyl(0.22, 0.18, 0.7, 8, 3.6, 5.2, 0.2, 0x2f6a4a);
      h = 8; break;
    }
  }
  if (level > 1) h = Math.max(h, levelExtras(type, level, B, R, W, lights));
  SPOTS = spots0;
  return { body: B.build(), roof: R.empty ? null : R.build(), win: W.empty ? null : W.build(), lights, h, spots };
}

// Sichtbare Erweiterungen der Ausbaustufen (innerhalb der Grundfläche)
function levelExtras(type, lv, B, R, W, lights) {
  const d = BUILDINGS[type];
  const umb = (x, z, c) => { B.cyl(0.08, 0.08, 3, 4, x, 0.4, z, PAL.dark); B.cone(2.2, 1, 8, x, 3, z, c); B.box(1.4, 0.7, 1, x, 0.4, z, PAL.woodD); };
  const flowers = (x0, x1, y, z) => { for (let x = x0; x <= x1; x += 0.8) B.sphere(0.32, x, y, z, [0xd6453a, 0xff7aa8, 0xd6453a][Math.round(x * 3) % 3], 0.8, 6); };
  const flag = (x, z, c, h = 7) => { B.cyl(0.06, 0.06, h, 4, x, 0, z, PAL.metal); B.box(1.6, 1, 0.05, x + 0.8, h - 1.2, z, c); };
  let h = 0;
  switch (type) {
    case 'alm':
      // Stufe 2: Schaukäserei als Anbau, zwei Tische mit Schirm auf der Wiese, Fahne
      B.mt(MT.PLASTER).box(4.2, 2.6, 4.2, 6.2, 0, -3.8, 0xf1ebe0);
      snowRoof(B, R, 6.2, 2.6, -3.8, 4.2, 4.2, 1.2, 0.6, false, 0x7d5232);
      winF(B, W, lights, 6.2, 0.9, -1.7, 1.6, 1.1, 0, { frame: 0x5a3620, shutter: 0x9c2b25 });
      B.mt(MT.BOARD).box(2.6, 0.5, 0.1, 6.2, 2.15, -1.62, 0x4a2f1c); B.mt(MT.PLAIN).box(2.2, 0.08, 0.04, 6.2, 2.36, -1.56, 0xe8d6a8);
      for (const [x, z] of [[4.6, -1.5], [7.8, -1.5]]) B.cyl(0.36, 0.36, 0.25, 12, x, 0, z, 0xe9b949);
      tableSet(B, -5.1, 6.2, 0, PAL.red, 0); tableSet(B, 1.9, 6.2, 0, 0xf2f2f2, 0);
      flag(8.3, 6.2, PAL.red, 6);
      h = 7.8; break;
    case 'huette':
      // Stufe 2: Sonnenschirme, Lichterkette; Stufe 3: Wintergarten und Fahne
      tableSet(B, -2.6, 5.1, 0, PAL.red, 1.0); tableSet(B, 2.6, 5.1, 0, 0xf2f2f2, 1.0);
      for (let k = 0; k < 10; k++) W.sphere(0.1, -5 + k * 1.1, 3.35 - Math.sin(k / 9 * Math.PI) * 0.35, 6.15, [0xffd84a, 0xffb347, 0xfff0a0][k % 3], 1, 5);
      lights.push([0, 3, 6.4, 9]);
      if (lv >= 3) {
        B.mt(MT.STONE).box(3.4, 1.0, 5.6, -6.6, 0, 0, PAL.stone);
        W.box(3.2, 2.5, 5.4, -6.6, 1.0, 0, 0xbfd8ee);
        for (const z of [-2.6, -0.9, 0.9, 2.6]) B.mt(MT.PLAIN).box(0.12, 2.5, 0.12, -5.0, 1.0, z, 0x3b3b44);
        R.mt(MT.ROOF).box(3.9, 0.35, 6.0, -6.6, 3.5, 0, PAL.snow); R.mt(MT.PLAIN);
        lights.push([-6.6, 2.2, 0, 10]); flag(5.8, 5.6, PAL.red, 7);
      }
      h = 10; break;
    case 'restaurant':
      // Stufe 2: Wintergarten seitlich; Stufe 3: gläserner Panoramaturm
      B.mt(MT.STONE).box(4.4, 0.8, 8, 11.8, 0, -3.5, PAL.stone);
      W.box(4.2, 2.6, 7.8, 11.8, 0.8, -3.5, 0xbfd8ee);
      for (const z of [-7.3, -4.7, -2.3, 0.3]) B.mt(MT.PLAIN).box(0.14, 2.6, 0.14, 13.85, 0.8, z, 0x3b3b44);
      R.mt(MT.ROOF).box(4.9, 0.4, 8.5, 11.8, 3.4, -3.5, PAL.snow); R.mt(MT.PLAIN);
      lights.push([13.6, 2, -3.5, 10]);
      if (lv >= 3) {
        B.mt(MT.CONCRETE).box(5.5, 6.5, 5.5, -11.6, 0, -6.5, 0xc9c5be);
        W.box(5.3, 3.0, 5.3, -11.6, 6.5, -6.5, 0xbfd8ee);
        R.mt(MT.ROOF).box(6.2, 0.45, 6.2, -11.6, 9.5, -6.5, PAL.snow); R.mt(MT.PLAIN);
        lights.push([-11.6, 8, -3.7, 12]); flag(-14, -3.5, PAL.red, 13);
      }
      h = lv >= 3 ? 14 : 12; break;
    case 'kiosk':
      B.mt(MT.DECK).box(5, 0.12, 2, 0, 0, 2.6, PAL.woodL);
      for (const x of [-1.8, 1.8]) tableSet(B, x, 2.7, Math.PI / 2, null, 0.12);
      if (lv >= 3) { R.mt(MT.SNOW).sphere(2.0, 0, 0, -2.8, 0xf4f7fb, 0.75, 12); R.mt(MT.PLAIN); B.box(0.9, 1.3, 0.4, 0, 0, -1.0, 0x9ab0c8); lights.push([0, 1.2, -0.8, 6]); }
      h = 4; break;
    case 'schirmbar': h = lv >= 3 ? 14.5 : 11.5; break; // alle Stufen stecken im Grundmodell
    case 'gaudialm': h = 14; break; // Partyzelt steckt im Grundmodell
    case 'parkplatz':
      for (const [x, z] of [[-19.4, -14.3], [19.4, 14.3], [-19.4, 14.3], [19.4, -14.3]]) {
        B.cyl(0.07, 0.1, 6, 5, x, 0.25, z, PAL.metal); B.box(1.3, 0.08, 0.1, x - Math.sign(x) * 0.6, 6.2, z, PAL.metal);
        B.box(0.7, 0.12, 0.36, x - Math.sign(x) * 1.1, 6.1, z, PAL.metalD); W.box(0.6, 0.06, 0.28, x - Math.sign(x) * 1.1, 6.04, z, 0xfff6cc); lights.push([x - Math.sign(x) * 1.1, 6, z, 10]);
      }
      if (lv >= 3) {
        // Parkhaus: offene Decks mit Brüstungen, Stützenraster, Rampen an der Seite, Treppenturm mit Glasband
        const fl = lv >= 4 ? 5 : 3, top = 3 + (fl - 1) * 3.2, cc = [PAL.red, 0x2f74e0, PAL.yellow, 0xe8e8e8, PAL.dark, 0x2f9d6a];
        B.mt(MT.CONCRETE);
        for (let k = 0; k < 6; k++) for (const z of [-11.7, 11.7]) B.box(0.6, top, 0.6, -14.6 + k * 5.84, 0.25, z, 0x7a7874);
        for (const x of [-14.6, 14.6]) B.box(0.6, top, 0.6, x, 0.25, 0, 0x7a7874);
        for (let f = 0; f < fl; f++) {
          const y = 3 + f * 3.2, last = f === fl - 1;
          B.box(30, 0.4, 24, 0, y, 0, 0x9a9894);
          for (const s of [-1, 1]) { B.box(30.3, 1.05, 0.22, 0, y - 0.1, s * 12.05, 0xd2d0cb); B.box(0.22, 1.05, last ? 24 : 24, -15.05, y - 0.1, 0, 0xd2d0cb); }
          B.box(0.22, 1.05, 8, 15.05, y - 0.1, -8, 0xd2d0cb); B.box(0.22, 1.05, 8, 15.05, y - 0.1, 8, 0xd2d0cb);
          B.box(30.3, 0.07, 0.3, 0, y + 0.95, 12.05, 0x5a5854); B.box(30.3, 0.07, 0.3, 0, y + 0.95, -12.05, 0x5a5854);
          if (!last) { B.mt(MT.PLAIN); for (let k = 0; k < 6; k++) parkAuto(B, null, -12 + k * 4.6, y + 0.4, (k % 2 ? 1 : -1) * 8.4, cc[(k + f) % 6], k % 2 ? Math.PI : 0, false, true); B.mt(MT.CONCRETE); }
          // Rampe von der Ebene darunter, abwechselnd steigend
          const y0 = f ? y - 3.2 + 0.4 : 0.25, y1 = y + 0.4, d = f % 2 ? -1 : 1;
          B.box(3.2, 0.3, Math.hypot(14, y1 - y0), 16.8, (y0 + y1) / 2 - 0.3, 0, 0x8a8884, 0, d * Math.atan2(y1 - y0, 14));
          B.box(0.18, 0.8, Math.hypot(14, y1 - y0), 18.4, (y0 + y1) / 2, 0, 0xd2d0cb, 0, d * Math.atan2(y1 - y0, 14));
        }
        for (const z of [-7.2, 7.2]) B.box(0.5, top + 0.4, 0.5, 18.3, 0.25, z, 0x7a7874);
        R.mt(MT.SNOW).box(29.6, 0.14, 23.6, 0, top + 0.4, 0, PAL.snow); R.mt(MT.PLAIN);
        B.mt(MT.PLAIN);
        for (let k = 0; k < 4; k++) parkAuto(B, R, -9 + k * 6, top + 0.5, k % 2 ? 7.5 : -7.5, cc[(k * 2 + 1) % 6], 0, k === 1, true);
        // Einfahrt: Höhenbegrenzung
        B.box(0.14, 2.6, 0.14, 15.4, 0.25, -3.6, 0xf2c230); B.box(0.14, 2.6, 0.14, 15.4, 0.25, 3.6, 0xf2c230); B.box(0.14, 0.3, 7.3, 15.4, 2.6, 0, 0xf2c230); for (let k = 0; k < 4; k++) B.box(0.15, 0.31, 0.7, 15.4, 2.6, -2.7 + k * 1.8, PAL.dark);
        // Treppenturm mit Glasband, Tür und „P“; Großparkhaus: höher, mit Leuchttafel
        const th2 = top + (lv >= 4 ? 4.5 : 3.2);
        B.mt(MT.PLASTER).box(3.4, th2, 3.4, -16.9, 0.25, -10.2, 0xb9b6b0); B.mt(MT.PLAIN);
        B.box(3.8, 0.25, 3.8, -16.9, th2 + 0.25, -10.2, 0x5a5854); R.mt(MT.SNOW).box(3.6, 0.12, 3.6, -16.9, th2 + 0.5, -10.2, PAL.snow); R.mt(MT.PLAIN);
        W.box(1.3, th2 - 3.2, 0.08, -16.9, 2.9, -8.47, 0xbfd9ee); for (let y = 2.9 + 3.2; y < th2 - 0.5; y += 3.2) B.box(1.4, 0.14, 0.1, -16.9, y, -8.45, 0x5a5854);
        B.box(1.1, 2.1, 0.08, -16.9, 0.25, -8.47, 0x3b4a5a); B.box(1.7, 0.1, 0.9, -16.9, 2.45, -8.1, 0x5a5854);
        (lv >= 4 ? W : B).box(2.2, 2.2, 0.1, -18.63, th2 - 2.9, -10.2, 0x2f74e0, Math.PI / 2);
        for (const [dz, dy, w2, h2] of [[-0.4, 0.4, 0.28, 1.4], [0.02, 1.52, 0.9, 0.28], [0.02, 0.96, 0.9, 0.28], [0.4, 1.1, 0.28, 0.6]]) B.box(0.05, h2, w2, -18.7, th2 - 2.9 + dy, -10.2 + dz, 0xffffff);
        lights.push([-16.9, 2.5, -7.6, 8], [15.4, 2.4, 0, 10]);
      } else {
        // Großparkplatz: mittlere Stellplatzreihe
        for (let i = 0; i <= 8; i++) B.box(0.16, 0.03, 5.4, -16 + i * 4, 0.255, 0, 0xf4f4f4);
        for (let k = 0; k < 5; k++) parkAuto(B, R, -14 + k * 8 - (k % 2) * 4, 0.25, 0.2, [0xf07c28, 0x18a0b8, 0xe8e8e8, PAL.red, 0x2f74e0][k], k % 2 ? Math.PI : 0, k === 2);
      }
      h = lv >= 4 ? 21 : lv >= 3 ? 13 : 7; break;
    case 'hotel': case 'resort':
      // zusätzliche Geschosse sind im Grundmodell (je Stufe); Stufe 2: Dachterrasse mit Liegen, Stufe 3: Wellness mit Außenpool
      B.mt(MT.DECK).box(9, 0.12, 5, -7.5, 3.0, 9.0, PAL.woodL);
      for (let k = 0; k < 3; k++) { B.box(0.9, 0.35, 2.0, -10.5 + k * 2.4, 3.12, 9.2, PAL.woodL); B.box(0.9, 0.45, 0.16, -10.5 + k * 2.4, 3.5, 8.24, PAL.wood); }
      B.cyl(1.5, 1.5, 0.12, 14, -3.0, 3.12, 9.2, 0x2f74e0);
      B.mt(MT.PLAIN);
      if (lv >= 3) {
        B.mt(MT.STONE).box(9, 0.8, 7, -8.5, 0, 11, PAL.stone); W.box(8, 0.2, 6, -8.5, 0.6, 11, 0x4fb4e6);
        B.mt(MT.PLAIN); for (let k = 0; k < 4; k++) B.box(0.5, 0.3, 1.8, -11.5 + k * 1.8, 0.8, 15, 0xffffff);
        flag(-12.6, 8.2, 0xe8c66a, 20); flag(12.6, 8.2, 0x7a1f24, 20); lights.push([-8.5, 1.5, 11, 12]);
      }
      return 0;
    case 'verleih': case 'skischule': case 'bikeshop':
      B.mt(type === 'skischule' ? MT.PLASTER : MT.LOG).box(4, 3, 4.5, 7.4, 0.3, -1, type === 'skischule' ? 0xf0e6cc : PAL.wood);
      R.mt(MT.ROOF).box(4.6, 0.35, 5.1, 7.4, 3.3, -1, PAL.snow); R.mt(MT.PLAIN);
      winF(B, W, lights, 9.4, 1.2, -1, 1.6, 1.4, 2, {});
      if (lv >= 3) { flag(-6.5, 5.5, type === 'skischule' ? 0x2f74e0 : PAL.red); B.mt(MT.PLAIN).box(5, 1.2, 0.2, -7.6, 2.0, 2, 0xf2b134); }
      h = 9; break;
    case 'rettung':
      B.box(3, 0.8, 1.2, 4.5, 0, 6.3, PAL.red); B.box(1.2, 0.8, 0.8, 4.5, 0.8, 6.0, PAL.dark);
      if (lv >= 3) {
        B.cyl(5, 5, 0.3, 20, -1, 0, -2, 0x9a9894); B.box(2.4, 0.05, 0.4, -1, 0.31, -2, 0xffffff); B.box(0.4, 0.05, 2.4, -1.8, 0.31, -2, 0xffffff); B.box(0.4, 0.05, 2.4, -0.2, 0.31, -2, 0xffffff);
        B.box(4, 1.8, 1.8, -1, 0.9, -2, PAL.red); B.box(1.6, 1.2, 1.6, 0.6, 1.1, -2, 0xcfe7ff); B.box(3.6, 0.3, 0.4, -3.8, 2, -2, PAL.red);
        B.box(9, 0.06, 0.4, -1, 3.1, -2, PAL.dark); B.box(0.4, 0.06, 9, -1, 3.1, -2, PAL.dark);
      }
      h = 9; break;
    case 'kanone':
      // Stufe 2: Schlauchtrommel und zweiter Anschluss; Stufe 3: beheizter Steuerkasten und Warnleuchte
      B.add(new THREE.CylinderGeometry(1.1, 1.0, 0.5, 14, 1, true), 0xd9a51f, B.mat(1.32, 8.33, 0, 0, 0, -1.2)); // zweiter Düsenkranz
      B.mt(MT.PLAIN).cyl(0.55, 0.55, 0.5, 10, 1.35, 0.35, -0.9, 0xd9a51f, 0, Math.PI / 2);
      B.box(0.5, 0.45, 0.4, -1.35, 0.5, -0.7, 0x3b4a5a);
      if (lv >= 3) {
        B.cyl(0.06, 0.06, 3, 4, -0.4, 7.5, 0.4, PAL.metal); B.sphere(0.2, -0.4, 10.6, 0.4, PAL.red);
        B.box(0.8, 1.0, 0.6, -1.35, 0.1, 0.9, 0x4a5a6a); B.box(0.6, 0.08, 0.02, -1.35, 0.85, 1.22, 0x9fe8ff);
        B.box(0.9, 0.1, 0.6, -1.35, 1.1, 0.9, PAL.snow);
      }
      h = 11; break;
    case 'pistenraupe':
      B.box(5, 5.4, 10, -9.8, 0, -1.5, 0x9aa4ae); R.box(5.6, 0.4, 10.6, -9.8, 5.4, -1.5, PAL.snow);
      if (lv >= 3) { B.cyl(1.2, 1.2, 4, 12, 9, 0, -5, 0xd6453a, Math.PI / 2); addCat(B, -9.8, 0, 6.5, 0.3); }
      h = 8; break;
    case 'flutlicht':
      // Stufe 2: zwei weitere Scheinwerfer und Verteilerkasten; Stufe 3: zweiter Mast
      for (let i = 0; i < 2; i++) W.box(0.9, 0.8, 0.15, -1.1 + i * 2.2, 18.6, 0.32, 0xfff6cc);
      B.box(3.4, 1.2, 0.6, 0, 18.4, 0, 0xdddddd);
      B.mt(MT.PLAIN).box(1.0, 1.4, 0.7, -2.2, 0, 0.6, 0x8a939e); B.box(0.7, 0.1, 0.02, -2.2, 1.0, 0.96, 0x2b2b33);
      B.mt(MT.PLAIN);
      if (lv >= 3) {
        B.cyl(0.14, 0.22, 14, 6, 4.2, 0.2, -1.2, PAL.metal); B.box(2.6, 0.9, 0.5, 4.2, 13.6, -1.2, 0xdddddd);
        for (let i = 0; i < 2; i++) W.box(0.8, 0.7, 0.12, 3.5 + i * 1.4, 13.75, -0.92, 0xfff6cc);
        lights.push([4.2, 14.4, -0.6, 10]);
      }
      h = 20; break;
    case 'teich':
      // Stufe 2: zweiter Steg mit Geländer, Bojen und Tretboot
      for (let k = 0; k < 5; k++) B.box(0.8, 0.8, 0.8, -12 + k * 6, 0, -16.5, PAL.stoneD);
      B.box(3, 0.5, 1.3, -6, 1.3, 4, PAL.red); // Boot
      B.mt(MT.DECK).box(1.4, 0.2, 9, -14, 2.3, -6, PAL.woodL);
      for (const s2 of [-1, 1]) { B.box(0.07, 0.95, 9, -14 + s2 * 0.62, 2.5, -6, PAL.wood); B.box(0.11, 0.09, 9, -14 + s2 * 0.62, 3.42, -6, PAL.woodD); }
      for (let k = 0; k < 5; k++) B.cyl(0.22, 0.22, 0.5, 8, -14 + (k % 2) * 0.8, 2.5, 8.5 - k * 0.05, [PAL.red, 0xf2c230][k % 2]);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; B.sphere(0.3, Math.cos(a) * 13, 2.35, Math.sin(a) * 9.5, k % 2 ? PAL.red : 0xf2f2f2, 1, 6); }
      B.mt(MT.PLAIN);
      if (lv >= 3) {
        B.box(9, 4.5, 7, 0, 0, 20.5, PAL.cream); R.roof(9, 7, 2, 0, 4.5, 20.5, PAL.snow, 0, 0.5); W.box(5, 1.2, 0.2, 0, 2.5, 24.05, PAL.win);
        B.cyl(0.45, 0.45, 12, 8, 0, 0.6, 13, PAL.metalD, Math.PI / 2); lights.push([0, 3, 25, 6]);
      }
      h = 6; break;
    case 'sprengmast':
      // Stufe 2: Druckflasche und Kabelkanal; Stufe 3: zweiter Mast mit Schutznetz
      B.box(1.4, 1.8, 1, -1.1, 0.8, 0.9, 0x5f6873); B.cyl(0.05, 0.05, 3.5, 3, -1.1, 2.6, 0.9, PAL.dark);
      B.mt(MT.PLAIN).cyl(0.3, 0.3, 1.5, 10, 1.5, 0, 1.1, 0x2f6a9a); B.cyl(0.1, 0.1, 0.25, 8, 1.5, 1.5, 1.1, PAL.metalD);
      B.box(0.3, 0.12, 3.0, 0.9, 0.1, -0.8, 0x3b4a5a, 0.5);
      if (lv >= 3) {
        B.cyl(0.3, 0.4, 6.4, 8, -4.4, 0, -0.6, PAL.metalD);
        B.mt(MT.PLAIN).box(3.6, 2.4, 0.06, -4.4, 3.4, 1.4, 0xd0d4da, 0.2); B.box(0.06, 2.4, 3.6, -3.0, 3.4, -0.6, 0xd0d4da);
        B.mt(MT.PLAIN);
      }
      h = 9; break;
    case 'funpark':
      B.mt(MT.SNOW).ext([[-3.5, 0], [-2.4, 0.27], [-1.3, 1.0], [-0.3, 2.25], [0.4, 3.4], [1.6, 3.4], [2.4, 2.0], [3.5, 0]], 4.5, 0xffffff, 'x', 10.4, 0, -14); B.mt(MT.PLAIN).box(4.5, 0.06, 0.25, 10.4, 3.4, -13.5, 0x2f9d6a);
      B.box(0.2, 0.2, 8, -9, 1.3, -3, PAL.metal); for (const z of [-6.5, 0.5]) B.box(0.18, 1.3, 0.18, -9, 0, z, PAL.metalD);
      if (lv >= 3) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 5 * Math.PI / 2; B.box(14, 0.6, 1.6, 0, 4.5 - Math.cos(a) * 4.5, 10 + s * (6 - Math.sin(a) * 4.5), 0xf4f7fb, 0, s * a); }
      h = 7; break;
    case 'spielplatz':
      // Erlebnisspielplatz: hoher Kletterturm mit Leiter, Kletternetz, Dach und Wimpel
      B.mt(MT.BOARD);
      for (const [x, z] of [[-8.7, -2.0], [-6.5, -2.0], [-8.7, 0.2], [-6.5, 0.2]]) B.box(0.22, 7.0, 0.22, x, 0, z, PAL.wood);
      for (const y of [2.6, 4.9]) { B.mt(MT.DECK).box(2.5, 0.14, 2.5, -7.6, y, -0.9, PAL.woodL); B.mt(MT.BOARD); for (const s of [-1, 1]) { B.box(2.3, 0.75, 0.06, -7.6, y + 0.2, -0.9 + s * 1.13, PAL.woodL); B.box(0.06, 0.75, 2.3, -7.6 + s * 1.13, y + 0.2, -0.9, PAL.woodL); } }
      R.mt(MT.ROOF).roof(2.9, 2.9, 1.4, -7.6, 7.0, -0.9, PAL.snow, 0, 0.3, 0.2); R.mt(MT.PLAIN); B.prism(2.7, 2.7, 1.35, -7.6, 7.0, -0.9, 0x2f9d6a);
      leiter(B, -7.6, 0, 0.45, 5.0, 0);
      B.mt(MT.PLAIN);
      // Kletterrampe mit Sprossen zum ersten Podest
      B.mt(MT.BOARD).box(0.08, 3.3, 1.7, -5.45, 0, -0.9, 0xc9a56b, 0, 0, 0.62);
      for (let k = 1; k <= 5; k++) B.box(0.08, 0.08, 1.7, -4.5 - k * 0.32 + 0.06, k * 0.45, -0.9, PAL.woodD);
      B.mt(MT.PLAIN);
      B.cyl(0.04, 0.04, 1.6, 4, -7.6, 8.4, -0.9, PAL.metal); B.box(0.9, 0.5, 0.04, -7.15, 9.4, -0.9, PAL.yellow);
      if (lv >= 3) {
        // Wasserspielpark: Becken mit Steinrand, Wasserpilz, Pumpe und Trittsteine
        B.mt(MT.STONE).box(6.4, 0.4, 4.6, 6.2, 0, 5.3, 0xd9d2c2); B.mt(MT.PLAIN).box(5.6, 0.06, 3.8, 6.2, 0.38, 5.3, 0x4fb4e6);
        B.cyl(0.16, 0.2, 1.9, 6, 7.4, 0.4, 5.6, 0xf2b134); B.cone(1.2, 0.5, 10, 7.4, 2.3, 5.6, PAL.red); B.cyl(0.03, 0.9, 1.5, 8, 7.4, 0.8, 5.6, 0xbfe6f7);
        B.box(0.2, 1.1, 0.2, 4.2, 0.4, 4.2, 0x2f74e0); B.box(0.7, 0.08, 0.08, 4.5, 1.4, 4.2, PAL.metalD, 0, 0, -0.4); B.box(0.5, 0.1, 0.1, 4.5, 1.05, 4.2, 0x2f74e0);
        B.mt(MT.STONE); for (let k = 0; k < 3; k++) B.cyl(0.32, 0.36, 0.16, 6, 4.4 + k * 0.9, 0.4, 6.4 - (k % 2) * 0.5, 0xa8a6a2);
        B.mt(MT.PLAIN);
      }
      h = 10; break;
    case 'therme':
      // Stufe 2: Saunahütte aus Holz mit Kamin; Stufe 3: großes Außenbecken mit Wasserrutsche
      B.mt(MT.LOG).box(7, 3, 5.5, 21, 0, -12, PAL.wood);
      snowRoof(B, R, 21, 3, -12, 7, 5.5, 1.6, 0.6, true, PAL.wood);
      B.mt(MT.STONE).box(0.8, 3.2, 0.8, 23, 3, -13, PAL.stoneD);
      W.box(1.2, 0.9, 0.1, 21, 1.4, -9.2, 0xffb347); lights.push([21, 1.6, -8.4, 4]);
      B.mt(MT.STONE).box(3, 0.5, 3, 21, 0, -6.6, 0xd9d2c2); B.mt(MT.PLAIN).box(2.6, 0.08, 2.6, 21, 0.45, -6.6, 0x4fb4e6);
      h = 8;
      if (lv >= 3) {
        B.mt(MT.STONE).box(12, 0.7, 8, 16, 0, 15, 0xd9d2c2); B.mt(MT.PLAIN).box(11, 0.1, 7, 16, 0.62, 15, 0x4fb4e6);
        for (const [x, z] of [[-17, 4], [-15, 4], [-17, 6.4], [-15, 6.4]]) B.mt(MT.METAL).box(0.2, 6, 0.2, x, 0, z, PAL.metalD);
        B.mt(MT.DECK).box(2.6, 0.2, 2.8, -16, 6, 5.2, PAL.woodL);
        for (let k = 0; k < 8; k++) B.mt(MT.PLAIN).box(1.3, 0.5, 2.1, -16 + Math.sin(k * 0.8) * 3, 5.6 - k * 0.68, 7 + k * 1.2, 0xf2c230, k * 0.8);
        h = 8;
      }
      break;
    case 'gleitschirm':
      // Tandem-Flugschule: zweiter Windsack, Packplatz mit Schirmen, Fahne
      B.mt(MT.PLAIN); for (const [x, z, c] of [[-6, 2, 0xd6453a], [-6, 5.5, 0x2f74e0]]) { B.box(3, 0.12, 1.4, x, 0.2, z, c); B.box(3, 0.4, 0.5, x, 0.32, z - 0.4, c); }
      flag(-7.2, -4, 0x2f74e0, 7);
      h = 8; break;
    case 'zipline':
      // Doppel-Zip-Line: zweiter Seilanker; Flying Fox XXL: höhere Plattform mit Fahne
      B.mt(MT.METAL).box(1.2, 0.5, 1.6, 0, 7.6, 1.6, 0x2f74e0);
      if (lv >= 3) { flag(-3.2, -3.2, PAL.red, 11); B.box(6.6, 0.6, 0.12, 0, 9.6, 3.3, 0xf2c230); }
      h = lv >= 3 ? 11 : 9.5; break;
    case 'aussicht':
      // Glassteg: Stahlrahmen, Glasboden, Geländer mit Pfosten und Glasfüllung, Zugstreben zum Turm
      B.box(1.9, 0.14, 8.4, 0, 4.98, -8.6, 0x4f5864); W.box(1.6, 0.05, 8, 0, 5.14, -8.6, 0xcfe7ff);
      for (const s of [-1, 1]) {
        B.box(0.08, 0.08, 8.4, s * 0.92, 6.25, -8.6, PAL.metal); B.box(0.03, 0.8, 8.2, s * 0.92, 5.3, -8.6, 0xa9d3ee);
        for (let k = 0; k <= 4; k++) B.box(0.08, 1.15, 0.08, s * 0.92, 5.12, -4.5 - k * 2.05, PAL.metalD);
        B.box(0.07, 0.07, 9.2, s * 0.92, 2.7, -8.3, PAL.metalD, 0, -0.52);
      }
      B.box(1.9, 1.15, 0.05, 0, 5.12, -12.78, 0xa9d3ee); B.box(1.9, 0.08, 0.08, 0, 6.25, -12.78, PAL.metal);
      if (lv >= 3) { B.cyl(0.25, 0.25, 9, 6, 0, 0, -13, PAL.metalD); B.cyl(0.03, 0.03, 9, 3, 0, 9, -13, PAL.dark, 1.2); flag(4, 4, PAL.red, 10); }
      h = 10; break;
  }
  return h;
}

// Baustelle: Zaun, Kran, Bagger, Material (Ursprung = Mitte, Größe r)
function makeSite(r) {
  const B = new GB();
  const n = Math.max(6, Math.round(r * 0.9));
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    B.box(0.15, 1.2, 0.15, x, 0, z, 0xf07c28);
    const a2 = (i + 1) / n * Math.PI * 2, x2 = Math.cos(a2) * r, z2 = Math.sin(a2) * r;
    const L = Math.hypot(x2 - x, z2 - z);
    B.box(L, 0.35, 0.06, (x + x2) / 2, 0.75, (z + z2) / 2, i % 2 ? 0xffffff : 0xd6453a, -Math.atan2(z2 - z, x2 - x));
  }
  // Kran
  const ch = Math.max(14, r * 1.4);
  B.box(1, ch, 1, r * 0.55, 0, -r * 0.5, 0xf2c230);
  B.box(r * 1.4, 0.8, 0.8, r * 0.3, ch, -r * 0.5, 0xf2c230);
  B.box(3, 1.4, 1.4, r * 0.55 + 3, ch - 1.4, -r * 0.5, 0x7a7874);
  B.box(0.08, ch * 0.5, 0.08, -r * 0.2, ch * 0.5, -r * 0.5, PAL.dark);
  // Bagger
  B.box(3, 1.2, 2, -r * 0.5, 0, r * 0.35, PAL.dark); B.box(2.6, 1.6, 2, -r * 0.5, 1.2, r * 0.35, 0xf2b134);
  B.box(3.2, 0.4, 0.4, -r * 0.5 + 2.6, 2.6, r * 0.35, 0xf2b134, 0, 0, -0.5);
  // Material
  B.add(new THREE.ConeGeometry(2.2, 1.6, 7), 0xb59a72, B.mat(r * 0.3, 0.8, r * 0.45));
  for (let k = 0; k < 3; k++) B.box(4, 0.3, 0.5, -r * 0.1, 0.3 * k, -r * 0.1 + k * 0.6, PAL.woodL);
  return B.build();
}

// Pistenraupe (Bug nach +z): Ketten mit Stegen und Laufrädern, Kabine, Räumschild, Fräse mit Glättbrett
let _catGeo = null;
function catLocal() {
  if (_catGeo) return _catGeo;
  const C = new GB(), red = 0xd6453a, redL = 0xe8574b, dk = 0x26282e, steel = 0xc9ced4;
  for (const sx of [-1, 1]) {
    const x = sx * 1.6;
    C.ext([[-2.3, 0.28], [-2.05, 0.02], [2.0, 0.02], [2.35, 0.4], [2.2, 0.85], [1.9, 1.0], [-2.0, 1.0], [-2.3, 0.75]], 1.5, dk, 'x', x, 0, 0);
    for (let k = 0; k < 11; k++) C.box(1.56, 0.07, 0.12, x, 1.0, -1.9 + k * 0.38, 0x4a4d55);
    for (let k = 0; k < 5; k++) hcyl(C, 0.3, 0.1, x + sx * 0.73, 0.42, -1.7 + k * 0.85, 0x8f98a2, 'x', 10);
  }
  C.box(1.9, 0.7, 4.2, 0, 0.4, 0, 0x3a3d45);
  // Aufbau mit Motorhaube, Kabine mit schräger Frontscheibe
  C.ext([[-2.25, 1.05], [2.15, 1.05], [2.15, 1.55], [-0.1, 1.55], [-0.1, 2.15], [-1.6, 2.15], [-2.25, 1.7]], 3.2, red, 'x');
  C.ext([[0, 1.55], [2.1, 1.55], [1.78, 3.25], [0, 3.25]], 2.5, 0x35485a, 'x');
  C.box(2.7, 0.14, 2.0, 0, 3.25, 0.85, red); C.box(2.54, 1.7, 0.1, 0, 1.55, 0.95, redL); C.box(2.54, 0.5, 2.0, 0, 1.55, 1.02, redL);
  for (const s of [-1, 1]) {
    C.box(0.12, 1.7, 0.12, s * 1.22, 1.55, 0.04, redL); C.box(0.11, 1.73, 0.11, s * 1.22, 1.535, 1.94, redL, 0, -0.186);
    C.box(0.35, 0.05, 0.05, s * 1.4, 2.75, 1.9, dk); C.box(0.08, 0.4, 0.25, s * 1.58, 2.4, 1.9, dk);
  }
  for (const x of [-0.9, -0.3, 0.3, 0.9]) C.box(0.22, 0.16, 0.14, x, 3.39, 1.7, 0xfff3c4);
  C.cyl(0.1, 0.1, 0.18, 8, 0.9, 3.39, 0.25, 0xf29a1f);
  C.box(2.4, 0.45, 0.06, 0, 1.15, -2.26, dk); C.box(1.6, 0.04, 0.9, 0, 2.15, -0.9, dk); C.cyl(0.09, 0.09, 1.1, 8, -1.2, 2.15, -0.5, 0x55595f);
  C.box(3.22, 0.16, 1.5, 0, 1.25, -1.2, 0xf4f4f4);
  // Räumschild (gewölbt) mit Seitenflügeln am Schubrahmen
  C.ext([[2.75, 0.05], [3.05, 0.3], [3.12, 0.75], [3.02, 1.2], [2.8, 1.42], [2.72, 1.4], [2.92, 1.15], [3.0, 0.75], [2.94, 0.35], [2.7, 0.12]], 5.0, steel, 'x');
  for (const s of [-1, 1]) { C.box(0.08, 1.3, 0.5, s * 2.5, 0.08, 2.85, steel); C.box(0.18, 0.18, 0.9, s * 0.9, 0.6, 2.4, dk); }
  C.box(2.2, 0.3, 0.15, 0, 0.55, 2.72, dk); C.box(5.0, 0.08, 0.1, 0, 1.4, 2.76, red);
  for (const s of [-1, 1]) C.tube([[s * 0.6, 0.8, 2.0], [s * 0.6, 1.05, 2.98]], 0.07, dk); // Hubarme zum Räumschild
  // Fräse mit Glättbrett am Heck
  for (const s of [-1, 1]) C.box(0.16, 0.16, 0.7, s * 1.0, 0.7, -2.5, dk);
  hcyl(C, 0.34, 4.6, 0, 0.4, -2.75, 0xb8382e, 'x', 10);
  C.box(4.7, 0.06, 0.6, 0, 0.1, -3.2, 0x2c2c34, 0, 0.14); C.box(4.7, 0.1, 0.08, 0, 0.16, -3.48, 0xf2c230);
  return (_catGeo = C.build());
}
function addCat(B, x, y, z, ry) { B.merge(catLocal(), B.mat(x, y, z, ry)); }
function makeCat() { return catLocal(); }

// ---------- Details am Wohnhaus ----------
// Fallrohr an der Fassade: lotrechtes Rohr mit Bogen zur Traufe
function fallrohr(B, x, z, y0, y1) {
  B.mt(MT.PLAIN).cyl(0.09, 0.09, y1 - y0, 5, x, y0, z, PAL.metal);
  hcyl(B, 0.09, 0.45, x, y1, z + 0.22, PAL.metal, 'z');
}
// Holzstoß auf einer Palette mit Bretterabdeckung (b = Breite entlang x)
function holzstoss(B, R, x, z, b) {
  B.mt(MT.BOARD).box(b + 0.2, 0.12, 0.92, x, 0, z, PAL.woodD);
  B.mt(MT.LOG);
  for (let r = 0; r < 3; r++) {
    const n = r === 1 ? Math.max(2, Math.round(b / 0.31) - 1) : Math.max(2, Math.round(b / 0.31));
    for (let i = 0; i < n; i++) hcyl(B, 0.15, 0.8, x + (i - (n - 1) / 2) * 0.31, 0.23 + r * 0.27, z, [PAL.wood, PAL.woodL, PAL.woodD][(i + r) % 3], 'z', 5);
  }
  B.mt(MT.BOARD).box(b + 0.3, 0.14, 0.96, x, 1.06, z, PAL.woodD);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN);
}
// Skiständer: zwei Pfosten, zwei Traversen, fünf geneigte Paare
function skiStaender(B, x, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  B.mt(MT.BOARD);
  for (const lx of [-1.15, 1.15]) { const [a, b] = P(lx, 0); B.box(0.14, 1.5, 0.14, a, 0, b, PAL.woodD, ry); }
  for (const dy of [0.25, 1.3]) { const [a, b] = P(0, 0); B.box(2.44, 0.12, 0.1, a, dy, b, PAL.woodD, ry); }
  [PAL.red, 0x2f74e0, PAL.yellow, 0x2f9d6a, 0xf4f4f4].forEach((col, i) => {
    const [a, b] = P(-0.95 + i * 0.475, 0.12);
    B.box(0.11, 1.75, 0.05, a, 0, b, col, ry, 0.16);
  });
  B.mt(MT.PLAIN);
}
// Holzbank, ry = Blickrichtung, y0 = Bodenhöhe
function bank(B, x, z, ry = 0, y0 = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  B.mt(MT.DECK);
  { const [a, b] = P(0, 0); B.box(1.7, 0.08, 0.48, a, y0 + 0.42, b, PAL.woodL, ry); }
  { const [a, b] = P(0, -0.24); B.box(1.7, 0.42, 0.08, a, y0 + 0.46, b, PAL.wood, ry); }
  B.mt(MT.BOARD);
  for (const lx of [-0.72, 0.72]) for (const lz of [-0.2, 0.2]) { const [a, b] = P(lx, lz); B.box(0.1, 0.42, 0.1, a, y0, b, PAL.woodD, ry); }
  B.mt(MT.PLAIN);
}
// Dachgaube auf einer Dachfläche, die nach ±z zeigt (First entlang x) – Spiegelbild von gaube()
function gaubeZ(B, R, W, sz, gz, gy, len = 1.9, wid = 1.7, x0 = 0) {
  const z0 = sz * gz;
  B.mt(MT.BOARD).box(wid, 1.3, len, x0, gy, z0, PAL.woodL);
  B.mt(MT.BOARD).prism(len, wid, 0.5, x0, gy + 1.3, z0, PAL.woodD, Math.PI / 2);
  winF(B, W, null, x0, gy + 0.26, z0 + sz * len / 2, 0.95, 0.85, sz > 0 ? 0 : 1, { frame: 0x5a3620, cross: false });
  R.mt(THEME.roof).roof(len, wid, 0.5, x0, gy + 1.3, z0, PAL.snow, Math.PI / 2, 0.18, 0.16);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN);
}
// Laterne: Pfosten mit kastenförmiger Leuchte, y0 = Standfläche
function laterne(B, x, z, h = 2.8, y0 = 0) {
  B.mt(MT.PLAIN).cyl(0.07, 0.1, h, 6, x, y0, z, PAL.metalD);
  B.box(0.32, 0.1, 0.32, x, y0 + h, z, 0x2b2b33);
  for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) B.box(0.05, 0.34, 0.05, x + dx, y0 + h + 0.1, z + dz, 0x2b2b33);
  B.box(0.24, 0.34, 0.24, x, y0 + h + 0.1, z, 0xffe9a8);
  B.box(0.42, 0.09, 0.42, x, y0 + h + 0.44, z, PAL.metalD);
}
// Aufsteller/Werbetafel mit Rahmen und hellem Feld
function tafel(B, x, y0, z, w2, h2, ry = 0, col = 0x4a3a2a) {
  B.mt(MT.BOARD).box(w2, h2, 0.1, x, y0 + 0.55, z, col, ry);
  B.mt(MT.PLAIN).box(w2 - 0.24, h2 - 0.3, 0.04, x, y0 + 0.7, z + 0.07, 0xf2ede0, ry);
  B.box(0.09, 0.55, 0.09, x - w2 / 3, y0, z, col, ry); B.box(0.09, 0.55, 0.09, x + w2 / 3, y0, z, col, ry);
}
// Pflanzkübel mit Schneehaube
function kuebel(B, R, x, z, r = 0.34, y0 = 0) {
  B.mt(MT.BOARD).cyl(r, r * 0.8, r * 1.3, 8, x, y0, z, 0x7a5a3e);
  B.mt(MT.PLAIN);
  B.sphere(r * 0.85, x, y0 + r * 1.5, z, 0x2f7a44, 0.75, 6);
  R.mt(MT.SNOW).sphere(r * 0.7, x, y0 + r * 2.0, z, PAL.snow, 0.5, 6);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN);
}
// Leiter (z. B. am Mast oder Kamin), ry = Ausrichtung
function leiter(B, x, y0, z, h, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  B.mt(MT.PLAIN);
  for (const lx of [-0.22, 0.22]) { const [a, b] = P(lx, 0); B.box(0.06, h, 0.06, a, y0, b, PAL.metal); }
  for (let k = 0; k < Math.floor(h / 0.35); k++) { const [a, b] = P(0, 0); B.box(0.5, 0.045, 0.045, a, y0 + 0.3 + k * 0.35, b, PAL.metal); }
}
// Galerie-Portal: Straße (halbe Breite hw) läuft entlang z und verschwindet bei z = 0 im Portal; Öffnung zeigt nach +z,
// dahinter fällt eine Steinrampe zum Gelände ab (dort liegt die Piste). Ursprung = Straßenmitte am Boden.
function makeGalleryPortal(hw) {
  const B = new GB(), W = new GB(), rw = hw * 2 + 1.2, hh = 4.6;
  B.mt(MT.CONCRETE);
  for (const s of [-1, 1]) B.box(0.8, hh + 0.4, 1.6, s * (rw / 2 + 0.4), -0.4, 0, 0xa9a7a2);
  B.box(rw + 2.6, 1.0, 1.8, 0, hh, 0.1, 0xb6b4ae); B.box(rw + 3.0, 0.2, 2.1, 0, hh + 1.0, 0.1, 0x8f8d88);
  B.mt(MT.PLAIN).box(rw, hh, 0.2, 0, 0, -0.55, 0x121418);
  for (let k = 0; k < 6; k++) B.box(rw / 6, 0.32, 0.05, -rw / 2 + (k + 0.5) * rw / 6, hh + 0.1, 1.02, k % 2 ? 0x1c1c20 : 0xf2c230);
  for (const s of [-1, 1]) W.box(0.3, 0.14, 0.06, s * (rw / 2 - 0.7), hh - 0.5, -0.4, 0xffe2a0);
  // Rampe hinter dem Portal und schräge Flügelmauern aus Bruchstein
  B.mt(MT.STONE).ext([[-0.8, hh + 1.2], [-10, -1.5], [-0.8, -1.5]], rw + 2.4, 0x8e8c88, 'x', 0, 0, 0);
  for (const s of [-1, 1]) B.ext([[0, hh + 0.9], [4.2, -0.6], [0, -0.6]], 0.6, 0x9a9792, 'z', s * (rw / 2 + 0.8), 0, 0.4, s > 0 ? 0 : Math.PI);
  return { body: B.build(), win: W.build(), lights: [] };
}
// Geparktes Auto (Parkplatz/Parkhaus): Karosserie als Seitenprofil, Kabine aus Glas, Räder als durchgehende Walzen.
// kombi: langes Dach; einfach: ohne Räder und Leuchten (im Parkhaus hinter der Brüstung)
function parkAuto(B, R, x, y, z, col, ry = 0, kombi = false, einfach = false) {
  const m = B.m;
  B.mt(MT.PLAIN);
  B.ext([[-2.1, 0.28], [-2.1, 0.78], [-1.9, 0.92], [-0.75, 1.0], [2.0, 1.0], [2.1, 0.78], [2.1, 0.28]], 1.8, col, 'x', x, y, z, ry);
  B.ext(kombi ? [[-0.75, 1.0], [-0.15, 1.52], [1.85, 1.52], [2.0, 1.0]] : [[-0.75, 1.0], [-0.15, 1.5], [1.2, 1.5], [1.75, 1.0]], 1.62, PAL.glassD, 'x', x, y, z, ry);
  const c = Math.cos(ry), s = Math.sin(ry), P = (lz) => [x + lz * s, z + lz * c];
  { const [a, b] = P(kombi ? 0.85 : 0.52); B.box(1.5, 0.07, kombi ? 1.95 : 1.3, a, y + (kombi ? 1.52 : 1.5), b, col, ry); if (R) R.box(1.4, 0.1, kombi ? 1.8 : 1.15, a, y + (kombi ? 1.59 : 1.57), b, PAL.snow, ry); }
  if (!einfach) {
    for (const lz of [-1.35, 1.3]) { const [a, b] = P(lz); B.cyl(0.33, 0.33, 1.86, 8, a, y + 0.33 - 0.93, b, 0x1c1c20, 0, Math.PI / 2, ry); }
    { const [a, b] = P(-2.11); B.box(1.5, 0.14, 0.04, a, y + 0.66, b, 0xfff2c0, ry); } { const [a, b] = P(2.11); B.box(1.5, 0.12, 0.04, a, y + 0.7, b, 0xb81c1c, ry); }
  }
  B.mt(m);
}
// Lattenzaun entlang x, len = Länge
function gartenzaun(B, x, z, len, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx) => [x + lx * c, z - lx * s];
  B.mt(MT.BOARD);
  for (const dy of [0.32, 0.78]) { const [a, b] = P(0); B.box(len, 0.09, 0.05, a, dy, b, PAL.woodD, ry); }
  const n = Math.max(2, Math.round(len / 0.24));
  for (let i = 0; i <= n; i++) { const [a, b] = P(-len / 2 + i * len / n); B.box(0.07, 1.0, 0.035, a, 0, b, PAL.woodL, ry); }
  B.mt(MT.PLAIN);
}
// Dachgaube auf der Dachfläche bei x = sx * gx, Unterkante gy; Giebel zeigt nach außen
function gaube(B, R, W, sx, gx, gy, len = 1.9, wid = 1.7) {
  const x0 = sx * gx, fx = x0 + sx * len / 2;
  B.mt(MT.BOARD).box(len, 1.3, wid, x0, gy, 0, PAL.woodL);
  B.mt(MT.BOARD).prism(len, wid, 0.5, x0, gy + 1.3, 0, PAL.woodD);
  winF(B, W, null, fx, gy + 0.26, 0, 0.95, 0.85, sx > 0 ? 2 : 3, { frame: 0x5a3620, cross: false });
  R.mt(THEME.roof).roof(len, wid, 0.5, x0, gy + 1.3, 0, PAL.snow, 0, 0.18, 0.16);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN);
}

// Dorf
// Wohnhäuser des Dorfs: v 0–3 Wohnhaus, 4–5 Pension; je weitere 6 eine Stilvariante (S3.houseKey wählt sie nach der Lage,
// gespeichert wird nur v 0–5): 0 Blockbau mit Schindeldach, 1 Fachwerk-Obergeschoss, rotes Ziegeldach, gesägte
// Balkonbretter, 2 Schindelfassade, Schieferdach, Rautenbretter – beide mit Geranien am Balkon
const HOUSE_STYLES = [
  THEME0,
  { roof: MT.ROOF_R, rail: MT.ZIER, flowers: 0xd6453a, up: MT.FACH, upCol: 0xf4efe4, up2: 0xf1e9d8 },
  { roof: MT.ROOF_G, rail: MT.ZIER2, flowers: 0xe85a8a, up: MT.SCHINDEL, upCol: 0x93765a, up2: 0x7d6650 },
];
function makeHouse(v) {
  const st = HOUSE_STYLES[Math.floor(v / 6) % HOUSE_STYLES.length]; v %= 6;
  THEME = st;
  const m = v >= 4 ? makeChalet(v, st) : makeHouseV(v, st);
  THEME = THEME0;
  return m;
}
function makeHouseV(v, st) {
  // Wohnhaus: Steinsockel, verputztes Erdgeschoss, Holz-Obergeschoss, Balkon, Giebel nach vorne
  const B = new GB(), R = new GB(), W = new GB(), lights = [];
  const w = 9, d = 8, fz = d / 2;
  const walls = [0xf3ede2, 0xf3e2cf, 0xeef0e4, 0xf4e6c4][v % 4], shut = [0x2f5d3a, 0x8a2a24, 0x2f4f7a, 0x5a3620][v % 4];
  B.mt(MT.STONE).box(w + 0.2, 0.7, d + 0.2, 0, 0, 0, PAL.stone);
  B.mt(MT.PLASTER).box(w, 2.6, d, 0, 0.7, 0, walls);
  B.mt(st.up || MT.LOG).box(w + 0.1, 2.5, d + 0.1, 0, 3.3, 0, st.upCol || PAL.wood);
  snowRoof(B, R, 0, 5.8, 0, w, d, 2.5, 1.2, true, st.upCol || PAL.wood, st.up || MT.BOARD);
  for (const x of [-2.5, 2.5]) winF(B, W, lights, x, 1.5, fz, 1.1, 1.15, 0, { shutter: shut, flowers: v % 2 === 1, light: x < 0 });
  doorF(B, W, 0, 0.7, fz, 1.1, 2.1, 0);
  balconyF(B, 0, 3.35, fz + 0.05, w + 0.3, 1.2, 0);
  for (const x of [-2.2, 2.2]) winF(B, W, lights, x, 3.65, fz + 0.05, 1.0, 1.2, 0, { frame: 0x5a3620, flowers: true, light: false });
  for (const sd of [2, 3]) for (const z of [-1.8, 1.8]) winF(B, W, null, sd === 2 ? w / 2 : -w / 2, 1.5, z, 1.0, 1.1, sd, { shutter: shut });
  B.mt(MT.STONE).box(0.7, 2.0, 0.7, 2.0, 6.6, -1.2, PAL.stoneD); R.mt(MT.SNOW).box(0.9, 0.22, 0.9, 2.0, 8.6, -1.2, PAL.snow);
  lights.push([2.0, 9.0, -1.2, 0]);
  // Vordach über dem Eingang, zwei Stufen mit Fußmatte
  B.mt(MT.BOARD).box(2.3, 0.1, 1.05, 0, 2.82, fz + 0.5, PAL.woodD, 0, 0.22);
  R.mt(MT.ROOF).box(2.4, 0.1, 1.1, 0, 2.96, fz + 0.5, PAL.snow, 0, 0.22);
  B.mt(MT.STONE).box(2.0, 0.46, 0.55, 0, 0, fz + 0.42, PAL.stoneD);
  B.mt(MT.STONE).box(2.0, 0.23, 0.6, 0, 0, fz + 0.98, PAL.stoneD);
  B.mt(MT.PLAIN).box(1.2, 0.03, 0.55, 0, 0.69, fz + 0.3, 0x6b5a48);
  // Dachfenster im Giebel, Gauben beidseits, Fallrohre an der Rückseite
  winF(B, W, null, 0, 6.3, 4.0, 1.05, 0.95, 0, { frame: 0x5a3620, cross: false });
  gaube(B, R, W, 1, 3.5, 5.8);
  gaube(B, R, W, -1, 3.5, 5.8);
  for (const sx of [-1, 1]) fallrohr(B, sx * (w / 2 + 0.06), 3.4, 0.15, 5.1);
  // Holzstoß und Skiständer unter dem Balkon
  holzstoss(B, R, 3.55, fz + 0.7, 1.05);
  skiStaender(B, -3.5, fz + 0.7, 0);
  // je Variante ein zusätzliches Detail
  if (v % 4 === 0) bank(B, 3.2, fz + 2.0, 0);
  else if (v % 4 === 1) gartenzaun(B, -3.3, fz + 1.7, 2.4);
  else if (v % 4 === 2) {
    // Antenne am Kamin, Satellitenschüssel am Balkon
    B.mt(MT.PLAIN).cyl(0.05, 0.05, 2.2, 4, 2.0, 8.4, -1.2, PAL.metalD);
    for (let i = 0; i < 3; i++) B.box(1.1 - i * 0.15, 0.05, 0.05, 2.0, 9.2 + i * 0.45, -1.2, PAL.metalD);
    B.cyl(0.42, 0.06, 0.2, 10, 2.9, 4.1, fz + 1.0, 0xdddddd, 1.1, 0, 0);
  } else {
    for (const x of [-1.35, 1.35]) { B.mt(MT.PLAIN).cyl(0.24, 0.18, 0.34, 8, x, 0, fz + 0.78, 0xa2603c); B.sphere(0.26, x, 0.34, fz + 0.78, 0x2f8a4a, 0.75, 6); }
  }
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
function makeChalet(v, st = THEME0) {
  // Pension / großes Ferienhaus mit zwei Holzgeschossen und Balkonen
  const B = new GB(), R = new GB(), W = new GB(), lights = [];
  const w = 14, d = 10, fz = d / 2;
  B.mt(MT.STONE).box(w + 0.3, 3.0, d + 0.3, 0, 0, 0, PAL.stone);
  B.mt(v === 4 ? MT.PLASTER : MT.LOG).box(w, 3.0, d, 0, 3.0, 0, v === 4 ? 0xf3ede2 : PAL.wood);
  B.mt(st.up || MT.LOG).box(w + 0.1, 2.8, d + 0.1, 0, 6.0, 0, st.up2 || PAL.woodD);
  snowRoof(B, R, 0, 8.8, 0, w, d, 3.2, 1.5, true, st.up2 || PAL.woodD, st.up || MT.BOARD);
  for (let i = 0; i < 4; i++) winF(B, W, lights, -5.1 + i * 3.4, 0.9, fz + 0.15, 1.4, 1.5, 0, { light: i % 2 === 0 });
  for (const y of [3.0, 6.0]) { balconyF(B, 0, y + 0.1, fz + 0.06, w + 0.4, 1.4, 0); for (let i = 0; i < 4; i++) winF(B, W, lights, -5.1 + i * 3.4, y + 0.4, fz + 0.06, 1.1, 1.8, 0, { frame: 0x5a3620, cross: false, light: (i + y) % 3 === 0, flowers: y === 3.0 }); }
  for (const sd of [2, 3]) for (const z of [-2.5, 2.5]) for (const y of [0.9, 3.6]) winF(B, W, null, sd === 2 ? w / 2 + 0.15 : -w / 2 - 0.15, y, z, 1.1, 1.3, sd, { shutter: 0x2f5d3a });
  if (v === 5) { B.mt(MT.PLAIN).box(6, 0.8, 0.14, 0, 2.3, fz + 0.3, 0x2f5d3a); B.box(5.2, 0.12, 0.05, 0, 2.62, fz + 0.38, 0xe8d6a8); }
  // Hauseingang in der Mitte: Tür, Steinplatte, Vordach unter dem Balkon
  doorF(B, W, 0, 0.12, fz + 0.16, 1.4, 2.25, 0, 0x4a2f1e);
  B.mt(MT.STONE).box(3.4, 0.22, 1.7, 0, 0, fz + 0.95, PAL.stoneD);
  B.mt(MT.BOARD).box(2.8, 0.1, 1.1, 0, 2.66, fz + 0.7, PAL.woodD, 0, 0.2);
  R.mt(MT.ROOF).box(2.9, 0.1, 1.15, 0, 2.8, fz + 0.7, PAL.snow, 0, 0.2);
  // Fenster im Giebel, Gauben, Fallrohre
  winF(B, W, null, 0, 9.5, 5.0, 1.7, 1.4, 0, { frame: 0x5a3620, cross: false });
  for (const x of [-2.6, 2.6]) winF(B, W, null, x, 9.35, 5.0, 0.9, 0.95, 0, { frame: 0x5a3620, cross: false });
  for (const sx of [-1, 1]) { gaube(B, R, W, sx, 4.6, 9.3, 2.2, 1.9); for (const sz of [-1, 1]) fallrohr(B, sx * (w / 2 + 0.07), sz * 3.2, 0.15, 7.9); }
  // Vorplatz: Holzstoß, Skiständer, Terrasse, Bank
  holzstoss(B, R, 5.6, fz + 0.65, 1.3);
  skiStaender(B, -5.4, fz + 0.65, 0);
  tableSet(B, -4.4, fz + 2.4, 0, 0xd6453a);
  tableSet(B, 4.4, fz + 2.4, 0, 0x2f74e0);
  bank(B, 0.2, fz + 3.4, Math.PI);
  if (v === 4) { B.mt(MT.BOARD).box(1.9, 0.55, 0.12, 0, 2.34, fz + 0.22, 0x6b4229); B.box(1.5, 0.1, 0.04, 0, 2.57, fz + 0.3, 0xe8d6a8); }
  B.mt(MT.STONE).box(0.9, 2.4, 0.9, 3, 10.5, -2, PAL.stoneD); R.mt(MT.SNOW).box(1.1, 0.25, 1.1, 3, 12.9, -2, PAL.snow);
  lights.push([3, 13.3, -2, 0]);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}

// ---------- Besondere echte Gebäude (LANDMARKS in data.js) ----------
// Ursprung in der Mitte des OSM-Hauses am Boden, x entlang dessen Längsachse; Sockel reichen 2 m unter den Boden (Hang).
// Skihütte am Antoni-Lift in Fridingen: Fachwerk mit weißen Gefachen und grünen Läden, flaches Satteldach mit
// Solarfeld zur Sonnenseite (+z), dunkler Brettergiebel, der zum Lift hin (+x) vorspringt; hinten (−x) der flache
// Anbau mit überdachten Plätzen, davor die gepflasterte Terrasse.
function makeAntoniHut() {
  const B = new GB(), R = new GB(), W = new GB(), lights = [];
  const x0 = -8, x1 = 6, hd = 4.6, yF = 0.3, hW = 2.7, yE = yF + hW, rise = 1.9, xc = (x0 + x1) / 2, len = x1 - x0;
  const beam = 0x4a2f1e, plaster = 0xf2ede2, green = 0x2f6a4a, pave = 0xb9a48f, yT = 0.12;
  // Terrasse (vor dem Giebel und an der Sonnenseite), Sockel, verputzter Baukörper
  B.mt(MT.ASPHALT).box(len + 4.5, 2 + yT, 3.5, xc + 2.25, -2, hd + 1.75, pave); B.box(4.5, 2 + yT, 2 * hd, x1 + 2.25, -2, 0, pave);
  B.mt(MT.STONE).box(len + 0.3, 2 + yF, 2 * hd + 0.3, xc, -2, 0, PAL.stone);
  B.mt(MT.PLASTER).box(len, hW, 2 * hd, xc, yF, 0, plaster);
  // Fachwerk der Längsseiten: Schwelle, Brüstungs- und Sturzriegel, Rähm, Pfosten alle 2 m, Andreaskreuze unter den
  // Fenstern, Streben in den Eckfeldern
  const side = (s, wins) => {
    const z = s * (hd + 0.02), face = s > 0 ? 0 : 1;
    B.mt(MT.PLAIN);
    for (const y of [yF, yF + 1.0, yF + 2.2, yE - 0.16]) B.box(len, 0.16, 0.1, xc, y, z, beam);
    for (let x = x0; x <= x1 + 0.01; x += 2) B.box(0.16, hW, 0.1, clamp(x, x0 + 0.08, x1 - 0.08), yF, z, beam);
    for (const [a, b] of [[x0 + 0.1, x0 + 1.9], [x1 - 0.1, x1 - 1.9]]) limbBox(B, [a, yF + 0.1, z], [b, yF + 1.0, z], 0.14, 0.1, beam);
    for (const x of wins) {
      for (const d of [-1, 1]) limbBox(B, [x - d * 0.85, yF + 0.12, z], [x + d * 0.85, yF + 1.0, z], 0.13, 0.1, beam);
      winF(B, W, lights, x, yF + 1.1, s * hd, 0.9, 1.0, face, { shutter: green, frame: 0xf4f1ea, glow: x === wins[1] ? 5 : 0 });
    }
  };
  side(1, [-5, -3, 1, 3]); side(-1, [-3, 3]);
  // Giebelwand zum Lift: Tür, Fenster mit Läden, Pfosten, Riegel und Eckstreben; Rückwand nur mit Eckpfosten
  B.mt(MT.PLAIN);
  for (const z of [-hd + 0.08, -2.35, -0.85, 0.7, 3.1, hd - 0.08]) B.box(0.1, hW, 0.16, x1 + 0.02, yF, z, beam);
  for (const y of [yF, yE - 0.16]) B.box(0.1, 0.16, 2 * hd, x1 + 0.02, y, 0, beam);
  for (const [a, b] of [[-0.85, hd], [-hd, -2.35]]) for (const y of [yF + 1.0, yF + 2.2]) B.box(0.1, 0.16, b - a, x1 + 0.02, y, (a + b) / 2, beam);
  limbBox(B, [x1 + 0.02, yF + 0.1, hd - 0.1], [x1 + 0.02, yF + 1.0, 3.15], 0.14, 0.1, beam);
  limbBox(B, [x1 + 0.02, yF + 0.1, -hd + 0.1], [x1 + 0.02, yF + 1.0, -2.4], 0.14, 0.1, beam);
  for (const d of [-1, 1]) limbBox(B, [x1 + 0.02, yF + 0.12, 1.9 - d * 1.1], [x1 + 0.02, yF + 1.0, 1.9 + d * 1.1], 0.13, 0.1, beam);
  doorF(B, W, x1, yF, -1.6, 1.1, 2.1, 2, 0x5a3620);
  winF(B, W, lights, x1, yF + 1.1, 1.9, 1.0, 1.0, 2, { shutter: green, frame: 0xf4f1ea, glow: 5 });
  for (const z of [-hd + 0.08, 0, hd - 0.08]) B.box(0.1, hW, 0.16, x0 - 0.02, yF, z, beam);
  B.box(0.1, 0.16, 2 * hd, x0 - 0.02, yE - 0.16, 0, beam);
  // Dach: 1,4 m Vorsprung des Giebels zum Lift (Kopfbänder), dunkle Bretter im Giebel, Uhr
  const ov = 1.4, over = 1.0;
  snowRoof(B, R, xc + ov / 2, yE, 0, len + ov, 2 * hd, rise, over, false, 0x3a2618);
  B.mt(MT.PLAIN).box(0.16, 0.18, 2 * hd, x1 + ov - 0.1, yE - 0.17, 0, beam);
  for (const s of [-1, 1]) limbBox(B, [x1 + 0.05, yE - 1.3, s * (hd - 0.1)], [x1 + ov - 0.1, yE - 0.08, s * (hd - 0.1)], 0.14, 0.14, beam);
  B.box(0.14, 0.62, 0.5, x1 + ov + 0.05, yE + 0.5, 0, 0x8a5a36); hcyl(B, 0.17, 0.05, x1 + ov + 0.14, yE + 0.86, 0, 0xf4f1ea, 'x', 10);
  B.prism(0.2, 0.7, 0.3, x1 + ov + 0.05, yE + 1.12, 0, 0x5a3620);
  // Solarfeld auf der Sonnenseite: zwei Reihen in zwei Blöcken, liegt auf der Dachhaut (auch auf dem Schnee)
  {
    const ang = Math.atan2(rise, hd), D = hd + over, n = [0, Math.cos(ang), Math.sin(ang)], up = [0, Math.sin(ang), -Math.cos(ang)];
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)), one = new THREE.Vector3(1, 1, 1);
    B.mt(MT.GLAS);
    for (const [px, pl] of [[-4.6, 5.4], [1.5, 5.4]]) for (const r of [0, 1]) {
      const sh = 1.35 - r * 1.85, c = [px, yE + 0.12 + rise - D / 2 * Math.tan(ang) + n[1] * 0.31 + up[1] * sh, D / 2 + n[2] * 0.31 + up[2] * sh];
      B.add(new THREE.BoxGeometry(pl, 0.08, 1.75), 0x1d2c4a, new THREE.Matrix4().compose(new THREE.Vector3(...c), q, one));
    }
  }
  // zwei Kamine am First
  for (const [x, w, h] of [[-3.4, 0.7, 1.2], [-1.7, 0.9, 1.5]]) { B.mt(MT.PLAIN).box(w, h, w, x, yE + rise - 0.75, -0.9, 0x34302d); R.mt(MT.SNOW).box(w + 0.16, 0.12, w + 0.16, x, yE + rise - 0.75 + h, -0.9, PAL.snow); }
  // Anbau hinten: Bretterwände an Rück- und Stirnseite, zur Terrasse offen mit Pfosten und Brüstung, flaches helles Dach
  {
    const a0 = -17, a1 = x0, ac = (a0 + a1) / 2, al = a1 - a0, za = -3.9, zb = 4.1, hA = 2.3, wd = 0x7a5236;
    B.mt(MT.STONE).box(al, 2 + yF, zb - za + 0.2, ac, -2, (za + zb) / 2, PAL.stone);
    B.mt(MT.BOARD).box(al, hA, 0.15, ac, yF, za + 0.08, wd); B.box(0.15, hA, zb - za, a0 + 0.08, yF, (za + zb) / 2, wd);
    for (const x of [a0 + 0.1, a0 + 3, a0 + 6, a1 - 0.2]) B.mt(MT.PLAIN).box(0.16, hA, 0.16, x, yF, zb - 0.1, beam);
    B.mt(MT.BOARD).box(6, 0.95, 0.08, a0 + 3, yF, zb - 0.1, wd);
    B.mt(MT.PLAIN).box(al, 0.16, 0.16, ac, yF + hA - 0.16, zb - 0.1, beam);
    B.mt(MT.METAL).box(al + 0.7, 0.14, zb - za + 0.9, ac - 0.2, yF + hA, (za + zb) / 2 + 0.1, 0xe2e4e6);
    R.mt(MT.SNOW).box(al + 0.7, 0.2, zb - za + 0.9, ac - 0.2, yF + hA + 0.14, (za + zb) / 2 + 0.1, PAL.snow);
    tableSet(B, a0 + 2.6, 1.4, Math.PI / 2, null, yF); tableSet(B, a0 + 5.6, 1.4, Math.PI / 2, null, yF);
    W.mt(MT.PLAIN).box(1.4, 0.1, 0.3, ac, yF + hA - 0.3, 0, 0xfff2d0); lights.push([ac, yF + 1.6, 1.5, 6]);
  }
  // Terrasse: Tische an der Sonnenseite, Bank am Giebel, Laterne und Skiständer
  for (const x of [-5.2, -1.2, 2.8]) tableSet(B, x, hd + 1.9, 0, null, yT);
  bank(B, x1 + 0.55, 1.9, Math.PI / 2, yT);
  laterne(B, x1 + 3.9, hd + 2.9, 2.8, yT); lights.push([x1 + 3.9, yT + 3.0, hd + 2.9, 7]);
  lights.push([x1 + 1.2, yF + 2.2, -1.6, 5]);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN); W.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
// Garage hinter der Hütte: Bretterschuppen mit grauem Satteldach, Tor an der Giebelseite zur Hütte (+x), Holzstoß
function makeAntoniGarage() {
  const B = new GB(), R = new GB(), W = new GB();
  const L = 9, D = 6.6, yF = 0.2, hW = 2.6, wood = 0x6e4a30, dk = 0x4a2f1e;
  B.mt(MT.STONE).box(L + 0.2, 2 + yF, D + 0.2, 0, -2, 0, PAL.stone);
  B.mt(MT.BOARD).box(L, hW, D, 0, yF, 0, wood);
  snowRoof(B, R, 0, yF + hW, 0, L, D, 1.5, 0.6, false, wood);
  B.mt(MT.BOARD).box(0.1, 2.3, 3.6, L / 2 + 0.03, yF, 0, dk);
  B.mt(MT.PLAIN).box(0.12, 2.3, 0.06, L / 2 + 0.05, yF, 0, 0x2a1c12); B.box(0.14, 0.14, 3.9, L / 2 + 0.04, yF + 2.3, 0, 0x2a1c12);
  for (const z of [-1.88, 1.88]) B.box(0.14, 2.3, 0.14, L / 2 + 0.04, yF, z, 0x2a1c12);
  for (const z of [-0.9, 0.9]) for (const y of [0.5, 1.8]) B.box(0.06, 0.1, 1.5, L / 2 + 0.1, yF + y, z, 0x2b2b33);
  winF(B, W, null, -1.6, yF + 1.2, D / 2, 1.0, 0.8, 0, { frame: 0xe9e4d8 });
  doorF(B, W, 2.4, yF, D / 2, 0.9, 2.0, 0, dk);
  { const H = new GB(), Rh = new GB(); holzstoss(H, Rh, 0, 0, 3.2); B.merge(H.build(), B.mat(-1.5, 0, -D / 2 - 0.6)); }
  B.mt(MT.PLAIN); R.mt(MT.PLAIN); W.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: W.build(), lights: [] };
}
// Gipfelkreuz: Lärchenholz mit Kupferkappen auf einem Steinmann, vier Abspannseile, Gipfelbuch-Kasten am Stamm.
// Etwas größer als in echt (7,5 m), damit man es auch aus der Ferne am Grat stehen sieht.
function makeSummitCross() {
  const B = new GB(), R = new GB();
  const wood = 0x94683f, cu = 0x5f8f7c, H = 7.5, yb = 5.2, arm = 3.9, t = 0.42;
  // Steinmann: unregelmäßige Blöcke um den Fuß
  B.mt(MT.STONE);
  for (const [x, z, r, h] of [[0, 0, 1.25, 0.9], [0.9, 0.35, 0.7, 0.6], [-0.85, 0.5, 0.65, 0.55], [-0.5, -0.85, 0.75, 0.6], [0.7, -0.75, 0.6, 0.5], [0.1, 1.0, 0.55, 0.45]])
    B.add(new THREE.DodecahedronGeometry(r, 0), PAL.stone, B.mat(x, h * 0.45, z, x * 1.7 + z, 0.3 * x, 0.2 * z, 1, h / r, 1));
  B.mt(MT.STONE).box(1.1, 0.5, 1.1, 0, 0.75, 0, PAL.stoneD);
  // Stamm und Querbalken mit abgeschrägten Enden (Kupferkappen), Knaggen im Kreuzpunkt
  B.mt(MT.BOARD).box(t, H - 0.9, t, 0, 0.9, 0, wood);
  B.mt(MT.LOG).box(arm, t, t * 0.9, 0, yb, 0, wood);
  B.mt(MT.PLAIN);
  B.box(t + 0.08, 0.14, t + 0.08, 0, H, 0, cu);
  for (const sx of [-1, 1]) { B.box(0.14, t + 0.08, t * 0.9 + 0.08, sx * (arm / 2 + 0.02), yb - 0.04, 0, cu); limbBox(B, [sx * 0.2, yb - 0.75, 0], [sx * 0.95, yb + 0.05, 0], 0.16, 0.2, 0x5a3a22); }
  // Strahlenkranz im Kreuzpunkt (schmiedeeisern) und Tafel mit Gipfelbuch
  hcyl(B, 0.62, 0.05, 0, yb + t / 2, t / 2 + 0.03, 0xc8a24a, 'z', 12); hcyl(B, 0.46, 0.07, 0, yb + t / 2, t / 2 + 0.03, wood, 'z', 12);
  B.box(0.7, 0.5, 0.06, 0, 2.3, t / 2 + 0.03, 0xe9e1cf); B.box(0.5, 0.04, 0.02, 0, 2.62, t / 2 + 0.07, 0x4a3a2a); B.box(0.4, 0.04, 0.02, 0, 2.5, t / 2 + 0.07, 0x4a3a2a);
  B.mt(MT.METAL).box(0.5, 0.42, 0.3, 0, 1.55, -t / 2 - 0.15, 0x8a939e); B.mt(MT.PLAIN).box(0.56, 0.06, 0.36, 0, 1.97, -t / 2 - 0.15, 0x5f6772);
  // Abspannseile zu vier Ankern
  for (const [ax, az] of [[3.2, 2.4], [-3.2, 2.4], [3.2, -2.4], [-3.2, -2.4]]) {
    B.tube([[ax * 0.03, yb - 0.5, az * 0.03], [ax, 0.15, az]], 0.035, 0x6f7780, 4);
    B.mt(MT.STONE).add(new THREE.DodecahedronGeometry(0.4, 0), PAL.stoneD, B.mat(ax, 0.12, az, ax, 0, 0, 1, 0.6, 1)); B.mt(MT.PLAIN);
  }
  // Schneehauben (im Sommer dunkel wie die Dächer: kaum zu sehen)
  R.mt(MT.SNOW).box(arm - 0.3, 0.14, t * 0.9 + 0.06, 0, yb + t, 0, PAL.snow); R.box(t + 0.12, 0.12, t + 0.12, 0, H + 0.14, 0, PAL.snow);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: null, lights: [] };
}
function makeLandmark(id) { return id === 'antoniGarage' ? makeAntoniGarage() : makeAntoniHut(); }

// Häuser echter Orte (OpenStreetMap): sehr schlanke Geometrie (Wände, Satteldach, Fensterbänder), direkt in Weltkoordinaten
// items: [{x, z, w, d, rot, h(Zufall), big}], yAt(o) = Bodenhöhe; liefert {body, roof, win}
// detail: statt der Häuser nur deren Zusätze für die Nahstufe (liegen über dem einfachen Haus, siehe S3.updateTownDetail)
function makeTownBlocks(items, yAt, detail = false) {
  const B = new GB(), R = new GB(), W = new GB(), col = new THREE.Color();
  // Nahstufe: Modellkoordinaten je Haus für die Muster (aLp/aLn wie bei zusammengeführten Teilen, Material matBodyM):
  // Bretter, Zierbalkone und Blumenkästen liegen damit gerade an der Wand, auch wenn das Haus schräg steht. world =
  // Weltkoordinaten wie beim einfachen Haus darunter (Wandstreifen: Bohlen und Fachwerk laufen nahtlos weiter)
  let cur = null, world = false;
  if (detail) { B.lp = []; R.lp = []; }
  let colOf = -1; // Farbe nur umrechnen, wenn sie wechselt (meist viele Dreiecke hintereinander in derselben)
  const tri = (G, p0, p1, p2, n, c, m) => {
    if (c !== colOf) { col.set(c); colOf = c; }
    const N3 = typeof n[0] === 'number' ? null : n; let i = 0; // Normale je Ecke (Schneewülste)
    for (const p of [p0, p1, p2]) {
      if (N3) n = N3[i++];
      G.pos.push(p[0], p[1], p[2]); G.nor.push(n[0], n[1], n[2]); G.col.push(col.r, col.g, col.b); G.mats.push(m);
      if (G.lp) {
        if (world) G.lp.push(p[0], p[1], p[2], n[0], n[1], n[2]);
        else { const dx = p[0] - cur.x, dz = p[2] - cur.z; G.lp.push(dx * cur.ux + dz * cur.uz, p[1] - cur.y0, dz * cur.ux - dx * cur.uz, n[0] * cur.ux + n[2] * cur.uz, n[1], n[2] * cur.ux - n[0] * cur.uz); }
      }
    }
  };
  const quad = (G, a, b, c, d, n, cl, m) => { tri(G, a, b, c, n, cl, m); tri(G, a, c, d, n, cl, m); };
  const schnee = (a, b, aus, st, d, s, tl) => schneeWulst((p, q, r, n) => tri(R, p, q, r, n, PAL.snow, MT.SCHNEE), a, b, aus, st, d, s, tl);
  const walls = [0xf3ede2, 0xf3e2cf, 0xe6e9d8, 0xf0ddb0, 0xdfcfb4, 0xf6f1e8, 0xecd592, 0xe6c5b2, 0xccd8bc, 0xcbd5dd];
  const ST = TOWN_STYLE[CURMAP ? CURMAP.id : ''] || TOWN_STYLE.def;
  for (const o of items) {
    const mk = detail ? [B.pos.length, R.pos.length, W.pos.length] : null;
    const ux = Math.cos(o.rot), uz = Math.sin(o.rot), vx = -uz, vz = ux;
    const P = (lu, y, lv) => [o.x + ux * lu + vx * lv, y, o.z + uz * lu + vz * lv];
    const hw = o.w / 2, hd = o.d / 2, y0 = yAt(o) - 0.6;
    cur = { x: o.x, z: o.z, ux, uz, y0 }; world = false;
    if (o.fo) { // echte Form (formen.js); die Nahstufe lässt das einfache Haus stehen und ergänzt Fenster, Kamine, Dachkanten
      const kern = !ST.kern || ST.kern.some((q) => Math.hypot(o.x - q[0], o.z - q[1]) < q[2]);
      formHaus({ B, R, W, tri, quad, schnee, wand: (an) => { world = an; }, boden: yAt.boden, nachbar: yAt.nachbar }, o, yAt(o), ST, kern, detail);
      continue;
    }
    const H = o.eH ?? (o.big ? clamp(6 + o.w * o.d / 160, 9, 17) : 5.2 + (o.h % 3) * 1.25); // eH, rise: amtliche Maße (M.houseH)
    const y1 = y0 + H + 0.6, rise = o.rise ?? Math.min(hd * 0.75, o.big ? 4.5 : 3.8), ov = o.rise !== undefined && o.rise < 0.9 ? 0.2 : 0.6;
    // Abwechslung: weitere Zufallsbits aus dem gespeicherten Hauswert (o.h), Anteile je Gegend aus TOWN_STYLE.
    // Dach: ockerbraune Schindeln, rote Ziegel oder Schiefer. Wände: wc/wm Erdgeschoss, uc/um Obergeschoss (Fachwerk,
    // Schindeln, Holz), gc/gm Giebel. Kostet im einfachen Haus höchstens 8 Dreiecke mehr (geteilte Wand).
    const hh = Math.imul(o.h + 1, 2654435761) >>> 0, rp = (hh % 1000) / 1000, sp = ((hh >>> 10) % 1000) / 1000;
    // Dachfarbe aus dem Luftbild, wenn die Karte sie kennt (DACH); flach = Flachdach: keine Gauben, Kamine und Dachfenster
    const flach = o.rise !== undefined && o.rise < 0.9, steil = o.rise === undefined || rise / hd > 0.42, dk = o.dk ? DACH[o.dk] : null;
    const rm = flach ? MT.PLATZ : dk ? MT[dk[0]] : rp < ST.rot ? MT.ROOF_R : rp < ST.rot + ST.grau ? MT.ROOF_G : MT.ROOF, rc = flach ? DACH_FLACH[o.dk || 0] : dk && dk[1] != null ? dk[1] : PAL.snow;
    const fach = !ST.kern || ST.kern.some((q) => Math.hypot(o.x - q[0], o.z - q[1]) < q[2]) ? ST.fach : 0;
    const holz = ((hh >>> 5) % 100) / 100 < (ST.holz ?? 1), wood = !o.big && o.h % 4 === 0 && holz;
    let wc = wood ? PAL.wood : ST.weiss && ((hh >>> 17) % 100) / 100 < ST.weiss ? 0xf5f3ee : walls[o.h % walls.length], wm = wood ? MT.LOG : MT.PLASTER, uc = wc, um = wm, gc = holz ? PAL.wood : wc, gm = holz ? MT.BOARD : MT.PLASTER;
    if (o.big) {
      if ((hh >>> 10) % 3 === 0) wc = 0xd8d0c2; // abgesetztes Sockelgeschoss
      if ((hh >>> 12) & 1) { gc = uc; gm = MT.PLASTER; }
    } else if (wood) {
      if (sp < 0.35) { wc = 0xf1ebe0; wm = MT.PLASTER; } // Blockbau auf gemauertem Erdgeschoss
      else if (sp > 0.8) { uc = PAL.woodD; um = MT.BOARD; }
    } else if (sp < fach) { uc = 0xf4efe4; um = gm = MT.FACH; gc = uc; }
    else if (sp < fach + ST.schindel) { uc = gc = (hh >>> 20) & 1 ? 0x93765a : 0x7d6650; um = gm = MT.SCHINDEL; }
    else if (holz && sp < fach + ST.schindel + 0.28) { uc = gc = [PAL.wood, PAL.woodD, 0x8a5a36][(hh >>> 20) % 3]; um = (hh >>> 22) & 1 ? MT.BOARD : MT.LOG; }
    else if (sp > 0.9) { gc = wc; gm = wm; } // verputzter Giebel
    const split = (uc !== wc || um !== wm) && H > 4.6, ys = split ? y0 + 3.75 : y1;
    const nU = [ux, 0, uz], nV = [vx, 0, vz], mU = [-ux, 0, -uz], mV = [-vx, 0, -vz];
    // Wände
    const ring = (a, b, c, m) => {
      quad(B, P(-hw, a, hd), P(hw, a, hd), P(hw, b, hd), P(-hw, b, hd), nV, c, m);
      quad(B, P(hw, a, -hd), P(-hw, a, -hd), P(-hw, b, -hd), P(hw, b, -hd), mV, c, m);
      quad(B, P(hw, a, hd), P(hw, a, -hd), P(hw, b, -hd), P(hw, b, hd), nU, c, m);
      quad(B, P(-hw, a, -hd), P(-hw, a, hd), P(-hw, b, hd), P(-hw, b, -hd), mU, c, m);
    };
    world = true;
    ring(y0, ys, wc, wm); if (split) ring(ys, y1, uc, um);
    // Giebel
    tri(B, P(hw, y1, hd), P(hw, y1, -hd), P(hw, y1 + rise, 0), nU, gc, gm);
    tri(B, P(-hw, y1, -hd), P(-hw, y1, hd), P(-hw, y1 + rise, 0), mU, gc, gm);
    world = false;
    // Dachflächen (Schnee/Ziegel macht der Dach-Shader je nach Jahreszeit)
    const ey = y1 - ov * rise / hd, L = Math.hypot(hd, rise), n1 = [vx * rise / L, hd / L, vz * rise / L], n2 = [-vx * rise / L, hd / L, -vz * rise / L];
    quad(R, P(-hw - ov, ey, hd + ov), P(hw + ov, ey, hd + ov), P(hw + ov, y1 + rise, 0), P(-hw - ov, y1 + rise, 0), n1, rc, rm);
    quad(R, P(hw + ov, ey, -hd - ov), P(-hw - ov, ey, -hd - ov), P(-hw - ov, y1 + rise, 0), P(hw + ov, y1 + rise, 0), n2, rc, rm);
    // Fensterbänder je Geschoss auf den Längsseiten
    const floors = Math.max(1, Math.floor(H / 2.9)), fw = Math.max(1, hw - 1.2);
    for (let f = 0; f < floors; f++) {
      const a = y0 + 1.6 + f * 2.9, b = a + 1.15;
      const art = fenReihe(Math.max(1, Math.floor(2 * fw / (o.big ? 2.3 : 2.7))), o.big ? 0 : (hh >>> 6) % 6 + 1), wf = split && a > ys ? uc : wc;
      W.win(P(-fw, a, hd + 0.06), P(fw, a, hd + 0.06), P(fw, b, hd + 0.06), P(-fw, b, hd + 0.06), nV, wf, 2 * fw, 1.15, art, hash01(hh % 9973, f, 1));
      W.win(P(fw, a, -hd - 0.06), P(-fw, a, -hd - 0.06), P(-fw, b, -hd - 0.06), P(fw, b, -hd - 0.06), mV, wf, 2 * fw, 1.15, art, hash01(hh % 9973, f, 2));
    }
    // Haustür an der Längsseite (immer), dazu sparsam Giebelfenster, Dachfenster und Kamin:
    // ein Ort kann tausende Häuser haben, darum kostet jedes Detail nur wenige Flächen
    const du = ((o.h % 7) / 6 - 0.5) * Math.max(0, hw * 2 - 5);
    quad(B, P(du - 0.75, y0 + 0.6, hd + 0.07), P(du + 0.75, y0 + 0.6, hd + 0.07), P(du + 0.75, y0 + 2.6, hd + 0.07), P(du - 0.75, y0 + 2.6, hd + 0.07), nV, PAL.woodD, MT.BOARD);
    if (!o.big && !flach) {
      const gw = Math.min(0.9, hd * 0.3), gy = y1 + rise * 0.2;
      { const g = gw * 0.62, t = gy + Math.min(1.1, rise * 0.4); W.win(P(hw + 0.05, gy, g), P(hw + 0.05, gy, -g), P(hw + 0.05, t, -g), P(hw + 0.05, t, g), nU, 0xf1ede4, g * 2, t - gy, fenArt(g > 0.36 ? 2 : 1), hash01(hh % 9973, 7, 7)); }
      // Dachfenster auf der Süd-/Straßenseite
      const sk = (t) => ey + (y1 + rise - ey) * t, vz0 = (t) => hd + ov - (hd + ov) * t;
      const sa = sk(0.32), sb = sk(0.5), za = vz0(0.32) + 0.06, zb = vz0(0.5) + 0.06, su = hw * 0.35, sw = Math.min(1.5, hw * 0.55);
      const off = (x, y, z) => [x + n1[0] * 0.05, y + n1[1] * 0.05, z + n1[2] * 0.05];
      W.win(off(...P(su - sw, sa, za)), off(...P(su + sw, sa, za)), off(...P(su + sw, sb, zb)), off(...P(su - sw, sb, zb)), n1, 0x5a5f64, sw * 2, Math.hypot(sb - sa, zb - za), fenArt(sw > 0.8 ? 2 : 1), hash01(hh % 9973, 5, 9));
      // jedes siebte Haus: Solarfeld auf derselben Dachseite (Glas-Muster mit Sprossen)
      if ((hh >>> 14) % 7 === 0 && hw > 3.2) {
        const pa = sk(0.58), pb = sk(0.88), qa = vz0(0.58) + 0.06, qb = vz0(0.88) + 0.06, pu = -hw * 0.38, pw = Math.min(1.9, hw * 0.45);
        quad(B, off(...P(pu - pw, pa, qa)), off(...P(pu + pw, pa, qa)), off(...P(pu + pw, pb, qb)), off(...P(pu - pw, pb, qb)), n1, 0x1d2c52, MT.GLAS);
      }
      if (o.h % 4 === 0) {
        const [kx, ky, kz] = P(hw * 0.42, y1 + rise * 0.6 - 0.5, 0);
        B.mt(MT.STONE).box(0.75, 1.5, 0.75, kx, ky, kz, PAL.stoneD, -o.rot);
        R.mt(MT.ROOF).box(0.85, 0.12, 0.85, kx, ky + 1.5, kz, PAL.snow, -o.rot);
        B.mt(MT.PLAIN); R.mt(MT.PLAIN);
      }
    }
    if (detail) {
      // Nahstufe: nur Zusätze über dem einfachen Haus (das bleibt stehen): Sockel, einzelne Fenster mit Rahmen und Läden statt der
      // Fensterbänder, Tür mit Stufen und Vordach, Balkone, Trauf- und Ortgangbretter, Kamine, Gauben. Alles direkt als Flächen,
      // weil eine Kachel viele Häuser hat. Abstände zur Wand in Schritten von 4 cm, damit nichts flimmert.
      [B, R, W].forEach((G, i) => { G.pos.length = G.nor.length = G.col.length = mk[i]; G.mats.length = mk[i] / 3; if (G.lp) G.lp.length = mk[i] * 2; if (G.aw) G.aw.length = Math.min(G.aw.length, mk[i] / 3 * 4); });
      const up = (p, h) => [p[0], p[1] + h, p[2]], N = [nV, mV, nU, mU], UP = [0, 1, 0];
      // Rechteck auf einer Wand: sd 0 = +v (Türseite), 1 = -v, 2 = +u, 3 = -u (Giebel); c = Lage entlang der Wand, off = Abstand davor
      const rect = (G, sd, c, y, half, h, off, cl, m) => {
        const A = sd === 0 ? P(c - half, y, hd + off) : sd === 1 ? P(c + half, y, -hd - off) : sd === 2 ? P(hw + off, y, c + half) : P(-hw - off, y, c - half);
        const E = sd === 0 ? P(c + half, y, hd + off) : sd === 1 ? P(c - half, y, -hd - off) : sd === 2 ? P(hw + off, y, c - half) : P(-hw - off, y, c + half);
        quad(G, A, E, up(E, h), up(A, h), N[sd], cl, m);
      };
      // Quader ohne Boden im Hausraster (Mitte cu/cv, Unterkante y)
      const bx = (G, cu, y, cv, su, sy, sv, cl, m) => {
        const a = su / 2, b = sv / 2, t = y + sy;
        quad(G, P(cu - a, y, cv + b), P(cu + a, y, cv + b), P(cu + a, t, cv + b), P(cu - a, t, cv + b), nV, cl, m);
        quad(G, P(cu + a, y, cv - b), P(cu - a, y, cv - b), P(cu - a, t, cv - b), P(cu + a, t, cv - b), mV, cl, m);
        quad(G, P(cu + a, y, cv + b), P(cu + a, y, cv - b), P(cu + a, t, cv - b), P(cu + a, t, cv + b), nU, cl, m);
        quad(G, P(cu - a, y, cv - b), P(cu - a, y, cv + b), P(cu - a, t, cv + b), P(cu - a, t, cv - b), mU, cl, m);
        quad(G, P(cu - a, t, cv + b), P(cu + a, t, cv + b), P(cu + a, t, cv - b), P(cu - a, t, cv - b), UP, cl, m);
      };
      const shut = LADEN[(hh >>> 6) % 6], sm = (hh >>> 26) & 1 ? MT.LADEN : MT.BOARD, fc = wood || um === MT.LOG || um === MT.BOARD ? 0x5a3620 : 0xf1ede4, wh = 1.15;
      // große Häuser: gemalte Fensterumrahmung (Faschen) in Ocker, Blaugrau oder Ziegelrot statt Läden
      const sur = o.big ? [0, 0xd9b36a, 0xc3ccd6, 0xd3a08a][(hh >>> 16) & 3] : 0;
      const win = (sd, c, y, half, h, sh) => {
        if (sur) rect(B, sd, c, y - 0.26, half + 0.28, h + 0.56, 0.13, sur, MT.PLASTER);
        const q = (e, yy, off) => (sd === 0 ? P(c + e, yy, hd + off) : sd === 1 ? P(c - e, yy, -hd - off) : sd === 2 ? P(hw + off, yy, c - e) : P(-hw - off, yy, c + e)), a = half + 0.06, b = half + 0.16;
        W.win(q(-a, y - 0.06, 0.17), q(a, y - 0.06, 0.17), q(a, y + h + 0.06, 0.17), q(-a, y + h + 0.06, 0.17), N[sd], fc, a * 2, h + 0.12, fenArt(o.big ? 1 : 2, o.big ? 1 : 7), hash01(Math.round(c * 10) + sd * 200, Math.round(y * 10) % 5000, hh % 997));
        // Fensterbank, im Winter mit Schnee
        quad(B, q(-b, y - 0.13, 0.28), q(b, y - 0.13, 0.28), q(b, y - 0.06, 0.28), q(-b, y - 0.06, 0.28), N[sd], 0xcfcac0, 0); quad(B, q(-b, y - 0.06, 0.28), q(b, y - 0.06, 0.28), q(b, y - 0.05, 0.1), q(-b, y - 0.05, 0.1), UP, 0xcfcac0, 0);
        quad(R, q(-b, y - 0.07, 0.3), q(b, y - 0.07, 0.3), q(b * 0.95, y + 0.03, 0.25), q(-b * 0.95, y + 0.03, 0.25), N[sd], PAL.snow, MT.SCHNEE); quad(R, q(-b * 0.95, y + 0.03, 0.25), q(b * 0.95, y + 0.03, 0.25), q(b * 0.9, y + 0.08, 0.17), q(-b * 0.9, y + 0.08, 0.17), UP, PAL.snow, MT.SCHNEE);
        // Läden: 5 cm starke Flügel, offen an der Wand
        if (sh) for (const s of [-1, 1]) { const m = s * (half + 0.36), l = m - 0.25, r = m + 0.25, u = y - 0.05, t = y + h + 0.05; quad(B, q(l, u, 0.2), q(r, u, 0.2), q(r, t, 0.2), q(l, t, 0.2), N[sd], shut, sm); const e = s < 0 ? l : r, nn = sd < 2 ? (sd ? -s : s) : 0, nz = sd > 1 ? (sd === 2 ? -s : s) : 0; quad(B, q(e, u, 0.1), q(e, u, 0.2), q(e, t, 0.2), q(e, t, 0.1), [ux * nn + vx * nz, 0, uz * nn + vz * nz], shut, 0); }
      };
      bx(B, 0, y0, 0, o.w + 0.3, 0.95, o.d + 0.3, PAL.stone, MT.STONE);
      const up3 = up;
      const fl = (hh >>> 4) % 3, flc = [0xd6453a, 0xe85a8a, 0xf0f0e8, 0xe8a030][(hh >>> 8) & 3];
      const rl = [MT.BOARD, MT.ZIER, MT.ZIER2, MT.ZIER3][(hh >>> 16) & 3], rlc = [PAL.wood, PAL.woodL, 0x8a5a36, PAL.woodD][(hh >>> 27) & 3];
      const mark = o.big && (hh >>> 18) % 3 === 0 ? [0xb8322a, 0x2f6a4a, 0x2f4f7a, 0xd98a2a][(hh >>> 20) & 3] : 0;
      const nW = Math.max(1, Math.floor(2 * fw / (o.big ? 2.3 : 2.7))), hf = o.big ? 0.6 : 0.5, nG = Math.max(1, Math.floor((o.d - 2.2) / 3));
      for (let f = 0; f < floors; f++) {
        const a = y0 + 1.6 + f * 2.9;
        for (const sd of [0, 1]) {
          const up = split && a > ys;
          const weg = (c) => { world = true; rect(B, sd, c, a - 0.04, Math.min(o.big ? 0.56 : 1, fw / nW), wh + 0.08, 0.09, up ? uc : wc, up ? um : wm); world = false; }; // das Fenster der Fernstufe an dieser Stelle abdecken
          for (let i = 0; i < nW; i++) {
            const c = -fw + (i + 0.5) * 2 * fw / nW;
            if (sd === 0 && f === 0 && Math.abs(c - du) < hf + 1.5) { weg(c); continue; }
            win(sd, c, a, hf, wh, !o.big);
            // Blumenkästen: je nach Haus am Erdgeschoss, an allen Fenstern der Türseite oder gar nicht
            if (sd === 0 && !o.big && (fl === 2 || (fl === 1 && f === 0))) { bx(B, c, a - 0.44, hd + 0.32, hf * 2 + 0.2, 0.26, 0.3, 0x6b4229, MT.BOARD); bx(B, c, a - 0.2, hd + 0.32, hf * 2 + 0.1, 0.2, 0.26, flc, MT.BLUMEN); }
            // Markise über den Erdgeschossfenstern großer Häuser (Läden, Gasthäuser)
            if (mark && sd === 0 && f === 0) {
              const w2 = hf + 0.55, A = P(c - w2, a + wh + 0.5, hd + 0.12), E = P(c + w2, a + wh + 0.5, hd + 0.12), A2 = P(c - w2, a + wh + 0.08, hd + 1.15), E2 = P(c + w2, a + wh + 0.08, hd + 1.15);
              quad(B, A2, E2, E, A, [vx * 0.37, 0.93, vz * 0.37], mark, MT.MARKISE); quad(B, up3(A2, -0.2), up3(E2, -0.2), E2, A2, nV, mark, MT.MARKISE);
            }
          }
        }
        for (const sd of [2, 3]) {
          const up = split && a > ys;
          world = true; if ((up || !split ? um : wm) === MT.FACH) rect(B, sd, 0, a - 0.06, hd - 0.4, wh + 0.12, 0.11, up ? uc : wc, up ? um : wm); world = false; // Putzfeld hinter den Giebelfenstern (Fachwerk liefe sonst durch die Rahmen)
          for (let i = 0; i < nG; i++) win(sd, (i + 0.5) * 2 * (hd - 1) / nG - (hd - 1), a, 0.5, wh, !o.big);
        }
        // Balkon: große Häuser an jedem Obergeschoss, kleine am obersten (jedes zweite Haus, mit Holz-Obergeschoss immer).
        // Brüstung je Haus als glatte Bretter, gesägte Baluster, Rautenbretter oder Stäbe; oft mit Geranien
        if (f > 0 && (o.big || (f === floors - 1 && (o.h % 2 === 0 || um === MT.LOG || um === MT.BOARD)))) {
          const bl = Math.min(2 * fw + 0.8, o.w - 0.4);
          bx(B, 0, a - 0.95, hd + 0.62, bl, 0.14, 1.24, PAL.woodL, MT.DECK);
          bx(B, 0, a - 0.81, hd + 1.2, bl, 0.9, 0.08, rlc, rl);
          for (const s of [-1, 1]) bx(B, s * (bl / 2 - 0.04), a - 0.81, hd + 0.62, 0.08, 0.9, 1.24, rlc, rl);
          bx(B, 0, a + 0.09, hd + 1.2, bl + 0.1, 0.08, 0.16, PAL.woodD, 0); bx(R, 0, a + 0.16, hd + 1.2, bl + 0.06, 0.1, 0.2, PAL.snow, MT.SCHNEE);
          for (let i = 0; i <= Math.floor(bl / 2.4); i++) bx(B, -bl / 2 + 0.15 + i * (bl - 0.3) / Math.max(1, Math.floor(bl / 2.4)), a - 1.45, hd + 0.8, 0.14, 0.5, 0.14, PAL.woodD, 0); // Konsolen
          if ((hh >>> 19) & 1) bx(B, 0, a + 0.12, hd + 1.33, bl - 0.5, 0.22, 0.26, flc, MT.BLUMEN);
        }
      }
      // Erker an der Rückseite großer Häuser (jedes dritte): Kasten über die Obergeschosse mit eigenen Fenstern und Dach
      if (o.big && floors >= 3 && (hh >>> 22) % 3 === 0) {
        const cu = (du > 0 ? 1 : -1) * fw * 0.5, yb = y0 + 3.95, ht = (floors - 1) * 2.9 + 0.2;
        bx(B, cu, yb, -hd - 0.45, 2.5, ht, 0.9, uc, MT.PLASTER);
        bx(B, cu, yb - 0.3, -hd - 0.4, 1.9, 0.3, 0.8, PAL.stoneD, MT.STONE);
        for (let f = 1; f < floors; f++) { const a = y0 + 1.6 + f * 2.9; const q = (e, y) => P(cu - e, y, -hd - 0.94); W.win(q(-0.95, a - 0.1), q(0.95, a - 0.1), q(0.95, a + wh + 0.1), q(-0.95, a + wh + 0.1), mV, fc, 1.9, wh + 0.2, fenArt(3), hash01(hh % 9973, f, 8)); }
        bx(R, cu, yb + ht, -hd - 0.45, 2.8, 0.16, 1.1, rc, rm);
      }
      // Tür mit Rahmen und Griff, Podest und Stufe, Vordach auf zwei Stützen
      for (const s of [-1, 1]) bx(B, du + s * 0.74, y0 + 0.95, hd + 0.13, 0.18, 2.18, 0.22, fc, 0);
      bx(B, du, y0 + 2.95, hd + 0.13, 1.3, 0.18, 0.22, fc, 0);
      bx(B, du, y0 + 0.95, hd + 0.08, 1.3, 2.0, 0.12, o.big ? 0x4a2f1e : [PAL.woodD, 0x2f5d3a, 0x34506b, 0x7a2f24][(hh >>> 25) & 3], MT.BOARD);
      bx(B, du + 0.42, y0 + 1.9, hd + 0.16, 0.1, 0.1, 0.08, 0xc8a24a, 0);
      bx(B, du, y0, hd + 0.75, 2.2, 0.95, 1.1, PAL.stoneD, MT.STONE); bx(B, du, y0, hd + 1.6, 2.2, 0.65, 0.6, PAL.stoneD, MT.STONE);
      bx(R, du, y0 + 3.22, hd + 0.75, 2.5, 0.14, 1.4, rc, rm); bx(R, du, y0 + 3.34, hd + 0.75, 2.44, 0.16, 1.34, PAL.snow, MT.SCHNEE);
      for (const s of [-1, 1]) bx(B, du + s * 1.05, y0 + 0.95, hd + 1.28, 0.12, 2.27, 0.12, PAL.woodD, MT.BOARD);
      // Dachkanten: Traufbretter, Schneewulst an der Traufe und am First, Ortgangbretter an den Giebeln
      for (const s of [-1, 1]) {
        bx(B, 0, ey - 0.3, s * (hd + ov - 0.04), o.w + 2 * ov, 0.3, 0.08, PAL.woodD, MT.BOARD);
        schnee(P(-s * (hw + ov), ey, s * (hd + ov)), P(s * (hw + ov), ey, s * (hd + ov)), [vx * s, vz * s], rise / hd, 0.26, hash01(hh % 9973, s, 3));
        for (const su of [-1, 1]) {
          const E = P(su * (hw + ov), ey, s * (hd + ov)), T = P(su * (hw + ov), y1 + rise, 0);
          quad(B, up(E, -0.3), up(T, -0.3), T, E, su > 0 ? nU : mU, PAL.woodD, MT.BOARD);
          schnee(E, T, [ux * su, uz * su], 0, 0.2, hash01(hh % 9973, s * 2 + su, 4));
        }
      }
      if (!flach) bx(R, 0, y1 + rise - 0.1, 0, o.w + 2 * ov + 0.1, 0.2, 0.5, PAL.snow, MT.SCHNEE);
      // Kamine (das einfache Haus hat nur bei jedem vierten einen), Gauben, Giebelfenster, Holzstoß
      const chim = (cu, cv) => { const yb = y1 + rise * (1 - Math.abs(cv) / hd) - 0.4; bx(B, cu, yb, cv, 0.8, 1.8, 0.8, PAL.stoneD, MT.STONE); bx(R, cu, yb + 1.8, cv, 1.0, 0.16, 1.0, PAL.snow, MT.SNOW); };
      const dorm = (cu, s) => {
        const cv = s * hd * 0.5, yb = y1 + rise * (1 - (Math.abs(cv) + 0.8) / hd), zf = cv + s * 0.84;
        bx(B, cu, yb, cv, 1.7, 1.3, 1.6, wood ? PAL.woodL : wc, wood ? MT.BOARD : wm);
        bx(R, cu, yb + 1.3, cv, 2.0, 0.16, 1.9, rc, rm); bx(R, cu, yb + 1.44, cv, 1.94, 0.16, 1.84, PAL.snow, MT.SCHNEE);
        const A = P(cu - s * 0.5, yb + 0.3, zf), E = P(cu + s * 0.5, yb + 0.3, zf);
        W.win(A, E, up(E, 0.8), up(A, 0.8), s > 0 ? nV : mV, fc, 1, 0.8, fenArt(2), hash01(hh % 9973, Math.round(cu * 10) + 500, s + 2));
      };
      if (o.big && !flach) {
        chim(-hw * 0.5, hd * 0.3); chim(hw * 0.45, -hd * 0.3);
        if (steil) for (const k of o.w > 16 ? [-0.55, 0, 0.55] : [-0.4, 0.4]) for (const s of [-1, 1]) dorm(k * hw, s);
      } else {
        if (o.h % 4 !== 0 && !flach) chim((o.h % 2 ? -1 : 1) * hw * 0.4, (o.h % 3 - 1) * hd * 0.3);
        if (o.h % 5 < 2 && hd > 2.6 && steil) dorm(-hw * 0.3, -1);
        if (!flach) win(3, 0, y1 + rise * 0.2, 0.4, Math.min(0.8, rise * 0.35), false);
        if (o.h % 3 === 1) { const cu = (du > 0 ? -1 : 1) * hw * 0.6; bx(B, cu, y0, hd + 0.5, 1.8, 1.5, 0.7, PAL.wood, MT.LOG); bx(R, cu, y0 + 1.5, hd + 0.5, 2.0, 0.14, 0.9, PAL.snow, MT.SNOW); }
        // Hausbank neben der Tür, Lebensbaum oder Buchskugel an der Hausecke (je nach Haus)
        const side = du > 0 ? -1 : 1;
        if (o.h % 3 !== 1 && (hh >>> 23) & 1 && hw > 3.4) { const cu = side * Math.min(hw - 1.1, Math.abs(du) + 2.6); bx(B, cu, y0, hd + 0.42, 1.5, 1.05, 0.42, PAL.woodL, MT.DECK); bx(B, cu, y0 + 1.05, hd + 0.2, 1.5, 0.5, 0.08, PAL.wood, MT.BOARD); }
        const bush = (cu, cv, r, h, cl) => {
          const T = P(cu, y0 + 0.3 + h, cv), q = [P(cu - r, y0 + 0.3, cv - r), P(cu + r, y0 + 0.3, cv - r), P(cu + r, y0 + 0.3, cv + r), P(cu - r, y0 + 0.3, cv + r)], hy = Math.hypot(r, h), nh = h / hy, ny = r / hy;
          for (let i = 0; i < 4; i++) { const n = [mV, nU, nV, mU][i]; tri(B, q[(i + 1) % 4], q[i], T, [n[0] * nh, ny, n[2] * nh], cl, 0); }
        };
        const gb = (hh >>> 28) & 7;
        if (gb < 3) bush(-side * (hw + 0.75), hd * 0.55, 0.55, 2.6 + gb * 0.5, 0x2c5a34);
        if (gb === 2 || gb === 5) bush(-side * (hw + 0.7), -hd * 0.5, 0.75, 1.1, 0x3d7a3a);
        if (gb === 6) { bush(side * (hw + 0.7), hd + 0.2, 0.5, 2.9, 0x2c5a34); bush(side * (hw + 0.7), hd - 1.2, 0.5, 2.5, 0x31633a); }
      }
    }
  }
  const out = { body: B.build(), roof: R.build(), win: W.build() };
  if (detail) for (const [G, g] of [[B, out.body], [R, out.roof]]) {
    const n = G.lp.length / 6, lp = new Float32Array(n * 3), ln = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { lp[i * 3] = G.lp[i * 6]; lp[i * 3 + 1] = G.lp[i * 6 + 1]; lp[i * 3 + 2] = G.lp[i * 6 + 2]; ln[i * 3] = G.lp[i * 6 + 3]; ln[i * 3 + 1] = G.lp[i * 6 + 4]; ln[i * 3 + 2] = G.lp[i * 6 + 5]; }
    g.setAttribute('aLp', new THREE.BufferAttribute(lp, 3)); g.setAttribute('aLn', new THREE.BufferAttribute(ln, 3));
  }
  return out;
}
// Bahnhof (Gleis entlang x): Empfangsgebäude mit Holzobergeschoss und Uhrtürmchen, Güterschuppen, Bahnsteigdach auf Stützen
function makeTrainStation() {
  const B = new GB(), R = new GB(), W = new GB(), lights = [];
  const wall = 0xefe2c8, shut = 0x2f5d3a, steel = 0x4f5864, dk = 0x2b2b33, bz = -8, fz = -3;
  // Bahnsteig mit Kante, Sicherheitslinie und Rampen
  B.mt(MT.CONCRETE).box(70, 0.9, 6, 0, 0, 0, PAL.stone);
  B.ext([[35, 0], [38.5, 0], [35, 0.9]], 6, PAL.stone); B.ext([[-35, 0], [-35, 0.9], [-38.5, 0]], 6, PAL.stone);
  B.mt(MT.PLAIN).box(70, 0.12, 0.45, 0, 0.8, 2.8, 0x5d5f66); B.box(70, 0.03, 0.3, 0, 0.9, 2.25, PAL.yellow);
  // Empfangsgebäude
  B.mt(MT.STONE).box(22.3, 1.2, 10.3, 0, 0, bz, PAL.stone);
  B.mt(MT.PLASTER).box(22, 3.3, 10, 0, 1.2, bz, wall);
  B.mt(MT.BOARD).box(22.15, 2.3, 10.15, 0, 4.5, bz, PAL.wood);
  B.mt(MT.PLAIN).box(22.3, 0.16, 10.3, 0, 4.42, bz, PAL.woodD);
  snowRoof(B, R, 0, 6.8, bz, 22, 10, 3.6, 1.0, false, PAL.wood);
  [-9.2, -6.4, -3.4, 0, 3.4, 6.4, 9.2].forEach((x, i) => {
    if (i === 2 || i === 4) doorF(B, W, x, 0.9, fz, 1.5, 2.5, 0, 0x4a2f1e);
    else winF(B, W, lights, x, 2.0, fz, i === 3 ? 1.8 : 1.2, 1.5, 0, { shutter: i === 3 ? 0 : shut, glow: i === 3 ? 6 : 0 });
    winF(B, W, null, x, 5.05, fz + 0.08, 1.0, 1.15, 0, { frame: 0x5a3620, flowers: i % 2 === 0 });
  });
  for (const x of [-8, -4, 4, 8]) { winF(B, W, null, x, 2.0, bz - 5, 1.2, 1.5, 1, { shutter: shut }); winF(B, W, null, x, 5.05, bz - 5.08, 1.0, 1.15, 1, { frame: 0x5a3620 }); }
  doorF(B, W, 0, 0.2, bz - 5, 1.3, 2.4, 1, 0x4a2f1e); B.mt(MT.STONE).box(2.4, 0.2, 1.2, 0, 0, bz - 5.6, PAL.stoneD);
  for (const sd of [2, 3]) for (const z of [-2.4, 2.4]) {
    const x = sd === 2 ? 11 : -11;
    winF(B, W, null, x, 2.0, bz + z, 1.2, 1.5, sd, { shutter: shut }); winF(B, W, null, x + (sd === 2 ? 0.08 : -0.08), 5.05, bz + z, 1.0, 1.15, sd, { frame: 0x5a3620 });
  }
  for (const sd of [2, 3]) winF(B, W, null, sd === 2 ? 11 : -11, 7.6, bz, 1.0, 1.0, sd, { frame: 0x5a3620, cross: false });
  // Uhrtürmchen auf dem First, Kamin
  B.mt(MT.BOARD).box(1.6, 2.2, 1.6, 0, 9.7, bz, PAL.woodL);
  R.mt(MT.ROOF).cone(1.55, 1.5, 4, 0, 11.9, bz, PAL.snow, Math.PI / 4); R.mt(MT.PLAIN);
  B.mt(MT.PLAIN); hcyl(B, 0.62, 1.66, 0, 11.1, bz, dk, 'z', 14); hcyl(B, 0.52, 1.7, 0, 11.1, bz, 0xf4f1e8, 'z', 14);
  B.box(0.06, 0.4, 1.74, 0, 11.1, bz, dk); B.box(0.3, 0.06, 1.74, 0.14, 11.07, bz, dk);
  B.cyl(0.05, 0.05, 0.9, 4, 0, 13.3, bz, PAL.metalD);
  B.mt(MT.STONE).box(0.8, 2.4, 0.8, 6, 8.6, bz - 1.6, PAL.stoneD); R.mt(MT.SNOW).box(1.0, 0.22, 1.0, 6, 11.0, bz - 1.6, PAL.snow); R.mt(MT.PLAIN);
  // Güterschuppen mit Schiebetor und Laderampe
  B.mt(MT.STONE).box(9.2, 1.0, 7.2, -17, 0, bz, PAL.stone);
  B.mt(MT.BOARD).box(9, 3.6, 7, -17, 1.0, bz, PAL.woodD);
  snowRoof(B, R, -17, 4.6, bz, 9, 7, 2.0, 0.7, false, PAL.woodD);
  B.mt(MT.BOARD).box(2.8, 2.9, 0.12, -17.6, 1.0, bz + 3.55, PAL.wood); B.mt(MT.PLAIN).box(5.6, 0.1, 0.1, -17, 3.98, bz + 3.6, steel);
  B.mt(MT.CONCRETE).box(9.2, 0.9, 1.6, -17, 0, -3.8, PAL.stone); B.mt(MT.PLAIN);
  for (let k = 0; k < 3; k++) B.mt(MT.BOARD).box(0.9, 0.7, 0.9, -14.4 - (k % 2) * 0.95, 0.9 + (k > 1 ? 0.7 : 0), -3.9, [0x8a6a3a, 0x9c7a48, 0x7a5a34][k]);
  B.mt(MT.PLAIN);
  // Bahnsteigdach: Stützen mit Kopfbändern, Träger, geneigtes Dach mit Rinne, Stationsschild
  R.mt(MT.ROOF).box(64, 0.22, 5.2, 0, 4.05, -0.6, PAL.snow, 0, 0.1); R.mt(MT.PLAIN);
  B.mt(MT.BOARD).box(64, 0.1, 5.1, 0, 3.93, -0.6, PAL.woodD, 0, 0.1); B.mt(MT.PLAIN);
  hcyl(B, 0.1, 64, 0, 3.82, 2.05, PAL.metal, 'x', 6); B.box(62, 0.18, 0.14, 0, 3.72, 1.3, steel);
  for (let x = -30; x <= 30; x += 10) {
    B.cyl(0.13, 0.16, 2.85, 6, x, 0.9, 1.3, steel); B.box(0.09, 1.3, 0.09, x, 3.0, 0.75, steel, 0, 0.9);
    if (Math.abs(x) > 12) B.cyl(0.13, 0.16, 3.2, 6, x, 0.9, -2.6, steel);
    lights.push([x, 3.5, 0, 6]);
  }
  B.box(8, 0.7, 0.1, 0, 3.95, 2.2, 0x2f74e0); B.box(6.4, 0.16, 0.04, 0, 4.22, 2.26, 0xffffff);
  // Bahnsteiguhr, Bänke, Fahrkartenautomat, Fahrplan, Gepäckkarren, Geländer, Lampen und Stationstafeln
  B.box(0.08, 0.55, 0.08, 6, 3.25, 1.3, steel); hcyl(B, 0.5, 0.22, 6, 2.8, 1.3, dk, 'x', 12); hcyl(B, 0.42, 0.26, 6, 2.8, 1.3, 0xf4f1e8, 'x', 12);
  B.box(0.29, 0.28, 0.04, 6, 2.8, 1.3, dk); B.box(0.29, 0.04, 0.2, 6, 2.78, 1.4, dk);
  for (const x of [-8.6, 7.8, 16, -24]) bank(B, x, -2.3, 0, 0.9);
  B.mt(MT.PLAIN).box(0.8, 1.7, 0.5, 5.0, 0.9, -2.6, PAL.red); B.box(0.5, 0.4, 0.04, 5.0, 1.9, -2.33, 0x26303a); B.box(0.3, 0.08, 0.06, 5.0, 1.5, -2.33, 0x1c1f24);
  tafel(B, -5.0, 0.9, -2.6, 1.6, 1.5, 0);
  B.mt(MT.PLAIN).box(1.5, 0.08, 0.8, 12.6, 1.3, -1.9, 0x8a6a3a); B.box(0.06, 0.9, 0.8, 13.35, 1.3, -1.9, steel);
  for (const dx of [-0.5, 0.5]) hcyl(B, 0.2, 0.9, 12.6 + dx, 1.1, -1.9, dk, 'z', 8);
  B.box(0.7, 0.45, 0.5, 12.3, 1.38, -1.9, 0x7a3a2a); B.box(0.55, 0.35, 0.4, 12.95, 1.38, -1.85, 0x2f4f7a); B.box(0.5, 0.3, 0.4, 12.35, 1.83, -1.9, 0x3a6a4a);
  for (const [a, b] of [[12.6, 35], [-35, -22.2]]) {
    for (const y of [1.45, 1.9]) B.box(b - a, 0.06, 0.06, (a + b) / 2, y, -2.9, steel);
    for (let x = a; x <= b + 0.01; x += (b - a) / Math.round((b - a) / 2.3)) B.box(0.07, 1.05, 0.07, x, 0.9, -2.9, steel);
  }
  for (const x of [-33.5, 33.5]) { laterne(B, x, -1.6, 3.2, 0.9); lights.push([x, 4.2, -1.6, 6]); }
  for (const x of [-27, 24]) {
    for (const dx of [-1.3, 1.3]) B.mt(MT.PLAIN).box(0.08, 2.4, 0.08, x + dx, 0.9, -2.4, steel);
    B.box(3.0, 0.7, 0.08, x, 2.55, -2.4, 0x2f74e0); B.box(2.4, 0.16, 0.04, x, 2.82, -2.34, 0xffffff);
  }
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
// Zug aus Triebkopf und drei Wagen (fährt entlang +x): Wagenkasten mit gewölbtem Dach, Drehgestelle, Türen, Stromabnehmer
function makeTrain() {
  const B = new GB(), W = new GB();
  const red = 0xc8443a, dk = 0x22252b, wh = 0xf4f4f4, gr = 0x8a939e, band = 0x2a2f38;
  const sec = [[-1.5, 0.95], [1.5, 0.95], [1.5, 3.55], [1.3, 3.98], [0.7, 4.2], [-0.7, 4.2], [-1.3, 3.98], [-1.5, 3.55]]; // Querschnitt (z, y)
  const ring = (x, sw = 1, sh = 1) => sec.map(([z, y]) => [x, 0.95 + (y - 0.95) * sh, z * sw]);
  const car = (x, L, loco, last) => {
    const x0 = x - L / 2, x1 = x + L / 2;
    if (loco) {
      // Kasten, dann Führerstand mit schräger Front
      const a = ring(x0), b = ring(x1 - 2.3), c = ring(x1 - 1.2, 1, 0.94), e = ring(x1, 0.88, 0.48);
      B.loft(a, a, red, true); B.loft(a, b, red); B.loft(b, c, red); B.loft(c, e, red, true);
      // Frontscheibe über Dach und Dachschrägen, Seitenfenster des Führerstands
      const on = (t) => c.map((p, i) => [p[0] + (e[i][0] - p[0]) * t + 0.05, p[1] + (e[i][1] - p[1]) * t + 0.04, (p[2] + (e[i][2] - p[2]) * t) * 1.01]);
      W.loft(on(0.9).slice(3, 7), on(0.1).slice(3, 7), 0x26303a, false, true);
      for (const s of [-1, 1]) { W.box(1.0, 0.85, 0.08, x1 - 1.85, 2.5, s * 1.5, 0x9fc7e8); B.box(0.06, 0.2, 0.42, x1 + 0.01, 1.35, s * 0.85, 0xfff3c4); B.box(0.05, 0.12, 0.2, x1 + 0.01, 1.1, s * 0.85, 0xc21f1f); }
      B.box(0.06, 0.14, 0.3, x1 - 0.22, 2.56, 0, 0xfff3c4);
      B.box(0.4, 0.55, 2.5, x1 - 0.15, 0.3, 0, dk); B.box(0.5, 0.25, 0.4, x1 + 0.2, 0.7, 0, dk); // Schneeräumer, Kupplung
      // Stromabnehmer
      B.box(1.7, 0.12, 1.0, x - 2, 4.2, 0, dk);
      B.box(0.07, 1.31, 0.07, x - 2.05, 4.12, 0, dk, 0, 0, 0.758); B.box(0.07, 1.24, 0.07, x - 2.1, 5.1, 0, dk, 0, 0, -0.7);
      B.box(0.14, 0.06, 1.9, x - 1.7, 6.18, 0, dk);
    } else B.ext(sec, L, red, 'x', x, 0, 0);
    // weißer Streifen, dunkles Fensterband, Fenster, Türen
    const w0 = loco ? x0 + 1.2 : x0 + 3.5, w1 = loco ? x1 - 5.2 : x1 - 3.5, n = Math.max(1, Math.round((w1 - w0) / 2.2));
    B.box(loco ? L - 2.4 : L - 0.1, 0.32, 3.03, loco ? x - 1.2 : x, 1.72, 0, wh);
    B.box(w1 - w0 + 0.5, 1.15, 3.02, (w0 + w1) / 2, 2.22, 0, band);
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) W.box((w1 - w0) / n - 0.4, 0.9, 0.08, w0 + (k + 0.5) * (w1 - w0) / n, 2.35, s * 1.5, 0x9fc7e8);
    for (const xd of loco ? [x1 - 4.2] : [x0 + 2.1, x1 - 2.1]) for (const s of [-1, 1]) {
      B.box(1.4, 2.5, 0.06, xd, 1.0, s * 1.5, 0xe9e9e9); B.box(0.04, 2.5, 0.08, xd, 1.0, s * 1.5, dk);
      W.box(1.0, 0.9, 0.06, xd, 2.35, s * 1.52, 0x9fc7e8); B.box(1.5, 0.08, 0.3, xd, 0.82, s * 1.55, dk);
    }
    // Dachaufbauten, Untergestell, Drehgestelle mit Rädern
    B.box(L - (loco ? 5.5 : 2), 0.08, 1.3, loco ? x - 1.6 : x, 4.2, 0, gr);
    for (const dx of loco ? [-6] : [-5, 4]) B.box(2.6, 0.3, 1.7, x + dx, 4.24, 0, 0x6f7781);
    B.box(L - 0.8, 0.4, 2.6, x, 0.6, 0, dk); B.box(L * 0.3, 0.5, 2.3, x, 0.18, 0, 0x3a3f47);
    for (const bx of [x0 + 3.2, x1 - 3.4]) {
      B.box(3.0, 0.3, 2.0, bx, 0.28, 0, dk);
      for (const s of [-1, 1]) { B.box(2.9, 0.2, 0.12, bx, 0.34, s * 1.08, 0x3a3f47); for (const dx of [-0.95, 0.95]) hcyl(B, 0.44, 0.16, bx + dx, 0.44, s * 0.9, 0x5b6068, 'z', 12); }
    }
    if (!last) B.box(1.0, 2.9, 2.3, x0 - 0.5, 1.0, 0, 0x2b2e34); // Übergang zum nächsten Wagen
    else { W.box(0.08, 0.9, 1.6, x0 - 0.02, 2.35, 0, 0x9fc7e8); for (const s of [-1, 1]) B.box(0.06, 0.18, 0.3, x0 - 0.02, 1.4, s * 1.05, 0xc21f1f); B.box(0.4, 0.25, 0.4, x0 - 0.2, 0.7, 0, dk); }
  };
  car(0, 18, true); car(-20, 20); car(-41, 20); car(-62, 20, false, true);
  return { body: B.build(), win: W.build() };
}
// Skibus (fährt nach +x, Türen rechts = +z)
function makeBus() {
  const B = new GB();
  const ye = 0xf2c230, dk = 0x1c1f24, glass = 0x26303a;
  B.ext([[-6, 0.5], [5.85, 0.5], [6.0, 0.8], [6.0, 1.35], [5.72, 3.2], [5.3, 3.32], [-5.85, 3.32], [-6, 3.1]], 2.5, ye);
  B.box(11, 0.1, 2.1, -0.3, 3.32, 0, 0xe6e6e6);
  B.box(2.2, 0.28, 1.5, -3.2, 3.4, 0, 0xd0d4d8); B.box(1.4, 0.22, 1.2, 2.2, 3.4, 0, 0xd0d4d8);
  // Fensterband mit Säulen, Zierstreifen, Front- und Heckscheibe, Zielanzeige
  B.box(10.7, 1.1, 2.54, -0.15, 1.75, 0, glass);
  for (let x = -4.75; x < 4.5; x += 1.5) B.box(0.1, 1.1, 2.56, x, 1.75, 0, ye);
  B.box(11.8, 0.16, 2.53, -0.05, 1.42, 0, 0xffffff); B.box(11.8, 0.1, 2.53, -0.05, 1.22, 0, 0x2f74e0);
  B.box(0.06, 1.6, 2.3, 5.885, 1.425, 0, glass, 0, 0, 0.156);
  B.box(0.08, 0.26, 1.7, 5.75, 2.98, 0, 0x111111); B.box(0.03, 0.12, 1.2, 5.8, 3.05, 0, 0xffa630);
  B.box(0.06, 1.0, 2.0, -6.0, 1.9, 0, glass);
  // Türen, Räder, Stoßfänger, Lichter, Spiegel
  for (const x of [4.5, -0.9]) { B.box(1.3, 2.3, 0.06, x, 0.6, 1.26, 0x2c3540); B.box(0.05, 2.3, 0.06, x, 0.6, 1.285, ye); B.box(1.4, 0.06, 0.08, x, 2.9, 1.275, dk); }
  for (const x of [3.9, -3.6]) {
    hcyl(B, 0.62, 2.53, x, 0.52, 0, dk, 'z', 14);
    for (const s of [-1, 1]) { hcyl(B, 0.5, 0.32, x, 0.5, s * 1.12, 0x15161a, 'z', 12); hcyl(B, 0.26, 0.34, x, 0.5, s * 1.12, 0x8f98a2, 'z', 8); }
  }
  B.box(11.4, 0.2, 2.3, 0, 0.32, 0, dk); B.box(0.16, 0.3, 2.54, 5.97, 0.5, 0, dk); B.box(0.16, 0.3, 2.54, -5.97, 0.5, 0, dk);
  for (const s of [-1, 1]) {
    B.box(0.06, 0.2, 0.45, 6.0, 0.95, s * 0.9, 0xfff3c4); B.box(0.06, 0.5, 0.2, -6.0, 1.0, s * 1.05, 0xc21f1f);
    B.box(0.5, 0.08, 0.08, 6.0, 2.9, s * 1.3, dk); B.box(0.1, 0.5, 0.25, 6.25, 2.4, s * 1.38, dk);
  }
  // Skikorb am Heck
  B.box(0.12, 1.3, 1.7, -6.12, 0.9, 0, 0x3a4048);
  for (let k = 0; k < 6; k++) B.box(0.05, 1.5, 0.1, -6.21, 0.85, -0.65 + k * 0.26, [0xd6453a, 0x2f74e0, 0xf4f4f4, 0x2f9d6a, 0xf2a020, 0xd6453a][k]);
  return B.build();
}

// Dorfkirche: Langhaus mit Bogenfenstern und Lisenen, Chor, Sakristei, Turm mit Uhren, Schallfenstern und Zwiebelhaube
function makeChurch() {
  const B = new GB(), R = new GB(), W = new GB();
  const wall = 0xf6f1e6, trim = 0xd9d2c2, cop = 0x4f7d5d, gold = 0xe7c35a, dk = 0x2b2b33, tz = 11;
  B.mt(MT.STONE).box(10.5, 0.9, 18.5, 0, 0, 0, PAL.stone);
  B.mt(MT.PLASTER).box(10, 8, 18, 0, 0, 0, wall);
  B.mt(MT.PLAIN).box(10.36, 0.3, 18.36, 0, 7.7, 0, trim);
  snowRoof(B, R, 0, 8, 0, 10, 18, 5.2, 0.7, true, wall, MT.PLASTER);
  for (const s of [-1, 1]) {
    for (const z of [-6.3, -2.1, 2.1, 6.3]) {
      B.box(0.1, 3.5, 1.5, s * 5.0, 2.5, z, trim); hcyl(B, 0.75, 0.1, s * 5.0, 6.0, z, trim, 'x', 12);
      W.box(0.1, 3.3, 1.1, s * 5.06, 2.7, z, PAL.win); hcyl(W, 0.55, 0.1, s * 5.06, 6.0, z, PAL.win, 'x', 12);
      B.box(0.14, 3.85, 0.07, s * 5.07, 2.7, z, trim); B.box(0.14, 0.07, 1.1, s * 5.07, 4.4, z, trim); B.box(0.3, 0.12, 1.7, s * 5.08, 2.4, z, trim);
    }
    for (const z of [-8.6, -4.2, 0, 4.2, 8.6]) B.box(0.22, 6.8, 0.6, s * 5.04, 0.9, z, trim);
  }
  // Chor (achteckig) mit Kegeldach und Fenster, Sakristei mit Pultdach
  B.mt(MT.STONE).cyl(4.5, 4.5, 0.9, 8, 0, 0, -9, PAL.stone, 0, 0, Math.PI / 8);
  B.mt(MT.PLASTER).cyl(4.3, 4.3, 7.2, 8, 0, 0, -9, wall, 0, 0, Math.PI / 8);
  B.mt(MT.PLAIN).cyl(4.5, 4.5, 0.3, 8, 0, 7.0, -9, trim, 0, 0, Math.PI / 8);
  R.mt(MT.ROOF).cone(4.8, 3.6, 8, 0, 7.3, -9, PAL.snow, Math.PI / 8); R.mt(MT.PLAIN);
  B.box(1.4, 3.5, 0.1, 0, 2.5, -12.97, trim); W.box(1.0, 3.2, 0.1, 0, 2.65, -13.03, PAL.win); B.box(0.07, 3.2, 0.14, 0, 2.65, -13.04, trim);
  B.mt(MT.PLASTER).box(3.2, 3.6, 5, 6.6, 0, -5, wall);
  R.mt(MT.ROOF).box(3.7, 0.3, 5.5, 6.75, 3.7, -5, PAL.snow, 0, 0, -0.25); R.mt(MT.PLAIN);
  winF(B, W, null, 8.2, 1.4, -5, 0.9, 1.1, 2, {}); doorF(B, W, 6.8, 0, -2.5, 0.9, 2.0, 0, 0x4a2f1e);
  // Turm: Sockel, Ecklisenen, Gesimse, Uhren, Schallfenster mit Lamellen
  B.mt(MT.STONE).box(5.5, 0.9, 5.5, 0, 0, tz, PAL.stone);
  B.mt(MT.PLASTER).box(5, 20, 5, 0, 0, tz, wall);
  B.mt(MT.PLAIN);
  for (const y of [7.6, 13.0, 19.7]) B.box(5.4, 0.3, 5.4, 0, y, tz, trim);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.5, 19.7, 0.5, sx * 2.3, 0, tz + sz * 2.3, trim);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const ax = dz !== 0, x = dx * 2.5, z = tz + dz * 2.5, bx = (a, h, t, da, y, dn, col) => (ax ? B.box(a, h, t, da, y, z + dz * dn, col) : B.box(t, h, a, x + dx * dn, y, tz + da, col));
    bx(1.3, 2.4, 0.1, 0, 15.2, 0, dk); hcyl(B, 0.65, 0.1, x, 17.6, z, dk, ax ? 'z' : 'x', 10);
    for (let k = 0; k < 5; k++) bx(1.3, 0.08, 0.16, 0, 15.45 + k * 0.48, 0.02, trim);
    bx(1.7, 0.14, 0.3, 0, 15.0, 0.06, trim);
    if (dz < 0) continue; // die Rückseite verschwindet im Dach des Langhauses
    hcyl(B, 1.22, 0.08, x, 10.4, z, 0x3b3b4a, ax ? 'z' : 'x', 16); hcyl(B, 1.05, 0.14, x, 10.4, z, 0xf4f1e8, ax ? 'z' : 'x', 16);
    bx(0.09, 0.8, 0.04, 0, 10.4, 0.08, dk); bx(0.55, 0.09, 0.04, 0.25, 10.36, 0.08, dk);
    if (ax) W.box(0.5, 1.4, 0.1, 0, 5.2, z + 0.02, PAL.win); else W.box(0.1, 1.4, 0.5, x + dx * 0.02, 5.2, tz, PAL.win);
  }
  // Zwiebelhaube (achteckig) mit Laterne, Kugel und Kreuz
  B.cyl(2.7, 3.75, 1.0, 4, 0, 20, tz, cop, 0, 0, Math.PI / 4);
  B.add(new THREE.LatheGeometry([[2.55, 0], [3.0, 0.7], [3.0, 1.7], [2.35, 2.8], [1.25, 3.6], [0.6, 4.2], [0.45, 4.9], [0.75, 5.2], [0.55, 5.8], [0.14, 7.2], [0.02, 7.5]].map((p) => new THREE.Vector2(p[0], p[1])), 8), cop, B.mat(0, 21, tz, Math.PI / 8));
  B.sphere(0.32, 0, 28.6, tz, gold, 1, 6); B.cyl(0.07, 0.07, 2.0, 5, 0, 28.6, tz, gold); B.box(1.2, 0.14, 0.14, 0, 29.8, tz, gold);
  // Portal mit Bogenfeld, Stufen und Vordach, Laternen, Grabkreuze
  B.mt(MT.STONE).box(4.2, 0.3, 1.8, 0, 0, 14.3, PAL.stoneD); B.box(3.2, 0.6, 0.9, 0, 0, 13.95, PAL.stoneD); B.mt(MT.PLAIN);
  hcyl(B, 1.19, 0.1, 0, 3.9, 13.5, trim, 'z', 12); hcyl(B, 1.0, 0.16, 0, 3.9, 13.5, 0x4a2f1e, 'z', 12);
  doorF(B, W, 0, 0.9, 13.5, 1.9, 3.0, 0, 0x4a2f1e); B.box(0.05, 3.0, 0.14, 0, 0.9, 13.52, 0x2f1e12);
  for (const s of [-1, 1]) { B.mt(MT.BOARD).box(0.22, 4.5, 0.22, s * 1.7, 0.3, 15.0, PAL.woodD); laterne(B, s * 3.0, 15.4); }
  B.mt(MT.BOARD).box(3.8, 0.2, 0.2, 0, 4.72, 15.0, PAL.woodD); B.prism(1.8, 3.8, 1.05, 0, 4.9, 14.4, PAL.woodD, Math.PI / 2);
  R.mt(MT.ROOF).roof(1.8, 3.8, 1.1, 0, 4.95, 14.4, PAL.snow, Math.PI / 2, 0.25, 0.2); R.mt(MT.PLAIN);
  for (let k = 0; k < 4; k++) {
    const z = -6.5 + k * 1.9;
    B.mt(MT.STONE).box(0.6, 0.25, 0.3, -7.6, 0, z, PAL.stoneD); B.mt(MT.PLAIN).box(0.08, 1.0, 0.08, -7.6, 0.25, z, dk); B.box(0.5, 0.08, 0.08, -7.6, 0.9, z, dk);
  }
  return { body: B.build(), roof: R.build(), win: W.build(), lights: [[0, 3.4, 15.4, 8]] };
}
// Bushaltestelle: Wartehäuschen aus Glas mit Rahmen, Bank, Fahrplanvitrine, Haltestellenschild
function makeBusStop() {
  const B = new GB(), R = new GB(), fr = 0x3b424c, gn = 0x2f6a4a;
  B.mt(MT.CONCRETE).box(7.2, 0.14, 3.4, 0, 0, 0, 0x8d8f94); B.mt(MT.STONE).box(7.2, 0.2, 0.3, 0, 0, 1.75, PAL.stoneD); B.mt(MT.PLAIN);
  for (const x of [-3, -1, 1, 3]) B.box(0.1, 2.5, 0.1, x, 0.14, -1.2, fr);
  for (const x of [-3, 3]) { B.box(0.1, 2.5, 0.1, x, 0.14, 1.0, fr); B.box(0.04, 2.0, 1.5, x, 0.5, -0.4, PAL.glass); B.box(0.1, 0.1, 2.3, x, 2.6, -0.1, fr); B.box(0.08, 0.08, 1.5, x, 0.44, -0.4, fr); }
  for (const z of [-1.2, 1.0]) B.box(6.1, 0.1, 0.1, 0, 2.6, z, fr);
  B.box(6.1, 0.08, 0.08, 0, 0.44, -1.2, fr);
  for (const x of [-2, 0, 2]) B.box(1.9, 2.0, 0.04, x, 0.5, -1.2, PAL.glass);
  B.box(1.5, 1.7, 0.1, 2.0, 0.6, -1.12, 0x2b2f36); B.box(1.3, 1.5, 0.04, 2.0, 0.7, -1.06, 0xf2ede0); B.box(1.0, 0.14, 0.02, 2.0, 1.92, -1.035, 0x2f74e0);
  for (let k = 0; k < 5; k++) B.box(0.95, 0.05, 0.02, 2.0, 1.7 - k * 0.2, -1.035, 0x7d8794);
  B.box(6.7, 0.08, 2.9, 0, 2.7, -0.1, fr, 0, -0.06);
  R.mt(MT.ROOF).box(6.8, 0.2, 3.0, 0, 2.78, -0.1, PAL.snow, 0, -0.06); R.mt(MT.PLAIN);
  bank(B, -0.9, -0.75, 0, 0.14);
  B.mt(MT.PLAIN).cyl(0.22, 0.18, 0.7, 8, -2.5, 0.14, 0.55, gn); B.cyl(0.24, 0.24, 0.06, 8, -2.5, 0.84, 0.55, 0x1c1f24);
  // Haltestellenschild mit „H“ und Fahrplan am Mast
  B.cyl(0.06, 0.06, 3.0, 6, 4, 0, 1, PAL.dark);
  hcyl(B, 0.62, 0.06, 4, 3.2, 1, gn, 'z', 14); hcyl(B, 0.54, 0.1, 4, 3.2, 1, PAL.yellow, 'z', 14);
  for (const dx of [-0.17, 0.17]) B.box(0.09, 0.52, 0.13, 4 + dx, 2.94, 1, gn);
  B.box(0.3, 0.09, 0.13, 4, 3.16, 1, gn); B.box(0.5, 0.7, 0.06, 4, 1.3, 1.07, 0xf2ede0);
  return { body: B.build(), roof: R.build(), win: null, lights: [[0, 2.3, 0, 7]] };
}

// Lifte: Stationen (lokal +x = bergauf)
// gewölbtes Dach (Tonne) entlang x: Länge L, Spannweite S, Stich rise, Kämpferhöhe y
function vaultRoof(G, cx, y, L, S, rise, color, th = 0.35) {
  const r = (S * S / 4 + rise * rise) / (2 * rise), cy = y + rise - r, a0 = Math.asin(S / 2 / r), N = 16;
  const P = [];
  for (const off of [0, th]) for (let i = 0; i < N; i++) {
    const t0 = -a0 + 2 * a0 * i / N, t1 = -a0 + 2 * a0 * (i + 1) / N, rr = r + off;
    const z0 = Math.sin(t0) * rr, y0 = cy + Math.cos(t0) * rr, z1 = Math.sin(t1) * rr, y1 = cy + Math.cos(t1) * rr;
    P.push(cx - L / 2, y0, z0, cx + L / 2, y0, z0, cx + L / 2, y1, z1, cx - L / 2, y0, z0, cx + L / 2, y1, z1, cx - L / 2, y1, z1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  G.add(g, color);
}
// Absperrgitter der Warteschlange (rot), Bahnen entlang x hinter der Station
function queueMaze(B, x0, x1, w, lanes) {
  const gap = w / lanes;
  B.mt(MT.PLAIN);
  for (let k = 0; k <= lanes; k++) {
    const z = -w / 2 + k * gap, a = k % 2 ? x0 + 1.4 : x0, b = k % 2 ? x1 : x1 - 1.4;
    const len = Math.abs(b - a);
    for (let x = Math.min(a, b); x <= Math.max(a, b) + 0.01; x += 2.4) B.cyl(0.05, 0.05, 1.0, 5, x, 0, z, 0x3b3b44);
    B.box(len, 0.7, 0.04, (a + b) / 2, 0.2, z, 0xd6453a);
    B.box(len, 0.08, 0.06, (a + b) / 2, 0.95, z, 0xf2f2f2);
  }
  // Drehkreuze am Zugang
  for (let k = 0; k < lanes; k++) { const z = -w / 2 + (k + 0.5) * gap; B.box(0.5, 1.0, 0.3, x1 + 0.4, 0, z - gap * 0.3, 0x9aa4ae); B.box(0.52, 0.12, 0.32, x1 + 0.4, 1.0, z - gap * 0.3, 0xf2b134); }
}
// Station kuppelbarer Bahnen (Stationstyp 'modern'): aufgeständerter Stationskörper über der Seilebene mit getönter,
// gerippter Glashaube auf Betonpfeiler und Stahlstütze, darunter die offene Einstiegsebene. Koordinaten wie makeStation
// (Ursprung am Boden unter dem Umlenkrad, x entlang der Seillinie); u = −N·x zeigt zur Strecke hin.
// style: Index in STATION_STYLES; through: der Folgeabschnitt läuft hinten hinaus (Stirnseite am Rad offen).
// Grundfläche, Seilhöhe, Umlenkrad, Einstieg, Ausstieg und Anstellgitter wie bisher: Fahrzeuge und Gäste bewegen sich danach.
function makeTerminal(type, top, color, style, through) {
  const B = new GB(), R = new GB(), W = new GB(), Gl = new GB();
  const def = LIFTS[type], col = color ?? def.color, S = STATION_STYLES[style] || STATION_STYLES[0];
  const lights = [], N = top ? 1 : -1, X = (u) => -N * u;
  const tr = liftTrack(type), SH = STATION_H.modern, L = 22, Wd = 2 * tr + 7, span = Wd + 1.4;
  const u0 = -(tr + 2), u1 = L / 2 - 0.5, hb = tr + 1.3, yb = SH + 0.45, yg = yb + 0.9, ar = 2.3, yr = yb + 3.2, rz = hb - ar;
  const len = u1 - u0, um = (u0 + u1) / 2, steel = 0x8f99a5;
  // halbe Breite der Fahrzeuge: Treppe und Geländer bleiben außerhalb der Fahrspur
  const hw = Math.max(def.carrier === 'gondola' || def.carrier === 'kombi' ? 1.1 * CARRIER_SCALE : 0, def.seats * 0.65 * CARRIER_SCALE / 2);
  // Quader in u-Koordinaten: Länge lu entlang u, Mitte uc
  const bx = (G, lu, h, w, uc, y, z, c) => G.box(lu, h, w, X(uc), y, z, c);
  // Querschnitt-Teile (Profil in z-y) entlang u: x und z tauschen, dann an den Anfang schieben
  const SW = new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
  const atU = (ua, ub) => new THREE.Matrix4().makeTranslation(Math.min(X(ua), X(ub)), 0, 0).multiply(SW);
  const arcU = (G, cz, r, a0, a1, ua, ub, seg, c) => G.arc(cz, yg, r, a0, a1, Math.min(X(ua), X(ub)), Math.max(X(ua), X(ub)), seg, c, SW);
  // Umriss des Stationskörpers, um o vergrößert: Wanne unten, Viertelbögen an den Seiten, Dachrücken
  const sect = (o, n = 6) => {
    const P = [[-hb - o, yb - o], [hb + o, yb - o], [hb + o, yg]];
    for (let i = 1; i <= n; i++) { const t = i / n * Math.PI / 2; P.push([rz + Math.cos(t) * (ar + o), yg + Math.sin(t) * (ar + o)]); }
    for (let i = 0; i < n; i++) { const t = Math.PI / 2 + i / n * Math.PI / 2; P.push([-rz + Math.cos(t) * (ar + o), yg + Math.sin(t) * (ar + o)]); }
    P.push([-hb - o, yg]);
    return P.map(([a, b]) => new THREE.Vector2(a, b));
  };
  // Stirnrahmen: 0,3 m größer als der Querschnitt, innen offen
  const ring = (ua, ub) => {
    const sh = new THREE.Shape(sect(0.3)); sh.holes.push(new THREE.Path(sect(-0.05)));
    B.mt(MT.LACK).add(new THREE.ExtrudeGeometry(sh, { depth: Math.abs(ub - ua), bevelEnabled: false, curveSegments: 1 }), S.frame, atU(ua, ub));
  };
  // Drehkörper um die senkrechte Achse am Ende u0 (Nase), halbe Drehung nach hinten
  const lathe = (G, pts, c, seg = 20) => G.round(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, N > 0 ? 0 : Math.PI, Math.PI), c, G.mat(X(u0), 0, 0));
  const nose = S.nose && !through;

  // Bodenplatte, Umlenkrad, Laufschienen (wie bisher; die Schienen reichen bis an die Wanne)
  B.mt(MT.CONCRETE).box(L + 2, 0.7, Wd + 2, 0, 0, 0, 0xc9c5be);
  B.mt(MT.PLAIN);
  { const TL = L * 0.42, xs = N * 0.2, xe = -N * TL; for (const sz of [-tr, tr]) B.box(Math.abs(xe - xs), 0.35, 0.3, (xs + xe) / 2, SH + 0.1, sz, 0x4f5864); }
  B.cyl(tr, tr, 0.4, 28, 0, SH - 0.2, 0, PAL.metalD);
  // Stationskörper: Wanne (oben offen, durch das Glas sieht man hinein), Akzentband in Liftfarbe 5 cm größer
  B.mt(MT.LACK);
  bx(B, len, 0.15, 2 * hb, um, yb, 0, S.body);
  for (const s of [-1, 1]) bx(B, len, 0.9, 0.12, um, yb, s * (hb - 0.06), S.body);
  bx(B, 0.12, 0.9, 2 * hb, u1 - 0.06, yb, 0, S.body);
  if (!nose) bx(B, 0.12, 0.9, 2 * hb, u0 + 0.06, yb, 0, S.body);
  B.mt(MT.PLAIN);
  for (const s of [-1, 1]) bx(B, len + 0.1, 0.35, 0.06, um, yb - 0.05, s * (hb + 0.02), col);
  bx(B, 0.06, 0.35, 2 * hb + 0.1, u1 + 0.02, yb - 0.05, 0, col);
  if (!nose) bx(B, 0.06, 0.35, 2 * hb + 0.1, u0 - 0.02, yb - 0.05, 0, col);
  // Verglasung: je Längsseite ein Viertelbogen; Rippen alle 1,1 m, 5 cm vor dem Glas
  arcU(Gl, rz, ar, 0, Math.PI / 2, u0, u1, 8, S.glass); arcU(Gl, -rz, ar, Math.PI / 2, Math.PI, u0, u1, 8, S.glass);
  B.mt(MT.LACK);
  for (let u = u0 + 1.1; u < u1 - 0.4; u += 1.1) { arcU(B, rz, ar + 0.05, 0, Math.PI / 2, u - 0.04, u + 0.04, 8, S.frame); arcU(B, -rz, ar + 0.05, Math.PI / 2, Math.PI, u - 0.04, u + 0.04, 8, S.frame); }
  // Dachrücken zwischen den Bögen, darauf Schnee; Stirnrahmen zur Strecke
  bx(B, len, 0.15, 2 * rz + 0.1, um, yr, 0, S.body);
  R.mt(MT.ROOF); bx(R, len + 0.1, 0.12, 2 * rz + 0.3, um, yr + 0.15, 0, PAL.snow);
  ring(u1 - 0.2, u1 + 0.3);
  // Stirnseite am Rad: gerundete Nase (Stil) oder Rahmen mit Glaswand; bei Durchfahrt offen
  if (nose) {
    B.mt(MT.LACK); lathe(B, [[0, yb], [hb, yb]], S.body); lathe(B, [[hb, yb], [hb, yg]], S.body);
    B.mt(MT.GLAS); lathe(B, Array.from({ length: 7 }, (_, i) => [rz + Math.cos(i / 6 * Math.PI / 2) * ar, yg + Math.sin(i / 6 * Math.PI / 2) * ar]), S.glass);
    B.mt(MT.LACK); lathe(B, [[rz, yr], [rz, yr + 0.15], [0, yr + 0.15]], S.body);
    B.mt(MT.PLAIN); lathe(B, [[hb + 0.05, yb - 0.05], [hb + 0.05, yb + 0.3]], col);
    R.mt(MT.ROOF); lathe(R, [[rz + 0.15, yr + 0.15], [rz + 0.15, yr + 0.27], [0, yr + 0.27]], PAL.snow);
    // Rippen über die Nase (Meridiane)
    B.mt(MT.LACK);
    for (let k = 1; k < 4; k++) {
      const f = (N > 0 ? 0 : Math.PI) + k / 4 * Math.PI, P = [];
      for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2, r = rz + Math.cos(t) * (ar + 0.04); P.push([X(u0) + Math.sin(f) * r, yg + Math.sin(t) * (ar + 0.04), Math.cos(f) * r]); }
      B.tube(P, 0.04, S.frame, 4);
    }
  } else {
    ring(u0 - 0.3, u0 + 0.2);
    if (!through) Gl.add(new THREE.ShapeGeometry(new THREE.Shape(sect(-0.05)), 1), S.glass, atU(u0 + 0.05, u0 + 0.05));
  }
  // Innenleben: Reifenförderer je Seilseite mit Träger, Antrieb über dem Rad, Lichtband unter dem Dachrücken
  B.mt(MT.PLAIN);
  for (const sz of [-tr, tr]) {
    for (let u = 1.5; u <= u1 - 1; u += 0.7) hcyl(B, 0.24, 0.18, X(u), yb + 0.55, sz, 0x1c1e22, 'z', 6);
    bx(B, u1 - 2.5 + 0.4, 0.25, 0.2, (1.5 + u1 - 1) / 2, yb + 0.8, sz, 0x5f6873);
  }
  bx(B, 2.2, 1.4, 1.6, 0, yb + 0.15, 0, 0x4f5864);
  W.mt(MT.PLAIN); bx(W, len - 1, 0.06, 0.4, um, yr - 0.07, 0, 0xfff2d0);
  // Tragwerk: Betonpfeiler mit Kopfplatte, Stahlstütze zur Strecke hin (beide auf z = 0 zwischen den Fahrspuren)
  B.mt(MT.CONCRETE); bx(B, 1.4, yb - 1.0, 1.8, 2.2, 0.7, 0, 0xc9c5be); bx(B, 2.0, 0.3, 2.4, 2.2, yb - 0.3, 0, 0xc9c5be);
  B.mt(MT.PLAIN);
  B.round(new THREE.CylinderGeometry(0.25, 0.25, yb - 0.7, 10), steel, B.mat(X(u1 - 2.5), (yb + 0.7) / 2, 0));
  bx(B, 0.8, 0.06, 0.8, u1 - 2.5, 0.7, 0, steel); bx(B, 0.9, 0.12, 0.9, u1 - 2.5, yb - 0.12, 0, steel);
  // Wartungstreppe mit Podest und Geländer auf der Seite der Bedienkabine, außerhalb der Fahrspur
  {
    const z0 = -Math.max(hb + 0.5, tr + hw + 0.4), zc = z0 - 0.5, ua = 7, ub = 3, n = 10;
    for (const s of [-1, 1]) limbBox(B, [X(ua + 0.15), 0.7, zc + s * 0.48], [X(ub - 0.1), yb + 0.05, zc + s * 0.48], 0.06, 0.25, steel);
    for (let i = 1; i <= n; i++) { const f = (i - 0.5) / n; bx(B, 0.3, 0.05, 0.92, ua + (ub - ua) * f, 0.7 + (yb - 0.7) * f, zc, 0x6f7a86); }
    bx(B, 2.4, 0.1, -z0 - hb + 1.0, ub - 1.2, yb - 0.1, (z0 - 1.0 - hb) / 2, steel);
    const zo = zc - 0.5, yh = yb + 1.0;
    B.tube([[X(ua + 0.15), 1.65, zo], [X(ub), yh, zo], [X(ub - 2.4), yh, zo], [X(ub - 2.4), yh, -hb - 0.05]], 0.03, steel, 4);
    B.tube([[X(ua + 0.15), 0.7, zo], [X(ua + 0.15), 1.65, zo]], 0.03, steel, 4);
    for (const u of [ub, ub - 2.4]) B.tube([[X(u), yb, zo], [X(u), yh, zo]], 0.03, steel, 4);
  }
  // Einstiegsband (Tal) bzw. Ausstiegsrampe (Berg) auf der Bergfahrtseite (wie bisher)
  const lx = -N * (L * 0.3);
  B.mt(MT.PLAIN).box(6, 0.12, 2.4, lx, 0.7, tr, top ? 0xf2f2f2 : 0x2a2a30);
  if (!top) {
    for (const sg of [-1, 1]) B.box(6, 0.18, 0.12, lx, 0.72, tr + sg * 1.26, col);
    // Zutrittsschranken (vier Pfosten mit gelben Klappen) und zwei Info-Säulen am Zugang
    const gx = lx - 4.2, zs = [-1.3, -0.433, 0.433, 1.3];
    for (const z of zs) B.box(0.12, 1.0, 0.12, gx, 0.7, tr + z, 0x9aa4ae);
    for (let k = 0; k < 3; k++) B.box(0.04, 0.3, 0.7, gx, 1.25, tr + (zs[k] + zs[k + 1]) / 2, 0xf2b134);
    for (const z of [-1.9, 1.9]) { B.box(0.35, 2.0, 0.35, gx + N * 1.2, 0.7, tr + z, 0x2a2d33); B.box(0.37, 0.16, 0.37, gx + N * 1.2, 2.2, tr + z, 0x2f9d6a); }
  } else B.box(5, 0.5, 2.4, lx - N * 5.2, 0.2, tr, 0xf2f2f2, 0, 0, N * 0.12);
  // Schild in Liftfarbe an der Stirn zur Strecke
  bx(B, 0.1, 0.6, hb * 1.2, u1 + 0.05, yb + 0.15, 0, col); bx(B, 0.04, 0.14, hb, u1 + 0.12, yb + 0.38, 0, 0xffffff);
  // Bedienkabine (gleiche Lage wie bisher): Steinsockel, Putzkörper, Scheibe über die Front, Flachdach, Uhr und Anzeigetafel
  const cz = -span / 2 - 2.2, cu = L / 2 - 4, cx = X(cu);
  B.mt(MT.STONE).box(4.4, 0.7, 3.6, cx, 0, cz, PAL.stone);
  B.mt(MT.PLASTER).box(4.2, 2.6, 3.4, cx, 0.7, cz, 0xd9dcdf);
  B.mt(MT.LACK).box(4.8, 0.22, 4.0, cx, 3.3, cz, S.frame);
  R.mt(MT.ROOF).box(4.8, 0.25, 4.0, cx, 3.52, cz, PAL.snow);
  W.mt(MT.PLAIN).box(3.8, 1.3, 0.08, cx, 1.7, cz + 1.72, PAL.win); W.box(0.08, 1.2, 2.4, X(cu + 2.12), 1.8, cz, PAL.win);
  B.mt(MT.PLAIN);
  { const wx = X(cu - 2.12); hcyl(B, 0.35, 0.06, wx, 2.75, cz - 0.8, 0xf4f4f4, 'x', 12); B.box(0.04, 0.26, 0.04, wx + N * 0.05, 2.73, cz - 0.8, 0x2a2a30); B.box(0.04, 0.04, 0.2, wx + N * 0.05, 2.73, cz - 0.72, 0x2a2a30);
    B.box(0.06, 0.8, 1.4, wx, 1.5, cz + 0.6, 0x1f2329); W.box(0.04, 0.12, 1.1, wx + N * 0.04, 1.95, cz + 0.6, 0xffc46a); W.box(0.04, 0.12, 1.1, wx + N * 0.04, 1.65, cz + 0.6, 0x9be38f); }
  lights.push([cx, 2.6, cz + 2.6, 7]);
  if (!top) {
    queueMaze(B, -L / 2 - 13, -L / 2 - 1.2, Wd - 2, 4);
    // Maschinenraum mit Glasfront im Stil der Station
    const mz = span / 2 + 3.2, mx = N * (L / 2 - 5);
    B.mt(MT.LACK).box(9, 4.2, 4.6, mx, 0, mz, S.body);
    B.mt(MT.PLAIN).box(9.08, 0.35, 4.68, mx, 0.3, mz, col);
    W.mt(MT.PLAIN).box(7.6, 2.0, 0.08, mx, 1.6, mz + 2.32, PAL.win);
    B.mt(MT.LACK).box(9.6, 0.2, 5.2, mx, 4.2, mz, S.frame);
    R.mt(MT.ROOF).box(9.6, 0.3, 5.2, mx, 4.4, mz, PAL.snow);
    B.mt(MT.PLAIN).box(4, 0.7, 0.1, mx, 3.3, mz + 2.36, col);
    lights.push([mx, 2.4, mz + 3.2, 8]);
    // Mülleimer, Pistenplan, Bank und Schneestangen an der Warteschlange (wie bisher)
    B.mt(MT.PLAIN).cyl(0.26, 0.24, 0.95, 8, -L / 2 - 2.2, 0.7, -Wd / 2 + 1.2, 0x2f4a3a); B.box(0.6, 0.08, 0.6, -L / 2 - 2.2, 1.65, -Wd / 2 + 1.2, 0x2b2b33);
    B.box(1.8, 1.1, 0.1, -L / 2 - 2.2, 1.3, -Wd / 2 + 2.6, 0x3b4a5a); B.box(1.5, 0.8, 0.04, -L / 2 - 2.2, 1.45, -Wd / 2 + 2.67, 0xdde6ee);
    bank(B, -L / 2 - 5.0, -Wd / 2 + 1.4, Math.PI / 2);
    for (const [x, z] of [[-L / 2 - 2.4, Wd / 2 + 1.2], [L / 2 + 2.4, Wd / 2 + 1.2], [-L / 2 - 2.4, -Wd / 2 - 1.2], [L / 2 + 2.4, -Wd / 2 - 1.2]]) B.cyl(0.06, 0.06, 1.7, 4, x, 0.7, z, 0xf2c230);
  } else { B.mt(MT.PLAIN); for (const sg of [-1, 1]) B.box(8, 0.8, 0.05, L / 2 + 4, 0.2, sg * (Wd / 2 - 1), 0xd6453a); }
  // Lichtschein unter dem Stationskörper (Einstiegsebene)
  for (const u of [0, 4, 8]) lights.push([X(u), yb - 0.4, 0, 3.5]);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN); W.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: W.build(), glass: Gl.empty ? null : Gl.build(), lights };
}
// Station der 3S-Bahn: Baukörper mit senkrechter Lärchenschalung auf Betonsockel, darüber eine getönte Glastonne mit
// dunklen Rippen. Zur Strecke hin kragt die Tonne als Vordach aus und steigt dabei an, weil das Seil im Spiel an beiden
// Stationen von oben hereinkommt (Fahrwerk und Kabinen bleiben so unter dem Glas). Am Berg trägt eine Stahlstütze
// zwischen den Fahrspuren das Vordach, im Tal zwei Streben; dort steht seitlich der Anbau mit Kassa und Kabinenbahnhof.
// Die Rückseite ist offen: am Berg der Ausgang, im Tal der Zugang vom Anstellbereich.
// Koordinaten wie makeStation (Ursprung am Boden unter dem Umlenkrad); u = −N·x zeigt zur Strecke hin.
// Seilhöhe, Spurweite und Umlenkradius bleiben, wie die Fahrzeuge sie fahren (carPos): Die Fahrspuren (Breite 2·lane um
// z = ±tr, hinten der Halbkreis ums Rad) sind frei, quer über die Spuren läuft unterhalb von ys − 0,6 nichts.
function makeStation3S(type, top, color, through) {
  const B = new GB(), R = new GB(), W = new GB(), Gl = new GB();
  const def = LIFTS[type], col = color ?? def.color, lights = [];
  const N = top ? 1 : -1, X = (u) => -N * u;
  const tr = liftTrack(type), SH = STATION_H[def.station];
  const hb = tr + 4.5, hv = tr + 2.7, lane = 2.2;      // halbe Breite von Baukörper und Glastonne, halbe Fahrspur
  const uR = -15, uF = top ? 5 : 7, uC = top ? 16 : 15; // Rückwand, Stirn des Baukörpers, Ende des Vordachs
  const sl = 0.4, yP = 0.5, yS = 1.5, ys = SH + 2.0, yT = ys + 0.3, rise = 4.0; // Vordach-Steigung, Bahnsteig, Sockel, Kämpfer, Attika, Stich
  const wood = 0xc4a888, dark = 0x25272c, steel = 0x2b2d32, frame = 0x34373d, conc = 0xd2cec7, deck = 0xb4b1ab, tint = 0x3a3230;
  const bx = (G, lu, h, w, uc, y, z, c) => G.box(lu, h, w, X(uc), y, z, c);
  const bu = (G, ua, ub, h, w, y, z, c) => G.box(Math.abs(ub - ua), h, w, X((ua + ub) / 2), y, z, c); // Quader von ua bis ub
  // Glastonne: Querschnitt als Superellipse (flacher Rücken, enge Schultern); vor dem Baukörper steigt sie an
  const vy = (u) => ys + Math.max(0, u - uF) * sl;
  const NP = 12, E = 2 / 2.6;
  const ring = (u, o = 0) => Array.from({ length: NP + 1 }, (_, k) => {
    const t = Math.PI * k / NP, c = Math.cos(t);
    return [X(u), vy(u) + Math.pow(Math.max(0, Math.sin(t)), E) * (rise + o), Math.sign(c) * Math.pow(Math.abs(c), E) * (hv + o)];
  });
  Gl.loft(ring(uR), ring(uF), tint, false, true); Gl.loft(ring(uF), ring(uC), tint, false, true);
  if (!through) { // Glasgiebel hinten
    const P = [], g = ring(uR + 0.1);
    for (let i = 0; i < NP; i++) P.push(X(uR + 0.1), ys, 0, ...g[i], ...g[i + 1]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); Gl.add(geo, tint);
  }
  // Rippen: Band außen auf dem Glas und Steg nach innen; an den Enden breiter
  B.mt(MT.LACK);
  const rib = (u, w) => { B.loft(ring(u - w / 2, 0.05), ring(u + w / 2, 0.05), frame, false, true); B.loft(ring(u, 0.05), ring(u, -0.18), frame, false, true); };
  for (const [ua, ub] of [[uR, uF], [uF, uC]]) {
    const n = Math.round((ub - ua) / 2.2);
    for (let i = ua === uR ? 0 : 1; i <= n; i++) { const end = (i === 0 && ua === uR) || (i === n && ub === uC); rib(end ? (i ? ub - 0.15 : ua + 0.15) : ua + (ub - ua) * i / n, end ? 0.3 : 0.1); }
    // Pfetten unter dem Glas (First und Schultern), Randträger am Kämpfer
    for (const k of [3, 6, 9]) limbBox(B, ring(ua, -0.08)[k], ring(ub, -0.08)[k], 0.12, 0.12, frame);
    for (const s of [-1, 1]) limbBox(B, [X(ua), vy(ua) - 0.3, s * hv], [X(ub), vy(ub) - 0.3, s * hv], 0.6, 0.4, steel);
  }
  // Vordach: Band in Liftfarbe am Randträger, vorn die Einfahrtführungen
  B.mt(MT.PLAIN);
  for (const s of [-1, 1]) {
    limbBox(B, [X(uF + 0.3), vy(uF + 0.3) - 0.3, s * (hv + 0.22)], [X(uC), vy(uC) - 0.3, s * (hv + 0.22)], 0.3, 0.06, col);
    limbBox(B, [X(uC - 0.6), vy(uC - 0.6) - 0.35, s * hv], [X(uC + 2.3), vy(uC + 2.3) + 0.15, s * (hv + 0.6)], 0.14, 0.6, 0xaab2ba);
  }
  // Bodenplatte; Bahnsteige: Insel zwischen den Spuren, außen an den Wänden, hinten quer mit Rampe zur offenen Rückseite
  B.mt(MT.CONCRETE);
  bu(B, uR - 1, top ? uF + 1 : 16, 0.2, 2 * hb + 2, 0, 0, conc);
  bu(B, 0, uF - 0.3, yP - 0.2, 2 * (tr - lane), 0.2, 0, deck); B.cyl(tr - lane, tr - lane, yP - 0.2, 20, 0, 0.2, 0, deck);
  for (const s of [-1, 1]) bu(B, -tr - lane - 0.2, uF - 0.4, yP - 0.2, hb - 0.2 - tr - lane, 0.2, s * (hb - 0.2 + tr + lane) / 2, deck);
  bu(B, -12.6, -tr - lane - 0.2, yP - 0.2, 2 * hb - 0.4, 0.2, 0, deck);
  B.prism(2 * hb - 2.8, 2.4, yP - 0.2, X(-13.8), 0.2, 0, deck, Math.PI / 2, -N * 1.2);
  // Sockel, Holzschalung, dunkle Innenseite; an Stirn und Rückseite nur die Eckpfeiler (Stirn und Ausgang offen)
  for (const s of [-1, 1]) {
    bu(B.mt(MT.CONCRETE), uR, uF, yS, 0.5, 0, s * (hb - 0.1), conc);
    bu(B.mt(MT.BOARD), uR, uF, yT - yS, 0.4, yS, s * hb, wood);
    bu(B.mt(MT.LACK), uR + 0.3, uF - 0.3, yT - yS - 0.5, 0.06, yS, s * (hb - 0.24), 0x34373d);
    for (const u of [uR + 0.2, uF - 0.2]) { bx(B.mt(MT.CONCRETE), 0.5, yS, 1.6, u, 0, s * (hb - 0.65), conc); bx(B.mt(MT.BOARD), 0.4, yT - yS, 1.6, u, yS, s * (hb - 0.6), wood); }
    // Dachstreifen zwischen Glastonne und Attika, darauf Schnee
    bu(B.mt(MT.LACK), uR, uF, 0.25, hb - hv + 0.2, ys - 0.25, s * (hb + hv) / 2, dark);
    bu(R.mt(MT.ROOF), uR + 0.2, uF - 0.2, 0.18, hb - hv - 0.45, ys, s * ((hb + hv) / 2 + 0.03), PAL.snow);
  }
  // Holzblende oben an der Stirn: zwischen und neben den Fahrspuren, an den Spuren offen (dort fahren die Fahrwerke durch)
  const slot = (u) => {
    B.mt(MT.BOARD);
    bx(B, 0.4, yT - ys + 0.6, 2 * (tr - 1.5), u, ys - 0.6, 0, wood);
    for (const z of [-2.6, 2.6]) bx(B, 0.16, rise - 0.5, 0.16, u, yT - 0.1, z, frame); // an der Glastonne aufgehängt
    for (const s of [-1, 1]) bx(B, 0.4, yT - ys + 0.6, hb - 1.3 - tr - 1.5, u, ys - 0.6, s * (hb - 1.3 + tr + 1.5) / 2, wood);
  };
  slot(uF - 0.2);
  // Rückseite: Holzblende über dem Ausgang mit Schriftzug; bei Durchfahrt nur die Blende mit Schlitzen (Seil des Folgeabschnitts)
  const yD = 5.2;
  if (through) slot(uR + 0.2);
  else {
    bx(B.mt(MT.BOARD), 0.4, yT - yD, 2 * hb - 2.6, uR + 0.2, yD, 0, wood);
    bx(B.mt(MT.LACK), 0.06, yT - yD - 0.3, 2 * hb - 2.8, uR + 0.44, yD, 0, 0x34373d);
    B.mt(MT.PLAIN);
    for (const [z, w] of [[-3.1, 1.6], [-1.5, 0.9], [0.1, 1.5], [1.6, 0.7], [2.9, 1.1]]) bx(B, 0.05, 0.3, w, uR - 0.02, yD + 1.9, N * z, 0xf4f4f4);
    bx(B, 0.05, 0.16, 7.4, uR - 0.02, yD + 1.45, 0, col);
  }
  // Längsseiten: dunkles Band mit Panoramafenster (Leitstand, Warteraum), Zeichen und Schriftzug; Tür an der Talfahrtseite
  for (const s of [-1, 1]) {
    const zf = s * (hb + 0.2), pa = uR + 2.5, pb = uF - 2, uc = pb - 2.4, o = (d) => zf + s * d;
    B.mt(MT.PLAIN);
    for (const [d, w] of [[0.6, 1.7], [2.6, 1.0], [3.9, 1.5], [5.7, 0.6]]) bu(B, uF - 1 - d - w, uF - 1 - d, 0.3, 0.05, yT - 1.5, o(0.03), 0xf4f4f4);
    if (!top && s > 0) continue; // im Tal steht hier der Anbau
    bu(B.mt(MT.LACK), pa, pb, 3.8, 0.1, 2.6, zf, dark);
    bu(W.mt(MT.PLAIN), pa + 0.5, pa + 7, 3.0, 0.06, 3.0, o(0.06), PAL.win);
    B.mt(MT.PLAIN);
    for (const f of [0.25, 0.5, 0.75]) bx(B, 0.08, 3.0, 0.05, pa + 0.5 + 6.5 * f, 3.0, o(0.1), steel);
    limbBox(B, [X(uc - 0.95), 5.5, o(0.08)], [X(uc), 4.0, o(0.08)], 0.3, 0.05, 0xf4f4f4);
    limbBox(B, [X(uc), 4.0, o(0.08)], [X(uc + 0.95), 5.5, o(0.08)], 0.3, 0.05, 0xf4f4f4);
    bu(B, uc - 1.3, uc + 1.3, 0.2, 0.05, 3.4, o(0.08), col);
    lights.push([X((pa + pb) / 2), 3.4, o(1.6), 8]);
  }
  bu(B.mt(MT.LACK), uF - 1.7, uF - 0.5, 2.4, 0.1, 0.3, -hb - 0.2, dark);
  B.mt(MT.PLAIN); bu(B, uF - 0.85, uF - 0.7, 0.12, 0.06, 1.4, -hb - 0.27, 0xaab2ba);
  // Umlenkrad auf Sockel, Antrieb, Querträger über dem Rad und an der Rückseite, Laufschienen um den Halbkreis
  B.mt(MT.PLAIN);
  B.add(new THREE.CylinderGeometry(tr, tr, 0.3, 32, 1, true), PAL.metalD, B.mat(0, SH, 0));
  B.add(new THREE.RingGeometry(tr - 0.5, tr, 32), PAL.metalD, B.mat(0, SH - 0.15, 0, 0, Math.PI / 2));
  for (let k = 0; k < 4; k++) B.box(2 * tr - 0.4, 0.22, 0.3, 0, SH - 0.14, 0, 0x4f5864, k * Math.PI / 4);
  B.cyl(1.1, 1.1, 0.5, 14, 0, SH - 0.3, 0, 0x4f5864);
  B.round(new THREE.CylinderGeometry(0.55, 0.75, SH - yP, 10), 0x4f5864, B.mat(0, (SH + yP) / 2, 0));
  bx(B, 2.6, 1.2, 2.0, -1, SH + 0.17, 0, 0x4f5864); bx(B, 0.4, ys - 0.6 - SH - 1.3, 0.4, -1, SH + 1.3, 0, steel);
  B.mt(MT.LACK);
  for (const u of [-1, -tr - lane - 0.4, uR + 1.2]) bu(B, u - 0.25, u + 0.25, 0.6, 2 * hv, ys - 0.6, 0, steel);
  {
    const SWP = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1), a0 = N > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (const r of [tr - 1.45, tr + 1.45]) {
      B.arc(0, 0, r, a0, a0 + Math.PI, SH + 0.2, SH + 0.5, 14, steel, SWP);
      for (const s of [-1, 1]) bu(B, 0, 3, 0.3, 0.12, SH + 0.2, s * r, steel);
    }
    const ro = tr + 1.45;
    for (const [u, z] of [[0, ro], [0, -ro], [-ro, 0]]) bx(B, 0.14, ys - 0.6 - SH - 0.5, 0.14, u, SH + 0.5, z, steel);
  }
  // Lichtbänder unter den Schultern der Glastonne (leuchten nachts durch das Glas), Lichtschein über den Bahnsteigen
  W.mt(MT.PLAIN); for (const k of [3, 9]) { const q = ring(uR, -0.3)[k]; bu(W, uR + 1, uF - 1, 0.22, 0.22, q[1] - 0.22, q[2], 0xfff2d0); }
  for (const u of [-11, -4, uF - 2]) lights.push([X(u), 3.4, 0, 4]);
  if (top) {
    // Stahlstütze zwischen den Fahrspuren bis unter den First des Vordachs: Fundament, Mast, Kopf mit Streben, Bühne und Treppe
    const up = 9, yH = vy(up) + rise - 0.5, yB = 5.2, rect = (y, a, b) => [[X(up - a), y, -b], [X(up + a), y, -b], [X(up + a), y, b], [X(up - a), y, b]];
    bx(B.mt(MT.CONCRETE), 2.8, 2.9, 2.4, up, -2.5, 0, conc);
    B.mt(MT.LACK).loft(rect(0.4, 0.8, 0.6), rect(yH, 0.42, 0.34), steel);
    limbBox(B, [X(up - 1.6), vy(up - 1.6) + rise - 0.38, 0], [X(up + 1.6), vy(up + 1.6) + rise - 0.38, 0], 0.4, 0.9, steel);
    for (const d of [-1, 1]) limbBox(B, [X(up + d * 0.3), yH - 5, 0], [X(up + d * 4.2), vy(up + d * 4.2) + rise - 0.3, 0], 0.26, 0.3, steel);
    B.mt(MT.PLAIN);
    bx(B, 2.6, 0.12, 2.8, up, yB, 0, 0x6f7a86);
    { const a = 1.25, b = 1.35, yh = yB + 1.05, C = [[X(up - a), -b], [X(up + a), -b], [X(up + a), b], [X(up - a), b]];
      B.tube([...C, C[0]].map(([x, z]) => [x, yh, z]), 0.035, 0x8f99a5, 4);
      for (const [x, z] of C) B.tube([[x, yB, z], [x, yh, z]], 0.035, 0x8f99a5, 4); }
    // Treppe von der Insel hinauf zur Bühne
    const u0 = uF - 0.6, u1 = up - 1.25, n = 12;
    for (const s of [-1, 1]) {
      limbBox(B, [X(u0), yP, s * 0.5], [X(u1), yB, s * 0.5], 0.26, 0.07, 0x8f99a5);
      B.tube([[X(u0), yP, s * 0.55], [X(u0), yP + 1.0, s * 0.55], [X(u1), yB + 1.05, s * 0.55]], 0.035, 0x8f99a5, 4);
    }
    for (let i = 1; i <= n; i++) { const f = (i - 0.5) / n; bx(B, 0.3, 0.05, 1.0, u0 + (u1 - u0) * f, yP + (yB - yP) * f, 0, 0x6f7a86); }
    // Absperrnetze am Ausgang
    for (const sg of [-1, 1]) B.box(8, 0.8, 0.05, N * (-uR + 5), 0.2, sg * (hb - 1), 0xd6453a);
  } else {
    // Streben unter dem Vordach (außerhalb der Fahrspuren)
    B.mt(MT.LACK);
    for (const s of [-1, 1]) limbBox(B, [X(uF - 0.2), 6.2, s * (hb - 0.6)], [X(uF + 5), vy(uF + 5) - 0.5, s * hv], 0.3, 0.3, steel);
    // Anbau an der Bergfahrtseite: Kassa mit Glasfront, daneben der Kabinenbahnhof mit zwei Toren
    const ua = -13, ub = 4, ad = 5.6, az = hb + 0.2 + ad / 2, zf = hb + 0.2 + ad, ah = 5.0;
    bu(B.mt(MT.CONCRETE), ua, ub, 2.0, ad, -1.5, az, conc);
    bu(B.mt(MT.BOARD), ua + 0.1, ub - 0.1, ah - 0.5, ad - 0.1, 0.5, az, wood);
    bu(B.mt(MT.LACK), ua - 0.3, ub + 0.3, 0.3, ad + 0.5, ah, az + 0.1, dark);
    bu(R.mt(MT.ROOF), ua - 0.2, ub + 0.2, 0.2, ad + 0.3, ah + 0.3, az + 0.1, PAL.snow);
    bu(B.mt(MT.LACK), ua + 0.6, -5.4, 3.0, 0.1, 0.8, zf - 0.03, dark);
    bu(W.mt(MT.PLAIN), ua + 0.9, -5.7, 2.3, 0.06, 1.1, zf + 0.03, PAL.win);
    B.mt(MT.PLAIN);
    bu(B, ua + 1.6, -6.4, 0.6, 0.08, 3.95, zf, col); bu(B, ua + 2.4, -7.2, 0.12, 0.05, 4.2, zf + 0.05, 0xffffff);
    B.mt(MT.METAL);
    for (const u of [-2.6, 1.4]) { bu(B, u - 1.7, u + 1.7, 3.5, 0.1, 0.5, zf - 0.03, 0x8f97a0); }
    B.mt(MT.LACK);
    for (const u of [-2.6, 1.4]) bu(B, u - 1.85, u + 1.85, 0.2, 0.14, 4.0, zf - 0.03, dark);
    lights.push([X((ua - 5.4) / 2), 2.6, zf + 1.4, 8]);
    // Anstellgitter, Mülleimer, Pistenplan, Bank und Schneestangen (Lage wie bei den anderen großen Stationen)
    const L = 30, Wd = 2 * tr + 9;
    queueMaze(B, -L / 2 - 13, -L / 2 - 1.2, Wd - 2, 5);
    B.mt(MT.PLAIN).cyl(0.26, 0.24, 0.95, 8, -L / 2 - 2.2, 0, -Wd / 2 - 0.9, 0x2f4a3a); B.box(0.6, 0.08, 0.6, -L / 2 - 2.2, 0.95, -Wd / 2 - 0.9, 0x2b2b33);
    B.box(1.8, 1.1, 0.1, -L / 2 - 2.2, 0.8, -Wd / 2 - 2.3, 0x3b4a5a); B.box(1.5, 0.8, 0.04, -L / 2 - 2.2, 0.95, -Wd / 2 - 2.23, 0xdde6ee);
    for (const z of [-0.6, 0.6]) B.box(0.1, 0.8, 0.1, -L / 2 - 2.2 + z, 0, -Wd / 2 - 2.3, 0x3b4a5a);
    bank(B, -L / 2 - 5.0, -Wd / 2 - 1.2, Math.PI / 2);
    for (const [x, z] of [[-L / 2 - 2.4, Wd / 2 + 1.6], [L / 2 + 2.4, -Wd / 2 - 1.6]]) B.cyl(0.06, 0.06, 1.7, 4, x, 0, z, 0xf2c230);
  }
  B.mt(MT.PLAIN); R.mt(MT.PLAIN); W.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: W.build(), glass: Gl.build(), lights };
}
function makeStation(type, top, color, style, through) {
  const B = new GB(), R = new GB(), W = new GB();
  const def = LIFTS[type];
  if (def.station === 'modern') return makeTerminal(type, top, color, style, through);
  if (def.carrier === 'tri') return makeStation3S(type, top, color, through);
  const col = color ?? def.color;
  const lights = [];
  const st = def.station, SH = STATION_H[st] || 5;
  const tr = liftTrack(type);
  const steel = 0x5f6873;
  if (st === 'hut') {
    if (def.carrier === 'belt') {
      if (!top) { B.mt(MT.BOARD).box(3, 2.4, 2.4, -2.5, 0, 0, PAL.wood); snowRoof(B, R, -2.5, 2.4, 0, 3, 2.4, 0.8, 0.4, false, PAL.wood); winF(B, W, lights, -0.95, 1.0, 0, 1.0, 0.8, 2, { cross: false }); }
      else B.mt(MT.PLAIN).box(1, 0.6, 2, 1, 0, 0, col);
    } else {
      const hz = (top ? 1 : -1) * (tr + 3.2);
      B.mt(MT.STONE).box(4.2, 0.4, 3.4, -2.5, 0, hz, PAL.stone);
      B.mt(MT.LOG).box(4, 2.6, 3.2, -2.5, 0.4, hz, PAL.wood);
      snowRoof(B, R, -2.5, 3.0, hz, 4, 3.2, 1.2, 0.5, false, PAL.wood);
      winF(B, W, lights, -0.45, 1.4, hz, 1.2, 0.9, 2, { cross: false });
      // Fensterladen, Stationsschild in Liftfarbe, Bank und Laterne neben der Hütte
      B.mt(MT.BOARD).box(0.46, 1.05, 0.08, -1.95, 1.32, hz + 1.62, 0x5a3620);
      B.mt(MT.PLAIN).box(2.0, 0.55, 0.1, -2.5, 2.85, hz + 1.62, col); B.box(1.5, 0.1, 0.04, -2.5, 3.08, hz + 1.68, 0xffffff);
      bank(B, -5.0, hz, Math.PI / 2);
      laterne(B, -0.9, hz + 2.0, 2.4);
      for (const dx of [-1.6, 1.6]) B.cyl(0.06, 0.06, 1.8, 4, dx - 2.5, 0, hz + 2.4, 0xf2c230);
      B.mt(MT.PLAIN).cyl(0.22, 0.3, SH + 1.2, 8, 0, 0, 0, col);
      B.box(0.6, 0.5, tr * 2 + 1.5, 0, SH + 0.8, 0, col);
      B.cyl(tr, tr, 0.3, 18, 0, SH + 0.3, 0, PAL.metalD);
    }
    B.mt(MT.PLAIN); R.mt(MT.PLAIN);
    return { body: B.build(), roof: R.empty ? null : R.build(), win: W.empty ? null : W.build(), lights };
  }
  if (st === 'fix') {
    // Stahlportal mit liegendem Umlaufrad, Bedienhütte im Chalet-Stil, an der Talstation Absperrgitter
    const wy = SH;
    B.mt(MT.CONCRETE).box(10, 0.5, tr * 2 + 6, 0, 0, 0, 0xc9c5be);
    B.mt(MT.PLAIN);
    for (const z of [-tr - 1.4, tr + 1.4]) { B.box(0.5, wy, 0.5, -1.4, 0.5, z, steel); B.box(0.5, wy, 0.5, 1.4, 0.5, z, steel); B.box(3.3, 0.4, 0.5, 0, wy + 0.1, z, steel); }
    B.box(1.4, 0.7, tr * 2 + 3.6, 0, wy + 0.5, 0, col);
    B.box(3.2, 0.9, 1.6, 0, wy + 1.2, 0, col);
    B.cyl(tr, tr, 0.45, 26, 0, wy - 0.25, 0, PAL.metalD); B.cyl(0.6, 0.6, 1.2, 8, 0, wy - 0.2, 0, steel);
    // Einstiegsband bzw. Ausstiegsrampe auf der Bergfahrtseite
    B.mt(MT.PLAIN).box(5, 0.12, 2.2, top ? -4 : 3.5, 0.5, tr, top ? 0xf2f2f2 : 0x2a2a30);
    const hz = -tr - 4.2, hx = top ? 3 : -4;
    B.mt(MT.STONE).box(4.8, 0.5, 3.8, hx, 0, hz, PAL.stone);
    B.mt(MT.LOG).box(4.6, 2.7, 3.6, hx, 0.5, hz, PAL.wood);
    snowRoof(B, R, hx, 3.2, hz, 4.6, 3.6, 1.3, 0.6, false, PAL.wood);
    W.mt(MT.PLAIN).box(3.6, 1.0, 0.08, hx, 1.6, hz + 1.84, PAL.win); winF(B, W, lights, hx + (top ? -2.3 : 2.3), 1.5, hz, 1.6, 1.1, top ? 3 : 2, { cross: false });
    lights.push([hx, 2.6, hz + 2.4, 7]);
    // Schriftband in Liftfarbe am Portal, Mülleimer und Schneestangen am Beton
    B.mt(MT.PLAIN).box(0.16, 0.62, tr * 2 + 2.2, -1.72, wy + 0.45, 0, col);
    B.box(0.08, 0.16, tr * 2 + 1.4, -1.8, wy + 0.85, 0, 0xffffff);
    B.cyl(0.24, 0.22, 0.9, 8, 2.4, 0.5, tr + 2.6, 0x2f4a3a); B.box(0.55, 0.08, 0.55, 2.4, 1.4, tr + 2.6, 0x2b2b33);
    for (const [x, z] of [[-4.6, -tr - 2.4], [-4.6, tr + 2.4], [4.6, -tr - 2.4], [4.6, tr + 2.4]]) B.cyl(0.06, 0.06, 1.7, 4, x, 0.5, z, 0xf2c230);
    if (!top) { queueMaze(B, -16, -6, tr * 2 + 2, 3); B.mt(MT.PLAIN).box(3.2, 0.05, tr * 2, -2.2, 0.5, 0, 0x30343c); }
    B.mt(MT.PLAIN); R.mt(MT.PLAIN);
    return { body: B.build(), roof: R.build(), win: W.build(), lights };
  }
  if (st === 'rail') {
    B.mt(MT.CONCRETE).box(18, 1, 8, top ? 4 : -4, 0, 0, 0xc9c5be);
    B.mt(MT.PLAIN); for (const x of [-4, 2, 8]) for (const z of [-3.5, 3.5]) B.box(0.4, 5, 0.4, (top ? 4 : -4) + x - 2, 1, z, steel);
    vaultRoof(R.mt(MT.ROOF), top ? 4 : -4, 6.0, 21, 10, 1.6, PAL.snow); R.mt(MT.PLAIN);
    B.box(20, 0.4, 9.5, top ? 4 : -4, 5.6, 0, col);
    B.mt(MT.PLASTER).box(6, 4.2, 4, top ? -3 : -10, 1, -6.5, PAL.cream); snowRoof(B, R, top ? -3 : -10, 5.2, -6.5, 6, 4, 1.4, 0.5, false, PAL.cream, MT.PLASTER);
    W.mt(MT.PLAIN).box(5, 1.2, 0.2, top ? -3 : -10, 3, -4.45, PAL.win);
    lights.push([top ? 4 : -4, 5, 0, 12]);
    if (!top) queueMaze(B, -22, -13, 7, 3);
    B.mt(MT.PLAIN); R.mt(MT.PLAIN);
    return { body: B.build(), roof: R.build(), win: W.build(), lights };
  }
  // Kuppelbare Bahnen und große Stationen: aufgeständerte Terminal-Haube über dem Umlenkrad,
  // darüber ein Hallendach aus Holzleimbindern, Glaswände, Einstiegsband, Bedienkabine
  const large = st === 'large', tram = st === 'tram';
  const N = top ? 1 : -1; // Richtung, in der das Umlenkrad liegt (Seil kommt von der anderen Seite)
  const L = tram ? 20 : large ? 30 : 22, Wd = 2 * tr + (tram ? 9 : large ? 9 : 7), eave = SH + (tram ? 3.4 : large ? 3.6 : 3.2);
  B.mt(MT.CONCRETE).box(L + 2, 0.7, Wd + 2, 0, 0, 0, 0xc9c5be);
  if (!tram) {
    // Terminal-Haube: gerader Teil + halbrunde Nase um das Rad
    const hy = SH + 0.45, hh = 2.2, hw = tr + 0.9, TL = L * 0.42;
    const xs = N * 0.2, xe = -N * TL, mid = (xs + xe) / 2, len = Math.abs(xe - xs);
    B.mt(MT.METAL).box(len, hh, hw * 2, mid, hy, 0, 0xf2f3f5);
    B.add(new THREE.CylinderGeometry(hw, hw, hh, 20, 1, false, N > 0 ? 0 : Math.PI, Math.PI), 0xf2f3f5, B.mat(xs, hy + hh / 2, 0));
    // Farbband: rundum 5 cm größer als die Haube (auch an Stirn und Unterseite), sonst flimmern die deckungsgleichen Flächen
    B.mt(MT.PLAIN).box(len + 0.1, 0.75, hw * 2 + 0.1, mid, hy - 0.05, 0, col);
    B.add(new THREE.CylinderGeometry(hw + 0.05, hw + 0.05, 0.75, 20, 1, false, N > 0 ? 0 : Math.PI, Math.PI), col, B.mat(xs, hy + 0.325, 0));
    B.box(len * 0.7, 0.12, 0.1, mid, hy + 1.5, hw, 0x2a2a30); B.box(len * 0.7, 0.12, 0.1, mid, hy + 1.5, -hw, 0x2a2a30);
    // Laufschienen unter der Haube, Mittelstützen
    for (const sz of [-tr, tr]) B.box(len, 0.3, 0.3, mid, SH + 0.1, sz, 0x4f5864);
    for (const fx of [0.15, 0.55, 0.9]) B.cyl(0.35, 0.4, hy - 0.7, 10, xs + (xe - xs) * fx, 0.7, 0, 0x8f99a5);
    B.cyl(tr, tr, 0.4, 28, 0, SH - 0.2, 0, PAL.metalD);
  } else {
    if (top) B.mt(MT.CONCRETE).box(7, eave + 3, Wd * 0.8, N * (L / 2 + 3), 0, 0, 0xc9c5be);
    else { // Talstation: Durchgang für die Gäste unter dem Maschinenhaus
      const pw = Wd * 0.8 * 0.2; B.mt(MT.CONCRETE);
      for (const sg of [-1, 1]) B.box(7, 4.4, pw, N * (L / 2 + 3), 0, sg * (Wd * 0.4 - pw / 2), 0xc9c5be);
      B.box(7, eave + 3 - 4.4, Wd * 0.8, N * (L / 2 + 3), 4.4, 0, 0xc9c5be);
    }
    R.mt(MT.ROOF).box(7.6, 0.4, Wd * 0.8 + 0.6, N * (L / 2 + 3), eave + 3, 0, PAL.snow);
    W.mt(MT.PLAIN).box(0.08, 2, Wd * 0.6, N * (L / 2 + 6.55), Math.max(eave, 5.2), 0, PAL.win);
  }
  // Einstiegsband (Tal) bzw. Ausstiegsrampe (Berg) auf der Bergfahrtseite
  if (!tram) {
    const lx = -N * (L * 0.3);
    B.mt(MT.PLAIN).box(6, 0.12, 2.4, lx, 0.7, tr, top ? 0xf2f2f2 : 0x2a2a30);
    if (!top) { for (const sg of [-1, 1]) B.box(6, 0.18, 0.12, lx, 0.72, tr + sg * 1.26, col); for (let k = 0; k < 3; k++) B.box(0.1, 1.0, 2.6, lx - 4.2 - k * 0.1, 0.7, tr, 0xf2b134); }
    else B.box(5, 0.5, 2.4, lx - N * 5.2, 0.2, tr, 0xf2f2f2, 0, 0, N * 0.12);
  }
  // Hallendach aus Holzleimbindern
  const nArch = Math.max(3, Math.round(L / 5)), span = Wd + 1.4, rise = tram ? 1.8 : 2.8;
  for (let i = 0; i < nArch; i++) {
    const ax = -L / 2 + 0.6 + i * (L - 1.2) / (nArch - 1);
    vaultRoof(B.mt(MT.BOARD), ax, eave, 0.45, span, rise, 0xb07848, 0.55);
    for (const sg of [-1, 1]) B.mt(MT.BOARD).box(0.45, eave - 0.7, 0.55, ax, 0.7, sg * (span / 2 - 0.25), 0xb07848);
  }
  vaultRoof(B.mt(MT.BOARD), 0, eave + 0.45, L + 0.8, span + 0.6, rise + 0.15, 0x8a5a36, 0.12);
  vaultRoof(R.mt(MT.ROOF), 0, eave + 0.62, L + 1.4, span + 1.2, rise + 0.25, PAL.snow, 0.4);
  // Seiten offen; nur oben ein Glasband als Windschutz, hinten am Rad eine Glaswand
  for (const sg of [-1, 1]) {
    B.mt(MT.PLAIN).box(L - 1, 1.4, 0.06, 0, eave - 1.5, sg * (span / 2 - 0.25), 0x7f97ab);
    B.box(L - 1, 0.12, 0.14, 0, eave - 1.6, sg * (span / 2 - 0.25), 0x3b3b44);
    B.mt(MT.CONCRETE).box(L, 0.9, 0.3, 0, 0.7, sg * (span / 2 - 0.25), 0xd6d2cb);
  }
  // Die Wand ist nur in der oberen Hälfte zu: Im Tal gehen die Gäste darunter vom Anstellbereich hinein,
  // am Berg fahren sie darunter hinaus
  const wy0 = Math.max(4.0, eave * 0.5);
  B.mt(MT.PLAIN).box(0.06, eave - wy0, span - 1, N * (L / 2 - 0.4), wy0, 0, 0x7f97ab);
  for (let k = 0; k < 5; k++) B.box(0.14, eave - wy0, 0.1, N * (L / 2 - 0.4), wy0, -span / 2 + 0.5 + k * (span - 1) / 4, 0x3b3b44);
  B.box(0.16, 0.16, span - 1, N * (L / 2 - 0.4), wy0 - 0.08, 0, 0x3b3b44);
  // Schriftband in Liftfarbe an der Stirn
  B.mt(MT.PLAIN).box(0.2, 1.0, span * 0.6, -N * (L / 2 + 0.3), eave + 0.2, 0, col);
  B.box(0.06, 0.14, span * 0.5, -N * (L / 2 + 0.42), eave + 0.55, 0, 0xffffff);
  // Bedienkabine seitlich
  const cz = -span / 2 - 2.2, cx = -N * (L / 2 - 4);
  B.mt(MT.CONCRETE).box(4.4, 0.7, 3.6, cx, 0, cz, 0xc9c5be);
  B.mt(MT.BOARD).box(4.2, 2.8, 3.4, cx, 0.7, cz, 0x8a5a36);
  W.mt(MT.PLAIN).box(3.6, 1.2, 0.08, cx, 1.8, cz + 1.74, PAL.win); W.box(0.08, 1.2, 2.4, cx - N * 2.13, 1.8, cz, PAL.win);
  R.mt(MT.ROOF).box(4.8, 0.35, 4.0, cx, 3.5, cz, PAL.snow);
  lights.push([cx, 2.6, cz + 2.6, 7]);
  if (!top) {
    queueMaze(B, -L / 2 - 13, -L / 2 - 1.2, Wd - 2, large || tram ? 5 : 4);
    // Maschinenhaus mit Glasfront
    const mz = span / 2 + 3.2;
    B.mt(MT.CONCRETE).box(9, 4.2, 4.6, N * (L / 2 - 5), 0, mz, 0xd6d2cb);
    W.mt(MT.PLAIN).box(7.6, 2.0, 0.08, N * (L / 2 - 5), 1.6, mz + 2.32, PAL.win);
    R.mt(MT.ROOF).box(9.6, 0.4, 5.2, N * (L / 2 - 5), 4.2, mz, PAL.snow);
    B.mt(MT.PLAIN).box(4, 0.7, 0.1, N * (L / 2 - 5), 3.4, mz + 2.36, col);
    lights.push([N * (L / 2 - 5), 2.4, mz + 3.2, 8]);
    // Mülleimer, Pistenplan, Bank und Schneestangen an der Warteschlange
    B.mt(MT.PLAIN).cyl(0.26, 0.24, 0.95, 8, -L / 2 - 2.2, 0.7, -Wd / 2 + 1.2, 0x2f4a3a); B.box(0.6, 0.08, 0.6, -L / 2 - 2.2, 1.65, -Wd / 2 + 1.2, 0x2b2b33);
    B.box(1.8, 1.1, 0.1, -L / 2 - 2.2, 1.3, -Wd / 2 + 2.6, 0x3b4a5a); B.box(1.5, 0.8, 0.04, -L / 2 - 2.2, 1.45, -Wd / 2 + 2.67, 0xdde6ee);
    bank(B, -L / 2 - 5.0, -Wd / 2 + 1.4, Math.PI / 2);
    for (const [x, z] of [[-L / 2 - 2.4, Wd / 2 + 1.2], [L / 2 + 2.4, Wd / 2 + 1.2], [-L / 2 - 2.4, -Wd / 2 - 1.2], [L / 2 + 2.4, -Wd / 2 - 1.2]]) B.cyl(0.06, 0.06, 1.7, 4, x, 0.7, z, 0xf2c230);
  } else { B.mt(MT.PLAIN); for (const sg of [-1, 1]) B.box(8, 0.8, 0.05, L / 2 + 4, 0.2, sg * (Wd / 2 - 1), 0xd6453a); }
  // Leuchtbänder unter dem Hallendach (leuchten nachts über das Fenstermaterial)
  for (const sg of [-1, 1]) W.mt(MT.PLAIN).box(L - 2, 0.12, 0.35, 0, eave - 0.25, sg * (span / 2 - 1.2), 0xfff2d0);
  for (const fx of [-0.3, 0.1, 0.4]) lights.push([fx * L, eave - 0.6, 0, 3.5]);
  B.mt(MT.PLAIN); R.mt(MT.PLAIN); W.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
// Stütze (wird je Lift zusammengebaut): Rohr oder Gittermast
// low: vereinfachte Stütze für die Ferne (Mast, Joch, Rollenbatterien als Block; ohne Leiter, Bühne, einzelne Rollen)
function addPylon(B, type, x, y0, top, z, ang, low) {
  const def = LIFTS[type];
  const h = top - y0;
  const tr = liftTrack(type);
  const c = Math.cos(-ang), s = Math.sin(-ang);
  const rot = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const steel = 0x7d8794, dark = 0x3c434d;
  // Teil in lokalen Koordinaten (lx entlang der Seillinie, lz quer)
  const part = (geo, col, lx, ly, lz, rx = 0, rz = 0) => { const [px, pz] = rot(lx, lz); B.add(geo, col, B.mat(px, ly, pz, -ang, rx, rz)); };
  if (low) {
    if (def.pylon === 'lattice') {
      // Fachwerkmast als schlanker Pyramidenstumpf, Joch und Seilschuhe
      const g = new THREE.CylinderGeometry(1.3 * Math.SQRT2, 3.4 * Math.SQRT2, h, 4, 1, true); g.rotateY(Math.PI / 4);
      part(g, steel, 0, y0 + h / 2, 0);
      part(new THREE.BoxGeometry(2.6, 1.4, tr * 2 + 5), def.color, 0, top - 1.1, 0);
      for (const sz of [-tr, tr]) part(new THREE.BoxGeometry(4.4, 0.9, 1.6), dark, 0, top + 0.1, sz);
      return;
    }
    B.add(new THREE.CylinderGeometry(0.32, 0.55, h + 0.5, 6, 1, true), 0x8f99a5, B.mat(x, y0 - 0.5 + (h + 0.5) / 2, z));
    const yj = top - 1.0, lenR = def.detach ? 3.6 : 2.4;
    part(new THREE.BoxGeometry(0.7, 0.55, tr * 2 + 1.6), def.color, 0, yj, 0);
    for (const sz of [-1, 1]) for (const k of (def.cables === 2 ? [tr - 1.5, tr + 1.5] : [tr])) part(new THREE.BoxGeometry(lenR, 0.6, 0.3), dark, 0, top - 0.45, sz * k);
    return;
  }
  // Rollenbatterie: Träger mit Rollen, auf beiden Seilseiten
  const sheaves = (yy, n, len) => {
    for (const sz of [-1, 1]) for (const k of (def.cables === 2 ? [tr - 1.5, tr + 1.5] : [tr])) {
      const lz = sz * k;
      part(new THREE.BoxGeometry(len, 0.35, 0.3), dark, 0, yy + 0.35, lz);
      for (let q = 0; q < n; q++) part(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10), 0x22262c, -len / 2 + (q + 0.5) * len / n, yy + 0.05, lz, Math.PI / 2);
    }
  };
  if (def.pylon === 'lattice') {
    // Fachwerkmast: vier Eckstiele, Querriegel und Diagonalen
    const b0 = 3.4, b1 = 1.3, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const at = (t) => lerp(b0, b1, t);
    for (const [sx, sz] of legs) {
      const xa = sx * b0, za = sz * b0, xb = sx * b1, zb = sz * b1;
      const L = Math.hypot(xb - xa, h, zb - za);
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(xa, 0, za), new THREE.Vector3(xb, h, zb), new THREE.Vector3(0, 1, 0));
      const g = new THREE.BoxGeometry(0.35, 0.35, L); g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -L / 2)); g.applyMatrix4(m);
      g.translate(xa, 0, za);
      const g2 = g.clone(); g2.applyMatrix4(new THREE.Matrix4().makeRotationY(-ang)); g2.translate(x, y0, z);
      B.add(g2, steel);
    }
    const nSeg = Math.max(3, Math.round(h / 7));
    for (let k = 1; k <= nSeg; k++) {
      const t0 = (k - 1) / nSeg, t1 = k / nSeg, w0 = at(t0), w1 = at(t1), yA = y0 + h * t0, yB = y0 + h * t1;
      for (const face of [0, 1, 2, 3]) {
        // Querriegel
        const ax = face < 2, sg = face % 2 ? 1 : -1;
        if (ax) part(new THREE.BoxGeometry(w1 * 2, 0.18, 0.18), steel, 0, yB, sg * w1); else part(new THREE.BoxGeometry(0.18, 0.18, w1 * 2), steel, sg * w1, yB, 0);
        // Diagonale
        const pA = ax ? [-w0, yA, sg * w0] : [sg * w0, yA, -w0], pB = ax ? [w1, yB, sg * w1] : [sg * w1, yB, w1];
        const [ax0, az0] = rot(pA[0], pA[2]), [bx0, bz0] = rot(pB[0], pB[2]);
        const L = Math.hypot(bx0 - ax0, pB[1] - pA[1], bz0 - az0);
        const m = new THREE.Matrix4().lookAt(new THREE.Vector3(ax0, pA[1], az0), new THREE.Vector3(bx0, pB[1], bz0), new THREE.Vector3(0, 1, 0));
        const g = new THREE.BoxGeometry(0.12, 0.12, L); g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -L / 2)); g.applyMatrix4(m); g.translate(ax0, pA[1], az0);
        B.add(g, steel);
      }
    }
    // Querjoch mit Seilschuhen, Wartungsbühne mit Geländer
    part(new THREE.BoxGeometry(2.6, 1.4, tr * 2 + 5), def.color, 0, top - 1.1, 0);
    for (const sz of [-tr, tr]) part(new THREE.BoxGeometry(4.4, 0.9, 1.6), dark, 0, top + 0.1, sz);
    part(new THREE.BoxGeometry(4.2, 0.12, tr * 2 + 6), 0x9aa4ae, 0, top - 2.0, 0);
    for (const sg of [-1, 1]) part(new THREE.BoxGeometry(4.2, 0.9, 0.06), 0xd6453a, 0, top - 1.5, sg * (tr + 3));
    return;
  }
  // Rohrstütze: konischer Mast, Kopfstück, Joch in Liftfarbe, Rollenbatterien, Bühne, Leiter
  B.add(new THREE.CylinderGeometry(0.32, 0.55, h + 0.5, 12), 0x8f99a5, B.mat(x, y0 - 0.5 + (h + 0.5) / 2, z));
  B.add(new THREE.CylinderGeometry(1.0, 1.1, 0.6, 12), 0x9a9894, B.mat(x, y0 + 0.1, z));
  const yj = top - 1.0;
  part(new THREE.BoxGeometry(0.9, 0.7, 1.0), 0x8f99a5, 0, yj - 0.5, 0);
  part(new THREE.BoxGeometry(0.7, 0.55, tr * 2 + 1.6), def.color, 0, yj, 0);
  for (const sz of [-tr, tr]) part(new THREE.BoxGeometry(0.3, 0.9, 0.3), dark, 0, yj - 0.1, sz);
  const nR = def.detach ? 6 : 4, lenR = def.detach ? 3.6 : 2.4;
  sheaves(top - 0.45, nR, lenR);
  if (h > 7) {
    // Wartungsbühne unter den Rollen und Leiter am Mast
    part(new THREE.BoxGeometry(lenR + 0.6, 0.08, tr * 2 + 1.8), 0x9aa4ae, 0, yj - 0.9, 0);
    for (const sg of [-1, 1]) part(new THREE.BoxGeometry(lenR + 0.6, 0.06, 0.06), 0xc8cdd3, 0, yj - 0.1, sg * (tr + 0.9));
    part(new THREE.BoxGeometry(0.06, h - 2, 0.06), 0x5f6873, 0.6, y0 + (h - 2) / 2 + 0.5, -0.25);
    part(new THREE.BoxGeometry(0.06, h - 2, 0.06), 0x5f6873, 0.6, y0 + (h - 2) / 2 + 0.5, 0.25);
    for (let yy = y0 + 1.5; yy < top - 1.5; yy += 1.2) part(new THREE.BoxGeometry(0.05, 0.05, 0.5), 0x5f6873, 0.6, yy, 0);
  }
}
// Sessel (Mittel- und Nahstufe): Gestänge als Rohre, Sitzpolster, Schließbügel, Fußraste, wahlweise Haube.
// near: mehr Rohrsegmente, geformte Einzelpolster mit Kopfstütze, Klemme mit Laufrollen und Feder, Fußraste je Sitzpaar,
// Haube mit Rahmen und Scharnieren; heat: orange Naht (Sitzheizung). Sitzhöhe y und tiefster Punkt in beiden Stufen gleich.
function chairModel(B, Gl, n, y, col, hood, near, heat) {
  const w = n * 0.65, zp = 0.42 * w, ze = w / 2, fr = 0x3b3b44, sg = near ? 8 : 5;
  const T = (pts, r, c) => B.tube(pts, r, c, sg);
  // Klemme, Hängestange mit Bogen nach hinten, Kopfrohr auf den Pfosten
  if (near) {
    B.rbox(0.5, 0.3, 0.32, 0, -0.15, 0, PAL.metalD, 0.05);
    for (const x of [-0.17, 0.17]) hcyl(B, 0.09, 0.08, x, 0.2, 0.2, 0x2a2a30, 'z', 10); // Laufrollen
    B.box(0.46, 0.08, 0.06, 0, 0.12, 0.17, PAL.metalD);                                   // Rollenträger
    B.lathe([[0.065, 0], [0.085, 0.04], [0.065, 0.08], [0.085, 0.12], [0.065, 0.16], [0.085, 0.2], [0.065, 0.24]], 8, 0xd6453a, B.mat(-0.1, -0.42, 0)); // Feder
  } else B.box(0.5, 0.3, 0.32, 0, -0.15, 0, PAL.metalD);
  T([[-0.10, -0.05, 0], [-0.10, y + 1.9, 0], [-0.25, y + 1.55, 0]], 0.05, fr);
  T([[-0.25, y + 1.55, -ze], [-0.25, y + 1.55, ze]], 0.045, fr);
  T([[-0.25, y + 1.09, -zp], [-0.25, y + 1.09, zp]], 0.04, fr); // Holm der Kopfpolster
  for (const s of [-1, 1]) {
    // Pfosten vom Kopfrohr bis in den Sitzträger
    T([[-0.25, y + 1.55, s * zp], [-0.25, y + 0.6, s * zp], [-0.2, y - 0.1, s * zp]], 0.04, fr);
    // Streben von der Hängestange zum Kopfrohr (ab 4 Plätzen): feste Endpunkte, nichts wird gedreht
    if (n >= 4) { const h = Math.min(0.9, 0.16 * w); T([[-0.10, y + 1.55 + h, 0], [-0.25, y + 1.55, s * 0.3 * w]], 0.035, fr); }
    // Seitenbügel mit Armlehne: beide Enden im Sitzträger
    T([[-0.19, y - 0.1, s * ze], [-0.22, y + 0.36, s * ze], [0.42, y + 0.36, s * ze], [0.42, y - 0.1, s * ze]], 0.03, PAL.metal);
    // Schließbügel (geschlossen): Arm vom Kopfrohr nach vorn unten
    T([[-0.25, y + 1.55, s * ze], [0.45, y + 1.05, s * ze], [0.62, y + 0.55, s * ze]], 0.03, PAL.metal);
    // Stange vom Bügel zur Fußraste
    T([[0.62, y + 0.55, s * 0.3 * w], [0.72, y - 0.4, s * 0.3 * w], [0.8, y - 0.895, s * 0.3 * w]], 0.025, PAL.metal);
  }
  T([[0.62, y + 0.55, -ze], [0.62, y + 0.55, ze]], 0.03, PAL.metal); // Querrohr des Schließbügels
  if (near) {
    // Querstrebe unter den Fußrasten, je Sitzpaar eine Raste
    T([[0.8, y - 0.895, -0.4 * w], [0.8, y - 0.895, 0.4 * w]], 0.025, PAL.metal);
    const pairs = Math.max(1, Math.round(n / 2));
    for (let i = 0; i < pairs; i++) B.rbox(0.32, 0.05, 0.8 * w / pairs - 0.08, 0.8, y - 0.92, -0.4 * w + (i + 0.5) * 0.8 * w / pairs, PAL.metal, 0.015);
  } else B.box(0.32, 0.05, w * 0.8, 0.8, y - 0.92, 0, PAL.metal);       // Fußraste
  B.box(0.62, 0.16, w, 0.12, y - 0.18, 0, 0x2a2a30);                      // Sitzträger
  for (let i = 0; i < n; i++) {
    const z = -w / 2 + (i + 0.5) * w / n;
    if (near) {
      // geformte Einzelpolster: Sitz, Lehne, Kopfstütze am Holm
      B.mt(MT.POLSTER);
      B.rbox(0.56, 0.15, w / n - 0.07, 0.14, y - 0.05, z, col, 0.045);
      B.rbox(0.15, 0.72, w / n - 0.07, -0.16, y + 0.06, z, col, 0.045, 0, 0, 0.12);
      B.rbox(0.16, 0.16, w / n - 0.22, -0.2, y + 1.05, z, 0x22242a, 0.05);
      B.mt(MT.PLAIN);
      if (heat) B.box(0.5, 0.012, 0.02, 0.15, y + 0.1, z - (w / n - 0.07) / 2 + 0.07, 0xff8a1f); // Naht der Sitzheizung
    } else {
      B.box(0.56, 0.14, w / n - 0.06, 0.14, y - 0.04, z, col);
      B.box(0.14, 0.72, w / n - 0.06, -0.16, y + 0.06, z, col, 0, 0, 0.12);
      B.box(0.16, 0.1, w / n - 0.2, -0.24, y + 1.12, z, 0x22242a);
    }
  }
  // Skihalter hinter der Lehne (an beiden Pfosten fest), Sesselnummer an der Hängestange
  T([[-0.25, y + 0.8, -zp], [-0.42, y + 0.8, -zp], [-0.42, y + 0.8, zp], [-0.25, y + 0.8, zp]], 0.035, PAL.metal);
  B.box(0.02, 0.22, 0.3, -0.04, y + 2.2, 0, 0xf2f2f2);
  if (hood) {
    const a0 = -0.3, a1 = Math.PI * 0.62, R = 0.85, cx = 0.05, cy = y + 0.1, hz = w / 2 + 0.05;
    Gl.arc(cx, cy, R, a0, a1, -hz, hz, near ? 18 : 12, 0xff8f2a);
    if (near) {
      // Rahmen um die Schale, Unterkante als Rohr, Scharniere am Pfosten
      for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= 6; i++) { const t = a0 + (a1 - a0) * i / 6; P.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R, s * hz]); } T(P, 0.03, PAL.dark); }
      T([[cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, -hz], [cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, hz]], 0.03, PAL.dark);
      const tx = cx + Math.cos(a1) * R, ty = cy + Math.sin(a1) * R;
      T([[tx, ty, -hz], [tx, ty, hz]], 0.025, PAL.dark);
      for (const s of [-1, 1]) B.round(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 10), PAL.metalD, B.mat(-0.25, ty, s * zp, 0, Math.PI / 2));
      T([[tx, ty, -zp], [-0.25, ty, -zp]], 0.025, PAL.dark); T([[tx, ty, zp], [-0.25, ty, zp]], 0.025, PAL.dark);
    } else B.box(0.06, 0.06, w + 0.1, cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, 0, PAL.dark);
  }
}
// Fahrzeuge: Ursprung am Seil, +x = Fahrtrichtung
function makeCarrier(type, color, hood) {
  const B = new GB(), Gl = new GB();
  const def = LIFTS[type];
  const col = color ?? def.color;
  // Tiefe unter dem Seil, damit Sitzfläche bzw. Kabinenboden in der Station auf Einstiegshöhe liegen
  const SH = STATION_H[def.station] || 5;
  const seatY = -(SH - 0.5) / CARRIER_SCALE, floorY = -(SH - 0.3) / CARRIER_SCALE;
  const chair = (n) => chairModel(B, Gl, n, seatY, col, hood, false, false);
  // Kabine mit abgerundetem Querschnitt (Profil in x-y, Breite entlang z), große Fenster, Dachhaube
  const cabin = (L, Wd, H, y, glass = 0x3a4e63) => {
    const r = Math.min(0.55, L * 0.22), sh = new THREE.Shape(), x0 = -L / 2, x1 = L / 2, y0 = y, y1 = y + H;
    sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1 + 0.08, y1 - r * 1.4);
    sh.quadraticCurveTo(x1, y1, x1 - r * 1.2, y1); sh.lineTo(x0 + r * 1.2, y1); sh.quadraticCurveTo(x0, y1, x0 - 0.08, y1 - r * 1.4); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: Wd, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -Wd / 2);
    B.add(g, col);
    // Fensterband rundum (dunkles Glas), Türfuge, Bodenstreifen
    B.mt(MT.GLAS).box(L + 0.2, H * 0.42, Wd * 0.86, 0, y + H * 0.44, 0, glass);
    B.box(L * 0.84, H * 0.42, Wd + 0.2, 0, y + H * 0.44, 0, glass);
    B.mt(MT.PLAIN).box(0.06, H * 0.8, Wd + 0.22, 0, y + 0.1, 0, 0x2a2a30);
    B.box(L * 0.9, 0.14, Wd + 0.2, 0, y + 0.2, 0, 0xf2f2f2);
    B.box(L * 0.6, 0.18, Wd * 0.6, 0, y1 + 0.05, 0, 0x3b3b44);
    // Dachlüftung, Türgriffe und Trittblech
    B.box(L * 0.36, 0.12, Wd * 0.42, 0, y1 + 0.23, 0, 0x6f7a86);
    B.box(L * 0.2, 0.1, Wd * 0.5, 0, y1 + 0.35, 0, 0x3b3b44);
    for (const sz of [-1, 1]) B.box(0.06, 0.34, 0.06, x0 + 0.32, y + H * 0.45, sz * (Wd / 2 + 0.06), PAL.metal);
    B.box(L + 0.16, 0.06, Wd + 0.16, 0, y - 0.06, 0, 0x2a2a30);
  };
  switch (def.carrier) {
    case 'chair': chair(def.seats); break;
    case 'kombi': chair(def.seats); break;
    case 'gondola': { const H = 2.3, top = floorY + H; B.box(0.15, -top - 0.2, 0.15, 0, top, 0, PAL.dark); B.box(0.5, 0.3, 0.6, 0, -0.2, 0, PAL.metalD); cabin(2.2, 2.0, H, floorY); break; }
    case 'funitel': {
      const H = 2.5, top = floorY + H;
      B.box(0.2, 0.2, 3.4, 0, -0.3, 0, PAL.metalD);
      for (const z of [-1.5, 1.5]) B.box(0.15, -top - 0.3, 0.15, 0, top, z, PAL.dark);
      cabin(3.0, 4.0, H, floorY); break;
    }
    case 'tri': {
      const H = 2.6, top = floorY + H;
      B.box(2.8, 0.8, 2.2, 0, -0.1, 0, PAL.metalD);
      for (const x of [-1, 1]) for (const z of [-0.9, 0.9]) B.cyl(0.35, 0.35, 0.3, 10, x, 0.5, z, PAL.dark, Math.PI / 2);
      B.box(0.25, -top, 0.25, 0, top, 0, PAL.dark);
      cabin(4.2, 3.2, H, floorY); break;
    }
    case 'tram': {
      const H = 3.3, top = floorY + H;
      B.box(4, 1, 2.6, 0, -0.2, 0, PAL.metalD);
      for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const z of [-0.9, 0.9]) B.cyl(0.35, 0.35, 0.3, 10, x, 0.6, z, PAL.dark, Math.PI / 2);
      B.box(0.35, -top - 0.2, 0.35, 0, top, 0, PAL.dark); B.box(5, 0.3, 0.3, 0, top, 0, PAL.dark);
      cabin(7.4, 3.8, H, floorY);
      break;
    }
    case 'train': {
      // Ursprung auf der Schiene: Fahrgestell mit Rädern, drei gestufte Abteile mit gewölbtem Dach, Türen und Stirnfenstern
      const fr = 0x22252b;
      B.box(9.6, 0.35, 2.3, 0, 0.42, 0, fr);
      for (const sz of [-1, 1]) { B.box(8.6, 0.2, 0.1, 0, 0.3, sz * 0.95, fr); for (const x of [-3.4, -1.6, 1.6, 3.4]) hcyl(B, 0.4, 0.16, x, 0.4, sz * 0.8, 0x4a4f57, 'z', 10); }
      for (let i = 0; i < 3; i++) {
        const x = -3.15 + i * 3.15, y0 = 0.75 + i * 0.35, H = 2.75;
        B.box(3.1, y0 - 0.6, 2.5, x, 0.6, 0, 0x2f333b);
        B.ext([[-1.4, y0], [1.4, y0], [1.4, y0 + H - 0.4], [1.15, y0 + H], [-1.15, y0 + H], [-1.4, y0 + H - 0.4]], 3.1, col, 'x', x, 0, 0);
        B.box(3.16, 0.1, 2.0, x, y0 + H, 0, 0xf4f4f4); B.box(3.12, 0.22, 2.84, x, y0 + 0.15, 0, 0xf4f4f4);
        for (const dx of [-1.0, 1.0]) Gl.box(0.9, 1.05, 2.86, x + dx, y0 + 1.15, 0, 0xcfe7ff);
        B.box(0.86, 2.1, 2.88, x, y0 + 0.2, 0, 0x3a3f47); Gl.box(0.6, 1.0, 2.92, x, y0 + 1.15, 0, 0xcfe7ff); B.box(0.03, 2.1, 2.9, x, y0 + 0.2, 0, fr);
      }
      for (const [sx, y0] of [[-1, 0.75], [1, 1.45]]) {
        Gl.box(0.08, 1.05, 2.2, sx * 4.71, y0 + 1.15, 0, 0xcfe7ff);
        for (const sz of [-1, 1]) B.box(0.06, 0.16, 0.3, sx * 4.72, y0 + 0.5, sz * 0.95, sx > 0 ? 0xfff3c4 : 0xc21f1f);
        B.box(0.3, 0.3, 1.6, sx * 4.85, 0.45, 0, fr);
      }
      break;
    }
    case 'tbar': case 'plate': {
      // Klemme, Einzugskasten mit Trommel, dünnes Zugseil bis zum Bügel bzw. zur Tellerstange
      const tb = def.carrier === 'tbar', yb = tb ? -2.95 : -1.15;
      B.rbox(0.34, 0.24, 0.28, 0, -0.18, 0, PAL.metalD, 0.04);
      B.tube([[0, -0.1, 0], [0, -0.6, 0]], 0.04, PAL.metal, 6);
      B.rbox(0.36, 0.52, 0.26, 0, -1.08, 0, col, 0.05);
      hcyl(B, 0.15, 0.32, 0, -0.8, 0, 0x9aa4ae, 'z', 8);
      B.tube([[0, -1.06, 0], [0, yb - 0.03, 0]], 0.014, PAL.dark, 4);
      if (tb) {
        // Holm mit Federhülse, gebogener Bügel mit Gummikappen
        B.rbox(0.1, 0.75, 0.1, 0, -3.6, 0, PAL.dark, 0.02);
        B.round(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 8), 0x9aa4ae, B.mat(0, -3.08, 0));
        B.rbox(0.18, 0.5, 0.18, 0, -3.7, 0, PAL.dark, 0.03);
        B.tube([[0, -3.5, -0.75], [0, -3.6, 0], [0, -3.5, 0.75]], 0.07, PAL.dark, 6);
        for (const z of [-0.78, 0.78]) B.round(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 6), 0x2a2a30, B.mat(0, -3.5, z, 0, Math.PI / 2));
      } else {
        // Tellerstange mit Feder, Teller als Drehkörper mit Rand
        B.tube([[0, yb, 0], [0, -3.25, 0]], 0.03, PAL.dark, 6);
        B.round(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), 0x9aa4ae, B.mat(0, -1.45, 0));
        B.lathe([[0, -0.05], [0.3, -0.05], [0.34, 0], [0.12, 0.08], [0.12, 0.2], [0, 0.2]], 12, col, B.mat(0, -3.35, 0));
      }
      break;
    }
    default: B.box(0.1, 0.1, 0.1, 0, 0, 0, PAL.dark);
  }
  return { body: B.build(), glass: Gl.empty ? null : Gl.build() };
}

// Vereinfachtes Fahrzeug für die Ferne (höchstens 36 Dreiecke): gleiche Farben und Umrisse wie makeCarrier
function makeCarrierLow(type, color) {
  const B = new GB();
  const def = LIFTS[type];
  const col = color ?? def.color, glass = 0x6f879c;
  const SH = STATION_H[def.station] || 5;
  const seatY = -(SH - 0.5) / CARRIER_SCALE, floorY = -(SH - 0.3) / CARRIER_SCALE;
  const cabin = (L, Wd, H, y) => {
    B.box(0.18, -(y + H), 0.18, 0, y + H, 0, PAL.dark);
    B.box(L, H, Wd, 0, y, 0, col);
    B.box(L + 0.1, H * 0.42, Wd + 0.1, 0, y + H * 0.44, 0, glass);
  };
  switch (def.carrier) {
    case 'chair': case 'kombi': {
      const w = def.seats * 0.65, y = seatY;
      B.box(0.09, -y - 1.6, 0.09, -0.1, y + 1.6, 0, 0x3b3b44);
      B.box(0.62, 0.16, w, 0.12, y - 0.18, 0, col);
      B.box(0.14, 0.72, w, -0.16, y + 0.06, 0, col, 0, 0, 0.12);
      break;
    }
    case 'gondola': cabin(2.2, 2.0, 2.3, floorY); break;
    case 'funitel': cabin(3.0, 4.0, 2.5, floorY); break;
    case 'tri': cabin(4.2, 3.2, 2.6, floorY); break;
    case 'tram': cabin(7.4, 3.8, 3.3, floorY); break;
    case 'train': B.box(9.5, 3.2, 2.8, 0, 0.3, 0, col); B.box(9.6, 1, 2.9, 0, 2.1, 0, glass); break;
    case 'tbar': B.box(0.08, 3.5, 0.08, 0, -3.5, 0, PAL.dark); B.box(0.15, 0.15, 1.5, 0, -3.6, 0, PAL.dark); break;
    case 'plate': B.box(0.06, 3.2, 0.06, 0, -3.3, 0, PAL.dark); B.box(0.64, 0.1, 0.64, 0, -3.45, 0, col); break;
    default: B.box(0.1, 0.1, 0.1, 0, 0, 0, PAL.dark);
  }
  return B.build();
}
// Nahmodell eines Fahrzeugs (nur innerhalb QUAL.close, im Fotomodus und beim Selbstfahren): { body, glass } oder null.
// Sitz- bzw. Bodenhöhe, Außenmaße und tiefster Punkt wie makeCarrier (Einstieg, CARRIER_HANG, Stützenabstände).
function makeCarrierNear(type, color, hood, heat) {
  const def = LIFTS[type], col = color ?? def.color;
  if (!['chair', 'kombi', 'gondola', 'funitel', 'tri', 'tram'].includes(def.carrier)) return null; // Bügel, Teller, Standseilbahn: keine Nahstufe
  const B = new GB(), Gl = new GB();
  const SH = STATION_H[def.station] || 5;
  const seatY = -(SH - 0.5) / CARRIER_SCALE, floorY = -(SH - 0.3) / CARRIER_SCALE;
  if (def.carrier === 'chair' || def.carrier === 'kombi') chairModel(B, Gl, def.seats, seatY, col, hood, true, heat);
  else {
    const dims = { gondola: [2.2, 2.0, 2.3], funitel: [3.0, 4.0, 2.5], tri: [4.2, 3.2, 2.6], tram: [7.4, 3.8, 3.3] }[def.carrier];
    const [L, Wd, H] = dims, y1 = floorY + H;
    cabinNear(B, Gl, L, Wd, H, floorY, col, def.carrier);
    const dk = PAL.dark;
    if (def.carrier === 'gondola') {
      // Gehänge als Bogen mit Dämpfer, Klemme mit Laufrollen
      B.tube([[0, y1 + 0.1, 0], [0, y1 + 0.55, 0], [0, -1.55, -0.3], [0, -0.75, -0.3], [0, -0.2, 0]], 0.075, dk, 8);
      B.round(new THREE.CylinderGeometry(0.11, 0.11, 0.4, 10), 0x6f7a86, B.mat(0, y1 + 0.32, 0));
      B.rbox(0.5, 0.3, 0.6, 0, -0.2, 0, PAL.metalD, 0.06);
      for (const x of [-0.17, 0.17]) hcyl(B, 0.09, 0.08, x, 0.16, 0.26, 0x2a2a30, 'z', 10);
      B.box(0.46, 0.08, 0.06, 0, 0.08, 0.24, PAL.metalD);
    } else if (def.carrier === 'funitel') {
      B.rbox(0.24, 0.24, 3.4, 0, -0.3, 0, PAL.metalD, 0.05);
      for (const z of [-1.5, 1.5]) {
        B.tube([[0, y1 - 0.05, z], [0, -0.25, z]], 0.08, dk, 8);
        B.round(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 10), 0x6f7a86, B.mat(0, y1 + 0.3, z));
        B.rbox(0.5, 0.28, 0.5, 0, -0.2, z, PAL.metalD, 0.05);
      }
    } else {
      // Laufwerk: zwei Seitenschilde, Querträger, acht (Pendelbahn: 16) Rollen auf den Tragseilen, Tragseilschuhe
      const tram = def.carrier === 'tram', CL = tram ? 4 : 2.8, xs = tram ? [-1.5, -0.5, 0.5, 1.5] : [-1.05, -0.35, 0.35, 1.05];
      const ry0 = tram ? -0.2 : -0.1, rc = tram ? 0.75 : 0.65;
      for (const z of [-0.9, 0.9]) {
        B.rbox(CL, rc + 0.1 - ry0, 0.14, 0, ry0, z + Math.sign(z) * 0.24, PAL.metalD, 0.04);
        for (const x of xs) hcyl(B, 0.2, 0.36, x, rc, z, dk, 'z', 12);
        for (let i = 0; i < xs.length; i += 2) B.rbox(Math.abs(xs[i + 1] - xs[i]) + 0.3, 0.12, 0.22, (xs[i] + xs[i + 1]) / 2, rc + 0.18, z, 0x2a2d33, 0.03);
        B.box(CL - 0.2, 0.06, 0.06, 0, rc - 0.03, z + Math.sign(z) * 0.2, PAL.metalD); // Achsträger
      }
      B.rbox(CL * 0.7, 0.35, 2.3, 0, ry0, 0, PAL.metalD, 0.06);
      const hw = tram ? 0.35 : 0.25;
      B.rbox(hw, -ry0 - y1 + 0.05, hw, 0, y1 - 0.05, 0, dk, 0.05);
      if (tram) {
        B.rbox(5, 0.3, 0.3, 0, y1, 0, dk, 0.05);
        // Dachluke und Geländer auf dem Dach
        B.rbox(1.2, 0.14, 0.9, -2.2, y1, 0.9, 0x6f7a86, 0.03);
        const gx = L / 2 - 0.6, gz = Wd / 2 - 0.4, gy = y1 + 1.0;
        B.tube([[-gx, gy, -gz], [gx, gy, -gz], [gx, gy, gz], [-gx, gy, gz], [-gx, gy, -gz]], 0.03, PAL.metal, 6);
        for (const [x, z] of [[-gx, -gz], [gx, -gz], [gx, gz], [-gx, gz], [0, -gz], [0, gz]]) B.tube([[x, y1 - 0.05, z], [x, gy, z]], 0.03, PAL.metal, 6);
      }
    }
  }
  return { body: B.build(), glass: Gl.empty ? null : Gl.build() };
}
// Kabine der Nahstufe: Wanne, Dach und vier Eckpfosten als Schale mit echten Fensteröffnungen, Glas in Gl, innen
// Sitzbänke (Funitel: Haltestangen), außen Skiköcher, Türfuge, Griffe, Trittblech. Außenmaße wie cabin() in makeCarrier.
function cabinNear(B, Gl, L, Wd, H, y0, col, kind) {
  const hx = L / 2 + 0.08, hz = Wd / 2 + 0.08, rc = Math.min(0.42, L * 0.2), ys = y0 + H * 0.44, yt = y0 + H * 0.86, y1 = y0 + H;
  // Rundum-Ring (abgerundetes Rechteck) in Höhe y, um o vergrößert; je Ecke 4 Punkte
  const ring = (y, o = 0) => {
    const P = [], ax = hx + o - rc, az = hz + o - rc;
    for (const [cx, cz, a] of [[ax, az, 0], [-ax, az, Math.PI / 2], [-ax, -az, Math.PI], [ax, -az, Math.PI * 1.5]]) for (let i = 0; i < 4; i++) { const t = a + i / 3 * Math.PI / 2; P.push([cx + Math.cos(t) * rc, y, cz + Math.sin(t) * rc]); }
    return P;
  };
  const glass = 0x6f8ea8;
  // Wanne mit Boden, Fensterbrüstung
  B.loft(ring(y0 + 0.14), ring(y0, -0.08), col, true);
  B.loft(ring(y0 + 0.14), ring(ys), col);
  B.loft(ring(ys), ring(ys + 0.03, 0.02), 0x2a2a30); // Dichtung unter dem Glas
  // Dach: leicht ausgestellt, oben eingezogen und geschlossen
  B.loft(ring(yt - 0.03, 0.02), ring(yt + 0.12, 0.04), col);
  B.loft(ring(yt + 0.12, 0.04), ring(y1, -0.3), col, true);
  // vier Eckpfosten zwischen Brüstung und Dach, dazwischen offene Fensterflächen mit Glas
  for (let c = 0; c < 4; c++) {
    const a = c * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1;
    B.round(new THREE.CylinderGeometry(rc, rc, yt - ys + 0.04, 5, 1, true, -a, Math.PI / 2), col, B.mat(sx * (hx - rc), (ys + yt) / 2, sz * (hz - rc)));
  }
  // Glasflächen (leicht nach innen versetzt) und Mittelpfosten mit Türfuge an den Längsseiten (±z)
  for (const s of [-1, 1]) {
    Gl.box(2 * (hx - rc) + 0.1, yt - ys, 0.02, 0, ys, s * (hz - 0.015), glass);
    Gl.box(0.02, yt - ys, 2 * (hz - rc) + 0.1, s * (hx - 0.015), ys, 0, glass);
    B.rbox(0.12, yt - ys + 0.04, 0.1, 0, ys - 0.02, s * (hz - 0.03), col, 0.03);
    B.box(0.03, ys - y0 - 0.1, 0.03, 0, y0 + 0.08, s * (hz + 0.005), 0x2a2a30);              // Türfuge
    for (const x of [-0.12, 0.12]) B.box(0.05, 0.3, 0.05, x, y0 + H * 0.3, s * (hz + 0.02), PAL.metal); // Griffe
    B.box(Math.min(1.0, L * 0.45), 0.04, 0.22, 0, y0 - 0.04, s * (hz + 0.03), PAL.metal);   // Trittblech
    // zwei Skiköcher je Tür
    if (kind !== 'tram') for (const x of [-1, 1]) B.rbox(0.16, 1.0, 0.12, x * (hx - rc - 0.2), y0 + 0.15, s * (hz + 0.05), 0x2a2d33, 0.03);
  }
  // Zierstreifen, Bodenplatte (tiefster Punkt wie die Mittelstufe), Dachlüftung
  B.box(L * 0.9, 0.12, Wd + 0.2, 0, y0 + 0.22, 0, 0xf2f2f2);
  B.box(L + 0.16, 0.06, Wd + 0.16, 0, y0 - 0.06, 0, 0x2a2a30);
  B.rbox(L * 0.36, 0.14, Wd * 0.42, 0, y1 - 0.02, 0, 0x6f7a86, 0.04);
  // Innenraum: Sitzbänke an den Stirnseiten bzw. Haltestangen
  if (kind === 'funitel' || kind === 'tram') {
    for (const [x, z] of [[-L * 0.22, -Wd * 0.2], [L * 0.22, -Wd * 0.2], [-L * 0.22, Wd * 0.2], [L * 0.22, Wd * 0.2]]) B.tube([[x, y0, z], [x, y1 - 0.05, z]], 0.03, PAL.metal, 6);
    B.tube([[-L * 0.22, y0 + 1.9, -Wd * 0.2], [L * 0.22, y0 + 1.9, -Wd * 0.2], [L * 0.22, y0 + 1.9, Wd * 0.2], [-L * 0.22, y0 + 1.9, Wd * 0.2], [-L * 0.22, y0 + 1.9, -Wd * 0.2]], 0.025, PAL.metal, 6);
  } else for (const s of [-1, 1]) {
    const bx = s * (hx - 0.36);
    B.box(0.4, 0.3, Wd - 0.5, bx, y0 + 0.12, 0, 0x3b3b44);
    B.mt(MT.POLSTER).rbox(0.46, 0.12, Wd - 0.4, bx, y0 + 0.42, 0, 0x45505c, 0.04);
    B.rbox(0.1, 0.5, Wd - 0.4, s * (hx - 0.12), y0 + 0.56, 0, 0x45505c, 0.04); B.mt(MT.PLAIN);
  }
}
// Vereinfachtes Gebäude für die Ferne: Baukörper und Dach als Quader in den Durchschnittsfarben des Modells
function lowHull(m) {
  const B = new GB(), R = new GB();
  const avg = (g) => { const c = g.attributes.color.array; let r = 0, gg = 0, b = 0; const n = c.length / 3; for (let i = 0; i < c.length; i += 3) { r += c[i]; gg += c[i + 1]; b += c[i + 2]; } return new THREE.Color(r / n, gg / n, b / n); };
  const box = (T, g, mat) => {
    if (!g) return;
    g.computeBoundingBox(); const bb = g.boundingBox, sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
    if (!(sx > 0 && sy > 0 && sz > 0)) return;
    T.mt(mat).box(sx, sy, sz, (bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2, avg(g).getHex());
  };
  box(B, m.body, MT.PLAIN); box(R, m.roof, MT.ROOF);
  return { body: B.empty ? null : B.build(), roof: R.empty ? null : R.build(), win: null, lights: [] };
}
// ---------- Bäume ----------
// Eigene Geometrie je Art mit Farbe je Eckpunkt (Schattierung in der Krone: innen und unten dunkler, Spitzen heller)
// und aSnow: wie viel Schnee dort liegen kann (0…1). Wie weiß ein Baum ist, steuert der Shader (uTreeSnow).
// Arten: 0 Fichte, 1 Zirbe, 2 Lärche (im Winter kahl), 3 Laubbaum (Buche, Ahorn; im Winter kahl). Höhe rund 12–15 m bei Maßstab 1.
const TREE_KINDS = 4;
class TB {
  constructor(seed) { this.p = []; this.n = []; this.c = []; this.s = []; this.f = []; this.r = mulberry32(seed); }
  // Eckpunkt: Position, Normale (wird normiert), Farbe (Zahl), Helligkeit, Schnee. fu, fv: Lage in der Nadeltextur in Metern
  // (FX.bakeNeedle), ft: −1 keine (Stamm, kahle Äste), 0…1 Nadelzweig (1 = äußerer Rand), 2 Laub und Büschel
  v(x, y, z, nx, ny, nz, col, k, snow, fu = 0, fv = 0, ft = -1) {
    const l = Math.hypot(nx, ny, nz) || 1;
    _col.set(col);
    this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l);
    this.c.push(_col.r * k, _col.g * k, _col.b * k); this.s.push(clamp(snow, 0, 1)); this.f.push(fu, fv, ft);
  }
  // Stamm: offener Zylinder aus Dreiecken
  trunk(r0, r1, h, seg, col) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      this.v(c0 * r0, 0, s0 * r0, c0, 0, s0, col, 0.7, 0); this.v(c1 * r1, h, s1 * r1, c1, 0, s1, col, 0.9, 0); this.v(c1 * r0, 0, s1 * r0, c1, 0, s1, col, 0.7, 0);
      this.v(c0 * r0, 0, s0 * r0, c0, 0, s0, col, 0.7, 0); this.v(c0 * r1, h, s0 * r1, c0, 0, s0, col, 0.9, 0); this.v(c1 * r1, h, s1 * r1, c1, 0, s1, col, 0.9, 0);
    }
  }
  // Zweigetage als Stern: Spitze am Stamm, außen abwechselnd hängende Zweigspitzen und Kerben (unregelmäßig)
  tier(yb, h, R, n, col, light, snow, droop = 0.32, notch = 0.68) {
    const rot = this.r() * Math.PI * 2, r = this.r, top = yb + h;
    const ring = [], L = Math.hypot(R, h), fo = yb * 3.7; // Nadeltextur: quer in Metern am Rand, längs vom Stamm nach außen, je Etage versetzt
    for (let i = 0; i < n * 2; i++) {
      const a = rot + i / (n * 2) * Math.PI * 2 + (r() - 0.5) * 0.25, tip = i % 2 === 0;
      const rr = R * (tip ? 0.82 + r() * 0.36 : notch * (0.85 + r() * 0.3));
      const y = tip ? yb - droop * R * (0.7 + r() * 0.6) : yb + h * 0.18;
      ring.push({ x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, tip, a });
    }
    for (let i = 0; i < ring.length; i++) {
      const A = ring[i], B = ring[(i + 1) % ring.length];
      // Spitze am Stamm: dunkel (von der Etage darüber beschattet), Schnee auf der Oberseite
      const uA = i / ring.length * R * 6.283 + fo, uB = (i + 1) / ring.length * R * 6.283 + fo;
      this.v(0, top, 0, 0, 1, 0, col, light * 0.55, snow * 0.8, (uA + uB) / 2, fo, 0);
      for (const P of [B, A]) this.v(P.x, P.y, P.z, Math.cos(P.a), P.tip ? 0.25 : 0.75, Math.sin(P.a), col, light * (P.tip ? 1.12 + this.r() * 0.15 : 0.85), snow * (P.tip ? 0.0 : 0.3 + this.r() * 0.2), P === A ? uA : uB, fo + L * (P.tip ? 1.1 : 0.85), 1);
    }
  }
  // Büschel (Zirbe): verzerrter Ikosaeder, Normalen vom Kronenmittelpunkt aus
  blob(cx, cy, cz, rx, ry, rz, col, light, crownY, fein = 0) {
    const g = new THREE.IcosahedronGeometry(1, fein).toNonIndexed(), P = g.attributes.position.array;
    const jit = new Map(); // je Ecke derselbe Versatz: geschlossene Büschel ohne klaffende Kanten
    for (let i = 0; i < P.length; i += 3) {
      const t = i - i % 9, ax = Math.abs(P[t] + P[t + 3] + P[t + 6]), ay = Math.abs(P[t + 1] + P[t + 4] + P[t + 7]), az = Math.abs(P[t + 2] + P[t + 5] + P[t + 8]); // Hauptrichtung der Fläche
      const jk = Math.round(P[i] * 40) * 10000 + Math.round(P[i + 1] * 40) * 100 + Math.round(P[i + 2] * 40); if (!jit.has(jk)) jit.set(jk, fein ? 0.8 + this.r() * 0.4 : 0.8 + this.r() * 0.4);
      const j = jit.get(jk), x = cx + P[i] * rx * j, y = cy + P[i + 1] * ry * j, z = cz + P[i + 2] * rz * j;
      const ny = P[i + 1], out = Math.hypot(x, z) / 3.2, up = (y - crownY) / 4;
      this.v(x, y, z, P[i] + x * 0.15, ny + 0.2, P[i + 2] + z * 0.15, col, light * clamp(0.62 + out * 0.22 + up * 0.25 + ny * 0.12, 0.45, 1.25), ny > 0.45 ? (ny - 0.45) * 1.6 : 0, ax > ay && ax > az ? z : x, ay > ax && ay > az ? z : y, 2);
    }
    g.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSnow', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('aFol', new THREE.Float32BufferAttribute(this.f, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
// winter: nur für die Lärche (im Winter kahl); Fichte und Zirbe tragen Schnee über aSnow
function makeTree(kind, winter) {
  const T = new TB(101 + kind * 17 + (winter ? 5 : 0));
  if (kind === 0) { // Fichte: schlank, 7 hängende Etagen
    T.trunk(0.2, 0.12, 3.2, 5, 0x4a3426);
    const N = 7;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), R = 2.95 * (1 - f * 0.8) + 0.3, h = 3.1 - f * 1.0, yb = 1.4 + i * 1.78 + (T.r() - 0.5) * 0.3;
      T.tier(yb, h, R, 8, winter ? (i % 2 ? 0x1c3a2a : 0x21412f) : (i % 2 ? 0x25482f : 0x2b5135), 0.72 + f * 0.38, 0.75 + f * 0.25);
    }
    T.tier(1.4 + N * 1.78 - 0.4, 2.0, 0.42, 4, winter ? 0x21412f : 0x2b5135, 1.1, 0.9, 0.2);
  } else if (kind === 1) { // Zirbe: kurzer Stamm, runde, buschige Krone aus Büscheln
    T.trunk(0.3, 0.16, 5.5, 5, 0x4b3a2c);
    const col = winter ? 0x1f3d33 : 0x284a3c;
    T.blob(0, 6.4, 0, 2.0, 2.6, 2.0, col, 0.7, 6.4); // dunkler Kern
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + T.r() * 0.6, rr = 1.6 + T.r() * 0.9, y = 4.4 + T.r() * 3.6;
      T.blob(Math.cos(a) * rr, y, Math.sin(a) * rr, 1.1 + T.r() * 0.5, 0.8 + T.r() * 0.4, 1.1 + T.r() * 0.5, col, 0.9, 6.4);
    }
    T.blob(0.3, 8.9, -0.2, 1.1, 1.0, 1.1, col, 1.05, 6.4); T.blob(-0.6, 8.2, 0.7, 0.9, 0.8, 0.9, col, 1.0, 6.4);
  } else if (kind === 3 && !winter) { // Laubbaum im Sommer: runde, hellere Krone aus Büscheln
    T.trunk(0.27, 0.17, 4.6, 5, 0x5b5048);
    const col = 0x44692b, col2 = 0x4f7330;
    T.blob(0, 7.0, 0, 2.9, 3.6, 2.9, col, 0.62, 7.4); // dunkler Kern
    for (let i = 0; i < 5; i++) { // unterer Kranz: die Krone beginnt tief
      const a = i / 5 * Math.PI * 2 + T.r() * 0.7, rr = 1.9 + T.r() * 0.6, y = 4.7 + T.r() * 1.5;
      T.blob(Math.cos(a) * rr, y, Math.sin(a) * rr, 1.5 + T.r() * 0.4, 1.3 + T.r() * 0.4, 1.5 + T.r() * 0.4, i % 2 ? col : col2, 0.92, 7.4);
    }
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + 0.5 + T.r() * 0.7, rr = 1.3 + T.r() * 0.6, y = 7.7 + T.r() * 1.5;
      T.blob(Math.cos(a) * rr, y, Math.sin(a) * rr, 1.5 + T.r() * 0.4, 1.25 + T.r() * 0.3, 1.5 + T.r() * 0.4, i % 2 ? col2 : col, 1.0, 7.4);
    }
    T.blob(0.3, 10.4, -0.2, 1.4, 1.4, 1.4, col2, 1.1, 7.4);
  } else if (kind === 3) { // Laubbaum im Winter: kahl, Äste schräg nach oben, an den Enden gegabelt
    T.trunk(0.27, 0.08, 12.5, 5, 0x6a6058);
    for (let i = 0; i < 7; i++) {
      const f = i / 6, R = 3.4 * Math.sin(Math.PI * (0.22 + 0.7 * f)) + 0.4, y = 4.6 + i * 1.15, rot = T.r() * 6.28;
      for (let k = 0; k < 5; k++) {
        const a = rot + k / 5 * Math.PI * 2 + (T.r() - 0.5) * 0.5, cx = Math.cos(a), cz = Math.sin(a), px = -cz * 0.09, pz = cx * 0.09;
        const mx = cx * R * 0.55, mz = cz * R * 0.55, my = y + R * 0.4, ex = cx * R, ez = cz * R, ey = y + R * 0.75;
        T.v(px, y + 0.06, pz, 0, 1, 0, 0x6a6058, 0.85, 0.3); T.v(ex, ey, ez, cx, 0.5, cz, 0x7a6f66, 1.0, 0.2); T.v(-px, y - 0.06, -pz, 0, 1, 0, 0x6a6058, 0.85, 0.3);
        // Gabel: vom halben Ast seitlich nach oben
        const s2 = (k % 2 ? 1 : -1) * 0.8, fx = mx + (cx - cz * s2) * R * 0.45, fz = mz + (cz + cx * s2) * R * 0.45;
        T.v(mx + px * 0.6, my + 0.04, mz + pz * 0.6, 0, 1, 0, 0x6a6058, 0.9, 0.25); T.v(fx, my + R * 0.5, fz, cx, 0.5, cz, 0x7a6f66, 1.0, 0.2); T.v(mx - px * 0.6, my - 0.04, mz - pz * 0.6, 0, 1, 0, 0x6a6058, 0.9, 0.25);
      }
    }
  } else if (!winter) { // Lärche im Sommer: hell und licht
    T.trunk(0.18, 0.1, 4, 5, 0x5a4434);
    const N = 7;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), R = 2.4 * (1 - f * 0.78) + 0.25, h = 2.4 - f * 0.7, yb = 2.0 + i * 1.75 + (T.r() - 0.5) * 0.4;
      T.tier(yb, h, R, 6, 0x6f9440, 0.8 + f * 0.3, 0, 0.18, 0.5);
    }
  } else { // Lärche im Winter: kahl, nur Stamm und dünne Äste
    T.trunk(0.18, 0.06, 13.5, 5, 0x5d4c3e);
    for (let i = 0; i < 12; i++) {
      const f = i / 11, R = 2.6 * (1 - f * 0.8) + 0.25, y = 2.0 + i * 0.98, rot = T.r() * 6.28;
      for (let k = 0; k < 6; k++) {
        const a = rot + k / 5 * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), px = -cz * 0.07, pz = cx * 0.07, ex = cx * R, ez = cz * R, ey = y - 0.25 - R * 0.15;
        for (const sgn of [1, -1]) { // beidseitig
          T.v(px * sgn, y + 0.05, pz * sgn, 0, 1, 0, 0x5d4c3e, 0.85, 0.3); T.v(ex, ey, ez, cx, 0.4, cz, 0x6e5d4e, 1.0, 0.15); T.v(-px * sgn, y - 0.05, -pz * sgn, 0, 1, 0, 0x5d4c3e, 0.85, 0.3);
        }
      }
    }
  }
  return T.build();
}
// Laubbaum der Orte von nah (Index ab N0 in S3.buildTrees): geschlossene, runde Krone aus vielen Ballen auf einem Kern; im Winter
// Leitast, Äste und Zweige. Gleiche Maße wie Art 3 (12 m hoch, 3,6 m Halbmesser), damit das Fernbild passt
function makeTreeOrt(winter) {
  const T = new TB(winter ? 911 : 907);
  if (!winter) {
    T.trunk(0.24, 0.15, 4.2, 7, 0x5b5048);
    const E = [], n0 = T.p.length / 9, ball = (x, y, z, r, h, col, k) => { E.push([x, y, z, r, h]); T.blob(x, y, z, r, h, r, col, k, 7.2, 1); };
    ball(0, 7.1, 0, 2.75, 4.0, 0x44692b, 0.62);
    for (let i = 0; i < 16; i++) {
      const t = (i + 0.5) / 16, a = i * 2.39996 + T.r() * 0.5, q = Math.sqrt(Math.max(0.03, 1 - ((t - 0.4) / 0.64) ** 2)), b = (2.45 + T.r() * 0.35) * q, r = 1.05 + q * 0.32 + T.r() * 0.35;
      ball(Math.cos(a) * b, 3.6 + t * 7.5, Math.sin(a) * b, r, r * (0.8 + T.r() * 0.2), i % 3 ? 0x4f7330 : 0x44692b, 0.84 + t * 0.22 + T.r() * 0.08);
    }
    // Dreiecke, deren Ecken alle in anderen Ballen stecken, sieht niemand: weg damit
    const innen = (q, e) => { const x = T.p[q * 3], y = T.p[q * 3 + 1], z = T.p[q * 3 + 2], b = E[e]; return Math.hypot((x - b[0]) / b[3], (y - b[1]) / b[4], (z - b[2]) / b[3]) < 0.84; };
    const gut = []; for (let t = 0; t < T.p.length / 9; t++) { const e0 = Math.floor((t - n0) / 80); if (t < n0 || ![0, 1, 2].every((i) => E.some((_, e) => e !== e0 && innen(t * 3 + i, e)))) gut.push(t); }
    for (const [k, w] of [['p', 9], ['n', 9], ['c', 9], ['s', 3], ['f', 9]]) T[k] = gut.flatMap((t) => T[k].slice(t * w, t * w + w));
    return T.build();
  }
  const F = 0x6a6058, E = 0x7a6f66, ast = (a, b, r0, r1, k) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, Math.abs(d.y) > 0.9 ? 0 : 1, Math.abs(d.y) > 0.9 ? 1 : 0).cross(d).normalize(), w = d.clone().cross(u);
    const P = (c, r, i) => { const t = i * 2.0944 + 0.52, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return [c[0] + n.x * r, c[1] + n.y * r, c[2] + n.z * r, n.x, n.y, n.z, r === r1 ? E : F, k, Math.max(0, n.y) * 0.5]; };
    for (let i = 0; i < 3; i++) { const A = P(a, r0, i), B = P(a, r0, i + 1), C = P(b, r1, i + 1), D = P(b, r1, i); T.v(...A); T.v(...B); T.v(...C); T.v(...A); T.v(...C); T.v(...D); }
  };
  T.trunk(0.24, 0.15, 4.2, 6, F); ast([0, 4.1, 0], [0.2, 8.4, -0.15], 0.16, 0.08, 0.9); ast([0.2, 8.4, -0.15], [0, 11.9, 0.1], 0.08, 0.02, 1);
  for (let i = 0; i < 11; i++) {
    const t = i / 11, a = i * 2.39996, L = (3.5 - Math.abs(t - 0.3) * 3.2) * (0.88 + T.r() * 0.24), y = 3.4 + t * 6.2, hb = Math.min(11.6 - y, 1.5 + t * 1.6 + L * 0.3), c = Math.cos(a), z = Math.sin(a), r = 0.1 - t * 0.045;
    const P = (v, w = 0) => [c * L * v - z * w, y + hb * (v * 0.7 + v * v * 0.3), z * L * v + c * w];
    ast(P(0), P(0.5), r, r * 0.65, 0.92); ast(P(0.5), P(1), r * 0.65, r * 0.2, 1);
    for (let j = 0; j < 5; j++) { const v = 0.34 + j * 0.13, b = P(v), w = (j & 1 ? 1 : -1) * L * (0.42 - j * 0.04), o = P(v + 0.22, w); o[1] = b[1] + hb * (0.25 + T.r() * 0.2); ast(b, o, r * 0.42, r * 0.14, 1.05); }
  }
  return T.build();
}
// Füllbaum (dichter Wald, S3.buildTrees): dieselbe Art wie makeTree, aber höchstens 60 Dreiecke (Stamm nur dreiseitig,
// weniger Etagen und Büschel). Laubbaum mit breiterer, tiefer ansetzender Krone (rund 8,5 m, ab 40 % der Höhe), damit
// das Kronendach schließt. Breite höchstens IMP_W (9 m), sonst schneidet das Fernbild die Krone ab.
function makeTreeFill(kind, winter) {
  const T = new TB(701 + kind * 13 + (winter ? 5 : 0));
  if (kind === 0) { // Fichte: vier Etagen statt sieben
    T.trunk(0.2, 0.12, 2.6, 3, 0x4a3426);
    for (let i = 0; i < 4; i++) {
      const f = i / 3, R = 3.0 * (1 - f * 0.78) + 0.3, h = 3.6 - f * 1.2, yb = 1.6 + i * 2.9 + (T.r() - 0.5) * 0.3;
      T.tier(yb, h, R, 5, winter ? (i % 2 ? 0x1c3a2a : 0x21412f) : (i % 2 ? 0x25482f : 0x2b5135), 0.72 + f * 0.38, 0.75 + f * 0.25);
    }
    T.tier(12.7, 2.2, 0.5, 3, winter ? 0x21412f : 0x2b5135, 1.1, 0.9, 0.2);
  } else if (kind === 1) { // Zirbe: Kern und eine Kuppe
    T.trunk(0.3, 0.16, 5.0, 3, 0x4b3a2c);
    const col = winter ? 0x1f3d33 : 0x284a3c;
    T.blob(0, 6.6, 0, 2.6, 2.8, 2.6, col, 0.8, 6.6);
    T.blob(0.6, 8.6, -0.3, 1.6, 1.3, 1.6, col, 1.05, 6.6);
  } else if (kind === 3 && !winter) { // Laubbaum: breite, flache Krone und eine Kuppe
    T.trunk(0.25, 0.15, 5.2, 3, 0x5b5048);
    T.blob(0, 7.6, 0, 3.75, 3.0, 3.75, 0x44692b, 0.85, 7.6);
    T.blob(0.4, 9.7, -0.3, 2.4, 1.8, 2.4, 0x4f7330, 1.08, 7.6);
  } else if (kind === 2 && !winter) { // Lärche: vier lichte Etagen
    T.trunk(0.18, 0.1, 3.4, 3, 0x5a4434);
    for (let i = 0; i < 4; i++) {
      const f = i / 3, R = 2.4 * (1 - f * 0.78) + 0.25, h = 2.8 - f * 0.8, yb = 2.0 + i * 2.9 + (T.r() - 0.5) * 0.4;
      T.tier(yb, h, R, 4, 0x6f9440, 0.8 + f * 0.3, 0, 0.18, 0.5);
    }
    T.tier(12.6, 1.8, 0.4, 3, 0x6f9440, 1.1, 0, 0.15, 0.5);
  } else { // Laubbaum und Lärche im Winter: kahler Stamm mit wenigen Ästen (je Ast ein Dreieck)
    const larch = kind === 2, bark = larch ? 0x5d4c3e : 0x6a6058, tip = larch ? 0x6e5d4e : 0x7a6f66;
    T.trunk(larch ? 0.18 : 0.25, larch ? 0.06 : 0.08, larch ? 13 : 11.5, 3, bark);
    const L = larch ? 6 : 5;
    for (let i = 0; i < L; i++) {
      const f = i / (L - 1), y = (larch ? 2.4 : 4.4) + i * (larch ? 1.8 : 1.5), rot = T.r() * 6.28;
      const R = larch ? 2.4 * (1 - f * 0.75) + 0.3 : 3.2 * Math.sin(Math.PI * (0.25 + 0.65 * f)) + 0.4;
      for (let k = 0; k < (larch ? 3 : 4); k++) {
        const a = rot + k / (larch ? 3 : 4) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), px = -cz * 0.09, pz = cx * 0.09;
        const ey = larch ? y - 0.2 - R * 0.15 : y + R * 0.75;
        T.v(px, y + 0.06, pz, 0, 1, 0, bark, 0.85, 0.3); T.v(cx * R, ey, cz * R, cx, 0.5, cz, tip, 1.0, 0.2); T.v(-px, y - 0.06, -pz, 0, 1, 0, bark, 0.85, 0.3);
      }
    }
  }
  return T.build();
}
// Laubbusch (Hasel, Holunder) am Waldsaum und am Ufer, rund 2,5 m hoch, nur im Sommer und nur aus der Nähe
function makeShrub() {
  const T = new TB(353), col = 0x52803a;
  T.blob(0, 1.3, 0, 1.7, 1.3, 1.5, col, 0.85, 1.2);
  T.blob(0.9, 1.9, 0.4, 1.1, 0.9, 1.0, col, 1.05, 1.2);
  return T.build();
}
// Latsche (Legföhre) an der Baumgrenze: flacher, breiter Busch aus zwei Büscheln, rund 1,5 m hoch (nur aus der Nähe)
function makeBush(winter) {
  const T = new TB(331 + (winter ? 5 : 0)), col = winter ? 0x1f3d2c : 0x2a4a30;
  T.blob(0, 0.7, 0, 1.6, 0.75, 1.3, col, 0.8, 0.6);
  T.blob(1.0, 0.55, 0.5, 1.0, 0.6, 0.9, col, 0.95, 0.6);
  return T.build();
}
function makeRock() {
  // kantiger Felsblock: verformte Kugel mit flacherer Unterseite, je Fläche leicht andere Graustufe (oben heller)
  let g = new THREE.IcosahedronGeometry(1, 1); if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, v = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), col = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.74 + 0.4 * hash01(Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40)), y = v.y * k;
    p.setXYZ(i, v.x * k * 1.3, (y < 0 ? y * 0.6 : y) * 0.85 + 0.3, v.z * k);
  }
  for (let i = 0; i < p.count; i += 3) {
    v.fromBufferAttribute(p, i); a.fromBufferAttribute(p, i + 1).sub(v); b.fromBufferAttribute(p, i + 2).sub(v); n.crossVectors(a, b).normalize();
    const s = 0.8 + 0.22 * hash01(i, 7, 3) + 0.16 * Math.max(0, n.y);
    _col.set(hash01(i, 1, 9) > 0.8 ? 0x7a7772 : 0x8a8580);
    for (let k = 0; k < 3; k++) col.push(_col.r * s, _col.g * s, _col.b * s);
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// Quader von Punkt a nach Punkt b ([x, y, z]), Querschnitt w × d: Gliedmaßen und Stöcke, die genau an ihren Enden sitzen
function limbBox(G, a, b, w, d, color) {
  if (G.near) return G.tube([a, b], Math.max(w, d) / 2, color, 6); // Nahstufe: rundes Rohr
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), len = D.length();
  const m = new THREE.Matrix4().compose(A.addScaledVector(D, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1));
  return G.add(new THREE.BoxGeometry(w, len, d), color, m);
}
// Baukasten der Nahstufe für Figuren: gleiche Aufrufe und Maße wie GB, aber Quader mit gefasten Kanten,
// glatte Kugeln mit mehr Segmenten; merkt sich die Köpfe (Hautfarbe) für Gesicht und Brille
class GBN extends GB {
  constructor() { super(); this.near = true; this.heads = []; }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) { return this.rbox(w, h, d, x, y, z, color, Math.min(0.03, Math.min(w, h, d) * 0.3), ry, rx, rz); }
  sphere(r, x, y, z, color, sy = 1, seg = 8) {
    if (color === 0xf3c9a8) this.heads.push([x, y, z, r]);
    return this.round(new THREE.SphereGeometry(r, Math.max(seg, 12), Math.max(4, seg - 1)), color, this.mat(x, y, z, 0, 0, 0, 1, sy, 1));
  }
}
// Figuren: Teil "jacke" (wird per Instanz eingefärbt) und Rest; near: Nahstufe (siehe makeFigureNear)
function makeFigure(pose, near) {
  const J = near ? new GBN() : new GB(), O = near ? new GBN() : new GB();
  const skin = 0xf3c9a8, pants = 0x34343e, ski = 0x2a2a33;
  if (pose === 'ski') {
    O.box(0.12, 0.05, 1.7, 0.18, 0, 0.1, ski); O.box(0.12, 0.05, 1.7, -0.18, 0, 0.1, ski);
    O.box(0.18, 0.7, 0.22, 0.17, 0.05, 0.05, pants, 0, -0.45); O.box(0.18, 0.7, 0.22, -0.17, 0.05, 0.05, pants, 0, -0.45);
    J.box(0.55, 0.7, 0.35, 0, 0.65, -0.05, 0xffffff, 0, 0.35);
    O.sphere(0.17, 0, 1.45, 0.15, skin); J.sphere(0.18, 0, 1.53, 0.13, 0xffffff, 0.7);
    // Arme von der Schulter bis zur Hand, Stock durch die Hand (Griff am oberen Ende)
    for (const x of [-1, 1]) {
      limbBox(J, [x * 0.33, 1.22, 0.02], [x * 0.36, 0.7, 0.4], 0.14, 0.14, 0xffffff);
      O.box(0.1, 0.1, 0.1, x * 0.36, 0.62, 0.42, 0x34343e);
      limbBox(O, [x * 0.4, 0.04, 0], [x * 0.4, 0.86, 0.55], 0.035, 0.035, 0x666666);
    }
    O.box(0.2, 0.15, 0.2, 0, 1.38, -0.05, 0xf2b134); // Brille
    // Stiefel mit Bindung, aufgebogene Schaufeln, Stockgriffe und Körbe, Kragen und Rucksack
    for (const x of [-0.18, 0.18]) {
      O.box(0.24, 0.26, 0.34, x, 0.05, 0.16, 0x2f3a46);
      O.box(0.16, 0.07, 0.4, x, 0.05, 0.22, 0x8d98a4);
      O.box(0.14, 0.06, 0.34, x, 0.08, 0.95, ski, 0, -0.32);
    }
    for (const x of [-0.4, 0.4]) { limbBox(O, [x, 0.8, 0.51], [x, 0.92, 0.59], 0.06, 0.06, 0x2a2a30); O.box(0.16, 0.03, 0.16, x, 0.17, 0.094, 0x2a2a30); }
    O.box(0.3, 0.14, 0.3, 0, 1.26, 0.06, 0x3b4a5a);
    O.box(0.26, 0.36, 0.16, 0, 0.86, -0.28, 0x2f4a63);
  } else if (pose === 'stand' || pose === 'walk') {
    const st = pose === 'walk' ? 0.28 : 0;
    O.box(0.18, 0.8, 0.2, 0.12, 0, 0, pants, 0, st); O.box(0.18, 0.8, 0.2, -0.12, 0, 0, pants, 0, -st);
    J.box(0.55, 0.72, 0.32, 0, 0.8, 0, 0xffffff);
    // Arme (beim Gehen gegengleich schwingend), Schultern, Kragen
    J.box(0.14, 0.62, 0.16, 0.34, 0.84, 0, 0xffffff, 0, -st * 1.2, 0.1); J.box(0.14, 0.62, 0.16, -0.34, 0.84, 0, 0xffffff, 0, st * 1.2, -0.1);
    J.box(0.66, 0.12, 0.3, 0, 1.42, 0, 0xffffff);
    O.sphere(0.17, 0, 1.72, 0, skin); J.sphere(0.18, 0, 1.8, -0.02, 0xffffff, 0.7);
    if (pose === 'stand') { O.box(0.1, 0.05, 1.7, 0.15, 0, 0, ski); O.box(0.1, 0.05, 1.7, -0.15, 0, 0, ski); }
    else { J.box(0.3, 0.4, 0.2, 0, 1, -0.25, 0xffffff); for (const x of [-0.14, 0.14]) O.box(0.05, 0.5, 0.04, x, 0.98, 0.17, 0x2a2a30); } // Rucksack mit Riemen
    // Winterstiefel, Handschuhe und Schal
    for (const x of [-0.12, 0.12]) O.box(0.22, 0.2, 0.34, x, 0, 0.05, 0x2f3a46);
    for (const x of [-0.3, 0.3]) O.box(0.11, 0.13, 0.12, x, 0.72, 0.0, 0x2f3a46);
    O.box(0.3, 0.13, 0.3, 0, 1.56, 0, 0x3b4a5a);
  } else if (pose === 'tour') {
    O.box(0.18, 0.8, 0.2, 0.12, 0.05, 0, pants); O.box(0.18, 0.8, 0.2, -0.12, 0.05, 0, pants);
    J.box(0.55, 0.72, 0.32, 0, 0.85, 0, 0xffffff, 0, 0.15);
    O.sphere(0.17, 0, 1.76, 0.08, skin); J.sphere(0.18, 0, 1.84, 0.06, 0xffffff, 0.7);
    O.box(0.1, 0.05, 1.7, 0.15, 0, 0.1, ski); O.box(0.1, 0.05, 1.7, -0.15, 0, 0.1, ski);
    O.box(0.36, 0.5, 0.25, 0, 1, -0.28, 0xd6453a);
    J.box(0.14, 0.6, 0.16, 0.36, 0.92, 0.22, 0xffffff, 0, -0.75); J.box(0.14, 0.6, 0.16, -0.36, 0.92, -0.06, 0xffffff, 0, 0.45);
    O.box(0.035, 1.3, 0.035, 0.38, 0.05, 0.35, 0x666666, 0, -0.25); O.box(0.035, 1.3, 0.035, -0.38, 0.05, -0.2, 0x666666, 0, 0.25);
    // Langlaufschuhe, Schaufeln, Stockgriffe und -körbe, Bommel an der Mütze, Reflektor am Rucksack
    for (const x of [-0.15, 0.15]) { O.box(0.2, 0.16, 0.3, x, 0.05, 0.14, 0x2f3a46); O.box(0.1, 0.05, 0.3, x, 0.08, 0.9, ski, 0, -0.28); }
    for (const x of [-0.38, 0.38]) { O.box(0.05, 0.14, 0.05, x, 1.26, x > 0 ? 0.19 : -0.04, 0x2a2a30); O.box(0.14, 0.03, 0.14, x, 0.3, x > 0 ? 0.45 : -0.3, 0x2a2a30); }
    O.box(0.26, 0.14, 0.26, 0, 1.52, 0.04, 0x3b4a5a); // Kragen
    O.sphere(0.07, 0, 1.98, 0.04, 0xd9d9d9, 1, 5);
    O.box(0.12, 0.08, 0.03, 0, 1.06, -0.41, 0xf2c230);
  } else if (pose === 'sit') {
    O.box(0.18, 0.2, 0.6, 0.12, 0.45, 0.2, pants); O.box(0.18, 0.2, 0.6, -0.12, 0.45, 0.2, pants);
    O.box(0.16, 0.5, 0.18, 0.12, 0, 0.45, pants); O.box(0.16, 0.5, 0.18, -0.12, 0, 0.45, pants);
    J.box(0.55, 0.7, 0.32, 0, 0.6, -0.1, 0xffffff);
    O.sphere(0.17, 0, 1.5, -0.08, skin); J.sphere(0.18, 0, 1.58, -0.1, 0xffffff, 0.7);
    O.box(0.1, 0.05, 1.6, 0.15, -0.05, 0.7, ski); O.box(0.1, 0.05, 1.6, -0.15, -0.05, 0.7, ski);
    // Stiefel an der Fußraste und Handschuhe am Schließbügel
    for (const x of [-0.12, 0.12]) O.box(0.2, 0.22, 0.3, x, -0.05, 0.5, 0x2f3a46);
    for (const x of [-0.26, 0.26]) O.box(0.11, 0.13, 0.12, x, 0.62, 0.02, 0x2f3a46);
    O.box(0.28, 0.16, 0.28, 0, 1.28, -0.06, 0x3b4a5a);
    for (const x of [-0.31, 0.31]) J.box(0.14, 0.58, 0.16, x, 0.7, -0.02, 0xffffff, 0, -0.15);
  } else if (pose === 'seat') {
    // sitzt ohne Ski auf einer Bank (Terrasse, Sommerrodel): Unterarme nach vorn auf dem Tisch, Krug in der Hand
    O.box(0.18, 0.2, 0.6, 0.12, 0.45, 0.2, pants); O.box(0.18, 0.2, 0.6, -0.12, 0.45, 0.2, pants);
    O.box(0.16, 0.5, 0.18, 0.12, 0, 0.45, pants); O.box(0.16, 0.5, 0.18, -0.12, 0, 0.45, pants);
    J.box(0.55, 0.7, 0.32, 0, 0.6, -0.1, 0xffffff, 0, 0.08);
    O.sphere(0.17, 0, 1.5, -0.04, skin); J.sphere(0.18, 0, 1.58, -0.06, 0xffffff, 0.7);
    for (const x of [-0.12, 0.12]) O.box(0.2, 0.2, 0.32, x, 0, 0.5, 0x2f3a46);
    for (const x of [-1, 1]) { limbBox(J, [x * 0.31, 1.2, -0.04], [x * 0.33, 0.86, 0.08], 0.14, 0.14, 0xffffff); limbBox(J, [x * 0.33, 0.86, 0.06], [x * 0.24, 0.84, 0.42], 0.13, 0.13, 0xffffff); O.box(0.11, 0.11, 0.12, x * 0.23, 0.79, 0.42, skin); }
    O.box(0.28, 0.16, 0.28, 0, 1.28, -0.04, 0x3b4a5a);
    O.box(0.1, 0.17, 0.1, 0.23, 0.86, 0.45, 0xf2c230); O.box(0.11, 0.04, 0.11, 0.23, 1.03, 0.45, 0xfaf6ea);
  } else if (pose === 'bar') {
    // steht ohne Ski an Theke oder Stehtisch: ein Arm angewinkelt mit Krug, der andere locker
    O.box(0.18, 0.8, 0.2, 0.12, 0, 0, pants); O.box(0.18, 0.8, 0.2, -0.12, 0, 0, pants, 0, 0.06);
    J.box(0.55, 0.72, 0.32, 0, 0.8, 0, 0xffffff);
    J.box(0.14, 0.62, 0.16, -0.34, 0.84, 0, 0xffffff, 0, 0.1, -0.1);
    limbBox(J, [0.33, 1.42, 0], [0.36, 1.06, 0.06], 0.14, 0.14, 0xffffff); limbBox(J, [0.36, 1.08, 0.04], [0.28, 1.22, 0.36], 0.13, 0.13, 0xffffff);
    O.box(0.11, 0.11, 0.12, 0.27, 1.2, 0.38, skin);
    O.box(0.1, 0.17, 0.1, 0.27, 1.27, 0.46, 0xf2c230); O.box(0.11, 0.04, 0.11, 0.27, 1.44, 0.46, 0xfaf6ea);
    J.box(0.66, 0.12, 0.3, 0, 1.42, 0, 0xffffff);
    O.sphere(0.17, 0, 1.72, 0, skin); J.sphere(0.18, 0, 1.8, -0.02, 0xffffff, 0.7);
    for (const x of [-0.12, 0.12]) O.box(0.22, 0.2, 0.34, x, 0, 0.05, 0x2f3a46);
    O.box(0.3, 0.13, 0.3, 0, 1.56, 0, 0x3b4a5a);
  } else if (pose === 'bike') {
    for (const z of [-0.55, 0.55]) O.add(new THREE.TorusGeometry(0.36, 0.05, 4, 10), ski, O.mat(0, 0.38, z, Math.PI / 2));
    O.box(0.06, 0.06, 1.1, 0, 0.62, 0, 0x2f9d6a); O.box(0.06, 0.5, 0.06, 0, 0.4, -0.15, 0x2f9d6a);
    O.box(0.18, 0.5, 0.2, 0, 0.75, -0.15, pants, 0, -0.4);
    J.box(0.5, 0.6, 0.3, 0, 1, -0.05, 0xffffff, 0, 0.6);
    O.sphere(0.16, 0, 1.45, 0.25, skin); J.sphere(0.19, 0, 1.52, 0.25, 0xffffff, 0.7);
    // Helmband, Trinkflasche, Pedale und Sattelstütze
    O.box(0.04, 0.16, 0.3, 0.17, 1.36, 0.24, 0x2a2a30);
    O.box(0.12, 0.2, 0.12, 0, 0.5, -0.07, 0x2f74e0);
    // Tretlager mit Kurbel und Pedalen am Sitzrohr, Sattelstütze bis zum Fahrer
    O.box(0.3, 0.04, 0.04, 0, 0.36, -0.12, 0x8d98a4);
    for (const x of [-0.17, 0.17]) O.box(0.1, 0.03, 0.14, x, 0.365, -0.12, 0x2a2a30);
    O.box(0.06, 0.15, 0.06, 0, 0.85, -0.15, 0x8d98a4);
    O.box(0.05, 0.6, 0.05, 0, 0.42, 0.5, 0x8d98a4, 0, -0.25); O.box(0.52, 0.05, 0.05, 0, 1.0, 0.42, 0x2a2a30);
    for (const x of [-0.2, 0.2]) { J.box(0.12, 0.55, 0.13, x, 0.98, 0.22, 0xffffff, 0, 1.0); O.box(0.1, 0.1, 0.1, x, 0.98, 0.42, 0x2f3a46); }
    O.box(0.16, 0.5, 0.18, -0.1, 0.5, -0.02, pants, 0, 0.5);
  } else if (pose === 'fallen') {
    J.box(0.55, 0.35, 0.75, 0, 0, 0, 0xffffff); O.sphere(0.17, 0, 0.18, 0.55, skin); J.sphere(0.18, 0, 0.2, 0.62, 0xffffff, 0.7);
    J.box(0.14, 0.16, 0.6, 0.45, 0.02, 0.3, 0xffffff, 0.6); J.box(0.14, 0.16, 0.6, -0.42, 0.02, 0.1, 0xffffff, -0.9);
    O.box(0.18, 0.2, 0.8, 0.18, 0, -0.7, pants, -0.3); O.box(0.18, 0.2, 0.8, -0.2, 0, -0.72, pants, 0.35);
    O.box(0.24, 0.26, 0.34, 0.32, 0, -1.1, 0x2f3a46, -0.3); O.box(0.24, 0.26, 0.34, -0.36, 0, -1.1, 0x2f3a46, 0.35);
    O.box(0.1, 0.05, 1.7, 0.64, 0.2, -0.72, ski, 0.7); O.box(0.1, 0.05, 1.7, -0.55, 0.1, -0.75, ski, -0.5);
  }
  if (near && pose !== 'fallen') {
    // Gesicht nach vorn (+z): Skibrille mit Band auf der Piste, sonst Augen; Nase
    const goggles = pose === 'ski' || pose === 'sit' || pose === 'stand';
    for (const [x, y, z, r] of O.heads) {
      const fy = y + 0.02, fz = z + r * 0.86;
      if (goggles) {
        O.round(new THREE.TorusGeometry(r * 1.01, 0.022, 4, 16), 0x2a2a30, O.mat(x, fy + 0.01, z, 0, Math.PI / 2));
        O.rbox(0.25, 0.09, 0.07, x, fy - 0.035, fz + 0.02, 0xf2b134, 0.02);
        O.mt(MT.GLAS).rbox(0.21, 0.065, 0.04, x, fy - 0.0225, fz + 0.045, 0x3a2f5a, 0.015); O.mt(MT.PLAIN);
      } else for (const s of [-1, 1]) O.box(0.035, 0.035, 0.03, x + s * 0.06, fy, fz, 0x2a2a30);
      O.box(0.04, 0.05, 0.05, x, fy - 0.07, z + r * 0.93, 0xe8b896);
    }
  }
  return { jacket: J.build(), other: O.build() };
}
// Figur für die Ferne (wenige Flächen): Rumpf und Mütze in Jackenfarbe, Beine, Kopf, Ski oder Rad
function makeFigureLow(pose) {
  const J = new GB(), O = new GB();
  const skin = 0xf3c9a8, pants = 0x34343e, ski = 0x2a2a33;
  if (pose === 'fallen') { J.box(0.55, 0.35, 0.75, 0, 0, 0, 0xffffff); O.box(0.3, 0.3, 0.3, 0, 0.05, 0.55, skin); O.box(0.9, 0.05, 1.7, 0, 0.2, -0.4, ski, 0.3); }
  else if (pose === 'sit') { O.box(0.42, 0.2, 0.6, 0, 0.45, 0.2, pants); O.box(0.4, 0.5, 0.18, 0, 0, 0.45, pants); J.box(0.55, 0.7, 0.32, 0, 0.6, -0.1, 0xffffff); O.box(0.3, 0.3, 0.3, 0, 1.33, -0.08, skin); J.box(0.34, 0.14, 0.34, 0, 1.58, -0.08, 0xffffff); }
  else if (pose === 'seat') { O.box(0.42, 0.2, 0.6, 0, 0.45, 0.2, pants); O.box(0.4, 0.5, 0.18, 0, 0, 0.45, pants); J.box(0.55, 0.7, 0.32, 0, 0.6, -0.1, 0xffffff); O.box(0.3, 0.3, 0.3, 0, 1.33, -0.06, skin); J.box(0.34, 0.14, 0.34, 0, 1.58, -0.06, 0xffffff); }
  else if (pose === 'bar') { O.box(0.42, 0.8, 0.2, 0, 0, 0, pants); J.box(0.55, 0.72, 0.32, 0, 0.8, 0, 0xffffff); O.box(0.3, 0.3, 0.3, 0, 1.55, 0, skin); J.box(0.34, 0.14, 0.34, 0, 1.82, 0, 0xffffff); }
  else if (pose === 'bike') { O.box(0.08, 0.7, 1.8, 0, 0.02, 0, ski); O.box(0.18, 0.5, 0.2, 0, 0.75, -0.15, pants); J.box(0.5, 0.6, 0.3, 0, 1, -0.05, 0xffffff, 0, 0.6); O.box(0.28, 0.28, 0.28, 0, 1.3, 0.25, skin); J.box(0.34, 0.14, 0.34, 0, 1.55, 0.25, 0xffffff); }
  else {
    const lean = pose === 'ski' ? 0.35 : 0, hy = pose === 'ski' ? 1.28 : 1.55, hz = pose === 'ski' ? 0.15 : 0;
    O.box(0.42, 0.8, 0.2, 0, 0, 0, pants); J.box(0.55, 0.72, 0.32, 0, pose === 'ski' ? 0.65 : 0.8, 0, 0xffffff, 0, lean);
    O.box(0.3, 0.3, 0.3, 0, hy, hz, skin); J.box(0.34, 0.14, 0.34, 0, hy + 0.27, hz, 0xffffff);
    if (pose !== 'walk') O.box(0.46, 0.05, 1.7, 0, 0, 0.1, ski);
  }
  return { jacket: J.build(), other: O.build() };
}
// Nahmodell einer Figur (nur bis FIG_LOD.near, nicht auf „Niedrig“): { jacket, other } wie makeFigure oder null
function makeFigureNear(pose) { return makeFigure(pose, true); }
// Jacke und Rest einer Figur zu einer Geometrie: aTint = 1 an den Jackenteilen (dort wirkt die Instanzfarbe, siehe matFig)
function figMerge(r) {
  const parts = [[r.jacket, 1], [r.other, 0]].filter(([g]) => g && g.attributes.position.count);
  const n = parts.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), tint = new Float32Array(n);
  let o = 0;
  for (const [g, t] of parts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); tint.fill(t, o, o + c);
    o += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  g.computeBoundingSphere();
  return g;
}
// ---------- Pistenrettung (Bug nach +z) ----------
// Akja: Rettungsschlitten, den der Pistenretter auf Ski hinter sich herzieht (im Sommer als Trage zwischen zwei Rettern)
function makeAkja() {
  const B = new GB(), red = 0xd6453a;
  // Wanne mit gefasten Kanten, aufgebogener Bug, Liegefläche, Gurte; Holme als Rohre bis zu den Zuggriffen
  B.rbox(0.8, 0.28, 2.1, 0, 0, 0, red, 0.08); B.rbox(0.62, 0.06, 1.8, 0, 0.25, 0, 0x8a2a22, 0.02);
  B.rbox(0.78, 0.22, 0.5, 0, 0.12, 1.2, red, 0.07, 0, -0.5);
  for (const x of [-0.42, 0.42]) B.tube([[x, 0.345, -0.8], [x, 0.345, 0.85], [x * 0.6, 0.66, 2.27]], 0.028, PAL.metalD, 6);
  B.tube([[-0.252, 0.66, 2.27], [0.252, 0.66, 2.27]], 0.028, PAL.metalD, 6);
  B.rbox(0.82, 0.06, 0.35, 0, 0.29, 0.1, 0xffffff, 0.02); B.rbox(0.2, 0.06, 0.8, 0, 0.29, 0.1, 0xffffff, 0.02);
  return B.build();
}
// Motorschlitten der Bergrettung: Kufen vorne, Raupe hinten, Sitzbank für Fahrer und Verletzten
function makeSnowmobile() {
  const B = new GB(), red = 0xd6453a, dk = 0x26282e;
  for (const x of [-0.5, 0.5]) {
    B.rbox(0.16, 0.06, 1.1, x, 0, 1.3, dk, 0.02); B.rbox(0.14, 0.1, 0.3, x, 0.04, 1.88, dk, 0.03, 0, -0.6);
    B.tube([[x, 0.05, 1.2], [x * 0.7, 0.42, 1.0]], 0.04, dk, 6);                   // Federbein
    B.rbox(0.18, 0.05, 0.6, x * 1.03, 0.3, -0.3, dk, 0.015);                     // Trittbrett
  }
  // Raupe mit Stollen, Haube mit Frontverkleidung, gelber Streifen, Scheibe
  B.rbox(0.62, 0.42, 1.8, 0, 0, -0.55, dk, 0.1);
  for (let k = 0; k < 6; k++) B.box(0.64, 0.05, 0.08, 0, 0.42, -1.35 + k * 0.32, 0x4a4d55);
  B.rbox(1.0, 0.45, 1.5, 0, 0.3, 0.35, red, 0.1); B.rbox(0.9, 0.32, 0.8, 0, 0.55, 0.95, red, 0.09, 0, 0.35);
  B.rbox(1.02, 0.08, 1.52, 0, 0.55, 0.35, 0xf2c230, 0.03);
  B.mt(MT.GLAS).rbox(0.78, 0.38, 0.05, 0, 0.88, 0.55, 0x3a4e63, 0.02, 0, -0.45).mt(MT.PLAIN);
  // Sitzbank, Lenker mit Griffen, Lenksäule, Scheinwerfer, Blaulicht, Gepäckbügel hinten
  B.mt(MT.POLSTER).rbox(0.5, 0.2, 1.35, 0, 0.75, -0.5, dk, 0.07).mt(MT.PLAIN);
  B.tube([[-0.45, 1.03, 0.45], [-0.2, 0.98, 0.5], [0.2, 0.98, 0.5], [0.45, 1.03, 0.45]], 0.03, PAL.metalD, 6);
  for (const x of [-0.45, 0.45]) B.round(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8), 0x2a2a30, B.mat(x, 1.03, 0.45, 0, 0, Math.PI / 2));
  B.tube([[0, 0.7, 0.46], [0, 1.0, 0.5]], 0.04, PAL.metalD, 6);
  B.rbox(0.18, 0.12, 0.08, 0, 0.62, 1.38, 0xfff3c4, 0.03);
  B.lathe([[0.08, 0], [0.08, 0.06], [0.06, 0.12], [0, 0.14]], 10, 0x2f74e0, B.mat(0, 1.06, 0.5));
  B.tube([[-0.24, 0.9, -1.0], [-0.26, 1.1, -1.12], [0.26, 1.1, -1.12], [0.24, 0.9, -1.0]], 0.025, PAL.metalD, 4);
  return B.build();
}
// Geländewagen der Bergrettung (Sommer)
function makeRescueCar() {
  const B = new GB(), red = 0xd6453a, dk = 0x26282e;
  // Räder mit Felgen, Radkästen als Bögen über den Rädern
  for (const x of [-0.95, 0.95]) for (const z of [-1.25, 1.25]) {
    B.round(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14), dk, B.mat(x, 0.42, z, 0, 0, Math.PI / 2));
    hcyl(B, 0.2, 0.34, x, 0.42, z, 0x9aa4ae, 'x', 6);
    B.add(new THREE.TorusGeometry(0.5, 0.07, 3, 8, Math.PI), 0x2a2a30, B.mat(x * 0.975, 0.42, z, Math.PI / 2));
  }
  // Wanne mit Streifen, Aufbau mit Fensterband und Frontscheibe, Stoßfänger, Scheinwerfer
  B.rbox(1.8, 0.85, 3.8, 0, 0.35, 0, red, 0.12); B.rbox(1.82, 0.22, 3.82, 0, 0.75, 0, 0xffffff, 0.06);
  B.rbox(1.7, 0.85, 2.2, 0, 1.2, -0.45, red, 0.12);
  B.mt(MT.GLAS).rbox(1.72, 0.42, 1.9, 0, 1.48, -0.45, 0x35485a, 0.05); B.box(1.5, 0.42, 0.06, 0, 1.48, 0.66, 0x35485a); B.mt(MT.PLAIN);
  B.rbox(1.86, 0.2, 0.2, 0, 0.4, 1.86, 0x2a2a30, 0.05); B.rbox(1.86, 0.2, 0.2, 0, 0.4, -1.86, 0x2a2a30, 0.05);
  for (const x of [-0.6, 0.6]) B.box(0.3, 0.16, 0.06, x, 0.72, 1.91, 0xfff3c4);
  // Blaulichtbalken mit zwei Kuppeln, Reserverad hinten
  B.rbox(1.2, 0.1, 0.3, 0, 2.05, 0.2, 0x2a2a30, 0.03);
  for (const x of [-0.42, 0.42]) B.lathe([[0.12, 0], [0.12, 0.08], [0.08, 0.14], [0, 0.16]], 8, 0x2f74e0, B.mat(x, 2.14, 0.2));
  B.round(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12), dk, B.mat(0, 1.0, -2.0, 0, Math.PI / 2));
  return B.build();
}
// Rettungshubschrauber (Rotor einzeln, makeRotor, damit er sich drehen kann)
function makeHeli() {
  const B = new GB(), red = 0xd6453a, dk = 0x26282e;
  // Rumpf als Drehkörper entlang z (Achse in 1,3 m Höhe, flacher als breit): Glaskanzel, roter Rumpf mit weißem Band
  // (Profile von hinten nach vorn, damit die Flächen nach außen zeigen)
  const hull = (prof, color) => B.lathe(prof, 14, color, B.mat(0, 1.3, 0, 0, Math.PI / 2, 0, 1, 1, 0.875));
  B.mt(MT.GLAS); hull([[0, 2.15], [0.45, 2.02], [0.68, 1.75], [0.78, 1.35], [0.8, 0.9]].reverse(), 0x35485a); B.mt(MT.PLAIN);
  hull([[0.8, 0.9], [0.8, 0.1]].reverse(), red);
  hull([[0.8, 0.1], [0.79, -0.2]].reverse(), 0xffffff);
  hull([[0.79, -0.2], [0.7, -1.0], [0.42, -1.5], [0.001, -1.62]].reverse(), red);
  // Leitwerksträger, Seitenleitwerk, Höhenleitwerk, Heckrotor
  B.lathe([[0.001, -5.7], [0.15, -5.6], [0.3, -1.3]], 10, red, B.mat(0, 1.74, 0, 0, Math.PI / 2));
  B.rbox(0.1, 1.3, 0.8, 0, 1.6, -5.5, red, 0.04, 0, 0.3);
  B.rbox(1.6, 0.06, 0.4, 0, 1.7, -4.9, red, 0.02);
  B.round(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 12), dk, B.mat(0.12, 2.1, -5.5, 0, 0, Math.PI / 2));
  hcyl(B, 0.08, 0.2, 0.06, 2.1, -5.5, PAL.metalD, 'x', 6);
  // Triebwerksverkleidung, Rotormast
  B.rbox(1.2, 0.6, 1.6, 0, 1.9, -0.4, red, 0.15); B.cyl(0.12, 0.12, 0.45, 8, 0, 2.5, -0.2, dk);
  // Kufen mit aufgebogener Spitze, Streben bis in den Rumpf
  for (const x of [-0.85, 0.85]) {
    B.tube([[x, 0.05, -1.5], [x, 0.05, 1.55], [x, 0.14, 1.85], [x, 0.3, 1.98]], 0.05, dk, 6);
    for (const z of [1.0, -0.7]) B.tube([[x, 0.05, z], [x * 0.42, 0.78, z]], 0.04, dk, 6);
  }
  return B.build();
}
function makeRotor() {
  const B = new GB();
  B.box(10, 0.06, 0.32, 0, 0, 0, 0x2b2d33); B.box(0.32, 0.06, 10, 0, 0, 0, 0x2b2d33);
  return B.build();
}
// Gleitschirm: Kappe (weiß, Instanzfarbe = Farbe des Schirms) als gebogene Zellenreihe, Leinen zum Piloten.
// Ursprung = Sitz des Piloten, Flugrichtung +z
function makeGlider() {
  const C = new GB(), L = new GB(), n = 9, R = 6.5;
  for (let k = 0; k < n; k++) {
    const a = (k - (n - 1) / 2) / n * 2.0, x = Math.sin(a) * R, y = 7.6 - (1 - Math.cos(a)) * R;
    C.box(1.5, 0.35, 2.6, x, y, 0, k % 2 ? 0xffffff : 0xe6e6e6, 0, 0.12, -a);
    C.box(1.5, 0.2, 0.6, x, y + 0.12, 1.3, 0xffffff, 0, 0.5, -a);
  }
  for (const a of [-0.95, -0.45, 0.45, 0.95]) {
    const x = Math.sin(a) * R, y = 7.6 - (1 - Math.cos(a)) * R, len = Math.hypot(x, y - 1.3);
    L.box(0.03, len, 0.03, x / 2, 1.3 + (y - 1.3) / 2 - len / 2, 0, 0x8a8a8a, 0, 0, -Math.atan2(x, y - 1.3));
  }
  L.box(0.5, 0.3, 0.6, 0, 0.75, -0.1, 0x2c2c34); // Gurtzeug
  return { canopy: C.build(), lines: L.build() };
}
// Laufkatze der Zip-Line mit Gurt: Ursprung = Seil, der Fahrgast hängt darunter
function makeTrolley() {
  const B = new GB();
  B.box(0.3, 0.35, 0.7, 0, -0.3, 0, 0xd6453a);
  B.cyl(0.14, 0.14, 0.12, 8, 0, -0.05, 0.2, PAL.metalD, 0, Math.PI / 2);
  B.cyl(0.14, 0.14, 0.12, 8, 0, -0.05, -0.2, PAL.metalD, 0, Math.PI / 2);
  B.box(0.04, 1.3, 0.04, 0, -1.6, 0, 0x2c2c34);
  return B.build();
}
// Wagen der Sommerrodelbahn (fährt nach +z): gelbe Wanne auf zwei Drehgestellen, Polstersitz mit Lehne, zwei Bremshebel
function makeCoaster() {
  const B = new GB(), sh = 0xf2b632, dk = 0x2b2f36;
  B.mt(MT.LACK).rbox(0.66, 0.2, 1.55, 0, 0.16, 0, sh, 0.06);
  B.rbox(0.6, 0.24, 0.34, 0, 0.3, 0.6, sh, 0.06, 0, 0.5);       // Bugnase
  B.rbox(0.62, 0.5, 0.12, 0, 0.3, -0.66, sh, 0.05, 0, -0.22);  // Lehne
  for (const x of [-0.31, 0.31]) B.rbox(0.07, 0.2, 1.3, x, 0.3, -0.05, sh, 0.03);
  B.mt(MT.POLSTER).box(0.46, 0.08, 0.7, 0, 0.34, -0.22, 0x8a2a24); B.box(0.46, 0.36, 0.07, 0, 0.4, -0.57, 0x8a2a24, 0, -0.22);
  B.mt(MT.PLAIN);
  B.box(0.5, 0.1, 0.1, 0, 0.2, 0.8, dk); B.box(0.5, 0.1, 0.08, 0, 0.2, -0.78, dk);   // Puffer vorn und hinten
  for (const z of [-0.48, 0.5]) { B.box(0.74, 0.12, 0.3, 0, 0.05, z, dk); for (const x of [-0.3, 0.3]) hcyl(B, 0.09, 0.08, x, 0.05, z, 0x6f7780, 'x', 8); }
  for (const x of [-0.38, 0.38]) { limbBox(B, [x, 0.3, 0.05], [x, 0.74, 0.3], 0.05, 0.05, dk); B.sphere(0.065, x, 0.76, 0.31, 0xc8443a, 1, 6); }
  B.box(0.24, 0.14, 0.02, 0, 0.44, 0.775, 0xf4f4f4);
  return B.build();
}
// Stationen der Sommerrodelbahn. Ursprung am Wegende auf Wegniveau, +x = Fahrtrichtung bergab, das Aufzugsgleis liegt
// RODEL.side neben der Bahn bei +z; die Schienen bis zum Ursprung zeichnet die Szene, hier nur die Wendeschleife.
// Talstation (top = false, „Start und Ziel“): offene Halle über beiden Gleisen, Bahnsteig, Kassenhäuschen, Wartegang
// mit Geländer, Schlittenlager, Fahnen. Bergstation: Wendeschleife mit Antrieb unter einem Schutzdach, Wärterhäuschen.
function makeRodelStation(top) {
  const B = new GB(), R = new GB(), W = new GB(), lights = [];
  const sd = RODEL.side, ry = RODEL.rail, steel = 0xb8c0c8, post = 0x6b4229, red = 0xc8443a, dk = 0x2b2f36, s = top ? -1 : 1;
  // Wendeschleife: zwei Schienen im Halbkreis hinter dem Wegende (Tal: +x, Berg: −x), auf Böcken
  const loop = (rr) => { const pts = []; for (let i = 0; i <= 10; i++) { const t = -Math.PI / 2 + i / 10 * Math.PI; pts.push([s * (0.2 + rr * Math.cos(t)), ry - 0.05, sd / 2 + rr * Math.sin(t)]); } return pts; };
  B.mt(MT.METAL); B.tube(loop(sd / 2 - 0.28), 0.05, steel, 5); B.tube(loop(sd / 2 + 0.28), 0.05, steel, 5);
  B.mt(MT.PLAIN);
  for (const t of [-1.2, -0.4, 0.4, 1.2]) { const x = s * (0.2 + sd / 2 * Math.cos(t)), z = sd / 2 + sd / 2 * Math.sin(t); B.box(0.12, ry - 0.3, 0.12, x, 0.2, z, 0x8a939e); B.box(0.8, 0.07, 0.14, x, ry - 0.16, z, 0x8a939e, -s * t + Math.PI / 2); }
  if (!top) {
    const x0 = -13, x1 = 3.4, z0 = -2.3, z1 = sd + 4.3, zc = (z0 + z1) / 2, yP = 0.25, hx0 = -4.6, hx1 = 3.2, hE = 3.5;
    // Bahnsteig (Holzdielen auf Steinsockel) mit Stufe, Prellbock-Kante um die Schleife
    B.mt(MT.STONE).box(x1 - x0, 2, z1 - z0, (x0 + x1) / 2, -2, zc, PAL.stone);
    B.mt(MT.DECK).box(x1 - x0 + 0.2, yP, z1 - z0 + 0.2, (x0 + x1) / 2, 0, zc, PAL.woodL);
    B.mt(MT.STONE).box(2.4, 0.14, 0.7, x0 - 0.35, 0, sd + 3.1, PAL.stoneD, Math.PI / 2);
    // Halle: sechs Pfosten mit Kopfbändern, Pfetten, Satteldach quer über beide Gleise
    B.mt(MT.BOARD);
    for (const x of [hx0, (hx0 + hx1) / 2, hx1]) for (const z of [z0 + 0.3, z1 - 0.3]) {
      B.box(0.26, hE - yP, 0.26, x, yP, z, post);
      limbBox(B, [x, hE - 1.0, z], [x, hE - 0.1, z + (z < zc ? 0.9 : -0.9)], 0.14, 0.16, post);
    }
    for (const z of [z0 + 0.3, z1 - 0.3]) B.box(hx1 - hx0 + 0.6, 0.24, 0.22, (hx0 + hx1) / 2, hE - 0.24, z, post);
    for (const x of [hx0, (hx0 + hx1) / 2, hx1]) B.box(0.2, 0.22, z1 - z0 - 0.4, x, hE - 0.24, zc, post);
    snowRoof(B, R, (hx0 + hx1) / 2, hE, zc, hx1 - hx0 + 0.6, z1 - z0, 1.7, 0.7, false, PAL.wood);
    // Zierbrett an der Traufe (Zackenkante) und Namensschild über der Einfahrt
    B.mt(MT.ZIER).box(0.08, 0.45, z1 - z0 + 0.6, hx0 - 0.42, hE - 0.42, zc, PAL.woodL);
    B.mt(MT.PLAIN).box(0.12, 0.8, 4.6, hx0 - 0.5, hE + 0.25, zc, red); B.box(0.05, 0.14, 4.0, hx0 - 0.58, hE + 0.86, zc, 0xf2c230); B.box(0.05, 0.3, 3.6, hx0 - 0.58, hE + 0.45, zc, 0xf4f1ea);
    // Kassenhäuschen am Ende des Wartegangs: Bretterwände, Schalterfenster zur Schlange, kleines Pultdach
    const kx = 1.7, kz = sd + 2.75, kw = 2.6, kd = 2.5, kh = 2.45;
    B.mt(MT.BOARD).box(kw, kh, kd, kx, yP, kz, PAL.wood);
    winF(B, W, lights, kx - kw / 2, yP + 1.05, kz, 1.3, 0.95, 3, { frame: 0xf1ede4, cross: false, glow: 4 });
    B.mt(MT.DECK).box(0.45, 0.07, 1.6, kx - kw / 2 - 0.2, yP + 0.98, kz, PAL.woodL);
    B.mt(MT.PLAIN).box(0.06, 0.5, 1.5, kx - kw / 2 - 0.05, yP + 2.1, kz, red); B.box(0.03, 0.1, 1.2, kx - kw / 2 - 0.09, yP + 2.3, kz, 0xf2c230);
    doorF(B, W, kx, yP, kz - kd / 2, 0.8, 1.95, 1, 0x5a3620);
    // Wartegang: Geländer beidseits, Drehkreuz am Einstieg
    B.mt(MT.PLAIN);
    for (const z of [sd + 1.55, sd + 3.75]) {
      for (let x = x0 + 0.3; x <= -0.4; x += 2.1) B.cyl(0.05, 0.05, 1.05, 5, x, yP, z, 0x2f6a4a);
      for (const y of [0.55, 1.05]) hcyl(B, 0.04, -0.4 - (x0 + 0.3) + 0.2, (x0 + 0.3 - 0.4) / 2, yP + y, z, 0x2f6a4a, 'x', 5);
    }
    B.cyl(0.07, 0.07, 1.0, 6, -0.6, yP, sd + 1.55, dk); for (const a of [0, 2.1, 4.2]) limbBox(B, [-0.6, yP + 0.95, sd + 1.55], [-0.6 + Math.cos(a) * 0.5, yP + 0.8, sd + 1.55 + Math.sin(a) * 0.5], 0.05, 0.05, steel);
    // Einstiegskante zwischen den Gleisen, gelbe Sicherheitslinie
    B.box(x1 - x0 - 4.5, 0.02, 0.12, (x0 + x1) / 2 - 2, yP, sd + 1.0, 0xf2c230); B.box(x1 - x0 - 4.5, 0.02, 0.12, (x0 + x1) / 2 - 2, yP, -0.95, 0xf2c230);
    // Schlittenlager: drei gestapelte Wagen auf einem Gestell an der Talseite, Werkzeugkiste
    { const C = makeCoaster(); for (let i = 0; i < 3; i++) B.merge(C, B.mat(x0 + 1.4 + i * 0.25, yP + 0.12 + i * 0.36, z0 + 0.75, Math.PI / 2 + 0.05 * i)); }
    B.mt(MT.BOARD).box(1.1, 0.6, 0.6, x0 + 3.6, yP, z0 + 0.6, 0x4a6a8a); B.mt(MT.PLAIN).box(1.16, 0.06, 0.66, x0 + 3.6, yP + 0.6, z0 + 0.6, dk);
    // Bank, Blumenkübel, Abfalleimer, Laterne, Fahnenmasten mit Wimpeln
    bank(B, x0 + 1.4, sd + 3.6, Math.PI, yP);
    for (const [x, z] of [[x0 + 0.5, z1 - 0.5], [x1 - 0.5, z0 + 0.5]]) { B.mt(MT.BOARD).cyl(0.32, 0.26, 0.42, 8, x, yP, z, 0x7a5a3e); B.mt(MT.PLAIN).sphere(0.3, x, yP + 0.5, z, 0x2f8a4a, 0.7, 6); for (const [dx, dz, c] of [[0.14, 0.05, 0xd6453a], [-0.1, 0.12, 0xe85a8a], [-0.05, -0.14, 0xf2c230]]) B.sphere(0.1, x + dx, yP + 0.66, z + dz, c, 1, 5); }
    B.cyl(0.2, 0.16, 0.6, 8, -2.6, yP, sd + 4.0, 0x2f6a4a);
    laterne(B, x0 + 0.6, sd + 1.2, 2.9, yP); lights.push([x0 + 0.6, yP + 3.1, sd + 1.2, 7]);
    lights.push([(hx0 + hx1) / 2, hE - 0.5, zc, 8]);
    W.mt(MT.PLAIN).box(1.6, 0.1, 0.3, (hx0 + hx1) / 2, hE - 0.42, zc, 0xfff2d0);
    for (const [i, z] of [[0, z0 - 0.9], [1, z1 + 0.9]]) {
      B.cyl(0.05, 0.07, 6.2, 6, x0 + 0.4, 0, z, 0xdfe3e8); B.sphere(0.09, x0 + 0.4, 6.25, z, 0xc8a24a, 1, 6);
      B.add(new THREE.BoxGeometry(1.5, 0.9, 0.03), i ? red : 0xf4f1ea, B.mat(x0 + 1.2, 5.6, z)); B.add(new THREE.BoxGeometry(1.5, 0.3, 0.035), i ? 0xf4f1ea : red, B.mat(x0 + 1.2, 5.6, z));
    }
  } else {
    const x0 = -5.2, x1 = 2.4, z0 = -4.4, z1 = sd + 2.2, zc = (z0 + z1) / 2, yP = 0.2, hE = 3.0;
    B.mt(MT.STONE).box(x1 - x0, 2, z1 - z0, (x0 + x1) / 2, -2, zc, PAL.stone);
    B.mt(MT.CONCRETE).box(x1 - x0 + 0.2, yP, z1 - z0 + 0.2, (x0 + x1) / 2, 0, zc, 0xa9a9a4);
    // Schutzdach über Schleife und Antrieb: vier Stahlstützen, Pultdach aus Blech
    B.mt(MT.PLAIN);
    for (const x of [x0 + 0.4, 0.9]) for (const z of [-1.5, z1 - 0.4]) B.box(0.18, hE - yP + (z < 0 ? 0.5 : 0), 0.18, x, yP, z, 0x4f5864);
    B.mt(MT.METAL).box(0.9 - x0 + 0.9, 0.12, z1 + 1.9, (x0 + 0.4 + 0.9) / 2, hE + 0.22, (z1 - 1.9) / 2, 0x7a8590, 0, -0.105);
    R.mt(MT.SNOW).box(0.9 - x0 + 0.9, 0.16, z1 + 1.9, (x0 + 0.4 + 0.9) / 2, hE + 0.36, (z1 - 1.9) / 2, PAL.snow, 0, -0.105);
    // Antrieb: grüner Maschinenkasten, liegende Umlenkscheibe mit gelber Nabe, Seilführung zum Aufzugsgleis
    B.mt(MT.LACK).rbox(1.5, 1.0, 1.1, x0 + 1.5, yP, sd / 2, 0x2f6a4a, 0.06);
    B.mt(MT.PLAIN).cyl(1.15, 1.15, 0.14, 16, x0 + 1.5, yP + 1.05, sd / 2, dk); B.cyl(1.0, 1.0, 0.16, 16, x0 + 1.5, yP + 1.05, sd / 2, 0x8a939e); B.cyl(0.32, 0.32, 0.26, 10, x0 + 1.5, yP + 1.05, sd / 2, 0xf2c230);
    limbBox(B, [x0 + 1.5, yP + 1.1, sd / 2 + 1.05], [1.5, ry - 0.2, sd], 0.05, 0.05, dk);
    for (const a of [0.4, 2.0, 3.6, 5.2]) limbBox(B, [x0 + 1.5, yP + 1.22, sd / 2], [x0 + 1.5 + Math.cos(a) * 0.95, yP + 1.22, sd / 2 + Math.sin(a) * 0.95], 0.1, 0.03, 0x4f5864);
    // Wärterhäuschen mit Fenster zur Bahn, Tür, Satteldach, Kamin
    const cx = -1.2, cz = -3.1, cw = 2.6, cd = 2.2, ch = 2.3;
    B.mt(MT.STONE).box(cw + 0.1, 0.3, cd + 0.1, cx, yP, cz, PAL.stoneD);
    B.mt(MT.BOARD).box(cw, ch, cd, cx, yP + 0.3, cz, PAL.wood);
    snowRoof(B, R, cx, yP + 0.3 + ch, cz, cw, cd, 0.9, 0.4, false, PAL.woodD);
    winF(B, W, lights, cx, yP + 1.35, cz + cd / 2, 1.3, 0.9, 0, { shutter: 0x2f5d3a, glow: 4 });
    doorF(B, W, cx + cw / 2, yP + 0.3, cz, 0.8, 1.9, 2, 0x5a3620);
    // Ausstiegsgeländer, Hinweistafel, Signalleuchte
    B.mt(MT.PLAIN);
    for (let x = x0 + 0.3; x <= x1 - 0.2; x += 1.8) B.cyl(0.05, 0.05, 1.05, 5, x, yP, z1 - 0.15, 0x2f6a4a);
    for (const y of [0.55, 1.05]) hcyl(B, 0.04, x1 - x0 - 0.5, (x0 + x1) / 2, yP + y, z1 - 0.15, 0x2f6a4a, 'x', 5);
    tafel(B, x1 - 0.5, yP, -2.2, 1.4, 1.1, Math.PI / 2);
    B.cyl(0.05, 0.05, 2.6, 5, 1.9, yP, sd + 1.3, dk); B.box(0.26, 0.6, 0.2, 1.9, yP + 2.6, sd + 1.3, dk); B.sphere(0.09, 1.9 - 0.11, yP + 3.05, sd + 1.3, 0x3ac06a, 1, 6); B.sphere(0.09, 1.9 - 0.11, yP + 2.78, sd + 1.3, 0x7a2a24, 1, 6);
    lights.push([cx + cw / 2 + 0.4, yP + 2.3, cz, 5]);
  }
  B.mt(MT.PLAIN); R.mt(MT.PLAIN); W.mt(MT.PLAIN);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
// Kuh zum Weiden an der Alm (S3.drawCows), Kopf gesenkt; kind 0 Fleckvieh (rotbraun-weiß), 1 Braunvieh. Vorne = +z
function makeCow(kind = 0) {
  const B = new GB(), body = kind ? 0x7b6553 : 0x9a4f2c, light = kind ? 0xb9a894 : 0xf2ede4, dark = 0x2e2622;
  B.rbox(0.82, 0.78, 1.75, 0, 0.72, -0.05, body, 0.16);
  if (!kind) { B.rbox(0.86, 0.42, 0.7, 0, 0.98, 0.25, light, 0.12); B.rbox(0.86, 0.3, 0.6, 0, 0.7, -0.55, light, 0.1); }
  B.rbox(0.74, 0.12, 1.4, 0, 0.68, -0.05, light, 0.05);
  for (const x of [-0.27, 0.27]) for (const z of [0.6, -0.62]) { B.box(0.17, 0.62, 0.2, x, 0.12, z, body); B.box(0.15, 0.16, 0.17, x, 0, z, dark); B.box(0.16, 0.12, 0.18, x, 0.14, z, light); }
  // Hals und gesenkter Kopf, Ohren, Hörner, Maul, Glocke
  B.rbox(0.5, 0.48, 0.55, 0, 0.82, 0.92, body, 0.12, 0, 0.55);
  B.rbox(0.36, 0.38, 0.58, 0, 0.42, 1.18, kind ? body : light, 0.1, 0, 0.9);
  B.rbox(0.3, 0.2, 0.24, 0, 0.2, 1.42, kind ? 0x3a302a : 0xd8a7a0, 0.06, 0, 0.9);
  for (const sg of [-1, 1]) { B.box(0.22, 0.08, 0.13, sg * 0.26, 0.66, 1.07, body, 0, 0, sg * 0.4); B.box(0.05, 0.05, 0.16, sg * 0.13, 0.76, 1.08, 0xe8dcc4, 0, -0.4, 0); }
  B.cone(0.09, 0.16, 6, 0, 0.44, 0.98, 0xc9a23a); B.box(0.34, 0.05, 0.05, 0, 0.62, 0.98, 0x5a3a22);
  // Euter und Schwanz
  B.sphere(0.17, 0, 0.66, -0.45, 0xe7b9b0, 0.7, 6);
  B.box(0.06, 0.62, 0.06, 0, 0.88, -0.93, body, 0, 0.12); B.box(0.1, 0.16, 0.1, 0, 0.74, -0.99, dark);
  return B.build();
}
// Nahmodell der Kuh (S3.drawCows, beim Heranzoomen): runder Rumpf mit Hüfthöckern und Hängebauch, Beine mit Knie,
// Sprunggelenk und gespaltenen Klauen, Euter mit Zitzen, Schwanz mit Quaste, Kopf mit Backen, Augen, Ohren, Hörnern,
// Flotzmaul und Nüstern, Halsband mit Glocke. Fell und Flecken als Farbe je Eckpunkt (kein Z-Fighting, keine Textur).
// kind 0 Fleckvieh (rotbraun, weißer Kopf, Bauch und Beine, Brille um die Augen), 1 Braunvieh (graubraun, heller
// Aalstrich und Maulring, dunkle Nase); up 0 grast (Kopf unten), 1 schaut auf. Maße und Lage wie makeCow.
function makeCowNear(kind = 0, up = 0) {
  const B = new GB(), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1);
  const red = 0x9a4f2c, white = 0xf2ede4, brown = 0x7b6553, dark = 0x2e2622;
  const base = kind ? brown : red;
  let F = new THREE.Matrix4(); // aktueller Rahmen (Rumpf: Kuh-Koordinaten; Kopf: Kopf-Koordinaten)
  // feine Fellstruktur: leichtes Mottling, damit große Flächen aus der Nähe nicht wie Plastik wirken
  const fur = (h, x, y, z) => { _col.set(h); const f = 1 + 0.045 * Math.sin(x * 23 + y * 17) * Math.sin(z * 19 - x * 7) + 0.03 * Math.sin(x * 61 - z * 47 + y * 29); return [_col.r * f, _col.g * f, _col.b * f]; };
  // Teil übernehmen: m legt es in den Rahmen, die Farbe (Zahl oder Funktion der Rahmen-Koordinaten) gilt dort
  const part = (geo, m, col, furry = true) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    const q = g.attributes.position.array, c = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) {
      const h = typeof col === 'number' ? col : col(q[i], q[i + 1], q[i + 2]);
      const [r, gg, b] = furry ? fur(h, q[i], q[i + 1], q[i + 2]) : (_col.set(h), [_col.r, _col.g, _col.b]);
      c[i] = r; c[i + 1] = gg; c[i + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    B.merge(g, F);
  };
  // Normalen an Naht und Polen der Kugel mitteln (gleiche Lage → gleiche Normale), sonst zeigt sich eine Kante
  const seamN = (g) => {
    const p = g.attributes.position, n = g.attributes.normal, map = new Map();
    for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
    for (const ids of map.values()) if (ids.length > 1) {
      let x = 0, y = 0, z = 0; for (const i of ids) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); }
      const L = Math.hypot(x, y, z) || 1; for (const i of ids) n.setXYZ(i, x / L, y / L, z / L);
    }
  };
  // verformte Kugel: form(X, Y, Z) → [x, y, z] (Y ist die Längsachse der Kugel), weich schattiert
  const blob = (seg, form, m, col, furry) => {
    const g = new THREE.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.6))), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = form(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); }
    if (m) g.applyMatrix4(m);
    g.computeVertexNormals(); seamN(g);
    part(g, null, col, furry);
  };
  // Ellipsoid von a nach b (Halbachsen: Länge = halber Abstand + over, rw quer in x, rd quer dazu), taper > 0: dicker bei a
  const ell = (a, b, rw, rd, col, o = {}) => {
    const A = V(...a), Bv = V(...b), d = Bv.clone().sub(A), hl = d.length() / 2 + (o.over || 0), t = o.taper || 0, seg = o.seg || 12;
    const m = new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE);
    blob(seg, (X, Y, Z) => { const k = 1 - t * Y; return [X * rw * k, Y * hl, Z * rd * k]; }, m, col, o.furry);
  };
  const ball = (r, x, y, z, col, seg = 10, furry = false, sx = 1, sy = 1, sz = 1) => part(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 4)), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(sx, sy, sz)), col, furry);
  // kegeliges Rohr von a nach b (Radien r0, r1) mit Kugel am Anfang
  const limb = (pts, rs, col, seg = 9) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const A = V(...pts[i]), Bv = V(...pts[i + 1]), d = Bv.clone().sub(A), len = d.length();
      const m = new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE);
      part(new THREE.CylinderGeometry(rs[i + 1], rs[i], len, seg, 2, true), m, col);
      if (i > 0) ball(rs[i] * 1.02, ...pts[i], col, seg, true);
    }
  };
  // Flecken: Fleckvieh rotbraun mit weißem Bauch und weißen Platten (links und rechts verschieden), Braunvieh einfarbig
  // mit hellem Aalstrich auf dem Rücken und hellerem Bauch
  const wob = (x, y, z) => 0.05 * Math.sin(x * 11 + z * 7) + 0.04 * Math.sin(y * 13 - z * 9 + 1.7);
  const spots = [[0.4, 1.0, 0.36, 0.19], [-0.4, 1.12, 0.12, 0.15], [0.38, 1.18, -0.55, 0.13], [-0.36, 0.92, -0.38, 0.17], [0, 1.47, 0.2, 0.12]];
  const coat = (x, y, z) => {
    if (kind) {
      if (y > 1.42 && Math.abs(x) < 0.06 + wob(x, y, z) * 0.4) return 0xa48f7a;
      return y < 0.82 + wob(x, y, z) ? 0x958271 : brown;
    }
    if (y < 0.84 + wob(x, y, z) * 1.4) return white;
    for (const [sx, sy, sz, r] of spots) if (Math.hypot(x - sx, (y - sy) * 1.2, z - sz) < r + wob(x, y, z)) return white;
    return red;
  };
  const legCol = (y0) => kind ? (x, y) => (y < 0.16 ? 0x6c584a : brown) : (x, y, z) => (y < y0 + wob(x, y, z) ? white : red);

  // Rumpf: Kugel zum Fass verformt (stumpfe Enden, fast kastiger Querschnitt), gerader Rücken mit leichtem Widerrist,
  // Hängebauch in der Mitte, Hüfthöcker hinten oben. Längsachse der Kugel → z, Naht unten (x = Z, y = X, z = Y).
  blob(36, (X, Y, Z) => {
    const a = Y, rho = Math.sqrt(Math.max(0, 1 - a * a));
    let dx = rho > 1e-6 ? Z / rho : 0, dy = rho > 1e-6 ? X / rho : 0;
    dx = Math.sign(dx) * Math.abs(dx) ** 0.8; dy = Math.sign(dy) * Math.abs(dy) ** 0.85;
    const R = Math.max(0, 1 - a ** 4) ** 0.25, z = -0.05 + a * 0.9;
    // von oben: hinten breites Becken, vorne schmalere Schultern (sonst wirkt der Rumpf wie eine Wurst)
    const W = 0.35 + 0.05 * (1 - a * a) - 0.05 * Math.max(0, a) + 0.03 * Math.exp(-(((a + 0.6) / 0.3) ** 2));
    const hook = 0.06 * Math.exp(-(((a + 0.62) / 0.16) ** 2) - (((dy - 0.75) / 0.3) ** 2)) * Math.abs(dx);
    // Rücken bleibt bis an die Enden fast gerade, der Bauch rundet sich früher ab
    const y = 1.1 + (dy > 0 ? dy * (0.37 + 0.035 * Math.max(0, a - 0.35) + 0.02 * Math.max(0, -a - 0.7)) * (0.6 + 0.4 * R) : dy * (0.38 + 0.08 * (1 - a * a)) * (0.35 + 0.65 * R));
    return [dx * (W * R + hook), y, z];
  }, null, coat, true);
  // Schultern und Keulen (Oberschenkel) als Muskelpakete, damit die Beine nicht wie Stäbe unter dem Fass hängen
  for (const sx of [-1, 1]) {
    ell([sx * 0.24, 1.08, 0.56], [sx * 0.245, 0.7, 0.59], 0.095, 0.13, coat, { over: 0.04, taper: 0.3, furry: true });
    ell([sx * 0.25, 1.22, -0.66], [sx * 0.26, 0.72, -0.62], 0.13, 0.21, coat, { over: 0.06, taper: 0.2, furry: true });
  }
  // Beine: vorne Unterarm–Vorderfußwurzel–Fessel, hinten Unterschenkel–Sprunggelenk (nach hinten)–Fessel
  const hoof = (x, z) => {
    for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.026, 0.04, 0.085, 8), new THREE.Matrix4().compose(V(x + s * 0.022, 0.042, z + 0.012), new THREE.Quaternion(), V(1, 1, 1.35)), dark, false);
    for (const s of [-1, 1]) ball(0.016, x + s * 0.03, 0.12, z - 0.05, dark, 6);
  };
  for (const sx of [-1, 1]) {
    const x = sx * 0.245;
    limb([[x, 0.78, 0.58], [x, 0.4, 0.6], [x, 0.14, 0.61], [x, 0.07, 0.655]], [0.085, 0.06, 0.047, 0.045], legCol(0.42));
    hoof(x, 0.675);
    const xr = sx * 0.255;
    limb([[xr, 0.8, -0.6], [xr, 0.5, -0.78], [xr, 0.14, -0.72], [xr, 0.07, -0.68]], [0.1, 0.06, 0.047, 0.045], legCol(0.5));
    ball(0.055, xr, 0.5, -0.79, legCol(0.5), 9, true); // Fersenhöcker
    hoof(xr, -0.66);
  }
  // Euter (zwei Hälften) mit vier Zitzen
  const udder = kind ? 0xcda193 : 0xe4b3a8;
  for (const sx of [-1, 1]) ball(0.11, sx * 0.065, 0.69, -0.42, udder, 12, false, 1, 0.95, 1.6);
  for (const sx of [-1, 1]) for (const z of [-0.33, -0.5]) part(new THREE.CylinderGeometry(0.019, 0.022, 0.08, 7), new THREE.Matrix4().makeTranslation(sx * 0.075, 0.59, z), udder, false);
  // Schwanz vom Ansatz über dem Becken bis zur Quaste, leicht zur Seite geschwungen
  limb([[0, 1.42, -0.86], [0, 1.4, -0.98], [0.015, 1.12, -1.03], [0.045, 0.75, -1.01], [0.06, 0.56, -0.99]], [0.05, 0.04, 0.03, 0.024, 0.02], kind ? brown : red, 7);
  ell([0.06, 0.6, -0.99], [0.065, 0.36, -0.98], 0.05, 0.05, kind ? 0x3a2f28 : 0xeee4d0, { over: 0.02, taper: -0.3, seg: 9, furry: true });

  // Kopf: Rahmen am Genick (zwischen den Hörnern), vorne = +z zum Maul, oben = Stirnseite
  const poll = up ? V(0.04, 1.42, 1.04) : V(0, 0.6, 1.16), pitch = up ? 0.78 : 1.18, yaw = up ? 0.28 : -0.1;
  const H = new THREE.Matrix4().makeTranslation(poll.x, poll.y, poll.z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(pitch));
  const inHead = (x, y, z) => V(x, y, z).applyMatrix4(H);
  // Hals von den Schultern bis hinter den Kopf (oben breiter Ansatz), darunter die Wamme
  const neckA = [0, 1.18, 0.6], nb = inHead(0, -0.03, -0.02);
  ell(neckA, [nb.x, nb.y, nb.z], 0.16, 0.22, coat, { over: 0.1, taper: 0.22, seg: 18, furry: true });
  const th = inHead(0, -0.13, 0.08), w0 = V(0, 0.86, 0.82);
  ell([w0.x, w0.y, w0.z], [th.x, th.y - 0.02, th.z], 0.045, 0.11, kind ? 0x8c7966 : white, { over: 0.05, seg: 12, furry: true });
  // Halsband mit Glocke: Ring quer zum Hals, die Glocke hängt senkrecht unter seinem tiefsten Punkt
  const nd = V(nb.x - neckA[0], nb.y - neckA[1], nb.z - neckA[2]).normalize(), cc = V(...neckA).lerp(nb, 0.8);
  const ring = new THREE.TorusGeometry(1, 0.13, 6, 22); ring.scale(0.135, 0.165, 0.16);
  part(ring, new THREE.Matrix4().compose(cc, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), nd), ONE), (x, y, z) => (Math.abs(Math.sin(x * 60 + z * 40)) > 0.85 ? 0xc8443a : 0x4a2c1a), false);
  const dn = V(0, -1, 0).addScaledVector(nd, nd.y).normalize(), bt = cc.clone().addScaledVector(dn, 0.17);
  part(new THREE.LatheGeometry([[0, 0], [0.072, 0], [0.068, 0.025], [0.056, 0.09], [0.042, 0.13], [0.02, 0.15], [0, 0.155]].map(([r, y]) => new THREE.Vector2(r, y)), 14), new THREE.Matrix4().makeTranslation(bt.x, bt.y - 0.16, bt.z), 0xc9a23a, false);
  ball(0.022, bt.x, bt.y - 0.165, bt.z, 0x6b5a2e, 6);
  part(new THREE.TorusGeometry(0.022, 0.007, 4, 10), new THREE.Matrix4().makeTranslation(bt.x, bt.y, bt.z), 0x6b5a2e, false);

  F = H; // ab hier Kopf-Koordinaten
  const face = kind ? brown : white;
  // Schädel: breite flache Stirn, zum Maul schmaler; Backen und Unterkiefer geben die Dreiecksform des Rinderkopfs
  blob(18, (X, Y, Z) => {
    const a = Y, t = (a + 1) / 2, w = 0.125 - 0.04 * t, h = 0.105 - 0.025 * t;
    return [Z * w * (X > 0 ? 1 - 0.25 * X * X : 1), X > 0 ? X * h * 0.92 : X * h, 0.24 + a * 0.27];
  }, null, face, true);
  for (const s of [-1, 1]) ball(0.075, s * 0.075, -0.045, 0.17, face, 10, true, 0.75, 1, 1.5);
  ball(0.07, 0, -0.085, 0.38, face, 10, true, 0.95, 0.55, 1.5);
  // Flotzmaul mit Nüstern (Braunvieh: dunkle Nase im hellen Maulring)
  if (kind) ball(0.1, 0, -0.015, 0.47, 0xd9cfbf, 14, false, 1.02, 0.82, 0.75);
  ball(0.095, 0, -0.01, 0.5, kind ? 0x2f2925 : 0xd9a59b, 14, false, 1, 0.78, 0.75);
  for (const s of [-1, 1]) ball(0.02, s * 0.045, 0.005, 0.556, 0x3a2626, 7, false, 1, 0.7, 0.6);
  // Augen in leicht vorstehenden Höhlen (Fleckvieh: rotbraune „Brille“ ums Auge)
  for (const s of [-1, 1]) {
    ball(0.045, s * 0.105, 0.04, 0.13, kind ? 0x6a5646 : red, 10, true, 0.8, 1, 1.1);
    ball(0.024, s * 0.137, 0.042, 0.135, 0x1e1512, 9);
    ball(0.008, s * 0.152, 0.05, 0.145, 0xe8e4da, 5);
  }
  // Ohren waagrecht zur Seite (innen heller), Hörner nach außen und oben geschwungen mit dunkler Spitze
  for (const s of [-1, 1]) {
    ell([s * 0.06, 0.02, 0.03], [s * 0.27, -0.03, 0.07], 0.055, 0.022, kind ? brown : red, { over: 0.01, taper: 0.15, seg: 10, furry: true });
    ell([s * 0.11, 0.008, 0.0575], [s * 0.255, -0.026, 0.085], 0.04, 0.012, kind ? 0xe4d9c8 : 0xe9c5b8, { seg: 8 });
    limb([[s * 0.04, 0.035, 0.03], [s * 0.13, 0.06, 0.02], [s * 0.2, 0.1, 0.04], [s * 0.23, 0.16, 0.08]], [0.032, 0.026, 0.018, 0.009], (x) => (Math.abs(x) > 0.21 ? 0x3b332b : 0xe6dcc3), 7);
    ball(0.0095, s * 0.23, 0.16, 0.08, 0x3b332b, 5);
  }
  // Stirnlocke zwischen den Hörnern
  for (const [x, z] of [[0, 0.03], [-0.04, 0.05], [0.04, 0.05], [0, 0.08]]) ball(0.042, x, 0.055, z, face, 8, true, 1, 0.7, 1);
  return B.build();
}
function makeSled() {
  const B = new GB();
  // Kufen, Sitzleisten, Lehne und Zugseil
  for (const x of [-0.42, 0.42]) {
    B.box(0.09, 0.08, 1.7, x, 0, 0.05, PAL.metalD);
    B.box(0.09, 0.14, 0.5, x, 0.06, 0.72, PAL.metalD, 0, -0.25);
    for (const z of [-0.55, 0.5]) B.box(0.1, 0.3, 0.1, x, 0.08, z, PAL.woodD);
  }
  B.box(0.86, 0.08, 1.2, 0, 0.38, 0.1, PAL.woodL);
  for (let k = 0; k < 4; k++) B.box(0.08, 0.09, 1.2, -0.33 + k * 0.22, 0.38, 0.1, PAL.woodD);
  B.box(0.8, 0.42, 0.1, 0, 0.46, -0.56, 0xd6453a);
  B.box(0.5, 0.3, 0.06, 0, 0.52, -0.62, 0xc8443a);
  B.box(0.04, 0.04, 0.7, 0, 0.2, 0.95, 0x8d98a4, 0, 0.5);
  return B.build();
}
