'use strict';
// Gelände: Höhenfeld, Abfragen, Grundstücke, Einebnen, Wald

const hIdx = (i, j) => j * HN + i;

function genTerrain(G) {
  if (CURMAP) { G.H = Float32Array.from(CURMAP.H); G.H0 = Float32Array.from(G.H); for (const op of G.levels) applyLevel(G, op, false); return; }
  const nz = makeNoise(G.seed), nz2 = makeNoise(G.seed + 77), nz3 = makeNoise(G.seed + 123), nz4 = makeNoise(G.seed + 321);
  // Grat-Rauschen: scharfe Kämme und Rinnen (ab Geländeversion 2)
  const rid = (p, q) => { const n = 1 - Math.abs(nz4.n2(p, q) * 2 - 1); return n * n; };
  const pr = mulberry32(G.seed + 5);
  const peaks = [];
  for (let k = 0; k < 9; k++) {
    peaks.push({ u: 0.08 + pr() * 0.84, v: 0.04 + pr() * 0.2, a: 180 + pr() * 300, s: 0.035 + pr() * 0.05 });
  }
  const H = new Float32Array(HN * HN);
  for (let j = 0; j < HN; j++) {
    for (let i = 0; i < HN; i++) {
      const x = i * CELL, z = j * CELL, u = x / WORLD, v = z / WORLD;
      const t = clamp((0.83 - v) / 0.72, 0, 1);
      let h = BASE_ALT + 1650 * Math.pow(t, 1.65);
      const fade = smoothstep(0, 0.3, t);
      const warp = nz.fbm(u * 2, v * 2) * 2.6;
      h += Math.sin(u * Math.PI * 2 * 2.4 + warp) * 170 * fade;
      h += (nz2.fbm(u * 5 + 3, v * 5 + 7, 5) - 0.5) * 300 * (0.12 + fade);
      h += (nz3.fbm(u * 16, v * 16, 3) - 0.5) * 45 * fade;
      for (const p of peaks) {
        const dd = (u - p.u) ** 2 + (v - p.v) ** 2;
        h += p.a * Math.exp(-dd / (2 * p.s * p.s));
      }
      if ((G.tgen || 1) >= 2) {
        const amp = Math.pow(fade, 1.3) * (0.45 + 0.55 * t);
        h += (rid(u * 7 + warp * 0.25, v * 7) * 150 + rid(u * 16 + 5, v * 16 + 3) * 50 - 95) * amp;
        h += (rid(u * 30 + 2, v * 30 + 9) * 55 - 22) * smoothstep(0.62, 0.95, t);
      }
      // Berge am Rand (nicht bebaubar)
      const ex = Math.max(0, (PLAY_MIN - x) / PLAY_MIN, (x - PLAY_MAX) / (WORLD - PLAY_MAX));
      const ez = Math.max(0, (PLAY_MIN - z) / PLAY_MIN);
      h += smoothstep(0, 1, ex) * 420 * (1 - smoothstep(0.72, 0.9, v)) + smoothstep(0, 1, ez) * 300;
      // Talboden
      const flat = smoothstep(0.66, 0.845, v) * (1 - smoothstep(0.2, 1, ex) * 0.6);
      h = lerp(h, BASE_ALT + (nz.n2(u * 14, v * 14) - 0.5) * 8, flat);
      // Seebecken
      const ld = Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.25);
      if (ld < LAKE.r + 60) h = lerp(h, BASE_ALT - 7, 1 - smoothstep(LAKE.r - 30, LAKE.r + 60, ld));
      H[hIdx(i, j)] = h;
    }
  }
  G.H = H;
  G.H0 = Float32Array.from(H); // natürliches Gelände ohne Einebnungen (Böschungen an Gebäuden, scene.js)
  for (const op of G.levels) applyLevel(G, op, false);
}

