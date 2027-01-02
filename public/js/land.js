'use strict';
// Landschaft prüfen (nur für Admins, Knopf auf der Startseite): eine Karte ohne Skigebiet im Sommer oder Winter ansehen.
// Baut auf dem Ansehen-Modus auf (Game.viewing mit land: true): Es wird nichts gebaut und nichts gespeichert. Die Zeit steht,
// es kommen keine Gäste; Jahreszeit, Uhrzeit und Ort wählt man in der Leiste unten.

const Land = {
  season: 'summer', SEED: 20261207, // fester Startwert: bei jedem Aufruf dieselben Bäume und Häuser
  allowed() { return !!(Cloud.user && Cloud.user.admin); },
  open() { if (this.allowed()) Game.pickArea('land'); },
  // Sommer/Winter; auch über der Gebietsauswahl
  tabs(pick) {
    const t = el('div', 'tabs land-tabs');
    for (const [k, n] of [['summer', '☀️ Sommer'], ['winter', '❄️ Winter']]) {
      const b = el('button', this.season === k ? 'on' : '', n); b.type = 'button'; b.setAttribute('aria-pressed', this.season === k);
      b.onclick = () => { if (this.season === k) return; this.season = k; for (const x of t.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } if (pick) pick(k); };
      t.appendChild(b);
    }
    return t;
  },
  async start(mapId, name) {
    if (!this.allowed()) return;
    Game.loading(true, 'Landschaft wird geladen …');
    let map = null;
    if (mapId) {
      S3.vorabKarte(mapId);
      try { map = await Maps.load(mapId); } catch (e) {
        console.error(e); Game.loading(false); UI.toast('⚠️ Die Karte konnte nicht geladen werden. Bist du online?', 'bad', null, 6000); return;
      }
    }
    setTimeout(() => {
      try {
        const G = newGame('sandbox', this.SEED, { map });
        G.tutorial = -1; G.speed = 0; G.time = 690;
        this.weather(G);
        Game.fresh = null; Game.viewing = { land: true, name };
        Game.use(G); Game.viewUi();
        Game.preBegin();
      } catch (e) { Game.loading(false); Game.viewing = null; Game.viewUi(); Game.showStart(); Game.fail(e, 'Landschaft'); }
    }, 30);
  },
  // Mitte der Saison bei Sonne; im Winter liegt überall Schnee, auch in tiefen Lagen
  weather(G) {
    const W = this.season === 'winter';
    G.season = this.season; G.weather = 'sonne'; G.wind = 8; G.newSnow = 0; G.temp = W ? -5 : 20; G.day = Math.floor(seasonDays(G) / 2);
    G.snowBase = W ? 40 : 0; snowTabReset(G);
    if (W) G.snowTab = G.snowTab.map((v) => Math.max(v, 35));
  },
  // Jahreszeit wechseln: dieselbe Landschaft, Kamera und Uhrzeit bleiben
  swap() {
    const G = Game.G; if (!Game.viewing || !Game.viewing.land) return;
    Game.loading(true, this.season === 'winter' ? 'Es schneit …' : 'Der Schnee schmilzt …');
    setTimeout(() => {
      try { this.weather(G); S3.onSeason(); for (const o of S3.objs.values()) o.sig = ''; S3.syncAll(); } catch (e) { Game.fail(e, 'Landschaft'); }
      S3.warten(); Game.preBegin(); Game.lastInput = performance.now(); // die Anzeige verschwindet mit dem ersten Bild
    }, 50);
  },
  // Leiste unten (Game.viewUi)
  bar(bar) {
    const G = Game.G;
    bar.innerHTML = '<span>🏞️ <b>' + escapeHtml(Game.viewing.name) + '</b></span>';
    bar.appendChild(this.tabs(() => this.swap()));
    const P = CURMAP ? (CURMAP.places || []).filter((p) => p.name) : [];
    if (P.length) {
      const s = el('select', 'land-ort'); s.setAttribute('aria-label', 'Ort');
      s.appendChild(new Option('📍 Ort …', ''));
      P.map((p, i) => [p, i]).sort((a, b) => a[0].name.localeCompare(b[0].name, 'de')).forEach(([p, i]) => s.appendChild(new Option(p.name, i)));
      s.onchange = () => { const p = P[s.value]; s.blur(); if (p) { S3.focus(p.x, p.z); Object.assign(S3.cam, { dist: 420, pitch: 0.5 }); Game.lastInput = performance.now(); } };
      bar.appendChild(s);
    }
    const z = el('label', 'land-zeit', '<small>' + fmtTime(G.time) + '</small><input type="range" min="360" max="1320" step="10" aria-label="Uhrzeit">'), r = z.querySelector('input');
    r.value = G.time;
    r.onchange = () => r.blur(); // Tasten steuern danach wieder die Kamera
    r.oninput = () => { G.time = +r.value; z.firstElementChild.textContent = fmtTime(G.time); Game.lastInput = performance.now(); };
    bar.appendChild(z);
    const k = FAHR[Fahrt.art(G)], q = btn(k.icon, () => Fahrt.hier()); q.title = k.name + ' fahren, wo du gerade hinsiehst'; q.setAttribute('aria-label', k.name + ' fahren'); bar.appendChild(q);
    const f = btn('📷', () => Photo.open()); f.title = 'Fotomodus: bis auf Augenhöhe'; f.setAttribute('aria-label', 'Fotomodus'); bar.appendChild(f);
    bar.appendChild(btn('Zurück', () => Game.endView(), 'primary'));
  },
};
