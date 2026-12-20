import { defineGeoJsonLayer } from './_factory.js';

export default defineGeoJsonLayer({
  id: 'hazards',
  label: 'FIRES & HAZARDS (NASA)',
  icon: '❖',
  color: 'var(--red)',
  group: 'hazards',
  refreshEvery: 5 * 60_000,
  sourceId: 'nasa',
  layers: [
    {
      group: 'points',
      spec: {
        id: 'nasa-layer',
        type: 'circle',
        paint: { 'circle-radius': 6, 'circle-color': '#ff2a4b', 'circle-opacity': 0.85, 'circle-stroke-width': 2, 'circle-stroke-color': '#ffb800' }
      }
    }
  ],
  async load() {
    const res = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=100');
    if (!res.ok) throw new Error(`EONET HTTP ${res.status}`);
    const json = await res.json();
    const features = (json.events || [])
      .map((ev) => {
        const g = ev.geometry?.[ev.geometry.length - 1];
        return g && g.type === 'Point'
          ? { type: 'Feature', geometry: g, properties: { title: ev.title, cat: ev.categories?.[0]?.title || 'Hazard', date: String(g.date).slice(0, 10) } }
          : null;
      })
      .filter(Boolean);
    return { data: { type: 'FeatureCollection', features }, stats: { total: features.length }, text: `${features.length} HAZARDS` };
  },
  popup: (p) => ({
    title: `NASA // ${String(p.cat).toUpperCase()}`,
    rows: [
      ['EVENT', p.title],
      ['DATE', p.date]
    ]
  })
});
