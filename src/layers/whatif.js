import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import { addLayer, upsertGeoJson, EMPTY_FC } from '../core/layerKit.js';
import { circleFeature, haversineKm, minVertexDistanceKm } from '../lib/geo.js';
import { html } from '../lib/escape.js';
import { cableTools } from './cables.js';
import { aircraftTools } from './aircraft.js';
import { shipTools } from './ships.js';
import { runCascade, showAiHtml, showAiMarkdown } from '../ui/aiPanel.js';

const RADIUS_KM = 140;
let lastZone = EMPTY_FC;

export function setTool(tool) {
  store.set({ tool });
  ctx.map.getCanvas().style.cursor = tool ? 'crosshair' : '';
  if (!tool) {
    lastZone = EMPTY_FC;
    ctx.map.getSource('whatif-zone')?.setData(EMPTY_FC);
  }
  ctx.log(tool ? 'WHAT-IF SIMULATOR ACTIVE: CLICK ANY STRAIT OR CABLE ON MAP' : 'WHAT-IF SIMULATOR OFF', tool ? 'warn' : 'info');
}

async function simulate(lon, lat) {
  lastZone = { type: 'FeatureCollection', features: [circleFeature(lon, lat, RADIUS_KM, {}, 72)] };
  ctx.map.getSource('whatif-zone')?.setData(lastZone);

  const cables = [];
  for (const f of cableTools.data()?.features || []) {
    const name = f.properties?.name || f.properties?.id;
    if (name && !cables.includes(name) && minVertexDistanceKm(lat, lon, f.geometry) <= RADIUS_KM) cables.push(name);
  }
  const ships = shipTools.within(lat, lon, RADIUS_KM, haversineKm);
  const air = aircraftTools.within(lat, lon, RADIUS_KM, haversineKm).length;

  const summary = (extra = '') => html`
    <div class="ai-h3">SIMULAZIONE WHAT-IF (${lat.toFixed(2)}°, ${lon.toFixed(2)}° · R=${RADIUS_KM} KM)</div>
    • <b>Cavi sottomarini nel raggio (${cables.length}):</b> ${cables.slice(0, 8).join(', ') || 'Nessun cavo dorsale rilevato'}<br>
    • <b>Unità navali AIS visibili:</b> ${ships.total} totali (${ships.mil} militari/SAR)<br>
    • <b>Velivoli nel settore:</b> ${air}<br><br>${extra}`;

  showAiHtml(summary(html`<span style="color:var(--cyan);">Elaborazione scenario strategico AI in corso...</span>`));
  ctx.log(`WHAT-IF @ ${lat.toFixed(2)}, ${lon.toFixed(2)} -> CABLES:${cables.length} SHIPS:${ships.total} AIR:${air}`, 'warn');

  const data = await runCascade({ lat, lon, radiusKm: RADIUS_KM, cables: cables.slice(0, 8), shipsCount: ships.total, milShips: ships.mil, airCount: air });
  if (data) showAiMarkdown(data.reply);
  else showAiHtml(summary(html`<span style="color:var(--amber);">Analisi AI non disponibile al momento.</span>`));
}

export default {
  id: 'whatif',
  hidden: true,
  group: 'tool',
  init() {
    this.onStyleReload();
    ctx.onToolClick = e => simulate(e.lngLat.lng, e.lngLat.lat);
  },
  onStyleReload() {
    upsertGeoJson(ctx.map, 'whatif-zone', lastZone);
    addLayer(ctx.map, { id: 'whatif-fill', type: 'fill', source: 'whatif-zone', paint: { 'fill-color': '#ffb800', 'fill-opacity': 0.18 } }, 'tools');
    addLayer(ctx.map, { id: 'whatif-line', type: 'line', source: 'whatif-zone', paint: { 'line-color': '#ffb800', 'line-width': 2.5, 'line-dasharray': [3, 2] } }, 'tools');
  }
};
