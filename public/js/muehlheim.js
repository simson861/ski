'use strict';
// Echte Häuser von Mühlheim an der Donau (Oberstadt, Altstadt, Bahnhof) und Schloss Bronnen, nach Fotos nachgebaut. Lage,
// Grundriss und Höhen: amtliches 3D-Gebäudemodell (LoD2, LGL Baden-Württemberg) und 1-m-Geländemodell, Fassaden, Farben,
// Fachwerk, Läden, Tore von den Fotos. Baukasten, Koordinaten und Wandnummern wie in fridingen.js. Höhen zählen vom höheren
// Boden am Haus (Straßenseite); am Hang reichen die Mauern mit h.tief weiter hinunter.

const MH = { rot: 0x8e2027, lade: 0x7c2226, braun: 0x5a3424, schwarz: 0x2c211c, gruen: 0x2f6b50, gelb: 0xf0dc9a, weiss: 0xf4f1ea, creme: 0xece2c4, stein: 0xc9b98c, grau: 0xaeb2b4, dach: 0x46505a };

// Walmdach über x0…x1 / z0…z1 mit First r0…r1 bei z = v, o Überstand; k: Knick [Höhe, Einzug] (gebrochenes Dach)
function mhWalm(h, x0, x1, z0, z1, e, f, r0, r1, v, o = {}) {
  const ue = o.o ?? 0.6, R = h.R, B = h.B, W = (p) => h.w3(p[0], p[1], p[2]), ring = (d, y) => [[x0 - d, y, z0 - d], [x1 + d, y, z0 - d], [x1 + d, y, z1 + d], [x0 - d, y, z1 + d]];
  const rc = h.rc ?? PAL.snow, loft = (a, b) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; h.fl(R, [a[j], a[i], b[i], b[j]].map(W), rc); } };
  const y0 = e - ue * 0.7; let a = ring(ue, y0 + 0.2);
  B.mt(MT.BOARD); h.fl(B, ring(ue, y0).map(W), o.br ?? PAL.woodD); { const c = ring(ue, y0), d = ring(ue, y0 + 0.2); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; h.fl(B, [c[j], c[i], d[i], d[j]].map(W), o.br ?? PAL.woodD); } } B.mt(MT.PLAIN);
  R.mt(o.m ?? MT.ROOF_R);
  if (o.k) { const b = ring(-o.k[1], o.k[0]), c = ring(-o.k[1] + 0.25, o.k[0] + 0.05); loft(a, b); loft(c, ring(-o.k[1], o.k[0] + 0.3)); a = ring(-o.k[1], o.k[0] + 0.3); }
  const p = [r0, f + 0.2, v], q = [r1, f + 0.2, v];
  for (const P of [[a[1], a[0], p, q], [a[3], a[2], q, p], [a[2], a[1], q], [a[0], a[3], p]]) h.fl(R, P.map(W), rc);
  R.mt(MT.PLAIN);
}
// Umriss ohne Giebel (Walmdach)
const mhWand = (h) => { h.um = (s) => { const b = h.hb(s); return [[-b, -h.tief], [b, -h.tief], [b, h.e[0]], [-b, h.e[0]]]; }; return h; };
// Wand mit Bogenöffnung: von u0 bis u1, unten y0, oben y1; P Umriss der Öffnung (h.bogen)
function mhLoch(h, s, u0, u1, y0, y1, P, c, m, at) {
  const B = h.B, a = P[0][0], b = P[1][0], bg = P.slice(2); B.mt(m);
  h.wf(B, s, [[u0, y0], [a, y0], [a, y1], [u0, y1]], 0, c, at); h.wf(B, s, [[b, y0], [u1, y0], [u1, y1], [b, y1]], 0, c, at);
  for (let i = 0; i < bg.length - 1; i++) { const p = bg[i], q = bg[i + 1]; h.wf(B, s, [q, p, [p[0], y1], [q[0], y1]], 0, c, at); }
  B.mt(MT.PLAIN);
}
// Aufzugsgaube: hohes Türchen unter eigenem Satteldach mit Kranbalken (Seite s, Mitte u, Unterkante y)
function mhKran(h, s, u, w, y, hh, c, tor) {
  const hz = s ? h.z + h.v : h.z - h.v, e = h.e[s ? 0 : 1], m = (h.f - e) / hz, at = h.z - (y - e) / m, T = Math.min(at + (s ? h.v : -h.v), (hh + 1.2) / m + 0.3), cz = (s ? -1 : 1) * (at - T / 2);
  const g = h.teil(h.quer ? (s ? -1 : 1) * (at - T / 2) : u * (s ? -1 : 1), h.quer ? -u * (s ? -1 : 1) : cz, T, w, y + hh, y + hh + w * 0.42, 0, !h.quer); g.tief = -y;
  const vs = s ? 2 : 3; g.wand([[99, c]], [vs, 0, 1]); g.dach(MT.ROOF_R, { o: 0.25, g: 0.45, rinne: 1, ein: s ? -1 : 1 }); // Wand 3 liegt bei +z, Wand 2 bei −z
  g.to(vs, 0, w * 0.55, hh * 0.86, tor, { y: y + 0.1, k: MH.schwarz, t: 1 });
  const p = g.p(vs, 0, y + hh + w * 0.2, 0), q = g.p(vs, 0, y + hh + w * 0.2, 1.1); limbBox(h.B, p, q, 0.18, 0.2, 0x5a4a3c);
  return g;
}
// Stadtlaterne
const mhLat = (h, x, z) => { laterne(h.B, x, z, 3.4, 0); h.lights.push([x, 3.6, z, 7]); };

