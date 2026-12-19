import { defineGeoJsonLayer } from './_factory.js';

export default defineGeoJsonLayer({
  id: 'earthquakes',
  label: 'SEISMIC (USGS)',
  icon: '◉',
  color: 'var(--amber)',
  group: 'hazards',
  refreshEvery: 60_000,
  sourceId: 'earthquakes',
  anomalyFilter: ['>=', ['to-number', ['coalesce', ['get', 'mag'], 0]], 4.0],
  layers: [
    {
      group: 'points',
      spec: {
        id: 'eq-layer',
        type: 'circle',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 2.5, 4, 7.0, 20],
          'circle-color': ['interpolate', ['linear'], ['get', 'mag'], 2.5, '#ffb800', 5.0, '#ff2a4b'],
          'circle-opacity': 0.65,
          'circle-stroke-width': 1,
          'circle-stroke-color': '#fff'
        }
      }
    }
  ],
  async load() {
    const res = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson');
    if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
    const data = await res.json();
    const feats = data.features || [];
    return { data, stats: { total: feats.length, major: feats.filter(f => Number(f.properties?.mag || 0) >= 4.5).length }, text: `${feats.length} EVENTS` };
  },
  popup: p => ({ title: 'SEISMIC // USGS', rows: [['MAG', `M ${p.mag}`, '#ff2a4b'], ['LOC', p.place]] })
});
