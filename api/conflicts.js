import { ok, fail } from './_lib/respond.js';
import { fetchText } from './_lib/http.js';
import { parseFeed } from './_lib/rss.js';
import { PLACES } from './_lib/gazetteer.js';
import { normalizeGdeltFeature } from './_lib/gdelt.js';

export const config = { runtime: 'edge' };

const GDELT_URL = 'https://api.gdeltproject.org/api/v2/geo/geo?query=(conflict%20OR%20airstrike%20OR%20missile%20OR%20war)&mode=PointData&format=geojson&timespan=1d&maxpoints=80';

async function fromGdelt() {
  const text = await fetchText(GDELT_URL, { timeout: 6000 });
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
    feeds.map(async f => {
      try {
        for (const it of parseFeed(await fetchText(f.url, { timeout: 5000 }))) {
          const place = PLACES.find(p => p.rx.test(it.title));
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
  return [...grouped.values()].map(g => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [g.place.lon, g.place.lat] },
    properties: { name: g.place.label, count: g.links.length, links: g.links }
  }));
}

export default async function handler() {
  try {
    return ok({ type: 'FeatureCollection', features: await fromGdelt() }, { source: 'GDELT', cache: 's-maxage=300, stale-while-revalidate=600' });
  } catch {
    /* fall through to RSS */
  }
  const features = await fromRss();
  if (!features.length) return fail(502, 'CONFLICTS_UNAVAILABLE', 'GDELT e feed RSS non raggiungibili.');
  return ok({ type: 'FeatureCollection', features }, { source: 'RSS_FALLBACK', cache: 's-maxage=180, stale-while-revalidate=300' });
}