const MUEHLHEIM = {
  // Rathaus, Hauptstraße 16 (Fachwerk, offene Laube). −x = Giebel zum Marktbrunnen, +z = Straße nach Süden
  rathaus_m() {
    const h = new FHaus(20.6, 7.6, 7.6, 13.1), B = h.B, R = h.R, w = MH.weiss, r = MH.rot, X = h.x, Z = h.z;
    // Sockel, Laube mit Eckpfosten und geschwungenen Kopfbändern, Brüstung mit Balustern, hinten geschlossener Teil
    h.bx(20.6, 2.55, 7.6, 0, -2, 0, 0xc9c0aa, MT.STONE); h.bx(9.4, 2.9, 7.0, 5.5, 0.5, 0, w, MT.PLASTER);
    const pf = (x, z) => { h.bx(0.5, 0.5, 0.5, x, 0.55, z, 0xcfc6b4, MT.STONE); h.bx(0.4, 2.8, 0.4, x, 0.9, z, r); };
    const px = [-X + 0.25, -6.9, -3.6, -0.3, 3.0, 6.4, X - 0.25];
    for (const x of px) for (const z of [-Z + 0.25, Z - 0.25]) pf(x, z); pf(-X + 0.25, 0);
    const kb = (s, u, k) => { for (let i = 0; i < 4; i++) { const g = (t) => [u + k * (0.2 + t * t * 0.95), 2.35 + t * 0.95]; const a = g(i / 4), b = g((i + 1) / 4); h.wf(B, s, k > 0 ? [[a[0], a[1]], [b[0], b[1]], [b[0], 3.45], [a[0], 3.45]] : [[b[0], b[1]], [a[0], a[1]], [a[0], 3.45], [b[0], 3.45]], -0.1, r); } };
    for (const s of [0, 1]) for (const x of px) { const u = s ? -x : x; if (u > -X + 1) kb(s, u, -1); if (u < X - 1) kb(s, u, 1); }
    for (const [u, k] of [[-Z + 0.25, 1], [0, -1], [0, 1], [Z - 0.25, -1]]) kb(3, u, k);
    const br = (s, a, b) => { h.ka(B, s, (a + b) / 2, 1.35, b - a, 0.16, -0.3, -0.08, r); h.ka(B, s, (a + b) / 2, 0.62, b - a, 0.14, -0.3, -0.08, r); const n = Math.round((b - a) / 0.26); for (let i = 0; i < n; i++) h.ka(B, s, a + (i + 0.5) * (b - a) / n, 0.76, 0.13, 0.6, -0.22, -0.14, 0x5d7277); };
    br(3, -Z + 0.45, -0.2); br(3, 0.2, Z - 0.45); for (const s of [0, 1]) for (let i = 0; i < 3; i++) if (!(s === 0 && i === 1)) { const a = px[i] + 0.2, b = px[i + 1] - 0.2; br(s, s ? -b : a, s ? -a : b); }
    h.bx(20.4, 0.12, 7.4, 0, 3.42, 0, 0x6b3a2c, MT.BOARD);
    // Obergeschoss, etwas vorkragend, Fachwerk mit Mannfiguren, Giebel
    const o = h.teil(0, 0, 21.1, 8.1, 7.6, 13.1); o.tief = -3.5; o.wand([[99, w]]);
    B.mt(MT.BOARD); h.fl(B, [[-10.55, 3.5, -4.05], [10.55, 3.5, -4.05], [10.55, 3.5, 4.05], [-10.55, 3.5, 4.05]], 0x5b2a24); B.mt(MT.PLAIN);
    for (const s of [0, 1]) { o.fa(s, 3.55, 7.5, s ? '/.|..\\/..|..\\' : '/..|..\\/..|.\\', r, { r: 3, b: 0.26, d: 0, k: 18 }); }
    const fw = { k: r, kb: 0.14, f: FH.rahmen, n: 2, r: 2 };
    o.fe(0, [-8.7, -7.65], 5.0, 0.95, 1.35, { ...fw, bl: 0xd9353a }); o.fe(0, [-4.9, -1.6, 1.6, 4.4, 7.8], 5.0, 0.95, 1.35, fw); o.fe(1, [-7.8, -4.4, -1.6, 1.6, 4.9, 8.2], 5.0, 0.95, 1.35, fw);
    for (const s of [2, 3]) {
      o.fa(s, 3.55, 7.5, '/..\\/..\\', r, { r: 3, b: 0.26, k: 10 }); o.fa(s, 7.75, 10.2, '/\\.//.\\/\\'.slice(0, 8), r, { r: 1, b: 0.24, k: 9 }); o.fa(s, 10.35, 12.6, '/.\\', r, { r: 1, b: 0.2 });
      o.fe(s, [-2.35, -1.3, 1.3, 2.35], 5.0, 0.95, 1.35, { ...fw, bl: s === 3 ? 0xd9353a : undefined }); o.fe(s, [0], 8.6, 0.85, 0.85, { ...fw, bl: s === 3 ? 0xd9353a : undefined });
    }
    o.dach(MT.ROOF_G, { o: 0.75, g: 0.75, br: MH.gruen });
    o.ga(0, [6.6], 1.3, 9.0, 0.7, { m: MT.ROOF_G, c: 0x5b5148 });
    // Uhrtürmchen auf dem Giebel, Glockenlaterne, Kupferhelm
    { const x = -9.2, y = 11.6; B.mt(MT.PLASTER).box(1.6, 4.0, 1.6, x, y, 0, w); B.mt(MT.PLAIN); const t = h.teil(x, 0, 1.6, 1.6, 15.6, 15.6);
      for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(0.2, 4.0, 0.2, x + a * 0.74, y, b * 0.74, r);
      for (let s = 0; s < 4; s++) { for (const yy of [12.9, 13.7]) t.ka(B, s, 0, yy, 1.6, 0.14, 0, 0.05, r); if (s < 2) { t.ka(B, s, 0, 13.95, 1.35, 1.35, 0, 0.06, 0xeceae4); const K = (rr, off, c) => t.wf(B, s, Array.from({ length: 14 }, (_, i) => [Math.cos(i * Math.PI / 7) * rr, 14.62 + Math.sin(i * Math.PI / 7) * rr]), off, c); K(0.6, 0.08, 0x5e6468); K(0.42, 0.1, 0xeceae4); t.ba(s, [0, 14.62], [0.1, 15.1], 0.07, FH.gold, 0.13); t.ba(s, [0, 14.62], [0.28, 14.5], 0.08, FH.gold, 0.13); } else { t.wf(B, s, [[-0.5, 14.1], [0.5, 14.1], [0, 15.2]], 0.06, r); t.wf(B, s, [[-0.3, 14.2], [0.3, 14.2], [0, 14.9]], 0.09, 0x2a2320); } }
      B.box(2.0, 0.14, 2.0, x, 15.6, 0, r); fhHelm(B, [[1.35, 0], [0.62, 0.75]], 4, x, 15.74, 0, FH.kupfer);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; B.box(0.12, 1.1, 0.12, x + Math.cos(a) * 0.45, 16.4, Math.sin(a) * 0.45, r); } B.sphere(0.24, x, 16.9, 0, 0x4a4038);
      fhHelm(B, [[0.8, 0], [0.55, 0.3], [0.22, 0.75], [0.05, 1.7]], 8, x, 17.5, 0, FH.kupfer); B.sphere(0.13, x, 19.3, 0, FH.gold); B.tube([[x, 19.2, 0], [x, 20.2, 0]], 0.03, 0x2b2b30, 4); B.box(0.5, 0.2, 0.03, x - 0.25, 19.9, 0, FH.gold); }
    // Inschrift, Laterne in der Laube, Marktbrunnen (achteckiger Trog, Säule mit Figur)
    h.lights.push([-8, 3.0, 0, 9], [-2, 3.0, 0, 8]);
    { const x = -21.9, z = -1.4; for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; B.mt(MT.STONE).box(2.55, 1.15, 0.35, x + Math.cos(a) * 2.9, -0.2, z + Math.sin(a) * 2.9, 0xc6bda6, Math.PI / 2 - a); B.box(2.7, 0.14, 0.5, x + Math.cos(a) * 2.9, 0.95, z + Math.sin(a) * 2.9, 0xd2cab6, Math.PI / 2 - a); }
      B.mt(MT.PLAIN).cyl(2.75, 2.75, 0.1, 8, x, 0.62, z, 0x3f7f84, 0, 0, Math.PI / 8); B.mt(MT.STONE).cyl(0.42, 0.5, 3.4, 10, x, 0, z, 0x8f9a8a); B.mt(MT.PLAIN).box(1.0, 0.25, 1.0, x, 3.4, z, 0x8f9a8a);
      B.cyl(0.26, 0.36, 1.1, 8, x, 3.65, z, 0x8a8f7e); B.sphere(0.2, x, 4.95, z, 0x8a8f7e); B.box(0.5, 0.22, 0.4, x, 5.1, z, 0x7f8474); limbBox(B, [x + 0.2, 4.6, z], [x + 0.45, 5.15, z + 0.1], 0.13, 0.13, 0x8a8f7e); B.sphere(0.22, x - 0.4, 4.0, z + 0.2, 0x8a8f7e);
      B.mt(MT.BLUMEN); for (const a of [0.8, 2.4, 3.9, 5.5]) B.box(1.0, 0.35, 0.35, x + Math.cos(a) * 1.0, 1.75, z + Math.sin(a) * 1.0, 0xe0563c, -a); B.mt(MT.PLAIN); mhLat(h, x + 1.2, z - 4.4); }
    return h.fertig();
  },
  // Oberes Tor, Hauptstraße 1: Buckelquader, Spitzbogendurchfahrt, verputztes Obergeschoss, Zeltdach. +z = stadtauswärts
  tor_m() {
    const h = mhWand(new FHaus(7.3, 7.7, 9.8, 15.3)), B = h.B, R = h.R, st = MH.stein, p = 0xdfa58c, X = h.x, Z = h.z;
    // Spitzbogen aus zwei Kreisbögen
    const P = (w, k, y) => { const a = w / 2, L = [[-a, -2], [a, -2]]; for (let i = 0; i <= 10; i++) { const t = i / 10, u = a - w * t, q = Math.min(Math.abs(u) / a, 1); L.push([u, y + k * Math.sqrt(1 - Math.pow(q, 1.6))]); } return L; }, O = P(3.7, 2.5, 2.3);
    for (const s of [0, 1]) { mhLoch(h, s, -X, X, -2, 6.6, O, st, MT.STONE); const O2 = P(4.5, 2.95, 2.3); h.B.mt(MT.STONE); for (let i = 2; i < O.length - 1; i++) h.wf(B, s, [O[i + 1], O[i], O2[i], O2[i + 1]], 0.12, 0xb9a77c); for (const k of [-1, 1]) h.wf(B, s, k > 0 ? [[1.85, -2], [2.25, -2], [2.25, 2.3], [1.85, 2.3]] : [[-2.25, -2], [-1.85, -2], [-1.85, 2.3], [-2.25, 2.3]], 0.12, 0xb9a77c); B.mt(MT.PLASTER); h.wf(B, s, [[-X, 6.6], [X, 6.6], [X, 9.8], [-X, 9.8]], 0, p); B.mt(MT.PLAIN); }
    for (const s of [2, 3]) { B.mt(MT.STONE); h.wf(B, s, [[-Z, -2], [Z, -2], [Z, 6.6], [-Z, 6.6]], 0, st); B.mt(MT.PLASTER); h.wf(B, s, [[-Z, 6.6], [Z, 6.6], [Z, 9.8], [-Z, 9.8]], 0, p); B.mt(MT.PLAIN); }
    B.mt(MT.PLASTER); for (let i = 1; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length]; if (i === O.length) continue; h.fl(B, [[a[0], a[1], -Z], [a[0], a[1], Z], [b[0], b[1], Z], [b[0], b[1], -Z]], 0xd8ceb6); } B.mt(MT.PLAIN);
    // Bossenquader als vorstehende Steine
    B.mt(MT.STONE); for (const s of [0, 1, 2, 3]) for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const u = -3.2 + i * 1.28 + (j % 2) * 0.45, y = 0.2 + j * 0.8, hb = h.hb(s) - 0.65; if (Math.abs(u) > hb || (s < 2 && Math.abs(u) < 2.95 && y < 5.3)) continue; h.ka(B, s, u, y + 0.05, 1.1, 0.68, 0, 0.09, (i * 7 + j * 5) % 3 ? 0xcdbd90 : 0xb8a678); } B.mt(MT.PLAIN);
    for (const s of [0, 1]) h.fe(s, [-1.6, 1.6], 7.6, 0.95, 1.15, { k: 0xefe6da, kb: 0.12, s: 0xefe9de, sz: MH.lade, bl: 0xd9353a, n: 2, r: 2 }); for (const s of [2]) h.fe(s, [0], 7.6, 0.8, 1.0, { k: 0xefe6da, s: 0xefe9de, sz: MH.lade });
    mhWalm(h, -X, X, -Z, Z, 9.8, 15.3, -0.3, 0.3, 0, { o: 0.75 });
    B.sphere(0.14, 0, 15.6, 0, FH.gold); B.tube([[0, 15.4, 0], [0, 17.1, 0]], 0.035, 0x2b2b30, 4); B.box(0.7, 0.3, 0.03, 0.3, 16.6, 0, 0x2b2b30);
    B.mt(MT.STONE); for (const x of [-2.6, 2.6]) B.cyl(0.18, 0.22, 0.9, 8, x, 0, Z + 0.9, 0xc9bfa6); B.mt(MT.PLAIN); mhLat(h, -4.2, Z + 1.6); h.lights.push([0, 4, 0, 8]);
    return h.fertig();
  },
  // Gasthaus Altes Stadttor, Grabenstraße 11 und Bergstraße 12: Fachwerkgiebel mit Erker, Anbau mit Terrasse. +z = Straße
  alttor_m() {
    const h = new FHaus(13.3, 21.1, 7.4, 12.6), B = h.B, R = h.R, w = MH.weiss, d = MH.braun, g = MH.gruen, ro = 0xe6c3b4;
    const t = h.teil(-3.6, 5.05, 10.9, 6.0, 7.6, 12.9, 0, true); // First quer: Wand 3 = Giebel zur Straße, Wand 1 = Westseite am Tor
    t.wand([[0.5, 0xb4bcc4], [3.1, ro], [99, w]]); t.dach(MT.ROOF_R, { g: 0.6, o: 0.5, br: g });
    const fz = { k: d, kb: 0.1, f: FH.rahmen, n: 2, r: 2 };
    t.fa(3, 3.15, 5.4, '/.|.|\\', d, { r: 2, k: 8 }); t.fa(3, 5.45, 7.7, '/|..|\\', d, { r: 2 }); t.fa(3, 7.75, 10.0, '/..\\', d, { r: 2 }); t.fa(3, 10.05, 12.3, 'X', d, { r: 1 });
    t.fe(3, [-0.1], 8.3, 1.0, 1.35, { ...fz, s: g }); t.fe(3, [2.2], 6.3, 0.55, 0.6, { ...fz, n: 1, r: 1, s: g }); t.fe(3, [2.2], 3.75, 0.55, 0.6, { ...fz, n: 1, r: 1, s: g }); t.fe(3, [0.35], 10.5, 0.6, 0.6, { ...fz, n: 1, r: 1, s: g });
    t.fa(1, 3.15, 5.35, '/.|..|.\\.', d, { r: 3, k: 9 }); t.fa(1, 5.4, 7.55, '/.|..|.\\.', d, { r: 3 }); t.fe(1, [-3.4, -0.4, 2.9], 5.95, 0.85, 1.25, { ...fz, s: g }); t.fe(1, [-3.4, -0.4, 2.9], 3.7, 0.85, 1.25, { ...fz, s: g }); t.fe(1, [-3.6, -1.6, 0.9, 3.4], 1.15, 0.7, 1.3, { k: 0xd9cfc8, f: 0x3a4550, n: 1, r: 2 });
    // vieleckiger Erker auf der Giebelmitte
    { const c = t.p(3, -0.2, 0, 0.25), n = 6, e = (y, r) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [c[0] + Math.cos(a) * r, y, c[2] + Math.sin(a) * r * 0.75]; }), a = e(4.55, 1.15), b = e(5.0, 1.15), q = e(6.25, 1.15), o = e(4.1, 0.5), k = e(6.25, 1.4), sp = [c[0], 7.1, c[2] - 0.2];
      for (let i = 0; i < n; i++) { B.mt(MT.PLASTER); h.fl(B, [o[i], o[i + 1], a[i + 1], a[i]].reverse().reverse(), d); h.fl(B, [a[i], a[i + 1], q[i + 1], q[i]], 0xf0ece2); const m = (P, Q, s) => [lerp(P[0], Q[0], s), 0, lerp(P[2], Q[2], s)], l = m(b[i], b[i + 1], 0.12), r = m(b[i], b[i + 1], 0.88), f = 1.03, sc = (v, y) => [c[0] + (v[0] - c[0]) * f, y, c[2] + (v[2] - c[2]) * f]; h.fl(h.W, [sc(l, 5.0), sc(r, 5.0), sc(r, 6.15), sc(l, 6.15)], PAL.win); h.fl(B, [k[i], k[i + 1], sp], 0x4d6258); } B.mt(MT.PLAIN); }
    t.to(3, -0.3, 1.1, 2.2, 0x3a2c22, { k: 0x8a8f94, gl: 1 }); t.fe(3, [-2.1, 1.6], 1.1, 0.75, 1.1, { k: 0xd9cfc8, f: 0x3a3026 });
    { const p = t.p(3, 1.4, 6.9, 0.05), q = t.p(3, 1.4, 6.9, 1.7); B.tube([p, q], 0.04, 0x23211f, 4); B.box(1.5, 0.95, 0.08, q[0], 5.75, q[2] - 0.2, 0x26241f, Math.PI / 2); B.box(1.2, 0.12, 0.1, q[0], 6.3, q[2] - 0.2, FH.gold, Math.PI / 2); B.box(1.0, 0.12, 0.1, q[0], 6.05, q[2] - 0.2, FH.gold, Math.PI / 2); }
    // Anbau rechts mit großem rotem Dach und Gaube, Eingang mit Vordach
    const a = h.teil(3.0, 6.4, 7.2, 8.2, [6.6, 4.3], 9.6, -1.6); a.wand([[2.7, ro], [99, w]], [0, 1, 2]); a.fa(0, 2.75, 4.3, '|/..\\|./', d, { r: 1 }); a.dach(MT.ROOF_R, { g: 0.35, o: 0.7, ein: -1, br: g });
    a.ga(0, [0.2], 2.2, 5.7, 1.15, { c: 0x8a6a4c, n: 2, fw: 0.85 }); a.fe(0, [-2.3], 0.8, 1.6, 1.6, { k: 0x4a3426, f: 0x3a2c22, n: 3, g: 7 }); a.fe(0, [2.8], 1.0, 0.9, 1.2, { k: 0x4a3426, f: 0x3a4a3a }); a.to(0, 1.1, 1.2, 2.2, 0x3a2c22, { gl: 1, k: 0x8a5a44 });
    R.mt(MT.ROOF_R); h.fl(R, [a.p(0, 0.1, 2.5, 1.5), a.p(0, 2.1, 2.5, 1.5), a.p(0, 2.1, 3.3, 0.05), a.p(0, 0.1, 3.3, 0.05)], PAL.snow); R.mt(MT.PLAIN); for (const u of [0.2, 2.0]) limbBox(B, a.p(0, u, 1.9, 0.05), a.p(0, u, 2.5, 1.3), 0.12, 0.12, 0x6b3f2c);
    // hinterer Bau zur Hauptstraße, Verbindungstrakt
    const b = h.teil(0, -5.2, 9.2, 10.2, 7.4, 12.3); b.wand([[0.4, 0xb8b2a6], [99, 0xf0eada]]); b.dach(MT.ROOF_R, { g: 0.2 }); b.fe(1, [-3.2, -1.1, 1.1, 3.2], 4.6, 0.9, 1.3, { k: 0xc7bda8, s: MH.lade }); b.fe(1, [-3.2, -1.1, 3.2], 1.2, 0.9, 1.3, { k: 0xc7bda8 }); b.to(1, 1.2, 1.1, 2.2, 0x5a3a26, { k: 0xb8ae98 }); b.fe(2, [-3, 0, 3], 4.6, 0.9, 1.3, { k: 0xc7bda8 }); b.fe(2, [-1.3, 1.3], 8.4, 0.8, 1.1, { k: 0xc7bda8 });
    t.kamin(1.5, -0.8, 0.8, 1.6, 0x3a3634);
    // Pergola und Tische
    for (const [x, z] of [[-1.5, 14.6], [6.2, 14.6], [-1.5, 11.2]]) h.bx(0.16, 2.6, 0.16, x, 0, z, 0x7a3a26); h.bx(7.9, 0.2, 0.16, 2.35, 2.55, 14.6, 0x7a3a26); h.bx(0.16, 0.2, 3.5, -1.5, 2.55, 12.9, 0x7a3a26); h.bx(0.16, 0.2, 3.5, 6.2, 2.55, 12.9, 0x7a3a26);
    for (const x of [0, 2.7, 5]) tableSet(B, x, 13.2, 0, null, 0); mhLat(h, -7.2, 13.4); h.lights.push([2, 2.4, 13, 8]);
    return h.fertig();
  },
  // Bergstraße 14: hohes Wohn- und Speicherhaus hinter dem Stadttor
  berg14_m() {
    const h = new FHaus(15.2, 10.2, 13.6, 18, 0.6), c = 0xd9d6cc, fe = { k: 0xf4f2ec, kb: 0.1, f: 0xe9e9e6 }, dk = { k: 0x8f8a80, kb: 0.1, f: 0x3a3f42 };
    h.wand([[0.5, 0x9c978c], [9.6, c], [99, MH.weiss]]); h.dach(MT.ROOF_R, { g: 0.4, o: 0.6 });
    for (const s of [0, 1]) { h.fe(s, [-5.8, -3.1, -0.4, 2.3, 5.0], 10.8, 0.95, 1.45, fe); h.fe(s, [-5.2, -2.2, 0.8, 3.8], 7.0, 1.25, 1.6, { ...dk, n: 3 }); h.fe(s, [-5.2, -2.2, 3.8], 3.8, 1.25, 1.6, { ...dk, n: 3 }); h.to(s, 0.6, 2.6, 2.7, 0x5a4634, { k: 0x8f8a80, t: 1 }); h.fe(s, [-5.0, 4.6], 0.9, 1.2, 1.4, dk); h.ka(h.B, s, 0, 9.55, 15.2, 0.14, 0, 0.08, 0xb8b2a4); }
    for (const s of [2, 3]) { h.fe(s, [-2.6, 0, 2.6], 10.8, 0.95, 1.45, fe); h.fe(s, [0], 14.6, 0.9, 1.2, fe); h.fe(s, [-2.4, 2.4], 6.6, 1.1, 1.5, dk); }
    h.ga(0, [1.5, 4.0], 1.7, 14.9, 0.5, { c: 0x4a4038, md: 0.5 }); h.kamin(-4, 0.2, 0.8, 1.1, 0x8a8078);
    return h.fertig();
  },
  // Hauptstraße 3 und die Garagen der Grabenstraße 9 links vom Tor. +z = Grabenstraße
  haupt3_m() {
    const h = new FHaus(15.2, 9.1, 7.7, 13.1), c = MH.weiss, fe = { k: 0xb9c4d0, kb: 0.1, f: FH.rahmen }; h.rc = 0xc4cccc;
    h.wand([[0.5, 0xb5aea0], [99, c]]); h.dach(MT.ROOF_R, { g: 0.2, o: 0.6 });
    h.fe(0, [-5.9, -3.6], 5.7, 0.85, 1.15, { ...fe, n: 2 }); h.fe(0, [-1.0, 0.45, 1.9, 3.35, 4.8], 5.7, 1.05, 1.2, { ...fe, n: 2 }); h.fe(0, [-1.4], 3.6, 0.6, 0.6, { ...fe, n: 1, r: 1 });
    h.fe(1, [-5, -2, 1, 4], 5.4, 1.0, 1.3, { ...fe, s: MH.lade }); h.fe(1, [-5, -2, 4], 2.2, 1.0, 1.3, fe); h.to(1, 1.2, 1.1, 2.2, 0x6b4630, { k: 0xb8ae98 }); h.fe(3, [-2.4, 0, 2.4], 5.4, 0.95, 1.25, fe); h.fe(3, [-1.2, 1.2], 8.8, 0.8, 1.0, fe);
    h.kamin(3.2, 0.6, 0.6, 1.2, 0x5a4a40);
    // Garagen mit rot-weißem Zickzack
    const g = h.teil(3.0, h.z + 2.2, 8.8, 4.7, [4.2, 3.0], 4.7, -1.7); g.wand([[99, c]], [0, 2, 3]); g.dach(MT.ROOF_R, { g: 0.2, o: 0.5 });
    for (const u of [-2.1, 2.1]) { g.to(0, u, 3.9, 2.35, 0xf2eee6, { m: MT.PLASTER, k: 0xcfc6b8 }); for (let k = -3; k < 6; k++) for (const q of [-1, 1]) { const y0 = -0.45 + k * 0.62, P = [[u, y0], [u + q * 1.9, y0 + 1.25], [u + q * 1.9, y0 + 1.55], [u, y0 + 0.3]]; g.wf(g.B, 0, fhClip(q > 0 ? P : P.reverse(), [[u - 1.9, 0], [u + 1.9, 0], [u + 1.9, 2.3], [u - 1.9, 2.3]]), 0.14, 0xc23a34); } }
    return h.fertig();
  },
  // Vorderes Schloss, Schloßstraße 1 (Stadtverwaltung und Museum): +z = Schlossplatz, +x = Prunkportal
  vorderes_m() {
    const h = mhWand(new FHaus(20.4, 20.4, 10.2, 19.2)), B = h.B, c = 0xf3dd92, g = 0xb4b6b8; h.tief = 6;
    const m = mhWand(h.teil(0, 1.8, 20.3, 16.8, 10.2, 10.2)); m.tief = 6; m.wand([[0.6, 0xc2bfb6, MT.STONE], [99, c]]);
    mhWalm(h, -10.15, 10.15, -6.6, 10.2, 10.2, 19.2, -3.1, 3.1, 1.8, { o: 0.7, br: 0x8a8478 });
    // Eckquader, Traufgesims
    for (let s = 0; s < 4; s++) { const b = m.hb(s); m.ka(B, s, 0, 9.75, b * 2 + 0.4, 0.4, 0, 0.3, 0x9a968c); for (const k of [-1, 1]) for (let i = 0; i < 16; i++) m.ka(B, s, k * (b - (i % 2 ? 0.42 : 0.55)), 0.62 + i * 0.57, i % 2 ? 0.84 : 1.1, 0.53, 0, 0.08, g); }
    const f = { k: g, kb: 0.22, f: 0x3c4148, n: 4, r: 4, si: g }, ax = [-7.4, -4.1, 0.2, 4.3, 7.2];
    for (const s of [0, 1]) { m.fe(s, s ? ax.map((u) => -u) : ax, 7.2, 1.3, 1.55, f); m.fe(s, s ? ax.map((u) => -u) : ax, 4.0, 1.3, 1.95, f); }
    m.fe(0, [-7.4, -4.1], 0.95, 1.4, 1.7, { ...f, bl: 0xd9353a }); m.fe(0, [4.3, 7.2], 0.95, 1.1, 1.55, f); m.fe(1, [-7.2, 7.4], 0.95, 1.1, 1.55, f);
    m.to(0, 0.2, 1.35, 2.6, 0x3b4046, { b: 2, k: g, gl: 1, t: 1 }); for (const k of [-1, 1]) m.ka(B, 0, 0.2 + k * 0.95, 0, 0.3, 2.8, 0, 0.3, g); m.ka(B, 0, 0.2, 2.8, 2.5, 0.2, 0, 0.42, g); m.wf(B, 0, m.bogen(0.2, 3.0, 2.2, 0.75, 2), 0.2, 0xc4c6c6); h.lights.push([0.2, 3, 11.6, 7]);
    m.ka(B, 0, -9.0, 2.7, 0.5, 0.5, 0, 0.1, 0xe9e9ee); m.ka(B, 0, -9.0, 1.9, 0.8, 0.22, 0, 0.1, 0x46506a);
    for (const s of [2, 3]) { const u = s === 2 ? [-5.6, 0, 5.6] : [-5.8, -1.9, 2.0, 5.8]; m.fe(s, u, 7.2, 1.15, 1.5, f); m.fe(s, s === 2 ? [-5.6, 5.6] : u, 4.0, 1.15, 1.9, f); m.fe(s, s === 2 ? [-5.6, 5.6] : [-1.9, 5.8], 0.95, 1.1, 1.6, f); if (s === 3) m.fe(s, [-3.9, 3.9], -3.0, 1.0, 1.4, f); }
    // Prunkportal: Säulen, Gebälk, Voluten, Fenster darüber
    m.to(2, 0, 1.9, 2.9, 0x7a4426, { b: 1, k: 0xdcdad4, t: 1 }); for (const k of [-1, 1]) { m.ka(B, 2, k * 1.5, 0, 0.42, 3.0, 0, 0.4, 0xdedcd6); m.wf(B, 2, k > 0 ? [[1.0, 3.55], [2.0, 3.55], [1.55, 4.2], [1.05, 5.0]] : [[-2.0, 3.55], [-1.0, 3.55], [-1.05, 5.0], [-1.55, 4.2]], 0.14, 0xdedcd6); } m.ka(B, 2, 0, 3.0, 3.8, 0.5, 0, 0.48, 0xdedcd6); m.fe(2, [0], 3.9, 1.35, 1.8, { ...f, k: 0xdedcd6 }); m.wf(B, 2, m.bogen(0, 5.9, 2.0, 0.6, 2), 0.16, 0xdedcd6);
    // Gauben, Aufzugsgaube mit Kranbalken über dem Portal
    const d = h.teil(0, 1.8, 20.3, 16.8, 10.2, 19.2); d.ga(0, [-4.6, 3.2, 5.8], 1.2, 12.2, 0.85, { c: 0x9a9890, n: 1 }); d.ga(1, [-4, 0, 4], 1.2, 12.2, 0.85, { c: 0x9a9890, n: 1 });
    mhKran(d, 0, -1.3, 2.6, 10.4, 2.6, 0xa3a39c, 0x46505a);
    for (const [x, z, s] of [[-7.7, 0.4, 3], [7.7, 0.4, 2]]) { const q = h.teil(x, z, 1.6, 1.3, 14.0, 14.4); q.tief = -12; q.wand([[99, 0x9a9890]]); q.fe(s, [0], 13.0, 0.7, 0.7, { f: 0x3c4148, n: 1, r: 1, si: 0 }); q.dach(MT.ROOF_R, { o: 0.2, g: 0.2, rinne: 1 }); }
    d.kamin(2.4, -0.9, 0.9, 1.1, 0xc9bfa8);
    // Treppenhausanbau auf der Rückseite
    const a = h.teil(8.3, -8.4, 3.6, 3.6, [6.8, 9.6], 9.7, 1.75); a.tief = 6; a.wand([[99, c]], [1, 2, 3]); a.dach(MT.ROOF_R, { o: 0.4, g: 0.2, rinne: 1 }); a.fe(1, [0], 4.4, 1.0, 1.4, f); mhLat(h, 7.5, 13.6);
    return h.fertig();
  },
  // Schloßstraße 2: weißer Rauputz, dunkelrote Läden. +z = Schloßstraße
  schloss2_m() {
    const h = new FHaus(13.1, 6.9, 5.6, 9.2), fe = { k: 0xd8d2c4, s: MH.lade, bl: 0xd9353a }; h.rc = 0xadc4f3; h.tief = 5;
    h.wand([[0.5, 0xbab4a8], [99, 0xf2efe8]]); h.dach(MT.ROOF_R, { g: 0.3 });
    h.fe(0, [-4.8, -1.8, 1.4, 4.6], 3.5, 0.95, 1.25, fe); h.fe(0, [-4.8, -1.8, 4.6], 1.0, 0.95, 1.25, { ...fe, bl: 0 }); h.to(0, 1.4, 1.1, 2.15, 0x6b4630, { k: 0xc7bda8 });
    for (const s of [2, 3]) { h.fe(s, [-1.6, 1.6], 3.5, 0.9, 1.2, { ...fe, bl: 0 }); h.fe(s, [-1.6, 1.6], 1.0, 0.9, 1.2, { ...fe, bl: 0 }); h.fe(s, [0], 6.3, 0.8, 1.0, { ...fe, bl: 0 }); } h.fe(1, [-4, -1, 2, 5], 3.5, 0.9, 1.2, { ...fe, bl: 0 }); h.fe(1, [-4, -1, 2, 5], 1.0, 0.9, 1.2, { ...fe, bl: 0 });
    h.kamin(-2, 0.4, 0.6, 1.0, 0x9a5a45);
    return h.fertig();
  },
  // Hinteres Schloss (Enzberg), Schloßstraße 3: gebrochenes Walmdach, zwei Rundtürme mit grünen Zwiebelhauben, blau-gelbe Läden.
  // −x = Schlosshof mit Portal, −z = Donauseite
  hinteres_m() {
    const h = mhWand(new FHaus(34.4, 28.6, 11.4, 17.8)), B = h.B, R = h.R, w = 0xf6f5f1, g = 0x8d9296; h.tief = 13;
    const f = { k: 0xb9bcbc, kb: 0.13, f: 0xeef0f0, n: 2, r: 3, s: 0xe2ab3c, sz: 0x3f5f86 }, k = { k: 0x9aa0a4, kb: 0.14, f: 0xdfe3e4, n: 3, r: 3 };
    // Hauptflügel entlang x (Donauseite), Seitenflügel nach +z am Hof
    const a = mhWand(h.teil(-2.7, -4.9, 29.0, 13.4, 11.4, 11.4)), b = mhWand(h.teil(-10.9, 7.4, 12.6, 13.4, 11.4, 11.4)); a.tief = b.tief = 13; a.wand([[-0.4, 0xd8d5cc], [99, w]]); b.wand([[-0.4, 0xd8d5cc], [99, w]], [0, 2, 3]);
    mhWalm(h, -17.2, 11.8, -11.6, 1.8, 11.4, 17.8, -10.6, 7.4, -4.9, { o: 0.6, k: [14.0, 1.5] }); mhWalm(h, -17.2, -4.6, -11.55, 14.1, 11.4, 17.75, -10.95, -10.85, 1.5, { o: 0.58, k: [13.98, 1.5] });
    // Donauseite: acht Achsen, zwei Reihen mit Läden, darunter kleine Fenster
    const ax = [-12.6, -9.2, -5.8, -2.4, 1.0, 4.4, 7.8, 11.2]; a.fe(1, ax, 8.2, 1.15, 1.85, f); a.fe(1, ax, 4.6, 1.15, 1.85, f); a.fe(1, [-11, -6.5, -1.8, 3.2, 7.0, 10.4], 1.4, 0.95, 1.25, k); a.fe(1, [6.2, 9.8], -1.4, 0.8, 1.0, k); a.to(1, -4.5, 1.3, 2.2, 0x5b5148, { y: -2.6, b: 1, k: g });
    a.fe(0, [1.5, 5.0, 8.6], 8.2, 1.15, 1.85, f); a.fe(0, [1.5, 5.0, 8.6], 4.6, 1.15, 1.85, f); a.fe(2, [-3, 0, 3], 8.2, 1.0, 1.7, f); a.fe(2, [-3, 0, 3], 4.6, 1.0, 1.7, f);
    // Hofseite: Haupt- und Seitenflügel in einer Flucht, fünf Achsen, ovale Fenster, Portal
    const H = h.teil(-17.2 + 0, 1.25, 0.02, 25.7, 11.4, 11.4), hx = [-10.2, -5.2, 0, 5.2, 10.2];
    H.fe(3, hx, 8.2, 1.25, 1.9, f); H.fe(3, [-10.2, -5.2, 5.2, 10.2], 4.5, 1.25, 1.9, f); H.fe(3, [0], 4.5, 1.25, 1.9, { ...f, s: undefined });
    for (const u of [-10.2, -5.2, 5.2, 10.2]) { const E = (rx, ry, off, c, G) => H.wf(G || B, 3, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * rx, 1.7 + Math.sin(i * Math.PI / 6) * ry]), off, c); E(0.95, 0.7, 0.08, 0xb9bcbc); E(0.7, 0.48, 0.12, PAL.win, h.W); }
    H.to(3, 0, 1.9, 2.8, 0x5a3a26, { b: 1, k: 0xa9adae, t: 1 }); for (const q of [-1, 1]) { H.ka(B, 3, q * 1.55, 0, 0.45, 3.2, 0, 0.45, 0xb4b7b7); H.ka(B, 3, q * 1.55, 4.0, 0.32, 0.9, 0.05, 0.4, 0xa9adae); } H.ka(B, 3, 0, 3.2, 3.9, 0.45, 0, 0.55, 0xb4b7b7); h.lights.push([-18.4, 3, 1.25, 9]);
    b.fe(0, [-3.6, 0, 3.6], 8.2, 1.15, 1.85, f); b.fe(0, [-3.6, 0, 3.6], 4.5, 1.15, 1.85, f); b.fe(2, [-3.5, 0.5], 8.2, 1.15, 1.85, f); b.fe(2, [-3.5, 0.5], 4.5, 1.15, 1.85, f);
    for (const q of [a, b]) for (let s = 0; s < 4; s++) if (!(q === b && s === 1)) q.ka(B, s, 0, 10.85, q.hb(s) * 2 + 0.3, 0.4, 0, 0.3, 0xdedcd4);
    // Rundtürme: Gesimsringe, ovale Luken, Zwiebelhauben mit Spitze
    for (const [x, z] of [[14.6, -11.6], [14.5, 2.3]]) {
      B.mt(MT.PLASTER).cyl(2.62, 2.75, 27.4, 18, x, -13, z, w); B.mt(MT.PLAIN); for (const y of [-6, -1.2, 3.2, 13.95]) B.cyl(2.85, 2.85, 0.24, 18, x, y, z, y > 10 ? 0x8a7a5c : 0xe6e3da);
      for (let i = 0; i < 6; i++) { const t = -Math.PI * 0.95 + i * Math.PI * 0.38, cx = Math.cos(t), cz = Math.sin(t); for (const y of [8.0, 4.4, 0.4, -3.6]) { B.box(1.05, 1.75, 0.14, x + cx * 2.6, y - 0.12, z + cz * 2.6, 0xaab0b2, Math.PI / 2 - t); h.W.box(0.8, 1.5, 0.14, x + cx * 2.66, y, z + cz * 2.66, PAL.win, Math.PI / 2 - t); } B.sphere(0.42, x + cx * 2.4, 12.4, z + cz * 2.4, 0x4a4844, 0.75, 8); }
      fhHelm(B, [[2.95, 0], [2.6, 0.35], [2.75, 0.9], [2.85, 1.6], [2.65, 2.4], [2.1, 3.1], [1.2, 3.75], [0.5, 4.2], [0.22, 4.9], [0.08, 6.0]], 16, x, 14.1, z, 0x3f6e4e); B.sphere(0.2, x, 20.2, z, FH.gold); B.tube([[x, 20.1, z], [x, 21.7, z]], 0.04, 0x3a3a3c, 4); B.box(0.6, 0.35, 0.04, x + 0.3, 21.1, z, 0x3a3a3c);
    }
    // Dachreiter und Kamine
    B.mt(MT.BOARD).box(0.9, 1.7, 0.9, -10.9, 17.4, -2.2, 0x4a4640); B.mt(MT.PLAIN); fhHelm(B, [[0.85, 0], [0.5, 0.5], [0.12, 1.4]], 8, -10.9, 19.1, -2.2, 0x46554f); B.tube([[-10.9, 20.4, -2.2], [-10.9, 21.6, -2.2]], 0.03, 0x3a3a3c, 4);
    for (const [x, z] of [[-6.5, -4.6], [-2, -4.6], [2.6, -4.6], [6.6, -4.6], [-10.9, 3.2]]) { B.mt(MT.PLASTER).box(1.2, 2.0, 0.8, x, 17, z, 0xc9c4b8); B.mt(MT.PLAIN).box(1.4, 0.14, 1.0, x, 19, z, 0x7a746a); }
    // Buchskugeln am Portal
    for (const q of [-7.8, -3.4, 3.4, 7.8]) { B.cyl(0.1, 0.12, 0.9, 5, -19, 0, 1.25 + q, 0x5a4632); B.sphere(0.85, -19, 1.5, 1.25 + q, 0x3f6a35); } mhLat(h, -20.5, -8);
    return h.fertig();
  },
  // Schloßstraße 4: ehemalige Schlossscheuer mit mächtigem Dach und verglasten Rundbogentoren. −z = Schlosshof
  remise_m() {
    const h = new FHaus(33.3, 15.5, 6.8, 16.3), B = h.B, w = 0xf4f2ed, st = 0xcfccc2, fe = { k: 0xc9c6bc, s: MH.lade, n: 2, r: 3 };
    h.wand([[0.4, 0xb9b5aa], [99, w]]); h.dach(MT.ROOF_R, { o: 0.9, g: 0.5 });
    const bg = (s, u, ww, hh) => { h.wf(B, s, h.bogen(u, -0.2, ww + 1.3, hh + 0.85, 1), 0.1, st); h.fe(s, [u], 0.1, ww, hh, { f: 0x2e2f30, b: 1, n: 4, r: 6, si: 0, g: 8 }); for (let i = 0; i < 6; i++) for (const k of [-1, 1]) h.ka(B, s, u + k * (ww / 2 + 0.33), 0.1 + i * 0.62, i % 2 ? 0.66 : 0.8, 0.58, 0.08, 0.15, 0xdad7cd); };
    bg(1, 9.6, 3.7, 5.2); bg(1, -3.2, 1.9, 3.3); bg(1, -8.6, 1.9, 3.3);
    h.fe(1, [-14.4, -11.5, -6, -1, 1.6, 4.2], 4.6, 0.95, 1.35, fe); h.fe(1, [-14.4, -11.5], 1.1, 0.95, 1.35, fe); h.fe(1, [2.8], 1.5, 0.75, 0.95, fe); h.to(1, -6.0, 1.2, 2.3, 0x9aa8a6, { k: st, b: 2 }); h.fe(1, [13.6], 4.6, 0.95, 1.35, fe);
    h.fe(0, [-13, -9, -5, -1, 3, 7, 11, 14.5], 4.4, 0.95, 1.35, fe); h.fe(0, [-13, -5, 3, 11], 1.2, 0.95, 1.35, fe); bg(0, 7, 2.6, 3.7);
    for (const s of [2, 3]) { h.fe(s, [-5, -1.7, 1.7, 5], 4.5, 0.95, 1.35, fe); h.fe(s, [-3.4, 0, 3.4], 8.4, 0.9, 1.2, fe); h.fe(s, [-1.4, 1.4], 11.8, 0.8, 1.0, fe); h.fe(s, [-4.4, 4.4], 1.1, 0.95, 1.35, fe); }
    h.kamin(-3, -1.8, 0.9, 3.2, 0xe2ded4); h.kamin(8, 1.8, 0.8, 1.4, 0xb9b1a4); h.fallrohr(1, 13); mhLat(h, 5, -10.2);
    return h.fertig();
  },
  // Stadtpfarrkirche St. Maria Magdalena, Kirchstraße 3: gelbes Schiff mit Lisenen, runder Chor, weißer Turm mit Staffelgiebeln.
  // +x = Chor (Osten), +z = Südseite mit dem Turm
  magdalena_m() {
    const h = new FHaus(30.6, 17.0, 8.3, 19.4), B = h.B, R = h.R, c = 0xf1e4ae, l = 0xb9b4bd, w = 0xf3f2ee, gl = { f: 0x4b5258, b: 1, k: 0xd8cba0, kb: 0.24, n: 4, r: 7 }; h.rc = 0xb0c8ee;
    const n = h.teil(-3.1, -1.1, 30.6, 17.0, 8.3, 19.4); n.tief = 9; n.wand([[0.8, 0xc9c2b0, MT.STONE], [99, c]]); n.dach(MT.ROOF_R, { o: 0.8, g: 0.15, br: 0xb8a67a });
    for (const s of [0, 1]) { n.ka(B, s, 0, 7.7, 30.7, 0.5, 0, 0.3, l); for (let i = 0; i <= 6; i++) n.ka(B, s, clamp(-15.3 + i * 5.1, -14.85, 14.85), 0.8, 0.9, 7, 0, 0.1, l); for (let i = 0; i < 6; i++) { if (s === 0 && i > 4) continue; n.fe(s, [-12.75 + i * 5.1], 2.0, 1.9, 5.0, gl); } }
    // Westgiebel: Eckpilaster, Gesims, zwei Ovale; Vorbau
    for (const k of [-1, 1]) n.ka(B, 3, k * 7.95, 0.8, 1.0, 7.5, 0, 0.1, l); n.ka(B, 3, 0, 8.3, 17.2, 0.55, 0, 0.32, l); for (const u of [-2.6, 2.6]) { const E = (r, o, col) => n.wf(B, 3, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * r, 10.4 + Math.sin(i * Math.PI / 6) * r * 0.7]), o, col); E(0.75, 0.08, 0xd8cba0); E(0.5, 0.11, 0x3a3f44); }
    { const v = h.teil(-19.9, -1.1, 3.0, 8.5, [3.4, 3.4], 5.2); v.tief = 5; v.wand([[99, c]], [0, 1, 3]); v.dach(MT.ROOF_R, { o: 0.4, g: 0.3, ein: 1 }); v.to(3, 0, 2.0, 2.8, 0x5a3a26, { b: 1, k: l, t: 1 }); v.fe(3, [-2.8, 2.8], 1.2, 0.9, 1.5, { ...gl, n: 2, r: 3 }); }
    // Chor: halbrund, höhere Traufe, Kegeldach
    { const m = 12, x0 = 12.2, z0 = -1.6, e = (y, r) => Array.from({ length: m + 1 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / m; return [x0 + Math.cos(a) * r, y, z0 + Math.sin(a) * r]; }), sp = [x0 - 1.5, 17.4, z0];
      const a = e(-9, 5.9), b = e(0.8, 5.9), d = e(10.2, 5.9), g = e(9.7, 6.0), o = e(9.95, 6.6); for (let i = 0; i < m; i++) { B.mt(MT.STONE); h.fl(B, [a[i + 1], a[i], b[i], b[i + 1]], 0xc9c2b0); B.mt(MT.PLASTER); h.fl(B, [b[i + 1], b[i], d[i], d[i + 1]], c); B.mt(MT.PLAIN); h.fl(B, [g[i + 1], g[i], o[i], o[i + 1]], l); R.mt(MT.ROOF_R); h.fl(R, [o[i + 1], o[i], sp], h.rc); } R.mt(MT.PLAIN);
      B.mt(MT.PLASTER); h.fl(B, [[x0, 7, z0 - 5.9], [x0, 7, z0 + 5.9], [x0, 10.2, z0 + 5.9], [x0, 10.2, z0 - 5.9]], c); B.mt(MT.PLAIN);
      for (const i of [1.5, 4, 8, 10.5]) { const t = -Math.PI / 2 + i * Math.PI / m, x = x0 + Math.cos(t) * 5.9, z = z0 + Math.sin(t) * 5.9; B.box(1.9, 5.2, 0.24, x, 2.4, z, 0xd8cba0, Math.PI / 2 - t); h.W.box(1.45, 4.8, 0.3, x, 2.6, z, 0x59646c, Math.PI / 2 - t); } }
    // Turm: glatter weißer Schaft, gekuppelte Schallöffnungen, Uhr, Sonnenuhr, Staffelgiebel nach Nord und Süd (First entlang z)
    const t = h.teil(8.75, 6.3, 6.5, 7.1, 24.3, 29.7, 0, true); t.tief = 9; t.wand([[99, w]]);
    t.dach(MT.ROOF_R, { g: -0.2, o: 0.3, rinne: 1 });
    for (const s of [2, 3]) for (let i = 0; i < 7; i++) { const hw = 3.55 * (1 - i / 7) + 0.12, nx = i < 6 ? 3.55 * (1 - (i + 1) / 7) + 0.12 : 0, y = 25.2 + i * 0.82; B.mt(MT.PLASTER); t.ka(B, s, 0, i ? y - 0.85 : 23.8, hw * 2, i ? 0.85 : 1.4, -0.45, 0.12, w); R.mt(MT.ROOF_R); for (const k of i < 6 ? [-1, 1] : [0]) t.ka(R, s, k * (hw + nx) / 2, y, i < 6 ? hw - nx + 0.12 : hw * 2 + 0.2, 0.12, -0.55, 0.22, h.rc); R.mt(MT.PLAIN); B.mt(MT.PLAIN); }
    for (let s = 0; s < 4; s++) { t.fe(s, [-0.85, 0.85], 20.3, 1.25, 2.3, { f: 0x25221f, b: 1, n: 1, r: 1, si: 0, k: 0xdcdad4, kb: 0.1 }); for (let i = 0; i < 6; i++) for (const u of [-0.85, 0.85]) t.ka(B, s, u, 20.4 + i * 0.28, 1.1, 0.08, 0.1, 0.2, 0x4a4038); t.fe(s, [0], 14.2, 0.28, 1.1, { f: 0x2a2825, n: 1, r: 1, si: 0 }); if (s < 3) t.fe(s, [0], 6.2, 0.28, 1.0, { f: 0x2a2825, n: 1, r: 1, si: 0 }); }
    for (const s of [2, 3, 0]) { const K = (r, o, col) => t.wf(B, s, Array.from({ length: 18 }, (_, i) => [Math.cos(i * Math.PI / 9) * r, (s ? 25.3 : 23.4) + Math.sin(i * Math.PI / 9) * r]), o, col), y = s ? 25.3 : 23.4; if (!s) continue; K(1.05, 0.16, 0xe0b23c); K(0.92, 0.19, 0x2c2320); K(0.62, 0.22, 0xb3262c); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; t.ba(s, [Math.cos(a) * 0.68, y + Math.sin(a) * 0.68], [Math.cos(a) * 0.86, y + Math.sin(a) * 0.86], 0.09, 0xe9c04a, 0.24); } t.ba(s, [0, y], [-0.35, y + 0.6], 0.09, 0xf0d27a, 0.25); t.ba(s, [0, y], [0.45, y + 0.05], 0.1, 0xf0d27a, 0.25); }
    // Sonnenuhr am Turm (Südseite, Wand 3) mit Spruchtafel, Pforte
    { t.wf(B, 3, [[-1.75, 9.5], [1.75, 9.5], [1.75, 13.0], [-1.75, 13.0]], 0.04, 0xe8dcc8); for (const [a, b] of [[-1.6, 9.65], [1.2, 9.65], [-1.6, 12.45], [1.2, 12.45]]) t.wf(B, 3, [[a, b], [a + 0.4, b], [a + 0.4, b + 0.4], [a, b + 0.4]], 0.07, 0xc25a40); const K = (r, o, col) => t.wf(B, 3, Array.from({ length: 18 }, (_, i) => [Math.cos(i * Math.PI / 9) * r, 11.25 + Math.sin(i * Math.PI / 9) * r]), o, col); K(1.6, 0.07, 0xa87452); K(1.35, 0.09, 0xe0c39a); K(0.55, 0.12, 0xd9a066); t.ba(3, [0, 11.25], [0.1, 10.2], 0.06, 0x3a2c22, 0.16); t.wf(B, 3, [[-1.6, 7.2], [1.6, 7.2], [1.6, 9.3], [-1.6, 9.3]], 0.04, 0xe3d7b4); for (let i = 0; i < 6; i++) t.wf(B, 3, [[-1.35, 7.45 + i * 0.3], [1.35 - (i % 3) * 0.3, 7.45 + i * 0.3], [1.35 - (i % 3) * 0.3, 7.57 + i * 0.3], [-1.35, 7.57 + i * 0.3]], 0.07, 0x6b5236); }
    t.to(3, 0, 1.0, 2.0, 0x4a3426, { b: 2, k: 0xa89468 }); h.lights.push([8.75, 3, 10.8, 7]); B.sphere(0.2, 8.75, 31.0, 9.4, FH.gold); B.tube([[8.75, 31, 9.4], [8.75, 32.4, 9.4]], 0.04, 0x2b2b30, 4); B.box(0.6, 0.06, 0.06, 8.75, 31.9, 9.4, 0x2b2b30);
    return h.fertig();
  },
  // Sebastianskapelle, An der Steig 4: roter Dachreiter mit schwarzer Zwiebel. −x = Eingangsgiebel
  sebastian_m() {
    const h = new FHaus(12.5, 7.2, 4.7, 9.1), B = h.B, R = h.R, w = 0xf5f4f0, y = 0xe3c477, gl = { f: 0x6b7076, b: 1, k: y, kb: 0.18, n: 3, r: 5 }; h.rc = 0xb8d8dc;
    const n = h.teil(-0.95, 0, 10.6, 7.2, 4.7, 9.1); n.tief = 6; n.wand([[99, w]], [0, 1, 3]); n.dach(MT.ROOF_R, { g: 0.12, o: 0.45, ein: 1, br: 0xb9a878 });
    // Chorschluss dreiseitig
    { const P = [[4.35, -3.6], [6.2, -1.7], [6.2, 1.7], [4.35, 3.6]], q = [2.7, 9.3, 0], O = P.map(([x, z]) => [x + 0.35, 4.45, z * 1.1]); B.mt(MT.PLASTER); for (let i = 0; i < 3; i++) { const a = P[i], b = P[i + 1]; h.fl(B, [[b[0], -6, b[1]], [a[0], -6, a[1]], [a[0], 4.7, a[1]], [b[0], 4.7, b[1]]], w); } B.mt(MT.PLAIN); R.mt(MT.ROOF_R); for (let i = 0; i < 3; i++) h.fl(R, [O[i + 1], O[i], q], h.rc); R.mt(MT.PLAIN); }
    n.fe(0, [-0.6, 3.4], 1.4, 0.8, 2.8, gl); n.fe(1, [-3.4, 0.6], 1.4, 0.8, 2.8, gl); for (const s of [0, 1, 3]) for (const k of [-1, 1]) if (!(s < 2 && k === (s ? -1 : 1))) n.ka(B, s, k * (n.hb(s) - 0.1), 0, 0.2, 4.5, 0, 0.05, y);
    n.to(3, 0.2, 1.25, 2.3, 0x6e2a26, { b: 1, k: 0xcfc6b0, t: 1 }); n.fe(3, [0.1], 3.3, 0.35, 0.6, { f: 0x4a463e, k: 0xd8cfb8, n: 1, r: 1, si: 0 });
    { const x = -5.5; B.mt(MT.SCHINDEL).box(1.5, 2.6, 1.5, x, 8.2, 0, 0x8a4434); B.mt(MT.PLAIN).cyl(0.95, 1.1, 0.25, 8, x, 9.9, 0, 0x6e3428, 0, 0, Math.PI / 8); B.mt(MT.SCHINDEL).cyl(0.78, 0.85, 1.4, 8, x, 10.1, 0, 0x93493a, 0, 0, Math.PI / 8); B.mt(MT.PLAIN); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; B.box(0.45, 0.8, 0.1, x + Math.cos(a) * 0.74, 10.4, Math.sin(a) * 0.74, 0x231d1b, Math.PI / 2 - a); }
      fhHelm(B, [[1.05, 0], [0.8, 0.2], [1.0, 0.6], [1.02, 1.0], [0.75, 1.5], [0.3, 1.9], [0.1, 2.5], [0.05, 3.1]], 8, x, 11.5, 0, 0x2e2f31); B.sphere(0.15, x, 14.7, 0, FH.gold); B.tube([[x, 14.6, 0], [x, 15.9, 0]], 0.035, FH.gold, 4); B.box(0.06, 0.06, 0.8, x, 15.3, 0, FH.gold); }
    h.bx(1.8, 0.08, 0.45, -1.5, 0.5, h.z + 0.6, 0x7b5a3c, MT.BOARD); for (const x of [-2.2, -0.8]) h.bx(0.1, 0.5, 0.4, x, 0, h.z + 0.6, 0x5a4a3c);
    return h.fertig();
  },
  // Friedhofskirche St. Gallus (Altstadt 4): Dachreiter mit Schindeln und Zwiebel, Rundfenster. −x = Eingangsgiebel
  gallus_m() {
    const h = new FHaus(19.9, 11.0, 6.2, 10.9), B = h.B, c = 0xf0e7cc, g = 0xd8c9a0; h.rc = 0xb8d8dc;
    const n = h.teil(0, 1.85, 19.8, 7.3, 6.2, 10.9); n.tief = 3; n.wand([[99, c]]); n.dach(MT.ROOF_R, { g: 0.12, o: 0.55, br: 0xcfc3a4 });
    const s = h.teil(2.3, -3.65, 14.0, 3.7, [4.0, 7.0], 7.1, 1.8); s.tief = 3; s.wand([[99, 0xe6dcc0]], [1, 2, 3]); s.dach(MT.ROOF_R, { g: 0.1, o: 0.5, rinne: 1 }); s.fe(1, [-5, -1.7, 1.7, 5], 1.5, 0.7, 1.5, { f: 0x5b5f62, b: 1, k: g, n: 2, r: 3 });
    n.ka(B, 3, 0, 6.0, 7.5, 0.35, 0, 0.25, g); for (const k of [-1, 1]) n.ka(B, 3, k * 3.4, 0, 0.5, 6, 0, 0.07, g);
    { const K = (r, o, col) => n.wf(B, 3, Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6) * r, 7.9 + Math.sin(i * Math.PI / 6) * r]), o, col); K(0.5, 0.07, g); K(0.3, 0.1, 0x4a4a48); } n.ka(B, 3, 0.1, 4.2, 0.85, 0.85, 0, 0.06, 0x8a7458); n.ba(3, [0.1, 4.3], [0.1, 4.95], 0.2, 0x2c2622, 0.09); n.ba(3, [-0.22, 4.62], [0.42, 4.62], 0.2, 0x2c2622, 0.09);
    n.to(3, 0.2, 1.3, 2.6, 0x5a3a26, { b: 1, k: 0xa3a49e }); n.ka(B, 3, -2.3, 0.6, 0.8, 1.9, 0, 0.08, 0xb0a684); n.ka(B, 3, 2.7, 0.3, 0.9, 1.9, 0, 0.1, 0x7a5a48);
    n.fe(0, [-6, -2, 2, 6], 2.0, 0.85, 2.4, { f: 0x5b5f62, b: 1, k: g, kb: 0.2, n: 2, r: 5 }); n.fe(1, [8.6], 2.0, 0.85, 2.4, { f: 0x5b5f62, b: 1, k: g, n: 2, r: 5 }); n.fe(2, [0], 2.2, 1.2, 3, { f: 0x5b5f62, b: 1, k: g, n: 3, r: 5 });
    { const x = -8.9, z = 1.85; B.mt(MT.SCHINDEL).box(1.8, 3.4, 1.8, x, 9.4, z, 0x4f4c48); B.mt(MT.PLAIN); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; B.sphere(0.3, x + Math.cos(a) * 0.78, 12.0, z + Math.sin(a) * 0.78, 0x191817, 1.3, 6); } B.box(2.1, 0.16, 2.1, x, 12.8, z, 0x6a3a2c); fhHelm(B, [[1.45, 0], [1.05, 0.35], [1.2, 0.75], [1.2, 1.1], [0.9, 1.55], [0.35, 1.95], [0.1, 2.5]], 8, x, 12.95, z, 0x3c5a55); B.sphere(0.15, x, 15.5, z, FH.gold); B.tube([[x, 15.4, z], [x, 16.7, z]], 0.035, 0x2b2b30, 4); B.box(0.06, 0.06, 0.7, x, 16.2, z, 0x2b2b30); }
    h.bx(0.5, 1.9, 0.9, -11.6, 0, 3.4, 0x8a6450, MT.STONE); h.bx(1.8, 0.08, 0.4, -10.8, 0.45, -0.6, 0x7b5a3c, MT.BOARD);
    return h.fertig();
  },
  // Veltskapelle (Altstadt 5)
  velts_m() {
    const h = new FHaus(11.5, 5.3, 5.8, 9.2); h.rc = 0xadc4f3; h.wand([[99, 0xf3efe4]]); h.dach(MT.ROOF_R, { g: 0.12, o: 0.4, br: 0xcfc3a4 });
    h.fe(0, [-3, 0, 3], 2.0, 0.7, 1.9, { f: 0x5b5f62, b: 1, k: 0xd8c9a0, n: 2, r: 4 }); h.fe(1, [-3, 3], 2.0, 0.7, 1.9, { f: 0x5b5f62, b: 1, k: 0xd8c9a0, n: 2, r: 4 }); h.to(3, 0, 1.2, 2.3, 0x5a3a26, { b: 1, k: 0xb0a684 }); h.to(2, 0, 1.0, 2.1, 0x7c3a2c, { k: 0xb0a684 }); h.fe(2, [0], 4.6, 0.8, 1.0, { f: 0x7c3a2c, k: 0xd8c9a0 });
    return h.fertig();
  },
  // Mesnerhaus an St. Gallus (Altstadt 2): weiß, rote Läden. +z = Westseite mit den Türen
  mesner_m() {
    const h = new FHaus(11.2, 9.3, 5.4, 10.8), fe = { s: 0x9c2a28, k: 0xe0dcd2, f: FH.rahmen }; h.wand([[0.3, 0xbab4a8], [99, 0xf4f2ec]]); h.dach(MT.ROOF_R, { g: 0.2, o: 0.6 });
    h.fe(0, [-3.6, 0.4, 4], 3.3, 0.9, 1.1, fe); h.fe(0, [1.2, 4], 0.9, 0.95, 1.2, fe); h.to(0, -3.4, 1.3, 2.1, 0x7b4a2c, { k: 0xc7bda8 }); h.to(0, -1.2, 1.0, 2.1, 0x4a3426, { k: 0xc7bda8, gl: 1 });
    for (const s of [2, 3]) { h.fe(s, [-2.6, 0.2, 2.8], 3.3, 0.85, 1.1, fe); h.fe(s, [-2.6, 0.2, 2.8], 0.9, 0.95, 1.2, fe); h.fe(s, [-1.1, 1.1], 6.2, 0.7, 0.8, fe); } h.fe(1, [-3.6, 0, 3.6], 3.3, 0.9, 1.1, fe); h.fe(1, [-3.6, 0, 3.6], 0.9, 0.9, 1.2, fe);
    h.kamin(4.4, 0.3, 0.6, 0.9, 0x9a948a); return h.fertig();
  },
  // Hauptstraße 31: großes Fachwerkhaus am Marktbrunnen (geschweifte Streben). −x = Giebel zum Brunnen, +z und −z Traufseiten
  haupt31_m() {
    const h = new FHaus(14.0, 13.6, 9.0, 16.4, 0.4), B = h.B, d = MH.braun, w = MH.weiss, fe = { k: 0x35523f, kb: 0.1, f: FH.rahmen, n: 2, r: 3 };
    h.wand([[0.4, 0xb4a68c], [3.25, 0xe9dcb4], [99, w]]); h.dach(MT.ROOF_R, { g: 0.55, o: 0.7, br: MH.gruen });
    for (const s of [3, 2]) {
      h.fa(s, 3.35, 6.1, '/c.c.c.c\\', d, { r: 2, b: 0.24, k: 14, d: 1 }); h.fa(s, 6.2, 8.95, '\\c..cc.c/', d, { r: 2, b: 0.24, k: 14 }); h.fa(s, 9.1, 11.7, '/c.c.c\\', d, { r: 2, b: 0.22, k: 11 }); h.fa(s, 11.8, 14.0, 'c.c', d, { r: 1, b: 0.2 }); h.fa(s, 14.05, 15.9, '..', d, { r: 0 });
      h.fe(s, [-4.7, -1.4, 1.7, 4.6], 4.35, 1.25, 1.45, fe); h.fe(s, [-4.9], 7.2, 2.1, 1.15, { ...fe, n: 3 }); h.fe(s, [-1.6, 2.0, 4.6], 7.15, 0.95, 1.4, fe); h.fe(s, [-2.0], 10.1, 1.35, 0.95, fe); h.fe(s, [2.0], 10.1, 0.75, 0.95, fe); h.fe(s, [-0.75, 1.15], 12.4, 0.55, 0.7, { ...fe, n: 1, r: 1 }); h.fe(s, [0], 14.6, 0.5, 0.5, { ...fe, n: 1, r: 1 });
    }
    h.fe(3, [-4.4, 2.4], 0.75, 2.2, 1.75, { k: 0xd8c79a, f: 0x4a3426, n: 2, r: 1, g: 8 }); h.to(3, -1.2, 1.25, 2.4, 0x5a2a1c, { gl: 1, k: 0xc9b888 }); h.fe(3, [5.4], 1.0, 1.1, 1.4, { k: 0xd8c79a, f: 0x4a3426 }); h.fe(2, [-4, 0, 4], 0.95, 1.1, 1.4, { k: 0xd8c79a });
    for (const s of [0, 1]) { h.fa(s, 3.35, 6.1, '/c..c..c\\', d, { r: 2, b: 0.24, k: 14 }); h.fa(s, 6.2, 8.9, '\\c..c..c/', d, { r: 2, b: 0.24, k: 14 }); h.fe(s, [-4.4, -1.5, 1.5, 4.4], 4.35, 1.1, 1.4, fe); h.fe(s, [-4.4, -1.5, 1.5, 4.4], 7.15, 1.1, 1.4, fe); h.fe(s, [-4.6, 0.6, 3.8], 0.8, 1.6, 1.7, { k: 0xd8c79a, f: 0x4a3426, n: 2, r: 1 }); h.to(s, -1.8, 1.2, 2.3, 0x5a2a1c, { k: 0xc9b888 }); }
    h.kamin(2.5, 1.5, 0.8, 1.6, 0x4a4644); return h.fertig();
  },
  // Hauptstraße 29: ockerfarbener Putz, weiße Fensterfaschen. +z = Straße, +x = Giebel zum Brunnen
  haupt29_m() {
    const h = new FHaus(9.3, 16.4, 6.8, 16.0), c = 0xc98a2c, fe = { k: 0xf0ede4, kb: 0.2, f: FH.rahmen, n: 2, r: 3 };
    h.wand([[0.6, 0x8a5f34], [99, c]]); h.dach(MT.ROOF_R, { g: 0.2, br: 0x5a3a26 });
    h.fe(0, [-2.9, 0.2, 3.1], 4.4, 1.05, 1.5, fe); h.fe(0, [1.0, 3.3], 1.1, 0.95, 1.4, fe); h.to(0, -2.4, 2.4, 2.4, 0x7b5a3c, { k: 0x6b4a2c, t: 1 }); h.ka(h.W, 0, -2.4, 2.75, 2.4, 1.0, 0, 0.12, 0xa8b4b0); h.fe(0, [0.2, 3.1], 4.4, 1.05, 1.5, { ...fe, bl: 0xe05a8a });
    h.fe(2, [-5.6, -2.8, 0.2, 3.2], 4.4, 1.05, 1.5, fe); h.fe(2, [-5.4], 1.1, 1.9, 1.75, { ...fe, n: 3 }); h.fe(2, [-0.6, 3.0], 1.2, 1.0, 1.4, fe); h.fe(2, [-3.4, 0, 3.4], 7.9, 0.95, 1.35, fe); h.fe(2, [-1.6, 1.6], 11.1, 0.8, 1.1, fe); h.fe(3, [-3, 0, 3], 8.4, 0.9, 1.2, fe); h.fe(1, [-2.8, 0, 2.8], 4.4, 1, 1.4, fe); h.fe(1, [-2.8, 2.8], 1.2, 1, 1.4, fe);
    h.kamin(-1.8, -1.2, 0.8, 1.3, 0x9a4a38); return h.fertig();
  },
  // Hauptstraße 27: weiß, großer Zwerchgiebel, hellblaue Läden. +z = Straße
  haupt27_m() {
    const h = new FHaus(9.4, 16.4, 6.4, 15.6), B = h.B, bl = 0x9db8cf, fe = { k: 0xe6e4de, s: bl, f: FH.rahmen };
    h.wand([[0.5, 0xb9b5aa], [99, 0xf6f4f0]]); h.dach(MT.ROOF_R, { g: 0.1, l: [1, -4.8, 1.4] });
    const q = h.teil(-1.65, 5.2, 6.0, 6.1, 9.0, 12.6, 0, true); q.tief = -5; q.wand([[99, 0xf6f4f0]], [0, 1, 3]); q.dach(MT.ROOF_R, { g: 0.35, o: 0.4, br: 0x9c3a34, ein: 1 });
    q.fe(3, [-1.5, 1.3], 7.4, 0.95, 1.2, fe); q.fe(3, [0], 10.3, 0.6, 0.9, { k: 0xe6e4de });
    h.fe(0, [-3.4, -1.3, 0.9, 3.3], 4.2, 0.95, 1.3, fe); h.fe(0, [-3.4, -1.5], 1.3, 0.8, 1.3, { k: 0xd8d4ca }); h.to(0, 0.5, 1.0, 2.2, 0xb08a5c, { k: 0xd8d4ca }); h.to(0, 3.0, 2.2, 2.4, 0x7a2c26, { k: 0xb9b5aa }); h.fe(1, [-3, 0, 3], 4.2, 0.95, 1.3, fe); h.fe(1, [-3, 3], 1.3, 0.95, 1.3, fe);
    h.kamin(-3.9, -0.8, 0.8, 1.4, 0x5a5450); return h.fertig();
  },
  // Hauptstraße 19: rotbraunes Fachwerk, Ecktürmchen, Scheunentore. +z = Straße, +x = Norden
  haupt19_m() {
    const h = new FHaus(10.8, 15.3, 9.4, 16.9), B = h.B, d = 0x7b4030, fe = { k: 0x6b382a, kb: 0.1, f: FH.rahmen, n: 2, r: 3 }; h.rc = 0xa89c9a;
    h.wand([[3.9, 0xd0c9ba], [99, 0xf1ede4]]); h.dach(MT.ROOF_R, { g: 0.1, o: 0.7, br: 0x4a3a34 });
    h.fa(0, 4.0, 6.7, '/\\/.\\/\\/', d, { r: 2, b: 0.2 }); h.fa(0, 6.8, 9.4, '\\/\\./\\/.', d, { r: 2, b: 0.2 }); h.fe(0, [-3.9, -0.7], 7.4, 1.35, 1.25, fe); h.fe(0, [4.65], 7.4, 0.9, 1.25, fe); h.fe(0, [-3.1, 0.4], 4.75, 1.35, 1.2, fe); h.fe(0, [4.65], 4.75, 0.95, 1.2, fe); h.ga(0, [-2.9], 2.0, 10.6, 1.1, { c: d, n: 2 }); h.ga(0, [-0.2], 0.95, 11.6, 0.8, { c: d });
    for (const u of [-3.9, -0.7, 2.6]) h.to(0, u, 2.3, 3.0, 0x2e2826, { k: 0x9c9078, t: 1 });
    // Eckerker mit geschweiftem Helm
    { const x = 2.7, z = h.z + 0.15, P = (y, r) => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * Math.PI / 3) * r, y, z + Math.sin(i * Math.PI / 3) * r]), L = [[4.3, 0.3], [5.0, 1.05], [9.9, 1.05]]; for (let k = 0; k < 2; k++) { const a = P(...L[k]), b = P(...L[k + 1]); B.mt(MT.PLASTER); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; h.fl(B, [a[j], a[i], b[i], b[j]], k ? 0xf0eada : 0x5a3426); } } B.mt(MT.PLAIN); for (const y of [5.0, 6.7, 7.4, 9.7]) { const a = P(y, 1.12), b = P(y + 0.2, 1.12); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; h.fl(B, [a[j], a[i], b[i], b[j]], 0x3a2a24); } } for (let i = 0; i < 3; i++) { const a = P(0, 1.06), t = beWand(h, [a[i + 1][0], a[i + 1][2]], [a[i][0], a[i][2]], 9.7); for (const y of [5.55, 8.0]) t.fe(0, [0], y, 0.62, 1.1, { f: FH.rahmen, k: d, kb: 0.1, si: 0 }); for (const u of [-0.48, 0.48]) t.ka(B, 0, u, 5.0, 0.12, 4.8, 0, 0.05, d); for (const y of [5.3, 7.75]) t.ka(B, 0, 0, y, 1.0, 0.12, 0, 0.05, d); } fhHelm(B, [[1.5, 0], [0.95, 0.5], [0.4, 1.3], [0.08, 2.3]], 6, x, 9.9, z, 0x5d6f76); B.tube([[x, 12.0, z], [x, 13.2, z]], 0.03, 0x2b2b30, 4); }
    h.fe(1, [-3.5, 0, 3.5], 7.0, 0.95, 1.3, fe); h.fe(1, [-3.5, 0, 3.5], 4.4, 0.95, 1.3, fe); h.kamin(-2, 1, 0.8, 1.4, 0x4a4440); return h.fertig();
  },
  // Hauptstraße 17: rotes Fachwerk in zwei Geschossen, graugrüne Läden, Tore. +z = Straße
  haupt17_m() {
    const h = new FHaus(13.0, 16.4, 8.8, 16.8, 0.3), B = h.B, d = 0x8c3240, gr = 0x6f9c94, fe = { k: 0xb98a5c, kb: 0.1, f: FH.rahmen, s: gr, n: 3, r: 2 }, pz = 0xd2ccc0; h.rc = 0xc09a9c;
    h.wand([[0.5, 0xb3aca4], [3.7, pz], [99, 0xf3efe8]]); h.dach(MT.ROOF_R, { g: 0.1, o: 0.75, br: 0x4a3a34 });
    h.fa(0, 3.75, 6.3, 'v.c.v|c.c.v.', d, { r: 2, b: 0.24, d: 1 }); h.fa(0, 6.35, 8.8, 'v.c.v|c.c.v.', d, { r: 2, b: 0.24 }); const us = [-4.7, -1.75, 1.55, 4.3]; h.fe(0, us.slice(0, 2), 7.0, 1.45, 1.25, fe); h.fe(0, us.slice(0, 2), 4.45, 1.45, 1.25, fe); h.fe(0, us.slice(2), 7.0, 1.05, 1.3, { ...fe, n: 2 }); h.fe(0, us.slice(2), 4.45, 1.05, 1.3, { ...fe, n: 2 });
    h.fe(0, [-4.9], 1.35, 1.6, 1.25, { ...fe, s: 0x3f7a4c, k: 0xe4e0d8 }); h.to(0, -1.75, 1.15, 2.5, 0x6a2c26, { k: 0x9a948c, gl: 1 }); h.to(0, 1.3, 2.6, 2.75, 0xb8653a, { k: 0xb8b0a4, m: MT.PLASTER, t: 1 }); for (let i = 0; i < 4; i++) h.wf(h.W, 0, [[0.2 + i * 0.58, 2.3], [0.64 + i * 0.58, 2.3], [0.64 + i * 0.58, 2.6], [0.2 + i * 0.58, 2.6]], 0.13, PAL.win); h.to(0, 4.9, 2.3, 2.7, 0xb8653a, { k: 0xb8b0a4 }); h.fallrohr(0, 0);
    h.fe(1, [-4.6, -1.5, 1.5, 4.6], 6.8, 0.95, 1.35, { ...fe, n: 2 }); h.fe(1, [-4.6, -1.5, 1.5, 4.6], 4.0, 0.95, 1.35, { ...fe, n: 2 }); h.ga(0, [-4.1, 0, 4.1], 2.9, 10.0, 1.65, { c: 0xe9e4da, n: 2, fw: 1.15 }); h.kamin(-3, 1.2, 0.8, 1.4, 0xb0785a); h.kamin(6, 1.2, 0.7, 1.4, 0x4a4440); return h.fertig();
  },
  // Hauptstraße 14: olivgelber Rauputz, dunkelbraune Läden, Gaube. −z = Straße
  haupt14_m() {
    const h = new FHaus(10.3, 14.1, 7.2, 14.0), c = 0xb9b385, fe = { k: 0xf1efe8, kb: 0.17, f: 0xd6d8d6, s: 0x5c2822, n: 1, r: 2 };
    h.wand([[1.0, 0xa7a27a], [99, c]]); h.dach(MT.ROOF_R, { g: 0.2, o: 0.65 });
    h.fe(1, [-3.6, -1.2, 1.2, 3.6], 5.0, 1.0, 1.45, fe); h.fe(1, [-3.6, -1.2, 1.2, 3.6], 1.95, 1.0, 1.45, fe); h.fe(1, [-2.4, 2.4], 0.2, 1.1, 0.7, { f: 0x5a2a1c, n: 1, r: 1, si: 0 }); h.ga(1, [2.6], 2.6, 9.0, 1.35, { c: 0xcfcaa8, n: 2, fe: { k: 0x6b4630, f: 0x6b4630 } });
    for (const s of [2, 3]) { h.fe(s, [-3.8, 0, 3.8], 5.0, 1.0, 1.4, fe); h.fe(s, [-3.8, 0, 3.8], 1.95, 1.0, 1.4, fe); h.fe(s, [-1.8, 1.8], 8.2, 0.9, 1.2, fe); h.fe(s, [0], 11.0, 0.7, 0.9, { ...fe, s: undefined }); } h.fe(0, [-3, 0, 3], 5.0, 1, 1.4, fe); h.to(0, 0, 1.1, 2.2, 0x6b4630, { k: 0xe6e2d4 });
    h.kamin(2.9, -1.0, 0.95, 2.0, 0xa83a2c); return h.fertig();
  },
  // Hauptstraße 18: schwarzes Fachwerk, zwei Reihen Schleppgauben. −z = Marktbrunnen, −x = Giebel zum Rathaus
  haupt18_m() {
    const h = new FHaus(13.7, 12.3, 7.6, 15.6), d = MH.schwarz, w = MH.weiss, fe = { k: 0x3a2a22, kb: 0.1, f: 0x9a4a3c, n: 2, r: 2 }; h.rc = 0xb8d8dc;
    h.wand([[0.4, 0xb9b5aa], [3.4, 0xf3f1ea], [99, w]]); h.dach(MT.ROOF_R, { g: 0.4, o: 0.7 });
    h.fa(1, 3.95, 7.5, '/c.\\|/.c\\', d, { r: 2, k: 15, b: 0.26, d: 1 }); h.ka(h.B, 1, 0, 3.4, 13.7, 0.2, 0, 0.22, 0x8a4a38); h.fe(1, [-4.6, -3.4, -0.6, 0.6, 3.4, 4.6], 5.35, 0.9, 1.05, fe); h.fe(1, [-4.9, -3.2, 0.2, 1.9, 4.6], 1.0, 1.15, 1.4, { k: 0xb09a6c, f: 0x3a2c24, n: 2, r: 2 }); h.to(1, -1.4, 1.2, 2.3, 0x4a3426, { k: 0xb09a6c });
    h.ga(1, [-4.2, 0, 4.2], 1.5, 9.2, 0.75, { c: 0x4a3a30, m: MT.ROOF_R, n: 1 }); h.ga(1, [-2.2, 2.2], 1.4, 11.7, 0.65, { c: 0x4a3a30, m: MT.ROOF_R, n: 1 });
    for (const s of [3, 2]) { h.fa(s, 3.95, 7.5, '/c..c.\\', d, { r: 2, k: 12, b: 0.26 }); h.fa(s, 7.65, 10.5, '/.c.\\', d, { r: 2 }); h.fa(s, 10.6, 13.2, '/.\\', d, { r: 1 }); h.fe(s, [-3.8, -1.2, 1.2, 3.8], 5.35, 0.9, 1.05, fe); h.fe(s, [-1.2, 1.2], 8.7, 0.8, 1.0, fe); h.fe(s, [-3.8, 0, 3.8], 1.0, 1.1, 1.4, { k: 0xb09a6c, f: 0x3a2c24 }); }
    h.fa(0, 3.95, 7.5, '/..|..\\', d, { r: 2 }); h.fe(0, [-4, 0, 4], 5.3, 0.9, 1.1, fe); return h.fertig();
  },
  // Gasthof Hirsch, Hauptstraße 6: cremefarben, Vordach „PIZZERIA RISTORANTE“, goldener Hirsch am Ausleger. −z = Straße
  hirsch_m() {
    const h = new FHaus(24.2, 18.6, 8.3, 15.5), B = h.B, R = h.R, c = 0xe9d9b8, st = 0xc9b48a, fe = { k: st, kb: 0.18, f: FH.rahmen, n: 1, r: 2 };
    const m = h.teil(0, -2.1, 24.2, 14.4, 8.3, 15.5); m.wand([[0.6, 0xb8a888], [99, c]]); m.dach(MT.ROOF_R, { o: 0.85, g: 0.35, br: 0x6b3226 }); for (let i = 0; i < 34; i++) m.ka(B, 1, -11.7 + i * 0.71, 7.75, 0.22, 0.25, 0, 0.5, 0x6b3226);
    const ax = [-10.4, -7.6, -4.8, -2.0, 1.2, 4.2, 7.2, 10.2]; m.fe(1, ax, 5.1, 1.2, 1.85, fe); m.fe(1, [-10.4, -7.6, -4.8, 4.2, 7.2, 10.2], 1.3, 1.25, 2.0, fe); m.to(1, -1.2, 1.5, 2.5, 0x7a2f22, { y: 0.9, k: st, gl: 1, t: 1 });
    // Eingangsvordach mit Giebel auf Säulen, Freitreppe
    { const u = -1.2, z = 2.3, v = m.teil(-u, -m.z - z / 2, z, 4.4, 4.1, 5.4, 0, true); v.tief = -3.9; v.dach(MT.ROOF_R, { o: 0.4, g: 0.25, ein: -1, rinne: 1 }); v.wf(B, 2, [[-2.3, 4.05], [2.3, 4.05], [0, 5.35]], 0.02, 0x2c2420); v.ka(B, 2, 0, 3.6, 4.3, 0.75, 0, 0.06, 0x2c2420); v.text(2, -0.95, 4.06, 'PIZZERIA', 0.3, 0xe9c873, v.x + 0.06); v.text(2, -0.96, 3.68, 'RISTORANTE', 0.24, 0xe9c873, v.x + 0.06); for (const k of [-1.95, 1.95]) { const p = v.p(2, k, 0, -0.2); B.cyl(0.08, 0.09, 3.7, 6, p[0], 0, p[2], 0x2e3238); } for (let i = 0; i < 4; i++) h.bx(3.6, 0.24, 0.5, -u, i * 0.24 - 0.02, m.oz - m.z - 2.1 + i * 0.4, 0xb9b2a4, MT.STONE); h.bx(3.6, 0.9, 1.0, -u, 0, m.oz - m.z - 0.5, 0xb9b2a4, MT.STONE); h.lights.push([-u, 3.2, m.oz - m.z - 1.4, 9]); }
    m.text(1, -8.2, 4.05, 'GASTHOF', 0.5, 0x4a4036); { const p = m.p(1, -4.6, 5.0, 0.05), q = m.p(1, -4.6, 5.0, 2.0); B.tube([p, q], 0.045, 0x23211f, 4); limbBox(B, [q[0], 5.35, q[2] + 0.4], [q[0], 5.45, q[2] - 0.35], 0.3, 0.32, FH.gold); limbBox(B, [q[0], 5.5, q[2] - 0.3], [q[0], 5.95, q[2] - 0.5], 0.16, 0.16, FH.gold); for (const k of [-0.2, 0.2]) B.tube([[q[0], 5.95, q[2] - 0.5], [q[0] + k, 6.5, q[2] - 0.3]], 0.03, FH.gold, 4); B.box(0.08, 0.4, 0.9, q[0], 4.45, q[2] + 0.5, 0x2c2420); }
    for (const s of [2, 3]) { m.fe(s, [-4.6, -1.5, 1.5, 4.6], 5.1, 1.1, 1.75, fe); m.fe(s, [-4.6, -1.5, 1.5, 4.6], 1.4, 1.1, 1.8, fe); m.fe(s, [-2.4, 0, 2.4], 9.0, 0.95, 1.3, fe); } m.fe(0, [-9, -5, -1], 5.1, 1.1, 1.7, fe); m.fe(0, [-9, -5, -1], 1.4, 1.1, 1.7, fe);
    const a = h.teil(6.4, 7.2, 11.2, 4.2, [11.0, 10.0], 11.1, -2.0); a.wand([[99, c]], [0, 2, 3]); a.dach(MT.ROOF_R, { o: 0.3, g: 0.2, rinne: 1 }); a.fe(0, [-3.6, 0, 3.6], 7.2, 1.1, 1.5, fe); a.fe(0, [-3.6, 0, 3.6], 4.0, 1.1, 1.5, fe);
    for (const x of [-9, -5.8, 8.8]) tableSet(B, x, -h.z - 2.6, 0, null, 0); m.kamin(-5, 1, 0.8, 1.2, 0x9a5a45); mhLat(h, -6.8, -h.z - 1.4); return h.fertig();
  },
  // Vogtshäusle, Hintere Straße 32 (kleines dunkles Fachwerk, Bruchsteinsockel, Aufzugsgaube). −z = Straße
  vogt_m() {
    const h = new FHaus(6.1, 6.6, 5.9, 9.3, 0.4), d = 0x3a2820, g = 0x2c5240, fe = { k: d, kb: 0.08, f: FH.rahmen, s: g, n: 2, r: 3 }; h.tief = 4;
    h.wand([[2.7, 0xd9d3c4, MT.STONE], [99, 0xf1ede2]]); h.dach(MT.ROOF_R, { g: 0.15, o: 0.6 }); h.fa(1, 2.75, 5.85, '|.|.|.', d, { r: 2, b: 0.24 }); h.fe(1, [-1.5, 1.1], 3.8, 0.85, 1.35, fe); h.fe(1, [-1.6, 0.2], 0.9, 0.8, 1.2, fe); h.to(1, 2.1, 0.95, 2.1, 0x3a2820, { k: 0x8a8272 });
    for (const s of [2, 3]) { h.fa(s, 2.75, 5.85, '/.\\', d, { r: 2 }); h.fa(s, 5.95, 8.2, '/\\', d, { r: 1 }); h.fe(s, [0], 3.8, 0.85, 1.3, fe); } h.fe(0, [-1.4, 1.4], 3.6, 0.85, 1.2, fe); mhKran(h, 1, 0.1, 1.7, 6.3, 1.7, 0xf1ede2, g); return h.fertig();
  },
  // Gasthaus Sternen, Hauptstraße 39: Quaderputz im Erdgeschoss, Fachwerk darüber. +z = Straße
  haupt39_m() {
    const h = new FHaus(8.0, 14.2, 6.8, 12.7), d = 0x4a3024, w = 0xf0ece0, fe = { k: 0x6b5a48, kb: 0.1, f: FH.rahmen, n: 2, r: 3 }; h.wand([[3.1, 0xbdb6a6, MT.STONE], [99, w]]); h.dach(MT.ROOF_R, { g: 0.1 });
    h.ka(h.B, 0, 0, 3.05, 8.1, 0.2, 0, 0.18, 0xa9a294); h.fa(0, 3.55, 6.75, '/..|..\\', d, { r: 2, k: 9, d: 0 }); h.fe(0, [-2.7, -0.2, 2.5], 4.5, 0.95, 1.4, { ...fe, bl: 0xd9353a }); h.to(0, -2.4, 1.35, 2.5, 0x26312c, { b: 2, k: 0xd2ccbe, gl: 1 }); h.fe(0, [0.4, 2.4], 1.0, 1.0, 1.45, { k: 0xd2ccbe, f: 0x6b5238, n: 1, r: 1 }); for (const u of [-3.4, -1.3]) { const p = h.p(0, u, 2.5, 0.35); h.B.box(0.4, 0.55, 0.4, p[0], p[1], p[2], 0x2c2f30); h.lights.push([p[0], 2.8, p[2] + 0.3, 6]); }
    h.fe(1, [-2.4, 0, 2.4], 4.4, 0.95, 1.3, fe); h.fe(1, [-2.4, 2.4], 1.1, 0.95, 1.3, fe); h.kamin(1, -1, 0.8, 1.2, 0x9a5a45); return h.fertig();
  },
  // Hauptstraße 41: Ladenfront mit Ziegelvordächern. +z = Straße
  haupt41_m() {
    const h = new FHaus(9.6, 13.0, 10.7, 13.3), c = 0xf1e8e2, fe = { k: 0xdcd2cc, f: 0x8a4a38, n: 2, r: 1 }; h.wand([[0.4, 0xbdb2a8], [99, c]]); h.dach(MT.ROOF_R, { g: 0.15 });
    h.fe(0, [-3.4, -1.1, 1.2, 3.5], 7.9, 1.1, 1.5, fe); h.fe(0, [-3.4, -1.1, 1.2, 3.5], 4.8, 1.1, 1.5, fe); h.fe(0, [-1.7, 1.2], 0.6, 2.3, 1.9, { k: 0x8a4a30, f: 0x8a4a30, n: 1, r: 1, g: 8 }); h.to(0, -3.9, 1.05, 2.3, 0x8a4a30, { gl: 1 }); h.to(0, 3.7, 1.05, 2.3, 0x8a4a30, { gl: 1 });
    for (const [u, b] of [[-3.75, 1.9], [-1.6, 2.2], [0.9, 2.2], [3.4, 2.4]]) { h.R.mt(MT.ROOF_R); h.fl(h.R, [h.p(0, u - b / 2, 2.75, 1.2), h.p(0, u + b / 2, 2.75, 1.2), h.p(0, u + b / 2, 4.1, 0.05), h.p(0, u - b / 2, 4.1, 0.05)], PAL.snow); h.R.mt(MT.PLAIN); h.B.mt(MT.BOARD); h.fl(h.B, [h.p(0, u + b / 2, 2.65, 1.2), h.p(0, u - b / 2, 2.65, 1.2), h.p(0, u - b / 2, 4.0, 0.05), h.p(0, u + b / 2, 4.0, 0.05)], 0x7b4a2c); h.B.mt(MT.PLAIN); }
    for (const s of [2, 1, 3]) { h.fe(s, [-3, 0, 3], 7.9, 1.0, 1.4, fe); h.fe(s, [-3, 0, 3], 4.8, 1.0, 1.4, fe); } return h.fertig();
  },
  // Hauptstraße 37: dunkles Fachwerk zwischen Sternen und Nr. 35. +z = Straße
  haupt37_m() {
    const h = new FHaus(9.2, 12.0, 7.2, 12.8), d = MH.schwarz, fe = { k: 0x4a3426, kb: 0.1, f: FH.rahmen, n: 2, r: 3 }; h.rc = 0xadc4f3; h.wand([[2.9, 0xe9e2d0], [99, MH.weiss]]); h.dach(MT.ROOF_R, { g: 0.1 });
    h.fa(0, 3.0, 5.2, '/.|..|.\\', d, { r: 2, k: 10 }); h.fa(0, 5.25, 7.2, '/.|..|.\\', d, { r: 1 }); h.fe(0, [-3, -0.6, 1.8], 3.6, 0.9, 1.25, { ...fe, bl: 0xd9353a }); h.to(0, -2.6, 2.4, 2.5, 0x4a3426, { k: 0x8a7a62, t: 1 }); h.to(0, 0.2, 1.1, 2.2, 0x6b4630, { k: 0x8a7a62 }); h.fe(0, [2.8], 1.0, 1.2, 1.3, fe); h.ga(0, [-2.2, 1.8], 1.6, 8.6, 1.1, { c: 0xcbb79a, n: 2 });
    h.fe(1, [-3, 0, 3], 4.6, 0.9, 1.3, fe); h.fe(1, [-3, 3], 1.2, 0.9, 1.3, fe); return h.fertig();
  },
  // Kirchstraße 7 mit dem Galgenbrunnen: weiß, dunkelrote Läden, zurückgesetzte Ecke. +z = Kirchstraße
  kirch7_m() {
    const h = new FHaus(14.8, 12.2, 9.2, 13.0), B = h.B, w = 0xf4f2ee, fe = { k: 0xb9a88c, kb: 0.1, s: MH.lade, f: FH.rahmen, n: 2, r: 2 }; h.tief = 4;
    const m = h.teil(0, -0.3, 14.7, 9.4, 10.6, 12.9); m.tief = 4; m.wand([[0.5, 0xb9b09a], [99, w]]); m.dach(MT.ROOF_R, { g: 0.2, o: 0.5 });
    const v = h.teil(-1.2, 5.2, 12.2, 1.7, [9.4, 8.7], 9.5, -0.8); v.tief = -2.9; v.wand([[99, w]], [0, 2, 3]); v.dach(MT.ROOF_R, { g: 0.1, o: 0.4, rinne: 1 }); B.mt(MT.PLASTER); h.fl(B, [[-7.3, 2.9, 4.4], [4.9, 2.9, 4.4], [4.9, 2.9, 6.05], [-7.3, 2.9, 6.05]], 0xdedbd2); B.mt(MT.PLAIN); for (const x of [-7.0, -1.2, 4.6]) h.bx(0.55, 2.95, 0.55, x, 0, 5.75, w, MT.PLASTER);
    v.fe(0, [-4.6, -1.6, 1.4, 4.4], 6.4, 1.0, 1.35, fe); v.fe(0, [-4.6, -1.6, 1.4, 4.4], 3.6, 1.0, 1.35, { ...fe, bl: 0xe05a5a }); m.fe(0, [-4.6, -2.2], 1.0, 0.7, 1.0, fe); m.fe(0, [1.8], 0.9, 1.5, 1.4, { ...fe, bl: 0xe05a5a }); m.to(0, 5.6, 1.1, 2.2, 0xb07a44, { k: 0xb9b09a });
    m.fe(1, [-5.4, -1.8, 1.8, 5.4], 7.6, 1, 1.35, fe); m.fe(1, [-5.4, -1.8, 1.8, 5.4], 4.6, 1, 1.35, fe); for (const s of [2, 3]) { m.fe(s, [-2.8, 0.4, 3.2], 7.6, 0.95, 1.3, fe); m.fe(s, [-2.8, 0.4, 3.2], 4.4, 0.95, 1.3, fe); m.fe(s, [-2.8, 0.4], 1.2, 0.95, 1.3, fe); }
    { const x = 1.4, z = 7.4; B.mt(MT.STONE); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; B.box(0.82, 1.0, 0.3, x + Math.cos(a) * 1.35, -0.1, z + Math.sin(a) * 1.35, 0xbdb299, Math.PI / 2 - a); B.box(0.88, 0.14, 0.42, x + Math.cos(a) * 1.35, 0.9, z + Math.sin(a) * 1.35, 0xc9c0aa, Math.PI / 2 - a); } B.mt(MT.PLAIN).cyl(1.25, 1.25, 0.06, 12, x, 0.8, z, 0x2b2e30); h.bx(0.28, 3.0, 0.28, x - 1.55, 0, z - 0.2, 0x4a3a2e, MT.BOARD); h.bx(2.2, 0.3, 0.28, x - 0.6, 2.9, z - 0.2, 0x4a3a2e, MT.BOARD); limbBox(B, [x - 1.5, 2.0, z - 0.2], [x - 0.7, 2.95, z - 0.2], 0.18, 0.18, 0x4a3a2e); B.tube([[x + 0.1, 2.9, z - 0.2], [x + 0.1, 1.9, z - 0.2]], 0.02, 0x2b2b30, 4); B.mt(MT.BOARD).cyl(0.3, 0.24, 0.4, 8, x + 0.1, 1.5, z - 0.2, 0x6b4a34); B.mt(MT.BLUMEN).cyl(0.45, 0.4, 0.35, 8, x + 0.1, 1.85, z - 0.2, 0xc0468a); B.mt(MT.PLAIN); } mhLat(h, 6.6, 7.2);
    return h.fertig();
  },
  // Kurze Straße 8 am Narrenbrunnen: grauer Altputz, Eckquader. +x = Giebel zum Brunnen
  kurze8_m() {
    const h = new FHaus(8.6, 7.6, 5.6, 9.9), B = h.B, c = 0xb4b2ae, fe = { k: 0xc9c2b2, kb: 0.1, f: FH.rahmen, n: 2, r: 2 }; const m = h.teil(0, -1.1, 8.6, 7.4, 5.6, 9.9); m.wand([[99, c]]); m.dach(MT.ROOF_R, { g: 0.3 }); for (const s of [2, 0, 1]) for (const k of s === 2 ? [-1, 1] : [s ? -1 : 1]) for (let i = 0; i < 9; i++) m.ka(B, s, k * (m.hb(s) - (i % 2 ? 0.25 : 0.4)), i * 0.62, i % 2 ? 0.5 : 0.8, 0.56, 0, 0.06, 0xc9bfa4);
    m.fe(2, [-1.8, 1.9], 3.9, 0.95, 1.2, fe); m.fe(2, [1.9], 1.3, 0.95, 1.2, fe); m.fe(2, [0], 6.7, 0.8, 0.9, fe); m.fe(0, [-2.4, 1.2], 3.4, 0.9, 1.2, fe); m.fe(1, [-2.4, 0, 2.4], 3.4, 0.9, 1.2, fe); m.to(1, 0.6, 1.1, 2.2, 0x6b4630, { k: 0xb9b09a });
    const a = h.teil(-1.2, 3.7, 6.2, 2.3, [5.2, 3.2], 5.3, -1.1); a.wand([[99, c]], [0, 2, 3]); a.dach(MT.ROOF_R, { g: 0.2, rinne: 1 }); a.fe(0, [-1.5, 1.5], 1.2, 0.8, 1.1, fe);
    // Narrenbrunnen: gepflasterter Beckenrand, halbes Mühlrad, Narrenfigur
    { const x = 10.2, z = -5.6; for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; B.mt(MT.STONE).box(1.6, 0.4, 0.7, x + Math.cos(a) * 3.4, 0, z + Math.sin(a) * 2.6, 0xb9aeb0, Math.PI / 2 - a); } B.mt(MT.PLAIN).cyl(3.1, 3.1, 0.1, 14, x, 0.18, z, 0x7fd0cf); for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; B.mt(MT.STONE).box(0.75, 0.5, 0.4, x, 0.2 + Math.sin(t) * 1.5, z + Math.cos(t) * 1.5, 0xa87a5c, 0); } B.box(0.5, 2.2, 0.5, x, 0, z, 0xa9a294); B.mt(MT.PLAIN).cyl(0.32, 0.5, 1.1, 8, x, 2.1, z, 0xf0ead8); B.sphere(0.32, x, 3.4, z, 0xb86a4a); B.box(0.5, 0.35, 0.5, x, 3.65, z, 0x8e3a2c); B.box(0.6, 0.4, 0.3, x + 0.25, 2.5, z, 0xb5402e); }
    return h.fertig();
  },
  // Gästehaus Theresia, Schloßstraße 8: vier Geschosse, weiß, rote Läden. −z = Schloßstraße
  schloss8_m() {
    const h = new FHaus(15.6, 7.7, 12.4, 14.8), fe = { k: 0xd9d6ce, s: 0x9c2a38, f: FH.rahmen, n: 2, r: 1 }; h.tief = 4; h.wand([[3.0, 0xb4bcbe], [99, 0xf6f5f2]]); h.dach(MT.ROOF_R, { g: 0.25, o: 0.5 });
    for (const s of [0, 1]) for (const y of [3.7, 6.5, 9.4]) h.fe(s, [-6, -3, 0, 3, 6], y, 1.0, 1.4, fe); for (const s of [2, 3]) for (const y of [3.7, 6.5, 9.4]) h.fe(s, [-1.8, 1.8], y, 0.95, 1.4, fe); for (const s of [0, 1]) { h.fe(s, [-5.6, -2.4, 4.8], 0.9, 1.1, 1.4, { k: 0xcfd4d4, f: FH.rahmen, n: 2, r: 1 }); h.to(s, 1.6, 1.2, 2.3, 0x5a3a2c, { b: 1, k: 0xcfd4d4, gl: 1 }); for (const y of [0.9, 1.7, 2.5]) h.ka(h.B, s, 0, y, 15.6, 0.07, 0, 0.03, 0x9aa2a4); }
    { const p = h.p(1, -6.8, 4.2, 0.05), q = h.p(1, -6.8, 4.2, 1.6); h.B.tube([p, q], 0.04, 0x23211f, 4); h.B.box(0.08, 0.7, 1.1, q[0], 3.3, q[2] + 0.6, 0x2b2a28); } h.kamin(3, 0.4, 0.8, 1.0, 0xb9b1a4); return h.fertig();
  },
  // Bahnhof Mühlheim (Donautalbahn): wie Fridingen, helle Schindeln, dunkelrote Läden, warmer Sandstein. −z = Gleis
  bahnhof_m() { return fhBahnhof({ L: 17.8, T: 10.1, stein: 0xb08a4a, sch: 0xe6e8dc, br: 0xe2e4d6, zg: 0xb5513a, sd: 0x8a4a3c, lad: 0x8c1f2c, name: 'MÜHLHEIM', u: -1.02 }); },
  // Haldenstraße 1–7: kleine Bürgerhäuser an der Stadtmauer. +z = Gasse
  halden1_m() {
    const h = new FHaus(9.0, 8.8, 5.3, 9.6), d = 0xa5523a, fe = { k: 0xe0d6c4, s: 0xa03038, f: FH.rahmen }; h.tief = 5; h.wand([[2.5, 0xf1ece0], [99, MH.weiss]]); h.dach(MT.ROOF_R, { g: 0.3 }); h.fa(0, 2.55, 5.2, '/..|..\\', d, { r: 2, k: 9 }); h.fe(0, [-2.8, 0, 2.8], 3.4, 0.9, 1.2, { ...fe, bl: 0xe07aa0 }); h.fe(0, [-2.6, 2.8], 0.9, 0.9, 1.2, fe); h.to(0, 0.3, 1.0, 2.1, 0x6b4630, { k: 0xc7bda8 });
    for (const s of [2, 3]) { h.fa(s, 2.55, 5.2, '/..\\', d, { r: 2 }); h.fe(s, [-2, 2], 3.4, 0.9, 1.2, fe); h.fe(s, [0], 6.4, 0.8, 1, fe); } h.fe(1, [-2.6, 0, 2.6], 3.2, 0.9, 1.2, fe); h.fe(1, [-2.6, 2.6], -1.5, 0.9, 1.2, fe); h.ga(0, [-2], 1.8, 6.7, 1.0, { n: 2 }); return h.fertig();
  },
  halden3_m() { // schmal, blaugraue Läden, rotes Zwerchhaus in der Mitte
    const h = new FHaus(5.7, 7.4, 4.6, 8.9), B = h.B, d = 0x9c2030, w = 0xf5f3ee, fe = { k: 0xd9c9b8, s: 0x5f6f86, f: FH.rahmen, n: 2, r: 3, bl: 0xe08a8a }; h.tief = 5; h.wand([[99, w]]); h.dach(MT.ROOF_R, { g: 0.1, l: [1, -0.95, 0.95] });
    h.fe(0, [-1.95, 1.95], 2.9, 0.62, 1.15, fe); h.fe(0, [-1.95, 1.95], 0.7, 0.62, 1.1, { ...fe, bl: 0 }); const q = h.teil(0, 1.95, 3.7, 1.9, 6.7, 7.9, 0, true); q.tief = 2; q.wand([[99, w]], [0, 1, 3]); q.dach(MT.ROOF_R, { g: 0.5, o: 0.4, ein: 1, rinne: 1, br: 0xb06a5a }); const V = q.x + 0; void V; q.fa(3, 0.1, 2.3, 'X', d, { r: 1 }); q.fa(3, 2.35, 4.5, 'X', d, { r: 1 }); q.fa(3, 4.55, 6.7, '|', d, { r: 0 }); q.fe(3, [-0.32, 0.32], 5.0, 0.5, 1.4, { f: FH.rahmen, k: d, kb: 0.05, n: 1, r: 3, si: 0 }); q.fe(3, [-0.32, 0.32], 1.0, 0.5, 1.2, { f: FH.rahmen, k: d, kb: 0.05, n: 1, r: 3, si: 0 }); q.wf(B, 3, [[-0.6, 6.9], [0.6, 6.9], [0, 7.6]], 0.05, 0xf3efe6); q.ba(3, [0, 6.7], [0, 7.8], 0.12, d, 0.08);
    h.fe(1, [-1.5, 1.5], 2.6, 0.9, 1.2, { ...fe, bl: 0 }); h.fe(1, [-1.5, 1.5], -1.5, 0.9, 1.2, { ...fe, bl: 0 }); return h.fertig();
  },
  halden5_m() { // weiß, drei rote Ladenpaare mit Blumen, Aufzugsgaube
    const h = new FHaus(8.1, 8.8, 5.2, 10.1), fe = { k: 0xd9d4c8, s: 0x9c2a34, f: 0x3a3436, n: 2, r: 3 }; h.tief = 5; h.wand([[99, 0xf6f4ef]]); h.dach(MT.ROOF_R, { g: 0.15 }); h.fe(0, [-0.6, 1.1, 2.8], 3.3, 0.72, 1.2, { ...fe, bl: 0xd9455a }); h.fe(0, [-2.9], 3.4, 0.6, 0.9, { k: 0xd9d4c8 }); h.fe(0, [0.8], 0.9, 0.85, 1.2, fe); h.to(0, -1.0, 0.95, 2.1, 0x4a4240, { k: 0xc7bda8 }); h.to(0, 2.7, 0.95, 2.1, 0x9c2a34, { k: 0xc7bda8 }); mhKran(h, 0, 1.6, 2.0, 6.2, 1.8, 0xf6f4ef, 0x9c5a44); h.fe(1, [-2.6, 0, 2.6], 3.2, 0.9, 1.2, fe); h.fe(1, [-2.6, 0, 2.6], -1.2, 0.9, 1.2, fe); h.kamin(-2.4, 0.5, 0.6, 1.1, 0xa85a45); return h.fertig();
  },
  halden7_m() { // cremefarben, Aufzugsgaube mit Kranbalken
    const h = new FHaus(6.9, 8.6, 6.4, 9.6), fe = { k: 0xd9cfb8, f: FH.rahmen, n: 2, r: 2 }; h.tief = 5; h.wand([[0.5, 0xb9b09a], [99, 0xf0ebdc]]); h.dach(MT.ROOF_R, { g: 0.1 }); h.fe(0, [-2.3, 0, 2.3], 4.3, 0.8, 1.2, fe); h.fe(0, [-2.3, 0, 2.3], 2.6, 0.8, 1.1, fe); h.to(0, -0.4, 1.0, 2.0, 0x6b4630, { k: 0xc7bda8 }); h.to(0, 2.1, 1.0, 2.0, 0x7a2c26, { k: 0xc7bda8 }); mhKran(h, 0, -0.6, 1.7, 7.0, 1.4, 0xe9e2d0, 0x6b4630); h.fe(1, [-2, 2], 4.2, 0.9, 1.2, fe); h.fe(1, [-2, 2], 0.9, 0.9, 1.2, fe); return h.fertig();
  },
  // Schloss Bronnen über dem Donautal: Wohnturm mit Walmdach. Kommt mit dem Felsen aus dem Geländemodell
  bronnen_m() { // Schloss Bronnen nach Luftaufnahmen: cremefarbener Turmbau, geknicktes rotes Dach mit goldenen Knäufen, südlicher Vorbau mit Walmdach
    const h = mhWand(new FHaus(11.2, 11.0, 9.4, 15.0)), B = h.B, w = 0xf0dfbc, g = 0x1f5148, f = { k: 0xe2cfa6, kb: 0.1, s: g, f: FH.rahmen, n: 2, r: 3 }, zu = (s, u, y, b, hh, t = h) => { t.ka(B, s, u, y, b + 0.24, hh + 0.24, 0, 0.05, 0xe2cfa6); B.mt(MT.BOARD); t.ka(B, s, u, y + 0.12, b, hh, 0.02, 0.09, g); B.mt(MT.PLAIN); };
    h.tief = 8; h.rc = 0xeeb4ac; h.wand([[-0.6, 0xb5ab94, MT.STONE], [99, w]]);
    const K = (a, b) => [[-a, -b], [-a, b], [a, b], [a, -b]]; // Dach: Aufschiebling, steile Fläche, Gesims, flache Haube
    beMantel(h, K(6.15, 6.05), 9.25, K(5.3, 5.2), 10.1, MT.ROOF_R); beMantel(h, K(5.3, 5.2), 10.1, K(3.6, 3.5), 12.9, MT.ROOF_R); beMantel(h, K(3.85, 3.75), 12.85, [[-1.4, -0.1], [-1.4, 0.1], [1.4, 0.1], [1.4, -0.1]], 14.9, MT.ROOF_R);
    beMauer(h, K(3.62, 3.52), 12.6, 12.9, 0xb4574a); h.fl(B, [h.w3(-6.1, 9.24, -6), h.w3(6.1, 9.24, -6), h.w3(6.1, 9.24, 6), h.w3(-6.1, 9.24, 6)], 0xe2cfa6); h.fl(B, [h.w3(-3.85, 12.84, -3.75), h.w3(3.85, 12.84, -3.75), h.w3(3.85, 12.84, 3.75), h.w3(-3.85, 12.84, 3.75)], 0xb4574a);
    for (const x of [-1.35, 1.35]) { B.tube([[x, 14.8, 0], [x, 15.7, 0]], 0.05, FH.kupfer, 4); fhHelm(B, [[0.02, 0], [0.2, 0.12], [0.2, 0.3], [0.02, 0.45]], 5, x, 15.6, 0, FH.gold); }
    zu(3, 1.6, 5.9, 1.3, 2.6); h.fe(3, [-3.2, 3.4], 2.2, 1.1, 1.6, f); h.fe(3, [-3.2], 6.2, 1.1, 1.7, f); h.to(3, 0.2, 1.4, 2.4, 0x5a3a26, { b: 1, k: 0xb5ab94 });
    zu(0, -4.1, 6.2, 1.1, 1.9); for (const s of [1, 2]) { h.fe(s, [-3.2, 0, 3.2], 6.2, 1.1, 1.7, f); h.fe(s, [-3.2, 3.2], 2.2, 1.1, 1.6, f); }
    const a = mhWand(h.teil(1.6, 7.4, 6.4, 4.0, 6.4, 6.4)), Q = [[-3.7, -2], [-3.7, 2.5], [3.7, 2.5], [3.7, -2]]; a.tief = 9; a.wand([[-0.6, 0xb5ab94, MT.STONE], [99, w]], [0, 2, 3]); a.rc = h.rc; beMantel(a, Q, 6.25, [[-3.0, -2], [-3.0, 1.8], [3.0, 1.8], [3.0, -2]], 6.75, MT.ROOF_R); beMantel(a, [[-3.0, -2], [-3.0, 1.8], [3.0, 1.8], [3.0, -2]], 6.75, [[-0.6, -2], [-0.6, -1.4], [0.9, -1.4], [0.9, -2]], 8.9, MT.ROOF_R, false); a.fl(B, Q.map(([x, z]) => a.w3(x, 6.24, z)).reverse(), 0xe2cfa6);
    zu(3, 0.2, 4.3, 1.0, 1.5, a); zu(3, 0.2, 1.2, 1.0, 1.7, a); h.bx(1.9, 0.7, 1.0, 0.2, 7.3, 8.2, 0x6f7a80, MT.METAL);
    B.mt(MT.PLASTER).box(0.75, 3.4, 0.75, 0.9, 10.2, 4.6, w); B.mt(MT.PLAIN); h.bx(1.1, 0.14, 1.3, 2.6, 11.35, 4.5, 0x8fb0c8, MT.GLAS);
    return h.fertig();
  },
  bronnenhaus_m() { // Vorburg auf der Felskante: unten verputzt, oben graues Fachwerk, Westgiebel verbrettert, Schleppdach im Osten
    const h = new FHaus(11.6, 6.4, 5.4, 9.8), B = h.B, d = 0x77716b, w = 0xf2f0ea, r = 0x9c2430, br = 0x47423f, fe = { k: d, kb: 0.09, f: FH.rahmen, s: r, n: 2, r: 3 }; h.rc = 0xadc4f3; h.tief = 12; h.rc = 0xf4b0a4; h.wand([[-3.4, 0xb5ab94, MT.STONE], [99, w]]); h.dach(MT.ROOF_R, { g: 0.35, o: 0.5 });
    for (const s of [0, 1]) { h.fa(s, 2.9, 5.35, '/..|./.\\', d, { r: 2 }); h.fe(s, [-3.6, -0.3, 3.4], 3.55, 0.95, 1.2, fe); } h.ka(B, 0, -2.4, 2.65, 6.4, 0.25, 0, 0.3, 0x5a4c40); h.fe(0, [-3.7], 0.3, 0.9, 1.0, { ...fe, k: w }); h.fe(1, [-3.6, 0, 3.4], 0.5, 0.9, 1.1, { ...fe, k: w });
    B.mt(MT.BOARD); h.wf(B, 3, [[-3.2, 2.4], [3.2, 2.4], [3.2, 5.4], [0, 9.8], [-3.2, 5.4]], 0.1, br); B.mt(MT.PLAIN); h.fe(3, [-1.7, 1.7], 3.6, 0.8, 1.2, { ...fe, k: br }); h.fe(3, [0.2], 6.4, 0.7, 0.95, { ...fe, k: br });
    h.to(0, 1.5, 1.7, 1.9, r, { b: 1, k: w, y: 0.7 }); h.bx(3.2, 3.6, 1.6, 1.8, -3.2, 4.0, 0xb5ab94, MT.STONE); h.bx(3.4, 0.16, 1.8, 1.8, 0.4, 4.0, 0xb8604c, MT.ROOF_R); h.bx(0.9, 5.4, 0.7, -5.4, -3.2, 3.5, w, MT.PLASTER);
    // Schleppdach: weiße Seitenwände steigen mit dem Dach an
    B.mt(MT.PLASTER); for (const z of [3.2, -3.2]) { const P = [h.w3(5.8, -6, z), h.w3(9.3, -6, z), h.w3(9.3, 2.5, z), h.w3(5.8, 5.6, z)]; h.fl(B, z > 0 ? P : P.reverse(), w); } h.fl(B, [h.w3(9.3, -6, 3.2), h.w3(9.3, -6, -3.2), h.w3(9.3, 2.5, -3.2), h.w3(9.3, 2.5, 3.2)], w); B.mt(MT.PLAIN);
    h.R.mt(MT.ROOF_R); h.fl(h.R, [h.w3(5.7, 5.8, 3.5), h.w3(9.8, 2.2, 3.5), h.w3(9.8, 2.2, -3.5), h.w3(5.7, 5.8, -3.5)], h.rc); h.R.mt(MT.PLAIN); h.ka(B, 0, 7.6, 2.3, 0.5, 0.9, 0, 0.04, 0x2a2624); h.ka(B, 0, 4.4, 0.6, 0.7, 0.7, 0, 0.04, 0x5b5f62); h.kamin(-0.3, 0.2, 0.7, 1.0, 0x8c98a2); return h.fertig();
  },
  bronnenkap_m() { // Schlosskapelle: weißer Würfel mit altem Zeltdach, offener Dachreiter mit Kupferhaube; Gartenmauer entlang der Felskante
    const h = mhWand(new FHaus(5.6, 5.2, 3.6, 3.6)), B = h.B; h.tief = 8; h.rc = 0x7d8c8c; h.wand([[99, 0xf1efec]]); const K = (a, b) => [[-a, -b], [-a, b], [a, b], [a, -b]]; beMantel(h, K(3.15, 2.95), 3.5, K(2.6, 2.4), 4.0, MT.ROOF_R); beMantel(h, K(2.6, 2.4), 4.0, K(0.3, 0.3), 6.6, MT.ROOF_R); h.fl(B, K(3.1, 2.9).map(([x, z]) => h.w3(x, 3.49, z)).reverse(), 0xd8cfc0);
    h.fe(0, [0.9], 1.7, 0.45, 0.9, { f: 0x3a3a3c, b: 1, k: 0xe4e0d8, n: 1, r: 2 }); h.fe(1, [-0.9], 1.7, 0.45, 0.9, { f: 0x3a3a3c, b: 1, k: 0xe4e0d8, n: 1, r: 2 }); h.to(3, -0.6, 1.0, 2.1, 0x5a3a26, { b: 1, k: 0xd8cfb8 });
    for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) B.box(0.12, 1.6, 0.12, x, 6.2, z, 0x4a4640); fhHelm(B, [[0.75, 0], [0.62, 0.35], [0.5, 0.75], [0.2, 0.95], [0.06, 1.5]], 6, 0, 7.6, 0, 0x2f5a50); fhHelm(B, [[0.02, 0], [0.13, 0.1], [0.13, 0.22], [0.02, 0.32]], 5, 0, 9.05, 0, FH.gold);
    for (const [a, b, u, v] of [[[-2.8, 2.0], [-9.2, 0.6], 0.6, 0.3], [[-9.2, 0.6], [-15.4, -0.6], 0.3, -0.4]]) beMauerwerk(h, a, b, -7, [[0, u + 0.4], [1, v + 0.4]], 0.5, 0xa79f90); return h.fertig();
  },
  // Hotel am Oberen Tor: rosa Putz, zwei geschweifte Zwerchgiebel, dazwischen ein Balkon, gläserner Vorbau; links der niedrigere Nebenbau. +z = Straße
  hotel_m() {
    const h = new FHaus(27.2, 11.8, 8.9, 13.6), B = h.B, R = h.R, ro = 0xe4cdc6, la = 0xa9777a, ge = 0xcbbfb2, br = 0x4a3f3a, z0 = 5.9, fe = { f: FH.rahmen, k: ge, kb: 0.12 }, fl = { ...fe, s: la }; h.tief = 5; h.rc = 0xa4908e;
    const m = h.teil(6.1, 0, 15, 11.8, 8.9, 13.6), n = h.teil(-7.5, 1.1, 12.2, 8.8, 7.4, 10.7); for (const t of [m, n]) t.rc = h.rc;
    beWalm(m, 8.9, 13.6, -4.3, 4.3, [[0.5, 0xbdb3a6], [99, ro]], { o: 0.55, br }); n.wand([[0.5, 0xbdb3a6], [99, 0xe2c3bc]]); n.dach(MT.ROOF_R, { o: 0.5, g: 0.3, br, ein: 1 });
    // Umriss des Schweifgiebels, rechte Hälfte von der Traufe zum First
    const G = [[3.0, 8.7], [2.62, 8.9], [2.4, 9.35], [2.22, 10.0], [2.02, 10.8], [1.76, 11.5], [1.45, 12.0]], hi = (y) => Math.min(z0, z0 - (y - 8.9) / 0.797), vor = 0.7, W = (x, y, z) => m.w3(x, y, z);
    for (const c of [-4.75, 4.75]) {
      const b = m.teil(c, z0 + vor / 2 - 0.05, 5.4, vor + 0.1, 8.9, 8.9); b.tief = 5; b.wand([[0.5, 0xbdb3a6], [99, ro]], [0, 2, 3]); const at = b.z;
      B.mt(MT.PLASTER); b.wf(B, 0, [[-2.7, 8.8], [2.7, 8.8], ...G.slice(1).map(([x, y]) => [x, y]), ...G.slice(1).reverse().map(([x, y]) => [-x, y])], 0, ro, at); B.mt(MT.PLAIN);
      const zv = z0 + vor + 0.55; // Dachhaut des Giebels: vorn übersteht sie, hinten läuft sie in das Hauptdach
      for (const q of [-1, 1]) for (let i = 0; i < G.length - 1; i++) {
        const [xa, ya] = G[i], [xb, yb] = G[i + 1], P = [W(c + q * xa, ya + 0.15, zv), W(c + q * xa, ya + 0.15, hi(ya) - 0.2), W(c + q * xb, yb + 0.15, hi(yb) - 0.2), W(c + q * xb, yb + 0.15, zv)], D = (L) => (q > 0 ? L : L.slice().reverse());
        R.mt(MT.ROOF_R); h.fl(R, D(P), h.rc); R.mt(MT.PLAIN); h.fl(B, D(P.map(([x, y, z]) => [x, y - 0.17, z])).slice().reverse(), br);
        h.fl(B, D([W(c + q * xa, ya - 0.12, zv), W(c + q * xa, ya + 0.15, zv), W(c + q * xb, yb + 0.15, zv), W(c + q * xb, yb - 0.12, zv)]), 0x6a5c54);
      }
      { const y = 12.15, t = 13.3, v = zv - 1.7; R.mt(MT.ROOF_R); h.fl(R, [W(c - 1.65, y - 0.05, zv + 0.1), W(c + 1.65, y - 0.05, zv + 0.1), W(c, t, v)], h.rc); h.fl(R, [W(c + 1.65, y - 0.05, zv + 0.1), W(c + 1.45, y, hi(12) - 0.3), W(c, t, 0.4), W(c, t, v)], h.rc); h.fl(R, [W(c - 1.45, y, hi(12) - 0.3), W(c - 1.65, y - 0.05, zv + 0.1), W(c, t, v), W(c, t, 0.4)], h.rc); R.mt(MT.PLAIN); const p = W(c, t, v); B.sphere(0.14, p[0], p[1] + 0.2, p[2], 0x5a3a34); }
      for (const [y, k] of [[3.35, 0.2], [6.25, 0.22]]) b.ka(B, 0, 0, y, 5.5, k, 0, 0.12, ge, at);
      b.fe(0, [-1.6, 0, 1.6], 1.05, 1.05, 1.65, { ...fe, at, bl: true, r: 3 }); b.fe(0, [-1.15, 1.15], 4.0, 0.95, 1.6, { ...fl, at }); b.fe(0, [-0.5, 0.5], 6.95, 0.92, 1.6, { ...fe, at }); B.mt(MT.BOARD); for (const u of [-1.4, 1.4]) b.ka(B, 0, u, 6.9, 0.5, 1.7, 0, 0.1, la, at); B.mt(MT.PLAIN); b.fe(0, [-0.42, 0.42], 10.3, 0.66, 0.95, { ...fe, at, n: 2 });
    }
    // Mitte: gläserner Vorbau, ein Fenster, darüber der Balkon mit weißer Brüstung
    m.fe(0, [0.9], 4.0, 0.95, 1.6, fl); m.fe(0, [-1.2, 0, 1.2], 6.45, 0.9, 1.95, { ...fe, si: 0 }); B.mt(MT.PLAIN); m.ka(B, 0, 0, 6.05, 4.1, 0.3, 0, 1.45, ge); m.ka(B, 0, 0, 7.25, 4.1, 0.1, 1.32, 1.45, 0xf2efe8); for (let i = 0; i < 15; i++) m.ka(B, 0, -1.96 + i * 0.28, 6.35, 0.1, 0.9, 1.34, 1.42, 0xf2efe8);
    { const x0 = 4.3, x1 = 7.9, z1 = z0 + 3.4, gl = 0x9fb6bd, P = (x, y, z) => h.w3(x, y, z), my = 4.0, mx = (x0 + x1) / 2; B.mt(MT.GLAS); h.fl(B, [P(x0, 0, z1), P(x1, 0, z1), P(x1, 2.75, z1), P(mx, my, z1), P(x0, 2.75, z1)], gl); h.fl(B, [P(x1, 0, z1), P(x1, 0, z0), P(x1, 2.75, z0), P(x1, 2.75, z1)], gl); h.fl(B, [P(x0, 0, z0), P(x0, 0, z1), P(x0, 2.75, z1), P(x0, 2.75, z0)], gl); h.fl(B, [P(x0 - 0.2, 2.75, z1 + 0.2), P(mx, my + 0.1, z1 + 0.2), P(mx, my + 0.1, z0), P(x0 - 0.2, 2.75, z0)].reverse(), gl); h.fl(B, [P(x1 + 0.2, 2.75, z1 + 0.2), P(x1 + 0.2, 2.75, z0), P(mx, my + 0.1, z0), P(mx, my + 0.1, z1 + 0.2)].reverse(), gl); B.mt(MT.PLAIN);
      for (const [a, b] of [[P(x0, 0, z1), P(x0, 2.75, z1)], [P(x1, 0, z1), P(x1, 2.75, z1)], [P(x0 - 0.2, 2.75, z1 + 0.1), P(mx, my + 0.1, z1 + 0.1)], [P(x1 + 0.2, 2.75, z1 + 0.1), P(mx, my + 0.1, z1 + 0.1)], [P(x0, 2.75, z1), P(x1, 2.75, z1)], [P(mx - 0.6, 0, z1), P(mx - 0.6, 2.3, z1)], [P(mx + 0.6, 0, z1), P(mx + 0.6, 2.3, z1)], [P(mx - 0.6, 2.3, z1), P(mx + 0.6, 2.3, z1)]]) limbBox(B, a, b, 0.1, 0.1, 0xd9dcd8); h.lights.push([mx, 2.4, z1 + 0.6, 6]); }
    // Nebenbau, Rückseite und Schmalseiten
    n.fe(0, [-4.3, -1.6, 1.1, 3.6], 1.0, 1.0, 1.45, fl); n.fe(0, [-4.3, -1.6, 1.1, 3.6], 4.5, 1.0, 1.4, { ...fl, s: 0x96494c }); n.fe(1, [-4, -1.3, 1.3, 4], 4.5, 0.95, 1.35, fe); n.fe(1, [-4, 4], 1.1, 0.95, 1.35, fe); n.fe(3, [-2.4, 0, 2.4], 4.5, 0.95, 1.35, fl); n.fe(3, [-0.9, 0.9], 7.9, 0.8, 1.1, fe);
    for (const [s, us] of [[1, [-5.6, -2, 2, 5.6]], [2, [-3.6, 0, 3.6]]]) for (const y of [1.05, 4.0, 6.95]) m.fe(s, us, y, 0.95, 1.55, y > 2 ? fl : fe); m.kamin(-1.5, -1.4, 0.8, 1.2, 0x8a5a48); n.kamin(2, 0.5, 0.7, 1, 0x8a5a48);
    // weißer Staketenzaun vor der Terrasse
    for (const [a, b] of [[-3, 3.6], [8.6, 13.4]]) { for (const y of [0.35, 0.8]) B.box(b - a, 0.07, 0.05, (a + b) / 2, y, 12.2, 0xf2f1ec); for (let x = a; x <= b; x += 0.3) B.box(0.12, 1.05, 0.04, x, 0.05, 12.25, 0xf6f5f0); }
    return h.fertig();
  },
  // Neugotische Kirche in Stetten: Tuffstein, Turm in der Schauseite (+x), zwei Vorhallen, Strebepfeiler, blaugrauer Spitzhelm mit Ecktürmchen
  stetten_m() {
    const h = new FHaus(36, 16, 10, 18.5), B = h.B, R = h.R, t = 0xc6b99e, st = 0xd2c8b2, ku = 0x55666c, gr = 0x5f7d74, dh = 0x776a62; h.tief = 3; h.rc = dh;
    const n = h.teil(1, 0, 25, 14.6, 10, 18.5); n.rc = dh; n.wand([[99, t, MT.STONE]]); n.dach(MT.DACH, { o: 0.3, g: 0.12, br: st });
    // Spitzbogen: Umriss über der Breite w, Scheitel bei y + hh
    const spitz = (u, y, w, hh) => { const a = w / 2, k = y + hh - w * 0.866, P = [[u - a, y], [u + a, y]]; for (let i = 0; i <= 4; i++) { const q = i * Math.PI / 12; P.push([u - a + w * Math.cos(q), k + w * Math.sin(q)]); } for (let i = 3; i >= 0; i--) { const q = i * Math.PI / 12; P.push([u + a - w * Math.cos(q), k + w * Math.sin(q)]); } return P; };
    const gf = (H, s, u, y, w, hh, at) => { B.mt(MT.PLAIN); H.wf(B, s, spitz(u, y - 0.2, w + 0.5, hh + 0.5), 0.05, st, at); H.W.mt(MT.PLAIN); H.wf(H.W, s, spitz(u, y, w, hh), 0.09, 0x4b5c6b, at); H.wf(B, s, [[u - 0.05, y], [u + 0.05, y], [u + 0.05, y + hh - w * 0.5], [u - 0.05, y + hh - w * 0.5]], 0.12, st, at); H.ka(B, s, u, y - 0.35, w + 0.6, 0.18, 0, 0.18, st, at); };
    const pf = (H, s, u, y, w, d, at) => { B.mt(MT.STONE); H.ka(B, s, u, -2, w, y * 0.55 + 2, 0, d, t, at); H.ka(B, s, u, y * 0.55, w, y * 0.45, 0, d * 0.6, t, at); B.mt(MT.PLAIN); for (const [yy, a, b] of [[y * 0.55, d * 0.6, d + 0.1], [y, 0, d * 0.6 + 0.1]]) H.fl(B, [H.p(s, u - w / 2 - 0.06, yy, b, at), H.p(s, u + w / 2 + 0.06, yy, b, at), H.p(s, u + w / 2 + 0.06, yy + 0.7, a, at), H.p(s, u - w / 2 - 0.06, yy + 0.7, a, at)], st); };
    for (const s of [0, 1]) { for (let i = 0; i < 6; i++) gf(n, s, -10.2 + i * 4.08, 3, 1.35, 5.6); for (let i = 0; i <= 6; i++) pf(n, s, clamp(-12.24 + i * 4.08, -12, 12), 8.6, 0.85, 1.3); n.ka(B, s, 0, 1.0, 25, 0.2, 0, 0.12, st); }
    // Chor in fünf Seiten
    { const P = [[-11.4, -5.2], [-14.6, -5.2], [-17.6, -2.2], [-17.6, 2.2], [-14.6, 5.2], [-11.4, 5.2]]; beMauer(h, P, -3, 10, t, MT.STONE, false); const aus = P.map(([x, z]) => [-12.6 + (x + 12.6) * 1.08, z * 1.08]); beMantel(h, aus, 9.9, P.map(() => [-12.6, 0]), 16.6, MT.DACH, false); for (let i = 1; i < 4; i++) { const w = beWand(h, P[i], P[i + 1], 10); gf(w, 0, 0, 3.2, 1.2, 5.4); } }
    // Schauseite: Eckpfeiler, Fenster, Gesims, Turm
    for (const q of [-1, 1]) { pf(n, 2, q * 6.85, 11.2, 1.1, 1.0); gf(n, 2, q * 4.35, 7.4, 1.15, 3.6); }
    const T = h.teil(13.1, 0, 5, 5, 27, 27); mhWand(T); T.tief = 3; T.wand([[99, t, MT.STONE]]); for (const s of [0, 1, 2, 3]) { for (const y of [12.4, 19.2, 26.6]) T.ka(B, s, 0, y, 5.3, 0.28, 0, 0.18, st); for (const u of [-0.85, 0.85]) { B.mt(MT.PLAIN); T.wf(B, s, spitz(u, 19.9, 1.25, 4), 0.05, st); T.wf(B, s, spitz(u, 20.1, 0.85, 3.6), 0.08, 0x33302d); } beEck(T, s, 0, 26.6, st, { h: 0.7 });
      T.wf(B, s, Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * 0.95, 25.35 + Math.sin(i * Math.PI / 8) * 0.95]), 0.09, 0x2d2a2a); T.wf(B, s, Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * 0.72, 25.35 + Math.sin(i * Math.PI / 8) * 0.72]), 0.11, 0xb4552f); T.ba(s, [0, 25.35], [0.4, 25.7], 0.09, 0xe9c65a, 0.14); T.ba(s, [0, 25.35], [-0.1, 25.95], 0.07, 0xe9c65a, 0.14); }
    gf(T, 2, 0, 13.2, 1.2, 4.2); { const p = T.w3(0, 0, 0); fhHelm(B, [[3.3, 0], [2.35, 1.5], [1.5, 4.6], [0.75, 8], [0.12, 11]], 8, p[0], 26.8, p[2], ku); for (const a of [-1, 1]) for (const b of [-1, 1]) { B.cone(0.62, 2.6, 6, p[0] + a * 2.1, 26.9, p[2] + b * 2.1, ku); B.sphere(0.13, p[0] + a * 2.1, 29.6, p[2] + b * 2.1, FH.gold); } B.sphere(0.3, p[0], 38, p[2], FH.gold); B.tube([[p[0], 38, p[2]], [p[0], 40.4, p[2]]], 0.06, 0x4a443a, 4); B.box(0.08, 0.08, 1.1, p[0], 39.6, p[2], 0x4a443a); }
    // zwei Vorhallen mit Spitzbogen und Kupferdach
    for (const z of [-3.5, 3.5]) { const v = h.teil(15.6 + 0.9, z, 3.4, 4.7, 4.1, 7.2); v.rc = gr; v.wand([[99, t, MT.STONE]]); v.dach(MT.DACH, { o: 0.25, g: 0.3, br: gr, ein: -1, rinne: 1 }); B.mt(MT.PLAIN); v.wf(B, 2, spitz(0, 0.1, 3.3, 4.7), 0.05, st); v.wf(B, 2, spitz(0, 0.1, 2.8, 4.35), 0.08, 0x9a8f86); v.wf(B, 2, spitz(0, 0.1, 2.5, 3.7), 0.1, 0xe6dfd8); v.to(2, 0.35, 1.25, 2.5, 0x7a4526, { k: 0x8fa3a0, t: 1, at: v.x + 0.05 }); for (const u of [-2.2, 2.2]) pf(v, 2, u, 3.6, 0.55, 0.6); }
    h.bx(0.4, 0.25, 11, 18.7, 0, 0, st); return h.fertig();
  },
};

