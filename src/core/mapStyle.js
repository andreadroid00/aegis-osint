// AEGIS custom basemap: deep blue-black ocean, anthracite land, thin luminous borders, discreet labels.
// Built on OpenFreeMap vector tiles (free, no key; OpenMapTiles schema). Colours live in PALETTE, so a theme switch is a
// handful of setPaintProperty calls on `base-*` layers (no setStyle => no rebuild of data layers, no flicker).
export const OFM_TILEJSON = 'https://tiles.openfreemap.org/planet';
const OFM_GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

export const FONT_REGULAR = ['Noto Sans Regular'];
export const FONT_BOLD = ['Noto Sans Bold'];
export const FONT_ITALIC = ['Noto Sans Italic'];

export const PALETTE = {
  dark: {
    land: '#121b29',
    ocean: '#050d1b',
    ice: '#1b2738',
    wood: '#0f1a28',
    urban: '#16212f',
    waterway: '#0c1c33',
    road: '#2a3a50',
    roadMajor: '#3a516d',
    border: '#4fd8ee',
    borderGlow: '#18b8e0',
    state: '#5d7ea0',
    building: '#1c2a3d',
    label: '#b4c7d8',
    labelDim: '#6f8aa3',
    labelOcean: '#35567a',
    halo: '#050d1b'
  },
  light: {
    land: '#e7ebef',
    ocean: '#bdd3e6',
    ice: '#f4f7fa',
    wood: '#dde6e1',
    urban: '#dfe4ea',
    waterway: '#a9c4dc',
    road: '#c3ccd6',
    roadMajor: '#9fb0c2',
    border: '#146a93',
    borderGlow: '#2b8fbe',
    state: '#6c8aa6',
    building: '#d3dbe4',
    label: '#1c2a3a',
    labelDim: '#4b5e72',
    labelOcean: '#4e7399',
    halo: '#f3f6f9'
  }
};

const NAME = ['coalesce', ['get', 'name:it'], ['get', 'name:latin'], ['get', 'name']];
const SRC = 'openmaptiles';

