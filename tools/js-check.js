#!/usr/bin/env node
'use strict';
// Prüfung des Spiel-JavaScripts (Entwicklungswerkzeug und CI, nicht Teil des Spiels).
// Die Dateien unter public/js/ teilen sich einen globalen Gültigkeitsbereich: Sie werden in der <script>-Reihenfolge
// aus templates/app.html aneinandergehängt und zusammen geprüft. So fallen auf:
//   - Syntaxfehler und doppelt deklarierte globale Namen (im Browser bricht dann die ganze Datei ab)
//   - unbekannte Namen (no-undef), z. B. Tippfehler oder eine Datei, die in app.html fehlt
//   - Fehler aus eslint:recommended, die sicher Fehler sind (Liste RULES unten)
// Zusätzlich: Jede Datei unter public/js/ steht in app.html und in FILES von templates/sw.js.
// templates/sw.js und tools/*.js werden einzeln geprüft (Service Worker bzw. Node).
//
// Aufruf: node tools/js-check.js        (ESLint 9 und das Paket globals: lokal, global oder über NODE_PATH)
// Gemeldet wird mit Datei und Zeile der Originaldatei; Code 1 bei Fehlern.

const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const rel = (f) => path.relative(ROOT, f);

function load(name) {
  try { return require(name); } catch (e) { /* weiter */ }
  try { return require(path.join(cp.execSync('npm root -g').toString().trim(), name)); } catch (e) { /* weiter */ }
  console.error('Paket „' + name + '“ nicht gefunden (npm i -D eslint@9 globals oder NODE_PATH setzen).'); process.exit(2);
}

// Regeln: nur solche, die echte Fehler finden (keine Stilfragen; unbenutzte Variablen bleiben erlaubt)
const RULES = {
  'no-undef': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-dupe-else-if': 'error',
  'no-duplicate-case': 'error', 'no-unreachable': 'error', 'no-unsafe-finally': 'error', 'no-unsafe-negation': 'error',
  'no-const-assign': 'error', 'no-class-assign': 'error', 'no-func-assign': 'error', 'no-import-assign': 'error',
  'no-self-assign': 'error', 'no-compare-neg-zero': 'error', 'use-isnan': 'error', 'valid-typeof': 'error',
  'no-cond-assign': ['error', 'except-parens'], 'no-constant-binary-expression': 'error', 'no-loss-of-precision': 'error',
  'no-sparse-arrays': 'error', 'no-obj-calls': 'error', 'no-invalid-regexp': 'error', 'no-unexpected-multiline': 'error',
  'getter-return': 'error', 'no-setter-return': 'error', 'for-direction': 'error', 'no-async-promise-executor': 'error',
  'no-new-native-nonconstructor': 'error', 'no-this-before-super': 'error', 'constructor-super': 'error',
};

async function main() {
  const { ESLint } = load('eslint'), globals = load('globals');
  const problems = [];
  const report = (file, line, col, msg) => problems.push(file + ':' + line + ':' + col + '  ' + msg);

  // ---------- Reihenfolge und Vollständigkeit ----------
  const html = fs.readFileSync(path.join(ROOT, 'templates/app.html'), 'utf8');
  const order = [...html.matchAll(/<script[^>]*\ssrc="(js\/[^"?]+)/g)].map((m) => m[1]).filter((f) => !f.startsWith('js/vendor/'));
  const sw = fs.readFileSync(path.join(ROOT, 'templates/sw.js'), 'utf8');
  const swFiles = new Set([...((sw.match(/const FILES = \[([\s\S]*?)\];/) || [])[1] || '').matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]));
  const onDisk = fs.readdirSync(path.join(ROOT, 'public/js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);
  for (const f of onDisk) if (!order.includes(f)) report('public/' + f, 1, 1, 'fehlt als <script> in templates/app.html');
  for (const f of order) {
    if (!fs.existsSync(path.join(ROOT, 'public', f))) report('templates/app.html', 1, 1, f + ' eingebunden, aber nicht vorhanden');
    if (!swFiles.has(f)) report('templates/sw.js', 1, 1, f + ' fehlt in FILES (offline nicht verfügbar)');
  }
  for (const f of html.matchAll(/<script[^>]*\ssrc="(js\/vendor\/[^"?]+)/g)) if (!swFiles.has(f[1])) report('templates/sw.js', 1, 1, f[1] + ' fehlt in FILES');

  // ---------- Spiel: alle Dateien zusammen ----------
  // Zeilenzuordnung: Zeile im Gesamttext → [Datei, Zeile]
  const map = [];
  let text = '';
  for (const f of order) {
    const src = fs.readFileSync(path.join(ROOT, 'public', f), 'utf8').replace(/\r\n/g, '\n');
    const lines = src.split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    lines.forEach((_, i) => map.push(['public/' + f, i + 1]));
    text += lines.join('\n') + '\n';
  }
  const where = (line) => map[line - 1] || ['(Gesamttext)', line];

  const lint = async (code, filePath, langGlobals) => {
    const eslint = new ESLint({
      cwd: ROOT, overrideConfigFile: true,
      overrideConfig: [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: langGlobals }, linterOptions: { reportUnusedDisableDirectives: 'off' }, rules: RULES }],
    });
    const [res] = await eslint.lintText(code, { filePath });
    return res.messages;
  };

  const gameGlobals = { ...globals.browser, THREE: 'readonly' };
  for (const m of await lint(text, path.join(ROOT, 'public/js/_alle.js'), gameGlobals)) {
    const [f, l] = where(m.line || 1);
    let hint = '';
    // doppelte globale Deklaration: auch die erste Stelle nennen (die Prüfung bricht hier ab, weitere Fehler erst danach)
    const dup = /Identifier '([\w$]+)' has already been declared/.exec(m.message);
    if (dup) {
      const re = new RegExp('^\\s*(?:const|let|var|function|async function|class)\\s+' + dup[1].replace(/\$/g, '\\$') + '\\b');
      const first = text.split('\n').findIndex((ln) => re.test(ln));
      if (first >= 0 && first + 1 !== m.line) { const [f0, l0] = where(first + 1); hint = ' – zuerst in ' + f0 + ':' + l0; }
    }
    report(f, l, m.column || 1, m.message + hint + (m.ruleId ? ' (' + m.ruleId + ')' : ''));
  }

  // ---------- Service Worker und Werkzeuge: einzeln ----------
  const single = [['templates/sw.js', globals.serviceworker]];
  for (const d of ['tools', 'tools/maps']) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.js')) single.push([d + '/' + f, globals.node]);
  for (const [f, g] of single) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
    // Werkzeuge reichen Code als Text in den Browser (page.evaluate): Namen des Spiels sind dort bekannt
    const extra = /page\.evaluate|waitForFunction/.test(code) ? Object.fromEntries([...text.matchAll(/^(?:const|let|var|function|async function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => [m[1], 'readonly'])) : {};
    for (const m of await lint(code, path.join(ROOT, f), { ...g, ...globals.browser, ...extra })) report(f, m.line || 1, m.column || 1, m.message + (m.ruleId ? ' (' + m.ruleId + ')' : ''));
  }

  if (problems.length) {
    for (const p of problems) console.log(p);
    console.log('\n' + problems.length + ' Fehler im JavaScript.');
    process.exit(1);
  }
  console.log('JavaScript ok: ' + order.length + ' Spieldateien (' + map.length + ' Zeilen) zusammen, ' + single.length + ' weitere einzeln geprüft.');
}

main().catch((e) => { console.error(e); process.exit(2); });
