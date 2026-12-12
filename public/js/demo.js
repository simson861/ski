'use strict';
// Vorführ-Skigebiet für den Startbildschirm: ein voll ausgebautes Gebiet auf dem Fantasieberg mit Liften, Pisten,
// Hütten, Hotels, Schneekanonen, Flutlicht und großem Dorf. Die Gäste laufen in der Simulation – die Uhr steht dabei
// still (Mittag), damit das Bild immer belebt bleibt. Alles wird beim Start erzeugt, nichts gespeichert.

function buildDemo(D) {
  const r = mulberry32(4711);
  const P = (x, z) => ({ x, z });
  const lift = (type, ax, az, bx, bz) => { const p = planLift(D, type, P(ax, az), P(bx, bz)); return p.ok ? buildLift(D, p) : null; };
  // Bergstation (etwas oberhalb, dort docken Pisten an) und Talstation
  const top = (l) => P(l.b.x + l.g.dx * 30, l.b.z + l.g.dz * 30);
  const bot = (l) => P(l.a.x, l.a.z);
  const snapped = (q) => snapAny(D, q.x, q.z, 'piste', 60) || q;
  // Piste von a nach b: Zwischenpunkte mit seitlichem Schwung, mehrere Versuche, bis sie gültig ist
  const piste = (from, to, width, amp) => {
    const a = snapped(from), b = snapped(to);
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    const n = Math.max(2, Math.round(len / 260));
    for (let t = 0; t < 14; t++) {
      const A = amp * (t < 7 ? 1 : 0.5) * (t % 2 ? -1 : 1) * (1 + 0.15 * t), ph = r() * Math.PI;
      const ctrl = [[a.x, a.z]];
      for (let i = 1; i < n; i++) { const f = i / n, o = Math.sin(f * Math.PI * 1.5 + ph) * A * Math.sin(f * Math.PI); ctrl.push([a.x + dx * f + nx * o, a.z + dz * f + nz * o]); }
      ctrl.push([b.x, b.z]);
      const p = planPath(D, 'piste', ctrl, width);
      if (p.ok) return buildPath(D, p);
    }
    return null;
  };
  // Piste über feste Wegpunkte (z. B. durch die Lücke im Felsband)
  const via = (pts, width) => {
    for (let t = 0; t < 16; t++) {
      const j = t ? 25 + t * 6 : 0;
      const ctrl = pts.map((q, i) => (i === 0 || i === pts.length - 1 ? snapped(q) : P(q.x + (r() - 0.5) * j, q.z + (r() - 0.5) * j))).map((q) => [q.x, q.z]);
      const p = planPath(D, 'piste', ctrl, width);
      if (p.ok) return buildPath(D, p);
    }
    return null;
  };
  // Gebäude möglichst nahe am Wunschort (spiralförmig suchen), optional gleich ausgebaut
  const house = (type, q, lv) => {
    if (!q) return null;
    const rot = r() * Math.PI * 2;
    for (let k = 0; k < 60; k++) {
      const a = k * 2.4, d = k * 14;
      const x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
      // Gastronomie, Spielplatz und Aussicht nur dort, wo Gäste vorbeikommen (Wegenetz wird vorher gebaut)
      if ((BUILDINGS[type].cat === 'gastro' || type === 'aussicht') && D.nav && !spotOnRoute(D, type, x, z)) continue;
      const p = planBuildingX(D, type, x, z, rot, null, false);
      if (p.ok) { const b = placeBuilding(D, p); if (lv) b.level = Math.min(lv, maxLevel(type)); return b; }
    }
    return null;
  };
  // kleine Anlagen am Pistenrand entlang, abwechselnd links und rechts
  const along = (type, path, every) => {
    if (!path) return;
    let acc = every / 2, side = 1;
    for (let k = 1; k < path.pts.length; k++) {
      const q = path.pts[k], q0 = path.pts[k - 1], dx = q.x - q0.x, dz = q.z - q0.z, l = Math.hypot(dx, dz) || 1;
      acc += l;
      if (acc < every) continue;
      const off = (path.width / 2 + 3) * side;
      const pl = planBuildingX(D, type, q.x - dz / l * off, q.z + dx / l * off, Math.atan2(dx, dz), null, false);
      if (pl.ok) { const b = placeBuilding(D, pl); b.level = maxLevel(type); acc = 0; side = -side; }
    }
  };

  // Lifte: drei Talbahnen, darüber Sessel- und Schlepplifte, ganz oben eine 3S-Bahn durch die Lücke im Felsband
  const g1 = lift('gondel', 3160, 5020, 3050, 3300);
  const w1 = lift('sessel6', 1700, 4850, 1500, 3300);
  const e1 = lift('sessel8', 4700, 4850, 4900, 3300);
  const up = lift('dreis', 2650, 3050, 2000, 1150);
  const w2 = lift('sessel4', 1450, 3250, 1650, 2200);
  const e2 = lift('sessel6', 4950, 3200, 5300, 1850);
  const e3 = lift('sessel4', 3800, 3600, 4100, 2350);
  const sl = lift('schlepp', 2250, 3700, 2350, 2700);
  // Pisten: jede Bergstation zurück zur Talstation, dazu Verbindungen und eine breite Talabfahrt
  const runs = [];
  for (const l of [g1, w1, e1, w2, e2, e3, sl]) if (l) runs.push(piste(top(l), bot(l), 34, 160));
  if (up) {
    runs.push(via([top(up), P(2050, 1500), P(2250, 1900), P(2450, 2400), bot(up)], 38));
    if (g1) runs.push(via([top(up), P(1950, 1450), P(2150, 2000), P(2500, 2600), P(2900, 3100), top(g1)], 32));
  }
  const valleyRun = g1 && piste(top(g1), P(3380, 4900), 44, 140); // endet im Talboden
  if (g1 && w1) runs.push(piste(top(g1), bot(w1), 30, 120));
  if (g1 && e1) runs.push(piste(top(g1), bot(e1), 30, 120));
  if (w2 && w1) runs.push(piste(top(w2), bot(w1), 30, 150));
  if (e2 && e1) runs.push(piste(top(e2), bot(e1), 30, 150));
  if (e3 && e1) runs.push(piste(top(e3), bot(e1), 30, 150));
  if (e3 && g1) runs.push(piste(top(e3), bot(g1), 34, 150));
  // Gastronomie und Aussicht an den Bergstationen
  const at = (l, d = 45) => l && P(l.b.x + l.g.dx * d, l.b.z + l.g.dz * d);
  buildNav(D); // für spotOnRoute: Hütten an die Pisten
  house('restaurant', at(g1), 3); house('kiosk', at(g1, -80), 2);
  house('restaurant', at(up), 3); house('aussicht', at(up, 140), 3); house('sprengmast', at(up, 220));
  house('huette', at(w1), 2); house('huette', at(e1), 3); house('huette', at(e2), 2); house('huette', at(w2), 1); house('kiosk', at(e3), 1);
  // lange Pisten ohne Hütte in der Mitte: eine Hütte auf halber Strecke (sonst fehlt den Gästen dort mittags das Essen)
  for (const p of D.paths.filter((q) => q.type === 'piste' && q.len > 1200)) {
    const m = p.pts[Math.floor(p.pts.length / 2)];
    if (D.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro' && !BUILDINGS[b.type].apres && Math.hypot(b.x - m.x, b.z - m.z) < 450)) continue;
    house('huette', P(m.x + p.width / 2 + 14, m.z), 3);
  }
  // Tal: Après-Ski, Verleih, Skischule, Parkplätze, Hotels
  house('schirmbar', P(3350, 4900), 3); house('gaudialm', P(1800, 5080), 2); house('schirmbar', P(4800, 5000), 2); house('verleih', P(2950, 4950), 3); house('skischule', P(2800, 4850), 2);
  house('parkplatz', P(3650, 5050), 4); house('parkplatz', P(2550, 5100), 1);
  house('hotel', P(3900, 5300), 3); house('hotel', P(2450, 5350), 2); house('hotel', P(4300, 5150), 1); house('hotel', P(1900, 5150), 2);
  // Technik am Berg
  house('pistenraupe', P(2750, 3450), 3); house('rettung', P(3250, 3450), 3); house('teich', P(2450, 3350), 3);
  // Schneekanonen an den Pisten, Flutlicht an der Talabfahrt
  for (const p of runs.filter(Boolean).slice(0, 8)) along('kanone', p, 240);
  along('flutlicht', valleyRun, 130); along('kanone', valleyRun, 260);
  // Dorf voll ausgebaut (Skibus, Straße, Tourismus, Bahnhof, alle Ferienhäuser)
  const V = D.village;
  V.done = Object.keys(VILLAGE_PROJECTS);
  V.lv = { bus: VILLAGE_UPGRADES.bus.length, road: VILLAGE_UPGRADES.road.length };
  V.houses = villageSites(D).length;
  clearVillageTrees(D); refreshLiftsNear(D);
  // Gäste: guter Ruf, Vormittag vorspulen, damit Lifte und Pisten schon voll sind
  buildNav(D); updatePathStatus(D);
  D.reputation = 0.9; D.weather = 'sonne'; D.temp = -6;
  computePlan(D);
  D.time = 495; D.speed = 1;
  for (let n = 0; D.time < DEMO_TIME && n < 3000; n++) step(D, 0.4);
  D.time = DEMO_TIME;
}
const DEMO_TIME = 690; // 11:30 Uhr

// Startbildschirm: Lifte und Gäste bewegen sich, die Uhr bleibt stehen (kein Tagesende, keine neuen Gäste)
function demoTick(D, dt) {
  simStep(D, dt);
  D.time = DEMO_TIME;
}
