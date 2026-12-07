'use strict';
// Bedienoberfläche: HUD, Bauleiste, Infofenster, Menü, Meldungen

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

const CATS = [
  { id: 'piste', icon: '⛷️', name: 'Pisten' },
  { id: 'lift', icon: '🚡', name: 'Lifte' },
  { id: 'gastro', icon: '🍲', name: 'Gastro' },
  { id: 'service', icon: '🏨', name: 'Service' },
  { id: 'technik', icon: '❄️', name: 'Technik' },
  { id: 'natur', icon: '🌲', name: 'Natur' },
  { id: 'abriss', icon: '🧨', name: 'Abriss' },
];

const UI = {
  G: null, tool: null, cat: null, sheet: null, modal: false, drag: null, lastHud: 0,

  init() {
    // Bauleiste
    const tb = $('#toolbar');
    for (const c of CATS) {
      const b = el('button', 'tb', '<span class="i">' + c.icon + '</span><span class="t">' + c.name + '</span>');
      b.dataset.cat = c.id;
      b.onclick = () => this.openCat(c.id);
      tb.appendChild(b);
    }
    $('#b-play').onclick = () => this.togglePause();
    $('#b-speed').onclick = () => this.cycleSpeed();
    $('#b-menu').onclick = () => this.openMenu('overview');
    $('#h-money').onclick = () => this.openMenu('finance');
    $('#h-date').onclick = () => this.openMenu('overview');
    $('#h-weather').onclick = () => this.openMenu('overview');
    $('#h-guests').onclick = () => this.openMenu('overview');
    $('#h-rating').onclick = () => this.openMenu('goals');
    $('#hint .no').onclick = () => this.cancelTool();
    $('#hint .ok').onclick = () => this.confirm();
    $('#sheet .close').onclick = () => this.closeSheet();
    Bus.on((type, data) => this.onEvent(type, data));
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.G) Game.save(); });
  },

  setGame(G) {
    this.G = G;
    this.cancelTool();
    this.closeSheet();
    this.updateHud(true);
    $('#toolbar').hidden = false;
    $('#hud').hidden = false;
  },

  // ---------- HUD ----------
  updateHud(force) {
    const G = this.G; if (!G) return;
    const now = performance.now();
    if (!force && now - this.lastHud < 200) return;
    this.lastHud = now;
    const hh = $('#hud').offsetHeight;
    if (hh && hh !== this.hudH) { this.hudH = hh; document.documentElement.style.setProperty('--hudh', (hh + 6) + 'px'); }
    $('#h-money b').textContent = isSandbox(G) ? '∞' : fmtMoney(G.money);
    $('#h-money').classList.toggle('neg', !isSandbox(G) && G.money < 0);
    const d = seasonDate(G);
    $('#h-date b').textContent = fmtDate(d) + ' · ' + fmtTime(G.time);
    $('#h-weather span').textContent = WEATHER[G.weather].icon;
    $('#h-weather b').textContent = G.temp + '°';
    const onHill = G.skiers.reduce((s, k) => s + (k.st !== 'gone' ? k.k : 0), 0);
    $('#h-guests b').textContent = fmtNum(onHill);
    $('#h-rating b').textContent = (Math.round(G.reputation * 50) / 10).toLocaleString('de-DE', { minimumFractionDigits: 1 });
    $('#b-play').textContent = G.speed === 0 ? '▶' : '⏸';
    $('#b-speed').textContent = (G.speed || this.prevSpeed || 1) + '×';
    if (this.sheet && this.sheet.live && now - (this.sheet.t || 0) > 700) { this.sheet.t = now; this.refreshSheet(); }
  },
  togglePause() {
    const G = this.G; if (!G) return;
    if (G.speed) { this.prevSpeed = G.speed; G.speed = 0; } else G.speed = this.prevSpeed || 1;
    this.updateHud(true);
  },
  cycleSpeed() {
    const G = this.G; if (!G) return;
    const cur = G.speed || this.prevSpeed || 1;
    G.speed = cur === 1 ? 2 : cur === 2 ? 4 : 1;
    this.prevSpeed = G.speed;
    this.updateHud(true);
  },

  // ---------- Meldungen ----------
  toast(text, kind = 'info', at, ms = 4800) {
    const box = $('#toasts');
    const t = el('div', 'toast ' + kind, text);
    if (at) { t.classList.add('link'); t.onclick = () => { View.centerOnTile(at.x, at.y); t.remove(); }; }
    box.prepend(t);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
  },

  onEvent(type, d) {
    const G = this.G;
    if (!G || Game.demo) return;
    if (type === 'message') this.toast(escapeHtml(d.text), d.kind, d.at);
    else if (type === 'dayEnd') {
      const profit = d.income - d.costs;
      let txt = '🌙 <b>Tag ' + (d.d + 1) + '</b>: ' + fmtNum(d.guests) + ' Gäste';
      if (!isSandbox(G)) txt += ' · <span class="' + (profit >= 0 ? 'pos' : 'negt') + '">' + (profit >= 0 ? '+' : '') + fmtMoney(profit) + '</span>';
      if (d.sat !== null) txt += ' · 😊 ' + Math.round(d.sat) + '%';
      this.toast(txt, 'day');
      if (d.cmp && d.cmp.length && d.sat !== null && d.sat < 70) {
        const c = COMPLAINTS[d.cmp[0]];
        this.toast('🗣️ Gäste klagen über ' + d.cmp.map((k) => COMPLAINTS[k].icon + ' <b>' + COMPLAINTS[k].text + '</b>').join(' und ') + '.<br><small>Tipp: ' + c.tip + '</small>', 'warn', null, 7500);
      }
      const w = WEATHER[d.nextWeather];
      let morning = w.icon + ' Morgen: ' + w.name + ', ' + G.temp + '°C';
      if (G.newSnow) morning += ', ' + G.newSnow + ' cm Neuschnee';
      if (G.wind > 60) morning += ', Wind ' + G.wind + ' km/h';
      if (d.snowMade) morning += ' · ❄️ Kanonen liefen';
      this.toast(morning, 'info');
      Game.save();
    } else if (type === 'day') {
      if (G && G.plan && G.plan.reason && G.lifts.length) this.toast('ℹ️ ' + escapeHtml(G.plan.reason), 'warn');
      const hn = holidayName(seasonDate(G));
      if (hn && G.day > 0 && !holidayName(seasonDate(G, G.day - 1))) this.toast('🎉 ' + hn + ' – jetzt kommen mehr Gäste!', 'good');
      for (const l of G.lifts) if (!liftWindOk(G, l) && l.open) this.toast('🌬️ Sturm: ' + escapeHtml(l.name) + ' bleibt heute geschlossen.', 'warn');
      View.invalidateAll();
      this.refreshSheet();
    } else if (type === 'goal') {
      this.toast('🏆 Ziel erreicht: <b>' + escapeHtml(d.text) + '</b>' + (d.reward ? ' (+' + fmtMoney(d.reward) + ')' : ''), 'good', null, 6500);
      const c = View.cam; const [wx, wy] = [c.x, c.y];
      for (let k = 0; k < 4; k++) View.emit({ x: wx + (Math.random() - 0.5) * 200, y: wy, vx: 0, vy: 0, life: 0.01, max: 1, k: 'spark' });
    } else if (type === 'seasonEnd') this.seasonReport(d);
    else if (type === 'blast') {
      for (const p of G.pistes.filter((p) => p.diff >= 2).slice(0, 3)) { const t = p.center[0]; View.puffAt(tCX(t), tCY(t) - 1.5, 18, 12); }
    } else if (type === 'avalanche') {
      if (Math.random() < 0.6) View.puffAt(d.x + (Math.random() - 0.5), d.y + (Math.random() - 0.5), 3, 14);
    } else if (type === 'fall') {
      if (Math.random() < 0.5) View.puffAt(d.x, d.y, 4, 4);
    } else if (type === 'liftsClose') {
      if (G.lifts.length) this.toast('🔔 16:30 – Liftschluss' + (G.nightLifts ? ' (Flutlicht-Lifte fahren bis 21 Uhr)' : '') + '.', 'info');
    }
  },

  // ---------- Bauleiste ----------
  openCat(id) {
    if (id === 'abriss') { this.setTool({ kind: 'bulldoze' }); this.closeTray(); this.markCat('abriss'); return; }
    if (this.cat === id && !$('#tray').hidden) { this.closeTray(); return; }
    this.cat = id;
    this.markCat(id);
    const tray = $('#tray');
    tray.innerHTML = '';
    const items = [];
    if (id === 'piste') items.push({ key: 'piste', name: 'Piste anlegen', price: TOOLS_PISTE.cost + ' €/Feld', icon: '⛷️', tool: { kind: 'piste' }, desc: 'Ziehe mit dem Finger vom Berg ins Tal. Die Farbe ergibt sich aus der Steilheit.' });
    if (id === 'lift') for (const k in LIFTS) { const d = LIFTS[k]; items.push({ key: k, name: d.name, price: 'ab ' + fmtMoney(d.base + d.perTile * d.minLen), thumb: () => thumbFor('lift', k), tool: { kind: 'lift', type: k }, desc: d.desc + ' ' + liftCapH(d) + ' Pers./h, max. ' + d.maxLen * TILE_M + ' m.' }); }
    if (['gastro', 'service', 'technik'].includes(id)) for (const k in BUILDINGS) { const d = BUILDINGS[k]; if (d.cat !== id) continue; items.push({ key: k, name: d.name, price: fmtMoney(d.cost), thumb: () => thumbFor('building', k), tool: { kind: 'building', type: k }, desc: d.desc }); }
    if (id === 'natur') {
      items.push({ key: 'plant', name: 'Bäume pflanzen', price: TREE_COST + ' €/Baum', icon: '🌲', tool: { kind: 'trees', mode: 'plant' }, desc: 'Wald macht die Landschaft schöner und schützt vor Lawinen.' });
      items.push({ key: 'cut', name: 'Bäume fällen', price: '20 €/Baum', icon: '🪓', tool: { kind: 'trees', mode: 'cut' }, desc: 'Schafft Platz.' });
    }
    for (const it of items) {
      const card = el('button', 'card');
      if (it.thumb) card.appendChild(it.thumb()); else card.appendChild(el('div', 'ic', it.icon));
      card.appendChild(el('div', 'nm', escapeHtml(it.name)));
      card.appendChild(el('div', 'pr', escapeHtml(it.price)));
      card.onclick = () => { this.setTool({ ...it.tool, name: it.name, desc: it.desc }); this.closeTray(); };
      tray.appendChild(card);
    }
    tray.hidden = false;
  },
  closeTray() { $('#tray').hidden = true; if (!this.tool) this.markCat(null); },
  markCat(id) { for (const b of document.querySelectorAll('#toolbar .tb')) b.classList.toggle('on', b.dataset.cat === id); },

  setTool(t) {
    this.tool = t;
    View.ghost = null; View.sel = null;
    this.closeSheet();
    this.hint();
  },
  cancelTool() {
    this.tool = null; View.ghost = null; this.drag = null;
    $('#hint').hidden = true;
    this.closeTray(); this.markCat(null);
  },
  hint(text, okLabel) {
    const t = this.tool;
    const h = $('#hint');
    if (!t) { h.hidden = true; return; }
    let txt = text;
    if (!txt) {
      if (t.kind === 'piste') txt = '⛷️ <b>Piste:</b> Mit dem Finger vom Berg ins Tal ziehen. Zum Verschieben der Karte zwei Finger benutzen.';
      else if (t.kind === 'lift') txt = LIFTS[t.type].icon + ' <b>' + LIFTS[t.type].name + ':</b> Tippe auf die Talstation.' + (this.G.lifts.some((l) => this.G.vflag[l.a] >= 1) ? '' : ' <small>Der erste Lift sollte im <b>grünen Tal</b> starten.</small>');
      else if (t.kind === 'building') txt = '🏗️ <b>' + BUILDINGS[t.type].name + ':</b> Tippe auf einen Bauplatz. ' + escapeHtml(BUILDINGS[t.type].desc);
      else if (t.kind === 'bulldoze') txt = '🧨 <b>Abriss:</b> Tippe auf eine Piste, einen Lift oder ein Gebäude.';
      else if (t.kind === 'trees') txt = (t.mode === 'plant' ? '🌲 <b>Pflanzen:</b>' : '🪓 <b>Fällen:</b>') + ' Tippe oder ziehe über das Gelände.';
    }
    $('#hint .hint-text').innerHTML = txt;
    const ok = $('#hint .ok');
    ok.hidden = !okLabel;
    if (okLabel) ok.innerHTML = okLabel;
    h.hidden = false;
  },

  // ---------- Eingaben auf der Karte ----------
  onTap(px, py) {
    const G = this.G; if (!G) return;
    $('#tray').hidden = true;
    const t = View.pickTile(px, py);
    const tool = this.tool;
    if (!tool) { this.select(t, px, py); return; }
    if (t < 0) return;
    const x = t % N, y = Math.floor(t / N);
    if (tool.kind === 'lift') {
      if (tool.a === undefined || tool.plan) {
        if (tool.plan && !tool.plan.ok) { tool.a = t; tool.plan = null; }
        else if (tool.plan) { tool.plan = planLift(G, tool.type, tool.plan.a, t); }
        else tool.a = t;
        if (!tool.plan && tool.a === t) {
          View.ghost = { kind: 'lift', type: tool.type, a: t };
          const inV = G.vflag[t] >= 1;
          const needV = !G.lifts.some((l) => G.vflag[l.a] >= 1);
          this.hint(LIFTS[tool.type].icon + ' Jetzt auf die <b>Bergstation</b> tippen.' + (inV ? ' <small>✅ Talstation im Tal (grün) – hier steigen neue Gäste ein.</small>' : needV ? ' <small>⚠️ Nicht im grünen Tal: Gäste brauchen mindestens einen Lift, der im Tal startet.</small>' : ''));
          return;
        }
      } else tool.plan = planLift(G, tool.type, tool.a, t);
      const p = tool.plan;
      View.ghost = { kind: 'lift', type: tool.type, a: p.a, plan: p };
      if (p.ok) this.hint(LIFTS[tool.type].icon + ' <b>' + LIFTS[tool.type].name + '</b> · ' + fmtNum(p.len * TILE_M) + ' m · ↑ ' + fmtNum(p.rise) + ' Hm<br>Kosten <b>' + fmtMoney(p.cost) + '</b>' + (canAfford(G, p.cost) ? '' : ' <span class="negt">– zu teuer!</span>') + '<br><small>Tippe woanders, um die Bergstation zu verschieben.</small>', canAfford(G, p.cost) ? '✓ Bauen' : null);
      else this.hint('⚠️ ' + escapeHtml(p.err) + ' <small>Tippe neu für eine andere Station.</small>');
      return;
    }
    if (tool.kind === 'building') {
      const d = BUILDINGS[tool.type];
      const p = planBuilding(G, tool.type, x - Math.floor((d.w - 1) / 2), y - Math.floor((d.h - 1) / 2));
      tool.plan = p;
      View.ghost = { kind: 'building', plan: p };
      if (p.ok) this.hint('🏗️ <b>' + d.name + '</b> · ' + fmtMoney(p.cost) + (p.trees ? ' (inkl. ' + p.trees + ' Bäume roden)' : '') + (canAfford(G, p.cost) ? '' : ' <span class="negt">– zu teuer!</span>') + '<br><small>Tippe woanders zum Verschieben.</small>', canAfford(G, p.cost) ? '✓ Bauen' : null);
      else this.hint('⚠️ ' + escapeHtml(p.err));
      return;
    }
    if (tool.kind === 'bulldoze') {
      const o = this.objectAt(t, px, py);
      if (!o) { this.hint('🧨 Hier ist nichts zum Abreißen.'); return; }
      View.sel = o; tool.target = o;
      const refund = o.kind === 'piste' ? 0 : o.cost * 0.4;
      this.hint('🧨 <b>' + escapeHtml(this.objName(o)) + '</b> abreißen?' + (refund && !isSandbox(G) ? ' Erstattung ' + fmtMoney(refund) : ''), '✓ Abreißen');
      return;
    }
    if (tool.kind === 'trees') { this.paintTrees([t]); return; }
    if (tool.kind === 'piste') { this.select(t, px, py); }
  },

  onDragStart(px, py) {
    const tool = this.tool; if (!tool) return false;
    if (tool.kind === 'piste') {
      const t = View.pickTile(px, py);
      if (t < 0) return false;
      this.drag = { path: [[t % N, Math.floor(t / N)]], last: t };
      tool.plan = null;
      View.ghost = { kind: 'drag', tiles: [t] };
      return true;
    }
    if (tool.kind === 'trees') { this.drag = { done: new Set() }; const t = View.pickTile(px, py); if (t >= 0) this.paintTrees([t], this.drag.done); return true; }
    if (tool.kind === 'building' && tool.plan) {
      const t = View.pickTile(px, py);
      const d = BUILDINGS[tool.type];
      if (t >= 0) { const x = t % N, y = Math.floor(t / N); if (x >= tool.plan.x - 1 && x <= tool.plan.x + d.w && y >= tool.plan.y - 1 && y <= tool.plan.y + d.h) { this.drag = { move: true }; return true; } }
    }
    return false;
  },
  onDragMove(px, py) {
    const tool = this.tool, d = this.drag; if (!tool || !d) return;
    const t = View.pickTile(px, py);
    if (t < 0) return;
    if (tool.kind === 'piste') {
      if (t !== d.last) {
        d.path.push([t % N, Math.floor(t / N)]); d.last = t;
        const p = planPiste(this.G, d.path);
        View.ghost = { kind: 'piste', plan: p };
      }
    } else if (tool.kind === 'trees') this.paintTrees([t], d.done);
    else if (tool.kind === 'building' && d.move) this.onTap(px, py);
  },
  onDragEnd() {
    const tool = this.tool, d = this.drag; this.drag = null;
    if (!tool || !d) return;
    if (tool.kind === 'piste') {
      const G = this.G;
      const p = planPiste(G, d.path);
      tool.plan = p;
      View.ghost = { kind: 'piste', plan: p };
      if (p.ok) {
        const D = DIFF[p.diff];
        this.hint('<span class="dot" style="background:' + D.col + '"></span><b>' + D.name + 'e Piste</b> (' + D.long + ') · ' + fmtNum(p.len) + ' m · ↓ ' + fmtNum(p.drop) + ' Hm · max. ' + Math.round(p.maxSlope * 100) + ' %<br>Kosten <b>' + fmtMoney(p.cost) + '</b>' + (p.trees ? ' (' + p.trees + ' Bäume)' : '') + (canAfford(G, p.cost) ? '' : ' <span class="negt">– zu teuer!</span>'), canAfford(G, p.cost) ? '✓ Bauen' : null);
      } else this.hint('⚠️ ' + escapeHtml(p.err) + ' <small>Neu ziehen zum Wiederholen.</small>');
    }
  },
  onDragCancel() { this.drag = null; if (this.tool && this.tool.kind === 'piste') View.ghost = null; },

  paintTrees(tiles, done) {
    const G = this.G, mode = this.tool.mode;
    const changed = [];
    for (const t of tiles) {
      if (done && done.has(t)) continue;
      if (done) done.add(t);
      if (mode === 'plant') {
        if (G.pisteMap[t] || G.occ[t] || G.vflag[t] >= 2 || G.trees[t] >= 3 || View.slope[t] > 1.1) continue;
        if (!canAfford(G, TREE_COST)) { this.toast('Nicht genug Geld.', 'warn'); return; }
        G.trees[t]++; pay(G, TREE_COST, 'build'); changed.push(t);
      } else {
        if (!G.trees[t]) continue;
        const c = G.trees[t] * 20;
        if (!canAfford(G, c)) return;
        pay(G, c, 'build'); G.trees[t] = 0; changed.push(t);
      }
    }
    if (changed.length) { View.invalidateTiles(changed); Sound.play('tree'); }
  },

  confirm() {
    const G = this.G, tool = this.tool; if (!tool) return;
    if (tool.kind === 'piste' && tool.plan && tool.plan.ok) {
      if (!canAfford(G, tool.plan.cost)) return;
      const p = buildPiste(G, tool.plan);
      this.afterBuild(p.area, tool.plan.cost, tCX(p.center[0]), tCY(p.center[0]));
      updatePisteStatus(G);
      if (p.closed) this.toast('⚠️ ' + escapeHtml(p.name) + ': noch zu wenig Schnee – stelle Schneekanonen auf!', 'warn');
      else this.toast('⛷️ <b>' + escapeHtml(p.name) + '</b> ist eröffnet!', 'good');
      tool.plan = null; View.ghost = null; this.hint();
    } else if (tool.kind === 'lift' && tool.plan && tool.plan.ok) {
      if (!canAfford(G, tool.plan.cost)) return;
      const l = buildLift(G, tool.plan);
      this.afterBuild([l.a, l.b], tool.plan.cost, l.g.bx, l.g.by);
      this.toast(LIFTS[l.type].icon + ' <b>' + escapeHtml(l.name) + '</b> fährt!' + (G.vflag[l.a] >= 1 || G.lifts.some((o) => G.vflag[o.a] >= 1) ? '' : ' Tipp: Gäste brauchen einen Lift, der im Tal startet.'), 'good');
      tool.plan = null; tool.a = undefined; View.ghost = null; this.hint();
    } else if (tool.kind === 'building' && tool.plan && tool.plan.ok) {
      if (!canAfford(G, tool.plan.cost)) return;
      const b = placeBuilding(G, tool.plan);
      const d = BUILDINGS[b.type];
      const tiles = []; for (let y = -1; y <= d.h; y++) for (let x = -1; x <= d.w; x++) if (inMap(b.x + x, b.y + y)) tiles.push(idx(b.x + x, b.y + y));
      this.afterBuild(tiles, tool.plan.cost, b.x + d.w / 2, b.y + d.h / 2);
      tool.plan = null; View.ghost = null; this.hint();
    } else if (tool.kind === 'bulldoze' && tool.target) {
      const o = tool.target;
      const tiles = o.kind === 'piste' ? o.area : o.kind === 'lift' ? [o.a, o.b] : [];
      if (o.kind === 'building') { const d = BUILDINGS[o.type]; for (let y = -1; y <= d.h; y++) for (let x = -1; x <= d.w; x++) if (inMap(o.x + x, o.y + y)) tiles.push(idx(o.x + x, o.y + y)); }
      this.detachSkiers(o);
      const pos = this.objPos(o);
      const refund = removeObject(G, o);
      View.puffAt(pos[0], pos[1], 16, 10);
      if (refund && !isSandbox(G)) View.floatText(pos[0], pos[1], '+' + fmtMoney(refund), '#2f9d6a');
      View.invalidateTiles(tiles);
      buildNav(G);
      View.sel = null; tool.target = null;
      Sound.play('boom');
      this.hint();
    }
    this.updateHud(true);
  },
  afterBuild(tiles, cost, wx, wy) {
    const G = this.G;
    View.invalidateTiles(tiles);
    buildNav(G);
    View.sparkAt(wx, wy);
    if (!isSandbox(G)) View.floatText(wx, wy, '-' + fmtMoney(cost), '#d6453a');
    Sound.play('build');
    checkGoals(G);
    if (G.plan && !G.plan.total && G.time < 780) computePlan(G);
    Game.save();
  },
  detachSkiers(o) {
    const G = this.G;
    if (o.kind === 'lift') {
      for (const c of o.cars) for (const s of c.riders) { s.st = 'idle'; s.timer = 0.1; s.tile = o.b; s.x = o.g.bx; s.y = o.g.by; }
      for (const s of o.queue) { s.st = 'idle'; s.timer = 0.1; s.tile = o.a; }
    } else if (o.kind === 'building') {
      for (const s of G.skiers) if (s.st === 'inside' && s.building === o.id) { s.st = 'idle'; s.timer = 0.1; s.mood -= 5; }
      for (const s of G.skiers) if (s.st === 'walk' && s.then && s.then.b === o.id) { s.then = { type: 'resume', tile: s.retTile ?? s.tile }; }
    }
  },

  objectAt(t, px, py) {
    const G = this.G;
    if (t >= 0 && G.occ[t]) return G.byId.get(G.occ[t]);
    // Liftseil in der Nähe?
    let best = null, bd = 16;
    for (const l of G.lifts) {
      const g = l.g;
      const [ax, ay] = View.toScreen(projX(g.ax, g.ay), projYp(g.ax, g.ay, cableZ(l, 0)));
      const [bx, by] = View.toScreen(projX(g.bx, g.by), projYp(g.bx, g.by, cableZ(l, 1)));
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const u = clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1);
      const d = Math.hypot(ax + dx * u - px, ay + dy * u - py);
      if (d < bd) { bd = d; best = l; }
    }
    if (best) return best;
    if (t >= 0 && G.pisteMap[t]) {
      return G.pistes.find((p) => p.center.includes(t)) || G.pistes.find((p) => p.area.includes(t));
    }
    return null;
  },
  objName(o) {
    if (o.kind === 'piste') return o.name;
    if (o.kind === 'lift') return o.name;
    return o.name || BUILDINGS[o.type].name;
  },
  objPos(o) {
    if (o.kind === 'piste') return [tCX(o.center[0]), tCY(o.center[0])];
    if (o.kind === 'lift') return [o.g.ax, o.g.ay];
    const d = BUILDINGS[o.type]; return [o.x + d.w / 2, o.y + d.h / 2];
  },

  // ---------- Auswahl & Info ----------
  select(t, px, py) {
    const G = this.G;
    const o = this.objectAt(t, px, py);
    if (o) { View.sel = o; this.openSheet({ kind: 'obj', obj: o, live: true }); return; }
    View.sel = null;
    if (t >= 0) this.openSheet({ kind: 'tile', t });
    else this.closeSheet();
    void G;
  },

  openSheet(s) {
    this.sheet = s;
    $('#sheet').hidden = false;
    $('#tray').hidden = true;
    this.refreshSheet();
  },
  closeSheet() {
    if (this.sheet && this.sheet.pause && this.G && this.G.speed === 0 && this.sheet.prevSpeed) this.G.speed = this.sheet.prevSpeed;
    this.sheet = null; $('#sheet').hidden = true; View.sel = null;
  },
  refreshSheet() {
    const s = this.sheet; if (!s) return;
    const body = $('#sheet .sheet-body'), title = $('#sheet h2');
    const G = this.G;
    if (s.kind === 'obj') {
      const o = s.obj;
      if (o.removed || !G.byId.has(o.id)) { this.closeSheet(); return; }
      title.textContent = this.objName(o);
      body.innerHTML = '';
      body.appendChild(this.objInfo(o));
    } else if (s.kind === 'tile') {
      const t = s.t, x = t % N, y = Math.floor(t / N);
      title.textContent = G.vflag[t] >= 2 ? 'Dorf' : G.vflag[t] === 1 ? 'Tal' : 'Gelände';
      body.innerHTML = '<div class="stats">' +
        stat('Höhe', fmtNum(tileH(G, x, y)) + ' m') + stat('Neigung', Math.round(View.slope[t] * 100) + ' %') +
        stat('Schnee', Math.round(snowDepth(G, t)) + ' cm') + stat('Bäume', G.trees[t]) + '</div>' +
        '<p class="muted">Neigung bis 25 % ergibt blaue, bis 42 % rote, darüber schwarze Pisten.</p>';
    } else if (s.kind === 'menu') {
      title.textContent = 'Skigebiet';
      body.innerHTML = '';
      body.appendChild(this.menu(s.tab));
    }
  },

  objInfo(o) {
    const G = this.G;
    const w = el('div');
    if (o.kind === 'lift') {
      const def = LIFTS[o.type];
      let status = liftRunning(G, o) ? '🟢 Fährt' : !o.open ? '⚪ Geschlossen' : o.broken > 0 ? '🔧 Störung' : !liftWindOk(G, o) ? '🌬️ Zu viel Wind' : '🌙 Betriebsschluss';
      if (o.night) status += ' · 💡 Flutlicht';
      w.innerHTML = '<div class="sub">' + def.icon + ' ' + def.name + ' · ' + status + '</div><div class="stats">' +
        stat('Länge', fmtNum(o.g.len * TILE_M) + ' m') + stat('Höhenunterschied', fmtNum(tH(G, o.b) - tH(G, o.a)) + ' m') +
        stat('Förderleistung', fmtNum(liftCapH(def)) + ' P/h') + stat('Warteschlange', fmtNum(o.queue.reduce((s, k) => s + k.k, 0))) +
        stat('Fahrten heute', fmtNum(o.ridesToday)) + stat('Betriebskosten', fmtMoney(def.op) + '/Tag') + '</div>' +
        (o.deadEnd ? '<p class="warnt">⚠️ Oben endet keine Piste – Gäste kommen nicht mehr herunter!</p>' : '') +
        (G.vflag[o.a] >= 1 ? '<p class="muted">🏘️ Talstation im Tal – hier steigen neue Gäste ein.</p>' : '');
      const row = el('div', 'btnrow');
      row.appendChild(btn(o.open ? '⏸ Schließen' : '▶ Öffnen', () => { o.open = !o.open; this.refreshSheet(); }));
      row.appendChild(btn('✏️ Umbenennen', () => this.rename(o)));
      row.appendChild(btn('🧨 Abreißen', () => { this.setTool({ kind: 'bulldoze' }); this.onTapObj(o); }, 'danger'));
      w.appendChild(row);
    } else if (o.kind === 'piste') {
      const D = DIFF[o.diff];
      let sd = 0, gr = 0; for (const t of o.center) { sd += snowDepth(G, t); gr += G.groom[t]; }
      sd /= o.center.length; gr /= o.center.length;
      const status = !o.open ? '⚪ Gesperrt' : o.closed ? '⛔ ' + o.closed : '🟢 Offen';
      w.innerHTML = '<div class="sub"><span class="dot" style="background:' + D.col + '"></span>' + D.name + ' (' + D.long + ') · ' + status + (o.night ? ' · 💡' : '') + '</div><div class="stats">' +
        stat('Länge', fmtNum(o.center.length * TILE_M) + ' m') + stat('Gefälle', fmtNum(tH(G, o.center[0]) - tH(G, o.center[o.center.length - 1])) + ' Hm') +
        stat('Schneehöhe', Math.round(sd) + ' cm') + stat('Präparierung', Math.round(gr * 100) + ' %') + '</div>' +
        (gr < 0.5 ? '<p class="muted">Buckelpiste! Eine Pistenraupen-Garage präpariert nachts.</p>' : '') +
        (sd < 25 ? '<p class="muted">Wenig Schnee – Schneekanonen helfen bei Frost.</p>' : '');
      const row = el('div', 'btnrow');
      row.appendChild(btn(o.open ? '⏸ Sperren' : '▶ Öffnen', () => { o.open = !o.open; this.refreshSheet(); }));
      row.appendChild(btn('✏️ Umbenennen', () => this.rename(o)));
      row.appendChild(btn('🧨 Abreißen', () => { this.setTool({ kind: 'bulldoze' }); this.onTapObj(o); }, 'danger'));
      w.appendChild(row);
    } else {
      const d = BUILDINGS[o.type];
      let h = '<div class="sub">' + escapeHtml(d.name) + '</div><p class="muted">' + escapeHtml(d.desc) + '</p><div class="stats">';
      if (d.cat === 'gastro') h += stat('Gäste drinnen', o.inside + ' / ' + d.cap) + stat('Besucher heute', fmtNum(o.visitsToday)) + stat('Umsatz heute', fmtMoney(o.revenueToday)) + stat('Umsatz gesamt', fmtMoney(o.revenueTotal));
      if (o.type === 'hotel') h += stat('Gäste letzte Nacht', fmtNum(o.visitsToday)) + stat('Umsatz gesamt', fmtMoney(o.revenueTotal));
      h += stat('Unterhalt', fmtMoney(d.maint) + '/Tag') + '</div>';
      w.innerHTML = h;
      const row = el('div', 'btnrow');
      if (d.cat === 'gastro') row.appendChild(btn('✏️ Umbenennen', () => this.rename(o)));
      row.appendChild(btn('🧨 Abreißen', () => { this.setTool({ kind: 'bulldoze' }); this.onTapObj(o); }, 'danger'));
      w.appendChild(row);
    }
    return w;
  },
  onTapObj(o) {
    const G = this.G;
    this.closeSheet();
    View.sel = o; this.tool.target = o;
    const refund = o.kind === 'piste' ? 0 : o.cost * 0.4;
    this.hint('🧨 <b>' + escapeHtml(this.objName(o)) + '</b> abreißen?' + (refund && !isSandbox(G) ? ' Erstattung ' + fmtMoney(refund) : ''), '✓ Abreißen');
  },
  async rename(o) {
    const n = await this.ask('Neuer Name', this.objName(o));
    if (n) { o.name = n.slice(0, 30); this.refreshSheet(); }
  },

  // ---------- Menü ----------
  openMenu(tab) { this.openSheet({ kind: 'menu', tab, live: tab === 'overview' }); },
  menu(tab) {
    const G = this.G;
    const w = el('div');
    const tabs = el('div', 'tabs');
    const T = [['overview', 'Übersicht'], ['finance', 'Finanzen'], ['stats', 'Statistik'], ['goals', 'Ziele'], ['log', 'Meldungen'], ['game', 'Spiel']];
    for (const [id, name] of T) {
      if (id === 'goals' && isSandbox(G)) continue;
      const b = el('button', tab === id ? 'on' : '', name);
      b.onclick = () => { this.sheet.tab = id; this.sheet.live = id === 'overview'; this.refreshSheet(); };
      tabs.appendChild(b);
    }
    w.appendChild(tabs);
    const c = el('div', 'tabbody');
    w.appendChild(c);
    if (tab === 'overview') {
      const f = G.forecast || {};
      const d = seasonDate(G);
      const hol = holidayName(d);
      const wd = WEATHER[G.weather];
      const km = G.pistes.reduce((s, p) => s + p.center.length, 0) * TILE_M / 1000;
      c.innerHTML = '<div class="sub">Saison ' + G.season + ' · Tag ' + (G.day + 1) + ' von ' + SEASON_DAYS + ' · ' + fmtDate(d) + (hol ? ' · 🎉 ' + hol : '') + '</div>' +
        '<div class="stats">' +
        stat('Wetter', wd.icon + ' ' + wd.name) + stat('Temperatur', G.temp + ' °C') + stat('Wind', G.wind + ' km/h') +
        stat('Schnee (Tal)', Math.round(G.snowBase) + ' cm') + stat('Neuschnee', G.newSnow + ' cm') + stat('Lawinengefahr', G.avalancheRisk > 0.4 ? '🔴 hoch' : G.avalancheRisk > 0.15 ? '🟠 mittel' : '🟢 gering') +
        stat('Gäste erwartet', fmtNum(f.total || 0)) + stat('Gäste bisher', fmtNum(G.today.guests)) + stat('Davon im Hotel', fmtNum(f.hotel || 0)) +
        stat('Pisten', G.pistes.length + ' · ' + km.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km') + stat('Lifte', G.lifts.length) + stat('Zufriedenheit', G.today.satN ? Math.round(G.today.satSum / G.today.satN) + ' %' : '–') +
        '</div>' + (f.reason ? '<p class="warnt">ℹ️ ' + escapeHtml(f.reason) + '</p>' : '') +
        (() => { const cm = topComplaints(G.today, 3); const lastH = G.history[G.history.length - 1]; const list = cm.length ? cm : (lastH && lastH.cmp) || []; return list.length ? '<div class="sub">Was die Gäste stört</div><ul class="help">' + list.map((k) => '<li>' + COMPLAINTS[k].icon + ' <b>' + COMPLAINTS[k].text + '</b> – ' + COMPLAINTS[k].tip + '</li>').join('') + '</ul>' : ''; })() +
        '<p class="muted">Bewertung: ' + starsHtml(G.reputation) + ' – zufriedene Gäste verbessern den Ruf, und ein guter Ruf bringt mehr Gäste.</p>';
    } else if (tab === 'finance') {
      const last = G.history.filter((h) => h.s === G.season).slice(-1)[0];
      const T = G.today;
      const fair = G.forecast ? G.forecast.fair : 30;
      c.innerHTML = (isSandbox(G) ? '<p class="muted">Freies Bauen: Geld spielt keine Rolle.</p>' : '<div class="big">' + fmtMoney(G.money) + '</div>') +
        '<label class="slider"><span>Tageskarte: <b id="pv">' + G.price + ' €</b></span><input type="range" min="15" max="95" step="1" value="' + G.price + '" id="price"></label>' +
        '<p class="muted">Bei deinem Angebot finden die Gäste etwa <b>' + Math.round(fair) + ' €</b> fair. Ist der Preis höher, kommen weniger Gäste und sie sind unzufriedener.</p>' +
        '<div class="sub">Heute bisher</div><div class="stats">' +
        stat('Liftkarten', fmtMoney(T.tickets + T.night)) + stat('Gastronomie', fmtMoney(T.gastro)) + stat('Verleih & Schule', fmtMoney(T.service + T.parking)) +
        '</div>' +
        (last ? '<div class="sub">Gestern</div><div class="stats">' + stat('Einnahmen', fmtMoney(last.income)) + stat('Betriebskosten', fmtMoney(last.costs)) + stat('Investitionen', fmtMoney(last.build)) + '</div>' : '') +
        (isSandbox(G) ? '' : '<div class="sub">Kredit</div><p class="muted">Offen: <b>' + fmtMoney(G.loan) + '</b> · Zinsen 0,12 % pro Tag · max. 500.000 €</p><div class="btnrow" id="loanrow"></div>');
      setTimeout(() => {
        const r = $('#price');
        if (r) r.oninput = () => { G.price = +r.value; $('#pv').textContent = G.price + ' €'; };
        const lr = $('#loanrow');
        if (lr) {
          lr.appendChild(btn('+ 50.000 € leihen', () => { if (G.loan >= 500000) return; G.loan += 50000; G.money += 50000; this.refreshSheet(); this.updateHud(true); }));
          lr.appendChild(btn('50.000 € tilgen', () => { if (G.loan < 50000 || G.money < 50000) return; G.loan -= 50000; G.money -= 50000; this.refreshSheet(); this.updateHud(true); }));
        }
      });
    } else if (tab === 'stats') {
      const h = G.history.slice(-20);
      if (!h.length) { c.innerHTML = '<p class="muted">Noch keine abgeschlossenen Tage.</p>'; return w; }
      const cv = document.createElement('canvas');
      c.appendChild(el('div', 'sub', 'Gäste pro Tag'));
      c.appendChild(cv);
      setTimeout(() => drawChart(cv, h.map((e) => e.guests), '#2f74e0', false));
      if (!isSandbox(G)) {
        const cv2 = document.createElement('canvas');
        c.appendChild(el('div', 'sub', 'Gewinn pro Tag (Einnahmen − Betriebskosten)'));
        c.appendChild(cv2);
        setTimeout(() => drawChart(cv2, h.map((e) => e.income - e.costs), '#2f9d6a', true));
      }
      const cv3 = document.createElement('canvas');
      c.appendChild(el('div', 'sub', 'Zufriedenheit (%)'));
      c.appendChild(cv3);
      setTimeout(() => drawChart(cv3, h.map((e) => e.sat || 0), '#f2b134', false, 100));
      if (G.seasonLog.length) {
        let t = '<div class="sub">Vergangene Saisons</div><table class="tbl"><tr><th>Saison</th><th>Gäste</th><th>Gewinn</th><th>Sterne</th></tr>';
        for (const s of G.seasonLog) t += '<tr><td>' + s.season + '</td><td>' + fmtNum(s.guests) + '</td><td>' + fmtMoney(s.income - s.costs - s.summer) + '</td><td>' + (s.rating * 5).toFixed(1) + '</td></tr>';
        c.insertAdjacentHTML('beforeend', t + '</table>');
      }
    } else if (tab === 'goals') {
      let t = '<ul class="goals">';
      for (const g of GOALS) {
        const done = G.goalsDone.includes(g.id);
        t += '<li class="' + (done ? 'done' : '') + '">' + (done ? '✅' : '⬜') + ' ' + escapeHtml(g.text) + (g.reward ? ' <small>+' + fmtMoney(g.reward) + '</small>' : '') + '</li>';
      }
      c.innerHTML = t + '</ul><p class="muted">Rekord: ' + fmtNum(G.record) + ' Gäste an einem Tag.</p>';
    } else if (tab === 'log') {
      const L = G.log.slice().reverse();
      c.innerHTML = L.length ? '<ul class="log">' + L.map((m) => '<li class="' + m.kind + '"><small>Tag ' + (m.d + 1) + ' ' + fmtTime(m.t) + '</small> ' + escapeHtml(m.text) + '</li>').join('') + '</ul>' : '<p class="muted">Keine Meldungen.</p>';
    } else if (tab === 'game') {
      c.appendChild(el('div', 'sub', 'Spielstand'));
      const r = el('div', 'btnrow');
      r.appendChild(btn('💾 Speichern', () => { Game.save(true); }));
      r.appendChild(btn('🏠 Hauptmenü', () => { Game.save(); this.closeSheet(); Game.showStart(); }));
      c.appendChild(r);
      if (Game.installEvt) { const r2 = el('div', 'btnrow'); r2.appendChild(btn('📲 Als App installieren', () => Game.install())); c.appendChild(r2); }
      const r3 = el('div', 'btnrow');
      r3.appendChild(btn(Sound.on ? '🔊 Ton an' : '🔇 Ton aus', () => { Sound.toggle(); this.refreshSheet(); }));
      c.appendChild(r3);
      c.insertAdjacentHTML('beforeend', HELP_HTML);
      c.insertAdjacentHTML('beforeend', '<p class="muted small">Gipfelglück · Version ' + GAME_VERSION + '</p>');
    }
    return w;
  },

  seasonReport(r) {
    const G = this.G;
    const profit = r.income - r.costs - r.summer;
    const card = $('#modal .mcard');
    card.innerHTML = '<h2>🏔️ Saison ' + r.season + ' beendet!</h2>' +
      '<div class="stars">' + starsHtml(r.rating) + '</div>' +
      '<div class="stats">' + stat('Gäste', fmtNum(r.guests)) + stat('Bester Tag', fmtNum(r.best)) +
      (isSandbox(G) ? '' : stat('Einnahmen', fmtMoney(r.income)) + stat('Betriebskosten', fmtMoney(r.costs)) + stat('Sommerwartung', fmtMoney(r.summer)) + stat('Gewinn', fmtMoney(profit))) + '</div>' +
      '<p class="muted">Über den Sommer ist der Schnee geschmolzen. Im Dezember geht es weiter – mit deinem Ruf von ' + (r.rating * 5).toFixed(1) + ' Sternen.</p>';
    const b = btn('❄️ Neue Saison starten', () => { $('#modal').hidden = true; G.speed = this.prevSpeed || 1; });
    b.classList.add('primary');
    card.appendChild(b);
    $('#modal').hidden = false;
    this.prevSpeed = G.speed || 1; G.speed = 0;
    for (let k = 0; k < 6; k++) { const c = View.cam; View.emit({ x: c.x + (Math.random() - 0.5) * 300, y: c.y - 80, vx: 0, vy: 0, life: 0.01, max: 1, k: 'spark' }); }
    Sound.play('fanfare');
  },

  ask(label, value) {
    return new Promise((res) => {
      const card = $('#modal .mcard');
      card.innerHTML = '<h2>' + escapeHtml(label) + '</h2>';
      const inp = el('input'); inp.value = value || ''; inp.maxLength = 30; card.appendChild(inp);
      const row = el('div', 'btnrow');
      const done = (v) => { $('#modal').hidden = true; res(v); };
      row.appendChild(btn('Abbrechen', () => done(null)));
      const ok = btn('OK', () => done(inp.value.trim())); ok.classList.add('primary'); row.appendChild(ok);
      card.appendChild(row);
      $('#modal').hidden = false;
      inp.focus(); inp.select();
      inp.onkeydown = (e) => { if (e.key === 'Enter') done(inp.value.trim()); };
    });
  },
  confirmDlg(title, text, okLabel) {
    return new Promise((res) => {
      const card = $('#modal .mcard');
      card.innerHTML = '<h2>' + title + '</h2><p>' + text + '</p>';
      const row = el('div', 'btnrow');
      const done = (v) => { $('#modal').hidden = true; res(v); };
      row.appendChild(btn('Abbrechen', () => done(false)));
      const ok = btn(okLabel || 'OK', () => done(true)); ok.classList.add('primary'); row.appendChild(ok);
      card.appendChild(row);
      $('#modal').hidden = false;
    });
  },
};

