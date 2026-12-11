// Service worker: guarda la app para que funcione sin internet.
// Cambie VERSION si agrega o quita archivos de la lista CORE.
const VERSION = 'aula-v1.0.0';
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/main.js', './js/store.js', './js/i18n.js', './js/time.js', './js/sound.js', './js/sheet.js',
  './js/ui.js', './js/icons.js', './js/windows.js', './js/calendar.js', './js/admin.js', './js/scale.js', './js/tools/index.js',
  './js/tools/random.js', './js/tools/class.js', './js/tools/time.js', './js/tools/quiz.js', './js/tools/web.js', './js/tools/calendar.js',
  './js/vendor/fflate.js',
  './data/calendario_2027.json', './data/preguntas_ejemplo.json',
  './img/logo-marca.svg', './img/favicon.svg', './img/icon-192.png', './img/icon-512.png',
  './fonts/montserrat-latin-700-normal.woff2', './fonts/montserrat-latin-800-normal.woff2',
  './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-500-normal.woff2',
  './fonts/inter-latin-600-normal.woff2', './fonts/inter-latin-700-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Red primero (así los paneles reciben los cambios al instante); sin conexión, usa la copia guardada.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.searchParams.has('hora')) return; // la consulta de hora siempre va a la red
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html')))
  );
});
