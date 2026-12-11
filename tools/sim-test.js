#!/usr/bin/env node
'use strict';
// Regressionstests der Simulation ohne Grafik (Entwicklungswerkzeug und CI, nicht Teil des Spiels).
// Lädt util, data, maps, terrain, world, nav, sim, bench und demo in einen Node-vm-Kontext (wie economy-sim.js)
// mit fest gesätem Zufall und prüft:
//   - Vorführgebiet (demo.js), ein Gebiet, aus dem man nur per Kabinenbahn ins Tal kommt (Fehler aus 2.30.0), und
//     das Benchmark-Gebiet (bench.js) als Karriere: keine geborgenen Gäste („stecken fest“),
//     nach Betriebsende sind alle Gäste zu Fuß auf dem Heimweg, niemand steht eine Stunde lang still,
//     Geld, Bewertung und alle Tageswerte sind endliche Zahlen
//   - Speichern und Laden: serialize → deserialize → serialize ergibt denselben Text, danach läuft ein Tag weiter
//   - alte Spielstände: ohne die später hinzugekommenen Felder lädt der Stand und läuft weiter
//   - echtes Gebiet mit Zubringerliften: Speichern und Laden samt Karte; Bergbäche sperren keine Pisten, Flüsse im Tal
//     und Seen schon, Gebäude bleiben aus dem Wasser
//   - Bewegungsmuster: kurzer Weg zum ersten Lift, niemand ohne Liftfahrt, Langläufer rechtzeitig zurück, Heimweg nicht über
//     viel zu schwere Pisten, Wanderer wählen den Lift nicht nach Pistenfarbe
//   - gleicher Zufall → gleiches Ergebnis (Benchmark-Gebiet zweimal; sonst wären die Tests nicht wiederholbar)
// Aufruf: node tools/sim-test.js     Code 1, wenn eine Prüfung fehlschlägt.
// SIM_DIR=/pfad/zu/js prüft Spieldateien aus einem anderen Ordner (z. B. absichtlich kaputte Kopie).

const fs = require('fs'), path = require('path'), vm = require('vm');
const { reporter } = require('./testlib');

const DIR = process.env.SIM_DIR || path.join(__dirname, '..', 'public', 'js');
const FILES = ['util', 'data', 'maps', 'terrain', 'world', 'nav', 'sim', 'bench', 'demo'];
const MAP = 'sonnenkopf'; // kleinstes echtes Gebiet, mit Zubringerlift
const MAP_WATER = 'montafon'; // Talfluss (Ill), Bergbäche und Bergseen

// Frischer Kontext mit fest gesätem Zufall (rnd ist beim Laden an Math.random gebunden)
function load(seed, onlyBench) {
  const src = FILES.map((f) => fs.readFileSync(path.join(DIR, f + '.js'), 'utf8')).join('\n;\n');
  let s = seed;
  const M = Object.create(Math);
  M.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const reseed = (v) => { s = v; };
  const ctx = {
    console: { log() {}, warn() {}, error: console.error }, JSON, Math: M, Date,
    btoa: (x) => Buffer.from(x, 'binary').toString('base64'), atob: (x) => Buffer.from(x, 'base64').toString('binary'),
    performance: { now: () => 0 },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'spiel.js' });
  ctx.__onlyBench = !!onlyBench; ctx.__reseed = reseed;
  ctx.__mapJson = fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', MAP + '.json'), 'utf8');
  ctx.__mapJsonW = fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', MAP_WATER + '.json'), 'utf8');
  return ctx;
}