const MUEHLHEIM_FERN = {
  hotel_m: { rc: 0xc8b4b0, L: 15, T: 11.8, cx: 6.1, e: 8.9, f: 13.6, w: 0xe4cdc6, walm: 1, d: MT.ROOF_R, q: [[1.35, 4.9, 5.4, 3.4, 8.9, 12.9, 1], [10.85, 4.9, 5.4, 3.4, 8.9, 12.9, 1], [-7.5, 1.1, 12.2, 8.8, 7.4, 10.7, 0]] },
  stetten_m: { rc: 0x776a62, d: MT.DACH, L: 28, T: 14.6, cx: -0.5, e: 10, f: 18.5, w: 0xd2c19a, m: MT.STONE, t: [13.1, 0, 5, -2, 27, 38, 0xd2c19a, 0x55666c] },
  rathaus_m: { w: MH.weiss, m: MT.FACH, s: 3.4, k: 0x5b2a24, d: MT.ROOF_G, t: [-9.2, 0, 1.6, 12, 16, 19.2, 0x9c4038, FH.kupfer] }, tor_m: { w: 0xdfa58c, s: 6.6, k: MH.stein, km: MT.STONE, walm: 1 },
  alttor_m: { L: 9.2, T: 10.2, cz: -5.2, w: MH.weiss, q: [[-3.6, 5.05, 10.9, 6, 7.6, 12.9, 1], [3, 6.4, 7.2, 8.2, 4.8, 9.6, 0]] }, berg14_m: { w: 0xe4e1d8 }, haupt3_m: { rc: 0xc4cccc, w: MH.weiss, d: MT.ROOF_R },
  vorderes_m: { T: 16.8, cz: 1.8, w: 0xf3dd92, walm: 1 }, schloss2_m: { rc: 0xadc4f3, w: 0xf2efe8, d: MT.ROOF_R }, remise_m: { w: 0xf4f2ed },
  hinteres_m: { L: 29, T: 13.4, cx: -2.7, cz: -4.9, w: 0xf6f5f1, walm: 1, qw: [-10.9, 1.25, 12.6, 25.6], tt: [[14.6, -11.6], [14.5, 2.3]] },
  magdalena_m: { rc: 0xb0c8ee, L: 33.6, T: 17, cx: -1.6, cz: -1.1, e: 8.3, f: 19.4, w: 0xf1e4ae, d: MT.ROOF_R, t: [8.75, 6.3, 6.6, -9, 25.5, 30.5, 0xf3f2ee, 0x8a5a48] },
  sebastian_m: { rc: 0xb8d8dc, w: 0xf5f4f0, t: [-5.5, 0, 1.5, 7, 11.5, 14.6, 0x8a4434, 0x2e2f31] }, gallus_m: { rc: 0xb8d8dc, T: 7.3, cz: 1.85, w: 0xf0e7cc, d: MT.ROOF_R, t: [-8.9, 1.85, 1.8, 8, 12.9, 15.6, 0x4f4c48, 0x3c5a55] }, velts_m: { rc: 0xadc4f3, w: 0xf3efe4, d: MT.ROOF_R }, mesner_m: { w: 0xf4f2ec, d: MT.ROOF_R },
  haupt31_m: { w: MH.weiss, m: MT.FACH, s: 3.25, k: 0xe9dcb4 }, haupt29_m: { w: 0xc98a2c }, haupt27_m: { w: 0xf6f4f0, q: [[-1.65, 5.2, 6, 6.1, 9, 12.6, 1]] }, haupt19_m: { rc: 0xb8d8dc, w: 0xf0eada, m: MT.FACH, s: 3.9, k: 0xcfc4ae, d: MT.ROOF_R }, haupt17_m: { w: 0xf0d8c8, m: MT.FACH, s: 3.7, k: 0xd3c6ab },
  haupt14_m: { w: 0xb9b385 }, haupt18_m: { rc: 0xb8d8dc, w: MH.weiss, m: MT.FACH, s: 3.5, k: 0xf3f1ea, d: MT.ROOF_R }, hirsch_m: { T: 14.4, cz: -2.1, w: 0xe9d9b8, d: MT.ROOF_R }, vogt_m: { w: 0xf1ede2, m: MT.FACH, s: 2.7, k: 0xd9d3c4, km: MT.STONE, d: MT.ROOF_R },
  haupt39_m: { w: 0xf0ece0, m: MT.FACH, s: 3.1, k: 0xbdb6a6 }, haupt41_m: { w: 0xf1e8e2 }, haupt37_m: { rc: 0xadc4f3, w: MH.weiss, m: MT.FACH, s: 2.9, k: 0xe9e2d0 }, kirch7_m: { T: 9.4, cz: -0.3, e: 10.6, f: 12.9, w: 0xf4f2ee }, kurze8_m: { cz: -1.1, w: 0xb4b2ae }, schloss8_m: { w: 0xf6f5f2 },
  bahnhof_m: { w: 0xe6e8dc, m: MT.SCHINDEL, s: 4.3, k: 0xb08a4a, km: MT.STONE, d: MT.ROOF_G, q: [[0, 3.25, 4.2, 7.9, 10.4, 13.6, 1]] },
  halden1_m: { w: MH.weiss, m: MT.FACH, s: 2.5, k: 0xf1ece0 }, halden3_m: { w: 0xf5f3ee }, halden5_m: { w: 0xf6f4ef }, halden7_m: { w: 0xf0ebdc, d: MT.ROOF_R },
  bronnen_m: { T: 11, w: 0xf0dfbc, walm: 1 }, bronnenhaus_m: { rc: 0xadc4f3, w: 0xf2f0ea }, bronnenkap_m: { w: 0xf1efec, walm: 1 },
};

// alle Häuser nach Fotos (scene.js, model-check): Modell und Fernmodell je Name
