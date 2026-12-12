'use strict';
// Spieldaten und Konstanten (alle Längen in Metern)

// Weltmaße: fiktive Karte 6,4 km; echte Karten setzen ihre Werte über setWorld()
let WORLD = 6400;              // Kantenlänge des Geländes
const HN = 257;                // Höhenpunkte pro Seite
let CELL = WORLD / (HN - 1);   // 25 m (echte Karten bis 50 m)
let PLAY_MIN = 700, PLAY_MAX = 5700;  // bebaubarer Bereich
let PARCEL = 1000;
const PARCELS = 5;             // 5×5 Grundstücke
let BASE_ALT = 1000;           // Höhe des Talbodens bzw. Hauptorts
const VILLAGE = { x: 3200, z: 5480 };
const SPAWN = { x: 3200, z: 5380 };
let VALLEY_Z = 4780;           // fiktive Karte: ab hier Talboden
const LAKE = { x: 2080, z: 5470, r: 165 };     // Bergsee im Tal (nur fiktive Karte)
let CURMAP = null;             // geladene echte Karte (oder null für die fiktive)
// Weltmaße passend zum Spielstand setzen (vor dem Erzeugen des Geländes)
function setWorld(M) {
  CURMAP = M || null;
  if (M) {
    WORLD = M.world; CELL = WORLD / (HN - 1);
    const pad = Math.round(WORLD * 0.03); PLAY_MIN = pad; PLAY_MAX = WORLD - pad; PARCEL = (PLAY_MAX - PLAY_MIN) / PARCELS;
    BASE_ALT = M.town.y; VALLEY_Z = -1e9;
    Object.assign(VILLAGE, { x: M.town.x, z: M.town.z }); Object.assign(SPAWN, M.spawn || { x: M.town.x, z: M.town.z });
    Object.assign(LAKE, { x: -1e6, z: -1e6, r: 0 });
  } else {
    WORLD = 6400; CELL = WORLD / (HN - 1); PLAY_MIN = 700; PLAY_MAX = 5700; PARCEL = 1000; BASE_ALT = 1000; VALLEY_Z = 4780;
    Object.assign(VILLAGE, { x: 3200, z: 5480 }); Object.assign(SPAWN, { x: 3200, z: 5380 }); Object.assign(LAKE, { x: 2080, z: 5470, r: 165 });
  }
}
const MAN = 1.1;                // Figurenmaßstab (aus der Ferne wird zusätzlich vergrößert)

const DAYS_WINTER = 30, DAYS_SUMMER = 20;
const MIN_PER_SEC = 1.25;       // Spielminuten pro Sekunde bei Tempo 1
const DAY_START = 465, DAY_END = 1350;    // 7:30 – 22:30
const LIFT_OPEN = 510, LIFT_CLOSE = 990, NIGHT_CLOSE = 1260;
const APRES_LAST = 1140, APRES_END = 1230; // Après-Ski: Einlass bis 19 Uhr, Sperrstunde 20:30
// Pistenrettung (sim.js, updateRescue): Tempo hin/zurück in Metern pro Spielminute, Erstversorgung (work) bzw. Ausgraben
// nach einer Lawine (dig) in Spielminuten, cost je Einsatz. Das Akja-Team fährt erst mit dem Lift hinauf (RESC_LIFT Minuten
// plus Strecke / RESC_LIFT_M) und dann RESC_DROP Meter mit dem Akja hinunter zum Verletzten. Nach Liftschluss ist es
// ohnehin am Berg (Schlusskontrolle) und fährt ohne Lift direkt hin.
const RESC = {
  akja: { name: 'Akja-Team', sname: 'Bergwacht zu Fuß', icon: '🛷', speed: 30, back: 34, work: 6, dig: 20, cost: 0 },
  sled: { name: 'Motorschlitten', sname: 'Geländewagen', icon: '🏍️', sicon: '🚙', speed: 60, back: 55, work: 5, dig: 15, cost: 0 },
  heli: { name: 'Hubschrauber', sname: 'Hubschrauber', icon: '🚁', speed: 110, back: 110, work: 4, dig: 8, cost: 600 },
};
const RESC_LIFT = 6, RESC_LIFT_M = 60, RESC_DROP = 150;
const RESC_TAL = 50;       // so lange wartet ein Verletzter ohne (freie) Pistenrettung, bis die Talrettung ihn holt (Lawine: 60)
const RESC_HELI_M = 700;   // ab dieser Entfernung (und bei Lawinen und im Tiefschnee) fliegt der Hubschrauber
const INJURY = 0.0015;     // Anteil der gestürzten Gäste, die sich verletzen (je Gruppe × k, auf zu schwerer Piste doppelt)

