// Tension Score: a HEURISTIC index of global stress, built only from global data sets (never from the map viewport).
// Each component saturates at its cap; the score is the plain sum, so every point is traceable to a source.
export const TENSION_COMPONENTS = [
  { id: 'news', label: 'NOTIZIE CRITICHE', cap: 25, full: 45, read: (s) => s.news?.critical, unit: 'notizie critiche (48 feed)' },
  { id: 'ew', label: 'GPS JAMMING ALTO', cap: 20, full: 90, read: (s) => s.gpsjam?.high, unit: 'celle H3 ad alta interferenza' },
  { id: 'thermal', label: 'ANOMALIE TERMICHE', cap: 15, full: 180, read: (s) => s.firms?.high, unit: 'hotspot FIRMS ad alta potenza' },
  { id: 'seismic', label: 'SISMI M≥4.5', cap: 15, full: 4.3, read: (s) => s.earthquakes?.major, unit: 'sismi M≥4.5 (7 giorni)' },
  { id: 'conflicts', label: 'FOCOLAI DI CONFLITTO', cap: 15, full: 12, read: (s) => s.conflicts?.total, unit: 'hotspot GDELT' },
  { id: 'net', label: 'OUTAGE INTERNET GRAVI', cap: 10, full: 4, read: (s) => s.outages?.major, unit: 'paesi con outage grave' }
];
// Aircraft are intentionally excluded: the ADS-B feed only covers the area around the map view, so it is not global.

export function computeTension(stats) {
  const parts = TENSION_COMPONENTS.map((c) => {
    const raw = c.read(stats || {});
    const known = Number.isFinite(raw);
    const points = known ? Math.min(c.cap, (raw / c.full) * c.cap) : 0;
    return { id: c.id, label: c.label, cap: c.cap, raw: known ? raw : null, unit: c.unit, points: Math.round(points * 10) / 10 };
  });
  const knownCaps = parts.filter((p) => p.raw !== null).length;
  const score = Math.max(0, Math.min(100, Math.round(parts.reduce((a, p) => a + p.points, 0))));
  return { score, parts, complete: knownCaps === parts.length, known: knownCaps };
}

/** Keep one sample per `minGapMs`, drop anything older than `maxAgeMs`. Pure. */
export function pushHistory(hist, sample, { minGapMs = 10 * 60_000, maxAgeMs = 72 * 3600_000 } = {}) {
  const out = hist.filter((h) => sample.t - h.t <= maxAgeMs);
  const last = out[out.length - 1];
  if (last && sample.t - last.t < minGapMs) out[out.length - 1] = sample;
  else out.push(sample);
  return out;
}
