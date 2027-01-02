'use strict';
// 3D-Darstellung mit three.js

let TEX = 2048;               // Kantenlänge der Geländetextur (S3.splatRes: 4096 ab „Hoch“, sonst 2048)
const QUAL = {
  minimal: { name: 'Minimal', fol: 0, coarse: 0, close: 0, dpr: 0.75, shadow: 0, treeShadow: false, mesh: 1, std: false, trees: 0.35, lod: 700, town: 0, haus: 350, comp: 0, fill: 0, fillM: 0, fillFar: 0, treePx: 26, sparkle: false, powder: false, tex: 2048, far: 0.6, rib: 0.35 },
  niedrig: { name: 'Niedrig', fol: 0, coarse: 0, close: 0, dpr: 1, shadow: 0, treeShadow: false, mesh: 1, std: false, trees: 0.55, lod: 1100, town: 0, haus: 600, comp: 0, fill: 0, fillM: 0, fillFar: 0, treePx: 18, sparkle: false, powder: false, tex: 2048 },
  mittel:  { name: 'Mittel', fol: 160, coarse: 0, close: 70, dpr: 1.5, shadow: 1024, treeShadow: false, mesh: 1, std: false, trees: 0.8, lod: 1700, town: 260, haus: 1100, comp: 2, fill: 2, fillM: 0, fillFar: 1000, treePx: 12, sparkle: false, powder: true, tex: 2048 },
  hoch:    { name: 'Hoch', fol: 260, coarse: 1800, close: 130, dpr: 2, shadow: 2048, treeShadow: true, mesh: 2, std: true, trees: 1, lod: 2600, town: 380, haus: 1700, comp: 2, fill: 6, fillM: 2, fillFar: 1500, treePx: 12, sparkle: false, powder: true, tex: 4096 },
  ultra:   { name: 'Ultra', fol: 340, coarse: 3000, close: 200, dpr: 2.5, shadow: 4096, treeShadow: true, mesh: 2, std: true, trees: 1, lod: 4200, town: 520, haus: 2400, comp: 3, fill: 6, fillM: 3, fillFar: 1800, treePx: 8, sparkle: true, powder: true, tex: 4096 },
};
const CARRIER_S = CARRIER_SCALE;
const HANGHAUS = new Set(['knopf_f', 'tor_f', 'licht_f', 'buehne_f', 'schlossh_f', 'bang_f', 'iw8_f', 'iw0_f']); // stecken tief im Hang: Die feste Nullhöhe gilt, auch wenn der Boden bergseits viel höher liegt
// Ortsnamen echter Karten: größte Kameraentfernung (Meter) je Rang: Hauptort, Stadt, Dorf, Weiler
const PLACE_FAR = [Infinity, 12000, 9000, 3000];
// coarse: ab dieser Entfernung (m) zeichnen Geländekacheln des feinen Netzes (mesh 2) nur jeden zweiten Punkt – in der
// Ferne wären die Dreiecke nur wenige Bildpunkte groß, und der Gelände-Shader liefe an ihren Kanten vielfach doppelt
// rib: Pistenbänder lassen Reihen weg, wo das Band dadurch höchstens so viele Meter abweicht (S3.ribbonRows); ohne Angabe
// alle Reihen. In riesigen Gebieten (200 Pisten) sind die Bänder sonst der größte Teil aller Dreiecke
// far: Faktor für die Reichweiten der Lift- und Figurenmodelle (LIFT_LOD, FIG_LOD), nur auf „Minimal“ unter 1
// close: Reichweite der Nahstufe (Nahmodelle von Fahrzeugen und Figuren) in Metern zur Kamera; 0 = keine Nahstufe
// fill/fillM: Füllbäume je Baum im Wald (Desktop/Handy, S3.fillN): nur gezeichnet, machen das Kronendach dicht. Ihre
// Fernbilder entstehen je Baum-Region in Zeitscheiben bis fillFar Metern (S3.fillStep), ab 55 % davon nur jeder zweite;
// weiter draußen zeigt der Waldteppich des Geländes den Wald (viele winzige Fernbilder übereinander kosten viel)
// Detailstufen der Lifte (Meter zur Kamera): Fahrzeuge voll bis near, einfach bis far; Stützen voll bis pylon; Stationen voll bis station
// Nahstufe der Ortshäuser echter Karten: Kachelgröße, größte Kameraentfernung, Abstand über dem Radius (QUAL.town) bis zum Wegräumen
// haus: Reichweite der nach Fotos gebauten Häuser (FRIDINGEN in fridingen.js) in Metern zur Kamera, dahinter Fernmodelle
// Feinteile (S3.feinSort): Dicke der Dreiecke in Metern, nach der sie gruppiert sind, und ab wie viel Bildpunkten Dicke gezeichnet wird
// Werte je Dreieck (w Zahlen) an den Platz nach[i] umräumen (feinSort); die häufigen Breiten ausgeschrieben
function umordnen(q, w, nach) {
  const r = new q.constructor(q.length), n = nach.length;
  if (w === 9) for (let i = 0, o = 0; i < n; i++, o += 9) { const t = nach[i] * 9; r[t] = q[o]; r[t + 1] = q[o + 1]; r[t + 2] = q[o + 2]; r[t + 3] = q[o + 3]; r[t + 4] = q[o + 4]; r[t + 5] = q[o + 5]; r[t + 6] = q[o + 6]; r[t + 7] = q[o + 7]; r[t + 8] = q[o + 8]; }
  else if (w === 6) for (let i = 0, o = 0; i < n; i++, o += 6) { const t = nach[i] * 6; r[t] = q[o]; r[t + 1] = q[o + 1]; r[t + 2] = q[o + 2]; r[t + 3] = q[o + 3]; r[t + 4] = q[o + 4]; r[t + 5] = q[o + 5]; }
  else for (let i = 0; i < n; i++) for (let j = 0, o = i * w, t = nach[i] * w; j < w; j++) r[t + j] = q[o + j];
  return r;
}
const FEIN = [0.7, 0.5, 0.36, 0.26, 0.18, 0.13, 0.095, 0.07, 0.05, 0.035, 0.02, 0], FEIN_PX = { mittel: 1.2, hoch: 0.8, ultra: 0.5 };
const TOWN_LOD = { cell: 96, dist: 750, keep: 220, weit: 1.25 };
const FIG_LOD = { near: 80, mid: 350 }; // Meter zur Kamera je Figur: Nahmodell bis near (nur wenn QUAL.close > 0), Mittelstufe bis mid, darüber Fernstufe
const LIFT_LOD = { near: 350, far: 2500, pylon: 700, station: 1200 };
const LOWMEM_DAYS = 14; // so lange nach einem Absturz bleibt ein Handy oder Tablet auf der sparsamen Grafik
const TERRAIN_TILES = 8; // Gelände in 8×8 Kacheln (Sichtbarkeitsprüfung je Kachel)
const ORT_NAH = 70; // m: so nah bekommen die Laubbäume der Orte ihr feines Modell (ortTeilen)
const TREE_CHUNK = 320;  // Wald-Chunks in Metern
const IMP_W = 9, IMP_H = 16; // Rahmen der Baum-Fernbilder in Metern (alle Arten)
const BCELL = 320;       // Zellgröße für zusammengeführte Gebäude in Metern
const ROCK_REGION = 1280; // Felsblöcke: Regionen in Metern (je ein Netz, Sichtbarkeitsprüfung je Region)
const CLOUDY = ['wolken', 'schnee', 'nebel', 'sturm', 'regen', 'gewitter'];

// Bergschatten: Schattenmasken im Abstand von SUN_STEP Spielminuten, dazwischen wird überblendet.
// Die nächste Maske entsteht im Hintergrund, SUN_LINES Rasterzeilen pro Bild (kein spürbarer Aussetzer).
const SUN_STEP = 6, SUN_LINES = 12;
// Horizont außerhalb des Geländes: grobes Höhenraster bis SUN_OUT_M Meter um das Gelände. Die erfundenen Berge rund
// um den Fantasieberg stehen sehr nah und hoch – sie zählen nur zu SUN_OUT_FANTASY, sonst läge das Gebiet schon am
// Nachmittag ganz im Schatten.
const SUN_OUT_M = 11000, SUN_OUT_N = 64, SUN_OUT_FANTASY = 0.4;
const CLOUD_TILE = 8192; // Kachelgröße der Wolkenschatten in Metern
// Sonnenlicht am Ort xz: Bergschatten (zwei Zeitpunkte gemischt) und ziehende Wolkenschatten
const SUN_FRAG = `
  uniform sampler2D uSunMask; uniform vec4 uSunW; uniform float uSunB; uniform vec2 uSunUV; uniform sampler2D uCloudTex; uniform vec4 uCloud;
  uniform vec4 uLampP; uniform vec3 uLampD; // Scheinwerfer des eigenen Fahrzeugs (fahren.js): Ort und Stärke, Richtung
  float gSunL = 1.0;
  float lampe(vec3 vp, vec3 n) { // flacher, breiter Kegel; streifend beleuchteter Boden bleibt hell genug
    vec3 l = vp - (viewMatrix * vec4(uLampP.xyz, 1.0)).xyz, D = mat3(viewMatrix) * uLampD, H = mat3(viewMatrix)[1]; float d = length(l); l /= max(d, 0.01);
    float h = dot(l, H) - dot(D, H), k = dot(normalize(l - H * dot(l, H)), normalize(D - H * dot(D, H)));
    return uLampP.w * smoothstep(0.8, 0.97, k) * smoothstep(0.34, 0.04, h) * smoothstep(0.6, 2.2, d) * (0.4 + 0.6 * max(dot(n, -l), 0.0)) / (1.0 + d * d * 0.0035);
  }
  float sunLit(vec2 xz) {
    float s = uSunB + dot(texture2D(uSunMask, xz * uSunUV.x + uSunUV.y), uSunW);
    if (uCloud.w > 0.0) s *= 1.0 - uCloud.w * smoothstep(uCloud.z, uCloud.z + 0.2, texture2D(uCloudTex, vec2(xz.x * 0.92 + xz.y * 0.39, xz.y * 0.92 - xz.x * 0.39) * ${(1 / CLOUD_TILE).toFixed(8)} + uCloud.xy).r);
    return s;
  }`;
// Rauschen des Gelände-Shaders (Fels, Schneereste, Helligkeit). Dieselben Funktionen füllen auch die Rauschtextur.
const TERR_NOISE = `
  // Ganzzahl-Hash: exakt auf jeder Grafikkarte (der frühere Hash aus fract(p * …) lieferte je nach Compiler für denselben
  // Gitterpunkt aus zwei Nachbarzellen leicht verschiedene Werte – sichtbare Sprünge entlang mancher Gitterlinien)
  float tHash(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; return float(n >> 8) * (1.0 / 16777216.0); }
  float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float tFbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * tNoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }`;
// Wasser: Wellen als Normale (zwei Wellenzüge, ein ziehendes Rauschmuster, aus der Nähe feines Kräuseln), Spiegelung nach
// Fresnel und Sonnenglitzern. Braucht TERR_NOISE. Gerechnet wird nur auf Wasserflächen (Gelände: Wassermaske in uTnTex.ba,
// Fantasieberg: See). refl: Farbkarte für die Spiegelung der Umgebung (waterRefl), steps: Schritte des Strahls.
const WATER_GLSL = (refl, steps) => `
  uniform float uTime; uniform vec3 uWasT; uniform vec3 uWasF; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSunCol; uniform sampler2D uHt; uniform vec3 uHtUV; // uHtUV: Maßstab und Versatz der Höhenkarte, Bezugshöhe
  float gWatG = 0.0; // Glitzern (für den Lichtschein)
  ${SKY_ENV_GLSL}
  // Schneeflecken auf Eis: drei gegeneinander gedrehte Oktaven (einfaches Wert-Rauschen wirkt sonst kästchenartig)
  float iceSnow(vec2 q) {
    vec2 q2 = mat2(0.8, -0.6, 0.6, 0.8) * q, q3 = mat2(0.28, 0.96, -0.96, 0.28) * q;
    return smoothstep(0.38, 0.66, tNoise(q * 0.028) * 0.55 + tNoise(q2 * 0.071 + 3.1) * 0.3 + tNoise(q3 * 0.19 + 7.7) * 0.15);
  }
  // zwei Wellenzüge (11 und 17 m, Phase verzerrt) und ein ziehendes Rauschmuster (Steigung aus Differenzen). Früher vier
  // gerade Wellenzüge: Aus mittlerer Entfernung überlagerten sie sich zu einem regelmäßigen Gitter.
  vec3 waterNormal(vec2 p, float far) {
    float w = tNoise(p * 0.045) * 6.0 + tNoise(p * 0.011 + 7.0) * 9.0;
    vec2 g = vec2(0.0);
    vec2 d1 = vec2(0.80, 0.60), d2 = vec2(-0.45, 0.89);
    g += d1 * 0.24 * cos(dot(d1, p) * 0.37 + uTime * 1.2 + w);
    g += d2 * 0.18 * cos(dot(d2, p) * 0.57 + uTime * 1.5 + w * 1.3);
    vec2 q = p * 0.16 + uTime * vec2(0.21, 0.13);
    float n0 = tNoise(q);
    g += vec2(tNoise(q + vec2(0.25, 0.0)) - n0, tNoise(q + vec2(0.0, 0.25)) - n0) * 1.3;
    if (far < 0.2) { // Kräuseln (Wellen um 1,5 m), Böenflecken lassen es stellenweise verschwinden
      vec2 k = p * 0.7 + uTime * vec2(-0.5, 0.34); float n1 = tNoise(k), gust = smoothstep(0.3, 0.7, tNoise(p * 0.02 + uTime * 0.05));
      g += vec2(tNoise(k + vec2(0.3, 0.0)) - n1, tNoise(k + vec2(0.0, 0.3)) - n1) * 1.1 * gust * (1.0 - far * 5.0);
    }
    g *= 0.18 * (1.0 - far);
    return normalize(vec3(-g.x, 1.0, -g.y));
  }
  // Berge und Wald im Wasser: Der gespiegelte Strahl läuft in größer werdenden Schritten über das Höhenfeld; wo das Gelände
  // höher liegt als er, zeigt das Wasser dessen Farbe aus der Bodentextur. a: wie sicher getroffen (weiche Kante).
  // Ein echter zweiter Bilddurchgang (Planar Reflection) würde die ganze Landschaft doppelt zeichnen.
  vec4 waterRefl(vec3 p, vec3 r) {
    float c = 0.0, t = 22.0; vec2 hit = p.xz, uv;
    r.y = max(r.y, 0.03);
    for (int i = 0; i < ${steps}; i++) {
      vec3 q = p + r * t;
      if (q.x < 0.0 || q.z < 0.0 || q.x > uWorld || q.z > uWorld) break;
      float k = smoothstep(-0.03 * t, 0.05 * t, textureLod(uHt, q.xz * uHtUV.x + uHtUV.y, 0.0).r + uHtUV.z - q.y);
      if (k > c) { c = k; hit = q.xz; }
      if (c > 0.97) break;
      t *= ${(Math.pow(200, 1 / (steps - 1))).toFixed(3)};
    }
    if (c < 0.01) return vec4(0.0);
    uv = hit / uWorld;
    vec3 col = sRGBTransferEOTF(textureLod(${refl}, uv, 3.0)).rgb;
    col = mix(col, uForestCol, smoothstep(0.1, 0.6, textureLod(uForest, uv, 0.0).r) * 0.85);
    return vec4(col * (uSunCol * 0.5 + uSkyHor * uSkyHor * 0.35), c);
  }
  // Licht der Wasseroberfläche (linear): base * (1 - Fresnel) + Spiegelung * Fresnel + Glitzern; lit: Bergschatten
  vec3 waterLight(vec3 base, vec3 wp, vec3 n, vec3 cam, vec3 sunDir, float lit, float gloss) {
    vec3 v = normalize(cam - wp), r = reflect(-v, n);
    float f = 0.025 + 0.975 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 env = envSky(r, uSkyTop, uSkyHor);
    if (f * gloss > 0.02) { vec4 m = waterRefl(wp, r); env = mix(env, m.rgb, m.a * 0.92); lit *= 1.0 - m.a; }
    float rs = max(dot(r, sunDir), 0.0);
    float g = (pow(rs, 900.0) * 5.0 + pow(rs, 40.0) * 0.18) * lit;
    gWatG = min(1.0, pow(rs, 900.0) * lit * 2.0) * gloss;
    return mix(base, env, f * gloss) + uSunCol * g * gloss;
  }`;
// Baum-Wind: Wipfel schwanken (quadratisch mit der Höhe), Phase je Baum aus der Instanzposition
// Schneehöhe nach Höhe aus der Tabelle der Simulation (G.snowTab, SNOW_STEP m je Stufe, linear dazwischen)
const SNOW_TAB_GLSL = (u, fn) => `uniform float ${u}[${SNOW_N}];
  float ${fn}(float y) { float f = clamp(y / ${SNOW_STEP}.0, 0.0, ${SNOW_N - 1}.0 - 0.001); int i = int(f); return mix(${u}[i], ${u}[i + 1], f - float(i)); }`;
const TREE_VERT_HEAD = 'uniform float uWindT; uniform float uWindA; uniform float uTreeSnow;' + SNOW_TAB_GLSL('uTreeTab', 'treeDepthAt');
// Schnee auf einem Baum: Wetter (uTreeSnow) mal Schneelage in seiner Höhe (wie die Schneedecke, ohne Hangrichtung)
const TREE_SNOW = `float tsY = 0.0;
  #ifdef USE_INSTANCING
    tsY = instanceMatrix[3].y;
  #endif
  float treeSnowF = uTreeSnow * smoothstep(4.0, 26.0, treeDepthAt(tsY));`;
const TREE_WIND = `{
    #ifdef USE_INSTANCING
      vec2 tw = instanceMatrix[3].xz;
    #else
      vec2 tw = vec2(0.0);
    #endif
    float th = max(position.y, 0.0) / 14.0, ph = dot(tw, vec2(0.013, 0.017));
    transformed.x += sin(uWindT * 1.3 + ph) * uWindA * th * th;
    transformed.z += sin(uWindT * 1.1 + ph * 1.7 + 1.3) * uWindA * 0.6 * th * th;
  }`;
// Boden, wo der Schnee fehlt (Winter): welkes Gras, unter Wald dunkler Waldboden
const SNOW_GLSL = `
  uniform float uSnowD; uniform float uSnowLine; uniform float uSnowAge; uniform float uSnowWet; uniform vec2 uSunXZ;
  ${SNOW_TAB_GLSL('uSnowTab', 'snowDepthAt')}
  vec3 snowGround(vec2 p, float n1, float n2, float fd, float sl) {
    vec3 g = mix(vec3(0.13, 0.12, 0.055), vec3(0.2, 0.18, 0.085), n2) * (0.85 + 0.3 * n1);
    g = mix(g, vec3(0.1, 0.13, 0.07), smoothstep(0.55, 0.8, n1) * 0.6); // grünere Flecken
    g = mix(g, mix(vec3(0.15, 0.145, 0.13), vec3(0.24, 0.23, 0.21), n2), smoothstep(0.5, 0.9, sl) * 0.8); // steil: graues Geröll
    return mix(g, vec3(0.06, 0.07, 0.05), smoothstep(0.1, 0.6, fd) * 0.7);
  }`;
// Relief des Bodens: Das Detail (Kachel 9 m) kommt als fertige Steigung aus detailNormals (Normal Map).
const TERR_BUMP_M = 0.12; // Meter je Texturwert 1 der Detailtextur
const TERR_BUMP_PARS = `#ifdef USE_BUMPMAP
  uniform sampler2D bumpMap; uniform float bumpScale; uniform sampler2D uDetN;
#endif`;
// Fels aus der Normal Map (FX.bakeTiles), auf die zwei Ebenen gelegt, zu denen die Fläche am besten passt (kein Verzerren in
// Falllinie). dx, dy: Änderung der Lage je Bildpunkt (die Ebene kann von Bildpunkt zu Bildpunkt wechseln). Ergebnis: x Höhe
// (Risse dunkel), y weiche Flecken; g: Steigung als Weltvektor
const ROCK_GLSL = `
  uniform sampler2D uRockTex;
  vec2 rockTex(vec3 p, vec3 n, float sc, vec3 dx, vec3 dy, inout vec3 g, float k) {
    vec3 a = abs(n); int m = a.x > a.y ? (a.x > a.z ? 0 : 2) : (a.y > a.z ? 1 : 2), s = a.x < a.y ? (a.x < a.z ? 0 : 2) : (a.y < a.z ? 1 : 2), o = 3 - m - s;
    p *= sc; dx *= sc; dy *= sc;
    vec2 w = vec2(m == 0 ? a.x : m == 1 ? a.y : a.z, o == 0 ? a.x : o == 1 ? a.y : a.z);
    w = clamp((w - 0.5773) / 0.4227, 0.0, 1.0); w = w * w + vec2(1e-4, 0.0); w /= w.x + w.y;
    vec4 t = textureGrad(uRockTex, m == 0 ? p.zy : m == 1 ? p.xz : p.xy, m == 0 ? dx.zy : m == 1 ? dx.xz : dx.xy, m == 0 ? dy.zy : m == 1 ? dy.xz : dy.xy);
    vec2 r = t.ba * w.x, q = (t.rg * 2.0 - 1.0) * w.x * k;
    g += m == 0 ? vec3(0.0, q.yx) : m == 1 ? vec3(q.x, 0.0, q.y) : vec3(q, 0.0);
    if (w.y > 0.02) {
      t = textureGrad(uRockTex, o == 0 ? p.zy : o == 1 ? p.xz : p.xy, o == 0 ? dx.zy : o == 1 ? dx.xz : dx.xy, o == 0 ? dy.zy : o == 1 ? dy.xz : dy.xy);
      r += t.ba * w.y; q = (t.rg * 2.0 - 1.0) * w.y * k;
      g += o == 0 ? vec3(0.0, q.yx) : o == 1 ? vec3(q.x, 0.0, q.y) : vec3(q, 0.0);
    }
    return r;
  }`;
// dieselbe Felstextur hochkant (Felsen nach dem Geländemodell, fels.js): Der Massenkalk des Donautals hat kaum Schichten, er
// reißt senkrecht. An den Wänden liegen die Risse der Kachel deshalb in Falllinie, in der Höhe auf gut das Doppelte gestreckt
const ROCK_HOCH = ROCK_GLSL.replace(/\b(p|dx|dy)\.(zy|xy)\b/g, (m, a, b) => a + (b === 'zy' ? '.yz' : '.yx')).replace(/vec3\(0\.0, q\.yx\)/g, 'vec3(0.0, q)').replace(/vec3\(q, 0\.0\)/g, 'vec3(q.yx, 0.0)')
  .replace('p *= sc; dx *= sc; dy *= sc;', 'vec3 sv = vec3(sc, sc * 0.45, sc); p *= sv; dx *= sv; dy *= sv;');
const SUN_LIGHT = (xz) => `#include <lights_fragment_begin>
  gSunL = sunLit(${xz}); reflectedLight.directDiffuse *= gSunL; reflectedLight.directSpecular *= gSunL;
  if (uLampP.w > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.93, 0.8) * lampe(-vViewPosition, normal);`;

// Speicher einer Leinwand sofort freigeben. iOS begrenzt den Speicher aller Leinwände einer Seite (je nach Gerät rund
// 224–384 MB) und räumt unbenutzte erst spät weg; darüber bleiben neue Leinwände leer – das Gelände wird grau.
const freeCanvas = (c) => { if (c) c.width = c.height = 0; };
// Mipmaps einer Leinwand-Textur selbst verkleinern: Auf iPhone und iPad rechnet der Grafiktreiber sie für sRGB-Texturen
// teils falsch (WebKit-Fehler 214392) – in der Ferne erscheinen dann falsche Farben.
function canvasMips(t) {
  const list = [t.image];
  while (list[list.length - 1].width > 1 || list[list.length - 1].height > 1) {
    const a = list[list.length - 1], b = document.createElement('canvas');
    b.width = Math.max(1, a.width >> 1); b.height = Math.max(1, a.height >> 1);
    b.getContext('2d').drawImage(a, 0, 0, b.width, b.height);
    list.push(b);
  }
  t.mipmaps = list; t.generateMipmaps = false;
  return t;
}

function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return canvasMips(t);
}

// Wolkentextur aus weichen Kreisen, Pixel für Pixel selbst gerechnet: Farbe überall reines Weiß, nur die Deckkraft
// ändert sich (wie Canvas-„source-over“: 1 − Π(1 − a·(1 − d/r))). Früher ein Canvas-Verlauf: Auf Handys rastert der
// Browser solche Verläufe mit Rauschen je Farbkanal, und das Aufheben der Vormultiplikation an fast durchsichtigen
// Rändern macht daraus kräftig bunte Pixel; dazu rechnen manche Handy-Grafiktreiber die Mipmaps von sRGB-Texturen
// falsch (bunte Punkte bei fernen, verkleinerten Wolken). Hier: einfache RGBA8-Textur ohne Farbraum (Weiß bleibt Weiß).
function cloudTexture(w, h, blobs) {
  const a = new Float32Array(w * h).fill(1);
  for (const b of blobs) {
    const x0 = Math.max(0, Math.floor(b.x - b.r)), x1 = Math.min(w - 1, Math.ceil(b.x + b.r));
    const y0 = Math.max(0, Math.floor(b.y - b.r)), y1 = Math.min(h - 1, Math.ceil(b.y + b.r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y);
      if (d < b.r) a[y * w + x] *= 1 - b.a * (1 - d / b.r);
    }
  }
  const data = new Uint8Array(w * h * 4);
  // Zeilen gespiegelt ablegen: oben im Bild = oben auf dem Sprite (wie bei der Canvas-Textur mit flipY)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = ((h - 1 - y) * w + x) * 4;
    data[o] = data[o + 1] = data[o + 2] = 255;
    data[o + 3] = Math.round((1 - a[y * w + x]) * 255);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Kühe im Nahmodell: höchstens so weit von der Kamera (m) und so viele je Rasse und Haltung
const COW_NEAR_R = 90, COW_NEAR_N = 24;
// Nachladen im laufenden Bild (S3.bgUntil): so viele Millisekunden je Bild teilen sich Böschungen (syncCuts), Begleit-
// und Füllbäume (updateTreeLod), Füllbaum-Fernbilder (fillStep), Straßenkacheln (roadStep) und Ortshäuser der Nahstufe
// (updateTownDetail)
const BG_MS = 6, BG_MAX = 14;
// Nachlader und ihr Merker „noch nicht fertig“, reihum aufgerufen (S3.laden)
const LADER = [['updateTownDetail', 'townBusy'], ['updateHouses', 'housesBusy'], ['updateFelsen', 'felsJob'], ['ortStep', 'ortOffen'], ['strStep', 'strOffen'], ['gruenStep', 'gruenOffen'], ['kleinStep', 'kleinOffen'], ['roadStep', 'roadOffen'], ['fillStep', 'fillNext']];
// Ecken P und Normalen N (n Zahlen) mit der Matrix e und der Normalenmatrix q umrechnen und ab Stelle j ablegen (mergeStatics)
function dreheEcken(P, N, n, e, q, ox, oz, pos, nor, j) {
  const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], ex = e[12], ey = e[13], ez = e[14], q0 = q[0], q1 = q[1], q2 = q[2], q3 = q[3], q4 = q[4], q5 = q[5], q6 = q[6], q7 = q[7], q8 = q[8];
  for (let i = 0; i < n; i += 3, j += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2], u = q0 * a + q3 * b + q6 * c, v = q1 * a + q4 * b + q7 * c, w = q2 * a + q5 * b + q8 * c, l = Math.sqrt(u * u + v * v + w * w) || 1;
    pos[j] = e0 * x + e4 * y + e8 * z + ex - ox; pos[j + 1] = e1 * x + e5 * y + e9 * z + ey; pos[j + 2] = e2 * x + e6 * y + e10 * z + ez - oz; nor[j] = u / l; nor[j + 1] = v / l; nor[j + 2] = w / l;
  }
}
// Gruppe aus stehenden Netzen, die three.js als Ganzes überspringt, wenn sie außerhalb des Bildes (oder der Schattenkarte) liegt: Im Ort
// gibt es Hunderte Vorgärten und Häuser mit je drei, vier Netzen, und jedes wurde in jedem Bild einzeln geprüft. Die Kugel umschließt die
// Hüllkugeln aller Teile, es fällt also nur weg, was auch einzeln wegfiele. Bund.sicht gilt nur, während three.js die Szene durchsieht
class Bund extends THREE.Group {
  get visible() { return this._an && !(Bund.sicht && this.kugel && !Bund.sicht.intersectsSphere(this.kugel)); }
  set visible(v) { this._an = v; }
  // nach dem Füllen aufrufen; mit anderem als festen Netzen und Linien darin bleibt die Gruppe ohne Kugel
  messen() {
    const K = [], b = new THREE.Box3(), h = new THREE.Box3(); let fest = true; this.updateMatrixWorld(true);
    this.traverse((o) => {
      if (o.isGroup) return;
      if (!(o.isMesh || o.isLine) || o.isInstancedMesh || !o.frustumCulled) { fest = false; return; }
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const k = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); K.push(k); b.union(k.getBoundingBox(h));
    });
    this.kugel = null; if (!fest || !K.length) return this;
    const c = b.getCenter(new THREE.Vector3()); let r = 0; for (const k of K) r = Math.max(r, c.distanceTo(k.center) + k.radius);
    this.kugel = new THREE.Sphere(c, r + 0.01); return this;
  }
}
Bund.sicht = null;
const WEISS = new THREE.Color(1, 1, 1); // Instanzfarbe ohne Wirkung (S3.instBody)
// Wurzel der Spielwelt (S3.root). Fast alles darin steht nach dem Einhängen still, three.js rechnete aber in jedem Bild die Lage
// aller Objekte neu (2000 und mehr). Hier rechnen nur noch zwei Arten: was neu dazukam, auch tiefer im Ast (Object3D.add unten
// meldet es), und was sich bewegt (userData.bewegt, vor dem Einhängen setzen). Wer ein stehendes Objekt später doch verschiebt,
// ruft danach updateMatrixWorld(true) auf (wie S3.seatMarks), sonst bleibt es im Bild stehen
class Welt extends THREE.Group {
  constructor() { super(); this.matrixAutoUpdate = false; this.neu = new Set(); this.lauf = new Set(); }
  updateMatrixWorld() {
    for (const o of this.neu) if (o.parent === this) o.updateMatrixWorld(true);
    this.neu.clear();
    for (const o of this.lauf) if (o.parent === this) o.updateMatrixWorld(); else this.lauf.delete(o);
  }
}
{
  const add = THREE.Object3D.prototype.add;
  THREE.Object3D.prototype.add = function (o) {
    add.apply(this, arguments);
    if (arguments.length === 1) for (let p = this, k = o; p; k = p, p = p.parent) if (p.neu) { p.neu.add(k); if (k.userData.bewegt) p.lauf.add(k); break; }
    return this;
  };
}
// Hüllkugel und Normalen: dieselbe Rechnung wie in three.js, nur direkt auf den Feldern statt über einen Vector3 je Ecke. Beim
// Laden einer Karte laufen Millionen Ecken hindurch. Alles Ungewöhnliche macht weiter three.js
{
  const B = THREE.BufferGeometry.prototype, kugel = B.computeBoundingSphere, normalen = B.computeVertexNormals, dicht = (A) => !!A && A.isBufferAttribute && A.itemSize === 3 && !A.normalized && A.array instanceof Float32Array && A.count > 0;
  B.computeBoundingSphere = function () {
    const A = this.attributes.position; if (!dicht(A) || this.morphAttributes.position) return kugel.call(this);
    const P = A.array, n = A.count * 3; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, m = 0;
    for (let i = 0; i < n; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
    for (let i = 0; i < n; i += 3) { const x = cx - P[i], y = cy - P[i + 1], z = cz - P[i + 2]; m = Math.max(m, x * x + y * y + z * z); }
    if (!(m < Infinity)) return kugel.call(this); // fehlerhafte Lage: three.js meldet sie
    if (!this.boundingSphere) this.boundingSphere = new THREE.Sphere();
    this.boundingSphere.center.set(cx, cy, cz); this.boundingSphere.radius = Math.sqrt(m);
  };
  B.computeVertexNormals = function () {
    const A = this.attributes.position; let M = this.attributes.normal; if (!dicht(A) || (M && M.count === A.count && !dicht(M))) return normalen.call(this);
    if (!M || M.count !== A.count) this.setAttribute('normal', (M = new THREE.BufferAttribute(new Float32Array(A.count * 3), 3))); else M.array.fill(0, 0, M.count * 3);
    const P = A.array, N = M.array, I = this.index && this.index.array, n = I ? this.index.count : A.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3, bx = P[b], by = P[b + 1], bz = P[b + 2];
      const ux = P[c] - bx, uy = P[c + 1] - by, uz = P[c + 2] - bz, vx = P[a] - bx, vy = P[a + 1] - by, vz = P[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
    }
    for (let i = 0, e = M.count * 3; i < e; i += 3) { const x = N[i], y = N[i + 1], z = N[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[i] = x * l; N[i + 1] = y * l; N[i + 2] = z * l; }
    M.needsUpdate = true;
  };
}
const S3 = {
  G: null, quality: 'hoch',
  cam: { x: 3200, z: 4600, y: 1100, dist: 900, yaw: 0, pitch: 0.62, follow: null },
  objs: new Map(), // id -> {group, ...}
  ghost: null, handles: [], parts: [], night: 0,

  init(canvas) {
    this.canvas = canvas;
    FX.post = !this.isMobile(); // Computer: Nachbearbeitung erlaubt (fx.js)
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = Bench.on; // wann die Schattenkarte neu gezeichnet wird, bestimmt shadowTick (Benchmark: immer)
    r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.08; // ACES mit Farbkurve (fx.js)
    this.renderer = r; FX.init(this);
    { // Ausschnitt für Bund: erst das Bild, dann die Schattenkarte (three.js sieht die Szene für beide durch)
      const F = new THREE.Frustum(), M = new THREE.Matrix4(), sm = r.shadowMap, sr = sm.render;
      this.bundAn = (R, s, c) => { if (c === this.camera) this.verdecktBlende(true); Bund.sicht = F.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); };
      sm.render = function (L) { Bund.sicht = null; S3.verdecktBlende(false); Bund.sicht = L.length === 1 && L[0].shadow.getFrustum ? L[0].shadow.getFrustum() : null; try { sr.apply(sm, arguments); } finally { Bund.sicht = null; } };
    }
    this.scene = new THREE.Scene(); this.scene.onBeforeRender = this.bundAn; this.scene.matrixAutoUpdate = false; // steht im Ursprung: sonst rechnete jedes Bild alles darunter neu
    this.camera = new THREE.PerspectiveCamera(42, 1, 2, 24000);
    this.scene.fog = new THREE.Fog(0xcfe2f3, 2000, 9000);
    this.hemi = new THREE.HemisphereLight(0xeef6ff, 0xa9b0bc, 1.4);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 2.5;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    // Materialien
    this.matBody = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.matRoof = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0xffffff });
    this.matWin = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffb860, emissiveIntensity: 0 });
    this.matTree = new THREE.MeshLambertMaterial({ vertexColors: true }); // Felsen
    // Bäume: Schnee je Eckpunkt (aSnow × uTreeSnow) und Wind (Wipfel schwanken, je Baum versetzt)
    this.treeSnowU = { uTreeSnow: { value: 1 }, uWindT: { value: 0 }, uWindA: { value: 0.1 }, uTreeTab: { value: new Float32Array(SNOW_N) }, uFolTex: { value: null }, uFolR: { value: 0 }, uFolL: { value: new THREE.Color(0, 0, 0) } }; // uFolR: bis zu dieser Entfernung Nadeln und Laub (0 = aus); uFolL: Streulicht für die Schattenseite
    this.matTreeV = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.matHecke = new THREE.MeshLambertMaterial({ vertexColors: true }); // Hecken und Büsche der Orte (boden.js): wie Bäume, aber ohne Wind und in Weltkoordinaten
    const laub = (hecke) => (sh) => {
      Object.assign(sh.uniforms, this.treeSnowU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + TREE_VERT_HEAD + 'attribute float aSnow; attribute vec3 aFol; varying float vTSnow; varying vec3 vFol; varying float vFolK; uniform float uFolR;' + (hecke ? 'varying vec3 vHp;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (hecke ? TREE_SNOW.replace('float tsY = 0.0;', 'float tsY = position.y;') : TREE_SNOW) + '\nvTSnow = smoothstep(0.3, 0.85, aSnow * treeSnowF) * 0.88;\n' + (hecke ? 'vHp = position - floor(cameraPosition / 64.0) * 64.0;' : TREE_WIND))
        .replace('#include <project_vertex>', '#include <project_vertex>\nvFol = aFol; vFolK = aFol.z < -0.5 ? 0.0 : 1.0 - smoothstep(uFolR * 0.4, uFolR + 0.001, length(mvPosition.xyz));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTSnow; varying vec3 vFol; varying float vFolK; uniform sampler2D uFolTex; uniform vec3 uFolL;' + (hecke ? 'varying vec3 vHp;' : ''))
        // Aus der Nähe: einzelne Zweige und Blattbüschel aus einer Textur (FX.bakeTiles), Schnee liegt auf den Zweigen statt
        // als Verlauf; am Computer franst der Rand der Etagen aus (discard, am Handy würde das die Tiefenprüfung bremsen)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float tS = vTSnow;
        ${hecke ? `// Blattmuster je nach Flächenrichtung aus der Weltlage, sonst zöge es an Hecken und Büschen lange Streifen
        vec3 hX = dFdx(vHp) * 0.625, hY = dFdy(vHp) * 0.625, hA = abs(cross(hX, hY)); bool hT = hA.y > max(hA.x, hA.z), hS = hA.x > hA.z;
        vec2 fUv = hT ? vHp.xz : hS ? vHp.zy : vHp.xy, fDx = hT ? hX.xz : hS ? hX.zy : hX.xy, fDy = hT ? hY.xz : hS ? hY.zy : hY.xy;` : 'vec2 fUv = vFol.xy, fDx = dFdx(vFol.xy) * 0.625, fDy = dFdy(vFol.xy) * 0.625;'}
        ${hecke ? 'float hB = 0.5; if (vFol.z > 2.5 && vFolK <= 0.004 && dot(vFol.xy, vFol.xy) > 0.5) discard;' : ''}
        if (vFolK > 0.004) {
          vec4 fT = textureGrad(uFolTex, fUv * 0.625, fDx, fDy); float leaf = step(1.5, vFol.z), b = mix(fT.r, fT.b, leaf);
          ${hecke ? `vec4 fV = textureGrad(uFolTex, fUv * 1.73 + 0.37, fDx * 2.77, fDy * 2.77); b = mix(b, fV.b, 0.42); hB = b; if (vFol.z > 2.5 && b < 0.12 + 0.95 * dot(vFol.xy, vFol.xy) * (0.55 + 0.45 * fV.a)) discard; // Blattbüschel: Umriss nach dem Muster` : FX.post ? 'if (leaf < 0.5 && vFol.z > 0.78 + 0.24 * fT.g + 0.3 * (1.0 - vFolK)) discard;\n          if (leaf > 0.5 && b < (0.98 - 1.55 * abs(dot(normalize(vNormal), normalize(vViewPosition)))) * vFolK) discard; // Laubkronen: der Rand löst sich in Blätter auf' : ''}
          diffuseColor.rgb *= mix(1.0, mix(0.45 + 1.25 * b, 0.38 + 1.2 * b, leaf), vFolK);
          tS = mix(tS, smoothstep(0.3, 0.6, tS * 0.72 + b * 0.32 + (fT.a - 0.5) * 0.5) * smoothstep(0.02, 0.25, tS) * 0.95, vFolK);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96) * (0.82 + 0.18 * vColor.g / max(0.001, max(vColor.r, max(vColor.g, vColor.b)))), tS);`)
        // Nadeln und Blätter lassen Licht durch, und der Boden wirft welches zurück: Aus der Nähe ist die Schattenseite nicht schwarz
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (hecke && FX.post ? `{ vec3 hP = -vViewPosition, hPx = dFdx(hP), hPy = dFdy(hP), hR1 = cross(hPy, normal), hR2 = cross(normal, hPx); float hD = dot(hPx, hR1); // Laub als Relief
          vec2 hG = clamp(vec2(dFdx(hB), dFdy(hB)) * 0.09 * vFolK, -0.6 * sqrt(abs(hD)), 0.6 * sqrt(abs(hD))); normal = normalize(abs(hD) * normal - sign(hD) * (hG.x * hR1 + hG.y * hR2)); }` : ''))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += uFolL * BRDF_Lambert(diffuseColor.rgb) * (vFol.z < -0.5 ? 0.0 : max(vFolK, 0.35));');
    };
    this.matTreeV.onBeforeCompile = laub(false); this.matHecke.onBeforeCompile = laub(true);
    this.matTreeV.customProgramCacheKey = () => 'treeV6'; this.matHecke.customProgramCacheKey = () => 'heckeV9';
    this.terrU = this.terrU || { uWinter: { value: 1 }, uRockOn: { value: 1 }, uRockTint: { value: 1 }, uForest: { value: null }, uForestCol: { value: new THREE.Color(0.07, 0.13, 0.1) }, uWorld: { value: WORLD }, uTnTex: { value: null }, uFloor: { value: 0.45 }, uDicht: { value: 0 }, uConifer: { value: 1 }, uKalk: { value: 0 }, uBounce: { value: new THREE.Color(0, 0, 0) }, uErTex: { value: null }, uRockTex: { value: null }, uDetN: { value: null }, uHt: { value: null }, uHtUV: { value: new THREE.Vector3(1, 0, 0) } };
    this.sunObj = 'frag'; // Objekte lesen die Schatten je Bildpunkt ('vert': je Eckpunkt)
    this.initSunMask();
    this.makeSky();
    // Schneedecke nach der Simulation (siehe updateSnowState)
    this.snowU = { uSnowD: { value: 60 }, uSnowLine: { value: 1e5 }, uSnowAge: { value: 0 }, uSnowWet: { value: 0 }, uSunXZ: { value: new THREE.Vector2(0.562, 0.827) }, uSnowTab: { value: new Float32Array(SNOW_N) } };
    this.waterU = { uTime: { value: 0 }, uSkyTop: this.skyMat.uniforms.top, uSkyHor: this.skyMat.uniforms.hor, uSunCol: { value: new THREE.Color() }, uWasT: { value: new THREE.Color() }, uWasF: { value: new THREE.Color() } }; // uWasT, uWasF: Farbe tief und flach (buildCliffs)
    this.patchBuildings(this.matBody); this.patchBuildings(this.matRoof); this.patchWindows(this.matWin);
    // Materialien für zusammengeführte Teile (gleiche Optik, Muster aus den Modellkoordinaten)
    this.matBelag = this.matBody.clone(); this.matBelag.polygonOffset = true; this.matBelag.polygonOffsetFactor = -3; this.matBelag.polygonOffsetUnits = -60; this.patchBuildings(this.matBelag); // Beläge der Vorgärten, dicht auf dem Gelände
    this.matBodyM = this.matBody.clone(); this.matRoofM = this.matRoof.clone();
    this.patchBuildings(this.matBodyM, true); this.patchBuildings(this.matRoofM, true);
    this.mergedMat = new Map([[this.matBody, this.matBodyM], [this.matRoof, this.matRoofM], [this.matWin, this.matWin]]);
    this.matGlass = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    this.matGlassSt = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }); // Glashaube der Stationen
    // Figuren: Jacke und Rest in einer Geometrie, die Instanzfarbe wirkt nur, wo aTint = 1 (figMerge)
    this.matFig = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.matFig.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTint;')
        .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aTint);'));
    };
    this.matFig.customProgramCacheKey = () => 'figT';
    this.matFigJ = new THREE.MeshLambertMaterial({ vertexColors: true }); // ganz eingefärbt (Publikum in show.js)
    for (const m of [this.matBody, this.matBelag, this.matRoof, this.matBodyM, this.matRoofM, this.matWin, this.matTree, this.matTreeV, this.matHecke, this.matFig, this.matFigJ, this.matGlass, this.matGlassSt]) this.patchSun(m);
    this.glowTex = radialTexture([[0, 'rgba(255,240,200,1)'], [0.25, 'rgba(255,200,120,0.6)'], [1, 'rgba(255,180,100,0)']]);
    this.lightPoolTex = radialTexture([[0, 'rgba(255,245,215,0.9)'], [0.5, 'rgba(255,235,190,0.35)'], [1, 'rgba(255,230,180,0)']]);
    this.puffTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']], 64);
    this.makeWeather();
    this.makeParticles();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.lowMem = this.isMobile() && Date.now() - (+Store.get('gipfelglueck-lowmem') || 0) < LOWMEM_DAYS * 864e5;
    this.lowMem2 = this.lowMem && Date.now() - (+Store.get('gipfelglueck-lowmem2') || 0) < LOWMEM_DAYS * 864e5;
    const saved = this.lowMem ? 'auto' : Store.get('gipfelglueck-quality');
    this.autoQ = !saved || saved === 'auto';
    this.setQuality(QUAL[saved] ? saved : Game.autoStart(), true);
    this.vorabStart(); // teure Shader jetzt schon anmelden, sie werden nebenher übersetzt (shader.js)
  },
  // Voreinstellung je Gerät (Auto-Grafik geht nie darüber hinaus)
  // iPads melden sich seit iPadOS 13 wie ein Mac („Macintosh“) – nur die Zahl der Berührpunkte verrät sie. Ohne das
  // liefen sie auf „Hoch“ mit 4096er-Geländetextur und stürzten auf großen Karten wegen Speichermangel ab.
  isMobile() { return this._mob === undefined ? (this._mob = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) : this._mob; },
  defaultQuality() { return this.lowMem ? (this.lowMem2 ? 'minimal' : 'niedrig') : this.isMobile() ? 'mittel' : 'hoch'; },
  // Speicher war zu knapp (Absturz oder Grafik verloren, siehe Game): die nächsten Tage sparsam starten
  // more: Auch sparsam reichte es nicht (Grafik mehrmals kurz hintereinander verloren) – dann mit „Minimal“ starten
  setLowMem(more) { if (this.isMobile()) { Store.set('gipfelglueck-lowmem', String(Date.now())); if (more) Store.set('gipfelglueck-lowmem2', String(Date.now())); } },
  // Kantenlänge der Geländetextur: 4096 ab „Hoch“ (Straßen und Wege doppelt so scharf), am Handy immer 2048 (Speicher).
  // Auto-Grafik nimmt die Größe der Gerätestufe, damit die Textur beim Nachregeln nicht ständig neu aufgebaut wird
  splatRes() {
    if (this.isMobile()) return Math.min(2048, this.splatMax || 2048);
    const Q = this.autoQ ? QUAL[this.defaultQuality()] : this.Q;
    return Math.min(Q.tex, this.renderer.capabilities.maxTextureSize, this.splatMax || 8192);
  },
  // Geländetextur an die Grafikstufe anpassen (nach einem Wechsel der Stufe oder zu „Auto“)
  syncSplatRes() {
    const n = this.splatRes();
    if (n === TEX) return;
    TEX = n;
    if (!this.G || !this.splat) return;
    this.splat.width = this.splat.height = TEX;
    this.splatTex.dispose(); // neue Größe: Textur auf der Grafikkarte neu anlegen
    this.freeOsm();
    this.renderSplat();
  },
  // Auto-Grafik: Pixeldichte stufenlos zwischen 1,0 und der Grenze der Stufe (bzw. des Geräts)
  maxDpr() { return Math.min(window.devicePixelRatio || 1, this.Q.dpr); },
  setDpr(v) {
    const hi = this.maxDpr();
    v = clamp(v, Math.min(1, hi), hi);
    if (Math.abs(v - this.dprCur) < 0.01) return;
    this.dprCur = v; this.renderer.setPixelRatio(v); this.resize();
  },
  setQuality(q, initial, auto) {
    const prev = this.quality;
    this.quality = q; this.Q = QUAL[q];
    if (!auto && !initial) { Store.set('gipfelglueck-quality', q); this.autoQ = false; this.lowMem = this.lowMem2 = false; Store.set('gipfelglueck-lowmem', '0'); Store.set('gipfelglueck-lowmem2', '0'); }
    const Q = this.Q;
    this.dprCur = this.maxDpr();
    this.renderer.setPixelRatio(this.dprCur);
    this.sun.castShadow = Q.shadow > 0;
    const ms = Q.shadow || 1024;
    if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.renderer.shadowMap.needsUpdate = true; // gleich im nächsten Bild neu zeichnen (siehe shadowTick)
    this.resize();
    if (prev && prev !== q) FX.reset();
    if (this.G && prev && prev !== q) {
      if (QUAL[prev].mesh === Q.mesh && QUAL[prev].std === Q.std && QUAL[prev].rib !== Q.rib) {
        for (const o of this.objs.values()) if (o.group.userData.ribbon) o.sig = ''; // Bänder mit mehr oder weniger Reihen
        this.syncAll();
      }
      if (QUAL[prev].mesh !== Q.mesh || QUAL[prev].std !== Q.std) {
        this.root.remove(this.terrain); this.buildTerrainMesh();
        this.buildPanorama(); this.buildClouds();
        for (const o of this.objs.values()) if (o.group.userData.ribbon) o.sig = '';
        this.syncAll();
      }
      this.buildTrees();
      this.warten();
    }
    this.syncSplatRes(); Land.stufeZeigen();
  },
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },

  // ---------- Spiel laden ----------
  setGame(G) {
    this.clearGame();
    this.G = G;
    this.contourLabels = null;
    this.root = new Welt(); this.scene.add(this.root);
    if (this.terrU) this.terrU.uWorld.value = WORLD;
    this.resetSunMask();
    this.buildNoiseTex();
    this.buildTerrain();
    FX.bakeTiles(); FX.bakeErosion(); FX.warm();
    this.buildBaseColors();
    this.renderSplat();
    this.buildTrees();
    this.buildRoads();
    this.buildRocks();
    this.buildDecor();
    this.buildPanorama();
    this.buildClouds();
    this.buildLake();
    if (this.terrU) this.terrU.uWinter.value = G.season === 'winter' ? 1 : 0;
    this.buildFigures();
    this.buildTraffic();
    this.buildPlaceLabels();
    this.syncAll();
    this.seasonShown = G.season;
    this.warten();
  },
  clearGame() {
    this.casters = null; this.nightList = null;
    if (this.placeLabels) { for (const L of this.placeLabels) { L.sp.material.map.dispose(); L.sp.material.dispose(); } this.placeLabels = null; }
    if (this.root) {
      this.scene.remove(this.root);
      // dispose() bei Instanz-Netzen gibt deren Matrizen und Farben frei (bei Bäumen der größte Teil)
      this.root.traverse((o) => { if (o.geometry && !o.geometry.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
      this.root = null;
    }
    // Geländetextur des alten Spiels: ohne das blieben bei jedem Laden bis zu 85 MB auf der Grafikkarte liegen
    if (this.splatTex) { this.splatTex.dispose(); this.splatTex = null; }
    if (this.terrainMat) { this.terrainMat.dispose(); this.terrainMat = null; }
    if (this.cliffMat) { this.cliffMat.dispose(); this.cliffMat = null; }
    if (this.felsMat) { this.felsMat.dispose(); this.felsMat = null; } this.felsGrp = this.felsen = this.felsJob = null;
    freeCanvas(this.splat); this.splat = this.splatCtx = null;
    freeCanvas(this.baseCanvas); this.baseCanvas = null;
    this.freeOsm();
    this.treeGroup = null; this.treeChunks = []; this.treeRegions = []; this.treeMake = null; this.fillRegs = []; this.fillMake = null; this.fillNext = null; this.fillCache = null; this.fillCacheG = null;
    this.roadT = null; this.roadGroup = null; // Netze gab root.traverse frei
    this.objs.clear(); this.cellMeshes = null; this.cellDirty = null; this.ghost = null; this.handles = []; this.villageSig = null; this.crossSig = null; this.crossMeshes = null; this.crossList = null; this.villageGrp = null; this.radiiGrp = null; this.townCells = null; this.cuts = null; this.cutCache = null; this.cutSig = null; this.cutPass = null;
    this.bankGrid = this.bankOf = this.bankP = null; this.bankN = 0;
    this.foodMesh = null; this.foodPv = null;
  },

  // Teil aus der Szene nehmen und seine eigenen Netze auf der Grafikkarte freigeben (gemeinsame Modelle bleiben).
  // Nur root.remove() ließe sie liegen: In langen Spielen sammelten sich alte Pisten, Lifte und Panoramen an.
  drop(obj) {
    if (!obj) return;
    this.root.remove(obj);
    obj.traverse((o) => { if (o.geometry && !o.isSprite && !o.geometry.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
  },
  freeOsm() { if (this._osm) freeCanvas(this._osm.c); this._osm = null; },
  // Leinwand der Geländetextur; reicht der Speicher nicht (iOS gibt dann keine oder eine leere Leinwand), halb so groß
  makeSplat() {
    for (TEX = this.splatRes(); ; TEX /= 2) {
      const c = document.createElement('canvas'); c.width = c.height = TEX;
      const x = c.getContext('2d');
      let ok = !!x;
      if (x) { x.fillStyle = '#fff'; x.fillRect(0, 0, TEX, TEX); ok = x.getImageData(TEX - 1, TEX - 1, 1, 1).data[3] === 255; }
      if (ok || TEX <= 512) { this.splat = c; this.splatCtx = x; return; }
      freeCanvas(c); this.splatMax = TEX / 2;
    }
  },

  // ---------- Gelände ----------
  buildTerrain() {
    // Textur (Farben, Pisten, Grundstücke). Ohne Farbraum-Angabe: Der Gelände-Shader rechnet sRGB selbst um, damit die
    // Grafikkarte die Mipmaps aus einfachem RGBA8 bildet (für sRGB-Texturen sind sie auf iPads teils falsch, siehe canvasMips)
    this.makeSplat();
    this.splatTex = new THREE.CanvasTexture(this.splat);
    this.splatTex.flipY = false;
    this.splatTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    // Bodendetail (Kachel 9 m): Relief für das Bump, dazu Helligkeit, Blumen und Steinchen für die Farbe aus der Nähe
    this.bumpTex = this.detailTex(this.G.season === 'winter'); this.terrU.uDetN.value = this.detailNormals(this.G.season === 'winter');
    this.buildTerrainMesh();
  },
  // kachelbare Detailtextur je Jahreszeit, 256 × 256:
  // r Relief (Winter Windrippel und Korn, Sommer Grasbüschel), g Helligkeit, b Blumen (nur Sommer), a Steinchen (Geröll)
  detailTex(winter) {
    const key = winter ? 'w' : 's';
    this._det = this._det || {};
    if (this._det[key]) return this._det[key];
    // als Datentextur: Eine Leinwand würde die Farbe mit dem Alpha-Kanal verrechnen (dort stehen hier die Steinchen)
    const N = 256, D = new Uint8Array(N * N * 4);
    // Wertrauschen mit P Gitterzellen je Kachel (P teilt 256): an den Rändern nahtlos
    const tab = new Float32Array(65536), rr = mulberry32(77);
    for (let i = 0; i < 65536; i++) tab[i] = rr();
    const vn = (x, y, P, o) => {
      const fx = x / N * P, fy = y / N * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
      const h = (i, j) => tab[((j % P) * P + (i % P) + o * 4099) & 65535];
      return lerp(lerp(h(ix, iy), h(ix + 1, iy), ux), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux), uy);
    };
    const fbm = (x, y, P, oct, o) => { let s = 0, a = 0.5, n = 0; for (let k = 0; k < oct; k++, a *= 0.5, P *= 2) { s += a * vn(x, y, P, o + k); n += a; } return s / n; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4;
      let r, g, b = 0;
      if (winter) {
        // Windrippel (9 Wellen je Kachel, schräg; y / 3 hält sie kachelbar) und Korn
        r = 128 + (fbm(x, y, 4, 4, 0) - 0.5) * 150 + Math.sin((x + y / 3) / N * Math.PI * 2 * 9 + vn(x, y, 8, 9) * 4) * 18;
        g = 128 + (fbm(x, y, 8, 3, 20) - 0.5) * 110;
      } else {
        // Grasbüschel, hellere und dunklere Flecken, Blumen in lockeren Gruppen
        r = 128 + (vn(x, y, 64, 30) - 0.5) * 130 + (vn(x, y, 32, 31) - 0.5) * 70;
        g = 128 + (fbm(x, y, 4, 3, 40) - 0.5) * 210;
        const fl = vn(x, y, 128, 50), grp = vn(x, y, 8, 51);
        b = smoothstep(0.8, 0.9, fl) * smoothstep(0.45, 0.65, grp) * 255;
      }
      const st = vn(x, y, 64, 60) * 0.7 + vn(x, y, 128, 61) * 0.3;
      D[o] = clamp(r, 0, 255); D[o + 1] = clamp(g, 0, 255); D[o + 2] = b; D[o + 3] = smoothstep(0.62, 0.78, st) * 255;
    }
    const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.channel = 1; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.needsUpdate = true;
    this._det[key] = t;
    return t;
  },
  // Normalen zur Detailtextur (Normal Map): Steigung des Reliefs in x und z, −1…1. Ein Texturzugriff statt der drei, die das
  // Relief aus Höhenunterschieden brauchte, und die Mipmaps mitteln Steigungen richtig: In der Ferne wird der Boden von
  // selbst glatt, statt zu flimmern. TERR_BUMP_M: Meter je Texturwert 1.
  detailNormals(winter) {
    const key = winter ? 'nw' : 'ns', h = this.detailTex(winter).image.data;
    if (this._det[key]) return this._det[key];
    const N = 256, D = new Uint8Array(N * N * 2), k = TERR_BUMP_M / 255 / (2 * 9 / N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const at = (i, j) => h[(((j + N) % N) * N + ((i + N) % N)) * 4], o = (y * N + x) * 2;
      D[o] = 127.5 + 127.5 * clamp((at(x + 1, y) - at(x - 1, y)) * k, -1, 1); D[o + 1] = 127.5 + 127.5 * clamp((at(x, y + 1) - at(x, y - 1)) * k, -1, 1);
    }
    const t = new THREE.DataTexture(D, N, N, THREE.RGFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = FX.post ? 4 : 1; t.needsUpdate = true;
    return (this._det[key] = t);
  },
  // Höhe für das Darstellungsnetz: bikubisch geglättet + feine Details
  meshHeight(x, z, H = this.G.H) {
    const G = this.G;
    const fx = clamp(x / CELL, 0, HN - 1.0001), fz = clamp(z / CELL, 0, HN - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    const row = (jj) => {
      const r = clamp(jj, 0, HN - 1) * HN;
      return cr(H[r + clamp(i - 1, 0, HN - 1)], H[r + i], H[r + Math.min(HN - 1, i + 1)], H[r + Math.min(HN - 1, i + 2)], tx);
    };
    let h = cr(row(j - 1), row(j), row(j + 1), row(j + 2), tz);
    // vor Felswänden linear wie th(): bikubisch gäbe der Abtrag Wellen (Maps.cliffPrep, buildCliffs)
    const Cl = CURMAP && CURMAP.cl;
    if (Cl && Cl.near[j * Cl.nc + i]) { const k = j * HN + i; h = lerp(lerp(H[k], H[k + 1], tx), lerp(H[k + HN], H[k + HN + 1], tx), tz); }
    // an Felsen (fels.js) genau wie th(): dort liegt das Felsnetz auf, sein Rand muss auf den Dreiecken des Geländes liegen
    const Fe = CURMAP && CURMAP.fels;
    if (Fe && Fe.near[Math.min(Fe.nc - 1, j) * Fe.nc + Math.min(Fe.nc - 1, i)]) { const k = j * HN + i; return lerp(lerp(H[k], H[k + 1], tx), lerp(H[k + HN], H[k + HN + 1], tx), tz); }
    if (this.detailN) h += (this.detailN.fbm(x / 22, z / 22, 2) - 0.5) * 1.2;
    // eingeebnete Flächen (Gebäude, Stationen) exakt flach lassen: weder das bikubische Überschwingen noch das
    // Detailrauschen (±0,6 m) dürfen durch flache Anlagen wie Parkplätze drücken. Natürliches Gelände ist praktisch nie so eben, nur eingeebnete Felder (Ecken exakt gleich hoch).
    const i1 = Math.min(HN - 1, i + 1), j1 = Math.min(HN - 1, j + 1);
    const a = H[j * HN + i], b = H[j * HN + i1], c = H[j1 * HN + i], d = H[j1 * HN + i1];
    const span = Math.max(a, b, c, d) - Math.min(a, b, c, d);
    if (span < 0.3) { const lin = lerp(lerp(a, b, tx), lerp(c, d, tx), tz); h = lerp(lin, h, smoothstep(0.01, 0.3, span)); }
    return h;
  },
  panoStoff() {
    if (!this.panoMat || this.panoMat.userData.q !== this.quality) {
      this.panoMat = this.Q.std ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
      this.panoMat.userData.q = this.quality;
      this.patchTerrain(this.panoMat, { rockLo: 0.2, relief: 0.2, snow: true });
    }
    return this.panoMat;
  },
  // Material des Geländes der Stufe: Boden, Felswand oder Fels (auch für die Shader vorab, siehe shader.js)
  terrMat(art, map, bumpMap, ort = !!(CURMAP && CURMAP.boden)) {
    const m = this.Q.std ? new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.9, roughness: 0.88, metalness: 0 }) : new THREE.MeshLambertMaterial({ map, bumpMap, bumpScale: 0.8 });
    this.patchTerrain(m, art === 'wand' ? { forest: true, cliff: true } : { sparkle: this.Q.sparkle, forest: true, drift: this.Q.std, fels: art === 'fels', ort });
    return m;
  },
  // Gelände in 8×8 Kacheln (gemeinsame Randpunkte, Normalen aus dem ganzen Netz → gleiche Optik wie ein Stück),
  // damit nur sichtbare Kacheln gezeichnet werden. terrainGeo hält das ganze Netz für Höhenabfragen (surfH).
  buildTerrainMesh() {
    const f = this.Q.mesh, n = (HN - 1) * f + 1, step = CELL / f;
    this.detailN = f > 1 ? makeNoise(this.G.seed + 404) : null;
    const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = i * step, z = j * step;
      pos[k * 3] = x; pos[k * 3 + 1] = f > 1 ? this.meshHeight(x, z) : this.G.H[(j * HN) + i]; pos[k * 3 + 2] = z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (this.terrainGeo) this.terrainGeo.dispose();
    this.terrainGeo = g; this.meshN = n;
    this.gridNormals(0, n - 1, 0, n - 1);
    if (this.terrainMat) this.terrainMat.dispose();
    if (this.cliffMat) this.cliffMat.dispose();
    this.terrainMatId = (this.terrainMatId || 0) + 1; // Böschungen (syncCuts) nutzen dasselbe Material
    this.terrainMat = this.terrMat('boden', this.splatTex, this.bumpTex);
    // Felswände (buildCliffs): derselbe Shader, aber überall Fels – ohne das bekamen gerundete Oberkanten und Absätze
    // Wiesenfarbe, Waldteppich und dunklen Waldboden, und die Wände gingen aus der Ferne im Wald unter
    this.cliffMat = this.terrMat('wand', this.splatTex, this.bumpTex);
    // Felsen nach dem Geländemodell (fels.js): Fels nach der Steilheit, aber ohne Waldfarbe und mit mehr Streifen an den Wänden
    if (this.felsMat) this.felsMat.dispose();
    this.felsMat = this.terrMat('fels', this.splatTex, this.bumpTex);
    // Kacheln
    if (this.terrain) for (const t of this.terrainTiles || []) t.geometry.dispose();
    const T = TERRAIN_TILES, tq = (n - 1) / T, tv = tq + 1;
    const idx = [];
    for (let j = 0; j < tq; j++) for (let i = 0; i < tq; i++) {
      const a = j * tv + i, b = a + 1, c = a + tv, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const index = new THREE.BufferAttribute(tv * tv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1);
    const coarse = f > 1 && this.Q.coarse && tq % 2 === 0 ? this.coarseIndex(tq, tv) : null;
    const Cl = CURMAP && (CURMAP.cl || CURMAP.fels), sag = !!(CURMAP && CURMAP.fels);
    const grp = new THREE.Group();
    this.terrainTiles = [];
    for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) {
      const P = new Float32Array(tv * tv * 3), N = new Float32Array(tv * tv * 3), U = new Float32Array(tv * tv * 2), U1 = new Float32Array(tv * tv * 2);
      for (let j = 0; j < tv; j++) for (let i = 0; i < tv; i++) {
        const gi = tx * tq + i, gj = ty * tq + j, k = j * tv + i, gk = gj * n + gi;
        U[k * 2] = gi / (n - 1); U[k * 2 + 1] = gj / (n - 1);
        U1[k * 2] = gi * step / 9; U1[k * 2 + 1] = gj * step / 9;
        P[k * 3] = pos[gk * 3]; P[k * 3 + 1] = pos[gk * 3 + 1] - (sag ? this.felsSag(gi, gj) : 0); P[k * 3 + 2] = pos[gk * 3 + 2];
        N[k * 3] = nor[gk * 3]; N[k * 3 + 1] = nor[gk * 3 + 1]; N[k * 3 + 2] = nor[gk * 3 + 2];
      }
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(P, 3));
      tg.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      tg.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      tg.setAttribute('uv1', new THREE.BufferAttribute(U1, 2));
      tg.setIndex(index);
      tg.computeBoundingSphere();
      const m = new THREE.Mesh(tg, this.terrainMat);
      m.receiveShadow = true;
      // Kacheln mit Felswänden bleiben fein (die Wände setzen auf dem feinen Netz auf)
      let cliff = false;
      if (Cl) for (let j = Math.floor(ty * tq / f); j <= Math.min(Cl.nc - 1, (ty + 1) * tq / f) && !cliff; j++) for (let i = Math.floor(tx * tq / f); i <= Math.min(Cl.nc - 1, (tx + 1) * tq / f); i++) if (Cl.near[j * Cl.nc + i]) { cliff = true; break; }
      m.userData.tile = { tx, ty, i0: tx * tq, j0: ty * tq, tv, fine: index, coarse: cliff ? null : coarse, isCoarse: false };
      grp.add(m); this.terrainTiles.push(m);
    }
    this.terrain = grp;
    this.root.add(grp);
    this.levelsSeen = this.G.levels.length;
    this.buildCliffs(); this.buildFelsen();
    this.updateTerrainLod(true);
  },
  // Index einer groben Kachel: innen 2 × 2 Zellen als ein Viereck, am Kachelrand bleiben alle Punkte (Fächer um die Zellmitte),
  // damit grobe und feine Nachbarkacheln ohne Spalt aneinanderstoßen. Gleiche Drehrichtung wie das feine Netz.
  coarseIndex(tq, tv) {
    const V = (i, j) => j * tv + i, out = [];
    for (let j = 0; j < tq; j += 2) for (let i = 0; i < tq; i += 2) {
      const a = V(i, j), b = V(i + 2, j), c = V(i, j + 2), d = V(i + 2, j + 2);
      if (i > 0 && j > 0 && i + 2 < tq && j + 2 < tq) { out.push(a, c, b, b, c, d); continue; }
      // Umlauf a → c → d → b, Randseiten mit ihrem Mittelpunkt
      const ring = [a];
      if (i === 0) ring.push(V(i, j + 1));
      ring.push(c);
      if (j + 2 === tq) ring.push(V(i + 1, j + 2));
      ring.push(d);
      if (i + 2 === tq) ring.push(V(i + 2, j + 1));
      ring.push(b);
      if (j === 0) ring.push(V(i + 1, j));
      const m = V(i + 1, j + 1);
      for (let k = 0; k < ring.length; k++) out.push(m, ring[k], ring[(k + 1) % ring.length]);
    }
    return new THREE.BufferAttribute(tv * tv > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1);
  },
  // ferne Kacheln grob, nahe fein (mit Abstand zwischen Ein- und Ausschalten gegen Flackern)
  updateTerrainLod(force) {
    if (!this.terrainTiles) return;
    const D = this.photo || (this.ride && !this.ride.kfz) ? Infinity : this.Q.coarse || Infinity, p = this.camera.position;
    for (const m of this.terrainTiles) {
      const t = m.userData.tile;
      if (!t.coarse) continue;
      const s = m.geometry.boundingSphere, d = s.center.distanceTo(p) - s.radius;
      const want = t.isCoarse ? d > D * 0.9 : d > D * 1.1;
      if (want === t.isCoarse && !force) continue;
      t.isCoarse = want; m.geometry.setIndex(want ? t.coarse : t.fine);
    }
  },
  // Raster, wie es zu sehen ist: oberhalb von Felswänden das natürliche Gelände statt des Abtrags (Bergschatten, Relief)
  visH() {
    const G = this.G, C = CURMAP && CURMAP.cl;
    if (!C) return G.H;
    const H = Float32Array.from(G.H); for (const k of C.hi) H[k] += C.D[k];
    return H;
  },
  // Normalen wie BufferGeometry.computeVertexNormals (Flächennormalen gewichtet, gleiche Reihenfolge), nur im Bereich
  gridNormals(i0, i1, j0, j1) {
    const n = this.meshN, P = this.terrainGeo.attributes.position.array, N = this.terrainGeo.attributes.normal.array;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j * n + i) * 3; N[k] = N[k + 1] = N[k + 2] = 0; }
    const inR = (i, j) => i >= i0 && i <= i1 && j >= j0 && j <= j1;
    const addN = (i, j, x, y, z) => { if (!inR(i, j)) return; const k = (j * n + i) * 3; N[k] += x; N[k + 1] += y; N[k + 2] += z; };
    const tri = (ia, ja, ib, jb, ic, jc) => {
      // Ecken A, B, C wie in three.js: (C − B) × (A − B)
      const a = (ja * n + ia) * 3, b = (jb * n + ib) * 3, c = (jc * n + ic) * 3;
      const cbx = P[c] - P[b], cby = P[c + 1] - P[b + 1], cbz = P[c + 2] - P[b + 2];
      const abx = P[a] - P[b], aby = P[a + 1] - P[b + 1], abz = P[a + 2] - P[b + 2];
      const x = cby * abz - cbz * aby, y = cbz * abx - cbx * abz, z = cbx * aby - cby * abx;
      addN(ia, ja, x, y, z); addN(ib, jb, x, y, z); addN(ic, jc, x, y, z);
    };
    for (let j = Math.max(0, j0 - 1); j <= Math.min(n - 2, j1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(n - 2, i1); i++) {
      tri(i, j, i, j + 1, i + 1, j);         // a, c, b
      tri(i + 1, j, i, j + 1, i + 1, j + 1); // b, c, d
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = (j * n + i) * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1;
      N[k] /= l; N[k + 1] /= l; N[k + 2] /= l;
    }
  },
  // Höhen (und Normalen) in einem Gitterbereich neu berechnen und nur die betroffenen Kacheln hochladen
  updateTerrainRegion(i0, i1, j0, j1) {
    const G = this.G, n = this.meshN, f = this.Q.mesh, step = CELL / f, pos = this.terrainGeo.attributes.position.array;
    i0 = clamp(i0, 0, n - 1); i1 = clamp(i1, 0, n - 1); j0 = clamp(j0, 0, n - 1); j1 = clamp(j1, 0, n - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) pos[(j * n + i) * 3 + 1] = f > 1 ? this.meshHeight(i * step, j * step) : G.H[j * HN + i];
    // Normalen hängen von den Nachbarn ab: Bereich um einen Punkt erweitern
    const a0 = Math.max(0, i0 - 1), a1 = Math.min(n - 1, i1 + 1), b0 = Math.max(0, j0 - 1), b1 = Math.min(n - 1, j1 + 1);
    this.gridNormals(a0, a1, b0, b1);
    const N = this.terrainGeo.attributes.normal.array, sag = !!(CURMAP && CURMAP.fels);
    this.felsTouch(a0 * step, a1 * step, b0 * step, b1 * step);
    for (const m of this.terrainTiles) {
      const t = m.userData.tile;
      if (t.i0 > a1 || t.i0 + t.tv - 1 < a0 || t.j0 > b1 || t.j0 + t.tv - 1 < b0) continue;
      const P = m.geometry.attributes.position.array, NN = m.geometry.attributes.normal.array;
      for (let j = Math.max(b0, t.j0); j <= Math.min(b1, t.j0 + t.tv - 1); j++) for (let i = Math.max(a0, t.i0); i <= Math.min(a1, t.i0 + t.tv - 1); i++) {
        const k = ((j - t.j0) * t.tv + (i - t.i0)) * 3, gk = (j * n + i) * 3;
        P[k + 1] = pos[gk + 1] - (sag ? this.felsSag(i, j) : 0); NN[k] = N[gk]; NN[k + 1] = N[gk + 1]; NN[k + 2] = N[gk + 2];
      }
      m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.needsUpdate = true;
      m.geometry.computeBoundingSphere();
    }
    // Felsplateaus folgen dem Netz: neu, wenn der Bereich an eine Felswand reicht
    const Cl = CURMAP && CURMAP.cl;
    if (Cl) {
      const f2 = this.Q.mesh, ci0 = Math.max(0, Math.floor(a0 / f2) - 1), ci1 = Math.min(Cl.nc - 1, Math.ceil(a1 / f2)), cj0 = Math.max(0, Math.floor(b0 / f2) - 1), cj1 = Math.min(Cl.nc - 1, Math.ceil(b1 / f2));
      let hit = false; for (let j = cj0; j <= cj1 && !hit; j++) for (let i = ci0; i <= ci1; i++) if (Cl.near[j * Cl.nc + i]) { hit = true; break; }
      if (hit) this.buildCliffs();
    }
  },
  // Gebäude-Shader: Holz, Stein, Putz, Blech, Schnee … als Muster mit Relief (Materialkanal aMat aus GB)
  // merged: zusammengeführte Teile – Modellkoordinaten kommen aus aLp/aLn statt position/normal
  // Modelle entstehen Dreieck für Dreieck, jedes mit eigenen Ecken. Hier werden gleiche Ecken zusammengelegt (Index): Die Grafikkarte
  // rechnet sie dann nur einmal, das Bild bleibt genau gleich. Lohnt sich bei allem, was oft vorkommt (Bäume, Autos, Figuren, Sessel).
  // Der Schattenpass braucht nur die Lage und kann noch viel mehr Ecken teilen: dafür ein zweiter Index (geo.idxS, schattenIndex).
  // Nicht für Modelle, die danach noch zusammengefügt werden (mergeGeos, feinSort: ohne Index)
  teilen(geo) {
    if (!geo || geo.index || geo.idxS) return geo;
    const A = Object.values(geo.attributes), n = A.length ? A[0].count : 0; if (!n || A.some((a) => a.isInterleavedBufferAttribute || a.count !== n || !(a.array instanceof Float32Array))) return geo;
    const B = A.map((a) => { for (let i = 0; i < a.array.length; i++) if (a.array[i] === 0) a.array[i] = 0; return [new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length), a.itemSize]; });
    const P = B[A.indexOf(geo.attributes.position)], such = (L) => {
      let m = 16; while (m < n * 2) m *= 2; const T = new Int32Array(m).fill(-1), von = new Uint32Array(n);
      for (let i = 0; i < n; i++) {
        let h = 2166136261; for (const [u, w] of L) for (let k = i * w, e = k + w; k < e; k++) { h = Math.imul(h ^ u[k], 16777619); h ^= h >>> 15; }
        let q = h & (m - 1);
        for (; T[q] >= 0; q = (q + 1) & (m - 1)) { const j = T[q]; let gl = true; for (const [u, w] of L) { for (let k = 0; k < w; k++) if (u[i * w + k] !== u[j * w + k]) { gl = false; break; } if (!gl) break; } if (gl) break; }
        if (T[q] < 0) T[q] = i;
        von[i] = T[q]; // erste gleiche Ecke
      }
      return von;
    };
    const von = such(B), vonP = such([P]), neu = new Uint32Array(n); let c = 0;
    for (let i = 0; i < n; i++) if (von[i] === i) neu[i] = c++;
    const I = c > 65535 ? Uint32Array : Uint16Array, ix = new I(n), is = new I(n);
    for (let i = 0; i < n; i++) { ix[i] = neu[von[i]]; is[i] = neu[vonP[i]]; } // vonP[i] ist die erste Ecke an dieser Stelle, also selbst eine der behaltenen
    for (const [k, a] of Object.entries(geo.attributes)) {
      const w = a.itemSize, r = new Float32Array(c * w); for (let i = 0; i < n; i++) if (von[i] === i) for (let j = 0; j < w; j++) r[neu[i] * w + j] = a.array[i * w + j];
      geo.setAttribute(k, new THREE.BufferAttribute(r, w));
    }
    geo.setIndex(new THREE.BufferAttribute(ix, 1)); geo.idxS = new THREE.BufferAttribute(is, 1);
    return geo;
  },
  // Netz im Schattenpass mit dem Index zeichnen, der nur gleiche Lagen kennt
  schattenIndex(me) {
    if (me.geometry.idxS) { me.onBeforeShadow = (r, o, c, sc, g) => { g.idxM = g.index; g.index = g.idxS; }; me.onAfterShadow = (r, o, c, sc, g) => { g.index = g.idxM; }; }
    return me;
  },
  // Hecken: Schatten wirft nur die Hülle. Die Blattbüschel liegen dicht auf ihr und waren die Hälfte aller Dreiecke der Schattenkarte
  schattenHuelle(me) {
    const n = me.geometry.userData.huelle;
    if (n) { me.onBeforeShadow = (r, o, c, sc, g) => { g.drawRange.count = n; }; me.onAfterShadow = (r, o, c, sc, g) => { g.drawRange.count = Infinity; }; }
    return me;
  },
  // Instanzen mit dem Gebäudematerial tragen immer eine Farbe (weiß = unverändert): Ohne wäre es für three.js ein zweiter Shader,
  // und das Übersetzen dauert beim ersten Mal Sekunden
  instBody(geo, n, mat = this.matBody) { const m = new THREE.InstancedMesh(this.teilen(geo), mat, n); m.frustumCulled = false; m.setColorAt(0, WEISS); return this.schattenIndex(m); },
  // Zufall je Zelle für die Muster der Gebäude (uBaN): je Bildpunkt einer Tabelle von 256 × 256 der Wert der Zelle und der drei
  // Nachbarn rechts, darüber und schräg darüber. Ein Griff in die Tabelle ersetzt vier gerechnete Zufallswerte: gleiches Bild, aber der
  // Shader ist in halber Zeit übersetzt. Gerechnet wie früher im Shader (einfache Genauigkeit)
  zufallTab() {
    if (this._zuf) return this._zuf;
    const n = 256, f = Math.fround, H = new Float32Array(n * n), D = new Uint8Array(n * n * 4), A = f(233.34), B = f(851.73), C = f(23.45);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = f(x * A), b = f(y * B); a = f(a - Math.floor(a)); b = f(b - Math.floor(b));
      const d = f(f(a * f(a + C)) + f(b * f(b + C))), q = f(f(a + d) * f(b + d));
      H[y * n + x] = q - Math.floor(q);
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4, x1 = (x + 1) & 255, y1 = ((y + 1) & 255) * n;
      D[o] = Math.round(H[y * n + x] * 255); D[o + 1] = Math.round(H[y * n + x1] * 255); D[o + 2] = Math.round(H[y1 + x] * 255); D[o + 3] = Math.round(H[y1 + x1] * 255);
    }
    const t = this._zuf = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.needsUpdate = true;
    return t;
  },
  patchBuildings(mat, merged) {
    const U = { uBaN: { value: this.zufallTab() }, uXGlow: { value: new THREE.Color(0, 0, 0) }, uWinter: this.terrU.uWinter, uBounce: this.terrU.uBounce, uSnowTab: this.snowU.uSnowTab, uSkyTop: this.waterU.uSkyTop, uSkyHor: this.waterU.uSkyHor };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      // Dachschnee nach der Schneelage in der Höhe des Gebäudes (Weltposition: zusammengeführte Teile liegen schon in Welt)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat; varying float vMat; varying vec3 vLp; varying vec3 vLn; varying float vWy; uniform float uWinter; ' + SNOW_TAB_GLSL('uSnowTab', 'vSnowAt') + (merged ? ' attribute vec3 aLp; attribute vec3 aLn;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; ' + (merged ? 'vLp = aLp; vLn = aLn;' : 'vLp = position; vLn = normal;')
          + '\nif (abs(aMat - 29.0) < 0.5 && uWinter * vSnowAt((modelMatrix * vec4(position, 1.0)).y) < 14.0) transformed = vec3(0.0);') // Schneewulst: ohne Schnee fällt das Dreieck auf einen Punkt zusammen
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vMat; varying vec3 vLp; varying vec3 vLn; uniform float uWinter; uniform vec3 uBounce; varying float vWy; uniform vec3 uSkyTop; uniform vec3 uSkyHor;
        ${SKY_ENV_GLSL}
        ${SNOW_TAB_GLSL('uSnowTab', 'bSnowAt')}
        uniform sampler2D uBaN; uniform vec3 uXGlow; // Zufallstabelle (zufallTab), Schein der Weihnachtslichter (xmas.js, sonst schwarz)
        // & 255: Ortshäuser rechnen in Weltkoordinaten (bis 9000 m), die Tabelle wiederholt sich alle 256 Zellen
        float bHash(vec2 p) { return texelFetch(uBaN, ivec2(floor(p)) & 255, 0).r; }
        float bNoise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec4 h = texelFetch(uBaN, ivec2(i) & 255, 0);
          return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
        // Weichzeichnen nach Pixelgröße p (Meter je Bildpunkt; bei bNz in Rauschzellen):
        // bFade: wie weit ein Muster der Periode per schon in seinen Mittelwert übergegangen ist (0 scharf, 1 nur Mittel)
        float bFade(float p, float per) { return smoothstep(0.2, 0.55, p / per); }
        // Rauschen bzw. Zufallswert je Feld, das unter einen Bildpunkt fällt, läuft auf seinen Mittelwert 0,5 aus
        float bNz(vec2 q, float p) { return mix(bNoise(q), 0.5, smoothstep(0.3, 0.8, p)); }
        float bHz(vec2 c, float p, float per) { return mix(bHash(c), 0.5, bFade(p, per)); }
        // Übergang von a nach b, mindestens 1,5 Bildpunkte breit
        float bSt(float a, float b, float x, float p) { float m = 0.5 * (a + b), h = 0.5 * max(max(abs(b - a), 1.5 * p), 1e-5); return smoothstep(-h, h, (x - m) * (b < a ? -1.0 : 1.0)); }
        // Fuge/Linie im Abstand d (Meter) zur Mitte: halbe Breite hw, Kante e. Mindestens 1,5 Bildpunkte breit und dafür
        // schwächer (gleicher Flächenanteil); bei Periode per geht sie in ihren Mittelwert (Flächenanteil) über.
        float bLineP(float d, float hw, float e, float p, float per) {
          float w = max(hw, 0.75 * p), ee = max(e, 1.5 * p);
          return mix((1.0 - smoothstep(w - 0.5 * ee, w + 0.5 * ee, d)) * hw / w, 2.0 * hw / per, bFade(p, per)); }
        // Sägezahn je Reihe (Schindeln): der Rücksprung am Reihenende mindestens 1,5 Bildpunkte (p in Reihen) breit
        float bSaw(float f, float p) { float s = max(0.06, 1.5 * p); return mix(f * smoothstep(1.0, 1.0 - s, f), 0.5, bFade(p, 1.0)); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float bH = 0.0, bGl = 1.0;
        int bm = int(vMat + 0.5);
        if (bm > 0) {
          vec3 an = bm == 26 ? abs(cross(dFdx(vLp), dFdy(vLp))) : abs(vLn); // Laub: wirkliche Fläche, die gerundete Normale zöge das Muster in Streifen
          bool top = an.y > max(an.x, an.z);
          vec2 uv = top ? vLp.xz : (an.x > an.z ? vLp.zy : vLp.xy);
          // wa: Meter entlang der Wand, auch bei gedrehten Wänden in Weltkoordinaten (Ortshäuser)
          float wa = top ? vLp.x : dot(vLp.xz, normalize(vec2(-vLn.z, vLn.x) + vec2(1e-5, 0.0)));
          vec2 zg = bm == 27 ? vec2(0.18, 0.16) : vec2(0.3, 0.34); // Ziegelmaß: Pfannen, in der Altstadt Biberschwänze
          if (bm == 25 || bm == 27 || bm == 31) { vec2 dh = vLn.xz / max(length(vLn.xz), 1e-4); uv = vec2(dot(vLp.xz, vec2(-dh.y, dh.x)), dot(vLp.xz, dh) / max(vLn.y, 0.2)); } // Ziegelreihen entlang der Traufe
          // Pixelgröße in Metern (fwidth): Kanten werden mindestens einen Bildpunkt breit gezeichnet, Muster und Rauschen,
          // die kleiner als ein Bildpunkt werden, laufen auf ihren Mittelwert aus – wie ein Renderer mit Supersampling,
          // sonst flimmern Fugen, Maserung und Schindeln beim Bewegen und bilden Moiré
          vec2 bpu = fwidth(uv); float bpa = fwidth(wa), bp = max(bpu.x, bpu.y);
          float k = 1.0, bA = 0.0; vec3 bT = vec3(1.0); // bA: Pixelgröße je Periode des Reliefs (blendet das Relief aus)
          if (bm == 1) { // Blockbohlen, waagrecht
            float row = floor(uv.y / 0.24), f = fract(uv.y / 0.24), lo = step(f, 0.5);
            float gap = 1.0 - bLineP(min(f, 1.0 - f) * 0.24, mix(0.024, 0.017, lo), mix(0.048, 0.034, lo), bpu.y, 0.24);
            float grain = bNz(vec2(uv.x * 0.7 + row * 3.1, uv.y * 30.0), bpu.y * 30.0);
            k = (0.8 + 0.25 * bHz(vec2(row, 3.0), bpu.y, 0.24)) * (0.5 + 0.5 * gap) * (0.88 + 0.22 * grain);
            bH = gap * 0.9 + grain * 0.15; bA = bpu.y / 0.24;
          } else if (bm == 2 || bm == 9) { // Bretter senkrecht / Holzdielen
            float a = uv.x, pa = bpu.x, w = bm == 2 ? 0.2 : 0.16; // Dielen oben: uv.x ist vLp.x
            float col = floor(a / w), f = fract(a / w), lo = step(f, 0.5);
            float gap = 1.0 - bLineP(min(f, 1.0 - f) * w, w * mix(0.06, 0.05, lo), w * mix(0.12, 0.1, lo), pa, w);
            float grain = bNz(vec2(a * 25.0, (bm == 2 ? uv.y : vLp.z) * 0.8 + col * 4.0), pa * 25.0);
            k = (0.82 + 0.22 * bHz(vec2(col, 1.0), pa, w)) * (0.6 + 0.4 * gap) * (0.9 + 0.18 * grain);
            bH = gap * 0.22; bA = pa / w;
          } else if (bm == 3) { // Bruchsteinmauer
            // Schichten von 34 cm, Steine 50 bis 90 cm lang; dunkle, schmale Fugen und Poren wie im Tuff der Gegend
            vec2 q = uv / vec2(0.7, 0.34); float r = floor(q.y);
            q.x = q.x * (0.78 + 0.5 * bHash(vec2(r, 4.0))) + mod(r, 2.0) * 0.5 + bHash(vec2(r, 9.0)) * 0.4;
            vec2 c = floor(q), f = fract(q);
            float mortar = 1.0 - max(bLineP(min(f.x, 1.0 - f.x) * 0.7, 0.011, 0.02, bpu.x, 0.7), bLineP(min(f.y, 1.0 - f.y) * 0.34, 0.011, 0.02, bpu.y, 0.34));
            float st = bNz(uv * 6.0, bp * 6.0), po = smoothstep(0.66, 0.86, bNz(uv * vec2(17.0, 23.0), bp * 23.0));
            k = mix(0.78, (0.86 + 0.2 * bHz(c, bp, 0.34)) * (0.92 + 0.14 * st) * (1.0 - 0.16 * po), mortar);
            bT = mix(vec3(1.0), vec3(1.06, 1.0, 0.88), bHz(c + 7.0, bp, 0.34)); // graue und gelbliche Steine
            bH = mortar * 0.045 + st * 0.03 - po * 0.01; bA = bp / 0.34;
          } else if (bm == 4) { // Putz
            // Körnung (Kratz- und Reibeputz), Kellenschläge, große Wetterflecken; dazu Regenfahnen, schmal quer zur Wand und lang in der Höhe.
            // alt: wie verwittert die Wand ist, wechselt von Haus zu Haus (Rauschen über rund 25 m)
            vec2 pq = top ? uv : vec2(wa, uv.y); float pp = top ? bp : max(bpa, bpu.y), alt = smoothstep(0.25, 0.75, bNoise(vLp.xz * 0.04 + 11.3));
            float n = bNz(pq * 2.5, pp * 2.5), ko = 0.5, fl = bNoise(pq * vec2(0.31, 0.45) + 3.7);
            float ra = 0.5;
            // nur rechnen, was noch größer als ein Bildpunkt ist: Körnung bis rund 25 m, feine Fahnen bis rund 90 m Abstand
            if (pp < 0.0235) ko = bNz(pq * 34.0, pp * 34.0) * 0.6 + (pp < 0.0112 ? bNz(pq * 71.0 + 3.1, pp * 71.0) : 0.5) * 0.4;
            if (!top && pp < 0.24) ra = bNz(vec2(pq.x * 3.3, pq.y * 0.22 + 1.9), pp * 3.3) * 0.65 + (pp < 0.088 ? bNz(vec2(pq.x * 9.0, pq.y * 0.5 + 7.7), pp * 9.0) : 0.5) * 0.35;
            k = (0.93 + 0.1 * n) * (0.84 + 0.3 * ko) * (0.93 + 0.13 * fl) * (1.0 - (0.03 + 0.08 * alt) * smoothstep(0.5, 0.85, ra));
            bT = mix(vec3(1.0), vec3(0.985, 0.975, 0.945), alt * fl);
            bH = n * 0.01 + ko * 0.006 * (1.0 - smoothstep(0.006, 0.02, pp)); bA = pp / 0.4;
          } else if (bm == 5 || bm == 20 || bm == 21) { // Dach: Schnee, wenn in dieser Höhe genug liegt; sonst Schindeln (20 Ziegelrot, 21 Schiefer)
            float roofSnow = uWinter * smoothstep(6.0, 22.0, bSnowAt(vWy));
            if (roofSnow > 0.5) { if (bm == 20 && vColor.r < 0.7) diffuseColor.rgb *= vec3(0.896, 0.922, 0.965) / max(vColor.rgb, 0.05); float n = bNoise(uv * 0.45) * 0.7 + bNz(uv * 1.6, bp * 1.6) * 0.3; k = 0.97 + 0.04 * n; bH = n * 0.35; bA = bp / 1.5; }
            else {
              if (uWinter > 0.5) diffuseColor.rgb *= vec3(0.33, 0.259, 0.17); // Dachfarbe (im Winter ist das Material weiß)
              vec2 q = uv / vec2(0.32, 0.2); float r = floor(q.y); q.x += mod(r, 2.0) * 0.5;
              vec2 f = fract(q);
              float edge = max(bLineP(min(f.x, 1.0 - f.x) * 0.32, 0.0125, 0.025, bpu.x, 0.32), bLineP(min(f.y, 1.0 - f.y) * 0.2, 0.00625, 0.0125, bpu.y, 0.2));
              k = (0.8 + 0.24 * bHz(floor(q), bp, 0.2)) * (1.0 - 0.45 * edge);
              bH = bSaw(f.y, bpu.y / 0.2) * 0.07; bA = bp / 0.2;
              // Dachplatten zwischen Ocker und Schiefergrau, in weichen Flecken (verwittert)
              float rt = bNoise(uv * 0.9 + 5.3) * 0.65 + bNz(uv * 3.1 + 1.7, bp * 3.1) * 0.35;
              if (bm == 5) diffuseColor.rgb *= mix(vec3(1.16, 0.98, 0.68), vec3(0.84, 0.88, 0.95), smoothstep(0.3, 0.7, rt));
              else if (bm == 20) diffuseColor.rgb *= mix(vec3(1.2, 0.62, 0.5), vec3(0.8, 0.5, 0.44), smoothstep(0.25, 0.75, rt)) * (0.86 + 0.24 * bNoise(uv * 0.17 + 9.1));
              else diffuseColor.rgb *= mix(vec3(0.4, 0.5, 0.82), vec3(0.3, 0.38, 0.6), smoothstep(0.3, 0.7, rt));
            }
          } else if (bm == 25 || bm == 27) { // Dach in der Farbe des Luftbilds (Eckpunktfarbe), im Winter unter Schnee
            if (uWinter * smoothstep(6.0, 22.0, bSnowAt(vWy)) > 0.5) { diffuseColor.rgb = vec3(0.896, 0.922, 0.965); float n = bNoise(uv * 0.45) * 0.7 + bNz(uv * 1.6, bp * 1.6) * 0.3; k = 0.97 + 0.04 * n; bH = n * 0.35; bA = bp / 1.5; }
            else {
              vec2 q = uv / zg; if (bm == 27) q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q);
              float edge = max(bLineP(min(f.x, 1.0 - f.x) * zg.x, 0.0125, 0.025, bpu.x, zg.x), bLineP(min(f.y, 1.0 - f.y) * zg.y, 0.01, 0.02, bpu.y, zg.y)), rt = bNoise(uv * 0.55 + 5.3) * 0.6 + bNz(uv * 2.3 + 1.7, bp * 2.3) * 0.4;
              diffuseColor.rgb = vColor.rgb; k = (0.86 + 0.2 * bHz(floor(q), bp, zg.x)) * (1.0 - 0.25 * edge) * (0.88 + 0.26 * rt); bH = bSaw(f.y, bpu.y / zg.y) * 0.03; bA = bp / zg.y;
            }
          } else if (bm == 24 || bm == 30 || bm == 31) { // Flachdach, Platz, Becken: genau die angegebene Farbe, im Winter unter Schnee
            float pn = bNoise(uv * 0.5) * 0.6 + bNz(uv * 2.3, bp * 2.3) * 0.4;
            if (uWinter * smoothstep(6.0, 22.0, bSnowAt(vWy)) > 0.5) { diffuseColor.rgb = vec3(0.896, 0.922, 0.965); k = 0.97 + 0.04 * pn; bH = pn * 0.35; bA = bp / 1.5; }
            else {
              diffuseColor.rgb = vColor.rgb; k = 0.9 + 0.18 * pn;
              if (bm == 30) { // Kiesschüttung, darunter zeichnen sich die Dachbahnen ab, in Senken dunkler vom Wasser
                float bj = bLineP(min(fract(uv.x / 2.0), 1.0 - fract(uv.x / 2.0)) * 2.0, 0.03, 0.05, bpu.x, 2.0);
                k = (0.8 + 0.3 * pn) * (0.88 + 0.24 * bNz(uv * 7.0, bp * 7.0)) * (1.0 - 0.16 * bj) * (1.0 - 0.16 * smoothstep(0.58, 0.72, bNoise(uv * 0.17 + 3.7)));
              } else if (bm == 31) { // Trapezblech: Rippen talwärts, Querstöße alle 6 m
                float br = fract(uv.x / 0.33), rp = mix(smoothstep(0.12, 0.3, br) * smoothstep(0.88, 0.7, br), 0.5, bFade(bpu.x, 0.33));
                k = (0.82 + 0.16 * rp + 0.08 * pn) * (1.0 - 0.18 * bLineP(min(fract(uv.y / 6.0), 1.0 - fract(uv.y / 6.0)) * 6.0, 0.02, 0.04, bpu.y, 6.0)); bH = rp * 0.05; bA = bpu.x / 0.33;
              }
            }
          } else if (bm == 33 || bm == 34) { // Vorgärten: Pflaster im Halbverband, Splitt und Mulch; im Winter unter Schnee
            if (uWinter * smoothstep(4.0, 14.0, bSnowAt(vWy)) > 0.5) { float pn = bNoise(uv * 0.5) * 0.6 + bNz(uv * 2.3, bp * 2.3) * 0.4; diffuseColor.rgb = vec3(0.896, 0.922, 0.965); k = 0.97 + 0.04 * pn; bH = pn * 0.35; bA = bp / 1.5; }
            else if (bm == 33) {
              vec2 g = uv / vec2(0.3, 0.2); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g); float h = bHz(floor(g), bp, 0.2);
              float fu = max(bLineP(min(f.x, 1.0 - f.x) * 0.3, 0.004, 0.008, bpu.x, 0.3), bLineP(min(f.y, 1.0 - f.y) * 0.2, 0.004, 0.008, bpu.y, 0.2));
              diffuseColor.rgb = vColor.rgb; k = (0.66 + 0.68 * h) * (1.0 - 0.45 * fu) * (0.93 + 0.14 * bNz(uv * 0.9, bp)); bH = -fu * 0.02; bA = bp / 0.2;
            } else {
              float n1 = bNz(uv * 31.0, bp * 31.0), n2 = bNz(uv * 13.0 + 4.1, bp * 13.0), n3 = bNoise(uv * 0.8 + 2.7);
              diffuseColor.rgb = vColor.rgb; k = (0.45 + 0.75 * n1 + 0.35 * n2) * (0.88 + 0.24 * n3); bH = (n1 + n2) * 0.02; bA = bp / 0.05;
            }
          } else if (bm == 32) { // Fassadenpaneele: waagrechte Fugen je Meter, senkrechte Stöße alle 5 m, dazwischen feine Sicken
            float jy = bLineP(min(fract(uv.y), 1.0 - fract(uv.y)), 0.012, 0.024, bpu.y, 1.0), jx = bLineP(min(fract(wa / 5.0), 1.0 - fract(wa / 5.0)) * 5.0, 0.015, 0.03, bpa, 5.0);
            float si = mix(0.5 + 0.5 * cos(uv.y * 62.8318), 0.5, bFade(bpu.y, 0.1));
            k = (0.95 + 0.05 * si) * (1.0 - 0.38 * max(jy, jx)) * (0.97 + 0.05 * bHz(floor(vec2(wa / 5.0, uv.y)), max(bpa, bpu.y), 1.0)) * (0.95 + 0.07 * bNz(vec2(wa * 0.8, uv.y * 0.25), bpa)); bH = -max(jy, jx) * 0.2; bA = max(bpa, bpu.y) / 0.5;
          } else if (bm == 6) { // Blech mit Stehfalz: Falz mindestens einen Bildpunkt breit, dafür schwächer
            float f = fract(uv.x / 0.55), s = max(1.0 / 28.0, bpu.x / 0.55);
            float rib = mix(exp(-pow((f - 0.5) / s, 2.0)) / (28.0 * s), 0.063, bFade(bpu.x, 0.55));
            k = 0.94 + 0.06 * bNz(uv * 1.5, bp * 1.5) - rib * 0.08; bH = rib; bA = bpu.x / 0.55;
          } else if (bm == 7 || bm == 29) { // Schnee (29: Wulst an Dachkanten, Farbe wie die Dächer)
            if (bm == 29) diffuseColor.rgb = vec3(0.896, 0.922, 0.965);
            float n = bNoise(uv * 0.6) * 0.7 + bNz(uv * 2.2, bp * 2.2) * 0.3; k = 0.97 + 0.04 * n; bH = n * 0.4; bA = bp / 1.2;
          } else if (bm == 8) { // Sichtbeton mit Schalungsfugen (dunkle Fugen alle 1,25 m waagrecht und 2,5 m senkrecht)
            float n = bNz(uv * 2.2, bp * 2.2) * 0.7 + bNz(uv * 9.0, bp * 9.0) * 0.3;
            float j = max(bLineP((0.5 - abs(fract(uv.y / 1.25) - 0.5)) * 1.25, 0.0075, 0.015, bpu.y, 1.25), bLineP((0.5 - abs(fract(uv.x / 2.5) - 0.5)) * 2.5, 0.0075, 0.015, bpu.x, 2.5) * 0.5);
            k = (0.86 + 0.16 * n) * (1.0 - j * 0.25); bH = n * 0.2 - j * 0.6; bA = bp / 0.3;
          }
          else if (bm == 10) { // Asphalt: Körnung, hellere Splittkörner, großflächige Flecken
            float n = bNz(uv * 16.0, bp * 16.0) * 0.6 + bNz(uv * 47.0, bp * 47.0) * 0.4, g = mix(smoothstep(0.78, 0.95, bNoise(uv * 31.0 + 7.0)), 0.03, smoothstep(0.3, 0.8, bp * 31.0));
            k = (0.9 + 0.14 * n + g * 0.1) * (0.92 + 0.12 * bNoise(uv * 0.3)); bH = n * 0.3 + g * 0.25; bA = bp / 0.08;
          } else if (bm == 11) { // Sand: feine Körnung, flache Wellen
            float n = bNz(uv * 9.0, bp * 9.0) * 0.5 + bNz(uv * 38.0, bp * 38.0) * 0.5, w = bNz(uv * vec2(0.7, 2.6), bp * 2.6);
            k = 0.9 + 0.1 * n + 0.08 * w; bH = n * 0.25 + w * 0.5; bA = bp / 0.3;
          } else if (bm == 12) { // Glas: senkrechte Sprossen alle 1,1 m (Spiegelung siehe unten)
            k = 1.0 - 0.7 * bLineP((0.5 - abs(fract(uv.x / 1.1) - 0.5)) * 1.1, 0.0225, 0.0165, bpu.x, 1.1);
          } else if (bm == 14) { // Polster: Steppnähte alle 12 cm, weiche Wölbung dazwischen, feines Gewebe
            float f = fract(uv.x / 0.12), s = 1.0 - bLineP(min(f, 1.0 - f) * 0.12, 0.0108, 0.0216, bpu.x, 0.12), n = bNz(uv * 12.0, bp * 12.0);
            k = (0.86 + 0.12 * s) * (0.98 + 0.04 * n); bH = s * 0.4; bA = bpu.x / 0.12;
          } else if (bm >= 15 && bm <= 17) { // Zierbretter (Balkonbrüstung, Traufe): Durchbrüche dunkel gemalt, alle 45 cm wiederholt
            float w = bm == 17 ? 0.11 : 0.2, col = floor(wa / w), fx = fract(wa / w), fy = fract(uv.y / 0.45), px = bpa / w, py = bpu.y / 0.45, hole;
            if (bm == 15) { // Brettbaluster: gesägte Kontur, zwischen zwei Brettern bleiben Ovale offen
              float hb = 0.5 - 0.3 * pow(0.5 + 0.5 * cos(fy * 6.2832), 2.0); // halbe Brettbreite in dieser Höhe
              hole = mix(bSt(hb, hb + 0.07, abs(fx - 0.5), max(px, py)), 0.16, bFade(max(bpa, bpu.y), w));
            } else if (bm == 16) { // Bretter mit Rautenausschnitt und schmaler Fuge
              hole = mix(max(bSt(0.3, 0.24, abs(fx - 0.5) * 1.6 + abs(fy - 0.5), max(px * 1.6, py)), bSt(0.44, 0.5, abs(fx - 0.5), px)), 0.15, bFade(max(bpa, bpu.y), w));
            } else hole = mix(bSt(0.26, 0.34, abs(fx - 0.5), px), 0.4, bFade(bpa, w)); // schmale Stäbe
            float grain = bNz(vec2(wa * 25.0, uv.y * 0.8 + col * 4.0), bpa * 25.0);
            k = mix((0.84 + 0.2 * bHz(vec2(col, 1.0), bpa, w)) * (0.9 + 0.18 * grain), 0.2, hole); bH = (1.0 - hole) * 0.8; bA = max(bpa, bpu.y) / w;
          } else if (bm == 18) { // Fachwerk: Putzfelder zwischen dunklen Balken (Riegel, Pfosten, in manchen Feldern Streben)
            vec2 q = vec2(wa / 1.25, uv.y / 1.45), c = floor(q), f = fract(q);
            float pf = max(bpa, bpu.y), pn = bNz(vec2(wa, uv.y) * 2.5, pf * 2.5) * 0.5 + bNz(vec2(wa, uv.y) * 13.0, pf * 13.0) * 0.5;
            float e = min(min(f.x, 1.0 - f.x) * 1.25, min(f.y, 1.0 - f.y) * 1.45), h = bHash(c);
            if (h < 0.36) e = min(e, abs((h < 0.18 ? f.x : 1.0 - f.x) - f.y) * 0.93);
            float beam = mix(1.0 - bSt(0.075, 0.095, e, pf), 0.3, bFade(pf, 0.35));
            k = mix(0.95 + 0.08 * pn, 0.3 + 0.1 * bNz(vec2(wa * 3.0, uv.y * 20.0), pf * 20.0), beam);
            bH = beam * 0.5 + pn * 0.04 * (1.0 - beam); bA = pf / 0.35;
            bT = mix(vec3(1.0), vec3(0.66, 0.44, 0.34), beam);
          } else if (bm == 19) { // Schindelfassade: kleine Holzschuppen, reihenweise versetzt
            vec2 q = vec2(wa / 0.14, uv.y / 0.18); float r = floor(q.y); q.x += mod(r, 2.0) * 0.5;
            vec2 f = fract(q);
            float edge = max(bLineP(min(f.x, 1.0 - f.x) * 0.14, 0.01, 0.02, bpa, 0.14), bLineP(min(f.y, 1.0 - f.y) * 0.18, 0.005, 0.01, bpu.y, 0.18));
            k = (0.74 + 0.3 * bHz(floor(q), max(bpa, bpu.y), 0.14)) * (1.0 - 0.45 * edge); bH = bSaw(f.y, bpu.y / 0.18) * 0.5; bA = max(bpa, bpu.y) / 0.14;
          } else if (bm == 22) { // Blumenkasten: Blüten in der Eckpunktfarbe zwischen grünem Laub
            vec2 q = (top ? vLp.xz : vec2(wa, uv.y)) / 0.15; float pf = top ? bp : max(bpa, bpu.y), h = bHz(floor(q), pf, 0.15);
            float bl = mix(step(0.42, h) * (1.0 - bSt(0.3, 0.5, length(fract(q) - 0.5), pf / 0.15)), 0.29, bFade(pf, 0.15));
            bT = mix(vec3(0.16, 0.42, 0.14) / max(diffuseColor.rgb, vec3(0.02)), vec3(1.0 + 0.3 * (h - 0.7)), bl);
            bH = bl * 0.6; bA = pf / 0.15;
          } else if (bm == 26) { // Kletterpflanzen: Blattbüschel in der Eckpunktfarbe, dazwischen dunkel
            vec2 q = uv; float pf = bp; // nicht wa: bei runden Büschen dreht sich die Normale, wa springt dann um Meter
            float a = bNz(q * 9.0, pf * 9.0) * 0.4 + bNz(q * 21.0 + 3.1, pf * 21.0) * 0.33 + bNz(q * 46.0 + 1.7, pf * 46.0) * 0.27, g = bNz(q * 2.1, pf * 2.1);
            k = 0.58 + 0.8 * smoothstep(0.28, 0.72, a); bT = mix(vec3(0.86, 0.95, 0.84), vec3(1.1, 1.06, 0.84), g); bH = a * 0.12; bA = pf / 0.2;
            float sn = uWinter * smoothstep(5.0, 25.0, bSnowAt(vWy)) * smoothstep(0.3, 0.62, vLn.y + (a - 0.5) * 0.5); if (sn > 0.0) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.896, 0.922, 0.965), sn); k = mix(k, 1.0, sn); bT = mix(bT, vec3(1.0), sn); } // Schnee liegt oben auf Hecken und Büschen
          } else if (bm == 28) { // Fensterladen mit waagrechten Lamellen: oben hell, unten im Schatten der nächsten
            float f = fract(uv.y / 0.07); k = mix(0.62 + 0.5 * smoothstep(0.05, 0.45, f) * smoothstep(1.02, 0.9, f), 0.95, bFade(bpu.y, 0.07)); k *= 1.0 - 0.3 * bLineP(min(fract(uv.y / 0.28), 1.0 - fract(uv.y / 0.28)) * 0.28, 0.008, 0.016, bpu.y, 0.28); bH = f * 0.02; bA = bpu.y / 0.07;
          } else if (bm == 23) { // Markise: Streifen in der Eckpunktfarbe und Weiß (Kante je Bildpunkt geglättet)
            float d = abs(fract(wa / 0.5 - 0.25) - 0.5) * 0.5;
            float st = mix(1.0 - bSt(0.125, 0.125, d, bpa), 0.5, bFade(bpa, 0.5));
            bT = mix(vec3(1.0), vec3(0.93) / max(diffuseColor.rgb, vec3(0.02)), st);
          }
          // Relief nur, solange seine Periode viele Bildpunkte groß ist (voll ab 16, weg bei 5): Das Licht hängt an der
          // Ableitung (dFdx) – Kanten von ein, zwei Bildpunkten treffen die Bildpunkte je nach Lage anders, das gibt Moiré
          bH *= 1.0 - smoothstep(0.06, 0.2, bA);
          // Umgebungsverdeckung am Fuß der Wände: dicht über dem Boden kommt weniger Himmelslicht an (und Spritzwasser macht dunkel)
          if ((bm <= 4 || bm == 8 || bm == 18 || bm == 19) && an.y < 0.4) k *= 0.76 + 0.24 * smoothstep(-0.2, 1.5, vLp.y);
          diffuseColor.rgb *= k * bT;
          if (bm == 12) bGl = k;
        }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uXGlow;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (bm > 0) {
          vec3 bsx = dFdx(-vViewPosition), bsy = dFdy(-vViewPosition);
          vec3 br1 = cross(bsy, normal), br2 = cross(normal, bsx);
          float bdet = dot(bsx, br1);
          vec2 bdh = vec2(dFdx(bH), dFdy(bH)) * 0.6;
          vec3 bgrad = sign(bdet) * (bdh.x * br1 + bdh.y * br2);
          normal = normalize(abs(bdet) * normal - bgrad);
        }
        if (bm == 12) { // Glas (deckend): Tönung aus der Eckpunktfarbe, je flacher der Blick, desto mehr Himmel
          float bFr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.64, 0.84) * bGl, 0.25 + 0.6 * bFr);
        }`)
        // Lack (13: Klarlack über der Farbe), Glas (12) und Blech (6): scharfes Glanzlicht der Sonne (GGX, im Verhältnis zum schon
        // gedämpften direkten Licht – Berg- und Wolkenschatten aus patchSun, Schattenkarte –, sonst bliebe es im Schatten hell)
        // und der Himmel als Spiegelbild, stärker bei flachem Blick (Fresnel). Lambert kennt kein directSpecular.
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Streulicht: Wände sehen außer dem blauen Himmel auch die besonnte Straße und die Häuser gegenüber (im Sommer grauer Asphalt, nicht gelbliche Wiese)
        reflectedLight.indirectDiffuse += uBounce * mix(vec3(2.7, 3.0, 4.7), vec3(1.5), uWinter) * BRDF_Lambert(diffuseColor.rgb) * (1.0 - abs(vLn.y) + 0.6 * max(-vLn.y, 0.0));`) // Untersichten (Vordach, Balkon) sehen den besonnten Boden
        .replace('#include <opaque_fragment>', `float bGlint = 0.0;
        if (bm == 6 || bm == 12 || bm == 13 || bm == 35 || bm == 36) {
          vec3 bV = normalize(vViewPosition); float nv = max(dot(normal, bV), 0.0), fr = pow(1.0 - nv, 5.0);
          float cF = bm == 6 ? 0.1 + 0.4 * fr : (bm == 35 ? 0.09 : 0.045) + 0.85 * fr; // Blech ist rau: schwächer
          vec3 bEnv = envSky(transpose(mat3(viewMatrix)) * reflect(-bV, normal), uSkyTop, uSkyHor);
          if (bm == 12) cF *= bGl;
          if (bm >= 35) { float ry = (transpose(mat3(viewMatrix)) * reflect(-bV, normal)).y, gr = dot(bEnv, vec3(0.3, 0.59, 0.11)); bEnv = mix(vec3(gr * 0.3) * vec3(0.95, 1.0, 0.92), mix(vec3(gr), bEnv, 0.3), smoothstep(0.02, 0.22, ry)); } // in Autoscheiben spiegeln sich unten Häuser und Bäume, darüber blasser Himmel
          outgoingLight = outgoingLight * (1.0 - cF) + bEnv * cF;
          #if NUM_DIR_LIGHTS > 0
            float a2 = bm == 6 ? 0.05 : bm == 12 ? 0.0004 : 0.002, nh = max(dot(normal, normalize(directionalLights[0].direction + bV)), 0.0), dd = nh * nh * (a2 - 1.0) + 1.0;
            float bS = min(a2 / (3.1416 * dd * dd), 60.0) * cF * 0.6;
            vec3 bD = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.002));
            outgoingLight += bD * bS; bGlint = min(bS * dot(bD, vec3(0.05)), 0.8);
          #endif
        }
        #include <opaque_fragment>
        gl_FragColor.a = min(gl_FragColor.a, 1.0 - bGlint);`);
    };
    mat.customProgramCacheKey = () => (merged ? 'bldM21' : 'bld21');
    mat.needsUpdate = true;
  },
  // Fenster-Shader: Aus einer einzigen Fläche (GB.win: Lage in Metern, Größe, Art) werden Laibung, Rahmen, Flügel, Sprossen, Rollladen,
  // Vorhänge und ein dunkles Zimmer dahinter. Die Tiefe entsteht je Bildpunkt aus dem Blickwinkel (Parallaxe), der Schatten des Sturzes
  // aus dem Sonnenstand, das Glas spiegelt Himmel und Umgebung. In der Fernstufe stehen mehrere Fenster in einer Fläche (Art ab 512),
  // dazwischen bleibt sie offen. Flächen ohne aWin (Hütten, Bahnhöfe, Bogenfenster) sind einfaches Glas in ihrer Eckpunktfarbe.
  patchWindows(mat) {
    const U = { uWinter: this.terrU.uWinter, uBounce: this.terrU.uBounce, uSkyTop: this.waterU.uSkyTop, uSkyHor: this.waterU.uSkyHor };
    const lad = LADEN.map((c, i) => { const q = new THREE.Color(c); return `i < ${i + 1.5} ? vec3(${[q.r, q.g, q.b].map((v) => v.toFixed(4)).join(',')}) : `; }).join('') + 'vec3(0.1)';
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat; attribute vec4 aWin; varying float vWm; varying vec4 vWin; varying vec3 vWp; varying vec3 vWn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWm = aMat; vWin = aWin; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = mat3(modelMatrix) * objectNormal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vWm; varying vec4 vWin; varying vec3 vWp; varying vec3 vWn; uniform float uWinter; uniform vec3 uBounce; uniform vec3 uSkyTop; uniform vec3 uSkyHor;
        ${SKY_ENV_GLSL}
        float wH(float a, float b) { vec2 p = fract(vec2(a, b) * vec2(0.7341, 0.6173) + vec2(0.13, 0.37)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 7.31); }
        // Leiste im Abstand d mit halber Breite hw, mindestens 1,5 Bildpunkte breit und dafür schwächer (Pixelgröße p in m)
        float wL(float d, float hw, float p) { float w = max(hw, 0.75 * p); return (1.0 - smoothstep(w - 0.5 * p - 0.003, w + 0.5 * p + 0.003, d)) * hw / w; }
        // Rahmen, Flügel und Sprossen an der Stelle q eines Fensters der Größe s (n Flügel, r Reihen, 7 = Kämpfer)
        float wFrame(vec2 q, vec2 s, float n, float r, float p) {
          float cw = s.x / n, m = max(wL(min(q.x, s.x - q.x), 0.075, p), wL(min(q.y, s.y - q.y), 0.075, p));
          if (n > 1.5) m = max(m, wL(abs(fract(q.x / cw + 0.5) - 0.5) * cw, 0.045, p));
          if (r > 6.5) m = max(m, wL(abs(q.y - 0.66 * s.y), 0.035, p));
          else if (r > 1.5) { float ch = s.y / r; m = max(m, wL(abs(fract(q.y / ch + 0.5) - 0.5) * ch, 0.018, p)); }
          return m; }
        vec3 lad(float i) { return ${lad}; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float wGl = 1.0, wSun = 1.0, wAo = 1.0; vec3 wEm = vec3(1.0), wN = normalize(vWn), wNn = wN; float wSd = fract(vWm);
        vec3 wV = normalize(cameraPosition - vWp);
        vec2 wDu = fwidth(vWin.xy);
        if (vWin.z > 0.01) {
          vec2 s = vWin.zw, q0 = vWin.xy; float art = floor(vWm), px = max(max(wDu.x, wDu.y), 1e-4), n = mod(art, 8.0), r = mod(floor(art / 8.0), 8.0), rol = floor(art / 64.0) * 0.25;
          float weit = 0.0, ant = 1.0; vec3 wand = diffuseColor.rgb; bool zu = false;
          if (art > 511.5) { // Fensterreihe der Fernstufe
            float li = mod(art, 512.0), m = floor(art / 512.0), per = s.x / m, id = clamp(floor(q0.x / per), 0.0, m - 1.0), b = min(1.0, per - 0.4), x = q0.x - (id + 0.5) * per;
            weit = smoothstep(0.2, 0.45, px); ant = b / per; wSd = wH(id + 1.0, wSd * 91.0); n = 2.0; r = 1.0; rol = 0.0;
            bool la = li > 0.5 && abs(abs(x) - b * 0.5 - 0.25) < 0.21 && abs(x) < per * 0.5 - 0.02;
            if (abs(x) > b * 0.5) { if (la) { zu = true; diffuseColor.rgb = lad(li); wGl = 0.0; wEm = vec3(0.0); } else if (weit < 0.999) discard; }
            else diffuseColor.rgb = vec3(0.82, 0.8, 0.76);
            q0.x = clamp(x + b * 0.5, 0.0, b); s.x = b;
          }
          if (!zu) {
            vec3 tR = normalize(cross(vec3(0.0, 1.0, 0.0), wN) + vec3(1e-5, 0.0, 0.0)), tU = cross(wN, tR), vL = vec3(dot(wV, tR), dot(wV, tU), max(dot(wV, wN), 0.12));
            float nah = 1.0 - smoothstep(0.04, 0.12, px), tief = min(0.15, 0.16 * min(s.x, s.y)) * nah; // aus der Ferne ohne Tiefe, das flimmerte nur
            vec2 dv = vL.xy / vL.z, q = q0 - dv * tief;
            vec3 frm = diffuseColor.rgb;
            // Laibung: Der Blick trifft vor dem Rahmen auf eine Seite der Maueröffnung
            vec2 a = max(-q, q - s); float raus = max(a.x, a.y);
            if (raus > 0.0) {
              if (a.x * abs(dv.y) > a.y * abs(dv.x) || a.y <= 0.0) wNn = tR * (q.x < 0.0 ? 1.0 : -1.0); else wNn = tU * (q.y < 0.0 ? 1.0 : -1.0);
              vec2 t = abs(raus == a.x ? vec2(q0.x - (q.x < 0.0 ? 0.0 : s.x), dv.x) : vec2(q0.y - (q.y < 0.0 ? 0.0 : s.y), dv.y));
              float tt = clamp(t.x / max(t.y * tief, 1e-4), 0.0, 1.0);
              diffuseColor.rgb = s.y > 2.2 ? frm : vec3(0.8, 0.77, 0.7); wGl = 0.0; wEm = vec3(0.0); wAo = 1.0 - 0.4 * tt;
            } else {
              #if NUM_DIR_LIGHTS > 0
                // Schatten von Sturz und Laibung auf Rahmen und Glas
                vec3 sW = transpose(mat3(viewMatrix)) * directionalLights[0].direction; vec3 sL = vec3(dot(sW, tR), dot(sW, tU), max(dot(sW, wN), 0.05));
                vec2 sq = q + sL.xy / sL.z * tief, sa = min(sq, s - sq); wSun = mix(1.0, smoothstep(-0.012 - px, 0.012 + px, min(sa.x, sa.y)), nah);
              #endif
              float f1 = wFrame(q, s, n, r, px);
              vec2 g = q - dv * 0.05 * nah; float f2 = nah > 0.0 ? wFrame(clamp(g, 0.0, 9.0), s, n, r, px) : f1;
              // Zimmer hinter der Scheibe
              vec2 c = clamp((g - dv * 0.22 * nah) / s, -0.3, 1.3); float h1 = wH(wSd * 53.0, 1.0), h2 = wH(wSd * 71.0, 2.0), h3 = wH(wSd * 37.0, 5.0), h4 = wH(wSd * 89.0, 7.0);
              vec3 zim = mix(vec3(0.035, 0.034, 0.032), vec3(0.085, 0.07, 0.052), h1) * (1.35 - 0.8 * c.y), stoff = mix(vec3(0.74, 0.72, 0.67), h1 < 0.3 ? vec3(0.6, 0.42, 0.26) : vec3(0.62, 0.62, 0.6), step(0.6, h3));
              zim *= 0.8;
              float vh = 0.0, falte = mix(0.82 + 0.18 * sin(c.x * s.x * 70.0 + h3 * 9.0), 0.9, smoothstep(0.015, 0.04, px));
              if (h2 < 0.34) vh = smoothstep(0.0, 0.03, abs(c.x - 0.5) - (0.36 - 0.17 * h3)); // Vorhänge an beiden Seiten
              else if (h2 < 0.47) vh = 0.8 * smoothstep(0.02, 0.0, c.y - 0.42 - 0.12 * h3); // Scheibengardine
              else if (h2 < 0.58) vh = 0.5; // Store über das ganze Fenster
              vec3 col = mix(zim, stoff * falte * 0.27, vh) * vec3(0.8, 0.93, 0.98); // durch das Glas gesehen: dunkler, eine Spur kühler
              float leib = 1.0 - 0.35 * nah * smoothstep(0.12, 0.0, min(min(g.x, s.x - g.x), s.y - g.y)); // am Rand der Scheibe dunkler
              vec3 licht = h4 < 0.6 ? mix(vec3(1.0, 0.95, 0.85), vec3(0.85, 1.15, 1.7), step(0.5, h4)) * mix(0.75 + 0.35 * c.y, 0.95 * falte, vh) * 1.25 : vec3(0.006);
              // Rahmen vorn, dahinter seine Innenkante (dunkler), sonst Glas
              float glas = (1.0 - f1) * (1.0 - f2);
              col = mix(frm * 0.55, col * leib, 1.0 - f2); col = mix(col, frm, f1);
              if (rol > 0.0) { float ry = q.y - s.y * (1.0 - rol) - 0.03, an = rol > 0.9 ? 1.0 : smoothstep(-px, px, ry); // Rollladen mit Lamellen
                vec3 rc = h3 < 0.5 ? vec3(0.72, 0.7, 0.66) : vec3(0.52, 0.5, 0.46); col = mix(col, rc * mix(0.78 + 0.26 * smoothstep(0.0, 0.5, fract(q.y / 0.055)), 0.98, smoothstep(0.012, 0.03, px)), an); glas *= 1.0 - an; }
              // weit weg: Mittel aus Fenster, Rahmen und Wand über die ganze Reihe
              diffuseColor.rgb = mix(col, mix(wand, mix(zim, frm, 0.3), ant * 0.75), weit); wGl = glas * (1.0 - weit) + weit * ant * 0.5; wEm = mix(licht * glas, vec3(1.0, 0.95, 0.85) * ant * 0.45, weit);
            }
          }
        }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vWin.z > 0.01) normal = normalize((viewMatrix * vec4(wNn, 0.0)).xyz);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= wEm;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= wSun; reflectedLight.indirectDiffuse = (reflectedLight.indirectDiffuse + uBounce * mix(vec3(2.7, 3.0, 4.7), vec3(1.5), uWinter) * BRDF_Lambert(diffuseColor.rgb) * (1.0 - abs(wN.y))) * wAo;`)
        .replace('#include <opaque_fragment>', `float wGlint = 0.0;
        if (wGl > 0.01) { // Spiegelbild: Himmel, darunter Häuser und Boden; jede Scheibe steht eine Spur anders
          vec3 kN = normalize(wN + (vec3(wH(wSd * 31.0, 4.0), wH(wSd * 47.0, 6.0), wH(wSd * 59.0, 8.0)) - 0.5) * 0.05), rf = reflect(-wV, kN);
          vec3 env = envSky(vec3(rf.x, abs(rf.y), rf.z), uSkyTop, uSkyHor); float hl = dot(uSkyHor * uSkyHor, vec3(0.3, 0.59, 0.11)), wP = max(wDu.x, wDu.y), fein = 1.0 - smoothstep(0.15, 0.5, wP);
          env = mix(env, vec3(dot(env, vec3(0.3, 0.59, 0.11))), 0.25);
          // Gegenüber eine gedachte Häuserzeile in 14 m Abstand: Das Spiegelbild wandert mit dem Blick und läuft über die Scheiben weiter
          vec3 kT = normalize(cross(vec3(0.0, 1.0, 0.0), wN) + vec3(1e-5, 0.0, 0.0)), zP = vWp + rf * (14.0 / max(dot(rf, wN), 0.12)); float zu = dot(zP, kT) / 11.0, zi = floor(zu), zf = zu - zi, zy = zP.y - vWp.y;
          float zh = wH(zi, 3.0), first = 0.8 + 3.0 * zh + 2.4 * (1.0 - abs(zf * 2.0 - 1.0)) * step(0.3, zh), weich = 0.25 + 14.0 * wP;
          vec3 haus = mix(vec3(0.3, 0.29, 0.27), vec3(0.16, 0.13, 0.11), wH(zi, 9.0)) * (zy > first - 2.2 ? 0.6 : 1.0) * hl;
          // darunter der Boden, nach vorn dunkler, mit weichen Flecken (Beete, Schatten, Spuren)
          vec2 bp = (vWp + rf * (3.0 / max(-rf.y, 0.08))).xz; float fl = 0.5 + 0.25 * sin(bp.x * 1.3 + 2.0 * sin(bp.y * 0.7)) + 0.25 * sin(bp.y * 1.7 + 1.5 * sin(bp.x * 0.9));
          vec3 bod = mix(vec3(0.17, 0.18, 0.13), vec3(0.4, 0.46, 0.56), uWinter * 0.9) * hl * mix(1.0, 0.55 + 0.75 * fl, fein) * (0.5 + 0.5 * smoothstep(-0.95, -0.1, rf.y));
          env = mix(env, haus, (1.0 - smoothstep(first - weich, first + weich, zy)) * (0.35 + 0.65 * fein)); env = mix(env, bod, 1.0 - smoothstep(-3.0 - weich, -3.0 + weich, zy));
          // schräger Lichtstreif: heller Himmel in der leicht gewölbten Scheibe
          float sb = fract((vWin.x + vWin.y * 0.55) / 2.6 + dot(wV, kT) * 1.4 + wV.y * 0.8 + wSd * 0.35), streif = smoothstep(0.0, 0.1, sb) * smoothstep(0.46, 0.34, sb) * (0.55 + 0.45 * step(0.12, abs(sb - 0.3))) * step(0.01, vWin.z) * fein;
          env += (uSkyTop * uSkyTop * 0.2 + uSkyHor * uSkyHor * vec3(0.4, 0.46, 0.46)) * streif;
          float F = (0.24 + 0.72 * pow(1.0 - clamp(dot(wV, kN), 0.0, 1.0), 4.0)) * wGl;
          outgoingLight = outgoingLight * (1.0 - F) + env * F;
          #if NUM_DIR_LIGHTS > 0
            vec3 hv = normalize(directionalLights[0].direction + (viewMatrix * vec4(wV, 0.0)).xyz); float nh = max(dot((viewMatrix * vec4(kN, 0.0)).xyz, hv), 0.0), dd = nh * nh * (0.0006 - 1.0) + 1.0;
            vec3 bD = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.01)); float gS = min(0.0006 / (3.1416 * dd * dd), 50.0) * F * 0.6; outgoingLight += bD * gS; wGlint = min(gS * dot(bD, vec3(0.05)), 0.8);
          #endif
        }
        #include <opaque_fragment>`)
        // Leuchtkraft in den Alpha-Kanal (1 − Leuchten): daraus macht FX den Lichtschein; ohne Nachbearbeitung wirkungslos
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 1.0 - max(min(emissive.r * 0.75 * min(wEm.r, 1.0), 0.95), wGlint);');
    };
    mat.customProgramCacheKey = () => 'win5';
    mat.needsUpdate = true;
  },
  // Rauschtextur für den Gelände-Shader: Das Grundrauschen (vier Oktaven) und die feine Helligkeitsstreuung hat der
  // Shader bisher für jeden Bildpunkt neu gerechnet. Die Grafikkarte rechnet beides einmal je Spiel mit denselben
  // Funktionen in eine Textur über das ganze Gelände (rund 5–6 m je Texel); im Bild ist es dann ein Texturzugriff.
  // In b und a liegt die Wassermaske echter Karten (b: Wasser, a: davon fließend) – ohne weiteren Texturzugriff.
  buildNoiseTex() {
    const size = CURMAP && !this.lowMem ? 2048 : 1024, R = this.renderer;
    if (!this.tnRT || this.tnRT.width !== size) {
      if (this.tnRT) this.tnRT.dispose();
      this.tnRT = new THREE.WebGLRenderTarget(size, size, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping }); // gespiegelt: Windgangeln lesen gedreht darüber hinaus
    }
    const P = this.noisePass(), wt = this.waterMaskTex(), rt = this.tnRT, world = WORLD;
    FX.spaeter('rauschen', () => {
      P.mat.uniforms.uWorld.value = world; P.mat.uniforms.uWater.value = wt;
      R.setRenderTarget(rt); R.render(P.scene, P.cam); P.mat.uniforms.uWater.value = null;
    }, () => { wt.dispose(); freeCanvas(wt.image); });
    this.terrU.uTnTex.value = this.tnRT.texture; this.tnLost = false;
  },
  noisePass() {
    if (!this.tnPass) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uWorld: { value: WORLD }, uWater: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'varying vec2 vUv; uniform float uWorld; uniform sampler2D uWater;' + TERR_NOISE + ' void main(){ vec2 tp = vUv * uWorld; vec2 q = mod(tp, 4096.0); gl_FragColor = vec4(tFbm(tp * 0.009), tNoise(mat2(0.8, -0.6, 0.6, 0.8) * q * 0.031 + 5.3) * 0.62 + tNoise(mat2(0.28, 0.96, -0.96, 0.28) * q * 0.083 + 1.7) * 0.38, texture2D(uWater, vUv).rg); }',
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
      const scene = new THREE.Scene(); scene.add(quad);
      this.tnPass = { scene, mat, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      // nach einem Verlust des WebGL-Kontexts ist der Inhalt weg: beim nächsten Bild neu füllen
      // (auch die 2D-Leinwände sind dann auf iOS mitunter leer: Geländetextur ebenfalls neu malen, siehe frame)
      this.canvas.addEventListener('webglcontextrestored', () => { this.tnLost = true; this._rest = undefined; this._restP = Thumbs.P = null; }); // auch die im Hintergrund übersetzten Shader sind weg
    }
    return this.tnPass;
  },
  // Flüsse einer echten Karte in Abschnitte im Tal und am Berg zerlegen (je Karte einmal, Regel wie mountainStream)
  riverParts() {
    const M = CURMAP;
    if (M._riverParts) return M._riverParts;
    const out = { valley: [], mountain: [] };
    for (const r of M.rivers) {
      let cur = null, kind = null;
      for (let k = 0; k < r.p.length; k++) {
        const q = r.p[k], nx = r.p[Math.min(k + 1, r.p.length - 1)];
        // breite Talflüsse ganz im Tal; Bäche (unter 6 m) abschnittsweise – vom Berg bis kurz vor den Ort zugeschneit
        const kk = (r.w < 6 || !r.valley) && Maps.streamUp(M, (q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2) ? 'mountain' : 'valley';
        if (kk !== kind) { if (cur && cur.length > 1) out[kind].push([cur, r.w]); cur = cur ? [cur[cur.length - 1]] : []; kind = kk; }
        cur.push(q);
      }
      if (cur && cur.length > 1) out[kind].push([cur, r.w]);
    }
    return (M._riverParts = out);
  },
  // Wassermaske einer echten Karte aus Seenmaske und Flüssen, so breit wie in der Geländetextur.
  // r: Wasser; g: Fluss im Tal 1 (bleibt im Winter offen), Bergbach 0,5 (im Winter zugeschneit), See 0 (friert zu)
  waterMaskTex() {
    const S = CURMAP ? 2048 : 1, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    if (CURMAP) {
      const M = CURMAP, N = M.mask.n, k = S / WORLD;
      const wm = document.createElement('canvas'); wm.width = wm.height = N;
      const wx = wm.getContext('2d'), img = wx.createImageData(N, N);
      const lakeMask = M.lakes || M.water;
      for (let i = 0; i < N * N; i++) { img.data[i * 4] = lakeMask[i] ? 255 : 0; img.data[i * 4 + 3] = 255; }
      wx.putImageData(img, 0, 0);
      x.imageSmoothingEnabled = true; x.drawImage(wm, 0, 0, S, S);
      x.lineCap = 'round'; x.lineJoin = 'round'; x.globalCompositeOperation = 'lighten';
      const parts = this.riverParts();
      for (const [kind, col] of [['mountain', '#f80'], ['valley', '#ff0']]) {
        x.strokeStyle = col;
        for (const [pts, w] of parts[kind]) { x.lineWidth = Math.max(1, w * k); x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0] * k, q[1] * k) : x.moveTo(q[0] * k, q[1] * k))); x.stroke(); }
      }
    }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  },
  // Gelände-Shader: Fels an steilen Hängen pixelgenau, Schichtung, Reliefnormalen, Schneeglitzern (Ultra)
  patchTerrain(mat, o = {}) {
    this.sparkleU = this.sparkleU || { uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uAmt: { value: 1 } };
    this.terrU = this.terrU || { uWinter: { value: 1 }, uRockOn: { value: 1 }, uRockTint: { value: 1 }, uForest: { value: this.forestTex || null }, uForestCol: { value: new THREE.Color(0.07, 0.13, 0.1) }, uWorld: { value: WORLD }, uTnTex: { value: null }, uFloor: { value: 0.45 }, uDicht: { value: 0 }, uConifer: { value: 1 }, uKalk: { value: 0 }, uBounce: { value: new THREE.Color(0, 0, 0) }, uErTex: { value: null }, uRockTex: { value: null }, uDetN: { value: null }, uHt: { value: null }, uHtUV: { value: new THREE.Vector3(1, 0, 0) } };
    const forest = !!o.forest;
    if (!this.contourU) {
      const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true;
      this.contourU = { uContour: { value: 0 }, uCMask: { value: t }, uCSet: { value: new THREE.Vector3(1, 0, 0) } };
    }
    const U = { ...this.sparkleU, ...this.terrU, ...this.contourU, ...(forest ? { ...this.sunU, ...this.waterU, ...this.snowU, ...this.ortUniforms(), ...this.strUniforms() } : o.snow ? { ...this.snowU } : {}), uRockLo: { value: o.rockLo ?? 0.34 }, uRelief: { value: o.relief ?? (o.fels ? 0.75 : 1) } };
    const contour = !!o.forest; // Höhenlinien nur auf dem Spielgelände, nicht im Panorama
    const sparkle = !!o.sparkle, snow = !!o.snow, drift = !!o.drift && !!o.forest, cliff = !!o.cliff, fels = !!o.fels, ero = forest && !cliff;
    const ort = forest && !cliff && !!o.ort; // Boden der Orte: nur auf Karten, die ihn haben (sonst die Hälfte des Shaders umsonst)
    mat.onBeforeCompile = (sh) => {
      const sunOn = forest && !this.legacy; // legacy: Shader wie vor den Bergschatten (nur für den A/B-Vergleich im Benchmark)
      const snowOn = (forest || snow) && !this.legacy; // Schneedecke nach der Simulation (Gelände und Panorama)
      Object.assign(sh.uniforms, U);
      this.hazeShader(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;' + (fels ? ' attribute float aIn; varying float vIn;' : ''))
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n' + (fels ? 'vIn = aIn; ' : '') + 'vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vWn;${fels ? ' varying float vIn;' : ''}
        ${sunOn ? SUN_FRAG : 'float gSunL = 1.0;'}
        uniform vec3 uCam; uniform vec3 uSun; uniform float uAmt; uniform float uWinter; uniform float uRockOn; uniform float uRockTint; uniform float uRockLo; uniform float uRelief; uniform sampler2D uForest; uniform vec3 uForestCol; uniform float uFloor; uniform float uDicht; uniform float uConifer; uniform float uKalk; uniform vec3 uBounce; uniform float uWorld; uniform float uContour; uniform sampler2D uCMask; uniform vec3 uCSet;
        ${TERR_NOISE}
        ${sunOn ? 'uniform sampler2D uTnTex;' : ''}${ero ? 'uniform sampler2D uErTex;' : ''}${snowOn ? SNOW_GLSL : ''}
        ${ort ? ORT_GLSL : forest ? 'const float gHart = 0.0, gWas = 0.0;' : ''}
        ${fels ? ROCK_HOCH : ROCK_GLSL}
        // Kalkfels (Donautal, Dolomiten; uKalk aus der Felsaufhellung der Karte): warmes Hellgrau, dunkle Regen- und
        // Algenstreifen in Falllinie, helle frische Abbrüche, feine waagrechte Bänke, Moos und Gras auf Absätzen. Die
        // Streifen sind Rauschen quer zur Wand eng (rund 3,5 m) und in der Höhe weit (rund 45 m), je Wandrichtung eins
        // (Wand nach x: längs z, Wand nach z: längs x). Aus der Ferne nur Farbe und grobes Rauschen (sonst flimmert es).
        vec3 kalkRock(vec3 p, vec3 n, float lit, float tn, float tn5, float dist, float slope, float winter) {
          vec2 a = abs(n.xz) + 1e-3; float wx = a.x * a.x / dot(a, a);
          float near = 1.0 - smoothstep(300.0, 1500.0, dist), fine = 1.0 - smoothstep(120.0, 500.0, dist), st = 0.5;
          if (near > 0.0) {
            float sx = tNoise(vec2(p.z * 0.28, p.y * 0.022)) * 0.65 + (tNoise(vec2(p.z * 0.9, p.y * 0.05 + 7.0)) - 0.5) * 0.35 * fine;
            float sz = tNoise(vec2(p.x * 0.28 + 31.0, p.y * 0.022 + 3.0)) * 0.65 + (tNoise(vec2(p.x * 0.9 + 31.0, p.y * 0.05 + 7.0)) - 0.5) * 0.35 * fine;
            st = mix(0.5, (wx > 0.03 ? sx * wx : 0.0) + (wx < 0.97 ? sz * (1.0 - wx) : 0.0) + 0.175, near);
          }
          vec3 c = ${fels ? 'mix(vec3(0.34, 0.342, 0.335), vec3(0.69, 0.695, 0.68), lit)' : 'mix(vec3(0.31, 0.295, 0.26), vec3(0.62, 0.595, 0.53), lit)'};
          float wall = smoothstep(${fels ? '0.4, 0.6' : '0.72, 0.9'}, slope); // Streifen nur an echten Wänden (auf Schutthängen wirkten sie wie Schlieren)
          c = mix(c, vec3(0.12, 0.118, 0.11), smoothstep(0.55, 0.75, st) * 0.7 * wall);   // Regen- und Algenstreifen
          c = mix(c, vec3(0.68, 0.655, 0.58), smoothstep(0.62, 0.8, 1.0 - st) * 0.55 * wall); // frische helle Abbrüche
          c *= mix(vec3(1.0), vec3(1.1, 0.98, 0.82), smoothstep(0.55, 0.8, tn5) * ${fels ? '0.35' : '0.5'});      // gelbliche Flecken (Eisen)
          c *= 1.0 - smoothstep(0.85, 0.98, sin(p.y * 0.7 + tn * 9.0 + st * 3.0)) * smoothstep(0.45, 0.7, tn5) * 0.14 * near * wall; // Bänke, nur stellenweise
          // Bewuchs: wo die Wand absetzt (weniger steil) Moos, Gras und Gestrüpp in Flecken, im Winter braun
          float veg = (1.0 - smoothstep(${fels ? '0.38, 0.56' : '0.7, 0.88'}, slope)) * smoothstep(0.45, 0.65, tn5 * 0.6 + tn * 0.4 + (st - 0.5) * 0.6);
          return mix(c, mix(vec3(0.085, 0.11, 0.045), vec3(0.11, 0.1, 0.08), winter), veg * 0.75);
        }`)
        .replace('#include <bumpmap_pars_fragment>', TERR_BUMP_PARS)
        .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + (sunOn ? WATER_GLSL('map', FX.post ? 11 : 7) : '')) // nach der Bodentextur: das Wasser spiegelt sie
        .replace('#include <map_fragment>', `${forest ? `#ifdef USE_MAP
          diffuseColor *= sRGBTransferEOTF(texture2D(map, vMapUv)); // Geländetextur liegt ohne Farbraum vor (buildTerrain)
        #endif` : '#include <map_fragment>'}
        vec2 tp = vWp.xz;
        ${ero ? `// Erosionsrelief (FX.bakeErosion): Rinnen und Grate als zusätzliche Steigung. Fels, Schnee und Licht richten sich nach
        // dem Hang samt Rinnen; auf ebenen und eingeebneten Flächen (Täler, Bauplätze) wirkt es nicht
        vec4 er = texture2D(uErTex, tp / uWorld);
        float eW = smoothstep(0.01, 0.06, 1.0 - vWn.y)${fels ? ' * (1.0 - 0.85 * max(vIn, 0.0))' : ''}, // im Fels sind die Rinnen echt
           eR = (er.b - 0.5) * eW; vec2 eS = (er.rg * 2.0 - 1.0) * eW * (1.0 - 0.35 * uWinter); // Schnee füllt die Rinnen teilweise
        vec3 eN = normalize(vWn - vWn.y * vec3(eS.x, 0.0, eS.y));` : 'float eR = 0.0; vec3 eN = vWn;'}
        float tSlope = 1.0 - clamp(eN.y, 0.0, 1.0);
        ${sunOn ? `// Rauschen des Spielgeländes aus der vorberechneten Textur (buildNoiseTex): r = tFbm(tp * 0.009), g = zwei gedrehte Oktaven (32 und 12 m)
        vec4 tnv = texture2D(uTnTex, tp / uWorld);
        float tn = tnv.r, tn5 = tnv.g, wat = ${cliff ? '0.0' : 'tnv.b'}, riv = ${cliff ? '0.0' : 'tnv.a'}; // Felswände nie Wasser` : `float tn = tFbm(tp * 0.009), tn5 = tNoise(tp * 0.05), wat = 0.0, riv = 0.0;`}
        float tDist = length(uCam - vWp);
        float tFar = smoothstep(500.0, 2200.0, tDist);
        float tNearR = 1.0 - smoothstep(250.0, 750.0, tDist); // feine Felslage (Kachel 26 m) nur aus der Nähe, die grobe (130 m) immer
        float tLo = uRockLo - (1.0 - uWinter) * 0.1 - smoothstep(2400.0, 3200.0, vWp.y) * 0.05;
        // Früh aussteigen: die Rauschanteile heben die Steilheit um höchstens 0,16 (tFbm ≤ 0,9375) – liegt
        // tSlope + 0,16 unter tLo (oder ist Fels abgeschaltet), ist rockAmt exakt 0. Dann entfallen Felstextur,
        // Schneeabsätze und Felsfarbe; das Ergebnis bleibt pixelgleich.
        ${forest ? `
        // Bodendetail aus der Nähe (detailTex): zwei Maßstäbe (9 m und rund 40 m) gegen sichtbares Raster, Blumen im Sommer
        vec4 gd = vec4(0.5, 0.5, 0.0, 0.0); float gNear = 1.0 - smoothstep(60.0, 320.0, tDist);
        #ifdef USE_BUMPMAP
        if (gNear > 0.0) {
          gd = texture2D(bumpMap, vBumpMapUv);
          float gB = mix(texture2D(bumpMap, vBumpMapUv * 0.22 + 0.31).g, gd.g, 0.55) - 0.5;
          diffuseColor.rgb *= 1.0 + gB * (0.14 + 0.14 * (1.0 - uWinter)) * gNear;
          if (uWinter < 0.5 && gd.b > 0.02) {
            float meadow = smoothstep(0.02, 0.08, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * (1.0 - smoothstep(2300.0, 2500.0, vWp.y)) * (1.0 - smoothstep(0.2, 0.45, tSlope));
            float hue = fract(gd.r * 7.0 + gd.g * 3.0);
            vec3 flc = hue < 0.45 ? vec3(0.85, 0.7, 0.08) : hue < 0.8 ? vec3(0.85, 0.85, 0.8) : vec3(0.45, 0.25, 0.65);
            diffuseColor.rgb = mix(diffuseColor.rgb, flc, gd.b * meadow * (1.0 - smoothstep(110.0, 240.0, tDist)) * 0.8);
          }
        }
        #endif` : 'vec4 gd = vec4(0.5, 0.5, 0.0, 0.0); float gNear = 0.0;'}
        vec3 rG = vec3(0.0); float tn2 = 0.0, rockAmt = 0.0, ledge = 0.0, tWall = ${cliff ? '1.0' : fels ? 'smoothstep(0.34, 0.44, tSlope) * step(-0.5, vIn)' : '0.0'}; // tWall: Felswand (cliffMat)
        if (uRockOn > 0.5 && (tWall > 0.5 || tSlope + 0.16 >= tLo)) {
          vec3 pdx = dFdx(vWp), pdy = dFdy(vWp);
          // drei Größen, je Bildpunkt höchstens zwei: 26 m aus der Nähe, 130 m, ab 750 m zunehmend 610 m (sonst sähe man die Kachel)
          float tFarR = smoothstep(750.0, 2600.0, tDist), lb = 1.0 + 0.8 * smoothstep(250.0, 900.0, tDist); // lb: feine Risse der mittleren Lage verlieren sich mit der Entfernung
          vec2 r1 = rockTex(vWp + tn * 14.0, eN, 1.0 / 130.0, pdx * lb, pdy * lb, rG, (0.8 - 0.55 * tFarR) * mix(0.55, 1.25, smoothstep(0.35, 0.65, tn * 0.55 + tn5 * 0.45))), r2 = r1;
          if (tNearR > 0.0) {
            // glatte Platten und raue Zonen wechseln mit den großen Formen (überall gleich stark sähe es aus wie zerknittertes Leder)
            float rgh = tNearR * mix(0.18, 1.0, smoothstep(0.42, 0.62, r1.y * 0.45 + tn5 * 0.35 + tn * 0.2));
            rG *= 1.0 + 0.35 * tNearR; r2 = rockTex(vWp + 9.0, eN, 1.0 / 26.0, pdx, pdy, rG, rgh); r2 = mix(r1, r2, rgh);
          }
          else if (tFarR > 0.0) { r2 = rockTex(vWp + tn * 25.0, eN, 1.0 / 610.0, pdx, pdy, rG, 0.9 * tFarR); r1 = mix(r1, r2, tFarR * 0.8); r2 = mix(r1, r2, tFarR); }
          tn2 = mix(r1.x * 0.5 + r2.x * 0.5, 0.52, tFarR * 0.45);
          rockAmt = max(tWall, smoothstep(tLo, tLo + 0.045, tSlope + (tn - 0.5) * 0.18 + (r1.x - 0.5) * 0.09 + (r2.y - 0.5) * 0.06)) * uRockOn${fels ? ' * step(-0.5, vIn)' : ''};
          vec3 rockCol = mix(vec3(0.05, 0.053, 0.06), vec3(0.27, 0.268, 0.27), clamp(tn2 * 1.3 - 0.12, 0.0, 1.0)); // Risse dunkel, Flächen hell
          rockCol *= mix(vec3(0.9, 0.97, 1.08), vec3(1.12, 1.0, 0.84), smoothstep(0.35, 0.65, r1.y * 0.6 + tn5 * 0.4)); // kühl- bis warmgraue Zonen
          rockCol = mix(rockCol, rockCol * vec3(0.8, 0.92, 0.55), smoothstep(0.52, 0.68, r2.y) * 0.4 * (1.0 - uWinter)) * uRockTint; // Flechten; uRockTint: heller Kalk (Karte)
          if (uKalk > 0.0 && rockAmt > 0.0) rockCol = mix(rockCol, kalkRock(vWp, vWn, clamp(tn2 * 1.2 - 0.12, 0.0, 1.0), tn, tn5, tDist, tSlope, uWinter), uKalk);
          // Schnee in Rinnen und auf Absätzen: wo der Fels samt Relief flacher liegt
          if (uWinter > 0.0) {
            float lf = tn * 0.35 + tn5 * 0.25 + r1.y * 0.4 - eR * 0.35 - clamp(rG.y, -0.8, 0.8) * 0.28;
            ledge = uWinter * smoothstep(0.5, 0.6 + tFar * 0.1, lf + (1.0 - tSlope) * 0.3 - 0.12); // im Sommer 0
          }
          rockCol = mix(rockCol, vec3(0.88, 0.91, 0.97), ledge * 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rockAmt);
        }
        // Geröllband am Fuß des Felses: aufgerissen vom Rauschen, im Winter unter Schnee
        if (uRockOn > 0.5 && uWinter < 0.5 && tSlope + 0.16 >= tLo) {
          float scr = smoothstep(tLo - 0.07, tLo - 0.015, tSlope + (tn5 - 0.5) * 0.12 + (tn - 0.5) * 0.08) * (1.0 - rockAmt) * smoothstep(0.45, 0.65, tn5 + (tn - 0.5) * 0.3);
          vec3 scc = mix(vec3(0.16, 0.15, 0.13), vec3(0.32, 0.31, 0.28), tn5) * uRockTint * (0.85 + 0.4 * gd.a * gNear); // aus der Nähe einzelne Steine
          diffuseColor.rgb = mix(diffuseColor.rgb, scc, scr * 0.6);
        }
        diffuseColor.rgb *= 1.0 + (tn5 - 0.5) * 0.06 * (1.0 - rockAmt);
        ${ero ? `// Rinnen: weniger Himmelslicht, im Sommer feuchter und grüner; Grate trockener und heller
        diffuseColor.rgb *= mix(mix(vec3(0.95, 1.0, 1.0), vec3(1.07, 1.0, 0.98), 0.5 + eR) * (1.0 + eR * 0.4), vec3(1.0 + eR * 0.14), uWinter);` : ''}
        ${forest ? `
        vec2 fTex = texture2D(uForest, vWp.xz / uWorld).rg;
        float fDen = fTex.r;
        float fDi = uDicht * (1.0 - uWinter), fFar = smoothstep(mix(600.0, 60.0, fDi), mix(2000.0, 520.0, fDi), length(uCam - vWp)); // uDicht (Donautal): geschlossener Laubwald, das Kronengrün beginnt schon nah
        float crown = fDen > 0.1 ? 0.6 + 0.8 * tNoise(tp * 0.16) : 1.0; // außerhalb des Waldes ohne Gewicht
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(uForestCol, vec3(0.09, 0.14, 0.14), ${sunOn ? 'uWinter * smoothstep(4.0, 26.0, snowDepthAt(vWp.y))' : 'uWinter'}) * crown, smoothstep(0.1, 0.7, fDen) * 0.9 * fFar * uRockOn * (1.0 - smoothstep(0.75, 0.9, tSlope)) * (1.0 - tWall)); // senkrechte Felswände ohne Waldfarbe
        // aus der Nähe: Waldboden dunkel und fleckig (Schatten, Nadelstreu, Moos), im Winter beschatteter Schnee. Die Schwelle
        // passt zu den Füllbäumen (ab Dichte 0,24–0,43): Boden und Bäume enden an derselben Linie. uFloor: 0,85 mit
        // Füllbäumen, sonst 0,45 (zwischen einzelnen Bäumen wäre ganz dunkler Boden zu viel). Nicht an Felswänden.
        if (fDen > 0.12) {
          float fl = smoothstep(0.2, 0.42, fDen) * (1.0 - fFar) * uRockOn * (1.0 - smoothstep(0.75, 0.9, tSlope)) * (1.0 - tWall), fn = tNoise(tp * 0.45);
          vec3 flC = mix(mix(vec3(0.02, 0.038, 0.02), vec3(0.055, 0.056, 0.03), fn), diffuseColor.rgb * (0.5 + 0.25 * fn), uWinter);
          diffuseColor.rgb = mix(diffuseColor.rgb, flC, fl * uFloor);
        }` : ''}
        ${snowOn ? `${forest ? '' : 'float fDen = 0.0; vec2 fTex = vec2(0.0, 0.5);'}
        float sCatch = clamp(fTex.g - eR * 0.7, 0.0, 1.0); // Schneefang (reliefShade, Rinnen des Erosionsreliefs): Mulden und Lee mehr, Kuppen, Luv und Steilflanken weniger
        // Schneedecke: Winter – wo die Simulation wenig Schnee hat, schaut der Boden durch (Südhänge, Kuppen, tiefe Lagen
        // zuerst); Sommer – Restschnee oberhalb der Schneegrenze, an Nordhängen länger
        float sAsp = dot(normalize(eN.xz + vec2(1e-4)), uSunXZ) * clamp(tSlope * 3.5, 0.0, 1.0); // > 0: der Sonne zugewandt
        if (uWinter > 0.5) {
          float sDepth = snowDepthAt(vWp.y);
          // tief verschneit (sicher deckend, auch an Südhängen): nichts zu rechnen
          float sCov = 1.0;
          if (sDepth < 100.0) {
            // Schneehöhe am Bildpunkt: Sonnenseite, Schneefang, unter Nadelbäumen weniger (die Kronen fangen ihn ab)
            // (Rauschfaktoren im Mittel 1: die Schneegrenze liegt im Mittel da, wo sie ohne Schneefang lag)
            float sEff = sDepth * (1.0 - 0.5 * max(sAsp, 0.0) + 0.3 * max(-sAsp, 0.0)) * mix(0.65, 1.4, sCatch) * (1.0 - 0.2 * fDen * uConifer) * (0.7 + 0.6 * tn) * (0.85 + 0.3 * tn5);
            // nur an der Schneegrenze reißt die Decke fleckig auf (Flecken um 20 m, gehäuft über rund 100 m); wo sicher
            // Schnee liegt oder sicher keiner, bleibt es dabei. Aus der Rauschtextur (zwei gedrehte Oktaven): Werterauschen
            // je Bildpunkt kostet auf jeder Stufe und zeichnet Kanten nach seinem Raster
            float sR = sEff / 13.0;
            sR += (tn5 * 0.7 + tn * 0.3 - 0.5) * 0.7 * (1.0 - smoothstep(0.12, 0.4, abs(sR - 0.975)));
            sCov = smoothstep(0.8, 1.15, sR);
          }
          // nur echte Schneeflächen der Textur (hell, bläulich) – Straßen, Wasser, Fels und Wald bleiben
          vec3 sd = diffuseColor.rgb;
          float sIs = smoothstep(0.18, 0.36, dot(sd, vec3(0.3, 0.5, 0.2))) * smoothstep(-0.004, 0.012, sd.b - sd.r);
          if (sCov < 0.999 && sIs > 0.0) diffuseColor.rgb = mix(sd, snowGround(tp, tn, tn5, fDen, tSlope), (1.0 - sCov) * sIs);
          // tiefer Schnee: Triebschnee in Mulden und im Lee etwas heller; auf „Hoch“/„Ultra“ Windgangeln längs zum Wind
          // (300 m bis 2,5 km, ±4 %: Rauschtextur gestreckt und gedreht, gespiegelt wiederholt)
          ${drift ? `if (sIs > 0.0) {
            float sDist = length(uCam - vWp), sWd = smoothstep(300.0, 600.0, sDist) * (1.0 - smoothstep(1800.0, 2500.0, sDist));
            float drift = sWd > 0.0 ? texture2D(uTnTex, vec2(dot(tp, vec2(${SNOW_WIND[0]}, ${SNOW_WIND[1]})) * 0.12, dot(tp, vec2(${-SNOW_WIND[1]}, ${SNOW_WIND[0]})) * 0.5) / uWorld).g - 0.5 : 0.0;
            diffuseColor.rgb *= 1.0 + ((sCatch - 0.5) * 0.06 + drift * 0.08 * sWd) * sIs * sCov;
          }` : 'diffuseColor.rgb *= 1.0 + (sCatch - 0.5) * 0.06 * sIs * sCov;'}
          // Alt- und Nassschnee: grauer, nass mit leichtem Schmutz
          float sDirt = smoothstep(0.62, 0.8, tn5) * uSnowWet;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.89, 0.86) - sDirt * vec3(0.06, 0.07, 0.09), sIs * sCov * clamp(uSnowAge * 0.5 + uSnowWet * 0.7, 0.0, 1.0));
        } else {
          float sH = vWp.y - uSnowLine - sAsp * 260.0 + (sCatch - 0.5) * 250.0 + (tn - 0.5) * 300.0 + (tn5 - 0.5) * 90.0 - tSlope * 140.0;
          float sCov = smoothstep(0.0, 110.0, sH) * (1.0 - rockAmt * 0.55);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94) * (0.94 + 0.06 * tn5), sCov);
        }` : ''}
        ${ort ? `if (uOrtC.z > 0.5) { // Boden der Orte (boden.js)
          vec4 oB = ortBoden(tp, tDist, tn, tn5, uWinter);
          if (oB.a > 0.0) {
            if (uWinter > 0.5) { float oS = smoothstep(6.0, 22.0, snowDepthAt(vWp.y)); oB.rgb = ortWinter(oB.rgb, tp, oS, tn5); oB.a = mix(oB.a, gHart, oS); }
            diffuseColor.rgb = mix(diffuseColor.rgb, oB.rgb, oB.a * (1.0 - smoothstep(0.3, 0.5, tSlope)));
          }
          wat = mix(smoothstep(0.4, 0.75, wat), gWas, gOrt); riv = mix(riv, 1.0, gWas); // Ufer nach dem Kataster statt aus der groben Maske
        }` : ''}
        ${contour ? `
        // Höhenlinien der Planungsansicht: aus der gezeichneten Höhe, daher immer passend und ohne Überlappung.
        // Alle 20 m dünn (blendet aus, wenn sie zu dicht liegen), alle 100 m kräftig.
        if (uContour > 0.5) {
          float hc = vWp.y, fw = max(fwidth(hc), 0.001);
          float d20 = abs(fract(hc / 20.0 + 0.5) - 0.5) * 20.0, d100 = abs(fract(hc / 100.0 + 0.5) - 0.5) * 100.0;
          float l20 = (1.0 - smoothstep(fw * 0.5, fw * 1.3, d20)) * (1.0 - smoothstep(2.2, 4.5, fw));
          float l100 = (1.0 - smoothstep(fw * 1.0, fw * 2.2, d100)) * (1.0 - smoothstep(12.0, 30.0, fw));
          // Lücke in der Linie, wo die Höhenzahl auf dem Gelände liegt
          float gap = smoothstep(0.25, 0.6, dot(texture2D(uCMask, vWp.xz / uWorld).rgb, uCSet));
          l20 *= 1.0 - gap; l100 *= 1.0 - gap;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.25, 0.33), l20 * 0.42);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.13, 0.2), l100 * 0.85);
        }` : ''}
        float rBump = rockAmt * (1.0 - ledge * 0.75) * uRelief;
        ${sunOn ? `
        // Gewässer: Seen frieren im Winter zu (Eis mit Schneeflecken), fließendes Wasser bleibt offen
        wat *= 1.0 - smoothstep(0.03, 0.1, 1.0 - clamp(vWn.y, 0.0, 1.0))${forest && !cliff ? ' * (1.0 - gWas)' : ''}; // Bäche am steilen Hang: kein Wasserspiegel (bleibt bei Tal-Flüssen und Seen)
        // riv: Fluss im Tal ~1 (bleibt offen), Bergbach ~0,5 (im Winter zugeschneit), See 0 (friert zu)
        float rOpen = smoothstep(0.65, 0.85, riv), rMtn = smoothstep(0.2, 0.4, riv) * (1.0 - rOpen);
        wat *= 1.0 - uWinter * rMtn;
        float wIce = wat * uWinter * (1.0 - rOpen), wOpen = wat - wIce, wSnow = 0.0;
        if (wat > 0.003) {
          rBump *= 1.0 - wat;
          if (wIce > 0.003) {
            wSnow = iceSnow(mod(tp, 4096.0)); // mod: kleine Zahlen für das Rauschen (Seen über 4 km Breite gibt es nicht)
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.33, 0.47, 0.58), vec3(0.86, 0.9, 0.95), wSnow), wIce);
          }
          // am Rand der Maske Flachwasser: heller und grünlicher (Kies scheint durch), spiegelt weniger
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uWasT, uWasF, 1.0 - smoothstep(0.35, 0.95, wat)), wOpen);
        }` : ''}`)
        // Bodendetail als Normal Map in zwei Maßstäben (Kachel 9 m und 41 m: Grasbüschel, Korn; Buckel, Schneeverwehungen) und das
        // Erosionsrelief als Steigung in x und z, dazu das Relief des Felses – alles auf die Geländenormale gelegt
        .replace('#include <normal_fragment_maps>', `vec3 nG = rG * rBump;
        ${ero ? 'nG += vec3(eS.x, 0.0, eS.y) * max(vWn.y, 0.0);' : ''}
        ${forest ? `#ifdef USE_BUMPMAP
        if (tDist < 1200.0) {
          // Die große Lage liegt gedreht zur kleinen und schwankt mit dem Rauschen, sonst zeigt sich im Streiflicht ihre Wiederholung
          const mat2 gR = mat2(0.809, 0.588, -0.588, 0.809);
          vec2 g2 = (texture2D(uDetN, gR * vBumpMapUv * 0.22 + 0.31).rg * 2.0 - 1.0) * gR;
          vec2 gs = (texture2D(uDetN, vBumpMapUv).rg * 2.0 - 1.0) * bumpScale + g2 * (1.0 - smoothstep(250.0, 900.0, tDist)) * clamp((tn5 + tn - 0.7) * 1.6, 0.1, 0.8);
          nG += vec3(gs.x, 0.0, gs.y) * (max(vWn.y, 0.0) * (1.0 - smoothstep(700.0, 1200.0, tDist)) * (1.0 - wat) * (1.0 - rockAmt * 0.7) * (1.0 - gHart * 0.97));
        }
        #endif` : ''}
        nG = mat3(viewMatrix) * nG; normal = normalize(normal - nG + normal * dot(nG, normal) * 0.5);`)
        // Rauheit (nur Standard-Material, „Hoch“/„Ultra“): trockene Wiese und Neuschnee matt, nasser und alter Schnee glänzt, Fels dazwischen
        .replace('#include <roughnessmap_fragment>', snowOn ? 'float roughnessFactor = mix(mix(0.96, mix(0.84, 0.5, clamp(uSnowWet + uSnowAge * 0.35, 0.0, 1.0)), uWinter), 0.8, rockAmt);' : '#include <roughnessmap_fragment>');
      // Streulicht: Felswände sehen außer dem bläulichen Himmel auch das besonnte Gelände und die Wände gegenüber (uBounce,
      // updateLighting). Ohne das wurden Wände im Schatten fast schwarzblau, Kalk erscheint dort in Wirklichkeit hellgrau.
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Himmel und Hänge ringsum sind nicht überall gleich hell: ein schwaches Seitenlicht quer zur Sonne zeichnet Rinnen und Buckel
        // auch im Schatten nach
        reflectedLight.indirectDiffuse *= 1.0 + 0.45 * dot(normal, mat3(viewMatrix) * normalize(vec3(uSun.z - uSun.x * 0.6, 0.15, -uSun.x - uSun.z * 0.6)));
        reflectedLight.indirectDiffuse += uBounce * BRDF_Lambert(diffuseColor.rgb) * rockAmt * smoothstep(0.35, 0.85, tSlope);${forest && !cliff ? '\n        reflectedLight.indirectDiffuse += uBounce * BRDF_Lambert(diffuseColor.rgb) * gHart; // Straßen und Plätze zwischen hellen Hauswänden' : ''}`);
      if (sunOn) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', SUN_LIGHT('vWp.xz'))
        .replace('#include <opaque_fragment>', `if (wat > 0.003) {
            float wFar = smoothstep(500.0, 2000.0, length(uCam - vWp));
            bool iced = wIce > wOpen;
            vec3 wn = iced ? vec3(0.0, 1.0, 0.0) : waterNormal(vWp.xz, wFar);
            outgoingLight = mix(outgoingLight, waterLight(outgoingLight, vWp, wn, uCam, uSun, gSunL, iced ? 0.35 * (1.0 - wSnow) : 0.55 + 0.45 * smoothstep(0.35, 0.95, wat)), wat);
          }
          #include <opaque_fragment>
          gl_FragColor.a = 1.0 - gWatG * wat;`);
      if (sparkle) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `
          float bright = dot(diffuseColor.rgb, vec3(0.333));
          vec3 cell = floor(vWp * 1.7 + floor(uCam * 0.05));
          float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
          vec3 vd = normalize(uCam - vWp);
          float glint = pow(max(dot(reflect(-uSun, normalize(vNormal)), vd), 0.0), 6.0);
          float sp = step(0.985, h) * smoothstep(0.82, 0.95, bright) * uAmt * (1.0 - rockAmt) * gSunL;
          gl_FragColor.rgb += vec3(sp * (0.6 + glint * 2.5));
          #include <dithering_fragment>`);
    };
    mat.customProgramCacheKey = () => 'terr11' + (sparkle ? 's' : '') + (forest ? 'f' : '') + (snow ? 'n' : '') + (drift ? 'd' : '') + (cliff ? 'c' : '') + (fels ? 'k' : '') + (ort ? 'o' : '') + (this.legacy ? 'L' : '');
    mat.needsUpdate = true;
  },
  updateTerrain() {
    const G = this.G, n = this.meshN, f = this.Q.mesh, step = CELL / f;
    // nur die Bereiche der seit dem letzten Mal hinzugekommenen Einebnungen (applyLevel) neu berechnen
    const fresh = G.levels.slice(this.levelsSeen ?? 0);
    if ((this.levelsSeen ?? 0) > G.levels.length || fresh.length > 40) { this.updateTerrainRegion(0, n - 1, 0, n - 1); this.levelsSeen = G.levels.length; this.seatMarks(); this.touchRoads(-1, WORLD + 1, -1, WORLD + 1); return; }
    for (const op of fresh) {
      // Wirkbereich von applyLevel: Rechteck plus Rand und Glättung; die bikubische Darstellung braucht zwei Zellen mehr
      const r = Math.hypot(op.w, op.d) / 2 + (op.pad ?? 10) + CELL * 3;
      this.touchRoads(op.x - r, op.x + r, op.z - r, op.z + r);
      this.updateTerrainRegion(Math.floor((op.x - r) / step), Math.ceil((op.x + r) / step), Math.floor((op.z - r) / step), Math.ceil((op.z + r) / step));
    }
    this.levelsSeen = G.levels.length;
    if (fresh.length) this.seatMarks();
  },


  // Grundfarben (Winter/Sommer) in 1024er-Leinwand
  buildBaseColors() {
    const G = this.G, R = 1024;
    const c = document.createElement('canvas'); c.width = c.height = R;
    const x = c.getContext('2d'), img = x.createImageData(R, R), D = img.data;
    const nz = makeNoise(G.seed + 9), nz2 = makeNoise(G.seed + 10);
    const winter = G.season === 'winter', dunkel = !!(CURMAP && CURMAP.boden);
    // Walddichte (0…1) in einem feinen Raster: jeder Baum zählt in seiner Zelle, dann über rund 60 m gemittelt. Früher
    // 128 × 128 über die ganze Karte (50–200 m je Punkt): Der dunkle Waldteppich lief weich über die Waldränder hinaus.
    const FN = WORLD > 10000 ? 1024 : 512, fcs = WORLD / FN, fr = Math.max(1, Math.round(30 / fcs));
    const fc = new Float32Array(FN * FN), fb = new Float32Array(FN * FN);
    for (let k = 0; k < G.treeCount; k++) if (G.treeAlive[k]) {
      const i = Math.min(FN - 1, Math.floor(G.trees[k * 4] / fcs)), j = Math.min(FN - 1, Math.floor(G.trees[k * 4 + 1] / fcs));
      fc[j * FN + i] += 1;
    }
    // Kastenmittel in zwei Durchgängen (waagrecht, senkrecht)
    for (let j = 0; j < FN; j++) { let s = 0; for (let i = -fr; i <= fr; i++) s += i >= 0 && i < FN ? fc[j * FN + i] : 0; for (let i = 0; i < FN; i++) { fb[j * FN + i] = s; const a = i - fr, b = i + fr + 1; if (a >= 0) s -= fc[j * FN + a]; if (b < FN) s += fc[j * FN + b]; } }
    for (let i = 0; i < FN; i++) { let s = 0; for (let j = -fr; j <= fr; j++) s += j >= 0 && j < FN ? fb[j * FN + i] : 0; for (let j = 0; j < FN; j++) { fc[j * FN + i] = s; const a = j - fr, b = j + fr + 1; if (a >= 0) s -= fb[a * FN + i]; if (b < FN) s += fb[b * FN + i]; } }
    // dichter Wald = 1: so viele Bäume je Fläche wie früher 5 (ab Geländeversion 2: 5,5) Bäume auf einer 50-m-Zelle
    const fdiv = (G.tgen || 1) >= 2 ? 5.5 : 5, fnorm = 2500 / fdiv / ((2 * fr + 1) * fcs) ** 2, fd = fc;
    for (let q = 0; q < FN * FN; q++) fd[q] = Math.min(1, fd[q] * fnorm);
    if (CURMAP) for (const [x0, x1, z0, z1] of waldFreiBox(CURMAP.id)) for (let j = Math.floor(z0 / fcs); j <= z1 / fcs; j++) for (let i = Math.floor(x0 / fcs); i <= x1 / fcs; i++) if (waldFrei(CURMAP.id, (i + 0.5) * fcs, (j + 0.5) * fcs)) fd[j * FN + i] *= 0.12; // Schneise: kein Waldteppich
    const step = WORLD / R;
    // Relief aus dem Höhenfeld (Mulden, Talböden, Grate) – einmal beim Aufbau, kostet im Bild nichts
    const AN = HN, AS = CELL, ao = this.reliefShade(G), cat = this.snowCatch;
    const gridAt = (A, x, z) => {
      const fx = clamp(x / AS, 0, AN - 1.001), fz = clamp(z / AS, 0, AN - 1.001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
      return lerp(lerp(A[j * AN + i], A[j * AN + i + 1], tx), lerp(A[(j + 1) * AN + i], A[(j + 1) * AN + i + 1], tx), tz);
    };
    // als Textur für den Gelände-Shader, zwei Kanäle mit Mipmaps: r Walddichte (Waldteppich aus der Ferne, Waldboden aus
    // der Nähe), g Schneefang (reliefShade). buildTrees liest r für die Füllbäume (forestDen).
    const fdt = new Uint8Array(FN * FN * 2);
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
      const q = j * FN + i; fdt[q * 2] = Math.round(fd[q] * 255); fdt[q * 2 + 1] = Math.round(gridAt(cat, (i + 0.5) * fcs, (j + 0.5) * fcs) * 255);
    }
    if (this.forestTex && this.forestTex.image.width !== FN) { this.forestTex.dispose(); this.forestTex = null; }
    if (!this.forestTex) { this.forestTex = new THREE.DataTexture(fdt, FN, FN, THREE.RGFormat); this.forestTex.magFilter = THREE.LinearFilter; this.forestTex.minFilter = THREE.LinearMipmapLinearFilter; this.forestTex.generateMipmaps = true; }
    else this.forestTex.image.data.set(fdt);
    this.forestTex.needsUpdate = true;
    if (this.terrU) this.terrU.uForest.value = this.forestTex;
    const scr = winter ? null : this.screeField();
    // Je Bildpunkt Höhe, Steigung, Relief, Wald und Rauschen: über eine Million Punkte. Feld und Anteil im Raster hängen nur von
    // Spalte oder Zeile ab und stehen darum vorab in Listen (st); Ergebnis wie mit th, tgrad und gridAt je Punkt
    const st = (f, hi) => { const I = new Int32Array(R), T = new Float64Array(R); for (let i = 0; i < R; i++) { const v = clamp(f((i + 0.5) * step), 0, hi); I[i] = Math.floor(v); T[i] = v - I[i]; } return [I, T]; };
    const e = CELL * 0.8, H = G.H, F = G.fels, C = CURMAP ? CURMAP.cl : null, h1 = HN - 1.0001;
    const [I0, T0] = st((v) => v / CELL, h1), [Ip, Tp] = st((v) => (v + e) / CELL, h1), [Im, Tm] = st((v) => (v - e) / CELL, h1), [Ia, Ta] = st((v) => v / AS, AN - 1.001), [If, Tf] = st((v) => v / fcs - 0.5, FN - 1.001);
    const ho = (i, tx, j, tz, x, z) => { // = th(G, x, z)
      const k = j * HN + i, h = (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + HN] * (1 - tx) + H[k + HN + 1] * tx) * tz;
      if (F) { const q = j * F.nc + i; if (F.cell[q] !== -1) return h + felsRes(F, q, tx, tz); }
      return C && C.cell[j * C.nc + i] !== -1 ? th(G, x, z) : h;
    };
    const bi = (A, n, i, tx, j, tz) => { const k = j * n + i; return lerp(lerp(A[k], A[k + 1], tx), lerp(A[k + n], A[k + n + 1], tx), tz); };
    const X1 = new Float64Array(R), X2 = new Float64Array(R), N1 = new Float64Array(R), N2 = new Float64Array(R);
    for (let i = 0; i < R; i++) { const wx = (i + 0.5) * step; X1[i] = wx / 300; X2[i] = wx / 40; }
    const reihe = (j) => {
      const wz = (j + 0.5) * step, j0 = I0[j], t0 = T0[j], jp = Ip[j], tp = Tp[j], jm = Im[j], tm = Tm[j], ja = Ia[j], ta = Ta[j], jf = If[j], tf = Tf[j];
      nz.zeile(X1, wz / 300, 3, N1); nz2.zeile(X2, wz / 40, 1, N2); // Rauschen zeilenweise
      for (let i = 0, o = j * R * 4; i < R; i++, o += 4) {
        const wx = (i + 0.5) * step, i0 = I0[i], s0 = T0[i], h = ho(i0, s0, j0, t0, wx, wz);
        const ga = (ho(Ip[i], Tp[i], j0, t0, wx + e, wz) - ho(Im[i], Tm[i], j0, t0, wx - e, wz)) / (2 * e), gb = (ho(i0, s0, jp, tp, wx, wz + e) - ho(i0, s0, jm, tm, wx, wz - e)) / (2 * e), sl = Math.hypot(ga, gb);
        const occl = bi(ao, AN, Ia[i], Ta[i], ja, ta), n1 = N1[i], n2 = N2[i], forest = bi(fd, FN, If[i], Tf[i], jf, tf); // Walddichte weich interpoliert (Kronendach beschattet den Boden)
        let r, g, b;
        if (winter) {
          const v = 247 + (n1 - 0.5) * 14 + (n2 - 0.5) * 6;
          r = v - 6; g = v - 2; b = v + 6;
          if (h > 2300) { r -= 8; g -= 3; }
          const fo = forest * 0.22; r = lerp(r, 170, fo); g = lerp(g, 184, fo); b = lerp(b, 196, fo);
          // steile Hänge leicht abdunkeln (Fels zeichnet der Gelände-Shader)
          const sh = smoothstep(0.5, 1.1, sl) * 14; r -= sh; g -= sh; b -= sh * 0.6;
        } else {
          const alp = smoothstep(1700, 2200, h);
          // ruhiger Grundton (die Flur bringt die Abwechslung: Schläge, Raine, Äcker, drawFlur)
          r = lerp(98, 150, alp) + (n1 - 0.5) * 16; g = lerp(144, 152, alp) + (n1 - 0.5) * 12; b = lerp(62, 96, alp) + (n2 - 0.5) * 12;
          if (dunkel) { r *= 0.8; g *= 0.735; b *= 0.74; } // Donautal: gedecktes Wiesengrün wie auf den Luftaufnahmen
          // Hangrichtung: der Mittagssonne zugewandt trockener und gelber, abgewandt satter und dunkler
          const asp = -(ga * 0.562 + gb * 0.827) / (sl || 1) * clamp(sl * 3.5, 0, 1);
          if (asp > 0) { r += asp * 16; g += asp * 5; b -= asp * 8; } else { const d = 1 + asp * 0.1; r *= d; g *= d; b *= d; }
          // feuchte Mulden (wenig Himmelslicht, flach): dunkleres, kräftigeres Grün
          const wet = smoothstep(0.96, 0.84, occl) * (1 - smoothstep(0.25, 0.5, sl)) * (1 - alp);
          r -= wet * 20; g -= wet * 6; b -= wet * 8;
          // Almstufe: dicht unter dem Fels braun und kurz
          const brn = smoothstep(0.5, 0.8, sl) * smoothstep(1300, 1800, h) * (0.7 + 0.6 * (n2 - 0.5));
          r = lerp(r, 128, brn * 0.5); g = lerp(g, 118, brn * 0.5); b = lerp(b, 84, brn * 0.5);
          // Schuttkegel unter steilen Wänden
          const sc = bi(scr, AN, Ia[i], Ta[i], ja, ta) * (0.75 + 0.5 * (n2 - 0.5));
          r = lerp(r, 146 + (n2 - 0.5) * 30, sc); g = lerp(g, 142 + (n2 - 0.5) * 30, sc); b = lerp(b, 128 + (n2 - 0.5) * 26, sc);
          r -= forest * 30; g -= forest * 25; b -= forest * 15;
          // Restschnee im Sommer zeichnet der Gelände-Shader (Schneegrenze steigt über den Sommer)
        }
        // Verschattung, Seeufer
        r *= occl; g *= occl; b *= lerp(occl, 1, 0.2);
        if (!winter && inLake(wx, wz, 25)) { const q = clamp((Math.hypot(wx - LAKE.x, (wz - LAKE.z) * 1.25) - LAKE.r) / 40, 0, 1); r = lerp(110, r, q); g = lerp(100, g, q); b = lerp(80, b, q); }
        D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255;
      }
    };
    for (let j = 0; j < R; j++) reihe(j);
    x.putImageData(img, 0, 0);
    freeCanvas(this.baseCanvas); this.baseCanvas = c;
  },

  // Flur (Sommer): die offenen Wiesen in Schläge geteilt, je Schlag ein Zustand – frisch gemäht (hell, gelblich), nach-
  // gewachsen (Grundton), hohes Gras (dunkler), Weide –, aus der Nähe dunklere Raine und Mähstreifen. Schläge: ein Raster
  // aus 140 m, dessen Ecken um bis zu 40 m verschoben sind, jede Zelle in zwei Streifen geteilt; nur wo es flach, offen
  // (kein Wald, Ort, Fels, Wasser) und unter 1500 m ist. Einmal je Spiel berechnet, nur Bild.
  flurCells() {
    const G = this.G;
    if (this._flur && this._flur.G === G && this._flur.f === !!this.forestTex) return this._flur.cells;
    const FS = 140, n = Math.ceil(WORLD / FS) + 1, J = 40, sd = G.seed | 0;
    const vx = new Float32Array(n * n), vz = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { vx[j * n + i] = i * FS + (hash01(i, j, sd + 51) - 0.5) * 2 * J; vz[j * n + i] = j * FS + (hash01(i, j, sd + 52) - 0.5) * 2 * J; }
    const fdat = this.forestTex && this.forestTex.image.data, FN = fdat ? this.forestTex.image.width : 0;
    const open = (x, z) => {
      if (x < 0 || z < 0 || x >= WORLD || z >= WORLD) return false;
      if (fdat && fdat[(Math.floor(z / WORLD * FN) * FN + Math.floor(x / WORLD * FN)) * 2] > 38) return false;
      if (th(G, x, z) > 1500 || tslope(G, x, z) > 0.3 || inLake(x, z, 12)) return false;
      return !(CURMAP ? Maps.maskAt(CURMAP, CURMAP.built, x, z) || Maps.maskAt(CURMAP, CURMAP.rock, x, z) : inVillage(x, z));
    };
    const cells = [], L = (a, b, t) => a + (b - a) * t;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n + 1, d = a + n, t = 0.35 + hash01(i, j, sd + 54) * 0.3, alongX = hash01(i, j, sd + 53) < 0.5;
      const ab = [L(vx[a], vx[b], t), L(vz[a], vz[b], t)], dc = [L(vx[d], vx[c], t), L(vz[d], vz[c], t)], ad = [L(vx[a], vx[d], t), L(vz[a], vz[d], t)], bc = [L(vx[b], vx[c], t), L(vz[b], vz[c], t)];
      const parts = alongX
        ? [[vx[a], vz[a], ...ab, ...dc, vx[d], vz[d]], [...ab, vx[b], vz[b], vx[c], vz[c], ...dc]]
        : [[vx[a], vz[a], vx[b], vz[b], ...bc, ...ad], [...ad, ...bc, vx[c], vz[c], vx[d], vz[d]]];
      // Mährichtung längs des Streifens
      const ang = alongX ? Math.atan2(vz[d] - vz[a], vx[d] - vx[a]) : Math.atan2(vz[b] - vz[a], vx[b] - vx[a]);
      parts.forEach((p, si) => {
        if (!open((p[0] + p[2] + p[4] + p[6]) / 4, (p[1] + p[3] + p[5] + p[7]) / 4)) return;
        for (let q = 0; q < 8; q += 2) if (!open(p[q], p[q + 1])) return;
        const r = hash01(i * 2 + si, j, sd + 55);
        cells.push({ p, st: r < 0.25 ? 0 : r < 0.6 ? -1 : r < 0.85 ? 1 : 2, ang });
      });
    }
    this._flur = { G, cells, f: !!fdat };
    return cells;
  },
  // Flur in die Bodentextur malen (x: Leinwand im Maßstab k Bildpunkte je Meter); echte Karten auch Äcker und Streuobst
  // aus OSM (M.fields) und sattere Ufer an den Talflüssen. Feine Teile (Raine, Mähstreifen) erst ab 0,25 Bildpunkten je Meter.
  drawFlur(x, k) {
    const cells = this.flurCells(), fine = k >= 0.25 && !this.lowMem, M = CURMAP;
    const ST = M && M.boden ? ['rgba(170,186,104,0.16)', 'rgba(58,96,40,0.16)', 'rgba(110,122,66,0.12)'] : ['rgba(196,204,120,0.22)', 'rgba(58,96,40,0.20)', 'rgba(120,130,70,0.14)'];
    const FARM = ['rgba(200,178,100,0.34)', 'rgba(150,122,84,0.34)', 'rgba(140,166,78,0.30)', 'rgba(208,194,128,0.30)'];
    const poly = (p, o = 0) => { x.moveTo(p[o] * k, p[o + 1] * k); for (let i = o + 2; i + 1 < p.length; i += 2) x.lineTo(p[i] * k, p[i + 1] * k); x.closePath(); };
    x.save();
    if (M) { // sattere, dunklere Ufer (bis rund 30 m)
      x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = M.boden ? 'rgba(45,70,25,0.1)' : 'rgba(0,110,20,0.12)';
      for (const [pts, w] of this.riverParts().valley) for (const ww of [w + 60, w + 30]) { x.lineWidth = ww * k; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0] * k, q[1] * k) : x.moveTo(q[0] * k, q[1] * k))); x.stroke(); }
    }
    for (let s = 0; s < 3; s++) { x.fillStyle = ST[s]; x.beginPath(); for (const c of cells) if (c.st === s) poly(c.p); x.fill(); }
    if (M && M.fields) for (const f of M.fields) {
      const h = hash01(f[1], f[2], 61);
      if (f[0] === 1 && M.boden) { this.ackerStreifen(x, f, k, poly); continue; }
      x.fillStyle = f[0] === 1 ? FARM[Math.floor(h * 4)] : f[0] === 2 ? 'rgba(90,120,55,0.25)' : h < 0.4 ? ST[0] : h < 0.7 ? ST[1] : 'rgba(0,0,0,0)';
      x.beginPath(); poly(f, 1); x.fill();
    }
    if (fine) {
      // Mähstreifen (10 m breit) in den frisch gemähten Schlägen
      x.strokeStyle = 'rgba(255,255,225,0.06)'; x.lineWidth = 10 * k; x.lineCap = 'butt';
      for (const c of cells) if (c.st === 0) {
        const p = c.p, cx = (p[0] + p[4]) / 2, cz = (p[1] + p[5]) / 2, ux = Math.cos(c.ang), uz = Math.sin(c.ang);
        x.save(); x.beginPath(); poly(p); x.clip(); x.beginPath();
        for (let o = -120; o <= 120; o += 20) { const ox = cx - uz * o, oz = cz + ux * o; x.moveTo((ox - ux * 160) * k, (oz - uz * 160) * k); x.lineTo((ox + ux * 160) * k, (oz + uz * 160) * k); }
        x.stroke(); x.restore();
      }
      // Raine zwischen den Schlägen und um die Äcker
      x.strokeStyle = 'rgba(60,80,40,0.25)'; x.lineWidth = 2 * k; x.lineJoin = 'round';
      x.beginPath(); for (const c of cells) poly(c.p); if (M && M.fields) for (const f of M.fields) poly(f, 1); x.stroke();
    }
    x.restore();
  },

  // Äcker im Donautal wie auf den Luftaufnahmen: schmale Streifen längs der längsten Kante, meist grüne Saat, dazwischen gepflügte Erde
  ackerStreifen(x, f, k, poly) {
    let L = 0, a = 0, cx = 0, cz = 0, R = 0; const n = (f.length - 1) / 2;
    for (let i = 0; i < n; i++) { const p = 1 + i * 2, q = 1 + (i + 1) % n * 2, l = Math.hypot(f[q] - f[p], f[q + 1] - f[p + 1]); if (l > L) { L = l; a = Math.atan2(f[q + 1] - f[p + 1], f[q] - f[p]); } cx += f[p] / n; cz += f[p + 1] / n; }
    const c = Math.cos(a), s = Math.sin(a); let lo = 1e9, hi = -1e9;
    for (let i = 1; i < f.length; i += 2) { const o = -s * (f[i] - cx) + c * (f[i + 1] - cz); lo = Math.min(lo, o); hi = Math.max(hi, o); R = Math.max(R, Math.hypot(f[i] - cx, f[i + 1] - cz)); }
    x.save(); x.beginPath(); poly(f, 1); x.clip(); x.translate(cx * k, cz * k); x.rotate(a);
    for (let o = lo, i = 0; o < hi && i < 60; i++) {
      const h = hash01(f[1] + i, f[2], 62), b = 16 + hash01(f[1], f[2] + i, 63) * 30;
      x.fillStyle = h < 0.24 ? 'rgba(150,106,84,0.92)' : h < 0.55 ? 'rgba(58,92,38,0.55)' : h < 0.82 ? 'rgba(78,112,46,0.45)' : 'rgba(150,148,84,0.26)';
      x.fillRect(-R * k, o * k, 2 * R * k, b * k + 0.5); o += b;
    }
    x.restore();
  },
  // Schutt je Höhenpunkt (0…1): flacher als Fels, aber bis drei Zellen hangaufwärts liegt eine steile Wand
  screeField() {
    const N = HN, H = this.visH(), sl = new Float32Array(N * N), out = new Float32Array(N * N);
    const at = (i, j) => H[(j < 0 ? 0 : j >= N ? N - 1 : j) * N + (i < 0 ? 0 : i >= N ? N - 1 : i)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) sl[j * N + i] = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * CELL);
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const h0 = H[j * N + i], own = sl[j * N + i];
      if (own > 0.9) continue; // selbst Fels
      let up = 0;
      for (const [dx, dz] of D) for (let r = 1; r <= 3; r++) {
        const a = i + dx * r, b = j + dz * r;
        if (a < 0 || b < 0 || a >= N || b >= N || H[b * N + a] < h0 + CELL * 0.3 * r) continue;
        up = Math.max(up, sl[b * N + a] * (1 - (r - 1) * 0.2));
      }
      out[j * N + i] = smoothstep(0.85, 1.25, up) * (1 - smoothstep(0.55, 0.9, own)) * 0.65;
    }
    return out;
  },
  // Helligkeit je Höhenpunkt (HN × HN) aus zwei Anteilen:
  // - Horizont-Verdeckung: In 8 Richtungen den höchsten Horizontwinkel bis 32 Zellen (Fantasieberg 800 m,
  //   echte Karten bis 1,6 km) – Mulden, Rinnen und enge Talböden bekommen weniger Himmelslicht
  // - Krümmung: Grate etwas heller, Gräben etwas dunkler (macht das Gelände auch von oben lesbar)
  // Direkt auf dem Raster (ganzzahlige Schritte, auch diagonal), daher schnell genug für Handys.
  // Nebenbei der Schneefang je Höhenpunkt (this.snowCatch, 0…1, 0,5 neutral): Mulden und Rinnen sammeln Schnee, Kuppen
  // und Grate blasen aus; im Lee hinter einem Grat (bis drei Zellen in Windrichtung SNOW_WIND) liegt Triebschnee, auf der
  // Luvseite weniger; steile Flanken halten wenig. Der Gelände-Shader liest ihn aus forestTex (g): im Winter Schneedecke
  // und apere Stellen, im Sommer der Restschnee.
  reliefShade(G) {
    const N = HN, H = this.visH(), out = new Float32Array(N * N), cat = (this.snowCatch = new Float32Array(N * N)), W = SNOW_WIND;
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], R = [1, 2, 3, 5, 8, 13, 21, 32];
    const at = (i, j) => H[(j < 0 ? 0 : j >= N ? N - 1 : j) * N + (i < 0 ? 0 : i >= N ? N - 1 : i)];
    // weiter als 32 Zellen vom Rand: Abstände im Feld fest (O) und mit fertiger Länge (Ln)
    const O = D.flatMap(([dx, dz]) => R.map((r) => (dz * N + dx) * r)), Ln = D.flatMap(([dx, dz]) => R.map((r) => r * ((dx && dz ? Math.SQRT2 : 1) * CELL)));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q0 = j * N + i, h0 = H[q0], innen = i >= 32 && j >= 32 && i < N - 32 && j < N - 32;
      let occ = 0;
      for (let d = 0; d < 64; d += 8) {
        const dx = D[d >> 3][0], dz = D[d >> 3][1]; let mx = 0;
        for (let k = 0; k < 8; k++) { const a = ((innen ? H[q0 + O[d + k]] : at(i + dx * R[k], j + dz * R[k])) - h0) / Ln[d + k]; if (a > mx) mx = a; }
        occ += mx / Math.sqrt(1 + mx * mx); // Sinus des Horizontwinkels
      }
      occ /= 8;
      // Krümmung über 1 und 3 Zellen (positiv = Mulde), bezogen auf die Zellgröße
      const c1 = (at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1)) / 4 - h0;
      const c3 = (at(i + 3, j) + at(i - 3, j) + at(i, j + 3) + at(i, j - 3)) / 4 - h0;
      const curv = clamp((c1 * 0.6 + c3 * 0.4) / CELL * 4, -1, 1);
      out[j * N + i] = 1 - smoothstep(0.05, 0.5, occ) * 0.3 - Math.max(0, curv) * 0.08 + Math.max(0, -curv) * 0.05;
      // Schneefang: luv = Gelände steigt in Windrichtung an, lee = gegen den Wind liegt höheres Gelände (Grat davor)
      let up = 0, dn = 0;
      for (let r = 1; r <= 3; r++) {
        up = Math.max(up, (at(Math.round(i - W[0] * r), Math.round(j - W[1] * r)) - h0) / (r * CELL));
        dn = Math.max(dn, (at(Math.round(i + W[0] * r), Math.round(j + W[1] * r)) - h0) / (r * CELL));
      }
      const sl = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * CELL);
      let cv = 0.5 + 0.45 * curv + 0.25 * smoothstep(0.08, 0.35, up) - 0.12 * smoothstep(0.08, 0.35, dn) - 0.2 * smoothstep(0.8, 1.2, sl);
      const edge = Math.min(i, j, N - 1 - i, N - 1 - j); if (edge < 4) cv = lerp(0.5, cv, edge / 4); // am Kartenrand neutral
      cat[j * N + i] = cv;
    }
    // im Mittel neutral (0,5): der Schneefang verteilt den Schnee nur um, die Schneegrenze bleibt im Mittel, wo sie war
    let cm = 0; for (let q = 0; q < N * N; q++) cm += cat[q];
    cm = cm / (N * N) - 0.5;
    for (let q = 0; q < N * N; q++) cat[q] = clamp(cat[q] - cm, 0, 1);
    return out;
  },

  // Textur zusammensetzen
  renderSplat() {
    const G = this.G, x = this.splatCtx, k = TEX / WORLD;
    const winter = G.season === 'winter';
    x.imageSmoothingEnabled = true;
    x.drawImage(this.baseCanvas, 0, 0, TEX, TEX);
    // Straße und Dorfplatz (echte Karten: Gewässer, Straßen und Gleise aus OpenStreetMap)
    x.lineCap = 'round'; x.lineJoin = 'round';
    if (CURMAP) {
      const L = this.osmLayer(winter); if (L) x.drawImage(L, 0, 0);
      if (this.lowMem) this.freeOsm(); // sparsam: lieber jedes Mal neu malen als eine zweite große Leinwand halten
    } else {
      if (!winter) this.drawFlur(x, k);
      x.strokeStyle = winter ? '#b9b4ae' : '#8d8b88'; x.lineWidth = 9 * k;
      x.beginPath(); x.moveTo(VILLAGE.x * k, WORLD * k); x.lineTo(VILLAGE.x * k, (SPAWN.z - 10) * k); x.stroke();
      x.fillStyle = winter ? 'rgba(200,196,190,0.8)' : 'rgba(150,145,138,0.85)';
      x.beginPath(); x.ellipse(SPAWN.x * k, SPAWN.z * k, 34 * k, 18 * k, 0, 0, Math.PI * 2); x.fill();
    }
    // Wege
    const ov = this.overlay;
    for (const p of G.paths) {
      const pts = p.pts;
      const line = (w, style) => {
        x.strokeStyle = style; x.lineWidth = w * k;
        x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q.x * k, q.z * k) : x.moveTo(q.x * k, q.z * k))); x.stroke();
      };
      if (p.type === 'piste') {
        if (winter) {
          line(Math.max(4, p.width - 8), '#f6f8fb'); // Unterlage (schmaler als das scharfe Pistenband)
        } else {
          // Sommerpiste: gemähter Streifen mit weichem Rand, Fahrspuren nur abschnittsweise
          line(p.width + 8, 'rgba(150,190,95,0.18)');
          line(p.width, 'rgba(150,190,95,0.42)');
          x.save(); x.setLineDash([16 * k, 24 * k]); line(2.5, 'rgba(140,115,80,0.45)'); x.restore();
        }
      } else if (p.type === 'trail') {
        line(p.width + 1, winter ? 'rgba(210,215,225,0.6)' : 'rgba(110,80,50,0.9)');
        if (!winter) line(p.width * 0.5, 'rgba(160,125,85,0.9)');
      } else if (p.type === 'rodel') {
        line(5, winter ? 'rgba(200,205,215,0.8)' : 'rgba(120,110,95,0.7)');
      } else if (p.type === 'loipe') {
        line(p.width, winter ? 'rgba(244,247,252,0.95)' : 'rgba(150,170,120,0.35)');
      } else if (p.type === 'schlitten') {
        line(p.width, winter ? 'rgba(244,247,252,0.95)' : 'rgba(150,170,120,0.3)');
      } else if (p.type === 'wander') {
        line(p.width, winter ? 'rgba(215,220,228,0.45)' : 'rgba(176,160,128,0.95)');
      } else if (p.type === 'tour') {
        x.save(); x.setLineDash([4 * k, 3 * k]);
        line(3, winter ? 'rgba(120,140,180,0.85)' : 'rgba(140,120,90,0.5)');
        x.restore();
      }
    }
    // Gebäudeflächen
    for (const b of G.buildings) {
      const d = BUILDINGS[b.type];
      if (d.w <= 6 || d.course) continue;
      x.save(); x.translate(b.x * k, b.z * k); x.rotate(b.rot);
      x.fillStyle = winter ? 'rgba(225,228,234,0.9)' : 'rgba(150,140,120,0.6)';
      x.fillRect((-d.w / 2 - 2) * k, (-d.d / 2 - 2) * k, (d.w + 4) * k, (d.d + 8) * k);
      x.restore();
    }
    // Grundstücke
    const land = ov === 'land' || (UI.tool && UI.tool.kind === 'land');
    for (let p = 0; p < PARCELS * PARCELS; p++) {
      const r = parcelRect(p);
      if (!G.owned[p]) {
        x.fillStyle = land ? (parcelBuyable(G, p) ? 'rgba(240,180,40,0.25)' : 'rgba(30,40,70,0.32)') : this.plan ? this.hatchPattern(x) : 'rgba(30,40,70,0.06)';
        x.fillRect(r.x0 * k, r.z0 * k, PARCEL * k, PARCEL * k);
      }
    }
    // Grenze des eigenen Gebiets (im Land-Modus alle Grenzen)
    const ts = TEX / 2048; // Maße in Texturpixeln mit der Texturgröße mitziehen
    x.setLineDash([12 * ts, 10 * ts]);
    x.strokeStyle = land ? 'rgba(255,255,255,0.95)' : winter ? 'rgba(120,90,60,0.55)' : 'rgba(255,255,255,0.6)'; x.lineWidth = (land ? 4 : 3) * ts;
    x.beginPath();
    const own = (px, pz) => px >= 0 && pz >= 0 && px < PARCELS && pz < PARCELS && G.owned[parcelIdx(px, pz)];
    for (let p = 0; p < PARCELS * PARCELS; p++) {
      const px = p % PARCELS, pz = Math.floor(p / PARCELS), r = parcelRect(p);
      const me = own(px, pz);
      const edge = (nx, nz, x0, z0, x1, z1) => { if (land || me !== own(nx, nz)) { x.moveTo(x0 * k, z0 * k); x.lineTo(x1 * k, z1 * k); } };
      if (!me && !land) continue;
      edge(px, pz - 1, r.x0, r.z0, r.x1, r.z0); edge(px, pz + 1, r.x0, r.z1, r.x1, r.z1);
      edge(px - 1, pz, r.x0, r.z0, r.x0, r.z1); edge(px + 1, pz, r.x1, r.z0, r.x1, r.z1);
    }
    x.stroke();
    x.setLineDash([]);
    // Talboden hervorheben
    if (ov === 'valley') {
      x.fillStyle = 'rgba(70,200,110,0.35)';
      x.beginPath();
      const st = CURMAP ? CELL : 25;
      for (let zz = Math.max(VALLEY_Z, PLAY_MIN); zz < PLAY_MAX; zz += st) for (let xx = PLAY_MIN; xx < PLAY_MAX; xx += st) if (inValley(G, xx + st / 2, zz + st / 2)) x.rect(Math.floor(xx * k), Math.floor(zz * k), Math.ceil(st * k) + 1, Math.ceil(st * k) + 1);
      x.fill();
    }
    this.recolorRibbons();
    this.drawTracks();
    this.splatTex.needsUpdate = true;
  },
  // echte Karte: Seen, Flüsse, Straßen und Gleise als transparente Ebene (je Jahreszeit zwischengespeichert)
  osmLayer(winter) {
    const key = CURMAP.id + (winter ? 'w' : 's') + TEX;
    if (this._osm && this._osm.key === key) return this._osm.c;
    this.freeOsm();
    const c = document.createElement('canvas'); c.width = c.height = TEX;
    // auf dem Prozessor malen: die vielen Kacheln aus ortMalen hielten sonst im Winter die Grafikkarte bis zu 20 s auf,
    // und der Browser verwarf den WebGL-Kontext (beobachtet mit Chromium unter WSL)
    const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return null;
    const k = TEX / WORLD, M = CURMAP, N = M.mask.n;
    x.lineCap = 'round'; x.lineJoin = 'round';
    const line = (pts, w, style) => { x.strokeStyle = style; x.lineWidth = Math.max(1, w * k); x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0] * k, q[1] * k) : x.moveTo(q[0] * k, q[1] * k))); x.stroke(); };
    if (!winter) this.drawFlur(x, k);
    // Seen (Maske, weich skaliert)
    const wm = document.createElement('canvas'); wm.width = wm.height = N;
    const wx = wm.getContext('2d'), img = wx.createImageData(N, N);
    const wc = winter ? [196, 212, 226] : M.boden ? [74, 82, 54] : [52, 104, 140];
    const lakeMask = M.lakes || M.water;
    for (let i = 0; i < N * N; i++) if (lakeMask[i]) { img.data[i * 4] = wc[0]; img.data[i * 4 + 1] = wc[1]; img.data[i * 4 + 2] = wc[2]; img.data[i * 4 + 3] = 235; }
    wx.putImageData(img, 0, 0);
    x.imageSmoothingEnabled = true; x.drawImage(wm, 0, 0, TEX, TEX);
    // Flüsse und Bäche: im Tal fließt das Wasser auch im Winter, am Berg sind Bäche zugeschneit (nur eine flache Rinne)
    if (winter) {
      const parts = this.riverParts();
      for (const [pts, w] of parts.valley) line(pts, w + 3, 'rgba(235,240,246,0.9)');
      for (const [pts, w] of parts.valley) line(pts, w, '#5f7f94');
      for (const [pts, w] of parts.mountain) line(pts, w + 2, 'rgba(196,208,224,0.45)');
    } else {
      if (!M.boden) for (const r of M.rivers) line(r.p, r.w + (r.w >= 6 ? 9 : 4), 'rgba(150,142,124,0.75)'); // Kiesbank (breite Flüsse breiter)
      for (const r of M.rivers) line(r.p, r.w * (M.boden ? 0.8 : 1), M.boden ? '#4a5236' : '#3f7aa3'); // mit Bodenkacheln (boden.js) zeichnet der Shader Wasser und Ufer genau
    }
    // Feldwege (M.tracks): heller Schotter mit Grasnarbe, im Winter eine Spur im Schnee (bläulich weiß: der Gelände-Shader
    // hält sie für Schnee und lässt sie mit ihm ausapern, sonst blieben weiße Striche auf aperem Boden). Schmaler als ein Bildpunkt:
    // so viel blasser, wie er schmaler ist (sonst wären sie aus der Ferne breite Striche).
    if (M.tracks && M.tracks.length) {
      const tw = TRACK_W * k, a = Math.min(1, tw), fest = this.wegFest(), path = (q) => { x.beginPath(); for (const t of M.tracks) { if ((t[0] === 1 && fest) !== !!q) continue; x.moveTo(t[1] * k, t[2] * k); for (let i = 3; i + 1 < t.length; i += 2) x.lineTo(t[i] * k, t[i + 1] * k); } };
      x.lineWidth = Math.max(1, tw); x.strokeStyle = winter ? `rgba(222,227,238,${(0.6 * a).toFixed(3)})` : `rgba(184,174,146,${(0.85 * a).toFixed(3)})`;
      path(); x.stroke();
      if (!winter && tw >= 2.4) { x.lineWidth = tw * 0.25; x.strokeStyle = 'rgba(112,140,72,0.55)'; path(); x.stroke(); }
      if (fest) { x.lineWidth = Math.max(1, tw * 1.05); x.strokeStyle = winter ? `rgba(222,227,238,${(0.6 * a).toFixed(3)})` : `rgba(158,155,146,${(0.95 * a).toFixed(3)})`; path(1); x.stroke(); }
    }
    // Schutthalden: heller Kalkschutt mit weichem Rand, dunklere Streifen zum Tal; im Winter verschneit
    if (!winter) for (const P of HALDEN[M.id] || []) {
      const R = mulberry32(Math.round(P[0] * 7 + P[1])), X = P.filter((_, i) => i % 2 === 0), Z = P.filter((_, i) => i % 2), x0 = Math.min(...X), z0 = Math.min(...Z), bx = Math.max(...X) - x0, bz = Math.max(...Z) - z0;
      x.beginPath(); for (let i = 0; i < P.length; i += 2) x.lineTo(P[i] * k, P[i + 1] * k); x.closePath(); x.lineJoin = 'round';
      x.lineWidth = 8 * k; x.strokeStyle = 'rgba(170,166,150,0.4)'; x.stroke(); x.fillStyle = '#b3b0a6'; x.fill(); x.save(); x.clip();
      for (let n = Math.round(bx * bz / 28); n > 0; n--) { // Streifen in Falllinie
        let a = x0 + R() * bx, b = z0 + R() * bz; const l = 5 + R() * 9; x.beginPath(); x.moveTo(a * k, b * k);
        for (let i = 0; i < l; i++) { const gx = Maps.hAt(M, a + 12, b) - Maps.hAt(M, a - 12, b), gz = Maps.hAt(M, a, b + 12) - Maps.hAt(M, a, b - 12), g = Math.hypot(gx, gz) || 1; a -= gx / g * 4; b -= gz / g * 4; x.lineTo(a * k, b * k); }
        x.lineWidth = (0.8 + R() * 2.2) * k; x.strokeStyle = R() < 0.55 ? 'rgba(112,110,102,0.32)' : 'rgba(226,223,214,0.42)'; x.stroke();
      }
      x.restore();
    }
    // Höfe und Plätze der nach Fotos gebauten Orte (PLAETZE in data.js): Kies oder Pflaster, im Winter geräumt
    for (const [c1, ...P] of PLAETZE[M.id] || []) { x.fillStyle = winter ? 'rgba(178,175,170,0.9)' : c1; x.beginPath(); for (let i = 0; i < P.length; i += 2) x.lineTo(P[i] * k, P[i + 1] * k); x.fill(); }
    // Gleise
    for (const r of M.rails) { line(r, 6, winter ? 'rgba(150,140,130,0.9)' : 'rgba(120,105,90,0.9)'); line(r, 2.2, '#4d4a48'); }
    this.ortMalen(x, k, winter); // Höfe, Pflaster, Gärten der Orte (boden.js)
    // Straßen: geräumt (grau) mit hellem Rand; im Sommer dunkler Asphalt mit schmalem Bankett
    const order = ['residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];
    const roads = M.roads.slice().sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
    const glatt = new Map(Maps.strNetz(M).W.slice(0, M.roads.length).map((w, i) => [M.roads[i], w.q])); // dieselbe geglättete Linie wie das Straßenband
    for (const r of roads) line(glatt.get(r), r.w + (winter ? 2 : 1), winter ? 'rgba(206,203,199,0.9)' : 'rgba(170,165,150,0.8)');
    for (const r of roads) line(glatt.get(r), r.w, winter ? '#a9a6a2' : '#6a6a6c');
    this._osm = { key, c };
    return c;
  },
  // ---------- Planungsansicht: Höhenlinien und schraffierte fremde Grundstücke ----------
  setPlan(on) {
    if (this.plan === on) return;
    this.plan = on;
    if (this.contourU) this.contourU.uContour.value = on ? 1 : 0;
    // Planungsansicht: Bäume und Felsbrocken ausblenden, damit die Höhenlinien frei liegen
    this.showTrees();
    if (on && !this.contourLabels) this.buildContourLabels();
    if (this.contourLabels) { this.contourLabels.visible = on; this.cSet = -1; this.sizeContourLabels(); }
    if (this.G) this.renderSplat();
  },
  // Höhenzahlen wie auf der Wanderkarte: flach auf dem Gelände, entlang der 100-m-Linie, Oberkante bergauf,
  // die Linie ist dort unterbrochen (Maske im Gelände-Shader). Drei Größen für nah, mittel und fern.
  buildContourLabels() {
    const G = this.G, H = G.H;
    if (this.contourLabels) { this.root.remove(this.contourLabels); this.contourLabels.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const SETS = [{ h: 19, every: 100, min: 260 }, { h: 46, every: 100, min: 520 }, { h: 115, every: 200, min: 1150 }];
    let lo = Infinity, hi = -Infinity; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const levels = []; for (let L = Math.ceil(lo / 100) * 100; L < hi; L += 100) levels.push(L);
    // Schrift-Atlas: eine Zeile je Höhe, dunkle Schrift mit hellem Rand (ohne Kasten)
    if (!this.cAtlas || this.cAtlas.key !== levels.join()) {
      const CW = 256, CH = 64, cols = 2, rows = Math.ceil(levels.length / cols), c = document.createElement('canvas');
      c.width = CW * cols; c.height = CH * Math.max(1, rows);
      const x = c.getContext('2d'); x.font = '700 40px -apple-system, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const cell = {};
      levels.forEach((L, i) => {
        const cx = (i % cols) * CW, cy = Math.floor(i / cols) * CH, t = fmtNum(L);
        x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 9; x.strokeText(t, cx + CW / 2, cy + CH / 2 + 2);
        x.fillStyle = '#1a2130'; x.fillText(t, cx + CW / 2, cy + CH / 2 + 2);
        const w = Math.min(CW - 8, x.measureText(t).width + 14);
        cell[L] = { u0: (cx + CW / 2 - w / 2) / c.width, u1: (cx + CW / 2 + w / 2) / c.width, v0: 1 - (cy + CH) / c.height, v1: 1 - cy / c.height, ratio: w / CH };
      });
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; canvasMips(tex);
      this.cAtlas = { key: levels.join(), tex, cell };
    }
    if (!this.cLabelMat) this.cLabelMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.cLabelMat.map = this.cAtlas.tex; this.cLabelMat.needsUpdate = true;
    // Lückenmaske (R, G, B = drei Größen)
    const MN = 1024, mask = new Uint8Array(MN * MN * 4), mk = MN / WORLD;
    const grp = new THREE.Group(), meshes = [];
    const hAt = (x, z) => th(G, clamp(x, 0, WORLD), clamp(z, 0, WORLD));
    SETS.forEach((S, si) => {
      const grid = new Map(), GS = S.min, pos = [], uv = [], idx = [];
      const free = (x, z) => { const i = Math.floor(x / GS), j = Math.floor(z / GS); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of grid.get(a * 9999 + b) || []) if (Math.hypot(q[0] - x, q[1] - z) < S.min) return false; return true; };
      const step = Math.max(1, Math.round(S.min / CELL / 2));
      for (const L of levels) {
        if (L % S.every) continue;
        for (let j = 2; j < HN - 2; j += step) for (let i = 2; i < HN - 3; i++) {
          const a = H[j * HN + i], b = H[j * HN + i + 1];
          if ((a < L) === (b < L)) continue;
          const x = (i + (L - a) / (b - a)) * CELL, z = j * CELL;
          if (x < PLAY_MIN * 0.5 || z < PLAY_MIN * 0.5 || x > WORLD - PLAY_MIN * 0.5 || z > WORLD - PLAY_MIN * 0.5 || !free(x, z)) continue;
          // Richtung bergauf und entlang der Linie
          const e = 12, gx = hAt(x + e, z) - hAt(x - e, z), gz = hAt(x, z + e) - hAt(x, z - e), gl = Math.hypot(gx, gz);
          if (gl < 0.4 || gl / (2 * e) > 1.3) continue;
          const ux = gx / gl, uz = gz / gl, rx = -uz, rz = ux; // uz/ux bergauf, (rx, rz) Leserichtung
          const C = this.cAtlas.cell[L], h = S.h, w = h * C.ratio;
          // die Linie muss gerade genug durch das Feld laufen
          if (Math.abs(hAt(x + rx * w / 2, z + rz * w / 2) - L) > h * 0.7 || Math.abs(hAt(x - rx * w / 2, z - rz * w / 2) - L) > h * 0.7) continue;
          { const k = Math.floor(x / GS) * 9999 + Math.floor(z / GS); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z]); }
          // flaches Gitter auf dem Gelände (8 × 2 Felder)
          const NU = 8, NV = 2, base = pos.length / 3;
          for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) {
            const lu = (u / NU - 0.5) * w, lv = (v / NV - 0.5) * h, px = x + rx * lu + ux * lv, pz = z + rz * lu + uz * lv;
            pos.push(px, hAt(px, pz) + 0.6, pz); uv.push(lerp(C.u0, C.u1, u / NU), lerp(C.v0, C.v1, v / NV));
          }
          for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const q = base + v * (NU + 1) + u; idx.push(q, q + 1, q + NU + 2, q, q + NU + 2, q + NU + 1); }
          // Maske: Rechteck etwas breiter als die Zahl
          const mw = w / 2 + h * 0.35, mh = h * 0.42, R = Math.hypot(mw, mh);
          for (let mz = Math.floor((z - R) * mk); mz <= Math.ceil((z + R) * mk); mz++) for (let mx = Math.floor((x - R) * mk); mx <= Math.ceil((x + R) * mk); mx++) {
            if (mx < 0 || mz < 0 || mx >= MN || mz >= MN) continue;
            const dx = (mx + 0.5) / mk - x, dz = (mz + 0.5) / mk - z;
            if (Math.abs(dx * rx + dz * rz) <= mw && Math.abs(dx * ux + dz * uz) <= mh) mask[(mz * MN + mx) * 4 + si] = 255;
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      g.computeBoundingSphere();
      const me = new THREE.Mesh(g, this.cLabelMat); me.renderOrder = 3; me.visible = false;
      grp.add(me); meshes.push(me);
    });
    const mt = this.contourU.uCMask.value;
    if (mt.image.width === MN) { mt.image.data.set(mask); mt.needsUpdate = true; }
    else { const t = new THREE.DataTexture(mask, MN, MN, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.contourU.uCMask.value = t; mt.dispose(); }
    grp.visible = !!this.plan; grp.userData.meshes = meshes;
    this.contourLabels = grp; this.root.add(grp);
    this.cSet = -1;
    this.sizeContourLabels();
  },
  // je nach Zoom die passende Größe zeigen (und ihre Lücken in den Linien)
  sizeContourLabels() {
    const g = this.contourLabels; if (!g || !g.visible) return;
    const d = this.cam.dist, si = d < 1400 ? 0 : d < 3400 ? 1 : 2;
    if (si === this.cSet) return;
    this.cSet = si;
    g.userData.meshes.forEach((m, i) => { m.visible = i === si; });
    this.contourU.uCSet.value.set(si === 0 ? 1 : 0, si === 1 ? 1 : 0, si === 2 ? 1 : 0);
  },
  hatchPattern(x) {
    if (!this.hatchC) {
      const c = document.createElement('canvas'); c.width = c.height = 12;
      const h = c.getContext('2d'); h.strokeStyle = 'rgba(40,50,70,0.32)'; h.lineWidth = 1.2;
      h.beginPath(); h.moveTo(-2, 14); h.lineTo(14, -2); h.moveTo(-2, 2); h.lineTo(2, -2); h.moveTo(10, 14); h.lineTo(14, 10); h.stroke();
      this.hatchC = c;
    }
    const pat = x.createPattern(this.hatchC, 'repeat');
    pat.setTransform(new DOMMatrix().scale(TEX / 2048));
    return pat;
  },
  // Spuren im Tiefschnee
  // Kennzahl dessen, was drawTracks zeichnet (je befahrener Linie Lage und Zahl der Spuren): Am neuen Tag wird die
  // Bodentextur nur neu gemalt, wenn sie sich geändert hat – im Sommer und ohne Tiefschneefahrer also nie. Das
  // Neumalen samt Hochladen der bis zu 4096² Bildpunkte kostet einen spürbaren Ruckler.
  trackSig() {
    const G = this.G;
    if (!G || G.season !== 'winter' || !G.nav || !G.nav.free) return '';
    let s = '';
    for (const lines of G.nav.free.values()) for (const L of lines) if (L.used) s += Math.min(4, 1 + Math.floor(L.used / 6)) + ':' + L.pts.length + ':' + Math.round(L.pts[0].x) + ':' + Math.round(L.pts[0].z) + ';';
    return s;
  },
  drawTracks() {
    const G = this.G, x = this.splatCtx, k = TEX / WORLD;
    this.tracksSig = this.trackSig();
    if (G.season !== 'winter' || !G.nav || !G.nav.free) return;
    for (const lines of G.nav.free.values()) for (const L of lines) {
      if (!L.used) continue;
      const n = Math.min(4, 1 + Math.floor(L.used / 6));
      for (let j = 0; j < n; j++) {
        x.strokeStyle = 'rgba(160,174,200,0.6)'; x.lineWidth = 2.4 * k;
        x.beginPath();
        L.pts.forEach((q, i) => {
          const a = L.pts[Math.max(0, i - 1)], b = L.pts[Math.min(L.pts.length - 1, i + 1)], dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          const off = Math.sin(i * 1.7 + j * 2.1) * 4 + (j - n / 2) * 5;
          const px = q.x - (b.z - a.z) / dl * off, pz = q.z + (b.x - a.x) / dl * off;
          if (i) x.lineTo(px * k, pz * k); else x.moveTo(px * k, pz * k);
        });
        x.stroke();
      }
    }
  },
  setOverlay(o) {
    if (this.overlay === o) return;
    this.overlay = o; if (this.terrU) this.terrU.uRockOn.value = o ? 0 : 1;
    this.showTrees();
    this.renderSplat(); this.syncFood();
  },
  // Bäume und Felsbrocken verdecken in der Planungsansicht die Höhenlinien und in der Gastro-Ansicht die Strecken
  showTrees() {
    const on = !this.plan && this.overlay !== 'food';
    if (this.treeGroup) this.treeGroup.visible = on;
    if (this.rocksMesh) this.rocksMesh.visible = on;
  },
  // ---------- Gastro-Ansicht: breite Bänder auf allen Strecken, gefärbt nach dem Weg zum nächsten freien Tisch (foodCover) ----------
  // Violett ist hell gestrichelt und Rot dunkel, damit die Stufen auch ohne Farbensehen zu unterscheiden sind.
  FOOD_COL: [[0.2, 0.72, 0.36], [1, 0.78, 0.05], [0.5, 0.33, 0.95], [0.95, 0.2, 0.16]],
  FOOD_COL2: [null, null, [0.9, 0.85, 1], [0.42, 0.04, 0.04]],
  // Breite nach Kameraabstand: aus der Ferne breiter als die Piste, sonst wären die Bänder auf dem Handy kaum zu sehen
  foodTier() { const d = this.cam.dist; return d < 1300 ? 0 : d < 2600 ? 1 : d < 5000 ? 2 : 3; },
  // jede halbe Sekunde (und sofort nach dem Umschalten): hat sich Wegenetz, Auslastung, Bandbreite oder Bauplatz geändert?
  syncFood() {
    const G = this.G, on = this.overlay === 'food' && G && G.nav && this.terrainGeo;
    if (!on) { if (this.foodMesh) { this.drop(this.foodMesh); this.foodMesh = null; } return; }
    const C = foodCover(G, this.foodPv ? this.foodPv.skip : null), tier = this.foodTier(), pv = this.foodPv && this.foodPv.res, P = pv && pv.base === C ? pv : C;
    if (!this.foodMesh || this.foodMesh.userData.nav !== C.nav || this.foodMesh.userData.tier !== tier || this.foodMesh.userData.n !== C.paths.length) this.buildFood(C, tier);
    if (this.foodMesh && this.foodMesh.userData.shown !== P) this.colorFood(P);
  },
  // Bauvorschau: { res: Ergebnis von foodPreview, skip: versetzter Betrieb } oder null
  previewFood(pv) { this.foodPv = pv; this.syncFood(); },
  buildFood(C, tier) {
    if (this.foodMesh) { this.drop(this.foodMesh); this.foodMesh = null; }
    const pos = [], idx = [], rows = [], CC = 5, lift = [0.5, 1.2, 2.5, 4][tier];
    for (const { p } of C.paths) {
      const pts = p.pts, W = tier ? Math.max(p.width + 8, [0, 34, 60, 100][tier]) : Math.max(p.width - 3, 8), first = pos.length / 3 / CC;
      for (let k = 0; k < pts.length; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
        for (let c = 0; c < CC; c++) { const o = (c / (CC - 1) - 0.5) * W, x = pts[k].x + nx * o, z = pts[k].z + nz * o; pos.push(x, this.walkH(x, z) + lift, z); }
        if (k) for (let c = 0; c < CC - 1; c++) { const q = (first + k - 1) * CC + c; idx.push(q, q + CC, q + 1, q + 1, q + CC, q + CC + 1); }
      }
      rows.push([first, pts.length, W]);
    }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    if (!this.foodMat) this.foodMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, fog: false, toneMapped: false });
    const m = new THREE.Mesh(g, this.foodMat);
    m.renderOrder = 3; m.userData = { nav: C.nav, tier, n: C.paths.length, rows, CC };
    this.foodMesh = m; this.root.add(m);
  },
  colorFood(P) {
    const u = this.foodMesh.userData, col = this.foodMesh.geometry.attributes.color, A = col.array, tmp = this.foodTmp || (this.foodTmp = new THREE.Color());
    if (!this.foodLin) this.foodLin = [this.FOOD_COL, this.FOOD_COL2].map((l) => l.map((c) => c && tmp.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace).toArray()));
    P.paths.forEach(({ cls }, q) => {
      const [first, n, W] = u.rows[q], dash = Math.max(2, Math.round(W * 0.8 / 10));
      for (let k = 0; k < n; k++) {
        const c2 = this.foodLin[1][cls[k]], c = c2 && Math.floor(k / dash) % 2 ? c2 : this.foodLin[0][cls[k]];
        for (let i = (first + k) * u.CC, e = i + u.CC; i < e; i++) { A[i * 3] = c[0]; A[i * 3 + 1] = c[1]; A[i * 3 + 2] = c[2]; }
      }
    });
    col.needsUpdate = true; u.shown = P;
  },

  // ---------- Wald ----------
  // Fernbild eines Baums (zwei gekreuzte Flächen mit gemalter Silhouette)
  // Fernbilder der drei Baumarten, aus den 3D-Modellen gerendert (Farbe samt Kronen-Schattierung; ein zweites Bild mit
  // dem Schnee-Anteil). Atlas: 2 × TREE_KINDS Felder à 128 × 256 Pixel nebeneinander (erst die Arten, dann ihre Füllbäume,
  // makeTreeFill), Rahmen IMP_W × IMP_H Meter.
  treeImpostor(winter) {
    const key = 'imp2' + (winter ? 'w' : 's');
    if (this.modelCache[key]) return this.modelCache[key];
    const NS = TREE_KINDS * 2, SW = 128, SH = 256, W = SW * NS, R = this.renderer;
    const rt = new THREE.WebGLRenderTarget(W, SH, { depthBuffer: true });
    // leicht von oben (wie man im Spiel meist auf den Wald schaut): sonst sieht das Fernbild kaum Zweig-Oberseiten und
    // damit kaum Schnee; die Höhe wird so gestreckt, dass der Baum den Rahmen füllt
    const tilt = 0.38, cam = new THREE.OrthographicCamera(-IMP_W / 2, IMP_W / 2, IMP_H * Math.cos(tilt) + 1.2, -IMP_W / 2 * Math.sin(tilt) - 0.4, -50, 50);
    cam.rotation.x = -tilt; cam.updateMatrixWorld();
    const mat = this.impMat();
    const scene = new THREE.Scene(), out = [];
    const prevRT = R.getRenderTarget(), prevClear = R.getClearColor(new THREE.Color()), prevA = R.getClearAlpha(), prevAuto = R.autoClear;
    R.setClearColor(0x000000, 0); R.autoClear = false;
    for (const mode of [0, 1]) {
      mat.uniforms.uMode.value = mode;
      rt.viewport.set(0, 0, W, SH); rt.scissorTest = false; R.setRenderTarget(rt); R.clear();
      for (let k = 0; k < NS; k++) {
        const mesh = new THREE.Mesh(this.treeGeo[(k < TREE_KINDS ? '' : 'f') + (k % TREE_KINDS) + (winter ? 'w' : 's')], mat); scene.add(mesh);
        rt.viewport.set(k * SW, 0, SW, SH); rt.scissor.set(k * SW, 0, SW, SH); rt.scissorTest = true; R.setRenderTarget(rt);
        R.render(scene, cam); scene.remove(mesh);
      }
      const px = new Uint8Array(W * SH * 4); R.readRenderTargetPixels(rt, 0, 0, W, SH, px); out.push(px);
    }
    R.setRenderTarget(prevRT); R.setClearColor(prevClear, prevA); R.autoClear = prevAuto;
    rt.dispose();
    // Schnee-Anteil nur, wo der Baum deckt (Alpha aus dem Farbbild)
    for (let i = 3; i < out[1].length; i += 4) out[1][i] = out[0][i];
    // mittlere Kronenfarbe je Feld, linear: daraus mischt buildTrees die Farbe des Waldteppichs aus der Ferne (uForestCol)
    const means = [];
    for (let kk = 0; kk < NS; kk++) {
      const mean = [0, 0, 0]; let mn = 0;
      for (let y = 0; y < SH; y++) for (let x = kk * SW; x < (kk + 1) * SW; x++) { const o = (y * W + x) * 4; if (out[0][o + 3] < 128) continue; for (let c = 0; c < 3; c++) mean[c] += (out[0][o + c] / 255) ** 2.2; mn++; }
      means.push(new THREE.Color(mean[0] / (mn || 1), mean[1] / (mn || 1), mean[2] / (mn || 1)));
    }
    const tex = this.impostorTexture(out[0], W, SH), snow = this.impostorTexture(out[1], W, SH, true);
    const g1 = new THREE.PlaneGeometry(IMP_W, IMP_H); g1.translate(0, IMP_H / 2, 0);
    const g2 = g1.clone(); g2.rotateY(Math.PI / 2);
    const pos = [...g1.attributes.position.array, ...g2.attributes.position.array], uv = [...g1.attributes.uv.array, ...g2.attributes.uv.array];
    const ix = [...g1.index.array, ...Array.from(g2.index.array, (v) => v + 4)];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    // Normalen nach oben: alle Fernbäume gleich hell wie ein Baum von oben (sonst sind die zwei Flächen verschieden hell)
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0).flatMap(() => [0, 1, 0]), 3));
    g.shared = true;
    const m = { geo: g, mat: new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }), snow, means };
    this.modelCache[key] = m;
    return m;
  },
  impMat() {
    return this._impMat || (this._impMat = new THREE.ShaderMaterial({
      uniforms: { uMode: { value: 0 } }, side: THREE.DoubleSide,
      vertexShader: 'attribute float aSnow; attribute vec3 color; varying vec3 vC; varying float vS; void main(){ vC = color; vS = aSnow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uMode; varying vec3 vC; varying float vS; void main(){ gl_FragColor = uMode > 0.5 ? vec4(vS, vS, vS, 1.0) : vec4(pow(vC, vec3(1.0 / 2.2)), 1.0); }',
    }));
  },
  // Textur mit eigenen Mipmaps: Farbe nur aus sichtbaren Pixeln mitteln (sonst wird der Baum in der Ferne hell und
  // verwaschen) und Alpha je Stufe so skalieren, dass bei alphaTest 0.5 die gleiche Fläche deckend bleibt wie in voller
  // Auflösung (sonst schrumpfen ferne Bäume zu dünnen Strichen). Die Zeilen kommen aus readPixels (unten zuerst).
  impostorTexture(lv0, w, h, linear) {
    const cover = (a, n, sc) => { let c = 0; for (let i = 3; i < a.length; i += 4) if (a[i] * sc >= 127.5) c++; return c / n; };
    const fill = (a) => { // Farbe transparenter Pixel = mittlere Farbe
      let r = 0, gg = 0, b = 0, wt = 0;
      for (let i = 0; i < a.length; i += 4) { const al = a[i + 3]; r += a[i] * al; gg += a[i + 1] * al; b += a[i + 2] * al; wt += al; }
      wt = wt || 1;
      for (let i = 0; i < a.length; i += 4) if (a[i + 3] < 8) { a[i] = r / wt; a[i + 1] = gg / wt; a[i + 2] = b / wt; }
    };
    fill(lv0);
    const target = cover(lv0, w * h, 1), mips = [{ data: lv0, width: w, height: h }];
    let sw = w, shh = h, acc = Float32Array.from(lv0);
    while (sw > 1 || shh > 1) {
      const nw = Math.max(1, sw >> 1), nh = Math.max(1, shh >> 1), fx = sw / nw, fy = shh / nh;
      const nacc = new Float32Array(nw * nh * 4);
      for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) {
        let r = 0, gg = 0, b = 0, al = 0;
        for (let v2 = 0; v2 < fy; v2++) for (let u2 = 0; u2 < fx; u2++) {
          const o = ((j * fy + v2) * sw + i * fx + u2) * 4, a = acc[o + 3];
          r += acc[o] * a; gg += acc[o + 1] * a; b += acc[o + 2] * a; al += a;
        }
        const o = (j * nw + i) * 4, n = fx * fy;
        if (al > 0) { nacc[o] = r / al; nacc[o + 1] = gg / al; nacc[o + 2] = b / al; }
        nacc[o + 3] = al / n;
      }
      const o2 = new Uint8Array(nacc.length);
      for (let i = 0; i < nacc.length; i++) o2[i] = Math.min(255, Math.round(nacc[i]));
      let lo = 1, hi = 8;
      for (let it = 0; it < 14; it++) { const mid = (lo + hi) / 2; if (cover(o2, nw * nh, mid) < target) lo = mid; else hi = mid; }
      for (let i = 3; i < o2.length; i += 4) o2[i] = Math.min(255, Math.round(o2[i] * hi));
      fill(o2);
      mips.push({ data: o2, width: nw, height: nh });
      acc = nacc; sw = nw; shh = nh;
    }
    const tex = new THREE.DataTexture(lv0, w, h, THREE.RGBAFormat);
    tex.mipmaps = mips; tex.generateMipmaps = false;
    if (!linear) tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    return tex;
  },
  buildTrees() {
    const G = this.G, Q = this.Q;
    if (!this.treeGeo) {
      this.treeGeo = {};
      for (let k = 0; k < TREE_KINDS; k++) for (const w of [true, false]) {
        const g = (this.treeGeo[k + (w ? 'w' : 's')] = makeTree(k, w)); g.shared = true;
        const f = (this.treeGeo['f' + k + (w ? 'w' : 's')] = makeTreeFill(k, w)); f.shared = true;
      }
      for (const w of [true, false]) { const g = (this.treeGeo['bush' + (w ? 'w' : 's')] = makeBush(w)); g.shared = true; }
      if (!this.isMobile()) for (const w of [true, false]) { const g = (this.treeGeo['o' + (w ? 'w' : 's')] = makeTreeOrt(w)); g.shared = true; }
      this.treeGeo.boulder = makeRock(); this.treeGeo.boulder.shared = true;
      this.treeGeo.shrub = makeShrub(); this.treeGeo.shrub.shared = true;
      for (const k in this.treeGeo) this.teilen(this.treeGeo[k]);
    }
    if (this.treeGroup) { this.root.remove(this.treeGroup); for (const r of [...(this.treeRegions || []), ...(this.fillRegs || []).map((f) => f.mesh).filter(Boolean)]) r.geometry.dispose(); this.treeGroup.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }
    this.treeGroup = new THREE.Group(); this.treeGroup.visible = !this.plan && this.overlay !== 'food';
    this.treeChunks = []; this.treeRegions = [];
    this.root.add(this.treeGroup);
    const CS = TREE_CHUNK, cn = Math.ceil(WORLD / CS), RS = 4, rn = Math.ceil(cn / RS);
    const buckets = Array.from({ length: cn * cn }, () => []);
    for (let k = 0; k < G.treeCount; k++) {
      if (!G.treeAlive[k]) continue;
      if (Q.trees < 1 && ((k * 2654435761) >>> 0) / 4294967296 > Q.trees) continue;
      const i = Math.min(cn - 1, Math.floor(G.trees[k * 4] / CS)), j = Math.min(cn - 1, Math.floor(G.trees[k * 4 + 1] / CS));
      buckets[j * cn + i].push(k);
    }
    const winter = G.season === 'winter', N0 = G.treeCount, OB = CURMAP && CURMAP.gruen; // OB: Bäume der Orte nach dem Luftbild (boden.js), nur gezeichnet, Nummern ab N0
    const imp = this.treeImpostor(winter);
    this.snowKey = null; // Schnee auf den Bäumen setzt updateSnowState
    // Tabelle „Chunk zeigt 3D-Bäume“ für den Impostor-Shader
    // (dieselben Uniform-Objekte behalten: das Impostor-Material hält sie nach dem Kompilieren fest)
    if (!this.treeU) this.treeU = { uNearTex: { value: null }, uChunkN: { value: 0 } };
    if (this.treeU.uChunkN.value !== cn) {
      const t = new THREE.DataTexture(new Uint8Array(cn * cn * 4), cn, cn, THREE.RGBAFormat); t.needsUpdate = true;
      if (this.treeU.uNearTex.value) this.treeU.uNearTex.value.dispose();
      this.treeU.uNearTex.value = t; this.treeU.uChunkN.value = cn;
    }
    this.treeNear = this.treeU.uNearTex.value.image.data; this.treeNear.fill(0); this.treeU.uNearTex.value.needsUpdate = true;
    if (!this.impSnowU) this.impSnowU = { value: null };
    this.impSnowU.value = imp.snow;
    this.snowKey = null;
    this.patchImpostor(imp.mat);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
    // Farbinseln im Kronendach (Gruppen gleicher Art und gleichen Alters): gelbgrün, mittel, dunkel über rund 80 m, ±12 %
    // je Kanal. Gilt für alle Bäume samt Fernbildern (Instanzfarbe), damit nah und fern zusammenpassen.
    const tnz = makeNoise(G.seed + 909);
    const tone = (x, z) => {
      const t = clamp((tnz.fbm(x / 80, z / 80, 2) - 0.5) * 3.5, -1, 1), a = Math.abs(t);
      if (t > 0) c.setRGB(c.r * (1 + 0.12 * a), c.g * (1 + 0.09 * a), c.b * (1 - 0.12 * a));
      else c.setRGB(c.r * (1 - 0.12 * a), c.g * (1 - 0.08 * a), c.b * (1 - 0.06 * a));
    };
    // Baumarten: Fichte; Zirbe hoch oben; Lärche in mittleren Lagen (Farbe und Form stecken in der Geometrie)
    const regions = Array.from({ length: rn * rn }, () => []);
    // Laubbäume unterhalb leafAlt() in Gruppen (Rauschen über rund 140 m), nach oben seltener: Mischwald. Die Art wird nur
    // zum Zeichnen bestimmt, gefällte Bäume in Spielständen bleiben dieselben.
    const LA = leafAlt(), lnz = makeNoise(G.seed + 707), KRONE = 3.3; // KRONE: Radius der untersten Äste von Fichte und Lärche
    const kindOf = (k) => {
      if (k >= N0) return OB.art[k - N0];
      const x = G.trees[k * 4], z = G.trees[k * 4 + 1], y = th(G, x, z), vr = G.trees[k * 4 + 3];
      if (y < LA && lnz.n2(x / 140, z / 140) * 0.8 + hash01(k, 3, 5) * 0.2 < clamp((LA - y) / 250, 0, 1) * 0.75) return 3;
      const a = y > 1750 ? (vr < 2 ? 1 : 0) : y > 1250 && vr === 3 ? 2 : 0;
      // am Waldweg keine Fichte oder Lärche, deren Äste fast bis zum Boden in den Weg hingen: ein Laubbaum, weiter oben eine Zirbe
      if (a !== 1 && CURMAP && Maps.ragtInWeg(CURMAP, x, z, KRONE * G.trees[k * 4 + 2])) return y < LA ? 3 : 1;
      return a;
    };
    const place = (k) => {
      if (k >= N0) { this.ortBaum(k - N0, v, s, e, c); q.setFromEuler(e); m.compose(v, q, s); return; }
      const x = G.trees[k * 4], z = G.trees[k * 4 + 1], sc = G.trees[k * 4 + 2], vr = G.trees[k * 4 + 3];
      const y = th(G, x, z);
      e.set(0, (k * 2.39) % 6.28, 0); q.setFromEuler(e);
      const ws = 0.9 + vr * 0.05 + (((k * 2246822519) >>> 0) % 100) / 1000, hs = 0.85 + vr * 0.1;
      v.set(x, y - 0.3, z); s.set(sc * ws, sc * hs, sc * ws);
      m.compose(v, q, s);
      const jit = 0.9 + ((k * 7919) % 100) / 500, hue = (((k * 104729) >>> 0) % 100) / 100 - 0.5;
      c.setRGB(Math.min(1.25, jit * (1 + hue * 0.08)), Math.min(1.25, jit), Math.min(1.25, jit * (1 - hue * 0.06)));
      tone(x, z);
    };
    // Begleitbäume: jeder Baum steht als Gruppe mit zwei bis drei weiteren derselben Art in etwas anderer Größe. Sie sind nur
    // gezeichnet (kein Spielobjekt), werfen keinen Schatten, erscheinen nur in den nächsten Chunks (updateTreeLod), auf „Niedrig“ nie.
    // Füllbäume (Index ab Q.comp, Anzahl fillN): im Quadrat ±15 m (Fantasieberg ±11 m) um den Baum, nur wo die Walddichte
    // hoch genug ist – der Wald schließt sich, der Rand franst aus, einzelne Bäume auf der Wiese bleiben einzeln. Eigenes
    // sparsames Modell (makeTreeFill); aus der Ferne eigene Fernbilder je Region (fillMake), aus der Nähe mit den Begleitbäumen.
    // Keine an Pisten und Wegen, an gerodeten Stellen (gefällte Bäume, Gebäude, Lifte und Stationen), vor Felswänden, im
    // Wasser, im Ort oder auf Straßen. Die Baumliste der Spielstände bleibt unberührt.
    this.treePathSig = this.pathSig();
    const blocked = new Set(), BK = 6, FILL = this.fillN(), FR = CURMAP ? 15 : 11;
    const mark = (x, z, r) => { const n = Math.ceil(r / BK), pi = Math.floor(x / BK), pj = Math.floor(z / BK); for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) blocked.add((pj + dj) * 8192 + pi + di); };
    if (Q.comp || OB) {
      for (const p of G.paths) { const rr = (p.width || 10) / 2 + 3; for (const pt of p.pts) mark(pt.x, pt.z, rr); }
      for (const b of G.buildings) { const d = BUILDINGS[b.type]; if (d) mark(b.x, b.z, Math.hypot(d.w || 10, d.d || 10) / 2 + 4); }
      for (const l of G.lifts) if (l.a && l.b) {
        mark(l.a.x, l.a.z, 22); mark(l.b.x, l.b.z, 22);
        const n = Math.ceil(Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) / 4);
        for (let i = 1; i < n; i++) mark(l.a.x + (l.b.x - l.a.x) * i / n, l.a.z + (l.b.z - l.a.z) * i / n, 9);
      }
    }
    const frei = new Set(blocked); this.ortFrei = (x, z) => !frei.has(Math.floor(z / BK) * 8192 + Math.floor(x / BK)); this.gruenVer = (this.gruenVer || 0) + 1; this.kleinMarken(mark);
    const tg = G.treeGrid, Cl = CURMAP && CURMAP.cl;
    const fdat = this.forestTex ? this.forestTex.image.data : null, FN = fdat ? this.forestTex.image.width : 0;
    const denAt = (x, z) => (fdat && x >= 0 && z >= 0 && x < WORLD && z < WORLD ? fdat[(Math.floor(z / WORLD * FN) * FN + Math.floor(x / WORLD * FN)) * 2] : 0);
    if (OB) for (let o = 0; o < OB.n; o++) {
      const x = OB.x[o], z = OB.z[o]; if ((Q.trees < 1 && ((o * 2654435761) >>> 0) / 4294967296 > Q.trees) || denAt(x, z) > 90 || gartenHier(x, z) || blocked.has(Math.floor(z / BK) * 8192 + Math.floor(x / BK))) continue;
      buckets[Math.min(cn - 1, Math.floor(z / CS)) * cn + Math.min(cn - 1, Math.floor(x / CS))].push(N0 + o);
    }
    const compAt = (k, i) => {
      if (k >= N0) return false; // Ortsbäume stehen einzeln
      const fill = i >= Q.comp, sc = G.trees[k * 4 + 2];
      let x, z;
      if (fill) {
        x = G.trees[k * 4] + (hash01(k, i, 11) - 0.5) * 2 * FR; z = G.trees[k * 4 + 1] + (hash01(k, i, 12) - 0.5) * 2 * FR;
        if (denAt(x, z) < 60 + hash01(k, i, 17) * 50) return false;
      } else {
        const a = hash01(k, i, 11) * 6.283, d = 2.6 + hash01(k, i, 12) * 3.6;
        x = G.trees[k * 4] + Math.cos(a) * d; z = G.trees[k * 4 + 1] + Math.sin(a) * d;
      }
      if (x < 0 || z < 0 || x >= WORLD || z >= WORLD || blocked.has(Math.floor(z / BK) * 8192 + Math.floor(x / BK))) return false;
      const i0 = Math.max(0, Math.floor((x - 8) / tg.CS)), i1 = Math.min(tg.cn - 1, Math.floor((x + 8) / tg.CS)), j0 = Math.max(0, Math.floor((z - 8) / tg.CS)), j1 = Math.min(tg.cn - 1, Math.floor((z + 8) / tg.CS));
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) for (const t of tg.cells[j * tg.cn + ii]) if (!G.treeAlive[t] && Math.hypot(G.trees[t * 4] - x, G.trees[t * 4 + 1] - z) < 8) return false;
      if (inLake(x, z, 4) || (CURMAP ? Maps.onRoad(CURMAP, x, z, 3) || Maps.onTrack(CURMAP, x, z, 2) || Maps.maskAt(CURMAP, CURMAP.built, x, z) : inVillage(x, z))) return false;
      if (CURMAP && Maps.aufAsphalt(CURMAP, x, z)) return false;
      // direkt vor einer Felswand stünde der Baum in der Wand (wie genTreesReal)
      if (CURMAP && CURMAP.fels && (felsSteil(x, z) > FELS_KAHL || waldFrei(CURMAP.id, x, z))) return false;
      if (Cl) { const sd = Maps.cliffSide(Cl, x, z); if (sd >= 0 && sd < 7 && cliffAdd(x, z, true) > 3) return false; }
      const s2 = sc * (fill ? 0.8 + hash01(k, i, 13) * 0.55 : 0.55 + hash01(k, i, 13) * 0.5), jit = 0.85 + hash01(k, i, 16) * 0.3;
      if (CURMAP && Maps.ragtInWeg(CURMAP, x, z, KRONE * s2)) { const a = kindOf(k); if (a === 0 || a === 2) return false; }
      e.set(0, hash01(k, i, 14) * 6.283, 0); q.setFromEuler(e);
      v.set(x, th(G, x, z) - 0.3, z); s.set(s2, s2 * (0.9 + hash01(k, i, 15) * 0.25), s2);
      m.compose(v, q, s); c.setRGB(jit, jit * 1.03, jit * 0.97); tone(x, z);
      return true;
    };
    // Kleinbewuchs nur aus der Nähe (mit den Begleitbäumen): Latschen im Gürtel um die Baumgrenze außerhalb des Waldes,
    // Felsblöcke auf Schutt unter Wänden. Auf einem 12-m-Raster je Chunk, Lage aus dem Rauschen, dieselben Sperren wie oben.
    let TL = -1e9;
    if (Q.comp) {
      const hs = [];
      for (let k = 0; k < G.treeCount; k += Math.max(1, Math.floor(G.treeCount / 4000))) if (G.treeAlive[k]) hs.push(th(G, G.trees[k * 4], G.trees[k * 4 + 1]));
      hs.sort((a, b) => a - b);
      // Baumgrenze = die höchsten 3 % der Bäume; nur im Hochgebirge (deutlich über dem Tal)
      if (hs.length > 50) { const t = hs[Math.floor(hs.length * 0.97)]; if (t > (CURMAP ? CURMAP.town.y : BASE_ALT) + 450) TL = t; }
      if (!this.scrF || this.scrF.G !== G) this.scrF = { G, f: this.screeField() };
    }
    const snz = makeNoise(G.seed + 808), SG = 12;
    // Netze der Nahstufe je Chunk: 0…3 Begleitbäume, 4…7 Füllbäume, dann Latschen, Felsblöcke, Laubbüsche
    const K_BUSH = TREE_KINDS * 2, K_ROCK = K_BUSH + 1, K_SHRUB = K_BUSH + 2, K_RIVER = TREE_KINDS + 3, NK = K_BUSH + 3;
    // Ufergehölz an Talflüssen: Stützpunkte alle 8–14 m je Chunk (x, z, Normale, halbe Breite), Bäume 3–10 m neben dem Ufer
    const CS0 = TREE_CHUNK, cn0 = Math.ceil(WORLD / CS0), riverAt = new Map();
    if (Q.comp && CURMAP && CURMAP.rivers) for (const [pts, w] of this.riverParts().valley) {
      let t = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const x0 = pts[i][0], z0 = pts[i][1], L = Math.hypot(pts[i + 1][0] - x0, pts[i + 1][1] - z0); if (L < 0.1) continue;
        const dx = (pts[i + 1][0] - x0) / L, dz = (pts[i + 1][1] - z0) / L;
        for (; t < L; t += 8 + hash01(Math.round(x0 + dx * t), Math.round(z0 + dz * t), 41) * 6) {
          const x = x0 + dx * t, z = z0 + dz * t, ci = Math.floor(x / CS0), cj = Math.floor(z / CS0);
          if (ci < 0 || cj < 0 || ci >= cn0 || cj >= cn0) continue;
          const key = cj * cn0 + ci; let a = riverAt.get(key); if (!a) riverAt.set(key, (a = []));
          a.push(x, z, -dz, dx, w / 2);
        }
        t -= L;
      }
    }
    const cliffAt = Q.comp && CURMAP && (CURMAP.cl || CURMAP.fels) ? this.cliffSpots : null;
    const smallAt = (ch, push) => {
      const x0 = ch.x - TREE_CHUNK / 2, z0 = ch.z - TREE_CHUNK / 2, F = this.scrF && this.scrF.f;
      for (let gj = 0; gj < TREE_CHUNK / SG; gj++) for (let gi = 0; gi < TREE_CHUNK / SG; gi++) {
        const x = x0 + (gi + hash01(ch.bi, gi * 97 + gj, 21)) * SG, z = z0 + (gj + hash01(ch.bi, gi * 97 + gj, 22)) * SG;
        if (x < PLAY_MIN - 600 || z < 0 || x >= WORLD || z >= WORLD) continue;
        const y = th(G, x, z), n = snz.n2(x / 60, z / 60), hh = hash01(ch.bi, gi * 97 + gj, 23);
        let kind = -1;
        if (F) { // Schutt aus dem Raster der Grundfarben
          const fx = clamp(x / CELL, 0, HN - 1.001), fz = clamp(z / CELL, 0, HN - 1.001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
          const sc = lerp(lerp(F[j * HN + i], F[j * HN + i + 1], tx), lerp(F[(j + 1) * HN + i], F[(j + 1) * HN + i + 1], tx), tz);
          if (sc > 0.2 && hh < sc * 0.55) kind = K_ROCK;
        }
        if (kind < 0 && Math.abs(y - TL) < 150 && n > 0.58 && hh < 0.7 && tslope(G, x, z) < 0.75) kind = K_BUSH;
        // Waldsaum (Sommer): Laubbüsche, wo der Wald ausdünnt, unterhalb der Latschen
        if (kind < 0 && !winter && hh < 0.5) { const dd = denAt(x, z); if (dd > 38 && dd < 85 && (TL < -1e8 || y < TL - 100) && tslope(G, x, z) < 0.8) kind = K_SHRUB; }
        if (kind < 0) continue;
        if (blocked.has(Math.floor(z / BK) * 8192 + Math.floor(x / BK)) || inLake(x, z, 4) || (CURMAP ? Maps.onRoad(CURMAP, x, z, 3) || Maps.onTrack(CURMAP, x, z, 2.5) || Maps.aufAsphalt(CURMAP, x, z) || Maps.maskAt(CURMAP, CURMAP.built, x, z) : inVillage(x, z))) continue;
        if (G.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 30) || G.lifts.some((l) => l.a && (distSeg(x, z, l.a.x, l.a.z, l.b.x, l.b.z)[0] < 12 || Math.hypot(l.a.x - x, l.a.z - z) < 30 || Math.hypot(l.b.x - x, l.b.z - z) < 30))) continue;
        e.set(hh * 3, hash01(ch.bi, gi, 24) * 6.283, 0); q.setFromEuler(e);
        if (kind === K_BUSH) { // Latschen: dichte Gruppe aus drei Büschen (einzelne wirken aus der Ferne wie Punkte)
          for (let b = 0; b < 3; b++) {
            const a = hash01(ch.bi, gi * 97 + gj, 30 + b) * 6.283, d = b ? 2 + hh * 2.5 : 0, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
            if (CURMAP && Maps.ragtInWeg(CURMAP, bx, bz, 2.5)) continue;
            const sz = 1 + hash01(ch.bi, gj, 33 + b) * 0.8; e.set(0, a * 1.7, 0); q.setFromEuler(e);
            v.set(bx, th(G, bx, bz) - 0.2, bz); s.set(sz, sz * (0.8 + n * 0.4), sz); c.setRGB(1 + hh * 0.2, 1.05 + hh * 0.15, 0.95);
            m.compose(v, q, s); push(kind);
          }
          continue;
        } else if (kind === K_SHRUB) {
          const sz = 0.7 + hh * 0.9; e.set(0, hh * 40, 0); q.setFromEuler(e);
          v.set(x, y - 0.2, z); s.set(sz, sz * (0.8 + n * 0.4), sz); c.setRGB(0.95 + n * 0.15, 1, 0.95); tone(x, z);
        } else {
          const sz = 0.5 + hh * 1.6; v.set(x, y - sz * 0.3, z); s.set(sz, sz * 0.7, sz); c.setRGB(1, 1, 1);
        }
        m.compose(v, q, s); push(kind);
      }
      const rv = riverAt.get(ch.bi);
      if (rv) for (let r = 0; r < rv.length; r += 5) {
        const ix = Math.round(rv[r]), iz = Math.round(rv[r + 1]), h1 = hash01(ix, iz, 42), h2 = hash01(ix, iz, 43);
        const off = (rv[r + 4] + 3 + h2 * 7) * (h1 < 0.5 ? -1 : 1), x = rv[r] + rv[r + 2] * off, z = rv[r + 1] + rv[r + 3] * off;
        if (OB && CURMAP.boden.fein.has(Math.floor(z / ORT.kachel) * 256 + Math.floor(x / ORT.kachel))) continue; // dort stehen die echten Uferbäume
        if (x < 0 || z < 0 || x >= WORLD || z >= WORLD || inLake(x, z, 2) || blocked.has(Math.floor(z / BK) * 8192 + Math.floor(x / BK)) || Maps.onRoad(CURMAP, x, z, 3) || Maps.onTrack(CURMAP, x, z, 2) || Maps.maskAt(CURMAP, CURMAP.built, x, z)) continue;
        const shrub = !winter && h2 > 0.6, sz = shrub ? 0.8 + h1 * 0.5 : 0.45 + h2 * 0.35;
        e.set(0, h1 * 40, 0); q.setFromEuler(e);
        v.set(x, th(G, x, z) - 0.3, z); s.set(sz, sz * (0.9 + h1 * 0.2), sz); c.setRGB(0.95 + h2 * 0.1, 1.02, 0.95); tone(x, z);
        m.compose(v, q, s); push(shrub ? K_SHRUB : K_RIVER);
      }
      // Felsbewuchs (buildCliffs): kleine Fichten und Laubbäume (Füllmodelle) in Rinnen und auf Absätzen, im Sommer dazu
      // Gebüsch, am Fuß der Wand vor allem Gebüsch. Im Winter nur die Bäume (kahles Gebüsch fiele an der Wand nicht auf).
      // Nicht das Zirbenmodell: zwei runde Kronen wirken an der Wand wie dunkle Kugeln.
      const cv = cliffAt && cliffAt.get(ch.bi);
      if (cv) for (let r = 0; r < cv.length; r += 5) {
        const x = cv[r], y = cv[r + 1], z = cv[r + 2], h = cv[r + 3], pine = h < (cv[r + 4] ? 0.25 : 0.5);
        if ((winter && !pine) || (CURMAP && Maps.ragtInWeg(CURMAP, x, z, 3)) || blocked.has(Math.floor(z / BK) * 8192 + Math.floor(x / BK))) continue;
        if (pine) {
          const sz = 0.35 + h * 0.9; e.set((h - 0.25) * 0.5, h * 40, 0); q.setFromEuler(e); // leicht schief aus der Wand
          v.set(x, y - 0.3, z); s.set(sz, sz * (0.8 + h * 0.4), sz); c.setRGB(0.9 + h * 0.2, 1, 0.92); tone(x, z);
          m.compose(v, q, s); push(TREE_KINDS + (h < 0.22 || y > LA ? 0 : 3));
        } else for (let b = 0; b < 3; b++) { // Gebüsch als kleine Gruppe (einzeln wirkt es an der Wand wie ein Fleck)
          const a = h * 50 + b * 2.1, d = b ? 1.2 + h * 1.5 : 0, sz = 0.8 + hash01(Math.round(x * 4), b, 67) * 0.7;
          e.set(0, a, 0); q.setFromEuler(e);
          v.set(x + Math.cos(a) * d, y - 0.3 - (b ? 0.6 : 0), z + Math.sin(a) * d); s.set(sz, sz * 0.9, sz); c.setRGB(0.95 + h * 0.2, 1.05, 0.95); tone(x, z);
          m.compose(v, q, s); push(K_SHRUB);
        }
      }
    };
    // 3D-Bäume und Begleitbäume entstehen erst, wenn die Kamera in die Nähe kommt (updateTreeLod), und verschwinden
    // weit weg wieder. Auf großen Karten sind das über 600.000 Bäume in mehr als 10.000 Netzen – alle auf einmal
    // kosteten gut 50 MB und in jedem Bild Rechenzeit, gebraucht wird immer nur ein kleiner Teil.
    const meshOf = (kind, n) => this.schattenIndex(new THREE.InstancedMesh(this.treeGeo[kind + (winter ? 'w' : 's')], this.matTreeV, n));
    this.treeMake = {
      near: (ch) => {
        ch.nears = [];
        const teile = ch.byKind.map((lk, kind) => [kind, lk]); // Laubbäume der Orte haben am Rechner ein feineres Modell (makeTreeOrt)
        if (this.treeGeo.os) { const ort = ch.byKind[3].filter((k) => k >= N0); if (ort.length) { teile[3][1] = ch.byKind[3].filter((k) => k < N0); teile.push(['o', ort]); } }
        teile.forEach(([kind, lk]) => {
          if (!lk.length) return;
          const near = meshOf(kind, lk.length);
          lk.forEach((k, idx) => { place(k); near.setMatrixAt(idx, m); near.setColorAt(idx, c); });
          near.castShadow = Q.treeShadow;
          near.computeBoundingSphere();
          this.treeGroup.add(near); ch.nears.push(near);
          if (kind === 'o') { // dazu dasselbe Feld mit dem einfachen Modell: ortTeilen verteilt die Bäume nach Abstand
            const weit = meshOf(3, lk.length);
            weit.castShadow = near.castShadow; weit.boundingSphere = near.boundingSphere.clone();
            this.treeGroup.add(weit); ch.nears.push(weit);
            ch.ort = { fein: near, weit, m: near.instanceMatrix.array.slice(), c: near.instanceColor.array.slice(), x: 1e9, z: 0, y: 0 };
            weit.setColorAt(0, c); this.ortTeilen(ch.ort);
          }
        });
      },
      comp: (ch) => {
        ch.comps = [];
        const mats = Array.from({ length: NK }, () => []), cols = Array.from({ length: NK }, () => []);
        const push = (kc) => { for (let t = 0; t < 16; t++) mats[kc].push(m.elements[t]); cols[kc].push(c.r, c.g, c.b); };
        ch.byKind.forEach((lk, kc) => { for (const k of lk) for (let i = 0; i < Q.comp + FILL; i++) if (compAt(k, i)) push(i < Q.comp ? kc : kc + TREE_KINDS); });
        smallAt(ch, push);
        const ws = winter ? 'w' : 's';
        for (let kc = 0; kc < NK; kc++) {
          const n = cols[kc].length / 3; if (!n) continue;
          const geo = kc < TREE_KINDS ? this.treeGeo[kc + ws] : kc < K_BUSH ? this.treeGeo['f' + (kc - TREE_KINDS) + ws] : kc === K_BUSH ? this.treeGeo['bush' + ws] : kc === K_ROCK ? this.treeGeo.boulder : this.treeGeo.shrub;
          const cm = this.schattenIndex(new THREE.InstancedMesh(geo, kc === K_ROCK ? this.matTree : this.matTreeV, n));
          cm.instanceMatrix.array.set(mats[kc]); cm.setColorAt(0, c); cm.instanceColor.array.set(cols[kc]);
          cm.castShadow = false; cm.computeBoundingSphere();
          this.treeGroup.add(cm); ch.comps.push(cm);
        }
      },
      free: (ch) => { for (const o of [...(ch.nears || []), ...(ch.comps || [])]) { this.treeGroup.remove(o); o.dispose(); } ch.nears = ch.comps = ch.ort = null; },
    };
    const kindN = new Array(TREE_KINDS).fill(0);
    buckets.forEach((list, bi) => {
      if (!list.length) return;
      const ci = bi % cn, cj = Math.floor(bi / cn), byKind = Array.from({ length: TREE_KINDS }, () => []);
      for (const k of list) { const kd = kindOf(k); byKind[kd].push(k); kindN[kd]++; }
      const reg = regions[Math.floor(cj / RS) * rn + Math.floor(ci / RS)];
      byKind.forEach((lk, kind) => { for (const k of lk) reg.push([k, bi, kind]); });
      this.treeChunks.push({ byKind, nears: null, comps: null, bi, x: (ci + 0.5) * CS, z: (cj + 0.5) * CS, isNear: false, isComp: false });
    });
    // Waldteppich in der mittleren Farbe der Fernbäume nach Anteil der Arten (die zeichnen ihr Bild mal 0,85): Bäume und
    // Boden darunter passen zusammen, auch im Laubwald. Mit Füllbäumen stammt der größte Teil des Kronendachs von ihnen.
    const fc = this.terrU.uForestCol.value.setRGB(0, 0, 0), kSum = kindN.reduce((a, b) => a + b, 0), fw = FILL ? 0.65 : 0;
    const meanOf = (kd) => new THREE.Color().copy(imp.means[kd]).multiplyScalar(1 - fw).add(new THREE.Color().copy(imp.means[kd + TREE_KINDS]).multiplyScalar(fw));
    if (kSum) kindN.forEach((nk, kd) => fc.add(meanOf(kd).multiplyScalar(nk / kSum * 0.85))); else fc.copy(meanOf(0)).multiplyScalar(0.85);
    this.terrU.uFloor.value = FILL ? 0.85 : 0.45; this.terrU.uDicht.value = CURMAP && CURMAP.boden ? 1 : 0;
    // Anteil der Nadelbäume, die Schnee in der Krone halten (Fichte, Zirbe): darunter liegt im Winter weniger Schnee
    this.terrU.uConifer.value = kSum ? (kindN[0] + kindN[1]) / kSum : 1;
    for (const list of regions) {
      if (!list.length) continue;
      const g = imp.geo.clone();
      const chunkAttr = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1), kindAttr = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1);
      g.setAttribute('aChunk', chunkAttr); g.setAttribute('aKind', kindAttr);
      const far = new THREE.InstancedMesh(g, imp.mat, list.length);
      list.forEach(([k, bi, kind], idx) => { place(k); far.setMatrixAt(idx, m); far.setColorAt(idx, c); chunkAttr.array[idx] = bi; kindAttr.array[idx] = kind; });
      far.castShadow = false;
      far.computeBoundingSphere();
      this.treeGroup.add(far); this.treeRegions.push(far);
    }
    // Füllbäume aus der Ferne: je Region (RS × RS Chunks) ein eigenes Netz aus Fernbildern (Atlasfeld der Art + TREE_KINDS).
    // Es entsteht erst, wenn die Region näher als Q.lod × 1,2 liegt, in Zeitscheiben (fillStep), und verschwindet ab
    // Q.lod × 1,6 wieder (Speicher). Fertige Daten bleiben über einen Neuaufbau (gefällte Bäume, neue Piste) erhalten,
    // solange sich in der Region und 25 m um sie herum nichts geändert hat (sig).
    if (this.fillCacheG !== G) { this.fillCache = new Map(); this.fillCacheG = G; }
    this.fillRegs = []; this.fillMake = null; this.fillNext = null;
    if (FILL) {
      const RW = RS * CS, sig = new Uint32Array(rn * rn), mix = (ri, v) => { sig[ri] = Math.imul(sig[ri] ^ (v | 0), 2654435761) >>> 0; };
      const touch = (x, z, r, v) => { // alle Regionen im Umkreis r
        for (let rz = Math.max(0, Math.floor((z - r) / RW)); rz <= Math.min(rn - 1, Math.floor((z + r) / RW)); rz++) for (let rx = Math.max(0, Math.floor((x - r) / RW)); rx <= Math.min(rn - 1, Math.floor((x + r) / RW)); rx++) mix(rz * rn + rx, v);
      };
      for (let k = 0; k < G.treeCount; k++) if (!G.treeAlive[k]) touch(G.trees[k * 4], G.trees[k * 4 + 1], FR + 10, k);
      for (const p of G.paths) for (const pt of p.pts) touch(pt.x, pt.z, (p.width || 10) / 2 + FR + 5, Math.round(pt.x) * 31 + Math.round(pt.z) * 7 + (p.width | 0));
      for (const b of G.buildings) touch(b.x, b.z, 60, Math.round(b.x) * 13 + Math.round(b.z) * 17 + b.type.length);
      for (const l of G.lifts) if (l.a && l.b) for (let i = 0; i <= 20; i++) touch(l.a.x + (l.b.x - l.a.x) * i / 20, l.a.z + (l.b.z - l.a.z) * i / 20, 60, Math.round(l.a.x) + Math.round(l.b.z) * 3);
      const pre = G.season + this.quality + FILL + '/' + Q.comp + '/';
      regions.forEach((list, ri) => {
        if (!list.length) return;
        const key = pre + sig[ri], cached = this.fillCache.get(ri);
        this.fillRegs.push({ ri, list, key, x: Math.min(WORLD, ((ri % rn) + 0.5) * RW), z: Math.min(WORLD, (Math.floor(ri / rn) + 0.5) * RW), half: RW * 0.71, d: Infinity, mesh: null, job: null, data: cached && cached.key === key ? cached.data : null });
      });
      for (const ri of [...this.fillCache.keys()]) if (!this.fillRegs.some((r) => r.ri === ri && r.data)) this.fillCache.delete(ri);
      // eine Region weiterbauen, bis die Zeit um ist; true, wenn sie fertig ist
      this.fillMake = (reg, until) => {
        // je Füllindex ein Fach: erst alle ersten Füllbäume, dann alle zweiten … – so dünnt mesh.count gleichmäßig aus
        // Die Fächer sind typisierte Felder in voller Länge (je Baum höchstens ein Füllbaum je Fach): Vorher sammelten
        // gewöhnliche Listen Zahl für Zahl, und das Zusammenfügen am Ende (bis zu einigen Hunderttausend Zahlen auf
        // einmal, außerhalb der Zeitscheibe) kostete je Region 10–35 ms in einem einzigen Bild.
        const L = reg.list, N = L.length;
        const J = reg.job || (reg.job = { idx: 0, b: Array.from({ length: FILL }, () => ({ n: 0, m: new Float32Array(N * 16), c: new Float32Array(N * 3), ch: new Float32Array(N), kd: new Float32Array(N) })) });
        while (J.idx < N) {
          const [k, bi, kind] = L[J.idx++];
          for (let i = 0; i < FILL; i++) if (compAt(k, Q.comp + i)) { const B = J.b[i], n = B.n++; B.m.set(m.elements, n * 16); B.c[n * 3] = c.r; B.c[n * 3 + 1] = c.g; B.c[n * 3 + 2] = c.b; B.ch[n] = bi; B.kd[n] = kind + TREE_KINDS; }
          if ((J.idx & 15) === 0 && performance.now() > until) return false;
        }
        reg.job = null;
        const cut = [0];
        for (const B of J.b) cut.push(cut[cut.length - 1] + B.n);
        const cat = (key, sz) => { const out = new Float32Array(cut[FILL] * sz); J.b.forEach((B, i) => out.set(B[key].subarray(0, B.n * sz), cut[i] * sz)); return out; };
        reg.data = { m: cat('m', 16), c: cat('c', 3), ch: cat('ch', 1), kd: cat('kd', 1), cut };
        this.fillCache.set(reg.ri, { key: reg.key, data: reg.data });
        return true;
      };
      this.fillMesh = (reg) => {
        const D = reg.data, n = D.ch.length; if (!n) return;
        const g = imp.geo.clone();
        g.setAttribute('aChunk', new THREE.InstancedBufferAttribute(D.ch, 1)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(D.kd, 1));
        // die Instanzdaten teilen sich Netz und Zwischenspeicher (kein zweites Exemplar im Speicher)
        const mesh = new THREE.InstancedMesh(g, imp.mat, n);
        mesh.instanceMatrix = new THREE.InstancedBufferAttribute(D.m, 16); mesh.instanceColor = new THREE.InstancedBufferAttribute(D.c, 3);
        mesh.castShadow = false;
        // Hüllkugel aus den Standorten (three.js rechnet sonst je Instanz eine Kugel um und vereinigt sie: einige ms je Netz)
        let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, sm = 0;
        for (let o = 0; o < n * 16; o += 16) {
          const x = D.m[o + 12], y = D.m[o + 13], z = D.m[o + 14], sy = D.m[o + 5];
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; if (sy > sm) sm = sy;
        }
        mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + (IMP_H + IMP_W) * sm * 1.5);
        this.treeGroup.add(mesh); reg.mesh = mesh;
      };
    }
    this.updateTreeLod(true);
    G.treesDirty = false;
  },
  // Füllbäume je Baum (QUAL.fill, am Handy QUAL.fillM; im Speicher-Sparmodus keine)
  fillN() { return this.lowMem || !this.Q.fillFar ? 0 : this.isMobile() ? this.Q.fillM || 0 : this.Q.fill || 0; },
  // Obergrenze an Füllbaum-Fernbildern (die fernsten Regionen fallen zuerst weg, updateFillLod)
  fillMax() { return this.isMobile() ? 120000 : this.Q.fill >= 10 ? 600000 : 400000; },
  // je Bild: Fernbilder der Füllbäume der nächsten fehlenden Region weiterbauen (höchstens 4 ms), bis zur Obergrenze
  fillStep() {
    const r = this.fillNext;
    if (!r || !this.fillMake) return;
    if (this.fillMake(r, this.bgUntil(4))) { if (r.want) this.fillMesh(r); this.fillNext = this.fillPick(); }
  },
  fillPick() {
    let best = null, used = 0;
    for (const r of this.fillRegs) if (r.mesh) used += r.mesh.count;
    const max = this.fillMax();
    for (const r of this.fillRegs) if (r.want && !r.mesh && !(r.data && !r.data.ch.length) && (!best || r.d < best.d)) best = r;
    if (!best || used >= max) return null;
    if (best.data) { if (used + best.data.ch.length > max) return null; this.fillMesh(best); return this.fillPick(); } // schon berechnet: sofort anlegen
    return best;
  },
  updateFillLod(p) {
    if (!this.fillRegs || !this.fillRegs.length) return;
    const Rin = this.Q.fillFar, Rout = Rin * 1.3, half = Math.ceil(this.fillN() / 2);
    for (const r of this.fillRegs) {
      r.d = Math.hypot(r.x - p.x, r.z - p.z) - r.half;
      r.want = r.mesh || r.job ? r.d < Rout : r.d < Rin;
      if (r.want) { if (r.mesh) r.mesh.count = r.d < Rin * 0.55 ? r.data.cut[r.data.cut.length - 1] : r.data.cut[half]; continue; }
      if (r.mesh) { this.treeGroup.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.dispose(); r.mesh = null; }
      if (r.data && r.d > Rout * 1.3) { r.data = null; this.fillCache.delete(r.ri); } // weit weg: Speicher frei
      r.job = null;
    }
    // über der Obergrenze: fernste Netze weg
    const max = this.fillMax();
    let used = 0; for (const r of this.fillRegs) if (r.mesh) used += r.mesh.count;
    if (used > max) for (const r of this.fillRegs.filter((f) => f.mesh).sort((a, b) => b.d - a.d)) { if (used <= max) break; used -= r.mesh.count; this.treeGroup.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.dispose(); r.mesh = null; r.want = false; }
    if (!this.fillNext || !this.fillNext.want) this.fillNext = this.fillPick();
  },
  // Impostor-Material: Bäume ausblenden, deren Chunk gerade 3D-Bäume zeigt (Füllbäume: deren Chunk 3D-Füllbäume)
  patchImpostor(mat) {
    if (mat.userData.patched) return;
    mat.userData.patched = true;
    const U = this.treeU;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNearTex = U.uNearTex; sh.uniforms.uChunkN = U.uChunkN; sh.uniforms.uSnowTex = this.impSnowU; Object.assign(sh.uniforms, this.treeSnowU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aChunk; attribute float aKind; uniform sampler2D uNearTex; uniform float uChunkN; varying float vKind; varying float vTreeSnow;' + TREE_VERT_HEAD)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvKind = aKind;\n' + TREE_SNOW + '\nvTreeSnow = treeSnowF;\n#ifdef USE_MAP\nvMapUv.x = (vMapUv.x + aKind) / ' + (TREE_KINDS * 2) + '.0;\n#endif')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + TREE_WIND);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSnowTex; varying float vTreeSnow;')
        // Die Normale zeigt auf beiden Seiten nach oben: three.js dreht sie auf Rückseiten um, dann wären von hinten gesehene Bäume schwarz
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb = mix(diffuseColor.rgb * 0.85, vec3(0.78, 0.82, 0.88), smoothstep(0.15, 0.6, texture2D(uSnowTex, vMapUv).r * vTreeSnow) * 0.8);\n#endif');
      sh.vertexShader = sh.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
        int tN = int(uChunkN + 0.5), tc = int(aChunk + 0.5);
        vec4 tNr = texelFetch(uNearTex, ivec2(tc - (tc / tN) * tN, tc / tN), 0);
        // r: Chunk zeigt 3D-Bäume; g: Chunk zeigt Begleit- und Füllbäume in 3D (aKind ab TREE_KINDS = Füllbaum)
        if ((aKind > ${TREE_KINDS - 0.5} ? tNr.g : tNr.r) > 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`);
    };
    mat.customProgramCacheKey = () => 'impostor5';
    this.patchSun(mat);
    mat.needsUpdate = true;
  },
  // 3D-Baum nur, wenn er auf dem Bildschirm größer als ca. Q.treePx Pixel ist (mit Hysterese gegen Flackern);
  // Baumschatten nur für Chunks innerhalb der Schattenkamera
  // Laubbäume der Orte: bis ORT_NAH das feine Modell (ein Vielfaches an Dreiecken), dahinter das einfache; neu verteilt,
  // wenn sich die Kamera ein Stück bewegt hat
  ortTeilen(o) {
    const p = this.camera.position;
    if (Math.hypot(p.x - o.x, p.z - o.z, p.y - o.y) < ORT_NAH / 8) return;
    o.x = p.x; o.z = p.z; o.y = p.y;
    const n = o.m.length / 16, R = ORT_NAH * ORT_NAH, N = [0, 0], M = [o.fein, o.weit];
    for (let i = 0; i < n; i++) {
      const a = i * 16, x = o.m[a + 12] - p.x, y = o.m[a + 13] - p.y, z = o.m[a + 14] - p.z, w = x * x + y * y + z * z < R ? 0 : 1, k = N[w]++, q = M[w].instanceMatrix.array, f = M[w].instanceColor.array;
      for (let e = 0; e < 16; e++) q[k * 16 + e] = o.m[a + e];
      for (let e = 0; e < 3; e++) f[k * 3 + e] = o.c[i * 3 + e];
    }
    M.forEach((m, w) => { m.count = N[w]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
  },
  updateTreeLod(force) {
    if (!this.treeChunks) return;
    this.lodTick = (this.lodTick || 0) + 1;
    if (!force && this.lodTick % (this.lodMore ? 2 : 15)) return;
    this.updateRockLod(); this.updatePoleLod(); this.updateTerrainLod();
    let budget = force ? Infinity : 12; // neue Chunks je Durchgang, der Rest bleibt so lange Fernbild (kein Ruckler)
    // Begleit- und Füllbäume: höchstens rund 6 ms je Durchgang (ein Chunk mit Füllbäumen kostet einige Millisekunden)
    const compUntil = force ? Infinity : this.bgUntil(6), fill = this.fillN() > 0, cIn = fill && this.Q.std ? 2.6 : 3.2, cOut = fill && this.Q.std ? 2.1 : 2.6;
    this.lodMore = false;
    let compN = 0, freeN = 0;
    const p = this.camera.position, k = 15 * this.H / (2 * Math.tan(this.camera.fov * Math.PI / 360)), px = this.Q.treePx;
    const c = this.cam, R = (this.shadowR || 1400) * 1.42, half = TREE_CHUNK * 0.71;
    let changed = false;
    for (const ch of this.treeChunks) {
      const d = Math.max(1, Math.hypot(ch.x - p.x, ch.z - p.z, (th(this.G, ch.x, ch.z) - p.y) * 0.5) - half);
      const size = k / d, near = ch.isNear ? size > px * 0.85 : size > px * 1.15;
      if (near && !ch.nears) { if (budget-- <= 0) { this.lodMore = true; continue; } this.treeMake.near(ch); }
      else if (!near && ch.nears && size < px * 0.5) {
        // höchstens 12 Chunks je Durchgang freigeben, der Rest gleich im übernächsten Bild (bleibt so lange unsichtbar
        // liegen): Fährt die Kamera schnell weg, fielen sonst Dutzende ins selbe Bild (bis zu 28 ms)
        if (freeN++ < 12 || force) { if (ch.isNear || ch.isComp) { this.treeNear[ch.bi * 4] = this.treeNear[ch.bi * 4 + 1] = 0; changed = true; } this.treeMake.free(ch); ch.isNear = ch.isComp = false; continue; }
        this.lodMore = true;
      }
      if (near && ch.ort) this.ortTeilen(ch.ort);
      if (near !== ch.isNear) { ch.isNear = near; for (const nm of ch.nears) nm.visible = near; this.treeNear[ch.bi * 4] = near ? 255 : 0; changed = true; }
      // Begleitbäume erst, wenn ein Baum rund dreimal so groß im Bild ist wie an der 3D-Grenze (mit Füllbäumen auf „Hoch“
      // und „Ultra“ etwas früher: deren Fernbilder fallen aus der Nähe als flache Kreuze auf; auf „Mittel“ zu teuer)
      let comp = near && size > px * (ch.isComp ? cOut : cIn);
      if (comp && !ch.comps) { if (compN && performance.now() > compUntil) { this.lodMore = true; comp = false; } else { compN++; this.treeMake.comp(ch); } } // mindestens einer je Durchgang
      if (comp !== ch.isComp && ch.comps) { ch.isComp = comp; for (const cm of ch.comps) cm.visible = comp; this.treeNear[ch.bi * 4 + 1] = comp ? 255 : 0; changed = true; }
      if (near && this.Q.treeShadow) { const cs = Math.hypot(ch.x - c.x, ch.z - c.z) < R + half; for (const nm of ch.nears) nm.castShadow = cs; }
    }
    if (changed) this.treeU.uNearTex.value.needsUpdate = true;
    this.updateFillLod(p);
  },
  // Bergpanorama rund um das Gebiet
  buildPanorama() {
    const G = this.G, nz = makeNoise(G.seed + 600), nz2 = makeNoise(G.seed + 601);
    // Fantasieberg: Ringe in gleichmäßig wachsendem Abstand, Punkte darauf ungefähr so dicht wie die Ringe (sonst ziehen sich
    // Berge zu Streifen auseinander, die aussehen wie Vorhänge). „Hoch“/„Ultra“ rund 35 000 Dreiecke, sonst 11 000
    const fine = this.Q.mesh > 1;
    let NA = fine ? 440 : 250, radii = Array.from({ length: fine ? 41 : 23 }, (_, i, n = fine ? 40 : 22) => 3000 * Math.pow(5.5, i / n));
    const nz3 = makeNoise(G.seed + 602), rid = (a, b) => { const q = 1 - Math.abs(nz3.n2(a, b) * 2 - 1); return q * q; };
    const cx = WORLD / 2, cz = WORLD / 2;
    const pos = [], col = [], idx = [];
    const c = new THREE.Color(), fCol = this.terrU.uForestCol.value.clone(), fWin = new THREE.Color(0.09, 0.14, 0.14), scree = new THREE.Color().setRGB(140 / 255, 138 / 255, 128 / 255, THREE.SRGBColorSpace), rockC = new THREE.Color().setRGB(120 / 255, 120 / 255, 124 / 255, THREE.SRGBColorSpace);
    const hAt = (a, r) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const south = clamp(sa, 0, 1); // Richtung Tal (z+)
      const ridge = Math.abs(Math.sin(a * 3.3 + nz.fbm(r / 3000, a, 2) * 2));
      let h = 980 + smoothstep(3300, 7500, r) * (1400 + nz.fbm(a * 4 + 9, r / 2500, 5) * 2300 + ridge * 400);
      h *= 1 - Math.pow(south, 6) * smoothstep(9000, 3000, r) * 0.9 * (1 - smoothstep(5000, 9000, r) * 0.3);
      const X = ca * r / 1000 + 40, Z = sa * r / 1000 + 40; // km
      h += (nz2.fbm(X * 1.9, Z * 1.9, 3) - 0.5) * 420 * smoothstep(3500, 6000, r);
      // Grate und Rinnen
      const big = smoothstep(3400, 6500, r) * (1 - Math.pow(south, 4) * 0.8);
      h += (rid(X * 0.62, Z * 0.62) * 620 + rid(X * 1.7 + 3, Z * 1.7) * 230 - 350) * big;
      return Math.max(BASE_ALT - 3, h);
    };
    this.panoHAt = CURMAP ? null : hAt; // für den Horizont der Bergschatten außerhalb des Geländes
    // echte Karte: Höhenringe aus den Kartendaten (bis 42 km). Der innerste Ring liegt genau auf dem Rand des
    // quadratischen Geländes, weitere Ringe nie innerhalb davon – sonst ragt das Panorama in Tälern über das Gelände.
    let ring = null, radAt = (ri) => radii[ri];
    if (CURMAP && CURMAP.pano) {
      const P = CURMAP.pano, half = WORLD / 2;
      if (!P.H) P.H = new Int16Array(Uint8Array.from(atob(P.h), (ch) => ch.charCodeAt(0)).buffer);
      NA = P.NA; radii = [0, ...P.radii];
      const wrap = (ai) => ((ai % NA) + NA) % NA;
      const edge = (ai) => { const a = wrap(ai) / NA * Math.PI * 2; return half / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); };
      const edgeH = (ai) => { const a = wrap(ai) / NA * Math.PI * 2, e = edge(ai) - 1; return th(G, clamp(cx + Math.cos(a) * e, 0, WORLD), clamp(cz + Math.sin(a) * e, 0, WORLD)); };
      radAt = (ri, ai) => (ri === 0 ? edge(ai) - 2 : Math.max(P.radii[ri - 1], edge(ai) + 40 * ri));
      ring = (ri, ai) => {
        const e = edge(ai), eh = edgeH(ai) - 1.5;
        if (ri === 0) return eh;
        if (P.radii[ri - 1] >= e + 40 * ri) return P.H[(ri - 1) * NA + wrap(ai)];
        // Ring liegt innerhalb des Geländes: an den Rand schieben, Höhe zwischen Rand und erstem Ring außerhalb
        let j = ri - 1; while (j < P.radii.length - 1 && P.radii[j] < e + 40 * ri) j++;
        const R = Math.max(P.radii[j], e + 1), f = clamp((radAt(ri, ai) - e) / (R - e), 0, 1);
        return lerp(eh, P.H[j * NA + wrap(ai)], f);
      };
    }
    for (let ri = 0; ri < radii.length; ri++) for (let ai = 0; ai < NA; ai++) {
      const a = ai / NA * Math.PI * 2, r = ring ? radAt(ri, ai) : radii[ri];
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const h = ring ? ring(ri, ai) : hAt(a, r) - (ri === 0 ? 40 : 0);
      pos.push(x, h, z);
      const steep = ring ? Math.max(Math.abs(ring(ri, ai + 1) - h) / (r * 2 * Math.PI / NA), ri + 1 < radii.length ? Math.abs(ring(ri + 1, ai) - h) / Math.max(1, radAt(ri + 1, ai) - r) : 0) : Math.abs(hAt(a, r + 400) - h) / 400;
      const forest = clamp((nz2.n2(a * 30, r / 700) - 0.35) * 2.2, 0, 1);
      // Farben wie im Gelände (buildBaseColors, Bildschirmwerte), Wald in der Farbe des Waldteppichs. Schnee malt der
      // Shader aus der Schneelage der Simulation (Winter: apere Hänge nach Tauwetter; Sommer: steigende Schneegrenze)
      const fo = forest * (1 - smoothstep(1500, 1950, h)) * (h < 1150 ? 0.6 : 0.85), n1 = nz.fbm(a * 40, r / 300, 2) - 0.5;
      if (G.season === 'winter') {
        c.setRGB(0.92, 0.94, 0.97).lerp(fWin, fo); // verschneiter Wald wie der Waldteppich im Gelände
      } else {
        const alp = smoothstep(1700, 2200, h);
        c.setRGB((lerp(104, 150, alp) + n1 * 40) / 255, (lerp(150, 152, alp) + n1 * 30) / 255, lerp(66, 96, alp) / 255, THREE.SRGBColorSpace);
        if (h > 2200) c.lerp(scree, smoothstep(2200, 2700, h)); // Schutt über der Almstufe, darüber Fels
        if (h > 2900) c.lerp(rockC, smoothstep(2900, 3400, h) * 0.6);
        if (steep > 0.7 && h > 1700) c.lerp(rockC, 0.6);
        c.lerp(fCol, fo);
      }
      col.push(c.r, c.g, c.b);
    }
    for (let ri = 0; ri < radii.length - 1; ri++) for (let ai = 0; ai < NA; ai++) {
      const a = ri * NA + ai, b = ri * NA + (ai + 1) % NA, cc = (ri + 1) * NA + ai, d = (ri + 1) * NA + (ai + 1) % NA;
      idx.push(a, b, cc, b, d, cc);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    this.drop(this.pano);
    this.pano = new THREE.Mesh(g, this.panoStoff());
    this.pano.receiveShadow = false;
    // nach dem Gelände zeichnen: Sonst kommt es je nach Material-Nummer zuerst (das Panorama-Material bleibt über Spiele
    // hinweg, das Geländematerial entsteht neu) und wird mit vollem Shader auch dort berechnet, wo der Berg davor liegt
    this.pano.renderOrder = 1;
    this.root.add(this.pano);
  },
  buildLake() {
    const G = this.G, winter = G.season === 'winter';
    this.drop(this.lake);
    const g = new THREE.CircleGeometry(LAKE.r + 12, 64); g.rotateX(-Math.PI / 2); g.scale(1, 1, 1 / 1.25);
    if (CURMAP) { this.lake = null; return; } // echte Karten: Gewässer zeichnet der Gelände-Shader (Wassermaske)
    // Sommer: offenes Wasser mit Wellen, Spiegelung und Glitzern; Winter: Eis mit Schneeflecken
    const mat = new THREE.MeshLambertMaterial({ color: winter ? 0xffffff : 0x0b2a38 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.waterU, { uHt: this.terrU.uHt, uHtUV: this.terrU.uHtUV, uWorld: this.terrU.uWorld, uForest: this.terrU.uForest, uForestCol: this.terrU.uForestCol, uRefMap: { value: this.splatTex }, uCam: this.sparkleU.uCam, uSun: this.sparkleU.uSun, uLk: { value: new THREE.Vector2(LAKE.x, LAKE.z) }, uLkR: { value: LAKE.r + 12 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLkP;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLkP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLkP; uniform vec3 uCam; uniform vec3 uSun; uniform vec2 uLk; uniform float uLkR; float gLkSnow = 0.0; uniform sampler2D uRefMap; uniform sampler2D uForest; uniform vec3 uForestCol; uniform float uWorld;' + TERR_NOISE + WATER_GLSL('uRefMap', FX.post ? 11 : 7))
        // Uferlinie unregelmäßig (Rand mit Rauschen ausgefranst), Flachwasser am Ufer heller, zur Mitte tiefer
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 lq = (vLkP.xz - uLk) * vec2(1.0, 1.25) / uLkR; float lr = length(lq);
          if (lr + (tNoise(vLkP.xz * 0.035) - 0.5) * 0.09 + (tNoise(vLkP.xz * 0.11 + 3.0) - 0.5) * 0.03 > 0.975) discard;
          ` + (winter
          ? 'gLkSnow = iceSnow(vLkP.xz - uLk); diffuseColor.rgb = mix(vec3(0.33, 0.47, 0.58), vec3(0.86, 0.9, 0.95), max(gLkSnow, smoothstep(0.86, 0.97, lr) * 0.6));'
          : 'diffuseColor.rgb = mix(vec3(0.07, 0.15, 0.14), diffuseColor.rgb, smoothstep(0.95, 0.6, lr));'))
        .replace('#include <opaque_fragment>', (winter
          ? 'outgoingLight = waterLight(outgoingLight, vLkP, vec3(0.0, 1.0, 0.0), uCam, uSun, gSunL, 0.35 * (1.0 - gLkSnow));'
          : 'outgoingLight = waterLight(outgoingLight, vLkP, waterNormal(vLkP.xz - uLk, smoothstep(500.0, 2000.0, length(uCam - vLkP))), uCam, uSun, gSunL, 0.6 + 0.4 * smoothstep(0.97, 0.75, lr));') + '\n#include <opaque_fragment>\ngl_FragColor.a = 1.0 - gWatG;');
    };
    mat.customProgramCacheKey = () => 'lake3' + (winter ? 'w' : 's');
    this.waterMat = this.patchSun(mat, true);
    this.lake = new THREE.Mesh(g, mat);
    this.lake.position.set(LAKE.x, BASE_ALT - 1.6, LAKE.z); this.lake.receiveShadow = true;
    this.root.add(this.lake);
  },
  buildRocks() {
    const G = this.G;
    const r = mulberry32(G.seed + 55), pts = [];
    for (let k = 0; k < 9000 && pts.length < 1400; k++) {
      const x = r() * WORLD, z = r() * WORLD * (CURMAP ? 1 : 0.85);
      const sl = tslope(G, x, z);
      if (sl < 0.7 || r() > (sl - 0.6)) continue;
      if (CURMAP && CURMAP.fels && felsSteil(x, z) > 1) continue; // nicht mitten in einer echten Felswand
      pts.push([x, z, 2 + r() * 6, r() * 6]);
    }
    // in Regionen wie die Fernbäume: Die Grafikkarte bekommt nur die Blöcke im Bild (ein Netz für alle hatte eine Hülle
    // um die ganze Karte und wurde immer ganz gezeichnet); sehr weit weg fallen sie weg (updateRockLod)
    const geo = makeRock(), RS = ROCK_REGION, rn = Math.ceil(WORLD / RS), regs = new Map();
    for (const p of pts) { const key = Math.min(rn - 1, Math.floor(p[1] / RS)) * rn + Math.min(rn - 1, Math.floor(p[0] / RS)); if (!regs.has(key)) regs.set(key, []); regs.get(key).push(p); }
    const grp = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    this.rockRegions = [];
    for (const list of regs.values()) {
      const im = new THREE.InstancedMesh(geo, this.matTree, list.length);
      list.forEach(([x, z, s, a], i) => { e.set(a * 0.3, a, a * 0.2); q.setFromEuler(e); m.compose(v.set(x, th(G, x, z) - s * 0.3, z), q, sc.set(s, s * 0.7, s)); im.setMatrixAt(i, m); });
      im.castShadow = im.userData.cast = true; im.receiveShadow = true; im.computeBoundingSphere();
      grp.add(im); this.rockRegions.push(im);
    }
    grp.visible = !this.plan && this.overlay !== 'food'; this.rocksMesh = grp;
    this.root.add(grp);
    this.updateRockLod();
  },
  // Felsblöcke einer Region ausblenden, wenn ein großer Block (8 m) dort kleiner als ein Bildpunkt wäre
  updateRockLod() {
    if (!this.rockRegions) return;
    const p = this.camera.position, far = 8 * this.H * (this.dprCur || 1) / (2 * Math.tan(this.camera.fov * Math.PI / 360)) / 1.2;
    // Welche Regionen Schatten werfen, entscheidet allein updateShadowCasters. Bis 3.32 schaltete auch diese Stelle daran, und zwar
    // in einem anderen Takt und mit anderem Ergebnis: Die Schatten der Blöcke blitzten bei stehender Kamera immer wieder auf
    for (const im of this.rockRegions) { const s = im.boundingSphere; im.visible = s.center.distanceTo(p) - s.radius < far; }
  },
  // Pistenmarkierungen (Scheibe rund 75 cm) nur, solange sie größer als etwa ein halber Bildpunkt sind
  updatePoleLod() {
    if (!this.poles) return;
    const k = this.H * (this.dprCur || 1) / (2 * Math.tan(this.camera.fov * Math.PI / 360)), on = !!this.photo || !!this.ride || this.cam.dist < 0.77 * k / 0.55;
    if (this.poles.visible !== on) this.poles.visible = this.discs.visible = on;
  },

  // ---------- Modelle ----------
  modelCache: {},
  model(key, fn) { if (!this.modelCache[key]) { const m = fn(); for (const g of [m.body, m.roof, m.win, m.glass]) if (g) g.shared = true; this.modelCache[key] = m; } return this.modelCache[key]; },
  // Schlüssel eines Stationsmodells (Farbe, Stil und Durchfahrt gehören dazu: modelCache lebt über Spielwechsel hinweg)
  stKey(type, top, col, style, through) { return 'st-' + type + (top ? 't' : 'b') + col + 's' + style + (top && through ? 'd' : ''); },
  // Fahrzeug eines Lifts (mittlere Stufe) und sein einfaches Fernmodell; kind: 'main' oder 'gondola' (Kabine der Kombibahn)
  carModels(type, kind, col, hood) {
    const t = kind === 'gondola' ? 'gondel' : type, key = 'car-' + type + kind + col + (hood ? 'h' : ''), lk = 'carlow-' + t + col;
    if (!this.modelCache[key]) {
      const m = makeCarrier(t, col, hood && kind !== 'gondola');
      m.body.shared = true; if (m.glass) m.glass.shared = true;
      this.modelCache[key] = m;
    }
    if (!this.modelCache[lk]) { this.modelCache[lk] = makeCarrierLow(t, col); this.modelCache[lk].shared = true; }
    return [this.modelCache[key], this.modelCache[lk]];
  },
  // Nahmodell einer Figur (body ist null, wenn es für die Pose keines gibt)
  figNearModel(pose) { return this.model('fignah-' + pose, () => { const r = makeFigureNear(pose); return { body: r ? figMerge(r) : null }; }); },
  // Nahmodell eines Fahrzeugs; null, wenn es für diesen Typ keines gibt
  carNearModel(type, col, hood, heat) {
    const key = 'carnear-' + type + col + (hood ? 'h' : '') + (heat ? 'w' : '');
    if (!(key in this.modelCache)) {
      const m = makeCarrierNear(type, col, hood, heat);
      if (m) { m.body.shared = true; if (m.glass) m.glass.shared = true; }
      this.modelCache[key] = m;
    }
    return this.modelCache[key];
  },

  // ---------- Modelle vorbauen ----------
  // Ein Modell entsteht sonst erst, wenn es zum ersten Mal gebraucht wird: beim Wählen eines Bauwerks, beim Bauen, beim
  // Ausbau. Das kostet je Modell bis rund 100 ms am Computer und ein Mehrfaches am Handy – ein Ruckler mitten im Spiel.
  // preFill stellt zusammen, was der Spieler als Nächstes brauchen könnte (das Wichtigste zuerst), preRun baut davon
  // in Zeitscheiben: unter dem Ladebalken, auf dem Startbildschirm und im Leerlauf (siehe Game in main.js).
  // Jede Scheibe baut mindestens ein Modell, die Liste wird also sicher leer. Gebaut wird nur die Geometrie im
  // Arbeitsspeicher; auf die Grafikkarte kommt ein Modell weiterhin erst, wenn es zu sehen ist.
  preQ: [],
  preFill(G) {
    const Q = this.preQ = [];
    if (!G || this.lowMem) return 0; // knapper Speicher (iPad nach Absturz): alles wie bisher erst bei Bedarf
    const C = this.modelCache, mobile = this.isMobile();
    const add = (key, fn) => { if (!(key in C)) Q.push([key, fn]); };
    // Gebäude: Stufe 1 ist auch das Modell der Bauvorschau
    const building = (t, lv) => add('b-' + t + lv, () => this.model('b-' + t + lv, () => makeBuilding(t, lv)));
    const plain = (t) => { const d = BUILDINGS[t]; return !d.course && !d.zip; };
    // 1. Ausbaustufen dessen, was schon steht
    for (const b of G.buildings || []) {
      const lv = (b.level || 1) + 1;
      if (!b.removed && BUILDINGS[b.type] && plain(b.type) && lv <= 1 + (BLEVELS[b.type] || []).length) building(b.type, lv);
    }
    // 2. alle Gebäude in der Reihenfolge, in der die Kapitel sie freischalten
    const types = Object.keys(BUILDINGS).filter(plain).sort((a, b) => (BUILDINGS[a].ch || 0) - (BUILDINGS[b].ch || 0));
    for (const t of types) building(t, 1);
    // 3. Stationen und Fahrzeuge aller Lifttypen in der Farbe und im Stil, in denen neue Lifte entstehen
    for (const t of Object.keys(LIFTS)) {
      const def = LIFTS[t], col = G.liftColor ?? def.color, style = def.station === 'modern' ? G.liftStyle || 0 : '';
      for (const top of [false, true]) {
        const k = this.stKey(t, top, col, style, false);
        add(k, () => { const m = this.model(k, () => makeStation(t, top, col, style, false)); this.model(k + '-low', () => lowHull(m)); });
      }
      if (def.carrier === 'belt') continue;
      add('car-' + t + 'main' + col, () => this.carModels(t, 'main', col, false));
      if (def.carrier === 'kombi') add('car-' + t + 'gondola' + col, () => this.carModels(t, 'gondola', col, false));
    }
    // 4. Nahstufen (Fahrzeuge der vorhandenen Lifte, Figuren): am Handy weiter erst bei Bedarf, das spart dort Speicher
    if (!mobile && this.Q.close) {
      for (const l of G.lifts || []) {
        if (l.removed || !LIFTS[l.type] || LIFTS[l.type].carrier === 'belt') continue;
        const ex = (l.opts && l.opts.extras) || [], col = liftCol(G, l), hood = ex.includes('hood'), heat = ex.includes('heat');
        add('carnear-' + l.type + col + (hood ? 'h' : '') + (heat ? 'w' : ''), () => this.carNearModel(l.type, col, hood, heat));
      }
      for (const p of Object.keys(this.fig || {})) add('fignah-' + p, () => this.figNearModel(p));
      if ((G.buildings || []).some((b) => b.type === 'alm')) for (let i = 0; i < 4; i++) add('kuhnah-' + i, () => this.cowNearModel(i));
    }
    // 5. Skidoo oder Quad an den Pistenraupen-Garagen (fahren.js)
    const kfz = Fahrt.art(G); add('kfz-' + kfz, () => { C['kfz-' + kfz] = Fahrt.modell(kfz); });
    if (G.season === 'winter' && (countB(G, 'pistenraupe') || (Game.viewing && Game.viewing.land))) { add('kfz-raupe', () => { C['kfz-raupe'] = Fahrt.modell('raupe'); }); if (this.Q.close && !this.lowMem) add('cat-nah', () => { C['cat-nah'] = Raupe.nah(); }); }
    Xmas.pre(G, add); // Weihnachtsschmuck (nur in der Weihnachtszeit)
    return Q.length;
  },
  // baut Modelle aus der Liste, bis ms Millisekunden um sind (mindestens eines); gibt zurück, wie viele noch offen sind
  preRun(ms) {
    const Q = this.preQ, t0 = performance.now();
    while (Q.length) {
      const [key, fn] = Q.shift();
      if (!(key in this.modelCache)) {
        // ein Modell, das sich nicht bauen lässt, hält die anderen nicht auf (der Fehler zeigt sich dann beim echten Gebrauch)
        try { fn(); } catch (e) { console.error('Vorbauen ' + key, e); }
      }
      if (performance.now() - t0 >= ms) break;
    }
    return Q.length;
  },
  instModel(m, x, y, z, rot, opts = {}) {
    const grp = new THREE.Group();
    const add = (geo, mat, cast) => { if (!geo) return; const me = new THREE.Mesh(geo, mat); me.castShadow = cast; me.receiveShadow = true; me.userData.stat = true; grp.add(me); return me; };
    add(m.body, opts.mat || this.matBody, true); add(m.roof, opts.mat || this.matRoof, true); add(m.win, opts.mat || this.matWin, false);
    const gl = add(m.glass, opts.mat || this.matGlassSt, false); if (gl) gl.renderOrder = 4; // durchsichtiges Glas (Stationen)
    grp.position.set(x, y, z); grp.rotation.y = -rot + (opts.extraRot || 0);
    grp.userData.lights = m.lights;
    if (!opts.ghost) { this.addGlows(grp, m.lights); this.nightList = null; }
    return grp;
  },
  // ---------- Schattenwerfer ----------
  // Ein statisches Objekt wirft nur Schatten, wenn es im Schattenbereich liegt und es selbst oder sein Schatten
  // (in Sonnenrichtung verlängert) im Bild landen kann. Figuren, Pistenraupen und Verkehr nur aus der Nähe.
  _sph: new THREE.Sphere(), _frus: new THREE.Frustum(), _pm: new THREE.Matrix4(),
  updateShadowCasters(force) {
    if (!this.sun.castShadow || !this.sunDir) return;
    if (!force && (this.lodTick || 0) % 10) return;
    if (this.castersDirty !== false || !this.casters) {
      this.casters = [];
      this.root.updateMatrixWorld();
      this.root.traverse((o) => {
        if (!o.isMesh || o.parent === this.treeGroup || (o.isInstancedMesh && !o.frustumCulled)) return;
        if (o.userData.cast === undefined) o.userData.cast = o.castShadow;
        if (!o.userData.cast) return;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        this.casters.push(o);
      });
      this.castersDirty = false;
    }
    const c = this.cam, R = (this.shadowR || 1400) * 1.42, cam = this.camera, sph = this._sph;
    cam.updateMatrixWorld();
    this._frus.setFromProjectionMatrix(this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const hx = -this.sunDir.x, hz = -this.sunDir.z, hl = Math.hypot(hx, hz) || 1, tanEl = Math.max(0.12, Math.tan(this.sunEl || 0.5));
    const test = (s) => {
      if (Math.hypot(s.center.x - c.x, s.center.z - c.z) > R + s.radius) return false;
      const L = Math.min(400, s.radius * 2 / tanEl) / 2;
      s.center.x += hx / hl * L; s.center.z += hz / hl * L; s.radius += L;
      return this._frus.intersectsSphere(s);
    };
    for (const o of this.casters) {
      const S = o.userData.spheres;
      if (S) { // zusammengeführt: wirft Schatten, wenn eines der Teile es einzeln täte
        let on = false;
        for (let i = 0; i < S.length && !on; i++) on = test(sph.copy(S[i]));
        o.castShadow = on;
      } else o.castShadow = test(sph.copy((o.isInstancedMesh && o.boundingSphere) || o.geometry.boundingSphere).applyMatrix4(o.matrixWorld)); // Instanzen (Felsblöcke): Hülle um alle, nicht um einen
    }
    // kleine bewegte Objekte: Schatten nur aus der Nähe
    const near = this.photo || c.dist < 700;
    for (const k in this.fig) { const t = this.fig[k].t; for (let i = 0; i < 2; i++) if (t[i]) t[i].im.castShadow = near; } // Fernstufe nie
    if (this.catMesh) this.catMesh.castShadow = near;
    if (this.carMesh) this.carMesh.castShadow = this.busMesh.castShadow = near;
    // nahe Liftfahrzeuge: nur wenn die Trasse den Schattenbereich berührt
    for (const l of this.G.lifts) {
      const o = this.objs.get(l.id), cars = o && o.group.userData.cars; if (!cars || !l.g) continue;
      const inArea = distSeg(c.x, c.z, l.g.ax, l.g.az, l.g.bx, l.g.bz)[0] < R;
      for (const k in cars) { cars[k].im.castShadow = inArea; if (cars[k].nh) cars[k].nh.castShadow = inArea; }
    }
  },
  // Modell mit vereinfachter Fernversion (ab LIFT_LOD.station Metern): Baukörper und Dach als Quader
  // ---------- Statische Teile zusammenführen (weniger Draw-Calls) ----------
  // Modellteile (userData.stat) eines Objekts einsammeln: Geometrie, Material, Weltmatrix, Schattenwurf.
  // take: aus der Szene nehmen (sie werden nur noch zusammengeführt gezeichnet)
  collectStatics(obj, take, out = []) {
    obj.updateWorldMatrix(true, true); // auch die Eltern (z. B. LOD in der noch nicht eingehängten Liftgruppe)
    const hit = [];
    obj.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.userData.stat && this.mergedMat.has(o.material)) hit.push(o); });
    for (const o of hit) {
      out.push({ geo: o.geometry, mat: o.material, mw: o.matrixWorld.clone(), cast: o.castShadow });
      if (take) o.parent.remove(o);
    }
    return out;
  },
  // Teile je Zelle (cs Meter, 0 = alles zusammen) und Material zu einem Mesh zusammenführen.
  // Positionen relativ zur Zellmitte (Genauigkeit), Normalen gedreht; aLp/aLn = Modellkoordinaten für die Muster.
  mergeStatics(parts, cs = 0) {
    const groups = new Map(), out = [];
    for (const p of parts) {
      const e = p.mw.elements, k = cs ? Math.floor(e[12] / cs) + ',' + Math.floor(e[14] / cs) : '0';
      let g = groups.get(k); if (!g) groups.set(k, (g = new Map()));
      let l = g.get(p.mat); if (!l) g.set(p.mat, (l = [])); l.push(p);
    }
    const nm = new THREE.Matrix3();
    for (const g of groups.values()) for (const [mat, list] of g) {
      let n = 0, ox = 0, oz = 0;
      for (const p of list) { n += p.geo.attributes.position.count; ox += p.mw.elements[12]; oz += p.mw.elements[14]; }
      ox = Math.round(ox / list.length); oz = Math.round(oz / list.length);
      const lp = mat !== this.matWin, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3).fill(1), am = new Float32Array(n);
      const aLp = lp ? new Float32Array(n * 3) : null, aLn = lp ? new Float32Array(n * 3) : null;
      let o = 0, cast = false, aw = null;
      const spheres = []; // Hüllkugeln der einzelnen Teile (Weltkoordinaten) für den Schattentest
      for (const p of list) {
        if (!p.geo.boundingSphere) p.geo.computeBoundingSphere();
        if (p.cast) spheres.push(p.geo.boundingSphere.clone().applyMatrix4(p.mw));
        const A = p.geo.attributes, P = A.position.array, N = A.normal.array, cnt = A.position.count, e = p.mw.elements;
        nm.getNormalMatrix(p.mw); dreheEcken(P, N, cnt * 3, e, nm.elements, ox, oz, pos, nor, o * 3);
        if (A.color) col.set(A.color.array, o * 3);
        if (!lp && A.aWin) (aw || (aw = new Float32Array(n * 4))).set(A.aWin.array, o * 4);
        if (A.aMat) am.set(A.aMat.array, o);
        if (lp) { aLp.set(P, o * 3); aLn.set(N, o * 3); }
        cast = cast || p.cast; o += cnt;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aMat', new THREE.BufferAttribute(am, 1));
      if (lp) { geo.setAttribute('aLp', new THREE.BufferAttribute(aLp, 3)); geo.setAttribute('aLn', new THREE.BufferAttribute(aLn, 3)); }
      if (aw) geo.setAttribute('aWin', new THREE.BufferAttribute(aw, 4));
      geo.computeBoundingSphere();
      const me = new THREE.Mesh(geo, this.mergedMat.get(mat));
      me.position.set(ox, 0, oz); me.castShadow = cast; me.receiveShadow = true; me.userData.merged = true; me.userData.spheres = spheres;
      out.push(me);
    }
    return out;
  },
  // Gebäude: fertige Gebäude je 640-m-Zelle zusammengeführt; nach Änderungen nur betroffene Zellen neu
  flushBuildingCells() {
    if (!this.cellDirty || !this.cellDirty.size) return;
    if (!this.cellMeshes) this.cellMeshes = new Map();
    for (const key of this.cellDirty) {
      for (const me of this.cellMeshes.get(key) || []) { this.root.remove(me); me.geometry.dispose(); }
      const parts = [];
      for (const o of this.objs.values()) if (o.cell === key && o.parts) parts.push(...o.parts);
      const ms = this.mergeStatics(parts);
      for (const me of ms) this.root.add(me);
      this.cellMeshes.set(key, ms);
    }
    this.cellDirty.clear();
    this.castersDirty = true;
  },
  lodModel(m, key, x, y, z, rot) {
    const full = this.instModel(m, 0, 0, 0, 0);
    const lowM = this.model(key + '-low', () => lowHull(m));
    const low = this.instModel(lowM, 0, 0, 0, 0, { ghost: true });
    const lod = new THREE.LOD();
    lod.addLevel(full, 0); lod.addLevel(low, LIFT_LOD.station);
    lod.position.set(x, y, z); lod.rotation.y = -rot;
    lod.userData.lights = full.userData.lights;
    return lod;
  },
  // Stützen: alle 10 Frames je Gruppe zwischen voller und einfacher Version wählen
  // Ist der ganze Lift weit weg (alle Stationen und Stützen in der einfachen Stufe), zeigt die zusammengeführte Fernversion.
  updateLiftLod(force) {
    if (!force && (this.lodTick || 0) % 10) return;
    const cp = this.camera.position, fk = this.photo ? 1 : this.Q.far || 1, D2 = (LIFT_LOD.pylon * fk) ** 2, S = LIFT_LOD.station * fk;
    for (const o of this.objs.values()) {
      const P = o.group.userData.pylons; if (!P) continue;
      const F = o.group.userData.lodFar;
      let anyNear = !!this.photo;
      for (const ch of P) {
        let near = !!this.photo;
        for (const [x, y, z] of ch.pts) if ((x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2 < D2) { near = true; break; }
        ch.near = near; if (near) anyNear = true;
      }
      // gleiche Entfernung wie THREE.LOD (Kamera zum Stationsursprung)
      if (F && !anyNear) for (const lod of F.lods) if (lod.position.distanceTo(cp) < S) { anyNear = true; break; }
      const isFar = !!F && F.far.length > 0 && !anyNear;
      if (F) { F.isFar = isFar; for (const me of F.far) me.visible = isFar; for (const lod of F.lods) lod.visible = !isFar; }
      for (const ch of P) { ch.full.visible = !isFar && ch.near; ch.low.visible = !isFar && !ch.near; }
      // Seil: in der Nähe beleuchtetes Sechskantrohr statt des schwarzen Kreuzes (nicht auf „Niedrig“)
      const rp = o.group.userData.rope;
      if (rp) {
        const on = anyNear && this.Q.close > 0;
        if (on && !rp.mesh) { rp.mesh = this.ropeNear(rp.P, rp.R); o.group.add(rp.mesh); }
        if (rp.mesh) rp.mesh.visible = on;
        rp.cross.visible = !on;
      }
    }
  },
  // Seil als Sechskantrohr mit weichen Normalen entlang der Punktlisten P (erst beim ersten Gebrauch gebaut)
  seilStoff() { return this.ropeMatN || (this.ropeMatN = this.patchSun(new THREE.MeshLambertMaterial({ color: 0x3c3f46 }))); },
  ropeNear(Ps, R) {
    const pos = [], nor = [], idx = [], t = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const P of Ps) {
      const base = pos.length / 3;
      for (let k = 0; k < P.length; k++) {
        const a = P[Math.max(0, k - 1)], c = P[Math.min(P.length - 1, k + 1)];
        t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
        n.crossVectors(t, up).normalize(); b.crossVectors(n, t);
        for (let j = 0; j < 6; j++) {
          const w = j * Math.PI / 3, cx = Math.cos(w), sy = Math.sin(w);
          const dx = n.x * cx + b.x * sy, dy = n.y * cx + b.y * sy, dz = n.z * cx + b.z * sy;
          pos.push(P[k][0] + dx * R, P[k][1] + dy * R, P[k][2] + dz * R); nor.push(dx, dy, dz);
        }
      }
      for (let k = 0; k < P.length - 1; k++) for (let j = 0; j < 6; j++) {
        const q = base + k * 6, a = q + j, c = q + (j + 1) % 6;
        idx.push(a, a + 6, c, c, a + 6, c + 6);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.seilStoff());
    m.frustumCulled = false;
    return m;
  },
  addGlows(grp, lights) {
    if (!lights) return;
    for (const [lx, ly, lz, sz] of lights) {
      if (!sz) continue;
      const sp = new THREE.Sprite(glowBlend(new THREE.SpriteMaterial({ map: this.glowTex, depthWrite: false, transparent: true, opacity: 0, fog: false })));
      const k = sz * 0.45; // kleine, warme Lichtpunkte statt großer Flecken
      sp.position.set(lx, ly, lz); sp.scale.set(k, k, 1); sp.userData.glow = true;
      grp.add(sp);
    }
  },
  buildDecor() {
    const G = this.G;
    this.townCells = null; this.marks = null; this.houseSets = null;
    if (CURMAP) return this.buildTown();
    const parts = [];
    for (const d of G.decor) {
      const m = d.kind === 'kirche' ? this.model('kirche', makeChurch) : d.kind === 'bus' ? this.model('bus', makeBusStop) : this.model('haus' + this.houseKey(d), () => makeHouse(this.houseKey(d)));
      const g = this.instModel(m, d.x, th(G, d.x, d.z), d.z, d.rot, { extraRot: d.kind === 'kirche' ? Math.PI : 0 });
      if (d.kind === 'haus') g.scale.setScalar(1.15);
      this.collectStatics(g, true, parts);
      this.root.add(g);
    }
    for (const me of this.mergeStatics(parts, BCELL)) this.root.add(me);
  },

  // Gipfelkreuze (summitCrosses in world.js): je Material zu einer Geometrie zusammengeführt. Wo inzwischen eine
  // Liftstation oder ein Gebäude auf dem Gipfel steht, entfällt das Kreuz (neu gebaut wird nur, wenn sich das ändert).
  syncCrosses() {
    const G = this.G, st = [];
    for (const l of G.lifts) for (const q of liftStations(l)) st.push([q.x, q.z, Math.max(q.w, q.d) / 2 + 5]);
    for (const b of G.buildings) st.push([b.x, b.z, Math.max(BUILDINGS[b.type].w, BUILDINGS[b.type].d) / 2 + 4]);
    const list = summitCrosses(G).filter((c) => !st.some((q) => Math.hypot(q[0] - c.x, q[1] - c.z) < q[2]));
    const sig = list.map((c) => Math.round(c.x) + ',' + Math.round(c.z)).join('|') + '#' + (this.levelsSeen || 0);
    if (sig === this.crossSig) return;
    this.crossSig = sig;
    for (const me of this.crossMeshes || []) { this.root.remove(me); me.geometry.dispose(); }
    const parts = [], m = this.model('gipfelkreuz', makeSummitCross);
    this.crossList = list;
    for (const c of list) {
      // Blick ins Tal: das Kreuz zeigt in die Richtung des steilsten Gefälles
      const e = 30, gx = th(G, c.x + e, c.z) - th(G, c.x - e, c.z), gz = th(G, c.x, c.z + e) - th(G, c.x, c.z - e);
      let y = Infinity; for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) y = Math.min(y, this.terrainGeo ? this.groundH(c.x + dx, c.z + dz) : th(G, c.x + dx, c.z + dz));
      c.y = y;
      const g = this.instModel(m, c.x, y - 0.3, c.z, Math.atan2(-gz, -gx) - Math.PI / 2); g.scale.setScalar(1.3); // etwas überhöht, damit man es von weitem sieht
      this.collectStatics(g, false, parts);
    }
    this.crossMeshes = this.mergeStatics(parts, 3200);
    for (const me of this.crossMeshes) this.root.add(me);
    this.castersDirty = true;
  },
  // echte Orte: Häuser in Kacheln zu je einer Geometrie zusammengefasst, große Kirchen als Modell
  buildTown() {
    const G = this.G, CS = 1600, cn = Math.ceil(WORLD / CS), buckets = new Map();
    this.marks = [];
    const yAt = (o) => { let m = Infinity; for (const [cx, cz] of rectCorners(o)) m = Math.min(m, th(G, cx, cz)); return Math.min(m, th(G, o.x, o.z)); };
    yAt.boden = (x, z) => th(G, x, z); formHang(G, yAt); fassadenAn(G, yAt); formDoppelt(G); yAt.nachbar = formNachbarn(G, yAt);
    for (const d of G.decor) {
      if (d.fh || d.dop || kleinWeg(d)) continue; // Haus mit eigenem Modell nach Fotos: syncHouses
      if (d.kind === 'kirche') {
        const g = this.instModel(this.model('kirche', makeChurch), d.x, yAt(d), d.z, d.rot + Math.PI / 2, { extraRot: Math.PI });
        g.scale.setScalar(clamp(Math.sqrt(d.w * d.d) / 20, 0.6, 1.3));
        this.root.add(g);
        continue;
      }
      if (d.kind === 'teil') continue; // Anbau eines besonderen Gebäudes: steckt in dessen Modell
      if (d.kind === 'mark') { const g = this.instModel(this.model('mark-' + d.mark, () => makeLandmark(d.mark)), d.x, yAt(d), d.z, d.rot); this.root.add(g); this.marks.push({ g, d }); continue; }
      const key = clamp(Math.floor(d.z / CS), 0, cn - 1) * cn + clamp(Math.floor(d.x / CS), 0, cn - 1);
      let b = buckets.get(key); if (!b) buckets.set(key, (b = [])); b.push(d);
    }
    this.townBk = [];
    for (const list of buckets.values()) this.townBk.push({ list, meshes: this.townMeshes(list, yAt) });
    // Kacheln für die Nahstufe (Zusätze erst bauen, wenn die Kamera in der Nähe ist)
    const TC = TOWN_LOD.cell, cells = new Map();
    for (const d of G.decor) {
      if (d.kind !== 'haus' || d.fh || d.dop || kleinWeg(d)) continue;
      const k = Math.floor(d.z / TC) * 4096 + Math.floor(d.x / TC);
      let cl = cells.get(k); if (!cl) cells.set(k, (cl = { items: [], cx: 0, cz: 0, meshes: null }));
      cl.items.push(d); cl.cx += d.x; cl.cz += d.z;
    }
    for (const cl of cells.values()) { cl.cx /= cl.items.length; cl.cz /= cl.items.length; }
    this.townCells = { list: [...cells.values()], yAt };
    // Häuser mit eigenem Modell: benachbarte gehören zusammen (höchstens 70 m Abstand, zusammen höchstens 190 m ausgedehnt) und wechseln gemeinsam die Stufe
    this.houseSets = [];
    for (const d of G.decor) {
      if (!d.fh) continue;
      const s = { items: [d], far: null, near: null, job: null }, near = [];
      for (const n of this.houseSets) {
        if (!n.items.some((o) => Math.hypot(o.x - d.x, o.z - d.z) < 70)) continue;
        const A = s.items.concat(n.items), sp = (k) => Math.max(...A.map((o) => o[k])) - Math.min(...A.map((o) => o[k]));
        if (Math.max(sp('x'), sp('z')) > 190) continue; // große Orte in Gruppen teilen: sonst stünde immer der ganze Ort in voller Feinheit
        near.push(n); s.items = A;
      }
      this.houseSets = this.houseSets.filter((n) => !near.includes(n)); this.houseSets.push(s);
    }
    for (const s of this.houseSets) { s.cx = s.items.reduce((a, d) => a + d.x, 0) / s.items.length; s.cz = s.items.reduce((a, d) => a + d.z, 0) / s.items.length; s.r = Math.max(...s.items.map((d) => Math.hypot(d.x - s.cx, d.z - s.cz) + Math.max(d.w, d.d) / 2)); }
    this.townRazed = G.razed ? G.razed.length : 0;
    this.seatMarks();
  },
  townMeshes(list, yAt) {
    const m = makeTownBlocks(list, yAt);
    const body = new THREE.Mesh(m.body, this.matBody), roof = new THREE.Mesh(m.roof, this.matRoof), win = new THREE.Mesh(m.win, this.matWin);
    body.castShadow = roof.castShadow = true; body.receiveShadow = roof.receiveShadow = true;
    this.root.add(body, roof, win);
    return [body, roof, win];
  },
  // Wohnhäuser, die einer Station oder einem Gebäude gewichen sind (razeHouses, d.gone): nur die betroffenen Kacheln neu
  syncTown() {
    const G = this.G, T = this.townCells, n = G.razed ? G.razed.length : 0;
    if (!T || !this.townBk || n === this.townRazed) return;
    this.townRazed = n;
    for (const s of this.houseSets || []) if (s.items.some((d) => d.gone)) { s.items = s.items.filter((d) => !d.gone); this.houseDrop(s, 'far'); this.houseDrop(s, 'near'); s.job = null; }
    this.houseSets = (this.houseSets || []).filter((s) => s.items.length); this.seatHouses();
    for (const bk of this.townBk) {
      if (!bk.list.some((d) => d.gone)) continue;
      bk.list = bk.list.filter((d) => !d.gone);
      for (const me of bk.meshes) this.drop(me);
      bk.meshes = bk.list.length ? this.townMeshes(bk.list, T.yAt) : [];
    }
    for (const cl of T.list) {
      if (!cl.items.some((d) => d.gone)) continue;
      cl.items = cl.items.filter((d) => !d.gone); cl.job = null;
      if (cl.meshes) { for (const me of cl.meshes) this.drop(me); cl.meshes = null; }
      if (cl.items.length) { cl.cx = cl.items.reduce((a, d) => a + d.x, 0) / cl.items.length; cl.cz = cl.items.reduce((a, d) => a + d.z, 0) / cl.items.length; }
    }
    T.list = T.list.filter((cl) => cl.items.length);
    this.castersDirty = true;
  },
  // Besondere Gebäude (LANDMARKS) stehen auf dem höchsten Punkt des sichtbaren Geländes unter ihrer Grundfläche. Ihr Hof
  // ist zwar eingeebnet, aber eine Liftstation oder ein Gebäude daneben ebnet später ihre eigene Fläche ein und hebt
  // dabei Rasterpunkte unter dem Hof an (das Raster ist 40–100 m grob): ohne Nachführen steckte die Hütte dann bis zu
  // den Fenstern im Boden. Die Sockel der Modelle reichen 2 m unter den Boden und decken die tiefere Seite ab.
  seatMarks() {
    this.seatHouses();
    if (!this.marks || !this.terrainGeo) return;
    for (const { g, d } of this.marks) {
      const f = LANDMARK_FOOT[d.mark], ux = Math.cos(d.rot), uz = Math.sin(d.rot);
      let y = -Infinity;
      for (let u = -f[2] / 2; u <= f[2] / 2 + 0.01; u += f[2] / 10) for (let v = -f[3] / 2; v <= f[3] / 2 + 0.01; v += f[3] / 5) {
        const lu = f[0] + u, lv = f[1] + v;
        y = Math.max(y, this.surfH(d.x + ux * lu - uz * lv, d.z + uz * lu + ux * lv));
      }
      if (y > -Infinity && Math.abs(g.position.y - y) > 0.01) { g.position.y = y; g.updateMatrixWorld(true); }
    }
  },
  // ---------- Häuser nach Fotos (d.fh, Modelle in fridingen.js, muehlheim.js und beuron.js) ----------
  // Sie stehen auf dem höchsten Punkt des sichtbaren Geländes unter ihrer Grundfläche (Türen frei, der Sockel reicht 2 m in
  // den Boden). Ändert sich dort das Gelände, werden die Netze ihrer Gruppe neu gebaut. Das Fernmodell steht immer bereit.
  seatHouses() {
    if (!this.houseSets || !this.terrainGeo) return;
    let steg = false; // ein Steg steht anders: seine Rampen neu (bruecken)
    for (const s of this.houseSets) {
      let neu = !s.far;
      for (const d of s.items) {
        const ux = Math.cos(d.rot), uz = Math.sin(d.rot); let y = -Infinity;
        for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { const a = i * d.w / 4, b = k * d.d / 4; y = Math.max(y, this.surfH(d.x + ux * a - uz * b, d.z + uz * a + ux * b)); }
        if (d.y0 && y < d.y0 + (HANGHAUS.has(d.fh) ? 14 : d.fh.startsWith('wild') ? 9 : 2.5)) y = d.y0; // Burggraben: außen liegt der Boden viel höher; feste Nullhöhe (Kloster, Burg), außer das Gelände wurde dort hoch aufgeschüttet
        if (!(Math.abs(y - d.fy) < 0.02)) { d.fy = y; neu = true; if (d.fh.startsWith('steg_')) steg = true; }
      }
      if (!neu) continue;
      this.houseDrop(s, 'far'); this.houseDrop(s, 'near'); s.job = null;
      s.far = this.houseMeshes(s.items.map((d) => [d, fridFern(d.fh)]));
      this.castersDirty = true;
    }
    if (steg && this.brueckL) this.bruecken();
  },
  houseDrop(s, k) { if (s[k]) { this.drop(s[k]); s[k] = null; this.castersDirty = true; this.nightList = null; } },
  // Modelle einer Gruppe zu je einem Netz pro Material zusammenführen; Lichtpunkte bleiben eigene Objekte
  houseMeshes(list) { const H = this.houseParts(list); while (!this.houseNetz(H)); return H.grp; },
  houseParts(list) {
    const grp = new Bund(), parts = [], glow = [], je = new Map();
    for (const [d, m] of list) {
      const g = this.instModel(m, d.x, d.fy, d.z, d.rot); this.collectStatics(g, true, parts);
      if (g.children.length) glow.push(g);
    }
    for (const p of parts) (je.get(p.mat) || je.set(p.mat, []).get(p.mat)).push(p);
    return { list, grp, glow, je: [...je.values()] };
  },
  // nächstes Netz der Gruppe; true = fertig und in der Szene
  houseNetz(H) {
    if (H.je.length) for (const me of this.mergeStatics(H.je.shift())) { H.grp.add(me); this.feinSort(me); }
    if (H.je.length) return false;
    for (const g of H.glow) H.grp.add(g);
    for (const [, m] of H.list) for (const k of ['body', 'roof', 'win']) if (m[k]) m[k].dispose(); // nur Bauteile, gezeichnet wird das zusammengeführte Netz
    this.root.add(H.grp.messen()); this.nightList = null;
    return true;
  },
  // Detailmodelle nah an der Kamera, je Bild höchstens ein Haus bauen (rund 5 ms), die Gruppe erscheint auf einmal
  updateHouses() {
    if (!this.houseSets || !this.houseSets.length) return;
    const p = this.camera.position, R = this.photo ? QUAL.ultra.haus : this.Q.haus; let busy = false;
    // die nächste Gruppe zuerst, sonst steht man vor einem Fernmodell, während weiter hinten gebaut wird
    for (const s of this.houseSets) s.d = Math.hypot(p.x - s.cx, p.y - s.items[0].fy, p.z - s.cz) - s.r;
    if (this.houseSets.some((s) => s.far && !s.near && s.d < R)) this.houseSets.sort((a, b) => a.d - b.d);
    for (const s of this.houseSets) {
      if (!s.far) continue;
      const d = s.d;
      if (s.near && d > R * 1.2) { this.houseDrop(s, 'near'); s.far.visible = true; }
      else if (s.job && d > R * 1.2) s.job = null;
      else if (!s.near && d < R) {
        if (busy) continue;
        busy = true;
        const J = s.job || (s.job = { M: [], H: null });
        if (J.M.length < s.items.length) { const o = s.items[J.M.length]; J.M.push([o, STADT[o.fh]()]); continue; }
        if (!this.houseNetz(J.H || (J.H = this.houseParts(J.M)))) continue;
        s.job = null; s.near = J.H.grp; s.far.visible = false; this.castersDirty = true;
      }
    }
    this.housesBusy = busy;
  },
  // Stilvariante eines Dorfhauses nach seiner Lage (HOUSE_STYLES in models.js): gespeichert bleibt nur v 0–5
  houseKey(o) { return o.v + 6 * (Math.abs(Math.round(o.x * 0.37 + o.z * 0.91)) % HOUSE_STYLES.length); },
  // Nahstufe der Ortshäuser: Fenster, Läden, Türen, Balkone, Dachkanten … nur für Kacheln nahe am Blickpunkt, je Aufruf höchstens eine neue
  updateTownDetail(force) {
    const T = this.townCells;
    if (!T || (!force && !this.townBusy && (this.townTick = (this.townTick || 0) + 1) % 2)) return;
    const c = this.cam, R = this.Q.town, on = R > 0 && (this.photo || c.dist < TOWN_LOD.dist), p = this.camera.position, gy = this.photo ? 0 : (p.y - c.y) ** 2, hyp = (x, y, z) => Math.sqrt(x * x + y + z * z); // auch weit vor der Kamera (cam weit weg) keine Kleinteile: Abstand zur Kamera zählt ab weit × Umkreis
    let built = 0, busy = false;
    // beim Fahren zählt, wo man in gut zwei Sekunden ist; die nächste Kachel kommt zuerst (bis 3.34 nach der Reihe: Das Haus vor einem blieb lange grob)
    const r = this.ride && this.ride.kfz ? this.ride : null, vx = r ? r.vx * 2.2 : 0, vz = r ? r.vz * 2.2 : 0;
    for (const cl of T.list) cl.dn = on ? Math.max(Math.min(hyp(cl.cx - c.x, 0, cl.cz - c.z), r ? hyp(cl.cx - c.x - vx, 0, cl.cz - c.z - vz) : Infinity), this.photo ? 0 : hyp(cl.cx - p.x, gy, cl.cz - p.z) / TOWN_LOD.weit) : Infinity;
    const offen = on ? T.list.filter((cl) => !cl.meshes && cl.dn < R).sort((a, b) => a.dn - b.dn) : [];
    for (const cl of offen.length > 1 ? offen.concat(T.list.filter((q) => !offen.includes(q))) : T.list) {
      const d = cl.dn;
      if (cl.meshes && d > R + TOWN_LOD.keep) { for (const me of cl.meshes) { this.root.remove(me); me.geometry.dispose(); } cl.meshes = null; }
      else if (cl.meshes) { const v = d < R * 1.1; for (const me of cl.meshes) me.visible = v; } // im Speicher bleibt die Kachel länger, als sie gezeichnet wird
      else if (d < R) {
        busy = true; // solange etwas fehlt, in jedem Bild weiter (townBusy), sonst nur ab und zu nachsehen
        if (built) continue;
        built++;
        // Eine Kachel am Stück kostete 70–100 ms (am Handy ein Mehrfaches): ein Hänger bei jedem Ort, über den die Kamera
        // fährt. Jetzt Haus für Haus über mehrere Bilder (Zeit aus bgUntil, mindestens ein Haus je Bild), am Ende zu
        // denselben drei Netzen zusammengefügt – die Kachel erscheint wie bisher auf einmal.
        const J = cl.job || (cl.job = { at: 0, parts: [], netze: [] }), until = this.bgUntil(4), M = [['body', this.matBodyM], ['roof', this.matRoofM], ['win', this.matWin]]; // aLp/aLn je Haus, siehe makeTownBlocks
        do {
          if (J.at < cl.items.length) { J.parts.push(makeTownBlocks([cl.items[J.at++]], T.yAt, true)); continue; }
          const [k, mat] = M[J.netze.length], me = new THREE.Mesh(this.mergeGeos(J.parts.map((q) => q[k])), mat); // auch das Zusammenfügen Netz für Netz
          me.receiveShadow = true; J.netze.push(this.feinSort(me));
        } while (J.netze.length < 3 && performance.now() < until);
        if (J.netze.length < 3) continue;
        cl.job = null; cl.meshes = J.netze;
        for (const me of cl.meshes) { this.root.add(me); if (me.userData.fein) this.feinAn(me); }
      } else if (cl.job && d > R + TOWN_LOD.keep) cl.job = null; // angefangen und weit weg: verwerfen
    }
    this.townBusy = busy;
  },
  // Netze mit vielen Kleinteilen (Nahstufe der Häuser, Vorgärten): Was die Grafikkarte Zeit kostet, sind die vielen Dreiecke, die
  // schmaler als ein halber Bildpunkt sind (Kanten von Leisten, Rinnen, Stäben, Blättern). Darum liegen sie nach Dicke sortiert
  // im Netz, die dicken zuerst, und feinTick zeichnet je nach Abstand nur den vorderen Teil. Nur für Netze ohne Index, höchstens verschoben
  feinSort(me, px) { // px: eigene Grenze in Bildpunkten (sonst FEIN_PX der Stufe)
    const g = me.geometry, P = g.attributes.position.array, n = P.length / 9 | 0, z = new Uint8Array(n), zahl = new Array(FEIN.length).fill(0); if (g.index || !n) return me;
    for (let i = 0, o = 0; i < n; i++, o += 9) {
      const ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz;
      const a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx, d = Math.sqrt((a * a + b * b + c * c) / Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz, 1e-9)); // Höhe über der längsten Seite
      let k = 0; while (d < FEIN[k]) k++; z[i] = k; zahl[k]++;
    }
    const ab = []; let s = 0; for (const c of zahl) { ab.push(s); s += c; } const ziel = ab.slice(), nach = new Uint32Array(n); for (let i = 0; i < n; i++) nach[i] = ziel[z[i]]++;
    for (const k in g.attributes) { const A = g.attributes[k]; A.array = umordnen(A.array, A.itemSize * 3, nach); }
    me.userData.fein = ziel.map((v) => v * 3); me.userData.feinPx = px || 0; if (!g.boundingBox) g.computeBoundingBox(); this.feinAn(me); return me;
  },
  feinAn(me) { (this.feinL || (this.feinL = new Set())).add(me); this.feinNeu = true; },
  // Solange die Kamera sich bewegt, je Bild ein Viertel der Netze (die Stufen sind grob, drei Bilder später ist nicht zu sehen), steht
  // sie, gar nichts mehr. Kommen Netze dazu: alle auf einmal
  feinTick() {
    const L = this.feinL; if (!L || !L.size) return;
    const c = this.camera, { x: cx, y: cy, z: cz } = c.position, h = this.renderer.domElement.height || 720, q = FEIN_PX[this.quality] || 1.2, m = 2 * Math.tan(c.fov * Math.PI / 360) / h / (c.zoom || 1), fx = this.photo ? 0.35 : 0;
    const K = this._fk || (this._fk = { A: [], k: [], at: 0, rest: 0 }), k0 = K.k; let alle = false;
    if (k0[0] !== cx || k0[1] !== cy || k0[2] !== cz || k0[3] !== m || k0[4] !== q || k0[5] !== fx) { alle = k0[3] !== m || k0[4] !== q || k0[5] !== fx; K.k = [cx, cy, cz, m, q, fx]; K.rest = 4; }
    if (this.feinNeu) { this.feinNeu = false; K.A = [...L]; alle = true; }
    if (alle) K.rest = 1; else if (this.lodTick % 64 === 0) K.rest = 4; // ab und zu Abgebautes vergessen
    if (!K.rest) return; K.rest--; K.at = (K.at + 1) % 4; let weg = false;
    for (let i = alle ? 0 : K.at, A = K.A, st = alle ? 1 : 4; i < A.length; i += st) {
      const me = A[i]; if (!me.parent) { weg = L.delete(me) || weg; continue; }
      const g = me.geometry, { min: a, max: b } = g.boundingBox, o = me.position, F = me.userData, x = cx - o.x, y = cy - o.y, z = cz - o.z;
      const dx = x < a.x ? a.x - x : x > b.x ? x - b.x : 0, dy = y < a.y ? a.y - y : y > b.y ? y - b.y : 0, dz = z < a.z ? a.z - z : z > b.z ? z - b.z : 0; // Abstand der Kamera zum Quader
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * m * (fx || Math.min(q, F.feinPx || q)); let k = 0; while (k < FEIN.length - 1 && FEIN[k] > d) k++;
      const n = F.fein[k]; if (g.drawRange.count !== n) g.setDrawRange(0, n);
    }
    if (weg) K.A = [...L];
  },
  // Geometrien gleicher Art (ohne Index, Float32-Attribute) zu einer zusammenfügen; fehlt einer ein Attribut (aMat, wenn
  // ein Teil nur das einfache Material nutzt), gilt dort 0
  mergeGeos(list) {
    list = list.map((q) => (q.index ? q.toNonIndexed() : q)); // schon geteilte Ecken (teilen) wieder einzeln
    const g = new THREE.BufferGeometry(), size = {};
    let n = 0;
    for (const q of list) { n += q.attributes.position.count; for (const k in q.attributes) size[k] = q.attributes[k].itemSize; }
    for (const k in size) {
      const a = new Float32Array(n * size[k]);
      let o = 0;
      for (const q of list) { if (q.attributes[k]) a.set(q.attributes[k].array, o * size[k]); o += q.attributes.position.count; }
      g.setAttribute(k, new THREE.BufferAttribute(a, size[k]));
    }
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  },

  // ---------- Wachsendes Dorf, Bahn und Verkehr ----------
  syncVillage() {
    const G = this.G, V = G.village;
    if (!V) return;
    const sig = V.houses + '|' + V.done.join(',') + '|' + JSON.stringify(V.lv || {}) + '|' + (V.proj ? V.proj.id + V.proj.days : '');
    if (sig === this.villageSig) return;
    this.villageSig = sig;
    if (this.villageGrp) { this.root.remove(this.villageGrp); for (const me of this.villageGrp.userData.merged || []) me.geometry.dispose(); }
    const grp = new THREE.Group(); this.villageGrp = grp;
    for (const o of villageBuilt(G)) {
      const g = this.instModel(this.model('haus' + this.houseKey(o), () => makeHouse(this.houseKey(o))), o.x, th(G, o.x, o.z), o.z, o.rot);
      g.scale.setScalar(o.v >= 4 ? 1.15 : 1.25);
      grp.add(g);
    }
    const rail = V.done.includes('rail') || (V.proj && V.proj.id === 'rail');
    const RI = railInfo();
    if (rail && CURMAP && RI.ok) {
      // echter Bahnhof am vorhandenen Gleis (Gleise sind in die Geländetextur gemalt)
      const st = this.instModel(this.model('bahnhof', makeTrainStation), RI.x, th(G, RI.x, RI.z), RI.z, RI.rot + (RI.side > 0 ? Math.PI : 0)); // Bahnsteig (lokal +z) zum Gleis
      if (!V.done.includes('rail')) { const site = this.siteProps(0, 0, 30); site.position.set(0, 0, -8); st.add(site); }
      grp.add(st);
    } else if (rail && !CURMAP) {
      // Gleis über die ganze Breite
      const B = new GB(), N = 128;
      for (let i = 0; i < N; i++) {
        const x0 = i * WORLD / N, x1 = (i + 1) * WORLD / N, xm = (x0 + x1) / 2, y = th(G, xm, RAIL_Z);
        B.box(x1 - x0 + 0.2, 0.6, 4.4, xm, y - 0.2, RAIL_Z, 0x8a8278);
        for (const dz of [-0.75, 0.75]) B.box(x1 - x0 + 0.2, 0.18, 0.14, xm, y + 0.4, RAIL_Z + dz, 0x5a5f66);
        for (let t = 0; t < 8; t++) B.box(0.3, 0.12, 2.6, x0 + (t + 0.5) * (x1 - x0) / 8, y + 0.32, RAIL_Z, 0x6b4229);
      }
      for (let x = 60; x < WORLD; x += 60) { const y = th(G, x, RAIL_Z - 4); B.cyl(0.12, 0.15, 7, 5, x, y, RAIL_Z - 4, 0x6b6f76); B.box(0.15, 0.15, 3.6, x, y + 6.6, RAIL_Z - 2.3, 0x6b6f76); }
      const me = new THREE.Mesh(B.build(), this.matBody); me.receiveShadow = true; grp.add(me);
      const st = this.instModel(this.model('bahnhof', makeTrainStation), STATION.x, th(G, STATION.x, RAIL_Z - 5), RAIL_Z - 5, 0);
      if (!V.done.includes('rail')) { const site = this.siteProps(0, 0, 30); site.position.set(0, 0, -8); st.add(site); }
      grp.add(st);
    }
    if (V.proj) {
      const vf = villageFocus();
      const at = V.proj.id === 'road' ? { x: vf.x + 26, z: vf.z - 20 } : V.proj.id === 'bus' ? { x: SPAWN.x + 30, z: SPAWN.z + 22 } : null;
      if (at) { const site = this.siteProps(0, 0, 14); site.position.set(at.x, th(G, at.x, at.z), at.z); grp.add(site); }
    }
    // Häuser und Bahnhof je Material zusammengeführt (Lichter bleiben an ihren Gruppen)
    grp.userData.merged = this.mergeStatics(this.collectStatics(grp, true), BCELL);
    for (const me of grp.userData.merged) grp.add(me);
    this.root.add(grp);
    this.castersDirty = true; this.nightList = null;
  },
  buildTraffic() {
    const mk = (geo, n) => { const im = this.instBody(geo, n); im.castShadow = true; im.count = 0; this.root.add(im); return im; };
    const car = makeAuto('kombi', 1); // Urlauber: Kombi mit Skibox auf der Reling
    this.carMesh = mk(car.lack, 60); // Lack: je Auto eingefärbt
    this.carRest = mk(car.rest, 60); this.carRest.castShadow = false; this.carBox = mk(makeSkibox(), 60); this.carBox.castShadow = false; // Scheiben, Räder, Lichter: feste Farben
    this.busMesh = mk(makeBus(), 8);
    const t = makeTrain();
    this.train = new THREE.Group();
    const b = new THREE.Mesh(t.body, this.matBody); b.castShadow = true;
    this.train.add(b, new THREE.Mesh(t.win, this.matWin)); this.train.visible = false;
    this.train.userData.bewegt = true; this.root.add(this.train);
    this.cars = []; this.buses = []; this.trainSt = null; this.lastT = null;
  },
  // Verkehrswege: Hälften der Hauptstraße vom Ort nach außen (fiktiv: die Zufahrt von Süden)
  trafficRoutes() {
    if (this._routes && this._routes.map === (CURMAP && CURMAP.id)) return this._routes;
    const mk = (pts) => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, len: cum[cum.length - 1] }; };
    const R = { map: CURMAP && CURMAP.id, roads: [], rail: null, stop: 0 };
    if (!CURMAP) {
      R.roads.push(mk([[VILLAGE.x, SPAWN.z + 26], [VILLAGE.x, WORLD]]));
      R.rail = mk([[-150, RAIL_Z], [WORLD + 200, RAIL_Z]]); R.stop = STATION.x + 30 + 150;
    } else {
      const RANK = { motorway: 5, trunk: 4, primary: 3, secondary: 2, tertiary: 1 };
      const roads = CURMAP.roads.filter((r) => RANK[r.k]);
      const town = [VILLAGE.x, VILLAGE.z];
      const best = (list, rank) => { let bi = -1, bd = Infinity; list.forEach((r, i) => { if (rank(r) < 1) return; const P = r.p || r; for (let k = 0; k < P.length - 1; k++) { const d = distSeg(town[0], town[1], P[k][0], P[k][1], P[k + 1][0], P[k + 1][1])[0] - rank(r) * 120; if (d < bd) { bd = d; bi = i; } } }); return bi; };
      const halves = (list, i0, rank) => {
        if (i0 < 0) return [];
        const pts = (i) => (list[i].p ? Maps.strNetz(CURMAP).W[CURMAP.roads.indexOf(list[i])].q : list[i]); // Autos fahren auf der geglätteten Linie
        const key = (q) => q[0] + ',' + q[1], ends = new Map();
        list.forEach((r, i) => { const P = pts(i); for (const q of [P[0], P[P.length - 1]]) { const k = key(q); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
        const used = new Set([i0]);
        const grow = (from) => {
          const out = [from]; let cur = from;
          for (let g = 0; g < 400; g++) {
            const c = (ends.get(key(cur)) || []).filter((i) => !used.has(i));
            if (!c.length) break;
            c.sort((a, b) => rank(list[b]) - rank(list[a]) || pts(b).length - pts(a).length);
            const i = c[0]; used.add(i);
            const P = pts(i), fw = key(P[0]) === key(cur), seq = fw ? P.slice(1) : P.slice(0, -1).reverse();
            out.push(...seq); cur = out[out.length - 1];
          }
          return out;
        };
        const P = pts(i0);
        // Startstück am Ort teilen
        let bk = 0, bu = 0, bd = Infinity;
        for (let k = 0; k < P.length - 1; k++) { const [d, u] = distSeg(town[0], town[1], P[k][0], P[k][1], P[k + 1][0], P[k + 1][1]); if (d < bd) { bd = d; bk = k; bu = u; } }
        const mid = [lerp(P[bk][0], P[bk + 1][0], bu), lerp(P[bk][1], P[bk + 1][1], bu)];
        const a = [mid, ...P.slice(0, bk + 1).reverse()], b = [mid, ...P.slice(bk + 1)];
        const ga = grow(a[a.length - 1]), gb = grow(b[b.length - 1]);
        return [a.concat(ga.slice(1)), b.concat(gb.slice(1))].filter((h) => h.length > 1);
      };
      R.roads = halves(roads, best(roads, (r) => RANK[r.k]), (r) => RANK[r.k]).map(mk).filter((h) => h.len > 300);
      const ri = railInfo();
      if (ri.ok) {
        const rails = CURMAP.rails, i0 = rails.indexOf(ri.line);
        const h = halves(rails, i0, () => 1);
        if (h.length === 2) { const full = mk([...h[0].slice().reverse(), ...h[1].slice(1)]); R.rail = full; R.stop = mk(h[0]).len + 30; }
      }
    }
    this._routes = R;
    return R;
  },
  routeAt(r, s, off) {
    s = clamp(s, 0, r.len);
    let i = 1; while (i < r.cum.length - 1 && r.cum[i] < s) i++;
    const a = r.pts[i - 1], b = r.pts[i], L = r.cum[i] - r.cum[i - 1] || 1, u = (s - r.cum[i - 1]) / L;
    const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    return { x: lerp(a[0], b[0], u) - tz * off, z: lerp(a[1], b[1], u) + tx * off, tx, tz };
  },
  // Liegt der Punkt in einer Galerie (zwischen den Portalen unter einer Piste)? Fahrzeuge werden dort nicht gezeichnet.
  // pad: halbe Fahrzeuglänge – erst ausblenden, wenn es ganz hinter dem Portal ist
  inGallery(x, z, pad) {
    for (const g of this.galList || []) {
      const dx = x - g.x, dz = z - g.z;
      if (Math.abs(dx * g.dx + dz * g.dz) < g.half - pad && Math.abs(dx * g.dz - dz * g.dx) < g.hw + 6) return true;
    }
    return false;
  },
  updateTraffic(dt) {
    const G = this.G, V = G.village;
    if (!this.carMesh || !V) return;
    const t = G.time, prev = this.lastT ?? t; this.lastT = t;
    const dm = t >= prev ? t - prev : 0;
    const move = G.speed > 0 ? Math.min(3, G.speed) : 0;
    const RT = this.trafficRoutes(), faehrt = Verkehr.tick(dt); // beim Selbstfahren zeigt verkehr.js den Verkehr, diese Autos und Busse bleiben dann unsichtbar
    // Autos: morgens Anreise, abends Abreise
    const guests = G.plan ? G.plan.total : 0;
    const rate = clamp(guests / 500, 0.15, 2.2) * (V.done.includes('road') ? 1.1 + 0.2 * villageLevel(G, 'road') : 1);
    const inb = t > 470 && t < 780, outb = t > 900 && t < 1110;
    if (RT.roads.length && (inb || outb) && G.season && dm > 0 && Math.random() < dm * rate * 0.5 && this.cars.length < 60) {
      this.cars.push({ d: 0, h: Math.floor(Math.random() * RT.roads.length), dir: inb ? 1 : -1, sp: 13 + Math.random() * 4, col: pick([0xc8443a, 0x2f74e0, 0xeeeeee, 0x3b3b4a, 0x7a8a99, 0x2f9d6a, 0xf2c230, 0x18202a]) });
    }
    // Skibus im Takt
    if (RT.roads.length && V.done.includes('bus') && dm > 0) {
      const bl = villageLevel(G, 'bus'), tak = bl >= 3 ? [500, 520, 540, 560, 580, 600, 620, 640, 660, 960, 980, 1000, 1020, 1040, 1060, 1080] : bl >= 2 ? [500, 520, 540, 560, 580, 620, 660, 960, 980, 1000, 1040, 1080] : [500, 540, 580, 620, 660, 960, 1000, 1040, 1080];
      for (const T0 of tak) if (prev < T0 && t >= T0 && this.buses.length < 8 + 4 * (bl - 1)) this.buses.push({ d: 0, h: Math.floor(Math.random() * RT.roads.length), dir: 1, sp: 11, wait: 0, back: T0 > 900 });
    }
    const c = this._c, m = this._m, q = this._q, e = this._e, v = this._v, sc = this._s.set(1, 1, 1);
    // Position auf einer Straßenhälfte: Anreise von außen zum Ort, Abreise vom Ort nach außen (Rechtsverkehr)
    const place = (o, lane) => {
      const r = RT.roads[o.h] || RT.roads[0], s0 = o.dir > 0 ? r.len - o.d : o.d, p = this.routeAt(r, s0, o.dir > 0 ? lane : -lane);
      const dx = o.dir > 0 ? -p.tx : p.tx, dz = o.dir > 0 ? -p.tz : p.tz;
      e.set(0, -Math.atan2(dz, dx), 0); q.setFromEuler(e);
      m.compose(v.set(p.x, this.brueckY(p.x, p.z) ?? (this.bankN ? this.walkH(clamp(p.x, 0, WORLD), clamp(p.z, 0, WORLD)) : th(G, clamp(p.x, 0, WORLD), clamp(p.z, 0, WORLD))) + 0.1, p.z), q, sc);
      hid = faehrt || this.inGallery(p.x, p.z, lane < -2.3 ? 6 : 2.5);
      return r.len;
    };
    let n = 0, hid = false;
    for (const a of this.cars) {
      if (!(a.wx !== undefined && Fahrt.imWeg(a))) a.d += a.sp * move * dt; // wartet, wenn man mit Quad oder Skidoo vor ihm steht
      const L = place(a, -2.2); a.wx = hid ? undefined : m.elements[12]; a.wz = m.elements[14]; a.wh = Math.atan2(m.elements[2], m.elements[0]);
      if (a.d >= L) a.dead = true;
      if (hid) continue;
      c.set(a.col); this.carMesh.setMatrixAt(n, m); this.carRest.setMatrixAt(n, m); this.carBox.setMatrixAt(n, m); this.setInstCol(this.carMesh, n, c.r, c.g, c.b); Schilder.nah(m, a); n++;
    }
    this.cars = this.cars.filter((a) => !a.dead);
    this.flushInst(this.carMesh, n); this.flushInst(this.carRest, n); this.flushInst(this.carBox, n);
    n = 0;
    for (const b of this.buses) {
      const L = (RT.roads[b.h] || RT.roads[0]).len;
      if (b.wait > 0) { b.wait -= dt * move; if (b.wait <= 0) { b.dir = -1; b.d = 0; } }
      else {
        b.d += b.sp * move * dt;
        if (b.dir > 0 && b.d >= L) { b.wait = 6; b.d = L; }
        else if (b.dir < 0 && b.d >= L) b.dead = true;
      }
      place(b, -2.4);
      if (!hid) this.busMesh.setMatrixAt(n++, m);
    }
    this.buses = this.buses.filter((b) => !b.dead);
    this.flushInst(this.busMesh, n);
    // Zug: hält morgens und abends im Bahnhof
    if (V.done.includes('rail') && RT.rail) {
      if (!this.trainSt && dm > 0) for (const T0 of [490, 550, 610, 670, 730, 980, 1040, 1100]) if (prev < T0 && t >= T0) this.trainSt = { s: 0, wait: 0, stopped: false };
      const T = this.trainSt;
      if (T) {
        if (!T.stopped) {
          const dist = RT.stop - T.s, sp = clamp(dist / 6, 3, 28);
          T.s += sp * move * dt;
          if (dist < 0.5) { T.stopped = true; T.wait = 10; }
        } else if (T.wait > 0) T.wait -= dt * move;
        else { T.sp = Math.min(28, (T.sp || 2) + dt * move * 3); T.s += T.sp * move * dt; if (T.s > RT.rail.len) this.trainSt = null; }
        const p = this.routeAt(RT.rail, T.s, 0);
        this.train.visible = !this.inGallery(p.x, p.z, -4);
        this.train.position.set(p.x, th(G, clamp(p.x, 0, WORLD), clamp(p.z, 0, WORLD)) + 0.5, p.z);
        this.train.rotation.y = -Math.atan2(p.tz, p.tx);
      } else this.train.visible = false;
    } else this.train.visible = false;
  },

  // ---------- Objekte abgleichen ----------
  syncAll() {
    const G = this.G;
    const live = new Set();
    for (const b of G.buildings) { live.add(b.id); this.syncBuilding(b); }
    for (const l of G.lifts) { live.add(l.id); this.syncLift(l); }
    this.syncFelsen(); this.syncCrosses();
    this.bridgeList(); // vor den Wegen: ihre Bänder liegen auf den Brücken
    this.bankPrep(); // Hindernisse für die Schneebank der Bänder
    if (this.roadT) this.strBankNeu();
    for (const p of G.paths) { live.add(p.id); this.syncPath(p); }
    this.syncCuts();
    for (const [id, o] of this.objs) if (!live.has(id)) {
      this.drop(o.group); this.drop(o.extra); this.bankSet(id, null);
      if (o.cell != null) (this.cellDirty || (this.cellDirty = new Set())).add(o.cell);
      this.objs.delete(id);
    }
    this.flushBuildingCells();
    this.buildPoles();
    this.buildGalleries();
    this.buildBridges();
    this.syncVillage();
    this.syncTown();
    this.updateLiftLod(true);
    Xmas.touch(); // Weihnachtsschmuck: steht nach dem Umbau etwas im Weg?
    this.castersDirty = true; this.nightList = null;
  },
  syncBuilding(b) {
    const o = this.objs.get(b.id);
    const lv = b.level || 1;
    const cap = b.type === 'teich' ? waterCap(this.G) : 0, fill = cap ? clamp((this.G.water || 0) / cap, 0, 1) : 0;
    const sig = b.x + ',' + b.z + ',' + b.rot + ',' + b.y + ',' + lv + ',' + (b.build ? b.build.days : '') + (b.type === 'teich' ? ',' + Math.round(fill * 20) + this.G.season : '') + (b.ex !== undefined ? ',' + b.ex + ',' + b.ez + ',' + b.ey : '');
    if (o && o.sig === sig) return;
    if (!this.cellDirty) this.cellDirty = new Set();
    if (o) { this.drop(o.group); this.drop(o.extra); if (o.cell != null) this.cellDirty.add(o.cell); }
    const course = BUILDINGS[b.type].course, zip = BUILDINGS[b.type].zip;
    const grp = course ? this.courseModel(b.x, b.y, b.z, b.rot) : zip ? this.zipModel(b, lv) : this.instModel(this.model('b-' + b.type + lv, () => makeBuilding(b.type, lv)), b.x, b.y, b.z, b.rot);
    grp.userData.ref = b;
    const ms = BUILDINGS[b.type].ms || 1;
    grp.scale.setScalar(ms);
    if (b.build && course) {
      // Rennstrecke: Baustelle an Start und Ziel, die Teile stehen schon
      for (const lz of [-COURSE_END, COURSE_END]) {
        const x = b.x - lz * Math.sin(b.rot), z = b.z + lz * Math.cos(b.rot), site = this.siteProps(0, 0, 12);
        site.position.set(8, th(this.G, x, z) - b.y, lz); grp.add(site);
      }
    } else if (b.build && zip) {
      // Zip-Line: Baustelle an beiden Plattformen (die Gruppe liegt im Ursprung, nicht stauchen)
      for (const [x, y, z] of [[b.x, b.y, b.z], [b.ex, b.ey, b.ez]]) { const site = this.siteProps(0, 0, 9); site.position.set(x, y, z); grp.add(site); }
    } else if (b.build) {
      const prog = 1 - b.build.days / b.build.total;
      grp.scale.y = ms * (b.build.upgrade ? 1 : 0.15 + 0.7 * prog);
      const d = BUILDINGS[b.type];
      const site = this.siteProps(0, 0, Math.max(d.w, d.d) * 0.7 + 4);
      site.position.set(0, 0, 0); site.scale.set(1 / ms, 1 / grp.scale.y, 1 / ms);
      grp.add(site);
    }
    if (b.type === 'teich' && !b.build) {
      if (!this.pondGeo) { this.pondGeo = new THREE.CircleGeometry(1, 40); this.pondGeo.rotateX(-Math.PI / 2); this.pondGeo.shared = true; }
      const w = new THREE.Mesh(this.pondGeo, this.waterMat);
      const f = lerp(0.78, 0.9, fill);
      w.scale.set(21 * f, 1, 15 * f); w.position.y = 0.32 + fill * 1.9; w.receiveShadow = true;
      grp.add(w);
    }
    if (b.type === 'flutlicht' && !b.build) {
      const d = new THREE.Mesh(this.drapedDisc(b.x, b.z, bDef(b).radius), glowBlend(new THREE.MeshBasicMaterial({ map: this.lightPoolTex, transparent: true, depthWrite: false, opacity: 0, fog: false })));
      d.userData.pool = true; d.renderOrder = 2;
      grp.userData.poolMesh = d; this.root.add(d);
    }
    // fertige Gebäude: Modellteile werden je Zelle zusammengeführt gezeichnet (Gruppe behält Lichter usw.)
    let parts = null, cell = null;
    if (!b.build) { parts = this.collectStatics(grp, true); cell = Math.floor(b.x / BCELL) + ',' + Math.floor(b.z / BCELL); this.cellDirty.add(cell); }
    this.root.add(grp);
    this.objs.set(b.id, { group: grp, sig, extra: grp.userData.poolMesh, parts, cell });
  },
  // Rennstrecke (Zeitmessanlage): Starthaus, Slalomtore und Ziel als einzelne Modelle, jedes auf dem Gelände an seiner
  // Stelle (die Strecke ist COURSE_LEN m lang und folgt dem Hang). Gruppe in der Mitte (x, y, z), lokal +z = bergab.
  courseModel(x, y, z, rot, opts = {}) {
    const G = this.G, grp = new THREE.Group(), s = Math.sin(rot), c = Math.cos(rot);
    grp.position.set(x, y, z); grp.rotation.y = -rot;
    const put = (key, lx, lz) => {
      const wx = x + lx * c - lz * s, wz = z + lx * s + lz * c;
      grp.add(this.instModel(this.model('b-' + key, () => makeBuilding(key)), lx, th(G, wx, wz) - y, lz, 0, opts));
    };
    put('zm-start', 0, -COURSE_END - 2);
    const z0 = -COURSE_END + 16, z1 = COURSE_END - 22, n = Math.max(2, Math.round((z1 - z0) / 24));
    for (let k = 0; k <= n; k++) put(k % 2 ? 'zm-gate-b' : 'zm-gate-r', k % 2 ? 2.6 : -2.6, lerp(z0, z1, k / n));
    put('zm-finish', 0, COURSE_END);
    return grp;
  },
  // Zip-Line: Startturm und Landeturm (beide in Seilrichtung gedreht) und Seil(e) dazwischen; Gruppe im Ursprung,
  // alles in Weltkoordinaten. Im Bau noch ohne Seil. opts.ghost: Vorschau (ohne Lichter).
  zipModel(b, lv, opts = {}) {
    const grp = new THREE.Group(), ropes = (lv > 1 ? BLEVELS.zipline[lv - 2].ropes : 0) || BUILDINGS.zipline.ropes;
    grp.add(this.instModel(this.model('b-zipline' + lv, () => makeBuilding('zipline', lv)), b.x, b.y, b.z, b.rot, opts));
    grp.add(this.instModel(this.model('b-zip-end' + Math.min(lv, 2), () => makeBuilding('zip-end', lv)), b.ex, b.ey, b.ez, b.rot, opts));
    if (b.build && !opts.ghost) return grp;
    const r = zipRope(b.x, b.z, b.y, b.ex, b.ez, b.ey), n = Math.max(12, Math.ceil(r.len / 15)), R = 0.05;
    const pos = [], idx = [], lin = [];
    for (let i = 0; i < ropes; i++) {
      const off = ropes > 1 ? (i ? 1 : -1) * ZIP.ropeGap / 2 : 0, P = [];
      for (let k = 0; k <= n; k++) { const u = k / n; P.push([lerp(r.x0, r.x1, u) - r.dz * off, zipY(r, u), lerp(r.z0, r.z1, u) + r.dx * off]); }
      for (let k = 0; k < n; k++) lin.push(...P[k], ...P[k + 1]); // 1-Pixel-Linie für die Fernsicht
      for (const [ox, oy] of [[R, 0], [0, R]]) {
        const base = pos.length / 3;
        for (const q of P) pos.push(q[0] + r.dz * ox, q[1] - oy, q[2] - r.dx * ox, q[0] - r.dz * ox, q[1] + oy, q[2] + r.dx * ox);
        for (let k = 0; k < n; k++) { const q = base + k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx);
    if (!this.ropeMat) this.ropeMat = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
    grp.add(new THREE.Mesh(rg, this.ropeMat));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lin, 3));
    if (!this.zipLineMat) this.zipLineMat = new THREE.LineBasicMaterial({ color: 0x2a2a30 });
    grp.add(new THREE.LineSegments(lg, this.zipLineMat));
    return grp;
  },
  // Mittellinie der Rennstrecke (Weltpunkte alle 10 m) für Markierungen
  coursePts(x, z, rot) {
    const s = Math.sin(rot), c = Math.cos(rot), out = [];
    for (let lz = -COURSE_LEN / 2; lz <= COURSE_LEN / 2; lz += 10) out.push({ x: x - lz * s, z: z + lz * c });
    return out;
  },
  // ---------- Böschungen mit Stützmauer ----------
  // Am Hang wird unter Gebäuden breit eingeebnet (applyLevel); das grobe Geländeraster (25–50 m) kann dahinter keine
  // scharfe Kante zeigen. Deshalb bergseitig: Natursteinmauer direkt am Gebäude und dahinter eine fein aufgelöste,
  // steile Böschung, die von der Mauerkrone zum natürlichen Gelände (G.H0) ansteigt und das Raster dort überdeckt –
  // mit dem Geländematerial, also Schnee/Wiese wie ringsum. Nicht dort, wo Pisten, Wege, Liftstationen oder andere
  // Häuser im Weg wären. Eigener Durchgang mit eigener Kennzahl (syncCuts), damit Gebäude nicht ständig neu entstehen.
  CUT: { dw: 1.2, k: 1.15, kf: 0.75, ts: 2.5, ds: 2, wallMax: 4, min: 1.2 },
  // Schneebank: Pisten und Rodelbahnen quer zum Hang liegen als flachere Spur im Schnee (buildRibbon/bankRows).
  // keep: Querneigung, die bleibt; max: größte Anhebung an der Talkante (m); run: Böschung, m waagerecht je m Höhe;
  // smooth: Glättung längs über ± Reihen; fade: Auslauf an den Pistenenden (m); ramp: Auslauf an Einmündungen, Stationen,
  // Gebäuden, Brücken (m); min: darunter keine Bank; cell: Zellgröße des Ortsrasters für walkH (m)
  BANK: { keep: 0.08, max: 6, run: 1.5, smooth: 5, fade: 30, ramp: 15, min: 0.25, cell: 16 },
  // Hindernisse im Böschungsbereich: Pisten, Wege und Liftstationen nehmen die Böschung in ihrer ganzen Richtung weg
  // (sonst läge die Piste in einem Graben), Häuser nur um sich herum
  cutObstacles(b, R) {
    const G = this.G, sector = [], local = [];
    const add = (list, x, z, r) => { const d = Math.hypot(x - b.x, z - b.z); if (d < R + r) list.push([x, z, r, Math.atan2(z - b.z, x - b.x), d]); };
    for (const p of G.paths) for (let k = 0; k < p.pts.length; k++) add(sector, p.pts[k].x, p.pts[k].z, (p.width || 4) / 2 + 4);
    for (const l of G.lifts) for (const st of liftStations(l)) add(sector, st.x, st.z, Math.max(st.w, st.d) / 2 + 4);
    for (const o of G.buildings) if (o !== b) add(local, o.x, o.z, Math.max(BUILDINGS[o.type].w, BUILDINGS[o.type].d) / 2 + 2);
    for (const d of G.decor || []) add(local, d.x, d.z, Math.max(d.w || 12, d.d || 12) / 2 + 2);
    for (const h of villageBuilt(G)) add(local, h.x, h.z, 10);
    return { sector, local };
  },
  cutFor(b, obsIn) {
    const d = BUILDINGS[b.type], G = this.G, C = this.CUT;
    if (d.w <= 6 || d.course || b.type === 'teich' || !G.H0) return null;
    const c = Math.cos(b.rot), s = Math.sin(b.rot), y0 = b.y, dMax = CELL * 3 + 12, hx = d.w / 2, hz = d.d / 2;
    // nur Gebäude, deren Einebnung bloß abträgt (neu seit 2.55.2); ältere haben ihr Plateau noch im groben Gelände
    const own = G.levels.find((o) => o.cut && Math.abs(o.x - b.x) < 0.05 && Math.abs(o.z - b.z) < 0.05);
    if (!own) return null;
    const Hb = this.cutBase(own, Math.hypot(hx + dMax, hz + dMax));
    const toW = (lx, lz) => [b.x + lx * c - lz * s, b.z + lx * s + lz * c];
    const obs = obsIn || this.cutObstacles(b, Math.hypot(hx, hz) + dMax);
    // Richtung zu Pisten/Wegen/Stationen: Böschung weg, über gut 20° weich auslaufend. Die vielen Pistenpunkte werden
    // vorab zu wenigen Winkelbereichen zusammengefasst (sonst je Gitterpunkt hunderte Vergleiche)
    const iv = [];
    for (const [, , r, a, dd] of obs.sector) { const w = Math.asin(Math.min(1, r / Math.max(dd, r))) + 0.12; iv.push([a - w, a + w]); }
    for (const [lo, hi] of iv.slice()) { if (lo < -Math.PI) iv.push([lo + Math.PI * 2, hi + Math.PI * 2]); if (hi > Math.PI) iv.push([lo - Math.PI * 2, hi - Math.PI * 2]); }
    iv.sort((p, q) => p[0] - q[0]);
    const sect = [];
    for (const v of iv) { const L = sect[sect.length - 1]; if (L && v[0] <= L[1]) L[1] = Math.max(L[1], v[1]); else sect.push([v[0], v[1]]); }
    // Übergang als Bogenlänge: mindestens 10 m und doppelt so breit wie die Böschung hoch ist (keine Abbruchkanten)
    const mask = (x, z, hgt = 0) => {
      if (!sect.length) return 1;
      const a = Math.atan2(z - b.z, x - b.x); let dmin = 9;
      for (const [lo, hi] of sect) { const dd = a < lo ? lo - a : a > hi ? a - hi : 0; if (dd < dmin) dmin = dd; }
      return smoothstep(0, 10 + 2 * hgt, dmin * Math.hypot(x - b.x, z - b.z));
    };
    // Häuser: Böschung läuft um sie herum aus, umso flacher, je höher sie wäre (keine Abbruchkanten)
    const near = (x, z, hgt) => { let m = 1; const bl = Math.max(6, hgt * 2); for (const [ox, oz, r] of obs.local) { const dd = Math.hypot(ox - x, oz - z); if (dd < r + bl) m = Math.min(m, smoothstep(r, r + bl, dd)); } return m; };
    // Mauerhöhe am Punkt der Mauerlinie (Abstand dw um das Gebäude), der (lx, lz) am nächsten liegt
    const wallH = (lx, lz) => {
      const qx = Math.max(0, Math.abs(lx) - hx), qz = Math.max(0, Math.abs(lz) - hz), e = Math.hypot(qx, qz) || 1;
      const nx = clamp(lx, -hx, hx) + Math.sign(lx) * qx / e * C.dw, nz = clamp(lz, -hz, hz) + Math.sign(lz) * qz / e * C.dw;
      const [x, z] = toW(nx, nz), raw = th0(G, x, z, Hb) - y0; if (this.inFels(x, z)) return 0;
      return Math.min(C.wallMax, raw) * smoothstep(C.min, C.min + 1, raw) * mask(x, z);
    };
    const memo = new Map();
    const st = C.ds, ex = hx + dMax, ez = hz + dMax, nx = Math.ceil(2 * ex / st) + 1, nz = Math.ceil(2 * ez / st) + 1;
    const V = new Float32Array(nx * nz), R = new Float32Array(nx * nz), up = new Uint8Array(nx * nz), X = new Float32Array(nx * nz), Z = new Float32Array(nx * nz), NT = new Float32Array(nx * nz).fill(NaN);
    let any = false;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const lx = -ex + i * st, lz = -ez + j * st, k = j * nx + i, [x, z] = toW(lx, lz), rend = this.surfH(x, z);
      X[k] = x; Z[k] = z; R[k] = rend; V[k] = rend;
      if (this.inFels(x, z)) { V[k] = rend - 0.8; continue; } // feines Felsgelände (fels.js) stellt den Hang selbst wieder her (felsSync)
      const e = Math.hypot(Math.max(0, Math.abs(lx) - hx), Math.max(0, Math.abs(lz) - hz));
      let y;
      if (e < C.dw - 0.01) y = Math.max(rend, y0); // Plateau unter dem Gebäude
      else {
        // bergseitig Einschnitt (Mauer, dann steile Böschung bis zum natürlichen Gelände), talseitig Aufschüttung
        const nat = this.surfH0(x, z, memo, Hb);
        NT[k] = nat;
        if (Math.abs(nat - rend) < 0.05 && Math.abs(nat - y0) > (e - C.dw) * C.kf + 0.05) continue; // unverändert und außerhalb der Aufschüttung
        const h = wallH(lx, lz);
        if (nat >= y0) {
          // Einschnitt: zu Pisten/Wegen hin weich weggenommen (die Piste liegt auf dem abgetragenen Gelände)
          const tgt = Math.min(nat, y0 + h + (e - C.dw) * C.k);
          y = rend + Math.max(0, tgt - rend) * near(x, z, Math.abs(tgt - rend)) * mask(x, z, Math.abs(tgt - rend));
        } else {
          // Aufschüttung: nie ganz weg (sonst schwebt das Plateau), zu Pisten/Wegen und Häusern hin nur steiler und schmaler.
          // Wo das Raster unter das natürliche Gelände abgesenkt ist, dieses nur außerhalb der Pistenrichtungen wieder
          // aufbauen wie beim Einschnitt (sonst läge es als Platte über Pisten, die auf dem abgesenkten Gelände liegen)
          const m = Math.max(0.12, Math.min(mask(x, z, y0 - nat), near(x, z, y0 - nat))), dn = nat - rend;
          const back = dn > 0 ? rend + dn * near(x, z, dn) * mask(x, z, dn) : rend;
          y = Math.max(rend, back, y0 - (e - C.dw) * C.kf / m);
        }
      }
      V[k] = y; if (y - rend > 0.05) { up[k] = 1; any = true; }
    }
    const walls = [];
    // Mauer: je Seite durchgehende Abschnitte (an den Ecken bis zur Nachbarseite verlängert)
    for (const [ax, sgn] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
      const half = ax === 'x' ? hx : hz, len = (ax === 'x' ? hz : hx) * 2 + C.dw * 2, n = Math.max(2, Math.round(len / C.ts));
      for (let i = 0; i < n; i++) {
        const t = -len / 2 + (i + 0.5) * len / n, lx = ax === 'x' ? sgn * (half + C.dw) : t, lz = ax === 'x' ? t : sgn * (half + C.dw);
        const wx = ax === 'x' ? sgn * (half + C.dw) : clamp(t, -hx, hx), wz = ax === 'x' ? clamp(t, -hz, hz) : sgn * (half + C.dw);
        const h = wallH(wx, wz), seg = { lx: ax === 'x' ? lx - sgn * 0.4 : lx, lz: ax === 'x' ? lz : lz - sgn * 0.4, sx: ax === 'x' ? 0.8 : len / n + 0.06, sz: ax === 'x' ? len / n + 0.06 : 0.8 };
        if (h >= 0.5) walls.push({ ...seg, h, y: -0.8 });
      }
    }
    if (!any && !walls.length) return null;
    // nur Zellen mit angehobenen Ecken; Punkte neu durchnummeriert
    // Zellen mit angehobener Ecke und ihre Nachbarn (damit der Rand flach auf dem Gelände ausläuft)
    const cell = new Uint8Array(nx * nz);
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i;
      if (!(up[k] || up[k + 1] || up[k + nx] || up[k + nx + 1])) continue;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx - 1 && jj < nz - 1) cell[jj * nx + ii] = 1; }
    }
    // Normalen: Punkte auf dem Gelände wie das gezeichnete Netz dort, Punkte auf dem wiederhergestellten Bezugsgelände wie
    // dessen Netz (glatte Eckennormalen wie das Gelände). Sonst zeichnen sich Rand und Flächen als hellere, treppige Felder ab.
    // nrm je Punkt: x, y, z und Gewicht gegenüber der Normalen aus den eigenen Dreiecken (cutMesh)
    const f = this.Q.mesh, sn = this.meshN, sst = CELL / f, TN = this.terrainGeo.attributes.normal.array, tmp = [0, 0, 0];
    const hb = f > 1 ? (ii, jj) => { const q = jj * sn + ii; let v = memo.get(q); if (v === undefined) { v = this.meshHeight(ii * sst, jj * sst, Hb); memo.set(q, v); } return v; } : (ii, jj) => Hb[jj * HN + ii];
    const vnT = (ii, jj, w, o) => { const q = (jj * sn + ii) * 3; o[0] += TN[q] * w; o[1] += TN[q + 1] * w; o[2] += TN[q + 2] * w; };
    const vnB = (ii, jj, w, o) => {
      const a = hb(Math.max(0, ii - 1), jj) - hb(Math.min(sn - 1, ii + 1), jj), c = hb(ii, Math.max(0, jj - 1)) - hb(ii, Math.min(sn - 1, jj + 1)), l = Math.hypot(a, 2 * sst, c);
      o[0] += a / l * w; o[1] += 2 * sst / l * w; o[2] += c / l * w;
    };
    const pos = [], uv = [], uv1 = [], idx = [], nrm = [], map = new Int32Array(nx * nz).fill(-1);
    const vtx = (k) => {
      if (map[k] >= 0) return map[k];
      map[k] = pos.length / 3; pos.push(X[k], V[k] + (up[k] ? 0.04 : 0.02), Z[k]); uv.push(X[k] / WORLD, Z[k] / WORLD); uv1.push(X[k] / 9, Z[k] / 9);
      const dn = Number.isNaN(NT[k]) ? Infinity : Math.abs(V[k] - NT[k]), w = up[k] ? 1 - smoothstep(0.3, 2, dn) : 1;
      if (w > 0) { this.meshNormal(X[k], Z[k], up[k] ? vnB : vnT, tmp); nrm.push(tmp[0], tmp[1], tmp[2], w); } else nrm.push(0, 1, 0, 0);
      return map[k];
    };
    const tri = (a, b1, c1) => {
      const ax0 = pos[b1 * 3] - pos[a * 3], az0 = pos[b1 * 3 + 2] - pos[a * 3 + 2], ax1 = pos[c1 * 3] - pos[a * 3], az1 = pos[c1 * 3 + 2] - pos[a * 3 + 2];
      if (az0 * ax1 - ax0 * az1 > 0) idx.push(a, b1, c1); else idx.push(a, c1, b1);
    };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i;
      if (!cell[k]) continue;
      const a1 = vtx(k), b1 = vtx(k + 1), c1 = vtx(k + nx), d1 = vtx(k + nx + 1);
      tri(a1, c1, b1); tri(b1, c1, d1);
    }
    return { pos, uv, uv1, idx, walls, nrm };
  },
  // Normale des Geländenetzes an (x, z): Eckennormalen vn(i, j, Gewicht, out) im Dreieck gemittelt, aufgeteilt wie surfH
  meshNormal(x, z, vn, out) {
    const n = this.meshN, step = CELL / this.Q.mesh;
    const fx = clamp(x / step, 0, n - 1.0001), fz = clamp(z / step, 0, n - 1.0001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    out[0] = out[1] = out[2] = 0;
    if (tx + tz <= 1) { vn(i, j, 1 - tx - tz, out); vn(i + 1, j, tx, out); vn(i, j + 1, tz, out); } else { vn(i + 1, j + 1, tx + tz - 1, out); vn(i, j + 1, 1 - tx, out); vn(i + 1, j, 1 - tz, out); }
    const l = Math.hypot(out[0], out[1], out[2]) || 1; out[0] /= l; out[1] /= l; out[2] /= l;
    return out;
  },
  // Bezugsgelände der Böschung: alle Einebnungen außer der eigenen (own). Mit dem ganz natürlichen Gelände (G.H0) baute
  // sie auch wieder auf, was Liftstationen und Nachbargebäude abgetragen haben: als Platte über deren Pisten und Plätzen,
  // am Rand mit einer gezackten Kante. Nur Einebnungen in Reichweite R (samt Spline-Einfluss des Netzes) zählen.
  cutBase(own, R) {
    const G = this.G, Hb = Float32Array.from(G.H0), T = { H: Hb };
    for (const op of G.levels) {
      if (op === own || op.h === undefined) continue;
      if (Math.hypot(op.x - own.x, op.z - own.z) > R + Math.hypot(op.w, op.d) / 2 + (op.pad ?? 10) + CELL * 4) continue;
      applyLevel(T, op, false);
    }
    return Hb;
  },
  cutMesh(b, cut) {
    const grp = new THREE.Group();
    if (cut.idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(cut.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(cut.uv, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(cut.uv1, 2));
      g.setIndex(cut.idx); g.computeVertexNormals(); g.computeBoundingSphere();
      // Normalen wie das Gelände darunter bzw. das wiederhergestellte Bezugsgelände (cutFor), auf Böschungen die eigenen
      const N = g.attributes.normal.array, M = cut.nrm;
      for (let v = 0; v < M.length / 4; v++) {
        const w = M[v * 4 + 3]; if (!w) continue;
        const a = N[v * 3] + (M[v * 4] - N[v * 3]) * w, b = N[v * 3 + 1] + (M[v * 4 + 1] - N[v * 3 + 1]) * w, c = N[v * 3 + 2] + (M[v * 4 + 2] - N[v * 3 + 2]) * w, l = Math.hypot(a, b, c) || 1;
        N[v * 3] = a / l; N[v * 3 + 1] = b / l; N[v * 3 + 2] = c / l;
      }
      const m = new THREE.Mesh(g, this.terrainMat); m.receiveShadow = true; grp.add(m);
    }
    if (cut.walls.length) {
      const B = new GB(), R = new GB();
      for (const w of cut.walls) {
        const { lx, lz, sx, sz } = w;
        B.mt(MT.STONE).box(sx, w.h - w.y, sz, lx, w.y, lz, PAL.stoneD);
        B.box(sx + 0.2, 0.2, sz + 0.2, lx, w.h, lz, 0x8d8a84); // Abdeckung
        R.mt(MT.SNOW).box(sx + 0.1, 0.1, sz + 0.1, lx, w.h + 0.2, lz, PAL.snow);
      }
      const wg = new THREE.Group();
      for (const [gb, mat] of [[B, this.matBody], [R, this.matRoof]]) { const me = new THREE.Mesh(gb.build(), mat); me.castShadow = true; me.receiveShadow = true; wg.add(me); }
      wg.position.set(b.x, b.y, b.z); wg.rotation.y = -b.rot;
      grp.add(wg);
    }
    return grp;
  },
  // ---------- Felswände (echte Karten mit M.cliffs, Maps.cliffPrep) ----------
  // Das Netz liegt an der Wand abgetragen. Je Wandlinie bergseitig ein Felsplateau (natürliches Gelände in Reihen parallel
  // zur Kante, so weit der Abtrag reicht) und die Wand selbst von der Kante senkrecht bis zum abgetragenen Fuß, mit
  // Kalkbänken und Rippen. Beides mit dem Geländematerial (Fels, Schnee auf Absätzen, Bergschatten aus dem Shader),
  // nach Geländekacheln gebündelt (Sichtbarkeitsprüfung). Abstände der Plateaureihen hinter der Kante in m:
  CLIFF_ROWS: [0, 1.5, 4, 8, 14, 22, 32, 45, 60, 78, 100, 125],
  buildCliffs() {
    if (this.cliffGrp) { this.drop(this.cliffGrp); this.cliffGrp = null; }
    if (this.waterU) { const D = CURMAP && CURMAP.boden; this.waterU.uWasT.value.setRGB(...(D ? [0.02, 0.028, 0.014] : [0.025, 0.07, 0.09])); this.waterU.uWasF.value.setRGB(...(D ? [0.05, 0.055, 0.028] : [0.08, 0.15, 0.13])); } // junge Donau: moorig braungrün statt gletscherblau
    if (this.terrU && this.terrU.uRockTint) {
      this.terrU.uRockTint.value = (CURMAP && CURMAP.rockTint) || 1;
      // helle Felsen sind Kalk (Donautal 2,1 → ganz, Dolomiten 1,7 → gut die Hälfte): Streifen, Bänke, Bewuchs (kalkRock)
      this.terrU.uKalk.value = clamp((this.terrU.uRockTint.value - 1.2) / 0.8, 0, 1);
    }
    const C = CURMAP && CURMAP.cl; if (!C || !this.terrainMat) return;
    // kc: Längen wachsen mit gröberem Raster (Sellaronda rund 100 m statt 50 m). Gezeichnet wird je Bündel (16 × 16 über
    // die Karte) ein feines Netz und ab FAR m ein grobes (jede dritte Spalte, jede zweite Wandreihe) aus denselben Punkten.
    const t0 = performance.now(), kc = C.kc || 1, hq = this.Q.mesh > 1, RW = this.CLIFF_ROWS.map((d) => d * kc), NRmax = hq ? 12 : 6, BN = 16, bs = WORLD / BN;
    const cs = (hq ? 6 : 10) * kc, E = 40 * kc, FAR = 1200 * kc, u1s = 1 / (20 * kc);
    const nzz = this.cliffNoise || (this.cliffNoise = makeNoise(9091));
    const yTop = (x, z) => this.surfH(x, z) + cliffAdd(x, z, true);
    const bins = new Map();
    // Bewuchs der Wand (buildTrees setzt ihn mit den Begleitbäumen, nur aus der Nähe): auf Absätzen, wo die Wand nach unten
    // deutlich vorspringt, und am Fuß. Je Baum-Chunk flach [x, y, z, Zufall, Fuß 0/1]; Lage aus der Wand selbst.
    const spots = this.cliffSpots = new Map(), CS0 = TREE_CHUNK, cn0 = Math.ceil(WORLD / CS0);
    const spot = (x, y, z, h, foot) => {
      const ci = Math.floor(x / CS0), cj = Math.floor(z / CS0); if (ci < 0 || cj < 0 || ci >= cn0 || cj >= cn0) return;
      const key = cj * cn0 + ci; let a = spots.get(key); if (!a) spots.set(key, (a = [])); a.push(x, y, z, h, foot);
    };
    for (const ln of C.lines) {
      let wMax = 0; for (const w of ln.W) wMax = Math.max(wMax, w);
      if (wMax < 2) continue;
      const L = ln.L, ncol = Math.max(2, Math.ceil((L + 2 * E) / cs) + 1), NR = 2 * Math.ceil(clamp(Math.ceil(wMax / (5 * kc)), 4, NRmax) / 2), cols = [];
      for (let c = 0; c < ncol; c++) {
        // Spalte: Punkt auf der Kante (über die Enden gerade verlängert), Normale talwärts
        const s = -E + (L + 2 * E) * c / (ncol - 1), sc = clamp(s, 0, L), [px, pz] = ln.at(sc);
        const [ax, az] = ln.at(Math.max(0, sc - 4 * kc)), [bx, bz] = ln.at(Math.min(L, sc + 4 * kc)), dl = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / dl, dz = (bz - az) / dl;
        const x0 = px + dx * (s - sc), z0 = pz + dz * (s - sc), nx = -dz, nz = dx;
        // Plateau: Reihen bergwärts, bis der Abtrag nicht mehr reicht oder die Reihe talseitig einer Wand liegt (Sporn,
        // Gegenseite). Wo sich zwei Plateaus überdecken, liegen beide auf demselben natürlichen Gelände.
        const pl = [];
        for (let r = 0; r < RW.length; r++) {
          const d = RW[r], x = x0 - nx * d, z = z0 - nz * d;
          if (r > 0 && d > 6 * kc && Maps.cliffSide(C, x, z) >= 0) break;
          pl.push(x, yTop(x, z) + 0.05, z);
          if (r > 0 && cliffAdd(x, z, true) < 0.03) break;
        }
        // Normale der letzten Reihe wie das Gelände dort (sonst zeichnet sich der Rand ab)
        const lx = pl[pl.length - 3], lz = pl[pl.length - 1], e = 2 * kc;
        const gx = yTop(lx - e, lz) - yTop(lx + e, lz), gz = yTop(lx, lz - e) - yTop(lx, lz + e), gl = Math.hypot(gx, 2 * e, gz);
        // Wand: von der Kante bis unter das abgetragene Gelände davor; Bänke (waagrecht) und Rippen (senkrecht) nach außen
        const yt = pl[1], yb = Math.min(this.surfH(x0 + nx * 1.5, z0 + nz * 1.5), this.surfH(x0 + nx * 5 * kc, z0 + nz * 5 * kc)) - 1.5;
        const hgt = Math.max(0, yt - yb), A = Math.min(7 * kc, 0.4 + hgt * 0.12), off = new Float32Array(NR + 1);
        // Kalk steht in Pfeilern und Türmen (20–40 m breit) mit schmalen Rinnen dazwischen; oben gerundet (die ersten
        // zwei Reihen springen erst allmählich vor), dazu Rauschen und schwache waagrechte Absätze
        const ph = s / (28 * kc) + nzz.n2(s / 70 / kc, 3.7) * 1.6, pil = smoothstep(0.06, 0.5, Math.abs(Math.sin(ph * Math.PI)));
        for (let r = 1; r <= NR; r++) {
          const y = yt - hgt * r / NR, rt = Math.min(1, r / 2.2);
          off[r] = A * (0.12 + 0.5 * pil * Math.sqrt(rt) + 0.3 * nzz.fbm(s / 6 / kc, y / 4 / kc, 2) + 0.12 * Math.max(0, Math.sin(y * 0.55 / kc + s * 0.02 + nzz.n2(s / 30, y / 30) * 4))) + (r === NR ? 1.5 * kc : 0);
        }
        cols.push({ s, x0, z0, nx, nz, pl, ln: [gx / gl, 2 * e / gl, gz / gl], yt, hgt, off });
        if (s >= 0 && s <= L && hgt > 8) {
          const ix = Math.round(x0 * 4), iz = Math.round(z0 * 4), dy = hgt / NR, gully = 1 - pil;
          for (let r = 1; r < NR; r++) {
            const h = hash01(ix, iz, 60 + r);
            // Absatz: die Wand springt über diese Reihe um mehr als ein Drittel ihrer Höhe vor (flacher als rund 70°);
            // in den Rinnen wächst mehr (dort sammeln sich Erde und Wasser)
            if (((off[r] - off[r - 1]) / dy > 0.35 && h < 0.45) || h < gully * 0.5) spot(x0 + nx * (off[r] - 0.4), yt - dy * r + 0.1, z0 + nz * (off[r] - 0.4), hash01(ix, iz, 80 + r), 0);
          }
          // Oberkante: Kiefern und Gebüsch knapp hinter der Kante (die Kante wird unruhig wie im Luftbild)
          if (hash01(ix, iz, 64) < 0.35) { const d = 0.8 + hash01(ix, iz, 65) * 2.5; spot(x0 - nx * d, yTop(x0 - nx * d, z0 - nz * d) - 0.2, z0 - nz * d, hash01(ix, iz, 66), 0); }
          const f = off[NR] + 1 + hash01(ix, iz, 61) * 3, fx = x0 + nx * f, fz = z0 + nz * f;
          if (hash01(ix, iz, 62) < 0.3) spot(fx, this.surfH(fx, fz) - 0.2, fz, hash01(ix, iz, 63), 1);
        }
      }
      const mx = (ln.box[0] + ln.box[2]) / 2, mz = (ln.box[1] + ln.box[3]) / 2, key = clamp(Math.floor(mz / bs), 0, BN - 1) * BN + clamp(Math.floor(mx / bs), 0, BN - 1);
      let b = bins.get(key); if (!b) bins.set(key, b = { cx: (key % BN + 0.5) * bs, cz: (Math.floor(key / BN) + 0.5) * bs, lines: [] });
      b.lines.push({ cols, NR });
    }
    const grp = new THREE.Group();
    for (const b of bins.values()) {
      const lod = new THREE.LOD(); lod.position.set(b.cx, 0, b.cz);
      for (const [step, wstep, dist] of [[1, 1, 0], [3, 2, FAR]]) {
        const P = { p: [], u: [], u1: [], i: [], fix: [] }, W = { p: [], u: [], u1: [], i: [] };
        const put = (B, x, y, z, a, c) => { B.p.push(x - b.cx, y, z - b.cz); B.u.push(x / WORLD, z / WORLD); B.u1.push(a, c); return B.p.length / 3 - 1; };
        const tri = (B, a, b1, c, vx, vy, vz) => {
          if (a === b1 || b1 === c || a === c) return;
          const Q = B.p, ax = Q[b1 * 3] - Q[a * 3], ay = Q[b1 * 3 + 1] - Q[a * 3 + 1], az = Q[b1 * 3 + 2] - Q[a * 3 + 2], bx = Q[c * 3] - Q[a * 3], by = Q[c * 3 + 1] - Q[a * 3 + 1], bz = Q[c * 3 + 2] - Q[a * 3 + 2];
          if ((ay * bz - az * by) * vx + (az * bx - ax * bz) * vy + (ax * by - ay * bx) * vz >= 0) B.i.push(a, b1, c); else B.i.push(a, c, b1);
        };
        for (const { cols, NR } of b.lines) {
          const sel = cols.filter((_, c) => c % step === 0 || c === cols.length - 1), nRow = RW.length;
          const pIdx = [], wIdx = [];
          for (const c of sel) {
            const n = c.pl.length / 3, ids = [];
            for (let r = 0; r < nRow; r++) { const q = Math.min(r, n - 1); ids.push(r < n ? put(P, c.pl[q * 3], c.pl[q * 3 + 1], c.pl[q * 3 + 2], c.pl[q * 3] * u1s, c.pl[q * 3 + 2] * u1s) : ids[n - 1]); }
            P.fix.push(ids[n - 1], ...c.ln); pIdx.push(ids);
            const wi = []; for (let r = 0; r <= NR; r += wstep) { const y = c.yt - c.hgt * r / NR; wi.push(put(W, c.x0 + c.nx * c.off[r], y, c.z0 + c.nz * c.off[r], c.s * u1s, y * u1s)); }
            wIdx.push(wi);
          }
          for (let k = 0; k < sel.length - 1; k++) {
            const A0 = pIdx[k], A1 = pIdx[k + 1];
            for (let r = 0; r < nRow - 1; r++) { tri(P, A0[r], A1[r], A0[r + 1], 0, 1, 0); tri(P, A1[r], A1[r + 1], A0[r + 1], 0, 1, 0); }
            const B0 = wIdx[k], B1 = wIdx[k + 1], vx = (sel[k].nx + sel[k + 1].nx) / 2, vz = (sel[k].nz + sel[k + 1].nz) / 2;
            for (let r = 0; r < B0.length - 1; r++) { tri(W, B0[r], B1[r], B0[r + 1], vx, 0, vz); tri(W, B1[r], B1[r + 1], B0[r + 1], vx, 0, vz); }
          }
        }
        const lv = new THREE.Group();
        for (const B of [P, W]) {
          if (!B.i.length) continue;
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(B.u1, 2));
          g.setIndex(B.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(B.i, 1) : new THREE.Uint16BufferAttribute(B.i, 1));
          g.computeVertexNormals();
          if (B.fix) { const N = g.attributes.normal.array, F = B.fix; for (let q = 0; q < F.length; q += 4) { const v = F[q] * 3; N[v] = F[q + 1]; N[v + 1] = F[q + 2]; N[v + 2] = F[q + 3]; } }
          g.computeBoundingSphere();
          const m = new THREE.Mesh(g, B === W ? this.cliffMat : this.terrainMat); m.receiveShadow = true; lv.add(m);
        }
        lod.addLevel(lv, dist);
      }
      grp.add(lod);
    }
    this.cliffGrp = grp; this.root.add(grp);
    this.cliffMs = performance.now() - t0;
  },
  // alle Böschungen neu, wenn sich Gebäude, Wege, Lifte, Gelände oder Grafikstufe geändert haben
  syncCuts() {
    const G = this.G;
    const sig = this.pathSig() + '|' + this.terrainMatId + '|' + G.buildings.map((b) => b.id + ':' + b.x + ',' + b.z + ',' + b.rot + ',' + b.y + (b.build ? 'b' : '')).join(';') + '|' + G.lifts.length + '|' + G.levels.length + '|' + this.Q.mesh + '|' + (G.village ? G.village.houses : 0);
    if (sig === this.cutSig && this.cuts && !this.cutPending) return;
    // je Gebäude höchstens ein paar Millisekunden pro Bild (beim Laden viele Gebäude: über einige Bilder verteilt)
    const until = this.bgUntil(6);
    // Durchgang dort fortsetzen, wo die letzte Portion aufgehört hat. Früher begann jede Portion vorn: Ab etwa 80
    // Gebäuden (am Handy viel früher) brauchte schon das Prüfen der fertigen die ganze Zeitscheibe, die hinteren
    // kamen nie dran, und die Zeitscheibe lief in jedem Bild für immer mit.
    let i = this.cutPending && this.cutPass === sig ? this.cutAt : 0;
    const i0 = i;
    this.cutPass = sig; this.cutPending = false;
    // je Gebäude nur neu rechnen, wenn sich in seiner Umgebung etwas geändert hat (Lage, Hindernisse, Einebnungen)
    if (!this.cuts) { this.cuts = new THREE.Group(); this.root.add(this.cuts); }
    const cache = this.cutCache || (this.cutCache = new Map());
    for (; i < G.buildings.length; i++) {
      if (i > i0 && performance.now() > until) { this.cutPending = true; this.cutAt = i; break; } // mindestens ein Gebäude je Portion
      const b = G.buildings[i];
      const d = BUILDINGS[b.type], R = Math.hypot(d.w, d.d) / 2 + CELL * 3 + 12;
      const obs = this.cutObstacles(b, R);
      let lv = 0; for (const o of G.levels) if (Math.abs(o.x - b.x) < R + 80 && Math.abs(o.z - b.z) < R + 80) lv += o.x * 3 + o.z * 7 + (o.h || 0);
      const os = (L) => L.reduce((a, o) => a + o[0] * 1.3 + o[1] * 1.7 + o[2], 0).toFixed(1) + ':' + L.length;
      const key = [b.x, b.z, b.rot, b.y, b.type, this.Q.mesh, this.terrainMatId, os(obs.sector), os(obs.local), lv.toFixed(1)].join('|');
      const old = cache.get(b.id);
      if (old && old.key === key) continue;
      if (old && old.mesh) { this.cuts.remove(old.mesh); this.drop(old.mesh); }
      const cut = this.cutFor(b, obs), mesh = cut ? this.cutMesh(b, cut) : null;
      if (mesh) this.cuts.add(mesh);
      cache.set(b.id, { key, mesh });
    }
    if (!this.cutPending) {
      const ids = new Set(G.buildings.map((b) => b.id));
      for (const [id, o] of cache) if (!ids.has(id)) { if (o.mesh) { this.cuts.remove(o.mesh); this.drop(o.mesh); } cache.delete(id); }
      this.cutSig = sig;
    }
  },
  siteProps(x, z, r) {
    const key = 'site' + Math.round(r);
    if (!this.modelCache[key]) { const g = makeSite(Math.round(r)); g.shared = true; this.modelCache[key] = { body: g }; }
    const me = new THREE.Mesh(this.modelCache[key].body, this.matBody);
    me.position.set(x, x || z ? th(this.G, x, z) : 0, z); me.castShadow = true;
    return me;
  },
  // Reichweite vorhandener Anlagen (Schneekanonen, Flutlicht) beim Bauen als Kreise anzeigen
  radiusDiscMat(color) {
    this.radTex = this.radTex || (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      x.fillStyle = 'rgba(255,255,255,0.22)'; x.beginPath(); x.arc(64, 64, 61, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 61, 0, Math.PI * 2); x.stroke();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    return new THREE.MeshBasicMaterial({ map: this.radTex, color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, fog: false });
  },
  showRadii(type) {
    if (this.radiiGrp) { this.root.remove(this.radiiGrp); this.radiiGrp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.radiiGrp = null; }
    // Après-Ski-Bars: Reichweite aller Betriebe (nur wer innerhalb vorbeikommt, kehrt ein). Hütten zeigen stattdessen die Gastro-Ansicht
    const gastro = !!type && !!BUILDINGS[type] && !!BUILDINGS[type].apres;
    if (!type || !BUILDINGS[type] || (!BUILDINGS[type].radius && !gastro)) return;
    const grp = new THREE.Group(), mat = this.radiusDiscMat(gastro ? 0xff9f0a : type === 'flutlicht' ? 0xffd23f : 0x5ac8fa);
    for (const b of this.G.buildings) {
      if (gastro ? BUILDINGS[b.type].cat !== 'gastro' : b.type !== type) continue;
      const m = new THREE.Mesh(this.drapedDisc(b.x, b.z, gastro ? buildingReach(b) : bDef(b).radius, gastro ? 48 : 24), mat);
      m.renderOrder = 4; grp.add(m);
    }
    this.radiiGrp = grp; this.root.add(grp);
  },
  drapedDisc(cx, cz, R, seg = 16) {
    const G = this.G, pos = [], uv = [], idx = [];
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const x = cx - R + (i / seg) * 2 * R, z = cz - R + (j / seg) * 2 * R;
      pos.push(x - cx, th(G, x, z) + 0.6, z - cz); uv.push(i / seg, j / seg);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.translate(cx, 0, cz);
    return g;
  },
  syncLift(l) {
    const o = this.objs.get(l.id);
    const opts = l.opts || { color: LIFTS[l.type].color, extras: [] };
    const col = liftCol(this.G, l), style = LIFTS[l.type].station === 'modern' ? this.G.liftStyle || 0 : '', through = !!l.next;
    const sig = l.a.x + ',' + l.a.z + ',' + l.b.x + ',' + l.b.z + ',' + l.type + ',' + col + ',' + style + ',' + through + ',' + opts.extras.join('+') + ',' + (l.build ? 'bau' + l.build.days : '') + ',' + (l.prev || '') +
      ',' + l.supports.map((s) => s.f.toFixed(4) + ':' + s.top.toFixed(1)).join(';'); // Stützen ändern sich nach Bauten in der Nähe
    if (o && o.sig === sig) return;
    if (o) this.drop(o.group);
    const G = this.G, def = LIFTS[l.type], g = l.g;
    const grp = new THREE.Group(); grp.userData.ref = l;
    // Modellschlüssel mit Farbe, Stil und Durchfahrt (modelCache lebt über Spielwechsel hinweg)
    const kb = this.stKey(l.type, false, col, style, false), kt = this.stKey(l.type, true, col, style, through);
    const sb = this.model(kb, () => makeStation(l.type, false, col, style, false)), st = this.model(kt, () => makeStation(l.type, true, col, style, through));
    // Mittelstation: die Talstation eines Folgeabschnitts steckt in der Bergstation des vorigen
    const mid = midBelow(G, l);
    const lods = [];
    if (!mid) lods.push(this.lodModel(sb, kb, l.a.x, th(G, l.a.x, l.a.z), l.a.z, g.ang));
    lods.push(this.lodModel(st, kt, l.b.x, th(G, l.b.x, l.b.z), l.b.z, g.ang));
    for (const lod of lods) grp.add(lod);
    // nachts Lichtschein unter dem Stationsdach
    if (['modern', 'large', 'tram'].includes(LIFTS[l.type].station)) for (const e of mid ? [l.b] : [l.a, l.b]) {
      const d = new THREE.Mesh(this.drapedDisc(e.x, e.z, 20), glowBlend(new THREE.MeshBasicMaterial({ map: this.lightPoolTex, transparent: true, depthWrite: false, opacity: 0, fog: false })));
      d.userData.stationPool = true; d.renderOrder = 2; grp.add(d);
    }
    // Stützen in Gruppen zu vier: nah mit allen Details, aus der Ferne vereinfacht (siehe updateLiftLod)
    const prog = l.build ? 1 - l.build.days / l.build.total : 1;
    const sup = l.supports.filter((s) => !s.station && s.f <= prog + 0.01);
    grp.userData.pylons = [];
    for (let i = 0; i < sup.length; i += 4) {
      const ch = sup.slice(i, i + 4), Bf = new GB(), Bl = new GB();
      for (const s of ch) { addPylon(Bf, l.type, s.x, s.ground, s.top, s.z, g.ang); addPylon(Bl, l.type, s.x, s.ground, s.top, s.z, g.ang, true); }
      const full = new THREE.Mesh(Bf.build(), this.matBody), low = new THREE.Mesh(Bl.build(), this.matBody);
      full.castShadow = low.castShadow = true; low.visible = false;
      grp.add(full, low);
      grp.userData.pylons.push({ full, low, pts: ch.map((s) => [s.x, (s.ground + s.top) / 2, s.z]) });
    }
    // Fernversion des ganzen Lifts: einfache Stationen und Stützen je Material zusammengeführt.
    // Wird gezeigt, wenn ohnehin alle Teile in der einfachen Stufe wären (siehe updateLiftLod).
    const farParts = [];
    for (const lod of lods) this.collectStatics(lod.levels[1].object, false, farParts);
    for (const ch of grp.userData.pylons) { ch.low.userData.stat = true; this.collectStatics(ch.low, false, farParts); }
    const far = this.mergeStatics(farParts);
    for (const me of far) { me.visible = false; grp.add(me); }
    grp.userData.lodFar = { far, lods, isFar: false };
    const tr = liftTrack(l.type);
    // Seile
    if (def.carrier !== 'belt' && !def.rail && !l.build) {
      const offs = def.cables === 2 ? [tr - 1.5, tr + 1.5] : def.cables === 3 ? [tr - 0.9, tr + 0.9, tr] : [tr];
      // Seil als dünner Kreuzquerschnitt (sichtbar aus allen Richtungen), Umlaufseil mit Bogen ums Umlenkrad
      const pos = [], idx = [], lin = [], R = def.cables >= 2 ? 0.09 : 0.065, ropeP = [];
      const strip = (P) => {
        ropeP.push(P); // für das beleuchtete Seil in der Nähe (ropeNear)
        for (let k = 0; k < P.length - 1; k++) lin.push(...P[k], ...P[k + 1]); // 1-Pixel-Linie für die Fernsicht
        for (const [ox, oy] of [[R, 0], [0, R]]) {
          const base = pos.length / 3;
          for (let k = 0; k < P.length; k++) {
            const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)];
            const dx = b[0] - a[0], dz = b[2] - a[2], dl = Math.hypot(dx, dz) || 1, nx = -dz / dl, nz = dx / dl;
            pos.push(P[k][0] - nx * ox, P[k][1] - oy, P[k][2] - nz * ox, P[k][0] + nx * ox, P[k][1] + oy, P[k][2] + nz * ox);
          }
          for (let k = 0; k < P.length - 1; k++) { const q = base + k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        }
      };
      // Messpunkte alle ~15 m und genau an den Stützen (dort knickt das Seil über die Rollen)
      const n = Math.max(14, Math.ceil(g.len / 15)), F = [];
      for (let k = 0; k <= n; k++) F.push(k / n);
      for (const s of l.supports) if (!s.station) F.push(s.f);
      F.sort((u, v) => u - v);
      const loop = !def.shuttle && offs.length === 1;
      for (const off of offs) {
        const dy = def.cables === 3 && off === tr ? -1.4 : 0;
        if (loop) {
          const P = [];
          for (const f of F) P.push([lerp(g.ax, g.bx, f) - g.dz * off, cableY(l, f) + dy, lerp(g.az, g.bz, f) + g.dx * off]);
          for (let k = 1; k < 12; k++) { const t = k / 12 * Math.PI; P.push([g.bx + g.dx * off * Math.sin(t) - g.dz * off * Math.cos(t), cableY(l, 1) + dy, g.bz + g.dz * off * Math.sin(t) + g.dx * off * Math.cos(t)]); }
          for (let k = F.length - 1; k >= 0; k--) { const f = F[k]; P.push([lerp(g.ax, g.bx, f) + g.dz * off, cableY(l, f) + dy, lerp(g.az, g.bz, f) - g.dx * off]); }
          for (let k = 1; k <= 12; k++) { const t = k / 12 * Math.PI; P.push([g.ax - g.dx * off * Math.sin(t) + g.dz * off * Math.cos(t), cableY(l, 0) + dy, g.az - g.dz * off * Math.sin(t) - g.dx * off * Math.cos(t)]); }
          strip(P);
        } else for (const side of [1, -1]) {
          const P = [];
          for (const f of F) P.push([lerp(g.ax, g.bx, f) - g.dz * off * side, cableY(l, f) + dy, lerp(g.az, g.bz, f) + g.dx * off * side]);
          strip(P);
        }
      }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
      if (!this.ropeMat) this.ropeMat = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
      const cross = new THREE.Mesh(rg, this.ropeMat);
      grp.add(cross);
      grp.userData.rope = { P: ropeP, R, cross, mesh: null };
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lin, 3));
      grp.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2a30 })));
    }
    if (def.carrier === 'belt' || def.rail) {
      // Förderband bzw. Gleis mit Schwellen
      const pos = [], n = Math.max(2, Math.ceil(g.len / 6));
      const halfs = def.rail ? [tr, -tr] : [0];
      const w = def.rail ? 2.6 : 1;
      const idx = [];
      for (const hs of halfs) {
        const base = pos.length / 3;
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = lerp(g.ax, g.bx, f) - g.dz * hs, z = lerp(g.az, g.bz, f) + g.dx * hs, y = th(G, x, z) + (def.rail ? 0.25 : 0.35);
          pos.push(x + g.dz * w, y, z - g.dx * w, x - g.dz * w, y, z + g.dx * w);
        }
        for (let k = 0; k < n; k++) { const q = base + k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
      const belt = new THREE.Mesh(bg, this.patchSun(new THREE.MeshLambertMaterial({ color: def.rail ? 0x6a5a4a : 0x3e4452, side: THREE.DoubleSide }))); belt.receiveShadow = true;
      grp.add(belt);
      if (def.rail) {
        const rp = [];
        for (const hs of halfs) for (const ro of [-0.8, 0.8]) for (let k = 0; k < n; k++) for (const f of [k / n, (k + 1) / n]) {
          const x = lerp(g.ax, g.bx, f) - g.dz * (hs + ro), z = lerp(g.az, g.bz, f) + g.dx * (hs + ro);
          rp.push(x, th(G, x, z) + 0.45, z);
        }
        const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
        grp.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9aa4ae })));
      }
    }
    // Fahrzeuge
    if (def.carrier !== 'belt' && !l.build) {
      const hood = opts.extras.includes('hood');
      const mk = (kind) => {
        const [m, low] = this.carModels(l.type, kind, col, hood);
        const n = l.cars.filter((c) => (c.kind || 'main') === kind).length || 1;
        // nah: volles Modell mit Schatten; ab LIFT_LOD.near das einfache Modell ohne Schatten; ab LIFT_LOD.far gar nicht
        const im = this.instBody(m.body, n), lo = this.instBody(low, n); im.castShadow = true; lo.castShadow = false;
        im.count = lo.count = 0;
        grp.add(im, lo);
        let gl = null;
        if (m.glass) { gl = new THREE.InstancedMesh(m.glass, this.matGlass, n); gl.frustumCulled = false; gl.renderOrder = 4; gl.count = 0; grp.add(gl); }
        // Nahstufe (nh/ngl): erst beim ersten Fahrzeug im Nahbereich anlegen (carNear)
        return { im, gl, lo, n, grp, type: kind === 'gondola' ? 'gondel' : l.type, col, hood: hood && kind !== 'gondola', heat: kind !== 'gondola' && opts.extras.includes('heat'), nh: null, ngl: null, nearOk: undefined };
      };
      grp.userData.cars = { main: mk('main') };
      if (def.carrier === 'kombi') grp.userData.cars.gondola = mk('gondola');
    }
    if (l.build) grp.add(this.siteProps(l.a.x, l.a.z, 14), this.siteProps(l.b.x, l.b.z, 14));
    this.root.add(grp);
    this.objs.set(l.id, { group: grp, sig });
  },
  // Nahstufe eines Fahrzeugsatzes beim ersten Gebrauch anlegen (iPad-Speicher); false, wenn es kein Nahmodell gibt
  carNear(set) {
    if (set.nearOk !== undefined) return set.nearOk;
    const m = this.carNearModel(set.type, set.col, set.hood, set.heat);
    if (!m) return (set.nearOk = false);
    set.nh = this.instBody(m.body, set.n); set.nh.castShadow = true; set.nh.count = 0; set.grp.add(set.nh);
    if (m.glass) { set.ngl = new THREE.InstancedMesh(m.glass, this.matGlass, set.n); set.ngl.frustumCulled = false; set.ngl.renderOrder = 4; set.ngl.count = 0; set.grp.add(set.ngl); }
    return (set.nearOk = true);
  },
  // Sommerrodelbahn: Bahn (Mittellinie des Wegs) und Aufzugsgleis daneben als Rohrschienen auf Schwellen und Stützen,
  // dazu Tal- und Bergstation (makeRodelStation). Gerade Stücke zwischen den Wegpunkten, damit die Wagen der Simulation
  // (rodelAt) genau auf den Schienen fahren.
  rodelTrack(p, grp) {
    const G = this.G, P = p.pts, n = P.length, B = new GB(), sd = RODEL.side, ry = RODEL.rail, steel = 0xb8c0c8, frame = 0x7d8794;
    const gy = (x, z) => this.terrainGeo ? this.groundH(x, z) : th(G, x, z);
    for (const side of [0, sd]) {
      // Punkte des Gleises mit Richtung (gemittelt an den Knicken)
      const T = [];
      for (let k = 0; k < n; k++) {
        const a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
        // am Knick liegt der versetzte Punkt wie in rodelAt auf dem Schnitt der beiden versetzten Geraden: Mittel der Normalen
        const q = (u, v) => { const l = Math.hypot(v.x - u.x, v.z - u.z) || 1; return [-(v.z - u.z) / l, (v.x - u.x) / l]; };
        const n0 = q(P[Math.max(0, k - 1)], P[Math.max(1, k)]), n1 = q(P[Math.min(n - 2, k)], P[Math.min(n - 1, k + 1)]);
        let nx = n0[0] + n1[0], nz = n0[1] + n1[1]; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
        const c = Math.max(0.5, n0[0] * nx + n0[1] * nz); // Gehrung: Abstand bleibt an beiden Stücken gleich
        T.push({ x: P[k].x + nx * side / c, y: P[k].y + ry, z: P[k].z + nz * side / c, dx, dz, nx, nz });
      }
      B.mt(MT.METAL);
      for (let k = 0; k < n - 1; k++) {
        const a = T[k], b = T[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        for (const g of [-0.28, 0.28]) limbBox(B, [a.x + a.nx * g, a.y - 0.05, a.z + a.nz * g], [b.x + b.nx * g, b.y - 0.05, b.z + b.nz * g], 0.1, 0.1, steel);
        // Mittelrohr: an der Bahn das Bremsrohr, am Aufzug das dunkle Zugseil
        limbBox(B, [a.x, a.y - 0.2, a.z], [b.x, b.y - 0.2, b.z], side ? 0.06 : 0.12, side ? 0.06 : 0.12, side ? 0x2b2f36 : frame);
        // Schwellen alle rund 3,3 m, Stützen an jedem Wegpunkt
        const m = Math.max(1, Math.round(L / 3.3));
        for (let i = 0; i < m; i++) {
          const f = i / m, x = lerp(a.x, b.x, f), y = lerp(a.y, b.y, f), z = lerp(a.z, b.z, f), nx = lerp(a.nx, b.nx, f), nz = lerp(a.nz, b.nz, f);
          limbBox(B, [x - nx * 0.42, y - 0.17, z - nz * 0.42], [x + nx * 0.42, y - 0.17, z + nz * 0.42], 0.1, 0.1, frame);
          if (i) continue;
          for (const g of [-1, 1]) { const fx = x + nx * g * 0.55, fz = z + nz * g * 0.55; limbBox(B, [x + nx * g * 0.3, y - 0.2, z + nz * g * 0.3], [fx, Math.min(y - 0.5, gy(fx, fz) - 0.3), fz], 0.08, 0.08, frame); }
        }
      }
    }
    B.mt(MT.PLAIN);
    const me = new THREE.Mesh(B.build(), this.matBody); me.castShadow = true; me.receiveShadow = true; grp.add(me);
    // Stationen: Berg am Anfang, Tal am Ende des Wegs
    for (const top of [true, false]) {
      const a = top ? P[0] : P[n - 2], b = top ? P[1] : P[n - 1], e = top ? P[0] : P[n - 1];
      const st = this.instModel(this.model(top ? 'rodelBerg' : 'rodelTal', () => makeRodelStation(top)), e.x, e.y, e.z, Math.atan2(b.z - a.z, b.x - a.x));
      grp.add(st);
    }
  },
  syncPath(p) {
    const o = this.objs.get(p.id);
    let sig = p.pts.length + ',' + p.width + ',' + p.pts[0].x + ',' + p.pts[p.pts.length - 1].z + ',' + this.G.season + ',' + p.pts[0].y;
    if (this.G.season === 'winter' && (p.type === 'piste' || p.type === 'schlitten')) sig += '|' + this.bankSig(p); // Schneebank blendet an Hindernissen aus
    if (o && o.sig === sig) return;
    if (o) this.drop(o.group);
    this.bankSet(p.id, null);
    const grp = new THREE.Group(); grp.userData.ref = p;
    if (p.type === 'rodel') {
      this.rodelTrack(p, grp);
    } else {
      // Wanderwege: gelbe Wegweiser an Start und Ziel (die farbigen Startschilder der übrigen Wege gibt es nicht mehr)
      if (p.type === 'wander') {
        const B = new GB();
        const L = p.pts.length, s0 = p.pts[0], s1 = p.pts[Math.min(3, L - 1)];
        const ang = Math.atan2(s1.z - s0.z, s1.x - s0.x);
        const ox = -Math.sin(ang) * (p.width / 2 + 3), oz = Math.cos(ang) * (p.width / 2 + 3), col = 0xf2c230;
        B.cyl(0.15, 0.15, 4.5, 5, s0.x + ox, s0.y, s0.z + oz, 0x5a3a22);
        // gelbe Wegweiser an Start und Ziel (zwei Pfeiltafeln am Pfosten)
        const e0 = p.pts[L - 1], e1 = p.pts[Math.max(0, L - 4)], ea = Math.atan2(e0.z - e1.z, e0.x - e1.x);
        const ex = -Math.sin(ea) * (p.width / 2 + 3), ez = Math.cos(ea) * (p.width / 2 + 3);
        B.cyl(0.15, 0.15, 4.5, 5, e0.x + ex, e0.y, e0.z + ez, 0x5a3a22);
        for (const [q, qx, qz, a] of [[s0, ox, oz, ang], [e0, ex, ez, ea + Math.PI]]) {
          B.box(2.6, 0.55, 0.14, q.x + qx + Math.cos(a) * 1.1, q.y + 3.7, q.z + qz + Math.sin(a) * 1.1, col, -a);
          B.box(2.0, 0.5, 0.14, q.x + qx - Math.cos(a) * 0.8, q.y + 3.0, q.z + qz - Math.sin(a) * 0.8, col, -a);
        }
        grp.add(new THREE.Mesh(B.build(), this.matBody));
      }
      const winter = this.G.season === 'winter';
      if ((winter && (p.type === 'piste' || p.type === 'tour' || p.type === 'loipe' || p.type === 'schlitten')) || (!winter && (p.type === 'trail' || p.type === 'wander'))) {
        const rb = this.buildRibbon(p);
        grp.add(rb); grp.userData.ribbon = rb;
      }
    }
    this.root.add(grp);
    this.objs.set(p.id, { group: grp, sig });
  },
  // ---------- Pisten als scharfe Bänder auf dem Gelände ----------
  // Höhe exakt auf den Dreiecken des Geländenetzes (damit das Band nirgends einsinkt)
  surfH(x, z) {
    if (this.inFels(x, z)) return th(this.G, x, z);
    const n = this.meshN, step = CELL / this.Q.mesh, P = this.terrainGeo.attributes.position.array;
    const fx = clamp(x / step, 0, n - 1.0001), fz = clamp(z / step, 0, n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const h = (ii, jj) => P[(jj * n + ii) * 3 + 1];
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  },
  // wie surfH, aber für das natürliche Gelände ohne Einebnungen (G.H0), genauso gerechnet wie das sichtbare Netz:
  // so treffen Böschungen am Rand nahtlos auf das gezeichnete Gelände
  surfH0(x, z, memo, H0 = this.G.H0 || this.G.H) {
    if (this.inFels(x, z)) return th0(this.G, x, z, H0);
    const f = this.Q.mesh, n = this.meshN, step = CELL / f;
    const fx = clamp(x / step, 0, n - 1.0001), fz = clamp(z / step, 0, n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const h = f > 1 ? (ii, jj) => { const k = jj * n + ii; let v = memo && memo.get(k); if (v === undefined) { v = this.meshHeight(ii * step, jj * step, H0); if (memo) memo.set(k, v); } return v; } : (ii, jj) => H0[jj * HN + ii];
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  },
  // wie surfH, auf einer Brücke aber die Höhe der Fahrbahn (Grundlage des Pistenbands); oberhalb einer Felswand das
  // natürliche Gelände (dort liegt das Netz abgetragen unter dem Felsplateau, buildCliffs)
  groundH(x, z) {
    const h = this.surfH(x, z) + (CURMAP && CURMAP.cl ? cliffAdd(x, z) : 0);
    if (this.bridges) for (const b of this.bridges) {
      const px = x - b.x0, pz = z - b.z0, t = px * b.dx + pz * b.dz;
      if (t < 0 || t > b.L || Math.abs(pz * b.dx - px * b.dz) > b.hw) continue;
      return Math.max(h, b.y0 + (b.y1 - b.y0) * t / b.L);
    }
    return h;
  },
  // wie groundH, auf einer Schneebank aber deren Oberfläche samt Böschung (Figuren, Pistenraupen, Markierungen, Selbstfahren).
  // Läuft pro Figur und Bild: ohne Bank in der Rasterzelle nur ein Map-Zugriff, keine Objekte anlegen.
  walkH(x, z) {
    let h = this.groundH(x, z);
    if (!this.bankN) return h;
    const cs = this.BANK.cell, list = this.bankGrid.get(((x / cs) | 0) * 65536 + ((z / cs) | 0));
    if (!list) return h;
    // hin: bester Wert zwischen zwei Querlinien; hout: knapp davor/dahinter, zählt nur, wenn der Punkt zwischen keinem
    // Querlinienpaar liegt (Lücken außen in Kurven). inside: der Punkt liegt neben einem Abschnitt zwischen dessen Querlinien
    let hin = -Infinity, hout = -Infinity, inside = false;
    for (let i = 0; i < list.length; i++) {
      // zwischen den Querlinien zweier Reihen (wie die Vierecke des Bandes): t längs, u quer
      const e = list[i], px = x - e.x0, pz = z - e.z0, qx = x - e.x1, qz = z - e.z1, a0 = px * e.dx0 + pz * e.dz0, a1 = qx * e.dx1 + qz * e.dz1;
      if (a0 < -2.5 || a1 > 2.5 || a0 - a1 < 0.01) continue;
      const t = a0 <= 0 ? 0 : a1 >= 0 ? 1 : a0 / (a0 - a1), u0 = pz * e.dx0 - px * e.dz0, u = u0 + (qz * e.dx1 - qx * e.dz1 - u0) * t;
      const inn = a0 >= -1e-6 && a1 <= 1e-6 && u > -e.hw - 6 && u < e.hw + 6;
      if (inn) inside = true;
      const yl = e.yl0 + (e.yl1 - e.yl0) * t, yr = e.yr0 + (e.yr1 - e.yr0) * t;
      let y;
      if (u < -e.hw) { // Böschung links
        const k = e.kl0 + (e.kl1 - e.kl0) * t, d = -e.hw - u;
        if (d >= k) continue;
        y = yl + (e.fl0 + (e.fl1 - e.fl0) * t - yl) * d / k;
      } else if (u > e.hw) { // Böschung rechts
        const k = e.kr0 + (e.kr1 - e.kr0) * t, d = u - e.hw;
        if (d >= k) continue;
        y = yr + (e.fr0 + (e.fr1 - e.fr0) * t - yr) * d / k;
      } else { // Ebene, aber nie mehr als die Anhebung über dem Gelände (in Mulden quer zur Piste keine Brücke)
        const f = (u + e.hw) / (2 * e.hw), al = e.al0 + (e.al1 - e.al0) * t;
        y = Math.min(yl + (yr - yl) * f, h + al + (e.ar0 + (e.ar1 - e.ar0) * t - al) * f);
      }
      if (inn) { if (y > hin) hin = y; } else if (y > hout) hout = y;
    }
    const b = inside ? hin : hout;
    return b > h ? b : h;
  },
  // Einträge der Schneebank eines Wegs im Ortsraster austauschen (list leer/null: entfernen)
  bankSet(pid, list) {
    if (!this.bankGrid) { this.bankGrid = new Map(); this.bankOf = new Map(); this.bankN = 0; }
    const old = this.bankOf.get(pid);
    if (old) {
      for (const key of old.keys) {
        const l = this.bankGrid.get(key); if (!l) continue;
        const f = l.filter((e) => e.pid !== pid);
        if (f.length) this.bankGrid.set(key, f); else this.bankGrid.delete(key);
      }
      this.bankN -= old.n; this.bankOf.delete(pid);
    }
    if (!list || !list.length) return;
    const cs = this.BANK.cell, keys = new Set();
    for (const e of list) {
      // Viereck des Abschnitts (längs ± 2,5 m, quer samt Böschungen) in alle berührten Zellen eintragen
      const ql = -e.hw - Math.max(e.kl0, e.kl1) - 1, qr = e.hw + Math.max(e.kr0, e.kr1) + 1;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [cx, cz, dx, dz, a] of [[e.x0, e.z0, e.dx0, e.dz0, -2.5], [e.x1, e.z1, e.dx1, e.dz1, 2.5]]) for (const u of [ql, qr]) {
        const x = cx + dx * a - dz * u, z = cz + dz * a + dx * u;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      for (let i = (x0 / cs) | 0; i <= ((x1 / cs) | 0); i++) for (let j = (z0 / cs) | 0; j <= ((z1 / cs) | 0); j++) {
        const key = i * 65536 + j; let l = this.bankGrid.get(key);
        if (!l) this.bankGrid.set(key, (l = []));
        l.push(e); keys.add(key);
      }
    }
    this.bankOf.set(pid, { keys, n: list.length }); this.bankN += list.length;
  },
  onBridge(x, z) {
    if (this.bridges) for (const b of this.bridges) {
      const px = x - b.x0, pz = z - b.z0, t = px * b.dx + pz * b.dz;
      if (t >= 0 && t <= b.L && Math.abs(pz * b.dx - px * b.dz) <= b.hw) return true;
    }
    return false;
  },
  // ---------- Straßenband (echte Karten): Straßen und Feldwege als eigenes flaches Netz knapp über dem Gelände ----------
  // Aus der Nähe ersetzt es die gemalten Linien der Bodentextur: Asphalt mit Flicken und Markierungen (Mittellinie der
  // Bundesstraßen, Randlinien ab Landesstraße), Feldwege mit zwei Fahrspuren und Grasnarbe; im Winter geräumte nasse
  // Hauptstraßen (auf „Hoch“/„Ultra“ mit Schneewällen), Nebenstraßen und Feldwege mit festgefahrenem Schnee. Die Karte
  // ist in 16 × 16 Kacheln geteilt; eine Kachel entsteht erst innerhalb roadR() Metern zur Kamera (in Zeitscheiben, roadStep;
  // weiter draußen flimmerte das flache Band mit dem Gelände, dort zeigt die Bodentextur die Wege)
  // und verschwindet ab dem 1,3-Fachen. Höhe: groundH plus eine kleine Anhebung je Klasse (höhere Klassen liegen oben, so
  // flimmern Kreuzungen nicht). Nur Bild; die Simulation kennt nur die Straßen (Maps.onRoad).
  ROAD_LIFT: [0.08, 0.1, 0.12, 0.14, 0.16],
  roadR() { return !CURMAP || this.lowMem || !this.Q.close ? 0 : Math.min(this.Q.coarse || 1000, 1200); },
  roadKind(k) { return Maps.strArt(k); },
  // Feldwege der Güte 1 sind rund um Fridingen asphaltiert (OSM surface), sonst Schotter mit Grasnarbe
  wegFest() { return !!CURMAP && (CURMAP.id === 'donautal' || CURMAP.id === 'fridingen'); },
  buildRoads() {
    this.dropRoads();
    const M = CURMAP; if (!M) return; // Kachellisten auch auf „Niedrig“: ein Wechsel der Stufe braucht sie
    const RT = 16, TS = WORLD / RT, tiles = Array.from({ length: RT * RT }, () => []);
    // Linienzüge in Kachelstücke teilen (jedes Stück endet am Punkt, mit dem das nächste beginnt: keine Fugen)
    let nr = 0; this.strBankWeg(); // nr: Nummer der Straße wie in strKetten
    const add = (pts, kind, hw) => {
      let cur = null, ct = -1; const w = nr++; pts = Maps.strNetz(M).W[w].q;
      for (let i = 0; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2;
        if (mx < 0 || mz < 0 || mx >= WORLD || mz >= WORLD) { cur = null; ct = -1; continue; }
        const t = Math.floor(mz / TS) * RT + Math.floor(mx / TS);
        if (t !== ct) { if (cur) cur.p.push(pts[i]); cur = { kind, hw, p: [pts[i]], v0: 0, w }; tiles[t].push(cur); ct = t; }
        else cur.p.push(pts[i]);
        if (i === pts.length - 2) cur.p.push(pts[i + 1]);
      }
    };
    for (const r of M.roads) add(r.p, this.roadKind(r.k), r.w / 2);
    for (const t of M.tracks || []) { const p = []; for (let i = 1; i + 1 < t.length; i += 2) p.push([t[i], t[i + 1]]); add(p, t[0] === 1 && this.wegFest() ? 1 : 0, TRACK_W / 2); }
    this.roadT = tiles.map((list, i) => ({ list, x: ((i % RT) + 0.5) * TS, z: (Math.floor(i / RT) + 0.5) * TS, half: TS * 0.71, mesh: null, key: '' }));
    this.roadGroup = new THREE.Group(); this.root.add(this.roadGroup);
    this.roadVer = (this.roadVer || 0) + 1;
    this.bruecken(); this.kleinFern();
  },
  dropRoads() {
    if (this.roadT) for (const t of this.roadT) if (t.mesh) { t.mesh.geometry.dispose(); t.mesh = null; }
    if (this.roadGroup && this.roadGroup.parent) this.roadGroup.parent.remove(this.roadGroup);
    this.roadT = null; this.roadGroup = null;
  },
  // Gelände unter Kacheln geändert (Einebnung): diese neu bauen
  touchRoads(x0, x1, z0, z1) {
    if (!this.roadT) return;
    let da = false;
    for (const t of this.roadT) if (t.list.length && t.x + t.half > x0 && t.x - t.half < x1 && t.z + t.half > z0 && t.z - t.half < z1) { if (t.mesh) t.key = ''; t.job = null; da = true; }
    if (da) this.strBankWeg();
  },
  // Höhe des Straßenbands: im feinen Felsgelände (fels.js) die höchste Stelle in 2 m Umkreis, sonst stießen Buckel zwischen den
  // Querschnitten durch die Fahrbahn
  roadH(x, z) {
    let h = this.groundH(x, z);
    const F = this.G.fels; if (F && F.cl[clamp(Math.floor(z / F.cs), 0, F.nc - 1) * F.nc + clamp(Math.floor(x / F.cs), 0, F.nc - 1)] > 2) h = Math.max(h, // nur im Fels: sonst ist das Gelände unter der Straße eingeebnet (Maps.strEben)
      this.groundH(x + 2, z), this.groundH(x - 2, z), this.groundH(x, z + 2), this.groundH(x, z - 2));
    return h;
  },
  roadMaterial() {
    const key = this.quality;
    if (this.roadMat && this.roadMat.userData.q === key) return this.roadMat;
    const o = { polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -4 }; // knapp unter dem Pistenband (−2/−6)
    const mat = this.Q.std ? new THREE.MeshStandardMaterial({ ...o, roughness: 0.92, metalness: 0 }) : new THREE.MeshLambertMaterial(o);
    const U = { uWinter: this.terrU.uWinter, uSnowTab: this.snowU.uSnowTab, ...this.ortUniforms(), ...this.strUniforms() };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRd; varying vec4 vRd; varying float vRy; varying vec2 vRp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = aRd; vRy = position.y; vRp = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vRd; varying float vRy; varying vec2 vRp; uniform float uWinter; uniform sampler2D uOrt; uniform vec3 uOrtC, uStrC;
        ${SNOW_TAB_GLSL('uSnowTab', 'rSnowAt')}
        float rHash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 15)) * 2246822519u; return float(h >> 8) / 16777216.0; }
        float rNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), f.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        ${STRASSE_GLSL}
        // Linie der Breite w um d = 0, kantenweich; schmaler als ein Bildpunkt: blasser statt flimmernd
        float rLine(float d, float w) { float fw = fwidth(d) + 1e-4; return (1.0 - smoothstep(w * 0.5 - fw, w * 0.5 + fw, abs(d))) * clamp(w / (fw * 2.0), 0.0, 1.0); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float u = vRd.x, v = vRd.y, hw = vRd.z, kind = vRd.w, au = abs(u);
          float n1 = rNoise(vec2(u * 0.8, v * 0.3)), n2 = rNoise(vec2(u * 3.0, v * 1.5)), fw = fwidth(v) + 1e-4;
          float snow = uWinter * smoothstep(8.0, 25.0, rSnowAt(vRy)); // bei dünner Decke apern Wege früher aus als die Wiese
          vec3 c;
          if (kind > 6.5) { // Böschung: Schotterkante, darunter Gras, im Winter Schnee
            float g1 = rNoise(vRp * 0.35), g2 = rNoise(vec2(u * 2.0, v * 5.0)), g3 = rNoise(vec2(u * 7.0, v * 17.0)); c = mix(vec3(0.05, 0.066, 0.02), vec3(0.085, 0.105, 0.034), g1) * (0.72 + 0.34 * g2 + 0.3 * g3); c = mix(vec3(0.27, 0.245, 0.2) * (0.8 + 0.4 * n2), c, smoothstep(0.15, 0.6, u + n1 * 0.3));
            c = mix(c, mix(vec3(0.78, 0.81, 0.88), vec3(0.88, 0.9, 0.95), n1), snow);
          } else if (kind < 0.5) { // Feldweg: Schotter, zwei Fahrspuren, Grasnarbe in der Mitte, ausgefranster Rand
            vec3 grass = mix(vec3(0.1, 0.16, 0.045), vec3(0.16, 0.23, 0.07), n1);
            c = mix(vec3(0.4, 0.36, 0.27), vec3(0.54, 0.49, 0.37), n2) * (0.92 + 0.16 * n1);
            c = mix(c, min(c * 1.12, vec3(1.0)), rLine(au - 0.8, 0.5)); // festgefahrene, staubige Spuren
            c = mix(c, grass, smoothstep(0.34, 0.14, au + (n2 - 0.5) * 0.2) * 0.85);
            c = mix(c, grass, smoothstep(hw - 0.22, hw, au + (n2 - 0.5) * 0.3) * 0.7);
            vec3 sc = mix(vec3(0.72, 0.75, 0.82), vec3(0.86, 0.89, 0.95), n1);
            sc = mix(sc, sc * 0.86, rLine(au - 0.8, 0.4)); // Spuren im Schnee
            c = mix(c, sc, snow);
          } else {
            bool clear = kind > 1.5; // ab Kreisstraße geräumt
            c = vec3(0.172, 0.174, 0.179) * (0.9 + 0.2 * n1) * (0.95 + 0.1 * n2);
            float pw = max(length(dFdx(vRp)), length(dFdy(vRp)));
            if (pw < 0.35) c = strasse(c, u, v, hw, min(floor(kind + 0.1), 2.0) + (kind > 2.5 ? 0.4 : 0.0), floor(hw * 7.0), vRp, pw, 0.0); else c = mix(c, c * 0.8, smoothstep(0.66, 0.72, rNoise(vec2(u * 0.35, v * 0.12)))); // Risse, Flicken, Schmutz (strassen.js); weit weg nur Flicken
            c = mix(c, vec3(0.235, 0.225, 0.2), smoothstep(hw - 0.35, hw, au)); // abgefahrener Rand
            float mk = 0.0;
            if (kind > 2.5) mk = max(mk, rLine(au - (hw - 0.45), 0.15)); // Randlinien
            if (kind > 3.5) mk = max(mk, rLine(u, 0.12) * step(fract(v / 18.0), 0.333)); // Mittellinie gestrichelt
            c = mix(c, vec3(0.62, 0.62, 0.6), mk * (0.85 + 0.15 * n2));
            if (clear) { // nass, dunkler, Salzschleier, Schneereste am Rand
              vec3 wc = c * 0.55 + vec3(0.13, 0.13, 0.14) * smoothstep(0.55, 0.85, rNoise(vec2(u * 1.2, v * 0.08))) * 0.6;
              wc = mix(wc, vec3(0.78, 0.8, 0.85), smoothstep(hw - 0.5, hw - 0.1, au + (n2 - 0.5) * 0.3));
              c = mix(c, wc, snow);
            } else { // festgefahrener Schnee mit dunklen Fahrspuren
              vec3 sc = mix(vec3(0.6, 0.61, 0.64), vec3(0.74, 0.76, 0.8), n1);
              sc = mix(sc, vec3(0.36, 0.36, 0.37), rLine(au - 0.9, 0.5) * 0.7);
              c = mix(c, sc, snow);
            }
          }
          // in den Orten zeichnet der Geländeshader den echten Belag (boden.js), hier bleiben nur die Mittellinie der Bundes- und Landesstraßen und außerorts die Randlinien
          if (uOrtC.z > 0.5 && kind < 6.5 && fract(kind) < 0.35) { // angehobene Straßen (+ 0,45, strBank) zeichnet das Band ganz
            vec2 od = abs(vRp - uOrtC.xy); vec4 o = texture2D(uOrt, vRp / ${ORT.fenster}.0);
            if (max(od.x, od.y) < uOrtC.z * 0.46 && max(o.r, max(o.g, o.b)) + o.a > 0.4) { float ml = max(rLine(u, 0.13) * step(fract(v / 9.0), 0.4), fract(kind) > 0.12 ? rLine(au - (hw - 0.4), 0.13) : 0.0); vec2 sd = abs(vRp - uStrC.xy); if (kind < 2.5 || snow > 0.5 || ml < 0.1 || (fract(kind) < 0.12 && max(sd.x, sd.y) < uStrC.z * 0.42)) discard; c = mix(vec3(0.19), vec3(0.6, 0.6, 0.58), min(ml * 1.3, 1.0)); }
          }
          // Schneewall neben geräumten Straßen: weiß; ohne Schnee nicht da
          if (kind < 6.5 && au > hw + 0.01) { if (snow < 0.5) discard; c = mix(vec3(0.8, 0.83, 0.9), vec3(0.9, 0.92, 0.97), n2); }
          diffuseColor.rgb = c;
        }`);
    };
    mat.customProgramCacheKey = () => 'road7';
    this.patchSun(mat);
    mat.userData.q = key;
    if (this.roadMat) this.roadMat.dispose();
    this.roadMat = mat;
    return mat;
  },
  // Liegt neben der Fahrbahn auf einer Seite etwas Befestigtes (Gehweg, Hof)? Dann ist die Straße innerorts und ohne Randlinien
  ortRand(r, hw) {
    const a = r.find((q) => q[3] === -hw), b = r.find((q) => q[3] === hw), f = 1 + 1.6 / (2 * hw), at = (p, q) => { const c = Maps.bodenAt(CURMAP, p[0] + (q[0] - p[0]) * f, p[2] + (q[2] - p[2]) * f); return c > 0 && c < 5 || c === 7 || c === 9; };
    return at(a, b) || at(b, a);
  },
  // ein Kachelnetz: Querschnitte alle 4 m, gerade Strecken ohne Knick im Gelände ausgedünnt (höchstens 5 cm Abweichung)
  // until: Zeitpunkt, ab dem die Arbeit im nächsten Bild weitergeht (tile.job merkt den Stand; Rückgabe undefined).
  // Eine dichte Kachel kostete am Stück bis zu 18 ms.
  roadMesh(tile, until = Infinity) {
    const winter = this.G.season === 'winter', walls = winter && this.Q.std;
    for (const st of tile.list) if (!this.strBk || !this.strBk.has(st.w)) { this.strBank(st.w); if (performance.now() > until) return undefined; } // erst alle Bänke der Kachel: Einmündungen liegen auf ihnen
    const J = tile.job || { i: 0, pos: [], rd: [], idx: [] }, pos = J.pos, rd = J.rd, idx = J.idx;
    while (J.i < tile.list.length) {
      if (J.i > J.i0 && performance.now() > until) return undefined; // mindestens ein Linienzug je Aufruf
      const st = tile.list[J.i++];
      const P = st.p, hw = st.hw, lift = this.ROAD_LIFT[st.kind], wall = walls && st.kind >= 2;
      // Stützpunkte entlang der Linie (alle 4 m), Normale aus den Nachbarn (Gehrung an den Ecken)
      const S = [];
      let v = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const ax = P[i][0], az = P[i][1], L = Math.hypot(P[i + 1][0] - ax, P[i + 1][1] - az); if (L < 0.01) continue;
        const n = Math.max(1, Math.ceil(L / 4));
        for (let q = 0; q < n; q++) S.push([ax + (P[i + 1][0] - ax) * q / n, az + (P[i + 1][1] - az) * q / n, v + L * q / n, i]);
        v += L;
      }
      const last = P[P.length - 1]; S.push([last[0], last[1], v, P.length - 2]);
      if (S.length < 2) continue;
      const nrm = (i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
      const ort = st.kind >= 3 && this.ortAn(); // im Ort bleibt vom Band nur die Mittellinie: höher, damit das fein gewellte Gelände sie nicht verschluckt
      const cols = hw > 3.6 ? [-hw, 0, hw] : [-hw, hw];
      const prof = wall ? [[-hw - 1.2, 0], [-hw - 0.6, 0.5], ...cols.map((c) => [c, 0]), [hw + 0.6, 0.5], [hw + 1.2, 0]] : cols.map((c) => [c, 0]);
      const row = (s) => { const [nx, nz] = nrm(s); return prof.map(([c, up]) => { const x = S[s][0] + nx * c, z = S[s][1] + nz * c; const g = this.groundH(x, z), b = this.walkH(x, z); return [x, (b > g + 0.03 ? b : ort && Maps.bodenAt(CURMAP, x, z) ? g + 0.06 : this.roadH(x, z)) + lift + up, z, c, b - g]; }); }; // auf der Bank genau ihre Höhe: Darauf fährt man
      // ausdünnen: Querschnitt weglassen, wenn er auf der Geraden zwischen seinen Nachbarn liegt
      const rows = [row(0)], keep = [0];
      let prev = rows[0], ahead = null, aheadS = -1; // der Blick voraus ist der Querschnitt der nächsten Runde: nicht zweimal rechnen
      for (let s = 1; s < S.length; s++) {
        const r = s === aheadS ? ahead : row(s);
        if (s < S.length - 1 && S[s][3] === S[s + 1][3] && s - keep[keep.length - 1] < 8) {
          const nx = ahead = row(s + 1); aheadS = s + 1;
          let ok = true;
          for (let c = 0; c < r.length && ok; c++) if (Math.abs(r[c][1] - (prev[c][1] + nx[c][1]) / 2) > 0.05) ok = false;
          if (ok) continue;
        }
        rows.push(r); keep.push(s); prev = r;
      }
      const base = pos.length / 3, nc = prof.length;
      rows.forEach((r, k) => { const hoch = st.kind > 0 && r.some((q) => q[4] > 0.1) ? 0.45 : ort && !this.ortRand(r, hw) ? 0.25 : 0; for (const [x, y, z, c] of r) { pos.push(x, y, z); rd.push(c, S[keep[k]][2], hw, st.kind + hoch); } });
      // Böschung unter der angehobenen Talseite (strBank): eigene Ecken mit Art 7
      for (const [c, t] of [[0, -1], [nc - 1, 1]]) {
        const F = rows.map((r) => { const q = r[c]; if (q[4] < 0.03) return null; const o = r[c ? c - 1 : 1], l = Math.hypot(q[0] - o[0], q[2] - o[2]) || 1, ux = (q[0] - o[0]) / l, uz = (q[2] - o[2]) / l, y = q[1], n = Math.max(0.05, this.groundH(q[0] + ux, q[2] + uz) - q[1] + q[4]); let k = 0.3; for (; k < 14; k += 0.3) if (this.groundH(q[0] + ux * k, q[2] + uz * k) >= y - k * 1.05) break; return n && [q[0] + ux * k, this.groundH(q[0] + ux * k, q[2] + uz * k) - 0.1, q[2] + uz * k, k]; });
        const I = F.map((f, k) => { if (!f && !F[k - 1] && !F[k + 1]) return -1; const a = rows[k][c], g = f || [a[0], a[1] - 0.05, a[2], 0], i = pos.length / 3; for (const [q, d] of [[a, 0], [g, g[3]]]) { pos.push(q[0], q[1], q[2]); rd.push(d, S[keep[k]][2], 99, 7); } return i; });
        for (let k = 0; k < rows.length - 1; k++) { if (!F[k] && !F[k + 1]) continue; const i = I[k], q = I[k + 1]; if (t > 0) idx.push(i, i + 1, q, i + 1, q + 1, q); else idx.push(i, q, i + 1, i + 1, q, q + 1); }
      }
      for (let k = 0; k < rows.length - 1; k++) for (let c = 0; c < nc - 1; c++) {
        const a = base + k * nc + c, b = a + 1, d = a + nc, e = d + 1;
        idx.push(a, b, d, b, e, d); // gegen den Uhrzeigersinn von oben gesehen (Vorderseite oben)
      }
    }
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aRd', new THREE.Float32BufferAttribute(rd, 4));
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.roadMaterial());
    m.receiveShadow = true; m.renderOrder = 1; m.matrixAutoUpdate = false;
    return m;
  },
  // fehlen in Reichweite noch Kacheln (Prüfwerkzeuge warten darauf)?
  roadsPending() {
    if (this.ortOffen || this.strOffen || this.gruenOffen) return true;
    const R = this.roadR(), p = this.camera.position; if (!this.roadT || !R) return false;
    const key = this.G.season + this.quality + this.roadVer;
    return this.roadT.some((t) => t.list.length && t.key !== key && Math.hypot(t.x - p.x, t.z - p.z) - t.half < R);
  },
  // je Bild: Kacheln in Reichweite bauen (höchstens 3 ms), ferne freigeben
  roadStep() {
    this.roadOffen = false; if (!this.roadT) return;
    const R = this.roadR(), p = this.camera.position, key = this.G.season + this.quality + this.roadVer;
    if (!R) { for (const t of this.roadT) if (t.mesh) { this.roadGroup.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh = null; t.key = ''; } return; }
    let best = null;
    for (const t of this.roadT) {
      if (!t.list.length) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z) - t.half;
      if (t.mesh && d > R * 1.3) { this.roadGroup.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh = null; t.key = ''; continue; }
      if (d < R && t.key !== key && (!best || d < best.d)) best = { t, d };
    }
    if (!best) return;
    this.roadOffen = true; const until = this.bgUntil(3);
    const t = best.t;
    if (!t.job || t.job.key !== key) t.job = { key, i: 0, pos: [], rd: [], idx: [] };
    t.job.i0 = t.job.i;
    const m = this.roadMesh(t, until);
    if (m === undefined) return; // Kachel noch nicht fertig: im nächsten Bild weiter
    t.job = null;
    if (t.mesh) { this.roadGroup.remove(t.mesh); t.mesh.geometry.dispose(); }
    t.mesh = m; t.key = key; if (m) this.roadGroup.add(m);
    if (performance.now() < until) this.roadStep();
  },
  ribbonMaterial() {
    if (this.ribbonMat && this.ribbonMat.userData.q === this.quality) return this.ribbonMat;
    if (!this.cordTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'), img = x.createImageData(128, 128), D = img.data, nz = makeNoise(77);
      for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
        // Rillen der Pistenraupe (quer zur Textur-u-Achse) und feines Korn
        const rib = 0.5 + 0.5 * Math.cos(i / 128 * Math.PI * 2 * 16), seam = i % 64 < 2 ? 0.06 : 0;
        const v = 0.985 - rib * 0.05 - seam + (nz.n2(i / 9, j / 9) - 0.5) * 0.05;
        const o = (j * 128 + i) * 4; D[o] = D[o + 1] = v * 255; D[o + 2] = Math.min(255, v * 262); D[o + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      this.cordTex = canvasMips(t);
    }
    const o = { map: this.cordTex, bumpMap: this.cordTex, bumpScale: this.Q.std ? 3 : 1.5, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 };
    this.ribbonMat = this.Q.std ? new THREE.MeshStandardMaterial({ ...o, roughness: 0.8, metalness: 0 }) : new THREE.MeshLambertMaterial(o);
    this.ribbonMat.userData.q = this.quality;
    this.patchSun(this.ribbonMat);
    return this.ribbonMat;
  },
  buildRibbon(p) {
    const pts = p.pts, W = p.width, rows = [];
    let s = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 4));
      for (let q = 0; q < n; q++) { const t = q / n; rows.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, k: t < 0.5 ? k : k + 1, s: s + L * t }); }
      s += L;
    }
    const e = pts[pts.length - 1]; rows.push({ x: e.x, z: e.z, k: pts.length - 1, s });
    // Querschnitt: schmale Randstreifen (Farbe der Schwierigkeit), innen gleichmäßig
    let us;
    if (W < 12) us = [0, 0.5, 1];
    else {
      const e1 = 1.0 / W, e2 = 1.3 / W, m = Math.max(2, Math.ceil(W / 6));
      us = [0, e1, e2];
      for (let i = 1; i < m; i++) us.push(e2 + (1 - 2 * e2) * i / m);
      us.push(1 - e2, 1 - e1, 1);
    }
    const R = rows.length, C = us.length;
    // Fahrtrichtung je Reihe (über ± 3 Reihen gemittelt); quer dazu liegt der Querschnitt
    const dir = new Float64Array(R * 2);
    for (let r = 0; r < R; r++) {
      const a = rows[Math.max(0, r - 3)], b = rows[Math.min(R - 1, r + 3)];
      const dx = b.x - a.x, dz = b.z - a.z, dl = Math.hypot(dx, dz) || 1; dir[r * 2] = dx / dl; dir[r * 2 + 1] = dz / dl;
    }
    // Schneebank (Pisten und Rodelbahnen im Winter): Ebene je Reihe; je Seite außen zwei Spalten (sk): die Kante noch einmal
    // in Schneefarbe (scharfe Kante ohne Farbverlauf vom Randstreifen) und der Fuß der Böschung
    const bk = this.G.season === 'winter' && (p.type === 'piste' || p.type === 'schlitten') ? this.bankRows(p, rows, dir) : null;
    this.bankSet(p.id, bk && bk.list);
    const sk = bk ? 2 : 0, CC = C + 2 * sk;
    const pos = new Float32Array(R * CC * 3), uv = new Float32Array(R * CC * 2), col = new Float32Array(R * CC * 3);
    for (let r = 0; r < R; r++) {
      const dx = dir[r * 2], dz = dir[r * 2 + 1], yl = bk ? bk.yl[r] : 0, yr = bk ? bk.yr[r] : 0, al = bk ? bk.al[r] : 0, ar = bk ? bk.ar[r] : 0;
      for (let c = 0; c < C; c++) {
        const off = (us[c] - 0.5) * W, x = rows[r].x - dz * off, z = rows[r].z + dx * off, i = r * CC + c + sk, g = this.groundH(x, z);
        // Ebene von Kante zu Kante, aber höchstens so hoch angehoben wie an dieser Stelle vorgesehen (keine Brücke über Mulden)
        pos[i * 3] = x; pos[i * 3 + 1] = (bk ? g + clamp(yl + (yr - yl) * us[c] - g, 0, al + (ar - al) * us[c]) : g) + 0.12; pos[i * 3 + 2] = z;
        uv[i * 2] = us[c] * W / 9; uv[i * 2 + 1] = rows[r].s / 40;
      }
      // Böschung: talseitig A × run weiter außen auf dem Gelände (bankRows), sonst deckungsgleich mit der Kante (entartete Dreiecke)
      if (bk) for (const [c, d, e, k, fy] of [[0, 1, 2, bk.kl[r], bk.fl[r]], [CC - 1, CC - 2, CC - 3, bk.kr[r], bk.fr[r]]]) {
        const i = r * CC + c, j = r * CC + d, o = r * CC + e;
        for (const n of [i, j]) { pos[n * 3] = pos[o * 3]; pos[n * 3 + 1] = pos[o * 3 + 1]; pos[n * 3 + 2] = pos[o * 3 + 2]; uv[n * 2] = uv[o * 2]; uv[n * 2 + 1] = uv[o * 2 + 1]; }
        if (k > 0) {
          const off = (c ? 1 : -1) * (W / 2 + k);
          pos[i * 3] = rows[r].x - dz * off; pos[i * 3 + 1] = fy; pos[i * 3 + 2] = rows[r].z + dx * off;
          uv[i * 2] = (off / W + 0.5) * W / 9;
        }
      }
    }
    const idx = [], keep = this.Q.rib ? this.ribbonRows(rows, pos, CC, this.Q.rib) : null, RN = keep ? keep.length : R;
    for (let i = 0; i < RN - 1; i++) for (let c = 0; c < CC - 1; c++) {
      const r = keep ? keep[i] : i, r2 = keep ? keep[i + 1] : i + 1;
      // Schneebank: Böschungsdreiecke nur, wo es eine Böschung gibt; zwischen Kante und ihrer Kopie nie (immer entartet)
      if (sk && (c === sk - 1 || c === CC - 1 - sk || (c < sk && !bk.kl[r] && !bk.kl[r2]) || (c > CC - 1 - sk && !bk.kr[r] && !bk.kr[r2]))) continue;
      const a = r * CC + c, b = a + 1, d = r2 * CC + c, f = d + 1; idx.push(a, b, d, b, f, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.ribbonMaterial());
    m.receiveShadow = true; m.renderOrder = 1;
    m.userData.rib = { p, rowK: rows.map((q) => q.k), us, sk };
    this.colorRibbon(m);
    return m;
  },
  // Reihen des Bandes, die nötig sind, damit kein Punkt um mehr als eps Meter von der Verbindung seiner Nachbarreihen abweicht
  // (höchstens 28 m Abstand, damit Farben und Einmündungen erkennbar bleiben). Die Eckpunkte bleiben alle, nur die
  // Dreiecke werden weniger: Höhen, Farben und die Schneebank rechnen unverändert weiter.
  ribbonRows(rows, pos, CC, eps) {
    const R = rows.length, keep = [0], e2 = eps * eps;
    const fits = (a, b) => {
      const L = rows[b].s - rows[a].s || 1;
      for (let r = a + 1; r < b; r++) {
        const t = (rows[r].s - rows[a].s) / L;
        for (let c = 0; c < CC; c++) {
          const i = (r * CC + c) * 3, p = (a * CC + c) * 3, q = (b * CC + c) * 3;
          let d = 0; for (let k = 0; k < 3; k++) { const v = pos[p + k] + (pos[q + k] - pos[p + k]) * t - pos[i + k]; d += v * v; }
          if (d > e2) return false;
        }
      }
      return true;
    };
    let a = 0;
    while (a < R - 1) {
      let b = a + 1;
      while (b + 1 < R && rows[b + 1].s - rows[a].s <= 28 && fits(a, b + 1)) b++;
      keep.push(b); a = b;
    }
    return keep;
  },
  // ---------- Schneebank ----------
  // Je Reihe des Bandes: Höhe der Ebene an linker/rechter Kante (yl/yr), Anhebung dort (al/ar, Obergrenze quer linear
  // dazwischen), Breite (kl/kr) und Fußhöhe (fl/fr) der Böschung.
  // Wie eine Pistenraupe: Die Bergkante bleibt am Gelände, die Talkante wird um A angehoben (Querneigung bis auf
  // BANK.keep), längs geglättet und an Enden, Einmündungen, Stationen, Gebäuden, Brücken und Galerien ausgeblendet.
  // list: Abschnitte für walkH (bankSet). null: nirgends eine Bank (das Band bleibt wie ohne Schneebank).
  bankRows(p, rows, dir) {
    const B = this.BANK, W = p.width, hw = W / 2, R = rows.length, S = rows[R - 1].s;
    if (R < 3 || S < B.fade) return null;
    const yl = new Float64Array(R), yr = new Float64Array(R), raw = new Float64Array(R), side = new Int8Array(R);
    for (let r = 0; r < R; r++) {
      const dx = dir[r * 2], dz = dir[r * 2 + 1];
      const hL = this.groundH(rows[r].x + dz * hw, rows[r].z - dx * hw), hR = this.groundH(rows[r].x - dz * hw, rows[r].z + dx * hw), q = (hL - hR) / W;
      yl[r] = hL; yr[r] = hR; side[r] = q > 0 ? 1 : -1; // 1: Talseite rechts
      // mit Vorzeichen: in Kehren heben sich beide Seiten beim Glätten auf, statt die Spur zu verdrehen
      raw[r] = Math.sign(q) * clamp((Math.abs(q) - B.keep) * W, 0, B.max);
    }
    // Ausblenden: Abstand längs zur nächsten gesperrten Reihe
    const mask = this.bankMask(p, rows, dir, side), dm = new Float64Array(R);
    let last = -Infinity;
    for (let r = 0; r < R; r++) { if (mask[r]) last = rows[r].s; dm[r] = rows[r].s - last; }
    last = Infinity;
    for (let r = R - 1; r >= 0; r--) { if (mask[r]) last = rows[r].s; dm[r] = Math.min(dm[r], last - rows[r].s); }
    const kl = new Float64Array(R), kr = new Float64Array(R), fl = new Float64Array(R), fr = new Float64Array(R), al = new Float64Array(R), ar = new Float64Array(R), A = new Float64Array(R), N = B.smooth;
    let any = false;
    for (let r = 0; r < R; r++) {
      let m = 0, n = 0;
      for (let j = Math.max(0, r - N); j <= Math.min(R - 1, r + N); j++) { m += raw[j]; n++; }
      m /= n;
      const s = rows[r].s, f = clamp(Math.min(s / B.fade, (S - s) / B.fade, dm[r] / B.ramp), 0, 1), right = m > 0;
      // nie höher als die Bergkante; unter min weich auf null
      let a = Math.min(Math.abs(m) * f * f * (3 - 2 * f), Math.max(0, right ? yl[r] - yr[r] : yr[r] - yl[r]));
      a = a < B.min ? 0 : a < 2 * B.min ? (a - B.min) * 2 : a;
      fl[r] = yl[r] + 0.12; fr[r] = yr[r] + 0.12; // ohne Böschung: Fuß = Kante (Höhe wie die Eckpunkte des Bandes)
      if (!a) continue;
      any = true; A[r] = a;
      const k = a * B.run, off = (right ? 1 : -1) * (hw + k), fy = this.groundH(rows[r].x - dir[r * 2 + 1] * off, rows[r].z + dir[r * 2] * off) + 0.05;
      if (right) { yr[r] += a; ar[r] = a; kr[r] = k; fr[r] = fy; } else { yl[r] += a; al[r] = a; kl[r] = k; fl[r] = fy; }
    }
    if (!any) return null;
    // Abschnitte von Reihe zu Reihe für walkH: Ebene und Böschung linear dazwischen (Höhen ohne den Abstand 0,12 des Bandes)
    const list = [];
    for (let r = 0; r < R - 1; r++) {
      if (!A[r] && !A[r + 1]) continue;
      if (Math.hypot(rows[r + 1].x - rows[r].x, rows[r + 1].z - rows[r].z) < 0.01) continue;
      list.push({ pid: p.id, x0: rows[r].x, z0: rows[r].z, dx0: dir[r * 2], dz0: dir[r * 2 + 1], x1: rows[r + 1].x, z1: rows[r + 1].z, dx1: dir[r * 2 + 2], dz1: dir[r * 2 + 3], hw, yl0: yl[r], yl1: yl[r + 1], yr0: yr[r], yr1: yr[r + 1], al0: al[r], al1: al[r + 1], ar0: ar[r], ar1: ar[r + 1],
        kl0: kl[r], kl1: kl[r + 1], kr0: kr[r], kr1: kr[r + 1], fl0: fl[r] - 0.12, fl1: fl[r + 1] - 0.12, fr0: fr[r] - 0.12, fr1: fr[r + 1] - 0.12 });
    }
    return { yl, yr, al, ar, kl, kr, fl, fr, list };
  },
  // Reihen, an denen keine Bank sein darf: in oder nahe an anderen Bändern, an Liftstationen, Gebäuden und Häusern,
  // auf Brücken und über Galerien. side: Talseite je Reihe (1 rechts, −1 links)
  bankMask(p, rows, dir, side) {
    const G = this.G, B = this.BANK, R = rows.length, hw = p.width / 2, reach = hw + B.max * B.run, mask = new Uint8Array(R);
    const P = this.bankP || this.bankPrep(), [x0, z0, x1, z1] = P.box.get(p) || this.pathBox(p);
    const inBox = (x, z, pad) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad;
    const obs = P.obs.filter((o) => inBox(o.x, o.z, reach + 24 + 2 * o.r));
    // Abschnitte der anderen Bänder in einem groben Raster (32 m), jeweils mit ihrem Sperrabstand eingetragen
    const segs = new Map(), SC = 32;
    for (const q of G.paths) {
      if (q === p || !this.bankWith(q)) continue;
      const d = q.width / 2 + hw + 10, Q = q.pts;
      const qb = P.box.get(q);
      if (!qb || qb[2] < x0 - d || qb[0] > x1 + d || qb[3] < z0 - d || qb[1] > z1 + d) continue;
      for (let k = 0; k < Q.length - 1; k++) {
        const a = Q[k], b = Q[k + 1], sx0 = Math.min(a.x, b.x) - d, sx1 = Math.max(a.x, b.x) + d, sz0 = Math.min(a.z, b.z) - d, sz1 = Math.max(a.z, b.z) + d;
        if (sx1 < x0 || sx0 > x1 || sz1 < z0 || sz0 > z1) continue;
        for (let i = Math.floor(sx0 / SC); i <= Math.floor(sx1 / SC); i++) for (let j = Math.floor(sz0 / SC); j <= Math.floor(sz1 / SC); j++) {
          const key = i * 65536 + j; let l = segs.get(key);
          if (!l) segs.set(key, (l = []));
          l.push(a.x, a.z, b.x, b.z, d);
        }
      }
    }
    // Häuser echter Orte und der Fantasie-Dörfer (unveränderlich, darum nicht in der Kennzahl)
    const dec = (G.decor || []).length < 400 ? G.decor || [] : (() => { const near = decorNear(G), set = new Set(); for (const a of p.pts) for (const o of near(a.x, a.z, reach + 40)) set.add(o); return set; })();
    for (const o of dec) { const r = Math.max(o.w || 12, o.d || 12) / 2; if (inBox(o.x, o.z, reach + 24 + 2 * r)) obs.push({ x: o.x, z: o.z, r }); }
    const gal = pathGalleries(p.pts, p.width).list;
    for (let r = 0; r < R; r++) {
      const cx = rows[r].x, cz = rows[r].z, dx = dir[r * 2], dz = dir[r * 2 + 1];
      let m = this.onBridge(cx, cz) || this.onBridge(cx + dz * hw, cz - dx * hw) || this.onBridge(cx - dz * hw, cz + dx * hw);
      for (let i = 0; !m && i < gal.length; i++) m = Math.hypot(cx - gal[i].x, cz - gal[i].z) < gal[i].half + gal[i].hw + 10;
      const sl = segs.get(Math.floor(cx / SC) * 65536 + Math.floor(cz / SC));
      if (sl) for (let i = 0; !m && i < sl.length; i += 5) m = nahSeg(cx, cz, sl[i], sl[i + 1], sl[i + 2], sl[i + 3], sl[i + 4]);
      for (let i = 0; !m && i < obs.length; i++) {
        const o = obs[i], px = o.x - cx, pz = o.z - cz, a = px * dx + pz * dz, u = (pz * dx - px * dz) * side[r]; // u > 0: talseitig
        if (Math.abs(a) > o.r + 12) continue;
        // Liftstationen auf beiden Seiten; Gebäude nur, wo das Band angehoben wird (Talseite bis über die Mitte)
        m = o.st ? Math.abs(u) < reach + o.r + 12 : u + o.r > -hw * 0.5 && u - o.r < reach + 12;
      }
      mask[r] = m ? 1 : 0;
    }
    return mask;
  },
  // Bänder, an deren Einmündung die Bank ausläuft (alles, was im Winter als Band gezeichnet wird)
  bankWith(q) { return q.pts && q.pts.length > 1 && (q.type === 'piste' || q.type === 'tour' || q.type === 'loipe' || q.type === 'schlitten'); },
  pathBox(p) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const a of p.pts) { x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z); }
    return [x0, z0, x1, z1];
  },
  // einmal je syncAll: Hindernisse (Gebäude, Liftstationen, Ortshäuser) und Begrenzungsrechtecke der Wege
  bankPrep() {
    const G = this.G, obs = [], box = new Map(), id = (k, x, z) => k + '@' + Math.round(x) + ',' + Math.round(z);
    for (const b of G.buildings) {
      const d = BUILDINGS[b.type], s = Math.sin(b.rot || 0), c = Math.cos(b.rot || 0), key = id('b' + b.id, b.x, b.z);
      if (d.course) for (let lz = -d.d / 2; lz <= d.d / 2; lz += 20) obs.push({ id: key, x: b.x - lz * s, z: b.z + lz * c, r: d.w / 2 + 2 }); // Rennstrecke: ganze Länge
      else obs.push({ id: key, x: b.x, z: b.z, r: Math.max(d.w, d.d) / 2 });
    }
    for (const l of G.lifts) for (const st of liftStations(l)) obs.push({ id: id('l' + l.id, st.x, st.z), x: st.x, z: st.z, r: Math.max(st.w, st.d) / 2, st: true });
    if (G.village && G.village.houses) for (const h of villageBuilt(G)) obs.push({ id: id('v', h.x, h.z), x: h.x, z: h.z, r: Math.max(h.w || 12, h.d || 12) / 2 });
    for (const q of G.paths) if (q.pts && q.pts.length) box.set(q, this.pathBox(q));
    return (this.bankP = { obs, box });
  },
  // Kennzahl der Umgebung eines Bandes mit Schneebank: Hindernisse und andere Bänder in der Nähe. Ändert sie sich
  // (Gebäude gebaut, Lift verlegt, Piste mündet neu ein), wird nur dieses Band neu gebaut.
  bankSig(p) {
    const P = this.bankP || this.bankPrep(), [x0, z0, x1, z1] = P.box.get(p) || this.pathBox(p), pad = p.width / 2 + this.BANK.max * this.BANK.run + 30, ids = new Set();
    for (const o of P.obs) { const d = pad + 2 * o.r; if (o.x > x0 - d && o.x < x1 + d && o.z > z0 - d && o.z < z1 + d) ids.add(o.id); }
    for (const q of this.G.paths) {
      if (q === p || !this.bankWith(q)) continue;
      const b = P.box.get(q), d = pad + q.width / 2;
      if (b && b[0] < x1 + d && b[2] > x0 - d && b[1] < z1 + d && b[3] > z0 - d) ids.add(q.id + ':' + q.pts.length + ':' + q.width + ':' + q.pts[0].x.toFixed(1) + ':' + q.pts[q.pts.length - 1].z.toFixed(1));
    }
    return [...ids].join(',');
  },
  // Teile eines Bandes, die innerhalb einer anderen Piste liegen (Ein- und Ausfahrten)
  ribbonInside(m) {
    // sk: Böschungsspalten außen (Schneebank); sie übernehmen die Absenkung ihrer Kante
    const { p, us, sk } = m.userData.rib, pos = m.geometry.attributes.position.array, C = us.length, CC = C + 2 * sk, R = pos.length / 3 / CC;
    const ins = new Uint8Array(R * CC), lower = new Uint8Array(R * CC);
    const others = this.G.paths.filter((q) => q !== p && q.type === 'piste' && q.pts && q.pts.length > 1);
    if (!others.length) return { ins, lower };
    // Nur Stücke der anderen Piste nahe am Umriss dieses Bandes können näher als pad liegen: meist keine oder wenige
    let X0 = Infinity, X1 = -Infinity, Z0 = Infinity, Z1 = -Infinity; for (let i = 0; i < pos.length; i += 3) { const a = pos[i], b = pos[i + 2]; if (a < X0) X0 = a; if (a > X1) X1 = a; if (b < Z0) Z0 = b; if (b > Z1) Z1 = b; }
    const nah = (S, x, z, w) => { for (let i = 0; i < S.length; i += 4) { if (Math.abs(S[i] - x) > 200 && Math.abs(S[i + 1] - z) > 200) continue; if (nahSeg(x, z, S[i], S[i + 1], S[i + 2], S[i + 3], w)) return true; } return false; }; // distToPath(q, x, z)[0] < w
    for (const q of others) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const S = [];
      for (const a of q.pts) { x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z); }
      const pad = q.width / 2 + p.width / 2 + 4, d = pad + 1;
      for (let k = 0; k < q.pts.length - 1; k++) { const a = q.pts[k], b = q.pts[k + 1]; if (Math.max(a.x, b.x) > X0 - d && Math.min(a.x, b.x) < X1 + d && Math.max(a.z, b.z) > Z0 - d && Math.min(a.z, b.z) < Z1 + d) S.push(a.x, a.z, b.x, b.z); }
      if (!S.length) continue;
      for (let r = 0; r < R; r++) {
        const mi = (r * CC + sk + (C >> 1)) * 3, cx = pos[mi], cz = pos[mi + 2];
        if (cx < x0 - pad || cx > x1 + pad || cz < z0 - pad || cz > z1 + pad) continue;
        if (!nah(S, cx, cz, pad)) continue;
        for (let c = 0; c < C; c++) {
          const i = r * CC + c + sk;
          if (nah(S, pos[i * 3], pos[i * 3 + 2], q.width / 2 + 0.5)) { ins[i] = 1; if (p.id > q.id) lower[i] = 1; }
        }
        for (let c = 0; c < sk; c++) { lower[r * CC + c] = lower[r * CC + sk]; lower[r * CC + CC - 1 - c] = lower[r * CC + CC - 1 - sk]; }
      }
    }
    return { ins, lower };
  },
  colorRibbon(m) {
    const { p, rowK, us, sk } = m.userData.rib, G = this.G, ov = this.overlay;
    const col = m.geometry.attributes.color.array, C = us.length, CC = C + 2 * sk;
    const pos = m.geometry.attributes.position.array;
    if (!m.userData.baseY) m.userData.baseY = Float32Array.from({ length: pos.length / 3 }, (_, i) => pos[i * 3 + 1]);
    const key = this.G.paths.map((q) => q.id + ':' + q.pts.length + ':' + q.width + ':' + (q.pts[0] && q.pts[0].x.toFixed(1))).join(',');
    if (m.userData.insKey !== key) { m.userData.insKey = key; m.userData.inside = this.ribbonInside(m); }
    const { ins, lower } = m.userData.inside, bY = m.userData.baseY;
    for (let i = 0; i < bY.length; i++) pos[i * 3 + 1] = bY[i] - (lower[i] ? 0.09 : 0);
    m.geometry.attributes.position.needsUpdate = true;
    // Loipe: weiße Spur mit blauem Rand (Loipen-Markierung)
    const edgeCol = p.type === 'piste' ? [[0, 0, 0], [0.3, 0.52, 0.95], [0.9, 0.3, 0.27], [0.3, 0.3, 0.35]][p.diff] : p.type === 'tour' ? [0.95, 0.55, 0.2] : p.type === 'loipe' ? [0.2, 0.5, 0.95] : p.type === 'schlitten' ? [0.62, 0.36, 0.82] : p.type === 'wander' ? [0.6, 0.53, 0.42] : [0.42, 0.31, 0.21];
    for (let r = 0; r < rowK.length; r++) {
      const k = Math.min(rowK[r], p.pts.length - 1); // Band kann nach Bearbeiten kurz veraltet sein
      let base;
      if (p.type === 'piste') {
        const gr = p.groom[k], sd = snowAt(G, p, k);
        base = [0.99, 0.995, 1];
        const mix = (c, f) => { f = clamp(f, 0, 1); base = base.map((v, i) => v + (c[i] - v) * f); };
        if (ov === 'snow') mix(sd < 15 ? [0.75, 0.5, 0.3] : sd < 30 ? [0.98, 0.8, 0.35] : [0.45, 0.8, 0.5], 0.75);
        else if (ov === 'groom') mix(gr < 0.45 ? [0.9, 0.35, 0.3] : gr < 0.75 ? [0.98, 0.8, 0.35] : [0.45, 0.8, 0.5], 0.7);
        else { if (sd < 15) mix([0.66, 0.58, 0.48], (15 - sd) / 15 * 0.65); if (gr < 0.45) mix([0.8, 0.84, 0.92], (0.45 - gr) * 1.6); }
        if (!p.open || p.closed) mix([0.85, 0.85, 0.88], 0.35);
      } else if (p.type === 'tour') base = [0.86, 0.89, 0.95];
      else if (p.type === 'loipe') base = !p.open || p.closed ? [0.8, 0.8, 0.84] : [0.7, 0.81, 0.98]; // gespurte Loipe: hellblau
      else if (p.type === 'schlitten') base = !p.open || p.closed ? [0.8, 0.8, 0.84] : [0.84, 0.8, 0.97]; // festgefahrene Rodelbahn: zartes Lila (Rodelbahn-Markierung)
      else if (p.type === 'wander') base = [0.72, 0.65, 0.53]; // heller Schotter
      else base = [0.56, 0.43, 0.3];
      for (let c = 0; c < C; c++) {
        const edge = C > 3 && (c < 2 || c > C - 3) && !ins[r * CC + c + sk];
        const v = edge ? edgeCol : base, i = (r * CC + c + sk) * 3;
        col[i] = v[0]; col[i + 1] = v[1]; col[i + 2] = v[2];
      }
      // Böschung der Schneebank: Schneefarbe der Reihe, etwas dunkler, ohne Randstreifen
      for (let c = 0; c < 2 * sk; c++) { const i = (r * CC + (c < sk ? c : C + c)) * 3; col[i] = base[0] * 0.96; col[i + 1] = base[1] * 0.96; col[i + 2] = base[2] * 0.96; }
    }
    m.geometry.attributes.color.needsUpdate = true;
  },
  recolorRibbons() { for (const o of this.objs.values()) if (o.group.userData.ribbon) this.colorRibbon(o.group.userData.ribbon); },
  // Pistenmarkierungen: Stange mit runder Tafel in der Farbe der Piste (abwechselnd links/rechts)
  // Galerie-Portale, wo Pisten und Wege auf echten Karten Hauptstraße oder Bahn queren (pathGalleries)
  buildGalleries() {
    if (this.galGroup) { this.drop(this.galGroup); this.galGroup = null; }
    this.galList = [];
    if (!CURMAP) return;
    const G = this.G, grp = new THREE.Group();
    for (const p of G.paths) for (const g of pathGalleries(p.pts, p.width).list) this.galList.push(g);
    for (const g of this.galList) for (const s of [-1, 1]) {
      const m = this.model('galerie-' + g.hw, () => makeGalleryPortal(g.hw)), x = g.x + g.dx * g.half * s, z = g.z + g.dz * g.half * s;
      const o = this.instModel(m, x, th(G, x, z), z, 0);
      o.rotation.y = Math.atan2(g.dx * s, g.dz * s);
      grp.add(o);
    }
    if (grp.children.length) { this.galGroup = grp; this.root.add(grp); }
  },
  // Brücken, wo Pisten und Wege auf echten Karten einen Fluss queren (pathBridges): Fahrbahn gerade von Ufer zu Ufer,
  // 0,25 m über dem Gelände an den Auflagern. bridgeList rechnet die Lage (für walkH), buildBridges zeichnet sie.
  bridgeList() {
    this.bridges = [];
    if (!CURMAP || !this.terrainGeo) return;
    for (const p of this.G.paths) for (const b of pathBridges(p.pts, p.width).list) {
      const L = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) || 1;
      this.bridges.push({ x0: b.x0, z0: b.z0, dx: (b.x1 - b.x0) / L, dz: (b.z1 - b.z0) / L, L, w: p.width, hw: p.width / 2 + 0.6,
        y0: this.surfH(b.x0, b.z0) + 0.25, y1: this.surfH(b.x1, b.z1) + 0.25 });
    }
  },
  buildBridges() {
    if (this.bridgeGroup) {
      this.root.remove(this.bridgeGroup);
      this.bridgeGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.bridgeGroup = null;
    }
    if (!this.bridges || !this.bridges.length) return;
    const B = new GB(), R = new GB(), one = new THREE.Vector3(1, 1, 1);
    for (const b of this.bridges) {
      const ry = Math.atan2(b.dx, b.dz), nx = -b.dz, nz = b.dx, hw = b.w / 2, k = Math.hypot(b.L, b.y1 - b.y0) / b.L;
      const at = (t, u) => [b.x0 + b.dx * t + nx * u, b.y0 + (b.y1 - b.y0) * t / b.L, b.z0 + b.dz * t + nz * u];
      // Teile, die der geneigten Fahrbahn folgen: erst um die eigene Querachse kippen, dann drehen (Reihenfolge YXZ)
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(b.y1 - b.y0, b.L), ry, 0, 'YXZ'));
      const tilted = (g, w, h, len, t, u, dy, col) => { const [x, y, z] = at(t, u); g.add(new THREE.BoxGeometry(w, h, len * k), col, new THREE.Matrix4().compose(new THREE.Vector3(x, y + dy, z), q, one)); };
      // Bohlen der Fahrbahn (Dach-Material: im Winter verschneit)
      const n = Math.max(2, Math.round(b.L / 1.2)), seg = b.L / n;
      R.mt(MT.BOARD);
      for (let i = 0; i < n; i++) tilted(R, b.w + 0.4, 0.14, seg - 0.06, (i + 0.5) * seg, 0, -0.07, 0xffffff);
      // Längsträger darunter, Randbalken außen
      B.mt(MT.BOARD);
      for (const u of [-hw + 0.6, 0, hw - 0.6]) tilted(B, 0.5, 0.75, b.L, b.L / 2, u, -0.52, PAL.woodD);
      for (const u of [-hw - 0.2, hw + 0.2]) tilted(B, 0.22, 0.32, b.L, b.L / 2, u, -0.14, PAL.wood);
      // Geländer links und rechts: Pfosten, Handlauf und Mittellatte
      const np = Math.max(2, Math.round(b.L / 2.5)), ps = b.L / np;
      for (const u of [-hw - 0.2, hw + 0.2]) {
        for (let i = 0; i <= np; i++) { const [x, y, z] = at(i * ps, u); B.box(0.14, 1.15, 0.14, x, y - 0.05, z, PAL.woodD, ry); }
        tilted(B, 0.12, 0.1, b.L, b.L / 2, u, 1.05, PAL.wood);
        tilted(B, 0.06, 0.08, b.L, b.L / 2, u, 0.54, PAL.wood);
      }
      // Widerlager aus Beton an beiden Ufern, bei langen Brücken ein Pfeiler in der Mitte
      B.mt(MT.CONCRETE);
      for (const t of [0.8, b.L - 0.8]) { const [x, y, z] = at(t, 0); B.box(b.w + 1.4, 2.4, 1.6, x, y - 2.65, z, 0xb0aea8, ry); }
      if (b.L > 30) {
        const [x, y, z] = at(b.L / 2, 0), g = this.surfH(x, z) - 2;
        if (y - 0.95 > g) B.box(b.w * 0.8, y - 0.95 - g, 1.2, x, g, z, 0xa4a29c, ry);
      }
    }
    const grp = this.instModel({ body: B.build(), roof: R.build(), lights: [] }, 0, 0, 0, 0);
    this.bridgeGroup = grp; this.root.add(grp);
  },
  buildPoles() {
    const G = this.G;
    for (const k of ['poles', 'discs']) if (this[k]) { this.root.remove(this[k]); this[k].geometry.dispose(); this[k] = null; }
    const list = [];
    if (G.season === 'winter') for (const p of G.paths) {
      if (p.type !== 'piste') continue;
      for (let k = 2, side = 1; k < p.pts.length - 1; k += 4, side = -side) {
        const a = p.pts[k - 1], b = p.pts[k + 1], q = p.pts[k];
        const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
        const x = q.x + nx * side * (p.width / 2 + 1.5), z = q.z + nz * side * (p.width / 2 + 1.5);
        list.push([x, this.terrainGeo ? this.walkH(x, z) : th(G, x, z), z, DIFF[p.diff].hex, Math.atan2(b.x - a.x, b.z - a.z)]); // auf der Böschung der Schneebank
      }
    }
    if (!list.length) return;
    const P = new GB(); P.cyl(0.05, 0.06, 2.2, 5, 0, 0, 0, 0x2a2a30);
    const D = new GB(); D.cyl(0.32, 0.32, 0.05, 14, 0, 1.9, 0, 0xffffff, Math.PI / 2); D.cyl(0.12, 0.12, 0.06, 10, 0, 1.9, 0, 0xffffff, Math.PI / 2);
    const mat = this.patchSun(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const poles = new THREE.InstancedMesh(P.build(), mat, list.length), discs = new THREE.InstancedMesh(D.build(), mat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1.2, 1.2, 1.2), c = new THREE.Color();
    list.forEach(([x, y, z, col, yaw], i) => {
      e.set(0, yaw, 0); q.setFromEuler(e); m.compose(v.set(x, y - 0.15, z), q, sc);
      poles.setMatrixAt(i, m); discs.setMatrixAt(i, m); discs.setColorAt(i, c.set(col));
    });
    poles.castShadow = discs.castShadow = true;
    poles.computeBoundingSphere(); discs.computeBoundingSphere();
    this.poles = poles; this.discs = discs; this.root.add(poles, discs);
    this.updatePoleLod();
  },
  // Kennzahl der Wege: ändert sie sich, werden die Bäume neu gebaut (Begleitbäume räumen neue Pisten)
  pathSig() { let n = 0; for (const p of this.G.paths) n += p.pts.length * 31 + (p.width || 0); return this.G.paths.length + ':' + n; },
  refreshTrees() { if (this.G.treesDirty || (this.Q.comp && this.treePathSig !== this.pathSig())) this.buildTrees(); },
  // nach dem Bauen: Gelände, Textur, Bäume und Objekte aktualisieren
  afterChange(terrainChanged) {
    if (terrainChanged) {
      this.updateTerrain();
      if (this.contourLabels) { this.root.remove(this.contourLabels); this.contourLabels.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.contourLabels = null; if (this.plan) this.buildContourLabels(); }
      for (const o of this.objs.values()) if (o.group.userData.ribbon) o.sig = '';
      for (const b of this.G.buildings) b.y = buildingGround(this.G, b);
    }
    this.refreshTrees();
    this.renderSplat();
    this.syncAll();
  },
  onSeason() {
    if (this.seasonShown === this.G.season) return;
    this.seasonShown = this.G.season;
    this.buildBaseColors(); this.renderSplat(); this.buildTrees(); this.buildPoles(); this.buildPanorama(); this.buildLake();
    const winter = this.G.season === 'winter';
    this.matRoof.color.set(winter ? 0xffffff : 0x9a8a72); this.matRoofM.color.copy(this.matRoof.color);
    if (this.terrU) this.terrU.uWinter.value = winter ? 1 : 0;
    // Bodendetail der Jahreszeit (dieselbe Textur-Art, der Shader bleibt)
    if (this.terrainMat) this.terrainMat.bumpMap = this.bumpTex = this.detailTex(winter);
    this.terrU.uDetN.value = this.detailNormals(winter);
    if (this.cliffMat) this.cliffMat.bumpMap = this.bumpTex;
  },

  // ---------- Figuren ----------
  // Figuren: je Pose drei Stufen { im, n, cap } – nah (erst beim ersten Gebrauch, nur mit Nahmodell), mittel, fern.
  // putFig wählt die Stufe je Figur nach ihrem Abstand zur Kamera (FIG_LOD).
  figTier(geo, cap, cast) {
    const im = this.schattenIndex(new THREE.InstancedMesh(this.teilen(geo), this.matFig, cap));
    im.frustumCulled = false; im.castShadow = cast; im.count = 0; im.userData.fig = true;
    im.setColorAt(0, new THREE.Color(1, 1, 1));
    this.root.add(im);
    return { im, n: 0, cap };
  },
  buildFigures() {
    // seat/bar: Gäste auf Terrassen, an der Theke und auf der Sommerrodelbahn (ohne Ski), deutlich weniger Stück
    const poses = ['ski', 'stand', 'walk', 'sit', 'bike', 'fallen', 'tour', 'seat', 'bar'];
    this.fig = {};
    for (const p of poses) {
      const mid = this.model('fig-' + p, () => ({ body: figMerge(makeFigure(p)) }));
      const far = this.model('figfern-' + p, () => ({ body: figMerge(makeFigureLow(p)) }));
      const cap = p === 'seat' || p === 'bar' ? 500 : 1600;
      this.fig[p] = { t: [null, this.figTier(mid.body, cap, true), this.figTier(far.body, cap, false)], nearOk: undefined };
    }
    const cat = makeCat();
    this.catMesh = this.instBody(cat, 12); this.catMesh.castShadow = true; this.root.add(this.catMesh);
    this.catNear = null; // Nahmodell, erst bei Bedarf
    this.sledMesh = this.instBody(makeSled(), 80); this.root.add(this.sledMesh);
    this.coasterMesh = this.instBody(makeCoaster(), 64); this.coasterMesh.castShadow = true; this.root.add(this.coasterMesh);
    // Kühe an den Almen (Fleckvieh, Braunvieh)
    this.cowMesh = [0, 1].map((k) => { const m = this.instBody(makeCow(k), 90); m.castShadow = true; m.count = 0; this.root.add(m); return m; });
    this.cowNear = [null, null, null, null]; // Nahmodelle (Rasse × Haltung), erst bei Bedarf (cowNearMesh)
    this._e2 = new THREE.Euler(0, 0, 0, 'YXZ');
    // Pistenrettung: Akja, Motorschlitten, Geländewagen, Hubschrauber mit eigenem Rotor
    const inst = (geo, n) => { const m = this.instBody(geo, n); m.castShadow = true; m.count = 0; this.root.add(m); return m; };
    this.resc = { akja: inst(makeAkja(), 24), sled: inst(makeSnowmobile(), 12), car: inst(makeRescueCar(), 12), heli: inst(makeHeli(), 6), rotor: inst(makeRotor(), 6), spin: 0 };
    // In der Luft (sim.js 'air'): Gleitschirme (Kappe in Instanzfarbe, Leinen) und Laufkatzen der Zip-Line
    const gl = makeGlider(), canopy = new THREE.InstancedMesh(gl.canopy, this.matFigJ, 32);
    canopy.frustumCulled = false; canopy.count = 0; canopy.setColorAt(0, new THREE.Color(1, 1, 1)); this.root.add(canopy);
    const lines = new THREE.InstancedMesh(gl.lines, this.matFig, 32); lines.frustumCulled = false; lines.count = 0; this.root.add(lines);
    this.air = { canopy, lines, trolley: inst(makeTrolley(), 48) };
    this.headlights = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(glowBlend(new THREE.SpriteMaterial({ map: this.glowTex, depthWrite: false, transparent: true, opacity: 0, fog: false })));
      sp.scale.set(14, 14, 1); sp.userData.bewegt = true; this.root.add(sp); this.headlights.push(sp);
    }
  },
  _m: new THREE.Matrix4(), _q: new THREE.Quaternion(), _e: new THREE.Euler(0, 0, 0, 'YXZ'), _v: new THREE.Vector3(), _s: new THREE.Vector3(), _c: new THREE.Color(),
  // Instanzfarbe nur schreiben (und später hochladen), wenn sie sich ändert
  setInstCol(im, i, r, g, b) {
    const a = im.instanceColor.array, o = i * 3;
    r = Math.fround(r); g = Math.fround(g); b = Math.fround(b);
    if (a[o] !== r || a[o + 1] !== g || a[o + 2] !== b) { a[o] = r; a[o + 1] = g; a[o + 2] = b; im.userData.colDirty = true; }
  },
  // n Instanzen zeigen; nur den benutzten Bereich der Puffer zur Grafikkarte schicken
  flushInst(im, n) {
    im.count = n; im.visible = n > 0; // leere Instanzen kosten sonst einen Draw-Call (auch im Schatten)
    if (!n) return;
    this.uploadRange(im.instanceMatrix, n * 16);
    if (im.userData.colDirty) { this.uploadRange(im.instanceColor, n * 3); im.userData.colDirty = false; }
  },
  uploadRange(a, count) { a.clearUpdateRanges(); a.addUpdateRange(0, count); a.needsUpdate = true; },
  // Nahstufe einer Pose beim ersten Gebrauch anlegen (nur mit Nahmodell; auf „Niedrig“ nie, siehe updateDynamic)
  figNearTier(pose) {
    const f = this.fig[pose];
    if (f.nearOk === undefined) {
      const m = this.figNearModel(pose);
      f.nearOk = !!(m && m.body);
      if (f.nearOk) f.t[0] = this.figTier(m.body, 200, true);
    }
    return f.t[0];
  },
  putFig(pose, x, y, z, yaw, pitch, roll, ci, scale = MAN, fixed) {
    const f = this.fig[pose];
    if (!fixed) scale *= this.figBoost || 1;
    // Stufe nach dem Abstand zur Kamera; ist sie voll oder fehlt sie, die nächstgröbere
    const cp = this.camera.position, d2 = (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2;
    let k = d2 < this.figNear2 ? 0 : d2 < this.figMid2 ? 1 : 2, T = null;
    if (k === 0 && !this.figNearTier(pose)) k = 1;
    for (; k < 3; k++) { T = f.t[k]; if (T && T.n < T.cap) break; T = null; }
    if (!T) return;
    this._e.set(pitch, yaw, roll); this._q.setFromEuler(this._e);
    this._m.compose(this._v.set(x, y, z), this._q, this._s.set(scale, scale, scale));
    T.im.setMatrixAt(T.n, this._m);
    if (!this.skierLin) this.skierLin = SKIER_COLORS.map((h) => new THREE.Color(h));
    const c = this.skierLin[ci]; this.setInstCol(T.im, T.n, c.r, c.g, c.b);
    T.n++;
  },
  // Boden unter Figuren: Schneebank, wenn das Netz steht, sonst das Raster
  figH(x, z) { return this.terrainGeo ? this.walkH(x, z) : th(this.G, x, z); },
  updateDynamic() {
    const G = this.G;
    for (const k in this.fig) for (const T of this.fig[k].t) if (T) T.n = 0;
    // nah: echte Größe; weit weg werden Gäste vergrößert, damit man sie noch sieht
    this.figBoost = this.photo ? 1 : clamp(1 + (this.cam.dist - 280) / 420, 1, 3);
    // Nahstufe (Fahrzeuge und Figuren): Reichweite aus der Grafikstufe, im Fotomodus und beim Selbstfahren überall; auf „Niedrig“ nie
    const closeR = !this.Q.close ? 0 : this.photo || (this.ride && !this.ride.kfz) ? Infinity : this.Q.close;
    const fn = closeR ? FIG_LOD.near * (this.photo ? 2 : 1) : 0;
    this.figNear2 = fn * fn; this.figMid2 = this.photo ? Infinity : (FIG_LOD.mid * (this.Q.far || 1)) ** 2;
    const winter = G.season === 'winter';
    // Lifte
    for (const l of G.lifts) {
      const o = this.objs.get(l.id); if (!o) continue;
      const cars = o.group.userData.cars;
      const def = LIFTS[l.type];
      if (def.carrier === 'belt') {
        for (const c of l.cars) for (const s of c.riders) {
          const p = carPos(l, c);
          const x = lerp(l.g.ax, l.g.bx, p.f), z = lerp(l.g.az, l.g.bz, p.f);
          this.putFig('stand', x, th(G, x, z) + 0.4, z, Math.PI / 2 - l.g.ang, 0, 0, s.ci);
        }
        continue;
      }
      if (!cars) continue;
      const cnt = { main: 0, gondola: 0 }, far = { main: 0, gondola: 0 }, cls = { main: 0, gondola: 0 };
      const slope = Math.atan2(l.g.by - l.g.ay, l.g.len);
      const cp = this.camera.position, fk = this.Q.far || 1, N2 = (LIFT_LOD.near * fk) ** 2, F2 = (LIFT_LOD.far * fk) ** 2, C2 = closeR * closeR;
      for (const c of l.cars) {
        const kind = c.kind || 'main';
        const set = cars[kind]; if (!set) continue;
        const p = carPos(l, c);
        let y = def.rail ? th(G, p.x, p.z) + 0.5 : cableY(l, p.f);
        // Entfernung zur Kamera: nah volles Modell, mittel einfaches, sehr weit gar nicht
        const d2 = (p.x - cp.x) ** 2 + (y - cp.y) ** 2 + (p.z - cp.z) ** 2;
        if (d2 > F2 && !this.photo) continue;
        const near = d2 < N2 || this.photo;
        const yaw = -l.g.ang + (def.shuttle ? 0 : p.yaw);
        this._e.set(0, yaw, def.rail ? slope : 0, 'YXZ'); this._q.setFromEuler(this._e);
        this._e.order = 'YXZ';
        const sc = def.rail ? 1 : CARRIER_S;
        this._m.compose(this._v.set(p.x, y, p.z), this._q, this._s.set(sc, sc, sc));
        if (d2 < C2 && this.carNear(set)) { const i = cls[kind]++; set.nh.setMatrixAt(i, this._m); if (set.ngl) set.ngl.setMatrixAt(i, this._m); }
        else if (near) { const i = cnt[kind]++; set.im.setMatrixAt(i, this._m); if (set.gl) set.gl.setMatrixAt(i, this._m); } else set.lo.setMatrixAt(far[kind]++, this._m);
        if (!c.riders.length || kind === 'gondola') continue;
        if (def.carrier === 'chair' || def.carrier === 'kombi') {
          const n = def.seats;
          const hd = l.g.ang - p.yaw, hx = Math.cos(hd), hz = Math.sin(hd);
          c.riders.forEach((s, ri) => {
            const lz = (ri - (n - 1) / 2) * 0.65 * CARRIER_S;
            const wx = p.x - hz * lz, wz = p.z + hx * lz;
            this.putFig('sit', wx + hx * 0.1, y - (STATION_H[def.station] - 0.5) - 0.45 * CARRIER_S, wz + hz * 0.1, Math.PI / 2 - hd, 0, 0, s.ci, CARRIER_S, true);
          });
        } else if (def.ground && !def.rail) {
          c.riders.forEach((s, ri) => {
            const back = ri * 2.2;
            const x = p.x - l.g.dx * back, z = p.z - l.g.dz * back;
            this.putFig(winter ? 'stand' : 'walk', x, th(G, x, z), z, Math.PI / 2 - l.g.ang, -0.15, 0, s.ci);
          });
        }
      }
      for (const k in cars) {
        const set = cars[k]; this.flushInst(set.im, cnt[k]); this.flushInst(set.lo, far[k]);
        if (set.gl) this.flushInst(set.gl, cnt[k]);
        if (set.nh) { this.flushInst(set.nh, cls[k]); if (set.ngl) this.flushInst(set.ngl, cls[k]); }
      }
    }
    // Gäste
    let nSled = 0, nCoast = 0; // Schlitten der Rodler im Winter, Wagen der Sommerrodelbahn
    for (const s of G.skiers) {
      if (s.st === 'inside' || s.st === 'gone' || s.st === 'ride' || s.st === 'down' || s.st === 'air') continue;
      if (s.st === 'rodel') {
        // Sommerrodelbahn: in der Schlange stehend; unterwegs im Wagen auf den Schienen (ein Großer, davor ein Kind)
        const r = s.rod; if (!r) continue;
        if (r.ph === 'wait') { this.putFig('walk', s.x, (this.terrainGeo ? this.groundH(s.x, s.z) : th(G, s.x, s.z)) + 0.27, s.z, Math.PI / 2 - s.head, 0, 0, s.ci); continue; }
        const fx = Math.cos(s.head), fz = Math.sin(s.head), y = (s.ry ?? th(G, s.x, s.z)) + RODEL.rail, yaw = Math.PI / 2 - s.head;
        if (nCoast < 64) {
          this._e2.set(Math.atan(r.sl) * (r.ph === 'up' ? 1 : -1), yaw, 0); this._q.setFromEuler(this._e2);
          this._m.compose(this._v.set(s.x, y, s.z), this._q, this._s.set(1.25, 1.25, 1.25));
          this.coasterMesh.setMatrixAt(nCoast++, this._m);
        }
        this.putFig('seat', s.x - fx * 0.3, y + 0.42, s.z - fz * 0.3, yaw, 0, 0, s.ci, MAN * 0.85);
        this.putFig('seat', s.x + fx * 0.32, y + 0.4, s.z + fz * 0.32, yaw, 0, 0, (s.ci + 5) % SKIER_COLORS.length, MAN * 0.6);
        continue;
      }
      let pose = 'stand', pitch = 0, roll = 0;
      // Höhe auf den Dreiecken des gezeichneten Netzes: th() glättet anders, aus der Nähe versinken Figuren sonst im Schnee
      const y = this.terrainGeo ? this.walkH(s.x, s.z) + 0.12 : th(G, s.x, s.z);
      if (s.st === 'sled') {
        // Rodler: bergab sitzend auf dem Schlitten, bergauf zu Fuß mit dem Schlitten im Schlepp
        const down = s.dir > 0, fx = Math.cos(s.head), fz = Math.sin(s.head);
        const sx = down ? s.x : s.x - fx * 1.6, sz = down ? s.z : s.z - fz * 1.6;
        if (nSled < 80) {
          const sy = down ? y : (this.terrainGeo ? this.walkH(sx, sz) + 0.12 : y);
          this._e.set(0, Math.PI / 2 - s.head, 0); this._q.setFromEuler(this._e);
          this._m.compose(this._v.set(sx, sy, sz), this._q, this._s.set(1.1, 1.1, 1.1));
          this.sledMesh.setMatrixAt(nSled++, this._m);
        }
        if (down) this.putFig('sit', s.x, y + 0.15, s.z, Math.PI / 2 - s.head, 0, s.lean || 0, s.ci, MAN * 0.85);
        else this.putFig('walk', s.x, y + Math.abs(Math.sin(s.phase * 1.3)) * 0.2, s.z, Math.PI / 2 - s.head, 0, 0, s.ci, MAN);
        continue;
      }
      if (s.st === 'move' || s.st === 'free' || s.st === 'xc') {
        const fr = s.st === 'free';
        if (s.mode === 'ski') pose = 'ski'; else if (s.mode === 'bike') pose = 'bike'; else if (s.mode === 'tour' || s.mode === 'xc') pose = 'tour'; else pose = 'walk';
        if (this.Q.powder && winter && s.mode === 'ski' && G.speed > 0 && Math.random() < (fr ? 0.6 : 0.18) && Math.abs(s.x - this.cam.x) < 500 && Math.abs(s.z - this.cam.z) < 500) {
          const back = -2;
          this.emit('soft', { x: s.x + Math.cos(s.head) * back, y: y + 0.6, z: s.z + Math.sin(s.head) * back, vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * (fr ? 6 : 3), vz: (Math.random() - 0.5) * 6, life: fr ? 1.3 : 0.8, max: fr ? 1.3 : 0.8, size: 2 + (G.newSnow > 10 || fr ? 2.5 : 0), grow: 1.5, col: [1, 1, 1], g: -3 });
        }
        const fx = Math.cos(s.head), fz = Math.sin(s.head);
        pitch = Math.atan2(y - (this.terrainGeo ? this.walkH(s.x + fx * 2, s.z + fz * 2) + 0.12 : th(G, s.x + fx * 2, s.z + fz * 2)), 2) * 0.9;
        roll = s.lean || 0;
      } else if (s.st === 'walk') pose = s.mode === 'tour' ? 'tour' : 'walk';
      else if (s.st === 'queue' || s.st === 'idle') pose = winter && s.mode === 'ski' ? 'stand' : 'walk';
      else if (s.st === 'fallen' || s.st === 'buried' || s.st === 'injured') pose = 'fallen';
      else if (s.st === 'fade') pose = s.mode === 'ski' ? 'ski' : 'walk';
      if ((pose === 'stand' || pose === 'tour') && s.st !== 'move' && s.st !== 'xc') {
        // Stehende mit Ski (und Tourengeher zu Fuß) auf den Hang legen: waagrecht steckten die langen Ski am Steilhang
        // mit einem Ende, quer zum Hang mit dem oberen Ski ganz im Schnee
        const fx = Math.cos(s.head || 0), fz = Math.sin(s.head || 0);
        pitch = Math.atan2(this.figH(s.x - fx, s.z - fz) - this.figH(s.x + fx, s.z + fz), 2) * 0.9;
        roll = Math.atan2(this.figH(s.x + fz, s.z - fx) - this.figH(s.x - fz, s.z + fx), 2) * 0.7;
      }
      const bob = pose === 'walk' ? Math.abs(Math.sin((s.walkPhase || 0) * 1.3)) * 0.25 : 0;
      const sc = s.st === 'fade' ? MAN * Math.max(0.05, s.alpha) : MAN;
      this.putFig(pose, s.x, y + bob - (s.st === 'buried' ? 1.6 : 0), s.z, Math.PI / 2 - (s.head || 0), pitch, roll, s.ci, sc);
    }
    // Selbst fahren: die eigene Figur (ride.js)
    const rd = this.ride;
    if (rd && !rd.kfz && !rd.fp && !rd.lift) {
      this.putFig(rd.fall > 0 ? 'fallen' : rd.bike ? 'bike' : 'ski', rd.x, rd.y, rd.z, Math.PI / 2 - rd.h, rd.fall > 0 ? 0 : rd.pitch, rd.lean, rd.ci, MAN, true);
      if (this.Q.powder && !rd.bike && rd.v > 4 && Math.random() < clamp(rd.v / 60 + Math.abs(rd.steer) * 0.4 + (rd.off ? 0.3 : 0), 0, 0.7)) {
        this.emit('soft', { x: rd.x - Math.cos(rd.h) * 1.5, y: rd.y + 0.4, z: rd.z - Math.sin(rd.h) * 1.5, vx: (Math.random() - 0.5) * 5, vy: 1.5 + Math.random() * (rd.off ? 5 : 2.5), vz: (Math.random() - 0.5) * 5, life: rd.off ? 1.2 : 0.7, max: rd.off ? 1.2 : 0.7, size: rd.off ? 1.6 : 0.9, grow: 1.2, col: [1, 1, 1], g: -3 });
      }
    }
    // Pistenraupen
    let n = 0, nn = 0; const cNah = this.Q.close && !this.lowMem ? this.Q.close * 1.3 : 0, cp = this.camera.position;
    G.cats.forEach((c, i) => {
      if (i >= 12) return;
      const y = this.terrainGeo ? this.walkH(c.x, c.z) + 0.1 : th(G, c.x, c.z); // auf der Schneebank
      this._e.set(0, Math.PI / 2 - c.head, 0); this._q.setFromEuler(this._e);
      this._m.compose(this._v.set(c.x, y, c.z), this._q, this._s.setScalar(FAHR.raupe.s));
      if (Math.hypot(c.x - cp.x, y - cp.y, c.z - cp.z) < cNah) { if (!this.catNear) { this.catNear = this.instBody(this.modelCache['cat-nah'] || Raupe.nah(), 12); this.catNear.castShadow = true; this.root.add(this.catNear); } this.catNear.setMatrixAt(nn++, this._m); } else this.catMesh.setMatrixAt(i - nn, this._m);
      const hl = this.headlights[n];
      hl.position.set(c.x + Math.cos(c.head) * 6, y + 3, c.z + Math.sin(c.head) * 6); hl.material.opacity = this.night * 0.9; hl.visible = this.night > 0;
      n++;
    });
    this.flushInst(this.catMesh, n - nn); if (this.catNear) this.flushInst(this.catNear, nn);
    for (let i = n; i < 12; i++) { this.headlights[i].material.opacity = 0; this.headlights[i].visible = false; }
    this.drawRescue(G, winter);
    this.drawAir(G);
    this.drawTerrace(G);
    this.drawCows(G);
    this.flushInst(this.sledMesh, nSled); this.flushInst(this.coasterMesh, nCoast);
    Show.figs(); // Publikum, Rennläufer und Musiker eines laufenden Events (show.js)
    for (const k in this.fig) for (const T of this.fig[k].t) if (T) this.flushInst(T.im, T.n);
  },

  // Gäste an der Gastronomie: je voller die Hütte (b.inside von cap), desto mehr sitzen sichtbar auf der Terrasse oder
  // stehen an Theke und Stehtischen (Plätze `spots` aus makeBuilding, feste Reihenfolge je Gebäude, damit niemand
  // springt). Bei Schnee, Regen, Sturm oder Nebel bleiben die meisten drin (Après-Bars unter dem Schirm nicht). Nur nahe
  // der Kamera, rein optisch: die Simulation kennt nur b.inside.
  drawTerrace(G) {
    const cp = this.camera.position, R2 = this.photo ? 1e12 : 650 * 650;
    const fair = G.weather === 'sonne' || G.weather === 'wolken' || G.weather === 'foehn';
    const NC = SKIER_COLORS.length;
    for (const b of G.buildings) {
      if (b.build || !b.inside) continue;
      const def = BUILDINGS[b.type];
      if (def.cat !== 'gastro' || (b.x - cp.x) ** 2 + (b.z - cp.z) ** 2 > R2) continue;
      const o = this.objs.get(b.id), lv = b.level || 1, m = this.modelCache['b-' + b.type + lv];
      if (!o || !m || !m.spots || !m.spots.length) continue;
      const S = m.spots, ms = def.ms || 1, cap = bDef(b).cap || 1;
      if (!m.spotOrder) { // feste, gemischte Reihenfolge: erst füllen sich überall ein paar Plätze, nicht ein Tisch nach dem anderen
        m.spotOrder = S.map((q, i) => i).sort((a, c) => ((a * 7919 + 13) % 101) - ((c * 7919 + 13) % 101) || a - c);
      }
      const n = Math.min(S.length, Math.max(1, Math.round(S.length * Math.min(1, b.inside / cap) * (fair || def.apres ? 1 : 0.25))));
      const c = Math.cos(b.rot), s = Math.sin(b.rot), y0 = o.group.position.y;
      for (let i = 0; i < n; i++) {
        const q = S[m.spotOrder[i]], lx = q[0] * ms, lz = q[2] * ms;
        const x = b.x + lx * c - lz * s, z = b.z + lx * s + lz * c, yaw = Math.PI / 2 - (q[3] + b.rot), ci = (b.id * 7 + m.spotOrder[i] * 5) % NC;
        // Sitzhöhe der vergrößerten Bank (0,5 × ms), die Figur behält ihre Größe: Oberschenkel auf die Bank
        if (q[4]) this.putFig('bar', x, y0 + q[1] * ms, z, yaw, 0, 0, ci, MAN, true);
        else this.putFig('seat', x, y0 + q[1] * ms + 0.5 * ms - 0.45 * MAN, z, yaw, 0, 0, ci, MAN, true);
      }
    }
  },
  // Kühe weiden im Sommer rund um jede Alm (rein optisch). Weideplätze einmal je Alm gesucht (b._cows, nicht gespeichert):
  // frei von Gebäuden, Stationen, Wegen und Wasser, nicht zu steil; dort grasen sie langsam im Kreis (Spieltakt)
  cowSpots(G, b) {
    const key = (b.level || 1) + ':' + G.buildings.length + ':' + G.paths.length + ':' + G.lifts.length;
    if (b._cows && b._cows.key === key) return b._cows.list;
    const d = BUILDINGS[b.type], n = bDef(b).cows || 0, R0 = Math.max(d.w, d.d) / 2 + 8, list = [];
    const obs = obstacles(G, null, { x: b.x, z: b.z, r: R0 + 60 }).filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < R0 + 60 + Math.max(o.w, o.d));
    const paths = G.paths.filter((p) => p.pts.some((q) => Math.abs(q.x - b.x) < R0 + 70 && Math.abs(q.z - b.z) < R0 + 70));
    const free = (x, z) => {
      if (!inPlay(x, z) || inLake(x, z)) return false;
      if (Math.abs(th(G, x + 3, z) - th(G, x - 3, z)) > 4.2 || Math.abs(th(G, x, z + 3) - th(G, x, z - 3)) > 4.2) return false; // steiler als 35°
      for (const o of obs) if (pointInRect(o, x, z, 6)) return false;
      for (const p of paths) for (const q of p.pts) if (Math.abs(q.x - x) < p.width / 2 + 8 && Math.abs(q.z - z) < p.width / 2 + 8) return false;
      return true;
    };
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < 6; t++) {
        const a = b.id * 0.71 + i * 2.39996 + t * 0.9, r = R0 + ((i * 37 + b.id * 13 + t * 29) % 100) / 100 * 34;
        const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
        // u: etwa jede dritte schaut auf (Nahmodell mit erhobenem Kopf), unabhängig von der Rasse; die anderen grasen
        const h = (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(b.id + 7, 0x85ebca6b)) >>> 16;
        if (free(x, z)) { list.push({ x, z, k: (i * 5 + b.id) % 3 === 0 ? 1 : 0, u: h % 3 === 0 ? 1 : 0, p: i * 1.7 + b.id }); break; }
      }
    }
    b._cows = { key, list };
    return list;
  },
  // Nahmodell der Kuh i (Rasse i & 1, Kopf oben i >> 1): Geometrie im modelCache (preFill), Instanzen erst beim ersten Heranzoomen
  cowNearModel(i) { return this.model('kuhnah-' + i, () => ({ body: makeCowNear(i & 1, i >> 1) })); },
  // Ist die Geometrie noch nicht vorgebaut (Alm erst im Spiel gebaut, Handy), entsteht sie hier – das kostet je Modell
  // rund 100 ms, am Handy ein Mehrfaches. Alle vier im selben Bild wären ein langer Hänger beim Heranzoomen: deshalb
  // höchstens eines je Viertelsekunde (null: die Kuh bleibt so lange das einfache Modell). Im Fotomodus sofort.
  cowNearMesh(i) {
    if (!this.cowNear[i]) {
      if (!this.modelCache['kuhnah-' + i] && !this.photo) { const now = performance.now(); if (now - (this.cowBuiltT || 0) < 250) return null; this.cowBuiltT = now; }
      const m = this.instBody(this.cowNearModel(i).body, COW_NEAR_N); m.castShadow = true; m.count = 0; this.root.add(m); this.cowNear[i] = m;
    }
    return this.cowNear[i];
  },
  // Alm steht, Nahmodelle fehlen noch: in die Vorbau-Liste (preRun baut sie im Leerlauf, also bei Pause). Am Handy und
  // im Speicher-Sparmodus wie die übrigen Nahmodelle erst bei Bedarf (preFill).
  cowQueue() {
    if (this.lowMem || !this.Q.close || this.isMobile()) return;
    for (let i = 0; i < 4; i++) { const k = 'kuhnah-' + i; if (!(k in this.modelCache) && !this.preQ.some((q) => q[0] === k)) this.preQ.push([k, () => this.cowNearModel(i)]); }
  },
  drawCows(G) {
    const cp = this.camera.position, n = [0, 0], nn = [0, 0, 0, 0];
    // aus der Nähe das ausmodellierte Modell (nicht auf „Niedrig“; im Fotomodus und beim Selbstfahren bis COW_NEAR_R)
    const nr = !this.Q.close ? 0 : Math.min(COW_NEAR_R, this.photo || (this.ride && !this.ride.kfz) ? Infinity : this.Q.close), nr2 = nr * nr;
    let alm = false;
    if (G.season !== 'winter') for (const b of G.buildings) {
      if (!bDef(b).cows) continue;
      alm = true;
      if (b.build || (b.x - cp.x) ** 2 + (b.z - cp.z) ** 2 > 1600 * 1600) continue;
      const t = G.time;
      for (const c of this.cowSpots(G, b)) {
        // langsam grasen: Ellipse von gut 3 m um den Weideplatz, Blick in Laufrichtung
        const u = t * 0.012 + c.p, x = c.x + Math.sin(u) * 3.2, z = c.z + Math.cos(u * 0.8) * 2.4;
        const near = (x - cp.x) ** 2 + (z - cp.z) ** 2 < nr2, ni = c.k + 2 * (c.u || 0);
        let m = null;
        if (near) { if (nn[ni] >= COW_NEAR_N) continue; m = this.cowNearMesh(ni); }
        const far = !m; // fern, oder das Nahmodell ist noch nicht gebaut
        if (far) { if (n[c.k] >= 90) continue; m = this.cowMesh[c.k]; }
        const dx = Math.cos(u) * 3.2, dz = -Math.sin(u * 0.8) * 2.4 * 0.8;
        this._e.set(0, Math.atan2(dx, dz), 0, 'YXZ'); this._q.setFromEuler(this._e);
        this._m.compose(this._v.set(x, this.groundH(x, z) - 0.05, z), this._q, this._s.set(1, 1, 1));
        m.setMatrixAt(far ? n[c.k]++ : nn[ni]++, this._m);
      }
    }
    if (alm && !this.modelCache['kuhnah-3']) this.cowQueue();
    this.flushInst(this.cowMesh[0], n[0]); this.flushInst(this.cowMesh[1], n[1]);
    for (let i = 0; i < 4; i++) if (this.cowNear[i]) this.flushInst(this.cowNear[i], nn[i]);
  },
  // In der Luft: Gäste an der Zip-Line (sitzend unter der Laufkatze) und im Gleitschirm (sim.js 'air'), dazu bei
  // Flugwetter die Schau-Flieger jedes Startplatzes (def.pilots, immer im Kreis: Start, Thermik, Landung, Pause).
  drawAir(G) {
    const A = this.air, cp = this.camera.position, far2 = 4000 * 4000;
    let nc = 0, nt = 0;
    const glider = (b, f, i, ci) => {
      if (nc >= 32) return;
      const p = airPos(G, b, f, i);
      if ((p.x - cp.x) ** 2 + (p.z - cp.z) ** 2 > far2 && !this.photo) return;
      const q = airPos(G, b, Math.min(1, f + 0.006), i);
      let dh = q.h - p.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const bank = f > 0.97 ? 0 : clamp(dh * 6, -0.5, 0.5), yaw = Math.PI / 2 - p.h, sc = Math.max(1, (this.figBoost || 1) * 0.8);
      this._e.set(0, yaw, -bank, 'YXZ'); this._q.setFromEuler(this._e);
      this._m.compose(this._v.set(p.x, p.y, p.z), this._q, this._s.set(sc, sc, sc));
      A.canopy.setMatrixAt(nc, this._m); A.lines.setMatrixAt(nc, this._m);
      if (!this.skierLin) this.skierLin = SKIER_COLORS.map((h) => new THREE.Color(h));
      const c = this.skierLin[ci % this.skierLin.length]; this.setInstCol(A.canopy, nc, c.r, c.g, c.b);
      nc++;
      this.putFig('sit', p.x, p.y, p.z, yaw, 0, -bank, ci, MAN, true);
    };
    for (const s of G.skiers) {
      if (s.st !== 'air' || !s.air || !s.air.o) continue;
      const b = s.air.o;
      if (BUILDINGS[b.type].fly) { glider(b, s.air.f, s.air.i, s.ci); continue; }
      if (nt >= 48 || (s.x - cp.x) ** 2 + (s.z - cp.z) ** 2 > far2) continue;
      const yaw = Math.PI / 2 - s.head;
      this._e.set(0, yaw, 0, 'YXZ'); this._q.setFromEuler(this._e);
      this._m.compose(this._v.set(s.x, s.ay + ZIP.hang, s.z), this._q, this._s.set(1, 1, 1));
      A.trolley.setMatrixAt(nt++, this._m);
      this.putFig('sit', s.x, s.ay - 0.6, s.z, yaw, 0, 0, s.ci, MAN, true);
    }
    // Schau-Flieger: Flugdauer wie bei Gästen, je Pilot versetzt; nur Flüge, die bei Flugwetter gestartet sind
    if (!isWinter(G) && G.time >= 600) for (const b of G.buildings) {
      const d = BUILDINGS[b.type]; if (!d.fly || b.build) continue;
      const n = bDef(b).pilots, D = AIR_T.fly * MIN_PER_SEC, T = D + 25;
      for (let i = 0; i < n; i++) {
        const t = (G.time - 600 + i * T / n) % T;
        if (t > D || !flyOk(G, G.time - t) || !flyOk(G, Math.min(G.time, 1020))) continue;
        glider(b, t / D, i, (b.id * 7 + i * 3) % SKIER_COLORS.length);
      }
    }
    this.flushInst(A.canopy, nc); this.flushInst(A.lines, nc); this.flushInst(A.trolley, nt);
  },
  // Pistenrettung im Einsatz (sim.js, G.resc): Fahrzeuge, Retter (rote Jacke) und der Verletzte auf dem Rückweg
  drawRescue(G, winter) {
    const R = this.resc, c = { akja: 0, sled: 0, car: 0, heli: 0 }, RED = 9;
    const gh = (x, z) => (this.terrainGeo ? this.walkH(x, z) : th(G, x, z));
    const put = (mesh, k, x, y, z, yaw, pitch, sc) => {
      if (c[k] >= mesh.instanceMatrix.count) return;
      this._e.set(pitch, yaw, 0, 'YXZ'); this._q.setFromEuler(this._e);
      this._m.compose(this._v.set(x, y, z), this._q, this._s.set(sc, sc, sc));
      mesh.setMatrixAt(c[k]++, this._m);
    };
    R.spin = (R.spin + (G.speed > 0 ? 0.55 : 0.2)) % (Math.PI * 2);
    for (const m of G.resc || []) {
      const u = m.u; if (!u || u.ph === 'lift') continue;
      const yaw = Math.PI / 2 - u.head, fx = Math.cos(u.head), fz = Math.sin(u.head);
      const y = gh(u.x, u.z), moving = u.ph !== 'work';
      const pitch = moving ? Math.atan2(y - gh(u.x + fx * 2, u.z + fz * 2), 2) * 0.9 : 0;
      if (u.kind === 'heli') {
        // senkrecht starten und landen, dazwischen etwa 70 m über Grund
        const h = moving ? 70 * clamp(Math.min(u.t, 1 - u.t) * 5, 0, 1) : 0;
        put(R.heli, 'heli', u.x, y + h + 0.1, u.z, yaw, 0, 1.15);
        this._e.set(0, R.spin, 0, 'YXZ'); this._q.setFromEuler(this._e);
        this._m.compose(this._v.set(u.x, y + h + 3.05, u.z), this._q, this._s.set(1.15, 1.15, 1.15));
        if (c.heli <= R.rotor.instanceMatrix.count) R.rotor.setMatrixAt(c.heli - 1, this._m);
        if (!moving) this.putFig('stand', u.x + (m.x - u.x) * 0.85, gh(m.x, m.z) + 0.12, u.z + (m.z - u.z) * 0.85, yaw, 0, 0, RED);
      } else if (u.kind === 'sled') {
        if (winter) {
          put(R.sled, 'sled', u.x, y + 0.05, u.z, yaw, pitch, 1.2);
          if (moving) {
            this.putFig('sit', u.x, y + 0.75, u.z, yaw, pitch, 0, RED, MAN * 0.95);
            if (u.carry) this.putFig('sit', u.x - fx * 0.8, y + 0.75, u.z - fz * 0.8, yaw, pitch, 0, u.ci, MAN * 0.95);
          }
        } else put(R.car, 'car', u.x, y + 0.05, u.z, yaw, pitch, 1.1);
        if (!moving) this.putFig('stand', u.x + (m.x - u.x) * 0.6, gh(m.x, m.z) + 0.12, u.z + (m.z - u.z) * 0.6, yaw, 0, 0, RED);
      } else {
        // Akja: im Winter auf Ski mit dem Schlitten im Schlepp, im Sommer zu zweit mit der Trage
        const bx = u.x - fx * 2.4, bz = u.z - fz * 2.4;
        if (!moving) {
          put(R.akja, 'akja', m.x + fz * 1.4, gh(m.x, m.z) + 0.1, m.z - fx * 1.4, yaw, 0, 1);
          this.putFig('stand', u.x, y + 0.12, u.z, yaw, 0, 0, RED);
          if (!winter) this.putFig('stand', m.x - fz * 1.2, gh(m.x, m.z) + 0.12, m.z + fx * 1.2, yaw + Math.PI, 0, 0, RED);
        } else if (winter) {
          this.putFig('ski', u.x, y + 0.12, u.z, yaw, pitch, 0, RED);
          put(R.akja, 'akja', bx, gh(bx, bz) + 0.1, bz, yaw, pitch, 1);
          if (u.carry) this.putFig('fallen', bx, gh(bx, bz) + 0.4, bz, yaw + Math.PI, 0, 0, u.ci, MAN * 0.95);
        } else {
          const b2 = Math.abs(Math.sin(R.spin * 2)) * 0.15;
          this.putFig('walk', u.x, y + 0.12 + b2, u.z, yaw, 0, 0, RED);
          this.putFig('walk', u.x - fx * 4.8, gh(u.x - fx * 4.8, u.z - fz * 4.8) + 0.12 + b2, u.z - fz * 4.8, yaw, 0, 0, RED);
          if (u.carry) { put(R.akja, 'akja', bx, gh(bx, bz) + 0.9, bz, yaw, 0, 1); this.putFig('fallen', bx, gh(bx, bz) + 1.2, bz, yaw + Math.PI, 0, 0, u.ci, MAN * 0.95); }
        }
      }
    }
    for (const k in c) this.flushInst(R[k], c[k]);
    this.flushInst(R.rotor, c.heli);
  },

  // ---------- Bergschatten und Wolkenschatten ----------
  // Berge werfen Schatten über das ganze Gebiet (auch ohne Schattenkarte, also auf jeder Grafikstufe): Je Sonnenstand
  // entsteht aus dem Höhenfeld eine Schattenmaske (HN × HN, ein Kanal der Textur uSunMask). Alle beleuchteten
  // Materialien lesen sie mit einem Texturzugriff und dämpfen damit nur das direkte Sonnenlicht – Gelände, Pisten,
  // Bäume, Gebäude und Figuren liegen so gemeinsam im Schatten; die Schattenkarte der Objekte wirkt zusätzlich.
  // Sonnenstand zur Spielminute t: etwas seitlich und im Winter tief (Licht- und Schattenseiten der Hänge)
  sunAt(t) {
    const dayF = clamp((t - 380) / (1080 - 380), 0, 1);
    return { az: lerp(-1.9, 1.9, dayF) + 0.65, el: Math.max(0.08, Math.sin(dayF * Math.PI) * (this.G.season === 'winter' ? 0.52 : 0.95)) };
  },
  initSunMask() {
    const N = HN, data = new Uint8Array(N * N * 4).fill(255);
    const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    // Wolkenschatten: kachelbares, weiches Rauschen (Torus-Koordinaten wie bei der Schneestruktur)
    const C = 128, cd = new Uint8Array(C * C * 4), nz = makeNoise(31);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const a = x / C * Math.PI * 2, b = y / C * Math.PI * 2;
      const v = nz.fbm(Math.cos(a) * 1.1 + Math.cos(b) * 1.1 + 30, Math.sin(a) * 1.1 + Math.sin(b) * 1.1 + 50, 3);
      const o = (y * C + x) * 4; cd[o] = cd[o + 1] = cd[o + 2] = clamp(v * 255, 0, 255); cd[o + 3] = 255;
    }
    const ct = new THREE.DataTexture(cd, C, C, THREE.RGBAFormat);
    ct.magFilter = ct.minFilter = THREE.LinearFilter; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.needsUpdate = true;
    this.sunU = {
      uSunMask: { value: tex }, uSunW: { value: new THREE.Vector4() }, uSunB: { value: 1 }, uSunUV: { value: new THREE.Vector2(1, 0) },
      uCloudTex: { value: ct }, uCloud: { value: new THREE.Vector4(0, 0, 0.6, 0) },
      uLampP: { value: new THREE.Vector4() }, uLampD: { value: new THREE.Vector3(1, 0, 0) },
    };
    // Höhe der Schattengrenze je Punkt (unter ihr liegt die Luft im Bergschatten): für die Lichtstrahlen im Dunst (FX, nur Computer)
    this.shTex = null; this.shW = new THREE.Vector4();
    if (FX.post) { this.shTex = new THREE.DataTexture(new Uint16Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.HalfFloatType); this.shTex.magFilter = this.shTex.minFilter = THREE.LinearFilter; }
    this.sm = { data, tex, slot: [null, null, null, null], job: null, S: new Float32Array(N * N), cloudT: 0 };
  },
  resetSunMask() { const M = this.sm; M.slot.fill(null); M.job = null; M.out = null; this.sunU.uSunUV.value.set((HN - 1) / (HN * WORLD), 0.5 / HN); },
  // Taldunst und Luftperspektive: Der Nebel wird je Eckpunkt gewichtet – im Tal dichter, hoch oben dünner, und gegen
  // die Sonne hin heller und wärmer wie der Himmel dort. Nur in beleuchteten Materialien (patchSun, patchTerrain).
  // uHaze: x Talhöhe, y Zuschlag im Tal, z Abschlag in der Höhe, w Stärke des Sonnenschimmers
  hazeShader(sh) {
    if (sh.vertexShader.includes('uHazeSun') || !sh.vertexShader.includes('#include <fog_vertex>')) return;
    this.hazeU = this.hazeU || { uHaze: { value: new THREE.Vector4(BASE_ALT, 0.5, 0.3, 0.6) }, uHazeSun: { value: new THREE.Vector3(0, 1, 0) }, uHazeCol: { value: new THREE.Color(1, 1, 1) }, uHazeB: { value: new THREE.Color(1, 1, 1) }, uHazeMax: { value: 1 } }; // uHazeB: Färbung der nahen Luft gegenüber dem Horizont, uHazeMax: Deckung weit draußen
    Object.assign(sh.uniforms, this.hazeU);
    sh.vertexShader = sh.vertexShader.replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nuniform vec4 uHaze; uniform vec3 uHazeSun; varying float vHazeS;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        #ifdef USE_FOG
        { vec3 hD = transpose(mat3(viewMatrix)) * mvPosition.xyz; float hY = hD.y + cameraPosition.y;
          // Zuschlag höchstens 1,2 km: Ferne Berge liegen ohnehin im Nebel, sie sollen nicht ganz darin verschwinden
          vFogDepth += min(vFogDepth * (uHaze.y * (1.0 - smoothstep(uHaze.x, uHaze.x + 700.0, hY)) - uHaze.z * smoothstep(uHaze.x + 1100.0, uHaze.x + 2300.0, hY)), 1200.0);
          vHazeS = pow(max(dot(normalize(hD), uHazeSun), 0.0), 6.0) * uHaze.w; }
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform vec3 uHazeCol; uniform vec3 uHazeB; uniform float uHazeMax; varying float vHazeS;')
      // Streuung nach Wellenlänge: Blau wird auf dem Weg am stärksten gestreut, Rot am wenigsten. Mittlere Entfernungen werden
      // dadurch blauer (die Luft davor leuchtet blau, dunkle Hänge am deutlichsten), erst weit draußen alles hell wie der Horizont
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
          float hzF = smoothstep(fogNear, fogFar, vFogDepth) * uHazeMax, hzR = 1.0 - hzF;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uHazeCol, vHazeS) * mix(vec3(1.0), uHazeB, hzR), hzF * (1.0 + hzR * vec3(-0.1, 0.05, 0.22)));
        #else
          #include <fog_fragment>
        #endif`);
  },
  // Material um Berg- und Wolkenschatten ergänzen (nach anderen Shader-Anpassungen aufrufen)
  // perPixel: Schatten je Bildpunkt lesen (große Flächen mit wenigen Eckpunkten, z. B. der See)
  patchSun(mat, perPixel) {
    const prev = mat.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : '';
    const mode = () => (this.legacy ? 'alt' : perPixel ? 'frag' : this.sunObj);
    mat.onBeforeCompile = (sh, r) => {
      prev.call(mat, sh, r);
      this.hazeShader(sh);
      const m = mode();
      if (m === 'alt' || m === 'off') return;
      Object.assign(sh.uniforms, this.sunU);
      // Weltposition aus der Kameraposition (gilt auch für Instanzen und zusammengeführte Teile)
      const XZ = '(transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition).xz';
      if (m === 'vert') {
        // je Eckpunkt lesen und über die Fläche mitteln
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSunL;' + SUN_FRAG)
          .replace('#include <project_vertex>', '#include <project_vertex>\nvSunL = sunLit(' + XZ + ');');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSunL;')
          .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse *= vSunL; reflectedLight.directSpecular *= vSunL;');
        return;
      }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSunXZ;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSunXZ = ' + XZ + ';');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSunXZ;' + SUN_FRAG)
        .replace('#include <lights_fragment_begin>', SUN_LIGHT('vSunXZ'));
    };
    mat.customProgramCacheKey = () => key + '|sun-' + mode();
    mat.needsUpdate = true;
    return mat;
  },
  // Nur für den Benchmark (ab=1): Shader wie vor den Berg- und Wolkenschatten (Rauschen je Bildpunkt gerechnet, keine
  // Schattenmaske), um alt und neu im selben Lauf auf demselben Gerät zu vergleichen
  // Varianten: 'alt' (wie vor den Schatten), 'neu' (Objekte je Bildpunkt), 'vert' (Objekte je Eckpunkt), 'ohne' (Objekte ohne Schatten)
  setLegacy(v) {
    this.legacy = v === true || v === 'alt';
    this.sunObj = v === 'vert' ? 'vert' : v === 'ohne' ? 'off' : 'frag';
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    for (const m of [this.matBody, this.matBelag, this.matRoof, this.matBodyM, this.matRoofM, this.matWin, this.matTree, this.matFig, this.matFigJ, this.terrainMat, this.cliffMat, this.ribbonMat]) if (m) m.needsUpdate = true;
  },
  // Höhen rund um das Spielgelände (Panorama) als grobes Raster, einmal je Spiel
  sunOutside() {
    const M = this.sm;
    if (M.out) return M.out;
    const n = SUN_OUT_N, x0 = -SUN_OUT_M, cell = (WORLD + 2 * SUN_OUT_M) / (n - 1), h = new Float32Array(n * n), G = this.G, P = this.panoHAt;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * cell, z = x0 + j * cell;
      if (x >= 0 && z >= 0 && x <= WORLD && z <= WORLD) h[j * n + i] = th(G, x, z);
      else if (P) { const dx = x - WORLD / 2, dz = z - WORLD / 2; h[j * n + i] = BASE_ALT + (P(Math.atan2(dz, dx), Math.hypot(dx, dz)) - BASE_ALT) * SUN_OUT_FANTASY; }
      else h[j * n + i] = this.groundAt(x, z);
    }
    return (M.out = { n, x0, cell, h });
  },
  // Schattenmaske für den Zeitschritt k in Kanal ch beginnen. Das Raster wird von der Sonnenseite her Zeile für Zeile
  // durchlaufen: Die Schattenhöhe S eines Punkts ist die seines Vorgängers in Sonnenrichtung (zwischen zwei
  // Nachbarn gemittelt), abgesenkt um den Sonnenwinkel – liegt sie über dem Gelände, ist der Punkt im Schatten.
  sunJobStart(k, ch, key) {
    const N = HN, { az, el } = this.sunAt(k * SUN_STEP), sx = Math.sin(az), sz = Math.cos(az), tan = Math.tan(el);
    const mx = Math.abs(sx) >= Math.abs(sz), sa = mx ? sx : sz, sb = mx ? sz : sx; // Hauptachse x oder z
    const dir = sa > 0 ? 1 : -1, slope = sb / Math.abs(sa), drop = tan * CELL * Math.sqrt(1 + slope * slope);
    // Schattenhöhe am Rand: vom Randpunkt zur Sonne hin durch das grobe Außenraster laufen
    const O = this.sunOutside(), on = O.n, oh = O.h, step = O.cell * 0.75, steps = Math.ceil(SUN_OUT_M / step);
    const edgeS = (ia, ib) => {
      const x = (mx ? ia : ib) * CELL, z = (mx ? ib : ia) * CELL;
      let m = -1e9;
      for (let q = 1; q <= steps; q++) {
        const d = q * step, fx = (x + sx * d - O.x0) / O.cell, fz = (z + sz * d - O.x0) / O.cell;
        if (fx < 0 || fz < 0 || fx > on - 1.001 || fz > on - 1.001) break;
        const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, o = j * on + i;
        const h = (oh[o] * (1 - tx) + oh[o + 1] * tx) * (1 - tz) + (oh[o + on] * (1 - tx) + oh[o + on + 1] * tx) * tz - tan * d;
        if (h > m) m = h;
      }
      return m;
    };
    const a0 = dir > 0 ? N - 1 : 0, first = new Float32Array(N), side = new Float32Array(N), bs = slope > 0 ? N - 1 : 0;
    for (let q = 0; q < N; q++) { first[q] = edgeS(a0, q); side[q] = edgeS(q, bs); }
    return { k, ch, key, mx, dir, slope, drop, pen: drop * 1.5 + 2, a: a0, a0, left: N, first, side };
  },
  // bis zu `lines` Rasterzeilen rechnen; true, wenn die Maske fertig ist
  sunJobRun(J, lines) {
    const N = HN, H = J.H || (J.H = this.visH()), S = this.sm.S, D = this.sm.data, E = this.shTex && this.shTex.image.data, { mx, dir, slope, drop, pen, ch } = J;
    const st = mx ? N : 1, sl = mx ? 1 : N; // Schritt entlang der Zeile (b) und zwischen den Zeilen (a) im Feld
    for (; lines > 0 && J.left > 0; lines--, J.left--, J.a -= dir) {
      const a = J.a, base = a * sl, up = (a + dir) * sl, firstLine = a === J.a0, side = J.side[a];
      for (let b = 0; b < N; b++) {
        const idx = base + b * st, h = H[idx];
        let sin;
        if (firstLine) sin = J.first[b];
        else {
          const bb = b + slope;
          if (bb < 0 || bb > N - 1) sin = side - drop;
          else { const b0 = Math.min(N - 2, Math.floor(bb)), f = bb - b0, s0 = S[up + b0 * st]; sin = s0 + (S[up + (b0 + 1) * st] - s0) * f - drop; }
        }
        S[idx] = sin > h ? sin : h;
        if (E) E[idx * 4 + ch] = THREE.DataUtils.toHalfFloat(sin > h - 120 ? sin : h - 120);
        const sh = (sin - h - pen * 0.15) / pen;
        D[idx * 4 + ch] = sh <= 0 ? 255 : sh >= 1 ? 0 : 255 - sh * 255;
      }
    }
    if (J.left > 0) return false;
    this.sm.slot[ch] = J.key; this.sm.tex.needsUpdate = true; if (E) this.shTex.needsUpdate = true;
    return true;
  },
  // pro Bild: die zwei Masken um die Uhrzeit t bereitstellen, Gewichte setzen, die nächste Maske vorbereiten
  updateSunMask(t, night, dt) {
    if (this.legacy) return;
    const G = this.G, M = this.sm, U = this.sunU;
    const amt = (1 - smoothstep(0.45, 0.6, night)) * 0.88; // etwas Sonnenlicht bleibt auch im Schatten; zur Nacht (Mondlicht) ausblenden
    // Wolkenschatten ziehen wie die Wolken nach Osten; nur bei aufgelockertem Himmel
    M.cloudT += dt * 8;
    const cs = G.weather === 'sonne' ? [0.5, 0.45] : G.weather === 'foehn' ? [0.53, 0.4] : G.weather === 'wolken' ? [0.42, 0.4] : [0, 0];
    U.uCloud.value.set(-M.cloudT * 0.92 / CLOUD_TILE, M.cloudT * 0.39 / CLOUD_TILE, cs[0], cs[1] * (1 - smoothstep(0.45, 0.6, night)));
    if (amt <= 0) { U.uSunW.value.set(0, 0, 0, 0); U.uSunB.value = 1; return; }
    const k = Math.floor(t / SUN_STEP), f = t / SUN_STEP - k, ver = '|' + G.season + '|' + G.levels.length;
    const need = (kk, keep) => {
      const key = kk + ver;
      let ch = M.slot.indexOf(key);
      if (ch >= 0) return ch;
      if (M.job && M.job.key === key) { ch = M.job.ch; this.sunJobRun(M.job, HN); M.job = null; return ch; }
      if (M.job) { M.slot[M.job.ch] = null; M.job = null; } // angefangene Maske verwerfen
      ch = [0, 1, 2, 3].find((c) => c !== keep && M.slot[c] !== k + ver && M.slot[c] !== (k + 1) + ver);
      M.slot[ch] = null;
      this.sunJobRun(this.sunJobStart(kk, ch, key), HN);
      return ch;
    };
    const cA = need(k, -1), cB = need(k + 1, cA);
    const w = [0, 0, 0, 0]; w[cA] += (1 - f) * amt; w[cB] += f * amt;
    U.uSunW.value.set(w[0], w[1], w[2], w[3]); U.uSunB.value = 1 - amt; this.shW.copy(U.uSunW.value).divideScalar(amt);
    // nächste Maske im Hintergrund vorbereiten, solange die Zeit läuft
    if (!M.job && G.speed > 0 && !M.slot.includes((k + 2) + ver)) {
      const ch = [0, 1, 2, 3].find((c) => c !== cA && c !== cB);
      M.slot[ch] = null; M.job = this.sunJobStart(k + 2, ch, (k + 2) + ver);
    }
    if (M.job && this.sunJobRun(M.job, SUN_LINES)) M.job = null;
  },

  // Schneelage aus der Simulation für Gelände und Bäume: Schneehöhe (bei 1.000 m), Alter des Schnees (Tage seit dem
  // letzten Schneefall), Nässe (Wärme), im Sommer die steigende Schneegrenze. Nur bei Änderungen neu berechnet.
  updateSnowState() {
    const G = this.G, U = this.snowU, T = this.treeSnowU, W = G.season === 'winter';
    const key = G.season + G.year + '|' + G.day + '|' + G.weather + '|' + Math.round(G.snowBase) + '|' + G.temp + '|' + (G.snowTab ? G.snowTab.join(',') : '');
    if (key === this.snowKey) return;
    this.snowKey = key;
    const snowing = G.weather === 'schnee' || G.weather === 'sturm';
    let age = 0;
    if (!snowing) { age = 1; for (let i = G.history.length - 1; i >= 0; i--) { const h = G.history[i]; if (h.s !== G.season || h.y !== G.year) { age = 9; break; } if (h.weather === 'schnee' || h.weather === 'sturm') break; age++; } }
    const wet = W ? clamp(G.temp / 6, 0, 1) : 0;
    U.uSnowD.value = W ? Math.max(0, G.snowBase) : 0;
    U.uSnowLine.value = W ? 1e5 : 2150 + 800 * clamp(G.day / DAYS_SUMMER, 0, 1);
    U.uSnowAge.value = clamp(age / 6, 0, 1); U.uSnowWet.value = wet;
    for (let i = 0; i < SNOW_N; i++) U.uSnowTab.value[i] = W ? snowDepth(G, i * SNOW_STEP) : 0;
    T.uTreeTab.value.set(U.uSnowTab.value);
    // Schnee auf den Zweigen: nach Neuschnee voll, mit jedem Tag und bei Wärme weniger
    T.uTreeSnow.value = W ? clamp(1 - Math.min(age, 6) * 0.11 - wet * 0.5, 0.25, 1) : 0;
  },

  // ---------- Himmel, Licht, Wetter ----------
  makeSky() {
    const geo = new THREE.SphereGeometry(1, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x5d9be0) }, hor: { value: new THREE.Color(0xdcecfa) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff3d0) }, sunAmt: { value: 1 }, dusk: { value: 0 }, ...FX.skyU },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
      // Verlauf Horizont → Zenit, Sonnenscheibe und Hof; dazu Dunst zur Sonne hin (am Horizont am stärksten, bei tiefer
      // Sonne das Abendglühen), ein heller Dunststreifen knapp über dem Horizont und feines Rauschen gegen Farbstufen
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt; uniform float dusk; uniform sampler2D uCl; uniform float uClOn; uniform vec2 uClRes; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          // Luftweg: am Horizont lang (hell, entsättigt), im Zenit kurz und dunkler blau
          vec3 c = mix(hor, top, 1.0 - exp(-h * 3.6)) * (1.0 - 0.16 * h);
          if (d.y < 0.0) c = hor;
          float mu = dot(d, normalize(sunDir)), s = max(mu, 0.0), low = (1.0 - h) * (1.0 - h);
          // Dämmerung: gegenüber der Sonne der rosa Gürtel über dem blaugrauen Erdschatten
          if (dusk > 0.0) { float op = dusk * smoothstep(0.1, -0.8, mu); c = mix(c, mix(vec3(0.42, 0.46, 0.62), vec3(0.86, 0.6, 0.64), smoothstep(0.02, 0.14, h)), op * 0.6 * exp(-h * 5.0)); }
          float disc = smoothstep(0.99975, 0.99988, s); // Sonnenscheibe (gut 1°), dazu Hof und Schein
          c += sunCol * (disc * 1.6 + pow(s, 600.0) * 0.7 + pow(s, 60.0) * 0.16 + pow(s, 10.0) * 0.18 + s * s * s * low * 0.32) * sunAmt;
                    float glow = min(1.0, (disc + pow(s, 600.0) * 0.35) * sunAmt);
          // räumliche Wolken aus dem kleinen Bild (FX.clouds), vier versetzte Zugriffe glätten die groben Bildpunkte
          if (uClOn > 0.5 && d.y > 0.0) {
            vec2 q = gl_FragCoord.xy / uClRes, e = 0.5 / vec2(textureSize(uCl, 0));
            vec4 w = (texture2D(uCl, q + e) + texture2D(uCl, q - e) + texture2D(uCl, q + vec2(e.x, -e.y)) + texture2D(uCl, q + vec2(-e.x, e.y))) * 0.25;
            c = min(c, 1.0) * (1.0 - w.a) + w.rgb; glow *= (1.0 - w.a) * (1.0 - w.a);
          }
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(c, 1.0 - glow);
        }`,
    });
    this.sky = new THREE.Mesh(geo, this.skyMat);
    this.sky.scale.setScalar(20000); this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    // Sterne
    const sp = [];
    for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + 0.1; sp.push(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.scale.setScalar(19000); this.stars.frustumCulled = false; this.scene.add(this.stars);
    // Wolken: drei Formen (eine einzige wiederholte sich sichtbar am Himmel)
    const cts = [0, 1, 2].map((v) => {
      // wie bisher verteilt (die Blasen reichen über den unteren Rand: flacher Wolkenboden), nur drei verschiedene Startwerte
      const blobs = [], r = mulberry32(911 + v * 7);
      for (let i = 0; i < 14; i++) blobs.push({ x: 30 + r() * 68, y: 45 + r() * 38, r: 18 + r() * 22, a: 0.8 });
      return cloudTexture(128, 128, blobs);
    });
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cts[i % 3], transparent: true, depthWrite: false, opacity: 0.8, fog: false }));
      s.position.set(Math.random() * WORLD * 1.4 - WORLD * 0.2, 3400 + Math.random() * 700, Math.random() * WORLD * 1.2 - WORLD * 0.3);
      const sc = 900 + Math.random() * 900; s.scale.set(sc, sc * 0.45, 1);
      this.scene.add(s); this.clouds.push(s);
    }
  },
  // Niederschlag in zwei Ebenen: fern (Kasten um den Blickpunkt, feine Flocken) und nah (Kasten um die Kamera, große
  // weiche Flocken). Lage und Bewegung rechnet die Grafikkarte (feste Zufallswerte, Zeit, Wind); Dichte über drawRange.
  makeWeather() {
    const mk = (n) => {
      const p = new Float32Array(n * 3), sz = new Float32Array(n);
      for (let i = 0; i < n * 3; i++) p[i] = Math.random();
      for (let i = 0; i < n; i++) { const r = Math.random(); sz[i] = 0.45 + r * r * 1.4; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
      const m = new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Vector3() }, uBox: { value: 100 }, uHgt: { value: 80 }, uT: { value: 0 }, uFall: { value: 0.1 }, uWind: { value: new THREE.Vector2() }, uSize: { value: 1 }, uScale: { value: 600 }, uCol: { value: new THREE.Color(1, 1, 1) }, uOp: { value: 0.9 }, uRain: { value: 0 }, uNear: { value: 0 } },
        transparent: true, depthWrite: false,
        vertexShader: `attribute float aSize; uniform vec3 uC; uniform float uBox, uHgt, uT, uFall, uSize, uScale, uNear; uniform vec2 uWind; varying float vA;
          void main(){
            vec3 p = position;
            float y = fract(p.y - uT * uFall * (0.6 + p.x * 0.5));
            float x = fract(p.x + uT * uWind.x * (0.8 + p.z * 0.4) + sin(p.z * 23.0 + uT * 1.3) * 0.006 * (1.0 + uNear * 3.0));
            float z = fract(p.z + uT * uWind.y * (0.8 + p.y * 0.4) + cos(p.x * 19.0 + uT * 1.1) * 0.006 * (1.0 + uNear * 3.0));
            vec3 wp = uC + vec3((x - 0.5) * uBox * 2.0, (y - 0.5) * uHgt, (z - 0.5) * uBox * 2.0);
            vec4 mv = viewMatrix * vec4(wp, 1.0);
            float d = -mv.z;
            gl_PointSize = clamp(aSize * uSize * uScale / max(d, 0.5), 1.0, 48.0);
            vA = smoothstep(uNear > 0.5 ? 1.5 : uBox * 0.15, uNear > 0.5 ? 6.0 : uBox * 0.4, d) * (1.0 - smoothstep(uBox * 0.8, uBox * 1.6, d)) * (0.55 + aSize * 0.3);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform vec3 uCol; uniform float uOp, uRain; varying float vA;
          void main(){
            vec2 q = gl_PointCoord - 0.5;
            float a = uRain > 0.5 ? (1.0 - smoothstep(0.05, 0.12, abs(q.x))) * (1.0 - smoothstep(0.25, 0.5, abs(q.y))) : 1.0 - smoothstep(0.18, 0.5, length(q));
            gl_FragColor = vec4(uCol, a * vA * uOp);
          }`,
      });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5;
      this.scene.add(pts);
      return pts;
    };
    this.flakes = mk(9000); this.flakesNear = mk(3000);
    this.flakeT = 0;
  },
  makeParticles() {
    const cap = 3000;
    const mk = (blend) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 4), 4));
      g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(cap), 1));
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: this.puffTex }, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: blend,
        vertexShader: 'attribute vec4 color; attribute float size; varying vec4 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }',
      });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false;
      this.scene.add(pts);
      return { pts, list: [], cap };
    };
    this.pSoft = mk(THREE.NormalBlending);
    this.pGlow = mk(THREE.AdditiveBlending); glowBlend(this.pGlow.pts.material, true); // Feuerwerk und Funken bekommen Lichtschein
  },
  emit(sys, p) { const s = sys === 'glow' ? this.pGlow : this.pSoft; if (s.list.length < s.cap) s.list.push(p); },
  puff(x, z, n = 12, size = 8, col = [1, 1, 1]) {
    const y = th(this.G, x, z);
    for (let i = 0; i < n; i++) this.emit('soft', { x: x + (Math.random() - 0.5) * 6, y: y + 1, z: z + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 14, vy: 4 + Math.random() * 10, vz: (Math.random() - 0.5) * 14, life: 1.5 + Math.random(), max: 2.5, size: size * (0.6 + Math.random() * 0.8), grow: 1.5, col, g: -4 });
  },
  sparkle(x, z) {
    const y = th(this.G, x, z) + 4;
    for (let i = 0; i < 40; i++) this.emit('glow', { x, y, z, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 25, vz: (Math.random() - 0.5) * 30, life: 1 + Math.random(), max: 2, size: 3, col: [1, 0.85, 0.4], g: -25 });
  },
  firework(x, z) {
    const y = th(this.G, x, z) + 120 + Math.random() * 80;
    const col = pick([[1, 0.3, 0.3], [0.3, 0.8, 1], [1, 0.9, 0.3], [0.6, 1, 0.4], [1, 0.5, 1]]);
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2, v = 35 + Math.random() * 10;
      this.emit('glow', { x, y, z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v, vz: Math.sin(a) * Math.cos(e) * v, life: 1.6 + Math.random() * 0.6, max: 2.2, size: 6, col, g: -10, drag: 0.98 });
    }
  },
  _pv2: new THREE.Vector3(), _pd: new THREE.Vector3(),
  updateParticles(dt) {
    const G = this.G;
    // Quellen
    if (G.speed > 0) {
      for (const b of G.buildings) {
        if (Math.random() > dt * 4) continue;
        const o = this.objs.get(b.id); if (!o) continue;
        const L = o.group.userData.lights || [];
        for (const [lx, ly, lz, sz] of L) {
          if (sz) continue;
          const v = this._pv2.set(lx, ly, lz).multiply(o.group.scale).applyEuler(o.group.rotation).add(o.group.position);
          if (b.type === 'kanone') {
            if (G.season === 'winter' && b.snowing !== false && G.temp <= 0 && (G.time > 1080 || G.time < 500)) for (let i = 0; i < 6; i++) { const d = this._pd.set(1, 0.35, 0).applyEuler(o.group.rotation); this.emit('soft', { x: v.x, y: v.y, z: v.z, vx: d.x * 26 + (Math.random() - 0.5) * 6, vy: d.y * 26, vz: d.z * 26 + (Math.random() - 0.5) * 6, life: 1.8, max: 1.8, size: 2.5, grow: 2, col: [1, 1, 1], g: -9 }); }
          } else if (b.type !== 'flutlicht') this.emit('soft', { x: v.x, y: v.y, z: v.z, vx: 1.5, vy: 3, vz: 0.5, life: 4, max: 4, size: 3, grow: 2.5, col: [0.9, 0.9, 0.93], g: 0 });
        }
        if ((b.type === 'schirmbar' || b.type === 'gaudialm') && b.inside > 0 && Math.random() < 0.5) this.emit('glow', { x: b.x + (Math.random() - 0.5) * 12 + (b.type === 'gaudialm' ? -10.6 * Math.cos(b.rot) - 7.6 * Math.sin(b.rot) : 0), y: b.y + 9, z: b.z + (Math.random() - 0.5) * 12 + (b.type === 'gaudialm' ? -10.6 * Math.sin(b.rot) + 7.6 * Math.cos(b.rot) : 0), vx: 0, vy: 5, vz: 0, life: 1.5, max: 1.5, size: 2.5, col: pick([[1, 0.4, 0.5], [0.4, 0.7, 1], [1, 0.9, 0.3]]), g: 0 });
      }
    }
    for (let si = 0; si < 2; si++) {
      const sys = si ? this.pGlow : this.pSoft, list = sys.list, A = sys.pts.geometry.attributes;
      const P = A.position.array, C = A.color.array, S = A.size.array;
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.life -= dt;
        if (p.life <= 0) continue;
        list[n] = p; // abgelaufene Partikel an Ort und Stelle entfernen
        p.vy += (p.g || 0) * dt;
        if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; p.vz *= p.drag; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const a = clamp(p.life / p.max, 0, 1);
        P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z;
        C[n * 4] = p.col[0]; C[n * 4 + 1] = p.col[1]; C[n * 4 + 2] = p.col[2]; C[n * 4 + 3] = a * (sys === this.pSoft ? 0.85 : 1);
        S[n] = p.size * (1 + (1 - a) * (p.grow || 0));
        n++;
      }
      list.length = n;
      sys.pts.geometry.setDrawRange(0, n);
      sys.pts.visible = n > 0;
      // nur den benutzten Teil der Puffer hochladen
      if (n) { this.uploadRange(A.position, n * 3); this.uploadRange(A.color, n * 4); this.uploadRange(A.size, n); }
      sys.pts.material.uniforms.scale.value = this.H * 0.9;
    }
  },

  dayLight(t) {
    if (t < 490) return clamp((490 - t) / 40, 0, 1) * 0.2;
    if (t < 960) return 0;
    if (t < 1110) return (t - 960) / 150;
    return 1;
  },
  // Wolkenbänke an den umliegenden Bergen (nur Hoch/Ultra)
  buildClouds() {
    const G = this.G;
    if (this.cloudBanks) { this.root.remove(this.cloudBanks); this.cloudBanks = null; }
    if (!this.Q.std) return;
    if (!this.cloudTex) {
      const r = mulberry32(5), blobs = [];
      for (let i = 0; i < 26; i++) { const x = 30 + r() * 196, y = 64 + (r() - 0.5) * 34, rad = 18 + r() * 34; blobs.push({ x, y, r: rad, a: 0.55 }); }
      this.cloudTex = cloudTexture(256, 128, blobs);
    }
    const grp = new THREE.Group(), r = mulberry32(G.seed + 77);
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2, rad = (0.56 + r() * 0.56) * WORLD;
      const x = WORLD / 2 + Math.cos(a) * rad, z = WORLD / 2 + Math.sin(a) * rad;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.cloudTex, transparent: true, depthWrite: false, opacity: 0.8, fog: true }));
      const w = 1400 + r() * 1600;
      sp.scale.set(w, w * (0.28 + r() * 0.12), 1);
      sp.position.set(x, BASE_ALT + 450 + r() * 900, z);
      sp.userData.drift = (r() - 0.5) * 6;
      grp.add(sp);
    }
    this.cloudBanks = grp; grp.userData.bewegt = true; this.root.add(grp);
  },
  // Lichtpunkte, Lichtkegel der Flutlichter und Stationsbeleuchtung: Liste nur nach Umbauten neu sammeln,
  // Deckkraft nur bei Änderung setzen; bei Deckkraft 0 unsichtbar (spart Draw-Calls, Bild unverändert)
  updateNightLights(n, nightOn) {
    if (!this.nightList) {
      this.nightList = [];
      this.root.traverse((o) => { if (o.userData.glow || o.userData.stationPool || o.userData.pool) this.nightList.push(o); });
      this.nightKey = null;
    }
    const key = n + (nightOn ? 10 : 0);
    if (key === this.nightKey) return;
    this.nightKey = key;
    for (const o of this.nightList) {
      const op = o.userData.pool ? (nightOn ? n * 0.9 : 0) : n * 0.55;
      o.material.opacity = op; o.visible = op > 0;
    }
  },
  sunset(t) { return Math.max(0, 1 - Math.abs(t - 1020) / 75) + Math.max(0, 1 - Math.abs(t - 470) / 35) * 0.6; },
  updateLighting(dt) {
    const G = this.G, t = this.photoT ?? G.time, W = G.season === 'winter';
    const n = this.dayLight(t), ss = this.sunset(t);
    this.night = n;
    const cloudy = CLOUDY.includes(G.weather);
    // Sonne hinter Wolken: bewölkt gedämpft, bei Niederschlag und Nebel fast nur noch diffuses Licht (kaum Schatten)
    const dim = !cloudy ? 1 : G.weather === 'wolken' ? 0.55 : 0.28;
    // Sonnenstand
    const { az, el } = this.sunAt(t);
    const T = this._lt || (this._lt = { dir: new THREE.Vector3(), sun: new THREE.Color(), top: new THREE.Color(), hor: new THREE.Color(), tmp: new THREE.Color(), col: {} });
    const dir = T.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    // Farben einmal anlegen und wiederverwenden (keine neuen Objekte pro Frame)
    const mix = (out, a, b, f) => out.copy(a).lerp(b, clamp(f, 0, 1));
    const C = (h) => T.col[h] || (T.col[h] = new THREE.Color(h));
    const sunCol = mix(T.sun, C(0xfff0d8), C(0xffa860), ss);
    let top = cloudy ? C(0x9aaabd) : C(0x4f8fdc), hor = cloudy ? C(0xd5dde6) : C(0xd8eaf8);
    if (!W && !cloudy) { top = C(0x3f86e0); hor = C(0xcfe6fb); }
    top = mix(T.top, top, C(0x6a6fb0), ss * 0.6); hor = mix(T.hor, hor, C(0xf5b48c), ss * 0.8);
    top.lerp(C(0x070b22), clamp(n, 0, 1)); hor.lerp(C(0x1c2446), clamp(n, 0, 1));
    this.skyMat.uniforms.top.value.copy(top);
    // Horizont in Bildschirmwerten wie die Nebelfarbe (three.js rechnet sie um): Sonst stehen ferne Berge heller als der Himmel davor
    this.skyMat.uniforms.hor.value.copy(hor).convertLinearToSRGB();
    this.skyMat.uniforms.sunDir.value.copy(dir); this.skyMat.uniforms.sunCol.value.copy(sunCol);
    this.skyMat.uniforms.sunAmt.value = (1 - n) * (cloudy ? 0.25 : 1); this.skyMat.uniforms.dusk.value = cloudy ? 0 : clamp(ss, 0, 1) * (1 - n * 0.7);
    this.stars.material.opacity = clamp((n - 0.4) * 1.6, 0, 1) * (cloudy ? 0.3 : 1);
    // Lichter
    const sunI = (1 - n) * 3.1 * dim + n * 0.36; // nachts der Mond
    this.sun.intensity = sunI;
    if (n > 0.6) { this.sun.color.set(0xa2b3ec); dir.set(-0.3, 0.8, 0.5).normalize(); } else this.sun.color.copy(sunCol);
    // Himmelslicht bläulich: Schatten im Schnee werden blau, die Sonne bleibt warm
    this.hemi.intensity = (lerp(W ? 0.86 : 0.7, W ? 0.42 : 0.62, n) + (1 - n) * clamp(1 - el / 0.32, 0, 1) * (W ? 0.4 : 0.95)) * (cloudy ? 1.7 : 1);
    mix(this.hemi.color, cloudy ? C(0xdfe7f2) : C(0xaecdfa), C(0x5c6b94), n);
    mix(this.hemi.groundColor, C(W ? 0xd3dceb : 0x7a8a60), C(0x1a1f35), n);
    // Streulicht für Felswände (patchTerrain): besonntes Gelände ringsum, im Winter vom Schnee deutlich mehr
    if (this.terrU && this.terrU.uBounce) this.terrU.uBounce.value.copy(this.sun.color).multiplyScalar((1 - n) * dim * 3.1 * clamp(el * 3, 0, 1) * (W ? 0.2 : 0.12)).multiply(W ? C(0xf4f6fa) : C(0xf0e8c0));
    this.treeSnowU.uFolL.value.copy(this.sun.color).multiplyScalar((1 - n) * dim * clamp(el * 3, 0, 1) * (W ? 1.1 : 0.8));
    this.updateSunMask(t, n, dt || 0);
    this.updateSnowState();
    this.waterU.uTime.value += dt || 0;
    this.treeSnowU.uWindT.value += dt || 0;
    this.treeSnowU.uFolR.value = this.Q.fol;
    this.treeSnowU.uWindA.value += ((G.wind > 60 ? 0.9 : G.wind > 30 ? 0.35 : 0.12) - this.treeSnowU.uWindA.value) * Math.min(1, (dt || 0) * 0.5);
    this.waterU.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 3);
    if (this.sparkleU) { this.sparkleU.uCam.value.copy(this.camera.position); this.sparkleU.uSun.value.copy(dir); this.sparkleU.uAmt.value = (1 - n) * (cloudy ? 0.25 : 1) * (W ? 1 : 0.15); }
    if (this.cloudBanks) {
      const cc = mix(T.tmp, C(0xffffff), C(0xffc8a0), ss * 0.8).lerp(C(0x2a3350), n * 0.85);
      const op = (G.weather === 'nebel' || cloudy ? 0.95 : 0.6) * (1 - n * 0.5);
      for (const sp of this.cloudBanks.children) { sp.material.color.copy(cc); sp.material.opacity = op; sp.position.x += sp.userData.drift * (dt || 0); }
    }
    // Schatten folgen der Kamera
    const c = this.cam, R = this.photo ? 1300 : clamp(c.dist * 0.95, 180, 1400);
    this.shadowR = R; this.sunEl = el; (this.sunDir || (this.sunDir = new THREE.Vector3())).copy(dir);
    this.sun.position.set(c.x + dir.x * 2500, c.y + dir.y * 2500, c.z + dir.z * 2500);
    this.sun.target.position.set(c.x, c.y, c.z);
    const sc = this.sun.shadow.camera;
    // weicher Halbschatten: rund 0,6 m breit, unabhängig von der Auflösung der Schattenkarte (Radius in Punkten der Karte)
    this.sun.shadow.radius = clamp(0.6 / (2 * R / this.sun.shadow.mapSize.x), 1, SHADOW_TAPS > 5 ? 3.5 : 1.6);
    if (sc.right !== R) { sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 100; sc.far = 6000; sc.updateProjectionMatrix(); }
    // Nebel
    const fogD = G.weather === 'nebel' ? 0.25 : G.weather === 'sturm' ? 0.38 : G.weather === 'schnee' ? 0.62 - clamp((G.newSnow || 15) / 45, 0, 1) * 0.22 : G.weather === 'regen' ? 0.55 : 1;
    this.scene.fog.color.copy(hor);
    // Taldunst mit Lichtstrahlen (FX, nur Computer): morgens und abends deutlich, mittags keiner (dann entfällt der Durchgang); bei Föhn klar
    this.mist = fogD < 1 ? 0 : Math.max(1 - smoothstep(470, 640, t), smoothstep(830, 990, t)) * (G.weather === 'foehn' ? 0.35 : G.weather === 'wolken' ? 0.8 : 1) * (W ? 1 : 0.75) * (1 - n * 0.75);
    if (this.hazeU) {
      // Dunst im Tal nur bei klarem Wetter (Nebel und Niederschlag haben ihre eigene Dichte), Schimmer nur am Tag
      const hz = this.hazeU, clear = fogD === 1 ? 1 : 0;
      hz.uHaze.value.set(CURMAP ? CURMAP.town.y : BASE_ALT, 0.3 * clear, 0.25 * clear, (1 - n) * (cloudy ? 0.15 : 0.4));
      hz.uHazeSun.value.copy(dir);
      hz.uHazeCol.value.copy(this.skyMat.uniforms.hor.value).lerp(sunCol, 0.3);
      hz.uHazeMax.value = clear ? 0.86 : 1; // bei klarer Sicht bleiben die fernsten Berge als blasser Umriss stehen
      hz.uHazeB.value.setRGB(1, 1, 1).lerp(C(0xb4d2f4), clear * (1 - n) * 0.8);
    }
    this.scene.fog.near = c.dist * 0.6 * fogD + 300 * fogD;
    this.scene.fog.far = (c.dist * 4 + 4500) * fogD;
    this.renderer.setClearColor(hor);
    // Fenster und Leuchten
    this.matWin.emissiveIntensity = n * 1.25;
    const nightOn = G.time >= LIFT_CLOSE && G.time < NIGHT_CLOSE + 30;
    this.updateNightLights(n, nightOn);
    // Wolken
    for (const s of this.clouds) {
      s.position.x += dt * 8; if (s.position.x > WORLD * 1.3) s.position.x = -WORLD * 0.3;
      s.material.opacity = (cloudy ? 0.85 : 0.45) * (1 - n * 0.7);
      mix(s.material.color, cloudy ? C(0xc8ced8) : C(0xffffff), C(0x2a3050), n);
    }
    // Niederschlag
    const snowing = G.weather === 'schnee' || G.weather === 'sturm' || G.weather === 'regen' || G.weather === 'gewitter';
    this.flakes.visible = this.flakesNear.visible = snowing;
    if (snowing) {
      const rain = G.weather === 'regen' || G.weather === 'gewitter', storm = G.weather === 'sturm';
      // Stärke: Neuschnee des Tages (10–45 cm), Sturm dicht, Regen und Gewitter fest
      const amt = rain ? (G.weather === 'gewitter' ? 1 : 0.75) : storm ? 1 : clamp(0.35 + (G.newSnow || 15) / 45 * 0.65, 0.35, 1);
      const lowQ = !this.Q.close ? 0.55 : 1;
      this.flakeT += dt;
      // Wind aus Westen mit Böen; Sturm treibt den Schnee fast waagrecht
      const gust = 1 + 0.45 * Math.sin(this.flakeT * 0.7) * Math.sin(this.flakeT * 0.23 + 1);
      const wv = (storm ? 0.5 : rain ? 0.06 : 0.035) * gust;
      const fall = rain ? 0.9 : storm ? 0.32 : 0.11;
      const col = rain ? [0.66, 0.75, 0.85] : [1, 1, 1];
      const box = clamp(c.dist * 1.1, 200, 1600);
      for (const [pts, near] of [[this.flakes, false], [this.flakesNear, true]]) {
        const U = pts.material.uniforms, cp = near ? this.camera.position : null, bx = near ? 45 : box;
        if (near) U.uC.value.copy(cp); else U.uC.value.set(c.x, c.y + box * 0.1, c.z);
        U.uBox.value = bx; U.uHgt.value = near ? 70 : box * 0.8; U.uT.value = this.flakeT;
        U.uFall.value = fall * (near ? 1.6 : 1); U.uWind.value.set(wv * (near ? 1.6 : 1), wv * 0.35 * (near ? 1.6 : 1));
        U.uSize.value = near ? (rain ? 0.22 : 0.17) : clamp(c.dist / 160, 2, 10) * (rain ? 0.9 : 1);
        U.uScale.value = this.H * 0.9; U.uCol.value.setRGB(col[0], col[1], col[2]); U.uOp.value = rain ? 0.7 : near ? 0.9 : 0.95;
        U.uRain.value = rain ? 1 : 0; U.uNear.value = near ? 1 : 0;
        pts.geometry.setDrawRange(0, Math.round(pts.geometry.attributes.position.count * amt * lowQ * (near && this.photo ? 0.5 : 1)));
      }
    }
  },

  // ---------- Kamera ----------
  // Bodenhöhe für die Kamera: im Gebiet das Gelände, außerhalb (echte Karten) das Panorama
  groundAt(x, z) {
    const G = this.G, P = CURMAP && CURMAP.pano;
    if (!P || !P.H || (x >= 0 && z >= 0 && x <= WORLD && z <= WORLD)) return th(G, clamp(x, 0, WORLD), clamp(z, 0, WORLD));
    const cx = WORLD / 2, cz = WORLD / 2, r = Math.hypot(x - cx, z - cz), NA = P.NA, R = P.radii;
    let fa = (Math.atan2(z - cz, x - cx) / (Math.PI * 2) + 1) % 1 * NA;
    const a0 = Math.floor(fa) % NA, a1 = (a0 + 1) % NA, ta = fa - Math.floor(fa);
    const ringH = (j) => lerp(P.H[j * NA + a0], P.H[j * NA + a1], ta);
    const edgeH = th(G, clamp(x, 0, WORLD), clamp(z, 0, WORLD));
    if (r <= R[0]) return Math.max(edgeH, ringH(0));
    let j = 0; while (j < R.length - 2 && R[j + 1] < r) j++;
    return lerp(ringH(j), ringH(j + 1), clamp((r - R[j]) / (R[j + 1] - R[j]), 0, 1));
  },
  // Grenzen der Kamera – an einer Stelle für Eingabe (Input) und updateCamera
  zoomMin() { return this.photo ? 12 : 25; },
  zoomMax() { return CURMAP ? 7000 : 4200; },
  pitchMin() { return this.photo ? 0.03 : 0.2; },
  pitchMax() { return 1.45; },
  updateCamera() {
    const c = this.cam;
    if (this.ride) { this.syncCamera(); return; } // Selbst fahren: Ride.camera() setzt die Kamera
    if (c.follow) {
      const s = c.follow;
      if (s.st === 'gone') c.follow = null;
      else { c.x += (s.x - c.x) * 0.15; c.z += (s.z - c.z) * 0.15; }
    }
    c.x = clamp(c.x, 200, WORLD - 200); c.z = clamp(c.z, 200, WORLD - 100);
    // Blickziel weich auf den Boden ziehen – außer retarget() hat es absichtlich in die Luft gelegt (Blick über ein Tal
    // oder einen Grat hinweg): Sonst wandert das Bild nach jeder Geste von selbst weiter
    const air = c.follow && c.follow.st === 'air' && c.follow.ay !== undefined; // Gast in der Luft: Blickziel mitfliegen lassen
    if (!c.hold || c.hold.x !== c.x || c.hold.z !== c.z) { c.hold = null; c.y += ((air ? c.follow.ay : th(this.G, c.x, c.z)) - c.y) * 0.25; }
    this.syncCamera();
    if (this.plan && (this.lblTick = (this.lblTick || 0) + 1) % 6 === 0) this.sizeContourLabels();
  },
  // Kamera aus S3.cam setzen (ohne Glättung) – auch direkt aus der Eingabe, damit Strahlen zum Bild passen
  // Ich-Sicht beim Selbstfahren: Kamera auf Augenhöhe, Blick entlang der Fahrt und des Hangs, neigt sich in die Kurve
  syncRideCam() {
    const r = this.ride, cam = this.camera, fx = Math.cos(r.camH), fz = Math.sin(r.camH);
    cam.position.set(r.x, r.eyeY, r.z);
    cam.lookAt(r.x + fx * 12, r.lookY, r.z + fz * 12);
    cam.rotateZ(-r.lean * 0.35);
    cam.near = 0.8; cam.far = CURMAP ? 46000 : 26000;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.sky.position.copy(cam.position); this.stars.position.copy(cam.position);
  },
  syncCamera() {
    const c = this.cam;
    if (this.ride && this.ride.kfz) { Fahrt.kamera(); return; }
    if (this.ride && (this.ride.fp || this.ride.lift)) { this.syncRideCam(); return; }
    c.x = clamp(c.x, 200, WORLD - 200); c.z = clamp(c.z, 200, WORLD - 100);
    c.dist = clamp(c.dist, this.zoomMin(), this.zoomMax());
    c.pitch = clamp(c.pitch, this.pitchMin(), this.pitchMax());
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const px = c.x - Math.sin(c.yaw) * cp * c.dist, pz = c.z + Math.cos(c.yaw) * cp * c.dist;
    let py = c.y + sp * c.dist;
    const ground = this.groundAt(px, pz) + (this.photo ? 3 : 25);
    if (py < ground) py = ground;
    this.camera.position.set(px, py, pz);
    this.camera.lookAt(c.x, c.y + (this.photo ? Math.min(12, c.dist * 0.08) : 0), c.z);
    this.camera.near = Math.max(1.5, c.dist * 0.01);
    this.camera.far = CURMAP ? 46000 : 26000;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.sky.position.copy(this.camera.position); this.stars.position.copy(this.camera.position);
  },
  // Blickziel entlang des Sichtstrahls auf den Boden schieben. Kamera und Bild bleiben dabei gleich,
  // nur Ziel und Abstand ändern sich – so wandert nach Verschieben, Zoomen oder Drehen nichts nach.
  // Der Strahl wird vorwärts bis zum ersten Treffer abgelaufen. (Früher eine Näherung in zehn Schritten: Ist der Hang
  // steiler als der Blick, läuft sie auseinander, und Ziel, Abstand und Höhe sprangen bei jeder Fingerbewegung.)
  retarget() {
    const c = this.cam, G = this.G;
    if (this.photo || !G) return;
    const cp = Math.cos(c.pitch), ux = -Math.sin(c.yaw) * cp, uy = Math.sin(c.pitch), uz = Math.cos(c.yaw) * cp;
    const px = c.x + ux * c.dist, pz = c.z + uz * c.dist;
    // Kamera über dem Boden halten wie syncCamera, aber mit dem Ziel zusammen anheben: die Blickrichtung bleibt
    const below = this.groundAt(px, pz), py = Math.max(c.y + uy * c.dist, below + 25);
    const at = (t) => py - uy * t - th(G, clamp(px - ux * t, 0, WORLD), clamp(pz - uz * t, 0, WORLD)); // Höhe des Strahls über dem Boden
    // Kein Treffer in der Nähe (Blick übers Tal): Ziel in der Luft. Der Abstand richtet sich dann nach der Höhe über
    // dem Boden – sonst spränge er an jedem Grat auf mehrere Kilometer und mit ihm Tempo und Zoom
    const lo = this.zoomMin(), hi = clamp((py - below) * 6, lo, this.zoomMax());
    // Suche ab der Hälfte des Abstands (höchstens 60 m wie vor der Zoomgrenze 25 m): sonst sprängen Ziel und Abstand
    // beim Drehen am Steilhang auf Gelände dicht vor der Kamera
    const s0 = Math.min(hi, clamp(c.dist * 0.5, lo, 60));
    let t = s0, h = at(s0), hit = h <= 0;
    while (!hit && t < hi) {
      const t0 = t;
      t = Math.min(hi, t + Math.max(3, h * 0.4)); h = at(t);
      if (h <= 0) {
        let a = t0, b = t;
        for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (at(m) <= 0) b = m; else a = m; }
        t = (a + b) / 2; hit = true;
      }
    }
    const x = px - ux * t, z = pz - uz * t;
    if (x < 200 || z < 200 || x > WORLD - 200 || z > WORLD - 100) return; // außerhalb: lieber nichts ändern
    c.x = x; c.y = py - uy * t; c.z = z; c.dist = t;
    c.hold = !hit || t === s0 ? { x, z } : null;
  },
  // Meter pro CSS-Pixel an einem Weltpunkt (für Trefferflächen in Pixeln)
  metersPerPx(x, y, z) {
    const p = this.camera.position, d = Math.hypot(x - p.x, y - p.y, z - p.z);
    return d * 2 * Math.tan(this.camera.fov * Math.PI / 360) / Math.max(1, this.H);
  },
  // Sichtstrahl durch eine Bildschirmstelle (Ursprung und Richtung, Weltkoordinaten)
  rayAt(px, py) {
    this._ndc.set(px / this.W * 2 - 1, -(py / this.H) * 2 + 1);
    this._ray.setFromCamera(this._ndc, this.camera);
    return this._ray.ray;
  },
  // kleiner Punkt am Drehpunkt (immer gleich groß, immer sichtbar)
  showPivot(p) {
    if (!this.pivotSp) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const x = cv.getContext('2d');
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fill();
      x.lineWidth = 5; x.strokeStyle = 'rgba(20,30,45,0.85)'; x.beginPath(); x.arc(32, 32, 20, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(32, 32, 7, 0, Math.PI * 2); x.fill();
      x.lineWidth = 2.5; x.stroke();
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      this.pivotSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, fog: false }));
      this.pivotSp.renderOrder = 999; this.pivotSp.scale.set(0.045, 0.045, 1);
      this.scene.add(this.pivotSp);
    }
    if (!p) { this.pivotSp.visible = false; return; }
    this.pivotSp.position.set(p.x, p.y + 0.5, p.z); this.pivotSp.visible = true;
  },
  focus(x, z, dist) { this.cam.x = x; this.cam.z = z; if (dist) this.cam.dist = dist; this.cam.follow = null; },

  // Bodenpunkt unter Bildschirmkoordinate
  _ray: new THREE.Raycaster(), _ndc: new THREE.Vector2(),
  pickGround(px, py) {
    this._ndc.set(px / this.W * 2 - 1, -(py / this.H) * 2 + 1);
    this._ray.setFromCamera(this._ndc, this.camera);
    const o = this._ray.ray.origin, d = this._ray.ray.direction;
    let t = 0, step = Math.max(4, this.cam.dist * 0.004), prev = 0;
    for (let i = 0; i < 4000; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (x < -500 || z < -500 || x > WORLD + 500 || z > WORLD + 500) { if (t > 30000) break; }
      else if (y <= th(this.G, x, z)) {
        let a = prev, b = t;
        for (let k = 0; k < 16; k++) { const m = (a + b) / 2; const mx = o.x + d.x * m, mz = o.z + d.z * m; if (o.y + d.y * m <= th(this.G, mx, mz)) b = m; else a = m; }
        const tt = (a + b) / 2;
        return { x: o.x + d.x * tt, z: o.z + d.z * tt, y: o.y + d.y * tt };
      }
      prev = t; t += step; step *= 1.004;
      if (t > 30000) break;
    }
    return null;
  },
  _pv: new THREE.Vector3(),
  toScreen(x, y, z) {
    const v = this._pv.set(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, vis: v.z < 1 && v.z > -1 };
  },

  // ---------- Bauvorschau ----------
  clearGhost() {
    if (this.ghostGrp) { this.root.remove(this.ghostGrp); this.ghostGrp.traverse((o) => { if (o.geometry && !o.geometry.shared) o.geometry.dispose(); }); }
    this.ghostGrp = null;
  },
  // Band mit Farbe je Punkt (Steilheitsverlauf)
  stripCols(pts, width, cols, opacity, lift = 0.8) {
    const m = this.strip(pts, width, 0xffffff, opacity, lift), c = [], col = new THREE.Color();
    for (let k = 0; k < pts.length; k++) { col.set(cols[k]); c.push(col.r, col.g, col.b, col.r, col.g, col.b); }
    m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    m.material.vertexColors = true;
    return m;
  },
  strip(pts, width, color, opacity, lift = 0.8) {
    const G = this.G, pos = [], idx = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      for (const s of [-1, 1]) { const x = pts[k].x + nx * s * width / 2, z = pts[k].z + nz * s * width / 2; pos.push(x, th(G, x, z) + lift, z); }
    }
    for (let k = 0; k < pts.length - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.renderOrder = 3;
    return m;
  },
  handleMesh(x, z, color, size) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 }));
    m.position.set(x, th(this.G, x, z) + size * 0.6, z); m.scale.setScalar(size); m.renderOrder = 10;
    return m;
  },
  showGhost(spec) {
    this.clearGhost();
    if (!spec) return;
    const grp = new THREE.Group(); this.ghostGrp = grp;
    const G = this.G, hs = clamp(this.cam.dist * 0.016, 3, 40);
    if (spec.kind === 'path') {
      const pl = spec.plan;
      const pts = pl && pl.pts && pl.pts.length ? pl.pts : spec.raw.map(([x, z]) => ({ x, z }));
      if (pts.length > 1) {
        const col = pl && pl.ok ? (pl.type === 'piste' ? DIFF[pl.diff].hex : pl.type === 'trail' ? 0x8a5a33 : 0x9aa4ae) : pl ? 0xd03030 : 0x3070d0;
        if (pl && pl.type === 'piste' && pl.pts && pl.pts.length > 1) {
          // Steilheit direkt auf der Piste: Fläche im Verlauf, Rand in der Gesamtfarbe
          const seg = pl.slope || slopeInfo(pl.pts).seg;
          grp.add(this.stripCols(pts, spec.width, seg.map((v) => DIFF[slopeClass(v)].hex), pl.ok ? 0.62 : 0.4));
          grp.add(this.strip(pts, spec.width + 5, col, 0.35, 0.6));
        } else grp.add(this.strip(pts, spec.width, col, 0.45));
        grp.add(this.strip(pts, Math.min(3, spec.width * 0.15), 0xffffff, 0.8, 1.2));
      }
      // gesetzte Punkte bestehender Wege (Andockstellen)
      for (const q of spec.pathPts || []) grp.add(this.handleMesh(q[0], q[1], 0x8e8e93, hs * 0.6));
      // Andockziele: grüne Kreise an Bergstationen (Start), blaue an Talstationen (Ziel)
      for (const d of spec.docks || []) {
        const r = clamp(this.cam.dist * 0.03, 14, 70);
        grp.add(this.ringMesh(d.x, d.z, r, d.top ? 0x34c759 : 0x0a84ff), this.ringMesh(d.x, d.z, r * 0.7, d.top ? 0x34c759 : 0x0a84ff));
      }
      // Punkte in gezeichneter Reihenfolge; grün = oben, rot = unten (bergauf gezeichnet: umgekehrt)
      const rev = !!(pl && pl.reversed);
      if (spec.ctrl) spec.ctrl.forEach(([x, z], i) => {
        const top = rev ? spec.ctrl.length - 1 : 0, bot = rev ? 0 : spec.ctrl.length - 1;
        const end = i === 0 || i === spec.ctrl.length - 1, snapped = spec.snaps && spec.snaps[i];
        const sel = spec.sel === i;
        grp.add(this.handleMesh(x, z, sel ? 0x0a84ff : snapped ? 0xffcc00 : i === top ? 0x2f9d6a : i === bot ? 0xd6453a : 0xffffff, hs * (sel ? 1.4 : end ? 1.2 : 0.9)));
        if (sel) grp.add(this.ringMesh(x, z, hs * 2.6, 0x0a84ff));
        if (snapped) grp.add(this.ringMesh(x, z, hs * 2.2, 0xffcc00));
      });
    } else if (spec.kind === 'lift') {
      const pl = spec.plan, ok = pl ? pl.ok : true;
      const P = spec.b ? [spec.a, ...(spec.mids || []), spec.b] : [spec.a];
      const secs = pl && pl.sections ? pl.sections : null;
      for (let i = 0; i < Math.max(1, P.length - 1); i++) {
        const a = P[i], b = P[i + 1] || a, sok = secs && secs[i] ? secs[i].ok : ok;
        const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, th(G, a.x, a.z) + 12, a.z), new THREE.Vector3(b.x, th(G, b.x, b.z) + 12, b.z)]);
        const line = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: sok ? 0x1f9a4a : 0xd03030, dashSize: 10, gapSize: 6, depthTest: false }));
        line.computeLineDistances(); line.renderOrder = 9; grp.add(line);
        grp.add(this.strip([{ x: a.x, z: a.z }, { x: b.x, z: b.z }], 6, sok ? 0x2fbf6a : 0xd03030, 0.35));
      }
      grp.add(this.handleMesh(spec.a.x, spec.a.z, 0x2f9d6a, hs * 1.2));
      (spec.mids || []).forEach((m, i) => {
        const sel = spec.midSel === i;
        grp.add(this.handleMesh(m.x, m.z, sel ? 0x0a84ff : 0xffffff, hs * (sel ? 1.3 : 1.1)));
        if (sel) grp.add(this.ringMesh(m.x, m.z, hs * 2.6, 0x0a84ff));
      });
      if (spec.b) grp.add(this.handleMesh(spec.b.x, spec.b.z, 0xd6453a, hs * 1.2));
    } else if (spec.kind === 'zip') {
      // Zip-Line: Start (grün) und Landung (rot); mit Plan Türme, Seil und Plattformen in Grün bzw. Rot (Fehler)
      const pl = spec.plan, ok = !pl || pl.ok, col = ok ? 0x1f9a4a : 0xd03030;
      if (pl && pl.len > 20) {
        const mat = new THREE.MeshBasicMaterial({ color: ok ? 0x6fdc8c : 0xff6a5a, transparent: true, opacity: 0.55, depthWrite: false });
        grp.add(this.zipModel({ x: pl.x, z: pl.z, y: th(G, pl.x, pl.z), ex: pl.ex, ez: pl.ez, ey: th(G, pl.ex, pl.ez), rot: pl.rot }, 1, { mat, ghost: true }));
        const d = BUILDINGS.zipline;
        for (const [x, z] of [[pl.x, pl.z], [pl.ex, pl.ez]]) {
          const corners = rectCorners({ x, z, w: d.w, d: d.d, rot: pl.rot });
          const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([...corners, corners[0]].map(([cx, cz]) => new THREE.Vector3(cx, th(G, cx, cz) + 0.8, cz))), new THREE.LineBasicMaterial({ color: col, depthTest: false }));
          ln.renderOrder = 9; grp.add(ln);
        }
        grp.add(this.strip([{ x: pl.x, z: pl.z }, { x: pl.ex, z: pl.ez }], 4, ok ? 0x2fbf6a : 0xd03030, 0.3));
      }
      const top = pl && pl.len > 20 ? { x: pl.x, z: pl.z } : spec.a, bot = pl && pl.len > 20 ? { x: pl.ex, z: pl.ez } : spec.b;
      grp.add(this.handleMesh(top.x, top.z, 0x2f9d6a, hs * 1.2));
      if (bot) grp.add(this.handleMesh(bot.x, bot.z, 0xd6453a, hs * 1.2));
    } else if (spec.kind === 'building') {
      const pl = spec.plan;
      const mat = new THREE.MeshBasicMaterial({ color: pl.ok ? 0x6fdc8c : 0xff6a5a, transparent: true, opacity: 0.55, depthWrite: false });
      const d = BUILDINGS[pl.type];
      if (d.course) {
        // Rennstrecke: rastet auf die Piste ein; ohne passendes Stück nur eine rote Marke an der angetippten Stelle
        if (pl.snapped) { grp.add(this.courseModel(pl.x, th(G, pl.x, pl.z), pl.z, pl.rot, { mat, ghost: true })); grp.add(this.strip(this.coursePts(pl.x, pl.z, pl.rot), d.w, pl.ok ? 0x2fbf6a : 0xd03030, 0.3)); }
        else grp.add(this.ringMesh(pl.x, pl.z, 14, 0xd03030));
        this.root.add(grp);
        return;
      }
      const m = this.model('b-' + pl.type + 1, () => makeBuilding(pl.type, 1)); // dasselbe Modell wie das fertige Gebäude der Stufe 1
      const gm = this.instModel(m, pl.x, th(G, pl.x, pl.z), pl.z, pl.rot, { mat, ghost: true });
      gm.scale.setScalar(BUILDINGS[pl.type].ms || 1);
      grp.add(gm);
      const corners = rectCorners({ x: pl.x, z: pl.z, w: d.w, d: d.d, rot: pl.rot });
      const pts = [...corners, corners[0]].map(([x, z]) => new THREE.Vector3(x, th(G, x, z) + 0.8, z));
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: pl.ok ? 0x1f9a4a : 0xd03030, depthTest: false }));
      ln.renderOrder = 9; grp.add(ln);
      if (BUILDINGS[pl.type].radius) {
        const R = BUILDINGS[pl.type].radius, m = new THREE.Mesh(this.drapedDisc(pl.x, pl.z, R, 24), this.radiusDiscMat(pl.ok ? 0x34c759 : 0xff3b30));
        m.renderOrder = 5; grp.add(m);
      }
      // Hütte: Wer innerhalb vorbeikommt, kehrt ein
      if (d.cat === 'gastro' && pl.ok) {
        const m = new THREE.Mesh(this.drapedDisc(pl.x, pl.z, buildingReach({ type: pl.type }), 48), this.reachMat = this.reachMat || this.radiusDiscMat(0xff9f0a));
        m.renderOrder = 5; grp.add(m);
      }
      // Gleitschirm: Landewiese und Flugrichtung
      if (pl.land) {
        grp.add(this.ringMesh(pl.land.x, pl.land.z, 22, 0x0a84ff));
        const a = new THREE.Vector3(pl.x, th(G, pl.x, pl.z) + 20, pl.z), b = new THREE.Vector3(pl.land.x, th(G, pl.land.x, pl.land.z) + 20, pl.land.z);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineDashedMaterial({ color: 0x0a84ff, dashSize: 14, gapSize: 10, depthTest: false }));
        line.computeLineDistances(); line.renderOrder = 9; grp.add(line);
      }
    } else if (spec.kind === 'sel') {
      const o = spec.obj;
      if (o.kind === 'path') grp.add(this.strip(o.pts, o.width + 6, 0xffc400, 0.35));
      else if (o.kind === 'building') {
        const d = BUILDINGS[o.type];
        if (d.course) grp.add(this.strip(this.coursePts(o.x, o.z, o.rot), d.w + 6, 0xffc400, 0.35));
        else if (d.zip) { grp.add(this.ringMesh(o.x, o.z, 12, 0xffc400)); grp.add(this.ringMesh(o.ex, o.ez, 12, 0xffc400)); grp.add(this.strip([{ x: o.x, z: o.z }, { x: o.ex, z: o.ez }], 3, 0xffc400, 0.3)); }
        else grp.add(this.ringMesh(o.x, o.z, Math.max(d.w, d.d) * 0.75 + 3, 0xffc400));
        if (d.radius) grp.add(this.ringMesh(o.x, o.z, bDef(o).radius, 0x58b4ff));
        // Einzugsbereich (Gastro, Spielplatz, Aussicht): nur wer innerhalb vorbeikommt, kehrt ein
        if (hasReach(o.type)) {
          this.reachMat = this.reachMat || this.radiusDiscMat(0xff9f0a);
          const m = new THREE.Mesh(this.drapedDisc(o.x, o.z, buildingReach(o), 48), this.reachMat);
          m.renderOrder = 4; grp.add(m);
        }
      } else if (o.kind === 'lift') {
        grp.add(this.ringMesh(o.a.x, o.a.z, 16, 0xffc400)); grp.add(this.ringMesh(o.b.x, o.b.z, 16, 0xffc400));
      } else if (o.kind === 'parcel') {
        const r = parcelRect(o.p), pts = [];
        for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1], [r.x0, r.z0]]) {
          const prev = pts.length ? pts[pts.length - 1] : null;
          if (prev) for (let f = 0.05; f < 1; f += 0.05) { const xx = lerp(prev.x, x, f), zz = lerp(prev.z, z, f); pts.push(new THREE.Vector3(xx, th(G, xx, zz) + 3, zz)); }
          pts.push(new THREE.Vector3(x, th(G, x, z) + 3, z));
        }
        const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffc400, depthTest: false }));
        ln.renderOrder = 9; grp.add(ln);
      }
    }
    this.root.add(grp);
  },
  ringMesh(x, z, R, color) {
    const pts = [];
    for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, xx = x + Math.cos(a) * R, zz = z + Math.sin(a) * R; pts.push(new THREE.Vector3(xx, th(this.G, xx, zz) + 1.5, zz)); }
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
    ln.renderOrder = 9;
    return ln;
  },

  // ---------- Ortsnamen (echte Karten) ----------
  // Schwebende Schilder in fester Bildschirmgröße über den Orten aus OpenStreetMap: der Hauptort immer,
  // Dörfer ab mittlerer Entfernung, Weiler nur aus der Nähe (PLACE_FAR). Hinter Bergen und im Fotomodus ausgeblendet.
  buildPlaceLabels() {
    this.placeLabels = null;
    const M = CURMAP;
    if (!M || !M.town) return;
    const list = (M.places || []).filter((p) => p.name && inPlay(p.x, p.z)).map((p) => ({ name: p.name, x: p.x, z: p.z, rank: p.name === M.town.name ? 0 : p.kind === 'town' ? 1 : p.kind === 'village' ? 2 : 3 }));
    if (M.town.name && !list.some((p) => p.rank === 0)) list.push({ name: M.town.name, x: M.town.x, z: M.town.z, rank: 0 });
    const FONT = [17, 14, 14, 12], S = 2; // Schrifthöhe in Bildschirmpixeln je Rang; Textur in doppelter Auflösung
    this.placeLabels = list.map((p) => {
      const fs = FONT[p.rank], font = (p.rank ? '600 ' : '700 ') + fs * S + 'px -apple-system, system-ui, sans-serif';
      const c = document.createElement('canvas'), x = c.getContext('2d');
      x.font = font;
      const w = Math.ceil(x.measureText(p.name).width / S) + 10, h = fs + 10;
      c.width = w * S; c.height = h * S;
      x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.lineWidth = 3.5 * S; x.strokeStyle = 'rgba(20,30,45,0.85)'; x.strokeText(p.name, c.width / 2, c.height / 2 + S);
      x.fillStyle = p.rank === 3 ? '#e9eef5' : '#ffffff'; x.fillText(p.name, c.width / 2, c.height / 2 + S);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, opacity: 0, sizeAttenuation: false, fog: false }));
      sp.center.set(0.5, 0); sp.renderOrder = 998; sp.visible = false;
      sp.position.set(p.x, th(this.G, p.x, p.z) + 30, p.z);
      sp.userData.bewegt = true; this.root.add(sp); // Größe je nach Bildausschnitt
      return { ...p, sp, w, h, show: 0, o: 0 };
    }).sort((a, b) => a.rank - b.rank);
    this.placeTick = 0;
  },
  updatePlaceLabels(dt) {
    const Ls = this.placeLabels;
    if (!Ls || !Ls.length) return;
    const cam = this.camera, cp = cam.position, G = this.G;
    if (this.photo || this.ride) { for (const L of Ls) L.show = 0; }
    else if (this.placeTick++ % 6 === 0) {
      // Kandidaten nach Entfernung und Sichtlinie, dann der Reihe nach (Hauptort, Stadt, Dorf, Weiler; nah vor fern) ohne Überlappung setzen
      const v = this._plV || (this._plV = new THREE.Vector3()), cand = [];
      for (const L of Ls) {
        L.show = 0;
        const a = L.sp.position, d = Math.hypot(a.x - cp.x, a.y - cp.y, a.z - cp.z);
        if (d > PLACE_FAR[L.rank]) continue;
        v.copy(a).project(cam);
        if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
        let free = true;
        for (let i = 1; i < 20 && free; i++) { const t = i / 20, y = cp.y + (a.y - cp.y) * t; if (th(G, cp.x + (a.x - cp.x) * t, cp.z + (a.z - cp.z) * t) > y + 4) free = false; }
        if (!free) continue;
        L.d = d; L.sx = (v.x + 1) / 2 * this.W; L.sy = (1 - v.y) / 2 * this.H;
        cand.push(L);
      }
      cand.sort((a, b) => a.rank - b.rank || a.d - b.d);
      const placed = [];
      for (const L of cand) {
        if (placed.some((q) => q.name === L.name || (Math.abs(q.sx - L.sx) < (q.w + L.w) / 2 + 6 && Math.abs(q.sy - q.h / 2 - L.sy + L.h / 2) < (q.h + L.h) / 2 + 2))) continue;
        L.show = 1; placed.push(L);
      }
    }
    const k = 2 * Math.tan(cam.fov * Math.PI / 360) / Math.max(1, this.H), f = clamp(dt * 7, 0, 1);
    for (const L of Ls) {
      L.o += (L.show - L.o) * f;
      const vis = L.o > 0.02;
      L.sp.visible = vis;
      if (vis) { L.sp.material.opacity = L.o * (L.rank === 3 ? 0.9 : 1); L.sp.scale.set(L.w * k, L.h * k, 1); }
    }
  },

  // ---------- Bild ----------
  // Zeitscheiben der Nachlader: Böschungen, Begleit- und Füllbäume, Füllbaum-Fernbilder und Straßenkacheln hatten je
  // eine eigene (6 + 6 + 4 + 3 ms), die Ortshäuser der Nahstufe gar keine. Fährt die Kamera über eine echte Karte, fielen sie ins selbe Bild: bis zu 19 ms
  // zusätzlich, mehr als ein ganzes Bild bei 60 Hz. Jetzt gilt für alle zusammen BG_MS je Bild: bgUntil(ms) gibt den
  // Zeitpunkt, bis zu dem ein Nachlader höchstens arbeiten darf (seine eigene Scheibe, aber nicht über das Ende der
  // gemeinsamen hinaus). Außerhalb von frame() (Laden, syncAll) gilt nur die eigene Scheibe. Jeder Nachlader kommt
  // trotzdem in jedem Aufruf mindestens einen Schritt voran, sonst liefe er für immer mit.
  // ruhig (Spiel pausiert, Kamera steht, siehe Game.isIdle): Da bewegt sich nichts, das stocken könnte, jeder darf dreimal so lange.
  // In der Reihe der Nachlader (laden) darf jeder den ganzen Rest nutzen, sonst bremst die eigene Scheibe den letzten, der noch zu tun hat.
  bgUntil(ms) { const t = performance.now() + (this.ruhig ? ms * 3 : ms); return !this.bgEnd ? t : this.inReihe ? this.bgEnd : Math.min(t, this.bgEnd); },
  // Die Nachlader der Reihe nach, bis die Zeit des Bildes verbraucht ist; im nächsten Bild geht es beim nächsten weiter, jeder kommt also
  // dran. Bis 3.32 machte jeder in jedem Bild mindestens einen Schritt: an einem schwachen Handy zusammen bis zu 100 ms, ein Ruckler
  laden() {
    const n = LADER.length, m = this.laedt() ? n : 3; let k = this.ladeAn || 0; // fehlt nichts, sieht je Bild nur ein Drittel nach, ob etwas dazukommt
    this.inReihe = true;
    try {
      // nach der ersten Runde nur noch die, denen etwas fehlt, solange das Bild Zeit hat
      for (let i = 0; !i || performance.now() < this.bgEnd && (i < m || this.laedt()); i++) { const [f, offen] = LADER[k]; this.ladeAn = k = (k + 1) % n; if (i < m || this[offen]) this[f](); }
    } finally { this.inReihe = false; }
  },
  laedt() { return LADER.some(([, offen]) => this[offen]); },
  // Entsteht um die Kamera noch etwas (Bäume, Häuser, Vorgärten, Straßen …)? Im Leerlauf wird so lange weiter gezeichnet
  baut() { return !!(this.cutPending || this.lodMore || this.laedt()); },
  frame(dt) {
    // Ab hier teilen sich alle Nachlader die Zeit (bgUntil). Wartet der Prozessor ohnehin auf die Grafikkarte, dürfen es bis zu BG_MAX
    // sein: Das Bild kommt dadurch nicht später, und die Umgebung steht früher. Ist das Bild schon ohne Nachlader aufwendig, mit mehr Abstand
    const t0 = performance.now(), frei = t0 - (this.bgT || 0) - (this.bgJs || 0), soll = this.bgJs - this.bgLade > 7 ? 11 : 6;
    this.bgMs = clamp((this.bgMs || BG_MS) + (frei > soll ? 1 : frei < soll - 2 ? -2 : 0), BG_MS, BG_MAX); this.bgT = t0;
    this.bgEnd = t0 + (this.ruhig ? BG_MS * 3 : this.bgMs);
    if (this.cutPending && this.G) this.syncCuts(); // Böschungen in Portionen fertig bauen
    if (!this.G) { this.bgEnd = 0; return; }
    if (this.tnLost) { FX.bakeTiles(); this.buildNoiseTex(); FX.bakeErosion(); this.freeOsm(); this.buildBaseColors(); this.renderSplat(); this.sportNeu(); }
    // neuer Tag: Pistenbänder neu einfärben (Schneehöhe, Präparierung); die Bodentextur nur, wenn sich die Tiefschneespuren geändert haben
    if (this.tracksDay !== this.G.day) { this.tracksDay = this.G.day; if (this.trackSig() !== this.tracksSig) this.tracksDirty = true; else this.ribbonsDirty = true; }
    this.onSeason();
    this.updateCamera();
    if (this.foodMesh) this.foodMesh.visible = !Photo.active && !Ride.active;
    if (this.overlay === 'food' && (this.foodTick = (this.foodTick || 0) + 1) % 30 === 0) this.syncFood();
    this.updateTreeLod();
    this.updateLiftLod();
    const tl = performance.now(); this.laden(); this.bgLade = performance.now() - tl;
    this.sportStep(); this.autoStep(); this.feinTick();
    this.bgEnd = 0;
    this.updateLighting(dt);
    this.updateShadowCasters();
    Show.update(dt);
    Xmas.update(dt);
    Fahrt.zeigen();
    this.updateDynamic();
    this.updateTraffic(dt); Schilder.tick();
    this.updateParticles(dt);
    this.updatePlaceLabels(dt);
    if ((this.tracksDirty || this.ribbonsDirty) && this.lodTick % 60 === 0) {
      if (this.tracksDirty) this.renderSplat(); else this.recolorRibbons();
      this.tracksDirty = this.ribbonsDirty = false;
    }
    this.shadowTick();
    this.verdecktTick();
    this.lastDt = dt;
    FX.draw();
    this.bgJs = performance.now() - t0;
  },
  // Schattenkarte nur neu zeichnen, wenn sich darin etwas geändert haben kann: bei bewegter Kamera (der Schattenbereich
  // folgt ihr), aus der Nähe (Figuren und Fahrzeuge werfen Schatten), im Zeitraffer, im Fotomodus und beim Selbstfahren
  // in jedem Bild – sonst nur jedes vierte (bei Tempo 2 oder feiner Schattenkarte jedes zweite). In der Totale ist ein
  // Punkt der Schattenkarte dann mindestens einen Meter groß (jedes zweite Bild: ein Drittel Meter): Sonne, Gondeln
  // und Gleitschirme rücken dazwischen nur um Bruchteile davon weiter, und ein neues Gebäude hat seinen Schatten nach
  // spätestens vier Bildern. Spart am Handy (Stufe „Mittel“) den ganzen Schattenpass in drei von vier Bildern.
  shadowTick() {
    if (!this.sun.castShadow) return;
    const c = this.cam, k = this._shK || (this._shK = { n: 0 }), sp = this.G.speed;
    const texel = 2 * (this.shadowR || 1400) / this.sun.shadow.mapSize.x; // Meter je Punkt der Schattenkarte
    // Im Fahrzeug reicht jedes zweite Bild, solange dessen Schatten dabei höchstens um einen Punkt der Karte nachhinkt (bis etwa 20 km/h);
    // der Schatten von allem, was steht, bleibt ohnehin genau: Karte und Lage der Sonnenkamera gehören zusammen
    const fahrt = this.spartAn() && Math.abs((Ride.r.fuss || Ride.r).v || 0) * Math.min(0.1, this.lastDt || 0.03) < texel;
    let need = !fahrt && (!!this.photo || !!this.ride || c.dist < 700 || sp > 2);
    for (const f of ['x', 'y', 'z', 'dist', 'pitch', 'yaw']) if (!(Math.abs(c[f] - k[f]) <= 1e-3)) { k[f] = c[f]; if (!fahrt) need = true; }
    // Sonne gesprungen (Uhrzeit im Fotomodus, neuer Tag)? Gemessen am Stand der letzten Schattenkarte
    const d = this.sunDir;
    if (d && !(Math.abs(d.x - k.sx) + Math.abs(d.y - k.sy) + Math.abs(d.z - k.sz) <= 1e-3)) need = true;
    if (++k.n >= (sp > 1 || texel < 1 ? 2 : 4)) need = true;
    if (need) { k.n = 0; if (d) { k.sx = d.x; k.sy = d.y; k.sz = d.z; } this.renderer.shadowMap.needsUpdate = true; }
  },
};
