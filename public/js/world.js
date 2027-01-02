'use strict';
// Spielstand und Bauen ohne Raster

function newToday() {
  return {
    tickets: 0, gastro: 0, hotel: 0, service: 0, night: 0, parking: 0, rodel: 0, tour: 0, loipe: 0, schlitten: 0, land: 0, reward: 0, spa: 0, zip: 0,
    costLift: 0, costMaint: 0, costStaff: 0, costSnow: 0, costGroom: 0, costInterest: 0, costLight: 0, costEvents: 0, costVillage: 0, costGoods: 0,
    build: 0, guests: 0, satSum: 0, satN: 0, stranded: 0, falls: 0, waitSum: 0, waitN: 0, freeRuns: 0, tourers: 0, xc: 0, rodler: 0,
    cmp: { hard: 0, hunger: 0, queue: 0, bumpy: 0, price: 0, snow: 0, stuck: 0, cold: 0, boring: 0, crowd: 0, free: 0, apres: 0, help: 0 },
    cmpN: {}, // betroffene Gäste je Beschwerde (gripe in sim.js)
  };
}

// opt: { map: aufbereitete Karte (Maps.load) oder null für das fiktive Gebiet, feeders: Zubringerlifte aus dem Ort }
function newGame(mode, seed, opt) {
  opt = opt || {};
  setWorld(opt.map || null);
  seed = seed || (Math.random() * 1e9) | 0;
  const G = {
    v: 2, tgen: 2, mode, seed, levels: [], treePlanted: [], treeCut: [],
    owned: new Array(PARCELS * PARCELS).fill(mode === 'sandbox'), startOwned: 0,
    paths: [], lifts: [], buildings: [], decor: [], nextId: 1,
    money: mode === 'sandbox' ? Infinity : 300000, loan: 0, price: 39,
    year: 1, season: 'winter', day: 0, time: 495, speed: 1,
    weather: 'sonne', temp: -5, wind: 8, snowBase: 25, newSnow: 0, avalancheRisk: 0,
    reputation: 0.5, record: 0, today: newToday(), history: [], seasonLog: [], goalsDone: [], log: [],
    eventsHeld: 0, eventCool: {}, nextEvent: null, activeEvent: null,
    nightLifts: 0, plan: null, tutorial: mode === 'karriere' ? 0 : -1,
    water: 0, village: newVillage(),
    prestige: 0, seals: [], tasks: [], rival: null, trend: null, warm: 0,
    goalsPaid: [], medals: {}, stats: newStats(), wish: null,
    liftColor: null, liftStyle: 0, razed: [],
  };
  G.map = CURMAP ? CURMAP.id : null;
  if (mode !== 'sandbox' && !CURMAP) { G.owned[parcelIdx(2, 4)] = true; G.owned[parcelIdx(2, 3)] = true; G.owned[parcelIdx(1, 4)] = true; }
  genTerrain(G);
  if (mode !== 'sandbox' && CURMAP) startParcels(G);
  genTrees(G);
  genVillage(G);
  G.decorLevels = G.levels.length;
  G.byId = new Map();
  if (CURMAP && opt.feeders) addFeeders(G);
  // echte Orte mit Bahnhof (z. B. St. Anton, Schruns): der Bahnanschluss besteht schon
  const RI = railInfo();
  if (CURMAP && RI.ok && Math.hypot(RI.x - VILLAGE.x, RI.z - VILLAGE.z) < 1500) { G.village.done.push('rail'); clearVillageTrees(G); } // Bahnsteig frei wie nach dem Laden
  G.startOwned = G.owned.filter(Boolean).length;
  startDay(G, true);
  return G;
}
const parcelIdx = (px, pz) => pz * PARCELS + px;

// ---------- Echte Karten ----------
// Startgelände: Grundstück des Orts und das jeweils höchste Nachbargrundstück bergauf
function startParcels(G) {
  const own = (p) => { G.owned[p] = true; };
  const p0 = parcelOf(clamp(VILLAGE.x, PLAY_MIN + 1, PLAY_MAX - 1), clamp(VILLAGE.z, PLAY_MIN + 1, PLAY_MAX - 1));
  own(p0);
  const mean = (p) => { const r = parcelRect(p); let s = 0, c = 0; for (let z = r.z0; z < r.z1; z += PARCEL / 8) for (let x = r.x0; x < r.x1; x += PARCEL / 8) { s += th(G, x, z); c++; } return s / c; };
  let cur = p0;
  for (let step = 0; step < 1; step++) {
    const px = cur % PARCELS, pz = Math.floor(cur / PARCELS);
    let best = -1, bh = -Infinity;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = px + dx, z = pz + dz; if (x < 0 || z < 0 || x >= PARCELS || z >= PARCELS) continue;
      const p = parcelIdx(x, z); if (G.owned[p]) continue;
      const h = mean(p); if (h > bh) { bh = h; best = p; }
    }
    if (best < 0) break;
    own(best); cur = best;
  }
}
// echte Stationsgebäude (OSM) an den Liftstationen entfernen – dort steht die Station des Spiels
function clearDecorAtLifts(G) {
  if (!CURMAP || !G.decor.length) return;
  const st = G.lifts.flatMap((l) => liftStations(l));
  const n = G.decor.length;
  G.decor = G.decor.filter((d) => !st.some((s) => Math.hypot(s.x - d.x, s.z - d.z) < 120 && obbOverlap(s, d, DECOR_LIFT_PAD)));
  if (G.decor.length !== n) G.decorGrid = null;
}
// Gebäude aus M.neben (seit 3.17.0) stehen nicht auf dem, was in einem Spielstand schon gebaut ist: Sie fehlen dann einfach
function nebenWeg(G) {
  const D = G.decor.filter((d) => d.neu); if (!D.length) return;
  const weg = new Set();
  for (const b of G.buildings) for (const f of bFoot(b)) for (const d of D) if (Math.abs(f.x - d.x) < 150 && Math.abs(f.z - d.z) < 150 && obbOverlap(f, d, 1)) weg.add(d);
  for (const p of G.paths) { const w = p.width / 2 + 1; for (const a of p.pts) for (const d of D) if (Math.abs(a.x - d.x) < 80 && Math.abs(a.z - d.z) < 80 && pointInRect(d, a.x, a.z, w)) weg.add(d); }
  if (weg.size) { G.decor = G.decor.filter((d) => !weg.has(d)); G.decorGrid = null; }
}
const DECOR_LIFT_PAD = 16;
// Wohnhäuser echter Karten (OSM) können einer neuen Liftstation, einem Gebäude oder einer Piste weichen: Sie werden abgelöst und
// abgerissen (housePrice). Kirchen und besondere Gebäude (mark, teil) bleiben Hindernisse. Abgerissene Häuser stehen in
// G.razed (Lage auf dm, die Häuser kommen immer gleich aus den Kartendaten) und fehlen nach dem Laden wieder.
function razable(o) { return !!o && o.real === true && o.kind === 'haus'; }
function houseKey(d) { return d.keys ? d.keys[0] : Math.round(d.x * 10) + ',' + Math.round(d.z * 10); }
function housePrice(d) { return Math.round(Math.min(HOUSE_BUY_MAX, HOUSE_BUY + HOUSE_BUY_M2 * d.w * d.d) / 100) * 100; }
function razeHouses(G, list) {
  const out = (list || []).filter((d) => !d.gone);
  if (!out.length) return;
  for (const d of out) { d.gone = true; G.razed.push(houseKey(d)); }
  G.decor = G.decor.filter((d) => !d.gone);
  G.decorGrid = null;
}
function applyRazed(G) {
  if (!G.razed.length) return;
  const set = new Set(G.razed);
  G.decor = G.decor.filter((d) => !(d.keys ? d.keys.some((k) => set.has(k)) : razable(d) && set.has(houseKey(d))));
  G.decorGrid = null;
}
// Zubringer: echte Bahnen, die im Ort (Talboden oder bei einer Ortschaft) beginnen
function feederCandidates(M) {
  const near = (x, z, d) => Math.hypot(x - M.town.x, z - M.town.z) < d || M.towns.some((t) => Math.hypot(t.x - x, t.z - z) < d * 0.25);
  const L = M.lifts.filter((l) => LIFTS[l.type] && inPlay(l.a[0], l.a[1]) && inPlay(l.b[0], l.b[1]) && (Maps.valleyAt(M, l.a[0], l.a[1]) || near(l.a[0], l.a[1], 900)) && near(l.a[0], l.a[1], 4500));
  const aerial = L.filter((l) => !LIFTS[l.type].ground && l.yb - l.ya > 150);
  // Kabinen- und Pendelbahnen zuerst (klassische Talbahnen), dann nach Entfernung zum Ort
  const score = (l) => Math.hypot(l.a[0] - M.town.x, l.a[1] - M.town.z) + (LIFTS[l.type].group === 'sessel' ? 1500 : 0);
  const pick = (aerial.length ? aerial : L.filter((l) => l.yb - l.ya > 25)).sort((a, b) => score(a) - score(b));
  // doppelte Trassen (z. B. zwei Sektionen nebeneinander) vermeiden
  const out = [];
  for (const l of pick) if (out.length < 4 && !out.some((o) => Math.hypot(o.a[0] - l.a[0], o.a[1] - l.a[1]) < 60 && Math.hypot(o.b[0] - l.b[0], o.b[1] - l.b[1]) < 60)) out.push(l);
  return out;
}
function addFeeders(G) {
  for (const f of feederCandidates(CURMAP)) {
    const a = { x: f.a[0], z: f.a[1] }, b = { x: f.b[0], z: f.b[1] };
    // Gelände entlang der Trasse gehört zum Start
    if (!isSandbox(G)) for (let t = 0; t <= 1.0001; t += 0.05) { const p = parcelOf(lerp(a.x, b.x, t), lerp(a.z, b.z, t)); if (p >= 0) G.owned[p] = true; }
    const def = LIFTS[f.type];
    const plan = { ok: true, type: f.type, a, b, len: Math.hypot(b.x - a.x, b.z - a.z), cost: 0, days: 0, instant: true, opts: { color: def.color, extras: [] } };
    const l = buildLift(G, plan);
    if (f.name) l.name = f.name;
    l.cost = 0; // Bestand: beim Abriss gibt es nichts zurück
    l.feeder = true;
  }
  clearDecorAtLifts(G);
  refreshLiftsNear(G);
}


// ---------- Dorf ----------
// Häuser mit eigenem Modell nach Fotos (TOWN_MODELS): ein Eintrag mit fh = Modellname ersetzt alle OSM-Häuser, die zum
// größeren Teil auf seiner Grundfläche stehen. keys sind deren Schlüssel, damit Spielstände, in denen eines davon schon
// abgerissen war, weiter stimmen. y0 (feste Nullhöhe) haben Kloster und Burgen (kind 'denkmal': bleibt stehen). Gibt die ersetzten Häuser zurück (ihre Bäume werden wie bisher gefällt).
function townModels(G) {
  const T = TOWN_MODELS[CURMAP.id], weg = [], neu = [];
  if (!T) return weg;
  // Häuser nach Feldern von 100 m, sonst sucht jedes Modell unter allen (auf großen Karten über 10 000)
  const S = 100, zell = new Map(), fort = new Set(), key = (a, b) => a * 4096 + b;
  for (const o of G.decor) if (!o.fh) { const k = key(Math.floor(o.x / S), Math.floor(o.z / S)), l = zell.get(k); if (l) l.push(o); else zell.set(k, [o]); }
  for (const id in T) {
    const [x, z, rot, w, d, eH, f, top, y0, dazu] = T[id], R = { x, z, rot, w, d };
    const nah = [], R0 = (w + d) / 2 + 12; let x0 = x - R0, x1 = x + R0, z0 = z - R0, z1 = z + R0; for (const q of dazu || []) { x0 = Math.min(x0, q[0] - 3); x1 = Math.max(x1, q[0] + 3); z0 = Math.min(z0, q[1] - 3); z1 = Math.max(z1, q[1] + 3); }
    for (let a = Math.floor(x0 / S); a <= x1 / S; a++) for (let b = Math.floor(z0 / S); b <= z1 / S; b++) nah.push(...(zell.get(key(a, b)) || []));
    const old = nah.filter((o) => {
      if (fort.has(o)) return false;
      if (dazu && dazu.some((q) => Math.hypot(o.x - q[0], o.z - q[1]) < 3)) return true;
      if (Math.hypot(o.x - x, o.z - z) > (w + d) / 2 + 12) return false;
      const c = Math.cos(o.rot), s = Math.sin(o.rot); let n = 0;
      for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { const a = o.w * i / 5, b = o.d * k / 5; if (pointInRect(R, o.x + c * a - s * b, o.z + s * a + c * b, 0.6)) n++; }
      return n > 10; // gut 40 % der Fläche
    });
    if (!old.length && !(dazu && !dazu.length)) continue;
    old.sort((a, b) => !!a.neu - !!b.neu); // Schlüssel zuerst von den OSM-Häusern (so stehen sie in älteren Spielständen)
    const keys = old.length ? old.map(houseKey) : undefined;
    weg.push(...old); for (const o of old) fort.add(o);
    neu.push({ kind: old.some((o) => o.kind === 'kirche') ? 'kirche' : y0 && !BEURON_ORT_AT[id] ? 'denkmal' : 'haus', real: true, fh: id, keys, x, z, rot, v: 0, big: false, w, d, h: old.length ? old[0].h : 0, eH, rise: f - eH, top, y0 });
  }
  G.decor = G.decor.filter((o) => !fort.has(o)).concat(neu);
  return weg;
}
function genVillage(G) {
  const r = mulberry32(G.seed + 900);
  G.decor = [];
  if (CURMAP) {
    // Häuser und Kirchen aus OpenStreetMap (ohne Geländeanpassung)
    const formen = formenLesen(CURMAP);
    const hoch = new Map((CURMAP.houseH || []).map((q) => [q[0], q])); // amtliche Haushöhen (tools/maps/build.js --hoehen)
    for (let i = 0; i < CURMAP.buildings.length; i++) {
      const [x, z, w, d, ang, kind] = CURMAP.buildings[i];
      if (!inPlay(x, z) && (x < 0 || z < 0 || x > WORLD || z > WORLD)) continue;
      const church = kind === 2 && w * d > 150;
      G.decor.push({ kind: church ? 'kirche' : 'haus', real: true, x, z, rot: ang, v: kind === 1 ? 4 : Math.floor(r() * 4), big: kind === 1, w: Math.max(5, w), d: Math.max(5, d), h: Math.floor(r() * 1000) });
      // Karten mit amtlichen Häusern: Aussehen fest je Haus statt je Spiel, der Ort sieht in jedem Spiel gleich aus (r() bleibt im Takt)
      if (CURMAP.houseH) { const o = G.decor[G.decor.length - 1], a = Math.round(x * 10), b = Math.round(z * 10); o.h = Math.floor(hash01(a, b, 61) * 1000); if (!o.big) o.v = Math.floor(hash01(a, b, 62) * 4); }
      // echte Trauf- und Dachhöhe; der First läuft in w-Richtung, bei einem quer stehenden Dach also Länge und Tiefe tauschen
      const q = hoch.get(i), o = G.decor[G.decor.length - 1], dk = CURMAP.dach ? parseInt(CURMAP.dach[i], 36) : 0;
      if (dk) o.dk = dk; // Dachfarbe aus dem Luftbild (DACH in data.js)
      if (q && !church) { o.eH = q[1] / 10; o.rise = q[2] / 10; if (q[3]) { [o.w, o.d] = [o.d, o.w]; o.rot += Math.PI / 2; } }
      if (!church && formen.has(i)) o.fo = formen.get(i); // echte Form (formen.js)
    }
    // Gebäude, die in OSM fehlen (Garagen, Neubauten): dieselben Regeln wie jedes andere Haus, ohne den Zufall r zu verbrauchen.
    // neu: Beim Laden weichen sie dem, was in älteren Spielständen schon dort steht (nebenWeg)
    (CURMAP.neben || []).forEach(([x, z, w, d, ang, e, h], k) => {
      const fo = formen.get(CURMAP.buildings.length + k); if (!fo) return;
      G.decor.push({ kind: 'haus', real: true, neu: true, x, z, rot: ang, v: 0, big: false, w: Math.max(3, w), d: Math.max(3, d), h: Math.imul(Math.round(x * 10) * 31 + Math.round(z * 10), 2654435761) >>> 22, eH: Math.max(2, e / 10), rise: h / 10, fo });
    });
    const weg = townModels(G);
    // besondere Gebäude: 'mark' wird als eigenes Modell gezeichnet, 'teil' gehört dazu (bleibt als Hindernis, wird nicht gezeichnet)
    for (const lm of LANDMARKS[CURMAP.id] || []) {
      const near = G.decor.filter((d) => d.kind === 'haus' && Math.hypot(d.x - lm.at[0], d.z - lm.at[1]) < lm.r);
      const main = near.filter((d) => Math.hypot(d.x - lm.at[0], d.z - lm.at[1]) < 8).sort((a, b) => Math.hypot(a.x - lm.at[0], a.z - lm.at[1]) - Math.hypot(b.x - lm.at[0], b.z - lm.at[1]))[0];
      if (!main) continue;
      for (const d of near) d.kind = 'teil';
      main.kind = 'mark'; main.mark = lm.id;
      const f = LANDMARK_FOOT[lm.id], ux = Math.cos(main.rot), uz = Math.sin(main.rot);
      const op = { x: main.x + ux * f[0] - uz * f[1], z: main.z + uz * f[0] + ux * f[1], w: f[2], d: f[3], rot: main.rot, pad: 6 };
      applyLevel(G, op, true); G.levels.push(op);
      // der ganze Hof (Anbau, Terrasse) als Hindernis: sonst zählt nur das kleine OSM-Haus, und die Schneebank einer Piste
      // oder die Böschung eines Gebäudes daneben läuft über die Terrasse – die Hütte steckt dann im Schnee
      G.decor.push({ kind: 'teil', yard: true, real: true, x: op.x, z: op.z, rot: main.rot, v: 0, big: false, w: f[2], d: f[3], h: 0 });
    }
    G.decorGrid = null;
    for (const d of G.decor.concat(weg)) for (const k of treesInRect(G, d.x, d.z, d.w, d.d, d.rot, 3)) G.treeAlive[k] = 0;
    return;
  }
  const add = (kind, x, z, rot, v) => {
    const s = kind === 'kirche' ? [16, 26] : kind === 'bus' ? [10, 5] : [13 + v * 1.5, 11 + v];
    const o = { kind, x, z, rot, v, w: s[0], d: s[1] };
    if (G.decor.some((d) => obbOverlap(o, d, 3))) return;
    G.decor.push(o);
    G.levels.push({ x, z, w: o.w, d: o.d, rot, pad: 6 });
  };
  add('kirche', VILLAGE.x + 70, VILLAGE.z + 40, 0.15, 0);
  add('bus', SPAWN.x + 16, SPAWN.z + 4, 0, 0);
  for (let k = 0; k < 70 && G.decor.length < 34; k++) {
    const a = r() * Math.PI * 2, d = 45 + r() * 150;
    const x = VILLAGE.x + Math.cos(a) * d * 1.3, z = VILLAGE.z + 30 + Math.sin(a) * d * 0.6;
    if (Math.abs(x - VILLAGE.x) < 14) continue; // Straße
    if (z < SPAWN.z + 10 && Math.abs(x - SPAWN.x) < 60) continue;
    add('haus', x, z, (r() - 0.5) * 0.5 + (r() < 0.5 ? 0 : Math.PI / 2), Math.floor(r() * 4));
  }
  for (const op of G.levels) applyLevel(G, op, true);
  for (const d of G.decor) for (const k of treesInRect(G, d.x, d.z, d.w, d.d, d.rot, 6)) G.treeAlive[k] = 0;
}

