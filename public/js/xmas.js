'use strict';
// Weihnachtsschmuck der Orte: Vom 1. Advent bis Dreikönig (xmasTime in data.js) steht in jedem Ort der Karte – Stadt,
// Dorf, Weiler, auf dem Fantasieberg im Dorf – ein großer beleuchteter Weihnachtsbaum, drumherum Krippe, Glühweinstand,
// Feuerkorb, Adventskranz, Schneemann, Leuchtrentier mit Schlitten, Nussknacker, Tännchen im Kübel und Masten mit
// Sternen und Lichterketten. Die Lichter leuchten am Tag und in der Nacht (eigenes, unbeleuchtetes Material plus
// Lichtschein), nachts liegt warmes Licht auf Schmuck und Schnee.
// Reine Zierde wie show.js: nichts wird gespeichert, die Simulation weiß davon nichts. Oben die Modelle, unten `Xmas`
// (Stellplätze suchen, Fernbäume als Instanzen, Nahmodell je Ort erst in Kameranähe, Licht nach Tageszeit).

const XMAS = {
  near: { minimal: 200, niedrig: 320, mittel: 480, hoch: 650, ultra: 850 }, keep: 1.3, // Nahmodell bis zu diesem Kameraabstand (m), frei ab × keep
  H: [17, 13, 9],                                                        // Baumhöhe (m): Stadt/Hauptort, Dorf, Weiler
  snow: 10,                                                              // Schneehauben und Schneemann ab so viel Schnee (cm) am Ort
  fr: { krippe: 2.9, bude0: 3.1, bude1: 3.1, feuer: 1.5, kranz: 1.3, schneemann: 1.1, rentier: 2.7, topf: 0.7, nuss: 0.7, schlitten: 1.3, mast: 0.45 },
  postH: 4.3,                                                            // Höhe der Masten (dort hängen die Lichterketten)
};
// Lichtfarben (im Modell mit der Helligkeit `glow` vervielfacht: über 1 leuchten sie auch im Sonnenlicht)
const XC = { warm: 0xffd296, gold: 0xffbb44, red: 0xff3626, green: 0x38e05c, blue: 0x4488ff, white: 0xf2f5ff, fire: 0xff7a22 };
// Helligkeit je Farbe: Weiß- und Goldtöne dürfen überstrahlen, kräftige Farben blieben dabei nicht farbig (Rot würde lachsrosa)
const XG = new Map([[XC.red, 1.9], [XC.green, 1.7], [XC.blue, 2.3]]);
const xmasGain = (color) => XG.get(color) || 3;
// Schmuck je Ortsgröße: [Modell, Winkel zur Schauseite (Grad), Abstand vom Baumrand (m), Blick 'in' zum Baum / 'out' nach außen]
const XMAS_SETS = [
  { posts: [8, 11.5], items: [['krippe', 150, 7.6, 'in'], ['bude0', -150, 7.6, 'in'], ['bude1', 92, 7.8, 'in'], ['feuer', -150, 3.1, 'in'], ['kranz', -55, 4.6, 'out'],
    ['schneemann', 52, 4.4, 'out'], ['rentier', -100, 6.6, 'out'], ['nuss', 20, 3.2, 'out'], ['nuss', -20, 3.2, 'out'], ['topf', 38, 5.6, 'out'], ['topf', -38, 5.6, 'out'],
    ['topf', 122, 3.4, 'out'], ['schlitten', 6, 6.2, 'out']] },
  { posts: [6, 10], items: [['krippe', 150, 6.8, 'in'], ['bude0', -150, 6.8, 'in'], ['feuer', -150, 2.6, 'in'], ['kranz', -55, 4.0, 'out'], ['schneemann', 52, 3.8, 'out'],
    ['rentier', -100, 5.8, 'out'], ['topf', 30, 4.6, 'out'], ['topf', -30, 4.6, 'out'], ['schlitten', 100, 4.5, 'out']] },
  { posts: [4, 7], items: [[['schneemann', 50, 2.6, 'out'], ['rentier', -75, 4.4, 'out'], ['topf', 15, 3.0, 'out']],
    [['kranz', -50, 2.8, 'out'], ['schneemann', 60, 2.6, 'out'], ['schlitten', 115, 3.2, 'out'], ['topf', 10, 3.0, 'out']],
    [['krippe', 160, 5.4, 'in'], ['topf', 35, 3.0, 'out'], ['topf', -35, 3.0, 'out'], ['schlitten', -90, 3.2, 'out']]] },
];

