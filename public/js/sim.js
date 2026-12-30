'use strict';
// Simulation: Tagesablauf, Saisons, Wetter, Wirtschaft, Gäste, Lifte, Events

const Bus = {
  fns: [], onError: null,
  on(fn) { this.fns.push(fn); },
  // Ein Fehler in der Anzeige (Meldung, Bericht, …) darf die Simulation nicht mitten im Schritt abbrechen
  // (z. B. halb gebuchter Tagesabschluss). Ohne onError (Tests) wird er weitergeworfen.
  emit(type, data) {
    for (const f of this.fns) {
      try { f(type, data); } catch (e) { if (this.onError) this.onError(e); else throw e; }
    }
  },
};
function msg(G, text, kind = 'info', at) {
  G.log.push({ d: G.day, s: G.season, t: Math.round(G.time), text, kind });
  if (G.log.length > 60) G.log.shift();
  Bus.emit('message', { text, kind, at });
}
const isWinter = (G) => G.season === 'winter';
const countB = (G, type) => G.buildings.reduce((s, b) => s + (b.type === type && !b.build ? 1 : 0), 0);
const sumB = (G, type, key, dflt = 0) => G.buildings.reduce((s, b) => s + (b.type === type && !b.build ? (bDef(b)[key] ?? dflt) : 0), 0);
// Pistenraupen: Leistung aller fertigen Garagen pro Nacht gegen die Länge aller Pisten (gleiche Rechnung wie die Nacht
// in endDay); soon = Garagen, die gerade gebaut oder ausgebaut werden (Stufe zählt schon die neue), up = noch ausbaubar
function groomInfo(G) {
  const need = G.paths.reduce((s, p) => s + (p.type === 'piste' ? p.len : 0), 0);
  let soon = 0, nSoon = 0, up = 0;
  for (const b of G.buildings) if (b.type === 'pistenraupe') { if (b.build) { soon += bDef(b).groom || 0; nSoon++; } else if ((b.level || 1) < maxLevel(b.type)) up++; }
  return { need, cap: sumB(G, 'pistenraupe', 'groom'), garages: countB(G, 'pistenraupe'), soon, nSoon, up };
}
const maxB = (G, type, key, dflt = 0) => G.buildings.reduce((m, b) => (b.type === type && !b.build ? Math.max(m, bDef(b)[key] ?? dflt) : m), 0);

// ---------- Wetter ----------
function genWeather(G, prev, day) {
  const d = seasonDate(G, day), m = d.getMonth();
  const W = isWinter(G);
  let p;
  if (W) {
    p = { sonne: 0.3, wolken: 0.25, schnee: 0.24, nebel: 0.08, sturm: 0.06, foehn: 0.05 };
    if (prev === 'schnee') { p.schnee += 0.12; p.sonne += 0.06; }
    if (prev === 'sonne') p.sonne += 0.12;
    if (m === 2) { p.foehn += 0.07; p.schnee -= 0.08; p.sonne += 0.06; }
  } else {
    p = { sonne: 0.45, wolken: 0.25, regen: 0.15, gewitter: 0.07, nebel: 0.05 };
    if (prev === 'regen') p.regen += 0.1;
    if (prev === 'sonne') p.sonne += 0.1;
  }
  let sum = 0; for (const k in p) sum += p[k];
  let r = rnd() * sum, w = 'wolken';
  for (const k in p) { r -= p[k]; if (r <= 0) { w = k; break; } }
  const o = { weather: w };
  if (W) {
    const baseT = { 11: -4, 0: -7, 1: -5, 2: 0, 3: 3 }[m] ?? 0;
    let t = baseT + (rnd() - 0.5) * 8;
    if (w === 'sonne') t += 1.5; if (w === 'schnee') t = Math.min(t, -1) - 1; if (w === 'foehn') t = 4 + rnd() * 6;
    o.temp = Math.round(t + climate().dt + (G.warm || 0)) + 0; // +0: kein „-0 °C“
    o.wind = Math.round(w === 'sturm' ? 70 + rnd() * 45 : w === 'foehn' ? 35 + rnd() * 35 : 4 + rnd() * 28);
    o.newSnow = Math.round((w === 'schnee' ? 10 + rnd() * 35 : w === 'sturm' ? rnd() * 18 : 0) * climate().snow * warmSnow(G));
  } else {
    const baseT = { 5: 17, 6: 21, 7: 22, 8: 17 }[m] ?? 18;
    o.temp = Math.round(baseT + (rnd() - 0.5) * 6 + (w === 'sonne' ? 3 : w === 'regen' ? -4 : 0) + climate().dt + (G.warm || 0) * 0.5);
    o.wind = Math.round(w === 'gewitter' ? 60 + rnd() * 40 : 4 + rnd() * 22);
    o.newSnow = 0;
  }
  return o;
}
// Klima echter Gebiete: Temperatur nach Höhe des Orts (0,5 °C je 100 m), tiefe Lagen bekommen weniger Neuschnee.
// Eine Karte kann das Klima vorgeben (climate in den Kartendaten): Die Skiarena Donautal spielt im Winter 2040 während
// einer kleinen Eiszeit – rund 4 °C kälter als heute, Neuschnee etwa wie auf 1.000 m, aber weniger als in den Alpen.
function climate() {
  if (!CURMAP) return { dt: 0, snow: 1 };
  const C = CURMAP.climate, dt = -(BASE_ALT - 1000) * 0.005;
  if (C) return { dt: dt + (C.dt || 0), snow: C.snow ?? 1 };
  return { dt, snow: clamp(0.5 + (BASE_ALT - 600) / 1000, 0.5, 1.2) };
}
// Wetter für den (neuen) aktuellen Tag aus der Vorhersage nehmen
function fillForecast(G) {
  G.wq = G.wq || [];
  while (G.wq.length < 3) {
    const prev = G.wq.length ? G.wq[G.wq.length - 1].weather : G.weather;
    G.wq.push(genWeather(G, prev, G.day + 1 + G.wq.length));
  }
}
function rollWeather(G) {
  G.wq = G.wq || [];
  const w = G.wq.length ? G.wq.shift() : genWeather(G, G.weather, G.day);
  G.weather = w.weather; G.temp = w.temp; G.wind = w.wind; G.newSnow = w.newSnow;
  fillForecast(G);
}

// ---------- Tagesbeginn ----------
function startDay(G, first, loaded) {
  G.skiers = []; G.cats = []; G.aval = null; G.resc = []; G.rescMsg = -1e9;
  G.time = first && !loaded ? 495 : DAY_START;
  if (first && !loaded) { G.snowBase = Math.round((22 + rnd() * 20) * climate().snow); G.weather = 'sonne'; G.temp = -5; G.wind = 8; G.newSnow = 0; snowTabReset(G); }
  G.today = newToday();
  G.events = [];
  for (const p of G.paths) if (p.type === 'rodel') { p.rodQ = []; p.rodNext = 0; }
  for (const l of G.lifts) { l.ridesToday = 0; l.broken = 0; l.waitSum = 0; l.waitN = 0; if (l.cars) { l.queue = []; for (const c of l.cars) c.riders = []; } }
  // Gastronomie: Werte von gestern merken (Auslastungsanzeige), dann neu zählen
  for (const b of G.buildings) { b.peakY = b.peakT || 0; b.fullY = b.fullT || 0; b.seenY = !!b.seenT; b.peakT = 0; b.fullT = 0; b.seenT = false; b.inside = 0; b.visitsToday = 0; b.revenueToday = 0; b.nextStart = 0; }
  for (const p of G.paths) p.runsToday = 0;
  // Event des Tages
  G.activeEvent = null;
  if (G.nextEvent && G.nextEvent.day === G.day && G.nextEvent.season === G.season) {
    G.activeEvent = G.nextEvent; G.nextEvent = null;
    const E = EVENTS[G.activeEvent.id];
    G.eventsHeld++; G.eventCool[eventCoolKey(G, G.activeEvent.id)] = G.day + E.cooldown;
    pay(G, E.cost, 'costEvents');
  }
  if (!first) progressBuild(G, 1);
  // Freeride-Spuren bleiben über Tage liegen, bis Neuschnee sie zudeckt (das Wegenetz wird jeden Morgen neu gebaut)
  const oldFree = G.nav && G.nav.free, keepTracks = isWinter(G) && !(G.newSnow >= 5);
  buildNav(G);
  if (oldFree && keepTracks && G.nav.free) for (const [st, lines] of G.nav.free) { const o = oldFree.get(st); if (o) lines.forEach((L, i) => { if (o[i] && o[i].used) L.used = o[i].used; }); }
  updatePathStatus(G);
  fillForecast(G);
  if (!first) morningEvents(G);
  computePlan(G);
  if (G.activeEvent) {
    const E = EVENTS[G.activeEvent.id];
    if (G.activeEvent.id === 'fackel') G.events.push({ t: 1170, fn: () => Bus.emit('fireworks', {}) });
    if (E.show) G.events.push({ t: E.show[0], fn: () => Bus.emit('eventShow', { id: G.activeEvent && G.activeEvent.id }) });
    msg(G, E.icon + ' Heute: ' + eventTitle(G.activeEvent) + '!', 'good');
  }
  Bus.emit('day', {});
}

// Naturschnee nach Höhe: G.snowTab hält die Schneehöhe (cm) je Höhenstufe (SNOW_STEP m), täglich fortgeschrieben –
// Neuschnee nimmt mit der Höhe zu (Bezug 1000 m, unter 600 m kaum Schnee), Schmelze nimmt mit der Höhe ab: Jeder Tag
// mit Tageshöchstwert über 0 °C schmilzt MELT_K cm je Grad, die Temperatur sinkt um MELT_LAPSE je Meter (Bezug: Höhe
// des Orts, dort gilt G.temp). So apert es im Tal zuerst; Neuschnee bleibt auch auf aperem Boden liegen.
// G.snowBase bleibt die Neuschnee-Summe bei 1000 m ohne Schmelze (Bezugsgröße wie bisher).
const SNOW_STEP = 200, SNOW_N = 24, MELT_K = 1.6, MELT_LAPSE = 0.0065;
const meltRef = () => (CURMAP ? CURMAP.town.y : BASE_ALT);
const snowAlt = (y) => Math.max(0, 1 + (y - 1000) / 1000 * 0.7);
function snowTabReset(G) { G.snowTab = Array.from({ length: SNOW_N }, (_, i) => Math.max(0, G.snowBase) * snowAlt(i * SNOW_STEP)); }
function snowDepth(G, y) {
  const t = G.snowTab;
  if (!t || t.length !== SNOW_N) return Math.max(0, G.snowBase * snowAlt(y));
  const f = clamp(y / SNOW_STEP, 0, SNOW_N - 1.001), i = Math.floor(f);
  return t[i] + (t[i + 1] - t[i]) * (f - i);
}
function snowAt(G, p, k) { return snowDepth(G, p.pts[k].y) + p.cannon[k]; }
// Baustellen: Tage herunterzählen, fertige Bauten melden
function progressBuild(G, days) {
  for (const o of [...G.buildings, ...G.lifts]) {
    if (!o.build) continue;
    o.build.days -= days;
    if (o.build.days <= 0) {
      const up = o.build.upgrade;
      o.build = null;
      if (o.kind === 'building') gastroFresh(o); // neu eröffnet oder ausgebaut: alte Messwerte gelten nicht mehr
      const name = o.kind === 'lift' ? o.name : (o.name || bName(o));
      msg(G, '🏗️ Fertig: ' + name + (up ? ' wurde ausgebaut!' : ' ist eröffnet!'), 'good', { x: o.kind === 'lift' ? o.a.x : o.x, z: o.kind === 'lift' ? o.a.z : o.z });
      if (o.type === 'teich' && !up) G.water = Math.min(waterCap(G), (G.water || 0) + bDef(o).water * 0.6);
      Bus.emit('built', o);
    }
  }
  const V = G.village;
  if (V && V.proj) {
    V.proj.days -= days;
    if (V.proj.days <= 0) {
      const id = V.proj.id, lv = V.proj.lv || 1;
      const P = lv > 1 ? VILLAGE_UPGRADES[id][lv - 2] : VILLAGE_PROJECTS[id];
      if (lv > 1) { V.lv = V.lv || {}; V.lv[id] = lv - 1; } else if (!V.done.includes(id)) V.done.push(id);
      V.proj = null;
      msg(G, P.icon + ' Fertig: ' + P.name + '! Mehr Gäste können anreisen.', 'good', { x: VILLAGE.x, z: VILLAGE.z });
      clearVillageTrees(G);
      Bus.emit('built', { kind: 'village', type: id, lv });
    }
  }
}
// Speicherteiche
const waterCap = (G) => sumB(G, 'teich', 'water');
// Anreise-Kapazität (Straße, Parkplätze, Bus, Bahn)
function arriveCap(G) {
  let a = 280 + sumB(G, 'parkplatz', 'guests');
  for (const id of (G.village ? G.village.done : [])) a += VILLAGE_PROJECTS[id].arrive || 0;
  if (G.village) for (const id in VILLAGE_UPGRADES) for (let i = 0; i < villageLevel(G, id) - 1; i++) a += VILLAGE_UPGRADES[id][i].arrive || 0;
  return a;
}
// Ausbaustufe eines Dorfprojekts: 0 = nicht gebaut, 1 = Projekt fertig, 2+ = weitere Stufen (VILLAGE_UPGRADES)
function villageLevel(G, id) { const V = G.village; return V.done.includes(id) ? 1 + ((V.lv && V.lv[id]) || 0) : 0; }
// was als Nächstes gebaut werden kann (mit Stufe lv), oder null, wenn alles fertig ist
function villageNext(G, id) {
  const n = villageLevel(G, id);
  if (!n) return { ...VILLAGE_PROJECTS[id], lv: 1 };
  const up = (VILLAGE_UPGRADES[id] || [])[n - 1];
  return up ? { ...up, lv: n + 1 } : null;
}
// Name der höchsten gebauten Stufe
function villageCur(G, id) { const n = villageLevel(G, id); return n <= 1 ? VILLAGE_PROJECTS[id] : VILLAGE_UPGRADES[id][n - 2]; }
// tägliche Kosten des Skibusses (alle Stufen)
function busDaily(G) { const n = villageLevel(G, 'bus'); let d = n ? VILLAGE_PROJECTS.bus.daily : 0; for (let i = 0; i < n - 1; i++) d += VILLAGE_UPGRADES.bus[i].daily || 0; return d; }
function startVillageProject(G, id) {
  const P = VILLAGE_PROJECTS[id] && villageNext(G, id), V = G.village;
  if (!P || V.proj) return false;
  if (!canAfford(G, P.cost)) return false;
  pay(G, P.cost, 'build');
  V.proj = { id, lv: P.lv, days: isSandbox(G) ? 0 : P.days, total: P.days };
  if (isSandbox(G)) progressBuild(G, 0);
  else msg(G, '🏗️ ' + P.name + ' wird gebaut (' + P.days + ' Tage).', 'info', { x: VILLAGE.x, z: VILLAGE.z });
  return true;
}
function updatePathStatus(G) {
  for (const p of G.paths) {
    const was = p.closed;
    p.closed = '';
    if (p.type === 'piste' && isWinter(G)) {
      let ok = 0; for (let k = 0; k < p.pts.length; k++) if (snowAt(G, p, k) >= 15) ok++;
      if (ok < p.pts.length * 0.7) p.closed = 'Zu wenig Schnee';
    }
    if ((p.type === 'trail' || p.type === 'rodel' || p.type === 'wander') && isWinter(G)) p.closed = 'Nur im Sommer';
    if (p.type === 'schlitten') {
      // Naturrodelbahn: wie die Loipe ab etwa 10 cm Schnee
      let ok = 0; if (isWinter(G)) for (let k = 0; k < p.pts.length; k++) if (snowAt(G, p, k) >= 10) ok++;
      p.closed = !isWinter(G) ? 'Nur im Winter' : ok < p.pts.length * 0.8 ? 'Zu wenig Schnee' : '';
    }
    if (p.type === 'tour') p.closed = !isWinter(G) ? 'Nur im Winter' : snowDepth(G, p.pts[0].y) < 12 ? 'Zu wenig Schnee' : '';
    if (p.type === 'loipe') {
      // Langlauf geht schon ab etwa 10 cm Naturschnee (die Spur wird gelegt, nicht präpariert wie eine Piste)
      let ok = 0; if (isWinter(G)) for (let k = 0; k < p.pts.length; k++) if (snowAt(G, p, k) >= 10) ok++;
      p.closed = !isWinter(G) ? 'Nur im Winter' : ok < p.pts.length * 0.8 ? 'Zu wenig Schnee' : '';
    }
    if (p.closed && !was && G.day > 0 && p.closed === 'Zu wenig Schnee') msg(G, '⚠️ ' + p.name + ' ist gesperrt: zu wenig Schnee.' + (p.type === 'schlitten' ? '' : ' Schneekanonen helfen!'), 'warn');
  }
}
const pathUsable = (p) => p && p.open && !p.closed;

function liftSeasonOk(G, l) { return isWinter(G) || LIFTS[l.type].summer; }
function liftWindOk(G, l) { const d = LIFTS[l.type]; return G.wind <= d.wind && !(G.weather === 'gewitter' && (d.group === 'sessel' || d.carrier === 'kombi')); }
// Heimfahrt nach Liftschluss: noch zwei Stunden fahren die Lifte, aber nur für Gäste auf dem Heimweg und nur, wenn
// jemand ansteht (wer zum Tal einen Lift und dann die Kabinenbahn braucht, soll nicht oben festsitzen). Früher 45 min:
// Wer auf einer langen Piste erst danach am Lift ankam, pendelte bis in die Nacht zwischen zwei Pistenpunkten.
const HOME_RIDE = 120;
function liftHomeRun(G, l) {
  if (l.build || !l.open || l.broken > 0 || !liftSeasonOk(G, l) || !liftWindOk(G, l)) return false;
  const c = isWinter(G) ? LIFT_CLOSE : LIFT_CLOSE + 60;
  return G.time >= c && G.time < c + HOME_RIDE;
}
function liftRunning(G, l) {
  if (l.build) return false;
  if (!l.open || l.broken > 0 || !liftSeasonOk(G, l) || !liftWindOk(G, l)) return false;
  const t = G.time;
  if (t >= LIFT_OPEN && t < LIFT_CLOSE + (isWinter(G) ? 0 : 60)) return true;
  if (l.night && isWinter(G) && t >= LIFT_CLOSE && t < NIGHT_CLOSE) return true;
  return false;
}

