// Map events are registered ONCE here (never per style load) and dispatched by layer id.
import { ctx } from './ctx.js';
import { store } from './store.js';
import { pickDeckAll } from './deck.js';
import { runTool } from './tools.js';

const interactive = new Map(); // layerId -> { click(feature,e), cursor }

export function registerInteractive(layerId, handlers) {
  interactive.set(layerId, { cursor: true, ...handlers });
}

function activeIds(map) {
  return [...interactive.keys()].filter((id) => map.getLayer(id));
}

export function initMapEvents(map) {
  map.on('click', (e) => {
    if (store.get().tool) return runTool(store.get().tool, e);
    // 1) deck.gl pickables (their data objects are GeoJSON features), 2) native MapLibre layers
    // Area-like deck layers (GPS jamming hexagons) must not steal clicks from points on top of them.
    const hits = pickDeckAll(e.point).filter((h) => interactive.has(h.layerId));
    const fire = (h) => interactive.get(h.layerId).click?.({ ...h.object, layer: { id: h.layerId } }, e);
    const pointHit = hits.find((h) => !interactive.get(h.layerId).area);
    if (pointHit) return fire(pointHit);
    const ids = activeIds(map);
    const feats = ids.length ? map.queryRenderedFeatures(e.point, { layers: ids }) : [];
    if (feats.length) return interactive.get(feats[0].layer.id)?.click?.(feats[0], e);
    if (hits.length) fire(hits[0]);
  });

  let raf = 0;
  let lastEvt = null;
  map.on('mouseout', () => tipEl && (tipEl.style.display = 'none'));
  map.on('mousemove', (e) => {
    lastEvt = e;
    ctx.onPointerMove?.(e.lngLat);
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (store.get().tool) return;
      const hits = pickDeckAll(lastEvt.point, 4).filter((h) => interactive.has(h.layerId));
      const pointDeck = hits.find((h) => !interactive.get(h.layerId).area);
      const ids = activeIds(map);
      const feats = pointDeck ? [] : ids.length ? map.queryRenderedFeatures(lastEvt.point, { layers: ids }) : [];
      map.getCanvas().style.cursor = hits.length || feats.length ? 'pointer' : '';
      showTip(pointDeck?.object.properties || feats[0]?.properties || hits[0]?.object.properties, lastEvt.originalEvent);
    });
  });
}

// Hover preview: a small label next to the cursor (first useful property of the hovered feature).
const tipText = (p) => {
  if (!p) return '';
  if (p.callsign) return `${p.callsign} · ${p.alt ?? ''}`.trim();
  if (p.name) return String(p.name);
  if (p.place) return `M ${p.mag ?? ''} · ${p.place}`;
  if (p.frp != null) return `FRP ${p.frp} MW`;
  if (p.pct != null) return `GPS JAM ${p.pct}%`;
  return '';
};
let tipEl = null;
function showTip(props, ev) {
  const text = matchMedia('(hover: none)').matches ? '' : tipText(props); // no hover previews on touch screens
  if (!text) {
    if (tipEl) tipEl.style.display = 'none';
    return;
  }
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'hover-tip';
    document.body.appendChild(tipEl);
  }
  tipEl.textContent = text;
  tipEl.style.display = 'block';
  tipEl.style.left = `${ev.clientX}px`;
  tipEl.style.top = `${ev.clientY}px`;
}
