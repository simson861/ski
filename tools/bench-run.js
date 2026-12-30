#!/usr/bin/env node
'use strict';
// Leistungsmessung über alle Grafikstufen – Entwicklungswerkzeug, nicht Teil des Spiels.
// Ruft /?bench=1 je Stufe im Browser auf, sammelt window.BENCH und schreibt alles in eine JSON-Datei.
// Vor und nach jeder Grafikänderung laufen lassen und mit --compare vergleichen.
//
// Aufruf aus dem Projektordner:
//   node tools/bench-run.js --gpu --out tools/bench/basis-pc.json    messen (sichtbares Fenster, echte Grafikkarte)
//   node tools/bench-run.js --compare alt.json neu.json              vergleichen (Code 1, wenn etwas langsamer wurde)
//
// Optionen beim Messen:
//   --gpu            sichtbares Chromium mit echter Grafikkarte. Ohne --gpu läuft Software-WebGL: Dreiecke und
//                    Draw-Calls stimmen, die Zeiten sagen nichts über echte Geräte.
//   --out DATEI      Zieldatei (Standard tools/bench/<Datum-Uhrzeit>.json)
//   --q a,b          Grafikstufen (Standard minimal,niedrig,mittel,hoch,ultra)
//   --t MINUTEN      Uhrzeit fürs Licht, z. B. 1150 für Nacht
//   --sommer         dasselbe Gebiet im Sommer zeichnen (mehr Fels und Wiese, andere Shader-Zweige)
//   --ab 1           alt und neu (ohne/mit Bergschatten) im selben Lauf abwechselnd messen
//   --n / --w        gemessene Frames / Frames zum Einschwingen (Standard wie im Benchmark: 90 / 45)
//   --size BxH       Bildgröße, --dpr Pixeldichte (Standard mit --gpu 1920x1080 und 2, sonst 1280x720 und 1);
//                    vorher und nachher gleich lassen
//   --shots          Bilder der Ansichten neben die Zieldatei legen (<Datei>-<Stufe>-<Ansicht>.jpg)
//   PG_URL=…         laufenden Server mit Dev-Anmeldung nutzen statt selbst einen zu starten
// Ergebnisse vom Handy: /?bench=1&q=mittel öffnen, „Ergebnis kopieren“, als JSON-Datei speichern –
// --compare versteht auch diese Einzelergebnisse.
// Voraussetzung: Playwright mit Chromium (lokal oder global installiert).

const fs = require('fs'), path = require('path');
const { loadPlaywright, startServer, BROWSER_ARGS, login, waitFor } = require('./testlib');

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };

// Schwellen für --compare (aus Wiederholungsläufen mit gleichem Code: gpuLo schwankt um 0,1–0,3 ms, gpuSync um
// 0,3–0,5 ms, die JS-Zeiten um bis zu 1 ms). Schlechter heißt: mehr als [Anteil, Millisekunden] darüber – beides.
// gpu (Median) wird nur gezeigt; gewertet wird gpuLo (schnellstes Zehntel), das am ruhigsten misst.
const TIME_KEYS = { gpuLo: [0.05, 0.4], gpuSync: [0.08, 0.6], gpu: null, render: [0.25, 1.2], scene: [0.25, 1.2], sim: [0.25, 1.2] };
const COUNT_KEYS = ['tris', 'calls', 'shadowTris', 'shadowCalls'], REL_COUNT = 0.01;

function readRuns(file) {
  const o = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (o.runs) return o;
  if (o.results && o.results.length) return { device: o.device, runs: { [o.results[0].quality]: o } };
  throw new Error(file + ': kein Benchmark-Ergebnis');
}

function compare(fa, fb) {
  const A = readRuns(fa), B = readRuns(fb);
  const dev = (x) => (x.device && x.device.gpu) || '?';
  console.log('alt: ' + fa + ' (' + dev(A) + ')\nneu: ' + fb + ' (' + dev(B) + ')');
  if (dev(A) !== dev(B)) console.log('Achtung: unterschiedliche Grafikkarten – Zeiten sind nicht vergleichbar.');
  let worse = 0, rows = 0;
  const pad = (s, n) => String(s).padEnd(n), num = (v) => (v === null || v === undefined ? '–' : String(v));
  console.log('\n' + pad('Stufe', 9) + pad('Ansicht', 12) + pad('Wert', 13) + pad('alt', 11) + pad('neu', 11) + 'Änderung');
  for (const q of Object.keys(A.runs)) {
    if (!B.runs[q]) continue;
    for (const ra of A.runs[q].results) {
      const rb = B.runs[q].results.find((r) => r.view === ra.view); if (!rb) continue;
      if (ra.canvas !== rb.canvas) console.log(pad(q, 9) + pad(ra.view, 12) + 'Achtung: Bildgröße ' + ra.canvas + ' gegen ' + rb.canvas);
      const line = (key, a, b, bad) => {
        rows++;
        const d = a === null || b === null || a === undefined || b === undefined ? null : b - a;
        const pct = d === null || !a ? '' : (d >= 0 ? '+' : '') + (d / a * 100).toFixed(1) + ' %';
        const isBad = d !== null && bad(d, a);
        if (isBad) worse++;
        if (isBad || flag('all') || (d !== null && Math.abs(d) > 0 && Math.abs(d / (a || 1)) >= 0.02)) console.log(pad(q, 9) + pad(ra.view, 12) + pad(key, 13) + pad(num(a), 11) + pad(num(b), 11) + pct + (isBad ? '  ✘ schlechter' : ''));
      };
      for (const k of COUNT_KEYS) line(k, ra[k], rb[k], (d, a) => d > Math.max(1, a * REL_COUNT));
      for (const k in TIME_KEYS) { const T = TIME_KEYS[k]; line(k + ' ms', ra.ms[k], rb.ms[k], (d, a) => !!T && d > T[1] && d > a * T[0]); }
    }
  }
  console.log('\n' + rows + ' Werte verglichen (gezeigt: Änderungen ab 2 %, alle mit --all). ' + (worse ? worse + ' schlechter als die Schwelle (GPU: +5 % und +0,4 ms, Zählwerte: +1 %).' : 'Nichts schlechter als die Schwelle.'));
  process.exit(worse ? 1 : 0);
}

