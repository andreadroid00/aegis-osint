import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import { addLayer, upsertGeoJson } from '../core/layerKit.js';
import { circleGeometry } from '../lib/geo.js';

/** Sub-solar point (degrees) for a date: low-precision solar position (good to ~0.01°, plenty for shading). */
export function subsolarPoint(date = new Date()) {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const jd = date.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = (q + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad)) % 360;
  const e = 23.439 - 0.00000036 * d;
  const dec = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ra = (Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg) / 15;
  const lon = (((((ra - gmst) * 15 + 540) % 360) + 360) % 360) - 180;
  return { lat: dec, lon };
}

/** Sun elevation below -x degrees  <=>  angular distance from the anti-solar point < 90 - x degrees. */
export const TWILIGHT_BANDS_DEG = [0, 6, 12, 18]; // night, civil/nautical/astronomical depth

/** Night side as 4 nested polygons (terminator + twilight depths) so the edge fades instead of cutting. First = terminator. */
export function buildTerminatorGeoJSON(date = new Date()) {
  const sun = subsolarPoint(date);
  const anti = { lon: sun.lon + 180, lat: -sun.lat };
  return {
    type: 'FeatureCollection',
    features: TWILIGHT_BANDS_DEG.map((x, band) => ({
      type: 'Feature',
      properties: { band },
      geometry: circleGeometry(anti.lon, anti.lat, (Math.min(89.95, 90 - x) * Math.PI * 6371.0088) / 180, 144)
    }))
  };
}

function paint() {
  const light = store.get().theme === 'light';
  // bands stack: the deeper into the night, the more of them overlap
  return { 'fill-color': light ? '#0f172a' : '#010308', 'fill-opacity': ['match', ['get', 'band'], 0, light ? 0.1 : 0.2, light ? 0.06 : 0.11] };
}

// City lights on the night side: OSM city/town points from the basemap tiles, kept only where `within` the night polygon.
// (A black-marble raster cannot be masked or additively blended natively in MapLibre; this stays vector, free and key-less.)
const lightsFilter = () => ['all', ['in', ['get', 'class'], ['literal', ['city', 'town']]], ['within', buildTerminatorGeoJSON().features[0].geometry]];

function ensureLights() {
  const map = ctx.map;
  if (!map.getSource('openmaptiles') || map.getLayer('night-lights')) return;
  addLayer(
    map,
    {
      id: 'night-lights',
      type: 'circle',
      source: 'openmaptiles',
      'source-layer': 'place',
      minzoom: 1.5,
      filter: lightsFilter(),
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, 1.6, 5, 3.2, 9, 6],
        'circle-color': '#ffd98a',
        'circle-blur': 0.85,
        'circle-opacity': ['interpolate', ['linear'], ['zoom'], 1.5, 0.45, 5, 0.85]
      }
    },
    'terminator'
  );
}

export default {
  id: 'terminator',
  label: 'DAY / NIGHT',
  icon: '◐',
  group: 'mode',
  defaultVisible: false,
  refreshEvery: 60_000,
  onStyleReload() {
    upsertGeoJson(ctx.map, 'terminator', buildTerminatorGeoJSON());
    addLayer(ctx.map, { id: 'terminator-layer', type: 'fill', source: 'terminator', paint: paint() }, 'terminator');
    ensureLights();
  },
  init() {
    this.onStyleReload();
  },
  onTheme() {
    const p = paint();
    for (const [k, v] of Object.entries(p)) if (ctx.map.getLayer('terminator-layer')) ctx.map.setPaintProperty('terminator-layer', k, v);
  },
  setVisible(_c, v) {
    for (const id of ['terminator-layer', 'night-lights']) if (ctx.map.getLayer(id)) ctx.map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none');
  },
  refresh() {
    ctx.map.getSource('terminator')?.setData(buildTerminatorGeoJSON());
    if (ctx.map.getLayer('night-lights')) ctx.map.setFilter('night-lights', lightsFilter());
  }
};
