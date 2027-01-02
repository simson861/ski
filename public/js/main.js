'use strict';
// Start, Spielschleife, Speichern, PWA

const GAME_VERSION = '3.38.0';
// längste Standzeit des Ladebalkens beim Vorbauen der Modelle (Millisekunden); der Rest entsteht im Leerlauf
const PRE_MAX = 8000;
// Auto-Grafik (Game.autoQuality): erst nach UP_WAIT Sekunden ruckelfreiem Lauf eine Stufe hinauf; misslingt der Versuch, der
// nächste erst nach RETRY_DAYS Tagen (Stufe und Termin liegen in AUTOQ_KEY, die nächste Sitzung beginnt gleich damit).
// HITCH: so viele der längsten Bilder je Sekunde zählen nicht (einzelne Hänger beim Bauen oder Tageswechsel).
// HZ_AGE: so lange (ms) gilt der gemessene Bildschirmtakt, bevor eine niedrige Bildrate neu geprüft wird
// MIN_FPS/MIN_WAIT: „Minimal“ sieht deutlich gröber aus, darum erst, wenn die Bildrate so viele Sekunden am Stück unter
// diesem Anteil der Bezugsrate liegt (bei 60 Hz: unter 40 Bilder)
const AUTOQ_KEY = 'gipfelglueck-autoq', AUTOQ = { UP_WAIT: 120, RETRY_DAYS: 3, HITCH: 3, HZ_AGE: 30000, MIN_FPS: 0.66, MIN_WAIT: 90 };
// Grafik LOSS_N-mal innerhalb von LOSS_MS verloren und jedes Mal zurückbekommen: Der Grafikspeicher ist voll, und three.js
// lädt immer wieder alles hinein. Nur ein Neuladen der Seite gibt ihn wirklich frei; höchstens einmal je LOSS_PAUSE
const LOSS_N = 3, LOSS_MS = 300000, LOSS_PAUSE = 600000;