// ---------- Attraktivität & Gästezahl ----------
function computeDemand(G) {
  const W = isWinter(G);
  const r = { total: 0, hotel: 0, night: 0, reason: '', f: {}, limits: {} };
  const tm = trendM(G); // Faktoren des laufenden Gästetrends (1 = kein Einfluss)
  const usable = G.paths.filter((p) => pathUsable(p) && p.type !== 'rodel' && p.type !== 'loipe' && p.type !== 'schlitten');
  // Langläufer: kommen auch ohne Lifte, je nach Loipenlänge, Ruf, Wetter und Ferien
  const loipeKm = W ? G.paths.filter((p) => p.type === 'loipe' && pathUsable(p)).reduce((s, p) => s + p.len, 0) / 1000 : 0;
  r.xc = loipeKm > 0.5 ? Math.round((20 + Math.min(loipeKm, 40) * 14) * (0.45 + G.reputation) * WEATHER[G.weather].guests * holidayFactor(seasonDate(G)) * (0.9 + rnd() * 0.2) * tm('xc')) : 0;
  // Rodler: kommen ebenfalls ohne Lift, je nach Länge der Rodelbahnen
  const sledKm = W ? G.paths.filter((p) => p.type === 'schlitten' && pathUsable(p)).reduce((s, p) => s + p.len, 0) / 1000 : 0;
  r.sled = sledKm > 0.15 ? Math.round((15 + Math.min(sledKm, 8) * 30) * (0.45 + G.reputation) * WEATHER[G.weather].guests * holidayFactor(seasonDate(G)) * (0.9 + rnd() * 0.2) * tm('sled')) : 0;
  r.total = r.xc + r.sled;
  // Therme: Badegäste nur als Zahl (wie Hotelgäste, nicht in r.total) – bei schlechtem Wetter kommen mehr
  const wf = WEATHER[G.weather].guests;
  r.spa = countB(G, 'therme') ? Math.round(sumB(G, 'therme', 'bath') * (0.5 + G.reputation) * holidayFactor(seasonDate(G)) * (1.6 - Math.min(1.2, wf)) * (0.9 + rnd() * 0.2)) : 0;
  const pisteKm = usable.filter((p) => p.type === 'piste').reduce((s, p) => s + p.len, 0) / 1000;
  const trailKm = usable.filter((p) => p.type === 'trail').reduce((s, p) => s + p.len, 0) / 1000;
  const wanderKm = usable.filter((p) => p.type === 'wander').reduce((s, p) => s + p.len, 0) / 1000;
  const rodel = G.paths.filter((p) => p.type === 'rodel' && p.open).length;
  const runLifts = G.lifts.filter((l) => !l.build && l.open && liftSeasonOk(G, l) && liftWindOk(G, l));
  const valley = runLifts.filter((l) => liftValley(G, l));
  const liftCap = runLifts.reduce((s, l) => s + LIFTS[l.type].cap, 0);
  const diffs = new Set(usable.filter((p) => p.type === 'piste').map((p) => p.diff));
  // nur Betriebe, an denen Gäste auch vorbeikommen (eine Hütte abseits der Pisten lockt niemanden)
  const gastro = G.buildings.filter((b) => BUILDINGS[b.type].cat === 'gastro' && !b.build && !bShut(G, b) && gastroReachable(G, b));
  const seats = gastro.reduce((s, b) => s + bDef(b).cap, 0);
  const freeN = W && G.nav && G.nav.free ? G.nav.free.size : 0;
  const tourKm = W ? usable.filter((p) => p.type === 'tour').reduce((s, p) => s + p.len, 0) / 1000 : 0;
  const family = tm('family') > 1 ? (countB(G, 'skischule') + G.lifts.filter((l) => l.type === 'teppich' && !l.build).length) * 0.6 : 0;
  const attractions = (W ? freeN * 0.35 * (G.newSnow >= 15 ? 1.8 : 1) * tm('free') + Math.min(4, tourKm * 0.6) * tm('tour') + Math.min(3, loipeKm * 0.15) + Math.min(2, sledKm * 0.8) + Math.min(3, countB(G, 'zeitmessung')) * 0.4 * tm('park') + sumB(G, 'funpark', 'attract', 1) * tm('park')
    : rodel * 1.5 * tm('rodel') + sumB(G, 'spielplatz', 'attract', 1) * tm('family') + sumB(G, 'aussicht', 'attract', 1) * 0.8 * tm('wander') + countB(G, 'bikeshop') * 0.5 * tm('bike')
      + sumB(G, 'zipline', 'attract', 1) * 1.1 * tm('family') + sumB(G, 'gleitschirm', 'attract', 1) * 0.9 * tm('wander') + Math.min(3, sumB(G, 'alm', 'attract', 1)) * 0.7 * tm('wander')) + family;
  if (!G.lifts.length) { r.reason = 'Noch kein Lift gebaut.'; return r; }
  if (!valley.length) { r.reason = W ? 'Kein Lift fährt vom Tal ab – Gäste kommen nicht auf den Berg.' : 'Kein sommertauglicher Lift (Sessel/Gondel) fährt vom Tal ab.'; if (!W && !rodel) return r; }
  const km = W ? pisteKm : pisteKm * 0.6 + trailKm * 1.2 * tm('bike') + wanderKm * tm('wander');
  if (W && !pisteKm) { r.reason = 'Keine offene Piste.'; return r; }
  // Faktoren (1 = durchschnittlich)
  const offer = Math.pow(km, 0.85) * 260 + diffs.size * 80 + attractions * 140 + 80;
  const f = r.f;
  f.offer = clamp(offer / 900, 0, 2);
  f.lifts = clamp(liftCap / 3000, 0, 2);
  f.gastro = clamp(0.6 + seats / 40, 0.6, 1.3);
  if (W) {
    let q = 0, n = 0;
    for (const p of usable) if (p.type === 'piste') for (let k = 0; k < p.pts.length; k += 3) { q += Math.min(1, p.groom[k] + 0.1) * clamp((snowAt(G, p, k) - 10) / 40, 0.3, 1); n++; }
    f.snow = 0.55 + 0.45 * (n ? q / n : 0);
  } else f.snow = 1;
  f.rep = 0.35 + G.reputation * 1.3;
  const fair = (W ? 24 : 18) + fairKm(km) + diffs.size * 2.5 + (G.lifts.some((l) => LIFTS[l.type].group === 'kabine' || LIFTS[l.type].group === 'pendel') ? 5 : 0) + G.lifts.reduce((m, l) => Math.max(m, liftComfort(l)), 0) * 4 + Math.min(8, gastro.length * 1.2) + fairAttr(attractions) + (freeN ? 2 : 0) + (G.seals ? G.seals.length * 1.5 : 0);
  r.fair = Math.round(fair);
  r.fairCut = km * FAIR_KM.per - fairKm(km) + attractions * FAIR_ATTR.per - fairAttr(attractions); // so viel höher war er bis 3.8.0 (adaptPrice)
  // Konkurrenz: Angebot und Preis im Vergleich zum Nachbargebiet (1 = gleichauf)
  // Im Skiverbund (gemeinsamer Skipass über die Verbindungsbahn) bringt das Nachbargebiet stattdessen Gäste – je größer es ist, desto mehr
  let fairV = fair;
  if (G.rival) {
    r.rivalS = Math.sqrt(fair / rivalFair(G.rival, W)) * Math.sqrt(G.rival.pf / Math.max(0.3, G.price / fair));
    if (lateOn(G) && verbundOn(G)) { r.verbund = true; f.rival = 1 + verbundBonus(G.rival); fairV = fair + Math.min(12, G.rival.km * 0.15); r.fair = Math.round(fairV); }
    else if (lateOn(G)) f.rival = clamp(1 + (r.rivalS - 1) * 0.5, 0.75, 1.15);
  }
  // Prestige: Rang und Gütesiegel
  f.prestige = 1 + (G.seals ? G.seals.length * SEAL_DEMAND : 0) + prestigeRank(G.prestige || 0).i * 0.02;
  f.price = clamp(1.35 - (G.price / fairV - 1) * 1.4, 0.1, 1.6);
  // Therme: fängt einen Teil des Wettereinbruchs ab (mehrere Thermen zählen nicht doppelt)
  const damp = maxB(G, 'therme', 'damp', 0);
  f.weather = (wf < 1 ? wf + (1 - wf) * damp : wf) * (G.newSnow >= 20 && G.weather !== 'sturm' ? 1.25 : 1);
  if (wf < 1 && damp > 0) r.spaDamp = damp;
  f.holiday = holidayFactor(seasonDate(G));
  f.event = G.activeEvent ? 1 + EVENTS[G.activeEvent.id].boost : 1;
  const rent = (W ? countB(G, 'verleih') : countB(G, 'bikeshop') + countB(G, 'verleih') * 0.5) ? 1.08 : 1;
  let demand = offer * f.rep * f.gastro * f.snow * f.price * f.weather * f.holiday * f.event * (f.rival || 1) * f.prestige * rent * (W ? 1 : 0.7) * (0.92 + rnd() * 0.16);
  // Grenzen
  const arrive = arriveCap(G);
  const liftLim = Math.round(liftCap * 0.75);
  const occ = Math.min(1, clamp(0.25 + G.reputation * 0.9, 0.2, 1) * clamp(f.price, 0.5, 1) * Math.min(1.1, f.holiday) + 0.04 * maxB(G, 'therme', 'level', 0)); // Therme: Hotels besser belegt
  r.hotel = Math.round((sumB(G, 'hotel', 'beds') + sumB(G, 'resort', 'beds')) * occ);
  // Ferienwohnungen im Dorf
  r.vill = G.village ? Math.round(G.village.houses * VILLAGE_BEDS * occ * 0.9) : 0;
  r.limits = { arrive, lifts: liftLim, demand: Math.round(demand) };
  let day = Math.min(demand, arrive);
  if (demand > arrive) r.reason = 'Engpass: Anreise (' + fmtNum(arrive) + ' Gäste). Parkplätze, Skibus oder Bahn helfen.';
  if (valley.length && day + r.hotel + r.vill > liftLim) { day = Math.max(0, liftLim - r.hotel - r.vill); r.reason = 'Engpass: Liftkapazität.'; }
  r.total = Math.round(day + r.hotel + r.vill) + r.xc + r.sled;
  r.comfort = Math.round(Math.max(1, km) * 330);
  // Nacht
  const nightV = valley.filter((l) => l.night);
  if (W && nightV.length) {
    const litKm = usable.filter((p) => p.night && p.type === 'piste').reduce((s, p) => s + p.len, 0) / 1000;
    r.night = Math.round(Math.min(liftLim * 0.4, (30 + litKm * 90) * f.rep * Math.min(f.weather, 1.1) * clamp(f.price, 0.4, 1.2) * (G.activeEvent && G.activeEvent.id === 'fackel' ? 2 : 1) * tm('night')));
  }
  r.rodel = rodel;
  return r;
}

// Spielstände bis 3.8.0: Der faire Preis großer Gebiete war viel höher. Einmal je Jahreszeit (G.oldPrice) einen Preis über dem
// neuen fairen Preis senken, sonst blieben über Nacht die Gäste aus: auf den fairen Preis, wer vorher schon teurer als fair war,
// bleibt im selben Verhältnis darüber. true = Preis geändert
function adaptPrice(G, d) {
  if (!G.oldPrice || !G.oldPrice.includes(G.season) || !isFinite(d.fair) || !(d.fair > 0)) return false;
  G.oldPrice = G.oldPrice.filter((s) => s !== G.season);
  const p = Math.max(d.fair, Math.round(G.price * d.fair / (d.fair + d.fairCut)));
  if (p >= G.price) return false;
  G.priceNote = '🎟️ Der faire Ticketpreis großer Gebiete ist jetzt niedriger (bei dir ca. ' + d.fair + ' €). Damit weiter Gäste kommen, kostet deine Karte nun ' + p + ' € statt ' + G.price + ' €.';
  msg(G, G.priceNote, 'info'); // beim Laden ist die Oberfläche noch nicht so weit: Game.load zeigt priceNote (wird nicht gespeichert)
  G.price = p;
  return true;
}

function computePlan(G) {
  let d = computeDemand(G);
  if (adaptPrice(G, d)) d = computeDemand(G);
  const k = Math.max(1, Math.ceil(d.total / 450));
  G.plan = { ...d, k, objs: Math.ceil(d.total / k), spawned: 0, nightObjs: Math.ceil(d.night / k), nightSpawned: 0 };
  G.forecast = d;
}

function arrivalCdf(t) {
  const pts = [[480, 0], [540, 0.3], [600, 0.62], [660, 0.82], [750, 0.95], [810, 1]];
  if (t <= pts[0][0]) return 0;
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return lerp(va, vb, (t - a) / (b - a)); }
  return 1;
}

// ---------- Ereignisse ----------
function morningEvents(G) {
  G.freeClosed = false;
  if (isWinter(G) && G.avalancheRisk > 0.2) {
    const masts = countB(G, 'sprengmast');
    if (masts) {
      G.events.push({ t: 455, fn: () => { msg(G, '💥 Die Lawinensprengmasten haben nach dem Neuschnee alle Hänge gesichert.', 'info'); pay(G, 120 * masts, 'costEvents'); Bus.emit('blast', {}); } });
      G.avalancheRisk = 0;
    } else if (countB(G, 'rettung')) {
      if (G.nav && G.nav.free && G.nav.free.size) { G.freeClosed = true; G.events.push({ t: 500, fn: () => msg(G, '🚫 Lawinengefahr: Die Freeride-Hänge bleiben heute gesperrt. Ein Lawinensprengmast könnte sie sichern.', 'warn') }); }
      G.events.push({ t: 470, fn: () => { msg(G, '💥 Die Pistenrettung hat nach dem Neuschnee Lawinen kontrolliert abgesprengt.', 'info'); pay(G, 500, 'costEvents'); Bus.emit('blast', {}); } });
      G.avalancheRisk = 0;
    } else if (rnd() < G.avalancheRisk * 0.6 && G.paths.some((p) => p.type === 'piste' && p.diff >= 2)) {
      G.events.push({ t: 600 + rnd() * 240, fn: () => triggerAvalanche(G) });
    }
  }
  const worn = G.lifts.reduce((s2, l) => s2 + wearAge(l), 0);
  if (G.lifts.length && rnd() < 0.04 + G.lifts.length * 0.01 + worn * 0.01) {
    // alte Lifte fallen häufiger aus
    let w = rnd() * G.lifts.reduce((s2, l) => s2 + 1 + wearAge(l), 0), l = G.lifts[0];
    for (const q of G.lifts) { w -= 1 + wearAge(q); if (w <= 0) { l = q; break; } }
    G.events.push({ t: 560 + rnd() * 300, fn: () => {
      if (l.removed || !liftRunning(G, l)) return;
      l.broken = 50 + rnd() * 100; pay(G, 2500, 'costEvents');
      msg(G, '🔧 Störung am ' + l.name + '! Die Techniker reparieren (2.500 €).', 'warn', { x: l.a.x, z: l.a.z });
    } });
  }
  if (rnd() < 0.05) G.events.push({ t: 540, fn: () => { const n = 60 + Math.round(rnd() * 90); G.plan.objs += Math.ceil(n / G.plan.k); G.plan.total += n; msg(G, '🚌 Ein Reisebus mit ' + n + ' Gästen kommt heute zu Besuch!', 'good'); } });
  if (rnd() < 0.03) G.events.push({ t: 700, fn: () => { G.reputation = Math.min(1, G.reputation + 0.03); msg(G, '📰 Die Zeitung schwärmt von deinem ' + (isWinter(G) ? 'Skigebiet' : 'Bergsommer') + '!', 'good'); } });
}

function avalancheAt(G, x, z, why) {
  if (G.aval) return;
  G.aval = { x, z, life: 0, max: 260, hit: new Set() };
  msg(G, '🏔️ ' + why + (countB(G, 'rettung') ? ' Die Pistenrettung ist unterwegs.' : ' Ohne Pistenrettung dauert die Bergung lange.'), 'bad', { x, z });
  G.avalancheRisk = 0;
}
function triggerAvalanche(G) {
  const cand = G.paths.filter((p) => p.type === 'piste' && p.diff >= 2 && pathUsable(p));
  if (!cand.length) return;
  const p = pick(cand);
  const k = Math.floor(rnd() * p.pts.length * 0.4);
  const pt = p.pts[k];
  G.aval = { x: pt.x - 30 + rnd() * 60, z: pt.z - 60, life: 0, max: 320, hit: new Set() };
  msg(G, '🏔️ Lawinenabgang an der ' + p.name + '! Ohne Pistenrettung dauert die Bergung lange.', 'bad', { x: pt.x, z: pt.z });
  G.avalancheRisk = 0;
}
function updateAvalanche(G, dt) {
  const a = G.aval; if (!a) return;
  const [gx, gz] = tgrad(G, a.x, a.z);
  const gl = Math.hypot(gx, gz) || 1;
  const sp = 30 * dt;
  a.x -= gx / gl * sp; a.z -= gz / gl * sp; a.life += sp;
  for (const p of G.paths) {
    if (a.hit.has(p.id) || p.type !== 'piste') continue;
    const [d] = distToPath(p, a.x, a.z);
    if (d < p.width / 2 + 25) { a.hit.add(p.id); p.closed = 'Lawine'; }
  }
  for (const s of G.skiers) if ((s.st === 'move' || s.st === 'fallen' || s.st === 'free') && Math.hypot(s.x - a.x, s.z - a.z) < 30) { s.st = 'buried'; s.timer = 60; s.mood -= 40; think(s, 'Hilfe, eine Lawine! 😱'); addMission(G, s, true); }
  Bus.emit('avalanche', a);
  if (a.life > a.max) G.aval = null;
}

// ---------- Pistenrettung ----------
// Jeder Unfall wird ein Einsatz (G.resc, wird nicht gespeichert). Die Station mit der kürzesten Anfahrt und einem freien
// Team rückt aus: das Akja-Team fährt mit dem Lift hinauf und mit dem Akja hinunter zum Verletzten, der Motorschlitten
// (im Sommer der Geländewagen) und der Hubschrauber kommen direkt von der Station. Vor Ort wird versorgt bzw. nach einer
// Lawine ausgegraben, dann bringt das Team den Gast zur Station. Ohne Station oder wenn lange kein Team frei wird, holt
// ihn nach RESC_TAL Minuten die Talrettung – das kostet Laune und etwas Ruf.
function injure(G, s, where) {
  if (s.st === 'gone' || s.mis) return;
  s.st = 'injured'; s.mood -= 12;
  G.today.injured = (G.today.injured || 0) + 1;
  think(s, pick(['Aua, mein Knie! 🤕', 'Ich komme nicht mehr hoch … 🆘', 'Ich glaube, da ist was gebrochen 🤕']));
  const has = countB(G, 'rettung') > 0;
  if (G.time - (G.rescMsg ?? -1e9) > 45) {
    G.rescMsg = G.time;
    msg(G, has ? '🚑 Einsatz für die Pistenrettung: Ein Gast hat sich ' + where + ' verletzt.' : '🤕 Ein Gast hat sich ' + where + ' verletzt. Ohne Pistenrettung dauert es lange, bis Hilfe kommt.', has ? 'info' : 'warn', { x: s.x, z: s.z });
  }
  addMission(G, s, false);
}
function addMission(G, s, buried) {
  if (!G.resc) G.resc = [];
  const m = { s, x: s.x, z: s.z, t0: G.time, buried, free: s.st === 'free' || !!s.fl, u: null };
  s.mis = m; G.resc.push(m);
}
const rescVictim = (s) => s.st === 'injured' || s.st === 'buried';
// sweep: nach Liftschluss ist die Pistenrettung ohnehin am Berg (Schlusskontrolle) – das Akja-Team braucht keinen Lift
function rescEta(kind, d, sweep) {
  const R = RESC[kind];
  return kind === 'akja' ? (sweep ? 1 : RESC_LIFT + d / RESC_LIFT_M) + RESC_DROP / R.speed : (kind === 'heli' ? 2 : 1) + d / R.speed;
}
// Teams je Station: bDef(b).teams am Boden (Akja oder Motorschlitten), mit Heliport zusätzlich der Hubschrauber
function rescTeams(G) {
  const busy = new Map(), heli = new Set();
  for (const m of G.resc || []) if (m.u && !m.done) { if (m.u.kind === 'heli') heli.add(m.u.b); else busy.set(m.u.b, (busy.get(m.u.b) || 0) + 1); }
  return { busy, heli };
}
function dispatchRescue(G, m, stations, tm) {
  let best = null;
  const sweep = G.time >= LIFT_CLOSE;
  for (const b of stations) {
    const D = bDef(b), d = Math.hypot(b.x - m.x, b.z - m.z);
    const ground = (tm.busy.get(b.id) || 0) < (D.teams || 2), heli = D.heli && !tm.heli.has(b.id);
    const kind = heli && (m.buried || m.free || d > RESC_HELI_M || !ground) ? 'heli' : ground ? D.unit || 'akja' : null;
    if (!kind) continue;
    const eta = rescEta(kind, d, sweep);
    if (!best || eta < best.eta) best = { b, kind, eta, d };
  }
  if (!best) return null;
  const { b, kind } = best, R = RESC[kind];
  if (kind === 'heli') tm.heli.add(b.id); else tm.busy.set(b.id, (tm.busy.get(b.id) || 0) + 1);
  // Ziel: neben dem Verletzten (der Hubschrauber landet etwas abseits)
  const a = rnd() * Math.PI * 2, off = kind === 'heli' ? 24 : kind === 'sled' ? 6 : 2.5;
  const u = { b: b.id, kind, sx: b.x, sz: b.z, ax: b.x, az: b.z, bx: m.x + Math.cos(a) * off, bz: m.z + Math.sin(a) * off, x: b.x, z: b.z, head: 0, f: 0, ph: 'out', t: 0, T: 1, ci: m.s.ci };
  if (kind === 'akja') {
    // mit dem Lift hinauf (unsichtbar), dann vom Hang oberhalb zum Verletzten hinunter
    const [gx, gz] = tgrad(G, m.x, m.z), gl = Math.hypot(gx, gz) || 1;
    u.ax = m.x + gx / gl * RESC_DROP; u.az = m.z + gz / gl * RESC_DROP; u.x = u.ax; u.z = u.az;
    u.ph = 'lift'; u.T = sweep ? 1 : RESC_LIFT + best.d / RESC_LIFT_M;
  } else u.T = Math.hypot(u.bx - u.ax, u.bz - u.az) / R.speed + (kind === 'heli' ? 2 : 1);
  if (R.cost) pay(G, R.cost, 'costEvents');
  return u;
}
function talRescue(G, m, busyAll) {
  const s = m.s, T = G.today;
  s.mood -= 15; gripe(G, s, 'help', 6); T.tal = (T.tal || 0) + 1;
  T.helpWait = (T.helpWait || 0) + G.time - m.t0; T.helpN = (T.helpN || 0) + 1;
  G.reputation = Math.max(0, G.reputation - 0.002);
  think(s, 'Endlich holt mich die Talrettung … 😞');
  if (busyAll && G.time - (G.rescMsg ?? -1e9) > 45) { G.rescMsg = G.time; msg(G, '🚑 Alle Teams der Pistenrettung waren im Einsatz – die Talrettung musste aushelfen. Eine weitere Station oder ein Ausbau hilft.', 'warn', { x: m.x, z: m.z }); }
  s.st = 'fade'; s.timer = 1.2;
}
function updateRescue(G, dm) {
  if (!G.resc || !G.resc.length) return;
  const stations = G.buildings.filter((b) => b.type === 'rettung' && !b.build);
  const tm = rescTeams(G);
  for (const m of G.resc) {
    if (m.done) continue;
    if (!m.u) {
      if (!rescVictim(m.s)) { m.done = true; continue; } // schon weg (z. B. die Piste wurde abgerissen)
      m.u = dispatchRescue(G, m, stations, tm);
      if (!m.u && G.time - m.t0 >= (m.buried ? 60 : RESC_TAL)) { talRescue(G, m, stations.length > 0); m.done = true; }
      continue;
    }
    moveRescue(G, m, dm);
  }
  G.resc = G.resc.filter((m) => !m.done);
}
function moveRescue(G, m, dm) {
  const u = m.u, R = RESC[u.kind], s = m.s, T = G.today;
  u.t += dm / Math.max(0.05, u.T);
  if (u.ph === 'lift') {
    if (!rescVictim(s)) { m.done = true; return; }
    if (u.t >= 1) { u.ph = 'out'; u.t = 0; u.T = Math.hypot(u.bx - u.ax, u.bz - u.az) / R.speed; }
    return;
  }
  if (u.ph === 'out' || u.ph === 'back') {
    u.f = Math.min(1, u.t);
    u.x = lerp(u.ax, u.bx, u.f); u.z = lerp(u.az, u.bz, u.f); u.head = Math.atan2(u.bz - u.az, u.bx - u.ax);
  }
  if (u.t < 1) return;
  const back = (carry) => { u.carry = carry; u.ph = 'back'; u.t = 0; u.f = 0; u.ax = u.x; u.az = u.z; u.bx = u.sx + 6; u.bz = u.sz + 6; u.T = Math.hypot(u.bx - u.ax, u.bz - u.az) / R.back + (u.kind === 'heli' ? 2 : 0.5); };
  if (u.ph === 'out') {
    if (!rescVictim(s)) { back(false); return; }
    const wait = G.time - m.t0;
    T.rescues = (T.rescues || 0) + 1; T.helpWait = (T.helpWait || 0) + wait; T.helpN = (T.helpN || 0) + 1;
    const st = G.byId.get(u.b); if (st) st.visitsToday = (st.visitsToday || 0) + 1; // Einsätze heute (Gebäudeblatt)
    if (wait <= 20) { s.mood += 8; think(s, u.kind === 'heli' ? 'Der Hubschrauber ist schon da! 🚁' : 'Die Pistenrettung ist schon da! 🚑'); }
    else if (wait > 40) { s.mood -= 8; gripe(G, s, 'help', 3); think(s, 'Endlich kommt Hilfe … 😣'); }
    else think(s, 'Danke, Pistenrettung! 🚑');
    u.ph = 'work'; u.t = 0; u.T = m.buried ? R.dig : R.work; u.head = Math.atan2(m.z - u.z, m.x - u.x);
    return;
  }
  if (u.ph === 'work') {
    if (rescVictim(s)) { if (s.st === 'buried') { s.mood += 10; think(s, 'Gerettet! Danke! 🙏'); } finishSkier(G, s); back(true); }
    else back(false);
    return;
  }
  m.done = true; // zurück an der Station
}

