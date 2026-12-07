'use strict';
// Spielstand, Gelände, Bauen, Speichern

const idx = (x, y) => y * N + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

function newToday() {
  return { tickets: 0, gastro: 0, hotel: 0, service: 0, night: 0, parking: 0,
    costLift: 0, costMaint: 0, costStaff: 0, costSnow: 0, costGroom: 0, costInterest: 0, costLight: 0, costEvents: 0,
    build: 0, guests: 0, satSum: 0, satN: 0, stranded: 0, falls: 0,
    cmp: { hard: 0, hunger: 0, queue: 0, bumpy: 0, price: 0, snow: 0, stuck: 0, cold: 0 } };
}

function newGame(mode, seed) {
  seed = seed || (Math.random() * 1e9) | 0;
  const G = {
    v: 1, mode, seed,
    H: new Float32Array(VN * VN),
    trees: new Uint8Array(N * N),
    vflag: new Uint8Array(N * N),   // 0 Berg, 1 Tal (bebaubar), 2 Dorf, 3 Straße
    occ: new Int32Array(N * N),
    pisteMap: new Uint8Array(N * N),
    pisteCenter: new Uint8Array(N * N),
    cannon: new Float32Array(N * N),
    groom: new Float32Array(N * N),
    pistes: [], lifts: [], buildings: [], decor: [],
    nextId: 1,
    money: mode === 'sandbox' ? Infinity : 300000, loan: 0, price: 39,
    season: 1, day: 0, time: DAY_START, speed: 1,
    weather: 'wolken', temp: -4, wind: 12, snowBase: 20, newSnow: 0, avalancheRisk: 0,
    reputation: 0.5, record: 0,
    today: newToday(), history: [], seasonLog: [],
    goalsDone: [], log: [],
    nightLifts: 0,
    plan: null,
  };
  genTerrain(G);
  G.byId = new Map();
  startDay(G, true);
  return G;
}

// ---------- Gelände ----------
function genTerrain(G) {
  const nz = makeNoise(G.seed);
  const nz2 = makeNoise(G.seed + 77);
  const peaks = [];
  const pr = mulberry32(G.seed + 5);
  for (let k = 0; k < 6; k++) {
    const along = pr();
    // Gipfel entlang der hinteren Kanten
    const onX = pr() < 0.5;
    const u = onX ? along * 0.75 : pr() * 0.12;
    const v = onX ? pr() * 0.12 : along * 0.75;
    peaks.push({ u, v, a: 110 + pr() * 170, s: 0.05 + pr() * 0.06 });
  }
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N;
      const d = (u + v) / 2, s = u - v;
      const t = clamp(d / 0.8, 0, 1);
      const prof = Math.pow(1 - t, 1.45);
      let h = BASE_ALT + 1000 * prof;
      const fade = 1 - smoothstep(0.55, 0.8, d);
      h += Math.sin(s * Math.PI * 2.4 + nz.fbm(u * 2, v * 2) * 4) * 70 * fade;
      h += (nz2.fbm(u * 4 + 3, v * 4 + 7, 4) - 0.5) * 170 * (0.25 + fade);
      for (const p of peaks) {
        const dd = (u - p.u) ** 2 + (v - p.v) ** 2;
        h += p.a * Math.exp(-dd / (2 * p.s * p.s));
      }
      const flat = smoothstep(0.72, 0.8, d);
      h = lerp(h, BASE_ALT + (nz.n2(u * 9, v * 9) - 0.5) * 10, flat);
      G.H[j * VN + i] = h;
    }
  }
  // Tal und Dorf
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const s = x + y;
    let f = 0;
    if (s >= 75) f = 1;
    if (s >= 87) f = 2;
    if ((y === 43 && x >= 43) || (x === 43 && y >= 43)) f = 3;
    G.vflag[idx(x, y)] = f;
  }
  // Dorfhäuser
  G.decor = [];
  const dr = mulberry32(G.seed + 11);
  for (let y = 40; y < N; y++) for (let x = 40; x < N; x++) {
    const t = idx(x, y);
    if (G.vflag[t] !== 2) continue;
    if (x === 47 && y === 47) { G.decor.push({ x, y, kind: 'kirche', v: 0 }); continue; }
    if (dr() < 0.72) G.decor.push({ x, y, kind: 'haus', v: Math.floor(dr() * 4) });
  }
  G.decor.push({ x: 42, y: 42, kind: 'bus', v: 0 });
  G.vflag[idx(42, 42)] = 3;
  // Bäume
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y);
    const h = tileH(G, x, y);
    const sl = tileSlope(G, x, y);
    const dens = nz2.fbm(x * 0.16 + 40, y * 0.16 + 9, 3);
    const line = 1720 + (nz.n2(x * 0.2, y * 0.2) - 0.5) * 180;
    let n = 0;
    if (h < line && sl < 0.85) {
      const thr = G.vflag[t] ? 0.6 : 0.48;
      if (dens > thr) n = 1 + Math.min(2, Math.floor((dens - thr) * 14));
      if (h > line - 120 && n > 1) n = 1;
    }
    if (G.vflag[t] >= 2) n = 0;
    G.trees[t] = n;
  }
}

