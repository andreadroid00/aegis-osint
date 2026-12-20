import { ctx } from '../core/ctx.js';
import { registerTool } from '../core/tools.js';
import { store } from '../core/store.js';
import { addLayer, upsertGeoJson, EMPTY_FC } from '../core/layerKit.js';
import { circleFeature, haversineKm, minPathDistanceKm, destination } from '../lib/geo.js';
import { maplibregl } from '../core/map.js';
import { cableTools } from './cables.js';
import { computePasses } from './satellites.js';
import { runCascade, showAiMarkdown } from '../ui/aiPanel.js';
import { openDossier, closeDossier, activeDossier } from '../ui/dossier.js';
import { setOpen } from '../ui/panels.js';
import { areaContext } from '../ui/areaBriefing.js';
import * as registry from '../core/layerRegistry.js';

const MIN_KM = 20;
const MAX_KM = 1000;
let sim = null; // { lon, lat, radius, handle, ctl, hits }
let zone = EMPTY_FC;
let hitCables = EMPTY_FC;
let throttle = 0;

export function setTool(tool) {
  store.set({ tool });
  ctx.map.getCanvas().style.cursor = tool ? 'crosshair' : '';
  if (!tool) clear();
  ctx.log(tool ? 'WHAT-IF ATTIVO: CLICCA SU UNO STRETTO O UN CAVO, TRASCINA LA MANIGLIA PER IL RAGGIO' : 'WHAT-IF DISATTIVATO', tool ? 'warn' : 'info');
}

function clear() {
  zone = EMPTY_FC;
  hitCables = EMPTY_FC;
  ctx.map.getSource('whatif-zone')?.setData(EMPTY_FC);
  ctx.map.getSource('whatif-cables')?.setData(EMPTY_FC);
  sim?.handle?.remove();
  if (sim && activeDossier()?.id === 'whatif') closeDossier();
  sim = null;
}

/** Cables that enter the circle (segments are sampled every ~25 km, so long spans between vertices are caught too). */
export function cablesInRadius(lat, lon, radiusKm, fc = cableTools.data()) {
  const feats = (fc?.features || []).filter((f) => minPathDistanceKm(lat, lon, f.geometry) <= radiusKm);
  const names = [...new Set(feats.map((f) => f.properties?.name || f.properties?.id).filter(Boolean))];
  return { feats, names };
}

function redraw() {
  const s = sim;
  zone = { type: 'FeatureCollection', features: [circleFeature(s.lon, s.lat, s.radius, {}, 72)] };
  ctx.map.getSource('whatif-zone')?.setData(zone);
  const { feats, names } = cablesInRadius(s.lat, s.lon, s.radius);
  s.cables = names;
  hitCables = { type: 'FeatureCollection', features: feats };
  ctx.map.getSource('whatif-cables')?.setData(hitCables);
  const [hx, hy] = destination(s.lon, s.lat, 90, s.radius);
  s.handle?.setLngLat([hx, hy]);
}

function context() {
  const s = sim;
  const a = areaContext(s.lat, s.lon, s.radius);
  const passes = computePasses({ lon: s.lon, lat: s.lat }).length;
  const outages = (registry.get('outages')?.getData?.()?.features || [])
    .filter((f) => haversineKm(s.lat, s.lon, f.geometry.coordinates[1], f.geometry.coordinates[0]) <= s.radius + 400)
    .map((f) => f.properties.name);
  return { ...a, passes, outages };
}

function build() {
  const s = sim;
  const c = context();
  s.last = c;
  const k = c.counts;
  return {
    title: `WHAT-IF // R=${Math.round(s.radius)} KM`,
    badge: 'SIM',
    rows: [
      ['CENTRO', `${s.lat.toFixed(2)}°, ${s.lon.toFixed(2)}°`],
      ['CAVI NEL RAGGIO', `${s.cables.length}${s.cables.length ? ` · ${s.cables.slice(0, 4).join(', ')}` : ''}`, s.cables.length ? '#ff4a5e' : ''],
      ['VELIVOLI (FEED)', `${k.aircraft} (${k.militaryAircraft} MIL)`],
      ['NAVI AIS (TILE)', `${k.ships} (${k.militaryShips} MIL/SAR)`],
      ['HOTSPOT / GPS JAM', `${k.thermal} / ${k.gpsJamCells}`],
      ['SISMI M≥4 (7G)', `${k.quakes}`],
      ['OUTAGE VICINI', c.outages.length ? c.outages.join(', ') : 'nessuno', c.outages.length ? '#ffb020' : ''],
      ['PASSAGGI SAT 24H', `${c.passes}`]
    ],
    extra: [['NOTA', 'Voli: solo area coperta dal feed ADS-B; navi: solo tile AIS caricate; cavi: tracciato campionato ogni ~25 km']],
    actions: [
      { id: 'ai', label: 'ANALISI AI' },
      { id: 'minus', label: 'R −50' },
      { id: 'plus', label: 'R +50' }
    ]
  };
}

