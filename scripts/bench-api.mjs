// Offline benchmark of /api/airspace and /api/news: real handlers, simulated upstreams with fixed
// latency, simulated clock and a simulated CDN (keyed by URL, honouring s-maxage). Deterministic.
// Usage: [AIR_ZOOM=exact|bucket] [NO_CDN=1] node scripts/bench-api.mjs
import { quantizeCenter } from '../api/_lib/airGrid.js';

// the handlers' structured logs are counted, not printed
let logLines = 0;
console.log = console.warn = console.error = () => logLines++;

// Virtual clock = real time plus jumps between requests (CDN expiry); upstream waits are real timers.
const SCALE = 1; // real time: the handlers' own timers (timeouts, deadlines) must run on the same clock
const realNow = Date.now;
const r0 = realNow();
let offset = Date.parse('2026-12-20T12:00:00Z');
const now = () => offset + (realNow() - r0) * SCALE;
const setClock = (t) => {
  offset += t - now();
};
Date.now = now;
let seed = 42;
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

// Upstream mocks: ADS-B 250±60 ms, RSS 120–700 ms per feed, one feed always times out.
let upstreamCalls = 0;
const sleepSim = (ms) => new Promise((r) => setTimeout(r, ms / SCALE));
globalThis.fetch = async (url, opts = {}) => {
  upstreamCalls++;
  const u = String(url);
  if (/airplanes\.live|adsb\.lol|adsb\.fi/.test(u)) {
    await sleepSim(190 + rnd() * 120);
    const ac = Array.from({ length: 400 }, (_, i) => ({ hex: 'a' + i, flight: 'T' + i, lat: 48 + rnd(), lon: 10 + rnd(), alt_baro: 30000, gs: 420, track: 90 }));
    return new Response(JSON.stringify({ ac }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (/krebsonsecurity/.test(u)) {
    await sleepSim(opts.timeout || 5000);
    throw Object.assign(new Error('aborted'), { name: 'AbortError' });
  }
  await sleepSim(120 + rnd() * 580);
  const items = Array.from(
    { length: 15 },
    (_, i) =>
      `<item><title>Headline ${u.length}-${i} Ukraine</title><link>https://example.com/${u.length}/${i}</link><description>d</description><pubDate>${new Date(now() - i * 60000).toUTCString()}</pubDate></item>`
  ).join('');
  return new Response(`<?xml version="1.0"?><rss><channel>${items}</channel></rss>`, { status: 200 });
};

const cdn = new Map(); // url -> { fresh, staleUntil } (simulated ms), like Vercel's CDN
const header = (res, k) => Number(new RegExp(`${k}=(\\d+)`).exec(res.headers.get('cache-control') || '')?.[1] || 0);

const NO_CDN = !!process.env.NO_CDN; // origin latency only (every request reaches the function)

async function call(handler, url, stats) {
  const c = NO_CDN ? null : cdn.get(url);
  const t = now();
  if (c && c.fresh > t) {
    stats.cdn++;
    stats.lat.push(20);
    return;
  }
  if (c && c.staleUntil > t) {
    // stale-while-revalidate: the user gets the cached copy, the CDN refreshes in the background
    stats.cdnStale++;
    stats.lat.push(20);
    if (!c.revalidating) {
      c.revalidating = true;
      handler(new Request(url)).then((res) => store(url, res));
    }
    return;
  }
  const t0 = now();
  const before = upstreamCalls;
  const res = await handler(new Request(url));
  if (upstreamCalls === before) stats.memory++;
  else stats.miss++;
  stats.lat.push(now() - t0 + 20);
  store(url, res);
}

function store(url, res) {
  const s = header(res, 's-maxage');
  if (!s || !res.ok) return;
  cdn.set(url, { fresh: now() + s * 1000, staleUntil: now() + (s + header(res, 'stale-while-revalidate')) * 1000 });
}

const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const summary = (s, n) => ({
  requests: n,
  p50: Math.round(pct(s.lat, 0.5)),
  p95: Math.round(pct(s.lat, 0.95)),
  cdnHits: s.cdn,
  memoryHits: s.memory,
  upstreamMisses: s.miss,
  cdnStale: s.cdnStale,
  hitRatio: +((s.cdn + s.cdnStale + s.memory) / n).toFixed(2)
});

// 100 airspace requests: 10 users over Europe, each panning/zooming/polling, 30 s total.
async function benchAir(zoomParam) {
  const { default: air } = await import(`../api/airspace.js?${zoomParam}`);
  const users = Array.from({ length: 10 }, () => ({ lat: 42 + rnd() * 12, lon: -2 + rnd() * 24, z: 4.5 + rnd() * 4 }));
  const stats = { cdn: 0, cdnStale: 0, memory: 0, miss: 0, lat: [] };
  const start = now();
  for (let i = 0; i < 100; i++) {
    const u = users[i % 10];
    const r = rnd();
    const w = (360 / 2 ** u.z) * 2.8; // ~viewport width in degrees at 1440 px
    if (r < 0.45) {
      u.lon += (rnd() - 0.5) * w * 0.6;
      u.lat += (rnd() - 0.5) * w * 0.3;
    } // pan
    else if (r < 0.65) u.z = Math.max(3, Math.min(11, u.z + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd()))); // zoom
    // else: plain poll of the same view
    const q = quantizeCenter(u.lat, u.lon, u.z);
    const z = zoomParam === 'bucket' ? q.zoomBucket : u.z.toFixed(1);
    setClock(start + i * 300);
    await call(air, `https://x.test/api/airspace?lat=${q.lat}&lon=${q.lon}&zoom=${z}`, stats);
  }
  return summary(stats, 100);
}

async function benchNews() {
  const { default: news } = await import('../api/news.js');
  const stats = { cdn: 0, cdnStale: 0, memory: 0, miss: 0, lat: [] };
  const start = now();
  for (let i = 0; i < 60; i++) {
    setClock(start + i * 10_000); // one request every 10 s for 10 minutes
    await call(news, 'https://x.test/api/news', stats);
  }
  return summary(stats, 60);
}

const out = { airspace: await benchAir(process.env.AIR_ZOOM || 'exact'), news: await benchNews() };
out.logLines = logLines;
process.stdout.write(`${JSON.stringify(out)}\n`);
