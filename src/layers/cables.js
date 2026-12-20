import { defineGeoJsonLayer, fetchEnvelope } from './_factory.js';
import { lazyViz } from './deckLazy.js';

let cablesData = null;
export const cableTools = { data: () => cablesData };

export default defineGeoJsonLayer({
  id: 'cables',
  label: 'SUBSEA CABLES (NET)',
  icon: '🌐',
  color: 'var(--cyan)',
  group: 'infra',
  refreshEvery: 6 * 3600_000,
  sourceId: 'cables',
  sourceOptions: { tolerance: 0.6 },
  deck: { build: lazyViz('cablesViz'), animated: true, source: 'collection' },
  layers: [
    {
      group: 'lines',
      spec: {
        id: 'cables-layer',
        type: 'line',
        paint: { 'line-color': ['coalesce', ['get', 'color'], '#38bdf8'], 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.0, 7, 2.2], 'line-opacity': 0.65 }
      }
    }
  ],
  async load() {
    const json = await fetchEnvelope('/api/cables');
    cablesData = json.data;
    return { data: json.data, stats: { total: json.data.features.length }, text: `${json.data.features.length} DORSALI GLOBALI` };
  },
  popup: (p) => ({
    title: 'SUBSEA FIBER // TELEGEOGRAPHY',
    rows: [
      ['NAME', p.name || 'UNKNOWN CABLE'],
      ['ID', p.id || 'N/A']
    ]
  })
});
