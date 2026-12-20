// IODA (Georgia Tech) country-level outage events -> compact, ranked list. Pure parsing, tested.
import { CENTROIDS } from './countryCentroids.js';

/** IODA scores span many orders of magnitude (area x duration x drop). Log-scale to 0..1 so that 1e6 -> 1. Heuristic. */
export const normaliseScore = (s) => (s > 1 ? Math.min(1, Math.log10(s) / 6) : 0);

export function parseOutages(events, nowSec) {
  const by = new Map();
  for (const e of events || []) {
    const code = e?.entity?.code;
    const c = CENTROIDS[code];
    if (!c || !Number.isFinite(Number(e.score))) continue;
    const ongoing = Number(e.until) >= nowSec - 1800;
    const cur = by.get(code) || { code, name: e.entity.name, lat: c[0], lon: c[1], score: 0, sources: new Set(), from: Infinity, ongoing: false };
    cur.score = Math.max(cur.score, Number(e.score));
    if (e.datasource) cur.sources.add(String(e.datasource));
    cur.from = Math.min(cur.from, Number(e.from) || Infinity);
    cur.ongoing ||= ongoing;
    by.set(code, cur);
  }
  return [...by.values()]
    .filter((o) => o.ongoing)
    .map((o) => ({
      code: o.code,
      name: o.name,
      lat: o.lat,
      lon: o.lon,
      severity: Number(normaliseScore(o.score).toFixed(2)),
      score: Math.round(o.score),
      sources: [...o.sources].sort(),
      since: Number.isFinite(o.from) ? o.from * 1000 : null
    }))
    .sort((a, b) => b.severity - a.severity)
    .slice(0, 60);
}
