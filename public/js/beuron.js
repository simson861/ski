'use strict';
// Echte Gebäude im Donautal zwischen Fridingen und Hausen, nach Fotos nachgebaut: Erzabtei und Ort Beuron, Jägerhaus,
// Ziegelhütte, Burg Wildenstein und Ruine Kallenberg. Lage, Grundriss und Höhen: amtliches 3D-Gebäudemodell (LoD2) und
// 1-m-Geländemodell (LGL Baden-Württemberg), Fassaden, Farben und Giebel von den Fotos. Baukasten, Koordinaten und
// Wandnummern wie in fridingen.js. Die Klosterbauten und die Burg haben eine feste Nullhöhe (Meereshöhe in BEURON_AT),
// damit aneinandergebaute Flügel genau zusammenpassen; ihre Mauern reichen mit h.tief bis unter den tiefsten Boden.

const BE = { putz: 0xf0dcc4, creme: 0xf0e2bc, wein: 0xb0a2b4, alt: 0xb6c6c0, dunkel: 0x8c9ca2, apricot: 0xe9cda9, stein: 0xdcc794, weiss: 0xf5f2ea, grau: 0xd9d4c8, rahmen: 0xf4f3ee, braun: 0x6b3a22, blei: 0x3b4148 };

// Sparfenster (rund 16 Dreiecke): u Mitte(n), y Brüstung. o: k Einfassung (null = keine), kb, f Rahmen, n × r Scheiben, b Bogen,
// si 0 = ohne Bank, s Läden, at Wandebene, g Lichtschein
function beF(h, s, us, y, w, hh, o = {}) {
  const B = h.B, at = o.at, kb = o.kb ?? 0.16, f = o.f ?? BE.rahmen, n = o.n ?? 2, r = o.r ?? 3, k = o.k === undefined ? BE.grau : o.k, t = Math.min(0.07, w * 0.08);
  for (const u of Array.isArray(us) ? us : [us]) {
    B.mt(MT.PLAIN);
    if (k !== null) h.wf(B, s, h.bogen(u, y - kb, w + kb * 2, hh + kb * 2, o.b), 0.05, k, at);
    if (!o.b) { // eckig: eine Fläche, Laibung, Rahmen und Scheiben zeichnet der Fenster-Shader (S3.patchWindows)
      const p = (a, c, d = 0.09) => h.p(s, a, c, d, at), q0 = p(u, y), q1 = p(u, y, 1.09);
      h.W.win(p(u - w / 2, y), p(u + w / 2, y), p(u + w / 2, y + hh), p(u - w / 2, y + hh), [q1[0] - q0[0], 0, q1[2] - q0[2]], f, w, hh, fenArt(n, Math.min(r, 6)), hash01(Math.round(u * 20) + s * 900, Math.round(y * 20), Math.round(h.x * 40 + h.ox * 7)));
    } else {
    h.wf(B, s, h.bogen(u, y, w, hh, o.b), 0.08, f, at); h.W.mt(MT.PLAIN); h.wf(h.W, s, h.bogen(u, y + t, w - t * 2, hh - t * 2, o.b), 0.11, PAL.win, at);
    for (let i = 1; i < n; i++) { const a = u - w / 2 + w * i / n; h.wf(B, s, [[a - t / 2, y], [a + t / 2, y], [a + t / 2, y + hh - 0.02], [a - t / 2, y + hh - 0.02]], 0.14, f, at); }
    for (let i = 1; i < r; i++) { const c = y + (o.b === 1 ? hh - w / 2 : hh) * i / (o.b === 1 ? r - 1 : r); h.wf(B, s, [[u - w / 2, c - t / 2], [u + w / 2, c - t / 2], [u + w / 2, c + t / 2], [u - w / 2, c + t / 2]], 0.14, f, at); }
    }
    if (o.si !== 0) { const p = (a, b, c) => h.p(s, a, b, c, at), a = u - w / 2 - 0.15, b = u + w / 2 + 0.15; h.fl(B, [p(a, y - 0.12, 0.2), p(b, y - 0.12, 0.2), p(b, y, 0.2), p(a, y, 0.2)], k ?? BE.grau); h.fl(B, [p(a, y, 0.2), p(b, y, 0.2), p(b, y, 0), p(a, y, 0)], k ?? BE.grau); }
    if (o.s != null) { B.mt(MT.BOARD); for (const q of [-1, 1]) { const m = u + q * (w * 0.76 + (k === null ? 0.03 : kb)), l = w * 0.25; h.wf(B, s, [[m - l, y - 0.03], [m + l, y - 0.03], [m + l, y + hh + 0.03], [m - l, y + hh + 0.03]], 0.12, o.s, at); } B.mt(MT.PLAIN); }
    if (o.g) { const q = h.p(s, u, y + hh / 2, 0.6, at); h.lights.push([q[0], q[1], q[2], o.g]); }
  }
}
// Spargaube (rund 12 Dreiecke): kleines Fenster unter einem lang hochgezogenen Schleppdach
function beG(h, s, us, w, y, hh, o = {}) {
  const q = s ? -1 : 1, e = h.e[s ? 0 : 1], hz = h.z - q * h.v, m = (h.f - e) / hz, md = o.md ?? m * 0.62, at = (h.f - y) / m + q * h.v, d = hh / (m - md), B = h.B, R = h.R, c = o.c ?? BE.creme;
  for (const u of us) {
    const P = (a, b, k) => h.p(s, a, b, k, at), a = u - w / 2, b = u + w / 2, yb = y + hh + md * d, x = w * 0.36;
    B.mt(MT.PLASTER); h.fl(B, [P(a, y, 0), P(b, y, 0), P(b, y + hh, 0), P(a, y + hh, 0)], c); h.fl(B, [P(a, y, 0), P(a, y + hh, 0), P(a, yb, -d)], c); h.fl(B, [P(b, y, 0), P(b, yb, -d), P(b, y + hh, 0)], c); B.mt(MT.PLAIN);
    h.fl(B, [P(u - x, y + 0.1, 0.04), P(u + x, y + 0.1, 0.04), P(u + x, y + hh - 0.08, 0.04), P(u - x, y + hh - 0.08, 0.04)], o.f ?? BE.rahmen);
    h.W.mt(MT.PLAIN); for (const k of [-1, 1]) h.fl(h.W, [P(u + (k < 0 ? -x + 0.07 : 0.04), y + 0.17, 0.08), P(u + (k < 0 ? -0.04 : x - 0.07), y + 0.17, 0.08), P(u + (k < 0 ? -0.04 : x - 0.07), y + hh - 0.15, 0.08), P(u + (k < 0 ? -x + 0.07 : 0.04), y + hh - 0.15, 0.08)], PAL.win);
    R.mt(o.m ?? MT.ROOF_R); h.fl(R, [P(a - 0.12, y + hh + 0.06, 0.2), P(b + 0.12, y + hh + 0.06, 0.2), P(b + 0.12, yb + 0.22, -d), P(a - 0.12, yb + 0.22, -d)], (h.rc ?? PAL.snow)); h.fl(R, [P(a - 0.12, y + hh - 0.04, 0.2), P(b + 0.12, y + hh - 0.04, 0.2), P(b + 0.12, y + hh + 0.06, 0.2), P(a - 0.12, y + hh + 0.06, 0.2)], (h.rc ?? PAL.snow)); R.mt(MT.PLAIN);
  }
}
// Achsen gleichmäßig verteilen: n Stück zwischen a und b
const beN = (n, a, b) => Array.from({ length: n }, (_, i) => n < 2 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
// Eckquader an beiden Kanten einer Wand (q nur eine Kante: −1 links, 1 rechts)
function beEck(h, s, y0, y1, c, o = {}) {
  const b = h.hb(s), n = Math.max(2, Math.round((y1 - y0) / (o.h ?? 1.0)));
  h.B.mt(MT.STONE);
  for (const q of o.q ? [o.q] : [-1, 1]) for (let i = 0; i < n; i++) { const w = i % 2 ? 0.75 : 1.2, a = q > 0 ? b - w : -b, e = y0 + (y1 - y0) * i / n; h.wf(h.B, s, [[a, e], [a + w, e], [a + w, e + (y1 - y0) / n - 0.03], [a, e + (y1 - y0) / n - 0.03]], 0.05, c, o.at); }
  h.B.mt(MT.PLAIN);
}
// Geschweifter Giebel vor dem Dach: ab y0 mit halber Breite b0, Stufen [[Höhe, halbe Breite]…] als Viertelbögen, oben Halbrund r
// o: u Mitte, at Wandebene, d Stärke, c Putz, k Gesims
function beSchweif(h, s, y0, b0, stufen, r, o = {}) {
  const B = h.B, u = o.u ?? 0, at = o.at, d = o.d ?? 0.7, c = o.c ?? BE.creme, k = o.k ?? BE.stein; let y = y0, b = b0;
  const teil = (P) => { // P rechte Kante von unten nach oben
    const V = P.map(([x, a]) => [u + x, a]).concat(P.slice().reverse().filter(([x]) => x > 0.01).map(([x, a]) => [u - x, a])), p = (x, a, off) => h.p(s, x, a, off, at);
    B.mt(MT.PLASTER); h.wf(B, s, V, 0.02, c, at); h.fl(B, V.slice().reverse().map(([x, a]) => p(x, a, -d)), c); B.mt(MT.PLAIN);
    for (let i = 0; i < P.length - 1; i++) for (const q of [-1, 1]) {
      const [x0, a0] = P[i], [x1, a1] = P[i + 1], l = Math.hypot(x1 - x0, a1 - a0) || 1, nx = (a1 - a0) / l * 0.4, ny = -(x1 - x0) / l * 0.4, A = (x, a, f) => p(u + q * x, a, f), w = (L) => h.fl(B, q > 0 ? L : L.reverse(), k);
      w([A(x0, a0, 0.12), A(x0, a0, -d - 0.1), A(x1, a1, -d - 0.1), A(x1, a1, 0.12)]); w([A(Math.max(0, x0 - nx), a0 - ny, 0.12), A(x0, a0, 0.12), A(x1, a1, 0.12), A(Math.max(0, x1 - nx), a1 - ny, 0.12)]);
    }
  };
  const bg = (b1, y1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI / 2 * i / n; return [b1 + (b - b1) * Math.cos(t), y + (y1 - y) * Math.sin(t)]; });
  for (const [y1, b1] of stufen) { teil(bg(b1, y1, 5)); h.ka(B, s, u, y1 - 0.05, b1 * 2 + 0.7, 0.32, -d - 0.12, 0.3, k, at); y = y1 + 0.25; b = b1; }
  if (r) { b = r; teil(bg(0, y + r, 5)); const p = h.p(s, u, y + r, -d / 2, at); B.sphere(0.22, p[0], p[1] + 0.2, p[2], o.kn ?? FH.kupfer); B.tube([[p[0], p[1], p[2]], [p[0], p[1] + 1.7, p[2]]], 0.05, 0x3a4a44, 4); B.box(s < 2 ? 0.7 : 0.07, 0.07, s < 2 ? 0.07 : 0.7, p[0], p[1] + 1.15, p[2], 0x3a4a44); }
}
// Flachdach mit Blechkante und Schneedecke
function beFlach(h, x0, x1, z0, z1, y, c = 0x7d8184) { h.bx(x1 - x0 + 0.5, 0.25, z1 - z0 + 0.5, (x0 + x1) / 2, y, (z0 + z1) / 2, c, MT.METAL); const p = h.w3((x0 + x1) / 2, y + 0.25, (z0 + z1) / 2); h.R.mt(MT.SNOW).box(h.quer ? z1 - z0 + 0.3 : x1 - x0 + 0.3, 0.1, h.quer ? x1 - x0 + 0.3 : z1 - z0 + 0.3, p[0], y + 0.25, p[2], PAL.snow); h.R.mt(MT.PLAIN); }
// Mauern über einem Vieleck [[x, z]…] (von oben gesehen gegen den Uhrzeigersinn: −z → −x → +z), Dach darüber zur Spitze oder Kante
function beMauer(h, P, y0, y1, c, m = MT.PLASTER, zu = true) { h.B.mt(m); for (let i = 0; i < P.length - (zu ? 0 : 1); i++) { const a = P[i], b = P[(i + 1) % P.length]; h.fl(h.B, [h.w3(a[0], y0, a[1]), h.w3(b[0], y0, b[1]), h.w3(b[0], y1, b[1]), h.w3(a[0], y1, a[1])], c); } h.B.mt(MT.PLAIN); }
function beMantel(h, P, y0, Q, y1, m, zu = true) { h.R.mt(m); for (let i = 0; i < P.length - (zu ? 0 : 1); i++) { const j = (i + 1) % P.length; h.fl(h.R, [h.w3(P[i][0], y0, P[i][1]), h.w3(P[j][0], y0, P[j][1]), h.w3(Q[j][0], y1, Q[j][1]), h.w3(Q[i][0], y1, Q[i][1])], h.rc ?? PAL.snow); } h.R.mt(MT.PLAIN); }
// Fenster auf einer schrägen Wand: eigene Wand mit Mitte und Richtung (Blick nach außen = +z des Teilbaus)
function beWand(h, a, b, e) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = h.teil(0, 0, L, 0.02, e, e), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; t.w3 = (x, y, z) => h.w3(mx + ux * x - uz * (z - 0.01), y, mz + uz * x + ux * (z - 0.01)); return t; }
// Figur in einer Wandnische oder auf einer Konsole (Standbild aus Stein)
function beFigur(h, s, u, y, hh, c, at) { const B = h.B; h.ka(B, s, u, y - 0.35, 0.7, 0.35, 0, 0.45, c, at); h.wf(B, s, [[u - 0.32, y], [u + 0.32, y], [u + 0.36, y + hh * 0.55], [u + 0.2, y + hh * 0.82], [u - 0.2, y + hh * 0.82], [u - 0.36, y + hh * 0.55]], 0.22, c, at); h.wf(B, s, h.bogen(u, y + hh * 0.8, 0.3, hh * 0.2, 1), 0.24, c, at); for (const q of [-1, 1]) h.ka(B, s, u + q * 0.2, y + 0.05, 0.12, hh * 0.7, 0.05, 0.3, c, at); }
const beDreh = (h, prof, n, x, y, z, c) => { const p = h.w3(x, y, z); fhHelm(h.B, prof, n, p[0], p[1], p[2], c); };

