'use strict';
// Sportplatz an der Donau (Karten „donautal“ und „fridingen“), nach Luftaufnahmen vermessen: Hauptplatz und Trainingsplatz mit Linien, Tore,
// Flutlicht, Ballfangnetz, Bande, Sitzblöcke, Unterstände. Nur Zeichnung: Die Simulation kennt nichts davon, gespeichert wird nichts,
// und wo gebaut wird, verschwindet der Rasen (Kacheln von 4 m, ortFrei). Im Winter liegt Schnee auf den Linien.
// Platzkoordinaten: a quer zum Hauptplatz (nach Osten zur Donau), b längs (nach Norden), 0/0 = Anstoßpunkt.
const SPORT = {
  m: [6173.4, 6025.8], u: [0.891, 0.454], L: 100, B: 67.7, // Mitte, Richtung von a, Länge und Breite
  tr: [-35.3, 22, 54, 90],                                 // Trainingsplatz: a von, bis, b von, bis
  feld: [-46, 46, -70, 94],                                // so weit reicht der gemähte Rasen (Bild auf dem Boden)
  mast: [[6197.5, 5979], [6218.5, 5938], [6268, 5955], [6236.3, 5888.7]],
};
// Umrechnung je Karte: P(a, b) → [x, z], zu(x, z) → [a, b], ry = Drehung, mit der +x in Richtung a zeigt (−z ist dann +b)
function sportLage() {
  const M = CURMAP; if (!M || (M.id !== 'donautal' && M.id !== 'fridingen')) return null; if (sportLage.M === M) return sportLage.L;
  const um = M.id === 'donautal' ? (q) => q : friUm, c = um(SPORT.m), e = um([SPORT.m[0] + SPORT.u[0] * 100, SPORT.m[1] + SPORT.u[1] * 100]), l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, ux = (e[0] - c[0]) / l, uz = (e[1] - c[1]) / l;
  sportLage.M = M; return (sportLage.L = { P: (a, b) => [c[0] + ux * a + uz * b, c[1] + uz * a - ux * b], zu: (x, z) => [(x - c[0]) * ux + (z - c[1]) * uz, (x - c[0]) * uz - (z - c[1]) * ux], ry: Math.atan2(-uz, ux), um });
}
// auf dem Rasen wachsen keine Büsche (boden.js)
function sportFrei(x, z) { const L = sportLage(); if (!L) return true; const [a, b] = L.zu(x, z); return !(a > -41 && a < 41 && b > -56 && b < 92); }

