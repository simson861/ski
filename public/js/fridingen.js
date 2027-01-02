'use strict';
// Echte Häuser von Fridingen an der Donau, nach Fotos nachgebaut (LANDMARKS mit `stadt` in data.js). Lage, Drehung,
// Grundriss, Trauf- und Firsthöhe stammen aus dem amtlichen 3D-Gebäudemodell (LoD2, LGL Baden-Württemberg) und aus
// OpenStreetMap, Fassaden, Farben, Fachwerk, Fenster und Tore von den Fotos. Fotos selbst sind nicht enthalten.
//
// Hauskoordinaten: Ursprung in der Mitte der Grundfläche am Boden, x entlang des Firsts, z quer dazu.
// Wände: 0 = +z, 1 = −z (Traufseiten), 2 = +x, 3 = −x (Giebel). Auf einer Wand ist u die Lage von links nach rechts,
// von außen gesehen, 0 in der Hausmitte: Wand 0 u = x, Wand 1 u = −x, Wand 2 u = −z, Wand 3 u = z.
// Fachwerk, Fenster und Tore sind flache Flächen knapp vor der Wand (Balken liegen auch in echt bündig im Putz): ein
// Haus kostet so 1000 bis 3500 Dreiecke. Sockel reichen 2 m unter den Boden, damit kein Haus am Hang schwebt.

const FH = { // Farben
  rot: 0x7a3328, rotW: 0x8c4030, wein: 0x861f28, braun: 0x4a2c1c, dunkel: 0x37251b, grau: 0x6f7a7e, weiss: 0xf3f0e8, creme: 0xeadfc0, putz: 0xd9cfbd,
  sockel: 0xa9a39a, sand: 0xb7a680, tuff: 0xcfc3a8, gruen: 0x2f6b48, holz: 0x7b4a2c, rahmen: 0xf4f2ec, rosa: 0xc9806a, kupfer: 0x6c8b82, gold: 0xd9ad3c, schiefer: 0x46505a,
};
// Buchstaben für Schriftzüge (3 × 5 Punkte je Zeichen, zeilenweise von oben)
const FH_ABC = {
  A: [2, 5, 7, 5, 5], C: [7, 4, 4, 4, 7], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], G: [7, 4, 5, 5, 7], H: [5, 5, 7, 5, 5], I: [2, 2, 2, 2, 2],
  V: [5, 5, 5, 5, 2], X: [5, 5, 2, 5, 5], J: [1, 1, 1, 5, 7], 'Ä': [5, 0, 7, 7, 5],
  K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], N: [7, 5, 5, 5, 5], O: [7, 5, 5, 5, 7], R: [7, 5, 6, 5, 5], S: [7, 4, 7, 1, 7], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], M: [5, 7, 7, 5, 5], P: [7, 5, 7, 4, 4], Z: [7, 1, 2, 4, 7], 'Ü': [5, 0, 5, 5, 7], W: [5, 5, 5, 7, 5], B: [6, 5, 6, 5, 6], 'Ö': [5, 0, 7, 5, 7],
};

// konvexes Vieleck (gegen den Uhrzeigersinn) auf ein zweites zuschneiden
function fhClip(P, Q) {
  for (let i = 0; i < Q.length && P.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], s = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), R = [];
    for (let k = 0; k < P.length; k++) {
      const p = P[k], q = P[(k + 1) % P.length], sp = s(p), sq = s(q);
      if (sp >= 0) R.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); R.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    P = R;
  }
  return P;
}

// Balkenfarbe wie an verwittertem Holz in der Sonne: etwas heller und weniger satt als die Farbkarte
function fhHolz(c) { const r = c >> 16, g = (c >> 8) & 255, b = c & 255, m = (r + g + b) / 3, f = (v) => Math.min(255, Math.round((v * 0.8 + m * 0.2) * 1.22 + 6)); return (f(r) << 16) | (f(g) << 8) | f(b); }

class FHaus {
  // rc: Dachfarbe als Tönung der roten Ziegel (sonst PAL.snow = unverändert), siehe matRoof in scene.js
  // L × T Grundfläche, e Traufhöhe (Zahl oder [−z, +z]), f Firsthöhe, v Lage des Firsts quer (z)
  constructor(L, T, e, f, v = 0) {
    this.B = new GB(); this.R = new GB(); this.W = new GB(); this.lights = [];
    this.x = L / 2; this.z = T / 2; this.e = Array.isArray(e) ? e : [e, e]; this.f = f; this.v = v; this.ox = 0; this.oz = 0; this.tief = 2; // so weit reichen die Mauern unter den Boden
  }
  // Teilbau (Anbau, Turm) mit eigener Mitte, zeichnet in dieselben Netze; quer: First entlang z
  teil(cx, cz, L, T, e, f, v = 0, quer = false) {
    const h = new FHaus(L, T, e, f, v); h.B = this.B; h.R = this.R; h.W = this.W; h.lights = this.lights; h.ox = this.ox + cx; h.oz = this.oz + cz; h.quer = quer; h.tief = this.tief; h.rc = this.rc;
    return h;
  }
  w3(x, y, z) { return this.quer ? [this.ox + z, y, this.oz - x] : [this.ox + x, y, this.oz + z]; }
  // Punkt auf einer Wand; at: andere Wandebene (Gauben, Vorbauten)
  p(s, u, y, off = 0, at) {
    if (s === 0) return this.w3(u, y, (at ?? this.z) + off);
    if (s === 1) return this.w3(-u, y, -(at ?? this.z) - off);
    if (s === 2) return this.w3((at ?? this.x) + off, y, -u);
    return this.w3(-(at ?? this.x) - off, y, u);
  }
  // ebenes Vieleck im Raum (gegen den Uhrzeigersinn von außen)
  fl(G, P, color) {
    if (P.length < 3) return this;
    _col.set(color);
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return this; nx /= l; ny /= l; nz /= l;
    for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { G.pos.push(q[0], q[1], q[2]); G.nor.push(nx, ny, nz); G.col.push(_col.r, _col.g, _col.b); G.mats.push(G.m); }
    return this;
  }
  // Vieleck auf einer Wand ([u, y])
  wf(G, s, P, off, color, at) { return this.fl(G, P.map(([u, y]) => this.p(s, u, y, off, at)), color); }
  // flacher Kasten vor der Wand: Vorderseite und vier Schmalseiten; u Mitte, y Unterkante
  ka(G, s, u, y, w, h, o0, o1, color, at) {
    const a = u - w / 2, b = u + w / 2, t = y + h, p = (q, r, o) => this.p(s, q, r, o, at);
    this.fl(G, [p(a, y, o1), p(b, y, o1), p(b, t, o1), p(a, t, o1)], color);
    this.fl(G, [p(a, t, o1), p(b, t, o1), p(b, t, o0), p(a, t, o0)], color); this.fl(G, [p(b, y, o1), p(a, y, o1), p(a, y, o0), p(b, y, o0)], color);
    this.fl(G, [p(a, y, o0), p(a, y, o1), p(a, t, o1), p(a, t, o0)], color); return this.fl(G, [p(b, y, o1), p(b, y, o0), p(b, t, o0), p(b, t, o1)], color);
  }
  // halbe Breite einer Wand und ihr Umriss (Giebel als Fünfeck)
  hb(s) { return s < 2 ? this.x : this.z; }
  um(s) {
    const y = -this.tief;
    if (s < 2) return [[-this.x, y], [this.x, y], [this.x, this.e[s ? 0 : 1]], [-this.x, this.e[s ? 0 : 1]]];
    const l = s === 2 ? 1 : 0; // links von außen: +z an Wand 2, −z an Wand 3
    return [[-this.z, y], [this.z, y], [this.z, this.e[1 - l]], [s === 2 ? -this.v : this.v, this.f], [-this.z, this.e[l]]];
  }
  // Wände in Streifen [bis Höhe, Farbe, Muster]; nur: Liste der Wände
  wand(list, nur = [0, 1, 2, 3]) {
    for (const s of nur) {
      let y0 = -this.tief;
      for (const [y1, c, m] of list) {
        this.B.mt(m ?? MT.PLASTER);
        this.wf(this.B, s, fhClip(this.um(s), [[-99, y0], [99, y0], [99, y1], [-99, y1]]), 0, c); y0 = y1;
      }
    }
    this.B.mt(MT.PLAIN); return this;
  }
  // liegt (u, y) auf der Wand (mit etwas Abstand zur Dachschräge)?
  drin(s, u, y) { const P = this.um(s); return P.every((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (u - a[0])) / l > 0.12; }); }
  // Balken von a nach b ([u, y]) der Breite w, am Wandumriss abgeschnitten
  ba(s, a, b, w, color, off = 0.05) {
    color = fhHolz(color);
    const du = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(du, dy) || 1, nu = -dy / l * w / 2, ny = du / l * w / 2;
    return this.wf(this.B, s, fhClip([[a[0] - nu, a[1] - ny], [b[0] - nu, b[1] - ny], [b[0] + nu, b[1] + ny], [a[0] + nu, a[1] + ny]], this.um(s)), off, color);
  }
  // Fachwerk eines Geschosses von y0 bis y1. Muster: ein Zeichen je Gefach zwischen zwei Pfosten:
  //   . leer   / \ Strebe   X Kreuz   x kleines Kreuz in der Brüstung   c geschweiftes Kreuz   v Fußstreben   | kurzer Pfosten
  // o: r Zahl der Riegel (2), u [von, bis] (ganze Wand), b Balkenbreite (0.2), k Balkenköpfe an der Schwelle, d Doppelschwelle
  fa(s, y0, y1, muster, color, o = {}) {
    const h = this.hb(s), [u0, u1] = o.u || [-h, h], n = muster.length, bw = (u1 - u0) / n, b = o.b || 0.2, r = o.r ?? 2, H = y1 - y0, br = y0 + H * 0.36;
    this.B.mt(MT.PLAIN);
    this.ba(s, [u0, y0 + b / 2], [u1, y0 + b / 2], b * 1.15, color); this.ba(s, [u0, y1 - b / 2], [u1, y1 - b / 2], b * 1.1, color);
    if (o.d) this.ba(s, [u0, y0 - 0.25], [u1, y0 - 0.25], b * 0.9, color);
    for (let k = 1; k <= r; k++) { const y = r === 2 ? y0 + H * (k === 1 ? 0.36 : 0.7) : y0 + H * k / (r + 1); this.ba(s, [u0, y], [u1, y], b * 0.75, color, 0.04); }
    for (let i = 0; i <= n; i++) { const u = clamp(u0 + i * bw, u0 + b / 2, u1 - b / 2); this.ba(s, [u, y0], [u, y1], i % n ? b * 0.9 : b * 1.3, color, 0.06); }
    for (let i = 0; i < n; i++) {
      const c = muster[i], a = u0 + i * bw + b / 2, e = a + bw - b, m = (a + e) / 2, w = b * 0.75;
      if (c === '/' || c === 'X') this.ba(s, [a + bw * 0.12, y0], [e - bw * 0.12, y1], w, color);
      if (c === '\\' || c === 'X') this.ba(s, [e - bw * 0.12, y0], [a + bw * 0.12, y1], w, color);
      if (c === 'x') { this.ba(s, [a, y0 + b], [e, br], w, color); this.ba(s, [e, y0 + b], [a, br], w, color); }
      if (c === 'v') { this.ba(s, [m, y0 + b], [a, br], w, color); this.ba(s, [m, y0 + b], [e, br], w, color); }
      if (c === '|') this.ba(s, [m, y0], [m, br], w, color);
      if (c === 'c') for (const q of [-1, 1]) for (let k = 0; k < 4; k++) {
        const g = (t) => [m + q * Math.min(bw * 0.4, 0.55) * Math.pow(Math.abs(t * 2 - 1), 1.7), y0 + b + (br - y0 - b) * t];
        this.ba(s, g(k / 4), g((k + 1) / 4), w * 1.25, color);
      }
    }
    if (o.k) { this.B.mt(MT.BOARD); for (let i = 0; i <= o.k; i++) { const u = lerp(u0 + 0.15, u1 - 0.15, i / o.k); if (this.drin(s, u, y0 + 0.15)) this.ka(this.B, s, u, y0 - 0.12, 0.2, 0.22, 0, 0.24, color); } this.B.mt(MT.PLAIN); }
    return this;
  }
  // Umriss eines Fensters: b 0 eckig, 1 Rundbogen, 2 Stichbogen
  bogen(u, y, w, h, b) {
    const P = [[u - w / 2, y], [u + w / 2, y]], a = w / 2;
    if (!b) return P.concat([[u + a, y + h], [u - a, y + h]]);
    const rise = b === 1 ? a : a * 0.35, n = b === 1 ? 8 : 4;
    for (let i = 0; i <= n; i++) { const t = b === 1 ? Math.PI * i / n : 0, q = 1 - 2 * i / n; P.push(b === 1 ? [u + Math.cos(t) * a, y + h - rise + Math.sin(t) * a] : [u + q * a, y + h - rise * q * q]); }
    return P;
  }
  // Fenster: u Mitte (oder Liste), y Brüstung. o: k Einfassung (Farbe), kb deren Breite, f Rahmen, n × r Scheiben, s Läden
  // (Farbe), sz Ladenmuster (Winkel), b Bogen, bl Blumen, si Fensterbank, g Lichtschein, at Wandebene
  fe(s, us, y, w, h, o = {}) {
    for (const u of Array.isArray(us) ? us : [us]) {
      const kb = o.kb ?? 0.13, n = o.n ?? 2, r = o.r ?? 2, at = o.at;
      if (o.k != null) { this.B.mt(MT.PLAIN); if (o.b) this.wf(this.B, s, this.bogen(u, y - kb, w + kb * 2, h + kb * 2, o.b), 0.08, o.k, at); else this.ka(this.B, s, u, y - kb, w + kb * 2, h + kb * 2, 0, 0.08, o.k, at); }
      if (!o.b) { // eckiges Fenster: eine Fläche, Laibung, Rahmen und Scheiben zeichnet der Fenster-Shader
        const q = this.p(s, u, y, 0.13, at), a = u - w / 2, b = u + w / 2, A = this.p(s, a, y, 0.13, at), E = this.p(s, b, y, 0.13, at), O = this.p(s, u, y, 1.13, at);
        this.W.win(A, E, this.p(s, b, y + h, 0.13, at), this.p(s, a, y + h, 0.13, at), [O[0] - q[0], 0, O[2] - q[2]], o.f ?? FH.rahmen, w, h, fenArt(n, Math.min(r, 6)), hash01(Math.round(u * 20) + s * 900, Math.round(y * 20), Math.round(this.x * 40 + this.ox * 7)));
      } else {
      this.B.mt(MT.PLAIN); this.wf(this.B, s, this.bogen(u, y, w, h, o.b), 0.11, o.f ?? FH.rahmen, at);
      const t = Math.min(0.07, w * 0.08), gw = (w - t * (n + 1)) / n, top = o.b ? h - (o.b === 1 ? w / 2 : w * 0.17) : h, gh = (top - t * (r + 1)) / r;
      this.W.mt(MT.PLAIN);
      for (let i = 0; i < n; i++) for (let k = 0; k < r; k++) { const a = u - w / 2 + t + i * (gw + t), c = y + t + k * (gh + t); this.wf(this.W, s, [[a, c], [a + gw, c], [a + gw, c + gh], [a, c + gh]], 0.15, PAL.win, at); }
      if (o.b) { const c = this.bogen(u, y, w - t * 2, h - t, o.b).slice(2); this.wf(this.W, s, c, 0.15, PAL.win, at); }
      }
      if (o.si !== 0) { this.ka(this.B, s, u, y - 0.1, w + 0.24, 0.08, 0, 0.2, o.si ?? o.k ?? 0xcfc8ba, at); if (!o.bl) { this.R.mt(MT.SCHNEE); this.wf(this.R, s, [[u - w / 2 - 0.1, y - 0.03], [u + w / 2 + 0.1, y - 0.03], [u + w / 2 + 0.06, y + 0.07], [u - w / 2 - 0.06, y + 0.07]], 0.22, PAL.snow, at); const S = (e, yy, of) => this.p(s, u + e, yy, of, at), k = w / 2 + 0.06; this.fl(this.R, [S(-k, y + 0.07, 0.22), S(k, y + 0.07, 0.22), S(k, y + 0.1, 0.13), S(-k, y + 0.1, 0.13)], PAL.snow); this.R.mt(MT.PLAIN); } }
      if (o.s != null) for (const q of [-1, 1]) {
        const lw = w * 0.52, lu = u + q * (w / 2 + (o.k != null ? kb : 0.02) + lw / 2 + 0.02);
        this.B.mt(MT.BOARD); this.ka(this.B, s, lu, y - 0.04, lw, h + 0.08, 0.02, 0.12, o.s, at); this.B.mt(MT.PLAIN);
        if (o.sz) this.wf(this.B, s, [[lu - lw / 2, y + h * 0.22], [lu, y + h * 0.5], [lu, y + h * 0.78], [lu - lw / 2, y + h * 0.5]], 0.15, o.sz, at), this.wf(this.B, s, [[lu, y + h * 0.5], [lu + lw / 2, y + h * 0.22], [lu + lw / 2, y + h * 0.5], [lu, y + h * 0.78]], 0.15, o.sz, at);
      }
      if (o.bl) { this.B.mt(MT.BOARD); this.ka(this.B, s, u, y - 0.32, w + 0.1, 0.24, 0.1, 0.38, PAL.woodD, at); this.B.mt(MT.BLUMEN); this.ka(this.B, s, u, y - 0.1, w + 0.16, 0.24, 0.12, 0.42, o.bl === true ? 0xd6453a : o.bl, at); this.B.mt(MT.PLAIN); }
      if (o.g) { const q = this.p(s, u, y + h / 2, 0.6, at); this.lights.push([q[0], q[1], q[2], o.g]); }
    }
    return this;
  }
  // Tür oder Tor: k Gewände, b Bogen, m Muster des Blatts, t geteilt (zwei Flügel)
  to(s, u, w, h, color, o = {}) {
    // Rahmen mit Tiefe (Gewände in Farbe k oder Holzrahmen), das Blatt liegt dahinter
    const y = o.y ?? 0, at = o.at, um = (d) => { const Q = this.bogen(u, y - 0.3, w + d * 2, h + 0.3 + d, o.b); return [Q[0], ...Q.slice(2).reverse(), Q[1]]; }, K = ([a, v], f) => this.p(s, a, v, f, at);
    const ring = (I, A, o0, oi, o1, c) => { for (let i = 0; i + 1 < I.length; i++) { const a = I[i], b = I[i + 1], e = A[i], f = A[i + 1]; this.fl(this.B, [K(e, o1), K(a, o1), K(b, o1), K(f, o1)], c); if (oi < o1) this.fl(this.B, [K(a, o1), K(a, oi), K(b, oi), K(b, o1)], c); if (o0 < o1) this.fl(this.B, [K(f, o1), K(f, o0), K(e, o0), K(e, o1)], c); } };
    this.B.mt(MT.PLAIN); ring(um(0), um(o.k != null ? 0.2 : 0.09), 0, 0.11, 0.22, o.k ?? dunkler(color, 0.72)); ring(um(-0.045), um(0), 1, 1, 0.12, dunkler(color, 0.5));
    this.B.mt(o.m ?? MT.BOARD); this.wf(this.B, s, this.bogen(u, y - 0.3, w, h + 0.3, o.b), 0.11, color, at); this.B.mt(MT.PLAIN);
    if (o.t) { this.wf(this.B, s, [[u - 0.02, y], [u + 0.02, y], [u + 0.02, y + h * 0.94], [u - 0.02, y + h * 0.94]], 0.125, 0x241a14, at); this.ka(this.B, s, u + 0.09, y + Math.min(1.1, h * 0.42), 0.04, 0.24, 0.11, 0.18, 0x2c2a28, at); }
    if (o.gl) { const p = (a, v) => this.p(s, a, v, 0.13, at), g = w * 0.32, N = this.p(s, u, y, 1.13, at), A = p(u, y); this.W.win(p(u - g, y + h * 0.5), p(u + g, y + h * 0.5), p(u + g, y + h * 0.9), p(u - g, y + h * 0.9), [N[0] - A[0], 0, N[2] - A[2]], dunkler(color, 0.8), g * 2, h * 0.4, fenArt(w > 1.5 ? 2 : 1, 1), hash01(Math.round(u * 20) + s * 900, 7, Math.round(this.x * 40))); }
    return this;
  }
  // Schriftzug, h Buchstabenhöhe, u linker Rand
  text(s, u, y, str, h, color, at) {
    const q = h / 5; this.B.mt(MT.PLAIN);
    for (const c of str) {
      const G = FH_ABC[c];
      if (G) G.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row & (4 >> i)) { let n = 1; while (i + n < 3 && row & (4 >> (i + n))) n++; const a = u + i * q, t = y + h - j * q; this.wf(this.B, s, [[a, t - q], [a + n * q, t - q], [a + n * q, t], [a, t]], 0.09, color, at); i += n; } });
      u += q * (c === ' ' ? 3 : 4);
    }
    return this;
  }
  // Satteldach: m Deckung, o Überstand Traufe, g Überstand Giebel, br Farbe der Ortgangbretter, ein Giebel (1 = +x, −1 = −x),
  // der ohne Ortgang an einen anderen Bauteil stößt, l Lücke in der Traufe [Seite 1/−1, x0, x1] vor einem Quergiebel
  dach(m = MT.ROOF_R, o = {}) {
    const ot = o.o ?? 0.6, og = o.g ?? 0.45, X = this.x, B = this.B, R = this.R, c = this.rc ?? PAL.snow, th = 0.2, br = o.br ?? PAL.woodD, W = (x, y, z) => this.w3(x, y, z);
    for (const q of [-1, 1]) {
      const zw = q * this.z, e = this.e[q < 0 ? 0 : 1], m0 = (this.f - e) / Math.abs(zw - this.v), ze = zw + q * ot, ye = e - m0 * ot, a = -X - (o.ein === -1 ? 0 : og), b = X + (o.ein === 1 ? 0 : og);
      const T = (y) => y + th, quad = (P) => (q > 0 ? P : P.slice().reverse());
      // Teilstücke entlang der Traufe: vor einem Quergiebel endet die Dachfläche an der Wand statt am Überstand
      const L = o.l && o.l[0] === q ? [[a, o.l[1], 0], [o.l[1], o.l[2], 1], [o.l[2], b, 0]] : [[a, b, 0]];
      for (const [x0, x1, kurz] of L) {
        const zt = kurz ? zw - q * 0.1 : ze, yt = kurz ? e + m0 * 0.1 : ye;
        R.mt(m); this.fl(R, quad([W(x0, T(yt), zt), W(x1, T(yt), zt), W(x1, T(this.f), this.v), W(x0, T(this.f), this.v)]), c);
        B.mt(MT.BOARD); this.fl(B, quad([W(x1, yt, zt), W(x0, yt, zt), W(x0, this.f, this.v), W(x1, this.f, this.v)]), PAL.woodD); B.mt(MT.PLAIN);
        if (kurz) continue;
        if (ze) { const O = W(0, 0, q), N0 = W(0, 0, 0), aus = [O[0] - N0[0], O[2] - N0[2]]; this.wulst(W(x0, T(ye), ze), W(x1, T(ye), ze), aus, m0, 0.24); }
        R.mt(m); this.fl(R, quad([W(x0, ye + 0.02, ze), W(x1, ye + 0.02, ze), W(x1, T(ye), ze), W(x0, T(ye), ze)]), c);
        if (!o.rinne) B.tube([W(x0, ye + 0.05, ze + q * 0.07), W(x1, ye + 0.05, ze + q * 0.07)], 0.08, 0x5b5148, 5);
      }
      B.mt(MT.PLAIN);
      for (const [x, k] of [[a, -1], [b, 1]]) { if (o.ein === k) continue; { const O = W(k, 0, 0), N0 = W(0, 0, 0); this.wulst(W(x, T(ye), ze), W(x, T(this.f), this.v), [O[0] - N0[0], O[2] - N0[2]], 0, 0.18); } const P = [W(x, ye - 0.08, ze), W(x, T(ye), ze), W(x, T(this.f), this.v), W(x, this.f - 0.12, this.v)]; this.fl(B, (q > 0) === (k > 0) ? P.slice().reverse() : P, br); this.fl(B, (q > 0) === (k > 0) ? P : P.slice().reverse(), br); }
    }
    R.mt(MT.PLAIN); return this;
  }
  wulst(a, b, aus, st, d) { // Schnee an einer Dachkante (schneeWulst in models.js)
    const R = this.R; _col.set(PAL.snow); const c = [_col.r, _col.g, _col.b];
    schneeWulst((p, q, r, N) => { [p, q, r].forEach((k, i) => { R.pos.push(k[0], k[1], k[2]); R.nor.push(...N[i]); R.col.push(...c); R.mats.push(MT.SCHNEE); }); }, a, b, aus, st, d, hash01(Math.round(a[0] * 9), Math.round(a[2] * 9), 5));
  }
  hoehe(z) { return z > this.v ? this.f - (this.f - this.e[1]) * (z - this.v) / (this.z - this.v) : this.f - (this.f - this.e[0]) * (this.v - z) / (this.z + this.v); }
  // Gauben auf der Dachseite s (0/1): Schleppgaube mit flacherem Dach. us Mitten, w Breite, y Unterkante, h Höhe vorn
  ga(s, us, w, y, h, o = {}) {
    const q = s ? -1 : 1, e = this.e[s ? 0 : 1], hz = this.z - q * this.v, m = (this.f - e) / hz, md = o.md ?? 0.32, at = (this.f - y) / m + q * this.v, d = h / (m - md), c = o.c ?? FH.weiss, yb = y + h + md * d;
    for (const u of us) {
      const a = u - w / 2, b = u + w / 2, P = (uu, yy, off) => this.p(s, uu, yy, off, at); { const O = P(u, 0, 1), N0 = P(u, 0, 0); this.wulst(P(a - 0.15, y + h - md * 0.25 + 0.14, 0.25), P(b + 0.15, y + h - md * 0.25 + 0.14, 0.25), [O[0] - N0[0], O[2] - N0[2]], md, 0.18); }
      this.B.mt(MT.PLASTER); this.fl(this.B, [P(a, y, 0), P(b, y, 0), P(b, y + h, 0), P(a, y + h, 0)], c);
      this.fl(this.B, [P(a, y, 0), P(a, y + h, 0), P(a, yb, -d)], c); this.fl(this.B, [P(b, y, 0), P(b, yb, -d), P(b, y + h, 0)], c);
      const t = 0.14, ov = 0.25, y1 = y + h - md * ov;
      this.R.mt(o.m ?? MT.ROOF_R); this.fl(this.R, [P(a - 0.15, y1 + t, ov), P(b + 0.15, y1 + t, ov), P(b + 0.15, yb + t + 0.05, -d), P(a - 0.15, yb + t + 0.05, -d)], PAL.snow);
      this.fl(this.R, [P(a - 0.15, y1, ov), P(b + 0.15, y1, ov), P(b + 0.15, y1 + t, ov), P(a - 0.15, y1 + t, ov)], PAL.snow); this.R.mt(MT.PLAIN);
      this.B.mt(MT.PLAIN);
      for (const k of [-1, 1]) { const x = k < 0 ? a - 0.15 : b + 0.15, T = [P(x, y1, ov), P(x, yb + 0.05, -d), P(x, yb + t + 0.05, -d), P(x, y1 + t, ov)]; this.fl(this.B, k > 0 ? T : T.reverse(), o.br ?? PAL.woodD); }
      if (o.fa != null) { this.ka(this.B, s, a + 0.07, y, 0.14, h, 0, 0.04, o.fa, at); this.ka(this.B, s, b - 0.07, y, 0.14, h, 0, 0.04, o.fa, at); }
      const n = o.n ?? 1, fw = o.fw ?? Math.min(0.95, (w - 0.3) / n - 0.12);
      this.fe(s, Array.from({ length: n }, (_, i) => u + (i - (n - 1) / 2) * ((w - 0.2) / n)), y + 0.16, fw, h - 0.34, { at, ...(o.fe || {}) });
    }
    return this;
  }
  kamin(x, z, w = 0.7, h = 1.3, c = 0xb9b1a4) {
    const y = this.hoehe(z), p = this.w3(x, 0, z); this.B.mt(MT.PLASTER).box(w, h + 1, w, p[0], y - 0.9, p[2], c); this.B.mt(MT.PLAIN).box(w + 0.16, 0.1, w + 0.16, p[0], y + h + 0.1, p[2], 0x6d675e);
    this.R.mt(MT.SNOW).box(w + 0.1, 0.1, w + 0.1, p[0], y + h + 0.2, p[2], PAL.snow); this.R.mt(MT.PLAIN); return this;
  }
  // Quader in Hauskoordinaten
  bx(w, h, d, x, y, z, color, m = MT.PLAIN) { const p = this.w3(x, y, z); this.B.mt(m).box(this.quer ? d : w, h, this.quer ? w : d, p[0], y, p[2], color); this.B.mt(MT.PLAIN); return this; }
  fallrohr(s, u) { const y = this.e[s === 1 ? 0 : 1] - 0.2; this.B.tube([this.p(s, u, y, 0.14), this.p(s, u, 0, 0.14)], 0.055, 0x5b4a3c, 4); return this; }
  fertig() { for (const G of [this.B, this.R, this.W]) G.mt(MT.PLAIN); return { body: this.B.build(), roof: this.R.build(), win: this.W.build(), lights: this.lights }; }
}

