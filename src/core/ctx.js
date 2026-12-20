// Shared singleton context (map, helpers) filled in by main.js. Layers import this instead of prop-drilling.
import { store } from './store.js';

export const ctx = {
  map: null,
  store,
  log: (msg, type = 'info') => console.log(`[${type}] ${msg}`), // replaced by ui/log.js
  toast: (msg) => console.log(msg)
};
