import { ctx } from '../core/ctx.js';
import { setLayerStatus } from '../core/store.js';
import { addLayer, setVisibility } from '../core/layerKit.js';

let tileUrl = null;

function mount() {
  const map = ctx.map;
  if (!tileUrl) return;
  if (map.getLayer('weather-layer')) map.removeLayer('weather-layer');
  if (map.getSource('weather')) map.removeSource('weather');
  map.addSource('weather', { type: 'raster', tiles: [tileUrl], tileSize: 256, maxzoom: 7 });
  addLayer(map, { id: 'weather-layer', type: 'raster', source: 'weather', paint: { 'raster-opacity': 0.55 } }, 'weather');
}

export default {
  id: 'weather',
  label: 'WEATHER (RAINVIEWER)',
  icon: '🌧',
  color: 'var(--blue)',
  group: 'environment',
  defaultVisible: true,
  refreshEvery: 10 * 60_000,
  init() {
    setLayerStatus('weather', 'loading', 'SYNCING RADAR...');
  },
  onStyleReload: mount,
  setVisible: (_c, v) => setVisibility(ctx.map, ['weather-layer'], v),
  async refresh() {
    try {
      const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const latest = data?.radar?.past?.at(-1);
      if (!latest) throw new Error('NO RADAR FRAMES');
      tileUrl = `${data.host}${latest.path}/512/{z}/{x}/{y}/2/1_1.png`;
      mount();
      setLayerStatus('weather', 'live', `RADAR LIVE (${new Date(latest.time * 1000).toISOString().slice(11, 16)} UTC)`);
    } catch (e) {
      setLayerStatus('weather', tileUrl ? 'stale' : 'error', `RADAR NON DISPONIBILE · ${e.message}`);
      throw e;
    }
  }
};
