const CACHE_NAME = "lemboor-ee7d507addbdb13f";
const ASSETS = [
  './',
  './index.html',
  './css/style.min.css',
  './js/app.min.js',
  './fonts/inter.woff2',
  './manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));

});

self.addEventListener('message', e => {
  if (e.data === 'activate') e.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k.startsWith('lemboor-') && k !== CACHE_NAME).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { cacheName: CACHE_NAME, ignoreSearch: true }).then(r => r || fetch(e.request))
  );
});
