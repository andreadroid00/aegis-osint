import { decodeEntities, stripTags } from './rss.js';

/** GDELT PointData features carry an HTML snippet in properties.html. Convert to plain data (title + url). */
export function extractLinks(html, max = 8) {
  const links = [];
  for (const m of String(html || '').matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = decodeEntities(m[1]);
    if (!/^https?:\/\//i.test(url)) continue;
    const title = stripTags(m[2]).slice(0, 200);
    if (!title) continue;
    links.push({ src: 'GDELT', title, url });
    if (links.length >= max) break;
  }
  return links;
}

export function normalizeGdeltFeature(f) {
  const p = f.properties || {};
  const coords = f.geometry?.coordinates;
  if (!Array.isArray(coords) || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) return null;
  const links = extractLinks(p.html);
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [Number(coords[0]), Number(coords[1])] },
    properties: { name: String(p.name || 'SECTOR').slice(0, 120), count: Number(p.count) || links.length || 1, links }
  };
}
