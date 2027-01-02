'use strict';
// Gelände: Höhenfeld, Abfragen, Grundstücke, Einebnen, Wald

const hIdx = (i, j) => j * HN + i;

function genTerrain(G) {
  if (CURMAP) { G.H = Float32Array.from(CURMAP.H); G.H0 = Float32Array.from(G.H); felsSync(G); for (const op of G.levels) applyLevel(G, op, false); return; }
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
  // Fels nach dem Geländemodell (Maps.felsPrep)
  const F = G.fels;
  if (F) { const q = j * F.nc + i; if (F.cell[q] !== -1) return h + felsRes(F, q, tx, tz); }
  // Felswand im Feld (wie cliffAdd, hier eingebaut: th läuft sehr oft)
  const C = CURMAP !== null ? CURMAP.cl : undefined;
  if (C !== undefined) {
    const o = C.cell[j * C.nc + i];
    if (o !== -1 && (o === -3 || Maps.cliffSide(C, x, z) < 0)) { const D = C.D; h += (D[k] * (1 - tx) + D[k + 1] * tx) * (1 - tz) + (D[k + HN] * (1 - tx) + D[k + HN + 1] * tx) * tz; }
  }
  return h;
}
// Abweichung des echten Geländes vom Raster im Feld q an der Stelle tx, tz (0…1), bilinear zwischen den feinen Punkten
function felsRes(F, q, tx, tz) {
  const r = F.r[q], u = tx * r, w = tz * r, a = Math.min(r - 1, Math.floor(u)), b = Math.min(r - 1, Math.floor(w)), x = u - a, y = w - b, o = F.cell[q] + b * (r + 1) + a, v = F.v;
  return (v[o] * (1 - x) + v[o + 1] * x) * (1 - y) + (v[o + r + 1] * (1 - x) + v[o + r + 2] * x) * y;
}
// dasselbe an der Stelle (x, z) der Karte, 0 ohne Fels
function felsAbw(F, x, z) {
  const fx = x / F.cs, fz = z / F.cs, i = Math.min(F.nc - 1, Math.max(0, Math.floor(fx))), j = Math.min(F.nc - 1, Math.max(0, Math.floor(fz))), q = j * F.nc + i;
  return F.cell[q] === -1 ? 0 : felsRes(F, q, fx - i, fz - j);
}
// am Rand zu einem gröber aufgelösten Nachbarfeld auf dessen Punkte zwingen (kein Spalt)
function felsEdge(F, k) {
  const { nc, r, cell, v } = F, n = r[k];
  for (const [d, at] of [[-1, (t) => t * (n + 1)], [1, (t) => t * (n + 1) + n], [-nc, (t) => t], [nc, (t) => n * (n + 1) + t]]) {
    const m = r[k + d]; if (!m || m >= n) continue;
    const s = n / m, o = cell[k]; for (let t = 0; t < n; t++) if (t % s) { const a = t - t % s; v[o + at(t)] = v[o + at(a)] + (v[o + at(a + s)] - v[o + at(a)]) * (t % s) / s; }
  }
}
// Pisten, Wege, Gebäude und Stationen im Fels: Dort ist das Gelände hergerichtet, die Felskonturen laufen bis zum Rand auf 0 aus
// (Weg: halbe Breite + 4 m, Gebäude: Grundfläche + Rand; dahinter am Fels FELS_AUS[0] m Übergang, im Tal am Fluss FELS_AUS[1]). So behalten auch die Pisten älterer
// Spielstände ihr Profil. Außerhalb davon macht das feine Gelände auch rückgängig, was das Einebnen an den groben Rasterpunkten
// rundum verändert hat (dH = G.H0 − G.H): Der Hang neben einer Hütte bleibt der echte, ein Böschungsnetz (S3.cutFor) braucht es
// hier nicht. G.fels ist die Karte selbst oder, wo etwas gebaut ist, eine Kopie; nichts davon wird gespeichert.
const FELS_AUS = [22, 70];
function felsSync(G) {
  const M = CURMAP && CURMAP.fels; if (!M) { G.fels = null; return; }
  let sig = G.levels.length; for (const o of G.levels) sig = (sig * 31 + o.x * 7 + o.z) % 1e9;
  for (const p of G.paths || []) { sig = (sig * 31 + p.pts.length + p.width) % 1e9; for (const c of p.ctrl) sig = (sig * 31 + c[0] * 7 + c[1]) % 1e9; }
  if (G.fels && G.felsSig === sig) return;
  G.felsSig = sig;
  // Felder und was in ihnen wirkt
  const { nc, cs } = M, hit = new Map(), add = (x0, x1, z0, z1, o) => {
    for (let j = Math.max(0, Math.floor(z0 / cs)); j <= Math.min(nc - 1, Math.floor(z1 / cs)); j++) for (let i = Math.max(0, Math.floor(x0 / cs)); i <= Math.min(nc - 1, Math.floor(x1 / cs)); i++) { const k = j * nc + i; if (M.cell[k] === -1) continue; const l = hit.get(k); if (l) l.push(o); else hit.set(k, [o]); }
  };
  for (const o of G.levels) { const p = o.pad ?? 10, R = Math.hypot(o.w, o.d) / 2 + p + Math.max(FELS_AUS[1], CELL * 2.5); add(o.x - R, o.x + R, o.z - R, o.z + R, [o.x, o.z, Math.cos(o.rot), Math.sin(o.rot), o.w / 2, o.d / 2, p]); }
  for (const p of G.paths || []) for (let k = 0; k < p.pts.length - 1; k++) {
    const a = p.pts[k], b = p.pts[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, w = p.width / 2 + 4, R = w + FELS_AUS[1];
    add(Math.min(a.x, b.x) - R, Math.max(a.x, b.x) + R, Math.min(a.z, b.z) - R, Math.max(a.z, b.z) + R, [(a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / L, (b.z - a.z) / L, L / 2, 0, w]);
  }
  if (!hit.size) { G.fels = M; return; }
  const F = (G.fels = { ...M, v: Float32Array.from(M.v), mask: new Map() });
  for (const [k, l] of hit) {
    const r = M.r[k], i = k % nc, j = (k - i) / nc, g = j * HN + i; let o = M.cell[k], sum = 0;
    const dH = [g, g + 1, g + HN, g + HN + 1].map((q) => (M.sag[q] > 0 && G.H0 ? Math.max(-1, G.H0[q] - G.H[q]) : 0)), lift = dH.some((q) => q !== 0); // am Rand 0: dort liegt das grobe Netz
    // Übergang je Rasterecke: am Fels kurz (die Wände sollen stehen bleiben), sonst lang (sonst stünde die Piste im Tal auf einem Damm)
    const E = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => { const c = (j + b) * nc + i + a; return M.cl[c] > 2 || M.cl[c - 1] > 2 || M.cl[c - nc] > 2 || M.cl[c - nc - 1] > 2 ? FELS_AUS[0] : FELS_AUS[1]; });
    for (let b = 0; b <= r; b++) for (let a = 0; a <= r; a++, o++) {
      const x = (i + a / r) * cs, z = (j + b / r) * cs, aus = (E[0] * (1 - a / r) + E[1] * a / r) * (1 - b / r) + (E[2] * (1 - a / r) + E[3] * a / r) * b / r; let w = 1;
      for (const [cx, cz, c, s, hw, hd, pad] of l) {
        const dx = x - cx, dz = z - cz, ox = Math.abs(dx * c + dz * s) - hw, oz = Math.abs(-dx * s + dz * c) - hd;
        if (ox > pad + aus || oz > pad + aus) continue;
        w = Math.min(w, smoothstep(pad, pad + aus, Math.hypot(Math.max(0, ox), Math.max(0, oz)))); if (w === 0) break;
      }
      if (lift) { const u = a / r, t = b / r; F.v[o] += (dH[0] * (1 - u) + dH[1] * u) * (1 - t) + (dH[2] * (1 - u) + dH[3] * u) * t; }
      F.v[o] *= w; sum += w * (1 + (a * 7 + b * 13) % 11);
    }
    F.mask.set(k, sum);
  }
  for (const k of hit.keys()) for (const d of [0, -1, 1, -nc, nc]) if (F.r[k + d]) felsEdge(F, k + d);
}
// Neigung des Felsens am Ort (0 außerhalb): echtes Gelände der Karte über 4 m, ohne die Bauten des Spielers
function felsSteil(x, z) {
  const M = CURMAP, F = M && M.fels; if (!F) return 0;
  const c = F.cell[Math.floor(z / F.cs) * F.nc + Math.floor(x / F.cs)]; if (c === undefined || c === -1) return 0;
  return Math.hypot(felsKarte(M, F, x + 2, z) - felsKarte(M, F, x - 2, z), felsKarte(M, F, x, z + 2) - felsKarte(M, F, x, z - 2)) / 4;
}
function felsKarte(M, F, x, z) { // Höhe der Karte mit Fels, ohne die Bauten des Spielers
  const fx = clamp(x / F.cs, 0, F.nc - 0.001), fz = clamp(z / F.cs, 0, F.nc - 0.001), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * M.hn + i, H = M.H, q = j * F.nc + i;
  return (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + M.hn] * (1 - tx) + H[k + M.hn + 1] * tx) * tz + (F.cell[q] === -1 ? 0 : felsRes(F, q, tx, tz));
}
// Höhe für Wege: im Fels das Raster (der Weg wird hergerichtet, felsSync), sonst th
function thWeg(G, x, z) { return G.fels ? thRaw(G, x, z) : th(G, x, z); }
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
  const F = CURMAP && CURMAP.fels, q = F ? j * F.nc + i : 0; // das echte Gelände der Karte, ohne Bauten
  if (F && F.cell[q] !== -1) return h + felsRes(F, q, tx, tz);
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
  const dx = x - LAKE.x, dz = (z - LAKE.z) * 1.25, R = LAKE.r + 15 + pad;
  return dx < R && dx > -R && dz < R && dz > -R && Math.hypot(dx, dz) < R; // zuerst das Rechteck: beim Aufbau millionenfach gefragt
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
// umschließende Rechtecke der Schneisen und Halden [x0, x1, z0, z1]
const _waldBox = {};
function waldFreiBox(id) {
  if (_waldBox[id]) return _waldBox[id];
  const box = (P, w) => { const X = P.filter((_, i) => i % 2 === 0), Z = P.filter((_, i) => i % 2); return [Math.min(...X) - w, Math.max(...X) + w, Math.min(...Z) - w, Math.max(...Z) + w]; };
  return _waldBox[id] = (SCHNEISEN[id] || []).map(([w, ...P]) => box(P, w)).concat((HALDEN[id] || []).map((P) => box(P, 0)));
}
// echte Skischneise oder Schutthalde: dort steht kein Baum
function waldFrei(id, x, z) {
  let nah = false; for (const b of waldFreiBox(id)) if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) { nah = true; break; }
  if (!nah) return false;
  for (const [w, ...P] of SCHNEISEN[id] || []) for (let i = 0; i + 3 < P.length; i += 2) {
    const dx = P[i + 2] - P[i], dz = P[i + 3] - P[i + 1], t = clamp(((x - P[i]) * dx + (z - P[i + 1]) * dz) / (dx * dx + dz * dz), 0, 1);
    if (Math.hypot(x - P[i] - dx * t, z - P[i + 1] - dz * t) < w) return true;
  }
  for (const P of HALDEN[id] || []) {
    let drin = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if (P[i + 1] > z !== P[j + 1] > z && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) drin = !drin;
    if (drin) return true;
  }
  return false;
}
function genTreesReal(G, r, nz2) {
  const M = CURMAP, S = WORLD > 10000 ? 25 : 22, n = Math.floor(WORLD / S), out = [];
  // Höhe und Neigung ohne Felswände (wie vor ihnen): Die Baumliste bleibt gleich, gefällte Bäume in Spielständen (Index) stimmen
  const C = M.cl || M.fels, hN = (x, z) => thNat(G, x, z), e = CELL * 0.8;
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
  // mitten auf einem Feldweg steht kein Baum (die Liste selbst bleibt gleich, von den Straßen hält sie schon Abstand)
  for (let k = 0; k < G.treeCount; k++) if (Maps.onTrack(M, G.trees[k * 4], G.trees[k * 4 + 1], 0.9)) G.treeAlive[k] = 0;
  if (M.boden) { // auch nicht auf dem echten Asphalt; nach Kacheln geordnet, damit jede nur einmal gelesen wird
    const L = [], B = M.boden, n = ORT.grob, K = new Map(), hart = (k) => k === 1 || k === 7 || k === 9;
    for (let k = 0; k < G.treeCount; k++) if (G.treeAlive[k]) { const t = Math.floor(G.trees[k * 4 + 1] / 128) * 256 + Math.floor(G.trees[k * 4] / 128); if (B.fein.has(t)) L.push(t * 1048576 + k); }
    L.sort((a, b) => a - b);
    for (const q of L) { // Vorauswahl mit der groben Fassung (4 m): Asphalt im eigenen oder einem Nachbarfeld
      const k = q % 1048576, t = (q - k) / 1048576, x = G.trees[k * 4], z = G.trees[k * 4 + 1]; let g = K.get(t); if (!g) { g = Maps.bodenKachel(B.D, B.grob.get(t), n, new Uint8Array(n * n)); K.set(t, g); }
      const ci = Math.floor((x % 128) / 4), cj = Math.floor((z % 128) / 4); let da = false;
      for (let b = cj - 1; b <= cj + 1; b++) for (let a = ci - 1; a <= ci + 1; a++) if (a < 0 || b < 0 || a >= n || b >= n || hart(g[b * n + a])) da = true;
      if (!da && Maps.unterBruecke(M, x, z)) da = true;
      if (da && Maps.aufAsphalt(M, x, z)) G.treeAlive[k] = 0;
    }
  }
  // direkt vor einer Felswand stünden Bäume in der Wand
  if (waldFreiBox(M.id).length) for (let k = 0; k < G.treeCount; k++) if (waldFrei(M.id, G.trees[k * 4], G.trees[k * 4 + 1])) G.treeAlive[k] = 0;
  if (M.fels) { for (let k = 0; k < G.treeCount; k++) if (felsSteil(G.trees[k * 4], G.trees[k * 4 + 1]) > FELS_KAHL) G.treeAlive[k] = 0; } // auf Fels steht kein Baum
  else if (C) for (let k = 0; k < G.treeCount; k++) { const sd = Maps.cliffSide(C, G.trees[k * 4], G.trees[k * 4 + 1]); if (sd >= 0 && sd < 7 && cliffAdd(G.trees[k * 4], G.trees[k * 4 + 1], true) > 3) G.treeAlive[k] = 0; }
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
