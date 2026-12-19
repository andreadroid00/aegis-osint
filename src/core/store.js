// Minimal observable store (no library). set() merges a patch and notifies subscribers.
export function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      const next = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...next };
      subs.forEach(fn => fn(state, next));
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    }
  };
}

export const store = createStore({
  theme: 'dark',
  globe: true,
  anomaliesOnly: false,
  perf: false, // performance mode: no glow / trails / extrusions / animation
  tool: null, // null | 'whatif'
  selected: null, // { kind, id }
  locked: null, // { kind, id, label, coords }
  tracked: null, // { kind, id, label, color, coords, hdg, speedKn, hex }
  layerStatus: {}, // id -> { state: 'idle'|'loading'|'live'|'stale'|'error', text, ts }
  layerVisible: {},
  news: { items: [], fetchedAt: 0 },
  stats: {} // layerId -> stats object (for tension score / correlation)
});

export function setLayerStatus(id, state, text) {
  store.set(s => ({ layerStatus: { ...s.layerStatus, [id]: { state, text, ts: Date.now() } } }));
}

export function setStats(id, stats) {
  store.set(s => ({ stats: { ...s.stats, [id]: stats } }));
}
