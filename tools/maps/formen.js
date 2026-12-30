// Echte Hausformen (M.formen): Grundriss und Dachflächen aus dem amtlichen 3D-Gebäudemodell LoD2, Gauben und Kamine aus dem
// Oberflächenmodell DOM1 (1-m-Raster aus Laserbefliegung), Dachfarbe und Solaranlagen aus dem Luftbild DOP20 (Datenquelle: LGL,
// www.lgl-bw.de, dl-de/by-2-0). Aufruf: node tools/maps/build.js --formen [id …], nur Regionen mit `lod2`.
//
// Aufbau von M.formen (Bytes als base64; v = Zahl zu je 7 Bit, niedrige zuerst, s = v mit Vorzeichen im letzten Bit):
//   v Anzahl Häuser, je Haus: v Abstand zur vorigen Nummer (Nummer in M.buildings, ab dessen Ende in M.neben), 3 Bytes Wandfarbe
//   (0 0 0 = unbekannt), v Teile; je Teil: 3 Bytes Dachfarbe, v Ecken, je Ecke s dx, s dz, s dy (dm gegen die vorige; die erste
//   gegen Hausmitte und tiefsten Boden), v Dachflächen, je Fläche v Ecken und je Ecke v Nummer × 4 + Art der Kante zur nächsten Ecke
//   (0 gehört zu einer Nachbarfläche, 1 Außenwand, 2 Wand am Nachbarhaus: ohne Fenster und Überstand, 3 ganz verdeckt),
//   v Zusätze, je Zusatz: 1 Byte Art (0 Giebelgaube, 1 Schleppgaube, 2 Kamin, 3 Solarfeld), v Dachfläche, s u0, s u1, s v0, s v1 (dm im
//   Grundriss, u quer zum Gefälle, v talwärts, vom ersten Eck der Fläche), v Höhe über dem Dach in dm.
// M.neben: Gebäude, die in OSM fehlen (Garagen, Neubauten) [x, z, Länge, Tiefe, Drehung, Traufe dm, Dachhöhe dm].
'use strict';
const fs = require('fs'), path = require('path');