// ---------- Tagesende ----------
function endDay(G) {
  for (const s of G.skiers) finishSkier(G, s, true);
  G.skiers = [];
  const T = G.today, W = isWinter(G);
  // Lifte: Strom und Technik (mit Verschleiß teurer) plus Liftpersonal
  for (const l of G.lifts) if (l.open && liftSeasonOk(G, l) && !l.build) { pay(G, Math.round(liftOpCost(l)), 'costLift'); pay(G, LIFT_STAFF[l.type] || 0, 'costStaff'); }
  for (const b of G.buildings) pay(G, Math.round(bDef(b).maint * wearFactor(b)), 'costMaint');
  if (T.guests > 0) pay(G, 400 + T.guests * 9, 'costStaff');
  if (G.nightLifts && T.night > 0) pay(G, countB(G, 'flutlicht') * 40, 'costLight');
  if (G.loan > 0) pay(G, G.loan * 0.0012, 'costInterest');
  if (G.village && G.village.done.includes('bus')) pay(G, busDaily(G), 'costVillage');
  if (G.rival && G.rival.link) pay(G, VERBUND.daily, 'costVillage');
  const hotels = G.buildings.filter((b) => BUILDINGS[b.type].beds && !b.build);
  const beds = hotels.reduce((s, h) => s + bDef(h).beds, 0);
  if (hotels.length && G.plan) {
    for (const h of hotels) { const per = G.plan.hotel * bDef(h).beds / beds; const r = per * bDef(h).night; if (bDef(h).rep) G.reputation = Math.min(1, G.reputation + bDef(h).rep * 0.1); earn(G, r, 'hotel'); h.revenueToday += r; h.revenueTotal += r; h.visitsToday = Math.round(per); }
  }
  // Therme: Badegäste des Tages (computeDemand), anteilig nach Grundzahl auf die Thermen verteilt
  const spas = G.buildings.filter((b) => BUILDINGS[b.type].spa && !b.build), bath = spas.reduce((s, b) => s + bDef(b).bath, 0);
  if (spas.length && G.plan && G.plan.spa) {
    for (const b of spas) { const d = bDef(b), per = G.plan.spa * d.bath / bath, r = per * d.spend; if (d.rep) G.reputation = Math.min(1, G.reputation + d.rep * 0.1); earn(G, r, 'spa'); b.revenueToday += r; b.revenueTotal += r; b.visitsToday += Math.round(per); }
  }
  // Wareneinsatz: Essen, Zimmer, Leihgeräte und das Personal dort gehen vom Umsatz ab
  const goods = T.gastro * GOODS.gastro + T.hotel * GOODS.hotel + (T.service + (T.spa || 0)) * GOODS.service;
  if (goods > 0) pay(G, Math.round(goods), 'costGoods');
  const income = T.tickets + T.gastro + T.hotel + T.service + T.night + T.parking + T.rodel + (T.tour || 0) + (T.loipe || 0) + (T.schlitten || 0) + (T.spa || 0) + (T.zip || 0);
  const costs = T.costLift + T.costMaint + T.costStaff + T.costSnow + T.costGroom + T.costInterest + T.costLight + T.costEvents + (T.costVillage || 0) + (T.costGoods || 0);
  const sat = T.satN ? T.satSum / T.satN : null;
  if (sat !== null) G.reputation = clamp(G.reputation * 0.8 + (sat / 100) * 0.2 + (G.activeEvent ? EVENTS[G.activeEvent.id].rep : 0), 0, 1);
  if (!isFinite(G.reputation)) G.reputation = 0.5; // Schutz: eine ungültige Bewertung würde keine Gäste mehr bringen
  G.record = Math.max(G.record, T.guests);
  const entry = { s: G.season, y: G.year, d: G.day, guests: T.guests, income, costs, build: T.build + T.land, sat, weather: G.weather, money: G.money, cmp: topComplaints(T), T: { ...T, cmp: undefined, cmpN: undefined } };
  G.history.push(entry);
  if (G.history.length > 60) G.history.shift();
  if (!isSandbox(G)) G.stats.rescues += T.rescues || 0;
  checkGoals(G);
  taskFeedback(G);
  wishStep(G, entry);
  const report = { ...entry, cmpN: T.cmpN };

  if (W) {
    // Setzen und Schmelze nach Höhe (Tageshöchstwert: Sonne und Föhn wärmer)
    const tMax = G.temp + (G.weather === 'sonne' || G.weather === 'foehn' ? 5 : 2), ref = meltRef();
    if (!G.snowTab || G.snowTab.length !== SNOW_N) snowTabReset(G);
    for (let i = 0; i < SNOW_N; i++) G.snowTab[i] = Math.max(0, G.snowTab[i] * 0.985 - Math.max(0, tMax - MELT_LAPSE * (i * SNOW_STEP - ref)) * MELT_K);
    if (G.temp > 0) for (const p of G.paths) for (let k = 0; k < p.cannon.length; k++) p.cannon[k] = Math.max(0, p.cannon[k] - G.temp * 1.1);
    G.snowBase *= 0.985;
  }
  G.day++;
  const seasonEnd = G.day >= seasonDays(G);
  if (seasonEnd) { endSeason(G); startDay(G, false); Bus.emit('dayEnd', report); return; }
  rollWeather(G);
  report.nextWeather = G.weather;
  if (W) {
    const nightT = G.temp - 3;
    // Wasser: Teiche füllen sich langsam nach, der Bach liefert eine feste Menge pro Nacht
    const cap = waterCap(G);
    G.water = Math.min(cap, (G.water || 0) + cap * 0.08 * maxB(G, 'teich', 'refill', 1) + (G.temp > 0 ? cap * 0.08 : 0));
    for (const b of G.buildings) if (b.type === 'kanone') b.snowing = false;
    const cannons = G.buildings.filter((b) => b.type === 'kanone' && !b.build && nightT <= (bDef(b).warm ? 0 : -2));
    if (cannons.length) {
      // Kanonen an den dünnsten Stellen zuerst
      const need = (c) => { let s = 0, n = 0; const R = bDef(c).radius; for (const p of G.paths) if (p.type === 'piste') for (let k = 0; k < p.pts.length; k += 2) if (Math.abs(p.pts[k].x - c.x) < R && Math.hypot(p.pts[k].x - c.x, p.pts[k].z - c.z) < R) { s += snowAt(G, p, k); n++; } return n ? s / n : 999; };
      cannons.forEach((c) => { c._need = need(c); });
      cannons.sort((a, b) => a._need - b._need);
      let avail = WATER_STREAM + G.water, ran = 0;
      for (const c of cannons) {
        const use = WATER_GUN * (bDef(c).power || 1);
        if (use > avail) continue;
        avail -= use; ran++; c.snowing = true;
        const add = (4 + Math.min(6, -nightT) * 0.8) * (bDef(c).power || 1);
        const R = bDef(c).radius;
        for (const p of G.paths) if (p.type === 'piste') for (let k = 0; k < p.pts.length; k++) {
          const d = Math.hypot(p.pts[k].x - c.x, p.pts[k].z - c.z);
          if (d < R) p.cannon[k] = Math.min(150, p.cannon[k] + add * (1 - d / R * 0.5));
        }
        pay(G, 150, 'costSnow');
      }
      G.water = Math.max(0, Math.min(G.water, avail));
      report.snowMade = ran > 0; report.guns = ran; report.gunsDry = cannons.length - ran;
      if (report.gunsDry > 0 && (G.dryMsg ?? -9) < G.day - 4) { G.dryMsg = G.day; msg(G, '💧 Das Wasser reichte nur für ' + ran + ' von ' + cannons.length + ' Schneekanonen. ' + (cap ? 'Ein größerer Speicherteich hilft.' : 'Baue einen Speicherteich!'), 'warn'); }
    }
    if (G.newSnow > 0) {
      G.snowBase += G.newSnow;
      if (!G.snowTab || G.snowTab.length !== SNOW_N) snowTabReset(G);
      for (let i = 0; i < SNOW_N; i++) G.snowTab[i] += G.newSnow * snowAlt(i * SNOW_STEP);
      for (const p of G.paths) for (let k = 0; k < p.groom.length; k++) p.groom[k] = Math.min(p.groom[k], 0.7);
      G.avalancheRisk = G.newSnow >= 26 ? clamp((G.newSnow - 18) / 40, 0.2, 0.7) : G.avalancheRisk * 0.5;
    } else G.avalancheRisk *= 0.5;
    const garages = countB(G, 'pistenraupe');
    if (garages) {
      let capM = sumB(G, 'pistenraupe', 'groom');
      const list = G.paths.filter((p) => p.type === 'piste').sort((a, b) => avg(a.groom) - avg(b.groom));
      for (const p of list) { if (capM <= 0) break; p.groom.fill(1); capM -= p.len; }
      pay(G, garages * 300, 'costGroom');
    }
    for (const p of G.paths) for (let k = 0; k < p.groom.length; k++) p.groom[k] = Math.min(1, p.groom[k] + 0.06);
  }
  Bus.emit('dayEnd', report);
  startDay(G, false);
}
function avg(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }

// Tageskosten eines Lifts für Strom und Technik (ohne Personal), mit Verschleiß
function liftOpCost(l) { const d = LIFTS[l.type]; return (d.op + d.opM * l.g.len) * wearFactor(l); }

// Gastronomie: Plätze, Bedarf und was gestern (oder heute nach Mittag) gemessen wurde.
// Bedarf: zur Spitzenzeit sitzen etwa 14 % der Gästegruppen eines Tages gleichzeitig beim Essen. Gemessen im Vorführgebiet
// mit unbegrenzt vielen Tischen (13,7–14,6 %); die früheren 6 % stammten aus Tagen, an denen viele Gäste gar keine Hütte fanden.
const GASTRO_PEAK = 0.14;
// Wie voll war ein Betrieb mittags (nach 14 Uhr: heute, sonst gestern)? seen: schon einen Mittag lang offen; rej: abgewiesene
// Gäste; full: voll, d. h. er hat mehr als nur eine Handvoll Gruppen abgewiesen (mindestens zwei und ein Viertel seiner Tische)
function gastroLoad(G, b) {
  const today = G.time >= 840, seen = !!(today ? b.seenT : b.seenY), cap = bDef(b).cap, k = G.plan ? G.plan.k : 1;
  const peak = seen ? (today ? b.peakT : b.peakY) || 0 : 0, rej = seen ? Math.round((today ? b.fullT : b.fullY) || 0) : 0;
  return { cap, seen, peak, rej, full: rej > 0 && rej >= Math.max(2 * k, cap * k / 4) };
}
// Messwerte verwerfen (versetzt, ausgebaut, neu eröffnet)
function gastroFresh(b) { b.peakY = b.fullY = b.peakT = b.fullT = 0; b.seenY = b.seenT = false; }
// Was hilft der Gastronomie am meisten? Meiste betroffene Gäste zuerst. k: 'voll' (Betrieb o war mittags voll; up: noch
// ausbaubar), 'fehlt' (Strecke oder Lift o: dort bekamen Gäste Riesenhunger, und ein freier Tisch ist weit weg), 'abseits'
function gastroAdvice(G, g = gastroInfo(G)) {
  const C = foodCover(G), res = [];
  if (!C) return res;
  C.huts.forEach((b, h) => { if (C.load[h].full) res.push({ k: 'voll', o: b, n: C.load[h].rej, up: (b.level || 1) < maxLevel(b.type) }); });
  const min = Math.max(2 * g.k, g.guests * 0.01);
  for (const { o, n } of g.hAt) if (n >= min) {
    let far = false;
    if (o.kind === 'path') { const c = C.paths.find((q) => q.p === o); if (c) { let s = 0; for (const v of c.cls) if (v === 1 || v === 3) s++; far = s > c.cls.length / 2; } }
    else { const t = G.nav.liftTop.get(o.id); for (const m in C.A) far = far || (t !== undefined && C.A[m][t] > FOOD_NEAR); }
    if (far) res.push({ k: 'fehlt', o, n });
  }
  res.sort((a, b) => b.n - a.n);
  for (const b of g.off) res.push({ k: 'abseits', o: b, n: 0 });
  return res;
}
function gastroInfo(G) {
  const all = G.buildings.filter((b) => !b.build && BUILDINGS[b.type].cat === 'gastro' && !BUILDINGS[b.type].apres && !bShut(G, b));
  // Betriebe abseits aller Wege zählen nicht: dort kommt kein Gast vorbei
  const list = all.filter((b) => gastroReachable(G, b)), off = all.filter((b) => !gastroReachable(G, b));
  const seats = list.reduce((s, b) => s + bDef(b).cap, 0);
  const groups = G.plan ? G.plan.objs : 0;
  const need = Math.ceil(groups * GASTRO_PEAK);
  // gemessene Werte: nach 14 Uhr von heute, sonst vom letzten Tag
  const today = G.time >= 840, T = G.today, last = G.history[G.history.length - 1];
  const src = today ? T : last && last.T && last.s === G.season ? last.T : null;
  const guests = today ? T.guests : last ? last.guests : 0;
  const full = src ? Math.round(src.gastroFull || 0) : null;
  const avg = src && src.gOccT ? src.gOccSum / src.gOccT : null, peak = src ? src.gOccPeak || 0 : null;
  const per = list.map((b) => { const l = gastroLoad(G, b); return { b, cap: l.cap, seen: l.seen, peak: l.peak, full: l.rej, over: l.full }; }).sort((a, b) => b.full - a.full || b.peak - a.peak);
  // wo hatten Gäste Riesenhunger? (Pisten/Lifte, die es noch gibt, meiste zuerst)
  const hAt = src && src.hungerAt ? Object.entries(src.hungerAt).map(([id, n]) => ({ o: G.byId.get(+id), n })).filter((x) => x.o).sort((a, b) => b.n - a.n) : [];
  return { list, off, hAt, hungry: hAt.reduce((s, x) => s + x.n, 0), k: G.plan ? G.plan.k : 1, seats, need, groups, guests, full, share: full !== null && guests ? full / guests : 0, avg, peak, per, measured: !!src, today };
}

function endSeason(G) {
  const h = G.history.filter((e) => e.s === G.season && e.y === G.year);
  const sum = (f) => h.reduce((s, e) => s + (e[f] || 0), 0);
  const rep = { season: G.season, year: G.year, guests: sum('guests'), income: sum('income'), costs: sum('costs'), build: sum('build'),
    best: h.reduce((m, e) => Math.max(m, e.guests), 0), rating: G.reputation };
  const pause = G.buildings.reduce((s, b) => s + bDef(b).maint * wearFactor(b) * 8, 0) + G.lifts.reduce((s, l) => s + LIFTS[l.type].op * wearFactor(l) * 4, 0);
  pay(G, pause, 'costMaint');
  rep.pause = pause;
  // Gewinnsteuer auf den Saisongewinn; Investitionen (Bau, Land) dieser Saison mindern ihn
  rep.taxBase = Math.max(0, rep.income - rep.costs - pause - rep.build);
  rep.tax = isSandbox(G) ? 0 : seasonTax(rep.taxBase);
  if (rep.tax) G.money -= rep.tax;
  settleTasks(G, h, rep);
  // Gästewunsch: ein laufender endet mit der Saison, ein geschaffter wartet aufs Abholen
  if (G.wish && G.wish.id && !G.wish.won) G.wish = null;
  // Verschleiß: alles Fertige wird eine Saison älter
  for (const o of [...G.lifts, ...G.buildings]) if (!o.build) o.age = (o.age || 0) + 1;
  G.seasonLog.push(rep);
  // Preis je Saison merken
  G.prices = G.prices || {};
  G.prices[G.season] = G.price;
  if (G.season === 'winter') { G.season = 'summer'; G.weather = 'sonne'; G.temp = 18; G.wind = 8; G.snowBase = 0; }
  else { G.season = 'winter'; G.year++; G.weather = 'sonne'; G.temp = -4; G.snowBase = Math.round((22 + rnd() * 22) * climate().snow * warmSnow(G)); }
  snowTabReset(G);
  G.price = G.prices[G.season] || (G.season === 'summer' ? 24 : 39);
  G.day = 0; G.newSnow = 0; G.avalancheRisk = 0; G.wq = [];
  progressBuild(G, 12); // Bauarbeiten in der Saisonpause
  G.water = waterCap(G); // Teiche füllen sich in der Pause
  growVillage(G, rep);
  for (const p of G.paths) { p.cannon.fill(0); p.groom.fill(1); }
  lateSeason(G, rep);
  checkGoals(G); // nach lateSeason: neue Gütesiegel zählen sofort
  Bus.emit('seasonEnd', rep);
}