const BEURON = {
  // ---------- Erzabtei (Nullhöhe 627 m) ----------
  // Abteikirche St. Martin und Maria (1732–38). −x = Westfront mit Vorhalle (1872), +z = Turm und Kloster
  kirche_b() {
    const h = new FHaus(62.1, 18.3, 15.9, 26.3), B = h.B, R = h.R, c = 0xe6c8a6, w = BE.weiss, Z = h.z, e = 15.9, k = 21.7, f = 26.3; h.tief = 5; h.ox = 0;
    const N = [[25.7, -Z], [-27.3, -Z]], S = [[-27.3, Z], [25.8, Z]], O = [[25.8, Z], [31.0, 3.95], [31.1, -3.65], [25.7, -Z]], sp = [22.5, 0], in2 = ([x, z], q) => [sp[0] + (x - sp[0]) * q, z * q];
    beMauer(h, N, -5, e, c, MT.PLASTER, false); beMauer(h, S, -5, e, c, MT.PLASTER, false); beMauer(h, O, -5, e, c, MT.PLASTER, false);
    // Westgiebel mit geknickter Schräge
    const g = h.teil(0, 0, 54.6, 18.3, e, f); g.um = () => [[-Z, -5], [Z, -5], [Z, e], [5.6, k], [0, f], [-5.6, k], [-Z, e]]; B.mt(MT.PLASTER); g.wf(B, 3, g.um(), 0, 0xd8bb9b); B.mt(MT.PLAIN);
    // gebrochenes Dach
    const t = 0.5, dz = Z + t, y0 = e - t; h.R.mt(MT.ROOF_R);
    const kante = (a, b, Y0, Y1) => { h.fl(R, [[a[0][0], Y0, a[0][1]], [a[1][0], Y0, a[1][1]], [b[1][0], Y1, b[1][1]], [b[0][0], Y1, b[0][1]]], PAL.snow); };
    const Oa = O.map((p) => in2(p, 1.05)), Ob = O.map((p) => in2(p, 0.6)); Oa[0][1] = dz; Oa[3][1] = -dz; Ob[0] = [24.4, 5.6]; Ob[3] = [24.4, -5.6];
    kante([[-27.6, dz], Oa[0]], [[-27.6, 5.6], Ob[0]], y0, k + 0.2); kante([[-27.6, 5.6], Ob[0]], [[-27.6, 0], sp], k + 0.2, f + 0.2); kante([Oa[3], [-27.6, -dz]], [Ob[3], [-27.6, -5.6]], y0, k + 0.2); kante([Ob[3], [-27.6, -5.6]], [sp, [-27.6, 0]], k + 0.2, f + 0.2);
    for (let i = 0; i < 3; i++) { kante([Oa[i], Oa[i + 1]], [Ob[i], Ob[i + 1]], y0, k + 0.2); h.fl(R, [[Ob[i][0], k + 0.2, Ob[i][1]], [Ob[i + 1][0], k + 0.2, Ob[i + 1][1]], [sp[0], f + 0.2, 0]], PAL.snow); } R.mt(MT.PLAIN);
    // Traufgesims ringsum
    for (const q of [0, 1]) { const m = h.teil(-0.8, 0, 53, 18.3, e, f); m.ka(B, q, 0, e - 0.85, 53, 0.55, 0, 0.4, w); }
    for (const [a, b] of [[O[0], O[1]], [O[1], O[2]], [O[2], O[3]]]) { const m = beWand(h, a, b, e); m.ka(B, 0, 0, e - 0.85, m.x * 2 + 0.3, 0.55, 0, 0.4, w); for (const q of [-1, 1]) m.ka(B, 0, q * (m.x - 0.4), 0, 0.5, e - 0.8, 0, 0.1, w); beF(m, 0, [0], 3.6, 1.7, 4.6, { k: w, kb: 0.3, b: 1, n: 3, r: 5, f: 0x8a8f92 }); beF(m, 0, [0], 10.4, 1.5, 2.7, { k: w, kb: 0.3, b: 1, n: 3, r: 3, f: 0x8a8f92 }); m.ka(B, 0, 0, 0.9, m.x * 2, 0.25, 0, 0.15, 0xd8cdbb); }
    // Langseiten: Wandpfeiler, zwei Fensterreihen
    for (const q of [0, 1]) for (let i = 0; i < 7; i++) {
      const x = -23.4 + i * 7.55, u = q ? -x : x; if (q === 0 && x > -14 && x < 9) continue; if (q === 1 && x > -4 && x < 10) continue;
      beF(h, q, [u], 3.4, 1.9, 5.2, { k: w, kb: 0.3, b: 1, n: 3, r: 5, f: 0x8a8f92 }); beF(h, q, [u], 10.5, 1.6, 2.9, { k: w, kb: 0.3, b: 1, n: 3, r: 3, f: 0x8a8f92 }); for (const p of [-3.2, 3.2]) h.ka(B, q, u + p, 0, 0.55, 15.1, 0, 0.1, w);
    }
    // Westfront: weiße Lisenen, Bogenfenster, Fresko „St. Martin“, Marienfigur, Kreuz
    { const W = -27.3, a = 27.3, L = (u, y, ww, hh, c2 = w) => g.ka(B, 3, u, y, ww, hh, 0, 0.1, c2); for (const u of [-8.8, -5.7, -4.5, 4.5, 5.7, 8.8]) L(u, 9.6, 0.42, 5.6); L(0, 9.5, 18, 0.35); L(0, 15.0, 18.3, 0.25); L(0, 15.7, 18.6, 0.7); for (const q of [-1, 1]) L(q * 8.6, 15.85, 1.6, 0.6);
      L(0, 21.55, 11.2, 0.25); beF(g, 3, [0], 9.95, 2.0, 4.4, { k: w, kb: 0.32, b: 1, n: 3, r: 5, f: 0x565b5e });
      for (const q of [-1, 1]) { const st = (p, r, n0) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]), nx = -(r[1] - p[1]) / l * 0.75, ny = (r[0] - p[0]) / l * 0.75, V = [p, r, [r[0] + nx, r[1] + ny], [p[0] + nx, p[1] + ny]].map(([u, y]) => [q * u, y]); g.wf(B, 3, q > 0 ? V : V.reverse(), 0.12, w); }; st([Z, 16.3], [5.6, k], 0); st([5.6, k], [0, f], 0); }
      const hk = (r, y, off, c2) => g.wf(B, 3, Array.from({ length: 15 }, (_, i) => [Math.cos(i * Math.PI / 14) * r, y + Math.sin(i * Math.PI / 14) * r]), off, c2);
      hk(4.6, 16.45, 0.06, 0xc9a24a); hk(4.4, 16.5, 0.08, 0x5f7a62); hk(4.15, 16.95, 0.1, 0x6f8468); g.wf(B, 3, [[-4.4, 16.42], [4.4, 16.42], [4.4, 16.9], [-4.4, 16.9]], 0.12, 0xd8b968);
      // Pferd, Reiter mit rotem Mantel, Bettler, Bäume
      const F = (P, c2, o = 0.14) => g.wf(B, 3, P, o, c2), pf = 0xeae4d8; F([[-1.5, 18.2], [1.3, 18.2], [1.5, 19.1], [1.0, 19.35], [-1.2, 19.3]], pf); F([[-1.6, 19.0], [-1.1, 19.2], [-1.6, 20.3], [-2.2, 20.2]], pf); F([[-2.7, 19.7], [-1.8, 20.1], [-1.9, 20.5], [-2.6, 20.1]], pf);
      for (const [x, d] of [[-1.3, -0.4], [-0.9, 0.1], [0.9, -0.1], [1.25, 0.35]]) F([[x - 0.12 + d, 17.1], [x + 0.08 + d, 17.1], [x + 0.18, 18.4], [x - 0.18, 18.4]], pf); F([[1.4, 18.9], [1.9, 17.9], [2.1, 18.0], [1.7, 19.1]], pf);
      F([[-0.55, 18.9], [0.75, 18.6], [0.7, 19.6], [0.2, 20.4], [-0.35, 20.3]], 0xc1543c, 0.16); F([[-0.3, 20.3], [0.05, 20.3], [0.1, 20.75], [-0.3, 20.75]], 0xe0b890, 0.17); F([[-0.1, 17.1], [0.75, 17.1], [0.5, 18.2], [0.1, 18.3]], 0xd99a70, 0.17); F([[2.6, 17.1], [3.5, 17.1], [3.2, 19.0], [2.7, 19.2]], 0xb9864f); F([[-3.7, 17.1], [-2.7, 17.1], [-2.9, 18.3], [-3.3, 18.6]], 0xb9864f); F([[-3.0, 18.2], [-2.5, 18.8], [-2.8, 19.4], [-3.3, 19.0]], 0x47684a);
      g.text(3, -4.15, 16.5, 'SANCTE MARTINE ORA PRO NOBIS', 0.3, 0x4a3b22, a + 0.05);
      g.wf(B, 3, g.bogen(0, 21.95, 1.5, 2.5, 1), 0.1, w); g.wf(B, 3, g.bogen(0, 22.05, 1.1, 2.2, 1), 0.13, 0x8e3226); beFigur(g, 3, 0, 22.3, 1.6, 0x4e5a50, a + 0.05);
      B.box(0.12, 1.5, 0.12, W, f, 0, 0x26282b); B.box(0.12, 0.14, 0.9, W, f + 0.9, 0, 0x26282b); }
    // Vorhalle mit fünf Rundbögen auf Säulen
    { const v = h.teil(-29.2, 0.2, 3.8, 17.3, 7.3, 7.3), X = 1.9, fl = 1.0, st = 0xd9b48c, sc = 0xe3b76a, b = v.z; B.mt(MT.STONE).box(3.8, 6, 17.3, -29.2, -5, 0.2, 0xcfc4ac); B.mt(MT.PLAIN);
      for (const q of [-1, 1]) { B.mt(MT.STONE).box(1.3, 3.8, 1.35, -30.45, fl, 0.2 + q * (b - 0.68), st); B.mt(MT.PLASTER).box(3.8, 2.5, 0.8, -29.2, 4.8, 0.2 + q * (b - 0.4), sc); B.mt(MT.STONE).box(1.0, 3.8, 0.8, -27.8, fl, 0.2 + q * (b - 0.4), st); B.mt(MT.PLAIN); }
      const br = (b * 2 - 2.7) / 5; for (let i = 0; i < 5; i++) { const u = -b + 1.35 + br * (i + 0.5); mhLoch(v, 3, u - br / 2, u + br / 2, 4.8, 7.3, v.bogen(u, 4.8, br - 0.5, 1.45, 1), sc, MT.PLASTER); v.wf(B, 3, v.bogen(u, 4.8, br - 0.5, 1.5, 1).slice(2).concat(v.bogen(u, 4.8, br - 0.9, 1.3, 1).slice(2).reverse()).slice(0, 0), 0.02, st);
        if (i) { const z = u - br / 2; B.mt(MT.PLASTER).cyl(0.22, 0.27, 3.2, 10, -30.6, fl + 0.3, 0.2 + z, 0xd6cfbf); B.mt(MT.PLAIN).box(0.7, 0.32, 0.7, -30.6, 4.5, 0.2 + z, 0xcfc4ac); B.box(0.7, 0.3, 0.7, -30.6, fl, 0.2 + z, 0xcfc4ac); v.wf(B, 3, [[z - 0.32, 6.35], [z + 0.32, 6.35], [z + 0.32, 6.95], [z - 0.32, 6.95]], 0.03, 0x3f7f86); v.wf(B, 3, [[z - 0.06, 6.38], [z + 0.06, 6.38], [z + 0.06, 6.92], [z - 0.06, 6.92]], 0.05, w); v.wf(B, 3, [[z - 0.28, 6.6], [z + 0.28, 6.6], [z + 0.28, 6.72], [z - 0.28, 6.72]], 0.05, w); } }
      v.ka(B, 3, 0, 6.98, b * 2 - 1.6, 0.36, 0, 0.05, 0x2f3c3a); v.text(3, -7.4, 7.04, 'SANCTIFICAVIT DOMINVS TABERNACVLVM SVVM', 0.24, 0xe2c77e, X + 0.05);
      // Rückwand mit drei Türen und zwei Bildnischen, Decke
      B.mt(MT.PLASTER); g.wf(B, 3, [[-8.4, fl], [8.8, fl], [8.8, 7.2], [-8.4, 7.2]], 0.06, 0xcfa078); B.mt(MT.PLAIN); for (const [u, c2] of [[-6.2, 0x3b2a1e], [-3.0, 0xc98d3c], [0.2, 0x3b2a1e], [3.4, 0xc98d3c], [6.6, 0x3b2a1e]]) { B.mt(MT.BOARD); g.wf(B, 3, [[u - 0.95, fl], [u + 0.95, fl], [u + 0.95, fl + 3.1], [u - 0.95, fl + 3.1]], 0.1, c2); B.mt(MT.PLAIN); g.wf(B, 3, g.bogen(u, fl + 3.4, 1.9, 1.2, 1), 0.1, 0x35506a); }
      B.mt(MT.BOARD); h.fl(B, [[-31, 7.2, 8.8], [-27.3, 7.2, 8.8], [-27.3, 7.2, -8.4], [-31, 7.2, -8.4]].reverse(), 0x5a4634); B.mt(MT.PLAIN);
      R.mt(MT.ROOF); h.fl(R, [[-31.9, 7.35, -9.2], [-31.9, 7.35, 9.6], [-27.2, 9.6, 9.6], [-27.2, 9.6, -9.2]], PAL.snow); h.fl(R, [[-31.9, 7.2, -9.2], [-31.9, 7.2, 9.6], [-31.9, 7.35, 9.6], [-31.9, 7.35, -9.2]], PAL.snow); R.mt(MT.PLAIN); B.mt(MT.BOARD); h.fl(B, [[-31.9, 7.18, 9.6], [-31.9, 7.18, -9.2], [-27.2, 7.3, -9.2], [-27.2, 7.3, 9.6]], PAL.woodD); for (const z of [-9.2, 9.6]) h.fl(B, z < 0 ? [[-31.9, 7.2, z], [-27.2, 9.5, z], [-27.2, 7.2, z]].reverse() : [[-31.9, 7.2, z], [-27.2, 9.5, z], [-27.2, 7.2, z]], PAL.woodD, 0); B.mt(MT.PLAIN);
      for (let i = 0; i < 8; i++) B.mt(MT.STONE).box(0.36, 3, 18.4, -31.3 - i * 0.36, fl - 3.14 - i * 0.16, 0.2, i % 2 ? 0xbcb3a0 : 0xc8c0ae); B.mt(MT.STONE); for (const q of [-1, 1]) B.box(3.6, 4, 0.7, -32.6, -2.7, 0.2 + q * 9.5, 0xc2b99f); B.mt(MT.PLAIN); h.lights.push([-29.5, 5.4, 0.2, 9]); }
    // Turm: breiter Schaft bis über die Traufe, schlankes Obergeschoss, Zwiebelhaube
    { const x = -9.25, z = 12.1, q = mhWand(h.teil(x, z, 6.7, 5.9, 23, 23)); q.tief = 5; q.wand([[1.5, 0xd8c3a4], [23, c]]); for (let s = 0; s < 4; s++) { const b = q.hb(s); q.ka(B, s, 0, 22.4, b * 2 + 0.5, 0.6, 0, 0.35, w); for (const p of [-1, 1]) q.ka(B, s, p * (b - 0.35), 0.5, 0.6, 21.9, 0, 0.09, w); }
      beMantel(q, [[-3.6, 3.2], [3.6, 3.2], [3.6, -3.2], [-3.6, -3.2]], 23, [[-2.6, 2.5], [2.6, 2.5], [2.6, -2.5], [-2.6, -2.5]], 23.7, MT.ROOF_R);
      q.ka(B, 0, 0.4, 8.5, 2.3, 10.5, 0, 0.1, 0xf0e0c4); q.ka(B, 0, 0.4, 9.0, 1.7, 9.4, 0.1, 0.13, 0xc06a44); for (const y of [4, 10, 16]) beF(q, 3, [0], y, 0.5, 1.1, { k: w, n: 1, r: 1 }); beF(q, 0, [0.4], 3, 0.8, 2.2, { k: w, b: 1 });
      const o = mhWand(h.teil(x, z, 5.1, 4.9, 33, 33)); o.tief = -23.2; o.wand([[33, c]]);
      for (let s = 0; s < 4; s++) { const b = o.hb(s); for (const p of [-1, 1]) o.ka(B, s, p * (b - 0.3), 23.6, 0.5, 8.9, 0, 0.09, w); o.ka(B, s, 0, 26.3, b * 2, 0.2, 0, 0.08, w); beF(o, s, [0], 27.2, 1.15, 2.7, { k: w, kb: 0.25, b: 1, n: 1, r: 8, f: 0x2b2a28 }); beF(o, s, [0], 24.3, 0.6, 1.1, { k: w, n: 1, r: 1, b: 1 });
        const K = (r, off, c2) => o.wf(B, s, Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * r, 31.7 + Math.sin(i * Math.PI / 8) * r]), off, c2); K(1.25, 0.14, w); K(1.0, 0.17, 0xc9a24a); K(0.92, 0.2, 0x2f4a44); o.ba(s, [0, 31.7], [0.1, 32.4], 0.1, FH.gold, 0.24); o.ba(s, [0, 31.7], [0.42, 31.45], 0.1, FH.gold, 0.24); o.ka(B, s, 0, 32.75, b * 2 + 0.4, 0.3, 0, 0.3, w); }
      fhHelm(B, [[3.35, 0], [3.5, 0.5], [3.45, 1.3], [2.9, 2.4], [1.9, 3.3], [1.05, 4.2], [0.6, 5.3], [0.3, 6.9], [0.08, 8.6]], 8, x, 33.05, z, 0x33383c); B.sphere(0.32, x, 41.9, z, FH.gold); B.tube([[x, 41.8, z], [x, 44.2, z]], 0.05, 0x2b2b30, 4); B.box(1.0, 0.08, 0.08, x, 43.2, z, FH.gold); }
    // Zwischenbau am Kreuzgang und Sakristei mit Rundbogenfenstern (dunkles Blechdach)
    { const a = h.teil(1.2, 10.1, 14, 1.9, 6.5, 6.5); a.tief = 5; a.wand([[6.5, c]], [0]); beFlach(a, -7, 7, -0.95, 0.95, 6.5, 0x596066); beF(a, 0, [-4.6, -1.6, 1.4, 4.4], 2.9, 1.1, 2.2, { k: w, b: 1 });
      const s = mhWand(h.teil(25.4, 16.9, 9, 15.4, 7.6, 9.2)); s.tief = 5; s.wand([[1.2, 0xcfc4ac, MT.STONE], [7.6, 0xf1e2cc]]); mhWalm(s, -4.5, 4.5, -7.7, 7.7, 7.6, 9.4, -0.5, 0.5, 0, { m: MT.ROOF_G, o: 0.5 }); beF(s, 2, [-5.4, -2, 1.6, 5], 2.6, 1.3, 3.1, { k: w, b: 1, f: 0x8a8f92 }); beF(s, 0, [-2.4, 2.4], 2.6, 1.3, 3.1, { k: w, b: 1, f: 0x8a8f92 }); }
    return h.fertig();
  },
  // Gnadenkapelle (1898/99, Beuroner Stil): beiger Putz, gebrochenes Dach, vieleckiger Chor nach Norden (−z)
  gnaden_b() {
    const h = new FHaus(15.6, 18.9, 11.5, 18.6), B = h.B, c = 0xdccbA4, k = 0xc4ae82; h.rc = BE.wein; h.tief = 5;
    const P = [[7.8, -5.5], [-7.8, -5.5], [-7.8, 4.1], [7.8, 4.1]].reverse().map((p) => p), A = [[4.9, -5.5], [4.9, -6.6], [2.1, -9.45], [-2.2, -9.45], [-5.1, -6.7], [-5.1, -5.5]];
    beMauer(h, [[7.8, 4.1], [7.8, -5.5], [-7.8, -5.5], [-7.8, 4.1]], -5, 11.5, c); beMauer(h, A, -5, 11.5, c, MT.PLASTER, false); const n = h.teil(-1, 6.8, 12, 5.4, 11.5, 11.5); n.tief = 5; n.wand([[11.5, c]], [2, 3]);
    const big = (Q, d) => Q.map(([x, z]) => [x + Math.sign(x) * d, z + Math.sign(z + 0.7) * d]), Q = [[7.8, 4.1], [7.8, -5.5], [-7.8, -5.5], [-7.8, 4.1]], M = [[5, 3], [5, -3.4], [-5, -3.4], [-5, 3]];
    beMantel(h, big(Q, 0.5), 11.2, M, 15.8, MT.ROOF_R); beMantel(h, M, 15.8, [[1.5, -0.2], [1.5, -0.2], [-1.5, -0.2], [-1.5, -0.2]], 18.6, MT.ROOF_R);
    beMantel(h, A.map(([x, z]) => [x * 1.08, z - 0.4]), 11.2, A.map(([x, z]) => [x * 0.55, z * 0.55 - 1.2]), 14.8, MT.ROOF_R, false); beMantel(h, A.map(([x, z]) => [x * 0.55, z * 0.55 - 1.2]), 14.8, A.map(() => [0, -3.2]), 16.4, MT.ROOF_R, false);
    h.R.mt(MT.ROOF_R); for (const q of [-1, 1]) { const V = [[-1 + q * 6.4, 11.2, 9.5], [-1 + q * 6.4, 11.2, 3.6], [-1 + q * 3, 15.6, 2.4], [-1 + q * 3, 15.6, 9.5]], U = [[-1 + q * 3, 15.6, 9.5], [-1 + q * 3, 15.6, 2.4], [-1, 17.2, 0], [-1, 17.2, 9.5]]; h.fl(h.R, q > 0 ? V : V.reverse(), h.rc); h.fl(h.R, q > 0 ? U : U.reverse(), h.rc); } h.R.mt(MT.PLAIN);
    const fe = { k, kb: 0.25, b: 1, n: 3, r: 5, f: 0x8a8f92, si: 0 }, bl = (t, u, y, w2, hh) => { t.wf(B, 0, t.bogen(u, y, w2 + 0.5, hh + 0.4, 1), 0.05, k); t.wf(B, 0, t.bogen(u, y + 0.2, w2, hh, 1), 0.08, 0xcdb98e); };
    const W = beWand(h, [-7.8, -5.5], [-7.8, 4.1], 11.5), E = beWand(h, [7.8, 4.1], [7.8, -5.5], 11.5); for (const t of [W, E]) { beF(t, 0, [-2.6, 0, 2.6], 4.5, 1.4, 4.6, fe); t.ka(B, 0, 0, 2.6, 9.7, 0.3, 0, 0.15, k); t.ka(B, 0, 0, 10.8, 9.8, 0.55, 0, 0.35, k); t.ka(B, 0, 0, -3, 9.8, 3.6, 0, 0.12, 0xbfb08c); }
    for (let i = 1; i < 4; i++) { const t = beWand(h, A[i], A[i + 1], 11.5); bl(t, 0, 3.9, 1.6, 4.9); t.ka(B, 0, 0, 2.6, t.x * 2, 0.3, 0, 0.15, k); t.ka(B, 0, 0, 10.8, t.x * 2 + 0.2, 0.55, 0, 0.35, k); } for (const [a, b] of [[[7.8, -5.5], [4.9, -5.5]], [[-5.1, -5.5], [-7.8, -5.5]]]) { const t = beWand(h, a, b, 11.5); bl(t, 0, 3.9, 1.2, 4.9); t.ka(B, 0, 0, 10.8, t.x * 2, 0.55, 0, 0.35, k); }
    return h.fertig();
  },
  // Mittelbau (1694–1705): drei Geschosse zwischen Kirche (+x) und Südflügel. +z = Osten, −z = Kreuzgarten
  mittel_b() {
    const h = new FHaus(71.7, 13, 13.6, 22.1, -0.1), B = h.B, c = BE.putz; h.rc = BE.wein; h.tief = 1; h.wand([[2.3, 0xd9c8ae], [13.6, c]], [0, 1]); h.dach(MT.ROOF_R, { o: 0.6, g: 0, ein: 1 });
    for (const s of [0, 1]) { h.ka(B, s, 0, 13.0, 71.7, 0.5, 0, 0.3, 0xe8d6bc); const us = beN(17, -33.4, 33.4).filter((u) => s || u > 17 || u < -9.5 || u > 9); for (const y of [2.9, 6.9, 10.5]) beF(h, s, s ? us : us.filter((u) => !(u > -30 && u < -14) || y > 100), y, 1.15, y < 3 ? 2.1 : 1.9, { b: y < 3 ? 2 : 0 }); beG(h, s, beN(9, -31, 31), 1.0, 15.0, 1.0, { c: 0xe4d6bd }); }
    for (const x of [-26, -12, 6, 24]) h.kamin(x, 0.6, 1.0, 1.0, 0x9a4a38); h.fallrohr(1, -20); h.fallrohr(1, 14); h.lights.push([20, 4, -8, 6]);
    return h.fertig();
  },
  // Südflügel (Franz Beer, 1694–1705), im Westen (−x) der Schweifgiebel von 1925. +z = Mariengarten
  suedfl_b() {
    const h = new FHaus(73.4, 13, 14.2, 22, -0.05), B = h.B, c = BE.creme, q = BE.stein, X = h.x; h.rc = BE.wein; h.tief = 5; h.wand([[1.9, 0xdccba2], [99, c]]); h.dach(MT.ROOF_R, { o: 0.6, g: 0 });
    for (const s of [0, 1]) {
      const us = beN(17, -28.4, 34).map((u) => s ? -u : u), frei = s ? us.filter((u) => u > -12) : us; h.ka(B, s, 0, 13.6, 73.4, 0.5, 0, 0.3, 0xe2cf9e);
      for (const y of [3.1, 7.1, 10.8]) beF(h, s, frei, y, 1.2, y < 4 ? 2.1 : 1.9, { k: 0xd6c391, b: y < 4 ? 2 : 0 });
      beG(h, s, beN(25, -27.5, 33.5).filter((u) => !s || u > -13.5 || true).map((u) => s ? -u : u), 1.15, 15.35, 0.95, { md: 0.42 }); beG(h, s, beN(12, -26, 32).map((u) => s ? -u : u), 0.8, 18.1, 0.6);
    }
    h.to(0, 1.9, 1.5, 2.7, BE.braun, { y: 1.8, b: 1, k: q, gl: 1 });
    // Westfront: Eckquader, drei hohe Fenster mit Rundfenstern, Figuren, Portal, Schweifgiebel
    beEck(h, 3, -2.4, 14.2, q); for (const s of [0, 1]) beEck(h, s, -2.4, 13.6, q, { q: s ? 1 : -1 }); beEck(h, 3, -2.4, 14.2, q); h.ka(B, 3, 0, 14.1, 13.6, 0.4, 0, 0.35, q); h.ka(B, 3, 0, -2.6, 13.1, 0.9, 0, 0.12, q);
    beF(h, 3, [-3.1, 0, 3.1], 6.2, 1.25, 5.2, { k: q, n: 3, r: 7, f: 0xd9cfae, si: 0 }); beF(h, 3, [-3.1, 0, 3.1], 3.0, 1.2, 2.1, { k: q }); beF(h, 3, [-3.1, 3.1], -1.3, 1.2, 2.2, { k: q }); h.to(3, 0, 2.0, 2.9, 0x8a4326, { y: -2.2, b: 1, k: q, t: 1 }); h.ka(B, 3, 0, 1.05, 2.8, 0.25, 0, 0.3, q);
    const rund = (H, s, u, y, r, at) => { const K = (rr, o, c2, G = B) => H.wf(G, s, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * rr, y + Math.sin(i * Math.PI / 6) * rr]), o, c2, at); K(r + 0.22, 0.06, q); H.W.mt(MT.PLAIN); K(r, 0.11, PAL.win, H.W); };
    for (const u of [-3.1, 0, 3.1]) rund(h, 3, u, 12.6, 0.62); for (const u of [-1.55, 1.55]) beFigur(h, 3, u, 7.4, 2.9, q);
    beSchweif(h, 3, 14.5, 6.55, [[19.6, 4.0], [23.6, 1.95]], 1.75, { at: X + 0.05 }); beF(h, 3, [-2.8, 0, 2.8], 16.0, 0.9, 1.5, { k: q, at: X + 0.05 }); rund(h, 3, 0, 21.3, 0.5, X + 0.05);
    // Ostgiebel
    for (const y of [3.1, 7.1, 10.8]) beF(h, 2, [-4, 0, 4], y, 1.2, 1.9, { k: 0xd6c391 }); beF(h, 2, [-2, 2], 15.4, 1.0, 1.6, { k: 0xd6c391 }); beF(h, 2, [0], 18.8, 0.8, 1.2, { k: 0xd6c391 }); beEck(h, 2, 1.8, 14.2, q);
    // Uhrentürmchen auf dem First, Kamine
    B.mt(MT.METAL).box(1.2, 1.9, 1.2, -20, 21.4, 0, BE.blei); B.mt(MT.PLAIN); fhHelm(B, [[1.0, 0], [0.75, 0.4], [0.3, 1.2], [0.06, 2.8]], 4, -20, 23.3, 0, BE.blei); B.tube([[-20, 25.8, 0], [-20, 27, 0]], 0.04, 0x2b2b30, 4); h.kamin(-27, -1.2, 1.5, 1.2, 0xd9c48f); h.kamin(4, 0.8, 1.0, 1.0, 0x9a4a38); h.kamin(26, 0.8, 1.0, 1.0, 0x9a4a38);
    h.lights.push([1.9, 5, 7.6, 7]);
    return h.fertig();
  },
  // Klerikatsbau (A. J. Lorenz, 1925/26): langer Bau über der Arkadenterrasse. −z = Westen, +z = Mariengarten
  klerikat_b() {
    const h = new FHaus(46.8, 11, 8.25, 13.3, -0.65), B = h.B, c = BE.creme, q = BE.stein; h.rc = BE.wein; h.tief = 5; h.wand([[-1.9, 0xcfb98a, MT.STONE], [99, c]], [0, 1]); h.dach(MT.ROOF_R, { o: 0.55, g: 0 });
    const us = beN(16, -21.6, 21.6); h.ka(B, 1, 0, 7.75, 46.8, 0.4, 0, 0.25, 0xe2cf9e); h.ka(B, 0, 0, 7.75, 46.8, 0.4, 0, 0.25, 0xe2cf9e);
    beF(h, 1, us, 4.4, 1.25, 2.5, { k: 0xdac796, r: 4 }); beF(h, 1, us.filter((u, i) => ![4, 12].includes(i)), -1.4, 1.2, 2.6, { k: 0xdac796, r: 4 }); for (const i of [4, 12]) h.to(1, us[i], 1.7, 2.9, 0x8a4326, { y: -2.2, b: 1, k: q, gl: 1 });
    beF(h, 0, us.filter((u, i) => i !== 8), 3.6, 1.2, 2.3, { k: 0xdac796 }); h.to(0, us[8], 1.7, 3.0, 0x8a4326, { y: 1.8, b: 1, k: q, gl: 1 });
    for (const s of [0, 1]) { beG(h, s, us.filter((u) => s === 0 || Math.abs(Math.abs(u) - 10.1) > 1.6), 1.2, 9.05, 1.0, { md: 0.35 }); beG(h, s, beN(15, -20.2, 20.2).filter((u) => s === 0 || Math.abs(Math.abs(u) - 10.1) > 1.6), 0.8, 11.0, 0.55); }
    // zwei Zwerchhäuschen mit Rundgiebel
    for (const u of [-10.1, 10.1]) { const at = h.z - 0.2; B.mt(MT.PLASTER); h.bx(2.2, 4.0, 3.4, -u, 8.0, -at + 1.7, c, MT.PLASTER); h.wf(B, 1, h.bogen(u, 11.95, 2.2, 1.15, 1), 0.02, c, at); B.mt(MT.PLAIN); beF(h, 1, [u], 8.9, 1.1, 2.2, { k: 0xdac796, r: 4, at }); h.ka(B, 1, u, 11.85, 2.6, 0.2, 0, 0.2, q, at);
      const n = 6, A = Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * i / n; return [u + Math.cos(t) * 1.25, 11.95 + Math.sin(t) * 1.25]; }); h.R.mt(MT.ROOF_R); for (let i = 0; i < n; i++) h.fl(h.R, [h.p(1, A[i][0], A[i][1], 0.2, at), h.p(1, A[i][0], A[i][1], -3.6, at), h.p(1, A[i + 1][0], A[i + 1][1], -3.6, at), h.p(1, A[i + 1][0], A[i + 1][1], 0.2, at)], h.rc); h.R.mt(MT.PLAIN); }
    h.fallrohr(1, 0.8); h.lights.push([-6, 4.6, 6.5, 6]);
    return h.fertig();
  },
  // Bibliothek (1925/26): Schweifgiebel nach Westen und Osten, raumhohe Fensterbänder, Figuren, Treppentürmchen
  biblio_b() {
    const h = new FHaus(25.1, 12.9, [14, 15.2], 21.9, 0.4), B = h.B, c = BE.creme, q = BE.stein, X = h.x, sp = { k: q, kb: 0.12, n: 3, r: 14, f: 0xd9cfae, si: 0 }; h.rc = BE.wein; h.tief = 5; h.wand([[-0.6, 0xe2cf9e], [99, c]]); h.dach(MT.ROOF_R, { o: 0.45, g: 0 });
    const rund = (s, u, y, r, at) => { const K = (rr, o, c2, G = B) => h.wf(G, s, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * rr, y + Math.sin(i * Math.PI / 6) * rr]), o, c2, at); K(r + 0.2, 0.06, q); h.W.mt(MT.PLAIN); K(r, 0.11, PAL.win, h.W); };
    for (const s of [0, 1]) { const us = beN(8, -9.8, 9.8), y = s ? 12.3 : 13.2; beF(h, s, us, -0.3, 1.15, 11.9, sp); for (const u of us) { rund(s, u, y, 0.6); if (!s) h.ka(B, 0, u, -1.9, 1.0, 1.0, 0, 0.06, 0xd6c391); } for (let i = 0; i < 7; i += s ? 2 : 1) beFigur(h, s, (us[i] + us[i + 1]) / 2, 6.6, 2.5, q); h.ka(B, s, 0, (s ? 14 : 15.2) - 0.65, 25.1, 0.5, 0, 0.3, 0xe2cf9e); beEck(h, s, -2.4, (s ? 13.4 : 14.6), q); beG(h, s, beN(9, -10, 10), 1.0, 16.2, 0.8, { md: 0.45 }); beG(h, s, beN(6, -8, 8), 0.75, 18.4, 0.5); }
    for (const s of [2, 3]) { beEck(h, s, -2.4, 15, q); h.ka(B, s, 0, 15.0, 13.4, 0.4, 0, 0.35, q); beF(h, s, [-3.1, 0, 3.1], -0.2, 1.3, 11.9, sp); for (const u of [-3.1, 0, 3.1]) { rund(s, u, 13.3, 0.62); h.ka(B, s, u, -1.9, 1.1, 1.0, 0, 0.06, 0xd6c391); } for (const u of [-1.55, 1.55]) beFigur(h, s, u, 7.0, 2.8, q);
      beSchweif(h, s, 15.4, 6.5, [[20.2, 4.0], [24.1, 1.95]], 1.75, { at: X + 0.05 }); beF(h, s, [-2.8, 0, 2.8], 16.8, 0.9, 1.5, { k: q, at: X + 0.05 }); rund(s, 0, 22.0, 0.5, X + 0.05); }
    // Treppentürmchen mit Kupferhaube an der Nordseite zum Klerikatsbau
    B.mt(MT.PLASTER).cyl(1.5, 1.5, 19.5, 12, 0.6, -2, -7.2, c); B.mt(MT.PLAIN).cyl(1.7, 1.7, 0.35, 12, 0.6, 15.2, -7.2, q); B.cyl(1.7, 1.7, 0.35, 12, 0.6, 17.3, -7.2, q); fhHelm(B, [[1.85, 0], [1.75, 0.6], [1.2, 1.3], [0.55, 1.9], [0.35, 2.6], [0.07, 3.6]], 12, 0.6, 17.6, -7.2, 0x5f9a86); for (const a of [0.5, 1.6, 2.7]) h.W.box(0.5, 1.2, 0.1, 0.6 - Math.cos(a) * 1.48, 15.7, -7.2 - Math.sin(a) * 1.48, PAL.win, a - Math.PI / 2);
    // gedeckter Gang nach Osten (Arkaden zum Mariengarten)
    { const g = h.teil(16.2, -1.6, 7.4, 6.6, 6.2, 8.3); g.tief = 1; g.wand([[99, c]], [0, 2]); for (let i = 0; i < 3; i++) { const u = -2.4 + i * 2.4; mhLoch(g, 1, u - 1.2, u + 1.2, 1.5, 6.2, g.bogen(u, 2.3, 1.7, 3.0, 1), c, MT.PLASTER); g.ka(B, 1, u, 1.5, 2.4, 0.85, -0.3, 0.02, q); } g.dach(MT.ROOF_R, { o: 0.5, g: 0.2 }); beF(g, 0, [-1.8, 1.2], 2.6, 1.2, 1.9, { k: q }); }
    return h.fertig();
  },
  // Refektorium (1888): drei Geschosse zwischen Mittelbau und Gästeflügel. +z = Innenhof
  refekt_b() {
    const h = new FHaus(42.3, 11, 15.5, 20, 0.6), B = h.B, c = 0xf3dfc6, w = BE.grau; h.rc = BE.wein; h.tief = 1; h.wand([[2.9, 0xd9c6aa], [15.5, c]], [0, 1]); h.dach(MT.ROOF_R, { o: 0.6, g: 0 });
    const us = beN(10, -18.6, 18.6); for (const s of [0, 1]) { h.ka(B, s, 0, 14.9, 42.3, 0.5, 0, 0.3, 0xe8d6bc); beF(h, s, us, 11.9, 1.2, 1.9, { k: w }); beF(h, s, us, 8.3, 1.2, 1.9, { k: w }); if (!s) beF(h, s, us, 3.2, 1.7, 3.6, { k: w, b: 1, n: 3, r: 4, f: 0x8a8f92 }); beG(h, s, beN(8, -17, 17), 1.2, 16.4, 0.8, { md: 0.3 }); }
    // niedriger Küchengang an der Nordseite, Vorbau mit Satteldach
    const k = h.teil(1.5, -6.7, 39, 2.6, 6.1, 6.1); k.tief = 1; k.wand([[6.1, c]], [1, 2, 3]); beFlach(k, -19.5, 19.5, -1.3, 1.3, 6.1, 0x596066); beF(k, 1, beN(9, -17, 9), 3.0, 1.2, 1.7, { k: w }); const v = h.teil(-13.6, -10, 8, 4.3, 7.6, 9.8, 0, true); v.tief = 1; v.x = 2.15; v.z = 4; v.wand([[99, c]]); v.dach(MT.ROOF_R, { o: 0.4, g: 0.3 }); beF(v, 2, [-1.8, 1.8], 3.2, 1.2, 1.9, { k: w });
    for (const x of [-9, 12]) h.kamin(x, 0.8, 1.0, 1.1, 0xe2d2ba);
    return h.fertig();
  },
  // Gästeflügel (bis 1906): L-förmig um den Innenhof, Walmdach mit Dachreiter, an der Straße ein Schweifgiebel. +x = Abteistraße
  gaeste_b() {
    const h = new FHaus(28.5, 41.8, 13.6, 21.5), B = h.B, R = h.R, c = BE.apricot, w = BE.weiss, fe = { k: w, kb: 0.18 }; h.tief = 5; h.rc = BE.alt;
    // Südbau
    const s = mhWand(h.teil(-0.2, 15.25, 28, 10.3, 13.6, 13.6)); s.tief = 5; s.wand([[2.9, 0xd3b08a], [13.6, c]]); mhWalm(s, -14, 14, -5.15, 5.15, 13.6, 21.5, -8.4, 8, 0, { o: 0.6 });
    for (let q = 0; q < 4; q++) { const b = s.hb(q); s.ka(B, q, 0, 13.0, b * 2 + 0.3, 0.5, 0, 0.35, w); }
    beF(s, 0, beN(10, -12.4, 12.4), 10.6, 1.15, 1.9, fe); beF(s, 0, beN(10, -12.4, 12.4), 7.4, 1.15, 1.9, fe); beF(s, 0, [-12.4, -9.6, -6.9, -4.1, -1.4], 3.4, 1.15, 1.9, fe); beF(s, 0, [2.6, 6.2, 9.8], 2.9, 1.7, 3.6, { k: w, n: 4, r: 6, f: 0x4a4e50 });
    beF(s, 2, [-3.2, 0, 3.2], 10.6, 1.15, 1.9, fe); beF(s, 2, [-3.2, 0, 3.2], 7.4, 1.15, 1.9, fe); beF(s, 2, [-3.2, 0, 3.2], 3.4, 1.15, 1.9, fe); beF(s, 3, [-3, 0, 3], 10.6, 1.15, 1.9, fe); beF(s, 3, [-3, 0, 3], 7.4, 1.15, 1.9, fe);
    beFigur(s, 0, 13.4, 7.6, 2.3, 0xd9cdb8);
    // Gaubenbänder mit weißen Fenstern
    const band = (q, u, n, wd) => { const t = h.teil(-0.2, 15.25, 28, 10.3, 13.6, 21.5); t.e = [13.6, 13.6]; if (q > 1) { const g = h.teil(6.9, 5.1, 30.6, 12.3, 13.7, 21.5, 0, true); beG(g, q === 2 ? 0 : 1, beN(n, u - wd / 2, u + wd / 2), wd / n + 0.02, 16.0, 1.1, { c: w, md: 0.42, m: MT.ROOF_R }); } else beG(t, q, beN(n, u - wd / 2, u + wd / 2), wd / n + 0.3, 16.0, 1.1, { c: w, md: 0.42 }); }; band(0, -5.2, 5, 6); band(0, 5.2, 5, 6);
    // Ostbau an der Straße, First entlang z
    const o = h.teil(6.9, 0.2, 20.4, 12.3, 13.7, 21.5, 0, true); o.tief = 5; o.wand([[2.9, 0xd3b08a], [99, c]], [0, 1]); o.dach(MT.ROOF_R, { o: 0.6, g: 0 });
    for (const q of [0, 1]) { const us = beN(7, -8.4, 8.4); o.ka(B, q, 0, 13.0, 20.4, 0.5, 0, 0.35, w); for (const y of [3.4, 7.4, 10.6]) beF(o, q, us, y, 1.15, 1.9, fe); beG(o, q, beN(4, -4.5, 4.5), 1.6, 15.9, 1.1, { c: w, md: 0.42 }); }
    // Nordkopf mit Schweifgiebel zur Straße
    const n = h.teil(7.3, -15.35, 12.6, 11, 15.7, 21.7, -0.2); n.tief = 5; n.wand([[2.9, 0xd3b08a], [99, c]]); n.dach(MT.ROOF_R, { o: 0.4, g: 0 }); n.ka(B, 2, 0, 15.4, 11.4, 0.4, 0, 0.35, w); beSchweif(n, 2, 15.8, 5.5, [[19.6, 3.4], [22.4, 1.6]], 1.4, { at: n.x + 0.05, c, k: w });
    for (const y of [3.4, 7.4, 11.0]) { beF(n, 2, [-3.6, -1.2, 1.2, 3.6], y, 1.15, 1.9, fe); beF(n, 1, [-4, 0, 4], y, 1.15, 1.9, fe); } beF(n, 2, [-1.5, 1.5], 16.6, 1.0, 1.7, { ...fe, at: n.x + 0.05 }); beF(n, 2, [0], 20.1, 0.7, 1.1, { ...fe, at: n.x + 0.05 }); beEck(n, 2, -1, 15.4, 0xe2c8a4);
    // Treppenhaus im Hof mit Zeltdach, Dachreiter mit Zwiebelhaube
    const t = mhWand(h.teil(-7.8, 8.2, 11, 3.8, 17.1, 17.1)); t.tief = 1; t.wand([[17.1, c]], [1, 2, 3]); mhWalm(t, -5.5, 5.5, -1.9, 1.9, 17.1, 20.2, -2.8, 2.8, 0, { o: 0.4 }); for (const y of [4, 8, 12]) beF(t, 1, [-3, 0, 3], y, 1.2, 2.1, fe);
    { const x = 7.4, z = 15.25; B.mt(MT.PLASTER).box(1.7, 2.4, 1.7, x, 20.6, z, w); B.mt(MT.PLAIN).box(2.1, 0.18, 2.1, x, 23, z, w); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; h.W.box(0.6, 1.1, 0.06, x + Math.sin(a) * 0.87, 21.6, z + Math.cos(a) * 0.87, PAL.win, a); } fhHelm(B, [[1.1, 0], [1.25, 0.5], [1.05, 1.0], [0.5, 1.6], [0.22, 2.2], [0.05, 3.3]], 8, x, 23.15, z, 0x3e4a50); B.sphere(0.14, x, 26.5, z, FH.gold); }
    for (const [x, z] of [[-3, 15.6], [6.9, -4]]) { B.mt(MT.PLASTER).box(1.1, 2.2, 1.1, x, 20.6, z, 0xe8d6bc); B.mt(MT.PLAIN).box(1.3, 0.15, 1.3, x, 22.8, z, 0x5b5148); }
    // Vorgartenmauer an der Straße mit Tor
    B.mt(MT.STONE); h.bx(1, 2.4, 0.9, 15.4, 0.9, 19.6, 0xb7a684, MT.STONE); h.bx(1, 2.4, 0.9, 15.4, 0.9, 16.2, 0xb7a684, MT.STONE); h.bx(0.5, 1.5, 34, 16.2, 0.4, -1, 0xb7a684, MT.STONE); B.mt(MT.PLAIN); h.lights.push([15, 4, 18, 7], [-4, 4.8, 21.2, 7]);
    return h.fertig();
  },
  // Pforte (Beuroner Stil): eingeschossiger Verbindungsbau mit Glasdach. +z = Vorplatz
  pforte_b() {
    const h = mhWand(new FHaus(18.6, 9.8, 6.6, 6.6)), B = h.B, c = BE.apricot, w = BE.weiss; h.tief = 1; h.wand([[2.9, 0xd3b08a], [6.6, c]]); beFlach(h, -9.3, 9.3, -4.9, 4.9, 6.6); h.ka(B, 0, 0, 6.2, 18.8, 0.4, 0, 0.3, 0x6a5a4c);
    beF(h, 0, [-7.2, 2.0, 4.6, 7.2], 3.4, 1.3, 2.1, { k: w, kb: 0.2 }); beF(h, 1, beN(6, -7.4, 7.4), 3.4, 1.5, 2.2, { k: w });
    h.ka(B, 0, -3.4, 2.2, 3.2, 3.5, 0, 0.3, 0xcfcac0); h.wf(B, 0, [[-5.2, 5.7], [-1.6, 5.7], [-3.4, 7.2]], 0.34, 0xcfcac0); h.wf(B, 0, h.bogen(-3.4, 2.2, 2.1, 3.1, 0), 0.33, 0x2f2620); h.text(0, -4.1, 6.0, 'PAX', 0.55, 0x7a6a4a, h.z + 0.27);
    B.mt(MT.METAL); h.fl(B, [[-9.3, 6.9, -4.9], [-9.3, 8.0, -9.4], [9.3, 8.0, -9.4], [9.3, 6.9, -4.9]].reverse(), 0x9fb6c0); h.fl(B, [[-9.3, 6.9, -4.9], [-9.3, 8.0, -9.4], [9.3, 8.0, -9.4], [9.3, 6.9, -4.9]], 0x9fb6c0); B.mt(MT.PLAIN); for (let i = 0; i <= 8; i++) { const x = -9.2 + i * 2.3; B.tube([[x, 6.95, -4.9], [x, 8.05, -9.4]], 0.06, 0xe6e6e2, 4); }
    h.lights.push([-3.4, 5.2, 6, 8]);
    return h.fertig();
  },
  // Kunstflügel an der Abteistraße: hohe Bruchsteinmauer, darüber Werkstätten; Eckbau mit Zeltdach. −z = Straße
  kunst_b() {
    const h = new FHaus(27.2, 9, [8.8, 7.9], 10.5, 0.1), B = h.B, c = 0xf0dcc0, w = BE.weiss, st = 0xb9aa8a; h.tief = 5;
    const a = h.teil(3.5, -0.9, 20.2, 9, [8.8, 7.9], 10.5, 0.1); a.tief = 5; a.wand([[5.0, st, MT.STONE], [99, c]], [1, 2]); a.wand([[1.0, st, MT.STONE], [99, c]], [0]); a.dach(MT.ROOF_R, { o: 0.45, g: 0.2, ein: -1 }); beF(a, 1, beN(8, -8.6, 8.6), 5.9, 1.05, 1.6, { k: w }); beF(a, 0, beN(6, -8, 8), 5.4, 1.1, 1.5, { k: w }); beF(a, 0, beN(6, -8, 8), 2.0, 1.1, 1.5, { k: w }); a.ka(B, 1, 0, 4.95, 20.2, 0.25, 0, 0.2, 0xcabf9f);
    const k = mhWand(h.teil(-10.1, -1, 7, 9.2, 9, 9)); k.tief = 5; k.wand([[5.0, st, MT.STONE], [9, c]], [1, 3, 0, 2]); mhWalm(k, -3.5, 3.5, -4.6, 4.6, 9, 12.5, -0.05, 0.05, 0, { o: 0.5 }); beF(k, 1, [-1.8, 1.8], 6.2, 1.1, 1.7, { k: w }); beF(k, 3, [-2.6, 0, 2.6], 6.2, 1.1, 1.7, { k: w });
    return h.fertig();
  },
  kunst2_b() {
    const h = new FHaus(14, 8.9, [7.1, 8.4], 9.9, 1.4), B = h.B, c = 0xf0dcc0, st = 0xb9aa8a; h.tief = 5; h.wand([[4.9, st, MT.STONE], [99, c]], [0, 2, 3]); h.wand([[1.4, st, MT.STONE], [99, c]], [1]); h.dach(MT.ROOF_R, { o: 0.45, g: 0.15 }); beF(h, 0, beN(6, -5.6, 5.6), 5.8, 1.0, 1.5, { k: BE.weiss }); beF(h, 1, beN(5, -5.2, 5.2), 3.4, 1.1, 1.6, { k: BE.weiss }); h.ka(B, 0, 0, 4.85, 14, 0.25, 0, 0.2, 0xcabf9f);
    h.to(0, -4.6, 2.6, 3.0, 0x3a2f28, { y: 0.8, b: 1, k: 0xcabf9f, t: 1 }); h.lights.push([-4.6, 4.3, 5.2, 6]);
    return h.fertig();
  },
  // Gruftkapelle auf dem Kirchplatz: runder Tuffbau mit Blechkegel und Bronzetür (Tür zum Platz)
  gruft_b() {
    const h = new FHaus(3.7, 3.7, 3.2, 5.2), B = h.B, t = 0xdcc79c; B.mt(MT.STONE).cyl(1.8, 1.85, 5, 20, 0, -2, 0, t); B.mt(MT.PLAIN).cyl(1.92, 1.92, 0.2, 20, 0, 1.55, 0, 0xc9b385); B.cyl(1.95, 1.95, 0.25, 20, 0, 2.75, 0, 0xc9b385); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; B.mt(MT.BOARD).box(0.12, 0.14, 0.7, Math.sin(a) * 1.95, 2.98, Math.cos(a) * 1.95, 0x5a4634, a); } B.mt(MT.PLAIN); for (let i = 0; i < 7; i++) B.cyl(2.45 * (1 - (i + 1) / 7.6), 2.5 * (1 - i / 7.6), 0.27, 20, 0, 3.12 + i * 0.25, 0, i % 2 ? 0xc3c9ca : 0xb4bcbe); B.mt(MT.PLAIN).sphere(0.12, 0, 4.9, 0, 0x8a8c8a); h.R.mt(MT.SNOW).cone(2.3, 1.68, 20, 0, 3.24, 0, PAL.snow); h.R.mt(MT.PLAIN);
    const d = beWand(h, [-0.85, 1.78], [0.85, 1.78], 3); B.mt(MT.STONE); d.ka(B, 0, 0, -0.3, 1.7, 3.05, -0.5, 0.12, 0xe2d2ac); B.mt(MT.PLAIN); d.to(0, 0, 1.0, 2.2, 0x7a3f1f, { b: 1, k: 0xd8c08a, t: 1, at: 0.14, m: MT.PLASTER }); for (const u of [-0.24, 0.24]) d.wf(B, 0, [[u - 0.15, 0.55], [u + 0.15, 0.55], [u + 0.15, 1.6], [u - 0.15, 1.6]], 0.13, 0x3a3f3a, 0.14); d.ka(B, 0, 0, -0.5, 1.9, 0.5, 0, 0.6, 0xcabf9f);
    for (const q of [-1, 1]) for (const e of [0.7, 0.98, 1.26]) { const w = q * e, S = Math.sin(w), C = Math.cos(w), P = [S * 1.83, C * 1.83], t = beWand(h, [P[0] - C * 0.21, P[1] + S * 0.21], [P[0] + C * 0.21, P[1] - S * 0.21], 3); t.wf(B, 0, t.bogen(0, 1.72, 0.44, 0.98, 1), 0.02, 0xeadfc4); t.wf(B, 0, t.bogen(0, 1.8, 0.27, 0.8, 1), 0.05, 0x2a2622); }
    for (const x of [-3.0, 3.0]) { B.box(1.5, 0.08, 0.4, x, 0.42, 1.4, 0xb3282a); B.box(1.5, 0.3, 0.06, x, 0.62, 1.2, 0xb3282a); for (const q of [-0.6, 0.6]) B.box(0.06, 0.95, 0.4, x + q, -0.4, 1.35, 0x2b2b2d); }
    return h.fertig();
  },
  // Klosterladen: flacher Pultbau mit Solardach, Holz und Glas zum Kirchplatz (−z)
  laden_b() {
    const h = mhWand(new FHaus(28.3, 10, 3.1, 3.1)), B = h.B, c = 0xefe9dc; h.tief = 4; h.wand([[3.1, c]]); h.ka(B, 1, 0, 2.6, 28.3, 0.55, 0, 0.1, 0x8a6a48);
    B.mt(MT.BOARD); for (const [z0, z1, y0, y1] of [[-5.9, 5.6, 3.95, 3.1]]) { h.fl(B, [[-14.6, y0, z0], [-14.6, y1, z1], [14.6, y1, z1], [14.6, y0, z0]], 0x2c3c55); h.fl(B, [[14.6, y0 - 0.25, z0], [14.6, y1 - 0.25, z1], [-14.6, y1 - 0.25, z1], [-14.6, y0 - 0.25, z0]], PAL.woodD); h.fl(B, [[14.6, y0 - 0.25, z0], [-14.6, y0 - 0.25, z0], [-14.6, y0, z0], [14.6, y0, z0]], 0x7d8184); h.fl(B, [[-14.6, y1 - 0.25, z1], [14.6, y1 - 0.25, z1], [14.6, y1, z1], [-14.6, y1, z1]], 0x7d8184); } B.mt(MT.PLAIN);
    for (let i = 1; i < 12; i++) h.fl(B, [[-14.6 + i * 2.43, 3.98, -5.9], [-14.6 + i * 2.43, 3.13, 5.6], [-14.5 + i * 2.43, 3.13, 5.6], [-14.5 + i * 2.43, 3.98, -5.9]], 0x9aa6b4); h.R.mt(MT.SNOW); h.fl(h.R, [[-14.5, 4.02, -5.8], [-14.5, 3.17, 5.5], [14.5, 3.17, 5.5], [14.5, 4.02, -5.8]], PAL.snow); h.R.mt(MT.PLAIN);
    beF(h, 1, [-10, -6.5, 3, 6.5, 10], 0.5, 2.6, 2.0, { k: 0x8a6a48, n: 3, r: 1, f: 0x6b5236 }); h.to(1, -1.8, 2.4, 2.4, 0x9fb6c0, { k: 0x8a6a48, m: MT.PLAIN, t: 1, y: -0.1 }); beF(h, 0, beN(6, -11, 11), 0.8, 1.8, 1.6, { k: null }); h.lights.push([-1.8, 2.6, -6, 8]);
    return h.fertig();
  },
  // Ostgang am Mariengarten: lange Galerie mit Rundbögen nach Westen (−z), graues Dach
  ostgang_b() {
    const h = new FHaus(66, 8.4, 9.4, 11.4), B = h.B, c = BE.creme, q = BE.stein; h.tief = 1; h.wand([[99, c]]); h.dach(MT.ROOF_G, { o: 0.5, g: 0.35 });
    const us = beN(15, -21, 30); for (const u of us) { h.wf(B, 1, h.bogen(u, 1.6, 2.5, 3.5, 1), 0.05, q); h.wf(B, 1, h.bogen(u, 1.6, 2.1, 3.25, 1), 0.08, 0x4a4238); h.ka(B, 1, u, 1.5, 2.1, 0.95, 0.05, 0.16, 0xdac796); } h.ka(B, 1, 0, 5.4, 66, 0.2, 0, 0.15, q); beF(h, 1, beN(20, -31, 31), 6.5, 1.0, 1.6, { k: 0xdac796 });
    beF(h, 0, beN(18, -25, 30.5), 5.6, 1.3, 1.7, { k: BE.grau }); h.to(0, -29.5, 2.8, 2.9, 0x6b5a48, { y: 4.3, k: q, t: 1 }); beF(h, 3, [-2.2, 0, 2.2], 6.0, 1.0, 1.6, { k: BE.grau }); h.to(3, 0, 1.2, 2.2, 0x6b5a48, { y: 3.8 });
    return h.fertig();
  },
  // Schreinerei südlich des Mariengartens: Walm nach Westen, Solarplatten auf der Südseite (+z)
  schreiner_b() {
    const h = new FHaus(28.1, 10.5, 10, 14.2), B = h.B, c = BE.weiss, X = 14.05, Z = 5.25; h.rc = BE.wein; h.tief = 1; h.wand([[99, c]], [0, 1, 2]); const w = mhWand(h.teil(0, 0, 28.1, 10.5, 10, 10)); w.tief = 1; w.wand([[10, c]], [3]);
    const R = h.R; R.mt(MT.ROOF_R); const o = 0.6, y = 9.65, a = -X - o, b = X + 0.4; for (const q of [-1, 1]) { const V = [[a, y, q * (Z + o)], [b, y, q * (Z + o)], [b, 14.4, 0], [-8.7, 14.4, 0]]; h.fl(R, q > 0 ? V : V.reverse(), h.rc); } h.fl(R, [[a, y, -Z - o], [a, y, Z + o], [-8.7, 14.4, 0]], h.rc); R.mt(MT.PLAIN);
    B.mt(MT.BOARD); h.fl(B, [[a, y - 0.05, -Z - o], [b, y - 0.05, -Z - o], [b, y - 0.05, Z + o], [a, y - 0.05, Z + o]], PAL.woodD); B.mt(MT.LACK); for (let i = 0; i < 5; i++) { const x = -1.5 + i * 2.9, m = 4.75 / (Z + o), P = (u, z) => [u, 14.4 - m * z + 0.12, z]; h.fl(B, [P(x, 4.4), P(x + 2.4, 4.4), P(x + 2.4, 1.6), P(x, 1.6)], 0x1d2a44); } B.mt(MT.PLAIN);
    beF(h, 0, beN(8, -11.6, 11.6), 7.2, 1.1, 1.6); beF(h, 0, [-11.6, -8.3, -1.7, 1.7, 5, 11.6], 4.9, 1.1, 1.4); h.to(0, -5, 1.3, 2.3, 0x7a5a3c, { y: 4.4 }); h.to(0, 8.3, 2.4, 2.5, 0x7a5a3c, { y: 4.4, t: 1 }); beF(h, 1, beN(8, -11.6, 11.6), 6.8, 1.1, 1.7); beF(h, 1, beN(8, -11.6, 11.6), 3.1, 1.1, 1.7); for (const s of [2, 3]) { beF(h, s, [-3, 0, 3], 7.2, 1.1, 1.6); beF(h, s, [-3, 3], 4.9, 1.1, 1.4); } beF(h, 2, [0], 11.2, 1.0, 1.3);
    return h.fertig();
  },
  // Schneiderei (frühes 18. Jh.): gelber Putz, weiße Eckquader, großes rotes Satteldach. −x = Norden, +x = Südgiebel
  schneider_b() {
    const h = new FHaus(16.1, 13.3, 11.2, 17.7), B = h.B, c = 0xf1e6bb, w = 0xf6f5f0; h.tief = 1; h.wand([[4.7, 0xb9b3a4], [99, c]]); h.dach(MT.ROOF_R, { o: 0.45, g: 0.25, br: 0xcfc8b0 }); for (let s = 0; s < 4; s++) beEck(h, s, 4.7, s < 2 ? 10.8 : 11.1, w, { h: 0.7 });
    const fe = { k: 0xe6e2d6, r: 3 }; for (const s of [2, 3]) { beF(h, s, [-4.8, -2.2, 1.2, 4], 9.0, 0.95, 1.5, fe); beF(h, s, [-4.8, -2.2, 1.2, 4], 5.9, 0.95, 1.5, fe); beF(h, s, [-1.7, 1.7], 12.6, 0.85, 1.05, { ...fe, r: 2 }); beF(h, s, [0], 14.9, 0.7, 0.85, { ...fe, r: 2 }); }
    beF(h, 1, beN(5, -6, 6), 9.0, 0.95, 1.5, fe); beF(h, 1, [-6, -3, 3, 6], 5.9, 0.95, 1.5, fe); h.to(1, 0, 1.1, 2.4, 0x7f9aa0, { y: 4.6, k: 0xe6e2d6, gl: 1 }); beF(h, 0, beN(5, -6, 6), 9.0, 0.95, 1.5, fe); beF(h, 0, beN(5, -6, 6), 5.9, 0.95, 1.5, fe); h.kamin(1.5, 0.5, 0.9, 1.4, 0x8a8178); h.lights.push([7.6, 7.2, -7.2, 6]);
    return h.fertig();
  },
  // Kunstverlag, zwei Häuser hintereinander: nördlich graubraunes Dach, südlich rotes mit Gaubenreihe. +z = Westen, −z = Parkplatz
  verlag_b() {
    const h = new FHaus(26.2, 11.4, [11.3, 9.3], 16.4, -1.1), B = h.B, c = 0xf3e7cd; h.tief = 1; h.rc = BE.dunkel; h.wand([[4.3, 0xcabfa8], [99, c]]); h.dach(MT.ROOF_R, { o: 0.5, g: 0.3 }); for (const s of [0, 1]) { const us = beN(8, -11, 11); beF(h, s, us, s ? 8.7 : 7.0, 1.1, 1.6); beF(h, s, us, s ? 5.4 : 4.6, 1.1, 1.5); beG(h, s, beN(6, -10, 10), 1.2, s ? 12.3 : 11.1, 0.95, { m: MT.ROOF_R, c: 0x8a7a66 }); }
    for (const s of [2, 3]) { beF(h, s, [-3.4, 0, 3.4], 8.6, 1.1, 1.6); beF(h, s, [-3.4, 0, 3.4], 5.2, 1.1, 1.6); beF(h, s, [-1.5, 1.5], 12.2, 0.95, 1.3); } h.kamin(-4, 0, 0.9, 1.3, 0x9a5a45);
    return h.fertig();
  },
  verlag2_b() {
    const h = new FHaus(28, 12.1, 11.1, 17.8), B = h.B, c = 0xf4eedd; h.tief = 1; h.rc = BE.alt; h.wand([[5.1, 0xcabfa8], [99, c]]); h.dach(MT.ROOF_R, { o: 0.55, g: 0.4 }); for (const s of [0, 1]) { const us = beN(9, -12, 12); beF(h, s, us, 8.6, 1.5, 1.5, { n: 3, r: 2 }); beF(h, s, us, 5.6, 1.5, 1.4, { n: 3, r: 2 }); beG(h, s, beN(7, -11.4, 11.4), 1.5, 12.3, 1.05, { md: 0.4 }); }
    beF(h, 2, beN(4, -4.4, 4.4), 8.6, 1.6, 1.6, { n: 3 }); beF(h, 2, beN(3, -4.2, 1), 5.5, 1.6, 1.5, { n: 3 }); h.to(2, 4, 1.4, 2.3, 0x5a4634, { y: 5, gl: 1 }); beF(h, 2, [-2, 2], 12.4, 1.2, 1.4); beF(h, 2, [0], 15, 0.9, 1.0); beF(h, 3, [-3.4, 0, 3.4], 12.4, 1.1, 1.4); h.kamin(5, 0.8, 0.9, 1.2, 0x9a5a45); const v = mhWand(h.teil(16.1, 3.4, 4.2, 3.4, 8.6, 8.6)); v.wand([[8.6, c]]); beFlach(v, -2.1, 2.1, -1.7, 1.7, 8.6);
    return h.fertig();
  },
  // Betriebsgebäude südlich des Wirtschaftshofs: Kopfbau mit Querflügel, langer Trakt nach Osten (+x), flacher Anbau im Westen
  betrieb_b() {
    const h = new FHaus(63, 15.2, 6.4, 9.8), B = h.B, c = 0xf1e7cd, so = [[1.2, 0xcabfa8], [99, c]]; h.tief = 6; const T = (...a) => { const t = h.teil(...a); t.tief = 6; return t; };
    const a = T(14.3, -0.6, 34.6, 10.1, 6.4, 9.8), k = T(-10.3, -3.8, 15, 8, [6.4, 7.9], 12.1), q = T(-14.4, 1, 13, 6.8, 7.8, 11.8, 0, true); for (const t of [a, k]) { t.wand(so); t.dach(MT.ROOF_G, { o: 0.5, g: 0.4 }); } q.wand(so, [3, 0, 1]); q.dach(MT.ROOF_G, { o: 0.5, g: 0.4, ein: -1 });
    const fe = { k: 0xdccfae, kb: 0.1 }; beF(a, 0, beN(9, -15, 15), 3.6, 1.1, 1.5, fe); beF(a, 0, [-13, -9.6, -5, 5, 9.6, 13], 0.9, 1.1, 1.3, fe); for (const u of [-1.6, 1.8]) a.to(0, u, 2.6, 2.7, 0x6b4a34, { y: -1, k: 0xdccfae, t: 1 }); beF(a, 1, beN(9, -15, 15), 4.2, 1.1, 1.4, fe); beR(a, 2, [-3, 0, 3], [3.6], 1.1, 1.5, fe); beF(a, 2, [0], 7, 0.9, 1.1, fe);
    beR(k, 1, beN(5, -6, 6), [3.8], 1.05, 1.5, fe); for (const s of [2, 3]) { beR(k, s, [-2, 2], [3.8, 6.6], 1.05, 1.5, fe); beF(k, s, [0], 9.2, 0.8, 1.1, fe); } beR(q, 3, [-1.8, 1.8], [1.8, 5.0], 1.05, 1.5, fe); beF(q, 3, [0], 8.6, 0.9, 1.2, fe);
    const f = mhWand(T(-24.3, 2.6, 13, 8.2, 4.2, 4.2)); f.wand([[4.2, 0xd9ccb0]]); beFlach(f, -6.5, 6.5, -4.1, 4.1, 4.2); beF(f, 0, beN(4, -5, 5), 1.0, 1.8, 1.4, fe); const l = mhWand(T(-7, 2.6, 7.8, 4.4, 5, 5)); l.wand([[5, c]]); h.R.mt(MT.ROOF_G); h.fl(h.R, [[-11, 4.9, 5], [-3, 4.9, 5], [-3, 7.5, 0.2], [-11, 7.5, 0.2]], PAL.snow); h.R.mt(MT.PLAIN); beF(l, 0, [-2.4, 0, 2.4], 1.4, 1.1, 1.5, fe); for (const [x, z] of [[6, 0], [20, -1]]) h.kamin(x, z, 0.9, 1.4, 0x9a5a45); void B;
    return h.fertig();
  },
  // Terrasse mit Arkaden vor Klerikatsbau und Bibliothek, am Südende die Marienkapelle. −x = Tal; Nullhöhe 624,8 (Terrasse)
  arkaden_b() {
    const h = new FHaus(4, 146, 0.4, 0.4), B = h.B, st = 0xb5a37c, dk = 0x4a4336; h.tief = 6; const v = mhWand(h), n = 27, br = 146 / n;
    for (let i = 0; i < n; i++) { const u = -73 + br * (i + 0.5); mhLoch(v, 3, u - br / 2, u + br / 2, -6, 0.1, v.bogen(u, -6, br * 0.62, 4.9, 1), i % 5 === 3 ? 0x6b7a4a : st, MT.STONE); v.wf(B, 3, [[u - br / 2, -6], [u + br / 2, -6], [u + br / 2, -0.2], [u - br / 2, -0.2]], -2.4, dk); // Laibung
      for (const q of [-1, 1]) { const a = u + q * br * 0.31, P = [v.p(3, a, -6, 0), v.p(3, a, -6, -2.4), v.p(3, a, -2.6, -2.4), v.p(3, a, -2.6, 0)]; v.fl(B, q > 0 ? P : P.reverse(), 0x9a8a68); }
      if (i % 3 !== 1) v.ka(B, 3, u, -0.55, br * 0.9, 0.62, 0.02, 0.3, i % 2 ? 0x4f7038 : 0x5c7d40); }
    h.fl(B, [[-2.2, 0.1, -73], [-2.2, 0.1, 73], [2, 0.1, 73], [2, 0.1, -73]], 0xc4b795); B.mt(MT.STONE); for (const z of [-73, 73]) B.box(4, 6.2, 0.5, 0, -6, z, st); B.box(0.35, 0.2, 146, -1.9, 0.95, 0, 0xd2c5a2); B.box(0.35, 0.2, 146, -1.9, 0.1, 0, 0xd2c5a2); B.mt(MT.PLAIN); for (let i = 0; i < 97; i++) { const z = -72.3 + i * 1.5; B.box(0.2, 0.7, i % 6 ? 0.2 : 0.55, -1.9, 0.27, z, 0xcabb95); }
    { const k = mhWand(h.teil(0.2, 69.6, 6, 6, 4.4, 4.4)); k.tief = 6; k.wand([[-0.2, st, MT.STONE], [4.4, 0xefe3c4]]); mhWalm(k, -3, 3, -3, 3, 4.4, 7.0, -0.1, 0.1, 0, { o: 0.6, m: MT.ROOF_R }); for (let s = 0; s < 4; s++) { k.wf(B, s, k.bogen(0, 0.3, 2.4, 3.2, 1), 0.05, BE.stein); k.wf(B, s, k.bogen(0, 0.3, 2.0, 3.0, 1), 0.08, s === 3 ? 0x5f86a8 : 0x3a332a); k.ka(B, s, 0, 3.9, 6.2, 0.3, 0, 0.25, BE.stein); } beFigur(k, 3, 0, 0.6, 1.9, 0xe8dcc0, 3.05); B.tube([[0.2, 6.9, 69.6], [0.2, 8.4, 69.6]], 0.05, 0x2b2b30, 4); B.box(0.07, 0.07, 0.6, 0.2, 7.9, 69.6, 0x2b2b30); }
    return h.fertig();
  },
  // Mariengarten: Buchshecken in acht Feldern, Brunnen in der Mitte (Nullhöhe 628,4)
  garten_b() {
    const h = new FHaus(44, 42, 0.6, 0.6), B = h.B, gr = 0x4f6e35, kies = 0xcdbfa0, HK = (P, zu = true) => { B.mt(MT.PLAIN); for (let i = 0; i < P.length - (zu ? 0 : 1); i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); B.box(l + 0.4, 1.95, 0.5, (a[0] + b[0]) / 2, -1.0, (a[1] + b[1]) / 2, i % 2 ? gr : 0x567639, -Math.atan2(b[1] - a[1], b[0] - a[0])); } };
    for (const q of [-1, 1]) { HK([[-6.5, q * 7.2], [6.5, q * 7.2], [8.6, q * 9.8], [8.6, q * 18.6], [-8.6, q * 18.6], [-8.6, q * 9.8]]); HK([[q * 6.4, -4.5], [q * 11.5, -8], [q * 16, -4], [q * 16, 4], [q * 11.5, 8], [q * 6.4, 4.5]]); for (const p of [-1, 1]) HK([[q * 10.6, p * 18.6], [q * 10.6, p * 11], [q * 17.5, p * 6], [q * 20, p * 6], [q * 20, p * 18.6]]); }
    // Brunnen: Balustrade im Quadrat, rundes Becken, Schale
    B.mt(MT.STONE); for (const q of [-1, 1]) { B.box(9.4, 1.7, 0.4, 0, -1, q * 4.5, 0xdfd6c2); B.box(0.4, 1.7, 9.4, q * 4.5, -1, 0, 0xdfd6c2); for (const p of [-1, 1]) B.box(0.8, 2.1, 0.8, q * 4.5, -1, p * 4.5, 0xe8e0cf); } B.mt(MT.PLAIN).cyl(4.2, 4.2, 1.15, 20, 0, -1, 0, kies); B.mt(MT.STONE).cyl(2.5, 2.3, 1.7, 20, 0, -1, 0, 0xe2d9c6); B.mt(MT.LACK).cyl(2.2, 2.2, 0.06, 20, 0, 0.7, 0, 0x4a7a86); B.mt(MT.STONE).cyl(0.3, 0.45, 1.5, 10, 0, 0.6, 0, 0xe2d9c6); B.cyl(1.2, 0.4, 0.4, 14, 0, 2.0, 0, 0xe2d9c6); B.mt(MT.PLAIN).sphere(0.22, 0, 2.5, 0, 0xe2d9c6);
    for (const [x, z] of [[-14.5, -13], [15, -13.5], [16, 13]]) { B.cone(0.9, 5.2, 8, x, -0.2, z, 0x35502c); } // Säuleneiben
    return h.fertig();
  },
};

