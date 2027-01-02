'use strict';
// Grafikeffekte: Farbkurve, weiche Schatten, Erosionsrelief der Berge, räumliche Wolken und die Nachbearbeitung am Computer
// (Umgebungsverdeckung, Lichtstrahlen im Dunst, Lichtschein, Bewegungsunschärfe).
//
// Aufteilung nach Kosten: Was im Handy-Bild mitläuft, steckt als wenige Rechenschritte in den vorhandenen Shadern
// (Farbkurve, Luftperspektive, Relief aus einer einmal berechneten Textur, Glanz nur auf Lack und Glas, Spiegelung nur auf
// Wasser). Alles, was das fertige Bild noch einmal anfasst, läuft nur am Computer (FX.post): Handy-Grafikkarten müssten dafür
// das ganze Bild zusätzlich in den Speicher schreiben und wieder lesen, das kostet dort am meisten.

// ---------- Bausteine von three.js anpassen (gilt für alle Materialien, vor dem ersten Übersetzen) ----------

// Farbkurve (Color Grading) nach ACES: Schatten eine Spur kühler, Lichter eine Spur wärmer, blasse Farben etwas
// kräftiger (kräftige bleiben), Mitten mit etwas mehr Kontrast. Steckt in der Tonwertkurve, kostet also keinen eigenen Durchgang.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/, `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( vec3( 1.0, 0.995, 1.01 ), vec3( 1.012, 1.0, 0.985 ), smoothstep( 0.01, 0.45, l ) );
  // Wiesengrün: reines Gelbgrün wirkt schnell giftig, ein Teil davon wandert ins Olive
  float gr = max( c.g - max( c.r, c.b ), 0.0 ); c += vec3( 0.05, -0.07, 0.05 ) * gr;
  float mx = max( c.r, max( c.g, c.b ) ), sat = ( mx - min( c.r, min( c.g, c.b ) ) ) / max( mx, 1e-3 );
  c = mix( vec3( l ), c, 1.0 + 0.16 * ( 1.0 - sat ) );
  c = c * ( 1.0 + 0.2 * ( c - 0.18 ) * ( 1.0 - c ) );
  return clamp( c * 1.03, 0.0, 1.0 );
}`);

// Weiche Schatten: Die Bibliothek nimmt fünf Proben auf einer Spirale. Am Computer sieben, damit der breitere Halbschatten
// (S3.shadowSoft) nicht körnig wird; am Handy bleibt es bei fünf.
const SHADOW_TAPS = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 5 : 7;
if (SHADOW_TAPS !== 5) {
  const taps = Array.from({ length: SHADOW_TAPS }, (_, i) => `texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( ${i}, ${SHADOW_TAPS}, phi ) * radius, shadowCoord.z ) )`).join(' +\n');
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, `shadow = ( ${taps} ) * ${(1 / SHADOW_TAPS).toFixed(6)};`);
}

// Himmelslicht für Spiegelungen auf Lack, Glas, Blech und Wasser: gleiche Farben wie der gezeichnete Himmel (S3.skyMat),
// unter dem Horizont das helle Gelände. r: Richtung in Weltkoordinaten. Ergebnis linear.
const SKY_ENV_GLSL = `
  vec3 envSky(vec3 r, vec3 top, vec3 hor) {
    vec3 s = r.y >= 0.0 ? mix(hor, top, 1.0 - exp(-r.y * 3.6)) : mix(hor, hor * 0.62, smoothstep(0.0, -0.25, r.y));
    return s * s;
  }`;

// ---------- Erosionsrelief ----------
// Rinnen und Grate, wie sie Wasser in Berghänge schneidet („Erosionsrauschen“): Streifen, die der Falllinie folgen, in
// mehreren Größen; jede feinere Lage folgt dem schon veränderten Hang, dadurch verzweigen sich die Rinnen. Einmal je
// Spiel auf der Grafikkarte gerechnet (FX.bakeErosion). Nur Licht und Farbe: Höhen, Bäume und Bauregeln bleiben, wie sie sind.
// rg: zusätzliche Steigung in x und z (−1…1), b: Grat (1) bis Rinne (0), a: feines Relief für flachere Hänge (0,5 neutral)
const EROSION_FRAG = `
  varying vec2 vUv; uniform sampler2D uH; uniform float uN, uWorld, uLam, uOct, uAmp;
  float hx(ivec2 p) { return texelFetch(uH, clamp(p, ivec2(0), ivec2(int(uN) - 1)), 0).r; }
  // Steigung des Geländes, über vier Rasterpunkte glatt (kubischer B-Spline)
  vec2 slope(vec2 g) {
    vec2 i = floor(g), f = g - i; ivec2 b = ivec2(i);
    vec4 wx = vec4((1.0 - f.x) * (1.0 - f.x) * (1.0 - f.x), 3.0 * f.x * f.x * f.x - 6.0 * f.x * f.x + 4.0, 3.0 * (1.0 - f.x) * (1.0 - f.x) * (1.0 - f.x) - 6.0 * (1.0 - f.x) * (1.0 - f.x) + 4.0, f.x * f.x * f.x) / 6.0;
    vec4 wy = vec4((1.0 - f.y) * (1.0 - f.y) * (1.0 - f.y), 3.0 * f.y * f.y * f.y - 6.0 * f.y * f.y + 4.0, 3.0 * (1.0 - f.y) * (1.0 - f.y) * (1.0 - f.y) - 6.0 * (1.0 - f.y) * (1.0 - f.y) + 4.0, f.y * f.y * f.y) / 6.0;
    vec4 dx = vec4(-0.5 * (1.0 - f.x) * (1.0 - f.x), 1.5 * f.x * f.x - 2.0 * f.x, -1.5 * f.x * f.x + f.x + 0.5, 0.5 * f.x * f.x);
    vec4 dy = vec4(-0.5 * (1.0 - f.y) * (1.0 - f.y), 1.5 * f.y * f.y - 2.0 * f.y, -1.5 * f.y * f.y + f.y + 0.5, 0.5 * f.y * f.y);
    vec2 s = vec2(0.0);
    for (int j = 0; j < 4; j++) {
      vec4 r = vec4(hx(b + ivec2(-1, j - 1)), hx(b + ivec2(0, j - 1)), hx(b + ivec2(1, j - 1)), hx(b + ivec2(2, j - 1)));
      s += vec2(dot(r, dx) * wy[j], dot(r, wx) * dy[j]);
    }
    return s * (uN - 1.0) / uWorld;
  }
  vec2 h2(ivec2 p) { uvec2 q = uvec2(p + 32768) * uvec2(1597334673u, 3812015801u); uint n = q.x ^ q.y; n = (n ^ (n >> 15)) * 2246822519u; uint m = (n ^ (n >> 13)) * 3266489917u; return vec2(float(n >> 8), float(m >> 8)) / 16777216.0; }
  // eine Lage Streifen quer zur Richtung d: x Höhe (−1…1), yz Ableitung nach p
  vec3 gully(vec2 p, vec2 d) {
    vec2 ip = floor(p), f = p - ip; vec3 s = vec3(0.0); float w = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j)), r = h2(ivec2(ip) + ivec2(i, j)), q = f - o - r;
      float a = exp(-dot(q, q) * 2.6), ph = dot(q, d) * 6.2832 + r.x * 1.7;
      s += vec3(cos(ph), -sin(ph) * d) * a; w += a;
    }
    return s / max(w, 1e-4);
  }
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 k = ivec2(i);
    return mix(mix(h2(k).x, h2(k + ivec2(1, 0)).x, f.x), mix(h2(k + ivec2(0, 1)).x, h2(k + ivec2(1, 1)).x, f.x), f.y); }
  void main() {
    vec2 p = vUv * uWorld, g = slope(vUv * (uN - 1.0));
    float sl = length(g), mask = smoothstep(0.16, 0.6, sl);
    vec2 add = vec2(0.0); float hgt = 0.0, amp = 0.55, lam = uLam;
    // verzerrte Lage: Rinnen laufen nicht schnurgerade
    vec2 wp = p + (vec2(vn(p / uLam * 0.8), vn(p / uLam * 0.8 + 19.0)) - 0.5) * uLam * 0.7;
    for (int o = 0; o < 5; o++) {
      if (float(o) >= uOct) break;
      vec2 t = g + add; float tl = length(t);
      vec2 d = tl > 1e-4 ? vec2(-t.y, t.x) / tl : vec2(1.0, 0.0); // quer zum Hang
      vec3 e = gully(wp / lam + float(o) * 7.3, d);
      add += e.yz * amp * uAmp * mask; hgt += e.x * amp; // uAmp: 2π × Verhältnis Tiefe zu Breite der Rinnen
      amp *= 0.72; lam *= 0.5;
    }
    float r1 = vn(p / (uLam * 0.16)) * 0.6 + vn(p / (uLam * 0.07) + 5.0) * 0.4;
    gl_FragColor = vec4(clamp(add * 0.5 + 0.5, 0.0, 1.0), clamp(0.5 + hgt * 0.32 * mask, 0.0, 1.0), r1);
  }`;

// ---------- Fels ----------
// Kachelbare Normal Map für Fels (einmal beim Start auf der Grafikkarte gerechnet): gegeneinander verkippte Blöcke in drei
// Größen mit Rissen dazwischen (Zellrauschen), waagrechte Bänke, feines Korn. rg: Steigung quer und in der Höhe, b: Höhe
// (Risse dunkel), a: weiche Flecken für Farbe und Schnee. Der Gelände-Shader las vorher bis zu 96 Zufallswerte je Bildpunkt
// für ein unscharfes Rauschen; jetzt sind es zwei bis vier Texturzugriffe.
const ROCK_FRAG = `
  varying vec2 vUv;
  vec2 h2(ivec2 p, int n, int o) { p = ivec2(((p.x % n) + n) % n, ((p.y % n) + n) % n) + o * 131; uvec2 q = uvec2(p + 4096) * uvec2(1597334673u, 3812015801u); uint k = q.x ^ q.y; k = (k ^ (k >> 15)) * 2246822519u; uint m = (k ^ (k >> 13)) * 3266489917u; return vec2(float(k >> 8), float(m >> 8)) / 16777216.0; }
  float vn(vec2 p, int n, int o) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 k = ivec2(i);
    return mix(mix(h2(k, n, o).x, h2(k + ivec2(1, 0), n, o).x, f.x), mix(h2(k + ivec2(0, 1), n, o).x, h2(k + ivec2(1, 1), n, o).x, f.x), f.y); }
  float fb(vec2 p, int n, int o) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p * float(n), n, o + i); n *= 2; a *= 0.5; } return s / 0.9375; }
  // Blöcke: Höhe einer zufällig verkippten Fläche je Zelle, dazu Abstand zum Riss
  vec2 blocks(vec2 p, int n, int o) {
    p *= float(n); vec2 ip = floor(p), f = p - ip; float d1 = 9.0, d2 = 9.0, v = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = vec2(float(i), float(j)); ivec2 k = ivec2(ip) + ivec2(i, j); vec2 r = h2(k, n, o), q = c + 0.15 + 0.7 * r - f; float d = max(abs(q.x) * 0.8 + abs(q.y) * 0.35, abs(q.y) * 1.15) ;
      if (d < d1) { d2 = d1; d1 = d; vec2 t = h2(k, n, o + 7); v = t.x + dot(q, t.yx - 0.5) * 1.1; } else if (d < d2) d2 = d;
    }
    return vec2(v, smoothstep(0.0, 0.12, d2 - d1));
  }
  float rid(vec2 p, ivec2 n, int o) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 k = ivec2(i); // Wertrauschen mit eigener Kachelzahl je Achse
    #define RH(a) h2(ivec2((k.x + a.x) % n.x, (k.y + a.y) % n.y), 4096, o).x
    float v = mix(mix(RH(ivec2(0, 0)), RH(ivec2(1, 0)), f.x), mix(RH(ivec2(0, 1)), RH(ivec2(1, 1)), f.x), f.y); return v; }
  float hgt(vec2 p) {
    vec2 w = (vec2(vn(p * 5.0, 5, 40), vn(p * 5.0, 5, 41)) - 0.5) * 0.09 + (vec2(vn(p * 18.0, 18, 42), vn(p * 18.0, 18, 43)) - 0.5) * 0.03, q = fract(p + w);
    // Pfeiler und Rinnen (hochkant), Bänke (quer), verkippte Blöcke; Risse nur stellenweise offen
    float pf = 1.0 - abs(rid(q * vec2(7.0, 3.0), ivec2(7, 3), 20) * 2.0 - 1.0); pf = pf * 0.65 + (1.0 - abs(rid(q * vec2(17.0, 6.0), ivec2(17, 6), 21) * 2.0 - 1.0)) * 0.35;
    float bank = rid(q * vec2(3.0, 22.0), ivec2(3, 22), 50) * 0.6 + rid(q * vec2(7.0, 53.0), ivec2(7, 53), 51) * 0.4;
    vec2 a = blocks(q, 7, 1), b = blocks(q, 17, 2), c = blocks(q, 37, 3);
    float op = smoothstep(0.4, 0.65, vn(p * 6.0, 6, 70)), oq = smoothstep(0.35, 0.7, vn(p * 9.0, 9, 71));
    float h = pf * 0.3 + a.x * 0.2 + b.x * 0.14 + c.x * 0.07 + bank * 0.17 + fb(p, 20, 60) * 0.2;
    return h * mix(1.0, 0.72 + 0.28 * a.y, op) * mix(1.0, 0.8 + 0.2 * b.y, oq) * (0.93 + 0.07 * c.y);
  }
  void main() { // Höhe (0…2) auf drei Bytes verteilt, im vierten das grobe Rauschen: Die Neigung bildet der zweite Durchgang
    float h = clamp(hgt(vUv) * 0.5, 0.0, 0.999999); vec3 b = fract(h * vec3(1.0, 255.0, 65025.0)); b.xy -= b.yz / 255.0;
    gl_FragColor = vec4(b, fb(vUv, 5, 80));
  }`;
// Zweiter Durchgang: Neigung aus den vier Nachbarpunkten. Die Höhe fünfmal im selben Shader zu rechnen ergibt dasselbe Bild, aber
// Windows übersetzte ihn dann fast vier Sekunden lang
const ROCK_FRAG2 = `
  uniform sampler2D uH;
  float ht(ivec2 p) { return dot(texelFetch(uH, p & 511, 0).rgb, vec3(1.0, 1.0 / 255.0, 1.0 / 65025.0)) * 2.0; }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy); float h = ht(p);
    vec2 g = vec2(ht(p + ivec2(1, 0)) - ht(p - ivec2(1, 0)), ht(p + ivec2(0, 1)) - ht(p - ivec2(0, 1))) * 256.0;
    gl_FragColor = vec4(clamp(g * 0.045 + 0.5, 0.0, 1.0), clamp((h - 0.5) * 1.7 + 0.5, 0.0, 1.0), texelFetch(uH, p, 0).a);
  }`;

// ---------- Nadeln und Laub ----------
// Kachelbare Textur (1,6 × 1,6 m) für Bäume aus der Nähe. r: Zweige (hell in der Mitte, dunkel dazwischen, mit Nadeln),
// g: wie weit ein Zweig über den Rand der Etage hinausragt, b: Laubbüschel, a: Flecken für den Schnee
const NEEDLE_FRAG = `
  varying vec2 vUv;
  vec2 h2(ivec2 p, int n, int o) { p = ivec2(((p.x % n) + n) % n, ((p.y % n) + n) % n) + o * 131; uvec2 q = uvec2(p + 4096) * uvec2(1597334673u, 3812015801u); uint k = q.x ^ q.y; k = (k ^ (k >> 15)) * 2246822519u; uint m = (k ^ (k >> 13)) * 3266489917u; return vec2(float(k >> 8), float(m >> 8)) / 16777216.0; }
  float vn(vec2 p, int n, int o) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 k = ivec2(i);
    return mix(mix(h2(k, n, o).x, h2(k + ivec2(1, 0), n, o).x, f.x), mix(h2(k + ivec2(0, 1), n, o).x, h2(k + ivec2(1, 1), n, o).x, f.x), f.y); }
  // eine Lage Zweige: hängen längs v, werden zur Spitze schmaler; Nadeln als schräge Striche zu beiden Seiten
  vec2 twigs(vec2 p, int nu, int nv, int o) {
    p.x += (vn(p * 6.0, 6, o + 9) - 0.5) * 0.09;
    float u = p.x * float(nu), iu = floor(u), fu = fract(u) - 0.5; vec2 r = h2(ivec2(int(iu), 3), nu, o);
    float v = p.y * float(nv) + r.x, t = fract(v), id = h2(ivec2(int(iu), int(mod(floor(v), float(nv)))), max(nu, nv) * 7, o + 1).x;
    float w = 0.62 * (1.0 - t * t * 0.8), a = abs(fu) / w, on = 1.0 - smoothstep(0.75, 1.0, a);
    float nd = 0.5 + 0.5 * sin((p.y * 46.0 + a * w * 5.0) * 6.2832);
    float br = (1.0 - a * a * 0.75) * (0.62 + 0.38 * nd) * (0.75 + 0.5 * id) * (0.55 + 0.45 * smoothstep(0.0, 0.5, t));
    return vec2(br * on, on);
  }
  void main() {
    vec2 a = twigs(vUv, 7, 3, 1), b = twigs(vUv + vec2(0.071, 0.17), 11, 5, 2), c = twigs(vUv + vec2(0.03, 0.41), 5, 4, 3);
    float n = max(a.x, max(b.x * 0.8, c.x * 0.92));
    // Laub: helle Büschel mit dunklen Lücken, darin einzelne Blätter
    float d1 = 9.0, d2 = 9.0;
    for (int k = 0; k < 2; k++) { int N = k == 0 ? 6 : 17; vec2 q = vUv * float(N), i = floor(q), f = q - i; float m = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 e = vec2(float(x), float(y)); m = min(m, length(e + h2(ivec2(i) + ivec2(x, y), N, 20 + k) - f)); }
      if (k == 0) d1 = m; else d2 = m; }
    float leaf = clamp((1.1 - d1) * 0.75 + (0.75 - d2) * 0.6, 0.0, 1.0);
    float fr = vn(vec2(vUv.x * 26.0, 0.5), 26, 30) * 0.6 + vn(vec2(vUv.x * 60.0, 0.5), 60, 31) * 0.4;
    gl_FragColor = vec4(clamp(n * 1.1, 0.0, 1.0), fr, leaf, vn(vUv * 5.0, 5, 40) * 0.6 + vn(vUv * 13.0, 13, 41) * 0.4);
  }`;

// ---------- Räumliche Wolken ----------
// Schicht zwischen uB.x und uB.y Metern, je Bildpunkt in Schritten durchlaufen: Umriss aus derselben Textur wie die
// Wolkenschatten am Boden (sunU.uCloudTex), Ausfransung aus einem kachelbaren 3D-Rauschen, Licht durch Proben zur Sonne hin.
// Klein gerechnet (rund ein Viertel der Kantenlänge) und nur, wenn Himmel im Bild ist; der Himmel liest das Ergebnis. Jedes Bild
// versetzt die Schritte ein wenig und mischt sich mit dem vorigen (an dieselbe Stelle des Himmels gelegt): So ergeben wenige
// Schritte nach ein paar Bildern glatte Wolken.
const CLOUD_FRAG = (steps, taps) => `
  precision highp sampler3D;
  varying vec2 vUv; uniform mat4 uInv; uniform vec3 uEye, uSunD, uSunC, uAmb, uHorC; uniform vec4 uOff; uniform vec3 uB; uniform sampler2D uCov, uHist; uniform sampler3D uN3; uniform mat4 uPrev; uniform float uKeep, uJit;
  float bay(vec2 p) { ivec2 q = ivec2(p) & 3; return (float((q.x ^ q.y) << 3 & 8 | q.y << 2 & 4 | (q.x ^ q.y) & 2 | q.y >> 1 & 1) + 0.5) / 16.0; } // 4 × 4 Muster
  // Dichte: Kuppeln über den dichten Stellen der Umrisskarte (je dichter, desto höher), unten flach; Ballen aus dem
  // 3D-Rauschen (n: 0 in der Mitte, 1 zwischen den Ballen) fressen den Rand an und verziehen den Umriss
  float dens(vec3 p, float fine) {
    float h = (p.y - uB.x) / (uB.y - uB.x);
    if (h <= 0.0 || h >= 1.0) return 0.0;
    float n = texture(uN3, p * 0.00048 + vec3(uOff.x * 2.0, 0.0, uOff.y * 2.0)).r;
    vec2 q = vec2(p.x * 0.92 + p.z * 0.39, p.z * 0.92 - p.x * 0.39) * ${(1 / 8192).toFixed(8)} + uOff.xy + (n - 0.5) * 0.05;
    float c = texture2D(uCov, q).r * 0.66 + texture2D(uCov, q * 3.1 + 0.37).r * 0.34;
    c = clamp((c - uOff.z) * 4.2, 0.0, 1.0);
    float d = c * 1.3 - h * (0.35 + 0.75 * h) - 0.06;
    if (d <= 0.0) return 0.0;
    if (fine > 0.5) n = n * 0.6 + texture(uN3, p * 0.0017).r * 0.4;
    return clamp((d - n * n * 1.05) * 4.5, 0.0, 1.0) * smoothstep(0.0, 0.06, h);
  }
  float hg(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.0796; }
  void main() {
    vec4 h4 = uInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(h4.xyz / h4.w - uEye);
    if (d.y < 0.015) { gl_FragColor = vec4(0.0); return; }
    float t0 = max((uB.x - uEye.y) / d.y, 0.0), t1 = max((uB.y - uEye.y) / d.y, 0.0);
    t1 = min(t1, t0 + 6000.0);
    // im Leeren große Schritte, in der Wolke kleine (beim Eintritt einen großen zurück): glatte Ränder trotz weniger Schritte
    float big = (t1 - t0) / ${(steps * 0.5).toFixed(1)}, sm = max(big * 0.3, 40.0), jit = fract(bay(gl_FragCoord.xy) + uJit), t = t0 + big * jit, T = 1.0, in0 = 0.0; vec3 L = vec3(0.0);
    float mu = dot(d, uSunD), ph = mix(hg(mu, 0.6), hg(mu, -0.1), 0.6) * 12.0;
    for (int i = 0; i < ${steps}; i++) {
      if (t > t1) break;
      vec3 p = uEye + d * t; float ds = dens(p, 1.0);
      if (ds > 0.0 && in0 < 0.5) { in0 = 1.0; t = max(t - big + sm * (0.5 + jit), t0); continue; }
      if (ds > 0.003) {
        float od = 0.0, st = 80.0; vec3 lp = p;
        for (int k = 0; k < ${taps}; k++) { lp += uSunD * st; od += dens(lp, 0.0) * st; st *= 2.2; }
        float h = (p.y - uB.x) / (uB.y - uB.x), lit = exp(-od * 0.0075) + 0.4 * exp(-od * 0.0015);
        vec3 c = uSunC * lit * ph + uAmb * (0.5 + 0.8 * h);
        float a = 1.0 - exp(-ds * sm * 0.012);
        L += T * a * c; T *= 1.0 - a;
        if (T < 0.02) break;
      } else if (in0 > 0.5) { in0 = 0.0; t += big; continue; }
      t += in0 > 0.5 ? sm : big;
    }
    float op = (1.0 - T) * smoothstep(0.015, 0.09, d.y);
    vec3 col = (1.0 - T) > 0.001 ? L / (1.0 - T) : vec3(0.0);
    col = sqrt(1.0 - exp(-col * 1.55)); // Bildschirmwerte wie der Himmel
    col = mix(col, uHorC, clamp(t0 / 42000.0, 0.0, 0.85)); // ferne Wolken gehen im Dunst auf
    vec4 o = vec4(col * op * uB.z, op * uB.z);
    if (uKeep > 0.0) {
      vec4 q = uPrev * vec4(uEye + d * (t0 + 500.0), 1.0); vec2 v = q.xy / q.w * 0.5 + 0.5;
      if (q.w > 0.0 && v.x > 0.0 && v.x < 1.0 && v.y > 0.0 && v.y < 1.0) o = mix(o, texture2D(uHist, v), uKeep);
    }
    gl_FragColor = o;
  }`;

// ---------- Nachbearbeitung (nur Computer) ----------
const FS_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// Entfernung (Meter entlang der Blickachse) aus dem Tiefenpuffer und Lage im Kameraraum
const DEPTH_GLSL = `uniform sampler2D tD; uniform vec4 uCam; // tan(Bildwinkel/2) waagrecht und senkrecht, nah, fern
  float ez(vec2 uv) { float d = texture2D(tD, uv).x; return uCam.z * uCam.w / (uCam.w - d * (uCam.w - uCam.z)); }
  vec3 vp(vec2 uv) { float z = ez(uv); return vec3((uv * 2.0 - 1.0) * uCam.xy * z, -z); }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  // Entfernung in zwei Kanälen (für kantentreues Hochrechnen), gut auf rund 0,1 %
  vec2 packZ(float z) { float v = clamp(log2(1.0 + z) / 16.0, 0.0, 0.9999) * 255.0; return vec2(floor(v) / 255.0, fract(v)); }
  float unpackZ(vec2 p) { return exp2((p.x * 255.0 + p.y) / 255.0 * 16.0) - 1.0; }`;
// Umgebungsverdeckung (AO): wie viel des Halbraums über einem Punkt von Nachbarn verstellt ist. Halbe Auflösung, Radius wächst
// mit der Entfernung (sonst wäre er aus der Übersicht kleiner als ein Bildpunkt), weit draußen läuft sie aus.
const AO_FRAG = (n) => `varying vec2 vUv; uniform vec2 uPx; ${DEPTH_GLSL}
  void main() {
    vec3 P = vp(vUv); float z = -P.z;
    if (z > 2600.0) { gl_FragColor = vec4(1.0, packZ(z), 1.0); return; }
    vec3 a = vp(vUv + vec2(uPx.x, 0.0)) - P, b = P - vp(vUv - vec2(uPx.x, 0.0)), c = vp(vUv + vec2(0.0, uPx.y)) - P, e = P - vp(vUv - vec2(0.0, uPx.y));
    vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
    float R = clamp(z * 0.022, 0.7, 16.0), rs = R / (2.0 * z * uCam.y), ph = ign(gl_FragCoord.xy) * 6.2832, s = 0.0;
    vec2 asp = vec2(uCam.y / uCam.x, 1.0);
    for (int i = 0; i < ${n}; i++) {
      float k = (float(i) + 0.5) / ${n}.0, w = ph + float(i) * 2.39996;
      vec3 v = vp(vUv + vec2(cos(w), sin(w)) * asp * rs * k) - P;
      float d2 = dot(v, v), nd = dot(v, N) / sqrt(d2 + 1e-4);
      s += max(nd - 0.14, 0.0) * max(1.0 - d2 / (R * R), 0.0);
    }
    float ao = clamp(1.0 - s * 2.6 / ${n}.0, 0.0, 1.0);
    gl_FragColor = vec4(mix(ao, 1.0, smoothstep(900.0, 2600.0, z)), packZ(z), 1.0);
  }`;
// Rauschen der Spirale (4 × 4 Bildpunkte) kantentreu glätten
const AO_BLUR = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; ${DEPTH_GLSL}
  void main() {
    vec4 c = texture2D(tA, vUv); float z = unpackZ(c.gb), s = 0.0, w = 0.0;
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
      vec4 q = texture2D(tA, vUv + (vec2(float(i), float(j)) - 1.5) * uPx); float k = max(0.0, 1.0 - abs(unpackZ(q.gb) - z) / (z * 0.03 + 0.3)) + 1e-3;
      s += q.r * k; w += k;
    }
    gl_FragColor = vec4(s / w, c.gb, 1.0);
  }`;
