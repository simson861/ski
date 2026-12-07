'use strict';
// Wegenetz für die Skifahrer: Pisten, Verbindungen, Lifte

const PREF = [
  [0, 1, 0.1, 0.01],   // Anfänger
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

function buildNav(G) {
  const out = new Array(N * N).fill(null);
  const add = (from, e) => {
    const arr = out[from] || (out[from] = []);
    if (arr.some((o) => o.to === e.to && o.k === e.k && o.id === e.id)) return;
    arr.push(e);
  };
  const dist2 = (a, b) => Math.hypot(tCX(a) - tCX(b), tCY(a) - tCY(b));
  const pisteTiles = new Map();
  for (const p of G.pistes) {
    p.center.forEach((t, k) => { if (!pisteTiles.has(t)) pisteTiles.set(t, []); pisteTiles.get(t).push({ p, k }); });
  }
  const liftAt = new Map();
  for (const l of G.lifts) { if (!liftAt.has(l.a)) liftAt.set(l.a, []); liftAt.get(l.a).push(l); }
  const liftEdge = (from, l) => add(from, { to: l.b, k: 2, id: l.id, at: l.a, len: dist2(l.a, l.b) * 1.4 + dist2(from, l.a) });

  const around = (from, r, fn) => {
    const fx = from % N, fy = Math.floor(from / N);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = fx + dx, y = fy + dy;
      if (inMap(x, y)) fn(idx(x, y));
    }
  };
  const linkTo = (from, r, selfId) => {
    const hf = tH(G, from);
    around(from, r, (t) => {
      for (const { p, k } of pisteTiles.get(t) || []) {
        if (p.id === selfId || k >= p.center.length - 1) continue;
        if (tH(G, t) > hf + 6) continue;
        if (t === from) continue;
        add(from, { to: t, k: 1, id: p.id, len: dist2(from, t) });
      }
      for (const l of liftAt.get(t) || []) liftEdge(from, l);
    });
  };

  for (const p of G.pistes) {
    const c = p.center;
    for (let k = 0; k < c.length - 1; k++) add(c[k], { to: c[k + 1], k: 0, id: p.id, len: dist2(c[k], c[k + 1]) });
    // Abzweigungen und Lifte direkt neben der Piste
    for (let k = 0; k < c.length; k++) {
      const t = c[k];
      around(t, 1, (n) => {
        for (const l of liftAt.get(n) || []) liftEdge(t, l);
        if (k < c.length - 1) {
          for (const o of pisteTiles.get(n) || []) {
            if (o.p.id === p.id || o.k >= o.p.center.length - 1 || n === t) continue;
            if (tH(G, n) > tH(G, t) + 3) continue;
            add(t, { to: n, k: 1, id: o.p.id, len: dist2(t, n) });
          }
        }
      });
    }
    linkTo(c[c.length - 1], 2, p.id);
  }
  for (const l of G.lifts) linkTo(l.b, 2, null);

  // Im Tal kann man zu jedem Tallift laufen
  const valleyLifts = G.lifts.filter((l) => G.vflag[l.a] >= 1);
  for (let t = 0; t < N * N; t++) {
    if (G.vflag[t] < 1) continue;
    if (!(G.pisteCenter[t] || G.lifts.some((l) => l.b === t))) continue;
    for (const l of valleyLifts) liftEdge(t, l);
  }

  // Entfernungen ins Tal (rückwärts)
  const rev = new Array(N * N).fill(null);
  for (let t = 0; t < N * N; t++) {
    for (const e of out[t] || []) (rev[e.to] || (rev[e.to] = [])).push({ from: t, len: e.len, k: e.k });
  }
  const run = (useLifts) => {
    const d = new Float64Array(N * N).fill(Infinity);
    const h = new MinHeap();
    for (let t = 0; t < N * N; t++) if (G.vflag[t] >= 1) { d[t] = 0; h.push(0, t); }
    while (h.size) {
      const [dv, t] = h.pop();
      if (dv > d[t]) continue;
      for (const r of rev[t] || []) {
        if (!useLifts && r.k === 2) continue;
        const nd = dv + r.len;
        if (nd < d[r.from]) { d[r.from] = nd; h.push(nd, r.from); }
      }
    }
    return d;
  };
  const dist = run(true), distDown = run(false);

  // Gebäude in Reichweite
  const nearB = new Array(N * N).fill(null);
  for (const b of G.buildings) {
    const def = BUILDINGS[b.type];
    if (def.cat !== 'gastro') continue;
    for (let y = b.y - 2; y < b.y + def.h + 2; y++) for (let x = b.x - 2; x < b.x + def.w + 2; x++) {
      if (!inMap(x, y)) continue;
      const t = idx(x, y);
      (nearB[t] || (nearB[t] = [])).push(b.id);
    }
  }

  // Beleuchtung
  const lit = new Uint8Array(N * N);
  for (const b of G.buildings) {
    if (b.type !== 'flutlicht') continue;
    const r = BUILDINGS.flutlicht.radius + 0.3;
    around(idx(b.x, b.y), Math.ceil(r), (t) => { if (Math.hypot(tCX(t) - b.x - 0.5, tCY(t) - b.y - 0.5) <= r) lit[t] = 1; });
  }
  G.lit = lit;
  let nl = 0;
  for (const l of G.lifts) { l.night = !!(lit[l.a] && lit[l.b]); if (l.night) nl++; }
  G.nightLifts = nl;
  for (const p of G.pistes) {
    const n = p.center.filter((t) => lit[t]).length;
    p.night = n >= p.center.length * 0.6;
  }

  // Was erwartet einen oben am Lift?
  for (const l of G.lifts) {
    const pref = [0.05, 0.05, 0.05];
    for (const e of out[l.b] || []) {
      if (e.k === 2) { for (let s = 0; s < 3; s++) pref[s] = Math.max(pref[s], 0.5); continue; }
      const p = G.byId.get(e.id);
      if (!p) continue;
      for (let s = 0; s < 3; s++) pref[s] = Math.max(pref[s], PREF[s][p.diff]);
    }
    if (!isFinite(dist[l.b])) for (let s = 0; s < 3; s++) pref[s] *= 0.1;
    l.topPref = pref;
    l.deadEnd = !(out[l.b] && out[l.b].length);
  }

  G.nav = { out, dist, distDown, nearB, valleyLifts };
}