function stat(k, v) { return '<div class="st"><span>' + k + '</span><b>' + v + '</b></div>'; }
function btn(label, fn, cls) { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), label); b.onclick = fn; return b; }
function starsHtml(rep) {
  const s = rep * 5;
  let h = '';
  for (let i = 1; i <= 5; i++) h += s >= i - 0.25 ? '★' : s >= i - 0.75 ? '<span class="half">★</span>' : '<span class="off">★</span>';
  return '<span class="starbar">' + h + '</span> ' + s.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}
function drawChart(cv, vals, col, signed, fixedMax) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 300, H = 110;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const max = fixedMax || Math.max(1, ...vals.map(Math.abs));
  const min = signed ? Math.min(0, ...vals) : 0;
  const top = Math.max(max, signed ? Math.max(0, ...vals) : max);
  const range = (top - min) || 1;
  const zero = H - 14 - ((0 - min) / range) * (H - 24);
  ctx.strokeStyle = '#0002'; ctx.beginPath(); ctx.moveTo(0, zero); ctx.lineTo(W, zero); ctx.stroke();
  const bw = W / vals.length;
  vals.forEach((v, i) => {
    const y = H - 14 - ((v - min) / range) * (H - 24);
    ctx.fillStyle = v < 0 ? '#d6453a' : col;
    ctx.beginPath(); ctx.roundRect(i * bw + 2, Math.min(y, zero), bw - 4, Math.max(1, Math.abs(zero - y)), 3); ctx.fill();
  });
  ctx.fillStyle = '#5b4a3e'; ctx.font = '10px system-ui'; ctx.fillText(signed ? fmtMoney(top) : fmtNum(top), 2, 10);
}