const vH = (G, i, j) => G.H[j * VN + i];
function tileH(G, x, y) {
  return (vH(G, x, y) + vH(G, x + 1, y) + vH(G, x, y + 1) + vH(G, x + 1, y + 1)) / 4;
}
function hAt(G, wx, wy) {
  wx = clamp(wx, 0, N - 0.0001); wy = clamp(wy, 0, N - 0.0001);
  const i = Math.floor(wx), j = Math.floor(wy), fx = wx - i, fy = wy - j;
  return lerp(lerp(vH(G, i, j), vH(G, i + 1, j), fx), lerp(vH(G, i, j + 1), vH(G, i + 1, j + 1), fx), fy);
}
function tileGrad(G, x, y) {
  const gx = ((vH(G, x + 1, y) + vH(G, x + 1, y + 1)) - (vH(G, x, y) + vH(G, x, y + 1))) / 2 / TILE_M;
  const gy = ((vH(G, x, y + 1) + vH(G, x + 1, y + 1)) - (vH(G, x, y) + vH(G, x + 1, y))) / 2 / TILE_M;
  return [gx, gy];
}
function tileSlope(G, x, y) { const [gx, gy] = tileGrad(G, x, y); return Math.hypot(gx, gy); }
const tCX = (t) => (t % N) + 0.5;
const tCY = (t) => Math.floor(t / N) + 0.5;
const tH = (G, t) => tileH(G, t % N, Math.floor(t / N));

function snowDepth(G, t) {
  const h = tH(G, t);
  return Math.max(0, G.snowBase * (1 + (h - BASE_ALT) / 1000 * 0.7)) + G.cannon[t];
}

function rebuildIndex(G) {
  G.byId = new Map();
  for (const o of G.pistes) G.byId.set(o.id, o);
  for (const o of G.lifts) G.byId.set(o.id, o);
  for (const o of G.buildings) G.byId.set(o.id, o);
}

function recomputePisteMap(G) {
  G.pisteMap.fill(0); G.pisteCenter.fill(0);
  for (const p of G.pistes) {
    for (const t of p.area) G.pisteMap[t] = Math.max(G.pisteMap[t], p.diff);
    for (const t of p.center) G.pisteCenter[t] = 1;
  }
}

// ---------- Geld ----------
const isSandbox = (G) => G.mode === 'sandbox';
function canAfford(G, cost) { return isSandbox(G) || G.money >= cost; }
function pay(G, cost, cat) {
  if (isSandbox(G)) return;
  G.money -= cost;
  if (cat) G.today[cat] = (G.today[cat] || 0) + cost;
}
function earn(G, amount, cat) {
  if (isSandbox(G)) { G.today[cat] = (G.today[cat] || 0) + amount; return; }
  G.money += amount;
  G.today[cat] = (G.today[cat] || 0) + amount;
}