// Läuft im Spielkontext: Szenarien aufbauen, Tage simulieren, Beobachtungen sammeln
const HARNESS = String.raw`(() => {
  const R = {};
  const finite = (v) => typeof v === 'number' && isFinite(v);
  // n Tage simulieren; beobachtet Gäste nach Betriebsende und wer sich eine Stunde lang nicht bewegt
  const runDays = (G, days) => {
    G.speed = 1; G.tutorial = -1;
    const d0 = G.history.length, obs = { notWalking: [], still: [], badNumbers: [] };
    const T1 = NIGHT_CLOSE + 30, T2 = DAY_END - 1;
    let snap = null, seen1 = -1, seen2 = -1;
    for (let n = 0; G.history.length < d0 + days && n < 2e6; n++) {
      if (!G.nightLifts && G.time >= T1 && G.time < T2 && seen1 !== G.day) {
        seen1 = G.day;
        for (const s of G.skiers) if (s.st !== 'walk' && s.st !== 'gone') obs.notWalking.push('Tag ' + G.day + ': ' + s.st + (s.wantsHome ? ' (Heimweg)' : '') + ' bei ' + Math.round(s.x) + ',' + Math.round(s.z));
        snap = new Map(G.skiers.map((s) => [s, [s.x, s.z, s.st]]));
      }
      if (snap && G.time >= T2 && seen2 !== G.day) {
        seen2 = G.day;
        for (const s of G.skiers) { const p = snap.get(s); if (p && s.st !== 'gone' && Math.hypot(p[0] - s.x, p[1] - s.z) < 1) obs.still.push('Tag ' + G.day + ': ' + s.st + ' bei ' + Math.round(s.x) + ',' + Math.round(s.z)); }
        snap = null;
      }
      step(G, 0.25);
    }
    const days_ = G.history.slice(d0);
    for (const h of days_) {
      for (const [k, v] of Object.entries(h.T)) if (typeof v === 'number' && !finite(v)) obs.badNumbers.push('Tag ' + h.d + ': today.' + k + ' = ' + v);
      for (const k of ['income', 'costs', 'guests']) if (!finite(h[k])) obs.badNumbers.push('Tag ' + h.d + ': ' + k + ' = ' + h[k]);
      if (G.mode !== 'sandbox' && !finite(h.money)) obs.badNumbers.push('Tag ' + h.d + ': Geld = ' + h.money);
    }
    for (const k of ['reputation', 'loan', 'snowBase', 'water', 'price']) if (!finite(G[k])) obs.badNumbers.push(k + ' = ' + G[k]);
    if (!(G.reputation >= 0 && G.reputation <= 1)) obs.badNumbers.push('Bewertung außerhalb 0…1: ' + G.reputation);
    if (G.mode !== 'sandbox' && !finite(G.money)) obs.badNumbers.push('Geld = ' + G.money);
    return {
      days: days_.length, guests: days_.map((h) => h.guests), stranded: days_.reduce((s, h) => s + (h.T.stranded || 0), 0),
      ...obs,
    };
  };
  const roundtrip = (G) => {
    const a = serialize(G), b = serialize(deserialize(a));
    let at = -1; if (a !== b) { at = 0; while (a[at] === b[at]) at++; }
    return { same: a === b, len: a.length, diff: at < 0 ? '' : 'alt …' + a.slice(Math.max(0, at - 60), at + 60) + '… neu …' + b.slice(Math.max(0, at - 60), at + 60) + '…', text: a };
  };

  if (!__onlyBench) {
    // 1) Vorführgebiet: voll ausgebaut, Kabinenbahnen mit Talfahrt, Mittelstationen
    setWorld(null);
    const D = newGame('sandbox', 20261207); buildDemo(D);
    R.demo = { lifts: D.lifts.length, paths: D.paths.length, run: runDays(D, 2) };

    // 2) Heimweg nur per Kabinenbahn (Fehler aus 2.30.0): Kabinenbahn aus dem Tal, Piste hinunter zu einem Sessellift
    //    am Berg, der wieder zur Kabinenbahn hinaufführt – keine Abfahrt ins Tal. Wer an der Sessel-Talstation heimwill,
    //    muss erst hinauf und dann mit der Kabinenbahn hinunter (vorher blieben rund 90 von 280 Gästen stecken).
    setWorld(null);
    const H = newGame('sandbox', 20261207), P = (x, z) => ({ x, z }), bad = [];
    const lift = (type, a, b) => { const p = planLift(H, type, a, b); if (!p.ok) { bad.push(type + ': ' + p.err); return null; } return buildLift(H, p); };
    const gl = lift('gondel', P(3160, 5020), P(3050, 3300));
    const ch = gl && lift('sessel4', P(3700, 4100), P(gl.b.x + 90, gl.b.z + 40));
    const dock = (l, top) => liftDocks(H).find((d) => d.lift === l && d.top === top);
    const piste = (A, B, w) => {
      for (const bend of [0, 150, -150, 250, -250, 80, -80]) {
        const ctrl = [];
        for (let k = 0; k <= 5; k++) { const t = k / 5, s = Math.sin(t * Math.PI) * bend, dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1; ctrl.push([A.x + dx * t - dz / L * s, A.z + dz * t + dx / L * s]); }
        const p = planPath(H, 'piste', ctrl, w); if (p.ok) return buildPath(H, p);
      }
      bad.push('Piste'); return null;
    };
    if (gl && ch) { piste(dock(gl, true), dock(ch, false), 40); piste(dock(ch, true), dock(ch, false), 36); }
    buildNav(H); updatePathStatus(H);
    H.reputation = 0.8; computePlan(H);
    R.home = { ok: !bad.length && !!ch && !inValley(H, ch.a.x, ch.a.z) && H.paths.length === 2, bad, run: runDays(H, 2) };
  }

  // 3) Benchmark-Gebiet als Karriere (endliches Geld), danach Speichern und Laden
  setWorld(null); __reseed(4711);
  const K = newGame('karriere', 4711); K.owned.fill(true); K.money = 5e6;
  Bench.layout(K); buildNav(K); updatePathStatus(K); computePlan(K);
  R.bench = { lifts: K.lifts.length, paths: K.paths.length, buildings: K.buildings.length, run: runDays(K, 2) };
  const rt = roundtrip(K);
  R.save = { same: rt.same, len: rt.len, diff: rt.diff };
  const K2 = deserialize(rt.text);
  R.loaded = runDays(K2, 1);
  R.fingerprint = rt.text.length + ':' + Math.round(K.money) + ':' + K.history.map((h) => h.guests).join(',');

  if (__onlyBench) return JSON.stringify(R);

  // 6) Gäste springen nicht: pro Schritt höchstens die Strecke, die in der Zeit auf der Piste möglich ist.
  //    An einem Knoten dreht sich die Querrichtung der Piste – ohne Glättung machten Gäste dort Seitensprünge.
  setWorld(null); __reseed(5150);
  const J = newGame('sandbox', 5150); buildDemo(J);
  J.speed = 1; J.tutorial = -1;
  let jn = 0, jMax = 0, jBad = 0;
  for (let k = 0; k < 4000; k++) {
    const prev = new Map();
    for (const g of J.skiers) if (g.st === 'move') prev.set(g, [g.x, g.z]);
    step(J, 0.05);
    for (const g of J.skiers) {
      const q = prev.get(g); if (!q || g.st !== 'move') continue;
      const d = Math.hypot(g.x - q[0], g.z - q[1]); jn++;
      if (d > jMax) jMax = d;
      if (d > 8) jBad++;
    }
  }
  R.jumps = { n: jn, max: +jMax.toFixed(1), bad: jBad };

  // 7) Bewegungsmuster (2.42.0): Vorführgebiet mit einer 5-km-Loipenrunde, ein Winter- und ein Sommertag.
  //    Vorher: Gäste liefen im Mittel 1,2 km zum Lift (erste Liftfahrt nach 220 min), wer vor Liftöffnung kam, ging sofort
  //    wieder heim, Langläufer drehten bis in die Nacht Runden, Anfänger nahmen als Heimweg schwarze Pisten und
  //    Wanderer mieden Bahnen, an denen oben keine blaue Piste beginnt.
  const moveDay = (season) => {
    setWorld(null); __reseed(777);
    const V = newGame('sandbox', 20261207); buildDemo(V);
    let loipe = 0;
    for (const [x0, x1, z0, z1] of [[3500, 5500, 5000, 5600], [3600, 5600, 5150, 5650], [800, 2900, 4900, 5300], [3400, 5600, 4850, 5250]]) {
      const pl = planPath(V, 'loipe', [[x0, z0], [(x0 + x1) / 2, z0 - 30], [x1, z0], [x1 + 40, (z0 + z1) / 2], [x1, z1], [(x0 + x1) / 2, z1 + 20], [x0, z1], [x0 - 40, (z0 + z1) / 2], [x0, z0]], 5);
      if (pl.ok) { loipe = Math.round(buildPath(V, pl).len); break; }
    }
    V.season = season; buildNav(V); updatePathStatus(V); V.reputation = 0.8;
    startDay(V, false, false);
    if (season === 'winter') { V.snowBase = Math.max(V.snowBase, 60); snowTabReset(V); updatePathStatus(V); }
    computePlan(V); V.speed = 1; V.tutorial = -1;
    const seen = new Map(), first = {}, o = { loipe, xc: 0, xcLate: 0, homeHard2: 0, home: 0 };
    const take0 = takeEdge, pick0 = pickValleyLift;
    takeEdge = (G_, g, e) => {
      if (e.k !== 2 && g.pid !== e.id && g.mode === 'ski' && g.wantsHome) { const q = G_.byId.get(e.id); if (q.type === 'piste') { o.home++; if (q.diff - 1 - g.skill >= 2) o.homeHard2++; } }
      return take0(G_, g, e);
    };
    // erste Liftwahl der Wanderer mit Können 0 (bei der Ankunft)
    pickValleyLift = (G_, g, near) => { const l = pick0(G_, g, near); if (l && !near && g.mode === 'hike' && g.skill === 0) first[l.id] = (first[l.id] || 0) + 1; return l; };
    const d0 = V.history.length; let late = false;
    while (V.history.length === d0) {
      step(V, 0.25);
      for (const g of V.skiers) {
        if (!seen.has(g)) { seen.set(g, { t0: V.time, ride: -1, lift: g.type !== 'xc' && g.type !== 'family' }); if (g.type === 'xc') o.xc++; }
        const I = seen.get(g); if (I.ride < 0 && g.st === 'ride') I.ride = V.time - I.t0;
      }
      if (!late && V.time >= LIFT_CLOSE + 90) { late = true; o.xcLate = V.skiers.filter((g) => g.st === 'xc').length; }
    }
    takeEdge = take0; pickValleyLift = pick0;
    const lifters = [...seen.values()].filter((I) => I.lift), rides = lifters.filter((I) => I.ride >= 0).map((I) => I.ride).sort((a, b) => a - b);
    o.guests = lifters.length; o.noRide = lifters.length - rides.length; o.firstRide = rides.length ? Math.round(rides[rides.length >> 1]) : -1;
    const fc = V.nav.valleyLifts.map((l) => first[l.id] || 0), fs = fc.reduce((a, b) => a + b, 0);
    o.hikeMin = fs ? +(Math.min(...fc) / fs).toFixed(2) : -1; o.valleyLifts = fc.length;
    return o;
  };
  R.move = { winter: moveDay('winter'), summer: moveDay('summer') };

  // 4) alter Spielstand: Felder, die erst später dazukamen, fehlen
  const o = JSON.parse(rt.text);
  const dropped = ['tgen', 'planted', 'prices', 'wq', 'history', 'seasonLog', 'goalsDone', 'log', 'eventsHeld', 'eventCool', 'nextEvent', 'tutorial', 'water', 'village', 'reputation', 'snowTab'];
  for (const k of dropped) delete o[k];
  for (const l of o.lifts) { delete l.opts; delete l.age; delete l.feeder; delete l.prev; delete l.next; }
  for (const b of o.buildings) { delete b.level; delete b.age; }
  for (const p of o.paths) { p.groom = []; p.cannon = []; }
  try { const G3 = deserialize(JSON.stringify(o)); R.old = { ok: true, run: runDays(G3, 1), reputation: G3.reputation, village: !!G3.village }; }
  catch (e) { R.old = { ok: false, err: String(e && e.stack || e) }; }

  // 5) echtes Gebiet mit Zubringerlift: Speichern und Laden samt Karte, ein Tag läuft
  const M = Maps.prepare(JSON.parse(__mapJson)); Maps.cache[M.id] = M;
  const Rg = newGame('karriere', 99, { map: M, feeders: true });
  const rr = roundtrip(Rg);
  // Gewässer: Bergbäche sperren keine Pisten (im Winter zugeschneit), Flüsse im Tal und Seen schon; Gebäude bleiben gesperrt
  const MW = Maps.prepare(JSON.parse(__mapJsonW)); Maps.cache[MW.id] = MW;
  const Gs = newGame('sandbox', 7, { map: MW });
  const N = MW.mask.n, cm = MW.world / N, cells = { mtn: [], valley: [], lake: [] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) * cm, z = (j + 0.5) * cm; if (!inPlay(x, z) || !inLake(x, z)) continue;
    if (mountainStream(x, z)) cells.mtn.push([x, z]);
    else if (MW.lakes[j * N + i]) cells.lake.push([x, z]); else cells.valley.push([x, z]);
  }
  // die Ill fließt durch Gaschurn und St. Gallenkirch: Talfluss, auch wo sie höher als Schruns liegt
  const illValley = MW.rivers.filter((r) => r.w >= 6 && r.valley).length;
  let pisteOk = null, tries = 0;
  for (const [x, z] of cells.mtn) {
    if (pisteOk || tries > 400) break;
    const [gx, gz] = tgrad(Gs, x, z), gl = Math.hypot(gx, gz); if (gl < 0.08) continue;
    tries++;
    const ux = gx / gl, uz = gz / gl; // bergauf
    const p = planPath(Gs, 'piste', [[x + ux * 90, z + uz * 90], [x - ux * 90, z - uz * 90]], 30);
    if (p.ok && p.pts.some((q) => mountainStream(q.x, q.z))) pisteOk = { x: Math.round(x), z: Math.round(z) };
  }
  const b0 = cells.mtn[0];
  R.water = { illValley, counts: { mtn: cells.mtn.length, valley: cells.valley.length, lake: cells.lake.length },
    mtnFree: cells.mtn.every(([x, z]) => waterBlocksPath(x, z) === null),
    valleyMsg: cells.valley.length ? waterBlocksPath(...cells.valley[0]) : null, lakeMsg: cells.lake.length ? waterBlocksPath(...cells.lake[0]) : null,
    pisteOk, tries, buildingBlocked: b0 ? !planBuilding(Gs, 'huette', b0[0], b0[1], 0).ok : null };
  setWorld(M);
  R.real = { map: Rg.map, lifts: Rg.lifts.length, feeders: Rg.lifts.filter((l) => l.feeder).length, same: rr.same, diff: rr.diff, run: runDays(deserialize(rr.text), 1) };
  setWorld(null);
  return JSON.stringify(R);
})()`;