const HELP_HTML = `
<div class="sub">So funktioniert's</div>
<ul class="help">
<li>☝️ <b>Ein Finger</b> verschiebt die Karte, <b>zwei Finger</b> zoomen. Mit der Maus geht es per Ziehen und Mausrad.</li>
<li>🚡 <b>Lifte</b>: Erst die Talstation, dann die Bergstation antippen. Gäste kommen nur, wenn ein Lift <b>im Tal</b> (vorne beim Dorf) startet.</li>
<li>⛷️ <b>Pisten</b>: Vom Lift-Ausstieg den Hang hinab ins Tal ziehen. Die Steilheit bestimmt die Farbe: blau, rot oder schwarz.</li>
<li>🔁 Eine Piste sollte in der Nähe einer Talstation oder im Tal enden, sonst bleiben die Gäste stecken.</li>
<li>🍲 <b>Hütten</b> neben den Pisten machen hungrige Gäste glücklich. Die Schirmbar lockt ab 14 Uhr zum Après-Ski.</li>
<li>❄️ <b>Schneekanonen</b> beschneien bei Frost nachts die Pisten. <b>Pistenraupen</b> beseitigen Buckel, und mit <b>Flutlicht</b> gibt es Nachtskilauf.</li>
<li>🌨️ Nach starkem Neuschnee droht Lawinengefahr. Eine <b>Pistenrettung</b> sprengt die Lawinen vorher ab.</li>
<li>💶 Den Preis für die Tageskarte stellst du unter Finanzen ein. Gute Bewertungen bringen mehr Gäste.</li>
</ul>`;