// ---------- Pisten ----------
function planPiste(G, path) {
  // Pfad bereinigen und Lücken füllen
  let c = [];
  for (let k = 0; k < path.length; k++) {
    const [x, y] = path[k];
    if (!c.length) { c.push([x, y]); continue; }
    const [px, py] = c[c.length - 1];
    if (px === x && py === y) continue;
    const seg = lineTiles(px, py, x, y);
    for (let s = 1; s < seg.length; s++) c.push(seg[s]);
  }
  // Schleifen entfernen
  const seen = new Map(); const out = [];
  for (const p of c) {
    const t = idx(p[0], p[1]);
    if (seen.has(t)) { const k = seen.get(t); for (let r = k + 1; r < out.length; r++) seen.delete(out[r]); out.length = k + 1; continue; }
    seen.set(t, out.length); out.push(t);
  }
  let center = out;
  const res = { ok: false, err: '', center, area: [], cost: 0, diff: 1, drop: 0, len: 0, maxSlope: 0 };
  if (center.length < 4) { res.err = 'Ziehe eine längere Piste (mind. 4 Felder).'; return res; }
  if (tH(G, center[0]) < tH(G, center[center.length - 1])) center = center.slice().reverse();
  res.center = center;
  const slopes = [];
  for (let k = 0; k < center.length - 1; k++) {
    const a = center[k], b = center[k + 1];
    const dist = (Math.abs(tCX(a) - tCX(b)) + Math.abs(tCY(a) - tCY(b)) > 1.5 ? Math.SQRT2 : 1) * TILE_M;
    const dh = tH(G, a) - tH(G, b);
    if (dh < -6) { res.err = 'Die Piste führt bergauf – zeichne sie den Hang hinab.'; return res; }
    slopes.push(Math.max(0, dh) / dist);
  }
  const passable = (t) => { const o = G.byId.get(G.occ[t]); return !o || o.kind === 'lift' || (BUILDINGS[o.type] && BUILDINGS[o.type].onPiste); };
  for (const t of center) {
    if (G.occ[t] && !passable(t)) { res.err = 'Ein Gebäude steht im Weg.'; return res; }
    if (G.vflag[t] >= 2) { res.err = 'Im Dorf kann keine Piste gebaut werden.'; return res; }
  }
  let mx = 0;
  for (let k = 0; k < slopes.length; k++) {
    const a = slopes[Math.max(0, k - 1)], b = slopes[k], cc = slopes[Math.min(slopes.length - 1, k + 1)];
    mx = Math.max(mx, (a + b + cc) / 3);
  }
  if (Math.max(...slopes) > 1.05) { res.err = 'Zu steil – dort ist eine Felswand!'; return res; }
  res.maxSlope = mx;
  res.diff = mx <= 0.25 ? 1 : mx <= 0.42 ? 2 : 3;
  res.drop = tH(G, center[0]) - tH(G, center[center.length - 1]);
  res.len = center.length * TILE_M;
  const area = new Set();
  for (const t of center) {
    const x = t % N, y = Math.floor(t / N);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(nx, ny)) continue;
      const nt = idx(nx, ny);
      if (G.vflag[nt] >= 2) continue;
      if (G.occ[nt] && !passable(nt)) continue;
      area.add(nt);
    }
  }
  res.area = [...area];
  let cost = 0, trees = 0;
  for (const t of res.area) { if (!G.pisteMap[t]) cost += TOOLS_PISTE.cost; trees += G.trees[t]; }
  res.trees = trees;
  res.cost = cost + trees * TOOLS_PISTE.tree;
  res.ok = true;
  return res;
}

function buildPiste(G, plan) {
  const used = new Set(G.pistes.map((p) => p.name));
  const free = PISTE_NAMES.filter((n) => !used.has(n));
  const p = { id: G.nextId++, kind: 'piste', name: free.length ? pick(free) : 'Piste ' + (G.pistes.length + 1),
    center: plan.center, area: plan.area, diff: plan.diff, open: true, closed: '' };
  for (const t of plan.area) { G.trees[t] = 0; if (!G.pisteMap[t]) G.groom[t] = 1; }
  pay(G, plan.cost, 'build');
  G.pistes.push(p); G.byId.set(p.id, p);
  recomputePisteMap(G);
  return p;
}

