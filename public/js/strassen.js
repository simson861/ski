'use strict';
// Straßen aus der Nähe: Bordsteine (echte Kanten) sowie Schachtdeckel, Straßenabläufe, Linien, Risse, Flicken und Schmutz (im Shader).
// Nichts davon ist vermessen, alles entsteht aus den Straßen der Karte und Zufallswerten je Ort. Nur Bild: nichts wird gespeichert,
// die Simulation kennt nichts davon.
// Der Shader muss wissen, wo die Fahrbahn verläuft: Ein Raster von 2 m um die Kamera (uStr, mitwandernd wie uOrt) nennt je Zelle den
// Straßenabschnitt [Anfang x, z, Richtung + 8 × (Art + 8 × Nummer), Länge seit Anfang in cm + 36000 × halbe Breite in dm]. Daraus
// rechnet er Lage quer (u) und längs (v) auf den Millimeter genau, ohne dass die Textur fein sein muss.
const STRASSE = { zelle: 2, n: 512, kachel: 128, rand: 0.09, tief: 0.025, gerade: 0.16 }; // rand, tief: Höhe des Bordsteins, abgesenkt vor Einfahrten; gerade: so weit darf er von der gemessenen Linie abweichen (m)
// Gemeinsam für Geländeshader (Orte, boden.js) und Straßenband (außerorts, scene.js). Rauschen, Zufallswerte und Netzrisse kommen aus
// einer kleinen Textur (uStrN, strRauschen): Als Rechnung im Shader kostete die Funktion jeden Geländepunkt Zeit, auch fern der Straßen
const STRASSE_GLSL = `
  uniform sampler2D uStrN;
  float sH(vec2 p) { return texelFetch(uStrN, ivec2(floor(p)) & 255, 0).b; } // Zufall je Zelle
  float sN(vec2 p) { return textureLod(uStrN, p / 32.0, 0.0).r; }            // weiches Rauschen, Zelle = 1
  float sLin(float d, float w, float fw) { return (1.0 - smoothstep(w * 0.5, w * 0.5 + fw, abs(d))) * clamp(w / fw, 0.0, 1.0); }
  // a Farbe des Asphalts, u quer, v längs, hw halbe Breite, kind Art (1 Nebenstraße … 4 Bundesstraße), id Nummer, ort 1 = mit Kanal
  vec3 strasse(vec3 a, float u, float v, float hw, float kind, float id, vec2 p, float fw, float ort) {
    float au = abs(u), fern = 1.0 - smoothstep(0.1, 0.35, fw), fein = 1.0 - smoothstep(0.02, 0.09, fw); if (au > hw + 1.5) return a;
    float gr = sN(p * 0.021 + id), zu = clamp(gr * 1.5 - 0.3 + (sH(vec2(id, 3.0)) - 0.5) * 0.5, 0.0, 1.0) * (kind > 2.5 ? 0.55 : 1.0); // Zustand: 0 gut … 1 schlecht
    a *= 1.0 + (sH(vec2(id, 9.0)) - 0.5) * 0.16; // jede Straße anders alt
    float sp = smoothstep(0.55, 0.0, abs(au - hw * 0.48)); a *= 1.0 - sp * (kind > 2.5 ? 0.1 : 0.05); // Rollspuren
    if (sp > 0.0) a *= 1.0 - 0.1 * sp * smoothstep(0.5, 0.8, sN(vec2(u * 2.0, v * 0.16 + id)));
    if (fern <= 0.0) return a;
    float w1 = sN(vec2(v * 0.45, id + 1.0)) - 0.5, w2 = sN(vec2(v * 2.6, id + 5.0)) - 0.5, w3 = sN(vec2(u * 0.9, floor(v / 9.0) + 500.0)) - 0.5, w4 = sN(vec2(u * 4.0, floor(v / 9.0))) - 0.5;
    vec3 teer = vec3(0.052, 0.052, 0.055), neu = a * 0.66;
    // Aufgrabungen: lange Gräben längs, schmale quer zu den Häusern, kleine Flicken; Rand mit Teer vergossen
    float fl = 0.0, fr = 0.0; vec2 c; float h, d;
    c = vec2(floor(v / 31.0), id + 20.0); h = sH(c); if (h < 0.18 + 0.4 * zu) { d = max(abs(mod(v, 31.0) - 15.5) - 4.0 - 10.0 * sH(c + 0.5 + 40.0), abs(u - (sH(c + 60.0) - 0.5) * hw * 1.1) - 0.45 - 0.3 * h); fl = max(fl, 1.0 - smoothstep(0.0, 0.02 + fw, d)); fr = max(fr, sLin(d, 0.05, fw)); }
    c = vec2(floor(v / 23.0), id + 80.0); h = sH(c); if (h < 0.16 + 0.3 * zu) { d = max(abs(mod(v, 23.0) - 5.0 - 13.0 * sH(c + 30.0)) - 0.35 - 0.5 * h, h < 0.2 ? -1.0 : (h < 0.3 ? -u : u) - 0.15); fl = max(fl, (1.0 - smoothstep(0.0, 0.02 + fw, d)) * 0.8); fr = max(fr, sLin(d, 0.05, fw)); }
    c = vec2(floor(v / 9.0), floor(u / 2.2) + id * 7.0 + 130.0); h = sH(c); if (h < 0.05 + 0.13 * zu) { vec2 q = vec2(mod(v, 9.0) - 2.5 - 4.0 * sH(c + 17.0), mod(u, 2.2) - 1.1); d = max(abs(q.x) - 0.35 - 7.0 * h, abs(q.y) - 0.3 - 2.0 * h) + w2 * 0.06; fl = max(fl, (1.0 - smoothstep(0.0, 0.02 + fw, d)) * 0.9); fr = max(fr, sLin(d, 0.035, fw)); }
    if (fl > 0.0) a = mix(a, neu * (0.92 + 0.16 * sN(p * 9.0)), fl * 0.8 * fern);
    // Risse: Naht in der Mitte, Querrisse alle 7–20 m, Netzrisse an schlechten Stellen; teils offen, teils vergossen
    float ri = 0.0, te = fr * 0.85, n9 = smoothstep(0.42, 0.55, sN(vec2(v * 0.11, id + 31.0)));
    d = u - w1 * 0.3 - w2 * 0.06; h = step(0.5, sH(vec2(id, 51.0))); te = max(te, h * n9 * sLin(d, 0.055, fw)); ri = max(ri, (1.0 - h) * n9 * sLin(d, 0.014, fw));
    c = vec2(floor(v / 9.0), id + 170.0); h = sH(c); if (h < 0.14 + 0.66 * zu) { d = mod(v, 9.0) - 2.0 - 5.0 * sH(c + 21.0) - w3 * 1.6 - w4 * 0.3; float halb = h < 0.12 ? 1.0 : smoothstep(-0.2, 0.0, (sH(c + 77.0) < 0.5 ? u : -u) + hw * 0.4); if (sH(c + 41.0) < 0.45) te = max(te, halb * sLin(d, 0.06, fw)); else ri = max(ri, halb * sLin(d, 0.016, fw)); }
    float ne = fein > 0.0 && zu > 0.17 ? smoothstep(0.56, 0.78, zu * 0.62 + sN(p * 0.31 + 7.0) * 0.45) * (1.0 - fl) : 0.0;
    if (ne > 0.02 && fein > 0.0) { vec2 q = vec2(u, v * 0.75) * 2.6 + 0.5 * vec2(w2, w4); float nd = textureLod(uStrN, q / 16.0, 0.0).g * 0.5 / 2.6, br = 0.005 * sN(p * 3.0); ri = max(ri, smoothstep(0.0, 0.6, ne) * smoothstep(0.3, 0.6, sN(p * 1.1 + 40.0)) * 0.75 * (1.0 - smoothstep(br, br + 0.003 + fw * 0.8, nd)) * clamp(0.009 / fw, 0.0, 1.0)); }
    a = mix(a, a * 0.36, ri * fern * 0.9); a = mix(a, teer, te * fern * 0.8);
    // Schlaglöcher und abgeplatzte Stellen: hellerer, rauer Grund mit dunklem Rand
    c = vec2(floor(v / 13.0), id + 210.0); h = sH(c); if (zu > 0.45 && h < 0.3) { vec2 q = vec2(mod(v, 13.0) - 3.0 - 7.0 * sH(c + 13.0), u - (sH(c + 29.0) < 0.5 ? -1.0 : 1.0) * hw * 0.55); d = length(q * vec2(1.0, 1.4)) - 0.14 - h * 0.6 + (sN(p * 5.0) - 0.5) * 0.25; a = mix(a, mix(vec3(0.1), vec3(0.19, 0.18, 0.165) * (0.7 + 0.6 * sN(p * 24.0)), smoothstep(0.0, -0.07, d)), 1.0 - smoothstep(0.0, 0.03 + fw, d)); }
    // Linien: gestrichelte Mitte auf Landes- und Bundesstraßen, Wartelinie an der Einmündung (Art 5 und 6); abgefahren
    float li = 0.0;
    if (kind > 2.5 && kind < 4.5) li = sLin(u, 0.12, fw) * step(mod(v, 9.0), 4.0);
    else if (kind > 4.5) { float vv = v - 360.0 * floor(v / 360.0 + 0.5), uu = kind < 5.5 ? u : -u; li = step(abs(vv), 0.25) * step(0.12, uu) * step(uu, hw - 0.3) * step(mod(uu - 0.12, 0.75), 0.5) * clamp(0.5 / fw, 0.0, 1.0); }
    if (li > 0.0) { li *= 1.0 - 0.75 * max(ri, te); li *= mix(0.9, smoothstep(0.22, 0.42, sN(p * 13.0) * 0.6 + sN(p * 1.3) * 0.5), fein); a = mix(a, vec3(0.6, 0.6, 0.575), li * 0.9); }
    if (ort > 0.5 && fein > 0.0) {
      // Schachtdeckel: Gussring mit Betonfüllung oder ganz aus Guss mit Noppen, im frischeren Asphaltkragen; dazu kleine Wasserkappen
      c = vec2(floor(v / 37.0), id + 250.0); h = sH(c); if (h < 0.5) {
        vec2 q = vec2(mod(v, 37.0) - 6.0 - 25.0 * sH(c + 9.0), u - (h - 0.25) * hw * 1.5) * 1.17; float kd = length(q), e = 0.006 + fw;
        a = mix(a, neu, (1.0 - smoothstep(0.42, 0.42 + e, kd)) * 0.55); a = mix(a, teer, sLin(kd - 0.42, 0.02, fw) * 0.5);
        if (kd < 0.5) { vec2 g = abs(fract(q * 14.0) - 0.5); float nop = smoothstep(0.38, 0.28, max(g.x, g.y)) * (1.0 - smoothstep(0.008, 0.03, fw)); vec3 gu = vec3(0.125, 0.112, 0.1) * (1.0 + 0.7 * nop), be = vec3(0.29, 0.28, 0.255) * (0.9 + 0.2 * sN(p * 30.0));
          vec3 de = sH(c + 3.0) < 0.55 ? mix(be, gu, max(smoothstep(0.235, 0.235 + e, kd), 1.0 - smoothstep(0.05, 0.05 + e, kd))) : gu; de = mix(de, vec3(0.025), sLin(kd - 0.3, 0.014, fw)); de = mix(de, vec3(0.02), 1.0 - smoothstep(0.02, 0.02 + e, length(vec2(abs(q.x) - 0.17, q.y)))); a = mix(a, de, (1.0 - smoothstep(0.35, 0.35 + e, kd)) * fein); } }
      c = vec2(floor(v / 29.0), id + 290.0); h = sH(c); if (h < 0.4) { float kd = length(vec2(mod(v, 29.0) - 4.0 - 20.0 * sH(c + 5.0), u - (h < 0.2 ? -0.62 : 0.62) * hw) * vec2(0.8, 1.0)); a = mix(a, neu, (1.0 - smoothstep(0.2, 0.22 + fw, kd)) * 0.7 * fein); a = mix(a, mix(vec3(0.045), vec3(0.12, 0.11, 0.1), 1.0 - smoothstep(0.065, 0.07 + fw, kd)), (1.0 - smoothstep(0.09, 0.095 + fw, kd)) * fein); }
      // Straßenablauf am Rand: Rost mit Schlitzen
      c = vec2(floor(v / 26.0), id + 330.0); h = sH(c); { vec2 q = vec2(mod(v, 26.0) - 5.0 - 16.0 * h, (h < 0.5 ? u : -u) - hw + 0.34); float r = max(abs(q.x) - 0.25, abs(q.y) - 0.17); if (r < 0.06) { float sl = smoothstep(0.1, 0.2, abs(fract(q.x * 10.0) - 0.5)); vec3 ro = mix(vec3(0.02), vec3(0.14, 0.135, 0.13), mix(sl, 0.55, smoothstep(0.012, 0.04, fw))); ro = mix(ro, vec3(0.14, 0.135, 0.13), max(smoothstep(-0.03, -0.025, r), sLin(q.y, 0.03, fw))); a = mix(a, ro, (1.0 - smoothstep(0.0, 0.006 + fw, r)) * fein); } }
    }
    // Schmutz: Staub und Laubreste am Rand, Ölflecken in der Spurmitte, Wasserfahnen
    if (au > hw - 0.9) { float n5 = sN(p * 1.7 + 11.0), n6 = sN(p * 7.0), sm = smoothstep(hw - 0.85, hw - 0.1, au) * (0.35 + 0.65 * n5);
    a = mix(a, vec3(0.205, 0.18, 0.145) * (0.7 + 0.5 * n6), sm * 0.55 * fern);
    vec2 lz = floor(p * 9.0), lq = fract(p * 9.0) - 0.5; h = sH(lz); float lw = h * 40.0; if (fein > 0.0 && h > 0.93 - 0.12 * n5) a = mix(a, mix(vec3(0.15, 0.085, 0.03), vec3(0.2, 0.15, 0.04), sH(lz + 5.0)) * 0.8, fein * smoothstep(hw - 0.6, hw - 0.2, au) * (1.0 - smoothstep(0.2, 0.26, length(vec2(lq.x * cos(lw) + lq.y * sin(lw), (lq.y * cos(lw) - lq.x * sin(lw)) * 1.9)))) * 0.85); } // einzelne Blätter
    c = vec2(floor(v / 5.0), id + 370.0); h = sH(c); if (h < 0.3) { float n6 = sN(p * 7.0); d = length(vec2(mod(v, 5.0) - 1.2 - 2.6 * sH(c + 7.0), (u - (h < 0.15 ? -0.5 : 0.5) * hw) * 1.3)) - 0.1 - h * 0.7; a *= 1.0 - 0.34 * fern * (1.0 - smoothstep(-0.12, 0.1, d + (n6 - 0.5) * 0.2)); }
    return a * (1.0 - 0.13 * smoothstep(0.5, 0.75, gr));
  }`;