// GeoTIFF des DOM1: Float32, LZW, Prädiktor 3, Kacheln
function tif(b) {
  const le = b[0] === 0x49, u2 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u4 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o)), T = {};
  for (let k = 0, o = u4(4), n = u2(o); k < n; k++) {
    const p = o + 2 + 12 * k, ty = u2(p + 2), c = u4(p + 4), sz = ty === 3 ? 2 : ty === 4 ? 4 : ty === 12 ? 8 : 1, at = c * sz > 4 ? u4(p + 8) : p + 8;
    T[u2(p)] = Array.from({ length: Math.min(c, 400) }, (_, i) => (ty === 3 ? u2(at + 2 * i) : ty === 4 ? u4(at + 4 * i) : ty === 12 ? b.readDoubleLE(at + 8 * i) : b[at + i]));
  }
  const W = T[256][0], H = T[257][0], tw = T[322][0], th = T[323][0], out = new Float32Array(W * H), nx = Math.ceil(W / tw);
  if (T[259][0] !== 5 || T[317][0] !== 3) throw new Error('GeoTIFF-Format nicht unterstützt');
  const pre = new Int32Array(4097), suf = new Uint8Array(4097), len = new Int32Array(4097), f4 = Buffer.alloc(4);
  for (let k = 0; k < 256; k++) { suf[k] = k; len[k] = 1; pre[k] = -1; }
  T[324].forEach((at, i) => {
    const src = b.subarray(at, at + T[325][i]), dst = Buffer.alloc(tw * th * 4); let bit = 0, w = 9, n = 258, q = 0, prev = -1;
    const put = (c) => { let e = q + len[c], f = 0; q = e; for (let x = c; x >= 0; x = pre[x]) { e--; if (e < dst.length) dst[e] = suf[x]; f = suf[x]; } return f; };
    for (;;) {
      const by = bit >> 3; if (by >= src.length) break;
      const v = ((src[by] << 16) | ((src[by + 1] || 0) << 8) | (src[by + 2] || 0)) >> (24 - w - (bit & 7)) & ((1 << w) - 1); bit += w;
      if (v === 257) break;
      if (v === 256) { w = 9; n = 258; prev = -1; continue; }
      if (prev < 0) { put(v); prev = v; continue; }
      if (v < n) { suf[n] = put(v); } else { let x = prev; while (pre[x] >= 0) x = pre[x]; suf[n] = suf[x]; }
      pre[n] = prev; len[n] = len[prev] + 1; if (v >= n) put(n);
      n++; prev = v; w = n >= 2047 ? 12 : n >= 1023 ? 11 : n >= 511 ? 10 : 9;
    }
    const tx = i % nx, ty = Math.floor(i / nx), row = tw * 4;
    for (let y = 0; y < th && ty * th + y < H; y++) {
      const r = dst.subarray(y * row, (y + 1) * row); for (let k = 1; k < row; k++) r[k] = (r[k] + r[k - 1]) & 255;
      for (let x = 0; x < tw && tx * tw + x < W; x++) { f4[0] = r[x]; f4[1] = r[x + tw]; f4[2] = r[x + 2 * tw]; f4[3] = r[x + 3 * tw]; out[(ty * th + y) * W + tx * tw + x] = f4.readFloatBE(0); }
    }
  });
  return { W, H, d: out };
}
const area = (Q) => Q.reduce((s, q, i) => { const n = Q[(i + 1) % Q.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0) / 2;
const inside = (x, z, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > z) !== (Q[j][1] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) c = !c; return c; };
// Ebene einer Dachfläche: Höhe an (x, z), Richtung talwärts (dx, dz), Neigung g
function plane(Q) {
  let nx = 0, ny = 0, nz = 0; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); });
  const a = -nx / nz, b = -ny / nz, g = Math.hypot(a, b), [x0, z0, y0] = Q[0];
  return { h: (x, z) => y0 + a * (x - x0) + b * (z - z0), g, dx: g > 0.02 ? -a / g : 1, dz: g > 0.02 ? -b / g : 0 };
}
// Ecken weglassen, die auf der Verbindung ihrer Nachbarn liegen (in Grundriss und Höhe)
function schlank(Q) {
  let P = Q.filter((q, i) => { const n = Q[(i + 1) % Q.length]; return Math.hypot(q[0] - n[0], q[1] - n[1], q[2] - n[2]) > 0.12; });
  for (let i = 0; i < P.length && P.length > 3;) {
    const a = P[(i + P.length - 1) % P.length], p = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]) + (p[2] - a[2]) * (b[2] - a[2])) / L / L;
    if (Math.hypot(a[0] + (b[0] - a[0]) * t - p[0], a[1] + (b[1] - a[1]) * t - p[1], a[2] + (b[2] - a[2]) * t - p[2]) < 0.13) P.splice(i, 1); else i++;
  }
  return P;
}
class Aus { constructor() { this.b = []; } v(n) { n = Math.round(n); while (n > 127) { this.b.push(n & 127 | 128); n >>>= 7; } this.b.push(n); return this; } s(n) { n = Math.round(n); return this.v(n < 0 ? -2 * n - 1 : 2 * n); } b3(c) { this.b.push(...(c || [0, 0, 0]).map((q) => Math.max(0, Math.min(255, Math.round(q))))); return this; } }