// Seilbahnen und Lifte (Hersteller sind erfunden, die Bahntypen sind echte Systeme)
const MAKERS = { alpitec: 'Alpitec', gipfelwerk: 'Gipfelwerk', tauern: 'Tauern-Seiltechnik' };
const LIFT_GROUPS = [['schlepp', '🎿 Schlepp & Band'], ['sessel', '🚡 Sessel'], ['kabine', '🚠 Kabinen'], ['pendel', '🚞 Pendel & Bahn']];
const LIFT_COLORS = [0xd6453a, 0x2f7fd0, 0x2f9d6a, 0xf2b134, 0x3b3b4a, 0xf07c28, 0x9b59d0, 0xe8e8e8];
const L_OPTS = {
  hood: { name: 'Wetterschutzhaube', icon: '🫧', cost: 0.1, comfort: 0.15 },
  heat: { name: 'Sitzheizung', icon: '🔥', cost: 0.06, comfort: 0.1 },
};
const LIFTS = {
  teppich: { name: 'Förderband', maker: 'alpitec', group: 'schlepp', icon: '🧒', base: 8000, perM: 60, minLen: 30, maxLen: 160, seats: 1, spacing: 6, speed: 5,
    op: 150, opM: 0.4, wind: 999, ground: true, summer: false, carrier: 'belt', station: 'hut', pylon: 'none', pylonH: 0, cap: 600, comfort: 0.3, color: 0x2f9d6a,
    desc: 'Für Anfänger und Kinder auf dem Übungshang.' },
  teller: { name: 'Tellerlift', maker: 'gipfelwerk', group: 'schlepp', icon: '🥏', base: 10000, perM: 22, minLen: 80, maxLen: 700, seats: 1, spacing: 8, speed: 18,
    op: 220, opM: 0.3, wind: 80, ground: true, summer: false, carrier: 'plate', station: 'hut', pylon: 'tube', pylonH: 7, pylonSp: 70, cap: 700, comfort: 0.15, color: 0xf2b134,
    desc: 'Einsitziger Schlepplift mit Teller. Billig, ideal für kurze Hänge.' },
  schlepp: { name: 'Bügelschlepplift', maker: 'gipfelwerk', group: 'schlepp', icon: '🎿', base: 15000, perM: 32, minLen: 120, maxLen: 1200, seats: 2, spacing: 14, speed: 22,
    op: 400, opM: 0.4, wind: 75, ground: true, summer: false, carrier: 'tbar', station: 'hut', pylon: 'tube', pylonH: 9, pylonSp: 80, cap: 1000, comfort: 0.15, color: 0xe0a030,
    desc: 'Klassischer Doppelbügel. Robust bei Wind, aber anstrengend.' },
  sessel2: { name: 'Fixe 2er-Sesselbahn', maker: 'tauern', group: 'sessel', icon: '🪑', base: 35000, perM: 55, minLen: 200, maxLen: 1600, seats: 2, spacing: 12, speed: 16,
    op: 700, opM: 0.7, wind: 60, summer: true, carrier: 'chair', station: 'fix', pylon: 'tube', pylonH: 11, pylonSp: 110, cap: 1200, comfort: 0.3, color: 0x2f9d6a,
    desc: 'Nostalgischer Doppelsessel mit fester Klemme. Günstig, aber langsam und kalt.' },
  sessel4: { name: 'Fixe 4er-Sesselbahn', maker: 'tauern', group: 'sessel', icon: '🚡', base: 50000, perM: 70, minLen: 200, maxLen: 1800, seats: 4, spacing: 16, speed: 18,
    op: 900, opM: 0.8, wind: 60, summer: true, carrier: 'chair', station: 'fix', pylon: 'tube', pylonH: 12, pylonSp: 115, cap: 2000, comfort: 0.4, color: 0x2f7fd0,
    desc: 'Vierersessel mit fester Klemme. Solide Förderleistung, gemütliches Tempo.' },
  sessel6: { name: 'Kuppelbare 6er-Sesselbahn', maker: 'gipfelwerk', group: 'sessel', icon: '🚡', base: 120000, perM: 110, minLen: 300, maxLen: 2600, seats: 6, spacing: 22, speed: 36,
    op: 1300, opM: 1.0, wind: 70, summer: true, carrier: 'chair', station: 'modern', pylon: 'tube', pylonH: 14, pylonSp: 130, cap: 3000, comfort: 0.7, detach: true, opts: ['hood', 'heat'], color: 0xd6453a,
    desc: 'Kuppelbar: In der Station langsam, auf der Strecke schnell. Optional mit Haube und Sitzheizung.' },
  sessel8: { name: 'Kuppelbare 8er-Sesselbahn', maker: 'alpitec', group: 'sessel', icon: '🚡', base: 170000, perM: 140, minLen: 300, maxLen: 2800, seats: 8, spacing: 26, speed: 38,
    op: 1600, opM: 1.1, wind: 70, summer: true, carrier: 'chair', station: 'modern', pylon: 'tube', pylonH: 15, pylonSp: 135, cap: 3600, comfort: 0.8, detach: true, opts: ['hood', 'heat'], color: 0x3b3b4a,
    desc: 'Die Königsklasse der Sesselbahnen. Höchste Förderleistung, optional mit Haube und Sitzheizung.' },
  gondel: { name: '10er-Kabinenbahn', maker: 'alpitec', group: 'kabine', icon: '🚠', base: 170000, perM: 160, minLen: 400, maxLen: 4000, seats: 10, spacing: 36, speed: 42,
    op: 1800, opM: 1.3, wind: 85, summer: true, carrier: 'gondola', station: 'modern', pylon: 'tube', pylonH: 18, pylonSp: 190, cap: 3200, comfort: 0.9, color: 0xd6453a,
    desc: 'Einseilumlaufbahn mit 10er-Kabinen. Warm, bequem und auch im Sommer gefragt.' },
  kombi: { name: 'Kombibahn', maker: 'alpitec', group: 'kabine', icon: '🚡', base: 210000, perM: 170, minLen: 400, maxLen: 3200, seats: 6, spacing: 24, speed: 38,
    op: 2000, opM: 1.3, wind: 70, summer: true, carrier: 'kombi', station: 'modern', pylon: 'tube', pylonH: 16, pylonSp: 160, cap: 3200, comfort: 0.8, detach: true, opts: ['hood', 'heat'], color: 0x2f7fd0,
    desc: 'Sessel und Kabinen gemischt auf einem Seil – Skifahrer nehmen den Sessel, Fußgänger die Kabine.' },
  funitel: { name: 'Funitel', maker: 'tauern', group: 'kabine', icon: '🚠', base: 320000, perM: 240, minLen: 600, maxLen: 4200, seats: 24, spacing: 70, speed: 44,
    op: 2600, opM: 1.6, wind: 110, summer: true, carrier: 'funitel', station: 'large', pylon: 'tube', pylonH: 20, pylonSp: 230, cables: 2, cap: 3200, comfort: 0.9, minStars: 3, color: 0xf07c28,
    desc: 'Große Kabinen an zwei Seilen – extrem windstabil. Ab 3 Sternen.' },
  dreis: { name: '3S-Bahn', maker: 'alpitec', group: 'kabine', icon: '🚠', base: 520000, perM: 330, minLen: 800, maxLen: 6000, seats: 32, spacing: 110, speed: 50,
    op: 3600, opM: 2.0, wind: 120, summer: true, carrier: 'tri', station: 'large', pylon: 'lattice', pylonH: 48, pylonSp: 750, cables: 3, maxSlope: 1.6, cap: 4000, comfort: 1, minStars: 3.5, color: 0x3b3b4a,
    desc: 'Dreiseilumlaufbahn: riesige Spannweiten, kaum Stützen, fährt fast bei jedem Wetter. Ab 3,5 Sternen.' },
  pendel: { name: 'Pendelbahn', maker: 'tauern', group: 'pendel', icon: '🚞', base: 380000, perM: 260, minLen: 600, maxLen: 4500, seats: 70, spacing: 0, speed: 60, shuttle: true, dwell: 18,
    op: 2400, opM: 1.4, wind: 95, summer: true, carrier: 'tram', station: 'tram', pylon: 'lattice', pylonH: 45, pylonSp: 900, cables: 3, maxSlope: 2.2, cap: 1100, comfort: 0.95, minStars: 3, color: 0xd6453a,
    desc: 'Zwei große Kabinen pendeln hin und her – perfekt für steile Gipfel. Ab 3 Sternen.' },
  standseil: { name: 'Standseilbahn', maker: 'gipfelwerk', group: 'pendel', icon: '🚞', base: 300000, perM: 420, minLen: 300, maxLen: 3000, seats: 55, spacing: 0, speed: 32, shuttle: true, dwell: 15,
    op: 2000, opM: 1.2, wind: 999, summer: true, rail: true, ground: true, carrier: 'train', station: 'rail', pylon: 'none', pylonH: 0, maxSlope: 0.9, cap: 1500, comfort: 0.85, color: 0xf2b134,
    desc: 'Zug auf Schienen am Hang – völlig unabhängig vom Wind. Ideal als Zubringer.' },
};
const LIFT_ALIAS = { sessel: 'sessel6' };
// Sessel und Kabinen nur leicht vergrößert (passend zu den Figuren)
const CARRIER_SCALE = 1.1;
// Seilhöhe in den Stationen (Umlaufrad) – Sessel und Kabinen hängen so, dass man ebenerdig einsteigt
const STATION_H = { hut: 4.5, fix: 5.2, modern: 5.6, large: 7.4, tram: 9.5, rail: 0 };
// So tief hängen Bügel, Sessel und Kabinen unter dem Seil (Meter, mit CARRIER_SCALE, gemessen an makeCarrier).
// Das Seil hält diesen Abstand plus Luft über Gelände und Dächern (liftClear in world.js).
const CARRIER_HANG = { plate: 3.7, tbar: 4.1, chair: 6.2, gondola: 5.4, kombi: 6.2, funitel: 7.2, tri: 7.2, tram: 9.2 };
// Höhe der Gebäudemodelle je Ausbaustufe in Metern (mit Modellmaßstab ms, gemessen an makeBuilding), damit Liftseile
// darüber hinwegführen. Bei neuen oder höheren Modellen nachmessen. Häuser: makeHouse(v) ohne Maßstab, Kirche: makeChurch.
const BUILD_H = {
  huette: [15, 15, 15], restaurant: [16, 16, 18.5], kiosk: [5.5, 5.5, 5.5], schirmbar: [12, 14.5, 19.5], gaudialm: [14, 14],
  parkplatz: [4, 6.5, 13.5, 21.5], hotel: [21.5, 26, 30.5], resort: [31, 35.5, 40], verleih: [10, 10, 10], skischule: [10, 10, 10],
  funpark: [5, 5, 6], zeitmessung: [6], rettung: [10, 10, 10], kanone: [9.5, 10, 11], teich: [6, 6, 7.5], sprengmast: [10, 10],
  pistenraupe: [9.5, 9.5, 9.5], flutlicht: [19, 20, 20], spielplatz: [7, 12, 12], aussicht: [10, 10, 18.5], bikeshop: [10, 10, 10],
};
const HOUSE_H = [9, 9, 10.6, 9, 13.1, 13.1], CHURCH_H = 30.6;
// halber Abstand zwischen Berg- und Talseil
function liftTrack(type) {
  const d = LIFTS[type];
  return { belt: 0, plate: 2.4, tbar: 2.8, chair: 1.4 + d.seats * 0.36 * CARRIER_SCALE, gondola: 3.4, kombi: 1.4 + d.seats * 0.36 * CARRIER_SCALE, funitel: 5.2, tri: 5.8, tram: 6.5, train: 2.9 }[d.carrier];
}

function liftCost(def, len, opts) {
  let f = 1;
  for (const o of opts || []) if (L_OPTS[o]) f += L_OPTS[o].cost;
  return Math.round((def.base + def.perM * len) * f);
}
function liftComfort(l) {
  const d = LIFTS[l.type];
  let c = d.comfort;
  for (const o of (l.opts && l.opts.extras) || []) c += L_OPTS[o] ? L_OPTS[o].comfort : 0;
  return Math.min(1, c);
}

