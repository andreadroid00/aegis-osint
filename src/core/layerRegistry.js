import { ctx } from './ctx.js';
import { store, setLayerStatus } from './store.js';
import { schedule, trigger, cancel } from './scheduler.js';
import { setVisibility } from './layerKit.js';

const layers = new Map();

export function register(def) {
  layers.set(def.id, def);
  return def;
}
export const get = (id) => layers.get(id);
export const all = () => [...layers.values()];

export function isVisible(id) {
  const v = store.get().layerVisible[id];
  return v === undefined ? layers.get(id)?.defaultVisible !== false : v;
}

export async function initAll() {
  for (const l of layers.values()) {
    try {
      store.set((s) => ({ layerVisible: { ...s.layerVisible, [l.id]: s.layerVisible[l.id] ?? l.defaultVisible !== false } }));
      await l.init?.(ctx);
      l.setVisible?.(ctx, isVisible(l.id));
    } catch (e) {
      console.error(`layer ${l.id} init failed`, e);
      setLayerStatus(l.id, 'error', `INIT ERROR: ${e.message}`);
    }
  }
}

/** After map.setStyle() all sources/layers/images are gone: every layer re-creates its own. */
export function reloadAll() {
  for (const l of layers.values()) {
    try {
      l.onStyleReload?.(ctx);
      l.setVisible?.(ctx, isVisible(l.id));
    } catch (e) {
      console.error(`layer ${l.id} reload failed`, e);
    }
  }
}

/** Theme switched without a style swap: layers update the few paint properties that depend on it. */
export function themeChanged() {
  for (const l of layers.values()) {
    try {
      l.onTheme?.(ctx);
    } catch (e) {
      console.error(`layer ${l.id} theme update failed`, e);
    }
  }
}

export function perfChanged(perf) {
  for (const l of layers.values()) l.onPerf?.(perf);
}

export function setLayerVisible(id, visible) {
  const l = layers.get(id);
  if (!l) return;
  store.set((s) => ({ layerVisible: { ...s.layerVisible, [id]: visible } }));
  l.setVisible?.(ctx, visible);
  if (visible && l.refreshEvery) trigger(`layer:${id}`);
}

export function startPolling() {
  for (const l of layers.values()) {
    if (!l.refresh || !l.refreshEvery) continue;
    schedule(
      `layer:${l.id}`,
      async () => {
        if (!isVisible(l.id) && !l.alwaysRefresh) return;
        await l.refresh(ctx);
      },
      // only the aircraft feed is essential during a gesture (it refreshes on moveend anyway)
      { interval: l.refreshEvery, deferWhileMoving: !l.essential }
    );
  }
}

export function destroyAll() {
  for (const l of layers.values()) {
    cancel(`layer:${l.id}`);
    l.destroy?.(ctx);
  }
}

export { setVisibility };