// ---------- Ort Beuron, Jägerhaus, Ziegelhütte ----------
// Dach nach Profil [[Abstand vom First, Höhe]…] von der Traufe zum First (beidseitig gleich), für Mansard- und Krüppelwalmdächer.
// o: m Muster, o Überstand, g Ortgang, br Brettfarbe, k [Höhe, Einzug] Krüppelwalm, ein ±1 Ende ohne Ortgang
function beDach(h, pf, o = {}) {
  const X = h.x, v = h.v, f = pf[pf.length - 1][1], og = o.g ?? 0.45, oo = o.o ?? 0.6, m1 = (pf[1][1] - pf[0][1]) / (pf[0][0] - pf[1][0]), yk = o.k ? o.k[0] : f, br = o.br ?? PAL.woodD, rc = h.rc ?? PAL.snow, R = h.R, B = h.B;
  let Q = [[pf[0][0] + oo, pf[0][1] - m1 * oo], ...pf.slice(1)]; h.e = [pf[0][1], pf[0][1]]; h.f = f;
  if (o.k) for (let i = 0; i < Q.length - 1; i++) if (Q[i][1] < yk - 0.01 && Q[i + 1][1] > yk + 0.01) { const t = (yk - Q[i][1]) / (Q[i + 1][1] - Q[i][1]); Q.splice(i + 1, 0, [lerp(Q[i][0], Q[i + 1][0], t), yk]); break; }
  const g = (k) => (o.ein === k ? 0 : og), xe = (y, k) => k * (y <= yk + 0.01 ? X + g(k) : lerp(X + g(k), X - o.k[1], (y - yk) / (f - yk))), W = (x, y, z) => h.w3(x, y, z);
  const um0 = Object.getPrototypeOf(h).um; h.um = (s) => { if (s < 2) return um0.call(h, s); const c = s === 2 ? -v : v, P = pf.filter((p) => p[1] <= yk + 0.01); if (o.k && P[P.length - 1][1] < yk - 0.01) P.push(Q.find((q) => Math.abs(q[1] - yk) < 0.02)); return [[c - pf[0][0], -h.tief], [c + pf[0][0], -h.tief], ...P.map(([b, y]) => [c + b, y]), ...P.slice().reverse().filter(([b]) => b > 0.01).map(([b, y]) => [c - b, y])]; };
  for (const q of [-1, 1]) for (let i = 0; i < Q.length - 1; i++) {
    const [b0, y0] = Q[i], [b1, y1] = Q[i + 1], P = (t) => { const L = [W(xe(y0, -1), y0 + t, v + q * b0), W(xe(y0, 1), y0 + t, v + q * b0), W(xe(y1, 1), y1 + t, v + q * b1), W(xe(y1, -1), y1 + t, v + q * b1)]; return q > 0 ? L : L.reverse(); };
    R.mt(o.m ?? MT.ROOF_R); h.fl(R, P(0.2), rc); B.mt(MT.BOARD); h.fl(B, P(0).reverse(), PAL.woodD); B.mt(MT.PLAIN);
    if (!i) { R.mt(o.m ?? MT.ROOF_R); const L = [W(xe(y0, -1), y0, v + q * b0), W(xe(y0, 1), y0, v + q * b0), W(xe(y0, 1), y0 + 0.2, v + q * b0), W(xe(y0, -1), y0 + 0.2, v + q * b0)]; h.fl(R, q > 0 ? L : L.reverse(), rc); B.tube([W(xe(y0, -1), y0 + 0.05, v + q * (b0 + 0.07)), W(xe(y0, 1), y0 + 0.05, v + q * (b0 + 0.07))], 0.08, 0x5b5148, 4); }
    if (y1 <= yk + 0.01) for (const k of [-1, 1]) { if (o.ein === k) continue; const x = xe(y0, k), S = [W(x, y0 - 0.1, v + q * b0), W(x, y0 + 0.2, v + q * b0), W(x, y1 + 0.2, v + q * b1), W(x, y1 - 0.1, v + q * b1)]; h.fl(B, S, br); h.fl(B, S.slice().reverse(), br); }
  }
  if (o.k) { const b = Q.find((q) => Math.abs(q[1] - yk) < 0.02)[0]; R.mt(o.m ?? MT.ROOF_R); for (const k of [-1, 1]) { const x = xe(yk, k) + k * 0.1, L = [W(x, yk + 0.1, v + b + 0.1), W(x, yk + 0.1, v - b - 0.1), W(k * (X - o.k[1]), f + 0.2, v)]; h.fl(R, k > 0 ? L : L.reverse(), rc); } }
  R.mt(MT.PLAIN); return h;
}
// Zeltdach oder Walm nach Rechteck samt Wand ohne Giebel in einem Zug
function beWalm(h, e, f, r0, r1, wand, o = {}) { mhWand(h); h.e = [e, e]; h.wand(wand); mhWalm(h, -h.x, h.x, -h.z, h.z, e, f, r0, r1, h.v, o); return h; }
// Fenster in mehreren Reihen
const beR = (h, s, us, ys, w, hh, o) => { for (const y of ys) beF(h, s, us, y, w, hh, o); };
// Kastengaube auf steilem Mansarddach: steht auf der Wandebene at, d Meter tief
function beK(h, s, us, w, y, hh, at, d, o = {}) { const B = h.B; for (const u of us) { B.mt(o.wm ?? MT.PLASTER); h.ka(B, s, u, y, w, hh, -d, 0, o.c ?? BE.weiss, at); B.mt(MT.PLAIN); beF(h, s, beN(o.n ?? 1, u - w / 2 + w / (o.n ?? 1) / 2, u + w / 2 - w / (o.n ?? 1) / 2), y + 0.25, Math.min(1.1, w / (o.n ?? 1) - 0.2), hh - 0.45, { at, k: null, si: 0, r: 2, s: o.s }); h.R.mt(o.m ?? MT.ROOF_R); const p = [[-w / 2 - 0.2, y + hh, 0.3], [w / 2 + 0.2, y + hh, 0.3], [w / 2 + 0.2, y + hh + 0.45, -d], [-w / 2 - 0.2, y + hh + 0.45, -d]].map(([a, b, c]) => h.p(s, u + a, b, c, at)); h.fl(h.R, p, h.rc ?? PAL.snow); h.R.mt(MT.PLAIN); B.mt(MT.BOARD); h.fl(B, p.slice().reverse(), PAL.woodD); h.ka(B, s, u, y + hh - 0.12, w + 0.4, 0.14, 0, 0.3, o.br ?? 0x5a3f30, at); B.mt(MT.PLAIN); } }
// Balkon mit Bretter- oder Eisengeländer
function beBalkon(h, s, u, y, w, t, c, o = {}) { const B = h.B; B.mt(o.eisen ? MT.PLAIN : MT.BOARD); h.ka(B, s, u, y - 0.2, w, 0.2, 0, t, o.pl ?? 0x6b5a4a, o.at); if (o.eisen) { h.ka(B, s, u, y + 0.95, w, 0.07, t - 0.08, t, c, o.at); for (let i = 0; i <= Math.round(w / 0.5); i++) h.ka(B, s, u - w / 2 + 0.03 + i * (w - 0.06) / Math.round(w / 0.5), y, 0.05, 0.95, t - 0.07, t - 0.02, c, o.at); } else h.ka(B, s, u, y + 0.1, w, 0.85, t - 0.1, t, c, o.at); for (const q of [-1, 1]) h.ka(B, s, u + q * (w / 2 - 0.04), y + (o.eisen ? 0.85 : 0.1), 0.08, o.eisen ? 0.17 : 0.85, 0, t, c, o.at); B.mt(MT.PLAIN); }
const beH = (L, T, e, f, v = 0, rc) => { const h = new FHaus(L, T, e, f, v); h.tief = 7; h.rc = rc; return h; };
const BO = { holz: 0x5a3020, rost: 0xa1604c, gruen: 0x37603f, dgruen: 0x2f4438, blau: 0x3d6078, ziegel: 0xd9b27a, kalk: 0xd6ccb4 };