// Wege: Pisten (Winter), Wanderwege, Bike-Trails und Rodelbahn (Sommer)
const PATHS = {
  piste: { name: 'Piste', icon: '⛷️', perM2: 0.28, width: [16, 70], defW: 32, season: 'winter',
    desc: 'Punkte nacheinander antippen, von der Bergstation hinunter ins Tal. Die Steilheit bestimmt die Farbe.' },
  trail: { name: 'Bike-Trail', icon: '🚵', perM2: 0.9, width: [4, 10], defW: 6, season: 'summer', from: [2, 'summer'],
    desc: 'Mountainbike-Strecke für den Sommer. Punkte bergab antippen.' },
  tour: { name: 'Skitourenroute', icon: '🥾', perM: 6, base: 1500, width: [3, 3], defW: 3, season: 'winter', attraction: true,
    desc: 'Aufstiegsspur für Tourengeher: Punkte vom Tal bergauf bis zu einer Piste antippen. Tourengeher zahlen 12 € und fahren über Pisten oder Tiefschnee ab.' },
  loipe: { name: 'Loipe', icon: '🎿', perM: 9, base: 4000, width: [4, 8], defW: 5, season: 'winter', attraction: true, flat: true,
    desc: 'Langlaufspur – braucht kein Gefälle. Punkte nacheinander antippen; endet sie nahe am Start, wird sie eine Runde. Langläufer zahlen 8 € und parken am ersten Punkt.' },
  rodel: { name: 'Sommerrodelbahn', icon: '🛷', perM: 260, base: 40000, width: [4, 4], defW: 4, season: 'summer', attraction: true,
    desc: 'Rodelbahn auf Schienen. Familien lieben sie! Punkte bergab antippen (max. 1,2 km).' },
  wander: { name: 'Wanderweg', icon: '🚶', perM: 4, base: 1000, width: [3, 5], defW: 3, season: 'summer', attraction: true,
    desc: 'Schmaler Bergweg für Wanderer – von einer Bergstation, Piste oder einem anderen Wanderweg hinunter ins Tal oder zu einem Lift. Flache Stücke und kleine Gegenanstiege sind erlaubt. Biker dürfen nicht drauf.' },
  schlitten: { name: 'Rodelbahn', icon: '🛷', perM: 12, base: 6000, width: [4, 8], defW: 5, season: 'winter', attraction: true, from: [3, 'winter'],
    desc: 'Naturrodelbahn für den Winter. Punkte bergab antippen (höchstens 3 km). Rodler zahlen 6 €, parken unten, ziehen den Schlitten zu Fuß hinauf und sausen hinunter – Lifte brauchen sie nicht.' },
};
// Freischaltung nach Saisons: from = [Jahr, Saison] – ab dann steht der Eintrag im Baumenü zur Verfügung (freies Bauen: sofort)
function unlockLocked(G, def) {
  if (!def.from || G.mode === 'sandbox') return false;
  const [y, s] = def.from;
  return G.year < y || (G.year === y && s === 'summer' && G.season === 'winter');
}
const unlockLabel = (def) => (def.from[1] === 'summer' ? 'Sommer ' : 'Winter ') + def.from[0];
// Was mit dem Beginn der laufenden Saison neu dazugekommen ist
function unlockedNow(G) {
  const out = [];
  for (const d of [...Object.values(BUILDINGS), ...Object.values(PATHS)]) if (d.from && d.from[0] === G.year && d.from[1] === G.season) out.push(d);
  return out;
}

