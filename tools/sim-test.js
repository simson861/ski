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
//   - Pistenrettung: Unfälle werden Einsätze, Heliport schneller als Akja-Team, ohne Station kommt die Talrettung,
//     nach Liftschluss liegt niemand mehr, auch im Sommer
//   - Aufgaben (Kapitel, Medaillen, Gästewunsch, Saisonaufträge ab Winter 2): erreicht ist nicht abgeholt, jede Prämie
//     genau einmal, Kapitel lückenlos, Freischaltung durch Kapitel, Gütesiegel-Checkliste entscheidet wie die alte Fassung
//   - Gastro-Ansicht: Abdeckung wie die Hüttensuche der Gäste, Bauvorschau wie das fertige Gebäude
//   - gleicher Zufall → gleiches Ergebnis (Benchmark-Gebiet zweimal; sonst wären die Tests nicht wiederholbar)
// Die Teile (PARTS) hängen nicht voneinander ab und laufen gleichzeitig in Threads, jeder mit eigenem Kontext und Zufall.
// Aufruf: node tools/sim-test.js     Code 1, wenn eine Prüfung fehlschlägt.
// SIM_DIR=/pfad/zu/js prüft Spieldateien aus einem anderen Ordner (z. B. absichtlich kaputte Kopie).

const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), threads = require('worker_threads');
const { reporter } = require('./testlib');

const DIR = process.env.SIM_DIR || path.join(__dirname, '..', 'public', 'js');
const FILES = ['util', 'data', 'maps', 'formen', 'terrain', 'world', 'nav', 'sim', 'bench', 'demo'];
const MAP = 'sonnenkopf'; // kleinstes echtes Gebiet, mit Zubringerlift
const MAP_WATER = 'montafon'; // Talfluss (Ill), Bergbäche und Bergseen
const MAP_CLIFF = 'donautal'; // Felswände aus OSM (Stiegelesfels)

// Frischer Kontext mit fest gesätem Zufall (rnd ist beim Laden an Math.random gebunden)
function load(seed, part) {
  const src = (part === 'boden' ? [...FILES, 'fassaden', 'fassaden2', 'fassaden3', 'fassaden4', 'fassaden5', 'strassen', 'boden'] : FILES).filter((f) => FILES.includes(f) || fs.existsSync(path.join(DIR, f + '.js'))).map((f) => fs.readFileSync(path.join(DIR, f + '.js'), 'utf8')).join('\n;\n');
  let s = seed;
  const M = Object.create(Math);
  M.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const reseed = (v) => { s = v; };
  const ctx = {
    console: { log() {}, warn() {}, error: console.error }, JSON, Math: M, Date,
    btoa: (x) => Buffer.from(x, 'binary').toString('base64'), atob: (x) => Buffer.from(x, 'base64').toString('binary'),
    performance: { now: () => 0 },
  };
  const kl = path.join(DIR, 'kleines.js'); ctx.__klein = part === 'boden' && fs.existsSync(kl) ? fs.readFileSync(kl, 'utf8').match(/const (?:ALTFRID|KLEIN) = [\s\S]*?(?=\/\/ Straßenlaternen)/)[0] + ';({ KLEIN, KLEIN_FERN })' : ''; // nur die Ortslisten, nicht das Zeichnen
  const sp = path.join(DIR, 'sportplatz.js'); ctx.__sport = part === 'boden' && fs.existsSync(sp) ? fs.readFileSync(sp, 'utf8').match(/const SPORT = (\{[\s\S]*?\n\});/)[1] : '';
  if (part === 'boden') { ctx.S3 = {}; ctx.__boden = new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', MAP_CLIFF + '.boden'))); } // nur der Leser der Datei, nicht das Zeichnen
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'spiel.js' });
  ctx.__part = part; ctx.__reseed = reseed;
  ctx.__mapJson = fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', MAP + '.json'), 'utf8');
  ctx.__mapJsonW = fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', MAP_WATER + '.json'), 'utf8');
  if (part === 'boden') ctx.__mapJsonF = fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', 'fridingen.json'), 'utf8');
  ctx.__mapJsonC = fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'maps', MAP_CLIFF + '.json'), 'utf8');
  return ctx;
}

