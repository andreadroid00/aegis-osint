// deck.gl hub: ONE MapboxOverlay (interleaved, so it shares MapLibre's GL context, depth and globe projection).
// Layers register a `build(frame)` that returns deck layers; the hub rebuilds them on data change and, while
// something animated is visible, at ~30 fps. Performance mode / reduced motion freeze the animation clock.
import { ctx } from './ctx.js';
import { store } from './store.js';

const entries = new Map(); // id -> { visible, build, animated }
let overlay = null;
let raf = 0;
let dirty = true;
let lastDraw = 0;
const t0 = performance.now();
const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');

export const isReducedMotion = () => reducedMq.matches;

let initing = false;
export async function initDeck(map) {
  if (overlay || initing) return overlay;
  initing = true;
  // dynamic import: deck.gl is a separate, lazily fetched chunk
  const { MapboxOverlay } = await import('@deck.gl/mapbox');
  overlay = new MapboxOverlay({
    interleaved: true,
    layers: [],
    onError: (e) => ctx.log?.(`DECK.GL: ${e?.message || e}`, 'warn')
  });
  map.addControl(overlay);
  store.subscribe((_s, patch) => (patch.perf !== undefined || patch.globe !== undefined || patch.anomaliesOnly !== undefined) && requestDeck());
  reducedMq.addEventListener('change', requestDeck);
  requestDeck();
  return overlay;
}

export function registerDeck(id, { build, animated = false, visible = true }) {
  entries.set(id, { build, animated, visible });
  requestDeck();
}
export function setDeckVisible(id, visible) {
  const e = entries.get(id);
  if (e && e.visible !== visible) {
    e.visible = visible;
    requestDeck();
  }
}
export const requestDeck = () => {
  dirty = true;
  if (!raf) raf = requestAnimationFrame(tick);
};

function frame(now) {
  const perf = store.get().perf;
  const still = perf || isReducedMotion();
  return { t: still ? 0 : (now - t0) / 1000, perf, still, globe: store.get().globe, anomalies: store.get().anomaliesOnly, zoom: ctx.map?.getZoom() ?? 3 };
}

function tick(now) {
  raf = 0;
  if (!overlay || document.hidden) {
    // paused tab: nothing to draw; a visibilitychange below restarts us
    return;
  }
  const f = frame(now);
  const animating = !f.still && [...entries.values()].some((e) => e.visible && e.animated);
  if (animating && now - lastDraw < 32) {
    raf = requestAnimationFrame(tick);
    return;
  }
  if (dirty || animating) {
    dirty = false;
    lastDraw = now;
    const layers = [];
    for (const e of entries.values()) if (e.visible) layers.push(...[].concat(e.build(f)).filter(Boolean));
    overlay.setProps({ layers });
  }
  if (animating) raf = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', () => !document.hidden && requestDeck());

/** Picking helper used by the single map-event dispatcher. Returns { layerId, object } or null. */
export function pickDeck(point, radius = 6) {
  if (!overlay) return null;
  try {
    const info = overlay.pickObject({ x: point.x, y: point.y, radius });
    return info?.layer ? { layerId: info.layer.id, object: info.object, info } : null;
  } catch {
    return null;
  }
}

/** Every pickable object under the pointer (nearest first). Needed because an extruded hexagon would otherwise hide points under it. */
export function pickDeckAll(point, radius = 6) {
  if (!overlay) return [];
  try {
    return overlay
      .pickMultipleObjects({ x: point.x, y: point.y, radius, depth: 6 })
      .filter((i) => i?.layer && i.object)
      .map((i) => ({ layerId: i.layer.id, object: i.object }));
  } catch {
    return [];
  }
}

export const deckIds = () => new Set(entries.keys());
export const deckPickLayers = new Set(); // ids of pickable deck layers (registered via registerInteractive)