// Dunst im Tal als Raum: Strahl von der Kamera bis zur Oberfläche in Schritten, Dichte fällt mit der Höhe, langsam ziehende
// Schwaden. Die Schattenhöhe der Berge (S3.shH) sagt je Schritt, ob dort Sonne hinkommt – so entstehen Lichtstrahlen
// hinter Graten. Viertel der Auflösung.
const FOG_FRAG = `varying vec2 vUv; ${DEPTH_GLSL} uniform mat4 uInvV; uniform vec3 uEye, uSunD, uSunC, uAmbC; uniform vec4 uF; uniform sampler2D uShH; uniform vec4 uShW; uniform vec2 uShUV; uniform sampler2D uCov; uniform float uWorld, uT;
  void main() {
    vec3 P = vp(vUv); float len = length(P); vec3 d = mat3(uInvV) * (P / len);
    float far = min(len, 9000.0), dt = far / 14.0, t = dt * ign(gl_FragCoord.xy), T = 1.0, mu = max(dot(d, uSunD), 0.0); vec3 L = vec3(0.0);
    float ph = 0.55 + 1.6 * mu * mu * mu * mu + 2.6 * pow(mu, 24.0);
    for (int i = 0; i < 14; i++, t += dt) {
      vec3 p = uEye + d * t; float h = p.y - uF.x;
      if (h > uF.y * 6.0 && d.y > 0.0) break;
      float n = texture2D(uCov, p.xz * 0.00031 + vec2(uT * 0.0011, uT * 0.0006) + h * 0.0004).r;
      float ds = uF.z * exp(-max(h, 0.0) / uF.y) * (0.35 + 1.3 * smoothstep(0.35, 0.7, n)) + uF.w;
      float sun = 1.0;
      if (p.x > 0.0 && p.z > 0.0 && p.x < uWorld && p.z < uWorld) sun = smoothstep(-25.0, 25.0, p.y - dot(texture2D(uShH, p.xz * uShUV.x + uShUV.y), uShW));
      float a = 1.0 - exp(-ds * dt);
      L += T * a * (uAmbC + uSunC * sun * ph); T *= 1.0 - a;
    }
    gl_FragColor = vec4(L, T);
  }`;