// Gauben und Kamine: Wo das Oberflächenmodell über der Dachfläche liegt. Zellen von 0,5 m im Raster der Fläche (u quer, v talwärts)
function aufbauten(F, dom) {
  const { Q, E } = F, u = (x, z) => -(x - Q[0][0]) * E.dz + (z - Q[0][1]) * E.dx, v = (x, z) => (x - Q[0][0]) * E.dx + (z - Q[0][1]) * E.dz, W = (a, b) => [Q[0][0] + b * E.dx - a * E.dz, Q[0][1] + b * E.dz + a * E.dx];
  const U = Q.map((q) => u(q[0], q[1])), V = Q.map((q) => v(q[0], q[1])), u0 = Math.min(...U), v0 = Math.min(...V), nu = Math.ceil((Math.max(...U) - u0) / 0.5), nv = Math.ceil((Math.max(...V) - v0) / 0.5), out = [];
  if (nu < 4 || nv < 4 || nu > 200 || nv > 100) return out;
  const R = new Float32Array(nu * nv).fill(NaN), all = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const [x, z] = W(u0 + (i + 0.5) / 2, v0 + (j + 0.5) / 2); if (!inside(x, z, Q)) continue; const d = dom(x, z) - E.h(x, z); if (isFinite(d)) { R[j * nu + i] = d; all.push(d); } }
  if (all.length < 24) return out;
  all.sort((a, b) => a - b); const med = all[all.length >> 1]; if (Math.abs(med) > 0.45 || all[Math.floor(all.length * 0.2)] < -0.8) return out; // Modell passt nicht zum Bestand
  const seen = new Uint8Array(nu * nv), T = 0.45 + med;
  for (let k = 0; k < R.length; k++) {
    if (seen[k] || !(R[k] > T)) continue;
    const st = [k], C = []; seen[k] = 1;
    while (st.length) { const c = st.pop(), ci = c % nu, cj = (c / nu) | 0; C.push(c); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = ci + a, j = cj + b, n = j * nu + i; if (i >= 0 && j >= 0 && i < nu && j < nv && !seen[n] && R[n] > T) { seen[n] = 1; st.push(n); } } }
    const I = C.map((c) => c % nu), J = C.map((c) => (c / nu) | 0), i0 = Math.min(...I), i1 = Math.max(...I) + 1, j0 = Math.min(...J), j1 = Math.max(...J) + 1, w = (i1 - i0) / 2, l = (j1 - j0) / 2, mx = Math.max(...C.map((c) => R[c])) - med;
    if (C.length <= 9 && w <= 1.5 && l <= 1.5) { // einzelne hohe Stelle weit oben auf dem Dach: Kamin
      if (C.length >= 2 && mx > 0.5 && E.g > 0.15 && j0 < nv * 0.75) out.push({ t: 2, u0: u0 + (i0 + i1) / 4, u1: 0, v0: v0 + (j0 + j1) / 4, v1: 0, h: Math.min(1.6, Math.max(0.9, mx + 0.2)), m: mx });
      continue;
    }
    if (E.g < 0.35 || w < 1.4 || l < 1 || w > 16 || C.length < (i1 - i0) * (j1 - j0) * 0.45 || mx < 0.7 || mx > 4) continue;
    // Vorderkante: unterste Reihe, die noch zu zwei Dritteln belegt ist; Höhe dort als Median. Zu den Seiten abfallend = Giebel
    let jf = j1 - 1; while (jf > j0 && C.filter((c) => ((c / nu) | 0) === jf).length < (i1 - i0) * 0.6) jf--;
    const row = (j) => { const r = []; for (let i = i0; i < i1; i++) { const q = R[j * nu + i]; r.push(isFinite(q) ? q - med : 0); } return r; };
    const fr = row(Math.max(j0, jf - 1)), n = fr.length, q = Math.max(1, Math.round(n / 4)), mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, mid = mean(fr.slice(q, n - q).length ? fr.slice(q, n - q) : fr), side = (mean(fr.slice(0, q)) + mean(fr.slice(n - q))) / 2;
    const h = Math.max(0.9, Math.min(3.6, mx)); if (E.g * l < h * 0.5) continue;
    out.push({ t: w < 7 && w > 1.9 && mid - side > 0.45 ? 0 : 1, u0: u0 + i0 / 2, u1: u0 + i1 / 2, v0: v0 + j0 / 2, v1: v0 + (jf + 1) / 2, h });
  }
  return out;
}
// Sonnenstand des Luftbilds [x, z, Steigung]: die Richtung, deren aus dem Oberflächenmodell gerechnete Schatten am besten zu dunklen
// Stellen im Bild passen. schatten(x, z, y) sagt danach, ob dort etwas die Sonne verdeckt
function sonne(P, px, dom) {
  const C = [];
  for (const [x, z] of P) { const q = px(x, z), y = dom(x, z); if (q && isFinite(y)) C.push([x, z, y, q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11]); }
  const L = C.map((c) => c[3]).sort((a, b) => a - b), gr = L[Math.floor(L.length * 0.3)]; let best = [0];
  for (let az = 90; az <= 270; az += 7.5) for (let el = 30; el <= 65; el += 5) {
    const s = [Math.sin(az * Math.PI / 180), -Math.cos(az * Math.PI / 180), Math.tan(el * Math.PI / 180)]; let a = 0, b = 0, na = 0, nb = 0;
    for (const c of C) { const v = c[3] < gr ? 1 : 0; if (schatten(dom, s, c[0], c[1], c[2])) { a += v; na++; } else { b += v; nb++; } }
    const g = a / (na + 20) - b / (nb + 20); if (g > best[0]) best = [g, s, az, el];
  }
  return best;
}
function schatten(dom, s, x, z, y) { for (let d = 1.5; d < 34; d += d < 8 ? 1 : 2) if (dom(x + s[0] * d, z + s[1] * d) > y + s[2] * d + 0.5) return true; return false; }
// Solarfelder: dunkle, bläuliche Rechtecke auf der Sonnenseite, die sich vom übrigen Dach abheben und nicht im Schatten liegen (im
// Luftbild sieht Schatten auf einem Ziegeldach genauso aus). Zellen von 0,5 m im Raster der Fläche
function solar(F, px, dom, s, Zu) {
  { const { E } = F, n = Math.hypot(E.g, 1), c = ((E.dx * s[0] + E.dz * s[1]) * E.g + s[2]) / n / Math.hypot(1, s[2]); if (E.g < 0.12 ? Math.abs(area(F.Q)) < 90 : c < 0.6) return []; }
  const { Q, E } = F, W = (a, b) => [Q[0][0] + b * E.dx - a * E.dz, Q[0][1] + b * E.dz + a * E.dx], U = Q.map((q) => -(q[0] - Q[0][0]) * E.dz + (q[1] - Q[0][1]) * E.dx), V = Q.map((q) => (q[0] - Q[0][0]) * E.dx + (q[1] - Q[0][1]) * E.dz);
  const u0 = Math.min(...U), v0 = Math.min(...V), nu = Math.ceil((Math.max(...U) - u0) / 0.5), nv = Math.ceil((Math.max(...V) - v0) / 0.5); if (nu < 5 || nv < 5 || nu > 300 || nv > 160) return [];
  const C = [], P = new Array(nu * nv).fill(null), X = new Float32Array(nu * nv); // X = Unruhe des Bilds: Module haben ein helles Raster, Ziegel nicht
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const [x, z] = W(u0 + (i + 0.5) / 2, v0 + (j + 0.5) / 2); if (!inside(x, z, Q)) continue; const q = px(x, z); if (q && !(dom(x, z) > E.h(x, z) + 1.2) && !schatten(dom, s, x, z, E.h(x, z) + 0.3)) { P[j * nu + i] = q; C.push(q); } }
  if (C.length < 30) return [];
  // je Zelle die dunklen vier Zehntel der Bildpunkte im Umkreis von 0,7 m: Die hellen Rahmen der Module zerteilen sonst das Feld
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (!P[j * nu + i]) continue; const [x, z] = W(u0 + (i + 0.5) / 2, v0 + (j + 0.5) / 2), R = []; for (let b = -3; b < 4; b++) for (let a = -3; a < 4; a++) if (a * a + b * b < 13) { const q = px(x + a * 0.2, z + b * 0.2); if (q) R.push(q); } R.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); { let m = 0, q = 0; for (const c of R) { const l = (c[0] + c[1] + c[2]) / 3; m += l; q += l * l; } m /= R.length; X[j * nu + i] = Math.sqrt(Math.max(0, q / R.length - m * m)); } const n = Math.ceil(R.length * 0.4); P[j * nu + i] = [0, 1, 2].map((k) => { let s = 0; for (let q = 0; q < n; q++) s += R[q][k]; return s / n; }); }
  const lum = (q) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, blau = (q) => (q[2] - q[0]) / (lum(q) + 12), D = P.filter((q) => q), L = C.map(lum).sort((a, b) => a - b), B = D.map(blau).sort((a, b) => a - b);
  const l80 = L[Math.floor(L.length * 0.8)], b20 = B[Math.floor(B.length * 0.2)];
  // Rand der Fläche, Gauben und Kamine sind auch unruhig
  const frei = (k) => { const a = u0 + (k % nu + 0.5) / 2, b = v0 + (((k / nu) | 0) + 0.5) / 2; for (const [i, j] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) { const [x, z] = W(a + i, b + j); if (!inside(x, z, Q)) return false; } return !Zu.some((q) => (q.t === 2 ? Math.hypot(a - q.u0, b - q.v0) < 1.3 : a > q.u0 - 0.6 && a < q.u1 + 0.6 && b > q.v0 - 0.6 && b < q.v1 + 0.6)); };
  const ok = P.map((q, i) => (q && ((X[i] > 10.5 && blau(q) > -0.055 && lum(q) < 176 && frei(i)) || (blau(q) > 0.06 && blau(q) > b20 + 0.2 && lum(q) < l80 * 0.84 && lum(q) < 125)) ? 1 : 0)), seen = new Uint8Array(nu * nv), out = [];
  for (let k = 0; k < ok.length; k++) {
    if (seen[k] || !ok[k]) continue;
    const st = [k], c = []; seen[k] = 1;
    while (st.length) { const n = st.pop(), a = n % nu, b = (n / nu) | 0; c.push(n); for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = a + e, j = b + f, m = j * nu + i; if (i >= 0 && j >= 0 && i < nu && j < nv && !seen[m] && ok[m]) { seen[m] = 1; st.push(m); } } }
    if (c.length < 16) continue; // unter 4 m²
    // Rand zurechtstutzen: Reihen und Spalten, die kaum belegt sind, zählen nicht
    const has = new Set(c); let i0 = Math.min(...c.map((n) => n % nu)), i1 = Math.max(...c.map((n) => n % nu)), j0 = Math.min(...c.map((n) => (n / nu) | 0)), j1 = Math.max(...c.map((n) => (n / nu) | 0));
    const sp = (i) => { let n = 0; for (let j = j0; j <= j1; j++) n += has.has(j * nu + i); return n / (j1 - j0 + 1); }, ze = (j) => { let n = 0; for (let i = i0; i <= i1; i++) n += has.has(j * nu + i); return n / (i1 - i0 + 1); };
    for (let r = 0; r < 12; r++) { if (i1 > i0 && sp(i0) < 0.5) i0++; if (i1 > i0 && sp(i1) < 0.5) i1--; if (j1 > j0 && ze(j0) < 0.5) j0++; if (j1 > j0 && ze(j1) < 0.5) j1--; }
    let n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) n += has.has(j * nu + i);
    const A = (i1 - i0 + 1) * (j1 - j0 + 1); if (A < 16 || n < A * 0.7 || i1 - i0 < 3 || j1 - j0 < 3) continue;
    out.push({ t: 3, u0: u0 + i0 / 2, u1: u0 + (i1 + 1) / 2, v0: v0 + j0 / 2, v1: v0 + (j1 + 1) / 2, h: 0 });
  }
  return out;
}

