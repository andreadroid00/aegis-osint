import 'maplibre-gl/dist/maplibre-gl.css';
// The worker must be bundled by Vite (its sibling file is not emitted otherwise).
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { ctx } from './ctx.js';
import { setMapMoving } from './scheduler.js';
import { store } from './store.js';
import { installIcons } from './icons.js';
import { buildAegisStyle, applyBasemapTheme, FONT_REGULAR } from './mapStyle.js';

// maplibre-gl is its own chunk, fetched in parallel with the icons/basemap probe (loadMapLib) rather
// than parsed as part of the entry bundle. `maplibregl` is a live binding for dossier/whatif markers.
export let maplibregl = null;
let libLoading = null;
export const loadMapLib = () => (libLoading ||= import('maplibre-gl').then((m) => (maplibregl = m)));

// Fallback basemap (used only if OpenFreeMap tiles are unreachable).
export const CARTO = {
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
};
let basemap = 'aegis'; // 'aegis' (our OpenFreeMap style) | 'carto' (fallback)
export const getBasemap = () => basemap;
/** Glyph stack that exists on the active basemap's font server. */
export const labelFont = () => (basemap === 'aegis' ? FONT_REGULAR : ['Open Sans Regular', 'Arial Unicode MS Regular']);
const styleFor = (theme) => (basemap === 'aegis' ? buildAegisStyle(theme) : CARTO[theme] || CARTO.dark);

// Sky + atmosphere: a thin blue halo around the globe in dark mode, soft haze in light mode.
const SKY = {
  dark: {
    'sky-color': '#030a16',
    'horizon-color': '#0f3a66',
    'fog-color': '#050d1b',
    'sky-horizon-blend': 0.55,
    'horizon-fog-blend': 0.6,
    'fog-ground-blend': 0.4,
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0]
  },
  light: {
    'sky-color': '#bcd0e4',
    'horizon-color': '#e4edf6',
    'fog-color': '#cfdbe8',
    'sky-horizon-blend': 0.5,
    'horizon-fog-blend': 0.5,
    'fog-ground-blend': 0.3,
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 5, 0.6, 7, 0]
  }
};

let map;
let loadedTheme = null;
let wantedTheme = 'dark';
let switching = false;
let installAll = () => {};
let hooks = {};
let switchGuard = 0;

export async function createMap(container, { theme, view, basemap: kind = 'aegis', onFirstStyle, onStyleReload, onThemeChange }) {
  await loadMapLib();
  maplibregl.setWorkerUrl(workerUrl);
  hooks = { onFirstStyle, onStyleReload, onThemeChange };
  basemap = kind;
  wantedTheme = theme;
  map = new maplibregl.Map({
    container,
    style: styleFor(theme),
    center: view?.center || [14.5, 38.5],
    zoom: view?.zoom ?? 3.2,
    pitch: view?.pitch || 0,
    bearing: view?.bearing || 0,
    renderWorldCopies: false,
    fadeDuration: 0,
    maxTileCacheSize: 140,
    attributionControl: { compact: true }
  });
  // deck.gl 9.4 still reads `map.transform` (height / near / far planes); MapLibre 6 no longer exposes it. Read-only shim.
  if (!('transform' in map)) {
    Object.defineProperty(map, 'transform', {
      configurable: true,
      get: () => ({ height: map.getContainer().clientHeight, width: map.getContainer().clientWidth, elevation: undefined })
    });
  }
  map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
  installAll = installIcons(map);
  ctx.map = map;
  map.on('movestart', () => setMapMoving(true));
  map.on('moveend', () => setMapMoving(false));

  // Basemap safety net: if our vector tiles keep failing before anything loaded, fall back to Carto once.
  let tileErrors = 0;
  let tileOk = false;
  map.on('data', (e) => e.sourceId === 'openmaptiles' && e.isSourceLoaded && (tileOk = true));
  map.on('error', (e) => {
    if (basemap !== 'aegis' || tileOk || e?.sourceId !== 'openmaptiles') return;
    if (++tileErrors >= 5) {
      ctx.log?.('BASEMAP OPENFREEMAP NON RAGGIUNGIBILE: USO CARTO', 'warn');
      useFallbackBasemap();
    }
  });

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

function useFallbackBasemap() {
  basemap = 'carto';
  switching = true;
  map.setStyle(styleFor(wantedTheme), { diff: false });
}

/** Theme change. Our basemap is re-coloured in place; the Carto fallback needs a full style swap. */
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
  if (!map || theme === loadedTheme) return;
  if (basemap === 'aegis' && !switching) {
    loadedTheme = theme;
    applyBasemapTheme(map, theme);
    applyProjection();
    hooks.onThemeChange?.(theme);
    return;
  }
  if (switching) return;
  switching = true;
  // diff:false => a clean swap; our custom sources/layers would otherwise be diffed away unpredictably.
  map.setStyle(styleFor(theme), { diff: false });
  // If the style never loads (offline), unlock after a while so the toggle keeps working.
  switchGuard = setTimeout(() => {
    switching = false;
  }, 10000);
}

export const getMap = () => map;
