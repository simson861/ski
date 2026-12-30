#!/usr/bin/env node
'use strict';
// Regressionstest der Auto-Grafik (Game.autoQuality in main.js) mit simulierten Geräten, ohne Browser.
// Ein Gerät hat einen Bildschirmtakt (Hz) und Kosten je Bild (ms) nach Grafikstufe, Pixeldichte und Zeit; gezeichnet wird
// im Takt des Bildschirms. Geprüft wird, dass die Stufe ruhig bleibt: kein Pendeln, kein Herunterschalten wegen einzelner
// Hänger oder im Stromsparmodus (30 Hz), schwache Geräte landen trotzdem schnell auf „Niedrig“ (sehr schwache auf
// „Minimal“) und starten dort wieder.
// Aufruf: node tools/quality-test.js [Pfad zu einer anderen main.js]   Code 1, wenn eine Prüfung fehlschlägt.

const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = process.argv[2] || path.join(__dirname, '..', 'public', 'js', 'main.js');
const SRC = fs.readFileSync(FILE, 'utf8');
const ORDER = ['minimal', 'niedrig', 'mittel', 'hoch', 'ultra'], DPR = { minimal: 0.75, niedrig: 1, mittel: 1.5, hoch: 2, ultra: 2.5 };

// eine Sitzung: cost(Stufe, Pixeldichte, Sekunde, Zufall) → ms je Bild; store = Speicher des Geräts (bleibt über Sitzungen)
function session(dev, minutes, store, seed, day) {
  let s = seed, now = 1000, el = 0;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const log = [], date = { now: () => day * 864e5 + now };
  const S3 = {
    autoQ: true, quality: 'mittel', dprCur: 1.5, dprN: 0,
    defaultQuality: () => 'mittel', maxDpr() { return Math.min(dev.dpr || 3, DPR[this.quality]); },
    setDpr(v) { const hi = this.maxDpr(), w = Math.max(Math.min(1, hi), Math.min(hi, v)); if (Math.abs(w - this.dprCur) >= 0.01) { this.dprCur = w; this.dprN++; } },
    setQuality(q) { log.push([Math.round(el), q]); this.quality = q; this.dprCur = this.maxDpr(); },
  };
  const ctx = {
    console, Math, JSON, Date: date, S3, QUAL: Object.fromEntries(ORDER.map((q) => [q, { name: q }])), UI: { toast() {} }, Track: { frame() {} },
    Store: { get: (k) => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); } },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)), document: { hidden: false, addEventListener() {} }, window: { addEventListener() {} }, navigator: {},
    performance: { now: () => now }, Bench: { on: false }, Ride: {}, Photo: {},
  };
  vm.createContext(ctx);
  vm.runInContext(SRC + '\n;globalThis.__G = Game;', ctx);
  const G = ctx.__G;
  // Startstufe wie in S3.init
  if (G.autoStart) { S3.quality = G.autoStart(); S3.dprCur = S3.maxDpr(); }
  const start = S3.quality, use = { minimal: 0, niedrig: 0, mittel: 0, hoch: 0, ultra: 0 };
  let last = now, busy = 0; // busy: bis dahin rechnet das Gerät noch am vorigen Bild
  while (el < minutes * 60) {
    const tick = 1000 / (typeof dev.hz === 'function' ? dev.hz(el) : dev.hz);
    now += tick; while (now < busy - 0.5) now += tick; // Bild nicht fertig: nächster Takt
    el = (now - 1000) / 1000;
    if (G.rafTick && G.rafTick(now)) continue;
    if (now - last < 10.5) continue;
    if (G.drew) G.drew(now);
    const raw = (now - last) / 1000; last = now; use[S3.quality] += raw;
    G.autoQuality(raw);
    busy = now + dev.cost(S3.quality, S3.dprCur, el, rnd);
  }
  return { start, end: S3.quality, n: log.length, log, dprN: S3.dprN, use };
}

