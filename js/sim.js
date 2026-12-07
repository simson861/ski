'use strict';
// Simulation: Tagesablauf, Wetter, Wirtschaft, Gäste, Lifte

const Bus = {
  fns: [],
  on(fn) { this.fns.push(fn); },
  emit(type, data) { for (const f of this.fns) f(type, data); },
};
function msg(G, text, kind = 'info', at) {
  G.log.push({ d: G.day, s: G.season, t: Math.round(G.time), text, kind });
  if (G.log.length > 60) G.log.shift();
  Bus.emit('message', { text, kind, at });
}

const SPAWN = { x: 42.5, y: 42.5 };

// ---------- Wetter ----------
function rollWeather(G) {
  const d = seasonDate(G);
  const m = d.getMonth();
  const baseT = { 11: -4, 0: -7, 1: -5, 2: -1, 3: 2 }[m] ?? 0;
  const p = { sonne: 0.3, wolken: 0.25, schnee: 0.24, nebel: 0.08, sturm: 0.06, foehn: 0.05 };
  if (G.weather === 'schnee') { p.schnee += 0.12; p.sonne += 0.06; }
  if (G.weather === 'sonne') p.sonne += 0.12;
  if (G.weather === 'sturm') p.schnee += 0.1;
  if (m === 2) { p.foehn += 0.07; p.schnee -= 0.08; p.sonne += 0.06; }
  let sum = 0; for (const k in p) sum += p[k];
  let r = rnd() * sum, w = 'wolken';
  for (const k in p) { r -= p[k]; if (r <= 0) { w = k; break; } }
  G.weather = w;
  let t = baseT + (rnd() - 0.5) * 8;
  if (w === 'sonne') t += 1.5;
  if (w === 'schnee') t = Math.min(t, -1) - 1;
  if (w === 'foehn') t = 4 + rnd() * 6;
  G.temp = Math.round(t);
  G.wind = Math.round(w === 'sturm' ? 70 + rnd() * 45 : w === 'foehn' ? 35 + rnd() * 35 : 4 + rnd() * 28);
  G.newSnow = w === 'schnee' ? Math.round(10 + rnd() * 35) : w === 'sturm' ? Math.round(rnd() * 18) : 0;
}

// ---------- Tagesbeginn ----------
function startDay(G, first, loaded) {
  G.skiers = [];
  G.cats = [];
  G.aval = null;
  G.time = DAY_START;
  if (first && !loaded) {
    G.snowBase = 12 + Math.round(rnd() * 22);
    G.weather = 'sonne';
    G.temp = -5; G.wind = 8; G.newSnow = 0;
    for (const t in G.groom) G.groom[t] = 1;
  }
  G.today = newToday();
  G.events = [];
  for (const l of G.lifts) { l.ridesToday = 0; l.broken = 0; if (l.cars) { l.queue = []; for (const c of l.cars) c.riders = []; } }
  for (const b of G.buildings) { b.inside = 0; b.visitsToday = 0; b.revenueToday = 0; }
  buildNav(G);
  updatePisteStatus(G);
  if (!first) morningEvents(G);
  computePlan(G);
  Bus.emit('day', {});
}

function updatePisteStatus(G) {
  for (const p of G.pistes) {
    const ok = p.center.filter((t) => snowDepth(G, t) >= 15).length;
    const was = p.closed;
    p.closed = ok < p.center.length * 0.7 ? 'Zu wenig Schnee' : '';
    if (p.closed && !was && G.day > 0) msg(G, '⚠️ ' + p.name + ' ist gesperrt: zu wenig Schnee. Schneekanonen helfen!', 'warn');
  }
}

function pisteUsable(p) { return p && p.open && !p.closed; }

function liftRunning(G, l) {
  if (!l.open || l.broken > 0) return false;
  if (G.wind > LIFTS[l.type].wind) return false;
  const t = G.time;
  if (t >= LIFT_OPEN && t < LIFT_CLOSE) return true;
  if (l.night && t >= LIFT_CLOSE && t < NIGHT_CLOSE) return true;
  return false;
}
function liftWindOk(G, l) { return G.wind <= LIFTS[l.type].wind; }

function gastroBuildings(G) { return G.buildings.filter((b) => BUILDINGS[b.type].cat === 'gastro'); }
const countB = (G, type) => G.buildings.reduce((s, b) => s + (b.type === type ? 1 : 0), 0);

