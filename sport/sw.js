/* Offline cache for the Training app. Bump CACHE when files change so phones pick up the new version. */
const CACHE = 'training-v5.4.0';
const FILES = ["./","index.html","styles.css","i18n.js","exercises.js","engine.js","runplan.js","run.js","anim.js","app.js","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png"];
const IMAGES = []; // photos replaced by anim.js (v3.2); img/ kept in the repo for now

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).then(() => c.addAll(IMAGES).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('training-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Photos: cache first (they never change). App files: network first, cache as fallback (works offline).
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/img/')) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })));
    return;
  }
  e.respondWith(
    fetch(e.request).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