const BEURON_ORT = {
  // Hotel Pelikan (Ende 18. Jh.): Dreiflügelbau mit Walmdach. +z = Abteistraße (Westen), +x = Süden
  pelikan_o() {
    const h = beH(43.4, 20, 8.5, 14.7, 0, BE.dunkel), B = h.B, c = 0xf2ede2, k = 0xe6d2a2, lad = 0x4a3026, pl = [[2.75, 0xead9b0], [99, c]], fe = { k, kb: 0.14, r: 3 }, fl = { ...fe, s: lad };
    const a = beWalm(h.teil(2.9, 0, 31.5, 19.9, 8.5, 14.7), 8.5, 14.7, -11.8, 10.8, pl), n = beWalm(h.teil(-16.8, 5.1, 9.8, 9.7, 8.5, 14.6), 8.5, 14.6, 0, 4.9, pl);
    for (const t of [a, n]) for (let s = 0; s < 4; s++) t.ka(B, s, 0, 2.7, t.hb(s) * 2 + 0.1, 0.16, 0, 0.1, k);
    // Westfront an der Straße: Läden an den Rändern, in der Mitte Schrift und Eingang
    const us = [-13.9, -10.9, -7.9, -4.9, -1.9], um = [4.6, 6.6, 8.6]; beR(a, 0, us, [3.7, 6.4], 1.1, 1.65, fl); beR(a, 0, um, [3.7, 6.4], 1.0, 1.65, fe); beR(a, 0, [1.4, 12.4], [3.7, 6.4], 1.1, 1.65, fl); beF(a, 0, [...us, 1.4, 3.6, 10.2, 12.9], 0.75, 0.95, 1.4, { ...fe, bl: 1 }); a.to(0, 6.6, 1.7, 2.5, 0x4a3224, { k, gl: 1, t: 1, y: -0.1 });
    beR(n, 0, [-3, 0, 3], [3.7, 6.4], 1.1, 1.65, fl); beF(n, 0, [-3, 0, 3], 0.75, 0.95, 1.4, fe); beR(n, 3, [-3, 0, 3], [3.7, 6.4], 1.1, 1.65, fl);
    h.text(0, 5.6, 5.55, 'HOTEL PELIKAN', 0.62, 0x8a8378); h.text(0, 6.4, 2.95, 'RESTAURANT', 0.42, 0x8a8378);
    // Südseite mit Sonnenuhr und Terrassenanbau
    beR(a, 2, [-8, 0.2, 3.6, 7.6], [3.7, 6.4], 1.1, 1.65, fl); beF(a, 2, [-8, -5.4], 0.75, 0.95, 1.4, fe); { const S = (r, o, c2) => a.wf(B, 2, Array.from({ length: 12 }, (_, i) => [-4 + Math.cos(i * Math.PI / 6) * r, 6.6 + Math.sin(i * Math.PI / 6) * r]), o, c2); S(0.45, 0.05, FH.gold); a.ba(2, [-4, 6.5], [-3.6, 5.6], 0.06, 0x4a4a4a, 0.08); a.text(2, -5.1, 4.6, 'SCHOEN IST ES', 0.24, 0x5a5a5a); }
    { const t = mhWand(h.teil(20.1, -4.2, 3, 10.4, 2.7, 2.7)); t.tief = 7; t.wand([[2.7, 0xead9b0]]); beFlach(t, -1.5, 1.5, -5.2, 5.2, 2.7, 0x8f8a80); beF(t, 2, [-3.4, 0, 3.4], 0.3, 2.6, 1.9, { k: 0x6b3a2a, f: 0x6b3a2a, n: 3, r: 1, g: 6 }); beBalkon(a, 2, 4.2, 3.0, 10.2, 2.9, 0x55555a, { eisen: 1, pl: 0xb9b2a4 }); }
    beR(a, 1, beN(9, -13.5, 13.5), [3.7, 6.4], 1.1, 1.65, fe); beR(a, 1, beN(9, -13.5, 13.5), [0.5], 1.1, 1.5, fe); beR(a, 3, [-7, -3.4], [3.7, 6.4], 1.1, 1.65, fl); beR(n, 1, [-2, 1.6], [3.7, 6.4], 1.1, 1.65, fe);
    // Gauben im Süden, Dachfenster zur Straße
    { const g = h.teil(3, 0, 28, 19.9, 8.5, 14.7); B.mt(MT.LACK); for (const u of [-6, -1, 2, 5.4]) { const y = 11, z = 10 - (y - 8.5) / 6.2 * 10; const P = (q, dy) => g.w3(u + q * 0.4, y + dy * 0.62 + 0.3, z - dy); h.fl(B, [P(-1, 0), P(1, 0), P(1, 1.2), P(-1, 1.2)], 0x31404a); } B.mt(MT.PLAIN); const w = h.teil(8.8, 0, 20, 19.7, 8.5, 14.7, 0, true); w.z = 10; w.x = 9.9; beG(w, 1, [-4.4, -0.8, 1.6, 4.6], 1.5, 9.9, 0.95, { c: 0xe6dcc6 }); }
    for (const [x, z] of [[-2, 1], [9, -1]]) h.kamin(x, z, 1, 1.4, 0x9a8f80); h.lights.push([9.5, 1.8, 11.5, 9], [22.5, 2, -4, 8]);
    return h.fertig();
  },
  // Wirtschaftsgebäude des Pelikan (1902): Kalksteinsockel, Zierfachwerk, flache Krüppelwalme
  pelneb_o() {
    const h = beH(13.9, 24.1, 2.6, 6.3, 0, BE.dunkel), B = h.B, st = BO.kalk, w = 0xefe7d6, z = BO.holz, a = h.teil(0, -6.35, 13.9, 10.5, 2.6, 6.3); a.tief = 7; beDach(a, [[5.25, 2.6], [0, 6.3]], { o: 0.9, g: 0.9, k: [4.9, 1.6] }); a.wand([[-2.0, st, MT.STONE], [99, w]]);
    const q = h.teil(1.1, -6.6, 11, 4.8, 2.9, 5.4, 0, true); q.tief = 7; beDach(q, [[2.4, 2.9], [0, 5.4]], { o: 0.7, g: 0.8, ein: 1, k: [4.5, 1.0] }); q.wand([[-2.0, st, MT.STONE], [99, w]], [2, 0, 1]);
    for (const [t, s, m, u] of [[a, 1, '/xvx\\'], [a, 0, '/xvvx\\'], [a, 2, '/xvx\\'], [a, 3, '/xvx\\'], [q, 2, 'xcx']]) { t.fa(s, -1.9, 0.5, m, z, { r: 1 }); t.fa(s, 0.5, 2.6, m.replace(/v/g, 'c'), z, { r: 1 }); } a.fa(2, 2.6, 4.8, '/|\\', z, { r: 1, u: [-2.6, 2.6] }); a.fa(3, 2.6, 4.8, '/|\\', z, { r: 1, u: [-2.6, 2.6] }); q.fa(2, 2.7, 4.4, '\\/', z, { r: 0, u: [-1.4, 1.4] });
    const fe = { k: z, kb: 0.1 }; beR(a, 1, [-4.6, 4.9], [-1.1], 0.9, 1.2, fe); beR(q, 2, [-0.8, 0.8], [-1.1, 1.1], 0.8, 1.1, fe); beR(a, 2, [-3, 0, 3], [-1.1], 0.9, 1.2, fe); beR(a, 3, [-3, 0, 3], [-1.1], 0.9, 1.2, fe); beR(a, 1, [-5, 0, 3.4], [-4.3], 1.0, 1.3, { k: 0xb06a4a, b: 2 }); a.to(1, 5.6, 1.3, 2.4, 0x3a2c24, { y: -5, k: 0xc9bfa6 });
    const r = h.teil(-3, 8.8, 5.8, 6.2, 1.8, 3); r.wand([[99, w]]); r.dach(MT.ROOF_R, { o: 0.4, g: 0.3 }); r.to(0, 0, 2.8, 2.2, BO.holz, { y: -1, k: 0xc9bfa6, t: 1 }); for (const x of [-4, 3.6]) h.kamin(x, -5.4, 0.7, 1.6, 0xe6dfd2);
    return h.fertig();
  },
  // Aborthäuschen (klassizistisch): Werkstein, Zeltdach, drei Rundbögen nach Süden (+z), Tor zur Straße (−x)
  abort_o() { const h = beH(6.2, 5, 3.6, 6.1, 0, BE.alt); beWalm(h, 3.6, 5.8, -1.2, 1.2, [[-0.4, 0xb9ab8c, MT.STONE], [3.6, 0xdccba4]], { o: 0.5 }); h.to(3, 0, 2.2, 2.3, 0x7c4a38, { y: -0.5, k: 0xc4b48c, t: 1 }); for (const u of [-1.9, 1.9]) beF(h, 0, [u], 0.8, 0.9, 1.7, { k: 0xc4b48c, kb: 0.25, b: 1, f: 0x7c4a38 }); h.to(0, 0, 1.1, 2.6, 0x6b4a34, { y: -0.4, b: 1, k: 0xc4b48c }); return h.fertig(); },
  // Ehem. Bräuhaus: langes, tiefes Dach, Zwerchgiebel über der Remise (+z = Abteistraße), nach Osten (−z) zweigeschossig
  brau_o() {
    const h = beH(26.8, 15, 3.4, 7.9), B = h.B, c = 0xf3dfba, r = 0xe6b890, z = 0x8f8d7e, a = h.teil(-1.6, 3.1, 23.5, 8.4, 3.35, 7.9); a.wand([[-0.2, 0xcfc4ac], [99, c]], [0, 1, 3]); a.wand([[-0.4, 0xcfc4ac], [99, r]], [2]); a.dach(MT.ROOF, { o: 0.6, g: 0.5 });
    const q = h.teil(-1.55, 4.9, 5.4, 5.2, 3.6, 7.3, 0, true); q.wand([[99, 0xe9dcc0]], [3]); q.dach(MT.ROOF, { o: 0.4, g: 0.7, br: z }); q.fa(3, 0.1, 3.5, '/||\\', z, { r: 1 }); q.fa(3, 3.5, 6.2, '|', z, { r: 1, u: [-1.2, 1.2] }); q.to(3, 0, 2.6, 2.6, 0xa9a58c, { y: -0.1, k: z, t: 1 }); beF(q, 3, [0], 4.1, 0.8, 1.0, { k: z });
    a.to(0, 6.0, 1.2, 2.3, 0x9a3a2a, { y: 0, k: 0xd8c8a4, gl: 1 }); beF(a, 0, [-10, -7.6, -4.6, 8.2, 10.4].filter((u) => u < -4 || u > 7), 0.9, 1.2, 1.2, { k: 0xd8c8a4 }); a.ka(B, 0, 9.3, 0.7, 1.9, 1.3, 0, 0.12, 0x5a3426); beF(a, 2, [2.4], 0.9, 1.1, 1.2, { k: 0xd8c8a4 }); beF(a, 2, [-1.6, 1.2], 4.2, 0.8, 1.1, { k: 0xd8c8a4 }); a.ka(B, 2, 0.4, 0.4, 1.7, 2.2, 0, 0.1, 0xe7e2cf); a.text(2, -0.25, 1.9, 'KLOSTER', 0.24, 0x8a2f24, a.x + 0.06);
    const b = mhWand(h.teil(-1.6, -4, 23.5, 6, 2.7, 2.7)); b.wand([[-0.4, 0xb8a98e], [2.7, r]]); h.R.mt(MT.ROOF); h.fl(h.R, [[10.6, 2.7, -7.6], [-13.8, 2.7, -7.6], [-13.8, 3.7, -0.9], [10.6, 3.7, -0.9]], PAL.snow); h.R.mt(MT.PLAIN); const k = h.teil(-1.55, -3.1, 8.8, 6.4, 2.9, 7.2, 0, true); k.wand([[-0.4, 0xb8a98e], [99, r]], [2]); k.dach(MT.ROOF, { o: 0.4, g: 0.4 }); beF(k, 2, [-1.8, 1.8], 0.6, 1.1, 1.5); beF(k, 2, [-1.8, 1.8], -2.6, 1.1, 1.5); beF(k, 2, [0], 3.8, 1.1, 1.3); beF(b, 1, [-9.6, -7, 5.4, 8, 10.4].map((u) => u), 0.6, 1.1, 1.4); beF(b, 1, [-9.6, 5.4, 8], -2.6, 1.1, 1.3);
    h.kamin(2, 3.4, 0.9, 1.3, 0xb06a50); B.mt(MT.BOARD); a.ka(B, 0, 4.4, 0.35, 2.4, 0.1, 0.1, 0.55, 0x5a2a20); B.mt(MT.PLAIN); h.lights.push([4.6, 2.6, 8, 6]);
    return h.fertig();
  },
  // Ehem. Schul- und Gemeindehaus (1901): flacher Krüppelwalm, Risalit mit eigenem Giebel. −x = Straßenecke
  schule_o() {
    const h = beH(22.1, 13.8, 7.3, 9.9, 0, BE.dunkel), B = h.B, w = 0xdedbd2, c = 0xe5bd7c, la = 0x4e3226, a = h.teil(3.6, 1.85, 15, 10.1, 7.3, 9.9); beDach(a, [[5.05, 7.3], [0, 9.9]], { o: 1.0, g: 1.0, k: [8.9, 1.6], br: 0x6b4a38 }); a.wand([[3.2, w], [99, c]]);
    const r = h.teil(4.2, 2.4, 11.6, 4.6, 7.6, 9.9, 0, true); beDach(r, [[2.3, 7.6], [0, 9.9]], { o: 0.9, g: 1.0, k: [9.1, 1.0], ein: -1, br: 0x6b4a38 }); r.wand([[3.2, w], [99, c]], [3, 0, 1]);
    const fe = { k: 0xc9bfae, s: la }; beR(a, 0, [-5.4, -2.9, 4.6], [4.4], 1.0, 1.7, fe); beR(a, 0, [-5.4, -2.9, 4.6], [1.0], 1.2, 1.8, { k: 0xc9bfae }); beR(r, 3, [-1, 1], [4.4], 1.0, 1.7, { ...fe, s: null }); beF(r, 3, [1.1], 1.0, 1.1, 1.8, { k: 0xc9bfae }); r.to(3, -0.9, 1.2, 2.4, 0x6b4634, { gl: 1, k: 0xc9bfae });
    for (const s of [2, 3]) { beR(a, s, [-3, 0, 3], [4.4], 1.0, 1.7, fe); beR(a, s, [-3, 0, 3], [1.0], 1.2, 1.7, { k: 0xc9bfae }); } beR(a, 1, [-5.5, -2, 2, 5.5], [4.4], 1.0, 1.7, fe);
    const b = mhWand(h.teil(-7.5, -2.1, 7.1, 9.6, 3.0, 3.0)); b.wand([[3.0, w]]); beWalm(b, 3.0, 4.1, -1, 1, [[3, w]], { o: 0.5 }); beF(b, 3, beN(4, -3.4, 3.4), 0.9, 1.3, 1.5); beF(b, 0, beN(3, -2.2, 2.2), 0.9, 1.3, 1.5); const d = mhWand(h.teil(-0.8, -5, 6.5, 3.7, 3.3, 3.3)); d.wand([[3.3, w]]); beFlach(d, -3.2, 3.2, -1.8, 1.8, 3.3); h.kamin(1, 2, 0.8, 1.3, 0x9a5a45);
    return h.fertig();
  },
  // Villa Broghammer (1907): Walmdach, Zwerchhaus nach Westen (−x), runder Eckturm im Südosten
  villa_o() {
    const h = beH(13, 10.7, 8.4, 13.2, -0.7, BE.alt), B = h.B, c = 0xf6e2c6, k = 0x9c9183, fe = { k, kb: 0.18 }, a = h.teil(0, -0.75, 12.8, 8.9, 8.4, 13.2); a.tief = 3; beWalm(a, 8.4, 13.2, -1.6, 4.6, [[0.2, 0xd9c6a6, MT.STONE], [8.4, c]], { o: 0.7 });
    const w = h.teil(-2.2, -1.7, 9.2, 5.6, 8.6, 12.4); w.tief = 3; beDach(w, [[2.8, 8.6], [2.2, 10.8], [0, 12.4]], { o: 0.5, g: 0.5, ein: 1, k: [11.4, 1.2], br: 0x8a4a34 }); w.wand([[0.2, 0xd9c6a6, MT.STONE], [99, c]], [3]); beF(w, 3, [0], 0.9, 2.4, 2.2, { k, kb: 0.25, b: 1, n: 3, r: 3 }); beF(w, 3, [-0.45, 0.45], 5.3, 0.7, 1.9, fe); beF(w, 3, [-0.45, 0.45], 8.9, 0.6, 1.3, fe);
    beR(a, 1, [-4, -1.2, 1.6, 4.4], [1.1, 5.3], 1.05, 1.8, fe); beR(a, 2, [-2.4, 0.8], [1.1, 5.3], 1.05, 1.8, fe); beR(a, 0, [-3.6], [1.1, 5.3], 1.05, 1.8, fe);
    const s = h.teil(0.8, 0.4, 9.6, 6.6, 8.4, 12.2, 0, true); s.tief = 3; beDach(s, [[3.3, 8.4], [2.6, 10.2], [0, 12.2]], { o: 0.4, g: 0.4, ein: -1, br: 0x8a4a34 }); s.wand([[0.2, 0xd9c6a6, MT.STONE], [99, c]], [3, 0, 1]); beR(s, 3, [-1.6, 0], [5.3], 1.0, 1.8, fe); beF(s, 3, [-1.5, 0.2], 8.9, 0.8, 1.3, fe); beBalkon(s, 3, -1.4, 4.4, 3.4, 1.3, 0x8a4a34); s.to(3, -1.4, 1.3, 2.5, 0x6b4634, { k, gl: 1 });
    B.mt(MT.PLASTER).cyl(1.9, 1.9, 14, 12, 4.7, -3, 3.4, c); B.mt(MT.PLAIN); fhHelm(B, [[2.3, 0], [2.0, 0.7], [1.2, 1.7], [0.1, 3.0]], 12, 4.7, 11.0, 3.4, 0x8a4430); for (const y of [1.2, 5.3, 8.6]) for (const t of [0.2, 0.9, 1.6]) h.W.box(0.8, 1.7, 0.1, 4.7 + Math.sin(t) * 1.88, y, 3.4 + Math.cos(t) * 1.88, PAL.win, t); B.cyl(2.0, 2.0, 0.2, 12, 4.7, 4.5, 3.4, k); B.cyl(2.0, 2.0, 0.2, 12, 4.7, 8.2, 3.4, k);
    B.mt(MT.PLASTER); h.bx(2.2, 4, 2.4, -4.6, -0.6, 4.6, 0xd98a50, MT.PLASTER); h.bx(2.6, 0.25, 2.8, -4.6, 3.4, 4.6, 0x8a4430); h.bx(1.3, 1.6, 0.1, -4.6, 1.2, 5.82, 0xf6ecd8); beG(a, 3 > 2 ? 1 : 0, [-3, 2.6], 1.5, 9.6, 1.1, { c }); h.kamin(2, -1.4, 0.8, 1.5, 0x9a5a45);
    return h.fertig();
  },
  // Villa Schäfer (1900–02): Putz mit grauen Gewänden, weit vorspringende Ortgänge, Risalit zur Wolterstraße (+z)
  schaefer_o() {
    const h = beH(15.9, 13.2, 9, 15.1, 0), B = h.B, c = 0xe9e3d3, k = 0xaaa393, a = h.teil(-0.8, -0.5, 14.2, 11.2, 9, 15.1), q = h.teil(-1.1, 0.7, 11.8, 6.2, 9, 12.4, 0, true), fe = { k, kb: 0.18 }, wl = [[0.6, 0xb8b0a0, MT.STONE], [4.3, 0xe2dbc9], [99, c]]; a.wand(wl); a.dach(MT.ROOF, { o: 0.8, g: 1.0, br: 0x8a8172 }); q.wand(wl, [3, 0, 1]); q.dach(MT.ROOF, { o: 0.7, g: 0.9, br: 0x8a8172, ein: -1 });
    for (const s of [0, 1, 2, 3]) a.ka(B, s, 0, 4.3, a.hb(s) * 2 + 0.1, 0.2, 0, 0.12, k); q.ka(B, 3, 0, 4.3, 6.3, 0.2, 0, 0.12, k);
    beR(a, 0, [-5.4, 4, 6].filter((u) => Math.abs(u + 0.3) > 3.6), [1.2, 5.3], 1.05, 2.0, fe); beR(q, 3, [-1.6, 1.6], [1.2, 5.3], 1.05, 2.0, fe); beF(q, 3, [-0.5, 0.5], 9.4, 0.7, 1.4, fe); for (const s of [2, 3]) { beR(a, s, [-3.6, 0, 3.6], [1.2, 5.3], 1.05, 2.0, fe); beR(a, s, [-1.4, 1.4], [9.6], 0.95, 1.6, fe); beF(a, s, [0], 12.4, 0.7, 1.0, fe); } beR(a, 1, [-5.2, -1.8, 1.8, 5.2], [1.2, 5.3], 1.05, 2.0, fe);
    { const t = mhWand(h.teil(7.1, -3.3, 1.7, 4.1, 4.8, 4.8)); t.wand([[4.8, c]]); beFlach(t, -0.8, 0.8, -2, 2, 4.8); beF(t, 2, [0], 1.2, 1.2, 2, fe); } h.kamin(3, -1.4, 0.8, 1.6, 0xa06a55);
    return h.fertig();
  },
  // Gasthof Stern (1863): Tafelbild der Pietà über dem Haupteingang, niedrige Anbauten
  stern_o() {
    const h = beH(37.8, 14.1, 5.4, 9.5, 0), B = h.B, c = 0xefeae4, gr = 0x3d4a2c, k = 0xefeae4, a = h.teil(-1.7, -1.6, 18, 10.6, 5.6, 9.7), fe = { k: gr, kb: 0.13, f: 0xf4f3ee }; a.wand([[99, c]]); a.dach(MT.ROOF, { o: 0.7, g: 0.8, br: 0x6b2f24 });
    const q = h.teil(0.6, -1.4, 12.4, 10.2, 5.7, 9.9, 0, true); q.wand([[99, c]], [2, 3]); q.dach(MT.ROOF, { o: 0.6, g: 0.9, br: 0x6b2f24 });
    for (const s of [2, 3]) { beR(q, s, [-3.3, 3.3], [0.7, 3.5], 1.7, 1.45, { ...fe, n: 2, r: 1 }); beR(q, s, [-2.4, 0, 2.4], [6.0], 1.0, 1.0, fe); q.to(s, 0, 1.7, 2.3, 0x8a5a36, { k: gr, gl: 1, y: 0 }); q.ka(B, s, 0, 3.1, 1.5, 2.3, 0, 0.22, 0xe3b04a); q.wf(B, s, [[-0.5, 3.4], [0.5, 3.4], [0.5, 5.1], [-0.5, 5.1]], 0.25, 0x3f5a7a); q.wf(B, s, q.bogen(0.05, 3.5, 0.7, 1.3, 1), 0.28, 0x7a3a34); q.wf(B, s, q.bogen(-0.05, 4.5, 0.3, 0.4, 1), 0.3, 0xe6c79a); }
    beR(a, 0, [-6.6, -4.2, 7.4], [0.7, 3.5], 1.2, 1.4, fe); beR(a, 1, [-7, 6, 8.2], [0.7, 3.5], 1.2, 1.4, fe); const n = mhWand(h.teil(-14.8, -1.2, 8.2, 11.4, 5.2, 5.2)); n.wand([[5.2, c]]); beFlach(n, -4, 4, -5.6, 5.6, 5.2, 0x8a857a); beR(n, 0, [-2.4, 0, 2.4], [0.7, 3.2], 1.2, 1.4, fe); beR(n, 3, [-3.4, 0, 3.4], [0.7, 3.2], 1.2, 1.4, fe);
    const s = h.teil(12.9, 3.15, 12, 7.7, 2.9, 4.9); s.wand([[99, c]]); s.dach(MT.ROOF, { o: 0.5, g: 0.4 }); beF(s, 0, [-4, -1.3, 1.4, 4.1], 0.7, 1.7, 1.4, { ...fe, n: 3 }); beF(s, 2, [-2, 1], 0.7, 1.5, 1.4, fe); beF(s, 1, [-3, 0, 3], 0.7, 1.3, 1.4, fe); h.kamin(-5, -2, 0.8, 1.4, 0x9a5a45); h.lights.push([0.6, 2.6, 6, 7]);
    return h.fertig();
  },
  // Café Härtl (um 1910): neubarocker Putzbau mit Mansardwalmdach, Ladenarkaden im Erdgeschoss. −z = Wolterstraße, −x = Abtei
  haertl_o() {
    const h = beH(25.5, 17.5, 10.4, 15.2, 0, BE.alt), B = h.B, c = 0xe3b892, k = 0xf3e6c8, fe = { k, kb: 0.16, r: 3 }, a = h.teil(-4.2, -0.3, 13.4, 15.4, 10.3, 15.2); beWalm(a, 10.3, 15.6, -1.6, 1.6, [[-0.3, 0xb8ab96, MT.STONE], [3.7, 0xead3b4], [10.3, c]], { o: 0.7, k: [12.9, 1.0] });
    for (let s = 0; s < 4; s++) { const b = a.hb(s), n = s < 2 ? 4 : 5, us = beN(n, -b + 1.7, b - 1.7); a.ka(B, s, 0, 3.7, b * 2 + 0.2, 0.25, 0, 0.16, k); a.ka(B, s, 0, 9.7, b * 2 + 0.3, 0.5, 0, 0.35, k); for (const q of [-1, 1]) a.ka(B, s, q * (b - 0.3), 4, 0.6, 5.7, 0, 0.08, k); beR(a, s, us, [4.6, 7.4], 1.15, 1.8, fe); beF(a, s, us, 0.7, 1.7, 2.5, { k: 0x7a5a44, n: 3, r: 2, f: 0xf0ead8, g: s === 1 ? 4 : 0 }); beK(a, s, s === 3 ? [-5.4, 5.4] : [-3.6, 0, 3.6], 1.7, 10.7, 1.7, b - 0.1, 1.6, { c: 0x8a4a38, n: 2 }); }
    // Dreiecksgiebel nach Westen
    { const g = h.teil(-7.2, -0.3, 7.6, 6.6, 12.6, 15.2); g.tief = -10; g.wand([[99, c]], [3]); g.dach(MT.ROOF_R, { o: 0.4, g: 0.5, ein: 1, br: k }); beF(g, 3, [-1.9, 0, 1.9], 10.8, 1.0, 1.6, fe); g.ka(B, 3, 0, 12.7, 6.6, 0.16, 0, 0.14, k); }
    // Vordach des Cafés auf Eisenstützen, Terrasse
    B.mt(MT.BOARD); h.fl(B, [[-13.4, 3.1, -8.6], [-13.4, 3.1, 8], [-10.9, 3.65, 8], [-10.9, 3.65, -8.6]], 0x5a4a44); h.fl(B, [[-13.4, 3.05, 8], [-13.4, 3.05, -8.6], [-10.9, 3.6, -8.6], [-10.9, 3.6, 8]], 0x8a7a6c); B.mt(MT.PLAIN); for (const z of [-8.3, -4.2, 0, 4.2, 7.7]) B.box(0.12, 9, 0.12, -13.2, -5.9, z, 0x3a3230); h.bx(2.6, 6, 16.4, -12.2, -6.2, -0.3, 0xb8ab96, MT.STONE); beBalkon(a, 0, 0, 0.1, 13.2, 2.4, 0x3a3a3c, { eisen: 1, pl: 0xb8ab96 });
    const n = beWalm(h.teil(5.8, -3.4, 7, 6.2, 5.2, 7.4), 5.2, 7.6, -1.6, 1.6, [[-0.3, 0xb8ab96, MT.STONE], [5.2, 0xc99a78]], { o: 0.5, m: MT.ROOF_G }); beR(n, 1, [-2.1, 0, 2.1], [0.8, 3.0], 1.2, 1.7, fe); beF(n, 0, [-2, 1], 2.4, 1.2, 1.6, fe); h.kamin(-4, 1.8, 1.0, 1.6, 0x9a5a45); h.kamin(-4.6, -2.4, 1.0, 1.4, 0x9a5a45); h.lights.push([-13, 2.4, -4, 7], [-13, 2.4, 4, 7]);
    return h.fertig();
  },
  // Wolterstraße 2 (1885): Devotionalienladen, Josefsfigur auf Konsole über dem Laden (−z), Drillingsfenster im Ostgiebel (+x)
  wolter2_o() {
    const h = beH(10.3, 13.1, 5.2, 10.6, 0, BE.alt), B = h.B, c = 0xdba87a, k = 0xb98a62, a = h.teil(0.5, -2.8, 9.1, 7.6, 5.2, 10.6), q = h.teil(0.1, 0.9, 11.2, 7.6, 5.2, 10.5, 0, true), so = [[-0.2, 0xb39a7c, MT.STONE], [99, c]]; a.wand(so); a.dach(MT.ROOF_R, { o: 0.5, g: 0.4 }); q.wand(so, [3, 0, 1]); q.dach(MT.ROOF_R, { o: 0.5, g: 0.4, ein: -1 }); const fe = { k, kb: 0.1 };
    beF(a, 1, [-3, 1.2], 0.4, 1.9, 2.1, { k: 0xf0e8da, n: 2, r: 1, f: 0xf4f3ee, g: 4 }); a.to(1, -0.9, 1.1, 2.4, 0xe8e4da, { k: 0xf0e8da, y: 0 }); beF(a, 1, [-3, 0, 3], 3.4, 1.0, 1.6, fe); beFigur(a, 1, 1.5, 3.3, 1.5, 0xc9b28c); beF(a, 2, [-2, 1.6], 0.5, 1.5, 1.9, { k: 0xf0e8da, r: 1 }); beF(a, 2, [-2, 1.6], 3.4, 1.0, 1.6, fe); beF(a, 2, [-0.8, 0, 0.8], 7.0, 0.62, 1.3, { ...fe, b: 1 }); beF(a, 3, [0], 6.6, 0.9, 1.2, fe); beR(q, 3, [-2, 1.8], [0.7, 3.4], 1.0, 1.5, fe); beF(q, 3, [0], 6.8, 0.9, 1.2, fe); beR(q, 1, [2.6], [0.7, 3.4], 1.0, 1.5, fe); beR(q, 0, [1, 3.6], [0.7, 3.4], 1.0, 1.5, fe);
    h.bx(12.4, 2.6, 0.6, 1.6, -2.4, -10.6, 0xb39f80, MT.STONE); h.bx(0.6, 2.6, 5, 7.6, -2.4, -8.2, 0xb39f80, MT.STONE); h.kamin(-1.6, -2.4, 0.8, 1.3, 0x9a5a45); h.lights.push([0.4, 2, -8, 6]);
    return h.fertig();
  },
  // Wolterstraße 3 (um 1880): verputztes Fachwerkhaus mit weiten Ortgängen, Kiosk. +z = Wolterstraße
  wolter3_o() {
    const h = beH(21.8, 12.4, 7.5, 11.5, 0), B = h.B, c = 0xf1ebd9, k = 0x6b3d2a, fe = { k, kb: 0.12 }, a = h.teil(-3.3, -1.1, 15.2, 10.2, 7.5, 11.5), q = h.teil(-7.1, 1.4, 9.4, 7.6, 7.5, 11.4, 0, true), so = [[0.4, 0x9a9184, MT.STONE], [99, c]]; a.wand(so); a.dach(MT.ROOF_G, { o: 1.0, g: 1.2, br: 0x5a3426 }); q.wand(so, [3, 0, 1]); q.dach(MT.ROOF_G, { o: 0.9, g: 1.2, ein: -1, br: 0x5a3426 });
    beR(q, 3, [-2, 1.9], [1.2, 4.6], 1.05, 1.7, fe); beF(q, 3, [0], 8.1, 0.9, 1.2, fe); beR(a, 0, [2.2, 5.4], [1.2, 4.6], 1.05, 1.7, fe); beR(a, 2, [-3, 0.4, 3.2], [4.6], 1.05, 1.7, fe); beR(a, 2, [-1.2, 1.2], [8.2], 0.8, 1.2, fe); beR(a, 3, [-3, 0.4, 3.2], [1.2, 4.6], 1.05, 1.7, fe); beR(a, 1, [-5.6, -2, 1.8, 5.4], [4.6, 1.2, -2.6], 1.05, 1.7, fe); for (const [t, s] of [[a, 2], [a, 3], [q, 3]]) for (const u of [-2.4, 2.4]) limbBox(B, t.p(s, u, 8.6, 0.05), t.p(s, u, 9.5, 1.1), 0.14, 0.14, 0x5a3426);
    const n = h.teil(7.4, 2.6, 6.4, 3.4, 2.4, 3.4); n.wand([[99, 0x6b4a34, MT.BOARD]]); n.dach(MT.ROOF_G, { o: 0.9, g: 0.6 }); B.mt(MT.BOARD); n.ka(B, 0, 0, 0.9, 4.6, 1.2, 0, 0.08, 0x8a6a50); B.mt(MT.PLAIN); h.kamin(-1, -1.6, 0.8, 1.3, 0x8a6f60); h.kamin(-8, 0.4, 0.8, 1.2, 0x8a6f60);
    return h.fertig();
  },
  // Pilgerheim Klosterhof (1903/04): gelbes Backsteingeschoss, drei Stockwerke Zierfachwerk, ausladendes flaches Dach
  pilger_o() {
    const h = beH(40.3, 21.8, 11.6, 18.4, 0, BE.alt), B = h.B, zi = 0xcdb498, pu = 0xcfbd9c, z = 0x54352a, L = 34.7, a = h.teil(2.75, -0.85, L, 18.1, 11.6, 18.4), wl = [[-1.2, 0xc9b78e, MT.STONE], [3.0, zi], [99, pu]], fe = { k: 0xe9dcc0, kb: 0.09, r: 3 }, fz = { k: z, kb: 0.09, r: 3 }; a.wand(wl); a.dach(MT.ROOF_R, { o: 1.7, g: 1.9, br: z });
    const reihe = (t, s, us, m, o = {}) => { const b = t.hb(s); t.ka(B, s, 0, 2.95, b * 2 + 0.2, 0.22, 0, 0.16, z); for (const y of [3.2, 6.1, 9.0]) t.fa(s, y, Math.min(y + 2.75, 11.7), m, z, { r: 0, b: 0.17 }); beR(t, s, us, [3.95, 6.85, 9.7], 1.0, 1.5, fz); beF(t, s, us, 0.2, 1.05, 2.0, { ...fe, b: 1, k: 0xb8843e }); if (o.u !== 0) beF(t, s, us, -3.4, 1.05, 1.7, { ...fe, b: 1, k: 0xb8843e }); };
    const n = 11, us = beN(n, -15.6, 15.6), m0 = '/|c||c||c|\\'; reihe(a, 0, us.filter((u) => u < 1 || u > 13), m0); reihe(a, 1, us.filter((u) => u > -1 || u < -13), m0);
    // Schaugiebel (+x): vier Achsen aus hellem Backstein, unten Sprossenfenster zwischen Pfeilern, oben Rundbögen; seitlich Fachwerk
    { reihe(a, 2, [-7.2, 7.2], '/cc......cc\\'); const zb = 0xd3b8a4, zd = 0xa8866f, us = [-3.45, -1.15, 1.15, 3.45];
      B.mt(MT.BRICK ?? MT.PLASTER); a.ka(B, 2, 0, -1.2, 10, 15.3, 0, 0.14, zb); B.mt(MT.PLAIN);
      for (const y of [3.0, 6.0, 9.0]) { a.ka(B, 2, 0, y, 10.1, 0.24, 0.1, 0.3, z); for (const u of us) { a.ka(B, 2, u, y + 0.3, 1.75, 0.5, 0.1, 0.24, 0xcbb27a); for (let i = 0; i < 4; i++) a.ka(B, 2, u - 0.6 + i * 0.4, y + 0.36, 0.09, 0.38, 0.2, 0.27, zd); } }
      for (const u of [-4.8, -2.3, 0, 2.3, 4.8]) a.ka(B, 2, u, -1.2, 0.42, 13, 0.1, 0.27, zb);
      const at = a.x + 0.14, o = { k: null, f: 0xeeece4, n: 3, r: 4, si: 0, at }; beF(a, 2, us, 0.3, 1.65, 2.4, o); beF(a, 2, us, 3.95, 1.65, 1.95, o); beF(a, 2, us, 6.95, 1.65, 1.95, o);
      for (const u of us) { a.wf(B, 2, a.bogen(u, 9.8, 2.1, 3.0, 1), 0.02, zd, at); a.wf(B, 2, a.bogen(u, 9.9, 1.65, 2.65, 1), 0.05, 0x3a2f28, at); } beF(a, 2, us.slice(1, 3), 9.95, 1.4, 2.4, { ...o, b: 1, n: 2 }); B.mt(MT.BOARD); for (const u of [us[0], us[3]]) a.wf(B, 2, a.bogen(u, 9.95, 1.4, 2.4, 1), 0.08, 0xb0683a, at); B.mt(MT.PLAIN);
      a.ka(B, 2, 0, 13.4, 10.2, 0.25, 0.1, 0.3, zd); a.fa(2, 14.2, 16.4, '||||||', z, { r: 0, b: 0.16, u: [-3, 3] }); beF(a, 2, [-1.8, -0.9, 0, 0.9, 1.8], 14.6, 0.6, 1.2, { k: 0x7a4a34, n: 1, r: 2 });
      for (const u of [-7.4, -4, 0, 4, 7.4]) limbBox(B, a.p(2, u, 16.2 - Math.abs(u) * 0.72, 0.05), a.p(2, u, 17.4 - Math.abs(u) * 0.72, 1.7), 0.18, 0.18, z); }
    for (const s of [3]) { reihe(a, s, [-6.6, -3.3, 0, 3.3, 6.6], '/c||c\\', { u: s === 2 ? 1 : 0 }); a.fa(s, 11.8, 14.4, 'c||c', z, { r: 0, b: 0.17, u: [-5.6 + (s === 2 ? 0 : 0), 5.6] }); beR(a, s, [-3, 0, 3], [12.4], 1.0, 1.4, fz); a.fa(s, 14.5, 16.8, '/\\', z, { r: 0, b: 0.17, u: [-2, 2] }); for (const u of [-7.4, -4, 0, 4, 7.4]) limbBox(B, a.p(s, u, 16.2 - Math.abs(u) * 0.72, 0.05), a.p(s, u, 17.4 - Math.abs(u) * 0.72, 1.7), 0.18, 0.18, z); }
    // Standerker auf beiden Traufseiten
    for (const [zz, tz] of [[8.7, 0], [-10.0, 1]]) { const q = h.teil(10.9, zz / 2 + (tz ? -0.4 : 1), Math.abs(zz) + 2.6, 10, 14.7, 17.2, 0, true); q.wand(wl, [tz ? 2 : 3, 0, 1]); q.dach(MT.ROOF_R, { o: 1.0, g: 1.4, ein: tz ? 1 : -1, br: z }); const s = tz ? 2 : 3; reihe(q, s, [-3.4, -1.1, 1.1, 3.4], '/cc\\'); q.fa(s, 11.8, 14.5, '/||\\', z, { r: 0, b: 0.17 }); beR(q, s, [-2.4, 0, 2.4], [12.5], 1.0, 1.4, fz); }
    // achteckiger Pavillonerker im Norden
    { const P = Array.from({ length: 8 }, (_, i) => [-17 + Math.cos(i * Math.PI / 4 + Math.PI / 8) * 3.3, -0.7 - Math.sin(i * Math.PI / 4 + Math.PI / 8) * 3.6 * 1.05]); beMauer(h, P, -6, -0.2, zi, MT.PLASTER); beMauer(h, P, -0.2, 2.7, 0x8a5a36, MT.BOARD); beMantel(h, P.map(([x, y]) => [-17 + (x + 17) * 1.2, -0.7 + (y + 0.7) * 1.2]), 2.6, P.map(() => [-16.4, -0.7]), 4.9, MT.ROOF_R); for (let i = 2; i < 6; i++) { const t = beWand(h, P[i], P[(i + 1) % 8], 2.7); beF(t, 0, [-0.6, 0.6], 0.6, 0.95, 1.5, { k: 0xf0e2c0, r: 2 }); } }
    a.to(3, 5.6, 1.7, 2.7, 0x5a3324, { y: 0, b: 1, k: 0xb8843e, gl: 1 }); for (const [x, y] of [[-6, 1], [6, -2], [14, 1]]) h.kamin(x, y, 1, 1.7, 0xc9945a); h.lights.push([-15, 2, 5, 7], [6, 4.4, 12.4, 8], [16, 4.4, 10.6, 8]);
    return h.fertig();
  },
  // Nebengebäude des Pilgerheims (1905, Metzgerei und Remise): Kniestock mit Fachwerk, Staffelgiebel im Süden (+x)
  pneben_o() {
    const h = beH(31.2, 27.2, 3.4, 7), B = h.B, c = 0xcfae86, z = BO.holz, a = h.teil(4.8, 2.35, 21.5, 9.1, 3.4, 7), n = h.teil(-11.4, 5.7, 15.8, 7.4, 4.1, 7.2, 0, true), so = [[-0.2, 0xb39c80, MT.STONE], [2.6, c], [99, 0xe2cfae]]; a.wand(so); a.dach(MT.ROOF_R, { o: 0.7, g: 0, l: [-1, -2.6, 2.6] }); n.wand([[-0.2, 0xb39c80, MT.STONE], [99, 0xe9e0d0]]); n.dach(MT.ROOF, { o: 0.6, g: 0.4 });
    a.fa(1, 2.5, 3.4, '|||||||||||', z, { r: 0, b: 0.16 }); a.fa(0, 2.5, 3.4, '|||||||||||', z, { r: 0, b: 0.16 }); beF(a, 1, [-8.8, -6, 5.6, 8.6].map((u) => -u), 0.5, 0.95, 1.5, { k: 0x9a5a44, kb: 0.13 }); a.to(1, -4, 1.2, 2.3, 0x6b4a34, { k: 0x9a5a44, y: -0.4 }); beF(a, 0, beN(7, -9, 9), 0.6, 0.95, 1.4, { k: 0x9a5a44, kb: 0.13 });
    const q = h.teil(5, -0.6, 6, 5.2, 3.3, 6.4, 0, true); q.wand(so, [2]); q.dach(MT.ROOF_R, { o: 0.5, g: 0.5, ein: 1 }); q.to(2, 0, 2.7, 2.9, 0x6b4030, { y: -0.5, b: 1, k: 0x9a5a44, t: 1 }); beF(q, 2, [0], 3.7, 0.8, 1.0, { k: z, b: 1 });
    B.mt(MT.STONE); for (let i = 0; i < 5; i++) { const hb = 4.9 - i * 1.05; h.bx(0.6, 1.0, hb * 2, 15.6, 3 + i * 0.95, 2.35, 0xc9b48c, MT.STONE); } B.mt(MT.PLAIN); beF(n, 0, [-5, -2, 1, 4], 1.0, 1.0, 1.4, {}); beF(n, 1, [-4, 0, 4], 1.0, 1.0, 1.4, {}); n.to(3, -1.7, 2.4, 2.3, 0x7a4a34, { t: 1, y: -0.2 }); n.to(3, 1.7, 2.4, 2.3, 0x7a4a34, { t: 1, y: -0.2 }); beF(n, 3, [0], 4.6, 1.0, 1.0);
    const g = beWalm(h.teil(-4.8, -7.8, 20.6, 11, -0.2, 2.6), -0.2, 2.4, -5, 5, [[-0.2, 0xe4ddcf]], { o: 0.5, m: MT.ROOF }); beF(g, 1, beN(5, -7.6, 7.6), -2.7, 1.8, 1.5, { n: 3 }); beF(g, 2, [-3, 0, 3], -2.7, 1.5, 1.5); h.kamin(9, 2.6, 0.8, 1.3, 0x9a5a45);
    return h.fertig();
  },
  // Gregoriushaus (1900, erhöht 1934): Zwerchhäuschen und rote Gewände zur Wolterstraße (+z)
  gregor_o() {
    const h = beH(30.2, 27.5, 12, 17.1, 0, BE.alt), B = h.B, c = 0xf3d8cb, k = 0x9c5a48, fe = { k, kb: 0.15 }, a = h.teil(-1.3, 7.1, 23, 13, 12, 17.1), e = h.teil(9.6, -5.9, 14.6, 10.6, 10.9, 15, 0, true); a.wand([[0.3, 0xa88b80, MT.STONE], [99, c]]); a.dach(MT.ROOF_R, { o: 0.7, g: 0.6 }); e.wand([[-0.6, 0xcfc4a4, MT.STONE], [99, 0xf2e6c4]]); e.dach(MT.ROOF_R, { o: 0.6, g: 0.4, ein: 1 });
    const us = beN(7, -9.9, 9.9); for (let i = 0; i < 4; i++) beF(a, 0, i ? us : us.filter((u) => Math.abs(u) > 1), 1.0 + i * 2.85, 1.05, 1.75, fe); a.to(0, 0, 1.7, 2.5, 0x5a3426, { k, b: 2, gl: 1, y: 0.1 }); h.text(0, -4.6, 3.05, 'GREGORIUSHAUS', 0.42, 0x4a3a34, a.z + 7.1 + 0.02); a.ka(B, 0, 0, 2.8, 2.6, 0.14, 0, 1.0, k);
    for (const x of [-6.6, 0, 6.6]) { const q = h.teil(-1.3 + x, 10.6, 6.2, 3.6, 13.5, 15.6, 0, true); q.tief = -11.8; q.wand([[99, c]], [3, 0, 1]); q.dach(MT.ROOF_R, { o: 0.4, g: 0.5, ein: -1, br: 0x6b3a2a }); beF(q, 3, [-0.55, 0.55], 12.3, 0.8, 1.5, fe); }
    for (const s of [2, 3]) { beR(a, s, [-4, 0, 4], [1, 3.85, 6.7, 9.55], 1.05, 1.75, fe); beR(a, s, [-1.6, 1.6], [12.7], 0.95, 1.4, fe); } beR(a, 1, beN(5, -2, 9.8), [3.85, 6.7, 9.55], 1.05, 1.75, fe);
    beR(e, 2, [-3.6, -1.2, 1.2, 3.6], [-1.8, 1.4, 4.6, 7.8], 1.2, 1.7, { k: 0xc9b48c }); for (const y of [1.2, 4.4, 7.6]) beBalkon(e, 2, 0, y, 3.6, 1.3, 0x5a5a5c, { eisen: 1 }); beR(e, 0, [-4.6, -1.6, 1.4, 4.4], [1.4, 4.6, 7.8], 1.2, 1.7, { k: 0xc9b48c }); beR(e, 1, [-1.6, 1.4, 4.4], [4.6, 7.8], 1.2, 1.7, { k: 0xc9b48c });
    const n = mhWand(h.teil(-11.6, -6.6, 6.9, 14.4, 1.1, 1.1)); n.wand([[1.1, 0xe6dcc6]]); beFlach(n, -3.4, 3.4, -7.2, 7.2, 1.1); beF(n, 3, beN(4, -5, 5), -1.6, 1.6, 1.5); const m = h.teil(-1.3, -10.6, 13.6, 5.8, 3.5, 5.1); m.wand([[99, 0xf2e6c4]]); m.dach(MT.ROOF, { o: 0.4, g: 0.2 }); beR(m, 1, beN(5, -5.4, 5.4), [0.6, -2.4], 1.4, 1.6); for (const x of [-7, 4]) h.kamin(x, 7.4, 1, 1.5, 0x9a5a45); h.lights.push([-1.3, 3, 15, 8]);
    return h.fertig();
  },
  // „Haus am Donautal“ (1899): lachsroter Putz, durchbrochene weiße Ortgänge. −z = Bahnhofseite
  wolter11_o() {
    const h = beH(14.5, 21.8, 6.4, 10.4, 0), B = h.B, c = 0xeda27a, k = 0xf4f1e8, fe = { k, kb: 0.13, r: 1 }, a = h.teil(-1.3, -0.4, 11.8, 9.8, 6.4, 10.2), q = h.teil(-2.7, -5.6, 10.6, 5.7, 6.4, 9.2, 0, true), so = [[0.7, 0xb3aa9c, MT.STONE], [99, c]]; a.wand(so); a.dach(MT.ROOF_G, { o: 0.9, g: 1.0, br: k }); q.wand(so, [2, 0, 1]); q.dach(MT.ROOF_G, { o: 0.8, g: 1.0, ein: 1, br: k });
    beR(q, 2, [0], [1.3, 4.0], 1.6, 1.7, { ...fe, n: 3 }); beR(q, 1, [1.6], [1.3, 4.0], 1.0, 1.7, fe); beR(q, 0, [-1.6], [4.0], 1.0, 1.7, fe); q.to(0, -1.7, 1.1, 2.3, k, { y: 0.4, k: c, gl: 1 }); beR(a, 1, [-3.4], [1.3, 4.0], 1.1, 1.7, fe); for (const s of [2, 3]) { beR(a, s, [-2.6, 2.4], [1.3, 4.0], 1.1, 1.7, fe); beF(a, s, [0], 7.0, 1.0, 1.3, fe); } beR(a, 0, [-3.6, 0, 3.6], [1.3, 4.0], 1.1, 1.7, fe);
    for (const [t, s, f] of [[q, 2, 9.2], [a, 2, 10.2], [a, 3, 10.2]]) for (let i = -2; i <= 2; i++) if (i) t.wf(B, s, [[i * 0.55 - 0.28, f - 0.15 - Math.abs(i) * 0.5], [i * 0.55, f - 0.75 - Math.abs(i) * 0.5], [i * 0.55 + 0.28, f - 0.15 - Math.abs(i) * 0.5]], 0.95, k); limbBox(B, q.p(2, 0, 7.6, 0.95), q.p(2, 0, 9.2, 0.95), 0.14, 0.14, k);
    { const t = mhWand(h.teil(5.3, -0.6, 3, 9.6, 4.4, 4.4)); t.wand([[0.7, 0xb3aa9c, MT.STONE], [4.4, c]]); beFlach(t, -1.5, 1.5, -4.8, 4.8, 4.4, 0x5a5f66); beF(t, 2, [-3, 0, 3], 1.3, 1.2, 1.7, fe); } h.kamin(0.6, -0.8, 0.8, 1.5, k); { const v = mhWand(h.teil(-3.7, 7.9, 5.6, 5.6, 1.9, 1.9)); v.wand([[1.9, 0xd9cdbb]]); beFlach(v, -2.8, 2.8, -2.8, 2.8, 1.9); }
    // Scherenzaun
    B.mt(MT.BOARD); for (let i = 0; i < 12; i++) for (const w of [-1, 1]) B.box(0.08, 1.25, 0.05, -6.5 + i * 0.62, -0.1, -12.6, 0x7a6244, 0, 0, w * 0.6); B.mt(MT.PLAIN);
    return h.fertig();
  },
  // Wolterstraße 12 (um 1930): steiles Satteldach, dreieckiger Erker am Straßengiebel (+x)
  wolter12_o() {
    const h = beH(9, 13.5, 1.7, 8.7, 0), B = h.B, c = 0xf0f0ec, k = 0xb9bcbc, a = h.teil(0, 1.3, 9, 10.9, 1.7, 8.7); a.wand([[-3.6, 0xa8aaaa], [99, c]]); a.dach(MT.ROOF_G, { o: 0.4, g: 0.35 }); const fe = { k, kb: 0.08 };
    beF(a, 2, [-3.2, 3.2], -3.2, 1.2, 1.5, fe); beF(a, 2, [-3.4, 3.4], -0.4, 1.2, 1.5, fe); beF(a, 2, [-1.2, 1.2], 2.7, 1.0, 1.4, fe); beF(a, 2, [0], 5.4, 0.8, 1.2, fe); a.to(2, 0.9, 1.2, 2.2, 0xe4e4e0, { y: -3.9, k }); for (let i = 0; i < 3; i++) a.ka(B, 2, 0.9, -4.6 + i * 0.22, 2.2 - i * 0.3, 0.24, 0, 1.4 - i * 0.35, 0x9a9a98);
    { const P = [[4.5, 1.0], [5.6, 0], [4.5, -1.0]]; h.B.mt(MT.PLASTER); for (const [u, w] of [[P[0], P[1]], [P[1], P[2]]]) { h.fl(B, [[u[0], -1, u[1]], [w[0], -1, w[1]], [w[0], 1.8, w[1]], [u[0], 1.8, u[1]]], c); const t = beWand(h, u, w, 1.8); beF(t, 0, [0], -0.3, 0.8, 1.4, fe); } h.fl(B, [[4.5, 1.8, 1.1], [5.7, 1.8, 0], [4.5, 1.8, -1.1]], 0x4a4e54); h.fl(B, [[4.5, -1, -1], [5.6, -1, 0], [4.5, -1, 1]], c); B.mt(MT.PLAIN); }
    beR(a, 0, [-2.6, 2.4], [-0.6], 1.2, 1.4, fe); beK(a, 0, [0], 5, 2.5, 1.5, 4.4, 3, { c: 0x4a4e54, n: 3, m: MT.ROOF_G }); beK(a, 1, [0], 5, 2.5, 1.5, 4.4, 3, { c: 0x4a4e54, n: 3, m: MT.ROOF_G }); beR(a, 3, [-2.5, 2.5], [-0.2, 3], 1.1, 1.4, fe); h.kamin(-2, 1.8, 0.7, 1.3, 0x5a5e62);
    return h.fertig();
  },
  // Villa St. Joseph (um 1910): weißes Erdgeschoss, rot verschindeltes Obergeschoss, zwei runde Ecktürme. +z = Bahnhof
  wolter13_o() {
    const h = beH(22.4, 17, 7.3, 12.6, 0, BE.dunkel), B = h.B, w = BE.weiss, r = 0x96293a, so = [[0.4, 0xc7a898, MT.STONE], [3.9, w], [7.3, r, MT.SCHINDEL]], fe = { k: w, kb: 0.12, r: 3 }, fr = { ...fe, s: w };
    const a = beWalm(h.teil(0, 3, 21.2, 9.5, 7.3, 12.6), 7.3, 12.6, -5.6, 5.6, so, { o: 0.7, k: [10.6, 1.5] }), n = beWalm(h.teil(-8.2, -2, 4.7, 8, 7.3, 11.6), 7.3, 11.8, -0.1, 0.1, so, { o: 0.6, k: [10.2, 0.9] }), m = beWalm(h.teil(6.2, -3.2, 8.7, 9, 7.3, 12.2), 7.3, 12.2, -0.6, 0.6, so, { o: 0.6, k: [10.6, 1.4] });
    for (const t of [a, n, m]) for (let s = 0; s < 4; s++) { t.ka(B, s, 0, 3.85, t.hb(s) * 2 + 0.1, 0.18, 0, 0.12, w); t.ka(B, s, 0, 6.9, t.hb(s) * 2 + 0.2, 0.3, 0, 0.3, w); }
    beF(a, 0, [-5.9, -3.3, 3.3, 5.9], 1.1, 1.3, 2.1, { ...fe, b: 1 }); beF(a, 0, [-5.9, -3.3, 3.3, 5.9], 4.6, 1.05, 1.7, fr); a.to(0, 0, 1.5, 2.6, 0x6b4634, { y: 0.5, k: w, gl: 1, t: 1 }); beF(a, 0, [-0.7, 0.7], 4.6, 0.9, 1.7, fe);
    // zwei Zwerchhäuser mit geschweiften Giebeln
    for (const x of [-4.6, 4.6]) { const y0 = 7.3; B.mt(MT.PLASTER); h.bx(4.4, 2.5, 3.6, x, y0, 6.1, r, MT.SCHINDEL); beSchweif(h, 0, y0 + 2.4, 2.3, [[y0 + 3.7, 1.3]], 1.1, { u: x, at: 7.95, d: 3.4, c: r, k: w }); beF(h, 0, [x - 0.95, x + 0.95], y0 + 0.6, 0.95, 1.5, { ...fe, at: 7.95 }); }
    for (const [x, z] of [[8.9, 6.2], [-9.1, 6.3]]) { B.mt(MT.PLASTER).cyl(2.05, 2.05, 17.6, 14, x, -7, z, w); B.mt(MT.PLAIN); for (const y of [0.4, 3.85, 6.9, 10.3]) B.cyl(2.2, 2.2, 0.24, 14, x, y, z, w); fhHelm(B, [[2.45, 0], [2.3, 0.7], [1.6, 1.7], [0.7, 2.4], [0.06, 3.2]], 14, x, 10.6, z, 0x4a4640); for (const y of [1.2, 4.6, 7.7]) for (let i = 0; i < 4; i++) { const t = (x > 0 ? 1 : -1) * (-0.35 + i * 0.75); B.box(1.0, 1.9, 0.1, x + Math.sin(t) * 2.03, y - 0.1, z + Math.cos(t) * 2.03, 0xe4e1d8, t); h.W.box(0.8, 1.7, 0.1, x + Math.sin(t) * 2.08, y, z + Math.cos(t) * 2.08, PAL.win, t); } }
    beR(m, 2, [-2.6, 0, 2.6], [1.1], 1.15, 2, { ...fe, b: 1 }); beR(m, 2, [-2.6, 0, 2.6], [4.6], 1.05, 1.7, fr); beR(m, 1, [-2.6, 0, 2.6], [1.1, 4.6], 1.05, 1.7, fe); beR(n, 1, [0], [1.1, 4.6], 1.05, 1.7, fe); beR(n, 3, [-2, 1], [1.1, 4.6], 1.05, 1.7, fe); beK(m, 2, [-1.6, 1.6], 1.9, 8.1, 1.7, 3.9, 1.6, { c: r, n: 2, wm: MT.SCHINDEL }); beK(a, 1, [1.2], 2.2, 8.1, 1.7, 4.3, 1.6, { c: r, n: 2, wm: MT.SCHINDEL }); beR(a, 1, [0, 2.4], [1.1, 4.6], 1.05, 1.7, fe);
    for (const [x, z] of [[-2, 3.4], [6, -2.4]]) h.kamin(x, z, 1, 1.4, 0x9a5a45); B.mt(MT.PLAIN); for (let i = 0; i < 9; i++) B.box(0.5, 1.5, 0.5, -11.2 + i * 2.8, -0.6, 10.4, 0xd8d2c4); for (let i = 0; i < 40; i++) B.box(0.14, 0.9, 0.06, -10.8 + i * 0.56, -0.1, 10.4, w); B.box(22.4, 0.1, 0.1, 0, 0.4, 10.4, w); h.lights.push([0, 3, 9, 7]);
    return h.fertig();
  },
  // Wolterstraße 14 (um 1915, Heimatstil): gelber Putz, dunkelrote Läden, rotes Ziegeldach. −z = Wolterstraße
  wolter14_o() {
    const h = beH(16.6, 11.5, 3.2, 8.3, 0), B = h.B, c = 0xf2e7be, la = 0x6e2028, fe = { k: 0xf6f0dc, kb: 0.08, s: la }, a = beWalm(h.teil(2.9, 1.7, 10.7, 8.1, 3.6, 8), 3.6, 8.1, -4, 1.2, [[-0.3, 0xb8a88c, MT.STONE], [3.6, c]], { o: 0.6 }), q = h.teil(-4.3, -1.3, 9, 8, 3.2, 8.3, 0, true); q.wand([[-0.3, 0xb8a88c, MT.STONE], [99, c]]); q.dach(MT.ROOF_R, { o: 0.6, g: 0.5 });
    beR(q, 2, [-2, 2], [0.7], 1.0, 1.4, fe); beR(q, 2, [-1, 1], [3.7], 0.95, 1.3, fe); beR(q, 3, [-2, 2], [0.7], 1.0, 1.4, fe); beR(q, 3, [0], [3.7], 0.95, 1.3, fe); beR(q, 1, [-1.6, 1.6], [0.7], 1.0, 1.4, fe); beR(a, 1, [-3.4, 0.4], [0.7], 1.0, 1.4, fe); beR(a, 2, [-2, 1.4], [0.7], 1.0, 1.4, fe); beR(a, 0, [-2.4, 0.6, 3.6], [0.7], 1.0, 1.4, fe); a.ka(B, 1, -1.4, -0.4, 2.2, 3.6, 0, 0.55, c); beF(a, 1, [-1.4], 0.9, 1.6, 1.4, { n: 3, k: null, at: a.z + 0.55 }); beG(h.teil(2.9, 1.7, 9, 8.1, 3.6, 8), 1, [-1.8, 1.2], 1.8, 4.7, 1.0, { c }); h.kamin(-3.4, 0.4, 0.7, 1.3, 0x9a5a45); h.kamin(2, 2.2, 0.7, 1.2, 0x9a5a45);
    for (let i = 0; i < 6; i++) h.bx(2.6, 1.7, 0.7, -7 + i * 2.7, -2.6, -7.6, i % 2 ? 0xb9ad98 : 0xa89c86, MT.STONE);
    return h.fertig();
  },
  // Bahnhof Beuron (1889/90): Kalksteinquader, verschindelte Obergeschosse, blaue Läden, Güterschuppen. +z = Gleise
  bahnhof_o() {
    const h = beH(41.9, 14, 9.4, 12.5, 0), B = h.B, st = 0xd6b9a6, sch = 0xdccbc8, sd = 0x9c5a4a, bl = BO.blau, a = h.teil(-4.15, -1.95, 14.3, 10.1, 9.4, 12.4), mats = [[-0.2, 0xb9a48f, MT.STONE], [3.5, st, MT.STONE], [99, sch, MT.SCHINDEL]]; a.wand(mats); a.dach(MT.ROOF_R, { o: 1.4, g: 1.5, br: 0x7a6a5c });
    for (let s = 0; s < 4; s++) { const b = a.hb(s); a.ka(B, s, 0, 3.45, b * 2 + 0.2, 0.2, 0, 0.14, sd); a.ka(B, s, 0, 6.65, b * 2 + 0.2, 0.22, 0, 0.12, 0x5f7486); const us = s < 2 ? [-5, -1.7, 1.7, 5] : [-3, 0, 3]; for (const u of us) { a.wf(B, s, a.bogen(u, -0.1, 1.75, 3.05, 1), 0.05, sd); if ((s < 2 ? Math.abs(u) < 2 : u === 0)) a.to(s, u, 1.3, 2.8, 0x5a3626, { y: -0.1, b: 1, k: st, gl: 1, t: 1 }); else beF(a, s, [u], 0.8, 1.15, 1.95, { k: st, kb: 0.1, b: 1 }); } beF(a, s, us, 4.2, 0.9, 1.6, { k: 0x7d8f9e, kb: 0.1, s: bl }); beF(a, s, s < 2 ? us : [-2.6, 2.6], 7.2, 0.8, 1.1, { k: 0x7d8f9e, kb: 0.1 }); if (s > 1) { beF(a, s, [0], 7.2, 1.6, 1.5, { k: bl, kb: 0.12, n: 3 }); a.ka(B, s, 0, 6.0, 3.2, 0.6, 0.1, 0.18, 0xf0ece2); a.text(s, -1.05, 6.12, 'BEURON', 0.38, 0x23211f, a.hb(2) * 0 + a.x + 0.13); for (const u of [-3.8, 0, 3.8]) limbBox(B, a.p(s, u, 10.6 - Math.abs(u) * 0.5, 0.05), a.p(s, u, 11.9 - Math.abs(u) * 0.55, 1.4), 0.15, 0.15, 0x7a6a5c); } }
    // Güterschuppen (senkrecht verbrettert) mit Rampe, Bahnsteigdach
    const g = h.teil(11.9, -2, 18, 8, 3.6, 4.7); g.wand([[-0.3, 0xb9a48f, MT.STONE], [99, 0xcbb898, MT.BOARD]]); g.dach(MT.ROOF_G, { o: 1.4, g: 0.8, br: 0x7a6a5c }); for (const s of [0, 1]) { for (const u of [-5.4, 0.6]) { B.mt(MT.BOARD); g.ka(B, s, u, 0, 2.4, 2.5, 0, 0.1, 0x8a7452); g.ba(s, [u - 1.1, 0.1], [u + 1.1, 2.4], 0.14, 0x6b5a40, 0.13); B.mt(MT.PLAIN); } beF(g, s, [-2.4, 4, 6.8], 1.5, 0.9, 1.1, { k: 0x8a7452 }); g.ka(B, s, 0, -0.4, 17.6, 0.35, 0, 1.2, 0x8f8778); }
    B.mt(MT.METAL); h.fl(B, [[-20.9, 2.9, 7], [10.9, 2.9, 7], [10.9, 3.4, 3], [-20.9, 3.4, 3]], 0xb9bcbc); h.fl(B, [[10.9, 2.82, 7], [-20.9, 2.82, 7], [-20.9, 3.32, 3], [10.9, 3.32, 3]], 0xd9d6cc); B.mt(MT.PLAIN); for (let i = 0; i < 9; i++) { B.box(0.16, 4, 0.16, -20.4 + i * 3.85, -1, 6.4, 0x55606a); B.tube([[-20.4 + i * 3.85, 2, 6.4], [-20.4 + i * 3.85, 2.95, 5.2]], 0.06, 0x55606a, 4); } h.R.mt(MT.SNOW); h.fl(h.R, [[-20.8, 2.96, 6.9], [10.8, 2.96, 6.9], [10.8, 3.46, 3.1], [-20.8, 3.46, 3.1]], PAL.snow); h.R.mt(MT.PLAIN);
    h.kamin(-7, -2.4, 0.8, 1.2, 0x9a5a45); h.kamin(0, -1.4, 0.8, 1.2, 0x9a5a45); h.lights.push([-16, 2.6, 5, 8], [-4, 2.6, 5, 8], [7, 2.6, 5, 8], [-4, 3, -8.4, 7]);
    return h.fertig();
  },
  // Ehem. Aborthäuschen am Bahnhof: Bretterwände, Walmdach
  bahnwc_o() { const h = beH(14.6, 5.2, 3.2, 4.8, 0); beWalm(h, 3.2, 4.8, -5.4, 5.4, [[0.3, 0xb9a48f, MT.STONE], [3.2, 0xd6c4a2, MT.BOARD]], { o: 0.7 }); beF(h, 0, [-5.6, 5.6], 1.6, 0.8, 0.9, { k: 0x8a7452 }); for (const u of [-3.2, 3.2]) h.to(0, u, 1.0, 2.1, 0x6b5a40, { k: 0x8a7452, y: 0.1 }); beF(h, 1, [-5, -1.6, 1.6, 5], 1.6, 0.8, 0.9, { k: 0x8a7452 }); return h.fertig(); },
  // Fürstin-Katharina-Straße 2 (Pilgerheim um 1900): Krüppelwalm, spitzer Eckerker im Südosten
  fk2_o() {
    const h = beH(22.3, 12.2, 8.4, 12.8, 0, BE.dunkel), B = h.B, c = 0xf6eac0, fe = { k: 0xe6d8b0, kb: 0.1, r: 3 }, a = h.teil(-0.25, 0.2, 21.7, 10.1, 7.6, 12.8); beDach(a, [[5.05, 7.6], [0, 12.8]], { o: 0.8, g: 0.7, k: [10.9, 1.9] }); a.wand([[0.2, 0xb8a88c, MT.STONE], [99, c]]); for (const s of [0, 1]) { beR(a, s, beN(7, -9, 9), [1.1, 4.5], 1.0, 1.6, fe); beK(a, s, [0], 9, 8.4, 1.2, 4.1, 2.4, { c: 0xe9ddb6, n: 6 }); }
    for (const s of [2, 3]) { beR(a, s, [-3, 0, 3], [1.1, 4.5], 1.0, 1.6, fe); beR(a, s, [-1.3, 1.3], [8.0], 0.95, 1.4, fe); } B.mt(MT.PLASTER).cyl(1.15, 1.15, 5.6, 8, 10.4, 3.3, 5.1, c, 0, 0, 0.39); B.cyl(1.15, 0.3, 1.2, 8, 10.4, 2.1, 5.1, 0xe6d8b0, 0, 0, 0.39); B.mt(MT.PLAIN); fhHelm(B, [[1.55, 0], [1.1, 0.8], [0.6, 2.2], [0.05, 4.4]], 8, 10.4, 8.9, 5.1, 0x4a4038); for (const t of [0.2, 1.0, 1.8]) h.W.box(0.6, 1.5, 0.1, 10.4 + Math.sin(t) * 1.13, 4.8, 5.1 + Math.cos(t) * 1.13, PAL.win, t); h.kamin(-5, 0.4, 0.8, 1.3, 0x9a5a45); h.kamin(5, 0.4, 0.8, 1.3, 0x9a5a45); { const t = mhWand(h.teil(-4.9, -5.4, 2.6, 1.3, 7.6, 7.6)); t.wand([[7.6, c]]); beFlach(t, -1.3, 1.3, -0.65, 0.65, 7.6, 0x6b5a50); beF(t, 1, [0], 4.6, 1.2, 1.5, fe); }
    return h.fertig();
  },
  // Fürstin-Katharina-Straße 4: hohes Mansardwalmdach, Efeu an der Fassade. −z = Straße
  fk4_o() { const h = beH(14.1, 10.4, 6.7, 11.3, 0, BE.alt), B = h.B, c = 0xe9ddc6, fe = { k: 0xb0705c, kb: 0.1, r: 3 }; beWalm(h, 6.7, 11.3, -2.9, 2.9, [[0.5, 0xb98d80, MT.STONE], [6.7, c]], { o: 0.9 }); for (const s of [0, 1]) beR(h, s, [-5, -1.7, 1.7, 5], [1.2, 4.2], 1.05, 1.7, fe); for (const s of [2, 3]) beR(h, s, [-3, 0, 3], [1.2, 4.2], 1.05, 1.7, fe); beG(h, 1, [-2.6, 2.6], 1.8, 8.0, 1.2, { c: 0x6b4a3c }); beG(h, 0, [-2.6, 2.6], 1.8, 8.0, 1.2, { c: 0x6b4a3c }); for (const [u, y, w, hh] of [[6.0, 0.4, 1.4, 5.8], [3.4, 2.9, 2.2, 0.8], [0, 3.1, 1.4, 0.7], [-3.4, 2.8, 1.4, 1], [4.4, 5.9, 3.4, 0.6]]) h.ka(B, 1, u, y, w, hh, 0, 0.12, 0x6a6a32); for (const x of [-2.4, 2.8]) h.kamin(x, 0.5, 0.8, 1.3, 0x9a5a45); return h.fertig(); },
  // Fürstin-Katharina-Straße 6 (um 1915, Heimatstil): Giebel nach Westen (−x) mit rundem Eckerker, dunkelgrüne Läden
  fk6_o() { const h = beH(11.5, 9.7, 4.1, 10.8, 0, BE.wein), B = h.B, c = 0xf3ebce, fe = { k: 0xf3ebce, kb: 0.05, s: BO.dgruen }, a = h.teil(0.4, -0.1, 10.6, 9.4, 4.1, 10.8); beDach(a, [[4.7, 4.1], [3.6, 5.2], [0, 10.8]], { o: 0.8, g: 0.6, br: 0xe9e0c8 }); a.wand([[0.2, 0xb3a893, MT.STONE], [99, c]]); beR(a, 3, [-2.6], [0.9], 1.1, 1.5, fe); beR(a, 3, [-1.4, 1.4], [4.6], 1.0, 1.4, fe); beF(a, 3, [0], 7.8, 0.7, 0.9, fe); beR(a, 2, [-2.4, 2.4], [0.9], 1.1, 1.5, fe); beR(a, 2, [-1.4, 1.4], [4.6], 1.0, 1.4, fe); beR(a, 1, [-3, 0, 3], [0.9], 1.05, 1.4, fe); beR(a, 0, [-1, 2.6], [0.9], 1.05, 1.4, fe); B.mt(MT.PLASTER).cyl(1.5, 1.5, 5.4, 10, -4.9, -2.2, 2.6, c); B.mt(MT.PLAIN); fhHelm(B, [[1.85, 0], [1.4, 0.5], [0.1, 1.6]], 10, -4.9, 3.2, 2.6, 0x7a3a34); for (const t of [-2.4, -1.57, -0.7]) h.W.box(0.8, 1.3, 0.1, -4.9 + Math.sin(t) * 1.47, 1.0, 2.6 + Math.cos(t) * 1.47, PAL.win, t); beG(a, 1, [0], 2.4, 5.8, 1.1, { c }); h.kamin(1, 0.5, 0.7, 1.2, 0x9a5a45); h.kamin(3.4, 0.5, 0.7, 1.2, 0x9a5a45); return h.fertig(); },
  // Donaustraße 3: steiles Satteldach, geputzte Eckquader. −x = Giebel zur Bahn
  donau3_o() { const h = beH(10.5, 9.5, 6.5, 12.6, 0), c = 0xf1ecdf, fe = { k: 0xd8d0bf, kb: 0.1, s: 0x6b4a38 }, a = h.teil(-0.3, 0, 9.6, 9.4, 6.5, 12.6); a.wand([[0.2, 0xa89c8a, MT.STONE], [99, c]]); a.dach(MT.ROOF, { o: 0.7, g: 0.5 }); for (const s of [2, 3]) { beR(a, s, [-2.7, 2.7], [1.0, 4.0], 1.05, 1.6, fe); beR(a, s, [-1.3, 1.3], [7.2], 0.9, 1.3, { ...fe, s: null }); beF(a, s, [0], 9.8, 0.6, 0.8, { k: 0xd8d0bf }); beEck(a, s, 0.3, 6.4, 0xdfd8c6, { h: 0.6 }); } for (const s of [0, 1]) { beR(a, s, [-2.6, 2.4], [1.0, 4.0], 1.05, 1.6, fe); beG(a, s, [0], 1.8, 7.6, 1.1, { c, m: MT.ROOF }); } h.kamin(1, 0.6, 0.7, 1.2, 0x9a5a45); { const v = mhWand(h.teil(-1.6, -5.3, 2.4, 1.8, 2.8, 2.8)); v.wand([[2.8, 0x5a4a3c, MT.BOARD]]); beFlach(v, -1.2, 1.2, -0.9, 0.9, 2.8); } return h.fertig(); },
  // Donaustraße 5 (Gästehaus Schönwälder): flaches Walmdach, breite Fenster
  donau5_o() { const h = beH(16.4, 12.1, 5.5, 8.8, 0, BE.dunkel), c = 0xf4f3ee, fe = { k: null, n: 3, r: 2 }, a = beWalm(h.teil(0.7, 0, 15, 12, 5.5, 8.8), 5.5, 8.8, -1.4, 1.4, [[0.1, 0xb0aaa0], [5.5, c]], { o: 1.0 }); for (const s of [0, 1]) beR(a, s, [-5.2, -1.6, 2, 5.4], [0.7, 3.4], 1.7, 1.3, fe); for (const s of [2, 3]) beR(a, s, [-3.6, 0, 3.6], [0.7, 3.4], 1.7, 1.3, fe); beK(a, 0, [-0.6], 5, 7.0, 1.5, 3.4, 3, { c: 0x5a5048, n: 3, m: MT.METAL }); beBalkon(a, 3, 1.2, 3.1, 7, 1.7, 0xd8d8d4, { eisen: 1, pl: c }); h.kamin(2.6, 0.8, 0.8, 1.1, 0x6b625a); return h.fertig(); },
  // Donaustraße 13/15 (Doppelhaus): apricotfarbenes Erdgeschoss, rotbraun verschindelte Krüppelwalmgiebel, grüne Läden
  donau13_o() { const h = beH(18.6, 12, 4.4, 10, 0, BE.alt), B = h.B, c = 0xe9bd96, r = 0x6e2c28, fe = { k: 0xf0d8bc, kb: 0.08, s: BO.gruen }, a = h.teil(0, -0.1, 18.4, 9, 3.9, 10); beDach(a, [[4.5, 3.9], [3.3, 7.4], [0, 10]], { o: 0.6, g: 0.5, k: [8.5, 1.6] }); a.wand([[0.3, 0x9a6a58, MT.STONE], [3.8, c], [99, r, MT.SCHINDEL]]); for (const s of [2, 3]) { beR(a, s, [-2.4, 0, 2.4], [1.2], 1.0, 1.5, fe); beR(a, s, [-1.4, 1.4], [4.7], 1.0, 1.4, fe); a.ka(B, s, 0, 3.75, 9.1, 0.2, 0, 0.2, 0x5a2420); } for (const s of [0, 1]) { beR(a, s, [-7.4, -4.6, -1.8, 1.8, 4.6, 7.4], [1.2], 1.0, 1.5, fe); beK(a, s, [-5, 5], 3.4, 4.6, 1.8, 4.1, 1.6, { c: r, n: 2, wm: MT.SCHINDEL, s: BO.gruen }); } h.kamin(0, 0.6, 1.2, 1.4, 0x9a5a45); { const v = mhWand(h.teil(5, 5.2, 7.4, 2.8, 3.0, 3.0)); v.wand([[3, 0xe9bd96]]); beFlach(v, -3.7, 3.7, -1.4, 1.4, 3, 0x8a4a34); beF(v, 0, [-2, 0.6, 2.6], 1.0, 1.0, 1.4, fe); } return h.fertig(); },
  // Anselm-Schott-Weg 6 (um 1925): geschwungenes Mansarddach, hellgrün verschindelte Giebel. −x = Norden
  as6_o() { const h = beH(11.3, 11.9, 4.6, 9.5, 0, BE.alt), B = h.B, c = 0xf3f2ec, g = 0xa9bf9f, fe = { k: 0xd6e0cf, kb: 0.09 }, a = h.teil(-0.9, 0, 9.4, 8.6, 3.9, 9.5); beDach(a, [[4.3, 3.9], [3.7, 5.2], [2.6, 7.2], [0, 9.5]], { o: 0.9, g: 0.8, br: 0xe9e6dc }); a.wand([[0.4, 0x8a9384], [4.0, c], [99, g, MT.SCHINDEL]]); for (const s of [2, 3]) { beR(a, s, [-2.4, 2.2], [1.1], 1.2, 1.5, fe); beR(a, s, [-1.1, 1.1], [4.7], 0.9, 1.3, fe); beF(a, s, [0], 7.3, 0.6, 0.8, fe); } for (const s of [0, 1]) { beR(a, s, [-2.6, 0.2, 2.8], [1.1], 1.1, 1.5, fe); beK(a, s, [0], 2.6, 5.1, 1.5, 3.4, 1.8, { c: g, n: 2, wm: MT.SCHINDEL }); } a.to(3, 0, 1.1, 2.2, 0x7a4a34, { k: 0xd6e0cf, y: 0.5 }); for (let i = 0; i < 4; i++) a.ka(B, 3, 0, -1.2 + i * 0.4, 1.8, 0.42, 0, 2.4 - i * 0.5, 0x8a8f86); { const v = mhWand(h.teil(4.6, -3, 1.9, 5.6, 3.2, 3.2)); v.wand([[3.2, c]]); beFlach(v, -0.95, 0.95, -2.8, 2.8, 3.2, 0x7a5a4a); beF(v, 2, [-1.4, 1.4], 1.2, 1.2, 1.3, fe); } h.kamin(0.6, 0.5, 0.8, 1.4, 0x6a6258); h.kamin(-2, 0.5, 0.7, 1.2, 0x6a6258); return h.fertig(); },
  // Anselm-Schott-Weg 10 (um 1930): großes Walmdach, Rundbogentür aus Werkstein nach Norden (−z)
  as10_o() { const h = beH(13.7, 8.7, 3.4, 8.9, 0, BE.alt), c = 0xf5f3ec, fe = { k: 0xe0d8c8, kb: 0.1 }; beWalm(h, 3.4, 8.9, -3.4, 3.4, [[0.2, 0xb0a48f, MT.STONE], [3.4, c]], { o: 0.8 }); h.to(1, 3.2, 1.2, 2.3, 0x4a3226, { b: 1, k: 0xb8a27a, y: 0 }); beF(h, 1, [-4.6], 0.9, 1.3, 1.4, fe); beF(h, 1, [0, 1.4], 1.3, 0.7, 0.8, { ...fe, n: 3 }); beR(h, 0, [-4.4, -1.4, 1.6, 4.6], [0.9], 1.2, 1.4, fe); beR(h, 2, [-2, 2], [0.9], 1.2, 1.4, fe); beR(h, 3, [-2, 2], [0.9], 1.2, 1.4, fe); beG(h, 1, [2.2], 2.2, 4.7, 1.0, { c: 0xe4ddcc }); beG(h, 0, [0], 3, 4.7, 1.0, { c: 0xe4ddcc }); h.kamin(1.6, 0.5, 0.8, 1.3, 0x5a5650); return h.fertig(); },
  // Anselm-Schott-Weg 12 (Mehrfamilienhaus an der Donau): Walmdach, Balkon auf Säulen im Norden (+x)
  as12_o() { const h = beH(9.3, 9.8, 7.4, 11.9, 0.3, BE.dunkel), B = h.B, c = 0xf1ecdc, fe = { k: 0xdcd4c0, kb: 0.1, s: 0xe4dcc8 }, a = beWalm(h.teil(0, 0.3, 9.3, 9.2, 7.4, 11.9), 7.4, 11.9, -1, 1, [[0.3, 0xb0a48f, MT.STONE], [7.4, c]], { o: 0.9 }); for (let s = 0; s < 4; s++) beR(a, s, [-2.8, 0, 2.8].filter((u) => s !== 2 || u), [1.0, 4.2], 1.0, 1.6, fe); beBalkon(a, 2, 0, 3.6, 5.6, 1.9, 0xe9e6dc, { eisen: 1, pl: c }); for (const u of [-2.5, 2.5]) B.cyl(0.17, 0.2, 5.4, 8, 6.3, -2, 0.3 + u, 0xf4f1e6); a.to(2, 0, 1.1, 2.3, 0x7a3a28, { k: 0xdcd4c0, y: 0.1 }); a.to(2, 0, 1.1, 2.1, 0xf4f3ee, { k: 0xdcd4c0, y: 3.8, gl: 1 }); beG(a, 0, [0], 1.8, 8.5, 1.0, { c: 0x7a5a48 }); h.kamin(0.6, 0.8, 0.8, 1.3, 0x9a5a45); return h.fertig(); },
  // Villa Hubertus (1906/07, fürstliche Oberförsterei): mächtiges Dach, verschindelte Giebel, Loggia. −z = Buchheimer Straße
  hubertus_o() {
    const h = beH(17.1, 16.1, 5.6, 14.3, 2.45, BE.alt), B = h.B, c = 0xf0e0b2, r = 0x8a5236, w = 0xf4f1e6, fe = { k: 0xd6c69a, kb: 0.1, r: 3 }, a = h.teil(0, 1.5, 17, 12.9, [5.6, 8.5], 14.3, 0.95); a.wand([[-0.2, 0xb8a27a, MT.STONE], [4.6, c], [99, r, MT.SCHINDEL]]); a.dach(MT.ROOF_R, { o: 0.8, g: 0.8, br: 0x7a4630 });
    for (const s of [2, 3]) { beR(a, s, [-3.6, 0, 3.6], [1.0], 1.2, 1.7, { ...fe, b: 1 }); beR(a, s, [-3.4, -1.1, 1.1, 3.4], [5.4], 1.0, 1.5, { k: w }); beR(a, s, [-1.5, 0.4], [9.0], 1.0, 1.4, { k: w }); a.ka(B, s, 0, 4.5, 13, 0.25, 0, 0.3, 0x7a4630); a.ka(B, s, -0.4, 8.2, 8, 0.25, 0, 0.3, 0x7a4630); } beR(a, 0, [-6, -2, 2, 6], [1.0, 5.4], 1.1, 1.6, { k: w });
    // Mittelrisalit mit rundem Giebelbogen und Loggia
    const q = h.teil(-1.3, -3.2, 9.4, 6, 6.6, 9.6, 0, true); q.wand([[-0.2, 0xb8a27a, MT.STONE], [3.7, c], [99, r, MT.SCHINDEL]], [2, 0, 1]); q.dach(MT.ROOF_R, { o: 0.7, g: 0.9, ein: 1, br: 0x7a4630 }); beF(q, 2, [0], 4.6, 3.4, 1.7, { k: w, n: 5, r: 2 }); q.wf(B, 2, Array.from({ length: 11 }, (_, i) => [Math.cos(i * Math.PI / 10) * 2.6, 6.5 + Math.sin(i * Math.PI / 10) * 1.7]), 0.06, 0xb08a5c); q.ka(B, 2, 0, 0.0, 4.4, 2.8, -0.1, 0.05, 0x3a2f28); for (const u of [-2.2, -0.75, 0.75, 2.2]) q.ka(B, 2, u, 0, 0.3, 2.9, 0, 0.3, 0xe6d6a8); q.ka(B, 2, 0, 0.9, 4.6, 0.12, 0.05, 0.3, w); for (let i = 0; i < 12; i++) q.ka(B, 2, -2 + i * 0.37, 0.1, 0.12, 0.8, 0.1, 0.24, w); q.ka(B, 2, 0, 2.8, 5, 0.5, 0, 0.3, c);
    beR(a, 1, [6.2, -4.4, -6.6], [1.0], 1.15, 1.8, { ...fe, b: 1 }); beG(a, 1, [-5.2, 6], 2, 6.9, 1.2, { c: r }); h.kamin(3.4, 0.6, 1.0, 3.6, 0xf0ead8); h.kamin(-5, 2, 0.9, 1.6, 0x9a5a45);
    return h.fertig();
  },
  // Ehem. Kurhotel Waldeck (bis 1908): Giebelrisalit und vieleckiger Eckturm, rote Sandsteingewände. +z = Buchheimer Straße
  waldeck_o() {
    const h = beH(22.4, 18.1, 9.4, 14.6, 0), B = h.B, c = 0xf4f0e8, k = 0xa65a48, fe = { k, kb: 0.16, r: 3 }, a = h.teil(0, 1, 21.4, 12.2, 9.4, 14.3), q = h.teil(-5.3, 2.2, 13.6, 11.4, 8.8, 14.8, 0, true), so = [[0.3, 0xa98a7c, MT.STONE], [99, c]]; a.wand(so); a.dach(MT.ROOF_R, { o: 0.8, g: 0.6, br: k }); beDach(q, [[5.7, 8.8], [4.6, 11.2], [0, 14.8]], { o: 0.7, g: 0.8, ein: -1, br: k }); q.wand(so, [3, 0, 1]);
    beR(q, 3, [-3.6, -1.2, 1.2, 3.6], [1.0, 4.2, 7.3], 1.05, 1.9, fe); beR(q, 3, [-1.2, 1.2], [10.5], 0.95, 1.5, fe); q.ka(B, 3, 0, 3.8, 11.4, 0.22, 0, 0.14, k); beBalkon(q, 3, 0, 4.0, 4.6, 1.3, k, { pl: k });
    beR(a, 0, [2.4, 5, 7.6], [1.0, 4.2, 7.0], 1.05, 1.8, fe); a.to(0, 5, 1.6, 2.6, 0x5a3a2c, { k, y: 0.1, gl: 1, t: 1 }); beG(a, 0, [2.8, 4.9, 7], 2.0, 10.4, 1.2, { c: 0x5a7a86, md: 0.4 }); for (const s of [2, 3]) { beR(a, s, [-4, -1.3, 1.3, 4], [1.0, 4.2, 7.0], 1.05, 1.8, fe); beR(a, s, [-1.4, 1.4], [10.3], 0.95, 1.4, fe); } beR(a, 1, beN(7, -9, 9), [1.0, 4.2, 7.0], 1.05, 1.8, fe);
    { const x = 9.9, z = 5.9, r = 2.5; B.mt(MT.STONE).cyl(r + 0.1, r + 0.2, 8, 8, x, -7, z, 0xa98a7c, 0, 0, 0.39); B.mt(MT.PLASTER).cyl(r, r, 9.4, 8, x, 1, z, c, 0, 0, 0.39); B.mt(MT.PLAIN); for (const y of [3.8, 6.9, 10.1]) B.cyl(r + 0.2, r + 0.2, 0.25, 8, x, y, z, k, 0, 0, 0.39); fhHelm(B, [[2.95, 0], [2.6, 0.7], [1.5, 1.9], [0.1, 3.6]], 8, x, 10.35, z, 0x9a4632); for (const y of [1.3, 4.5, 7.6]) for (let i = 0; i < 5; i++) { const t = -0.8 + i * Math.PI / 4; B.box(1.3, 2.0, 0.1, x + Math.sin(t) * (r * 0.925), y - 0.15, z + Math.cos(t) * (r * 0.925), k, t); h.W.box(1.0, 1.7, 0.1, x + Math.sin(t) * (r * 0.95), y, z + Math.cos(t) * (r * 0.95), PAL.win, t); } }
    for (const x of [-2, 6]) h.kamin(x, 0, 1, 1.5, 0x9a5a45); h.lights.push([5, 3, 8.4, 7]);
    return h.fertig();
  },
  // Buchheimer Straße 6: weiß verschindelt, steiles dunkles Dach, Erker an der Südostecke. −x = Giebel zur Straße
  buchh6_o() { const h = beH(11.9, 13.5, 5.2, 11.6, 0.4), B = h.B, c = 0xf2f1ec, la = 0x8a9a92, fe = { k: 0xdedcd2, kb: 0.08, s: la }, a = h.teil(-0.4, 0.45, 11.2, 10.9, 5.2, 11.6); beDach(a, [[5.45, 5.2], [4.2, 6.3], [0, 11.6]], { o: 0.8, g: 0.7, m: MT.ROOF_G }); a.wand([[0.3, 0x9a948a, MT.STONE], [3.4, c], [99, c, MT.SCHINDEL]]); for (const s of [2, 3]) { beR(a, s, [-3.2, 0, 3.2], [1.0], 1.05, 1.5, fe); beR(a, s, [-1.6, 1.6], [4.5], 1.05, 1.4, fe); beR(a, s, [-0.5, 0.5], [7.8], 0.7, 1.0, { ...fe, s: null }); a.ka(B, s, 0, 3.4, 10.9, 0.18, 0, 0.18, 0xe0ded4); } for (const s of [0, 1]) { beR(a, s, [-3.6, 0, 3.4], [1.0], 1.05, 1.5, fe); beG(a, s, [0], 2.2, 7.0, 1.2, { c, m: MT.ROOF_G }); } B.mt(MT.PLASTER).cyl(1.35, 1.35, 7.4, 8, 4.7, -4, 5.6, c, 0, 0, 0.39); B.mt(MT.PLAIN); fhHelm(B, [[1.7, 0], [1.2, 0.6], [0.1, 1.8]], 8, 4.7, 3.4, 5.6, 0x3e434a); for (const t of [0, 0.8, 1.6]) h.W.box(0.7, 1.4, 0.1, 4.7 + Math.sin(t) * 1.27, 1.1, 5.6 + Math.cos(t) * 1.27, PAL.win, t); h.kamin(-1, 1, 0.7, 1.3, 0x9a5a45); h.kamin(2, 1, 0.7, 1.2, 0x9a5a45); return h.fertig(); },
  // Ökonomiegebäude (erstes Drittel 20. Jh.): dunkle Bretterscheune mit hohem Zwerchhaus
  scheuer_o() { const h = beH(47.4, 13.2, 3.6, 6.5, 0), B = h.B, c = 0x5e5148; beWalm(h.teil(0, 0, 46.6, 12.2, 3.6, 6.6), 3.6, 6.6, -17.5, 20, [[3.6, c, MT.BOARD]], { o: 0.6, m: MT.ROOF_G }); for (const x of [-9, 9]) { const q = h.teil(x, 0, 13.4, 6, 4.8, 8, 0, true); q.wand([[99, c, MT.BOARD]], [2, 3]); q.dach(MT.ROOF_G, { o: 0.5, g: 0.5 }); for (const s of [2, 3]) { B.mt(MT.BOARD); q.ka(B, s, 0, -0.4, 3.6, 3.8, 0, 0.12, 0x4c4038); q.ba(s, [-1.7, -0.2], [1.7, 3.3], 0.18, 0x3c322c, 0.15); q.ba(s, [0, -0.3], [0, 3.4], 0.1, 0x2c2420, 0.16); B.mt(MT.PLAIN); } } return h.fertig(); },
  // Feuerwehrhaus Beuron
  feuerw_o() { const h = beH(16.8, 12.3, 4.8, 8.3, 0, BE.alt), B = h.B, c = 0xf1ece0; h.wand([[0.2, 0xb0a99c], [99, c]]); h.dach(MT.ROOF_R, { o: 0.7, g: 0.7 }); for (const u of [-5, -0.8]) { h.ka(B, 0, u, -0.6, 3.7, 3.9, 0, 0.05, 0xe4ded0); h.ka(B, 0, u, -0.6, 3.4, 3.7, 0.05, 0.1, 0xb3282a); beF(h, 0, [u], 1.6, 2.8, 0.7, { k: null, n: 4, r: 1, si: 0, at: h.z + 0.05 }); } h.text(0, -5.4, 3.75, 'FEUERWEHR', 0.5, 0xb3282a); beF(h, 0, [4.2, 6.6], 1.0, 1.3, 1.3); beR(h, 1, beN(4, -6, 6), [1.0], 1.3, 1.3); for (const s of [2, 3]) { beR(h, s, [-3, 0, 3], [1.0], 1.3, 1.3); beR(h, s, [-1.2, 1.2], [5.2], 1.0, 1.2); } h.lights.push([-3, 3.8, 7.6, 7]); return h.fertig(); },
  // Forsthaus an der Holzbrücke: Bruchsteinsockel, dunkel verschindelter Giebel mit Krüppelwalm (+x = Süden, Blick zur Donau)
  forst_o() {
    const h = beH(11.9, 13.6, 4.8, 11.5, 0, 0xd0a890), B = h.B, c = 0xeed79c, r = 0x6b3a26, g = 0x6a7040, a = h.teil(0, -0.7, 11.8, 12.2, 4.8, 11.4); a.v = -2.2 + 0.0; a.v = 0; beDach(a, [[6.1, 2.6], [5.3, 4.2], [0, 11.4]], { o: 0.7, g: 0.8, k: [9.7, 1.5], br: 0x8a5a3a }); a.wand([[-0.4, 0xd9bf86, MT.STONE], [2.7, c], [99, r, MT.SCHINDEL]]);
    for (const s of [2, 3]) { beF(a, s, [-1.2], -2.2, 1.7, 1.2, { k: 0xc9ae78, b: 1, n: 3, r: 2, si: 0 }); beF(a, s, [2.4], -2.2, 1.0, 1.2, { k: 0xc9ae78 }); beF(a, s, [-1.2], 0.5, 1.5, 1.7, { k: 0xf0e6c4, s: g }); beF(a, s, [3.2], 0.5, 1.1, 1.6, { k: 0xf0e6c4, s: g }); a.ka(B, s, 0, 2.7, 11, 0.35, 0, 0.35, 0x7a4630); beF(a, s, [-0.9, 0, 0.9], 3.6, 0.75, 1.7, { k: 0xf4f1e6, r: 1 }); beF(a, s, [-3.2, 3.2], 3.6, 0.75, 1.4, { k: 0xf4f1e6 }); a.ka(B, s, 0, 6.4, 7, 0.3, 0, 0.4, 0x7a4630); beF(a, s, [-0.9, 0, 0.9], 7.2, 0.8, 1.1, { k: 0xf4f1e6, r: 1 }); }
    beR(a, 0, [-3.4, 0, 3.4], [0.3], 1.1, 1.6, { k: 0xf0e6c4, s: g }); beR(a, 1, [-3.4, 0, 3.4], [0.3], 1.1, 1.6, { k: 0xf0e6c4, s: g }); beG(a, 0, [0], 2.6, 5.4, 1.3, { c: r }); beG(a, 1, [0], 2.6, 5.4, 1.3, { c: r }); { const t = mhWand(h.teil(3.6, 6.1, 4.4, 1.6, 4.6, 4.6)); t.wand([[-0.4, 0xd9bf86, MT.STONE], [4.6, r, MT.SCHINDEL]]); beFlach(t, -2.2, 2.2, -0.8, 0.8, 4.6, 0x7a4630); beF(t, 0, [-1, 0, 1], 1.0, 0.8, 1.6, { k: 0xf4f1e6 }); } h.kamin(2, -1.2, 0.8, 1.8, 0xb09a78); h.kamin(-2, -1.2, 0.8, 1.6, 0xb09a78);
    return h.fertig();
  },
  // Gedeckte Holzbrücke über die Donau: verschindelte Wände, rotes Dach, ein Pfeiler im Fluss (Nullhöhe = Fahrbahn 611,2 m)
  bruecke_o() {
    const h = beH(46, 5.6, 3.6, 6.2, 0, BE.alt), B = h.B, sch = 0xb79a62; h.tief = -0.3; h.wand([[99, sch, MT.SCHINDEL]], [0, 1]); h.dach(MT.ROOF_R, { o: 0.9, g: 0.9 });
    for (const s of [2, 3]) { const P = h.bogen(0, 0, 4.0, 3.4, 2); mhLoch(h, s, -2.8, 2.8, 0, 3.6, P, 0x6b4a30, MT.BOARD); B.mt(MT.BOARD); h.wf(B, s, [[-2.8, 3.6], [2.8, 3.6], [0, 6.2]], 0, 0x6b4a30); B.mt(MT.PLAIN); } B.mt(MT.BOARD).box(46, 0.5, 5.4, 0, -0.45, 0, 0x6b5238); for (const z of [-2.55, 2.55]) B.box(46, 3.3, 0.12, 0, 0.1, z, 0x5a4430); B.mt(MT.PLAIN);
    for (const s of [0, 1]) for (const u of [-17, -10.5, 0, 9, 15.5]) { h.wf(B, s, [[u - 0.4, 1.3], [u + 0.4, 1.3], [u + 0.4, 2.3], [u - 0.4, 2.3]], 0.03, 0x1e1a16); } for (let i = 0; i < 12; i++) for (const s of [0, 1]) limbBox(B, h.p(s, -21 + i * 3.8, -1.3, -0.4), h.p(s, -21 + i * 3.8, 0.2, 0.55), 0.18, 0.18, 0x5a4430);
    B.mt(MT.STONE).box(3.0, 7.4, 6.6, -1.5, -7.6, 0, 0xb09a6c); B.box(7, 6, 7, -23.5, -6.5, 0, 0xb8a888); B.box(7, 6, 7, 23.5, -6.5, 0, 0xb8a888); B.mt(MT.PLAIN); for (const q of [-1, 1]) for (const z of [-2.2, 2.2]) limbBox(B, [-1.5 + q * 1.4, -2.2, z], [-1.5 + q * 5.5, -0.5, z], 0.35, 0.35, 0x5a4430);
    return h.fertig();
  },
  // ---------- Jägerhaus (Bronnen 7) ----------
  // Gasthaus: +x = alter Fachwerkbau mit orangen Brettern und Hirschgeweih, dahinter der Neubau mit langen Balkonen zur Donau (+z)
  jaeger_o() {
    const h = beH(42.1, 17.6, 3.9, 7, 0), B = h.B, w = 0xf3efe6, z = 0x94402f, or = 0xb26a42, gr = 0x3f7a5c, dk = 0x3a2c26, so = 0xd6d2ca, m = MT.ROOF_R; h.rc = 0x52a6db;
    const a = h.teil(16.4, 3.95, 9.2, 9.3, [5.2, 3.8], 7.05, -1.2), wl = [[-3.3, so], [-0.35, w], [99, or, MT.BOARD]]; a.wand(wl); a.dach(m, { o: 1.4, g: 1.5, br: 0x4a3628, ein: -1 });
    const n = h.teil(0.45, 2.5, 22.9, 12.4, [4.8, 3.9], 7.0, 0.5), v = n; n.wand([[-3.3, so], [99, 0x4c3a30, MT.BOARD]], [1]); n.wand([[-3.3, so], [-0.2, w], [99, 0x2f2826, MT.BOARD]], [3]); n.wand([[-3.3, so], [99, 0x4a2a24, MT.BOARD]], [0]); n.dach(m, { o: 0.9, g: 0.5, ein: 1, l: [1, -6.6, 9.4] });
    B.mt(MT.PLASTER); n.ka(B, 0, -9.3, -3.3, 4.3, 3.1, 0, 0.12, w); B.mt(MT.BOARD); n.ka(B, 0, -9.3, -0.2, 4.3, 4.0, 0, 0.12, 0x2f2826); B.mt(MT.PLAIN); beF(n, 0, [-9.2], -2.2, 2.4, 1.2, { k: 0x4a3226, n: 3, at: n.z + 0.12 }); beF(n, 0, [-9.2], 1.2, 2.4, 1.3, { k: 0x6b4634, n: 3, at: n.z + 0.12 }); beF(n, 3, [-3, 0.6, 3.6], -2.2, 1.3, 1.2, { k: 0x4a3226 }); beF(n, 3, [-3, 0.6, 3.6], 1.2, 1.3, 1.3, { k: 0x6b4634 });
    // Fachwerk: weiße Gefache, rote Balken, grüne Läden
    for (const s of [0, 1, 2]) { const b = a.hb(s); a.fa(s, -3.25, -0.35, s === 2 ? '/|||\\' : '/||\\', z, { r: 1, b: 0.17 }); a.ka(B, s, 0, -0.42, b * 2 + 0.3, 0.22, 0, 0.2, 0x9a4a24); for (let i = 0; i < 20; i++) a.wf(B, s, [[-b + (i + 0.1) * b / 10, -0.42], [-b + (i + 0.5) * b / 10, -0.6], [-b + (i + 0.9) * b / 10, -0.42]], 0.22, 0x9a4a24); }
    const F = { k: z, kb: 0.08, f: 0xf4f3ee, s: gr, r: 2 }, O = { k: 0xe9e4d8, kb: 0.13, s: gr, r: 3 }; beF(a, 2, [-3.0, -1.9, 1.9, 3.0], -2.6, 0.9, 1.6, { ...F, s: null }); B.mt(MT.BOARD); for (const u of [-3.85, -1.05, 1.05, 3.85]) a.ka(B, 2, u, -2.65, 0.5, 1.7, 0.02, 0.13, gr); B.mt(MT.PLAIN); for (const u of [-2.45, 2.45]) { B.mt(MT.BLUMEN); a.ka(B, 2, u, -2.9, 2.6, 0.26, 0.12, 0.42, 0xb8432e); B.mt(MT.PLAIN); }
    for (const [u, y] of [[0, -1.85]]) { a.ba(2, [u - 0.5, y], [u, y + 0.75], 0.13, z, 0.07); a.ba(2, [u, y + 0.75], [u + 0.5, y], 0.13, z, 0.07); a.ba(2, [u + 0.5, y], [u, y - 0.75], 0.13, z, 0.07); a.ba(2, [u, y - 0.75], [u - 0.5, y], 0.13, z, 0.07); }
    beF(a, 2, [-2.4, 2.1], 0.7, 1.0, 1.5, O); for (const u of [-2.4, 2.1]) a.wf(B, 2, a.bogen(u, 2.05, 1.3, 0.45, 2), 0.06, 0xe9e4d8); beF(a, 2, [-2.9, -0.15, 2.6], 3.3, 0.95, 1.05, { ...O, r: 2 });
    { const q = (x, y, o = 0.4) => a.p(2, 0 + x, 2.3 + y, o); B.mt(MT.PLAIN); B.sphere(0.2, ...q(0, 0, 0.35), 0x6b4a30, 1.5, 6); for (const k of [-1, 1]) { B.tube([q(k * 0.1, 0.25), q(k * 0.42, 0.55), q(k * 0.5, 1.0), q(k * 0.38, 1.3)], 0.045, 0xc9b28c, 4); B.tube([q(k * 0.45, 0.62), q(k * 0.8, 0.85)], 0.035, 0xc9b28c, 4); B.tube([q(k * 0.5, 0.95), q(k * 0.82, 1.2)], 0.035, 0xc9b28c, 4); } }
    beF(a, 0, [-2.9, 0, 2.9], -2.6, 0.95, 1.6, F); beF(a, 0, [-2.9, 0, 2.9], 0.7, 1.0, 1.5, O); beF(a, 0, [-2.6, 2.6], -5.0, 0.8, 1.1, { k: 0xb0aca4 }); a.to(0, 0.4, 1.0, 2.1, 0x7a5a44, { y: -5.9, k: 0xb0aca4 }); beF(a, 1, [-2.4, 2.4], 0.7, 1.0, 1.5, O); a.ka(B, 0, 4.0, -2.2, 0.08, 1.0, 0.1, 1.1, 0x6b4a30); a.wf(B, 2, [[3.6, -5.6], [3.6, -5.6], [3.6, -5.6]], 0, so);
    // Neubau: Garagen, zwei Balkone mit Markisen, Dachloggien mit weißen Trennwänden
    for (const u of [-1.9, 2.6]) { B.mt(MT.BOARD); n.ka(B, 0, u, -5.9, 4.0, 2.4, 0, 0.08, 0x3c2020); B.mt(MT.PLAIN); } n.ka(B, 0, -9.3, -5.9, 2.8, 2.3, 0, 0.08, 0xe9e7e2); beF(n, 0, [-5.6], -4.7, 1.8, 0.8, { k: 0xb0aca4, n: 3 }); beF(n, 0, [7, 9.6], -4.7, 1.4, 0.8, { k: 0xb0aca4 }); beF(n, 0, beN(6, -5.6, 9.8), -2.7, 2.7, 2.0, { k: null, f: 0x4a2a24, n: 3, r: 1, si: 0 }); beF(n, 0, beN(6, -5.6, 9.8), 0.5, 1.9, 2.0, { k: null, f: 0x4a2a24, n: 2, r: 1, si: 0 });
    for (const y of [-3.0, 0.3]) beBalkon(n, 0, 2.15, y, 18.6, 1.7, dk, { pl: 0xdcd6ca }); for (let i = 0; i < 5; i++) n.ka(B, 0, -7.1 + i * 4.6, -3.2, 0.16, 7.2, 1.5, 1.66, dk); B.mt(MT.MARKISE); n.ka(B, 0, 2.15, -0.35, 18.2, 0.3, 1.7, 1.78, 0xe9e2d2); B.mt(MT.PLAIN); for (let i = 0; i < 4; i++) n.ka(B, 0, -3.4 + i * 4, 0.4, 0.9, 1.7, 0.2, 0.26, 0xd9b98a);
    for (let i = 0; i < 4; i++) { const x = -4.6 + i * 4, Z = n.z - 3.6; n.wf(B, 0, [[x - 2, 4.6], [x + 2, 4.6], [x + 2, 6.5], [x - 2, 6.5]], 0, 0x7c4632, Z); beF(n, 0, [x], 4.7, 1.9, 1.6, { k: null, f: 0xb06a3c, n: 2, r: 1, si: 0, at: Z }); for (const a of i < 3 ? [x - 2] : [x - 2, x + 2]) for (const k of [-1, 1]) { const P = [n.p(0, a, 3.9, -0.3), n.p(0, a, 3.9, -3.6), n.p(0, a, 6.1, -3.6), n.p(0, a, 4.55, -0.3)]; h.fl(B, k > 0 ? P : P.reverse(), 0xe4e0da); } } n.ka(B, 0, 1.4, 3.9, 16, 0.8, -0.3, 0, dk); n.ka(B, 0, 1.4, 6.35, 16.2, 0.16, -4.6, -3.0, 0x6b5a4c);
    // Eingang im Osten unter dem Schleppdach, flacher Anbau im Norden
    { const t = mhWand(h.teil(8.9, -6.2, 8.8, 5.2, 1.2, 1.2)); t.wand([[-2.4, so], [1.2, 0x5a463a, MT.BOARD]]); h.R.mt(m); h.fl(h.R, [[14, 1.0, -9.4], [4, 1.0, -9.4], [4, 3.9, -3.6], [14, 3.9, -3.6]], PAL.snow); h.R.mt(MT.PLAIN); B.mt(MT.BOARD); h.fl(B, [[4, 0.85, -9.4], [14, 0.85, -9.4], [14, 3.7, -3.6], [4, 3.7, -3.6]], PAL.woodD); for (const [x, k] of [[13.3, 1], [4.5, -1]]) h.fl(B, k > 0 ? [[x, 1.2, -3.6], [x, 1.2, -8.8], [x, 3.6, -3.6]] : [[x, 1.2, -8.8], [x, 1.2, -3.6], [x, 3.6, -3.6]], 0x5a463a); B.mt(MT.PLAIN); t.to(2, 0.6, 1.7, 2.3, 0x7a4a2c, { y: -3.3, gl: 1, k: 0x8a6a4a }); beF(t, 1, [-2.4, 1], -1.6, 1.6, 1.3, { k: null, f: 0x5a463a }); }
    { const t = mhWand(h.teil(-16, 4, 9.9, 9, -2.4, -2.4)); t.wand([[-2.4, 0x6b5a4c, MT.BOARD]]); beFlach(t, -4.9, 4.9, -4.5, 4.5, -2.4, 0x7a7468); } h.kamin(13.6, 3.4, 0.7, 1.3, 0x9a4a3a); h.kamin(-4, 2.0, 0.7, 1.0, 0x9a8f80); h.kamin(4.6, 0.6, 0.6, 0.9, 0x9a8f80); h.lights.push([15, -1, -7, 8], [22.4, -0.6, 4, 7], [0, -2, 11.4, 9]);
    return h.fertig();
  },
  // Scheune am Jägerhaus: versetztes rotes Blechdach (Osthälfte höher, Lichtband dazwischen), zur Donau (+z) offen
  jscheune_o() {
    const h = beH(25.2, 16.5, [3.9, 1.4], 5.1, -2.05), B = h.B, c = 0x5a3a2a, R = h.R; h.tief = 4; h.wand([[-0.9, 0xb0aa9e], [99, c, MT.BOARD]], [1, 2, 3]); const X = 13.5, pl = (P, u) => { R.mt(MT.ROOF_R); h.fl(R, P, h.rc ?? PAL.snow); R.mt(MT.PLAIN); B.mt(MT.BOARD); h.fl(B, P.slice().reverse().map(([x, y, z]) => [x, y - 0.22, z]), 0x6b4a34); B.mt(MT.PLAIN); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; h.fl(B, [[a[0], a[1] - 0.22, a[2]], [b[0], b[1] - 0.22, b[2]], b, a], i === u ? 0x3a2620 : 0xa8463a); } };
    pl([[-X, 1.15, 9.2], [X, 1.15, 9.2], [X, 5.15, -2.1], [-X, 5.15, -2.1]], 2); pl([[X, 3.7, -9.2], [-X, 3.7, -9.2], [-X, 6.5, -0.7], [X, 6.5, -0.7]], 2);
    B.mt(MT.BOARD); for (const k of [-1, 1]) h.fl(B, k > 0 ? [[12.6, 5.0, -2.05], [12.6, 3.9, -8.25], [12.6, 6.0, -2.05]] : [[-12.6, 3.9, -8.25], [-12.6, 5.0, -2.05], [-12.6, 6.0, -2.05]], c); B.mt(MT.PLAIN); for (let i = 0; i < 9; i++) limbBox(B, [-12.4 + i * 3.1, 5.0, -2.1], [-12.4 + i * 3.1, 6.3, -1.0], 0.16, 0.16, 0x4a3024); B.box(25, 0.2, 0.2, 0, 5.95, -1.6, 0x4a3024);
    // offene Donauseite: Stützen, Holzstapel, grüner Anhänger
    h.fl(B, [[-12.4, -3.3, 1.5], [12.4, -3.3, 1.5], [12.4, 3.6, 1.5], [-12.4, 3.6, 1.5]], 0x241c17); B.box(25.2, 1, 7, 0, -4.1, 4.9, 0xa8a196); for (let i = 0; i < 7; i++) B.box(0.28, 4.6, 0.28, -12.4 + i * 4.13, -3.2, 8.1, 0x8a6a4c); B.mt(MT.LOG); for (const [x, w, n] of [[-9.6, 4.6, 4], [-4.8, 4.2, 5], [9.6, 4.4, 3]]) for (let i = 0; i < n; i++) B.box(w, 0.42, 2.2, x, -3.1 + i * 0.44, 5.6, i % 2 ? 0xb98d5c : 0xa57a4c); B.mt(MT.PLAIN); B.box(6, 1.3, 2.3, 3.4, -2.2, 6.6, 0x1f7f63); for (const x of [1.6, 5.2]) for (const z of [5.4, 7.8]) B.cyl(0.48, 0.48, 0.28, 10, x, -2.72, z, 0x2a2a2c, Math.PI / 2);
    B.mt(MT.BOARD); h.ka(B, 2, -3.6, -2.4, 4.4, 4.8, 0, 0.12, 0xa5744a); h.ba(2, [-5.6, -2.2], [-1.6, 2.2], 0.16, 0x7a5236, 0.15); h.ka(B, 2, 3.2, -1.9, 3.6, 4.4, 0, 0.12, 0x7a5a42); h.ka(B, 3, 0, -1.8, 4.2, 4.2, 0, 0.12, 0x7a5236); B.mt(MT.PLAIN); h.fl(B, [[-14, -3.05, -10], [-14, -3.05, 10], [14, -3.05, 10], [14, -3.05, -10]], 0xbdb8ae);
    return h.fertig();
  },
  // Trafoturm am Jägerhaus: weiß verputzt, kleines rotes Satteldach
  trafo_o() { const h = beH(3.1, 3.1, 7.9, 9.3, 0, BE.alt), B = h.B; h.tief = 3; h.wand([[2.6, 0xd9d2c6], [99, 0xf1ede6]]); h.dach(MT.ROOF_R, { o: 0.3, g: 0.3 }); for (let s = 0; s < 4; s++) { h.ka(B, s, 0, 7.3, 3.4, 0.22, 0, 0.16, 0xe2dcd0); beF(h, s, [-0.75, 0, 0.75], 6.6, 0.4, 0.4, { k: null, si: 0 }); h.ka(B, s, 0, 2.5, 3.2, 0.12, 0, 0.06, 0xcfc7ba); } beF(h, 0, [0], 1.1, 0.7, 0.4, { k: null, si: 0 }); h.to(1, 0, 1.1, 2.1, 0x6b5a4a, { k: 0xcfc7ba }); for (const u of [-0.8, 0, 0.8]) B.tube([h.p(1, u, 7.1, 0), h.p(1, u, 7.1, 0.5)], 0.05, 0x6b4a3a, 5); return h.fertig(); },
  // Steg über die Donau am Jägerhaus: Bohlen auf Holzjochen, einseitiges Seilgeländer (Nullhöhe = Laufbelag)
  steg_o() { const h = beH(34, 1.6, 0.4, 0.4), B = h.B, n = 10; B.mt(MT.BOARD).box(34, 0.14, 1.3, 0, -0.14, 0, 0xc9b594); for (let i = 0; i <= n; i++) { const x = -16.6 + i * 33.2 / n; for (const z of [-0.5, 0.5]) B.box(0.2, 2.9, 0.2, x, -2.95, z, 0x5a3c2c); B.box(0.2, 0.2, 1.5, x, -0.34, 0, 0x5a3c2c); B.box(0.09, 1.1, 0.09, x, -0.1, 0.62, 0x5a3c2c); if (i < n) limbBox(B, [x, -2.2, 0.5], [x + 0.05, -0.4, -0.5], 0.1, 0.1, 0x5a3c2c); } B.mt(MT.PLAIN); for (const z of [-0.45, 0.45]) B.box(34, 0.2, 0.16, 0, -0.32, z, 0x6b4a34); B.tube([[-16.6, 0.92, 0.62], [16.6, 0.92, 0.62]], 0.025, 0x3a3a3c, 4); B.mt(MT.STONE); for (const q of [-1, 1]) for (const [a, b, r] of [[0, 1.2, 0.8], [0.8, -1.1, 0.7], [-0.9, 0.3, 0.6], [1.3, 0.2, 0.9]]) B.sphere(r, q * (17.2 + a), -1.0, b, 0xb9b0a0, 0.7, 6); B.mt(MT.PLAIN); return h.fertig(); },
  // ---------- Hof im Tal zwischen Ziegelhütte und Jägerhaus (eigene Luftbilder von 2012) ----------
  // Einhaus: −x = Giebel mit dunkelroten Läden (Südwesten), +z = Hof, hinten der Stall
  hof_o() {
    const h = beH(34.8, 9.9, [9.1, 5.6], 11.5, 0), B = h.B, w = 0xf5f1e6, k = 0xd9d3c4, la = 0x6e2a22; h.v = -2.15; h.tief = 3; h.rc = 0xffc9a0; h.wand([[-0.2, 0xb0a896], [99, w]]); h.dach(MT.ROOF_R, { o: 0.7, g: 0.7, br: 0xb98a5c }); const fe = { k, kb: 0.07, s: la }, ex = h.x;
    beR(h, 3, [-3.4, -1.0, 3.6], [0.7], 0.95, 1.35, fe); h.to(3, 1.4, 1.2, 2.1, 0x4a3a34, { gl: 1, y: 0 }); for (const u of [0.55, 2.25]) h.ka(B, 3, u, 0, 0.45, 2.1, 0, 0.08, la); beR(h, 3, [-3.6, -1.3, 1.2, 3.6], [3.4], 0.95, 1.35, fe); beR(h, 3, [-3.1, -0.9], [6.2], 0.95, 1.3, fe); beR(h, 3, [0.4], [6.2], 0.95, 1.3, { ...fe, s: null });
    beR(h, 0, [-15.6, -12.4], [0.7, 3.3], 0.95, 1.35, fe); h.to(0, -9.4, 1.6, 2.4, 0x5a6470, { k, gl: 1 }); beR(h, 0, [-7, -4.4], [3.4], 0.9, 1.1, { k: 0x8a7a64 }); beF(h, 0, [-6.8, -4.8, 1, 3.4], 0.8, 0.9, 1.1, { k: 0x8a7a64 }); beR(h, 0, [-0.6, 2.4, 5.4], [3.4], 1.0, 1.0, { k: 0x8a7a64 }); h.to(0, -2, 1.2, 2.1, 0x5a4030, { k: 0xb07a60 });
    B.mt(MT.BOARD); h.ka(B, 0, 9.6, -0.1, 4.2, 4.2, 0, 0.06, 0x2c2420); h.ka(B, 0, 14.4, -0.1, 3.4, 3.4, 0, 0.1, 0x6b4a34); h.ka(B, 2, 0.6, 5.4, 6.6, 3.2, 0, 0.08, 0x6b4a34); B.mt(MT.PLAIN); h.ka(B, 2, 1.6, 0, 3.6, 3.6, 0, 0.06, 0x2c2420); beR(h, 1, beN(8, -14, 14), [4.6], 0.95, 1.1, { k: 0x8a7a64 });
    { const q = h.teil(-12.8, -5.2, 5.4, 4.4, 8.9, 10.2, 0, true); q.wand([[99, w]], [2, 0, 1]); q.dach(MT.ROOF_R, { o: 0.4, g: 0.4, ein: 1 }); beF(q, 2, [-1, 1], 6.6, 0.9, 1.2, fe); }
    B.mt(MT.LACK); const m = 5.9 / 7.1; for (const x of [-12.6, -10.8]) { const Z = (z) => 5.6 + (h.z - z) * m + 0.32; h.fl(B, [[x - 0.45, Z(3.0), 3.0], [x + 0.45, Z(3.0), 3.0], [x + 0.45, Z(1.6), 1.6], [x - 0.45, Z(1.6), 1.6]], 0x3a5a80); } B.mt(MT.PLAIN); h.kamin(-13.4, -1.6, 1.1, 1.2, 0x8a8f94); h.kamin(-8, -1.8, 0.9, 1.1, 0x9a9f9a); h.kamin(0.6, -1.4, 0.7, 1.3, 0xb0a08c);
    // Holzbeigen am Nordende
    B.mt(MT.LOG); for (const [x, z] of [[21.5, 1], [23.4, 1.4]]) for (let i = 0; i < 3; i++) B.box(1.0, 0.5, 11 - i, x, -1.2 + i * 0.5, z, i % 2 ? 0xa07a50 : 0x8a6a48); B.mt(MT.PLAIN); void ex; h.lights.push([-9.4, 2.8, 6, 6]);
    return h.fertig();
  },
  // Scheune des Hofs: dunkle Bretter, Anbau mit weißem Sockel. +z = Hof
  hofs_o() { const h = beH(17, 8.2, 3.1, 6.4), B = h.B, a = h.teil(-2.6, 0, 11.8, 8.2, 3.1, 6.4), q = h.teil(5.9, 0.6, 5.2, 7, 2.5, 5.2); h.tief = 3; a.tief = 3; q.tief = 3; a.rc = BE.alt; a.wand([[-0.1, 0xa8a090, MT.STONE], [99, 0x4a372c, MT.BOARD]]); a.dach(MT.ROOF_R, { o: 0.7, g: 0.5, br: 0x9a8a78 }); q.wand([[1.6, 0xe9e4da], [99, 0x5a4334, MT.BOARD]]); q.dach(MT.ROOF_R, { o: 0.6, g: 0.4, ein: -1, br: 0x9a8a78 }); beF(a, 0, [-3.6, 3.2], 0.9, 1.1, 0.7, { k: 0xe4ded0, n: 3 }); B.mt(MT.BOARD); a.ka(B, 0, 0, -0.2, 2.2, 2.6, 0, 0.1, 0x3a2a22); a.ka(B, 1, 0, -0.2, 3.4, 3.0, 0, 0.1, 0x3a2a22); a.ka(B, 3, 0, -0.2, 3.2, 3.2, 0, 0.1, 0x5a4334); B.mt(MT.PLAIN); return h.fertig(); },
  // Holzschopf mit Sonnensegel und Schaukel auf der Wiese
  hofh_o() { const h = beH(7, 6, 2.3, 3.4), B = h.B; h.tief = 2; h.wand([[99, 0x5a4a3e, MT.BOARD]], [1, 2, 3]); h.dach(MT.ROOF_G, { o: 0.7, g: 0.6 }); h.fl(B, [[-3.4, -0.3, 1.2], [3.4, -0.3, 1.2], [3.4, 2.4, 1.2], [-3.4, 2.4, 1.2]], 0x2a221c); for (const x of [-3.3, 0, 3.3]) B.box(0.18, 3.4, 0.18, x, -1, 2.9, 0x6b5240); B.mt(MT.LOG); for (let i = 0; i < 4; i++) B.box(4.6 - i * 0.3, 0.36, 1.2, 0.6, -0.4 + i * 0.36, 2.2, i % 2 ? 0xb98d5c : 0x9a744c); { const q = h.teil(-4.8, -1, 2, 2, 1.9, 2.3); q.tief = 1; q.wand([[99, 0x9a8f80, MT.BOARD]]); q.dach(MT.ROOF_G, { o: 0.2, g: 0.2 }); } B.mt(MT.PLAIN); const P = [[-7, 2.6, 4], [-2.6, 2.4, 3.4], [-3, 1.8, 8], [-7.4, 2.0, 8.2]], M = [-5, 1.7, 5.9]; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], c = i % 2 ? 0xb9bcc4 : 0xe8b62c; h.fl(B, [a, M, b], c); h.fl(B, [b, M, a], c); } for (const [x, , z] of P) B.box(0.07, 3.2, 0.07, x, -0.6, z, 0x9a9a98); return h.fertig(); },
  // Biergarten: zwei Holzdächer im Winkel, weiße Markise nach Westen (+z), Tische
  jgarten_o() {
    const h = beH(15, 11.1, 1.9, 3.5, 0), B = h.B, hz = 0x6b4a34; h.tief = 3; const a = h.teil(-3.4, 0.4, 8.2, 5, 1.9, 3.4, 0.9), b = h.teil(4.1, -1.5, 8, 6.8, 1.9, 3.5, 0, true); a.dach(MT.ROOF_R, { o: 0.6, g: 0.5, ein: 1 }); b.dach(MT.ROOF_R, { o: 0.7, g: 0.7 }); b.wand([[-0.9, 0xb8b0a2, MT.STONE], [99, hz, MT.BOARD]], [2]); a.wand([[-0.9, 0xb8b0a2, MT.STONE], [99, hz, MT.BOARD]], [1]);
    h.bx(15, 1.6, 11, 0, -3.1, 0, 0xb3a58c, MT.STONE); for (const [x, z] of [[-7.3, -2], [-7.3, 2.4], [-3.4, 2.4], [0.8, 2.4], [7.3, 2.3], [7.3, -1.6], [7.3, -5.3], [0.9, -5.3], [0.9, -1.8]]) B.box(0.2, 3.6, 0.2, x, -1.6, z, hz); B.box(8, 0.2, 0.2, -3.4, 1.7, 2.4, hz); B.box(0.2, 0.2, 7.8, 7.3, 1.7, -1.5, hz); for (const [x, z, w, d] of [[-7.3, 0.2, 0.08, 4.2], [7.3, -1.6, 0.08, 7.4]]) B.mt(MT.BOARD).box(w, 0.8, d, x, -1.4, z, 0x8a6a4a);
    B.mt(MT.MARKISE); h.fl(B, [[-7.5, 1.5, 5.5], [7.5, 1.5, 5.5], [7.5, 2.7, 2.5], [-7.5, 2.7, 2.5]], 0xf4f3ee); h.fl(B, [[7.5, 1.47, 5.5], [-7.5, 1.47, 5.5], [-7.5, 2.67, 2.5], [7.5, 2.67, 2.5]], 0xe6e4de); B.mt(MT.PLAIN); for (const x of [-7.3, 0, 7.3]) B.box(0.09, 3, 0.09, x, -1.5, 5.35, 0x9a9a98);
    for (const [x, z] of [[-5.6, 0.4], [-2.6, 0.4], [-5.4, 4], [-2, 4], [1.6, 4], [5, 4], [3.2, -3.6], [5.6, -1], [3, 0.6]]) tableSet(B, x, z, 0, null, -1.5); h.lights.push([-3.4, 1.2, 1, 7], [4, 1.2, -1, 7]);
    return h.fertig();
  },
  // ---------- Ziegelhütte ----------
  // Vesperstube: weißes Bauernhaus, sehr steiles Dach, rotbraunes Scheunentor. −z = Hof (Osten), +x = Südgiebel
  ziegel_o() {
    const h = beH(24.7, 12.7, [3.7, 4.7], 11.3, 0.1, BE.alt), B = h.B, w = 0xf4f1e9, br = 0x7c4634; h.tief = 4; const a = h.teil(0, -0.7, 24.6, 11.4, [3.7, 5.1], 11.3, 0.8); a.wand([[-0.9, 0xd9b9ae], [99, w]]); a.dach(MT.ROOF_R, { o: 0.5, g: 0.25, br: 0xd9cdb8 }); const fe = { k: br, kb: 0.09, f: 0xefe6d6 };
    // Hofseite von links (Süden) nach rechts: Fenster, Wirtshaustür, Scheunentor, Stube, Haustür
    beF(a, 1, [-10.6], -0.3, 1.3, 1.0, fe); a.to(1, -7.2, 1.2, 2.2, 0x8a5a34, { y: -1.4, k: br, gl: 1 }); B.mt(MT.BOARD); a.ka(B, 1, -3.4, -1.5, 3.9, 4.0, 0, 0.12, br); for (let i = 0; i < 7; i++) a.ka(B, 1, -4.0, -1.2 + i * 0.52, 2.2, 0.06, 0.12, 0.15, 0x5a2f22); a.ka(B, 1, -2.0, -1.5, 0.08, 3.9, 0.12, 0.16, 0x5a2f22); B.mt(MT.PLAIN);
    beF(a, 1, [2.0], -0.2, 2.6, 1.3, { ...fe, n: 4 }); beF(a, 1, [1.4, 7.6], 2.0, 1.1, 1.3, fe); a.to(1, 5.9, 1.4, 2.6, 0xa5733f, { y: -1.4, b: 1, k: 0x8a5a34 }); beF(a, 1, [9.4], -0.2, 1.2, 1.3, fe); a.ka(B, 1, -9, 1.5, 0.1, 0.1, 0, 1.3, 0x2b2b2d); a.ka(B, 1, -9, 0.7, 0.06, 0.8, 0.5, 1.2, 0xe6dcc0);
    for (const s of [2, 3]) { beF(a, s, [-3.4, 0, 3.2], -0.2, 1.1, 1.2, fe); beF(a, s, [-2.4, 2.2], 2.6, 1.0, 1.2, fe); beF(a, s, [-1.4, 1.4], 5.4, 0.8, 1.0, fe); beF(a, s, [0], 8.2, 0.6, 0.8, fe); } beR(a, 0, beN(6, -10, 10), [0], 1.1, 1.2, fe); { const t = mhWand(h.teil(-3.4, 5.7, 3, 1.4, 3.3, 3.3)); t.wand([[3.3, w]]); beFlach(t, -1.5, 1.5, -0.7, 0.7, 3.3, 0x7a4a38); }
    // Hof: Tische, ausgehöhlter Stamm als Blumentrog
    for (let i = 0; i < 5; i++) tableSet(B, 9.6 - i * 2.9, -8.4 - (i % 2) * 1.4, 0, i % 2 ? 0x2f6b4a : null, -1.5); B.mt(MT.LOG).cyl(0.35, 0.35, 3.4, 8, -4, -2.6, -10.8, 0xb98a58, 0, Math.PI / 2); B.mt(MT.BLUMEN).box(3, 0.25, 0.4, -4, -0.65, -10.8, 0xd6453a); B.mt(MT.PLAIN); h.kamin(-6, 0.5, 0.8, 1.2, 0x9a5a45); h.lights.push([7, 1.2, -7.6, 7], [-6, 1.4, -7.6, 6]);
    return h.fertig();
  },
  // Bauernhaus Nr. 2 mit Quergiebel und Schopf
  ziegel2_o() {
    const h = beH(25.3, 20.2, 3.2, 9.1, 0, BE.alt), B = h.B, w = 0xeee6d6, z = 0x5a3a2a, a = h.teil(2.1, 3.7, 20.8, 12.6, 3.2, 9.1), q = h.teil(6.9, -6.4, 7.6, 11, 5.1, 8.3, 0, true), gr = 0xb9b7b1; h.tief = 4; for (const t of [a, q]) t.tief = 4; q.rc = 0xb5aeaa; a.wand([[-0.6, 0xc4b69c, MT.STONE], [99, w]], [0, 1, 3]);
    a.wand([[2.5, 0xf0ede6], [5.6, 0x8f857c, MT.BOARD], [99, 0xdcd1b6]], [2]); a.dach(MT.ROOF_R, { o: 0.6, g: 0.4 }); q.wand([[0.7, gr], [2.7, 0xdb9474], [3, gr], [99, 0x73523f, MT.BOARD]]); q.dach(MT.ROOF_R, { o: 0.6, g: 0.5, ein: 1 });
    beR(a, 0, beN(6, -8.6, 8.6), [0.5], 1.05, 1.4, { k: 0xb0a084, s: 0x4a6a4a }); for (const s of [3]) { beR(a, s, [-3.6, 0, 3.6], [0.5], 1.05, 1.4, { k: 0xb0a084, s: 0x4a6a4a }); beR(a, s, [-1.6, 1.6], [3.9], 0.95, 1.3, { k: 0xb0a084 }); } beF(q, 2, [-3.4, 0, 3.4], 1.4, 1, 1, { k: 0xb0a084 });
    // Straßengiebel (+x): Heutor im First, Bretter, rotes Tor; am Flügel Backstein zwischen Betonpfeilern mit Glasbausteinen, offene Luken
    B.mt(MT.BOARD); for (const u of [-0.85, 0.85]) a.ka(B, 2, u, 5.6, 0.14, 1.9, 0, 0.12, 0x6e5644); a.ka(B, 2, -0.75, 5.7, 0.7, 1.9, 0, 0.1, 0xa06a48); a.ka(B, 2, 4.35, -1.6, 3.1, 4, 0, 0.1, 0x9a5046); B.mt(MT.PLAIN);
    a.wf(B, 2, [[-0.4, 5.7], [0.8, 5.7], [0.8, 7.7], [-0.4, 7.7]], 0.06, 0x17130f); beF(a, 2, [-3.2], 1.2, 1.1, 0.8, { k: 0xd8d2c4, r: 1 });
    for (const u of [-3.6, -1.2, 1.3, 3.6]) q.ka(B, 0, u, -1.6, 0.3, 4.6, 0, 0.08, gr); for (const u of [-2.9, -2, -0.4, 0.5, 2.1, 3]) q.ka(B, 0, u, 1.9, 0.75, 0.7, 0, 0.06, 0x9aa8ac);
    for (const [u, w2] of [[-1.5, 2.2], [2.2, 1.2]]) q.wf(B, 0, [[u - w2 / 2, 3.3], [u + w2 / 2, 3.3], [u + w2 / 2, 4.8], [u - w2 / 2, 4.8]], 0.05, 0x17130f);
    { const t = h.teil(-10.4, 0.4, 4.6, 7.6, [4.0, 2.7], 4.2, -3.6); t.tief = 3; t.wand([[99, 0x8a6a4c, MT.BOARD]]); t.dach(MT.ROOF_R, { o: 0.4, g: 0.3 }); } { const t = mhWand(h.teil(-2.2, -5.9, 7, 6.6, 1.7, 1.7)); t.tief = 3; t.wand([[1.7, 0x8a6a4c, MT.BOARD]]); beFlach(t, -3.5, 3.5, -3.3, 3.3, 1.7, 0x7a4a38); } h.kamin(0, 4, 0.9, 1.3, 0x9a5a45);
    return h.fertig();
  },
  // Backhäuschen: weiß, moosiges Dach fast bis zum Boden, Fachwerkgiebel, aufgeschichtetes Holz (−z = Weg)
  zback_o() {
    const h = beH(6.1, 4.7, [1.0, 0.5], 3.2, -0.3, 0xb8b890), B = h.B, w = 0xefeade, z = 0x4a3428; h.tief = 3; h.wand([[0.9, w], [99, 0xe6dfce]]); h.dach(MT.ROOF_R, { o: 0.7, g: 0.6 }); for (const s of [2, 3]) { h.fa(s, 0.7, 2.9, '\\|/', z, { r: 1, b: 0.15 }); } h.to(1, 0.9, 1.0, 1.9, 0x3a2a20, { y: -1.7, k: z }); beF(h, 1, [-1.6, 2.4], -0.8, 0.7, 0.8, { k: 0x4a3428, bl: 1 });
    B.mt(MT.LOG); for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) B.cyl(0.17, 0.17, 1.0, 6, 3.6, -1.72 + r * 0.32 - 0.33, -2 + i * 0.36 + r * 0.18, i % 2 ? 0xa57a4c : 0x8a6440, 0, Math.PI / 2); B.mt(MT.PLAIN); h.kamin(-1.5, 0.2, 0.6, 1.0, 0x9a5a45);
    return h.fertig();
  },
  // Wegkapelle: gelblicher Bildstock mit runder Nische und Ziegeldach. −z = Weg
  zkapelle_o() { const h = beH(2.6, 2.2, 2.5, 3.7, 0, BE.alt), B = h.B, c = 0xefd9a2; h.tief = 3; h.dach(MT.ROOF_R, { o: 0.35, g: 0.35 }); h.wand([[-0.1, 0xb8ab90, MT.STONE], [99, c]], [0, 2, 3]); mhLoch(h, 1, -1.3, 1.3, -3, 2.5, h.bogen(0, 0.2, 1.5, 2.0, 1), c, MT.PLASTER); h.wf(B, 1, [[-1.3, -0.2], [1.3, -0.2], [1.3, 2.4], [-1.3, 2.4]], -1.6, 0xd98a4c); h.ka(B, 1, 0, 0, 1.6, 0.25, -1.6, 0.12, 0xb8ab90); B.box(0.1, 1.2, 0.1, 0, 0.6, 0.2, 0x5a3a28); B.box(0.6, 0.1, 0.1, 0, 1.35, 0.2, 0x5a3a28); return h.fertig(); },
  // Holzschopf mit rotem Ziegeldach
  zschopf_o() { const h = beH(5.2, 4.2, [2.7, 2.5], 4.4, 0), B = h.B; h.tief = 3; h.wand([[-0.5, 0xc4b69c, MT.STONE], [99, 0xa58a68, MT.LOG]]); h.dach(MT.ROOF_R, { o: 0.5, g: 0.5 }); h.kamin(1.2, 0, 0.6, 0.9, 0xc9bfa8); h.ka(B, 1, 0, -0.4, 1.4, 2.1, 0, 0.08, 0x3a2c22); return h.fertig(); },
  // Nr. 3: Wohnhaus am Westrand
  ziegel3_o() { const h = beH(13.4, 10.5, 3.3, 8.2, 0.35, BE.alt), a = h.teil(-0.6, 0.35, 12.2, 9.9, 3.3, 8.2), q = h.teil(3.6, 0.35, 4, 6.2, 5.2, 8.1), w = 0xf1ece0, fe = { k: 0xb0a084, s: 0x7a4a34 }; h.tief = 4; a.tief = 4; q.tief = 4; a.wand([[-0.3, 0xb8ab90, MT.STONE], [99, w]]); a.dach(MT.ROOF_R, { o: 0.6, g: 0.5 }); q.x = 3.2; q.wand([[-0.3, 0xb8ab90, MT.STONE], [99, w]], [2]); beR(a, 0, [-4, -1, 2, 4.6], [0.6], 1.05, 1.4, fe); beR(a, 1, [-4, -1, 2, 4.6], [0.6], 1.05, 1.4, fe); for (const s of [2, 3]) { beR(a, s, [-2.8, 0, 2.8], [0.6], 1.05, 1.4, fe); beR(a, s, [-1.4, 1.4], [3.8], 0.95, 1.3, fe); } beG(a, 0, [0], 2.4, 4.6, 1.1, { c: w }); h.kamin(-1, 0.8, 0.8, 1.2, 0x9a5a45); return h.fertig(); },
};

