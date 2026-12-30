'use strict';
// Bericht zur Spielauswertung (Entwicklungswerkzeug, ohne Abhängigkeiten): liest das entpackte ZIP aus dem Admin-Bereich
// („📦 Herunterladen“) und druckt eine kompakte Übersicht – Überblick, neue Spieler, Tutorial-Trichter, Baureihenfolge,
// Abbruchstellen, Ablehnungen und Bauversuche, Funktionen, Wirtschaft (optional neben dem Bot aus economy-sim.js), Ziele,
// Technik, Spielstände und Gästebuch. Angaben, die es erst ab 3.11.0 gibt, stehen nur da, wenn Daten dafür vorliegen.
// Das Format beschreibt LIESMICH.md im ZIP (erzeugt aus TYPES in src/Track.php).
//
//   node tools/track-report.js <Ordner>                       Bericht
//   node tools/track-report.js <Ordner> --bot bot.txt         dazu die Werte des Bots (Ausgabe von node tools/economy-sim.js)
//   node tools/track-report.js <Ordner> --heute 2026-12-31    Stichtag für „seit 14 Tagen nicht mehr gespielt“ (sonst: neuestes Paket)
//   node tools/track-report.js <Ordner> --weg 7               als abgesprungen gilt, wer so viele Tage nicht gespielt hat (sonst: 14, bei wenigen Tagen Daten weniger)
//   node tools/track-report.js --beispiel <Ordner>            Beispieldaten erzeugen (zum Ausprobieren ohne echte Daten)
//
// Den Ordner außerhalb des Repos anlegen oder unter var/auswertung/ (steht in .gitignore).
const fs = require('fs'), path = require('path'), vm = require('vm');

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };

