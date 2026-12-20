// Shareable views: the current map view, active layers, selected target and timeline instant live in `?v=`.
import { ctx } from './ctx.js';
import { store } from './store.js';
import * as registry from './layerRegistry.js';
import { every, cancel, debounce } from './scheduler.js';
import { viewUrl, viewFromLocation } from '../lib/urlState.js';
import { activeDossier } from '../ui/dossier.js';
import { aircraftTools } from '../layers/aircraft.js';
import { fusionTools, openFusionDossier } from '../layers/fusion.js';
import { seekInstant } from './timeline.js';
import { setGlobe } from './map.js';

export const sharedViewAtBoot = () => viewFromLocation(location);

export function currentView() {
  const m = ctx.map;
  const c = m.getCenter();
  const d = activeDossier();
  const tc = d?.popup?.getLngLat?.();
  const s = store.get();
  return {
    center: [c.lng, c.lat],
    zoom: m.getZoom(),
    bearing: m.getBearing(),
    pitch: m.getPitch(),
    globe: s.globe,
    layers: registry
      .all()
      .filter((l) => registry.isVisible(l.id) && !['whatif'].includes(l.id))
      .map((l) => l.id),
    target: d && tc && typeof d.id === 'string' ? { id: d.id, coords: [tc.lng, tc.lat] } : null,
    t: s.timeline?.t ?? null
  };
}

export const currentViewUrl = () => viewUrl(location, currentView());

export async function copyViewLink(label = 'VISTA') {
  const url = currentViewUrl();
  try {
    await navigator.clipboard.writeText(url);
    ctx.toast?.(`Link copiato: ${label}`);
    ctx.log(`LINK COPIATO: ${label}`);
  } catch {
    ctx.log(url, 'warn');
  }
  return url;
}

/** Layers named in the link are visible, all others hidden (the link describes the whole scene). Call before `initAll`. */
export function applySharedLayers(view) {
  if (!view?.layers) return;
  const known = new Set(registry.all().map((l) => l.id));
  const layerVisible = { ...store.get().layerVisible };
  for (const id of known) if (id !== 'whatif') layerVisible[id] = view.layers.includes(id);
  store.set({ layerVisible });
}

// Aircraft and fusion alerts are rebuilt by the feeds after load, so the link's target is looked up for a while.
function restoreTarget(target) {
  let tries = 0;
  const found = () => {
    if (/^[0-9a-f]{6}$/i.test(target.id)) {
      const hit = aircraftTools.find(target.id.toUpperCase())[0];
      if (hit) return (hit.open(), true);
    }
    const alert = fusionTools.alerts().find((a) => a.id === target.id);
    if (alert) return (openFusionDossier(alert), true);
    return false;
  };
  every(
    'url-target',
    () => {
      if (found() || ++tries >= 15) cancel('url-target');
    },
    2000,
    { immediate: true }
  );
}

/** After the layers exist: globe/flat, timeline instant, selected target. */
export function applySharedScene(view) {
  if (!view) return;
  if (view.globe === false) setGlobe(false);
  if (view.t != null) seekInstant(view.t);
  if (view.target) restoreTarget(view.target);
}

/** Keeps the address bar equal to the current view, so reload and copy-paste both reproduce it. */
export function initUrlSync() {
  const write = debounce(() => {
    try {
      history.replaceState(null, '', currentViewUrl());
    } catch {
      /* sandboxed iframe */
    }
  }, 600);
  ctx.map.on('moveend', write);
  store.subscribe((_s, p) => (p.layerVisible || p.timeline || p.globe !== undefined) && write());
  document.getElementById('btn-share')?.addEventListener('click', () => copyViewLink('VISTA'));
}
