// Per-aircraft position history used by the tactical trail. Bounded three ways: points per aircraft,
// total points across all aircraft, and age (an aircraft off the radar for > 10 min is dropped).
const history = new Map();
const lastSeen = new Map(); // id -> ms of the last report that contained it
const fetched = new Set();
export const LIMITS = { perAircraft: 600, totalPoints: 120_000, goneMs: 10 * 60_000 };
let totalPoints = 0;

function drop(id) {
  totalPoints -= history.get(id)?.length || 0;
  history.delete(id);
  metrics.delete(id);
  lastSeen.delete(id);
}

export function record(id, lon, lat, ts = Date.now()) {
  if (!id || !Number.isFinite(lon) || !Number.isFinite(lat)) return;
  let pts = history.get(id);
  if (!pts) history.set(id, (pts = []));
  const last = pts[pts.length - 1];
  if (!last || Math.hypot(last[0] - lon, last[1] - lat) > 0.0005) {
    pts.push([Number(lon.toFixed(5)), Number(lat.toFixed(5)), ts]);
    totalPoints++;
    if (pts.length > LIMITS.perAircraft) {
      pts.shift();
      totalPoints--;
    }
  }
  // total budget: evict the least recently inserted aircraft first
  while (totalPoints > LIMITS.totalPoints && history.size > 1) drop(history.keys().next().value);
}

/** Mark the aircraft of a new report as seen, then drop those gone for > 10 min (except `keepId`). */
export function prune(seenIds, now = Date.now(), keepId = null) {
  for (const id of seenIds) lastSeen.set(id, now);
  for (const id of history.keys()) {
    if (id === keepId) continue;
    const seen = lastSeen.get(id);
    if (seen === undefined) lastSeen.set(id, now);
    else if (now - seen > LIMITS.goneMs) drop(id);
  }
  for (const id of metrics.keys()) if (!history.has(id) && id !== keepId && now - (lastSeen.get(id) ?? now) > LIMITS.goneMs) metrics.delete(id);
}

export const stats = () => ({ aircraft: history.size, points: totalPoints, metrics: metrics.size });

export const get = (id) => history.get(id) || [];

// Altitude / speed samples per aircraft (last ~60 reports) for the dossier mini-charts.
const metrics = new Map();
export function recordMetric(id, alt, spd) {
  if (!id) return;
  let m = metrics.get(id);
  if (!m) metrics.set(id, (m = { alt: [], spd: [] }));
  if (Number.isFinite(alt)) m.alt.push(alt);
  if (Number.isFinite(spd)) m.spd.push(spd);
  if (m.alt.length > 60) m.alt.shift();
  if (m.spd.length > 60) m.spd.shift();
  if (metrics.size > 1500) metrics.delete(metrics.keys().next().value);
}
export const getMetrics = (id) => metrics.get(id) || { alt: [], spd: [] };

export function prepend(id, coords) {
  const existing = history.get(id) || [];
  const next = [...coords.map((c) => [c[0], c[1], 0]), ...existing].slice(-LIMITS.perAircraft);
  totalPoints += next.length - existing.length;
  history.set(id, next);
}

export async function fetchTrace(hex, id) {
  const clean = String(hex || '')
    .trim()
    .toLowerCase();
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