// ---------- Spätes Spiel: Saisonaufträge, Prestige, Gütesiegel, Klima, Konkurrenz, Trends (Karriere ab Jahr LATE_YEAR) ----------
const lateOn = (G) => !isSandbox(G) && G.year >= LATE_YEAR;
function trendM(G) { const m = lateOn(G) && G.trend && TRENDS[G.trend.id] ? TRENDS[G.trend.id].m : null; return (k) => (m && m[k]) || 1; }
// Nachbargebiet anlegen (auch für ältere Spielstände, die schon weiter sind): fester Startwert aus dem Seed, ohne Zufall
function ensureLate(G) {
  if (!lateOn(G)) return;
  if (!G.rival) G.rival = { name: RIVAL_NAMES[Math.abs(G.seed || 0) % RIVAL_NAMES.length], km: Math.min(RIVAL_MAX, RIVAL_KM0 + (G.year - LATE_YEAR) * 3), pf: 1 };
}
// Skiverbund: was noch fehlt (leer = Vertrag möglich) und Abschluss
function verbundMissing(G) {
  const m = [];
  if (!G.rival || !lateOn(G)) return ['Das Nachbargebiet gibt es erst ab Winter ' + LATE_YEAR + '.'];
  if (!verbundLifts(G).length) m.push('Eine fertige Kabinen- oder Pendelbahn, deren Bergstation höchstens ' + VERBUND.edge + ' m vom Rand deines bebaubaren Gebiets und mindestens ' + VERBUND.rise + ' m über dem Tal liegt.');
  if (G.reputation * 5 < VERBUND.minStars - 0.05) m.push(String(VERBUND.minStars).replace('.', ',') + ' Sterne Bewertung.');
  if (!canAfford(G, VERBUND.cost)) m.push(fmtMoney(VERBUND.cost) + ' für den Vertrag.');
  return m;
}
function startVerbund(G) {
  if (!G.rival || G.rival.link || verbundMissing(G).length) return false;
  pay(G, VERBUND.cost, 'build'); G.rival.link = true;
  msg(G, '🤝 Skiverbund mit ' + G.rival.name + ': Ab morgen gilt der gemeinsame Skipass!', 'good');
  computePlan(G);
  return true;
}
// Aufträge der abgelaufenen Saison abrechnen (vor dem Saisonwechsel)
function settleTasks(G, h, rep) {
  if (!G.tasks || !G.tasks.length || isSandbox(G)) { G.tasks = []; return; }
  rep.tasks = [];
  let all = true;
  for (const t of G.tasks) {
    if (!TASKS[t.id]) continue;
    const st = taskState(G, t, h);
    const reward = taskReward(G, st.D);
    rep.tasks.push({ id: t.id, icon: st.D.icon, text: st.text, ok: st.ok, reward, prestige: st.D.prestige });
    if (st.ok) { earn(G, reward, 'reward'); G.prestige = (G.prestige || 0) + st.D.prestige; G.stats.tasks++; } else all = false;
  }
  if (all && rep.tasks.length >= 3) { G.prestige = (G.prestige || 0) + TASKS_ALL; rep.tasksAll = TASKS_ALL; }
  G.tasks = [];
}
// Nach dem Saisonwechsel: Gütesiegel prüfen, Jahreswechsel (Klima, Konkurrenz, Trend), neue Aufträge ziehen (ab TASK_YEAR)
function lateSeason(G, rep) {
  if (isSandbox(G)) return;
  G.seals = G.seals || [];
  rep.seals = [];
  for (const id in SEALS) if (!G.seals.includes(id) && SEALS[id].check(G)) { G.seals.push(id); rep.seals.push(id); G.prestige = (G.prestige || 0) + SEAL_PRESTIGE; }
  if (lateOn(G)) lateYear(G, rep);
  if (G.year < TASK_YEAR) return;
  // drei neue Aufträge für die neue Saison
  const pool = Object.keys(TASKS).filter((id) => !TASKS[id].can || TASKS[id].can(G));
  G.tasks = [];
  while (G.tasks.length < 3 && pool.length) { const id = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; G.tasks.push({ id, ...TASKS[id].init(G) }); }
  rep.newTasks = G.tasks.map((t) => ({ icon: TASKS[t.id].icon, text: TASKS[t.id].text(t, G) }));
  rep.prestige = G.prestige || 0;
}
// spätes Spiel (ab LATE_YEAR): Konkurrenz, Klima und Trend
function lateYear(G, rep) {
  const first = !G.rival;
  ensureLate(G);
  if (G.season === 'winter') {
    // Klimawandel
    if (G.year >= WARM_FROM && (G.warm || 0) < WARM_MAX) { G.warm = Math.min(WARM_MAX, Math.round(((G.warm || 0) + WARM_STEP) * 10) / 10); rep.warm = G.warm; }
    // Konkurrenz baut aus und setzt ihre Preise neu
    const R = G.rival;
    if (!first) { const add = RIVAL_GROW[0] + rnd() * (RIVAL_GROW[1] - RIVAL_GROW[0]); R.km = Math.min(RIVAL_MAX, Math.round((R.km + add) * 10) / 10); }
    R.pf = Math.round((rnd() < 0.2 ? 0.84 : 0.94 + rnd() * 0.14) * 100) / 100;
    rep.rival = { name: R.name, km: R.km, price: rivalPrice(R, true), first, sale: R.pf < 0.9 };
    // Trend
    if (!G.trend || G.year > G.trend.until) {
      const ids = Object.keys(TRENDS).filter((k) => !G.trend || k !== G.trend.id);
      G.trend = { id: ids[Math.floor(rnd() * ids.length)], until: G.year + TREND_YEARS - 1 };
      rep.trend = G.trend.id;
    }
  }
}

function growVillage(G, rep) {
  const V = G.village; if (!V) return;
  V.xp += rep.guests * (V.done.includes('mkt') ? VILLAGE_PROJECTS.mkt.growth : 1) * (V.done.includes('rail') ? 1.2 : 1);
  if (V.done.includes('rail')) G.reputation = Math.min(1, G.reputation + 0.02);
  const target = Math.min(villageSites(G).length, Math.floor(4 * Math.sqrt(V.xp / 10000)));
  let grow = Math.min(8, target - V.houses);
  if (grow > 0 && CURMAP) {
    // echte Karte: Bauplätze überspringen, auf denen inzwischen Pisten, Lifte oder Gebäude stehen
    const S = villageSites(G), skip = new Set(V.skip || []);
    let n = 0, ok = 0;
    for (let i = 0; i < S.length && ok < V.houses + grow; i++) { if (skip.has(i)) continue; if (n >= V.houses && !villageSiteFree(G, S[i])) { skip.add(i); continue; } ok++; n++; }
    V.skip = [...skip];
    grow = Math.min(grow, ok - V.houses);
  }
  if (grow > 0) {
    V.houses += grow; rep.village = grow;
    clearVillageTrees(G); refreshLiftsNear(G);
    msg(G, '🏘️ Das Dorf wächst: ' + grow + ' neue Ferienhäuser mit ' + grow * VILLAGE_BEDS + ' Gästebetten!', 'good', villageFocus());
  }
}

// Ziele: stellt nur fest, was erreicht ist – die Prämie gibt es erst beim Abholen (claim)
function checkGoals(G) {
  if (isSandbox(G)) return;
  for (const g of GOALS) {
    if (G.goalsDone.includes(g.id)) continue;
    if (goalOk(G, g)) { G.goalsDone.push(g.id); Bus.emit('goal', g); }
  }
}
// Was abholbereit ist, wird aus dem Spielstand berechnet (nicht gespeichert): erreichte Ziele, das aktuelle Kapitel,
// sobald alle seine Ziele abgeholt sind, Medaillen-Stufen, die der aktuelle Wert hergibt, und ein geschaffter Gästewunsch
function claimable(G) {
  if (isSandbox(G)) return [];
  const out = GOALS.filter((g) => G.goalsDone.includes(g.id) && !G.goalsPaid.includes(g.id)).map((g) => ({ k: 'goal', id: g.id }));
  const c = chapterNow(G);
  if (c && chapterGoals(c.n).every((g) => G.goalsPaid.includes(g.id))) out.push({ k: 'chapter', id: c.n });
  for (const id in MEDALS) if (medalTier(G, id) > (G.medals[id] || 0)) out.push({ k: 'medal', id });
  if (G.wish && G.wish.won) out.push({ k: 'wish', id: G.wish.id });
  return out;
}
// Belohnung abholen: Geld, Prestige, Medaille, Freischaltung. false, wenn es nichts (mehr) abzuholen gibt
function claim(G, c) {
  if (isSandbox(G) || !claimable(G).some((x) => x.k === c.k && x.id === c.id)) return false;
  if (c.k === 'goal') { const g = GOALS.find((x) => x.id === c.id); G.goalsPaid.push(g.id); if (g.reward) earn(G, g.reward, 'reward'); }
  else if (c.k === 'chapter') { const C = CHAPTERS[c.id - 1]; G.medals['k' + c.id] = 1; if (C.money) earn(G, C.money, 'reward'); G.prestige = (G.prestige || 0) + CHAPTER_PRESTIGE; }
  else if (c.k === 'medal') { const t = medalTier(G, c.id); for (let i = G.medals[c.id] || 0; i < t; i++) G.prestige = (G.prestige || 0) + MEDAL_PRESTIGE[i]; G.medals[c.id] = t; }
  else if (c.k === 'wish') { earn(G, WISH_REWARD, 'reward'); G.reputation = Math.min(1, G.reputation + WISH_REP); G.stats.wishes++; G.wish = { wait: WISH_PAUSE }; }
  if (c.k !== 'goal') checkGoals(G); // Prestige, Gold-Medaillen
  return true;
}
// Saisonaufträge: einmal am Tag Rückmeldung (erstmals erfüllt bzw. gerissen) und zur Halbzeit ein Zwischenstand
function taskFeedback(G) {
  if (isSandbox(G) || !G.tasks || !G.tasks.length) return;
  let ok = 0, on = 0;
  const frac = (G.day + 1) / seasonDays(G);
  for (const t of G.tasks) {
    if (!TASKS[t.id]) continue;
    const st = taskState(G, t), D = st.D;
    if (!D.end && !D.max && st.ok && !t.hit) { t.hit = true; Bus.emit('task', { t, text: st.text, icon: D.icon, state: 'ok' }); }
    if (!D.end && D.max && !st.ok && !t.lost) { t.lost = true; Bus.emit('task', { t, text: st.text, icon: D.icon, state: 'lost' }); }
    // auf Kurs: „höchstens“ noch nicht gerissen, Stand am Saisonende derzeit erfüllt, sonst mindestens so weit wie die Saison
    if (t.hit) ok++; else if (!t.lost && (D.max || D.end ? st.ok : st.goal > 0 && st.cur / st.goal >= frac)) on++;
  }
  if (G.day + 1 === Math.round(seasonDays(G) / 2)) Bus.emit('task', { state: 'half', ok, on, n: G.tasks.length });
}
// Gästewunsch (nach dem Tageseintrag): auslösen, Tage zählen, geschafft oder verfehlt
function wishStep(G, e) {
  if (isSandbox(G)) return;
  const W = G.wish;
  if (W && W.won) return; // wartet aufs Abholen
  if (W && W.id) {
    if (!e.guests) return; // Tage ohne Gäste zählen nicht
    W.ok = (e.cmp || []).includes(W.id) ? 0 : W.ok + 1;
    W.left--;
    if (W.ok >= WISH_OK) { G.wish = { id: W.id, won: true }; Bus.emit('wish', { id: W.id, state: 'ok' }); }
    else if (W.left <= 0 || W.left < WISH_OK - W.ok) { G.wish = { wait: WISH_PAUSE }; Bus.emit('wish', { id: W.id, state: 'fail' }); }
    return;
  }
  if (W && W.wait > 0) { if (--W.wait <= 0) G.wish = null; return; }
  // neuer Wunsch: dieselbe Beschwerde an den letzten zwei Tagen dieser Saison, und es bleibt genug Zeit bis zum Saisonende
  const p = G.history[G.history.length - 2];
  if (!p || p.s !== e.s || p.y !== e.y || !e.guests || !p.guests || G.day + 1 + WISH_OK > seasonDays(G)) return;
  const id = (e.cmp || []).find((k) => !WISH_SKIP.includes(k) && (p.cmp || []).includes(k));
  if (!id) return;
  G.wish = { id, left: WISH_DAYS, ok: 0 };
  Bus.emit('wish', { id, state: 'new' });
}

function scheduleEvent(G, id) {
  const E = EVENTS[id];
  if (!E.check(G)) return 'Voraussetzung fehlt: ' + E.need;
  if (E.season && E.season !== G.season) return 'Nur im ' + (E.season === 'winter' ? 'Winter' : 'Sommer') + '.';
  if ((G.eventCool[eventCoolKey(G, id)] || -1) > G.day) return 'Erst wieder in einigen Tagen möglich.';
  if (G.day + 1 >= seasonDays(G)) return 'Die Saison endet morgen.';
  if (!canAfford(G, E.cost)) return 'Nicht genug Geld.';
  G.nextEvent = { id, day: G.day + 1, season: G.season };
  if (id === 'konzert') G.nextEvent.star = (G.eventsHeld + G.year + G.day) % STARS.length;
  return '';
}
// Wartezeit je Saison merken: Die Tage beginnen jede Saison bei 0 – ein Event der letzten Saisontage sperrte sonst die ganze nächste
function eventCoolKey(G, id) { return id + '/' + G.year + G.season; }

// Läuft die Schau des heutigen Events gerade? (Zeitfenster EVENTS[id].show) → Event-Kennung oder null
function eventShowOn(G) {
  const a = G.activeEvent, E = a && EVENTS[a.id];
  return E && E.show && G.time >= E.show[0] && G.time < E.show[1] ? a.id : null;
}
// Wo ein Event stattfindet (für Kameraflug und Schau): Strecke (Rennen, Fackelabfahrt) oder Platz neben einem Betrieb.
// Liefert { x, z, fx, fz, r, path?, b? }: Mittelpunkt, Richtung zum Publikum (Kamera schaut dagegen), Größe; null = kein Ort
function eventSpot(G, id) {
  const longest = (list) => list.sort((a, b) => b.len - a.len)[0] || null;
  if (id === 'rennen' || id === 'fackel' || id === 'bikerace') {
    const p = id === 'rennen' ? longest(G.paths.filter((q) => q.type === 'piste' && q.diff >= 2 && q.len >= 600))
      : id === 'bikerace' ? longest(G.paths.filter((q) => q.type === 'trail' && q.len >= 800))
        : longest(G.paths.filter((q) => q.type === 'piste' && q.night)) || longest(G.paths.filter((q) => q.type === 'piste'));
    if (!p || p.pts.length < 2) return null;
    // Ziel am unteren Ende; die Kamera steht talseitig und schaut den Zielhang (die letzten ~140 m) hinauf
    const n = p.pts.length, e = p.pts[n - 1];
    let k = n - 1, len = 0;
    while (k > 0 && len < 140) { len += Math.hypot(p.pts[k].x - p.pts[k - 1].x, p.pts[k].z - p.pts[k - 1].z); k--; }
    const a = p.pts[k], dl = Math.hypot(e.x - a.x, e.z - a.z) || 1;
    return { x: (e.x + a.x) / 2, z: (e.z + a.z) / 2, fx: (e.x - a.x) / dl, fz: (e.z - a.z) / dl, r: 230, path: p };
  }
  const want = id === 'party' ? ['gaudialm', 'schirmbar'] : id === 'konzert' ? ['restaurant'] : ['restaurant', 'huette'];
  let b = null;
  for (const t of want) { b = G.buildings.filter((q) => q.type === t && !q.build).sort((u, v) => (v.revenueTotal || 0) - (u.revenueTotal || 0))[0] || null; if (b) break; }
  if (!b) return null;
  // Festplatz neben dem Betrieb: von acht Richtungen die ebenste, möglichst nicht auf einer Strecke oder im Wasser
  const d = bDef(b), size = id === 'konzert' ? 26 : 14, off = Math.max(d.w, d.d) / 2 + size + 4;
  let best = null, bc = 1e9;
  for (let k = 0; k < 8; k++) {
    const ang = b.rot + k * Math.PI / 4, x = b.x + Math.sin(ang) * off, z = b.z + Math.cos(ang) * off;
    let lo = 1e9, hi = -1e9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const h = th(G, x + i * size, z + j * size); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    let c = (hi - lo) + (k ? 1.5 : 0) + (inLake(x, z, size) ? 200 : 0);
    for (const p of G.paths) if (distToPath(p, x, z)[0] < p.width / 2 + size * 0.7) { c += 25; break; }
    for (const o of G.buildings) if (o !== b && Math.hypot(o.x - x, o.z - z) < size + Math.max(bDef(o).w, bDef(o).d) / 2) { c += 40; break; }
    if (c < bc) { bc = c; best = { x, z, ang }; }
  }
  // Bühne am Platzrand gegenüber dem Betrieb, das Publikum steht zwischen Bühne und Betrieb
  return { x: best.x, z: best.z, fx: -Math.sin(best.ang), fz: -Math.cos(best.ang), r: id === 'konzert' ? 150 : 115, b };
}

// ---------- Gäste ----------
let skierSeq = 1;
// Beschwerde: v Punkte je Gast (Gewicht für topComplaints), dazu die Zahl der Gäste, die das heute mindestens einmal
// gestört hat (cmpN, für die Spielauswertung; steht nicht im Verlauf und nicht im Spielstand)
const GRIPE_BIT = Object.fromEntries(Object.keys(COMPLAINTS).map((k, i) => [k, 1 << i]));
function gripe(G, s, key, v) {
  const T = G.today, bit = GRIPE_BIT[key];
  T.cmp[key] = (T.cmp[key] || 0) + v * s.k;
  if (!(s.gripes & bit)) { s.gripes |= bit; T.cmpN[key] = (T.cmpN[key] || 0) + s.k; }
}
function think(s, text) {
  s.thoughts.unshift(text);
  if (s.thoughts.length > 4) s.thoughts.pop();
}

function spawnGuest(G, night) {
  const k = G.plan.k, W = isWinter(G);
  let type = 'ski';
  if (!W) {
    const hasTrail = G.paths.some((p) => p.type === 'trail' && pathUsable(p));
    const fam = G.plan.rodel || countB(G, 'spielplatz');
    const r = rnd();
    type = r < (hasTrail ? 0.28 : 0) ? 'bike' : r < (hasTrail ? 0.28 : 0) + (fam ? 0.25 : 0.05) ? 'family' : 'hike';
  }
  // Langläufer: Anteil nach der Langlauf-Nachfrage des Tages; sie parken am Start einer offenen Loipe
  // Rodler ebenso: sie parken unten an einer offenen Rodelbahn
  if (W && !night && (G.plan.xc || G.plan.sled)) {
    const r = rnd() * Math.max(1, G.plan.total), xc = G.plan.xc || 0;
    if (r < xc) {
      const loipes = G.paths.filter((p) => p.type === 'loipe' && pathUsable(p));
      if (loipes.length) return spawnXc(G, loipes);
    } else if (r < xc + (G.plan.sled || 0)) {
      const runs = G.paths.filter((p) => p.type === 'schlitten' && pathUsable(p));
      if (runs.length) return spawnSled(G, runs);
    }
  }
  // Tourengeher: brauchen eine offene Route, die im Tal beginnt
  let tourStart = -1;
  if (W && !night) {
    const tours = G.paths.filter((p) => p.type === 'tour' && pathUsable(p) && G.nav.nodes[G.nav.pathBase.get(p.id) + p.pts.length - 1].valley);
    if (tours.length && rnd() < 0.07 + (G.newSnow >= 10 ? 0.06 : 0) + Math.min(0.05, tours.length * 0.015)) { type = 'tour'; const p = pick(tours); tourStart = G.nav.pathBase.get(p.id) + p.pts.length - 1; }
  }
  const r = rnd();
  const begF = (countB(G, 'verleih') || countB(G, 'skischule')) ? 0.42 : 0.33;
  const skill = r < begF ? 0 : r < begF + 0.45 ? 1 : 2;
  // Ankunft: fiktiv am Dorfplatz, auf echten Karten (große Täler) direkt bei einer Talstation bzw. am Start der Tour
  // Fiktive Karte: wer zu einem Lift weit weg vom Dorfplatz will, kommt ebenfalls dort an (Skibus) statt stundenlang zu laufen
  let ax = SPAWN.x, az = SPAWN.z, firstLift = null;
  if (CURMAP && tourStart >= 0) { const n = G.nav.nodes[tourStart]; ax = n.x; az = n.z; }
  else if (type !== 'tour' && type !== 'family') {
    firstLift = pickValleyLift(G, { mode: type === 'bike' ? 'bike' : type === 'ski' ? 'ski' : 'hike', skill, night }, false);
    if (firstLift && (CURMAP || Math.hypot(firstLift.a.x - SPAWN.x, firstLift.a.z - SPAWN.z) > BUS_MIN)) { ax = firstLift.a.x - firstLift.g.dx * 45; az = firstLift.a.z - firstLift.g.dz * 45; }
  }
  const s = {
    id: skierSeq++, name: pick(FIRST), type, mode: type === 'bike' ? 'bike' : type === 'ski' ? 'ski' : type === 'tour' ? 'tour' : 'hike', skill: type === 'tour' ? Math.max(1, skill) : skill,
    x: ax + (rnd() - 0.5) * 14, z: az + (rnd() - 0.5) * 10, hx: ax, hz: az, st: 'walk', node: -1,
    ci: Math.floor(rnd() * SKIER_COLORS.length), k, hunger: 0.05 + rnd() * 0.2, cold: 0, energy: 0.8 + rnd() * 0.4,
    party: partyLust(G, type, night),
    mood: 62, leaveAt: night ? 1235 + rnd() * 20 : 840 + rnd() * 150 - (skill === 0 ? 40 : 0), wantsHome: false,
    phase: rnd() * 6, amp: [0.25, 0.5, 0.7][skill] * (0.7 + rnd() * 0.5), lane: 0, laneT: 0, head: 0, lean: 0,
    pid: 0, lastPid: 0, runs: 0, night: !!night, wait: 0, timer: 0, alpha: 1, thoughts: [], seen: new Set(), gripes: 0,
  };
  if (W && type === 'ski' && s.skill === 2 && G.nav.free && G.nav.free.size && rnd() < 0.2 + (G.newSnow >= 15 ? 0.3 : 0)) { s.free = true; think(s, G.newSnow >= 15 ? 'Powder Day! Ab in den Tiefschnee! 🤩' : 'Mal sehen, ob es abseits der Pisten was gibt 🏔️'); }
  if (type === 'tour') {
    earn(G, 12 * k, 'tour'); G.today.guests += k;
    s.leaveAt += 60; s.mood += 4;
    think(s, 'Mit Fellen auf den Berg – mein Lieblingssport! 🥾');
    G.skiers.push(s);
    const n = G.nav.nodes[tourStart];
    walkTo(s, n.x, n.z, { type: 'resume', node: tourStart });
    return s;
  }
  if (W && s.skill === 0 && countB(G, 'skischule') && rnd() < maxB(G, 'skischule', 'lesson', 0.5)) { earn(G, 40 * k, 'service'); s.mood += 8; s.lesson = true; think(s, 'Heute mache ich einen Skikurs! 🎿'); }
  if (W ? countB(G, 'verleih') : countB(G, 'bikeshop') && type === 'bike') { if (rnd() < (W ? maxB(G, 'verleih', 'rent', 0.3) : 0.35)) earn(G, 25 * k, 'service'); }
  if (countB(G, 'parkplatz')) earn(G, 4 * k / 2.5, 'parking');
  const price = type === 'family' ? G.price * 0.7 : night ? G.price * 0.6 : G.price;
  earn(G, price * k, night ? 'night' : 'tickets');
  G.today.guests += k;
  const pm = clamp(((G.forecast && isFinite(G.forecast.fair) ? G.forecast.fair : 40) - G.price) * 0.5, -12, 8); // ohne Piste (z. B. nur Langläufer) gibt es keinen fairen Preis
  s.mood += pm;
  if (pm < -2) { gripe(G, s, 'price', -pm * 0.3); think(s, 'Ganz schön teuer hier … 💸'); }
  else if (pm > 4) think(s, 'Super Preis für so ein Gebiet! 👍');
  if (W && G.newSnow >= 20) think(s, 'Juhu, Neuschnee! ❄️');
  G.skiers.push(s);
  if (type === 'family') goFamily(G, s); else goToValleyLift(G, s, firstLift);
  return s;
}