// Rasen und Linien als Bild: oben = Norden (+b), links = −a. Durchsichtig, wo die Wiese darunter bleiben soll
function sportBild(klein) {
  const [a0, a1, b0, b1] = SPORT.feld, c = document.createElement('canvas'); c.width = klein ? 512 : 1024; c.height = klein ? 1024 : 2048;
  const g = c.getContext('2d'), sx = c.width / (a1 - a0), sy = c.height / (b1 - b0), X = (a) => (a - a0) * sx, Y = (b) => (b1 - b) * sy, r = mulberry32(7), H = SPORT.B / 2, V = SPORT.L / 2, [ta, tb, tc, td] = SPORT.tr;
  const fleck = (a, b, ra, rb, col, al) => { g.save(); g.translate(X(a), Y(b)); g.scale(ra * sx, rb * sy); const G = g.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, `rgba(${col},${al})`); G.addColorStop(0.55, `rgba(${col},${al * 0.7})`); G.addColorStop(1, `rgba(${col},0)`); g.fillStyle = G; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  // kurz geschnittener Rasen ringsum, der Hauptplatz satter, der Trainingsplatz abgespielt; im Süden ein gemähter Halbkreis
  g.fillStyle = 'rgba(126,138,66,.34)'; g.fillRect(X(-40), Y(92), 80 * sx, 143 * sy); g.beginPath(); g.ellipse(X(2), Y(-50), 38 * sx, 17 * sy, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(92,128,58,.42)'; g.fillRect(X(-H - 1), Y(V + 1), (SPORT.B + 2) * sx, (SPORT.L + 2) * sy); g.fillStyle = 'rgba(138,140,74,.3)'; g.fillRect(X(ta - 2), Y(td + 2), (tb - ta + 4 + 10) * sx, (td - tc + 3) * sy);
  g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(${i % 2 ? '176,158,104' : '84,118,50'},.3)`; g.lineWidth = 1.6 * sx; g.beginPath(); g.ellipse(X(2), Y(-52), (36 - i * 4) * sx, (15 - i * 3) * sy, 0, 0.25, 2.9); g.stroke(); }
  // Spuren des Mähroboters: lange gerade Bahnen kreuz und quer
  g.save(); g.beginPath(); g.rect(X(-H), Y(V), SPORT.B * sx, SPORT.L * sy); g.clip(); for (let i = 0; i < 260; i++) { const a = (r() - 0.5) * SPORT.B, b = (r() - 0.5) * SPORT.L, w = r() * 6.28, l = 12 + r() * 34; g.strokeStyle = i % 2 ? 'rgba(170,190,104,.09)' : 'rgba(40,74,26,.1)'; g.lineWidth = 0.7 * sx; g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(a + Math.cos(w) * l), Y(b + Math.sin(w) * l)); g.stroke(); } g.restore();
  // abgespielte Stellen: Torräume, Elfmeterpunkte, helles Rechteck vor dem Mittelkreis, Südwestecke, Rand zum Trainingsplatz
  const sd = '176,146,98'; for (const [a, b, ra, rb, al] of [[0, -47, 11, 5, 0.6], [0, -39, 4, 3, 0.5], [2, -24, 6, 4, 0.42], [-24, -44, 9, 8, 0.45], [0, 47, 8, 3.5, 0.45], [0, 39, 3, 3, 0.4], [6, -57, 14, 5, 0.4], [-34, 0, 3, 40, 0.18], [38, 10, 3, 46, 0.4], [-6, 73, 10, 9, 0.3], [-8, 86, 22, 4, 0.42], [12, 66, 9, 7, 0.28], [-36, 72, 3, 18, 0.45], [-4, 53, 34, 1.6, 0.4], [24, 74, 4, 16, 0.4], [-6, 52, 9, 2, 0.4]]) fleck(a, b, ra, rb, sd, al);
  g.fillStyle = `rgba(${sd},.34)`; g.fillRect(X(-3.6), Y(18.6), 7.4 * sx, 5 * sy);
  // Linien
  const z = (P, zu) => { g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); if (zu) g.closePath(); g.stroke(); }, re = (a, b, c, d) => z([[a, b], [c, b], [c, d], [a, d]], 1), bo = (a, b, R, w0, w1) => { const P = []; for (let i = 0; i <= 40; i++) { const w = w0 + (w1 - w0) * i / 40; P.push([a + Math.cos(w) * R, b + Math.sin(w) * R]); } z(P); }, pu = (a, b) => { g.beginPath(); g.ellipse(X(a), Y(b), 0.22 * sx, 0.22 * sy, 0, 0, 7); g.fill(); };
  g.lineCap = 'butt'; g.lineWidth = Math.max(1.1, 0.13 * sx); g.strokeStyle = g.fillStyle = 'rgba(246,248,240,.9)';
  re(-H, -V, H, V); z([[-H, 0], [H, 0]]); bo(0, 0, 9.15, 0, 6.2832); pu(0, 0); for (const s of [-1, 1]) { re(-20.16, s * V, 20.16, s * (V - 16.5)); re(-9.16, s * V, 9.16, s * (V - 5.5)); pu(0, s * (V - 11)); const w = Math.acos(5.5 / 9.15); bo(0, s * (V - 11), 9.15, -s * Math.PI / 2 - w, -s * Math.PI / 2 + w); for (const q of [-1, 1]) bo(q * H, s * V, 1, q > 0 ? (s > 0 ? Math.PI : Math.PI / 2) : (s > 0 ? -Math.PI / 2 : 0), q > 0 ? (s > 0 ? Math.PI * 1.5 : Math.PI) : (s > 0 ? 0 : Math.PI / 2)); }
  g.lineWidth = Math.max(1, 0.1 * sx); g.strokeStyle = 'rgba(236,240,224,.55)'; re(ta, tc, tb, td); const mi = (ta + tb) / 2; z([[mi, tc], [mi, td]]); z([[ta + 11, tc], [ta + 11, td]]); z([[tb - 11, tc], [tb - 11, td]]); bo(mi, (tc + td) / 2, 3.7, 0, 6.2832);
  // zum Rand hin auslaufen lassen
  g.globalCompositeOperation = 'destination-out'; for (const [x0, y0, x1, y1, w, h, x, y] of [[0, 0, 7 * sx, 0, 7 * sx, c.height, 0, 0], [c.width, 0, c.width - 6 * sx, 0, 6 * sx, c.height, c.width - 6 * sx, 0], [0, 0, 0, 3 * sy, c.width, 3 * sy, 0, 0], [0, c.height, 0, c.height - 4 * sy, c.width, 4 * sy, 0, c.height - 4 * sy]]) { const G = g.createLinearGradient(x0, y0, x1, y1); G.addColorStop(0, 'rgba(0,0,0,1)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(x, y, w, h); }
  return c;
}

// Tor: Öffnung nach +z, Netz als Linien (dr), y = Boden
function sportTor(k, dr, x, y, z, ry, w = 7.32, h = 2.44, t = 1.9) {
  const c = 0xf4f5f3, b = w / 2; k.an(x, y, z, ry); k.cy(0.06, 0.06, h, 7, -b, 0, 0, c); k.cy(0.06, 0.06, h, 7, b, 0, 0, c); k.st([-b - 0.06, h, 0], [b + 0.06, h, 0], 0.06, c, MT.PLAIN, 7);
  for (const q of [-b, b]) { k.st([q, h, 0], [q, h - 0.15, -0.8], 0.03, c); k.st([q, h - 0.15, -0.8], [q, 0.04, -t], 0.03, c); k.st([q, 0.04, 0], [q, 0.04, -t], 0.04, c); } k.st([-b, 0.04, -t], [b, 0.04, -t], 0.04, c); k.st([-b, h - 0.15, -0.8], [b, h - 0.15, -0.8], 0.025, c);
  const cs = Math.cos(ry), sn = Math.sin(ry), L = (p, q) => { for (const [u, v, s] of [p, q]) dr.push(x + cs * u + sn * s, y + v, z - sn * u + cs * s); }, n = Math.round(w / 0.4), R = [[h, 0], [h - 0.15, -0.8], [0.04, -t]];
  for (let i = 0; i <= n; i++) { const u = -b + w * i / n; for (let j = 0; j < 2; j++) L([u, ...R[j]], [u, ...R[j + 1]]); } for (let i = 1; i < 7; i++) { const v = h * i / 7, s = -t + (t - 0.8) * (v / (h - 0.15)); if (v < h - 0.15) { L([-b, v, s], [b, v, s]); for (const q of [-b, b]) L([q, v, 0], [q, v, s]); } }
}
// Lichtmast: Rohr, oben zwei breite Strahler auf einem Querträger, zum Platz geneigt (+z)
function sportMast(k, n = 2) { const c = 0xaab2b7; k.bx(0.7, 0.3, 0.7, 0, 0, 0, 0xb5b1a8); k.cy(0.09, 0.17, 16, 8, 0, 0, 0, c, MT.METAL); k.bx(2.1, 0.1, 0.1, 0, 15.8, 0, c); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.5; k.bx(0.75, 0.55, 0.3, x, 15.75, 0.15, 0xe9ecec, MT.PLAIN, 0.7); k.bx(0.65, 0.45, 0.03, x, 15.7, 0.33, 0xfdfcf4, MT.PLAIN, 0.7); } k.bx(0.35, 0.5, 0.2, 0, 1.2, 0.2, 0x8d9499); }
// Unterstand für Spieler: helle, gewölbte Schale, offen zum Platz (+z)
function sportBank(k) { const c = 0xeceeec, P = [[-0.75, 0], [-0.8, 1.2], [-0.55, 1.8], [0.05, 2.05], [0.6, 2]]; for (let i = 0; i < 4; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1], l = Math.hypot(z1 - z0, y1 - y0); k.bx(3.6, 0.05, l + 0.04, 0, (y0 + y1) / 2 - 0.02, (z0 + z1) / 2, c, MT.PLAIN, -Math.atan2(y1 - y0, z1 - z0)); } for (const q of [-1.8, 1.8]) { k.bx(0.05, 1.75, 1.05, q, 0, -0.25, 0xd4dbde); k.bx(0.06, 2, 0.06, q, 0, 0.5, 0xb9c0c4); } k.bx(3.3, 0.08, 0.4, 0, 0.42, -0.4, 0x5d6b72); }

Object.assign(S3, {
  sportMarken(mark) { const L = sportLage(); if (!L) return; for (const q of SPORT.mast) mark(...L.um(q), 7); for (let b = -58; b <= 92; b += 9) for (let a = -36; a <= 36; a += 9) mark(...L.P(a, b), 6); },
  // aus kleinFern: k sammelt die Bauteile, dr die Netze, grp nimmt den Rasen auf
  sportBau(k, dr, grp) {
    this.sportM = null; const L = sportLage(); if (!L) return; const [a0, a1, b0, b1] = SPORT.feld, ecke = [L.P(a0, b0), L.P(a1, b1), L.P(a0, b1), L.P(a1, b0)]; if (ecke.some((p) => p[0] < 30 || p[1] < 30 || p[0] > WORLD - 30 || p[1] > WORLD - 30)) return;
    const frei = (x, z) => !this.ortFrei || this.ortFrei(x, z), ry = L.ry, Y = (p) => this.groundH(p[0], p[1]), an = (p, r = 0) => frei(p[0], p[1]) && k.an(p[0], Y(p) - 0.02, p[1], ry + r), tor = (a, b, r, ...m) => { const p = L.P(a, b); if (frei(p[0], p[1])) sportTor(k, dr, p[0], Y(p), p[1], ry + r, ...m); };
    // Rasen: Gitter auf dem Gelände, je Kachel weggelassen, wo gebaut ist
    {
      const D = 4, na = Math.round((a1 - a0) / D), nb = Math.round((b1 - b0) / D), pos = [], nor = [], uv = [], ix = [];
      for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const u = i / na, v = j / nb, p = L.P(lerp(a0, a1, u), lerp(b0, b1, v)), y = Y(p), nx = Y([p[0] - 2, p[1]]) - Y([p[0] + 2, p[1]]), nz = Y([p[0], p[1] - 2]) - Y([p[0], p[1] + 2]), l = Math.hypot(nx, 4, nz); pos.push(p[0], y, p[1]); nor.push(nx / l, 4 / l, nz / l); uv.push(u, v); }
      for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const p = L.P(a0 + (i + 0.5) * D, b0 + (j + 0.5) * D); if (!frei(p[0], p[1])) continue; const q = j * (na + 1) + i; ix.push(q, q + 1, q + na + 2, q, q + na + 2, q + na + 1); }
      if (ix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = (this.sportM = new THREE.Mesh(g, this.sportMat())); m.receiveShadow = true; m.renderOrder = 0.5; m.userData.sport = 1; const p = L.P(0, 10); m.userData.p = p; grp.add(m); }
    }
    for (const s of [-1, 1]) tor(0, s * 50.1, s > 0 ? 0 : Math.PI); // Haupttore
    for (const q of SPORT.mast) { const p = L.um(q), m = L.P(0, 20); if (frei(p[0], p[1])) { k.an(p[0], Y(p) - 0.05, p[1], Math.atan2(m[0] - p[0], m[1] - p[1])); sportMast(k); } }
    // Geländer, Werbebande (bunte Tafeln ohne Schrift) und Sitzblöcke aus Beton an der Westseite
    for (let b = -46; b <= 52; b += 2.8) if (an(L.P(-38.2, b))) { k.cy(0.03, 0.03, 1.1, 5, 0, 0, 0, 0xc2c8cb, MT.METAL); k.bx(0.05, 0.05, 2.82, 0, 1.08, -1.4, 0xc2c8cb, MT.METAL); }
    const F = [0xf2f3f1, 0x2b5fa8, 0xf2f3f1, 0xc9302c, 0xf6c93a, 0xf2f3f1, 0x2f7d46, 0x1f2a44, 0xf2f3f1, 0xe0762a]; for (let i = 0; i < 20; i++) if (an(L.P(-38, -13.6 + i * 3))) { const c = F[(i * 7 + (i >> 2)) % 10]; k.bx(0.05, 0.85, 2.94, 0, 0.12, 0, c); k.bx(0.06, 0.3, 1.7, 0, 0.4, 0, c === 0xf2f3f1 ? [0x2b5fa8, 0xc9302c, 0x2f7d46][i % 3] : 0xf2f3f1); k.bx(0.08, 0.06, 2.96, 0, 0.97, 0, 0x8d9599, MT.METAL); }
    for (let i = 0; i < 10; i++) if (an(L.P(-39.7, -44.5 + i * 3.05))) { k.bx(0.55, 0.42, 2.6, 0, 0, 0, 0xc4bdb0, MT.STONE); k.bx(0.5, 0.05, 2.5, 0, 0.42, 0, 0xa9927a, MT.BOARD); }
    for (const b of [12.3, -11.3]) if (an(L.P(40, b), -Math.PI / 2)) sportBank(k);
    // Ballfangnetz hinter dem Trainingsplatz: grüne Pfosten, unten dichter Streifen; dahinter und daneben die beweglichen Tore
    const A = L.um([6252, 5958.5]), B = L.um([6233.5, 5994]), n = 9, l = Math.hypot(B[0] - A[0], B[1] - A[1]), rz = Math.atan2(-(B[1] - A[1]), B[0] - A[0]); for (let i = 0; i <= n; i++) { const p = [lerp(A[0], B[0], i / n), lerp(A[1], B[1], i / n)]; if (!frei(p[0], p[1])) continue; k.an(p[0], Y(p) - 0.03, p[1], rz); k.cy(0.05, 0.05, 4.6, 6, 0, 0, 0, 0x3f7a56, MT.METAL); if (i < n) { k.bx(l / n, 0.95, 0.04, l / n / 2, 0.05, 0, 0x3c8a5a, MT.PLAIN); for (const y of [1, 2.8, 4.55]) k.bx(l / n, 0.04, 0.04, l / n / 2, y, 0, 0x3f7a56); const y = Y(p), e = [lerp(A[0], B[0], (i + 1) / n), lerp(A[1], B[1], (i + 1) / n)]; for (let j = 0; j < 8; j++) dr.push(lerp(p[0], e[0], j / 8), y + 1, lerp(p[1], e[1], j / 8), lerp(p[0], e[0], j / 8), y + 4.55, lerp(p[1], e[1], j / 8)); for (let j = 1; j < 7; j++) dr.push(p[0], y + 1 + j * 0.51, p[1], e[0], y + 1 + j * 0.51, e[1]); } }
    const t = L.zu(...L.um([6237.4, 5996])), t2 = L.zu(...L.um([6255.5, 5962.5])), kl = L.zu(...L.um([6193, 5916.5])); tor(t[0], t[1], 0.02); tor(t2[0], t2[1], -Math.PI / 2 + 0.05); tor(kl[0], kl[1], Math.PI / 2, 5, 2, 1.4); tor(kl[0] + 5, kl[1] + 1.4, Math.PI / 2 + 0.12, 5, 2, 1.4);
    // dunkle Gerätehütte am nördlichen Mast
    const h = L.um([6215, 5932.5]); if (frei(h[0], h[1])) { k.an(h[0], Y(h) - 0.1, h[1], ry + 0.25); k.bx(2.9, 2, 2.3, 0, 0, 0, 0x4d5358, MT.BOARD); k.bx(3.3, 0.12, 2.8, 0, 2.05, 0, 0x343b42, MT.METAL, 0.12); k.bx(1, 1.8, 0.04, 0, 0, 1.17, 0x6b7277); }
  },
  sportMat() {
    if (this.sportStoff && this.sportStoff.userData.q === this.quality) return this.sportStoff; if (this.sportStoff) { if (this.sportStoff.map) this.sportStoff.map.dispose(); this.sportStoff.dispose(); }
    const t = canvasMips(new THREE.CanvasTexture(sportBild(this.isMobile() || this.lowMem))); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()); t.onUpdate = () => { for (const c of t.mipmaps) freeCanvas(c); t.onUpdate = null; };
    const o = { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -4 }, m = this.Q.std ? new THREE.MeshStandardMaterial({ ...o, roughness: 0.95, metalness: 0 }) : new THREE.MeshLambertMaterial(o); m.userData.q = this.quality; return (this.sportStoff = this.patchSun(m));
  },
  // nach verlorenem Grafikkontext ist das Bild fort: neu malen
  sportNeu() { if (!this.sportStoff) return; this.sportStoff.userData.q = null; if (this.sportM) this.sportM.material = this.sportMat(); },
  // je Bild: aus der Ferne etwas höher legen, sonst flimmert der Rasen mit dem gröberen Gelände
  sportStep() { const m = this.sportM; if (!m) return; const p = this.camera.position, d = Math.hypot(p.x - m.userData.p[0], p.z - m.userData.p[1], p.y - 620); m.visible = d < 3500 && this.G.season !== 'winter'; const y = 0.05 + d * 0.0005; if (Math.abs(m.position.y - y) > 0.02) { m.position.y = y; m.updateMatrix(); m.updateMatrixWorld(true); } },
});
