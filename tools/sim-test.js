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

  if (!__onlyBench) {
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
    const sledders = new Set(); let late = false; o.sledLate = 0; o.maxRuns = 0; o.wanderRuns = 0; o.sawUp = false; o.sawDown = false;
    const d0 = V.history.length;
    while (V.history.length === d0) {
      step(V, 0.25);
      for (const g of V.skiers) if (g.type === 'sled') { sledders.add(g); if (g.st === 'sled') { if (g.dir > 0) o.sawDown = true; else o.sawUp = true; } }
      const w = V.byId.get(o.wanderId); if (w) o.wanderRuns = Math.max(o.wanderRuns, w.runsToday);
      if (!late && V.time >= LIFT_CLOSE + 90) { late = true; o.sledLate = V.skiers.filter((g) => g.st === 'sled').length; }
    }
    for (const g of sledders) o.maxRuns = Math.max(o.maxRuns, g.runs);
    const T = V.history[V.history.length - 1].T;
    o.rodler = T.rodler || 0; o.income = T.schlitten || 0; o.stranded = T.stranded; o.sledders = sledders.size;
    o.bad = Object.keys(T).filter((k) => typeof T[k] === 'number' && !isFinite(T[k]));
    return o;
  };
  R.ext = { winter: extDay('winter'), summer: extDay('summer') };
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

  // 4) alter Spielstand: Felder, die erst später dazukamen, fehlen
  const o = JSON.parse(rt.text);
  const dropped = ['tgen', 'planted', 'prices', 'wq', 'history', 'seasonLog', 'goalsDone', 'log', 'eventsHeld', 'eventCool', 'nextEvent', 'tutorial', 'water', 'village', 'reputation', 'snowTab', 'prestige', 'seals', 'tasks', 'rival', 'trend', 'warm'];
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
  R.pylon.real = liftGaps(Gs, made);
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
{
  const P = R.pylon, gapTxt = (g) => g.nBad ? g.nBad + ' von ' + g.n + ' im Boden oder Dach: ' + JSON.stringify(g.bad) : g.n + ' Lifte frei, ' + g.pylons + ' Stützen';
  check('Liftstützen: im Vorführgebiet hängt nichts im Gelände', P.demo.nBad === 0, gapTxt(P.demo));
  check('Liftstützen: zufällige Lifte auf ' + MAP_WATER + ' frei über Gelände und Dächern', P.real.n >= 100 && P.real.nBad === 0, gapTxt(P.real));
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
check('Alter Spielstand ohne neuere Felder lädt', R.old.ok, R.old.ok ? 'Bewertung ' + R.old.reputation + ', Dorf ' + (R.old.village ? 'da' : 'fehlt') : R.old.err.split('\n').slice(0, 4).join(' | '));
if (R.old.ok) check('Alter Spielstand läuft weiter', R.old.run.days === 1 && R.old.run.badNumbers.length === 0 && R.old.run.guests[0] > 0, 'Gäste ' + R.old.run.guests.join(', ') + ', Zahlen: ' + list(R.old.run.badNumbers));
check('Echtes Gebiet (' + MAP + ') mit Zubringer', R.real.map === MAP && R.real.feeders > 0, R.real.lifts + ' Lifte, davon ' + R.real.feeders + ' Zubringer');
check('Echtes Gebiet: Speichern und Laden', R.real.same, R.real.same ? 'gleich' : R.real.diff);
check('Echtes Gebiet: ein Tag läuft', R.real.run.days === 1 && R.real.run.badNumbers.length === 0, 'Zahlen: ' + list(R.real.run.badNumbers));
check('Neues Spiel: nur Tage vergehen – gilt als unberührt (wird nicht gespeichert)', R.sig.days, R.sig.days ? '2 Tage ohne Bauen' : 'Fingerabdruck hat sich ohne Bauen geändert');
check('Neues Spiel: Bauen und Grundstückskauf gelten als gebaut', R.sig.built && R.sig.bought, 'Hütte ' + R.sig.built + ', Grundstück ' + R.sig.bought);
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
check('Freischaltung: Zeitmessung ab Winter 2, Bike-Trail ab Sommer 2, Rodelbahn und Gaudi-Alm ab Winter 3', isLock(lk.y2w[0]) && isLock(lk.y2w[1]) && !isLock(lk.y2w[2]) && !isLock(lk.y2s[0]) && !isLock(lk.y3[0]) && lk.fresh2s.join() === 'Bike-Trail' && lk.fresh3w.join() === 'Gaudi-Alm,Rodelbahn', 'neu im Sommer 2: ' + list(lk.fresh2s) + ', neu im Winter 3: ' + list(lk.fresh3w));
check('Rodelbahn: gebaut, Rodler kommen und zahlen', ew.sled > 300 && ew.rodler > 0 && ew.income > 0 && ew.sledders > 0, ew.sled + ' m, ' + ew.rodler + ' Rodler (' + ew.sledders + ' Gruppen), ' + ew.income + ' €');
check('Rodelbahn: zu Fuß hinauf, mit dem Schlitten hinunter', ew.sawUp && ew.sawDown && ew.maxRuns >= 1, 'bis zu ' + ew.maxRuns + ' Abfahrten');
check('Rodelbahn: 90 min nach Liftschluss leer, niemand gestrandet', ew.sledLate === 0 && ew.stranded === 0 && ew.bad.length === 0, ew.sledLate + ' noch unterwegs, ' + ew.stranded + ' geborgen');
check('Rodelbahn: im Sommer zu, keine Rodler', es.planSled === 0 && es.rodler === 0, es.rodler + ' Rodler im Sommer');
check('Wanderweg: gebaut und im Sommer begangen', es.wander > 200 && es.wanderRuns > 0, es.wander + ' m, ' + es.wanderRuns + ' Wanderer');
check('Wanderweg: im Winter zu, niemand strandet', ew.wanderRuns === 0 && es.stranded === 0 && es.bad.length === 0, 'Winter ' + ew.wanderRuns + ' Wanderer, Sommer ' + es.stranded + ' geborgen');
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
check('Gleicher Zufall, gleiches Ergebnis', R.fingerprint === R2.fingerprint, R.fingerprint === R2.fingerprint ? 'wiederholbar' : R.fingerprint + ' / ' + R2.fingerprint);
console.log('(' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
rep.finish();