// ---------- Lifte ----------
function planLift(G, type, a, b) {
  const def = LIFTS[type];
  const res = { ok: false, err: '', a, b, len: 0, rise: 0, cost: 0, type };
  if (a === b) { res.err = 'Tippe auf eine zweite Stelle für die Bergstation.'; return res; }
  if (tH(G, a) > tH(G, b)) { res.a = b; res.b = a; a = res.a; b = res.b; }
  const len = Math.hypot(tCX(a) - tCX(b), tCY(a) - tCY(b));
  res.len = len; res.rise = tH(G, b) - tH(G, a);
  res.cost = Math.round(def.base + def.perTile * len);
  if (len < def.minLen) { res.err = 'Zu kurz (mind. ' + def.minLen * TILE_M + ' m).'; return res; }
  if (len > def.maxLen) { res.err = 'Zu lang für einen ' + def.name + ' (max. ' + def.maxLen * TILE_M + ' m).'; return res; }
  if (res.rise < 8) { res.err = 'Der Lift muss bergauf führen.'; return res; }
  if (res.rise / (len * TILE_M) > (def.ground ? 0.75 : 1.4)) { res.err = 'Zu steil für diesen Lift.'; return res; }
  for (const t of [a, b]) {
    if (G.occ[t]) { res.err = 'Station blockiert – dort steht schon etwas.'; return res; }
    if (G.vflag[t] >= 2) { res.err = 'Nicht im Dorf bauen.'; return res; }
  }
  res.ok = true;
  return res;
}

function buildLift(G, plan) {
  const def = LIFTS[plan.type];
  const used = new Set(G.lifts.map((l) => l.name));
  const free = LIFT_NAMES.filter((n) => !used.has(n));
  const l = { id: G.nextId++, kind: 'lift', type: plan.type, name: free.length ? pick(free) : 'Lift ' + (G.lifts.length + 1),
    a: plan.a, b: plan.b, open: true, broken: 0, cost: plan.cost, ridesToday: 0 };
  G.occ[l.a] = l.id; G.occ[l.b] = l.id;
  G.trees[l.a] = 0; G.trees[l.b] = 0;
  if (def.ground) {
    for (const [x, y] of lineTiles(l.a % N, Math.floor(l.a / N), l.b % N, Math.floor(l.b / N))) G.trees[idx(x, y)] = 0;
  }
  pay(G, plan.cost, 'build');
  G.lifts.push(l); G.byId.set(l.id, l);
  initLiftRuntime(G, l);
  return l;
}

function liftGeom(G, l) {
  const ax = tCX(l.a), ay = tCY(l.a), bx = tCX(l.b), by = tCY(l.b);
  const len = Math.hypot(bx - ax, by - ay);
  return { ax, ay, bx, by, len, dx: (bx - ax) / len, dy: (by - ay) / len };
}

function initLiftRuntime(G, l) {
  const def = LIFTS[l.type];
  const g = liftGeom(G, l);
  l.g = g;
  const loop = g.len * 2;
  const n = Math.max(2, Math.floor(loop / def.spacing));
  l.cars = [];
  for (let k = 0; k < n; k++) l.cars.push({ s: (k * loop) / n, riders: [] });
  l.queue = [];
  // Stützen
  l.supports = [];
  const step = def.ground ? 4 : 3.2;
  const ns = Math.max(0, Math.round(g.len / step) - 1);
  const hA = tH(G, l.a), hB = tH(G, l.b);
  l.supports.push({ f: 0, x: g.ax, y: g.ay, z: hA * HZ + (def.ground ? 22 : def.pylonH * 0.62), station: true });
  for (let k = 1; k <= ns; k++) {
    const f = k / (ns + 1);
    const x = g.ax + (g.bx - g.ax) * f, y = g.ay + (g.by - g.ay) * f;
    l.supports.push({ f, x, y, z: hAt(G, x, y) * HZ + def.pylonH, ground: hAt(G, x, y) * HZ });
  }
  l.supports.push({ f: 1, x: g.bx, y: g.by, z: hB * HZ + (def.ground ? 22 : def.pylonH * 0.62), station: true });
  // Seil darf nicht in den Hang schneiden: Stützen anheben
  if (!def.ground) {
    for (let it = 0; it < 3; it++) {
      for (let k = 0; k < l.supports.length - 1; k++) {
        const s0 = l.supports[k], s1 = l.supports[k + 1];
        for (let q = 1; q < 6; q++) {
          const f = q / 6;
          const x = lerp(s0.x, s1.x, f), y = lerp(s0.y, s1.y, f);
          const ground = hAt(G, x, y) * HZ + def.pylonH * 0.45;
          const z = lerp(s0.z, s1.z, f);
          if (z < ground) { const lift = ground - z; if (!s1.station) s1.z += lift; else if (!s0.station) s0.z += lift; }
        }
      }
    }
  }
}

