'use strict';
// Bedienoberfläche

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
// Menü-Reiter: id, Symbol, Name
// Listen im Menü: nach Namen sortiert (Zahlen im Namen zählen als Zahl: „Piste 2“ vor „Piste 10“)
const NAME_ORDER = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const byName = (a, b) => NAME_ORDER.compare(a.name || '', b.name || '') || a.id - b.id;
// Problem-Symbole rechts vom Namen einer Listenzeile und ihre Erklärung in der aufgeklappten Karte (liftIssues/pathIssues)
const issueIcons = (iss) => iss.length ? '<span class="iss">' + iss.map((i) => '<span title="' + i[1] + '">' + i[0] + '</span>').join('') + '</span>' : '';
const issueText = (iss) => iss.map((i) => '<p class="warnt small">' + i[0] + ' <b>' + i[1] + ':</b> ' + i[2] + '</p>').join('');
const MENU_TABS = [['overview', '📊', 'Übersicht'], ['goals', '🎯', 'Aufgaben'], ['finance', '💶', 'Finanzen'], ['pisten', '⛷️', 'Pisten'], ['lifte', '🚡', 'Lifte'], ['gebaeude', '🏠', 'Gebäude'], ['village', '🏘️', 'Dorf'], ['events', '🎪', 'Events'], ['stats', '📈', 'Statistik'], ['log', '🔔', 'Meldungen'], ['game', '⚙️', 'Spiel']];
// Kasten mit Überschrift für die Menü-Reiter
function box(title, html, cls) { return '<section class="box' + (cls ? ' ' + cls : '') + '">' + (title ? '<h3>' + title + '</h3>' : '') + html + '</section>'; }
function signed(v) { return '<span class="' + (v >= 0 ? 'pos' : 'negt') + '">' + (v > 0 ? '+' : v < 0 ? '−' : '') + fmtMoney(Math.abs(v)) + '</span>'; }
function stat(k, v) { return '<div class="st"><span>' + k + '</span><b>' + v + '</b></div>'; }
function btn(label, fn, cls) { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), label); b.onclick = fn; return b; }
function bar(v, col) { return '<span class="bar"><i style="width:' + Math.round(clamp(v, 0, 1) * 100) + '%;background:' + (col || '#34c759') + '"></i></span>'; }
// Höhenprofil als kleine Grafik: pts = [[Strecke, Höhe, Farbe]], cable = optional [[Strecke, Höhe]]
function profileSvg(pts, cable, marks) {
  const W = 300, Hh = 58, d1 = pts[pts.length - 1][0] || 1;
  const ys = pts.map((p) => p[1]).concat(cable ? cable.map((p) => p[1]) : []);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), sy = (y) => Hh - 4 - (y - y0) / Math.max(1, y1 - y0) * (Hh - 14), sx = (d) => d / d1 * W;
  let area = 'M0,' + Hh + ' ' + pts.map((p) => 'L' + sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ') + ' L' + W + ',' + Hh + ' Z';
  let lines = '';
  for (let i = 0; i < pts.length - 1; i++) lines += '<line x1="' + sx(pts[i][0]).toFixed(1) + '" y1="' + sy(pts[i][1]).toFixed(1) + '" x2="' + sx(pts[i + 1][0]).toFixed(1) + '" y2="' + sy(pts[i + 1][1]).toFixed(1) + '" stroke="' + (pts[i][2] || '#0a84ff') + '" stroke-width="3" stroke-linecap="round"/>';
  if (cable) lines += '<polyline points="' + cable.map((p) => sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ') + '" fill="none" stroke="#1d1d1f" stroke-width="1.5" stroke-dasharray="4 3"/>';
  // gesetzte Punkte als Marken (HTML, damit sie rund bleiben)
  const mk = (marks || []).map(([d, y, cls, n]) => '<i class="pm ' + cls + '" style="left:' + (sx(d) / W * 100).toFixed(2) + '%;top:' + (sy(y) / Hh * 100).toFixed(2) + '%">' + n + '</i>').join('');
  return '<div class="profw"><svg class="prof" viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="none"><path d="' + area + '" fill="rgba(118,118,128,0.16)"/>' + lines + '</svg>' + mk +
    '<span class="pt">' + fmtNum(y1) + ' m</span><span class="pb">' + fmtNum(y0) + ' m</span></div>';
}
function starsHtml(rep) {
  const s = rep * 5; let h = '';
  for (let i = 1; i <= 5; i++) h += s >= i - 0.25 ? '★' : s >= i - 0.75 ? '<span class="half">★</span>' : '<span class="off">★</span>';
  return '<span class="starbar">' + h + '</span> ' + s.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}

const CATS = [
  { id: 'path', icon: '⛷️', name: 'Wege' },
  { id: 'lift', icon: '🚡', name: 'Lifte' },
  { id: 'build', icon: '🏠', name: 'Gebäude' },
  { id: 'land', icon: '🗺️', name: 'Land' },
  { id: 'natur', icon: '🌲', name: 'Natur' },
  { id: 'abriss', icon: '🧨', name: 'Abriss' },
  { id: 'view', icon: '👁️', name: 'Ansicht' },
];

// Handy hoch oder quer: Beim Bauen weicht die Bauleiste dem Hinweis, der eingeklappt startet (auch in style.css)
// Stufen der Gastro-Abdeckung (foodCover in nav.js), Farben in S3.FOOD_COL und .fsw in style.css
const FOOD_TXT = ['Freier Tisch nah', 'Weiter Weg', 'Hütte voll', 'Hütte fehlt'];
const SMALL_SCREEN = '(max-width: 520px), (max-height: 520px)';

const UI = {
  G: null, tool: null, cat: null, bcat: 'gastro', sheet: null, lastHud: 0, labels: new Map(),

  init() {
    for (const i of document.querySelectorAll('i[data-i]')) i.outerHTML = ICON(i.dataset.i, i.className);
    const tb = $('#toolbar');
    for (const c of CATS) {
      const b = el('button', 'tb', '<span class="i">' + ICON(c.id) + '</span><span class="t">' + c.name + '</span>');
      b.dataset.cat = c.id; b.onclick = () => this.openCat(c.id);
      tb.appendChild(b);
    }
    // Handy gedreht: Hinweis ein- oder ausgeklappt neu aufbauen
    if (window.matchMedia) { const mq = window.matchMedia(SMALL_SCREEN); if (mq.addEventListener) mq.addEventListener('change', () => this.hint()); }
    $('#b-play').onclick = () => this.togglePause();
    $('#b-speed').onclick = () => this.cycleSpeed();
    $('#b-skip').onclick = () => Game.skipDay();
    $('#skip .btn').onclick = () => Game.stopSkip();
    $('#b-menu').onclick = () => this.openMenu('overview');
    $('#b-sound').onclick = () => { Sound.toggle(); this.updateSoundBtn(); };
    this.updateSoundBtn();
    // Kompass: Tippen richtet nach Norden aus, langes Drücken setzt zusätzlich die Standardneigung
    // Die Dauer zählt nach den Zeitstempeln der Ereignisse (nicht nach einem Timer): Hängt der Browser kurz, wird ein
    // kurzes Tippen sonst fälschlich zum Langdruck. Der Timer gibt nur die Rückmeldung (Vibration).
    const cb = $('#b-compass');
    let lp = null, long = false, t0 = 0;
    cb.addEventListener('pointerdown', (e) => { long = false; t0 = e.timeStamp; clearTimeout(lp); lp = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(10); }, 500); });
    cb.addEventListener('pointerup', (e) => { clearTimeout(lp); if (t0 && e.timeStamp - t0 >= 500) { long = true; Input.north(0.62); } t0 = 0; });
    for (const ev of ['pointercancel', 'pointerleave']) cb.addEventListener(ev, () => { clearTimeout(lp); t0 = 0; });
    cb.onclick = () => { if (!long) Input.north(); long = false; };
    cb.oncontextmenu = (e) => e.preventDefault();
    // 2D/3D: Draufsicht oder schräger Blick (für alle, die die Kippgeste nicht finden)
    $('#b-tilt').onclick = () => { Input.tiltTo(S3.cam.pitch > 1.2 ? 0.62 : S3.pitchMax()); };
    $('#h-money').onclick = () => this.openMenu('finance');
    $('#h-date').onclick = () => this.openMenu('overview');
    $('#h-km').onclick = () => this.openMenu('pisten');
    $('#h-weather').onclick = () => this.openMenu('overview');
    $('#h-guests').onclick = () => this.openMenu('overview');
    $('#h-rating').onclick = () => this.openMenu('goals');
    $('#h-goal').onclick = () => this.openMenu('goals');
    $('#sheet .close').onclick = () => this.closeSheet();
    // Gastro-Übersicht (gastroHtml, wird laufend neu geschrieben): Karte öffnen, dort auf Wunsch zu einem Betrieb oder einer Strecke
    $('#sheet .sheet-body').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-food]'); if (!b || !this.G) return;
      const o = b.dataset.food === 'map' ? null : this.G.byId.get(+b.dataset.food);
      this.closeSheet(); this.showFood();
      if (o) { const [x, z] = this.objMid(o); S3.focus(x, z, o.kind === 'building' ? 900 : 1600); }
    });
    Bus.on((type, data) => this.onEvent(type, data));
    // Solange ein Schieberegler bedient wird, nichts neu aufbauen (sonst reißt das Ziehen ab)
    const isRange = (e) => e.target && e.target.matches && e.target.matches('input[type=range]');
    document.addEventListener('pointerdown', (e) => { if (isRange(e)) this.sliding = true; }, true);
    for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { if (this.sliding) { this.sliding = false; if (this.pendingHint) { this.pendingHint = false; this.hint(); } } }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.G && !Game.demo) Game.save(); });
    // iPhone/iPad: Die Bildschirmtastatur (Nickname, Gästebuch, Namen) schiebt die Seite hoch und lässt sie nach dem
    // Schließen manchmal verschoben stehen. Dann liegen Knöpfe sichtbar an einer anderen Stelle als dort, wo Tippen
    // ankommt – scheinbar reagiert nichts mehr. Die Seite selbst scrollt nie, also nach dem Tippen zurücksetzen.
    const unshift = () => { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return; if (window.scrollX || window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) { window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } };
    document.addEventListener('focusout', (e) => { if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) setTimeout(unshift, 120); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => setTimeout(unshift, 120));
    // Reiterleisten, die seitlich scrollen: auch mit dem Mausrad (senkrecht) bedienbar
    document.addEventListener('wheel', (e) => {
      const t = e.target.closest && e.target.closest('.tabs');
      if (!t || t.scrollWidth <= t.clientWidth + 1 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      t.scrollLeft += e.deltaY; e.preventDefault();
    }, { passive: false });
  },
  setGame(G) {
    this.G = G; this.foodView = false;
    this.cancelTool(); this.closeSheet(); S3.setOverlay(null); this.foodLegend();
    for (const [, l] of this.labels) l.remove(); this.labels.clear();
    $('#toolbar').hidden = false; $('#hud').hidden = false;
    this.updateHud(true);
  },

  // ---------- HUD ----------
  updateHud(force) {
    const G = this.G; if (!G) return;
    const now = performance.now();
    if (!force && now - this.lastHud < 200) return;
    this.lastHud = now;
    // 2D/3D-Knopf zeigt, wohin er umschaltet
    const tl = S3.cam.pitch > 1.2 ? '3D' : '2D';
    if (this._tiltLab !== tl) { this._tiltLab = tl; $('#b-tilt').textContent = tl; }
    // Texte und Klassen nur schreiben, wenn sie sich geändert haben: Jedes Schreiben (auch desselben Texts) macht die
    // Anordnung der Leiste ungültig, und die Abfrage der Höhe unten erzwänge sie dann fünfmal pro Sekunde neu
    const set = (sel, txt) => { const e = $(sel); if (e.textContent !== txt) e.textContent = txt; };
    const cls = (sel, c, on) => { const e = $(sel); if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
    if (!this.moneyAnim) set('#h-money b', isSandbox(G) ? '∞' : fmtMoney(G.money));
    cls('#h-money', 'neg', !isSandbox(G) && G.money < 0);
    set('#h-date b', fmtDate(seasonDate(G), true) + ' · ' + fmtTime(G.time));
    const kmTypes = G.season === 'winter' ? ['piste'] : ['wander', 'trail'];
    const km = G.paths.reduce((s, p) => s + (kmTypes.includes(p.type) ? p.len : 0), 0) / 1000;
    set('#h-km b', km.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km');
    const kmT = G.season === 'winter' ? 'Pistenkilometer' : 'Kilometer Wanderwege und Bike-Trails';
    if ($('#h-km').title !== kmT) $('#h-km').title = kmT;
    set('#h-weather span', WEATHER[G.weather].icon);
    set('#h-weather b', G.temp + '°');
    set('#h-guests b', fmtNum(G.skiers.reduce((s, k) => s + (k.st !== 'gone' ? k.k : 0), 0)));
    set('#h-rating b', (Math.round(G.reputation * 50) / 10).toLocaleString('de-DE', { minimumFractionDigits: 1 }));
    if (force || now - (this.goalT || 0) > 700) { this.goalT = now; this.updateGoalPill(); }
    const ps = G.speed === 0 ? 'play' : 'pause';
    if ($('#b-play').dataset.s !== ps) { $('#b-play').dataset.s = ps; $('#b-play').innerHTML = ICON(ps); }
    cls('#b-play', 'pulse', G.speed === 0);
    set('#b-speed', (G.speed || this.prevSpeed || 1) + '×');
    this.updateSoundBtn();
    this.syncHudH();
    if (this.sheet && this.sheet.live && now - (this.sheet.t || 0) > 700) { this.sheet.t = now; this.refreshSheet(false); }
    Tutorial.check(G);
  },
  // Stumm-Knopf oben: schaltet allen Ton (Klänge, Umgebung, Musik) aus und wieder ein
  updateSoundBtn() {
    const b = $('#b-sound'), s = Sound.on ? 'sound' : 'mute';
    if (b.dataset.s === s) return;
    b.dataset.s = s; b.innerHTML = ICON(s);
    b.setAttribute('aria-label', Sound.on ? 'Ton aus' : 'Ton an'); b.title = Sound.on ? 'Ton aus' : 'Ton an';
  },
  togglePause() {
    const G = this.G; if (!G || Game.viewing) return; // fremdes Skigebiet: Zeit läuft fest mit 1×
    if (G.speed) { this.prevSpeed = G.speed; G.speed = 0; } else G.speed = this.prevSpeed || 1;
    this.updateHud(true);
  },
  cycleSpeed() {
    const G = this.G; if (!G || Game.viewing) return; // fremdes Skigebiet: Zeit läuft fest mit 1×
    const cur = G.speed || this.prevSpeed || 1;
    G.speed = cur === 1 ? 2 : cur === 2 ? 4 : cur === 4 ? 8 : 1;
    this.prevSpeed = G.speed;
    this.updateHud(true);
  },

  // ---------- Schwebende Beschriftungen ----------
  updateLabels() {
    const G = this.G; if (!G) return;
    // steht die Kamera, genügt es fünfmal pro Sekunde (die Texte ändern sich langsam, die Lage auf dem Bild gar nicht)
    const c = S3.cam, now = performance.now(), key = c.x + '|' + c.y + '|' + c.z + '|' + c.dist + '|' + c.pitch + '|' + c.yaw + '|' + S3.W + '|' + S3.H;
    if (key === this.lblKey && now - (this.lblAt || 0) < 200) return;
    this.lblKey = key; this.lblAt = now;
    const want = new Map(), food = S3.overlay === 'food';
    if (food) this.foodLabels(want);
    if (!food) for (const l of G.lifts) {
      const q = l.queue ? l.queue.reduce((s, k) => s + k.k, 0) : 0;
      let txt = '', cls = 'lbl';
      if (l.build) { txt = '🏗️ ' + l.build.days + ' T'; cls += ' warn'; }
      else if (l.broken > 0) { txt = '🔧'; cls += ' bad'; }
      else if (!liftSeasonOk(G, l) && G.season === 'summer') continue;
      else if (!liftWindOk(G, l) && l.open) { txt = '🌬️'; cls += ' warn'; }
      else if (q >= 12) { txt = '⏳ ' + q; cls += q > 60 ? ' bad' : ' warn'; }
      else if (l.deadEnd || l.noReturn) { txt = '⚠️'; cls += ' warn'; }
      if (!txt) continue;
      want.set('l' + l.id, { x: l.a.x, y: th(G, l.a.x, l.a.z) + 18, z: l.a.z, txt, cls, obj: l });
    }
    for (const b of G.buildings) if (b.build && !want.has('b' + b.id)) want.set('b' + b.id, { x: b.x, y: b.y + 16, z: b.z, txt: '🏗️ ' + b.build.days + ' T', cls: 'lbl warn', obj: b });
    if (!food) for (const p of G.paths) if (p.deadEnd && p.type !== 'rodel') {
      const e = p.type === 'tour' ? p.pts[0] : p.pts[p.pts.length - 1];
      want.set('p' + p.id, { x: e.x, y: e.y + 10, z: e.z, txt: '⚠️ Sackgasse', cls: 'lbl warn', obj: p });
    }
    // Gipfelkreuze: Name und Höhe, sobald man nahe genug herangeht
    if (c.dist < 1300 && S3.crossList) for (const k of S3.crossList) {
      if (Math.hypot(k.x - c.x, k.z - c.z) > 900) continue;
      want.set('g' + Math.round(k.x) + '_' + Math.round(k.z), { x: k.x, y: (k.y || th(G, k.x, k.z)) + 10, z: k.z, txt: '✝ ' + (k.name ? k.name + ' · ' : 'Gipfel · ') + fmtNum(k.ele) + ' m', cls: 'lbl peak' });
    }
    if (!this.tool) Fahrt.schilder(want);
    if (this.tool && this.tool.kind === 'land') {
      for (let p = 0; p < PARCELS * PARCELS; p++) {
        if (G.owned[p]) continue;
        const r = parcelRect(p), x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
        want.set('c' + p, { x, y: th(G, x, z) + 40, z, txt: (parcelBuyable(G, p) ? '🛒 ' : '🔒 ') + fmtMoney(parcelPrice(p, G)), cls: 'lbl land' + (parcelBuyable(G, p) ? '' : ' off'), parcel: p });
      }
    }
    for (const [k, l] of this.labels) if (!want.has(k)) { l.remove(); this.labels.delete(k); }
    for (const [k, w] of want) {
      let e = this.labels.get(k);
      if (!e) {
        e = el('div', w.cls); $('#labels').appendChild(e); this.labels.set(k, e);
        e.onclick = () => { if (w.parcel !== undefined) this.showParcel(w.parcel); else if (w.fahrt) Fahrt.vonSchild(w.fahrt); else if (w.obj) this.selectObj(w.obj); };
      }
      if (e.textContent !== w.txt) e.textContent = w.txt;
      if (e.className !== w.cls) e.className = w.cls;
      const s = S3.toScreen(w.x, w.y, w.z), disp = s.vis ? '' : 'none';
      const tf = 'translate(' + Math.round(s.x) + 'px,' + Math.round(s.y) + 'px) translate(-50%,-100%)';
      if (e._disp !== disp) { e._disp = disp; e.style.display = disp; }
      if (e._tf !== tf) { e._tf = tf; e.style.transform = tf; }
    }
  },

  // ---------- Meldungen ----------
  toast(text, kind = 'info', at, ms = 4800) {
    const box = $('#toasts');
    const t = el('div', 'toast ' + kind, text);
    if (at) { t.classList.add('link'); t.onclick = () => { S3.focus(at.x, at.z, Math.min(S3.cam.dist, 700)); t.remove(); }; }
    box.prepend(t);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
    return t;
  },
  // Aktion abgelehnt: Hinweis zeigen und für die Spielauswertung merken (was: lift, weg, gebaeude, land, dorf, event …;
  // grund: geld, platz, gesperrt …, ohne Angabe aus dem Text abgeleitet)
  deny(text, was, grund, typ) { this.toast(text, 'warn'); Track.nein(was, grund || Track.grund(text), typ); },
  onEvent(type, d) {
    const G = this.G;
    if (!G || Game.demo) return;
    if (type === 'message') this.toast(escapeHtml(d.text), d.kind, d.at);
    else if (type === 'dayEnd') {
      const profit = d.income - d.costs;
      let txt = '🌙 <b>Tag ' + (d.d + 1) + '</b>: ' + fmtNum(d.guests) + ' Gäste';
      if (!isSandbox(G)) txt += ' · <span class="' + (profit >= 0 ? 'pos' : 'negt') + '">' + (profit >= 0 ? '+' : '') + fmtMoney(profit) + '</span>';
      if (d.sat !== null) txt += ' · 😊 ' + Math.round(d.sat) + ' %';
      if (d.T && d.T.injured) txt += ' · 🚑 ' + d.T.injured + (d.T.injured === 1 ? ' Unfall' : ' Unfälle');
      this.toast(txt, 'day', null, 6000);
      if (d.cmp && d.cmp.length && d.sat !== null && d.sat < 72) {
        const c = COMPLAINTS[d.cmp[0]];
        this.toast('🗣️ Gäste klagen über ' + d.cmp.map((k) => COMPLAINTS[k].icon + ' <b>' + COMPLAINTS[k].text + '</b>').join(' und ') + '.<br><small>Tipp: ' + c.tip + '</small>', 'warn', null, 8000);
      }
      Game.save();
    } else if (type === 'day') {
      const w = WEATHER[G.weather];
      let t = w.icon + ' ' + w.name + ', ' + G.temp + ' °C';
      if (G.newSnow) t += ', ' + G.newSnow + ' cm Neuschnee';
      if (G.wind > 60) t += ', Wind ' + G.wind + ' km/h';
      if (G.forecast && G.forecast.total) t += ' · erwartet: ' + fmtNum(G.forecast.total) + ' Gäste';
      if (G.wq && G.wq.length) t += '<br><small>Vorhersage: ' + G.wq.map((w) => WEATHER[w.weather].icon).join(' ') + '</small>';
      if (G.day > 0 || G.history.length) this.toast(t, 'info');
      if (G.plan && G.plan.reason && G.lifts.length) this.toast('ℹ️ ' + escapeHtml(G.plan.reason), 'warn');
      const hn = holidayName(seasonDate(G));
      if (hn && G.day > 0 && !holidayName(seasonDate(G, G.day - 1))) this.toast('🎉 ' + hn + ' – jetzt kommen mehr Gäste!', 'good');
      for (const l of G.lifts) if (!liftWindOk(G, l) && l.open && liftSeasonOk(G, l)) this.toast('🌬️ Sturm: ' + escapeHtml(l.name) + ' bleibt heute zu.', 'warn');
      S3.renderSplat();
      S3.syncAll();
      this.refreshSheet();
    } else if (type === 'built') {
      S3.syncAll(); S3.renderSplat();
      const vf = villageFocus(), x = d.kind === 'lift' ? d.a.x : d.kind === 'village' ? vf.x : d.x, z = d.kind === 'lift' ? d.a.z : d.kind === 'village' ? vf.z : d.z;
      S3.sparkle(x, z); Sound.play('fanfare');
    } else if (type === 'goal') {
      if (Game.viewing) return;
      this.boardToast('🎁 Ziel erreicht: <b>' + escapeHtml(d.text) + '</b> – Prämie abholen', 6500);
      Sound.play('fanfare');
    } else if (type === 'task') {
      if (Game.viewing) return;
      if (d.state === 'ok') this.boardToast('📋 Auftrag erfüllt: ' + d.icon + ' <b>' + escapeHtml(d.text) + '</b> <small>(Prämie am Saisonende)</small>', 6500);
      else if (d.state === 'lost') this.boardToast('📋 Auftrag verfehlt: ' + d.icon + ' ' + escapeHtml(d.text), 6500, 'warn');
      else if (d.state === 'half') this.boardToast('📋 Halbzeit: ' + d.ok + ' von ' + d.n + (d.n === 1 ? ' Auftrag' : ' Aufträgen') + ' erfüllt' + (d.on ? ', ' + d.on + ' auf Kurs' : '') + '.', 6500, 'info');
    } else if (type === 'wish') {
      if (Game.viewing) return;
      const c = COMPLAINTS[d.id];
      if (d.state === 'new') this.boardToast('<b>Schorsch:</b> Seit Tagen klagen die Gäste über ' + c.icon + ' <b>' + c.text + '</b>. Schaffen wir ' + WISH_OK + ' Tage ohne diese Beschwerde?<br><small>Tipp: ' + c.tip + '</small>', 9000, 'info').classList.add('schorsch-t');
      else if (d.state === 'ok') { this.boardToast('💬 Gästewunsch erfüllt: keine Klagen mehr über <b>' + c.text + '</b> – Prämie abholen', 7000); Sound.play('fanfare'); }
      else this.boardToast('💬 Der Gästewunsch (' + c.text + ') hat diesmal nicht geklappt.', 6000, 'warn');
    } else if (type === 'seasonEnd') { if (Game.viewing) this.toast('🏁 Die Saison ist zu Ende.', 'info'); else this.seasonReport(d); }
    else if (type === 'tracks') S3.tracksDirty = true;
    else if (type === 'blast') { for (const b of G.buildings) if (b.type === 'sprengmast') S3.puff(b.x, b.z + 35, 25, 16); for (const p of G.paths.filter((q) => q.type === 'piste' && q.diff >= 2).slice(0, 3)) S3.puff(p.pts[0].x, p.pts[0].z - 60, 30, 18); Sound.play('boom'); }
    else if (type === 'avalanche') { if (Math.random() < 0.7) S3.puff(d.x + (Math.random() - 0.5) * 30, d.z + (Math.random() - 0.5) * 30, 4, 22); }
    else if (type === 'fall') { if (Math.random() < 0.5) S3.puff(d.x, d.z, 5, 3); }
    else if (type === 'fireworks') { for (let i = 0; i < 12; i++) setTimeout(() => { const p = pick(G.paths.filter((q) => q.night) .concat(G.paths)); if (p) S3.firework(p.pts[0].x, p.pts[0].z); Sound.play('pop'); }, i * 450); }
    else if (type === 'eventShow') this.eventPrompt(d.id);
    else if (type === 'liftsClose') { if (G.lifts.length && G.season === 'winter') this.toast('🔔 16:30 – Liftschluss' + (G.nightLifts ? ' (Flutlicht-Lifte fahren bis 21 Uhr)' : '') + '.', 'info'); }
  },

  // ---------- Events ansehen ----------
  // Die Schau eines Events beginnt: fragen, ob man zusehen möchte (das Spiel steht, solange der Dialog offen ist).
  // Ist gerade kein Platz für eine Frage (anderer Dialog, Tag wird vorgespult, Selbstfahrt, Foto), nur ein Hinweis zum Antippen.
  eventPrompt(id) {
    const G = this.G, ev = G.activeEvent;
    if (!ev || ev.id !== id || Bench.on) return;
    const E = EVENTS[id], spot = eventSpot(G, id);
    if (!spot) return;
    const title = E.icon + ' ' + escapeHtml(eventTitle(ev));
    if (Game.viewing || Game.skipping || Ride.active || Photo.active || !$('#modal').hidden) { this.toast(title + ' beginnt – tippe hier, um hinzuschauen.', 'good', spot, 9000); return; }
    this.confirmDlg(title, EVENT_TEASER[id] + ' Möchtest du zusehen?', '👀 Ansehen', 'Später').then((yes) => { Track.ev('event', { id, aktion: yes ? 'zusehen' : 'spaeter' }); if (yes) this.watchEvent(); });
  },
  // In die Vogelperspektive über dem Event fliegen; schnelles Spieltempo für die Dauer der Schau auf normal stellen
  watchEvent() {
    const G = this.G;
    if (!Show.watch(G)) return;
    if (this.sheet) this.closeSheet();
    if (!Game.viewing && G.speed !== 1) { this.watchSpeed = G.speed; G.speed = 1; }
    if (eventShowOn(G)) this.toast('👀 Im Menü unter „Events“ kommst du jederzeit wieder hierher.', 'info', null, 6000);
  },
  // Schau vorbei: das vorher gewählte Tempo wiederherstellen, wenn der Spieler es inzwischen nicht selbst geändert hat
  showOver() {
    const G = this.G;
    if (G && this.watchSpeed > 1 && G.speed === 1) G.speed = this.watchSpeed;
    this.watchSpeed = 0;
  },

  // ---------- Bauleiste ----------
  openCat(id) {
    const G = this.G;
    Track.count('kat_' + id);
    if (id === 'abriss') { this.setTool({ kind: 'bulldoze' }); this.closeTray(); this.markCat('abriss'); return; }
    if (id === 'land') { this.setTool({ kind: 'land' }); this.closeTray(); this.markCat('land'); return; }
    if (this.cat === id && !$('#tray').hidden) { this.closeTray(); return; }
    this.cat = id; this.markCat(id);
    const tray = $('#tray'); tray.innerHTML = '';
    const items = [];
    const W = G.season === 'winter';
    if (id === 'path') for (const k in PATHS) {
      const d = PATHS[k];
      const off = d.season === 'summer' && W ? ' (Sommer)' : d.season === 'winter' && !W && k !== 'piste' ? ' (Winter)' : '';
      const locked = unlockLocked(G, d);
      items.push({ name: d.name + off, price: locked ? this.lockShort(d) : d.attraction ? 'ab ' + fmtMoney(d.base) : (d.perM2 * d.defW * 1000 / 1000).toFixed(0) + ' €/m', icon: d.icon, off: locked, action: locked ? () => this.lockToast(d, 'weg', k) : null, tool: { kind: 'path', type: k, width: d.defW } });
    }
    if (id === 'lift') {
      const tabs = el('div', 'tabs traytabs');
      this.lcat = this.lcat || 'sessel';
      for (const [c, n] of LIFT_GROUPS) { const b = el('button', this.lcat === c ? 'on' : '', n); b.onclick = () => { this.lcat = c; this.cat = null; this.openCat('lift'); }; tabs.appendChild(b); }
      tray.appendChild(tabs);
      for (const k in LIFTS) {
        const d = LIFTS[k]; if (d.group !== this.lcat) continue;
        const locked = d.minStars && !isSandbox(G) && G.reputation * 5 < d.minStars - 0.05;
        items.push({ name: d.name, price: (locked ? '🔒 ab ' + String(d.minStars).replace('.', ',') + ' ★' : fmtNum(d.cap) + ' P/h · ab ' + fmtMoney(liftCost(d, d.minLen, []))), lthumb: k, sub: MAKERS[d.maker], tool: { kind: 'lift', type: k } });
      }
    }
    if (id === 'build') {
      const tabs = el('div', 'tabs traytabs');
      for (const [c, n] of BCATS) { const b = el('button', this.bcat === c ? 'on' : '', n); b.onclick = () => { this.bcat = c; this.cat = null; this.openCat('build'); }; tabs.appendChild(b); }
      tray.appendChild(tabs);
      for (const k in BUILDINGS) { const d = BUILDINGS[k]; if (d.cat !== this.bcat) continue; const locked = unlockLocked(G, d); items.push({ name: d.name + (d.closed === G.season ? ' ☀️' : ''), price: locked ? this.lockShort(d) : fmtMoney(d.cost), bthumb: k, off: locked, action: locked ? () => this.lockToast(d, 'gebaeude', k) : null, tool: d.zip ? { kind: 'zip', type: k } : { kind: 'building', type: k } }); }
      // Dorfausbau: Infrastruktur, die die Gemeinde baut (kein Bauplatz nötig)
      if (this.bcat === 'dorf') {
        const V = G.village;
        for (const vid of this.villageIds()) {
          const st = this.villageState(vid), P = st.P;
          items.push({ name: P.name + (st.max > 1 && !st.done ? ' (Stufe ' + P.lv + ')' : ''), icon: P.icon, price: st.done ? '✅ fertig' : st.busy ? '🏗️ noch ' + V.proj.days + ' T.' : st.locked ? '🔒 ab ' + P.minStars + ' ★' : fmtMoney(P.cost), off: st.done || st.busy || st.locked || !!V.proj, action: () => this.villageBuildDlg(vid) });
        }
        items.push({ name: 'Dorf & Anreise', price: fmtNum(V.houses) + ' Häuser', icon: '🏘️', action: () => { this.closeTray(); this.markCat(null); this.openMenu('village'); } });
      }
    }
    if (id === 'natur') {
      items.push({ name: 'Bäume pflanzen', price: TREE_COST + ' €/Baum', icon: '🌲', tool: { kind: 'trees', mode: 'plant' } });
      items.push({ name: 'Bäume fällen', price: TREE_CUT + ' €/Baum', icon: '🪓', tool: { kind: 'trees', mode: 'cut' } });
    }
    if (id === 'view') {
      const views = [['', '🏔️', 'Normal'], ['snow', '❄️', 'Schneehöhe'], ['groom', '〰️', 'Präparierung'], ['food', '🍲', 'Gastronomie'], ['valley', '🟩', 'Talboden'], ['land', '🗺️', 'Grundstücke']];
      for (const [k, ic, n] of views) items.push({ name: n, price: S3.overlay === k || (!S3.overlay && !k) ? 'aktiv' : '', icon: ic, action: () => { this.closeTray(); this.markCat(null); this.foodView = false; if (k === 'food') this.showFood(); else { S3.setOverlay(k || null); this.foodLegend(); } } });
      items.push({ name: 'Fotomodus', price: 'Bild speichern', icon: '📷', action: () => { this.closeTray(); this.markCat(null); Photo.open(); } });
      items.push({ name: 'Dorf & Anreise', price: (G.village ? G.village.houses : 0) + ' Häuser', icon: '🏘️', action: () => { this.closeTray(); this.markCat(null); this.openMenu('village'); } });
    }
    const row = el('div', 'cards');
    for (const it of items) {
      const card = el('button', 'card' + (it.off ? ' off' : ''));
      if (it.bthumb) card.appendChild(Thumbs.building(it.bthumb)); else if (it.lthumb) card.appendChild(Thumbs.lift(it.lthumb)); else card.appendChild(el('div', 'ic', it.icon));
      card.appendChild(el('div', 'nm', escapeHtml(it.name)));
      if (it.sub) card.appendChild(el('div', 'mk', escapeHtml(it.sub)));
      card.appendChild(el('div', 'pr', escapeHtml(it.price)));
      card.onclick = () => { if (it.action) it.action(); else { this.setTool({ ...it.tool }); this.closeTray(); } };
      row.appendChild(card);
    }
    tray.appendChild(row);
    tray.hidden = false;
    Tutorial.check(G);
  },
  closeTray() { $('#tray').hidden = true; if (!this.tool) this.markCat(null); },
  markCat(id) { for (const b of document.querySelectorAll('#toolbar .tb')) b.classList.toggle('on', b.dataset.cat === id); },

  setTool(t) {
    this.tool = t;
    this.closeSheet();
    S3.clearGhost();
    if (t.kind === 'lift' || t.kind === 'zip' || (t.kind === 'building' && BUILDINGS[t.type].valley)) S3.setOverlay('valley');
    else if (t.kind === 'land') S3.setOverlay('land');
    else if (this.foodTool()) S3.setOverlay('food'); // Hütte: zeigen, welche Strecken Gäste ohne freien Tisch haben
    else if (S3.overlay === 'valley' || S3.overlay === 'land' || S3.overlay === 'food') S3.setOverlay(null);
    this.foodLegend();
    if (t.kind === 'building') t.rot = S3.cam.yaw;
    S3.showRadii(t.kind === 'building' || t.kind === 'zip' ? t.type : null);
    S3.setPlan(t.kind === 'path' || t.kind === 'lift' || t.kind === 'building' || t.kind === 'zip');
    if (t.kind === 'lift' && !t.opts) t.opts = { extras: [] }; // Farbe gilt für das ganze Gebiet (Lifte-Reiter)
    if (t.kind === 'path' && !t.ctrl) this.replan();
    this.hint();
    Tutorial.check(this.G);
  },
  cancelTool() {
    this.tool = null; this.drag = null;
    S3.clearGhost(); S3.setPlan(false); S3.showRadii(null);
    if (S3.foodPv) S3.previewFood(null);
    if (this.foodView) S3.setOverlay('food'); else if (S3.overlay === 'valley' || S3.overlay === 'land' || S3.overlay === 'food') S3.setOverlay(null);
    this.foodLegend();
    $('#hint').hidden = true; this.syncHudH();
    this.closeTray(); this.markCat(null);
  },
  // Höhe der oberen Leiste (--hudh: Kompass, 2D-Knopf, Meldungen, Tutorial darunter). Auf dem Handy zeigt sie beim Bauen
  // nur das Geld (style.css): Beim Ein- und Ausblenden des Bauhinweises sofort nachziehen, sonst springt der Kompass später
  syncHudH() {
    const hh = $('#hud').offsetHeight;
    if (hh && hh !== this.hudH) { this.hudH = hh; document.documentElement.style.setProperty('--hudh', (hh + 6) + 'px'); }
  },

  // ---------- Hinweisleiste ----------
  hint() {
    const t = this.tool, h = $('#hint'), G = this.G;
    if (!t) { if (!h.hidden) { h.hidden = true; this.syncHudH(); } return; }
    if (this.sliding) { this.pendingHint = true; return; }
    const txt = $('#hint .hint-text'), ex = $('#hint .hint-extra'), btns = $('#hint .hint-btns');
    ex.innerHTML = ''; btns.innerHTML = '';
    let s = '';
    const ok = (label, fn, cls = 'ok') => { const b = el('button', cls, label); b.onclick = fn; btns.appendChild(b); return b; };
    if (t.kind === 'path') {
      const d = PATHS[t.type];
      if (d.season === 'summer' && G.season === 'winter') s = '<small>⚠️ Wird erst im Sommer genutzt.</small> ';
      if (!t.ctrl || !t.ctrl.length) s += d.icon + ' <b>' + d.name + ':</b> <span class="more">' + d.desc + '</span><br><small>' + (d.flat ? '📍 Tippe den ersten Punkt – dort ist der Parkplatz der Langläufer. Für eine Runde setze den letzten Punkt neben den ersten.' : '📍 Tippe den ersten Punkt. Grüne Kreise = Bergstationen (Start), blaue = Talstationen (Ziel); Punkte in der Nähe docken an.') + '</small>';
      else if (t.ctrl.length === 1) {
        s += d.icon + ' <b>Start gesetzt</b>' + (t.snaps && t.snaps[0] ? ' – 🔗 ' + escapeHtml(t.snaps[0]) : '') + '<br><small>' + (d.flat ? 'Tippe den nächsten Punkt – die Loipe darf auch flach sein.' : 'Tippe den nächsten Punkt weiter unten am Hang.') + '</small>';
        ok('↶', () => this.undoPoint(), 'sec').title = 'Punkt zurück';
      } else {
        const p = t.plan;
        if (p && p.ok) {
          s += (t.type === 'piste' ? '<span class="dot" style="background:' + DIFF[p.diff].col + '"></span><b>' + DIFF[p.diff].name + '</b>' : d.icon + ' <b>' + d.name + '</b>') +
            ' · ' + fmtNum(p.len) + ' m · ' + (d.flat ? (p.loop ? '🔁 Runde' : '↔ hin und zurück') + ' · ↗ ' + fmtNum(p.climb || 0) + ' Hm' : '↓ ' + fmtNum(p.drop) + ' Hm' + (t.type === 'wander' && p.climb >= 5 ? ' · ↗ ' + fmtNum(p.climb) + ' Hm' : '')) + ' · <b>' + fmtMoney(p.cost) + '</b>' +
            (p.gal && p.gal.length ? ' (inkl. ' + (p.gal.length > 1 ? p.gal.length + ' Galerien' : 'Galerie') + ' ' + fmtMoney(p.gal.length * GALLERY_COST) + ')' : '') +
            (p.bridges && p.bridges.length ? ' (inkl. ' + (p.bridges.length > 1 ? p.bridges.length + ' Brücken' : 'Brücke') + ' ' + fmtMoney(bridgeCost(p.bridges, p.width)) + ')' : '') +
            (canAfford(G, p.cost) ? '' : ' <span class="negt">zu teuer</span>');
          const ends = [], sn = p.reversed ? (t.snaps || []).slice().reverse() : t.snaps || [];
          if (sn[0]) ends.push('Start: ' + escapeHtml(sn[0]));
          if (sn[sn.length - 1]) ends.push('Ende: ' + escapeHtml(sn[sn.length - 1]));
          if (!d.flat && inValley(G, p.pts[p.pts.length - 1].x, p.pts[p.pts.length - 1].z)) ends.push('endet im Tal ✅');
          if (ends.length) s += '<br><small>🔗 ' + ends.join(' · ') + '</small>';
          s += this.housesHtml(p);
        } else if (p) {
          s += '⚠️ ' + escapeHtml(p.err);
          if (p.uphill) s += '<br><small>💡 ' + this.slopeTip(t, p) + '</small>';
        }
        s += '<br><small class="tipline">Strecke antippen: Punkt einfügen · daneben: verlängern · Punkt antippen: auswählen/entfernen · ziehen: verschieben</small>';
        if (p && p.pts && p.pts.length > 2) {
          let dist = 0; const pr = [], cum = [];
          const seg = p.slope || slopeInfo(p.pts).seg;
          p.pts.forEach((q, i) => {
            if (i) dist += Math.hypot(q.x - p.pts[i - 1].x, q.z - p.pts[i - 1].z);
            cum.push(dist);
            pr.push([dist, q.y, t.type === 'piste' ? DIFF[slopeClass(seg[i])].col : '#0a84ff']);
          });
          // gesetzte Punkte auf dem Profil (nächster Streckenpunkt)
          const marks = t.ctrl.map(([cx, cz], ci) => {
            const end = p.reversed ? t.ctrl.length - 1 - ci : ci; // oben anfangen, auch wenn bergauf gezeichnet wurde
            let bk = 0, bd = Infinity;
            p.pts.forEach((q, k) => { const d = (q.x - cx) ** 2 + (q.z - cz) ** 2; if (d < bd) { bd = d; bk = k; } });
            return [cum[bk], p.pts[bk].y, (t.snaps && t.snaps[ci] ? 'snap' : '') + (end === 0 ? ' first' : end === t.ctrl.length - 1 ? ' last' : ''), ci + 1];
          });
          ex.insertAdjacentHTML('beforeend', profileSvg(pr, null, marks));
          if (t.type === 'piste') ex.insertAdjacentHTML('beforeend', '<div class="leg" title="Die Farbe der Piste richtet sich nach der überwiegenden Steilheit"><span><i style="background:' + DIFF[1].col + '"></i>≤ ' + Math.round(DIFF_LIM[0] * 100) + ' %</span><span><i style="background:' + DIFF[2].col + '"></i>≤ ' + Math.round(DIFF_LIM[1] * 100) + ' %</span><span><i style="background:' + DIFF[3].col + '"></i>steiler</span>' + (p.ok ? '<span>max. ' + Math.round(p.maxSlope * 100) + ' %</span>' : '') + '</div>');
        }
        if (d.width[0] !== d.width[1]) {
          const lab = el('label', 'wslider', 'Breite <b>' + t.width + ' m</b>');
          const r = el('input'); r.type = 'range'; r.min = d.width[0]; r.max = d.width[1]; r.value = t.width;
          r.oninput = () => { t.width = +r.value; lab.querySelector('b').textContent = t.width + ' m'; this.replan(true, true); };
          r.onchange = () => this.hint();
          lab.appendChild(r); ex.appendChild(lab);
        }
        if (t.sel !== null && t.sel !== undefined && t.ctrl[t.sel]) {
          s = '<b>Punkt ' + (t.sel + 1) + ' ausgewählt</b>' + (t.snaps && t.snaps[t.sel] ? ' · 🔗 ' + escapeHtml(t.snaps[t.sel]) : '') + ' <small class="more">– 🗑 entfernt ihn, Tippen daneben hebt die Auswahl auf</small><br>' + s;
          ok('🗑', () => this.removePoint(t.sel), 'sec danger').title = 'Punkt entfernen';
        } else ok('↶', () => this.undoPoint(), 'sec').title = 'Punkt zurück';
        if (p && p.ok && canAfford(G, p.cost)) ok(t.editOf ? '✓ Übernehmen' : '✓ Bauen', () => this.confirm());
      }
    } else if (t.kind === 'lift') {
      const d = LIFTS[t.type];
      if (!t.a) s = d.icon + ' <b>' + d.name + ':</b> ' + (this.isTouch() ? 'Tippe die <b>Talstation</b>, dann weiter oben die <b>Bergstation</b>. Ziehen verschiebt die Karte.' : 'Ziehe von der Talstation den Hang hinauf (oder tippe nacheinander Tal- und Bergstation).') + (G.lifts.some((l) => liftValley(G, l)) ? '' : '<br><small>Der erste Lift sollte im <b>grünen Talboden</b> starten.</small>');
      else if (!t.plan) s = d.icon + ' Jetzt die <b>Bergstation</b> antippen.';
      else this.liftPanel(t, ex, ok), s = this.liftHead;
    } else if (t.kind === 'zip') {
      const d = BUILDINGS[t.type];
      if (!t.a) s = '🤸 <b>' + d.name + ':</b> Erst die <b>Startplattform</b> oben antippen, dann die <b>Landung</b> unten. <small class="more">' + escapeHtml(d.desc.replace(/^.*?unten\. /, '')) + '</small>';
      else if (!t.b) s = '🤸 Start gesetzt – jetzt die <b>Landung</b> weiter unten antippen (im Tal oder direkt an einem Weg).';
      else {
        const p = t.plan;
        s = p && p.ok ? '🤸 <b>' + d.name + '</b> · ' + fmtNum(p.len) + ' m · ↓ ' + fmtNum(p.drop) + ' Hm · Gefälle ' + Math.round(p.grade * 100) + ' % · <b>' + fmtMoney(p.cost) + '</b>' + (p.trees.length ? ' (inkl. ' + p.trees.length + ' Bäume roden)' : '') + (canAfford(G, p.cost) ? '' : ' <span class="negt">– zu teuer!</span>')
          : '⚠️ ' + escapeHtml(p ? p.err : '') + (p && p.len ? ' <small>(' + fmtNum(p.len) + ' m, Gefälle ' + Math.round(p.grade * 100) + ' %)</small>' : '');
        if (p && p.ok) {
          s += '<br>' + this.buildTimeHtml(p);
          s += '<br>' + (p.offRoute ? '<small class="warnt">⚠️ Start liegt abseits der Wege: Wanderer steigen nur ein, wenn ihr Weg höchstens ca. ' + Math.round(buildingReach({ type: t.type })) + ' m an der Startplattform vorbeiführt.</small>' : '<small class="pos">✅ Am Start kommen Wanderer vorbei.</small>');
          if (p.days || t.express) this.expressChip(t, ex, () => this.rezip());
        }
        s += '<br><small class="tipline">Weiterer Tipp versetzt die zuletzt gesetzte Plattform · Plattformen ziehen zum Verschieben</small>';
        if (p && p.ok && canAfford(G, p.cost)) ok('✓ ' + (t.moveOf ? 'Versetzen' : 'Bauen'), () => this.confirm());
      }
    } else if (t.kind === 'building') {
      const d = BUILDINGS[t.type], food = this.foodPreviewTool();
      if (!t.plan && t.count) s = '✅ <b>' + t.count + ' × ' + d.name + '</b> aufgestellt. Tippe auf den nächsten Bauplatz – mit ✕ bist du fertig.';
      else if (!t.plan) s = (d.closed === G.season ? '<small>⚠️ Im Winter geschlossen, öffnet im Sommer.</small> ' : '') + '🏗️ <b>' + d.name + ':</b> Tippe auf einen Bauplatz' + (food === null && this.foodTool() && G.paths.length ? ' – am besten an einer violetten oder roten Strecke' : '') + '. <small class="more">' + escapeHtml(d.desc) + (d.repeat ? ' Du kannst mehrere nacheinander aufstellen.' : '') + '</small>';
      else {
        const p = t.plan;
        s = t.suggest ? '✅ <b>' + t.count + ' × ' + d.name + '</b> aufgestellt. <small>Vorschlag für die nächste: ✓ Bauen – oder tippe woanders hin.</small><br>' : '';
        s += p.ok ? '🏗️ <b>' + d.name + '</b> · ' + fmtMoney(p.cost) + (p.trees.length ? ' (inkl. ' + p.trees.length + ' Bäume roden)' : '') + (canAfford(G, p.cost) ? '' : ' <span class="negt">– zu teuer!</span>') + this.housesHtml(p) : '⚠️ ' + escapeHtml(p.err);
        if (p.ok) s += '<br>' + this.buildTimeHtml(p);
        // Gastronomie: Gäste kehren nur ein, wenn sie nah vorbeikommen – und was bringt die Hütte hier? (foodPreview)
        if (p.ok && d.cat === 'gastro') s += '<br>' + (spotOnRoute(G, t.type, p.x, p.z)
          ? (food && !food.off ? this.foodHint(food) : d.apres && inValley(G, p.x, p.z) ? '<small class="pos">✅ Im Tal: Wer Lust auf Après-Ski hat, kommt nach dem Skifahren zu Fuß herüber (bis ca. ' + VALLEY_BAR + ' m von Pistenende oder Talstation).</small>' : '<small class="pos">✅ Liegt an einer Piste oder einem Weg – hier kehren Gäste ein.</small>')
          : '<small class="warnt">⚠️ Hier kommt kein Gast vorbei: Gäste kehren nur ein, wenn ihre Piste oder ihr Weg höchstens ca. ' + Math.round(buildingReach({ type: t.type })) + ' m entfernt ist' + (d.apres ? ' (Ringe zeigen die Reichweite der übrigen Betriebe)' : ' (oranger Ring)') + '.</small>');
        if (p.ok && d.spa) s += '<br><small class="more">♨️ Bei Regen, Sturm und Nebel bleiben ' + Math.round(d.damp * 100) + ' % der sonst fehlenden Gäste trotzdem da; wer nach dem Skitag friert, geht bis ca. ' + VALLEY_BAR + ' m zu Fuß herüber.</small>';
        if (p.ok && d.fly) s += '<br><small>🪂 Die Rampe zeigt von selbst talwärts. ' + (spotOnRoute(G, t.type, p.x, p.z) ? '✅ Wanderer kommen vorbei und fliegen Tandem.' : '⚠️ Abseits der Wege: Die Schau-Flieger locken trotzdem Gäste, Tandemflüge gibt es aber nur, wenn Wanderer vorbeikommen.') + ' Gelandet wird neben der nächsten Talstation.</small>';
        if (d.course) s += '<br><small class="tipline">🏁 Die Strecke ist ' + COURSE_LEN + ' m lang und liegt auf einem geraden Pistenstück: Start oben, Ziel unten. Tippe woanders auf die Piste, um sie zu versetzen.</small>';
        else if (t.suggest && t.series) {
          const pi = G.byId.get(t.series.pid);
          s += '<br><small class="tipline">⏩ stellt alle auf, die auf <b>' + escapeHtml(pi ? pi.name : '') + '</b> noch fehlen – vorher siehst du Anzahl und Preis.</small>';
          if (pi) ok('⏩ Ganze Piste', () => this.alongDlg(pi, t.type), 'sec');
        } else s += '<br><small class="tipline">Gebäude ziehen zum Verschieben' + (d.fly ? '' : ', Pfeile zum Drehen') + '.</small>';
        if (p.ok && (p.days || t.express)) this.expressChip(t, ex, () => this.replanBuilding());
        if (!d.course && !d.fly) {
          ok('↺', () => { t.rot -= Math.PI / 12; this.replanBuilding(); }, 'sec');
          ok('↻', () => { t.rot += Math.PI / 12; this.replanBuilding(); }, 'sec');
        }
        if (p.ok && canAfford(G, p.cost)) ok('✓ ' + (t.moveOf ? 'Versetzen' : 'Bauen'), () => this.confirm());
      }
    } else if (t.kind === 'bulldoze') {
      if (t.target) {
        const o = t.target, refund = o.kind === 'path' ? 0 : o.cost * 0.4;
        s = '🧨 <b>' + escapeHtml(this.objName(o)) + '</b> abreißen?' + (refund && !isSandbox(G) ? ' Erstattung ' + fmtMoney(refund) : '');
        ok('✓ Abreißen', () => this.confirm(), 'ok danger');
      } else s = '🧨 <b>Abriss:</b> Tippe auf eine Piste, einen Lift oder ein Gebäude.';
    } else if (t.kind === 'trees') {
      const tch = this.isTouch();
      s = (t.mode === 'plant' ? '🌲 <b>Pflanzen:</b>' : '🪓 <b>Fällen:</b>') + (!tch ? ' Tippe oder wische über das Gelände.' : t.brush ? ' Wische über das Gelände. <small>Pinsel aus: Ziehen verschiebt wieder die Karte.</small>' : ' Tippe aufs Gelände. <small>Zum Wischen den 🖌 Pinsel einschalten.</small>');
      if (tch) { const b = ok('🖌', () => { t.brush = !t.brush; this.hint(); }, t.brush ? 'ok' : 'sec'); b.title = 'Pinsel: mit dem Finger malen'; b.setAttribute('aria-pressed', t.brush ? 'true' : 'false'); }
    }
    else if (t.kind === 'land') s = '🗺️ <b>Land:</b> Tippe auf ein Grundstück mit 🛒, um es zu kaufen. Kaufen kannst du nur Flächen, die an dein Gebiet grenzen – und jedes weitere wird teurer.';
    txt.innerHTML = s;
    Track.plan(t);
    // Kleiner Bildschirm: eingeklappt nur Kopfzeile, Warnungen, Breite und Knöpfe. Profil, Kennzahlen, Optionen und
    // Bedienhinweise kommen mit ▴ dazu (gemerkt) – ausgeklappt deckte die Leiste beim Lift über die halbe Karte zu
    const small = this.smallScreen(), wide = Store.get('pistengaudi-hint-more') === '1';
    h.classList.toggle('compact', small && !wide);
    if (small && (txt.querySelector('.tipline, .more') || ex.querySelector(':scope > :not(.wslider)'))) {
      const b = el('button', 'sec more-btn', wide ? '▾' : '▴');
      b.title = wide ? 'Weniger anzeigen' : 'Mehr anzeigen: Höhenprofil, Kennzahlen, Optionen, Tipps';
      b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', wide ? 'true' : 'false');
      b.onclick = () => { Store.set('pistengaudi-hint-more', wide ? '0' : '1'); this.hint(); };
      btns.prepend(b);
    }
    ok('✕', () => this.cancelTool(), 'no');
    if (h.hidden) { h.hidden = false; this.syncHudH(); }
  },
  // Handy hoch oder quer (gleiche Abfrage wie in style.css): Bauleiste und Hinweis sparsam
  smallScreen() { return !!(window.matchMedia && window.matchMedia(SMALL_SCREEN).matches); },

  // Bau-Menü für Lifte: Kennzahlen, Höhenprofil mit Stationen und Stützen, Mittelstationen
  // Wohnhäuser, die dem Bau weichen (planLift/planBuilding/planPath: p.houses), mit ihrem Anteil an den Kosten
  housesHtml(p) {
    const n = p.houses ? p.houses.length : 0;
    if (!n) return '';
    return '<br><small class="warnt">🏚️ ' + (n === 1 ? 'Ein Wohnhaus steht im Weg und wird' : n + ' Wohnhäuser stehen im Weg und werden') + ' abgelöst und abgerissen (' + fmtMoney(p.houses.reduce((a, d) => a + housePrice(d), 0)) + ' in den Kosten).</small>';
  },
  liftPanel(t, ex, ok) {
    const G = this.G, d = LIFTS[t.type], p = t.plan, P = [t.a, ...(t.mids || []), t.b];
    let s = d.icon + ' <b>' + d.name + '</b> <small class="more">(' + MAKERS[d.maker] + ')</small>';
    if (P.length > 2) s += ' · <b>' + (P.length - 1) + ' Abschnitte</b>';
    if (p.ok) s += '<span class="csum"> · ' + fmtNum(p.len) + ' m · ↑ ' + fmtNum(p.rise) + ' Hm · <b' + (canAfford(G, p.cost) ? '' : ' class="negt"') + '>' + fmtMoney(p.cost) + '</b></span>';
    if (!p.ok) s += '<br>⚠️ ' + escapeHtml(p.err) + this.liftTip(t, p);
    else s += this.housesHtml(p);
    // erster Lift der Karriere: bleibt danach genug für Piste und Hütte? Im Tutorial sagt das Schorsch (Schritt mit live)
    const tight = firstLiftTight(G, p);
    if (tight && !(tutSteps(G)[G.tutorial] || {}).live) s += '<br><small class="warnt">💰 ' + tight.text + '</small>';
    // Höhenprofil entlang aller Abschnitte, Seil über die Stützen
    const pr = [], cable = [], marks = [];
    let base = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i], B = P[i + 1], L = Math.hypot(B.x - A.x, B.z - A.z), N = Math.max(8, Math.round(L / 60));
      for (let k = i ? 1 : 0; k <= N; k++) { const f = k / N; pr.push([base + f * L, th(G, lerp(A.x, B.x, f), lerp(A.z, B.z, f)), '#8e8e93']); }
      if (L > 10 && th(G, B.x, B.z) > th(G, A.x, A.z)) {
        const fake = { type: t.type, a: A, b: B }; initLiftRuntime(G, fake);
        for (const q of fake.supports) { cable.push([base + q.f * L, q.top]); if (!q.station) marks.push([base + q.f * L, q.top, 'sup', '']); }
      }
      marks.push([base, th(G, A.x, A.z) + (STATION_H[d.station] || 5), i === 0 ? 'first st' : 'st mid', i === 0 ? 'T' : 'M']);
      base += L;
    }
    marks.push([base, th(G, t.b.x, t.b.z) + (STATION_H[d.station] || 5), 'last st', 'B']);
    ex.insertAdjacentHTML('beforeend', profileSvg(pr, cable.length > 1 ? cable : null, marks));
    if (p.ok) {
      const ride = Math.max(1, Math.round(p.len / (d.speed / 7) / 60)), op = (p.sections || [p]).reduce((a, r) => a + d.op + d.opM * r.len + (LIFT_STAFF[t.type] || 0), 0);
      ex.insertAdjacentHTML('beforeend', '<div class="pgrid lgrid">' +
        '<span>Länge<b>' + fmtNum(p.len) + ' m</b></span><span>Höhenunterschied<b>' + fmtNum(p.rise) + ' Hm</b></span>' +
        '<span>Fahrzeit<b>' + ride + ' min</b></span><span>Förderleistung<b>' + fmtNum(d.cap) + ' P/h</b></span>' +
        '<span>Baukosten<b' + (canAfford(G, p.cost) ? '' : ' class="negt"') + '>' + fmtMoney(p.cost) + '</b></span>' +
        '<span>Bauzeit<b>' + (p.instant && !isSandbox(G) ? 'sofort 🎁' : !p.days ? 'sofort' : p.days + ' ' + (p.days === 1 ? 'Tag' : 'Tage')) + '</b></span>' +
        '<span>Betrieb<b>' + fmtMoney(op) + '/Tag</b></span><span>Wind bis<b>' + d.wind + ' km/h</b></span>' +
        '</div>');
      s += '<br><small>' + (p.inValley ? '✅ Talstation im Tal – hier steigen neue Gäste ein.' : G.lifts.some((l) => l !== t.editOf && liftValley(G, l)) ? 'Talstation am Berg: Pisten sollten hierher führen.' : '⚠️ Nicht im Tal – Gäste brauchen einen Lift ab dem Tal.') + '</small>';
    }
    s += '<br><small class="tipline">Stationen ziehen zum Verschieben' + (t.editOf ? '' : ' · Mittelstation: Gäste können dort aus- und umsteigen') + '</small>';
    this.liftOptions(t, ex);
    if (p.ok && (p.days || t.opts.express)) this.expressChip(t.opts, ex, () => this.relift());
    if (!t.editOf) {
      if (t.midSel !== undefined && t.midSel !== null && t.mids[t.midSel]) ok('− Mittelstation', () => { t.mids.splice(t.midSel, 1); t.midSel = null; this.relift(); }, 'sec');
      else if ((t.mids || []).length < 3) ok('＋ Mittelstation', () => this.addMid(), 'sec');
    }
    if (p.ok && canAfford(G, p.cost)) ok('✓ ' + (t.editOf ? 'Ändern' : 'Bauen'), () => this.confirm());
    this.liftHead = s;
  },
  // Tipp zu einer Strecke, die bergauf geht (planPath: upAt = Stelle) oder zu wenig fällt
  slopeTip(t, p) {
    if (t.type === 'piste' && !this.G.paths.some((q) => q.type === 'piste')) return 'Nimm die Punkte mit ↶ zurück und fang <b>oben am Berg</b> an, am besten an einer Bergstation. Dann nur noch bergab.';
    if (p.upAt === undefined) return 'Fang weiter oben am Hang an oder führ das Ende weiter hinunter.';
    // zwischen welchen gesetzten Punkten liegt der Anstieg? (Nummern wie im Höhenprofil: in der Reihenfolge des Tippens)
    const at = t.ctrl.map(([x, z], i) => { let k = 0, b = Infinity; p.pts.forEach((q, j) => { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) { b = d; k = j; } }); return { i, k }; }).sort((a, b) => a.k - b.k);
    const n = at.findIndex((a) => a.k > p.upAt), a = at[Math.max(0, n - 1)], b = at[n < 0 ? at.length - 1 : n];
    const nr = [a.i + 1, b.i + 1].sort((u, v) => u - v);
    return (nr[0] === nr[1] ? 'Der Anstieg liegt bei <b>Punkt ' + nr[0] + '</b>.' : 'Der Anstieg liegt zwischen <b>Punkt ' + nr[0] + ' und ' + nr[1] + '</b>.') + ' Zieh einen Punkt zur Seite oder füge dort einen ein, damit die Strecke außen herum führt.';
  },
  // Tipp zu einem Lift, der so nicht geht (planLift: why)
  liftTip(t, p) {
    const d = LIFTS[t.type], tip = (s) => '<br><small>💡 ' + s + '</small>';
    if (p.why === 'flach') return tip('Die Bergstation muss mindestens 8 m höher liegen. Zieh sie weiter den Hang hinauf.');
    if (p.why === 'steil') return tip((d.ground ? 'Sesselbahnen und Kabinenbahnen schaffen steilere Hänge.' : 'Lass die Bahn schräg zum Hang laufen oder setz die Stationen weiter auseinander.'));
    if (p.why !== 'lang') return '';
    const out = [], G = this.G, L = Math.max(...(p.sections || [p]).map((r) => r.len));
    if (!t.editOf && (t.mids || []).length < 3) out.push('Mit <b>＋ Mittelstation</b> teilst du sie auf, dann zählt jeder Abschnitt für sich.');
    // günstigste Bahn, die diese Länge schafft und schon zu haben ist
    const o = Object.values(LIFTS).filter((q) => q.maxLen >= L && q.minLen <= L && (!q.minStars || isSandbox(G) || G.reputation * 5 >= q.minStars - 0.05)).sort((a, b) => liftCost(a, L, []) - liftCost(b, L, []))[0];
    if (o) out.push((out.length ? 'Oder nimm: <b>' : 'Nimm zum Beispiel: <b>') + o.name + '</b> (bis ' + fmtNum(o.maxLen) + ' m).');
    return out.length ? tip(out.join(' ')) : '';
  },
  // neue Mittelstation in die Mitte des längsten Abschnitts
  addMid() {
    const t = this.tool, P = [t.a, ...(t.mids = t.mids || []), t.b];
    let bi = 0, bl = -1;
    for (let i = 0; i < P.length - 1; i++) { const L = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z); if (L > bl) { bl = L; bi = i; } }
    t.mids.splice(bi, 0, { x: (P[bi].x + P[bi + 1].x) / 2, z: (P[bi].z + P[bi + 1].z) / 2 });
    t.midSel = null; Sound.play('click');
    this.relift();
  },
  planLiftTool(t) { return planLiftChain(this.G, t.type, [t.a, ...(t.mids || []), t.b], t.editOf, t.opts); },
  // planen und die Stationen übernehmen. Liegt „a“ höher, tauscht der Plan Tal und Berg – was gerade gezogen wird und
  // welche Station zuletzt gesetzt wurde, tauscht dann mit (sonst springt die andere Station mit)
  planLiftEnds(t) {
    const p = (t.plan = this.planLiftTool(t)); if (!p.ok) return;
    const d2 = (u, v) => (u.x - v.x) ** 2 + (u.z - v.z) ** 2, other = (e) => (e === 'a' ? 'b' : 'a');
    if (d2(p.a, t.a) + d2(p.b, t.b) > d2(p.a, t.b) + d2(p.b, t.a)) { if (this.drag && this.drag.end) this.drag.end = other(this.drag.end); t.last = other(t.last || 'b'); }
    t.a = { ...p.a }; t.b = { ...p.b };
  },
  liftGhost(t) { S3.showGhost({ kind: 'lift', a: t.a, b: t.b, mids: t.mids || [], midSel: t.midSel, plan: t.plan }); },
  liftOptions(t, ex) {
    const d = LIFTS[t.type];
    const row = el('div', 'optrow');
    for (const o of d.opts || []) {
      const on = t.opts.extras.includes(o);
      const b = el('button', 'chip' + (on ? ' on' : ''), L_OPTS[o].icon + ' ' + L_OPTS[o].name + ' <small>+' + Math.round(L_OPTS[o].cost * 100) + ' %</small>');
      b.onclick = () => { t.opts.extras = on ? t.opts.extras.filter((x) => x !== o) : [...t.opts.extras, o]; this.relift(); };
      row.appendChild(b);
    }
    ex.appendChild(row);
  },
  buildTimeHtml(p) {
    if (p.instant && !isSandbox(this.G)) return '<small>🎁 Startbonus: sofort fertig</small>';
    if (!p.days) return '<small>⚡ Sofort fertig</small>';
    return '<small>🏗️ Bauzeit: ' + p.days + ' ' + (p.days === 1 ? 'Tag' : 'Tage') + '</small>';
  },
  expressChip(holder, ex, after) {
    const on = !!holder.express;
    const b = el('button', 'chip' + (on ? ' on' : ''), '⚡ Expressbau <small>+' + Math.round(EXPRESS * 100) + ' %, halbe Zeit</small>');
    b.onclick = () => { holder.express = !on; after(); };
    let row = ex.querySelector('.optrow');
    if (!row) { row = el('div', 'optrow'); ex.appendChild(row); }
    row.appendChild(b);
  },
  // Zip-Line: Plan und Vorschau aus den beiden Plattformen (t.a, t.b)
  rezip(noHint) {
    const t = this.tool, G = this.G;
    if (t.a && t.b) { t.plan = planZip(G, t.a, t.b, t.moveOf, t.express); S3.showGhost({ kind: 'zip', a: t.a, b: t.b, plan: t.plan }); }
    else { t.plan = null; if (t.a) S3.showGhost({ kind: 'zip', a: t.a }); else S3.clearGhost(); }
    if (!noHint) this.hint();
  },
  relift() {
    const t = this.tool, G = this.G;
    if (t.kind === 'zip') { this.rezip(); return; }
    if (t.a && t.b) { t.plan = this.planLiftTool(t); this.liftGhost(t); }
    void G;
    this.hint();
  },

  // ---------- Werkzeug-Eingaben ----------
  // Touch-Bedienung? (zuletzt mit dem Finger getippt, sonst grobes Zeigegerät)
  isTouch() { return Input.lastType ? Input.lastType === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); },
  // Griff unter dem Zeiger: Trefferfläche 68 px (Radius 34 px); mit dem Finger 52 px – mindestens 44 px, aber nicht
  // mehr, sonst trifft man beim Setzen des nächsten Punkts schon den vorigen
  handleHit(px, py, pts, touch) {
    let best = -1, bd = touch ? 26 : 34;
    pts.forEach(([x, z], i) => { const s = S3.toScreen(x, th(this.G, x, z), z); const d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = i; } });
    return best;
  },
  // Griff gefasst: Abstand zwischen Finger und Punkt merken (der Punkt springt dann nicht unter den Finger) und den
  // Stand davor, falls die Geste abgebrochen wird (zweiter Finger zum Zoomen)
  grip(d, x, z, px, py) {
    const s = S3.toScreen(x, th(this.G, x, z), z);
    return Object.assign(d, { dx: s.x - px, dy: s.y - py, px, py, undo: this.toolState() });
  },
  toolState() {
    const t = this.tool, o = (q) => q && { ...q };
    return { ctrl: t.ctrl && t.ctrl.map((c) => [...c]), snaps: t.snaps && [...t.snaps], sel: t.sel, a: o(t.a), b: o(t.b), mids: t.mids && t.mids.map(o), last: t.last, bx: t.plan && t.plan.x, bz: t.plan && t.plan.z };
  },
  // touch: Finger – dann verschiebt Ziehen die Karte, außer es startet auf einem Griff oder dem Gebäude
  onPointerDown(px, py, touch) {
    const t = this.tool; if (!t) return null;
    if (t.kind === 'path') {
      if (t.ctrl && t.ctrl.length) { const i = this.handleHit(px, py, t.ctrl, touch); if (i >= 0) { this.drag = this.grip({ handle: i }, t.ctrl[i][0], t.ctrl[i][1], px, py); return 'handle'; } }
      return null;
    }
    if (t.kind === 'lift') {
      if (t.a && t.b) {
        const P = [t.a, ...(t.mids || []), t.b];
        const i = this.handleHit(px, py, P.map((q) => [q.x, q.z]), touch);
        if (i < 0) return null;
        this.drag = this.grip(i === 0 ? { end: 'a' } : i === P.length - 1 ? { end: 'b' } : { mid: i - 1 }, P[i].x, P[i].z, px, py);
        return 'handle';
      }
      // Maus: von der Talstation den Hang hinaufziehen; Touch: Tal- und Bergstation nacheinander antippen (onTap)
      if (!t.a && !touch) { const g = S3.pickGround(px, py); if (g) { t.a = { x: g.x, z: g.z }; this.drag = { end: 'b', fresh: true }; S3.showGhost({ kind: 'lift', a: t.a }); return 'tool'; } }
      return null;
    }
    if (t.kind === 'zip') {
      if (t.a && t.b) {
        const i = this.handleHit(px, py, [[t.a.x, t.a.z], [t.b.x, t.b.z]], touch);
        if (i < 0) return null;
        this.drag = this.grip({ end: i ? 'b' : 'a' }, (i ? t.b : t.a).x, (i ? t.b : t.a).z, px, py);
        return 'handle';
      }
      if (!t.a && !touch) { const g = S3.pickGround(px, py); if (g) { t.a = { x: g.x, z: g.z }; this.drag = { end: 'b', fresh: true }; this.rezip(true); return 'tool'; } }
      return null;
    }
    if (t.kind === 'building' && t.plan) {
      const g = S3.pickGround(px, py);
      const d = BUILDINGS[t.type];
      // Rand um das Gebäude: auf Touch mindestens 22 px (44 px Trefferfläche)
      const pad = Math.max(8, S3.cam.dist * 0.02, touch && g ? 22 * S3.metersPerPx(g.x, g.y, g.z) : 0);
      if (g && pointInRect({ x: t.plan.x, z: t.plan.z, w: d.w, d: d.d, rot: t.plan.rot }, g.x, g.z, pad)) { this.drag = { move: true, ox: t.plan.x - g.x, oz: t.plan.z - g.z, undo: this.toolState() }; return 'handle'; }
    }
    return null;
  },
  onDragStart(px, py, touch) {
    const t = this.tool; if (!t) return false;
    // Bäume: mit der Maus wischen; mit dem Finger nur im Pinsel-Modus (sonst verschiebt Ziehen die Karte)
    if (t.kind === 'trees' && (!touch || t.brush)) { this.drag = { trees: true }; this.paintTrees(px, py); return true; }
    return false;
  },
  onDragMove(px, py) {
    const t = this.tool, d = this.drag; if (!t || !d) return;
    // Griffe: erst ab 10 Pixeln Weg verschieben, darunter war es ein Tipp mit unruhigem Finger
    if (d.dx !== undefined) {
      if (!d.moved && Math.hypot(px - d.px, py - d.py) < 10) return;
      d.moved = true; px += d.dx; py += d.dy;
    }
    const g = S3.pickGround(px, py);
    if (!g) return;
    if (d.handle !== undefined) {
      // Punkt an Ort und Stelle ändern (nicht ersetzen): t.added merkt sich die Punkte für „Punkt zurück“
      const set = (i) => { t.ctrl[i][0] = g.x; t.ctrl[i][1] = g.z; if (t.snaps) t.snaps[i] = ''; };
      const n = t.ctrl.length - 1, loop = t.plan && t.plan.loop;
      set(d.handle);
      if (loop && (d.handle === 0 || d.handle === n)) set(n - d.handle); // Runde: Anfang und Ende sind derselbe Punkt
      this.replan(true);
    } else if (d.end || d.mid !== undefined) {
      if (d.mid !== undefined) t.mids[d.mid] = { x: g.x, z: g.z }; else t[d.end] = { x: g.x, z: g.z };
      if (t.kind === 'zip') this.rezip(true);
      else {
        if (t.a && t.b && Math.hypot(t.a.x - t.b.x, t.a.z - t.b.z) > 10) this.planLiftEnds(t);
        this.liftGhost(t);
      }
      if (!d.live || performance.now() - d.live > 150) { d.live = performance.now(); this.hint(); }
    } else if (d.move) {
      t.plan = planBuildingX(this.G, t.type, g.x + d.ox, g.z + d.oz, t.rot, t.moveOf, t.express);
      S3.showGhost({ kind: 'building', plan: t.plan });
      // Gastro-Vorschau und Hinweis beim Ziehen mitführen
      if (this.foodTool() && (!d.live || performance.now() - d.live > 120)) { d.live = performance.now(); this.hint(); }
    } else if (d.trees) this.paintTrees(px, py);
  },
  onDragEnd(px, py, wasTap) {
    const t = this.tool, d = this.drag; this.drag = null;
    if (!t || !d) return;
    const G = this.G;
    if (d.dx !== undefined && !d.moved) wasTap = true;
    if (d.handle !== undefined && wasTap) {
      t.sel = t.sel === d.handle ? null : d.handle;
      this.replan(); return;
    }
    if (d.handle !== undefined) {
      t.sel = d.handle;
      // losgelassenen Punkt andocken
      const [x, z] = t.ctrl[d.handle], sn = snapAny(G, x, z, t.type, this.snapRadius(), t.editOf);
      t.snaps = t.snaps || t.ctrl.map(() => '');
      if (sn) { t.ctrl[d.handle][0] = sn.x; t.ctrl[d.handle][1] = sn.z; t.snaps[d.handle] = sn.what; Sound.play('click'); } else t.snaps[d.handle] = '';
      this.replan(); Tutorial.check(G);
    }
    else if (d.mid !== undefined) {
      // Tippen wählt die Mittelstation aus (zum Entfernen), Ziehen verschiebt sie
      t.midSel = wasTap && !d.moved ? (t.midSel === d.mid ? null : d.mid) : null;
      this.relift();
    } else if (d.end) {
      if (d.fresh && (wasTap || !t.b || Math.hypot(t.a.x - t.b.x, t.a.z - t.b.z) < 15)) { t.b = null; t.plan = null; S3.showGhost({ kind: t.kind === 'zip' ? 'zip' : 'lift', a: t.a }); this.hint(); return; }
      if (d.moved) t.last = d.end;
      if (t.kind === 'zip') this.rezip(true);
      else if (t.a && t.b) { this.planLiftEnds(t); this.liftGhost(t); }
      this.hint(); Tutorial.check(G);
    } else if (d.move) this.hint();
    else if (d.trees) S3.afterChange(false);
  },
  // Ziehen abgebrochen (zweiter Finger, Systemgeste): alles wieder wie vor der Berührung
  onDragCancel() {
    const t = this.tool, d = this.drag; this.drag = null;
    if (!t || !d) return;
    const u = d.undo;
    if (d.fresh) { t.a = t.b = t.plan = null; S3.clearGhost(); this.hint(); } // Talstation war erst mit dieser Berührung entstanden
    if (!u) return;
    if (d.move) { if (t.plan && u.bx !== undefined) { t.plan.x = u.bx; t.plan.z = u.bz; this.replanBuilding(); } return; }
    if (!d.moved) return;
    if (d.handle !== undefined) { u.ctrl.forEach((c, i) => { t.ctrl[i][0] = c[0]; t.ctrl[i][1] = c[1]; }); t.snaps = u.snaps; t.sel = u.sel; this.replan(); return; }
    t.a = u.a; t.b = u.b; t.mids = u.mids; t.last = u.last; this.relift();
  },
  // Fangradius in Metern: auf dem Handy etwa eine Fingerbreite
  snapRadius() { return clamp(S3.cam.dist * 0.05, 30, 140); },
  addPoint(g) {
    const t = this.tool, G = this.G;
    t.ctrl = t.ctrl || []; t.snaps = t.snaps || t.ctrl.map(() => ''); t.added = t.added || [];
    if (t.sel !== undefined && t.sel !== null) { t.sel = null; this.replan(); return; } // Auswahl aufheben
    // Tipp auf die Strecke zwischen zwei Punkten: dort einen Punkt einfügen
    const pl = t.plan;
    if (t.ctrl.length >= 2 && pl && pl.pts && pl.pts.length > 2) {
      let bk = -1, bd = Infinity;
      pl.pts.forEach((q, k) => { const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < bd) { bd = d; bk = k; } });
      if (bd < t.width / 2 + this.snapRadius() * 0.35 && bk > 0 && bk < pl.pts.length - 1) {
        // Abschnitt finden: Index des nächstgelegenen Streckenpunkts je gesetztem Punkt
        // (bergauf gezeichnet: die Strecke läuft den Punkten entgegen)
        const ci = t.ctrl.map(([cx, cz]) => { let b = 0, d2 = Infinity; pl.pts.forEach((q, k) => { const e = (q.x - cx) ** 2 + (q.z - cz) ** 2; if (e < d2) { d2 = e; b = k; } }); return b; });
        let at = ci.findIndex((v, i) => i > 0 && (pl.reversed ? v < bk : v > bk));
        if (at <= 0) at = t.ctrl.length - 1;
        const q = [g.x, g.z];
        t.ctrl.splice(at, 0, q); t.snaps.splice(at, 0, ''); t.added.push(q);
        t.sel = at;
        Sound.play('click');
        this.replan(); return;
      }
    }
    const sn = snapAny(G, g.x, g.z, t.type, this.snapRadius(), t.editOf);
    const p = sn ? [sn.x, sn.z] : [g.x, g.z];
    // Punkt an den zuletzt gezeichneten anhängen. t.ctrl behält immer die Reihenfolge, in der getippt wurde, auch wenn
    // bergauf gezeichnet wird – die Fahrtrichtung steht nur im Plan (plan.ctrl, plan.reversed).
    // Ausnahme bei Strecken, die durchgehend fallen: Liegt der Punkt beim Anfang und setzt die Strecke über ihn hinaus
    // fort, wird sie dort verlängert (hinten angehängt ginge sie wieder bergauf).
    const first = t.ctrl[0], last = t.ctrl[t.ctrl.length - 1], n = t.ctrl.length;
    const hp = th(G, p[0], p[1]), hf = first ? th(G, first[0], first[1]) : 0, down = n > 1 && hf >= th(G, last[0], last[1]);
    if (n >= 2 && !PATHS[t.type].flat && t.type !== 'wander' && (down ? hp > hf + 3 : hp < hf - 3) && Math.hypot(p[0] - first[0], p[1] - first[1]) < Math.hypot(p[0] - last[0], p[1] - last[1])) {
      t.ctrl.unshift(p); t.snaps.unshift(sn ? sn.what : '');
    } else { t.ctrl.push(p); t.snaps.push(sn ? sn.what : ''); }
    t.added.push(p);
    Sound.play(sn ? 'build' : 'click');
    if (sn) this.toast('🔗 Angedockt: ' + escapeHtml(sn.what), 'good', null, 1800);
    this.replan(); Tutorial.check(G);
  },
  removePoint(i) {
    const t = this.tool; if (!t || !t.ctrl || i === null || i === undefined) return;
    if (t.ctrl.length <= 2) { this.toast('Eine Piste braucht mindestens zwei Punkte.', 'warn'); return; }
    t.ctrl.splice(i, 1); if (t.snaps) t.snaps.splice(i, 1);
    t.sel = null; Sound.play('click');
    this.replan();
  },
  undoPoint() {
    const t = this.tool; if (!t || !t.ctrl) return;
    // den zuletzt gesetzten Punkt entfernen, egal wo er in der Strecke liegt
    let i = -1;
    while (i < 0 && t.added && t.added.length) i = t.ctrl.indexOf(t.added.pop());
    if (i < 0) i = t.ctrl.length - 1;
    t.ctrl.splice(i, 1); if (t.snaps) t.snaps.splice(i, 1);
    if (!t.ctrl.length) { t.ctrl = null; t.snaps = null; t.plan = null; }
    this.replan(); if (!t.ctrl) this.hint();
  },
  replan(fast, noHint) {
    const t = this.tool, G = this.G;
    if (!t) return;
    const docks = t.kind === 'path' ? liftDocks(G) : [];
    const pathPts = [];
    if (t.kind === 'path') for (const q of G.paths) if (q !== t.editOf && q.ctrl && (q.type === t.type || q.type === 'piste')) for (const c of q.ctrl) pathPts.push(c);
    if (!t.ctrl || !t.ctrl.length) { S3.showGhost({ kind: 'path', ctrl: [], width: t.width, raw: [], docks, pathPts }); return; }
    if (t.ctrl.length < 2) { t.plan = null; S3.showGhost({ kind: 'path', ctrl: t.ctrl, snaps: t.snaps, width: t.width, raw: t.ctrl, docks, pathPts }); this.hint(); return; }
    t.plan = planPath(G, t.type, t.ctrl, t.width, t.editOf);
    // Runde geschlossen: den letzten Punkt genau auf den ersten legen. Sonst bleibt t.ctrl, wie es gezeichnet wurde:
    // Früher wurde es bergauf umgedreht – der nächste Punkt hing dann am falschen Ende, und beim Ziehen eines Griffs
    // sprang plötzlich der andere Punkt unter den Finger
    if (t.plan.loop) { const e = t.ctrl[t.ctrl.length - 1]; e[0] = t.ctrl[0][0]; e[1] = t.ctrl[0][1]; }
    S3.showGhost({ kind: 'path', plan: t.plan, ctrl: t.ctrl, snaps: t.snaps, width: t.width, raw: [], docks, pathPts, sel: t.sel });
    if (noHint) return;
    if (!fast || !this._lastHint || performance.now() - this._lastHint > 150) { this._lastHint = performance.now(); this.hint(); }
  },
  replanBuilding() {
    const t = this.tool;
    t.plan = planBuildingX(this.G, t.type, t.plan.x, t.plan.z, t.rot, t.moveOf, t.express);
    S3.showGhost({ kind: 'building', plan: t.plan });
    this.hint();
  },
  paintTrees(px, py) {
    const G = this.G, t = this.tool, g = S3.pickGround(px, py);
    if (!g) return;
    if (t.mode === 'plant') {
      for (let i = 0; i < 3; i++) {
        const x = g.x + (Math.random() - 0.5) * 30, z = g.z + (Math.random() - 0.5) * 30;
        if (!canAfford(G, TREE_COST)) { this.deny('Nicht genug Geld.', 'baeume', 'geld'); return; }
        if (plantTree(G, x, z)) pay(G, TREE_COST, 'build');
      }
    } else {
      for (const k of treesNear(G, g.x, g.z, 14)) { if (!isOwned(G, G.trees[k * 4], G.trees[k * 4 + 1])) continue; if (!canAfford(G, TREE_CUT)) return; cutTree(G, k); pay(G, TREE_CUT, 'build'); }
    }
    if (!this._treeT || performance.now() - this._treeT > 250) { this._treeT = performance.now(); S3.refreshTrees(); Sound.play('tree'); this.spot(g.x, g.z); }
  },

  onTap(px, py) {
    const G = this.G; if (!G) return;
    if (Photo.active) { Photo.tap(px, py); return; }
    if (!this.tool && Fahrt.tippen(px, py)) return; // Skidoo oder Quad: aufsteigen
    if (Game.viewing && Game.viewing.land) return; // Landschaft prüfen: nichts zum Antippen
    $('#tray').hidden = true;
    const t = this.tool;
    if (!t) { this.select(px, py); return; }
    const g = S3.pickGround(px, py);
    if (t.kind === 'lift') {
      if (!g) return;
      if (!t.a) { t.a = { x: g.x, z: g.z }; S3.showGhost({ kind: 'lift', a: t.a }); this.hint(); return; }
      if (t.b && t.midSel !== undefined && t.midSel !== null) { t.midSel = null; this.relift(); return; } // Auswahl aufheben
      // weiterer Tipp: die zuletzt gesetzte Station versetzen, die andere bleibt stehen
      if (!t.b) t.last = 'b';
      t[t.last || 'b'] = { x: g.x, z: g.z };
      this.planLiftEnds(t);
      this.liftGhost(t);
      this.hint(); Tutorial.check(G);
      return;
    }
    if (t.kind === 'zip') {
      if (!g) return;
      // erster Tipp Start, zweiter Landung, jeder weitere versetzt die zuletzt gesetzte Plattform
      if (!t.a) t.a = { x: g.x, z: g.z };
      else { if (!t.b) t.last = 'b'; t[t.last || 'b'] = { x: g.x, z: g.z }; }
      this.rezip();
      return;
    }
    if (t.kind === 'building') {
      if (!g) return;
      t.plan = planBuildingX(G, t.type, g.x, g.z, t.rot, t.moveOf, t.express); t.suggest = false;
      S3.showGhost({ kind: 'building', plan: t.plan });
      this.hint();
      return;
    }
    if (t.kind === 'bulldoze') {
      const o = this.objectAt(px, py, g);
      if (!o || o.kind === 'guest') { t.target = null; S3.clearGhost(); this.hint(); return; }
      t.target = o; S3.showGhost({ kind: 'sel', obj: o }); this.hint();
      return;
    }
    if (t.kind === 'trees') { this.paintTrees(px, py); S3.afterChange(false); return; }
    if (t.kind === 'land') { if (g) { const p = parcelOf(g.x, g.z); if (p >= 0) this.showParcel(p); } return; }
    if (t.kind === 'path') { if (g) this.addPoint(g); }
  },

  confirm() {
    const G = this.G, t = this.tool; if (!t) return;
    let built = false; // nach erfolgreichem Bau wird das Werkzeug abgewählt
    if (t.kind === 'path' && t.plan && t.plan.ok) {
      if (!canAfford(G, t.plan.cost)) return;
      const p = buildPath(G, t.plan, t.editOf);
      Track.bau(t.editOf ? 'umbau' : 'neu', p, t.plan.cost);
      this.spot(...this.objMid(p));
      this.afterBuild(p.pts[0].x, p.pts[0].z, t.plan.cost, false);
      updatePathStatus(G);
      if (p.type === 'piste' && p.closed && G.season === 'winter') this.toast('⚠️ ' + escapeHtml(p.name) + ': noch zu wenig Schnee – stelle Schneekanonen auf!', 'warn');
      else this.toast(PATHS[p.type].icon + ' <b>' + escapeHtml(p.name) + '</b> ist ' + (t.editOf ? 'geändert' : 'eröffnet') + '!' + (p.deadEnd ? ' <br><small>⚠️ ' + (p.type === 'tour' ? 'Die Route sollte im Tal beginnen und oben an einer Piste enden.' : 'Sie endet in einer Sackgasse – verbinde sie mit einem Lift oder dem Tal.') + '</small>' : ''), p.deadEnd ? 'warn' : 'good', p.deadEnd ? { x: p.pts[p.pts.length - 1].x, z: p.pts[p.pts.length - 1].z } : null);
      built = true;
    } else if (t.kind === 'lift' && t.plan && t.plan.ok) {
      if (!canAfford(G, t.plan.cost)) return;
      const ls = buildLiftChain(G, t.plan, t.editOf), l = ls[ls.length - 1];
      Track.bau(t.editOf ? 'umbau' : 'neu', l, t.plan.cost, { abschnitte: ls.length });
      const nm = ls.length > 1 ? ls[0].name.replace(/ I$/, '') + ' (' + ls.length + ' Abschnitte)' : l.name;
      this.spot((ls[0].a.x + l.b.x) / 2, (ls[0].a.z + l.b.z) / 2);
      this.afterBuild(l.b.x, l.b.z, t.plan.cost, true);
      if (l.build) this.toast('🏗️ Baustelle: <b>' + escapeHtml(nm) + '</b> (' + LIFTS[l.type].name + ') fährt in ' + l.build.days + ' ' + (l.build.days === 1 ? 'Tag' : 'Tagen') + '.', 'info');
      else this.toast(LIFTS[l.type].icon + ' <b>' + escapeHtml(nm) + '</b> ' + (t.editOf ? 'wurde umgebaut.' : 'fährt!') + (l.deadEnd ? '<br><small>Jetzt eine Piste von der Bergstation ins Tal zeichnen.</small>' : ''), 'good');
      built = true;
    } else if (t.kind === 'building' && t.plan && t.plan.ok) {
      if (!canAfford(G, t.plan.cost)) return;
      const b = placeBuilding(G, t.plan, t.moveOf);
      Track.bau(t.moveOf ? 'versetzt' : 'neu', b, t.plan.cost);
      this.spot(b.x, b.z);
      this.afterBuild(b.x, b.z, t.plan.cost, BUILDINGS[b.type].w > 6);
      if (BUILDINGS[b.type].repeat && !t.moveOf) {
        // Schneekanonen & Co.: Werkzeug bleibt aktiv, gleich die nächste aufstellen
        t.count = (t.count || 0) + 1; t.plan = null; t.suggest = false; S3.clearGhost();
        // gleich den nächsten Platz zeigen: ein Tipp auf ✓ Bauen genügt, längere Pisten gehen so in Serie
        const nx = this.nextSpot(t, b);
        t.series = nx ? { pid: nx.pid, i: nx.i, dir: nx.dir } : null;
        if (nx) {
          t.plan = nx.plan; t.suggest = true;
          S3.showGhost({ kind: 'building', plan: t.plan });
          const s = S3.toScreen(t.plan.x, th(G, t.plan.x, t.plan.z), t.plan.z);
          if (!s.vis || s.x < S3.W * 0.1 || s.x > S3.W * 0.9 || s.y < S3.H * 0.15 || s.y > S3.H * 0.7) S3.focus((b.x + t.plan.x) / 2, (b.z + t.plan.z) / 2);
        }
      } else {
        if (b.build) this.toast('🏗️ Baustelle eröffnet: ' + escapeHtml(BUILDINGS[b.type].name) + ' ist in ' + b.build.days + ' ' + (b.build.days === 1 ? 'Tag' : 'Tagen') + ' fertig.', 'info');
        built = true;
      }
    } else if (t.kind === 'zip' && t.plan && t.plan.ok) {
      if (!canAfford(G, t.plan.cost)) return;
      if (t.moveOf) this.detachSkiers(t.moveOf);
      const b = placeZip(G, t.plan, t.moveOf);
      Track.bau(t.moveOf ? 'versetzt' : 'neu', b, t.plan.cost);
      this.spot(...this.objMid(b));
      this.afterBuild(b.x, b.z, t.plan.cost, true);
      if (b.build && !t.moveOf) this.toast('🏗️ Baustelle eröffnet: Die Zip-Line ist in ' + b.build.days + ' ' + (b.build.days === 1 ? 'Tag' : 'Tagen') + ' fertig.', 'info');
      else this.toast('🤸 <b>Zip-Line</b> ' + (t.moveOf ? 'versetzt.' : 'gebaut!') + (isWinter(G) ? '<br><small>Sie fährt ab dem Sommer.</small>' : ''), 'good');
      built = true;
    } else if (t.kind === 'bulldoze' && t.target) {
      const o = t.target;
      const pos = this.objPos(o);
      this.spot(...this.objMid(o));
      this.detachSkiers(o);
      const refund = removeObject(G, o);
      Track.bau('abriss', o, -refund);
      S3.puff(pos[0], pos[1], 24, 10);
      if (refund) this.toast('🧨 Abgerissen. Erstattung ' + fmtMoney(refund), 'info');
      buildNav(G); S3.afterChange(false);
      t.target = null; S3.clearGhost();
      Sound.play('boom');
    }
    if (built) this.cancelTool(); else this.hint();
    this.updateHud(true);
    Tutorial.check(G);
  },
  // „Ganze Piste beschneien/beleuchten“: Anzahl, Preis und laufende Kosten zeigen, dann alle auf einmal aufstellen (planAlong)
  alongBtns(row, p) {
    if (p.type !== 'piste') return;
    row.appendChild(btn('❄️ Beschneien', () => this.alongDlg(p, 'kanone')));
    row.appendChild(btn('💡 Beleuchten', () => this.alongDlg(p, 'flutlicht')));
  },
  async alongDlg(p, type) {
    const G = this.G, d = BUILDINGS[type], snow = type === 'kanone', name = escapeHtml(p.name);
    const word = (n) => (n === 1 ? 'eine ' + (snow ? 'Schneekanone' : 'Flutlichtanlage') : n + ' ' + (snow ? 'Schneekanonen' : 'Flutlichtanlagen'));
    const r = planAlong(G, p, type), all = r.plans.length;
    const gap = r.gap >= 10 ? '<br><br>⚠️ Auf etwa ' + fmtNum(r.gap) + ' m ist kein Platz: Das Gelände gehört dir nicht, oder dort steht schon etwas.' : '';
    if (!all) { this.toast(gap ? '⚠️ An <b>' + name + '</b> ist kein Platz für weitere ' + (snow ? 'Schneekanonen' : 'Flutlichtanlagen') + '.' : '✅ <b>' + name + '</b> ist schon ganz ' + (snow ? 'beschneit' : 'beleuchtet') + '.', gap ? 'warn' : 'info'); return; }
    // reicht das Geld nicht für alle, so viele wie möglich (von oben nach unten)
    let n = 0, cost = 0; while (n < all && canAfford(G, cost + r.plans[n].cost)) cost += r.plans[n++].cost;
    if (!n) { this.deny('Für <b>' + name + '</b> fehlen ' + word(all) + ' (' + fmtMoney(r.cost) + '). Dein Geld reicht nicht einmal für die erste.', 'gebaeude', 'geld', type); return; }
    const guns = snow ? G.buildings.filter((b) => b.type === type).reduce((s, b) => s + (bDef(b).power || 1), 0) + n : 0, water = WATER_STREAM + waterCap(G);
    const text = 'Auf <b>' + name + '</b> ' + (all === 1 ? 'fehlt ' : 'fehlen ') + '<b>' + word(all) + '</b>, zusammen <b>' + fmtMoney(r.cost) + '</b>' + (r.plans.some((q) => q.trees.length) ? ' (mit Rodung)' : '') + '.' +
      (n < all ? '<br><br>💰 Dein Geld reicht für <b>' + n + '</b> davon (' + fmtMoney(cost) + '). Gebaut wird von oben nach unten, den Rest kannst du später ergänzen.' : '') +
      '<br><br><small>Unterhalt ' + fmtMoney(d.maint * n) + ' pro Tag' + (snow ? ', dazu 150 € je Kanone und Frostnacht' : '') + '. ' + (snow ? '' : r.night.length ? '🌙 Nachts fährt dann: <b>' + r.night.map((l) => escapeHtml(l.name)).join(', ') + '</b>.' : '⚠️ Damit nachts Gäste kommen, muss auch ein Lift an beiden Stationen im Licht stehen. Beleuchte dafür die Piste, die von seiner Bergstation zu seiner Talstation führt.') + '</small>' +
      (snow && guns * WATER_GUN > water ? '<br><br>💧 Dein Wasser reicht nur für ' + Math.floor(water / WATER_GUN) + ' Kanonen pro Nacht. Ein ' + (waterCap(G) ? 'größerer ' : '') + 'Speicherteich hilft.' : '') + gap;
    if (!(await this.confirmDlg(snow ? '❄️ Ganze Piste beschneien' : '💡 Ganze Piste beleuchten', text, '✓ ' + n + ' bauen · ' + fmtMoney(cost)))) return;
    if (this.G !== G || !G.paths.includes(p) || !canAfford(G, cost)) return;
    let b = null; for (const q of r.plans.slice(0, n)) b = placeBuilding(G, q);
    Track.bau('neu', b, cost, { anzahl: n });
    if (this.tool) this.cancelTool();
    this.spot(...this.objMid(p));
    this.afterBuild(b.x, b.z, cost, false);
    this.toast((snow ? '❄️ ' : '💡 ') + '<b>' + name + '</b>: ' + word(n) + (b.build ? ' im Bau, fertig in ' + b.build.days + ' ' + (b.build.days === 1 ? 'Tag' : 'Tagen') + '.' : ' aufgestellt.'), 'good');
    this.refreshSheet(); this.updateHud(true); Tutorial.check(G);
  },
  // Serienbau (Schneekanonen, Flutlicht): Vorschlag für die nächste Anlage – im 1,5-fachen der Reichweite weiter entlang
  // der nächsten Piste, auf derselben Seite und mit demselben Abstand zur Pistenmitte wie die eben gebaute b. Die Richtung
  // folgt der Serie (sonst zuerst talwärts); Stellen, an denen schon eine gleiche Anlage steht, werden übersprungen.
  // Liefert { plan, pid, i, dir } oder null.
  nextSpot(t, b) {
    const G = this.G, d = BUILDINGS[b.type]; if (!d.radius) return null;
    let best = null;
    for (const p of G.paths) {
      if (p.type !== 'piste') continue;
      for (let i = 0; i < p.pts.length; i++) { const q = p.pts[i], dd = Math.hypot(q.x - b.x, q.z - b.z); if (!best || dd < best.d) best = { p, i, d: dd }; }
    }
    if (!best || best.d > d.radius) return null;
    const p = best.p, P = p.pts, n = P.length;
    const dirAt = (i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], L = Math.hypot(c.x - a.x, c.z - a.z) || 1; return [(c.x - a.x) / L, (c.z - a.z) / L]; };
    const [ux, uz] = dirAt(best.i), q0 = P[best.i];
    const off = (b.x - q0.x) * -uz + (b.z - q0.z) * ux; // Abstand zur Mittellinie, links positiv
    const step = d.radius * 1.5;
    const taken = (x, z) => G.buildings.some((o) => o.type === b.type && Math.hypot(o.x - x, o.z - z) < step * 0.6);
    let dirs = [1, -1];
    const s = t.series;
    if (s && s.pid === p.id) { const dr = Math.abs(best.i - s.i) > 1 ? Math.sign(best.i - s.i) : s.dir; dirs = [dr, -dr]; }
    for (const dir of dirs) {
      let acc = 0, lim = step * 1.6;
      for (let j = best.i + dir; j >= 0 && j < n; j += dir) {
        acc += Math.hypot(P[j].x - P[j - dir].x, P[j].z - P[j - dir].z);
        if (acc < step) continue;
        if (acc > lim) break;
        const [vx, vz] = dirAt(j);
        for (const o of [off, -off, off * 0.6, off * 1.3]) {
          const x = P[j].x - vz * o, z = P[j].z + vx * o;
          if (taken(x, z)) { lim = acc + step * 1.6; break; } // schon versorgt: weiter die Piste entlang
          const pl = planBuildingX(G, b.type, x, z, t.rot, null, t.express);
          if (pl.ok) return { plan: pl, pid: p.id, i: j, dir };
        }
      }
    }
    return null;
  },
  afterBuild(x, z, cost, terrain) {
    const G = this.G;
    buildNav(G);
    S3.afterChange(terrain);
    S3.sparkle(x, z);
    Sound.play('build');
    checkGoals(G);
    if (G.plan && !G.plan.total && G.time < 780) computePlan(G);
    Game.save();
  },
  detachSkiers(o) {
    const G = this.G;
    for (const s of G.skiers) {
      if (o.kind === 'lift' && ((s.st === 'queue' || s.st === 'ride') && s.lid === o.id)) { s.st = 'idle'; s.timer = 0.1; s.node = -1; s.afterIdle = null; s.wantsHome = true; s.x = o.a.x; s.z = o.a.z; }
      if (o.kind === 'building' && s.st === 'inside' && s.building === o.id) { s.st = 'idle'; s.timer = 0.1; s.afterIdle = 'resume'; }
      if (o.kind === 'building' && s.st === 'air' && s.air && s.air.b === o.id) endAir(G, s); // sofort am Landepunkt
      if (o.kind === 'building' && s.st === 'idle' && s.afterIdle === 'air' && s.airB === o.id) s.afterIdle = 'resume';
      if (o.kind === 'path' && s.pid === o.id) { s.st = 'fade'; s.timer = 0.6; }
      if (s.st === 'walk' && s.then && (s.then.b === o.id || s.then.lift === o.id)) { s.then = { type: 'exit' }; s.wantsHome = true; }
    }
    if (o.kind === 'lift') { o.queue = []; for (const c of o.cars) c.riders = []; }
  },

  // ---------- Auswahl ----------
  objectAt(px, py, g) {
    const G = this.G;
    // Gäste (nur wenn nah genug)
    if (S3.cam.dist < 1400) {
      let best = null, bd = 26;
      for (const s of G.skiers) {
        if (s.st === 'inside' || s.st === 'gone' || (s.st === 'ride' && G.byId.get(s.lid) && !['chair', 'kombi', 'tbar', 'plate', 'belt'].includes(LIFTS[G.byId.get(s.lid).type].carrier))) continue;
        const y = s.st === 'air' && s.ay !== undefined ? s.ay : s.st === 'ride' ? th(G, s.x, s.z) : th(G, s.x, s.z) + 2;
        const sc = S3.toScreen(s.x, y, s.z);
        const d = Math.hypot(sc.x - px, sc.y - py);
        if (d < bd) { bd = d; best = s; }
      }
      if (best) return { kind: 'guest', s: best };
    }
    if (!g) return null;
    const tol = Math.max(3, S3.cam.dist * 0.012);
    for (const b of G.buildings) if (bFoot(b).some((f) => pointInRect(f, g.x, g.z, tol))) return b;
    for (const l of G.lifts) for (const s of liftStations(l)) if (pointInRect(s, g.x, g.z, tol)) return l;
    let best = null, bd = 1e9;
    for (const l of G.lifts) { const [d] = distSeg(g.x, g.z, l.a.x, l.a.z, l.b.x, l.b.z); if (d < tol + 6 && d < bd) { bd = d; best = l; } }
    if (best) return best;
    for (const p of G.paths) { const [d] = distToPath(p, g.x, g.z); if (d < p.width / 2 + tol && d < bd) { bd = d; best = p; } }
    return best;
  },
  select(px, py) {
    const g = S3.pickGround(px, py);
    const o = this.objectAt(px, py, g);
    if (!o) { this.closeSheet(); if (g && !isOwned(this.G, g.x, g.z) && parcelOf(g.x, g.z) >= 0) this.showParcel(parcelOf(g.x, g.z)); return; }
    if (o.kind === 'guest') { this.openSheet({ kind: 'guest', s: o.s, live: true }); Tutorial.flag('guest'); return; }
    this.selectObj(o);
  },
  selectObj(o) { S3.showGhost({ kind: 'sel', obj: o }); this.openSheet({ kind: 'obj', obj: o, live: true }); },
  showParcel(p) { S3.showGhost({ kind: 'sel', obj: { kind: 'parcel', p } }); this.openSheet({ kind: 'parcel', p }); },
  objName(o) { return o.kind === 'building' ? o.name || bName(o) : o.name; },
  objPos(o) { if (o.kind === 'path') return [o.pts[0].x, o.pts[0].z]; if (o.kind === 'lift') return [o.a.x, o.a.z]; return [o.x, o.z]; },
  // Mitte eines Objekts (Weg: mittlerer Streckenpunkt, Lift und Zip-Line: zwischen beiden Enden)
  objMid(o) {
    if (o.kind === 'path') { const q = o.pts[o.pts.length >> 1]; return [q.x, q.z]; }
    if (o.kind === 'lift') return [(o.a.x + o.b.x) / 2, (o.a.z + o.b.z) / 2];
    if (isFinite(o.ex) && isFinite(o.ez)) return [(o.x + o.ex) / 2, (o.z + o.ez) / 2];
    return [o.x, o.z];
  },
  // Ort der letzten Bautätigkeit merken: Dort steht die Kamera beim Weiterspielen (Game.use); kommt in den Spielstand
  spot(x, z) {
    const G = this.G, c = S3.cam; if (!G || Game.viewing) return;
    G.lastAt = { x: Math.round(x), z: Math.round(z), d: Math.round(c.dist), yaw: Math.round(c.yaw * 1000) / 1000, p: Math.round(c.pitch * 1000) / 1000 };
  },

  openSheet(s) { Track.sheet(s); this.sheet = s; $('#sheet').classList.toggle('menu', s.kind === 'menu'); $('#sheet').hidden = false; $('#tray').hidden = true; this.refreshSheet(); },
  closeSheet() {
    if (this.sheet && (this.sheet.kind === 'obj' || this.sheet.kind === 'parcel')) S3.clearGhost();
    if (this.sheet && this.sheet.kind === 'guest' && S3.cam.follow) S3.cam.follow = null;
    this.sheet = null; $('#sheet').hidden = true;
  },
  refreshSheet(full = true) {
    const s = this.sheet; if (!s) return;
    if (this.sliding) return;
    const body = $('#sheet .sheet-body'), title = $('#sheet h2');
    const G = this.G;
    // Live-Aktualisierung: nur den veränderlichen Teil austauschen
    if (!full && s.built) {
      const live = body.querySelector('.live');
      let html = null;
      if (s.kind === 'obj' && !s.obj.removed) html = this.objLive(s.obj);
      else if (s.kind === 'guest' && s.s.st !== 'gone') html = this.guestLive(s.s);
      else if (s.kind === 'menu' && s.tab === 'overview') html = this.overviewHtml();
      else if (s.kind === 'menu' && s.tab === 'lifte') html = this.liftsHtml();
      else if (s.kind === 'menu' && s.tab === 'goals' && this.menuLive('goals')) html = this.goalsHtml();
      if (live && html !== null) { if (html !== s.lastLive) { s.lastLive = html; live.innerHTML = html; } return; }
    }
    s.built = true; s.lastLive = null;
    this.homeBtn(s.kind === 'menu' && !Game.viewing);
    // Textfelder nicht während des Tippens neu aufbauen. Nur Textfelder: Ein Schieberegler (Ticketpreis) behält in
    // manchen Browsern (Safari) nach dem Ziehen den Fokus, weil Knöpfe dort beim Tippen keinen bekommen – dann
    // reagierten Reiter und Knöpfe im Menü nicht mehr, bis man woanders hintippte.
    const ae = document.activeElement;
    if (s.kind === 'menu' && body.contains(ae) && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !/^(range|checkbox|radio|button|submit)$/.test(ae.type)))) return;
    body.innerHTML = '';
    if (s.kind === 'obj') {
      const o = s.obj;
      if (o.removed) { this.closeSheet(); return; }
      title.textContent = this.objName(o);
      body.appendChild(this.objInfo(o));
    } else if (s.kind === 'guest') {
      const k = s.s;
      if (k.st === 'gone') { title.textContent = k.name; body.innerHTML = '<p class="muted">' + escapeHtml(k.name) + ' ist nach Hause gefahren.</p>'; s.live = false; return; }
      title.textContent = k.name;
      body.appendChild(this.guestInfo(k));
    } else if (s.kind === 'parcel') {
      const p = s.p, owned = G.owned[p], price = parcelPrice(p, G), r = parcelRect(p);
      let hi = 0, lo = 1e9; for (let x = r.x0; x <= r.x1; x += 100) for (let z = r.z0; z <= r.z1; z += 100) { const h = th(G, x, z); hi = Math.max(hi, h); lo = Math.min(lo, h); }
      title.textContent = 'Grundstück ' + String.fromCharCode(65 + (p % PARCELS)) + (Math.floor(p / PARCELS) + 1);
      body.innerHTML = '<div class="stats">' + stat('Status', owned ? '✅ Gehört dir' : parcelBuyable(G, p) ? '🛒 Zu verkaufen' : '🔒 Nicht angrenzend') + stat('Fläche', '1 km²') + stat('Höhe', fmtNum(lo) + '–' + fmtNum(hi) + ' m') + stat('Preis', fmtMoney(price)) + '</div>' +
        (!owned && !isSandbox(G) ? '<p class="muted small">📈 Jedes weitere Grundstück wird ' + Math.round((LAND_GROWTH - 1) * 100) + ' % teurer' + (G.owned.filter(Boolean).length > (G.startOwned || 0) ? ' – du hast schon ' + (G.owned.filter(Boolean).length - (G.startOwned || 0)) + ' dazugekauft.' : '.') + '</p>' : '');
      if (!owned) {
        const row = el('div', 'btnrow');
        const b = btn('🛒 Für ' + fmtMoney(price) + ' kaufen', () => {
          if (!parcelBuyable(G, p)) { this.deny('Du kannst nur Grundstücke kaufen, die an dein Gebiet grenzen.', 'land', 'grenze'); return; }
          if (!buyParcel(G, p)) { this.deny('Nicht genug Geld.', 'land', 'geld'); return; }
          Track.bau('land', { kind: 'parcel' }, price);
          { const r = parcelRect(p); this.spot((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); }
          this.toast('🗺️ Neues Grundstück gekauft!', 'good'); Sound.play('build'); checkGoals(G);
          S3.renderSplat(); this.refreshSheet(); this.updateHud(true); Game.save();
        }, 'primary');
        if (!parcelBuyable(G, p) || !canAfford(G, price)) b.disabled = true;
        row.appendChild(b); body.appendChild(row);
      }
    } else if (s.kind === 'menu') {
      title.textContent = G.season === 'summer' ? 'Bergsommer' : 'Skigebiet';
      body.appendChild(this.menu(s.tab));
    }
    this.lockView(body);
  },
  // „Hauptmenü“ steht im Kopf des Menüs neben dem Schließen-Knopf: auf jedem Reiter sichtbar, auch auf dem Handy, wo die
  // Reiterzeile gewischt wird. Im fremden Skigebiet hat die Ansicht ihren eigenen Ausgang.
  homeBtn(show) {
    const head = $('#sheet .sheet-head');
    let h = head.querySelector('.home');
    if (!h) {
      h = el('button', 'home', '🏠 Hauptmenü');
      h.onclick = () => { Game.save(); this.closeSheet(); Game.showStart(); };
      head.insertBefore(h, head.querySelector('.close'));
    }
    h.hidden = !show;
  },
  // Ansehen-Modus (fremdes Skigebiet): in Fenstern nur anschauen. Alle Knöpfe, Regler und Eingaben sind gesperrt –
  // außer Reitern/Filtern und reinen Ansichtsknöpfen (Klasse view-ok: Zeigen, Folgen, Zum Dorf).
  lockView(root) {
    if (!Game.viewing || !root) return;
    let n = 0;
    root.querySelectorAll('button, input, select, textarea').forEach((e) => {
      if (e.closest('.tabs') || e.classList.contains('view-ok')) return;
      e.disabled = true; e.classList.add('view-locked'); e.tabIndex = -1; n++;
    });
    const tgt = root.querySelector('.tabbody') || root;
    if (n && !root.querySelector('.view-note')) tgt.insertBefore(el('p', 'view-note muted small', '👀 Nur ansehen – im Skigebiet eines anderen Spielers kannst du nichts ändern.'), tgt.firstChild);
  },

  objInfo(o) {
    const G = this.G, w = el('div');
    const live = el('div', 'live', this.objLive(o));
    w.appendChild(live);
    const row = el('div', 'btnrow');
    if (o.kind === 'lift') {
      row.appendChild(btn(o.open ? '⏸ Schließen' : '▶ Öffnen', () => { o.open = !o.open; this.refreshSheet(); }));
      row.appendChild(btn('✥ Punkte bearbeiten', () => { this.cancelTool(); this.setTool({ kind: 'lift', type: o.type, a: { ...o.a }, b: { ...o.b }, editOf: o, opts: { color: o.opts.color, extras: [...o.opts.extras] } }); this.tool.plan = planLift(G, o.type, o.a, o.b, o, this.tool.opts); S3.showGhost({ kind: 'lift', a: o.a, b: o.b, plan: this.tool.plan }); this.hint(); }));
      if (!o.build) row.appendChild(btn('🔧 Modernisieren', () => this.modernizeDlg(o), 'primary'));
    } else if (o.kind === 'path') {
      if (Ride.can(o)) row.appendChild(btn((G.season === 'summer' ? '🚵' : '⛷️') + ' Selbst fahren', () => Ride.start(o), 'primary view-ok'));
      row.appendChild(btn(o.open ? '⏸ Sperren' : '▶ Öffnen', () => { o.open = !o.open; this.refreshSheet(); }));
      row.appendChild(btn('✥ Punkte bearbeiten', () => { this.cancelTool(); this.setTool({ kind: 'path', type: o.type, width: o.width, ctrl: o.ctrl.map((c) => [...c]), snaps: o.ctrl.map(() => ''), editOf: o }); this.replan(); }));
      this.alongBtns(row, o);
    } else {
      if (o.type === 'pistenraupe' && !o.build) { const f = FAHR[Fahrt.art(G)]; row.appendChild(btn(f.icon + ' ' + f.name + ' fahren', () => Fahrt.vonSchild('b' + o.id), 'view-ok')); if (G.season === 'winter') row.appendChild(btn('🚜 Pistenraupe fahren', () => Fahrt.vonSchild('b' + o.id + 'r'), 'view-ok')); }
      if ((o.level || 1) < maxLevel(o.type) && !o.build) {
        const nx = BLEVELS[o.type][(o.level || 1) - 1];
        row.appendChild(btn('⬆ Ausbauen: ' + escapeHtml(nx.name), () => this.upgradeDlg(o), 'primary'));
      }
      row.appendChild(btn('✥ Versetzen', () => {
        this.cancelTool();
        if (BUILDINGS[o.type].zip) { this.setTool({ kind: 'zip', type: o.type, moveOf: o, a: { x: o.x, z: o.z }, b: { x: o.ex, z: o.ez }, last: 'b' }); this.rezip(); return; }
        this.setTool({ kind: 'building', type: o.type, moveOf: o }); this.tool.rot = o.rot; this.tool.plan = planBuildingX(G, o.type, o.x, o.z, o.rot, o); S3.showGhost({ kind: 'building', plan: this.tool.plan }); this.hint();
      }));
    }
    if (o.kind !== 'path' && !o.build && (o.age || 0) >= 3) row.appendChild(btn('🔧 Generalrevision · ' + fmtMoney(revisionCost(o)), () => this.revisionDlg(o)));
    if (o.kind !== 'building' || BUILDINGS[o.type].cat === 'gastro') row.appendChild(btn('✏️ Name', () => this.rename(o)));
    row.appendChild(btn('🧨 Abreißen', () => { this.closeSheet(); this.setTool({ kind: 'bulldoze' }); this.tool.target = o; S3.showGhost({ kind: 'sel', obj: o }); this.hint(); }, 'danger'));
    w.appendChild(row);
    return w;
  },
  // Zustand (Verschleiß) als Kennzahl
  wearStat(o) {
    if (o.build || o.kind === 'path') return '';
    const [lbl, cls] = wearState(o), a = o.age || 0;
    return stat('Zustand', '<span class="tag ' + cls + '">' + lbl + '</span> <small class="muted">' + a + ' ' + (a === 1 ? 'Saison' : 'Saisons') + (wearAge(o) ? ' · +' + Math.round((wearFactor(o) - 1) * 100) + ' % Kosten' : '') + '</small>');
  },
  async revisionDlg(o) {
    const G = this.G, c = revisionCost(o), name = this.objName(o);
    const ok = await this.confirmDlg('🔧 Generalrevision', '<b>' + escapeHtml(name) + '</b> wird komplett überholt und ist danach wieder wie neu: ' + (o.kind === 'lift' ? 'normale Betriebskosten und seltener Störungen.' : 'normaler Unterhalt.') + '<br><br>Kosten: <b>' + fmtMoney(c) + '</b> (' + Math.round(REVISION * 100) + ' % des Neuwerts)' + (canAfford(G, c) ? '' : '<br><span class="negt">Dafür reicht dein Geld nicht.</span>'), '🔧 Überholen');
    if (!ok) return;
    if (!doRevision(G, o)) { this.deny('Nicht genug Geld.', 'revision', 'geld', o.type); return; }
    Track.bau('revision', o, c); this.spot(...this.objMid(o));
    this.toast('🔧 ' + escapeHtml(name) + ' ist wieder wie neu.', 'good'); Sound.play('build');
    this.refreshSheet(); this.updateHud(true); Game.save();
  },
  objLive(o) {
    const G = this.G;
    let html = '';
    if (o.kind === 'lift') {
      const def = LIFTS[o.type];
      let status = o.build ? '🏗️ ' + (o.build.upgrade ? 'Umbau' : 'Im Bau') + ': noch ' + o.build.days + ' T' : liftRunning(G, o) ? '🟢 Fährt' : !o.open ? '⚪ Geschlossen' : o.broken > 0 ? '🔧 Störung' : !liftSeasonOk(G, o) ? '☀️ Im Sommer geschlossen' : !liftWindOk(G, o) ? '🌬️ Zu viel Wind' : '🌙 Betriebsschluss';
      if (o.night) status += ' · 💡 Flutlicht';
      const q = o.queue.reduce((s, k) => s + k.k, 0);
      const ex = (o.opts && o.opts.extras) || [];
      html = '<div class="sub">' + def.icon + ' ' + def.name + ' · ' + status + '</div><p class="muted small">Hersteller: ' + MAKERS[def.maker] + (ex.length ? ' · ' + ex.map((k) => L_OPTS[k].icon + ' ' + L_OPTS[k].name).join(', ') : '') + ' · Komfort ' + bar(liftComfort(o), '#2f74e0') + ' · Wind bis ' + (def.wind > 200 ? '∞' : def.wind + ' km/h') + '</p><div class="stats">' +
        stat('Länge', fmtNum(o.g.len) + ' m') + stat('Höhenunterschied', fmtNum(o.g.by - o.g.ay) + ' m') +
        stat('Förderleistung', fmtNum(def.cap) + ' P/h') + stat('Warteschlange', fmtNum(q)) +
        stat('Fahrten heute', fmtNum(o.ridesToday)) + stat('Ø Wartezeit', o.waitN ? Math.round(o.waitSum / o.waitN) + ' min' : '–') +
        stat('Betriebskosten', fmtMoney(liftOpCost(o) + (LIFT_STAFF[o.type] || 0)) + '/Tag') + this.wearStat(o) + '</div>' +
        (o.deadEnd ? '<p class="warnt">⚠️ Oben beginnt keine Piste – zeichne eine Piste ab der Bergstation.</p>' : o.noReturn ? '<p class="warnt">⚠️ Von oben führt kein Weg zurück ins Tal.</p>' : '') +
        (G.nav && G.nav.free && G.nav.free.has(G.nav.liftTop.get(o.id)) && G.season === 'winter' ? '<p class="muted">🏔️ Ab der Bergstation gibt es ' + G.nav.free.get(G.nav.liftTop.get(o.id)).length + ' Freeride-Variante(n) im Tiefschnee – Profis lieben das.</p>' : '') +
        (liftValley(G, o) ? '<p class="muted">🏘️ Talstation im Tal – hier steigen neue Gäste ein.</p>' : '');
    } else if (o.kind === 'path') {
      const d = PATHS[o.type];
      let sd = 0, gr = 0; for (let k = 0; k < o.pts.length; k++) { sd += snowAt(G, o, k); gr += o.groom[k]; }
      sd /= o.pts.length; gr /= o.pts.length;
      const status = !o.open ? '⚪ Gesperrt' : o.closed ? '⛔ ' + o.closed : '🟢 Offen';
      const head = o.type === 'piste' ? '<span class="dot" style="background:' + DIFF[o.diff].col + '"></span>' + DIFF[o.diff].name + ' (' + DIFF[o.diff].long + ')' : d.icon + ' ' + d.name;
      html = '<div class="sub">' + head + ' · ' + status + (o.night ? ' · 💡' : '') + '</div><div class="stats">' +
        stat('Länge', fmtNum(o.len) + ' m') + (o.type === 'loipe' ? stat('Form', isLoopPath(o) ? 'Runde' : 'hin und zurück') + stat('Langläufer heute', fmtNum(o.runsToday)) : stat('Gefälle', fmtNum(o.drop) + ' Hm') + stat(o.type === 'wander' ? 'Wanderer heute' : o.type === 'schlitten' ? 'Rodler heute' : 'Fahrten heute', fmtNum(o.runsToday))) + (o.type === 'rodel' ? stat('Fahrpreis', rodelFare(o) + ' €') + stat('Stehen an', fmtNum((o.rodQ || []).reduce((n, q) => n + q.k, 0))) : stat('Breite', o.width + ' m')) +
        ((o.type === 'piste' || o.type === 'loipe') && G.season === 'winter' ? stat('Schneehöhe', Math.round(sd) + ' cm') + stat('Präparierung', Math.round(gr * 100) + ' %') : '') +
        (o.type === 'schlitten' && G.season === 'winter' ? stat('Schneehöhe', Math.round(sd) + ' cm') : '') + '</div>' +
        (o.deadEnd ? '<p class="warnt">' + (o.type === 'tour' ? '⚠️ Die Route muss im Tal beginnen und oben an einer Piste (oder einem Freeride-Hang) enden.' : '⚠️ Sackgasse: Das Ende führt weder zu einem Lift noch ins Tal. Talwärts nehmen nur Kabinen- und Pendelbahnen Gäste mit.') + '</p>' : '') +
        (o.type === 'loipe' ? '<p class="muted">Langläufer zahlen 8 € Loipengebühr, parken am Start (blaues Schild) und laufen ' + (isLoopPath(o) ? 'Runden' : 'hin und zurück') + '. Ab etwa 10 cm Schnee ist die Loipe offen; Lifte brauchen sie nicht.</p>' : '') +
        (o.type === 'schlitten' ? '<p class="muted">Rodler zahlen 6 €, parken unten am Ziel, ziehen den Schlitten zu Fuß hinauf und fahren ein paar Mal hinunter. Ab etwa 10 cm Schnee ist die Bahn offen; Lifte braucht sie nicht.</p>' : '') +
        (o.type === 'wander' ? '<p class="muted">Wanderer nehmen im Sommer am liebsten einen Wanderweg und sind dort zufriedener als auf der Skipiste. Mountainbiker dürfen nicht darauf. Im Winter ist der Weg zu.</p>' : '') +
        (o.type === 'tour' ? '<p class="muted">Tourengeher steigen mit Fellen auf (12 € Tourenticket) und fahren über Pisten oder im Tiefschnee ab. Im Sommer ist die Route zu.</p>' : '') +
        (o.type === 'piste' && G.season === 'winter' && gr < 0.5 ? '<p class="muted">Buckelpiste! Eine Pistenraupen-Garage präpariert nachts.</p>' : '') +
        (o.type === 'piste' && G.season === 'winter' && sd < 25 ? '<p class="muted">Wenig Schnee – Schneekanonen helfen bei Frost.</p>' : '');
    } else {
      const d = BUILDINGS[o.type];
      const dd = bDef(o), lv = o.level || 1;
      let h = '<div class="sub">' + (lv > 1 ? escapeHtml(d.name) + ' · ' : '') + escapeHtml(bName(o)) + ' <small class="muted">· Stufe ' + lv + '/' + maxLevel(o.type) + '</small></div>' +
        (bShut(G, o) ? '<p class="warnt">❄️ Im Winter geschlossen – die Kühe stehen im Stall. Ab dem Sommer kehren wieder Gäste ein.</p>' : '') +
        (o.build ? '<p class="warnt">🏗️ ' + (o.build.upgrade ? 'Ausbau' : 'Baustelle') + ': noch ' + o.build.days + ' ' + (o.build.days === 1 ? 'Tag' : 'Tage') + ' ' + bar(1 - o.build.days / o.build.total, '#ff9f0a') + '</p>' : '') +
        '<p class="muted">' + escapeHtml(o.type === 'parkplatz' ? 'Platz für ' + fmtNum(dd.guests) + ' weitere Tagesgäste. Nur im Tal.' : d.desc) + '</p>' +
        (hasReach(o.type) && !o.build && !gastroReachable(G, o)
          ? '<p class="warnt">⚠️ <b>Hier kommt kein Gast vorbei.</b> ' + (d.zip || d.fly ? 'Wanderer steigen nur ein, wenn ihr Weg höchstens ca. ' + Math.round(buildingReach(o)) + ' m entfernt ist. Versetze ' + (d.zip ? 'die Zip-Line' : 'den Startplatz') + ' näher an einen Weg oder eine Bergstation – Gäste anlocken tut ' + (d.zip ? 'sie' : 'er') + ' trotzdem.'
            : 'Gäste kehren nur ein, wenn ihre Piste oder ihr Weg höchstens ca. ' + Math.round(buildingReach(o)) + ' m entfernt ist. Versetze den Betrieb näher an eine Strecke oder führe eine Piste vorbei.' + (d.cat === 'gastro' ? ' Bis dahin zählt er nicht als Gastronomie.' : '')) + '</p>' : '') +
        '<div class="stats">';
      if (d.cat === 'gastro') h += stat('Tische belegt', o.inside + ' / ' + dd.cap + ' <small class="muted">≈ ' + fmtNum(o.inside * this.groupK()) + ' Gäste</small>') + stat('Besucher heute', fmtNum(o.visitsToday)) + stat('Umsatz heute', fmtMoney(o.revenueToday)) + stat('Umsatz gesamt', fmtMoney(o.revenueTotal));
      if (BUILDINGS[o.type].beds) h += stat('Gäste letzte Nacht', fmtNum(o.visitsToday)) + stat('Umsatz gesamt', fmtMoney(o.revenueTotal));
      if (o.type === 'aussicht' || o.type === 'spielplatz') h += stat('Besucher heute', fmtNum(o.visitsToday)) + stat('Höhe', fmtNum(o.y) + ' m');
      if (d.spa) h += stat('Badegäste heute', fmtNum(o.visitsToday) + (o.inside ? ' <small class="muted">· ' + fmtNum(o.inside * this.groupK()) + ' gerade drin</small>' : '')) + stat('Belegt', o.inside + ' / ' + dd.cap) + stat('Umsatz heute', fmtMoney(o.revenueToday)) + stat('Umsatz gesamt', fmtMoney(o.revenueTotal));
      if (d.zip || d.fly) h += stat(d.zip ? 'Fahrten heute' : 'Tandemflüge heute', fmtNum(o.visitsToday)) + stat('Umsatz heute', fmtMoney(o.revenueToday)) + stat('Umsatz gesamt', fmtMoney(o.revenueTotal)) + stat('Preis', fmtMoney(dd.fee) + (d.fly ? ' je Flug' : ' je Fahrt'));
      if (d.zip) h += stat('Länge', fmtNum(Math.hypot(o.ex - o.x, o.ez - o.z)) + ' m') + stat('Seile', dd.ropes);
      if (d.fly) h += stat('Tandempiloten', dd.pilots) + stat('Höhe über dem Tal', fmtNum(o.y - BASE_ALT) + ' m');
      if (dd.beds) h += stat('Betten', dd.beds); if (dd.guests) h += stat('Gäste/Tag', '+' + dd.guests); if (dd.groom) h += stat('Präpariert', fmtNum(dd.groom / 1000) + ' km/Nacht'); if (dd.radius) h += stat('Reichweite', dd.radius + ' m');
      h += stat('Unterhalt', fmtMoney(dd.maint * wearFactor(o)) + '/Tag') + this.wearStat(o) + '</div>';
      if (o.type === 'rettung' && !o.build) h += this.rescueHtml(o);
      if (o.type === 'pistenraupe') h += this.groomHtml('🚜 Alle Pistenraupen im Gebiet'); // reichen alle Pistenraupen zusammen für das Gebiet?
      if (d.cat === 'gastro' && !d.apres) h += this.gastroHtml('🍲 Alle Hütten und Restaurants im Gebiet', o);
      if (d.apres) h += this.apresHtml('🎶 Après-Ski im Gebiet', o);
      if (d.spa && !o.build) {
        const wf = WEATHER[G.weather].guests;
        h += '<p class="small">' + (wf < 1 ? '♨️ Fängt heute <b>' + Math.round(dd.damp * 100) + ' %</b> des Wettereinbruchs ab (' + WEATHER[G.weather].name + ').' : '♨️ Bei Regen, Sturm oder Nebel fängt die Therme ' + Math.round(dd.damp * 100) + ' % des Wettereinbruchs ab. Heute ist dafür zu schönes Wetter.') + '</p>';
      }
      if (d.zip && !o.build) h += '<p class="muted small">' + (isWinter(G) ? '❄️ Im Winter steht die Zip-Line still.' : zipOk(G) ? '✅ In Betrieb – ' + ZIP.rate * 60 * dd.ropes + ' Fahrgäste pro Stunde.' : '⏸ Gerade kein Betrieb (Gewitter, Sturm oder außerhalb der Liftzeiten).') + '</p>';
      if (d.fly && !o.build) h += '<p class="muted small">' + (isWinter(G) ? '❄️ Im Winter wird hier nicht geflogen.' : flyOk(G) ? '🪂 Flugwetter! Die Schirme kreisen über dem Gebiet.' : '⏸ Kein Flugwetter oder außerhalb der Flugzeit (10–17 Uhr, Sonne oder Wolken, wenig Wind).') + '</p>';
      html = h;
    }
    return html;
  },
  guestInfo(s) {
    const w = el('div');
    w.appendChild(el('div', 'live', this.guestLive(s)));
    const row = el('div', 'btnrow');
    row.appendChild(btn(S3.cam.follow === s ? '📷 Nicht mehr folgen' : '📷 Folgen', () => { S3.cam.follow = S3.cam.follow === s ? null : s; if (S3.cam.follow) S3.cam.dist = Math.min(S3.cam.dist, 260); this.refreshSheet(); }, 'view-ok'));
    w.appendChild(row);
    return w;
  },
  guestLive(s) {
    const G = this.G;
    const type = { ski: ['⛷️', ['Anfänger', 'Fortgeschritten', 'Profi'][s.skill]], hike: ['🥾', 'Wanderer'], bike: ['🚵', 'Mountainbiker'], family: ['👨‍👩‍👧', 'Familie'], tour: ['🎿', 'Tourengeher'], sled: ['🛷', 'Rodler'], xc: ['🎿', 'Langläufer'] }[s.type].slice();
    if (s.free) type[1] += ' · Freerider';
    let act = '';
    const p = G.byId.get(s.pid), l = G.byId.get(s.lid);
    if (s.st === 'move') act = (s.mode === 'ski' ? 'fährt' : s.mode === 'bike' ? 'radelt' : s.mode === 'tour' ? 'steigt auf' : 'wandert') + ' auf ' + (p ? p.name : 'einem Weg');
    else if (s.st === 'free') act = 'fährt im Tiefschnee abseits der Piste 🏔️';
    else if (s.st === 'queue') act = 'wartet am ' + (l ? l.name : 'Lift') + ' (' + Math.round(s.wait) + ' min)';
    else if (s.st === 'ride') act = 'fährt mit dem ' + (l ? l.name : 'Lift');
    else if (s.st === 'inside') { const b = G.byId.get(s.building); act = b && BUILDINGS[b.type].spa ? 'wärmt sich in der Therme auf ♨️' : 'kehrt ein: ' + (b ? b.name : 'Hütte'); }
    else if (s.st === 'air') act = s.air && s.air.o && BUILDINGS[s.air.o.type].fly ? 'fliegt mit dem Gleitschirm 🪂' : 'saust die Zip-Line hinunter 🤸';
    else if (s.st === 'idle' && s.afterIdle === 'air') act = 'wartet auf den Start 🤸';
    else if (s.st === 'walk') act = s.wantsHome ? 'geht nach Hause' : 'ist zu Fuß unterwegs';
    else if (s.st === 'fallen') act = 'ist gestürzt 🤕';
    else if (s.st === 'buried' || s.st === 'injured') {
      const u = s.mis && s.mis.u, R = u && RESC[u.kind];
      act = (s.st === 'buried' ? 'ist von einer Lawine verschüttet 😱' : 'hat sich verletzt 🤕') + ' – ' +
        (!u ? (countB(G, 'rettung') ? 'alle Teams der Pistenrettung sind im Einsatz, bitte warten' : 'ohne Pistenrettung dauert es lange, bis Hilfe kommt') :
          u.ph === 'work' ? (s.st === 'buried' ? 'die Retter graben' : 'die Pistenrettung versorgt') :
          (u.ph === 'lift' ? (G.season === 'winter' ? 'das Akja-Team' : 'die Bergwacht') + ' fährt gerade mit dem Lift hinauf' : (G.season === 'winter' ? R.name : R.sname) + ' ist unterwegs') + ' (' + Math.round(G.time - s.mis.t0) + ' min seit dem Unfall)');
    }
    else if (s.st === 'rodel') { const lp = s.rod && G.byId.get(s.rod.pid), nm = lp ? lp.name : 'Sommerrodelbahn'; act = !s.rod || s.rod.ph === 'wait' ? 'steht an der ' + nm + ' an' : s.rod.ph === 'up' ? 'lässt sich die ' + nm + ' hinaufziehen' : 'saust die ' + nm + ' hinunter 🛷'; }
    else if (s.st === 'sled') { const lp = G.byId.get(s.pid); act = (s.dir > 0 ? 'rodelt die ' : 'zieht den Schlitten die ') + (lp ? lp.name : 'Rodelbahn') + (s.dir > 0 ? ' hinunter 🛷' : ' hinauf') + (s.runs ? ' (' + s.runs + '. Abfahrt geschafft)' : ''); }
    else if (s.st === 'xc') { const lp = G.byId.get(s.pid); act = 'läuft Langlauf auf der ' + (lp ? lp.name : 'Loipe') + ' (' + (s.done / 1000).toFixed(1).replace('.', ',') + ' km)'; }
    else act = 'schaut sich um';
    const mood = clamp(s.mood / 100, 0, 1);
    return '<div class="sub">' + type[0] + ' ' + type[1] + (s.k > 1 ? ' <small class="muted">(steht für ' + s.k + ' Gäste)</small>' : '') + '</div>' +
      '<p>' + escapeHtml(s.name) + ' ' + act + '.</p>' +
      '<div class="meters"><div>😊 Laune ' + bar(mood, mood > 0.6 ? '#34c759' : mood > 0.35 ? '#ff9f0a' : '#ff3b30') + '</div>' +
      '<div>🍽️ Hunger ' + bar(s.hunger, '#e07a2a') + '</div><div>⚡ Energie ' + bar(s.energy, '#2f74e0') + '</div></div>' +
      '<div class="sub">Gedanken</div>' + (s.thoughts.length ? '<ul class="thoughts">' + s.thoughts.map((t) => '<li>💭 ' + escapeHtml(t) + '</li>').join('') + '</ul>' : '<p class="muted">Noch keine.</p>') +
      '<p class="muted small">Fahrten heute: ' + s.runs + '</p>';
  },
  upgradeDlg(b) {
    const G = this.G;
    const card = $('#modal .mcard');
    const nx = BLEVELS[b.type][(b.level || 1) - 1], cur = bDef(b);
    const nd = { ...cur, ...nx };
    const diff = (k, lab, f = (v) => v) => (nd[k] !== undefined && nd[k] !== cur[k] ? '<li>' + lab + ': ' + f(cur[k] ?? 0) + ' → <b>' + f(nd[k]) + '</b></li>' : '');
    card.innerHTML = '<h2>⬆ ' + escapeHtml(bName(b)) + ' ausbauen</h2><p>Nächste Stufe: <b>' + escapeHtml(nx.name) + '</b></p><ul class="help">' +
      diff('cap', BUILDINGS[b.type].spa ? 'Plätze' : 'Tische') + diff('spend', 'Umsatz pro Gast', fmtMoney) + diff('bath', 'Badegäste (Grundzahl)') + diff('damp', 'Fängt Wettereinbruch ab', (v) => Math.round(v * 100) + ' %') +
      diff('fee', 'Preis', fmtMoney) + diff('ropes', 'Seile') + diff('share', 'Anteil der Wanderer', (v) => Math.round(v * 100) + ' %') + diff('pilots', 'Tandempiloten') + diff('beds', 'Betten') + diff('night', 'Preis pro Nacht', fmtMoney) + diff('guests', 'Zusätzliche Gäste') +
      diff('water', 'Wasser', (v) => fmtNum(v) + ' m³') + diff('groom', 'Präparierung pro Nacht', (v) => fmtNum(v / 1000) + ' km') + diff('radius', 'Reichweite', (v) => v + ' m') + diff('attract', 'Attraktivität', (v) => '×' + v) + diff('teams', 'Rettungsteams') + diff('unit', 'Fahrzeug', (v) => (v ? RESC[v].name : '–')) + diff('heli', 'Hubschrauber', (v) => (v ? 'ja' : 'nein')) + diff('maint', 'Unterhalt/Tag', fmtMoney) + '</ul>';
    const row = el('div', 'btnrow');
    const go = (express) => {
      const p = planUpgrade(G, b, express);
      if (!p.ok) { this.deny(p.err, 'ausbau', null, b.type); return; }
      if (!canAfford(G, p.cost)) { this.deny('Nicht genug Geld.', 'ausbau', 'geld', b.type); return; }
      for (const s of G.skiers) if (s.st === 'inside' && s.building === b.id) { s.st = 'idle'; s.timer = 0.1; s.afterIdle = 'resume'; }
      b.inside = 0;
      startUpgrade(G, b, p);
      Track.bau('ausbau', b, p.cost); this.spot(b.x, b.z);
      $('#modal').hidden = true;
      buildNav(G); S3.syncAll(); S3.sparkle(b.x, b.z); Sound.play('build');
      this.toast(p.days ? '🏗️ Ausbau gestartet – fertig in ' + p.days + ' ' + (p.days === 1 ? 'Tag' : 'Tagen') + '.' : '⬆ Ausgebaut!', 'good');
      this.refreshSheet(); this.updateHud(true); Game.save();
    };
    const p1 = planUpgrade(G, b, false), p2 = planUpgrade(G, b, true);
    row.appendChild(btn('Abbrechen', () => { $('#modal').hidden = true; }));
    row.appendChild(btn('⬆ ' + fmtMoney(p1.cost) + (p1.days ? ' · ' + p1.days + ' T' : ''), () => go(false), 'primary'));
    if (p1.days > 1) row.appendChild(btn('⚡ ' + fmtMoney(p2.cost) + ' · ' + p2.days + ' T', () => go(true)));
    card.appendChild(row);
    $('#modal').hidden = false;
  },
  modernizeDlg(l) {
    const G = this.G;
    const card = $('#modal .mcard');
    card.innerHTML = '<h2>🔧 ' + escapeHtml(l.name) + ' modernisieren</h2><p class="muted">Gleiche Trasse, neue Anlage oder neue Ausstattung. Während des Umbaus steht die Bahn still.</p>';
    const list = el('div', 'modlist');
    for (const k in LIFTS) {
      const d = LIFTS[k];
      if (k === 'teppich' && l.type !== 'teppich') continue;
      const extras = k === l.type ? [...new Set([...(l.opts.extras || []), ...(d.opts || [])])] : [];
      if (k === l.type && extras.length === (l.opts.extras || []).length) continue;
      const p = planLift(G, k, l.a, l.b, l, { color: l.opts.color, extras });
      const item = el('div', 'evcard');
      item.innerHTML = '<div><b>' + d.icon + ' ' + (k === l.type ? 'Nachrüsten: ' + extras.filter((e) => !(l.opts.extras || []).includes(e)).map((e) => L_OPTS[e].name).join(' + ') : d.name) + '</b><br><small>' + (p.ok ? fmtNum(d.cap) + ' P/h · ' + (p.days ? p.days + ' Tage Umbau' : 'sofort') : '🔒 ' + escapeHtml(p.err)) + '</small></div>';
      const b = btn(fmtMoney(p.cost), () => {
        if (!canAfford(G, p.cost)) { this.deny('Nicht genug Geld.', 'modernisierung', 'geld', k); return; }
        this.detachSkiers(l);
        buildLift(G, p, l);
        Track.bau('modernisierung', l, p.cost); this.spot(...this.objMid(l));
        $('#modal').hidden = true;
        this.afterBuild(l.b.x, l.b.z, p.cost, true);
        this.toast(l.build ? '🏗️ Umbau zur ' + d.name + ' gestartet – ' + l.build.days + ' Tage.' : '🔧 ' + escapeHtml(l.name) + ' modernisiert!', 'good');
        this.refreshSheet();
      }, 'primary');
      if (!p.ok) b.disabled = true;
      item.appendChild(b); list.appendChild(item);
    }
    if (!list.children.length) list.innerHTML = '<p class="muted">Für diese Trasse gibt es keine passende Modernisierung.</p>';
    card.appendChild(list);
    const row = el('div', 'btnrow'); row.appendChild(btn('Schließen', () => { $('#modal').hidden = true; })); card.appendChild(row);
    $('#modal').hidden = false;
  },
  async rename(o) { const n = await this.ask('Neuer Name', this.objName(o)); if (n) { o.name = n.slice(0, 30); this.refreshSheet(); } },

  // ---------- Menü ----------
  openMenu(tab) { this.openSheet({ kind: 'menu', tab, live: this.menuLive(tab) }); },
  // Menü-Reiter, die sich etwa alle 700 ms selbst aktualisieren (Aufgabenbrett: außer „Umfeld“ mit dem Verbund-Knopf)
  menuLive(tab) { return tab === 'overview' || tab === 'lifte' || (tab === 'goals' && this.goalSub !== 'umfeld'); },
  menu(tab) {
    const G = this.G, w = el('div');
    w.className = 'menuwrap';
    // Reiter mit Symbol: am PC als Leiste links, auf dem Handy als Zeile zum Wischen
    const tabs = el('div', 'tabs menutabs');
    for (const [id, ic, name] of MENU_TABS) {
      if (id === 'goals' && isSandbox(G)) continue;
      if (id === 'game' && Game.viewing) continue; // fremdes Skigebiet: kein Speichern, Laden, Exportieren
      const b = el('button', tab === id ? 'on' : '', '<span class="mi">' + ic + '</span><span class="mn">' + name + '</span>');
      b.onclick = () => { Track.count('reiter_' + id); this.sheet.tab = id; this.sheet.live = this.menuLive(id); this.refreshSheet(); $('#sheet .sheet-body').scrollTop = 0; };
      tabs.appendChild(b);
    }
    w.appendChild(tabs);
    setTimeout(() => { const on = tabs.querySelector('.on'); if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2; });
    const c = el('div', 'tabbody'); w.appendChild(c);
    if (tab === 'overview') { c.classList.add('live'); c.innerHTML = this.overviewHtml(); return w; }
    if (tab === 'village') { this.villageTab(c); return w; }
    if (tab === 'pisten') { this.pistenTab(c); return w; }
    if (tab === 'gebaeude') { this.buildingsTab(c); return w; }
    if (tab === 'lifte') { c.classList.add('live'); c.innerHTML = this.liftsHtml(); this.liftsBind(c); return w; }
    if (tab === 'finance') this.financeTab(c);
    else if (tab === 'events') {
      c.innerHTML = '<p class="muted">Ein Event findet am nächsten Tag statt und lockt zusätzliche Gäste an.</p>';
      if (G.nextEvent) c.insertAdjacentHTML('beforeend', '<p class="pos">📅 Morgen: ' + EVENTS[G.nextEvent.id].icon + ' ' + escapeHtml(eventTitle(G.nextEvent)) + '</p>');
      if (G.activeEvent) {
        const E = EVENTS[G.activeEvent.id], on = eventShowOn(G), p = el('p', 'pos', '🎪 Heute: ' + E.icon + ' ' + escapeHtml(eventTitle(G.activeEvent)) + (E.show ? ' <small class="muted">(' + (on ? 'läuft gerade' : G.time < E.show[0] ? 'ab ' + fmtTime(E.show[0]) + ' Uhr' : 'vorbei') + ')</small> ' : ''));
        if (on) p.appendChild(btn('👀 Ansehen', () => this.watchEvent(), 'view-ok'));
        c.appendChild(p);
      }
      for (const id in EVENTS) {
        const E = EVENTS[id];
        if (E.season && E.season !== G.season) continue;
        const ok = E.check(G);
        const card = el('div', 'evcard');
        card.innerHTML = '<div><b>' + E.icon + ' ' + E.name + (id === 'konzert' ? ' mit einem Star' : '') + '</b><br><small>' + (ok ? '+' + Math.round(E.boost * 100) + ' % Gäste' + (E.night ? ', doppelt so viele Nachtskifahrer' : '') + (E.apres ? ', doppelter Après-Umsatz' : '') : '🔒 ' + E.need) + '</small></div>';
        const b = btn(fmtMoney(E.cost), () => { const err = scheduleEvent(G, id); if (err) this.deny(err, 'event', null, id); else { Track.ev('event', { id, aktion: 'gebucht' }); this.toast(E.icon + ' ' + escapeHtml(eventTitle(G.nextEvent)) + ' ist für morgen geplant!', 'good'); Sound.play('build'); } this.refreshSheet(); }, 'primary');
        if (!ok || G.nextEvent) b.disabled = true;
        card.appendChild(b); c.appendChild(card);
      }
    } else if (tab === 'stats') {
      const h = G.history.slice(-20);
      if (!h.length) { c.innerHTML = '<p class="muted">Noch keine abgeschlossenen Tage.</p>'; return w; }
      const add = (title, vals, col, sg, max) => { const cv = document.createElement('canvas'); const x = el('section', 'box', '<h3>' + title + '</h3>'); x.appendChild(cv); c.appendChild(x); setTimeout(() => drawChart(cv, vals, col, sg, max)); };
      add('Gäste pro Tag', h.map((e) => e.guests), '#2f74e0');
      if (!isSandbox(G)) add('Betriebsergebnis pro Tag', h.map((e) => e.income - e.costs), '#34c759', true);
      add('Zufriedenheit (%)', h.map((e) => e.sat || 0), '#ff9f0a', false, 100);
      const paths = G.paths.filter((p) => p.type !== 'rodel').map((p) => '<tr><td>' + (p.type === 'piste' ? '<span class="dot" style="background:' + DIFF[p.diff].col + '"></span>' : PATHS[p.type].icon + ' ') + escapeHtml(p.name) + '</td><td>' + fmtNum(p.len) + ' m</td><td>' + fmtNum(p.runsToday) + '</td></tr>').join('');
      if (paths) c.insertAdjacentHTML('beforeend', box('⛷️ Wege heute', '<table class="tbl"><tr><th>Name</th><th>Länge</th><th>Fahrten</th></tr>' + paths + '</table>'));
      if (G.seasonLog.length) {
        let t = '<table class="tbl"><tr><th>Saison</th><th>Gäste</th><th>Ergebnis</th><th>Sterne</th></tr>';
        for (const s of G.seasonLog) t += '<tr><td>' + (s.season === 'winter' ? '❄️ ' : '☀️ ') + s.year + '</td><td>' + fmtNum(s.guests) + '</td><td>' + fmtMoney(s.income - s.costs - s.pause - (s.tax || 0)) + '</td><td>' + (s.rating * 5).toFixed(1) + '</td></tr>';
        c.insertAdjacentHTML('beforeend', box('📅 Vergangene Saisons', t + '</table>'));
      }
    } else if (tab === 'goals') this.goalsTab(c);
    else if (tab === 'log') {
      const L = G.log.slice().reverse();
      c.innerHTML = L.length ? '<ul class="log">' + L.map((m) => '<li class="' + m.kind + '"><small>Tag ' + (m.d + 1) + ' ' + fmtTime(m.t) + '</small> ' + escapeHtml(m.text) + '</li>').join('') + '</ul>' : '<p class="muted">Keine Meldungen.</p>';
    } else if (tab === 'game') {
      const r = el('div', 'btnrow');
      r.appendChild(btn('💾 Speichern', () => Game.save(true)));
      r.appendChild(btn('📂 Spielstände', () => { this.closeSheet(); this.slotDlg({ title: 'Spielstände', text: 'Bis zu ' + Slots.MAX + ' Spielstände. Dein aktuelles Spiel wird vor dem Wechsel gespeichert.', pick: 'manage' }); }));
      r.appendChild(btn('📤 Exportieren', () => SaveFile.export()));
      r.appendChild(btn('📥 Laden', () => SaveFile.import()));
      r.appendChild(btn('🎓 Tutorial', () => { this.closeSheet(); Tutorial.start(G, true); }));
      const sec = (t) => { const x = el('section', 'box', '<h3>' + t + '</h3>'); c.appendChild(x); return x; };
      const s1 = sec('💾 Spielstand ' + Game.slot + ' von ' + Slots.MAX); s1.appendChild(r);
      const cm = Cloud.slotMeta(Game.slot);
      s1.appendChild(el('p', 'muted small', Cloud.user
        ? '☁️ Angemeldet als <b>' + escapeHtml(Cloud.user.name || Cloud.user.email) + '</b> – dein Spielstand wird automatisch auf dem Server gespeichert' + (cm.dirty ? ' (wird gerade übertragen …)' : cm.at ? ' (zuletzt ' + escapeHtml(cm.at.slice(11, 16)) + ' Uhr)' : '') + ' und ist auf allen Geräten verfügbar, auf denen du dich anmeldest.'
        : '📴 Offline: Der Spielstand wird auf diesem Gerät gespeichert und beim nächsten Mal mit Verbindung auf den Server übertragen.'));
      if (Cloud.user) {
        const lo = el('div', 'btnrow');
        lo.appendChild(btn('🏷️ Nickname: ' + escapeHtml(Cloud.user.nickname || '–'), async () => { if (await Cloud.nickDlg(true)) this.refreshSheet(); }));
        lo.appendChild(btn('🚪 Abmelden', () => Cloud.logout()));
        s1.appendChild(lo);
      }
      s1.appendChild(el('p', 'muted small', 'Zusätzlich kannst du mit <b>Exportieren</b> eine Sicherungsdatei erzeugen und sie mit <b>Laden</b> wieder einspielen.'));
      const q = el('div', 'btnrow');
      const on = (k) => (k === 'auto' ? S3.autoQ : !S3.autoQ && S3.quality === k);
      for (const k of ['auto', 'minimal', 'niedrig', 'mittel', 'hoch', 'ultra']) {
        const n = k === 'auto' ? 'Auto' : QUAL[k].name;
        q.appendChild(btn((on(k) ? '● ' : '') + n, () => {
          if (k === 'auto') { Store.set('gipfelglueck-quality', 'auto'); Store.del(AUTOQ_KEY); S3.autoQ = true; Game.aq = null; S3.syncSplatRes(); }
          else S3.setQuality(k);
          Track.ev('technik', { art: 'wahl', grafik: k });
          this.refreshSheet();
        }, on(k) ? 'primary' : ''));
      }
      const s2 = sec('🖥️ Grafikqualität' + (S3.autoQ ? ' <small class="muted">(aktuell: ' + QUAL[S3.quality].name + ')</small>' : '')); s2.appendChild(q);
      s2.appendChild(el('p', 'muted small', 'Ultra: weiche Schatten, glitzernder Schnee, weite Sicht – nur für starke Geräte. Minimal: gröberes Bild mit weniger Bäumen, für schwache Handys und riesige Gebiete. Auto senkt die Stufe, wenn das Spiel ruckelt.'));
      if (FX.post) {
        const rf = el('div', 'btnrow');
        rf.appendChild(btn(FX.film ? '🎬 Filmeffekte an' : '🎬 Filmeffekte aus', () => { FX.setFilm(!FX.film); Track.ev('technik', { art: 'film', an: FX.film }); this.refreshSheet(); }, FX.film ? 'primary' : ''));
        s2.appendChild(rf);
        s2.appendChild(el('p', 'muted small', 'Filmeffekte: Lichtstrahlen im Morgendunst, Schatten in Ecken und unter Bäumen, leuchtende Fenster und Lampen, Bewegungsunschärfe beim Selbstfahren. Ab „Hoch“ (Lichtschein schon ab „Mittel“). Ausschalten, wenn das Bild ruckelt.'));
      }
      const rs = el('div', 'btnrow');
      rs.appendChild(btn(Game.saver ? '🔋 Akku sparen an' : '🔋 Akku sparen aus', () => { Game.setSaver(!Game.saver); Track.ev('technik', { art: 'sparen', an: Game.saver }); this.refreshSheet(); }, Game.saver ? 'primary' : ''));
      s2.appendChild(rs);
      s2.appendChild(el('p', 'muted small', 'Akku sparen: Solange du die Ansicht nicht bewegst, wird das Bild nur halb so oft gezeichnet. Das Handy bleibt kühler und der Akku hält länger, Gäste und Lifte bewegen sich dafür etwas weniger flüssig. Die Grafik selbst bleibt gleich.'));
      const r3 = el('div', 'btnrow');
      r3.appendChild(btn(Sound.on ? '🔊 Ton an' : '🔇 Ton aus', () => { Sound.toggle(); this.updateSoundBtn(); this.refreshSheet(); }));
      r3.appendChild(btn(Sound.ambOn ? '🌲 Umgebung an' : '🌲 Umgebung aus', () => { Sound.toggleAmb(); this.refreshSheet(); }));
      r3.appendChild(btn(Music.on ? '🎵 Musik an' : '🎵 Musik aus', () => { Music.toggle(); this.refreshSheet(); }));
      r3.appendChild(btn(Input.inertiaOn ? '🌀 Trägheit an' : '🌀 Trägheit aus', () => { Input.inertiaOn = !Input.inertiaOn; this.refreshSheet(); }));
      r3.appendChild(btn('📷 Fotomodus', () => { this.closeSheet(); Photo.open(); }));
      r3.appendChild(btn('🏆 Hall of Fame', () => { this.closeSheet(); News.fame(); }));
      if (Cloud.user) r3.appendChild(btn('💬 Gästebuch', () => { this.closeSheet(); News.guestbook(); }));
      if (Cloud.user && Cloud.user.admin) r3.appendChild(btn('🛡️ Admin', () => { this.closeSheet(); Admin.open(); }));
      r3.appendChild(btn('✨ Neuigkeiten', () => { this.closeSheet(); News.show(); }));
      if (Game.installEvt) r3.appendChild(btn('📲 Als App installieren', () => Game.install()));
      sec('🔊 Ton, Steuerung & mehr').appendChild(r3);
      c.insertAdjacentHTML('beforeend', box('📖 Anleitung', HELP_HTML) + '<p class="muted small">Pistengaudi · Version ' + GAME_VERSION + '</p>');
    }
    return w;
  },

  // Finanzen: Kontostand, Ticketpreis, Einnahmen/Ausgaben, Kredit – jeweils in einem eigenen Kasten
  financeTab(c) {
    const G = this.G, W = G.season === 'winter';
    if (isSandbox(G)) { c.innerHTML = box('', '<p class="muted">🎨 Freies Bauen: Geld spielt keine Rolle. Den Ticketpreis kannst du trotzdem einstellen – er bestimmt, wie viele Gäste kommen.</p>'); }
    const last = G.history[G.history.length - 1];
    const lastT = last && last.T && last.s === G.season && last.y === G.year ? last.T : null;
    const INC = [['🎟️', 'Tickets', (T) => T.tickets + T.night], ['🍲', 'Gastronomie', (T) => T.gastro], ['🏨', 'Hotel', (T) => T.hotel], ['🎿', 'Verleih & Schule', (T) => T.service], ['🅿️', 'Parken', (T) => T.parking],
      ['🛷', 'Rodelbahn', (T) => (T.rodel || 0) + (T.schlitten || 0)], ['🥾', 'Tourengeher', (T) => T.tour || 0], ['🎿', 'Loipen', (T) => T.loipe || 0], ['♨️', 'Therme', (T) => T.spa || 0], ['🤸', 'Zip-Line & Gleitschirm', (T) => T.zip || 0], ['🏆', 'Zielprämien', (T) => T.reward || 0]];
    const OUT = [['🚡', 'Liftbetrieb', (T) => T.costLift], ['👷', 'Personal', (T) => T.costStaff], ['🔧', 'Unterhalt', (T) => T.costMaint], ['❄️', 'Beschneiung', (T) => T.costSnow], ['🚜', 'Präparierung', (T) => T.costGroom],
      ['💡', 'Flutlicht', (T) => T.costLight], ['🏦', 'Zinsen', (T) => T.costInterest], ['🎪', 'Events & Reparaturen', (T) => T.costEvents], ['🚌', 'Skibus', (T) => T.costVillage || 0], ['🧾', 'Wareneinsatz (Gastro, Hotel, Verleih)', (T) => T.costGoods || 0]];
    const sumOf = (L, T) => (T ? L.reduce((s, r) => s + r[2](T), 0) : 0);
    const result = (T) => sumOf(INC, T) - sumOf(OUT, T);
    if (!isSandbox(G)) {
      // Saison bisher: abgeschlossene Tage dieser Saison + heute
      const seas = G.history.filter((e) => e.s === G.season && e.y === G.year && e.T).reduce((s, e) => s + result(e.T), 0) + result(G.today);
      c.insertAdjacentHTML('beforeend', '<div class="kpis fin">' +
        '<div class="kpi main"><span>Kontostand</span><b class="' + (G.money < 0 ? 'negt' : '') + '">' + fmtMoney(G.money) + '</b></div>' +
        '<div class="kpi"><span>Heute bisher</span><b>' + signed(result(G.today)) + '</b></div>' +
        '<div class="kpi"><span>Gestern</span><b>' + (lastT ? signed(result(lastT)) : '–') + '</b></div>' +
        '<div class="kpi"><span>Saison bisher</span><b>' + signed(seas) + '</b></div></div>');
    }
    // Ticketpreis
    const fair = G.forecast && isFinite(G.forecast.fair) ? G.forecast.fair : null;
    // Obergrenze: mindestens 95 €, sonst gut das Anderthalbfache des fairen Preises (große Gebiete sind mehr wert)
    const pmax = Math.max(95, Math.ceil(((fair || 0) * 1.5) / 5) * 5, Math.ceil(G.price / 5) * 5);
    const pbox = el('section', 'box');
    pbox.innerHTML = '<h3>🎟️ ' + (W ? 'Tageskarte' : 'Bergbahn-Ticket') + '</h3><div class="price"><b id="pv"></b><span id="pstate"></span></div>' +
      '<div class="prange"><input type="range" min="10" max="' + pmax + '" step="1" value="' + G.price + '" id="price" aria-label="Ticketpreis">' + (fair ? '<i class="fairmark" style="left:' + ((clamp(fair, 10, pmax) - 10) / (pmax - 10) * 100) + '%" title="fairer Preis"></i>' : '') + '</div>' +
      '<div class="pscale"><span>10 €</span>' + (fair ? '<span>fair: ca. ' + fair + ' €</span>' : '') + '<span>' + pmax + ' €</span></div>' +
      '<p class="muted small">Teurer als fair: weniger Gäste, die unzufriedener sind. Günstiger: mehr Gäste, aber weniger Geld pro Gast.</p>';
    c.appendChild(pbox);
    const r = pbox.querySelector('#price');
    const show = () => {
      pbox.querySelector('#pv').textContent = G.price + ' €';
      const d = fair ? G.price / fair : 1;
      const [cls, txt] = !fair ? ['', ''] : d > 1.15 ? ['bad', '💸 zu teuer'] : d > 1.04 ? ['warn', '↗ etwas teuer'] : d < 0.85 ? ['warn', '🤑 sehr günstig'] : d < 0.96 ? ['ok', '↘ günstig'] : ['ok', '👍 fair'];
      const st = pbox.querySelector('#pstate'); st.className = 'tag ' + cls; st.textContent = txt; st.hidden = !txt;
    };
    show();
    r.oninput = () => { Track.preis(G.price); G.price = +r.value; show(); };
    r.onchange = () => { computePlanKeep(G); };
    if (isSandbox(G)) return;
    // Einnahmen und Ausgaben: heute und gestern nebeneinander
    let h = '<table class="tbl money cmp"><tr><th></th><th>Heute</th><th>Gestern</th></tr>';
    const rows = (L, sign) => { let o = ''; for (const [ic, n, f] of L) { const a = f(G.today), b = lastT ? f(lastT) : 0; if (a || b) o += '<tr><td>' + ic + ' ' + n + '</td><td class="' + (sign > 0 ? 'pos' : 'negt') + '">' + (a ? (sign > 0 ? '+' : '−') + fmtMoney(a) : '–') + '</td><td class="' + (sign > 0 ? 'pos' : 'negt') + '">' + (b ? (sign > 0 ? '+' : '−') + fmtMoney(b) : '–') + '</td></tr>'; } return o; };
    const ri = rows(INC, 1), ro = rows(OUT, -1);
    h += '<tr class="grp"><td colspan="3">Einnahmen</td></tr>' + (ri || '<tr><td colspan="3" class="muted">noch keine</td></tr>');
    h += '<tr class="grp"><td colspan="3">Ausgaben</td></tr>' + (ro || '<tr><td colspan="3" class="muted">noch keine</td></tr>');
    h += '<tr class="sum"><td>Betriebsergebnis</td><td>' + signed(result(G.today)) + '</td><td>' + (lastT ? signed(result(lastT)) : '–') + '</td></tr>';
    const inv = (T) => (T ? (T.build || 0) + (T.land || 0) : 0);
    if (inv(G.today) || inv(lastT)) h += '<tr class="inv"><td>🏗️ Investitionen (Bau, Land)</td><td>' + (inv(G.today) ? fmtMoney(inv(G.today)) : '–') + '</td><td>' + (inv(lastT) ? fmtMoney(inv(lastT)) : '–') + '</td></tr>';
    c.insertAdjacentHTML('beforeend', box('📒 Einnahmen & Ausgaben', h + '</table>'));
    // Gewinnsteuer: Stand dieser Saison (ohne die Wartung in der Pause) und letzte Saison
    const sh = G.history.filter((e) => e.s === G.season && e.y === G.year);
    const sBase = Math.max(0, sh.reduce((t, e) => t + e.income - e.costs - (e.build || 0), 0) + result(G.today) - (G.today.build || 0) - (G.today.land || 0));
    const lastS = G.seasonLog[G.seasonLog.length - 1];
    c.insertAdjacentHTML('beforeend', box('🧾 Gewinnsteuer', '<div class="loan"><div><span class="muted small">Gewinn diese Saison</span><b>' + fmtMoney(sBase) + '</b></div><div><span class="muted small">Steuer bisher</span><b>' + fmtMoney(seasonTax(sBase)) + '</b></div><div><span class="muted small">Letzte Saison</span><b>' + (lastS ? fmtMoney(lastS.tax || 0) : '–') + '</b></div></div>' +
      '<p class="muted small">Am Saisonende: bis ' + fmtMoney(TAX[0][0]) + ' Gewinn steuerfrei, darüber ' + Math.round(TAX[1][1] * 100) + ' %, ab ' + fmtMoney(TAX[1][0]) + ' ' + Math.round(TAX[2][1] * 100) + ' %. Investitionen (Bauen, Land, Revisionen) mindern den Gewinn.</p>'));
    // Kredit
    const MAXL = 600000, kb = el('section', 'box');
    kb.innerHTML = '<h3>🏦 Kredit</h3><div class="loan"><div><span class="muted small">Offen</span><b>' + fmtMoney(G.loan) + '</b></div><div><span class="muted small">Zinsen pro Tag</span><b>' + fmtMoney(Math.round(G.loan * 0.0012)) + '</b></div><div><span class="muted small">Noch möglich</span><b>' + fmtMoney(MAXL - G.loan) + '</b></div></div>' +
      bar(G.loan / MAXL, G.loan > MAXL * 0.66 ? '#ff3b30' : G.loan > MAXL * 0.33 ? '#ff9f0a' : '#2f74e0') + '<p class="muted small">0,12 % Zinsen pro Tag · höchstens ' + fmtMoney(MAXL) + '</p>';
    // Betrag wählen, dann leihen oder tilgen; reicht der Rahmen (oder der offene Rest) nicht, gilt der kleinere Betrag
    const step = this.loanStep || 50000, tabs = el('div', 'tabs pfilter slim'), lr = el('div', 'btnrow');
    for (const v of [50000, 100000, 200000, 400000]) { const b = el('button', v === step ? 'on' : '', v / 1000 + ' T€'); b.title = fmtMoney(v); b.onclick = () => { this.loanStep = v; this.refreshSheet(); }; tabs.appendChild(b); }
    kb.appendChild(tabs);
    const up = () => Math.min(step, MAXL - G.loan), down = () => Math.min(step, G.loan);
    const b1 = btn('+ ' + fmtMoney(up() || step) + ' leihen', () => { const v = up(); if (v <= 0) return; G.loan += v; G.money += v; Track.geld('kredit', v); this.refreshSheet(); this.updateHud(true); });
    const b2 = btn(fmtMoney(down() || step) + ' tilgen', () => { const v = down(); if (v <= 0 || G.money < v) return; G.loan -= v; G.money -= v; Track.geld('tilgung', v); this.refreshSheet(); this.updateHud(true); });
    b1.disabled = up() <= 0; b2.disabled = down() <= 0 || G.money < down();
    lr.append(b1, b2);
    if (G.loan > step && G.money >= G.loan) lr.appendChild(btn('Alles tilgen', () => { if (G.money < G.loan) return; const t = G.loan; G.money -= G.loan; G.loan = 0; Track.geld('tilgung', t); this.refreshSheet(); this.updateHud(true); }));
    kb.appendChild(lr); c.appendChild(kb);
  },

  forecastHtml() {
    const G = this.G;
    if (!G.wq || !G.wq.length) return '';
    return '<div class="fc">' + G.wq.map((w, i) => {
      const d = seasonDate(G, G.day + 1 + i);
      return '<div><small>' + fmtDate(d) + '</small><span>' + WEATHER[w.weather].icon + '</span><b>' + w.temp + '°</b>' + (w.newSnow ? '<small>❄️ ' + w.newSnow + ' cm</small>' : w.wind > 60 ? '<small>🌬️ ' + w.wind + '</small>' : '<small>&nbsp;</small>') + '</div>';
    }).join('') + '</div>';
  },
  overviewHtml() {
    const G = this.G;
    const f = G.forecast || { f: {}, limits: {} };
    const d = seasonDate(G), hol = holidayName(d), wd = WEATHER[G.weather];
    const fac = f.f || {}, L = f.limits || {};
    const row = (icon, name, v, hint) => '<div class="fac"><span>' + icon + ' ' + name + '</span>' + bar(v / 1.6, v >= 1 ? '#34c759' : v >= 0.7 ? '#ff9f0a' : '#ff3b30') + '<small>' + hint + '</small></div>';
    const kv = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
    const winter = G.season === 'winter';
    let h = '<p class="ovhead">' + (winter ? '❄️ Wintersaison ' : '☀️ Sommersaison ') + G.year + ' · Tag ' + (G.day + 1) + ' von ' + seasonDays(G) + ' · ' + fmtDate(d, true) + (hol ? ' · 🎉 ' + hol : '') + '</p>';
    // Heute: die wichtigsten Zahlen
    h += '<div class="kpis">' +
      '<div class="kpi"><span>Gäste heute</span><b>' + fmtNum(G.today.guests) + '<small> / ' + fmtNum(f.total || 0) + ' erwartet</small></b></div>' +
      '<div class="kpi"><span>Zufriedenheit</span><b>' + (G.today.satN ? Math.round(G.today.satSum / G.today.satN) + ' %' : '–') + '</b></div>' +
      '<div class="kpi"><span>Bewertung</span><b>' + starsHtml(G.reputation) + '</b></div>' +
      '<div class="kpi"><span>Wetter</span><b>' + wd.icon + ' ' + G.temp + ' °C<small> ' + wd.name + '</small></b></div></div>';
    // Berg und Schnee (nur Winter)
    if (winter) {
      h += box('🏔️ Berg & Schnee', '<div class="kv">' + kv('Schnee im Tal', Math.round(snowDepth(G, meltRef())) + ' cm') + kv('Lawinengefahr', G.avalancheRisk > 0.4 ? '🔴 hoch' : G.avalancheRisk > 0.15 ? '🟠 mittel' : '🟢 gering') +
        kv('Wasser für Kanonen', waterCap(G) ? fmtNum(G.water || 0) + ' / ' + fmtNum(waterCap(G)) + ' m³' : 'nur Bach') +
        kv('Freeride', G.nav && G.nav.free && G.nav.free.size ? (G.freeClosed ? '🚫 gesperrt' : G.nav.free.size + ' Hänge') + (G.today.freeRuns ? ' · ' + fmtNum(G.today.freeRuns) + ' Abf.' : '') : '–') +
        (G.today.tourers || G.paths.some((p) => p.type === 'tour') ? kv('Tourengeher', fmtNum(G.today.tourers)) : '') +
        (G.today.xc || G.paths.some((p) => p.type === 'loipe') ? kv('Langläufer', fmtNum(G.today.xc || 0)) : '') +
        (G.today.rodler || G.paths.some((p) => p.type === 'schlitten') ? kv('Rodler', fmtNum(G.today.rodler || 0)) : '') + '</div>');
    }
    const fc = this.forecastHtml();
    if (fc) h += box('🌤️ Wettervorhersage', fc);
    // Was die Gäste stört
    const cm = topComplaints(G.today, 3), lh = G.history[G.history.length - 1], list = cm.length ? cm : (lh && lh.cmp) || [];
    h += this.gastroHtml();
    h += this.apresHtml();
    if (list.length) h += box('😕 Was die Gäste stört', '<ul class="help">' + list.map((k) => '<li>' + COMPLAINTS[k].icon + ' <b>' + COMPLAINTS[k].text + '</b> – ' + COMPLAINTS[k].tip + '</li>').join('') + '</ul>', 'warnbox');
    // Wie viele Gäste können kommen? Der kleinste Wert begrenzt – er wird hervorgehoben.
    const lim = [['📣', 'Nachfrage', L.demand || 0], ['🚗', 'Anreise / Parken', L.arrive || 0], ['🚡', 'Liftkapazität', L.lifts || 0]];
    const mn = Math.min(...lim.map((x) => x[2]));
    h += box('🚦 Wie viele Gäste können kommen?', '<div class="kv lim">' + lim.map(([ic, n, v]) => '<div class="' + (v === mn && G.lifts.length ? 'eng' : '') + '"><span>' + ic + ' ' + n + (v === mn && G.lifts.length ? ' <i class="tag warn">Engpass</i>' : '') + '</span><b>' + fmtNum(v) + '</b></div>').join('') +
      kv('🏨 Hotelgäste', fmtNum(f.hotel || 0)) + (f.vill ? kv('🏘️ Ferienwohnungen', fmtNum(f.vill)) : '') + '</div>' +
      (f.reason ? '<p class="warnt small">ℹ️ ' + escapeHtml(f.reason) + '</p>' : ''));
    // Attraktivität
    h += box('✨ Was Gäste anlockt',
      row('⛷️', winter ? 'Pistenangebot' : 'Wege & Attraktionen', fac.offer || 0, winter ? 'mehr km und alle Farben' : 'Wanderwege, Bike-Trails, Rodelbahn') +
      row('🚡', 'Lifte', fac.lifts || 0, 'Förderleistung') +
      row('🍲', 'Gastronomie', fac.gastro || 0, 'Tische in Hütten an den Strecken') +
      (winter ? row('❄️', 'Schnee & Pisten', fac.snow || 0, 'Schneekanonen, Pistenraupen') : '') +
      row('⭐', 'Ruf', fac.rep || 0, 'zufriedene Gäste') +
      row('💶', 'Preis-Leistung', fac.price || 0, 'fair wären ca. ' + (f.fair || '–') + ' €') +
      row(wd.icon, 'Wetter', fac.weather || 0, wd.name + (f.spaDamp ? ' · Therme fängt ' + Math.round(f.spaDamp * 100) + ' % ab' : '')) +
      (fac.holiday > 1 ? row('🎉', 'Ferien', fac.holiday, hol) : '') + (fac.event > 1 ? row('🎪', 'Event', fac.event, eventTitle(G.activeEvent)) : '') +
      (fac.rival ? row(f.verbund ? '🤝' : '🥊', f.verbund ? 'Skiverbund' : 'Konkurrenz', fac.rival, (f.verbund ? 'gemeinsamer Skipass mit ' : 'Vergleich mit ') + escapeHtml(G.rival ? G.rival.name : 'dem Nachbargebiet')) : '') +
      (fac.prestige > 1 ? row('🎖️', 'Prestige', fac.prestige, 'Rang und Gütesiegel') : ''));
    return h;
  },
  // Après-Ski: wer wollte feiern, wer fand Platz, wer fand keine Bar (Zahlen vom letzten Tag, gezählt beim Heimgehen)
  apresHtml(title = '🎶 Après-Ski', self) {
    const G = this.G, kv = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
    const bars = G.buildings.filter((b) => !b.build && BUILDINGS[b.type].apres);
    const last = G.history[G.history.length - 1], T = last && last.T && last.s === G.season ? last.T : null;
    const want = T ? T.apresWant || 0 : 0, inn = T ? T.apresIn || 0 : 0, full = T ? T.apresFull || 0 : 0, none = T ? T.apresNone || 0 : 0;
    const tip = '<p class="muted small">Wer gern feiert, hört nachmittags früher auf und fährt ohne Lift zur nächsten Bar; im Tal gehen Gäste bis ca. ' + VALLEY_BAR + ' m zu Fuß hinüber. Ohne Bar fahren sie etwas enttäuscht heim.</p>';
    if (!bars.length) return box(title, '<p class="warnt">❌ Keine Après-Ski-Bar' + (want ? ': gestern wollten ' + fmtNum(want) + ' Gäste nach dem Skifahren feiern und sind enttäuscht heimgefahren.' : '.') + '</p><p class="muted small">Baue eine Schirmbar oder die Gaudi-Alm im Tal – am Ende der Talabfahrt oder neben einer Talstation.</p>' + tip, want ? 'warnbox' : '');
    const off = bars.filter((b) => !gastroReachable(G, b));
    let st, bad = false;
    if (!want) st = '<p class="muted">Noch keine Zahlen – gefeiert wird ab dem Nachmittag.</p>';
    else if (inn >= want * 0.75) st = '<p class="pos">✅ ' + Math.round(inn / want * 100) + ' % der Gäste mit Lust auf Après-Ski haben gestern gefeiert.</p>';
    else {
      bad = true;
      st = '<p class="warnt"><b>⚠️ Nur ' + Math.round(inn / want * 100) + ' % haben gefeiert.</b> ' +
        (full > none ? 'Die Bars waren voll – baue sie aus oder baue eine weitere.' : 'Viele fanden keine Bar auf dem Heimweg: Bars stehen am besten am Ende der Talabfahrten oder neben den Talstationen.') + '</p>';
    }
    return box(title, st + (off.length ? '<p class="warnt small">⚠️ Hier kommt nach dem Skifahren niemand vorbei: ' + off.map((b) => '<b>' + escapeHtml(b.name || bName(b)) + '</b>').join(', ') + '.</p>' : '') +
      '<div class="kv">' + kv('Wollten feiern', fmtNum(want)) + kv('Haben gefeiert', fmtNum(inn)) + kv('Bar war voll', fmtNum(full)) + kv('Keine Bar gefunden', fmtNum(none)) +
      kv('Tische', fmtNum(bars.reduce((s, b) => s + bDef(b).cap, 0)) + ' <small class="muted">(' + bars.length + (bars.length === 1 ? ' Bar' : ' Bars') + ')</small>') + '</div>' + tip, bad ? 'warnbox' : '');
  },
  // Personen je Gästegruppe heute (die Simulation rechnet mit Gruppen; Tische zählen Gruppen)
  groupK() { return this.G && this.G.plan ? this.G.plan.k : 1; },
  // Gastronomie: Wo klemmt es, und was hilft? Die Summe aller Tische sagt wenig (volle Hütten auf der einen Seite des Berges,
  // leere auf der anderen), darum stehen oben die drängendsten Stellen (gastroAdvice), dann die Abdeckung der Strecken.
  // Knöpfe mit data-food behandelt init(): „map“ öffnet die Gastro-Ansicht, eine Nummer zeigt dieses Objekt darin.
  gastroHtml(title = '🍲 Gastronomie', self) {
    const G = this.G, g = gastroInfo(G), pct = (v) => Math.round(v * 100) + ' %', C = foodCover(G);
    const kv = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
    const nm = (o) => '<b>' + escapeHtml(o.name || (o.kind === 'building' ? bName(o) : '')) + '</b>', when = g.today ? 'heute' : 'gestern';
    const adv = gastroAdvice(G, g), full = adv.filter((x) => x.k === 'voll'), miss = adv.filter((x) => x.k === 'fehlt');
    const map = '<div class="btnrow"><button class="btn view-ok" data-food="map">🗺️ Auf der Karte ansehen</button></div>';
    const rows = adv.slice(0, 4).map((x) => '<div class="gadv"><i class="fsw f' + (x.k === 'voll' ? 2 : x.k === 'fehlt' ? 3 : 9) + '"></i><span>' +
      (x.k === 'voll' ? nm(x.o) + (x.up ? ' ausbauen oder eine zweite Hütte daneben' : ' ist voll ausgebaut: zweite Hütte daneben') + '<small>' + when + ' mittags voll, ' + fmtNum(x.n) + ' Gäste abgewiesen</small>'
        : x.k === 'fehlt' ? 'Hütte ' + (x.o.kind === 'lift' ? 'am Lift ' : 'an der Strecke ') + nm(x.o) + ' bauen<small>' + fmtNum(x.n) + ' Gäste hatten dort ' + when + ' Riesenhunger, der nächste freie Tisch ist weit weg</small>'
          : nm(x.o) + ' näher an eine Strecke versetzen<small>Dort kommt kein Gast vorbei, der Betrieb zählt nicht</small>') +
      '</span><button class="btn sm view-ok" data-food="' + x.o.id + '" aria-label="Auf der Karte zeigen">📍</button></div>').join('');
    if (!g.list.length) return box(title, '<p class="negt">❌ Keine Hütte und kein Restaurant an einer Strecke: Hungrige Gäste finden nichts zu essen und werden unzufrieden.</p>' + rows + '<p class="muted small">Baue Hütten direkt an die Pisten (Gebäude → Gastro). Beim Platzieren siehst du, welche Strecken eine Hütte versorgt.</p>', 'warnbox');
    const few = g.seats < g.need, roomy = g.per.filter((x) => x.seen && !x.over && x.peak < 0.7).length;
    let st;
    if (few) st = '<p class="warnt"><b>⚠️ Insgesamt zu wenig Tische:</b> ' + fmtNum(g.seats) + ' für mittags etwa ' + fmtNum(g.need) + ' Gästegruppen.</p>';
    else if (full.length) st = '<p class="warnt"><b>⚠️ ' + full.length + ' von ' + g.list.length + ' Betrieben ' + (full.length === 1 ? 'war' : 'waren') + ' ' + when + ' mittags voll.</b>' + (roomy ? ' Gleichzeitig hatte' + (roomy === 1 ? ' einer' : 'n ' + roomy) + ' noch viel Platz: Die Tische stehen nicht dort, wo die Gäste sind.' : '') + '</p>';
    else if (miss.length) st = '<p class="warnt"><b>⚠️ Tische gibt es genug,</b> aber nicht überall rechtzeitig erreichbar.</p>';
    else st = '<p class="pos">✅ ' + (g.measured ? 'Die Gastronomie reicht' + (g.peak !== null ? ' – mittags höchstens ' + pct(g.peak) + ' belegt.' : '.') : 'Genug Tische für die erwarteten Gäste. Wie voll die Hütten werden, siehst du nach dem ersten Mittag.') + '</p>';
    const L = C ? C.len : [0, 0, 0, 0], sum = L[0] + L[1] + L[2] + L[3];
    const cover = sum ? '<div class="gcov" role="img" aria-label="' + FOOD_TXT.map((t, i) => t + ' ' + pct(L[i] / sum)).join(', ') + '">' + L.map((v, i) => (v ? '<i class="fsw f' + i + '" style="flex:' + Math.round(v) + '"></i>' : '')).join('') + '</div><div class="leg">' +
      FOOD_TXT.map((t, i) => (L[i] / sum >= 0.005 ? '<span><i class="fsw f' + i + '"></i>' + t + ' ' + pct(L[i] / sum) + '</span>' : '')).join('') + '</div>' : '';
    const tbl = g.per.slice(0, 6).map((x) => '<tr' + (self && x.b === self ? ' class="me"' : '') + '><td>' + escapeHtml(x.b.name || bName(x.b)) + '</td><td>' + x.cap + '</td><td>' + (x.seen ? pct(x.peak) : 'neu') + '</td><td>' + (x.seen ? fmtNum(x.full) : '–') + '</td></tr>').join('');
    return box(title, st + rows + (cover ? '<p class="gcap">So sind deine ' + (isWinter(G) ? 'Pisten' : 'Wege') + ' versorgt</p>' + cover : '') + map +
      '<div class="kv">' + kv('Tische', fmtNum(g.seats) + ' <small class="muted">(' + g.list.length + (g.list.length === 1 ? ' Betrieb' : ' Betriebe') + ' · ≈ ' + fmtNum(g.seats * g.k) + ' Gäste)</small>') + kv('Bedarf mittags', 'ca. ' + fmtNum(g.need) + ' Tische') +
      kv('Belegt ' + when, g.measured && g.avg !== null ? 'Ø ' + pct(g.avg) + ' · Spitze ' + pct(g.peak) : '–') + '</div>' +
      (g.list.length > 1 ? '<table class="tbl gtbl"><tr><th>Betrieb</th><th>Tische</th><th>Spitze</th><th>abgewiesen</th></tr>' + tbl + '</table>' : '') +
      '<p class="muted small">An einem Tisch sitzt eine Gästegruppe (' + (g.k > 1 ? 'heute je ca. ' + g.k + ' Personen' : 'heute je 1 Person') + '). Gäste kehren ein, wenn ihre Strecke höchstens ca. 150 m am Betrieb vorbeiführt; ab etwa 12 Uhr suchen hungrige Gäste den Weg zur nächsten Hütte. Gemessen wird mittags von 11:30 bis 14 Uhr.</p>', few || full.length || miss.length ? 'warnbox' : '');
  },
  // ---------- Gastro-Ansicht (S3.setOverlay('food')): Legende, Schilder, Bauvorschau ----------
  // foodView: vom Spieler eingeschaltet (bleibt nach dem Bauen an); beim Platzieren einer Hütte geht sie von selbst an
  showFood(on = true) {
    this.foodView = on;
    if (on) Track.ev('funktion', { name: 'gastrokarte' });
    if (!this.foodTool()) S3.setOverlay(on ? 'food' : null);
    this.foodLegend();
  },
  // Wird gerade eine Hütte platziert oder versetzt, die in dieser Jahreszeit offen ist?
  foodTool() { const t = this.tool, d = t && t.kind === 'building' && BUILDINGS[t.type]; return !!d && d.cat === 'gastro' && !d.apres && d.closed !== this.G.season; },
  // Bauvorschau neu rechnen: Was bringt die Hütte an dieser Stelle?
  foodPreviewTool() {
    const t = this.tool;
    if (!this.foodTool()) { if (S3.foodPv) S3.previewFood(null); return null; }
    const p = t.plan, res = p && p.ok ? foodPreview(this.G, t.type, p.x, p.z, t.moveOf) : null;
    S3.previewFood({ res, skip: t.moveOf || null });
    return res;
  },
  // Satz für den Bauhinweis
  foodHint(r) {
    const km = (m) => (m / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km ' + (isWinter(this.G) ? 'Piste' : 'Weg');
    const rel = r.relief.slice(0, 2).map((b) => '<b>' + escapeHtml(b.name || bName(b)) + '</b>').join(' und ');
    if (r.gain < -50) return '<small class="negt">⚠️ Schlechter als am alten Platz: ' + km(-r.gain) + ' weniger gut versorgt' + (rel ? ', entlastet aber ' + rel : '') + '.</small>';
    if (r.gain < 50 && !rel && this.tool.moveOf) return '<small>ℹ️ Versorgt etwa so viel wie am alten Platz.</small>';
    if (r.gain < 50 && !rel) return '<small>ℹ️ Hilft hier wenig: Rundum gibt es schon freie Tische in der Nähe. Besser an violette oder rote Strecken.</small>';
    return '<small class="pos">✅ ' + (r.gain >= 50 ? 'Versorgt ' + km(r.gain) + ' neu' + (rel ? ' und entlastet ' + rel : '') : 'Entlastet ' + rel) + '.</small>';
  },
  foodLegend() {
    const e = $('#foodleg'), on = !!this.G && S3.overlay === 'food';
    if (!on) { if (!e.hidden) e.hidden = true; return; }
    const tool = !!this.tool, seen = foodHuts(this.G).some((b) => gastroLoad(this.G, b).seen), key = tool + '|' + seen;
    if (e.dataset.key !== key) {
      e.dataset.key = key;
      e.innerHTML = (tool ? '' : '<div class="fl-h"><b>🍲 Wo gibt es mittags einen freien Tisch?</b><button class="fl-x" aria-label="Gastro-Ansicht beenden">✕</button></div>') +
        '<div class="fl-i">' + FOOD_TXT.map((t, i) => '<span><i class="fsw f' + i + '"></i>' + t + '</span>').join('') + '</div>' +
        (tool ? '' : '<small>' + (seen ? 'An den Hütten: Belegung und abgewiesene Gäste · 🍽️ Gäste mit Riesenhunger' : 'Wie voll die Hütten sind, siehst du nach dem ersten Mittag.') + '</small>');
      const x = e.querySelector('.fl-x'); if (x) x.onclick = () => this.showFood(false);
    }
    e.hidden = false;
  },
  // Schilder der Gastro-Ansicht: Belegung je Betrieb und Strecken mit Riesenhunger; aus der Ferne kurz
  foodLabels(want) {
    const G = this.G, far = S3.cam.dist > 2200, still = this.tool ? ' still' : '', g = gastroInfo(G), off = new Set(g.off), huts = foodHuts(G, this.tool && this.tool.moveOf);
    for (const b of huts) {
      const l = gastroLoad(G, b), nm = far ? '' : ' ' + (b.name || bName(b)) + ' ·';
      const txt = b.build ? '🏗️' + nm + ' ' + b.build.days + ' T' : off.has(b) ? '🍲' + nm + ' ⚠️ abseits' : !l.seen ? '🍲' + nm + ' neu' : l.full ? '🍲' + nm + ' voll' + (far ? ' · ' + fmtNum(l.rej) : ', ' + fmtNum(l.rej) + ' abgewiesen') : '🍲' + nm + ' ' + Math.round(l.peak * 100) + ' %';
      want.set('b' + b.id, { x: b.x, y: b.y + 16, z: b.z, txt, cls: 'lbl' + (l.full ? ' voll' : off.has(b) ? ' warn' : '') + still, obj: b });
    }
    const min = Math.max(2 * g.k, g.guests * 0.005);
    for (const { o, n } of g.hAt.slice(0, 8)) if (n >= min) {
      const [x, z] = o.kind === 'lift' ? [o.a.x, o.a.z] : this.objMid(o);
      want.set('h' + o.id, { x, y: th(G, x, z) + 12, z, txt: '🍽️ ' + fmtNum(n) + (far ? '' : ' mit Riesenhunger'), cls: 'lbl bad' + (huts.some((b) => Math.hypot(b.x - x, b.z - z) < S3.cam.dist * 0.08) ? ' unter' : '') + still, obj: o }); // neben einer Hütte: unter deren Schild
    }
  },
  // Lifte: Auslastung heute (Fahrten gegen Förderleistung seit Betriebsbeginn), Wartezeit, Schlange
  // Aussehen aller Bahnen (gebietsweit): Liftfarbe und Stil der Stationen kuppelbarer Bahnen
  liftLookHtml() {
    const G = this.G, lock = Game.viewing ? ' view-locked" disabled' : '"';
    let h = '<div class="optrow"><span class="muted">Farbe</span><button class="chip' + (G.liftColor == null ? ' on' : '') + lock + ' data-act="lcol" data-v="">Je Bahntyp</button>';
    for (const c of LIFT_COLORS) h += '<button class="swatch' + (G.liftColor === c ? ' on' : '') + lock + ' data-act="lcol" data-v="' + c + '" style="background:#' + c.toString(16).padStart(6, '0') + '" title="Liftfarbe"></button>';
    h += '</div><div class="optrow"><span class="muted">Stationen</span>';
    STATION_STYLES.forEach((s, i) => { h += '<button class="chip' + ((G.liftStyle || 0) === i ? ' on' : '') + lock + ' data-act="lstyle" data-v="' + i + '">' + s.name + '</button>'; });
    return box('🎨 Aussehen der Bahnen', h + '</div><p class="muted small">Gilt für alle Bahnen im Gebiet.</p>');
  },
  liftsHtml() {
    const G = this.G;
    if (!G.lifts.length) return this.liftLookHtml() + box('', '<p class="muted">Noch keine Lifte. Öffne unten <b>Lifte</b> und baue den ersten im grünen Talboden.</p>');
    const t = clamp(G.time, LIFT_OPEN, isWinter(G) ? LIFT_CLOSE : LIFT_CLOSE + 60), hours = Math.max(0, (t - LIFT_OPEN) / 60);
    const rows = G.lifts.map((l) => {
      const def = LIFTS[l.type], q = l.queue ? l.queue.reduce((s, k) => s + k.k, 0) : 0, wait = l.waitN ? l.waitSum / l.waitN : null;
      const util = hours > 0.25 && !l.build ? l.ridesToday / (def.cap * hours) : null;
      return { l, def, q, wait, util };
    }).sort((a, b) => byName(a.l, b.l));
    const capSum = G.lifts.filter((l) => !l.build).reduce((s, l) => s + LIFTS[l.type].cap, 0);
    const rides = G.lifts.reduce((s, l) => s + (l.ridesToday || 0), 0);
    const w = G.today.waitN ? G.today.waitSum / G.today.waitN : null;
    const worst = rows.filter((r) => r.wait !== null).sort((a, b) => b.wait - a.wait)[0];
    const kv = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
    let h = this.liftLookHtml() + box('🚡 Alle Lifte', '<div class="kv">' + kv('Förderleistung', fmtNum(capSum) + ' P/h') + kv('Fahrten heute', fmtNum(rides)) + kv('Ø Wartezeit heute', w !== null ? Math.round(w) + ' min' : '–') +
      kv('Gäste heute', fmtNum(G.today.guests) + ' <small class="muted">/ ' + fmtNum(G.forecast ? G.forecast.total || 0 : 0) + ' erwartet</small>') + kv('Grenze Liftkapazität', fmtNum((G.forecast && G.forecast.limits.lifts) || 0) + ' Gäste') + '</div>' +
      (worst && worst.wait >= 12 ? '<p class="warnt small">⚠️ Längste Wartezeit: <b>' + escapeHtml(worst.l.name) + '</b> (Ø ' + Math.round(worst.wait) + ' min) – dort hilft eine Bahn mit mehr Förderleistung oder ein zweiter Lift daneben.</p>' : '') +
      '<p class="muted small">Auslastung = Fahrten heute im Verhältnis zur Förderleistung seit Betriebsbeginn (8:30 Uhr).</p>');
    for (const r of rows) {
      const { l, def, q, wait, util } = r;
      const status = l.build ? '<span class="tag warn">🏗️ im Bau</span>' : !l.open ? '<span class="tag off">geschlossen</span>' : l.broken > 0 ? '<span class="tag bad">Störung</span>' : liftRunning(G, l) ? '<span class="tag ok">fährt</span>' : '<span class="tag">steht</span>';
      const col = util === null ? '#c7c7cc' : util > 0.85 ? '#ff3b30' : util > 0.6 ? '#ff9f0a' : '#34c759';
      const open = this.openLifts && this.openLifts.has(l.id);
      const iss = this.liftIssues(r);
      h += '<div class="pcard lcard fold' + (open ? ' open' : '') + '" data-lid="' + l.id + '"><div class="ph" data-act="fold">' + def.icon + ' <b>' + escapeHtml(l.name) + '</b>' + issueIcons(iss) + status + '<i class="chev"></i></div><div class="pbody">' +
        issueText(iss) +
        '<div class="groombar">' + bar(util === null ? 0 : Math.min(1, util), col) + '<small class="muted">' + (util === null ? 'noch keine Daten' : Math.round(util * 100) + ' % ausgelastet') + '</small></div>' +
        '<div class="pgrid"><span class="wide">Art<b>' + escapeHtml(def.name) + '</b></span><span>Fahrten heute<b>' + fmtNum(l.ridesToday || 0) + '</b></span><span>Ø Warten<b>' + (wait !== null ? Math.round(wait) + ' min' : '–') + '</b></span><span>Schlange jetzt<b>' + fmtNum(q) + '</b></span>' +
        '<span>Förderleistung<b>' + fmtNum(def.cap) + ' P/h</b></span><span>Kosten<b>' + fmtMoney(liftOpCost(l) + (LIFT_STAFF[l.type] || 0)) + '/Tag</b></span><span>Zustand<b>' + (l.build ? '–' : wearState(l)[0]) + '</b></span></div>' +
        '<div class="btnrow"><button class="btn view-ok" data-act="show">📍 Zeigen</button><button class="btn' + (Game.viewing ? ' view-locked" disabled' : '"') + ' data-act="open">' + (l.open ? '⏸ Schließen' : '▶ Öffnen') + '</button></div></div></div>';
    }
    return h;
  },
  // Probleme eines Lifts als [Symbol, Kurztext, Erklärung]: die Symbole stehen in der Liste rechts vom Namen, damit man
  // sie auch bei zugeklappter Karte sieht; die Erklärung steht in der aufgeklappten Karte
  liftIssues(r) {
    const G = this.G, { l, def, wait, util } = r, out = [];
    if (l.build) return out;
    if (l.broken > 0) out.push(['🔧', 'Störung', 'Die Technik streikt – der Lift steht noch etwa ' + Math.max(1, Math.round(l.broken)) + ' min.']);
    if (l.open && liftSeasonOk(G, l) && !liftWindOk(G, l)) out.push(['💨', G.weather === 'gewitter' && G.wind <= def.wind ? 'Gewitter' : 'Sturm', 'Bei diesem Wetter darf die Bahn nicht fahren. Kabinenbahnen halten mehr Wind aus.']);
    if (wait !== null && wait >= 12) out.push(['⏳', 'Lange Wartezeit', 'Die Gäste warten im Schnitt ' + Math.round(wait) + ' min. Eine Bahn mit mehr Förderleistung oder ein zweiter Lift daneben hilft.']);
    else if (util !== null && util > 0.85) out.push(['🔥', 'Voll ausgelastet', 'Die Bahn fährt an der Grenze ihrer Förderleistung – bald bilden sich Schlangen.']);
    const ws = wearState(l);
    if (ws[1] !== 'ok') out.push(['🛠️', ws[1] === 'bad' ? 'Marode' : 'Abgenutzt', 'Die Bahn ist ' + ws[0] + ': Sie kostet mehr im Betrieb und fällt öfter aus. Eine Generalrevision (Lift antippen) macht sie wieder neuwertig.']);
    return out;
  },
  // dasselbe für Pisten und Wege (sd = mittlere Schneehöhe in cm, gr = Anteil präpariert)
  pathIssues(p, sd, gr) {
    const G = this.G, out = [];
    if (!p.open) return out; // vom Spieler gesperrt: steht schon als Marke da
    if (p.closed === 'Lawine') out.push(['🚨', 'Lawine', 'Eine Lawine hat die Piste verschüttet – sie bleibt heute gesperrt. Sprengmasten beugen vor.']);
    else if (p.closed === 'Zu wenig Schnee') out.push(['🪨', 'Zu wenig Schnee', 'Es liegt zu wenig Schnee. Schneekanonen entlang der Piste helfen.']);
    if (p.deadEnd) out.push(['🚧', 'Sackgasse', 'Das Ende führt weder zu einem Lift noch ins Tal.']);
    if (!p.closed && p.type === 'piste' && G.season === 'winter') {
      if (gr < 0.4) out.push(['🚜', 'Kaum präpariert', 'Die Piste ist zerfahren: mehr Stürze, schlechtere Laune. Eine Pistenraupen-Garage in der Nähe hilft.']);
      if (sd < 20) out.push(['🌡️', 'Dünne Schneedecke', 'Im Schnitt nur ' + Math.round(sd) + ' cm – bei Tauwetter muss die Piste bald schließen.']);
    }
    return out;
  },
  // Knöpfe im Lifte-Reiter (das HTML wird live neu gezeichnet, daher über Ereignis-Weitergabe)
  liftsBind(c) {
    c.onclick = (e) => {
      const f = e.target.closest('.ph[data-act="fold"]');
      if (f) { // Karte auf- oder zuklappen (bleibt beim Live-Neuzeichnen so)
        const card = f.closest('[data-lid]'), id = +card.dataset.lid, set = (this.openLifts = this.openLifts || new Set());
        if (set.has(id)) set.delete(id); else set.add(id);
        card.classList.toggle('open', set.has(id)); return;
      }
      const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return;
      if (b.dataset.act === 'lcol' || b.dataset.act === 'lstyle') { // Aussehen aller Bahnen (rein optisch, kein buildNav)
        if (Game.viewing) return;
        if (b.dataset.act === 'lcol') this.G.liftColor = b.dataset.v === '' ? null : +b.dataset.v; else this.G.liftStyle = +b.dataset.v;
        S3.syncAll(); this.sheet.lastLive = null; this.refreshSheet(false); return;
      }
      const card = b.closest('[data-lid]'), l = card && this.G.lifts.find((q) => q.id === +card.dataset.lid); if (!l) return;
      if (b.dataset.act === 'show') { S3.focus((l.a.x + l.b.x) / 2, (l.a.z + l.b.z) / 2, clamp(l.g.len * 1.2, 300, 2000)); this.selectObj(l); }
      else if (!Game.viewing) { l.open = !l.open; this.sheet.lastLive = null; this.refreshSheet(false); } // fremdes Skigebiet: nur ansehen
    };
  },
  // Reichen die Pistenraupen für alle Pisten? (Pisten-Übersicht und Pistenraupen-Garage)
  // Pistenrettung: Teams, Einsätze und was die Teams dieser Station gerade tun (Gebäudeblatt, live)
  rescueHtml(o) {
    const G = this.G, D = bDef(o), W = G.season === 'winter', T = G.today, tm = rescTeams(G);
    const vName = (k) => (W ? RESC[k].name : RESC[k].sname);
    let all = T.rescues || 0;
    for (const h of G.history) if (h.s === G.season && h.y === G.year && h.T) all += h.T.rescues || 0;
    const busy = tm.busy.get(o.id) || 0;
    let h = '<div class="stats">' + stat('Teams frei', (D.teams - busy) + ' / ' + D.teams + ' <small class="muted">' + vName(D.unit) + '</small>') +
      (D.heli ? stat('Hubschrauber', tm.heli.has(o.id) ? '🚁 im Einsatz' : '🚁 bereit') : '') +
      stat('Einsätze heute', fmtNum(o.visitsToday || 0)) + stat('Einsätze Saison', fmtNum(all) + ' <small class="muted">alle Stationen</small>') +
      (T.helpN ? stat('Ø bis Hilfe kommt', Math.round(T.helpWait / T.helpN) + ' min <small class="muted">heute</small>') : '') + '</div>';
    const rows = [];
    for (const m of G.resc || []) {
      const u = m.u;
      if (!u || u.b !== o.id) continue;
      const what = m.buried ? 'Verschütteten' : 'Verletzten';
      const icon = !W && RESC[u.kind].sicon ? RESC[u.kind].sicon : RESC[u.kind].icon;
      rows.push(icon + ' ' + (u.ph === 'lift' ? vName(u.kind) + ' fährt mit dem Lift hinauf zu einem ' + what :
        u.ph === 'out' ? vName(u.kind) + ' unterwegs zu einem ' + what + ' (noch ca. ' + Math.max(1, Math.round((1 - u.t) * u.T)) + ' min)' :
        u.ph === 'work' ? (m.buried ? 'gräbt einen Verschütteten aus' : 'versorgt einen Verletzten') :
        u.carry ? vName(u.kind) + ' bringt den Gast zur Station' : vName(u.kind) + ' kehrt zurück'));
    }
    const wait = (G.resc || []).filter((m) => !m.u && !m.done).length;
    if (wait) rows.push('⏳ ' + wait + (wait === 1 ? ' Verletzter wartet' : ' Verletzte warten') + ' auf ein freies Team');
    h += rows.length ? '<ul class="help">' + rows.map((r) => '<li>' + r + '</li>').join('') + '</ul>' : '<p class="muted">🚑 Gerade kein Einsatz – alle Teams warten an der Station.</p>';
    h += '<p class="muted small">' + (D.heli ? 'Der Hubschrauber fliegt zu Lawinen, in den Tiefschnee und zu weiten Einsätzen (' + fmtMoney(RESC.heli.cost) + ' je Flug); nahe Unfälle übernehmen die Motorschlitten.' :
      D.unit === 'sled' ? 'Die ' + (W ? 'Motorschlitten' : 'Geländewagen') + ' fahren direkt zum Unfallort. Mit dem Heliport kommt ein Hubschrauber dazu.' :
      W ? 'Das Akja-Team fährt mit dem Lift hinauf und mit dem Akja zum Verletzten hinunter. Motorschlitten (Ausbau) sind viel schneller da.' :
      'Die Bergwacht fährt mit dem Lift hinauf und trägt Verletzte zu Fuß zur Station. Mit dem Ausbau kommen Geländewagen – viel schneller.') +
      ' Wird lange kein Team frei, muss die Talrettung kommen – das kostet Laune und Ruf.</p>';
    return h;
  },
  groomHtml(title = '🚜 Pistenraupen') {
    const G = this.G, g = groomInfo(G);
    const km = (m) => (m / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
    if (!g.need) return box(title, '<p class="muted small">Noch keine Pisten zum Präparieren.' + (g.garages ? ' Deine Pistenraupen schaffen ' + km(g.cap) + ' pro Nacht.' : '') + '</p>');
    const more = g.up ? 'Baue eine weitere Pistenraupen-Garage oder baue eine Garage aus.' : 'Baue eine weitere Pistenraupen-Garage.';
    let st;
    if (!g.cap) st = '<p class="negt">❌ Keine Pistenraupen' + (g.soon ? ' – ' + (g.nSoon === 1 ? 'eine Garage ist' : g.nSoon + ' Garagen sind') + ' im Bau.' : ': Deine Pisten werden nachts nicht präpariert und werden zu Buckelpisten.') + '</p>' + (g.soon ? '' : '<p class="muted small">Baue eine Pistenraupen-Garage (Gebäude → Technik).</p>');
    else if (g.cap >= g.need) st = '<p class="pos">✅ Die Pistenraupen reichen für alle Pisten' + (g.cap - g.need >= 500 ? ' – noch ' + km(g.cap - g.need) + ' Reserve.' : ', aber knapp.') + '</p>';
    else st = '<p class="warnt"><b>⚠️ Die Pistenraupen reichen nicht:</b> Etwa ' + km(g.need - g.cap) + ' Piste bleiben jede Nacht unpräpariert und werden buckelig.</p><p class="muted small">' + (g.soon && g.cap + g.soon >= g.need ? 'Die Garage im Bau schließt die Lücke.' : more) + '</p>';
    const kv = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
    const ratio = g.cap ? g.need / g.cap : 1;
    return box(title, st +
      '<div class="kv">' + kv('Präparierleistung', km(g.cap) + ' / Nacht') + kv('Pisten gesamt', km(g.need)) + kv('Garagen', g.garages + (g.nSoon ? ' <small class="muted">+ ' + g.nSoon + ' im Bau</small>' : '')) + '</div>' +
      '<div class="groombar">' + bar(Math.min(1, ratio), ratio > 1 ? '#ff3b30' : ratio > 0.85 ? '#ff9f0a' : '#34c759') + '<small class="muted">' + (!g.cap ? '' : ratio > 1 ? 'Bedarf: ' + Math.round(ratio * 100) + ' % der Leistung' : Math.round(ratio * 100) + ' % ausgelastet') + '</small></div>' +
      (G.season === 'summer' ? '<p class="muted small">☀️ Im Sommer ruhen die Pistenraupen.</p>' : ''), g.cap < g.need ? 'warnbox' : '');
  },
  // Übersicht aller Pisten und Wege mit allen Kennzahlen
  pistenTab(c) {
    const G = this.G, W = G.season === 'winter';
    const f = this.pistFilter || 'all';
    const kmOf = (pred) => G.paths.filter(pred).reduce((s, p) => s + p.len, 0) / 1000;
    const kmS = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
    const pistes = G.paths.filter((p) => p.type === 'piste');
    // mittlere Schneehöhe (cm) und Präparierung (0–1) eines Wegs
    const avgOf = (p) => { const n = p.pts.length; let sd = 0, gr = 0; for (let k = 0; k < n; k++) { sd += snowAt(G, p, k); gr += p.groom[k]; } return [sd / n, gr / n]; };
    c.innerHTML = '<div class="stats">' + stat('Pisten gesamt', kmS(kmOf((p) => p.type === 'piste')) + ' <small class="muted">(' + pistes.length + ')</small>') +
      [1, 2, 3].map((d) => stat('<span class="dot" style="background:' + DIFF[d].col + '"></span>' + DIFF[d].name, kmS(kmOf((p) => p.type === 'piste' && p.diff === d)))).join('') +
      (G.paths.some((p) => p.type !== 'piste') ? stat('Trails · Touren · Rodel', kmS(kmOf((p) => p.type !== 'piste'))) : '') + '</div>';
    if (pistes.length) c.insertAdjacentHTML('beforeend', this.groomHtml());
    if (!G.paths.length) { c.insertAdjacentHTML('beforeend', '<p class="muted">Noch keine Pisten. Öffne unten <b>Wege</b> → <b>Piste</b> und tippe Punkte von einer Bergstation hinunter ins Tal.</p>'); return; }
    // Filter
    const tabs = el('div', 'tabs pfilter');
    for (const [k, n] of [['all', 'Alle'], ['1', 'Blau'], ['2', 'Rot'], ['3', 'Schwarz'], ['other', 'Andere'], ['issue', 'Probleme']]) {
      const b2 = el('button', f === k ? 'on' : '', n); b2.onclick = () => { this.pistFilter = k; this.refreshSheet(); }; tabs.appendChild(b2);
    }
    c.appendChild(tabs);
    const ok = (p) => f === 'all' || (f === 'other' ? p.type !== 'piste' : f === 'issue' ? (!p.open || p.closed || p.deadEnd || this.pathIssues(p, ...avgOf(p)).length > 0) : p.type === 'piste' && String(p.diff) === f);
    const list = G.paths.filter(ok).sort((a, b) => (a.type === 'piste' ? 0 : 1) - (b.type === 'piste' ? 0 : 1) || byName(a, b));
    if (!list.length) c.insertAdjacentHTML('beforeend', '<p class="muted">Keine passenden Wege.</p>');
    const near = (x, z, p) => { const s = snapAny(G, x, z, p.type, 40, p); return s ? s.what.replace(/ \(Punkt \d+\)$/, '') : ''; };
    for (const p of list) {
      const n = p.pts.length, si = slopeInfo(p.pts);
      const [sd, gr] = avgOf(p), iss = this.pathIssues(p, sd, gr);
      const from = near(p.pts[0].x, p.pts[0].z, p) || '–';
      const endV = inValley(G, p.pts[n - 1].x, p.pts[n - 1].z);
      const to = near(p.pts[n - 1].x, p.pts[n - 1].z, p) || (endV ? 'Tal' : '–');
      const status = !p.open ? '<span class="tag off">gesperrt</span>' : p.closed ? '<span class="tag warn">' + escapeHtml(p.closed) + '</span>' : p.deadEnd ? '<span class="tag warn">Sackgasse</span>' : '<span class="tag ok">offen</span>';
      const head = p.type === 'piste' ? '<span class="dot" style="background:' + DIFF[p.diff].col + '"></span>' : PATHS[p.type].icon + ' ';
      // Steilheitsband
      const bandC = p.type === 'piste' ? si.seg.map((v) => DIFF[slopeClass(v)].col) : null;
      let band = '';
      if (bandC) { const N = 40; for (let i = 0; i < N; i++) band += '<i style="background:' + bandC[Math.floor(i / N * (n - 1))] + '"></i>'; }
      const openSet = (this.openPaths = this.openPaths || new Set());
      const card = el('div', 'pcard fold' + (openSet.has(p.id) ? ' open' : ''));
      card.innerHTML = '<div class="ph">' + head + '<b>' + escapeHtml(p.name) + '</b>' + (p.night ? ' <span title="Flutlicht">💡</span>' : '') + issueIcons(iss) + status + '<i class="chev"></i></div><div class="pbody">' + issueText(iss) +
        (band ? '<div class="pband">' + band + '</div>' : '') +
        '<div class="pgrid">' +
        '<span>Länge<b>' + fmtNum(p.len) + ' m</b></span><span>Gefälle<b>' + fmtNum(p.drop) + ' Hm</b></span><span>Breite<b>' + p.width + ' m</b></span>' +
        '<span>Steilheit<b>Ø ' + Math.round(p.drop / Math.max(1, p.len) * 100) + ' % · max. ' + Math.round(si.mx * 100) + ' %</b></span>' +
        (p.type === 'piste' && W ? '<span>Schnee<b>' + Math.round(sd) + ' cm</b></span><span>Präpariert<b>' + Math.round(gr * 100) + ' %</b></span>' : '') +
        '<span>Fahrten heute<b>' + fmtNum(p.runsToday) + '</b></span>' +
        '<span class="wide">Von<b>' + escapeHtml(from) + '</b></span><span class="wide">Nach<b>' + escapeHtml(to) + '</b></span>' +
        '</div>' + (p.deadEnd ? '<p class="warnt small">⚠️ Sackgasse – das Ende führt weder zu einem Lift noch ins Tal (talwärts fahren nur Kabinen- und Pendelbahnen).</p>' : '') + '</div>';
      const row = el('div', 'btnrow');
      row.appendChild(btn('📍 Zeigen', () => { S3.focus(p.pts[Math.floor(n / 2)].x, p.pts[Math.floor(n / 2)].z, clamp(p.len * 0.9, 300, 1800)); this.selectObj(p); }, 'view-ok'));
      row.appendChild(btn('✥ Bearbeiten', () => { this.closeSheet(); this.setTool({ kind: 'path', type: p.type, width: p.width, ctrl: p.ctrl.map((q) => [...q]), snaps: p.ctrl.map(() => ''), editOf: p }); this.replan(); S3.focus(p.pts[Math.floor(n / 2)].x, p.pts[Math.floor(n / 2)].z, clamp(p.len * 0.9, 300, 1800)); }));
      row.appendChild(btn(p.open ? '⏸ Sperren' : '▶ Öffnen', () => { p.open = !p.open; buildNav(G); updatePathStatus(G); S3.renderSplat(); this.refreshSheet(); }));
      this.alongBtns(row, p);
      card.querySelector('.pbody').appendChild(row);
      // Tipp auf die Kopfzeile klappt die Karte auf oder zu
      card.querySelector('.ph').onclick = () => { if (openSet.has(p.id)) openSet.delete(p.id); else openSet.add(p.id); card.classList.toggle('open', openSet.has(p.id)); };
      c.appendChild(card);
    }
  },
  // Eigene Gebäude wiederfinden (z. B. die Skischule zwischen den Dorfhäusern): Liste mit Lage, Stufe und Zustand,
  // „Zeigen“ fliegt hin und öffnet das Gebäude, „Ausbauen“ direkt aus der Liste. Kanonen und Flutlichter als Sammelzeile.
  buildingsTab(c) {
    const G = this.G, f = this.bFilter || 'all';
    const mass = (t) => t === 'kanone' || t === 'flutlicht';
    const openSet = (this.openBuild = this.openBuild || new Set());
    // Karte zuklappbar: Kopfzeile zeigt Name und Status, ein Tipp darauf klappt Details und Knöpfe auf
    const fold = (card, key) => {
      if (openSet.has(key)) card.classList.add('open');
      card.querySelector('.ph').onclick = () => { if (openSet.has(key)) openSet.delete(key); else openSet.add(key); card.classList.toggle('open', openSet.has(key)); };
    };
    const canUp = (b) => !b.build && (b.level || 1) < maxLevel(b.type);
    const all = G.buildings.filter((b) => BUILDINGS[b.type]);
    if (!all.length) { c.innerHTML = '<p class="muted">Noch keine Gebäude. Öffne unten <b>Gebäude</b> und wähle zum Beispiel eine Skihütte oder eine Skischule.</p>'; return; }
    const ups = all.filter((b) => !mass(b.type) && canUp(b)), builds = all.filter((b) => b.build);
    c.innerHTML = '<div class="stats">' + stat('Gebäude', fmtNum(all.filter((b) => !mass(b.type)).length)) + stat('Ausbaubar', fmtNum(ups.length)) +
      stat('Im Bau', fmtNum(builds.length)) + stat('Unterhalt', fmtMoney(all.reduce((s2, b) => s2 + bDef(b).maint * wearFactor(b), 0)) + '/Tag') + '</div>';
    const tabs = el('div', 'tabs pfilter');
    for (const [k, n] of [['all', 'Alle'], ...BCATS.filter(([k2]) => k2 !== 'dorf' && all.some((b) => BUILDINGS[b.type].cat === k2)), ['up', '⬆ Ausbaubar']]) {
      const b2 = el('button', f === k ? 'on' : '', n); b2.onclick = () => { this.bFilter = k; this.refreshSheet(); }; tabs.appendChild(b2);
    }
    c.appendChild(tabs);
    // Gebäudetyp: nur Typen, die es gibt und die zur gewählten Gruppe passen
    const catOk = (b) => f === 'all' || (f === 'up' ? (mass(b.type) ? false : canUp(b)) : BUILDINGS[b.type].cat === f);
    const types = Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].cat !== 'dorf' && all.some((b) => b.type === t && catOk(b)));
    if (this.bType && !types.includes(this.bType)) this.bType = null;
    const ft = this.bType;
    if (types.length > 1) {
      const sel = el('select', 'bfilter view-ok');
      sel.innerHTML = '<option value="">Alle Typen</option>' + types.map((t) => '<option value="' + t + '"' + (t === ft ? ' selected' : '') + '>' + escapeHtml(BUILDINGS[t].name) + ' (' + all.filter((b) => b.type === t && catOk(b)).length + ')</option>').join('');
      sel.onchange = () => { this.bType = sel.value || null; this.refreshSheet(); };
      c.appendChild(sel);
    }
    // Lage in Worten: an welcher Station, sonst Tal oder Berg
    const where = (b) => {
      let best = null, bd = 320;
      for (const l of G.lifts) for (const [p, top] of [[l.a, false], [l.b, true]]) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < bd) { bd = d; best = (top ? 'Bergstation ' : 'Talstation ') + l.name; } }
      return best ? 'an der ' + best : inValley(G, b.x, b.z) ? 'im Tal' : 'am Berg · ' + fmtNum(b.y) + ' m';
    };
    const show = (b) => { S3.focus(b.x, b.z, clamp(Math.max(BUILDINGS[b.type].w, BUILDINGS[b.type].d) * 5, 160, 600)); this.selectObj(b); };
    const okF = (b) => (f === 'all' || (f === 'up' ? canUp(b) : BUILDINGS[b.type].cat === f)) && (!ft || b.type === ft);
    const order = Object.keys(BUILDINGS);
    const list = all.filter((b) => !mass(b.type) && okF(b)).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || (a.name || '').localeCompare(b.name || ''));
    for (const b of list) {
      const d = BUILDINGS[b.type], dd = bDef(b), lv = b.level || 1, mx = maxLevel(b.type), [ws, wc] = wearState(b);
      const away = d.cat === 'gastro' && !b.build && !gastroReachable(G, b);
      const status = b.build ? '<span class="tag warn">🏗️ ' + (b.build.upgrade ? 'Ausbau' : 'Bau') + ' · ' + b.build.days + ' T</span>' : (away ? '<span class="tag warn">abseits</span>' : '') + '<span class="tag ' + (wc === 'ok' ? 'ok' : wc === 'warn' ? 'warn' : 'off') + '">' + ws + '</span>';
      const info = d.cat === 'gastro' ? '<span>Tische<b>' + dd.cap + '</b></span><span>Besucher heute<b>' + fmtNum(b.visitsToday || 0) + '</b></span><span>Umsatz heute<b>' + fmtMoney(b.revenueToday || 0) + '</b></span>'
        : dd.beds ? '<span>Betten<b>' + fmtNum(dd.beds) + '</b></span><span>Gäste letzte Nacht<b>' + fmtNum(b.visitsToday || 0) + '</b></span>'
          : dd.guests ? '<span>Tagesgäste<b>+' + fmtNum(dd.guests) + '</b></span>' : dd.groom ? '<span>Präpariert<b>' + fmtNum(dd.groom / 1000) + ' km/Nacht</b></span>' : '';
      const card = el('div', 'pcard fold');
      const nm = b.name || bName(b), typ = ft || nm.includes(d.name) ? '' : ' <small class="muted">· ' + escapeHtml(d.name) + '</small>'; // Typ nur, wenn nicht schon gefiltert oder im Namen
      card.innerHTML = '<div class="ph"><b>' + escapeHtml(nm) + typ + '</b>' + status + '<i class="chev"></i></div><div class="pbody">' +
        '<div class="pgrid"><span class="wide">Lage<b>' + escapeHtml(where(b)) + '</b></span>' +
        '<span>Art<b>' + escapeHtml(d.name) + '</b></span><span>Stufe<b>' + lv + ' / ' + mx + (lv > 1 ? ' · ' + escapeHtml(bName(b)) : '') + '</b></span>' + info +
        '<span>Unterhalt<b>' + fmtMoney(dd.maint * wearFactor(b)) + '/Tag</b></span></div>' +
        (away ? '<p class="warnt small">⚠️ Hier kommt kein Gast vorbei.</p>' : '') + '</div>';
      const row = el('div', 'btnrow');
      row.appendChild(btn('📍 Zeigen', () => show(b), 'view-ok'));
      if (canUp(b)) { const nx = BLEVELS[b.type][lv - 1]; row.appendChild(btn('⬆ ' + escapeHtml(nx.name) + ' · ' + fmtMoney(nx.up), () => this.upgradeDlg(b), 'primary')); }
      card.querySelector('.pbody').appendChild(row);
      fold(card, b.id);
      c.appendChild(card);
    }
    // Schneekanonen und Flutlichter: Anzahl, „Zeigen“ springt reihum zur nächsten
    if (f === 'all' || f === 'technik') for (const t of ['kanone', 'flutlicht']) {
      const L = all.filter((b) => b.type === t); if (!L.length || (ft && ft !== t)) continue;
      const card = el('div', 'pcard fold');
      card.innerHTML = '<div class="ph"><b>' + escapeHtml(BUILDINGS[t].name) + (L.length > 1 ? (t === 'kanone' ? 'n' : 'er') : '') + '</b><span class="tag ok">' + fmtNum(L.length) + ' Stück</span><i class="chev"></i></div><div class="pbody">' +
        '<div class="pgrid"><span>Unterhalt<b>' + fmtMoney(L.reduce((s2, b) => s2 + bDef(b).maint * wearFactor(b), 0)) + '/Tag</b></span>' + (L.some((b) => b.build) ? '<span>Im Bau<b>' + L.filter((b) => b.build).length + '</b></span>' : '') + '</div></div>';
      const row = el('div', 'btnrow');
      row.appendChild(btn('📍 Zeigen (reihum)', () => { this.bCycle = this.bCycle || {}; const i = (this.bCycle[t] = ((this.bCycle[t] ?? -1) + 1) % L.length); show(L[i]); }, 'view-ok'));
      card.querySelector('.pbody').appendChild(row); fold(card, 'm-' + t); c.appendChild(card);
    }
    if (!list.length && f !== 'all' && f !== 'technik') c.insertAdjacentHTML('beforeend', '<p class="muted">' + (f === 'up' ? 'Gerade lässt sich kein Gebäude ausbauen.' : 'Keine Gebäude in dieser Gruppe.') + '</p>');
  },
  // Dorfprojekte, die es auf dieser Karte gibt
  villageIds() {
    const V = this.G.village;
    return Object.keys(VILLAGE_PROJECTS).filter((id) => !(id === 'rail' && CURMAP && !railInfo().ok && !V.done.includes(id))); // Bahn nur mit Gleis in der Nähe
  },
  // nächster Schritt eines Dorfprojekts (Projekt oder weitere Stufe) und sein Zustand
  villageState(id) {
    const G = this.G, V = G.village, next = villageNext(G, id), lv = villageLevel(G, id);
    const P = next || villageCur(G, id), max = 1 + ((VILLAGE_UPGRADES[id] || []).length);
    return { P, lv, max, cur: lv ? villageCur(G, id) : null, done: !next, busy: !!(V.proj && V.proj.id === id), locked: !!(next && next.minStars && !isSandbox(G) && G.reputation * 5 < next.minStars - 0.05) };
  },
  buildVillage(id) {
    const G = this.G, V = G.village;
    if (!startVillageProject(G, id)) { this.deny(V.proj ? 'Es läuft schon ein Bauprojekt im Dorf.' : 'Nicht genug Geld.', 'dorf', V.proj ? 'belegt' : 'geld', id); return false; }
    Track.dorf(id);
    Sound.play('build'); S3.syncAll(); this.updateHud(true); Game.save();
    return true;
  },
  // Dorfprojekt aus der Bauleiste: kurz erklären, dann bauen und zum Dorf schwenken
  async villageBuildDlg(id) {
    const G = this.G, V = G.village, st = this.villageState(id), P = st.P;
    this.closeTray(); this.markCat(null);
    if (st.done) { this.toast(P.icon + ' ' + P.name + ' ist schon fertig.', 'info'); return; }
    if (st.busy) { this.toast('🏗️ ' + P.name + ' wird gerade gebaut – noch ' + V.proj.days + ' ' + (V.proj.days === 1 ? 'Tag' : 'Tage') + '.', 'info'); return; }
    if (st.locked) { this.deny('🔒 ' + P.name + ' gibt es ab ' + P.minStars + ' ★ Bewertung.', 'dorf', 'gesperrt', id); return; }
    if (V.proj) { this.deny('Im Dorf läuft schon ein Bauprojekt (' + escapeHtml(VILLAGE_PROJECTS[V.proj.id].name) + ').', 'dorf', 'belegt', id); return; }
    const ok = await this.confirmDlg(P.icon + ' ' + P.name + (st.max > 1 ? ' <small class="muted">Stufe ' + P.lv + ' von ' + st.max + '</small>' : ''), (st.cur ? 'Bisher: <b>' + escapeHtml(st.cur.name) + '</b>.<br>' : '') + escapeHtml(P.desc) + '<br><br><b>' + fmtMoney(P.cost) + '</b> · ' + P.days + ' Tage Bauzeit' + (P.arrive ? ' · +' + fmtNum(P.arrive) + ' Gäste/Tag' : '') + (canAfford(G, P.cost) ? '' : '<br><span class="negt">Dafür reicht dein Geld nicht.</span>'), '🏗️ Bauen');
    if (!ok || !this.buildVillage(id)) return;
    this.toast('🏗️ ' + P.name + ' wird gebaut' + (isSandbox(G) ? '.' : ' – fertig in ' + P.days + ' Tagen.'), 'good');
    this.flyToVillage();
  },
  flyToVillage() { const vf = villageFocus(); S3.cam.x = vf.x; S3.cam.z = vf.z + (CURMAP ? 0 : 40); S3.cam.dist = CURMAP ? 1100 : 700; S3.cam.yaw = CURMAP ? S3.cam.yaw : Math.PI; },
  villageTab(c) {
    const G = this.G, V = G.village;
    const beds = V.houses * VILLAGE_BEDS;
    c.innerHTML = '<div class="stats">' + stat('Ferienhäuser', fmtNum(V.houses)) + stat('Gästebetten', fmtNum(beds)) + stat('Anreise pro Tag', fmtNum(arriveCap(G)) + ' Gäste') + '</div>' +
      '<p class="muted">' + (CURMAP ? '<b>' + escapeHtml(CURMAP.town.name) + '</b>: ' : '') + 'Je mehr Gäste eine Saison bringt, desto stärker wächst das Dorf unten im Tal. Neue Ferienwohnungen bringen Übernachtungsgäste, die jeden Tag Skipässe kaufen. Mit Infrastruktur kommen mehr Tagesgäste an.</p>' +
      '<div class="sub">Infrastruktur</div>';
    const list = el('div', 'modlist');
    for (const id of this.villageIds()) {
      const { P, done, busy, locked, lv, max, cur } = this.villageState(id);
      const item = el('div', 'moditem');
      const stage = max > 1 ? ' <span class="tag' + (lv ? ' ok' : '') + '">Stufe ' + lv + '/' + max + '</span>' : '';
      item.innerHTML = '<b>' + P.icon + ' ' + escapeHtml(done || busy ? (busy ? P.name : cur.name) : P.name) + '</b>' + stage + ' <small>' + (P.arrive ? '+' + fmtNum(P.arrive) + ' Gäste/Tag · ' : '') + (done ? '✅ fertig' : busy ? '🏗️ noch ' + V.proj.days + ' Tage' : fmtMoney(P.cost) + ' · ' + P.days + ' Tage') + '</small>' +
        (cur && !done && !busy ? '<br><span class="muted small">Bisher: ' + escapeHtml(cur.name) + '. Nächste Stufe:</span>' : '') + '<br><span class="muted small">' + P.desc + '</span>';
      if (!done && !busy) {
        const b = btn(locked ? '🔒 ab ' + P.minStars + ' ★' : lv ? '⬆ Ausbauen' : 'Bauen', () => { if (this.buildVillage(id)) this.refreshSheet(); }, 'primary');
        if (locked || V.proj) b.disabled = true;
        item.appendChild(b);
      }
      list.appendChild(item);
    }
    c.appendChild(list);
    const r = el('div', 'btnrow');
    r.appendChild(btn('🔭 Zum Dorf', () => { this.closeSheet(); this.flyToVillage(); }, 'view-ok'));
    if (isSandbox(G)) r.appendChild(btn('🏘️ +5 Häuser', () => { V.houses = Math.min(villageSites(G).length, V.houses + 5); clearVillageTrees(G); refreshLiftsNear(G); computePlan(G); S3.syncAll(); this.refreshSheet(); }));
    c.appendChild(r);
  },
  // ---------- Aufgaben: HUD-Pille, Aufgabenbrett, Abholen ----------
  // Pille oben: Stand des aktuellen Kapitels (nach Kapitel 7: Zahl der Medaillen), roter Punkt = abholbereit
  updateGoalPill() {
    const G = this.G, p = $('#h-goal'); if (!p) return;
    if (p.hidden !== isSandbox(G)) p.hidden = isSandbox(G);
    if (p.hidden) return;
    const C = chapterNow(G), n = Game.viewing ? 0 : claimable(G).length, f = goalFocus(G);
    // nur schreiben, was sich geändert hat (siehe updateHud)
    const set = (e, k, v) => { if (e[k] !== v) e[k] = v; };
    set($('b', p), 'textContent', C ? chapterGoals(C.n).filter((g) => G.goalsDone.includes(g.id)).length + '/' + chapterGoals(C.n).length : '🏅 ' + medalCount(G));
    const dot = $('.dot', p);
    set(dot, 'hidden', !n); set(dot, 'textContent', String(n));
    set(p, 'title', C ? 'Kapitel ' + C.n + ': ' + C.name + (f ? ' · Als Nächstes: ' + f.text : '') : 'Alle Kapitel geschafft');
    // neue Belohnung: Pille leuchtet kurz auf
    if (n > (this.goalN || 0)) { p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
    this.goalN = n;
  },
  // Meldung, die beim Antippen das Aufgabenbrett öffnet
  boardToast(text, ms, kind = 'good') {
    const t = this.toast(text, kind, null, ms);
    t.classList.add('link'); t.onclick = () => { t.remove(); this.goalSub = 'jetzt'; this.openMenu('goals'); };
    return t;
  },
  // Baumenü: gesperrter Eintrag mit Kapitel (vorzeitig) und Kalender (spätestens)
  lockShort(d) { return d.ch ? '🔒 Kapitel ' + d.ch : '🔒 ab ' + unlockLabel(d); },
  lockToast(d, was, typ) {
    Track.nein(was, 'gesperrt', typ);
    if (d.ch) this.toast('🔒 ' + d.name + ': Belohnung für Kapitel ' + d.ch + ' „' + CHAPTERS[d.ch - 1].name + '“ – spätestens ab ' + unlockLabel(d) + '.', 'warn', null, 6500);
    else this.toast('🔒 ' + d.name + ' gibt es ab ' + unlockLabel(d) + '.', 'warn');
  },
  goalsTab(c) {
    const subs = [['jetzt', '🎯 Jetzt dran'], ['medaillen', '🏅 Medaillen'], ['frei', '🔓 Freischaltungen'], ['umfeld', '🌍 Umfeld']];
    if (!subs.some(([k]) => k === this.goalSub)) this.goalSub = 'jetzt';
    const tabs = el('div', 'tabs goaltabs');
    for (const [k, n] of subs) {
      const b = el('button', this.goalSub === k ? 'on' : '', n);
      b.onclick = () => { this.goalSub = k; this.sheet.live = this.menuLive('goals'); this.refreshSheet(); $('#sheet .sheet-body').scrollTop = 0; };
      tabs.appendChild(b);
    }
    c.appendChild(tabs);
    if (this.goalSub === 'umfeld') {
      const u = el('div', '', this.umfeldHtml() + '<div id="verbund"></div>');
      c.appendChild(u);
      this.verbundBox($('#verbund', u));
      return;
    }
    const live = el('div', 'live', this.goalsHtml());
    c.appendChild(live);
    this.goalsBind(live);
  },
  goalsHtml() { return this.goalSub === 'medaillen' ? this.medalsHtml() : this.goalSub === 'frei' ? this.unlocksHtml() : this.nowHtml(); },
  // Knopf im Brett: im Ansehen-Modus gesperrt (das HTML wird live neu gezeichnet, lockView greift dann nicht)
  gBtn(label, attrs, cls) { return '<button class="btn ' + (cls || '') + (Game.viewing ? ' view-locked" disabled' : '"') + ' ' + attrs + '>' + label + '</button>'; },
  // Stand eines Ziels oder einer Medaille lesbar
  fmtProg(fmt, v) {
    if (fmt === 'money') return fmtMoney(v);
    if (fmt === 'km') return v.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km';
    if (fmt === 'stars') return v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' ★';
    return fmtNum(v);
  },
  // Kapitel, die (noch) auf den Sommer warten: offene Sommer-Ziele, während Winter ist
  chapterWaits(n) { const G = this.G; return G.season === 'winter' && chapterGoals(n).some((g) => g.season === 'summer' && !G.goalsDone.includes(g.id)); },
  // „Rodelbahn (sonst erst ab Winter 3)“ – aus den ch-Feldern der Bauten und Wege
  unlockNames(n, long) {
    const G = this.G;
    return chapterUnlocks(n).map((d) => (d.icon ? d.icon + ' ' : '') + escapeHtml(d.name) + (long && unlockLocked(G, { from: d.from, ch: 0 }) && !chapterDone(G, n) ? ' <small class="muted">(sonst erst ab ' + unlockLabel(d) + ')</small>' : '')).join(', ');
  },
  chapterReward(C, long) {
    const un = this.unlockNames(C.n, long);
    return '🏅 Medaille' + (C.money ? ' · ' + fmtMoney(C.money) : '') + ' · +' + CHAPTER_PRESTIGE + ' Prestige' + (un ? ' · 🔓 ' + un : '');
  },
  goalRow(g) {
    const G = this.G, rw = g.reward ? '+' + fmtMoney(g.reward) : '', txt = escapeHtml(g.text);
    if (G.goalsPaid.includes(g.id)) return '<li class="g-row paid"><span class="gi">✅</span><span class="gt">' + txt + '</span><span class="gr">' + rw + '</span></li>';
    if (G.goalsDone.includes(g.id)) return '<li class="g-row ready"><span class="gi">🎁</span><span class="gt">' + txt + '</span>' + this.gBtn('Abholen' + (rw ? ' ' + rw : ''), 'data-act="claim" data-k="goal" data-id="' + g.id + '"', 'primary sm') + '</li>';
    const p = goalProg(G, g), f = goalFocus(G);
    const off = g.season && g.season !== G.season ? ' <small class="muted">(nur im ' + seasonName(g.season) + ')</small>' : '';
    return '<li class="g-row open' + (f && f.id === g.id ? ' focus' : '') + '"><span class="gi">⬜</span><span class="gt">' + txt + off +
      (p ? '<span class="gp">' + bar(p[1] ? p[0] / p[1] : 0, '#2f74e0') + '<small class="muted">' + this.fmtProg(g.fmt, Math.min(p[0], p[1])) + ' von ' + this.fmtProg(g.fmt, p[1]) + '</small></span>' : '') +
      (g.tip ? '<span class="gtip">' + escapeHtml(g.tip) + '</span>' : '') + '</span><span class="gr">' + rw + (g.go ? this.gBtn('Zeigen', 'data-act="go" data-id="' + g.id + '"', 'sm') : '') + '</span></li>';
  },
  // Aufgabenbrett „Jetzt dran“: aktuelles Kapitel, Gästewunsch, Saisonaufträge, alle Kapitel eingeklappt
  nowHtml() {
    const G = this.G, cl = claimable(G), C = chapterNow(G);
    let h = cl.length ? '<div class="claimall">' + this.gBtn('🎁 Alle abholen (' + cl.length + ')', 'data-act="all"', 'primary') + '</div>' : '';
    if (C) {
      const gs = chapterGoals(C.n), nd = gs.filter((g) => G.goalsDone.includes(g.id)).length, ready = cl.some((x) => x.k === 'chapter');
      h += '<section class="box chap"><div class="goalhead"><b>' + C.icon + ' Kapitel ' + C.n + ' von ' + CHAPTERS.length + ' · ' + escapeHtml(C.name) + '</b>' + bar(nd / gs.length, '#34c759') + '<span class="muted small">' + nd + '/' + gs.length + '</span></div>' +
        '<p class="schorsch">„' + C.intro + '“ <small>– Schorsch</small></p>' +
        '<p class="small">Belohnung: ' + this.chapterReward(C, true) + '</p>' +
        (this.chapterWaits(C.n) ? '<p class="muted small">☀️ Dieses Kapitel beginnt mit dem Sommer – bis dahin kannst du an Zielen der nächsten Kapitel arbeiten.</p>' : '') +
        (ready ? '<div class="chready">' + this.gBtn('🏅 Kapitel abschließen', 'data-act="claim" data-k="chapter" data-id="' + C.n + '"', 'primary chbtn') + '</div>' : '') +
        '<ul class="goals glist">' + gs.map((g) => this.goalRow(g)).join('') + '</ul></section>';
    } else h += box('🏆 Alle Kapitel geschafft', '<p class="schorsch">„' + CHAPTERS[CHAPTERS.length - 1].outro + '“ <small>– Schorsch</small></p><p class="muted small">Unter Medaillen kannst du weiter Bronze, Silber und Gold sammeln.</p>');
    h += this.wishHtml() + this.tasksHtml();
    // alle anderen Kapitel: kommende zuerst, erledigte am Ende
    const fold = (K) => {
      const gs = chapterGoals(K.n), done = chapterDone(G, K.n), nd = gs.filter((g) => G.goalsDone.includes(g.id)).length, nr = gs.filter((g) => G.goalsDone.includes(g.id) && !G.goalsPaid.includes(g.id)).length;
      const un = this.unlockNames(K.n);
      const st = done ? 'geschafft' : (this.chapterWaits(K.n) && nd === 0 ? 'beginnt mit dem Sommer' : nd + '/' + gs.length) + (nr ? ' · 🎁 ' + nr : '') + (un ? ' · 🔓 ' + un : '');
      return '<details class="chfold' + (done ? ' done' : '') + '" data-ch="' + K.n + '"' + (this.openCh && this.openCh.has(K.n) ? ' open' : '') + '><summary><b>' + (done ? '✓ ' : '') + 'Kapitel ' + K.n + ' · ' + escapeHtml(K.name) + '</b> <small class="muted">' + st + '</small></summary>' +
        '<p class="schorsch">„' + (done ? K.outro : K.intro) + '“</p>' + (done ? '' : '<p class="small">Belohnung: ' + this.chapterReward(K, true) + '</p>') + '<ul class="goals glist">' + gs.map((g) => this.goalRow(g)).join('') + '</ul></details>';
    };
    const others = CHAPTERS.filter((K) => !C || K.n !== C.n);
    if (others.length) h += box('📖 Alle Kapitel', others.filter((K) => !chapterDone(G, K.n)).map(fold).join('') + others.filter((K) => chapterDone(G, K.n)).map(fold).join(''));
    return h;
  },
  // Gästewunsch unter „Jetzt dran“
  wishHtml() {
    const G = this.G, W = G.wish;
    if (!W || !W.id) return '';
    const c = COMPLAINTS[W.id];
    if (W.won) return box('💬 Gästewunsch erfüllt', '<p>Keine Klagen mehr über ' + c.icon + ' <b>' + c.text + '</b> – die Gäste sind dir dankbar.</p><div class="btnrow">' + this.gBtn('🎁 Abholen +' + fmtMoney(WISH_REWARD), 'data-act="claim" data-k="wish" data-id="' + W.id + '"', 'primary') + '</div>', 'wish');
    return box('💬 Gästewunsch', '<p class="schorsch">„Seit Tagen klagen die Gäste über ' + c.icon + ' <b>' + c.text + '</b>. Schaffen wir ' + WISH_OK + ' Tage hintereinander ohne diese Beschwerde?“ <small>– Schorsch</small></p>' +
      '<div class="goalhead">' + bar(W.ok / WISH_OK, '#ff9f0a') + '<span class="muted small">' + W.ok + ' von ' + WISH_OK + ' Tagen · noch ' + W.left + (W.left === 1 ? ' Tag' : ' Tage') + '</span></div>' +
      '<p class="muted small">Tipp: ' + c.tip + ' Belohnung: ' + fmtMoney(WISH_REWARD) + ' und etwas Ruf.</p>', 'wish');
  },
  // Saisonaufträge mit Stand (unter „Jetzt dran“)
  tasksHtml() {
    const G = this.G;
    if (G.tasks && G.tasks.length) {
      let t = '<ul class="goals tasks">';
      for (const q of G.tasks) {
        const st = taskState(G, q), D = st.D, f = (v) => (D.money ? fmtMoney(v) : D.dec ? String(v).replace('.', ',') : fmtNum(v));
        const mark = q.hit ? ' ✓' : q.lost ? ' ✗' : '';
        t += '<li class="' + (q.hit ? 'hit' : q.lost ? 'lost' : '') + '">' + D.icon + ' ' + escapeHtml(st.text) + mark + ' <small>+' + fmtMoney(taskReward(G, D)) + ' · +' + D.prestige + ' Prestige</small><br><span class="' + (st.ok ? 'pos' : 'muted') + ' small">' +
          (D.max ? 'bisher ' + f(st.cur) + (st.ok ? ' ✓' : ' – zu viele') : f(st.cur) + ' von ' + f(st.goal) + (st.ok ? ' ✓' : '')) + (D.end ? ' · zählt am Saisonende' : '') + '</span>' + (D.max ? '' : bar(st.goal ? st.cur / st.goal : 0, st.ok ? '#34c759' : '#2f74e0')) + '</li>';
      }
      return box('📋 Saisonaufträge', t + '</ul><p class="muted small">Die Prämien gibt es mit dem Saisonbericht. Alle drei geschafft: zusätzlich +' + TASKS_ALL + ' Prestige.' + (G.year < LATE_YEAR ? ' Im ersten Jahr mit Aufträgen gibt es die halbe Geldprämie.' : '') + '</p>');
    }
    if (G.year < TASK_YEAR) return box('📋 Saisonaufträge', '<p class="muted">Ab Winter ' + TASK_YEAR + ' bekommst du jede Saison drei Aufträge. Ab Winter ' + LATE_YEAR + ' taucht auch ein Nachbargebiet als Konkurrenz auf, und die Wünsche der Gäste ändern sich alle paar Jahre.</p>');
    return '';
  },
  // Brett „Medaillen“: Summe, Prestige-Rang, Kacheln für Kapitel- und Leistungs-Medaillen
  medalsHtml() {
    const G = this.G, cl = claimable(G), P = G.prestige || 0, R = prestigeRank(P);
    const cnt = [0, 0, 0];
    for (const id in MEDALS) { const t = G.medals[id] || 0; if (t) cnt[t - 1]++; }
    let h = '<div class="medsum"><b>🥇 ' + cnt[2] + ' · 🥈 ' + cnt[1] + ' · 🥉 ' + cnt[0] + ' · 🏅 ' + CHAPTERS.filter((c) => chapterDone(G, c.n)).length + '/' + CHAPTERS.length + ' Kapitel</b></div>' +
      '<div class="goalhead"><b>' + escapeHtml(R.name) + '</b>' + bar(R.next ? (P - R.from) / (R.next - R.from) : 1, '#af52de') + '<span class="muted small">' + P + (R.next ? ' / ' + R.next : '') + ' Prestige</span></div>' +
      '<p class="muted small">Jede Medaillen-Stufe bringt Prestige (Bronze +' + MEDAL_PRESTIGE[0] + ', Silber +' + MEDAL_PRESTIGE[1] + ', Gold +' + MEDAL_PRESTIGE[2] + '), jedes Kapitel +' + CHAPTER_PRESTIGE + '. Ein höherer Rang lockt mehr Gäste an. Erreichte Stufen bleiben, sobald du sie abgeholt hast.</p><div class="medgrid">';
    for (const K of CHAPTERS) { const d = chapterDone(G, K.n); h += '<div class="mtile ch' + (d ? ' t3' : ' t0') + '"><div class="mic">' + K.icon + '</div><b>Kapitel ' + K.n + '</b><small>' + escapeHtml(K.name) + '</small>' + (d ? '<small class="pos">✓ geschafft</small>' : '') + '</div>'; }
    for (const id in MEDALS) {
      const M = MEDALS[id], t = G.medals[id] || 0, st = medalSteps(G, id), v = M.val(G), nx = st[t], ready = cl.some((x) => x.k === 'medal' && x.id === id), reach = medalTier(G, id);
      h += '<div class="mtile t' + t + (this.flipMedal === id ? ' flip' : '') + '"><div class="mic">' + M.icon + '</div><b>' + M.name + '</b><small>' + (t ? MEDAL_ICONS[t - 1] + ' ' + MEDAL_TIERS[t - 1] : 'noch keine') + '</small>' +
        (nx !== undefined ? bar(v / nx, ready ? '#34c759' : '#2f74e0') + '<small class="muted">' + this.fmtProg(M.fmt, Math.min(v, nx)) + ' von ' + this.fmtProg(M.fmt, nx) + ' ' + (M.fmt ? M.unit.replace(/^(km|auf dem Konto)\s*/, '') : M.unit) + '</small>' : '<small class="muted">alle Stufen</small>') +
        (ready ? this.gBtn('🎁 ' + MEDAL_TIERS[reach - 1] + ' abholen', 'data-act="claim" data-k="medal" data-id="' + id + '"', 'primary sm') : '') + '</div>';
    }
    this.flipMedal = null;
    return h + '</div>';
  },
  // Brett „Freischaltungen“: alles Gesperrte und Freigeschaltete mit dem Weg dorthin
  unlocksHtml() {
    const G = this.G, stars = G.reputation * 5, sTxt = (v) => String(v).replace('.', ',');
    const rows = [];
    for (const d of [...Object.values(BUILDINGS), ...Object.values(PATHS)].filter((q) => q.from).sort((p, q) => (p.ch || 99) - (q.ch || 99))) {
      const lock = unlockLocked(G, d), ch = d.ch && chapterDone(G, d.ch);
      rows.push([lock, (d.icon ? d.icon + ' ' : '') + escapeHtml(d.name), ch ? 'Kapitel ' + d.ch + ' ✓' : !lock ? 'ab ' + unlockLabel(d) + ' ✓' : (d.ch ? 'Kapitel ' + d.ch + ' „' + escapeHtml(CHAPTERS[d.ch - 1].name) + '“ – oder ' : '') + 'ab ' + unlockLabel(d)]);
    }
    const byStars = {};
    for (const k in LIFTS) if (LIFTS[k].minStars) (byStars[LIFTS[k].minStars] = byStars[LIFTS[k].minStars] || []).push(LIFTS[k].icon + ' ' + escapeHtml(LIFTS[k].name));
    for (const id in VILLAGE_PROJECTS) { const P = VILLAGE_PROJECTS[id]; if (P.minStars) (byStars[P.minStars] = byStars[P.minStars] || []).push(P.icon + ' ' + escapeHtml(P.name)); }
    for (const v of Object.keys(byStars).map(Number).sort((a, b) => a - b)) {
      const lock = stars < v - 0.05;
      rows.push([lock, byStars[v].join(', '), 'ab ' + sTxt(v) + ' Sternen' + (lock ? ' <small class="muted">(du hast ' + sTxt(Math.round(stars * 10) / 10) + ')</small>' : ' ✓')]);
    }
    const R = G.rival;
    rows.push([!(R && R.link), '🤝 Skiverbund', R && R.link ? 'geschlossen ✓' : sTxt(VERBUND.minStars) + ' Sterne und eine Verbindungsbahn (ab Winter ' + LATE_YEAR + ')']);
    rows.sort((a, b) => b[0] - a[0]); // stabil: Gesperrtes zuerst, sonst in Kapitel-Reihenfolge
    return '<p class="muted small">Kapitel schalten Bauten früher frei – spätestens kommen sie mit dem Kalender. Große Bahnen und Dorfprojekte hängen an der Bewertung.</p>' +
      '<table class="tbl unl">' + rows.map(([l, w, how]) => '<tr class="' + (l ? 'lk' : 'ok') + '"><td>' + (l ? '🔒' : '🔓') + ' ' + w + '</td><td>' + how + '</td></tr>').join('') + '</table>';
  },
  // Brett „Umfeld“: Prestige und Gütesiegel als Checkliste, Trend, Nachbargebiet, Klima (der Verbund-Kasten folgt darunter)
  umfeldHtml() {
    const G = this.G;
    let h = '';
    const P = G.prestige || 0, R = prestigeRank(P), seals = G.seals || [];
    let s = '<div class="goalhead"><b>' + escapeHtml(R.name) + '</b>' + bar(R.next ? (P - R.from) / (R.next - R.from) : 1, '#af52de') + '<span class="muted small">' + P + (R.next ? ' / ' + R.next : '') + '</span></div>' +
      '<p class="muted small">Prestige gibt es für Medaillen, Kapitel, Saisonaufträge und Gütesiegel. Jeder Rang und jedes Siegel lockt etwas mehr Gäste an; mit jedem Siegel zahlen sie auch einen etwas höheren Preis. Siegel werden am Saisonende vergeben.</p><ul class="goals seals">';
    for (const id in SEALS) {
      const S = SEALS[id], has = seals.includes(id), ok = S.parts.filter((q) => sealPartOk(G, q)).length;
      s += '<li>' + (has ? S.icon : '🔒') + ' <b>' + S.name + '</b>' + (has ? ' ✓' : ' <small class="muted">' + ok + ' von ' + S.parts.length + '</small>') + (has ? '' : '<ul class="parts">' + S.parts.map((q) => {
        const pr = q.prog ? q.prog(G) : null;
        return '<li>' + (sealPartOk(G, q) ? '✅' : '⬜') + ' ' + q.text + (pr && pr[0] < pr[1] ? ' <small class="muted">(' + fmtNum(pr[0]) + ' von ' + fmtNum(pr[1]) + ')</small>' : '') + '</li>';
      }).join('') + '</ul>') + '</li>';
    }
    h += box('🎖️ Prestige & Gütesiegel', s + '</ul>');
    const T = lateOn(G) && G.trend && TRENDS[G.trend.id], Rv = lateOn(G) && G.rival;
    if (T || Rv || G.warm) {
      const kv = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
      let w = '';
      if (T) w += '<p>' + T.icon + ' <b>Trend: ' + T.name + '</b> (bis Sommer ' + G.trend.until + ')<br><span class="muted small">' + T.desc + '</span></p>';
      if (Rv) {
        const W = G.season === 'winter', sc = (G.forecast && G.forecast.rivalS) || 1, fr = (G.forecast && G.forecast.f.rival) || 1;
        w += '<p>🥊 <b>Nachbargebiet ' + escapeHtml(Rv.name) + '</b></p><div class="kv">' + kv('Pisten dort', String(Rv.km).replace('.', ',') + ' km') + kv('Tageskarte dort', rivalPrice(Rv, W) + ' €') +
          kv('Dein Angebot im Vergleich', '<span class="' + (sc >= 1 ? 'pos' : 'negt') + '">' + Math.round(sc * 100) + ' %</span>') + kv(G.forecast && G.forecast.verbund ? 'Skiverbund: Nachfrage' : 'Wirkung auf deine Nachfrage', (fr >= 1 ? '+' : '−') + Math.abs(Math.round((fr - 1) * 100)) + ' %') + '</div>' +
          '<p class="muted small">Die Gäste vergleichen Angebot und Preis. Das Nachbargebiet baut jeden Winter weiter aus.</p>';
      }
      if (G.warm) w += '<p>🌡️ <b>Klima:</b> Die Winter sind inzwischen ' + String(G.warm).replace('.', ',') + ' °C wärmer als am Anfang, es fällt ' + Math.round(G.warm * WARM_SNOW * 100) + ' % weniger Neuschnee. Hohe Lagen und Beschneiung werden wichtiger.</p>';
      h += box('🌍 Was sich um dich herum tut', w);
    } else if (G.year < LATE_YEAR) h += box('🌍 Was sich um dich herum tut', '<p class="muted">Ab Winter ' + LATE_YEAR + ' taucht ein Nachbargebiet als Konkurrenz auf, die Gäste folgen wechselnden Trends, und später wird das Klima wärmer.</p>');
    return h;
  },
  goalsBind(c) {
    c.onclick = (e) => {
      const sm = e.target.closest('summary');
      if (sm) { // Kapitel auf- oder zuklappen (bleibt beim Live-Neuzeichnen so)
        e.preventDefault();
        const d = sm.parentElement, n = +d.dataset.ch, set = (this.openCh = this.openCh || new Set());
        if (set.has(n)) set.delete(n); else set.add(n);
        d.open = set.has(n); return;
      }
      const b = e.target.closest('button[data-act]'); if (!b || b.disabled || Game.viewing) return;
      const a = b.dataset.act;
      if (a === 'all') this.claimAll();
      else if (a === 'claim') this.claimOne({ k: b.dataset.k, id: b.dataset.k === 'chapter' ? +b.dataset.id : b.dataset.id });
      else if (a === 'go') { const g = GOALS.find((q) => q.id === b.dataset.id); if (g && g.go) this.goTo(g.go); }
    };
  },
  // „Zeigen“: Bauleiste, Menü-Reiter oder Bereich des Aufgabenbretts öffnen
  goTo(go) {
    if (go.sub) { this.goalSub = go.sub; this.sheet.live = this.menuLive('goals'); this.refreshSheet(); $('#sheet .sheet-body').scrollTop = 0; return; }
    if (go.tab) { this.openMenu(go.tab); return; }
    this.closeSheet();
    if (go.bcat) this.bcat = go.bcat;
    if (go.lcat) this.lcat = go.lcat;
    this.cat = null; $('#tray').hidden = true;
    this.openCat(go.cat);
  },
  take(c) { const G = this.G, m = G.money; if (!claim(G, c)) return false; Track.praemie(G, c, G.money - m); return true; },
  claimOne(c) {
    const G = this.G, m0 = G.money, p0 = G.prestige || 0;
    if (!this.take(c)) return;
    if (c.k === 'chapter') { this.afterClaim(m0); this.chapterDlg([c.id]); return; }
    Sound.play('fanfare');
    if (c.k === 'goal') { const g = GOALS.find((q) => q.id === c.id); this.toast('🎁 Abgeholt: <b>' + escapeHtml(g.text) + '</b>' + (g.reward ? ' · +' + fmtMoney(g.reward) : ''), 'good'); }
    else if (c.k === 'medal') { const t = G.medals[c.id]; this.flipMedal = c.id; this.toast(MEDAL_ICONS[t - 1] + ' <b>' + MEDALS[c.id].name + '</b> in ' + MEDAL_TIERS[t - 1] + ' · +' + ((G.prestige || 0) - p0) + ' Prestige', 'good'); }
    else if (c.k === 'wish') this.toast('💬 Gästewunsch erfüllt: +' + fmtMoney(WISH_REWARD) + ' – die Gäste reden gut über dich.', 'good');
    this.afterClaim(m0);
  },
  // „Alle abholen“: so lange, bis nichts mehr abholbereit ist (ein Kapitel kann das nächste freigeben)
  claimAll() {
    const G = this.G, m0 = G.money, p0 = G.prestige || 0, chs = [];
    let n = 0;
    for (let k = 0; k < 30; k++) {
      const cl = claimable(G); if (!cl.length) break;
      let any = false;
      for (const c of cl) if (this.take(c)) { any = true; n++; if (c.k === 'chapter') chs.push(c.id); }
      if (!any) break;
    }
    if (!n) return;
    const dm = G.money - m0, dp = (G.prestige || 0) - p0;
    this.toast('🎁 ' + n + (n === 1 ? ' Prämie' : ' Prämien') + ' abgeholt' + (dm ? ' · +' + fmtMoney(dm) : '') + (dp ? ' · +' + dp + ' Prestige' : ''), 'good');
    this.afterClaim(m0);
    if (chs.length) this.chapterDlg(chs); else Sound.play('fanfare');
  },
  afterClaim(m0) {
    this.moneyUp(m0, this.G.money);
    if (this.sheet) { this.sheet.lastLive = null; this.refreshSheet(); }
    this.updateHud(true);
    Game.save();
  },
  // Geld im HUD hochzählen lassen
  moneyUp(a, b) {
    if (!(b > a) || isSandbox(this.G)) return;
    const el2 = $('#h-money b'), t0 = performance.now(), dur = 900, pill = $('#h-money');
    pill.classList.remove('gain'); void pill.offsetWidth; pill.classList.add('gain');
    this.moneyAnim = true;
    const tick = (now) => {
      const f = Math.min(1, (now - t0) / dur), e = 1 - (1 - f) * (1 - f);
      el2.textContent = fmtMoney(a + (b - a) * e);
      if (f < 1) requestAnimationFrame(tick); else { this.moneyAnim = false; this.updateHud(true); }
    };
    requestAnimationFrame(tick);
  },
  // Kapitel abgeschlossen: Medaille, Schorschs Schlusssatz, Prämie, Freischaltung und Vorschau aufs nächste Kapitel
  chapterDlg(ns) {
    const G = this.G, card = $('#modal .mcard');
    let h = '';
    for (const n of ns) {
      const C = CHAPTERS[n - 1], un = this.unlockNames(n);
      h += '<div class="chdone"><div class="medal">' + C.icon + '</div><h2>Kapitel ' + n + ' geschafft!</h2><p class="chname">' + escapeHtml(C.name) + '</p>' +
        '<p class="schorsch">„' + C.outro + '“ <small>– Schorsch</small></p>' +
        '<p class="pos">🏅 Medaille' + (C.money ? ' · +' + fmtMoney(C.money) : '') + ' · +' + CHAPTER_PRESTIGE + ' Prestige</p>' +
        (un ? '<p>🔓 <b>Neu im Baumenü:</b> ' + un + '</p>' : '') + '</div>';
    }
    const N = chapterNow(G);
    h += N ? '<div class="chnext"><b>Als Nächstes: ' + N.icon + ' Kapitel ' + N.n + ' · ' + escapeHtml(N.name) + '</b><p class="schorsch">„' + N.intro + '“</p><small class="muted">Belohnung: ' + this.chapterReward(N, true) + '</small></div>'
      : '<div class="chnext"><b>🏆 Du hast alle Kapitel geschafft!</b><p class="muted small">Unter Medaillen kannst du weiter Bronze, Silber und Gold sammeln.</p></div>';
    card.innerHTML = h;
    card.appendChild(btn('Weiter', () => { $('#modal').hidden = true; }, 'primary'));
    $('#modal').hidden = false;
    Sound.play('fanfare');
    for (let i = 0; i < 4; i++) setTimeout(() => S3.firework(S3.cam.x + (Math.random() - 0.5) * 300, S3.cam.z - 200), i * 300);
  },
  // Skiverbund mit dem Nachbargebiet: Stand, was fehlt, Vertrag abschließen
  verbundBox(host) {
    const G = this.G, R = lateOn(G) && G.rival;
    if (!host || !R) return;
    const sec = el('section', 'box'), pct = Math.round(verbundBonus(R) * 100);
    if (R.link) {
      sec.innerHTML = '<h3>🤝 Skiverbund mit ' + escapeHtml(R.name) + '</h3>' + (verbundOn(G)
        ? '<p class="pos">✅ Der gemeinsame Skipass gilt: +' + pct + ' % Nachfrage, und die Gäste zahlen einen höheren Preis.</p>'
        : '<p class="negt">❌ Die Verbindungsbahn fehlt oder ist noch im Bau – der Verbund ruht, und ' + escapeHtml(R.name) + ' ist wieder Konkurrenz.</p>') +
        '<p class="muted small">Verbundabgabe: ' + fmtMoney(VERBUND.daily) + ' pro Tag. Je größer das Nachbargebiet wird, desto mehr Gäste bringt der Verbund (höchstens +35 %).</p>';
    } else {
      const miss = verbundMissing(G);
      sec.innerHTML = '<h3>🤝 Skiverbund mit ' + escapeHtml(R.name) + '</h3><p>Verbinde dein Gebiet mit dem Nachbartal: Mit einem gemeinsamen Skipass zieht ' + escapeHtml(R.name) + ' keine Gäste mehr ab, sondern bringt welche – derzeit <b>+' + pct + ' % Nachfrage</b>, dazu ein höherer fairer Preis.</p>' +
        '<p class="muted small">Vertrag: ' + fmtMoney(VERBUND.cost) + ' einmalig, danach ' + fmtMoney(VERBUND.daily) + ' pro Tag.</p>' +
        (miss.length ? '<p><b>Das fehlt noch:</b></p><ul class="help">' + miss.map((m) => '<li>' + escapeHtml(m) + '</li>').join('') + '</ul>' : '<p class="pos">✅ Alle Voraussetzungen sind erfüllt.</p>');
      const row = el('div', 'btnrow'), b = btn('🤝 Verbund schließen · ' + fmtMoney(VERBUND.cost), async () => {
        if (!(await this.confirmDlg('🤝 Skiverbund', 'Den Vertrag mit <b>' + escapeHtml(R.name) + '</b> für ' + fmtMoney(VERBUND.cost) + ' schließen? Danach kostet der Verbund ' + fmtMoney(VERBUND.daily) + ' pro Tag.', 'Vertrag schließen'))) return;
        if (startVerbund(G)) { Sound.play('fanfare'); this.updateHud(true); }
        this.refreshSheet();
      }, 'primary');
      b.disabled = miss.length > 0;
      row.appendChild(b); sec.appendChild(row);
    }
    host.replaceWith(sec);
  },
  // Spätes Spiel im Saisonbericht
  lateReportHtml(r) {
    let h = '';
    if (r.tasks && r.tasks.length) {
      h += '<p><b>📋 Saisonaufträge</b></p><ul class="goals tasks">' + r.tasks.map((t) => '<li>' + (t.ok ? '✅' : '❌') + ' ' + escapeHtml(t.text) + (t.ok ? ' <small>+' + fmtMoney(t.reward) + ' · +' + t.prestige + ' Prestige</small>' : '') + '</li>').join('') + '</ul>' +
        (r.tasksAll ? '<p class="pos">🎉 Alle drei geschafft: +' + r.tasksAll + ' Prestige!</p>' : '');
    }
    for (const id of r.seals || []) h += '<p>🎖️ <b>Neues Gütesiegel: ' + SEALS[id].icon + ' ' + SEALS[id].name + '</b> (+' + SEAL_PRESTIGE + ' Prestige, mehr Gäste)</p>';
    if (r.rival) h += '<p>🥊 ' + (r.rival.first ? 'Im Nachbartal macht dir jetzt das Skigebiet <b>' + escapeHtml(r.rival.name) + '</b> Konkurrenz: ' : 'Das Nachbargebiet <b>' + escapeHtml(r.rival.name) + '</b> hat ausgebaut: ') +
      String(r.rival.km).replace('.', ',') + ' km Pisten, Tageskarte ' + r.rival.price + ' €' + (r.rival.sale ? ' – eine Preisaktion!' : '') + '.</p>';
    if (r.trend) h += '<p>' + TRENDS[r.trend].icon + ' <b>Neuer Trend: ' + TRENDS[r.trend].name + '</b> – ' + TRENDS[r.trend].desc + '</p>';
    if (r.warm) h += '<p>🌡️ Das Klima wird wärmer: Die Winter sind jetzt ' + String(r.warm).replace('.', ',') + ' °C milder als am Anfang.</p>';
    if (r.newTasks && r.newTasks.length) h += '<p><b>📋 Neue Aufträge für diese Saison</b></p><ul class="goals tasks">' + r.newTasks.map((t) => '<li>' + t.icon + ' ' + escapeHtml(t.text) + '</li>').join('') + '</ul>';
    return h;
  },
  seasonReport(r) {
    const G = this.G;
    const profit = r.income - r.costs - r.pause - (r.tax || 0);
    const card = $('#modal .mcard');
    const fresh = isSandbox(G) ? [] : unlockedNow(G); // mit dieser Saison freigeschaltet
    const next = G.season === 'summer' ? '☀️ Jetzt beginnt der <b>Bergsommer</b>! Der Schnee ist geschmolzen: Sessel- und Gondelbahnen bringen ' + (unlockLocked(G, PATHS.trail) ? 'Wanderer und Familien auf den Berg. Baue Wanderwege, eine Sommerrodelbahn, Spielplätze und Aussichtsplattformen – Bike-Trails für Mountainbiker kommen ab ' + unlockLabel(PATHS.trail) + ' dazu – oder früher, wenn du Kapitel ' + PATHS.trail.ch + ' abschließt.' : 'Wanderer und Mountainbiker auf den Berg. Baue Wanderwege, Bike-Trails, eine Sommerrodelbahn, Spielplätze und Aussichtsplattformen.') : '❄️ Der Winter kommt zurück! Schneekanonen und Pistenraupen machen die Pisten bereit.';
    card.innerHTML = '<h2>' + (r.season === 'winter' ? '🏔️ Wintersaison ' : '☀️ Sommersaison ') + r.year + ' beendet!</h2><div class="stars">' + starsHtml(r.rating) + '</div>' +
      '<div class="stats">' + stat('Gäste', fmtNum(r.guests)) + stat('Bester Tag', fmtNum(r.best)) +
      (isSandbox(G) ? '' : stat('Einnahmen', fmtMoney(r.income)) + stat('Betriebskosten', fmtMoney(r.costs)) + stat('Wartung (Pause)', fmtMoney(r.pause)) + (r.tax ? stat('Gewinnsteuer', fmtMoney(r.tax)) : '') + stat('Ergebnis', fmtMoney(profit))) + '</div>' +
      (r.tax ? '<p class="muted small">🧾 Steuer auf ' + fmtMoney(r.taxBase) + ' Gewinn nach Investitionen. Was du in der Saison baust oder kaufst, mindert die Steuer.</p>' : '') +
      (r.village ? '<p>🏘️ Das Dorf ist gewachsen: <b>' + r.village + ' neue Ferienhäuser</b> (' + r.village * VILLAGE_BEDS + ' Betten).</p>' : '') + '<p>' + next + '</p>' +
      (fresh.length ? '<p>🆕 <b>Neu im Baumenü:</b> ' + fresh.map((d) => (d.icon ? d.icon + ' ' : '') + escapeHtml(d.name)).join(', ') + '</p>' : '') + this.lateReportHtml(r);
    const won = (r.tasks || []).some((t) => t.ok), go = G.season === 'summer' ? 'in den Sommer starten' : 'die Wintersaison starten';
    const b = btn(won ? '🎁 Prämien abholen und ' + go : G.season === 'summer' ? '☀️ In den Sommer starten' : '❄️ Wintersaison starten', () => { $('#modal').hidden = true; G.speed = this.prevSpeed || 1; }, 'primary');
    card.appendChild(b);
    $('#modal').hidden = false;
    this.prevSpeed = G.speed || 1; G.speed = 0;
    Sound.play('fanfare');
    for (let i = 0; i < 5; i++) setTimeout(() => S3.firework(S3.cam.x + (Math.random() - 0.5) * 300, S3.cam.z - 200), i * 300);
  },
  ask(label, value) {
    return new Promise((res) => {
      const card = $('#modal .mcard');
      card.innerHTML = '<h2>' + escapeHtml(label) + '</h2>';
      const inp = el('input'); inp.value = value || ''; inp.maxLength = 30; card.appendChild(inp);
      const row = el('div', 'btnrow');
      const done = (v) => { $('#modal').hidden = true; res(v); };
      row.appendChild(btn('Abbrechen', () => done(null)));
      row.appendChild(btn('OK', () => done(inp.value.trim()), 'primary'));
      card.appendChild(row);
      $('#modal').hidden = false;
      inp.focus(); inp.select();
      inp.onkeydown = (e) => { if (e.key === 'Enter') done(inp.value.trim()); };
    });
  },
  // Spielstand-Plätze: pick 'overwrite' = einen belegten Platz zum Überschreiben wählen (liefert die Nummer oder 0),
  // pick 'manage' = alle Plätze mit Laden und Löschen
  slotDlg(o) {
    return new Promise((res) => {
      const card = $('#modal .mcard');
      const done = (v) => { $('#modal').hidden = true; res(v); };
      let armed = 0;
      const render = () => {
        card.innerHTML = '<h2>' + o.title + '</h2>' + (o.text ? '<p>' + o.text + '</p>' : '');
        const list = el('div', 'slot-list');
        const running = Game.G && !Game.demo ? Game.slot : 0;
        for (const n of Slots.all()) {
          const used = Slots.has(n), row = el('div', 'slot-row' + (n === running ? ' cur' : '') + (used ? '' : ' free'));
          row.appendChild(el('div', 'sl-info', Slots.label(n) + (n === running ? ' <span class="slot-tag">gerade geöffnet</span>' : '')));
          if (o.pick === 'overwrite') {
            if (used) { const b = btn('Überschreiben', () => done(n), 'danger'); row.appendChild(b); }
          } else if (used) {
            if (n !== running) row.appendChild(btn('Laden', () => { done(n); Game.switchSlot(n); }, 'primary'));
            // Löschen in zwei Schritten: 🗑, dann „Löschen“ bestätigen
            if (n !== running && armed !== n) row.appendChild(btn('🗑', () => { armed = n; render(); }, 'sec')).title = 'Spielstand löschen';
            if (n !== running && armed === n) {
              row.appendChild(btn('Löschen', () => { armed = 0; Cloud.removeSlot(n); render(); }, 'danger'));
              row.appendChild(btn('✕', () => { armed = 0; render(); }, 'sec')).title = 'Nicht löschen';
            }
          }
          list.appendChild(row);
        }
        card.appendChild(list);
        const row = el('div', 'btnrow');
        row.appendChild(btn(o.pick === 'overwrite' ? 'Abbrechen' : 'Schließen', () => done(0)));
        card.appendChild(row);
      };
      render();
      $('#modal').hidden = false;
    });
  },
  confirmDlg(title, text, okLabel, cancelLabel) {
    return new Promise((res) => {
      const card = $('#modal .mcard');
      card.innerHTML = '<h2>' + title + '</h2><p>' + text + '</p>';
      const row = el('div', 'btnrow');
      const done = (v) => { $('#modal').hidden = true; res(v); };
      row.appendChild(btn(cancelLabel || 'Abbrechen', () => done(false)));
      row.appendChild(btn(okLabel || 'OK', () => done(true), 'primary'));
      card.appendChild(row);
      $('#modal').hidden = false;
    });
  },
};
function computePlanKeep(G) {
  // Preisänderung wirkt sofort auf die restliche Tagesprognose
  const sp = G.plan ? G.plan.spawned : 0;
  const nsp = G.plan ? G.plan.nightSpawned : 0;
  computePlan(G);
  G.plan.spawned = Math.min(sp, G.plan.objs); G.plan.nightSpawned = Math.min(nsp, G.plan.nightObjs);
}