// Gästeprognose
function computeDemand(G) {
  const r = { total: 0, hotel: 0, night: 0, reason: '', factors: {} };
  const openP = G.pistes.filter(pisteUsable);
  const km = openP.reduce((s, p) => s + p.center.length, 0) * TILE_M / 1000;
  const vl = G.lifts.filter((l) => G.vflag[l.a] >= 1 && l.open && liftWindOk(G, l));
  const runLifts = G.lifts.filter((l) => l.open && liftWindOk(G, l));
  if (!G.lifts.length) { r.reason = 'Noch kein Lift gebaut.'; return r; }
  if (!vl.length) { r.reason = 'Kein Lift fährt vom Tal ab – Gäste kommen nicht auf den Berg.'; return r; }
  if (!openP.length) { r.reason = 'Keine offene Piste.'; return r; }
  const liftCap = runLifts.reduce((s, l) => s + liftCapH(LIFTS[l.type]), 0);
  const diffs = new Set(openP.map((p) => p.diff));
  const gastro = gastroBuildings(G);
  const gastroCap = gastro.reduce((s, b) => s + BUILDINGS[b.type].cap, 0);
  let base = 50 + km * 85 + Math.sqrt(liftCap) * 5 + diffs.size * 25 + gastroCap * 2 + countB(G, 'funpark') * 60;
  const repF = 0.35 + G.reputation * 1.3;
  const wF = WEATHER[G.weather].guests;
  const hol = holidayFactor(seasonDate(G));
  let q = 0, qn = 0;
  for (const p of openP) for (const t of p.center) { q += Math.min(1, G.groom[t]) * clamp((snowDepth(G, t) - 10) / 40, 0.3, 1); qn++; }
  const snowF = 0.55 + 0.45 * (qn ? q / qn : 0);
  const powder = G.newSnow >= 20 && G.weather !== 'sturm' ? 1.25 : 1;
  const fair = 22 + km * 2.4 + diffs.size * 3 + (G.lifts.some((l) => l.type === 'gondel') ? 6 : 0) + Math.min(10, gastro.length * 1.5);
  const pF = clamp(1.35 - (G.price / fair - 1) * 1.3, 0.12, 1.6);
  const rentF = countB(G, 'verleih') ? 1.08 : 1;
  let demand = base * repF * wF * hol * snowF * powder * pF * rentF * (0.9 + rnd() * 0.2);
  const parkCap = 250 + countB(G, 'parkplatz') * BUILDINGS.parkplatz.guests;
  const lCap = liftCap * 0.95;
  const occ = clamp(0.25 + G.reputation * 0.9, 0.2, 1) * clamp(pF, 0.5, 1);
  r.hotel = Math.round(countB(G, 'hotel') * BUILDINGS.hotel.beds * occ);
  let day = Math.min(demand, parkCap);
  if (demand > parkCap) r.reason = 'Engpass: Parkplätze (' + fmtNum(parkCap) + ').';
  if (day + r.hotel > lCap) { day = Math.max(0, lCap - r.hotel); r.reason = 'Engpass: Liftkapazität.'; }
  r.total = Math.round(day + r.hotel);
  r.fair = fair; r.factors = { km, liftCap, repF, wF, hol, snowF, pF, powder };
  // Nachtskilauf
  const nightV = vl.filter((l) => l.night);
  if (nightV.length) {
    const litKm = G.pistes.filter((p) => pisteUsable(p) && p.night).reduce((s, p) => s + p.center.length, 0) * TILE_M / 1000;
    r.night = Math.round(Math.min(lCap * 0.5, (30 + litKm * 70) * repF * Math.min(wF, 1.1) * clamp(pF, 0.4, 1.2)));
  }
  return r;
}

function computePlan(G) {
  const d = computeDemand(G);
  const total = d.total;
  const k = Math.max(1, Math.ceil(total / 260));
  G.plan = { ...d, k, objs: Math.ceil(total / k), spawned: 0, nightObjs: Math.ceil(d.night / k), nightSpawned: 0 };
  G.forecast = d;
}

// Anteil der Ankünfte bis zur Uhrzeit
function arrivalCdf(t) {
  const pts = [[480, 0], [540, 0.3], [600, 0.62], [660, 0.82], [750, 0.95], [810, 1]];
  if (t <= pts[0][0]) return 0;
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return lerp(va, vb, (t - a) / (b - a)); }
  return 1;
}

// ---------- Morgendliche Ereignisse ----------
function morningEvents(G) {
  const risk = G.avalancheRisk;
  if (risk > 0.2) {
    if (countB(G, 'rettung')) {
      G.events.push({ t: 470, fn: () => { msg(G, '💥 Die Pistenrettung hat nach dem Neuschnee Lawinen kontrolliert abgesprengt.', 'info'); pay(G, 500, 'costEvents'); Bus.emit('blast', {}); } });
      G.avalancheRisk = 0;
    } else if (rnd() < risk * 0.6 && G.pistes.some((p) => p.diff >= 2)) {
      G.events.push({ t: 600 + rnd() * 240, fn: () => triggerAvalanche(G) });
    }
  }
  if (G.lifts.length && rnd() < 0.05 + G.lifts.length * 0.012) {
    const l = pick(G.lifts);
    G.events.push({ t: 560 + rnd() * 300, fn: () => {
      if (l.removed) return;
      l.broken = 60 + rnd() * 120; pay(G, 2500, 'costEvents');
      msg(G, '🔧 Störung am ' + l.name + '! Die Techniker reparieren (2.500 €).', 'warn', { x: l.g.ax, y: l.g.ay });
    } });
  }
  if (G.plan && rnd() < 0.06) {
    G.events.push({ t: 540, fn: () => { const n = 60 + Math.round(rnd() * 80); G.plan.objs += Math.ceil(n / G.plan.k); G.plan.total += n; msg(G, '🚌 Ein Reisebus mit ' + n + ' Gästen kommt heute zu Besuch!', 'good'); } });
  }
  if (rnd() < 0.03) {
    G.events.push({ t: 700, fn: () => { G.reputation = Math.min(1, G.reputation + 0.03); msg(G, '📰 Die Zeitung schwärmt von deinem Skigebiet!', 'good'); } });
  }
  if (G.pistes.some((p) => p.diff === 3 && pisteUsable(p)) && rnd() < 0.05) {
    G.events.push({ t: 600, fn: () => { pay(G, 3000, 'costEvents'); G.reputation = Math.min(1, G.reputation + 0.02); const n = 150; G.plan.objs += Math.ceil(n / G.plan.k); G.plan.total += n; msg(G, '🏁 Heute findet ein Skirennen auf der schwarzen Piste statt! (+150 Zuschauer)', 'good'); } });
  }
}

