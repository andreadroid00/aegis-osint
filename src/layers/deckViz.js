// deck.gl visuals ("data as light"). Pure builders: (features, frame) => deck layers. `frame` comes from core/deck.js.
import { ScatterplotLayer, ColumnLayer, PathLayer } from '@deck.gl/layers';
import { H3HexagonLayer, TripsLayer } from '@deck.gl/geo-layers';

const hex = (h, a = 255) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
};
const pos = d => d.geometry.coordinates;
const wave = (t, period, offset = 0) => (((t / period + offset) % 1) + 1) % 1; // 0..1 sawtooth

const FIRE = { extreme: hex('#ff4a5e'), high: hex('#ff6b1a'), moderate: hex('#ffb020') };
const fireColor = (d, a = 235) => [...(FIRE[d.properties.sev] || FIRE.moderate).slice(0, 3), a];

/** FIRMS hotspots: glowing columns (height = FRP) with a soft pulse. */
export function firmsViz(features, f) {
  const frp = d => Math.min(Number(d.properties.frp) || 10, 220);
  if (f.perf) {
    return [new ScatterplotLayer({ id: 'firms-deck', data: features, getPosition: pos, getRadius: d => 2.5 + frp(d) * 0.05, radiusUnits: 'pixels', getFillColor: d => fireColor(d, 210), pickable: true })];
  }
  const pulse = 1 + 0.28 * Math.sin(f.t * 2.2);
  return [
    new ScatterplotLayer({ id: 'firms-glow', data: features, getPosition: pos, getRadius: d => 6 + frp(d) * 0.1, radiusUnits: 'pixels', radiusScale: pulse, getFillColor: d => fireColor(d, 55), pickable: false, parameters: { depthWriteEnabled: false } }),
    new ColumnLayer({ id: 'firms-deck', data: features, getPosition: pos, diskResolution: 6, radius: 5500, extruded: true, getElevation: d => frp(d) * 280, getFillColor: d => fireColor(d, 220), pickable: true, material: { ambient: 0.8, diffuse: 0.5, shininess: 24, specularColor: [255, 190, 120] } })
  ];
}

/** GPS jamming: translucent H3 hexagons, extruded by interference percentage. */
export function gpsjamViz(features, f) {
  return [
    new H3HexagonLayer({
      id: 'gpsjam-deck',
      data: features,
      getHexagon: d => d.properties.hex,
      extruded: !f.perf,
      elevationScale: 1,
      getElevation: d => (Number(d.properties.pct) || 5) * 420,
      coverage: 0.94,
      filled: true,
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 1,
      getFillColor: d => (d.properties.level === 'high' ? [255, 74, 94, f.perf ? 120 : 105] : [255, 176, 32, 70]),
      getLineColor: d => (d.properties.level === 'high' ? [255, 74, 94, 210] : [255, 176, 32, 150]),
      material: false,
      pickable: true
    })
  ];
}

/** Conflict hotspots: solid core + rings that expand and fade. */
export function conflictsViz(features, f) {
  const base = d => 4 + Math.min(Number(d.properties.count) || 1, 20) * 0.55;
  const core = new ScatterplotLayer({ id: 'conflicts-deck', data: features, getPosition: pos, getRadius: base, radiusUnits: 'pixels', getFillColor: hex('#b98cff', 215), stroked: true, getLineColor: hex('#e6f1fa', 230), lineWidthUnits: 'pixels', getLineWidth: 1, pickable: true });
  if (f.perf) return [core];
  const rings = [0, 1 / 3, 2 / 3].map((o, i) => {
    const k = wave(f.t, 3.6, o);
    return new ScatterplotLayer({ id: `conflicts-ring-${i}`, data: features, getPosition: pos, getRadius: base, radiusUnits: 'pixels', radiusScale: 1 + k * 3.4, filled: false, stroked: true, lineWidthUnits: 'pixels', getLineWidth: 1.6, getLineColor: hex('#b98cff', 255), opacity: (1 - k) * 0.85, pickable: false });
  });
  return [...rings, core];
}

