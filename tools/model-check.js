#!/usr/bin/env node
'use strict';
// Prüfwerkzeug für die 3D-Modelle (Entwicklungswerkzeug, läuft in der CI, keine Abhängigkeiten).
// 1. Zusammenhang: Bewegliche Modelle (Fahrzeuge, Figuren, Rettung, Pistenraupe) bestehen aus einem Stück. Jeder Aufruf
//    von GB.add/GB.quader/GB.round/GB.merge ist ein Teil; zwei Teile gelten als verbunden, wenn ihre Oberflächen sich auf EPS nahe
//    kommen oder durchdringen. Was übrig bleibt, sind „lose Gruppen“ mit Lage, Größe und Abstand zum Rest.
// 2. Dreiecksgrenzen: je Modell und Detailstufe eine Obergrenze (LIMITS); Überschreitung ist ein Fehler.
// Gebäude und Stationen sind von der Zusammenhangsprüfung ausgenommen (Tische, Schilder und Laternen stehen dort
// absichtlich frei); für sie gilt nur die Dreiecksgrenze.
//   node tools/model-check.js            alles
//   node tools/model-check.js sessel6    nur Modelle, deren Name das Wort enthält
// Ausgang 1 bei Fehlern.
const fs = require('fs'), path = require('path'), vm = require('vm');

