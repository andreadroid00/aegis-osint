// Only the subsets and weights the UI uses (latin + latin-ext; fontsource sets font-display: swap).
// Space Grotesk 500 was never used by any rule; 600 falls back to the nearest loaded weight (700).
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-ext-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import '@fontsource/jetbrains-mono/latin-ext-700.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-ext-400.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/space-grotesk/latin-ext-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import { ctx } from './core/ctx.js';
import { store, setLayerStatus } from './core/store.js';
import { createMap, loadMapLib, setTheme } from './core/map.js';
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
import { initPanels } from './ui/panels.js';
import { initDossier } from './ui/dossier.js';
import { initDeck, pickDeck, pickDeckAll } from './core/deck.js';
import { perfCounters } from './core/perfCounters.js';
import { every } from './core/scheduler.js';
import { probeBasemap } from './core/mapStyle.js';
import { shouldRunIntro, introStartView, runIntro, initAutoRotate, isRotating } from './core/cinematic.js';
import { initTension } from './core/tension.js';
import { initSpaceBadge } from './ui/spaceBadge.js';
import { initFeedStatus } from './ui/feedStatus.js';
import { initFusionPanel } from './ui/fusionPanel.js';
import { initAoiPanel } from './ui/aoiPanel.js';
import { initContextMenu } from './ui/contextMenu.js';
import { initPalette } from './ui/palette.js';
import { initToast } from './ui/toast.js';
import { initLayerDock } from './ui/layerDock.js';
import { initAoi } from './core/aoi.js';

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
import aircraft, { aircraftTools } from './layers/aircraft.js';
import whatif from './layers/whatif.js';
import outages from './layers/outages.js';
import spaceweather from './layers/spaceweather.js';
import fusion from './layers/fusion.js';
import { exportMapPng } from './core/exportMap.js';
import { initTimeline, timelineTools } from './core/timeline.js';
import { sharedViewAtBoot, applySharedLayers, applySharedScene, initUrlSync } from './core/urlState.js';
import { initOffline } from './core/offline.js';

const read = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
};

