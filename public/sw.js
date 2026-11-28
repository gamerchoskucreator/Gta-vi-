const CACHE_NAME = 'meridian-cache-v2';
const PRECACHE_URLS = ['/', '/index.html', '/icon.svg', '/manifest.webmanifest'];
const OPTIONAL_MEDIA_URLS = ['/assets/meridian-intro.mp4', '/assets/intro.mp4'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(PRECACHE_URLS).catch(() => {});
      for (const mediaUrl of OPTIONAL_MEDIA_URLS) {
        try {
          const res = await fetch(mediaUrl);
          if (res.ok) await cache.put(mediaUrl, res);
        } catch {
          // Optional bundled intro video may be provided via local IndexedDB import
        }
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
