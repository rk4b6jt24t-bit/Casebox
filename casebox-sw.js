/* CaseBox Service Worker — v1
   Strategy: stale-while-revalidate for the app shell.
   The data (DICOM + JSON in OneDrive) is never touched by this SW —
   it goes through the File System Access API, not fetch(). */

const CACHE = 'casebox-v1';
const SHELL = [
  './CaseBox.html',
  './casebox-manifest.json',
  './casebox-icon.svg',
  './casebox-sw.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isShell = SHELL.some(s => url.pathname.endsWith(s.replace('./', '/')));
  if (!isShell) return;

  /* Stale-while-revalidate: serve cached immediately, update in background */
  event.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(event.request).then(cached => {
        const networkFetch = fetch(event.request)
          .then(response => {
            if (response && response.ok) cache.put(event.request, response.clone());
            return response;
          })
          .catch(() => cached);          /* offline: fall back to cache */
        return cached || networkFetch;   /* serve cache instantly if available */
      })
    )
  );
});