// Gipfelkreuze: auf echten Karten dort, wo laut OpenStreetMap eines steht (M.peaks, tools/maps/build.js --gipfel). Kennt
// die Karte weniger als vier Kreuze (oder gibt es gar keine Gipfeldaten, wie auf dem Fantasieberg), kommen die höchsten
// Gipfel dazu, bis es vier sind. Jedes Kreuz rückt auf den höchsten Punkt des Spielgeländes in seiner Nähe (das Raster ist gröber als die
// Wirklichkeit). Nur Zierde: kein Hindernis, nichts wird gespeichert. Ergebnis [{ x, z, name, ele }], je Spiel einmal berechnet.
const CROSS_FALLBACK = 4;
function summitCrosses(G) {
  if (G._crosses) return G._crosses;
  const out = [], M = CURMAP, in2 = (x, z) => x > PLAY_MIN + 40 && z > PLAY_MIN + 40 && x < PLAY_MAX - 40 && z < PLAY_MAX - 40;
  // zum höchsten Punkt im Umkreis r steigen
  const climb = (x, z, r) => {
    let bx = x, bz = z, bh = th(G, x, z);
    const st = Math.max(5, r / 6);
    for (let dx = -r; dx <= r; dx += st) for (let dz = -r; dz <= r; dz += st) {
      if (dx * dx + dz * dz > r * r) continue;
      const h = th(G, x + dx, z + dz); if (h > bh + 0.01) { bh = h; bx = x + dx; bz = z + dz; }
    }
    return [bx, bz, bh];
  };
  const add = (x, z, name, ele, r) => {
    const [cx, cz, h] = climb(x, z, r);
    if (!in2(cx, cz) || inLake(cx, cz) || out.some((o) => Math.hypot(o.x - cx, o.z - cz) < 150)) return false;
    out.push({ x: cx, z: cz, name: name || '', ele: ele || Math.round(h) }); return true;
  };
  const peaks = (M && M.peaks) || [];
  for (const [x, z, e, c, n] of peaks) if (c && in2(x, z)) add(x, z, n, e, CELL * 1.5);
  if (out.length < CROSS_FALLBACK) {
    // zu wenige bekannte Kreuze: mit den höchsten benannten Gipfeln der Karte auffüllen (schon nach Höhe sortiert) …
    for (const [x, z, e, c, n] of peaks) { if (out.length >= CROSS_FALLBACK) break; if (!c && n && in2(x, z)) add(x, z, n, e, CELL * 1.5); }
    // … sonst die höchsten Kuppen des Rasters: Punkte, die alle Nachbarn im Umkreis von 6 Zellen überragen
    if (out.length < CROSS_FALLBACK) {
      const tops = [], R = 6;
      for (let j = R; j < HN - R; j += 1) for (let i = R; i < HN - R; i += 1) {
        const h = G.H[j * HN + i]; let top = true;
        for (let b = -R; b <= R && top; b += 2) for (let a = -R; a <= R; a += 2) if ((a || b) && G.H[(j + b) * HN + i + a] > h) { top = false; break; }
        if (top && in2(i * CELL, j * CELL)) tops.push([h, i * CELL, j * CELL]);
      }
      tops.sort((p, q) => q[0] - p[0]);
      for (const [, x, z] of tops) { if (out.length >= CROSS_FALLBACK) break; add(x, z, '', 0, CELL); }
    }
  }
  return (G._crosses = out);
}

// Wachsendes Dorf: neue Ferienhäuser entstehen unterhalb des Skigebiets (außerhalb der Grundstücke)
function newVillage() { return { houses: 0, xp: 0, done: [], proj: null, lv: {} }; } // lv: weitere Ausbaustufen (Skibus, Straße)
const RAIL_Z = 6150, STATION = { x: VILLAGE.x + 130, z: RAIL_Z - 26 };
// Bahnhof: fiktiv am Gleis südlich des Dorfs, auf echten Karten am nächsten Gleis beim Ort (falls vorhanden)
function railInfo() {
  if (!CURMAP) return { ok: true, x: STATION.x, z: RAIL_Z - 5, rot: 0 };
  if (CURMAP._rail !== undefined) return CURMAP._rail;
  let best = null, bd = 3000;
  CURMAP.rails.forEach((L, li) => { for (let k = 0; k < L.length - 1; k++) {
    const [d, u] = distSeg(VILLAGE.x, VILLAGE.z, L[k][0], L[k][1], L[k + 1][0], L[k + 1][1]);
    if (d < bd && inPlay(lerp(L[k][0], L[k + 1][0], u), lerp(L[k][1], L[k + 1][1], u))) { bd = d; best = { li, k, u }; }
  } });
  if (!best) return (CURMAP._rail = { ok: false });
  const L = CURMAP.rails[best.li], a = L[best.k], b = L[best.k + 1], rot = Math.atan2(b[1] - a[1], b[0] - a[0]);
  // Bahnsteig neben das Gleis (zur Ortsseite)
  const x = lerp(a[0], b[0], best.u), z = lerp(a[1], b[1], best.u), nx = -Math.sin(rot), nz = Math.cos(rot), side = (VILLAGE.x - x) * nx + (VILLAGE.z - z) * nz > 0 ? 1 : -1;
  return (CURMAP._rail = { ok: true, x: x + nx * side * 5, z: z + nz * side * 5, rot, line: L, side });
}
// gebaute neue Ferienhäuser (echte Karten überspringen Bauplätze, die inzwischen belegt sind)
function villageBuilt(G) {
  const S = villageSites(G), V = G.village, skip = new Set((V && V.skip) || []), out = [];
  for (let i = 0; i < S.length && out.length < (V ? V.houses : 0); i++) if (!skip.has(i)) out.push(S[i]);
  return out;
}
// Talstation, an der neue Gäste einsteigen (Zubringer aus dem Ort zählen immer)
function liftValley(G, l) { return !!l.feeder || inValley(G, l.a.x, l.a.z); }
// Dorfmitte für Meldungen und Kamera
function villageFocus() { return CURMAP ? { x: VILLAGE.x, z: VILLAGE.z } : { x: VILLAGE.x, z: PLAY_MAX + 80 }; }
function villageSiteFree(G, o) {
  for (const b of G.buildings) if (obbOverlap(o, { x: b.x, z: b.z, w: BUILDINGS[b.type].w, d: BUILDINGS[b.type].d, rot: b.rot }, 6)) return false;
  for (const l of G.lifts) for (const s of liftStations(l)) if (obbOverlap(o, s, 6)) return false;
  for (const p of G.paths) { const [d] = distToPath(p, o.x, o.z); if (d < p.width / 2 + Math.max(o.w, o.d) / 2 + 4) return false; }
  return true;
}
function villageSites(G) {
  if (G._vsites) return G._vsites;
  if (CURMAP) return (G._vsites = villageSitesReal(G));
  const r = mulberry32(G.seed + 950), out = [];
  for (let k = 0; k < 900 && out.length < VILLAGE_MAX; k++) {
    // Ringweise nach außen: erst nahe der Straße, dann weiter weg
    const band = Math.min(1, out.length / VILLAGE_MAX + 0.08);
    const x = VILLAGE.x + (r() - 0.5) * 2 * (180 + band * 520), z = PLAY_MAX + 40 + r() * (90 + band * 400);
    if (Math.abs(x - VILLAGE.x) < 22) continue;                     // Straße
    if (Math.abs(z - RAIL_Z) < 22 || Math.hypot(x - STATION.x, z - STATION.z) < 45) continue; // Bahn
    if (inLake(x, z, 30) || tslope(G, x, z) > 0.12) continue;
    const v = Math.floor(r() * 6), o = { x, z, rot: (r() - 0.5) * 0.4 + (r() < 0.5 ? 0 : Math.PI / 2), v, w: v >= 4 ? 20 : 15, d: v >= 4 ? 16 : 13 };
    if (out.some((q) => obbOverlap(o, q, 5))) continue;
    out.push(o);
  }
  // nach Abstand zum Dorfkern sortieren
  out.sort((a, b) => Math.hypot(a.x - VILLAGE.x, (a.z - PLAY_MAX) * 1.6) - Math.hypot(b.x - VILLAGE.x, (b.z - PLAY_MAX) * 1.6));
  G._vsites = out;
  return out;
}
// echte Karte: neue Ferienhäuser am Ortsrand im Talboden, nicht auf Straßen, Wasser oder bestehenden Häusern
function villageSitesReal(G) {
  const r = mulberry32(G.seed + 950), out = [];
  const near = decorNear(G);
  for (let k = 0; k < 4000 && out.length < VILLAGE_MAX; k++) {
    const band = Math.min(1, out.length / VILLAGE_MAX + 0.1), a = r() * Math.PI * 2, d = 120 + r() * (300 + band * 1400);
    const x = VILLAGE.x + Math.cos(a) * d, z = VILLAGE.z + Math.sin(a) * d;
    if (!inPlay(x, z) || !inValley(G, x, z) || inLake(x, z, 20) || Maps.onRoad(CURMAP, x, z, 10) || tslope(G, x, z) > 0.15) continue;
    const v = Math.floor(r() * 6), o = { x, z, rot: (r() - 0.5) * 0.4 + (r() < 0.5 ? 0 : Math.PI / 2), v, w: v >= 4 ? 20 : 15, d: v >= 4 ? 16 : 13 };
    if (near(x, z, 40).some((q) => obbOverlap(o, q, 6)) || out.some((q) => obbOverlap(o, q, 5))) continue;
    out.push(o);
  }
  out.sort((a, b) => Math.hypot(a.x - VILLAGE.x, a.z - VILLAGE.z) - Math.hypot(b.x - VILLAGE.x, b.z - VILLAGE.z));
  return out;
}
// Häuser in der Nähe (Raster, für viele echte Gebäude)
function decorNear(G) {
  if (!G.decorGrid) {
    const CS = 100, cn = Math.ceil(WORLD / CS) + 1, cells = new Map();
    for (const d of G.decor) { const key = clamp(Math.floor(d.z / CS), 0, cn - 1) * cn + clamp(Math.floor(d.x / CS), 0, cn - 1); let c = cells.get(key); if (!c) cells.set(key, (c = [])); c.push(d); }
    G.decorGrid = { CS, cn, cells };
  }
  const g = G.decorGrid;
  return (x, z, r) => {
    const out = [];
    for (let j = Math.floor((z - r - 60) / g.CS); j <= Math.floor((z + r + 60) / g.CS); j++) for (let i = Math.floor((x - r - 60) / g.CS); i <= Math.floor((x + r + 60) / g.CS); i++) {
      if (i < 0 || j < 0 || i >= g.cn || j >= g.cn) continue;
      const c = g.cells.get(j * g.cn + i); if (c) out.push(...c);
    }
    return out;
  };
}
// Bäume auf den bebauten Dorfflächen entfernen
function clearVillageTrees(G) {
  let cut = 0;
  for (const o of villageBuilt(G)) for (const k of treesInRect(G, o.x, o.z, o.w, o.d, o.rot, 4)) if (G.treeAlive[k]) { G.treeAlive[k] = 0; cut++; }
  if (!CURMAP && G.village && G.village.done.includes('rail')) for (let k = 0; k < G.treeCount; k++) if (G.treeAlive[k] && Math.abs(G.trees[k * 4 + 1] - RAIL_Z) < 12) { G.treeAlive[k] = 0; cut++; }
  const R = railInfo();
  if (CURMAP && R.ok && G.village && G.village.done.includes('rail')) for (const k of treesInRect(G, R.x, R.z, 60, 24, R.rot, 4)) if (G.treeAlive[k]) { G.treeAlive[k] = 0; cut++; }
  if (cut) G.treesDirty = true;
}

function rebuildIndex(G) {
  G.byId = new Map();
  for (const o of G.paths) G.byId.set(o.id, o);
  for (const o of G.lifts) G.byId.set(o.id, o);
  for (const o of G.buildings) G.byId.set(o.id, o);
}

// ---------- Geld ----------
const isSandbox = (G) => G.mode === 'sandbox';
function canAfford(G, cost) { return isSandbox(G) || G.money >= cost; }
function pay(G, cost, cat) {
  if (cat) G.today[cat] = (G.today[cat] || 0) + cost;
  if (!isSandbox(G)) G.money -= cost;
}
function earn(G, amount, cat) {
  G.today[cat] = (G.today[cat] || 0) + amount;
  if (!isSandbox(G)) G.money += amount;
}

