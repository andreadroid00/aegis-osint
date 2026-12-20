// Areas of interest: storage, drawing tool, map rendering, and notification dispatch.
import { every } from './scheduler.js';
import { ctx } from './ctx.js';
import { store } from './store.js';
import { registerTool } from './tools.js';
import { addLayer, upsertGeoJson, EMPTY_FC } from './layerKit.js';
import { circleFeature, haversineKm } from '../lib/geo.js';
import { normalizeAoi, evaluateAoi, DEFAULT_CONDITIONS } from '../lib/aoi.js';
import { aircraftTools } from '../layers/aircraft.js';
import * as registry from './layerRegistry.js';

const KEY = 'aegis_aoi';
const SEEN = 'aegis_aoi_seen';
const SEEN_TTL = 24 * 3600_000;
let list = [];
let draft = null; // { mode:'circle'|'polygon', pts:[[lon,lat]...] }
const listeners = new Set();
export const onAoiChange = (fn) => listeners.add(fn);
export const getAois = () => list;

const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* quota */
  }
  paint();
  listeners.forEach((fn) => fn(list));
};

function load() {
  try {
    list = (JSON.parse(localStorage.getItem(KEY)) || []).map(normalizeAoi).filter(Boolean);
  } catch {
    list = [];
  }
}

const toFeature = (a) =>
  a.shape.type === 'circle'
    ? circleFeature(a.shape.lon, a.shape.lat, a.shape.radiusKm, { id: a.id, enabled: a.enabled }, 72)
    : { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...a.shape.ring, a.shape.ring[0]]] }, properties: { id: a.id, enabled: a.enabled } };

function paint() {
  const map = ctx.map;
  if (!map?.getSource('aoi')) return;
  map.getSource('aoi').setData({ type: 'FeatureCollection', features: list.map(toFeature) });
  const d = draftFeatures();
  map.getSource('aoi-draft').setData({ type: 'FeatureCollection', features: d });
}

function draftFeatures() {
  if (!draft?.pts.length) return [];
  const pts = draft.pts;
  const f = [];
  if (draft.mode === 'circle' && pts.length === 2) f.push(circleFeature(pts[0][0], pts[0][1], Math.max(1, haversineKm(pts[0][1], pts[0][0], pts[1][1], pts[1][0])), {}, 72));
  if (draft.mode === 'polygon')
    f.push(
      pts.length >= 3
        ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] }, properties: {} }
        : { type: 'Feature', geometry: { type: 'LineString', coordinates: pts }, properties: {} }
    );
  for (const p of pts) f.push({ type: 'Feature', geometry: { type: 'Point', coordinates: p }, properties: {} });
  return f;
}

export function addAoi(shape, name) {
  const a = normalizeAoi({ id: `aoi-${Date.now().toString(36)}`, name: name || `AOI ${list.length + 1}`, shape, conditions: DEFAULT_CONDITIONS });
  if (!a) return null;
  list.push(a);
  save();
  return a;
}
export function updateAoi(id, patch) {
  const a = list.find((x) => x.id === id);
  if (!a) return;
  Object.assign(a, patch);
  if (patch.conditions) a.conditions = { ...a.conditions, ...patch.conditions };
  save();
  check();
}
export function removeAoi(id) {
  list = list.filter((a) => a.id !== id);
  save();
}

/** Start drawing. Circle: click centre, click edge. Polygon: click vertices, then "Invio"/double click. */
export function startDraw(mode, done) {
  draft = { mode, pts: [], done };
  store.set({ tool: 'aoi' });
  ctx.map.getCanvas().style.cursor = 'crosshair';
  ctx.toast?.(mode === 'circle' ? 'AOI: clicca il centro, poi un punto sul bordo (Esc annulla)' : 'AOI: clicca i vertici, doppio clic o Invio per chiudere (Esc annulla)');
  paint();
}
export function cancelDraw() {
  if (!draft) return;
  draft = null;
  if (store.get().tool === 'aoi') store.set({ tool: null });
  ctx.map.getCanvas().style.cursor = '';
  paint();
}
function finishDraw() {
  if (!draft) return;
  const { mode, pts, done } = draft;
  let shape = null;
  if (mode === 'circle' && pts.length === 2)
    shape = { type: 'circle', lon: pts[0][0], lat: pts[0][1], radiusKm: Math.max(1, Math.round(haversineKm(pts[0][1], pts[0][0], pts[1][1], pts[1][0]))) };
  if (mode === 'polygon' && pts.length >= 3) shape = { type: 'polygon', ring: pts };
  cancelDraw();
  if (!shape) return ctx.toast?.('AOI non valida: forma incompleta');
  done?.(addAoi(shape));
}