// repeat: kleine Anlagen, die man meist mehrfach hintereinander aufstellt – das Werkzeug bleibt nach dem Bau aktiv
const BUILDINGS = {
  huette:     { name: 'Skihütte', cat: 'gastro', w: 14, d: 12, cost: 22000, maint: 150, cap: 8, spend: 14, stay: [20, 45], desc: 'Gemütliche Hütte mit Kaiserschmarrn. Gäste essen und wärmen sich auf.' },
  restaurant: { name: 'Bergrestaurant', cat: 'gastro', w: 26, d: 20, cost: 75000, maint: 420, cap: 22, spend: 23, stay: [30, 60], desc: 'Großes Restaurant mit Sonnenterrasse.' },
  kiosk:      { name: 'Kiosk', cat: 'gastro', w: 6, d: 6, cost: 7000, maint: 50, cap: 3, spend: 6, stay: [5, 12], desc: 'Kleiner Stand für Tee und Würstchen.' },
  schirmbar:  { name: 'Schirmbar', cat: 'gastro', w: 16, d: 16, cost: 32000, maint: 220, cap: 16, spend: 19, stay: [40, 90], apres: true, desc: 'Après-Ski! Ab dem Nachmittag wird gefeiert. Im Sommer: Sonnenterrasse.' },
  gaudialm:   { name: 'Gaudi-Alm', cat: 'gastro', w: 34, d: 26, cost: 340000, maint: 1500, cap: 80, spend: 30, stay: [60, 150], apres: true, valley: true, from: [3, 'winter'], desc: 'Die große Après-Ski-Alm an der Talstation: Bühne mit Live-Musik, Außenbar und Terrasse. Ab dem Nachmittag wird gefeiert – wer Lust auf Après-Ski hat, kommt nach dem Skifahren zu Fuß herüber. Nur im Tal.' },
  parkplatz:  { name: 'Parkplatz', cat: 'service', w: 40, d: 30, cost: 18000, maint: 60, valley: true, guests: 180, desc: 'Platz für 180 weitere Tagesgäste. Nur im Tal.' },
  hotel:      { name: 'Hotel', cat: 'service', w: 30, d: 22, cost: 190000, maint: 950, beds: 90, night: 95, desc: '90 Betten. Übernachtungsgäste bringen Geld und kommen jeden Tag.' },
  resort:     { name: 'Resorthotel', cat: 'service', w: 58, d: 22, cost: 620000, maint: 2700, beds: 280, night: 115, from: [5, 'winter'], desc: 'Ein langes Ferienhotel mit 280 Betten – so viele wie drei Hotels, braucht aber einen großen, ebenen Bauplatz.' },
  verleih:    { name: 'Skiverleih', cat: 'service', w: 16, d: 12, cost: 28000, maint: 160, valley: true, desc: 'Leihausrüstung für 25 €. Es kommen mehr Anfänger (im Sommer: Bike-Verleih).' },
  skischule:  { name: 'Skischule', cat: 'service', w: 14, d: 12, cost: 24000, maint: 220, valley: true, desc: 'Kurse für 40 €. Anfänger lernen schneller und sind zufriedener.' },
  funpark:    { name: 'Funpark', cat: 'service', w: 30, d: 40, cost: 45000, maint: 160, onPiste: true, season: 'winter', desc: 'Schanzen und Rails auf der Piste. Lockt junge Profis an.' },
  zeitmessung:{ name: 'Zeitmessanlage', cat: 'service', w: 12, d: 300, course: true, cost: 18000, maint: 60, onPiste: true, needPiste: true, season: 'winter', from: [2, 'winter'], desc: '300 m lange Rennstrecke mit Starthaus oben, Toren und Zielbogen unten – braucht ein gerades Pistenstück. Gäste messen sich gern – macht das Gebiet ein wenig attraktiver.' },
  rettung:    { name: 'Pistenrettung', cat: 'technik', w: 14, d: 12, cost: 38000, maint: 260, teams: 2, unit: 'akja', desc: 'Rückt bei Unfällen aus: Pistenretter fahren mit dem Lift hinauf und holen Verletzte mit dem Akja von der Piste. Nach Neuschnee sprengen sie Lawinen ab. Ausbau: Motorschlitten, dann Hubschrauber.' },
  kanone:     { name: 'Schneekanone', cat: 'technik', repeat: true, w: 4, d: 4, cost: 9000, maint: 25, radius: 70, onPiste: true, desc: 'Beschneit nachts bei Frost die Pisten im Umkreis (150 €/Nacht, 400 m³ Wasser).' },
  teich:      { name: 'Speicherteich', cat: 'technik', w: 46, d: 34, cost: 85000, maint: 160, water: 12000, desc: 'Speichert Wasser für die Schneekanonen. Ohne Teich reicht der Bach nur für wenige Kanonen pro Nacht.' },
  sprengmast: { name: 'Lawinensprengmast', cat: 'technik', repeat: true, w: 4, d: 4, cost: 32000, maint: 45, desc: 'Löst nach Neuschnee per Fernzündung Lawinen kontrolliert aus. Pisten und Freeride-Hänge bleiben offen.' },
  pistenraupe:{ name: 'Pistenraupen-Garage', cat: 'technik', w: 18, d: 14, cost: 65000, maint: 320, groom: 6000, desc: 'Zwei Pistenraupen präparieren jede Nacht bis zu 6 km Piste.' },
  flutlicht:  { name: 'Flutlicht', cat: 'technik', repeat: true, w: 4, d: 4, cost: 6000, maint: 18, radius: 85, onPiste: true, desc: 'Beleuchtet Pisten für Nachtskilauf bis 21 Uhr.' },
  spielplatz: { name: 'Abenteuerspielplatz', cat: 'sommer', w: 22, d: 18, cost: 26000, maint: 90, season: 'summer', desc: 'Familien bleiben länger und sind zufriedener (nur im Sommer).' },
  aussicht:   { name: 'Aussichtsplattform', cat: 'sommer', w: 10, d: 10, cost: 35000, maint: 60, desc: 'Je höher gelegen, desto mehr Begeisterung. Im Sommer ein Magnet.' },
  bikeshop:   { name: 'Bike-Station', cat: 'sommer', w: 14, d: 12, cost: 30000, maint: 140, valley: true, season: 'summer', desc: 'Bikeverleih und Werkstatt. Mehr Mountainbiker kommen.' },
};
// Modellmaßstab: Gebäude in realistischer Größe (Grundfläche wächst mit)
const BSCALE = { huette: 1.5, restaurant: 1.4, kiosk: 1.25, schirmbar: 1.3, hotel: 1.5, resort: 1.5, verleih: 1.35, skischule: 1.35, rettung: 1.35, bikeshop: 1.35, pistenraupe: 1.25, aussicht: 1.2, spielplatz: 1.15 };
for (const k in BSCALE) { const d = BUILDINGS[k]; d.ms = BSCALE[k]; d.w = Math.round(d.w * d.ms); d.d = Math.round(d.d * d.ms); }
// Ausbaustufen (Stufe 1 = Grundwerte aus BUILDINGS)
const BLEVELS = {
  huette:     [{ name: 'Almhütte mit Terrasse', up: 30000, cap: 14, spend: 17, maint: 230 }, { name: 'Gourmethütte', up: 65000, cap: 20, spend: 25, maint: 380 }],
  restaurant: [{ name: 'Panoramarestaurant', up: 90000, cap: 32, spend: 26, maint: 560 }, { name: 'Gipfelrestaurant mit Sonnendeck', up: 160000, cap: 46, spend: 31, maint: 820 }],
  kiosk:      [{ name: 'Imbiss mit Sitzplätzen', up: 9000, cap: 6, spend: 8, maint: 70 }, { name: 'Schneebar', up: 18000, cap: 9, spend: 11, maint: 110 }],
  schirmbar:  [{ name: 'Après-Ski-Alm', up: 45000, cap: 26, spend: 22, maint: 320 }, { name: 'Partystadl', up: 90000, cap: 40, spend: 26, maint: 500 }],
  gaudialm:   [{ name: 'Gaudi-Alm mit Partyzelt', up: 180000, cap: 120, spend: 33, maint: 2100 }],
  parkplatz:  [{ name: 'Großparkplatz', up: 25000, guests: 330, maint: 90 }, { name: 'Parkhaus', up: 120000, guests: 600, maint: 260 }, { name: 'Großparkhaus', up: 480000, guests: 2000, maint: 900 }],
  hotel:      [{ name: '4-Sterne-Hotel', up: 160000, beds: 130, night: 125, maint: 1400 }, { name: '5-Sterne-Wellnesshotel', up: 300000, beds: 170, night: 190, maint: 2200, rep: 0.01 }],
  resort:     [{ name: 'Resort mit Spa', up: 420000, beds: 360, night: 150, maint: 3900 }, { name: 'Grand Resort', up: 750000, beds: 440, night: 215, maint: 5600, rep: 0.015 }],
  verleih:    [{ name: 'Sportshop', up: 30000, rent: 0.42, maint: 220 }, { name: 'Testcenter', up: 60000, rent: 0.55, maint: 320 }],
  skischule:  [{ name: 'Kinderland', up: 25000, lesson: 0.65, maint: 300 }, { name: 'Skiakademie', up: 55000, lesson: 0.8, maint: 420 }],
  rettung:    [{ name: 'Bergrettung mit Motorschlitten', up: 40000, maint: 360, teams: 3, unit: 'sled' }, { name: 'Heliport', up: 140000, maint: 700, teams: 3, unit: 'sled', heli: true }],
  teich:      [{ name: 'Großer Speicherteich', up: 70000, water: 22000, maint: 230 }, { name: 'Speicherteich mit Pumpstation', up: 120000, water: 32000, refill: 2, maint: 320 }],
  sprengmast: [{ name: 'Sprengmast-Netz', up: 26000, maint: 60, net: true }],
  kanone:     [{ name: 'Propellerkanone', up: 7000, radius: 90, power: 1.4, maint: 35 }, { name: 'Vollautomatische Anlage', up: 14000, radius: 110, power: 1.8, maint: 50, warm: true }],
  pistenraupe:[{ name: 'Garage mit Windenraupe', up: 70000, groom: 10000, maint: 450 }, { name: 'Pistenzentrum', up: 140000, groom: 16000, maint: 650 }],
  flutlicht:  [{ name: 'LED-Flutlicht', up: 5000, radius: 110, maint: 20 }, { name: 'Stadion-Flutlicht', up: 9000, radius: 140, maint: 28 }],
  funpark:    [{ name: 'Snowpark', up: 40000, maint: 220, attract: 1.6 }, { name: 'Weltcup-Halfpipe', up: 90000, maint: 320, attract: 2.4 }],
  spielplatz: [{ name: 'Erlebnisspielplatz', up: 25000, maint: 130, attract: 1.5 }, { name: 'Wasserspielpark', up: 50000, maint: 200, attract: 2.1 }],
  aussicht:   [{ name: 'Skywalk', up: 50000, maint: 90, attract: 1.5 }, { name: 'Hängebrücke & Gipfelplattform', up: 110000, maint: 140, attract: 2.2 }],
  bikeshop:   [{ name: 'Bike-Center', up: 30000, maint: 200 }, { name: 'E-Bike-Station', up: 55000, maint: 280 }],
};
// ---------- Wirtschaft im späten Spiel (Werte per tools/economy-sim.js eingestellt) ----------
// Liftpersonal pro Betriebstag (Kasse, Ein- und Ausstieg, Technik) – große Bahnen brauchen viel mehr Leute
const LIFT_STAFF = { teppich: 50, teller: 100, schlepp: 150, sessel2: 400, sessel4: 600, sessel6: 1300, sessel8: 1600, gondel: 2400, kombi: 2600, funitel: 3200, dreis: 3800, pendel: 2800, standseil: 2800 };
// Wareneinsatz: Anteil vom Umsatz für Essen und Getränke, Zimmer, Leihgeräte und das Personal dort
const GOODS = { gastro: 0.45, hotel: 0.5, service: 0.35 };
// Gewinnsteuer am Saisonende auf den Gewinn nach Investitionen: [bis Betrag, Satz]
const TAX = [[250000, 0], [1000000, 0.25], [Infinity, 0.4]];
function seasonTax(base) { let t = 0, lo = 0; for (const [hi, r] of TAX) { if (base > lo) t += (Math.min(base, hi) - lo) * r; lo = hi; } return Math.round(t); }
// Grundstücke: jeder weitere Kauf macht das nächste teurer (Faktor je Kauf, höchstens LAND_MAX-fach)
const LAND_GROWTH = 1.35, LAND_MAX = 15;
// Verschleiß: nach WEAR_FREE Saisons steigen Betriebskosten und Störungen, bis eine Generalrevision gemacht wird
const WEAR_FREE = 6, WEAR_STEP = 0.1, WEAR_MAX = 0.8, REVISION = 0.25;
const wearAge = (o) => Math.max(0, (o.age || 0) - WEAR_FREE);
const wearFactor = (o) => 1 + Math.min(WEAR_MAX, wearAge(o) * WEAR_STEP);
function wearState(o) { const a = o.age || 0; return a < 3 ? ['neuwertig', 'ok'] : a <= WEAR_FREE ? ['gut', 'ok'] : a <= WEAR_FREE + 4 ? ['abgenutzt', 'warn'] : ['marode', 'bad']; }