// ---------- Geometrie ----------
function rectCorners(o, pad = 0) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), w = o.w / 2 + pad, d = o.d / 2 + pad;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([lx, lz]) => [o.x + lx * c - lz * s, o.z + lx * s + lz * c]);
}
function obbOverlap(a, b, pad = 0) {
  const A = rectCorners(a, pad / 2), B = rectCorners(b, pad / 2);
  for (const P of [A, B]) {
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % 4];
      const nx = z2 - z1, nz = x1 - x2;
      let amin = 1e18, amax = -1e18, bmin = 1e18, bmax = -1e18;
      for (const [x, z] of A) { const v = x * nx + z * nz; amin = Math.min(amin, v); amax = Math.max(amax, v); }
      for (const [x, z] of B) { const v = x * nx + z * nz; bmin = Math.min(bmin, v); bmax = Math.max(bmax, v); }
      if (amax < bmin || bmax < amin) return false;
    }
  }
  return true;
}
function pointInRect(o, x, z, pad = 0) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
  const dx = x - o.x, dz = z - o.z;
  const lx = dx * c + dz * s, lz = -dx * s + dz * c;
  return Math.abs(lx) <= o.w / 2 + pad && Math.abs(lz) <= o.d / 2 + pad;
}
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
  const u = clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1);
  return [Math.hypot(ax + dx * u - px, az + dz * u - pz), u];
}
// distSeg(…)[0] < r, genau dasselbe Ergebnis, nur ohne Feld und fast immer ohne Math.hypot: Beim Laden einer Karte fragen
// das Hunderttausende Hecken, Bäume und Bodenpunkte
function nahSeg(px, pz, ax, az, bx, bz, r) {
  const e = r + 1e-6;
  if ((px < ax - e && px < bx - e) || (px > ax + e && px > bx + e) || (pz < az - e && pz < bz - e) || (pz > az + e && pz > bz + e)) return false;
  const dx = bx - ax, dz = bz - az, u = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  const x = ax + dx * u - px, z = az + dz * u - pz, q = x * x + z * z, rr = r * r;
  return r > 0 && (q < rr * (1 - 1e-9) || (q < rr * (1 + 1e-9) && Math.hypot(x, z) < r));
}
// Schnittpunkt zweier Strecken A–B und C–D in der Ebene: [Anteil auf A–B, Anteil auf C–D] oder null
function segCross(ax, az, bx, bz, cx, cz, dx, dz) {
  const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const u = ((cx - ax) * sz - (cz - az) * sx) / den, v = ((cx - ax) * rz - (cz - az) * rx) / den;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
}
// Abstand Punkt -> Weg (gibt [Abstand, Punktindex] zurück)
// Loipe als Runde (Ende = Start)?
function isLoopPath(p) { const a = p.pts[0], b = p.pts[p.pts.length - 1]; return Math.hypot(a.x - b.x, a.z - b.z) < 8; }
function distToPath(p, x, z) {
  let best = 1e9, bk = 0;
  const P = p.pts;
  for (let k = 0; k < P.length - 1; k++) {
    const a = P[k], b = P[k + 1];
    if (Math.abs(a.x - x) > 200 && Math.abs(a.z - z) > 200) continue;
    // liegt schon das umschließende Rechteck weiter weg als das bisher nächste Stück, kann es nicht näher sein
    const e = best + 1e-6;
    if ((x < a.x - e && x < b.x - e) || (x > a.x + e && x > b.x + e) || (z < a.z - e && z < b.z - e) || (z > a.z + e && z > b.z + e)) continue;
    const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), vx = a.x + dx * u - x, vz = a.z + dz * u - z;
    if (vx * vx + vz * vz > best * best * (1 + 1e-9)) continue;
    const d = Math.hypot(vx, vz);
    if (d < best) { best = d; bk = u < 0.5 ? k : k + 1; }
  }
  return [best, bk];
}
// Ramer-Douglas-Peucker
function simplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  let dmax = 0, idx = 0;
  const [ax, az] = pts[0], [bx, bz] = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) { const [d] = distSeg(pts[i][0], pts[i][1], ax, az, bx, bz); if (d > dmax) { dmax = d; idx = i; } }
  if (dmax <= eps) return [pts[0], pts[pts.length - 1]];
  const l = simplify(pts.slice(0, idx + 1), eps), r = simplify(pts.slice(idx), eps);
  return l.slice(0, -1).concat(r);
}
// Catmull-Rom-Kurve durch Kontrollpunkte, Abtastung alle `step` Meter
// Schwierigkeit: Steilheit über ca. 100 m geglättet; maßgeblich ist das 85-%-Quantil,
// damit kurze steile Stellen eine Piste nicht gleich eine Stufe schwerer machen
const DIFF_LIM = [0.32, 0.5];
const slopeClass = (s) => (s <= DIFF_LIM[0] ? 1 : s <= DIFF_LIM[1] ? 2 : 3);
function slopeInfo(pts) {
  const n = pts.length, sl = [];
  for (let k = 0; k < n - 1; k++) { const d = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z) || 1; sl.push(Math.max(0, pts[k].y - pts[k + 1].y) / d); }
  const win = (k, w) => { let s = 0, c = 0; for (let q = Math.max(0, k - w); q <= Math.min(sl.length - 1, k + w); q++) { s += sl[q]; c++; } return c ? s / c : 0; };
  const local = [];
  let mx = 0;
  for (let k = 0; k < sl.length; k++) { local.push(win(k, 5)); mx = Math.max(mx, win(k, 2)); }
  const seg = pts.map((_, k) => local[Math.min(local.length - 1, Math.max(0, k - (k === n - 1 ? 1 : 0)))] || 0);
  const sorted = local.slice().sort((a, b) => a - b);
  const q = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.85))] : 0;
  return { sl, seg, mx, q, diff: slopeClass(q) };
}
function splinePts(ctrl, step = 10) {
  const out = [];
  if (ctrl.length < 2) return out;
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [x0, z0] = P[i - 1], [x1, z1] = P[i], [x2, z2] = P[i + 1], [x3, z3] = P[i + 2];
    const L = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.round(L / (step / 2)));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * (2 * x1 + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (-x0 + 3 * x1 - 3 * x2 + x3) * t3);
      const z = 0.5 * (2 * z1 + (-z0 + z2) * t + (2 * z0 - 5 * z1 + 4 * z2 - z3) * t2 + (-z0 + 3 * z1 - 3 * z2 + z3) * t3);
      out.push([x, z]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  // gleichmäßig neu abtasten
  const res = [out[0]];
  let acc = 0;
  for (let i = 1; i < out.length; i++) {
    let [px, pz] = res[res.length - 1];
    const [x, z] = out[i];
    let d = Math.hypot(x - out[i - 1][0], z - out[i - 1][1]);
    acc += d;
    if (acc >= step) { res.push([x, z]); acc = 0; }
    void px; void pz;
  }
  const last = out[out.length - 1];
  if (Math.hypot(last[0] - res[res.length - 1][0], last[1] - res[res.length - 1][1]) > step * 0.4) res.push(last);
  else res[res.length - 1] = last;
  return res;
}

// Hindernisse (Gebäude, Liftstationen, Dorf)
// at: {x, z, r} beschränkt die Dorfhäuser auf die Umgebung (schnell bei echten Karten)
function obstacles(G, skip, at) {
  const out = [];
  for (const b of G.buildings) if (b !== skip) {
    if (BUILDINGS[b.type].zip) for (const f of bFoot(b)) out.push({ ...f, ref: b }); // Zip-Line: Start- und Landeplattform
    else out.push({ x: b.x, z: b.z, w: BUILDINGS[b.type].w, d: BUILDINGS[b.type].d, rot: b.rot, ref: b });
  }
  for (const l of G.lifts) if (l !== skip) for (const s of liftStations(l)) out.push({ ...s, ref: l });
  if (CURMAP) for (const o of villageBuilt(G)) out.push({ x: o.x, z: o.z, w: o.w, d: o.d, rot: o.rot, ref: { kind: 'village' } });
  if (G.decor.length < 400 || at === undefined) for (const d of G.decor) out.push({ x: d.x, z: d.z, w: d.w, d: d.d, rot: d.rot, ref: d });
  else for (const d of decorNear(G)(at.x, at.z, at.r)) out.push({ x: d.x, z: d.z, w: d.w, d: d.d, rot: d.rot, ref: d });
  return out;
}
function liftStations(l) {
  const ang = Math.atan2(l.b.z - l.a.z, l.b.x - l.a.x);
  const d = LIFTS[l.type], tr = liftTrack(l.type);
  const s = { hut: [9, 7], fix: [12, 2 * tr + 7], modern: [24, 2 * tr + 9], large: [32, 2 * tr + 11], tram: [26, 2 * tr + 11], rail: [22, 10] }[d.station];
  return [{ x: l.a.x, z: l.a.z, w: s[0], d: s[1], rot: ang, end: 'a' }, { x: l.b.x, z: l.b.z, w: s[0], d: s[1], rot: ang, end: 'b' }];
}

// ---------- Wege (Pisten, Trails, Rodelbahn) ----------
function ctrlFromRaw(raw) {
  let c = simplify(raw, 7);
  // lange Abschnitte unterteilen, damit man sie bearbeiten kann
  const out = [c[0]];
  for (let i = 1; i < c.length; i++) {
    const [ax, az] = c[i - 1], [bx, bz] = c[i];
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 90);
    for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  return out;
}

// Andockpunkte für Wege: Ausstieg oben an jeder Bergstation, Zustieg unten an jeder Talstation
function liftDocks(G) {
  const out = [];
  for (const l of G.lifts) {
    const L = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) || 1, dx = (l.b.x - l.a.x) / L, dz = (l.b.z - l.a.z) / L;
    out.push({ x: l.b.x + dx * 16, z: l.b.z + dz * 16, top: true, what: 'Bergstation ' + l.name, lift: l });
    out.push({ x: l.a.x - dx * 16, z: l.a.z - dz * 16, top: false, what: 'Talstation ' + l.name, lift: l });
  }
  return out;
}
// Einen gesetzten Punkt andocken: Liftstationen haben Vorrang, sonst der nächste Punkt auf einem passenden Weg
function snapAny(G, x, z, type, r = 45, skip) {
  let best = null, bd = r;
  if (type !== 'loipe' && type !== 'schlitten') for (const d of liftDocks(G)) {
    const dd = Math.hypot(d.x - x, d.z - z);
    if (dd < bd) { bd = dd; best = { x: d.x, z: d.z, what: d.what, lift: true, top: d.top }; }
  }
  if (best) return best;
  // Wanderwege docken auch an Pisten und Bike-Trails an (Wanderer gehen dort weiter)
  const okType = (p) => p.type === type || ((type === 'tour' || type === 'trail' || type === 'wander') && p.type === 'piste') || (type === 'wander' && p.type === 'trail');
  // gesetzte Punkte bestehender Wege haben Vorrang
  for (const p of G.paths) {
    if (p === skip || !okType(p)) continue;
    p.ctrl.forEach(([cx, cz], i) => { const dd = Math.hypot(cx - x, cz - z); if (dd < bd * 0.8) { bd = dd / 0.8; best = { x: cx, z: cz, what: p.name + ' (Punkt ' + (i + 1) + ')', path: true }; } });
  }
  if (best) return best;
  bd = Infinity;
  for (const p of G.paths) {
    if (p === skip || !okType(p)) continue;
    const [d, k] = distToPath(p, x, z);
    if (d < Math.max(r * 0.5, p.width / 2 + 10) && d < bd) { bd = d; best = { x: p.pts[k].x, z: p.pts[k].z, what: p.name, path: true }; }
  }
  return best;
}
function snapPoint(G, x, z, end, type) {
  // Startpunkte schnappen an Liftausstieg oder Wegpunkte, Endpunkte an Talstationen oder Wege
  let best = null, bd = 45;
  for (const l of G.lifts) {
    const p = end === 'start' ? l.b : l.a;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = { x: p.x + (end === 'start' ? 1 : -1) * 0, z: p.z, what: (end === 'start' ? 'Bergstation ' : 'Talstation ') + l.name }; }
  }
  if (!best) {
    for (const p of G.paths) {
      if (p.type !== type && !(type === 'piste' && p.type === 'piste')) continue;
      const [d, k] = distToPath(p, x, z);
      if (d < Math.min(bd, p.width / 2 + 12)) { bd = d; best = { x: p.pts[k].x, z: p.pts[k].z, what: p.name }; }
    }
  }
  return best;
}

function planPath(G, type, ctrl, width, editOf) {
  const def = PATHS[type];
  const res = { ok: false, err: '', type, ctrl, width, pts: [], len: 0, diff: 1, drop: 0, cost: 0, trees: [], maxSlope: 0, snaps: [] };
  if (unlockLocked(G, def)) { res.err = def.name + ' gibt es erst ab ' + unlockLabel(def) + '.'; return res; }
  if (ctrl.length < 2) { res.err = 'Setze mindestens zwei Punkte.'; return res; }
  const flat = !!def.flat; // Loipe: kein Gefälle nötig, Richtung wie gezeichnet
  const hike = type === 'wander'; // Wanderweg: darf zwischendurch bergauf gehen (nicht steiler als bergab)
  if (flat && ctrl.length >= 3 && Math.hypot(ctrl[0][0] - ctrl[ctrl.length - 1][0], ctrl[0][1] - ctrl[ctrl.length - 1][1]) < 60) {
    // endet nahe am Start: zur Runde schließen
    ctrl = ctrl.slice(0, -1).concat([[ctrl[0][0], ctrl[0][1]]]); res.ctrl = ctrl; res.loop = true;
  }
  let pts2 = splinePts(ctrl, 10);
  if (pts2.length < 4) { res.err = 'Die Strecke ist zu kurz (mind. 40 m).'; return res; }
  if (!flat && thWeg(G, pts2[0][0], pts2[0][1]) < thWeg(G, pts2[pts2.length - 1][0], pts2[pts2.length - 1][1])) {
    ctrl = ctrl.slice().reverse(); res.ctrl = ctrl; pts2 = pts2.reverse(); res.reversed = true;
  }
  const pts = pts2.map(([x, z]) => ({ x, z, y: thWeg(G, x, z) }));
  res.pts = pts;
  let len = 0;
  const sl = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const d = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z);
    len += d;
    const dh = pts[k].y - pts[k + 1].y;
    if (dh < -5 && !flat && !hike) { res.uphill = true; res.upAt = k; res.err = 'Zwischendurch geht es bergauf. Setze die Punkte so, dass es durchgehend bergab geht.'; return res; }
    sl.push(Math.abs(dh) / d);
    if (dh < 0) res.climb = (res.climb || 0) - dh;
  }
  res.len = len;
  res.drop = pts[0].y - pts[pts.length - 1].y;
  if (flat) {
    // Loipe: Steigung in beide Richtungen über je 30 m, höchstens 20 %
    let mxs = 0;
    for (let k = 0; k + 3 < pts.length; k++) mxs = Math.max(mxs, Math.abs(pts[k + 3].y - pts[k].y) / Math.max(1, Math.hypot(pts[k + 3].x - pts[k].x, pts[k + 3].z - pts[k].z)));
    res.maxSlope = mxs; res.diff = 1; res.slope = pts.map(() => 0);
    if (mxs > 0.2) { res.err = 'Zu steil für eine Loipe (höchstens 20 % Steigung).'; return res; }
  }
  const si = flat ? { mx: 0, seg: res.slope, diff: 1 } : slopeInfo(pts), mx = si.mx;
  if (!flat) { res.maxSlope = mx; res.slope = si.seg; res.diff = si.diff; }
  const maxAllowed = type === 'piste' ? 0.95 : type === 'trail' ? 0.7 : type === 'tour' ? 0.8 : type === 'wander' ? 0.65 : type === 'schlitten' ? 0.35 : 0.45;
  if (mx > maxAllowed) { res.err = 'Zu steil' + (type === 'piste' ? ' – dort ist eine Felswand!' : ' für diesen Weg.'); return res; }
  if (G.fels) { // Fels auf der Linie: fällt das echte Gelände irgendwo auf 10 m mehr als 11 m
    for (let k = 0; k < pts.length - 1; k++) for (let q = 0; q < 3; q++) {
      const a = pts[k], b = pts[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = lerp(a.x, b.x, q / 3), z = lerp(a.z, b.z, q / 3), dx = (b.x - a.x) / L * 5, dz = (b.z - a.z) / L * 5;
      if (Math.abs(th(G, x + dx, z + dz) - th(G, x - dx, z - dz)) > 11) { res.err = 'Zu steil – dort ist eine Felswand!'; return res; }
    }
  }
  if (hike) { // Anstiege: wie slopeInfo über fünf Abschnitte gemittelt, nur bergauf
    const up = slopeInfo(pts.map((p) => ({ x: p.x, z: p.z, y: -p.y }))).mx;
    res.maxSlope = Math.max(mx, up);
    if (up > maxAllowed) { res.err = 'Zu steil bergauf für einen Wanderweg.'; return res; }
  }
  if (type === 'rodel' && len > 1200) { res.err = 'Eine Rodelbahn darf höchstens 1,2 km lang sein.'; return res; }
  if (type === 'schlitten' && len > 3000) { res.err = 'Eine Rodelbahn darf höchstens 3 km lang sein.'; return res; }
  // Mindestgefälle je nach Länge (ca. 2 %), damit auch kurze Übungshänge am Förderband gehen; Wanderwege dürfen fast eben sein, Schlitten brauchen 5 %
  const minDrop = hike ? 0 : Math.max(2, len * (type === 'schlitten' ? 0.05 : 0.02));
  if (!flat && res.drop < minDrop) { res.uphill = true; res.err = 'Zu wenig Gefälle: Die Strecke fällt nur ' + Math.max(0, Math.round(res.drop)) + ' m, nötig sind mindestens ' + Math.ceil(minDrop) + ' m.'; return res; }
  // Grundstück
  for (const p of pts) {
    if (!inPlay(p.x, p.z)) { res.err = 'Außerhalb des Skigebiets.'; return res; }
    if (!isOwned(G, p.x, p.z)) { res.err = 'Dieses Gelände gehört dir noch nicht. Kaufe das Grundstück unter „Land“.'; return res; }
    if (!CURMAP && inVillage(p.x, p.z)) { res.err = 'Nicht durch das Dorf.'; return res; }
    const wErr = CURMAP ? null : waterBlocksPath(p.x, p.z);
    if (wErr) { res.err = wErr; return res; }
  }
  // echte Karten: Flüsse kurz queren, dort entsteht eine Brücke (Aufpreis); Seen bleiben gesperrt
  const br = pathBridges(pts, width);
  if (br.err) { res.err = br.err; return res; }
  res.bridges = br.list;
  // echte Karten: Nebenstraßen und Güterwege einfach queren; Hauptstraße und Bahn nur kurz, dort entsteht eine Galerie (Aufpreis)
  const gal = pathGalleries(pts, width);
  if (gal.err) { res.err = gal.err; return res; }
  res.gal = gal.list;
  // Hindernisse
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const p of pts) { bx0 = Math.min(bx0, p.x); bx1 = Math.max(bx1, p.x); bz0 = Math.min(bz0, p.z); bz1 = Math.max(bz1, p.z); }
  const houses = [];
  for (const o of obstacles(G, null, { x: (bx0 + bx1) / 2, z: (bz0 + bz1) / 2, r: Math.hypot(bx1 - bx0, bz1 - bz0) / 2 + width })) {
    if (o.ref.kind === 'lift') continue;
    if (o.ref.kind === 'building' && BUILDINGS[o.ref.type].onPiste) continue;
    // Wohnhäuser weichen einer Piste, wenn sie so weit hineinragen wie sonst ein eigenes Gebäude stören würde. Schmale Wege
    // führen besser daran vorbei
    if (CURMAP && type === 'piste' && razable(o.ref)) {
      if (pts.some((p) => pointInRect(o, p.x, p.z, Math.max(2, width * 0.3)))) houses.push(o.ref);
      continue;
    }
    for (let k = 0; k < pts.length; k += 2) {
      // echte Häuser (OSM) nur direkt auf der Linie, eigene Gebäude mit Abstand
      if (pointInRect(o, pts[k].x, pts[k].z, o.ref.real ? 2 : width * 0.3)) { res.err = (o.ref.real ? 'Ein Haus' : 'Ein Gebäude') + ' steht im Weg.'; return res; }
    }
  }
  // Bäume
  const treeSet = new Set();
  for (let k = 0; k < pts.length; k++) for (const t of treesNear(G, pts[k].x, pts[k].z, width / 2 + 3)) treeSet.add(t);
  if (type === 'rodel') {
    // Sommerrodelbahn: auch das Aufzugsgleis (RODEL.side daneben) und die beiden Stationen brauchen Platz
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const end = k === 0 || k === pts.length - 1;
      for (const t of treesNear(G, pts[k].x - (b.z - a.z) / L * RODEL.side * 0.6, pts[k].z + (b.x - a.x) / L * RODEL.side * 0.6, end ? 13 : width / 2 + 3 + RODEL.side * 0.6)) treeSet.add(t);
    }
  }
  res.trees = [...treeSet];
  let cost = (def.attraction ? def.base + def.perM * len : len * width * def.perM2) + res.gal.length * GALLERY_COST + bridgeCost(res.bridges, width);
  if (editOf) cost = Math.max(0, cost - (editOf.cost || 0) * 0.85) + 1500;
  res.cost = Math.round(cost + res.trees.length * TREE_CLEAR);
  res.houses = houses;
  for (const d of houses) res.cost += housePrice(d);
  res.ok = true;
  return res;
}