// ---------- Burg Wildenstein und Ruine Kallenberg ----------
// Teilbau mit eigener Drehung (rot wie im Spiel: +x → (cos, sin))
function beTeil(h, cx, cz, rot, L, T, e, f, v = 0) { const t = h.teil(0, 0, L, T, e, f, v), c = Math.cos(rot), s = Math.sin(rot); t.w3 = (x, y, z) => h.w3(cx + c * x - s * z, y, cz + s * x + c * z); return t; }
// Bruchsteinmauer von a nach b, Dicke d (nach rechts, von a aus gesehen), Krone [[Anteil 0…1, Höhe]…]
function beMauerwerk(h, a, b, y0, kr, d, c, o = {}) {
  const B = h.B, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (t, y, k) => h.w3(a[0] + ux * t * L - uz * k, y, a[1] + uz * t * L + ux * k); B.mt(o.b ? MT.PLASTER : o.m ?? MT.STONE);
  for (let i = 0; i < kr.length - 1; i++) { const [t0, h0] = kr[i], [t1, h1] = kr[i + 1]; h.fl(B, [P(t0, y0, 0), P(t0, h0, 0), P(t1, h1, 0), P(t1, y0, 0)], c); h.fl(B, [P(t1, y0, d), P(t1, h1, d), P(t0, h0, d), P(t0, y0, d)], c); h.fl(B, [P(t0, h0, 0), P(t0, h0, d), P(t1, h1, d), P(t1, h1, 0)], o.top ?? 0x9d957f); }
  for (const [t, k] of [[0, 1], [1, -1]]) { const y = kr[t ? kr.length - 1 : 0][1], Q = [P(t, y0, 0), P(t, y0, d), P(t, y, d), P(t, y, 0)]; h.fl(B, k > 0 ? Q : Q.reverse(), c); } B.mt(MT.PLAIN);
  if (o.b) { const c = [a[0] - uz * d, a[1] + ux * d], e = [b[0] - uz * d, b[1] + ux * d]; beBruch(h, a, b, o.b1 ?? y0, kr, o.b, 1); beBruch(h, c, e, o.b1 ?? y0, kr, o.b, -1); }
}
// Bruchstein auf einer Fläche: unregelmäßige Steine der Größe g zwischen a und b von y0 bis zur Krone kr (wie beMauerwerk), k = Seite (1 oder −1), t = Abstand
const BE_STEIN = [0xb3ac9e, 0x9f988b, 0xc4beb1, 0x8f8779, 0xaaa28f];
function beBruch(h, a, b, y0, kr, g, k = 1, t = 0.03, F = BE_STEIN) {
  const B = h.B, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u, y) => h.w3(a[0] + ux * u + uz * t * k, y, a[1] + uz * u - ux * t * k), H = (u) => { const q = u / L; for (let i = 1; i < kr.length; i++) if (q <= kr[i][0] || i === kr.length - 1) return lerp(kr[i - 1][1], kr[i][1], clamp((q - kr[i - 1][0]) / (kr[i][0] - kr[i - 1][0]), 0, 1)); }, top = Math.max(...kr.map((q) => q[1]));
  B.mt(MT.PLAIN); let n = Math.round(Math.abs(a[0] * 7 + a[1] * 3)) + 1;
  for (let y = y0; y < top - 0.1; ) { const hh = g * (0.6 + (n * 29 % 13) / 22); for (let u = 0; u < L - 0.05; ) { n++; let w = g * (0.8 + (n * 17 % 11) / 8); if (L - u - w < g * 0.4) w = L - u; const j = (n * 7 % 5) * g * 0.03, e = Math.min(H(u + 0.05), H(u + w - 0.05)); if (y + hh * 0.5 < e) { const o = Math.min(y + hh, e + 0.05), Q = [P(u + 0.03, y + 0.03 + j), P(u + w - 0.03, y + 0.03), P(u + w - 0.03 - j, o - 0.02), P(u + 0.03 + j, o - 0.02 - j)]; h.fl(B, k > 0 ? Q.reverse() : Q, F[n * 13 % 7 % F.length]); } u += w; } y += hh; }
}
const BW = { w: 0xf4f1ea, k: 0xcfc8b8, holz: 0x54382a, fl: 0xc9beaa };
// Schießscharte
const beS = (h, s, u, y, at, w = 1.1) => { h.wf(h.B, s, [[u - w / 2 - 0.2, y - 0.2], [u + w / 2 + 0.2, y - 0.2], [u + w / 2 + 0.2, y + 0.45], [u - w / 2 - 0.2, y + 0.45]], 0.05, BW.fl, at); h.wf(h.B, s, [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + 0.25], [u - w / 2, y + 0.25]], 0.08, 0x1a1715, at); };