/** Earthquakes: dot sized by magnitude + concentric waves for M >= 4. */
export function quakesViz(features, f) {
  const mag = d => Number(d.properties.mag) || 2.5;
  const r = d => 2.5 + (mag(d) - 2) * 2.4;
  const color = d => (mag(d) >= 5 ? hex('#ff4a5e', 225) : hex('#ffb020', 215));
  const dots = new ScatterplotLayer({ id: 'quakes-deck', data: features, getPosition: pos, getRadius: r, radiusUnits: 'pixels', getFillColor: color, stroked: true, getLineColor: [255, 255, 255, 210], lineWidthUnits: 'pixels', getLineWidth: 0.8, pickable: true });
  if (f.perf) return [dots];
  const big = features.filter(d => mag(d) >= 4);
  const waves = [0, 0.5].map((o, i) => {
    const k = wave(f.t, 2.8, o);
    return new ScatterplotLayer({ id: `quakes-wave-${i}`, data: big, getPosition: pos, getRadius: r, radiusUnits: 'pixels', radiusScale: 1 + k * 4.2, filled: false, stroked: true, lineWidthUnits: 'pixels', getLineWidth: 1.4, getLineColor: d => color(d).slice(0, 3).concat(255), opacity: (1 - k) * 0.8, pickable: false });
  });
  return [...waves, dots];
}

// ---- subsea cables: light pulses running along the fibre ----
const PERIOD_KM = 26000;
const km = (a, b) => {
  const R = 6371;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const hash01 = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};
let tripCache = { src: null, paths: [] };

/** GeoJSON (Multi)LineStrings -> [{ path, ts, color }] with continuous longitudes and km-based timestamps. */
export function buildCablePaths(fc) {
  if (tripCache.src === fc) return tripCache.paths;
  const out = [];
  for (const [fi, feat] of (fc?.features || []).entries()) {
    const g = feat.geometry;
    const lines = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
    for (const [li, line] of lines.entries()) {
      if (line.length < 2) continue;
      const path = [line[0].slice(0, 2)];
      const ts = [0];
      let acc = 0;
      for (let i = 1; i < line.length; i++) {
        let lon = line[i][0];
        const prev = path[i - 1][0];
        while (lon - prev > 180) lon -= 360; // unwrap the antimeridian so the segment stays short
        while (lon - prev < -180) lon += 360;
        const p = [lon, line[i][1]];
        acc += km(path[i - 1], p);
        path.push(p);
        ts.push(acc);
      }
      if (acc < 150) continue;
      const off = hash01(`${feat.properties?.id ?? fi}:${li}`) * Math.max(0, PERIOD_KM - acc);
      out.push({ path, ts: ts.map(v => v + off), color: feat.properties?.color || '#5aa9ff' });
    }
  }
  tripCache = { src: fc, paths: out };
  return out;
}

export function cablesViz(fc, f) {
  if (f.perf || f.still) return [];
  const paths = buildCablePaths(fc);
  if (!paths.length) return [];
  return [
    new TripsLayer({
      id: 'cables-pulse',
      data: paths,
      getPath: d => d.path,
      getTimestamps: d => d.ts,
      getColor: d => hex(/^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#5aa9ff', 255).slice(0, 3),
      currentTime: (f.t * 1400) % PERIOD_KM,
      trailLength: 1100,
      fadeTrail: true,
      widthUnits: 'pixels',
      widthMinPixels: 2.2,
      capRounded: true,
      jointRounded: true,
      opacity: 0.95,
      pickable: false
    })
  ];
}

/** Fading trail of the tracked target: PathLayer with an alpha gradient from tail (transparent) to head (opaque). */
export function trailViz(line, color = '#2bff88') {
  if (!line || line.length < 2) return [];
  const [r, g, b] = hex(color);
  const n = line.length;
  return [
    new PathLayer({
      id: 'trail-deck',
      data: [{ path: line }],
      getPath: d => d.path,
      getColor: () => line.map((_, i) => [r, g, b, Math.round(30 + (225 * i) / (n - 1))]),
      widthUnits: 'pixels',
      getWidth: 3.2,
      capRounded: true,
      jointRounded: true,
      pickable: false
    })
  ];
}
