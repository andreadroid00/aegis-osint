// Trail / projection of the tracked target and camera lock. Rendered as MapLibre line layers.
import { ctx } from './ctx.js';
import { store } from './store.js';
import { addLayer, upsertGeoJson, EMPTY_FC } from './layerKit.js';
import { lineFeature, projectNm } from '../lib/geo.js';
import * as history from './trackHistory.js';
import { registerDeck, requestDeck } from './deck.js';
import { lazyViz } from '../layers/deckLazy.js';

const trailViz = lazyViz('trailViz');

let trailLine = null;
let trailColor = '#2bff88';
let deckReady = false;

export function ensureTacticalLayers() {
  const map = ctx.map;
  if (!deckReady) {
    deckReady = true;
    // fading gradient trail via deck.gl; the plain MapLibre line below is the performance-mode fallback
    registerDeck('tactical-trail', { visible: true, build: (f) => (f.perf ? [] : trailViz(trailLine, trailColor)) });
    store.subscribe((_s, patch) => patch.perf !== undefined && render());
  }
  upsertGeoJson(map, 'tactical-trail', EMPTY_FC);
  upsertGeoJson(map, 'tactical-projection', EMPTY_FC);
  addLayer(
    map,
    {
      id: 'tactical-trail-layer',
      type: 'line',
      source: 'tactical-trail',
      paint: { 'line-color': ['coalesce', ['get', 'color'], '#00ff66'], 'line-width': 3, 'line-opacity': store.get().perf ? 0.95 : 0 }
    },
    'tactical'
  );
  addLayer(
    map,
    {
      id: 'tactical-projection-layer',
      type: 'line',
      source: 'tactical-projection',
      paint: { 'line-color': ['coalesce', ['get', 'color'], '#ffb800'], 'line-width': 2.6, 'line-dasharray': [2, 1.5], 'line-opacity': 0.94 }
    },
    'tactical'
  );
  render();
}

/** live = { coords, hdg, speedKn } from the owning layer (already interpolated), or null. */
export function render(live = null) {
  const map = ctx.map;
  if (!map?.getSource('tactical-trail')) return;
  const sel = store.get().tracked;
  if (!sel) {
    trailLine = null;
    requestDeck();
    map.getSource('tactical-trail').setData(EMPTY_FC);
    map.getSource('tactical-projection').setData(EMPTY_FC);
    return;
  }
  const coords = live?.coords || sel.coords;
  const hdg = live?.hdg ?? sel.hdg;
  const speed = live?.speedKn ?? sel.speedKn;
  const trail = [];
  const proj = [];

  if (sel.kind === 'air' && coords) {
    let line = history.get(sel.id).map((p) => [p[0], p[1]]);
    if (line.length >= 2) {
      const last = line[line.length - 1];
      if (Math.hypot(last[0] - coords[0], last[1] - coords[1]) > 0.0005) line.push(coords);
    } else if (speed > 20) {
      line = [projectNm(coords[0], coords[1], (Number(hdg) + 180) % 360, Math.max(speed * 0.45, 35)), coords];
    }
    const f = line.length >= 2 && lineFeature(line, { color: '#00ff66' });
    if (f) trail.push(f);
  }
  if (coords) {
    const nm = sel.kind === 'air' ? Math.max((speed || 400) * 1.1, 80) : speed > 0.2 ? Math.max(speed, 12) : 10;
    const f = lineFeature([coords, projectNm(coords[0], coords[1], hdg, nm)], { color: sel.kind === 'air' ? '#ffb800' : sel.color || '#00ff66' });
    if (f) proj.push(f);
  }
  const g = trail[0]?.geometry;
  trailLine = g ? (g.type === 'LineString' ? g.coordinates : g.coordinates[g.coordinates.length - 1]) : null; // MultiLineString: the segment that holds the head
  trailColor = trail[0]?.properties.color || '#2bff88';
  map.setPaintProperty('tactical-trail-layer', 'line-opacity', store.get().perf ? 0.95 : 0);
  requestDeck();
  map.getSource('tactical-trail').setData({ type: 'FeatureCollection', features: trail });
  map.getSource('tactical-projection').setData({ type: 'FeatureCollection', features: proj });
}

export function toggleTrack(target) {
  const cur = store.get().tracked;
  if (cur && cur.kind === target.kind && cur.id === target.id) {
    store.set({ tracked: null });
    render();
    ctx.log(`SCIA RIMOSSA: ${target.label}`);
    return false;
  }
  store.set({ tracked: target });
  if (target.kind === 'air') {
    history.record(target.id, target.coords[0], target.coords[1]);
    if (target.hex) history.fetchTrace(target.hex, target.id).then((ok) => ok && render());
  }
  render();
  ctx.log(`SCIA ATTIVA: ${target.label}`);
  return true;
}

export function updateTracked(patch) {
  const t = store.get().tracked;
  if (t) store.set({ tracked: { ...t, ...patch } });
}

export function toggleLock(target) {
  const cur = store.get().locked;
  if (cur && cur.kind === target.kind && cur.id === target.id) {
    store.set({ locked: null });
    ctx.log(`CAMERA UNLOCKED: ${target.label}`);
    return false;
  }
  store.set({ locked: target });
  if (target.coords) ctx.map.easeTo({ center: target.coords, duration: 350 });
  ctx.log(`CAMERA LOCKED -> ${target.label}`, 'warn');
  return true;
}

export function followLock(coords) {
  const l = store.get().locked;
  if (!l || !coords) return;
  store.set({ locked: { ...l, coords } });
  const c = ctx.map.getCenter();
  if (Math.hypot(c.lng - coords[0], c.lat - coords[1]) > 0.0005) ctx.map.easeTo({ center: coords, duration: 400 });
}

export function initLockRelease() {
  ctx.map.on('dragstart', () => {
    const l = store.get().locked;
    if (l) {
      store.set({ locked: null });
      ctx.log(`CAMERA LOCK RELEASED (${l.label})`);
    }
  });
}