// Lichtschein (Bloom): Leuchtendes steht im Alpha-Kanal des Bildes (1 − Leuchtkraft: Fenster, Lampen, Sonne) – ohne
// Helligkeitsschwelle, sonst würde der ganze sonnige Schnee überstrahlen. Verkleinern und wieder hochrechnen.
const BLOOM_DOWN = (first) => `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx;
  vec3 g(vec2 o) { vec4 c = texture2D(tC, vUv + o * uPx); return ${first ? 'c.rgb * c.rgb * (1.0 - c.a)' : 'c.rgb'}; }
  void main() { gl_FragColor = vec4((g(vec2(-1.0, -1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, 1.0))) * 0.25, 1.0); }`;
const BLOOM_UP = `varying vec2 vUv; uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uK;
  void main() {
    vec3 s = texture2D(tC, vUv).rgb * 4.0;
    for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 o = vec2(cos(a), sin(a)); s += texture2D(tC, vUv + o * uPx).rgb * 2.0 + texture2D(tC, vUv + vec2(o.x - o.y, o.x + o.y) * uPx).rgb; }
    gl_FragColor = vec4(s / 16.0 * uK + texture2D(tB, vUv).rgb, 1.0);
  }`;
// Schlussdurchgang: setzt alles zusammen. Was gerade nicht läuft, schaltet uOn ab (x Umgebungsverdeckung, y Dunst, z Lichtschein,
// w Bewegungsunschärfe); ein einziger Shader, damit im Spiel nichts nachübersetzt werden muss
const FINAL_FRAG = `
  uniform vec4 uOn; varying vec2 vUv; uniform sampler2D tC, tA, tF, tB; uniform vec4 uAoR; uniform vec2 uFogPx; uniform float uAo, uBloom, uSeed; ${DEPTH_GLSL}
  uniform mat4 uReproj; uniform vec3 uMb; // Bildpunkt jetzt → voriges Bild; Stärke, ab Entfernung, voll ab
  void main() {
    vec4 c = texture2D(tC, vUv); vec3 col = c.rgb; float z = 0.0;
    if (uOn.x + uOn.w > 0.0) z = ez(vUv);
    if (uOn.w > 0.0) {
      vec4 q = uReproj * vec4(vUv * 2.0 - 1.0, texture2D(tD, vUv).x * 2.0 - 1.0, 1.0);
      vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * uMb.x * smoothstep(uMb.y, uMb.z, z);
      float l = length(v); v *= min(1.0, 0.045 / max(l, 1e-5));
      if (l > 0.0008) {
        float j = ign(gl_FragCoord.xy) - 0.5; vec3 s = col; float w = 1.0;
        for (int i = 0; i < 8; i++) { vec2 o = vUv - v * ((float(i) + 0.5 + j) / 8.0 - 0.15); float k = step(uMb.y, ez(o)); s += texture2D(tC, o).rgb * k; w += k; }
        col = s / w;
      }
    }
    if (uOn.x > 0.0) { // vier Nachbarn der halben Auflösung, kantentreu
      vec2 f = vUv * uAoR.xy - 0.5, b = floor(f), r = f - b; float s = 0.0, w = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 o = vec2(float(i & 1), float(i >> 1)); vec4 q = texture2D(tA, (b + o + 0.5) * uAoR.zw);
        float k = (o.x > 0.5 ? r.x : 1.0 - r.x) * (o.y > 0.5 ? r.y : 1.0 - r.y) * (max(0.0, 1.0 - abs(unpackZ(q.gb) - z) / (z * 0.04 + 0.4)) + 0.02) + 1e-5;
        s += q.r * k; w += k;
      }
      float ao = mix(1.0, s / w, uAo * (1.0 - 0.6 * (1.0 - c.a)));
      col *= mix(vec3(0.42, 0.5, 0.64), vec3(1.0), ao); // Schatten im Winkel leicht bläulich (Himmelslicht)
    }
    if (uOn.y > 0.0) {
      vec4 f = (texture2D(tF, vUv + vec2(-0.75, -0.75) * uFogPx) + texture2D(tF, vUv + vec2(0.75, -0.75) * uFogPx) + texture2D(tF, vUv + vec2(-0.75, 0.75) * uFogPx) + texture2D(tF, vUv + vec2(0.75, 0.75) * uFogPx)) * 0.25;
      col = col * f.a + f.rgb;
    }
    if (uOn.z > 0.0) { vec3 b = sqrt(max(texture2D(tB, vUv).rgb * uBloom, 0.0)); col = 1.0 - (1.0 - min(col, 1.0)) * (1.0 - min(b, 1.0)); }
    gl_FragColor = vec4(col + (ign(gl_FragCoord.xy + uSeed) - 0.5) / 255.0, 1.0);
  }`;