// ---------- Gebäude ----------
function planBuilding(G, type, x, y) {
  const def = BUILDINGS[type];
  const res = { ok: false, err: '', type, x, y, cost: def.cost, trees: 0 };
  let hmin = 1e9, hmax = -1e9;
  for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) {
    const tx = x + dx, ty = y + dy;
    if (!inMap(tx, ty)) { res.err = 'Außerhalb der Karte.'; return res; }
    const t = idx(tx, ty);
    if (G.occ[t]) { res.err = 'Hier steht schon etwas.'; return res; }
    if (G.vflag[t] >= 2) { res.err = 'Im Dorf ist kein Platz.'; return res; }
    if (def.valley && G.vflag[t] !== 1) { res.err = def.name + ' kann nur im Tal gebaut werden.'; return res; }
    if (G.pisteCenter[t] && !def.onPiste) { res.err = 'Nicht mitten auf die Piste bauen.'; return res; }
    for (const [i, j] of [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]]) { const h = vH(G, i, j); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
    res.trees += G.trees[t];
  }
  if (hmax - hmin > 26 * Math.max(def.w, def.h)) { res.err = 'Zu steil zum Bauen.'; return res; }
  res.cost = def.cost + res.trees * TOOLS_PISTE.tree;
  res.base = (hmax + hmin) / 2; res.low = hmin;
  if (def.w === 1 && def.onPiste) { res.base = tileH(G, x, y); res.low = res.base; }
  res.ok = true;
  return res;
}

function placeBuilding(G, plan) {
  const def = BUILDINGS[plan.type];
  const b = { id: G.nextId++, kind: 'building', type: plan.type, x: plan.x, y: plan.y, base: plan.base, low: plan.low,
    cost: plan.cost, inside: 0, visitsToday: 0, revenueToday: 0, revenueTotal: 0 };
  if (def.cat === 'gastro') {
    const used = new Set(G.buildings.map((o) => o.name));
    const free = HUT_NAMES.filter((n) => !used.has(n));
    b.name = type2name(plan.type, free);
  }
  for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) {
    const t = idx(plan.x + dx, plan.y + dy);
    G.occ[t] = b.id; G.trees[t] = 0;
  }
  pay(G, plan.cost, 'build');
  G.buildings.push(b); G.byId.set(b.id, b);
  return b;
}
function type2name(type, free) {
  const n = free.length ? pick(free) : '';
  if (type === 'huette') return n || 'Skihütte';
  if (type === 'restaurant') return 'Bergrestaurant ' + (n || '');
  if (type === 'schirmbar') return 'Schirmbar ' + (n || '');
  if (type === 'kiosk') return 'Kiosk ' + (n || '');
  return n;
}

function bFootprint(G, b) { const d = BUILDINGS[b.type]; return { x: b.x, y: b.y, w: d.w, h: d.h }; }
function bDoor(G, b) {
  const d = BUILDINGS[b.type];
  return { x: b.x + d.w / 2, y: b.y + d.h + 0.15 };
}

