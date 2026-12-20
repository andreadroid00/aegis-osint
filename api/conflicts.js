import { ok, fail } from './_lib/respond.js';
import { fetchText } from './_lib/http.js';
import { parseFeed } from './_lib/rss.js';
import { PLACES } from './_lib/gazetteer.js';
import { normalizeGdeltFeature } from './_lib/gdelt.js';
import { guarded, canCall } from './_lib/backoff.js';
import { createCache } from './_lib/cache.js';
import { logger } from './_lib/log.js';

const log = logger('conflicts');
const cache = createCache(2);

export const config = { runtime: 'edge' };

const GDELT_URL = 'https://api.gdeltproject.org/api/v2/geo/geo?query=(conflict%20OR%20airstrike%20OR%20missile%20OR%20war)&mode=PointData&format=geojson&timespan=1d&maxpoints=80';

async function fromGdelt() {
  const text = await guarded('gdelt', () => fetchText(GDELT_URL, { timeout: 6000 }), log);
  if (!text.trim().startsWith('{')) throw new Error('GDELT_NOT_JSON');
  const features = (JSON.parse(text).features || []).map(normalizeGdeltFeature).filter(Boolean);
  if (!features.length) throw new Error('GDELT_EMPTY');
  return features;
}

async function fromRss() {
  const feeds = [
    { src: 'BBC', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
    { src: 'AL JAZEERA', url: 'https://www.aljazeera.com/xml/rss/all.xml' }
  ];
  const grouped = new Map();
  await Promise.all(
    feeds.map(async (f) => {
      try {
        if (!canCall(`rss:${f.src}`)) return;
        for (const it of parseFeed(await guarded(`rss:${f.src}`, () => fetchText(f.url, { timeout: 5000 }), log))) {
          const place = PLACES.find((p) => p.rx.test(it.title));
          if (!place) continue;
          if (!grouped.has(place.label)) grouped.set(place.label, { place, links: [] });
          const g = grouped.get(place.label);
          if (g.links.length < 8) g.links.push({ src: f.src, title: it.title.slice(0, 200), url: it.link });
        }
      } catch {
        /* feed down */
      }
    })
  );
  // count = real number of matching headlines (not an invented multiplier)
  return [...grouped.values()].map((g) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [g.place.lon, g.place.lat] },
    properties: { name: g.place.label, count: g.links.length, links: g.links }
  }));
}

export default async function handler() {
  // GDELT first (skipped while its breaker is open), then headline geotagging from RSS, then stale.
  try {
    const features = await fromGdelt();
    cache.set('gdelt', features);
    return ok({ type: 'FeatureCollection', features }, { source: 'GDELT', cache: 's-maxage=300, stale-while-revalidate=600' });
  } catch {
    /* fall through to RSS */
  }
  const features = await fromRss();
  if (features.length) {
    cache.set('rss', features);
    return ok({ type: 'FeatureCollection', features }, { source: 'RSS_FALLBACK', cache: 's-maxage=180, stale-while-revalidate=300' });
  }
  const stale = cache.getStale('gdelt') || cache.getStale('rss');
  if (stale) return ok({ type: 'FeatureCollection', features: stale, stale: true }, { source: 'STALE', cache: 's-maxage=60' });
  log('unavailable', {}, 'error');
  return fail(502, 'CONFLICTS_UNAVAILABLE', 'GDELT e feed RSS non raggiungibili.', { headers: { 'Retry-After': '60' } });
}
