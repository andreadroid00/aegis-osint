import { ok, fail } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';
import { createCache } from './_lib/cache.js';
import { guarded } from './_lib/backoff.js';
import { logger } from './_lib/log.js';

export const config = { runtime: 'edge' };
const cache = createCache(1);
const log = logger('cables');
const STATIC = 's-maxage=86400, stale-while-revalidate=86400';

export default async function handler() {
  const hit = cache.get('v', 12 * 3600_000);
  if (hit) return ok(hit, { source: 'SUBMARINECABLEMAP_CACHE', cache: STATIC });
  try {
    const data = await guarded('submarinecablemap', () => fetchJson('https://www.submarinecablemap.com/api/v3/cable/cable-geo.json', { timeout: 8000 }), log);
    if (!Array.isArray(data?.features) || !data.features.length) throw new Error('EMPTY');
    cache.set('v', data);
    return ok(data, { source: 'SUBMARINECABLEMAP', cache: STATIC });
  } catch {
    const stale = cache.getStale('v');
    if (stale) return ok({ ...stale, stale: true }, { source: 'SUBMARINECABLEMAP_STALE', cache: 's-maxage=600' });
    return fail(502, 'CABLES_UNAVAILABLE', 'Mappa dei cavi sottomarini non raggiungibile.', { headers: { 'Retry-After': '300' } });
  }
}
