const CACHE_NAME = 'dar-companion-b2d4359c';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
];
// Replaced automatically at build time with hashed ./assets/* files
const EXTRA_ASSETS = ["./assets/index-C3Dmv9Lh.css","./assets/index-C3zT3rAU.js"];

self.addEventListener('install', (event) => {
  const toCache = Array.from(new Set([...CORE_ASSETS, ...EXTRA_ASSETS]));
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          toCache.map((asset) =>
            cache.add(new Request(asset, { cache: 'reload' })).catch(() => undefined),
          ),
        ),
      )
      .then(() => {
        // On brand-new install (no existing controller), activate immediately;
        // on updates, wait cleanly until the user confirms "Download & Update Now"
        if (!self.registration.active) {
          return self.skipWaiting();
        }
        return undefined;
      }),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache version.json so update checks always read fresh server state (fails silently offline)
  if (url.pathname.endsWith('/version.json')) return;

  // Never hijack downloadable offline packages (.zip / .html downloads)
  if (url.pathname.includes('/downloads/') || url.pathname.endsWith('.zip')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    }),
  );
});