// Galerien einer Strecke: wo sie auf echten Karten Hauptstraße oder Bahn quert. Die Strecke bleibt auf dem Gelände,
// die Straße verschwindet zwischen zwei Portalen darunter. Rückgabe { list: [{ x, z, dx, dz, hw, half }], err }
// (x, z = Mitte auf der Straßenachse, dx/dz = Straßenrichtung, hw = halbe Straßenbreite, half = Abstand der Portale von der Mitte).
// Wird beim Planen (Regeln, Kosten) und beim Zeichnen aufgerufen; im Spielstand steht nichts davon.
function pathGalleries(pts, width) {
  const list = [];
  if (!CURMAP) return { list, err: '' };
  const on = pts.map((p) => Maps.onRoad(CURMAP, p.x, p.z, 2, 8)), n = pts.length;
  for (let i = 0; i < n; i++) {
    if (!on[i]) continue;
    let j = i; while (j + 1 < n && on[j + 1]) j++;
    if (i === 0 || j === n - 1) return { list, err: 'Start und Ziel dürfen nicht auf der Hauptstraße oder der Bahn liegen.' };
    if (j - i + 1 > 4) return { list, err: 'Hauptstraße und Bahn nur kurz queren (dort entsteht eine Galerie), nicht darauf entlang.' };
    const m = pts[(i + j) >> 1], sg = Maps.roadSeg(CURMAP, m.x, m.z, 2, 8);
    if (sg) {
      const L = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]) || 1, dx = (sg[2] - sg[0]) / L, dz = (sg[3] - sg[1]) / L;
      const a = pts[i - 1], b = pts[j + 1], pl = Math.hypot(b.x - a.x, b.z - a.z) || 1, sin = Math.abs((b.x - a.x) * dz - (b.z - a.z) * dx) / pl;
      if (sin < 0.5) return { list, err: 'Zu schräg: Quere Hauptstraße oder Bahn möglichst rechtwinklig.' };
      const t = clamp((m.x - sg[0]) * dx + (m.z - sg[1]) * dz, 0, L);
      list.push({ x: sg[0] + dx * t, z: sg[1] + dz * t, dx, dz, hw: sg[4], half: width / 2 / sin + 10 });
    }
    i = j;
  }
  return { list, err: '' };
}

// Brücken einer Strecke: wo sie auf echten Karten einen Fluss quert (Wasser, das Wege sonst sperrt, aber kein See).
// Die Strecke wird alle 2 m abgetastet, damit auch schmale Flüsse zwischen zwei Streckenpunkten auffallen.
// Rückgabe { list: [{ x0, z0, x1, z1, len }], err }: gerade Brücke von Ufer zu Ufer (je 4 m Auflager an Land).
// Wird beim Planen (Regeln, Kosten) und beim Zeichnen aufgerufen; im Spielstand steht nichts davon.
function pathBridges(pts, width) {
  const list = [];
  if (!CURMAP || pts.length < 2) return { list, err: '' };
  const M = CURMAP, S = [];
  let s = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 2));
    for (let q = 0; q < n; q++) { const t = q / n; S.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, s: s + L * t }); }
    s += L;
  }
  const e = pts[pts.length - 1]; S.push({ x: e.x, z: e.z, s });
  const wet = S.map((p) => !!waterBlocksPath(p.x, p.z)), n = S.length;
  const at = (d) => { let k = 0; while (k + 1 < n - 1 && S[k + 1].s < d) k++; const a = S[k], b = S[k + 1], t = clamp((d - a.s) / ((b.s - a.s) || 1), 0, 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; };
  for (let i = 0; i < n; i++) {
    if (!wet[i]) continue;
    // einzelne trockene Tastpunkte (Sandbank, Rasterkante) gehören noch zur selben Querung
    let j = i; while (j + 1 < n && (wet[j + 1] || (j + 2 < n && wet[j + 2]))) j++;
    if (i === 0 || j === n - 1) return { list, err: 'Start und Ziel dürfen nicht im Wasser liegen.' };
    let river = false;
    for (let k = i; k <= j && !river; k++) if (Maps.maskAt(M, M.flow, S[k].x, S[k].z) || !Maps.maskAt(M, M.lakes, S[k].x, S[k].z)) river = true;
    if (!river) return { list, err: 'Nicht über den See.' };
    const s0 = Math.max(0, S[i].s - 4), s1 = Math.min(s, S[j].s + 4);
    if (s1 - s0 > BRIDGE_MAX) return { list, err: 'Der Fluss ist hier zu breit für eine Brücke (höchstens ' + BRIDGE_MAX + ' m).' };
    const a = at(s0), b = at(s1), L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // die Brücke ist gerade: die Strecke darf über dem Wasser kaum vom Weg zwischen den Ufern abweichen
    let dev = 0;
    for (let k = i; k <= j; k++) dev = Math.max(dev, Math.abs((S[k].x - a.x) * (b.z - a.z) - (S[k].z - a.z) * (b.x - a.x)) / L);
    if (dev > Math.max(3, width * 0.2)) return { list, err: 'Quere den Fluss möglichst gerade (dort entsteht eine Brücke).' };
    list.push({ x0: a.x, z0: a.z, x1: b.x, z1: b.z, len: s1 - s0 });
    i = j;
  }
  return { list, err: '' };
}
function bridgeCost(list, width) { let c = 0; for (const b of list || []) c += BRIDGE_BASE + BRIDGE_PER_M2 * b.len * width; return Math.round(c); }

function buildPath(G, plan, editOf) {
  const def = PATHS[plan.type];
  let p = editOf;
  if (!p) {
    const used = new Set(G.paths.map((q) => q.name));
    const list = plan.type === 'piste' ? PISTE_NAMES : plan.type === 'trail' ? TRAIL_NAMES : plan.type === 'tour' ? ['Gamsspur', 'Gipfelsteig', 'Fellweg', 'Steinbockroute', 'Morgenrot-Spur', 'Firnweg'] : plan.type === 'loipe' ? ['Donautal-Loipe', 'Albloipe', 'Waldrunde', 'Talloipe', 'Sonnenloipe', 'Höhenloipe', 'Panoramaloipe'] : plan.type === 'wander' ? ['Panoramaweg', 'Almweg', 'Höhenweg', 'Murmeltiersteig', 'Enzianweg', 'Sonnensteig', 'Jägersteig', 'Wasserfallweg', 'Gratweg', 'Zirbenweg'] : plan.type === 'schlitten' ? ['Hexenritt', 'Mondscheinbahn', 'Almrodelbahn', 'Kufenflitzer', 'Waldrodelbahn', 'Schlittenhang'] : ['Alpine Coaster', 'Gipfelflitzer', 'Murmelbahn', 'Kurvenrausch'];
    const free = list.filter((n) => !used.has(n));
    p = { id: G.nextId++, kind: 'path', type: plan.type, name: free.length ? pick(free) : def.name + ' ' + (G.paths.length + 1), open: true, closed: '', runsToday: 0, cost: 0 };
    G.paths.push(p); G.byId.set(p.id, p);
  }
  Object.assign(p, { ctrl: plan.ctrl, width: plan.width, pts: plan.pts, len: plan.len, diff: plan.diff, drop: plan.drop });
  delete p.cum; // Streckenmaß der Langläufer und Rodler: nach einer Änderung neu aufbauen
  p.cost = (editOf ? editOf.cost : 0) + plan.cost;
  const n = p.pts.length;
  p.cum = null; // Längentabelle (Loipe, Rodelbahnen) nach einem Umbau neu rechnen
  const oldG = p.groom, oldC = p.cannon;
  p.groom = new Float32Array(n).fill(1);
  p.cannon = new Float32Array(n);
  if (oldG) for (let k = 0; k < n; k++) { const q = Math.min(oldG.length - 1, Math.round(k * oldG.length / n)); p.groom[k] = oldG[q]; p.cannon[k] = oldC[q]; }
  felsSync(G);
  for (const t of plan.trees) cutTree(G, t);
  razeHouses(G, plan.houses);
  for (const d of plan.houses || []) refreshLiftsNear(G, d.x, d.z, Math.max(d.w, d.d)); // Stützen wie nach dem Laden
  pay(G, plan.cost, 'build');
  return p;
}

// ---------- Lifte ----------
function planLift(G, type, a, b, editOf, opts) {
  const def = LIFTS[type];
  opts = opts || { color: def.color, extras: [] };
  const res = { ok: false, err: '', type, a: { ...a }, b: { ...b }, len: 0, rise: 0, cost: 0, warn: '', opts };
  if (th(G, a.x, a.z) > th(G, b.x, b.z)) { res.a = { ...b }; res.b = { ...a }; }
  a = res.a; b = res.b;
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  res.len = len; res.rise = th(G, b.x, b.z) - th(G, a.x, a.z);
  res.cost = liftCost(def, len, opts.extras);
  if (editOf) res.cost = Math.max(0, Math.round(res.cost - editOf.cost * 0.85) + 3000);
  res.instant = instantBuild(G, 'lift', type, editOf);
  res.days = res.instant ? 0 : LDAYS[type] || 4;
  if (editOf && editOf.type === type && res.days) res.days = Math.max(1, Math.ceil(res.days / 3));
  if (opts.express && res.days) { res.cost = Math.round(res.cost * (1 + EXPRESS)); res.days = buildDays(res.days, true); }
  if (def.minStars && !isSandbox(G) && G.reputation * 5 < def.minStars - 0.05) { res.err = def.name + ' gibt es erst ab ' + String(def.minStars).replace('.', ',') + ' Sternen Bewertung.'; return res; }
  if (len < def.minLen) { res.err = 'Zu kurz (mind. ' + def.minLen + ' m).'; return res; }
  if (len > def.maxLen) { res.why = 'lang'; res.err = 'Zu lang: ' + def.name + ' schafft höchstens ' + fmtNum(def.maxLen) + ' m.'; return res; }
  if (res.rise < 8) { res.why = 'flach'; res.err = 'Der Lift muss bergauf führen.'; return res; }
  if (res.rise / len > (def.maxSlope || (def.ground ? 0.6 : 1.2))) { res.why = 'steil'; res.err = 'Zu steil für diese Anlage.'; return res; }
  for (const p of [a, b]) {
    if (!inPlay(p.x, p.z)) { res.err = 'Außerhalb des Skigebiets.'; return res; }
    if (!isOwned(G, p.x, p.z)) { res.err = 'Dieses Gelände gehört dir noch nicht. Kaufe es unter „Land“.'; return res; }
    if (inVillage(p.x, p.z)) { res.err = 'Nicht mitten ins Dorf bauen.'; return res; }
    if (inLake(p.x, p.z)) { res.err = 'Nicht in den See bauen.'; return res; }
  }
  const fake = { type, a, b };
  const obs = obstacles(G, editOf, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: len / 2 + 60 });
  const linked = (o) => editOf && o.ref.kind === 'lift' && (o.ref.id === editOf.prev || o.ref.id === editOf.next);
  const houses = new Set(); // Wohnhäuser, die den Stationen weichen (beim Laden räumt clearDecorAtLifts denselben Umkreis)
  for (const s of liftStations(fake)) for (const o of obs) {
    if (linked(o)) continue;
    if (CURMAP && razable(o.ref)) { if (obbOverlap(s, o, DECOR_LIFT_PAD)) houses.add(o.ref); continue; }
    if (obbOverlap(s, o, 2)) { res.err = 'Eine Station ist blockiert.'; return res; }
  }
  // Zip-Lines: wo sich die Seile kreuzen, mindestens ZIP.lift m übereinander (wie umgekehrt in planZip)
  for (const q of G.buildings) {
    if (!BUILDINGS[q.type].zip) continue;
    const zr = zipOf(q), hit = segCross(a.x, a.z, b.x, b.z, zr.x0, zr.z0, zr.x1, zr.z1);
    if (!hit) continue;
    if (!fake.supports) { fake.g = liftGeom(G, fake); fake.supports = liftSupports(G, fake); }
    if (Math.abs(cableY(fake, hit[0]) - zipY(zr, hit[1])) < ZIP.lift) { res.err = 'Zu nah am Seil einer Zip-Line.'; return res; }
  }
  // Seilverlauf prüfen: Zwischenpunkte im eigenen Gelände
  for (let f = 0.1; f < 1; f += 0.1) if (!isOwned(G, lerp(a.x, b.x, f), lerp(a.z, b.z, f))) { res.err = 'Die Trasse führt über fremdes Gelände.'; return res; }
  // Schlepplifte und Förderbänder ziehen am Boden: nicht über Häuser und nicht übers Wasser (Seilbahnen schweben darüber)
  if (def.ground && !def.rail) {
    for (let s = 10; s < len - 10; s += 10) { const e = waterBlocksPath(lerp(a.x, b.x, s / len), lerp(a.z, b.z, s / len)); if (e) { res.err = e; return res; } }
    fake.g = liftGeom(G, fake);
    if (liftRoofs(G, fake, liftTrack(type) + 1).some((r) => r.f1 > 0.02 && r.f0 < 0.98)) { res.err = 'Ein ' + def.name + ' kann nicht über Gebäude führen.'; return res; }
  }
  res.inValley = inValley(G, a.x, a.z);
  res.houses = [...houses];
  for (const d of res.houses) res.cost += housePrice(d);
  res.ok = true;
  return res;
}