function triggerAvalanche(G) {
  const cand = G.pistes.filter((p) => p.diff >= 2 && pisteUsable(p));
  if (!cand.length) return;
  const p = pick(cand);
  const k = Math.floor(rnd() * Math.max(1, p.center.length * 0.4));
  const t = p.center[k];
  const x = tCX(t) - 2 + rnd() * 2, y = tCY(t) - 2 + rnd() * 2;
  G.aval = { x, y, life: 0, max: 9, hit: new Set() };
  msg(G, '🏔️ Lawinenabgang an der ' + p.name + '! Ohne Pistenrettung dauert die Bergung lange.', 'bad', { x, y });
  G.avalancheRisk = 0;
}

function updateAvalanche(G, dt) {
  const a = G.aval; if (!a) return;
  const [gx, gy] = tileGrad(G, clamp(Math.floor(a.x), 0, N - 1), clamp(Math.floor(a.y), 0, N - 1));
  const gl = Math.hypot(gx, gy) || 1;
  const sp = 1.1 * dt;
  a.x = clamp(a.x - gx / gl * sp, 0.5, N - 0.5); a.y = clamp(a.y - gy / gl * sp, 0.5, N - 0.5);
  a.life += sp;
  const t = idx(Math.floor(a.x), Math.floor(a.y));
  for (const p of G.pistes) if (!a.hit.has(p.id) && p.area.includes(t)) { a.hit.add(p.id); p.closed = 'Lawine'; }
  for (const s of G.skiers) {
    if ((s.st === 'ski' || s.st === 'fallen') && Math.hypot(s.x - a.x, s.y - a.y) < 1.4) { s.st = 'buried'; s.timer = 60; s.mood -= 40; }
  }
  Bus.emit('avalanche', a);
  if (a.life > a.max) G.aval = null;
}

// ---------- Tagesende ----------
function endDay(G) {
  for (const s of G.skiers) finishSkier(G, s, true);
  G.skiers = [];
  const T = G.today;
  // Kosten
  for (const l of G.lifts) if (l.ridesToday > 0 || l.open) pay(G, LIFTS[l.type].op, 'costLift');
  for (const b of G.buildings) pay(G, BUILDINGS[b.type].maint, 'costMaint');
  if (T.guests > 0) pay(G, 400 + T.guests * 4, 'costStaff');
  if (G.nightLifts && T.night > 0) pay(G, countB(G, 'flutlicht') * 40, 'costLight');
  if (G.loan > 0) pay(G, G.loan * 0.0012, 'costInterest');
  // Hotel
  const hotels = G.buildings.filter((b) => b.type === 'hotel');
  if (hotels.length && G.plan) {
    const per = G.plan.hotel / hotels.length;
    for (const h of hotels) { const r = per * BUILDINGS.hotel.night; earn(G, r, 'hotel'); h.revenueToday += r; h.revenueTotal += r; h.visitsToday = Math.round(per); }
  }
  const income = T.tickets + T.gastro + T.hotel + T.service + T.night + T.parking;
  const costs = T.costLift + T.costMaint + T.costStaff + T.costSnow + T.costGroom + T.costInterest + T.costLight + T.costEvents;
  const sat = T.satN ? T.satSum / T.satN : null;
  if (sat !== null) G.reputation = clamp(G.reputation * 0.8 + (sat / 100) * 0.2, 0, 1);
  G.record = Math.max(G.record, T.guests);
  const entry = { s: G.season, d: G.day, guests: T.guests, income, costs, build: T.build, sat, weather: G.weather, money: G.money, cmp: topComplaints(T) };
  G.history.push(entry);
  if (G.history.length > 60) G.history.shift();
  checkGoals(G);
  const report = { ...entry, T: { ...T }, stranded: T.stranded };

  // Nacht: Schnee
  if (G.temp > 0) {
    G.snowBase = Math.max(0, G.snowBase - G.temp * 2.2);
    for (let t = 0; t < N * N; t++) if (G.cannon[t] > 0) G.cannon[t] = Math.max(0, G.cannon[t] - G.temp * 1.1);
  }
  G.snowBase *= 0.985;
  for (let t = 0; t < N * N; t++) if (G.cannon[t] > 0) G.cannon[t] *= 0.99;

  G.day++;
  let seasonEnd = false;
  if (G.day >= SEASON_DAYS) { seasonEnd = true; }
  const prevW = G.weather;
  rollWeather(G);
  report.nextWeather = G.weather;
  const nightT = G.temp - 3;
  // Schneekanonen
  const cannons = G.buildings.filter((b) => b.type === 'kanone');
  if (cannons.length && nightT <= -2) {
    const add = 4 + Math.min(6, -nightT - 2) * 0.8;
    for (const c of cannons) {
      const r = BUILDINGS.kanone.radius;
      for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) {
        if (!inMap(x, y)) continue;
        if (Math.hypot(x - c.x, y - c.y) > r + 0.3) continue;
        const t = idx(x, y);
        if (!G.pisteMap[t]) continue;
        G.cannon[t] = Math.min(150, G.cannon[t] + add);
      }
      pay(G, 150, 'costSnow');
    }
    report.snowMade = true;
  }
  // Neuschnee
  if (G.newSnow > 0) {
    G.snowBase += G.newSnow;
    for (let t = 0; t < N * N; t++) if (G.pisteMap[t]) G.groom[t] = Math.min(G.groom[t], 0.7);
    G.avalancheRisk = G.newSnow >= 26 ? clamp((G.newSnow - 18) / 40, 0.2, 0.7) : G.avalancheRisk * 0.5;
  } else G.avalancheRisk *= 0.5;
  // Pistenpräparierung
  const garages = countB(G, 'pistenraupe');
  if (garages) {
    let capT = garages * BUILDINGS.pistenraupe.groom;
    const tiles = [];
    for (let t = 0; t < N * N; t++) if (G.pisteMap[t] && G.groom[t] < 0.98) tiles.push(t);
    tiles.sort((a, b) => G.groom[a] - G.groom[b]);
    for (const t of tiles) { if (capT-- <= 0) break; G.groom[t] = 1; }
    pay(G, garages * 300, 'costGroom');
  }
  // Ohne Raupe erholt sich die Piste nur wenig
  for (let t = 0; t < N * N; t++) if (G.pisteMap[t]) G.groom[t] = Math.min(1, G.groom[t] + 0.06);

  report.costsNight = (G.today.costSnow || 0) + (G.today.costGroom || 0);
  report.money = G.money;
  Bus.emit('dayEnd', report);
  if (seasonEnd) endSeason(G);
  startDay(G, false);
  void prevW;
}