const BURGEN = {
  // Hauptburg: x = Osten, z = Süden (ungedreht), Nullhöhe = Burghof. Palas im Norden, Hauptbastion mit rundem Turm im Süden,
  // dazwischen zwei geknickte Flügel, im Osten der Kapellenerker, im Süden die Brücke zur Vorburg
  wild_b() {
    const h = new FHaus(54, 62, 6, 20), B = h.B, R = h.R, w = BW.w, TF = -20, fe = { k: BW.k, kb: 0.12 }, roof = (P, c) => { R.mt(MT.ROOF_R); h.fl(R, P, c ?? PAL.snow); R.mt(MT.PLAIN); };
    // Palas: Satteldach, Giebel nach Osten und Westen
    const p = beTeil(h, -12.8, -19.4, -0.09, 21.4, 15.8, 8, 18); p.tief = 20; p.wand([[99, w]]); p.dach(MT.ROOF_R, { o: 0.5, g: 0.25 });
    beR(p, 1, beN(5, -8.4, 8.4), [4.6], 0.95, 1.3, fe); beR(p, 1, [-6, 1.6, 7], [0.4], 0.7, 1.0, fe); for (const s of [2, 3]) { beR(p, s, beN(4, -5.4, 5.4), [4.6, 1.0], 0.85, 1.2, fe); beR(p, s, [-3, 0, 3], [8.8], 0.85, 1.2, fe); beF(p, s, [-1.2, 1.2], 12.2, 0.8, 1.1, fe); beF(p, s, [0], 15, 0.6, 0.8, fe); }
    p.to(0, -4.4, 1.3, 2.4, BW.holz, { b: 1, k: 0xc9b48c, y: 0.6 }); p.to(0, 2.4, 1.3, 2.4, BW.holz, { b: 1, k: 0xc9b48c, y: 0.6 }); beF(p, 0, [-8.6, -1, 5.6, 8.8], 4.8, 0.95, 1.2, fe); beF(p, 0, [-1.2, 0.2], 1.3, 0.8, 1.1, fe);
    // Treppengiebelgauben zum Hof, ein größeres Zwerchhaus im Westen, Dachfenster nach Norden
    const mp = 10 / 7.9, gz = (y) => (18 - y) / mp; for (const u of [-3.4, 1.8, 7]) { const at = gz(9.3); B.mt(MT.PLASTER); p.ka(B, 0, u, 9.2, 1.9, 2.4, -2.2, 0, w, at); for (let i = 0; i < 3; i++) p.ka(B, 0, u, 11.6 + i * 0.6, 1.9 - i * 0.6, 0.6, -0.35, 0, w, at); B.mt(MT.PLAIN); beF(p, 0, [u], 9.7, 0.8, 1.4, { ...fe, si: 0, at, r: 2 }); R.mt(MT.ROOF_R); for (const q of [-1, 1]) { const P = [p.p(0, u + q * 1.05, 11.55, -0.3, at), p.p(0, u, 12.9, -0.3, at), p.p(0, u, 12.9, -3, at), p.p(0, u + q * 1.05, 11.55, -2.2, at)]; h.fl(R, q > 0 ? P.reverse() : P, PAL.snow); } R.mt(MT.PLAIN); }
    { const at = gz(8.6), u = -7.8; B.mt(MT.PLASTER); p.wf(B, 0, [[u - 1.9, 8.2], [u + 1.9, 8.2], [u + 1.9, 10.6], [u, 13.6], [u - 1.9, 10.6]], 0, w, at); for (const q of [-1, 1]) { const Q = [p.p(0, u + q * 1.9, 8.2, 0, at), p.p(0, u + q * 1.9, 8.2, -2.2, at), p.p(0, u + q * 1.9, 10.6, -2.2, at), p.p(0, u + q * 1.9, 10.6, 0, at)]; h.fl(B, q > 0 ? Q : Q.reverse(), w); const P = [p.p(0, u + q * 2.2, 10.3, 0.25, at), p.p(0, u, 13.8, 0.25, at), p.p(0, u, 13.8, -4.2, at), p.p(0, u + q * 2.2, 10.3, -1.6, at)]; roof(q > 0 ? P.reverse() : P); } B.mt(MT.PLAIN); beF(p, 0, [u], 9.2, 0.9, 1.4, { ...fe, si: 0, at }); }
    B.mt(MT.LACK); for (const [u, y] of [[-7, 10.6], [-3.6, 10.6], [0, 10.6], [3.4, 10.6], [6.8, 10.6], [-5, 13.4], [-1, 13.4], [2.6, 13.4], [6, 13.4]]) for (const s of [1]) { const at = gz(y) + 0.32, a2 = gz(y + 1) + 0.32; h.fl(B, [p.p(s, u - 0.4, y, 0, at), p.p(s, u + 0.4, y, 0, at), p.p(s, u + 0.4, y + 1, 0, a2), p.p(s, u - 0.4, y + 1, 0, a2)], 0x2e3a42); } B.mt(MT.PLAIN);
    // Flügel um den Hof: Pultdächer, außen die hohe Ringmauer
    const aus = [[-22.2, -11], [-25.1, -3], [-24.6, 10.5], [-11.5, 20]], inn = [[-16.5, -12], [-18.4, -5.5], [-18.4, 6.7], [-7.8, 14.9]], aoO = [[-0.9, -19.2], [4.4, -13.8], [6.2, -12.3], [8, -9], [10.8, -4.2], [15.5, 6.4]].reverse(), inO = [[-5.7, -13.6], [-4, -10.3], [-2.3, -9.8], [1.2, -4], [3.6, 0], [8.8, 8.8]].reverse();
    const fluegel = (A, I, ha, hi) => { for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], c = I[i], d = I[i + 1], W = (q, y) => h.w3(q[0], y, q[1]); B.mt(MT.PLASTER); h.fl(B, [W(a, TF), W(b, TF), W(b, ha + 0.5), W(a, ha + 0.5)], w); h.fl(B, [W(d, 0), W(c, 0), W(c, hi), W(d, hi)], w); B.mt(MT.PLAIN); const t = 0.12, m = (q, r) => [q[0] + (r[0] - q[0]) * -t, q[1] + (r[1] - q[1]) * -t], c2 = m(c, a), d2 = m(d, b), a2 = [a[0] + (a[0] - c[0]) * 0.06, a[1] + (a[1] - c[1]) * 0.06], b2 = [b[0] + (b[0] - d[0]) * 0.06, b[1] + (b[1] - d[1]) * 0.06]; roof([W(a2, ha + 0.75), W(c2, hi - 0.1), W(d2, hi - 0.1), W(b2, ha + 0.75)].reverse()); h.fl(B, [W(a2, ha + 0.55), W(b2, ha + 0.55), W(b2, ha + 0.75), W(a2, ha + 0.75)], 0x8a4a34); h.fl(B, [W(d2, hi - 0.3), W(c2, hi - 0.3), W(c2, hi - 0.1), W(d2, hi - 0.1)], BW.holz); } };
    fluegel(aus, inn, 5.6, 3.0); fluegel(aoO, inO, 4.9, 2.8);
    for (let i = 0; i < 3; i++) { const t = beWand(h, aus[i], aus[i + 1], 5.6), u = beWand(h, inn[i + 1], inn[i], 3); beS(t, 0, -2, 1.4); beS(t, 0, 2.4, 1.4); beF(u, 0, [-2, 2], 0.9, 0.9, 1.1, fe); if (i === 1) u.to(0, 0, 1.5, 2.2, BW.holz, { y: 0.6, k: 0xc9b48c }); } for (const i of [0, 3]) { const t = beWand(h, aoO[i], aoO[i + 1], 4.9), u = beWand(h, inO[i + 1], inO[i], 2.8); beS(t, 0, 0, 1.2); beF(u, 0, [-1.6, 1.6], 0.9, 0.9, 1.1, fe); }
    // Ziergiebel auf dem Westflügel (Photo vom Hof)
    { const t = beTeil(h, -21.6, 1.2, 0.03, 4, 4.4, 7.2, 10.4); t.tief = -3.6; t.wand([[99, w]]); t.dach(MT.ROOF_R, { o: 0.3, g: 0.2 }); beF(t, 2, [0], 7.0, 0.7, 1.2, { ...fe, si: 0 }); }
    // Kapellenerker im Osten: Maßwerkfenster, Zeltdach
    { const K = [[8, -9.2], [6.4, -5.4], [10.8, -4.0], [12, -4.4], [13.3, -7.3], [12.4, -9.2], [10.3, -10.2]].reverse(), m = [9.9, -7], G = K.map(([x, z]) => [m[0] + (x - m[0]) * 1.12, m[1] + (z - m[1]) * 1.12]); beMauer(h, K.slice().reverse(), TF, 6.6, w); beMantel(h, G.slice().reverse(), 6.5, G.map(() => m), 11, MT.ROOF_R); B.tube([[m[0], 11, m[1]], [m[0], 12.4, m[1]]], 0.05, 0x3a3a3c, 4); const V = K.slice().reverse(); for (let i = 2; i < 6; i++) { const t = beWand(h, V[i], V[(i + 1) % 7], 6.6); if (t.x > 0.9) beF(t, 0, [0], 2.6, 0.85, 2.4, { k: BW.fl, b: 1, n: 1, r: 1, si: 0 }); } }
    // Hauptbastion: bis 16 m hohe Mauern, geschweiftes Dach mit rundem Ostende
    const M = [[16.3, 7.4], [8.8, 8.8], [-8, 15], [-9, 23], [-2.8, 28.4], [9, 28.4], [22.4, 28.4], [24.9, 27.4], [26.6, 25.4], [27.8, 21.2], [27.2, 18.5], [25, 13.6], [21.5, 11]], first = [[15, 17], [8, 18.2], [-5, 21.4], [-5, 21.4], [-5, 21.4], [6, 19], [15, 17], [15, 17], [15, 17], [15, 17], [15, 17], [15, 17], [15, 17]], mix = (q) => M.map((p2, i) => [p2[0] + (first[i][0] - p2[0]) * q, p2[1] + (first[i][1] - p2[1]) * q]);
    beMauer(h, M, TF, 7, w); beMantel(h, mix(-0.07), 6.7, mix(0.22), 9.1, MT.ROOF_R); beMantel(h, mix(0.22), 9.1, first, 16.8, MT.ROOF_R); { const G = mix(-0.07), W = (q, y) => h.w3(q[0], y, q[1]); for (let i = 0; i < 13; i++) { const j = (i + 1) % 13; h.fl(B, [W(G[i], 6.5), W(G[j], 6.5), W(G[j], 6.7), W(G[i], 6.7)], 0x7a4a38); h.fl(B, [W(G[j], 6.5), W(G[i], 6.5), W(M[i], 6.6), W(M[j], 6.6)], BW.holz); } }
    { const N = beWand(h, M[1], M[2], 7), T = beWand(h, M[4], M[6], 7); N.to(0, 1.6, 2, 2.9, BW.holz, { b: 1, k: 0xc9b48c, y: 0.6 }); beF(N, 0, [-6, -2.6, 5.6], 3.6, 0.9, 1.1, fe); N.to(0, -5, 1.2, 2.2, BW.holz, { b: 1, k: 0xc9b48c, y: 0.6 }); for (const u of [-7, -1.6, 9]) for (const y of [-6, 0.6, 3.6]) beS(T, 0, u, y); for (const i of [7, 9, 11, 12]) { const t = beWand(h, M[i], M[(i + 1) % 13], 7); beS(t, 0, 0, 1); beS(t, 0, 0, -5); } }
    // Dachgauben über der Südseite und zum Hof
    for (const [x, z, k] of [[4, 24.4, 1], [12, 23.9, 1], [3, 14.4, -1]]) { const y = 10.4; B.mt(MT.PLASTER); B.box(2.6, 1.0, 1.6, x, y, z, w); B.mt(MT.PLAIN); h.W.box(2.0, 0.55, 0.1, x, y + 0.25, z + k * 0.8, PAL.win); roof(k > 0 ? [[x - 1.6, y + 1.0, z + 1.1], [x + 1.6, y + 1.0, z + 1.1], [x + 1.6, y + 1.9, z - 1.6], [x - 1.6, y + 1.9, z - 1.6]] : [[x + 1.6, y + 1.0, z - 1.1], [x - 1.6, y + 1.0, z - 1.1], [x - 1.6, y + 1.9, z + 1.6], [x + 1.6, y + 1.9, z + 1.6]]); }
    // Rundturm mit dem Kommandantenhaus
    { const x = -7.6, z = 24, r = 6.3; B.mt(MT.PLASTER).cyl(r, r + 0.35, 29.4, 24, x, -20, z, w); B.mt(MT.PLAIN); B.cyl(r + 0.25, r + 0.25, 0.4, 24, x, 9.3, z, BW.fl); R.mt(MT.ROOF_R).add(new THREE.CylinderGeometry(4.2, r + 0.4, 2.2, 24, 1, true), PAL.snow, R.mat(x, 10.7, z)); R.mt(MT.PLAIN);
      const t = beTeil(h, x + 0.4, z - 0.4, -0.69, 10.6, 8.2, 12.2, 20.6); t.tief = -9; t.wand([[99, w]]); t.dach(MT.ROOF_R, { o: 0.4, g: 0.2 }); for (const s of [2, 3]) { beF(t, s, [-1.2, 1.4], 12.4, 0.9, 1.2, fe); beF(t, s, [0], 16, 0.8, 1.1, fe); } beF(t, 1, [-2.4, 2.4], 10.2, 0.9, 1.2, fe);
      for (const [a, y] of [[-2.6, 6.2], [-1.6, 6.4], [-2.2, 1.6], [-1.2, 0.2], [-2.6, -3.6], [-1.6, -5.2], [-2.2, -9], [-0.4, 3], [-0.4, -4.4], [0.4, 6.2]]) { const q = [x + Math.sin(a) * r, z + Math.cos(a) * r]; B.box(1.5, 0.65, 0.16, q[0], y - 0.2, q[1], BW.fl, a); B.box(1.1, 0.26, 0.2, q[0], y, q[1], 0x1a1715, a); } }
    // Holzbrücke zum Pfeilerpaar und weiter zur Vorburg
    { const x = 9.6, y = 1.5; B.mt(MT.BOARD).box(3.0, 0.3, 23.6, x, y - 0.3, 40.2, 0x7a5a42); for (const q of [-1, 1]) { B.box(0.12, 1.15, 23.6, x + q * 1.45, y, 40.2, 0x5a4232); for (let i = 0; i < 6; i++) B.box(0.2, 2.6, 0.2, x + q * 1.4, y, 29 + i * 2.8, 0x5a4232); } B.mt(MT.PLAIN); roof([[x - 1.9, y + 2.5, 43.4], [x, y + 3.6, 43.4], [x, y + 3.6, 28.4], [x - 1.9, y + 2.5, 28.4]].reverse(), 0xb6a890); roof([[x + 1.9, y + 2.5, 43.4], [x, y + 3.6, 43.4], [x, y + 3.6, 28.4], [x + 1.9, y + 2.5, 28.4]], 0xb6a890);
      B.mt(MT.PLASTER); for (const q of [-1, 1]) B.box(1.5, 21.5, 2.2, x + q * 2.4, -13, 44.4, w); B.box(3.4, 11, 1.8, x, -13, 44.4, w); B.mt(MT.PLAIN); for (const q of [-1, 1]) { R.mt(MT.ROOF_R).box(1.9, 0.25, 2.6, x + q * 2.4, 8.5, 44.4, PAL.snow); R.mt(MT.PLAIN); } B.box(4.4, 0.35, 0.35, x, 6.6, 44.4, BW.holz); for (const q of [-1, 1]) limbBox(B, [x + q * 1.2, -4, 43.6], [x + q * 1.2, y - 0.3, 37], 0.3, 0.3, 0x5a4232); }
    // Burghof: Pflaster, Tische, Sonnenschirme, Brunnen
    B.mt(MT.STONE); h.fl(B, [[-16.4, 0.6, -11.6], [-18.6, 0.6, -5.5], [-18.6, 0.6, 6.8], [-7.8, 0.6, 15], [9, 0.6, 9], [4, 0.6, 0], [-2.2, 0.6, -9.8], [-5.6, 0.6, -13.4]], 0xa79f90); B.mt(MT.PLAIN); for (let i = 0; i < 9; i++) tableSet(B, -13.4 + (i % 3) * 4.2, -4.6 + Math.floor(i / 3) * 4.4, 0, i % 3 === 1 ? 0x2f55a0 : null, 0.6);
    B.mt(MT.STONE).cyl(1.1, 1.2, 0.9, 10, -15.6, 0.6, 7.4, 0xb9ae98); B.mt(MT.PLAIN); for (const [x, z, y] of [[-17, -19, 0], [-7, -18, 0], [6, 17.4, 0]]) h.kamin(x, z, 1, 1.6 + y, 0x9a5a45);
    h.lights.push([-14, 3, -10.5, 9], [0, 3.4, 11, 9], [9.6, 3, 34, 6]);
    return h.fertig();
  },
  // Vorburg: Schildmauer mit Wehrgang (+z = außen), Westbau und Rundtürme an beiden Enden, Tor mit Zugbrücke
  wildvor_b() {
    const h = new FHaus(99.1, 16.9, 8, 9.6), B = h.B, R = h.R, w = BW.w, fe = { k: BW.k, kb: 0.12 }; h.tief = 15; const T = (...a) => { const t = h.teil(...a); t.tief = 16; return t; };
    const m = T(5.9, 0, 49, 5.2, [7.6, 8.3], 9.6), st = [[99, w]]; m.wand(st, [2, 3]); m.dach(MT.ROOF_R, { o: 0.5, g: 0 });
    // Außenmauer mit Tor, innen Mauer bis zum Wehrgang und Fachwerkbrüstung
    B.mt(MT.PLASTER); m.wf(B, 0, [[-24.5, -8], [-8.6, -8], [-8.6, 8.3], [-24.5, 8.3]], 0, w); m.wf(B, 0, [[-2.2, -8], [24.5, -8], [24.5, 8.3], [-2.2, 8.3]], 0, w); mhLoch(m, 0, -8.6, -2.2, -8, 8.3, m.bogen(-5.4, 4.2, 2.6, 2.9, 1), w, MT.PLASTER); B.mt(MT.STONE); m.wf(B, 0, [[-7.1, 4.2], [-6.7, 4.2], [-6.7, 5.9], [-7.1, 5.9]], 0.06, 0xb0a084); m.wf(B, 0, [[-4.1, 4.2], [-3.7, 4.2], [-3.7, 5.9], [-4.1, 5.9]], 0.06, 0xb0a084); B.mt(MT.PLAIN); m.wf(B, 0, [[-6.9, 4.1], [-3.9, 4.1], [-3.9, 7.3], [-6.9, 7.3]], -2.2, 0x3a2c22); beF(m, 0, [-5.4], 7.35, 0.9, 0.6, { ...fe, r: 2 }); for (const u of [-20, -14, 2, 9, 16, 22]) { beS(m, 0, u, 5.6); beS(m, 0, u + 1.6, 1.8); }
    B.mt(MT.PLASTER); m.wf(B, 1, [[-24.5, -16], [24.5, -16], [24.5, 4.6], [-24.5, 4.6]], 0, w); B.mt(MT.PLAIN); m.wf(B, 1, [[-24.5, 4.6], [24.5, 4.6], [24.5, 7.6], [-24.5, 7.6]], -0.9, 0x6b5a4a); for (let i = 0; i < 20; i++) { const u = -24.3 + i * 2.557; m.ka(B, 1, u, 4.6, 0.18, 3.0, -0.2, 0, BW.holz); } m.ka(B, 1, 0, 4.55, 49, 0.2, -0.2, 0.03, BW.holz); m.ka(B, 1, 0, 5.6, 49, 0.16, -0.2, 0.02, BW.holz); m.ka(B, 1, 0, 4.75, 49, 0.85, -0.14, -0.04, 0xe9e0cc); m.to(1, 5.4, 2.6, 3.2, 0x3a2c22, { b: 1, k: 0xb0a084 }); m.to(1, -14, 1.1, 2.1, BW.holz, { k: 0xb0a084 }); m.to(1, 16, 1.1, 2.1, BW.holz, { k: 0xb0a084 });
    // Westbau an der Mauer
    const a = T(-28, -2.95, 19.2, 10.9, [4.5, 8.2], 9.6, 3.1); a.wand(st); a.dach(MT.ROOF_R, { o: 0.4, g: 0.1 }); beR(a, 1, beN(6, -8, 8), [2.4, -1.4, -5], 0.95, 1.3, fe); for (const u of [-6, 0, 6]) beS(a, 0, u, 4.6); beF(a, 2, [-3], 1.2, 0.9, 1.3, fe);
    // Westlicher Turmbau: Giebelhaus mit rundem Südende
    const b = T(-43.5, 0, 11.6, 11.6, 7.2, 12.2, 0, true); b.wand(st, [2, 0, 1]); b.dach(MT.ROOF_R, { o: 0.4, g: 0.2, ein: -1 }); beR(b, 2, [-3.2, 0, 3.2], [3.6, -0.4, -4.4], 0.95, 1.3, fe); beF(b, 2, [-1.5, 1.5], 7.6, 0.85, 1.2, fe); beR(b, 0, [-3, 1.4], [3.6], 0.9, 1.2, fe); beR(b, 1, [-1.4, 3], [3.6, -0.4], 0.9, 1.2, fe);
    const rund = (x, z, r, e, f, fz, c, n) => { B.mt(MT.PLASTER).cyl(r, r + 0.2, e + 16, 20, x, -16, z, w); B.mt(MT.PLAIN); R.mt(MT.ROOF_R); for (let i = 0; i < 10; i++) { const p = (k) => { const t = Math.PI * (k / 10); return h.w3(x + Math.cos(t) * (r + 0.45), e - 0.2, z + Math.sin(t) * (r + 0.45)); }; h.fl(R, [p(i + 1), p(i), h.w3(x, f, fz)], c); } R.mt(MT.PLAIN); for (const t of n) for (const y of [3.4, -2.4]) { const q = [x + Math.sin(t) * (r + 0.08), z + Math.cos(t) * (r + 0.08)]; B.box(1.4, 0.65, 0.16, q[0], y - 0.2, q[1], BW.fl, t); B.box(1.0, 0.26, 0.2, q[0], y, q[1], 0x1a1715, t); } };
    rund(-43.5, 2.4, 5.9, 7.2, 12.4, 2.4, PAL.snow, [-1.2, -0.4, 0.5]);
    // Östlicher Turmbau: moosiges Dach, rundes Südende
    const e = beTeil(h, 40.6, -1.4, 1.3, 13.2, 13.4, 8.3, 13.6), moos = 0x8f9c8a; e.tief = 16; e.rc = moos; e.wand(st, [0, 1, 3]); e.dach(MT.ROOF_R, { o: 0.4, g: 0.2, ein: 1 }); beR(e, 3, [-4, -1.3, 1.3, 4], [4.4, 0.8], 0.9, 1.3, fe); beF(e, 3, [-1.4, 1.4], 8.6, 0.8, 1.1, fe); beR(e, 0, [-3, 1], [4.4], 0.9, 1.2, fe); beR(e, 1, [-3, 1], [4.4], 0.9, 1.2, fe); rund(42.6, 2.4, 6.4, 8.3, 13.8, 5, moos, [-1, -0.2, 0.7, 1.5]); { const t = mhWand(T(32, -1.6, 5.4, 8, 8.3, 8.3)); t.wand(st); beMantel(h, [[34.9, -6], [29.2, -6], [29.2, 2.9], [34.9, 2.9]], 8.2, [[34.9, 0], [29.2, 0], [29.2, 0], [34.9, 0]], 9.6, MT.ROOF_R); }
    // Torbrücke mit zwei Pfeilern und Zugbrückenbalken
    { const x = 0.5, z0 = 2.4, z1 = 21, y0 = 4.2, y1 = 6.3, yb = (z) => y0 + (y1 - y0) * (z - z0) / (z1 - z0), Q = (dx, z, d) => [x + dx, yb(z) + d, z]; B.mt(MT.BOARD); h.fl(B, [Q(-1.8, z0, 0), Q(-1.8, z1, 0), Q(1.8, z1, 0), Q(1.8, z0, 0)], 0x8a7a68); h.fl(B, [Q(1.8, z0, -0.35), Q(1.8, z1, -0.35), Q(-1.8, z1, -0.35), Q(-1.8, z0, -0.35)], 0x4e3c2e);
      for (const q of [-1, 1]) { const f = (P) => h.fl(B, q > 0 ? P : P.reverse(), 0x5c5a4a); f([Q(q * 1.8, z1, -0.35), Q(q * 1.8, z0, -0.35), Q(q * 1.8, z0, 0.05), Q(q * 1.8, z1, 0.05)]); for (const d of [0.35, 0.75, 1.1]) limbBox(B, Q(q * 1.75, z0 + 1, d), Q(q * 1.75, z1, d), 0.1, 0.12, 0x5c5a4a); for (let i = 0; i < 7; i++) B.box(0.14, 1.2, 0.14, x + q * 1.75, yb(z0 + 1.2 + i * 2.35), z0 + 1.2 + i * 2.35, 0x5c5a4a); limbBox(B, [x + q * 1.3, -1, 8.5], [x + q * 1.3, yb(13) - 0.3, 13], 0.28, 0.28, 0x4e3c2e); }
      B.mt(MT.PLASTER); for (const q of [-1, 1]) { const u = x + q * 2.6, a = u - 0.7, b = u + 0.7; B.box(1.4, 18, 3.4, u, -8, 7.6, w); h.fl(B, [[a, 10, 5.9], [a, 10, 9.3], [a, 11.8, 5.9]], w); h.fl(B, [[b, 10, 9.3], [b, 10, 5.9], [b, 11.8, 5.9]], w); h.fl(B, [[b, 10, 5.9], [a, 10, 5.9], [a, 11.8, 5.9], [b, 11.8, 5.9]], w); R.mt(MT.ROOF_R); h.fl(R, [[a - 0.2, 9.85, 9.6], [b + 0.2, 9.85, 9.6], [b + 0.2, 12.05, 5.7], [a - 0.2, 12.05, 5.7]], PAL.snow); R.mt(MT.PLAIN); } B.mt(MT.PLAIN); B.box(4.4, 0.4, 0.4, x, 9.4, 6.6, BW.holz); for (const q of [-1, 1]) B.tube([[x + q * 1.4, 9.5, 6.6], Q(q * 1.6, 11.5, 0.1)], 0.04, 0x3a3a3c, 4); }
    h.lights.push([0.5, 7, 3.8, 8]);
    return h.fertig();
  },
  // Scheune vor der Burg: Bruchstein, Bretter, rotes Ziegeldach. −x = Giebel zum Parkplatz
  wildhof_b() { const h = beH(14.9, 8.3, 4.1, 8.7), B = h.B; h.tief = 2.5; h.wand([[2.4, 0xc4b69c, MT.STONE], [99, 0x6b5442, MT.BOARD]]); h.dach(MT.ROOF_R, { o: 0.6, g: 0.4 }); B.mt(MT.BOARD); h.ka(B, 1, 0, 0, 3.4, 3.6, 0, 0.12, 0x5a4232); h.ka(B, 0, 2, 0, 1.4, 2.2, 0, 0.12, 0x5a4232); B.mt(MT.PLAIN); for (const s of [2, 3]) { beF(h, s, [-2, 2], 1.0, 0.9, 0.9, { k: 0x9a8a70 }); beF(h, s, [0], 5.4, 0.8, 1.0, { k: 0x5a4232 }); } return h.fertig(); },
  // Ruine Kallenberg: Bergfried aus Buckelquadern (unten) und glattem Kalkstein, Reste von Schildmauer und Palas
  kallen_b() {
    const h = new FHaus(38.2, 24.2, 9, 20), B = h.B, q1 = 0xa39a86, q2 = 0xc9bd9f, dk = 0x1e1a16, U = -12;
    const t = beTeil(h, -13.1, 6.15, Math.PI / 4, 8.4, 8.4, 20, 20); t.um = () => []; const kr = [[[-4.2, 20.4], [-3.4, 20.9], [-2.6, 20.2], [-0.6, 19.6], [0.4, 20.6], [1.4, 21.5], [2.2, 20.8], [3.4, 20.1], [4.2, 20.9]], [[-4.2, 20.6], [-3.2, 20.2], [-1.4, 19.4], [0.6, 19.0], [2.4, 19.6], [3.4, 20.6], [4.2, 20.4]], [[-4.2, 20.6], [-3.2, 20.0], [-1, 19.2], [1.6, 19.4], [3.2, 20.4], [4.2, 20.9].slice()], [[-4.2, 20.9], [-3, 20.2], [-1, 19.5], [1, 19.8], [3, 20.4], [4.2, 20.6]]];
    for (let s = 0; s < 4; s++) { B.mt(MT.STONE); t.wf(B, s, [[-4.2, U], [4.2, U], [4.2, 9.6], [-4.2, 9.6]], 0.08, q1); for (const k of [-1, 1]) t.ka(B, s, k * 4.15, U, 0.3, 21.6, -0.1, 0.12, 0xb4ab96); const P = kr[s].slice().sort((a, b) => a[0] - b[0]); for (let i = 0; i < P.length - 1; i++) { const [a, ya] = P[i], [b, yb] = P[i + 1]; t.wf(B, s, [[a, 9.6], [b, 9.6], [b, yb], [a, ya]], 0, q2); const I = (u, y) => t.p(s, clamp(u, -2.3, 2.3), y, -1.9); h.fl(B, [t.p(s, a, ya, 0), t.p(s, b, yb, 0), I(b, yb), I(a, ya)], 0xa89e86); h.fl(B, [I(b, 15.5), I(a, 15.5), I(a, ya), I(b, yb)].map((v) => v), 0x8f866f); } B.mt(MT.PLAIN); }
    B.mt(MT.STONE); h.fl(B, [[-2.4, -2.4], [-2.4, 2.4], [2.4, 2.4], [2.4, -2.4]].map(([x, z]) => t.w3(x, 15.6, z)), 0x6f6a55); B.mt(MT.PLAIN);
    for (const [s, u] of [[2, -0.6], [1, 0.4], [3, 0.6]]) { t.wf(B, s, t.bogen(u, 12.3, 1.5, 2.9, 1), 0.05, 0xb0a487); t.wf(B, s, t.bogen(u, 12.5, 0.95, 2.45, 1), 0.08, dk); for (const k of [-0.9, 0.9]) t.wf(B, s, [[u + k - 0.16, 11.5], [u + k + 0.16, 11.5], [u + k + 0.16, 11.9], [u + k - 0.16, 11.9]], 0.06, dk); } B.mt(MT.BOARD); t.ka(B, 1, 3, 16.8, 0.2, 0.2, 0, 1.2, 0x5a4636); B.mt(MT.PLAIN);
    const mw = 0xb8ad94; beMauerwerk(h, [-8.2, -8.6], [2.5, -12.0], U, [[0, 8.2], [0.12, 10.2], [0.3, 11.4], [0.5, 11.0], [0.7, 10.4], [0.86, 11.2], [1, 10.4]], 1.3, mw); beMauerwerk(h, [2.5, -12.0], [19, -2.2], U, [[0, 10.4], [0.15, 9.4], [0.35, 9.0], [0.55, 8.2], [0.7, 8.8], [0.85, 7.2], [1, 6.4]], 1.3, mw);
    beMauerwerk(h, [18.6, -1.8], [9.6, 9.4], U, [[0, 6.4], [0.1, 9.4], [0.3, 13.6], [0.45, 15.8], [0.6, 16.2], [0.75, 15.0], [0.9, 14.4], [1, 13.2]], 1.4, mw); beMauerwerk(h, [9.6, 9.4], [-7.6, 7.0], U, [[0, 13.2], [0.1, 11.6], [0.25, 10.4], [0.4, 9.2], [0.52, 9.8], [0.7, 8.8], [0.85, 9.4], [1, 9.8]], 1.3, mw);
    { const v = beWand(h, [9.6, 9.4], [18.6, -1.8], 12); v.wf(B, 0, v.bogen(0.6, 9, 0.5, 1.7, 1), 0.06, dk); v.wf(B, 0, v.bogen(-2.6, 5.6, 0.4, 1.4), 0.06, dk); const u = beWand(h, [2.5, -12], [-8.2, -8.6], 9); u.wf(B, 0, u.bogen(0.4, 5.6, 0.35, 1.3), 0.06, dk); }
    return h.fertig();
  },
};