// Läuft im Spielkontext: Szenarien aufbauen, Tage simulieren, Beobachtungen sammeln
const HARNESS = String.raw`(() => {
  const R = {};
  const finite = (v) => typeof v === 'number' && isFinite(v);
  // Liftstützen: kleinster Abstand von Bügel, Sessel oder Kabine (hängen unter dem Seil) zum Gelände, auch seitlich an
  // den Seilen, und zu Dächern; auf der freien Strecke, ohne den Bereich, in dem das Seil zur Station absinkt
  const liftGap = (G, l) => {
    const d = LIFTS[l.type]; if (d.rail || d.pylon === 'none') return Infinity;
    const g = l.g, hang = CARRIER_HANG[d.carrier] || 4, tr = liftTrack(l.type), half = liftStations(l)[0].w / 2, ramp = Math.max(40, liftClear(d) * 4);
    const roofs = liftRoofs(G, l, tr + 3);
    let min = Infinity;
    for (let s = half + ramp; s < g.len - half - ramp; s += 2) {
      const f = s / g.len, x = g.ax + g.dx * s, z = g.az + g.dz * s, y = cableY(l, f) - hang;
      min = Math.min(min, y - th(G, x, z), y - th(G, x - g.dz * tr, z + g.dx * tr), y - th(G, x + g.dz * tr, z - g.dx * tr));
      for (const r of roofs) if (f >= r.f0 && f <= r.f1) min = Math.min(min, y - r.top);
    }
    return min;
  };
  const liftGaps = (G, ls) => {
    const bad = ls.map((l) => [l.type, Math.round(l.g.len), +liftGap(G, l).toFixed(1)]).filter((v) => v[2] < 0);
    return { n: ls.length, nBad: bad.length, bad: bad.slice(0, 4), pylons: ls.reduce((a, l) => a + l.supports.length - 2, 0) };
  };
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
      apres: ['apresWant', 'apresIn', 'apresFull', 'apresNone'].map((k) => days_.reduce((s, h) => s + (h.T[k] || 0), 0)),
      ...obs,
    };
  };
  const roundtrip = (G) => {
    const a = serialize(G), b = serialize(deserialize(a));
    let at = -1; if (a !== b) { at = 0; while (a[at] === b[at]) at++; }
    return { same: a === b, len: a.length, diff: at < 0 ? '' : 'alt …' + a.slice(Math.max(0, at - 60), at + 60) + '… neu …' + b.slice(Math.max(0, at - 60), at + 60) + '…', text: a };
  };

  if (__part === 'demo') {
    // 1) Vorführgebiet: voll ausgebaut, Kabinenbahnen mit Talfahrt, Mittelstationen
    setWorld(null);
    const D = newGame('sandbox', 20261207); buildDemo(D);
    R.demo = { lifts: D.lifts.length, paths: D.paths.length, run: runDays(D, 2) };
    // Liftstützen im Vorführgebiet, dann ein Restaurant unter eine Seilbahn: die Stützen passen sich an
    R.pylon = { demo: liftGaps(D, D.lifts), under: null };
    for (const l of D.lifts.filter((q) => !LIFTS[q.type].ground)) {
      for (const f of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const pl = planBuilding(D, 'restaurant', lerp(l.a.x, l.b.x, f), lerp(l.a.z, l.b.z, f), l.g.ang); if (!pl.ok) continue;
        const before = JSON.stringify(l.supports);
        placeBuilding(D, pl);
        R.pylon.under = { lift: l.type, changed: before !== JSON.stringify(l.supports), roof: liftRoofs(D, l, liftTrack(l.type) + 3).some((r) => r.o.x === pl.x), gap: +liftGap(D, l).toFixed(1) };
        break;
      }
      if (R.pylon.under) break;
    }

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

  if (__part === 'karriere' || __part === 'wiederholung') {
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
  if (__part === 'karriere') {
  // 4) alter Spielstand: Felder, die erst später dazukamen, fehlen
  const o = JSON.parse(rt.text);
  const dropped = ['tgen', 'planted', 'prices', 'oldPrice', 'wq', 'history', 'seasonLog', 'goalsDone', 'log', 'eventsHeld', 'eventCool', 'nextEvent', 'tutorial', 'water', 'village', 'reputation', 'snowTab', 'prestige', 'seals', 'tasks', 'rival', 'trend', 'warm', 'goalsPaid', 'medals', 'stats', 'wish', 'liftColor', 'liftStyle', 'lastAt', 'razed'];
  for (const k of dropped) delete o[k];
  for (const l of o.lifts) { delete l.opts; delete l.age; delete l.feeder; delete l.prev; delete l.next; }
  for (const b of o.buildings) { delete b.level; delete b.age; delete b.ex; delete b.ez; delete b.mit; }
  if (o.today) { delete o.today.spa; delete o.today.zip; }
  for (const p of o.paths) { p.groom = []; p.cannon = []; }
  try { const G3 = deserialize(JSON.stringify(o)); R.old = { ok: true, run: runDays(G3, 1), reputation: G3.reputation, village: !!G3.village }; }
  catch (e) { R.old = { ok: false, err: String(e && e.stack || e) }; }

  // 4b) Ticketpreis (3.9.0): Der faire Preis wuchs mit jedem Pistenkilometer ohne Grenze (bis 300 €). Kleine Gebiete wie früher,
  //     große gedeckelt; Stände bis 3.8.0 bekommen je Jahreszeit einmal einen passenden Preis, neue Stände nie.
  {
    const adapt = (price, old) => { const g = { price, season: 'winter', day: 0, time: 0, log: [], oldPrice: old }, ch = adaptPrice(g, { fair: 120, fairCut: 80 }); return [g.price, ch, (g.oldPrice || []).join()].join('/'); };
    const oNew = JSON.parse(rt.text), oOld = JSON.parse(rt.text); delete oOld.oldPrice; oOld.price = 400;
    const gOld = deserialize(JSON.stringify(oOld)), gNew = deserialize(JSON.stringify({ ...oNew, price: 400 }));
    R.fair = { small: [fairKm(5), fairKm(15), fairAttr(4)].map((v) => +v.toFixed(2)), big: [fairKm(100), fairKm(1000), fairAttr(500)].map((v) => +v.toFixed(1)),
      mono: Array.from({ length: 200 }, (_, k) => fairKm(k + 1) >= fairKm(k)).every(Boolean),
      adapt: [adapt(190, ['winter', 'summer']), adapt(260, ['winter']), adapt(90, ['winter']), adapt(190, ['summer']), adapt(190, undefined)],
      load: gOld.price < 400 && gOld.price >= gOld.forecast.fair && gOld.oldPrice.join() === 'summer' && gNew.price === 400, again: deserialize(serialize(gOld)).price === gOld.price, loadInfo: gOld.price + ' € bei fair ' + gOld.forecast.fair + ' €' };
  }

  // 10) Aufgaben: Erreicht ist nicht abgeholt. Benchmark-Karriere (2 Tage gelaufen, Ziele erreicht, nichts abgeholt):
  //     ohne claim keine Prämie; dann alles abholen – Kapitel lückenlos ab 1, jede Prämie genau einmal, zweites claim false
  {
    const o = R.claim = { reward: K.history.reduce((s, h) => s + (h.T.reward || 0), 0), done: K.goalsDone.length, paid: K.goalsPaid.length };
    const A = deserialize(rt.text); A.money = Math.max(A.money, 1.5e6); // Geschäftssinn in Bronze erreichbar
    const m0 = A.money, p0 = A.prestige || 0, got = [];
    for (let k = 0; k < 40; k++) { const cl = claimable(A); if (!cl.length) break; let any = false; for (const c of cl) if (claim(A, c)) { got.push(c); any = true; } if (!any) break; }
    const val = (c) => (c.k === 'goal' ? GOALS.find((g) => g.id === c.id).reward : c.k === 'chapter' ? CHAPTERS[c.id - 1].money : c.k === 'wish' ? WISH_REWARD : 0);
    o.money = A.money - m0; o.exp = got.reduce((s, c) => s + val(c), 0); o.todayReward = A.today.reward;
    o.chapters = CHAPTERS.filter((c) => chapterDone(A, c.n)).map((c) => c.n);
    o.gaps = o.chapters.some((n, i) => n !== i + 1);
    const ids = got.map((c) => c.k + ':' + c.id); o.dupes = ids.length - new Set(ids).size;
    o.n = got.length; o.left = claimable(A).length;
    o.again = got.map((c) => claim(A, c)).filter(Boolean).length;
    o.paidAll = A.goalsDone.every((id) => A.goalsPaid.includes(id));
    let expP = o.chapters.length * CHAPTER_PRESTIGE;
    for (const id in MEDALS) for (let i = 0; i < (A.medals[id] || 0); i++) expP += MEDAL_PRESTIGE[i];
    o.prestige = (A.prestige || 0) - p0; o.expP = expP; o.medals = Object.keys(A.medals).filter((k) => k[0] !== 'k').map((k) => k + A.medals[k]).join(',');
    // abgeholte Stufe bleibt, auch wenn der Wert fällt; erreichtes Ziel bleibt erreicht
    const tier = A.medals.konto || 0; A.money = 0; checkGoals(A);
    o.keep = { tier, after: A.medals.konto || 0, again: claimable(A).some((c) => c.k === 'medal' && c.id === 'konto') };
    const ra = serialize(A); o.rt = ra === serialize(deserialize(ra));
    // alter Spielstand ohne goalsPaid: alle erreichten Ziele gelten als bezahlt
    const ob = JSON.parse(rt.text); delete ob.goalsPaid; const B = deserialize(JSON.stringify(ob));
    o.old = { paid: B.goalsPaid.length, done: B.goalsDone.length, goalClaims: claimable(B).filter((c) => c.k === 'goal').length };
  }
  // Freischaltung durch Kapitel: mit medals.k2 ist die Rodelbahn schon im ersten Winter frei, ohne nicht
  {
    setWorld(null); __reseed(5);
    const V = newGame('karriere', 5), c = [[3000, 3000], [3100, 3100]];
    const L = () => planPath(V, 'schlitten', c, PATHS.schlitten.defW).err;
    const o = R.unlock = { before: unlockLocked(V, PATHS.schlitten), errBefore: L() };
    V.medals.k2 = 1;
    o.after = unlockLocked(V, PATHS.schlitten); o.errAfter = L(); o.trail = unlockLocked(V, PATHS.trail);
    V.year = 3; o.fresh3w = unlockedNow(V).map((d) => d.name); // Rodelbahn war schon frei: nicht „neu im Baumenü“
  }
  // Saisonaufträge ab Winter 2 (halbe Geldprämie), Jahr 1 ohne
  {
    setWorld(null); __reseed(6);
    const T = newGame('karriere', 6); T.tutorial = -1;
    endSeason(T); const s1 = T.tasks.length;
    endSeason(T);
    R.tasks2 = { s1, w2: T.tasks.length, year: T.year, season: T.season, half: T.tasks.every((t) => taskReward(T, TASKS[t.id]) === Math.round(TASKS[t.id].reward * TASK_EARLY)), rival: T.tasks.some((t) => t.id === 'rival') };
  }
  // Gästewunsch: zwei Tage dieselbe Beschwerde → Wunsch; drei Tage ohne → geschafft; nach dem Abholen 5 Tage Pause
  {
    setWorld(null); __reseed(7);
    const W = newGame('karriere', 7); W.tutorial = -1;
    const day = (cmp, guests = 100) => { const e = { s: W.season, y: W.year, d: W.day, guests, cmp }; W.history.push(e); wishStep(W, e); W.day++; return W.wish ? (W.wish.won ? 'won' : W.wish.wait ? 'wait' + W.wish.wait : W.wish.id + W.wish.ok + '/' + W.wish.left) : '-'; };
    const seq = [day(['price']), day(['price']), day(['hunger']), day(['hunger', 'queue']), day([]), day([], 0), day(['hunger']), day([]), day(['queue']), day([])];
    const m0 = W.money, ok = claim(W, { k: 'wish', id: 'hunger' }), again = claim(W, { k: 'wish', id: 'hunger' });
    const pause = []; for (let i = 0; i < 7; i++) pause.push(day(['crowd']));
    R.wish = { seq: seq.join(' '), ok, again, money: W.money - m0, wishes: W.stats.wishes, pause: pause.join(' ') };
    // ein laufender Wunsch endet mit der Saison
    W.wish = { id: 'crowd', left: 5, ok: 1 }; endSeason(W); R.wish.season = W.wish;
  }
  // echtes Szenario: Benchmark-Karriere ohne Hütten und Restaurants → die Gäste wünschen sich etwas zu essen
  {
    setWorld(null); __reseed(31);
    const N = newGame('karriere', 31); N.owned.fill(true); N.money = 5e6;
    Bench.layout(N); N.buildings = N.buildings.filter((b) => BUILDINGS[b.type].cat !== 'gastro' || BUILDINGS[b.type].apres);
    rebuildIndex(N); buildNav(N); updatePathStatus(N); computePlan(N);
    const run = runDays(N, 3);
    R.wishReal = { wish: N.wish, cmp: N.history.slice(-3).map((h) => (h.cmp || []).join('+')).join(' | '), badNumbers: run.badNumbers.length };
  }
  // Gütesiegel als Checkliste: dieselbe Vergabe wie die alte Fassung (Prüffunktionen von 2.57.0)
  {
    const OLD = {
      familie: (G) => G.lifts.some((l) => l.type === 'teppich' && !l.build) && bLevelN(G, 'skischule', 2) > 0 && G.paths.filter((p) => p.type === 'piste' && p.diff === 1).length >= 3 && (G.paths.some((p) => p.type === 'schlitten' || p.type === 'rodel') || bLevelN(G, 'spielplatz', 1) > 0),
      freeride: (G) => !!(G.nav && G.nav.free && G.nav.free.size >= 3) && bLevelN(G, 'sprengmast', 1) > 0 && G.paths.some((p) => p.type === 'tour') && bLevelN(G, 'rettung', 3) > 0,
      genuss: (G) => G.buildings.filter((b) => !b.build && BUILDINGS[b.type].cat === 'gastro' && (b.level || 1) >= maxLevel(b.type)).length >= 3 && bLevelN(G, 'hotel', 3) + bLevelN(G, 'resort', 3) > 0,
      sport: (G) => bLevelN(G, 'zeitmessung', 1) > 0 && bLevelN(G, 'funpark', 2) > 0 && G.paths.some((p) => p.type === 'piste' && p.diff === 3 && p.len >= 800) && G.eventsHeld >= 5,
      anreise: (G) => !!G.village && G.village.done.includes('rail') && G.village.done.includes('bus') && ((G.village.lv && G.village.lv.bus) || 0) >= 2,
      schnee: (G) => bLevelN(G, 'kanone', 1) >= 15 && bLevelN(G, 'teich', 2) > 0 && bLevelN(G, 'pistenraupe', 3) > 0,
      ganzjahr: (G) => { const L = G.seasonLog, s = L[L.length - 1], w = L[L.length - 2]; return !!(s && w && s.season === 'summer' && w.season === 'winter' && w.guests >= 25000 && s.guests >= w.guests * 0.9); },
      spitze: (G) => { const L = G.seasonLog; return L.length >= 2 && L[L.length - 1].rating >= 0.9 && L[L.length - 2].rating >= 0.9; },
    };
    setWorld(null);
    const S = newGame('sandbox', 20261207); buildDemo(S); buildNav(S);
    const states = [['Benchmark', K], ['Vorführgebiet', S]];
    const S2 = deserialize(serialize(S)); buildNav(S2);
    S2.eventsHeld = 5; S2.seasonLog = [{ season: 'winter', guests: 30000, rating: 0.95 }, { season: 'summer', guests: 28000, rating: 0.92 }];
    for (const b of S2.buildings) b.level = maxLevel(b.type);
    S2.village.done.push('rail', 'bus'); S2.village.lv = { ...(S2.village.lv || {}), bus: 2 };
    states.push(['Vorführgebiet voll ausgebaut', S2]);
    const diff = [], yes = {};
    for (const [nm, G_] of states) for (const id in SEALS) { const a = OLD[id](G_), b = SEALS[id].check(G_); if (a !== b) diff.push(nm + ' ' + id + ': alt ' + a + ', neu ' + b); if (b) yes[id] = 1; }
    R.seals = { diff, yes: Object.keys(yes).join(','), parts: Object.values(SEALS).every((x) => x.parts.length && typeof x.need === 'string') };
  }
  }
  }

  if (__part === 'bewegung') {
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

  // 6b) Gastronomie (2.54.0): Gäste kehren nur ein, wenn ihre Strecke nah vorbeiführt. Vorher standen im Vorführgebiet
  //     vier Betriebe abseits und zählten trotzdem als Plätze, Nachfrage und fairer Preis; hungrige Gäste suchten nie.
  buildNav(J);
  const gi = gastroInfo(J), fds = J.nav.foodDist.ski;
  let fin = 0; for (let i = 0; i < fds.length; i++) if (isFinite(fds[i])) fin++;
  // Hütte weit abseits aller Wege: zählt nicht
  let far = null;
  for (let k = 0; k < 400 && !far; k++) {
    const x = 400 + (k * 977) % 5600, z = 400 + (k * 1543) % 5600;
    if (J.nav.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 250)) continue;
    const pl = planBuildingX(J, 'huette', x, z, 0, null, false); if (pl.ok) far = placeBuilding(J, pl);
  }
  if (far) { far.build = null; buildNav(J); }
  const gi2 = gastroInfo(J);
  R.gastro = { off: gi.off.map((b) => b.type), seats: gi.seats, foodShare: +(fin / fds.length).toFixed(2), far: !!far, farReach: far ? gastroReachable(J, far) : null, seats2: gi2.seats, off2: gi2.off.length };

  // 6b2) Gastro-Ansicht (3.13.0): Abdeckung stimmt mit der Hüttensuche der Gäste (foodDist) überein, volle Betriebe werden
  //      erkannt, die Bauvorschau sagt dasselbe wie das fertige Gebäude, die Messwerte überstehen Speichern und Laden.
  {
    if (far) removeObject(J, far);
    for (const b of J.buildings) { b.build = null; gastroFresh(b); }
    for (const l of J.lifts) l.build = null;
    buildNav(J);
    const o = { diff: 0, nodes: 0 }, C = foodCover(J);
    for (const { p, m, base, cls } of C.paths) for (let k = 0; k < cls.length; k++) { o.nodes++; if (C.A[m][base + k] !== J.nav.foodDist[m][base + k] || cls[k] === 2) o.diff++; }
    // ein voller Betrieb: seine Umgebung wird violett, die Übersicht rät zu ihm
    const b = C.huts[0]; J.time = 900; b.seenT = true; b.peakT = 1; b.fullT = 5000;
    o.adv = (gastroAdvice(J)[0] || {}).o === b;
    const same = serialize(J), L = deserialize(same), lb = L.buildings.find((q) => q.id === b.id); L.time = 700; // das Laden beginnt den Tag neu: die Werte gelten als gestern
    o.saved = lb.fullY === 5000 && lb.mit === undefined && gastroLoad(L, lb).full; o.same = serialize(L) === same;
    // nur noch dieser volle Betrieb: neue Hütten suchen, Vorschau mit dem Ergebnis nach dem Bau vergleichen
    for (const q of C.huts.slice(1)) removeObject(J, q);
    buildNav(J);
    const before = foodCover(J); o.violet = before.len[2];
    const np = J.paths.filter((p) => p.type === 'piste');
    let best = null;
    for (const p of np) for (let k = 5; k < p.pts.length; k += 12) for (const s of [-1, 1]) {
      const x = p.pts[k].x + s * (p.width / 2 + 25), pl = planBuildingX(J, 'huette', x, p.pts[k].z, 0, null, false); if (!pl.ok) continue;
      const v = foodPreview(J, 'huette', pl.x, pl.z); if (!best || v.gain > best.v.gain) best = { v, pl };
      for (let q = 0; q < v.paths.length; q++) for (let i = 0; i < v.paths[q].cls.length; i++) if (v.paths[q].cls[i] !== 0 && before.paths[q].cls[i] === 0) o.worse = (o.worse || 0) + 1;
    }
    const nb = placeBuilding(J, best.pl); buildNav(J); const after = foodCover(J);
    o.gain = Math.round(best.v.gain); o.real = Math.round(after.len[0] - before.len[0]);
    o.preDiff = after.paths.reduce((n, q, i) => n + q.cls.reduce((c, v, k) => c + (v !== best.v.paths[i].cls[k] ? 1 : 0), 0), 0);
    // versetzen: Vorschau ohne den Betrieb am alten Platz; stehen lassen bringt nichts, auch wenn er voll war
    nb.seenT = true; nb.peakT = 1; nb.fullT = 5000;
    const mv = foodPreview(J, 'huette', nb.x, nb.z, nb); o.move = mv.len.every((v, i) => Math.abs(v - after.len[i]) < 1) && Math.abs(mv.gain) < 1 && !mv.relief.length;
    // direkt neben dem vollen Betrieb: entlastet ihn
    o.relief = foodPreview(J, b.type, b.x, b.z).relief.includes(b);
    o.offGain = far ? foodPreview(J, 'huette', far.x, far.z).gain : 0;
    R.food = o;
  }

  // 6c) Events (2.56.0): Berg-Konzert mit Star, Ort und Zeitfenster der Schau. Die Wartezeit zählte früher Tage über die
  //     Saison hinaus – ein Event der letzten Saisontage sperrte die ganze nächste Saison.
  {
    const E = newGame('sandbox', 20261207); buildDemo(E);
    const spots = {};
    for (const id in EVENTS) { const sp = eventSpot(E, id); spots[id] = sp ? { ok: isFinite(sp.x + sp.z + sp.fx + sp.fz + sp.r), path: !!sp.path, b: sp.b ? sp.b.type : '' } : null; }
    E.day = 26; const err = scheduleEvent(E, 'konzert'), star = E.nextEvent ? E.nextEvent.star : -1;
    E.day = 27; startDay(E);
    const title = E.activeEvent ? eventTitle(E.activeEvent) : '';
    E.time = EVENTS.konzert.show[0] + 1; const on = eventShowOn(E);
    E.time = EVENTS.konzert.show[1] + 1; const off = eventShowOn(E);
    const again = scheduleEvent(E, 'konzert');
    E.activeEvent = null; E.nextEvent = null; E.day = 0; E.season = 'summer';
    const summer = scheduleEvent(E, 'konzert');
    E.nextEvent = null; E.season = 'winter'; E.year++;
    const nextYear = scheduleEvent(E, 'konzert');
    R.events = { spots, err, star, title, on, off, again, summer, nextYear };
  }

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
  }

  if (__part === 'erweiterung') {
  // 8) Erweiterung 2.45.0: Freischaltung nach Saisons, Winter-Rodelbahn (Rodler zu Fuß hinauf, per Schlitten hinunter),
  //    Wanderwege (Wanderer bevorzugen sie, niemand strandet) und Zeitmessanlage (nur auf einer Piste).
  const extDay = (season) => {
    setWorld(null); __reseed(4242);
    const V = newGame('sandbox', 20261207); buildDemo(V);
    const o = { sled: 0, wander: 0, timing: null, timingOff: null };
    // Rodelbahn: irgendwo dem Gefälle nach hinunter, bis die Regeln (5–35 %) passen
    search: for (let x = PLAY_MIN + 300; x < PLAY_MAX - 300; x += 250) for (let z = PLAY_MIN + 300; z < PLAY_MAX - 300; z += 250) {
      const c = [[x, z]]; let cx = x, cz = z;
      for (let i = 0; i < 9; i++) {
        const gx = th(V, cx + 8, cz) - th(V, cx - 8, cz), gz = th(V, cx, cz + 8) - th(V, cx, cz - 8), L = Math.hypot(gx, gz);
        if (L < 0.5) break;
        cx -= gx / L * 70; cz -= gz / L * 70; c.push([cx, cz]);
      }
      if (c.length < 6) continue;
      const pl = planPath(V, 'schlitten', c, 5);
      if (pl.ok) { o.sled = Math.round(buildPath(V, pl).len); break search; }
    }
    // Wanderweg: auf der Linie einer Piste, die an einem sommertauglichen Lift beginnt
    for (const q of V.paths.filter((p) => p.type === 'piste').sort((a, b) => b.len - a.len)) {
      if (!V.lifts.some((l) => LIFTS[l.type].summer && Math.hypot(l.b.x - q.pts[0].x, l.b.z - q.pts[0].z) < 80)) continue;
      const pl = planPath(V, 'wander', q.ctrl.map((c) => c.slice()), 3);
      if (pl.ok) { const w = buildPath(V, pl); o.wander = Math.round(w.len); o.wanderId = w.id; break; }
    }
    // Alm neben dem Wanderweg: im Sommer kehren Gäste ein (Brotzeit und Käse), im Winter ist sie zu
    const wp = V.byId.get(o.wanderId);
    if (wp) almSearch: for (let k = 4; k < wp.pts.length - 4; k += 3) for (const sd of [-1, 1]) {
      const a = wp.pts[k], c = wp.pts[k + 1], L = Math.hypot(c.x - a.x, c.z - a.z) || 1, x = a.x - (c.z - a.z) / L * sd * 30, z = a.z + (c.x - a.x) / L * sd * 30;
      const r = planBuilding(V, 'alm', x, z, Math.atan2(c.x - a.x, c.z - a.z));
      if (r.ok) { o.almId = placeBuilding(V, r).id; break almSearch; }
    }
    // Zeitmessanlage: mitten auf einer Piste erlaubt, im Gelände daneben nicht
    // (300-m-Rennstrecke: rastet auf ein gerades Pistenstück ein, Start oben, Ziel unten; krumme Stellen gesperrt)
    let on = null, bent = null;
    for (const p of V.paths) if (p.type === 'piste') for (let k = 0; k < p.pts.length; k += 3) {
      const r = planBuilding(V, 'zeitmessung', p.pts[k].x, p.pts[k].z, 0);
      if (r.ok && !on && p.width >= 24) on = r;
      if (!r.ok && !bent && /nicht gerade genug/.test(r.err)) bent = r.err;
    }
    o.timing = on ? true : 'kein gerades Pistenstück';
    o.timingBent = bent;
    if (on) {
      const b = placeBuilding(V, on), s = Math.sin(b.rot), c = Math.cos(b.rot), h = COURSE_LEN / 2;
      const A = { x: b.x + h * s, z: b.z - h * c }, B = { x: b.x - h * s, z: b.z + h * c };
      const onP = (q) => V.paths.some((p) => p.type === 'piste' && distToPath(p, q.x, q.z)[0] < p.width / 2);
      o.course = { downhill: th(V, A.x, A.z) > th(V, B.x, B.z), ends: onP(A) && onP(B), flag: b.course };
      // alter Spielstand: kurze Anlage ohne course-Kennung wird beim Laden zur Strecke längs der Piste
      const sv = JSON.parse(serialize(V)), sb = sv.buildings.find((q) => q.id === b.id);
      delete sb.course; sb.rot = b.rot + 1.3;
      const W = deserialize(JSON.stringify(sv)), wb = W.buildings.find((q) => q.id === b.id);
      const dr = Math.abs(Math.atan2(Math.sin(wb.rot - b.rot), Math.cos(wb.rot - b.rot)));
      o.course.old = wb.course === 1 && dr < 0.02 && Math.hypot(wb.x - b.x, wb.z - b.z) < 3;
      o.course.oldInfo = 'Kennung ' + wb.course + ', Drehung ' + dr.toFixed(4) + ', versetzt ' + Math.hypot(wb.x - b.x, wb.z - b.z).toFixed(2) + ' m';
    }
    let off = null;
    for (let x = PLAY_MIN + 200; x < PLAY_MAX && !off; x += 150) for (let z = PLAY_MIN + 200; z < PLAY_MAX && !off; z += 150) if (!V.paths.some((p) => distToPath(p, x, z)[0] < 80)) off = planBuilding(V, 'zeitmessung', x, z, 0);
    o.timingOff = off ? off.err : 'kein Platz gefunden';
    V.season = season; buildNav(V); updatePathStatus(V); V.reputation = 0.8;
    startDay(V, false, false);
    if (season === 'winter') { V.snowBase = Math.max(V.snowBase, 60); snowTabReset(V); updatePathStatus(V); }
    computePlan(V); V.speed = 1; V.tutorial = -1;
    o.timingPiste = V.paths.filter((p) => p.timing).length;
    o.planSled = V.plan.sled || 0;
    const sledders = new Set(); let late = false; o.sledLate = 0; o.maxRuns = 0; o.wanderRuns = 0; o.sawUp = false; o.sawDown = false; o.almIn = 0;
    const alm = V.byId.get(o.almId); if (alm) alm.build = null;
    const d0 = V.history.length;
    while (V.history.length === d0) {
      step(V, 0.25);
      for (const g of V.skiers) if (g.type === 'sled') { sledders.add(g); if (g.st === 'sled') { if (g.dir > 0) o.sawDown = true; else o.sawUp = true; } }
      const w = V.byId.get(o.wanderId); if (w) o.wanderRuns = Math.max(o.wanderRuns, w.runsToday);
      if (alm) o.almIn = Math.max(o.almIn, alm.inside);
      if (!late && V.time >= LIFT_CLOSE + 90) { late = true; o.sledLate = V.skiers.filter((g) => g.st === 'sled').length; }
    }
    for (const g of sledders) o.maxRuns = Math.max(o.maxRuns, g.runs);
    const T = V.history[V.history.length - 1].T;
    o.rodler = T.rodler || 0; o.income = T.schlitten || 0; o.stranded = T.stranded; o.sledders = sledders.size;
    o.alm = alm ? { rev: Math.round(alm.revenueTotal), inside: o.almIn, seats: gastroInfo(V).seats } : null;
    o.bad = Object.keys(T).filter((k) => typeof T[k] === 'number' && !isFinite(T[k]));
    return o;
  };
  R.ext = { winter: extDay('winter'), summer: extDay('summer') };
  // „Ganze Piste beschneien/beleuchten“ (planAlong): danach liegt jeder Punkt in Reichweite, ein zweiter Aufruf findet nichts mehr
  {
    setWorld(null);
    const V = newGame('sandbox', 20261207), o = R.along = {}; buildDemo(V);
    V.buildings = V.buildings.filter((b) => b.type !== 'kanone' && b.type !== 'flutlicht'); buildNav(V);
    const p = V.paths.filter((q) => q.type === 'piste').sort((a, b) => b.len - a.len)[0];
    for (const type of ['kanone', 'flutlicht']) {
      const r = planAlong(V, p, type), rad = BUILDINGS[type].radius;
      for (const q of r.plans) placeBuilding(V, q);
      buildNav(V);
      const L = V.buildings.filter((b) => b.type === type);
      o[type] = { n: r.plans.length, need: p.len / (2 * rad), gap: r.gap, sum: r.cost === r.plans.reduce((s, q) => s + q.cost, 0), dark: p.pts.filter((a) => !L.some((b) => Math.hypot(a.x - b.x, a.z - b.z) <= rad)).length, again: planAlong(V, p, type).plans.length };
    }
    o.len = p.len;
    // eine Piste von der Berg- zur Talstation desselben Lifts: danach fährt er nachts
    const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 80;
    for (const q of V.paths.filter((q) => q.type === 'piste')) {
      const l = V.lifts.find((l) => !l.night && near(l.b, q.pts[0]) && near(l.a, q.pts[q.pts.length - 1])); if (!l) continue;
      const r = planAlong(V, q, 'flutlicht'); for (const x of r.plans) placeBuilding(V, x); buildNav(V);
      o.night = { piste: !!q.night, lift: !!l.night, said: r.night.includes(l), name: q.name + ' / ' + l.name }; break;
    }
  }
  // Wanderweg mit Gegenanstieg: erlaubt (Piste auf derselben Linie nicht); Linie erst bergab, dann deutlich bergauf, dann bergab
  {
    setWorld(null);
    // Linien, die als Piste wegen eines Anstiegs scheitern: als Wanderweg gehen sie (sofern nicht zu steil)
    const V = newGame('sandbox', 20261207), o = R.hikeUp = { n: 0, ok: 0, upErr: 0 };
    for (let x = PLAY_MIN + 400; x < PLAY_MAX - 400 && o.ok < 8; x += 170) for (let z = PLAY_MIN + 400; z < PLAY_MAX - 400 && o.ok < 8; z += 170) for (const a of [0, 1.2, 2.4]) {
      const c = []; for (let i = 0; i < 6; i++) c.push([x + Math.cos(a) * i * 90, z + Math.sin(a) * i * 90]);
      if (!/bergauf/.test(planPath(V, 'piste', c, 30).err)) continue;
      o.n++;
      const w = planPath(V, 'wander', c, 3);
      if (w.ok && (w.climb || 0) >= 20) o.ok++;
      if (/Zwischendurch/.test(w.err)) o.upErr++;
    }
  }
  {
    setWorld(null); __reseed(5);
    const V = newGame('karriere', 5);
    const c = [[3000, 3000], [3100, 3100]];
    const L = (type) => planPath(V, type, c, PATHS[type].defW).err;
    const e = R.ext.lock = { y1: [L('schlitten'), L('trail'), planBuilding(V, 'zeitmessung', 3000, 3000, 0).err] };
    V.year = 2; e.y2w = [L('schlitten'), L('trail'), planBuilding(V, 'zeitmessung', 3000, 3000, 0).err];
    V.season = 'summer'; e.y2s = [L('trail')]; e.fresh2s = unlockedNow(V).map((d) => d.name);
    V.year = 3; V.season = 'winter'; e.y3 = [L('schlitten')]; e.fresh3w = unlockedNow(V).map((d) => d.name);
  }
  }

  if (__part === 'echt') {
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
  // Flüsse im Tal: Pisten und Wege queren sie auf einer Brücke, über Seen bleibt es gesperrt
  const cross = (list, ok) => {
    let n = 0;
    for (let k = 0; k < list.length && n < 600; k += 7) {
      const [x, z] = list[k], [gx, gz] = tgrad(Gs, x, z), gl = Math.hypot(gx, gz); if (gl < 0.02) continue;
      n++;
      const ux = gx / gl, uz = gz / gl;
      for (const type of ['piste', 'wander']) {
        const p = planPath(Gs, type, [[x + ux * 120, z + uz * 120], [x - ux * 120, z - uz * 120]], 24);
        const r = ok(p); if (r) return Object.assign(r, { x: Math.round(x), z: Math.round(z), type, tries: n });
      }
    }
    return { tries: n };
  };
  const bridge = cross(cells.valley, (p) => p.ok && p.bridges.length ? { bridges: p.bridges.length, len: Math.round(p.bridges[0].len), cost: p.cost } : null);
  const lakeNo = cross(cells.lake.filter(([x, z]) => !Maps.maskAt(MW, MW.flow, x, z)), (p) => p.ok && p.bridges.length ? { bad: true } : null);
  const b0 = cells.mtn[0];
  R.water = { bridge, lakeNo, illValley, counts: { mtn: cells.mtn.length, valley: cells.valley.length, lake: cells.lake.length },
    mtnFree: cells.mtn.every(([x, z]) => waterBlocksPath(x, z) === null),
    valleyMsg: cells.valley.length ? waterBlocksPath(...cells.valley[0]) : null, lakeMsg: cells.lake.length ? waterBlocksPath(...cells.lake[0]) : null,
    pisteOk, tries, buildingBlocked: b0 ? !planBuilding(Gs, 'huette', b0[0], b0[1], 0).ok : null };
  // Liftstützen auf echtem Gelände (Fehler bis 2.55: Seil im Hang, Pendel- und 3S-Bahnen ohne Stütze quer durch den
  // Grat, Seile durch Häuser): je Lifttyp zufällige gültige Trassen; Schlepplifte führen nicht über Häuser
  const made = [];
  for (const t of Object.keys(LIFTS).filter((q) => !LIFTS[q].rail && LIFTS[q].pylon !== 'none')) {
    for (let k = 0, ok = 0; k < 3000 && ok < 12; k++) {
      const a = { x: PLAY_MIN + rnd() * (PLAY_MAX - PLAY_MIN), z: PLAY_MIN + rnd() * (PLAY_MAX - PLAY_MIN) }, an = rnd() * Math.PI * 2;
      const L = LIFTS[t].minLen + rnd() * (Math.min(LIFTS[t].maxLen, 2500) - LIFTS[t].minLen);
      const p = planLift(Gs, t, a, { x: a.x + Math.cos(an) * L, z: a.z + Math.sin(an) * L }); if (!p.ok) continue;
      const l = { type: t, a: p.a, b: p.b }; initLiftRuntime(Gs, l); made.push(l); ok++;
    }
  }
  R.pylon = { real: liftGaps(Gs, made) };
  // Masten vor den Stationen (bis 3.1 oft unnötig hoch: jede Stütze bekam mindestens die volle Regelhöhe, über Dächern
  // die volle Bodenfreiheit): mittlere Höhe der Stützen nahe den Stationen im Verhältnis zur Regelhöhe, große Bahnen
  {
    let sum = 0, n = 0;
    for (const l of made) {
      const d = LIFTS[l.type]; if (d.pylonH < 30) continue;
      const half = liftStations(l)[0].w / 2;
      for (const sp of l.supports) { if (sp.station) continue; const ds = Math.min(sp.f, 1 - sp.f) * l.g.len - half; if (ds < Math.max(120, d.pylonH * 4)) { sum += (sp.top - sp.ground) / d.pylonH; n++; } }
    }
    R.pylon.near = { n, rel: n ? +(sum / n).toFixed(2) : 0 };
  }
  for (const o of Gs.decor) {
    if (R.pylon.dragHouse || o.kind !== 'haus' || !inPlay(o.x, o.z)) continue;
    for (let k = 0; k < 8 && !R.pylon.dragHouse; k++) {
      const an = k / 8 * Math.PI * 2, a = { x: o.x - Math.cos(an) * 160, z: o.z - Math.sin(an) * 160 }, b = { x: o.x + Math.cos(an) * 160, z: o.z + Math.sin(an) * 160 };
      const p = planLift(Gs, 'schlepp', a, b);
      if (/Gebäude/.test(p.err)) R.pylon.dragHouse = { err: p.err, chair: planLift(Gs, 'sessel4', a, b).ok };
    }
  }
  setWorld(M);
  R.real = { map: Rg.map, lifts: Rg.lifts.length, feeders: Rg.lifts.filter((l) => l.feeder).length, same: rr.same, diff: rr.diff, run: runDays(deserialize(rr.text), 1) };
  // Wohnhäuser weichen einem Gebäude (abgelöst, abgerissen) und bleiben nach dem Laden weg; Kirchen bleiben Hindernisse
  {
    const Gh = newGame('sandbox', 5, { map: M }), o = R.raze = { plan: null };
    const cand = Gh.decor.filter((d) => razable(d) && inPlay(d.x, d.z) && !inVillage(d.x, d.z) && !inLake(d.x, d.z, 20));
    for (const h of cand) {
      const p = planBuilding(Gh, 'huette', h.x, h.z, h.rot);
      if (!p.ok) continue;
      o.plan = { has: p.houses.includes(h), n: p.houses.length, extra: p.houses.reduce((a, d) => a + housePrice(d), 0) };
      placeBuilding(Gh, p);
      const t = roundtrip(Gh), G2 = deserialize(t.text);
      o.gone = !Gh.decor.includes(h);
      o.reload = !G2.decor.some((d) => Math.abs(d.x - h.x) < 0.05 && Math.abs(d.z - h.z) < 0.05) && G2.razed.length === p.houses.length;
      o.same = t.same;
      break;
    }
    // … und einer Piste (auf der Falllinie durch ein Haus gelegt); ein schmaler Wanderweg an derselben Stelle nicht
    const line = (h, w) => { const e = 60, gx = th(Gh, h.x + e, h.z) - th(Gh, h.x - e, h.z), gz = th(Gh, h.x, h.z + e) - th(Gh, h.x, h.z - e), L = Math.hypot(gx, gz) || 1; return planPath(Gh, w, [[h.x + gx / L * 160, h.z + gz / L * 160], [h.x, h.z], [h.x - gx / L * 160, h.z - gz / L * 160]], w === 'piste' ? 30 : 3); };
    for (const h of Gh.decor.filter((d) => razable(d) && inPlay(d.x, d.z) && !inLake(d.x, d.z, 20))) {
      const p = line(h, 'piste');
      if (!p.ok || !p.houses.includes(h)) continue;
      o.piste = { n: p.houses.length, extra: p.houses.reduce((a, d) => a + housePrice(d), 0), cost: p.cost, wander: line(h, 'wander').err };
      const before = Gh.razed.length; buildPath(Gh, p);
      const t = roundtrip(Gh), G2 = deserialize(t.text);
      o.piste.gone = !Gh.decor.includes(h) && Gh.razed.length === before + p.houses.length;
      o.piste.reload = t.same && !G2.decor.some((d) => Math.abs(d.x - h.x) < 0.05 && Math.abs(d.z - h.z) < 0.05);
      break;
    }
    for (const c of Gh.decor.filter((d) => d.kind === 'kirche' && inPlay(d.x, d.z))) { const p = line(c, 'piste'); if (p.ok || /Haus/.test(p.err)) { o.pisteChurch = p.err; break; } }
    const k = Gh.decor.find((d) => d.kind === 'kirche' && inPlay(d.x, d.z));
    o.church = k ? planBuilding(Gh, 'huette', k.x, k.z, k.rot).err : 'keine Kirche';
  }
  // neues Spiel wird erst nach dem ersten Bauen gespeichert (buildSig): Tage allein ändern nichts, Bauen und Kaufen schon
  const Gn = deserialize(rr.text), sig0 = buildSig(Gn); runDays(Gn, 2);
  const sigDays = buildSig(Gn); let built = false; Gn.money = 1e9;
  for (let k = 0; k < 600 && !built; k++) {
    const x = PLAY_MIN + Math.random() * (PLAY_MAX - PLAY_MIN), z = PLAY_MIN + Math.random() * (PLAY_MAX - PLAY_MIN);
    if (!isOwned(Gn, x, z)) continue;
    const pl = planBuilding(Gn, 'huette', x, z, 0); if (pl.ok) { placeBuilding(Gn, pl); built = true; }
  }
  const sigBuilt = buildSig(Gn); let bought = false;
  for (let i = 0; i < PARCELS * PARCELS && !bought; i++) if (parcelBuyable(Gn, i)) bought = buyParcel(Gn, i) !== false;
  R.sig = { days: sig0 === sigDays, built: built && sigBuilt !== sigDays, bought: bought && buildSig(Gn) !== sigBuilt };
  }

  if (__part === 'rettung') {
  // 9) Pistenrettung (2.56.0): Unfälle werden Einsätze. Vorführgebiet mit Heliport (Stufe 3), mit Akja-Team (Stufe 1) und
  //    ohne Station, je ein Wintertag, dazu ein Sommertag mit Heliport. Geprüft: jeder Verletzte bekommt Hilfe, bis
  //    Liftschluss sind alle Einsätze erledigt, Stufe 3 kommt schneller als Stufe 1, ohne Station holt die Talrettung.
  const rescDay = (level, season, force) => {
    setWorld(null); __reseed(4242);
    const V = newGame('sandbox', 20261207); buildDemo(V);
    if (level) { for (const b of V.buildings) if (b.type === 'rettung') b.level = level; }
    else V.buildings = V.buildings.filter((b) => b.type !== 'rettung');
    V.season = season; buildNav(V); updatePathStatus(V); V.reputation = 0.8;
    startDay(V, false, false); computePlan(V); V.speed = 1; V.tutorial = -1;
    const o = { kinds: {}, late: 0, maxWait: 0, stuckUnits: 0 }, d0 = V.history.length;
    let seenLate = false, forced = !force;
    for (let n = 0; V.history.length === d0 && n < 2e6; n++) {
      step(V, 0.25);
      // Sommer: Unfälle sind selten – einer wird um 11 Uhr fest ausgelöst, damit der Ablauf sicher geprüft wird
      if (!forced && V.time >= 660) { const s = V.skiers.find((q) => q.st === 'move'); if (s) { forced = true; injure(V, s, 'Test'); } }
      for (const m of V.resc || []) { if (m.u) o.kinds[m.u.kind] = 1; if (!m.done && (m.s.st === 'injured' || m.s.st === 'buried')) o.maxWait = Math.max(o.maxWait, Math.round(V.time - m.t0)); }
      if (!seenLate && V.time >= LIFT_CLOSE + 120 && V.time < DAY_END - 1) {
        seenLate = true;
        o.late = V.skiers.filter((s) => s.st === 'injured' || s.st === 'buried').length;
        o.stuckUnits = (V.resc || []).filter((m) => m.u && m.u.ph !== 'back').length;
      }
    }
    const T = V.history[V.history.length - 1].T;
    Object.assign(o, { injured: T.injured || 0, rescues: T.rescues || 0, tal: T.tal || 0, helped: T.helpN || 0, avg: T.helpN ? Math.round(T.helpWait / T.helpN) : 0, kinds: Object.keys(o.kinds).sort().join(',') });
    return o;
  };
  R.resc = { heli: rescDay(3, 'winter'), akja: rescDay(1, 'winter'), none: rescDay(0, 'winter'), summer: rescDay(2, 'summer', true) };
  }

  if (__part === 'luft') {
  // 11) In der Luft (2.58.0): Vorführgebiet im Sommer mit Zip-Line (von einer Bergstation ins Tal) und Gleitschirm-
  //     Startplatz, ein sonniger Tag. Geprüft: Bauregeln, Flugbahnen endlich und über dem Gelände, Fahrten und Flüge
  //     finden statt, nach Betriebsschluss ist niemand mehr in der Luft, Speichern und Laden mit Landeplattform.
  //     Dazu ein Regentag mit Therme: Badegäste zahlen, der Wettereinbruch wird gedämpft, abends ist die Therme leer.
  const airDay = () => {
    setWorld(null); __reseed(5858);
    const V = newGame('sandbox', 20261207); buildDemo(V);
    V.season = 'summer'; buildNav(V); updatePathStatus(V);
    const o = { zip: null, fly: null, errs: {} };
    const tops = V.lifts.filter((l) => LIFTS[l.type].summer).map((l) => l.b);
    let zp = null;
    for (const t of tops) for (const [ox, oz] of [[40, 0], [-40, 0], [0, 40], [0, -40]]) for (let a = 0; a < 360 && !zp; a += 15) for (const len of [700, 1000, 1400]) {
      const A = { x: t.x + ox, z: t.z + oz }, p = planZip(V, A, { x: A.x + Math.cos(a * Math.PI / 180) * len, z: A.z + Math.sin(a * Math.PI / 180) * len });
      if (p.ok && !p.offRoute) { zp = p; break; }
    }
    // Bauregeln: Landung am Berg ohne Weg in der Nähe, zu flach, zu steil
    if (zp) {
      for (let a = 0; a < 360 && !o.offLand; a += 10) for (const len of [400, 600, 800, 1100]) {
        const B = { x: zp.x + Math.cos(a * Math.PI / 180) * len, z: zp.z + Math.sin(a * Math.PI / 180) * len };
        if (inValley(V, B.x, B.z) || V.nav.nodes.some((n) => Math.hypot(n.x - B.x, n.z - B.z) < 120)) continue;
        const p = planZip(V, zp, B); o.errs[p.err] = (o.errs[p.err] || 0) + 1;
        // nur Strecken, an denen sonst nichts auszusetzen wäre (Gefälle passt, Seil frei): dann muss die Landung scheitern
        if (p.grade >= ZIP.minG && p.grade <= ZIP.maxG && (p.ok || /Landung muss/.test(p.err))) { o.offLand = { ok: p.ok, err: p.err }; break; }
      }
      // entlang der Höhenlinie (Richtung mit dem kleinsten Höhenunterschied auf 400 m): kaum Gefälle
      let fb = null, fd = Infinity;
      for (let a = 0; a < 360; a += 5) { const B = { x: zp.x + Math.cos(a * Math.PI / 180) * 400, z: zp.z + Math.sin(a * Math.PI / 180) * 400 }, d = Math.abs(th(V, B.x, B.z) - th(V, zp.x, zp.z)); if (d < fd) { fd = d; fb = B; } }
      o.flat = planZip(V, zp, fb).err;
      o.z = placeZip(V, zp); o.zip = { len: Math.round(zp.len), grade: +zp.grade.toFixed(2), cost: zp.cost };
    }
    let fly = null;
    for (const t of tops) for (let r = 40; r < 200 && !fly; r += 20) for (let a = 0; a < 6.28 && !fly; a += 0.4) {
      const p = planBuilding(V, 'gleitschirm', t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, 0);
      if (p.ok && spotOnRoute(V, 'gleitschirm', p.x, p.z)) fly = placeBuilding(V, p);
    }
    o.lowFly = planBuilding(V, 'gleitschirm', SPAWN.x + 200, SPAWN.z - 300, 0).err;
    buildNav(V); updatePathStatus(V);
    o.fly = !!fly;
    // Flugbahnen: endlich, bis f = 0,95 über dem Gelände (Zip-Line: Fahrgast unter dem Seil)
    o.path = [];
    for (const b of [o.z, fly]) if (b) for (const i of [0, 3, 12]) {
      let bad = 0, low = Infinity;
      for (let f = 0; f <= 1.0001; f += 0.01) { const q = airPos(V, b, f, i); if (![q.x, q.y, q.z, q.h].every(finite)) bad++; if (f > 0.03 && f <= 0.95) low = Math.min(low, q.y - th(V, q.x, q.z)); }
      o.path.push({ type: b.type, i, bad, low: +low.toFixed(1), len: Math.round(airLen(V, b, i)) });
    }
    V.reputation = 0.8; startDay(V, false, false); V.weather = 'sonne'; V.wind = 10; computePlan(V);
    let maxAir = 0; o.lateAir = 0;
    const d0 = V.history.length; V.speed = 1; V.tutorial = -1;
    for (let n = 0; V.history.length === d0 && n < 2e6; n++) {
      step(V, 0.25);
      const na = V.skiers.filter((g) => g.st === 'air').length; maxAir = Math.max(maxAir, na);
      if (V.time >= LIFT_CLOSE + 120 && V.time < DAY_END - 1) o.lateAir = Math.max(o.lateAir, na + V.skiers.filter((g) => g.afterIdle === 'air' && g.st === 'idle').length);
    }
    const T = V.history[V.history.length - 1].T;
    Object.assign(o, { maxAir, rides: o.z ? o.z.airN || 0 : 0, flights: fly ? fly.airN || 0 : 0, zipRev: o.z ? Math.round(o.z.revenueTotal) : 0, flyRev: fly ? Math.round(fly.revenueTotal) : 0, T_zip: T.zip, stranded: T.stranded || 0, rescued: T.tal || 0 });
    // Speichern und Laden: die Gebäude müssen gleich bleiben (der übrige Sommerstand des Vorführgebiets ist schon vor
    // 2.58.0 nicht zeichengleich – Präparierwerte der Pisten)
    const rt = roundtrip(V), V2 = deserialize(rt.text), z2 = o.z && V2.buildings.find((b) => b.id === o.z.id);
    const bs = (t) => JSON.stringify(JSON.parse(t).buildings);
    o.save = { same: bs(rt.text) === bs(serialize(V2)), diff: '', ex: !!z2 && z2.ex === o.z.ex && z2.ez === o.z.ez && finite(z2.ey) };
    o.run2 = runDays(V2, 1);
    // ohne Landeplattform (sehr alter oder kaputter Stand) fällt die Zip-Line beim Laden weg
    const j = JSON.parse(rt.text); for (const b of j.buildings) if (b.type === 'zipline') delete b.ex;
    o.noEx = !deserialize(JSON.stringify(j)).buildings.some((b) => b.type === 'zipline');
    return o;
  };
  const spaDay = (therme) => {
    setWorld(null); __reseed(6060);
    const V = newGame('sandbox', 20261207); buildDemo(V);
    let b = null;
    if (therme) for (let r = 100; r < 1500 && !b; r += 60) for (let a = 0; a < 6.28 && !b; a += 0.3) {
      const p = planBuilding(V, 'therme', SPAWN.x + Math.cos(a) * r, SPAWN.z - 200 + Math.sin(a) * r, 0);
      if (p.ok) b = placeBuilding(V, p);
    }
    V.season = 'winter'; buildNav(V); updatePathStatus(V); V.reputation = 0.8;
    startDay(V, false, false); V.weather = 'sturm'; V.wind = 30; V.temp = -12; V.snowBase = Math.max(V.snowBase, 60); snowTabReset(V); updatePathStatus(V); computePlan(V);
    const o = { built: !!b, fw: V.plan.f.weather, spaPlan: V.plan.spa || 0, inLate: 0 };
    const d0 = V.history.length; V.speed = 1; V.tutorial = -1;
    for (let n = 0; V.history.length === d0 && n < 2e6; n++) {
      step(V, 0.25);
      if (V.time >= NIGHT_CLOSE + 30 && V.time < DAY_END - 1) o.inLate = Math.max(o.inLate, V.skiers.filter((g) => g.st === 'inside' && b && g.building === b.id).length);
    }
    const T = V.history[V.history.length - 1].T;
    Object.assign(o, { spa: T.spa || 0, guests: V.history[V.history.length - 1].guests, visits: b ? Math.round(b.revenueTotal) : 0 });
    return o;
  };
  R.air = airDay();
  // Sommerrodelbahn: Gäste stehen sichtbar an, fahren im Aufzug hinauf und auf der Bahn hinunter (bis 3.1 verschwanden
  // sie für 18–28 Minuten). Niemand steht neben der Bahn, die Schlange bleibt begrenzt, abends ist sie leer.
  R.rodel = (() => {
    if (typeof rodelFare !== 'function') return { built: false }; // Spielstand vor 3.2 (SIM_DIR)
    setWorld(null); __reseed(4711);
    const V = newGame('sandbox', 20261207); buildDemo(V);
    V.season = 'summer'; buildNav(V); updatePathStatus(V);
    let best = null;
    for (let i = 0; i < 48; i++) for (const r0 of [120, 200, 300]) {
      const a = i / 48 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), x0 = SPAWN.x + dx * r0, z0 = SPAWN.z + dz * r0;
      const pl = planPath(V, 'rodel', [[x0 + dx * 520, z0 + dz * 520], [x0 + dx * 340 - dz * 60, z0 + dz * 340 + dx * 60], [x0 + dx * 170 + dz * 50, z0 + dz * 170 - dx * 50], [x0, z0]], 4);
      if (pl.ok && (!best || pl.drop > best.drop)) best = pl;
    }
    if (!best) return { built: false };
    V.money += 1e6; const p = buildPath(V, best); buildNav(V); updatePathStatus(V);
    V.reputation = 0.8; startDay(V, false, false); V.weather = 'sonne'; V.wind = 10; computePlan(V);
    const o = { built: true, len: Math.round(p.len), fare: rodelFare(p), mins: Math.round(rodelTime(p)), maxQ: 0, maxUp: 0, maxDown: 0, off: 0, bad: 0, late: 0 };
    const d0 = V.history.length; V.speed = 1; V.tutorial = -1;
    for (let n = 0; V.history.length === d0 && n < 2e6; n++) {
      step(V, 0.25);
      let q = 0, up = 0, dn = 0;
      for (const g of V.skiers) if (g.st === 'rodel') {
        if (!g.rod) { o.bad++; continue; }
        if (g.rod.ph === 'wait') { q++; continue; }
        if (g.rod.ph === 'up') up++; else dn++;
        if (![g.x, g.z, g.ry, g.head].every(finite)) o.bad++;
        // auf dem Gleis: höchstens RODEL.side + 1 m neben der Wegmitte
        let dm = Infinity; for (const c of p.pts) dm = Math.min(dm, Math.hypot(c.x - g.x, c.z - g.z));
        if (dm > RODEL.side + 12) o.off++;
      }
      o.maxQ = Math.max(o.maxQ, q); o.maxUp = Math.max(o.maxUp, up); o.maxDown = Math.max(o.maxDown, dn);
      if (V.time >= LIFT_CLOSE + 150 && V.time < DAY_END - 1) o.late = Math.max(o.late, q + up + dn);
    }
    const T = V.history[V.history.length - 1].T;
    o.rev = Math.round(T.rodel || 0); o.queueLeft = (p.rodQ || []).length;
    return o;
  })();
  R.spa = { with: spaDay(true), without: spaDay(false) };
  }

  if (__part === 'felsen') {
  // Felswände: talseitig abgetragen, th springt an der Wand nach unten, bergseitig bleibt das natürliche Gelände. Die
  // Baumliste ist dieselbe wie ohne Felswände (gefällte Bäume speichern Indizes); Speichern und Laden ergibt dasselbe
  {
    // (ohne M.fels: so rechnen alle Karten, für die es kein feines Geländemodell gibt)
    const raw = JSON.parse(__mapJsonC), MC = JSON.parse(__mapJsonC); delete MC.fels; Maps.prepare(MC); Maps.cache[MC.id] = MC;
    const Gc = newGame('sandbox', 11, { map: MC }), nat = (x, z) => Maps.hAt({ ...MC, H: MC.Hnat }, x, z);
    let jump = 0, upBad = 0, flip = 0, n = 0;
    for (const ln of MC.cl.lines) for (let s = 0; s <= ln.L; s += 10) {
      const [x, z, dx, dz] = ln.at(s), nx = -dz, nz = dx, up = th(Gc, x - nx * 1.5, z - nz * 1.5), dn = th(Gc, x + nx * 1.5, z + nz * 1.5);
      // nur wo beide Messpunkte eindeutig auf ihrer Seite liegen (in verwinkelten Ecken liegt einer sonst hinter der Nachbarwand)
      // und nur wo eine Wand steht (ohne Wand bleibt das natürliche Gelände, das auch talwärts leicht ansteigen kann)
      if (ln.W[Math.round(s / ln.ST)] < 5 || Maps.cliffSide(MC.cl, x - nx * 1.5, z - nz * 1.5) >= 0 || Maps.cliffSide(MC.cl, x + nx * 1.5, z + nz * 1.5) < 0) continue;
      n++; jump = Math.max(jump, up - dn);
      if (!Number.isFinite(up) || !Number.isFinite(dn) || dn > up + 0.5) flip++;
      if (Math.abs(th(Gc, x - nx * 20, z - nz * 20) - nat(x - nx * 20, z - nz * 20)) > 0.05 && Maps.cliffSide(MC.cl, x - nx * 20, z - nz * 20) < 0) upBad++;
    }
    const rt = roundtrip(Gc), trees = Array.from(Gc.trees);
    // Häuser nach Fotos (TOWN_MODELS): alle stehen da, ersetzen die OSM-Häuser an ihrer Stelle, Seile kennen ihre Höhe,
    // und ein im alten Stand abgerissenes Haus (Schlüssel des OSM-Hauses) bleibt weg
    {
      const ids = Object.keys(TOWN_MODELS[MC.id]), fh = Gc.decor.filter((d) => d.fh), o = R.fotos = { want: ids.length, n: fh.length, over: [], high: 0 };
      for (const d of fh) for (const e of Gc.decor) if (e !== d && !e.yard && pointInRect(d, e.x, e.z, -1.5)) o.over.push(d.fh + '/' + (e.fh || e.kind));
      const m = fh.find((d) => d.fh === 'martinus'), l = { g: { ax: m.x - 300, az: m.z, bx: m.x + 300, bz: m.z, dx: 1, dz: 0, len: 600 } };
      o.high = Math.max(...liftRoofs(Gc, l, 3).filter((r) => r.top > th(Gc, m.x, m.z) + 35).map((r) => r.top - th(Gc, m.x, m.z)), 0);
      { let n = 0, tot = 0; for (let k = 0; k < Gc.treeCount; k++) if (waldFrei(MC.id, Gc.trees[k * 4], Gc.trees[k * 4 + 1])) { n++; if (!Gc.treeAlive[k]) tot++; } o.frei = [n, tot]; } // Skischneise und Schutthalden
      o.church = m.kind; o.heights = Gc.decor.filter((d) => d.eH && !d.fh).length;
      const z = fh.find((d) => d.fh === 'zehnt1'), S1 = JSON.parse(serialize(Gc)); (S1.razed || (S1.razed = [])).push(z.keys[z.keys.length - 1]);
      const G1 = deserialize(JSON.stringify(S1)); o.razed = !G1.decor.some((d) => d.fh === 'zehnt1') && G1.decor.length === Gc.decor.length - 1;
    }
    // Felsen nach dem Geländemodell (Maps.felsPrep, felsSync): dieselbe Baumliste, keine Sprünge zwischen Feldern, das grobe
    // Netz liegt darunter, Wege und Gebäude bekommen hergerichtetes Gelände, quer über eine Wand führt kein Weg
    {
      const MF = Maps.prepare(JSON.parse(__mapJsonC)); Maps.cache[MF.id] = MF;
      const Gf = newGame('sandbox', 11, { map: MF }), F = MF.fels, f = R.fels = { cells: F.list.length, rock: 0, gap: 0, rand: 0, under: 1e9, kahl: 0, wall: 0, bau: null, weg: null, sperr: null };
      const naht = (G) => { let g = 0; for (const k of F.list) { const i = k % F.nc, j = (k - i) / F.nc; for (let t = 1; t < 8; t++) { const x = i * F.cs, z = (j + t / 8) * F.cs, x2 = (i + t / 8) * F.cs, z2 = j * F.cs; g = Math.max(g, Math.abs(th(G, x - 1e-4, z) - th(G, x + 1e-4, z)), Math.abs(th(G, x2, z2 - 1e-4) - th(G, x2, z2 + 1e-4))); } } return g; };
      f.gap = naht(Gf);
      f.hoch = []; for (const d of Gf.decor) if (d.fh && d.y0) { // feste Nullhöhe (Kloster, Burgen): höchster Boden unter dem Haus liegt in der Nähe
        let hi = -1e9; const c = Math.cos(d.rot), q = Math.sin(d.rot); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) hi = Math.max(hi, th(Gf, d.x + c * d.w * a / 8 - q * d.d * b / 8, d.z + q * d.w * a / 8 + c * d.d * b / 8));
        if (hi < d.y0 - 2.5 || hi > d.y0 + (d.fh === 'iw0_f' ? 14 : d.fh === 'iw8_f' ? 10.5 : 9)) f.hoch.push(d.fh + ' ' + (hi - d.y0).toFixed(1));
      }
      for (const k of F.list) {
        const i = k % F.nc, j = (k - i) / F.nc, q = F.r[k], g = j * MF.hn + i, sg = F.sag; if (F.cl[k] > 2) f.rock++;
        for (let b = 0; b <= q; b++) for (let a = 0; a <= q; a++) { const u = a / q, w = b / q, s = (sg[g] * (1 - u) + sg[g + 1] * u) * (1 - w) + (sg[g + MF.hn] * (1 - u) + sg[g + MF.hn + 1] * u) * w; f.under = Math.min(f.under, F.v[F.cell[k] + b * (q + 1) + a] + s); }
      }
      const tf = Array.from(Gf.trees); f.same = tf.length === trees.length && tf.every((v, i) => v === trees[i]);
      for (let k = 0; k < Gf.treeCount; k++) if (Gf.treeAlive[k] && felsSteil(Gf.trees[k * 4], Gf.trees[k * 4 + 1]) > FELS_KAHL) f.kahl++;
      { let lo = 1e9, hi = -1e9; for (let a = -60; a <= 60; a += 4) for (let b = -60; b <= 60; b += 4) { const y = th(Gf, 7860 + a, 6256 + b); lo = Math.min(lo, y); hi = Math.max(hi, y); } f.wall = Math.round(hi - lo); } // Stiegelesfels
      let sd = 4242; const zz = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647; };
      const nah = F.list.filter((k) => F.cl[k] > 1);
      for (let t = 0; t < 4000 && !(f.bau && f.weg && f.sperr); t++) {
        const k = nah[Math.floor(zz() * nah.length)], x = (k % F.nc + zz()) * F.cs, z = (Math.floor(k / F.nc) + zz()) * F.cs, a = zz() * 6.283, L = 60 + zz() * 60;
        if (!f.bau) { const pl = planBuilding(Gf, 'huette', x, z, a); if (pl.ok) { placeBuilding(Gf, pl); f.bau = { flach: 0 }; for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) f.bau.flach = Math.max(f.bau.flach, Math.abs(th(Gf, x + u * 5, z + w * 5) - thRaw(Gf, x + u * 5, z + w * 5))); } }
        const c = [[x - Math.cos(a) * L, z - Math.sin(a) * L], [x + Math.cos(a) * L, z + Math.sin(a) * L]];
        const pl = planPath(Gf, 'piste', c, 16);
        if (pl.err && /Felswand/.test(pl.err)) f.sperr = pl.err;
        else if (pl.ok && !f.weg) { const p = buildPath(Gf, pl); f.weg = { ab: 0 }; for (const q of p.pts) f.weg.ab = Math.max(f.weg.ab, Math.abs(th(Gf, q.x, q.z) - thRaw(Gf, q.x, q.z)), Math.abs(q.y - thRaw(Gf, q.x, q.z))); }
      }
      f.gap2 = naht(Gf); f.rt = roundtrip(Gf);
      const Gl = deserialize(serialize(Gf)); f.load = 0; for (const k of F.list) if (Gf.fels.mask && Gf.fels.mask.has(k)) for (let o = F.cell[k], e = o + (F.r[k] + 1) ** 2; o < e; o++) f.load = Math.max(f.load, Math.abs(Gl.fels.v[o] - Gf.fels.v[o]));
      // Hausformen (M.formen, formen.js): alle lesbar und endlich, und Häuser, die es im Kartenbestand älterer Stände noch nicht gab
      // (M.neben), weichen beim Laden dem, was dort schon steht (nebenWeg)
      {
        const fo = formenLesen(MF), nb = MF.buildings.length, h = f.form = { n: fo.size, neu: (MF.neben || []).length, bad: 0, fremd: 0, weit: 0, rest: 0, im: 0, alle: 0 };
        for (const [i, o] of fo) {
          const b = i < nb ? MF.buildings[i] : MF.neben[i - nb]; if (!b) { h.fremd++; continue; }
          for (const T of o.T) for (const F of T.F) { const E = formEbene(F.Q); if (F.Q.length < 3 || ![E.g, E.dx, E.dz].every(Number.isFinite) || F.Q.some((q) => !q.every(Number.isFinite) || q[1] < 0 || q[1] > 60)) h.bad++; if (F.Q.some((q) => Math.hypot(q[0], q[2]) > Math.hypot(b[2], b[3]) / 2 + 12)) h.weit++; }
        }
        for (let i = 0; i < h.neu; i++) if (!fo.has(nb + i)) h.fremd++;
        const N = Gf.decor.filter((d) => d.neu); Gf.decor = Gf.decor.filter((d) => !d.neu); Gf.decorGrid = null; h.alle = N.length;
        let weg = null; for (const d of N) { const pl = planPath(Gf, 'wander', [[d.x - 40, d.z], [d.x + 40, d.z]], 4); if (pl.ok && pl.pts.some((q) => pointInRect(d, q.x, q.z, 0))) { weg = buildPath(Gf, pl); h.im++; break; } }
        const D = deserialize(serialize(Gf)).decor.filter((d) => d.neu); h.nach = D.length; if (weg) h.rest = D.filter((d) => weg.pts.some((q) => pointInRect(d, q.x, q.z, weg.width / 2))).length;
      }
      Maps.cache[MC.id] = MC;
    }
    delete raw.cliffs; delete raw.fels; const M0 = Maps.prepare(raw); Maps.cache[M0.id] = M0;
    const G0 = newGame('sandbox', 11, { map: M0 }), t0 = Array.from(G0.trees);
    R.cliff = { lines: MC.cl.lines.length, n, jump: Math.round(jump), flip, upBad, rt: rt.same, rtDiff: rt.diff, trees: trees.length / 4, sameTrees: trees.length === t0.length && trees.every((v, i) => v === t0[i]) };
  }
  }

  // Boden und Grün der Orte (boden.js, data/maps/<id>.boden): jede Kachel lesbar, Belag stimmt an bekannten Stellen, Bäume und
  // Autos stehen nicht in Häusern, Brücken führen über Wasser
  if (__part === 'boden') {
    const M = Maps.prepare(JSON.parse(__mapJsonC)); Maps.cache[M.id] = M; Maps.bodenPrep(M, __boden);
    const G = newGame('sandbox', 11, { map: M }), B = M.boden, O = M.gruen, T = new Uint8Array(ORT.n * ORT.n), b = R.boden = { n: B.fein.size, bad: 0, rest: 0, art: new Array(16).fill(0), baum: O.n, imHaus: 0, imWeg: 0, autos: O.autos.length, autoHaus: 0, autoWiese: 0, hecken: 0, lose: 0 };
    let ende = 0; for (const [k, at] of B.fein) { ende = Math.max(ende, at[0] + at[1]); if (k % 256 * ORT.kachel >= M.world || (k >> 8) * ORT.kachel >= M.world) b.bad++; Maps.bodenKachel(B.D, at, ORT.n, T); for (let i = 0; i < T.length; i += 7) b.art[T[i]]++; }
    for (let i = 11; i < 16; i++) b.bad += b.art[i];
    const inQ = (Q, x, z) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][2] > z) !== (Q[j][2] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][2]) / (Q[j][2] - Q[i][2]) + Q[i][0]) r = !r; return r; };
    const nah = decorNear(G), haus = (x, z, e) => nah(x, z, 5).some((d) => d.kind === 'haus' && !d.neu && !d.fh && pointInRect(d, x, z, -e) && (!d.fo || d.fo.T.some((t) => t.F.some((f) => inQ(f.Q, x - d.x, z - d.z)))));
    for (let i = 0; i < O.n; i++) { if (!(O.h[i] > 1 && O.h[i] < 52 && O.r[i] > 0)) b.bad++; if (haus(O.x[i], O.z[i], 1.5)) b.imHaus++; if (Maps.belagAt(M, O.x[i], O.z[i])) b.imWeg++; }
    for (let k = 0; k < G.treeCount; k++) if (G.treeAlive[k] && (Maps.onTrack(M, G.trees[k * 4], G.trees[k * 4 + 1]) || Maps.onRoad(M, G.trees[k * 4], G.trees[k * 4 + 1]) || Maps.aufAsphalt(M, G.trees[k * 4], G.trees[k * 4 + 1]))) b.imWeg++;
    for (const [x, z] of O.autos) { if (haus(x, z, 1.5)) b.autoHaus++; if (Maps.bodenAt(M, x, z) === 8) b.autoWiese++; }
    for (const t of O.tile.values()) { b.hecken += t.h.length; for (const h of t.h) if (!h.every(Number.isFinite) || h[2] > 64) b.bad++; }
    if (typeof fassadenAn === 'function') {
      b.fassade = fassadenAn(G, (o) => th(G, o.x, o.z));
      // die kleine Karte Fridingen nutzt dieselben Einträge, kennt aber nicht für jedes Haus eine amtliche Form (Ladefehler aus 3.25.0)
      const MF = Maps.prepare(JSON.parse(__mapJsonF)); Maps.cache[MF.id] = MF; const GF = newGame('sandbox', 11, { map: MF });
      try { b.fassadeF = fassadenAn(GF, (o) => th(GF, o.x, o.z)).length; } catch (e) { b.fassadeF = String(e && e.stack || e).split('\n').slice(0, 2).join(' '); }
      setWorld(M);
    }
    if (__klein) { // Kleinteile: gültige Orte auf der Karte; Häuser, die ein Bauwerk ersetzt, gibt es wirklich
      const K = eval('(() => {' + __klein.replace(';({', '; return ({') + '})()'), P = Object.values(K.KLEIN).flat(); b.klein = P.length;
      b.kleinWeg = P.filter((p) => !(p[0] > 0 && p[1] > 0 && p[0] < M.world && p[1] < M.world && Number.isFinite(th(G, p[0], p[1])))).length + K.KLEIN_FERN.weg.filter(([x, z]) => !G.decor.some((d) => Math.hypot(d.x - x, d.z - z) < 3)).length;
    }
    if (__sport) { // Sportplatz: eben, kein lebender Baum und kein Haus auf dem Rasen
      const P = eval('(' + __sport + ')'), [ux, uz] = P.u, auf = (x, z, r) => { const dx = x - P.m[0], dz = z - P.m[1]; return Math.abs(dx * ux + dz * uz) < P.B / 2 + r && Math.abs(dx * uz - dz * ux) < P.L / 2 + r; }, at = (a, c) => th(G, P.m[0] + ux * a + uz * c, P.m[1] + uz * a - ux * c), H = [];
      for (let a = -32; a <= 32; a += 8) for (let c = -48; c <= 48; c += 8) H.push(at(a, c));
      b.sportHub = Math.max(...H) - Math.min(...H); b.sport = G.decor.filter((d) => d.kind !== 'teil' && auf(d.x, d.z, 2)).length; for (let k = 0; k < G.treeCount; k++) if (G.treeAlive[k] && auf(G.trees[k * 4], G.trees[k * 4 + 1], 1)) b.sport++;
    }
    b.stelle = [[6518, 5838], [6361, 5760], [6470, 5795]].map(([x, z]) => Maps.bodenAt(M, x, z));
    b.brueck = M.brueck.length; for (const q of M.brueck) { let w = 0; for (let i = 0; i <= 40; i++) for (const s of [-1, 0, 1]) { const x = (q[0] + (q[2] - q[0]) * i / 40) / 10, z = (q[1] + (q[3] - q[1]) * i / 40) / 10, l = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1, o = s * (q[4] / 20 + 2); if (Maps.bodenAt(M, x - (q[3] - q[1]) / l * o, z + (q[2] - q[0]) / l * o) === 8) w = 1; } if (!w && !BRUECK_DAZU.some((d) => Math.hypot(d[0] - q[0] / 10, d[1] - q[1] / 10) < 3 && Math.min(th(G, d[0], d[1]), th(G, d[2], d[3])) - th(G, (d[0] + d[2]) / 2, (d[1] + d[3]) / 2) > 5)) b.lose++; }
  }

  setWorld(null);
  return JSON.stringify(R);
})()`;