// ---------- Hilfen ----------
const median = (a) => { const s = a.filter((v) => typeof v === 'number' && isFinite(v)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const num = (v, d = 0) => (v === null || v === undefined ? '–' : Number(v).toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
const pct = (a, b) => (b ? Math.round(a / b * 100) + ' %' : '–');
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
const tally = (list) => { const m = new Map(); for (const k of list) m.set(k, (m.get(k) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const short = (d) => Object.entries(d || {}).map(([k, v]) => k + '=' + (Array.isArray(v) ? '[' + v.join(',') + ']' : v && typeof v === 'object' ? '{' + short(v) + '}' : v)).join(' ');
// Tabelle mit passender Spaltenbreite: erste Zeile Kopf, erste Spalte links-, alle anderen rechtsbündig
const table = (rows) => { const w = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length))); for (const r of rows) console.log(r.map((v, i) => (i ? lpad(v, w[i] + 2) : pad(v, w[i]))).join('')); };
// Version mindestens a.b (z. B. für Angaben, die vorher anders gezählt wurden)
const since = (v, a, b) => { const [x, y] = String(v).split('.').map(Number); return x > a || (x === a && y >= b); };
// Werte aus Unterobjekten aufaddieren: [{ tickets: 5 }, …] → [['tickets', Summe], …], größte zuerst
const sums = (list) => { const m = new Map(); for (const o of list) for (const [k, v] of Object.entries(o || {})) if (typeof v === 'number') m.set(k, (m.get(k) || 0) + v); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const head = (t) => console.log('\n## ' + t + '\n');
// Spielzeit „2w14“ → { j: 2, s: 'w', t: 14, saison: 'W2' }
const zeit = (z) => { const m = /^(\d+)([ws])(\d+)$/.exec(z || ''); return m ? { j: +m[1], s: m[2], t: +m[3], saison: m[2].toUpperCase() + m[1] } : null; };
// Gebäudekategorien aus data.js (für „erste Hütte“); ohne Spieldateien reicht eine kleine Liste
function buildingCats() {
  try {
    const dir = path.join(__dirname, '..', 'public', 'js'), ctx = { console };
    vm.createContext(ctx);
    for (const f of ['util', 'data']) vm.runInContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
    vm.runInContext('globalThis.__cats = Object.fromEntries(Object.entries(BUILDINGS).map(([k, d]) => [k, d.cat]))', ctx);
    return ctx.__cats;
  } catch (e) { return { huette: 'gastro', restaurant: 'gastro', kiosk: 'gastro' }; }
}

// ---------- Einlesen ----------
function readLines(f) {
  if (!fs.existsSync(f)) return [];
  const out = [];
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch (e) { /* kaputte Zeile überspringen */ } }
  return out;
}
function load(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^ereignisse-\d{4}-\d\d\.jsonl$/.test(f)).sort();
  const ev = [];
  for (const f of files) for (const p of readLines(path.join(dir, f))) {
    if (!Array.isArray(p.ev)) continue;
    const ts = Date.parse(p.ts), last = Math.max(...p.ev.map((e) => e[0]));
    for (const [sec, type, z, d] of p.ev) {
      // Zeitpunkt grob: Empfang des Pakets minus Abstand zum letzten Ereignis darin
      ev.push({ p: p.p, se: p.se, g: p.g, platz: p.platz, modus: p.modus, karte: p.karte, v: p.v, sec, type, zeit: z, d: d || {}, at: ts - (last - sec) * 1000,
        game: p.p + ':' + p.g + ':' + p.modus + ':' + p.platz });
    }
  }
  ev.sort((a, b) => a.at - b.at || a.sec - b.sec);
  return { files, ev, saves: readLines(path.join(dir, 'spielstaende.jsonl')), guest: readLines(path.join(dir, 'gaestebuch.jsonl')) };
}
// Spielzeit je Spiel in Echtsekunden, ohne die Pausen zwischen Sitzungen
function playClock(list) {
  const span = new Map();
  let done = 0;
  for (const e of list) {
    const s = span.get(e.se);
    if (!s) { const prev = [...span.values()].pop(); if (prev) done += prev.max - prev.min; span.set(e.se, { min: e.sec, max: e.sec }); }
    else s.max = Math.max(s.max, e.sec);
    const cur = span.get(e.se);
    e.play = done + (e.sec - cur.min);
  }
}
// Bot-Ausgabe von economy-sim.js: „W1   250k   30k   0k   8200 …“
function readBot(f) {
  const rows = {};
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = /^([WS]\d+)\s+(-?\d+)k\s+(-?\d+)k\s+(-?\d+)k\s+(\d+)/.exec(l);
    if (m) rows[m[1]] = { geld: +m[2] * 1000, gewinn: +m[3] * 1000, gaeste: +m[5] };
  }
  return rows;
}

// ---------- Bericht ----------
function report(dir, botFile, todayArg, wegArg) {
  const { files, ev, saves, guest } = load(dir);
  const cats = buildingCats();
  const by = (key) => { const m = new Map(); for (const e of ev) { const k = e[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return m; };
  const players = by('p'), sessions = by('se'), games = by('game');
  for (const [, list] of games) playClock(list);
  const newest = ev.length ? ev[ev.length - 1].at : Date.now();
  const today = todayArg ? Date.parse(todayArg) : newest;
  console.log('# Spielauswertung Pistengaudi');
  console.log('Ordner: ' + dir + ' · Dateien: ' + (files.join(', ') || 'keine Ereignisse') + (ev.length ? ' · ' + new Date(ev[0].at).toISOString().slice(0, 10) + ' bis ' + new Date(newest).toISOString().slice(0, 10) : ''));

  // 1. Überblick
  head('1. Überblick');
  // ab 3.11.0 meldet das Spiel beim Verlassen, wie lange es zu sehen war; davor zählt die Spanne vom ersten zum letzten Ereignis
  let secs = 0; for (const [, l] of sessions) { const en = l.filter((e) => e.type === 'ende').pop(); secs += en ? en.d.sek : l[l.length - 1].sec - l[0].sec; }
  const starts = ev.filter((e) => e.type === 'start');
  console.log('Spieler ' + players.size + ' · Sitzungen ' + sessions.size + ' · Spiele ' + games.size + ' · Spielstunden ' + num(secs / 3600, 1) + ' · Ereignisse ' + num(ev.length));
  const line = (t, list) => console.log(pad(t, 14) + (list.map(([k, n]) => k + ' ' + n).join(' · ') || '–'));
  line('Versionen', tally([...sessions.values()].map((l) => l[0].v)));
  line('Geräte', tally(starts.map((e) => e.d.geraet)));
  if (starts.some((e) => e.d.os)) line('System', tally(starts.filter((e) => e.d.os).map((e) => e.d.os)));
  line('Grafik', tally(starts.map((e) => e.d.grafik + (e.d.auto ? ' (auto)' : ''))));
  line('App', tally(starts.map((e) => (e.d.app ? 'installiert' : 'Browser'))));
  line('Modus', tally([...games.values()].map((l) => l[0].modus)));
  line('Karten', tally([...games.values()].map((l) => l[0].karte)));

  // 2. Einstieg
  head('2. Neue Spieler und Tutorial');
  // neu: Die erste Sitzung in den Daten beginnt mit einem neuen Spiel, vorher wurde keines geladen
  const fresh = [...players.values()].map((l) => ({ l, first: l.filter((e) => e.se === l[0].se), n: new Set(l.map((e) => e.se)).size })).filter((q) => { const s = q.first.find((e) => e.type === 'spiel'); return s && s.d.art === 'neu'; });
  const built = (l) => l.some((e) => e.type === 'bau' && e.d.aktion === 'neu');
  if (fresh.length) {
    const none = fresh.filter((q) => !built(q.l)), once = fresh.filter((q) => q.n === 1);
    console.log('Neu (erste Sitzung beginnt mit einem neuen Spiel): ' + fresh.length + ' · erstes Spiel: ' + tally(fresh.map((q) => (q.first.find((e) => e.type === 'spiel').modus === 'karriere' ? 'Karriere' : 'freies Bauen'))).map(([k, n]) => k + ' ' + n).join(' · '));
    console.log('Nie etwas gebaut: ' + none.length + ' (davon nur eine Sitzung: ' + none.filter((q) => q.n === 1).length + ') · nur eine Sitzung insgesamt: ' + once.length);
  } else console.log('Keine neuen Spieler in den Daten.');
  for (const [modus, name] of [['karriere', 'Karriere'], ['sandbox', 'freies Bauen']]) {
    const list = [...games.values()].filter((l) => l[0].modus === modus && l.some((e) => e.type === 'spiel' && e.d.art === 'neu')), tut = list.map((l) => l.filter((e) => e.type === 'tut'));
    const steps = Math.max(0, ...tut.flat().map((e) => e.d.von || 0));
    if (!list.length || !steps) continue;
    console.log('\nTrichter ' + name + ' (' + list.length + ' neu begonnene Spiele):');
    for (let s = 1; s <= steps; s++) {
      const reach = tut.filter((t) => t.some((e) => e.d.schritt >= s)).length, quit = tut.filter((t) => t.some((e) => e.d.aktion === 'abbruch' && e.d.schritt === s)).length;
      console.log('Schritt ' + lpad(s, 2) + ': ' + lpad(reach, 4) + ' (' + lpad(pct(reach, list.length), 5) + ')' + (quit ? ' · übersprungen hier: ' + quit : '') + ' ' + '█'.repeat(Math.round(reach / list.length * 30)));
    }
    console.log('fertig: ' + tut.filter((t) => t.some((e) => e.d.aktion === 'fertig')).length + ' von ' + list.length);
  }

  // 3. Baureihenfolge
  head('3. Baureihenfolge');
  const label = (e) => e.d.art + ':' + (e.d.typ || e.d.aktion);
  const builds = [...games.values()].map((l) => l.filter((e) => e.type === 'bau' && ['neu', 'ausbau', 'land', 'dorf'].includes(e.d.aktion)));
  for (let i = 0; i < 10; i++) {
    const at = builds.filter((b) => b[i]).map((b) => (b[i].d.aktion === 'ausbau' ? 'ausbau:' : '') + label(b[i]));
    if (!at.length) break;
    console.log(lpad(i + 1, 2) + '. ' + tally(at).slice(0, 4).map(([k, n]) => k + ' ' + pct(n, at.length)).join(' · ') + '  (n=' + at.length + ')');
  }
  const firsts = { 'erster Lift': (e) => e.type === 'bau' && e.d.aktion === 'neu' && e.d.art === 'lift', 'erste Piste': (e) => e.type === 'bau' && e.d.aktion === 'neu' && e.d.typ === 'piste',
    'erste Hütte': (e) => e.type === 'bau' && e.d.aktion === 'neu' && cats[e.d.typ] === 'gastro', 'zweiter Lift': null, 'erster Ausbau': (e) => e.type === 'bau' && e.d.aktion === 'ausbau',
    'erster Gast': (e) => e.type === 'tag' && e.d.gaeste > 0, 'erster Gewinntag': (e) => e.type === 'tag' && e.d.ein > e.d.aus };
  console.log('\n' + pad('Median bis …', 18) + lpad('Spieltag', 9) + lpad('Echtmin.', 10) + lpad('Spiele', 8));
  for (const [name, f] of Object.entries(firsts)) {
    const days = [], mins = [];
    for (const l of games.values()) {
      if (!l.some((e) => e.type === 'spiel' && e.d.art === 'neu')) continue; // nur Spiele, deren Anfang wir kennen
      let tage = 0, lifts = 0, hit = null;
      for (const e of l) {
        if (name === 'zweiter Lift' ? e.type === 'bau' && e.d.aktion === 'neu' && e.d.art === 'lift' && ++lifts === 2 : f(e)) { hit = e; break; }
        if (e.type === 'tag') tage++;
      }
      if (hit) { days.push(tage + 1); mins.push(hit.play / 60); }
    }
    console.log(pad(name, 18) + lpad(num(median(days), 1), 9) + lpad(num(median(mins), 1), 10) + lpad(days.length, 8));
  }

  // gebaut insgesamt; „ganze Piste beschneien“ und Ähnliches meldet viele Bauten in einem Ereignis (anzahl)
  const total = sums(ev.filter((e) => e.type === 'bau' && e.d.aktion === 'neu').map((e) => ({ [e.d.typ || e.d.art]: e.d.anzahl || 1 })));
  if (total.length) console.log('\nGebaut insgesamt: ' + total.slice(0, 16).map(([k, n]) => k + ' ' + num(n)).join(' · '));

  // 4. Abbruchstellen
  const span = ev.length ? (newest - ev[0].at) / 864e5 : 0, weg = wegArg ? +wegArg : Math.min(14, Math.max(2, Math.floor(span / 3)));
  head('4. Abbruchstellen (seit ' + weg + ' Tagen keine Sitzung, Stichtag ' + new Date(today).toISOString().slice(0, 10) + ')');
  const gone = [...players.entries()].filter(([, l]) => today - l[l.length - 1].at > weg * 864e5);
  console.log(gone.length + ' von ' + players.size + ' Spielern');
  const ends = gone.map(([, l]) => l.filter((e) => e.type === 'ende').pop()).filter(Boolean);
  if (ends.length) line('Zuletzt offen', tally(ends.map((e) => e.d.offen + (e.d.typ ? ' ' + e.d.typ : '') + (e.d.fehler ? ' (Fehler: ' + e.d.fehler + ')' : ''))));
  for (const [p, l] of gone.slice(0, 15)) {
    const last = l[l.length - 1], money = [...l].reverse().find((e) => e.d.geld !== undefined);
    console.log('- ' + p + ' · zuletzt ' + new Date(last.at).toISOString().slice(0, 10) + ' · ' + last.modus + ' ' + last.karte + ' · Spielzeit ' + (last.zeit || '–') + ' · Geld ' + num(money && money.d.geld));
    for (const e of l.slice(-5)) console.log('    ' + pad(e.zeit || '–', 7) + pad(e.type, 9) + short(e.d).slice(0, 110));
  }
  if (gone.length > 15) console.log('… und ' + (gone.length - 15) + ' weitere');

  // 5. Ablehnungen und Bauversuche
  head('5. Ablehnungen nach Spielphase');
  const phase = (e) => { const z = zeit(e.zeit); return !z ? 'ohne Spiel' : z.j >= 3 ? 'Jahr 3+' : 'Jahr ' + z.j; }, PHASES = ['Jahr 1', 'Jahr 2', 'Jahr 3+'];
  const nein = ev.filter((e) => e.type === 'nein');
  // Bis 3.10.0 zählte n jede Auffrischung der Hinweisleiste mit – dort gilt eine Meldung als eine Ablehnung
  const times = (e) => (since(e.v, 3, 11) ? e.d.n || 1 : 1);
  for (const ph of PHASES) {
    const l = nein.filter((e) => phase(e) === ph);
    if (!l.length) continue;
    const m = new Map(); for (const e of l) { const k = e.d.grund + ' · ' + e.d.was + (e.d.typ ? ' ' + e.d.typ : ''), r = m.get(k) || { n: 0, p: new Set() }; r.n += times(e); r.p.add(e.p); m.set(k, r); }
    console.log(ph + ' (' + l.length + ' Meldungen):');
    for (const [k, r] of [...m.entries()].sort((a, b) => b[1].p.size - a[1].p.size || b[1].n - a[1].n).slice(0, 8)) console.log('  ' + lpad(r.n, 5) + '×  ' + lpad(r.p.size, 3) + ' Spieler  ' + k);
  }
  if (!nein.length) console.log('Keine.');
  const reasons = tally(nein.map((e) => e.d.grund));
  if (reasons.length) console.log('Gründe gesamt (Meldungen): ' + reasons.map(([k, n]) => k + ' ' + n).join(' · '));
  const tries = ev.filter((e) => e.type === 'werkzeug');
  if (tries.length) {
    console.log('\nBauversuche (vom Auswählen des Werkzeugs bis zum Bauen oder Aufgeben):');
    const m = new Map(); for (const e of tries) { const k = e.d.was + ' ' + (e.d.typ || ''); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
    table([['Werkzeug', 'Versuche', 'gebaut', 's gebaut', 's aufgegeben', 'mit Fehler', '  längste Fehler (s)'], ...[...m.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 14).map(([k, l]) => {
      const ok = l.filter((e) => e.d.ende === 'gebaut'), no = l.filter((e) => e.d.ende !== 'gebaut');
      return [k, l.length, pct(ok.length, l.length), num(median(ok.map((e) => e.d.sek))), num(median(no.map((e) => e.d.sek))), pct(l.filter((e) => e.d.fehler).length, l.length), sums(l.map((e) => e.d.fehler)).slice(0, 3).map(([g, n]) => g + ' ' + n).join(', ') || '–'];
    })]);
    const last = tally(tries.filter((e) => e.d.zuletzt).map((e) => e.d.zuletzt));
    if (last.length) console.log('Aufgegeben, während dieser Fehler stand: ' + last.map(([k, n]) => k + ' ' + n).join(' · '));
  }

  // 6. Funktionen
  head('6. Funktionen (Anteil der Spieler, die sie mindestens einmal genutzt haben)');
  const uses = { Fotomodus: (e) => e.type === 'funktion' && e.d.name === 'foto', 'Foto gespeichert': (e) => e.type === 'funktion' && e.d.name === 'foto_bild',
    'Selbst fahren': (e) => e.type === 'funktion' && e.d.name === 'fahren', '… bis ins Ziel': (e) => e.type === 'funktion' && e.d.name === 'fahren_ziel',
    'Event gebucht': (e) => e.type === 'event' && e.d.aktion === 'gebucht', 'Event zugesehen': (e) => e.type === 'event' && e.d.aktion === 'zusehen',
    Dorfprojekt: (e) => e.type === 'bau' && e.d.art === 'dorf' && e.d.aktion === 'dorf', 'Land gekauft': (e) => e.type === 'bau' && e.d.aktion === 'land',
    Kredit: (e) => e.type === 'geld' && e.d.art === 'kredit', 'Ticketpreis geändert': (e) => e.type === 'geld' && e.d.art === 'preis',
    'Reiter Ziele/Aufgaben': (e) => e.type === 'ui' && Object.keys(e.d).some((k) => /^reiter_(goals|aufgaben|tasks)/.test(k)),
    'Hall of Fame': (e) => e.type === 'funktion' && e.d.name === 'bestenliste', Gästebuch: (e) => e.type === 'funktion' && e.d.name === 'gaestebuch' };
  for (const [name, f] of Object.entries(uses)) { const n = [...players.values()].filter((l) => l.some(f)).length; console.log(pad(name, 24) + lpad(pct(n, players.size), 6) + '  (' + n + ')'); }
  const ui = new Map(); for (const e of ev) if (e.type === 'ui') for (const [k, n] of Object.entries(e.d)) ui.set(k, (ui.get(k) || 0) + n);
  for (const pre of ['reiter_', 'kat_', 'blatt_']) {
    const l = [...ui.entries()].filter(([k]) => k.startsWith(pre)).sort((a, b) => b[1] - a[1]);
    if (l.length) console.log(pad({ reiter_: 'Menü-Reiter', kat_: 'Baukategorien', blatt_: 'Infoblätter' }[pre], 15) + l.map(([k, n]) => k.slice(pre.length) + ' ' + n).join(' · '));
  }
  const rides = ev.filter((e) => e.type === 'funktion' && e.d.name === 'fahren_ende' && e.d.sek);
  if (rides.length) console.log('Selbst fahren: Median ' + num(median(rides.map((e) => e.d.sek))) + ' s je Fahrt (' + rides.length + ' Fahrten)');

  // 7. Wirtschaft
  head('7. Wirtschaft je Saison (Karriere, Median über Spiele)' + (botFile ? ' – daneben der Bot' : ''));
  const bot = botFile ? readBot(botFile) : null;
  const per = new Map(); // Saison → je Spiel { geld, gaeste, zufr[] }
  for (const [g, l] of games) {
    if (l[0].modus !== 'karriere') continue;
    for (const e of l) {
      const z = zeit(e.zeit); if (!z) continue;
      if (e.type !== 'tag' && e.type !== 'saison') continue;
      if (!per.has(z.saison)) per.set(z.saison, new Map());
      const s = per.get(z.saison); if (!s.has(g)) s.set(g, { geld: null, gaeste: 0, zufr: [], tage: 0, saison: null });
      const r = s.get(g);
      if (e.type === 'tag') { r.tage++; r.gaeste += e.d.gaeste || 0; if (e.d.geld !== undefined) r.geld = e.d.geld; if (e.d.zufr !== undefined) r.zufr.push(e.d.zufr); }
      else r.saison = e.d;
    }
  }
  const order = [...per.keys()].sort((a, b) => (+a.slice(1) - +b.slice(1)) || (a[0] === 'W' ? -1 : 1));
  if (order.length) table([['Saison', 'Spiele', 'Tage', 'Geld', 'Gäste', 'Zufr.', 'Gewinn', ...(bot ? ['Bot-Geld', 'Bot-Gäste'] : [])], ...order.map((s) => {
    const rs = [...per.get(s).values()], full = rs.filter((r) => r.saison);
    return [s, rs.length, num(median(rs.map((r) => r.tage))), num(median(rs.map((r) => r.geld))), num(median(full.length ? full.map((r) => r.saison.gaeste) : rs.map((r) => r.gaeste))),
      num(median(rs.map((r) => (r.zufr.length ? r.zufr.reduce((x, y) => x + y, 0) / r.zufr.length : null)))), num(median(full.map((r) => r.saison.ein - r.saison.aus - (r.saison.steuer || 0)))),
      ...(bot ? [num(bot[s] && bot[s].geld), num(bot[s] && bot[s].gaeste)] : [])];
  })]);
  if (!order.length) console.log('Noch keine Tageswerte aus Karriere-Spielen.');
  const cmp = tally(ev.filter((e) => e.type === 'tag').flatMap((e) => e.d.besch || []));
  const tage = ev.filter((e) => e.type === 'tag' && e.modus === 'karriere'), parts = (l, f) => { const t = sums(l.map((e) => e.d[f])), all = t.reduce((x, [, v]) => x + v, 0); return t.slice(0, 8).map(([k, v]) => k + ' ' + pct(v, all)).join(' · '); };
  for (const ph of PHASES) {
    const l = tage.filter((e) => phase(e) === ph && e.d.quellen);
    if (!l.length) continue;
    const rew = l.reduce((x, e) => x + (e.d.praemien || 0), 0), ein = l.reduce((x, e) => x + (e.d.ein || 0), 0), g = l.reduce((x, e) => x + (e.d.gaeste || 0), 0) || 1, kl = sums(l.map((e) => Object.fromEntries(Object.entries(e.d.klagen || {}).map(([k, v]) => [k, v * (e.d.gaeste || 0)]))));
    console.log('\n' + ph + ' (' + l.length + ' Karriere-Tage ab 3.11.0)\n  Einnahmen:   ' + parts(l, 'quellen') + (rew ? ' · dazu Prämien ' + num(rew) + ' € (' + pct(rew, ein) + ' der Einnahmen)' : '') + '\n  Kosten:      ' + parts(l, 'kosten') +
      '\n  Beschwerden: ' + (kl.slice(0, 8).map(([k, v]) => k + ' ' + Math.round(v / g) + ' %').join(' · ') || 'keine') + ' (Anteil der Gäste)');
  }
  if (cmp.length) console.log('Stärkste Beschwerden (Top 2 je Tag): ' + cmp.slice(0, 8).map(([k, n]) => k + ' ' + n).join(' · '));
  const tempo = [0, 0, 0, 0, 0, 0]; for (const e of ev) if (e.type === 'tag' && Array.isArray(e.d.tempo)) e.d.tempo.forEach((v, i) => { tempo[i] += v || 0; });
  const tsum = tempo.reduce((a, b) => a + b, 0);
  if (tsum) console.log('Spieltempo (Anteil der Echtzeit): ' + ['Pause', '1×', '2×', '4×', '8×', 'Vorspulen'].map((n, i) => n + ' ' + pct(tempo[i], tsum)).join(' · '));

  // 8. Ziele, Medaillen, Aufgaben
  const ziel = ev.filter((e) => e.type === 'ziel');
  if (ziel.length) {
    head('8. Ziele, Medaillen, Gästewünsche, Saisonaufgaben');
    const zl = (art) => ziel.filter((e) => e.d.art === art), list = (l, n = 10) => tally(l).slice(0, n).map(([k, v]) => k + ' ' + v).join(' · ') || '–';
    console.log('Ziele erreicht: ' + zl('ziel').length + ' · Prämien abgeholt: ' + zl('praemie').length + ' · Kapitel: ' + list(zl('kapitel').map((e) => e.d.id)) + ' · Gütesiegel: ' + list(zl('siegel').map((e) => e.d.id)));
    // erreicht, aber nie abgeholt (nur Spiele ab 3.11.0, vorher wurde das Abholen nicht gemeldet)
    const open = zl('ziel').filter((e) => since(e.v, 3, 11) && !ziel.some((q) => q.game === e.game && q.d.art === 'praemie' && q.d.id === e.d.id));
    if (open.length) console.log('Erreicht, aber nicht abgeholt: ' + list(open.map((e) => e.d.id)));
    if (zl('medaille').length) console.log('Medaillen: ' + list(zl('medaille').map((e) => e.d.id + ' ' + ['', 'Bronze', 'Silber', 'Gold'][e.d.stufe])));
    if (zl('wunsch').length) console.log('Gästewünsche: ' + list(zl('wunsch').map((e) => e.d.stand)));
    const auf = zl('aufgabe');
    if (auf.length) console.log('Saisonaufgaben erfüllt: ' + tally(auf.map((e) => e.d.id)).map(([k, n]) => k + ' ' + auf.filter((e) => e.d.id === k && e.d.ok).length + '/' + n).join(' · '));
  }

  // 9. Technik
  head('9. Technik nach Geräteklasse und Grafikstufe beim Start');
  const tech = new Map(), COLS = [['kontext', 'Kontext'], ['neuladen', 'neu gel.'], ['absturz', 'Absturz'], ['konflikt', 'Konflikt'], ['grafik', 'umgest.']];
  for (const l of sessions.values()) {
    const st = l.find((e) => e.type === 'start'), k = st ? st.d.geraet + (st.d.os ? ' ' + st.d.os : '') + ' / ' + st.d.grafik : 'unbekannt';
    if (!tech.has(k)) tech.set(k, { n: 0, ms: [], ...Object.fromEntries(COLS.map(([c]) => [c, 0])) });
    const t = tech.get(k); t.n++;
    for (const e of l) if (e.type === 'technik') { if (e.d.art === 'bildzeit') t.ms.push(e.d.ms); else if (COLS.some(([c]) => c === e.d.art)) t[e.d.art]++; }
  }
  if (tech.size) table([['Gerät / Grafik', 'Sitz.', ...COLS.map(([, n]) => n), 'ms/Bild'], ...[...tech.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, t]) => [k, t.n, ...COLS.map(([c]) => t[c]), num(median(t.ms), 1)])]);
  const te = (art) => ev.filter((e) => e.type === 'technik' && e.d.art === art), ms = new Map();
  for (const e of te('bildzeit')) { const k = e.d.grafik || '?'; if (!ms.has(k)) ms.set(k, []); ms.get(k).push(e.d.ms); }
  if (ms.size) console.log('Bildzeit nach gemessener Stufe (Median ms): ' + [...ms.entries()].map(([k, l]) => k + ' ' + num(median(l), 1) + ' (n=' + l.length + ')').join(' · '));
  const lost = te('kontext');
  if (lost.length) {
    const who = tally(lost.map((e) => e.p + ' ' + e.karte)); console.log('Grafik verloren bei: ' + who.slice(0, 5).map(([k, n]) => k + ' ' + n + '×').join(' · '));
    const mem = lost.filter((e) => e.d.geomb !== undefined);
    if (mem.length) console.log('… Speicher dabei (Median): Geometrie ' + num(median(mem.map((e) => e.d.geomb))) + ' MB · Texturen ' + num(median(mem.map((e) => e.d.tex))) + ' · Geländetextur ' + num(median(mem.map((e) => e.d.splat))) + ' · JavaScript ' + num(median(mem.map((e) => e.d.heap))) + ' MB · Stufen ' + tally(mem.map((e) => e.d.grafik)).map(([k, n]) => k + ' ' + n).join(', '));
  }
  if (te('wahl').length) console.log('Grafikstufe von Hand gewählt: ' + tally(te('wahl').map((e) => e.d.grafik)).map(([k, n]) => k + ' ' + n).join(' · '));
  const save = starts.filter((e) => e.d.sparen !== undefined);
  if (save.length) console.log('„Akku sparen“ beim Start an: ' + pct(save.filter((e) => e.d.sparen).length, save.length) + ' der Sitzungen');

  // Quelle A und Gästebuch
  head('10. Spielstände (Momentaufnahme beim Download)');
  const car = saves.filter((s) => s.modus === 'karriere');
  console.log(saves.length + ' Spielstände von ' + new Set(saves.map((s) => s.p)).size + ' Spielern · Karriere ' + car.length + ' · freies Bauen ' + (saves.length - car.length));
  if (car.length) {
    console.log('Karriere, Median: Jahr ' + num(median(car.map((s) => s.jahr))) + ' · Geld ' + num(median(car.map((s) => s.geld))) + ' · Bewertung ' + num(median(car.map((s) => s.ruf)), 2) + ' · Rekord ' + num(median(car.map((s) => s.rekord))) + ' Gäste · Ticket ' + num(median(car.map((s) => s.preis))) + ' €');
    const sum = (f) => { const m = new Map(); for (const s of car) for (const [k, v] of Object.entries(s[f] || {})) m.set(k, (m.get(k) || 0) + (typeof v === 'number' ? v : Object.values(v).reduce((a, b) => a + b, 0))); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
    for (const [f, n] of [['lifte', 'Lifte'], ['wege', 'Wege'], ['gebaeude', 'Gebäude']]) console.log(pad(n, 9) + sum(f).slice(0, 10).map(([k, v]) => k + ' ' + v).join(' · '));
    console.log('Tutorial noch offen: ' + car.filter((s) => s.tutorial >= 0).length + ' · Karten: ' + tally(car.map((s) => s.karte)).map(([k, n]) => k + ' ' + n).join(' · '));
  }
  head('11. Gästebuch');
  console.log(guest.length + ' Einträge von ' + new Set(guest.map((g) => g.p)).size + ' Spielern' + (guest.length ? '; die neuesten:' : ''));
  for (const g of [...guest].sort((a, b) => String(b.zeit).localeCompare(String(a.zeit))).slice(0, 8)) console.log('- ' + g.zeit + ' ' + g.p + ': ' + String(g.text).replace(/\s+/g, ' ').slice(0, 160));
}

// ---------- Beispieldaten ----------
// Erzeugt Daten im Format des Servers (src/Track.php): Pakete mit p/ts/se/g/platz/modus/karte/v/ev, dazu spielstaende.jsonl
// und gaestebuch.jsonl. Gleicher Startwert → gleiche Daten.
function example(dir) {
  let seed = 4711;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const pick = (a) => a[Math.floor(rnd() * a.length)], hex = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 16).toString(16)).join('');
  const lines = new Map(), saves = [], guest = [];
  const start = Date.parse('2026-11-01T17:00:00Z');
  const TYPES_BAU = [['lift', 'schlepp', 60000], ['weg', 'piste', 18000], ['gebaeude', 'huette', 22000], ['gebaeude', 'kanone', 9000], ['lift', 'sessel4', 210000], ['weg', 'piste', 25000], ['gebaeude', 'parkplatz', 15000], ['gebaeude', 'restaurant', 75000]];
  for (let i = 0; i < 14; i++) {
    const p = hex(12), geraet = pick(['handy', 'handy', 'tablet', 'rechner']), os = geraet === 'rechner' ? pick(['windows', 'mac']) : pick(['ios', 'android']), frei = i % 4 === 3, g = Math.floor(rnd() * 1e9), karte = pick(['fantasie', 'montafon', 'ischgl', 'donautal']);
    const quitStep = rnd() < 0.3 ? 2 + Math.floor(rnd() * 5) : 99, nSess = quitStep < 99 ? 1 : 1 + Math.floor(rnd() * 4);
    let money = 300000, day = 0, year = 1, season = 'w', tut = 0, bi = 0, t = start + i * 864e5 * 1.3, rep = 0.5;
    for (let s = 0; s < nSess; s++) {
      const se = hex(8), ev = [];
      let sec = 0;
      const z = () => year + season + (day + 1);
      const push = (type, d) => ev.push([sec, type, type === 'start' ? '' : z(), d]);
      push('start', { geraet, os, sparen: geraet === 'handy' && rnd() < 0.3, grafik: geraet === 'rechner' ? 'hoch' : 'mittel', auto: true, app: rnd() < 0.3, lowmem: false, bild: geraet === 'handy' ? 's' : 'l' });
      push('spiel', { art: s ? 'geladen' : 'neu', jahr: year, saison: season === 'w' ? 'winter' : 'summer', tag: day + 1, lifte: Math.min(bi, 2), wege: Math.min(bi, 3), gebaeude: Math.max(0, bi - 3), tutorial: tut < 10 ? tut : -1 });
      const len = 600 + Math.floor(rnd() * 2400);
      while (sec < len) {
        sec += 20 + Math.floor(rnd() * 60);
        if (tut < 10 && rnd() < 0.5) {
          if (tut + 1 === quitStep) { push('tut', { schritt: tut + 1, von: 10, aktion: 'abbruch' }); tut = 99; break; }
          tut++; push('tut', tut <= 10 ? { schritt: tut, von: 10, aktion: tut === 10 ? 'fertig' : 'erreicht' } : {});
        }
        const r = rnd();
        if (r < 0.25 && bi < TYPES_BAU.length) {
          const [art, typ, kosten] = TYPES_BAU[bi];
          if (money > kosten) { money -= kosten; bi++; push('werkzeug', { was: art, typ, aktion: 'neu', ende: 'gebaut', gebaut: 1, sek: 10 + Math.floor(rnd() * 50), fehler: rnd() < 0.5 ? { [pick(['gefaelle', 'platz', 'laenge'])]: 1 + Math.floor(rnd() * 12) } : undefined }); push('bau', { aktion: 'neu', art, typ, kosten, geld: money, tage: art === 'lift' ? 4 : 0, anzahl: typ === 'kanone' ? 6 : undefined }); }
          else push('nein', { was: art, typ, grund: 'geld', n: 1 + Math.floor(rnd() * 3) });
        } else if (r < 0.35) { const was = pick(['lift', 'weg', 'gebaeude']), grund = pick(['steil', 'platz', 'land', 'wasser', 'gefaelle']), sek = 3 + Math.floor(rnd() * 40); push('nein', { was, grund, n: 1 }); if (rnd() < 0.5) push('werkzeug', { was, typ: { lift: 'schlepp', weg: 'piste', gebaeude: 'huette' }[was], aktion: 'neu', ende: 'abbruch', gebaut: 0, sek: sek + 5, fehler: { [grund]: sek }, zuletzt: grund }); }
        else if (r < 0.75) {
          const gaeste = bi >= 2 ? Math.round(40 + rnd() * 80 * bi) : 0, ein = gaeste * 38, aus = 900 + bi * 700;
          money += ein - aus; rep = Math.min(1, Math.max(0, rep * 0.8 + (0.5 + rnd() * 0.4) * 0.2));
          push('tag', { gaeste, ein, aus, bau: 0, zufr: gaeste ? Math.round(55 + rnd() * 35) : undefined, geld: money, ruf: Math.round(rep * 100) / 100, wetter: pick(['sonne', 'wolken', 'schnee']),
            besch: gaeste ? [pick(['queue', 'hunger', 'boring', 'snow'])] : [], klagen: gaeste ? { queue: Math.floor(rnd() * 30), hunger: Math.floor(rnd() * 25), hard: 5 } : undefined, preis: 39,
            quellen: gaeste ? { tickets: Math.round(ein * 0.8), gastro: ein - Math.round(ein * 0.8) } : undefined, kosten: { lift: Math.round(aus * 0.4), staff: aus - Math.round(aus * 0.4) }, echt: 120 + Math.floor(rnd() * 200), tempo: [10, 60, 80, 20, 0, rnd() < 0.2 ? 30 : 0], unfaelle: 0 });
          if (rnd() < 0.2) { push('ziel', { art: 'ziel', id: 'lift1' }); if (rnd() < 0.7) push('ziel', { art: 'praemie', id: 'lift1', geld: 8000 }); }
          if (++day >= 30) { push('saison', { ein: 90000, aus: 60000, steuer: 4000, bau: 0, gaeste: 2500 + Math.floor(rnd() * 3000), ruf: rep, siegel: 0 }); day = 0; if (season === 'w') season = 's'; else { season = 'w'; year++; } }
        } else if (r < 0.8) push('funktion', { name: pick(['foto', 'fahren', 'bestenliste', 'gaestebuch']) });
        else if (r < 0.83) push('event', { id: pick(['rennen', 'party']), aktion: pick(['gebucht', 'zusehen', 'spaeter']) });
        else if (r < 0.86) push('geld', { art: 'preis', preis: 40 + Math.floor(rnd() * 10), vorher: 39 });
        else if (r < 0.95) push('ui', { reiter_overview: 1 + Math.floor(rnd() * 3), reiter_finance: Math.floor(rnd() * 2), kat_lift: 1, blatt_lift: Math.floor(rnd() * 3) });
        else push('technik', rnd() < 0.5 ? { art: 'bildzeit', ms: geraet === 'handy' ? 28 + rnd() * 10 : 14 + rnd() * 4, n: 3000, grafik: 'mittel' } : geraet === 'handy' ? { art: 'kontext', sichtbar: true, nr: 1, grafik: 'mittel', auto: true, dpr: 2, tex: 24, splat: 2048, geo: 400, geomb: 90 } : { art: 'konflikt' });
      }
      push('ende', { art: geraet === 'handy' ? 'hintergrund' : 'zu', sek: sec, offen: pick(['karte', 'karte', 'blatt', 'dialog']), tut: tut < 10 ? tut : -1 });
      // in Pakete zu je höchstens 100 Ereignissen, ungefähr minütlich
      for (let k = 0; k < ev.length;) {
        const until = ev[k][0] + 60, chunk = [];
        while (k < ev.length && chunk.length < 100 && ev[k][0] <= until) chunk.push(ev[k++]);
        const at = new Date(t + chunk[chunk.length - 1][0] * 1000), month = at.toISOString().slice(0, 7);
        if (!lines.has(month)) lines.set(month, []);
        lines.get(month).push(JSON.stringify({ p, ts: at.toISOString().slice(0, 16) + 'Z', se, g, platz: 1, modus: frei ? 'sandbox' : 'karriere', karte, v: '3.11.0', ev: chunk }));
      }
      t += (1 + rnd() * 4) * 864e5;
    }
    saves.push({ p, platz: 1, v: '3.11.0', geaendert: new Date(t).toISOString().slice(0, 10), modus: frei ? 'sandbox' : 'karriere', karte, jahr: year, saison: season === 'w' ? 'winter' : 'summer', tag: day + 1, geld: money, kredit: 0, ruf: Math.round(rep * 100) / 100,
      rekord: 100 + bi * 60, preis: 39, tutorial: tut < 10 ? tut : -1, lifte: { schlepp: bi > 0 ? 1 : 0, sessel4: bi > 4 ? 1 : 0 }, wege: { piste: Math.min(2, Math.max(0, bi - 1)) }, gebaeude: bi > 2 ? { huette: { 1: 1 } } : {}, baustellen: 0, ziele: bi, siegel: 0, tage: Math.min(40, day + 30 * (year - 1)) });
    if (rnd() < 0.4) guest.push({ p, zeit: new Date(t).toISOString().slice(0, 16).replace('T', ' '), text: pick(['Mehr Lifte bitte!', 'Tolles Spiel, aber die Hütten sind immer voll.', 'Wie bekomme ich mehr Gäste?', 'Der Sessellift ist zu teuer am Anfang.']) });
  }
  fs.mkdirSync(dir, { recursive: true });
  for (const [m, l] of lines) fs.writeFileSync(path.join(dir, 'ereignisse-' + m + '.jsonl'), l.join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'spielstaende.jsonl'), saves.map((s) => JSON.stringify(s)).join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'gaestebuch.jsonl'), guest.map((s) => JSON.stringify(s)).join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'LIESMICH.md'), '# Beispieldaten\n\nErzeugt mit `node tools/track-report.js --beispiel`. Format wie im echten Download (siehe src/Track.php, TYPES).\n');
  console.log('Beispieldaten in ' + dir + ': ' + [...lines.keys()].map((m) => 'ereignisse-' + m + '.jsonl').join(', ') + ', spielstaende.jsonl, gaestebuch.jsonl');
}

const exampleDir = opt('--beispiel'), botFile = opt('--bot'), todayArg = opt('--heute'), wegArg = opt('--weg');
if (exampleDir) example(exampleDir);
else if (args[0] && fs.existsSync(args[0]) && fs.statSync(args[0]).isDirectory()) report(args[0], botFile, todayArg, wegArg);
else { console.log('Aufruf: node tools/track-report.js <Ordner mit dem entpackten ZIP> [--bot bot.txt] [--heute JJJJ-MM-TT] [--weg Tage]\n        node tools/track-report.js --beispiel <Ordner>'); process.exit(1); }