function spawnXc(G, loipes) {
  const k = G.plan.k;
  let sum = 0; for (const p of loipes) sum += p.len;
  let r = rnd() * sum, p = loipes[0];
  for (const q of loipes) { r -= q.len; if (r <= 0) { p = q; break; } }
  const a = p.pts[0], b = p.pts[Math.min(2, p.pts.length - 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  // Parkplatz neben dem Start
  const ax = a.x - (b.z - a.z) / L * 18, az = a.z + (b.x - a.x) / L * 18;
  const skill = rnd() < 0.3 ? 0 : rnd() < 0.7 ? 1 : 2;
  const s = {
    id: skierSeq++, name: pick(FIRST), type: 'xc', mode: 'xc', skill,
    x: ax + (rnd() - 0.5) * 8, z: az + (rnd() - 0.5) * 8, hx: ax, hz: az, st: 'walk', node: -1,
    ci: Math.floor(rnd() * SKIER_COLORS.length), k, hunger: 0.05 + rnd() * 0.2, cold: 0, energy: 0.8 + rnd() * 0.4,
    mood: 64, leaveAt: Math.min(LIFT_CLOSE + 20, Math.max(840 + rnd() * 150, G.time + 120 + rnd() * 60)), wantsHome: false,
    phase: rnd() * 6, amp: 0.3, lane: 0, laneT: 0, head: 0, lean: 0,
    pid: 0, lastPid: 0, runs: 0, night: false, wait: 0, timer: 0, alpha: 1, thoughts: [], seen: new Set(), gripes: 0,
  };
  earn(G, 8 * k, 'loipe'); G.today.guests += k; G.today.xc = (G.today.xc || 0) + k;
  think(s, pick(['Heute wird gelangläuft! ⛷️', 'Frische Spur, frische Luft 🌲', 'Ein paar Runden auf der ' + p.name + ' 🎿']));
  G.skiers.push(s);
  walkTo(s, a.x, a.z, { type: 'xc', path: p.id });
  return s;
}
// Rodler: parken unten an der Bahn, ziehen den Schlitten zu Fuß hinauf und fahren hinunter (ein paar Mal)
const SLED_UP = 12, SLED_DOWN = 30; // Tempo bergauf zu Fuß / bergab auf dem Schlitten (wie Wanderer und gemütliche Skifahrer)
function spawnSled(G, runs) {
  const k = G.plan.k;
  let sum = 0; for (const p of runs) sum += p.len;
  let r = rnd() * sum, p = runs[0];
  for (const q of runs) { r -= q.len; if (r <= 0) { p = q; break; } }
  const n = p.pts.length, a = p.pts[n - 1], b = p.pts[Math.max(0, n - 3)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  // Parkplatz neben dem unteren Ende
  const ax = a.x - (b.z - a.z) / L * 16, az = a.z + (b.x - a.x) / L * 16;
  const s = {
    id: skierSeq++, name: pick(FIRST), type: 'sled', mode: 'sled', skill: rnd() < 0.5 ? 0 : 1,
    x: ax + (rnd() - 0.5) * 8, z: az + (rnd() - 0.5) * 8, hx: ax, hz: az, st: 'walk', node: -1,
    ci: Math.floor(rnd() * SKIER_COLORS.length), k, hunger: 0.05 + rnd() * 0.2, cold: 0, energy: 0.8 + rnd() * 0.4,
    mood: 64, leaveAt: Math.min(LIFT_CLOSE + 20, Math.max(840 + rnd() * 150, G.time + 120 + rnd() * 60)), wantsHome: false,
    phase: rnd() * 6, amp: 0.3, lane: 0, laneT: 0, head: 0, lean: 0,
    pid: 0, lastPid: 0, runs: 0, night: false, wait: 0, timer: 0, alpha: 1, thoughts: [], seen: new Set(), gripes: 0,
  };
  earn(G, 6 * k, 'schlitten'); G.today.guests += k; G.today.rodler = (G.today.rodler || 0) + k;
  think(s, pick(['Heute wird gerodelt! 🛷', 'Schlitten geschnappt und los 🛷', 'Auf zur ' + p.name + '!']));
  G.skiers.push(s);
  walkTo(s, a.x, a.z, { type: 'sled', path: p.id });
  return s;
}
// Wie weit hinauf? So weit, dass Aufstieg und Abfahrt bis zur Heimgehzeit passen – auf langen Bahnen höchstens gut zwei Stunden bergauf.
// Rückgabe: Strecke ab dem unteren Ende in Metern (0 = es lohnt nicht mehr)
function sledClimb(G, s, L) {
  const min = Math.min((Math.min(s.leaveAt, LIFT_CLOSE + 20) - G.time) * 0.9, 190);
  const d = Math.min(L, min / MIN_PER_SEC / (1 / SLED_UP + 1 / SLED_DOWN));
  return d >= Math.min(L, 150) ? d : 0;
}
function startSled(G, s, p) {
  if (!p || !pathUsable(p)) { goExit(G, s); return; }
  if (!p.cum) { p.cum = [0]; for (let k = 1; k < p.pts.length; k++) p.cum.push(p.cum[k - 1] + Math.hypot(p.pts[k].x - p.pts[k - 1].x, p.pts[k].z - p.pts[k - 1].z)); }
  const L = p.cum[p.cum.length - 1], up = sledClimb(G, s, L);
  if (!up) { goExit(G, s); return; }
  s.st = 'sled'; s.pid = p.id; s.ld = L; s.dir = -1; s.xk = p.pts.length - 2; s.upTo = L - up;
  if (!s.goal) s.goal = 1 + Math.floor(rnd() * 3); // gewünschte Abfahrten
  p.runsToday += s.k;
}
function endSled(G, s, p) {
  s.st = 'walk'; s.pid = 0;
  s.mood += 6 + Math.min(3, s.runs) * 2;
  think(s, pick(['Das war ein Spaß! 🛷', 'Rodeln macht einfach glücklich 😄', 'Die ' + p.name + ' ist toll!']));
  if (G.time < LIFT_CLOSE && tryXcHut(G, s)) return;
  goExit(G, s);
}
// Langlauf: der Spur folgen – Runden drehen bzw. hin und zurück, bis die Wunschstrecke geschafft ist
function startXc(G, s, p) {
  if (!p || !pathUsable(p)) { goExit(G, s); return; }
  if (!p.cum) { p.cum = [0]; for (let k = 1; k < p.pts.length; k++) p.cum.push(p.cum[k - 1] + Math.hypot(p.pts[k].x - p.pts[k - 1].x, p.pts[k].z - p.pts[k - 1].z)); }
  s.st = 'xc'; s.pid = p.id; s.ld = 0; s.dir = 1; s.done = 0; s.xk = 0; s.back = false;
  s.goal = clamp(3000 + rnd() * 9000 + s.skill * 2000, p.len, p.len * 6);
  s.loop = Math.hypot(p.pts[0].x - p.pts[p.pts.length - 1].x, p.pts[0].z - p.pts[p.pts.length - 1].z) < 8;
  p.runsToday += s.k;
}
function endXc(G, s, p) {
  s.st = 'walk'; s.pid = 0; s.runs++;
  // zufrieden, wenn genug Schnee lag
  const snowy = p && p.pts.every((q, k) => k % 4 || snowAt(G, p, k) >= 15);
  s.mood += snowy ? 8 : 3;
  think(s, snowy ? 'Was für eine herrliche Loipe! 😊' : 'Etwas dünn mit Schnee, aber schön war\'s.');
  if (G.time < LIFT_CLOSE && tryXcHut(G, s)) return;
  goExit(G, s);
}
// danach eine Hütte in der Nähe?
function tryXcHut(G, s) {
  if (s.hunger < 0.35) return false;
  let best = null, bd = 250;
  for (const b of G.buildings) {
    if (b.build || BUILDINGS[b.type].cat !== 'gastro' || bShut(G, b)) continue;
    const d = Math.hypot(b.x - s.x, b.z - s.z); if (d < bd) { bd = d; best = b; }
  }
  if (!best) return false;
  const door = bDoor(best);
  s.wantsHome = true;
  walkTo(s, door.x, door.z, { type: 'enter', b: best.id });
  return true;
}
// Was erwartet den Gast oben? Skifahrer achten auf die Pistenfarbe, Wanderer und Biker nur darauf, dass ein Weg hinunterführt
function liftPref(l, s) {
  if (s.mode === 'ski' || s.mode === 'tour') return l.topPref ? l.topPref[s.skill] : 0.5;
  return l.topPrefFoot ? l.topPrefFoot[s.mode] ?? 0.5 : 0.5;
}
// Lange Fußwege schrecken ab: 700 m Weg halbieren die Lust auf einen Lift etwa zweieinhalbmal
const walkWeight = (s, x, z) => Math.exp(-Math.hypot(x - s.x, z - s.z) / WALK_FAR);
const WALK_FAR = 700, BUS_MIN = 400; // ab BUS_MIN m zum Dorfplatz kommen und gehen Gäste an der Talstation (Skibus)
// Frühe Gäste (vor Liftöffnung) stellen sich schon an: der Lift ist bereit und öffnet gleich
const liftOpensSoon = (G, l) => G.time < LIFT_OPEN && !l.build && l.open && !(l.broken > 0) && liftSeasonOk(G, l) && liftWindOk(G, l);
// Tallift auswählen; near: Fußweg vom jetzigen Standort mitbewerten
function pickValleyLift(G, s, near) {
  const opts = G.nav.valleyLifts.filter((l) => (liftRunning(G, l) || liftOpensSoon(G, l)) && (!s.night || l.night));
  if (!opts.length) return null;
  let sum = 0; const w = opts.map((l) => { const v = (liftPref(l, s) / (1 + l.queue.length / 15) + 0.02) * (near ? walkWeight(s, l.a.x, l.a.z) : 1); sum += v; return v; });
  let r = rnd() * sum, ch = opts[0];
  for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) { ch = opts[i]; break; } }
  return ch;
}
function goToValleyLift(G, s, lift) {
  const ch = lift || pickValleyLift(G, s, true);
  if (!ch) { s.wantsHome = true; goExit(G, s); return; }
  walkTo(s, ch.a.x - ch.g.dx * 14, ch.a.z - ch.g.dz * 14, { type: 'queue', lift: ch.id });
}
function goFamily(G, s, skip) {
  // Familien: Rodelbahn, Spielplatz, Hütte im Tal (skip: Rodelbahn mit voller Schlange)
  const opts = [];
  for (const p of G.paths) if (p.type === 'rodel' && p.open && !p.closed && p !== skip) opts.push({ kind: 'rodel', p, x: p.pts[p.pts.length - 1].x, z: p.pts[p.pts.length - 1].z });
  for (const b of G.buildings) if (b.type === 'spielplatz' || (BUILDINGS[b.type].cat === 'gastro' && !bShut(G, b) && inValley(G, b.x, b.z))) opts.push({ kind: 'b', b, ...bDoor(b) });
  if (!opts.length || s.runs > 4 || G.time > s.leaveAt) { if (G.nav.valleyLifts.length && rnd() < 0.3 && G.time < s.leaveAt) { s.type = 'hike'; s.mode = 'hike'; goToValleyLift(G, s); return; } goExit(G, s); return; }
  // nahe Ziele bevorzugen
  let sum = 0; const w = opts.map((q) => { const v = walkWeight(s, q.x, q.z) + 0.02; sum += v; return v; });
  let r = rnd() * sum, o = opts[0];
  for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) { o = opts[i]; break; } }
  s.runs++;
  if (o.kind === 'rodel') walkTo(s, o.x, o.z, { type: 'rodel', path: o.p.id });
  else walkTo(s, o.x, o.z, { type: 'enter', b: o.b.id, back: 'family' });
}

function walkTo(s, x, z, then) { s.st = 'walk'; s.tx = x; s.tz = z; s.then = then; }
// Im Tal angekommen und Lust auf Après-Ski: zu Fuß zur nächsten Bar im Tal (wie von der Talstation hinüber), höchstens
// VALLEY_BAR m; eine eben volle Bar erst nach 20 min wieder
const VALLEY_BAR = 700;
function tryValleyBar(G, s) {
  if (!s.apresSeek || s.apresDone || s.night || G.time < 860 || G.time >= APRES_LAST) return false;
  let best = null, bd = VALLEY_BAR;
  for (const b of G.buildings) {
    const def = BUILDINGS[b.type];
    if (b.build || !def.apres || !inValley(G, b.x, b.z) || (s.fullB === b.id && G.time - s.fullT < 20)) continue;
    const d = Math.hypot(b.x - s.x, b.z - s.z); if (d < bd) { bd = d; best = b; }
  }
  if (!best) return false;
  const door = bDoor(best);
  s.retNode = nearestNode(G, s.x, s.z); // zurück zum Wegpunkt hier im Tal (nach einer Talfahrt nicht zur Bergstation)
  if (s.retNode < 0) s.retNode = null;
  if (rnd() < 0.4) think(s, 'Rüber zur ' + best.name + ' – Après-Ski! 🎶');
  walkTo(s, door.x, door.z, { type: 'enter', b: best.id });
  return true;
}
// Therme im Tal: nach dem Skitag (Wandertag) zu Fuß hinüber zum Aufwärmen, höchstens VALLEY_BAR m, bis 18 Uhr. Wer friert,
// will am ehesten, bei schlechtem Wetter viele, sonst wenige; die Entscheidung fällt einmal (spaDone)
function tryValleySpa(G, s) {
  if (s.spaDone || s.night || G.time >= 1080) return false;
  let best = null, bd = VALLEY_BAR;
  for (const b of G.buildings) {
    if (b.build || !BUILDINGS[b.type].spa || (s.fullB === b.id && G.time - s.fullT < 20)) continue;
    const d = Math.hypot(b.x - s.x, b.z - s.z); if (d < bd) { bd = d; best = b; }
  }
  if (!best) return false;
  s.spaDone = true;
  if (rnd() >= (s.cold > 0.5 ? 0.5 : WEATHER[G.weather].guests < 0.9 ? 0.3 : 0.06)) return false;
  s.spaDone = false; // erst nach dem Bad erledigt (eine volle Therme darf später noch einmal versucht werden)
  const door = bDoor(best);
  s.retNode = nearestNode(G, s.x, s.z);
  if (s.retNode < 0) s.retNode = null;
  if (rnd() < 0.4) think(s, s.cold > 0.5 ? 'Jetzt ab in die Therme zum Aufwärmen! ♨️' : 'Noch ein bisschen in die Therme ♨️');
  walkTo(s, door.x, door.z, { type: 'enter', b: best.id });
  return true;
}
// Lust auf Après-Ski (0–1): ab 0,4 will die Gruppe nach dem Skifahren feiern. Vor allem Skifahrer, kaum Familien,
// Tourengeher oder Nachtskiläufer; im Sommer (Sonnenterrasse) etwas weniger.
function partyLust(G, type, night) {
  if (night || type === 'family' || type === 'tour') return rnd() * 0.2;
  const fan = type === 'ski' ? 0.5 : 0.3;
  return (rnd() < fan ? 0.45 + rnd() * 0.55 : rnd() * 0.35) * (isWinter(G) ? 1 : 0.8);
}
const PARTY = 0.4;
function goExit(G, s) {
  s.wantsHome = true;
  // echte Karte: zur nächsten Talstation bzw. zum Ankunftsort zurück
  let hx = s.hx ?? SPAWN.x, hz = s.hz ?? SPAWN.z;
  // weit weg vom Ankunftsort: zur nächsten Talstation (Skibus); auf echten Karten immer, wenn sie näher liegt
  if (G.nav.valleyLifts.length && (CURMAP || Math.hypot(hx - s.x, hz - s.z) > BUS_MIN)) {
    let bd = Math.hypot(hx - s.x, hz - s.z);
    for (const l of G.nav.valleyLifts) { const d = Math.hypot(l.a.x - s.x, l.a.z - s.z); if (d + 45 < bd) { bd = d; hx = l.a.x - l.g.dx * 45; hz = l.a.z - l.g.dz * 45; } }
  }
  walkTo(s, hx + (rnd() - 0.5) * 12, hz + (rnd() - 0.5) * 8, { type: 'exit' });
}
function finishSkier(G, s, forced) {
  if (s.st === 'gone') return;
  if (s.st === 'inside') { const b = G.byId.get(s.building); if (b) b.inside = Math.max(0, b.inside - 1); }
  if (forced && s.st !== 'walk') s.mood -= 5;
  // Après-Ski: wer feiern wollte, zählt mit; ohne Bar (keine, nicht erreichbar oder voll) ein kleiner Abzug
  if (s.apresSeek) {
    const T = G.today; T.apresWant = (T.apresWant || 0) + s.k;
    if (s.apresDone) T.apresIn = (T.apresIn || 0) + s.k;
    else {
      if (s.apresFull) T.apresFull = (T.apresFull || 0) + s.k; else T.apresNone = (T.apresNone || 0) + s.k;
      s.mood -= 4; gripe(G, s, 'apres', 0.5);
    }
  }
  G.today.satSum += clamp(isFinite(s.mood) ? s.mood : 50, 0, 100) * s.k;
  G.today.satN += s.k;
  s.st = 'gone';
}
let strandedMsgDay = -1;
function rideDown(G, s, l) {
  s.st = 'down'; s.timer = l.g.len / LIFTS[l.type].speed + 20; s.downLift = l.id;
  if (rnd() < 0.3) think(s, 'Mit der ' + l.name + ' gemütlich ins Tal 🚠');
}
function rescue(G, s) {
  s.mood -= 25;
  G.today.stranded += s.k; gripe(G, s, 'stuck', 5);
  think(s, 'Ich komme hier nicht mehr weg! 🆘');
  const key = G.year * 1000 + G.day + (G.season === 'summer' ? 500 : 0);
  if (strandedMsgDay !== key) { strandedMsgDay = key; msg(G, '🆘 Gäste stecken fest und müssen ins Tal gebracht werden. Fehlt eine Abfahrt oder ein Lift?', 'bad', { x: s.x, z: s.z }); }
  s.st = 'fade'; s.timer = 1.2;
}

function typeOkFor(s, p) {
  if (!p) return false;
  if (s.mode === 'tour') return p.type === 'tour';
  if (s.mode === 'ski') return p.type === 'piste';
  if (s.mode === 'bike') return p.type === 'trail' || p.type === 'piste';
  return p.type === 'piste' || p.type === 'trail' || p.type === 'wander';
}
function edgeUsable(G, s, e) {
  if (e.k === 2) { const l = G.byId.get(e.id); return l && (liftRunning(G, l) || (s.wantsHome && liftHomeRun(G, l))) && (!s.night || l.night); }
  const p = G.byId.get(e.id);
  if (!typeOkFor(s, p)) return false;
  if (p.id === s.pid && p.open) return true;
  return pathUsable(p);
}