// ---------- Lifte mit Mittelstationen ----------
// Jeder Abschnitt ist ein eigener Lift (eigene Seilschleife), verbunden über prev/next.
// Gäste können an der Mittelstation aus- und umsteigen.
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
// Farbe einer Bahn: gebietsweite Wahl, sonst die Farbe aus alten Spielständen, sonst die des Lifttyps
function liftCol(G, l) { return G.liftColor ?? (l.opts && l.opts.color) ?? LIFTS[l.type].color; }
function midBelow(G, l) { const p = l.prev && G.byId && G.byId.get(l.prev); return p && !p.removed && Math.hypot(p.b.x - l.a.x, p.b.z - l.a.z) < 12 ? p : null; }
function liftChain(G, l) {
  let f = l; for (let g = 0; g < 8 && midBelow(G, f); g++) f = midBelow(G, f);
  const out = [f];
  for (let g = 0; g < 8; g++) { const n = out[out.length - 1].next && G.byId.get(out[out.length - 1].next); if (!n || n.removed || midBelow(G, n) !== out[out.length - 1]) break; out.push(n); }
  return out;
}
// P: Punkte von der Tal- zur Bergstation, dazwischen Mittelstationen; jeder Abschnitt muss bergauf führen
function planLiftChain(G, type, P, editOf, opts) {
  if (P.length <= 2) { const r = planLift(G, type, P[0], P[1], editOf, opts); r.sections = [r]; return r; }
  const secs = [];
  for (let i = 0; i < P.length - 1; i++) {
    const r = planLift(G, type, P[i], P[i + 1], null, opts);
    if (r.ok && Math.hypot(r.a.x - P[i].x, r.a.z - P[i].z) > 0.5) { r.ok = false; r.err = 'Der Abschnitt führt bergab – Mittelstationen müssen höher liegen als die Station davor.'; }
    secs.push(r);
  }
  const seen = new Set();
  for (const r of secs) if (r.houses) r.houses = r.houses.filter((d) => { if (seen.has(d)) { r.cost -= housePrice(d); return false; } seen.add(d); return true; });
  const bad = secs.findIndex((r) => !r.ok);
  const res = {
    ok: bad < 0, err: bad < 0 ? '' : (ROMAN[bad] ? 'Abschnitt ' + ROMAN[bad] + ': ' : '') + secs[bad].err, why: bad < 0 ? undefined : secs[bad].why, type, opts,
    a: { ...P[0] }, b: { ...P[P.length - 1] }, sections: secs,
    len: secs.reduce((s, r) => s + r.len, 0), rise: secs.reduce((s, r) => s + r.rise, 0), cost: secs.reduce((s, r) => s + r.cost, 0),
    instant: secs[0].instant, inValley: secs[0].inValley, houses: [...seen],
  };
  if (res.instant) for (const r of secs) { r.instant = true; r.days = 0; }
  res.days = Math.max(...secs.map((r) => r.days || 0));
  return res;
}
function buildLiftChain(G, plan, editOf) {
  if (plan.sections.length <= 1) return [buildLift(G, plan, editOf)];
  const ls = plan.sections.map((sec) => buildLift(G, sec));
  const base = ls[0].name;
  ls.forEach((l, i) => { l.name = base + ' ' + ROMAN[i]; if (i) { l.prev = ls[i - 1].id; ls[i - 1].next = l.id; } });
  return ls;
}

// Einebnung für etwas neu Gebautes, auf Zentimeter gerundet wie im Spielstand (serialize): Sonst kann nach dem Laden ein Geländepunkt am Rand
// der Fläche auf die andere Seite fallen, und das Gelände sieht dort anders aus als beim Bauen
const levelOp = (o) => { for (const k of ['x', 'z', 'w', 'd', 'rot']) o[k] = Math.round(o[k] * 100) / 100; return o; };
function buildLift(G, plan, editOf) {
  let l = editOf;
  if (!l) {
    const used = new Set(G.lifts.map((q) => q.name));
    const free = LIFT_NAMES.filter((n) => !used.has(n));
    l = { id: G.nextId++, kind: 'lift', type: plan.type, name: free.length ? pick(free) : 'Lift ' + (G.lifts.length + 1), open: true, cost: 0, ridesToday: 0, broken: 0 };
    G.lifts.push(l); G.byId.set(l.id, l);
  }
  l.type = plan.type;
  l.opts = { color: plan.opts.color, extras: [...plan.opts.extras] };
  l.build = plan.days ? { days: plan.days, total: plan.days, upgrade: !!editOf } : null;
  l.a = { ...plan.a }; l.b = { ...plan.b };
  l.cost = (editOf ? editOf.cost : 0) + plan.cost;
  razeHouses(G, plan.houses);
  if (editOf && editOf.type !== plan.type) l.age = 0; // neue Bahn (Modernisierung): kein Verschleiß
  const def = LIFTS[l.type];
  for (const s of liftStations(l)) {
    const op = levelOp({ x: s.x, z: s.z, w: s.w, d: s.d, rot: s.rot, pad: 6 });
    applyLevel(G, op, true); G.levels.push(op); felsSync(G);
    for (const t of treesInRect(G, s.x, s.z, s.w, s.d, s.rot, 4)) cutTree(G, t);
    refreshLiftsNear(G, s.x, s.z, s.w); // eingeebnetes Gelände unter anderen Liften
  }
  for (const t of liftTrees(G, l)) cutTree(G, t);
  pay(G, plan.cost, 'build');
  initLiftRuntime(G, l);
  return l;
}

// Schneise unter der Bahn: Bäume sind meist höher als das Seil, deshalb wird die ganze Trasse gerodet
// (beide Seile plus Abstand für Sessel und Kabinen). Rückgabe: Baumnummern, auch schon gefällte.
function liftWidth(type) { const d = LIFTS[type]; return d.rail ? 14 : d.ground ? 10 : liftTrack(type) * 2 + 9; }
function liftTrees(G, l) {
  return treesInRect(G, (l.a.x + l.b.x) / 2, (l.a.z + l.b.z) / 2, Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z), liftWidth(l.type), Math.atan2(l.b.z - l.a.z, l.b.x - l.a.x), 2);
}

// Lage der Trasse: Stationen, Höhen, Länge, Richtung
function liftGeom(G, l) {
  const ay = th(G, l.a.x, l.a.z), by = th(G, l.b.x, l.b.z), len = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z);
  return { ax: l.a.x, az: l.a.z, ay, bx: l.b.x, bz: l.b.z, by, len, dx: (l.b.x - l.a.x) / len, dz: (l.b.z - l.a.z) / len, ang: Math.atan2(l.b.z - l.a.z, l.b.x - l.a.x) };
}
function initLiftRuntime(G, l) {
  const def = LIFTS[l.type];
  l.g = liftGeom(G, l);
  const len = l.g.len;
  l.supports = liftSupports(G, l);
  l.cars = [];
  if (def.shuttle) {
    l.cars.push({ pos: 0, dir: 1, riders: [] }, { pos: len, dir: -1, riders: [] });
    l.phase = 'dwell'; l.t = def.dwell;
  } else {
    const loop = len * 2;
    const nc = Math.max(2, Math.floor(loop / def.spacing));
    for (let k = 0; k < nc; k++) l.cars.push({ s: (k * loop) / nc, riders: [], kind: def.carrier === 'kombi' && k % 3 === 2 ? 'gondola' : 'main' });
  }
  l.queue = [];
  l.ridesToday = l.ridesToday || 0; l.waitSum = l.waitSum || 0; l.waitN = l.waitN || 0;
}
// Seilhöhe (Welt-y) bei Anteil f
function cableY(l, f) { return cableAt(l.supports, LIFTS[l.type], l.g.len, f); }
function cableAt(S, d, len, f) {
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1];
    if (f <= b.f || i === S.length - 2) {
      const u = clamp((f - a.f) / (b.f - a.f || 1), 0, 1);
      return lerp(a.top, b.top, u) - cableSag(d, (b.f - a.f) * len, u);
    }
  }
  return S[0].top;
}
// Durchhang des Seils im Feld zwischen zwei Stützen (Spannweite span Meter) an der Stelle u (0 … 1)
function cableSag(d, span, u) {
  return (d.ground ? 0.5 : d.pylon === 'lattice' ? 6 : 2.5) * 4 * u * (1 - u) * Math.min(d.pylon === 'lattice' ? 6 : 3, span / 60);
}
// Abstand des Seils über Gelände und Dächern: Bügel, Sessel oder Kabine hängen darunter, dazu Luft
function liftClear(d) { const hang = CARRIER_HANG[d.carrier] || 4; return d.ground ? hang + 1 : Math.max(d.pylonH * 0.55, hang + 2); }

// Gebäude, Ortshäuser und Ferienhäuser unter der Trasse (halbe Breite hw): Lage längs der Trasse (f0 … f1),
// Grundriss und Dachhöhe (Welt-y)
function liftRoofs(G, l, hw) {
  const g = l.g, out = [];
  const add = (o, base, h) => {
    if (distSeg(o.x, o.z, g.ax, g.az, g.bx, g.bz)[0] > hw + Math.max(o.w, o.d) * 0.75) return;
    let s0 = Infinity, s1 = -Infinity, q0 = Infinity, q1 = -Infinity;
    for (const [cx, cz] of rectCorners(o)) {
      const s = (cx - g.ax) * g.dx + (cz - g.az) * g.dz, q = (cz - g.az) * g.dx - (cx - g.ax) * g.dz;
      s0 = Math.min(s0, s); s1 = Math.max(s1, s); q0 = Math.min(q0, q); q1 = Math.max(q1, q);
    }
    if (q1 < -hw || q0 > hw || s1 < 0 || s0 > g.len) return;
    out.push({ f0: s0 / g.len, f1: s1 / g.len, top: base + h, o });
  };
  // Grundfläche wie beim Zeichnen: Ortshäuser stehen auf der tiefsten Ecke, alles andere auf der Mitte
  const low = (o) => Math.min(th(G, o.x, o.z), ...rectCorners(o).map(([x, z]) => th(G, x, z)));
  for (const b of G.buildings) {
    const H = BUILD_H[b.type] || [12];
    for (const f of bFoot(b)) add(f, th(G, f.x, f.z), H[Math.min(H.length, b.level || 1) - 1]);
  }
  // viele echte Häuser: nur die Rasterzellen entlang der Trasse abfragen
  let decor = G.decor;
  if (decor.length >= 400) {
    const near = decorNear(G), set = new Set();
    for (let s = 0; s <= g.len + 50; s += 100) for (const o of near(g.ax + g.dx * Math.min(s, g.len), g.az + g.dz * Math.min(s, g.len), 50 + hw)) set.add(o);
    decor = set;
  }
  for (const o of decor) {
    if (o.yard) continue; // Hof eines besonderen Gebäudes: nur Fläche, kein Dach (das Haus selbst steht als eigener Eintrag da)
    if (!CURMAP) add(o, th(G, o.x, o.z), o.kind === 'kirche' ? CHURCH_H : o.kind === 'bus' ? 4 : (HOUSE_H[o.v] || 10) * 1.15);
    // echte Orte (makeTownBlocks): Wandhöhe plus Dach und Kamin; Kirchen nach Größe skaliert
    else if (o.top) add(o, o.y0 || low(o), o.top + 1);
    else if (o.eH) add(o, o.y0 || low(o), o.eH + o.rise + 1.3); // amtliche Höhe samt Kamin
    else if (o.kind === 'kirche') add(o, low(o), CHURCH_H * clamp(Math.sqrt(o.w * o.d) / 20, 0.6, 1.3));
    else add(o, low(o), (o.big ? clamp(6 + o.w * o.d / 160, 9, 17) + Math.min(o.d * 0.375, 4.5) : 5.2 + (o.h % 3) * 1.25 + Math.min(o.d * 0.375, 3.8)) + 1);
  }
  if (G.village && G.village.houses) for (const o of villageBuilt(G)) add(o, th(G, o.x, o.z), (HOUSE_H[o.v] || 10) * (o.v >= 4 ? 1.15 : 1.25));
  return out;
}

