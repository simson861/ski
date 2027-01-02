'use strict';
// Verkehr beim Fahren (seit 3.40.0): Solange man in einem Fahrzeug oder zu Fuß unterwegs ist (Fahrt), fahren auf den Straßen ringsum Autos und
// Linienbusse, und in den Orten gehen Leute auf den Gehwegen. Nur Bild: Die Simulation weiß nichts davon, nichts wird gespeichert. Modelle:
// makeAuto (autos.js), makeLinienbus und makeLeute (passanten.js).
//  Netz     Die geglätteten Straßen der Karte (Maps.strNetz), an den Kreuzungen geteilt. Kante = Stück zwischen zwei Knoten, Feldwege gehören nicht dazu.
//  Spur     Je Kante und Richtung die Linie, auf der man rechts fährt: Abstand zur Mitte aus der wirklichen Breite (S3.strTeile), an geparkten
//           Autos ein Stück nach links. Passen zwei Autos nicht aneinander vorbei, ist die Kante eng und gehört immer nur einer Richtung.
//  Weg      Jedes Fahrzeug trägt die nächsten gut 90 m als Punkte mit sich (x, z, Strecke, Höchsttempo aus Kurve und Ort), an Kreuzungen mit einem Bogen
//           verbunden. Vorder- und Hinterachse laufen beide auf dem Weg, daraus folgen Lage und Richtung: So schert das Heck von Bussen richtig ein.
//  Abstand  Die eigene Spur voraus wird gegen alle anderen geprüft (Autos, Busse, Leute, das eigene Fahrzeug); eine Kreuzung gehört immer nur einem.
// Gesetzt und entfernt wird, wo man nicht hinsieht, oder weit weg
const VERKEHR = {
  autos: [13, 7], leute: [26, 12],             // Zahl bei vollem Betrieb: Rechner, Handy
  neu: [70, 340], weg: 470,                    // Autos: Abstand beim Setzen, verschwinden ab (m)
  leuteNeu: [22, 115], leuteWeg: 165,
  sicht: 210,                                  // näher (m) taucht im Blickfeld nichts auf
  nah: [60, 24],                               // feines Modell bis (m): Fahrzeuge, Leute
  an: 2.0, brems: 3.2,                         // m/s²
  tempo: { ort: [8.3, 12.5], land: [12, 21] }, // m/s: kleine Straße, Hauptstraße
  lack: [0xf0f1f2, 0x1b1d21, 0x7d858c, 0xb8bdc2, 0x23406e, 0x9c1f22, 0x3c4a42, 0x5b6b7a, 0xd8d4c8, 0x2e6f8f], bus: [0xc9302a, 0xf0f1f0, 0x2a6ea8, 0xe3b21f],
  jacke: [0x2b3a55, 0x7a2430, 0x3d5a45, 0xc98a2b, 0x4a4d53, 0xd7d2c6, 0x2f7d8c, 0x94502f, 0x6c5b7d, 0xb8433a, 0x1f2226], hose: [0x28344a, 0x23252a, 0x5a5346, 0x3e5068, 0x6f6a5e, 0x30363d], haar: [0x2a1c14, 0x5a3a22, 0x8a5f34, 0xc49a5c, 0x17120f, 0x7a2f1c, 0x9a958c],
};

// Haltung beim Gehen: Lagen der Teile für die Phase ph (ein Doppelschritt = 1) in Personenkoordinaten, wie Lauf.zeichnen.
// M: 13 Matrizen Rumpf, Kopf, Becken, je links und rechts Oberschenkel, Unterschenkel, Schuh, Oberarm, Unterarm
const leutePose = (() => {
  const O = Array.from({ length: 13 }, () => new THREE.Object3D()), S = new THREE.Vector3(), E = new THREE.Vector3();
  return (M, { ph, v, blick = 0, zeit = 0, rede = 0, art = 0, kopf = 1.05 }) => {
    const [A, B, kn] = FZ_BEIN, gang = Math.min(1, v / 0.6), steht = 0.6, weg = leuteSchritt(v, art), hy = A + B + kn - 0.02 - gang * 0.018 + Math.cos(ph * 4 * Math.PI) * 0.016 * gang, schw = Math.sin(ph * 2 * Math.PI + 0.9) * gang, neig = -0.03 + gang * 0.045 + Math.sin(zeit * 1.7) * 0.006;
    O[0].position.set(0, hy + 0.05, 0); O[0].rotation.set(neig, -schw * 0.1, 0, 'YXZ'); O[0].updateMatrix();
    O[1].position.set(0, 0.548, 0.034).applyMatrix4(O[0].matrix); O[1].rotation.set(-neig * 0.6 + rede * Math.sin(zeit * 3.1) * 0.05, blick, 0, 'YXZ'); O[1].scale.setScalar(kopf); O[2].position.set(0, hy, 0); O[2].rotation.set(0, schw * 0.1, 0);
    for (const i of [0, 1]) {
      const q = i ? -1 : 1, p = (ph + (i ? 0.5 : 0)) % 1; let z, y = 0, k;
      if (p < steht) { const t = p / steht; z = (0.5 - t) * weg; k = t < 0.15 ? (0.15 - t) * 1.6 : t > 0.6 ? -(t - 0.6) * 1.3 : 0; y = Math.max(0, -k) * 0.13; } else { const t = (p - steht) / (1 - steht), e = t * t * (3 - 2 * t); z = (e - 0.5) * weg; y = Math.sin(Math.PI * Math.min(1, t * 1.06)) * 0.09 * (1 - 0.35 * t) + (1 - t) * 0.05; k = lerp(-0.52, 0.24, e); }
      if (art === 2) y *= 0.6; z = z * gang + (i ? -0.03 : 0.05) * (1 - gang); y *= gang; k *= gang; let dy = kn + y - hy, dz = z, d = Math.hypot(dy, dz); const mx = (A + B) * 0.995, hx = (art === 2 ? 0.07 : 0.082) * q, sl = art === 2 ? 0.84 : art ? 0.94 : 1; if (d > mx) { dy *= mx / d; dz *= mx / d; d = mx; }
      const th = Math.atan2(dz, -dy) + Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), kz = Math.sin(th) * A, ky = -Math.cos(th) * A, a = O[3 + i], b = O[5 + i], c = O[7 + i];
      a.position.set(hx, hy, 0); a.rotation.set(-th, 0, 0); b.position.set(hx, hy + ky, kz); b.rotation.set(-Math.atan2(dz - kz, -(dy - ky)), 0, 0); c.position.set(hx, hy + dy, dz); c.rotation.set(-k, q * 0.1, 0, 'YXZ'); a.scale.set(q * sl, 1, sl); b.scale.set(q * sl, 1, sl); c.scale.x = q;
      S.set((art ? 0.15 : 0.172) * q, 0.43, 0.026).applyMatrix4(O[0].matrix); const ar = -q * schw, r = rede && i ? 0.5 + 0.5 * Math.sin(zeit * 2.3) : 0; E.set(S.x + q * (0.07 - r * 0.06), S.y - 0.535 + Math.abs(ar) * 0.03 + r * 0.3, S.z + 0.035 + ar * 0.22 + r * 0.24); fzArm(S, E, q, O[9 + i], O[11 + i]); for (const k of [9 + i, 11 + i]) O[k].scale.set(art ? 0.88 : 1, 1, art ? 0.88 : 1); O[11 + i].scale.x *= q;
    }
    for (let i = 0; i < 13; i++) { O[i].updateMatrix(); M[i].copy(O[i].matrix); }
  };
})();
const leuteSchritt = (v, art) => (art === 2 ? Math.min(0.62, 0.36 + v * 0.18) : Math.min(0.96, 0.42 + v * 0.27)); // Weg des Standbeins je Schritt: im Kleid und Mantel kürzer
const LEUTE_TEIL = ['rumpf', 'kopf', 'be', 'os', 'os', 'us', 'us', 'st', 'st', 'oa', 'oa', 'ua', 'ua'];

