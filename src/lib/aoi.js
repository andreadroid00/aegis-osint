// Areas of interest (pure): geometry tests, validation of persisted data, and condition evaluation.
import { haversineKm } from './geo.js';

export const DEFAULT_CONDITIONS = { fusion: true, mil: false, squawk: true, firms: { on: false, frp: 50 }, quake: { on: true, mag: 5 } };

/** Ray casting on lon/lat (areas are small enough that planar treatment is fine; rings must not cross the antimeridian). */
export function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInAoi(aoi, lon, lat) {
  const s = aoi.shape;
  if (s.type === 'circle') return haversineKm(s.lat, s.lon, lat, lon) <= s.radiusKm;
  return pointInRing(lon, lat, s.ring);
}

const num = (v, min, max) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : null);

/** Sanitise whatever was stored in localStorage; returns null for unusable entries. */
export function normalizeAoi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw.shape;
  let shape = null;
  if (s?.type === 'circle') {
    const lon = num(s.lon, -180, 180);
    const lat = num(s.lat, -90, 90);
    const radiusKm = num(s.radiusKm, 1, 3000);
    if (lon != null && lat != null && radiusKm != null) shape = { type: 'circle', lon, lat, radiusKm };
  } else if (s?.type === 'polygon' && Array.isArray(s.ring)) {
    const ring = s.ring.map((p) => [num(p?.[0], -180, 180), num(p?.[1], -90, 90)]).filter((p) => p[0] != null && p[1] != null);
    if (ring.length >= 3) shape = { type: 'polygon', ring };
  }
  if (!shape) return null;
  const c = raw.conditions || {};
  return {
    id: String(raw.id || `aoi-${Date.now()}`).slice(0, 40),
    name: String(raw.name || 'AOI').slice(0, 40),
    enabled: raw.enabled !== false,
    shape,
    conditions: {
      fusion: c.fusion === undefined ? DEFAULT_CONDITIONS.fusion : !!c.fusion,
      mil: !!c.mil,
      squawk: c.squawk === undefined ? DEFAULT_CONDITIONS.squawk : !!c.squawk,
      firms: { on: !!c.firms?.on, frp: num(c.firms?.frp, 1, 1000) ?? 50 },
      quake: { on: c.quake?.on === undefined ? true : !!c.quake.on, mag: num(c.quake?.mag, 1, 10) ?? 5 }
    }
  };
}

/**
 * Which events does this AOI care about right now? Pure: data in, [{key,title,body,lat,lon}] out.
 * @param data { fusion: alerts[], aircraft: notable[], firms: features[], quakes: features[] }
 */
export function evaluateAoi(aoi, data) {
  if (!aoi.enabled) return [];
  const c = aoi.conditions;
  const out = [];
  if (c.fusion) {
    for (const a of data.fusion || [])
      if (pointInAoi(aoi, a.lon, a.lat))
        out.push({ key: `fusion:${aoi.id}:${a.id}`, title: `Fusion Alert ${a.score}/100`, body: `${a.place} · ${a.severity} · ${a.groups} fonti`, lat: a.lat, lon: a.lon });
  }
  for (const p of data.aircraft || []) {
    if (!pointInAoi(aoi, p.lon, p.lat)) continue;
    if (p.emergency && c.squawk) out.push({ key: `squawk:${aoi.id}:${p.id}:${p.squawk}`, title: `Squawk ${p.squawk}`, body: `${p.callsign} (${p.type})`, lat: p.lat, lon: p.lon });
    else if (p.mil && !p.emergency && c.mil)
      out.push({ key: `mil:${aoi.id}:${p.id}`, title: 'Volo militare nell’area', body: `${p.callsign} (${p.type})`, lat: p.lat, lon: p.lon });
  }
  if (c.firms.on) {
    const hits = (data.firms || []).filter((f) => Number(f.properties?.frp) >= c.firms.frp && pointInAoi(aoi, f.geometry.coordinates[0], f.geometry.coordinates[1]));
    for (const f of hits.slice(0, 5))
      out.push({
        key: `firms:${aoi.id}:${f.geometry.coordinates.map((v) => v.toFixed(3))}`,
        title: `Incendio ≥${c.firms.frp} MW`,
        body: `FRP ${f.properties.frp} MW`,
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0]
      });
  }
  if (c.quake.on) {
    for (const f of data.quakes || []) {
      const m = Number(f.properties?.mag);
      if (m >= c.quake.mag && pointInAoi(aoi, f.geometry.coordinates[0], f.geometry.coordinates[1]))
        out.push({
          key: `quake:${aoi.id}:${f.id || f.geometry.coordinates}`,
          title: `Terremoto M${m}`,
          body: String(f.properties.place || ''),
          lat: f.geometry.coordinates[1],
          lon: f.geometry.coordinates[0]
        });
    }
  }
  return out;
}