function endSeason(G) {
  const h = G.history.filter((e) => e.s === G.season);
  const sum = (f) => h.reduce((s, e) => s + (e[f] || 0), 0);
  const rep = { season: G.season, guests: sum('guests'), income: sum('income'), costs: sum('costs'), build: sum('build'),
    best: h.reduce((m, e) => Math.max(m, e.guests), 0), rating: G.reputation };
  // Sommerpause: Wartung
  const summer = G.buildings.reduce((s, b) => s + BUILDINGS[b.type].maint * 12, 0) + G.lifts.reduce((s, l) => s + LIFTS[l.type].op * 5, 0);
  pay(G, summer, 'costMaint');
  rep.summer = summer;
  G.seasonLog.push(rep);
  G.season++; G.day = 0;
  G.snowBase = 8 + Math.round(rnd() * 25);
  for (let t = 0; t < N * N; t++) { G.cannon[t] = 0; G.groom[t] = 1; }
  G.weather = 'sonne';
  Bus.emit('seasonEnd', rep);
}

function checkGoals(G) {
  if (isSandbox(G)) return;
  for (const g of GOALS) {
    if (G.goalsDone.includes(g.id)) continue;
    if (g.check(G)) {
      G.goalsDone.push(g.id);
      if (g.reward) earn(G, g.reward, 'service');
      Bus.emit('goal', g);
    }
  }
}

// ---------- Skifahrer ----------
let skierSeq = 1;
function spawnSkier(G, night) {
  const k = G.plan.k;
  const r = rnd();
  const begF = countB(G, 'verleih') || countB(G, 'skischule') ? 0.42 : 0.33;
  const skill = r < begF ? 0 : r < begF + 0.45 ? 1 : 2;
  const s = {
    id: skierSeq++, x: SPAWN.x + (rnd() - 0.5) * 0.8, y: SPAWN.y + (rnd() - 0.5) * 0.8, st: 'walk', tile: idx(42, 42),
    skill, col: pick(SKIER_COLORS), hat: pick(SKIER_COLORS), k, hunger: 0.05 + rnd() * 0.2, cold: 0, energy: 0.8 + rnd() * 0.4,
    mood: 62, leaveAt: night ? 1235 + rnd() * 20 : 840 + rnd() * 150 - (skill === 0 ? 40 : 0), wantsHome: false,
    phase: rnd() * 6, amp: [0.22, 0.45, 0.6][skill] * (0.7 + rnd() * 0.5), dirX: 0.7, dirY: 0.7, face: 1, pid: 0, lastPiste: 0,
    runs: 0, night: !!night, wait: 0, timer: 0, alpha: 1, walkPhase: 0,
  };
  if (s.skill === 0 && countB(G, 'skischule') && rnd() < 0.5) { earn(G, 40 * k, 'service'); s.mood += 8; s.lesson = true; }
  if (countB(G, 'verleih') && rnd() < 0.3) earn(G, 25 * k, 'service');
  if (countB(G, 'parkplatz')) earn(G, 4 * k / 2.5, 'parking');
  earn(G, (night ? G.price * 0.6 : G.price) * k, night ? 'night' : 'tickets');
  G.today.guests += k;
  // Preisgefühl
  const fair = G.forecast ? G.forecast.fair : 40;
  const pm = clamp((fair - G.price) * 0.5, -12, 8);
  s.mood += pm;
  if (pm < -2) G.today.cmp.price += -pm * 0.3 * k;
  G.skiers.push(s);
  goToValleyLift(G, s);
  return s;
}

function goToValleyLift(G, s) {
  const opts = G.nav.valleyLifts.filter((l) => liftRunning(G, l) && (!s.night || l.night));
  if (!opts.length) { s.wantsHome = true; goExit(G, s); return; }
  let sum = 0; const w = opts.map((l) => { const v = (l.topPref ? l.topPref[s.skill] : 0.5) / (1 + l.queue.length / 10); sum += v; return v; });
  let r = rnd() * sum, ch = opts[0];
  for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) { ch = opts[i]; break; } }
  walkTo(s, tCX(ch.a), tCY(ch.a), { type: 'queue', lift: ch.id });
}

