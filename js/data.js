'use strict';
// Spieldaten: Lifte, Gebäude, Wetter, Ziele, Namen

const N = 48;              // Kartengröße in Kacheln
const VN = N + 1;          // Eckpunkte pro Zeile
const TILE_M = 50;         // Meter pro Kachel
const TW = 64, TH = 32;    // Kachelgröße in Weltpixeln
const HZ = 0.72;           // Pixel pro Höhenmeter
const BASE_ALT = 1000;     // Talhöhe
const SEASON_DAYS = 30;    // Spieltage pro Saison (je 4 Kalendertage)
const MIN_PER_SEC = 2.2;   // Spielminuten pro Sekunde bei Tempo 1
const DAY_START = 450, DAY_END = 1350;    // 7:30 – 22:30
const LIFT_OPEN = 510, LIFT_CLOSE = 990, NIGHT_CLOSE = 1260; // 8:30, 16:30, 21:00

const LIFTS = {
  teppich: {
    name: 'Zauberteppich', icon: '🧒', base: 6000, perTile: 300, minLen: 2, maxLen: 8,
    seats: 1, spacing: 0.55, speed: 0.6, op: 300, wind: 999, ground: true, pylonH: 0,
    color: '#3f9d7a', desc: 'Förderband für Anfänger und Kinder. Kurz, langsam, günstig.',
  },
  schlepp: {
    name: 'Schlepplift', icon: '🎿', base: 18000, perTile: 700, minLen: 4, maxLen: 24,
    seats: 2, spacing: 1.3, speed: 1.25, op: 900, wind: 75, ground: true, pylonH: 30,
    color: '#e0a030', desc: 'Klassischer Bügellift. Robust bei Wind, aber anstrengend.',
  },
  sessel: {
    name: 'Sessellift', icon: '🚡', base: 45000, perTile: 1400, minLen: 5, maxLen: 36,
    seats: 4, spacing: 1.5, speed: 1.55, op: 2000, wind: 65, ground: false, pylonH: 46,
    color: '#2f7fd0', desc: 'Vierersessel. Bequem und schnell, schließt bei Sturm.',
  },
  gondel: {
    name: 'Gondelbahn', icon: '🚠', base: 110000, perTile: 2600, minLen: 8, maxLen: 52,
    seats: 8, spacing: 3, speed: 2.5, op: 4200, wind: 95, ground: false, pylonH: 64,
    color: '#d6453a', desc: 'Kabinenbahn für lange Strecken. Höchste Förderleistung, fährt fast immer.',
  },
};
function liftCapH(def) { return Math.round(def.seats * def.speed / def.spacing * 420 / 10) * 10; }

