'use strict';
// Boden und Grün der Orte nach dem Luftbild (Karten mit M.bodenV, Datei data/maps/<id>.boden aus tools/maps/boden.js): Asphalt,
// Pflaster, Gehwege, Höfe, Rasen und Beete im Raster von 0,5 m, dazu einzelne Bäume, Hecken und Büsche. Nur Bild: Die Simulation
// kennt nichts davon, und gespeichert wird auch nichts.
// Aus der Nähe zeichnet der Geländeshader die Beläge (ORT_GLSL): Er liest sie aus einem Fenster von 1024 × 1024 m um die Kamera
// (uOrt), das kachelweise mitwandert (S3.ortStep). Weiter weg reicht die grobe Fassung (4 m) in der Bodentextur (osmLayer).
// Straßenbrücken, die von Ufer zu Ufer auf Höhe der Straße liegen müssen: [x0, z0, x1, z1, Breite, Art wie M.brueck, Höhe Anfang, Höhe Ende]
// in Donautal-Koordinaten. M.brueck kennt nur das Stück über dem Wasser, und das Laserbild zeigt unter einer Brücke die Böschung: Die
// Fahrbahn hinge dort bis zu 4 m durch. Die Enden liegen da, wo die Straße wieder ihre gewohnte Höhe hat; Höhe nur, wo zwei Brücken
// auf einer Insel aneinanderstoßen. Die erste führt über den Bahneinschnitt (kein Wasser, fehlt in der Karte)
const BRUECK_DAZU = [
  [9360.1, 2586.1, 9357.3, 2634, 7.5, 1], [6328.8, 5778.9, 6389, 5799.6, 8, 2], [9183.1, 2009.6, 9199.1, 2086.4, 7, 1], [2320.3, 5747, 2342.5, 5770.9, 7, 1],
  [3342.3, 5099.5, 3399.7, 5127.1, 5, 1, 634.2, 635.1], [2978.7, 5433, 2979.2, 5404.6, 8, 2], [3139.1, 4621, 3139.3, 4610, 8, 2],
  [6774.4, 4867.9, 6765.2, 4854.1, 5, 1, 0, 627.3], [6761.3, 4849.4, 6750.1, 4837.5, 5, 1, 627.3, 0],
];
// Karosserie (Nummer in AUTO_ARTEN) und Drehung eines geparkten Autos [x, z, Winkel, Lack, Karosserie]: aus dem Luftbild kennt man nur die Lage, den Rest bestimmt der Ort
function autoArt([x, z, , , art]) { if (art !== undefined) return [AUTO_ARTEN.indexOf(art), 0]; const h = (n) => hash01(Math.round(x * 2), Math.round(z * 2), n); return [[0, 1, 0, 2, 1, 3, 0, 1][Math.floor(h(76) * 8)], h(75) < 0.5 ? Math.PI : 0]; }
const ORT = {
  kachel: 128, n: 256, grob: 32,     // Meter je Kachel, Zellen je Kachel fein und grob
  fenster: 1024, px: 2048,           // Fenster in Metern und Bildpunkten
  // Farben der groben Fassung (sRGB) je Klasse, Sommer und Winter (Asphalt und Pflaster teils geräumt; Rasen und Beete verschneit = frei)
  sommer: [null, [134, 136, 139], [156, 136, 123], [158, 157, 152], [162, 158, 149], [84, 111, 50], [74, 92, 45], [176, 168, 158], null, [150, 148, 144], null],
  winter: [null, [158, 158, 160], [172, 166, 163], [186, 186, 188], [204, 206, 212], null, null, [180, 176, 172], null, [186, 187, 190], null],
  // Farbfaktoren der Ortsbäume (Farbe 0–5 aus dem Luftbild: mittel, hell, gelblich, dunkel, rotlaubig, blaugrün)
  laub: [[0.84, 0.86, 0.82], [1.06, 1.02, 0.92], [1.32, 1.04, 0.78], [0.78, 0.82, 0.85], [1.7, 0.5, 0.75], [0.75, 0.85, 0.95]],
  // Hecken und Büsche (linear): Thuja, Liguster, Buche, Hainbuche, Eibe, hell; im Winter immergrün oder kahl
  hecke: [[0.05, 0.1, 0.028], [0.07, 0.13, 0.03], [0.1, 0.15, 0.036], [0.075, 0.12, 0.04], [0.032, 0.07, 0.024], [0.13, 0.18, 0.05]],
  heckeWinter: [[0.04, 0.07, 0.03], [0.105, 0.085, 0.068]],
  // Kanäle des Fensters: Asphalt r, Pflaster g, Gehweg g + b, Hof b, Rasen a halb, Beet a ganz, heller Streifen r + g, Wasser r + b, Einfahrt r + g + b, Ufer a ein Viertel
  kanal: [0, 0x000000ff, 0x0000ff00, 0x00ffff00, 0x00ff0000, 0x80000000, 0xff000000, 0x0000ffff, 0x00ff00ff, 0x00ffffff, 0x40000000],
  autos: [0xe8eaec, 0xaab0b6, 0x6c7278, 0x17191d, 0x9c1f1a, 0x23477f, 0x1f3a2c], // Lacke der geparkten Autos
};
Object.assign(Maps, {
  // Kopf der Datei lesen: M.boden = { D, fein: Map Schlüssel → [Anfang, Länge], grob: ebenso, gruen: Anfang }; Schlüssel = Zeile × 256 + Spalte
  bodenPrep(M, D) {
    const u16 = (o) => D[o] | D[o + 1] << 8, n = u16(0), fein = new Map(), grob = new Map(); let g = 2 + n * 6, f = g;
    for (let i = 0; i < n; i++) f += u16(2 + i * 6 + 4);
    for (let i = 0; i < n; i++) { const o = 2 + i * 6, k = D[o + 1] * 256 + D[o], lf = u16(o + 2), lg = u16(o + 4); grob.set(k, [g, lg]); fein.set(k, [f, lf]); g += lg; f += lf; }
    M.boden = { D, fein, grob };
    // Grün: Bäume in Feldern, Hecken [x, z, Länge, Breite, Höhe, Winkel] und Büsche [x, z, Radius, Höhe] je Kachel zu 256 m
    const bx = [], bz = [], bh = [], br = [], bf = [], autos = [], tile = new Map();
    for (let p = f; p + 8 <= D.length;) {
      const X = D[p] * ORT.kachel, Z = D[p + 1] * ORT.kachel, tk = (D[p + 1] >> 1) * 256 + (D[p] >> 1); p += 2;
      for (let c = u16(p), i = (p += 2, 0); i < c; i++, p += 4) { bx.push(X + (D[p] + 0.5) / 2); bz.push(Z + (D[p + 1] + 0.5) / 2); bh.push(D[p + 2] / 5); br.push((D[p + 3] >> 3) * 0.3); bf.push(D[p + 3] & 7); }
      const nh = u16(p), q = p + 2 + nh * 5, nb = u16(q); let T = tile.get(tk); if (!T && (nh || nb)) tile.set(tk, (T = { h: [], b: [] })); p += 2;
      for (let i = 0; i < nh; i++, p += 5) T.h.push([X + (D[p] + 0.5) / 2, Z + (D[p + 1] + 0.5) / 2, D[p + 2] / 4, (D[p + 3] >> 4) / 5, (D[p + 3] & 15) / 5, D[p + 4] / 256 * Math.PI]);
      p += 2; for (let i = 0; i < nb; i++, p += 3) T.b.push([X + (D[p] + 0.5) / 2, Z + (D[p + 1] + 0.5) / 2, (D[p + 2] >> 4) * 0.15, (D[p + 2] & 15) / 5]);
      const na = u16(p); p += 2; for (let i = 0; i < na; i++, p += 3) autos.push([X + (D[p] + 0.5) / 2, Z + (D[p + 1] + 0.5) / 2, (D[p + 2] >> 3) / 31 * Math.PI, D[p + 2] & 7]);
    }
    if (M.id === 'donautal' || M.id === 'fridingen') { // von Hand ergänzt (kleines.js)
      const um = M.id === 'donautal' ? (q) => q : friUm;
      if (typeof ORT_DAZU !== 'undefined') { for (const q of ORT_DAZU.baum) { const [x, z] = um(q); bx.push(x); bz.push(z); bh.push(q[2]); br.push(q[3]); bf.push(q[4]); } for (const q of ORT_DAZU.auto) { const [x, z] = um(q); if (!autos.some((a) => Math.hypot(a[0] - x, a[1] - z) < 2.3)) autos.push([x, z, q[2], q[3]]); }
        for (const [h, P] of ORT_DAZU.hecke) for (let i = 0; i < P.length - 1; i++) { const [a, b] = um(P[i]), [c, d] = um(P[i + 1]), l = Math.hypot(c - a, d - b), n = Math.ceil(l / 9); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a + (c - a) * t, z = b + (d - b) * t, tk = (z >> 8) * 256 + (x >> 8); if (!tile.has(tk)) tile.set(tk, { h: [], b: [] }); tile.get(tk).h.push([x, z, l / n + 0.3, 0.9, h, Math.atan2(d - b, c - a)]); } } }
    }
    // Brücken auf Straßenhöhe (BRUECK_DAZU) statt der kurzen Stücke der Karte; dort und dicht daneben kein Baum und kein Busch
    if (M.brueck && (M.id === 'donautal' || M.id === 'fridingen')) for (const q of BRUECK_DAZU) {
      const um = M.id === 'donautal' ? (p) => p : friUm, [a, b] = um(q), [c, d] = um([q[2], q[3]]); if (Math.max(a, b, c, d) > M.world - 50 || Math.min(a, b, c, d) < 50) continue;
      M.brueck = M.brueck.filter((o) => o.lang || !nahSeg((o[0] + o[2]) / 20, (o[1] + o[3]) / 20, a, b, c, d, 5)); const neu = [a * 10, b * 10, c * 10, d * 10, q[4] * 10, q[5], q[6] || 0, q[7] || 0]; neu.lang = true;
      if (!M.brueck.some((o) => o.lang && Math.hypot(o[0] - neu[0], o[1] - neu[1]) < 1)) M.brueck.push(neu);
      const nah = (x, z, r) => nahSeg(x, z, a, b, c, d, q[4] / 2 + r); let n = 0; for (let i = 0; i < bx.length; i++) if (!nah(bx[i], bz[i], 4)) { bx[n] = bx[i]; bz[n] = bz[i]; bh[n] = bh[i]; br[n] = br[i]; bf[n++] = bf[i]; } bx.length = bz.length = bh.length = br.length = bf.length = n;
      for (const T of tile.values()) { T.b = T.b.filter((u) => !nah(u[0], u[1], 2)); T.h = T.h.filter((u) => !nah(u[0], u[1], 2)); }
      for (let i = autos.length; i--;) if (nah(autos[i][0], autos[i][1], 1.5)) autos.splice(i, 1);
    }
    // auch vor und auf den Brücken nach Fotos samt Rampen wächst nichts: [Mitte x, z, Drehung, halbe Länge, Breite]
    M.stegFrei = []; if (M.id === 'donautal' || M.id === 'fridingen') for (const [x, z, rot, h, w] of [[6336, 5859.5, 0.33, 39, 5], [9073.5, 2164, 0.65, 46, 6], [8812, 4737, -0.266, 22, 2]]) {
      const [a, b] = M.id === 'donautal' ? [x, z] : friUm([x, z]), ux = Math.cos(rot) * h, uz = Math.sin(rot) * h; if (!(a > 50 && b > 50 && a < M.world - 50 && b < M.world - 50)) continue; M.stegFrei.push([a - ux, b - uz, a + ux, b + uz, w]);
      const nah = (x, z, r) => nahSeg(x, z, a - ux, b - uz, a + ux, b + uz, w / 2 + r); let n = 0; for (let i = 0; i < bx.length; i++) if (!nah(bx[i], bz[i], 2.5)) { bx[n] = bx[i]; bz[n] = bz[i]; bh[n] = bh[i]; br[n] = br[i]; bf[n++] = bf[i]; } bx.length = bz.length = bh.length = br.length = bf.length = n;
      for (const T of tile.values()) { T.b = T.b.filter((u) => !nah(u[0], u[1], 1)); T.h = T.h.filter((u) => !nah(u[0], u[1], 1)); }
    }
    const nB = bx.length, art = new Uint8Array(nB);
    // Nadelbaum: dunkel und deutlich höher als breit; sonst Laubbaum
    for (let i = 0; i < nB; i++) art[i] = (bf[i] === 3 || bf[i] === 5) && bh[i] > br[i] * 3.5 && bh[i] > 7 || bf[i] && bh[i] > br[i] * 6 && bh[i] > 9 ? 0 : 3;
    M.gruen = { n: nB, x: Float32Array.from(bx), z: Float32Array.from(bz), h: Float32Array.from(bh), r: Float32Array.from(br), f: Uint8Array.from(bf), art, tile, autos };
  },
  // eine Kachel entpacken (Beschreibung des Bitstroms in tools/maps/boden.js): Klassen je Zelle in T (n × n)
  bodenKachel(D, at, n, T) {
    let p = at[0], acc = 0, nb = 0; // acc: die nächsten nb Bits, linksbündig
    const bits = (m) => { while (nb <= 24) { acc |= D[p++] << 24 - nb; nb += 8; } const r = acc >>> 32 - m; acc <<= m; nb -= m; return r; }; // höchstens 25
    const eg = () => { while (nb <= 24) { acc |= D[p++] << 24 - nb; nb += 8; } const z = Math.clz32(acc); if (z > 24) return 1e9; acc <<= z + 1; nb -= z + 1; return z < 23 ? (1 << z + 3 | bits(z + 3)) - 8 : 1e9; };
    let lauf = eg();
    for (let j = 0, k = 0; j < n; j++) for (let i = 0, l = j ? T[k - n] : 0, s = l; i < n; i++, k++) { // l links, o darüber, s links darüber
      const o = j ? T[k - n] : l, q = s === l ? o : l; s = o;
      if (lauf > 0) { lauf--; l = T[k] = q; continue; }
      const a = q === l ? o : l; l = T[k] = a !== q && bits(1) ? a : bits(4);
      lauf = eg();
    }
    return T;
  },
  // Klassen der Kachel k, null = nicht erfasst (die zuletzt gelesenen Kacheln bleiben im Speicher)
  bodenTeil(M, k) {
    const B = M.boden, C = B.lese || (B.lese = new Map()); let T = C.get(k);
    if (T === undefined) { const at = B.fein.get(k); T = at ? this.bodenKachel(B.D, at, ORT.n, new Uint8Array(ORT.n * ORT.n)) : null; if (C.size > 40) C.delete(C.keys().next().value); C.set(k, T); }
    return T;
  },
  // Klasse des Bodens an (x, z), 0 = nicht erfasst
  bodenAt(M, x, z) {
    if (!(M && M.boden)) return 0;
    const i = Math.floor(x / ORT.kachel), j = Math.floor(z / ORT.kachel), T = this.bodenTeil(M, j * 256 + i);
    return T ? T[Math.floor((z - j * ORT.kachel) * 2) * ORT.n + Math.floor((x - i * ORT.kachel) * 2)] : 0;
  },
});
// Belag an der Stelle p: rgb = Farbe (linear), a = Deckkraft. gHart = Anteil befestigter Flächen (ohne Wiesenrelief)
const ORT_GLSL = `
  uniform sampler2D uOrt; uniform vec3 uOrtC, uOrtA; float gHart = 0.0, gFahr = 0.0, gWas = 0.0, gOrt = 0.0; // Anteile: befestigt, geräumt, Wasser, überhaupt erfasst
  float oHash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 15)) * 2246822519u; return float(h >> 8) / 16777216.0; }
  float oNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(oHash(i), oHash(i + vec2(1.0, 0.0)), f.x), mix(oHash(i + vec2(0.0, 1.0)), oHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  // Fugen eines Plattenbelags mit Steinen der Größe s (versetzt): x = Fuge 0…1 (kleiner als ein Bildpunkt: blasser), y = Zufall je Stein
  vec2 oStein(vec2 p, vec2 s, float fw) {
    vec2 q = p / s; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = abs(fract(q) - 0.5) * s, c = s * 0.5 - f; float d = min(c.x, c.y);
    return vec2((1.0 - smoothstep(0.008, 0.012 + fw, d)) * clamp(min(s.x, s.y) / (fw * 3.0) - 0.4, 0.0, 1.0), mix(0.5, oHash(q), clamp(min(s.x, s.y) / (fw * 4.0) - 0.5, 0.0, 1.0)));
  }
  uniform highp sampler2D uStr; uniform vec3 uStrC;
${STRASSE_GLSL}
  vec4 ortBoden(vec2 p, float dist, float tn, float tn5, float winter) {
    vec2 d = abs(p - uOrtC.xy); float rand = 1.0 - smoothstep(uOrtC.z * 0.42, uOrtC.z * 0.49, max(d.x, d.y));
    if (rand <= 0.0) return vec4(0.0);
    vec4 o = texture2D(uOrt, p / ${ORT.fenster}.0);
    if (dist < 160.0) o = o * 0.2 + 0.2 * (texture2D(uOrt, (p + vec2(0.5, 0.2)) / ${ORT.fenster}.0) + texture2D(uOrt, (p + vec2(-0.2, 0.5)) / ${ORT.fenster}.0) + texture2D(uOrt, (p + vec2(-0.5, -0.2)) / ${ORT.fenster}.0) + texture2D(uOrt, (p + vec2(0.2, -0.5)) / ${ORT.fenster}.0)); // aus der Nähe: Kanten ohne die Stufen des Rasters
    if (o.r + o.g + o.b + o.a < 0.02) return vec4(0.0);
    // Mischfarben zuerst: Einfahrt (r + g + b) und Wasser (r + b); erst ab der Mitte, sonst zählte jede Kante zwischen zwei Belägen dazu
    float ein = clamp(min(o.r, min(o.g, o.b)) * 2.0 - 1.0, 0.0, 1.0); o.rgb -= ein;
    float was = clamp((min(o.r, o.b) - o.g) * 2.0 - 1.0, 0.0, 1.0); o.rb -= was;
    o.rb -= max(0.0, min(o.r, o.b) - o.g) * clamp(o.a * 8.0, 0.0, 1.0); // Saum zwischen Wasser und Wiese: kein Bordstein
    gOrt = rand * clamp((o.r + o.g + o.b + o.a + ein + was) * 4.5, 0.0, 1.0); gWas = smoothstep(0.1, 0.6, was) * rand;
    float geh = min(o.g, o.b), kante = min(o.r, max(o.g, o.b)); // Bordstein bzw. heller Streifen: wo Asphalt an Pflaster, Gehweg oder Hof stößt
    float gras = 1.0 - abs(o.a * 2.0 - 1.0); gras = o.a > 0.5 ? gras : o.a * 2.0;
    // [Asphalt, Pflaster, Gehweg, Hof], [Rasen, Beet, Streifen, frei]: aus der Nähe geschärft (der stärkste gewinnt)
    vec4 A = max(vec4(o.r - kante, o.g - geh - kante, geh - kante * 0.5, o.b - geh - kante), 0.0), B = vec4(gras, max(o.a * 2.0 - 1.0, 0.0), kante, ein);
    float fw = max(length(dFdx(p)), length(dFdy(p))), nah = 1.0 - smoothstep(0.4, 1.6, fw);
    if (nah > 0.0) { vec4 A2 = A * A, B2 = B * B; A2 *= A2; B2 *= B2; A = mix(A, A2, nah); B = mix(B, B2, nah); }
    float s = dot(A, vec4(1.0)) + dot(B, vec4(1.0)) + 1e-5; A /= s; B /= s;
    float n1 = oNoise(p * 0.55), n2 = oNoise(p * 3.1), fein = 1.0 - smoothstep(0.02, 0.12, fw), n3 = fein > 0.0 ? (oNoise(p * 38.0) - 0.5) * 1.3 : 0.0;
    vec3 c = vec3(0.0);
    if (A.x > 0.01) { // Asphalt: grau, ausgebleicht, mit Flicken und Rissen
      vec3 a = mix(vec3(0.168, 0.171, 0.176), vec3(0.214, 0.216, 0.218), clamp(tn5 * 0.6 + n1 * 0.4, 0.0, 1.0)) * (0.96 + 0.08 * n2 + 0.16 * n3 * fein);
      vec2 fl = floor(p / vec2(7.0, 5.0)); float fh = oHash(fl); vec2 fp = (fract(p / vec2(7.0, 5.0)) - 0.5) * vec2(7.0, 5.0);
      if (fh > 0.8) a *= 1.0 - 0.13 * (1.0 - smoothstep(0.0, 0.1 + fw, max(abs(fp.x) - 0.8 - fh, abs(fp.y) - 2.6 + 2.0 * fh)));
      vec2 sd = abs(p - uStrC.xy); if (fw < 0.35 && max(sd.x, sd.y) < uStrC.z * 0.42) { // Lage auf der Fahrbahn aus dem Straßenraster (strassen.js): Linien, Deckel, Risse, Schmutz
        vec4 t = texelFetch(uStr, ivec2(mod(floor(p / ${STRASSE.zelle}.0), ${STRASSE.n}.0)), 0);
        if (t.w > 0.0) { float sc = floor(t.z / 8.0 + 0.5), si = t.z - sc * 8.0, hb = floor((t.w + 0.5) / 36000.0); vec2 sq = p - t.xy, sr = vec2(cos(si), sin(si));
          a = mix(a, strasse(a, dot(sq, vec2(-sr.y, sr.x)), dot(sq, sr) + (t.w - hb * 36000.0) * 0.01, hb * 0.1, mod(sc, 8.0), floor(sc / 8.0), p, fw, 1.0), smoothstep(0.55, 0.85, A.x)); }
      }
      c += a * A.x;
    }
    if (A.y > 0.01) { // Pflaster der Altstadt: rötlichgraue Steine
      vec2 st = oStein(p, vec2(0.24, 0.16), fw);
      c += mix(vec3(0.205, 0.148, 0.122), vec3(0.3, 0.215, 0.175), clamp(st.y * 0.75 + n1 * 0.3, 0.0, 1.0)) * (0.94 + 0.12 * tn5) * (1.0 - 0.42 * st.x) * A.y;
    }
    if (A.z > 0.01) { // Gehweg: in der Altstadt graue Platten, sonst feiner Asphalt, wärmer und heller als die Fahrbahn
      vec2 st = oStein(p + 0.07, vec2(0.4, 0.4), fw); float pl = 1.0 - smoothstep(uOrtA.z - 8.0, uOrtA.z, distance(p, uOrtA.xy));
      vec3 as = mix(vec3(0.205, 0.196, 0.186), vec3(0.248, 0.238, 0.227), clamp(tn5 * 0.5 + n1 * 0.5, 0.0, 1.0)) * (0.97 + 0.06 * n2 + 0.2 * n3 * fein);
      c += mix(as, mix(vec3(0.255, 0.252, 0.242), vec3(0.325, 0.318, 0.302), clamp(st.y * 0.5 + n1 * 0.5, 0.0, 1.0)) * (1.0 - 0.3 * st.x), pl) * A.z;
    }
    if (A.w > 0.01) { // Höfe und Einfahrten: heller Kies, stellenweise Betonpflaster
      float be = smoothstep(0.5, 0.56, tn5); vec2 st = oStein(p, vec2(0.3, 0.2), fw);
      vec3 ki = mix(vec3(0.245, 0.236, 0.215), vec3(0.325, 0.315, 0.29), clamp(0.12 + n1 * 0.55 + n2 * 0.2 + n3 * 0.75 * fein, 0.0, 1.0));
      c += mix(ki, mix(vec3(0.25, 0.246, 0.236), vec3(0.33, 0.323, 0.308), st.y) * (1.0 - 0.35 * st.x), be) * A.w;
    }
    if (B.w > 0.01) { // Einfahrten und Höfe: Betonpflaster, je Grundstück ein anderer Ton
      vec2 gq = p / 17.0 + (n1 - 0.5) * 0.06; float gh = oHash(gq), gt = oHash(gq + 40.0); vec2 st = oStein(gh > 0.5 ? p : p.yx, gh > 0.3 ? vec2(0.3, 0.2) : vec2(0.45, 0.45), fw);
      vec3 ton = mix(gt < 0.3 ? vec3(0.27, 0.225, 0.19) : vec3(0.225, 0.225, 0.22), vec3(0.31, 0.305, 0.29), gh);
      c += ton * (0.88 + 0.16 * st.y + 0.14 * n2) * (1.0 - 0.22 * st.x) * B.w;
    }
    if (B.x > 0.01) c += mix(vec3(0.062, 0.095, 0.028), vec3(0.115, 0.148, 0.05), clamp(n1 * 0.5 + tn5 * 0.45 + (n2 - 0.5) * 0.25 + n3 * 0.35 * fein, 0.0, 1.0)) * B.x; // Rasen
    if (B.y > 0.01) { // Beete: Erde mit Stauden und Gemüse, einzelne Blüten
      float pf = smoothstep(0.24, 0.5, oNoise(p * 1.7 + 5.0) * 0.6 + n2 * 0.4), bl = fein * step(0.9, oHash(p * 7.0)) * smoothstep(0.42, 0.26, length(fract(p * 7.0) - 0.5)) * pf; // runde Blüten, 10 cm
      vec3 b = mix(vec3(0.1, 0.082, 0.05) * (0.8 + 0.4 * n2), mix(vec3(0.045, 0.085, 0.022), vec3(0.1, 0.15, 0.045), n1), pf);
      float bh = oHash(p * 7.0 + 91.0); c += mix(b, bh < 0.4 ? vec3(0.62, 0.42, 0.05) : bh < 0.7 ? vec3(0.55, 0.1, 0.12) : vec3(0.6, 0.55, 0.6), bl * 0.8) * B.y;
    }
    if (B.z > 0.01) { vec2 st = oStein(p, vec2(0.17, 0.17), fw); float bs = smoothstep(0.55, 0.8, kante) + 1.0 - smoothstep(uOrtA.z - 8.0, uOrtA.z, distance(p, uOrtA.xy)); c += bs < 1.0 ? mix(vec3(0.205, 0.198, 0.186), vec3(0.245, 0.238, 0.224), n2) * (1.0 - 0.18 * smoothstep(0.5, 0.8, n1)) * B.z : mix(vec3(0.275, 0.265, 0.245), vec3(0.345, 0.334, 0.312), clamp(n2 * 0.6 + st.y * 0.4, 0.0, 1.0)) * (1.0 - 0.24 * st.x) * B.z; } // Bordstein, Rinnen und Streifen aus Granitsteinen
    float hart = A.x + A.y + A.z + A.w + B.z + B.w, da = hart + B.x * 0.85 * smoothstep(0.26, 0.44, o.a + (1.0 - B.x)) + B.y; // Ufer (a = 1/4): die Wiese des Spiels bleibt
    gHart = hart * rand; gFahr = clamp((A.x + A.y * 0.8 + A.z * 0.7) / max(hart, 1e-3), 0.0, 1.0); float land = 1.0 - was; da *= land;
    return vec4(c / max(hart + B.x + B.y, 1e-4), da * rand);
  }
  // im Winter: Straßen und Plätze geräumt und gestreut (nass, Schneereste), Höfe festgetreten, Rasen und Beete unter der Schneedecke
  vec3 ortWinter(vec3 c, vec2 p, float snow, float tn5) {
    float n = oNoise(p * 0.13) * 0.4 + oNoise(p * 0.55) * 0.3 + oNoise(p * 2.3) * 0.12 + tn5 * 0.18;
    vec3 nass = c * 0.66 + 0.02, fest = mix(vec3(0.56, 0.58, 0.62), vec3(0.76, 0.79, 0.85), n);
    return mix(c, mix(nass, fest, mix(0.72 + 0.26 * smoothstep(0.35, 0.6, n), 0.1 + 0.5 * smoothstep(0.5, 0.78, n), gFahr)), snow);
  }`;
