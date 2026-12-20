import { ctx } from '../core/ctx.js';
import { addLayer, setVisibility } from '../core/layerKit.js';

export default {
  id: 'imagery',
  label: 'SATELLITE IMAGERY',
  icon: '🛰',
  group: 'mode',
  defaultVisible: false,
  onStyleReload() {
    const map = ctx.map;
    if (!map.getSource('satellite')) {
      map.addSource('satellite', {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Esri, Maxar, Earthstar Geographics'
      });
    }
    addLayer(map, { id: 'satellite-layer', type: 'raster', source: 'satellite', paint: { 'raster-opacity': 1 } }, 'imagery');
  },
  init() {
    this.onStyleReload();
  },
  setVisible: (_c, v) => setVisibility(ctx.map, ['satellite-layer'], v)
};