// Neuer Block in HARNESS → in einen dieser Teile (oder ein neuer). 'wiederholung' rechnet das Benchmark-Gebiet noch einmal
const PARTS = ['echt', 'karriere', 'bewegung', 'erweiterung', 'demo', 'rettung', 'luft', 'felsen', 'boden', 'wiederholung'];
if (!threads.isMainThread) {
  let out;
  try { out = { r: JSON.parse(vm.runInContext(HARNESS, load(12345, threads.workerData), { filename: 'sim-test' })) }; } catch (e) { out = { err: e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : String(e) }; }
  threads.parentPort.postMessage(out);
} else main();

async function main() {
const rep = reporter();
const { check } = rep;
const t0 = Date.now(), res = {}, queue = [...PARTS], time = {};
const runPart = (part) => new Promise((done) => {
  const t = Date.now(), w = new threads.Worker(__filename, { workerData: part });
  const end = (o) => { if (!res[part]) { res[part] = o; time[part] = ((Date.now() - t) / 1000).toFixed(0); done(); } };
  w.on('message', end); w.on('error', (e) => end({ err: String(e && e.stack || e) })); w.on('exit', (c) => end({ err: 'Thread endet mit Code ' + c }));
});
await Promise.all(Array.from({ length: Math.min(PARTS.length, Math.max(1, os.cpus().length - 1)) }, async () => { while (queue.length) await runPart(queue.shift()); }));
const broken = PARTS.filter((p) => res[p].err);
for (const p of broken) check('Simulation läuft ohne Fehler (Teil ' + p + ')', false, res[p].err);
if (broken.length) rep.finish();
const R2 = res.wiederholung.r, R = {};
for (const p of PARTS) if (p !== 'wiederholung') for (const [k, v] of Object.entries(res[p].r)) R[k] = R[k] ? Object.assign({}, R[k], v) : v; // R.pylon füllen zwei Teile
const WISH_REWARD_ = 5000;
const list = (a) => (a.length ? a.length + ' – ' + a.slice(0, 5).join('; ') + (a.length > 5 ? ' …' : '') : 'keine');
const scenario = (name, r) => {
  check(name + ': Gäste kommen', r.guests.every((g) => g > 0), 'Gäste je Tag ' + r.guests.join(', '));
  check(name + ': niemand steckt fest', r.stranded === 0, r.stranded + ' geborgene Gäste');
  check(name + ': nach Betriebsende alle zu Fuß auf dem Heimweg', r.notWalking.length === 0, list(r.notWalking));
  check(name + ': niemand steht eine Stunde still', r.still.length === 0, list(r.still));
  check(name + ': alle Zahlen endlich', r.badNumbers.length === 0, list(r.badNumbers));
};

check('Vorführgebiet aufgebaut', R.demo.lifts >= 8 && R.demo.paths >= 10, R.demo.lifts + ' Lifte, ' + R.demo.paths + ' Pisten');
{
  const P = R.pylon, gapTxt = (g) => g.nBad ? g.nBad + ' von ' + g.n + ' im Boden oder Dach: ' + JSON.stringify(g.bad) : g.n + ' Lifte frei, ' + g.pylons + ' Stützen';
  check('Liftstützen: im Vorführgebiet hängt nichts im Gelände', P.demo.nBad === 0, gapTxt(P.demo));
  check('Liftstützen: zufällige Lifte auf ' + MAP_WATER + ' frei über Gelände und Dächern', P.real.n >= 100 && P.real.nBad === 0, gapTxt(P.real));
  check('Liftstützen: Masten vor den Stationen großer Bahnen bleiben unter der Regelhöhe', P.near.n >= 10 && P.near.rel <= 0.95, P.near.n + ' Stützen nahe den Stationen, im Mittel ' + Math.round(P.near.rel * 100) + ' % der Regelhöhe');
  check('Liftstützen: Restaurant unter der Seilbahn – Stützen passen sich an', !!P.under && P.under.changed && P.under.roof && P.under.gap >= 0, P.under ? JSON.stringify(P.under) : 'kein Bauplatz unter einem Lift gefunden');
  check('Liftstützen: Schlepplift nicht über Häuser, Sessellift schon', !!P.dragHouse && P.dragHouse.chair, P.dragHouse ? P.dragHouse.err + ' / Sessellift ' + (P.dragHouse.chair ? 'baubar' : 'nicht baubar') : 'kein Haus gefunden');
}
scenario('Vorführgebiet', R.demo.run);
// Après-Ski (2.55.0): Gäste mit Lust auf Après-Ski finden im Vorführgebiet (Schirmbars, Gaudi-Alm im Tal) eine Bar;
// im Heimweg-Gebiet ohne Bar fahren sie enttäuscht heim (Beschwerde „Kein Après-Ski“)
{ const [w, i, f, n] = R.demo.run.apres; check('Après-Ski: Feierlustige finden im Vorführgebiet eine Bar', w > 0 && i >= w * 0.75 && i + f + n === w, 'wollten ' + w + ', gefeiert ' + i + ', voll ' + f + ', keine Bar ' + n); }
{ const [w, i, , n] = R.home.run.apres; check('Après-Ski: ohne Bar fahren Feierlustige enttäuscht heim', w > 0 && i === 0 && n === w, 'wollten ' + w + ', gefeiert ' + i + ', ohne Bar ' + n); }
check('Heimweg-Gebiet aufgebaut', R.home.ok, R.home.bad.length ? R.home.bad.join(', ') : 'Kabinenbahn, Sessellift am Berg, 2 Pisten, keine Talabfahrt');
scenario('Heimweg nur per Kabinenbahn', R.home.run);
check('Benchmark-Gebiet aufgebaut', R.bench.lifts === 10 && R.bench.paths >= 10, R.bench.lifts + ' Lifte, ' + R.bench.paths + ' Pisten, ' + R.bench.buildings + ' Gebäude');
scenario('Karriere (Benchmark-Gebiet)', R.bench.run);
check('Speichern und Laden ergibt denselben Stand', R.save.same, R.save.same ? R.save.len + ' Zeichen' : R.save.diff);
scenario('Nach dem Laden', R.loaded);
check('Fairer Preis: klein wie früher, groß gedeckelt', R.fair.small.join() === '8,24,8' && R.fair.big[0] < 56 && R.fair.big[1] <= 56 && R.fair.big[2] <= 20 && R.fair.mono, 'klein ' + R.fair.small.join(', ') + ' €, groß ' + R.fair.big.join(', ') + ' €');
check('Ticketpreis alter Spielstände: einmal je Jahreszeit angepasst', R.fair.adapt.join(' ') === '120/true/summer 156/true/ 90/false/ 190/false/summer 190/false/' && R.fair.load && R.fair.again, R.fair.adapt.join(' ') + ', geladen: ' + R.fair.loadInfo);
check('Alter Spielstand ohne neuere Felder lädt', R.old.ok, R.old.ok ? 'Bewertung ' + R.old.reputation + ', Dorf ' + (R.old.village ? 'da' : 'fehlt') : R.old.err.split('\n').slice(0, 4).join(' | '));
if (R.old.ok) check('Alter Spielstand läuft weiter', R.old.run.days === 1 && R.old.run.badNumbers.length === 0 && R.old.run.guests[0] > 0, 'Gäste ' + R.old.run.guests.join(', ') + ', Zahlen: ' + list(R.old.run.badNumbers));
check('Echtes Gebiet (' + MAP + ') mit Zubringer', R.real.map === MAP && R.real.feeders > 0, R.real.lifts + ' Lifte, davon ' + R.real.feeders + ' Zubringer');
check('Echtes Gebiet: Speichern und Laden', R.real.same, R.real.same ? 'gleich' : R.real.diff);
check('Echtes Gebiet: ein Tag läuft', R.real.run.days === 1 && R.real.run.badNumbers.length === 0, 'Zahlen: ' + list(R.real.run.badNumbers));
check('Echtes Gebiet: Wohnhaus weicht einem Gebäude', !!R.raze.plan && R.raze.plan.has && R.raze.gone, R.raze.plan ? R.raze.plan.n + ' Häuser, ' + R.raze.plan.extra + ' € Ablöse' : 'kein Bauplatz auf einem Haus gefunden');
check('Echtes Gebiet: abgerissene Häuser bleiben nach dem Laden weg', !!R.raze.reload && R.raze.same, R.raze.same ? (R.raze.reload ? 'weg' : 'wieder da') : 'Speichern/Laden ungleich');
check('Echtes Gebiet: Wohnhaus weicht einer Piste', !!R.raze.piste && R.raze.piste.gone && R.raze.piste.reload && R.raze.piste.cost > R.raze.piste.extra, R.raze.piste ? R.raze.piste.n + ' Häuser, ' + R.raze.piste.extra + ' € Ablöse' : 'keine Piste durch ein Haus gefunden');
check('Echtes Gebiet: schmale Wege und Kirchen – das Haus bleibt stehen', !!R.raze.piste && /Haus/.test(R.raze.piste.wander) && /Haus/.test(R.raze.pisteChurch || ''), (R.raze.piste ? R.raze.piste.wander : '–') + ' / ' + R.raze.pisteChurch);
for (const type of ['kanone', 'flutlicht']) { const a = R.along[type]; check('Ganze Piste: ' + type + ' versorgt jeden Punkt', a.n > 0 && !a.dark && !a.gap && a.sum && a.again === 0 && a.n <= a.need * 2.2, a.n + ' Anlagen auf ' + Math.round(R.along.len) + ' m, ' + a.dark + ' Punkte ohne, danach noch ' + a.again); }
check('Ganze Piste beleuchtet: Nachtskilauf läuft', !!R.along.night && R.along.night.piste && R.along.night.lift && R.along.night.said, R.along.night ? R.along.night.name : 'keine passende Piste');
check('Echtes Gebiet: Kirche bleibt Hindernis', /steht schon etwas/.test(R.raze.church), R.raze.church);
check('Neues Spiel: nur Tage vergehen – gilt als unberührt (wird nicht gespeichert)', R.sig.days, R.sig.days ? '2 Tage ohne Bauen' : 'Fingerabdruck hat sich ohne Bauen geändert');
check('Neues Spiel: Bauen und Grundstückskauf gelten als gebaut', R.sig.built && R.sig.bought, 'Hütte ' + R.sig.built + ', Grundstück ' + R.sig.bought);
const FW = R.cliff;
check('Felswände (' + MAP_CLIFF + '): Höhe springt an der Wand', FW.lines > 20 && FW.jump >= 40 && FW.flip === 0, FW.lines + ' Wände, größter Sprung ' + FW.jump + ' m, verkehrt ' + FW.flip + ' von ' + FW.n);
check('Felswände: oberhalb natürliches Gelände', FW.upBad === 0, FW.upBad + ' Abweichungen');
check('Felswände: Baumliste wie ohne Felswände', FW.sameTrees, FW.trees + ' Bäume');
check('Felswände: Speichern und Laden identisch', FW.rt, FW.rtDiff);
{ const B = R.boden;
  if (B && B.fassade) check('Fassaden: jeder Eintrag findet sein Haus', !B.fassade.length, B.fassade.length ? 'ohne Haus: ' + B.fassade.join(', ') : 'alle zugeordnet');
  if (B && B.fassadeF !== undefined) check('Fassaden: auch auf der Karte Fridingen ohne Fehler', typeof B.fassadeF === 'number', typeof B.fassadeF === 'number' ? B.fassadeF + ' Einträge liegen außerhalb' : B.fassadeF);
  if (B && B.sportHub != null) check('Sportplatz: Rasen eben, ohne Haus und ohne lebenden Baum', B.sport === 0 && B.sportHub < 2.5, B.sport + ' im Weg, Höhenunterschied ' + B.sportHub.toFixed(2) + ' m');
  if (B && B.klein) check('Kleinteile: alle auf der Karte, ersetzte Häuser vorhanden', B.kleinWeg === 0, B.klein + ' Stück, daneben ' + B.kleinWeg);
  check('Boden der Orte: jede Kachel lesbar, nur bekannte Beläge', B.n > 900 && B.bad === 0 && B.art[1] > 0 && B.art[2] > 0 && B.art[5] > 0, B.n + ' Kacheln, fehlerhaft ' + B.bad);
  check('Boden der Orte: Pflaster in der Altstadt, Donau an ihrem Platz', (B.stelle[0] === 2 || B.stelle[0] === 7), 'Klassen ' + B.stelle.join(', '));
  check('Boden der Orte: Bäume und geparkte Autos stehen nicht in Häusern', B.baum > 30000 && B.autos > 1000 && B.imHaus < B.baum * 0.002 && B.autoHaus < B.autos * 0.01 && B.autoWiese === 0, B.imHaus + ' von ' + B.baum + ' Bäumen, ' + B.autoHaus + ' von ' + B.autos + ' Autos, im Wasser ' + B.autoWiese);
  check('Boden der Orte: kein Baum steht auf einer Straße oder einem Feldweg', B.imWeg <= 5, B.imWeg + ' auf der Fahrbahn');
  check('Boden der Orte: jede Brücke führt über Wasser oder einen Einschnitt', B.brueck > 10 && B.lose === 0, B.brueck + ' Brücken, ohne Wasser ' + B.lose);
}
{ const F = R.fels.form;
  check('Hausformen: alle lesbar, jede gehört zu einem Haus', F.n > 5000 && F.bad === 0 && F.fremd === 0 && F.weit < 60, JSON.stringify(F));
  check('Hausformen: neue Häuser weichen beim Laden einem vorhandenen Weg, die übrigen bleiben', F.im === 1 && F.rest === 0 && F.nach < F.alle && F.nach > F.alle - 8, F.nach + ' von ' + F.alle);
}
{ const F = R.fels;
  check('Felsen nach dem Geländemodell: eingelesen, Stiegelesfels ragt auf', F.rock > 800 && F.wall > 60, F.rock + ' Felsfelder von ' + F.cells + ', Stiegelesfels ' + F.wall + ' m');
  check('Felsen: kein Sprung zwischen Feldern, auch neben Bauten', F.gap < 0.02 && F.gap2 < 0.02, F.gap.toFixed(3) + ' m, mit Bauten ' + F.gap2.toFixed(3) + ' m');
  check('Felsen: grobes Geländenetz liegt überall darunter', F.under > -0.05, 'kleinster Abstand ' + F.under.toFixed(2) + ' m');
  check('Felsen: Baumliste unverändert, auf Fels steht keiner', F.same && F.kahl === 0, F.kahl + ' Bäume auf Fels');
  check('Felsen: Hütte und Weg bekommen hergerichtetes Gelände', !!F.bau && F.bau.flach < 0.05 && !!F.weg && F.weg.ab < 0.05, 'Hütte ' + (F.bau ? F.bau.flach.toFixed(2) : '–') + ' m, Weg ' + (F.weg ? F.weg.ab.toFixed(2) : '–') + ' m');
  check('Häuser nach Fotos: feste Höhen passen zum Gelände', !F.hoch.length, 'daneben: ' + list(F.hoch));
  check('Felsen: kein Weg quer über eine Wand', !!F.sperr, F.sperr || 'keine Sperre gefunden');
  // Wegpunkte werden auf 10 cm gerundet gespeichert: im feinen Raster bis wenige Zentimeter
  check('Felsen: Speichern und Laden identisch', F.rt.same && F.load < 0.05, F.rt.diff || 'Abweichung ' + F.load.toFixed(4) + ' m'); }
{ const F = R.fotos;
  check('Häuser nach Fotos: alle stehen an ihrem Platz', F.want === F.n && F.n > 50 && F.church === 'kirche' && !F.over.length, F.n + ' von ' + F.want + ', überlappend: ' + list(F.over));
  check('Häuser nach Fotos: Liftseile kennen den Kirchturm', F.high > 38 && F.high < 48, 'höchste Stelle ' + F.high.toFixed(1) + ' m');
  check('Häuser nach Fotos: früher abgerissenes Haus bleibt weg', F.razed, F.razed ? 'weg' : 'wieder da');
  check('Skischneise und Schutthalden: dort steht kein Baum', F.frei[0] > 10 && F.frei[0] === F.frei[1], F.frei[1] + ' von ' + F.frei[0] + ' Bäumen entfernt');
  check('Amtliche Haushöhen eingelesen', F.heights > 1500, F.heights + ' Häuser'); }
const W = R.water;
check('Gewässer gefunden (' + MAP_WATER + ': Bergbäche, Talfluss, Seen)', W.counts.mtn > 0 && W.counts.valley > W.counts.mtn && W.counts.lake > 0 && W.illValley >= 5, JSON.stringify(W.counts) + ', Talfluss-Abschnitte ' + W.illValley);
check('Bergbäche sperren keine Wege', W.mtnFree, W.mtnFree ? 'frei' : 'gesperrt');
check('Fluss im Tal und See sperren weiter', (W.valleyMsg === null || /Fluss im Tal/.test(W.valleyMsg)) && (W.lakeMsg === null || /See/.test(W.lakeMsg)) && !!(W.valleyMsg || W.lakeMsg), (W.valleyMsg || '–') + ' / ' + (W.lakeMsg || '–'));
check('Piste quer über einen Bergbach baubar', !!W.pisteOk, W.pisteOk ? 'bei ' + W.pisteOk.x + ',' + W.pisteOk.z : 'keine gefunden (' + W.tries + ' Versuche)');
check('Piste oder Weg quer über den Fluss im Tal: Brücke', !!W.bridge.bridges, W.bridge.bridges ? W.bridge.type + ' bei ' + W.bridge.x + ',' + W.bridge.z + ', Brücke ' + W.bridge.len + ' m' : 'keine gefunden (' + W.bridge.tries + ' Versuche)');
check('Über Seen gibt es keine Brücke', !W.lakeNo.bad, W.lakeNo.bad ? W.lakeNo.type + ' bei ' + W.lakeNo.x + ',' + W.lakeNo.z : W.lakeNo.tries + ' Versuche gesperrt');
check('Gebäude dürfen nicht in einen Bergbach', W.buildingBlocked === true, W.buildingBlocked ? 'gesperrt' : 'erlaubt');
const GA = R.gastro;
check('Gastronomie: im Vorführgebiet liegen alle Betriebe an einer Strecke', GA.off.length === 0, GA.off.length ? 'abseits: ' + GA.off.join(', ') : GA.seats + ' Tische');
check('Gastronomie: von fast überall führt ein Weg zur nächsten Hütte', GA.foodShare >= 0.9, Math.round(GA.foodShare * 100) + ' % der Wegpunkte');
check('Gastronomie: Hütte abseits zählt nicht', GA.far && GA.farReach === false && GA.seats2 === GA.seats && GA.off2 === 1, GA.far ? 'erreichbar ' + GA.farReach + ', Tische ' + GA.seats + ' → ' + GA.seats2 : 'kein Bauplatz abseits gefunden');
const FO = R.food;
check('Gastro-Ansicht: Abdeckung wie die Hüttensuche der Gäste', FO.nodes > 1000 && FO.diff === 0, FO.diff + ' Abweichungen bei ' + FO.nodes + ' Wegpunkten');
check('Gastro-Ansicht: voller Betrieb wird erkannt und empfohlen', FO.violet > 0 && FO.adv, Math.round(FO.violet) + ' m Strecke an voller Hütte');
check('Gastro-Ansicht: Messwerte überstehen Speichern und Laden', FO.saved && FO.same, 'geladen ' + FO.saved + ', identisch ' + FO.same);
check('Gastro-Vorschau: wie nach dem Bau, nie schlechter als vorher', FO.gain > 0 && FO.gain === FO.real && FO.preDiff === 0 && !FO.worse, FO.gain + ' m versprochen, ' + FO.real + ' m gebaut, ' + FO.preDiff + ' Abweichungen');
check('Gastro-Vorschau: Versetzen, Entlasten, abseits', FO.move && FO.relief && FO.offGain === 0, 'versetzt ' + FO.move + ', entlastet ' + FO.relief + ', abseits ' + FO.offGain + ' m');
check('Gäste springen nicht über die Piste', R.jumps.bad === 0 && R.jumps.max < 8, R.jumps.bad + ' Sprünge > 8 m bei ' + R.jumps.n + ' Schritten, größter ' + R.jumps.max + ' m');
const mw = R.move.winter, ms = R.move.summer;
check('Bewegung: Loipe gebaut, Langläufer kommen', mw.loipe > 4000 && mw.xc > 0, mw.loipe + ' m Runde, ' + mw.xc + ' Langläufer');
check('Bewegung: Langläufer sind 90 min nach Liftschluss von der Loipe', mw.xcLate === 0, mw.xcLate + ' noch unterwegs');
check('Bewegung: kurzer Weg zum ersten Lift', mw.firstRide >= 0 && mw.firstRide <= 60, 'erste Liftfahrt im Median nach ' + mw.firstRide + ' min');
check('Bewegung: niemand geht ohne Liftfahrt heim', mw.noRide === 0 && ms.noRide === 0, 'Winter ' + mw.noRide + ' von ' + mw.guests + ', Sommer ' + ms.noRide + ' von ' + ms.guests);
check('Bewegung: Heimweg nicht über viel zu schwere Pisten', mw.home > 50 && mw.homeHard2 === 0, mw.homeHard2 + ' von ' + mw.home + ' Pisten zwei Stufen zu schwer');
check('Bewegung: Wanderer wählen den Lift nicht nach Pistenfarbe', ms.valleyLifts >= 2 && ms.hikeMin >= 0.15, 'seltenster Tallift: ' + Math.round(ms.hikeMin * 100) + ' % der ersten Wahl (Können 0)');
const ew = R.ext.winter, es = R.ext.summer, lk = R.ext.lock, isLock = (t) => /gibt es erst ab/.test(t);
check('Freischaltung: im ersten Jahr gesperrt', lk.y1.every(isLock) && /Winter 3/.test(lk.y1[0]) && /Sommer 2/.test(lk.y1[1]) && /Winter 2/.test(lk.y1[2]), lk.y1.join(' | '));
check('Freischaltung: Zeitmessung ab Winter 2, Bike-Trail und Zip-Line ab Sommer 2, Rodelbahn, Gaudi-Alm und Therme ab Winter 3', isLock(lk.y2w[0]) && isLock(lk.y2w[1]) && !isLock(lk.y2w[2]) && !isLock(lk.y2s[0]) && !isLock(lk.y3[0]) && lk.fresh2s.join() === 'Zip-Line,Bike-Trail' && lk.fresh3w.join() === 'Gaudi-Alm,Therme,Rodelbahn', 'neu im Sommer 2: ' + list(lk.fresh2s) + ', neu im Winter 3: ' + list(lk.fresh3w));
check('Rodelbahn: gebaut, Rodler kommen und zahlen', ew.sled > 300 && ew.rodler > 0 && ew.income > 0 && ew.sledders > 0, ew.sled + ' m, ' + ew.rodler + ' Rodler (' + ew.sledders + ' Gruppen), ' + ew.income + ' €');
check('Rodelbahn: zu Fuß hinauf, mit dem Schlitten hinunter', ew.sawUp && ew.sawDown && ew.maxRuns >= 1, 'bis zu ' + ew.maxRuns + ' Abfahrten');
check('Rodelbahn: 90 min nach Liftschluss leer, niemand gestrandet', ew.sledLate === 0 && ew.stranded === 0 && ew.bad.length === 0, ew.sledLate + ' noch unterwegs, ' + ew.stranded + ' geborgen');
check('Rodelbahn: im Sommer zu, keine Rodler', es.planSled === 0 && es.rodler === 0, es.rodler + ' Rodler im Sommer');
check('Wanderweg: gebaut und im Sommer begangen', es.wander > 200 && es.wanderRuns > 0, es.wander + ' m, ' + es.wanderRuns + ' Wanderer');
check('Wanderweg: im Winter zu, niemand strandet', ew.wanderRuns === 0 && es.stranded === 0 && es.bad.length === 0, 'Winter ' + ew.wanderRuns + ' Wanderer, Sommer ' + es.stranded + ' geborgen');
check('Wanderweg: darf zwischendurch bergauf gehen, Piste nicht', R.hikeUp.ok >= 5 && R.hikeUp.upErr === 0, R.hikeUp.n + ' Linien als Piste „bergauf“ abgelehnt, davon als Wanderweg mit mindestens 20 Hm Gegenanstieg gebaut: ' + R.hikeUp.ok + ', als Wanderweg wegen Anstieg abgelehnt: ' + R.hikeUp.upErr);
check('Alm: im Sommer kehren Gäste ein, im Winter ist sie zu', !!es.alm && !!ew.alm && es.alm.rev > 0 && es.alm.inside > 0 && ew.alm.rev === 0 && ew.alm.inside === 0,
  es.alm && ew.alm ? 'Sommer ' + es.alm.inside + ' Tische belegt, ' + es.alm.rev + ' € Umsatz; Winter ' + ew.alm.inside + ' Tische, ' + ew.alm.rev + ' €' : 'kein Bauplatz am Wanderweg');
check('Zeitmessanlage: nur auf einer Piste', ew.timing === true && /gehört auf eine Piste/.test(ew.timingOff) && ew.timingPiste >= 1, 'auf der Piste: ' + ew.timing + ', daneben: ' + ew.timingOff);
{
  const c = ew.course || {};
  check('Zeitmessanlage: 300 m auf geradem Pistenstück, Start oben', c.downhill && c.ends && c.flag === 1 && !!ew.timingBent, 'bergab ' + c.downhill + ', Start und Ziel auf der Piste ' + c.ends + ', krumme Stelle: ' + ew.timingBent);
  check('Zeitmessanlage: alter Spielstand wird zur Strecke längs der Piste', c.old === true, c.oldInfo);
}
const EV = R.events;
check('Events: jede Schau im Vorführgebiet hat einen Ort', ['rennen', 'fackel', 'party', 'konzert', 'bergfest'].every((id) => EV.spots[id] && EV.spots[id].ok) && EV.spots.rennen.path && EV.spots.konzert.b === 'restaurant',
  Object.keys(EV.spots).map((id) => id + ': ' + (EV.spots[id] ? (EV.spots[id].path ? 'Strecke' : EV.spots[id].b) : '–')).join(', '));
check('Events: Berg-Konzert mit Star, Schau nur im Zeitfenster', EV.err === '' && EV.star >= 0 && / mit /.test(EV.title) && EV.on === 'konzert' && EV.off === null, EV.title + (EV.err ? ' – ' + EV.err : ''));
check('Events: Wartezeit nur in derselben Saison', /einigen Tagen/.test(EV.again) && EV.summer === '' && EV.nextYear === '', 'gleich danach: ' + EV.again + ' | Sommer: ' + (EV.summer || 'frei') + ' | nächster Winter: ' + (EV.nextYear || 'frei'));
const rs = R.resc, rsTxt = (o) => o.injured + ' Unfälle, ' + o.rescues + ' Einsätze, ' + o.tal + ' Talrettung, Ø ' + o.avg + ' min, längste Wartezeit ' + o.maxWait + ' min' + (o.kinds ? ' (' + o.kinds + ')' : '');
check('Pistenrettung: Unfälle werden Einsätze, alle bekommen Hilfe', rs.heli.injured >= 2 && rs.heli.rescues === rs.heli.helped && rs.heli.helped >= rs.heli.injured - 1 && rs.heli.tal === 0, rsTxt(rs.heli));
check('Pistenrettung: Heliport fliegt und fährt Motorschlitten', rs.heli.kinds.includes('heli') && rs.heli.kinds.includes('sled') && rs.akja.kinds === 'akja', 'Stufe 3: ' + rs.heli.kinds + ', Stufe 1: ' + rs.akja.kinds);
check('Pistenrettung: Stufe 3 ist schneller da als Stufe 1', rs.akja.rescues > 0 && rs.heli.avg < rs.akja.avg, 'Stufe 3 Ø ' + rs.heli.avg + ' min, Stufe 1 Ø ' + rs.akja.avg + ' min');
check('Pistenrettung: ohne Station holt die Talrettung', rs.none.injured > 0 && rs.none.rescues === 0 && rs.none.tal >= rs.none.injured - 1 && rs.none.maxWait <= 61, rsTxt(rs.none)); // Talrettung nach 50 min, bei Lawinen 60
check('Pistenrettung: 2 h nach Liftschluss liegt niemand mehr und alle Teams sind auf dem Rückweg', ['heli', 'akja', 'none', 'summer'].every((k) => rs[k].late === 0 && rs[k].stuckUnits === 0), ['heli', 'akja', 'none', 'summer'].map((k) => k + ' ' + rs[k].late + '/' + rs[k].stuckUnits).join(', '));
check('Pistenrettung: auch im Sommer (Geländewagen)', rs.summer.injured > 0 && rs.summer.rescues === rs.summer.injured && rs.summer.tal === 0 && rs.summer.kinds === 'sled', rsTxt(rs.summer));
const CL = R.claim;
check('Aufgaben: ohne Abholen wird keine Prämie gebucht', CL.done > 0 && CL.reward === 0 && CL.paid === 0, CL.done + ' Ziele erreicht, Prämien gebucht ' + CL.reward + ' €');
check('Aufgaben: Abholen bucht jede Prämie genau einmal', CL.n > 0 && CL.money === CL.exp && CL.todayReward === CL.exp && CL.dupes === 0 && CL.again === 0 && CL.left === 0 && CL.paidAll,
  CL.n + ' abgeholt, +' + CL.money + ' € (erwartet ' + CL.exp + '), doppelt ' + CL.dupes + ', zweites Abholen ' + CL.again + ', übrig ' + CL.left);
check('Aufgaben: Kapitel lückenlos ab 1', CL.chapters.length >= 1 && !CL.gaps, 'Kapitel ' + CL.chapters.join(', '));
check('Aufgaben: Medaillen und Kapitel bringen genau ihr Prestige', CL.prestige === CL.expP && CL.medals.length > 0, '+' + CL.prestige + ' (erwartet ' + CL.expP + '), Medaillen ' + CL.medals);
check('Aufgaben: abgeholte Medaille bleibt, wenn der Wert fällt', CL.keep.tier > 0 && CL.keep.after === CL.keep.tier && !CL.keep.again, 'Geschäftssinn Stufe ' + CL.keep.tier + ' → ' + CL.keep.after);
check('Aufgaben: Speichern und Laden nach dem Abholen', CL.rt, CL.rt ? 'gleich' : 'verschieden');
check('Aufgaben: alter Spielstand zahlt nichts doppelt', CL.old.paid === CL.old.done && CL.old.goalClaims === 0, CL.old.paid + ' von ' + CL.old.done + ' Zielen als bezahlt übernommen');
const UL = R.unlock;
check('Freischaltung: Kapitel 2 macht die Rodelbahn im ersten Winter frei', UL.before && /gibt es erst ab/.test(UL.errBefore) && !UL.after && !/gibt es erst ab/.test(UL.errAfter || '') && UL.trail && !UL.fresh3w.includes('Rodelbahn'),
  'ohne: ' + UL.errBefore + ' | mit Kapitel 2: ' + (UL.errAfter || 'frei') + ' | neu in Winter 3: ' + list(UL.fresh3w));
const T2 = R.tasks2;
check('Saisonaufträge: Jahr 1 ohne, ab Winter 2 drei mit halber Geldprämie', T2.s1 === 0 && T2.w2 === 3 && T2.year === 2 && T2.season === 'winter' && T2.half && !T2.rival, 'Sommer 1: ' + T2.s1 + ', Winter ' + T2.year + ': ' + T2.w2 + ' Aufträge');
const WI = R.wish;
check('Gästewunsch: auslösen, zählen, abholen, Pause', WI.seq === '- - - hunger0/8 hunger1/7 hunger1/7 hunger0/6 hunger1/5 hunger2/4 won' && WI.ok && !WI.again && WI.money === WISH_REWARD_ && WI.wishes === 1 && WI.pause === 'wait4 wait3 wait2 wait1 - crowd0/8 crowd0/7' && WI.season === null,
  WI.seq + ' | Pause: ' + WI.pause + ' | +' + WI.money + ' € | Saisonende: ' + JSON.stringify(WI.season));
check('Gästewunsch: ohne Hütten wünschen sich die Gäste etwas zu essen', !!R.wishReal.wish && R.wishReal.wish.id === 'hunger' && R.wishReal.badNumbers === 0, JSON.stringify(R.wishReal.wish) + ' – Beschwerden ' + R.wishReal.cmp);
check('Gütesiegel: Checkliste vergibt wie vorher', R.seals.diff.length === 0 && R.seals.parts && R.seals.yes.split(',').length >= 3, R.seals.diff.length ? R.seals.diff.join('; ') : 'gleich, erfüllt: ' + R.seals.yes);
const RO = R.rodel;
check('Sommerrodelbahn: Gäste stehen an, fahren hinauf und hinunter', RO.built && RO.maxUp > 0 && RO.maxDown > 0 && RO.rev > 0 && RO.bad === 0 && RO.off === 0,
  RO.built ? RO.len + ' m, Fahrt ' + RO.mins + ' min zu ' + RO.fare + ' €, Einnahmen ' + RO.rev + ' €, gleichzeitig ' + RO.maxUp + ' im Aufzug / ' + RO.maxDown + ' auf der Bahn, daneben ' + RO.off + ', kaputt ' + RO.bad : 'keine Strecke gefunden');
check('Sommerrodelbahn: Schlange begrenzt, abends niemand mehr an der Bahn', RO.built && RO.maxQ <= 12 && RO.late === 0 && RO.queueLeft === 0, 'längste Schlange ' + RO.maxQ + ', spät noch ' + RO.late + ', Rest in der Schlange ' + RO.queueLeft);
const AIR = R.air, SP = R.spa;
check('Zip-Line: von einer Bergstation ins Tal baubar', !!AIR.zip, AIR.zip ? AIR.zip.len + ' m, Gefälle ' + Math.round(AIR.zip.grade * 100) + ' %, ' + AIR.zip.cost + ' €' : 'keine Strecke gefunden');
check('Zip-Line: Landung am Berg abseits der Wege wird abgelehnt', !!AIR.offLand && !AIR.offLand.ok && /Landung muss/.test(AIR.offLand.err), AIR.offLand ? (AIR.offLand.ok ? 'gebaut!' : AIR.offLand.err) : 'kein Prüfpunkt gefunden: ' + JSON.stringify(AIR.errs));
check('Zip-Line: zu flach wird abgelehnt', /flach/.test(AIR.flat || ''), AIR.flat || 'gebaut!');
check('Gleitschirm: Startplatz am Hang baubar, im Tal nicht', AIR.fly && /über dem Tal|Tal/.test(AIR.lowFly || ''), 'Startplatz ' + AIR.fly + ', im Tal: ' + (AIR.lowFly || 'gebaut!'));
check('In der Luft: Bahnen endlich und über dem Gelände', AIR.path.length >= 6 && AIR.path.every((q) => q.bad === 0 && q.low >= 4), AIR.path.map((q) => q.type + '/' + q.i + ' ' + q.len + ' m, tiefster ' + q.low + ' m' + (q.bad ? ', ' + q.bad + '× NaN' : '')).join('; '));
check('In der Luft: Zip-Fahrten und Tandemflüge an einem Sommertag', AIR.rides > 0 && AIR.flights > 0 && AIR.T_zip > 0 && AIR.zipRev > 0 && AIR.flyRev > 0, AIR.rides + ' Fahrten (' + AIR.zipRev + ' €), ' + AIR.flights + ' Flüge (' + AIR.flyRev + ' €), höchstens ' + AIR.maxAir + ' gleichzeitig');
check('In der Luft: nach Betriebsschluss niemand mehr in der Luft, niemand steckt fest', AIR.lateAir === 0 && AIR.stranded === 0, AIR.lateAir + ' in der Luft, ' + AIR.stranded + ' geborgen');
check('In der Luft: Speichern und Laden mit Landeplattform', AIR.save.same && AIR.save.ex && AIR.noEx, (AIR.save.same ? 'Gebäude gleich' : 'Gebäude verschieden') + ', Landung ' + (AIR.save.ex ? 'erhalten' : 'fehlt') + ', ohne Landung ' + (AIR.noEx ? 'verworfen' : 'geladen'));
check('In der Luft: nach dem Laden läuft der Tag weiter', AIR.run2.days === 1 && AIR.run2.stranded === 0 && AIR.run2.badNumbers.length === 0 && AIR.run2.still.length === 0, 'Gäste ' + AIR.run2.guests.join(', ') + ', geborgen ' + AIR.run2.stranded + ', Zahlen: ' + list(AIR.run2.badNumbers) + ', still: ' + list(AIR.run2.still));
check('Therme: im Tal baubar', SP.with.built, SP.with.built ? 'gebaut' : 'kein Bauplatz');
check('Therme: Sturmtag – Badegäste zahlen, weniger Gäste bleiben weg', SP.with.spa > 0 && isFinite(SP.with.spa) && SP.with.spaPlan > 0 && SP.with.fw > SP.without.fw && SP.with.guests > SP.without.guests, 'Therme ' + Math.round(SP.with.spa) + ' € (' + SP.with.spaPlan + ' Badegäste geplant), Wetterfaktor ' + SP.without.fw.toFixed(2) + ' → ' + SP.with.fw.toFixed(2) + ', Gäste ' + SP.without.guests + ' → ' + SP.with.guests);
check('Therme: abends ist niemand mehr drin', SP.with.inLate === 0, SP.with.inLate + ' Gruppen noch in der Therme');
check('Gleicher Zufall, gleiches Ergebnis', R.fingerprint === R2.fingerprint, R.fingerprint === R2.fingerprint ? 'wiederholbar' : R.fingerprint + ' / ' + R2.fingerprint);
console.log('(' + ((Date.now() - t0) / 1000).toFixed(1) + ' s; je Teil: ' + PARTS.map((p) => p + ' ' + time[p]).join(', ') + ')');
rep.finish();
}
