#!/usr/bin/env node
'use strict';
// Abnahmetest „Spielauswertung“ – Entwicklungswerkzeug, nicht Teil des Spiels.
// Spielt im echten Spiel eine kurze Karriere (Bauversuche, ein Betriebstag, Prämien, Grafikstufe, Grafikverlust, Seite
// schließen) und liest danach, was der Server gespeichert hat:
//   1. alle Ereignisse kommen an, mit den erwarteten Angaben
//   2. jedes gesendete Feld ist in TYPES (src/Track.php) beschrieben, sonst fehlt es in LIESMICH.md
//   3. Einnahmen und Kosten nach Quelle ergeben zusammen die Tageswerte (eine neue Quelle wurde nicht vergessen)
// Aufruf: node tools/track-test.js   (startet immer einen eigenen Server; Playwright mit Chromium nötig)

const fs = require('fs'), path = require('path'), cp = require('child_process');
const { loadPlaywright, startServer, BROWSER_ARGS, reporter, login, waitFor } = require('./testlib');

const ROOT = path.join(__dirname, '..');
const TYPES = JSON.parse(cp.execFileSync('php', ['-r', 'require "src/Track.php"; echo json_encode(array_map(fn($t) => array_keys($t[1]), App\\Track::TYPES));'], { cwd: ROOT }));
const GAME_TYPES = [.../TRACK_TYPES = \[([^\]]*)\]/.exec(fs.readFileSync(path.join(ROOT, 'public/js/track.js'), 'utf8'))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);