// Bauzeit in Spieltagen
const BDAYS = { huette: 2, restaurant: 4, kiosk: 1, schirmbar: 2, gaudialm: 10, parkplatz: 1, hotel: 6, resort: 12, verleih: 2, skischule: 2, funpark: 2, zeitmessung: 1, rettung: 2, kanone: 1, teich: 5, sprengmast: 2, pistenraupe: 3, flutlicht: 1, spielplatz: 2, aussicht: 3, bikeshop: 2 };
const LDAYS = { teppich: 1, teller: 2, schlepp: 3, sessel2: 4, sessel4: 5, sessel6: 7, sessel8: 8, gondel: 9, kombi: 10, funitel: 12, dreis: 15, pendel: 14, standseil: 13 };
// Zeitmessanlage: Länge der Rennstrecke (m); sie liegt auf einem geraden Pistenstück, die Mittellinie der Piste
// darf höchstens COURSE_BEND m (bzw. ein Viertel der Pistenbreite) von der Geraden zwischen Start und Ziel abweichen
const COURSE_LEN = 300, COURSE_BEND = 6;
const EXPRESS = 0.5; // Aufpreis für Expressbau (halbe Bauzeit)
const _bdefCache = new Map();
function bDef(b) {
  const lv = b.level || 1;
  const key = b.type + lv;
  let d = _bdefCache.get(key);
  if (!d) { d = { ...BUILDINGS[b.type] }; for (let i = 0; i < lv - 1; i++) Object.assign(d, BLEVELS[b.type][i]); d.level = lv; _bdefCache.set(key, d); }
  return d;
}
function bName(b) { const lv = b.level || 1; return lv > 1 ? BLEVELS[b.type][lv - 2].name : BUILDINGS[b.type].name; }
const maxLevel = (type) => 1 + (BLEVELS[type] ? BLEVELS[type].length : 0);

// Beschneiung: Wasser je Kanone und Nacht, freie Entnahme aus dem Bach
const WATER_GUN = 400, WATER_STREAM = 1600;

// Dorf: Infrastruktur, die die Gemeinde mit deinem Geld ausbaut
const VILLAGE_PROJECTS = {
  bus:  { name: 'Skibus-Linie', icon: '🚌', cost: 25000, daily: 300, days: 3, arrive: 220, desc: 'Busse bringen Gäste aus dem Umland – auch ohne Parkplatz. Kostet 300 € pro Tag.' },
  road: { name: 'Straßenausbau', icon: '🛣️', cost: 150000, days: 10, arrive: 320, desc: 'Breitere Zufahrt mit Kreisverkehr: weniger Stau, mehr Tagesgäste.' },
  mkt:  { name: 'Tourismusverband', icon: '📣', cost: 60000, days: 2, growth: 1.6, desc: 'Werbung für den Ort: Das Dorf wächst schneller, es entstehen mehr Ferienwohnungen.' },
  rail: { name: 'Bahnanschluss', icon: '🚆', cost: 450000, days: 20, arrive: 650, minStars: 3, desc: 'Ein Bahnhof im Dorf. Viele Gäste reisen klimafreundlich mit dem Zug an (+ Ruf).' },
};
// weitere Ausbaustufen für Skibus und Straße (teuer); Stufe 1 ist das Projekt oben
const VILLAGE_UPGRADES = {
  bus: [
    { name: 'Skibus im Viertelstundentakt', icon: '🚌', cost: 250000, days: 5, arrive: 400, daily: 600, desc: 'Mehr Busse auf mehr Linien bringen noch mehr Tagesgäste aus dem Umland. Kostet zusätzlich 600 € pro Tag.' },
    { name: 'Regionales Skibus-Netz', icon: '🚌', cost: 700000, days: 10, arrive: 800, daily: 1500, desc: 'Busse aus der ganzen Region im Takt – viele Gäste kommen ganz ohne Auto. Kostet zusätzlich 1.500 € pro Tag.' },
  ],
  road: [
    { name: 'Umfahrung mit Parkleitsystem', icon: '🛣️', cost: 900000, days: 15, arrive: 700, desc: 'Der Verkehr fließt am Ort vorbei, ein Leitsystem lotst die Autos zu freien Plätzen.' },
    { name: 'Schnellstraße mit Tunnel', icon: '🛣️', cost: 2500000, days: 30, arrive: 1500, desc: 'Eine schnelle Anbindung mit Tunnel – auch an Spitzentagen kaum Stau.' },
  ],
};
const VILLAGE_MAX = 60;     // maximale Zahl neuer Ferienhäuser
const VILLAGE_BEDS = 8;     // Gästebetten je Ferienhaus

const BCATS = [
  ['gastro', '🍲 Gastro'], ['service', '🏨 Service'], ['technik', '❄️ Technik'], ['sommer', '☀️ Sommer'], ['dorf', '🏘️ Dorf'],
];

const TREE_COST = 30, TREE_CUT = 25, TREE_CLEAR = 45;
const GALLERY_COST = 60000; // Galerie über Hauptstraße oder Bahn, je Querung einer Piste oder eines Wegs (echte Karten)
// Brücke über einen Fluss (echte Karten): Grundpreis plus je m² Fahrbahn, höchstens BRIDGE_MAX m lang
const BRIDGE_BASE = 8000, BRIDGE_PER_M2 = 40, BRIDGE_MAX = 80;

const WEATHER = {
  sonne:   { name: 'Sonnig', icon: '☀️', guests: 1.2 },
  wolken:  { name: 'Bewölkt', icon: '⛅', guests: 1.0 },
  schnee:  { name: 'Schneefall', icon: '🌨️', guests: 0.85 },
  sturm:   { name: 'Sturm', icon: '🌬️', guests: 0.45 },
  nebel:   { name: 'Nebel', icon: '🌫️', guests: 0.75 },
  foehn:   { name: 'Föhn', icon: '🌡️', guests: 0.95 },
  regen:   { name: 'Regen', icon: '🌧️', guests: 0.5 },
  gewitter:{ name: 'Gewitter', icon: '⛈️', guests: 0.35 },
};

const DIFF = [null,
  { name: 'Blau', long: 'leicht', col: '#2f74e0', hex: 0x2f74e0 },
  { name: 'Rot', long: 'mittel', col: '#e03a32', hex: 0xe03a32 },
  { name: 'Schwarz', long: 'schwer', col: '#1d1d24', hex: 0x1d1d24 },
];

// show: Zeitfenster (Spielminuten), in dem das Event im Gebiet zu sehen ist (Schau in show.js, Ort aus eventSpot)
const EVENTS = {
  rennen:   { name: 'Skirennen', icon: '🏁', season: 'winter', cost: 9000, boost: 0.4, rep: 0.03, cooldown: 6, show: [630, 750], need: 'Eine rote oder schwarze Piste mit mind. 600 m.',
    check: (G) => G.paths.some((p) => p.type === 'piste' && p.diff >= 2 && p.len >= 600) },
  fackel:   { name: 'Fackelabfahrt & Feuerwerk', icon: '🎆', season: 'winter', cost: 4000, boost: 0.15, night: 2, rep: 0.02, cooldown: 5, show: [1140, 1215], need: 'Nachtskilauf (Flutlicht-Lift und beleuchtete Piste).',
    check: (G) => G.nightLifts > 0 },
  party:    { name: 'Après-Ski-Party', icon: '🎶', season: 'winter', cost: 5000, boost: 0.2, apres: 2, rep: 0.01, cooldown: 4, show: [900, 1050], need: 'Eine Schirmbar oder die Gaudi-Alm.',
    check: (G) => G.buildings.some((b) => BUILDINGS[b.type].apres) },
  konzert:  { name: 'Berg-Konzert', icon: '🎤', cost: 40000, boost: 0.8, rep: 0.05, cooldown: 12, show: [780, 930], need: 'Ein Bergrestaurant – die Bühne steht daneben.',
    check: (G) => G.buildings.some((b) => b.type === 'restaurant' && !b.build) },
  bergfest: { name: 'Bergfest mit Blasmusik', icon: '🎺', season: 'summer', cost: 6000, boost: 0.35, rep: 0.03, cooldown: 5, show: [660, 810], need: 'Eine Hütte oder ein Restaurant.',
    check: (G) => G.buildings.some((b) => b.type === 'huette' || b.type === 'restaurant') },
  bikerace: { name: 'Bike-Rennen', icon: '🚵', season: 'summer', cost: 7000, boost: 0.35, rep: 0.03, cooldown: 6, show: [630, 750], need: 'Ein Bike-Trail mit mind. 800 m.',
    check: (G) => G.paths.some((p) => p.type === 'trail' && p.len >= 800) },
};
// Stars des Berg-Konzerts (erfunden): song = Musikstück in public/audio/ (fehlt es, läuft die übliche Hüttenmusik)
const STARS = [
  { name: 'Hansi Hüttenkracher', what: 'Volks-Rock’n’Roll', song: 'konzert-hansi', ci: 0 },
  { name: 'DJ Lawine', what: 'Party-Beats', song: 'konzert-dj', ci: 4 },
  { name: 'Resi Alpenglühn', what: 'Alpen-Pop', song: 'konzert-resi', ci: 5 },
];
const EVENT_TEASER = {
  rennen: 'Die ersten Läufer stehen am Start, die Tore sind gesteckt und am Zielhang warten die Fans.',
  fackel: 'Die Skilehrer fahren mit Fackeln als Lichterkette die Piste hinunter, danach gibt es Feuerwerk.',
  party: 'Der DJ legt los, vor der Bar wird getanzt und es regnet Konfetti.',
  konzert: 'Die Bühne am Bergrestaurant steht, die Fans drängen sich davor – gleich geht es los.',
  bergfest: 'Die Blaskapelle spielt im Pavillon auf, um den Maibaum wird getanzt.',
  bikerace: 'Die Fahrer stürzen sich einzeln in den Trail, im Ziel warten die Zuschauer.',
};
function eventTitle(ev) { const E = EVENTS[ev.id]; return E.name + (ev.id === 'konzert' && STARS[ev.star] ? ' mit ' + STARS[ev.star].name : ''); }

