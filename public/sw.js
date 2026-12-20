// Service worker. No hand-maintained cache version for app code: JS/CSS are content-hashed by Vite
// (cache-first is safe), HTML is network-first so a new deploy is picked up on the next load.
const SHELL = 'aegis-shell-v6';
const ASSETS = 'aegis-assets-v5';
const API = 'aegis-api-v5';
const KEEP = [SHELL, ASSETS, API];
// One app shell for every navigation: `?v=` links, `?nointro`, `#c=` all load the same index.html.
const SHELL_KEY = '/';

const sameOriginAssets = (urls) => [...new Set(urls)].filter((u) => typeof u === 'string' && new URL(u, self.location.origin).origin === self.location.origin && /^\/assets\//.test(new URL(u, self.location.origin).pathname));

/** Precache the shell AND the hashed files it references, so a link opened offline for the first time still boots. */
async function precacheShell() {
  const res = await fetch(SHELL_KEY, { cache: 'no-cache' });
  if (!res.ok) return;
  const text = await res.clone().text();
  await (await caches.open(SHELL)).put(SHELL_KEY, res);
  const refs = [...text.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await cacheAssets(refs);
}

async function cacheAssets(urls) {
  const cache = await caches.open(ASSETS);
  for (const u of sameOriginAssets(urls)) {
    if (await cache.match(u, { ignoreVary: true })) continue;
    try {
      const r = await fetch(u);
      if (r.ok) await cache.put(u, r);
    } catch {
      /* offline right now: next visit */
    }
  }
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(precacheShell().catch(() => {}));
});

// The page lists the lazy chunks and fonts it loaded before this worker controlled it (first visit).
self.addEventListener('message', (e) => {
  if (e.data?.type === 'aegis-precache' && Array.isArray(e.data.urls)) e.waitUntil(cacheAssets(e.data.urls.slice(0, 200)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Copies a response adding the time it was stored, so a later offline answer can say how old it is. */
async function stamped(res) {
  const h = new Headers(res.headers);
  h.set('x-aegis-cached-at', String(Date.now()));
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: h });
}

/** Tells open pages that data came from the cache instead of the network. */
async function notifyStale(path, cachedAt) {
  const list = await self.clients.matchAll({ type: 'window' });
  for (const c of list) c.postMessage({ type: 'aegis-stale', path, cachedAt });
}

async function notifyFresh() {
  const list = await self.clients.matchAll({ type: 'window' });
  for (const c of list) c.postMessage({ type: 'aegis-fresh' });
}

async function networkFirst(req, cacheName, { timeoutMs = 6000, key = req, stampIt = false, onStale, onFresh } = {}) {
  const cache = await caches.open(cacheName);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) cache.put(key, stampIt ? await stamped(res.clone()) : res.clone());
    onFresh?.();
    return res;
  } catch {
    const hit = await cache.match(key, { ignoreVary: true });
    if (hit) {
      onStale?.(hit);
      return hit;
    }
    throw new Error('offline');
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreVary: true }); // crossorigin requests carry Origin; the precached copy does not
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate')
    return e.respondWith(
      networkFirst(req, SHELL, { key: SHELL_KEY }).catch(() => caches.match(SHELL_KEY).then((r) => r || caches.match(req, { ignoreSearch: true })).then((r) => r || Response.error()))
    );
  if (url.pathname.startsWith('/assets/')) return e.respondWith(cacheFirst(req, ASSETS));
  if (url.pathname.startsWith('/api/'))
    return e.respondWith(
      networkFirst(req, API, {
        timeoutMs: 8000,
        stampIt: true,
        onFresh: () => e.waitUntil(notifyFresh()),
        onStale: (hit) => e.waitUntil(notifyStale(url.pathname, Number(hit.headers.get('x-aegis-cached-at')) || null))
      })
    );
  if (/\.(png|svg|webmanifest|ico)$/.test(url.pathname)) return e.respondWith(networkFirst(req, SHELL));
});
