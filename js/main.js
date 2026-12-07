'use strict';
// Start, Spielschleife, Speichern, PWA

const GAME_VERSION = '1.0.0';

const Game = {
  G: null, demo: false, installEvt: null,

  init() {
    Sound.init();
    View.init($('#game'));
    Input.init($('#game'));
    UI.init();
    this.setupStart();
    this.showStart();
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const G = this.G;
      if (G) {
        if (this.demo) {
          View.cam.x += Math.sin(now / 9000) * 0.25 / View.cam.zoom;
        } else if ($('#modal').hidden) simStep(G, dt);
        View.draw(G, dt);
        if (!this.demo) UI.updateHud();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    this.setupPwa();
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
  },

  showStart() {
    const has = !!Store.get(SAVE_KEY);
    $('#s-cont').hidden = !has;
    $('#s-nostore').hidden = Store.ok();
    $('#start').hidden = false;
    $('#toolbar').hidden = true; $('#hud').hidden = true; $('#hint').hidden = true; $('#tray').hidden = true;
    UI.closeSheet();
    // Hintergrund: Vorschau-Berg
    const D = newGame('sandbox', 20261207);
    D.time = 760; D.speed = 0; D.weather = 'sonne';
    this.G = D; this.demo = true;
    View.setGame(D);
    View.cam.zoom = Math.max(0.3, Math.min(0.6, View.W / 1400));
    View.centerOnTile(22, 22);
    View.cam.y += 60;
  },

  start(mode) {
    const G = newGame(mode);
    G.speed = 1;
    this.use(G);
    this.save();
    UI.toast('🏔️ Willkommen in deinem Skigebiet! Baue zuerst einen <b>Lift, der im Tal startet</b> (vorne beim Dorf), und dann eine <b>Piste</b> zurück ins Tal.', 'good', null, 9000);
    if (mode === 'sandbox') G.speed = 1;
  },
  use(G) {
    this.G = G; this.demo = false;
    View.setGame(G);
    UI.setGame(G);
    $('#start').hidden = true;
    View.cam.zoom = View.W < 600 ? 0.48 : 0.55;
    View.centerOnTile(36, 36);
  },
  save(manual) {
    if (!this.G || this.demo) return;
    let ok = false;
    try { ok = Store.set(SAVE_KEY, serialize(this.G)); } catch (e) { ok = false; }
    if (manual) UI.toast(ok ? '💾 Gespeichert.' : '⚠️ Speichern ist hier nicht möglich.', ok ? 'good' : 'warn');
  },
  load() {
    const s = Store.get(SAVE_KEY);
    if (!s) return;
    try {
      const G = deserialize(s);
      G.speed = 1;
      this.use(G);
      UI.toast('Willkommen zurück! Saison ' + G.season + ', Tag ' + (G.day + 1) + '.', 'good');
    } catch (e) {
      console.error(e);
      UI.toast('⚠️ Der Spielstand konnte nicht geladen werden.', 'bad');
    }
  },

  // ---------- PWA ----------
  setupPwa() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); this.installEvt = e;
      $('#s-install').hidden = false;
    });
    window.addEventListener('appinstalled', () => { this.installEvt = null; $('#s-install').hidden = true; });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        const ask = (w) => {
          if (!navigator.serviceWorker.controller) return;
          const t = el('div', 'toast good link', '✨ Neue Version verfügbar – <b>tippen zum Aktualisieren</b>');
          t.onclick = () => { this.save(); w.postMessage('skipWaiting'); };
          $('#toasts').prepend(t);
        };
        if (reg.waiting) ask(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w && w.addEventListener('statechange', () => { if (w.state === 'installed') ask(w); });
        });
        setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
      }).catch(() => {});
      // nur bei einem Update neu laden, nicht bei der ersten Installation
      const hadController = !!navigator.serviceWorker.controller;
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
    this.installEvt = null; $('#s-install').hidden = true;
  },
};

window.addEventListener('DOMContentLoaded', () => {
  Game.init();
  window.SKI = { Game, View, UI, get G() { return Game.G; } };
});