async function boot(basemap) {
  const theme = localStorage.getItem('aegis_theme') === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  store.set({ theme, layerVisible: read('aegis_layers', {}) });

  initLog(document.getElementById('log-feed'));
  registerBuiltinIcons();

  [
    fusion,
    satellites,
    terminator,
    imagery,
    terrain,
    weather,
    cables,
    outages,
    spaceweather,
    gpsjam,
    firms,
    conflicts,
    earthquakes,
    hazards,
    webcams,
    ships,
    aircraft,
    whatif
  ].forEach(registry.register);

  const shared = sharedViewAtBoot();
  applySharedLayers(shared);

  initPanels();
  initDossier();
  initChrome();
  initCctv();
  initTension();
  initSpaceBadge();
  initFeedStatus();
  initFusionPanel();
  initToast();
  initPalette();
  initLayerPanel(document.getElementById('layer-list'), {
    onFilter: (layerId, key, value) => registry.get(layerId)?.setFilter?.(key, value)
  });
  initLayerDock();
  initSearchBar();
  initNewsPanel();
  initAiPanel();
  initTimeline();
  initOffline();
  document.getElementById('btn-export').addEventListener('click', () => exportMapPng());

  store.subscribe((s, patch) => {
    if (patch.layerVisible) localStorage.setItem('aegis_layers', JSON.stringify(s.layerVisible));
    if (patch.perf !== undefined) registry.perfChanged(s.perf);
  });

  // A shared link (#c=lon,lat,zoom) wins over the saved view.
  const m = /#c=(-?[\d.]+),(-?[\d.]+),([\d.]+)/.exec(location.hash);
  const view = shared
    ? { center: shared.center, zoom: shared.zoom, pitch: shared.pitch, bearing: shared.bearing }
    : m
      ? { center: [Number(m[1]), Number(m[2])], zoom: Number(m[3]), pitch: 0, bearing: 0 }
      : read('aegis_view', null);
  const intro = !m && !shared && shouldRunIntro();
  const fullView = { center: view?.center || [14.5, 38.5], zoom: view?.zoom ?? 3.2, pitch: view?.pitch || 0, bearing: view?.bearing || 0 };
  await createMap('map', {
    theme,
    view: intro ? introStartView(view) : view,
    basemap,
    onThemeChange: () => registry.themeChanged(),
    onFirstStyle: async () => {
      initDeck(ctx.map);
      initMapEvents(ctx.map);
      tactical.initLockRelease();
      tactical.ensureTacticalLayers();
      await registry.initAll();
      initAoi();
      applySharedScene(shared);
      initAoiPanel();
      initContextMenu();
      registry.startPolling();
      ctx.log(`AEGIS v5 ORBITAL GLOBE + FUSION CORE READY · BASEMAP ${basemap === 'aegis' ? 'OPENFREEMAP' : 'CARTO (FALLBACK)'}`);
      if (intro) runIntro(fullView, () => initAutoRotate());
      else initAutoRotate();
      // reflect persisted mode state on the buttons
      for (const [id, btn] of [
        ['terminator', 'btn-terminator'],
        ['imagery', 'btn-sat'],
        ['terrain', 'btn-3d']
      ]) {
        document.getElementById(btn).classList.toggle('active', registry.isVisible(id));
      }
    },
    onStyleReload: () => {
      tactical.ensureTacticalLayers();
      registry.reloadAll();
    }
  });
  initUrlSync();
  ctx.map.on('moveend', () => {
    if (isRotating()) return; // idle spin must not overwrite the user's saved view
    const c = ctx.map.getCenter();
    localStorage.setItem(
      'aegis_view',
      JSON.stringify({
        center: [Number(c.lng.toFixed(4)), Number(c.lat.toFixed(4))],
        zoom: Number(ctx.map.getZoom().toFixed(2)),
        pitch: ctx.map.getPitch(),
        bearing: ctx.map.getBearing()
      })
    );
  });
  ctx.map.on('error', (e) => {
    const id = e?.sourceId;
    if (id === 'vessels') {
      ctx.log('AIS TILES NON RAGGIUNGIBILI', 'warn');
      setLayerStatus('ships', 'error', 'TILE AIS NON RAGGIUNGIBILI');
    }
  });
  const debug = import.meta.env.DEV || location.search.includes('debug');
  window.__aegis = debug ? { ctx, store, registry, setTheme, pickDeck, pickDeckAll, perfCounters, aircraftTools, timelineTools } : undefined;
  if (debug) {
    // dev counter for the performance criteria: aircraft rebuilds must track NEW reports, not polls
    every(
      'perf-log',
      () => {
        const c = perfCounters();
        ctx.log(
          `PERF · ADS-B poll ${c.airPolls} (nuovi ${c.airNewReports}, ripetuti ${c.airSameReports}) · rebuild aerei ${c.airRebuilds} · tick posizione ${c.airPositionTicks} · ${ctx.fpsSummary || ''}`
        );
      },
      60_000
    );
  }
}

// Rasterise icons before the map exists so the very first style load already finds them.
registerBuiltinIcons();
// Boot does not wait for a slow probe: after 400 ms we start on our basemap; core/map.js falls back to
// Carto by itself if the vector tiles then fail. maplibre-gl downloads in parallel.
const probe = probeBasemap();
const quickProbe = Promise.race([probe, new Promise((r) => setTimeout(() => r('aegis'), 400))]);
Promise.all([preloadIcons(), quickProbe, loadMapLib()]).then(([, basemap]) => boot(basemap));

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
    // First visit: the worker was not in control yet, so hand it the chunks and fonts already loaded (offline boot).
    const sendAssets = () =>
      navigator.serviceWorker.ready
        .then((reg) => reg.active?.postMessage({ type: 'aegis-precache', urls: performance.getEntriesByType('resource').map((r) => r.name) }))
        .catch(() => {});
    setTimeout(sendAssets, 15000); // after the lazy map/deck chunks
  });
}