// Aufgaben mit höchstens n gleichzeitig abarbeiten; Fehlschläge nur melden
const lauf = async (list, fn, n) => { let at = 0; await Promise.all(Array.from({ length: n }, async () => { while (at < list.length) { const k = list[at++]; try { await fn(k); } catch (err) { console.log('  fehlt:', k, err.message.slice(0, 90)); } } })); };
const TB = 500;
// Luftbild DOP20 als Kachel von 500 m (0,2 m je Bildpunkt)
const holeBild = (k, cached, get) => { const [e, n] = k.split('_').map(Number); return cached('dopg_' + k + '.png', () => get('https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=IMAGES_DOP_20_RGB&STYLES=&CRS=EPSG:25832&FORMAT=image/png&WIDTH=2500&HEIGHT=2500&BBOX=' + [e * TB, n * TB, (e + 1) * TB, (n + 1) * TB].join(','))); };
// Gebäudeteile aus LoD2 mit Grundriss G und Dachflächen F in Kartenmetern
async function teile(R, P, { cached, get, unzip, utm32 }) {
  const parts = [];
  for (const k of R.lod2) for (const [name, read] of unzip(await cached('lod2_' + k + '.zip', () => get('https://opengeodata.lgl-bw.de/data/lod2/LoD2_32_' + k + '_2_bw.zip')))) {
    if (!/\.gml$/i.test(name)) continue;
    for (const city of read().toString('utf8').split('<core:cityObjectMember>').slice(1)) {
      const bp = city.split('<bldg:BuildingPart ');
      for (const b of bp.length > 1 ? bp.slice(1) : bp) {
        const surf = (kind) => [...b.matchAll(new RegExp('<bldg:' + kind + '[ >][\\s\\S]*?</bldg:' + kind + '>', 'g'))].flatMap((m) => [...m[0].replace(/<gml:interior>[\s\S]*?<\/gml:interior>/g, '').matchAll(/<gml:posList[^>]*>([^<]+)</g)].map((q) => {
          const v = q[1].trim().split(/\s+/).map(Number), o = []; for (let i = 0; i + 5 < v.length; i += 3) o.push([...P.xz(...utm32(v[i], v[i + 1])), v[i + 2]]); return o; // letzter Punkt = erster
        }));
        const G = surf('GroundSurface')[0], r = surf('RoofSurface').map(schlank).filter((Q) => Q.length > 2 && Math.abs(area(Q)) > 0.4); if (!G || !r.length) continue;
        const a = Math.abs(area(G)), xs = G.map((q) => q[0]), zs = G.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
        if (x1 < 0 || z1 < 0 || x0 > R.world || z0 > R.world || a < 5) continue;
        parts.push({ G, a, x0, x1, z0, z1, y0: Math.min(...G.map((q) => q[2])), F: r.map((Q) => ({ Q: area(Q) < 0 ? Q.reverse() : Q })).map((q) => ({ ...q, E: plane(q.Q) })) });
      }
    }
  }
  return parts;
}

