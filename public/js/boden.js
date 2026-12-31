'use strict';
// Boden und Grün der Orte nach dem Luftbild (Karten mit M.bodenV, Datei data/maps/<id>.boden aus tools/maps/boden.js): Asphalt,
// Pflaster, Gehwege, Höfe, Rasen und Beete im Raster von 0,5 m, dazu einzelne Bäume, Hecken und Büsche. Nur Bild: Die Simulation
// kennt nichts davon, und gespeichert wird auch nichts.
// Aus der Nähe zeichnet der Geländeshader die Beläge (ORT_GLSL): Er liest sie aus einem Fenster von 1024 × 1024 m um die Kamera
// (uOrt), das kachelweise mitwandert (S3.ortStep). Weiter weg reicht die grobe Fassung (4 m) in der Bodentextur (osmLayer).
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
    const nB = bx.length, art = new Uint8Array(nB);
    // Nadelbaum: dunkel und deutlich höher als breit; sonst Laubbaum
    for (let i = 0; i < nB; i++) art[i] = (bf[i] === 3 || bf[i] === 5) && bh[i] > br[i] * 3.5 && bh[i] > 7 || bf[i] && bh[i] > br[i] * 6 && bh[i] > 9 ? 0 : 3;
    M.gruen = { n: nB, x: Float32Array.from(bx), z: Float32Array.from(bz), h: Float32Array.from(bh), r: Float32Array.from(br), f: Uint8Array.from(bf), art, tile, autos };
  },
  // eine Kachel entpacken (Beschreibung des Bitstroms in tools/maps/boden.js): Klassen je Zelle in T (n × n)
  bodenKachel(D, at, n, T) {
    let p = at[0], v = 0, b = 0;
    const bit = () => { if (!b) { v = D[p++]; b = 8; } return v >> --b & 1; };
    const eg = () => { let z = 0; while (!bit()) if (++z > 24) return 1e9; let r = 1; for (let i = z + 3; i > 0; i--) r = r << 1 | bit(); return r - 8; };
    let lauf = eg();
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const l = i ? T[k - 1] : j ? T[k - n] : 0, o = j ? T[k - n] : l, s = i && j ? T[k - n - 1] : o, q = s === l ? o : l;
      if (lauf > 0) { lauf--; T[k] = q; continue; }
      const a = q === l ? o : l; T[k] = a !== q && bit() ? a : bit() << 3 | bit() << 2 | bit() << 1 | bit();
      lauf = eg();
    }
    return T;
  },
  // Klasse des Bodens an (x, z), 0 = nicht erfasst (die zuletzt gelesenen Kacheln bleiben im Speicher)
  bodenAt(M, x, z) {
    const B = M && M.boden; if (!B) return 0;
    const i = Math.floor(x / ORT.kachel), j = Math.floor(z / ORT.kachel), k = j * 256 + i;
    const C = B.lese || (B.lese = new Map()); let T = C.get(k);
    if (T === undefined) { const at = B.fein.get(k); T = at ? this.bodenKachel(B.D, at, ORT.n, new Uint8Array(ORT.n * ORT.n)) : null; if (C.size > 40) C.delete(C.keys().next().value); C.set(k, T); }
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
    float n1 = oNoise(p * 0.55), n2 = oNoise(p * 3.1), fein = 1.0 - smoothstep(0.02, 0.12, fw), n3 = fein > 0.0 ? oHash(p * 26.0) - 0.5 : 0.0;
    vec3 c = vec3(0.0);
    if (A.x > 0.01) { // Asphalt: grau, ausgebleicht, mit Flicken und Rissen
      vec3 a = mix(vec3(0.168, 0.171, 0.176), vec3(0.214, 0.216, 0.218), clamp(tn5 * 0.6 + n1 * 0.4, 0.0, 1.0)) * (0.96 + 0.08 * n2 + 0.16 * n3 * fein);
      vec2 fl = floor(p / vec2(7.0, 5.0)); float fh = oHash(fl); vec2 fp = (fract(p / vec2(7.0, 5.0)) - 0.5) * vec2(7.0, 5.0);
      if (fh > 0.8) a *= 1.0 - 0.13 * (1.0 - smoothstep(0.0, 0.1 + fw, max(abs(fp.x) - 0.8 - fh, abs(fp.y) - 2.6 + 2.0 * fh)));
      if (fein > 0.0 && A.x > 0.9) {
        // Kanaldeckel: gusseiserner Ring mit Betonfüllung, höchstens einer je 17 m, nur wo ringsum Gehwege und Höfe liegen
        vec2 kz = floor(p / 17.0), km = (kz + 0.2 + 0.6 * vec2(oHash(kz + 11.0), oHash(kz + 57.0))) * 17.0; float kd = distance(p, km);
        if (kd < 0.5) { vec4 ko = textureLod(uOrt, km / ${ORT.fenster}.0, 0.0); vec4 ku = textureLod(uOrt, km / ${ORT.fenster}.0, 5.0); if (ko.r > 0.9 && ko.g + ko.b + ko.a < 0.1 && ku.g + ku.b > 0.25) { float e = 0.01 + fw; vec3 de = mix(vec3(0.2, 0.19, 0.175), vec3(0.085), max(smoothstep(0.24, 0.24 + e, kd), step(kd, 0.05))); a = mix(a, de, (1.0 - smoothstep(0.33, 0.33 + e, kd)) * fein); } }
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
      float pf = smoothstep(0.24, 0.5, oNoise(p * 1.7 + 5.0) * 0.6 + n2 * 0.4), bl = fein * step(0.93, oHash(p * 5.0)) * pf;
      vec3 b = mix(vec3(0.1, 0.082, 0.05) * (0.8 + 0.4 * n2), mix(vec3(0.045, 0.085, 0.022), vec3(0.1, 0.15, 0.045), n1), pf);
      float bh = oHash(p * 5.0 + 91.0); c += mix(b, bh < 0.4 ? vec3(0.62, 0.42, 0.05) : bh < 0.7 ? vec3(0.55, 0.1, 0.12) : vec3(0.6, 0.55, 0.6), bl * 0.8) * B.y;
    }
    if (B.z > 0.01) { vec2 st = oStein(p, vec2(0.17, 0.17), fw); c += mix(vec3(0.275, 0.265, 0.245), vec3(0.345, 0.334, 0.312), clamp(n2 * 0.6 + st.y * 0.4, 0.0, 1.0)) * (1.0 - 0.24 * st.x) * B.z; } // Bordstein, Rinnen und Streifen aus Granitsteinen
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
    const gl = this.renderer.getContext(), st = this.renderer.state, until = performance.now() + 3, n = ORT.n;
    st.bindTexture(gl.TEXTURE_2D, W.gl);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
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
    const n = ORT.grob, F = winter ? ORT.winter : ORT.sommer, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), img = g.createImageData(n, n), T = new Uint8Array(n * n), D = img.data;
    for (const [q, at] of B.grob) {
      Maps.bodenKachel(B.D, at, n, T);
      for (let i = 0; i < n * n; i++) { const f = F[T[i]], o = i * 4; if (f) { D[o] = f[0]; D[o + 1] = f[1]; D[o + 2] = f[2]; D[o + 3] = 255; } else D[o + 3] = 0; }
      g.putImageData(img, 0, 0); const a = (q % 256) * ORT.kachel * k, b = Math.floor(q / 256) * ORT.kachel * k, s = ORT.kachel * k; x.drawImage(c, a, b, s, s);
    }
    freeCanvas(c);
  },
  // Lage, Größe und Farbe eines Ortsbaums (buildTrees). Maße der Modelle: Fichte 15,2 m hoch mit 3 m Radius, Laubbaum 12 m mit 3,7 m
  ortBaum(i, v, s, e, c) {
    const O = CURMAP.gruen, x = O.x[i], z = O.z[i], h = Math.max(2.6, O.h[i]), nadel = O.art[i] === 0, H = nadel ? 15.2 : 12, r = clamp(Math.max(O.r[i], h * 0.17), 0.9, h * (nadel ? 0.3 : 0.75)), h1 = hash01(i, 7, 3), h2 = hash01(i, 8, 5);
    e.set(0, h1 * 6.283, 0); v.set(x, th(this.G, x, z) - 0.2, z);
    s.set(r / (nadel ? 3 : 3.6) * (0.95 + h2 * 0.15), h / H, r / (nadel ? 3 : 3.6) * (1.1 - h2 * 0.15));
    const F = ORT.laub[nadel ? 3 : O.f[i]] || ORT.laub[0], j = 0.88 + h2 * 0.24; c.setRGB(F[0] * j * (0.94 + h1 * 0.12), F[1] * j, F[2] * j);
  },
  // Brücken über Donau, Bära und Kanäle (M.brueck): Fahrbahnplatte von Ufer zu Ufer mit Kappen, Geländer und Pfeilern.
  // Wo ein eigenes Modell steht (Beuron, gedeckte Brücke), keine
  bruecken() {
    if (this.brueckN) { this.drop(this.brueckN); this.brueckN = null; }
    this.brueckL = []; const M = CURMAP; if (!M || !M.brueck || !M.boden) return;
    const B = new GB(), haus = (this.G.village && this.G.village.decor || []).filter((d) => d.fh), be = 0xb3aea4, gel = 0x5d666c;
    for (const q of M.brueck) {
      let [x0, z0, x1, z1] = q.map((v) => v / 10); const w = q[4] / 10, art = q[5], l0 = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l0, uz = (z1 - z0) / l0; x0 -= ux * 5; z0 -= uz * 5; x1 += ux * 5; z1 += uz * 5;
      const L = l0 + 10, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (haus.some((d) => /br(ue)?cke|steg/.test(d.fh) && Math.hypot(d.x - cx, d.z - cz) < 30)) continue;
      const y0 = this.groundH(x0, z0) + 0.12, y1 = this.groundH(x1, z1) + 0.12, st = Math.atan2(y1 - y0, L), ry = -Math.atan2(uz, ux), W = w + (art ? 2.2 : 0.6), LL = Math.hypot(L, y1 - y0);
      const T = new THREE.Matrix4().makeTranslation(cx, (y0 + y1) / 2, cz).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, st, 'YXZ'))), kiste = (a, b, c, x, y, z, f) => B.add(new THREE.BoxGeometry(a, b, c), f, new THREE.Matrix4().multiplyMatrices(T, new THREE.Matrix4().makeTranslation(x, y + b / 2, z)));
      kiste(LL, 0.62, W, 0, -0.66, 0, be); kiste(LL + 0.4, 0.05, w, 0, -0.04, 0, art ? 0x74767a : 0x8f8674);
      for (const s of [-1, 1]) {
        if (art) kiste(LL, 0.16, 1.1, 0, -0.04, s * (w / 2 + 0.55), be);
        kiste(LL, 0.07, 0.07, 0, 1.05, s * (W / 2 - 0.12), gel); kiste(LL, 0.05, 0.05, 0, 0.58, s * (W / 2 - 0.12), gel);
        const n = Math.max(1, Math.round(LL / 2)); for (let i = 0; i <= n; i++) kiste(0.07, 1.05, 0.07, -LL / 2 + 0.05 + (LL - 0.1) * i / n, 0, s * (W / 2 - 0.12), gel);
      }
      if (art === 2) for (let v = -LL / 2 + 2; v < LL / 2 - 3; v += 6) kiste(3, 0.012, 0.13, v + 1.5, 0.01, 0, 0xe4e4de);
      const np = Math.floor((LL - 8) / 14); for (let i = 1; i <= np; i++) kiste(1.1, 5, W - 1, -LL / 2 + LL * i / (np + 1), -5.6, 0, 0xa09a8f);
      this.brueckL.push({ cx, cz, ux, uz, h: L / 2, b: W / 2, y0, y1 });
    }
    if (B.empty) return;
    const m = new THREE.Mesh(B.build(), this.matBody); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.brueckN = m; this.root.add(m);
  },
  // Höhe der Fahrbahn, wenn (x, z) auf einer Brücke liegt, sonst null
  brueckY(x, z) {
    for (const b of this.brueckL || []) { const dx = x - b.cx, dz = z - b.cz, u = dx * b.ux + dz * b.uz; if (Math.abs(u) < b.h && Math.abs(dz * b.ux - dx * b.uz) < b.b) return lerp(b.y0, b.y1, u / b.h / 2 + 0.5) + 0.02; }
    return null;
  },
  // geparkte Autos (Standplätze aus dem Luftbild): Instanzen in Reichweite, neu verteilt, wenn die Kamera 60 m weiter ist
  autoStep() {
    const O = CURMAP && CURMAP.gruen, R = O ? this.gruenR() * 0.8 : 0;
    if (!R) { if (this.autoN) { for (const m of this.autoN) this.drop(m); this.autoN = null; } return; }
    const p = this.camera.position, key = this.G.season + this.gruenVer, N = 500, NN = 60;
    if (!this.autoN || !this.autoN[0].parent) {
      const g = this.modelCache.parkauto || (this.modelCache.parkauto = makeParkAuto()), h = this.modelCache.parkautoNah || (this.modelCache.parkautoNah = makeParkAutoNah()); for (const q of [g.lack, g.rest, h.lack, h.rest]) q.shared = true;
      this.autoN = [g.lack, g.rest, h.lack, h.rest].map((geo, i) => { const m = new THREE.InstancedMesh(geo, this.matBody, i < 2 ? N : NN); m.frustumCulled = false; m.count = 0; m.castShadow = i % 2 === 0; m.receiveShadow = true; this.root.add(m); m.setColorAt(0, new THREE.Color(1, 1, 1)); return m; }); this.autoK = null;
    }
    const A = this.autoK; if (A && A.key === key && A.O === O && Math.hypot(A.x - p.x, A.y - p.y, A.z - p.z) < 60) return;
    this.autoK = { key, O, x: p.x, y: p.y, z: p.z };
    const L = [], [fl, fr, nl, nr] = this.autoN, m = this._m, q = this._q, e = this._e, v = this._v, s = this._s.set(1, 1, 1), c = this._c;
    for (const a of O.autos) { const d = Math.hypot(a[0] - p.x, a[1] - p.z); if (d < R && this.ortFrei(a[0], a[1])) L.push([d, a]); }
    L.sort((a, b) => a[0] - b[0]); const nah = Math.min(NN, L.filter((q) => q[0] < 130).length), n = Math.min(N, L.length - nah); // bis etwa 70 m das genaue Modell
    for (let j = 0; j < n + nah; j++) {
      const la = j < nah ? nl : fl, re = j < nah ? nr : fr, i = j < nah ? j : j - nah, [x, z, w, f] = L[j][1], hg = hash01(Math.round(x * 2), Math.round(z * 2), 76); s.set(0.93 + hg * 0.14, hg > 0.7 ? 1.12 : 0.97 + hg * 0.06, 0.98 + hg * 0.04); const um = hash01(Math.round(x * 2), Math.round(z * 2), 75) < 0.5 ? Math.PI : 0, dx = Math.cos(w) * 1.6, dz = Math.sin(w) * 1.6, y = this.groundH(x, z), ya = this.groundH(x + dx, z + dz), yb = this.groundH(x - dx, z - dz);
      e.set(0, -w + um, Math.atan2(um ? yb - ya : ya - yb, 3.2), 'YXZ'); q.setFromEuler(e); e.order = 'XYZ'; m.compose(v.set(x, (y * 2 + ya + yb) / 4 + 0.03, z), q, s); la.setMatrixAt(i, m); re.setMatrixAt(i, m);
      c.set(ORT.autos[f] || ORT.autos[2]); this.setInstCol(la, i, c.r, c.g, c.b);
    }
    this.flushInst(fl, n); this.flushInst(fr, n); this.flushInst(nl, nah); this.flushInst(nr, nah);
  },
  // Hecken und Büsche: je Kachel von 256 m ein Netz, in Reichweite der Kamera gebaut (Zeitscheiben), weiter weg freigegeben
  gruenR() { const Q = this.Q; return !Q.close || this.lowMem ? 0 : Q.std ? (this.isMobile() ? 550 : 900) : 450; },
  gruenStep() {
    const O = CURMAP && CURMAP.gruen, R = O ? this.gruenR() : 0, L = this.gruenT || (this.gruenT = new Map());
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
      if ((this.ortFrei && !this.ortFrei(x, z)) || !sportFrei(x, z)) continue;
      const F = winter ? (h1 < (J.i < nh ? 0.55 : 0.3) ? ORT.heckeWinter[0] : ORT.heckeWinter[1]) : ORT.hecke[Math.floor(h1 * ORT.hecke.length)];
      if (winter && J.i >= nh && F === ORT.heckeWinter[1] && q[2] < 1) continue; // kleine kahle Sträucher verschwinden im Schnee
      if (J.i < nh) this.heckeBau(B, q, F, h2); else this.buschBau(B, q, F, h1, h2);
      if ((J.i & 7) === 7 && performance.now() > until) { J.i++; return J.i >= n; }
    }
    return true;
  },
  heckeBau(B, [x, z, l, w, h, a], F, h2) {
    const dx = Math.cos(a), dz = Math.sin(a), n = Math.max(1, Math.round(l / 1.7)), P = [[-0.5, 0], [-0.54, 0.55], [-0.38, 1], [0.38, 1], [0.54, 0.55], [0.5, 0]], N = [[-1, 0.1], [-1, 0.25], [-0.5, 1], [0.5, 1], [1, 0.25], [1, 0.1]], K = [0.5, 0.85, 1.12, 1.12, 0.85, 0.5];
    h = Math.max(0.7, h); let alt = null;
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * l, cx = x + dx * u, cz = z + dz * u, y = this.groundH(cx, cz) - 0.08, R = [], ende = i === 0 || i === n ? 0.82 : 1;
      for (let k = 0; k < 6; k++) { const j = hash01(Math.round(cx * 7), Math.round(cz * 7) + k, 73) - 0.5, b = P[k][0] * w * ende * (1 + j * 0.24), t = P[k][1] * h * (ende < 1 ? 0.93 : 1) * (1 + j * 0.12); R.push(B.v(cx - dz * b, y + t, cz + dx * b, -dz * N[k][0], N[k][1], dx * N[k][0], F, K[k] * (0.94 + h2 * 0.12 + j * 0.16), k === 2 || k === 3 ? 0.85 : k === 1 || k === 4 ? 0.15 : 0, u + x, k === 2 || k === 3 ? P[k][0] * w : t)); }
      if (alt) for (let k = 0; k < 5; k++) B.q(alt[k], R[k], R[k + 1], alt[k + 1]);
      if (i === 0) for (let k = 1; k < 5; k++) B.t(R[0], R[k], R[k + 1]); if (i === n) for (let k = 1; k < 5; k++) B.t(R[0], R[k + 1], R[k]);
      alt = R;
    }
  },
  // Busch: Halbkugel mit Buckeln (6 Ecken, zwei Ringe und die Kuppe)
  buschBau(B, [x, z, r, h], F, h1, h2) {
    r = Math.max(0.45, r * 1.05); h = clamp(h, 0.6, 2.8); if (this.G.season === 'winter' && F === ORT.heckeWinter[1]) { r *= 0.72; h *= 0.8; }
    const y = this.groundH(x, z) - 0.08, n = 6, R = [[], []];
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = (i + k * 0.5) / n * 6.283 + h1 * 6, j = 0.85 + hash01(i, k, Math.round(x * 5) + 74) * 0.35, rr = r * (k ? 0.78 : 1) * j, ca = Math.cos(a), sa = Math.sin(a); R[k].push(B.v(x + ca * rr, y + (k ? h * 0.72 * j : h * 0.2), z + sa * rr, ca, k ? 0.9 : 0.1, sa, F, (k ? 0.98 : 0.6) * (0.9 + h2 * 0.2), k ? 0.75 : 0, ca * rr + sa * rr, k ? h * 0.8 + rr : h * 0.2)); }
    const o = B.v(x, y + h, z, 0, 1, 0, F, 1.12, 0.9, 0, h * 1.6);
    for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; B.t(R[0][i], R[1][i], R[0][i2]); B.t(R[0][i2], R[1][i], R[1][i2]); B.t(R[1][i], o, R[1][i2]); }
  },
});
// geparktes Auto, sparsam (rund 150 Dreiecke): Lack wird je Auto eingefärbt; Fenster, Räder und Lichter fest
function makeParkAuto() {
  const P = new GB(), B = new GB(), dk = 0x1a1c20, glas = 0x27313b;
  P.ext([[-2.05, 0.3], [2.0, 0.3], [2.08, 0.62], [1.95, 0.86], [0.95, 1.0], [-1.95, 1.04], [-2.1, 0.9]], 1.78, 0xffffff); P.box(1.6, 0.06, 1.4, -0.5, 1.5, 0, 0xffffff);
  B.ext([[0.95, 1.0], [0.28, 1.51], [-1.32, 1.51], [-1.88, 1.03]], 1.56, glas);
  for (const x of [-1.28, 1.3]) for (const s of [-1, 1]) hcyl(B, 0.33, 0.24, x, 0.33, s * 0.8, 0x141518, 'z', 8);
  B.box(4.12, 0.14, 1.7, 0, 0.2, 0, dk);
  for (const s of [-1, 1]) { B.box(0.06, 0.13, 0.36, 2.02, 0.66, s * 0.64, 0xe9e6d8); B.box(0.06, 0.15, 0.3, -2.06, 0.76, s * 0.68, 0xa51c1c); }
  return { lack: P.build(), rest: B.build() };
}
// dasselbe aus der Nähe: gewölbter Aufbau, Scheiben, Räder mit Felgen, Leuchten, Kennzeichen, Spiegel
function makeParkAutoNah() {
  const P = new GB(), B = new GB(), V = (R, G, c, f) => { // Haut über Querschnitte R[i] = [[x, y, z] …] (rundum geschlossen, Enden zu)
    const p = [], ix = [], m = R[0].length; for (const r of R) for (const q of r) p.push(...q);
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; ix.push(a, a + m, b, b, a + m, b + m); }
    for (let j = 1; j + 1 < m; j++) { ix.push(0, j, j + 1); const o = (R.length - 1) * m; ix.push(o, o + j + 1, o + j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); G.mt(f).round(g, c).mt(MT.PLAIN);
  };
  // Karosserie: [x, halbe Breite, Unterkante, Oberkante], hinten bis vorn
  V([[-2.1, 0.68, 0.42, 0.8], [-2.04, 0.8, 0.32, 0.95], [-1.75, 0.86, 0.27, 1.0], [-1, 0.88, 0.25, 0.97], [0.2, 0.885, 0.25, 0.94], [1, 0.87, 0.25, 0.92], [1.55, 0.86, 0.26, 0.87], [1.92, 0.81, 0.28, 0.79], [2.07, 0.7, 0.34, 0.67]].map(([x, w, u, o]) => {
    const h = [[0.8, u], [0.98, u + (o - u) * 0.2], [1, u + (o - u) * 0.6], [0.95, o - 0.06], [0.84, o]]; return [...h.map(([k, y]) => [x, y, -w * k]), [x, o + 0.025, 0], ...h.slice().reverse().map(([k, y]) => [x, y, w * k]), [x, u, 0]].reverse();
  }), P, 0xffffff, MT.LACK);
  // Dach mit Säulen, darin die Scheiben
  const D = [[-1.98, 0.98, 0.7], [-1.5, 1.36, 0.6], [-1.15, 1.44, 0.58], [-0.4, 1.475, 0.585], [0.15, 1.43, 0.58], [1.08, 0.93, 0.72]], T = (x) => { for (let i = 0; i + 1 < D.length; i++) if (x <= D[i + 1][0]) { const t = (x - D[i][0]) / (D[i + 1][0] - D[i][0]); return [lerp(D[i][1], D[i + 1][1], t), lerp(D[i][2], D[i + 1][2], t)]; } return [0.93, 0.7]; };
  V(D.map(([x, y, w]) => [[x, 0.9, -0.77], [x, y - 0.05, -w - 0.03], [x, y, -w + 0.08], [x, y + 0.02, 0], [x, y, w - 0.08], [x, y - 0.05, w + 0.03], [x, 0.9, 0.77]].map((q) => [q[0], Math.max(0.9, q[1]), q[2]]).reverse()), P, 0xffffff, MT.LACK);
  const gl = 0x1b232b, fl = (a, b, c, d, f, m = MT.LACK) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); B.mt(m).add(g, f).mt(MT.PLAIN); };
  for (const s of [-1, 1]) {
    const seite = (x0, x1) => { const n = 3, o = (x) => T(x)[0] - 0.1, z = (y, x) => { const [h, w] = T(x); return s * (lerp(0.77, w + 0.03, (y - 0.9) / Math.max(0.05, h - 0.95)) + 0.012); }; for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n), ya = Math.max(0.985, o(a)), yb = Math.max(0.985, o(b)), q = [[a, 0.98, z(0.98, a)], [b, 0.98, z(0.98, b)], [b, yb, z(yb, b)], [a, ya, z(ya, a)]]; if (s < 0) q.reverse(); fl(...q, gl); } };
    seite(-1.62, -0.98); seite(-0.93, -0.12); seite(-0.05, 0.86);
    for (const x of [-1.28, 1.3]) { hcyl(B, 0.37, 0.05, x, 0.35, s * 0.865, 0x101113, 'z', 14); hcyl(B, 0.31, 0.2, x, 0.31, s * 0.8, 0x17181a, 'z', 14); hcyl(B, 0.2, 0.02, x, 0.31, s * 0.905, 0x9a9ea2, 'z', 10); hcyl(B, 0.06, 0.03, x, 0.31, s * 0.91, 0x3a3d40, 'z', 6); }
    P.mt(MT.LACK).box(0.14, 0.12, 0.17, 0.72, 0.95, s * 0.9, 0xffffff).mt(MT.PLAIN);
    B.box(0.16, 0.14, 0.32, 1.95, 0.56, s * 0.58, 0xdfe3e4, -s * 0.35); B.box(0.1, 0.26, 0.2, -2.02, 0.66, s * 0.68, 0x8f1a18, s * 0.3); B.box(0.16, 0.025, 0.02, -0.75, 0.8, s * 0.885, 0x2a2c2f); B.box(0.16, 0.025, 0.02, 0.1, 0.79, s * 0.885, 0x2a2c2f);
  }
  { const v = (x, y, w, d) => [[x, y, -w], [x, y, w]].map((q) => [q[0] + d[0], q[1] + d[1], q[2]]), a = v(1.0, 0.98, 0.63, [0.02, 0.025]), b = v(0.24, 1.385, 0.53, [0.02, 0.025]); fl(a[1], a[0], b[0], b[1], gl); const c = v(-1.92, 1.03, 0.62, [-0.02, 0.02]), e = v(-1.56, 1.315, 0.53, [-0.02, 0.02]); fl(c[0], c[1], e[1], e[0], gl); }
  B.box(3.6, 0.12, 1.6, 0, 0.18, 0, 0x141518); B.box(0.1, 0.12, 1.1, 2.0, 0.34, 0, 0x17191b); B.box(0.1, 0.09, 0.9, -2.05, 0.36, 0, 0x1b1d20);
  B.box(0.03, 0.11, 0.5, 2.085, 0.42, 0, 0xe9e9e4); B.box(0.03, 0.11, 0.5, -2.105, 0.56, 0, 0xe9e9e4);
  return { lack: P.build(), rest: B.build() };
}
// Netzbauer für Hecken und Büsche (Attribute wie TB in models.js)
class Gruen {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.f = []; this.i = []; }
  v(x, y, z, nx, ny, nz, F, k, snow, fu, fv) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.c.push(F[0] * k, F[1] * k, F[2] * k); this.s.push(snow); this.f.push(fu % 64, fv % 64, 2); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(this.s, 1)); g.setAttribute('aFol', new THREE.Float32BufferAttribute(this.f, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
}