function decide(G, s) {
  const n = s.node, nav = G.nav, node = nav.nodes[n];
  if (!node) { goExit(G, s); return; }
  const close = s.night ? NIGHT_CLOSE - 15 : LIFT_CLOSE + (isWinter(G) ? 10 : 50);
  if (!s.wantsHome && (G.time >= s.leaveAt || s.energy <= 0 || s.mood < 12 || G.time >= close)) s.wantsHome = true;
  // Après-Ski: Wer gern feiert, hört nachmittags früher auf, wenn eine Bar ohne Lift erreichbar ist, und steuert sie an
  const apD = nav.apresDown && nav.apresDown[s.mode === 'tour' ? 'ski' : s.mode];
  if (!s.wantsHome && s.party >= PARTY && !s.night && G.time >= 900 - s.party * 45 && G.time < LIFT_CLOSE && apD && isFinite(apD[n]) && rnd() < 0.08) {
    s.wantsHome = true; think(s, 'Zeit für Après-Ski! 🎶');
  }
  if (s.wantsHome && !s.apresSeek && s.party >= PARTY && !s.night && G.time >= 860) s.apresSeek = true;
  const toBar = s.apresSeek && !s.apresDone && G.time < APRES_LAST && apD && isFinite(apD[n]) && apD[n] > 0 && !(G.time - s.fullT < 20);
  if (s.mode === 'tour') {
    // Aufstieg auf der Route, oben angekommen wird abgefellt
    const up = (nav.out[n] || []).filter((e) => e.up && (!s.pid || e.id === s.pid) && pathUsable(G.byId.get(e.id)));
    if (up.length) { takeEdge(G, s, pick(up)); return; }
    s.mode = 'ski'; s.wantsHome = true; s.mood += 10; s.pid = 0; G.today.tourers += s.k;
    think(s, 'Gipfel erreicht! Felle runter, jetzt kommt die Abfahrt 🎿');
  }
  if (node.valley && s.wantsHome && !toBar) { if (tryVisit(G, s)) return; if (tryValleyBar(G, s)) return; if (tryValleySpa(G, s)) return; goExit(G, s); return; }
  if (tryVisit(G, s)) return;
  // Freeride-Variante
  const fl = nav.free && nav.free.get(n);
  if (fl && s.mode === 'ski' && (s.free || s.type === 'tour') && (!s.wantsHome || s.type === 'tour') && G.time < LIFT_CLOSE) {
    if (G.freeClosed && s.type !== 'tour') {
      if (!s.saidClosed) { s.saidClosed = true; s.mood -= 4; gripe(G, s, 'free', 2); think(s, 'Die Freeride-Hänge sind gesperrt 😤'); }
    } else if (s.type === 'tour' || rnd() < 0.55) { startFreeride(G, s, pick(fl)); return; }
  }
  const all = nav.out[n] || [];
  const opts = all.filter((e) => edgeUsable(G, s, e));
  const ski = s.mode === 'ski';
  const dD = ski ? nav.skiDistDown[s.skill] : nav.distDown[s.mode], dA = ski ? nav.skiDist[s.skill] : nav.dist[s.mode];
  if (s.wantsHome) {
    // zu schwere Pisten zählen als Umweg (siehe homePenalty)
    const cost = (e) => e.len * (ski ? homePenalty(G, s.skill, e) : 1);
    // Talfahrt mit der Bahn, wenn das der kürzeste Weg ins Tal ist
    const dn = nav.downAt && nav.downAt.get(n);
    let best = null, bd = Infinity;
    // Lust auf Après-Ski: bergab zur nächsten Bar statt auf dem kürzesten Heimweg
    // (nur Kanten, die wirklich näher bringen – sonst pendeln Gäste, wenn der kürzeste Weg gerade gesperrt ist)
    if (toBar) for (const e of opts) { if (e.k === 2 || !(apD[e.to] + e.len <= apD[n] + 1)) continue; const d = apD[e.to] + cost(e); if (d < bd) { bd = d; best = e; } }
    if (best && isFinite(bd)) { takeEdge(G, s, best); return; }
    best = null; bd = Infinity;
    if (dn && !node.valley && dD[n] >= dn.cost - 1 && G.byId.get(dn.l.id) && !dn.l.broken) { rideDown(G, s, dn.l); return; }
    for (const e of opts) { if (e.k === 2) continue; const d = dD[e.to] + cost(e); if (d < bd) { bd = d; best = e; } }
    // ohne Abfahrt bis ins Tal: kürzester Weg mit Liften – auch erst eine Piste hinunter zu einem Lift (z. B. zur Kabinenbahn)
    if (!best) for (const e of opts) { const d = dA[e.to] + cost(e); if (d < bd) { bd = d; best = e; } }
    if (best && isFinite(bd)) { takeEdge(G, s, best); return; }
    if (node.valley) { goExit(G, s); return; }
    if (dn && !dn.l.broken) { rideDown(G, s, dn.l); return; }
    if (fl && s.mode === 'ski' && s.skill > 0) { startFreeride(G, s, pick(fl)); return; }
    rescue(G, s); return;
  }
  if (!opts.length) {
    if (node.valley) { goToValleyLift(G, s); return; }
    if (all.some((e) => e.k === 2 && G.byId.get(e.id) && G.byId.get(e.id).broken > 0)) { s.st = 'idle'; s.timer = 15; think(s, 'Der Lift steht still … ⏳'); return; }
    // oben ohne passende Abfahrt: mit der Bahn wieder hinunter (enttäuscht)
    const dn2 = nav.downAt && nav.downAt.get(n);
    if (dn2 && !dn2.l.broken) {
      // mit dem Lift hochgefahren und oben nichts Passendes: enttäuscht; am Ende einer Piste dagegen ganz normal
      if (node.lift) { s.mood -= 8; gripe(G, s, 'boring', 1); think(s, s.mode === 'ski' ? 'Hier oben gibt es keine Piste für mich … wieder runter 😕' : 'Schöne Aussicht! Und wieder runter 🚠'); }
      else if (rnd() < 0.3) think(s, 'Mit der ' + dn2.l.name + ' zurück ins Tal 🚠');
      rideDown(G, s, dn2.l); return;
    }
    rescue(G, s); return;
  }
  const continues = opts.some((e) => e.k === 0 && e.id === s.pid);
  // Hunger: ab 0,5 zunehmend den Weg zur nächsten Hütte bevorzugen (Umwege gegenüber dem kürzesten Weg dorthin werden
  // unattraktiv); mit Riesenhunger fast nur noch dorthin. Ohne erreichbare Hütte bleibt alles beim Alten.
  // (nach einer Abweisung 20 min nicht: sonst kreisen Gäste um die volle Hütte)
  const fd = nav.foodDist && nav.foodDist[ski ? 'ski' : s.mode], hungry = fd && isFinite(fd[n]) && !(G.time - s.fullT < 20) ? clamp((s.hunger - 0.5) / 0.35, 0, 1) : 0;
  let sum = 0; const w = [];
  for (const e of opts) {
    let sc;
    if (e.k !== 2) {
      const p = G.byId.get(e.id);
      sc = (p.type === 'piste' && s.mode === 'ski' ? PREF[s.skill][p.diff] : s.mode === 'bike' && p.type === 'trail' ? 1.2 : s.mode === 'hike' && p.type === 'wander' ? 1.8 : 0.6) + 0.02;
      if (e.id === s.pid) sc *= 6;
      else { if (e.id === s.lastPid) sc *= 0.5; if (!s.seen.has(e.id)) sc *= 1.4; }
      if (e.k === 1 && continues) sc *= 0.3;
      if (!isFinite(dA[e.to])) sc *= 0.02;
      if (s.night && !nav.lit[e.to]) sc *= 0.02;
    } else {
      const l = G.byId.get(e.id);
      sc = s.type === 'tour' ? 0.01 : 1.4 / (1 + l.queue.length / (LIFTS[l.type].seats * 6));
      sc *= liftPref(l, s) * walkWeight(s, l.a.x, l.a.z);
      if (l.type === 'teppich') sc *= s.skill === 0 && s.mode === 'ski' ? 2 : 0.08;
      sc *= 0.8 + liftComfort(l) * 0.4;
      if (s.mode !== 'ski' && LIFTS[l.type].group === 'schlepp') sc = 0;
      if (continues) sc *= 0.25;
      if (!isFinite(dA[e.to])) sc *= 0.05;
    }
    if (hungry) sc *= Math.exp(-hungry * Math.min(12, Math.max(0, (isFinite(fd[e.to]) ? fd[e.to] + e.len : Infinity) - fd[n]) / 150));
    w.push(sc); sum += sc;
  }
  let r = rnd() * sum, ch = opts[0];
  for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) { ch = opts[i]; break; } }
  takeEdge(G, s, ch);
}

function startFreeride(G, s, L) {
  s.st = 'free'; s.fl = L; s.fd = 0; s.fi = 0; s.pid = 0;
  s.avAt = G.avalancheRisk > 0.2 && rnd() < G.avalancheRisk * 0.35 ? L.len * (0.25 + rnd() * 0.4) : -1;
  s.injAt = rnd() < Math.min(0.3, 0.003 * s.k) ? L.len * (0.3 + rnd() * 0.6) : -1; // Sturz im Tiefschnee
  if (!L.used) Bus.emit('tracks', L);
  L.used += s.k;
}
function endFreeride(G, s) {
  const L = s.fl; s.fl = null;
  s.runs++; G.today.freeRuns += s.k;
  const powder = G.newSnow >= 15 || (G.weather === 'schnee');
  s.mood += 6 + (powder ? 5 : 0);
  if (rnd() < 0.5) think(s, powder ? 'Tiefschnee bis zum Bauch – unglaublich! ❄️🤩' : 'Abseits der Piste ist es am schönsten! 🏔️');
  if (L.end >= 0 && G.nav.nodes[L.end]) { const n = G.nav.nodes[L.end]; s.node = L.end; s.x = n.x; s.z = n.z; s.st = 'idle'; s.timer = 0.01; }
  else goToValleyLift(G, s);
}

function takeEdge(G, s, e) {
  if (e.k === 2) {
    const l = G.byId.get(e.id);
    if (s.pid) s.lastPid = s.pid;
    s.pid = 0;
    walkTo(s, l.a.x - l.g.dx * 14, l.a.z - l.g.dz * 14, { type: 'queue', lift: l.id });
    return;
  }
  const p = G.byId.get(e.id);
  if (s.pid !== e.id) onNewPath(G, s, p);
  s.pid = e.id;
  s.st = 'move'; s.from = s.node; s.to = e.to; s.p = 0; s.len = Math.max(1, e.len); s.ek = e.k;
  s.fx = s.x; s.fz = s.z;
}

function onNewPath(G, s, p) {
  if (s.pid) s.lastPid = s.pid;
  s.seen.add(p.id);
  s.laneT = (rnd() - 0.5) * Math.max(0, p.width - 10) * 0.7;
  s.lane = lerp(s.lane || 0, s.laneT, 0.6);
  p.runsToday += s.k;
  if (s.mode === 'ski' && p.type === 'piste') {
    const d = p.diff - 1 - s.skill;
    if (d >= 2) { s.mood -= 6; gripe(G, s, 'hard', 2); think(s, 'Die ' + p.name + ' ist mir viel zu steil! 😰'); }
    else if (d === 1) { s.mood -= 3; gripe(G, s, 'hard', 1); think(s, 'Puh, die ' + p.name + ' ist ganz schön schwer.'); }
    else if (d === 0) { s.mood += 3; if (rnd() < 0.3) think(s, 'Die ' + p.name + ' ist genau mein Ding! 😊'); }
    else s.mood += 1;
    // Zeitmessanlage: kleine Freude an der eigenen Zeit
    if (p.timing && rnd() < 0.25) { s.mood += 1; if (rnd() < 0.5) think(s, pick(['Neue Bestzeit! ⏱️', 'Mal sehen, was die Uhr sagt ⏱️', 'Schneller als gestern! 🏁'])); }
    // Andrang
    const comfort = G.forecast ? G.forecast.comfort : 1000;
    if (G.today.guests > comfort * 1.1 && rnd() < 0.5) { s.mood -= 2; gripe(G, s, 'crowd', 1); if (rnd() < 0.3) think(s, 'So voll hier auf der Piste! 👥'); }
  } else if (s.mode === 'bike' && p.type === 'trail') { s.mood += 3; if (rnd() < 0.3) think(s, 'Geiler Trail! 🤘'); }
  else if (s.mode === 'hike' && p.type === 'wander') { s.mood += 4; if (rnd() < 0.25) think(s, pick(['Ein richtig schöner Wanderweg! 🥾', 'Hier lässt es sich wandern 🌼', 'Was für eine Aussicht! ⛰️'])); }
  else if (s.mode === 'hike') { s.mood += 1.5; if (rnd() < 0.2) think(s, 'Was für eine Aussicht! ⛰️'); }
}

function tryVisit(G, s) {
  const list = G.nav.nearB[s.node];
  if (!list) return false;
  for (const bid of list) {
    const b = G.byId.get(bid); if (!b || b.build || bShut(G, b)) continue;
    const def = bDef(b);
    let want = 0;
    if (b.type === 'aussicht') want = s.visitedAussicht ? 0 : 0.35 * (isWinter(G) ? 0.5 : 1);
    else if (b.type === 'spielplatz') want = s.type === 'family' ? 0.6 : 0;
    else if (def.apres) { if (G.time >= 860 && G.time < APRES_LAST && !s.apresDone && !s.night) want = s.apresSeek ? 0.9 : s.wantsHome ? 0.4 : s.party >= PARTY ? 0.3 : 0.08; }
    else if (def.zip) want = s.mode === 'hike' && zipOk(G) ? (s.zipped ? def.share / 3 : def.share) : 0; // Wanderer, die oben vorbeikommen
    else if (def.fly) want = s.mode === 'hike' && !s.flown && !s.wantsHome && flyOk(G) ? def.share : 0;
    else if (s.hunger > 0.55) want = def.cheese ? 0.75 : 0.65;
    else if (def.cheese) want = s.mode === 'hike' ? 0.4 : s.mode === 'bike' ? 0.15 : 0.05; // Alm: Brotzeit und Bergkäse
    else if (s.cold > 0.6) want = 0.45;
    else if (b.type === 'kiosk' && s.hunger > 0.3) want = 0.2;
    if (s.visited === bid && G.time - s.visitT < 90) want = 0;
    if (s.fullB === bid && G.time - s.fullT < 20) want = 0; // eben erst hier abgewiesen
    if (s.wantsHome && !def.apres && !(def.zip && inValley(G, b.ex, b.ez))) want *= 0.3; // Zip-Line ins Tal: der schnellste Heimweg
    if (want && rnd() < want) {
      if (def.cap && b.inside >= def.cap) { s.mood -= 2; s.fullB = bid; s.fullT = G.time; if (def.apres) s.apresFull = true; if (!def.apres) { G.today.gastroFull = (G.today.gastroFull || 0) + s.k; b.fullT = (b.fullT || 0) + s.k; } think(s, b.name + ' ist voll … 😕'); continue; }
      const door = bDoor(b);
      s.retNode = s.node;
      walkTo(s, door.x, door.z, { type: 'enter', b: bid });
      return true;
    }
  }
  return false;
}
function enterBuilding(G, s, b) {
  const def = bDef(b);
  if (b.removed || (def.cap && b.inside >= def.cap)) { s.mood -= 3; s.fullB = b.id; s.fullT = G.time; if (def.apres) s.apresFull = true; if (!def.apres && !def.spa && !b.removed) { G.today.gastroFull = (G.today.gastroFull || 0) + s.k; b.fullT = (b.fullT || 0) + s.k; } resumeFrom(G, s); return; }
  if (b.type === 'aussicht' || b.type === 'spielplatz') {
    s.visitedAussicht = true;
    const alt = (b.y - BASE_ALT) / 100;
    s.mood += b.type === 'aussicht' ? 4 + alt : 8;
    think(s, b.type === 'aussicht' ? 'Wahnsinn, dieser Ausblick! 🏔️' : 'Die Kinder lieben den Spielplatz! 🧒');
    b.visitsToday += s.k;
    s.st = 'idle'; s.timer = b.type === 'aussicht' ? 10 : 40;
    s.afterIdle = s.type === 'family' ? 'family' : 'resume';
    return;
  }
  if (def.zip || def.fly) {
    // Takt: Zip-Line ZIP.rate Fahrgäste je Minute und Seil, Gleitschirm ein Tandemflug je Pilot alle FLY.turn Minuten.
    // Wer länger als ZIP.wait Minuten warten müsste, geht weiter.
    if (!(def.zip ? zipOk(G) : flyOk(G))) { resumeFrom(G, s); return; }
    const start = Math.max(G.time, b.nextStart || 0);
    s.visited = b.id; s.visitT = G.time;
    if (def.fly) s.flown = true;
    if (start - G.time > ZIP.wait || (def.fly && !flyOk(G, start))) {
      s.mood -= 2; think(s, def.zip ? 'Die Schlange an der Zip-Line ist mir zu lang' : 'Alle Tandempiloten sind ausgebucht 😕'); resumeFrom(G, s); return;
    }
    b.nextStart = start + (def.zip ? s.k / (ZIP.rate * (def.ropes || 1)) : s.k * FLY.pax * FLY.turn / def.pilots);
    if (start - G.time < 0.2) startAir(G, s, b);
    else { s.st = 'idle'; s.timer = start - G.time; s.afterIdle = 'air'; s.airB = b.id; }
    return;
  }
  b.inside++; s.st = 'inside'; s.building = b.id;
  s.timer = def.stay[0] + rnd() * (def.stay[1] - def.stay[0]);
  if (def.apres) s.timer = Math.max(15, Math.min(s.timer, APRES_END - G.time)); // Sperrstunde
  if (def.spa) s.timer = Math.max(20, Math.min(s.timer, 1260 - G.time)); // Therme schließt um 21 Uhr
}
function leaveBuilding(G, s) {
  const b = G.byId.get(s.building);
  if (b) {
    const def = bDef(b);
    b.inside = Math.max(0, b.inside - 1);
    if (def.spa) {
      // Therme: Eintritt, warm und zufrieden nach Hause (Hunger bleibt)
      const spend = def.spend * s.k * (0.8 + rnd() * 0.5);
      earn(G, spend, 'spa'); b.revenueToday += spend; b.revenueTotal += spend; b.visitsToday += s.k;
      s.mood += 10; s.cold = 0;
      think(s, 'Herrlich warm in der Therme ♨️');
      s.spaDone = true; s.wantsHome = true;
      const d = bDoor(b); s.x = d.x; s.z = d.z;
      resumeFrom(G, s); return;
    }
    const party = def.apres && G.activeEvent && G.activeEvent.id === 'party' ? 2 : 1;
    const spend = def.spend * s.k * (0.8 + rnd() * 0.5) * party;
    earn(G, spend, 'gastro');
    b.revenueToday += spend; b.revenueTotal += spend; b.visitsToday += s.k;
    s.mood += def.apres ? 12 : 6;
    s.hunger = Math.max(0, s.hunger - (b.type === 'kiosk' ? 0.3 : 0.8));
    s.cold = 0; s.energy = Math.min(1.2, s.energy + 0.2);
    s.visited = b.id; s.visitT = G.time;
    // Alm: viele nehmen noch einen Laib Bergkäse mit
    if (def.cheese && rnd() < 0.6) { const c = def.cheese * s.k * (0.7 + rnd() * 0.6); earn(G, c, 'gastro'); b.revenueToday += c; b.revenueTotal += c; }
    if (def.cheese) think(s, pick(['Brotzeit auf der ' + b.name + ' – herrlich! 🧀', 'Frische Buttermilch von der Alm 🥛', 'Ein Laib Bergkäse für daheim 🧀', 'Die Kühe haben es hier schön 🐄']));
    else think(s, def.apres ? (isWinter(G) ? 'Après-Ski in der ' + b.name + '! 🎶' : 'Kühles Getränk auf der Sonnenterrasse 🍹') : pick(['Lecker Kaiserschmarrn in der ' + b.name + '! 😋', 'Germknödel – herrlich! 😋', 'Ein heißer Tee tut gut ☕', 'Gulaschsuppe wie bei Oma 🍲']));
    if (def.apres) { s.apresDone = true; s.wantsHome = true; }
    const d = bDoor(b); s.x = d.x; s.z = d.z;
  }
  if (s.type === 'family' && s.backFamily) { s.backFamily = false; goFamily(G, s); return; }
  resumeFrom(G, s);
}
function resumeFrom(G, s) {
  const n = G.nav.nodes[s.retNode ?? s.node];
  if (!n) { goExit(G, s); return; }
  walkTo(s, n.x, n.z, { type: 'resume', node: s.retNode ?? s.node });
}

