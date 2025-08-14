const VERSION = 'ft-v6';
const APP_SHELL = [
  '/',
  '/manifest.json',
  '/logo.png',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.match(/\.(?:png|jpg|jpeg|gif|webp)$/)) {
    e.respondWith(
      caches.open('img-cache').then(async cache => {
        const res = await cache.match(e.request);
        if (res) return res;
        const fetched = await fetch(e.request);
        cache.put(e.request, fetched.clone());
        return fetched;
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request))
  );
});
