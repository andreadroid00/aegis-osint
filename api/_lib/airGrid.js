// Shared by client and server: quantise the query centre so CDN/memory caches actually hit.
// The step grows with the query radius: the quantisation offset (≤ step·√2/2) stays well inside the
// radius left over beyond the viewport, while nearby users and small pans map to the same key.
export const zoomBucket = (zoom) => (zoom <= 4.5 ? 4 : zoom <= 6.5 ? 6 : zoom <= 8.5 ? 8 : 10);
const STEP = { 4: 1, 6: 0.5, 8: 0.25, 10: 0.1 };
const DIST = { 4: 250, 6: 200, 8: 120, 10: 75 };

export function gridStepForZoom(zoom) {
  return STEP[zoomBucket(zoom)];
}

export function distNmForZoom(zoom) {
  return DIST[zoomBucket(zoom)];
}

export function quantizeCenter(lat, lon, zoom) {
  const step = gridStepForZoom(zoom);
  const q = (v) => Math.round(v / step) * step;
  return {
    lat: Number(Math.max(-85, Math.min(85, q(lat))).toFixed(2)),
    lon: Number(q(((lon + 540) % 360) - 180).toFixed(2)),
    zoomBucket: zoomBucket(zoom)
  };
}

/** Cache key of a sector (server memory cache; the CDN keys on the same query string). */
export const sectorKey = (lat, lon, zoom) => {
  const q = quantizeCenter(lat, lon, zoom);
  return `${q.lat}_${q.lon}_${distNmForZoom(zoom)}`;
};

// Cache key for an area briefing. Replaces h3-js (its Node-only modules break Vercel Edge builds).
// A 1-degree grid is close enough for a cache key: it only groups nearby requests, it is never shown to users.
export function areaCellKey(lat, lon) {
  return `${Math.floor(lat)}_${Math.floor(lon)}`;
}