const Game = {
  G: null, demo: false, installEvt: null, slot: 1, fresh: null,
  // true, solange die Ladeanzeige des Seitenaufrufs steht: Sie ist schon im HTML sichtbar (app.html), weil bis zum
  // ersten Bild des Startbildschirms sonst sekundenlang eine leere Seite stünde (Vorführberg aufbauen, Shader übersetzen).
  boot: true,

  init() {
    Sound.init();
    S3.init($('#game'));
    Input.init($('#game'));
    UI.init();
    Track.init(); // Spielauswertung (an/aus bestimmt der Server)
    this.mobile = S3.isMobile(); this.saver = Store.get('gipfelglueck-saver') === '1';
    this.watchCrash(); // vor dem ersten Geländeaufbau
    this.setupStart();
    this.showStart();
    // angemeldet? Spielstand mit dem Server abgleichen (ohne Netz geht es lokal weiter)
    if (!Bench.on) Cloud.init().then((ok) => { if (ok && (!this.G || this.demo) && !$('#start').hidden) this.showStart(); this.showUser(); });
    let last = performance.now();
    // jede Eingabe (auch in Menüs) weckt die Darstellung aus dem Leerlauf
    this.lastInput = last;
    const wake = () => { this.lastInput = performance.now(); };
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'touchstart', 'resize']) window.addEventListener(ev, wake, { passive: true, capture: true });
    this.setupContextLoss($('#game'));
    // Fehler in Simulation oder Oberfläche (auch in Bus-Ereignissen) melden statt das Spiel anzuhalten
    Bus.onError = (e) => this.fail(e, 'Ereignis');
    const frame = (now) => {
      // nächstes Bild zuerst anmelden: Eine Ausnahme unten darf die Schleife nicht beenden. Sonst stehen Bild, Uhr
      // und Kamera für immer still, und keine Taste und kein Knopf zeigt mehr eine Wirkung.
      requestAnimationFrame(frame);
      try { runFrame(now); } catch (e) { last = now; this.fail(e, 'Bildschleife'); }
    };
    const runFrame = (now) => {
      const G = this.G;
      // Grafik verloren: nichts zeichnen und die Zeit anhalten, bis sie zurück ist (oder neu geladen wird). Der Browser meldet
      // den Verlust erst etwas später als Ereignis; ein Bild dazwischen scheitert beim Übersetzen der Shader, darum direkt fragen
      if (this.ctxLost || S3.renderer.getContext().isContextLost()) { last = now; return; }
      // Ladebalken „Modelle werden vorbereitet“: erst ein Bild des neuen Spiels zeichnen (dabei entstehen Shader und
      // Texturen), danach gehört die ganze Zeit dem Vorbauen; Uhr und Simulation stehen so lange.
      if (this.pre && this.pre.drawn) {
        const left = S3.preRun(30);
        last = now; this.lastDraw = now;
        if (left && performance.now() - this.pre.t0 < PRE_MAX) this.loading(true, null, 1 - left / this.pre.n);
        else this.preEnd();
        return;
      }
      // Neues Gebiet: Der Browser übersetzt die Shader nebenher (shader.js). Bis alle fertig sind, wird nichts gezeichnet,
      // die Ladeanzeige bleibt stehen, und die Zeit gehört schon dem Vorbauen der Modelle.
      if (!S3.bereit()) {
        const left = S3.preQ.length ? S3.preRun(30) : 0;
        if (this.pre) { if (this.pre.n) this.loading(true, null, 1 - left / this.pre.n); }
        else if (!this.boot && $('#loading').hidden && performance.now() - S3.warteU.t0 > 400) { this.loading(true, 'Grafik wird vorbereitet …'); this.pre = { n: 0, t0: 0, drawn: false }; }
        last = now; this.lastDraw = now;
        return;
      }
      if (this.rafTick(now)) return; // Bildschirmtakt messen, bei Bedarf dafür kurz nichts zeichnen
      // Bildrate begrenzen (siehe fpsCap): Bilder dazwischen auslassen. Die Schwelle liegt unter dem Abstand der
      // Bildrate, damit ein Bild im Takt des Bildschirms nicht knapp verworfen wird (120 Hz → 60, 90 Hz bleibt 90).
      const cap = this.fpsCap(now);
      if (cap && now - (this.lastDraw || 0) < (cap >= 60 ? 10.5 : 1000 / cap - 6)) return;
      if (cap !== this.capWas) { this.capWas = cap; if (this.aq) this.aq.warm = Math.max(this.aq.warm, 0.5); }
      // Leerlauf (pausiert, Kamera steht, nichts bewegt sich): nur zweimal pro Sekunde zeichnen. Fehlen um die Kamera noch
      // Einzelheiten, entstehen erst sie (S3.baut; die Nachlader laufen nur mit dem Bild, sonst kämen sie in der Pause kaum voran)
      const ruhig = (S3.ruhig = !!G && this.isIdle(G, now)), idle = ruhig && !(now - this.lastInput < 60000 && S3.baut());
      // im Leerlauf den Rest der Vorbau-Liste abarbeiten (im laufenden Spiel nie: ein Modell kann 100 ms und mehr kosten)
      if (idle) { if (S3.preQ.length) S3.preRun(12); else if (!this.demo && now - (this.lastDraw || 0) > 100) Thumbs.vorrat(); }
      if (idle && now - (this.lastDraw || 0) < 500) return;
      if (this.wasIdle && !idle && this.aq) this.aq.warm = 1; // Messfenster nach dem Leerlauf neu beginnen
      this.wasIdle = idle; this.lastDraw = now; this.drew();
      const raw = (now - last) / 1000, dt = Math.min(0.1, raw); last = now;
      // gemessen wird nur ohne Sparbremse: Mit 30 Bildern pro Sekunde sähe jedes Gerät zu langsam aus
      if (G && !this.demo && !this.skipping && !idle && cap !== 30) { this.autoQuality(raw); Track.frame(raw); }
      if (G) {
        if (this.demo) { S3.cam.yaw += dt * 0.03; demoTick(G, dt); }
        else if (this.skipping) this.skipTick();
        else if ($('#modal').hidden) simStep(G, dt);
        Input.tick(dt);
        Ride.tick(dt);
        S3.frame(dt);
        if (this.saver) this.camWatch(now);
        if (!this.demo) { UI.updateHud(); if (!Photo.active && !Ride.active) UI.updateLabels(); }
        if ((this.ambT = (this.ambT || 0) + dt) > 0.25) { this.ambT = 0; Sound.ambient(this.demo ? null : G, S3); Music.update(this.demo ? null : G, S3); }
        // Startbildschirm: je Bild ein Modell vorbauen, dann ist beim Spielstart das meiste schon da
        if (this.demo && !$('#start').hidden && !Bench.on) { if (S3.preQ.length) S3.preRun(0); else if (!this.boot && (S3.lodTick || 0) % 30 === 0) S3.vorabRest(); else if (Thumbs.P) Thumbs.vorrat(); }
        if (this.pre) { this.pre.drawn = true; this.pre.t0 = performance.now(); }
      }
      if (this.boot) this.loading(false); // erstes Bild steht: Ladeanzeige des Seitenaufrufs weg
    };
    requestAnimationFrame(frame);
    this.setupPwa();
    this.resume();
  },

  // ---------- Fehler ----------
  // Unerwartete Ausnahme: in die Konsole, einmal je Meldung an den Server (Container-Log „JS-Fehler …“, höchstens
  // fünf pro Sitzung) und höchstens einmal pro Minute ein Hinweis zum Neuladen. Das Spiel läuft weiter.
  errSeen: new Set(),
  fail(e, where) {
    console.error(where, e);
    const m = String((e && (e.message || e.reason)) || e).slice(0, 300);
    if (!this.errSeen.has(m) && this.errSeen.size < 5) {
      this.errSeen.add(m);
      try {
        fetch('/js-report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
          body: JSON.stringify({ v: GAME_VERSION, where, msg: m, stack: String((e && e.stack) || '').slice(0, 2000) }) }).catch(() => {});
      } catch (err) { /* egal */ }
    }
    const now = Date.now();
    if (where === 'Bildschleife' && now - (this.errToast || 0) > 60000 && typeof UI !== 'undefined' && $('#toasts')) {
      this.errToast = now;
      UI.toast('⚠️ Da ist etwas schiefgelaufen. Falls etwas hängt: <b>hier tippen</b> – das Spiel wird gespeichert und neu geladen.', 'warn', null, 9000);
      const t = $('#toasts .toast');
      if (t) { t.classList.add('link'); t.onclick = () => { try { this.save(); } catch (err) { /* egal */ } location.reload(); }; }
    }
  },

  // ---------- Grafik verloren (WebGL-Kontext) ----------
  // Handys geben den Grafikspeicher mitunter frei (lange im Hintergrund, Speicher knapp). Gibt der Browser ihn
  // zurück, stellt three.js Bild und Texturen selbst wieder her. Kommt er nicht zurück (iOS tut das oft nicht),
  // wird gespeichert und neu geladen – das Spiel öffnet danach denselben Spielstand an derselben Stelle.
  CTX_WAIT: 4000,
  setupContextLoss(canvas) {
    let timer = 0;
    const lost = []; // Zeitpunkte der Verluste, während das Spiel zu sehen war
    const arm = () => {
      clearTimeout(timer);
      // im Hintergrund nicht neu laden: erst warten, bis die App wieder zu sehen ist
      if (this.ctxLost && !document.hidden) timer = setTimeout(() => this.recoverContext(), this.CTX_WAIT);
    };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // sonst gibt der Browser den Kontext nie zurück (three.js tut das auch)
      if (this.ctxLost) return;
      this.ctxLost = true;
      Track.kontext();
      // mitten im Spiel verloren (nicht im Hintergrund oder gleich nach dem Zurückkehren): Der Speicher reicht nicht
      if (!document.hidden && performance.now() - this.shownAt > 10000) S3.setLowMem();
      if (!document.hidden) lost.push(performance.now());
      while (lost.length && performance.now() - lost[0] > LOSS_MS) lost.shift();
      this.save();
      this.loading(true, 'Grafik wird wiederhergestellt …');
      arm();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (!this.ctxLost) return;
      if (lost.length >= LOSS_N && this.lossReload()) { clearTimeout(timer); return; } // lädt gleich neu
      this.ctxLost = false; clearTimeout(timer);
      // alle Shader sind weg: wieder nebeneinander übersetzen lassen, die Ladeanzeige verschwindet mit dem ersten Bild
      S3.warten(); if (!this.pre) this.pre = { n: 0, t0: 0, drawn: false };
      this.lastInput = performance.now(); // gleich neu zeichnen, auch im Leerlauf
    });
    document.addEventListener('visibilitychange', arm);
  },
  // Absturz erkennen (Handy, Tablet): Geht der Speicher aus, beendet iOS die Seite ohne jede Meldung und lädt sie neu.
  // Solange das Spiel zu sehen ist, steht eine Marke im Speicher; beim Schließen oder Wechseln der App verschwindet sie.
  // Ist sie beim Start noch da, startet das Spiel mit sparsamer Grafik.
  shownAt: 0,
  watchCrash() {
    if (!S3.isMobile() || Bench.on) return;
    const KEY = 'gipfelglueck-run', mark = () => { Store.set(KEY, document.hidden ? '0' : '1'); if (!document.hidden) this.shownAt = performance.now(); };
    if (Store.get(KEY) === '1') {
      Track.ev('technik', { art: 'absturz' });
      S3.setLowMem();
      if (!S3.lowMem) { S3.lowMem = S3.autoQ = true; S3.setQuality(S3.defaultQuality(), false, true); }
      UI.toast('📉 Das Spiel wurde zuletzt unerwartet beendet, vermutlich war der Speicher voll. Die Grafik läuft jetzt sparsamer – ändern kannst du das im Menü unter „Grafikqualität“.', 'info', null, 9000);
    }
    mark();
    document.addEventListener('visibilitychange', mark);
    window.addEventListener('pagehide', () => Store.set(KEY, '0'));
    window.addEventListener('pageshow', mark);
  },
  recoverContext() {
    if (!this.ctxLost) return;
    const S = window.sessionStorage;
    let last = 0; try { last = +S.getItem('pg-ctx-reload') || 0; } catch (e) { /* egal */ }
    this.save();
    // eben erst neu geladen und wieder verloren: nicht endlos neu laden, sondern fragen
    if (Date.now() - last < 60000) {
      this.loading(true, 'Die Grafik lässt sich gerade nicht wiederherstellen. Dein Spiel ist gespeichert.');
      const lt = $('#loading .lt');
      if (!lt.querySelector('button')) { lt.appendChild(document.createElement('br')); lt.appendChild(btn('Neu laden', () => this.reloadForContext(), 'primary')); }
      return;
    }
    this.reloadForContext();
  },
  // Grafik immer wieder verloren: speichern (schon beim Verlust geschehen) und neu laden, danach eine Stufe sparsamer.
  // false: vor Kurzem schon versucht, dann lieber weiterspielen als ständig neu laden
  lossReload() {
    const S = window.sessionStorage;
    try {
      if (Date.now() - (+S.getItem('pg-loss-reload') || 0) < LOSS_PAUSE) return false;
      S.setItem('pg-loss-reload', String(Date.now()));
    } catch (e) { return false; }
    S3.setLowMem(!!S3.lowMem || S3.quality === 'niedrig');
    Track.ev('technik', { art: 'neuladen' });
    this.loading(true, 'Der Grafikspeicher ist voll. Dein Spiel ist gespeichert und wird neu geladen …');
    setTimeout(() => this.reloadForContext(), 600); // Hinweis kurz zeigen
    return true;
  },
  reloadForContext() {
    try {
      window.sessionStorage.setItem('pg-ctx-reload', String(Date.now()));
      // unberührtes neues Spiel: nicht wieder öffnen (auf dem Platz liegt noch nichts oder ein alter Stand)
      if (this.G && !this.demo && !this.viewing && !Bench.on && !this.pristine()) window.sessionStorage.setItem('pg-resume', JSON.stringify({ slot: this.slot, cam: { ...S3.cam, follow: null } }));
    } catch (e) { /* egal */ }
    location.reload();
  },
  // nach einem Neuladen wegen verlorener Grafik: denselben Spielstand mit derselben Kamera öffnen
  resume() {
    let r = null;
    try { r = JSON.parse(window.sessionStorage.getItem('pg-resume') || 'null'); window.sessionStorage.removeItem('pg-resume'); } catch (e) { r = null; }
    if (!r || Bench.on || !Slots.data(r.slot)) return;
    this.resumeCam = r.cam;
    this.load(r.slot);
  },

  // Bildrate: Jedes gezeichnete Bild kostet Strom und macht das Handy warm, mehr als nötig bringt nichts.
  // 0 = so oft wie der Bildschirm (Rechner). Handys und Tablets höchstens 60-mal pro Sekunde (viele Bildschirme
  // liefen sonst mit 120), der Startbildschirm 30-mal (der Berg dreht sich langsam hinter der Startkarte).
  // „Akku sparen“ (saver): 30-mal, solange niemand die Kamera bewegt; beim Selbstfahren nie.
  saver: false,
  fpsCap(now) {
    if (Bench.on || this.skipping || !this.G) return 0;
    if (this.demo) return 30;
    if (this.saver && !Ride.active && now - Math.max(this.lastInput, this.camAt || 0) > 1200) return 30;
    return this.mobile ? 60 : 0;
  },
  // bewegt sich die Kamera ohne Eingabe (Trägheit, Gast verfolgen, Kameraflug)? Dann bremst „Akku sparen“ nicht
  camWatch(now) {
    const c = S3.cam, k = this.camK || (this.camK = {});
    let moved = false;
    for (const f of ['x', 'z', 'y', 'dist', 'pitch', 'yaw']) if (!(Math.abs(c[f] - k[f]) <= 1e-3)) { k[f] = c[f]; moved = true; }
    if (moved) this.camAt = now;
  },
  setSaver(on) { this.saver = !!on; Store.set('gipfelglueck-saver', on ? '1' : '0'); },

  // Leerlauf: Spiel pausiert (oder Fenster offen), keine Eingabe seit gut einer Sekunde, Kamera steht,
  // keine Partikel, kein Niederschlag – dann ändert sich das Bild nicht und muss nicht jedes Mal neu gezeichnet werden
  isIdle(G, now) {
    if (this.demo || this.skipping || Bench.on || Photo.active || Ride.active || document.hidden) return false;
    if (G.speed > 0 && $('#modal').hidden) return false;
    if (now - this.lastInput < 1200) return false;
    const c = S3.cam, snap = [c.x, c.z, c.y, c.dist, c.pitch, c.yaw], prev = this.camSnap;
    this.camSnap = snap;
    if (!prev || c.follow || snap.some((v, i) => Math.abs(v - prev[i]) > 1e-3)) return false;
    if (S3.pSoft.list.length || S3.pGlow.list.length || S3.flakes.visible) return false;
    return true;
  },

  // Takt des Bildschirms: Im Stromsparmodus zeichnen iPhones nur 30-mal pro Sekunde, egal wie leicht das Bild ist. Das ist
  // kein Ruckeln, und eine niedrigere Stufe hülfe nicht. Gemessen wird der Abstand zweier Aufrufe der Bildschleife, wenn
  // im ersten nichts gezeichnet wurde (Leerlauf, 120-Hz-Bildschirme); reicht das nicht, lässt probeHz() vier Bilder aus.
  // true = dieses Bild auslassen
  hz: { v: 0, at: -1e9, s: [], prev: 0, skip: false, probe: 0 },
  rafTick(now) {
    const H = this.hz, iv = now - H.prev;
    if (H.skip && iv > 2 && iv < 40) { // länger: kein Takt, das Gerät rechnet noch am vorigen Bild
      H.s.push(iv);
      if (H.s.length >= 3) { H.v = 1000 / Math.min(...H.s); H.at = now; H.s = []; }
    }
    H.prev = now; H.skip = true;
    if (H.probe > 0) { H.probe--; return true; }
    return false;
  },
  drew() { this.hz.skip = false; },
  probeHz() { const H = this.hz; H.s = []; H.probe = 4; H.at = performance.now(); }, // at auch ohne Ergebnis: sonst mäße es endlos statt herunterzuschalten

  // Auto-Grafik: erst die Pixeldichte stufenlos (1,0 … Grenze der Stufe) an die Bildrate anpassen, reicht das nicht, eine
  // Stufe herunter (nie über die Voreinstellung des Geräts). Jeder Wechsel baut Bäume und Schatten neu auf und fällt auf,
  // darum ruhig: heruntergestuft wird nur bei dauerhaft niedriger Bildrate, hinauf höchstens einmal je Sitzung, und das
  // Gerät merkt sich seine Stufe. Gemessen wird in Fenstern von einer Sekunde.
  autoQuality(raw) {
    if (!S3.autoQ || raw > 0.25 || document.hidden) return;
    const A = this.aq || (this.aq = { t: 0, f: [], warm: 4, good: 0, bad: 0, low: 0, ceil: 9, ceilT: 0, ceilW: 30, tried: false, top: S3.defaultQuality() });
    if (A.warm > 0) { A.warm -= raw; A.t = 0; A.f = []; return; }
    A.t += raw; A.f.push(raw);
    if (A.t < 1) return;
    // Bildrate ohne die längsten Bilder des Fensters
    const win = A.t, f = A.f.sort((a, b) => a - b), n = Math.max(1, f.length - Math.min(AUTOQ.HITCH, f.length >> 2));
    let sum = 0; for (let k = 0; k < n; k++) sum += f[k];
    const fps = n / sum, H = this.hz; A.t = 0; A.f = [];
    // Bezugsrate: 60, bei gedrosselten Bildschirmen deren Takt. Nie die erreichte Bildrate: Sonst gälte ein zu schwaches
    // Gerät nach einer Minute als flüssig, käme eine Stufe höher und fiele gleich wieder herunter.
    if (H.v && fps > H.v * 1.15) H.v = 0; // Stromsparmodus wieder aus
    const ref = H.v ? clamp(H.v, 24, 60) : 60;
    if (A.ceilT > 0) A.ceilT -= win; else A.ceil = 9;
    const order = Object.keys(QUAL), i = order.indexOf(S3.quality), dpr = S3.dprCur;
    A.low = fps < ref * AUTOQ.MIN_FPS ? A.low + win : 0;
    if (fps < ref * 0.85) {
      A.good = 0;
      if (++A.bad < 2 || (dpr <= 1.01 && !i)) return;
      // rund 30 Bilder: erst nachsehen, ob der Bildschirm überhaupt mehr zeigt
      if (fps > 27 && fps < 33 && performance.now() - H.at > AUTOQ.HZ_AGE) { this.probeHz(); A.bad = 1; A.warm = 0.3; return; }
      if (dpr > 1.01) {
        // Pixelzahl wächst mit dpr² – grob so weit senken, dass die Bildrate wieder passt; jeder Rückfall verdoppelt die
        // Wartezeit, bis die höhere Pixeldichte wieder versucht wird
        S3.setDpr(dpr * clamp(Math.sqrt(fps / ref), 0.8, 0.94));
        A.ceil = dpr - 0.06; A.ceilT = A.ceilW; A.ceilW = Math.min(A.ceilW * 2, 600); A.warm = 0.5; A.bad = 1;
      } else if (A.bad >= 5 && (i > 1 || A.low >= AUTOQ.MIN_WAIT)) {
        S3.setQuality(order[i - 1], false, true); S3.setDpr(1);
        A.bad = A.low = 0; A.warm = 3;
        // nach einem misslungenen Versuch erst in ein paar Tagen wieder
        Store.set(AUTOQ_KEY, JSON.stringify({ q: order[i - 1], next: A.tried ? Date.now() + AUTOQ.RETRY_DAYS * 864e5 : 0 }));
        UI.toast('Grafik automatisch auf „' + QUAL[order[i - 1]].name + '“ gestellt, damit es flüssig läuft.', 'info');
      }
    } else if (fps > ref * 0.95) {
      A.bad = 0; A.good += win;
      if (dpr < S3.maxDpr() - 0.01) {
        if (dpr < A.ceil - 0.01 && A.good >= 3) { S3.setDpr(Math.min(dpr + 0.125, A.ceil)); A.good = 0; A.warm = 0.5; }
      } else if (i < order.indexOf(A.top) && A.good >= AUTOQ.UP_WAIT && !A.tried && Date.now() >= this.autoPin().next) {
        S3.setQuality(order[i + 1], false, true); S3.setDpr(1);
        A.good = 0; A.warm = 3; A.tried = true;
        Store.set(AUTOQ_KEY, JSON.stringify({ q: order[i + 1], next: 0 }));
      }
    } else { A.good = 0; A.bad = 0; } // dazwischen: nichts ändern (Hysterese)
  },
  // gemerkte Stufe der Auto-Grafik { q, next: frühester neuer Versuch nach oben }
  autoPin() {
    try { const p = JSON.parse(Store.get(AUTOQ_KEY) || 'null'); if (p && QUAL[p.q]) return { q: p.q, next: +p.next || 0 }; } catch (e) { /* egal */ }
    return { q: null, next: 0 };
  },
  // Startstufe der Auto-Grafik: Voreinstellung des Geräts oder die niedrigere Stufe, auf der es zuletzt flüssig lief
  autoStart() {
    const top = S3.defaultQuality(), p = this.autoPin().q, order = Object.keys(QUAL);
    return !Bench.on && p && order.indexOf(p) < order.indexOf(top) ? p : top;
  },

  setupStart() {
    $('#s-new').onclick = () => this.pickArea('karriere');
    $('#s-sandbox').onclick = () => this.pickArea('sandbox');
    $('#s-back').onclick = () => { $('#s-area').hidden = true; $('#s-main').hidden = false; };
    $('#s-cont').onclick = () => this.load(Slots.latest());
    $('#s-slots').onclick = () => UI.slotDlg({ title: 'Spielstände', text: 'Bis zu ' + Slots.MAX + ' Spielstände – wähle einen zum Weiterspielen.', pick: 'manage' }).then(() => this.showStart());
    $('#s-help').onclick = () => { const h = $('#s-helpbox'); h.hidden = !h.hidden; };
    $('#s-helpbox').innerHTML = HELP_HTML;
    $('#s-install').onclick = () => this.install();
    $('#s-import').onclick = () => SaveFile.import();
    $('#s-fame').onclick = () => News.fame();
    $('#s-guestbook').onclick = () => News.guestbook();
    $('#s-admin').onclick = () => Admin.open();
    $('#s-land').onclick = () => Land.open();
    $('#s-news').onclick = () => News.show();
    const snd = () => { $('#s-sound').textContent = Sound.on ? '🔊 Ton an' : '🔇 Ton aus'; };
    $('#s-sound').onclick = () => { Sound.toggle(); snd(); UI.updateSoundBtn(); };
    snd();
  },
  // Gebietsauswahl: echte Skigebiete. Der Fantasieberg (map = null) steht seit 3.38.0 nicht mehr zur Wahl; Spielstände darauf laufen weiter,
  // und Startbildschirm und Benchmark nutzen ihn
  async pickArea(mode) {
    $('#s-main').hidden = true; $('#s-area').hidden = false;
    const land = mode === 'land', so = $('#s-season'); // Landschaft prüfen (land.js): statt der Zubringer wählt man die Jahreszeit
    so.hidden = !land; so.innerHTML = ''; if (land) so.appendChild(Land.tabs());
    $('#s-area-title').textContent = land ? 'Landschaft prüfen – Gebiet wählen' : mode === 'sandbox' ? 'Freies Bauen – Gebiet wählen' : 'Karriere – Gebiet wählen';
    const list = $('#s-area-list');
    list.innerHTML = '<p class="muted small">Gebiete werden geladen …</p>';
    const maps = await Maps.list();
    const km = (m) => String(Math.round(m / 100) / 10).replace('.', ',');
    const items = maps.map((m) => ({ id: m.id, icon: m.hmax > 2000 ? '🗻' : '🌲', name: m.name, sub: m.sub, meta: fmtNum(m.hmin) + '–' + fmtNum(m.hmax) + ' m · ' + km(m.world) + ' × ' + km(m.world) + ' km · echte Karte' }));
    list.innerHTML = '';
    for (const it of items) {
      const b = el('button', 'area');
      b.innerHTML = '<span class="ai">' + it.icon + '</span><span class="at"><b>' + escapeHtml(it.name) + '</b><small>' + escapeHtml(it.sub) + '</small><span class="meta">' + escapeHtml(it.meta) + '</span></span>';
      b.onclick = async () => {
        if (land) { Land.start(it.id, it.name); return; }
        // neuer Spielstand: erster freier Platz, sonst fragen, welcher überschrieben wird
        const n = await Slots.forNew();
        if (!n) return;
        this.start(mode, it.id, $('#s-feeders').checked, n);
      };
      list.appendChild(b);
    }
    if (!maps.length) list.insertAdjacentHTML('beforeend', '<p class="muted small">Die Gebiete sind gerade nicht erreichbar. Bist du online?</p>');
    $('#s-feed-row').hidden = land || !maps.length;
  },
  // frac (0…1): Fortschrittsbalken unter dem Text; ohne Angabe nur der Kreisel
  loading(on, text, frac) {
    if (this.boot) { this.boot = false; $('#loading').classList.remove('boot'); }
    $('#loading').hidden = !on;
    if (text) $('#loading .lt').textContent = text;
    const bar = $('#loading .bar');
    bar.hidden = !on || frac === undefined;
    if (frac !== undefined) bar.firstElementChild.style.width = Math.round(clamp(frac, 0, 1) * 100) + '%';
  },
  // Modelle vorbauen, die der Spieler gleich brauchen könnte (S3.preFill): unter einem Ladebalken, der höchstens
  // PRE_MAX Millisekunden steht. Was dann noch fehlt, entsteht im Leerlauf (siehe Bildschleife). Beim Ansehen
  // fremder Gebiete wird nichts gebaut, im Benchmark soll nichts die Messung stören.
  // done: was nach dem Balken kommt (Begrüßung, Einführung) – sonst liefen deren Hinweise ungesehen unter dem Balken ab
  preBegin(done) {
    const n = this.viewing || Bench.on ? 0 : S3.preFill(this.G);
    if (!n) S3.preQ = [];
    if (Bench.on) { this.loading(false); if (done) done(); return; }
    this.pre = { n, t0: 0, drawn: false, done }; // die Anzeige bleibt auch ohne Vorbauen bis zum ersten Bild (S3.bereit)
    this.loading(true, n ? 'Modelle werden vorbereitet …' : 'Grafik wird vorbereitet …', n ? 0 : undefined);
  },
  preEnd() {
    const w = this.pre;
    this.pre = null; this.loading(false); this.lastInput = performance.now();
    if (this.aq) this.aq.warm = Math.max(this.aq.warm, 2); // Auto-Grafik: das Vorbauen nicht als schwache Bildrate werten
    if (w && w.done) w.done();
  },
  showUser() {
    const u = Cloud.user, el2 = $('#s-user');
    if (!el2) return;
    el2.hidden = !u;
    if (u) el2.innerHTML = '☁️ ' + escapeHtml(u.nickname || u.name || u.email) + ' · <a href="/logout" id="s-logout">Abmelden</a>';
    const lo = $('#s-logout'); if (lo) lo.onclick = (e) => { e.preventDefault(); Cloud.logout(); };
  },
  showStart() {
    if (this.viewing) { this.viewing = null; this.viewUi(); }
    const latest = Slots.latest(), has = latest > 0, used = Slots.used().length;
    $('#s-cont').hidden = !has;
    if (has) $('#s-cont').innerHTML = 'Weiterspielen <small>' + escapeHtml((Slots.info(latest) || {}).name || '') + '</small>';
    $('#s-slots').hidden = !used;
    $('#s-slots').textContent = '📂 Spielstände (' + used + '/' + Slots.MAX + ')';
    $('#s-nostore').hidden = Store.ok();
    $('#s-old').hidden = !Store.get('gipfelglueck-save-v1') || has;
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    $('#s-install').hidden = standalone || location.protocol === 'file:';
    $('#s-admin').hidden = $('#s-land').hidden = !(Cloud.user && Cloud.user.admin);
    $('#s-guestbook').hidden = !Cloud.user; // nur angemeldet
    // Knopfraster: bei ungerader Zahl sichtbarer Knöpfe nimmt der letzte die ganze Breite
    const vis = [...document.querySelectorAll('.s-grid .btn')].filter((b) => !b.hidden);
    vis.forEach((b, i) => b.classList.toggle('wide', vis.length % 2 === 1 && i === vis.length - 1));
    News.badge();
    $('#start').hidden = false;
    for (const id of ['#toolbar', '#hud', '#hint', '#tray', '#tut', '#b-compass', '#b-tilt']) $(id).hidden = true;
    UI.closeSheet();
    for (const [, l] of UI.labels) l.remove(); UI.labels.clear();
    $('#s-area').hidden = true; $('#s-main').hidden = false;
    setWorld(null); // Vorführberg ist immer der fiktive Berg
    if (!this.demoG) {
      const D = newGame('sandbox', 20261207);
      // voll ausgebautes Vorführ-Skigebiet mit Gästen (demo.js); falls dabei etwas schiefgeht, bleibt der leere Berg
      try { buildDemo(D); } catch (e) { console.error('Vorführgebiet', e); D.speed = 0; }
      this.demoG = D;
    }
    this.G = this.demoG; this.demo = true;
    S3.setGame(this.demoG);
    if (!Bench.on) S3.preFill(this.demoG);
    S3.cam.x = 3100; S3.cam.z = 3800; S3.cam.dist = 3000; S3.cam.pitch = 0.2; S3.cam.yaw = -0.25;
  },
  async start(mode, mapId, feeders, slot) {
    this.loading(true, mapId ? 'Karte wird geladen …' : 'Berg wird erschaffen …');
    let map = null;
    if (mapId) {
      S3.vorabKarte(mapId);
      try { map = await Maps.load(mapId); } catch (e) {
        console.error(e); this.loading(false);
        UI.toast('⚠️ Die Karte konnte nicht geladen werden. Bist du online?', 'bad', null, 6000);
        return;
      }
      this.loading(true, map.name + ' wird aufgebaut …');
    }
    setTimeout(() => {
      const G = newGame(mode, 0, { map, feeders });
      G.speed = mode === 'sandbox' ? 1 : 0;
      this.slot = slot || Slots.firstFree() || Slots.cur;
      Track.spiel(G, 'neu');
      this.use(G);
      // noch nicht speichern: erst wenn gebaut wurde (siehe save) – nur Anschauen belegt keinen Platz und
      // überschreibt keinen alten Spielstand
      this.fresh = buildSig(G);
      this.preBegin(() => {
        Tutorial.start(G, true); // im freien Bauen nur die kurze Starthilfe (SANDBOX_STEPS)
        const note = CURMAP && CURMAP.climate && CURMAP.climate.note; if (note) setTimeout(() => UI.toast(escapeHtml(note), 'info', null, 12000), 1200);
      });
    }, 30);
  },
  use(G) {
    this.G = G; this.demo = false;
    S3.setGame(G);
    UI.setGame(G);
    $('#start').hidden = true;
    $('#b-compass').hidden = false; $('#b-tilt').hidden = false;
    S3.cam.x = 3200; S3.cam.z = 4650; S3.cam.dist = S3.W < 600 ? 1500 : 1300; S3.cam.pitch = 0.5; S3.cam.yaw = 0; S3.cam.follow = null;
    if (CURMAP) this.camToMountain(G);
    // Weiterspielen: dort, wo zuletzt gebaut wurde, mit der Blickrichtung von damals (fremde Gebiete von der Übersicht aus)
    const la = G.lastAt;
    if (la && !this.viewing) Object.assign(S3.cam, { x: clamp(la.x, 0, WORLD), z: clamp(la.z, 0, WORLD), dist: la.d, yaw: la.yaw, pitch: la.p });
    if (this.resumeCam) { Object.assign(S3.cam, this.resumeCam); this.resumeCam = null; }
    if (G.tutorial >= 0) Tutorial.start(G);
  },
  // echte Karte: vom Ort aus auf den Berg blicken (Richtung der Zubringer bzw. des höchsten Geländes)
  camToMountain(G) {
    let dx = 0, dz = -1;
    const own = G.lifts.length ? G.lifts : null;
    if (own) { const l = own[0]; dx = l.b.x - l.a.x; dz = l.b.z - l.a.z; }
    else {
      let best = -Infinity;
      for (let a = 0; a < 16; a++) {
        const ca = Math.cos(a / 16 * Math.PI * 2), sa = Math.sin(a / 16 * Math.PI * 2);
        let h = 0; for (const r of [800, 1600, 2400]) h += th(G, clamp(VILLAGE.x + ca * r, 0, WORLD), clamp(VILLAGE.z + sa * r, 0, WORLD));
        if (h > best) { best = h; dx = ca; dz = sa; }
      }
    }
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const c = S3.cam;
    c.x = clamp(VILLAGE.x + dx * 900, 300, WORLD - 300); c.z = clamp(VILLAGE.z + dz * 900, 300, WORLD - 300);
    c.yaw = Math.atan2(dx, -dz); c.dist = S3.W < 600 ? 2600 : 2200; c.pitch = 0.42;
  },
  // neues Spiel, in dem seit dem Start nichts gebaut wurde
  pristine() { return !!(this.fresh && this.G && !this.demo && buildSig(this.G) === this.fresh); },
  save(manual) {
    if (!this.G || this.demo || Bench.on || this.viewing) return; // Benchmark und fremde Skigebiete werden nie gespeichert
    if (this.pristine()) {
      if (manual) UI.toast('Noch nichts gebaut – gespeichert wird ab dem ersten Bauwerk.', 'info');
      return;
    }
    const first = !!this.fresh;
    let ok = false;
    try { ok = Slots.write(this.slot, serialize(this.G), Slots.infoOf(this.G)); } catch (e) { ok = false; }
    // erstes Speichern eines neuen Spiels: ersetzt einen alten Stand dieses Platzes auch auf dem Server
    if (ok) { if (first) { this.fresh = null; Slots.cur = this.slot; } Cloud.queue(this.slot, first); }
    if (manual) UI.toast(ok ? '💾 Gespeichert.' : '⚠️ Speichern ist hier nicht möglich.', ok ? 'good' : 'warn');
  },
  // Spielstand eines Platzes laden (Standard: der zuletzt gespielte)
  load(n) {
    n = n || Slots.latest();
    const s = n && Slots.data(n);
    if (!s) return;
    this.slot = n; Slots.cur = n;
    this.loadString(s);
  },
  // Ansehen-Modus: keine Bauleiste, oben ein Hinweis mit „Zurück“
  viewUi() {
    let bar = $('#viewbar');
    // Ansehen-Modus: Die Zeit läuft im normalen Tempo weiter – ohne Pause, Zeitraffer und Vorspulen
    document.body.classList.toggle('viewing', !!this.viewing);
    document.body.classList.toggle('land', !!(this.viewing && this.viewing.land));
    if (!this.viewing) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = el('div', '', ''); bar.id = 'viewbar';
      document.body.appendChild(bar);
    }
    if (this.viewing.land) { Land.bar(bar); bar.hidden = false; $('#toolbar').hidden = true; return; }
    bar.innerHTML = '<span>👀 Skigebiet von <b>' + escapeHtml(this.viewing.name) + '</b> · ' + escapeHtml(Slots.mapName(this.G && this.G.map)) + ' <small>– nur ansehen</small></span>';
    bar.appendChild(btn('Zurück', () => this.endView(), 'primary'));
    bar.hidden = false;
    $('#toolbar').hidden = true;
  },
  endView() { const adm = this.viewing && this.viewing.admin, land = this.viewing && this.viewing.land; this.viewing = null; this.viewUi(); UI.cancelTool(); UI.closeSheet(); this.showStart(); Land.stufeZurueck(); if (adm) Admin.open(); if (land) Land.open(); },
  // während des Spiels zu einem anderen Spielstand wechseln: aktuellen vorher speichern
  switchSlot(n) {
    if (this.G && !this.demo) this.save();
    UI.cancelTool(); UI.closeSheet();
    this.load(n);
  },
  // view: fremdes Skigebiet ansehen ({ name, map }) – läuft, wird aber nie gespeichert
  async loadString(s, view) {
    this.fresh = null; // geladener Stand ist kein neues Spiel mehr
    $('#start').hidden = true;
    this.loading(true, view ? 'Skigebiet von ' + view.name + ' wird geladen …' : 'Spielstand wird geladen …');
    const mapId = saveMapId(s);
    if (mapId) {
      S3.vorabKarte(mapId);
      try { await Maps.load(mapId); } catch (e) {
        console.error(e); this.loading(false); this.showStart();
        UI.toast('⚠️ Die Karte dieses Spielstands konnte nicht geladen werden. Bist du online?', 'bad', null, 7000);
        return;
      }
    }
    setTimeout(() => {
      try {
        const G = deserialize(s);
        G.speed = 0;
        this.viewing = view || null;
        if (view) { G.tutorial = -1; G.speed = 1; }
        if (!view) Track.spiel(G, 'geladen');
        this.use(G);
        this.viewUi();
        this.preBegin(() => {
          if (view) UI.toast('👀 Du siehst dir das Skigebiet von <b>' + escapeHtml(view.name) + '</b> an. Schau dich um, tippe Pisten, Lifte und Gäste an – gespeichert wird hier nichts.', 'info', null, 8000);
          else UI.toast('Willkommen zurück! ' + (G.season === 'winter' ? 'Winter' : 'Sommer') + ' ' + G.year + ', Tag ' + (G.day + 1) + '. Drücke ▶ zum Weiterspielen.', 'good');
          if (G.priceNote && !view) UI.toast(G.priceNote, 'info', null, 15000);
        });
      } catch (e) {
        console.error(e);
        UI.toast('⚠️ Der Spielstand konnte nicht geladen werden.', 'bad');
        this.loading(false);
      }
    }, 30);
  },

  // ---------- Vorspulen ----------
  skipDay() {
    const G = this.G;
    if (!G || this.demo || this.viewing || this.skipping || !$('#modal').hidden) return;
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
      let reloaded = false;
      const reload = () => { if (reloaded) return; reloaded = true; location.reload(); };
      // ein einziger Hinweis „Neue Version“ (tippen: fn)
      const updateToast = (fn) => {
        let t = document.querySelector('.toast.update');
        if (!t) { t = el('div', 'toast good link update', ''); $('#toasts').prepend(t); }
        t.innerHTML = '✨ Neue Version verfügbar – <b>tippen zum Aktualisieren</b>';
        t.onclick = () => { t.innerHTML = '⏳ Wird aktualisiert …'; fn(); };
      };
      // neue Version aktivieren und neu laden. Auf iOS (installierte App) kommt „controllerchange“ nicht immer –
      // deshalb auch auf den Zustand des neuen Workers achten und nach kurzer Zeit auf jeden Fall neu laden.
      const activate = (w) => {
        if (this.G && !this.demo) this.save();
        try { window.sessionStorage.setItem('pg-sw-activate', String(Date.now())); } catch (e) { /* egal */ }
        w.addEventListener('statechange', () => { if (w.state === 'activated') reload(); });
        w.postMessage('skipWaiting');
        setTimeout(reload, 2500);
      };
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        const ask = (w) => {
          if (!navigator.serviceWorker.controller) return; // allererste Installation: nichts zu tun
          // auf dem Startbildschirm (kein laufendes Spiel) gleich aktualisieren – außer wir haben es eben erst versucht
          let last = 0; try { last = +window.sessionStorage.getItem('pg-sw-activate') || 0; } catch (e) { /* egal */ }
          if ((!this.G || this.demo) && Date.now() - last > 60000) { activate(w); return; }
          updateToast(() => activate(w));
        };
        if (reg.waiting) ask(reg.waiting);
        reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') ask(w); }); });
        // regelmäßig und beim Zurückkehren in die App nach einer neuen Version sehen (iOS prüft beim Fortsetzen nicht selbst)
        const check = () => reg.update().catch(() => {});
        setInterval(check, 30 * 60 * 1000);
        let lastCheck = Date.now();
        document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastCheck > 60000) { lastCheck = Date.now(); check(); } });
      }).catch(() => {});
      // die neue Version hat übernommen: auf dem Startbildschirm gleich neu laden, im Spiel speichern und anbieten
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;
        if (!this.G || this.demo) { reload(); return; }
        this.save();
        updateToast(reload);
      });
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

