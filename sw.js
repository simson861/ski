// Service Worker: Offline-Spielen. Bei neuer Version CACHE erhöhen.
const CACHE = 'gipfelglueck-2.13.0';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css', './js/vendor/three.min.js',
  './js/util.js', './js/data.js', './js/maps.js', './js/terrain.js', './js/world.js', './js/nav.js', './js/sim.js', './js/models.js',
  './js/scene.js', './js/sound.js', './js/input.js', './js/icons.js', './js/ui.js', './js/photo.js', './js/savefile.js', './js/tutorial.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

// Cache zuerst (Abfragen wie ?v=… werden ignoriert), sonst Netz; Karten echter Gebiete (data/maps) landen beim ersten Laden im Cache
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
