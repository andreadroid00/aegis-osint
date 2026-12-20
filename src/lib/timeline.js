// Pure helpers for the 72 h timeline: hourly snapshots from the data pipeline -> layer data at a given instant.
export const HOUR = 3600_000;
export const WINDOW_H = 72;

/** "2026122014" (UTC, YYYYMMDDHH) -> epoch ms, or NaN. */
export function stampToMs(s) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})$/.exec(String(s));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4]) : NaN;
}

export function msToStamp(ms) {
  const d = new Date(ms);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}`;
}

/** hist_index.json -> { firms: [ms…], gpsjam: [ms…] }, ascending, invalid stamps dropped. */
export function parseIndex(idx) {
  const list = (v) =>
    (Array.isArray(v) ? v : [])
      .map(stampToMs)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
  return { firms: list(idx?.firms), gpsjam: list(idx?.gpsjam) };
}

/** Latest snapshot at or before `t` (a snapshot never shows the future). null when there is none. */
export function snapshotAt(stamps, t) {
  let best = null;
  for (const s of stamps) {
    if (s <= t) best = s;
    else break;
  }
  return best;
}

export const timelineRange = (now, hours = WINDOW_H) => ({ min: Math.floor((now - hours * HOUR) / HOUR) * HOUR, max: now });

/** Slider position (0..1) <-> instant. Position 1 is LIVE. */
export const posToTime = (pos, { min, max }) => (pos >= 1 ? null : Math.round((min + (max - min) * Math.max(0, pos)) / HOUR) * HOUR);

const two = (n) => String(n).padStart(2, '0');

/** hist_firms snapshot { t, pts:[[lon,lat,frp]] } -> FeatureCollection with the properties the FIRMS layer and fusion read. */
export function firmsFromSnapshot(snap) {
  const t = new Date(snap?.t);
  const date = Number.isNaN(+t) ? '' : t.toISOString().slice(0, 10);
  const time = Number.isNaN(+t) ? '' : `${two(t.getUTCHours())}${two(t.getUTCMinutes())}`;
  const features = (Array.isArray(snap?.pts) ? snap.pts : [])
    .filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([lon, lat, frp]) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: { frp, sev: frp >= 100 ? 'extreme' : frp >= 35 ? 'high' : 'mod', sat: 'ARCHIVIO', conf: 'n/d', date, time, dn: '' }
    }));
  return { type: 'FeatureCollection', features, metadata: { replay: true, t: snap?.t } };
}

/** hist_gpsjam snapshot { t, date, cells:[[hex,pct]] }; `centre(hex) -> [lat, lon]` supplies the geometry. */
export function gpsFromSnapshot(snap, centre) {
  const features = [];
  for (const c of Array.isArray(snap?.cells) ? snap.cells : []) {
    const [hex, pct] = c || [];
    if (typeof hex !== 'string' || !Number.isFinite(pct)) continue;
    let geometry = null;
    try {
      const [lat, lon] = centre(hex);
      geometry = { type: 'Point', coordinates: [lon, lat] };
    } catch {
      continue;
    }
    features.push({ type: 'Feature', geometry, properties: { hex, pct, level: pct >= 10 ? 'high' : 'medium', date: snap.date || '', bad: null, good: null } });
  }
  return { type: 'FeatureCollection', features, metadata: { replay: true, t: snap?.t, date: snap?.date } };
}

/** USGS week feed -> only the events that had already happened at `t`. */
export function quakesAt(fc, t) {
  const features = (fc?.features || []).filter((f) => Number(f.properties?.time) <= t);
  return { ...fc, type: 'FeatureCollection', features };
}

/** Nearest stored tension sample at or before `t`, within `maxGapMs`; otherwise null. */
export function tensionAt(history, t, maxGapMs = 3 * HOUR) {
  let best = null;
  for (const h of history || []) if (h.t <= t && (!best || h.t > best.t)) best = h;
  return best && t - best.t <= maxGapMs ? best : null;
}

export function formatInstant(t) {
  const d = new Date(t);
  return `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}Z`;
}
