// Shared by client and server: quantise the query centre so CDN/memory caches actually hit.
export function gridStepForZoom(zoom) {
  return zoom <= 6.5 ? 0.5 : 0.1;
}

export function distNmForZoom(zoom) {
  return zoom <= 4.5 ? 250 : zoom <= 6.5 ? 200 : zoom <= 8.5 ? 120 : 75;
}

export function quantizeCenter(lat, lon, zoom) {
  const step = gridStepForZoom(zoom);
  const q = v => Math.round(v / step) * step;
  return {
    lat: Number(Math.max(-85, Math.min(85, q(lat))).toFixed(2)),
    lon: Number(q(((lon + 540) % 360) - 180).toFixed(2)),
    zoomBucket: zoom <= 4.5 ? 4 : zoom <= 6.5 ? 6 : zoom <= 8.5 ? 8 : 10
  };
}

// Cache key for an area briefing. Replaces h3-js (its Node-only modules break Vercel Edge builds).
// A 1-degree grid is close enough for a cache key: it only groups nearby requests, it is never shown to users.
export function areaCellKey(lat, lon) {
  return `${Math.floor(lat)}_${Math.floor(lon)}`;
}
