'use strict';
// Spieldaten und Konstanten (alle Längen in Metern)

const WORLD = 6400;            // Kantenlänge des Geländes
const HN = 257;                // Höhenpunkte pro Seite
const CELL = WORLD / (HN - 1); // 25 m
const PLAY_MIN = 700, PLAY_MAX = 5700;  // bebaubarer Bereich
const PARCEL = 1000, PARCELS = 5;       // 5×5 Grundstücke à 1 km²
const BASE_ALT = 1000;
const VILLAGE = { x: 3200, z: 5480 };
const SPAWN = { x: 3200, z: 5380 };
const VALLEY_Z = 4780;          // ab hier Talboden (bebaubar für Talgebäude)
const MAN = 2.6;                // Figuren werden vergrößert dargestellt

const DAYS_WINTER = 30, DAYS_SUMMER = 20;
const MIN_PER_SEC = 1.25;       // Spielminuten pro Sekunde bei Tempo 1
const DAY_START = 465, DAY_END = 1350;    // 7:30 – 22:30
const LIFT_OPEN = 510, LIFT_CLOSE = 990, NIGHT_CLOSE = 1260;

const LIFTS = {
  teppich: { name: 'Zauberteppich', icon: '🧒', base: 8000, perM: 60, minLen: 30, maxLen: 160, seats: 1, spacing: 6, speed: 5,
    op: 150, opM: 0.4, wind: 999, ground: true, summer: false, pylonH: 0, cap: 600, color: 0x3f9d7a,
    desc: 'Förderband für Anfänger und Kinder. Kurz und günstig.' },
  schlepp: { name: 'Schlepplift', icon: '🎿', base: 15000, perM: 32, minLen: 120, maxLen: 1100, seats: 2, spacing: 14, speed: 22,
    op: 300, opM: 0.35, wind: 75, ground: true, summer: false, pylonH: 9, cap: 900, color: 0xe0a030,
    desc: 'Robuster Bügellift. Fährt auch bei Wind, ist aber anstrengend.' },
  sessel: { name: 'Sessellift', icon: '🚡', base: 60000, perM: 85, minLen: 200, maxLen: 2200, seats: 4, spacing: 16, speed: 34,
    op: 800, opM: 0.8, wind: 65, ground: false, summer: true, pylonH: 13, cap: 2400, color: 0x2f7fd0,
    desc: 'Vierersessel. Bequem und schnell, schließt aber bei Sturm.' },
  gondel: { name: 'Gondelbahn', icon: '🚠', base: 150000, perM: 150, minLen: 400, maxLen: 3800, seats: 8, spacing: 32, speed: 46,
    op: 1500, opM: 1.2, wind: 95, ground: false, summer: true, pylonH: 18, cap: 2800, color: 0xd6453a,
    desc: 'Kabinenbahn für lange Strecken. Fährt fast immer, auch im Sommer.' },
};

// Wege: Pisten (Winter), Bike-Trails und Rodelbahn (Sommer)
const PATHS = {
  piste: { name: 'Piste', icon: '⛷️', perM2: 0.28, width: [16, 70], defW: 32, season: 'winter',
    desc: 'Mit dem Finger den Hang hinunterziehen. Die Steilheit bestimmt die Farbe.' },
  trail: { name: 'Bike-Trail', icon: '🚵', perM2: 0.9, width: [4, 10], defW: 6, season: 'summer',
    desc: 'Mountainbike-Strecke für den Sommer. Bergab ziehen.' },
  rodel: { name: 'Sommerrodelbahn', icon: '🛷', perM: 260, base: 40000, width: [4, 4], defW: 4, season: 'summer', attraction: true,
    desc: 'Rodelbahn auf Schienen. Familien lieben sie! Startpunkt oben, bergab ziehen (max. 1,2 km).' },
};

