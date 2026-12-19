// Per-aircraft position history (bounded) used by the tactical trail.
const history = new Map();
const fetched = new Set();

export function record(id, lon, lat, ts = Date.now()) {
  if (!id || !Number.isFinite(lon) || !Number.isFinite(lat)) return;
  let pts = history.get(id);
  if (!pts) history.set(id, (pts = []));
  const last = pts[pts.length - 1];
  if (!last || Math.hypot(last[0] - lon, last[1] - lat) > 0.0005) {
    pts.push([Number(lon.toFixed(5)), Number(lat.toFixed(5)), ts]);
    if (pts.length > 600) pts.shift();
  }
  if (history.size > 1500) history.delete(history.keys().next().value);
}

export const get = id => history.get(id) || [];

export function prepend(id, coords) {
  const existing = history.get(id) || [];
  history.set(id, [...coords.map(c => [c[0], c[1], 0]), ...existing].slice(-600));
}

export async function fetchTrace(hex, id) {
  const clean = String(hex || '').trim().toLowerCase();
  if (!clean || fetched.has(clean)) return false;
  fetched.add(clean);
  try {
    const res = await fetch(`/api/airspace?hex=${encodeURIComponent(clean)}`);
    const json = await res.json();
    const trail = json?.data?.trail;
    if (!json.ok || !Array.isArray(trail) || !trail.length) return false;
    const step = Math.max(1, Math.floor(trail.length / 400));
    const sampled = [];
    for (let i = 0; i < trail.length; i += step) sampled.push([Number(trail[i][0].toFixed(5)), Number(trail[i][1].toFixed(5))]);
    prepend(id, sampled);
    return true;
  } catch {
    return false;
  }
}
