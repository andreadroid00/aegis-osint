import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import './styles/base.css';
import './styles/v5.css';

import { ctx } from './core/ctx.js';
import { store, setLayerStatus } from './core/store.js';
import { createMap, setTheme } from './core/map.js';
import { initMapEvents } from './core/events.js';
import { registerBuiltinIcons, preloadIcons } from './core/icons.js';
import * as registry from './core/layerRegistry.js';
import * as tactical from './core/tactical.js';
import { initLog } from './ui/log.js';
import { initLayerPanel } from './ui/layerPanel.js';
import { initNewsPanel } from './ui/newsPanel.js';
import { initAiPanel } from './ui/aiPanel.js';
import { initSearchBar } from './ui/searchBar.js';
import { initChrome } from './ui/chrome.js';
import { initCctv } from './ui/cctv.js';
import { initTension } from './core/tension.js';

import satellites from './layers/satellites.js';
import terminator from './layers/terminator.js';
import imagery from './layers/imagery.js';
import terrain from './layers/terrain.js';
import weather from './layers/weather.js';
import cables from './layers/cables.js';
import gpsjam from './layers/gpsjam.js';
import firms from './layers/firms.js';
import conflicts from './layers/conflicts.js';
import earthquakes from './layers/earthquakes.js';
import hazards from './layers/hazards.js';
import webcams from './layers/webcams.js';
import ships from './layers/ships.js';
import aircraft from './layers/aircraft.js';
import whatif from './layers/whatif.js';

const read = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
};

function boot() {
  const theme = localStorage.getItem('aegis_theme') === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  store.set({ theme, layerVisible: read('aegis_layers', {}) });

  initLog(document.getElementById('log-feed'));
  registerBuiltinIcons();

  [satellites, terminator, imagery, terrain, weather, cables, gpsjam, firms, conflicts, earthquakes, hazards, webcams, ships, aircraft, whatif].forEach(registry.register);

  initChrome();
  initCctv();
  initTension();
  initLayerPanel(document.getElementById('layer-list'), {
    onFilter: (layerId, key, value) => registry.get(layerId)?.setFilter?.(key, value)
  });
  initSearchBar();
  initNewsPanel();
  initAiPanel();

  store.subscribe((s, patch) => {
    if (patch.layerVisible) localStorage.setItem('aegis_layers', JSON.stringify(s.layerVisible));
  });

  const view = read('aegis_view', null);
  createMap('map', {
    theme,
    view,
    onFirstStyle: async () => {
      initMapEvents(ctx.map);
      tactical.initLockRelease();
      tactical.ensureTacticalLayers();
      await registry.initAll();
      registry.startPolling();
      ctx.log('AEGIS v5 ORBITAL GLOBE + FUSION CORE READY');
      // reflect persisted mode state on the buttons
      for (const [id, btn] of [['terminator', 'btn-terminator'], ['imagery', 'btn-sat'], ['terrain', 'btn-3d']]) {
        document.getElementById(btn).classList.toggle('active', registry.isVisible(id));
      }
    },
    onStyleReload: () => {
      tactical.ensureTacticalLayers();
      registry.reloadAll();
    }
  });
  ctx.map.on('moveend', () => {
    const c = ctx.map.getCenter();
    localStorage.setItem('aegis_view', JSON.stringify({ center: [Number(c.lng.toFixed(4)), Number(c.lat.toFixed(4))], zoom: Number(ctx.map.getZoom().toFixed(2)), pitch: ctx.map.getPitch(), bearing: ctx.map.getBearing() }));
  });
  ctx.map.on('error', e => {
    const id = e?.sourceId;
    if (id === 'vessels') {
      ctx.log('AIS TILES NON RAGGIUNGIBILI', 'warn');
      setLayerStatus('ships', 'error', 'TILE AIS NON RAGGIUNGIBILI');
    }
  });
  window.__aegis = import.meta.env.DEV || location.search.includes('debug') ? { ctx, store, registry, setTheme } : undefined;
}

// Rasterise icons before the map exists so the very first style load already finds them.
registerBuiltinIcons();
preloadIcons().then(boot);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
