import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import { addLayer, upsertGeoJson } from '../core/layerKit.js';

export function buildTerminatorGeoJSON(date = new Date()) {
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
  const subsolarLon = ((((ra - gmst) * 15 + 540) % 360) + 360) % 360 - 180;
  const coords = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    const ha = (lon - subsolarLon) * rad;
    const lat = Math.abs(dec) < 0.05 ? (Math.cos(ha) >= 0 ? -89.9 : 89.9) : Math.atan(-Math.cos(ha) / Math.tan(dec * rad)) * deg;
    coords.push([lon, Number(lat.toFixed(3))]);
  }
  const pole = dec >= 0 ? -90 : 90;
  coords.push([180, pole], [-180, pole], coords[0]);
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } }] };
}

function paint() {
  const light = store.get().theme === 'light';
  return { 'fill-color': light ? '#0f172a' : '#010308', 'fill-opacity': light ? 0.24 : 0.44 };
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
  },
  init() {
    this.onStyleReload();
  },
  setVisible(_c, v) {
    if (ctx.map.getLayer('terminator-layer')) ctx.map.setLayoutProperty('terminator-layer', 'visibility', v ? 'visible' : 'none');
  },
  refresh() {
    ctx.map.getSource('terminator')?.setData(buildTerminatorGeoJSON());
  }
};