function walkTo(s, x, y, then) {
  s.st = 'walk'; s.tx = x; s.ty = y; s.then = then;
}

function goExit(G, s) {
  s.wantsHome = true;
  walkTo(s, SPAWN.x + (rnd() - 0.5) * 0.6, SPAWN.y + (rnd() - 0.5) * 0.6, { type: 'exit' });
}

function finishSkier(G, s, forced) {
  if (s.st === 'gone') return;
  if (s.st === 'inside') { const b = G.byId.get(s.building); if (b) b.inside = Math.max(0, b.inside - 1); }
  if (forced && s.st !== 'walk') s.mood -= 5;
  G.today.satSum += clamp(s.mood, 0, 100) * s.k;
  G.today.satN += s.k;
  s.st = 'gone';
}

let strandedMsgDay = -1;
function rescue(G, s) {
  s.mood -= 25;
  G.today.stranded += s.k; G.today.cmp.stuck += 5 * s.k;
  if (strandedMsgDay !== G.day * 100 + G.season) {
    strandedMsgDay = G.day * 100 + G.season;
    msg(G, '🆘 Gäste stecken fest und müssen ins Tal gebracht werden. Fehlt eine Abfahrt oder ein Lift?', 'bad', { x: s.x, y: s.y });
  }
  s.st = 'fade'; s.timer = 1.2;
}

function edgeUsable(G, s, e) {
  if (e.k === 2) { const l = G.byId.get(e.id); return l && liftRunning(G, l) && (!s.night || l.night); }
  const p = G.byId.get(e.id);
  if (!p) return false;
  if (p.id === s.pid && p.open) return true;
  return pisteUsable(p);
}

function decide(G, s) {
  const t = s.tile, nav = G.nav;
  if (!s.wantsHome && (G.time >= s.leaveAt || s.energy <= 0 || s.mood < 12 || G.time >= (s.night ? NIGHT_CLOSE - 15 : LIFT_CLOSE + 10))) s.wantsHome = true;
  if (G.vflag[t] >= 1 && s.wantsHome) {
    if (tryVisit(G, s)) return;
    goExit(G, s); return;
  }
  if (tryVisit(G, s)) return;
  const all = nav.out[t] || [];
  const opts = all.filter((e) => edgeUsable(G, s, e));
  if (s.wantsHome) {
    let best = null, bd = Infinity;
    for (const e of opts) { if (e.k === 2) continue; const d = nav.distDown[e.to] + e.len; if (d < bd) { bd = d; best = e; } }
    if (!best) for (const e of opts) { if (e.k !== 2) continue; const d = nav.dist[e.to] + e.len; if (d < bd) { bd = d; best = e; } }
    if (best && isFinite(bd)) { takeEdge(G, s, best); return; }
    if (G.vflag[t] >= 1) { goExit(G, s); return; }
    rescue(G, s); return;
  }
  if (!opts.length) {
    if (G.vflag[t] >= 1) { goToValleyLift(G, s); return; }
    // vielleicht wartet man auf den Lift (z. B. Störung)
    if (all.some((e) => e.k === 2 && G.byId.get(e.id) && G.byId.get(e.id).broken > 0)) {
      s.st = 'idle'; s.timer = 20; return;
    }
    rescue(G, s); return;
  }
  const curP = G.byId.get(s.pid);
  const continues = opts.some((e) => e.k === 0 && e.id === s.pid);
  let sum = 0; const w = [];
  for (const e of opts) {
    let sc;
    if (e.k !== 2) {
      const p = G.byId.get(e.id);
      sc = PREF[s.skill][p.diff] + 0.02;
      if (e.id === s.pid) sc *= 4;
      else if (e.id === s.lastPiste) sc *= 0.6;
      if (e.k === 1 && continues) sc *= 0.35;
      if (!isFinite(nav.dist[e.to])) sc *= 0.02;
      if (s.night && !G.lit[e.to]) sc *= 0.02;
    } else {
      const l = G.byId.get(e.id);
      sc = 1.4 / (1 + l.queue.length / (LIFTS[l.type].seats * 5));
      sc *= l.topPref ? l.topPref[s.skill] : 0.5;
      if (l.type === 'teppich') sc *= s.skill === 0 ? 2 : 0.1;
      if (continues) sc *= 0.3;
      if (e.at !== t) sc *= 0.8;
    }
    w.push(sc); sum += sc;
  }
  let r = rnd() * sum, ch = opts[0];
  for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) { ch = opts[i]; break; } }
  void curP;
  takeEdge(G, s, ch);
}

function takeEdge(G, s, e) {
  if (e.k === 2) {
    const l = G.byId.get(e.id);
    s.lastPiste = s.pid || s.lastPiste; s.pid = 0;
    if (e.at === s.tile) joinQueue(G, s, l);
    else walkTo(s, tCX(e.at), tCY(e.at), { type: 'queue', lift: l.id });
    return;
  }
  const p = G.byId.get(e.id);
  if (s.pid !== e.id) onNewPiste(G, s, p);
  s.pid = e.id;
  s.st = 'ski'; s.from = s.tile; s.to = e.to; s.p = 0; s.len = Math.max(0.3, e.len);
  s.sx = s.x; s.sy = s.y; // Startpunkt (weicher Übergang)
}