function drawChart(cv, vals, col, signed, fixedMax) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 300, H = 110;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const max = fixedMax || Math.max(1, ...vals.map(Math.abs));
  const min = signed ? Math.min(0, ...vals) : 0;
  const top = signed ? Math.max(0, ...vals, 1) : max;
  const range = (top - min) || 1;
  const zero = H - 14 - ((0 - min) / range) * (H - 24);
  ctx.strokeStyle = '#0002'; ctx.beginPath(); ctx.moveTo(0, zero); ctx.lineTo(W, zero); ctx.stroke();
  const bw = W / vals.length;
  vals.forEach((v, i) => {
    const y = H - 14 - ((v - min) / range) * (H - 24);
    ctx.fillStyle = v < 0 ? '#ff3b30' : col;
    ctx.beginPath(); ctx.roundRect(i * bw + 2, Math.min(y, zero), bw - 4, Math.max(1, Math.abs(zero - y)), 3); ctx.fill();
  });
  ctx.fillStyle = '#5b4a3e'; ctx.font = '10px system-ui'; ctx.fillText(signed ? fmtMoney(top) : fmtNum(top), 2, 10);
}

// Vorschaubilder der Gebäude und Lifte, je einmal gezeichnet: mit dem Zeichner der Szene in einen kleinen Bildpuffer.
// Bis 3.32 malte sie ein zweiter WebGLRenderer. Der musste alle Shader der Gebäude noch einmal übersetzen, und das Spiel stand beim ersten
// Öffnen der Bauleiste bis zu vier Sekunden still. Jetzt meldet S3.bereit die Shader an (vorab), übersetzt wird nebenher, die Bilder
// entstehen im Leerlauf (vorrat). Wer die Leiste vorher öffnet, sieht sie in den nächsten Bildern auftauchen, ohne dass etwas stockt
const Thumbs = {
  cache: {}, size: 112, viele: 10, offen: [], P: null,
  init() {
    if (this.scene) return;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(1, 2, 1.6); this.scene.add(d);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 1000);
    this.seil = new THREE.LineBasicMaterial({ color: 0x333333 });
    // isXRRenderTarget: Farbraum wie auf dem Bildschirm (siehe FX.mainRT)
    this.rt = new THREE.WebGLRenderTarget(this.size * this.viele, this.size, { samples: Math.min(4, S3.renderer.capabilities.maxSamples || 4), generateMipmaps: false, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
    this.rt.isXRRenderTarget = true;
  },
  // etwas auf einen Platz im Bildpuffer zeichnen: ohne Tonwertkurve, auf durchsichtigem Grund
  mit(fn, platz = 0) {
    const R = S3.renderer, rt = R.getRenderTarget(), tm = R.toneMapping, c = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(), n = this.size;
    this.init(); this.rt.viewport.set(platz * n, 0, n, n); this.rt.scissor.set(platz * n, 0, n, n); this.rt.scissorTest = true; R.setRenderTarget(this.rt); R.toneMapping = THREE.NoToneMapping; R.setClearColor(0, 0);
    try { return fn(R); } finally { R.toneMapping = tm; R.setClearColor(c, a); R.setRenderTarget(rt); }
  },
  // Shader der Bilder anmelden, ohne auf sie zu warten
  vorab() {
    this.init();
    const E = S3.renderer.properties, M = [S3.matBody, S3.matRoof, S3.matWin, S3.matGlassSt, S3.matGlass], l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), this.seil);
    this.P = new Set(this.mit(() => { S3.anmelden([...M, l].map((m) => [m, 0]), true, this.scene); return [...M, this.seil].map((m) => E.get(m).currentProgram); }));
  },
  bereit() { if (!this.P) this.vorab(); for (const p of this.P) if (!p.isReady()) return false; return !Game.ctxLost; },
  // ein Modell auf seinen Platz zeichnen
  shot(platz, grp, look, focus) {
    this.init(); this.scene.add(grp);
    const box = new THREE.Box3().setFromObject(grp), sz = box.getSize(new THREE.Vector3());
    const c = focus ? focus.c : box.getCenter(new THREE.Vector3());
    const R = focus ? focus.R : Math.max(sz.x, sz.y, sz.z) * (look || 1.25) + 1;
    this.cam.position.set(c.x + R * 0.75, c.y + R * 0.55, c.z + R * 1.05); this.cam.lookAt(c);
    try { this.mit((r) => r.render(this.scene, this.cam), platz); } finally { this.scene.remove(grp); }
  },
  // die ersten m Plätze auslesen, erst wenn die Grafikkarte so weit ist, und alle auf einmal: Jedes Auslesen hält das Spiel an, bis
  // sie ihre Warteschlange abgearbeitet hat, einzeln waren das am ausgelasteten PC über eine Sekunde. Liefert die Adressen der Bilder
  async lesen(m) {
    const n = this.size, b = n * m, px = await S3.renderer.readRenderTargetPixelsAsync(this.rt, 0, 0, b, n, new Uint8Array(b * n * 4)), aus = [];
    const cv = this.cv || (this.cv = document.createElement('canvas')); cv.width = cv.height = n;
    const g = cv.getContext('2d', { willReadFrequently: true }); // im Hauptspeicher: toDataURL wartet sonst wieder auf die Grafikkarte
    for (let q = 0; q < m; q++) {
      // steht auf dem Kopf, und die Farben sind mit der Deckung malgenommen
      const im = g.createImageData(n, n), o = im.data;
      for (let y = 0, i = 0; y < n; y++) for (let x = 0, s = ((n - 1 - y) * b + q * n) * 4; x < n; x++, i += 4, s += 4) { const k = px[s + 3] ? 255 / px[s + 3] : 0; o[i] = px[s] * k; o[i + 1] = px[s + 1] * k; o[i + 2] = px[s + 2] * k; o[i + 3] = px[s + 3]; }
      g.putImageData(im, 0, 0); aus.push(cv.toDataURL());
    }
    return aus;
  },
  // Bild zum Schlüssel; fehlt es, wird es nachgereicht
  img(key) {
    const img = new Image(); img.className = 'thumb';
    if (this.cache[key]) img.src = this.cache[key]; else { this.offen.push([key, img]); this.los(); }
    return img;
  },
  los() { if (!this.an) { this.an = true; requestAnimationFrame(() => this.weiter()); } },
  // wartende Bilder zeichnen: wenige Millisekunden je Bild des Spiels, und erst, wenn die Shader fertig sind
  weiter() {
    this.an = false;
    if (this.offen.length && !this.malt && this.bereit()) {
      const K = [...new Set(this.offen.map((o) => o[0]))].filter((k) => !this.cache[k] && !this.fehlt[k]); if (K.length) this.male(K);
      this.offen = this.offen.filter(([k, img]) => { if (this.cache[k]) img.src = this.cache[k]; return !this.cache[k] && !this.fehlt[k]; });
    }
    if (this.offen.length) this.los();
  },
  fehlt: {}, pech: 0, // ließ sich nicht zeichnen; misslungene Versuche beim Auslesen
  // so viele der Bilder, wie in 6 ms gehen (mindestens eines), nebeneinander zeichnen und zusammen auslesen
  async male(K) {
    const t0 = performance.now(), L = []; this.malt = true;
    try {
      for (const k of K) {
        if (L.length >= this.viele || (L.length && performance.now() - t0 > 6)) break;
        try { if (k.startsWith('l-')) this.seilbahn(k.slice(2), L.length); else this.gebaeude(k, L.length); L.push(k); } catch (e) { if (Game.ctxLost) return; this.fehlt[k] = true; console.error('Vorschaubild ' + k, e); }
      }
      if (L.length) (await this.lesen(L.length)).forEach((u, i) => { this.cache[L[i]] = u; });
    } catch (e) { if (++this.pech > 3) { for (const k of L) this.fehlt[k] = true; console.error('Vorschaubilder', e); } // sonst neuer Versuch: Meist ging die Grafik mittendrin verloren
    } finally { this.malt = false; }
  },
  // Leerlauf (Startbildschirm, Pause): ein fehlendes Bild zeichnen
  vorrat() {
    if (this.voll || this.malt || S3.lowMem || Game.viewing || !this.bereit()) return;
    for (const k of [...Object.keys(BUILDINGS), ...Object.keys(LIFTS).map((t) => 'l-' + t)]) if (!this.cache[k] && !this.fehlt[k]) { this.male([k]); return; }
    this.voll = true;
  },
  building(type) { return this.img(type); },
  lift(type) { return this.img('l-' + type); },
  gebaeude(type, platz) { this.shot(platz, S3.instModel(S3.model('b-' + type + 1, () => makeBuilding(type, 1)), 0, 0, 0, -0.5, { ghost: true }), 0.95); },
  seilbahn(type, platz) {
    const def = LIFTS[type], grp = new THREE.Group();
    if (def.carrier === 'belt') grp.add(S3.instModel(S3.model('st-' + type + 'b' + def.color, () => makeStation(type, false, def.color)), 0, 0, 0, 0, { ghost: true }));
    else {
      const m = makeCarrier(type, def.color, (def.opts || []).includes('hood') && def.seats >= 8);
      const rot = def.carrier === 'chair' || def.carrier === 'kombi' ? -0.55 : 0.6;
      const me = new THREE.Mesh(m.body, S3.matBody); me.rotation.y = rot; grp.add(me);
      if (m.glass) { const g = new THREE.Mesh(m.glass, S3.matGlass); g.rotation.y = rot; grp.add(g); }
      if (!def.rail) {
        const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-6, 0.6, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(6, -0.6, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot)]);
        grp.add(new THREE.Line(lg, (this.init(), this.seil)));
      }
    }
    // Sessel: auf den Sitz zoomen (das lange Gehänge würde ihn sonst winzig machen)
    if (def.carrier === 'chair' || def.carrier === 'kombi') {
      const y = -(STATION_H[def.station] - 0.5) / CARRIER_SCALE;
      this.shot(platz, grp, 0.85, { c: new THREE.Vector3(0, y + 0.4, 0), R: def.seats * 0.65 * 1.25 + 2.4 }); return;
    }
    this.shot(platz, grp, 0.85);
  },
};

