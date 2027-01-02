// Service Worker: Offline-Spielen. Bei neuer Version CACHE erhöhen.
const CACHE = 'pistengaudi-3.40.0';
// Musik bleibt über Versionen hinweg im eigenen Cache (wird nur bei Bedarf geladen, nicht beim Installieren)
const AUDIO = 'pistengaudi-audio';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css', './js/vendor/three.min.js',
  './js/util.js', './js/data.js', './js/maps.js', './js/formen.js', './js/fassaden.js', './js/fassaden2.js', './js/fassaden3.js', './js/fassaden4.js', './js/fassaden5.js', './js/terrain.js', './js/world.js', './js/nav.js', './js/sim.js', './js/models.js', './js/fridingen.js', './js/muehlheim.js', './js/anlagen.js', './js/beuron.js',
  './js/fx.js', './js/scene.js', './js/fels.js', './js/strassen.js', './js/boden.js', './js/kleines.js', './js/autos.js', './js/gaerten.js', './js/gaerten2.js', './js/gaerten3.js', './js/sportplatz.js', './js/shader.js', './js/sparen.js', './js/show.js', './js/xmas.js', './js/sound.js', './js/input.js', './js/icons.js', './js/ui.js', './js/photo.js', './js/ride.js', './js/fahrzeuge.js', './js/fahren.js', './js/laufen.js', './js/wagen.js', './js/raupe.js', './js/passanten.js', './js/verkehr.js', './js/schilder.js', './js/savefile.js', './js/tutorial.js', './js/news.js', './js/cloud.js', './js/track.js', './js/bench.js', './js/demo.js', './js/admin.js', './js/land.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './img/schorsch.svg',
];

self.addEventListener('install', (e) => {
  // einzeln laden: eine Weiterleitung zur Anmeldung (abgelaufene Sitzung) darf nicht als Spielseite im Cache landen
  // Neue Version sofort aktivieren, ohne auf die alte Seite zu warten: ältere App-Versionen (bis 2.20) haben
  // eine wartende Version auf iOS nie zuverlässig aktiviert. Die Seite lädt danach selbst neu (Startbildschirm)
  // bzw. bietet das Neuladen an (laufendes Spiel, vorher gespeichert).
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => fetch(f, { cache: 'reload', credentials: 'same-origin' })
    .then((r) => (r.ok && !r.redirected ? c.put(f, r) : null)).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== AUDIO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

// Cache zuerst (Abfragen wie ?v=… werden ignoriert), sonst Netz; Karten echter Gebiete (data/maps) landen beim ersten Laden im Cache
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Anmeldung, Server-API und Health-Check nie aus dem Cache
  if (/^\/(api|auth|login|logout|health)(\/|$)/.test(url.pathname)) return;
  // Teilabfragen (Range) nicht anfassen: der Cache kann nur ganze Antworten speichern
  if (req.headers.has('range')) return;
  const audio = url.pathname.startsWith('/audio/');
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      // Weiterleitungen (z. B. zur Anmeldung) nicht als Spielseite merken
      if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(audio ? AUDIO : CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