// ---------- Baukasten für Leuchtendes ----------
// Wie GB, aber für das Lichtmaterial: Farben werden mit `glow` vervielfacht, `aTw` lässt Teile funkeln (0 ruhig,
// 0–1 langsames Funkeln mit dieser Phase, ab 2 Flackern wie eine Flamme); `pts` sammelt die Lichtscheine
// [x, y, z, r, g, b, Größe (m), Funkeln] für die Punktwolke.
class XL extends GB {
  constructor() { super(); this.tw = []; this.pts = []; this.g = 3; this.t = 0; }
  glow(g, t = 0) { this.g = g; this.t = t; return this; }
  // Helligkeit passend zur Lichtfarbe (k: Vielfaches davon)
  hue(color, t = 0, k = 1) { return this.glow(xmasGain(color) * k, t); }
  fix(n0) { for (let i = n0; i < this.col.length; i++) this.col[i] *= this.g; while (this.tw.length < this.pos.length / 3) this.tw.push(this.t); return this; }
  add(geo, color, m) { const n0 = this.col.length; super.add(geo, color, m); return this.fix(n0); }
  quader(w, h, d, color, m) { const n0 = this.col.length; super.quader(w, h, d, color, m); return this.fix(n0); }
  round(geo, color, m) { const n0 = this.col.length; super.round(geo, color, m); return this.fix(n0); }
  halo(x, y, z, color, size, amp = 1) { _col.set(color); this.pts.push(x, y, z, _col.r * amp, _col.g * amp, _col.b * amp, size, this.t); return this; }
  // Lämpchen: kleiner Körper und sein Schein
  bulb(x, y, z, color, r = 0.07, halo = 0.6) { this.add(new THREE.OctahedronGeometry(r, 0), color, this.mat(x, y, z)); return this.halo(x, y, z, color, halo); }
  build() {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aTw', new THREE.Float32BufferAttribute(this.tw, 1));
    g.computeBoundingSphere();
    return g;
  }
}
// Modell abschließen: Körper, Schneeteile (roof), Leuchtteile (lit) und Lichtscheine (pts)
function xmasOut(B, R, L, extra) {
  return { body: B.build(), roof: R && !R.empty ? R.build() : null, win: null, lights: [], lit: L ? L.build() : null, pts: L && L.pts.length ? new Float32Array(L.pts) : null, ...extra };
}
// fünfzackiger Stern mit Tiefe (steht in der x-y-Ebene, ry dreht ihn um die Hochachse)
function xmasStar(L, x, y, z, ro, ri, t, color, ry = 0) {
  const P = [], rim = [];
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? ri : ro; rim.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
  for (const sz of [-1, 1]) for (let k = 0; k < 10; k++) { const a = rim[k], b = rim[(k + 1) % 10]; P.push(0, 0, sz * t, ...(sz > 0 ? a : b), ...(sz > 0 ? b : a)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return L.add(g, color, L.mat(x, y, z, ry));
}
// Geschenk mit Band und Schleife (y = Unterkante), optional mit Schneehaube
function xmasGift(B, R, x, y, z, w, h, d, col, band, ry = 0, snow = false) {
  B.mt(MT.PLAIN).box(w, h, d, x, y, z, col, ry);
  B.box(w + 0.02, h + 0.02, d * 0.16, x, y, z, band, ry); B.box(w * 0.16, h + 0.02, d + 0.02, x, y, z, band, ry);
  const c = Math.cos(ry), s = Math.sin(ry), q = Math.min(w, d);
  for (const sg of [-1, 1]) B.box(q * 0.3, 0.08, q * 0.14, x + sg * q * 0.15 * c, y + h + 0.03, z - sg * q * 0.15 * s, band, ry, 0, sg * 0.55);
  B.sphere(q * 0.07, x, y + h + 0.05, z, band, 1, 5);
  if (snow && R) R.mt(MT.SNOW).box(w * 0.82, 0.05, d * 0.82, x, y + h + 0.02, z, PAL.snow, ry);
}
// verzerrte Kugel (Tierkörper, Sack)
function xmasEll(B, x, y, z, sx, sy, sz, col, ry = 0, seg = 9) { return B.round(new THREE.SphereGeometry(1, seg, Math.max(5, seg - 3)), col, B.mat(x, y, z, ry, 0, 0, sx, sy, sz)); }
const XMAS_GIFT = [[0xc21f2a, 0xe8c04a], [0x1f7a3d, 0xd9342c], [0x2a5db0, 0xeeeeee], [0xd8a824, 0xb3202a], [0xf0ece4, 0xc21f2a], [0x7a3d8f, 0xe8c04a]];

// ---------- Der große Weihnachtsbaum ----------
// Kronenradius einer H Meter hohen Tanne in der Höhe y (leicht bauchig, schlanke Spitze)
function xmasRad(H, y) { const yb = H * 0.085, f = clamp((y - yb) / (H - yb), 0, 1); return H * 0.245 * Math.pow(1 - f, 0.85) * (1 - 0.12 * Math.sin(f * Math.PI)) + 0.04; }
// H: Höhe (m); bunt: bunte statt warmweißer Lichter; fence: Zaun mit Girlande ringsum (Dörfer und Städte)
function makeXmasTree(H, bunt, fence) {
  const B = new GB(), R = new GB(), L = new XL(), r = mulberry32(4711 + H * 7 + (bunt ? 1 : 0)), s = H / 13;
  const yb = H * 0.085, R0 = xmasRad(H, yb);
  // Ständer: achteckige Holzverkleidung, darin der Stamm
  B.mt(MT.BOARD).cyl(0.72 * s, 0.84 * s, 0.75, 8, 0, 0, 0, PAL.wood);
  B.mt(MT.PLAIN).cyl(0.8 * s, 0.8 * s, 0.08, 8, 0, 0.75, 0, PAL.woodD);
  R.mt(MT.SNOW).cyl(0.66 * s, 0.72 * s, 0.1, 8, 0, 0.8, 0, PAL.snow);
  B.mt(MT.PLAIN).round(new THREE.CylinderGeometry(0.06 * s, 0.22 * s, H * 0.92, 8, 1, true), 0x4a3426, B.mat(0, H * 0.46, 0));
  // dunkler Kern, damit man nicht durch die Krone sieht
  const core = []; for (let k = 0; k <= 10; k++) { const y = yb + (H - 0.5 - yb) * k / 10; core.push([xmasRad(H, y) * 0.46, y - 0.15]); }
  B.lathe(core, 10, 0x13251a);
  // Äste: jede Etage aus einzelnen, nach außen hängenden Zweigen (im Querschnitt ein flaches Dach, dreispitziges Ende)
  const P = [], N = [], C = [], SN = [], tips = [], cA = new THREE.Color(0x173323), cB = new THREE.Color(0x2f6240);
  const vtx = (p, n, k) => { const l = Math.hypot(n[0], n[1], n[2]) || 1; P.push(p[0], p[1], p[2]); N.push(n[0] / l, n[1] / l, n[2] / l); k = clamp(k, 0, 1.15); C.push(lerp(cA.r, cB.r, k), lerp(cA.g, cB.g, k), lerp(cA.b, cB.b, k)); };
  const dy = 0.3 + H * 0.012;
  let ti = 0;
  for (let y = yb; y < H - 0.7; y += dy, ti++) {
    const Rt = xmasRad(H, y), n = clamp(Math.round(Rt * 3.6 + 4), 4, 15), rot = ti * 2.4 + r() * 0.5;
    for (let i = 0; i < n; i++) {
      const a = rot + (i + (r() - 0.5) * 0.5) / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const len = Rt * (0.86 + r() * 0.28), w = Math.min(len * 0.36, 0.16 + len * 0.2), dr = len * (0.2 + r() * 0.12), j = 0.72 + r() * 0.4;
      const at = (u, v, h) => [ca * u - sa * v, h, sa * u + ca * v]; // u: am Zweig entlang, v: quer dazu
      const s0 = at(0.04, 0, y + dy * 0.35), s1 = at(len * 0.55, 0, y + dy * 0.1 - dr * 0.35), s2 = at(len, 0, y - dr + len * 0.05);
      const nS = [ca * 0.3, 0.95, sa * 0.3];
      for (const sd of [-1, 1]) {
        const e1 = at(len * 0.6, sd * w, y - dr * 0.55 - w * 0.3), et = at(len * 0.86, sd * w * 1.35, y - dr * 0.9), em = at(len * 0.8, sd * w * 0.45, y - dr * 0.72);
        const nE = [ca * 0.3 - sa * 0.6 * sd, 0.75, sa * 0.3 + ca * 0.6 * sd];
        vtx(s0, nS, 0); vtx(e1, nE, 0.6 * j); vtx(s1, nS, 0.5 * j);
        vtx(s1, nS, 0.5 * j); vtx(e1, nE, 0.6 * j); vtx(s2, nS, 1.05 * j);
        vtx(e1, nE, 0.6 * j); vtx(et, nE, 1.0 * j); vtx(em, nS, 0.75 * j);
      }
      // Schnee liegt auf gut der Hälfte der Zweige (außen, etwas schmaler als der Zweig)
      if (r() < 0.58) {
        const mid = at(len * 0.72, 0, y - dr * 0.6), up = (p) => [lerp(p[0], mid[0], 0.22), lerp(p[1], mid[1], 0.22) + 0.06, lerp(p[2], mid[2], 0.22)];
        const a1 = up(s1), a2 = up(s2), l1 = up(at(len * 0.6, w, y - dr * 0.55 - w * 0.3)), r1 = up(at(len * 0.6, -w, y - dr * 0.55 - w * 0.3));
        SN.push(...a1, ...l1, ...a2, ...a1, ...a2, ...r1);
      }
      tips.push([at(len * 0.9, 0, y - dr * 0.92), len]);
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  B.merge(bg, new THREE.Matrix4()); bg.dispose();
  if (SN.length) { const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(SN, 3)); R.mt(MT.SNOW).add(sg, PAL.snow); }
  // Kugeln unter den Zweigspitzen: rot, gold, silber (bunt: auch blau), glänzend
  const balls = bunt ? [0xc21f2a, 0xd9a520, 0x2456b8, 0xc9ced6] : [0xc21f2a, 0xd9a520, 0xc21f2a, 0xc9ced6];
  B.mt(MT.LACK);
  for (const [p, len] of tips) {
    if (r() > 0.3 || len < 0.5) continue;
    const rb = (0.12 + r() * 0.07) * (0.8 + H / 40);
    B.round(new THREE.SphereGeometry(rb, 7, 5), balls[Math.floor(r() * 4)], B.mat(p[0], p[1] - rb - 0.04, p[2]));
    B.cyl(0.03, 0.03, 0.06, 5, p[0], p[1] - 0.06, p[2], 0xd9b45a);
  }
  B.mt(MT.PLAIN);
  // Lichterkette als Spirale um die Krone: ein Lämpchen alle gut 40 cm, jedes achte funkelt
  const cols = bunt ? [XC.red, XC.gold, XC.green, XC.blue, XC.warm] : [XC.warm];
  let nb = 0;
  for (let y = yb + 0.25, a = r() * 6.28; y < H - 0.45;) {
    const rr = xmasRad(H, y) * 0.95 + 0.03, da = 0.42 / Math.max(0.3, rr);
    L.hue(cols[nb % cols.length], nb % 8 === 3 ? 0.05 + r() * 0.9 : 0).bulb(Math.cos(a) * rr, y - 0.2 * rr + 0.05, Math.sin(a) * rr, cols[nb % cols.length], 0.065, bunt ? 0.75 : 0.62);
    a += da; y += da * 1.3 / (Math.PI * 2); nb++;
  }
  // Stern auf der Spitze (zwei gekreuzte Sterne, von allen Seiten zu sehen) mit großem Schein
  B.cone(0.07 * s, 0.6 * s, 6, 0, H - 0.3 * s, 0, 0xd9b45a);
  L.glow(3.6);
  xmasStar(L, 0, H + 0.42 * s, 0, 0.56 * s, 0.24 * s, 0.13 * s, XC.gold, 0); xmasStar(L, 0, H + 0.42 * s, 0, 0.56 * s, 0.24 * s, 0.13 * s, XC.gold, Math.PI / 2);
  L.halo(0, H + 0.42 * s, 0, XC.gold, 3.4 * s, 0.9);
  // Geschenke rund um den Ständer
  const ng = 5 + Math.round(H / 3);
  for (let k = 0; k < ng; k++) {
    const a = k / ng * 6.283 + r() * 0.5, d = 1.0 * s + 0.25 + r() * 0.7 * s, w = 0.38 + r() * 0.5, h = 0.25 + r() * 0.45, dd = 0.38 + r() * 0.45, c = XMAS_GIFT[Math.floor(r() * XMAS_GIFT.length)];
    xmasGift(B, R, Math.cos(a) * d, 0, Math.sin(a) * d, w, h, dd, c[0], c[1], r() * 3, r() < 0.6);
  }
  // Zaun: achteckig mit Pfosten, zwei Riegeln und Latten, obenauf eine Tannengirlande mit Lichtern und roten Schleifen
  const Rf = R0 + 0.95;
  if (fence) {
    const V = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; V.push([Math.cos(a) * Rf, Math.sin(a) * Rf]); }
    for (let k = 0; k < 8; k++) {
      const [ax, az] = V[k], [bx, bz] = V[(k + 1) % 8], len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
      B.mt(MT.BOARD).box(0.15, 1.05, 0.15, ax, 0, az, PAL.woodD, ry);
      R.mt(MT.SNOW).box(0.21, 0.07, 0.21, ax, 1.05, az, PAL.snow, ry);
      for (const y of [0.32, 0.82]) limbBox(B, [ax, y, az], [bx, y, bz], 0.06, 0.1, PAL.wood);
      const np = Math.max(2, Math.round(len / 0.27));
      for (let q = 1; q < np; q++) B.box(0.08, 0.82, 0.03, lerp(ax, bx, q / np), 0.1, lerp(az, bz, q / np), PAL.woodL, ry);
      B.mt(MT.PLAIN).tube([[ax, 1.0, az], [lerp(ax, bx, 0.5), 0.84, lerp(az, bz, 0.5)], [bx, 1.0, bz]], 0.07, 0x24492f, 5);
      B.box(0.3, 0.2, 0.08, ax * 1.02, 0.86, az * 1.02, 0xc21f2a, ry); B.box(0.08, 0.3, 0.06, ax * 1.025, 0.62, az * 1.025, 0xc21f2a, ry, 0, 0.25);
      for (let q = 1; q <= 4; q++) { const t = q / 5, e = 1.0 - 0.16 * Math.sin(t * Math.PI); L.glow(3, q === 2 ? 0.1 + k * 0.11 : 0).bulb(lerp(ax, bx, t) * 1.015, e - 0.1, lerp(az, bz, t) * 1.015, XC.warm, 0.045, 0.42); }
    }
  }
  return xmasOut(B, R, L, { rim: fence ? Rf + 0.25 : R0 + 0.2 });
}
// Fernmodell des Baums (als Instanz in jedem Ort, Höhe 13 m, wird nach Baumhöhe skaliert): Kegel-Etagen mit Schnee,
// Stern und größere Lichter, die auch aus der Ferne noch zu sehen sind
function makeXmasTreeFar() {
  const B = new GB(), L = new XL(), H = 13, r = mulberry32(99);
  B.cyl(0.14, 0.22, 2, 5, 0, 0, 0, 0x4a3426); B.mt(MT.BOARD).cyl(0.72, 0.84, 0.75, 6, 0, 0, 0, PAL.wood); B.mt(MT.PLAIN);
  for (let k = 0; k < 7; k++) {
    const y = 1.1 + k * 1.55, rr = xmasRad(H, y) * 1.04;
    B.cone(rr, 3.1 - k * 0.12, 8, 0, y - 0.3, 0, k % 2 ? 0x1d3d2a : 0x26503a, k * 0.4);
    B.mt(MT.SNOW).cone(rr * 0.5, 1.5, 8, 0, y + 1.32 - k * 0.06, 0, PAL.snow, k * 0.4); B.mt(MT.PLAIN);
  }
  L.glow(3);
  for (let y = 1.4, a = 0, k = 0; y < H - 0.6; k++) {
    const rr = xmasRad(H, y) * 0.9 + 0.05, da = 1.5 / Math.max(0.5, rr);
    L.glow(3, k % 5 === 2 ? 0.1 + r() * 0.8 : 0).add(new THREE.OctahedronGeometry(0.17, 0), XC.warm, L.mat(Math.cos(a) * rr, y - 0.15 * rr, Math.sin(a) * rr));
    a += da; y += da * 1.3 / (Math.PI * 2);
  }
  L.glow(3.6);
  xmasStar(L, 0, H + 0.42, 0, 0.6, 0.26, 0.14, XC.gold, 0); xmasStar(L, 0, H + 0.42, 0, 0.6, 0.26, 0.14, XC.gold, Math.PI / 2);
  return xmasOut(B, null, L);
}

// ---------- Schmuck ----------
// Krippenfigur: Gewand als Glockenform, Kopf; veil: Kopftuch, crown: Krone, hat: Hut, beard: Bart (Blick nach +z)
function xmasFig(B, x, z, h, robe, o = {}) {
  const r = 0.2 * h;
  B.mt(MT.PLAIN).lathe([[r, 0], [r * 0.95, h * 0.22], [r * 0.62, h * 0.6], [r * 0.52, h * 0.8], [0.01, h * 0.86]], 9, robe, B.mat(x, 0, z));
  if (o.cape) B.lathe([[r * 1.06, h * 0.3], [r * 0.72, h * 0.62], [r * 0.6, h * 0.82], [0.01, h * 0.87]], 9, o.cape, B.mat(x, 0, z - 0.02));
  B.sphere(h * 0.085, x, h * 0.9, z, 0xf0c6a0, 1, 8);
  if (o.veil) B.sphere(h * 0.097, x, h * 0.915, z - h * 0.048, o.veil, 1, 8);
  if (o.beard) B.sphere(h * 0.06, x, h * 0.855, z + h * 0.05, o.beard, 1.1, 6);
  if (o.crown) { B.cyl(h * 0.075, h * 0.062, h * 0.07, 6, x, h * 0.965, z, 0xe0b030); for (let k = 0; k < 6; k++) B.cone(h * 0.016, h * 0.04, 4, x + Math.cos(k * 1.047) * h * 0.066, h * 1.03, z + Math.sin(k * 1.047) * h * 0.066, 0xe0b030); }
  if (o.hat) { B.cyl(h * 0.13, h * 0.13, h * 0.02, 8, x, h * 0.955, z, o.hat); B.cyl(h * 0.07, h * 0.085, h * 0.08, 8, x, h * 0.97, z, o.hat); }
  if (o.gift) B.box(h * 0.11, h * 0.1, h * 0.11, x, h * 0.55, z + r * 0.75, o.gift);
  if (o.staff) { const sx = x + o.staff * r * 1.15; B.tube([[sx, 0, z + 0.05], [sx, h * 1.12, z + 0.05], [sx - o.staff * 0.1, h * 1.2, z + 0.05], [sx - o.staff * 0.16, h * 1.13, z + 0.05]], 0.022, 0x6b4a2c, 5); }
}
// Krippe: offener Stall aus Rundholz mit Schneedach, Stern von Bethlehem mit Schweif, Laterne, Heilige Familie,
// Ochs und Esel, Hirte mit Schafen, die Heiligen Drei Könige mit ihren Gaben
function makeXmasCrib() {
  const B = new GB(), R = new GB(), L = new XL();
  B.mt(MT.PLAIN).box(3.9, 0.07, 3.3, 0, 0, 0.35, 0xc9a85c); // Stroh
  B.mt(MT.LOG);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.cyl(0.11, 0.13, 2.05, 7, sx * 1.75, 0, sz * 1.1, PAL.wood);
  B.box(3.5, 1.95, 0.14, 0, 0.05, -1.1, PAL.wood);
  for (const sx of [-1, 1]) { B.box(0.14, 1.15, 2.2, sx * 1.75, 0.05, 0, PAL.wood); limbBox(B, [sx * 1.75, 1.2, 0.25], [sx * 1.75, 1.98, 1.05], 0.1, 0.1, PAL.woodD); }
  B.mt(MT.BOARD).box(3.7, 0.14, 0.14, 0, 1.93, 1.1, PAL.woodD);
  snowRoof(B, R, 0, 2.05, 0, 3.7, 2.4, 0.95, 0.45, false, PAL.woodD);
  // Stern von Bethlehem über dem First, der Schweif zeigt nach links oben
  B.mt(MT.PLAIN).cyl(0.03, 0.03, 0.75, 5, 0, 3.0, 0, 0x6b5a2e);
  L.glow(3.6); xmasStar(L, 0, 4.05, 0, 0.44, 0.19, 0.1, XC.gold, 0);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.14, 4.16, 0.03, -0.2, 4.0, 0.03, -1.3, 4.62, 0.03, -0.14, 4.16, -0.03, -1.3, 4.62, -0.03, -0.2, 4.0, -0.03], 3)); L.glow(1.5).add(g, XC.gold); }
  L.glow(3).halo(0, 4.05, 0, XC.gold, 2.8, 0.9);
  // Laterne am Balken, ihr Licht fällt auf die Rückwand
  B.cyl(0.01, 0.01, 0.3, 4, 0.95, 1.7, -0.2, 0x222222); B.box(0.16, 0.05, 0.16, 0.95, 1.66, -0.2, 0x2b2b33); B.box(0.16, 0.04, 0.16, 0.95, 1.4, -0.2, 0x2b2b33);
  L.glow(3.2, 2.3).box(0.11, 0.22, 0.11, 0.95, 1.44, -0.2, XC.warm); L.halo(0.95, 1.55, -0.2, XC.warm, 2.6, 0.7);
  L.glow(0.75).box(3.1, 1.5, 0.02, 0, 0.3, -1.02, 0xffc27a);
  // Futterkrippe mit dem Kind
  for (const sx of [-1, 1]) { limbBox(B, [sx * 0.3, 0, -0.08], [sx * 0.3, 0.5, 0.28], 0.06, 0.06, PAL.woodD); limbBox(B, [sx * 0.3, 0, 0.28], [sx * 0.3, 0.5, -0.08], 0.06, 0.06, PAL.woodD); }
  B.mt(MT.BOARD).box(0.74, 0.2, 0.4, 0, 0.32, 0.1, PAL.wood); B.mt(MT.PLAIN).box(0.66, 0.08, 0.34, 0, 0.5, 0.1, 0xd8b75e);
  xmasEll(B, 0, 0.62, 0.1, 0.2, 0.1, 0.11, 0xf2eadb, Math.PI / 2); B.sphere(0.075, -0.2, 0.66, 0.1, 0xf0c6a0, 1, 7);
  L.glow(1.6).halo(0, 0.75, 0.15, XC.warm, 1.4, 0.5);
  // Maria kniet links, Josef steht rechts mit Stab
  xmasFig(B, -0.72, 0.2, 1.05, 0x2f55a0, { veil: 0xe9eef5, cape: 0x3f6ab8 });
  xmasFig(B, 0.78, 0.05, 1.5, 0x7a5230, { beard: 0x5a4a3c, staff: 1, cape: 0x5d3f26 });
  // Ochse liegt hinten links, Esel steht hinten rechts
  xmasEll(B, -1.0, 0.36, -0.55, 0.62, 0.34, 0.36, 0x8a5a3a); xmasEll(B, -0.42, 0.5, -0.5, 0.22, 0.2, 0.19, 0x8a5a3a); xmasEll(B, -0.26, 0.44, -0.48, 0.1, 0.09, 0.11, 0xd9c2a8);
  for (const sz of [-1, 1]) B.cone(0.035, 0.2, 5, -0.46, 0.66, -0.5 + sz * 0.15, 0xe6dcc3);
  xmasEll(B, 0.95, 0.82, -0.6, 0.5, 0.27, 0.22, 0x8d8a86); for (const [lx, lz] of [[0.62, -0.7], [0.62, -0.5], [1.28, -0.7], [1.28, -0.5]]) B.cyl(0.045, 0.04, 0.62, 5, lx, 0, lz, 0x7b7874);
  limbBox(B, [0.55, 0.9, -0.6], [0.34, 1.22, -0.6], 0.2, 0.18, 0x8d8a86); xmasEll(B, 0.24, 1.24, -0.6, 0.2, 0.1, 0.1, 0x8d8a86); xmasEll(B, 0.08, 1.2, -0.6, 0.08, 0.07, 0.08, 0xe4ddd2);
  for (const sz of [-1, 1]) B.box(0.05, 0.24, 0.07, 0.33, 1.3, -0.6 + sz * 0.07, 0x7b7874, 0, 0, 0.3);
  // Hirte mit Schafen vorne links
  xmasFig(B, -1.45, 1.25, 1.35, 0x6f7a4a, { hat: 0x4a3a2a, staff: -1 });
  for (const [x, z, k] of [[-0.95, 1.5, 0.3], [-0.5, 1.72, -0.4]]) {
    xmasEll(B, x, 0.3, z, 0.26, 0.2, 0.19, 0xf1efe9, k); B.sphere(0.09, x + Math.cos(k) * 0.27, 0.38, z - Math.sin(k) * 0.27, 0x3a322c, 1, 6);
    for (const [ax, az] of [[0.13, 0.08], [0.13, -0.08], [-0.13, 0.08], [-0.13, -0.08]]) B.cyl(0.025, 0.025, 0.16, 4, x + ax, 0, z + az, 0x3a322c);
  }
  // die Heiligen Drei Könige vorne rechts
  xmasFig(B, 0.75, 1.55, 1.45, 0xa8202a, { crown: 1, beard: 0xe8e4dc, gift: 0xe0b030, cape: 0x7c1820 });
  xmasFig(B, 1.3, 1.35, 1.5, 0x2f7a4a, { crown: 1, gift: 0xd9b45a, cape: 0xd8a824 });
  xmasFig(B, 1.82, 1.6, 1.42, 0x6a3d8f, { crown: 1, beard: 0x3a2f28, gift: 0xb86a3a, cape: 0x4a2a6a });
  return xmasOut(B, R, L);
}
// Glühweinstand: Bretterbude mit Schneedach, gestreifter Markise, Theke mit Kesseln und Tassen, Lebkuchenherzen,
// Tannengirlande mit Lichtern, innen warm erleuchtet; daneben Stehtische aus Fässern. v: 0 Holz/rot, 1 rotbraun/grün
function makeXmasBooth(v) {
  const B = new GB(), R = new GB(), L = new XL();
  const wall = v ? 0x7c3b2c : PAL.wood, trim = v ? 0xe9dfc8 : PAL.woodD, stripe = v ? 0x2f7a4a : 0xc8443a;
  B.mt(MT.DECK).box(3.5, 0.14, 2.5, 0, 0, 0, PAL.woodL);
  B.mt(MT.BOARD);
  B.box(3.2, 2.3, 0.1, 0, 0.14, -1.05, wall);
  for (const sx of [-1, 1]) B.box(0.1, 2.3, 2.2, sx * 1.55, 0.14, 0, wall);
  B.box(3.2, 0.95, 0.1, 0, 0.14, 1.05, wall); B.box(3.2, 0.32, 0.1, 0, 2.12, 1.05, wall);
  B.mt(MT.PLAIN);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.16, 2.3, 0.16, sx * 1.55, 0.14, sz * 1.05, trim);
  B.mt(MT.DECK).box(3.5, 0.07, 0.55, 0, 1.09, 1.2, PAL.woodL);
  snowRoof(B, R, 0, 2.44, 0, 3.2, 2.2, 0.8, 0.5, false, wall);
  B.mt(MT.MARKISE).box(3.3, 0.05, 1.0, 0, 1.98, 1.62, stripe, 0, 0.32);
  // Ofenrohr mit Hut
  B.mt(MT.METAL).cyl(0.09, 0.09, 1.1, 7, 1.1, 2.7, -0.55, 0x5a5e66); B.mt(MT.PLAIN).cone(0.17, 0.14, 7, 1.1, 3.84, -0.55, 0x3c4048);
  // innen: warm erleuchtete Rückwand, Hängelampe, Regal mit Flaschen
  L.glow(1.25).box(2.9, 1.0, 0.03, 0, 1.15, -0.97, 0xffc98a);
  B.cyl(0.012, 0.012, 0.32, 4, 0, 2.1, 0.2, 0x222222);
  L.glow(3.2).sphere(0.11, 0, 2.04, 0.2, XC.warm, 1, 6); L.halo(0, 2.04, 0.2, XC.warm, 2.6, 0.65);
  B.box(2.6, 0.05, 0.25, 0, 1.5, -0.85, PAL.woodD);
  for (let k = 0; k < 7; k++) B.cyl(0.05, 0.06, 0.26, 6, -1.05 + k * 0.35, 1.55, -0.85, [0x7a1f24, 0x2f5a34, 0xd9b45a][k % 3]);
  // Theke: zwei Glühweinkessel mit Kontrolllampe, Tassen in zwei Reihen
  for (const x of [-0.95, -0.4]) {
    B.mt(MT.METAL).cyl(0.2, 0.2, 0.32, 10, x, 1.16, 1.12, 0xb8bcc2); B.mt(MT.PLAIN).cyl(0.21, 0.21, 0.03, 10, x, 1.48, 1.12, 0x5a5e66); B.sphere(0.035, x, 1.53, 1.12, 0x222222, 1, 5);
    L.hue(XC.red).box(0.05, 0.03, 0.02, x, 1.2, 1.33, XC.red);
  }
  for (let k = 0; k < 6; k++) B.cyl(0.045, 0.04, 0.1, 6, 0.2 + k * 0.2, 1.16, 1.22 + (k % 2) * 0.12, k % 2 ? 0xc8443a : 0xf2efe6);
  // Lebkuchenherzen am Sturz
  for (let k = 0; k < 6; k++) { const x = -1.25 + k * 0.5; B.box(0.012, 0.16, 0.012, x, 1.96, 1.12, 0xe8e2d0); B.box(0.2, 0.2, 0.03, x, 1.72, 1.12, k % 2 ? 0x8a4a2a : 0xb5522f, 0, 0, Math.PI / 4); B.box(0.1, 0.03, 0.036, x, 1.83, 1.12, 0xf7f2ea); }
  // Tannengirlande in Bögen vor der Traufe, ein Lämpchen an jedem Stück, rote Schleifen an den Enden
  const gz = 1.66, gp = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; gp.push([-1.75 + t * 3.5, 2.22 - 0.15 * Math.abs(Math.sin(t * Math.PI * 3)), gz]); }
  B.tube(gp, 0.06, 0x24492f, 5);
  for (let k = 0; k <= 12; k++) { const c = v && k % 3 === 2 ? XC.red : XC.warm; L.hue(c, k % 4 === 1 ? 0.1 + k * 0.07 : 0).bulb(gp[k][0], gp[k][1] - 0.09, gz + 0.03, c, 0.045, 0.45); }
  for (const sx of [-1, 1]) { B.box(0.32, 0.2, 0.06, sx * 1.75, 2.1, gz + 0.03, 0xc21f2a); B.box(0.08, 0.34, 0.05, sx * 1.75, 1.8, gz + 0.03, 0xc21f2a, 0, 0, sx * 0.2); }
  // Preistafel und Stehtische aus Fässern
  tafel(B, -2.25, 0, 1.75, 0.8, 1.0, 0.35);
  B.mt(MT.PLAIN).box(0.36, 0.07, 0.012, -2.25, 1.26, 1.846, 0xb3202a, 0.35); // Überschrift und Preiszeilen
  for (let k = 0; k < 4; k++) { B.box(0.28 - (k % 2) * 0.06, 0.03, 0.012, -2.3 + (k % 2) * 0.03, 1.13 - k * 0.1, 1.846, 0x3a322c, 0.35); B.box(0.07, 0.03, 0.012, -2.06, 1.13 - k * 0.1, 1.846, 0x3a322c, 0.35); }
  for (const [x, z] of [[2.4, 1.55], [-2.35, 0.2]]) {
    B.mt(MT.BOARD).lathe([[0.27, 0], [0.36, 0.45], [0.27, 0.9]], 10, PAL.wood, B.mat(x, 0, z));
    B.mt(MT.METAL); for (const y of [0.15, 0.75]) B.round(new THREE.TorusGeometry(0.31, 0.02, 4, 12), 0x55585e, B.mat(x, y, z, 0, Math.PI / 2));
    B.mt(MT.DECK).cyl(0.46, 0.46, 0.05, 12, x, 0.9, z, PAL.woodL);
    B.mt(MT.PLAIN).cyl(0.045, 0.04, 0.1, 6, x + 0.15, 0.95, z, 0xc8443a); B.cyl(0.045, 0.04, 0.1, 6, x - 0.1, 0.95, z + 0.14, 0xf2efe6);
  }
  return xmasOut(B, R, L);
}
// Feuerkorb mit brennenden Scheiten (flackert), drei Hocker aus Stammstücken und ein Stapel Brennholz
function makeXmasFire() {
  const B = new GB(), R = new GB(), L = new XL();
  B.mt(MT.METAL);
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; B.tube([[Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3]], 0.025, 0x2e3036, 4); }
  for (const [y, rr] of [[0.42, 0.3], [0.62, 0.38], [0.86, 0.44]]) B.round(new THREE.TorusGeometry(rr, 0.02, 4, 14), 0x2e3036, B.mat(0, y, 0, 0, Math.PI / 2));
  for (let k = 0; k < 10; k++) { const a = k * 0.6283; B.tube([[Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3], [Math.cos(a) * 0.44, 0.86, Math.sin(a) * 0.44]], 0.014, 0x2e3036, 3); }
  B.cyl(0.3, 0.3, 0.03, 10, 0, 0.4, 0, 0x26282d);
  B.mt(MT.LOG);
  for (const [a, t] of [[0.2, 0.5], [2.3, -0.45], [4.4, 0.4]]) B.add(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 6), 0x3a2a1e, B.mat(Math.cos(a) * 0.08, 0.62, Math.sin(a) * 0.08, a, t, Math.PI / 2 - 0.5));
  B.mt(MT.PLAIN);
  // Glut und Flammen
  L.glow(2.2, 2.9).cyl(0.26, 0.2, 0.08, 8, 0, 0.5, 0, 0xff5a1a);
  for (const [x, z, h, rr, t] of [[0, 0, 0.75, 0.17, 2.1], [0.12, 0.08, 0.5, 0.12, 3.7], [-0.1, 0.1, 0.55, 0.11, 5.2], [0.02, -0.13, 0.48, 0.12, 6.9]]) {
    L.glow(3.4, t).cone(rr, h, 6, x, 0.6, z, XC.fire); L.glow(4, t + 0.4).cone(rr * 0.5, h * 0.6, 5, x, 0.62, z, 0xffd070);
  }
  L.glow(3, 2.5).halo(0, 0.95, 0, XC.fire, 3.2, 0.9); L.glow(3, 4.1).halo(0, 0.8, 0, 0xffb050, 1.4, 1);
  // Hocker und Holzstapel
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 1.6; B.mt(MT.LOG).cyl(0.22, 0.24, 0.44, 8, Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15, 0x8a6a48); B.mt(MT.PLAIN).cyl(0.21, 0.21, 0.02, 8, Math.cos(a) * 1.15, 0.44, Math.sin(a) * 1.15, 0xd8b98a); }
  for (let k = 0; k < 6; k++) hcyl(B, 0.08, 0.6, -0.95 + (k % 3) * 0.17 + (k > 2 ? 0.085 : 0), 0.08 + (k > 2 ? 0.15 : 0), -0.85, k % 2 ? 0x7a5a3e : 0x8a6a48, 'z', 6);
  return xmasOut(B, R, L);
}
// Adventskranz auf einem Holzgestell: Tannenkranz mit roten Schleifen und goldenen Kugeln, vier rote Kerzen –
// n davon brennen (je früher angezündet, desto weiter heruntergebrannt)
function makeXmasWreath(n) {
  const B = new GB(), R = new GB(), L = new XL();
  B.mt(MT.BOARD).box(1.5, 0.12, 0.2, 0, 0, 0, PAL.woodD); B.box(0.2, 0.12, 1.5, 0, 0, 0, PAL.woodD);
  B.mt(MT.LOG).cyl(0.15, 0.19, 0.92, 8, 0, 0.1, 0, PAL.wood);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; limbBox(B, [Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6], [Math.cos(a) * 0.12, 0.7, Math.sin(a) * 0.12], 0.08, 0.08, PAL.woodD); }
  B.mt(MT.DECK).cyl(0.78, 0.78, 0.07, 14, 0, 1.0, 0, PAL.woodL);
  B.mt(MT.PLAIN);
  B.round(new THREE.TorusGeometry(0.86, 0.21, 7, 20), 0x1f4229, B.mat(0, 1.26, 0, 0, Math.PI / 2));
  // Zweigbüschel rundum (heller, struppig) und Schnee nur dazwischen – die Kerzen bleiben frei
  for (let k = 0; k < 20; k++) {
    const a = k * 0.3142 + 0.1, rr = 0.86 + ((k * 7) % 3 - 1) * 0.1;
    B.add(new THREE.ConeGeometry(0.11, 0.34, 4), k % 2 ? 0x2c5a3a : 0x24492f, B.mat(Math.cos(a) * rr, 1.36 + (k % 3) * 0.03, Math.sin(a) * rr, -a, 0, -1.2 + (k % 2) * 0.5));
  }
  B.mt(MT.LACK);
  for (let k = 0; k < 8; k++) { const a = k * 0.7854 + 0.39; B.round(new THREE.SphereGeometry(0.075, 7, 5), k % 2 ? 0xd9a520 : 0xc21f2a, B.mat(Math.cos(a) * 1.05, 1.3, Math.sin(a) * 1.05)); }
  B.mt(MT.PLAIN);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 0.86, z = Math.sin(a) * 0.86, lit = k < n, h = lit ? 0.6 - (n - 1 - k) * 0.09 : 0.62;
    B.cyl(0.13, 0.13, 0.05, 8, x, 1.44, z, 0xd9b45a); B.cyl(0.085, 0.085, h, 8, x, 1.49, z, 0xb3202a); B.cyl(0.008, 0.008, 0.05, 3, x, 1.49 + h, z, 0x222222);
    // Schleife an der Kranzinnenseite zwischen den Kerzen
    const b = a + Math.PI / 4; B.box(0.3, 0.18, 0.06, Math.cos(b) * 0.66, 1.3, Math.sin(b) * 0.66, 0xc21f2a, -b + Math.PI / 2); B.box(0.08, 0.3, 0.05, Math.cos(b) * 0.64, 1.02, Math.sin(b) * 0.64, 0xc21f2a, -b + Math.PI / 2, 0, 0.2);
    if (!lit) continue;
    const t = 2.2 + k * 1.3, fy = 1.49 + h + 0.03;
    L.glow(3.6, t).sphere(0.045, x, fy + 0.045, z, XC.fire, 1.2, 6); L.cone(0.04, 0.14, 5, x, fy + 0.07, z, 0xffd070);
    L.glow(3, t).halo(x, fy + 0.1, z, XC.fire, 1.3, 0.9);
  }
  return xmasOut(B, R, L);
}
// Schneemann: drei Kugeln, Karottennase, Kohleaugen, Zylinder, roter Schal, Astarme und Reisigbesen
function makeXmasSnowman() {
  const B = new GB();
  B.mt(MT.SNOW);
  for (const [rr, y] of [[0.64, 0.52], [0.46, 1.42], [0.32, 2.08]]) B.round(new THREE.SphereGeometry(rr, 14, 10), 0xf4f7fb, B.mat(0, y, 0));
  B.mt(MT.PLAIN);
  B.add(new THREE.ConeGeometry(0.05, 0.3, 6), 0xe8762a, B.mat(0, 2.1, 0.44, 0, Math.PI / 2));
  for (const sx of [-1, 1]) B.sphere(0.04, sx * 0.11, 2.2, 0.285, 0x1c1c1c, 1, 5);
  for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.32; B.sphere(0.025, Math.sin(a) * 0.2, 1.97 - Math.cos(a) * 0.05 + 0.05, 0.3 - Math.abs(a) * 0.06, 0x1c1c1c, 1, 4); }
  for (const y of [1.26, 1.46, 1.64]) B.sphere(0.045, 0, y, Math.sqrt(Math.max(0.01, 0.46 * 0.46 - (y - 1.42) ** 2)) + 0.01, 0x1c1c1c, 1, 5);
  // Zylinder mit rotem Band
  B.cyl(0.33, 0.33, 0.04, 12, 0, 2.33, 0, 0x1d1d22); B.cyl(0.2, 0.21, 0.36, 12, 0, 2.37, 0, 0x1d1d22); B.cyl(0.215, 0.215, 0.08, 12, 0, 2.38, 0, 0xc21f2a);
  // Schal mit zwei Enden
  B.round(new THREE.TorusGeometry(0.33, 0.075, 6, 14), 0xc8443a, B.mat(0, 1.84, 0, 0, Math.PI / 2));
  B.box(0.14, 0.5, 0.05, 0.2, 1.36, 0.36, 0xc8443a, 0, -0.15, 0.12); B.box(0.14, 0.4, 0.05, 0.33, 1.42, 0.3, 0xb53a32, 0, -0.1, 0.3);
  // Arme aus Ästen, in der rechten Hand ein Besen
  B.tube([[0.4, 1.5, 0], [0.8, 1.7, 0.08], [1.05, 1.95, 0.12]], 0.025, 0x4a3426, 4); B.tube([[0.8, 1.7, 0.08], [0.98, 1.66, 0.2]], 0.018, 0x4a3426, 4);
  B.tube([[-0.4, 1.5, 0], [-0.78, 1.62, 0.1], [-1.0, 1.52, 0.2]], 0.025, 0x4a3426, 4); B.tube([[-0.78, 1.62, 0.1], [-0.9, 1.8, 0.12]], 0.018, 0x4a3426, 4);
  B.tube([[-1.0, 0.5, 0.22], [-1.0, 2.5, 0.2]], 0.022, 0x8a6a48, 5);
  B.cone(0.22, 0.6, 7, -1.0, 0, 0.22, 0x8a6a2c); B.cyl(0.075, 0.075, 0.07, 6, -1.0, 0.48, 0.22, 0x4a3426);
  return { body: B.build(), roof: null, win: null, lights: [], lit: null, pts: null };
}
// Leuchtfiguren aus Lichtschläuchen: Rentier (rote Nase, goldenes Geweih) vor einem Schlitten mit Sack und Geschenken
function makeXmasDeer() {
  const B = new GB(), R = new GB(), L = new XL(), dx = 1.25, sx0 = -1.35;
  const T = (pts, col = XC.warm, rr = 0.035) => L.hue(col, 0, 0.9).tube(pts, rr, col, 4);
  const body = [[-0.6, 1.25], [0.3, 1.3], [0.55, 1.38], [0.8, 1.95], [0.86, 2.1], [1.2, 1.96], [0.92, 1.82], [0.62, 1.02], [-0.5, 0.96], [-0.7, 1.02], [-0.6, 1.25]];
  for (const s of [-1, 1]) {
    const z = s * 0.2, P = (x, y, zz = z) => [dx + x, y, zz];
    T(body.map(([x, y]) => P(x, y)));
    T([P(0.5, 1.0), P(0.5 + s * 0.12, 0.5), P(0.5 + s * 0.2, 0.03)]); T([P(-0.55, 1.0), P(-0.68 - s * 0.08, 0.52), P(-0.6 - s * 0.18, 0.03)]);
    T([P(0.84, 2.08, s * 0.1), P(0.74, 2.45, s * 0.24), P(0.58, 2.78, s * 0.34)], XC.gold); T([P(0.74, 2.45, s * 0.24), P(0.95, 2.68, s * 0.3)], XC.gold); T([P(0.66, 2.62, s * 0.29), P(0.48, 2.66, s * 0.38)], XC.gold);
    T([P(-0.62, 1.25), P(-0.8, 1.36)]);
    for (let k = 0; k < body.length - 1; k += 2) L.halo(dx + body[k][0], body[k][1], z, XC.warm, 0.6, 0.5);
    L.halo(dx + 0.6, 2.6, s * 0.3, XC.gold, 0.6, 0.5); L.halo(dx + 0.5, 0.4, z, XC.warm, 0.5, 0.5); L.halo(dx - 0.65, 0.4, z, XC.warm, 0.5, 0.5);
  }
  for (const [x, y] of [[0.3, 1.3], [-0.6, 1.25], [0.62, 1.02], [-0.5, 0.96], [0.86, 2.1], [1.2, 1.96]]) T([[dx + x, y, -0.2], [dx + x, y, 0.2]]);
  L.hue(XC.red, 0, 1.2).sphere(0.075, dx + 1.23, 1.96, 0, XC.red, 1, 6); L.halo(dx + 1.23, 1.96, 0, XC.red, 0.9, 1);
  // Schlitten: Kufen mit Schwung, roter Kasten mit hoher Lehne
  const box = [[-0.9, 0.4], [0.65, 0.4], [0.8, 0.85], [0.35, 0.78], [-0.35, 0.8], [-0.9, 1.3], [-0.9, 0.4]];
  for (const s of [-1, 1]) {
    const z = s * 0.42, P = (x, y) => [sx0 + x, y, z];
    T([P(-0.95, 0.04), P(0.75, 0.04), P(1.02, 0.22), P(1.08, 0.55), P(0.95, 0.7)]);
    T(box.map(([x, y]) => P(x, y)), XC.red);
    T([P(-0.6, 0.04), P(-0.6, 0.4)]); T([P(0.4, 0.04), P(0.4, 0.4)]);
    for (const [x, y] of [[-0.9, 0.4], [0.65, 0.4], [-0.9, 1.3], [0.8, 0.85], [0.9, 0.1], [-0.2, 0.04]]) L.halo(sx0 + x, y, z, y > 0.3 ? XC.red : XC.warm, 0.55, 0.5);
  }
  for (const [x, y] of [[-0.9, 0.4], [0.65, 0.4], [-0.9, 1.3], [0.8, 0.85]]) T([[sx0 + x, y, -0.42], [sx0 + x, y, 0.42]], XC.red);
  T([[sx0 + 0.8, 0.85, 0], [dx - 0.55, 1.1, 0]], XC.red, 0.02);
  // im Schlitten: Boden, Sack und Geschenke
  B.mt(MT.BOARD).box(1.5, 0.05, 0.8, sx0 - 0.12, 0.4, 0, PAL.woodD);
  B.mt(MT.PLAIN).lathe([[0.02, 0], [0.34, 0.08], [0.4, 0.4], [0.26, 0.72], [0.1, 0.86], [0.16, 0.98], [0.02, 1.0]], 9, 0x8a6238, B.mat(sx0 - 0.5, 0.45, 0));
  B.round(new THREE.TorusGeometry(0.11, 0.025, 4, 10), 0xd9b45a, B.mat(sx0 - 0.5, 1.31, 0, 0, Math.PI / 2));
  xmasGift(B, R, sx0 + 0.18, 0.45, 0.12, 0.42, 0.34, 0.4, 0xc21f2a, 0xe8c04a, 0.3, true); xmasGift(B, R, sx0 + 0.3, 0.45, -0.22, 0.3, 0.24, 0.28, 0x2a5db0, 0xeeeeee, -0.4, true);
  xmasGift(B, R, sx0 + 0.16, 0.79, 0.1, 0.26, 0.2, 0.26, 0x1f7a3d, 0xd9342c, 0.8, true);
  return xmasOut(B, R, L);
}
// Tännchen im Holzkübel mit roter Schleife, Lichterkette, Schnee auf den Etagen und kleinem Stern
function makeXmasPot() {
  const B = new GB(), R = new GB(), L = new XL();
  B.mt(MT.BOARD).cyl(0.38, 0.31, 0.5, 8, 0, 0, 0, 0x7a5a3e);
  B.mt(MT.PLAIN).cyl(0.39, 0.39, 0.08, 8, 0, 0.3, 0, 0xc21f2a); B.box(0.24, 0.16, 0.05, 0, 0.26, 0.38, 0xc21f2a);
  R.mt(MT.SNOW).cyl(0.33, 0.35, 0.06, 8, 0, 0.5, 0, PAL.snow);
  B.cyl(0.05, 0.06, 0.5, 5, 0, 0.5, 0, 0x4a3426);
  const T = [[0.78, 0.8], [0.66, 0.76], [0.52, 0.72], [0.38, 0.66], [0.24, 0.6]];
  T.forEach(([rr, h], k) => {
    const y = 0.72 + k * 0.42;
    B.cone(rr, h, 7, 0, y, 0, k % 2 ? 0x24492f : 0x2c5a3a, k * 0.5);
    R.mt(MT.SNOW).cone(rr * 0.52, h * 0.46, 7, 0, y + h * 0.56, 0, PAL.snow, k * 0.5);
  });
  for (let k = 0, a = 0, y = 0.82; y < 2.85; k++) { const rr = 0.8 * (1 - (y - 0.72) / 2.4) + 0.04; L.glow(3, k % 6 === 2 ? 0.1 + k * 0.031 : 0).bulb(Math.cos(a) * rr, y, Math.sin(a) * rr, XC.warm, 0.04, 0.38); a += 0.24 / Math.max(0.12, rr); y += 0.034 / Math.max(0.2, rr) + 0.012; }
  L.glow(3.4); xmasStar(L, 0, 3.12, 0, 0.17, 0.07, 0.04, XC.gold, 0); L.halo(0, 3.12, 0, XC.gold, 0.9, 0.8);
  return xmasOut(B, R, L);
}
// Nussknacker (2,7 m): Soldat in rotem Rock auf einem Sockel, Tschako mit Federbusch, weißer Bart, goldenes Zepter
function makeXmasNut() {
  const B = new GB(), R = new GB(), gold = 0xd9a520, skin = 0xf0c6a0;
  B.mt(MT.LACK).box(0.86, 0.26, 0.86, 0, 0, 0, 0x1f5a34); B.box(0.9, 0.06, 0.9, 0, 0.2, 0, gold);
  for (const sx of [-1, 1]) { B.box(0.25, 0.5, 0.32, sx * 0.17, 0.26, 0.02, 0x1a1a1e); B.box(0.22, 0.6, 0.24, sx * 0.17, 0.76, 0, 0xf2efe6); B.box(0.05, 0.6, 0.25, sx * 0.29, 0.76, 0, gold); }
  B.box(0.74, 0.88, 0.44, 0, 1.3, 0, 0xb3202a); B.box(0.76, 0.1, 0.46, 0, 1.42, 0, 0x1a1a1e); B.box(0.16, 0.12, 0.05, 0, 1.41, 0.23, gold);
  for (let k = 0; k < 3; k++) for (const sx of [-1, 1]) B.sphere(0.04, sx * 0.1, 1.62 + k * 0.17, 0.23, gold, 1, 6);
  for (const sx of [-1, 1]) {
    B.box(0.2, 0.74, 0.22, sx * 0.47, 1.36, 0, 0xb3202a); B.box(0.21, 0.1, 0.23, sx * 0.47, 1.36, 0, gold); B.sphere(0.1, sx * 0.47, 1.3, 0.02, skin, 1, 6);
    B.box(0.3, 0.07, 0.3, sx * 0.47, 2.1, 0, gold); for (let k = 0; k < 3; k++) B.box(0.035, 0.12, 0.035, sx * (0.38 + k * 0.09), 1.99, 0.14, gold);
  }
  B.mt(MT.PLAIN).box(0.5, 0.5, 0.44, 0, 2.18, 0, skin);
  for (const sx of [-1, 1]) { B.sphere(0.045, sx * 0.12, 2.5, 0.22, 0x1a1a1e, 1, 6); B.box(0.14, 0.035, 0.03, sx * 0.12, 2.57, 0.22, 0x1a1a1e, 0, 0, -sx * 0.25); B.box(0.1, 0.42, 0.4, sx * 0.27, 2.2, -0.04, 0xf2efe6); }
  B.box(0.07, 0.12, 0.07, 0, 2.38, 0.24, 0xe2a488); B.box(0.34, 0.06, 0.04, 0, 2.34, 0.23, 0x1a1a1e); B.box(0.3, 0.1, 0.03, 0, 2.23, 0.225, 0xffffff);
  for (let k = 0; k < 5; k++) B.box(0.012, 0.1, 0.034, -0.12 + k * 0.06, 2.23, 0.225, 0x8a8a8a);
  B.box(0.36, 0.34, 0.1, 0, 1.9, 0.2, 0xf2efe6, 0, 0.12); B.box(0.5, 0.2, 0.3, 0, 2.2, -0.2, 0xf2efe6);
  B.mt(MT.LACK).cyl(0.27, 0.25, 0.56, 10, 0, 2.68, 0, 0x1a1a1e); B.cyl(0.275, 0.275, 0.08, 10, 0, 2.68, 0, gold); B.cyl(0.31, 0.31, 0.03, 10, 0, 2.68, 0.05, 0x1a1a1e);
  B.add(new THREE.OctahedronGeometry(0.1, 0), gold, B.mat(0, 2.98, 0.26, 0, 0, 0, 1, 1.3, 0.4)); B.mt(MT.PLAIN).cone(0.07, 0.3, 6, 0, 3.24, 0, 0xc21f2a);
  B.mt(MT.LACK).tube([[0.52, 0.3, 0.2], [0.52, 2.5, 0.2]], 0.03, gold, 6); B.sphere(0.08, 0.52, 2.58, 0.2, gold, 1, 7);
  R.mt(MT.SNOW).cyl(0.24, 0.27, 0.06, 10, 0, 3.24, 0, PAL.snow); for (const sx of [-1, 1]) R.box(0.28, 0.05, 0.28, sx * 0.47, 2.17, 0, PAL.snow);
  return xmasOut(B, R, null);
}
// Holzschlitten (anderthalbfach) voller Geschenke, dahinter ein Sack
function makeXmasSled() {
  const B = new GB(), R = new GB(), g = makeSled();
  B.merge(g, B.mat(0, 0, 0, 0, 0, 0, 1.5, 1.5, 1.5)); g.dispose();
  xmasGift(B, R, 0.12, 0.69, 0.45, 0.62, 0.42, 0.6, 0xc21f2a, 0xe8c04a, 0.15, true); xmasGift(B, R, -0.22, 0.69, -0.2, 0.46, 0.34, 0.5, 0x1f7a3d, 0xd9342c, -0.2, true);
  xmasGift(B, R, 0.26, 0.69, -0.25, 0.36, 0.26, 0.36, 0xd8a824, 0xb3202a, 0.5, true); xmasGift(B, R, 0.1, 1.11, 0.45, 0.34, 0.24, 0.34, 0x2a5db0, 0xeeeeee, 0.7, true);
  B.mt(MT.PLAIN).lathe([[0.02, 0], [0.32, 0.08], [0.38, 0.38], [0.24, 0.66], [0.09, 0.78], [0.15, 0.9], [0.02, 0.92]], 9, 0x8a6238, B.mat(-0.75, 0, -1.2));
  B.round(new THREE.TorusGeometry(0.1, 0.024, 4, 10), 0xd9b45a, B.mat(-0.75, 0.79, -1.2, 0, Math.PI / 2));
  return xmasOut(B, R, null);
}
// Holzmast mit Tannengrün und roter Schleife, am Ausleger ein leuchtender Herrnhuter Stern (kind 0 gelb, 1 rot).
// An der Mastspitze (XMAS.postH) hängen die Lichterketten.
function makeXmasPost(kind) {
  const B = new GB(), R = new GB(), L = new XL(), H = XMAS.postH;
  B.mt(MT.LOG).cyl(0.07, 0.1, H, 6, 0, 0, 0, 0x5a4028); B.mt(MT.PLAIN);
  for (const y of [1.5, 2.2, 2.9]) B.round(new THREE.TorusGeometry(0.13, 0.06, 4, 8), 0x24492f, B.mat(0, y, 0, 0, Math.PI / 2));
  B.box(0.3, 0.2, 0.06, 0, 2.5, 0.12, 0xc21f2a); B.box(0.08, 0.3, 0.05, 0.06, 2.22, 0.12, 0xc21f2a, 0, 0, 0.25); B.box(0.08, 0.3, 0.05, -0.06, 2.22, 0.12, 0xc21f2a, 0, 0, -0.25);
  B.tube([[0, H - 0.25, 0], [0.5, H - 0.12, 0]], 0.025, 0x2e3036, 4); B.tube([[0.1, H - 0.7, 0], [0.42, H - 0.16, 0]], 0.018, 0x2e3036, 4);
  B.cyl(0.006, 0.006, 0.28, 3, 0.46, H - 0.42, 0, 0x222222);
  R.mt(MT.SNOW).cyl(0.085, 0.09, 0.06, 6, 0, H, 0, PAL.snow);
  // Stern: Kern mit 14 Zacken (6 entlang der Achsen, 8 über die Ecken)
  const c = [0.46, H - 0.66, 0], col = kind ? XC.red : XC.gold, up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  L.hue(col).add(new THREE.OctahedronGeometry(0.13, 0), col, L.mat(...c));
  for (let k = 0; k < 14; k++) {
    const d = k < 6 ? new THREE.Vector3(k === 0 ? 1 : k === 1 ? -1 : 0, k === 2 ? 1 : k === 3 ? -1 : 0, k === 4 ? 1 : k === 5 ? -1 : 0) : new THREE.Vector3(k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1).normalize();
    const long = k < 6 ? 0.3 : 0.22;
    const cc = kind && k >= 6 ? XC.white : col;
    L.hue(cc, 0, cc === XC.white ? 0.8 : 1).add(new THREE.ConeGeometry(0.075, long, 4), cc, new THREE.Matrix4().compose(new THREE.Vector3(...c).addScaledVector(d, 0.07 + long / 2), new THREE.Quaternion().setFromUnitVectors(up, d), one));
  }
  L.halo(c[0], c[1], c[2], col, 1.7, 0.9);
  return xmasOut(B, R, L);
}