function updateSkier(G, s, dt, dm) {
  if (s.st !== 'inside') {
    // mittags (11:30–13:30) schneller hungrig: von 0,55 (essen wollen) bis 0,95 (Riesenhunger) vergehen dann knapp 2 Stunden
    s.hunger += dm * (G.time > 690 && G.time < 810 ? 0.0035 : 0.0018);
    if (isWinter(G) && (G.temp < -9 || G.wind > 40)) s.cold += dm * 0.003;
    if (s.hunger > 0.95) {
      s.mood -= dm * 0.03; gripe(G, s, 'hunger', dm * 0.02);
      if (!s.saidHungry) {
        s.saidHungry = true; think(s, 'Ich habe Riesenhunger! Wo ist die nächste Hütte? 🍽️');
        // wo? (Piste oder Lift) – die Gastro-Übersicht zeigt, wo eine Hütte fehlt
        const at = s.st === 'queue' || s.st === 'ride' ? s.lid : s.pid;
        if (at) { const H = G.today.hungerAt || (G.today.hungerAt = {}); H[at] = (H[at] || 0) + s.k; }
      }
    }
    if (s.cold > 1) { s.mood -= dm * 0.02; gripe(G, s, 'cold', dm * 0.01); if (!s.saidCold) { s.saidCold = true; think(s, 'Mir ist so kalt! 🥶'); } }
  }
  switch (s.st) {
    case 'walk': {
      const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz);
      const sp = (s.mode === 'ski' ? 9 : 10) * dt;
      s.walkPhase = (s.walkPhase || 0) + dt * 8;
      if (d <= sp) { s.x = s.tx; s.z = s.tz; const th2 = s.then; s.then = null; arrive(G, s, th2); }
      else { s.x += dx / d * sp; s.z += dz / d * sp; s.head = Math.atan2(dz, dx); }
      break;
    }
    case 'queue': {
      if (G.time >= LIFT_OPEN || s.night) s.wait += dm; // Warten vor der Öffnung zählt nicht als Anstehen
      if (s.wait > 12) { s.mood -= dm * 0.08; gripe(G, s, 'queue', dm * 0.05); if (!s.saidQueue && s.wait > 20) { s.saidQueue = true; const l0 = G.byId.get(s.lid); think(s, 'Ewig warten am ' + (l0 ? l0.name : 'Lift') + ' … ⏳'); } }
      const l = G.byId.get(s.lid);
      if (!l) { s.st = 'idle'; s.timer = 0.1; break; }
      const i = l.queue.indexOf(s);
      const col = i % 4, row = Math.floor(i / 4);
      const g = l.g;
      const back = 10 + row * 2.2;
      const tx = g.ax - g.dx * back + (-g.dz) * (col - 1.5) * 2.2;
      const tz = g.az - g.dz * back + g.dx * (col - 1.5) * 2.2;
      s.x += (tx - s.x) * Math.min(1, dt * 4); s.z += (tz - s.z) * Math.min(1, dt * 4);
      s.head = g.ang;
      break;
    }
    case 'ride': break;
    case 'move': {
      const nav = G.nav, A = nav.nodes[s.from], B = nav.nodes[s.to];
      if (!A || !B) { s.st = 'idle'; s.timer = 0.1; break; }
      const p = G.byId.get(s.pid);
      const slope = Math.max(0, A.y - B.y) / s.len;
      let sp;
      if (s.mode === 'ski') {
        const gr = p && p.groom ? Math.min(1, p.groom[B.k] ?? 1) : 1;
        sp = [24, 32, 40][s.skill] * clamp(0.7 + slope * 1.6, 0.8, 1.7) * (0.75 + 0.25 * gr);
      } else if (s.mode === 'bike') sp = 26 * clamp(0.6 + slope * 1.5, 0.6, 1.5);
      else if (s.mode === 'tour') sp = 6;
      else sp = 11 + slope * 6;
      if (B.valley) sp = Math.min(sp, 14);
      s.p += sp * dt / s.len;
      const pp = Math.min(1, s.p);
      let cx = lerp(A.x, B.x, pp), cz = lerp(A.z, B.z, pp);
      if (s.fx !== undefined) {
        const bl = Math.max(0, 1 - s.p * 1.2);
        if (bl > 0) { cx = lerp(cx, s.fx, bl * 0.6); cz = lerp(cz, s.fz, bl * 0.6); } else s.fx = undefined;
      }
      const ex = (B.x - A.x) / s.len, ez = (B.z - A.z) / s.len;
      const half = p ? Math.max(1, p.width / 2 - 3) : 4;
      s.lane += (s.laneT - s.lane) * Math.min(1, dt * 0.8);
      let off = s.lane;
      if (s.mode === 'ski') {
        s.phase += sp * dt / ([9, 13, 17][s.skill]);
        off += Math.sin(s.phase) * s.amp * Math.min(half, 12);
      }
      off = clamp(off, -half, half);
      // Neue Position weich nachführen: an einem Knoten dreht sich die Querrichtung der Piste, ohne Glättung
      // springen Gäste dort sichtbar zur Seite
      const tx2 = cx - ez * off, tz2 = cz + ex * off;
      const ddx = tx2 - s.x, ddz = tz2 - s.z, dd = Math.hypot(ddx, ddz);
      const maxStep = sp * dt * 1.5 + 0.5;
      if (dd > maxStep) { s.x += ddx / dd * maxStep; s.z += ddz / dd * maxStep; }
      else { s.x = tx2; s.z = tz2; }
      s.head = Math.atan2(ez, ex) + (s.mode === 'ski' ? Math.cos(s.phase) * 0.5 * s.amp : 0);
      s.lean = s.mode === 'ski' ? -Math.sin(s.phase) * 0.35 * s.amp : 0;
      if (s.p >= 1) {
        s.node = s.to;
        onNode(G, s);
        if (s.st === 'move') {
          if (s.ek === 0 && !(nav.out[s.node] || []).some((e) => e.k === 0 && e.id === s.pid)) { s.mood += 2.5; s.runs++; }
          decide(G, s);
        }
      }
      break;
    }
    case 'free': {
      const L = s.fl;
      if (!L) { s.st = 'idle'; s.timer = 0.1; break; }
      const sp = (G.newSnow >= 15 ? 26 : 32) * dt;
      s.fd += sp;
      while (s.fi < L.pts.length - 2 && s.fd >= L.cum[s.fi + 1]) s.fi++;
      if (s.avAt > 0 && s.fd >= s.avAt) { s.avAt = -1; avalancheAt(G, s.x, s.z, 'Ein Freerider hat eine Lawine ausgelöst!'); }
      if (s.st !== 'free') break;
      if (s.injAt > 0 && s.fd >= s.injAt) { s.injAt = -1; injure(G, s, 'im Tiefschnee abseits der Piste'); break; }
      if (s.fd >= L.len) { endFreeride(G, s); break; }
      const A = L.pts[s.fi], B = L.pts[s.fi + 1], seg = L.cum[s.fi + 1] - L.cum[s.fi] || 1;
      const u = clamp((s.fd - L.cum[s.fi]) / seg, 0, 1);
      const ex = (B.x - A.x) / seg, ez = (B.z - A.z) / seg;
      s.phase += sp / 11;
      const off = Math.sin(s.phase) * 5;
      s.x = lerp(A.x, B.x, u) - ez * off; s.z = lerp(A.z, B.z, u) + ex * off;
      s.head = Math.atan2(ez, ex) + Math.cos(s.phase) * 0.7;
      s.lean = -Math.sin(s.phase) * 0.45;
      break;
    }
    case 'xc': {
      const p = G.byId.get(s.pid);
      if (!p || !p.cum || !pathUsable(p)) { s.st = 'walk'; goExit(G, s); break; }
      const L = p.cum[p.cum.length - 1], last = p.pts.length - 2;
      // Abschnitt, auf dem der Läufer gerade ist (vom letzten Schritt aus weitersuchen)
      const seg = () => { let k = Math.max(0, Math.min(last, s.xk || 0)); while (k < last && p.cum[k + 1] <= s.ld) k++; while (k > 0 && p.cum[k] > s.ld) k--; s.xk = k; return k; };
      // Tempo: in der Ebene zügig, bergauf langsamer, bergab schneller
      const k0 = seg(), A = p.pts[k0], B = p.pts[k0 + 1];
      const up = (B.y - A.y) / (p.cum[k0 + 1] - p.cum[k0] || 1) * s.dir;
      const flat = 10 + s.skill * 2.5;
      const sp = flat * clamp(1 - up * 4, 0.45, 1.6) * dt;
      s.ld += sp * s.dir; s.done += sp;
      // Rechtzeitig umkehren: der Rückweg zum Start muss bis zur Heimgehzeit zu schaffen sein (auf einer Runde der kürzere Weg)
      if (!s.back) {
        const cur = s.loop ? (s.dir > 0 ? L - s.ld : s.ld) : (s.dir > 0 ? 2 * L - s.ld : s.ld);
        const rev = s.dir > 0 ? s.ld : (s.loop ? L - s.ld : 2 * L - s.ld);
        const left = (Math.min(s.leaveAt, LIFT_CLOSE + 30) - G.time) * flat * 0.85 / MIN_PER_SEC; // Meter, die noch zu schaffen sind
        if (s.done >= s.goal || Math.min(cur, rev) >= left) { s.back = true; if (rev < cur) s.dir = -s.dir; }
      }
      if (s.ld >= L) {
        if (s.loop) { if (s.back) { s.x = p.pts[0].x; s.z = p.pts[0].z; endXc(G, s, p); break; } s.ld -= L; }
        else { s.ld = L; s.dir = -1; }
      } else if (s.ld <= 0) {
        if (s.back) { s.x = p.pts[0].x; s.z = p.pts[0].z; endXc(G, s, p); break; }
        if (s.loop) s.ld += L; else { s.ld = 0; s.dir = 1; }
      }
      const kk = seg();
      const P0 = p.pts[kk], P1 = p.pts[kk + 1], sg = p.cum[kk + 1] - p.cum[kk] || 1, u = clamp((s.ld - p.cum[kk]) / sg, 0, 1);
      const ex = (P1.x - P0.x) / sg * s.dir, ez = (P1.z - P0.z) / sg * s.dir;
      const lane = 1.1; // rechts in der Spur, Gegenverkehr links
      s.x = lerp(P0.x, P1.x, u) - ez * lane; s.z = lerp(P0.z, P1.z, u) + ex * lane;
      s.head = Math.atan2(ez, ex); s.lean = 0;
      s.phase += sp / 2.2;
      break;
    }
    case 'sled': {
      const p = G.byId.get(s.pid);
      if (!p || !p.cum) { s.st = 'walk'; goExit(G, s); break; }
      const L = p.cum[p.cum.length - 1], last = p.pts.length - 2;
      const seg = () => { let k = Math.max(0, Math.min(last, s.xk || 0)); while (k < last && p.cum[k + 1] <= s.ld) k++; while (k > 0 && p.cum[k] > s.ld) k--; s.xk = k; return k; };
      const k0 = seg(), A = p.pts[k0], B = p.pts[k0 + 1];
      const slope = Math.max(0, A.y - B.y) / (p.cum[k0 + 1] - p.cum[k0] || 1);
      const down = s.dir > 0;
      const sp = (down ? SLED_DOWN * clamp(0.55 + slope * 3.5, 0.6, 1.6) : SLED_UP * clamp(1.15 - slope * 1.5, 0.7, 1.1)) * dt;
      s.ld += sp * s.dir;
      // bergauf: bei gesperrter Bahn oder wenn es Zeit wird, gleich von hier aus hinunter
      if (!down && (!pathUsable(p) || G.time >= Math.min(s.leaveAt, LIFT_CLOSE + 20) - (L - s.ld) / SLED_DOWN * MIN_PER_SEC)) s.dir = 1;
      if (!down && s.ld <= (s.upTo || 0)) { s.ld = Math.max(0, s.ld); s.dir = 1; }
      else if (s.ld >= L) {
        s.ld = L; s.runs++;
        const e = p.pts[p.pts.length - 1]; s.x = e.x; s.z = e.z;
        const up = sledClimb(G, s, L);
        if (s.runs >= s.goal || !pathUsable(p) || !up) { endSled(G, s, p); break; }
        s.dir = -1; s.upTo = L - up; s.mood += 2; p.runsToday += s.k;
        if (rnd() < 0.4) think(s, pick(['Gleich nochmal! 🛷', 'Und wieder hinauf …', 'Noch eine Fahrt!']));
      }
      const kk = seg();
      const P0 = p.pts[kk], P1 = p.pts[kk + 1], sg = p.cum[kk + 1] - p.cum[kk] || 1, u = clamp((s.ld - p.cum[kk]) / sg, 0, 1);
      const ex = (P1.x - P0.x) / sg * s.dir, ez = (P1.z - P0.z) / sg * s.dir;
      // hinauf am Rand, hinunter in der Mitte mit leichtem Schlingern
      s.phase += sp / (s.dir > 0 ? 9 : 2.2);
      const lane = s.dir > 0 ? Math.sin(s.phase) * Math.max(0.3, p.width / 2 - 1.8) : Math.max(1.2, p.width / 2 - 0.8);
      s.x = lerp(P0.x, P1.x, u) - ez * lane; s.z = lerp(P0.z, P1.z, u) + ex * lane;
      s.head = Math.atan2(ez, ex); s.lean = s.dir > 0 ? -Math.cos(s.phase) * 0.2 : 0;
      break;
    }
    case 'inside': s.timer -= dm; if (s.timer <= 0) leaveBuilding(G, s); break;
    case 'air': {
      const A = s.air, b = A && A.o;
      if (!b) { s.st = 'idle'; s.timer = 0.1; break; }
      if (b.removed) { endAir(G, s); break; } // abgerissen: sofort am Landepunkt
      A.f += A.sp * dt / airLen(G, b, A.i);
      if (A.f >= 1) { endAir(G, s); break; }
      const p = airPos(G, b, A.f, A.i); s.x = p.x; s.z = p.z; s.ay = p.y; s.head = p.h;
      break;
    }
    case 'fallen': s.timer -= dt; if (s.timer <= 0) s.st = 'move'; break;
    case 'buried': case 'injured': if (!s.mis) { s.timer -= dm; if (s.timer <= 0) { s.st = 'fade'; s.timer = 1; } } break; // Einsatz: updateRescue
    case 'idle':
      s.timer -= dm;
      if (s.timer <= 0) {
        const a = s.afterIdle; s.afterIdle = null;
        if (a === 'family') goFamily(G, s); else if (a === 'resume') resumeFrom(G, s);
        else if (a === 'air') { const b = G.byId.get(s.airB); if (b && !b.removed && (BUILDINGS[b.type].zip ? zipOk(G) : flyOk(G))) startAir(G, s, b); else resumeFrom(G, s); }
        else decide(G, s);
      }
      break;
    case 'rodel': rodelStep(G, s, dt); break;
    case 'fade': s.timer -= dt; s.alpha = Math.max(0, s.timer); if (s.timer <= 0) finishSkier(G, s); break;
    case 'down': {
      s.timer -= dt;
      if (s.timer <= 0) {
        const l = G.byId.get(s.downLift);
        if (l) { s.x = l.a.x - l.g.dx * 14; s.z = l.a.z - l.g.dz * 14; }
        // an einer Mittelstation weiter talwärts (umsteigen), sonst nach Hause
        if (l && !liftValley(G, l)) { s.st = 'idle'; s.timer = 0.01; s.node = nearestNode(G, s.x, s.z); s.afterIdle = null; if (s.node < 0) goExit(G, s); }
        else if (s.wantsHome || G.time >= s.leaveAt) { s.wantsHome = true; if (!s.apresSeek && s.party >= PARTY && !s.night && G.time >= 860) s.apresSeek = true; if (!tryValleyBar(G, s) && !tryValleySpa(G, s)) goExit(G, s); }
        else goToValleyLift(G, s); // unten angekommen: weiter Ski fahren
      }
      break;
    }
  }
}

function onNode(G, s) {
  const n = G.nav.nodes[s.node];
  const p = G.byId.get(s.pid);
  if (!p || !n || n.p !== p) return;
  if (p.type === 'piste' && isWinter(G)) {
    const k = n.k;
    p.groom[k] = Math.max(0.12, p.groom[k] - 0.0012 * s.k);
    const gq = p.groom[k] + 0.15, sq = clamp((snowAt(G, p, k) - 5) / 30, 0, 1);
    const q = Math.min(gq, sq);
    s.mood += (q - 0.45) * 0.12;
    if (q < 0.4) { if (gq < sq) { gripe(G, s, 'bumpy', 0.015); if (!s.saidBumpy && rnd() < 0.05) { s.saidBumpy = true; think(s, 'Lauter Buckel auf der ' + p.name + ' 〰️'); } } else gripe(G, s, 'snow', 0.015); }
    else if (q > 0.85 && !s.saidGroom && rnd() < 0.01) { s.saidGroom = true; think(s, 'Perfekt präpariert! 😍'); }
    s.energy -= 0.0007 * (1 + p.diff * 0.3);
    const over = p.diff - 1 - s.skill;
    const fallP = 0.0003 + Math.max(0, over) * 0.004 + (p.groom[k] < 0.4 ? 0.001 : 0);
    if (rnd() < fallP) {
      G.today.falls += s.k;
      if (over > 0) gripe(G, s, 'hard', 0.5);
      Bus.emit('fall', s);
      // manche Stürze gehen nicht glimpflich aus: ein Fall für die Pistenrettung
      if (rnd() < Math.min(0.5, INJURY * s.k * (over > 0 ? 2 : 1))) { injure(G, s, pathWhere(p)); return; }
      s.st = 'fallen'; s.timer = 2 + rnd() * 3; s.mood -= countB(G, 'rettung') ? 1 : 3;
      think(s, 'Autsch, hingefallen! 🤕');
      s.p = 0.999;
    }
  } else {
    s.energy -= 0.0005;
    // Sommer: Mountainbiker stürzen (auf Trails öfter), Wanderer knicken selten um
    if (isWinter(G)) return;
    if (s.mode === 'bike') {
      if (rnd() < 0.00035 + (p.type === 'trail' ? 0.0002 : 0)) {
        G.today.falls += s.k; Bus.emit('fall', s);
        if (rnd() < Math.min(0.5, INJURY * 3 * s.k)) { injure(G, s, pathWhere(p)); return; }
        s.st = 'fallen'; s.timer = 2 + rnd() * 3; s.mood -= countB(G, 'rettung') ? 1 : 3;
        think(s, 'Hoppla, vom Rad gefallen! 🤕'); s.p = 0.999;
      }
    } else if (s.mode !== 'ski' && rnd() < 0.000002 * s.k) injure(G, s, pathWhere(p));
  }
}
const pathWhere = (p) => (p.type === 'piste' ? 'auf der Piste' : p.type === 'trail' ? 'auf dem Trail' : 'auf dem Weg') + ' „' + p.name + '“';

function arrive(G, s, th2) {
  if (!th2) { decide(G, s); return; }
  switch (th2.type) {
    case 'queue': {
      const l = G.byId.get(th2.lift);
      if (l && (liftRunning(G, l) || liftOpensSoon(G, l))) { s.st = 'queue'; s.lid = l.id; s.wait = 0; l.queue.push(s); }
      else if (G.time >= LIFT_CLOSE) goExit(G, s);
      else { s.node = -1; const n = nearestNode(G, s.x, s.z); if (n >= 0) { s.node = n; decide(G, s); } else goExit(G, s); }
      break;
    }
    case 'exit': finishSkier(G, s); break;
    case 'enter': { const b = G.byId.get(th2.b); if (th2.back === 'family') s.backFamily = true; if (b) enterBuilding(G, s, b); else resumeFrom(G, s); break; }
    case 'resume': s.node = th2.node; decide(G, s); break;
    case 'xc': startXc(G, s, G.byId.get(th2.path)); break;
    case 'sled': startSled(G, s, G.byId.get(th2.path)); break;
    case 'rodel': startRodel(G, s, G.byId.get(th2.path)); break;
    default: decide(G, s);
  }
}
function nearestNode(G, x, z) {
  let best = -1, bd = 80;
  G.nav.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = i; } });
  return best;
}

// ---------- In der Luft: Zip-Line und Gleitschirm (Zustand 'air') ----------
// Ein Gebäude schickt die Gruppe auf einer festen Bahn zu einem Landepunkt: s.air = { b, o (Gebäude), f (0 … 1), i, sp }.
// airPos/airLen sind kopflos und rechnen nur aus Gebäude, Anteil f und Index i (Seil bzw. Flieger); scene.js zeichnet damit
// auch die Schau-Flieger. Zwischenwerte (Seil, Landewiese, Längen) stehen in b._air, buildNav setzt sie zurück.
const zipOk = (G) => !isWinter(G) && G.weather !== 'gewitter' && G.wind <= 50 && G.time >= LIFT_OPEN && G.time < LIFT_CLOSE;
const flyOk = (G, t = G.time) => !isWinter(G) && (G.weather === 'sonne' || G.weather === 'wolken') && G.wind <= 30 && t >= 600 && t <= 1020;
function airCache(G, b) {
  const A = b._air || (b._air = { len: {} });
  if (BUILDINGS[b.type].zip) { if (!A.rope) A.rope = zipOf(b); }
  else if (!A.fly) {
    // Gleitschirm: Start an der Rampenkante in Falllinie (lokal +z), Landewiese neben der nächsten Talstation
    const ux = -Math.sin(b.rot), uz = Math.cos(b.rot), d = BUILDINGS[b.type].d, land = flyLanding(G, b.x, b.z);
    A.fly = { x0: b.x + ux * d / 2, z0: b.z + uz * d / 2, y0: th(G, b.x, b.z) + 1, ux, uz, lx: land.x, lz: land.z, yL: th(G, land.x, land.z) + 1 };
  }
  return A;
}
// Flugbahn eines Gleitschirms ohne Mindesthöhe: [x, y, z]. Drei Abschnitte: geradeaus von der Rampe (bis f 0,08), Thermik-
// Kreise vor dem Hang (bis 0,55), dann in S-Kurven zur Landewiese, Höhe linear hinunter. Je Flieger i andere Kreise.
function flyRaw(F, f, i) {
  const side = i % 2 ? 1 : -1, a = 150 + (i * 37) % 101, R = 60 + (i * 53) % 31, turns = 2 + (i % 2);
  const px = -F.uz * side, pz = F.ux * side; // Richtung zum Kreismittelpunkt
  const x1 = F.x0 + F.ux * a, z1 = F.z0 + F.uz * a, y1 = F.y0 - 8;
  if (f < 0.08) { const u = f / 0.08; return [F.x0 + F.ux * a * u, F.y0 - 8 * u, F.z0 + F.uz * a * u]; }
  if (f < 0.55) {
    const u = (f - 0.08) / 0.47, t = u * turns * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
    return [x1 + px * R * (1 - cs) + F.ux * R * sn, y1 + 30 * Math.sin(u * Math.PI * 2), z1 + pz * R * (1 - cs) + F.uz * R * sn];
  }
  // Gleitflug: Bézierkurve, die in Rampenrichtung beginnt; seitliche Auslenkung klingt zum Ende ab
  const u = (f - 0.55) / 0.45, o = ((i % 5) - 2) * 14;
  const lx = F.lx - F.uz * o, lz = F.lz + F.ux * o, D = Math.hypot(lx - x1, lz - z1), K = Math.min(300, D * 0.4);
  const qx = x1 + F.ux * K, qz = z1 + F.uz * K, v = 1 - u;
  const bx = v * v * x1 + 2 * u * v * qx + u * u * lx, bz = v * v * z1 + 2 * u * v * qz + u * u * lz;
  const tx = 2 * v * (qx - x1) + 2 * u * (lx - qx), tz = 2 * v * (qz - z1) + 2 * u * (lz - qz), tl = Math.hypot(tx, tz) || 1;
  const sw = (40 + (i * 17) % 40) * Math.sin(u * Math.PI * 3) * v;
  return [bx - tz / tl * sw, lerp(y1, F.yL, u), bz + tx / tl * sw];
}
// Lage bei Anteil f: { x, y, z, h } – y ist die Höhe der Figur (Fahrgast unter dem Seil bzw. Pilot), h die Flugrichtung
function airPos(G, b, f, i = 0) {
  const A = airCache(G, b);
  if (A.rope) {
    const r = A.rope, ropes = bDef(b).ropes || 1, off = ropes > 1 ? (i % 2 ? 1 : -1) * ZIP.ropeGap / 2 : 0;
    return { x: lerp(r.x0, r.x1, f) - r.dz * off, y: zipY(r, f) - ZIP.hang, z: lerp(r.z0, r.z1, f) + r.dx * off, h: Math.atan2(r.dz, r.dx) };
  }
  const F = A.fly;
  f = clamp(f, 0, 1);
  const p = flyRaw(F, f, i), q = flyRaw(F, Math.min(1, f + 0.004), i);
  // nie unter 15 m über dem Gelände – außer beim Abheben (die Rampe) und auf den letzten 5 % bis zur Landung
  const clr = f < 0.95 ? 15 * Math.min(1, f / 0.03) : 15 * (1 - (f - 0.95) / 0.05);
  const y = Math.max(p[1], th(G, p[0], p[2]) + clr);
  const h = f >= 0.996 ? Math.atan2(p[2] - flyRaw(F, f - 0.004, i)[2], p[0] - flyRaw(F, f - 0.004, i)[0]) : Math.atan2(q[2] - p[2], q[0] - p[0]);
  return { x: p[0], y, z: p[2], h };
}
// Bahnlänge in Metern (Gleitschirm: 40 Stützpunkte, je Flieger zwischengespeichert)
function airLen(G, b, i = 0) {
  const A = airCache(G, b);
  if (A.rope) return A.rope.len;
  if (!A.len[i]) { let L = 0, p = airPos(G, b, 0, i); for (let k = 1; k <= 40; k++) { const q = airPos(G, b, k / 40, i); L += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); p = q; } A.len[i] = Math.max(1, L); }
  return A.len[i];
}
// Einsteigen: Preis buchen und los. Zip-Line: alle zahlen; Gleitschirm: nur etwa jeder Dritte fliegt Tandem mit
function startAir(G, s, b) {
  if (!b || b.removed || b.build) { resumeFrom(G, s); return; }
  const def = bDef(b);
  const n = s.k * (def.fly ? FLY.pax : 1), r = def.fee * n;
  earn(G, r, 'zip'); b.revenueToday += r; b.revenueTotal += r; b.visitsToday += n;
  if (s.pid) s.lastPid = s.pid;
  s.pid = 0;
  b.airN = (b.airN || 0) + 1;
  const i = def.fly ? 10 + b.airN % 7 : b.airN % 2; // Flieger 10 … 16 (die Schau-Flieger sind 0 … 4), bei der Zip-Line das Seil
  s.st = 'air'; s.air = { b: b.id, o: b, f: 0, i, sp: airLen(G, b, i) / (def.fly ? AIR_T.fly : AIR_T.zip) };
  const p = airPos(G, b, 0, i); s.x = p.x; s.z = p.z; s.ay = p.y; s.head = p.h;
  if (def.fly) think(s, 'Tandemflug! Und los … 🪂');
}
// Gelandet (auch sofort, wenn das Gebäude abgerissen wurde): weiter wie nach einer Talfahrt
function endAir(G, s) {
  const b = s.air.o, def = BUILDINGS[b.type];
  if (def.zip) { const r = airCache(G, b).rope; s.x = r.x1 + r.dx * 9; s.z = r.z1 + r.dz * 9; } // von der Landeplattform herunter
  else { const p = airPos(G, b, 1, s.air.i); s.x = p.x; s.z = p.z; }
  s.air = null; s.ay = undefined;
  if (def.fly) { s.mood += 14; think(s, 'Was für ein Flug! 🪂'); }
  else { s.mood += 9; s.zipped = true; think(s, 'Juhuuu – einmal quer übers Tal! 🤸'); }
  s.st = 'idle'; s.timer = 0.01; s.afterIdle = null;
  if (inValley(G, s.x, s.z)) {
    if (s.wantsHome || G.time >= s.leaveAt || G.time >= LIFT_CLOSE) {
      s.wantsHome = true; if (!s.apresSeek && s.party >= PARTY && !s.night && G.time >= 860) s.apresSeek = true;
      if (!tryValleyBar(G, s) && !tryValleySpa(G, s)) goExit(G, s);
    } else goToValleyLift(G, s); // unten angekommen: weiter wandern
    return;
  }
  const n = nearestNode(G, s.x, s.z);
  if (n < 0) { goExit(G, s); return; }
  walkTo(s, G.nav.nodes[n].x, G.nav.nodes[n].z, { type: 'resume', node: n }); // die paar Meter zum Weg zu Fuß
}