// Fernmodelle (Form wie in fridingen.js)
const BEURON_FERN = {
  kirche_b: { L: 58, w: 0xe6c8a6, cx: 1, t: [-9.25, 12.1, 5.9, -5, 33.5, 42, 0xe6c8a6, 0x33383c] }, gnaden_b: { rc: BE.wein, w: 0xdccba4, walm: 1, T: 14, cz: -1.5 }, mittel_b: { rc: BE.wein, w: BE.putz },
  suedfl_b: { rc: BE.wein, w: BE.creme, sg: [3] }, klerikat_b: { rc: BE.wein, w: BE.creme }, biblio_b: { rc: BE.wein, w: BE.creme, sg: [2, 3] }, refekt_b: { rc: BE.wein, w: 0xf3dfc6 },
  gaeste_b: { rc: BE.alt, w: BE.apricot, L: 28, T: 10.3, cz: 15.25, walm: 1, q: [[6.9, 0.2, 20.4, 12.3, 13.7, 21.5, 1], [7.3, -15.35, 12.6, 11, 15.7, 21.7]], t: [7.4, 15.25, 1.7, 20, 23, 26, BE.weiss, 0x3e4a50] },
  pforte_b: { w: BE.apricot, d: MT.METAL }, kunst_b: { w: 0xf0dcc0, L: 20.2, cx: 3.5, f: 10.5, m: MT.PLASTER, s: 5, k: 0xb9aa8a, km: MT.STONE, q: [[-10.1, -1, 7, 9.2, 9, 12.5]] }, kunst2_b: { w: 0xf0dcc0, s: 5, k: 0xb9aa8a, km: MT.STONE },
  gruft_b: { w: 0xdcc79c, d: MT.METAL, walm: 1 }, laden_b: { w: 0xefe9dc, d: MT.METAL }, ostgang_b: { w: BE.creme, d: MT.ROOF_G }, schreiner_b: { rc: BE.wein, w: BE.weiss }, schneider_b: { w: 0xf1e6bb },
  verlag_b: { rc: BE.dunkel, w: 0xf3e7cd }, verlag2_b: { rc: BE.alt, w: 0xf4eedd }, arkaden_b: { w: 0xb5a37c, m: MT.STONE, tief: 5, q: [[0.2, 69.6, 6, 6, 5.4, 8.1]] }, garten_b: { leer: 1 },
  betrieb_b: { d: MT.ROOF_G, w: 0xf1e7cd, L: 34.6, T: 10.1, cx: 14.3, cz: -0.6, q: [[-10.3, -3.8, 15, 8, 7, 12.1], [-14.4, 1, 13, 6.8, 7.8, 11.8, 1], [-24.3, 2.6, 13, 8.2, 4, 5]] },
  wild_b: { w: BW.w, tief: 20, L: 21.4, T: 15.8, cx: -12.8, cz: -19.4, e: 8, f: 18, q: [[-21, 3, 26, 6, 3.8, 5.6, 1], [5, -2, 26, 6, 3, 4.9, 1], [8, 18, 34, 19, 7, 16.8]], tt: [], t: [-7.6, 24, 10.5, -20, 12, 20.6, BW.w, 0xb0583c] }, wildvor_b: { w: BW.w, tief: 15, L: 78, T: 5.2, cx: -8.6, q: [[-28, -2.95, 19.2, 10.9, 6, 9.6], [-43.5, 2, 15, 11.6, 7.2, 12.2, 1], [41.6, 0, 16, 13.4, 8.3, 13.6, 1]] },
  wildhof_b: { w: 0x6b5442, m: MT.BOARD, s: 2.4, k: 0xc4b69c, km: MT.STONE }, kallen_b: { w: 0xb8ad94, m: MT.STONE, tief: 6, d: MT.STONE, rc: 0xa89e86, L: 9, T: 1.4, cx: 14, cz: 4, e: 14, f: 14.6, q: [[1, 8.4, 16, 1.4, 9, 9.6], [-3, -10, 11, 1.4, 10, 10.6], [10, -7, 15, 1.4, 8, 8.6]], t: [-13.1, 6.15, 8.4, -6, 20.2, 20.4, 0xbdb299, 0x8f866f] },
  pelikan_o: { rc: BE.dunkel, w: 0xf2ede2, L: 31.5, cx: 2.9, walm: 1, q: [[-14, 5.1, 14, 9.7, 8.5, 14.6]] }, pelneb_o: { rc: BE.dunkel, w: 0xefe7d6, T: 10.5, cz: -6.35, m: MT.FACH, s: -2, k: BO.kalk, km: MT.STONE }, abort_o: { rc: BE.alt, w: 0xdccba4, walm: 1 },
  brau_o: { w: 0xf3dfba, d: MT.ROOF, L: 23.5, T: 8.4, cx: -1.6, cz: 3.1, q: [[-1.55, 4.9, 5.4, 5.2, 3.6, 7.3, 1], [-1.55, -3.1, 8.8, 6.4, 2.9, 7.2, 1]] }, schule_o: { rc: BE.dunkel, w: 0xe5bd7c, s: 3.2, k: 0xdedbd2, L: 15, T: 10.1, cx: 3.6, cz: 1.85 },
  villa_o: { rc: BE.alt, w: 0xf6e2c6, walm: 1, T: 8.9, cz: -0.75, q: [[0.8, 0.4, 9.6, 6.6, 8.4, 12.2, 1]], t: [4.7, 3.4, 3.4, -3, 11, 14, 0xf6e2c6, 0x8a4430] }, schaefer_o: { w: 0xe9e3d3, d: MT.ROOF, T: 11.2, q: [[-1.1, 0.7, 11.8, 6.2, 9, 12.4, 1]] },
  stern_o: { w: 0xefeae4, d: MT.ROOF, L: 18, T: 10.6, cx: -1.7, cz: -1.6, q: [[0.6, -1.4, 12.4, 10.2, 5.7, 9.9, 1], [12.9, 3.15, 12, 7.7, 2.9, 4.9], [-14.8, -1.2, 8.2, 11.4, 5.2, 5.4]] }, haertl_o: { rc: BE.alt, w: 0xe3b892, L: 13.4, T: 15.4, cx: -4.2, cz: -0.3, walm: 1, q: [[5.8, -3.4, 7, 6.2, 5.2, 7.4]] },
  wolter2_o: { rc: BE.alt, w: 0xdba87a, T: 7.6, cz: -2.8, q: [[0.1, 0.9, 11.2, 7.6, 5.2, 10.5, 1]] }, wolter3_o: { w: 0xf1ebd9, d: MT.ROOF_G, L: 15.2, T: 10.2, cx: -3.3, cz: -1.1, q: [[-7.1, 1.4, 9.4, 7.6, 7.5, 11.4, 1]] },
  pilger_o: { rc: BE.alt, w: 0xcfbd9c, m: MT.FACH, s: 3, k: 0xcdb498, L: 34.7, T: 18.1, cx: 2.75, cz: -0.85, q: [[10.9, 0.5, 21, 10, 14.7, 17.2, 1]] }, pneben_o: { w: 0xcfae86, L: 21.5, T: 9.1, cx: 4.8, cz: 2.35, q: [[-11.4, 5.7, 15.8, 7.4, 4.1, 7.2, 1], [-4.8, -7.8, 20.6, 11, -0.2, 2.4]] },
  gregor_o: { rc: BE.alt, w: 0xf3d8cb, L: 23, T: 13, cx: -1.3, cz: 7.1, q: [[9.6, -5.9, 14.6, 10.6, 10.9, 15, 1]] }, wolter11_o: { w: 0xeda27a, d: MT.ROOF_G, L: 11.8, T: 9.8, cx: -1.3, q: [[-2.7, -5.6, 10.6, 5.7, 6.4, 9.2, 1]] }, wolter12_o: { w: 0xf0f0ec, d: MT.ROOF_G, T: 10.9, cz: 1.3 },
  wolter13_o: { rc: BE.dunkel, w: 0x96293a, s: 3.9, k: BE.weiss, walm: 1, L: 21.2, T: 9.5, cz: 3, q: [[6.2, -3.2, 9, 8.7, 7.3, 11.6, 1]], t: [8.9, 6.2, 3.8, -5, 10.6, 13.6, BE.weiss, 0x4a4640] }, wolter14_o: { w: 0xf2e7be, L: 10.7, T: 8.1, cx: 2.9, cz: 1.7, q: [[-4.3, -1.3, 9, 8, 3.2, 8.3, 1]] },
  bahnhof_o: { w: 0xdccbc8, s: 3.5, k: 0xd6b9a6, L: 14.3, T: 10.1, cx: -4.15, cz: -1.95, q: [[11.9, -2, 18, 8, 3.6, 4.7]] }, bahnwc_o: { w: 0xd6c4a2, m: MT.BOARD, walm: 1 }, fk2_o: { rc: BE.dunkel, w: 0xf6eac0, t: [10.4, 5.1, 2.1, 2, 9, 13.3, 0xf6eac0, 0x4a4038] }, fk4_o: { rc: BE.alt, w: 0xe9ddc6, walm: 1 }, fk6_o: { rc: BE.wein, w: 0xf3ebce },
  donau3_o: { w: 0xf1ecdf, d: MT.ROOF }, donau5_o: { rc: BE.dunkel, w: 0xf4f3ee, walm: 1 }, donau13_o: { rc: BE.alt, w: 0x6e2c28, m: MT.SCHINDEL, s: 3.8, k: 0xe9bd96, T: 9 }, as6_o: { rc: BE.alt, w: 0xf3f2ec, L: 9.4, T: 8.6, cx: -0.9 }, as10_o: { rc: BE.alt, w: 0xf5f3ec, walm: 1 }, as12_o: { rc: BE.dunkel, w: 0xf1ecdc, walm: 1 },
  hubertus_o: { rc: BE.alt, w: 0x8a5236, m: MT.SCHINDEL, s: 4.6, k: 0xf0e0b2, T: 12.9, cz: 1.5, q: [[-1.3, -3.2, 9.4, 6, 6.6, 9.6, 1]] }, waldeck_o: { w: 0xf4f0e8, L: 21.4, T: 12.2, cz: 1, q: [[-5.3, 2.2, 13.6, 11.4, 8.8, 14.8, 1]], t: [9.9, 5.9, 4.4, -5, 10.3, 14, 0xf4f0e8, 0x9a4632] }, buchh6_o: { w: 0xf2f1ec, d: MT.ROOF_G, T: 10.9 },
  scheuer_o: { w: 0x5e5148, m: MT.BOARD, d: MT.ROOF_G, q: [[-9, 0, 13.4, 6, 4.8, 8, 1], [9, 0, 13.4, 6, 4.8, 8, 1]] }, feuerw_o: { rc: BE.alt, w: 0xf1ece0 }, forst_o: { rc: 0xd0a890, w: 0x6b3a26, m: MT.SCHINDEL, s: 2.7, k: 0xeed79c, e: 3, f: 11.4 }, bruecke_o: { rc: BE.alt, w: 0xb79a62, m: MT.SCHINDEL, tief: 0.4 },
  jaeger_o: { w: 0x4a2a24, m: MT.BOARD, s: -3.3, k: 0xd6d2ca, d: MT.ROOF, tief: 8, L: 23, T: 12.4, cx: 0.4, cz: 2.5, q: [[16.4, 3.95, 9.2, 9.3, 4.4, 7, 0, [[-3.3, 0xd6d2ca], [-0.35, 0xf3efe6, MT.FACH], [99, 0xb26a42, MT.BOARD]]]] }, jscheune_o: { w: 0x5a3a2a, m: MT.BOARD, tief: 4 }, jgarten_o: { w: 0x6b4a34, m: MT.BOARD, tief: 3, T: 5, cz: 0.4, q: [[4.1, -1.5, 8, 6.8, 1.9, 3.5, 1]] }, trafo_o: { rc: BE.alt, w: 0xf1ede6 }, steg_o: { leer: 1 },
  hof_o: { rc: 0xffc9a0, w: 0xf5f1e6 }, hofs_o: { rc: BE.alt, w: 0x4a372c, m: MT.BOARD, L: 11.8, cx: -2.6, q: [[5.9, 0.6, 5.2, 7, 2.5, 5.2]] }, hofh_o: { w: 0x5a4a3e, m: MT.BOARD, d: MT.ROOF_G },
  ziegel_o: { rc: BE.alt, w: 0xf4f1e9, T: 11.4, cz: -0.7 }, ziegel2_o: { rc: BE.alt, w: 0xeee6d6, L: 20.8, T: 12.6, cx: 2.1, cz: 3.7, q: [[6.9, -6.4, 7.6, 11, 5.1, 8.3, 1]] }, zback_o: { rc: 0xb8b890, w: 0xefeade }, zkapelle_o: { rc: BE.alt, w: 0xefd9a2 }, zschopf_o: { w: 0xa58a68, m: MT.LOG }, ziegel3_o: { rc: BE.alt, w: 0xf1ece0 },
};
const STADT = { ...FRIDINGEN, ...ANLAGEN, ...MUEHLHEIM, ...BEURON, ...BEURON_ORT, ...BURGEN }, STADT_FERN = { ...FRIDINGEN_FERN, ...ANLAGEN_FERN, ...MUEHLHEIM_FERN, ...BEURON_FERN };