// ---------- Szene ----------
// Funkeln und Flackern (aTw wie in XL beschrieben), für das Lichtmaterial und die Lichtscheine
const XMAS_TW = 'float xmasTw(float p, float t) { if (p <= 0.0) return 1.0; if (p < 2.0) return 0.6 + 0.4 * sin(t * (1.6 + fract(p * 7.31) * 2.4) + p * 43.0); return 0.74 + 0.26 * sin(t * 11.0 + p * 3.0) * sin(t * 6.3 + p * 1.7); }';
const Xmas = {
  root: null, key: '', st: null, dirty: false,
  job: null, found: null, // Platzsuche (über mehrere Bilder verteilt) und ihr Ergebnis, einmal je Szene
  force: null, // nur zum Ausprobieren: Zahl der Kerzen erzwingen (0 = aus), unabhängig vom Datum
  M: null, U: null,
  // Zahl der brennenden Adventskerzen (0 = keine Weihnachtszeit). Der Startbildschirm richtet sich nach dem echten
  // Datum; im Benchmark bleibt der Schmuck weg, damit Messungen vergleichbar sind.
  candles(G) {
    if (this.force != null) return this.force;
    if (typeof Bench !== 'undefined' && Bench.on) return 0;
    return xmasTime(typeof Game !== 'undefined' && Game.demo ? new Date() : seasonDate(G));
  },
  make(k) {
    if (k.startsWith('baum')) return makeXmasTree(parseInt(k.slice(4), 10), k.includes('b', 5), k.endsWith('z'));
    if (k.startsWith('kranz')) return makeXmasWreath(+k.slice(5));
    return { fern: makeXmasTreeFar, krippe: makeXmasCrib, bude0: () => makeXmasBooth(0), bude1: () => makeXmasBooth(1), feuer: makeXmasFire, schneemann: makeXmasSnowman,
      rentier: makeXmasDeer, topf: makeXmasPot, nuss: makeXmasNut, schlitten: makeXmasSled, mast0: () => makeXmasPost(0), mast1: () => makeXmasPost(1) }[k]();
  },
  mdl(k) { const m = S3.model('xmas-' + k, () => this.make(k)); if (m.lit) m.lit.shared = true; return m; },
  // Modelle vorab bauen (S3.preFill): das Fernmodell und alles, was der nächste Ort an der Kamera braucht
  pre(G, add) {
    const n = this.candles(G); if (!n) return;
    for (const k of ['fern', 'baum13z', 'baum9', 'baum17z', 'krippe', 'bude0', 'feuer', 'kranz' + n, 'schneemann', 'rentier', 'topf', 'schlitten', 'mast0', 'mast1']) add('xmas-' + k, () => this.mdl(k));
  },
  mats() {
    if (this.M) return this.M;
    const U = this.U = { glow: { value: new THREE.Color(0, 0, 0) }, t: { value: 0 }, px: { value: 500 }, fogN: { value: 1000 }, fogF: { value: 9000 } };
    // Körper wie die Gebäude (Muster, Schatten, Dunst), dazu nachts der warme Schein der eigenen Lichter
    const lit = (src, merged) => {
      const m = src.clone(); S3.patchBuildings(m, merged);
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uXGlow = U.glow; }; // derselbe Shader wie bei den Gebäuden, dort ist uXGlow schwarz
      return S3.patchSun(m);
    };
    // Lichter: unbeleuchtet (hell bei Tag und Nacht), mit Funkeln
    const bulbs = new THREE.MeshBasicMaterial({ vertexColors: true });
    bulbs.onBeforeCompile = (sh) => {
      sh.uniforms.uXT = U.t;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTw; uniform float uXT;\n' + XMAS_TW).replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= xmasTw(aTw, uXT);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.55;'); // Lichtschein (FX)
    };
    bulbs.customProgramCacheKey = () => 'xmasL2';
    // Lichtschein: Punkte in Metergröße, additiv; unter drei Bildpunkten nicht kleiner, dafür schwächer (kein Flimmern)
    const halo = (amp) => glowBlend(new THREE.ShaderMaterial({
      uniforms: { uXT: U.t, uPx: U.px, uFogN: U.fogN, uFogF: U.fogF, uAmp: { value: amp } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aCol; attribute float aSize; attribute float aTw; uniform float uXT, uPx, uAmp, uFogN, uFogF; varying vec3 vC;\n' + XMAS_TW + `
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float px = aSize * uPx * projectionMatrix[1][1] / max(0.5, -mv.z), k = min(1.0, px / 3.0);
          gl_PointSize = clamp(px, 3.0, 300.0);
          vC = aCol * (xmasTw(aTw, uXT) * uAmp * k * k * (1.0 - smoothstep(uFogN, uFogF, -mv.z)));
          if (aSize <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `varying vec3 vC;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(0.0, 1.0 - d), 2.2) + 0.7 * pow(max(0.0, 1.0 - d * 3.0), 2.0);
          gl_FragColor = vec4(vC * a, 1.0);
        }`,
    }));
    return (this.M = {
      near: lit(S3.matBodyM, true), far: lit(S3.matBody, false), bulbs, halo: halo(0.6), aura: halo(0.2),
      wire: new THREE.LineBasicMaterial({ color: 0x1b1f1b }),
      pool: glowBlend(new THREE.MeshBasicMaterial({ map: S3.lightPoolTex, color: 0xffd9a8, transparent: true, depthWrite: false, opacity: 0, fog: false })),
    });
  },

  // kleinste Objekte mit den Shadern des Schmucks: Er entsteht erst nach der Platzsuche, angemeldet wird schon unter der Ladeanzeige
  // (S3.spaet), sonst stockte sein erstes Bild. Die Körper nutzen die Shader der Gebäude
  vorab(G) {
    if (!this.candles(G) || !S3.lightPoolTex) return [];
    const M = this.mats(), g = (...L) => { const q = new THREE.BufferGeometry(); for (const k of L) q.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3)); return q; }, l = g('position', 'color'), p = g('position');
    return [new THREE.Mesh(l, M.bulbs), new THREE.InstancedMesh(l, M.bulbs, 1), new THREE.Points(p, M.halo), new THREE.LineSegments(p, M.wire), new THREE.Mesh(g('position', 'uv'), M.pool)].map((o) => [o]);
  },
  // nach Umbauten (S3.syncAll): beim nächsten Bild prüfen, ob etwas im Weg steht
  touch() { this.dirty = true; },
  // jedes Bild (S3.frame)
  update(dt) {
    const G = S3.G; if (!G || !S3.root) return;
    if (this.root !== S3.root) { this.root = S3.root; this.st = this.job = this.found = null; this.key = ''; } // neues Spiel: die alte Szene ist schon freigegeben
    // Platzsuche läuft: je Bild ein paar Millisekunden, danach aufstellen
    if (this.job) {
      const t0 = performance.now(); let r;
      do r = this.job.next(); while (!r.done && performance.now() - t0 < 4);
      if (!r.done) return;
      this.job = null; this.found = r.value; this.dirty = true;
    }
    const key = G.season + G.year + '.' + G.day + (typeof Game !== 'undefined' && Game.demo ? 'd' : '') + this.force;
    if (key !== this.key || this.dirty) { this.key = key; this.dirty = false; this.sync(G); }
    const st = this.st; if (!st) return;
    this.lod(G);
    // Licht nach Tageszeit: am Tag hell genug für die Sonne, nachts kräftiger Schein und warmes Licht auf Schmuck und Schnee
    const M = this.M, U = this.U, n = clamp(S3.night || 0, 0, 1), fog = S3.scene.fog;
    U.t.value += Math.min(0.1, dt || 0);
    U.px.value = S3.renderer.getDrawingBufferSize(this._v2 || (this._v2 = new THREE.Vector2())).y * 0.5;
    U.fogN.value = fog.near; U.fogF.value = fog.far;
    U.glow.value.setRGB(1, 0.72, 0.42).multiplyScalar(n * 0.3);
    M.halo.uniforms.uAmp.value = 0.5 + 0.5 * n; M.aura.uniforms.uAmp.value = 0.12 + 1.5 * n;
    M.bulbs.color.setScalar(1 - 0.3 * n);
    M.pool.opacity = n * 0.75;
    if ((n > 0.02) !== st.poolOn) { st.poolOn = n > 0.02; for (const s of st.sites) if (s.near && s.near.userData.xPool) s.near.userData.xPool.visible = st.poolOn; }
  },

  // ---------- Stellplätze ----------
  // Orte der Karte mit Stellplatz und Aufstellung (einmal je Spiel, als Generator: nach jedem Ort eine Pause, damit
  // große Karten mit über hundert Orten nicht ruckeln): Der Baum steht möglichst nah am Ortskern (bei
  // einer Kirche davor), aber frei – nicht auf Straße, Feldweg oder Haus, nicht im Wasser, nicht im Wald und nicht am
  // Steilhang. Der Schmuck steht im Kreis um den Baum, offen zur nächsten Straße.
  *sites(G) {
    const M = CURMAP, out = [], P = [];
    if (M) {
      for (const p of M.places || []) P.push({ x: p.x, z: p.z, rank: (M.town && p.name === M.town.name) || p.kind === 'town' ? 0 : p.kind === 'village' ? 1 : 2 });
      if (M.town && !P.some((p) => p.rank === 0 && Math.hypot(p.x - M.town.x, p.z - M.town.z) < 400)) P.push({ x: M.town.x, z: M.town.z, rank: 0 });
      P.sort((a, b) => a.rank - b.rank);
    } else P.push({ x: VILLAGE.x + 40, z: VILLAGE.z + 30, rank: 1 });
    const nearD = decorNear(G), churches = G.decor.filter((d) => d.kind === 'kirche');
    let hs = [];
    const free = (x, z, r, strict) => {
      if (x < 40 || z < 40 || x > WORLD - 40 || z > WORLD - 40 || inLake(x, z, r + 2)) return false;
      if (M) { if (Maps.onRoad(M, x, z, r + 1.2) || Maps.onTrack(M, x, z, r)) return false; }
      else if (Math.abs(x - VILLAGE.x) < 15 + r || (z < SPAWN.z + 14 + r && Math.abs(x - SPAWN.x) < 64 + r)) return false; // Dorfstraße, Ankunftsplatz
      for (const d of hs) if (Math.abs(d.x - x) < 60 && Math.abs(d.z - z) < 60 && pointInRect(d, x, z, r + 0.8)) return false;
      return !strict || (tslope(G, x, z) < 0.2 && !treesNear(G, x, z, r + 8).length);
    };
    const find = (ox, oz, Rmax, r) => {
      for (const strict of [true, false]) {
        let best = null, bs = Infinity;
        for (let d = 0; d <= Rmax && d <= bs + 9; d += 8) {
          const n = d ? Math.ceil(d * 6.283 / 8) : 1;
          for (let k = 0; k < n; k++) {
            const a = k / n * 6.283 + d * 0.37, x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
            if (!free(x, z, r, strict)) continue;
            // nah am Ortskern, eben – und zwischen den Häusern statt draußen auf dem Feld
            let nd = Infinity; for (const h of hs) nd = Math.min(nd, Math.hypot(h.x - x, h.z - z) - Math.max(h.w, h.d) / 2);
            const sc = d + tslope(G, x, z) * 150 + (hs.length ? clamp(nd - 25, 0, 90) : 0);
            if (sc < bs) { bs = sc; best = [x, z]; }
          }
        }
        if (best) return best;
      }
      return null;
    };
    for (const p of P) {
      if (p.x < 80 || p.z < 80 || p.x > WORLD - 80 || p.z > WORLD - 80 || out.some((q) => Math.hypot(q.px - p.x, q.pz - p.z) < 220)) continue;
      const H = XMAS.H[p.rank], hk = Math.floor(hash01(Math.round(p.x), Math.round(p.z), 77) * 1000), bunt = p.rank === 2 ? hk % 5 < 2 : p.rank === 1 && hk % 6 === 0;
      const tkey = 'baum' + H + (bunt ? 'b' : '') + (p.rank < 2 ? 'z' : ''), R = xmasRad(H, 0) + (p.rank < 2 ? 1.25 : 0.3), Rmax = [260, 220, 150][p.rank];
      hs = nearD(p.x, p.z, Rmax + 320);
      // Kirche in der Nähe: der Baum gehört auf den Kirchplatz
      let ox = p.x, oz = p.z, cd = Rmax + 60;
      for (const c of churches) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < cd) { cd = d; ox = c.x; oz = c.z; } }
      const at = find(ox, oz, Rmax, R + 1.5); // der Baum mit etwas Luft zu Hauswänden und Straße
      if (!at) { yield; continue; }
      const [x, z] = at;
      // Schauseite: zur nächsten Straße, sonst zum Ortskern, sonst talwärts
      let a0;
      const sg = M && Maps.roadSeg(M, x, z, 45);
      if (sg) { const u = distSeg(x, z, sg[0], sg[1], sg[2], sg[3])[1]; a0 = Math.atan2(lerp(sg[1], sg[3], u) - z, lerp(sg[0], sg[2], u) - x); }
      else if (!M) a0 = x < VILLAGE.x ? 0 : Math.PI;
      else if (Math.hypot(p.x - x, p.z - z) > 12) a0 = Math.atan2(p.z - z, p.x - x);
      else { const [gx, gz] = tgrad(G, x, z); a0 = Math.atan2(-gz, -gx); }
      const s = { px: p.x, pz: p.z, x, z, rank: p.rank, H, R, a0, tkey, hk, items: [], posts: [], off: false, sig: '', near: null, y: 0, snow: false };
      // Schmuck im Kreis: jede Position wird einzeln geprüft und weicht bei Bedarf etwas aus
      const y0 = th(G, x, z), set = XMAS_SETS[p.rank], defs = p.rank === 2 ? set.items[hk % set.items.length] : set.items, placed = [];
      const put = (fr, ang, dist) => {
        for (const da of [0, 0.2, -0.2, 0.4, -0.4]) for (const dd of [0, 1.6]) {
          const a = a0 + ang + da, ix = x + Math.cos(a) * (dist + dd), iz = z + Math.sin(a) * (dist + dd);
          if (!free(ix, iz, fr, false) || Math.abs(th(G, ix, iz) - y0) > 2.2 || treesNear(G, ix, iz, fr + 2.5).length) continue;
          if (placed.some((q) => Math.hypot(q[0] - ix, q[1] - iz) < q[2] + fr + 0.4)) continue;
          placed.push([ix, iz, fr]);
          return [ix, iz, a];
        }
        return null;
      };
      for (const [k, deg, dr, face] of defs) {
        const fr = XMAS.fr[k], q = put(fr, deg * Math.PI / 180, R + Math.max(dr, fr + 0.3));
        if (q) s.items.push({ k, x: q[0], z: q[1], fr, face: face === 'in' ? q[2] + Math.PI : q[2] });
      }
      const [np, pr] = set.posts;
      for (let k = 0; k < np; k++) { const q = put(XMAS.fr.mast, (k + 0.5) / np * Math.PI * 2, R + pr); s.posts.push(q ? { x: q[0], z: q[1], face: q[2] + Math.PI / 2, kind: (k + hk) % 2 } : null); }
      out.push(s);
      yield;
    }
    return out;
  },
  // was der Spieler gebaut hat (Gebäude, Stationen, Lifttrassen, Wege, neue Ferienhäuser): hit = steht dort etwas im Weg,
  // sig = Kennzahl der Bauten in der Umgebung (ändert sie sich, wird der Ort neu aufgestellt)
  dyn(G) {
    const O = [];
    for (const b of G.buildings) O.push(...bFoot(b));
    for (const l of G.lifts) for (const q of liftStations(l)) O.push(q);
    if (G.village && G.village.houses) for (const o of villageBuilt(G)) O.push(o);
    const Ls = G.lifts.map((l) => ({ l, hw: liftWidth(l.type) / 2 }));
    const Ps = G.paths.map((p) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of p.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
      return { p, x0, x1, z0, z1, hw: (p.width || 6) / 2 };
    });
    const scan = (x, z, r, f) => {
      for (const o of O) if (Math.abs(o.x - x) < 90 + r && Math.abs(o.z - z) < 90 + r && f(0, o)) return true;
      for (const e of Ls) if (distSeg(x, z, e.l.a.x, e.l.a.z, e.l.b.x, e.l.b.z)[0] < e.hw + r && f(1, e)) return true;
      for (const e of Ps) if (x > e.x0 - e.hw - r && x < e.x1 + e.hw + r && z > e.z0 - e.hw - r && z < e.z1 + e.hw + r && distToPath(e.p, x, z)[0] < e.hw + r && f(2, e)) return true;
      return false;
    };
    return {
      hit: (x, z, r) => scan(x, z, r + 1, (t, o) => t > 0 || pointInRect(o, x, z, r + 1)),
      sig: (x, z, r) => { let a = 0; scan(x, z, r, (t, o) => { a += t === 0 ? o.x * 3.1 + o.z * 7.7 + (o.rot || 0) * 13 + o.w : t === 1 ? o.l.id * 31 + o.l.a.x + o.l.b.z : o.p.id * 17 + o.p.pts.length + o.hw; return false; }); return Math.round(a * 10); },
    };
  },

  // ---------- Aufbau ----------
  // Zustand mit Datum, Bauten und Gelände abgleichen: Fernbäume setzen, veraltete Nahmodelle neu aufstellen
  sync(G) {
    const n = this.candles(G);
    if (!n) { this.clear(); return; }
    if (!S3.terrainGeo) { this.dirty = true; return; }
    this.mats();
    let st = this.st, ch = false;
    if (!st) {
      if (!this.found) { if (!this.job) this.job = this.sites(G); return; }
      st = this.st = { n, sites: this.found, far: null, dyn: null, poolOn: null }; ch = true;
    }
    st.dyn = this.dyn(G);
    for (const s of st.sites) {
      const y = S3.groundH(s.x, s.z), snow = snowDepth(G, y) >= XMAS.snow, off = st.dyn.hit(s.x, s.z, s.R);
      const sig = n + '|' + (snow ? 1 : 0) + '|' + Math.round(y * 10) + '|' + st.dyn.sig(s.x, s.z, s.R + 18);
      if (sig !== s.sig || off !== s.off) { s.sig = sig; s.off = off; s.y = y; s.snow = snow; s.stale = true; ch = true; }
    }
    st.n = n;
    if (!st.far) this.buildFar(st);
    if (ch) { this.farSync(); this.lod(G, true); }
  },
  clear() {
    const st = this.st; if (!st) return;
    for (const s of st.sites) { if (s.near) S3.drop(s.near); s.near = null; s.sig = ''; s.off = false; }
    if (st.far) for (const o of st.far.all) S3.drop(o);
    this.st = null; S3.castersDirty = true;
  },
  // Fernbäume: je ein Instanz-Netz für Baum und Lichter, dazu ein Lichtschein je Ort (eine Punktwolke für die ganze Karte)
  buildFar(st) {
    const M = this.M, m = this.mdl('fern'), N = st.sites.length;
    const body = S3.instBody(m.body, N, M.far), lit = new THREE.InstancedMesh(m.lit, M.bulbs, N);
    for (const o of [body, lit]) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; }
    const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
    _col.set(XC.warm);
    for (let i = 0; i < N; i++) col.set([_col.r, _col.g, _col.b], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aTw', new THREE.BufferAttribute(new Float32Array(N), 1));
    const aura = new THREE.Points(g, M.aura); aura.frustumCulled = false; aura.renderOrder = 3;
    S3.root.add(body, lit, aura);
    st.far = { body, lit, aura, all: [body, lit, aura] };
  },
  // Fernbaum und Schein je Ort ein- oder ausblenden (aus: Platz verbaut oder Nahmodell steht)
  farSync() {
    const st = this.st, F = st.far; if (!F) return;
    const m = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), v = this._v || (this._v = new THREE.Vector3()), sc = this._s || (this._s = new THREE.Vector3()), up = this._up || (this._up = new THREE.Vector3(0, 1, 0));
    const P = F.aura.geometry.attributes.position, S = F.aura.geometry.attributes.aSize;
    st.sites.forEach((s, i) => {
      const on = !s.off && !s.near, k = on ? s.H / 13 : 0;
      m.compose(v.set(s.x, s.y - 0.05, s.z), q.setFromAxisAngle(up, s.hk), sc.set(k, k, k));
      F.body.setMatrixAt(i, m); F.lit.setMatrixAt(i, m);
      P.setXYZ(i, s.x, s.y + s.H * 0.5, s.z); S.setX(i, on ? s.H * 1.9 : 0);
    });
    F.body.instanceMatrix.needsUpdate = F.lit.instanceMatrix.needsUpdate = P.needsUpdate = S.needsUpdate = true;
  },
  // Nahmodelle nach Kameraabstand: je Durchgang höchstens eines bauen, weit entfernte freigeben
  lod(G, force) {
    const st = this.st;
    if (!st || (!force && (S3.lodTick || 0) % 12)) return;
    const cp = S3.camera.position, R = (XMAS.near[S3.quality] || 480) * (S3.photo ? 1.5 : 1);
    let built = false, ch = false;
    for (const s of st.sites) {
      const d = s.off ? Infinity : Math.hypot(s.x - cp.x, s.z - cp.z, s.y + s.H / 2 - cp.y);
      if (s.near && d > R * XMAS.keep) { S3.drop(s.near); s.near = null; ch = true; }
      else if ((s.near ? s.stale : d < R) && !built) {
        if (s.near) S3.drop(s.near);
        s.near = this.build(G, s, st); S3.root.add(s.near); s.stale = false; built = ch = true;
      }
      if (!s.near) s.stale = false;
    }
    if (ch) { this.farSync(); S3.castersDirty = true; S3.renderer.shadowMap.needsUpdate = true; }
  },
  // Lichterkette von a nach b ([x, y, z]) mit Durchhang: Draht als Linie, Lämpchen im Abstand step
  chain(C, a, b, sag, step, cols, seed) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(len / step)), O = this._oct || (this._oct = new THREE.OctahedronGeometry(0.06, 0).attributes.position.array);
    let px = a[0], py = a[1], pz = a[2];
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), z = lerp(a[2], b[2], t);
      C.wire.push(px, py, pz, x, y, z); px = x; py = y; pz = z;
      if (k === n) break;
      const cc = cols[(k + seed) % cols.length], gn = xmasGain(cc);
      _col.set(cc);
      const tw = (k + seed) % 7 === 3 ? 0.05 + ((k * 37 + seed * 11) % 90) / 100 : 0, by = y - 0.07;
      for (let i = 0; i < O.length; i += 3) { C.pos.push(x + O[i], by + O[i + 1], z + O[i + 2]); C.col.push(_col.r * gn, _col.g * gn, _col.b * gn); C.tw.push(tw); }
      C.pts.push(x, by, z, _col.r, _col.g, _col.b, 0.6, tw);
    }
  },
  // Nahmodell eines Orts: Baum, Schmuck, Masten und Lichterketten, je Material zu einem Netz zusammengeführt
  // (Koordinaten relativ zum Baum; aLp/aLn = Modellkoordinaten für die Muster des Gebäude-Shaders)
  build(G, s, st) {
    const M = this.M, parts = [], yAt = (x, z) => S3.groundH(x, z) - 0.04;
    const tree = this.mdl(s.tkey);
    parts.push({ m: tree, x: 0, y: s.y - 0.05, z: 0, rot: s.hk });
    for (const it of s.items) {
      if ((it.k === 'schneemann' && !s.snow) || st.dyn.hit(it.x, it.z, it.fr)) continue;
      parts.push({ m: this.mdl(it.k === 'kranz' ? 'kranz' + st.n : it.k), x: it.x - s.x, y: yAt(it.x, it.z), z: it.z - s.z, rot: Math.PI / 2 - it.face });
    }
    // Masten mit Stern; Lichterketten von Mast zu Mast und als Zelt hinauf zum Baum
    const C = { pos: [], col: [], tw: [], pts: [], wire: [] }, tops = s.posts.map((p) => {
      if (!p || st.dyn.hit(p.x, p.z, XMAS.fr.mast)) return null;
      const y = yAt(p.x, p.z);
      parts.push({ m: this.mdl('mast' + p.kind), x: p.x - s.x, y, z: p.z - s.z, rot: Math.PI / 2 - p.face });
      return [p.x - s.x, y + XMAS.postH - 0.05, p.z - s.z];
    });
    const bunt = s.tkey.includes('b', 5), cols = bunt ? [XC.red, XC.gold, XC.green, XC.blue] : [XC.warm], ty = s.y + s.H * 0.74, tr = xmasRad(s.H, s.H * 0.74) * 0.6;
    tops.forEach((a, k) => {
      if (!a) return;
      const b = tops[(k + 1) % tops.length];
      if (b && tops.length > 2) this.chain(C, a, b, 0.75, 0.5, cols, k * 5);
      const d = Math.hypot(a[0], a[2]) || 1;
      this.chain(C, a, [a[0] / d * tr, ty, a[2] / d * tr], 0.9 + s.H * 0.03, 0.55, cols, k * 3 + 1);
    });
    if (C.pos.length) parts.push({ m: { lit: { attributes: { position: { array: C.pos, count: C.pos.length / 3 }, color: { array: C.col }, aTw: { array: C.tw } } }, pts: C.pts }, x: 0, y: 0, z: 0, rot: 0 });

    const grp = new THREE.Group(); grp.position.set(s.x, 0, s.z);
    const cnt = (g) => (g ? g.attributes.position.count : 0);
    // feste Teile (Körper bzw. Schnee): gedreht und verschoben, Normalen mitgedreht
    const solid = (which) => {
      let n = 0; for (const p of parts) n += cnt(p.m[which]);
      if (!n) return null;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), am = new Float32Array(n), lp = new Float32Array(n * 3), ln = new Float32Array(n * 3);
      let o = 0;
      for (const p of parts) {
        const g = p.m[which]; if (!g) continue;
        const A = g.attributes, Pp = A.position.array, Nn = A.normal.array, c = Math.cos(p.rot), sn = Math.sin(p.rot), k = A.position.count;
        for (let i = 0; i < k; i++) {
          const x = Pp[i * 3], y = Pp[i * 3 + 1], z = Pp[i * 3 + 2], j = (o + i) * 3, a = Nn[i * 3], b = Nn[i * 3 + 2];
          pos[j] = x * c + z * sn + p.x; pos[j + 1] = y + p.y; pos[j + 2] = -x * sn + z * c + p.z;
          nor[j] = a * c + b * sn; nor[j + 1] = Nn[i * 3 + 1]; nor[j + 2] = -a * sn + b * c;
        }
        col.set(A.color.array, o * 3); if (A.aMat) am.set(A.aMat.array, o); lp.set(Pp, o * 3); ln.set(Nn, o * 3);
        o += k;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('aMat', new THREE.BufferAttribute(am, 1)); g.setAttribute('aLp', new THREE.BufferAttribute(lp, 3)); g.setAttribute('aLn', new THREE.BufferAttribute(ln, 3));
      g.computeBoundingSphere();
      const me = new THREE.Mesh(g, M.near); me.castShadow = me.receiveShadow = true;
      grp.add(me);
      return me;
    };
    solid('body');
    if (s.snow) solid('roof');
    // Lichter und Lichtscheine
    let nl = 0, np = 0;
    for (const p of parts) { nl += cnt(p.m.lit); np += p.m.pts ? p.m.pts.length / 8 : 0; }
    const lpos = new Float32Array(nl * 3), lcol = new Float32Array(nl * 3), ltw = new Float32Array(nl), hpos = new Float32Array(np * 3), hcol = new Float32Array(np * 3), hsz = new Float32Array(np), htw = new Float32Array(np);
    let o = 0, h = 0;
    for (const p of parts) {
      const c = Math.cos(p.rot), sn = Math.sin(p.rot), g = p.m.lit, Q = p.m.pts;
      if (g) {
        const Pp = g.attributes.position.array, k = g.attributes.position.count;
        for (let i = 0; i < k; i++) { const x = Pp[i * 3], z = Pp[i * 3 + 2], j = (o + i) * 3; lpos[j] = x * c + z * sn + p.x; lpos[j + 1] = Pp[i * 3 + 1] + p.y; lpos[j + 2] = -x * sn + z * c + p.z; }
        lcol.set(g.attributes.color.array, o * 3); ltw.set(g.attributes.aTw.array, o); o += k;
      }
      if (Q) for (let i = 0; i < Q.length; i += 8, h++) {
        hpos[h * 3] = Q[i] * c + Q[i + 2] * sn + p.x; hpos[h * 3 + 1] = Q[i + 1] + p.y; hpos[h * 3 + 2] = -Q[i] * sn + Q[i + 2] * c + p.z;
        hcol[h * 3] = Q[i + 3]; hcol[h * 3 + 1] = Q[i + 4]; hcol[h * 3 + 2] = Q[i + 5]; hsz[h] = Q[i + 6]; htw[h] = Q[i + 7];
      }
    }
    const gl = new THREE.BufferGeometry();
    gl.setAttribute('position', new THREE.BufferAttribute(lpos, 3)); gl.setAttribute('color', new THREE.BufferAttribute(lcol, 3)); gl.setAttribute('aTw', new THREE.BufferAttribute(ltw, 1)); gl.computeBoundingSphere();
    grp.add(new THREE.Mesh(gl, M.bulbs));
    const gh = new THREE.BufferGeometry();
    gh.setAttribute('position', new THREE.BufferAttribute(hpos, 3)); gh.setAttribute('aCol', new THREE.BufferAttribute(hcol, 3)); gh.setAttribute('aSize', new THREE.BufferAttribute(hsz, 1)); gh.setAttribute('aTw', new THREE.BufferAttribute(htw, 1)); gh.computeBoundingSphere();
    const halo = new THREE.Points(gh, M.halo); halo.renderOrder = 3; grp.add(halo);
    if (C.wire.length) { const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(C.wire, 3)); gw.computeBoundingSphere(); grp.add(new THREE.LineSegments(gw, M.wire)); }
    // nachts: warmes Licht auf dem Boden ringsum
    const pool = new THREE.Mesh(S3.drapedDisc(s.x, s.z, s.R + xmasPoolR(s.rank), 14), M.pool); pool.renderOrder = 2; pool.visible = !!st.poolOn;
    pool.position.set(-s.x, 0, -s.z); // die Scheibe liegt schon in Weltkoordinaten
    grp.add(pool); grp.userData.xPool = pool; // nicht „pool“: daran erkennt S3.updateNightLights die Lichtkegel der Flutlichter
    return grp;
  },
};
// Radius des Lichtkreises am Boden über den Baumrand hinaus (m) je Ortsgröße
function xmasPoolR(rank) { return XMAS_SETS[rank].posts[1] + 6; }
