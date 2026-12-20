import { ok, fail, isSameOrigin } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';
import { createCache } from './_lib/cache.js';
import { parseKp, parseFlare, parseAurora, kpScale, impactNote } from './_lib/spaceweather.js';
import { guarded } from './_lib/backoff.js';
import { logger } from './_lib/log.js';

const log = logger('spaceweather');

export const config = { runtime: 'edge' };
const cache = createCache(2);
const BASE = 'https://services.swpc.noaa.gov';

export default async function handler(request) {
  if (!isSameOrigin(request)) return fail(403, 'FORBIDDEN_ORIGIN');
  const hit = cache.get('v', 5 * 60_000);
  if (hit) return ok(hit, { source: 'NOAA_SWPC_CACHE', cache: 's-maxage=300, stale-while-revalidate=900' });
  const [kp, flare, aurora] = await Promise.allSettled([
    guarded('swpc', () => fetchJson(`${BASE}/products/noaa-planetary-k-index.json`, { timeout: 6000 }), log),
    fetchJson(`${BASE}/json/goes/primary/xray-flares-latest.json`, { timeout: 6000 }),
    fetchJson(`${BASE}/json/ovation_aurora_latest.json`, { timeout: 8000 })
  ]);
  if (kp.status !== 'fulfilled') {
    const stale = cache.getStale('v');
    return stale ? ok({ ...stale, stale: true }, { source: 'NOAA_SWPC_STALE', cache: 's-maxage=60' }) : fail(502, 'SWPC_UNAVAILABLE', 'NOAA SWPC non raggiungibile');
  }
  const k = parseKp(kp.value);
  const f = flare.status === 'fulfilled' ? parseFlare(flare.value) : null;
  const g = kpScale(k.current ?? 0);
  const value = {
    kp: k,
    gScale: g,
    flare: f,
    aurora: aurora.status === 'fulfilled' ? parseAurora(aurora.value) : { points: [], observed: null, forecast: null },
    impact: impactNote(g, f?.current),
    attribution: 'NOAA Space Weather Prediction Center'
  };
  cache.set('v', value);
  return ok(value, { source: 'NOAA_SWPC', cache: 's-maxage=300, stale-while-revalidate=900' });
}
