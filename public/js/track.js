'use strict';
// Spielauswertung: kleine, pseudonyme Ereignisse an den Server (POST /api/track), damit sichtbar wird, wie wirklich
// gespielt wird – Baureihenfolge, Ablehnungen, Tutorial, genutzte Funktionen, Tages- und Saisonwerte, Technik.
// Regeln:
// - nie blockieren, nie wiederholen: Pakete werden abgeschickt und vergessen; schlägt eines fehl, ist es weg
// - nur im Arbeitsspeicher, nichts im Browser-Speicher
// - aus beim Benchmark und beim Ansehen fremder Skigebiete; auf dem Startbildschirm (Vorführgebiet) nur start/technik/funktion
// - an/aus bestimmt der Server (Admin-Bereich): Antwortet er mit 410, sammelt Track in dieser Sitzung nichts mehr
// - die Simulation kennt Track nicht: Track hört am Bus mit und wird sonst aus der Oberfläche aufgerufen
// - Fehler hier dürfen nie nach außen dringen (alles in try/catch, ohne Game.fail)
// Neues Ereignis oder neues Feld: auch in TYPES in src/Track.php eintragen (Positivliste und LIESMICH.md).

const TRACK_TYPES = ['start', 'spiel', 'tut', 'bau', 'nein', 'geld', 'ziel', 'event', 'funktion', 'ui', 'tag', 'saison', 'technik', 'werkzeug', 'ende'];

