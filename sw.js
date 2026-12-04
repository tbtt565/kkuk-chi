// Offline: conference Wi-Fi is famously bad. App files and programme data are served from cache
// first and refreshed in the background. Nothing personal is ever stored here (that is localStorage).
const CACHE = 'kkuk-chi-v2';
const SHELL = [
  './', './index.html', './app.css', './manifest.webmanifest',
  './js/main.js', './js/util.js', './js/search.js', './js/ai.js', './js/share.js', './js/ics.js',
  './js/store.js', './js/data.js', './js/slim.js', './js/kkuki.js', './js/card.js', './js/guard.js', './js/comfort.js', './js/insight.js', './vendor/qrcode.js',
  './fonts/space-grotesk-latin-500-normal.woff2', './fonts/space-grotesk-latin-700-normal.woff2',
  './icons/icon-192.png', './data/chi2026.json',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'kkuk-chi-live').map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // live feed: always network
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request)
        .then((r) => {
          if (r.ok) c.put(e.request, r.clone());
          return r;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