// Stützen eines Lifts (l.g muss stehen): Seil, Bügel, Sessel und Kabinen halten überall liftClear über dem Gelände
// (auch seitlich an den Seilen) und über Dächern. Ausgangslage sind gleichmäßig verteilte Stützen; an der
// schlimmsten Stelle wird eine Nachbarstütze erhöht oder, wenn sie dafür zu hoch würde, eine neue Stütze gesetzt
// (nicht auf Dächer, nicht ins Wasser). Beides hebt das Seil nirgends ab, deshalb wird es mit jedem Schritt besser.
// Stützen werden nicht gespeichert: Beim Laden und nach Bauten in der Nähe (refreshLiftsNear) neu berechnet.
const PYLON_RAMPX = 10; // Gittermasten: Anstieg des Bodenabstands vor den Stationen (× Abstand statt × 4)
function liftSupports(G, l) {
  const d = LIFTS[l.type], g = l.g, len = g.len, stH = STATION_H[d.station];
  const S = [{ f: 0, x: g.ax, z: g.az, ground: g.ay, top: g.ay + stH, station: true }];
  const end = { f: 1, x: g.bx, z: g.bz, ground: g.by, top: g.by + stH, station: true };
  if (d.pylon === 'none' || d.rail) { S.push(end); return S; }
  const clear = liftClear(d), tr = liftTrack(l.type), hw = tr + 3;
  // Mindesthöhe des Seils je Messpunkt (alle 4 m); in den Stationen keine, davor ansteigend bis zum vollen Abstand
  const N = Math.max(8, Math.ceil(len / 4)), R = new Float64Array(N + 1);
  // Gittermasten (3S, Pendelbahn) halten weit mehr Abstand zum Gelände als nötig, damit sie hoch über dem Tal schweben;
  // vor den Stationen wächst dieser Abstand langsamer (RAMPX), sonst stünde gleich neben der Station ein 50-m-Mast
  const half = liftStations(l)[0].w / 2, ramp = Math.max(40, clear * (d.pylon === 'lattice' ? PYLON_RAMPX : 4)), cs = Math.min(clear, stH * 0.7);
  for (let k = 0; k <= N; k++) {
    const s = k / N * len, ds = Math.min(s, len - s);
    if (ds <= half) { R[k] = -Infinity; continue; }
    const x = g.ax + g.dx * s, z = g.az + g.dz * s;
    const ground = Math.max(th(G, x, z), th(G, x - g.dz * tr, z + g.dx * tr), th(G, x + g.dz * tr, z - g.dx * tr));
    R[k] = ground + (ds - half >= ramp ? clear : cs + (clear - cs) * (ds - half) / ramp);
  }
  const roofs = liftRoofs(G, l, hw);
  // über Dächern genügt Luft unter Sessel oder Kabine (bei den großen Bahnen weit weniger als der Abstand zum Gelände),
  // vor den Stationen wie beim Gelände ansteigend: sonst verlangte ein Haus neben der Station einen Riesenmast davor
  const hang = CARRIER_HANG[d.carrier] || 4, roofClear = Math.min(clear, hang + 4);
  for (const r of roofs) for (let k = Math.max(0, Math.floor(r.f0 * N)); k <= Math.min(N, Math.ceil(r.f1 * N)); k++) {
    if (R[k] === -Infinity) continue;
    const ds = Math.min(k, N - k) / N * len - half, c0 = Math.min(roofClear, hang + 1.5);
    R[k] = Math.max(R[k], r.top + (ds >= ramp ? roofClear : c0 + (roofClear - c0) * Math.max(0, ds) / ramp));
  }
  const Rat = (f) => R[clamp(Math.round(f * N), 0, N)];
  // übliche Stützenhöhe: nahe den Stationen niedriger (ab 40 % der vollen Höhe), das Seil steigt von der Station weg an.
  // Wo Gelände oder Dächer mehr verlangen, erhöht die Schleife unten ohnehin.
  const rampH = Math.max(60, d.pylonH * 5);
  const stdH = (f) => d.ground ? d.pylonH : d.pylonH * Math.min(1, 0.4 + 0.6 * Math.max(0, Math.min(f, 1 - f) * len - half) / rampH);
  // Stützenplatz: nicht auf Dächern, nicht im Wasser; sonst ein Stück entlang der Trasse ausweichen (zwischen lo und hi)
  const spot = (f, lo, hi) => {
    for (const off of [0, 5, -5, 10, -10, 15, -15, 20, -20, 30, -30, 40, -40]) {
      const ff = f + off / len; if (ff < lo || ff > hi) continue;
      const x = g.ax + g.dx * ff * len, z = g.az + g.dz * ff * len;
      if (inLake(x, z) || roofs.some((r) => pointInRect(r.o, x, z, 3))) continue;
      return { f: ff, x, z, ground: th(G, x, z) };
    }
    return null;
  };
  const sp = d.pylonSp || 120, n = Math.max(0, Math.round(len / sp) - 1);
  for (let k = 1; k <= n; k++) {
    const p = spot(k / (n + 1), (k - 0.5) / (n + 1), (k + 0.5) / (n + 1));
    if (p) { p.top = Math.max(p.ground + stdH(p.f), Rat(p.f) + 0.3); S.push(p); }
  }
  S.push(end);
  const maxH = d.pylonH * (d.ground ? 1.3 : 2.2), minGap = (d.ground ? 10 : Math.min(sp * 0.25, 40)) / len;
  // schlimmste Stelle je Spannfeld: wie weit liegt das Seil unter der Mindesthöhe? (nach jeder Änderung nur die
  // betroffenen Felder neu)
  // needA/needB: so weit müsste die Stütze am Anfang/Ende allein steigen, damit das ganze Feld frei ist
  const spanLack = (i) => {
    const a = S[i], b = S[i + 1], span = (b.f - a.f) * len, w = { lack: 0.05, k: -1, u: 0, needA: 0, needB: 0 };
    for (let k = Math.ceil(a.f * N); k <= Math.min(N, Math.floor(b.f * N)); k++) {
      if (R[k] === -Infinity) continue;
      const u = (k / N - a.f) / (b.f - a.f || 1), lack = R[k] - (lerp(a.top, b.top, u) - cableSag(d, span, u));
      if (lack <= 0.05) continue;
      if (lack > w.lack) { w.lack = lack; w.k = k; w.u = u; }
      w.needA = Math.max(w.needA, u < 0.98 ? lack / (1 - u) : Infinity); w.needB = Math.max(w.needB, u > 0.02 ? lack / u : Infinity);
    }
    return w;
  };
  const W = [], tried = new Set(); // tried: Plätze, an denen schon eine Stütze dicht an eine Engstelle gesetzt wurde
  for (let i = 0; i < S.length - 1; i++) W.push(spanLack(i));
  for (let it = 0; it < 150; it++) {
    let wi = -1;
    for (let i = 0; i < W.length; i++) if (W[i].k >= 0 && (wi < 0 || W[i].lack > W[wi].lack)) wi = i;
    if (wi < 0) break;
    const { lack: worst, u: wu, needA, needB } = W[wi], a = S[wi], b = S[wi + 1], f = W[wi].k / N;
    const redo = (i0, i1) => { for (let i = Math.max(0, i0); i <= Math.min(W.length - 1, i1); i++) W[i] = spanLack(i); };
    // Stützen erhöhen (eine oder beide Nachbarn): die Variante mit der geringsten Überhöhe
    let best = null;
    const raise = (list) => {
      if (list.some(([s, dl]) => s.station || !isFinite(dl) || s.top + dl - s.ground > maxH)) return;
      const over = Math.max(...list.map(([s, dl]) => s.top + dl - s.ground - d.pylonH));
      if (!best || over < best.over) best = { over, list };
    };
    raise([[b, needB]]);
    raise([[a, needA]]);
    raise([[a, worst], [b, worst]]);
    // neue Stütze, wenn Erhöhen nicht reicht oder die Stütze deutlich höher als üblich würde (Schlepplifte: fast immer)
    const p = (!best || best.over > d.pylonH * (d.ground ? 0.1 : 0.4)) && spot(f, a.f + minGap, b.f - minGap);
    const put = (q) => { q.top = Math.max(q.ground + stdH(q.f), Rat(q.f) + 0.3, cableAt(S, d, len, q.f)); S.splice(wi + 1, 0, q); W.splice(wi, 0, null); redo(wi, wi + 1); };
    if (p) { put(p); continue; }
    if (best) { for (const [s, dl] of best.list) s.top += dl; redo(wi - 1, wi + 1); continue; }
    // weder noch (zu eng für eine neue Stütze im üblichen Abstand): lieber eine Stütze dicht an die Engstelle – auch
    // kurz vor die Station – als die Nachbarstütze ins Uferlose zu erhöhen (bis 2.x standen so 50 bis 190 m hohe Masten
    // vor Stationen, wenn gleich dahinter ein Haus oder eine Geländekante lag)
    const lo2 = a.f + (a.station ? half + 5 : 8) / len, hi2 = b.f - (b.station ? half + 5 : 8) / len, p2 = hi2 > lo2 && spot(clamp(f, lo2, hi2), lo2, hi2);
    if (p2 && !tried.has(Math.round(p2.f * len))) { tried.add(Math.round(p2.f * len)); put(p2); continue; }
    // letzter Ausweg (Haus oder Felsstufe unmittelbar an der Station, kein Platz für eine Stütze): die Nachbarstütze
    // erhöhen, so hoch es eben sein muss; zwischen zwei Stationen geht nichts
    // (die Seite, die weniger steigen muss: liegt die Engstelle dicht an einer Stütze, wüchse die andere ins Uferlose)
    const ra = !a.station && isFinite(needA), rb = !b.station && isFinite(needB);
    if (ra && (!rb || needA <= needB)) a.top += needA;
    else if (rb) b.top += needB;
    else { W[wi].k = -1; continue; }
    redo(wi - 1, wi + 1);
  }
  return S;
}
// Gebäude gebaut, versetzt, ausgebaut oder abgerissen, Dorf gewachsen: Stützen der Lifte in der Nähe (ohne x: aller Lifte)
// neu setzen. Betrifft nur die Darstellung; Fahrzeuge und Gäste laufen weiter.
function refreshLiftsNear(G, x, z, r = 0) {
  for (const l of G.lifts) if (l.g && (x === undefined || distSeg(x, z, l.a.x, l.a.z, l.b.x, l.b.z)[0] < r + 40)) l.supports = liftSupports(G, l);
}

// ---------- Bauzeit ----------
// Startbonus: erster Lift und erste Gastronomie in der Karriere sind sofort fertig
function instantBuild(G, kind, type, editOf) {
  if (isSandbox(G)) return true;
  if (kind === 'lift') return !editOf && !G.lifts.some((l) => !l.feeder);
  if (kind === 'move') return true;
  return BUILDINGS[type].cat === 'gastro' && !G.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro');
}
function buildDays(days, express) { return express ? Math.max(1, Math.ceil(days / 2)) : days; }

// ---------- Zeitmessanlage: Rennstrecke auf einem geraden Pistenstück ----------
// Sucht zur angetippten Stelle (x, z) ein gerades, COURSE_LEN m langes Stück der nächsten Piste, das diese Stelle
// enthält – möglichst mittig. Ergebnis: Mitte und Richtung (Start oben, Ziel unten, lokal −z → +z) oder err.
// Auch ohne passendes Stück steht in rot die Richtung der Piste an dieser Stelle (alte Spielstände).
function planCourse(G, x, z) {
  const name = BUILDINGS.zeitmessung.name, L = COURSE_LEN;
  let p = null, nd = 1e9;
  for (const q of G.paths) {
    if (q.type !== 'piste') continue;
    const [d] = distToPath(q, x, z);
    if (d < q.width / 2 && d < nd) { nd = d; p = q; }
  }
  if (!p) return { err: name + ' gehört auf eine Piste.' };
  const P = p.pts, cum = [0];
  for (let k = 1; k < P.length; k++) cum.push(cum[k - 1] + Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z));
  const total = cum[cum.length - 1];
  let s = 0, bd = 1e9;
  for (let k = 0; k < P.length - 1; k++) {
    const [d, u] = distSeg(x, z, P[k].x, P[k].z, P[k + 1].x, P[k + 1].z);
    if (d < bd) { bd = d; s = cum[k] + u * (cum[k + 1] - cum[k]); }
  }
  const at = (t) => {
    t = clamp(t, 0, total);
    let k = 0; while (k < P.length - 2 && cum[k + 1] < t) k++;
    const u = clamp((t - cum[k]) / (cum[k + 1] - cum[k] || 1), 0, 1);
    return { x: lerp(P[k].x, P[k + 1].x, u), z: lerp(P[k].z, P[k + 1].z, u) };
  };
  // Richtung bergab (Start → Ziel) als Drehung: lokal +z zeigt von A nach B
  const rotOf = (A, B) => { const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1; return Math.atan2(-dx / l, dz / l); };
  const res = { p, rot: rotOf(at(s - 10), at(s + 10)) };
  if (total < L) { res.err = 'Die Piste ist zu kurz: Die Rennstrecke braucht ' + L + ' m gerade Piste.'; return res; }
  const tol = Math.max(COURSE_BEND, p.width * 0.25);
  // mögliche Startpunkte s0 (in 10-m-Schritten), die angetippte Stelle liegt mindestens 20 m innerhalb der Strecke
  const lo = Math.max(0, s - L + 20), hi = Math.min(total - L, s - 20), mid = clamp(s - L / 2, lo, hi);
  const cand = [];
  for (let t = lo; t <= hi + 0.01; t += 10) cand.push(t);
  if (hi >= lo) cand.push(mid);
  cand.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  for (const s0 of cand) {
    const A = at(s0), B = at(s0 + L), dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1;
    let dev = 0;
    for (let t = 10; t < L; t += 10) { const q = at(s0 + t); dev = Math.max(dev, Math.abs((q.x - A.x) * dz - (q.z - A.z) * dx) / l); }
    if (dev > tol || l < L * 0.98) continue;
    const up = th(G, A.x, A.z) >= th(G, B.x, B.z);
    return { ok: true, p, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, rot: up ? rotOf(A, B) : rotOf(B, A) };
  }
  res.err = 'Die Piste ist hier nicht gerade genug: Die Rennstrecke braucht ' + L + ' m gerade Piste für Start und Ziel.';
  return res;
}
// Rennstrecke: Starthaus (−) und Ziel (+) liegen so weit vor/hinter der Mitte (lokal z)
const COURSE_END = COURSE_LEN / 2 - 10;
// Grundflächen zum Antippen und unter Liftseilen: bei der Rennstrecke nur Start- und Zielbereich, sonst das ganze Gebäude
function bFoot(b) {
  const d = BUILDINGS[b.type];
  if (d.zip) return [{ x: b.x, z: b.z, w: d.w, d: d.d, rot: b.rot }, { x: b.ex, z: b.ez, w: d.w, d: d.d, rot: b.rot }];
  if (!d.course) return [{ x: b.x, z: b.z, w: d.w, d: d.d, rot: b.rot }];
  const s = Math.sin(b.rot), c = Math.cos(b.rot);
  return [-COURSE_END, COURSE_END].map((lz) => ({ x: b.x - lz * s, z: b.z + lz * c, w: d.w + 4, d: 22, rot: b.rot }));
}

// ---------- Zip-Line: Seil zwischen Start- und Landeturm ----------
// x0/z0 Start, x1/z1 Landung, y0/y1 Boden der Plattformen. Ergebnis mit Turmspitzen (y0, y1), Länge und Richtung.
function zipRope(x0, z0, y0, x1, z1, y1) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
  return { x0, z0, x1, z1, y0: y0 + ZIP.top[0], y1: y1 + ZIP.top[1], len, dx: dx / len, dz: dz / len };
}
// Seilhöhe bei Anteil u (0 = Start, 1 = Landung): Gerade zwischen den Turmspitzen minus Durchhang
const zipY = (r, u) => lerp(r.y0, r.y1, u) - ZIP.sag * r.len * 4 * u * (1 - u);
const zipOf = (b) => zipRope(b.x, b.z, b.y, b.ex, b.ez, b.ey ?? b.y); // gebaute Zip-Line (b.y, b.ey: Plattformböden)

// ---------- Gleitschirm-Startplatz ----------
// Landewiese: neben der nächsten Talstation, sonst beim Ankunftsort. Nicht gespeichert (sim.js airPos merkt sie sich am
// Gebäude, buildNav setzt das zurück)
function flyLanding(G, x, z) {
  let best = null, bd = Infinity;
  for (const l of (G.nav && G.nav.valleyLifts) || []) { if (!l.g) continue; const d = Math.hypot(l.a.x - x, l.a.z - z); if (d < bd) { bd = d; best = l; } }
  if (best) return { x: best.a.x - best.g.dx * 70 - best.g.dz * 40, z: best.a.z - best.g.dz * 70 + best.g.dx * 40 };
  return { x: SPAWN.x, z: SPAWN.z - 70 };
}
// Bauregeln: hoch genug über dem Tal, steiler Hang, freier Abflug talwärts, Landewiese in Gleitweite.
// Ergebnis: rot (Rampe zeigt in die Falllinie, lokal +z talwärts), land (Landewiese) oder err
function planFly(G, x, z) {
  const [gx, gz] = tgrad(G, x, z), gl = Math.hypot(gx, gz), y = th(G, x, z), res = {};
  const ux = gl > 1e-6 ? -gx / gl : 0, uz = gl > 1e-6 ? -gz / gl : 1;
  if (gl > 1e-6) res.rot = Math.atan2(-ux, uz);
  if (y - BASE_ALT < FLY.minH) { res.err = 'Der Startplatz muss mindestens ' + FLY.minH + ' m über dem Tal liegen.'; return res; }
  if (gl < FLY.slope) { res.err = 'Hier ist der Hang zu flach zum Starten.'; return res; }
  const ax = x + ux * FLY.ahead, az = z + uz * FLY.ahead;
  if (y - th(G, ax, az) < FLY.drop) { res.err = 'Kein freier Abflug: Vor der Rampe muss der Hang deutlich abfallen.'; return res; }
  for (const l of G.lifts) for (let f = 0; f <= 1; f += 0.1) {
    if (distSeg(lerp(x, ax, f), lerp(z, az, f), l.a.x, l.a.z, l.b.x, l.b.z)[0] < FLY.lift) { res.err = 'Ein Liftseil ist im Weg – die Flieger brauchen freien Luftraum.'; return res; }
  }
  const L = flyLanding(G, x, z);
  if (Math.hypot(L.x - x, L.z - z) > FLY.glide * (y - th(G, L.x, L.z))) { res.err = 'Zu weit vom Tal – die Flieger kämen nicht bis zur Landewiese.'; return res; }
  res.land = L; res.ok = true;
  return res;
}

