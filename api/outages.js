import { ok, fail, isSameOrigin } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';
import { createCache } from './_lib/cache.js';
import { parseOutages } from './_lib/outages.js';
import { guarded } from './_lib/backoff.js';
import { logger } from './_lib/log.js';

const log = logger('outages');

export const config = { runtime: 'edge' };
const cache = createCache(2);
const TTL = 5 * 60_000;

export default async function handler(request) {
  if (!isSameOrigin(request)) return fail(403, 'FORBIDDEN_ORIGIN');
  const hit = cache.get('v', TTL);
  if (hit) return ok(hit, { source: 'IODA_CACHE', cache: 's-maxage=300, stale-while-revalidate=900' });
  const now = Math.floor(Date.now() / 1000);
  const url = `https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?entityType=country&from=${now - 6 * 3600}&until=${now}&limit=300&format=ioda`;
  try {
    const json = await guarded('ioda', () => fetchJson(url, { timeout: 8000 }), log);
    const value = { outages: parseOutages(json.data, now), window: '6h', attribution: 'IODA / Georgia Tech (CAIDA, Cloudflare Radar, Merit)' };
    cache.set('v', value);
    return ok(value, { source: 'IODA', cache: 's-maxage=300, stale-while-revalidate=900' });
  } catch (e) {
    const stale = cache.getStale('v');
    if (stale) return ok({ ...stale, stale: true }, { source: 'IODA_STALE', cache: 's-maxage=60' });
    return fail(502, 'IODA_UNAVAILABLE', e?.status ? `IODA HTTP ${e.status}` : 'IODA non raggiungibile');
  }
}