// ---------- Lifte ----------
function boardRider(G, l, c, s) {
  s.st = 'ride'; s.lid = l.id; c.riders.push(s); l.ridesToday += s.k;
  l.waitSum += s.wait * s.k; l.waitN += s.k; G.today.waitSum += s.wait * s.k; G.today.waitN += s.k;
  if (s.wait < 5) s.mood += 1;
  const def = LIFTS[l.type], ex = (l.opts && l.opts.extras) || [];
  s.mood += (liftComfort(l) - 0.45) * 2;
  const open = def.group === 'sessel' && !ex.includes('hood');
  if (isWinter(G) && open && (G.temp < -6 || G.wind > 30)) { s.cold += 0.25; if (rnd() < 0.15) think(s, 'Brr, ist das kalt auf dem ' + l.name + '! 🥶'); }
  if (ex.includes('heat') && rnd() < 0.1) think(s, 'Sitzheizung am ' + l.name + ' – herrlich! 🔥');
  if (def.group === 'pendel' && rnd() < 0.2) think(s, 'Was für eine Fahrt mit der ' + l.name + '! 🚠');
}
function unloadTop(G, l, c) {
  const top = G.nav.liftTop.get(l.id);
  for (const s of c.riders) {
    s.node = top; s.st = 'idle'; s.timer = 0.01;
    const tn = G.nav.nodes[top];
    if (tn) { s.x = tn.x + (rnd() - 0.5) * 6; s.z = tn.z + (rnd() - 0.5) * 6; }
    s.pid = 0; s.energy -= 0.01;
  }
  c.riders = [];
}
function updateLift(G, l, dt, dm) {
  const def = LIFTS[l.type];
  // nach Liftschluss: Heimfahrt für alle, die noch anstehen (sie wollen dann heim)
  const homeRun = !liftRunning(G, l) && l.queue.length > 0 && liftHomeRun(G, l);
  if (homeRun) for (const q of l.queue) q.wantsHome = true;
  const running = liftRunning(G, l) || homeRun;
  if (l.broken > 0) { l.broken -= dm; if (l.broken <= 0) { l.broken = 0; msg(G, '✅ ' + l.name + ' läuft wieder.', 'good'); } }
  if (!running && l.queue.length && l.broken <= 0 && !liftOpensSoon(G, l)) {
    const q = l.queue; l.queue = [];
    for (const s of q) { s.st = 'idle'; s.timer = 0.01; s.node = -1; s.afterIdle = null; s.node = nearestNode(G, s.x, s.z); if (G.time >= LIFT_CLOSE) s.wantsHome = true; if (s.node < 0) goExit(G, s); }
  } else if (l.broken > 0) for (const s of l.queue) s.mood -= dm * 0.05;
  const hasRiders = l.cars.some((c) => c.riders.length);
  if (l.broken > 0 || (!running && !hasRiders && (!def.shuttle || l.phase === 'dwell'))) { l.moving = false; return; }
  l.moving = true;
  const L = l.g.len;
  if (def.shuttle) {
    // Pendelbetrieb: beide Wagen warten, dann fahren sie gleichzeitig
    if (l.phase === 'dwell') {
      const bottom = l.cars.find((c) => c.pos < 1);
      if (running && bottom) while (bottom.riders.length < def.seats && l.queue.length) boardRider(G, l, bottom, l.queue.shift());
      l.t -= dt;
      if (l.t <= 0 && (running || hasRiders)) l.phase = 'move';
      else if (l.t <= 0) l.moving = false;
      return;
    }
    let arrived = false;
    for (const c of l.cars) {
      // sanft anfahren und bremsen
      const d = c.dir > 0 ? L - c.pos : c.pos;
      const v = def.speed * clamp(Math.min(d, L - d) / 60 + 0.15, 0.15, 1) * dt;
      c.pos += c.dir * v;
      if ((c.dir > 0 && c.pos >= L) || (c.dir < 0 && c.pos <= 0)) {
        c.pos = c.dir > 0 ? L : 0; arrived = true;
        if (c.dir > 0) unloadTop(G, l, c);
        c.dir = -c.dir;
      }
    }
    if (arrived) { for (const c of l.cars) { c.pos = c.pos > L / 2 ? L : 0; if (c.pos === 0) c.dir = 1; else c.dir = -1; } l.phase = 'dwell'; l.t = def.dwell; }
    return;
  }
  const loop = L * 2, v = def.speed * dt;
  for (const c of l.cars) {
    const prev = c.s;
    c.s += v;
    if (prev < L && c.s >= L) unloadTop(G, l, c);
    if (c.s >= loop) {
      c.s -= loop;
      if (running) for (let k = 0; k < def.seats && l.queue.length; k++) boardRider(G, l, c, l.queue.shift());
    }
  }
}
function carPos(l, c) {
  const def = LIFTS[l.type], L = l.g.len;
  const tr = liftTrack(l.type);
  let f, up, side;
  if (def.shuttle) { f = c.pos / L; up = c.dir > 0; side = c === l.cars[0] ? 1 : -1; }
  else {
    // Umlaufbahnen: in den Stationen fahren die Fahrzeuge im Halbkreis um das Umlenkrad
    const a = tr * Math.PI / 2, g = l.g;
    const s = ((c.s % (2 * L)) + 2 * L) % (2 * L);
    if (tr > 0 && L > a * 6 && !def.rail) {
      if (Math.abs(s - L) < a) {
        const th2 = (s - (L - a)) / (2 * a) * Math.PI;
        return { x: g.bx + g.dx * tr * Math.sin(th2) - g.dz * tr * Math.cos(th2), z: g.bz + g.dz * tr * Math.sin(th2) + g.dx * tr * Math.cos(th2), f: 1, up: th2 < Math.PI / 2, yaw: th2, turn: true };
      }
      if (s > 2 * L - a || s < a) {
        const th2 = (s < a ? s + a : s - (2 * L - a)) / (2 * a) * Math.PI;
        return { x: g.ax - g.dx * tr * Math.sin(th2) + g.dz * tr * Math.cos(th2), z: g.az - g.dz * tr * Math.sin(th2) - g.dx * tr * Math.cos(th2), f: 0, up: th2 > Math.PI / 2, yaw: Math.PI - th2, turn: true };
      }
      up = s < L; f = up ? (s - a) / (L - 2 * a) : 1 - (s - L - a) / (L - 2 * a); side = up ? 1 : -1;
    } else { up = s < L; f = up ? s / L : (2 * L - s) / L; side = up ? 1 : -1; }
  }
  const x = lerp(l.g.ax, l.g.bx, f) - l.g.dz * tr * side, z = lerp(l.g.az, l.g.bz, f) + l.g.dx * tr * side;
  return { x, z, f, up, yaw: up ? 0 : Math.PI };
}

// ---------- Pistenraupen & Rodel ----------
function updateCats(G, dt) {
  const garages = countB(G, 'pistenraupe');
  const active = isWinter(G) && G.time >= 1050 && G.time < DAY_END - 5;
  const pistes = G.paths.filter((p) => p.type === 'piste');
  if (!active || !garages || !pistes.length) { G.cats = []; return; }
  const want = Math.min(garages * 2, pistes.length + 1);
  let guard = 0;
  while (G.cats.length < want && guard++ < 10) {
    const p = pick(pistes);
    if (p.night && G.time < NIGHT_CLOSE) continue;
    G.cats.push({ pid: p.id, k: p.pts.length - 1, dir: -1, f: 0, x: p.pts[p.pts.length - 1].x, z: p.pts[p.pts.length - 1].z, head: 0, lane: (rnd() - 0.5) * p.width * 0.5 });
  }
  for (const c of G.cats) {
    const p = G.byId.get(c.pid);
    if (!p) { c.dead = true; continue; }
    const k2 = c.k + c.dir;
    if (k2 < 0 || k2 >= p.pts.length) { c.dir *= -1; c.lane = (rnd() - 0.5) * p.width * 0.6; continue; }
    const a = p.pts[c.k], b = p.pts[k2];
    const len = Math.hypot(a.x - b.x, a.z - b.z) || 1;
    c.f += 9 * dt / len;
    if (c.f >= 1) { c.f = 0; c.k = k2; continue; }
    const ex = (b.x - a.x) / len, ez = (b.z - a.z) / len;
    c.x = lerp(a.x, b.x, c.f) - ez * c.lane; c.z = lerp(a.z, b.z, c.f) + ex * c.lane;
    c.head = Math.atan2(ez, ex);
  }
  G.cats = G.cats.filter((c) => !c.dead);
}
// ---------- Sommerrodelbahn (Zustand 'rodel') ----------
// Die Gruppe steigt an der Talstation (Ende des Wegs) ein, wird auf dem Aufzugsgleis neben der Bahn hinaufgezogen und
// fährt auf der Bahn hinunter: s.rod = { pid, ph: 'wait' | 'up' | 'down', d (m ab Bergstation), k (Wegstück), v, sl }.
// Alle RODEL.gap Spielminuten startet ein Schlitten; wer ansteht, steht sichtbar in der Reihe (rodQ, je Tag neu).
// Fahrpreis: bis 3.1 dauerte jede Fahrt unsichtbar 18–28 Minuten zu 9 €. Jetzt dauert sie so lange, wie der Schlitten
// wirklich unterwegs ist: Familien schaffen weniger Fahrten und kehren seltener ein. Tempo und Preis (RODEL.fare, über
// RODEL.per Meter Länge entsprechend mehr) sind so gewählt, dass eine Bahn von 400 m, 600 m oder 1000 m am Tag netto
// etwa so viel bringt wie vorher (Vorführgebiet im Sommer: vorher +32/+32/+29 Tsd. €, jetzt +34/+29/+32).
function rodelTime(p) { pathCum(p); const L = p.cum[p.cum.length - 1]; return (L / RODEL.up + L / ((RODEL.down[0] + RODEL.down[1]) / 2)) * MIN_PER_SEC; }
function rodelFare(p) { pathCum(p); return Math.round(RODEL.fare * Math.max(1, p.cum[p.cum.length - 1] / RODEL.per)); }
function pathCum(p) {
  if (!p.cum) { p.cum = [0]; for (let k = 1; k < p.pts.length; k++) p.cum.push(p.cum[k - 1] + Math.hypot(p.pts[k].x - p.pts[k - 1].x, p.pts[k].z - p.pts[k - 1].z)); }
  return p.cum;
}
// Lage auf der Bahn: d Meter ab dem Start oben, side Meter seitlich (Aufzugsgleis); liefert auch Gefälle und Wegstück
function rodelAt(p, d, side, k0 = 0) {
  const P = p.pts, C = pathCum(p), n = P.length;
  let k = clamp(k0, 0, n - 2);
  while (k < n - 2 && C[k + 1] < d) k++;
  while (k > 0 && C[k] > d) k--;
  const a = P[k], b = P[k + 1], L = C[k + 1] - C[k] || 1, f = clamp((d - C[k]) / L, 0, 1), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
  return { k, x: lerp(a.x, b.x, f) - dz * side, z: lerp(a.z, b.z, f) + dx * side, y: lerp(a.y, b.y, f), head: Math.atan2(dz, dx), sl: (b.y - a.y) / L };
}
// Platz i in der Warteschlange: neben der Talstation, talwärts gesehen links der Bahn
function rodelQueuePos(p, i) {
  const n = p.pts.length, a = p.pts[n - 2], b = p.pts[n - 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
  const u = -1.5 - i * 1.15, v = RODEL.side + 2.6;
  return { x: b.x + dx * u - dz * v, z: b.z + dz * u + dx * v, head: Math.atan2(dz, dx) };
}
function startRodel(G, s, p) {
  if (!p || p.removed || !p.open || p.closed) { goFamily(G, s); return; }
  const Q = p.rodQ || (p.rodQ = []);
  if (Q.length >= RODEL.queue) { think(s, 'So eine lange Schlange an der Rodelbahn 😕'); goFamily(G, s, p); return; }
  Q.push(s);
  s.st = 'rodel'; s.rod = { pid: p.id, ph: 'wait', d: 0, k: 0, v: 0, sl: 0 };
}
function rodelLeave(p, s) { const i = p && p.rodQ ? p.rodQ.indexOf(s) : -1; if (i >= 0) p.rodQ.splice(i, 1); s.rod = null; }
function rodelStep(G, s, dt) {
  const r = s.rod, p = r && G.byId.get(r.pid);
  if (!p || p.removed || p.type !== 'rodel') { rodelLeave(p, s); goFamily(G, s); return; }
  const L = pathCum(p)[p.cum.length - 1];
  if (r.ph === 'wait') {
    const Q = p.rodQ || (p.rodQ = []); if (Q.indexOf(s) < 0) Q.push(s);
    const i = Q.indexOf(s), q = rodelQueuePos(p, i);
    s.x = q.x; s.z = q.z; s.head = q.head;
    if (!p.open || p.closed || G.time > s.leaveAt + 45) { rodelLeave(p, s); goFamily(G, s, p); return; }
    if (i > 0 || G.time < (p.rodNext || 0)) return;
    Q.shift(); p.rodNext = G.time + RODEL.gap;
    earn(G, rodelFare(p) * s.k, 'rodel'); p.runsToday = (p.runsToday || 0) + s.k;
    r.ph = 'up'; r.d = L; r.k = p.pts.length - 2;
    think(s, pick(['Hinauf geht es von ganz allein 😄', 'Anschnallen – gleich geht es los! 🛷']));
  }
  if (r.ph === 'up') {
    r.d -= RODEL.up * dt;
    if (r.d <= 0) { r.d = 0; r.ph = 'down'; r.v = RODEL.down[0] + rnd() * (RODEL.down[1] - RODEL.down[0]); }
  } else if (r.ph === 'down') {
    r.d += r.v * dt;
    if (r.d >= L) {
      const e = p.pts[p.pts.length - 1];
      s.x = e.x; s.z = e.z; s.rod = null; s.mood += 10;
      think(s, pick(['Nochmal Rodeln! Das war so lustig! 🛷', 'Juhu, war das schnell! 🛷', 'Die Kurven sind der Wahnsinn 😄']));
      goFamily(G, s); return;
    }
  }
  const q = rodelAt(p, r.d, r.ph === 'up' ? RODEL.side : 0, r.k);
  r.k = q.k; r.sl = q.sl; s.x = q.x; s.z = q.z; s.ry = q.y; s.head = r.ph === 'up' ? q.head + Math.PI : q.head;
}

// ---------- Hauptschritt ----------
function timeScale(G) {
  // Zeitraffer, wenn nichts los ist (früh morgens, abends ohne Gäste)
  if (G.time < LIFT_OPEN - 25) return 5;
  if (G.time > LIFT_CLOSE + 70 && !G.skiers.length && !(G.plan && G.plan.nightObjs > G.plan.nightSpawned) && !G.nightLifts) return 5;
  if (G.time > NIGHT_CLOSE + 20 && !G.skiers.length) return 5;
  return 1;
}
function simStep(G, dtReal) {
  const dt = dtReal * G.speed;
  if (dt <= 0) return;
  const steps = Math.ceil(dt / 0.08);
  const h = dt / steps;
  for (let i = 0; i < steps; i++) step(G, h);
}
function step(G, dt) {
  const ts = timeScale(G);
  const dm = dt * MIN_PER_SEC * ts;
  const before = G.time;
  G.time += dm;
  for (const e of G.events) if (!e.done && G.time >= e.t) { e.done = true; e.fn(); }
  if (G.plan && G.time < 840) {
    const target = Math.floor(G.plan.objs * arrivalCdf(G.time));
    let n = 0;
    while (G.plan.spawned < target && n < 8) { G.plan.spawned++; spawnGuest(G, false); n++; }
  }
  if (G.plan && G.plan.nightObjs && G.time >= 1080 && G.time < 1170) {
    const target = Math.floor(G.plan.nightObjs * clamp((G.time - 1080) / 90, 0, 1));
    while (G.plan.nightSpawned < target) { G.plan.nightSpawned++; spawnGuest(G, true); }
  }
  if (before < LIFT_CLOSE && G.time >= LIFT_CLOSE) Bus.emit('liftsClose', {});
  // Gastronomie zur Mittagszeit (11:30–14:00): wie voll sind Hütten und Restaurants? (für die Auslastungsanzeige)
  if (G.time >= 690 && G.time < 840 && dm > 0) {
    let ins = 0, cap = 0;
    for (const b of G.buildings) if (!b.build && BUILDINGS[b.type].cat === 'gastro' && !BUILDINGS[b.type].apres && !bShut(G, b)) { const c = bDef(b).cap; ins += b.inside; cap += c; b.peakT = Math.max(b.peakT || 0, b.inside / c); b.seenT = true; }
    if (cap) { const T = G.today, o = ins / cap; T.gOccSum = (T.gOccSum || 0) + o * dm; T.gOccT = (T.gOccT || 0) + dm; T.gOccPeak = Math.max(T.gOccPeak || 0, o); }
  }
  for (const l of G.lifts) updateLift(G, l, dt, dm);
  for (const s of G.skiers) updateSkier(G, s, dt, dm);
  if (G.skiers.some((s) => s.st === 'gone')) G.skiers = G.skiers.filter((s) => s.st !== 'gone');
  updateAvalanche(G, dt);
  updateRescue(G, dm);
  updateCats(G, dt);
  if (G.time >= DAY_END) endDay(G);
}
