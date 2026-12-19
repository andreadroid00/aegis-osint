import { defineGeoJsonLayer } from './_factory.js';

export default defineGeoJsonLayer({
  id: 'firms',
  label: 'THERMAL ANOMALIES (FIRMS)',
  icon: '🔥',
  color: 'var(--amber)',
  group: 'hazards',
  refreshEvery: 30 * 60_000,
  sourceId: 'firms',
  anomalyFilter: ['in', ['get', 'sev'], ['literal', ['high', 'extreme']]],
  legend: [['#ff2a4b', 'FRP ≥100 MW'], ['#ff7b00', 'FRP ≥35 MW'], ['#ffb800', 'MODERATO']],
  layers: [
    {
      group: 'points',
      spec: {
        id: 'firms-layer',
        type: 'circle',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'frp'], 15, 3.5, 100, 9],
          'circle-color': ['match', ['get', 'sev'], 'extreme', '#ff2a4b', 'high', '#ff7b00', '#ffb800'],
          'circle-opacity': 0.78,
          'circle-stroke-width': 1,
          'circle-stroke-color': '#fff'
        }
      }
    }
  ],
  async load() {
    const res = await fetch('/api/data/firms');
    if (!res.ok) throw new Error(res.status === 404 ? 'PIPELINE DATI NON ANCORA ESEGUITA' : `HTTP ${res.status}`);
    const data = await res.json();
    const feats = data.features || [];
    const high = feats.filter(f => ['high', 'extreme'].includes(f.properties?.sev)).length;
    return { data, stats: { total: feats.length, high }, text: `${feats.length} HOTSPOTS` };
  },
  popup: p => ({
    title: `THERMAL // ${p.sat || 'FIRMS'}`,
    rows: [['POWER (FRP)', `${p.frp} MW`, '#ff7b00'], ['CONFIDENCE', p.conf], ['DATE / TIME', `${p.date} ${p.time || ''}`], ['CYCLE', p.dn === 'D' ? 'DAY' : p.dn === 'N' ? 'NIGHT' : 'N/A']]
  })
});