function onNewPiste(G, s, p) {
  if (s.pid) s.lastPiste = s.pid;
  const d = p.diff - 1 - s.skill;
  if (d >= 2) { s.mood -= 6; G.today.cmp.hard += s.k * 2; } else if (d === 1) { s.mood -= 3; G.today.cmp.hard += s.k; } else if (d === 0) s.mood += 3; else s.mood += 1;
}

function joinQueue(G, s, l) {
  s.st = 'queue'; s.lid = l.id; s.tile = l.a; s.wait = 0;
  l.queue.push(s);
}

function tryVisit(G, s) {
  const list = G.nav.nearB[s.tile];
  if (!list) return false;
  for (const bid of list) {
    const b = G.byId.get(bid); if (!b) continue;
    const def = BUILDINGS[b.type];
    let want = 0;
    if (def.apres) { if (G.time >= 860 && !s.apresDone && !s.night) want = s.wantsHome ? 0.55 : 0.3; }
    else if (s.hunger > 0.55) want = 0.65;
    else if (s.cold > 0.6) want = 0.45;
    else if (b.type === 'kiosk' && s.hunger > 0.3) want = 0.2;
    if (s.visited === bid && G.time - s.visitT < 90) want = 0;
    if (s.wantsHome && !def.apres) want *= 0.3;
    if (want && rnd() < want) {
      if (b.inside >= def.cap) { s.mood -= 2; continue; }
      const door = bDoor(G, b);
      s.retTile = s.tile;
      walkTo(s, door.x, door.y, { type: 'enter', b: bid });
      return true;
    }
  }
  return false;
}

function enterBuilding(G, s, b) {
  const def = BUILDINGS[b.type];
  if (b.removed || b.inside >= def.cap) { s.mood -= 3; resumeFrom(G, s); return; }
  b.inside++; s.st = 'inside'; s.building = b.id;
  s.timer = def.stay[0] + rnd() * (def.stay[1] - def.stay[0]);
}
function leaveBuilding(G, s) {
  const b = G.byId.get(s.building);
  if (b) {
    const def = BUILDINGS[b.type];
    b.inside = Math.max(0, b.inside - 1);
    const spend = def.spend * s.k * (0.8 + rnd() * 0.5);
    earn(G, spend, 'gastro');
    b.revenueToday += spend; b.revenueTotal += spend; b.visitsToday += s.k;
    s.mood += def.apres ? 12 : 6;
    s.hunger = Math.max(0, s.hunger - (b.type === 'kiosk' ? 0.3 : 0.8));
    s.cold = 0; s.energy = Math.min(1.2, s.energy + 0.2);
    s.visited = b.id; s.visitT = G.time;
    if (def.apres) { s.apresDone = true; s.wantsHome = true; }
    const d = bDoor(G, b); s.x = d.x; s.y = d.y;
  }
  resumeFrom(G, s);
}
function resumeFrom(G, s) {
  const t = s.retTile ?? s.tile;
  walkTo(s, tCX(t), tCY(t), { type: 'resume', tile: t });
}

function updateSkier(G, s, dt, dm) {
  // Bedürfnisse
  if (s.st !== 'inside') {
    s.hunger += dm * (G.time > 690 && G.time < 810 ? 0.0045 : 0.0018);
    if (G.temp < -9 || G.wind > 40) s.cold += dm * 0.003;
    if (s.hunger > 0.95) { s.mood -= dm * 0.03; G.today.cmp.hunger += dm * 0.02 * s.k; }
    if (s.cold > 1) { s.mood -= dm * 0.02; G.today.cmp.cold += dm * 0.01 * s.k; }
  }
  switch (s.st) {
    case 'walk': {
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
      const sp = 0.75 * dt;
      s.walkPhase += dt * 8;
      if (d <= sp) {
        s.x = s.tx; s.y = s.ty;
        const th = s.then; s.then = null;
        arrive(G, s, th);
      } else { s.x += dx / d * sp; s.y += dy / d * sp; s.face = dx - dy >= 0 ? 1 : -1; }
      break;
    }
    case 'queue': {
      s.wait += dm;
      if (s.wait > 12) { s.mood -= dm * 0.08; G.today.cmp.queue += dm * 0.05 * s.k; }
      const l = G.byId.get(s.lid);
      if (!l) { s.st = 'idle'; s.timer = 0.1; break; }
      const i = l.queue.indexOf(s);
      const col = i % 3, row = Math.floor(i / 3);
      const g = l.g;
      const tx = g.ax - g.dx * (0.55 + row * 0.2) + (-g.dy) * (col - 1) * 0.16;
      const ty = g.ay - g.dy * (0.55 + row * 0.2) + (g.dx) * (col - 1) * 0.16;
      s.x += (tx - s.x) * Math.min(1, dt * 4); s.y += (ty - s.y) * Math.min(1, dt * 4);
      break;
    }
    case 'ride': break; // Position durch den Lift
    case 'ski': {
      const a = s.from, b = s.to;
      const ax = tCX(a), ay = tCY(a), bx = tCX(b), by = tCY(b);
      const slope = Math.max(0, tH(G, a) - tH(G, b)) / (s.len * TILE_M);
      const g = Math.min(1, G.groom[b]);
      let sp = [0.95, 1.3, 1.65][s.skill] * clamp(0.55 + slope * 2.2, 0.55, 1.9) * (0.75 + 0.25 * g);
      if (G.vflag[b] >= 1) sp = Math.min(sp, 0.8);
      s.p += sp * dt / s.len;
      const p = Math.min(1, s.p);
      const ex = (bx - ax) / s.len, ey = (by - ay) / s.len;
      const kk = Math.min(1, dt * 3);
      s.dirX += (ex - s.dirX) * kk; s.dirY += (ey - s.dirY) * kk;
      const dl = Math.hypot(s.dirX, s.dirY) || 1;
      s.phase += sp * dt * (2.6 - s.skill * 0.5);
      const amp = G.vflag[b] >= 1 ? 0.1 : s.amp;
      const off = Math.sin(s.phase) * amp;
      let cx = lerp(ax, bx, p), cy = lerp(ay, by, p);
      if (s.sx !== undefined) {
        const blend = Math.max(0, 1 - s.p * 1.5);
        if (blend > 0) { cx = lerp(cx, s.sx, blend * 0.5); cy = lerp(cy, s.sy, blend * 0.5); } else s.sx = undefined;
      }
      s.x = cx + (-s.dirY / dl) * off; s.y = cy + (s.dirX / dl) * off;
      s.face = Math.cos(s.phase) > 0 ? 1 : -1;
      if (s.p >= 1) {
        s.tile = b;
        onTile(G, s, b);
        if (s.st === 'ski' && !(G.nav.out[b] || []).some((e) => e.k === 0 && e.id === s.pid)) s.mood += 2.5;
        if (s.st === 'ski') decide(G, s);
      }
      break;
    }
    case 'inside':
      s.timer -= dm;
      if (s.timer <= 0) leaveBuilding(G, s);
      break;
    case 'fallen':
      s.timer -= dt;
      if (s.timer <= 0) { s.st = 'ski'; }
      break;
    case 'buried':
      s.timer -= dm;
      if (s.timer <= 0) { s.st = 'fade'; s.timer = 1; }
      break;
    case 'idle':
      s.timer -= dm;
      if (s.timer <= 0) decide(G, s);
      break;
    case 'fade':
      s.timer -= dt; s.alpha = Math.max(0, s.timer);
      if (s.timer <= 0) finishSkier(G, s);
      break;
  }
}

