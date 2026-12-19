// Helpers every layer uses: z-ordered insertion, idempotent source/layer creation.
export const Z_GROUPS = ['imagery', 'weather', 'terminator', 'fills', 'lines', 'points', 'sats', 'ships', 'air', 'labels', 'tactical', 'tools'];
const placed = new Map(); // layer id -> group index

export function addLayer(map, spec, group) {
  if (map.getLayer(spec.id)) return false;
  const gi = Z_GROUPS.indexOf(group);
  let before;
  for (const l of map.getStyle().layers) {
    if (placed.has(l.id) && placed.get(l.id) > gi) {
      before = l.id;
      break;
    }
  }
  map.addLayer(spec, before);
  placed.set(spec.id, gi);
  return true;
}

export function upsertGeoJson(map, id, data, options = {}) {
  const src = map.getSource(id);
  if (src) src.setData(data);
  else map.addSource(id, { type: 'geojson', data, ...options });
}

export function setVisibility(map, ids, visible) {
  for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
}

export const EMPTY_FC = { type: 'FeatureCollection', features: [] };
