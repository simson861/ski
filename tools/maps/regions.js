// Orte mit genauem Gelände ([Breite, Länge, Halbmesser in m], siehe refreshRocks): Kloster und Ort Beuron, Forsthaus an der
// Holzbrücke, Jägerhaus, Ziegelhütte, Burg Wildenstein, Ruine Kallenberg, Maria Trost
// Altstädte mit Pflaster (Fridingen, Mühlheim; Mitte und Umkreis in m): nur dort liest boden.js rötliche Flächen als Pflaster
const PFLASTER = [[48.02034, 8.93255, 175], [48.02404, 8.88951, 125]];
// Städte, in denen jedes Rasterfeld mit einem Haus (und ein Ring darum) die amtliche Höhe bekommt: Das 50-m-Raster lag dort bis zu 15 m daneben
const STADT_FEIN = [[48.0217, 8.9306, 1300], [48.0290, 8.8870, 1500]];
const ORTE_FEIN = [[48.0503, 8.9707, 290], [48.0538, 8.9654, 90], [48.0303, 8.9634, 120], [48.0120, 8.9390, 120], [48.0552, 9.0008, 140], [48.0091, 8.9486, 90], [48.0559, 8.9677, 90]];

// Echte Gebiete: Mittelpunkt (WGS84), Kantenlänge der Spielwelt in m, Hauptort (Zubringer), Blickrichtung
module.exports = [
  { id: 'ischgl', name: 'Ischgl', sub: 'Silvretta Arena · Paznaun', lat: 46.982, lon: 10.305, world: 12800, town: { name: 'Ischgl', lat: 47.0127, lon: 10.2916 } },
  // alte Arlberg-Karte ohne Lech und Zürs: nur noch für bestehende Spielstände (nicht in der Gebietsauswahl)
  { id: 'arlberg', hidden: true, name: 'Arlberg', sub: 'St. Anton · St. Christoph · Stuben', lat: 47.142, lon: 10.225, world: 12800, town: { name: 'St. Anton am Arlberg', lat: 47.1297, lon: 10.2685 } },
  // Ski Arlberg komplett: größerer Ausschnitt (14,4 km), damit Zürs und Lech mit Oberlech und Zug hineinpassen
  { id: 'skiarlberg', name: 'Ski Arlberg', sub: 'St. Anton · St. Christoph · Stuben · Zürs · Lech', lat: 47.168, lon: 10.192, world: 14400, town: { name: 'St. Anton am Arlberg', lat: 47.1297, lon: 10.2685 } },
  // Sellaronda: Runde um den Sellastock über vier Pässe (Grödner Joch, Campolongo, Pordoi, Sellajoch), im Süden die
  // Marmolata mit Gletscherbahn ab Malga Ciapela, dazu das Fassatal (Col Rodella, Ciampac, Buffaure, Catinaccio), Gröden
  // mit Seceda und Col Raiser und im Westen die Seiser Alm – deshalb 26 km (Raster rund 100 m)
  { id: 'sellaronda', name: 'Sellaronda & Dolomiten', sub: 'Gröden · Seiser Alm · Alta Badia · Arabba · Fassatal · Marmolata', lat: 46.5025, lon: 11.7575, world: 26000, cliffMax: 220, rockTint: 1.7, town: { name: 'Wolkenstein in Gröden', lat: 46.5556, lon: 11.7580 },
    names: { 'Kanzenei': 'Canazei', 'Campitello di Fassa - Ciampedel': 'Campitello' } },
  { id: 'soelden', name: 'Sölden', sub: 'Ötztal · Gaislachkogl · Giggijoch · Gletscher', lat: 46.953, lon: 10.982, world: 12800, town: { name: 'Sölden', lat: 46.9655, lon: 11.0076 } },
  { id: 'sonnenkopf', name: 'Sonnenkopf', sub: 'Klösterle · Klostertal', lat: 47.118, lon: 10.068, world: 9600, town: { name: 'Klösterle', lat: 47.1305, lon: 10.0597 } },
  { id: 'montafon', name: 'Silvretta Montafon', sub: 'Schruns · St. Gallenkirch · Gaschurn', lat: 47.037, lon: 9.975, world: 12800, town: { name: 'Schruns', lat: 47.0797, lon: 9.9192 } },
  // Feldberg im Schwarzwald: höchster Berg Deutschlands außerhalb der Alpen (1.493 m), Liftverbund mit Seebuck,
  // Grafenmatt, Fahl und Todtnauberg; Hauptort Feldberg-Ort auf rund 1.230 m an der Passhöhe
  { id: 'feldberg', name: 'Feldberg', sub: 'Schwarzwald · Seebuck · Fahl · Todtnauberg', lat: 47.852, lon: 8.000, world: 9600, cliffMax: 40, town: { name: 'Feldberg-Ort', lat: 47.8586, lon: 8.0357 } },
  // alte Karte: nur noch für bestehende Spielstände (nicht in der Gebietsauswahl)
  { id: 'fridingen', fein: ORTE_FEIN, feinStadt: STADT_FEIN, pflaster: PFLASTER, lod2: ['493_5318', '495_5316', '495_5318', '495_5320', '497_5318', '497_5320', '497_5322', '499_5322'], dgm: ['491_5320', '491_5322', '493_5318', '493_5320', '493_5322', '495_5318', '495_5320', '495_5322', '497_5318', '497_5320', '497_5322', '499_5320', '499_5322'], hidden: true, name: 'Fridingen an der Donau', sub: 'Oberes Donautal bis Beuron', lat: 48.035, lon: 8.950, world: 9600, rockTint: 2.1, town: { name: 'Fridingen an der Donau', lat: 48.0217, lon: 8.9306 } },
  // Skiarena Donautal: Fridingen, Mühlheim an der Donau und Neuhausen ob Eck. Im Jahr 2040 bringt eine kleine Eiszeit
  // wieder Schnee auf die Schwäbische Alb – kälter als heute, aber weniger Schnee als in den Alpen (siehe climate()).
  { id: 'donautal', fein: ORTE_FEIN, feinStadt: STADT_FEIN, pflaster: PFLASTER, lod2: ['489_5318', '491_5316', '491_5318', '491_5320', '493_5318', '495_5316', '495_5318', '495_5320', '497_5318', '497_5320', '497_5322', '499_5322'], dgm: ['489_5322', '489_5316', '489_5318', '489_5320', '491_5318', '491_5320', '491_5322', '493_5318', '493_5320', '493_5322', '495_5316', '495_5318', '495_5320', '495_5322', '497_5318', '497_5320', '497_5322', '499_5320', '499_5322'], name: 'Skiarena Donautal', sub: 'Fridingen · Mühlheim · Neuhausen ob Eck · Winter 2040', lat: 48.015, lon: 8.930, world: 12800, town: { name: 'Fridingen an der Donau', lat: 48.0217, lon: 8.9306 },
    // Kalkfelsen des Durchbruchstals (Stiegelesfels, …): Felswände aus OSM als senkrechte Wände, heller Jurakalk
    cliffs: true, rockTint: 2.1,
    climate: { dt: -4, snow: 0.85, year: 2040, note: '❄️ Winter 2040: Eine kleine Eiszeit bringt wieder Schnee ins Donautal – kälter als früher, aber deutlich weniger Schnee als in den Alpen. Schneekanonen helfen.' } },
];