async function measure() {
  const gpu = flag('gpu');
  const quals = opt('q', 'minimal,niedrig,mittel,hoch,ultra').split(',');
  // mit echter Grafikkarte groß und dicht messen: erst dann überwiegt die Arbeit je Bildpunkt die Schwankungen
  const [w, h] = opt('size', gpu ? '1920x1080' : '1280x720').split('x').map(Number), dpr = +opt('dpr', gpu ? 2 : 1);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const out = opt('out', path.join(__dirname, 'bench', stamp + '.json'));
  const extra = ['t', 'n', 'w', 'ab'].map((k) => (opt(k) ? '&' + k + '=' + opt(k) : '')).join('') + (flag('sommer') ? '&s=1' : '');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!gpu) console.log('Hinweis: ohne --gpu läuft Software-WebGL – nur Dreiecke und Draw-Calls sind aussagekräftig.');
  const { chromium } = loadPlaywright();
  const server = await startServer();
  // Unter WSL nimmt Chromium sonst die Software-Grafik (llvmpipe): Mesa auf den D3D12-Treiber stellen
  const env = { ...process.env };
  if (gpu && !env.GALLIUM_DRIVER && fs.existsSync('/usr/lib/wsl/lib/libd3d12.so')) env.GALLIUM_DRIVER = 'd3d12';
  // verdecktes Fenster nicht drosseln, sonst kommen die Bilder nur noch im Sekundentakt
  const gpuArgs = ['--ignore-gpu-blocklist', '--use-angle=gl', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1280,810'];
  const browser = await chromium.launch(gpu ? { headless: false, args: gpuArgs, env } : { args: BROWSER_ARGS });
  const result = { date: new Date().toISOString(), size: w + 'x' + h, dpr: dpr, device: null, runs: {} };
  let failed = false;
  try {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { failed = true; console.error('Fehler im Spiel: ' + e.message); });
    await login(page, server.url);
    for (const q of quals) {
      await page.goto(server.url + '/?bench=1&q=' + q + extra);
      await waitFor(page, () => window.BENCH && window.BENCH.done, null, { timeout: 900000, polling: 500 });
      const B = await page.evaluate(() => window.BENCH);
      if (flag('shots')) for (const r of B.results) fs.writeFileSync(out.replace(/\.json$/, '') + '-' + q + '-' + r.view + '.jpg', Buffer.from(r.shot.split(',')[1], 'base64'));
      for (const r of B.results) delete r.shot;
      // Böschungen (S3.syncCuts) müssen nach den Ansichten fertig sein – sonst läuft ihre Zeitscheibe in jedem Bild mit (Fehler bis 3.0.0)
      if (B.cutsDone === false) { failed = true; console.error('Fehler: Böschungen der Gebäude wurden nicht fertig (S3.cutPending bleibt gesetzt).'); }
      result.device = B.device; result.runs[q] = B;
      for (const r of B.results) console.log(q.padEnd(9) + (r.view + (r.variant ? ' ' + r.variant : '')).padEnd(16) + 'Dreiecke ' + String(r.totalTris).padEnd(9) + 'Calls ' + String(r.totalCalls).padEnd(6) + 'render ' + String(r.ms.render).padEnd(7) + 'GPU ' + String(r.ms.gpu === null ? '–' : r.ms.gpu).padEnd(7) + 'GPU sync ' + r.ms.gpuSync);
    }
  } finally {
    await browser.close(); server.stop();
  }
  if (!Object.keys(result.runs).length) process.exit(1);
  fs.writeFileSync(out, JSON.stringify(result, null, 1));
  if (gpu && /llvmpipe|swiftshader|softpipe/i.test(result.device.gpu || '')) { failed = true; console.error('\nAchtung: trotz --gpu lief Software-Grafik – die Zeiten sind als Ausgangswerte unbrauchbar.'); }
  console.log('\nGrafikkarte: ' + (result.device.gpu || 'unbekannt') + (result.device.gpuTimer ? '' : ' (keine GPU-Zeitabfrage, nur „GPU sync“)') + '\nGespeichert: ' + out);
  process.exit(failed ? 1 : 0);
}

const ci = argv.indexOf('--compare');
if (ci >= 0) {
  if (!argv[ci + 1] || !argv[ci + 2]) { console.error('Aufruf: node tools/bench-run.js --compare alt.json neu.json'); process.exit(2); }
  compare(argv[ci + 1], argv[ci + 2]);
} else measure().catch((e) => { console.error(e); process.exit(1); });
