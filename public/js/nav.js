'use strict';
// Wegenetz für Gäste: Knoten = Wegpunkte (alle 10 m) und Lift-Ausstiege

const PREF = [
  [0, 1, 0.08, 0.01],  // Anfänger
  [0, 0.7, 1, 0.22],   // Fortgeschrittene
  [0, 0.3, 0.8, 1],    // Profis
];

class MinHeap {
  constructor() { this.a = []; }
  push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
  get size() { return this.a.length; }
}

// Heimweg: Aufschlag für eine Kante auf eine Piste, die für das Können (0–2) zu schwer ist – eine Stufe zu schwer
// zählt wie die 2,5-fache Strecke, zwei Stufen wie die 6-fache. So nehmen Anfänger lieber den Umweg oder die Kabinenbahn
function homePenalty(G, skill, e) {
  if (e.k === 2) return 1;
  const p = G.byId.get(e.id);
  if (!p || p.type !== 'piste') return 1;
  const over = p.diff - 1 - skill;
  return over >= 2 ? 6 : over === 1 ? 2.5 : 1;
}
// Bahnen mit Kabinen fahren auch talwärts
function canRideDown(l) { const g = LIFTS[l.type].group; return g === 'kabine' || g === 'pendel'; }
// Auf welchen Wegen ist wer unterwegs?
const NAV_MODES = { ski: ['piste'], hike: ['piste', 'trail', 'wander'], bike: ['trail', 'piste'] };
// Länge des Weges von jedem Knoten zum nächsten Ziel (src: 1 = Ziel), über die umgekehrten Kanten rev, die ok erlaubt.
// who (optional): je Knoten das Ziel, zu dem dieser Weg führt (-1 = keins)
function wayTo(rev, src, ok, who) {
  const N = rev.length, d = new Float64Array(N).fill(Infinity), h = new MinHeap();
  if (who) who.fill(-1);
  for (let i = 0; i < N; i++) if (src[i]) { d[i] = 0; if (who) who[i] = i; h.push(0, i); }
  while (h.size) {
    const [dv, t] = h.pop();
    if (dv > d[t]) continue;
    for (const r of rev[t]) {
      if (!ok(r)) continue;
      const nd = dv + r.len;
      if (nd < d[r.from]) { d[r.from] = nd; if (who) who[r.from] = who[t]; h.push(nd, r.from); }
    }
  }
  return d;
}
function buildNav(G) {
  felsSync(G); // abgerissene Wege: Fels kommt wieder hervor
  const REAL = G;
  const nodes = []; // {x, z, y, p, k, lift, valley}
  const pathBase = new Map();
  const navPaths = G.paths.filter((p) => p.type !== 'rodel' && p.type !== 'loipe' && p.type !== 'schlitten'); // Rodelbahnen und Loipe sind eigene Wege
  for (const p of navPaths) {
    pathBase.set(p.id, nodes.length);
    p.pts.forEach((pt, k) => nodes.push({ x: pt.x, z: pt.z, y: pt.y, p, k, valley: inValley(G, pt.x, pt.z) }));
  }
  const liftTop = new Map();
  const allLifts = G.lifts;
  for (const b of G.buildings) { b._air = null; b._cows = null; } // Flugbahnen (sim.js airPos): Landewiese neu suchen, Längen neu messen; Weideplätze der Almkühe (S3.cowSpots) neu suchen
  G = { ...G, lifts: G.lifts.filter((l) => !l.build), buildings: G.buildings.filter((b) => !b.build) };
  for (const l of G.lifts) {
    liftTop.set(l.id, nodes.length);
    const x = l.b.x + l.g.dx * 12, z = l.b.z + l.g.dz * 12;
    nodes.push({ x, z, y: th(G, x, z), lift: l, valley: inValley(G, l.b.x, l.b.z) });
  }
  const N = nodes.length;
  const out = Array.from({ length: N }, () => []);
  const add = (from, e) => { const arr = out[from]; if (!arr.some((o) => o.to === e.to && o.k === e.k && o.id === e.id)) arr.push(e); };
  // Raster
  const CS = 40, grid = new Map();
  const key = (i, j) => i * 100000 + j;
  nodes.forEach((n, i) => { if (n.lift) return; const k = key(Math.floor(n.x / CS), Math.floor(n.z / CS)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const near = (x, z, r, fn) => {
    const i0 = Math.floor((x - r) / CS), i1 = Math.floor((x + r) / CS), j0 = Math.floor((z - r) / CS), j1 = Math.floor((z + r) / CS);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const q of grid.get(key(i, j)) || []) {
      const d = Math.hypot(nodes[q].x - x, nodes[q].z - z);
      if (d <= r) fn(q, d);
    }
  };
  const liftEdge = (from, l) => {
    const n = nodes[from];
    add(from, { to: liftTop.get(l.id), k: 2, id: l.id, at: { x: l.a.x, z: l.a.z }, len: l.g.len * 1.3 + Math.hypot(n.x - l.a.x, n.z - l.a.z) * 2 });
  };

  for (const p of navPaths) {
    const b = pathBase.get(p.id), L = p.pts.length;
    // Skitourenrouten werden bergauf begangen (gespeichert sind alle Wege von oben nach unten)
    if (p.type === 'tour') for (let k = 0; k < L - 1; k++) add(b + k + 1, { to: b + k, k: 0, id: p.id, up: true, len: Math.hypot(p.pts[k + 1].x - p.pts[k].x, p.pts[k + 1].z - p.pts[k].z) });
    else for (let k = 0; k < L - 1; k++) add(b + k, { to: b + k + 1, k: 0, id: p.id, len: Math.hypot(p.pts[k + 1].x - p.pts[k].x, p.pts[k + 1].z - p.pts[k].z) });
    for (let k = 0; k < L; k++) {
      const end = k === L - 1 || (p.type === 'tour' && k === 0);
      if (!end && k % 2) continue;
      const from = b + k, n = nodes[from];
      const best = new Map();
      const R = end ? p.width / 2 + 40 : p.width / 2 + 35;
      near(n.x, n.z, R, (q, d) => {
        const m = nodes[q];
        if (m.p === p || m.k >= m.p.pts.length - 1) return;
        const lim = end ? m.p.width / 2 + p.width / 2 + 30 : (m.p.width + p.width) / 2 * 0.75 + 4;
        if (d > lim || m.y > n.y + 3) return;
        const cur = best.get(m.p.id);
        if (!cur || d < cur[1]) best.set(m.p.id, [q, d]);
      });
      for (const [id, [q, d]] of best) add(from, { to: q, k: 1, id, len: d + 1 });
      for (const l of G.lifts) {
        const d = Math.hypot(l.a.x - n.x, l.a.z - n.z);
        if (d <= p.width / 2 + (end ? 60 : 22)) liftEdge(from, l);
      }
    }
  }
  for (const l of G.lifts) {
    const from = liftTop.get(l.id), n = nodes[from];
    const best = new Map();
    near(n.x, n.z, 70, (q, d) => {
      const m = nodes[q];
      if (m.k >= m.p.pts.length - 1 || m.y > n.y + 6) return;
      const cur = best.get(m.p.id);
      if (!cur || d + m.k * 0.5 < cur[1]) best.set(m.p.id, [q, d + m.k * 0.5]);
    });
    for (const [id, [q, d]] of best) add(from, { to: q, k: 1, id, len: d + 1 });
    for (const o of G.lifts) if (o !== l && Math.hypot(o.a.x - n.x, o.a.z - n.z) < 70) liftEdge(from, o);
  }
  // Im Tal läuft man zu jedem Tallift
  const valleyLifts = G.lifts.filter((l) => liftValley(G, l));
  for (const n of nodes) if (!n.valley && valleyLifts.some((l) => Math.hypot(l.a.x - n.x, l.a.z - n.z) < 110)) n.valley = true;
  // echte Karten: Täler sind lang – nur zu Talstationen in Gehweite (Skibus nicht simuliert)
  const walkMax = CURMAP ? 1500 : Infinity;
  nodes.forEach((n, i) => { if (n.valley && (n.lift || n.k === n.p.pts.length - 1 || n.k % 3 === 0)) for (const l of valleyLifts) if (Math.hypot(l.a.x - n.x, l.a.z - n.z) < walkMax) liftEdge(i, l); });

  // Talfahrt: Kabinen- und Pendelbahnen ins Tal nehmen Gäste auch abwärts mit (Bergstation und Punkte in der Nähe)
  // Lifte mit Mittelstation: obere Abschnitte fahren zur Mittelstation, von dort weiter talwärts
  const downAt = new Map(), doneDown = new Set();
  const setDown = (l, cost) => {
    const top = liftTop.get(l.id);
    if (top !== undefined && (!downAt.has(top) || downAt.get(top).cost > cost)) downAt.set(top, { l, cost });
    near(l.b.x, l.b.z, 70, (q) => { const o = downAt.get(q); if (!o || o.cost > cost) downAt.set(q, { l, cost }); });
    doneDown.add(l.id);
  };
  for (const l of valleyLifts) if (canRideDown(l)) setDown(l, l.g.len * 1.3);
  for (let it = 0; it < 4; it++) {
    let changed = false;
    for (const l of G.lifts) {
      if (doneDown.has(l.id) || !canRideDown(l)) continue;
      let base = Infinity;
      for (const [q, o] of downAt) if (Math.hypot(nodes[q].x - l.a.x, nodes[q].z - l.a.z) < 70) base = Math.min(base, o.cost);
      if (isFinite(base)) { setDown(l, base + l.g.len * 1.3); changed = true; }
    }
    if (!changed) break;
  }

  // Entfernungen ins Tal: je nach Wegtypen und mit/ohne Lift
  const rev = Array.from({ length: N }, () => []);
  for (let i = 0; i < N; i++) for (const e of out[i]) rev[e.to].push({ from: i, len: e.len, k: e.k, id: e.id });
  const okType = (types, e) => { if (e.k === 2) return true; const p = G.byId.get(e.id); return p && types.includes(p.type); };
  // pen: Aufschlag je Kante (z. B. für Pisten, die für das Können zu schwer sind)
  const run = (types, useLifts, pen) => {
    const d = new Float64Array(N).fill(Infinity), h = new MinHeap();
    nodes.forEach((n, i) => { const v = n.valley ? 0 : downAt.has(i) ? downAt.get(i).cost : Infinity; if (isFinite(v)) { d[i] = v; h.push(v, i); } });
    while (h.size) {
      const [dv, t] = h.pop();
      if (dv > d[t]) continue;
      for (const r of rev[t]) {
        if (!useLifts && r.k === 2) continue;
        if (!okType(types, r)) continue;
        const nd = dv + (pen ? r.len * pen(r) : r.len);
        if (nd < d[r.from]) { d[r.from] = nd; h.push(nd, r.from); }
      }
    }
    return d;
  };
  const modes = NAV_MODES;
  const dist = {}, distDown = {};
  for (const m in modes) { dist[m] = run(modes[m], true); distDown[m] = run(modes[m], false); }
  // Heimweg der Skifahrer je Können: zu schwere Pisten zählen als Umweg (Profis: wie oben, ohne Aufschlag)
  const skiDist = [], skiDistDown = [];
  for (let sk = 0; sk < 3; sk++) {
    const pen = (e) => homePenalty(G, sk, e);
    skiDist.push(sk === 2 ? dist.ski : run(modes.ski, true, pen)); skiDistDown.push(sk === 2 ? distDown.ski : run(modes.ski, false, pen));
  }

  // Gastronomie in Reichweite: Gäste kehren nur ein, wenn sie an einem Wegpunkt in dieser Nähe vorbeikommen
  const nearB = Array.from({ length: N }, () => null), reachB = new Set(), food = new Uint8Array(N);
  for (const b of G.buildings) {
    const def = BUILDINGS[b.type];
    if (!hasReach(b.type)) continue;
    const r = buildingReach(b);
    nodes.forEach((n, i) => {
      if (Math.abs(n.x - b.x) < r && Math.abs(n.z - b.z) < r && Math.hypot(n.x - b.x, n.z - b.z) < r) {
        (nearB[i] || (nearB[i] = [])).push(b.id); reachB.add(b.id);
        if (def.cat === 'gastro' && !def.apres && !b.build && !bShut(G, b)) food[i] = 1;
      }
    });
  }
  // Weg zur nächsten Hütte (je Fortbewegung, mit Liften): hungrige Gäste steuern danach (decide)
  const foodDist = {};
  for (const m in modes) foodDist[m] = wayTo(rev, food, (r) => okType(modes[m], r));
  // Après-Ski-Bars im Tal: Gäste gehen nach dem Skifahren zu Fuß hinüber (tryValleyBar) – erreichbar, wenn ein
  // Wegpunkt im Tal (Pistenende, Talstation) höchstens VALLEY_BAR m entfernt ist
  for (const b of G.buildings) if (BUILDINGS[b.type].apres && !reachB.has(b.id) && valleyBarOk(G, b.x, b.z, nodes)) reachB.add(b.id);
  // Weg zur nächsten Après-Ski-Bar ohne Lifte (abends auf dem Heimweg): Gäste mit Lust auf Après-Ski folgen ihm (decide)
  const apresDown = {};
  const bar = new Uint8Array(N);
  nearB.forEach((l, i) => { if (l && l.some((id) => { const b = G.byId.get(id); return b && !b.build && BUILDINGS[b.type].apres; })) bar[i] = 1; });
  for (const m in modes) apresDown[m] = wayTo(rev, bar, (r) => r.k !== 2 && okType(modes[m], r));
  // Licht
  const lamps = G.buildings.filter((b) => b.type === 'flutlicht');
  const litAt = (x, z) => lamps.some((b) => Math.hypot(b.x - x, b.z - z) <= bDef(b).radius);
  const lit = new Uint8Array(N);
  nodes.forEach((n, i) => { lit[i] = litAt(n.x, n.z) ? 1 : 0; });
  let nightLifts = 0;
  for (const l of allLifts) { l.night = !l.build && litAt(l.a.x, l.a.z) && litAt(l.b.x, l.b.z); if (l.night) nightLifts++; }
  for (const p of navPaths) { let c = 0; const b = pathBase.get(p.id); for (let k = 0; k < p.pts.length; k++) c += lit[b + k]; p.night = c >= p.pts.length * 0.6; }

  // Was erwartet einen oben am Lift?
  for (const l of G.lifts) {
    const from = liftTop.get(l.id);
    const pref = [0.05, 0.05, 0.05];
    let any = false;
    for (const e of out[from]) {
      // ein Wanderweg allein ist nur an sommertauglichen Bahnen ein Weg hinunter
      if (e.k !== 2 && !LIFTS[l.type].summer && (G.byId.get(e.id) || {}).type === 'wander') continue;
      any = true;
      if (e.k === 2) { for (let s = 0; s < 3; s++) pref[s] = Math.max(pref[s], 0.5); continue; }
      const p = G.byId.get(e.id);
      if (!p || p.type === 'wander') continue;
      for (let s = 0; s < 3; s++) pref[s] = Math.max(pref[s], p.type === 'piste' ? PREF[s][p.diff] : 0.6);
    }
    // Wanderern und Bikern ist die Pistenfarbe egal: ihnen reicht ein Weg hinunter (Biker am liebsten ein Trail)
    const foot = { hike: 0.05, bike: 0.05 };
    for (const e of out[from]) {
      const p = e.k === 2 ? null : G.byId.get(e.id);
      if (e.k !== 2 && !p) continue;
      foot.hike = Math.max(foot.hike, !p ? 0.5 : p.type === 'wander' ? 1.5 : 1);
      if (!p || p.type !== 'wander') foot.bike = Math.max(foot.bike, !p ? 0.5 : p.type === 'trail' ? 1 : 0.6);
    }
    l.topPref = pref; l.topPrefFoot = foot; l.deadEnd = !any;
    l.noReturn = !isFinite(dist.ski[from]) && !isFinite(dist.hike[from]);
  }
  // Freeride-Varianten ab Bergstationen und Gipfeln der Tourenrouten
  const free = new Map();
  const starts = G.lifts.map((l) => liftTop.get(l.id));
  for (const p of navPaths) if (p.type === 'tour') starts.push(pathBase.get(p.id));
  for (const st of starts) {
    const lines = [];
    for (const side of [-1, 1]) {
      const L = traceFreeride(G, nodes, near, st, side, dist.ski);
      if (L && !lines.some((o) => o.end === L.end && Math.abs(o.len - L.len) < 80)) lines.push(L);
    }
    if (lines.length) free.set(st, lines);
  }
  for (const p of navPaths) {
    const b = pathBase.get(p.id), last = b + p.pts.length - 1;
    if (p.type === 'tour') p.deadEnd = !nodes[last].valley || (!out[b].some((e) => e.k === 1 && G.byId.get(e.id) && G.byId.get(e.id).type === 'piste') && !free.has(b));
    // keine Sackgasse: der Weg geht weiter, endet im Tal oder an einer Bergstation, deren Bahn Gäste talwärts mitnimmt
    // (ein Wanderweg hilft nur Wanderern weiter, nicht Skifahrern oder Bikern)
    else p.deadEnd = !out[last].some((e) => e.k === 2 || p.type === 'wander' || (G.byId.get(e.id) || {}).type !== 'wander') && !nodes[last].valley && !downAt.has(last);
  }
  // Zeitmessanlagen: Pisten mit Rennstrecke (Gäste freuen sich über ihre Zeit)
  const timers = G.buildings.filter((b) => b.type === 'zeitmessung');
  for (const p of navPaths) p.timing = p.type === 'piste' && timers.some((b) => distToPath(p, b.x, b.z)[0] < p.width / 2 + 6);
  REAL.nightLifts = nightLifts;
  REAL.nav = { nodes, out, dist, distDown, skiDist, skiDistDown, nearB, reachB, foodDist, apresDown, rev, lit, pathBase, liftTop, valleyLifts, free, downAt };
}

// Reichweite eines Gastrobetriebs (auch Spielplatz, Aussicht) bis zum nächsten Wegpunkt: dreimal (halbe Gebäudegröße plus 45 m)
// Zip-Line (Reichweite um die Startplattform) und Gleitschirm-Startplatz ebenso: Wanderer steigen nur ein, wenn sie vorbeikommen
function hasReach(type) { const d = BUILDINGS[type]; return d.cat === 'gastro' || type === 'spielplatz' || type === 'aussicht' || !!d.zip || !!d.fly; }
function buildingReach(b) { const d = bDef(b); return 3 * (Math.max(d.w, d.d) / 2 + 45); }
// Bar im Tal, zu der Gäste nach dem Skifahren zu Fuß gehen: ein Wegpunkt im Tal höchstens VALLEY_BAR m entfernt
function valleyBarOk(G, x, z, nodes) {
  return inValley(G, x, z) && nodes.some((n) => n.valley && Math.abs(n.x - x) < VALLEY_BAR && Math.abs(n.z - z) < VALLEY_BAR && Math.hypot(n.x - x, n.z - z) < VALLEY_BAR);
}
// Kommt hier überhaupt ein Gast vorbei? (für Bauplanung: Punkt x/z mit der Reichweite eines Gebäudetyps)
function spotOnRoute(G, type, x, z) {
  const nav = G.nav; if (!nav) return true;
  if (BUILDINGS[type].apres && valleyBarOk(G, x, z, nav.nodes)) return true;
  const r = buildingReach({ type });
  return nav.nodes.some((n) => Math.abs(n.x - x) < r && Math.abs(n.z - z) < r && Math.hypot(n.x - x, n.z - z) < r);
}
// Gastrobetrieb an einer Strecke, an der Gäste vorbeikommen? (vor dem ersten Wegenetz: ja)
function gastroReachable(G, b) { return !G.nav || !G.nav.reachB || G.nav.reachB.has(b.id); }

// ---------- Abdeckung der Gastronomie (Ansicht „Gastronomie“, Bauvorschau, Übersicht) – nur Anzeige ----------
// Je Wegpunkt eine Stufe: 0 freier Tisch in der Nähe, 1 weiter Weg dorthin, 2 Hütte in der Nähe, aber mittags voll,
// 3 fehlt (sehr weit oder gar kein Weg). Grenzen in Metern Weg samt Liftfahrt, gemessen mit unbegrenzt vielen Tischen in
// sieben Fällen (Vorführ- und Benchmark-Gebiet, Winter und Sommer, unterschiedlich viele Hütten): Von den Gästen, die essen
// wollten, wurden bis 1000 m 91 % rechtzeitig satt, bis 3000 m 79 %, darüber 21 %.
const FOOD_NEAR = 1000, FOOD_FAR = 3000;
// Wer sucht auf diesem Weg etwas zu essen? (null: Weg zählt nicht, z. B. Rodelbahn, Loipe, Tour, gerade nicht in Betrieb)
function foodMode(G, p) {
  if (!p.open) return null;
  if (isWinter(G)) return p.type === 'piste' ? 'ski' : null;
  return p.type === 'trail' ? 'bike' : p.type === 'wander' || p.type === 'piste' ? 'hike' : null;
}
// Betriebe, die Hungrige versorgen: Hütten ohne Après-Ski-Bars, die in dieser Saison offen sind – auch Baustellen (sie
// zählen schon als frei, damit man beim Weiterbauen sieht, was noch fehlt)
function foodHuts(G, skip) { return G.buildings.filter((b) => b !== skip && BUILDINGS[b.type].cat === 'gastro' && !BUILDINGS[b.type].apres && !bShut(G, b)); }
// skip: Betrieb weglassen (wird gerade versetzt). Ergebnis bis zur nächsten Änderung gemerkt (G._food, mit skip G._foodSkip)
function foodCover(G, skip) {
  const nav = G.nav; if (!nav) return null;
  const huts = foodHuts(G, skip), load = huts.map((b) => gastroLoad(G, b));
  const key = [skip ? skip.id : 0, G.season, huts.map((b, i) => b.id + (load[i].full ? 'v' : 'f') + Math.round(b.x) + ',' + Math.round(b.z) + (b.level || 1)).join(), G.paths.map((p) => (p.open ? 1 : 0)).join(''), G.lifts.map((l) => (l.open ? 1 : 0)).join('')].join('|');
  const slot = skip ? '_foodSkip' : '_food';
  if (G[slot] && G[slot].nav === nav && G[slot].key === key) return G[slot];
  const N = nav.nodes.length, all = new Uint8Array(N), free = new Uint8Array(N), hutAt = new Int32Array(N).fill(-1), hutD = new Float64Array(N).fill(Infinity);
  huts.forEach((b, h) => {
    const r = buildingReach(b);
    nav.nodes.forEach((n, i) => {
      const d = foodHit(n, b.x, b.z, r); if (d < 0) return;
      all[i] = 1; if (!load[h].full) free[i] = 1;
      if (d < hutD[i]) { hutD[i] = d; hutAt[i] = h; }
    });
  });
  const C = { nav, key, huts, load, hutAt, A: {}, F: {}, who: {}, ok: {}, paths: [] };
  for (const p of G.paths) {
    const m = foodMode(G, p), base = nav.pathBase.get(p.id);
    if (!m || base === undefined) continue;
    if (!C.A[m]) {
      C.ok[m] = foodOk(G, m); C.who[m] = new Int32Array(N);
      C.A[m] = wayTo(nav.rev, all, C.ok[m], C.who[m]); C.F[m] = wayTo(nav.rev, free, C.ok[m]);
    }
    const cls = new Uint8Array(p.pts.length);
    for (let k = 0; k < cls.length; k++) cls[k] = foodClass(C.A[m][base + k], C.F[m][base + k]);
    C.paths.push({ p, m, base, cls });
  }
  C.len = foodLen(C.paths);
  return (G[slot] = C);
}
// Abstand eines Wegpunkts zu x/z, -1 = außerhalb der Reichweite r
function foodHit(n, x, z, r) { if (Math.abs(n.x - x) >= r || Math.abs(n.z - z) >= r) return -1; const d = Math.hypot(n.x - x, n.z - z); return d < r ? d : -1; }
function foodClass(a, f) { return f <= FOOD_NEAR ? 0 : a <= FOOD_NEAR ? 2 : f <= FOOD_FAR ? 1 : 3; }
// Kanten, die jemand auf Hüttensuche nehmen kann: passender Weg, offener Lift der Saison
function foodOk(G, m) {
  const can = new Map();
  for (const p of G.paths) can.set(p.id, p.open && NAV_MODES[m].includes(p.type));
  for (const l of G.lifts) can.set(l.id, !l.build && l.open && liftSeasonOk(G, l));
  return (r) => can.get(r.id) === true;
}
// Meter je Stufe
function foodLen(paths) {
  const L = [0, 0, 0, 0];
  for (const { p, cls } of paths) for (let k = 1; k < cls.length; k++) L[cls[k]] += Math.hypot(p.pts[k].x - p.pts[k - 1].x, p.pts[k].z - p.pts[k - 1].z);
  return L;
}
// Versetzen: Vorschau am alten Platz als Vergleich. Der Betrieb zählt hier wie dort als frei, sonst sähe bei einem vollen
// schon das Stehenlassen wie ein Gewinn aus
function oldPlace(G, C, skip) { return C.old || (C.old = foodPreview(G, skip.type, skip.x, skip.z, skip, true)); }
// Vorschau: Was bringt ein neuer Betrieb (type) an x/z? paths wie in foodCover, gain = Meter, die dadurch gut versorgt sind
// (beim Versetzen von skip gegenüber dem alten Platz, kann auch negativ sein),
// relief = volle Betriebe, denen er Gäste abnimmt (für mindestens ein Viertel ihrer Gäste-Wege liegt er etwa gleich nah)
function foodPreview(G, type, x, z, skip, old) {
  const C = foodCover(G, skip); if (!C) return null;
  const nav = G.nav, N = nav.nodes.length, src = new Uint8Array(N), r = buildingReach({ type });
  let hit = false;
  nav.nodes.forEach((n, i) => { if (foodHit(n, x, z, r) >= 0) { src[i] = 1; hit = true; } });
  if (!hit) return { paths: C.paths, len: C.len, gain: skip && !old ? C.len[0] - oldPlace(G, C, skip).len[0] : 0, relief: [], base: C, off: true };
  const X = {}, near = C.huts.map(() => [0, 0]);
  const paths = C.paths.map(({ p, m, base, cls }) => {
    if (!X[m]) X[m] = wayTo(nav.rev, src, C.ok[m]);
    const A = C.A[m], F = C.F[m], W = C.who[m], D = X[m], c2 = new Uint8Array(cls.length);
    for (let k = 0; k < cls.length; k++) {
      const i = base + k, d = D[i];
      c2[k] = foodClass(Math.min(A[i], d), Math.min(F[i], d));
      const h = W[i] >= 0 && A[i] <= FOOD_FAR ? C.hutAt[W[i]] : -1;
      if (h >= 0) { near[h][0]++; if (d <= A[i] + 200) near[h][1]++; }
    }
    return { p, m, base, cls: c2 };
  });
  const len = foodLen(paths), relief = C.huts.filter((b, h) => C.load[h].full && near[h][0] && near[h][1] >= near[h][0] / 4), res = { paths, len, gain: len[0] - C.len[0], relief, base: C, off: false };
  if (skip && !old) { const o = oldPlace(G, C, skip); res.gain = len[0] - o.len[0]; res.relief = relief.filter((b) => !o.relief.includes(b)); }
  return res;
}

// Abfahrt im freien Gelände: der Falllinie folgen, Pisten ausweichen, bis eine Piste oder das Tal erreicht ist
function traceFreeride(G, nodes, near, st, side, dSki) {
  const n0 = nodes[st];
  if (!n0) return null;
  let x = n0.x, z = n0.z, dx = 0, dz = 0, len = 0, end = -1, valley = false;
  const y0 = th(G, x, z), pts = [{ x, z }];
  for (let i = 0; i < 400; i++) {
    const [gx, gz] = tgrad(G, x, z), gl = Math.hypot(gx, gz);
    if (gl < 0.05) break;
    let fx = -gx / gl, fz = -gz / gl;
    const b = side * 0.55 * Math.max(0, 1 - i / 35), c = Math.cos(b), s = Math.sin(b);
    [fx, fz] = [fx * c - fz * s, fx * s + fz * c];
    const y = th(G, x, z), drop = y0 - y;
    let bestQ = -1, bestD = 1e9, ax = 0, az = 0;
    near(x, z, 60, (q, d) => {
      const m = nodes[q];
      if (!m.p || m.p.type !== 'piste') return;
      const w = m.p.width / 2;
      if (d < w + 28 && i > 3) { const k = (w + 28 - d) / (w + 28); ax += (x - m.x) / (d || 1) * k; az += (z - m.z) / (d || 1) * k; }
      if (d < w + 10 && m.y <= y + 2 && isFinite(dSki[q]) && d < bestD) { bestD = d; bestQ = q; }
    });
    if (drop >= 120 && bestQ >= 0) { end = bestQ; break; }
    fx += ax * 1.2; fz += az * 1.2;
    const fl = Math.hypot(fx, fz) || 1;
    dx = i ? dx * 0.6 + fx / fl * 0.4 : fx / fl; dz = i ? dz * 0.6 + fz / fl * 0.4 : fz / fl;
    const dl = Math.hypot(dx, dz) || 1;
    x += dx / dl * 10; z += dz / dl * 10; len += 10;
    if (!inPlay(x, z) || !isOwned(G, x, z) || waterBlocksPath(x, z) || inVillage(x, z) || th(G, x, z) > y + 3) return null;
    pts.push({ x, z });
    if (inValley(G, x, z) && drop >= 120) {
      valley = true;
      let bd = 140; near(x, z, 140, (q, d) => { if (nodes[q].valley && d < bd) { bd = d; end = q; } });
      break;
    }
  }
  const drop = y0 - th(G, x, z);
  if ((end < 0 && !valley) || drop < 120 || len < 200) return null;
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
  return { pts, cum, len: cum[cum.length - 1], drop, end, start: st, used: 0 };
}