const PISTE_NAMES = ['Gamsabfahrt', 'Edelweiß', 'Sonnenhang', 'Murmeltier', 'Adlerflug', 'Fuchsrinne', 'Kaiserweg',
  'Steinbock', 'Lärchenhang', 'Gipfelstürmer', 'Hasenpfad', 'Schneehase', 'Bärenfalle', 'Teufelsrinne', 'Panorama',
  'Talabfahrt', 'Almrausch', 'Enzian', 'Kristall', 'Wilde Hilde', 'Zirbenweg', 'Firnhang', 'Jägerpfad', 'Hexenkessel',
  'Gletscherblick', 'Sonnenwiese', 'Rehsprung', 'Kuhalm', 'Wolkenweg', 'Silberfuchs'];
const TRAIL_NAMES = ['Wurzelpfad', 'Flowline', 'Steinmandl', 'Almtrail', 'Murmeltier-Trail', 'Kurvenwunder', 'Hirschsprung', 'Schotterzauber'];
const LIFT_NAMES = ['Sonnenjet', 'Gipfelbahn', 'Almexpress', 'Edelweißlift', 'Adlerbahn', 'Murmeltierlift', 'Panoramabahn',
  'Kristallbahn', 'Gamsjet', 'Talbahn', 'Zirbenlift', 'Steinbockbahn', 'Firnexpress', 'Bergblick', 'Wolkenflitzer', 'Höhenrausch'];
const HUT_NAMES = ['Almhütte', 'Gamsstüberl', 'Zirbenhütte', 'Enzianalm', 'Schneerose', 'Bergkristall', 'Murmelstube',
  'Kaiseralm', 'Hüttenzauber', 'Sonnenalm', 'Wolkenstube', 'Latschenalm', 'Brotzeitstadl'];
const FIRST = ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Felix', 'Greta', 'Hannes', 'Ida', 'Jonas', 'Klara', 'Leon', 'Mia', 'Noah',
  'Olga', 'Paul', 'Quirin', 'Rosa', 'Sepp', 'Tilda', 'Uwe', 'Vroni', 'Willi', 'Xaver', 'Yvonne', 'Zoe', 'Lukas', 'Lena', 'Max', 'Sophie',
  'Moritz', 'Luisa', 'Toni', 'Resi', 'Franzi', 'Kathi'];

const SKIER_COLORS = [0xe2543f, 0x2f74e0, 0xf2b134, 0x2f9d6a, 0x9b59d0, 0xff7aa8, 0x18a0b8, 0xf07c28, 0x3b3b4a, 0xc0392b, 0xffffff, 0x6fcf4a];

