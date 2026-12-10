/* FORMA ARCHITECTS Service Worker */
const CACHE_VERSION = 'forma-v1.0.0';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const MEDIA_CACHE = `${CACHE_VERSION}-media`;

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/base.css',
  './css/components.css',
  './css/motion.css',
  './js/data.js',
  './js/floorplans.js',
  './js/motion.js',
  './js/lightbox.js',
  './js/brief.js',
  './js/app.js',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(
        SHELL_ASSETS.map((url) =>
          fetch(url, { cache: 'no-cache' }).then((res) => {
            if (res && res.ok) {
              return cache.put(url, res);
            }
            return null;
          }).catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== MEDIA_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

function isCacheableResponse(res) {
  if (!res) return false;
  if (res.type === 'opaque') return true;
  return res.ok && res.status === 200;
}

function isMediaOrFont(request, url) {
  const dest = request.destination;
  if (dest === 'image' || dest === 'font') return true;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return true;
  return /\.(?:png|jpe?g|webp|avif|svg|woff2?|ttf|otf)(?:\?.*)?$/i.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const sameOrigin = url.origin === self.location.origin;

  // Stale-while-revalidate for images and fonts
  if (isMediaOrFont(request, url)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then((cache) =>
        caches.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((res) => {
              if (isCacheableResponse(res)) {
                cache.put(request, res.clone());
              }
              return res;
            })
            .catch(() => cached || Response.error());

          return cached || networkPromise;
        })
      )
    );
    return;
  }

  // Cache-first for local shell assets
  if (sameOrigin) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((res) => {
              if (res && res.ok && res.status === 200) {
                cache.put(request, res.clone());
              }
              return res;
            })
            .catch(() => (request.mode === 'navigate' ? cache.match('./index.html') : Response.error()));
        })
      )
    );
  }
});
