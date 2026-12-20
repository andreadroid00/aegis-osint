import { ctx } from '../core/ctx.js';
import { setLayerStatus } from '../core/store.js';
import { addLayer, upsertGeoJson, setVisibility, EMPTY_FC } from '../core/layerKit.js';
import { registerInteractive } from '../core/events.js';
import { setCams, openCctv, findCam, openFirstCam } from '../ui/cctv.js';
import { isVisible } from '../core/layerRegistry.js';

let abort = null;
let timer = null;
let last = EMPTY_FC;
let inited = false;

export default {
  id: 'webcams',
  label: 'WEBCAMS (WINDY LIVE)',
  icon: '📹',
  color: 'var(--green)',
  group: 'infra',
  defaultVisible: true,
  refreshEvery: 5 * 60_000,
  actions: [{ id: 'open', label: 'OPEN', run: openFirstCam }],

  init() {
    setLayerStatus('webcams', 'loading', 'SCANNING SECTOR...');
    this.onStyleReload();
    if (inited) return;
    inited = true;
    registerInteractive('cams-layer', {
      click: (f) => {
        const cam = findCam(f.properties.id);
        if (cam) openCctv(cam);
      }
    });
    ctx.map.on('moveend', () => {
      clearTimeout(timer);
      timer = setTimeout(() => isVisible('webcams') && this.refresh().catch(() => {}), 500);
    });
  },

  onStyleReload() {
    upsertGeoJson(ctx.map, 'webcams', last);
    addLayer(ctx.map, { id: 'cams-layer', type: 'symbol', source: 'webcams', layout: { 'icon-image': 'cam-icon', 'icon-size': 0.78, 'icon-allow-overlap': true } }, 'points');
  },
  setVisible: (_c, v) => setVisibility(ctx.map, ['cams-layer'], v),

  async refresh() {
    abort?.abort();
    const ctrl = (abort = new AbortController());
    const c = ctx.map.getCenter();
    const z = ctx.map.getZoom();
    const radius = z > 8 ? 60 : z > 6 ? 150 : 250;
    try {
      const res = await fetch(`/api/cam?lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}&radius=${radius}`, { signal: ctrl.signal });
      const json = await res.json();
      if (json.error === 'MISSING_KEY') return setLayerStatus('webcams', 'error', 'AGGIUNGI WINDY_API_KEY SU VERCEL');
      if (!json.ok) throw new Error(json.message || json.error);
      const cams = json.data.webcams;
      setCams(cams);
      last = { type: 'FeatureCollection', features: cams.map((w) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [w.lon, w.lat] }, properties: { id: w.id } })) };
      ctx.map.getSource('webcams')?.setData(last);
      setLayerStatus('webcams', 'live', `${cams.length} CAM ATTIVE NEL SETTORE`);
    } catch (e) {
      if (e.name !== 'AbortError') {
        setLayerStatus('webcams', 'error', `CCTV NON DISPONIBILE · ${e.message}`);
        throw e;
      }
    }
  }
};
