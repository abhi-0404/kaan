// Offline support without stale deploys:
// - page navigations: network first, cached shell only when offline
// - /assets/* (content-hashed, immutable): cache first
// - everything else (including /api): straight to the network
const CACHE = 'kaan-v4';
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg'];

// Precache the shell and every built asset it links (JS, CSS); the worker chunk is cached on first use.
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL);
    const html = await (await c.match('/')).text();
    const assets = [...html.matchAll(/\/assets\/[^"']+/g)].map((m) => m[0]);
    await c.addAll([...new Set(assets)]).catch(() => undefined);
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 3000));
    e.respondWith(
      Promise.race([fetch(req), timeout])
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/', copy)); }
          return res;
        })
        .catch(() => caches.match('/').then((hit) => hit || Response.error())),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || SHELL.includes(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