function th(G, x, z) {
  const fx = clamp(x / CELL, 0, HN - 1.0001), fz = clamp(z / CELL, 0, HN - 1.0001);
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = hIdx(i, j);
  const H = G.H, a = H[k], b = H[k + 1], c = H[k + HN], d = H[k + HN + 1];
  let h = (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  // Felswand im Feld (wie cliffAdd, hier eingebaut: th läuft sehr oft)
  const C = CURMAP !== null ? CURMAP.cl : undefined;
  if (C !== undefined) {
    const o = C.cell[j * C.nc + i];
    if (o !== -1 && (o === -3 || Maps.cliffSide(C, x, z) < 0)) { const D = C.D; h += (D[k] * (1 - tx) + D[k + 1] * tx) * (1 - tz) + (D[k + HN] * (1 - tx) + D[k + HN + 1] * tx) * tz; }
  }
  return h;
}
// Höhe im Raster ohne Felswände (bilinear)
function thRaw(G, x, z) {
  const fx = clamp(x / CELL, 0, HN - 1.0001), fz = clamp(z / CELL, 0, HN - 1.0001);
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
  const H = G.H, a = H[hIdx(i, j)], b = H[hIdx(i + 1, j)], c = H[hIdx(i, j + 1)], d = H[hIdx(i + 1, j + 1)];
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}
// Höhe ohne Felswände, bitgenau wie th() vor ihnen: abgetragene Rasterpunkte nehmen ihren Wert vor dem Abtrag (plus
// Einebnungen seither), sonst das Raster – gleiche Rechnung, gleiche Rundung (Baumliste, siehe genTreesReal)
function thNat(G, x, z) {
  const C = CURMAP && CURMAP.cl; if (!C) return thRaw(G, x, z);
  const fx = clamp(x / CELL, 0, HN - 1.0001), fz = clamp(z / CELL, 0, HN - 1.0001);
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, H = G.H, D = C.D, Hn = CURMAP.Hnat, Hc = CURMAP.H;
  const v = (k) => (D[k] ? Hn[k] + (H[k] - Hc[k]) : H[k]);
  const a = v(hIdx(i, j)), b = v(hIdx(i + 1, j)), c = v(hIdx(i, j + 1)), d = v(hIdx(i + 1, j + 1));
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}
// Felswände (Maps.cliffPrep): bergseitig der Linie die dort abgetragenen Meter wieder dazu, talseitig 0. So springt die
// Höhe genau an der Wand vom natürlichen Gelände oben auf das abgetragene unten. all: ohne Seitentest (natürliches Gelände)
function cliffAdd(x, z, all) {
  const C = CURMAP && CURMAP.cl; if (!C) return 0;
  const fx = clamp(x / C.cs, 0, HN - 1.0001), fz = clamp(z / C.cs, 0, HN - 1.0001), i = Math.floor(fx), j = Math.floor(fz), c = C.cell[j * C.nc + i];
  if (all ? c === -1 && !C.D[j * HN + i] && !C.D[j * HN + i + 1] && !C.D[(j + 1) * HN + i] && !C.D[(j + 1) * HN + i + 1] : c === -1 || (c >= 0 && Maps.cliffSide(C, x, z) >= 0)) return 0;
  const D = C.D, tx = fx - i, tz = fz - j, k = j * HN + i;
  return (D[k] * (1 - tx) + D[k + 1] * tx) * (1 - tz) + (D[k + HN] * (1 - tx) + D[k + HN + 1] * tx) * tz;
}
// Bodenhöhe eines Gebäudes: Höhe seiner Einebnung (neue Gebäude tragen nur ab, dort liegt das Gelände talseitig tiefer)
function buildingGround(G, b) {
  for (let i = G.levels.length - 1; i >= 0; i--) { const o = G.levels[i]; if (o.cut && Math.abs(o.x - b.x) < 0.05 && Math.abs(o.z - b.z) < 0.05) return o.h; }
  return th(G, b.x, b.z);
}
// natürliche Geländehöhe vor allen Einebnungen (ohne H0: wie th); H: anderes Bezugsraster (scene.js cutBase)
function th0(G, x, z, H = G.H0) {
  if (!H) return th(G, x, z);
  const fx = clamp(x / CELL, 0, HN - 1.0001), fz = clamp(z / CELL, 0, HN - 1.0001);
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
  const a = H[hIdx(i, j)], b = H[hIdx(i + 1, j)], c = H[hIdx(i, j + 1)], d = H[hIdx(i + 1, j + 1)];
  const h = (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  return CURMAP && CURMAP.cl ? h + cliffAdd(x, z) : h;
}
function tgrad(G, x, z) {
  const e = CELL * 0.8;
  return [(th(G, x + e, z) - th(G, x - e, z)) / (2 * e), (th(G, x, z + e) - th(G, x, z - e)) / (2 * e)];
}
function tslope(G, x, z) { const [a, b] = tgrad(G, x, z); return Math.hypot(a, b); }

const inPlay = (x, z) => x >= PLAY_MIN && x < PLAY_MAX && z >= PLAY_MIN && z < PLAY_MAX;
function parcelOf(x, z) {
  if (!inPlay(x, z)) return -1;
  return Math.floor((z - PLAY_MIN) / PARCEL) * PARCELS + Math.floor((x - PLAY_MIN) / PARCEL);
}
function isOwned(G, x, z) { const p = parcelOf(x, z); return p >= 0 && !!G.owned[p]; }
// Preis eines Grundstücks; mit G steigt er mit jedem schon gekauften Grundstück (extra: weitere geplante Käufe)
function parcelPrice(p, G, extra = 0) {
  const base = parcelBase(p);
  if (!G || isSandbox(G)) return base;
  const bought = Math.max(0, G.owned.filter(Boolean).length - (G.startOwned || 0)) + extra;
  return Math.round(base * Math.min(LAND_MAX, Math.pow(LAND_GROWTH, bought)) / 1000) * 1000;
}
function parcelBase(p) {
  const px = p % PARCELS, pz = Math.floor(p / PARCELS);
  if (CURMAP) {
    // echte Karte: Preis nach Fläche und Höhe über dem Ort (Berggelände ist begehrter)
    const r = parcelRect(p), H = CURMAP.Hnat || CURMAP.H, n = CURMAP.hn; let s = 0, c = 0; // ohne Abtrag vor Felswänden
    for (let z = r.z0; z < r.z1; z += PARCEL / 6) for (let x = r.x0; x < r.x1; x += PARCEL / 6) { s += H[Math.round(z / CELL) * n + Math.round(x / CELL)]; c++; }
    const rel = Math.max(0, s / c - BASE_ALT);
    return Math.round((40000 + rel * 120 + (PARCEL / 1000) ** 2 * 30000) / 1000) * 1000;
  }
  return 60000 + (PARCELS - 1 - pz) * 35000 + Math.abs(px - 2) * 15000;
}
function parcelRect(p) {
  const px = p % PARCELS, pz = Math.floor(p / PARCELS);
  return { x0: PLAY_MIN + px * PARCEL, z0: PLAY_MIN + pz * PARCEL, x1: PLAY_MIN + (px + 1) * PARCEL, z1: PLAY_MIN + (pz + 1) * PARCEL };
}
function inValley(G, x, z) {
  if (CURMAP) return inPlay(x, z) && !!Maps.valleyAt(CURMAP, x, z);
  return inPlay(x, z) && z > VALLEY_Z && th(G, x, z) < BASE_ALT + 40;
}
// Bergbach: als Linie eingetragener Fluss, der an keinem Ort vorbeifließt, außerhalb des Talbodens und über dem Ort. Im Winter
// zugeschneit; Pisten und andere Wege dürfen ihn queren (Gebäude und Liftstationen nicht)
function mountainStream(x, z) {
  const M = CURMAP;
  return !!M && !!M.flow && Maps.maskAt(M, M.flow, x, z) === 2 && !Maps.maskAt(M, M.lakes, x, z) && Maps.streamUp(M, x, z);
}
// Wasser, das Wege sperrt: Seen und Flüsse im Tal (null = frei, sonst die Meldung)
function waterBlocksPath(x, z) {
  if (!inLake(x, z) || mountainStream(x, z)) return null;
  return CURMAP && !Maps.maskAt(CURMAP, CURMAP.lakes, x, z) ? 'Nicht über den Fluss im Tal.' : 'Nicht über den See.';
}
// echte Karten: Seen und Flüsse sperren statt des Bergsees
function inLake(x, z, pad = 0) {
  if (CURMAP) return !!Maps.maskAt(CURMAP, CURMAP.water, x, z) || (pad > 0 && (Maps.maskAt(CURMAP, CURMAP.water, x + pad, z) || Maps.maskAt(CURMAP, CURMAP.water, x - pad, z) || Maps.maskAt(CURMAP, CURMAP.water, x, z + pad) || Maps.maskAt(CURMAP, CURMAP.water, x, z - pad)));
  return Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.25) < LAKE.r + 15 + pad;
}
// echte Karten: bestehende Häuser und Straßen sperren
function inVillage(x, z) {
  if (CURMAP) return Maps.onRoad(CURMAP, x, z, 3);
  return Math.hypot(x - VILLAGE.x, (z - VILLAGE.z) * 1.4) < 190;
}

// Gelände unter einem Rechteck einebnen (op: x, z, w, d, rot, pad, h)
// Berührt eines der vier Geländefelder um den Rasterpunkt (x, z) das gedrehte Rechteck op? (Trennachsen-Test:
// Quadrat ±CELL um den Punkt gegen das Rechteck)
function cellTouchesRect(x, z, op, c, s) {
  const dx = x - op.x, dz = z - op.z, hw = op.w / 2, hd = op.d / 2;
  // Achsen der Welt: Ausdehnung des Rechtecks
  const ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd;
  if (Math.abs(dx) > CELL + ex || Math.abs(dz) > CELL + ez) return false;
  // Achsen des Rechtecks: Ausdehnung des Quadrats
  const q = CELL * (Math.abs(c) + Math.abs(s)), lx = dx * c + dz * s, lz = -dx * s + dz * c;
  return Math.abs(lx) <= hw + q && Math.abs(lz) <= hd + q;
}
function applyLevel(G, op, compute = true) {
  const c = Math.cos(op.rot), s = Math.sin(op.rot);
  const pad = op.pad ?? 10;
  const R = Math.hypot(op.w, op.d) / 2 + pad + CELL * 1.5;
  if (compute && op.h === undefined) {
    let sum = 0, n = 0;
    for (let a = -0.5; a <= 0.5; a += 0.25) for (let b = -0.5; b <= 0.5; b += 0.25) {
      const lx = a * op.w, lz = b * op.d;
      sum += th(G, op.x + lx * c - lz * s, op.z + lx * s + lz * c); n++;
    }
    op.h = sum / n;
  }
  const i0 = Math.max(0, Math.floor((op.x - R) / CELL)), i1 = Math.min(HN - 1, Math.ceil((op.x + R) / CELL));
  const j0 = Math.max(0, Math.floor((op.z - R) / CELL)), j1 = Math.min(HN - 1, Math.ceil((op.z + R) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const dx = i * CELL - op.x, dz = j * CELL - op.z;
    const lx = dx * c + dz * s, lz = -dx * s + dz * c;
    const ox = Math.max(0, Math.abs(lx) - op.w / 2), oz = Math.max(0, Math.abs(lz) - op.d / 2);
    const out = Math.hypot(ox, oz);
    // Ganz eben wird jeder Rasterpunkt, dessen Geländefelder die Grundfläche berühren: sonst schneidet ein Gelände-
    // dreieck zwischen einem eingeebneten Punkt innen und einem höheren Punkt außen schräg durch flache Anlagen
    // (Parkplatz am Hang halb im Berg). Dahinter weicher Übergang.
    const touch = out <= 0 || cellTouchesRect(i * CELL, j * CELL, op, c, s);
    const w = touch ? 1 : 1 - smoothstep(0, pad + CELL * 0.6, Math.max(0, out - CELL));
    if (w <= 0) continue;
    const k = hIdx(i, j);
    // Gebäude (op.cut): nur abtragen, nie aufschütten – Plateau, Aufschüttung und Böschung zeichnet scene.js (cutFor)
    G.H[k] = op.cut ? Math.min(G.H[k], lerp(G.H[k], op.h, w)) : lerp(G.H[k], op.h, w);
  }
  return { i0, i1, j0, j1 };
}

// Wald erzeugen: x, z, Größe, Variante je Baum
// echte Karte: Wald aus OpenStreetMap, einzelne Bäume daneben, Baumgrenze je nach Höhe
function genTreesReal(G, r, nz2) {
  const M = CURMAP, S = WORLD > 10000 ? 25 : 22, n = Math.floor(WORLD / S), out = [];
  // Höhe und Neigung ohne Felswände (wie vor ihnen): Die Baumliste bleibt gleich, gefällte Bäume in Spielständen (Index) stimmen
  const C = M.cl, hN = (x, z) => thNat(G, x, z), e = CELL * 0.8;
  const slope = C ? (x, z) => Math.hypot((hN(x + e, z) - hN(x - e, z)) / (2 * e), (hN(x, z + e) - hN(x, z - e)) / (2 * e)) : (x, z) => tslope(G, x, z);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.15 + r() * 0.7) * S, z = (j + 0.15 + r() * 0.7) * S;
    const h = C ? hN(x, z) : th(G, x, z), line = 1950 + (nz2.n2(x / 900, z / 900) - 0.5) * 260;
    if (h > line) continue;
    if (Maps.maskAt(M, M.water, x, z) || Maps.maskAt(M, M.built, x, z) || Maps.onRoad(M, x, z, 3) || Maps.maskAt(M, M.rock, x, z)) continue;
    const near = clamp((line - h) / 140, 0, 1);
    const p = (Maps.maskAt(M, M.forest, x, z) ? 0.86 : 0.018) * near;
    if (r() > p || slope(x, z) > 1.1) continue;
    out.push(x, z, 0.7 + r() * 0.6 * (0.6 + near * 0.4), Math.floor(r() * 4));
  }
  finishTrees(G, out);
  // direkt vor einer Felswand stünden Bäume in der Wand
  if (C) for (let k = 0; k < G.treeCount; k++) { const sd = Maps.cliffSide(C, G.trees[k * 4], G.trees[k * 4 + 1]); if (sd >= 0 && sd < 7 && cliffAdd(G.trees[k * 4], G.trees[k * 4 + 1], true) > 3) G.treeAlive[k] = 0; }
}
function genTrees(G) {
  const nz = makeNoise(G.seed + 300), nz2 = makeNoise(G.seed + 301);
  const r = mulberry32(G.seed + 302);
  const v2 = (G.tgen || 1) >= 2;
  if (CURMAP) return genTreesReal(G, r, nz2);
  const S = v2 ? 18 : 24; // ab Geländeversion 2: dichtere Bestände mit Lichtungen
  const n = Math.floor(WORLD / S);
  const out = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.15 + r() * 0.7) * S, z = (j + 0.15 + r() * 0.7) * S;
    const u = x / WORLD, v = z / WORLD;
    const h = th(G, x, z);
    const line = 1960 + (nz2.n2(u * 9, v * 9) - 0.5) * 220;
    if (h > line) continue;
    const sl = tslope(G, x, z);
    if (sl > 0.95) continue;
    if (inVillage(x, z) || inLake(x, z, 8) || Math.abs(x - VILLAGE.x) < 18 && z > VILLAGE.z) continue;
    let dens = nz.fbm(u * 7 + 11, v * 7 + 3, 4);
    if (z > VALLEY_Z + 300) dens -= 0.1;
    const near = clamp((line - h) / 140, 0, 1);
    let p = clamp((dens - 0.36) * 3.4, 0, 1) * near;
    if (v2) p = clamp((dens - 0.4) * 4.5, 0, 1) * near * smoothstep(0.28, 0.42, nz2.fbm(u * 34 + 7, v * 34 + 1, 2));
    if (r() > p) continue;
    out.push(x, z, 0.7 + r() * 0.6 * (0.6 + near * 0.4), Math.floor(r() * 4));
  }
  return finishTrees(G, out);
}
function finishTrees(G, out) {
  G.trees = new Float32Array(out);
  G.treeCount = out.length / 4;
  G.treeAlive = new Uint8Array(G.treeCount).fill(1);
  // Räumliches Raster für schnelle Suche
  const CS = 64, cn = Math.ceil(WORLD / CS);
  G.treeGrid = { CS, cn, cells: Array.from({ length: cn * cn }, () => []) };
  for (let k = 0; k < G.treeCount; k++) {
    const ci = Math.min(cn - 1, Math.floor(G.trees[k * 4] / CS)), cj = Math.min(cn - 1, Math.floor(G.trees[k * 4 + 1] / CS));
    G.treeGrid.cells[cj * cn + ci].push(k);
  }
}
// Bäume in der Nähe (Rückgabe: Indizes)
function treesNear(G, x, z, r) {
  const g = G.treeGrid, out = [];
  const i0 = Math.max(0, Math.floor((x - r) / g.CS)), i1 = Math.min(g.cn - 1, Math.floor((x + r) / g.CS));
  const j0 = Math.max(0, Math.floor((z - r) / g.CS)), j1 = Math.min(g.cn - 1, Math.floor((z + r) / g.CS));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const k of g.cells[j * g.cn + i]) {
    if (!G.treeAlive[k]) continue;
    if (Math.hypot(G.trees[k * 4] - x, G.trees[k * 4 + 1] - z) <= r) out.push(k);
  }
  return out;
}
// Bäume in gedrehtem Rechteck
function treesInRect(G, x, z, w, d, rot, pad = 3) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return treesNear(G, x, z, Math.hypot(w, d) / 2 + pad).filter((k) => {
    const dx = G.trees[k * 4] - x, dz = G.trees[k * 4 + 1] - z;
    const lx = dx * c + dz * s, lz = -dx * s + dz * c;
    return Math.abs(lx) <= w / 2 + pad && Math.abs(lz) <= d / 2 + pad;
  });
}