// ---------- Gebäude ----------
function planBuilding(G, type, x, z, rot, moveOf) {
  const def = BUILDINGS[type];
  const res = { ok: false, err: '', type, x, z, rot, cost: moveOf ? 2500 : def.cost, trees: [] };
  if (unlockLocked(G, def)) { res.err = def.name + ' gibt es erst ab ' + unlockLabel(def) + '.'; return res; }
  if (def.zip) { res.err = def.name + ': Start und Landung mit dem Zwei-Punkt-Werkzeug setzen.'; return res; } // planZip
  res.instant = instantBuild(G, moveOf ? 'move' : 'building', type);
  res.days = res.instant ? 0 : BDAYS[type] || 2;
  // Rennstrecke: rastet auf ein gerades Pistenstück ein, Lage und Richtung kommen von der Piste
  if (def.course) {
    const c = planCourse(G, x, z);
    if (!c.ok) { res.err = c.err; return res; }
    x = res.x = c.x; z = res.z = c.z; rot = res.rot = c.rot; res.snapped = true;
  }
  // Gleitschirm-Startplatz: Rampe dreht sich von selbst talwärts
  if (def.fly) {
    const f = planFly(G, x, z);
    if (f.rot !== undefined) { rot = res.rot = f.rot; res.snapped = true; }
    if (f.err) { res.err = f.err; return res; }
    res.land = f.land;
  }
  const o = { x, z, w: def.w, d: def.d, rot };
  for (const [cx, cz] of rectCorners(o)) {
    if (!inPlay(cx, cz)) { res.err = 'Außerhalb des Skigebiets.'; return res; }
    if (!isOwned(G, cx, cz)) { res.err = 'Dieses Gelände gehört dir noch nicht. Kaufe es unter „Land“.'; return res; }
  }
  if (inVillage(x, z)) { res.err = 'Im Dorf ist kein Platz.'; return res; }
  if (!def.course && inLake(x, z, Math.max(def.w, def.d) / 2)) { res.err = 'Nicht in den See bauen.'; return res; }
  if (def.valley && !inValley(G, x, z)) { res.err = def.name + ' geht nur im Tal (grün markiert).'; return res; }
  let hmin = 1e9, hmax = -1e9;
  for (const [cx, cz] of rectCorners(o).concat([[x, z]])) { const h = th(G, cx, cz); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
  if (!def.course && hmax - hmin > Math.max(8, Math.hypot(def.w, def.d) * (def.fly ? 0.9 : 0.45))) { res.err = 'Zu steil zum Bauen.'; return res; } // Startrampe steht auf Stelzen am Hang
  const houses = [];
  for (const ob of obstacles(G, moveOf, { x, z, r: def.course ? def.d / 2 + 20 : 60 })) {
    if (def.course && ob.ref.kind === 'building' && BUILDINGS[ob.ref.type].w <= 6) continue; // Schneekanonen & Co. am Pistenrand
    if (!obbOverlap(o, ob, 2)) continue;
    if (CURMAP && !def.course && razable(ob.ref)) { houses.push(ob.ref); continue; } // Wohnhaus: wird abgelöst und abgerissen
    res.err = def.course ? 'Auf der Strecke steht schon etwas.' : 'Hier steht schon etwas.'; return res;
  }
  if (def.needPiste && !G.paths.some((p) => p.type === 'piste' && distToPath(p, x, z)[0] < p.width / 2)) { res.err = def.name + ' gehört auf eine Piste.'; return res; }
  if (!def.onPiste) {
    for (const p of G.paths) {
      const [d] = distToPath(p, x, z);
      if (d < p.width / 2 + Math.min(def.w, def.d) * 0.3) { res.err = 'Nicht auf die ' + PATHS[p.type].name + ' bauen – lieber daneben.'; return res; }
    }
  }
  res.trees = treesInRect(G, x, z, def.w, def.d, rot, 4);
  res.cost += res.trees.length * TREE_CLEAR;
  if (res.express && res.days) { res.cost = Math.round(res.cost * (1 + EXPRESS)); res.days = buildDays(res.days, true); }
  res.houses = houses;
  for (const d of houses) res.cost += housePrice(d);
  if (def.type === 'aussicht') void 0;
  res.ok = true;
  return res;
}

function planBuildingX(G, type, x, z, rot, moveOf, express) {
  const r = planBuilding(G, type, x, z, rot, moveOf);
  if (express && r.days && r.ok) { r.express = true; r.cost = Math.round(r.cost * (1 + EXPRESS)); r.days = buildDays(r.days, true); }
  return r;
}
// Schneekanonen oder Flutlicht für eine ganze Piste: von oben nach unten so wenige Anlagen wie möglich, bis jeder Punkt in
// Reichweite einer vorhandenen oder geplanten Anlage liegt (b.radius der Stufe, 5 % Reserve). Sie stehen am Pistenrand, möglichst
// auf derselben Seite. Flutlicht nimmt auch die Liftstationen am Anfang und Ende mit: Ohne Licht dort fährt nachts kein Lift.
// Rückgabe { plans, cost, gap, night } – night: Lifte, die danach nachts fahren; gap: Meter Piste, für die sich kein Platz fand (fremdes Gelände, Hindernis).
function planAlong(G, p, type) {
  const def = BUILDINGS[type], P = p.pts, n = P.length, R = 0.95;
  const have = G.buildings.filter((b) => b.type === type).map((b) => ({ x: b.x, z: b.z, r: bDef(b).radius * R }));
  const plans = [], res = { plans, cost: 0, gap: 0 };
  const inReach = (q) => have.some((c) => Math.hypot(q.x - c.x, q.z - c.z) <= c.r);
  let side = 1;
  // Anlage neben Pistenpunkt j, die q erreicht
  const at = (j, q) => {
    const a = P[Math.max(0, j - 1)], c = P[Math.min(n - 1, j + 1)], L = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L;
    for (const s of [side, -side]) for (const off of [p.width / 2 + 3, p.width / 2 + 8, p.width / 2 - 2]) {
      const x = P[j].x - uz * off * s, z = P[j].z + ux * off * s;
      if (Math.hypot(q.x - x, q.z - z) > def.radius * R || plans.some((b) => Math.hypot(b.x - x, b.z - z) < 10)) continue;
      if (G.paths.some((o) => o !== p && distToPath(o, x, z)[0] < o.width / 2)) continue; // nicht mitten auf eine Nachbarpiste
      // zur Piste gedreht: die Kanone zeigt entlang ihrer x-Achse, der Lichtkasten entlang z
      const dx = uz * s, dz = -ux * s, pl = planBuilding(G, type, x, z, type === 'flutlicht' ? Math.atan2(-dx, dz) : Math.atan2(dz, dx));
      if (pl.ok) { side = s; return pl; }
    }
    return null;
  };
  const add = (pl) => { plans.push(pl); res.cost += pl.cost; have.push({ x: pl.x, z: pl.z, r: def.radius * R }); };
  // Punkt i versorgen: so weit unten wie möglich, damit die Anlage möglichst viel der übrigen Strecke mitnimmt
  const cover = (i, q) => {
    let j = i; while (j + 1 < n && Math.hypot(P[j + 1].x - q.x, P[j + 1].z - q.z) < def.radius * R) j++;
    for (; j >= 0; j--) {
      if (Math.hypot(P[j].x - q.x, P[j].z - q.z) > def.radius * R + 40) break;
      const pl = at(j, q); if (pl) { add(pl); return true; }
    }
    return false;
  };
  for (let i = 0; i < n; i++) if (!inReach(P[i]) && !cover(i, P[i]) && i) res.gap += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
  if (type === 'flutlicht') for (const l of G.lifts) for (const [i, s] of [[0, l.b], [n - 1, l.a]]) {
    if (Math.hypot(P[i].x - s.x, P[i].z - s.z) < 80 && !inReach(s)) cover(i, s);
  }
  if (type === 'flutlicht') res.night = G.lifts.filter((l) => inReach(l.a) && inReach(l.b));
  return res;
}
function placeBuilding(G, plan, moveOf) {
  const def = BUILDINGS[plan.type];
  let b = moveOf;
  if (b) gastroFresh(b); // am neuen Platz kommen andere Gäste vorbei
  if (!b) {
    b = { id: G.nextId++, kind: 'building', type: plan.type, level: 1, inside: 0, visitsToday: 0, revenueToday: 0, revenueTotal: 0, cost: plan.cost };
    if (plan.days) b.build = { days: plan.days, total: plan.days };
    if (def.cat === 'gastro') {
      const used = new Set(G.buildings.map((q) => q.name));
      const free = HUT_NAMES.filter((n) => !used.has(n));
      const n = free.length ? pick(free) : '';
      b.name = plan.type === 'huette' ? n || 'Skihütte' : def.name + (n ? ' ' + n : '');
    }
    G.buildings.push(b); G.byId.set(b.id, b);
    if (plan.type === 'teich' && !b.build) G.water = (G.water || 0) + def.water * 0.6;
  }
  const from = moveOf ? { x: b.x, z: b.z } : null;
  Object.assign(b, { x: plan.x, z: plan.z, rot: plan.rot });
  const small = def.w <= 6 || def.course || def.fly; // Rennstrecke und Startrampe folgen dem Hang, nichts einebnen
  if (def.course) b.course = 1;
  if (!small) {
    const op = levelOp({ x: b.x, z: b.z, w: def.w, d: def.d, rot: b.rot, pad: 8, cut: 1 });
    applyLevel(G, op, true); G.levels.push(op); felsSync(G);
    // Bäume, wo das Gelände abgetragen wurde, fallen mit (sie stünden sonst in der Böschung, scene.js cutFor)
    if (G.H0) for (const k of treesInRect(G, b.x, b.z, def.w + CELL * 5, def.d + CELL * 5, b.rot, 0)) {
      const tx = G.trees[k * 4], tz = G.trees[k * 4 + 1];
      if (th0(G, tx, tz) - th(G, tx, tz) > 0.8) cutTree(G, k);
    }
  }
  b.y = buildingGround(G, b);
  for (const t of plan.trees) cutTree(G, t);
  razeHouses(G, plan.houses);
  pay(G, plan.cost, 'build');
  const r = Math.max(def.w, def.d);
  refreshLiftsNear(G, b.x, b.z, r); if (from) refreshLiftsNear(G, from.x, from.z, r);
  return b;
}
// ---------- Zip-Line bauen ----------
// a, b: die beiden angetippten Punkte (der höhere wird der Start). Ergebnis wie planBuilding, dazu ex/ez (Landung),
// len, drop, grade und offRoute (am Start kommt kein Gast vorbei)
function planZip(G, a, b, moveOf, express) {
  const def = BUILDINGS.zipline;
  const res = { ok: false, err: '', type: 'zipline', a: { ...a }, b: { ...b }, x: a.x, z: a.z, ex: b.x, ez: b.z, rot: 0, len: 0, drop: 0, grade: 0, cost: 0, trees: [], days: 0 };
  if (unlockLocked(G, def)) { res.err = def.name + ' gibt es erst ab ' + unlockLabel(def) + '.'; return res; }
  if (th(G, a.x, a.z) < th(G, b.x, b.z)) { res.a = { ...b }; res.b = { ...a }; }
  const A = res.a, B = res.b, yA = th(G, A.x, A.z), yB = th(G, B.x, B.z);
  const r = zipRope(A.x, A.z, yA, B.x, B.z, yB);
  Object.assign(res, { x: A.x, z: A.z, ex: B.x, ez: B.z, len: r.len, drop: yA - yB, grade: (yA - yB) / r.len, rot: Math.atan2(-r.dx, r.dz) });
  res.instant = instantBuild(G, moveOf ? 'move' : 'building', 'zipline');
  res.days = res.instant ? 0 : BDAYS.zipline;
  // Versetzen: wie bei Gebäuden, nur zusätzliches Seil kostet
  res.cost = moveOf ? 2500 + Math.round(def.perM * Math.max(0, r.len - zipOf(moveOf).len)) : Math.round(def.cost + def.perM * r.len);
  if (r.len < def.minLen) { res.err = 'Zu kurz (mind. ' + def.minLen + ' m).'; return res; }
  if (r.len > def.maxLen) { res.err = 'Zu lang für eine Zip-Line (max. ' + fmtNum(def.maxLen) + ' m).'; return res; }
  if (res.grade < ZIP.minG) { res.err = 'Zu flach – die Fahrt käme nicht in Schwung.'; return res; }
  if (res.grade > ZIP.maxG) { res.err = 'Zu steil für eine Zip-Line.'; return res; }
  // Plattformen (in Seilrichtung gedreht)
  const obs = obstacles(G, moveOf, { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, r: r.len / 2 + 60 }), trees = new Set();
  for (const P of [A, B]) {
    const o = { x: P.x, z: P.z, w: def.w, d: def.d, rot: res.rot }, where = P === A ? 'Am Start' : 'An der Landung';
    for (const [cx, cz] of rectCorners(o)) {
      if (!inPlay(cx, cz)) { res.err = 'Außerhalb des Skigebiets.'; return res; }
      if (!isOwned(G, cx, cz)) { res.err = 'Dieses Gelände gehört dir noch nicht. Kaufe es unter „Land“.'; return res; }
    }
    if (inVillage(P.x, P.z)) { res.err = 'Im Dorf ist kein Platz.'; return res; }
    if (inLake(P.x, P.z, def.w / 2)) { res.err = 'Nicht in den See bauen.'; return res; }
    for (const ob of obs) if (obbOverlap(o, ob, 2)) { res.err = where + ' steht schon etwas.'; return res; }
    for (const p of G.paths) { const [d] = distToPath(p, P.x, P.z); if (d < p.width / 2 + def.w * 0.3) { res.err = where + ': nicht auf die ' + PATHS[p.type].name + ' bauen – lieber daneben.'; return res; } }
    for (const k of treesInRect(G, P.x, P.z, def.w, def.d, res.rot, 4)) trees.add(k);
  }
  for (let f = 0.1; f < 1; f += 0.1) if (!isOwned(G, lerp(A.x, B.x, f), lerp(A.z, B.z, f))) { res.err = 'Das Seil führt über fremdes Gelände.'; return res; }
  // Seil alle 10 m (ohne die Türme an den Enden): über Gelände und Dächern; wo es tief hängt, fallen die Bäume
  const ang = Math.atan2(r.dz, r.dx), roofs = liftRoofs(moveOf ? { ...G, buildings: G.buildings.filter((q) => q !== moveOf) } : G, { g: { ax: A.x, az: A.z, bx: B.x, bz: B.z, len: r.len, dx: r.dx, dz: r.dz } }, 4);
  for (let sd = 15; sd <= r.len - 15; sd += 10) {
    const u = sd / r.len, x = A.x + r.dx * sd, z = A.z + r.dz * sd, y = zipY(r, u), gnd = th(G, x, z);
    if (y - gnd < ZIP.clear) { res.err = 'Das Seil hängt zu tief über dem Gelände.'; return res; }
    for (const rf of roofs) if (u >= rf.f0 && u <= rf.f1 && y - rf.top < ZIP.roof) { res.err = 'Das Seil führt zu knapp über ein Dach.'; return res; }
    if (y - gnd < ZIP.trees) for (const k of treesInRect(G, x, z, 10, 6, ang, 0)) trees.add(k);
  }
  // Liftseile und andere Zip-Lines kreuzen nur mit genug Höhenabstand
  for (const l of G.lifts) {
    if (!l.g || !l.supports) continue;
    const hit = segCross(A.x, A.z, B.x, B.z, l.a.x, l.a.z, l.b.x, l.b.z);
    if (hit && Math.abs(zipY(r, hit[0]) - cableY(l, hit[1])) < ZIP.lift) { res.err = 'Zu nah an einem Liftseil.'; return res; }
  }
  for (const q of G.buildings) {
    if (q === moveOf || !BUILDINGS[q.type].zip) continue;
    const r2 = zipOf(q), hit = segCross(A.x, A.z, B.x, B.z, r2.x0, r2.z0, r2.x1, r2.z1);
    if (hit && Math.abs(zipY(r, hit[0]) - zipY(r2, hit[1])) < ZIP.lift) { res.err = 'Zu nah an einer anderen Zip-Line.'; return res; }
  }
  // Landung: im Tal oder direkt an einem Weg (von dort geht es weiter)
  if (!inValley(G, B.x, B.z) && !(G.nav && G.nav.nodes.some((n) => Math.abs(n.x - B.x) <= ZIP.land && Math.abs(n.z - B.z) <= ZIP.land && Math.hypot(n.x - B.x, n.z - B.z) <= ZIP.land))) {
    res.err = 'Die Landung muss im Tal oder direkt an einem Weg liegen.'; return res;
  }
  res.trees = [...trees];
  res.cost += res.trees.length * TREE_CLEAR;
  if (express && res.days) { res.express = true; res.cost = Math.round(res.cost * (1 + EXPRESS)); res.days = buildDays(res.days, true); }
  res.offRoute = !spotOnRoute(G, 'zipline', A.x, A.z);
  res.ok = true;
  return res;
}
function placeZip(G, plan, moveOf) {
  const def = BUILDINGS.zipline;
  let b = moveOf;
  if (!b) {
    b = { id: G.nextId++, kind: 'building', type: 'zipline', level: 1, inside: 0, visitsToday: 0, revenueToday: 0, revenueTotal: 0, cost: plan.cost };
    if (plan.days) b.build = { days: plan.days, total: plan.days };
    G.buildings.push(b); G.byId.set(b.id, b);
  }
  const from = moveOf ? bFoot(moveOf) : [];
  Object.assign(b, { x: plan.x, z: plan.z, rot: plan.rot, ex: plan.ex, ez: plan.ez });
  // zwei kleine Einebnungen unter den Plattformen (nur abtragen, wie bei Gebäuden)
  for (const f of bFoot(b)) { const op = levelOp({ x: f.x, z: f.z, w: def.w, d: def.d, rot: b.rot, pad: 4, cut: 1 }); applyLevel(G, op, true); G.levels.push(op); }
  felsSync(G);
  b.y = buildingGround(G, b); b.ey = buildingGround(G, { x: b.ex, z: b.ez });
  for (const t of plan.trees) cutTree(G, t);
  pay(G, plan.cost, 'build');
  for (const f of [...bFoot(b), ...from]) refreshLiftsNear(G, f.x, f.z, def.w);
  return b;
}
// Ausbau auf die nächste Stufe
function planUpgrade(G, b, express) {
  const lv = b.level || 1;
  const res = { ok: false, err: '', cost: 0, days: 0 };
  if (lv >= maxLevel(b.type)) { res.err = 'Höchste Stufe erreicht.'; return res; }
  if (b.build) { res.err = 'Hier wird gerade gebaut.'; return res; }
  const nx = BLEVELS[b.type][lv - 1];
  res.next = nx; res.cost = nx.up;
  res.days = isSandbox(G) ? 0 : Math.max(1, Math.ceil((BDAYS[b.type] || 2) * 0.75));
  if (express && res.days) { res.cost = Math.round(res.cost * (1 + EXPRESS)); res.days = buildDays(res.days, true); }
  res.ok = true;
  return res;
}
function startUpgrade(G, b, plan) {
  pay(G, plan.cost, 'build');
  b.cost += plan.cost;
  b.level = (b.level || 1) + 1;
  b.age = 0; // Ausbau erneuert das Gebäude
  gastroFresh(b); // mehr Tische: Auslastung neu messen
  if (plan.days) b.build = { days: plan.days, total: plan.days, upgrade: true };
  for (const f of bFoot(b)) refreshLiftsNear(G, f.x, f.z, Math.max(BUILDINGS[b.type].w, BUILDINGS[b.type].d)); // höheres Gebäude
}

// Generalrevision: Lift oder Gebäude wieder wie neu (kein Verschleiß mehr), kostet einen Teil des Neuwerts
function revisionCost(o) {
  const v = o.kind === 'lift' ? (o.cost || liftCost(LIFTS[o.type], o.g ? o.g.len : 500, (o.opts && o.opts.extras) || [])) : (o.cost || BUILDINGS[o.type].cost);
  return Math.round(v * REVISION / 500) * 500;
}
function doRevision(G, o) {
  const c = revisionCost(o);
  if (!canAfford(G, c)) return false;
  pay(G, c, 'build'); o.age = 0; o.revisions = (o.revisions || 0) + 1;
  return true;
}

function bDoor(b) {
  const d = BUILDINGS[b.type];
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  const lz = d.zip ? -(d.d / 2 + 6) : d.d / 2 + 4; // Zip-Line: Aufgang bergseitig hinter der Startplattform
  return { x: b.x - lz * s, z: b.z + lz * c };
}

// ---------- Bäume ----------
function cutTree(G, k) { if (G.treeAlive[k]) { G.treeAlive[k] = 0; G.treesDirty = true; } }
function plantTree(G, x, z) {
  if (!isOwned(G, x, z) || inVillage(x, z) || inLake(x, z, 5) || tslope(G, x, z) > 1) return false;
  for (const p of G.paths) { const [d] = distToPath(p, x, z); if (d < p.width / 2 + 2) return false; }
  for (const o of obstacles(G, null, { x, z, r: 20 })) if (pointInRect(o, x, z, 3)) return false;
  for (const l of G.lifts) if (pointInRect({ x: (l.a.x + l.b.x) / 2, z: (l.a.z + l.b.z) / 2, w: Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z), d: liftWidth(l.type), rot: Math.atan2(l.b.z - l.a.z, l.b.x - l.a.x) }, x, z, 2)) return false;
  if (treesNear(G, x, z, 7).length) return false;
  // in das Raster einfügen
  const k = G.treeCount;
  const s = 0.7 + Math.random() * 0.5, v = Math.floor(Math.random() * 4);
  const t2 = new Float32Array((k + 1) * 4); t2.set(G.trees); t2.set([x, z, s, v], k * 4); G.trees = t2;
  const a2 = new Uint8Array(k + 1); a2.set(G.treeAlive); a2[k] = 1; G.treeAlive = a2;
  G.treeCount = k + 1;
  const g = G.treeGrid, ci = Math.min(g.cn - 1, Math.floor(x / g.CS)), cj = Math.min(g.cn - 1, Math.floor(z / g.CS));
  g.cells[cj * g.cn + ci].push(k);
  G.treePlanted.push([Math.round(x), Math.round(z), Math.round(s * 100), v]);
  G.treesDirty = true;
  return true;
}

