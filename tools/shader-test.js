'use strict';
// Stockt im Spiel etwas, weil ein Shader erst beim ersten Gebrauch übersetzt wird? Geht durch Ansichten, Werkzeuge, Wetter, Tageszeiten,
// Ereignisse, Selbstfahren und Fahrzeuge und meldet jeden Shader, der nicht vorab angemeldet war (public/js/shader.js). Kleine halten das
// Bild 10 bis 30 ms an, große Sekunden. Abhilfe: einen Platzhalter mit denselben Angaben in S3.klein, S3.spaet oder S3.vorabRest eintragen.
// Mit einer Grafikkarte viel schneller: PG_GPU=1 node tools/shader-test.js   (PG_URL=… für einen laufenden Server)
const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, waitFor } = require('./testlib');

// Situationen: [Name, Code im Spiel]. W: Winter
const nah = (x, z, d, p = 0.5) => `Object.assign(S3.cam, { x: ${x}, z: ${z}, y: S3.groundH(${x}, ${z}), dist: ${d}, pitch: ${p}, follow: null });`;
const tipp = (a, b) => `UI.onTap(innerWidth * ${a}, innerHeight * ${b});`;
const SPIEL = (W) => [
  ['Überblick', nah('G.buildings[0].x', 'G.buildings[0].z', 900, 0.8)],
  ...['valley', 'land', 'food', 'snow', 'groom'].map((o) => ['Ansicht ' + o, `S3.setOverlay('${o}');`]), ['Ansicht aus', 'S3.setOverlay(null);'],
  ...Object.entries({ Hütte: "{ kind: 'building', type: 'huette' }", Schneekanone: "{ kind: 'building', type: 'kanone' }", Lift: "{ kind: 'lift', type: 'sessel4' }", Strecke: W ? "{ kind: 'path', type: 'piste', width: 40 }" : "{ kind: 'path', type: 'wander', width: 4 }", Seilrutsche: "{ kind: 'zip', type: 'zipline' }" })
    .map(([n, t]) => ['Werkzeug ' + n, `UI.cancelTool(); UI.setTool(${t}); ${tipp(0.5, 0.5)} await bild(2); ${tipp(0.6, 0.38)}`]), ['Werkzeug aus', 'UI.cancelTool();'],
  ['Gebäude ausgewählt', "S3.showGhost({ kind: 'sel', obj: G.buildings.find((b) => b.type === 'huette') || G.buildings[0] });"], ['Lift ausgewählt', "S3.showGhost({ kind: 'sel', obj: G.lifts[0] }); await bild(2); S3.clearGhost();"],
  ['Lift aus der Nähe', nah('G.lifts[0].a.x', 'G.lifts[0].a.z', 45, 0.25)], ['Gast aus der Nähe', `{ const s = G.skiers.find((s) => s.st === 'move'); if (s) { ${nah('s.x', 's.z', 30)} } }`],
  ...(W ? ['wolken', 'schnee', 'nebel', 'sturm', 'foehn'] : ['wolken', 'regen', 'gewitter', 'nebel']).map((w) => ['Wetter ' + w, `G.weather = '${w}'; G.wind = ${w === 'sturm' ? 90 : 20};`]), ['Sonne', "G.weather = 'sonne'; G.wind = 8;"],
  ['Dämmerung', 'G.time = 1035;'], ['Nacht im Dorf', `G.time = 1150; ${nah('VILLAGE.x', 'VILLAGE.z', 140, 0.3)}`], ['Mittag', 'G.time = 720;'],
  ...(W ? [['Lawine', `{ const q = G.paths.find((p) => p.type === 'piste').pts[2]; ${nah('q.x', 'q.z', 200)} avalancheAt(G, q.x, q.z, 'Test'); }`]] : []),
  ['Pistenrettung', `{ const s = G.skiers.find((s) => s.st === 'move'); if (s) injure(G, s, 'beim Test'); }`],
  ...Object.entries(W ? { rennen: 660, fackel: 1160, party: 930, konzert: 800 } : { konzert: 800, bergfest: 700, bikerace: 660 }).map(([e, t]) => ['Ereignis ' + e, `G.activeEvent = { id: '${e}', star: 1 }; G.time = ${t}; await bild(3); Show.watch(G); Input.fly && (Input.fly.t = Input.fly.dur);`]), ['Ereignis aus', 'G.activeEvent = null; G.time = 720;'],
  ['Feuerwerk', 'S3.firework(S3.cam.x, S3.cam.z);'], ['Fotomodus', 'Photo.open(); await bild(3); Photo.close();'],
  ['Selbstfahren', 'Ride.start(G.paths.find((p) => Ride.can(p))); await bild(3); if (!Ride.active) throw new Error("fährt nicht"); Ride.toggleView();'], ['Absteigen', 'Ride.stop();'],
];
const LAND = [['Fahrzeug von hinten', 'Fahrt.innen = false; Fahrt.hier(); await bild(3); if (!Ride.active) throw new Error("fährt nicht");'], ['Fahrersicht', 'Fahrt.ansicht(); for (let i = 0; i < 400 && Ride.r.fp !== Fahrt.innen; i++) await new Promise((f) => setTimeout(f, 50));'], ['Verkehr und Leute', 'for (let i = 0; i < 300 && !(Verkehr.N && !Verkehr.N.offen.length); i++) await new Promise((f) => setTimeout(f, 50)); await bild(5); if (!Verkehr.an) throw new Error("kein Verkehr");'], ['Fahrt nachts', 'G.time = 1150;'], ['Abgestiegen', 'Ride.stop();'],
  ['Pistenraupe', 'G.time = 660; Fahrt.hier("raupe"); await bild(3); if (!Ride.active || Ride.r.kfz !== "raupe") throw new Error("fährt nicht");'], ['Raupe präpariert', 'Raupe.werk(); Ride.keys.add("KeyW"); await new Promise((f) => setTimeout(f, 2500)); Ride.keys.clear();'], ['Raupe von hinten', 'Fahrt.ansicht(); await bild(3);'], ['Raupe verlassen', 'Ride.stop();']];