Object.assign(S3, {
  // 256 × 256, wiederholt sich: r weiches Rauschen (Zellen zu 8 Punkten), g Abstand zur Grenze unregelmäßiger Vielecke (Zellen zu 16 Punkten), b Zufall je Punkt
  strRauschen() {
    const n = 256, D = new Uint8Array(n * n * 4), H = new Float64Array(1024), PX = new Float64Array(256), PZ = new Float64Array(256); // Zufall je Zelle vorab
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) H[y * 32 + x] = hash01(x, y, 500);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { PX[y * 16 + x] = 0.7 * hash01(x, y, 501); PZ[y * 16 + x] = 0.7 * hash01(x, y, 502); }
    const A = new Float64Array(9), S = new Float64Array(9), T = new Float64Array(9); // die neun nächsten Punkte: Abstand², Lage zum Bildpunkt
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) {
      const x = (i + 0.5) / 8, y = (j + 0.5) / 8, a = Math.floor(x), b = Math.floor(y), u = (x - a) ** 2 * (3 - 2 * (x - a)), v = (y - b) ** 2 * (3 - 2 * (y - b)), a1 = (a + 1) & 31, b1 = (b + 1) & 31;
      D[o] = 255 * lerp(lerp(H[b * 32 + a], H[b * 32 + a1], u), lerp(H[b1 * 32 + a], H[b1 * 32 + a1], u), v);
      const q = x / 2, w = y / 2, c = Math.floor(q), d = Math.floor(w); A.fill(Infinity);
      for (let f = -2; f <= 2; f++) for (let e = -2; e <= 2; e++) {
        const z = ((d + f) & 15) * 16 + ((c + e) & 15), s = c + e + 0.15 + PX[z] - q, t = d + f + 0.15 + PZ[z] - w, r = s * s + t * t; if (r >= A[8]) continue;
        let k = 8; while (k > 0 && A[k - 1] > r) { A[k] = A[k - 1]; S[k] = S[k - 1]; T[k] = T[k - 1]; k--; } A[k] = r; S[k] = s; T[k] = t;
      }
      let m = 1; for (let k = 1; k < 9; k++) { const dx = S[k] - S[0], dy = T[k] - T[0], l = Math.hypot(dx, dy) || 1; m = Math.min(m, ((S[k] + S[0]) * dx + (T[k] + T[0]) * dy) / 2 / l); }
      D[o + 1] = 255 * Math.min(1, m * 2); D[o + 2] = 255.99 * hash01(i, j, 503); D[o + 3] = 255;
    }
    const t = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  },
  strUniforms() {
    if (!this.strU) { const t = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.strU = { uStr: { value: t }, uStrC: { value: new THREE.Vector3(0, 0, 0) }, uStrN: { get value() { return S3.strRt || (S3.strRt = S3.strRauschen()); } } }; } // Tabelle erst bauen, wenn ein Shader sie liest: Die Fantasiekarte braucht sie nicht
    return this.strU;
  },
  // Abschnitte einer Straße [x, z, Richtung, Länge, Anfang längs, halbe Breite, Art, Nummer, cos, sin der Richtung]: höchstens 10 m lang, auf die Mitte des
  // wirklichen Asphalts gerückt (die Linien der Karte liegen bis zu 2 m daneben)
  strTeile(R, nr) {
    if (R.teile) return R.teile;
    const M = CURMAP, r = R.r, P = [], hw0 = r.w / 2, ist = (x, z) => Maps.bodenAt(M, x, z) === 1, K = this.strKetten();
    const lauf = (q, zu) => { for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10)); for (let k = 0; k < n; k++) zu.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } };
    // die Fortsetzung an beiden Enden zählt beim Glätten mit, sonst versetzt sich die Mittellinie an jeder Naht
    const fort = (e) => { const o = K.W[nr].n[e]; if (!o) return []; const w = K.W[o[0]], q = o[1] ? w.q.slice().reverse() : w.q, A = []; lauf(q, A); return A.slice(1, 8); };
    P.push(...fort(0).reverse()); const n0 = P.length; lauf(r.p, P); const n1 = P.length; P.push(r.p[r.p.length - 1], ...fort(1));
    const N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const W = P.map(([x, z], i) => { const [nx, nz] = N[i]; let m = 0; if (!ist(x, z)) { m = [0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2].find((q) => ist(x + nx * q, z + nz * q)); if (m === undefined) return null; } let a = m, b = m; while (b - m < 8 && ist(x + nx * (b + 0.25), z + nz * (b + 0.25))) b += 0.25; while (m - a < 8 && ist(x + nx * (a - 0.25), z + nz * (a - 0.25))) a -= 0.25; const h = (b - a) / 2; return h > hw0 + 1.6 || h < 1.4 ? null : [(a + b) / 2, h]; }); // breiter: Einmündung oder Platz
    // Mitte und Breite: erst der mittlere Wert aus neun Messungen (Einmündungen und Parkbuchten zählen nicht), dann gemittelt
    const reihe = (c, sonst) => { const A = W.map((_, i) => { const l = []; for (let k = Math.max(0, i - 4); k <= Math.min(W.length - 1, i + 4); k++) if (W[k]) l.push(W[k][c]); l.sort((a, b) => a - b); return l.length ? l[l.length >> 1] : sonst; }); return A.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(A.length - 1, i + 3); k++) { s += A[k]; n++; } return s / n; }); };
    const Gm = reihe(0, 0), Gb = reihe(1, hw0), G = Gm.map((m, i) => [m, Gb[i]]);
    const Q = P.map((p, i) => [p[0] + N[i][0] * G[i][0], p[1] + N[i][1] * G[i][0]]), T = []; let v = 0;
    for (let i = n0; i < n1; i++) { const dx = Q[i + 1][0] - Q[i][0], dz = Q[i + 1][1] - Q[i][1], l = Math.hypot(dx, dz); if (l < 0.05) continue; const w = Math.atan2(dz, dx); T.push([Q[i][0], Q[i][1], w, l, v, (G[i][1] + G[i + 1][1]) / 2, R.art, nr, Math.cos(w), Math.sin(w)]); v += l; }
    R.teile = T; if (R.art > 2 || !T.length) return T;
    // mündet die Straße in eine Landes- oder Bundesstraße: Wartelinie am Fahrbahnrand; dort zählt v ab der Linie
    for (const ende of [1, 0]) {
      const t = T[ende ? T.length - 1 : 0], x = ende ? t[0] + Math.cos(t[2]) * t[3] : t[0], z = ende ? t[1] + Math.sin(t[2]) * t[3] : t[1]; let b = null;
      for (const H of this.strN) if (H.art > 2 && x > H.b[0] - 8 && x < H.b[1] + 8 && z > H.b[2] - 8 && z < H.b[3] + 8) for (const h of this.strTeile(H, H.nr)) { const d = distSeg(x, z, h[0], h[1], h[0] + Math.cos(h[2]) * h[3], h[1] + Math.sin(h[2]) * h[3])[0], quer = Math.abs(Math.sin(t[2] - h[2])); if (d < h[5] + 1.5 && quer > 0.5 && (!b || d < b[0])) b = [d, (h[5] + 0.35) / quer]; }
      if (!b || v < b[1] + 6) continue; const s = ende ? v - b[1] : b[1];
      for (const q of T) if (q[6] < 5 && q[4] < s + 3 && q[4] + q[3] > s - 3) { q[4] = q[4] - s + 720; q[6] = ende ? 5 : 6; }
    }
    return T;
  },
  strNetz() {
    if (this.strM === CURMAP) return; const M = (this.strM = CURMAP), K = STRASSE.kachel, O = (this.strO = new Map());
    const W = this.strKetten().W; this.strN = M.roads.map((r0, nr) => { const r = { k: r0.k, w: r0.w, p: W[nr].q }, X = r.p.map((p) => p[0]), Z = r.p.map((p) => p[1]); return { r, nr, art: this.roadKind(r.k), b: [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)], teile: null }; });
    for (const R of this.strN) { const S = new Set(); for (let i = 0; i < R.r.p.length - 1; i++) { const [a, b] = [R.r.p[i], R.r.p[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30) || 1; for (let k = 0; k <= n; k++) for (const [ox, oz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) S.add(Math.floor((lerp(a[1], b[1], k / n) + oz) / K) * 256 + Math.floor((lerp(a[0], b[0], k / n) + ox) / K)); } for (const k of S) (O.get(k) || O.set(k, []).get(k)).push(R); }
  },
  // Straßenabschnitt an (x, z) aus einer Liste: Hauptstraßen gehen an Einmündungen vor; liefert [Abschnitt, Abstand]
  strBei(L, x, z) {
    let b = null, bw = 1e9, bd = 0;
    for (const t of L) { const d = this.strAbst(t, x - t[0], z - t[1]); if (d < 0) continue; const w = d - (t[6] > 2 && t[6] < 5 && d < t[5] + 0.3 ? 100 * t[6] : 0); if (w < bw) { bw = w; b = t; bd = d; } }
    return b ? [b, bd] : null;
  },
  // Abstand eines Punkts zum Abschnitt t (dx, dz ab seinem Anfang), −1 = weiter als 3 m neben der Fahrbahn
  strAbst(t, dx, dz) {
    const r = t[5] + 3, l = clamp(dx * t[8] + dz * t[9], 0, t[3]), x = dx - t[8] * l, z = dz - t[9] * l;
    if (x * x + z * z > (r + 0.01) * (r + 0.01)) return -1; const d = Math.hypot(x, z); return d > r ? -1 : d;
  },
  // Abschnitte rund um die Kachel k. Ist die Zeit um (bis), bevor alle Straßen darin zerlegt sind: null, im nächsten Bild geht es weiter
  strListe(k, bis) { const K = STRASSE.kachel, x0 = (k % 256) * K - 12, z0 = Math.floor(k / 256) * K - 12, L = []; let neu = 0; for (const R of this.strO.get(k) || []) { if (bis && !R.teile && neu++ && performance.now() > bis) return null; for (const t of this.strTeile(R, R.nr)) { const x = t[0], z = t[1]; if (x > x0 - 10 && x < x0 + K + 34 && z > z0 - 10 && z < z0 + K + 34) L.push(t); } } return L; },
  // je Bild: Raster um die Kamera nachführen (eine oder mehrere Kacheln, rund 2 ms), danach Bordsteine
  strStep() {
    const U = this.strUniforms(), C = U.uStrC.value; this.strOffen = 0;
    if (!this.ortAn()) { C.z = 0; if (this.strT) { U.uStr.value = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); U.uStr.value.needsUpdate = true; this.strT.tex.dispose(); this.strT = null; } this.randWeg(); return; }
    const neu = this.strM !== CURMAP; this.strNetz(); const K = STRASSE.kachel, n = STRASSE.n, N = n * STRASSE.zelle / K, m = K / STRASSE.zelle;
    if (!this.strT) { const D = new Float32Array(n * n * 4), tex = new THREE.DataTexture(D, n, n, THREE.RGBAFormat, THREE.FloatType); this.strT = { D, tex, ist: new Array(N * N).fill(-1) }; U.uStr.value = tex; } else if (neu) this.strT.ist.fill(-1);
    const T = this.strT, O = this.ortU.uOrtC.value; C.set(O.x, O.y, n * STRASSE.zelle); const i0 = Math.round(O.x / K) - N / 2, j0 = Math.round(O.y / K) - N / 2; let L = null;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i0 + i, b = j0 + j, q = ((b % N) + N) % N * N + ((a % N) + N) % N, k = a < 0 || b < 0 ? -2 : b * 256 + a; if (T.ist[q] !== k) (L || (L = [])).push([Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2), q, k]); }
    if (!L) { this.randStep(); return; }
    L.sort((a, b) => a[0] - b[0]); const until = this.bgUntil(2); this.strOffen = L.length + 1; // + 1: die Bordsteine folgen erst danach
    for (const [, q, k] of L) {
      const X = (q % N) * m, Y = Math.floor(q / N) * m, S = k >= 0 ? this.strListe(k, until) : [], D = T.D; if (!S) break; for (let j = 0; j < m; j++) D.fill(0, ((Y + j) * n + X) * 4, ((Y + j) * n + X + m) * 4);
      // je Abschnitt nur die Zellen in seiner Nähe rechnen; je Zelle gewinnt derselbe Abschnitt wie in strBei
      if (S.length) { const x0 = (k % 256) * K, z0 = Math.floor(k / 256) * K, an = new Int16Array(m * m).fill(-1), W = new Float64Array(m * m);
        S.forEach((t, nr) => { const r = t[5] + 3, x1 = t[0] + Math.cos(t[2]) * t[3], z1 = t[1] + Math.sin(t[2]) * t[3], vor = t[6] > 2 && t[6] < 5 ? 100 * t[6] : 0, i0 = Math.max(0, Math.floor((Math.min(t[0], x1) - r - x0) / 2)), i1 = Math.min(m - 1, Math.floor((Math.max(t[0], x1) + r - x0) / 2));
          for (let j = Math.max(0, Math.floor((Math.min(t[1], z1) - r - z0) / 2)), j1 = Math.min(m - 1, Math.floor((Math.max(t[1], z1) + r - z0) / 2)); j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = this.strAbst(t, x0 + i * 2 + 1 - t[0], z0 + j * 2 + 1 - t[1]); if (d < 0) continue; const w = vor && d < t[5] + 0.3 ? d - vor : d, c = j * m + i; if (an[c] < 0 || w < W[c]) { an[c] = nr; W[c] = w; } } });
        const C = S.map((t) => [t[2] + 8 * (t[6] + 8 * (t[7] % 31)), Math.round((t[4] % 360) * 100) % 36000 + 36000 * Math.round(Math.min(9.5, t[5]) * 10)]);
        for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const c = an[j * m + i]; if (c < 0) continue; const t = S[c], o = ((Y + j) * n + X + i) * 4; D[o] = t[0]; D[o + 1] = t[1]; D[o + 2] = C[c][0]; D[o + 3] = C[c][1]; } }
      T.ist[q] = k; this.strOffen--; if (performance.now() > until) break;
    }
    if (this.strOffen < 2 || (this.strTick = (this.strTick || 0) + 1) % 8 === 0) T.tex.needsUpdate = true;
  },

  // ---------- Bordsteine: echte Kanten zwischen Fahrbahn und Gehweg, Wiese oder Einfahrt, außerhalb der Ortskerne ----------
  randR() { return this.photo ? 260 : Math.min(this.isMobile() ? 90 : 190, this.Q.close + 60); },
  randWeg() { if (this.randT) { for (const g of this.randT.values()) if (g.m) this.drop(g.m); this.randT = null; } },
  randStep() {
    const M = CURMAP, K = STRASSE.kachel, R = this.randR(), p = this.camera.position, key = this.G.season + this.gruenVer + '/' + (this.levelsSeen || 0);
    if (this.randM !== M) { this.randWeg(); this.randM = M; } const L = this.randT || (this.randT = new Map()); let best = null;
    for (const [k, g] of L) if (Math.hypot(g.x - p.x, g.z - p.z, p.y - g.y) - K * 0.7 > R * 1.3) { if (g.m) this.drop(g.m); L.delete(k); }
    for (let j = Math.max(0, Math.floor((p.z - R) / K)); j <= Math.floor((p.z + R) / K); j++) for (let i = Math.max(0, Math.floor((p.x - R) / K)); i <= Math.floor((p.x + R) / K); i++) {
      const k = j * 256 + i; if (!M.boden.fein.has(k) || !this.strO.has(k)) continue; const x = (i + 0.5) * K, z = (j + 0.5) * K, dx = Math.max(0, Math.abs(x - p.x) - K / 2), dz = Math.max(0, Math.abs(z - p.z) - K / 2); if (Math.hypot(dx, dz) > R) continue;
      let g = L.get(k); const y = g ? g.y : this.groundH(x, z), d = Math.hypot(dx, dz, p.y - y); if (!g) { if (d > R) continue; L.set(k, (g = { k, x, z, y, m: null, key: '', job: null })); } if (g.key !== key && (!best || d < best.d)) best = { g, d };
    }
    this.strOffen = best ? 1 : 0; if (!best) return; const g = best.g; if (!g.job || g.job.key !== key) g.job = { key, s: 0 };
    if (!this.randBau(g, this.bgUntil(2.5))) return;
    if (g.m) this.drop(g.m); g.m = null; g.key = key; const B = g.job.B; g.job = null; if (B.empty) return;
    const m = new THREE.Mesh(B.build(), this.matBody); m.receiveShadow = true; m.matrixAutoUpdate = false; g.m = m; this.root.add(m); this.feinSort(m, 0.8);
  },
  // in Schritten: Asphaltfeld einlesen und glätten, Grenzlinie verfolgen, Steine setzen; true = fertig
  randBau(g, until) {
    const J = g.job, M = CURMAP, K = STRASSE.kachel, n = ORT.n, r = 4, w = n + 2 * r, x0 = (g.k % 256) * K, z0 = Math.floor(g.k / 256) * K;
    if (J.s === 0) {
      const F = (J.F = new Float32Array(w * w)), T = Maps.bodenTeil(M, g.k); // die eigene Kachel am Stück, nur den Rand einzeln
      for (let j = 0; j < w; j++) { const z = z0 + (j - r + 0.5) / 2, in_ = T && j >= r && j < n + r; for (let i = 0; i < w; i++) { if (in_ && i === r) { for (let o = (j - r) * n, e = o + n; o < e; o++, i++) F[j * w + i] = T[o] === 1 ? 1 : 0; } F[j * w + i] = Maps.bodenAt(M, x0 + (i - r + 0.5) / 2, z) === 1 ? 1 : 0; } }
      J.L = this.strListe(g.k); J.s = 1; return false;
    }
    if (J.s === 1) {
      let A = J.F, B = new Float32Array(w * w); // Kasten 5 × 5 zweimal: die Stufen des Rasters verschwinden, Ecken werden rund
      for (let t = 0; t < 2; t++) { for (const s of [1, w]) { for (let j = 2; j < w - 2; j++) for (let i = 2; i < w - 2; i++) { const o = j * w + i; B[o] = (A[o - 2 * s] + A[o - s] + A[o] + A[o + s] + A[o + 2 * s]) / 5; } [A, B] = [B, A]; } }
      J.F = A; J.s = 2; return false;
    }
    if (J.s === 2) {
      // Grenzlinien je Zelle (marching squares), Asphalt liegt links; verkettet über die Kanten des Gitters
      const F = J.F, V = new Map(), ecke = (a, b) => { const k = Math.min(a, b) * 2 + (Math.abs(a - b) === 1 ? 0 : 1); return k; }, ort = (k) => { const a = k >> 1, b = k & 1 ? a + w : a + 1, t = (0.5 - F[a]) / (F[b] - F[a] || 1e-6), i = a % w, j = Math.floor(a / w); return [x0 + (i + (k & 1 ? 0 : t) - r + 0.5) / 2, z0 + (j + (k & 1 ? t : 0) - r + 0.5) / 2]; };
      for (let j = r - 1; j < w - r; j++) for (let i = r - 1; i < w - r; i++) { const a = j * w + i, v0 = F[a] > 0.5; if (v0 === F[a + 1] > 0.5 && v0 === F[a + 1 + w] > 0.5 && v0 === F[a + w] > 0.5) continue; const C = [a, a + 1, a + 1 + w, a + w], s = C.map((q) => F[q] > 0.5), ein = [], aus = []; for (let q = 0; q < 4; q++) { const u = s[q], v = s[(q + 1) % 4]; if (u && !v) ein.push(ecke(C[q], C[(q + 1) % 4])); else if (!u && v) aus.push(ecke(C[q], C[(q + 1) % 4])); } for (let q = 0; q < ein.length; q++) V.set(ein[q], aus[q]); }
      const Z = new Set(V.values()), Ket = [], lauf = (k) => { const P = []; let q = k; while (q !== undefined) { P.push(ort(q)); const e = V.get(q); V.delete(q); q = e; if (q === k) { P.push(P[0]); break; } } if (P.length > 4) Ket.push(P); };
      for (const k of [...V.keys()]) if (!Z.has(k)) lauf(k); while (V.size) lauf(V.keys().next().value); J.Z = Ket; J.F = null; J.i = 0; J.B = new GB(); J.s = 3; return false;
    }
    const B = J.B, winter = this.G.season === 'winter', c = this.ortU.uOrtA.value, kern = (x, z) => Math.hypot(x - c.x, z - c.y) < c.z || ((TOWN_STYLE[M.id] || {}).kern || []).some((q) => Math.hypot(x - q[0], z - q[1]) < q[2]);
    while (J.i < J.Z.length) {
      const P = J.Z[J.i++], S = [], A = [0]; for (let i = 1; i < P.length; i++) A.push(A[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const l = A[A.length - 1], m = Math.max(1, Math.round(l)); if (l < 3) continue;
      for (let i = 0, k = 0; i <= m; i++) { const q = l * i / m; while (k < P.length - 2 && A[k + 1] < q) k++; const t = (q - A[k]) / (A[k + 1] - A[k] || 1); S.push([lerp(P[k][0], P[k + 1][0], t), lerp(P[k][1], P[k + 1][1], t)]); }
      if (m > 8) { const R = S.map((q) => q.slice()); for (let i = 2; i < m - 1; i++) for (const e of [0, 1]) S[i][e] = (R[i - 2][e] + 2 * R[i - 1][e] + 3 * R[i][e] + 2 * R[i + 1][e] + R[i + 2][e]) / 9; } // Treppen des Rasters
      // je Punkt: Richtung nach außen, was dort liegt, Höhe des Steins (−1 = keiner)
      let um = 0; const NO = S.map(([x, z], i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(m, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; um += (Maps.bodenAt(M, x + nx * 0.7, z + nz * 0.7) === 1) - (Maps.bodenAt(M, x - nx * 0.7, z - nz * 0.7) === 1); return [nx, nz]; }), sn = um > 0 ? -1 : 1; // außen liegt entlang der ganzen Linie auf derselben Seite
      const I = S.map(([x, z], i) => { const nx = NO[i][0] * sn, nz = NO[i][1] * sn; let k = Maps.bodenAt(M, x + nx * 0.7, z + nz * 0.7); if (k === 7) k = Maps.bodenAt(M, x + nx * 1.4, z + nz * 1.4);
        const e = kern(x, z) || !this.ortFrei(x, z) ? null : this.strBei(J.L, x, z); return [nx, nz, k, e && Math.abs(e[1] - e[0][5]) < 3 && (k === 3 || ((k === 5 || k === 6) && e[0][6] !== 3 && e[0][6] !== 4)) ? STRASSE.rand : e && Math.abs(e[1] - e[0][5]) < 3 && (k === 4 || k === 9) ? STRASSE.tief : -1]; });
      for (let i = 1; i < m; i++) if (I[i][3] < 0 && I[i - 1][3] > 0 && I[i + 1][3] > 0) I[i][3] = Math.min(I[i - 1][3], I[i + 1][3]); // einzelne Aussetzer schließen
      // gerade Strecken brauchen nur wenige lange Steine: Zwischenpunkte entfallen, solange Linie und Höhe auf STRASSE.gerade genau stimmen
      const X = S.map(([x, z], i) => { const [nx, nz] = I[i], y = this.groundH(x, z), y2 = this.groundH(x + nx * 0.32, z + nz * 0.32); return [[x, y - 0.06, z], [x + nx * 0.015, y, z + nz * 0.015], [x + nx * 0.14, y, z + nz * 0.14], [x + nx * 0.32, y2 - 0.01, z + nz * 0.32]]; }), TL = STRASSE.gerade, TY = TL / 5;
      const teil = (a, b) => { let m = 1, k = -1; const [A0, , , A3] = X[a], [B0, , , B3] = X[b], dx = B0[0] - A0[0], dz = B0[2] - A0[2], L = dx * dx + dz * dz || 1, W = Math.sqrt(L); for (let i = a + 1; i < b; i++) { const [p, , , q] = X[i], u = clamp(((p[0] - A0[0]) * dx + (p[2] - A0[2]) * dz) / L, 0, 1), d = Math.max(Math.abs((p[0] - A0[0]) * dz - (p[2] - A0[2]) * dx) / W / TL, Math.abs(p[1] - lerp(A0[1], B0[1], u)) / TY, Math.abs(q[1] - lerp(A3[1], B3[1], u)) / TY); if (d > m) { m = d; k = i; } } if (k < 0 && b - a > 24) k = (a + b) >> 1; if (k < 0) return [b]; return [...teil(a, k), ...teil(k, b)]; };
      const hg = (q) => (q[2] === 3 ? 1 : q[2] === 4 || q[2] === 9 ? 2 : 3), stein = (i, j) => {
        const a = I[i], b = I[j], f = 0.9 + 0.2 * hash01(Math.round(S[i][0] * 3), Math.round(S[i][1] * 3), 41), st = gartenTon(winter ? 0xb9bcc2 : 0x928f88, f), ob = gartenTon(winter ? 0xd9dde4 : 0x9c9992, f), hi = winter ? 0xdfe3ea : a[2] === 3 ? 0x817e79 : a[2] === 4 || a[2] === 9 ? 0x8a877f : 0x56683a, [p0, p1, p2, p3] = X[i], [q0, q1, q2, q3] = X[j], h = (p, o) => [p[0], p[1] + o, p[2]], n = [-a[0], 0.15, -a[1]];
        const P1 = h(p1, a[3]), Q1 = h(q1, b[3]), P2 = h(p2, a[3] + 0.004), Q2 = h(q2, b[3] + 0.004); gartenRaute(B, [p0, q0, Q1, P1], n, st, MT.PLAIN); gartenRaute(B, [P1, Q1, Q2, P2], [0, 1, 0], ob, MT.PLAIN); gartenRaute(B, [P2, Q2, q3, p3], [0, 1, 0], hi, MT.PLAIN); };
      for (let i = 0; i < m;) { if (I[i][3] < 0 || I[i + 1][3] < 0) { i++; continue; } let j = i + 1; while (j < m && I[j + 1][3] === I[j][3] && I[j][3] === I[i][3] && hg(I[j]) === hg(I[i])) j++; let a = i; for (const b of teil(i, j)) { stein(a, b); a = b; } i = j; }
      if (performance.now() > until) return J.i >= J.Z.length;
    }
    return true;
  },
});

// Straßenbank: Straßen und Feldwege, die quer zum Hang laufen, liegen fast eben. Wie bei der Schneebank der Pisten bleibt die Bergkante
// auf dem Gelände, die Talseite wird angehoben, darunter liegt eine Böschung. Nur Bild und Selbstfahren (walkH); die Simulation kennt sie nicht
const STRBANK = { keep: 0.025, max: 4.5, min: 0.12, fade: 30, smooth: 4 };
Object.assign(S3, {
  strKetten() { return Maps.strNetz(CURMAP); }, // Ketten und geglättete Linien (maps.js)
  // Bank der Straße i berechnen und in das Raster von walkH eintragen (einmal je Stand der Karte)
  strBank(i) {
    const B = this.strBk || (this.strBk = new Set()); if (B.has(i)) return; B.add(i);
    const K = this.strKetten(), w = K.W[i], G = this.G, M = CURMAP, hw = w.hw, P = w.q; if (!w.p[1]) return;
    // In den Orten (Belag aus boden.js) bleibt alles am Gelände, nur steile Landesstraßen heben sich ab. Querschnitte alle 4 m, über die Enden hinaus 24 m auf der Fortsetzung (zum Glätten)
    const S = [], lauf = (Q, ab, bis, zu) => { let s = 0; for (let k = 0; k < Q.length - 1; k++) { const [a, b] = [Q[k], Q[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 4)); for (let q = 0; q < n; q++) { const t = s + l * q / n; if (t > ab && t < bis) zu.push([lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)]); } s += l; } return s; };
    const fort = (e) => { if (!w.n[e]) return []; const [j, f] = w.n[e], q = K.W[j].q, R = []; lauf(f ? q.slice().reverse() : q, 0, 24, R); return R; };
    const vor = fort(0).reverse(), nach = fort(1); S.push(...vor); const n0 = vor.length; lauf(P, -1, Infinity, S); S.push(P[P.length - 1]); const n1 = S.length; S.push(...nach); const R = S.length;
    const D = S.map((_, r) => { const a = S[Math.max(0, r - 1)], b = S[Math.min(R - 1, r + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    const yl = new Float64Array(R), yr = new Float64Array(R), gl = new Float64Array(R), gr = new Float64Array(R), ort = new Uint8Array(R), raw = new Float64Array(R); let any = false;
    // Ortsgrenze: Im Ort liegt die Straße genau am Gelände, draußen über den Felszellen (bis 1,5 m höher). Über zehn Reihen überblenden, sonst bricht sie dort ab
    const ab = new Uint8Array(R); for (let r = 0; r < R; r++) ab[r] = M.boden && Maps.bodenAt(M, ...S[r]) ? (r && ab[r - 1] < 10 ? ab[r - 1] + 1 : 10) : 0; for (let r = R - 2; r >= 0; r--) if (ab[r]) ab[r] = Math.min(ab[r], ab[r + 1] + 1);
    for (let r = 0; r < R; r++) { const [dx, dz] = D[r], [x, z] = S[r]; gl[r] = this.groundH(x + dz * hw, z - dx * hw); gr[r] = this.groundH(x - dz * hw, z + dx * hw); ort[r] = ab[r] > 9 ? 1 : 0; if (ort[r]) { yl[r] = gl[r]; yr[r] = gr[r]; if (w.a < 3) continue; } else { const f = ab[r] / 10; yl[r] = lerp(this.roadH(x + dz * hw, z - dx * hw), gl[r], f); yr[r] = lerp(this.roadH(x - dz * hw, z + dx * hw), gr[r], f); } const q = (yl[r] - yr[r]) / (2 * hw); raw[r] = Math.sign(q) * clamp((Math.abs(q) - STRBANK.keep) * 2 * hw, 0, STRBANK.max); if (raw[r] || yl[r] > gl[r] + 0.1 || yr[r] > gr[r] + 0.1) any = true; }
    if (!any) return;
    // Wellen längs der Kante glätten: gleitendes Mittel über ±20 m (gleich weit nach beiden Seiten, ein Gefälle bleibt also erhalten), so weit
    // angehoben, dass nirgends Gelände herausschaut
    const glattY = (Y) => { const W = 5, m = new Float64Array(R), e = new Float64Array(R), g = new Float64Array(R), h = new Float64Array(R); for (let r = 0; r < R; r++) { const k = Math.min(W, r, R - 1 - r); let q = 0; for (let j = r - k; j <= r + k; j++) q += Y[j]; m[r] = q / (2 * k + 1); e[r] = Math.max(0, Y[r] - m[r]); }
      for (let r = 0; r < R; r++) for (let j = Math.max(0, r - 4); j <= Math.min(R - 1, r + 4); j++) g[r] = Math.max(g[r], e[j]);
      for (let r = 0; r < R; r++) { let q = 0, n = 0; for (let j = Math.max(0, r - 4); j <= Math.min(R - 1, r + 4); j++) { q += g[j]; n++; } h[r] = clamp(m[r] + q / n - Y[r], 0, 1); }
      // Stufe im Gelände (Fels quer zur Straße): davor und danach höchstens 32 % steil, als Rampe aufgefüllt
      const st = (r, v) => { const z = Y[v] + h[v] - 0.32 * Math.hypot(S[r][0] - S[v][0], S[r][1] - S[v][1]) - Y[r]; if (z > h[r]) h[r] = Math.min(z, 3); }; for (let r = 1; r < R; r++) st(r, r - 1); for (let r = R - 2; r >= 0; r--) st(r, r + 1); return h; }, wl = glattY(yl), wr = glattY(yr);
    // Sperren: Brücken, Gehwege, Häuser und fremde Straßen am Fuß, Bauten des Spielers, Einmündungen von der Talseite, freie Enden
    const s = new Float64Array(R), dm = new Float64Array(R).fill(1e9); for (let r = 1; r < R; r++) s[r] = s[r - 1] + Math.hypot(S[r][0] - S[r - 1][0], S[r][1] - S[r - 1][1]);
    const sperr = (r, pad = 0) => { dm[r] = Math.min(dm[r], -pad); }, near = decorNear(G), fern = (q) => w.p.every((p) => p !== q);
    for (let r = 0; r < R; r++) {
      // auch wo nur Wellen aufgefüllt werden, darf der Fuß nicht auf einer Straße darunter landen (Kehre am Fels)
      for (const [u, h] of [[-1, yl[r] + wl[r] - gl[r]], [1, yr[r] + wr[r] - gr[r]]]) { if (h < 0.25) continue; const [x, z] = S[r], [dx, dz] = D[r], Y = (u < 0 ? yl[r] + wl[r] : yr[r] + wr[r]);
        for (let o = hw + 1; o < hw + 16; o += 2) { const px = x - dz * u * o, pz = z + dx * u * o; if (this.groundH(px, pz) > Y - (o - hw) * 0.5) break; const q = Maps.roadSeg(M, px, pz, 1.5); if (q && distSeg(x, z, q[0], q[1], q[2], q[3])[0] > q[4] + 0.5) { sperr(r); break; } } }
      if (!raw[r]) continue; const [x, z] = S[r], [dx, dz] = D[r], t = raw[r] > 0 ? 1 : -1, at = (o) => [x - dz * t * o, z + dx * t * o], fuss = hw + 0.8 + Math.abs(raw[r]) * 1.6;
      if (Maps.unterBruecke(M, x, z, 4) || this.onBridge(x, z) || inLake(...at(fuss), 1)) { sperr(r); continue; }
      if (M.boden && [1, -1].some((u) => { const c = Maps.bodenAt(M, x - dz * u * (hw + 1.6), z + dx * u * (hw + 1.6)), d = c === 1 ? Maps.bodenAt(M, x - dz * u * (hw + 3.2), z + dx * u * (hw + 3.2)) : 0; return (c > 1 && c < 5) || c === 7 || c === 9 || d === 1; })) { sperr(r); continue; }
      const [fx, fz] = at(fuss), [mx, mz] = at((hw + fuss) / 2); if (near(fx, fz, 3).some((o) => pointInRect(o, fx, fz, 1.5) || pointInRect(o, mx, mz, 1.5)) || G.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 35) || G.lifts.some((l) => l.a && l.b && (Math.hypot(l.a.x - x, l.a.z - z) < 30 || Math.hypot(l.b.x - x, l.b.z - z) < 30)) || G.paths.some((p) => p.pts.length > 1 && distToPath(p, x, z)[0] < p.width / 2 + fuss)) { sperr(r); continue; }
      // Straße darunter am Hang (Kehre): Die Böschung darf nicht auf ihr landen
      const q = Math.min(Math.abs(raw[r]) / (2 * hw) + STRBANK.keep, 0.65), weit = Math.min((Math.abs(raw[r]) + 1.6) / (1.05 - q), 18) + 1;
      for (let u = hw + 1; u < hw + weit + 2; u += 2) { const o = Maps.roadSeg(M, ...at(u), 1.5); if (o && distSeg(x, z, o[0], o[1], o[2], o[3])[0] > o[4] + 0.5 && Math.abs((o[2] - o[0]) * dx + (o[3] - o[1]) * dz) > 0.5 * Math.hypot(o[2] - o[0], o[3] - o[1])) { sperr(r); break; } }
    }
    for (const e of [0, 1]) if (!w.n[e]) sperr(e ? n1 - 1 : n0); // mündet selbst ein oder hört auf (dort geht oft ein Feldweg weiter)
    for (const q of w.p) for (const [j, k] of K.V.get(K.key(q)) || []) { if (j === i) continue; const u = K.W[j]; for (const m of [k - 1, k + 1]) { const g = u.p[m]; if (!g || !fern(g)) continue; let br = -1, bd = 400; for (let r = 0; r < R; r++) { const d = (S[r][0] - q[0]) ** 2 + (S[r][1] - q[1]) ** 2; if (d < bd) { bd = d; br = r; } } if (br < 0) continue;
      const l = Math.hypot(g[0] - q[0], g[1] - q[1]) || 1, quer = ((g[1] - q[1]) * D[br][0] - (g[0] - q[0]) * D[br][1]) / l; if (Math.abs(quer) > 0.35 && quer * raw[br] > 0) sperr(br, u.hw); } }
    for (let r = 1; r < R; r++) dm[r] = Math.min(dm[r], dm[r - 1] + s[r] - s[r - 1]); for (let r = R - 2; r >= 0; r--) dm[r] = Math.min(dm[r], dm[r + 1] + s[r + 1] - s[r]);
    const Z = (r) => { // angehobene Höhen und Fuß der Böschung im Querschnitt r
      let m = 0, n = 0; for (let j = Math.max(0, r - STRBANK.smooth); j <= Math.min(R - 1, r + STRBANK.smooth); j++) { m += raw[j]; n++; } m /= n;
      const f = clamp(dm[r] / STRBANK.fade, 0, 1), ff = f * f * (3 - 2 * f), klein = ort[r] ? 0.3 : STRBANK.min, re = m > 0, nah = ff * (1 - ab[r] / 10), hl = yl[r] + wl[r] * nah, hr = yr[r] + wr[r] * nah; let a = Math.min(Math.abs(m) * ff, Math.max(0, re ? hl - hr : hr - hl)); a = a < klein ? 0 : a < 2 * klein ? (a - klein) * 2 : a;
      const e = { yl: hl + (re ? 0 : a), yr: hr + (re ? a : 0), al: 0, ar: 0, kl: 0, kr: 0, fl: 0, fr: 0 }, q = Math.min(Math.abs(gl[r] - gr[r]) / (2 * hw), 0.65);
      for (const [t, y, g, A, k, h] of [[-1, e.yl, gl[r], 'al', 'kl', 'fl'], [1, e.yr, gr[r], 'ar', 'kr', 'fr']]) { const d = y - g; e[h] = g; if (d < 0.03) continue; e[A] = d; e[k] = d / (re === t > 0 ? 1.05 - q : 1.05 + q); e[h] = this.groundH(S[r][0] - D[r][1] * t * (hw + e[k]), S[r][1] + D[r][0] * t * (hw + e[k])); }
      return e;
    };
    const list = []; let A = Z(n0); for (let r = n0; r < n1 - 1; r++) { const C = Z(r + 1); if ((A.al || A.ar || C.al || C.ar) && s[r + 1] - s[r] > 0.01) list.push({ pid: 's' + i, x0: S[r][0], z0: S[r][1], dx0: D[r][0], dz0: D[r][1], x1: S[r + 1][0], z1: S[r + 1][1], dx1: D[r + 1][0], dz1: D[r + 1][1], hw, yl0: A.yl, yl1: C.yl, yr0: A.yr, yr1: C.yr, al0: A.al, al1: C.al, ar0: A.ar, ar1: C.ar, kl0: A.kl, kl1: C.kl, kr0: A.kr, kr1: C.kr, fl0: A.fl, fl1: C.fl, fr0: A.fr, fr1: C.fr }); A = C; }
    this.bankSet('s' + i, list);
  },
  // alles verwerfen (Karte, Gelände oder Bauten des Spielers geändert); die Kacheln des Straßenbands rechnen neu
  strBankWeg() { if (this.strBk) for (const i of this.strBk) if (this.bankOf) this.bankSet('s' + i, null); this.strBk = null; },
  strBankNeu() { const G = this.G, k = this.pathSig() + ':' + G.buildings.reduce((a, b) => a + b.x * 3 + b.z, 0) + ':' + G.lifts.reduce((a, l) => a + (l.a ? l.a.x + l.b.z * 3 : 0), 0); if (this.strBkSig !== undefined && this.strBkSig !== k && this.roadT) { this.strBankWeg(); this.roadVer++; for (const t of this.roadT) t.job = null; } this.strBkSig = k; },
});
