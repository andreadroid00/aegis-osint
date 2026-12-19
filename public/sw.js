// Service worker. No hand-maintained cache version for app code: JS/CSS are content-hashed by Vite
// (cache-first is safe), HTML is network-first so a new deploy is picked up on the next load.
const SHELL = 'aegis-shell-v5';
const ASSETS = 'aegis-assets-v5';
const API = 'aegis-api-v5';
const KEEP = [SHELL, ASSETS, API];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req, cacheName, timeoutMs = 6000) {
  const cache = await caches.open(cacheName);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw new Error('offline');
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') return e.respondWith(networkFirst(req, SHELL).catch(() => caches.match('/index.html')));
  if (url.pathname.startsWith('/assets/')) return e.respondWith(cacheFirst(req, ASSETS));
  if (url.pathname.startsWith('/api/')) return e.respondWith(networkFirst(req, API, 8000));
  if (/\.(png|svg|webmanifest|ico)$/.test(url.pathname)) return e.respondWith(networkFirst(req, SHELL));
});