const rep = reporter();
const { check } = rep;
const t0 = Date.now();
let R, R2;
try {
  R = JSON.parse(vm.runInContext(HARNESS, load(12345), { filename: 'sim-test' }));
  R2 = JSON.parse(vm.runInContext(HARNESS, load(12345, true), { filename: 'sim-test' }));
} catch (e) {
  check('Simulation läuft ohne Fehler', false, e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : String(e));
  rep.finish();
}
const list = (a) => (a.length ? a.length + ' – ' + a.slice(0, 5).join('; ') + (a.length > 5 ? ' …' : '') : 'keine');
const scenario = (name, r) => {
  check(name + ': Gäste kommen', r.guests.every((g) => g > 0), 'Gäste je Tag ' + r.guests.join(', '));
  check(name + ': niemand steckt fest', r.stranded === 0, r.stranded + ' geborgene Gäste');
  check(name + ': nach Betriebsende alle zu Fuß auf dem Heimweg', r.notWalking.length === 0, list(r.notWalking));
  check(name + ': niemand steht eine Stunde still', r.still.length === 0, list(r.still));
  check(name + ': alle Zahlen endlich', r.badNumbers.length === 0, list(r.badNumbers));
};

check('Vorführgebiet aufgebaut', R.demo.lifts >= 8 && R.demo.paths >= 10, R.demo.lifts + ' Lifte, ' + R.demo.paths + ' Pisten');
scenario('Vorführgebiet', R.demo.run);
check('Heimweg-Gebiet aufgebaut', R.home.ok, R.home.bad.length ? R.home.bad.join(', ') : 'Kabinenbahn, Sessellift am Berg, 2 Pisten, keine Talabfahrt');
scenario('Heimweg nur per Kabinenbahn', R.home.run);
check('Benchmark-Gebiet aufgebaut', R.bench.lifts === 10 && R.bench.paths >= 10, R.bench.lifts + ' Lifte, ' + R.bench.paths + ' Pisten, ' + R.bench.buildings + ' Gebäude');
scenario('Karriere (Benchmark-Gebiet)', R.bench.run);
check('Speichern und Laden ergibt denselben Stand', R.save.same, R.save.same ? R.save.len + ' Zeichen' : R.save.diff);
scenario('Nach dem Laden', R.loaded);
check('Alter Spielstand ohne neuere Felder lädt', R.old.ok, R.old.ok ? 'Bewertung ' + R.old.reputation + ', Dorf ' + (R.old.village ? 'da' : 'fehlt') : R.old.err.split('\n').slice(0, 4).join(' | '));
if (R.old.ok) check('Alter Spielstand läuft weiter', R.old.run.days === 1 && R.old.run.badNumbers.length === 0 && R.old.run.guests[0] > 0, 'Gäste ' + R.old.run.guests.join(', ') + ', Zahlen: ' + list(R.old.run.badNumbers));
check('Echtes Gebiet (' + MAP + ') mit Zubringer', R.real.map === MAP && R.real.feeders > 0, R.real.lifts + ' Lifte, davon ' + R.real.feeders + ' Zubringer');
check('Echtes Gebiet: Speichern und Laden', R.real.same, R.real.same ? 'gleich' : R.real.diff);
check('Echtes Gebiet: ein Tag läuft', R.real.run.days === 1 && R.real.run.badNumbers.length === 0, 'Zahlen: ' + list(R.real.run.badNumbers));
const W = R.water;
check('Gewässer gefunden (' + MAP_WATER + ': Bergbäche, Talfluss, Seen)', W.counts.mtn > 0 && W.counts.valley > W.counts.mtn && W.counts.lake > 0 && W.illValley >= 5, JSON.stringify(W.counts) + ', Talfluss-Abschnitte ' + W.illValley);
check('Bergbäche sperren keine Wege', W.mtnFree, W.mtnFree ? 'frei' : 'gesperrt');
check('Fluss im Tal und See sperren weiter', (W.valleyMsg === null || /Fluss im Tal/.test(W.valleyMsg)) && (W.lakeMsg === null || /See/.test(W.lakeMsg)) && !!(W.valleyMsg || W.lakeMsg), (W.valleyMsg || '–') + ' / ' + (W.lakeMsg || '–'));
check('Piste quer über einen Bergbach baubar', !!W.pisteOk, W.pisteOk ? 'bei ' + W.pisteOk.x + ',' + W.pisteOk.z : 'keine gefunden (' + W.tries + ' Versuche)');
check('Gebäude dürfen nicht in einen Bergbach', W.buildingBlocked === true, W.buildingBlocked ? 'gesperrt' : 'erlaubt');
check('Gäste springen nicht über die Piste', R.jumps.bad === 0 && R.jumps.max < 8, R.jumps.bad + ' Sprünge > 8 m bei ' + R.jumps.n + ' Schritten, größter ' + R.jumps.max + ' m');
const mw = R.move.winter, ms = R.move.summer;
check('Bewegung: Loipe gebaut, Langläufer kommen', mw.loipe > 4000 && mw.xc > 0, mw.loipe + ' m Runde, ' + mw.xc + ' Langläufer');
check('Bewegung: Langläufer sind 90 min nach Liftschluss von der Loipe', mw.xcLate === 0, mw.xcLate + ' noch unterwegs');
check('Bewegung: kurzer Weg zum ersten Lift', mw.firstRide >= 0 && mw.firstRide <= 60, 'erste Liftfahrt im Median nach ' + mw.firstRide + ' min');
check('Bewegung: niemand geht ohne Liftfahrt heim', mw.noRide === 0 && ms.noRide === 0, 'Winter ' + mw.noRide + ' von ' + mw.guests + ', Sommer ' + ms.noRide + ' von ' + ms.guests);
check('Bewegung: Heimweg nicht über viel zu schwere Pisten', mw.home > 50 && mw.homeHard2 === 0, mw.homeHard2 + ' von ' + mw.home + ' Pisten zwei Stufen zu schwer');
check('Bewegung: Wanderer wählen den Lift nicht nach Pistenfarbe', ms.valleyLifts >= 2 && ms.hikeMin >= 0.15, 'seltenster Tallift: ' + Math.round(ms.hikeMin * 100) + ' % der ersten Wahl (Können 0)');
check('Gleicher Zufall, gleiches Ergebnis', R.fingerprint === R2.fingerprint, R.fingerprint === R2.fingerprint ? 'wiederholbar' : R.fingerprint + ' / ' + R2.fingerprint);
console.log('(' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
rep.finish();