/** Layer list for a theme. The same function feeds both the initial style and later paint updates. */
export function basemapLayers(theme) {
  const c = PALETTE[theme] || PALETTE.dark;
  return [
    { id: 'base-background', type: 'background', paint: { 'background-color': c.land } },
    {
      id: 'base-landcover-wood',
      type: 'fill',
      source: SRC,
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'farmland']]],
      paint: { 'fill-color': c.wood, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.0, 7, 0.55] }
    },
    {
      id: 'base-landcover-ice',
      type: 'fill',
      source: SRC,
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['ice', 'glacier']]],
      paint: { 'fill-color': c.ice, 'fill-opacity': 0.9 }
    },
    {
      id: 'base-landuse',
      type: 'fill',
      source: SRC,
      'source-layer': 'landuse',
      minzoom: 7,
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'retail']]],
      paint: { 'fill-color': c.urban, 'fill-opacity': 0.7 }
    },
    { id: 'base-water', type: 'fill', source: SRC, 'source-layer': 'water', paint: { 'fill-color': c.ocean } },
    {
      id: 'base-waterway',
      type: 'line',
      source: SRC,
      'source-layer': 'waterway',
      minzoom: 7,
      paint: { 'line-color': c.waterway, 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.4, 12, 1.4] }
    },
    {
      id: 'base-road',
      type: 'line',
      source: SRC,
      'source-layer': 'transportation',
      minzoom: 6,
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
      layout: { 'line-cap': 'round' },
      paint: {
        'line-color': c.roadMajor,
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.25, 10, 0.7],
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.3, 12, 1.6]
      }
    },
    {
      id: 'base-road-minor',
      type: 'line',
      source: SRC,
      'source-layer': 'transportation',
      minzoom: 10,
      filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary', 'minor', 'service']]],
      paint: { 'line-color': c.road, 'line-opacity': 0.8, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.3, 15, 1.2] }
    },
    {
      id: 'base-building',
      type: 'fill-extrusion',
      source: SRC,
      'source-layer': 'building',
      minzoom: 14.2,
      paint: {
        'fill-extrusion-color': c.building,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.85
      }
    },
    {
      id: 'base-state',
      type: 'line',
      source: SRC,
      'source-layer': 'boundary',
      minzoom: 3.5,
      filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': c.state, 'line-opacity': 0.5, 'line-width': 0.7, 'line-dasharray': [3, 2] }
    },
    {
      id: 'base-border-glow',
      type: 'line',
      source: SRC,
      'source-layer': 'boundary',
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': c.borderGlow,
        'line-opacity': theme === 'dark' ? 0.16 : 0.08,
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.5, 6, 6],
        'line-blur': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 5]
      }
    },
    {
      id: 'base-border',
      type: 'line',
      source: SRC,
      'source-layer': 'boundary',
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      layout: { 'line-join': 'round' },
      paint: { 'line-color': c.border, 'line-opacity': 0.7, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.3, 10, 2] }
    },
    {
      id: 'base-label-ocean',
      type: 'symbol',
      source: SRC,
      'source-layer': 'water_name',
      filter: ['==', ['get', 'class'], 'ocean'],
      layout: {
        'text-field': NAME,
        'text-font': FONT_ITALIC,
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 5, 17],
        'text-letter-spacing': 0.35,
        'text-transform': 'uppercase',
        'text-max-width': 8
      },
      paint: { 'text-color': c.labelOcean, 'text-opacity': 0.9 }
    },
    {
      id: 'base-label-state',
      type: 'symbol',
      source: SRC,
      'source-layer': 'place',
      minzoom: 4,
      maxzoom: 8,
      filter: ['==', ['get', 'class'], 'state'],
      layout: { 'text-field': NAME, 'text-font': FONT_REGULAR, 'text-size': 10.5, 'text-transform': 'uppercase', 'text-letter-spacing': 0.12, 'text-max-width': 7 },
      paint: { 'text-color': c.labelDim, 'text-halo-color': c.halo, 'text-halo-width': 1.2, 'text-opacity': 0.9 }
    },
    {
      id: 'base-label-city',
      type: 'symbol',
      source: SRC,
      'source-layer': 'place',
      minzoom: 3,
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: {
        'text-field': NAME,
        'text-font': FONT_REGULAR,
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 8, 13, 12, 16],
        'text-anchor': 'center',
        'text-max-width': 8,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 99]
      },
      paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.4, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.0, 4.5, 0.85] }
    },
    {
      id: 'base-label-country',
      type: 'symbol',
      source: SRC,
      'source-layer': 'place',
      maxzoom: 7,
      filter: ['==', ['get', 'class'], 'country'],
      layout: {
        'text-field': NAME,
        'text-font': FONT_BOLD,
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9.5, 4, 13, 6, 16],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.2,
        'text-max-width': 7,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 99]
      },
      paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.5, 'text-opacity': 0.88 }
    }
  ];
}

export function buildAegisStyle(theme) {
  return {
    version: 8,
    name: 'AEGIS',
    glyphs: OFM_GLYPHS,
    sources: { [SRC]: { type: 'vector', url: OFM_TILEJSON, attribution: ATTRIBUTION } },
    layers: basemapLayers(theme)
  };
}

/** Re-colour the basemap in place (no setStyle). */
export function applyBasemapTheme(map, theme) {
  for (const l of basemapLayers(theme)) {
    if (!map.getLayer(l.id)) continue;
    for (const [k, v] of Object.entries(l.paint || {})) map.setPaintProperty(l.id, k, v);
  }
}

/** Resolve which basemap to boot with: our OpenFreeMap style if its TileJSON answers quickly, else Carto. */
export async function probeBasemap(timeoutMs = 3500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(OFM_TILEJSON, { signal: ctrl.signal, cache: 'force-cache' });
    return res.ok ? 'aegis' : 'carto';
  } catch {
    return 'carto';
  } finally {
    clearTimeout(timer);
  }
}