const BUILDINGS = {
  huette:     { name: 'Skihütte', cat: 'gastro', w: 14, d: 12, cost: 22000, maint: 150, cap: 8, spend: 14, stay: [20, 45], desc: 'Gemütliche Hütte mit Kaiserschmarrn. Gäste essen und wärmen sich auf.' },
  restaurant: { name: 'Bergrestaurant', cat: 'gastro', w: 26, d: 20, cost: 75000, maint: 420, cap: 22, spend: 23, stay: [30, 60], desc: 'Großes Restaurant mit Sonnenterrasse.' },
  kiosk:      { name: 'Kiosk', cat: 'gastro', w: 6, d: 6, cost: 7000, maint: 50, cap: 3, spend: 6, stay: [5, 12], desc: 'Kleiner Stand für Tee und Würstchen.' },
  schirmbar:  { name: 'Schirmbar', cat: 'gastro', w: 16, d: 16, cost: 32000, maint: 220, cap: 16, spend: 19, stay: [40, 90], apres: true, desc: 'Après-Ski! Ab dem Nachmittag wird gefeiert. Im Sommer: Sonnenterrasse.' },
  parkplatz:  { name: 'Parkplatz', cat: 'service', w: 40, d: 30, cost: 18000, maint: 60, valley: true, guests: 180, desc: 'Platz für 180 weitere Tagesgäste. Nur im Tal.' },
  hotel:      { name: 'Hotel', cat: 'service', w: 30, d: 22, cost: 190000, maint: 950, beds: 90, night: 95, desc: '90 Betten. Übernachtungsgäste bringen Geld und kommen jeden Tag.' },
  verleih:    { name: 'Skiverleih', cat: 'service', w: 16, d: 12, cost: 28000, maint: 160, valley: true, desc: 'Leihausrüstung für 25 €. Es kommen mehr Anfänger (im Sommer: Bike-Verleih).' },
  skischule:  { name: 'Skischule', cat: 'service', w: 14, d: 12, cost: 24000, maint: 220, valley: true, desc: 'Kurse für 40 €. Anfänger lernen schneller und sind zufriedener.' },
  funpark:    { name: 'Funpark', cat: 'service', w: 30, d: 40, cost: 45000, maint: 160, onPiste: true, season: 'winter', desc: 'Schanzen und Rails auf der Piste. Lockt junge Profis an.' },
  rettung:    { name: 'Pistenrettung', cat: 'technik', w: 14, d: 12, cost: 38000, maint: 260, desc: 'Hilft gestürzten Gästen und sprengt nach Neuschnee Lawinen ab.' },
  kanone:     { name: 'Schneekanone', cat: 'technik', w: 4, d: 4, cost: 9000, maint: 25, radius: 70, onPiste: true, desc: 'Beschneit nachts bei Frost die Pisten im Umkreis (150 €/Nacht).' },
  pistenraupe:{ name: 'Pistenraupen-Garage', cat: 'technik', w: 18, d: 14, cost: 65000, maint: 320, groom: 6000, desc: 'Zwei Pistenraupen präparieren jede Nacht bis zu 6 km Piste.' },
  flutlicht:  { name: 'Flutlicht', cat: 'technik', w: 4, d: 4, cost: 6000, maint: 18, radius: 85, onPiste: true, desc: 'Beleuchtet Pisten für Nachtskilauf bis 21 Uhr.' },
  spielplatz: { name: 'Abenteuerspielplatz', cat: 'sommer', w: 22, d: 18, cost: 26000, maint: 90, season: 'summer', desc: 'Familien bleiben länger und sind zufriedener (nur im Sommer).' },
  aussicht:   { name: 'Aussichtsplattform', cat: 'sommer', w: 10, d: 10, cost: 35000, maint: 60, desc: 'Je höher gelegen, desto mehr Begeisterung. Im Sommer ein Magnet.' },
  bikeshop:   { name: 'Bike-Station', cat: 'sommer', w: 14, d: 12, cost: 30000, maint: 140, valley: true, season: 'summer', desc: 'Bikeverleih und Werkstatt. Mehr Mountainbiker kommen.' },
};
const BCATS = [
  ['gastro', '🍲 Gastro'], ['service', '🏨 Service'], ['technik', '❄️ Technik'], ['sommer', '☀️ Sommer'],
];

const TREE_COST = 30, TREE_CUT = 25, TREE_CLEAR = 45;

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

