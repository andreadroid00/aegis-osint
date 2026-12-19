import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// The worker must be bundled by Vite (its sibling file is not emitted otherwise).
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { ctx } from './ctx.js';
import { store } from './store.js';
import { installIcons } from './icons.js';

export const STYLES = {
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
};

const SKY = {
  dark: { 'sky-color': '#02050b', 'horizon-color': '#0b223f', 'fog-color': '#02050b', 'sky-horizon-blend': 0.35, 'horizon-fog-blend': 0.4, 'atmosphere-blend': 0.85 },
  light: { 'sky-color': '#cbd5e1', 'horizon-color': '#e2e8f0', 'fog-color': '#cbd5e1', 'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.5, 'atmosphere-blend': 0.5 }
};

let map;
let loadedTheme = null;
let wantedTheme = 'dark';
let switching = false;
let installAll = () => {};
let hooks = {};
let switchGuard = 0;

export function createMap(container, { theme, view, onFirstStyle, onStyleReload }) {
  maplibregl.setWorkerUrl(workerUrl);
  hooks = { onFirstStyle, onStyleReload };
  wantedTheme = theme;
  map = new maplibregl.Map({
    container,
    style: STYLES[theme] || STYLES.dark,
    center: view?.center || [14.5, 38.5],
    zoom: view?.zoom ?? 3.2,
    pitch: view?.pitch || 0,
    bearing: view?.bearing || 0,
    renderWorldCopies: false,
    fadeDuration: 0,
    maxTileCacheSize: 140,
    attributionControl: { compact: true }
  });
  map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
  installAll = installIcons(map);
  ctx.map = map;

  // The ONE style.load listener of the app.
  map.on('style.load', () => {
    clearTimeout(switchGuard);
    const first = loadedTheme === null;
    loadedTheme = wantedTheme;
    switching = false;
    installAll();
    applyProjection();
    if (first) hooks.onFirstStyle?.();
    else hooks.onStyleReload?.();
    if (wantedTheme !== loadedTheme) setTheme(wantedTheme); // user toggled again meanwhile
  });
  return map;
}

export function applyProjection() {
  if (!map) return;
  try {
    map.setProjection({ type: store.get().globe ? 'globe' : 'mercator' });
    map.setSky(SKY[store.get().theme] || SKY.dark);
  } catch {
    /* older style / unsupported */
  }
}

export function setGlobe(on) {
  store.set({ globe: on });
  applyProjection();
}

/** Full style swap. All layers re-create themselves via the registry (hooks.onStyleReload). */
export function setTheme(theme) {
  wantedTheme = theme;
  store.set({ theme });
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem('aegis_theme', theme);
  } catch {
    /* private mode */
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#02050b' : '#dde7f2');
  if (switching || !map || theme === loadedTheme) return;
  switching = true;
  // diff:false => a clean swap; our custom sources/layers would otherwise be diffed away unpredictably.
  map.setStyle(STYLES[theme], { diff: false });
  // If the style never loads (offline), unlock after a while so the toggle keeps working.
  switchGuard = setTimeout(() => {
    switching = false;
  }, 10000);
}

export const getMap = () => map;
export { maplibregl };