Object.assign(S3, {
  // Fenster auf dieser Stufe? („Minimal“, „Niedrig“ und wenig Speicher: nur die Bodentextur)
  ortAn() { return !!(CURMAP && CURMAP.boden && !this.lowMem && this.Q.close); },
  ortUniforms() {
    if (!this.ortU) { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; this.ortU = { uOrt: { value: t }, uOrtC: { value: new THREE.Vector3(0, 0, 0) }, uOrtA: { value: new THREE.Vector3(-1e5, 0, 1) } }; }
    return this.ortU;
  },
  // Textur selbst anlegen (nur auf der Grafikkarte: 16 MB samt eigener Kopie im Hauptspeicher wären Verschwendung) und three.js unterschieben
  ortTex() {
    const gl = this.renderer.getContext(), P = this.renderer.properties, W = this.ortW, t = W && W.tex;
    if (t && P.get(t).__webglTexture === W.gl && W.gl) return W;
    const tex = t || new THREE.Texture(), g = gl.createTexture(), n = ORT.px, st = this.renderer.state;
    st.bindTexture(gl.TEXTURE_2D, g);
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(n) + 1, gl.RGBA8, n, n);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(this.isMobile() ? 4 : 8, this.renderer.capabilities.getMaxAnisotropy()));
    st.unbindTexture();
    const p = P.get(tex); p.__webglTexture = g; p.__webglInit = true;
    const N = ORT.fenster / ORT.kachel;
    this.ortUniforms().uOrt.value = tex;
    return (this.ortW = { tex, gl: g, ist: new Array(N * N).fill(-1), map: null, buf: new Uint32Array(ORT.n * ORT.n), T: new Uint8Array(ORT.n * ORT.n) });
  },
  freeOrt() {
    const W = this.ortW; if (!W) return;
    const gl = this.renderer.getContext(), P = this.renderer.properties; if (P.get(W.tex).__webglTexture === W.gl && !gl.isContextLost()) gl.deleteTexture(W.gl);
    P.remove(W.tex); this.ortW = null; this.ortU.uOrtC.value.z = 0; const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; this.ortU.uOrt.value = t;
  },
  // je Bild: fehlende Kacheln des Fensters nachladen (rund 3 ms), die nächsten zuerst. Das Fenster liegt vor der Kamera.
  ortStep() {
    if (!this.ortAn()) { if (this.ortW) this.freeOrt(); this.ortOffen = 0; return; }
    const W = this.ortTex(), M = CURMAP, K = ORT.kachel, N = ORT.fenster / K, u = this.ortU.uOrtC.value, c = this.camera.position;
    if (W.map !== M) { W.ist.fill(-1); W.map = M; u.z = 0; const a = M.id === 'donautal' ? KLEIN_LICHT.alt : M.id === 'fridingen' ? [...friUm(KLEIN_LICHT.alt), KLEIN_LICHT.alt[2]] : [-1e5, 0, 1]; this.ortU.uOrtA.value.set(a[0], a[1], a[2] + 25); }
    // Mitte zwischen Kamera und Blickziel, höchstens 330 m vor der Kamera (bei Blicken aus großer Ferne am Ziel)
    const v = this.camera.getWorldDirection(this._ov || (this._ov = new THREE.Vector3())), l = Math.hypot(v.x, v.z) || 1, h = Math.max(2, c.y - this.groundH(c.x, c.z));
    const z = v.y < -0.02 ? h * l / -v.y : 1e4, f = Math.min(z, 330 + Math.max(0, Math.min(z, 6000) - 700) * clamp((h - 120) / 300, 0, 1)), // dicht über dem Boden bleibt die Umgebung der Kamera im Fenster, auch bei waagerechtem Blick
      mx = c.x + v.x / l * f, mz = c.z + v.z / l * f, i0 = Math.round(mx / K) - N / 2, j0 = Math.round(mz / K) - N / 2;
    u.set((i0 + N / 2) * K, (j0 + N / 2) * K, ORT.fenster);
    let L = null;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i0 + i, b = j0 + j, q = ((b % N) + N) % N * N + ((a % N) + N) % N, k = a < 0 || b < 0 || a > 255 || b > 255 ? -2 : b * 256 + a; if (W.ist[q] !== k) (L || (L = [])).push([Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2), q, k]); }
    this.ortOffen = L ? L.length : 0; if (!L) return;
    L.sort((a, b) => a[0] - b[0]);
    const gl = this.renderer.getContext(), st = this.renderer.state, until = this.bgUntil(3), n = ORT.n;
    st.bindTexture(gl.TEXTURE_2D, W.gl);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4); st.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); st.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); st.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); // über three.js, das sich den Zustand merkt: sonst stehen später hochgeladene Bilder auf dem Kopf
    for (const [, q, k] of L) {
      const at = k >= 0 && M.boden.fein.get(k);
      if (at) { const T = Maps.bodenKachel(M.boden.D, at, n, W.T), B = W.buf, F = ORT.kanal; for (let i = 0; i < B.length; i++) B[i] = F[T[i]]; } else W.buf.fill(0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, (q % N) * n, Math.floor(q / N) * n, n, n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(W.buf.buffer));
      W.ist[q] = k; this.ortOffen--;
      if (performance.now() > until) break;
    }
    gl.generateMipmap(gl.TEXTURE_2D); st.unbindTexture();
  },
  // grobe Fassung in die Bodentextur malen (osmLayer; k = Bildpunkte je Meter)
  ortMalen(x, k, winter) {
    const B = CURMAP.boden; if (!B) return;
    const n = ORT.grob, F = winter ? ORT.winter : ORT.sommer, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(n, n), T = new Uint8Array(n * n), D = img.data;
    for (const [q, at] of B.grob) {
      Maps.bodenKachel(B.D, at, n, T);
      for (let i = 0; i < n * n; i++) { const f = F[T[i]], o = i * 4; if (f) { D[o] = f[0]; D[o + 1] = f[1]; D[o + 2] = f[2]; D[o + 3] = 255; } else D[o + 3] = 0; }
      g.putImageData(img, 0, 0); const a = (q % 256) * ORT.kachel * k, b = Math.floor(q / 256) * ORT.kachel * k, s = ORT.kachel * k; x.drawImage(c, a, b, s, s);
    }
    freeCanvas(c);
  },
  // Lage, Größe und Farbe eines Ortsbaums (buildTrees). Maße der Modelle: Fichte 15,2 m hoch mit 3 m Radius, Laubbaum 12 m mit 3,7 m
  ortBaum(i, v, s, e, c) {
    const O = CURMAP.gruen, x = O.x[i], z = O.z[i], h = Math.max(2.6, O.h[i]), nadel = O.art[i] === 0, H = nadel ? 15.2 : 12, h1 = hash01(i, 7, 3), h2 = hash01(i, 8, 5);
    let r = clamp(Math.max(O.r[i], h * 0.17), 0.9, h * (nadel ? 0.3 : 0.52)); if (nadel) while (r > 1 && Maps.ragtInWeg(CURMAP, x, z, r * 1.1)) r -= 0.3; // Äste hängen nicht in die Straße
    e.set(0, h1 * 6.283, 0); v.set(x, th(this.G, x, z) - 0.2, z);
    s.set(r / (nadel ? 3 : 3.6) * (0.95 + h2 * 0.15), h / H, r / (nadel ? 3 : 3.6) * (1.1 - h2 * 0.15));
    const F = ORT.laub[nadel ? 3 : O.f[i]] || ORT.laub[0], j = 0.88 + h2 * 0.24; c.setRGB(F[0] * j * (0.94 + h1 * 0.12), F[1] * j, F[2] * j);
  },
  // Brücken über Donau, Bära und Kanäle (M.brueck): Fahrbahnplatte von Ufer zu Ufer mit Kappen, Geländer und Pfeilern.
  // Wo ein eigenes Modell steht (Beuron, gedeckte Brücke), keine
  bruecken() {
    if (this.brueckN) { this.drop(this.brueckN); this.brueckN = null; }
    this.brueckL = []; const M = CURMAP; if (!M || !M.brueck || !M.boden) return;
    const B = new GB(), haus = this.G.decor.filter((d) => /^(br(ue)?cke|steg)_/.test(d.fh || '')), be = 0xb3aea4, gel = 0x5d666c;
    for (const q of M.brueck) {
      let [x0, z0, x1, z1] = q.slice(0, 4).map((v) => v / 10); const w = q[4] / 10, art = q[5], l0 = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l0, uz = (z1 - z0) / l0; x0 -= ux * 5; z0 -= uz * 5; x1 += ux * 5; z1 += uz * 5;
      const L = l0 + 10, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (haus.some((d) => Math.hypot(d.x - cx, d.z - cz) < 30)) continue;
      const y0 = (q[6] || this.groundH(x0, z0)) + 0.08, y1 = (q[7] || this.groundH(x1, z1)) + 0.08, st = Math.atan2(y1 - y0, L), ry = -Math.atan2(uz, ux), W = w + (art ? 2.2 : 0.6), LL = Math.hypot(L, y1 - y0);
      const T = new THREE.Matrix4().makeTranslation(cx, (y0 + y1) / 2, cz).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, st, 'YXZ'))), kiste = (a, b, c, x, y, z, f) => B.add(new THREE.BoxGeometry(a, b, c), f, new THREE.Matrix4().multiplyMatrices(T, new THREE.Matrix4().makeTranslation(x, y + b / 2, z)));
      kiste(LL, 0.62, W, 0, -0.66, 0, be); kiste(LL + 0.4, 0.05, w, 0, -0.04, 0, art ? 0x74767a : 0x8f8674);
      for (const s of [-1, 1]) {
        if (art) kiste(LL, 0.16, 1.1, 0, -0.04, s * (w / 2 + 0.55), be);
        kiste(LL, 0.07, 0.07, 0, 1.05, s * (W / 2 - 0.12), gel); kiste(LL, 0.05, 0.05, 0, 0.58, s * (W / 2 - 0.12), gel);
        const n = Math.max(1, Math.round(LL / 2)); for (let i = 0; i <= n; i++) kiste(0.07, 1.05, 0.07, -LL / 2 + 0.05 + (LL - 0.1) * i / n, 0, s * (W / 2 - 0.12), gel);
      }
      if (art === 2) for (let v = -LL / 2 + 2; v < LL / 2 - 3; v += 6) kiste(3, 0.012, 0.13, v + 1.5, 0.01, 0, 0xe4e4de);
      const np = Math.floor((LL - 8) / 14); for (let i = 1; i <= np; i++) { const f = i / (np + 1), px = lerp(x0, x1, f), pz = lerp(z0, z1, f), t = Math.max(5, lerp(y0, y1, f) - this.groundH(px, pz) + 0.5); kiste(1.1, t, W - 1, -LL / 2 + LL * f, -0.6 - t, 0, 0xa09a8f); } // bis zum Boden
      // Widerlager: an beiden Enden bis zum Boden gemauert, solange die Fahrbahn niedrig darüber liegt
      for (const s of [-1, 1]) for (let a = 0; a < LL / 2 - 1; a += 1.5) {
        const v = s * (LL / 2 - a - 0.75), f = v / LL + 0.5, px = lerp(x0, x1, f), pz = lerp(z0, z1, f), o = W / 2 - 0.2, t = lerp(y0, y1, f) - 0.5 - Math.min(this.groundH(px, pz), this.groundH(px - uz * o, pz + ux * o), this.groundH(px + uz * o, pz - ux * o));
        if (a && t > 1.3) break; if (t > -0.1) kiste(1.52, t + 0.6, W - 0.3, v, -1.1 - t, 0, 0xa09a8f);
      }
      this.brueckL.push({ cx, cz, ux, uz, h: L / 2, b: W / 2, y0, y1 });
    }
    // Brücken nach Fotos (Modelle): Fahrbahn für Fahrzeuge und an beiden Enden eine Rampe, bis sie auf den Boden trifft
    for (const d of haus) {
      const [D, h, w, lang = 36] = { bruecke_o: [0.05, 27, 5], steg_f: [1.2, 29.5, 3.9, 8], steg_o: [0, 17, 1.3] }[d.fh] || []; if (!h || !(d.y0 || d.fy)) continue;
      const y = (d.y0 || d.fy) + D, c = Math.cos(d.rot), n = Math.sin(d.rot); this.brueckL.push({ cx: d.x, cz: d.z, ux: c, uz: n, h, b: w / 2, y0: y, y1: y });
      for (const s of [-1, 1]) {
        const ux = c * s, uz = n * s, ax = d.x + ux * (h - 0.1), az = d.z + uz * (h - 0.1), g = (v) => this.groundH(ax + ux * v, az + uz * v); let l = 0; while (l < lang && y - l * 0.11 > g(l) + 0.06) l += 0.5; if (l < 1) continue;
        const e = Math.min(y, g(l) + 0.05) /* lang: höchstens so lang (daneben eine Straße), dann steiler */, W = w + 0.5, LL = Math.hypot(l, y - e), T = new THREE.Matrix4().makeTranslation(ax + ux * l / 2, (y + e) / 2, az + uz * l / 2).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -Math.atan2(uz, ux), Math.atan2(e - y, l), 'YXZ'))), kiste = (a, b, q, x, yy, z, f) => B.add(new THREE.BoxGeometry(a, b, q), f, new THREE.Matrix4().multiplyMatrices(T, new THREE.Matrix4().makeTranslation(x, yy + b / 2, z)));
        kiste(LL, 0.25, w, 0, -0.24, 0, d.fh === 'bruecke_o' ? 0x8b8780 : 0x8f8674); for (const q of [-1, 1]) kiste(LL, 0.4, 0.28, 0, -0.3, q * (W / 2 - 0.13), 0xb8a888);
        B.mt(MT.STONE); for (let v = 0; v < LL; v += 1.5) { const k = Math.min(1.5, LL - v), t = lerp(y, e, (v + k / 2) / LL) - Math.min(g(v), g(v + k)); kiste(k + 0.02, Math.max(0.3, t + 0.5), W - 0.06, -LL / 2 + v + k / 2, -0.25 - Math.max(0.3, t + 0.5), 0, 0xb8a888); } B.mt(MT.PLAIN);
        const hl = LL * clamp((y - e - 0.5) / Math.max(0.1, y - e), 0, 1), p = Math.round(hl / 2); // Geländer, wo es mehr als einen halben Meter hinuntergeht
        if (p) for (const q of [-1, 1]) { for (const hh of [0.55, 1.02]) kiste(hl, 0.06, 0.06, -LL / 2 + hl / 2, hh, q * (W / 2 - 0.13), gel); for (let i = 0; i <= p; i++) kiste(0.07, 1.0, 0.07, -LL / 2 + 0.05 + (hl - 0.1) * i / p, 0.05, q * (W / 2 - 0.13), gel); }
        this.brueckL.push({ cx: ax + ux * l / 2, cz: az + uz * l / 2, ux, uz, h: l / 2, b: w / 2 + 0.1, y0: y, y1: e });
      }
    }
    if (B.empty) return;
    const m = new THREE.Mesh(B.build(), this.matBody); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.brueckN = m; this.root.add(m);
  },
  // Höhe der Fahrbahn, wenn (x, z) auf einer Brücke liegt, sonst null
  brueckY(x, z) {
    for (const b of this.brueckL || []) { const dx = x - b.cx, dz = z - b.cz, u = dx * b.ux + dz * b.uz; if (Math.abs(u) < b.h && Math.abs(dz * b.ux - dx * b.uz) < b.b) return lerp(b.y0, b.y1, u / b.h / 2 + 0.5) + 0.02; }
    return null;
  },
  // geparkte Autos (Standplätze aus dem Luftbild, Modelle aus autos.js): Instanzen je Karosserie und Stufe, neu verteilt, wenn sich
  // die Kamera nennenswert bewegt hat (nah am Boden früher). Handys und Tablets bekommen die Nahstufe nicht
  autoStep() {
    const O = CURMAP && CURMAP.gruen, R = O ? this.gruenR() * 0.8 : 0;
    if (!R) { if (this.autoN) { for (const m of this.autoN) if (m) for (const i of m) this.drop(i); this.autoN = null; Schilder.park.length = 0; } return; }
    const p = this.camera.position, key = this.G.season + this.gruenVer, A = this.autoK;
    if (!this.autoN || this.autoN.some((m) => m && !m[0].parent)) { this.autoN = []; this.autoK = null; }
    else if (A && A.key === key && A.O === O && Math.hypot(A.x - p.x, A.y - p.y, A.z - p.z) < A.weg) return;
    this.autoK = { key, O, x: p.x, y: p.y, z: p.z, weg: clamp((p.y - this.groundH(p.x, p.z)) * 0.5, 8, 60) };
    Schilder.park.length = 0; const L = [], m = this._m, q = this._q, e = this._e, v = this._v, s = this._s.set(1, 1, 1), c = this._c, hier = gartenAutos(), n = new Array(AUTO_ARTEN.length * 3).fill(0), MAX = [24, 140, 300], mob = this.isMobile(), S1 = this.photo ? AUTO_STUFE[1] : Math.min(AUTO_STUFE[1], this.Q.close + 30);
    for (const a of [...O.autos, ...hier]) { if (Wagen.geholt.has(a)) continue; const d = Math.hypot(a[0] - p.x, a[1] - p.z); if (d < R && this.ortFrei(a[0], a[1]) && (hier.includes(a) || !gartenHier(a[0], a[1]))) L.push([Math.hypot(d, p.y - this.groundH(a[0], a[1])), a]); }
    L.sort((a, b) => a[0] - b[0]); const je = [0, 0, 0]; let neu = 0, offen = false;
    for (const [d, [x, z, w, f, art]] of L) {
      const [a, um] = autoArt([x, z, w, f, art]);
      let st = d < AUTO_STUFE[0] && !mob ? 0 : d < S1 ? 1 : 2; while (st < 2 && je[st] >= MAX[st]) st++; if (je[st] >= MAX[st]) continue; je[st]++;
      const k = a * 3 + st; if (!this.autoN[k] && !this.modelCache['auto' + AUTO_ARTEN[a] + st] && neu++ && !FX.trocken) { offen = true; continue; } // je Bild höchstens ein neues Modell bauen, die übrigen in den nächsten
      const N = this.autoN[k] || (this.autoN[k] = this.autoNetz(AUTO_ARTEN[a], st, MAX[st])), i = n[k]++;
      const dx = Math.cos(w) * 1.4, dz = Math.sin(w) * 1.4, y = this.groundH(x, z), ya = this.groundH(x + dx, z + dz), yb = this.groundH(x - dx, z - dz);
      e.set(0, -w + um, Math.atan2(um ? yb - ya : ya - yb, 2.8), 'YXZ'); q.setFromEuler(e); e.order = 'XYZ'; m.compose(v.set(x, (y * 2 + ya + yb) / 4 + 0.03, z), q, s); N[0].setMatrixAt(i, m); N[1].setMatrixAt(i, m); if (d < SCHILD.weit + 12 && Schilder.park.length < 70) Schilder.park.push([m.clone(), AUTO_ARTEN[a], Schilder.nr(x, z)]);
      c.set(ORT.autos[f] || ORT.autos[2]); this.setInstCol(N[0], i, c.r, c.g, c.b);
    }
    this.autoN.forEach((N, k) => { if (N) { this.flushInst(N[0], n[k]); this.flushInst(N[1], n[k]); } });
    if (offen) this.autoK = null;
  },
  autoNetz(art, st, max) {
    const mk = 'auto' + art + st, g = this.modelCache[mk] || (this.modelCache[mk] = makeAuto(art, st)); g.lack.shared = g.rest.shared = true;
    return [g.lack, g.rest].map((geo, i) => { const m = this.instBody(geo, max); m.count = 0; m.castShadow = !i; m.receiveShadow = true; this.root.add(m); return m; });
  },
  // Hecken und Büsche: je Kachel von 256 m ein Netz, in Reichweite der Kamera gebaut (Zeitscheiben), weiter weg freigegeben
  gruenR() { const Q = this.Q; return !Q.close || this.lowMem ? 0 : Q.std ? (this.isMobile() ? 550 : 900) : 450; },
  // Nah am Betrachter (gruenNahR) liegt über dem groben Netz ein feines: buckliger Umriss, runde Enden, Blattbüschel. Es ist überall
  // etwas größer als das grobe und verdeckt es, deshalb muss beim Wechsel nichts umgeschaltet werden
  gruenNahR() { return this.isMobile() ? 45 : Math.min(this.photo ? 130 : 85, this.Q.close + 15); },
  gruenNah(O, key) {
    const L = this.gruenN || (this.gruenN = new Map()), p = this.camera.position, S = GRUEN_S, hoch = p.y - this.groundH(p.x, p.z), R = O ? Math.sqrt(Math.max(0, this.gruenNahR() ** 2 - hoch * hoch)) : 0;
    if (this.gruenNM !== O) { for (const g of L.values()) if (g.mesh) this.drop(g.mesh); L.clear(); this.gruenNM = O; }
    for (const [k, g] of L) if (!R || Math.hypot(g.x - p.x, g.z - p.z) - S * 0.7 > R * 1.3 + 10) { if (g.mesh) this.drop(g.mesh); L.delete(k); }
    if (!R) return false;
    let best = null; const i0 = Math.max(0, Math.floor((p.x - R) / S)), i1 = Math.floor((p.x + R) / S), j0 = Math.max(0, Math.floor((p.z - R) / S)), j1 = Math.floor((p.z + R) / S), m = 256 / S;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const T = O.tile.get(Math.floor(j / m) * 256 + Math.floor(i / m)); if (!T) continue;
      const d = Math.hypot((i + 0.5) * S - p.x, (j + 0.5) * S - p.z) - S * 0.7; if (d > R) continue;
      const k = j * 4096 + i; let g = L.get(k);
      if (!g) { const hier = (q) => Math.floor(q[0] / S) === i && Math.floor(q[1] / S) === j; L.set(k, (g = { mesh: null, key: '', job: null, T: { h: T.h.filter(hier), b: T.b.filter(hier) }, x: (i + 0.5) * S, z: (j + 0.5) * S })); }
      if (g.key !== key && (!best || d < best.d)) best = { g, d };
    }
    if (!best) return false;
    const g = best.g; if (!g.job || g.job.key !== key) g.job = { key, i: 0, B: new Gruen(), nah: true };
    if (!this.gruenNetz(g.job, g.T, this.bgUntil(3))) return true;
    if (g.mesh) this.drop(g.mesh); g.mesh = null; g.key = key; const geo = g.job.B.build(); g.job = null; if (!geo) return true;
    const me = new THREE.Mesh(geo, this.matHecke); me.receiveShadow = true; me.castShadow = !this.isMobile(); this.schattenHuelle(me); me.matrixAutoUpdate = false; g.mesh = me; this.root.add(me); return true;
  },
  gruenStep() {
    const O = CURMAP && CURMAP.gruen, R = O ? this.gruenR() : 0, L = this.gruenT || (this.gruenT = new Map());
    if (this.gruenNah(R ? O : null, this.G.season + this.gruenVer)) { this.gruenOffen = Math.max(1, this.gruenOffen || 0); return; }
    if (this.gruenM !== O || !R) { for (const g of L.values()) if (g.mesh) this.drop(g.mesh); L.clear(); this.gruenM = O; this.gruenOffen = 0; if (!R) return; }
    const p = this.camera.position, key = this.G.season + this.gruenVer, S = 256; let best = null, offen = 0;
    const i0 = Math.max(0, Math.floor((p.x - R) / S)), i1 = Math.floor((p.x + R) / S), j0 = Math.max(0, Math.floor((p.z - R) / S)), j1 = Math.floor((p.z + R) / S);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * 256 + i, T = O.tile.get(k); if (!T) continue;
      const d = Math.hypot((i + 0.5) * S - p.x, (j + 0.5) * S - p.z) - S * 0.7; if (d > R) continue;
      let g = L.get(k); if (!g) L.set(k, (g = { mesh: null, key: '', job: null, x: (i + 0.5) * S, z: (j + 0.5) * S }));
      if (g.key !== key) { offen++; if (!best || d < best.d) best = { g, T, d }; }
    }
    this.gruenOffen = offen;
    for (const [k, g] of L) if (Math.hypot(g.x - p.x, g.z - p.z) - S * 0.7 > R * 1.25) { if (g.mesh) this.drop(g.mesh); L.delete(k); }
    if (!best) return;
    const until = this.bgUntil(3), g = best.g; if (!g.job || g.job.key !== key) g.job = { key, i: 0, B: new Gruen() };
    if (!this.gruenNetz(g.job, best.T, until)) return;
    if (g.mesh) this.drop(g.mesh); g.mesh = null; g.key = key; this.gruenOffen--;
    const geo = g.job.B.build(); g.job = null; if (!geo) return;
    const m = new THREE.Mesh(geo, this.matHecke); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; g.mesh = m; this.root.add(m);
  },
  // Netz weiterbauen, true = fertig. Winter: Laubhecken und Büsche braun, immergrüne mit Schnee
  gruenNetz(J, T, until) {
    const nh = T.h.length, n = nh + T.b.length, B = J.B, winter = this.G.season === 'winter';
    for (; J.i < n; J.i++) {
      const q = J.i < nh ? T.h[J.i] : T.b[J.i - nh], x = q[0], z = q[1], h1 = hash01(Math.round(x * 2), Math.round(z * 2), 71), h2 = hash01(Math.round(x * 2), Math.round(z * 2), 72);
      if ((this.ortFrei && !this.ortFrei(x, z)) || !sportFrei(x, z) || gartenHier(x, z)) continue;
      const hr = J.i < nh ? hash01(Math.floor(x / 16), Math.floor(z / 16), 75) : h1; // Hecken: eine Sorte je Grundstück statt je Stück
      const F = winter ? (hr < (J.i < nh ? 0.55 : 0.3) ? ORT.heckeWinter[0] : ORT.heckeWinter[1]) : ORT.hecke[Math.floor(hr * ORT.hecke.length)];
      if (winter && J.i >= nh && F === ORT.heckeWinter[1] && q[2] < 1) continue; // kleine kahle Sträucher verschwinden im Schnee
      if (J.nah) { if (J.i < nh) this.heckeNah(B, q, F, h2); else this.buschNah(B, q, F, h1, h2); } else if (J.i < nh) this.heckeBau(B, q, F, h2); else this.buschBau(B, q, F, h1, h2);
      if ((J.i & 7) === 7 && performance.now() > until) { J.i++; return J.i >= n; }
    }
    return true;
  },
  heckeBau(B, [x, z, l, w, h, a], F, h2) {
    const dx = Math.cos(a), dz = Math.sin(a), n = Math.max(1, Math.round(l / 1.7)), P = [[-0.5, 0], [-0.54, 0.55], [-0.38, 1], [0.38, 1], [0.54, 0.55], [0.5, 0]], N = [[-1, 0.1], [-1, 0.25], [-0.5, 1], [0.5, 1], [1, 0.25], [1, 0.1]], K = [0.5, 0.85, 1.12, 1.12, 0.85, 0.5];
    h = Math.max(0.7, h); let alt = null;
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * l, cx = x + dx * u, cz = z + dz * u, y = this.groundH(cx, cz) - 0.08, R = [], ende = i === 0 || i === n ? 0.82 : 1;
      for (let k = 0; k < 6; k++) { const j = hash01(Math.round(cx * 7), Math.round(cz * 7) + k, 73) - 0.5, b = P[k][0] * w * ende * (0.94 + j * 0.12), t = P[k][1] * h * (ende < 1 ? 0.9 : 0.96) * (1 + j * 0.06); R.push(B.v(cx - dz * b, y + t, cz + dx * b, -dz * N[k][0], N[k][1], dx * N[k][0], F, K[k] * (0.94 + h2 * 0.12 + j * 0.16), k === 2 || k === 3 ? 0.85 : k === 1 || k === 4 ? 0.15 : 0, u + x, k === 2 || k === 3 ? P[k][0] * w : t)); }
      if (alt) for (let k = 0; k < 5; k++) B.q(alt[k], alt[k + 1], R[k + 1], R[k]);
      if (i === 0) B.kappe(R, true); if (i === n) B.kappe(R);
      alt = R;
    }
  },
  // Hecke von nah: alle 60 cm ein Querschnitt mit zusammenhängenden Buckeln, die Enden laufen rund zu
  heckeNah(B, [x, z, l, w, h, a], F, h2) {
    const dx = Math.cos(a), dz = Math.sin(a), n = Math.max(2, Math.round(l / 0.6)), nk = HECKE_Q.length, U = [[-l / 2 - 0.42, 0.5], [-l / 2 - 0.24, 0.8]];
    for (let i = 0; i <= n; i++) U.push([(i / n - 0.5) * l, 1]); U.push([l / 2 + 0.24, 0.8], [l / 2 + 0.42, 0.5]);
    h = Math.max(0.7, h); let alt = null; const ton = 0.94 + h2 * 0.12, nu = U.length;
    for (let i = 0; i < nu; i++) {
      const [u, g] = U[i], cx = x + dx * u, cz = z + dz * u, y = this.groundH(cx, cz) - 0.08, R = [], e = i < 2 ? i - 2 : i > nu - 3 ? i - nu + 3 : 0;
      for (let k = 0; k < nk; k++) {
        const [o, t, no, ny] = HECKE_Q[k], b0 = o * w * g, y0 = t * h * (0.72 + 0.28 * g), f = gruenBuckel(cx - dz * b0, y + y0, cz + dx * b0), v = t ? 0.05 + 0.2 * f : 0.05, L = Math.hypot(no, ny, e * 0.7) || 1, na = e * 0.7 / L;
        const X = -dz * no / L + dx * na, Z = dx * no / L + dz * na, Y = ny / L;
        R.push(B.v(cx - dz * b0 + X * v, y + y0 + Y * v, cz + dx * b0 + Z * v, X, Y + 0.08, Z, F, (0.5 + 0.62 * Math.min(1, t * 1.15)) * ton * (0.74 + 0.42 * f), ny > 0.9 ? 0.9 : ny > 0.5 ? 0.74 : ny > 0.1 ? 0.3 : 0, 0, 0));
      }
      if (alt) for (let k = 0; k < nk - 1; k++) B.q(alt[k], alt[k + 1], R[k + 1], R[k]);
      if (!i) B.kappe(R, true); if (i === nu - 1) B.kappe(R);
      if (alt && !this.isMobile()) for (let k = 1; k < nk - 2; k++) for (let m = k > 2 && k < 7 ? 3 : 1; m--;) { const q = hash01(Math.round(cx * 9) + k, Math.round(cz * 9) + m * 50, 81); B.bueschel(m & 1 ? alt[k] : R[k], m & 1 ? R[k + 1] : alt[k + 1], (q * 7.3) % 1, q); }
      alt = R;
    }
  },
  // Busch von nah: bucklige Form aus fünf Ringen (BUSCH_F); im Winter stehen Laubsträucher als kahles Gezweig da
  buschNah(B, [x, z, r, h], F, h1, h2) {
    const f0 = buschForm(x, z, r, h, this.G.season === 'winter' && F === ORT.heckeWinter[1]); [r, h] = f0.m;
    const y = this.groundH(x, z) - 0.08; if (f0.kahl) return gruenKahl(B, x, y, z, r, h, h1, this.isMobile() ? 1 : 2);
    const n = r > 1 ? 12 : 9, ton = 0.9 + h2 * 0.2, mob = this.isMobile(); let alt = null;
    for (const [q, t, ny] of f0.nah) {
      const R = []; for (let i = 0; i < n; i++) {
        const a = (i + t) / n * 6.283 + h1 * 6, ca = Math.cos(a), sa = Math.sin(a), rr = r * q * (0.98 + 0.08 * Math.sin(a * 2 + h2 * 9)), f = gruenBuckel(x + ca * rr, y + h * t, z + sa * rr), v = t ? 0.03 + 0.24 * f : 0;
        R.push(B.v(x + ca * (rr + v), y + h * t + (ny > 0.3 ? v : 0), z + sa * (rr + v), ca, ny + 0.08, sa, F, (0.52 + 0.6 * t) * ton * (0.74 + 0.42 * f), ny > 1 ? 0.85 : ny > 0.3 ? 0.5 : 0, 0, 0));
      }
      if (alt) for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.t(alt[i], R[i], alt[j]); B.t(alt[j], R[i], R[j]); }
      if (alt && !mob) for (let i = 0; i < n; i++) for (let m = 2; m--;) { const g = hash01(Math.round(x * 9) + i, Math.round(z * 9) + m * 50, Math.round(t * 50)); B.bueschel(m ? alt[i] : alt[(i + 1) % n], m ? R[(i + 1) % n] : R[i], (g * 7.3) % 1, g); }
      alt = R;
    }
    const o = B.v(x, y + h * 1.1, z, 0, 1, 0, F, 1.12 * ton, 0.9, 0, 0); for (let i = 0; i < n; i++) B.t(alt[i], o, alt[(i + 1) % n]); if (!mob) for (let i = 0; i < n; i++) B.bueschel(alt[i], o, (i * 0.37 + h1) % 1, (i * 0.61 + h2) % 1);
    if (f0.bl && this.G.season !== 'winter') gruenBluete(B, x, y, z, r, h, f0, h1);
  },
  // Busch: Halbkugel mit Buckeln (6 Ecken, zwei Ringe und die Kuppe)
  buschBau(B, [x, z, r, h], F, h1, h2) {
    const f0 = buschForm(x, z, r, h, this.G.season === 'winter' && F === ORT.heckeWinter[1]); [r, h] = f0.m;
    const y = this.groundH(x, z) - 0.08, n = 6, R = [[], []], [q0, q1] = f0.fern; if (f0.kahl) return gruenKahl(B, x, y, z, r, h, h1, 0);
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = (i + k * 0.5) / n * 6.283 + h1 * 6, j = 0.8 + hash01(i, k, Math.round(x * 5) + 74) * 0.2, rr = r * (k ? q1 : q0) * j, ca = Math.cos(a), sa = Math.sin(a); R[k].push(B.v(x + ca * rr, y + (k ? h * 0.72 * j : h * 0.2), z + sa * rr, ca, k ? 0.9 : 0.1, sa, F, (k ? 0.98 : 0.6) * (0.9 + h2 * 0.2), k ? 0.75 : 0, ca * rr + sa * rr, k ? h * 0.8 + rr : h * 0.2)); }
    const o = B.v(x, y + h, z, 0, 1, 0, F, 1.12, 0.9, 0, h * 1.6);
    for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; B.t(R[0][i], R[1][i], R[0][i2]); B.t(R[0][i2], R[1][i], R[1][i2]); B.t(R[1][i], o, R[1][i2]); }
  },
});
// Wuchsformen der Büsche: Ringe [Halbmesser, Höhe, Neigung] der feinen Hülle und die beiden Ringe der groben (die feine muss überall größer sein)
const BUSCH_F = [
  { nah: [[0.86, 0, 0], [1.1, 0.24, 0], [1.14, 0.5, 0.15], [0.97, 0.76, 0.6], [0.56, 0.98, 1.4]], fern: [1, 0.78], r: 1, h: 1 }, // rund
  { nah: [[0.42, 0, 0], [0.72, 0.26, -0.2], [1.06, 0.58, -0.1], [1.16, 0.82, 0.5], [0.72, 1.02, 1.4]], fern: [0.6, 0.98], r: 1, h: 1.2 }, // überhängend wie Forsythie und Spiere
  { nah: [[0.98, 0, 0], [1.16, 0.26, 0.1], [1.12, 0.52, 0.5], [0.86, 0.78, 1], [0.45, 0.97, 1.6]], fern: [1.02, 0.72], r: 1.25, h: 0.55 }, // flaches Polster (Kriechwacholder, Lavendel)
  { nah: [[0.82, 0, 0], [1.1, 0.22, 0], [1.08, 0.5, 0.1], [0.82, 0.78, 0.35], [0.4, 1, 0.9]], fern: [1, 0.62], r: 0.62, h: 1.35 }, // schlank (Eibe, Säulenwacholder)
];
const BUSCH_BL = [[0.75, 0.42, 0.5], [0.8, 0.78, 0.7], [0.78, 0.6, 0.12], [0.42, 0.3, 0.6]]; // Blüten: rosa, weiß, gelb, violett
// Form, Maße und Blüte eines Buschs aus seiner Lage; kahl = Laubstrauch im Winter
function buschForm(x, z, r, h, kahl) {
  const u = hash01(Math.round(x * 2), Math.round(z * 2), 77), i = u < 0.38 ? 0 : u < 0.66 ? 1 : u < 0.86 ? 2 : 3, f = BUSCH_F[i], v = (u * 37) % 1; r = Math.max(0.45, r * 1.05) * f.r; h = clamp(h, 0.6, 2.8) * f.h;
  return { ...f, m: [r, h], kahl: kahl && i !== 3, bl: i < 3 && v < 0.3 ? BUSCH_BL[Math.floor(v / 0.3 * 4) & 3] : 0 };
}
// Blütenstände auf der Hülle: kleine Büschel in Blütenfarbe
function gruenBluete(B, x, y, z, r, h, f, s) {
  const n = Math.min(26, Math.round(8 + r * h * 9)), E = [];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + s * 6, t = 0.3 + ((i * 0.37 + s) % 1) * 0.66, R = f.nah; let k = 1; while (k < 4 && R[k][1] < t) k++; const q = r * lerp(R[k - 1][0], R[k][0], clamp((t - R[k - 1][1]) / (R[k][1] - R[k - 1][1]), 0, 1)) * 1.1 + 0.06, c = Math.cos(a), d = Math.sin(a); E[0] = B.v(x + c * q, y + h * t, z + d * q, c, 0.5, d, f.bl, 1, 0, 0, 0); E[1] = B.v(x + c * q, y + h * t + 0.05, z + d * q, c, 0.5, d, f.bl, 1, 0, 0, 0); B.bueschel(E[0], E[1], 0.5, (i * 0.61 + s) % 1, 0.75); B.bueschel(E[0], E[1], 0.3, (i * 0.27 + s) % 1, 0.6); }
}
// ---------- kahles Gezweig im Winter ----------
const ZWEIG_F = [[0.075, 0.055, 0.04], [0.1, 0.07, 0.045], [0.06, 0.05, 0.045]];
// Zweig als dreikantiger Stab von a nach b, oben etwas Schnee
function gruenZweig(B, a, b, r0, r1, F, k = 1, snow = 0.25) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, D = d.map((v) => v / l), e = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [e[1] * D[2] - e[2] * D[1], e[2] * D[0] - e[0] * D[2], e[0] * D[1] - e[1] * D[0]]; const m = Math.hypot(...u) || 1; u = u.map((v) => v / m); const w = [D[1] * u[2] - D[2] * u[1], D[2] * u[0] - D[0] * u[2], D[0] * u[1] - D[1] * u[0]], R = [[], []];
  for (const [j, p, r] of [[0, a, r0], [1, b, r1]]) for (let i = 0; i < 3; i++) { const t = i * 2.0944 + 0.52, c = Math.cos(t), s = Math.sin(t), n = [0, 1, 2].map((q) => u[q] * c + w[q] * s); R[j].push(B.v(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, ...n, F, k, n[1] > 0.3 ? snow : 0, 0, 0)); }
  for (let i = 0; i < 3; i++) { const i2 = (i + 1) % 3; B.q(R[0][i], R[0][i2], R[1][i2], R[1][i]); }
}
// Strauch ohne Laub: Ruten aus einem Stock, nach außen geneigt. stufe 0 fern, 1 Handy, 2 nah
function gruenKahl(B, x, y, z, r, h, s, stufe) {
  const n = stufe ? 9 + Math.round(r * 5) : 6, F = ZWEIG_F[Math.floor(s * 3) % 3], d = stufe ? 0.011 + r * 0.004 : 0.028;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + s * 6, u = Math.sqrt((i + 0.6) / n), g = hash01(i, Math.round(s * 999), 5), hh = h * (1.02 - u * u * 0.38) * (0.85 + g * 0.25), c = Math.cos(a), t = Math.sin(a), P = (v, q = 0) => [x + c * r * u * v - t * q, y + hh * (1 - (1 - v) ** 1.5), z + t * r * u * v + c * q];
    const M = P(0.5), E = P(1); E[1] = y + hh; if (!stufe) { gruenZweig(B, P(0.08), E, d, d * 0.35, F, 1.1); continue; }
    gruenZweig(B, P(0.08), M, d, d * 0.72, F, 0.9); gruenZweig(B, M, E, d * 0.72, d * 0.25, F, 1.1);
    for (let j = 0; j < (stufe > 1 ? 5 : 3); j++) { const v = 0.4 + j * 0.12, A = P(v), q = (j & 1 ? 1 : -1) * r * (0.24 + 0.14 * ((g * 7 + j * 0.3) % 1)); gruenZweig(B, A, [A[0] - t * q + c * r * 0.12, A[1] + h * (0.15 + 0.1 * ((g * 5 + j * 0.4) % 1)), A[2] + c * q + t * r * 0.12], d * 0.5, d * 0.2, F, 1.2); }
  }
}
// Krone ohne Laub: Leitast, daran Äste, Zweige und (stufe 2) Reiser; (x, y, z) = Fuß, st = Höhe des untersten Asts
function gruenKrone(B, x, y, z, st, h, r, s, stufe) {
  const F = ZWEIG_F[Math.floor(s * 3) % 3], d = 0.03 + r * 0.022, n = stufe ? 9 + Math.round(r * 2) : 7, T = (v) => [x + Math.sin(v * 3 + s * 9) * 0.05 * r, y + v, z + Math.cos(v * 2.6 + s * 7) * 0.05 * r];
  const S = [st * 0.9, st + (h - st) * 0.4, st + (h - st) * 0.72, h]; for (let i = 0; i < 3; i++) gruenZweig(B, T(S[i]), T(S[i + 1]), d * [1.25, 0.85, 0.5][i], d * [0.85, 0.5, 0.14][i], F, 0.95);
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + s * 6, g = hash01(i, Math.round(s * 999), 9), L = r * (1.02 - Math.abs(t - 0.28) * 0.85) * (0.85 + g * 0.3), A = T(st + (h - st) * t * 0.82), c = Math.cos(a), e = Math.sin(a), hb = Math.min(h - A[1] + y, (h - st) * (0.2 + 0.2 * t) + L * 0.35), q = d * (0.62 - t * 0.3);
    const P = (v, w = 0) => [A[0] + c * L * v - e * w, A[1] + hb * (v * 0.75 + v * v * 0.25), A[2] + e * L * v + c * w]; gruenZweig(B, A, P(0.5), q, q * 0.65, F, 1); gruenZweig(B, P(0.5), P(1), q * 0.65, q * 0.2, F, 1.1); if (!stufe) continue;
    for (let j = 0; j < 5; j++) {
      const v = 0.32 + j * 0.14, b = P(v), w = (j & 1 ? 1 : -1) * L * (0.42 - j * 0.04), o = [b[0] - e * w + c * L * 0.24, b[1] + hb * (0.22 + 0.16 * ((g * 9 + j * 0.3) % 1)), b[2] + c * w + e * L * 0.24]; gruenZweig(B, b, o, q * 0.42, q * 0.14, F, 1.15); if (stufe < 2) continue;
      for (let m = 0; m < 3; m++) { const f = 0.4 + m * 0.25, p = [0, 1, 2].map((i2) => lerp(b[i2], o[i2], f)), k = (m & 1 ? 1 : -1) * L * 0.15; gruenZweig(B, p, [p[0] + c * (k + L * 0.07) - e * L * 0.06, p[1] + L * 0.14, p[2] + e * (k + L * 0.07) + c * L * 0.06], q * 0.2, q * 0.08, F, 1.25, 0.15); }
    }
  }
}
const GRUEN_S = 32; // Kachel der nahen Hecken in Metern (Teiler von 256)
// Querschnitt der nahen Hecke: quer (Teil der Breite), Höhe (Teil), Normale quer und hoch
const HECKE_Q = [[-0.48, 0, -1, 0], [-0.54, 0.28, -1, 0], [-0.54, 0.56, -1, 0.06], [-0.5, 0.82, -0.9, 0.4], [-0.36, 0.98, -0.5, 0.85], [0, 1.02, 0, 1], [0.36, 0.98, 0.5, 0.85], [0.5, 0.82, 0.9, 0.4], [0.54, 0.56, 1, 0.06], [0.54, 0.28, 1, 0], [0.48, 0, 1, 0]];
// Buckel im Laub, 0…1, aus der Weltlage: benachbarte Hecken gehen ohne Absatz ineinander über
const gruenBuckel = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 4.1 + 1.4 * Math.sin(z * 2.7 + y * 2.1)) * Math.sin(z * 4.6 + y * 2.3 + 1.2 * Math.sin(x * 2.3 - y * 1.7));
// geparktes Auto, sparsam (rund 150 Dreiecke): Lack wird je Auto eingefärbt; Fenster, Räder und Lichter fest
// Netzbauer für Hecken und Büsche (Attribute wie TB in models.js)
class Gruen {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.f = []; this.i = []; this.ib = []; } // ib: Blattbüschel, im Netz hinter der Hülle
  v(x, y, z, nx, ny, nz, F, k, snow, fu, fv) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.c.push(F[0] * k, F[1] * k, F[2] * k); this.s.push(snow); this.f.push(fu % 64, fv % 64, 2); return this.p.length / 3 - 1; }
  // kleines Blattbüschel zwischen den Eckpunkten a und b (Anteil f): schräge Fläche, deren Rand der Shader nach dem Blattmuster
  // ausschneidet (aFol.z = 3, aFol.xy = Lage −1…1). Farbe und Schnee wie die Hülle dort, damit es mit ihr verschmilzt
  bueschel(a, b, f, s, gr = 1) {
    const p = this.p, n = this.n, c = this.c, m = (A, i) => A[a * 3 + i] * (1 - f) + A[b * 3 + i] * f, nx = m(n, 0), ny = m(n, 1), nz = m(n, 2), w = s * 6.283, g = (0.08 + 0.06 * ((s * 13.7) % 1)) * gr;
    const l = Math.hypot(nx, nz), tx = l > 0.2 ? -nz / l : 1, tz = l > 0.2 ? nx / l : 0, ux = -ny * tz, uy = nz * -tx + nx * tz, uz = ny * tx, ca = Math.cos(w), sa = Math.sin(w), k = 0.82 + 0.36 * ((s * 29.3) % 1), q = [];
    const vx = tx * ca + ux * sa, vy = uy * sa, vz = tz * ca + uz * sa, wx = -tx * sa + ux * ca, wy = uy * ca, wz = -tz * sa + uz * ca, F = [m(c, 0), m(c, 1), m(c, 2)], sn = this.s[a] * (1 - f) + this.s[b] * f;
    for (const [e, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = (0.25 + d * 0.55) * g; const i = this.v(m(p, 0) + (vx * e + wx * d * 0.8) * g + nx * o, m(p, 1) + (vy * e + wy * d * 0.8) * g + ny * o, m(p, 2) + (vz * e + wz * d * 0.8) * g + nz * o, nx, ny, nz, F, k * (d > 0 ? 1.1 : 0.85), sn, 0, 0); this.f[i * 3] = e; this.f[i * 3 + 1] = d; this.f[i * 3 + 2] = 3; q.push(i); }
    this.ib.push(q[0], q[1], q[2], q[0], q[2], q[3], q[3], q[2], q[1], q[3], q[1], q[0]);
  }
  // Stirnseite eines Querschnitts in waagrechten Streifen (als Fächer zöge sich der Schnee von oben keilförmig herunter)
  kappe(R, um) { for (let k = 0, m = R.length - 1; k < m - 1; k++, m--) { const Q = [R[k], R[k + 1], R[m - 1], R[m]]; if (um) Q.reverse(); if (k + 1 === m - 1) this.t(Q[0], Q[1], Q[3]); else this.q(...Q); } }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(this.s, 1)); g.setAttribute('aFol', new THREE.Float32BufferAttribute(this.f, 3));
    const ix = this.ib.length ? this.i.concat(this.ib) : this.i; if (this.ib.length) g.userData.huelle = this.i.length;
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g;
  }
}
