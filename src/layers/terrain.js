import { ctx } from '../core/ctx.js';
import { isVisible } from '../core/layerRegistry.js';

function mount() {
  const map = ctx.map;
  if (!map.getSource('dem-terrain')) {
    map.addSource('dem-terrain', {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      encoding: 'terrarium',
      tileSize: 512,
      maxzoom: 11
    });
  }
}

export default {
  id: 'terrain',
  label: '3D TERRAIN',
  icon: '⛰',
  group: 'mode',
  defaultVisible: false,
  init: mount,
  onStyleReload() {
    mount();
    if (isVisible('terrain')) ctx.map.setTerrain({ source: 'dem-terrain', exaggeration: 2.1 });
  },
  setVisible(_c, v) {
    const map = ctx.map;
    mount();
    if (v) {
      map.setTerrain({ source: 'dem-terrain', exaggeration: 2.1 });
      if (map.getPitch() < 30) map.easeTo({ pitch: 55, zoom: Math.max(map.getZoom(), 8), duration: 450 });
      ctx.log('3D ELEVATION TERRAIN ON');
    } else if (map.getTerrain()) {
      map.setTerrain(null);
      map.easeTo({ pitch: 0, duration: 350 });
    }
  }
};