const Verkehr = {
  an: false, autos: [], leute: [], N: null, G: null, zeit: 0, schein: [],
  laeuft() { return !!CURMAP && Ride.active && !!Ride.r && !!Ride.r.kfz && !!S3.G; },
  ich() { const r = Ride.r; return r.fuss || r; },

  // ---------- Straßennetz ----------
  netz() {
    if (this.G && this.G.M === CURMAP && this.G.season === Game.G.season) return this.G;
    const M = CURMAP, K = Maps.strNetz(M), N = new Map(), R = M.roads.length, kanten = [], knoten = (p) => { const s = K.key(p); let n = N.get(s); if (!n) N.set(s, (n = { x: p[0], z: p[1], E: [], v: null })); return n; };
    for (let nr = 0; nr < R; nr++) {
      const p = K.W[nr].p; let von = knoten(p[0]), k0 = 0;
      for (let k = 1; k < p.length; k++) { if (k < p.length - 1 && !K.V.get(K.key(p[k])).some(([i]) => i !== nr && i < R)) continue; const bis = knoten(p[k]), e = { nr, k0, k1: k, n: [von, bis], a: K.W[nr].a, mx: 0, mz: 0, g: null, auf: [0, 0] }; let l = 0; for (let m = k0; m < k; m++) l += Math.hypot(p[m + 1][0] - p[m][0], p[m + 1][1] - p[m][1]); e.l0 = l; if (l > 1) { kanten.push(e); von.E.push(e); bis.E.push(e); } von = bis; k0 = k; }
    }
    // Häuser je 100 m: Wo viele stehen, gilt Ortstempo, und dort gehen Leute
    const n = Math.ceil(M.world / 100), H = new Uint8Array(n * n); for (const b of M.buildings) { const i = Math.floor(b[0] / 100), j = Math.floor(b[1] / 100); if (i >= 0 && j >= 0 && i < n && j < n && H[j * n + i] < 250) H[j * n + i]++; }
    const park = new Map(), st = (x, z) => { const k = Math.floor(z / 16) * 4096 + Math.floor(x / 16); (park.get(k) || park.set(k, []).get(k)).push([x, z]); };
    if (M.gruen) { const hier = gartenAutos(); for (const A of [M.gruen.autos, hier]) for (const a of A) if (A === hier || !gartenHier(a[0], a[1])) for (const q of [-1.3, 0, 1.3]) st(a[0] + Math.cos(a[2]) * q, a[1] + Math.sin(a[2]) * q); }
    for (const p of Fahrt.plaetze(Game.G)) { const q = Fahrt.ort(p), F = FAHR[Fahrt.kfz(p, Game.G)]; for (const l of [F.lang[1], 0, F.lang[0]]) st(q.x + Math.cos(q.h) * l, q.z + Math.sin(q.h) * l); } // abgestellte Quads, Skidoos und Pistenraupen
    // Mitte der Kanten für die Suche ringsum
    for (const e of kanten) { const p = K.W[e.nr].p, q = p[(e.k0 + e.k1) >> 1]; e.mx = q[0]; e.mz = q[1]; }
    const halt = (M.id === 'donautal' || M.id === 'fridingen') && typeof KLEIN !== 'undefined' ? (KLEIN.bus || []).map((h) => (M.id === 'fridingen' ? friUm(h) : h)) : [];
    return (this.G = { M, season: Game.G.season, K, kanten, N, H, n, park, halt, mitte: new Map() });
  },
  dicht(x, z) { const { H, n } = this.G, i = Math.floor(x / 100 - 0.5), j = Math.floor(z / 100 - 0.5); let s = 0; for (let b = j; b < j + 2; b++) for (let a = i; a < i + 2; a++) if (a >= 0 && b >= 0 && a < n && b < n) s += H[b * n + a]; return s >= 5; },
  boden(x, z) { return CURMAP.boden ? Maps.bodenAt(CURMAP, x, z) : 0; },
  // Mittellinie einer ganzen Straße [x, z, halbe Breite, Strecke], in den Orten auf die Mitte des Asphalts gerückt
  mitte(nr) {
    const G = this.G; let C = G.mitte.get(nr); if (C) return C; const M = CURMAP, hw = M.roads[nr].w / 2, q = G.K.W[nr].q; C = [];
    if (M.boden && S3.strNetz) { S3.strNetz(); const R = S3.strN[nr], T = S3.strTeile(R, nr); for (const t of T) C.push([t[0], t[1], t[5], 0]); if (T.length) { const t = T[T.length - 1]; C.push([t[0] + t[8] * t[3], t[1] + t[9] * t[3], t[5], 0]); } }
    if (C.length < 2) C = q.map((p) => [p[0], p[1], hw, 0]); for (let i = 1; i < C.length; i++) C[i][3] = C[i - 1][3] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]); G.mitte.set(nr, C); return C;
  },
  // Kante ausrechnen (erst wenn sie gebraucht wird): Punkte alle gut 3 m mit Breite, Ortslage und Höhe der Decke
  kante(e) {
    if (e.P) return e; const C = this.mitte(e.nr), p = this.G.K.W[e.nr].p, L = C[C.length - 1][3], lage = (q) => { let b = 0, bd = 1e9; for (let i = 0; i < C.length - 1; i++) { const [d, t] = distSeg(q[0], q[1], C[i][0], C[i][1], C[i + 1][0], C[i + 1][1]); if (d < bd) { bd = d; b = lerp(C[i][3], C[i + 1][3], t); } } return b; };
    const s0 = e.k0 === 0 ? 0 : lage(p[e.k0]), s1 = Math.max(s0 + 0.5, e.k1 === p.length - 1 ? L : lage(p[e.k1])), n = Math.max(1, Math.round((s1 - s0) / 3.2)); e.P = []; let i = 0;
    for (let k = 0; k <= n; k++) { const s = lerp(s0, s1, k / n); while (i < C.length - 2 && C[i + 1][3] < s) i++; const a = C[i], b = C[i + 1], t = clamp((s - a[3]) / (b[3] - a[3] || 1), 0, 1); e.P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); }
    e.len = s1 - s0; const m = e.P[n >> 1]; e.ort = this.dicht(m[0], m[1]); e.hw = m[2]; e.T = e.P.map((_, k) => { const a = e.P[Math.max(0, k - 1)], b = e.P[Math.min(n, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    e.spur = [null, null]; e.geh = [null, null]; return e;
  },
  // Abstand der Spur von der Mitte nach rechts
  rechts(hw) { return hw < 2 ? Math.max(0, hw - 1.25) : hw < 2.9 ? hw * 0.5 : Math.min(1.95, hw - 1.4); },
  spur(e, dir) {
    this.kante(e); if (e.spur[dir]) return e.spur[dir]; const n = e.P.length, w = dir ? -1 : 1, park = this.G.park, O = new Array(n); let eng = 0;
    for (let k = 0; k < n; k++) {
      const [x, z, hw] = e.P[k], [tx, tz] = e.T[k], rx = -tz * w, rz = tx * w, o0 = this.rechts(hw); let nah = null; const i = Math.floor(x / 16), j = Math.floor(z / 16);
      for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const L = park.get(b * 4096 + a); if (L) for (const q of L) if (Math.abs(q[0] - x) < 6 && Math.abs(q[1] - z) < 6) (nah || (nah = [])).push(q); }
      let o = o0; if (nah) { let best = -1; for (let s = 0; s <= o0 + hw - 1; s += 0.2) { const px = x + rx * (o0 - s), pz = z + rz * (o0 - s); let d = 9; for (const q of nah) d = Math.min(d, Math.hypot(px - q[0], pz - q[1])); if (d > best + 0.01) { best = d; o = o0 - s; } if (d > 2.05) break; } }
      O[k] = o; if (o < 1.02) eng++;
    }
    const mi = (f) => O.map((_, k) => { let r = f === 0 ? 9 : 0, c = 0; for (let m = Math.max(0, k - 2); m <= Math.min(n - 1, k + 2); m++) { if (f === 0) r = Math.min(r, O[m]); else r += O[m]; c++; } return f === 0 ? r : r / c; }); // erst weit genug, dann weich
    for (const f of [0, 1]) { const Q = mi(f); for (let k = 0; k < n; k++) O[k] = Q[k]; }
    const S = e.P.map(([x, z], k) => { const [tx, tz] = e.T[k], o = O[k] * w; return [x - tz * o, z + tx * o, this.boden(x, z) ? 0.02 : 0.13]; }); if (dir) S.reverse(); S.eng = eng > 0; if (S.eng) e.eng = true; return (e.spur[dir] = S);
  },
  // Gehlinie: auf dem Gehweg, wo es einen gibt, sonst am Fahrbahnrand. In der Richtung A → B rechts (seite 0) oder links (1) der Straße
  gehweg(e, seite) {
    this.kante(e); if (e.geh[seite]) return e.geh[seite]; const w = seite ? -1 : 1, n = e.P.length, O = new Array(n), park = (x, z) => { const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) for (const q of this.G.park.get(b * 4096 + a) || []) if (Math.hypot(q[0] - x, q[1] - z) < 1.3) return true; return false; };
    for (let k = 0; k < n; k++) {
      const [x, z, hw] = e.P[k], [tx, tz] = e.T[k], B = (o) => this.boden(x - tz * o * w, z + tx * o * w); let o = null;
      if (CURMAP.boden) { let a = null; for (let q = hw - 0.3; q < hw + 3; q += 0.25) { if (B(q) === 3) { if (a === null) a = q; } else if (a !== null) { o = a + Math.min(1, (q - a) / 2); break; } } if (o === null && a !== null) o = a + 1; }
      if (o === null) o = hw - 0.35; while (o > 0.6 && park(x - tz * o * w, z + tx * o * w)) o -= 0.3; O[k] = o;
    }
    for (const r of [1, 1]) { const Q = O.map((_, k) => (O[Math.max(0, k - r)] + O[k] + O[Math.min(n - 1, k + r)]) / 3); for (let k = 0; k < n; k++) O[k] = Q[k]; }
    return (e.geh[seite] = e.P.map(([x, z], k) => { const [tx, tz] = e.T[k], o = O[k] * w; return [x - tz * o, z + tx * o, this.boden(x - tz * o, z + tx * o) ? 0.03 : 0.1, o]; }));
  },

  // ---------- Weg eines Fahrzeugs oder einer Person ----------
  neuerWeg() { return { x: [], z: [], h: [], s: [], v: [], i: 0 }; },
  punktAn(W, x, z, h, v) { const n = W.x.length, d = n ? Math.hypot(x - W.x[n - 1], z - W.z[n - 1]) : 0; if (n && d < 0.15) return; W.x.push(x); W.z.push(z); W.h.push(h); W.s.push(n ? W.s[n - 1] + d : 0); W.v.push(v); },
  // Stelle bei Strecke s: [x, z, Höhe der Decke]
  bei(W, s, aus) { const S = W.s, n = S.length; let i = W.i; if (S[i] > s) i = 0; while (i < n - 2 && S[i + 1] < s) i++; const t = (s - S[i]) / (S[i + 1] - S[i] || 1); aus[0] = W.x[i] + (W.x[i + 1] - W.x[i]) * t; aus[1] = W.z[i] + (W.z[i + 1] - W.z[i]) * t; aus[2] = W.h[i]; aus[3] = i; return aus; },
  kuerzen(W, s) { let k = 0; while (k < W.s.length - 3 && W.s[k + 1] < s) k++; if (k > 24) { for (const f of ['x', 'z', 'h', 's', 'v']) W[f].splice(0, k); W.i = 0; } },
  // Spurlinie L anhängen, von der letzten Stelle mit einem Bogen hinüber (schnitt: so viel vom Anfang der neuen und Ende der alten bleibt weg)
  anhaengen(W, L, v, bogenV, weit = 0) {
    const n = W.x.length; if (n > 1) {
      const ax = W.x[n - 1], az = W.z[n - 1], l0 = Math.hypot(ax - W.x[n - 2], az - W.z[n - 2]) || 1, ux = (ax - W.x[n - 2]) / l0, uz = (az - W.z[n - 2]) / l0, [bx, bz] = L[0], l1 = Math.hypot(L[1][0] - bx, L[1][1] - bz) || 1, wx = (L[1][0] - bx) / l1, wz = (L[1][1] - bz) / l1, d = Math.hypot(bx - ax, bz - az), c = weit || d * 0.39, m = Math.max(1, Math.ceil((d + weit) / 1.3));
      for (let k = 1; k < m; k++) { const t = k / m, p = 1 - t, a = p * p * p, b = 3 * p * p * t, q = 3 * p * t * t, r = t * t * t; this.punktAn(W, a * ax + b * (ax + ux * c) + q * (bx - wx * c) + r * bx, a * az + b * (az + uz * c) + q * (bz - wz * c) + r * bz, L[0][2], bogenV); }
    }
    for (const p of L) this.punktAn(W, p[0], p[1], p[2], v);
    for (let k = Math.max(1, n - 3); k < W.x.length - 1; k++) { const a = Math.atan2(W.z[k] - W.z[k - 1], W.x[k] - W.x[k - 1]), b = Math.atan2(W.z[k + 1] - W.z[k], W.x[k + 1] - W.x[k]); let f = b - a; f = Math.abs(Math.atan2(Math.sin(f), Math.cos(f))); const kr = f / ((W.s[k + 1] - W.s[k - 1]) / 2); if (kr > 0.004) W.v[k] = Math.min(W.v[k], Math.max(2.4, Math.sqrt(2.1 / kr))); }
  },
  // Enden einer Linie kürzen: a am Anfang, b am Ende (m)
  stutzen(L, a, b) {
    const Q = L.slice(), ab = (q, d) => { while (q.length > 2 && d > 0) { const l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (l > d + 0.2) { const t = d / l; q[0] = [lerp(q[0][0], q[1][0], t), lerp(q[0][1], q[1][1], t), q[0][2]]; return; } q.shift(); d -= l; } };
    ab(Q, a); Q.reverse(); ab(Q, b); return Q.reverse();
  },
  platz(k, e) { let r = 0; for (const f of k.E) if (f !== e) r = Math.max(r, f.hw || CURMAP.roads[f.nr].w / 2); return k.E.length > 2 ? r + 2.6 : 1.2; }, // so weit reicht eine Kreuzung in die Kante e hinein
  winkel(e, de, f, df) { const p = e.P || this.kante(e).P, q = f.P || this.kante(f).P, a = de ? [p[0], p[Math.min(2, p.length - 1)]] : [p[p.length - 1], p[Math.max(0, p.length - 3)]], b = df ? [q[q.length - 1], q[Math.max(0, q.length - 3)]] : [q[0], q[Math.min(2, q.length - 1)]], x = Math.atan2(a[0][1] - a[1][1], a[0][0] - a[1][0]), y = Math.atan2(b[1][1] - b[0][1], b[1][0] - b[0][0]); return Math.abs(Math.atan2(Math.sin(y - x), Math.cos(y - x))); },
  // nächste Kante am Knoten k: [Kante, Richtung] oder null (Sackgasse)
  weiter(a, k) {
    let sum = 0; const C = [], N = []; for (const f of k.E) { if (f === a.e) continue; const df = f.n[0] === k ? 0 : 1, w = this.winkel(a.e, a.dir, f, df); if (w > 2.2) continue; this.spur(f, df); const ende = f.n[1 - df].E.length < 2; if (a.bus && (f.hw < 2.4 || f.eng || ende)) { if (!ende && f.hw > 1.9) N.push([f, df, f.hw - f.len * 0.002]); continue; } let g = (1 + f.a * f.a) * (1.15 - w / 2.2) * (ende ? 0.04 : 1) * (f.a < a.e.a ? 0.35 : 1); if (a.bus) g *= f.a > 1 ? 3 : 0.3; if (a.plan && a.plan.has(f)) g *= 40; C.push([f, df, g]); sum += g; }
    if (!C.length && N.length) return N.sort((p, q) => q[2] - p[2])[0]; // Bus: notfalls die breiteste enge Straße
    let r = Math.random() * sum; for (const c of C) if ((r -= c[2]) <= 0) return c; return C[C.length - 1] || null;
  },
  tempo(e, a) { const T = VERKEHR.tempo[e.ort ? 'ort' : 'land']; return T[e.a > 1 ? 1 : 0] * (e.eng ? 0.75 : 1) * (a.bus ? 0.86 : a.eile); },
  verlaengern(a) {
    const W = a.W; for (let n = 0; n < 12 && !a.ende && W.s[W.s.length - 1] < a.s + 95; n++) {
      const k = a.e.n[1 - a.dir], f = this.weiter(a, k) || (a.bus || a.e.len < 15 ? null : [a.e, 1 - a.dir]); if (!f) { a.ende = true; return; } const um = f[0] === a.e; /* Sackgasse: wenden */ const [e, dir] = f, l = e.len * 0.42, s0 = W.s[W.s.length - 1]; this.spur(e, 1 - dir); // erst dann steht fest, ob sie eng ist
      const L = this.stutzen(this.spur(e, dir), Math.min(l, this.platz(k, e)), Math.min(l, this.platz(e.n[1 - dir], e))); this.anhaengen(W, L, this.tempo(e, a), um ? 2.6 : Math.min(this.tempo(e, a), this.tempo(a.e, a)), um ? 7 : 0);
      if (k.E.length > 2) a.K.push({ k, von: a.e, s0, s1: this.bisNach(W, s0, L[0]) }); a.T.push({ e, dir, s0 }); this.halte(a, L, s0); a.e = e; a.dir = dir;
    }
  },
  bisNach(W, s0, p) { for (let i = W.s.length - 1; i > 0; i--) if (Math.abs(W.x[i] - p[0]) < 0.2 && Math.abs(W.z[i] - p[1]) < 0.2) return W.s[i] - s0; return 8; },
  // Haltestellen rechts der Spur: dort hält der Bus
  halte(a, L, s0) { if (!a.bus) return; const W = a.W; for (const h of this.G.halt) { let b = null, bd = 7.5; for (let i = 1; i < W.x.length; i++) { if (W.s[i] < s0) continue; const dx = h[0] - W.x[i], dz = h[1] - W.z[i], d = Math.hypot(dx, dz), tx = W.x[i] - W.x[i - 1], tz = W.z[i] - W.z[i - 1]; if (d < bd && -dx * tz + dz * tx > 0) { bd = d; b = W.s[i]; } } if (b !== null && !a.H.some((q) => Math.abs(q - b) < 30)) a.H.push(b + 2); } },

  // ---------- Setzen und Entfernen ----------
  sieht(x, z) { const c = S3.camera, e = c.matrixWorld.elements, dx = x - c.position.x, dz = z - c.position.z, d = Math.hypot(dx, dz) || 1, l = Math.hypot(e[8], e[10]) || 1, w = Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect) + 0.12; return (-dx * e[8] - dz * e[10]) / d / l > Math.cos(w); },
  nachbarn(R) { const p = this.ich(), L = []; for (const e of this.netz().kanten) { const r = R + e.l0 / 2; if (Math.abs(e.mx - p.x) < r && Math.abs(e.mz - p.z) < r) L.push(e); } return L; },
  waehlen(L, g) { let s = 0; for (const e of L) s += g(e); let r = Math.random() * s; for (const e of L) if ((r -= g(e)) <= 0) return e; return null; },
  // Straße, auf der man wohl weiterfährt: [Kante, Richtung, Strecke bis dorthin], geradeaus und lieber auf der größeren
  voraus() {
    const p = this.ich(), L = []; let b = null, bd = 14; for (const e of this.eNah) { if (Math.abs(e.mx - p.x) > e.l0 / 2 + 20 || Math.abs(e.mz - p.z) > e.l0 / 2 + 20) continue; this.kante(e); e.P.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = [e, k]; } }); } if (!b) return L;
    let [e, k] = b, dir = e.T[k][0] * Math.cos(p.h) + e.T[k][1] * Math.sin(p.h) >= 0 ? 0 : 1, s = -e.len * (dir ? 1 - k / (e.P.length - 1) : k / (e.P.length - 1));
    for (let n = 0; n < 40 && s < VERKEHR.neu[1]; n++) { L.push([e, dir, s]); s += e.len; const q = e.n[1 - dir]; let f = null, fw = 2; for (const g of q.E) { if (g === e || L.some((t) => t[0] === g)) continue; const w = this.winkel(e, dir, g, g.n[0] === q ? 0 : 1) - g.a * 0.3; if (w < fw) { fw = w; f = g; } } if (!f) break; dir = f.n[0] === q ? 0 : 1; e = f; }
    return L;
  },
  // Gegenverkehr: ein Fahrzeug auf der Straße voraus, das auf einen zukommt
  setzeEntgegen(bus) { const L = (this.vor || []).filter(([e, , s]) => s + e.len > 110 && e.len > 12 && (!bus || e.a > 1 || e.P[0][2] > 2.7)); if (!L.length) return false; const t = L[Math.floor(Math.random() * L.length)]; return this.setzeAuto(bus, { e: t[0], dir: 1 - t[1], plan: new Set(this.vor.map((q) => q[0])) }); },
  setzeAuto(bus, ent) {
    const p = this.ich(), e = ent ? ent.e : this.waehlen(this.eNah, (q) => q.l0 * (bus && q.a < 2 ? 0 : 0.4 + q.a * q.a) * (q.l0 < 25 ? 0 : 1)); if (!e) return false; this.kante(e); const i = 2 + Math.floor(Math.random() * (e.P.length - 4)), q = e.P[i]; if (!q || e.P.length < 7) return false;
    const dx = p.x - q[0], dz = p.z - q[1], d = Math.hypot(dx, dz), [a0, b0] = VERKEHR.neu; if (d < a0 || d > b0 || (d < (ent ? 165 : VERKEHR.sicht) && this.sieht(q[0], q[1]))) return false;
    let dir = Math.random() < 0.5 ? 0 : 1; if ((e.T[i][0] * dx + e.T[i][1] * dz) * (dir ? -1 : 1) < 0 && Math.random() < 0.6) dir = 1 - dir; if (ent) dir = ent.dir; // lieber auf einen zu
    const S = this.spur(e, dir); if (e.eng && (bus || e.auf[1 - dir] > 0)) return false; if (bus && e.hw < 2.4) return false; for (const o of this.autos) if (Math.hypot(o.x - q[0], o.z - q[1]) < 28) return false;
    const art = bus ? 'bus' : AUTO_ARTEN[Math.floor(hash01(this.nr = (this.nr || 0) + 1, 7, 31) * 4)], A = bus ? BUS : AUTO_TYP[art], a = { art, bus, A, e, dir, W: this.neuerWeg(), K: [], T: [], H: [], s: 0, u: 0, eile: 0.88 + Math.random() * 0.24, col: pick(bus ? VERKEHR.bus : VERKEHR.lack), box: art === 'kombi' && Game.G.season === 'winter' && Math.random() < 0.5, kz: Math.floor(Math.random() * 64), plan: ent ? ent.plan : null, quer: 0, qz: 0, steht: 0, warte: 0, rad: 0, x: q[0], z: q[1], y: 0, h: 0, nick: 0, roll: 0, licht: null };
    const L = this.stutzen(S, 0, Math.min(e.len * 0.42, this.platz(e.n[1 - dir], e))), k = clamp(dir ? e.P.length - 1 - i : i, 0, L.length - 3); this.anhaengen(a.W, L, this.tempo(e, a), 9); a.T.push({ e, dir, s0: -1 }); a.s = Math.min(Math.max(a.W.s[Math.min(k, a.W.s.length - 1)], A.ax[1] - A.ax[0] + 0.5), a.W.s[a.W.s.length - 1] - 1); this.halte(a, L, 0); this.verlaengern(a); if (a.W.s[a.W.s.length - 1] < a.s + 12) return false; a.u = this.tempo(e, a) * 0.8; this.lage(a); if (this.hart(a)) return false; this.zaehlen(a, 1); this.autos.push(a); return true;
  },
  hart(a) { return this.abstand(a, 3, 0) < 3; },
  zaehlen(a, n) { for (const t of a.T) if (!t.da !== !(n > 0) || n < 0 && t.da) { if (n > 0 && (t.s0 > a.s + 1 || t.da)) continue; t.e.auf[t.dir] += n; t.da = n > 0; } },
  entfernen(a) { for (const t of a.T) if (t.da) { t.e.auf[t.dir]--; t.da = false; } for (const q of a.K) if (q.k.v === a) q.k.v = null; if (a.licht) { for (const p of a.licht) p.life = 0; a.licht = null; } a.dead = true; a.wx = undefined; },

  // ---------- Fahren ----------
  // Kreise, die alles Bewegte ringsum darstellen: [x, z, Halbmesser, Besitzer, Tempo in x, in z]
  kreise() {
    const K = (this.Kr = this.Kr || []); K.length = 0; const r = Ride.r, da = (x, z, c, n, von, bis, R, o, u) => { const m = Math.max(1, Math.round((bis - von) / (R * 1.5))); for (let i = 0; i <= m; i++) { const l = lerp(von + R * 0.8, bis - R * 0.8, i / m); K.push([x + c * l, z + n * l, R, o, c * u, n * u]); } };
    for (const a of this.autos) da(a.x, a.z, Math.cos(a.h), Math.sin(a.h), a.A.x[0], a.A.x[1], a.A.W, a, a.u);
    const F = FAHR[r.kfz]; da(r.x, r.z, Math.cos(r.h), Math.sin(r.h), F.lang[1] - 0.2, F.lang[0] + 0.2, F.breit, r, r.fuss ? 0 : r.u); if (r.fuss) K.push([r.fuss.x, r.fuss.z, 0.55, r, 0, 0]);
    for (const p of Fahrt.plaetze(Game.G)) { if (p.key === r.platz) continue; const q = Fahrt.ort(p); if (Math.abs(q.x - r.x) > 400 || Math.abs(q.z - r.z) > 400) continue; const Q = FAHR[Fahrt.kfz(p, Game.G)]; da(q.x, q.z, Math.cos(q.h), Math.sin(q.h), Q.lang[1] - 0.2, Q.lang[0] + 0.2, Q.breit, p, 0); }
    for (const l of this.leute) K.push([l.x, l.z, 0.3, l, 0, 0]); return K;
  },
  // freie Strecke vor dem Bug auf der eigenen Spur, um quer nach rechts versetzt; merkt sich in a.wer, was im Weg ist
  abstand(a, D, quer) {
    const W = a.W, vor = a.A.x[1] - a.A.ax[1], b = a.A.W, N = (this.Kn = this.Kn || []), q = (this.pq = this.pq || [0, 0, 0, 0]); N.length = 0; a.wer = null; for (const k of this.Kr || []) if (k[3] !== a && Math.abs(k[0] - a.x) < D + 9 && Math.abs(k[1] - a.z) < D + 9 && a.geist !== k[3]) N.push(k); if (!N.length) return 99;
    for (let d = 0; d <= D; d += 1.2) { this.bei(W, a.s + vor + d, q); const i = q[3], l = W.s[i + 1] - W.s[i] || 1, x = q[0] - (W.z[i + 1] - W.z[i]) / l * quer, z = q[1] + (W.x[i + 1] - W.x[i]) / l * quer; for (const k of N) { const m = b + k[2] + 0.18; if ((k[0] - x) ** 2 + (k[1] - z) ** 2 < m * m) { a.wer = k[3]; a.werU = Math.max(0, (k[4] * (W.x[i + 1] - W.x[i]) + k[5] * (W.z[i + 1] - W.z[i])) / l); return Math.max(0, d - b * 0.8); } } }
    return 99;
  },
  fahren(a, dt) {
    const W = a.W, B = VERKEHR.brems, vor = a.A.x[1] - a.A.ax[1], sicht = Math.min(60, 9 + a.u * 1.4 + a.u * a.u / (2 * B)), r = Ride.r; this.verlaengern(a); let ziel = 40; const halt = (d, rest = 0) => { ziel = Math.min(ziel, d < 0.4 ? rest : Math.sqrt(rest * rest + 2 * B * 0.8 * d)); };
    // Kurven und Ortstempo voraus
    this.bei(W, a.s, this.pq = this.pq || [0, 0, 0, 0]); W.i = this.pq[3]; for (let i = W.i; i < W.s.length; i++) { const d = W.s[i] - a.s; if (d > sicht) break; ziel = Math.min(ziel, Math.sqrt(W.v[i] ** 2 + 2 * B * 0.7 * Math.max(0, d))); }
    if (a.ende) halt(W.s[W.s.length - 1] - a.s - vor - 1);
    // Bushaltestelle
    for (const h of a.H) if (h > a.s) { halt(h - a.s); if (h - a.s < 0.8 && a.u < 0.5) { a.warte = 7; a.H.splice(a.H.indexOf(h), 1); } break; } if (a.warte > 0) { a.warte -= dt; ziel = 0; }
    // Kreuzung: immer nur ein Fahrzeug (oder mehrere aus derselben Straße); kleinere Straßen lassen die größeren vor
    while (a.K.length && a.s + a.A.x[0] - a.A.ax[1] > a.K[0].s0 + a.K[0].s1 + 1) { if (a.K[0].k.v === a) a.K[0].k.v = null; a.K.shift(); }
    for (const q of a.K) {
      const d = q.s0 - a.s - vor; if (d > sicht) break; if (d < -1.5) continue; const v = q.k.v; let frei = !v || v === a || v.dead || v.K.every((o) => o.k !== q.k) || v.K.find((o) => o.k === q.k).von === q.von;
      if (frei && v !== a) for (const o of this.autos) if (o !== a && o.K[0] && o.K[0].k === q.k && o.K[0].von.a > q.von.a && o.steht < 2) { const e = o.K[0].s0 - o.s; if (e > -6 && e < o.u * 4.2 + 3) { frei = false; break; } }
      const E = []; for (const t of a.T) if (t.s0 >= q.s0 - 0.1) { if (!t.e.eng) break; if (!t.da) E.push(t); } if (frei && E.some((t) => t.e.auf[1 - t.dir] > 0)) frei = false; // enge Straße: erst den Gegenverkehr durchlassen
      if (!frei && a.steht > 11) frei = true; if (!frei) { halt(Math.max(0, d)); break; } if (d < 6 + a.u * a.u / (2 * B) + 2) { q.k.v = a; for (const t of E) { t.e.auf[t.dir]++; t.da = true; } }
    }
    for (const t of a.T) if (!t.da && t.s0 < a.s) { t.e.auf[t.dir]++; t.da = true; } while (a.T.length > 1 && a.T[1].s0 < a.s - 12) { const t = a.T.shift(); if (t.da) t.e.auf[t.dir]--; }
    // was auf der eigenen Spur ist
    let g = this.abstand(a, sicht, a.quer); const wer = a.wer, wu = a.werU; if (g < 99) halt(Math.max(0, g - (a.u < 1 ? 1.6 : 2.2)), wu * 0.95);
    // steht dort länger etwas, das nicht weiterfährt: links vorbei, wenn frei; kommt jemand entgegen: weiter nach rechts
    const fest = wer && (wer === r || !wer.W); if (g < 14 && fest && wu < 0.3 && a.u < 1.5 && !a.qz) { a.steht2 = (a.steht2 || 0) + dt; if (a.steht2 > 2.2 && wer && !this.leute.includes(wer)) { const D = a.steht2 > 14 ? 28 : a.bus ? 62 : 46, h = this.abstand(a, D, -2.7); if (h > D - 2) { a.qz = -2.7; a.vorbei = a.s; } } } else if (!fest) a.steht2 = 0;
    if (a.qz < 0 && a.s > a.vorbei + 4) { if (this.abstand(a, 16, 0) > 15 && !this.neben(a)) { a.qz = 0; a.steht2 = 0; } }
    if (a.geist) a.qz = 0.5; else if (a.qz === 0.5) a.qz = 0; // sich aneinander vorbeidrücken
    const dq = a.qz - a.quer; a.quer += clamp(dq, -Math.min(1.3, 0.25 + a.u * 0.35) * dt, Math.min(1.3, 0.25 + a.u * 0.35) * dt); if (Math.abs(a.quer) > 0.3) ziel = Math.min(ziel, 4.5);
    const u0 = a.u; a.u = ziel > a.u ? Math.min(ziel, a.u + VERKEHR.an * (a.bus ? 0.6 : 1) * clamp(1.3 - a.u / 30, 0.35, 1) * dt) : Math.max(ziel, a.u - (g < 5 || ziel < a.u - 4 ? 8 : B + 0.8) * dt); if (a.u < 0.05 && ziel < 0.05) a.u = 0; a.bremst = a.u < u0 - 0.9 * dt || (a.u < 0.3 && ziel < 0.5);
    a.steht = a.u < 0.25 && a.warte <= 0 ? a.steht + dt : 0; if (a.steht > 14 && wer && wer.W && !wer.dead) a.geist = wer; else if (a.geist && a.steht === 0 && Math.hypot(a.geist.x - a.x, a.geist.z - a.z) > 14) a.geist = null; if (a.steht > 14 && !wer && a.K[0] && a.K[0].k.v !== a) a.K[0].k.v = null;
    if (wer === r && a.steht > 1.6 && (a.hupe || 0) < this.zeit) { a.hupe = this.zeit + 5 + Math.random() * 6; this.hupen(a); }
    a.s += a.u * dt; a.rad += a.u * dt / (a.A.r || 0.32); a.nickZ = ((u0 - a.u) / Math.max(dt, 0.001)) * 0.004; this.kuerzen(W, a.s - 16); this.lage(a, dt);
  },
  neben(a) { const c = Math.cos(a.h), n = Math.sin(a.h); for (const k of this.Kr) if (k[3] !== a) { const dx = k[0] - a.x, dz = k[1] - a.z, l = dx * c + dz * n, q = -dx * n + dz * c; if (Math.abs(l) < a.A.x[1] + 2.5 && q > 0 && q < 4.2) return true; } return false; },
  hoehe(x, z) { return S3.brueckY(x, z) ?? (S3.bankN ? S3.walkH(x, z) : th(Game.G, x, z)); },
  // Lage aus den beiden Achsen; nah auch die Querneigung
  lage(a, dt = 0) {
    const A = a.A, L = A.ax[1] - A.ax[0], f = this.bei(a.W, a.s, this.pf = this.pf || [0, 0, 0, 0]), fx = f[0], fz = f[1], fh = f[2], h = this.bei(a.W, Math.max(a.W.s[0], a.s - L), this.ph = this.ph || [0, 0, 0, 0]); const ri = Math.atan2(fz - h[1], fx - h[0]), c = Math.cos(ri), n = Math.sin(ri), ox = -n * a.quer, oz = c * a.quer, rx = h[0] + ox, rz = h[1] + oz;
    a.x = rx - c * A.ax[0]; a.z = rz - n * A.ax[0]; const yf = this.hoehe(fx + ox, fz + oz) + fh, yh = this.hoehe(rx, rz) + h[2], k = dt ? Math.min(1, dt * 12) : 1, ni = Math.atan2(yf - yh, L), y = lerp(yh, yf, -A.ax[0] / L), p = this.ich(); let ro = 0;
    if (Math.abs(a.x - p.x) < 70 && Math.abs(a.z - p.z) < 70) ro = clamp(Math.atan2(this.hoehe(a.x - n * 0.8, a.z + c * 0.8) - this.hoehe(a.x + n * 0.8, a.z - c * 0.8), 1.6), -0.15, 0.15);
    let dw = ri - a.h; dw = Math.atan2(Math.sin(dw), Math.cos(dw)); a.lenk = dt && a.u > 0.3 ? clamp((a.lenk || 0) + (clamp(Math.atan(dw / dt * L / a.u), -0.6, 0.6) - (a.lenk || 0)) * Math.min(1, dt * 6), -0.6, 0.6) : a.lenk || 0; a.h = ri; a.y = dt ? a.y + (y - a.y) * k : y; a.nick += (ni - (a.nickZ || 0) - a.nick) * k; a.roll += (ro - a.roll) * k; a.wx = a.x; a.wz = a.z; a.wh = ri;
  },

  // ---------- Leute ----------
  setzeLeute() {
    const p = this.ich(), e = this.waehlen(this.eLeute, (q) => q.l0 * (q.a > 1 ? 1.6 : 1)); if (!e) return false; this.kante(e); const i = Math.floor(Math.random() * e.P.length), se = Math.random() < 0.5 ? 0 : 1, L = this.gehweg(e, se), q = L[i], d = Math.hypot(q[0] - p.x, q[1] - p.z), [a, b] = VERKEHR.leuteNeu; if (d < a || d > b || (d < 75 && this.sieht(q[0], q[1]))) return false;
    for (const l of this.leute) if (Math.hypot(l.x - q[0], l.z - q[1]) < 3) return false; const o = this.person(), dir = Math.random() < 0.5 ? 0 : 1; Object.assign(o, { e, dir, se, W: this.neuerWeg(), x: q[0], z: q[1] }); this.gehtAuf(o, L, i); this.leute.push(o);
    // zu zweit, manchmal mit Kind
    if (Math.random() < 0.3 && this.leute.length < this.sollL) { const m = this.person(Math.random() < 0.35), z = o.W; Object.assign(m, { e, dir, se, W: { x: z.x.slice(), z: z.z.slice(), h: z.h.slice(), s: z.s.slice(), v: z.v.slice(), i: 0 }, x: q[0], z: q[1], mit: o, v0: o.v0 }); m.quer = m.q0 = 0.62 * (se === dir ? -1 : 1) * (e.hw > 2.2 ? 1 : 0); if (m.q0) { o.paar = m; this.leute.push(m); } }
    return true;
  },
  person(kind) {
    const w = Game.G.season === 'winter', k = kind ? pick([0, 3, 5]) : Math.floor(Math.random() * 6), frau = k === 2 || k === 3, V = VERKEHR, art = frau ? (Math.random() < 0.4 ? 2 : 1) : 0, j = new THREE.Color(pick(V.jacke)), hose = new THREE.Color(pick(V.hose)), haut = new THREE.Color(LEUTE_HAUT[k]), kleid = art === 2 && !w, kurz = !w && !kleid && Math.random() < 0.35;
    return { art, k, W: null, s: 0, ph: Math.random(), v0: art === 2 ? 1 + Math.random() * 0.15 : kind ? 1.3 : k === 1 ? 1.05 : 1.2 + Math.random() * 0.4, v: 0, gr: kind ? 0.68 + Math.random() * 0.14 : (frau ? 0.95 : 1) * (0.99 + Math.random() * 0.09), br: kind ? 0.95 : 0.95 + Math.random() * 0.14, j, hose: kleid ? haut : hose, us: kleid || kurz ? haut : hose, ua: w ? j : haut, haar: new THREE.Color(k === 1 ? pick([0xb9b4ab, 0x8d8a84, 0xd9d5cc]) : k === 5 ? 0x17120f : pick(V.haar)), pack: !kind && art < 2 && Math.random() < 0.25 ? new THREE.Color(pick(V.jacke)) : null, quer: 0, q0: 0, qz: 0, h: 0, y: 0, blick: 0, pause: 0, zeit: Math.random() * 9, naechst: 15 + Math.random() * 40 };
  },
  gehtAuf(o, L, i) { const Q = o.dir ? L.slice(0, i + 1).reverse() : L.slice(i), W = o.W; if (Q.length < 2) { o.dir = 1 - o.dir; const R = o.dir ? L.slice(0, i + 1).reverse() : L.slice(i); for (const p of R) this.punktAn(W, p[0], p[1], p[2], 2); } else for (const p of Q) this.punktAn(W, p[0], p[1], p[2], 2); const a = Math.atan2(W.z[1] - W.z[0], W.x[1] - W.x[0]); o.h = a; o.y = this.hoehe(o.x, o.z) + (W.h[0] || 0); },
  gehtWeiter(o) { // an der Kreuzung um die Ecke oder geradeaus, am Ende des Orts zurück
    const k = o.e.n[1 - o.dir], C = []; for (const f of k.E) { if (f === o.e) continue; this.kante(f); if (!f.ort) continue; C.push(f); } let e = C.length ? pick(C) : null; if (!e) { const L = this.gehweg(o.e, (o.se = 1 - o.se)); o.dir = 1 - o.dir; this.anhaengen(o.W, this.stutzen(o.dir ? L.slice().reverse() : L, 0.6, 0), 2, 2); return; }
    const dir = e.n[0] === k ? 0 : 1, n = o.W.x.length, px = o.W.x[n - 1], pz = o.W.z[n - 1], A = [0, 1].map((s) => { const L = this.gehweg(e, s), q = dir ? L[L.length - 1] : L[0]; return Math.hypot(q[0] - px, q[1] - pz); }), se = A[0] < A[1] ? 0 : 1, L = this.gehweg(e, se), m = Math.min(e.len * 0.3, this.platz(k, e) - 1.5); this.anhaengen(o.W, this.stutzen(dir ? L.slice().reverse() : L, Math.max(0, m), 0), 2, 2); o.e = e; o.dir = dir; o.se = se;
  },
  gehen(o, dt) {
    const W = o.W, r = Ride.r, p = this.ich(), q = this.pl || (this.pl = [0, 0, 0, 0]); o.zeit += dt; const mit = o.mit && !o.mit.weg ? o.mit : null; if (!mit) { o.mit = null; while (W.s[W.s.length - 1] < o.s + 14) { const n = W.s.length; this.gehtWeiter(o); if (W.s.length === n) break; } }
    // Pause: stehen, zu zweit reden
    if (!mit) { if (o.pause > 0) o.pause -= dt; else if ((o.naechst -= dt) < 0) { o.naechst = 30 + Math.random() * 60; if (!o.e.eng) o.pause = 6 + Math.random() * 14; } }
    const steht = mit ? mit.pause > 0 : o.pause > 0; let ziel = steht ? 0 : mit ? mit.v : o.v0, qz = o.q0;
    // Platz machen: Kommt das eigene Fahrzeug, geht man zur Seite weg; steht es im Weg, geht man außen herum
    const c = Math.cos(o.h), n = Math.sin(o.h); for (const K of this.Kr) { if (K[3] === o || K[3] === mit || o.paar === K[3] || K[3].gr) continue; const dx = K[0] - o.x, dz = K[1] - o.z; if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue; const u = Math.hypot(K[4], K[5]), t = u > 1 ? clamp(-(dx * K[4] + dz * K[5]) / (u * u), 0, 1.6) : 0, ex = dx + K[4] * t, ez = dz + K[5] * t, d = Math.hypot(ex, ez), m = K[2] + 0.75; const vorn = dx * c + dz * n; if (d < m && (u > 1 || vorn > -0.4)) { const s = -ex * n + ez * c; qz = clamp(o.quer - (Math.abs(s) < 0.1 ? (o.se === o.dir ? -1 : 1) : Math.sign(s)) * (m - d + 0.5), -2.2, 2.2); if (u > 1) { o.pause = 0; if (t > 0) ziel = Math.max(ziel, 1.9); } break; } }
    o.v += clamp(ziel - o.v, -3 * dt, 2.4 * dt); o.quer += clamp(qz - o.quer, -2.2 * dt, 2.2 * dt); if (mit) { o.s = Math.max(o.s, mit.s - 0.1); if (mit.W !== W && W.s[W.s.length - 1] < o.s + 10) { const z = mit.W, l = z.s.length, e = W.s[W.s.length - 1]; for (let i = 0; i < l; i++) if (z.s[i] > e + 0.1) { W.x.push(z.x[i]); W.z.push(z.z[i]); W.h.push(z.h[i]); W.s.push(z.s[i]); W.v.push(2); } } }
    o.s += o.v * dt; o.ph = (o.ph + dt * o.v / o.gr * 0.6 / leuteSchritt(o.v / o.gr, o.art)) % 1; this.bei(W, o.s, q); const i = q[3], l = W.s[i + 1] - W.s[i] || 1, tx = (W.x[i + 1] - W.x[i]) / l, tz = (W.z[i + 1] - W.z[i]) / l; W.i = i; o.x = q[0] - tz * o.quer; o.z = q[1] + tx * o.quer; const y = this.hoehe(o.x, o.z) + q[2]; o.y += (y - o.y) * Math.min(1, dt * 10); if (Math.abs(y - o.y) > 1) o.y = y;
    const an = steht && (mit || o.paar) ? Math.atan2((mit || o.paar).z - o.z, (mit || o.paar).x - o.x) : Math.atan2(tz * Math.max(o.v, 0.5) + tx * clamp(qz - o.quer, -1, 1), tx * Math.max(o.v, 0.5) - tz * clamp(qz - o.quer, -1, 1)); let d = an - o.h; d = Math.atan2(Math.sin(d), Math.cos(d)); o.h += d * Math.min(1, dt * 5); o.rede = steht && (mit || o.paar) ? 1 : 0;
    // wer vorbeifährt, wird angesehen
    const dx = p.x - o.x, dz = p.z - o.z, w = Math.hypot(dx, dz); let b = 0; if (w < 14 && w > 0.5) { let f = Math.atan2(dz, dx) - o.h; f = Math.atan2(Math.sin(f), Math.cos(f)); if (Math.abs(f) < 1.9) b = clamp(-f, -1.1, 1.1); } o.blick += (b - o.blick) * Math.min(1, dt * 4); this.kuerzen(W, o.s - 4);
  },

  // ---------- Takt ----------
  // jeder Takt aus S3.updateTraffic; true = der Verkehr der Fahrt läuft, die Urlauberautos der Simulation werden so lange nicht gezeichnet
  tick(dt) {
    Schilder.L.length = 0; if (!this.laeuft()) { if (this.an) this.aus(); return false; } if (!$('#modal').hidden) dt = 0; dt = Math.min(dt, 0.1); this.zeit += dt; const G = Game.G, H = S3.isMobile() ? 1 : 0, Q = S3.quality, wenig = S3.lowMem || Q === 'niedrig' || Q === 'minimal' ? 0.5 : 1;
    if (!this.an) { this.an = true; this.netz(); this.t1 = 0; this.stufe = ''; this.fuellt = 60; } if (!this.N || this.N.root !== S3.root || this.N.winter !== (G.season === 'winter')) this.netze();
    const p = this.ich(); if (this.zeit >= this.t1) { // jede Sekunde: Straßen ringsum, Sollzahlen nach Tageszeit und Länge der Straßen
      this.t1 = this.zeit + 1; this.eNah = this.nachbarn(VERKEHR.neu[1]); this.eLeute = this.nachbarn(90).filter((e) => this.dicht(e.mx, e.mz)); let l = 0; for (const e of this.eNah) l += e.l0 * (e.a > 1 ? 2 : 0.7); let m = 0; for (const e of this.eLeute) m += e.l0; this.vor = this.voraus();
      const t = G.time, tag = smoothstep(330, 480, t) * (1 - 0.72 * smoothstep(1110, 1290, t)), nacht = smoothstep(360, 500, t) * (1 - 0.85 * smoothstep(1080, 1260, t)); this.sollA = Math.round(VERKEHR.autos[H] * wenig * Math.max(0.25, tag) * Math.min(1, l / 2600)); this.sollL = Math.round(VERKEHR.leute[H] * wenig * Math.max(0.08, nacht) * Math.min(1, m / 420) * (G.season === 'winter' ? 0.85 : 1)); this.sollB = this.sollA > 3 ? Math.max(1, Math.round(this.sollA / 7)) : 0;
    }
    // setzen: am Anfang schnell, danach höchstens eins je Bild
    { const c = Math.cos(p.h), n = Math.sin(p.h), E = this.autos.filter((a) => a.plan && (a.x - p.x) * c + (a.z - p.z) * n > 5), B = E.some((a) => a.bus), soll = Math.round(this.sollA * 0.3);
      if (E.length < soll && this.vor.length) { if (this.autos.length >= this.sollA) { const w = this.autos.filter((a) => !E.includes(a) && Math.hypot(a.x - p.x, a.z - p.z) > 110 && !this.sieht(a.x, a.z))[0]; if (w) { this.entfernen(w); this.autos.splice(this.autos.indexOf(w), 1); } } if (this.autos.length < this.sollA + 2) this.setzeEntgegen(!B && this.sollB > 0 && Math.random() < 0.7); } }
    for (let i = 0, v = this.fuellt > 0 ? 3 : 1; i < v; i++) { if (this.autos.length < this.sollA) this.setzeAuto(this.autos.filter((a) => a.bus).length < this.sollB && Math.random() < 0.5); if (this.leute.length < this.sollL) this.setzeLeute(); } this.fuellt--;
    this.kreise(); for (const a of this.autos) { if (a.dead) { this.entfernen(a); continue; } if (dt) this.fahren(a, dt); const d = Math.hypot(a.x - p.x, a.z - p.z), s = this.sieht(a.x, a.z); if (d > VERKEHR.weg || (d > 250 && !s && this.autos.length > this.sollA) || ((a.ende || a.steht > 18) && (!s || d > 90) && d > 25 && a.u < 0.5)) this.entfernen(a); }
    this.autos = this.autos.filter((a) => !a.dead); if (dt) for (const l of this.leute) { this.gehen(l, dt); if (Math.hypot(l.x - p.x, l.z - p.z) > VERKEHR.leuteWeg) l.weg = true; } this.leute = this.leute.filter((l) => !l.weg);
    this.hindernis(); this.zeichnen(); this.ton(); return true;
  },
  // Fahrzeuge als Rechtecke in die Hindernisse der Fahrt, für Fußgänger auch die Leute
  hindernis() {
    const U = Fahrt.um, r = Ride.r, p = this.ich(); if (!U) return; if (!U.eckF) { U.eckF = U.eck; U.rundF = U.rund; } const A = this.autos.filter((a) => !a.dead && Math.abs(a.x - p.x) < 25 && Math.abs(a.z - p.z) < 25); U.eck = A.length ? [...U.eckF, ...A.map((a) => { const m = (a.A.x[0] + a.A.x[1]) / 2; return { x: a.x + Math.cos(a.h) * m, z: a.z + Math.sin(a.h) * m, w: a.A.x[1] - a.A.x[0] - 0.6, d: a.A.W * 2 - 0.6, k: 0.3, rot: a.h, hart: 1 }; })] : U.eckF;
    const L = r.fuss ? this.leute.filter((l) => Math.abs(l.x - p.x) < 6 && Math.abs(l.z - p.z) < 6) : []; U.rund = L.length ? [...U.rundF, ...L.map((l) => [l.x, l.z, 0.2, 0])] : U.rundF;
  },
  aus() { this.an = false; for (const a of this.autos) this.entfernen(a); this.autos = []; this.leute = []; if (this.G) for (const k of this.G.N.values()) k.v = null; if (this.N && this.N.root === S3.root) for (const m of this.N.alle) S3.flushInst(m, 0); if (this.T) this.T.g.gain.setTargetAtTime(0, this.T.ac.currentTime, 0.1); },

  // ---------- Bild ----------
  // Netze je Teil und Stufe; gebaut wird nach und nach (je Bild eins), bis dahin fehlt das Teil
  netze() {
    const winter = Game.G.season === 'winter'; if (this.N) for (const m of this.N.alle) S3.drop(m); const N = (this.N = { root: S3.root, winter, alle: [], offen: [], A: {}, L: [null, null] }), mk = (g, n, mat, schatten) => { const im = S3.instBody(g, n, mat); im.castShadow = !!schatten; im.count = 0; im.visible = false; im.userData.bewegt = true; S3.root.add(im); N.alle.push(im); return im; };
    for (const s of [0, 1]) for (const art of [...AUTO_ARTEN, 'bus']) N.offen.push(() => { const m = art === 'bus' ? makeLinienbus(s) : makeAuto(art, s, s === 0), Z = {}; Z.lack = mk(m.lack, 16, undefined, 1); Z.rest = mk(m.rest, 16); if (m.rad) Z.rad = mk(m.rad, 64); (N.A[art] || (N.A[art] = []))[s] = Z; });
    N.offen.push(() => { N.box = mk(makeSkibox(), 16); }); for (const s of [0, 1]) N.offen.push(() => { const T = makeLeute(winter, s === 0 ? 1 : 0), Z = {}; for (const k in T) Z[k] = Array.isArray(T[k]) ? T[k].map((g) => mk(g, 40, S3.matFig, 1)) : mk(T[k], 80, S3.matFig, 1); N.L[s] = Z; });
  },
  zeichnen() {
    const N = this.N; if (N.offen.length) N.offen.shift()(); const c = S3.camera.position, M = this.m1 || (this.m1 = new THREE.Matrix4()), M2 = this.m2 || (this.m2 = new THREE.Matrix4()), q = this.q1 || (this.q1 = new THREE.Quaternion()), e = this.e1 || (this.e1 = new THREE.Euler()), v = this.v1 || (this.v1 = new THREE.Vector3()), s1 = this.s1 || (this.s1 = new THREE.Vector3(1, 1, 1)), F = this.f1 || (this.f1 = new THREE.Color()), fein = S3.quality !== 'niedrig' && S3.quality !== 'minimal', nachtS = S3.night || 0; for (const m of N.alle) m.count = 0;
    for (const a of this.autos) {
      const A = N.A[a.art], d = Math.hypot(a.x - c.x, a.z - c.z), s = fein && d < VERKEHR.nah[0] * (a.fein ? 1.1 : 1) ? 0 : 1; a.fein = s === 0; const Z = A && (A[s] || A[1 - s]); if (!Z || S3.inGallery(a.x, a.z, 3)) { a.licht = this.leuchten(a, 0); continue; }
      M.compose(v.set(a.x, a.y, a.z), q.setFromEuler(e.set(a.roll, -a.h, a.nick, 'YZX')), s1); F.set(a.col); const i = Z.lack.count++; Z.rest.count++; Z.lack.setMatrixAt(i, M); Z.rest.setMatrixAt(i, M); S3.setInstCol(Z.lack, i, F.r, F.g, F.b); if (a.box && N.box) N.box.setMatrixAt(N.box.count++, M); if (d < SCHILD.weit) Schilder.dazu(M, a.art, a.kz);
      if (Z.rad) { const B = a.A, w = B.W - (a.bus ? 0.17 : 0.13); for (const [k, x] of B.ax.entries()) for (const se of [1, -1]) { e.set(0, (se < 0 ? Math.PI : 0) - (k ? a.lenk || 0 : 0), -a.rad * se, 'YXZ'); M2.compose(v.set(x, B.r, w * se), q.setFromEuler(e), s1).premultiply(M); Z.rad.setMatrixAt(Z.rad.count++, M2); } }
      a.licht = this.leuchten(a, d < 320 && (nachtS > 0.12 || a.bremst) ? 1 : 0, nachtS);
    }
    const P = this.P || (this.P = Array.from({ length: 13 }, () => new THREE.Matrix4())), nah = fein ? VERKEHR.nah[1] : 0; for (const o of this.leute) {
      const d = Math.hypot(o.x - c.x, o.z - c.z), Z = N.L[d < nah * (o.fein ? 1.1 : 1) ? 0 : 1] || N.L[0]; o.fein = d < nah * 1.05; if (!Z) continue; if (d > 30 && !this.sieht(o.x, o.z)) continue;
      leutePose(P, { ph: o.ph, v: o.v / o.gr, blick: o.blick, zeit: o.zeit, rede: o.rede, art: o.art, kopf: o.gr < 0.85 ? 1.28 : 1.05 }); M.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, Math.PI / 2 - o.h, 0, 'XYZ')), s1.set(o.gr * o.br, o.gr, o.gr * o.br)); s1.set(1, 1, 1);
      for (let i = 0; i < 13; i++) { const t = LEUTE_TEIL[i], im = i === 0 ? Z.rumpf[o.art] : i === 1 ? Z.kopf[o.k] : Z[t], n = im.count++, f = i === 0 || t === 'oa' ? o.j : i === 1 ? o.haar : t === 'ua' ? o.ua : t === 'us' ? o.us : o.hose; im.setMatrixAt(n, M2.multiplyMatrices(M, P[i])); S3.setInstCol(im, n, f.r, f.g, f.b); }
      if (o.pack) { const n = Z.pack.count++; Z.pack.setMatrixAt(n, M2.multiplyMatrices(M, P[0])); S3.setInstCol(Z.pack, n, o.pack.r, o.pack.g, o.pack.b); }
    }
    for (const m of N.alle) S3.flushInst(m, m.count);
  },
  // Lichter: je Fahrzeug zwei vorn, zwei hinten, als stehende Leuchtpunkte (S3.pGlow); beim Bremsen auch am Tag rot
  leuchten(a, an, nacht = 0) {
    let L = a.licht; if (!an) { if (L) for (const p of L) p.life = 0; return null; } if (!L) { L = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1e9, max: 1e9, size: 1, col: [0, 0, 0] })); for (const p of L) S3.emit('glow', p); }
    const c = Math.cos(a.h), n = Math.sin(a.h), A = a.A, yv = a.bus ? 0.73 : A.g[0] - 0.08, yh = a.bus ? 0.9 : A.g[3] - 0.08, K = S3.camera.position, vorn = (K.x - a.x) * c + (K.z - a.z) * n; for (let i = 0; i < 4; i++) { const h = i > 1, l = h ? A.x[0] - 0.05 : A.x[1] + 0.05, w = (i & 1 ? 1 : -1) * A.W * 0.74, p = L[i], sicht = h ? vorn < -1 : vorn > 1; p.x = a.x + c * l - n * w; p.z = a.z + n * l + c * w; p.y = a.y + (h ? yh : yv) + Math.sin(a.nick) * l; const s = !sicht ? 0 : h ? (a.bremst ? 0.75 : 0) + nacht * 0.3 : nacht; p.size = h ? 0.75 : 1.5; p.col[0] = s * (h ? 1 : 0.95); p.col[1] = s * (h ? 0.07 : 0.9); p.col[2] = s * (h ? 0.05 : 0.75); } return L;
  },

  // ---------- Ton ----------
  // Rollgeräusch und Motor des nächsten Fahrzeugs, mit Richtung und Tonhöhe beim Vorbeifahren
  ton() {
    const ac = Sound.ctx; if (!Sound.on || !ac || ac.state !== 'running' || document.hidden) { if (this.T) this.T.g.gain.value = 0; return; } let T = this.T;
    if (!T || T.ac !== ac) { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; o.type = 'triangle'; og.gain.value = 0.25; s.connect(f); f.connect(g); o.connect(og); og.connect(g); g.connect(p); p.connect(ac.destination); s.start(); o.start(); T = this.T = { ac, s, f, g, o, og, p }; }
    const c = S3.camera.position, m = S3.camera.matrixWorld.elements; let best = null, bd = 90; for (const a of this.autos) { const d = Math.hypot(a.x - c.x, a.z - c.z); if (d < bd) { bd = d; best = a; } } const t = ac.currentTime; if (!best) { T.g.gain.setTargetAtTime(0, t, 0.15); T.best = null; return; }
    const vr = T.best === best && this.zeit > T.zeit ? clamp((bd - T.bd) / (this.zeit - T.zeit), -60, 60) : 0, dop = 340 / (340 + vr), l = bd || 1; if (T.best !== best || this.zeit > T.zeit) { T.best = best; T.bd = bd; T.zeit = this.zeit; }
    T.g.gain.setTargetAtTime((0.02 + best.u * 0.007) * (best.bus ? 1.5 : 1) * Math.min(1, 7 / (bd + 2)) ** 1.3, t, 0.08); T.f.frequency.setTargetAtTime((260 + best.u * 55) * dop, t, 0.08); T.o.frequency.setTargetAtTime((best.bus ? 38 + best.u * 3.2 : 52 + best.u * 4.5) * dop, t, 0.1); if (T.p.pan) T.p.pan.setTargetAtTime(clamp(((best.x - c.x) * m[0] + (best.z - c.z) * m[2]) / l, -0.9, 0.9), t, 0.06);
  },
  hupen(a) { const ac = Sound.ctx; if (!Sound.on || !ac || ac.state !== 'running') return; const d = Math.hypot(a.x - S3.camera.position.x, a.z - S3.camera.position.z), t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07 * Math.min(1, 12 / (d + 4)), t + 0.02); g.gain.setValueAtTime(0.07 * Math.min(1, 12 / (d + 4)), t + 0.28); g.gain.linearRampToValueAtTime(0, t + 0.36); g.connect(f); f.connect(ac.destination); for (const q of a.bus ? [295, 370] : [415, 520]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = q; o.connect(g); o.start(t); o.stop(t + 0.4); } },
};
