import { fail } from '../_lib/respond.js';
import { resolveDataName, fetchDataFile } from '../_lib/dataBranch.js';

export const config = { runtime: 'edge' };

// Serves files produced by the GitHub Action from the orphan `data` branch, with CDN caching.
// Response body is the raw file (GeoJSON / JSON / text), not the JSON envelope: these are static artefacts.
export default async function handler(request) {
  const name = decodeURIComponent(new URL(request.url).pathname.split('/').pop() || '');
  const file = resolveDataName(name.replace(/\.(geojson|json|txt)$/i, ''));
  if (!file) return fail(404, 'UNKNOWN_DATASET');
  try {
    const { text, contentType } = await fetchDataFile(file);
    return new Response(text, {
      status: 200,
      headers: {
        'Content-Type': `${contentType}; charset=utf-8`,
        'Cache-Control': 's-maxage=1800, stale-while-revalidate=3600',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (e) {
    return fail(e.message === 'DATA_404' ? 404 : 502, 'DATA_UNAVAILABLE', 'Dataset non ancora generato dalla pipeline dati.');
  }
}
