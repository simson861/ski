'use strict';
// Start, Spielschleife, Speichern, PWA

const GAME_VERSION = '2.12.0';

const Game = {
  G: null, demo: false, installEvt: null,

  init() {
    Sound.init();
    S3.init($('#game'));
    Input.init($('#game'));
    UI.init();
    this.setupStart();
    this.showStart();
    let last = performance.now();
    const frame = (now) => {
      const raw = (now - last) / 1000, dt = Math.min(0.1, raw); last = now;
      const G = this.G;
      if (G && !this.demo && !this.skipping) this.autoQuality(raw);
      if (G) {
        if (this.demo) S3.cam.yaw += dt * 0.03;
        else if (this.skipping) this.skipTick();
        else if ($('#modal').hidden) simStep(G, dt);
        S3.frame(dt);
        if (!this.demo) { UI.updateHud(); if (!Photo.active) UI.updateLabels(); }
        if ((this.ambT = (this.ambT || 0) + dt) > 0.25) { this.ambT = 0; Sound.ambient(this.demo ? null : G, S3); }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    this.setupPwa();
  },

  // Automatische Grafikstufe: bei dauerhaft wenig Bildern pro Sekunde eine Stufe herunter
  autoQuality(raw) {
    if (!S3.autoQ || raw > 0.25 || document.hidden) return;
    const A = this.aq || (this.aq = { t: 0, n: 0, warm: 6 });
    if (A.warm > 0) { A.warm -= raw; return; }
    A.t += raw; A.n++;
    if (A.t < 4) return;
    const fps = A.n / A.t; A.t = 0; A.n = 0;
    const order = ['niedrig', 'mittel', 'hoch', 'ultra'], i = order.indexOf(S3.quality);
    if (fps < 27 && i > 0) {
      S3.setQuality(order[i - 1], false, true); A.warm = 5;
      UI.toast('Grafik automatisch auf „' + QUAL[order[i - 1]].name + '“ gestellt, damit es flüssig läuft.', 'info');
    }
  },

  setupStart() {
    $('#s-new').onclick = async () => {
      if (Store.get(SAVE_KEY) && !(await UI.confirmDlg('Neues Spiel?', 'Dein bisheriger Spielstand wird überschrieben.', 'Neu starten'))) return;
      this.start('karriere');
    };
    $('#s-sandbox').onclick = async () => {
      if (Store.get(SAVE_KEY) && !(await UI.confirmDlg('Freies Bauen?', 'Dein bisheriger Spielstand wird überschrieben.', 'Los geht\'s'))) return;
      this.start('sandbox');
    };
    $('#s-cont').onclick = () => this.load();
    $('#s-help').onclick = () => { const h = $('#s-helpbox'); h.hidden = !h.hidden; };
    $('#s-helpbox').innerHTML = HELP_HTML;
    $('#s-install').onclick = () => this.install();
    $('#s-import').onclick = () => SaveFile.import();
  },
  loading(on, text) {
    $('#loading').hidden = !on;
    if (text) $('#loading .lt').textContent = text;
  },
  showStart() {
    const has = !!Store.get(SAVE_KEY);
    $('#s-cont').hidden = !has;
    $('#s-nostore').hidden = Store.ok();
    $('#s-old').hidden = !Store.get('gipfelglueck-save-v1') || has;
    const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    $('#s-install').hidden = standalone || location.protocol === 'file:';
    $('#start').hidden = false;
    for (const id of ['#toolbar', '#hud', '#hint', '#tray', '#tut', '#b-compass']) $(id).hidden = true;
    UI.closeSheet();
    for (const [, l] of UI.labels) l.remove(); UI.labels.clear();
    if (!this.demoG) {
      const D = newGame('sandbox', 20261207);
      D.time = 700; D.speed = 0; D.weather = 'sonne';
      // kleine Vorführung: ein Lift und eine Piste
      const L = planLift(D, 'gondel', { x: 3160, z: 5020 }, { x: 3050, z: 3300 });
      if (L.ok) buildLift(D, L);
      buildNav(D);
      this.demoG = D;
    }
    this.G = this.demoG; this.demo = true;
    S3.setGame(this.demoG);
    S3.cam.x = 3150; S3.cam.z = 3500; S3.cam.dist = 3900; S3.cam.pitch = 0.2; S3.cam.yaw = -0.25;
  },
  start(mode) {
    this.loading(true, 'Berg wird erschaffen …');
    setTimeout(() => {
      const G = newGame(mode);
      G.speed = mode === 'sandbox' ? 1 : 0;
      this.use(G);
      this.save();
      this.loading(false);
      if (mode === 'karriere') Tutorial.start(G);
      else UI.toast('🏗️ Freies Bauen: Das ganze Gebiet gehört dir, Geld spielt keine Rolle.', 'good', null, 7000);
    }, 30);
  },
  use(G) {
    this.G = G; this.demo = false;
    S3.setGame(G);
    UI.setGame(G);
    $('#start').hidden = true;
    $('#b-compass').hidden = false;
    S3.cam.x = 3200; S3.cam.z = 4650; S3.cam.dist = S3.W < 600 ? 1500 : 1300; S3.cam.pitch = 0.5; S3.cam.yaw = 0; S3.cam.follow = null;
    if (G.tutorial >= 0) Tutorial.start(G);
  },
  save(manual) {
    if (!this.G || this.demo) return;
    let ok = false;
    try { ok = Store.set(SAVE_KEY, serialize(this.G)); } catch (e) { ok = false; }
    if (manual) UI.toast(ok ? '💾 Gespeichert.' : '⚠️ Speichern ist hier nicht möglich.', ok ? 'good' : 'warn');
  },
  load() {
    const s = Store.get(SAVE_KEY);
    if (s) this.loadString(s);
  },
  loadString(s) {
    $('#start').hidden = true;
    this.loading(true, 'Spielstand wird geladen …');
    setTimeout(() => {
      try {
        const G = deserialize(s);
        G.speed = 0;
        this.use(G);
        UI.toast('Willkommen zurück! ' + (G.season === 'winter' ? 'Winter' : 'Sommer') + ' ' + G.year + ', Tag ' + (G.day + 1) + '. Drücke ▶ zum Weiterspielen.', 'good');
      } catch (e) {
        console.error(e);
        UI.toast('⚠️ Der Spielstand konnte nicht geladen werden.', 'bad');
      }
      this.loading(false);
    }, 30);
  },

  // ---------- Vorspulen ----------
  skipDay() {
    const G = this.G;
    if (!G || this.demo || this.skipping || !$('#modal').hidden) return;
    this.skipping = { day: G.day, season: G.season, from: G.time };
    UI.cancelTool(); UI.closeSheet();
    $('#skip').hidden = false;
  },
  stopSkip() { this.skipping = null; $('#skip').hidden = true; },
  skipTick() {
    const G = this.G, sk = this.skipping;
    const t0 = performance.now();
    while (performance.now() - t0 < 30) {
      if (G.day !== sk.day || G.season !== sk.season || !$('#modal').hidden) { this.stopSkip(); return; }
      step(G, 0.25);
    }
    const f = clamp((G.time - sk.from) / (DAY_END - sk.from), 0, 1);
    $('#skip .sk-bar i').style.width = Math.round(f * 100) + '%';
    $('#skip .sk-time').textContent = fmtTime(G.time) + ' Uhr · ' + fmtNum(G.today.guests) + ' Gäste';
  },

  // ---------- PWA ----------
  setupPwa() {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installEvt = e; });
    window.addEventListener('appinstalled', () => { this.installEvt = null; $('#s-install').hidden = true; });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        const ask = (w) => {
          if (!navigator.serviceWorker.controller) return;
          const t = el('div', 'toast good link', '✨ Neue Version verfügbar – <b>tippen zum Aktualisieren</b>');
          t.onclick = () => { this.save(); w.postMessage('skipWaiting'); };
          $('#toasts').prepend(t);
        };
        if (reg.waiting) ask(reg.waiting);
        reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') ask(w); }); });
        setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
      }).catch(() => {});
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || !hadController) return; reloaded = true; location.reload(); });
    }
  },
  async install() {
    if (!this.installEvt) {
      UI.toast('📲 Zum Installieren im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen (iPhone: Teilen → Zum Home-Bildschirm).', 'info', null, 8000);
      return;
    }
    this.installEvt.prompt();
    await this.installEvt.userChoice.catch(() => {});
    this.installEvt = null;
  },
};

window.addEventListener('DOMContentLoaded', () => {
  if (!window.THREE) { document.body.innerHTML = '<p style="padding:20px">Die 3D-Grafik konnte nicht geladen werden.</p>'; return; }
  const test = document.createElement('canvas');
  if (!(test.getContext('webgl2') || test.getContext('webgl'))) { $('#start .start-card').insertAdjacentHTML('beforeend', '<p class="warnt">⚠️ Dein Gerät unterstützt kein WebGL – das Spiel kann hier nicht laufen.</p>'); $('#start').hidden = false; return; }
  Game.init();
  window.SKI = { Game, S3, UI, get G() { return Game.G; } };
});
