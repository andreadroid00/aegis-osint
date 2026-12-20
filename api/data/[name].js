import { fail } from '../_lib/respond.js';
import { resolveDataName, fetchDataFile } from '../_lib/dataBranch.js';
import { createCache } from '../_lib/cache.js';
import { guarded } from '../_lib/backoff.js';
import { logger } from '../_lib/log.js';

export const config = { runtime: 'edge' };

const cache = createCache(12);
const log = logger('data');
// The pipeline rewrites these files every 6 h: long CDN cache, and a stale copy if GitHub is down.
const FRESH = 's-maxage=1800, stale-while-revalidate=3600';

const respond = (file, { text, contentType }, cacheHeader, stale = false) =>
  new Response(text, {
    status: 200,
    headers: {
      'Content-Type': `${contentType}; charset=utf-8`,
      'Cache-Control': cacheHeader,
      'X-Content-Type-Options': 'nosniff',
      ...(stale ? { 'X-Aegis-Stale': '1' } : {})
    }
  });

// Serves files produced by the GitHub Action from the orphan `data` branch, with CDN caching.
// Response body is the raw file (GeoJSON / JSON / text), not the JSON envelope: these are static artefacts.
export default async function handler(request) {
  const name = decodeURIComponent(new URL(request.url).pathname.split('/').pop() || '');
  const file = resolveDataName(name.replace(/\.(geojson|json|txt)$/i, ''));
  if (!file) return fail(404, 'UNKNOWN_DATASET');
  const hit = cache.get(file, 10 * 60_000);
  if (hit) return respond(file, hit, FRESH);
  try {
    const v = await guarded('github-raw', () => fetchDataFile(file), log);
    cache.set(file, v);
    return respond(file, v, FRESH);
  } catch (e) {
    const stale = cache.getStale(file);
    if (stale) return respond(file, stale, 's-maxage=60', true);
    return fail(e.message === 'DATA_404' ? 404 : 502, 'DATA_UNAVAILABLE', 'Dataset non ancora generato dalla pipeline dati.');
  }
}