// Leuchtende additive Teile (Lichtpunkte, Lichtscheine): Der Alpha-Kanal darunter bleibt stehen (Fenster und Lampen behalten ihren
// Lichtschein); mit glow > 0 leuchten sie selbst (Feuerwerk, Funken).
function glowBlend(mat, glow) {
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.SrcAlphaFactor; mat.blendDst = THREE.OneFactor;
  mat.blendEquationAlpha = glow ? THREE.ReverseSubtractEquation : THREE.AddEquation;
  mat.blendSrcAlpha = glow ? THREE.OneFactor : THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
  return mat;
}

// Was jede Stufe nutzt. clouds: Schritte der räumlichen Wolken (0: Wolkenbilder wie früher); ao: Proben; fog: Lichtstrahlen;
// bloom: Lichtschein; blur: Bewegungsunschärfe beim Selbstfahren (die letzten vier nur am Computer)
const DEPTH_U = () => ({ tD: { value: null }, uCam: { value: new THREE.Vector4() } }), VEC2 = () => ({ value: new THREE.Vector2() });
const FXQ = {
  minimal: { clouds: 0, ao: 0, fog: false, bloom: false, blur: false },
  niedrig: { clouds: 0, ao: 0, fog: false, bloom: false, blur: false },
  mittel: { clouds: 10, ao: 0, fog: false, bloom: true, blur: false },
  hoch: { clouds: 20, ao: 6, fog: true, bloom: true, blur: true },
  ultra: { clouds: 28, ao: 14, fog: true, bloom: true, blur: true },
};