function onTile(G, s, t) {
  if (G.pisteMap[t]) {
    G.groom[t] = Math.max(0.12, G.groom[t] - 0.0022 * s.k);
    const gq = G.groom[t] + 0.15, sq = clamp((snowDepth(G, t) - 5) / 30, 0, 1);
    const q = Math.min(gq, sq);
    s.mood += (q - 0.45) * 0.4;
    if (q < 0.4) { if (gq < sq) G.today.cmp.bumpy += 0.05 * s.k; else G.today.cmp.snow += 0.05 * s.k; }
    const p = G.byId.get(s.pid);
    const diff = p ? p.diff : 1;
    s.energy -= 0.0022 * (1 + diff * 0.3);
    const over = diff - 1 - s.skill;
    const fallP = 0.0015 + Math.max(0, over) * 0.03 + (G.groom[t] < 0.4 ? 0.006 : 0) + (s.lesson ? -0.001 : 0);
    if (rnd() < fallP) {
      s.st = 'fallen'; s.timer = 2 + rnd() * 3; s.mood -= countB(G, 'rettung') ? 1 : 3; if (over > 0) G.today.cmp.hard += s.k * 0.5; G.today.falls += s.k;
      s.p = 0.999; // danach weiter
      Bus.emit('fall', s);
    }
  }
}

function arrive(G, s, th) {
  if (!th) { decide(G, s); return; }
  switch (th.type) {
    case 'queue': {
      const l = G.byId.get(th.lift);
      if (l && liftRunning(G, l)) joinQueue(G, s, l);
      else { s.tile = l ? l.a : s.tile; if (G.vflag[s.tile] >= 1 && G.time >= LIFT_CLOSE) goExit(G, s); else decide(G, s); }
      break;
    }
    case 'exit': finishSkier(G, s); break;
    case 'enter': { const b = G.byId.get(th.b); if (b) enterBuilding(G, s, b); else resumeFrom(G, s); break; }
    case 'resume': s.tile = th.tile; s.pid = s.pid || 0; decide(G, s); break;
    default: decide(G, s);
  }
}

// ---------- Lifte ----------
function updateLift(G, l, dt, dm) {
  const def = LIFTS[l.type];
  const running = liftRunning(G, l);
  if (l.broken > 0) { l.broken -= dm; if (l.broken <= 0) { l.broken = 0; msg(G, '✅ ' + l.name + ' läuft wieder.', 'good'); } }
  // Warteschlange auflösen, wenn der Lift nicht fährt
  if (!running && l.queue.length && l.broken <= 0) {
    const q = l.queue; l.queue = [];
    for (const s of q) { s.st = 'idle'; s.timer = 0.01; s.tile = l.a; if (G.time >= LIFT_CLOSE) s.wantsHome = true; }
  } else if (l.broken > 0) {
    for (const s of l.queue) s.mood -= dm * 0.05;
  }
  const hasRiders = l.cars.some((c) => c.riders.length);
  if (l.broken > 0 || (!running && !hasRiders)) { l.moving = false; return; }
  l.moving = true;
  const L = l.g.len, loop = L * 2;
  const v = def.speed * dt;
  for (const c of l.cars) {
    const prev = c.s;
    c.s += v;
    if (prev < L && c.s >= L) {
      // Bergstation: aussteigen
      for (const s of c.riders) {
        s.st = 'idle'; s.timer = 0.01; s.tile = l.b;
        s.x = l.g.bx + l.g.dx * 0.35 + (rnd() - 0.5) * 0.3; s.y = l.g.by + l.g.dy * 0.35 + (rnd() - 0.5) * 0.3;
        s.runs++; s.pid = 0;
        s.energy -= 0.01;
      }
      c.riders = [];
    }
    if (c.s >= loop) {
      c.s -= loop;
      if (running) {
        for (let k = 0; k < def.seats && l.queue.length; k++) {
          const s = l.queue.shift();
          s.st = 'ride'; c.riders.push(s); l.ridesToday += s.k;
          s.mood += s.wait < 5 ? 1 : 0;
        }
      }
    }
  }
  // Fahrgäste positionieren
  for (const c of l.cars) {
    if (!c.riders.length) continue;
    const f = c.s / L;
    const px = l.g.ax + l.g.dx * c.s, py = l.g.ay + l.g.dy * c.s;
    c.riders.forEach((s, i) => {
      const side = (i - (c.riders.length - 1) / 2) * 0.09;
      s.x = px + (-l.g.dy) * (0.14 + side) + (def.ground ? -l.g.dx * i * 0.25 : 0);
      s.y = py + (l.g.dx) * (0.14 + side) + (def.ground ? -l.g.dy * i * 0.25 : 0);
      s.f = f;
    });
  }
}