module.exports = async function refreshForms(R, { OUT, proj, cached, get, unzip, utm32, toUtm32, decodePNG, lglQuelle }) {
  if (!R.lod2) return;
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R), N = M.buildings.length;
  // --- LoD2: Teile mit Grundriss G und Dachflächen r in Kartenmetern
  const parts = await teile(R, P, { cached, get, unzip, utm32 });
  const KA = 40, cells = new Map(), key = (x, z) => Math.floor(x / KA) * 4096 + Math.floor(z / KA);
  for (const p of parts) for (let i = Math.floor((p.x0 - 1) / KA); i <= Math.floor((p.x1 + 1) / KA); i++) for (let j = Math.floor((p.z0 - 1) / KA); j <= Math.floor((p.z1 + 1) / KA); j++) { const k = i * 4096 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  // Dachhöhe des Nachbarn an einer Stelle (-1 = dort steht keiner)
  const roofAt = (x, z, self, y) => { for (const p of cells.get(key(x, z)) || []) if (p !== self && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) for (const F of p.F) if (inside(x, z, F.Q)) return F.E.h(x, z) - y; return NaN; };
  for (const p of parts) for (const F of p.F) F.e = F.Q.map((a, i) => {
    const b = F.Q[(i + 1) % F.Q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return 3;
    const ox = (b[1] - a[1]) / L, oz = -(b[0] - a[0]) / L; let own = 0, hoch = 0, da = 0; // Ringe laufen so, dass (ox, oz) nach außen zeigt
    for (const t of [1 / 6, 1 / 2, 5 / 6]) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = a[2] + (b[2] - a[2]) * t;
      if (p.F.some((o) => o !== F && inside(x + ox * 0.12, z + oz * 0.12, o.Q) && Math.abs(o.E.h(x, z) - y) < 0.3)) { own++; continue; }
      const h = roofAt(x + ox * 0.3, z + oz * 0.3, p, y); if (isNaN(h)) continue; da++; if (h > -0.3) hoch++;
    }
    return own > 1 ? 0 : hoch > 1 ? 3 : da > 1 ? 2 : 1;
  });
  // --- Zuordnung zu den Häusern der Karte (nach dem größten gemeinsamen Grundriss)
  const HB = new Map(); M.buildings.forEach((b, i) => { const k = key(b[0], b[1]); if (!HB.has(k)) HB.set(k, []); HB.get(k).push(i); });
  const haus = new Map(), rest = [];
  for (const p of parts) {
    const near = []; for (let i = Math.floor(p.x0 / KA) - 2; i <= Math.floor(p.x1 / KA) + 2; i++) for (let j = Math.floor(p.z0 / KA) - 2; j <= Math.floor(p.z1 / KA) + 2; j++) near.push(...(HB.get(i * 4096 + j) || []));
    const st = Math.max(0.7, Math.min(2.5, Math.sqrt(p.a) / 10)), hit = new Map(); let n = 0;
    for (let x = p.x0 + st / 2; x < p.x1; x += st) for (let z = p.z0 + st / 2; z < p.z1; z += st) if (inside(x, z, p.G)) {
      n++; for (const i of near) { const b = M.buildings[i], c = Math.cos(b[4]), s = Math.sin(b[4]), dx = x - b[0], dz = z - b[1]; if (Math.abs(dx * c + dz * s) <= b[2] / 2 + 0.3 && Math.abs(-dx * s + dz * c) <= b[3] / 2 + 0.3) hit.set(i, (hit.get(i) || 0) + 1); }
    }
    const best = [...hit].sort((a, b) => b[1] - a[1] || M.buildings[a[0]][2] * M.buildings[a[0]][3] - M.buildings[b[0]][2] * M.buildings[b[0]][3])[0];
    if (best && best[1] >= n * 0.4) { if (!haus.has(best[0])) haus.set(best[0], []); haus.get(best[0]).push(p); } else rest.push(p);
  }
  for (const [i, L] of haus) if (L.reduce((s, p) => s + p.a, 0) < 0.4 * M.buildings[i][2] * M.buildings[i][3]) haus.delete(i);
  // Gebäude, die in OSM fehlen: aneinanderstoßende Teile zusammen, ab 14 m²; Rechteck längs der längsten Wand
  const gone = new Set(); M.neben = [];
  for (const p of rest) {
    if (gone.has(p)) continue; gone.add(p); const L = [p];
    for (let q = 0; q < L.length; q++) for (const o of rest) if (!gone.has(o) && o.x0 < L[q].x1 + 0.3 && o.x1 > L[q].x0 - 0.3 && o.z0 < L[q].z1 + 0.3 && o.z1 > L[q].z0 - 0.3) { gone.add(o); L.push(o); }
    if (L.reduce((s, o) => s + o.a, 0) < 14) continue;
    let best = [0, 0]; for (const o of L) o.G.forEach((a, i) => { const b = o.G[(i + 1) % o.G.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best[0]) best = [l, Math.atan2(b[1] - a[1], b[0] - a[0])]; });
    const c = Math.cos(best[1]), s = Math.sin(best[1]), all = L.flatMap((o) => o.G), A = all.map((q) => q[0] * c + q[1] * s), B = all.map((q) => -q[0] * s + q[1] * c), a0 = Math.min(...A), a1 = Math.max(...A), b0 = Math.min(...B), b1 = Math.max(...B), a = (a0 + a1) / 2, b = (b0 + b1) / 2, x = a * c - b * s, z = a * s + b * c;
    if (x < 30 || z < 30 || x > R.world - 30 || z > R.world - 30) continue;
    const y0 = Math.min(...L.map((o) => o.y0)), lo = Math.min(...L.flatMap((o) => o.F.flatMap((F) => F.Q.map((q) => q[2])))), hi = Math.max(...L.flatMap((o) => o.F.flatMap((F) => F.Q.map((q) => q[2]))));
    if (hi - y0 < 2) continue; // Stege, Brückenplatten und Mauern stehen auch im amtlichen Datensatz
    haus.set(N + M.neben.length, L); M.neben.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round((a1 - a0) * 10) / 10, Math.round((b1 - b0) * 10) / 10, Math.round(best[1] * 100) / 100, Math.round((lo - y0) * 10), Math.round((hi - lo) * 10)]);
  }
  // --- Luftbild in Kacheln von 500 m (0,2 m je Bildpunkt) und Oberflächenmodell nur dort, wo Häuser stehen
  const used = [...haus.values()].flat(), ecke = used.map((p) => toUtm32(...P.ll((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2)));
  const bild = new Map(), dk = new Map(), need = new Set(), dneed = new Set();
  for (const [e, n] of ecke) for (const a of [-25, 25]) for (const b of [-25, 25]) { need.add(Math.floor((e + a) / TB) + '_' + Math.floor((n + b) / TB)); dneed.add((Math.floor((e + a - 1000) / 2000) * 2 + 1) + '_' + Math.floor((n + b) / 2000) * 2); }
  await lauf([...need], async (k) => { bild.set(k, decodePNG(await holeBild(k, cached, get))); }, 4);
  await lauf([...dneed], async (k) => { for (const [name, read] of unzip(await cached('dom1_' + k + '.zip', () => get('https://opengeodata.lgl-bw.de/data/dom1/dom1_32_' + k + '_2_bw.zip')))) { const m = /dom1_32_(\d+_\d+)_1_bw[^/]*\.tif$/.exec(name); if (m) dk.set(m[1], tif(read())); } }, 2);
  const px = (x, z) => { const [e, n] = toUtm32(...P.ll(x, z)), i = Math.floor(e / TB), j = Math.floor(n / TB), t = bild.get(i + '_' + j); if (!t) return null; const o = ((t.h - 1 - Math.floor((n - j * TB) * 5)) * t.w + Math.floor((e - i * TB) * 5)) * t.bpp; return [t.data[o], t.data[o + 1], t.data[o + 2]]; };
  const dom = (x, z) => { const [e, n] = toUtm32(...P.ll(x, z)), i = Math.floor(e / 1000), j = Math.floor(n / 1000), t = dk.get(i + '_' + j); if (!t) return NaN; const v = t.d[(999 - Math.floor(n - j * 1000)) * 1000 + Math.floor(e - i * 1000)]; return v > 200 && v < 3000 ? v : NaN; };
  // Dachfarbe eines Teils: hellste große Fläche (Sonnenseite), mittlere Helligkeiten, ohne Solarfeld und ohne Bäume darüber
  const farbe = (p, feld) => {
    let best = null;
    for (const F of p.F) {
      const xs = F.Q.map((q) => q[0]), zs = F.Q.map((q) => q[1]), C = [], A = Math.abs(area(F.Q)), st = A > 60 ? 0.8 : 0.4, S = (feld.get(F) || []);
      for (let x = Math.min(...xs) + 0.3; x < Math.max(...xs); x += st) for (let z = Math.min(...zs) + 0.3; z < Math.max(...zs); z += st) {
        if (!inside(x, z, F.Q)) continue; const u = -(x - F.Q[0][0]) * F.E.dz + (z - F.Q[0][1]) * F.E.dx, v = (x - F.Q[0][0]) * F.E.dx + (z - F.Q[0][1]) * F.E.dz;
        if (S.some((s) => u > s.u0 - 0.5 && u < s.u1 + 0.5 && v > s.v0 - 0.5 && v < s.v1 + 0.5)) continue; const q = px(x, z); if (q) C.push([q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, q]);
      }
      if (C.length < 6) continue;
      C.sort((a, b) => a[0] - b[0]); const M2 = C.slice(Math.floor(C.length * 0.35), Math.ceil(C.length * 0.85)).map((q) => q[1]), m = [0, 1, 2].map((k) => M2.reduce((s, q) => s + q[k], 0) / M2.length), l = m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11, w = l * Math.min(1, C.length / 40);
      if (!best || w > best.w) best = { m, w };
    }
    return best ? best.m.map((q) => Math.max(1, q)) : [128, 122, 116];
  };
  // --- Sonnenstand des Luftbilds aus Punkten rund um die Häuser
  const PU = []; used.forEach((p, i) => { if (i % Math.ceil(used.length / 900)) return; for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4, q = 4 + (k * 7 + i) % 9; PU.push([(p.x0 + p.x1) / 2 + Math.cos(w) * ((p.x1 - p.x0) / 2 + q), (p.z0 + p.z1) / 2 + Math.sin(w) * ((p.z1 - p.z0) / 2 + q)]); } });
  const SO = sonne(PU, px, dom); console.log('  Sonne im Luftbild: Richtung', SO[2] + '°, Höhe', SO[3] + '°, Trennung', SO[0].toFixed(2));
  // --- Ausgabe
  let wand = {}; const wf = path.join(__dirname, 'wandfarben.json'); if (fs.existsSync(wf)) wand = JSON.parse(fs.readFileSync(wf));
  // nächster Eintrag im Umkreis von gut 2 m: Die Karten runden die Hausmitten verschieden
  const WL = Object.entries(wand).map(([k, c]) => [...k.split(',').map(Number), c]), wandBei = (la, lo) => { let b, d = 2.2; for (const q of WL) { const e = Math.hypot((q[0] - la) * 111200, (q[1] - lo) * 74400); if (e < d) { d = e; b = q[2]; } } return b; };
  const A = new Aus(), Z = [0, 0, 0, 0]; let last = 0, nF = 0, nW = 0; const ids = [...haus.keys()].sort((a, b) => a - b); A.v(ids.length);
  for (const i of ids) {
    const L = haus.get(i), b = i < N ? M.buildings[i] : M.neben[i - N], y0 = Math.min(...L.map((p) => p.y0)), [la, lo] = P.ll(b[0], b[1]), wc = wandBei(la, lo);
    A.v(i - last); last = i; if (wc) nW++; A.b3(wc); A.v(L.length);
    for (const p of L) {
      const feld = new Map(), Zu = []; p.F.forEach((F, k) => { const A2 = aufbauten(F, dom), s = solar(F, px, dom, SO[1], A2); feld.set(F, s); for (const q of s) Zu.push([k, q]); for (const q of A2) Zu.push([k, q]); });
      // höchstens zwei bzw. drei Kamine je Teil, keine zwei auf derselben Stelle beiderseits des Firsts
      const kam = [], gut = []; for (const q of Zu.filter((o) => o[1].t === 2).sort((a, b) => b[1].m - a[1].m)) { const F = p.F[q[0]], x = F.Q[0][0] + q[1].v0 * F.E.dx - q[1].u0 * F.E.dz, z = F.Q[0][1] + q[1].v0 * F.E.dz + q[1].u0 * F.E.dx; if (gut.length >= (p.a > 200 ? 3 : 2) || gut.some((g) => Math.hypot(g[0] - x, g[1] - z) < 2.6)) kam.push(q); else gut.push([x, z]); }
      for (const q of kam) Zu.splice(Zu.indexOf(q), 1);
      A.b3(farbe(p, feld)); const ix = new Map(), V = [];
      for (const F of p.F) F.i = F.Q.map((q) => { const v = [Math.round((q[0] - b[0]) * 10), Math.round((q[1] - b[1]) * 10), Math.round((q[2] - y0) * 10)], k = v.join(); if (!ix.has(k)) { ix.set(k, V.length); V.push(v); } return ix.get(k); });
      A.v(V.length); let l = [0, 0, 0]; for (const v of V) { for (let k = 0; k < 3; k++) A.s(v[k] - l[k]); l = v; }
      A.v(p.F.length); for (const F of p.F) { nF++; A.v(F.i.length); F.i.forEach((q, k) => A.v(q * 4 + F.e[k])); }
      A.v(Zu.length); for (const [k, q] of Zu) { Z[q.t]++; A.b.push(q.t); A.v(k); for (const n of ['u0', 'u1', 'v0', 'v1']) A.s(q[n] * 10); A.v(q.h * 10); }
    }
  }
  M.formen = Buffer.from(A.b).toString('base64'); lglQuelle(M); fs.writeFileSync(f, JSON.stringify(M));
  console.log('▶', R.name, '· Hausformen', ids.length, '(davon', M.neben.length, 'nicht in OSM) · Dachflächen', nF, '· Gauben', Z[0], '+', Z[1], '· Kamine', Z[2], '· Solarfelder', Z[3], '· Wandfarben', nW, '·', Math.round(M.formen.length / 1024), 'KB');
};
Object.assign(module.exports, { teile, tif, inside, lauf, holeBild });