const COMPLAINTS = {
  hard:   { icon: '😰', text: 'Pisten zu schwer', tip: 'Baue leichte (blaue) Pisten: Punkte flach oder quer zum Hang setzen.' },
  hunger: { icon: '🍽️', text: 'Hunger', tip: 'Baue Hütten oder Kioske direkt an die Pisten.' },
  queue:  { icon: '⏳', text: 'Lange Wartezeiten', tip: 'Baue weitere oder stärkere Lifte.' },
  bumpy:  { icon: '〰️', text: 'Buckelpisten', tip: 'Eine Pistenraupen-Garage präpariert nachts die Pisten.' },
  snow:   { icon: '🟫', text: 'Zu wenig Schnee', tip: 'Stelle Schneekanonen neben die Pisten.' },
  price:  { icon: '💸', text: 'Zu teuer', tip: 'Senke den Preis unter Finanzen.' },
  stuck:  { icon: '🆘', text: 'Kein Weg ins Tal', tip: 'Jede Piste muss zu einem Lift oder ins Tal führen.' },
  cold:   { icon: '🥶', text: 'Kälte', tip: 'Hütten zum Aufwärmen helfen.' },
  boring: { icon: '🥱', text: 'Zu wenig Abwechslung', tip: 'Mehr Pisten und Wege in verschiedenen Farben bauen.' },
  crowd:  { icon: '👥', text: 'Überfüllte Pisten', tip: 'Mehr Pisten bauen, um die Gäste zu verteilen.' },
  free:   { icon: '🏔️', text: 'Freeride-Hänge gesperrt', tip: 'Ein Lawinensprengmast hält die Hänge nach Neuschnee offen.' },
  apres:  { icon: '🎶', text: 'Kein Après-Ski', tip: 'Baue eine Schirmbar oder die Gaudi-Alm im Tal – am besten am Ende der Talabfahrt.' },
  help:   { icon: '🚑', text: 'Verletzte warten lange auf Hilfe', tip: 'Baue eine Pistenrettung nahe den Pisten – mit Motorschlitten oder Hubschrauber ist sie schneller da.' },
};
function topComplaints(T, n = 2) {
  const c = T.cmp || {};
  const total = Math.max(1, T.guests);
  return Object.keys(c).map((k) => [k, c[k] / total]).filter(([, v]) => v > 0.08).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

const GOALS = [
  { id: 'lift1', text: 'Baue einen Lift, der im Tal startet', reward: 8000, check: (G) => G.lifts.some((l) => inValley(G, l.a.x, l.a.z)) },
  { id: 'piste2', text: 'Lege 2 Pisten an', reward: 8000, check: (G) => G.paths.filter((p) => p.type === 'piste').length >= 2 },
  { id: 'huette', text: 'Eröffne eine Hütte oder ein Restaurant', reward: 6000, check: (G) => G.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro') },
  { id: 'g200', text: '200 Gäste an einem Tag', reward: 12000, check: (G) => G.record >= 200 },
  { id: 'farben', text: 'Je eine blaue, rote und schwarze Piste', reward: 15000, check: (G) => [1, 2, 3].every((d) => G.paths.some((p) => p.type === 'piste' && p.diff === d)) },
  { id: 'land', text: 'Kaufe ein weiteres Grundstück', reward: 10000, check: (G) => G.owned.filter(Boolean).length > G.startOwned },
  { id: 'kanone', text: 'Stelle 5 Schneekanonen auf', reward: 10000, check: (G) => G.buildings.filter((b) => b.type === 'kanone').length >= 5 },
  { id: 'event', text: 'Veranstalte ein Event', reward: 8000, check: (G) => G.eventsHeld > 0 },
  { id: 'stern4', text: 'Erreiche 4 Sterne', reward: 25000, check: (G) => G.reputation >= 0.8 },
  { id: 'gondel', text: 'Baue eine Kabinenbahn', reward: 20000, check: (G) => G.lifts.some((l) => LIFTS[l.type].group === 'kabine') },
  { id: 'gipfel', text: 'Baue eine Pendel- oder 3S-Bahn', reward: 60000, check: (G) => G.lifts.some((l) => l.type === 'pendel' || l.type === 'dreis') },
  { id: 'sommer', text: 'Starte in die erste Sommersaison', reward: 15000, check: (G) => G.season === 'summer' },
  { id: 'nacht', text: 'Biete Nachtskilauf an', reward: 15000, check: (G) => G.nightLifts > 0 },
  { id: 'g1000', text: '1.000 Gäste an einem Tag', reward: 50000, check: (G) => G.record >= 1000 },
  { id: 'hotel', text: 'Baue ein Hotel', reward: 30000, check: (G) => G.buildings.some((b) => BUILDINGS[b.type].beds) },
  { id: 'km20', text: '20 km Pisten', reward: 40000, check: (G) => G.paths.filter((p) => p.type === 'piste').reduce((s, p) => s + p.len, 0) >= 20000 },
  { id: 'g3000', text: '3.000 Gäste an einem Tag', reward: 100000, check: (G) => G.record >= 3000 },
  { id: 'teich', text: 'Baue einen Speicherteich', reward: 15000, check: (G) => G.buildings.some((b) => b.type === 'teich') },
  { id: 'tour', text: 'Lege eine Skitourenroute an', reward: 10000, check: (G) => G.paths.some((p) => p.type === 'tour') },
  { id: 'dorf', text: 'Das Dorf wächst auf 15 Ferienhäuser', reward: 40000, check: (G) => G.village && G.village.houses >= 15 },
  { id: 'bahn', text: 'Hol den Bahnanschluss ins Dorf', reward: 80000, check: (G) => G.village && G.village.done.includes('rail') },
  { id: 'mio', text: '1 Million € auf dem Konto', reward: 0, check: (G) => G.money >= 1e6 },
];

// ---------- Spätes Spiel (Karriere ab Jahr LATE_YEAR): Saisonaufträge, Prestige, Gütesiegel, Klima, Konkurrenz, Trends ----------
const LATE_YEAR = 3;
// Klimawandel: ab Jahr WARM_FROM wird jeder Winter WARM_STEP °C wärmer (höchstens WARM_MAX), je Grad fällt WARM_SNOW weniger Neuschnee
const WARM_FROM = 4, WARM_STEP = 0.2, WARM_MAX = 3, WARM_SNOW = 0.08;
const warmSnow = (G) => 1 - (G.warm || 0) * WARM_SNOW;
// Prestige: Punkte aus Saisonaufträgen und Gütesiegeln; der Rang bringt etwas mehr Nachfrage
const PRESTIGE_RANKS = [[0, 'Geheimtipp'], [60, 'Regional bekannt'], [150, 'Alpen-Klassiker'], [300, 'Weltklasse'], [500, 'Legende der Alpen']];
function prestigeRank(p) { let i = 0; while (i + 1 < PRESTIGE_RANKS.length && p >= PRESTIGE_RANKS[i + 1][0]) i++; return { i, name: PRESTIGE_RANKS[i][1], from: PRESTIGE_RANKS[i][0], next: PRESTIGE_RANKS[i + 1] ? PRESTIGE_RANKS[i + 1][0] : null }; }
const SEAL_PRESTIGE = 25, SEAL_DEMAND = 0.03, TASKS_ALL = 10; // Punkte je Siegel, Nachfrage je Siegel, Zusatzpunkte für alle drei Aufträge
const bLevelN = (G, type, lv) => G.buildings.filter((b) => b.type === type && !b.build && (b.level || 1) >= lv).length;
// Gütesiegel: werden am Saisonende geprüft und bleiben für immer
const SEALS = {
  familie: { name: 'Familienskigebiet', icon: '👨‍👩‍👧', need: 'Förderband, Kinderland (Skischule Stufe 2), 3 blaue Pisten und eine Rodelbahn oder ein Spielplatz.',
    check: (G) => G.lifts.some((l) => l.type === 'teppich' && !l.build) && bLevelN(G, 'skischule', 2) > 0 && G.paths.filter((p) => p.type === 'piste' && p.diff === 1).length >= 3 &&
      (G.paths.some((p) => p.type === 'schlitten' || p.type === 'rodel') || bLevelN(G, 'spielplatz', 1) > 0) },
  freeride: { name: 'Freeride-Mekka', icon: '🏔️', need: '3 Freeride-Hänge, Lawinensprengmast, Skitourenroute und ein Heliport (Pistenrettung Stufe 3).',
    check: (G) => !!(G.nav && G.nav.free && G.nav.free.size >= 3) && bLevelN(G, 'sprengmast', 1) > 0 && G.paths.some((p) => p.type === 'tour') && bLevelN(G, 'rettung', 3) > 0 },
  genuss: { name: 'Genussregion', icon: '🍷', need: '3 Gastro-Betriebe auf höchster Stufe und ein 5-Sterne-Wellnesshotel oder Grand Resort.',
    check: (G) => G.buildings.filter((b) => !b.build && BUILDINGS[b.type].cat === 'gastro' && (b.level || 1) >= maxLevel(b.type)).length >= 3 && bLevelN(G, 'hotel', 3) + bLevelN(G, 'resort', 3) > 0 },
  sport: { name: 'Rennsport-Zentrum', icon: '🏁', need: 'Zeitmessanlage, Snowpark (Funpark Stufe 2), eine schwarze Piste ab 800 m und 5 veranstaltete Events.',
    check: (G) => bLevelN(G, 'zeitmessung', 1) > 0 && bLevelN(G, 'funpark', 2) > 0 && G.paths.some((p) => p.type === 'piste' && p.diff === 3 && p.len >= 800) && G.eventsHeld >= 5 },
  anreise: { name: 'Sanfte Anreise', icon: '🚆', need: 'Bahnanschluss und das regionale Skibus-Netz (Skibus Stufe 3).',
    check: (G) => !!G.village && G.village.done.includes('rail') && G.village.done.includes('bus') && ((G.village.lv && G.village.lv.bus) || 0) >= 2 },
  schnee: { name: 'Schneesicher', icon: '❄️', need: '15 Schneekanonen, ein großer Speicherteich (Stufe 2) und ein Pistenzentrum (Pistenraupen Stufe 3).',
    check: (G) => bLevelN(G, 'kanone', 1) >= 15 && bLevelN(G, 'teich', 2) > 0 && bLevelN(G, 'pistenraupe', 3) > 0 },
  ganzjahr: { name: 'Ganzjahresziel', icon: '🌄', need: 'Ein Sommer mit mindestens 90 % der Gäste des Winters davor (bei mindestens 25.000 Wintergästen).',
    check: (G) => { const L = G.seasonLog, s = L[L.length - 1], w = L[L.length - 2]; return !!(s && w && s.season === 'summer' && w.season === 'winter' && w.guests >= 25000 && s.guests >= w.guests * 0.9); } },
  spitze: { name: 'Spitzengebiet', icon: '🌟', need: 'Zwei Saisons hintereinander mit mindestens 4,5 Sternen beenden.',
    check: (G) => { const L = G.seasonLog; return L.length >= 2 && L[L.length - 1].rating >= 0.9 && L[L.length - 2].rating >= 0.9; } },
};
// Gästetrends: wechseln alle TREND_YEARS Jahre; m = Faktoren in computeDemand
const TREND_YEARS = 2;
const TRENDS = {
  tour:     { name: 'Skitouren-Boom', icon: '🥾', desc: 'Skitourenrouten locken im Winter viel mehr Gäste an.', m: { tour: 2.5 } },
  langlauf: { name: 'Langlauf-Welle', icon: '🎿', desc: 'Auf deine Loipen kommen deutlich mehr Langläufer.', m: { xc: 1.7 } },
  rodel:    { name: 'Rodel-Fieber', icon: '🛷', desc: 'Rodelbahnen sind gefragt – im Winter und im Sommer.', m: { sled: 1.7, rodel: 1.6 } },
  freeride: { name: 'Powder-Hype', icon: '🏔️', desc: 'Freeride-Hänge ziehen im Winter fast doppelt so stark.', m: { free: 1.9 } },
  park:     { name: 'Freestyle-Szene', icon: '🤸', desc: 'Funparks und Zeitmessanlagen sind doppelt so beliebt.', m: { park: 2 } },
  bike:     { name: 'E-Bike-Welle', icon: '🚵', desc: 'Bike-Trails und Bike-Stationen bringen im Sommer viel mehr Gäste.', m: { bike: 1.5 } },
  wander:   { name: 'Wander-Lust', icon: '🥾', desc: 'Wanderwege und Aussichtsplattformen sind im Sommer besonders gefragt.', m: { wander: 1.6 } },
  familie:  { name: 'Familienurlaub', icon: '👨‍👩‍👧', desc: 'Spielplätze, Skischulen und Förderbänder locken mehr Familien an.', m: { family: 2 } },
  nacht:    { name: 'Nachtschwärmer', icon: '🌙', desc: 'Nachtskilauf ist angesagt: deutlich mehr Gäste am Abend.', m: { night: 1.6 } },
};
// Konkurrenz: Namen des Nachbargebiets, Wachstum der Pistenkilometer je Jahr, Obergrenze
const RIVAL_NAMES = ['Kaiserjoch', 'Silbertal', 'Hochfirst', 'Almkogel', 'Zirbenkar', 'Gamsleiten', 'Sonnwendjoch', 'Weißhorn'];
const RIVAL_KM0 = 12, RIVAL_GROW = [3, 5], RIVAL_MAX = 70;
const rivalFair = (R, winter) => (winter ? 42 + R.km * 1.6 : 30 + R.km * 0.9);
const rivalPrice = (R, winter) => Math.round(rivalFair(R, winter) * R.pf);
// Skiverbund mit dem Nachbargebiet: Vertrag (cost) plus tägliche Abgabe; braucht eine Kabinen- oder Pendelbahn, deren Bergstation
// höchstens edge m vom Rand des bebaubaren Gebiets und mindestens rise m über dem Tal liegt. Danach bringt das Nachbargebiet Gäste statt sie abzuziehen.
const VERBUND = { cost: 1800000, daily: 2000, minStars: 3.5, edge: 350, rise: 300 };
const edgeDist = (x, z) => Math.min(x - PLAY_MIN, PLAY_MAX - x, z - PLAY_MIN, PLAY_MAX - z);
const verbundLifts = (G) => G.lifts.filter((l) => !l.build && l.g && (LIFTS[l.type].group === 'kabine' || LIFTS[l.type].group === 'pendel') && edgeDist(l.b.x, l.b.z) <= VERBUND.edge && l.g.by - BASE_ALT >= VERBUND.rise);
const verbundOn = (G) => !!(G.rival && G.rival.link) && verbundLifts(G).length > 0;
const verbundBonus = (R) => clamp(R.km / 180, 0.08, 0.35);
// Saisonaufträge: jede Saison drei aus diesem Vorrat. init legt Zielwerte fest, prog liefert [Stand, Ziel]; max = „höchstens“
const seasonName = (s) => (s === 'summer' ? 'Sommer' : 'Winter');
const lastSeasonLog = (G, season) => { for (let i = G.seasonLog.length - 1; i >= 0; i--) if (G.seasonLog[i].season === season) return G.seasonLog[i]; return null; };
const taskKm = (G, types) => G.paths.reduce((s, p) => s + (types.includes(p.type) ? p.len : 0), 0) / 1000;
const taskCmp = (id, n, what) => ({ icon: COMPLAINTS[id].icon, reward: 40000, prestige: 8, max: true,
  can: (G) => G.season === 'winter' || id !== 'snow',
  init: () => ({ n }), text: (t) => 'An höchstens ' + t.n + ' Tagen Beschwerden über ' + what,
  prog: (G, h, t) => [h.filter((e) => (e.cmp || []).includes(id)).length, t.n] });
const TASKS = {
  sat: { icon: '😊', reward: 50000, prestige: 10,
    init: (G) => ({ th: clamp(Math.round(G.reputation * 100) + 2, 70, 90), n: G.season === 'winter' ? 12 : 8 }),
    text: (t) => 'Zufriedenheit von mindestens ' + t.th + ' % an ' + t.n + ' Tagen',
    prog: (G, h, t) => [h.filter((e) => e.sat !== null && e.sat >= t.th).length, t.n] },
  guests: { icon: '👥', reward: 60000, prestige: 10,
    can: (G) => !!lastSeasonLog(G, G.season),
    init: (G) => ({ n: Math.ceil(lastSeasonLog(G, G.season).guests * 1.08 / 100) * 100 }),
    text: (t, G) => 'Mindestens ' + fmtNum(t.n) + ' Gäste in diesem ' + seasonName(G.season) + ' (8 % mehr als zuletzt)',
    prog: (G, h, t) => [h.reduce((s, e) => s + e.guests, 0), t.n] },
  record: { icon: '📈', reward: 50000, prestige: 8,
    can: (G) => G.season === 'winter' && G.record > 0,
    init: (G) => ({ n: Math.ceil(G.record * 1.05 / 10) * 10 }),
    text: (t) => 'Neuer Tagesrekord: mindestens ' + fmtNum(t.n) + ' Gäste an einem Tag',
    prog: (G, h, t) => [h.reduce((m, e) => Math.max(m, e.guests), 0), t.n] },
  events: { icon: '🎪', reward: 30000, prestige: 6,
    init: (G) => ({ base: G.eventsHeld, n: 2 }), text: (t) => 'Veranstalte ' + t.n + ' Events',
    prog: (G, h, t) => [G.eventsHeld - t.base, t.n] },
  build: { icon: '🏗️', reward: 40000, prestige: 8, dec: 1,
    init: (G) => ({ types: G.season === 'winter' ? ['piste'] : ['trail', 'wander'], base: taskKm(G, G.season === 'winter' ? ['piste'] : ['trail', 'wander']), n: 1.5 }),
    text: (t) => 'Baue ' + String(t.n).replace('.', ',') + ' km neue ' + (t.types[0] === 'piste' ? 'Pisten' : 'Bike-Trails oder Wanderwege'),
    prog: (G, h, t) => [Math.round((taskKm(G, t.types) - t.base) * 10) / 10, t.n] },
  profit: { icon: '💶', reward: 60000, prestige: 10, money: true,
    can: (G) => { const l = lastSeasonLog(G, G.season); return !!l && l.income - l.costs > 50000; },
    init: (G) => { const l = lastSeasonLog(G, G.season); return { n: Math.ceil((l.income - l.costs) * 1.1 / 10000) * 10000 }; },
    text: (t) => 'Betriebsergebnis der Saison von mindestens ' + fmtMoney(t.n),
    prog: (G, h, t) => [h.reduce((s, e) => s + e.income - e.costs, 0), t.n] },
  stars: { icon: '⭐', reward: 50000, prestige: 12, dec: 1,
    init: (G) => ({ n: Math.min(4.8, Math.round((G.reputation * 5 + 0.2) * 10) / 10) }),
    text: (t) => 'Beende die Saison mit mindestens ' + String(t.n).replace('.', ',') + ' Sternen',
    prog: (G, h, t) => [Math.round(G.reputation * 50) / 10, t.n] },
  wear: { icon: '🔧', reward: 40000, prestige: 8, max: true,
    can: (G) => [...G.lifts, ...G.buildings].some((o) => (o.age || 0) > WEAR_FREE),
    init: () => ({ n: 0 }), text: () => 'Am Saisonende ist keine Anlage „abgenutzt“ oder „marode“ (Generalrevision)',
    prog: (G) => [[...G.lifts, ...G.buildings].filter((o) => !o.build && (o.age || 0) > WEAR_FREE).length, 0] },
  rival: { icon: '🥊', reward: 60000, prestige: 12,
    can: (G) => !!G.rival, init: () => ({ n: 100 }),
    text: (t, G) => 'Sei am Saisonende attraktiver als ' + (G.rival ? G.rival.name : 'das Nachbargebiet'),
    prog: (G, h, t) => [Math.round(((G.forecast && G.forecast.rivalS) || 0) * 100), t.n] },
  queue: taskCmp('queue', 3, 'Wartezeiten'),
  snow: taskCmp('snow', 2, 'zu wenig Schnee'),
  hunger: taskCmp('hunger', 2, 'Hunger'),
  crowd: taskCmp('crowd', 2, 'überfüllte Pisten'),
};
function taskState(G, t, h) {
  const D = TASKS[t.id];
  h = h || G.history.filter((e) => e.s === G.season && e.y === G.year);
  const [cur, goal] = D.prog(G, h, t);
  return { D, cur, goal, ok: D.max ? cur <= goal : cur >= goal, text: D.text(t, G) };
}

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
// Kalenderjahr des ersten Winters: heute, oder was die Karte vorgibt (Skiarena Donautal: Winter 2040)
function baseYear() { return (typeof CURMAP !== 'undefined' && CURMAP && CURMAP.climate && CURMAP.climate.year) || 2026; }
function seasonDate(G, day = G.day) {
  if (G.season === 'summer') return new Date(baseYear() + G.year, 5, 1 + day * 6);
  return new Date(baseYear() + G.year - 1, 11, 1 + day * 4);
}
function fmtDate(d, year) { return d.getDate() + '. ' + MONTHS[d.getMonth()] + (year ? ' ' + d.getFullYear() : ''); }
function holidayFactor(d) {
  const m = d.getMonth(), t = d.getDate();
  if ((m === 11 && t >= 22) || (m === 0 && t <= 6)) return 1.6;
  if (m === 1) return 1.3;
  if (m === 2 && t >= 22) return 1.15;
  if (m === 7) return 1.4;
  if (m === 6 && t >= 20) return 1.25;
  return 1;
}
function holidayName(d) {
  const m = d.getMonth(), t = d.getDate();
  if ((m === 11 && t >= 22) || (m === 0 && t <= 6)) return 'Weihnachtsferien';
  if (m === 1) return 'Faschingsferien';
  if (m === 2 && t >= 22) return 'Osterferien';
  if (m === 7 || (m === 6 && t >= 20)) return 'Sommerferien';
  return '';
}
const seasonDays = (G) => (G.season === 'summer' ? DAYS_SUMMER : DAYS_WINTER);