const dir = path.join(__dirname, '..', 'public', 'js');
// Dreiecksgrenzen je Modellgruppe (siehe docs/umsetzung-grafik-modelle.md)
const LIMITS = {
  sessel: 850,          // makeCarrier, Sessel mit und ohne Haube
  kabine: 850,          // makeCarrier, Kabinen und Standseilbahn
  schlepp: 300,         // Teller und Schleppbügel
  fern: 36,             // makeCarrierLow, alle Fahrzeuge
  figur: 560,           // makeFigure je Pose
  figurFern: 60,        // makeFigureLow je Pose
  figurNah: 1200,       // makeFigureNear je Pose
  akja: 300, motorschlitten: 700, gelaendewagen: 900, heli: 1200, rodel: 200, // Pistenrettung (höchstens 6 bis 24 Stück)
  pistenraupe: 1300,
  sommerrodel: 480,     // makeCoaster (Schlitten der Sommerrodelbahn, höchstens 64 Stück)
  sesselNah: 2500, kabineNah: 2500, kabineNahGross: 3000, // makeCarrierNear (Funitel wie Kabine; 3S und Pendelbahn größer)
  stationTal: 6500, stationBerg: 5500, // makeTerminal (kuppelbare Bahnen), alle Stile
  station3S: 5000, // makeStation3S (Tal mit Anbau und Anstellgitter, Berg mit Stütze)
  baumFuell: 60, baumOrt: 2000,        // makeTreeFill je Art und Jahreszeit (Füllbäume im dichten Wald, bis zu einigen Hunderttausend Stück)
  hausEcht: 5000, hausGross: 8000, hausFern: 360, // STADT (Häuser nach Fotos in Fridingen und Mühlheim, je eines) und ihre Fernmodelle; hausGross: Hinteres Schloss, Pilgerheim
  fahrzeugFest: 11000, raupeFest: 16000, fahrzeugTeil: 6500, fahrzeugPerson: 8000,  // makeSkidoo, makeQuad (fahren.js): das eine gefahrene Fahrzeug, geparkt höchstens eines je Garage
  autoNah: 6000, autoMittel: 2200, autoFern: 700, // makeAuto je Stufe (geparkte Autos: höchstens 24 nah, 140 mittel, 300 fern; Verkehr: 60 mittel)
  linienbusNah: 7800, linienbusMittel: 2600, fussNah: 14800, fussFern: 4000, // makeLinienbus, makeLeute (verkehr.js, nur beim Fahren: höchstens 2 Busse und 26 Leute, fein bis 24 m)
  busch: 40,            // makeShrub (Laubbusch am Waldsaum und Ufer)
};
const ctx = { console: { log: console.log, warn() {}, error: console.error }, Math, performance, setTimeout, LIMITS };
ctx.self = ctx; ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'vendor', 'three.min.js'), 'utf8'), ctx);
const src = ['util', 'data', 'maps', 'formen', 'fassaden', 'fassaden2', 'fassaden3', 'terrain', 'world', 'nav', 'sim', 'models', 'fridingen', 'muehlheim', 'anlagen', 'beuron', 'autos', 'fahrzeuge', 'passanten'].map((f) => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n;\n');

const harness = `
;(function () {
  // Teile mitschreiben: Bereich der Dreiecke je add/round/merge (verschachtelte Aufrufe zählen nur außen)
  let depth = 0;
  const note = (fn) => function (...a) {
    const s = this.pos.length / 9; depth++;
    let r; try { r = fn.apply(this, a); } finally { depth--; }
    if (!depth) (this.parts || (this.parts = [])).push([s, this.pos.length / 9]);
    return r;
  };
  for (const k of ['add', 'quader', 'round', 'merge']) GB.prototype[k] = note(GB.prototype[k]);
  const build0 = GB.prototype.build;
  GB.prototype.build = function () { const g = build0.call(this); g.userData.parts = this.parts || []; return g; };

  const EPS = 0.02; // Meter im Modell
  const tri = new THREE.Triangle(), cp = new THREE.Vector3();
  function analyse(geos) {
    const parts = [];
    for (const g of geos) {
      if (!g) continue;
      const P = g.attributes.position.array;
      for (const [s, e] of g.userData.parts) {
        if (e <= s) continue;
        const T = [], bb = new THREE.Box3();
        for (let t = s; t < e; t++) {
          const v = [0, 3, 6].map((o) => new THREE.Vector3(P[t * 9 + o], P[t * 9 + o + 1], P[t * 9 + o + 2]));
          T.push(v); for (const q of v) bb.expandByPoint(q);
        }
        parts.push({ T, bb, S: null });
      }
    }
    // Abtastpunkte auf der Oberfläche erst bei Bedarf: kleine Teile fein, große Flächen grob (der Kontakt wird von
    // der Seite des kleineren Teils gefunden, deshalb reicht das)
    const samples = (A) => {
      if (A.S) return A.S;
      const size = A.bb.getSize(new THREE.Vector3()), step = Math.min(0.3, Math.max(0.03, Math.max(size.x, size.y, size.z) / 10));
      const S = [];
      for (const [a, b, c] of A.T) {
        const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / step));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
          const u = i / n, w = j / n;
          S.push(new THREE.Vector3(a.x + (b.x - a.x) * u + (c.x - a.x) * w, a.y + (b.y - a.y) * u + (c.y - a.y) * w, a.z + (b.z - a.z) * u + (c.z - a.z) * w));
        }
      }
      return (A.S = S);
    };
    // kleinster Abstand der Abtastpunkte von A zu den Dreiecken von B (bricht ab, sobald EPS unterschritten ist)
    const dist = (A, B) => {
      let m = 1e9;
      for (const p of samples(A)) {
        if (B.bb.distanceToPoint(p) > Math.min(m, 3)) continue;
        for (const [a, b, c] of B.T) { tri.set(a, b, c); tri.closestPointToPoint(p, cp); const d = cp.distanceTo(p); if (d < m) { m = d; if (m < EPS) return m; } }
      }
      return m;
    };
    // durchdringen sich die Teile? (eine Kante von A sticht durch ein Dreieck von B) – findet auch Durchdringungen
    // großer Teile, deren Abtastpunkte zu weit auseinander liegen
    const ray = new THREE.Ray(), hit = new THREE.Vector3(), dir = new THREE.Vector3();
    const pierce = (A, B) => {
      for (const t of A.T) for (let k = 0; k < 3; k++) {
        const p = t[k], q = t[(k + 1) % 3], len = dir.subVectors(q, p).length();
        if (len < 1e-6) continue;
        ray.set(p, dir.multiplyScalar(1 / len));
        if (!ray.intersectsBox(B.bb)) continue;
        for (const [a, b, c] of B.T) if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(p) <= len + EPS) return true;
      }
      return false;
    };
    // liegt Punkt p im geschlossenen Teil? (Strahl in leicht schiefer Richtung, ungerade Trefferzahl = innen)
    const inside = (Pt, p) => {
      let hits = 0; const ray = new THREE.Ray(p, new THREE.Vector3(1, 0.0137, 0.0071).normalize()), o = new THREE.Vector3();
      for (const [a, b, c] of Pt.T) if (ray.intersectTriangle(a, b, c, false, o)) hits++;
      return hits % 2 === 1;
    };
    const n = parts.length, D = Array.from({ length: n }, () => new Float32Array(n).fill(1e9));
    // schon verbundene Paare (Union-Find) nicht mehr messen: spart bei Modellen mit vielen Teilen die meiste Zeit
    const uf = Array.from({ length: n }, (_, i) => i), find = (i) => { while (uf[i] !== i) i = uf[i] = uf[uf[i]]; return i; };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (find(i) === find(j)) { D[i][j] = D[j][i] = 0; continue; }
      const a = parts[i].bb, b = parts[j].bb;
      const gap = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y, a.min.z - b.max.z, b.min.z - a.max.z, 0);
      let d;
      if (gap > EPS) d = gap; // Hüllquader weiter auseinander als EPS: sicher nicht verbunden (Lücke mindestens gap)
      else {
        // erst vom kleineren Teil aus abtasten
        const [A, B] = parts[i].T.length <= parts[j].T.length ? [parts[i], parts[j]] : [parts[j], parts[i]];
        d = gap === 0 && (pierce(A, B) || pierce(B, A)) ? 0 : dist(A, B);
        if (d > EPS) d = Math.min(d, dist(B, A));
        // ein Teil steckt ganz im anderen (keine Flächen nah beieinander)
        if (d > EPS && gap === 0) {
          const ci = a.getCenter(new THREE.Vector3()), cj = b.getCenter(new THREE.Vector3());
          if ((b.containsPoint(ci) && inside(parts[j], ci)) || (a.containsPoint(cj) && inside(parts[i], cj))) d = 0;
        }
      }
      D[i][j] = D[j][i] = d;
      if (d <= EPS) uf[find(i)] = find(j);
    }
    // zusammenhängende Gruppen
    const grp = new Int32Array(n).fill(-1); let ng = 0;
    for (let i = 0; i < n; i++) {
      if (grp[i] >= 0) continue;
      const q = [i]; grp[i] = ng;
      while (q.length) { const k = q.pop(); for (let j = 0; j < n; j++) if (grp[j] < 0 && D[k][j] <= EPS) { grp[j] = ng; q.push(j); } }
      ng++;
    }
    const groups = [];
    for (let g = 0; g < ng; g++) {
      const bb = new THREE.Box3(); let tris = 0, cnt = 0, gap = 1e9;
      for (let i = 0; i < n; i++) {
        if (grp[i] !== g) continue;
        bb.union(parts[i].bb); tris += parts[i].T.length; cnt++;
        for (let j = 0; j < n; j++) if (grp[j] !== g && D[i][j] < gap) gap = D[i][j];
      }
      groups.push({ n: cnt, tris, gap, c: bb.getCenter(new THREE.Vector3()), s: bb.getSize(new THREE.Vector3()) });
    }
    groups.sort((a, b) => b.tris - a.tris);
    return { parts: n, groups };
  }
  const triCount = (geos) => geos.reduce((s, g) => s + (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0), 0);

  const out = [], f = (v) => v.toFixed(2);
  let bad = 0;
  // name: Anzeige; geos: Geometrien; limit: Schlüssel in LIMITS; connect: Zusammenhang prüfen
  const check = (name, geos, limit, connect = true) => {
    if (ONLY && !name.toLowerCase().includes(ONLY)) return;
    const tris = triCount(geos), max = LIMITS[limit], over = max !== undefined && tris > max;
    const r = connect ? analyse(geos) : null, loose = r && r.groups.length > 1;
    if (over || loose) bad++;
    out.push((over || loose ? '✘ ' : '✔ ') + name + ': ' + tris + ' Dreiecke' + (max !== undefined ? ' (Grenze ' + max + ')' : '') + (r ? ', ' + r.parts + ' Teile, ' + r.groups.length + ' Gruppe(n)' : ''));
    if (over) out.push('    zu viele Dreiecke: ' + tris + ' > ' + max + ' (' + limit + ')');
    if (loose) r.groups.slice(1).forEach((g) => out.push('    lose: ' + g.n + ' Teil(e), Mitte x ' + f(g.c.x) + ' y ' + f(g.c.y) + ' z ' + f(g.c.z) + ', Größe ' + f(g.s.x) + '×' + f(g.s.y) + '×' + f(g.s.z) + ', Lücke ' + (g.gap * 100).toFixed(0) + ' cm'));
  };
  for (const type of Object.keys(LIFTS)) {
    const d = LIFTS[type];
    if (d.carrier === 'belt') continue;
    const grp = d.carrier === 'chair' || d.carrier === 'kombi' ? 'sessel' : d.carrier === 'tbar' || d.carrier === 'plate' ? 'schlepp' : 'kabine';
    for (const hood of (d.opts || []).includes('hood') ? [false, true] : [false]) {
      const c = makeCarrier(type, null, hood);
      check(type + (hood ? ' mit Haube' : ''), [c.body, c.glass], grp);
    }
    check(type + ' fern', [makeCarrierLow(type, null)], 'fern', false);
    for (const hood of (d.opts || []).includes('hood') ? [false, true] : [false]) {
      const nm = makeCarrierNear(type, null, hood, hood);
      if (nm) check(type + (hood ? ' mit Haube und Heizung' : '') + ' nah', [nm.body, nm.glass], grp === 'sessel' ? 'sesselNah' : d.carrier === 'tri' || d.carrier === 'tram' ? 'kabineNahGross' : 'kabineNah');
    }
  }
  for (const p of ['ski', 'stand', 'walk', 'tour', 'sit', 'seat', 'bar', 'bike', 'fallen']) {
    const m = makeFigure(p); check('Figur ' + p, [m.jacket, m.other], 'figur');
    const l = makeFigureLow(p); check('Figur ' + p + ' fern', [l.jacket, l.other], 'figurFern', false);
    const n = makeFigureNear(p); check('Figur ' + p + ' nah', [n.jacket, n.other], 'figurNah');
  }
  check('Akja', [makeAkja()], 'akja'); check('Motorschlitten', [makeSnowmobile()], 'motorschlitten'); check('Geländewagen', [makeRescueCar()], 'gelaendewagen');
  for (let k = 0; k < TREE_KINDS; k++) for (const w of [false, true]) check('Füllbaum ' + k + (w ? ' Winter' : ' Sommer'), [makeTreeFill(k, w)], 'baumFuell', false);
  for (const w of [false, true]) check('Ortsbaum' + (w ? ' Winter' : ' Sommer'), [makeTreeOrt(w)], 'baumOrt', false);
  for (const id in STADT) { const m = STADT[id](), f = fridFern(id); check('Haus ' + id, [m.body, m.roof, m.win], ['hinteres_m', 'pilger_o', 'knopf_f'].includes(id) ? 'hausGross' : 'hausEcht', false); check('Haus ' + id + ' fern', [f.body, f.roof, f.win], 'hausFern', false); }
  for (const a of AUTO_ARTEN) [0, 1, 2].forEach((s) => { const m = makeAuto(a, s); check('Auto ' + a + [' nah', ' mittel', ' fern'][s], [m.lack, m.rest], ['autoNah', 'autoMittel', 'autoFern'][s], false); });
  for (const [n, f] of [['Skidoo', makeSkidoo], ['Quad', makeQuad]]) { const m = f(); for (const k in m) [].concat(m[k]).forEach((g, i) => { if (g) check(n + ' ' + k + (Array.isArray(m[k]) ? ' ' + i : ''), [g], k === 'fest' ? 'fahrzeugFest' : k === 'beine' ? 'fahrzeugPerson' : 'fahrzeugTeil', k === 'fest'); }); }
  { const m = makeRaupe(); for (const k in m) if (k !== 'gelenk') [].concat(m[k]).forEach((g, i) => check('Raupe ' + k + (Array.isArray(m[k]) ? ' ' + i : ''), [g], k === 'fest' ? 'raupeFest' : 'fahrzeugPerson', ['schild', 'fraese'].includes(k))); }
  // fahrbare Autos: Innenraum und Haube sind für sich lose Teile (Sitze, Spiegel), nur die Dreiecke zählen
  for (const a of AUTO_ARTEN) { const m = makeFahrAuto(a, 0xffffff, a === 'kombi'); for (const k in m) check('Fahrauto ' + a + ' ' + k, [].concat(m[k]), k === 'fest' ? 'fahrzeugFest' : 'fahrzeugPerson', false); }
  for (const s of [0, 1]) { const m = makeLinienbus(s); check('Linienbus' + [' nah', ' mittel'][s], [m.lack, m.rest, m.rad, m.rad, m.rad, m.rad].filter(Boolean), ['linienbusNah', 'linienbusMittel'][s], false); }
  for (const w of [false, true]) for (const n of [1, 0]) { const T = makeLeute(w, n); for (const [a, k] of [[0, 0], [0, 1], [2, 2], [1, 3], [0, 4], [0, 5]]) check('Fußgänger ' + k + (w ? ' Winter' : ' Sommer') + (n ? '' : ' fern'), [T.rumpf[a], T.kopf[k], T.be, T.os, T.os, T.us, T.us, T.st, T.st, T.oa, T.oa, T.ua, T.ua], n ? 'fussNah' : 'fussFern', false); }
  check('Laubbusch', [makeShrub()], 'busch', false);
  check('Heli', [makeHeli()], 'heli'); check('Rodel', [makeSled()], 'rodel'); check('Sommerrodel', [makeCoaster()], 'sommerrodel'); check('Pistenraupe', [makeCat()], 'pistenraupe');
  // GB.merge mit einer Vorlage, deren Ecken geteilt sind (S3.teilen setzt einen Index, sobald sie auch als Instanz dient): muss dasselbe
  // ergeben wie ohne. Sonst steht vor der Garage eine zerrissene Pistenraupe
  {
    const g = makeCat(), n = g.attributes.position.count, h = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n; i++) I.push(n - 1 - i);
    for (const k in g.attributes) { const a = g.attributes[k], w = a.itemSize, r = new Float32Array(n * w); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) r[i * w + j] = a.array[(n - 1 - i) * w + j]; h.setAttribute(k, new THREE.BufferAttribute(r, w)); }
    h.setIndex(I); const q = [g, h].map((x) => { const B = new GB(); B.merge(x, B.mat(1, 2, 3, 0.4)); return [B.pos, B.nor, B.col].join(); });
    if (q[0] !== q[1]) { bad++; out.push('✗ GB.merge: Vorlage mit geteilten Ecken wird falsch eingefügt'); }
  }
  // Stationen: nur Dreiecksgrenze (Schilder, Säulen und Laternen stehen absichtlich frei)
  for (const type of Object.keys(LIFTS)) {
    if (LIFTS[type].station !== 'modern') continue;
    STATION_STYLES.forEach((st, s) => {
      if (type !== 'sessel8' && s !== 1) return; // Stile ändern nur die Nase: alle Stile am breitesten Typ, sonst „Silber“ (meiste Dreiecke)
      for (const [top, thr] of [[false, false], [true, false], [true, true]]) {
        const m = makeStation(type, top, null, s, thr);
        check('Station ' + type + (top ? ' Berg' : ' Tal') + (thr ? ' Durchfahrt' : '') + ' ' + st.name, [m.body, m.roof, m.win, m.glass], top ? 'stationBerg' : 'stationTal', false);
      }
    });
  }
  for (const [top, thr] of [[false, false], [true, false], [true, true]]) {
    const m = makeStation('dreis', top, null, 0, thr);
    check('Station dreis' + (top ? ' Berg' : ' Tal') + (thr ? ' Durchfahrt' : ''), [m.body, m.roof, m.win, m.glass], 'station3S', false);
  }
  return { out, bad };
})()`;
ctx.ONLY = process.argv[2] ? process.argv[2].toLowerCase() : null;
const t0 = Date.now();
const res = vm.runInContext(src + harness, ctx);
console.log(res.out.join('\n'));
console.log('\n' + (res.bad ? res.bad + ' Modell(e) mit Fehlern (lose Teile oder zu viele Dreiecke)' : 'Alle Modelle zusammenhängend und innerhalb der Dreiecksgrenzen') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
process.exit(res.bad ? 1 : 0);
