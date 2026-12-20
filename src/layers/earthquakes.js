import { defineGeoJsonLayer } from './_factory.js';
import { lazyViz } from './deckLazy.js';

export default defineGeoJsonLayer({
  id: 'earthquakes',
  label: 'SEISMIC (USGS)',
  icon: '◉',
  color: 'var(--amber)',
  group: 'hazards',
  refreshEvery: 60_000,
  sourceId: 'earthquakes',
  layers: [],
  deck: { build: lazyViz('quakesViz'), animated: true, pickLayer: 'quakes-deck', anomalyPredicate: (f) => Number(f.properties?.mag || 0) >= 4.0 },
  async load() {
    const res = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson');
    if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
    const data = await res.json();
    const feats = data.features || [];
    return { data, stats: { total: feats.length, major: feats.filter((f) => Number(f.properties?.mag || 0) >= 4.5).length }, text: `${feats.length} EVENTS` };
  },
  popup: (p) => ({
    title: 'SEISMIC // USGS',
    rows: [
      ['MAG', `M ${p.mag}`, '#ff2a4b'],
      ['LOC', p.place]
    ]
  })
});