async function runAi() {
  const c = sim.last || context();
  setOpen('intel-panel', true);
  const k = c.counts;
  const data = await runCascade({
    lat: sim.lat,
    lon: sim.lon,
    radiusKm: Math.round(sim.radius),
    cables: sim.cables.slice(0, 8),
    shipsCount: k.ships,
    milShips: k.militaryShips,
    airCount: k.aircraft,
    thermal: k.thermal,
    gpsJamCells: k.gpsJamCells,
    outages: c.outages,
    passes: c.passes
  });
  if (data) showAiMarkdown(data.reply);
}

export function startWhatIf(lon, lat, radius = 140) {
  clear();
  sim = { lon, lat, radius, cables: [], handle: null, ctl: null };
  const el = document.createElement('div');
  el.className = 'whatif-handle';
  el.title = 'Trascina per cambiare il raggio';
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', 'Raggio della simulazione');
  const [hx, hy] = destination(lon, lat, 90, radius);
  sim.handle = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([hx, hy]).addTo(ctx.map);
  sim.handle.on('drag', () => {
    const p = sim.handle.getLngLat();
    sim.radius = Math.min(MAX_KM, Math.max(MIN_KM, haversineKm(sim.lat, sim.lon, p.lat, p.lng)));
    redraw();
    const now = performance.now();
    if (now - throttle > 150) {
      throttle = now;
      sim.ctl?.update();
    }
  });
  sim.handle.on('dragend', () => {
    redraw();
    sim.ctl?.update();
  });
  redraw();
  sim.ctl = openDossier({
    id: 'whatif',
    coords: [lon, lat],
    keepView: true,
    build,
    onAction: (a) => {
      if (a === 'ai') runAi();
      if (a === 'plus' || a === 'minus') {
        sim.radius = Math.min(MAX_KM, Math.max(MIN_KM, sim.radius + (a === 'plus' ? 50 : -50)));
        redraw();
      }
    },
    onClose: () => {
      if (!sim) return;
      const s = sim;
      sim = null;
      s.handle?.remove();
      zone = hitCables = EMPTY_FC;
      ctx.map.getSource('whatif-zone')?.setData(EMPTY_FC);
      ctx.map.getSource('whatif-cables')?.setData(EMPTY_FC);
    }
  });
  ctx.log(`WHAT-IF @ ${lat.toFixed(2)}, ${lon.toFixed(2)} R=${radius}km`, 'warn');
}

export default {
  id: 'whatif',
  hidden: true,
  group: 'tool',
  init() {
    this.onStyleReload();
    registerTool('whatif', (e) => startWhatIf(e.lngLat.lng, e.lngLat.lat, sim?.radius || 140));
  },
  onStyleReload() {
    upsertGeoJson(ctx.map, 'whatif-zone', zone);
    upsertGeoJson(ctx.map, 'whatif-cables', hitCables);
    addLayer(ctx.map, { id: 'whatif-fill', type: 'fill', source: 'whatif-zone', paint: { 'fill-color': '#ffb800', 'fill-opacity': 0.14 } }, 'tools');
    addLayer(ctx.map, { id: 'whatif-line', type: 'line', source: 'whatif-zone', paint: { 'line-color': '#ffb800', 'line-width': 2.5, 'line-dasharray': [3, 2] } }, 'tools');
    addLayer(ctx.map, { id: 'whatif-cables-layer', type: 'line', source: 'whatif-cables', paint: { 'line-color': '#ff4a5e', 'line-width': 3.2, 'line-opacity': 0.95 } }, 'tools');
  }
};