(async () => {
  const { chromium } = loadPlaywright(), R = reporter(), server = await startServer({ ADMIN_EMAILS: 'browser-test@example.invalid' }), browser = await chromium.launch({ args: process.env.PG_GPU ? [] : BROWSER_ARGS });
  const fehler = [];
  const lauf = async (was, starten, liste) => {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 400 }, locale: 'de-DE', serviceWorkers: 'block' })).newPage();
    page.on('pageerror', (e) => fehler.push(was + ': ' + e.message));
    // jeden Shader merken, der außerhalb von S3.anmelden entsteht
    await page.addInitScript(() => { window.SPAET = []; window.VORAB = 0; const W = WebGL2RenderingContext.prototype, l = W.linkProgram; W.linkProgram = function (p) { if (window.WACHE && !window.VORAB) window.SPAET.push(p); return l.call(this, p); }; });
    await login(page, server.url); await page.goto(server.url + '/');
    await waitFor(page, () => typeof Game !== 'undefined' && Game.demo && !Game.boot && Cloud.user, null, { timeout: 240000 });
    await page.evaluate(() => { $('#modal').hidden = true; S3.autoQ = false; Game.autoQuality = () => {}; S3.setQuality('mittel', false, true); UI.toast = () => {}; UI.eventPrompt = () => {}; });
    await page.evaluate(starten);
    await waitFor(page, () => !Game.demo && !Game.pre && !S3.warteU && $('#loading').hidden, null, { timeout: 240000 }); await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const f = S3.anmelden; S3.anmelden = function (...a) { window.VORAB++; try { return f.apply(this, a); } finally { window.VORAB--; } };
      window.bild = async (n) => { for (let i = 0; i < n; i++) { Game.lastInput = performance.now(); await new Promise((r) => requestAnimationFrame(r)); } }; Game.isIdle = () => false; window.WACHE = true;
    });
    for (const [name, code] of liste) {
      let was2 = ''; try { await page.evaluate('(async () => { const G = Game.G; ' + code + ' await bild(8); })()'); } catch (e) { was2 = e.message.split('\n')[0]; }
      const neu = await page.evaluate(() => {
        const E = S3.renderer.properties, L = window.SPAET.splice(0).map((p) => { const q = S3.renderer.info.programs.find((x) => x.program === p); let wo = ''; if (q) S3.scene.traverse((o) => { if (wo || !o.material) return; for (const m of [].concat(o.material)) { const P = E.get(m).programs; if (P && [...P.values()].includes(q)) { const n = Object.keys(S3).find((k) => S3[k] === m); wo = m.type + (n ? ' (S3.' + n + ')' : '') + (m.transparent ? ' durchsichtig' : '') + (m.side === 2 ? ' beidseitig' : ''); } } }); return wo || (q ? q.type : 'unbekannt'); });
        $('#modal').hidden = true; return [...new Set(L)];
      });
      R.check(was + ', ' + name, !neu.length && !was2, was2 || (neu.length ? 'erst beim Zeichnen übersetzt: ' + neu.join('; ') : 'kein neuer Shader'));
    }
    await page.context().close();
  };
  const spiel = (s) => `{ const G = Bench.buildGame(); G.sandbox = true; G.speed = 1; G.season = '${s}'; Game.use(G); G.tutorial = -1; Game.preBegin(); }`;
  try {
    await lauf('Winter', spiel('winter'), SPIEL(true)); await lauf('Sommer', spiel('summer'), SPIEL(false));
    await lauf('Landschaft', "Land.season = 'winter'; Land.start('donautal', 'Donautal');", LAND);
  } finally { await browser.close(); server.stop(); }
  R.check('keine Fehler im Spiel', !fehler.length, fehler.slice(0, 3).join(' | ') || 'keine'); R.finish();
})().catch((e) => { console.error(e); process.exit(1); });