// Zwiebel- oder Spitzhelm als Drehkörper mit n Ecken, kantig schattiert
function fhHelm(G, prof, n, x, y, z, color) { G.add(new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), n), color, G.mat(x, y, z, Math.PI / n)); }

// Bahnhof der Donautalbahn (um 1890): Tuffstein, Schindeln, verbretterter Kniestock. −z = Gleis, +z = Vorplatz. Dieselbe Bauart
// steht in Fridingen und Mühlheim, o: Maße, Farben und Stationsname
function fhBahnhof(o = {}) {
  const h = new FHaus(o.L || 17.5, o.T || 9.8, 10.7, 13.8), t = o.stein ?? 0xb39c74, sch = o.sch ?? 0xb5ab84, br = o.br ?? 0xa99a72, zg = o.zg ?? 0xb0603e, sd = o.sd ?? 0x9a6a5c, B = h.B, lad = o.lad ?? 0x6d7f78, fe = { f: FH.rahmen, k: 0x8f866a, kb: 0.12, s: lad };
  const mats = [[0.9, 0xb9a986, MT.STONE], [4.35, t, MT.STONE], [7.75, sch, MT.SCHINDEL], [99, br, MT.BOARD]];
  h.wand(mats); h.dach(MT.ROOF_G, { o: 1.1, g: 0.9, br: 0x8a7a58, l: [1, -4.25, 4.25] });
  for (let s = 0; s < 4; s++) { const b = h.hb(s); h.ka(B, s, 0, 0.8, b * 2 + 0.3, 0.14, 0, 0.14, 0xc4b490); h.ka(B, s, 0, 4.3, b * 2 + 0.2, 0.18, 0, 0.14, sd); h.ka(B, s, 0, 7.72, b * 2 + 0.2, 0.2, 0, 0.12, 0x8a7d58); for (let i = 0; i < b * 2 / 0.7 - 1; i++) h.ka(B, s, -b + 0.5 + i * 0.7, 7.45, 0.18, 0.28, 0, 0.1, 0x8a7d58); }
  const bog = (H, s, u, w, hh, tuer) => { H.wf(B, s, H.bogen(u, 0.9, w + 0.75, hh + 0.4, 1), 0.06, zg); H.wf(B, s, [[u - w / 2 - 0.4, 0.9], [u + w / 2 + 0.4, 0.9], [u + w / 2 + 0.4, 0.9 + hh - w / 2], [u - w / 2 - 0.4, 0.9 + hh - w / 2]], 0.07, t); if (tuer) H.to(s, u, w, hh, 0x5a3626, { y: 0.9, b: 1, k: sd, gl: 1, t: 1 }); else H.fe(s, [u], 1.35, w, hh - 0.45, { f: FH.rahmen, k: sd, kb: 0.14, b: 1, n: 2, r: 2 }); };
  // Vorplatz: vorgezogener Mittelbau mit Quergiebel
  const m = h.teil(0, h.z - 1.8, 4.2, 7.9, 10.4, 13.6, 0, true); m.wand(mats.slice(0, 3).concat([[99, sch, MT.SCHINDEL]]), [3]); m.dach(MT.ROOF_G, { g: 0.9, o: 0.7, br: 0x9a8c66 }); // Wand 3 liegt bei +z
  { const vz = 3, k = m; k.ka(B, vz, 0, 4.3, 8.0, 0.18, 0, 0.14, sd); k.ka(B, vz, 0, 7.72, 8.0, 0.2, 0, 0.12, 0x8a7d58); bog(k, vz, -1.05, 1.45, 3.0); bog(k, vz, 1.05, 1.45, 3.2, 1); k.fe(vz, [-1.0, 1.0], 5.3, 0.85, 1.5, fe); k.fe(vz, [-0.45, 0.45], 9.2, 0.72, 1.35, { f: FH.rahmen, k: 0x8f866a, kb: 0.1 }); B.mt(MT.BOARD); for (const u of [-1.15, 1.15]) k.ka(B, vz, u, 9.15, 0.4, 1.45, 0.02, 0.12, lad); B.mt(MT.PLAIN); for (const u of [-3.6, 3.6]) limbBox(B, k.p(vz, u, 9.6, 0.05), k.p(vz, u, 10.6, 0.75), 0.14, 0.14, 0x8a7a58); for (let i = 0; i < 3; i++) { const p = k.p(vz, 0.6, 0, 1.0 - i * 0.3); B.box(3.4, 0.3, 0.7, p[0], i * 0.3, p[2], sd); } h.lights.push([1.05, 3.6, h.z + 1.2, 7]); }
  for (const s of [0, 1]) for (const u of s ? [-6.6, -2.2, 2.2, 6.6] : [-6.4, 6.4]) { bog(h, s, u, s ? 1.35 : 1.15, s ? 3.1 : 2.8, s); h.fe(s, [u], 5.3, 0.85, 1.5, fe); h.fe(s, [u - 0.38, u + 0.38], 8.7, 0.5, 1.05, { f: FH.rahmen, k: 0x8f866a, kb: 0.08, n: 1, r: 1 }); }
  // Giebelseiten mit Stationsschild
  for (const s of [2, 3]) { bog(h, s, 0, 1.2, 2.9); for (const u of [-3.4, 3.4]) { h.wf(B, s, h.bogen(u, 1.4, 1.3, 2.6, 1), 0.06, zg); h.wf(B, s, h.bogen(u, 1.4, 0.8, 2.2, 1), 0.09, 0xa08a64); h.fe(s, [u], 5.4, 0.6, 1.35, { f: FH.rahmen, k: 0x8f866a }); h.fe(s, [u * 0.94], 8.7, 0.5, 0.5, { f: 0xe4e0d2, k: 0x8f866a, n: 1, r: 1, si: 0 }); }
    h.fe(s, [0], 5.3, 1.7, 1.5, { ...fe, n: 2 }); h.fe(s, [0], 8.75, 1.7, 1.4, { ...fe, n: 3 }); h.ka(B, s, 0, 4.05, 2.9, 0.85, 0, 0.16, sd); h.ka(B, s, 0, 4.15, 2.6, 0.62, 0.16, 0.2, 0xeee8d4); const at = h.x + 0.14; h.text(s, o.u ?? -1.13, 4.27, o.name || 'FRIDINGEN', 0.36, 0x23211f, at);
    for (const u of [-4.2, 0, 4.2]) limbBox(B, h.p(s, u, (u ? 10.3 : 12.3), 0.05), h.p(s, u, (u ? 11.1 : 13.4), 0.8), 0.14, 0.14, 0x8a7a58); }
  // Bahnsteigdach auf Eisenkonsolen, Uhr
  { const z = -h.z; B.mt(MT.METAL); h.fl(B, [[5.8, 3.95, z - 2.6], [-8.4, 3.95, z - 2.6], [-8.4, 4.4, z], [5.8, 4.4, z]], 0x6d6a64); h.fl(B, [[-8.4, 3.9, z - 2.6], [5.8, 3.9, z - 2.6], [5.8, 4.35, z], [-8.4, 4.35, z]], 0x55524d); B.mt(MT.PLAIN); h.R.mt(MT.SNOW); h.fl(h.R, [[5.8, 4.05, z - 2.6], [-8.4, 4.05, z - 2.6], [-8.4, 4.5, z], [5.8, 4.5, z]], PAL.snow); h.R.mt(MT.PLAIN); for (const x of [-8.1, -4.4, 0, 4.4]) { B.tube([[x, 2.6, z - 0.05], [x, 3.9, z - 2.3]], 0.05, 0x3a3a3c, 5); } h.lights.push([-4, 3.5, z - 1.4, 8], [2.5, 3.5, z - 1.4, 8]); }
  h.kamin(-5.2, 0.6, 0.8, 1.0, 0xb8603a); h.kamin(6.4, 0.6, 0.75, 2.2, 0x5e5248);
  return h.fertig();
}

