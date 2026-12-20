import { twoline2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles, degreesLong, degreesLat } from './satellite-core.js';
import { haversineKm, splitLineAtAntimeridian } from './geo.js';

export const makeSatrec = (sat) => twoline2satrec(sat.line1, sat.line2);

/** Sub-satellite point at `date`, or null when SGP4 fails / the orbit has decayed. */
export function positionAt(satrec, date) {
  const pv = propagate(satrec, date);
  if (!pv || !pv.position || typeof pv.position === 'boolean') return null;
  const gmst = gstime(date);
  const geo = eciToGeodetic(pv.position, gmst);
  const lon = degreesLong(geo.longitude);
  const lat = degreesLat(geo.latitude);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return { lon, lat, altKm: geo.height, eci: pv.position, gmst };
}

/** Future ground track as antimeridian-split lines. */
export function groundTrack(satrec, start, minutes = 90, stepSec = 30) {
  const coords = [];
  for (let s = 0; s <= minutes * 60; s += stepSec) {
    const p = positionAt(satrec, new Date(start.getTime() + s * 1000));
    if (p) coords.push([p.lon, p.lat]);
  }
  return splitLineAtAntimeridian(coords);
}

function elevationDeg(pos, observer, date) {
  const ecf = eciToEcf(pos.eci, gstime(date));
  const look = ecfToLookAngles({ longitude: (observer.lon * Math.PI) / 180, latitude: (observer.lat * Math.PI) / 180, height: 0 }, ecf);
  return (look.elevation * 180) / Math.PI;
}

/**
 * Passes whose footprint (disk of diameter swathKm centred on the sub-satellite point) covers `observer`.
 * Adaptive step: coarse when far from the target, fine inside the window; edges are refined by bisection.
 * @returns {{start:Date,end:Date,tca:Date,minDistKm:number,maxElevationDeg:number}[]}
 */
export function predictPasses(satrec, swathKm, observer, from = new Date(), hours = 24) {
  const half = swathKm / 2;
  const endMs = from.getTime() + hours * 3600_000;
  const dist = (ms) => {
    const p = positionAt(satrec, new Date(ms));
    return p ? haversineKm(observer.lat, observer.lon, p.lat, p.lon) : Infinity;
  };
  const refine = (outMs, inMs) => {
    let a = outMs;
    let b = inMs; // a: outside, b: inside
    for (let i = 0; i < 12 && Math.abs(b - a) > 1000; i++) {
      const m = (a + b) / 2;
      if (dist(m) <= half) b = m;
      else a = m;
    }
    return b;
  };

  const passes = [];
  let t = from.getTime();
  let prevT = t;
  let inside = false;
  let cur = null;

  while (t <= endMs) {
    const d = dist(t);
    if (d <= half && !inside) {
      inside = true;
      const start = prevT === t ? t : refine(prevT, t);
      cur = { startMs: start, minD: d, tcaMs: t, maxEl: -90 };
    }
    if (inside) {
      if (d < cur.minD) {
        cur.minD = d;
        cur.tcaMs = t;
      }
      const p = positionAt(satrec, new Date(t));
      if (p) cur.maxEl = Math.max(cur.maxEl, elevationDeg(p, observer, new Date(t)));
      if (d > half) {
        inside = false;
        const end = refine(t, prevT);
        passes.push({ start: new Date(cur.startMs), end: new Date(end), tca: new Date(cur.tcaMs), minDistKm: cur.minD, maxElevationDeg: cur.maxEl });
        cur = null;
      }
    }
    prevT = t;
    // LEO sub-satellite ground speed ≈ 7 km/s: never step further than the time to reach the footprint edge.
    const stepS = inside ? 10 : Math.min(180, Math.max(10, ((d - half) / 7.5) * 0.8));
    t += stepS * 1000;
  }
  if (inside && cur) passes.push({ start: new Date(cur.startMs), end: new Date(endMs), tca: new Date(cur.tcaMs), minDistKm: cur.minD, maxElevationDeg: cur.maxEl });
  return passes;
}

/** Age of the element set in days (SGP4 accuracy degrades quickly: callers should refuse very old TLEs). */
export function tleAgeDays(satrec, now = new Date()) {
  const jdNow = now.getTime() / 86400000 + 2440587.5;
  return jdNow - (satrec.jdsatepoch + (satrec.jdsatepochF || 0));
}