const EVENTS = {
  rennen:   { name: 'Skirennen', icon: '🏁', season: 'winter', cost: 9000, boost: 0.4, rep: 0.03, cooldown: 6, need: 'Eine rote oder schwarze Piste mit mind. 600 m.',
    check: (G) => G.paths.some((p) => p.type === 'piste' && p.diff >= 2 && p.len >= 600) },
  fackel:   { name: 'Fackelabfahrt & Feuerwerk', icon: '🎆', season: 'winter', cost: 4000, boost: 0.15, night: 2, rep: 0.02, cooldown: 5, need: 'Nachtskilauf (Flutlicht-Lift und beleuchtete Piste).',
    check: (G) => G.nightLifts > 0 },
  party:    { name: 'Après-Ski-Party', icon: '🎶', season: 'winter', cost: 5000, boost: 0.2, apres: 2, rep: 0.01, cooldown: 4, need: 'Eine Schirmbar.',
    check: (G) => G.buildings.some((b) => b.type === 'schirmbar') },
  bergfest: { name: 'Bergfest mit Blasmusik', icon: '🎺', season: 'summer', cost: 6000, boost: 0.35, rep: 0.03, cooldown: 5, need: 'Eine Hütte oder ein Restaurant.',
    check: (G) => G.buildings.some((b) => b.type === 'huette' || b.type === 'restaurant') },
  bikerace: { name: 'Bike-Rennen', icon: '🚵', season: 'summer', cost: 7000, boost: 0.35, rep: 0.03, cooldown: 6, need: 'Ein Bike-Trail mit mind. 800 m.',
    check: (G) => G.paths.some((p) => p.type === 'trail' && p.len >= 800) },
};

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
  hard:   { icon: '😰', text: 'Pisten zu schwer', tip: 'Baue leichte (blaue) Pisten: flach oder quer zum Hang ziehen.' },
  hunger: { icon: '🍽️', text: 'Hunger', tip: 'Baue Hütten oder Kioske direkt an die Pisten.' },
  queue:  { icon: '⏳', text: 'Lange Wartezeiten', tip: 'Baue weitere oder stärkere Lifte.' },
  bumpy:  { icon: '〰️', text: 'Buckelpisten', tip: 'Eine Pistenraupen-Garage präpariert nachts die Pisten.' },
  snow:   { icon: '🟫', text: 'Zu wenig Schnee', tip: 'Stelle Schneekanonen neben die Pisten.' },
  price:  { icon: '💸', text: 'Zu teuer', tip: 'Senke den Preis unter Finanzen.' },
  stuck:  { icon: '🆘', text: 'Kein Weg ins Tal', tip: 'Jede Piste muss zu einem Lift oder ins Tal führen.' },
  cold:   { icon: '🥶', text: 'Kälte', tip: 'Hütten zum Aufwärmen helfen.' },
  boring: { icon: '🥱', text: 'Zu wenig Abwechslung', tip: 'Mehr Pisten und Wege in verschiedenen Farben bauen.' },
  crowd:  { icon: '👥', text: 'Überfüllte Pisten', tip: 'Mehr Pisten bauen, um die Gäste zu verteilen.' },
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
  { id: 'gondel', text: 'Baue eine Gondelbahn', reward: 20000, check: (G) => G.lifts.some((l) => l.type === 'gondel') },
  { id: 'sommer', text: 'Starte in die erste Sommersaison', reward: 15000, check: (G) => G.season === 'summer' },
  { id: 'nacht', text: 'Biete Nachtskilauf an', reward: 15000, check: (G) => G.nightLifts > 0 },
  { id: 'g1000', text: '1.000 Gäste an einem Tag', reward: 50000, check: (G) => G.record >= 1000 },
  { id: 'hotel', text: 'Baue ein Hotel', reward: 30000, check: (G) => G.buildings.some((b) => b.type === 'hotel') },
  { id: 'km20', text: '20 km Pisten', reward: 40000, check: (G) => G.paths.filter((p) => p.type === 'piste').reduce((s, p) => s + p.len, 0) >= 20000 },
  { id: 'g3000', text: '3.000 Gäste an einem Tag', reward: 100000, check: (G) => G.record >= 3000 },
  { id: 'mio', text: '1 Million € auf dem Konto', reward: 0, check: (G) => G.money >= 1e6 },
];

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function seasonDate(G, day = G.day) {
  if (G.season === 'summer') return new Date(2026 + G.year, 5, 1 + day * 6);
  return new Date(2026 + G.year - 1, 11, 1 + day * 4);
}
function fmtDate(d) { return d.getDate() + '. ' + MONTHS[d.getMonth()]; }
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
