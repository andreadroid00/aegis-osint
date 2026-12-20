import { ok, fail, clampNum } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';
import { createCache } from './_lib/cache.js';
import { quantizeCenter, distNmForZoom } from './_lib/airGrid.js';
import { guarded, canCall } from './_lib/backoff.js';
import { logger } from './_lib/log.js';

export const config = { runtime: 'edge' };

const sectorCache = createCache(200);
// Matches the client's 5 s poll: one upstream call per sector per 5 s however many users look at it.
const CACHE_TTL_MS = 5000;
const LIVE_CACHE = 's-maxage=5, stale-while-revalidate=10';
const log = logger('airspace');

const PROVIDERS = [
  { name: 'AIRPLANES.LIVE', point: (la, lo, d) => `https://api.airplanes.live/v2/point/${la}/${lo}/${d}`, trace: (h) => `https://api.airplanes.live/v2/trace/${h}` },
  { name: 'ADSB.LOL', point: (la, lo, d) => `https://api.adsb.lol/v2/point/${la}/${lo}/${d}`, trace: (h) => `https://api.adsb.lol/v2/trace/${h}` },
  { name: 'ADSB.FI', point: (la, lo, d) => `https://opendata.adsb.fi/api/v2/lat/${la}/lon/${lo}/dist/${d}` }
];

// Only the fields the client needs (smaller payload, no upstream surprises).
function slim(a) {
  return {
    hex: a.hex,
    flight: a.flight,
    r: a.r,
    t: a.t,
    desc: a.desc,
    lat: a.lat,
    lon: a.lon,
    alt_baro: a.alt_baro,
    gs: a.gs,
    track: a.track,
    squawk: a.squawk,
    dbFlags: a.dbFlags
  };
}

// Providers in order; one in cooldown (429/5xx/timeout, exponential) is skipped without a request.
async function tryProviders(build) {
  let lastErr = null;
  for (const p of PROVIDERS) {
    const url = build(p);
    if (!url || !canCall(p.name)) continue;
    try {
      const data = await guarded(p.name, () => fetchJson(url, { timeout: 4500 }), log);
      return { provider: p.name, data };
    } catch (e) {
      lastErr = e;
    }
  }
  return { provider: null, data: null, error: lastErr };
}

export default async function handler(request) {
  const url = new URL(request.url);
  const hexParam = url.searchParams.get('hex');

  if (hexParam !== null) {
    const hex = hexParam
      .trim()
      .toLowerCase()
      .replace(/[^0-9a-f]/g, '')
      .slice(0, 6);
    if (!hex) return fail(400, 'INVALID_HEX');
    const r = await tryProviders((p) => p.trace?.(hex));
    const raw = Array.isArray(r.data?.trace) ? r.data.trace : [];
    // trace v2 point: [secondsOffset, lat, lon, alt, gs, track, ...]
    const trail = raw
      .map((pt) => (Array.isArray(pt) && pt.length >= 3 ? [Number(pt[2]), Number(pt[1])] : null))
      .filter((pt) => pt && Number.isFinite(pt[0]) && Number.isFinite(pt[1]));
    return ok({ hex, trail }, { source: r.provider || 'NONE', cache: 's-maxage=30, stale-while-revalidate=60' });
  }

  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const zoom = clampNum(url.searchParams.get('zoom'), 0, 22, 6);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 540) return fail(400, 'INVALID_COORDS');

  const q = quantizeCenter(lat, lon, zoom);
  const dist = distNmForZoom(zoom);
  const key = `${q.lat}_${q.lon}_${dist}`;
  const hit = sectorCache.get(key, CACHE_TTL_MS);
  if (hit) return ok(hit, { source: hit.provider, cache: LIVE_CACHE });

  const r = await tryProviders((p) => p.point(q.lat.toFixed(2), q.lon.toFixed(2), dist));
  const list = r.data && (Array.isArray(r.data.ac) ? r.data.ac : Array.isArray(r.data.aircraft) ? r.data.aircraft : null);
  if (!list) {
    const stale = sectorCache.getStale(key);
    log('all_providers_failed', { sector: key, stale: !!stale });
    if (stale) return ok({ ...stale, stale: true }, { source: stale.provider, cache: 's-maxage=3' });
    return fail(502, 'ALL_ADSB_PROVIDERS_UNAVAILABLE', 'Nessun provider ADS-B raggiungibile.', { headers: { 'Retry-After': '10' } });
  }
  const payload = { provider: r.provider, center: { lat: q.lat, lon: q.lon, distNm: dist }, ac: list.filter((a) => Number.isFinite(Number(a.lat))).map(slim) };
  sectorCache.set(key, payload);
  return ok(payload, { source: r.provider, cache: LIVE_CACHE });
}
