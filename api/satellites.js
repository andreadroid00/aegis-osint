import { ok, fail } from './_lib/respond.js';
import { fetchText } from './_lib/http.js';
import { createCache } from './_lib/cache.js';
import { parseTleText, selectTargets } from './_lib/satTargets.js';
import { fetchDataFile } from './_lib/dataBranch.js';

export const config = { runtime: 'edge' };

const cache = createCache(2);
const TTL = 6 * 3600_000;
const GROUPS = ['resource', 'stations', 'weather'];

async function fromCelesTrak() {
  const texts = await Promise.all(
    GROUPS.map(g => fetchText(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`, { timeout: 6000 }).catch(() => ''))
  );
  return texts.join('\n');
}

export default async function handler() {
  const hit = cache.get('tle', TTL);
  if (hit) return ok(hit, { source: hit.source, cache: 's-maxage=3600, stale-while-revalidate=7200' });

  // 1) live CelesTrak, 2) TLE file refreshed by the data pipeline. Never synthetic elements.
  const attempts = [
    ['CELESTRAK', fromCelesTrak],
    ['DATA_BRANCH', async () => (await fetchDataFile('tle.txt')).text]
  ];
  for (const [source, fn] of attempts) {
    try {
      const sats = selectTargets(parseTleText(await fn()));
      if (sats.length) {
        const value = { source, satellites: sats };
        cache.set('tle', value);
        return ok(value, { source, cache: 's-maxage=3600, stale-while-revalidate=7200' });
      }
    } catch {
      /* try next */
    }
  }
  return fail(502, 'TLE_UNAVAILABLE', 'Elementi orbitali non disponibili (CelesTrak e pipeline dati irraggiungibili).');
}
