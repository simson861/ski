'use strict';
// Wirtschafts-Simulation (Entwicklungswerkzeug, nicht Teil des Spiels): Ein Bot spielt eine Karriere auf dem
// Fantasieberg über mehrere Saisons. Er baut eine feste Ausbau-Liste ab, sobald das Geld reicht (mit Reserve),
// kauft die nötigen Grundstücke, setzt den Ticketpreis knapp unter „fair“ und holt nach jedem Tag alle Prämien ab
// (Ziele, Kapitel, Medaillen, Gästewunsch). Ausgabe: Kontostand, Gewinn,
// Steuer, Gäste und Ausbau je Saison – zum Einstellen der Spielbalance.
//   node tools/economy-sim.js [Saisons=8] [Seed=1]
const fs = require('fs'), path = require('path'), vm = require('vm');

const SEASONS = +(process.argv[2] || 8), SEED = +(process.argv[3] || 1);
const dir = path.join(__dirname, '..', 'public', 'js');
const files = ['util', 'data', 'maps', 'formen', 'terrain', 'world', 'nav', 'sim'];
const src = files.map((f) => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n;\n');

const harness = `
(function run() {
  let seed = ${SEED} * 7919;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  setWorld(null);
  const G = newGame('karriere', 20261207 + ${SEED});
  G.tutorial = -1;
  const P = (x, z) => ({ x, z });
  const out = [], built = [];
  // Grundstücke entlang einer Liste von Punkten kaufen (über angrenzende Grundstücke, falls nötig)
  const need = (pts) => [...new Set(pts.map((q) => parcelOf(q.x, q.z)).filter((p) => p >= 0 && !G.owned[p]))];
  const landCost = (ps) => ps.reduce((s, p, i) => s + parcelPriceAt(p, i), 0);
  // Preis des i-ten zusätzlichen Kaufs ab jetzt (berücksichtigt die Steigerung je Kauf)
  const parcelPriceAt = (p, i) => parcelPrice(p, G, i);
  const pathTo = (target) => {
    // Breitensuche über das Grundstücksraster vom eigenen Gebiet zum Ziel
    const prev = new Map(), q = [];
    for (let p = 0; p < PARCELS * PARCELS; p++) if (G.owned[p]) { prev.set(p, -1); q.push(p); }
    while (q.length) { const c = q.shift(); if (c === target) break; const cx = c % PARCELS, cz = Math.floor(c / PARCELS);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= PARCELS || z >= PARCELS) continue; const n = parcelIdx(x, z); if (!prev.has(n)) { prev.set(n, c); q.push(n); } } }
    const chain = []; let c = target; while (c >= 0 && !G.owned[c]) { chain.unshift(c); c = prev.get(c); }
    return chain;
  };
  const buyAll = (ps) => { for (const t of ps) for (const p of pathTo(t)) if (!G.owned[p]) { if (!buyParcel(G, p)) return false; } return true; };
  const allParcels = (ps) => { const s = []; for (const t of ps) for (const p of pathTo(t)) if (!s.includes(p)) s.push(p); return s; };
  const lineParcels = (a, b) => { const pts = []; for (let f = 0; f <= 1.0001; f += 0.05) pts.push(P(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f)); return need(pts); };
  const L = {};
  const top = (l) => P(l.b.x + l.g.dx * 30, l.b.z + l.g.dz * 30), bot = (l) => P(l.a.x, l.a.z);
  const snapped = (q) => snapAny(G, q.x, q.z, 'piste', 60) || q;
  const pistePlan = (from, to, width, amp) => {
    const a = snapped(from), b = snapped(to), dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    const n = Math.max(2, Math.round(len / 260));
    for (let t = 0; t < 14; t++) {
      const A = amp * (t < 7 ? 1 : 0.5) * (t % 2 ? -1 : 1) * (1 + 0.15 * t), ph = t * 0.7;
      const ctrl = [[a.x, a.z]];
      for (let i = 1; i < n; i++) { const f = i / n, o = Math.sin(f * Math.PI * 1.5 + ph) * A * Math.sin(f * Math.PI); ctrl.push([a.x + dx * f + nx * o, a.z + dz * f + nz * o]); }
      ctrl.push([b.x, b.z]);
      const owned = G.owned.slice(); G.owned.fill(true); const p = planPath(G, 'piste', ctrl, width); G.owned = owned;
      if (p.ok) return p;
    }
    return null;
  };
  // Ausbau-Liste: [Name, Funktion → { cost, parcels, run }]
  const lift = (key, type, a, b) => () => {
    const owned = G.owned.slice(); G.owned.fill(true); const p = planLift(G, type, a, b); G.owned = owned;
    if (!p.ok) return { err: p.err };
    // gleich mit Abfahrt zurück zur Talstation (ohne Piste bringt ein Lift nichts)
    const dx = p.b.x - p.a.x, dz = p.b.z - p.a.z, l = Math.hypot(dx, dz);
    const pp = pistePlan(P(p.b.x + dx / l * 30, p.b.z + dz / l * 30), P(p.a.x, p.a.z), 34, 150);
    if (!pp) return { err: 'keine Abfahrt' };
    return { cost: p.cost + pp.cost, parcels: [...new Set([...lineParcels(a, b), ...need(pp.pts)])], run: () => { L[key] = buildLift(G, p); buildPath(G, pp); } };
  };
  const piste = (from, to, width = 32, amp = 140) => () => {
    const f = typeof from === 'function' ? from() : from, t = typeof to === 'function' ? to() : to;
    if (!f || !t) return { err: 'Lift fehlt' };
    const p = pistePlan(f, t, width, amp); if (!p) return { err: 'keine Pistenführung' };
    return { cost: p.cost, parcels: need(p.pts), run: () => { buildPath(G, p); } };
  };
  const house = (type, q) => () => {
    const w = typeof q === 'function' ? q() : q; if (!w) return { err: 'Ort fehlt' };
    for (let k = 0; k < 60; k++) {
      const a = k * 2.4, d = k * 14, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d;
      // Gastronomie wie ein Spieler, der auf den Hinweis achtet: nur dort, wo Gäste vorbeikommen
      if ((BUILDINGS[type].cat === 'gastro' || BUILDINGS[type].fly) && !spotOnRoute(G, type, x, z)) continue;
      const owned = G.owned.slice(); G.owned.fill(true); const p = planBuildingX(G, type, x, z, 0, null, false); G.owned = owned;
      if (p.ok) return { cost: p.cost, parcels: need([P(x, z)]), run: () => { placeBuilding(G, p); } };
    }
    return { err: 'kein Bauplatz' };
  };
  const kanonen = (n) => () => {
    const ps = G.paths.filter((p) => p.type === 'piste'); if (!ps.length) return { err: 'keine Piste' };
    const spots = [];
    for (const p of ps) for (let k = 4; k < p.pts.length && spots.length < n; k += 24) { const q = p.pts[k], q0 = p.pts[k - 1], dx = q.x - q0.x, dz = q.z - q0.z, l = Math.hypot(dx, dz) || 1; const pl = planBuildingX(G, 'kanone', q.x - dz / l * (p.width / 2 + 3), q.z + dx / l * (p.width / 2 + 3), 0, null, false); if (pl.ok && !spots.some((s) => Math.hypot(s.x - pl.x, s.z - pl.z) < 60)) spots.push(pl); }
    return { cost: spots.reduce((s, p) => s + p.cost, 0), parcels: [], run: () => { for (const p of spots) placeBuilding(G, p); } };
  };
  // Gebäude, die erst später freigeschaltet werden: bis dahin warten (statt sie zu überspringen)
  const later = (type, mk) => () => (unlockLocked(G, BUILDINGS[type]) ? { cost: 0, parcels: [], run: () => {}, when: () => false } : mk());
  // Zip-Line: von einer Bergstation (Sommerlift) ins Tal, Start an den Wegen, die günstigste gültige
  const zip = (keys) => () => {
    let best = null;
    const owned = G.owned.slice(); G.owned.fill(true);
    for (const k of keys) {
      const l = L[k]; if (!l) continue;
      for (const [ox, oz] of [[40, 0], [-40, 0], [0, 40], [0, -40], [50, 50], [-50, 50]]) for (let a = 0; a < 360; a += 20) for (const len of [450, 700, 1000, 1300]) {
        const A = P(l.b.x + ox, l.b.z + oz), B = P(A.x + Math.cos(a * Math.PI / 180) * len, A.z + Math.sin(a * Math.PI / 180) * len);
        const p = planZip(G, A, B);
        if (p.ok && !p.offRoute) { p.v = inValley(G, p.ex, p.ez); if (!best || p.v > best.v || (p.v === best.v && p.cost < best.cost)) best = p; } // lieber ins Tal
      }
    }
    G.owned = owned;
    if (!best) return { err: 'keine Zip-Line-Strecke' };
    const b = best;
    return { cost: b.cost, parcels: lineParcels(P(b.x, b.z), P(b.ex, b.ez)), run: () => { placeZip(G, b); } };
  };
  const village = (id) => () => ({ cost: VILLAGE_PROJECTS[id].cost, parcels: [], run: () => startVillageProject(G, id), when: () => !G.village.proj && (!VILLAGE_PROJECTS[id].minStars || G.reputation * 5 >= VILLAGE_PROJECTS[id].minStars) });
  const at = (k, d = 45) => () => L[k] && P(L[k].b.x + L[k].g.dx * d, L[k].b.z + L[k].g.dz * d);
  const T = (k) => () => L[k] && top(L[k]), B = (k) => () => L[k] && bot(L[k]);
  const plan = [
    ['Sessel 4er Tal', lift('s1', 'sessel4', P(3450, 4950), P(3350, 3850))],
    ['Hütte s1', house('huette', at('s1'))],
    ['Verleih', house('verleih', P(2950, 4950))],
    ['Schlepplift', lift('sl', 'schlepp', P(2950, 4800), P(2900, 4000))],
    ['Skischule', house('skischule', P(2800, 4850))],
    ['Parkplatz', house('parkplatz', P(3650, 5050))],
    ['Pistenraupe', house('pistenraupe', P(3200, 4500))],
    ['Kanonen 6', kanonen(6)],
    ['Schirmbar Tal', house('schirmbar', P(3300, 4950))],
    ['Gondel', lift('g1', 'gondel', P(3160, 5020), P(3050, 3300))],
    ['Restaurant g1', house('restaurant', at('g1'))],
    ['Piste g1→s1', piste(T('g1'), B('s1'), 30, 120)],
    ['Skibus', village('bus')],
    ['Hotel 1', house('hotel', P(3900, 5300))],
    // 2.58.0: Zip-Line (ab Sommer 2), Therme (ab Winter 3), Gleitschirm-Startplatz (ab Winter 4) – der Bot wartet darauf
    ['Zip-Line', later('zipline', zip(['g1', 's1']))],
    ['Therme', later('therme', house('therme', P(3700, 5350)))],
    ['Gleitschirm', later('gleitschirm', house('gleitschirm', at('g1', 120)))],
    ['Sessel 6er West', lift('w1', 'sessel6', P(1700, 4850), P(1500, 3300))],
    ['Piste g1→w1', piste(T('g1'), B('w1'), 30, 120)],
    ['Hütte w1', house('huette', at('w1'))],
    ['Sessel 8er Ost', lift('e1', 'sessel8', P(4700, 4850), P(4900, 3300))],
    ['Piste g1→e1', piste(T('g1'), B('e1'), 30, 120)],
    ['Hütte e1', house('huette', at('e1'))],
    ['Kanonen 12', kanonen(12)],
    ['Straße', village('road')],
    ['Hotel 2', house('hotel', P(2450, 5350))],
    ['Parkplatz 2', house('parkplatz', P(2550, 5100))],
    ['Sessel Ost oben', lift('e2', 'sessel6', P(4950, 3200), P(5300, 1850))],
    ['Sessel West oben', lift('w2', 'sessel4', P(1450, 3250), P(1650, 2200))],
    ['Tourismusverband', village('mkt')],
    ['3S-Bahn', lift('up', 'dreis', P(2650, 3050), P(2000, 1150))],
    ['Restaurant oben', house('restaurant', at('up'))],
    ['Hotel 3', house('hotel', P(4300, 5150))],
    ['Gaudi-Alm', house('gaudialm', P(3050, 5150))],
    ['Bahnanschluss', village('rail')],
    ['Kanonen 20', kanonen(20)],
    ['Hotel 4', house('hotel', P(1900, 5150))],
  ];
  let next = 0, reserve = 40000;
  const revisions = [];
  const tryBuild = () => {
    // abgenutzte Anlagen überholen, wenn das Geld reicht (wie ein umsichtiger Spieler)
    if (typeof doRevision === 'function') for (const o of [...G.lifts, ...G.buildings]) if (wearAge(o) >= 2 && G.money > revisionCost(o) + reserve * 3 && doRevision(G, o)) revisions.push(o.type);
    while (next < plan.length) {
      const [name, mk] = plan[next];
      const s = mk();
      if (s.err) { out.push('  übersprungen: ' + name + ' (' + s.err + ')'); next++; continue; }
      if (s.when && !s.when()) return;
      const ps = allParcels(s.parcels), total = s.cost + landCost(ps);
      if (G.money < total + reserve) return;
      if (!buyAll(s.parcels)) return;
      if (G.money < s.cost) return;
      s.run(); buildNav(G); updatePathStatus(G); // die Bau-Funktionen bezahlen selbst
      built.push(name + (ps.length ? ' (+' + ps.length + ' Grst.)' : '')); next++;
    }
  };
  // Saisons simulieren
  const rows = [];
  let seasonsDone = 0;
  // wie ein Spieler, der jeden Abend ins Aufgabenbrett schaut: alles abholen (Kapitel schalten weitere frei)
  const claimAll = () => { for (let k = 0; k < 20; k++) { const cl = claimable(G); if (!cl.length || !cl.map((c) => claim(G, c)).some(Boolean)) break; } };
  const priceUp = () => { if (G.forecast && isFinite(G.forecast.fair) && G.forecast.fair > 0) G.price = Math.max(15, Math.min(400, Math.round(G.forecast.fair * 0.95))); };
  tryBuild(); computePlan(G); priceUp();
  Bus.on((type, d) => {
    if (type === 'seasonEnd') {
      seasonsDone++;
      const hs = G.history.slice(-(d.season === 'summer' ? DAYS_SUMMER : DAYS_WINTER)), sum = (k) => Math.round(hs.reduce((a, h) => a + ((h.T && h.T[k]) || 0), 0));
      rows.push({ s: (d.season === 'winter' ? 'W' : 'S') + d.year, geld: Math.round(G.money), spa: sum('spa'), zip: sum('zip'), gewinn: Math.round(d.income - d.costs - d.pause), steuer: Math.round(d.tax || 0),
        gaeste: d.guests, lifte: G.lifts.length, pisten: G.paths.length, geb: G.buildings.length, grst: G.owned.filter(Boolean).length, schritt: next, gebaut: built.splice(0).join(', ') + (revisions.length ? ' | Revision: ' + revisions.splice(0).length + '×' : '') +
          (d.tasks ? ' | Aufträge ' + d.tasks.filter((t) => t.ok).length + '/' + d.tasks.length : '') + (G.prestige ? ' | Prestige ' + G.prestige + ' (' + prestigeRank(G.prestige).name + ')' : '') +
          ' | Kapitel ' + CHAPTERS.filter((c) => chapterDone(G, c.n)).length + ', Medaillen ' + medalCount(G) + (d.seals && d.seals.length ? ' | Siegel: ' + d.seals.join(',') : '') +
          (d.rival ? ' | Nachbar ' + d.rival.km + ' km (Faktor ' + ((G.forecast && G.forecast.f.rival) || 1).toFixed(2) + ')' : '') + (d.trend ? ' | Trend ' + d.trend : '') + (d.warm ? ' | +' + d.warm + ' °C' : '') });
    }
  });
  let lastDay = -1, guard = 0;
  while (seasonsDone < ${SEASONS} && guard++ < 5e6) {
    step(G, 1);
    // einmal je Saison (Tag 6) das günstigste mögliche Event planen, wenn das Geld locker reicht
    if (G.day !== lastDay && G.day === 6 && !G.nextEvent) { const ev = Object.keys(EVENTS).filter((id) => (!EVENTS[id].season || EVENTS[id].season === G.season) && EVENTS[id].check(G)).sort((a, b) => EVENTS[a].cost - EVENTS[b].cost)[0]; if (ev && G.money > EVENTS[ev].cost + reserve * 2) scheduleEvent(G, ev); }
    if (G.day !== lastDay) { lastDay = G.day; claimAll(); tryBuild(); computePlan(G); priceUp(); }
  }
  return { rows, out };
})()`;

const ctx = { console, Math, Date, JSON, setTimeout, performance: { now: () => Date.now() }, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary') };
vm.createContext(ctx);
const t0 = Date.now();
const res = vm.runInContext(src + '\n;\n' + harness, ctx);
const fmt = (v) => (v / 1000).toFixed(0).padStart(6) + 'k';
console.log('Saison   Kontostand  Gewinn  Steuer   Gäste  Therme Zip/GS Lifte Pisten Geb. Grst.  Ausbau');
for (const r of res.rows) console.log(r.s.padEnd(6), fmt(r.geld), fmt(r.gewinn), fmt(r.steuer), String(r.gaeste).padStart(7), fmt(r.spa), fmt(r.zip), String(r.lifte).padStart(5), String(r.pisten).padStart(6), String(r.geb).padStart(4), String(r.grst).padStart(5), ' ', r.gebaut);
for (const l of res.out) console.log(l);
console.log('(' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