const Track = {
  MAX: 100,      // Ereignisse je Paket
  EVERY: 60,     // Sekunden zwischen zwei Paketen
  LIMIT: 2000,   // Ereignisse je Sitzung, danach nur noch Tag und Saison
  on: true,      // false, sobald der Server 410 antwortet
  buf: [], cnt: {}, n: 0, t0: 0, se: '', cur: null, sec: 0,
  tempo: [0, 0, 0, 0, 0, 0], dayReal: 0, fr: { n: 0, s: 0, at: 0 }, price: null, lastNein: null, lastTut: null, qual: null,
  wz: null, vis: 0, leftAt: -1e9, losses: 0, // laufender Bauversuch, sichtbare Sekunden, zuletzt verlassen, Grafikverluste

  init() {
    try {
      if (Bench.on) { this.on = false; return; }
      this.t0 = performance.now();
      this.fr.at = this.t0;
      this.se = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');
      Bus.on((type, d) => this.onBus(type, d));
      setInterval(() => this.tick(), 1000);
      // beim Verlassen (App in den Hintergrund, Tab zu) gleich schicken – mit keepalive, damit es noch ankommt
      document.addEventListener('visibilitychange', () => { if (document.hidden) { this.leave('hintergrund'); this.flush(true); } });
      window.addEventListener('pagehide', () => { this.leave('zu'); this.flush(true); });
      const w = window.innerWidth, small = Math.min(screen.width, screen.height), mob = S3.isMobile();
      const app = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
      this.qual = S3.quality;
      this.ev('start', { geraet: !mob ? 'rechner' : small >= 600 ? 'tablet' : 'handy', os: this.os(), ram: navigator.deviceMemory, sparen: Store.get('gipfelglueck-saver') === '1', grafik: S3.quality, auto: !!S3.autoQ, app, lowmem: !!S3.lowMem, bild: w < 600 ? 's' : w < 1200 ? 'm' : 'l' });
    } catch (e) { this.on = false; }
  },

  // Betriebssystem grob (iPads melden sich wie ein Mac, siehe S3.isMobile)
  os() {
    const u = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(u) ? 'android' : /Windows/.test(u) ? 'windows' : /CrOS/.test(u) ? 'chromeos'
      : /Macintosh/.test(u) ? 'mac' : /Linux/.test(u) ? 'linux' : 'sonst';
  },
  // Spielzeit „<Jahr><w|s><Tag>“ des offenen Spiels (leer auf dem Startbildschirm)
  zeit(G = Game.G) { return G && !Game.demo ? G.year + (G.season === 'winter' ? 'w' : 's') + (G.day + 1) : ''; },
  allowed(type) {
    if (Bench.on || Game.viewing) return false;
    if (Game.demo || !Game.G) return type === 'start' || type === 'technik' || type === 'funktion' || type === 'ende';
    return true;
  },
  // Daten so aufbereiten, wie der Server sie annimmt: Zahlen (gerundet), Wahrheitswerte, Kennungen [a-z0-9_-], eine Ebene Listen
  clean(d, deep) {
    const ok = (v) => {
      if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : undefined;
      if (typeof v === 'boolean') return v;
      if (typeof v === 'string') return /^[a-z0-9_-]{1,24}$/.test(v) ? v : undefined;
      if (v && typeof v === 'object' && !deep) return this.clean(v, true);
      return undefined;
    };
    if (Array.isArray(d)) return d.map(ok).filter((v) => v !== undefined);
    const o = {};
    for (const k in d || {}) { const v = ok(d[k]); if (v !== undefined && /^[a-z0-9_]{1,24}$/.test(k)) o[k] = v; }
    return deep && !Object.keys(o).length ? undefined : o; // leeres Unterobjekt weglassen (PHP macht daraus sonst eine Liste)
  },
  // ein Ereignis merken
  ev(type, data, zeit) {
    try {
      if (!this.on || !TRACK_TYPES.includes(type) || !this.allowed(type)) return null;
      if (this.n >= this.LIMIT && type !== 'tag' && type !== 'saison' && type !== 'ende') return null;
      this.n++;
      const e = [Math.max(0, Math.round((performance.now() - this.t0) / 1000)), type, zeit ?? this.zeit(), this.clean(data)];
      this.buf.push(e);
      if (this.buf.length >= this.MAX) this.flush();
      // ohne Anmeldung (oder bevor ein Spiel offen war) nicht endlos sammeln
      if (this.buf.length > 3 * this.MAX) this.buf.splice(0, this.buf.length - 3 * this.MAX);
      return e;
    } catch (err) { return null; }
  },
  // nur zählen (Menü-Reiter, Baukategorien, Infoblätter) – geht als ein 'ui'-Ereignis mit dem nächsten Paket
  count(key) {
    try {
      if (!this.on || !this.allowed('ui')) return;
      key = String(key).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 24);
      if (Object.keys(this.cnt).length < 40 || this.cnt[key]) this.cnt[key] = (this.cnt[key] || 0) + 1;
    } catch (e) { /* egal */ }
  },
  // Paket senden; last = Seite wird verlassen (fetch mit keepalive). Erst wenn ein Spiel offen war und jemand angemeldet ist.
  flush(last) {
    try {
      if (!this.on || !this.cur || typeof Cloud === 'undefined' || !Cloud.user) return;
      if (last && this.fr.n >= 60) this.frameReport();
      if (Object.keys(this.cnt).length) { this.buf.push([Math.round((performance.now() - this.t0) / 1000), 'ui', this.zeit(), this.cnt]); this.cnt = {}; }
      while (this.buf.length) this.send(this.buf.splice(0, this.MAX), last);
      this.sec = 0;
    } catch (e) { /* egal */ }
  },
  send(ev, last) {
    const c = this.cur;
    const body = JSON.stringify({ se: this.se, g: c.g, platz: c.platz, modus: c.modus, karte: c.karte, v: GAME_VERSION, ev });
    // Server nimmt höchstens 16 KB: zu große Pakete teilen
    if (body.length > 15500) { if (ev.length > 1) { const h = ev.length >> 1; this.send(ev.slice(0, h), last); this.send(ev.slice(h), last); } return; }
    fetch('/api/track', { method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: !!last, headers: { 'Content-Type': 'application/json', 'X-Pistengaudi': '1' }, body })
      .then((r) => { if (r.status === 410) { this.on = false; this.buf = []; this.cnt = {}; } })
      .catch(() => {});
  },
  // jede Sekunde: Spieltempo mitzählen, alle EVERY Sekunden ein Paket, Ticketpreis nach 5 s Ruhe, Bildzeit alle 10 Minuten
  tick() {
    try {
      if (!this.on) return;
      const G = Game.G, now = performance.now();
      if (!document.hidden) this.vis++;
      this.toolTick(now);
      if (G && !Game.demo && !Game.viewing && !document.hidden) {
        const i = Game.skipping ? 5 : !$('#modal').hidden ? 0 : [0, 1, 2, 4, 8].indexOf(G.speed);
        this.tempo[i < 0 ? 1 : i]++;
        this.dayReal++;
      }
      if (this.price && now - this.price.at > 5000) {
        const p = this.price; this.price = null;
        if (G && G.price !== p.vorher) this.ev('geld', { art: 'preis', preis: G.price, vorher: p.vorher });
      }
      if (this.qual !== null && S3.quality !== this.qual) {
        this.frameReport(this.qual); // Bildzeit gehört noch zur alten Stufe
        this.qual = S3.quality;
        if (S3.autoQ) this.ev('technik', { art: 'grafik', grafik: S3.quality, auto: true }); // von Hand gewählt: 'wahl' (ui.js)
      }
      if (this.fr.n >= 300 && now - this.fr.at > 600000) this.frameReport();
      if (++this.sec >= this.EVERY) this.flush();
    } catch (e) { /* egal */ }
  },
  // Bildzeit (aus der Bildschleife, nur wenn wirklich gezeichnet wird)
  frame(raw) { if (raw < 0.25) { this.fr.n++; this.fr.s += raw; } },
  frameReport(grafik) {
    const f = this.fr;
    if (f.n >= 60) this.ev('technik', { art: 'bildzeit', ms: Math.round(f.s / f.n * 10000) / 10, n: f.n, grafik: grafik || S3.quality });
    this.fr = { n: 0, s: 0, at: performance.now() };
  },

  // Grafik verloren: Wie voll war der Speicher? iOS verrät weder Arbeits- noch Grafikspeicher, deshalb zählt Track selbst,
  // wie viel Geometrie (geomb, MB) und wie viele Texturen gerade auf der Grafikkarte liegen
  kontext() {
    try {
      const I = S3.renderer.info, h = performance.memory, seen = new Set();
      let bytes = 0;
      const add = (a) => { const r = a && a.array; if (r && !seen.has(r)) { seen.add(r); bytes += r.byteLength; } };
      S3.scene.traverse((o) => { const g = o.geometry; if (g) { for (const k in g.attributes) add(g.attributes[k].data || g.attributes[k]); add(g.index); } add(o.instanceMatrix); add(o.instanceColor); });
      this.ev('technik', { art: 'kontext', sichtbar: !document.hidden, nr: ++this.losses, grafik: S3.quality, auto: !!S3.autoQ, dpr: S3.renderer.getPixelRatio(), tex: I.memory.textures, splat: TEX, geo: I.memory.geometries,
        geomb: Math.round(bytes / 1048576), heap: h ? Math.round(h.usedJSHeapSize / 1048576) : undefined, ram: navigator.deviceMemory });
    } catch (e) { this.ev('technik', { art: 'kontext', sichtbar: !document.hidden }); }
  },
  // Seite verlassen oder in den Hintergrund: Womit war der Spieler gerade beschäftigt? Kommt je Sitzung oft mehrmals, das
  // letzte zählt (beim Schließen melden Browser erst „zu“ und dann noch den Hintergrund, auf dem Handy oft nur diesen)
  leave(art) {
    try {
      const now = performance.now();
      if (!this.cur || now - this.leftAt < 2000) return;
      this.leftAt = now;
      const t = UI.tool, s = !$('#sheet').hidden && UI.sheet;
      const [offen, typ] = Game.demo || !Game.G ? ['start'] : Ride.active ? ['fahren'] : Photo.active ? ['foto'] : !$('#modal').hidden ? ['dialog'] : t ? ['werkzeug', t.type || t.kind]
        : s ? ['blatt', s.tab || (s.obj && s.obj.kind) || s.kind] : !$('#tray').hidden ? ['leiste', UI.cat] : ['karte'];
      this.ev('ende', { art, sek: this.vis, offen, typ, fehler: t && this.wz ? this.wz.err : undefined, tut: Game.G && !Game.demo ? Game.G.tutorial : undefined });
      if (art === 'zu') this.toolEnd('verlassen');
    } catch (e) { /* egal */ }
  },

  // ---------- am Bus ----------
  onBus(type, d) {
    try {
      if (!this.on || Game.demo || Game.viewing || !Game.G) return;
      const G = Game.G;
      if (type === 'dayEnd') {
        const T = d.T || {};
        this.ev('tag', {
          gaeste: d.guests, ein: Math.round(d.income), aus: Math.round(d.costs), bau: Math.round(d.build || 0), zufr: d.sat === null ? undefined : Math.round(d.sat),
          geld: isSandbox(G) ? undefined : Math.round(d.money), ruf: G.reputation, wetter: d.weather, besch: (d.cmp || []).slice(0, 2),
          preis: d.s === G.season ? G.price : (G.prices || {})[d.s], quellen: this.nach(T, (k) => (this.EIN.includes(k) ? k : null)), kosten: this.nach(T, (k) => (/^cost[A-Z]/.test(k) ? k.slice(4).toLowerCase() : null)),
          praemien: T.reward ? Math.round(T.reward) : undefined, klagen: this.klagen(d),
          echt: this.dayReal, tempo: this.tempo, event: d.s === G.season && G.activeEvent ? G.activeEvent.id : undefined, unfaelle: T.injured || 0,
        }, d.y + (d.s === 'winter' ? 'w' : 's') + (d.d + 1));
        this.tempo = [0, 0, 0, 0, 0, 0]; this.dayReal = 0;
      } else if (type === 'seasonEnd') {
        const h = G.history[G.history.length - 1], z = h ? h.y + (h.s === 'winter' ? 'w' : 's') + (h.d + 1) : this.zeit();
        const tasks = Array.isArray(d.tasks) ? d.tasks : null;
        this.ev('saison', { ein: Math.round(d.income), aus: Math.round(d.costs + (d.pause || 0)), steuer: Math.round(d.tax || 0), bau: Math.round(d.build || 0), gaeste: d.guests, ruf: d.rating,
          aufgaben: tasks ? tasks.filter((t) => t.ok).length : undefined, von: tasks ? tasks.length : undefined, siegel: (d.seals || []).length }, z);
        for (const id of d.seals || []) this.ev('ziel', { art: 'siegel', id }, z);
        for (const t of tasks || []) this.ev('ziel', { art: 'aufgabe', id: t.id, ok: !!t.ok }, z);
      } else if (type === 'goal') this.ev('ziel', { art: 'ziel', id: d.id });
      else if (type === 'wish') this.ev('ziel', { art: 'wunsch', id: d.id, stand: { new: 'neu', ok: 'erfuellt', fail: 'verpasst' }[d.state] });
      else if (type === 'built') this.bau('fertig', d);
    } catch (e) { /* egal */ }
  },

  // Einnahmen und Kosten des Tages nach Quelle (nur, was nicht null ist)
  EIN: ['tickets', 'night', 'gastro', 'hotel', 'service', 'parking', 'rodel', 'tour', 'loipe', 'schlitten', 'spa', 'zip'],
  nach(T, key) { const o = {}; for (const k in T) { const n = key(k), v = n && Math.round(T[k]); if (v) o[n] = v; } return o; },
  // Beschwerden: Anteil der Gäste in %, die das mindestens einmal gestört hat (ab 1 %)
  klagen(d) { const o = {}; for (const k in d.cmpN || {}) { const v = Math.round(d.cmpN[k] / Math.max(1, d.guests) * 100); if (v) o[k] = Math.min(100, v); } return o; },

  // ---------- Aufrufe aus der Oberfläche ----------
  // neues Spiel oder geladener Spielstand, kurz bevor es angezeigt wird (Game.use): gemeinsame Angaben der Pakete festhalten
  spiel(G, art) {
    try {
      if (!this.on || Bench.on || Game.viewing || !G) return;
      this.flush(); // was noch zum vorigen Spiel gehört
      const karte = String(G.map || 'fantasie');
      this.cur = { g: G.seed | 0, platz: Game.slot || 0, modus: G.mode === 'sandbox' ? 'sandbox' : 'karriere', karte: /^[a-z0-9_-]{1,24}$/.test(karte) ? karte : 'sonst' };
      this.tempo = [0, 0, 0, 0, 0, 0]; this.dayReal = 0; this.lastTut = null;
      // direkt in den Puffer: Das Spiel ist noch nicht offen (Game.demo gilt noch), ev() ließe es sonst nicht durch
      this.n++;
      this.buf.push([Math.round((performance.now() - this.t0) / 1000), 'spiel', G.year + (G.season === 'winter' ? 'w' : 's') + (G.day + 1),
        this.clean({ art, jahr: G.year, saison: G.season, tag: G.day + 1, lifte: G.lifts.filter((l) => !l.feeder).length, wege: G.paths.length, gebaeude: G.buildings.length, tutorial: G.tutorial ?? -1 })]);
    } catch (e) { /* egal */ }
  },
  // gebaut, umgebaut, abgerissen …: o ist Lift, Weg, Gebäude oder { kind: 'parcel' | 'village', type }
  bau(aktion, o, kosten, extra) {
    try {
      const G = Game.G;
      if (!G || !o) return;
      const art = { lift: 'lift', path: 'weg', building: 'gebaeude', village: 'dorf', parcel: 'land' }[o.kind] || 'sonst';
      const d = { aktion, art, typ: o.type, stufe: o.kind === 'building' ? o.level || 1 : o.lv, kosten, tage: aktion === 'fertig' || aktion === 'abriss' ? undefined : o.build ? o.build.days : 0,
        laenge: o.kind === 'path' ? o.len : o.kind === 'lift' && o.g ? o.g.len : undefined, ...(extra || {}) };
      if (!isSandbox(G)) d.geld = G.money;
      if (this.wz && (aktion === 'neu' || aktion === 'umbau' || aktion === 'versetzt')) this.wz.gebaut++;
      this.ev('bau', d);
    } catch (e) { /* egal */ }
  },
  // Dorfprojekt gestartet (Stufe und Kosten aus dem laufenden Projekt)
  dorf(id) {
    try {
      const G = Game.G, V = G.village, lv = V.proj && V.proj.id === id ? V.proj.lv || 1 : villageLevel(G, id);
      const P = lv > 1 ? (VILLAGE_UPGRADES[id] || [])[lv - 2] : VILLAGE_PROJECTS[id];
      this.bau('dorf', { kind: 'village', type: id, lv, build: V.proj && V.proj.id === id ? { days: V.proj.days } : null }, P ? P.cost : undefined);
    } catch (e) { /* egal */ }
  },
  // Ablehnung; gleiche Ablehnung innerhalb von 10 s wird nur hochgezählt
  nein(was, grund, typ) {
    try {
      const now = performance.now(), k = was + '|' + grund + '|' + (typ || ''), L = this.lastNein;
      if (L && L.k === k && now - L.t < 10000) { L.t = now; if (L.e) L.e[3].n = (L.e[3].n || 1) + 1; return; }
      this.lastNein = { k, t: now, e: this.ev('nein', { was, typ, grund, n: 1 }) };
    } catch (e) { /* egal */ }
  },
  // Grund aus dem Meldungstext ableiten (Reihenfolge zählt)
  GRUND: [[/Geld|teuer/i, 'geld'], [/gehört dir|fremdes Gelände|Außerhalb/i, 'land'], [/angrenz|grenzen/i, 'grenze'], [/läuft schon|schon ein|gerade gebaut|geplant/i, 'belegt'],
    [/See|Wasser|Fluss|Brücke/i, 'wasser'], [/steil|Felswand/i, 'steil'], [/gibt es (erst )?ab|Stern|🔒|Voraussetzung/i, 'gesperrt'], [/bergauf|bergab|Gefälle/i, 'gefaelle'],
    [/kurz|lang|mindestens zwei/i, 'laenge'], [/im Tal|Talboden/i, 'tal'], [/Erst wieder|Saison endet|Nur im/i, 'zeit'], [/steht|blockiert|Dorf|Gebäude|Haus|Straße|Bahn|Piste|Platz|Strecke/i, 'platz']],
  grund(text) { const t = String(text || ''); for (const [re, g] of this.GRUND) if (re.test(t)) return g; return 'sonst'; },
  // Bauversuch: vom Auswählen des Werkzeugs bis zum Bauen, Abbrechen oder Wechseln. Die Hinweisleiste meldet bei jeder
  // Änderung, ob der Plan einen Fehler zeigt (auch „zu teuer“); toolTick zählt jede Sekunde mit, wie lange er stehen blieb.
  // Als Ablehnung gilt ein Fehler erst, wenn er eine Sekunde steht (beim Ziehen blitzen viele nur kurz auf).
  WZ: { path: 'weg', lift: 'lift', building: 'gebaeude', zip: 'gebaeude' },
  toolBegin(t) { return (this.wz = { t, was: this.WZ[t.kind], gebaut: 0, sek: 0, fehler: {}, err: null, errAt: 0, told: false }); },
  plan(t) {
    try {
      if (!this.on || !t || !this.WZ[t.kind] || !this.allowed('werkzeug')) return;
      if (this.wz && this.wz.t !== t) this.toolEnd('gewechselt');
      const w = this.wz || this.toolBegin(t), p = t.plan;
      const g = !p ? null : !p.ok ? (p.err ? this.grund(p.err) : null) : Game.G && !canAfford(Game.G, p.cost) ? 'geld' : null;
      if (g !== w.err) { w.err = g; w.errAt = performance.now(); w.told = false; }
    } catch (e) { /* egal */ }
  },
  toolTick(now) {
    const w = this.wz;
    if (!w) return;
    if (UI.tool !== w.t) { this.toolEnd(UI.tool ? 'gewechselt' : 'abbruch'); return; }
    if (document.hidden || !$('#modal').hidden) return;
    w.sek++;
    if (!w.err) return;
    w.fehler[w.err] = (w.fehler[w.err] || 0) + 1;
    if (!w.told && now - w.errAt >= 1000) { w.told = true; this.nein(w.was, w.err, w.t.type); }
  },
  toolEnd(ende) {
    const w = this.wz, t = w && w.t;
    if (!w) return;
    this.wz = null;
    if (!w.sek && !w.gebaut) return; // nur kurz angetippt
    this.ev('werkzeug', { was: w.was, typ: t.type, aktion: t.editOf ? 'umbau' : t.moveOf ? 'versetzt' : 'neu', ende: w.gebaut ? 'gebaut' : ende, gebaut: w.gebaut, sek: w.sek, punkte: t.ctrl ? t.ctrl.length : undefined,
      fehler: w.fehler, zuletzt: w.gebaut ? undefined : w.err });
  },
  // Prämie abgeholt: Ziel, Kapitel, Medaille oder Gästewunsch
  praemie(G, c, geld) {
    try {
      this.ev('ziel', { art: { goal: 'praemie', chapter: 'kapitel', medal: 'medaille', wish: 'wunsch' }[c.k], id: c.k === 'chapter' ? 'k' + c.id : c.id, stufe: c.k === 'medal' ? G.medals[c.id] : undefined,
        stand: c.k === 'wish' ? 'abgeholt' : undefined, geld });
    } catch (e) { /* egal */ }
  },
  // Infoblatt oder Menü geöffnet
  sheet(s) {
    try { this.count(s.kind === 'menu' ? 'reiter_' + s.tab : s.kind === 'obj' ? 'blatt_' + (s.obj && s.obj.kind) : 'blatt_' + s.kind); } catch (e) { /* egal */ }
  },
  // Tutorial-Schritt erreicht (jeder Schritt einmal je Spiel), übersprungen oder fertig
  tut(G, abbruch) {
    try {
      const i = G.tutorial, n = tutSteps(G).length;
      if (i === undefined || i < 0) return;
      const aktion = abbruch ? 'abbruch' : i >= n ? 'fertig' : 'erreicht', k = G.seed + ':' + i + ':' + aktion;
      if (this.lastTut === k) return;
      this.lastTut = k;
      this.ev('tut', { schritt: Math.min(i + 1, n), von: n, aktion });
    } catch (e) { /* egal */ }
  },
  // Kredit/Tilgung sofort, Ticketpreis erst nach 5 s Ruhe (Endwert)
  geld(art, betrag) { try { const G = Game.G; this.ev('geld', { art, betrag, kredit: G.loan, geld: G.money }); } catch (e) { /* egal */ } },
  preis(alt) { try { if (!this.price) this.price = { vorher: alt }; this.price.at = performance.now(); } catch (e) { /* egal */ } },
  // Selbst fahren: Dauer mitschicken
  ride(name, p) {
    try {
      if (name === 'fahren') this.rideAt = performance.now();
      this.ev('funktion', { name, typ: p && p.type, sek: name !== 'fahren' && this.rideAt ? Math.round((performance.now() - this.rideAt) / 1000) : undefined });
      if (name === 'fahren_ende') this.rideAt = 0;
    } catch (e) { /* egal */ }
  },
};
