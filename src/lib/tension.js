// Tension Score: a HEURISTIC index of global stress, built only from global data sets (never from the map viewport).
// Each component measures the EXCESS over a normal day: below `base` it adds nothing, at `full` it reaches its
// weight (`cap`). The score is the plain sum, so every point is traceable to a source and a threshold.
// Baselines come from real feeds on an ordinary day (data branch 2026-12-20: 1013 high GPS-jamming cells,
// 2274 high-FRP fires; USGS ≈ 30 M≥4.5 per week; ≈ 30 % of headlines match the critical keywords).
const ratio = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b > 0 ? a / b : undefined);
export const TENSION_COMPONENTS = [
  {
    id: 'news',
    label: 'NOTIZIE CRITICHE',
    cap: 20,
    base: 0.35,
    full: 0.65,
    read: (s) => ratio(s.news?.critical, s.news?.total),
    fmt: (v) => `${Math.round(v * 100)} %`,
    unit: 'dei titoli con parole critiche',
    normal: '35 %'
  },
  { id: 'ew', label: 'GPS JAMMING ALTO', cap: 20, base: 1200, full: 2400, read: (s) => s.gpsjam?.high, unit: 'celle H3 ad alta interferenza', normal: '1200' },
  { id: 'thermal', label: 'ANOMALIE TERMICHE', cap: 10, base: 2600, full: 3400, read: (s) => s.firms?.high, unit: 'hotspot FIRMS ad alta potenza', normal: '2600' },
  { id: 'seismic', label: 'SISMI M≥4.5', cap: 15, base: 35, full: 70, read: (s) => s.earthquakes?.major, unit: 'sismi M≥4.5 (7 giorni)', normal: '35' },
  {
    id: 'conflicts',
    label: 'FOCOLAI DI CONFLITTO',
    cap: 20,
    base: 5,
    full: 15,
    read: (s) => s.conflicts?.strong,
    unit: 'luoghi con ≥20 articoli di conflitto (GDELT, 24 h)',
    normal: '5'
  },
  { id: 'net', label: 'OUTAGE INTERNET GRAVI', cap: 15, base: 1, full: 5, read: (s) => s.outages?.major, unit: 'paesi con outage grave', normal: '1' }
];
// Aircraft are intentionally excluded: the ADS-B feed only covers the area around the map view, so it is not global.

/** Points of one component: 0 up to the normal level, linear to the weight at `full`. */
export const componentPoints = (c, raw) => (Number.isFinite(raw) ? c.cap * Math.min(1, Math.max(0, (raw - c.base) / (c.full - c.base))) : 0);

export function computeTension(stats) {
  const parts = TENSION_COMPONENTS.map((c) => {
    const raw = c.read(stats || {});
    const known = Number.isFinite(raw);
    return {
      id: c.id,
      label: c.label,
      cap: c.cap,
      normal: c.normal,
      raw: known ? raw : null,
      shown: known ? (c.fmt ? c.fmt(raw) : String(raw)) : null,
      unit: c.unit,
      points: Math.round(componentPoints(c, raw) * 10) / 10
    };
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