(async () => {
  delete process.env.PG_URL;
  const rep = reporter(), { check } = rep, t0 = Date.now(), at = [], mark = (n) => at.push(n + ' ' + ((Date.now() - t0) / 1000).toFixed(0));
  const missing = [...GAME_TYPES.filter((t) => !TYPES[t]), ...Object.keys(TYPES).filter((t) => !GAME_TYPES.includes(t))];
  check('Ereignistypen: Spiel und Server kennen dieselben', !missing.length, missing.join(', ') || GAME_TYPES.length + ' Typen');

  const { chromium } = loadPlaywright();
  const server = await startServer();
  fs.mkdirSync(path.join(server.data, 'track'), { recursive: true });
  fs.writeFileSync(path.join(server.data, 'track', 'an'), '1');
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  try {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 }, serviceWorkers: 'block' })).newPage();
    await login(page, server.url);
    await page.goto(server.url + '/');
    await waitFor(page, () => typeof Game !== 'undefined' && S3.renderer && !Game.boot, null, { timeout: 120000 });
    await page.evaluate(() => { S3.autoQ = false; S3.setQuality('niedrig', false, true); Game.start('karriere', null, false); });
    await waitFor(page, () => Game.G && !Game.demo && S3.G === Game.G && S3.terrainTiles && !Game.pre, null, { timeout: 300000, polling: 500 });
    await page.evaluate(() => { Game.G.speed = 0; Game.G.tutorial = -1; Game.G.money = 5e6; Game.G.owned.fill(true); UI.cancelTool(); });

    mark('Spiel offen');
    // Bauversuch mit Fehler, der stehen bleibt, dann abbrechen; danach eine Hütte bauen
    await page.evaluate(() => { UI.setTool({ kind: 'lift', type: 'schlepp', pts: [] }); UI.tool.plan = { ok: false, err: 'Zu lang für diesen Lift.', cost: 0 }; for (let i = 0; i < 20; i++) Track.plan(UI.tool); });
    await page.waitForTimeout(3300);
    await page.evaluate(() => { for (let i = 0; i < 20; i++) Track.plan(UI.tool); UI.cancelTool(); });
    await page.waitForTimeout(1200);
    const built = await page.evaluate(() => {
      for (let z = 4700; z > 3600; z -= 100) for (let x = 2800; x < 3700; x += 100) {
        const p = planBuilding(Game.G, 'huette', x, z, 0);
        if (p.ok) { UI.setTool({ kind: 'building', type: 'huette' }); UI.tool.plan = p; UI.hint(); return true; }
      }
      return false;
    });
    await page.waitForTimeout(1300);
    await page.evaluate(() => { UI.confirm(); });
    await page.waitForTimeout(1200);

    // ein Betriebstag mit Gästen, danach Prämien abholen
    await page.evaluate(() => {
      const G = Game.G; Bench.layout(G); buildNav(G); updatePathStatus(G); computePlan(G); S3.syncAll();
      G.money = 5e6; startVillageProject(G, 'bus');
      const d = G.history.length; for (let n = 0; G.history.length === d && n < 2e5; n++) step(G, 0.25);
      if (G.village.proj) progressBuild(G, 99);
      UI.claimAll();
      document.querySelectorAll('#modal button').forEach((b) => b.click());
    });
    mark('Tag gespielt');
    // Grafikstufe und „Akku sparen“ über die Knöpfe im Menü
    await page.evaluate(() => {
      document.querySelector('#modal').hidden = true; UI.openMenu('game');
      const hit = (re) => { const b = [...document.querySelectorAll('#sheet button')].find((e) => re.test(e.textContent)); if (b) b.click(); return !!b; };
      hit(/^(● )?Minimal$/); hit(/Akku sparen aus/); UI.closeSheet();
    });
    await page.waitForTimeout(1200);
    await page.evaluate(() => new Promise((r) => { const x = S3.renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => { x.restoreContext(); r(); }, 500); }));
    await waitFor(page, () => !Game.ctxLost, null, { timeout: 20000 });
    await page.evaluate(() => UI.setTool({ kind: 'lift', type: 'schlepp', pts: [] }));
    await page.goto('about:blank'); // Seite verlassen
    await new Promise((r) => setTimeout(r, 1000));

    const dir = path.join(server.data, 'track');
    const pk = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
    const ev = pk.flatMap((p) => p.ev), of = (t, f) => ev.filter((e) => e[1] === t && (!f || f(e[3]))).map((e) => e[3]), show = (o) => (o ? JSON.stringify(o) : 'fehlt');
    const undoc = new Set(); for (const [, t, , d] of ev) if (t !== 'ui') for (const k in d) if (!TYPES[t].includes(k)) undoc.add(t + '.' + k);
    check('Jedes gesendete Feld ist in TYPES beschrieben', ev.length > 10 && !undoc.size, [...undoc].join(', ') || ev.length + ' Ereignisse in ' + pk.length + ' Paketen');

    const st = of('start')[0];
    check('Start: Betriebssystem und „Akku sparen“', !!st && /^(linux|mac|windows)$/.test(st.os) && st.sparen === false, show(st));
    const ab = of('werkzeug', (d) => d.ende === 'abbruch')[0], ne = of('nein', (d) => d.was === 'lift');
    check('Bauversuch abgebrochen: wie lange der Fehler stand', !!ab && ab.was === 'lift' && ab.fehler.laenge >= 2 && ab.zuletzt === 'laenge', show(ab));
    check('Ablehnung zählt einmal, nicht je Auffrischung', ne.length === 1 && ne[0].n === 1, ne.map(show).join(' '));
    const ge = of('werkzeug', (d) => d.ende === 'gebaut')[0];
    check('Bauversuch gebaut', built && !!ge && ge.typ === 'huette' && ge.gebaut === 1, show(ge));
    const tag = of('tag', (d) => d.gaeste > 0)[0], sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
    check('Tag: Einnahmen nach Quelle ergeben die Tageseinnahmen', !!tag && Math.abs(sum(tag.quellen) - tag.ein) <= 12 && tag.quellen.tickets > 0, tag ? sum(tag.quellen) + ' / ' + tag.ein + ' ' + show(tag.quellen) : 'kein Tag');
    check('Tag: Kosten nach Art ergeben die Tageskosten', !!tag && Math.abs(sum(tag.kosten) - tag.aus) <= 12, tag ? sum(tag.kosten) + ' / ' + tag.aus + ' ' + show(tag.kosten) : 'kein Tag');
    check('Tag: Beschwerden als Anteil der Gäste, Ticketpreis', !!tag && Object.values(tag.klagen).every((v) => v > 0 && v <= 100) && tag.besch.every((k) => tag.klagen[k] > 0) && tag.preis > 0, tag ? show(tag.klagen) + ', Top ' + tag.besch : 'kein Tag');
    const dorf = of('bau', (d) => d.aktion === 'fertig' && d.art === 'dorf')[0];
    check('Dorfprojekt fertig: mit Typ', !!dorf && dorf.typ === 'bus', show(dorf));
    const pr = of('ziel', (d) => d.art === 'praemie');
    check('Prämien abgeholt: Ziel und Betrag', pr.length > 0 && pr.some((d) => d.geld > 0), pr.length + ' Prämien, z. B. ' + show(pr[0]));
    const wa = of('technik', (d) => d.art === 'wahl')[0], sp = of('technik', (d) => d.art === 'sparen')[0];
    check('Grafikstufe von Hand gewählt, „Akku sparen“ umgeschaltet', !!wa && wa.grafik === 'minimal' && !!sp && sp.an === true, show(wa) + ' ' + show(sp));
    check('… und nicht zusätzlich als automatische Umstellung', !of('technik', (d) => d.art === 'grafik').length, of('technik', (d) => d.art === 'grafik').length + ' Umstellungen');
    const kx = of('technik', (d) => d.art === 'kontext')[0];
    check('Grafikverlust mit Speicherwerten', !!kx && kx.geomb > 0 && kx.tex > 0 && kx.splat > 0 && kx.nr === 1 && kx.grafik === 'minimal', show(kx));
    const en = of('ende');
    check('Seite verlassen: was offen war und wie lange gespielt', en.length > 0 && en[en.length - 1].offen === 'werkzeug' && en[en.length - 1].typ === 'schlepp' && en[en.length - 1].sek > 5, en.map(show).join(' '));
  } catch (e) {
    check('Test lief durch', false, e.message.split('\n')[0]);
  } finally {
    await browser.close(); server.stop();
    console.log('(Sekunden: ' + at.join(', ') + ')');
  }
  rep.finish();
})();