// ---------- Grundstücke ----------
function buyParcel(G, p) {
  if (G.owned[p]) return false;
  const price = parcelPrice(p, G);
  if (!canAfford(G, price)) return false;
  pay(G, price, 'land');
  G.owned[p] = true;
  return true;
}
// Nachbarschaft: nur angrenzende Grundstücke können gekauft werden
// Fingerabdruck dessen, was der Spieler gebaut hat (Lifte, Wege, Gebäude, Grundstücke, Bäume, Planierungen, Dorf).
// Ein neues Spiel wird erst gespeichert, wenn er sich ändert (Game.save): nur Anschauen belegt keinen Spielstand-Platz
function buildSig(G) {
  const V = G.village || {};
  return [G.lifts.length, G.paths.length, G.buildings.length, G.owned.filter(Boolean).length, (G.treePlanted || []).length,
    (G.levels || []).length, (V.done || []).length, V.proj ? 1 : 0].join(',');
}
function parcelBuyable(G, p) {
  if (G.owned[p]) return false;
  const px = p % PARCELS, pz = Math.floor(p / PARCELS);
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
    const x = px + dx, z = pz + dz;
    return x >= 0 && z >= 0 && x < PARCELS && z < PARCELS && G.owned[parcelIdx(x, z)];
  });
}

// ---------- Abriss ----------
function removeObject(G, o) {
  let refund = 0;
  if (o.kind === 'path') G.paths = G.paths.filter((p) => p !== o);
  else if (o.kind === 'lift') {
    refund = o.cost * 0.4; G.lifts = G.lifts.filter((l) => l !== o);
    for (const l of G.lifts) { if (l.prev === o.id) delete l.prev; if (l.next === o.id) delete l.next; }
  }
  else if (o.kind === 'building') {
    refund = o.cost * 0.4; G.buildings = G.buildings.filter((b) => b !== o);
    for (const f of bFoot(o)) refreshLiftsNear(G, f.x, f.z, Math.max(BUILDINGS[o.type].w, BUILDINGS[o.type].d));
  }
  o.removed = true;
  G.byId.delete(o.id);
  if (!isSandbox(G)) G.money += refund;
  return refund;
}

// ---------- Speichern ----------
const SAVE_KEY = 'gipfelglueck-save-v2';
// Gastronomie: Auslastung und abgewiesene Gäste des letzten gemessenen Mittags (gastroLoad), damit Ansicht und Übersicht
// nach dem Laden nicht leer sind
function gastroSaved(G, b) {
  const t = G.time >= 840 && b.seenT;
  return t || b.seenY ? [Math.round((t ? b.peakT : b.peakY) * 100), Math.round(t ? b.fullT : b.fullY)] : undefined;
}
function serialize(G) {
  const cut = [];
  for (let k = 0; k < G.treeCount; k++) if (!G.treeAlive[k]) cut.push(k);
  return JSON.stringify({
    format: 'gipfelglueck', v: 2, tgen: G.tgen || 1, mode: G.mode, seed: G.seed, map: G.map || undefined,
    levels: G.levels.slice(G.decorLevels || 0).map((o) => [o.x, o.z, o.w, o.d, +o.rot.toFixed(4), o.pad, +o.h.toFixed(2)].map((v) => Math.round(v * 100) / 100).concat(o.cut ? [1] : [])),
    cut, planted: G.treePlanted, owned: G.owned.map((v) => (v ? 1 : 0)), startOwned: G.startOwned,
    paths: G.paths.map((p) => ({ id: p.id, type: p.type, name: p.name, ctrl: p.ctrl.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]), width: p.width, open: p.open, cost: p.cost,
      groom: Array.from(p.groom, (v) => Math.round(v * 100)), cannon: Array.from(p.cannon, (v) => Math.round(v)) })),
    lifts: G.lifts.map((l) => ({ id: l.id, type: l.type, name: l.name, a: l.a, b: l.b, open: l.open, cost: l.cost, opts: l.opts, build: l.build || null, feeder: l.feeder || undefined, prev: l.prev || undefined, next: l.next || undefined, age: l.age || undefined })),
    buildings: G.buildings.map((b) => ({ id: b.id, type: b.type, x: b.x, z: b.z, rot: b.rot, name: b.name, cost: b.cost, revenueTotal: b.revenueTotal, level: b.level || 1, build: b.build || null, age: b.age || undefined, course: b.course || undefined, ex: b.ex, ez: b.ez, mit: gastroSaved(G, b) })),
    nextId: G.nextId, money: isFinite(G.money) ? G.money : null, loan: G.loan, price: G.price, prices: G.prices || {}, oldPrice: G.oldPrice || [],
    year: G.year, season: G.season, day: G.day, weather: G.weather, temp: G.temp, wind: G.wind, snowBase: G.snowBase, newSnow: G.newSnow,
    avalancheRisk: G.avalancheRisk, wq: G.wq, reputation: G.reputation, record: G.record, history: G.history.slice(-40), seasonLog: G.seasonLog,
    goalsDone: G.goalsDone, log: G.log.slice(-40), eventsHeld: G.eventsHeld, eventCool: G.eventCool, nextEvent: G.nextEvent, tutorial: G.tutorial,
    water: Math.round(G.water || 0), village: G.village, snowTab: G.snowTab ? G.snowTab.map((v) => Math.round(v * 10) / 10) : undefined,
    prestige: G.prestige || 0, seals: G.seals || [], tasks: G.tasks || [], rival: G.rival || null, trend: G.trend || null, warm: G.warm || 0,
    goalsPaid: G.goalsPaid, medals: G.medals, stats: G.stats, wish: G.wish || null,
    liftColor: G.liftColor ?? undefined, liftStyle: G.liftStyle || undefined, lastAt: G.lastAt || undefined, razed: G.razed && G.razed.length ? G.razed : undefined,
  });
}
// Karten-ID eines Spielstands, ohne alles zu lesen
function saveMapId(str) { const m = /"map":"([a-z0-9_-]+)"/.exec(str.slice(0, 400)); return m ? m[1] : null; }
function deserialize(str) {
  const o = JSON.parse(str);
  if (o.format !== 'gipfelglueck' || o.v !== 2) throw new Error('Alter Spielstand');
  // echte Karte: muss vorher mit Maps.load geladen sein (siehe saveMapId)
  if (o.map && !Maps.get(o.map)) throw new Error('Karte ' + o.map + ' fehlt');
  setWorld(o.map ? Maps.get(o.map) : null);
  const G = { v: 2, tgen: o.tgen || 1, mode: o.mode, seed: o.seed, map: o.map || null, levels: [], treePlanted: [], decor: [], paths: [], lifts: [], buildings: [], today: newToday(), plan: null };
  G.owned = o.owned.map(Boolean); G.startOwned = o.startOwned;
  genTerrain(G); genTrees(G); genVillage(G);
  G.razed = Array.isArray(o.razed) ? o.razed.filter((k) => typeof k === 'string') : []; applyRazed(G); // abgelöste Wohnhäuser
  G.decorLevels = G.levels.length;
  for (const a of o.levels) { const op = { x: a[0], z: a[1], w: a[2], d: a[3], rot: a[4], pad: a[5], h: a[6] }; if (a[7]) op.cut = 1; G.levels.push(op); applyLevel(G, op, false); }
  for (const k of o.cut) if (k < G.treeCount) G.treeAlive[k] = 0;
  for (const [x, z, s, v] of o.planted || []) { if (plantTree(G, x, z)) { G.trees[(G.treeCount - 1) * 4 + 2] = s / 100; G.trees[(G.treeCount - 1) * 4 + 3] = v; } }
  G.byId = new Map();
  for (const p of o.paths) {
    const plan = planPathRaw(G, p.type, p.ctrl, p.width);
    const q = { id: p.id, kind: 'path', type: p.type, name: p.name, open: p.open, closed: '', runsToday: 0, cost: p.cost, ...plan };
    q.groom = new Float32Array(q.pts.length).map((_, k) => (p.groom[k] ?? 100) / 100);
    q.cannon = new Float32Array(q.pts.length).map((_, k) => p.cannon[k] ?? 0);
    G.paths.push(q);
  }
  felsSync(G); // vor Liften und Gebäuden: deren Höhen hängen daran
  for (const l of o.lifts) { const type = LIFT_ALIAS[l.type] || l.type; G.lifts.push({ ...l, type, opts: l.opts || { color: LIFTS[type].color, extras: [] }, kind: 'lift', broken: 0, ridesToday: 0 }); }
  clearDecorAtLifts(G);
  for (const b of o.buildings) {
    // Zip-Line ohne Landeplattform (ex, ez fehlen): nicht ladbar, fällt weg
    if (BUILDINGS[b.type].zip && !(isFinite(b.ex) && isFinite(b.ez))) continue;
    const q = { ...b, kind: 'building', inside: 0, visitsToday: 0, revenueToday: 0, y: buildingGround(G, b) };
    delete q.mit;
    if (Array.isArray(b.mit) && isFinite(b.mit[0]) && isFinite(b.mit[1])) { q.peakY = q.peakT = b.mit[0] / 100; q.fullY = q.fullT = b.mit[1]; q.seenY = q.seenT = true; }
    if (BUILDINGS[b.type].zip) q.ey = buildingGround(G, { x: b.ex, z: b.ez });
    G.buildings.push(q);
  }
  nebenWeg(G);
  // ältere Stände: die kurze Zeitmessanlage wird zur Rennstrecke längs der Piste (geht das nicht gerade, folgt sie der Pistenrichtung)
  for (const b of G.buildings) if (BUILDINGS[b.type].course && !b.course) {
    const c = planCourse(G, b.x, b.z);
    if (c.ok) Object.assign(b, { x: c.x, z: c.z, y: th(G, c.x, c.z) });
    if (c.rot !== undefined) b.rot = c.rot;
    b.course = 1;
  }
  Object.assign(G, {
    nextId: o.nextId, money: o.mode === 'sandbox' ? Infinity : o.money, loan: o.loan, price: o.price, prices: o.prices || {},
    oldPrice: Array.isArray(o.oldPrice) ? o.oldPrice.slice() : ['winter', 'summer'], // Stände bis 3.8.0: Preis stammt noch vom ungedeckelten fairen Preis (adaptPrice)
    year: o.year, season: o.season, day: o.day, weather: o.weather, temp: o.temp, wind: o.wind, snowBase: o.snowBase, newSnow: o.newSnow,
    avalancheRisk: o.avalancheRisk, wq: o.wq || [], reputation: isFinite(o.reputation) && o.reputation !== null ? o.reputation : 0.5, // ältere Stände: kaputte Bewertung reparieren
    record: o.record, history: o.history || [], seasonLog: o.seasonLog || [],
    goalsDone: o.goalsDone || [], log: o.log || [], eventsHeld: o.eventsHeld || 0, eventCool: o.eventCool || {}, nextEvent: o.nextEvent || null,
    tutorial: o.tutorial ?? -1, speed: 1, time: DAY_START, activeEvent: null,
    water: o.water ?? 0, village: { ...newVillage(), ...(o.village || {}) }, snowTab: Array.isArray(o.snowTab) && o.snowTab.length === SNOW_N ? o.snowTab.slice() : null,
    prestige: o.prestige || 0, seals: o.seals || [], tasks: (o.tasks || []).filter((t) => TASKS[t.id]), rival: o.rival || null, trend: o.trend && TRENDS[o.trend.id] ? o.trend : null, warm: o.warm || 0,
    // ältere Stände: alle erreichten Ziele waren damals schon bezahlt – nichts wird doppelt gezahlt
    goalsPaid: (o.goalsPaid || o.goalsDone || []).slice(), medals: o.medals || {}, stats: newStats(o.stats), wish: o.wish || null,
  });
  G.liftColor = LIFT_COLORS.includes(o.liftColor) ? o.liftColor : null; G.liftStyle = STATION_STYLES[o.liftStyle] ? o.liftStyle : 0;
  // Ort der letzten Bautätigkeit mit Blickrichtung (Kamera beim Weiterspielen); ältere Stände haben ihn nicht
  const la = o.lastAt;
  G.lastAt = la && [la.x, la.z, la.d, la.yaw, la.p].every(Number.isFinite) ? { x: la.x, z: la.z, d: la.d, yaw: la.yaw, p: la.p } : null;
  ensureLate(G); // ältere Stände ab Jahr 3: Nachbargebiet anlegen
  if (!G.snowTab) snowTabReset(G); // ältere Stände: Schneehöhe nach Höhe aus der Bezugsgröße
  clearVillageTrees(G);
  rebuildIndex(G);
  for (const l of G.lifts) initLiftRuntime(G, l);
  // ältere Spielstände: Schneisen unter Sessel- und Kabinenbahnen nachträglich roden
  for (const l of G.lifts) for (const k of liftTrees(G, l)) G.treeAlive[k] = 0;
  startDay(G, true, true);
  return G;
}
// Weg ohne Prüfungen neu berechnen (beim Laden)
function planPathRaw(G, type, ctrl, width) {
  const pts = splinePts(ctrl, 10).map(([x, z]) => ({ x, z, y: thWeg(G, x, z) }));
  let len = 0;
  for (let k = 0; k < pts.length - 1; k++) len += Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z);
  return { ctrl, width, pts, len, diff: slopeInfo(pts).diff, drop: pts[0].y - pts[pts.length - 1].y };
}
