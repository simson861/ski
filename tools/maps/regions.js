// Echte Gebiete: Mittelpunkt (WGS84), Kantenlänge der Spielwelt in m, Hauptort (Zubringer), Blickrichtung
module.exports = [
  { id: 'ischgl', name: 'Ischgl', sub: 'Silvretta Arena · Paznaun', lat: 46.982, lon: 10.305, world: 12800, town: { name: 'Ischgl', lat: 47.0127, lon: 10.2916 } },
  { id: 'arlberg', name: 'Arlberg', sub: 'St. Anton · St. Christoph · Stuben', lat: 47.142, lon: 10.225, world: 12800, town: { name: 'St. Anton am Arlberg', lat: 47.1297, lon: 10.2685 } },
  { id: 'sonnenkopf', name: 'Sonnenkopf', sub: 'Klösterle · Klostertal', lat: 47.118, lon: 10.068, world: 9600, town: { name: 'Klösterle', lat: 47.1305, lon: 10.0597 } },
  { id: 'montafon', name: 'Silvretta Montafon', sub: 'Schruns · St. Gallenkirch · Gaschurn', lat: 47.037, lon: 9.975, world: 12800, town: { name: 'Schruns', lat: 47.0797, lon: 9.9192 } },
  // alte Karte: nur noch für bestehende Spielstände (nicht in der Gebietsauswahl)
  { id: 'fridingen', hidden: true, name: 'Fridingen an der Donau', sub: 'Oberes Donautal bis Beuron', lat: 48.035, lon: 8.950, world: 9600, town: { name: 'Fridingen an der Donau', lat: 48.0217, lon: 8.9306 } },
  // Skiarena Donautal: Fridingen, Mühlheim an der Donau und Neuhausen ob Eck. Im Jahr 2040 bringt eine kleine Eiszeit
  // wieder Schnee auf die Schwäbische Alb – kälter als heute, aber weniger Schnee als in den Alpen (siehe climate()).
  { id: 'donautal', name: 'Skiarena Donautal', sub: 'Fridingen · Mühlheim · Neuhausen ob Eck · Winter 2040', lat: 48.015, lon: 8.930, world: 12800, town: { name: 'Fridingen an der Donau', lat: 48.0217, lon: 8.9306 },
    climate: { dt: -4, snow: 0.85, year: 2040, note: '❄️ Winter 2040: Eine kleine Eiszeit bringt wieder Schnee ins Donautal – kälter als früher, aber deutlich weniger Schnee als in den Alpen. Schneekanonen helfen.' } },
];