const FRIDINGEN = {
  // Rathaus, Kirchplatz 2 (1870er): zwei Geschosse mit Sandsteingliederung, Mansarde, Dachreiter. −z = Platzseite, +x = Norden
  rathaus() {
    const L = 24.35, T = 12.05, h = new FHaus(L, T, 9.9, 15.8), w = 0xf3f1ec, s = 0xbdb19a, B = h.B, R = h.R, dk = 0x4b2c20;
    h.um = (q) => { const b = h.hb(q); return [[-b, -2], [b, -2], [b, 9.9], [-b, 9.9]]; };
    h.wand([[1.3, 0xaba291, MT.STONE], [9.9, w]]);
    for (let q = 0; q < 4; q++) {
      const b = h.hb(q);
      h.ka(B, q, 0, 1.2, b * 2 + 0.2, 0.18, 0, 0.12, s); h.ka(B, q, 0, 5.35, b * 2 + 0.2, 0.22, 0, 0.14, s); h.ka(B, q, 0, 6.05, b * 2 + 0.2, 0.18, 0, 0.12, s); h.ka(B, q, 0, 9.55, b * 2 + 0.5, 0.35, 0, 0.3, s);
      for (const k of [-1, 1]) { B.mt(MT.STONE); h.ka(B, q, k * (b - 0.5), 1.3, 1, 8.3, 0, 0.09, s); B.mt(MT.PLAIN); }
    }
    const eg = { k: s, kb: 0.24, f: dk, b: 1, r: 2, g: 0 }, og = { k: s, kb: 0.22, f: dk, b: 2, r: 3 };
    const ax = [-10.2, -7.6, -4.2, -1.45, 1.45, 4.2, 7.6, 10.2];
    for (const q of [0, 1]) {
      for (const k of [-5.9, 5.9]) { h.ka(B, q, k, 1.3, 0.7, 8.3, 0, 0.09, s); }
      h.fe(q, q ? ax.filter((u) => Math.abs(u) > 2) : ax, 2.15, 1.15, 2.35, eg); h.fe(q, ax, 6.75, 1.15, 2.2, og);
      for (const u of ax.slice(2, 6)) h.ka(B, q, u, 6.25, 1.3, 0.35, 0, 0.1, 0x9d8f6e);
    }
    h.fe(1, [-4.2], 2.15, 1.15, 2.35, { ...eg, g: 6 });
    for (const q of [2, 3]) { h.fe(q, [-3.7, 0, 3.7], 2.15, 1.15, 2.35, eg); h.fe(q, [-3.7, 0, 3.7], 6.75, 1.15, 2.2, og); }
    // Zwei Portale mit Oberlicht, Treppe, Schrift, Fahnenmasten, Kellerfenster
    for (const u of [-1.45, 1.45]) h.to(1, u, 1.6, 3.35, 0x4a2219, { y: 1.1, b: 1, k: s, t: 1 });
    for (let i = 0; i < 4; i++) h.bx(7.4 - i * 0.5, 0.28, 2.2 - i * 0.5, 0, i * 0.27, -T / 2 - 1.1 + i * 0.25, 0xb9b2a4, MT.STONE);
    h.text(1, -11.0, 5.62, 'RATHAUS', 0.42, 0x3a3029);
    for (const u of [-3.1, 3.1]) { const p = h.p(1, u, 0, 2.6); B.tube([[p[0], 0, p[2]], [p[0], 9.5, p[2]]], 0.05, 0xd8dadc, 5); }
    for (const u of ax) if (Math.abs(u) > 3) h.fe(1, [u], 0.45, 1.0, 0.45, { f: 0x3a332c, r: 1, n: 3, si: 0 });
    // Mansarde: unten rote Schürze ringsum, darüber die weiße Attika, dann das Walmdach
    const ring = (dx, y) => [[-L / 2 - dx, y, -T / 2 - dx], [L / 2 + dx, y, -T / 2 - dx], [L / 2 + dx, y, T / 2 + dx], [-L / 2 - dx, y, T / 2 + dx]];
    const loft = (G, a, b, c) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; h.fl(G, [a[j], a[i], b[i], b[j]], c); } };
    R.mt(MT.ROOF_R); loft(R, ring(0.45, 9.85), ring(-0.35, 10.75), PAL.snow);
    B.mt(MT.PLASTER); loft(B, ring(-0.45, 10.4), ring(-0.45, 12.45), w); B.mt(MT.PLAIN);
    const at = [T / 2 - 0.45, T / 2 - 0.45, L / 2 - 0.45, L / 2 - 0.45];
    for (const q of [0, 1]) {
      h.fe(q, [-8.4, -5.2, -1.75, 1.75, 5.2, 8.4], 10.95, 0.95, 1.35, { f: 0x31455a, k: 0x57483a, kb: 0.1, at: at[q], r: 2 });
      R.mt(MT.ROOF_R); for (const k of [-1, 1]) { const P = [[k * (L / 2 + 0.3), 10.0], [k * (L / 2 - 2.6), 10.7], [k * (L / 2 - 2.2), 12.45], [k * (L / 2 - 0.5), 12.45]]; h.fl(R, (k > 0 ? P.reverse() : P).map(([u, y]) => h.p(q, u, y, y < 10.8 ? 0.35 - (y - 10) * 0.35 : 0.05, at[q])), PAL.snow); } R.mt(MT.PLAIN);
    }
    for (const q of [2, 3]) h.fe(q, [-3.6, 0, 3.6], 10.95, 1.0, 1.35, { f: 0x4b2c20, k: 0x57483a, kb: 0.1, at: at[q] });
    const a = ring(0.05, 12.4), rl = 8.4, p1 = [-rl, 15.8, 0], p2 = [rl, 15.8, 0];
    R.mt(MT.ROOF_R); h.fl(R, [a[1], a[0], p1, p2], PAL.snow); h.fl(R, [a[3], a[2], p2, p1], PAL.snow); h.fl(R, [a[2], a[1], p2], PAL.snow); h.fl(R, [a[0], a[3], p1], PAL.snow); R.mt(MT.PLAIN);
    loft(B, ring(0.08, 12.25), ring(0.08, 12.45), 0x5b4a3a);
    // Treppenhausvorbau hinten
    const v = h.teil(0.15, T / 2 + 1, 10.5, 2, 10.4, 10.4); B.mt(MT.PLASTER); v.wand([[1.3, 0xa89a78, MT.STONE], [10.4, w]], [0, 2, 3]); v.fe(0, [-3.7, -1.2, 1.2, 3.7], 2.2, 1.1, 2.1, og); v.fe(0, [-3.7, -1.2, 1.2, 3.7], 6.8, 1.1, 2.1, og);
    R.mt(MT.ROOF_R); h.fl(R, [[-5.3, 10.3, 8.4], [5.6, 10.3, 8.4], [5.6, 12.6, 5.4], [-5.3, 12.6, 5.4]], PAL.snow); R.mt(MT.PLAIN);
    // Dachreiter: achteckige Laterne mit Lamellen, Haube, Kugel und Wetterfahne
    B.mt(MT.PLASTER).cyl(0.95, 1.0, 1.9, 8, 0, 15.0, 0, 0xe4dccb, 0, 0, Math.PI / 8); B.mt(MT.BOARD);
    for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; B.box(0.42, 0.95, 0.05, Math.sin(t) * 0.9, 15.75, Math.cos(t) * 0.9, 0x5a6470, t); }
    B.mt(MT.PLAIN); fhHelm(B, [[1.2, 0], [1.05, 0.25], [0.6, 0.6], [0.16, 0.85], [0.05, 1.3]], 8, 0, 16.85, 0, FH.schiefer);
    B.sphere(0.2, 0, 18.3, 0, FH.gold); B.tube([[0, 18.3, 0], [0, 19.9, 0]], 0.035, 0x2b2b30, 4); B.box(0.9, 0.05, 0.05, 0, 19.0, 0, 0x2b2b30); B.box(0.5, 0.26, 0.03, 0.2, 19.5, 0, FH.gold);
    h.kamin(-5.5, 1.2, 0.8, 1.2, 0x9a5a45);
    return h.fertig();
  },
  // Stadtpfarrkirche St. Martinus: neuromanisch, Tuffquader; +x = Norden mit dem Turm, −x = Chor
  martinus() {
    const h = new FHaus(30.7, 17.4, 10.9, 18.1), B = h.B, R = h.R, t = FH.tuff, d = 0xa8977a, gl = { f: 0x4a4a48, b: 1, r: 4, k: 0xb9aa8c, kb: 0.22, si: 0xb9aa8c }; h.rc = 0xadc4f3;
    h.wand([[1.0, d, MT.STONE], [99, t, MT.STONE]]); h.dach(MT.ROOF_R, { o: 0.45, g: 0.1, br: FH.kupfer });
    for (const s of [0, 1]) {
      h.ka(B, s, 0, 3.75, 30.9, 0.22, 0, 0.14, d); h.ka(B, s, 0, 10.35, 30.9, 0.4, 0, 0.22, 0x8a5a48);
      for (let i = 0; i < 6; i++) {
        const u = -12.7 + i * 5.08; h.fe(s, [u], 5.0, 1.45, 4.0, gl); h.fe(s, [u], 1.5, 0.9, 1.6, { ...gl, r: 2 });
        // Lisenen und Rundbogenfries
        h.ka(B, s, u - 2.54, 1, 0.5, 9.4, 0, 0.1, 0xd9ceb4);
        for (let k = 0; k < 6; k++) h.wf(B, s, h.bogen(u - 1.8 + k * 0.72, 9.75, 0.5, 0.45, 1), 0.08, 0xb29f80);
      }
      h.ka(B, s, 15.1, 1, 0.5, 9.4, 0, 0.1, 0xd9ceb4);
    }
    // Nordgiebel: Seitenportale, Mittelportal im Turm
    for (const u of [-6.1, 6.1]) { h.to(2, u, 1.7, 3.3, 0x6b3a22, { b: 1, k: d, y: 0.6, t: 1 }); h.fe(2, [u], 5.4, 1.1, 3.0, gl); }
    // Turm: Schaft, Gesims, Glockengeschoss mit Drillingsfenstern, vier Giebel mit Uhr, achtseitiger Kupferhelm
    const q = h.teil(17.5, 0, 5.4, 5.7, 25.6, 28.9); q.um = (s) => { const b = q.hb(s); return [[-b, -2], [b, -2], [b, 25.6], [0, 28.9], [-b, 25.6]]; };
    q.wand([[1.0, d, MT.STONE], [18.6, t, MT.STONE], [99, 0xded3ba, MT.STONE]]);
    for (let s = 0; s < 4; s++) {
      const b = q.hb(s); q.ka(B, s, 0, 18.6, b * 2 + 0.5, 0.35, 0, 0.3, 0x8a5a48); q.ka(B, s, 0, 3.75, b * 2 + 0.2, 0.22, 0, 0.12, d);
      q.fe(s, [-1.2, 0, 1.2], 19.9, 0.8, 3.4, { f: 0x37322c, b: 1, n: 1, r: 7, k: 0xbfb195, kb: 0.14 });
      const C = (r, off, c) => q.wf(B, s, Array.from({ length: 20 }, (_, i) => [Math.cos(i * Math.PI / 10) * r, 25.1 + Math.sin(i * Math.PI / 10) * r]), off, c);
      C(1.15, 0.1, 0x2c2f33); C(0.68, 0.13, 0xd9d2c2);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; q.ba(s, [Math.cos(a) * 0.82, 25.1 + Math.sin(a) * 0.82], [Math.cos(a) * 1.0, 25.1 + Math.sin(a) * 1.0], 0.1, FH.gold, 0.16); }
      q.ba(s, [0, 25.1], [0.2, 25.85], 0.1, 0x23262b, 0.17); q.ba(s, [0, 25.1], [0.5, 24.85], 0.12, 0x23262b, 0.17);
      if (s !== 3) { q.fe(s, [-0.55, 0.55], 14.4, 0.55, 1.5, { ...gl, r: 2, n: 1 }); q.fe(s, [-0.55, 0.55], 9.0, 0.5, 1.4, { ...gl, r: 2, n: 1 }); }
      // Giebelkanten in Kupfer, Kreuzblume
      for (const k of [-1, 1]) q.ba(s, [k * b, 25.55], [0, 28.85], 0.3, 0x5d8a78, 0.14);
      const p = q.p(s, 0, 28.8, 0.02); B.box(0.35, 0.9, 0.35, p[0], p[1], p[2], d); B.box(0.8, 0.22, 0.22, p[0], p[1] + 0.45, p[2], d, s < 2 ? 0 : Math.PI / 2);
    }
    q.to(2, 0, 2.2, 4.0, 0x6b3a22, { b: 1, k: d, y: 0.8, t: 1 }); for (let i = 0; i < 3; i++) h.bx(1.8 - i * 0.45, 0.3, 8, 20.9 - i * 0.22, i * 0.28, 0, 0xb3aa98, MT.STONE);
    { const e = (y, r) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4; return [17.5 + Math.cos(a) * r, y, Math.sin(a) * r]; }), a = e(26.2, 2.95), b = e(29.2, 1.75), c = [17.5, 37.7, 0];
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; h.fl(B, [a[j], a[i], b[i], b[j]], FH.kupfer); h.fl(B, [b[j], b[i], c], FH.kupfer); } B.mt(MT.PLAIN); }
    // Dachflächen der vier Turmgiebel
    for (let s = 0; s < 4; s++) { const b = q.hb(s); for (const k of [-1, 1]) { const P = [q.p(s, k * b, 25.6, 0.12), q.p(s, 0, 28.95, 0.12), q.p(s, 0, 28.95, -2.4)]; q.fl(B, k > 0 ? P : P.reverse(), FH.kupfer); } } B.mt(MT.PLAIN);
    B.sphere(0.24, 17.5, 37.8, 0, FH.gold); B.tube([[17.5, 37.8, 0], [17.5, 40.6, 0]], 0.05, 0x2b2b30, 4); B.box(0.08, 0.08, 1.2, 17.5, 39.6, 0, 0x2b2b30);
    // Chor mit halbrunder Apsis, Sakristei mit Flachdach
    { const n = 9, e = (y, r) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / n; return [-15.35 + Math.cos(a) * r, y, -0.4 + Math.sin(a) * r]; });
      const g = [e(-2, 4.6), e(8.8, 4.6), e(8.75, 5.0), [-15.35, 12.8, -0.4]]; B.mt(MT.STONE);
      for (let i = 0; i < n; i++) { h.fl(B, [g[0][i + 1], g[0][i], g[1][i], g[1][i + 1]], t); R.mt(MT.ROOF_R); h.fl(R, [g[2][i + 1], g[2][i], g[3]], h.rc); }
      R.mt(MT.PLAIN); B.mt(MT.PLAIN);
      for (const i of [2, 4, 6]) { const a = Math.PI / 2 + (i + 0.5) * Math.PI / n, x = -15.35 + Math.cos(a) * 4.62, z = -0.4 + Math.sin(a) * 4.62; h.W.box(1.0, 3.6, 0.1, x, 4.2, z, PAL.win, Math.PI / 2 - a); B.box(1.4, 0.15, 0.3, x, 4.0, z, d, Math.PI / 2 - a); } }
    h.bx(9, 5, 6.4, -10.8, -2, 11.8, t, MT.STONE); h.bx(9.4, 0.25, 6.8, -10.8, 3, 11.8, 0x8b8d8c, MT.METAL);
    R.mt(MT.SNOW).box(9.2, 0.12, 6.6, -10.8, 3.25, 11.8, h.rc); R.mt(MT.PLAIN);
    h.lights.push([20.6, 3.2, 0, 7]);
    return h.fertig();
  },
  // Ifflinger Schloss, Schloßgasse 20 (um 1300): Staffelgiebel, weinrotes Fachwerkgeschoss, Glockentürmchen. +z = Schloßgasse
  schloss() {
    const X = 6.35, h = new FHaus(12.7, 11.1, 12.3, 19.2, 0.55), B = h.B, R = h.R, c = 0xf0e8d0, g = 0x9aa1aa, wr = FH.wein, fw = { k: g, kb: 0.2, f: 0x6b2a20, r: 3 };
    h.wand([[0.6, 0xaab0b6], [99, c]]);
    h.dach(MT.ROOF_R, { g: -0.05, o: 0.5 });
    // Staffelgiebel: 0,6 m starke Scheiben, acht Stufen je Seite mit Ziegelabdeckung
    for (const s of [-1, 1]) {
      const n = 8, hw = h.z, x = s * (X + 0.12); B.mt(MT.PLASTER);
      for (let i = 0; i < n; i++) {
        const z0 = h.v - (hw + h.v) * (1 - i / n), z1 = h.v + (hw - h.v) * (1 - i / n), y0 = 11.6 + (i ? 1.15 + (i - 1) * 1.0 : 0), y1 = 12.75 + i * 1.0 + (i === n - 1 ? 0.3 : 0);
        B.mt(MT.PLASTER).box(0.62, y1 - y0, z1 - z0 + (i ? 0 : 0.5), x, y0, (z0 + z1) / 2 + (i ? 0 : 0.25), 0xf4f0e4);
        const nz0 = i < n - 1 ? h.v - (hw + h.v) * (1 - (i + 1) / n) : 0, nz1 = i < n - 1 ? h.v + (hw - h.v) * (1 - (i + 1) / n) : 0;
        R.mt(MT.ROOF_R); if (i < n - 1) { R.box(0.95, 0.14, nz0 - z0 + 0.15, x, y1, (z0 + nz0) / 2 - 0.07, PAL.snow); R.box(0.95, 0.14, z1 - nz1 + 0.15 + (i ? 0 : 0.5), x, y1, (z1 + nz1) / 2 + 0.07 + (i ? 0 : 0.25), PAL.snow); } else R.box(0.95, 0.14, z1 - z0 + 0.3, x, y1, (z0 + z1) / 2, PAL.snow);
        R.mt(MT.PLAIN); B.mt(MT.PLAIN);
      }
      B.mt(MT.PLASTER).box(0.62, 13.6, 11.1, x, -2, 0, 0xf4f0e4); B.box(0.62, 4.6, 0.55, x, 8.2, h.z + 0.27, 0xf4f0e4); B.mt(MT.PLAIN);
      // geböschte Eckpfeiler aus grauem Stein
      B.mt(MT.STONE); const zf = h.z, a = [[x - 0.6, -2, zf], [x + 0.6, -2, zf], [x + 0.6, -2, zf + 1.5], [x - 0.6, -2, zf + 1.5]], b = [[x - 0.4, 8.4, zf], [x + 0.4, 8.4, zf], [x + 0.4, 8.4, zf + 0.55], [x - 0.4, 8.4, zf + 0.55]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; h.fl(B, [a[j], a[i], b[i], b[j]], 0x9fa4aa); } h.fl(B, [b[3], b[2], b[1], b[0]], 0x9fa4aa); B.mt(MT.PLAIN);
    }
    // Giebelfenster
    for (const s of [2, 3]) { const at = X + 0.43, o = { k: g, kb: 0.1, f: 0x6b2a20, at }; h.fe(s, [0], 16.0, 0.5, 1.2, o); h.fe(s, [-1.6, 1.6], 13.0, 0.6, 1.4, o); h.fe(s, [2.2], 9.2, 1.0, 1.8, { ...o, r: 3 }); h.fe(s, [-2.6, 2.2], 5.6, 1.0, 1.8, { ...o, r: 3 }); }
    // vorkragendes Fachwerkgeschoss mit Balkenköpfen
    const k = h.teil(0, h.z + 0.2, 12.1, 0.8, 12.3, 12.3); k.wand([[99, c]], []);
    B.mt(MT.PLASTER); k.wf(B, 0, [[-6.05, 8.35], [6.05, 8.35], [6.05, 12.1], [-6.05, 12.1]], 0, FH.weiss); B.mt(MT.BOARD); h.fl(B, [k.p(0, -6.05, 8.35, 0), k.p(0, -6.05, 8.35, -0.7), k.p(0, 6.05, 8.35, -0.7), k.p(0, 6.05, 8.35, 0)], wr); B.mt(MT.PLAIN);
    k.fa(0, 8.35, 12.1, 'v/xv/\\vxv/', wr, { r: 2, k: 17, b: 0.24 });
    for (const u of [-3.35, 2.45]) { k.ka(B, 0, u, 9.65, 1.75, 2.4, 0, 0.09, wr); for (const d of [-0.42, 0.42]) { k.fe(0, [u + d], 9.8, 0.62, 1.15, { f: 0xf2efe6, si: 0 }); k.fe(0, [u + d], 11.25, 0.62, 0.62, { f: 0xf2efe6, si: 0 }); } }
    // Steinhaus darunter: zwei gekuppelte Dreiergruppen, Einzelfenster, Rundbogenportal
    h.ka(B, 0, -2.9, 6.1, 5.0, 1.75, 0, 0.07, g);
    for (const u of [-4.75, -4.0, -3.25, -2.55, -1.8, -1.05]) h.fe(0, [u], 6.3, 0.52, Math.abs(u + 4) < 0.1 || Math.abs(u + 1.8) < 0.1 ? 1.5 : 1.28, { f: 0x6b2a20, n: 1, r: 3, si: 0 });
    h.fe(0, [3.5], 6.1, 1.05, 1.55, fw); h.fe(0, [0.75, 3.5], 3.35, 1.05, 1.15, { ...fw, r: 2 }); h.fe(0, [-4.3, 3.45], 1.0, 0.75, 0.8, { ...fw, r: 1 });
    h.to(0, 0.9, 1.9, 2.3, 0x35211a, { b: 2, k: g, t: 1 }); h.fe(0, [-0.75], 1.55, 0.75, 0.42, { k: g, f: 0x2f5a4a, n: 1, r: 1 }); h.lights.push([0.9, 2.8, h.z + 0.8, 6]);
    h.ka(B, 0, 0.9, 2.65, 0.4, 0.45, 0.1, 0.2, 0x8a5a3a);
    h.fe(1, [-3.5, 0, 3.5], 9.2, 1.0, 1.5, fw); h.fe(1, [-3.5, 0, 3.5], 5.6, 1.0, 1.5, fw);
    // Türmchen auf dem First: rote Schindeln, Schallarkaden, geschweifte Kupferhaube
    B.mt(MT.BOARD).box(1.9, 2.2, 1.9, 0, 18.4, h.v, 0x9c3032); B.mt(MT.PLAIN).box(2.1, 0.14, 2.1, 0, 20.6, h.v, 0x6b1c22); B.mt(MT.PLASTER).box(1.7, 1.9, 1.7, 0, 20.7, h.v, FH.weiss); B.mt(MT.PLAIN);
    for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(0.24, 1.9, 0.24, a * 0.78, 20.7, h.v + b * 0.78, wr);
    for (let s = 0; s < 4; s++) { const t = h.teil(0, h.v, 1.7, 1.7, 23, 23); t.wf(B, s, t.bogen(0, 20.95, 1.0, 1.4, 1), 0.05, 0x3b2a26); for (let i = 0; i < 5; i++) t.ka(B, s, 0, 21.05 + i * 0.22, 0.86, 0.07, 0.05, 0.13, 0x7a2b2b); }
    B.box(2.3, 0.16, 2.3, 0, 22.6, h.v, wr); fhHelm(B, [[1.85, 0], [1.3, 0.35], [0.8, 0.95], [0.4, 1.7], [0.08, 2.6]], 4, 0, 22.75, h.v, 0x46554f); B.mt(MT.PLAIN);
    B.sphere(0.2, 0, 25.5, h.v, FH.gold); B.tube([[0, 25.4, h.v], [0, 26.7, h.v]], 0.04, FH.gold, 4); B.box(0.75, 0.36, 0.04, -0.3, 26.15, h.v, FH.gold);
    // Laterne und Bank vor dem Tor
    laterne(B, -2.2, h.z + 3, 3.2, 0); h.lights.push([-2.2, 3.4, h.z + 3, 6]);
    return h.fertig();
  },
  // Künstlerhaus und Gasthaus Scharf Eck, Am oberen Tor 3 (1554): dunkles Fachwerk, bemalte Fassade, Rosettentor. +z = Platz
  scharfeck() {
    const h = new FHaus(13.8, 10.5, 7.8, 14), c = 0xeadfbe, d = FH.dunkel, B = h.B, rb = 0x7c2f22;
    h.wand([[0.7, 0xcfc2a2, MT.STONE], [99, c]]); h.dach(MT.ROOF_R, { br: 0x3a2a20 });
    h.fa(0, 4.95, 7.75, '\\..../\\/', d, { r: 1, k: 10, b: 0.24, d: 1 });
    h.fe(0, [-4.3], 6.3, 1.9, 1.15, { k: rb, f: 0xb28a3c, n: 5, r: 2, bl: 0xd9622b }); h.fe(0, [-1.35, 0.75, 2.75], 6.2, 0.95, 1.25, { k: rb, f: 0xb28a3c, n: 3, r: 3 }); h.fe(0, [5.55], 6.2, 0.8, 0.7, { f: 0xf2efe6, n: 1, r: 1 });
    for (const u of [-5.0, -2.9, -1.0, 1.1, 3.1]) h.ka(B, 0, u + 0.35, 5.4, 1.15, 0.6, 0, 0.09, 0xf0e9d2); // Sinnsprüche
    h.fe(0, [-5.55, -3.55, -1.6, 0.35, 2.35], 3.35, 1.0, 1.05, { k: rb, f: 0xb28a3c, n: 3, r: 3, bl: 0xd63a4a });
    // Figuren zwischen den Fenstern
    for (const u of [-4.55, -2.58, -0.62, 1.35]) { h.wf(B, 0, [[u - 0.22, 3.0], [u + 0.22, 3.0], [u + 0.26, 3.7], [u + 0.14, 4.25], [u - 0.14, 4.25], [u - 0.26, 3.7]], 0.05, 0xb07a4c); h.wf(B, 0, h.bogen(u, 4.25, 0.26, 0.3, 1), 0.05, 0xd9b48c); h.ba(0, [u - 0.4, 3.6], [u + 0.36, 3.95], 0.1, 0x8a5434); }
    h.text(0, -4.95, 2.42, 'SCHARFECK', 0.42, 0x5b2f24);
    h.fe(0, [-5.35, -3.2, -1.0], 0.95, 1.1, 1.2, { k: rb, f: 0xc9a24a, n: 4, r: 3, s: FH.gruen, g: 0 });
    for (const u of [-6.45, -4.27, -2.1, 0.1]) h.wf(B, 0, h.bogen(u, 1.2, 0.34, 0.6, 1), 0.16, 0xd98c3a);
    h.to(0, 0.95, 0.95, 2.15, 0x5a2a1c, { k: 0x5a4632, gl: 1 }); h.lights.push([0.95, 2.6, 5.9, 6]);
    h.fe(0, [2.2, 3.3], 1.6, 0.4, 0.5, { f: 0x4a3626, n: 1, r: 1, si: 0 });
    // Rosettentor
    h.to(0, 5.4, 2.5, 2.9, 0x6b4a34, { k: 0x5b3d2b }); for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; h.ba(0, [5.4, 0.9], [5.4 + Math.cos(a) * 1.15, 0.9 + Math.sin(a) * 1.15], 0.06, 0x3c281b, 0.15); }
    h.W.mt(MT.PLAIN); for (const u of [4.6, 5.4, 6.2]) h.wf(h.W, 0, [[u - 0.36, 2.35], [u + 0.36, 2.35], [u + 0.36, 2.75], [u - 0.36, 2.75]], 0.16, PAL.win);
    // Westgiebel, Rückseite
    h.fa(3, 4.95, 7.75, '/..x..\\', d, { r: 2 }); h.fa(3, 7.85, 10.6, '/.xx.\\', d); h.fa(3, 10.7, 13.4, '/\\/\\', d, { r: 1 });
    h.fe(3, [-2.7, 0, 2.7], 6.1, 0.95, 1.2, { k: rb, f: 0xb28a3c, n: 3, r: 3 }); h.fe(3, [-1, 1], 8.8, 0.8, 1.0, { k: rb, f: 0xb28a3c }); h.fe(3, [-2.5, 0.5], 3.3, 0.95, 1.05, { k: rb, f: 0xb28a3c, n: 3, r: 3 }); h.fe(3, [-2.5, 2.2], 1.0, 1.0, 1.1, { k: rb, f: 0xb28a3c, n: 3, r: 3 });
    h.fa(1, 4.95, 7.75, '/..\\./..\\', d, { r: 2 }); h.fe(1, [-4, -1, 3], 6.0, 0.9, 1.15, { f: FH.rahmen, k: d });
    h.kamin(-3.3, -0.7, 0.7, 0.9, 0x6b5a4c);
    for (const x of [-4.2, -1.4]) tableSet(B, x, h.z + 3.4, 0, null, 0);
    return h.fertig();
  },
  // Nachbarhaus Am oberen Tor 5: heller Putz, Klappläden grün und braun, zwei Tore
  oberestor5() {
    const h = new FHaus(15.5, 11.4, 7.7, 13.7), c = 0xeee4c2, B = h.B;
    h.wand([[1.9, 0xb9a28c], [99, c]]); h.dach(MT.ROOF_R, { g: 0.1 });
    h.fe(0, [-6.3, -3.4, -0.4, 3.2, 6], 5.75, 1.1, 1.3, { s: FH.gruen }); h.fe(0, [-6.1, -3.2, -0.3, 3.2, 6], 3.0, 1.0, 1.25, { s: 0x6e3226 });
    h.to(0, -6.4, 1.1, 2.3, 0x7a452a, { k: 0x8b6a52 }); h.fe(0, [-4.0], 1.35, 1.4, 0.95, { n: 4, r: 3 }); h.to(0, -0.9, 2.6, 2.5, 0x7b5a48, { k: 0x5c4336, t: 1, gl: 1 }); h.to(0, 4.2, 2.6, 2.6, 0x6b4a38, { k: 0x5c4336, t: 1 });
    // Rückseite: unverputztes dunkles Fachwerk
    h.fa(1, 4.7, 7.7, '/..\\.|../', FH.dunkel, { r: 2 }); h.fe(1, [-5, -2.2, 1.6, 5.2], 5.7, 0.95, 1.2, { k: 0x5a3a2c }); h.fe(1, [-3.4, 3.5], 2.2, 1.0, 1.2, { k: 0x5a3a2c });
    h.ga(1, [2.5], 1.6, 9.6, 1.2, { c: 0x8a7a66 });
    h.fa(2, 7.8, 10.5, '/..\\', FH.dunkel); h.fe(2, [-1.2, 1.2], 8.7, 0.8, 1.0, { k: 0x5a3a2c });
    h.kamin(-1.5, -1, 0.7, 1.4, 0x8f8a80); h.fallrohr(0, 7.4);
    return h.fertig();
  },
  // Katholisches Gemeindehaus, Unterer Damm 1 (Jugendstil): Walmdach, Quergiebel mit Zierfachwerk, Eingangsloggia. −z = Straße
  gemeindehaus() {
    const c = 0xeee4bf, h = new FHaus(17, 12.4, 10.6, 17.6), B = h.B, R = h.R, g = 0xa9aeb6, gr = 0x43443c, o = { k: 0xd6cfb6, kb: 0.12, f: FH.rahmen, n: 4, r: 2 };
    // Hauptbau um 1,45 nach +z versetzt (die Grundfläche schließt den Quergiebel ein)
    const m = h.teil(0, 1.45, 17, 12.4, 10.6, 10.6); m.wand([[1.7, g], [99, c]]);
    R.mt(MT.ROOF_R); { const z0 = 1.45, x = 8.5 + 0.7, z = 6.2 + 0.7, y = 10.2, a = [[-x, y, z0 - z], [x, y, z0 - z], [x, y, z0 + z], [-x, y, z0 + z]], p = [-2.9, 17.6, z0], q = [2.9, 17.6, z0]; h.fl(R, [a[1], a[0], p, q], PAL.snow); h.fl(R, [a[3], a[2], q, p], PAL.snow); h.fl(R, [a[2], a[1], q], PAL.snow); h.fl(R, [a[0], a[3], p], PAL.snow); B.mt(MT.BOARD); h.fl(B, a, 0x8a7358); B.mt(MT.PLAIN); } R.mt(MT.PLAIN);
    // Quergiebel zur Straße: Achse bei x = −3,3, 10,3 m breit
    const q = h.teil(-3.3, -3.6, 8.1, 10.3, 10.6, 17.6, 0, true); // First entlang z; Wand 2 liegt bei −z (Straße)
    q.wand([[1.7, g], [10.6, c], [99, 0xf0e8c4]], [2, 0, 1]); q.dach(MT.ROOF_R, { g: 0.7, o: 0.6 });
    // Ziegelschürze unter dem Giebel, Zierfachwerk mit geschweiften Streben
    R.mt(MT.ROOF_R); h.fl(R, [q.p(2, -5.3, 10.35, 0.7), q.p(2, 5.3, 10.35, 0.7), q.p(2, 4.6, 11.3, 0.02), q.p(2, -4.6, 11.3, 0.02)], PAL.snow); R.mt(MT.PLAIN);
    q.fa(2, 11.3, 14.6, '.|..|.', gr, { r: 2, b: 0.15 }); q.fe(2, [-2.1, -0.7, 0.7, 2.1], 11.95, 1.05, 1.75, { f: FH.rahmen, k: gr, kb: 0.06, n: 2, r: 3, si: 0 });
    q.ba(2, [0, 14.6], [0, 17.4], 0.16, gr); for (const k of [-1, 1]) for (const [a, b] of [[[k * 0.45, 14.6], [k * 0.5, 15.1]], [[k * 0.5, 15.1], [k * 1.35, 16.1]], [[k * 0.1, 16.1], [k * 0.75, 16.9]], [[k * 1.6, 14.6], [k * 1.75, 15.0]], [[k * 1.75, 15.0], [k * 2.3, 15.4]]]) q.ba(2, a, b, 0.15, gr);
    q.fe(2, [-2.7, 2.9], 7.4, 2.4, 1.75, { ...o, n: 4 }); q.fe(2, [1.6, 4.0], 3.0, 1.6, 2.1, { ...o, n: 3 }); q.fe(2, [3.4], 0.7, 0.9, 0.7, { f: 0xe8e4da, n: 3, r: 1 });
    // Loggia mit Rundpfeiler, Fries und Treppe
    B.mt(MT.PLAIN); q.wf(B, 2, [[-4.9, 0.2], [-1.1, 0.2], [-1.1, 4.4], [-1.6, 4.9], [-4.4, 4.9], [-4.9, 4.4]], 0.05, 0x5c5346); q.to(2, -2.6, 1.5, 2.6, 0x3d3a36, { y: 1.5, gl: 1 }); q.ka(B, 2, -3.0, 5.0, 4.3, 0.9, 0, 0.25, 0xd8ceb0); for (let i = 0; i < 5; i++) q.wf(B, 2, q.bogen(-4.6 + i * 0.8, 5.2, 0.55, 0.4, 2), 0.28, 0xb9ae90);
    { const p = q.p(2, -4.75, 0, 0.35); B.mt(MT.STONE).box(1.0, 1.7, 0.9, p[0], 0, p[2], 0xcfc6ac); B.mt(MT.PLASTER).cyl(0.34, 0.42, 3.4, 10, p[0], 1.6, p[2], 0xd8ceb0); B.mt(MT.PLAIN); for (let i = 0; i < 6; i++) { const s = q.p(2, -2.7, 0, 1.7 - i * 0.3); B.box(2.4, 0.25, 0.5, s[0], i * 0.25, s[2], 0xb5ad9b); } const l = q.p(2, -2.7, 3.9, 0.7); h.lights.push([l[0], l[1], l[2], 7]); }
    // Anbauten: hinten Küchenbau und Vorraum, seitlich das Treppenhaus
    for (const [x0, x1, z0, z1, y0, y1, s] of [[-8.5, 4.6, 7.6, 10.7, 11.2, 12.6, 0], [-8.5, 1.1, 10.7, 13.0, 4.5, 5.8, 0], [-10.9, -8.5, 4.1, 10.6, 5.6, 7.3, 3]]) {
      const t = h.teil((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y0); t.wand([[1.7, g], [99, c]]); R.mt(MT.ROOF_R); const a = 0.35;
      if (s) h.fl(R, [[x0 - a, y0, z1 + a], [x1, y1, z1 + a], [x1, y1, z0 - a], [x0 - a, y0, z0 - a]], PAL.snow); else h.fl(R, [[x0 - a, y0, z1 + a], [x1 + a, y0, z1 + a], [x1 + a, y1, z0], [x0 - a, y1, z0]], PAL.snow);
      R.mt(MT.PLAIN); t.fe(s, s ? [0] : [-3, 0, 3], 1.9, 1.3, 1.6, o); if (y0 > 8) t.fe(s, [-4.5, -1.5, 1.5, 4.5], 7.6, 1.3, 1.6, o);
    }
    // übrige Fassaden
    m.fe(1, [-3.9, -5.2, -6.6].map((u) => u), 7.4, 0.95, 1.75, { ...o, n: 2 }); m.fe(1, [-3.9, -6.6], 3.0, 1.7, 2.1, { ...o, n: 3 });
    for (const s of [2, 3]) { m.fe(s, [-3.8, 0, 3.8], 7.4, 1.5, 1.75, { ...o, n: 3 }); m.fe(s, [-3.8, 0, 3.8], 3.0, 1.5, 2.1, { ...o, n: 3 }); }
    m.fe(0, [6.6], 7.4, 1.6, 1.75, { ...o, n: 3 }); m.fe(0, [6.6], 3.0, 1.6, 2.1, { ...o, n: 3 });
    // Gaube links, Kamin, Firstspitzen
    const y = 11.9; { const zf = 1.45 - 6.9 * (17.6 - y) / 7.4, x = 5.3; B.mt(MT.BOARD).box(2.7, 1.25, 1.4, x, y - 0.1, zf + 0.6, 0x5e3b2a); const t = h.teil(x, zf - 0.1, 2.7, 0.01, 20, 20); t.fe(1, [-0.8, 0, 0.8], y + 0.15, 0.6, 0.8, { f: 0xe9ecec, si: 0 }); R.mt(MT.ROOF_R); h.fl(R, [[x + 1.6, y + 1.15, zf - 0.4], [x - 1.6, y + 1.15, zf - 0.4], [x - 1.6, y + 2.5, zf + 2.35], [x + 1.6, y + 2.5, zf + 2.35]], PAL.snow); R.mt(MT.PLAIN); }
    B.mt(MT.PLASTER).box(0.8, 1.6, 0.8, 1.0, 17.0, 1.7, 0x8a5a48); B.mt(MT.PLAIN); for (const [x, z] of [[2.9, 1.45], [-3.3, -8.0]]) { B.tube([[x, 17.5, z], [x, 18.6, z]], 0.05, 0x2b2b30, 4); B.sphere(0.16, x, 18.6, z, 0x2b2b30); }
    return h.fertig();
  },
  // Kirchplatz 8 (Sparkassenhaus): hoher Westgiebel in rotem Fachwerk auf Kalksteinsockel. −x = Kirchplatz
  kirchplatz8() {
    const h = new FHaus(12.9, 11.5, 8.6, 16.6), r = FH.rot, w = 0xf5f2ea, B = h.B, f = { f: 0x4a2f26, k: 0x5a2c22, kb: 0.07, n: 1, r: 2 };
    h.wand([[1.4, 0xcfc4a6, MT.STONE], [99, w]]); h.dach(MT.ROOF_R, { br: 0x5e2a22, g: 0.6 });
    h.fa(3, 1.5, 4.6, '\\//.\\/\\/', r, { r: 2, b: 0.22 }); h.fa(3, 4.75, 7.7, '/\\./\\\\./', r, { r: 2, b: 0.22, d: 1 }); h.fa(3, 7.85, 10.6, '\\/..\\.\\/', r, { r: 2, d: 1 }); h.fa(3, 10.7, 13.2, '/\\.\\./', r, { r: 1 }); h.fa(3, 13.3, 16.2, '/..\\', r, { r: 1 });
    h.fe(3, [-3.2, -2.3], 5.5, 0.65, 1.35, f); h.fe(3, [-1.6, -0.75, 2.2, 3.05], 8.75, 0.62, 1.15, f); h.fe(3, [-0.4, 0.4], 11.4, 0.55, 0.95, f); h.fe(3, [0], 14.2, 0.5, 0.75, f); h.fe(3, [-3.2, -2.3], 1.9, 0.65, 1.5, f); h.fe(3, [2.6, 3.7], 1.75, 0.8, 0.85, f);
    // Nordseite: Putz, Schaufenster der Bank
    h.fe(1, [-4.6, -1.6, 1.6, 4.6], 5.6, 1.1, 1.4, { f: 0x4a3a30, k: 0xd8cfb8 }); h.fe(1, [1.2, 3.0], 0.8, 1.4, 1.9, { f: 0x7a2a26, n: 1, r: 1 }); h.to(1, 5.0, 1.9, 2.5, 0x7a2a26, { gl: 1, t: 1 }); h.ka(B, 1, 3.2, 3.15, 5.6, 0.5, 0, 0.12, 0xb8322c);
    h.fe(0, [-4.6, -1.6, 1.6, 4.6], 5.6, 1.1, 1.4, { f: 0x4a3a30, k: 0xd8cfb8 }); h.fe(0, [-4.6, -1.6, 1.6, 4.6], 2.2, 1.1, 1.4, { f: 0x4a3a30, k: 0xd8cfb8 });
    { h.B.mt(MT.GLAS); const m = 8 / 5.75, P = (x, t) => [x, 16.6 - m * t + 0.28, t + 0.05]; h.fl(B, [P(-3.8, 4.8), P(4.6, 4.8), P(4.6, 1.2), P(-3.8, 1.2)], 0x1d2c4a); B.mt(MT.PLAIN); }
    // schmaler Ostteil (Kirchplatz 6) mit tieferer Traufe
    { const t = h.teil(8.15, 0, 3.4, 11.5, 6.2, 14.7); t.wand([[1.4, 0xcfc4a6, MT.STONE], [99, w]]); t.dach(MT.ROOF_R, { g: 0.1 }); for (const s of [0, 1]) { t.fe(s, [0], 4.2, 1.1, 1.3, { f: 0x4a3a30, k: 0xd8cfb8 }); t.to(s, 0, 1.1, 2.2, 0x6b3a24, { k: 0xd8cfb8 }); } }
    // überdachte Infotafel vor dem Giebel
    { const x = -11.2, z = 4.2; for (const a of [-1.6, 1.6]) for (const b of [-0.7, 0.7]) B.box(0.18, 2.4, 0.18, x + b, 0, z + a, 0x4a2f22); B.mt(MT.BOARD).box(0.12, 1.5, 3.0, x, 0.8, z, 0x5a3a28); B.mt(MT.PLAIN); for (const a of [-0.95, 0, 0.95]) B.box(0.18, 1.1, 0.8, x, 1.0, z + a, 0xdfe3dc); h.R.mt(MT.ROOF_R).roof(4.6, 2.6, 0.9, x, 2.4, z, PAL.snow, Math.PI / 2, 0.25, 0.14); h.R.mt(MT.PLAIN); }
    h.kamin(3, -0.8, 0.8, 1.1);
    return h.fertig();
  },
  // Zehntscheuergasse 1: rot-weißes Fachwerk, hoher Westgiebel, Treppenturm, Gauben, verglastes Scheunentor. +z = Gasse, −z = Mittlere Gasse
  zehnt1() {
    const h = new FHaus(17.3, 10.35, 7.7, 14.6), r = 0x84463c, w = 0xf6f4ee, B = h.B, fe = { f: FH.rahmen, k: 0xdedcd6, kb: 0.06 };
    h.wand([[2.45, 0xb4b7b9], [99, w]]); h.rc = 0xa89a98; h.dach(MT.ROOF_R, { br: 0x6b2f26, g: 0.55 });
    // Westgiebel (Wand 3) wie auf dem Foto: Fensterpaare rechts, Einzelfenster links
    h.fa(3, 2.5, 5.0, '/\\./.\\.\\', r, { k: 8, b: 0.25 }); h.fa(3, 5.1, 7.7, '\\./\\/..\\', r, { k: 8, b: 0.25 }); h.fa(3, 7.8, 10.2, '/\\/.\\/\\', r, { k: 6, b: 0.25 }); h.fa(3, 10.3, 12.5, '/.\\/', r, { r: 2, k: 4 }); h.fa(3, 12.6, 14.4, 'XX', r, { r: 2, b: 0.14 });
    h.fe(3, [-2.9], 3.3, 0.9, 1.4, fe); h.fe(3, [1.9, 2.75], 3.3, 0.66, 1.35, fe); h.fe(3, [-2.9], 5.9, 0.9, 1.4, fe); h.fe(3, [1.6, 2.45], 5.9, 0.66, 1.35, fe); h.fe(3, [-1.9, 0.6, 2.3], 8.4, 0.75, 1.35, fe); h.fe(3, [0.3], 11.1, 0.45, 0.8, fe); h.fe(3, [-3.4, 3.2], 0.7, 0.9, 1.35, { f: FH.rahmen });
    // Mittlere Gasse (Wand 1): Erker-Treppenturm in grauem Putz
    h.fa(1, 2.5, 5.0, '/.\\../|.\\', r, { k: 16, b: 0.25 }); h.fa(1, 5.1, 7.7, '\\./..\\.|/', r, { k: 16, b: 0.25 }); h.fe(1, [-7.0, -5.2, -1.6, -0.2, 7.2], 3.3, 0.85, 1.4, fe); h.fe(1, [-6.8, -4.9, -3.4, -1.8, 7.2, 4.4], 5.9, 0.85, 1.35, fe); h.fe(1, [-7, -5, -1.5, 7, 4.6], 0.7, 0.95, 1.3, { f: FH.rahmen });
    { const t = h.teil(-2.0, -h.z - 0.45, 1.9, 0.9, 7.6, 7.6); t.wand([[99, 0xa9acae]], [1, 2, 3]); t.fe(1, [0], 3.6, 0.5, 1.0, {}); t.fe(1, [0], 6.1, 0.5, 0.7, {}); }
    h.ga(1, [6.4, -0.6, -4.4], 2.6, 8.9, 1.5, { n: 2, fa: r, c: w }); h.ga(0, [-5.4, 1.2, 3.1, 5.0], 1.25, 8.9, 1.5, { fa: r, c: w });
    // Gasse (Wand 0): zwei Hausteile, Scheunentor mit Sprossenglas
    h.fa(0, 2.5, 5.0, './././.|.\\/', r, { k: 18, b: 0.25 }); h.fa(0, 5.1, 7.7, '././.|\\/.\\/', r, { k: 18, b: 0.25 });
    h.fe(0, [-7.4, -5.8, -4.2, -2.6], 3.3, 0.7, 1.45, fe); h.fe(0, [-7.4, -5.8, -4.2, -2.6], 5.9, 0.7, 1.35, fe); h.fe(0, [-0.4, 0.55, 5.0, 5.95], 5.9, 0.72, 1.35, { f: 0x9a7a4a, k: r, kb: 0.05 }); h.fe(0, [-7.4, -4.1, -2.4, 5.4, 7.2], 0.7, 0.7, 1.4, { f: FH.rahmen }); h.to(0, -5.7, 0.95, 2.1, 0x9a4a2c, { gl: 1 });
    h.to(0, 1.7, 3.1, 4.3, 0x9a5a2a, { k: r, b: 2 }); h.W.mt(MT.PLAIN); for (let i = 0; i < 6; i++) for (let k = 0; k < 7; k++) h.wf(h.W, 0, [[0.3 + i * 0.48, 0.35 + k * 0.55], [0.68 + i * 0.48, 0.35 + k * 0.55], [0.68 + i * 0.48, 0.77 + k * 0.55], [0.3 + i * 0.48, 0.77 + k * 0.55]], 0.16, PAL.win);
    h.kamin(-7.2, 0.5, 0.75, 1.5, 0xc9c2b2); h.kamin(4.5, 0.4, 0.7, 1.1, 0x6b5a4c); h.fallrohr(0, -1.6); h.fallrohr(1, 8.5);
    bank(B, -h.x - 1.6, 2.6, Math.PI / 2, 0); h.lights.push([1.7, 2.4, 5.9, 8]);
    return h.fertig();
  },
  // Zehntscheuergasse 2: kleines Eckhaus, Fachwerk auf Bruchstein, grünes Tor, Wandbilder der Narrenzunft. +z = Osten, +x = Norden
  zehnt2() {
    const h = new FHaus(9.5, 5.9, 6.9, 10.9), r = 0x6a4326, w = 0xead9b4, B = h.B, fe = { f: FH.rahmen, k: 0x3a251a, kb: 0.1 }; h.rc = 0x857a70;
    h.wand([[2.2, 0xc6bba4, MT.STONE], [99, w]]); h.dach(MT.DACH, { br: 0x4a261e, g: 0.7, o: 0.5 });
    // Ostseite: u von links (Süden, u < 0) nach rechts (Norden)
    h.fa(0, 2.3, 4.45, '..\\.\\|', r, { u: [-3.4, 3.4], r: 2, b: 0.2 }); h.fa(0, 4.5, 6.85, '/|.\\\\/.', r, { r: 2, b: 0.2 });
    h.fe(0, [-2.3], 2.95, 0.5, 1.1, fe); h.fe(0, [2.55], 2.95, 1.0, 1.3, fe); h.fe(0, [-2.2], 5.4, 0.7, 0.95, fe); h.fe(0, [2.75], 5.45, 1.0, 1.0, fe); h.fe(0, [-3.1], 3.9, 0.3, 0.3, { ...fe, n: 1, r: 1, si: 0 });
    for (const [y, hh] of [[2.45, 1.95], [4.62, 1.85]]) { h.ka(B, 0, -0.75, y, 1.7, hh, 0, 0.09, 0xe6dcc0); h.wf(B, 0, [[-1.2, y + 0.2], [-0.75, y + 0.2], [-0.65, y + hh * 0.75], [-0.95, y + hh * 0.9], [-1.3, y + hh * 0.7]], 0.12, 0xd2cab6); h.wf(B, 0, [[-0.45, y + 0.15], [-0.1, y + 0.15], [-0.05, y + hh * 0.8], [-0.25, y + hh * 0.92], [-0.5, y + hh * 0.75]], 0.12, 0xc4bba6); }
    h.to(0, -1.0, 2.1, 2.05, 0x6d9a80, { k: r, t: 1 }); h.ka(B, 0, 2.3, 0.85, 1.35, 1.2, 0, 0.09, 0xe9e2d0); B.mt(MT.BOARD); h.ka(B, 0, 2.3, 0.95, 1.15, 1.0, 0.09, 0.14, 0x5f9076); B.mt(MT.PLAIN);
    // Nordgiebel mit Schopfdach über dem Fachwerkgeschoss
    h.fa(2, 4.5, 6.7, '/./\\.\\', r, { r: 2, b: 0.17, k: 6 }); h.fa(2, 7.1, 8.8, '/..\\', r, { r: 1, b: 0.16 }); h.fa(2, 8.8, 10.7, 'XX', r, { r: 0, b: 0.13 });
    h.R.mt(MT.DACH); h.fl(h.R, [h.p(2, -3.2, 6.65, 0.75), h.p(2, 3.2, 6.65, 0.75), h.p(2, 3.0, 7.1, 0.02), h.p(2, -3.0, 7.1, 0.02)], h.rc); h.R.mt(MT.PLAIN); for (const u of [-2.4, -0.8, 0.8, 2.4]) { const a = h.p(2, u, 5.9, 0.05), b = h.p(2, u, 6.6, 0.6); limbBox(B, a, b, 0.12, 0.12, 0x3a251a); }
    h.fe(2, [-1.35], 5.25, 0.7, 0.85, fe); h.fe(2, [1.35], 5.3, 0.5, 0.75, fe); h.fe(2, [-0.7], 7.5, 0.6, 0.65, { f: FH.rahmen }); h.fe(2, [-1.4, 0.7], 2.95, 0.9, 1.0, { f: FH.rahmen }); h.to(2, 2.2, 1.0, 2.15, 0x5b2d1d, { k: 0xd8cfbb, gl: 1 }); B.mt(MT.BOARD); h.ka(B, 2, -0.9, 0.95, 1.1, 1.05, 0.02, 0.12, 0x4a8a68); B.mt(MT.PLAIN);
    h.fe(3, [0], 5.2, 0.8, 1.0, fe); h.kamin(-2.2, -0.6, 0.6, 1.0, 0x7d6a5a);
    return h.fertig();
  },
  // Am unteren Tor 1: hoher Fachwerkgiebel mit dem gemalten Landsknecht. +x = Norden (Giebel), −z = Westen
  unterestor1() {
    const h = new FHaus(11.55, 8.65, 7.6, 14.3), r = 0x4a261e, w = 0xeadcb0, B = h.B, fe = { f: FH.rahmen, k: 0x3a2219, kb: 0.08 }, gr = 0x4a7050; h.rc = 0xb8d8dc;
    h.wand([[2.3, 0xa79f92], [99, w]]); h.dach(MT.ROOF_R, { br: 0x3a2019, g: 0.5 });
    h.fa(2, 2.4, 4.85, '\\.|\\/\\.', r, { r: 2, b: 0.22 }); h.fa(2, 4.95, 7.4, '\\.|\\/.|', r, { r: 2, b: 0.22 }); h.fa(2, 7.5, 9.7, '/\\.//\\/\\', r, { r: 2, b: 0.18 }); h.fa(2, 9.8, 11.7, '/.\\/.\\', r, { r: 2, b: 0.17 }); h.fa(2, 11.8, 13.9, '/.\\', r, { r: 2, b: 0.16 });
    h.fe(2, [-2.55], 5.75, 0.95, 1.25, fe); h.fe(2, [2.85], 5.85, 1.05, 1.25, fe); h.fe(2, [-2.5], 3.15, 0.95, 1.15, { ...fe, s: gr }); h.fe(2, [2.85], 3.05, 1.05, 1.25, { ...fe, s: gr }); h.fe(2, [-2.3, 0.45], 8.2, 0.42, 0.65, fe); h.fe(2, [1.3], 10.5, 0.4, 0.7, { f: 0x4a261e, n: 1, r: 1 }); h.ka(B, 2, -0.8, 10.4, 0.45, 0.8, 0, 0.1, gr); h.fe(2, [0], 12.8, 0.4, 0.5, fe); h.fe(2, [1.2], 0.8, 0.9, 1.0, { f: 0xd8d2c4 });
    // Wandbild: Landsknecht mit Hellebarde, Wappen, Spruch
    h.ka(B, 2, -0.75, 5.05, 1.75, 2.45, 0, 0.1, 0xb9ad94); { const o = 0.13, P = (l, c) => h.wf(B, 2, l.map(([a, b]) => [-0.75 + a, 5.05 + b]), o, c); P([[-0.32, 0.45], [-0.12, 0.45], [-0.05, 1.05], [-0.3, 1.05]], 0x8a6a3a); P([[0.08, 0.45], [0.28, 0.45], [0.26, 1.05], [0.0, 1.05]], 0x8a6a3a); P([[-0.34, 1.0], [0.3, 1.0], [0.34, 1.65], [-0.36, 1.65]], 0xa8823f); P([[-0.14, 1.65], [0.14, 1.65], [0.14, 1.95], [-0.14, 1.95]], 0xd2a27a); P([[-0.26, 1.93], [0.26, 1.93], [0.12, 2.12], [-0.12, 2.12]], 0x6b4a2c); P([[0.5, 0.4], [0.55, 0.4], [0.55, 2.3], [0.5, 2.3]], 0x4a3524); P([[0.4, 2.0], [0.72, 2.0], [0.72, 2.18], [0.4, 2.18]], 0x6d747a); P([[-0.75, 1.75], [-0.45, 1.75], [-0.45, 2.15], [-0.75, 2.15]], 0xc23a30); P([[-0.8, 0.12], [0.8, 0.12], [0.8, 0.28], [-0.8, 0.28]], 0x5a4c3a); }
    // Westseite: heller Putz, rot gefasste Fenster, Rundbogentor (von vorn gesehen links der Giebel)
    h.fe(1, [-4.6, -1.8], 5.6, 1.2, 1.25, { f: FH.rahmen, k: 0x6b3226 }); h.fe(1, [1.6, 4.2], 5.6, 1.0, 1.2, { f: FH.rahmen, k: 0x6b3226 }); h.fe(1, [-4.9, -3.1, -0.6], 3.2, 0.9, 1.25, { f: FH.rahmen, k: 0x6b3226 }); h.fe(1, [-4.9, -3.6], 0.7, 0.85, 1.2, { f: FH.rahmen, k: 0x6b3226 }); for (const u of [-2.0, -0.8]) h.to(1, u, 0.8, 2.0, 0x7a6a58); h.to(1, 2.2, 2.9, 3.4, 0x4a3022, { b: 1, k: 0xb8ab94, t: 1 });
    h.fe(0, [-3, 0.5, 3.6], 5.4, 0.6, 0.7, { f: 0x5a4a30, n: 1, r: 1 }); h.fe(0, [2.4], 3.0, 1.0, 1.0, { f: 0x4a3a2a, n: 1, r: 1 });
    h.kamin(3.6, 0.7, 0.75, 1.4, 0x8d877c); h.fallrohr(1, -5.6);
    return h.fertig();
  },
  // Zehntscheuergasse 4 („No 4“): graublaues Fachwerk, rot-weiße Winkelläden, Scheunentor mit Doppeladler 1764. −z = Gasse
  zehnt4() {
    const h = new FHaus(14.4, 11.9, 9.0, 16.7), r = FH.grau, w = 0xe6dabb, B = h.B, sh = 0xa32c38, tb = 0x5c3a2e, fe = { f: 0x4a3a30, k: r, kb: 0.08 };
    h.wand([[3.0, 0xb8a78e], [99, w]]); h.dach(MT.ROOF_R, { br: 0x5c666a, g: 0.4 });
    // Gasse, Wand 1: u links = Osten; Haustür und Fenster rechts, Tor in der Mitte
    for (const s of [0, 1]) { h.fa(s, 3.3, 6.1, s ? '|/..\\/|\\/' : '/\\|/..\\/', r, { r: 2, b: 0.3, d: 1 }); h.fa(s, 6.3, 9.0, s ? '/.\\/.X.\\/' : '\\/.X.\\/.', r, { r: 2, b: 0.3, d: 1 }); }
    h.to(1, 0.2, 3.3, 3.7, tb, { k: 0x4c2f26, b: 2, t: 1 });
    { const u = 1.0, y = 1.65; h.wf(B, 1, [[u - 0.7, y], [u + 0.7, y], [u + 0.85, y + 0.2], [u + 0.85, y + 1.5], [u + 0.7, y + 1.7], [u - 0.7, y + 1.7], [u - 0.85, y + 1.5], [u - 0.85, y + 0.2]], 0.15, 0xc99a5a); const a = (P, c) => h.wf(B, 1, P.map(([p, q]) => [u + p, y + q]), 0.18, c);
      for (const k of [-1, 1]) { const m = (P) => (k > 0 ? P : P.map(([p, q]) => [-p, q]).reverse()); a(m([[0.12, 0.6], [0.6, 0.55], [0.72, 1.15], [0.2, 1.1]]), 0x26292e); a(m([[0.0, 1.0], [0.16, 1.0], [0.3, 1.38], [0.1, 1.4]]), 0x26292e); } a([[-0.12, 0.2], [0.12, 0.2], [0.16, 0.7], [-0.16, 0.7]], 0x26292e); a([[-0.18, 0.6], [0.18, 0.6], [0.18, 0.76], [-0.18, 0.76]], 0xc23a40); a([[-0.18, 0.76], [0.18, 0.76], [0.18, 0.9], [-0.18, 0.9]], 0xf0ece0); a([[-0.18, 0.9], [0.18, 0.9], [0.18, 1.04], [-0.18, 1.04]], 0xc23a40); a([[-0.14, 1.42], [0.14, 1.42], [0.1, 1.6], [-0.1, 1.6]], FH.gold); }
    h.to(1, 5.6, 1.35, 2.35, tb, { k: 0x4c2f26, b: 2 }); h.fe(1, [3.6], 1.3, 0.75, 0.95, { ...fe, k: 0x5c463a, n: 3, r: 4, s: sh, sz: 0xf2efe8 }); h.fe(1, [4.2], 4.4, 0.6, 0.95, { ...fe, s: sh, sz: 0xf2efe8 }); h.fe(1, [-4.8], 4.3, 0.4, 0.7, { ...fe, n: 1, s: sh, sz: 0xf2efe8 }); h.to(1, -5.4, 1.0, 2.2, tb, { k: 0x4c2f26, b: 1 }); h.fe(1, [-3.6], 1.3, 0.7, 0.9, { ...fe, n: 3, r: 3 });
    // Hintere Gasse, Wand 0
    h.fe(0, [-4.6, 3.9], 4.4, 0.6, 0.95, { ...fe, s: sh, sz: 0xf2efe8 }); h.fe(0, [-5.2, 1.4], 7.2, 0.6, 0.9, { ...fe, s: sh, sz: 0xf2efe8 }); h.to(0, -0.6, 3.1, 3.5, 0x6b6459, { k: 0x54605f, t: 1 }); h.fe(0, [-4.2], 1.2, 0.9, 1.1, { ...fe, s: sh, sz: 0xf2efe8, n: 3, r: 3 }); h.to(0, 4.4, 1.1, 2.3, tb, { k: 0x5c463a, b: 1 });
    // Westgiebel
    h.fa(3, 3.3, 6.1, '/\\.|.\\/\\', r, { b: 0.24, d: 1 }); h.fa(3, 6.3, 9.0, '\\/|..|\\/', r, { b: 0.24, d: 1 }); h.fa(3, 9.1, 11.7, '/\\..\\/', r); h.fa(3, 11.8, 14.2, '/..\\', r); h.fa(3, 14.3, 16.4, '..', r, { r: 1 });
    h.fe(3, [-2.4, 2.4], 4.4, 0.7, 0.95, fe); h.fe(3, [-2.4, 0, 2.4], 7.4, 0.7, 0.95, fe); h.fe(3, [-1.2, 1.2], 10.0, 0.6, 0.8, fe); h.fe(3, [0], 12.6, 0.5, 0.7, fe); h.fe(3, [2.5], 1.2, 0.8, 1.0, fe);
    return h.fertig();
  },
  // Zehntscheuergasse 6 (1707): dunkelrotes Fachwerk mit geschweiften Kreuzen, graue Fensterrahmen. −z = Gasse, +x = freier Ostgiebel
  zehnt6() {
    const h = new FHaus(18.9, 12.6, 8.7, 16.6), r = 0x6e2c24, w = 0xf2f0ea, B = h.B, g = 0x8f908c, br = 0x9a7762, fe = { f: 0xf4f3ef, k: g, kb: 0.2, n: 4, r: 2 };
    h.wand([[2.8, 0xb9b2aa], [99, w]]); h.rc = 0xc4aca8; h.dach(MT.ROOF_R, { br: 0xc9c9c4, g: 0.35 });
    // Gasse, Wand 1, u links = Osten: drei Fensterachsen, Haustür, Garage, Scheunentor
    h.fa(1, 2.95, 5.7, '\\c/c\\c|X\\/\\/', r, { b: 0.24, r: 2 }); h.fa(1, 6.0, 8.7, '/|\\|/c|\\/.\\/', r, { b: 0.24, r: 2, d: 1 });
    h.fe(1, [-7.1, -4.1], 3.95, 1.45, 1.5, fe); h.fe(1, [-0.9], 3.95, 1.0, 1.5, { ...fe, n: 3 }); h.fe(1, [-7.0, -4.1], 6.95, 1.3, 1.3, fe); h.fe(1, [-0.9], 6.95, 1.0, 1.3, { ...fe, n: 3 }); h.fe(1, [7.9], 3.9, 0.6, 0.6, { f: br, k: g, kb: 0.1, n: 1, r: 1 });
    h.ka(B, 1, -6.4, 0, 3.6, 2.3, 0, 0.06, g); h.to(1, -7.2, 1.6, 2.05, br, { m: MT.PLASTER }); B.mt(MT.PLASTER); h.ka(B, 1, -5.4, 1.0, 1.05, 1.0, 0.06, 0.12, br); B.mt(MT.PLAIN); h.to(1, -2.9, 1.0, 2.1, 0x4a2a1e, { gl: 1 }); h.to(1, -0.9, 2.2, 2.3, 0x8a6c58, { t: 1, m: MT.PLASTER }); for (const u of [-1.4, -0.4]) h.wf(h.W, 1, [[u, 1.35], [u + 0.2, 1.6], [u, 1.85], [u - 0.2, 1.6]], 0.16, PAL.win);
    h.to(1, 3.1, 2.8, 3.4, 0x94735e, { k: 0x7d7c76, t: 1, m: MT.PLASTER }); h.fe(1, [7.0], 1.0, 0.7, 0.8, { f: 0x5a4c3e, k: 0x8a8378 }); bank(B, 4.7, -h.z - 0.55, Math.PI, 0);
    // Ostgiebel, Wand 2: u rechts = Norden (Gasse)
    h.fa(2, 2.95, 5.7, '/..|/c\\', r, { b: 0.24 }); h.fa(2, 6.0, 8.7, '/..\\/c\\', r, { b: 0.24, d: 1 }); h.fa(2, 8.8, 11.4, '/\\/.|/\\/', r); h.fa(2, 11.5, 13.9, '//.|.\\', r); h.fa(2, 14.0, 16.3, '/.\\', r);
    h.fe(2, [3.6], 3.95, 1.4, 1.5, fe); h.fe(2, [3.6], 6.95, 1.3, 1.3, fe); h.fe(2, [-3.4, -1.9], 3.6, 0.75, 1.3, { f: 0xf4f3ef, k: g, kb: 0.1 }); h.fe(2, [-2.6], 6.9, 0.75, 1.3, { f: 0xf4f3ef, k: g, kb: 0.1 }); h.fe(2, [-2.5, -1.8, 0.6, 1.35], 9.6, 0.5, 0.75, { f: 0xf4f3ef, k: g, kb: 0.07 }); h.fe(2, [-0.45, 0.35], 12.2, 0.55, 0.85, { f: 0xf4f3ef, k: g, kb: 0.07 }); h.fe(2, [0], 15.0, 0.5, 0.75, { f: 0xf4f3ef, k: g, kb: 0.07 });
    h.fe(2, [0.3], 0.6, 0.75, 1.5, { f: 0xf4f3ef, k: g }); B.mt(MT.BOARD); h.ka(B, 2, 3.2, 0.6, 1.0, 1.7, 0.02, 0.1, br); B.mt(MT.PLAIN); h.fe(2, [-4.6, -2.7], 1.1, 0.45, 0.65, { f: 0x3a332c, n: 1, r: 1, si: 0 });
    // Hintere Gasse, Wand 0: Laube unter angeschlepptem Dach
    h.fa(0, 2.95, 5.7, '/.\\./.\\./.\\', 0x8a3a28, { b: 0.22 }); h.fa(0, 6.0, 8.7, '\\./.\\./.\\./', 0x8a3a28, { b: 0.22 }); h.fe(0, [-6, -2.5, 1, 4.5, 7.5], 6.9, 0.9, 1.2, { f: 0xf4f3ef }); h.fe(0, [1, 4.5, 7.5], 3.8, 0.9, 1.2, { f: 0xf4f3ef });
    { const x0 = -9.2, x1 = -3.4, z = h.z; h.R.mt(MT.ROOF_R); h.fl(h.R, [[x0, 4.0, z + 2.9], [x1, 4.0, z + 2.9], [x1, 6.0, z], [x0, 6.0, z]], PAL.snow); B.mt(MT.BOARD); h.fl(B, [[x1, 3.9, z + 2.9], [x0, 3.9, z + 2.9], [x0, 5.9, z], [x1, 5.9, z]], PAL.woodD); B.mt(MT.PLAIN); h.R.mt(MT.PLAIN); for (const x of [x0 + 0.3, x1 - 0.3]) { B.box(0.24, 4.1, 0.24, x, 0, z + 2.5, 0x8a3a28); limbBox(B, [x, 2.4, z + 2.5], [x, 4.4, z + 0.6], 0.16, 0.16, 0x8a3a28); } }
    h.kamin(2.0, 0.8, 0.8, 1.1, 0x9a8f80); laterne(B, 9.0, -h.z - 1.2, 3.2, 0); h.lights.push([9.0, 3.4, -h.z - 1.2, 6]);
    return h.fertig();
  },
  // Mittlere Gasse 8 (Bauernhaus): rotbraunes Fachwerk, ockergelbe Tore, weites Giebeldach mit geschnitzten Bügen. −z = Mittlere Gasse, +x = Ostgiebel
  mittlere8() {
    const h = new FHaus(20.75, 11.6, 7.1, 15.1), r = 0x98512f, w = 0xeedfb6, o = 0xcfa964, B = h.B, gb = 0xc79c45, fe = { f: FH.rahmen, k: 0xb89a62, kb: 0.07 };
    h.wand([[2.4, 0xc4a87c], [99, w]]); h.rc = 0x9c9090; h.dach(MT.ROOF_R, { br: 0x6e3226, g: 0.15 });
    h.B.mt(MT.PLASTER); h.wf(h.B, 1, [[-1.4, 2.3], [10.37, 2.3], [10.37, 3.35], [-1.4, 3.35]], 0.02, 0xc4a87c); h.B.mt(MT.PLAIN); // Scheune: ockerfarbener Putz bis zur Schwelle
    // Straße, Wand 1, u links = Osten: Wohnteil links, Scheune rechts
    h.fa(1, 2.45, 4.7, './|.|././', r, { u: [-10.37, -1.4], b: 0.22, k: 9 }); h.fa(1, 4.8, 7.1, '|./|.\\..|', r, { u: [-10.37, -1.4], b: 0.22, k: 9 });
    h.fa(1, 3.3, 4.7, 'XX\\/\\/.', r, { u: [-1.4, 10.37], b: 0.24, r: 1, k: 8 }); h.fa(1, 4.8, 7.1, '\\/\\/.\\/', r, { u: [-1.4, 10.37], b: 0.24, r: 2 });
    h.fe(1, [-9.4, -7.8, -6.3, -4.1, -2.4], 5.4, 0.72, 1.2, fe); h.fe(1, [-9.4, -7.8, -6.3, -4.1, -2.4], 3.05, 0.72, 1.2, fe);
    h.to(1, -5.9, 0.95, 2.05, 0x6b3a24, { k: 0x8a5c3a, gl: 1 }); h.fe(1, [-7.0, -3.2], 1.25, 0.65, 0.75, { f: FH.rahmen, k: 0xd9c9a4 }); h.fe(1, [-9.2], 1.0, 0.35, 0.7, { f: 0x3a2f26, n: 1, r: 1, si: 0 }); h.to(1, -4.6, 1.0, 2.1, gb, {});
    h.to(1, 0.4, 3.2, 3.1, gb, { t: 1, k: r }); h.fe(1, [4.1], 1.3, 0.75, 0.85, { f: 0x5a4632, k: 0xd2c4a4 }); h.to(1, 7.6, 3.1, 2.3, gb, { t: 1, m: MT.PLASTER }); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) h.ka(B, 1, 7.6 + q * 0.77, 0.12 + i * 0.24, 1.4, 0.05, 0.11, 0.15, 0x9c7636); B.mt(MT.BOARD); h.ka(B, 1, 3.1, 3.3, 0.95, 1.15, 0.02, 0.12, gb); B.mt(MT.PLAIN); h.ba(1, [10.2, 0], [10.2, 7], 0.4, r);
    // Ostgiebel, Wand 2, u rechts = Norden (Straße)
    h.fa(2, 2.7, 4.75, '|..|\\\\/|.', r, { b: 0.24, d: 1, k: 5 }); h.fa(2, 4.85, 7.1, '/.\\./|..|', r, { b: 0.24, k: 5 }); h.fa(2, 7.2, 9.4, '/\\/.\\/|\\/\\', r, { b: 0.2 }); h.fa(2, 9.5, 11.6, '/\\/.\\.\\', r, { b: 0.2 }); h.fa(2, 11.7, 13.4, '/\\.\\', r, { r: 1, b: 0.18 }); h.fa(2, 13.5, 14.9, 'XX', r, { r: 1, b: 0.13 });
    h.fe(2, [4.4], 5.45, 1.05, 1.2, fe); h.fe(2, [4.4], 3.15, 1.1, 1.25, fe); h.fe(2, [-3.1, -5.0], 5.4, 0.7, 1.1, fe); h.fe(2, [-0.6], 5.7, 0.55, 0.6, fe); h.fe(2, [-2.4, -4.7], 3.2, 0.75, 1.2, fe); h.fe(2, [-0.7], 8.0, 0.6, 0.7, { f: 0x3a2a22 }); h.fe(2, [2.3], 9.9, 0.75, 0.75, { f: 0x3a2a22 }); h.fe(2, [-0.45, 0.4], 10.7, 0.5, 0.65, { f: 0x3a2a22 }); h.fe(2, [-3.6, -2.3], 1.35, 0.4, 0.6, { f: 0x3a2f26, n: 1, r: 1, si: 0 });
    // weiter Dachüberstand am Giebel mit Hängepfosten und Bügen
    { const g = h.teil(h.x + 0.75, 0, 1.5, 11.6, 7.1, 15.1); g.dach(MT.ROOF_R, { g: 0.05, br: 0x7a3a2c });
      for (const k of [-1, 1]) for (const t of [0.12, 0.42, 0.72]) { const z = k * 5.8 * (1 - t), y = 7.1 + 8 * t; B.box(1.4, 0.22, 0.22, h.x + 0.7, y - 0.75, z, r); limbBox(B, [h.x + 0.05, y - 1.8, z], [h.x + 1.15, y - 0.7, z], 0.22, 0.2, 0x5a2a20); B.box(0.16, 0.9, 0.16, h.x + 1.3, y - 1.2, z, r); } }
    // Schleppdach nach Süden
    { const x0 = 4.4, x1 = 10.37, z = h.z, m = 8 / 5.8; const y1 = 7.1 - m * 1.95; h.R.mt(MT.ROOF_R); h.fl(h.R, [[x0, y1 + 0.2, z + 1.95], [x1 + 0.15, y1 + 0.2, z + 1.95], [x1 + 0.15, 7.3, z], [x0, 7.3, z]], PAL.snow); h.R.mt(MT.PLAIN); B.mt(MT.PLASTER); h.fl(B, [[x0, -2, z + 1.7], [x1, -2, z + 1.7], [x1, y1 + 0.35, z + 1.7], [x0, y1 + 0.35, z + 1.7]], w); h.fl(B, [[x1, -2, z + 1.7], [x1, -2, z], [x1, 7.1, z], [x1, y1 + 0.35, z + 1.7]], w); h.fl(B, [[x0, -2, z], [x0, -2, z + 1.7], [x0, y1 + 0.35, z + 1.7], [x0, 7.1, z]], w); B.mt(MT.PLAIN); }
    h.fa(0, 4.8, 7.0, '/.\\./.\\', r, { u: [-10.37, 4.2], b: 0.2 }); h.fe(0, [-8, -5, -2, 1.5], 5.3, 0.9, 1.2, fe); h.fe(0, [-8, -5, -2, 1.5], 1.0, 0.9, 1.1, fe);
    h.kamin(5.6, 0.5, 0.8, 1.1, 0x4a3a32);
    return h.fertig();
  },
  // Hintere Gasse 20: weinrotes Rasterfachwerk, drei Gauben, zwei rote Garagentore, Vordach. −z = Kirchplatzseite
  hintere20() {
    const h = new FHaus(13, 9.1, 7.3, 13.2), r = 0x73424a, w = 0xeeebe6, B = h.B, fe = { f: FH.rahmen, k: r, kb: 0.07, n: 2, r: 3 }, rt = 0x8e1a22;
    h.wand([[2.35, 0xeae6de], [99, w]]); h.rc = 0xd8acac; h.dach(MT.ROOF_R, { br: 0x5e2a2a, g: 0.3 });
    // Wand 1, u links = Osten
    h.fa(1, 2.4, 4.55, '|.|.\\||.|.|.', r, { r: 3, b: 0.16 }); h.fa(1, 4.75, 7.2, '|.|./||.|.|.', r, { r: 3, b: 0.16, d: 1 });
    const ax = [-5.1, -3.3, -0.5, 2.1, 4.2]; h.fe(1, ax.concat(5.9), 5.55, 0.85, 1.35, fe); h.fe(1, ax, 3.05, 0.85, 1.2, fe); h.fe(1, [5.9], 3.05, 0.85, 1.2, fe); h.ka(B, 1, 2.2, 4.85, 1.2, 0.55, 0, 0.1, 0xf4f2ea);
    for (const u of [-4.55, -1.4]) h.to(1, u, 2.7, 2.05, rt, { k: 0xd6d0c6 }); h.to(1, 2.75, 1.15, 2.15, 0x7a3a22, { k: 0x8a2a2a, gl: 1 }); h.fe(1, [4.1], 0.9, 0.75, 1.1, { f: FH.rahmen, n: 2, r: 3, bl: 0xd63a4a });
    // Vordach über der Haustür
    { const x = -2.75, z = -h.z; h.R.mt(MT.ROOF_R); h.fl(h.R, [[x + 1.25, 2.5, z - 1.1], [x - 1.25, 2.5, z - 1.1], [x - 1.1, 3.25, z], [x + 1.1, 3.25, z]], PAL.snow); h.R.mt(MT.PLAIN); B.box(2.4, 0.12, 0.12, x, 2.42, z - 1.05, r); for (const k of [-1, 1]) limbBox(B, [x + k * 1.0, 1.7, z - 0.05], [x + k * 1.0, 2.45, z - 0.95], 0.11, 0.11, r); h.lights.push([x, 2.2, z - 0.7, 6]); }
    h.ga(1, [-4.3, -0.5], 1.15, 8.6, 1.15, { c: w }); h.ga(1, [4.0], 2.8, 8.9, 1.2, { c: w, n: 2 });
    h.fa(2, 2.4, 4.55, '|.\\|.|/.|', r, { r: 3, b: 0.16 }); h.fa(2, 4.75, 7.2, '|./|.|\\.|', r, { r: 3, b: 0.16 }); h.fe(2, [-2.6, 0, 2.6], 5.5, 0.85, 1.35, fe); h.fe(2, [-2.6, 2.6], 3.05, 0.85, 1.2, fe); h.fe(2, [-1.2, 1.2], 8.4, 0.8, 1.15, fe); h.fe(3, [-1.2, 1.2], 8.4, 0.8, 1.15, fe); h.fe(3, [-2.4, 2.4], 5.5, 0.85, 1.35, fe);
    h.fe(0, [-4.8, -2, 2, 4.8], 5.5, 0.9, 1.3, { f: FH.rahmen }); h.fe(0, [-4.8, -2, 2, 4.8], 2.9, 0.9, 1.3, { f: FH.rahmen }); h.ga(0, [-3, 3], 2.0, 8.8, 1.2, { c: w, n: 2 });
    // Efeu an der Ecke und der große Busch davor
    B.mt(MT.LAUB); for (let i = 0; i < 4; i++) { const u = 5.0 + i * 0.42, t = [3.4, 5.2, 6.1, 4.8][i]; h.wf(B, 1, [[u - 0.05, -1], [u + 0.5, -1], [u + 0.45, t * 0.85], [u + 0.24, t], [u, t * 0.88]], 0.16 + (i % 2) * 0.05, 0x47602f); } for (const [x, z, q] of [[-6.1, -1.2, 1.25], [-7.2, -1.5, 1.4], [-6.7, -2.2, 1.1]]) B.sphere(q, x, 0.8, -h.z + z, 0x55713a, 0.95); B.mt(MT.PLAIN);
    bank(B, -4.4, -h.z - 0.55, Math.PI, 0); h.kamin(1.0, 0.4, 0.8, 0.9, 0x8a5a48);
    return h.fertig();
  },
  // Mittlere Gasse 19: dunkelbraunes Fachwerk mit freiem Ostgiebel. +z = Platz (Süden)
  mittlere19() {
    const h = new FHaus(14.5, 10.8, 7.5, 14.7), r = 0x3b2618, w = 0xeee6cc, B = h.B, fe = { f: FH.rahmen, k: 0x5a2f24, kb: 0.08 };
    h.wand([[1.2, 0xd8cfb6], [99, w]]); h.dach(MT.ROOF_R, { br: 0x33231a, g: 0.25 });
    // Südseite: links verputztes Erdgeschoss, rechts bis zum Boden Fachwerk
    h.fa(0, 4.8, 7.4, '|.|/./|.x\\', r, { b: 0.24, k: 11 }); h.fa(0, 2.4, 4.65, '/.|\\/.|', r, { u: [-2.2, 7.25], b: 0.24, k: 6 }); h.fa(0, 0.2, 2.35, '|...|', r, { u: [1.2, 7.25], b: 0.22, r: 1 });
    h.fe(0, [-6.4, -5.7, -3.9, -3.1, -0.3, 2.7, 4.6], 5.65, 0.72, 1.2, fe); h.fe(0, [-0.2, 4.8], 3.1, 1.1, 1.05, fe); h.fe(0, [-5.4], 2.7, 2.5, 1.2, { f: 0x4a3626, n: 2, r: 1 }); h.to(0, -3.1, 1.5, 2.9, 0xf0ede4, { gl: 1, t: 1 }); h.to(0, 0.0, 2.3, 2.2, 0x8a3a26, { t: 1 }); h.to(0, 2.6, 1.6, 2.2, 0x7a2f20, {}); h.fe(0, [5.6], 0.9, 1.0, 1.0, { f: 0x5a2f24 });
    // Ostgiebel, Wand 2
    h.fa(2, 0.3, 2.35, '|./|.\\.|', r, { b: 0.24, r: 2 }); h.fa(2, 2.45, 4.7, '\\|/.\\./|', r, { b: 0.24, r: 2 }); h.fa(2, 4.8, 7.4, '/.\\/|.\\/', r, { b: 0.24, r: 2 }); h.fa(2, 7.5, 9.9, '/\\/.\\/\\', r, { b: 0.2 }); h.fa(2, 10.0, 12.2, '/.\\/', r); h.fa(2, 12.3, 14.4, '/\\', r, { r: 2 });
    h.fe(2, [-4.2], 5.5, 1.0, 1.2, { f: 0x2f5a48, k: 0x5a2f24 }); h.fe(2, [-4.2], 3.0, 0.95, 1.2, fe); h.fe(2, [-1.4], 8.4, 0.75, 0.8, { f: 0x5a2f24, n: 1, r: 1 }); h.fe(2, [0.5], 10.8, 0.6, 0.8, { f: 0x4a3626 }); h.fe(2, [0], 12.8, 0.45, 0.6, { f: 0x5a2f24, n: 1, r: 1 });
    h.fe(1, [-5, -2, 1.5, 5], 5.4, 0.9, 1.2, fe); h.fe(1, [-5, -2, 1.5, 5], 2.4, 0.9, 1.2, fe); h.kamin(5.8, 0.4, 0.8, 0.9, 0x8a3f2c); h.fallrohr(0, -2.4);
    laterne(B, 7.6, h.z + 0.8, 3.0, 0); h.lights.push([7.6, 3.2, h.z + 0.8, 6]);
    return h.fertig();
  },
  // Mittlere Gasse 21: verputztes Bauernhaus, rote Läden, großes Scheunentor. +z = Platz
  mittlere21() {
    const h = new FHaus(12.3, 11, 5.8, 11.4), w = 0xeae0c6, B = h.B, rd = 0x7c2f26;
    h.wand([[0.7, 0xc9bb9c], [99, w]]); h.dach(MT.ROOF_R, { g: 0.2, br: 0x6b4a36 });
    B.mt(MT.BOARD); for (let i = 0; i <= 14; i++) h.ka(B, 0, -5.9 + i * 0.84, 5.05, 0.16, 0.18, 0, 0.42, 0x5a3f2c); B.mt(MT.PLAIN);
    h.fe(0, [-5.0, -3.45, -1.9], 3.7, 0.75, 1.05, { f: FH.rahmen, n: 3, r: 2, s: rd }); h.fe(0, [-3.7], 1.2, 0.85, 1.05, { f: FH.rahmen, n: 3, r: 2, s: rd }); h.to(0, -1.1, 1.05, 2.15, 0x6b3a22, { k: 0x7a4a34 });
    h.to(0, 1.45, 3.7, 4.7, 0x9a5228, { b: 2, k: 0x5a3626, t: 1 }); h.fe(0, [4.2], 2.4, 0.75, 0.6, { f: 0x6b6256 }); h.to(0, 5.35, 1.15, 1.95, 0x7a4426, { k: 0xb9ab8c });
    h.fe(2, [-2, 2], 3.4, 0.9, 1.1, { f: FH.rahmen }); h.fe(2, [0], 7.2, 0.8, 1.0, { f: FH.rahmen }); h.fe(1, [-4, 0, 4], 3.2, 0.9, 1.1, { f: FH.rahmen }); h.fe(3, [0], 7.4, 0.7, 0.9, { f: FH.rahmen }); h.kamin(-3.0, 0.4, 0.6, 1.1, 0x5a534a);
    return h.fertig();
  },
  // Schloßgasse 14: weißer Rauputz, grüne Läden, verbrettertes Zwerchgeschoss, Bogentor. +z = Schloßgasse
  schlossgasse14() {
    const h = new FHaus(17.2, 11.85, 5.3, 12.6), w = 0xf2f1ec, B = h.B, g = 0x2f7040, fe = { f: 0xf3f1ea, k: 0xd8cfae, kb: 0.1, s: g };
    h.wand([[99, w]]); h.dach(MT.ROOF_R, { g: 0.3, br: 0x4a3a2c });
    // u links = Westen (Schloss): Scheunenteil, rechts Wohnhaus
    h.to(0, -5.3, 3.0, 3.9, 0x6a3a28, { b: 2, k: 0x5a2a22, t: 1 }); h.to(0, -7.7, 0.9, 2.1, 0x5a3626, {}); h.fe(0, [-7.0], 2.7, 0.55, 0.8, { f: 0x7a5a3a });
    h.fe(0, [-2.2, 0.2, 2.6, 5.4], 3.35, 1.05, 1.35, fe); h.fe(0, [-2.2, 3.6, 6.4], 0.85, 1.05, 1.45, fe); h.to(0, 1.1, 1.05, 2.2, 0x4a2a20, { k: 0xd2c8a6 }); B.mt(MT.BOARD); h.ka(B, 0, 0.2, 2.45, 0.35, 0.75, 0.05, 0.3, 0x7a5228); B.mt(MT.PLAIN);
    h.ga(0, [2.6], 8.6, 6.7, 1.75, { c: 0x5a3024, n: 3, fw: 1.9, md: 0.45, fe: { n: 3, r: 1 } });
    h.fe(2, [-3, 0, 3], 3.3, 1.0, 1.3, fe); h.fe(2, [-1.8, 1.8], 6.4, 1.0, 1.2, fe); h.fe(2, [0], 9.4, 0.8, 0.9, { f: 0xf3f1ea }); h.fe(1, [-6, -2, 2, 6], 3.2, 1.0, 1.2, { f: 0xf3f1ea }); h.fe(3, [-1.5, 1.5], 6.4, 0.8, 1.0, { f: 0xf3f1ea });
    h.kamin(7.3, -0.6, 0.7, 1.2); bank(B, 4.9, h.z + 0.55, 0, 0); h.fallrohr(0, -3.2);
    return h.fertig();
  },
  // Schloßgasse 22 neben dem Schloss: Ladenfront mit Ziegelpfeilern, braunes Dach; rechts Garage mit Dachterrasse. +z = Gasse
  schlossgasse22() {
    const h = new FHaus(11.45, 10, 6.2, 11.1), w = 0xf0ead6, B = h.B, br = 0x8a4a32; h.rc = 0xc4cccc;
    h.wand([[99, w]]); h.dach(MT.ROOF_R, { g: 0.15, br: 0x6b5a48 });
    h.fe(0, [-3.6, 0.2, 3.6], 3.75, 2.0, 1.35, { f: 0xf4f3ee, k: 0xb9aa9a, n: 2, r: 1 });
    h.R.mt(MT.ROOF_R); h.fl(h.R, [h.p(0, -5.8, 2.75, 0.9), h.p(0, 5.8, 2.75, 0.9), h.p(0, 5.8, 3.2, 0), h.p(0, -5.8, 3.2, 0)], h.rc); h.R.mt(MT.PLAIN); h.ka(B, 0, 0, 2.6, 11.6, 0.16, 0, 0.88, 0x8a5a48);
    for (const u of [-5.5, -1.3, 3.1, 5.5]) h.ka(B, 0, u, 0, 0.5, 2.65, 0, 0.1, br); h.ka(B, 0, 0, 0, 11.4, 0.5, 0, 0.08, br); h.fe(0, [-3.4, 0.9], 0.55, 3.4, 1.95, { f: 0xe4e6e6, n: 3, r: 1, si: 0 }); h.to(0, 4.3, 1.1, 2.2, 0x6b4630, { gl: 1 });
    { B.mt(MT.GLAS); const m = 4.9 / 5, P = (u, z) => [u, 11.1 - m * z + 0.27, z]; for (const u of [-1.4, 3.2]) h.fl(B, [P(u - 0.45, 3.6), P(u + 0.45, 3.6), P(u + 0.45, 2.6), P(u - 0.45, 2.6)], 0x2c3846); B.mt(MT.PLAIN); }
    // Garage zum Schloss hin
    h.bx(3.2, 5.0, 4.2, h.x + 1.6, -2, 2.6, w, MT.PLASTER); const g = h.teil(h.x + 1.6, 2.6, 3.2, 4.2, 3, 3); g.to(0, 0, 2.7, 2.3, 0xa5622c, {}); B.mt(MT.BOARD); g.ka(B, 0, 0, 3.0, 3.3, 0.9, -0.1, 0.12, 0x8a5e3a); B.mt(MT.PLAIN);
    h.fe(3, [-2.4, 2.4], 3.8, 1.2, 1.3, { f: 0xf4f3ee }); h.fe(3, [0], 7.4, 1.0, 1.1, { f: 0xf4f3ee }); h.fe(2, [0], 7.4, 1.0, 1.1, { f: 0xf4f3ee }); h.fe(1, [-3.6, 0, 3.6], 3.8, 1.2, 1.3, { f: 0xf4f3ee }); h.kamin(-2, -0.8, 0.7, 1.1);
    return h.fertig();
  },
  // Gasthaus Löwen, Mittlere Gasse 3: weiß verputzt, drei Geschosse, schmiedeeiserner Ausleger. +z = Mittlere Gasse
  loewen() {
    const h = new FHaus(18.9, 11.5, 7.7, 15.1), w = 0xf5f3ef, B = h.B, fe = { f: FH.rahmen, k: 0xdcd6cc, kb: 0.12, n: 2, r: 2 };
    h.wand([[0.5, 0xc4beb6], [99, w]]); h.dach(MT.ROOF_R, { g: 0.2, o: 0.7, l: [1, -9.65, -5.2] });
    h.fe(0, [-3.6, -0.6, 2.4, 5.2, 8.0], 5.6, 1.05, 1.35, fe); h.fe(0, [-3.6, -0.6, 2.4, 5.2, 8.0], 3.1, 1.05, 1.35, { ...fe, n: 3 }); h.fe(0, [-3.9, -0.2, 3.4, 7.6], 0.9, 1.25, 1.25, { ...fe, n: 4, g: 0 }); for (const u of [-2.2, 1.6, 5.4]) h.to(0, u, 1.05, 2.15, 0x9a8a78, { k: 0xd2c6bc, gl: 1 }); h.text(0, -3.4, 2.65, 'GASTHAUS LÖWEN', 0.26, 0x3a332c); h.lights.push([1.6, 2.5, h.z + 0.8, 7], [-3.9, 1.6, h.z + 0.8, 6]);
    // Flachdachteil am Westende mit Schriftzug
    { const t = h.teil(-7.35, 2.6, 4.28, 6.54, 9.5, 9.5); t.wand([[99, w]]); t.fe(0, [0], 5.8, 1.6, 1.4, fe); t.fe(0, [0], 3.0, 1.6, 1.4, fe); t.fe(0, [0], 0.6, 2.4, 1.9, { ...fe, n: 3, r: 1 }); t.fe(3, [-1.6, 1.6], 5.8, 1.3, 1.3, fe); t.fe(3, [-1.6, 1.6], 3.0, 1.3, 1.3, fe); t.text(3, -1.7, 7.9, 'LÖWEN', 0.75, 0x2b2b30); h.bx(4.4, 0.2, 6.7, -7.35, 9.45, 2.6, 0x7a7c7e, MT.METAL); h.R.mt(MT.SNOW).box(4.2, 0.12, 6.5, -7.35, 9.65, 2.6, PAL.snow); h.R.mt(MT.PLAIN); }
    h.ga(0, [2.0], 11.5, 9.0, 1.45, { c: 0xe9e4da, n: 5, fw: 1.2 }); h.ga(1, [-5, 0, 5], 2.0, 9.0, 1.3, { c: 0xe9e4da, n: 2 }); h.fe(1, [-7, -3.5, 0, 3.5, 7], 5.6, 1.05, 1.35, fe); h.fe(1, [-7, -3.5, 0, 3.5, 7], 2.6, 1.05, 1.35, fe);
    // Wirtshausausleger mit goldenem Löwen und Laternen
    { const a = h.p(0, -5.0, 5.0, 0.05), b = h.p(0, -5.0, 5.0, 2.1); B.tube([a, b], 0.045, 0x23211f, 5); B.tube([h.p(0, -5.0, 4.2, 0.05), h.p(0, -5.0, 4.95, 1.4)], 0.03, 0x23211f, 4); B.box(0.07, 0.8, 1.1, a[0], 3.95, a[2] + 1.45, 0x23211f); B.box(0.1, 0.6, 0.9, a[0], 4.05, a[2] + 1.45, 0x7fb0b8); B.box(0.13, 0.32, 0.55, a[0], 4.18, a[2] + 1.45, FH.gold); B.sphere(0.09, a[0], 5.0, b[2], FH.gold); }
    h.kamin(-1, -0.7, 0.8, 1.2, 0xd8d2c8);
    for (const x of [-3.6, 3.6]) tableSet(B, x, h.z + 2.2, 0, null, 0);
    return h.fertig();
  },
  // St.-Anna-Kapelle mit Einsiedelei (barock): Lachsrosa Gliederung, Zwiebeltürmchen, Kapellenerker. +x = Chor (Osten), −z = Tuttlinger Straße
  anna() {
    const c = 0xf4efe2, r = FH.rosa, h = new FHaus(18.3, 15.3, 5.2, 10.1), B = h.B, R = h.R, X = -1.15, Z = -0.15, rb = { f: 0x3f3a36, k: 0xd99a62, kb: 0.2, b: 1, n: 3, r: 5 }, fe = { f: 0xf4f3ee, k: r, kb: 0.14 }; h.rc = 0xadc4f3;
    const T = (x0, x1, z0, z1, e, f, v, quer) => h.teil((x0 + x1) / 2 + X, (z0 + z1) / 2 + Z, quer ? z1 - z0 : x1 - x0, quer ? x1 - x0 : z1 - z0, e, f, v, quer);
    const ecke = (t, ss, y) => { for (const s of ss) for (const k of [-1, 1]) t.ka(B, s, k * (t.hb(s) - 0.28), 0, 0.56, y, 0, 0.07, r); };
    const ortg = (t, s) => { const u = t.um(s); t.ba(s, u[2], u[3], 0.45, r); t.ba(s, u[4], u[3], 0.45, r); };
    // Schiff
    const n = T(-6.7, 4.8, -4.3, 3.25, 5.2, 10.1, 0.03); n.wand([[0.5, 0xc99a84], [99, c]]); n.dach(MT.ROOF_R, { g: 0.08, o: 0.5, br: r, ein: 1 }); ecke(n, [3, 1], 5.0); ortg(n, 3);
    n.fe(3, [0.2], 6.6, 0.55, 1.2, { f: 0x9fb0b8, k: 0xe6decd, b: 1, n: 1, r: 1 }); n.wf(B, 3, Array.from({ length: 10 }, (_, i) => [0.1 + Math.cos(i * 0.628) * 0.25, 8.5 + Math.sin(i * 0.628) * 0.25]), 0.08, 0x3a332c);
    // Straßenseite (Wand 1, u links = Osten): Fenster, Wandbild, Portal
    n.fe(1, [0.9], 1.6, 0.95, 2.7, rb); n.ka(B, 1, 2.9, 1.2, 1.5, 2.7, 0, 0.05, 0xe0b08a); n.wf(B, 1, n.bogen(2.9, 3.6, 1.7, 0.9, 1), 0.06, 0xdc9c74); n.fe(1, [2.9], 1.75, 0.6, 1.1, { f: 0x4a3a34, k: 0x9a3a34, b: 2, n: 3, r: 4 }); n.to(1, 4.85, 1.0, 2.4, 0x5b3a26, { k: r, b: 1, y: 0.35 }); n.wf(B, 1, [[4.1, 3.05], [5.6, 3.05], [4.85, 3.7]], 0.09, r);
    // Chor: vieleckig, mit Walm
    { const P = [[4.6, -4.35], [8.2, -4.35], [9.4, -3.4], [10.3, -2.2], [10.2, 0.6], [9.4, 1.7], [8.5, 2.7], [4.6, 2.9]].map(([x, z]) => [x + X, z + Z]), m = P.length, w = [7.4 + X, 10.1, -0.55 + Z], q = [4.6 + X, 10.1, -0.55 + Z]; B.mt(MT.PLASTER);
      for (let i = 0; i < m - 1; i++) { const a = P[i], b = P[i + 1]; h.fl(B, [[b[0], -2, b[1]], [a[0], -2, a[1]], [a[0], 0.5, a[1]], [b[0], 0.5, b[1]]], 0xc99a84); h.fl(B, [[b[0], 0.5, b[1]], [a[0], 0.5, a[1]], [a[0], 5.2, a[1]], [b[0], 5.2, b[1]]], c); }
      const o = P.map(([x, z], i) => [x + (i > 0 && i < m - 1 ? 0.35 : 0), 5.05, z + (z < Z ? -0.4 : 0.4)]); R.mt(MT.ROOF_R); h.fl(R, [o[1], o[0], q, w], h.rc); for (let i = 1; i < m - 2; i++) h.fl(R, [o[i + 1], o[i], w], h.rc); h.fl(R, [o[m - 1], o[m - 2], w, q], h.rc); R.mt(MT.PLAIN); B.mt(MT.PLAIN);
      // Eckpfeiler und Bogenfenster auf den langen Seiten
      for (const i of [1, 3, 4, 6]) B.cyl(0.26, 0.26, 5.1, 6, P[i][0], 0, P[i][1], r);
      const win = (a, b, t) => { const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), an = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = Math.sin(an), nz = -Math.cos(an); B.box(1.35, 3.0, 0.1, x + nx * 0.04, 1.4, z + nz * 0.04, 0xd99a62, -an); h.W.box(0.95, 2.7, 0.1, x + nx * 0.1, 1.55, z + nz * 0.1, PAL.win, -an); };
      win(P[0], P[1], 0.6); win(P[3], P[4], 0.5); win(P[6], P[7], 0.45); }
    // Nordflügel mit Oratoriumserker an der Straße
    { const t = T(0.45, 4.6, -7.5, -4.3, 5.0, 7.9, 0, true); t.wand([[0.5, 0xc99a84], [99, c]], [0, 1, 2]); t.dach(MT.ROOF_R, { g: 0.08, br: r }); ecke(t, [2, 1, 0], 4.8); ortg(t, 2); t.fe(1, [0], 2.4, 0.8, 1.3, { f: 0x4a3a34, k: r, b: 2, n: 3, r: 3 });
      const e = t.teil(0, 0, 0.01, 1.9, 9, 9); void e; const q = t.p(2, 0, 0, 0.7), y = 2.5; B.mt(MT.PLASTER).cyl(0.85, 0.35, 0.9, 8, q[0], y - 0.9, q[2] + 0.35, r); B.box(1.7, 1.75, 1.2, q[0], y, q[2] + 0.35, 0xd9907a); B.mt(MT.PLAIN); h.W.box(1.35, 1.2, 1.26, q[0], y + 0.3, q[2] + 0.35, PAL.win); h.W.box(1.76, 1.2, 0.8, q[0], y + 0.3, q[2] + 0.35, PAL.win); B.box(1.95, 0.14, 1.45, q[0], y + 1.75, q[2] + 0.35, r); B.cone(1.15, 0.75, 4, q[0], y + 1.88, q[2] + 0.4, FH.kupfer, Math.PI / 4); B.mt(MT.PLAIN); }
    // Einsiedelei (Westflügel) nach Süden, zwei Geschosse
    { const t = T(-8.0, -0.65, 3.0, 7.8, 4.7, 9.4, 0, true); t.wand([[0.5, 0xc99a84], [99, c]]); t.dach(MT.ROOF_R, { g: 0.08, br: r }); ortg(t, 3); t.ka(B, 3, t.z - 0.3, 0, 0.6, 4.7, 0, 0.07, r); t.fe(3, [-1.4, 1.6], 3.3, 0.85, 1.2, fe); t.fe(3, [-1.4, 1.6], 0.8, 0.85, 1.2, fe); t.fe(3, [-0.2], 6.2, 0.5, 0.6, { ...fe, kb: 0.1 }); t.fe(0, [0.9], 3.2, 0.6, 1.0, fe); t.fe(0, [0.9], 0.8, 0.6, 1.0, fe); t.fe(1, [0], 1.6, 0.6, 1.0, fe); t.kamin(-1.0, 0.7, 0.8, 1.5, 0xc9c0b2); }
    // Südflügel mit Sonnenuhr
    { const t = T(1.05, 4.95, 3.0, 6.5, 5.2, 8.0, 0, true); t.wand([[0.5, 0xc99a84], [99, c]], [0, 1, 3]); t.dach(MT.ROOF_R, { g: 0.08, br: r }); ecke(t, [3], 5.2); ortg(t, 3); t.fe(3, [0], 2.9, 0.9, 1.4, { f: 0x4a3a34, k: r, b: 2, n: 3, r: 3 }); t.fe(3, [0], 0.6, 0.9, 0.7, { f: 0x4a3a34, k: r, b: 2, n: 3, r: 1 }); for (let i = 0; i < 7; i++) { const a = Math.PI + i * Math.PI / 6; t.ba(3, [Math.cos(a) * 0.45, 5.9 + Math.sin(a) * 0.35], [Math.cos(a) * 0.65, 5.9 + Math.sin(a) * 0.55], 0.07, 0x8a9098); } t.ba(3, [0, 5.95], [-0.35, 5.4], 0.05, 0x3a332c, 0.08); }
    // Dachreiter mit Zwiebelhaube
    { const x = -4.9 + X, z = -0.5 + Z; B.mt(MT.BOARD).cyl(0.8, 1.05, 2.4, 8, x, 9.3, z, 0x3f4a47, 0, 0, Math.PI / 8); B.mt(MT.PLAIN); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; B.sphere(0.24, x + Math.cos(a) * 0.76, 11.1, z + Math.sin(a) * 0.76, 0x14171a, 1.3, 6); } fhHelm(B, [[1.25, 0], [0.85, 0.3], [0.95, 0.65], [1.0, 0.95], [0.75, 1.35], [0.25, 1.75], [0.1, 2.3], [0.07, 2.9]], 8, x, 11.6, z, 0x3f5f55); B.mt(MT.PLAIN); B.sphere(0.15, x, 14.5, z, 0x2b2b30); B.tube([[x, 14.4, z], [x, 15.7, z]], 0.03, FH.gold, 4); B.box(0.5, 0.05, 0.05, x, 15.2, z, FH.gold); B.box(0.35, 0.05, 0.05, x, 15.42, z, FH.gold); }
    // Steinkreuz im Garten
    B.mt(MT.STONE).box(0.6, 0.7, 0.6, 2.4, 0, 9.0, 0xb9a48f); B.mt(MT.PLAIN).box(0.24, 2.2, 0.24, 2.4, 0.7, 9.0, r); B.box(0.9, 0.24, 0.24, 2.4, 2.1, 9.0, r); B.mt(MT.PLAIN);
    h.lights.push([-6.1, 3.2, -5.2, 6]);
    return h.fertig();
  },
  bahnhof() { return fhBahnhof(); },
};