// ---- notifications ----
const readSeen = () => {
  try {
    const o = JSON.parse(localStorage.getItem(SEEN)) || {};
    const now = Date.now();
    return Object.fromEntries(Object.entries(o).filter(([, t]) => now - t < SEEN_TTL));
  } catch {
    return {};
  }
};
export const notificationSupport = () => ('Notification' in window ? Notification.permission : 'unsupported');
export const askNotificationPermission = () =>
  'Notification' in window && Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(notificationSupport());

let primed = false;
export function check() {
  if (!list.length) return;
  if (store.get().timeline?.t != null) return; // never notify about archived data
  const data = {
    fusion: store.get().fusion || [],
    aircraft: aircraftTools.notable(),
    firms: registry.get('firms')?.getData?.()?.features || [],
    quakes: registry.get('earthquakes')?.getData?.()?.features || []
  };
  const seen = readSeen();
  const fresh = [];
  for (const a of list) for (const e of evaluateAoi(a, data)) if (!seen[e.key]) fresh.push({ ...e, aoi: a.name });
  if (!fresh.length) return;
  for (const e of fresh) seen[e.key] = Date.now();
  try {
    localStorage.setItem(SEEN, JSON.stringify(seen));
  } catch {
    /* quota */
  }
  if (!primed) {
    // First pass after load: the situation that already exists is marked as seen, not announced.
    primed = true;
    return;
  }
  for (const e of fresh.slice(0, 5)) {
    const msg = `${e.aoi}: ${e.title} — ${e.body}`;
    ctx.log(`AOI // ${msg}`, 'warn');
    ctx.toast?.(msg, { onClick: () => ctx.map.flyTo({ center: [e.lon, e.lat], zoom: Math.max(ctx.map.getZoom(), 5), speed: 1.2 }) });
    if (notificationSupport() === 'granted') {
      try {
        new Notification(`AEGIS · ${e.aoi}`, { body: `${e.title} — ${e.body}`, tag: e.key });
      } catch {
        /* some mobile browsers only allow service-worker notifications */
      }
    }
  }
}

export function initAoi() {
  load();
  registerTool('aoi', (e) => {
    if (!draft) return;
    draft.pts.push([e.lngLat.lng, e.lngLat.lat]);
    paint();
    if (draft.mode === 'circle' && draft.pts.length === 2) finishDraw();
  });
  ctx.map.on('dblclick', (e) => {
    if (draft?.mode === 'polygon') {
      e.preventDefault();
      draft.pts.pop(); // the dblclick's second click added a duplicate vertex
      finishDraw();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!draft) return;
    if (e.key === 'Escape') cancelDraw();
    if (e.key === 'Enter' && draft.mode === 'polygon') finishDraw();
  });
  store.subscribe((_s, patch) => (patch.fusion || patch.stats) && check());
  every('aoi-check', check, 30_000);
  const mount = () => {
    upsertGeoJson(ctx.map, 'aoi', EMPTY_FC);
    upsertGeoJson(ctx.map, 'aoi-draft', EMPTY_FC);
    addLayer(ctx.map, { id: 'aoi-fill', type: 'fill', source: 'aoi', paint: { 'fill-color': '#00e5ff', 'fill-opacity': ['case', ['get', 'enabled'], 0.07, 0.02] } }, 'tools');
    addLayer(
      ctx.map,
      {
        id: 'aoi-line',
        type: 'line',
        source: 'aoi',
        paint: { 'line-color': '#00e5ff', 'line-width': 1.6, 'line-dasharray': [4, 3], 'line-opacity': ['case', ['get', 'enabled'], 0.9, 0.35] }
      },
      'tools'
    );
    addLayer(
      ctx.map,
      { id: 'aoi-draft-fill', type: 'fill', source: 'aoi-draft', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#ffb020', 'fill-opacity': 0.12 } },
      'tools'
    );
    addLayer(
      ctx.map,
      { id: 'aoi-draft-line', type: 'line', source: 'aoi-draft', filter: ['!=', '$type', 'Point'], paint: { 'line-color': '#ffb020', 'line-width': 2, 'line-dasharray': [2, 2] } },
      'tools'
    );
    addLayer(
      ctx.map,
      {
        id: 'aoi-draft-pts',
        type: 'circle',
        source: 'aoi-draft',
        filter: ['==', '$type', 'Point'],
        paint: { 'circle-radius': 4, 'circle-color': '#ffb020', 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff' }
      },
      'tools'
    );
    paint();
  };
  mount();
  ctx.map.on('style.load', mount);
}