// Ausnahmen außerhalb der Bildschleife (Klicks, Zeitgeber, Versprechen) ebenfalls melden
window.addEventListener('error', (e) => { if (e.error || e.message) Game.fail(e.error || e.message, 'Fenster'); });
window.addEventListener('unhandledrejection', (e) => Game.fail(e.reason, 'Versprechen'));

window.addEventListener('DOMContentLoaded', () => {
  if (!window.THREE) { document.body.innerHTML = '<p style="padding:20px">Die 3D-Grafik konnte nicht geladen werden.</p>'; return; }
  const test = document.createElement('canvas');
  if (!(test.getContext('webgl2') || test.getContext('webgl'))) { $('#start .start-card').insertAdjacentHTML('beforeend', '<p class="warnt">⚠️ Dein Gerät unterstützt kein WebGL – das Spiel kann hier nicht laufen.</p>'); $('#start').hidden = false; $('#loading').hidden = true; return; }
  // Erst ein Bild zeichnen lassen (die Ladeanzeige aus dem HTML), dann aufbauen: Game.init läuft am Stück und hielte
  // sonst womöglich schon das erste Zeichnen auf. Der Zeitgeber fängt Tabs im Hintergrund ab (dort kommt kein Bild).
  // Sprüche der Ladeanzeige: jedes Mal mit einem anderen beginnen (den Wechsel selbst macht das CSS)
  const says = $('#loading .says');
  if (says) says.style.setProperty('--k', Math.floor(Math.random() * says.children.length));
  let went = false;
  const go = () => {
    if (went) return;
    went = true;
    try { Game.init(); } catch (e) {
      $('#loading').classList.remove('boot');
      $('#loading .lt').textContent = 'Das Spiel konnte nicht gestartet werden. Bitte lade die Seite neu.';
      for (const c of ['.spin', '.bar']) $('#loading ' + c).hidden = true;
      throw e;
    }
    window.SKI = { Game, S3, UI, get G() { return Game.G; } };
    if (Bench.on) Bench.run();
  };
  requestAnimationFrame(() => setTimeout(go, 0));
  setTimeout(go, 300);
});