// Fernmodelle: Baukörper, Dach und Turm in den richtigen Maßen und Farben (20 bis 150 Dreiecke je Haus). w = Wand, m = Wandmuster ab der
// Höhe s (darunter Sockelfarbe k), d = Deckung, q = Quergiebel oder Anbauten [cx, cz, L, T, Traufe, First, quer], t = Turm
// [x, z, Breite, Fuß, Schaft bis, Spitze, Farbe Schaft, Farbe Helm]
const FRIDINGEN_FERN = {
  rathaus: { w: 0xf0ead8, walm: 1, t: [0, 0, 1.7, 14, 16.9, 18.3, 0xe4dccb, FH.schiefer] }, martinus: { rc: 0xadc4f3, L: 30.7, T: 17.4, w: FH.tuff, m: MT.STONE, t: [17.5, 0, 5.5, -2, 27, 37.7, FH.tuff, FH.kupfer] },
  schloss: { w: 0xf0e8d0, m: MT.FACH, s: 8.3, k: 0xf0e8d0, t: [0, 0.5, 1.8, 17, 22.7, 25.4, 0x9c3032, 0x46554f] }, scharfeck: { w: 0xeadfbe, m: MT.FACH, s: 4.9, k: 0xeadfbe },
  oberestor5: { w: 0xeee4c2 }, gemeindehaus: { L: 17, T: 12.4, cz: 1.45, w: 0xeee4bf, walm: 1, q: [[-3.3, -3.6, 8.1, 10.3, 10.6, 17.6, 1]] }, kirchplatz8: { w: 0xf5f2ea, m: MT.FACH, s: 1.4, k: 0xcfc4a6, d: MT.ROOF_R },
  zehnt1: { w: 0xf6f4ee, m: MT.FACH, s: 2.4, k: 0xb4b7b9 }, zehnt2: { rc: 0xc4cccc, w: 0xead9b4, m: MT.FACH, s: 2.2, k: 0xcbb98f, d: MT.ROOF_R }, unterestor1: { rc: 0xb8d8dc, w: 0xeadcb0, m: MT.FACH, s: 2.3, k: 0xa79f92, d: MT.ROOF_R },
  zehnt4: { w: 0xd9d2c0, m: MT.FACH, s: 3, k: 0xb8a78e, d: MT.ROOF_R }, zehnt6: { w: 0xf2f0ea, m: MT.FACH, s: 2.8, k: 0xb9b2aa, d: MT.ROOF_R }, mittlere8: { w: 0xeedfb6, m: MT.FACH, s: 2.4, k: 0xc4a87c, d: MT.ROOF_R },
  hintere20: { w: 0xeeebe6, m: MT.FACH, s: 2.3, k: 0xeae6de }, mittlere19: { w: 0xeee6cc, m: MT.FACH, s: 0.5, k: 0xd8cfb6 }, mittlere21: { w: 0xeae0c6 }, schlossgasse14: { w: 0xf2f1ec }, schlossgasse22: { rc: 0xc4cccc, w: 0xf0ead6, d: MT.ROOF_R },
  loewen: { w: 0xf5f3ef }, anna: { rc: 0xadc4f3, L: 11.5, T: 7.6, cx: -2.1, cz: -0.6, e: 5.2, f: 10.1, w: 0xf4efe2, d: MT.ROOF_R, q: [[-5.5, 5.3, 4.8, 7.3, 4.7, 9.4, 1], [1.9, 4.6, 3.5, 3.9, 5.2, 8, 1], [1.4, -6.0, 3.2, 4.2, 5, 7.9, 1], [5.9, -0.8, 5.0, 7, 5.2, 9.0, 0]], t: [-6.05, -0.65, 1.8, 8, 12, 14.4, 0x3f4a47, 0x3f5f55] },
  bahnhof: { w: 0xb5ab84, m: MT.SCHINDEL, s: 4.3, k: 0xb39c74, km: MT.STONE, d: MT.ROOF_G, q: [[0, 3.1, 4.2, 7.9, 10.4, 13.6, 1]] },
};
function fridFern(id) {
  const D = STADT_FERN[id], [, , , L0, T0, e0, f0, , y0] = STADT_AT[id], h0 = new FHaus(1, 1, 1, 1), d = D.d || MT.ROOF_R, wm = D.m || MT.PLASTER, B = h0.B, R = h0.R;
  if (D.leer) { B.box(0.1, 0.1, 0.1, 0, -1, 0, 0x4f6e35); h0.R.box(0.1, 0.1, 0.1, 0, -1, 0, (D.rc ?? PAL.snow)); h0.W.box(0.1, 0.1, 0.1, 0, -1, 0, PAL.win); return h0.fertig(); }
  h0.rc = D.rc; h0.tief = D.tief || (BEURON_ORT_AT[id] ? 7 : y0 ? 5 : 2);
  const h = h0.teil(D.cx || 0, D.cz || 0, D.L || L0, D.T || T0, D.e || e0, D.f || f0), st = D.s ? [[D.s, D.k, D.km || MT.PLASTER], [99, D.w, wm]] : [[99, D.w, wm]];
  if (D.walm) { // Walmdach
    const x = h.x + 0.4, z = h.z + 0.4, e = h.e[0], r = Math.max(0, h.x - h.z), P = (a, y, b) => h.w3(a, y, b), a = [P(-x, e, -z), P(x, e, -z), P(x, e, z), P(-x, e, z)], p = P(-r, h.f, 0), q = P(r, h.f, 0);
    const um = h.um; h.um = (s) => { const b = h.hb(s); return [[-b, -h.tief], [b, -h.tief], [b, e], [-b, e]]; }; h.wand(st); h.um = um;
    R.mt(d); h.fl(R, [a[1], a[0], p, q], (D.rc ?? PAL.snow)); h.fl(R, [a[3], a[2], q, p], (D.rc ?? PAL.snow)); h.fl(R, [a[2], a[1], q], (D.rc ?? PAL.snow)); h.fl(R, [a[0], a[3], p], (D.rc ?? PAL.snow)); R.mt(MT.PLAIN);
  } else { h.wand(st); fernDach(h, d); }
  // Fensterreihen je Geschoss an den Traufseiten (of: ohne, für Hallen)
  if (!D.of) for (let y = 1.2; y < h.e[0] - 1.6; y += 2.7) for (const s of [0, 1]) { const n = clamp(Math.round(h.x / 1.7), 2, 12); for (let i = 0; i < n; i++) { const u = (i + 0.5) * 2 * h.x / n - h.x, p = (a, yy, o = 0.12) => h.p(s, a, yy, o), A = p(u, y, 0), E = p(u, y, 1); h.W.win(p(u - 0.5, y), p(u + 0.5, y), p(u + 0.5, y + 1.2), p(u - 0.5, y + 1.2), [E[0] - A[0], 0, E[2] - A[2]], FH.rahmen, 1, 1.2, fenArt(2, 1), hash01(i + s * 40, Math.round(y * 10), Math.round(h.x * 40))); } }
  for (const [cx, cz, L, T, e, f, quer, w] of D.q || []) { const q = h0.teil(cx, cz, L, T, e, f, 0, !!quer); q.wand(w || st); fernDach(q, d); } // w: eigene Wandstreifen des Flügels
  // Fenster in den Giebeln, nach oben weniger (nicht an Kirchen, Kapellen und Klosterbauten)
  if (!D.of && !D.walm && !D.t && !/_b$|^velts|kap/.test(id)) for (const s of [2, 3]) for (let y = 1.2; y < h.f - 2.4; y += 2.7) { const b = y + 1.6 < h.e[0] ? h.z : h.z * (h.f - y - 1.6) / (h.f - h.e[0]), n = Math.min(5, Math.floor(b / 1.3)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) * 2 / n - 1) * b, p = (a, yy, o = 0.12) => h.p(s, a, yy, o), A = p(u, y, 0), E = p(u, y, 1); h.W.win(p(u - 0.45, y), p(u + 0.45, y), p(u + 0.45, y + 1.3), p(u - 0.45, y + 1.3), [E[0] - A[0], 0, E[2] - A[2]], FH.rahmen, 0.9, 1.3, fenArt(2, 2), hash01(i, Math.round(y), s)); } }
  if (D.qw) { const [cx, cz, L, T] = D.qw, q = mhWand(h0.teil(cx, cz, L, T, D.e || e0, D.e || e0)); q.wand(st); mhWalm(h0, cx - L / 2, cx + L / 2, cz - T / 2, cz + T / 2, D.e || e0, D.f || f0, cx - 0.1, cx + 0.1, cz, { m: d }); }
  for (const [x, z] of D.tt || []) { B.mt(MT.PLASTER).cyl(2.65, 2.75, 27, 8, x, -13, z, D.w); B.mt(MT.PLAIN); fhHelm(B, [[2.95, 0], [2.8, 1.5], [1.2, 3.6], [0.1, 6]], 8, x, 14, z, 0x3f6e4e); }
  for (const s of D.sg || []) { const b = h.hb(s), e = h.e[0], P = [[b, e], [b * 0.93, e + 3.2], [b * 0.62, e + 5.4], [b * 0.55, e + 7.6], [b * 0.27, e + 9.6], [0, e + 11.6]], V = P.concat(P.slice(0, -1).reverse().map(([u, y]) => [-u, y])); for (const o of [0.1, -0.6]) { const Q = V.map(([u, y]) => h.p(s, u, y, o)); B.mt(MT.PLASTER); h.fl(B, o > 0 ? Q : Q.reverse(), D.w); } B.mt(MT.PLAIN); }
  if (D.t) { const [x, z, b, y0, y1, y2, c1, c2] = D.t; B.mt(wm === MT.STONE ? MT.STONE : MT.PLASTER).box(b, y1 - y0, b, x, y0, z, c1); B.mt(MT.PLAIN).cone(b * 0.74, y2 - y1, 4, x, y1, z, c2, Math.PI / 4); }
  return h.fertig();
}
function fernDach(h, m) { const D = h; // nur die beiden Dachflächen, mit Überstand
  for (const q of [-1, 1]) { const z = q * h.z, e = h.e[q < 0 ? 0 : 1], k = (h.f - e) / h.z, a = h.x + 0.4, P = [h.w3(-a, e - k * 0.5 + 0.2, z + q * 0.5), h.w3(a, e - k * 0.5 + 0.2, z + q * 0.5), h.w3(a, h.f + 0.2, 0), h.w3(-a, h.f + 0.2, 0)]; h.R.mt(m); h.fl(h.R, q > 0 ? P : P.reverse(), (D.rc ?? PAL.snow)); }
  h.R.mt(MT.PLAIN);
}
