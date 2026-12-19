import { defineGeoJsonLayer } from './_factory.js';

export default defineGeoJsonLayer({
  id: 'gpsjam',
  label: 'EW // GPS JAMMING',
  icon: '📡',
  color: 'var(--red)',
  group: 'hazards',
  refreshEvery: 30 * 60_000,
  sourceId: 'gpsjam',
  popupLayer: 'gpsjam-fill',
  filterLayers: ['gpsjam-fill', 'gpsjam-outline'],
  anomalyFilter: ['==', ['get', 'level'], 'high'],
  legend: [['#ff2a4b', 'ALTO ≥10%'], ['#ffb800', 'MEDIO 2-10%']],
  layers: [
    { group: 'fills', spec: { id: 'gpsjam-fill', type: 'fill', paint: { 'fill-color': ['match', ['get', 'level'], 'high', '#ff2a4b', '#ffb800'], 'fill-opacity': ['match', ['get', 'level'], 'high', 0.42, 0.25] } } },
    { group: 'fills', spec: { id: 'gpsjam-outline', type: 'line', paint: { 'line-color': ['match', ['get', 'level'], 'high', '#ff2a4b', '#ffb800'], 'line-width': 1, 'line-opacity': 0.75 } } }
  ],
  async load() {
    const res = await fetch('/api/data/gpsjam');
    if (!res.ok) throw new Error(res.status === 404 ? 'PIPELINE DATI NON ANCORA ESEGUITA' : `HTTP ${res.status}`);
    const data = await res.json();
    const feats = data.features || [];
    const high = feats.filter(f => f.properties?.level === 'high').length;
    return { data, stats: { total: feats.length, high, date: data.metadata?.date }, text: `${feats.length} ZONE EW (${data.metadata?.date || 'LIVE'})` };
  },
  popup: p => ({
    title: `EW // GPS JAMMING (${String(p.level).toUpperCase()})`,
    rows: [['INTERFERENCE', `${p.pct}% AIRCRAFT`], ['AFFECTED / OK', `${p.bad} BAD / ${p.good} GOOD`], ['H3 CELL', p.hex], ['DATE', p.date]]
  })
});
