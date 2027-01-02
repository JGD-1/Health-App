/* Offline cache for +❤️ (strong/). Bump CACHE when files change so phones pick up the new version. */
const CACHE = 'stronger-v1.4.1';
const FILES = ['./', 'index.html', 'styles.css', 'exercises.js', 'anim.js', 'rules.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
// Only our own old caches: the other apps on this address keep theirs.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('stronger-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first, cache as fallback (works offline).
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })
      .catch(() => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((r) => r || c.match('index.html'))))
  );
});