function removeObject(G, o) {
  let refund = 0;
  if (o.kind === 'piste') {
    G.pistes = G.pistes.filter((p) => p !== o);
    recomputePisteMap(G);
  } else if (o.kind === 'lift') {
    refund = o.cost * 0.4;
    G.occ[o.a] = 0; G.occ[o.b] = 0;
    G.lifts = G.lifts.filter((l) => l !== o);
    o.removed = true;
  } else if (o.kind === 'building') {
    refund = o.cost * 0.4;
    const d = BUILDINGS[o.type];
    for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) G.occ[idx(o.x + dx, o.y + dy)] = 0;
    G.buildings = G.buildings.filter((b) => b !== o);
    o.removed = true;
  }
  G.byId.delete(o.id);
  if (!isSandbox(G)) G.money += refund;
  return refund;
}

// ---------- Speichern ----------
const SAVE_KEY = 'gipfelglueck-save-v1';
function packF(arr, mul) { return Array.from(arr, (v) => Math.round(v * mul)); }
function serialize(G) {
  const o = {
    format: 'gipfelglueck', v: 1, mode: G.mode, seed: G.seed,
    trees: Array.from(G.trees).join(''),
    cannon: packF(G.cannon, 1), groom: packF(G.groom, 100),
    pistes: G.pistes.map((p) => ({ id: p.id, name: p.name, center: p.center, area: p.area, diff: p.diff, open: p.open })),
    lifts: G.lifts.map((l) => ({ id: l.id, type: l.type, name: l.name, a: l.a, b: l.b, open: l.open, cost: l.cost })),
    buildings: G.buildings.map((b) => ({ id: b.id, type: b.type, x: b.x, y: b.y, base: b.base, low: b.low, cost: b.cost, name: b.name, revenueTotal: b.revenueTotal })),
    nextId: G.nextId, money: isFinite(G.money) ? G.money : null, loan: G.loan, price: G.price,
    season: G.season, day: G.day, weather: G.weather, temp: G.temp, wind: G.wind, snowBase: G.snowBase, newSnow: G.newSnow,
    avalancheRisk: G.avalancheRisk, reputation: G.reputation, record: G.record, history: G.history.slice(-30),
    seasonLog: G.seasonLog, goalsDone: G.goalsDone, log: G.log.slice(-40),
  };
  return JSON.stringify(o);
}
function deserialize(str) {
  const o = JSON.parse(str);
  if (o.format !== 'gipfelglueck') throw new Error('Unbekanntes Format');
  const G = newGame(o.mode, o.seed);
  for (let i = 0; i < N * N; i++) G.trees[i] = +o.trees[i] || 0;
  o.cannon.forEach((v, i) => { G.cannon[i] = v; });
  o.groom.forEach((v, i) => { G.groom[i] = v / 100; });
  G.pistes = o.pistes.map((p) => ({ ...p, kind: 'piste', closed: '' }));
  G.lifts = o.lifts.map((l) => ({ ...l, kind: 'lift', broken: 0, ridesToday: 0 }));
  G.buildings = o.buildings.map((b) => ({ ...b, kind: 'building', inside: 0, visitsToday: 0, revenueToday: 0 }));
  for (const l of G.lifts) { G.occ[l.a] = l.id; G.occ[l.b] = l.id; }
  for (const b of G.buildings) { const d = BUILDINGS[b.type]; for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) G.occ[idx(b.x + dx, b.y + dy)] = b.id; }
  Object.assign(G, {
    nextId: o.nextId, money: o.mode === 'sandbox' ? Infinity : o.money, loan: o.loan, price: o.price,
    season: o.season, day: o.day, weather: o.weather, temp: o.temp, wind: o.wind, snowBase: o.snowBase, newSnow: o.newSnow,
    avalancheRisk: o.avalancheRisk || 0, reputation: o.reputation, record: o.record, history: o.history || [],
    seasonLog: o.seasonLog || [], goalsDone: o.goalsDone || [], log: o.log || [],
  });
  rebuildIndex(G);
  recomputePisteMap(G);
  for (const l of G.lifts) initLiftRuntime(G, l);
  G.time = DAY_START;
  startDay(G, true, true);
  return G;
}