const HELP_HTML = `
<div class="sub">So funktioniert's</div>
<ul class="help">
<li>☝️ <b>Ein Finger</b> greift die Karte (sie gleitet nach dem Loslassen kurz nach). <b>Doppeltippen</b> zoomt hinein, <b>Doppeltippen und halten</b>, dann hoch/runter ziehen = Zoomen mit einer Hand. <b>Zwei Finger</b>: spreizen = zoomen, drehen = Blickrichtung, verschieben = Karte; beide Finger <b>parallel hoch/runter</b> = kippen. <b>Zwei-Finger-Tipp</b> zoomt heraus. Kompass antippen = Norden, lange drücken = auch die Neigung zurück; <b>2D/3D</b> wechselt zur Draufsicht.</li>
<li>🏗️ <b>Bauen mit dem Finger</b>: Ziehen verschiebt immer die Karte – außer du startest auf einem runden Punkt oder dem Gebäude. Lifte: Talstation antippen, dann Bergstation. Bäume wischen nur mit eingeschaltetem 🖌 Pinsel.</li>
<li>🖱️ <b>Maus</b>: links ziehen greift das Gelände, rechts oder mit dem Mausrad ziehen (Laptop: <b>Alt</b> + links) dreht und kippt um den Punkt unter dem Mauszeiger, das Mausrad zoomt zum Mauszeiger, Doppelklick fährt hin. ⌨️ <b>Tastatur</b>: <b>WASD</b>/Pfeile verschieben (<b>Shift</b> schneller), <b>Q</b>/<b>E</b> drehen, <b>R</b>/<b>F</b> oder Bild↑/↓ kippen, <b>+</b>/<b>−</b> zoomen, <b>N</b> oder Pos1 = Norden, Leertaste = Pause. Die Trägheit nach dem Loslassen lässt sich unten abschalten.</li>
<li>🚡 <b>Lifte</b>: Von der Talstation den Hang hinauf ziehen. Neue Gäste kommen nur, wenn ein Lift im <b>Talboden</b> (grün) startet. Die Endpunkte lassen sich verschieben.</li>
<li>⛷️ <b>Pisten</b>: Punkte nacheinander antippen, von der Bergstation den Hang hinunter. Punkte in der Nähe einer Liftstation (grüne Kreise = Bergstation, blaue = Talstation) oder einer anderen Piste docken automatisch an. Danach kannst du die Punkte verschieben, mit ↶ den letzten Punkt zurücknehmen und die Breite einstellen. Die Steilheit bestimmt die Farbe.</li>
<li>🔁 Jede Piste sollte bei einer Talstation, einer anderen Piste oder im Tal enden. Sonst zeigt ein ⚠️ eine Sackgasse an.</li>
<li>🍲 <b>Hütten</b> direkt neben den Pisten machen hungrige Gäste glücklich: Gäste kehren nur ein, wenn ihre Strecke höchstens ca. 150 m vorbeiführt. Ab Mittag suchen hungrige Gäste den Weg zur nächsten Hütte. Wo ein freier Tisch fehlt, zeigt <b>Ansicht → Gastronomie</b>; beim Platzieren siehst du sofort, welche Strecken eine Hütte versorgt. Ein Tisch fasst eine Gästegruppe. Gebäude kannst du frei drehen und später versetzen.</li>
<li>🗺️ <b>Land</b>: Kaufe angrenzende Grundstücke, um dein Gebiet zu vergrößern. Jedes weitere Grundstück wird teurer.</li>
<li>💶 <b>Großes Gebiet, große Kosten</b>: Jeder Lift braucht Personal, Gastro, Hotels und Verleih haben Wareneinsatz, und am Saisonende fällt auf hohe Gewinne <b>Gewinnsteuer</b> an (Investitionen mindern sie). Ältere Anlagen verschleißen – eine <b>Generalrevision</b> macht sie wieder wie neu.</li>
<li>❄️ <b>Technik</b>: Schneekanonen beschneien bei Frost, Pistenraupen glätten Buckel, und mit Flutlicht gibt es Nachtskilauf.</li>
<li>☀️ Nach der Wintersaison folgt der <b>Bergsommer</b> mit Wanderern, Mountainbikern und Familien.</li>
<li>👆 Tippe Gäste an und lies ihre Gedanken. Unter ☰ → Übersicht siehst du, was Gäste anlockt und was sie stört.</li>
<li>🗺️ <b>Echte Gebiete</b> wie Ischgl oder der Arlberg haben echtes Gelände, Wald und die Häuser der Orte. Mit <b>Zubringerliften</b> stehen die Talbahnen schon; Kabinen- und Pendelbahnen bringen Gäste auch wieder ins Tal.</li>
</ul>
<p class="muted small">Echte Gebiete: Gelände aus AWS Terrain Tiles (u. a. SRTM, Copernicus DEM), Karte © OpenStreetMap-Mitwirkende (ODbL). Felsen (DGM1), Hausformen (LoD2, DOM1) und Dachfarben (DOP20), Beläge und Gärten der Orte (ALKIS, DOM1, DOP20) im Donautal: LGL, www.lgl-bw.de, dl-de/by-2-0 (bearbeitet).</p>`;