// Seilhöhe (Pixel) an Position f (0..1)
function cableZ(l, f) {
  const sp = l.supports;
  for (let i = 0; i < sp.length - 1; i++) {
    const a = sp[i], b = sp[i + 1];
    if (f <= b.f || i === sp.length - 2) {
      const u = clamp((f - a.f) / (b.f - a.f || 1), 0, 1);
      const sag = (LIFTS[l.type].ground ? 2 : 7) * 4 * u * (1 - u) * (b.f - a.f) * 3;
      return lerp(a.z, b.z, u) - sag;
    }
  }
  return sp[0].z;
}

// ---------- Pistenraupen ----------
function updateCats(G, dt) {
  const garages = G.buildings.filter((b) => b.type === 'pistenraupe');
  const active = G.time >= 1050 && G.time < DAY_END - 5;
  if (!active || !garages.length || !G.pistes.length) { G.cats = []; return; }
  const want = Math.min(garages.length * 2, G.pistes.length + 1);
  while (G.cats.length < want) {
    const p = pick(G.pistes);
    if (p.night && G.time < NIGHT_CLOSE) { if (G.pistes.every((q) => q.night)) break; continue; }
    G.cats.push({ pid: p.id, k: p.center.length - 1, dir: -1, p: 0, x: tCX(p.center[p.center.length - 1]), y: tCY(p.center[p.center.length - 1]), face: 1 });
  }
  for (const c of G.cats) {
    const p = G.byId.get(c.pid);
    if (!p) { c.dead = true; continue; }
    const k2 = c.k + c.dir;
    if (k2 < 0 || k2 >= p.center.length) { c.dir *= -1; continue; }
    const a = p.center[c.k], b = p.center[k2];
    const len = Math.hypot(tCX(a) - tCX(b), tCY(a) - tCY(b));
    c.p += 0.45 * dt / len;
    if (c.p >= 1) { c.p = 0; c.k = k2; continue; }
    const nx = lerp(tCX(a), tCX(b), c.p), ny = lerp(tCY(a), tCY(b), c.p);
    const dx = nx - c.x, dy = ny - c.y;
    if (Math.abs(dx - dy) > 0.0001) c.face = dx - dy >= 0 ? 1 : -1;
    c.dx = dx; c.dy = dy;
    c.x = nx; c.y = ny;
  }
  G.cats = G.cats.filter((c) => !c.dead);
}

// ---------- Hauptschritt ----------
function simStep(G, dtReal) {
  const dt = dtReal * G.speed;     // Simulationssekunden
  if (dt <= 0) return;
  const steps = Math.ceil(dt / 0.1);
  const h = dt / steps;
  for (let i = 0; i < steps; i++) step(G, h);
}

function step(G, dt) {
  const dm = dt * MIN_PER_SEC;
  const before = G.time;
  G.time += dm;
  // Ereignisse
  if (G.events.length) {
    for (const e of G.events) if (!e.done && G.time >= e.t) { e.done = true; e.fn(); }
  }
  // Gäste kommen an
  if (G.plan && G.time < 840) {
    const target = Math.floor(G.plan.objs * arrivalCdf(G.time));
    let n = 0;
    while (G.plan.spawned < target && n < 6) { G.plan.spawned++; spawnSkier(G, false); n++; }
  }
  if (G.plan && G.plan.nightObjs && G.time >= 1080 && G.time < 1170) {
    const target = Math.floor(G.plan.nightObjs * clamp((G.time - 1080) / 90, 0, 1));
    while (G.plan.nightSpawned < target) { G.plan.nightSpawned++; spawnSkier(G, true); }
  }
  if (before < LIFT_CLOSE && G.time >= LIFT_CLOSE) Bus.emit('liftsClose', {});
  for (const l of G.lifts) updateLift(G, l, dt, dm);
  for (const s of G.skiers) updateSkier(G, s, dt, dm);
  if (G.skiers.length && G.skiers.some((s) => s.st === 'gone')) G.skiers = G.skiers.filter((s) => s.st !== 'gone');
  updateAvalanche(G, dt);
  updateCats(G, dt);
  if (G.time >= DAY_END) endDay(G);
}
