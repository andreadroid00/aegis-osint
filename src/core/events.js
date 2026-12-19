// Map events are registered ONCE here (never per style load) and dispatched by layer id.
import { ctx } from './ctx.js';
import { store } from './store.js';

const interactive = new Map(); // layerId -> { click(feature,e), cursor }

export function registerInteractive(layerId, handlers) {
  interactive.set(layerId, { cursor: true, ...handlers });
}

function activeIds(map) {
  return [...interactive.keys()].filter(id => map.getLayer(id));
}

export function initMapEvents(map) {
  map.on('click', e => {
    if (store.get().tool === 'whatif') return ctx.onToolClick?.(e);
    const ids = activeIds(map);
    if (!ids.length) return;
    const feats = map.queryRenderedFeatures(e.point, { layers: ids });
    if (!feats.length) return;
    interactive.get(feats[0].layer.id)?.click?.(feats[0], e);
  });

  let raf = 0;
  let lastEvt = null;
  map.on('mousemove', e => {
    lastEvt = e;
    ctx.onPointerMove?.(e.lngLat);
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (store.get().tool) return;
      const ids = activeIds(map);
      const over = ids.length && map.queryRenderedFeatures(lastEvt.point, { layers: ids }).length > 0;
      map.getCanvas().style.cursor = over ? 'pointer' : '';
    });
  });
}
