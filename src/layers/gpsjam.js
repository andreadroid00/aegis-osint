import { defineGeoJsonLayer } from './_factory.js';
import { lazyViz } from './deckLazy.js';

export default defineGeoJsonLayer({
  id: 'gpsjam',
  label: 'EW // GPS JAMMING',
  icon: '📡',
  color: 'var(--red)',
  group: 'hazards',
  refreshEvery: 30 * 60_000,
  sourceId: 'gpsjam',
  legend: [['#ff4a5e', 'ALTO ≥10%'], ['#ffb020', 'MEDIO 2-10%']],
  layers: [],
  deck: { build: lazyViz('gpsjamViz'), pickLayer: 'gpsjam-deck', area: true, anomalyPredicate: f => f.properties?.level === 'high' },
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
