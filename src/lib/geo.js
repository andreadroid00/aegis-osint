const R_EARTH = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function normLon(lon) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Great-circle destination: start [lon,lat], bearing degrees, distance km -> [lon,lat]. */
export function destination(lon, lat, bearingDeg, distKm) {
  const d = distKm / R_EARTH;
  const b = rad(bearingDeg);
  const p1 = rad(lat);
  const l1 = rad(lon);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [deg(l2), deg(p2)];
}

/** Dead-reckoning projection in nautical miles (replaces the old flat-earth projectPoint). */
export function projectNm(lon, lat, bearingDeg, nm) {
  const [lo, la] = destination(lon, lat, bearingDeg, nm * 1.852);
  return [Number(normLon(lo).toFixed(5)), Number(la.toFixed(5))];
}

/** Make longitudes continuous (no ±360 jumps) following the path. */
function unwrap(coords) {
  const out = [];
  let prev = null;
  for (const [lon, lat] of coords) {
    let l = lon;
    if (prev !== null) {
      while (l - prev > 180) l -= 360;
      while (l - prev < -180) l += 360;
    }
    out.push([l, lat]);
    prev = l;
  }
  return out;
}

function clipX(poly, x, keepGreater) {
  const out = [];
  const inside = (p) => (keepGreater ? p[0] >= x : p[0] <= x);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ia = inside(a);
    const ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (x - a[0]) / (b[0] - a[0]);
      out.push([x, a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

/**
 * Split a (possibly world-wrapping) polygon ring into rings that live inside [-180,180].
 * Input ring: array of [lon,lat] (closed or not). Returns an array of closed rings.
 */
export function splitRingAtAntimeridian(ring) {
  const pts = unwrap(ring.length && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring);
  const minL = Math.min(...pts.map((p) => p[0]));
  const maxL = Math.max(...pts.map((p) => p[0]));
  const out = [];
  for (let k = Math.floor((minL + 180) / 360); k <= Math.floor((maxL + 180) / 360); k++) {
    const lo = -180 + 360 * k;
    const hi = 180 + 360 * k;
    let poly = clipX(pts, lo, true);
    if (poly.length) poly = clipX(poly, hi, false);
    if (poly.length >= 3) {
      const shifted = poly.map(([l, la]) => [Number((l - 360 * k).toFixed(4)), Number(la.toFixed(4))]);
      shifted.push(shifted[0]);
      out.push(shifted);
    }
  }
  return out;
}

/** Geodesic circle as a GeoJSON Polygon/MultiPolygon geometry, correct at the antimeridian and over the poles. */
export function circleGeometry(lon, lat, radiusKm, steps = 64) {
  const ring = [];
  for (let i = 0; i < steps; i++) ring.push(destination(lon, lat, (i / steps) * 360, radiusKm));
  const path = unwrap([...ring, ring[0]]);
  const total = path[path.length - 1][0] - path[0][0]; // 0 normally, ±360 when a pole is enclosed
  let pts = path.slice(0, -1);
  if (Math.abs(total) > 180) {
    const poleLat = lat >= 0 ? 90 : -90;
    const last = path[path.length - 1];
    pts = [...path, [last[0], poleLat], [path[0][0], poleLat]];
  }
  const rings = splitRingAtAntimeridian(pts);
  if (rings.length === 1) return { type: 'Polygon', coordinates: rings };
  return { type: 'MultiPolygon', coordinates: rings.map((r) => [r]) };
}

export const circleFeature = (lon, lat, radiusKm, props = {}, steps = 64) => ({
  type: 'Feature',
  properties: props,
  geometry: circleGeometry(lon, lat, radiusKm, steps)
});

/** Split a polyline on the antimeridian. Returns an array of lines (each continuous). */
export function splitLineAtAntimeridian(coords) {
  const lines = [];
  let cur = [];
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    const prev = coords[i - 1];
    if (prev && Math.abs(p[0] - prev[0]) > 180) {
      const east = prev[0] > 0;
      const boundary = east ? 180 : -180;
      const nextLon = east ? p[0] + 360 : p[0] - 360;
      const frac = (boundary - prev[0]) / (nextLon - prev[0]);
      const latX = prev[1] + (p[1] - prev[1]) * frac;
      cur.push([boundary, latX]);
      lines.push(cur);
      cur = [[-boundary, latX]];
    }
    cur.push(p);
  }
  if (cur.length) lines.push(cur);
  return lines.filter((l) => l.length >= 2);
}

export function lineFeature(coords, props = {}) {
  const lines = splitLineAtAntimeridian(coords);
  if (!lines.length) return null;
  return {
    type: 'Feature',
    properties: props,
    geometry: lines.length === 1 ? { type: 'LineString', coordinates: lines[0] } : { type: 'MultiLineString', coordinates: lines }
  };
}

/** Min distance (km) from a point to any vertex of a (Multi)LineString geometry. */
export function minVertexDistanceKm(lat, lon, geometry) {
  const lines = geometry.type === 'MultiLineString' ? geometry.coordinates : geometry.type === 'LineString' ? [geometry.coordinates] : [];
  let min = Infinity;
  for (const line of lines) for (const pt of line) min = Math.min(min, haversineKm(lat, lon, pt[1], pt[0]));
  return min;
}

/** Minimum distance (km) from a point to a LineString/MultiLineString, sampling each segment every ~`stepKm` (not just at vertices). */
export function minPathDistanceKm(lat, lon, geometry, stepKm = 25) {
  const lines = geometry.type === 'MultiLineString' ? geometry.coordinates : geometry.type === 'LineString' ? [geometry.coordinates] : [];
  let best = Infinity;
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      const [x1, y1] = line[i];
      best = Math.min(best, haversineKm(lat, lon, y1, x1));
      if (i === line.length - 1) break;
      const [x2, y2] = line[i + 1];
      const n = Math.min(400, Math.floor(haversineKm(y1, x1, y2, x2) / stepKm));
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1);
        best = Math.min(best, haversineKm(lat, lon, y1 + (y2 - y1) * t, x1 + (x2 - x1) * t));
      }
    }
  }
  return best;
}
