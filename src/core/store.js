import { humanizeStatus } from '../lib/statusText.js';
// Minimal observable store (no library). set() merges a patch and notifies subscribers.
export function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      const next = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...next };
      subs.forEach((fn) => fn(state, next));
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
  stats: {}, // layerId -> stats object (for tension score / correlation)
  timeline: { t: null }, // null = LIVE; otherwise the replayed instant (epoch ms, UTC)
  offline: null // null = online; { since, cachedAt } while the service worker answers from its cache
});

// Both setters are no-ops when nothing changed: no patch → no subscriber work (tension, fusion, panels).
// What each layer last reported, before the offline overlay: restored when the network comes back.
const reported = new Map();
const OFFLINE_PREFIX = 'OFFLINE · DATI IN CACHE';

export function setLayerStatus(id, state, text) {
  text = humanizeStatus(state, text);
  reported.set(id, [state, text]);
  // Offline, "live" would be a lie: the service worker served the cached copy.
  if (state === 'live' && store.get().offline) [state, text] = ['stale', text ? `${OFFLINE_PREFIX} · ${text}` : OFFLINE_PREFIX];
  const cur = store.get().layerStatus[id];
  if (cur && cur.state === state && cur.text === text) return;
  store.set((s) => ({ layerStatus: { ...s.layerStatus, [id]: { state, text, ts: Date.now() } } }));
}

/** Re-applies every layer's last reported status, e.g. after going offline or back online. */
export function reapplyLayerStatuses() {
  for (const [id, [state, text]] of reported) setLayerStatus(id, state, text);
}

const sameShallow = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.is(a[k], b[k]));
};

export function setStats(id, stats) {
  if (sameShallow(store.get().stats[id], stats)) return;
  store.set((s) => ({ stats: { ...s.stats, [id]: stats } }));
}