const BUILDINGS = {
  huette:    { name: 'Skihütte', cat: 'gastro', w: 2, h: 2, cost: 18000, maint: 120, cap: 8, spend: 14, stay: [20, 45], desc: 'Gemütliche Hütte mit Kaiserschmarrn. Gäste wärmen sich auf und essen.' },
  restaurant:{ name: 'Bergrestaurant', cat: 'gastro', w: 3, h: 3, cost: 65000, maint: 380, cap: 22, spend: 22, stay: [30, 60], desc: 'Großes Restaurant mit Sonnenterrasse.' },
  kiosk:     { name: 'Kiosk', cat: 'gastro', w: 1, h: 1, cost: 6000, maint: 40, cap: 3, spend: 6, stay: [5, 12], desc: 'Kleiner Stand für Tee und Würstchen.' },
  schirmbar: { name: 'Schirmbar', cat: 'gastro', w: 2, h: 2, cost: 30000, maint: 200, cap: 16, spend: 19, stay: [40, 90], apres: true, desc: 'Après-Ski! Ab dem Nachmittag wird gefeiert.' },
  parkplatz: { name: 'Parkplatz', cat: 'service', w: 3, h: 3, cost: 15000, maint: 50, valley: true, guests: 160, desc: 'Mehr Platz für Tagesgäste (+160 Gäste/Tag). Nur im Tal.' },
  hotel:     { name: 'Hotel', cat: 'service', w: 3, h: 3, cost: 180000, maint: 900, beds: 80, night: 95, desc: '80 Betten. Übernachtungsgäste bringen Geld und kommen jeden Tag.' },
  verleih:   { name: 'Skiverleih', cat: 'service', w: 2, h: 2, cost: 25000, maint: 150, valley: true, desc: 'Leihski für 25 €. Mehr Anfänger kommen.' },
  skischule: { name: 'Skischule', cat: 'service', w: 2, h: 2, cost: 22000, maint: 200, valley: true, desc: 'Kurse für 40 €. Anfänger lernen schneller und sind zufriedener.' },
  rettung:   { name: 'Pistenrettung', cat: 'technik', w: 2, h: 2, cost: 35000, maint: 250, desc: 'Hilft gestürzten Gästen und sprengt nach Neuschnee Lawinen ab.' },
  kanone:    { name: 'Schneekanone', cat: 'technik', w: 1, h: 1, cost: 8000, maint: 20, radius: 3, onPiste: true, desc: 'Beschneit nachts bei Frost die Pisten im Umkreis (150 €/Nacht).' },
  pistenraupe:{ name: 'Pistenraupen-Garage', cat: 'technik', w: 2, h: 2, cost: 60000, maint: 300, groom: 140, desc: 'Zwei Pistenraupen präparieren jede Nacht bis zu 140 Pistenkacheln.' },
  flutlicht: { name: 'Flutlicht', cat: 'technik', w: 1, h: 1, cost: 5000, maint: 15, radius: 3, onPiste: true, desc: 'Beleuchtet Pisten für Nachtskilauf bis 21 Uhr.' },
  funpark:   { name: 'Funpark', cat: 'service', w: 3, h: 3, cost: 40000, maint: 150, onPiste: true, desc: 'Schanzen und Rails. Lockt junge Profis an.' },
};

const TOOLS_PISTE = { cost: 120, tree: 60 };
const TREE_COST = 30;

const WEATHER = {
  sonne:  { name: 'Sonnig',     icon: '☀️', guests: 1.2 },
  wolken: { name: 'Bewölkt',    icon: '⛅', guests: 1.0 },
  schnee: { name: 'Schneefall', icon: '🌨️', guests: 0.85 },
  sturm:  { name: 'Sturm',      icon: '🌬️', guests: 0.45 },
  nebel:  { name: 'Nebel',      icon: '🌫️', guests: 0.75 },
  foehn:  { name: 'Föhn',       icon: '🌡️', guests: 0.95 },
};

const DIFF = [null,
  { name: 'Blau', long: 'Leicht', col: '#2f74e0', tint: [60, 120, 255] },
  { name: 'Rot', long: 'Mittel', col: '#e03a32', tint: [240, 60, 50] },
  { name: 'Schwarz', long: 'Schwer', col: '#1d1d24', tint: [20, 20, 30] },
];

const PISTE_NAMES = ['Gamsabfahrt', 'Edelweiß', 'Sonnenhang', 'Murmeltier', 'Adlerflug', 'Fuchsrinne', 'Kaiserweg',
  'Steinbock', 'Lärchenhang', 'Gipfelstürmer', 'Hasenpfad', 'Schneehase', 'Bärenfalle', 'Teufelsrinne', 'Panorama',
  'Talabfahrt', 'Almrausch', 'Enzian', 'Kristall', 'Wilde Hilde', 'Zirbenweg', 'Firnhang', 'Jägerpfad', 'Hexenkessel'];
const LIFT_NAMES = ['Sonnenjet', 'Gipfelbahn', 'Almexpress', 'Edelweißlift', 'Adlerbahn', 'Murmeltierlift', 'Panoramabahn',
  'Kristallbahn', 'Gamsjet', 'Talbahn', 'Zirbenlift', 'Steinbockbahn', 'Firnexpress', 'Bergblick'];
const HUT_NAMES = ['Almhütte', 'Gamsstüberl', 'Zirbenhütte', 'Enzianalm', 'Schneerose', 'Bergkristall', 'Murmelstube',
  'Kaiseralm', 'Hüttenzauber', 'Sonnenalm', 'Wolkenstube'];

const SKIER_COLORS = ['#e2543f', '#2f74e0', '#f2b134', '#2f9d6a', '#9b59d0', '#ff7aa8', '#18a0b8', '#f07c28', '#3b3b4a', '#c0392b'];