// Kosten: Grundlast (Prozessor) + Stufe + Pixel, dazu Streuung
const cost = (base, geo, px, jit) => (q, dpr, t, rnd) => base + geo * { minimal: 0.28, niedrig: 0.45, mittel: 1, hoch: 2, ultra: 3 }[q] + px * dpr * dpr + rnd() * jit;
const DEV = {
  stark: { hz: 60, cost: cost(2, 3, 2, 3) },
  strom: { hz: 30, cost: cost(2, 3, 2, 3) },
  wechsel: { hz: (t) => (t > 120 && t < 420 ? 30 : 60), cost: cost(2, 3, 2, 3) }, // Stromsparmodus geht mitten im Spiel an und wieder aus
  haenger: { hz: 60, cost: (q, d, t, r) => cost(2, 3, 2, 3)(q, d, t, r) + (r() < 0.03 ? 70 : 0) }, // einzelne Hänger (Bauen, Tageswechsel)
  grenze: { hz: 60, cost: cost(2, 14, 3, 3) }, // „Mittel“ ruckelt auch bei Pixeldichte 1, „Niedrig“ läuft flüssig
  schwach: { hz: 60, cost: cost(3, 12, 4, 8) }, // auch „Niedrig“ schafft keine 60 Bilder, aber über 40
  sehrschwach: { hz: 60, cost: cost(11, 26, 8, 6) }, // auch auf „Niedrig“ nur rund 30 Bilder
  scharf: { hz: 60, cost: cost(2, 4, 7, 2) }, // nur die volle Pixeldichte ist zu viel
  dreissig: { hz: 60, cost: (q, d, t, r) => ({ minimal: 9, niedrig: 12, mittel: 28 }[q] + r() * 3) }, // genau 30 Bilder, aber weil das Gerät zu langsam ist
  warm: { hz: 60, cost: (q, d, t, r) => cost(3, 7, 2, 3)(q, d, t, r) * (t > 60 && t < 150 ? 1.9 : 1) }, // eine Zeit lang gedrosselt, danach wieder schnell
};
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log((ok ? '✔ ' : '✘ ') + name + ' – ' + info); };
const show = (r) => r.start + (r.log.length ? ' ' + r.log.map(([t, q]) => t + 's→' + q).slice(0, 9).join(' ') + (r.log.length > 9 ? ' … (' + r.log.length + ')' : '') : ' bleibt') + ', Pixeldichte ' + r.dprN + '× geändert';
const run = (d, min, store = {}, seed = 7, day = 20000) => session(DEV[d], min, store, seed, day);

let r = run('stark', 20); check('Starkes Handy bleibt auf „Mittel“', r.n === 0 && r.end === 'mittel' && r.dprN === 0, show(r));
r = run('strom', 20); check('Stromsparmodus (30 Hz) ist kein Ruckeln', r.n === 0 && r.end === 'mittel', show(r));
r = run('wechsel', 20); check('Stromsparmodus mitten im Spiel ändert nichts', r.n === 0 && r.end === 'mittel', show(r));
r = run('haenger', 20); check('Einzelne Hänger schalten nicht herunter', r.n === 0 && r.end === 'mittel', show(r));
r = run('scharf', 20); check('Zu viele Pixel: nur die Pixeldichte sinkt, selten neu versucht', r.n === 0 && r.dprN <= 24, show(r));
r = run('warm', 20); check('Kurz gedrosselt: kommt wieder auf „Mittel“', r.n <= 2 && r.end === 'mittel', show(r));
r = run('dreissig', 10); check('30 Bilder bei 60-Hz-Bildschirm sind Ruckeln', r.end === 'niedrig' && r.log[0][0] <= 30, show(r));
for (const d of ['grenze', 'schwach']) {
  const store = {};
  const a = run(d, 40, store, 7, 20000), b = run(d, 40, store, 8, 20000), c = run(d, 40, store, 9, 20001);
  check('Gerät „' + d + '“: schnell auf „Niedrig“, höchstens ein neuer Versuch', a.end === 'niedrig' && a.log[0][0] <= 30 && a.n <= 3, show(a));
  if (d === 'grenze') check('Gerät „grenze“: der eine Versuch nach oben fand statt und ist gemerkt', a.n === 3 && JSON.parse(store['gipfelglueck-autoq'] || '{}').next > 0, 'gemerkt: ' + store['gipfelglueck-autoq']);
  check('Gerät „' + d + '“: nächste Sitzungen beginnen ruhig auf „Niedrig“', b.start === 'niedrig' && c.start === 'niedrig' && b.n + c.n <= 2, show(b) + ' | ' + show(c));
}
{ // sehr schwaches Handy oder riesiges Gebiet: „Niedrig“ reicht nicht, „Minimal“ schon eher – und dort bleibt es
  const store = {}, a = run('sehrschwach', 40, store, 7, 20000), b = run('sehrschwach', 40, store, 8, 20000);
  check('Gerät „sehrschwach“: landet auf „Minimal“ und pendelt nicht', a.end === 'minimal' && a.log[1] && a.log[1][0] >= 60 && a.log[1][0] <= 150 && a.n <= 4, show(a));
  check('Gerät „sehrschwach“: nächste Sitzung beginnt auf „Minimal“', b.start === 'minimal' && b.n <= 2 && b.end === 'minimal', show(b));
}
// ein inzwischen schnelles Gerät (neues Handy, kleineres Gebiet) darf wieder hinauf
{ const store = {}; run('grenze', 3, store); r = session(DEV.stark, 15, store, 5, 20010); check('Wieder schnell genug: zurück auf „Mittel“', r.end === 'mittel' && r.n <= 1, show(r)); }
console.log(bad ? bad + ' Prüfung(en) fehlgeschlagen.' : 'Alle Prüfungen bestanden.');
process.exit(bad ? 1 : 0);
