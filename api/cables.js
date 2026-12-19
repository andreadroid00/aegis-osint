import { ok, fail } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';

export const config = { runtime: 'edge' };

export default async function handler() {
  try {
    const data = await fetchJson('https://www.submarinecablemap.com/api/v3/cable/cable-geo.json', { timeout: 8000 });
    if (!Array.isArray(data?.features) || !data.features.length) throw new Error('EMPTY');
    return ok(data, { source: 'SUBMARINECABLEMAP', cache: 's-maxage=86400, stale-while-revalidate=86400' });
  } catch {
    return fail(502, 'CABLES_UNAVAILABLE', 'Mappa dei cavi sottomarini non raggiungibile.');
  }
}