// Ziele im Karrieremodus
const GOALS = [
  { id: 'lift1', text: 'Baue deinen ersten Lift', reward: 5000, check: (G) => G.lifts.length >= 1 },
  { id: 'piste3', text: 'Lege 3 Pisten an', reward: 8000, check: (G) => G.pistes.length >= 3 },
  { id: 'huette', text: 'Eröffne eine Hütte oder ein Restaurant', reward: 6000, check: (G) => G.buildings.some((b) => BUILDINGS[b.type].cat === 'gastro') },
  { id: 'g200', text: '200 Gäste an einem Tag', reward: 12000, check: (G) => G.record >= 200 },
  { id: 'farben', text: 'Je eine blaue, rote und schwarze Piste', reward: 15000, check: (G) => [1, 2, 3].every((d) => G.pistes.some((p) => p.diff === d)) },
  { id: 'kanone', text: 'Stelle 5 Schneekanonen auf', reward: 10000, check: (G) => G.buildings.filter((b) => b.type === 'kanone').length >= 5 },
  { id: 'stern4', text: 'Erreiche 4 Sterne Bewertung', reward: 25000, check: (G) => G.reputation >= 0.8 },
  { id: 'gondel', text: 'Baue eine Gondelbahn', reward: 20000, check: (G) => G.lifts.some((l) => l.type === 'gondel') },
  { id: 'nacht', text: 'Biete Nachtskilauf an', reward: 15000, check: (G) => G.nightLifts > 0 },
  { id: 'g1000', text: '1.000 Gäste an einem Tag', reward: 50000, check: (G) => G.record >= 1000 },
  { id: 'hotel', text: 'Baue ein Hotel', reward: 30000, check: (G) => G.buildings.some((b) => b.type === 'hotel') },
  { id: 'km20', text: '20 km Pisten', reward: 40000, check: (G) => G.pistes.reduce((s, p) => s + p.center.length, 0) * TILE_M >= 20000 },
  { id: 'mio', text: '1 Million € auf dem Konto', reward: 0, check: (G) => G.money >= 1e6 },
];

const COMPLAINTS = {
  hard:   { icon: '😰', text: 'Pisten zu schwer', tip: 'Baue leichte (blaue) Pisten – flach oder quer zum Hang ziehen.' },
  hunger: { icon: '🍽️', text: 'Hunger', tip: 'Baue Hütten oder Kioske direkt neben den Pisten.' },
  queue:  { icon: '⏳', text: 'Lange Wartezeiten', tip: 'Baue weitere oder stärkere Lifte.' },
  bumpy:  { icon: '〰️', text: 'Buckelpisten', tip: 'Eine Pistenraupen-Garage präpariert nachts die Pisten.' },
  snow:   { icon: '🟫', text: 'Zu wenig Schnee', tip: 'Schneekanonen neben die Pisten stellen.' },
  price:  { icon: '💸', text: 'Zu teuer', tip: 'Senke den Preis der Tageskarte unter Finanzen.' },
  stuck:  { icon: '🆘', text: 'Kein Weg ins Tal', tip: 'Jede Piste sollte zu einem Lift oder ins Tal führen.' },
  cold:   { icon: '🥶', text: 'Kälte', tip: 'Hütten zum Aufwärmen helfen.' },
};
function topComplaints(T, n = 2) {
  const c = T.cmp || {};
  const total = Math.max(1, T.guests);
  return Object.keys(c).map((k) => [k, c[k] / total]).filter(([, v]) => v > 0.08).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function seasonDate(G, day = G.day) {
  return new Date(2026 + G.season - 1, 11, 1 + day * 4);
}
function fmtDate(d) { return d.getDate() + '. ' + MONTHS[d.getMonth()]; }
function holidayFactor(d) {
  const m = d.getMonth(), t = d.getDate();
  if ((m === 11 && t >= 22) || (m === 0 && t <= 6)) return 1.6;
  if (m === 1) return 1.3;
  if (m === 2 && t >= 22) return 1.15;
  return 1;
}
function holidayName(d) {
  const m = d.getMonth(), t = d.getDate();
  if ((m === 11 && t >= 22) || (m === 0 && t <= 6)) return 'Weihnachtsferien';
  if (m === 1) return 'Faschingsferien';
  if (m === 2 && t >= 22) return 'Osterferien';
  return '';
}