const FX = {
  post: false,     // Bild läuft über eigene Bildpuffer (Computer); Handys zeichnen direkt auf den Bildschirm
  film: true,      // Schalter „Filmeffekte“ im Menü (Umgebungsverdeckung, Lichtstrahlen, Lichtschein, Bewegungsunschärfe)
  mats: {}, rts: {}, frameN: 0,
  trocken: false,  // Bild rechnen, aber nur die Shader anmelden statt zu zeichnen (S3.bereit in shader.js)
  offen: new Map(), // Vorberechnungen auf der Grafikkarte, die das nächste gezeichnete Bild braucht (spaeter, nachholen)

  init(S) {
    this.S = S; this.R = S.renderer;
    this.film = Store.get('gipfelglueck-film') !== '0';
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.scene.matrixWorldAutoUpdate = false;
    const ext = this.R.extensions;
    this.half = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.prevVP = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.invVP = new THREE.Matrix4(); this.m4 = new THREE.Matrix4(); this.clVP = new THREE.Matrix4(); this.clLast = null;
    this.skyU = { uCl: { value: null }, uClOn: { value: 0 }, uClRes: { value: new THREE.Vector2(1, 1) } };
  },
  // Einstellungen der Stufe; am Handy nie Nachbearbeitung
  get q() { return FXQ[this.S.quality] || FXQ.niedrig; },
  get tier() { return this.post && this.film ? this.q : FXQ.niedrig; },
  setFilm(v) { this.film = v; Store.set('gipfelglueck-film', v ? '1' : '0'); this.reset(); },

  // Material eines Durchgangs; frag und uniforms sind Funktionen und laufen nur beim ersten Mal (draw kommt in jedem Bild vorbei)
  mat(key, frag, uniforms) {
    return this.mats[key] || (this.mats[key] = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag(), uniforms: uniforms(), depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  },
  rt(key, w, h, o = {}) {
    let t = this.rts[key];
    if (t && t.width === w && t.height === h) return t;
    if (t) { t.setSize(w, h); return t; }
    t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
    return (this.rts[key] = t);
  },
  free(keys) { for (const k of keys) if (this.rts[k]) { if (this.rts[k].depthTexture) this.rts[k].depthTexture.dispose(); this.rts[k].dispose(); delete this.rts[k]; } },
  // neue Stufe oder Schalter: alle Puffer weg (entstehen bei Bedarf neu), fehlende Shader übersetzen
  reset() { this.free(Object.keys(this.rts)); this.skyU.uCl.value = null; this.skyU.uClOn.value = 0; this.clLast = null; if (this.S.G) this.warm(); },
  pass(mat, target) { const R = this.R; this.quad.material = mat; R.setRenderTarget(target); R.render(this.scene, this.cam); },
  // Vorberechnete Texturen erst kurz vor dem nächsten Bild füllen: Bis dahin sind ihre Shader nebenher fertig geworden. Sofort
  // gezeichnet, hielte jede den Aufbau an. Kommt dieselbe noch einmal (neues Spiel), gilt nur die letzte
  // (weg gibt dann frei, was die überholte noch hielt)
  spaeter(key, fn, weg) { const o = this.offen.get(key); if (o && o.weg) o.weg(); this.offen.set(key, { fn, weg }); },
  nachholen() {
    if (!this.offen.size) return;
    const R = this.R, prev = R.getRenderTarget(), L = [...this.offen.values()]; this.offen.clear();
    for (const o of L) { o.fn(); if (o.weg) o.weg(); }
    R.setRenderTarget(prev);
  },

  // ---------- Erosionsrelief ----------
  bakeErosion() {
    const S = this.S, R = this.R, U = S.terrU, size = S.lowMem ? 512 : S.isMobile() ? 1024 : 2048;
    const H = S.visH(), ht = new THREE.DataTexture(Float32Array.from(H), HN, HN, THREE.RedFormat, THREE.FloatType);
    ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.needsUpdate = true;
    if (this.er && this.er.width !== size) { this.er.dispose(); this.er = null; }
    if (!this.er) {
      this.er = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      this.er.texture.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
    }
    const m = this.eroMat(), u = m.uniforms, world = WORLD, er = this.er;
    this.spaeter('ero', () => {
      u.uH.value = ht; u.uWorld.value = world; u.uLam.value = clamp(world / 40, 150, 260); u.uOct.value = size >= 2048 ? 4 : size >= 1024 ? 3 : 2;
      this.pass(m, er); u.uH.value = null;
    }, () => ht.dispose());
    U.uErTex.value = er.texture;
    // Geländehöhe für Spiegelungen im Wasser und Lichtstrahlen: über Meereshöhe BASE_ALT, halbe Genauigkeit reicht dafür
    const hf = new Uint16Array(HN * HN); for (let i = 0; i < hf.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(H[i] - BASE_ALT);
    if (!this.htTex) { this.htTex = new THREE.DataTexture(hf, HN, HN, THREE.RedFormat, THREE.HalfFloatType); this.htTex.minFilter = this.htTex.magFilter = THREE.LinearFilter; }
    else this.htTex.image.data.set(hf);
    this.htTex.needsUpdate = true; U.uHt.value = this.htTex; U.uHtUV.value.set((HN - 1) / (HN * WORLD), 0.5 / HN, BASE_ALT);
  },

  // Kachelbare Texturen für Fels und Bäume, je Sitzung einmal gerechnet (nach einem Verlust der Grafik neu)
  bakeTiles() {
    const R = this.R, S = this.S, fresh = !this.rk;
    if (!fresh && !S.tnLost) return;
    const make = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); t.texture.anisotropy = this.post ? 4 : 1; return t; };
    if (fresh) { this.rk = make(512); this.nd = make(256); }
    this.spaeter('kacheln', () => {
      const h = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), m = this.rockMat2();
      this.pass(this.rockMat(), h); m.uniforms.uH.value = h.texture; this.pass(m, this.rk); m.uniforms.uH.value = null; h.dispose();
      this.pass(this.needleMat(), this.nd);
    });
    S.terrU.uRockTex.value = this.rk.texture; S.treeSnowU.uFolTex.value = this.nd.texture;
  },

  // ---------- Wolken ----------
  noise3() {
    if (this.n3) return this.n3;
    // kachelbares 3D-Rauschen (32³): umgekehrtes Zellrauschen in zwei Größen und Wertrauschen
    const N = 32, D = new Uint8Array(N * N * N), r = mulberry32(4711);
    const cells = (C) => { const p = new Float32Array(C * C * C * 3); for (let i = 0; i < p.length; i++) p[i] = r(); return (x, y, z) => {
      const fx = x / N * C, fy = y / N * C, fz = z / N * C, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz); let m = 9;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = ix + a, Y = iy + b, Z = iz + c, k = ((((Z + C) % C) * C + (Y + C) % C) * C + (X + C) % C) * 3;
        const dx = X + p[k] - fx, dy = Y + p[k + 1] - fy, dz = Z + p[k + 2] - fz, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d;
      }
      return Math.min(1, Math.sqrt(m)); }; };
    const a = cells(3), b = cells(6), c = cells(12);
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) D[o++] = clamp((a(x, y, z) * 0.55 + b(x, y, z) * 0.3 + c(x, y, z) * 0.15) * 285, 0, 255);
    const t = new THREE.Data3DTexture(D, N, N, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    return (this.n3 = t);
  },
  // Ist Himmel im Bild? Höchster Sichtstrahl an den Bildecken (in der üblichen Bauansicht liegt er unter dem Horizont)
  skyInView(cam) {
    const v = this._v || (this._v = new THREE.Vector3()); let m = -1;
    for (let i = 0; i < 4; i++) { v.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 1).unproject(cam).sub(cam.position).normalize(); if (v.y > m) m = v.y; }
    return m > 0.015;
  },
  clouds(cam) {
    const S = this.S, n = this.q.clouds, U = this.skyU, G = S.G;
    const vol = n > 0 && !S.lowMem; this.volClouds = vol;
    if (!vol) { U.uClOn.value = 0; return; }
    const base = Math.max(BASE_ALT + 2300, (CURMAP ? CURMAP.town.y : BASE_ALT) + 2100), fade = 1 - smoothstep(base - 500, base - 100, cam.position.y);
    const wth = G.weather, thr = wth === 'sonne' ? 0.5 : wth === 'foehn' ? 0.53 : wth === 'wolken' ? 0.4 : 0.18;
    if (fade <= 0 || !this.skyInView(cam)) { U.uClOn.value = 0; return; }
    const mob = !this.post, k = mob ? 5 : 3.5, w = Math.max(64, Math.min(640, Math.ceil(S.W * S.dprCur / k))), h = Math.max(64, Math.min(640, Math.ceil(S.H * S.dprCur / k)));
    const steps = this.cloudSteps();
    const m = this.cloudMat(steps, mob), u = m.uniforms;
    const night = S.night, sky = S.skyMat.uniforms, dim = wth === 'sonne' || wth === 'foehn' ? 1 : wth === 'wolken' ? 0.7 : 0.4;
    this.invVP.copy(cam.projectionMatrixInverse).premultiply(cam.matrixWorld);
    u.uEye.value.copy(cam.position); u.uSunD.value.copy(S.sunDir); u.uSunC.value.copy(S.sun.color).multiplyScalar((night > 0.6 ? 0.05 : (1 - night) * 0.95) * dim);
    const sq = (c, a, k2) => c.setRGB(a.r * a.r * k2, a.g * a.g * k2, a.b * a.b * k2);
    sq(u.uAmb.value, sky.hor.value, 0.29 + 0.08 * dim); u.uHorC.value.copy(sky.hor.value);
    const c = S.sunU.uCloud.value; u.uOff.value.set(c.x, c.y, thr, 0); u.uB.value.set(base, base + (dim < 0.5 ? 700 : 1000), fade);
    u.uCov.value = S.sunU.uCloudTex.value; u.uN3.value = this.noise3();
    // zwei Bilder im Wechsel: eines ist das vorige. Nach einem Sprung (Wetter, Uhrzeit, neue Größe, Himmel war nicht im Bild) von vorn
    const T = S.photoT || G.time, R = this.R, prev = R.getRenderTarget(), ac = R.autoClear, i = this.frameN & 1, L = this.clLast;
    const t = this.rt('cl' + i, w, h, { type: this.half }), old = this.rts['cl' + (1 - i)], keep = L && old && old.width === w && old.height === h && L.n === this.frameN - 1 && L.w === wth && Math.abs(L.t - T) < 6;
    u.uKeep.value = keep ? (this.half === THREE.HalfFloatType ? 0.9 : 0.75) : 0; u.uHist.value = keep ? old.texture : null; u.uJit.value = (this.frameN * 0.6180339887) % 1;
    u.uPrev.value.copy(this.clVP); this.clVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.clLast = { n: this.frameN, w: wth, t: T };
    R.autoClear = false; this.pass(m, t); R.setRenderTarget(prev); R.autoClear = ac;
    U.uCl.value = t.texture; U.uClOn.value = 1;
  },

  // ---------- Bild zeichnen ----------
  // Nachbearbeitung einrichten: am Computer zeichnet die Szene in einen Bildpuffer mit Kantenglättung. isXRRenderTarget lässt
  // three.js dabei dieselben Shader wie für den Bildschirm benutzen (Tonwertkurve und Farbraum schon angewendet): gleiche
  // Farben auf allen Stufen, kein Neuübersetzen, und der Puffer braucht nur 8 Bit je Kanal wie der Bildschirm.
  mainRT(w, h) {
    let t = this.rts.main;
    if (t && t.width === w && t.height === h) return t;
    if (t) { t.dispose(); t.depthTexture.dispose(); }
    t = new THREE.WebGLRenderTarget(w, h, { samples: Math.min(4, this.R.capabilities.maxSamples || 4), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    t.isXRRenderTarget = true;
    return (this.rts.main = t);
  },
  draw() {
    const S = this.S, R = this.R, cam = S.camera;
    if (this.trocken) { R.setRenderTarget(null); R.compile(S.scene, cam); return; }
    this.nachholen();
    R.info.autoReset = false; if (!Bench.on) R.info.reset();
    this.frameN++;
    R.getDrawingBufferSize(this.skyU.uClRes.value);
    if (S.G) this.clouds(cam);
    for (const s of S.clouds) s.visible = !this.volClouds;
    // Ohne Effekt, der das fertige Bild braucht, direkt auf den Bildschirm: Der Umweg über einen eigenen Puffer kostet auf „Hoch“
    // rund ein Zehntel der Grafikzeit, auf „Mittel“ lohnt er nur, wenn abends etwas leuchtet oder die Sonne im Bild steht
    if (!this.post || !this.film || this.broken || !this.needPost(cam)) { R.render(S.scene, cam); this.wasRide = false; return; }
    const w = this.skyU.uClRes.value.x, h = this.skyU.uClRes.value.y, main = this.mainRT(w, h);
    R.setRenderTarget(main);
    if (this.okRT !== main) { // neuer Puffer: Kann die Grafikkarte ihn nicht, geht es ohne Nachbearbeitung weiter
      const gl = R.getContext();
      if (!gl.isContextLost() && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.broken = true; R.setRenderTarget(null); this.free(['main']); R.render(S.scene, cam); return; }
      this.okRT = main;
    }
    R.render(S.scene, cam);
    R.autoClear = false;
    this.postPass(cam, main, w, h);
    R.setRenderTarget(null); R.autoClear = true;
    this.prevVP.copy(this.vp);
  },
  // Materialien der Durchgänge
  eroMat() { return this.mat('ero', () => EROSION_FRAG, () => ({ uH: { value: null }, uN: { value: HN }, uWorld: { value: 1 }, uLam: { value: 160 }, uOct: { value: 4 }, uAmp: { value: 0.75 } })); },
  rockMat() { return this.mat('rock', () => ROCK_FRAG, () => ({})); },
  rockMat2() { return this.mat('rock2', () => ROCK_FRAG2, () => ({ uH: { value: null } })); },
  needleMat() { return this.mat('needle', () => NEEDLE_FRAG, () => ({})); },
  cloudMat(steps, mob) { return this.mat('cloud' + steps, () => CLOUD_FRAG(steps, mob ? 2 : 3), () => ({ uInv: { value: this.invVP }, uEye: { value: new THREE.Vector3() }, uSunD: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHorC: { value: new THREE.Color() }, uOff: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector3() }, uCov: { value: null }, uN3: { value: null }, uHist: { value: null }, uPrev: { value: new THREE.Matrix4() }, uKeep: { value: 0 }, uJit: { value: 0 } })); },
  aoMat(n) { return this.mat('ao' + n, () => AO_FRAG(n), () => ({ ...DEPTH_U(), uPx: VEC2() })); },
  aoBlurMat() { return this.mat('aoBlur', () => AO_BLUR, () => ({ ...DEPTH_U(), tA: { value: null }, uPx: VEC2() })); },
  fogMat() { return this.mat('fog', () => FOG_FRAG, () => ({ ...DEPTH_U(), uInvV: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uSunD: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uAmbC: { value: new THREE.Color() }, uF: { value: new THREE.Vector4() }, uShH: { value: null }, uShW: { value: new THREE.Vector4() }, uShUV: VEC2(), uCov: { value: null }, uWorld: { value: 1 }, uT: { value: 0 } })); },
  downMat(i) { return this.mat('bd' + i, () => BLOOM_DOWN(!i), () => ({ tC: { value: null }, uPx: VEC2() })); },
  upMat(i) { return this.mat('bu' + i, () => BLOOM_UP, () => ({ tC: { value: null }, tB: { value: null }, uPx: VEC2(), uK: { value: 1 } })); },
  finMat() { return this.mat('fin', () => FINAL_FRAG, () => ({ ...DEPTH_U(), uOn: { value: new THREE.Vector4() }, tC: { value: null }, tA: { value: null }, tF: { value: null }, tB: { value: null }, uAoR: { value: new THREE.Vector4() }, uFogPx: VEC2(), uAo: { value: 0.85 }, uBloom: { value: 1 }, uSeed: { value: 0 }, uReproj: { value: new THREE.Matrix4() }, uMb: { value: new THREE.Vector3() } })); },
  // Shader der Stufe schon beim Laden übersetzen lassen (der Browser tut das nebenher): Sonst stockt das Bild, wenn abends zum
  // ersten Mal etwas leuchtet oder der Himmel ins Bild kommt. Das Ziel zählt mit: three.js übersetzt je Farbraum eigens.
  warm() {
    const R = this.R, S = this.S, q = this.q, mob = !this.post, prev = R.getRenderTarget(), small = this.rt('warm', 4, 4), list = [];
    if (q.clouds && !S.lowMem) list.push(this.cloudMat(this.cloudSteps(), mob));
    if (this.post && this.film) {
      if (q.ao) list.push(this.aoMat(q.ao), this.aoBlurMat());
      if (q.fog) list.push(this.fogMat());
      if (q.bloom) list.push(this.downMat(0), this.downMat(1), this.upMat(0));
    }
    const go = (m, t) => { if (m.userData.warm) return; m.userData.warm = true; this.quad.material = m; R.setRenderTarget(t); R.compile(this.scene, this.cam); };
    for (const m of list) go(m, small);
    if (this.post && this.film && (q.ao || q.bloom)) go(this.finMat(), null);
    R.setRenderTarget(prev); this.free(['warm']);
  },
  cloudSteps() { return this.post ? this.q.clouds : Math.min(this.q.clouds, 12); },
  // Braucht dieses Bild die Nachbearbeitung? Merkt sich nebenbei, wie stark es leuchtet (glow) und wie dicht der Taldunst ist
  needPost(cam) {
    const S = this.S, Q = this.q, G = S.G;
    this.glow = Q.bloom && G ? Math.max(S.night, S.sunset(S.photoT ?? G.time) * 0.6, this.sunInView(cam) * (1 - S.night)) : 0;
    return !!G && ((Q.ao > 0 && S.cam.dist < 3000) || (Q.fog && S.mist > 0.02) || this.glow > 0.03 || (Q.blur && !!S.ride));
  },
  postPass(cam, main, w, h) {
    const S = this.S, Q = this.tier, day = 1 - S.night, G = S.G;
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0];
    const cv = (u) => { u.tD.value = main.depthTexture; u.uCam.value.set(tx, ty, cam.near, cam.far); };
    // Umgebungsverdeckung
    let ao = null; const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    if (Q.ao && G && S.cam.dist < 3000) { // aus der Übersicht wäre nichts davon zu sehen
      const near = { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, a = this.rt('ao', hw, hh, near); ao = this.rt('aoB', hw, hh, near);
      const m = this.aoMat(Q.ao); cv(m.uniforms); m.uniforms.uPx.value.set(1 / hw, 1 / hh); this.pass(m, a);
      const b = this.aoBlurMat(); cv(b.uniforms); b.uniforms.tA.value = a.texture; b.uniforms.uPx.value.set(1 / hw, 1 / hh); this.pass(b, ao);
    }
    // Lichtstrahlen und Taldunst
    let fog = null; const mist = Q.fog && G ? S.mist || 0 : 0;
    if (mist > 0.02 && S.shTex) {
      const fw = Math.ceil(w / 4), fh = Math.ceil(h / 4);
      fog = this.rt('fog', fw, fh, { type: this.half });
      const m = this.fogMat(), u = m.uniforms;
      cv(u); u.uInvV.value.copy(cam.matrixWorld); u.uEye.value.copy(cam.position); u.uSunD.value.copy(S.sunDir);
      const hor = S.skyMat.uniforms.hor.value, sc = S.skyMat.uniforms.sunCol.value;
      u.uAmbC.value.copy(hor).multiplyScalar(0.62); u.uSunC.value.copy(sc).multiplyScalar(0.34 * day);
      const val = CURMAP ? CURMAP.town.y : BASE_ALT;
      u.uF.value.set(val, 130, mist * 0.00042, mist * 0.000006); u.uShH.value = S.shTex; u.uShW.value.copy(S.shW); u.uShUV.value.copy(S.sunU.uSunUV.value);
      u.uCov.value = S.sunU.uCloudTex.value; u.uWorld.value = WORLD; u.uT.value = S.waterU.uTime.value;
      this.pass(m, fog);
    }
    // Lichtschein: nur wenn etwas leuchtet (Dämmerung, Nacht) oder die Sonne im Bild steht
    let bl = null;
    if (this.glow > 0.03) {
      const o = { type: this.half }, lv = []; let pw = w, ph2 = h, src = main.texture;
      for (let i = 0; i < 4; i++) {
        const dw = Math.max(2, Math.ceil(w / (4 << i))), dh = Math.max(2, Math.ceil(h / (4 << i))), t = this.rt('b' + i, dw, dh, o);
        const m = this.downMat(i); m.uniforms.tC.value = src; m.uniforms.uPx.value.set(1 / pw, 1 / ph2);
        this.pass(m, t); lv.push(t); src = t.texture; pw = dw; ph2 = dh;
      }
      for (let i = 2; i >= 0; i--) {
        const t = this.rt('u' + i, lv[i].width, lv[i].height, o), m = this.upMat(i);
        m.uniforms.tC.value = src; m.uniforms.tB.value = lv[i].texture; m.uniforms.uPx.value.set(1 / lv[i + 1].width, 1 / lv[i + 1].height); this.pass(m, t); src = t.texture;
      }
      bl = src;
    }
    // Bewegungsunschärfe nur beim Selbstfahren; wer im System „Bewegung reduzieren“ eingestellt hat, sieht sie nie
    const r = S.ride, blur = Q.blur && r && this.frameN > 2 && this.wasRide && !this.calm();
    this.wasRide = !!r;
    const f = this.finMat(), u = f.uniforms;
    u.uOn.value.set(ao ? 1 : 0, fog ? 1 : 0, bl ? 1 : 0, blur ? 1 : 0);
    cv(u); u.tC.value = main.texture;
    if (ao) { u.tA.value = ao.texture; u.uAoR.value.set(hw, hh, 1 / hw, 1 / hh); u.uAo.value = (0.6 + 0.3 * day) * (1 - smoothstep(2200, 3000, S.cam.dist)); }
    if (fog) { u.tF.value = fog.texture; u.uFogPx.value.set(1 / fog.width, 1 / fog.height); }
    if (bl) { u.tB.value = bl; u.uBloom.value = 0.5; }
    if (blur) {
      this.m4.copy(this.vp).invert(); u.uReproj.value.multiplyMatrices(this.prevVP, this.m4);
      const fp = r.fp || r.lift; u.uMb.value.set(clamp(0.5 / 60 / Math.max(S.lastDt || 1 / 60, 1 / 240), 0.15, 1), fp ? 3 : 16, fp ? 12 : 30); // Figur und Ski bleiben scharf
    }
    this.pass(f, null);
  },
  calm() { if (this._calm === undefined) { try { this._calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { this._calm = false; } } return this._calm; },
  // Wie nah steht die Sonne am Bild (0…1)? Ihr Schein reicht über den Rand
  sunInView(cam) {
    const S = this.S; if (!S.sunDir || S.skyMat.uniforms.sunAmt.value < 0.3) return 0;
    const v = this._v2 || (this._v2 = new THREE.Vector3()), f = this._v3 || (this._v3 = new THREE.Vector3()); cam.getWorldDirection(f);
    if (f.dot(S.sunDir) < 0.2) return 0;
    v.copy(cam.position).addScaledVector(S.sunDir, 1000).project(cam);
    return 1 - smoothstep(1.0, 1.3, Math.max(Math.abs(v.x), Math.abs(v.y)));
  },
};
