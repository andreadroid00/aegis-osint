import { defineGeoJsonLayer } from './_factory.js';
import { lazyViz } from './deckLazy.js';
import { loadDataset } from '../lib/dataset.js';

export default defineGeoJsonLayer({
  id: 'firms',
  label: 'THERMAL ANOMALIES (FIRMS)',
  icon: '🔥',
  color: 'var(--amber)',
  group: 'hazards',
  refreshEvery: 30 * 60_000,
  sourceId: 'firms',
  anomalyFilter: ['in', ['get', 'sev'], ['literal', ['high', 'extreme']]],
  legend: [
    ['#ff4a5e', 'FRP ≥100 MW'],
    ['#ff6b1a', 'FRP ≥35 MW'],
    ['#ffb020', 'MODERATO']
  ],
  layers: [],
  deck: { build: lazyViz('firmsViz'), animated: true, pickLayer: ['firms-deck', 'firms-dot'], anomalyPredicate: (f) => ['high', 'extreme'].includes(f.properties?.sev) },
  async load() {
    const { data, updated } = await loadDataset('firms');
    const feats = data.features || [];
    const high = feats.filter((f) => ['high', 'extreme'].includes(f.properties?.sev)).length;
    return { data, stats: { total: feats.length, high }, text: `${feats.length} HOTSPOT (${high} FRP ALTO) · AGG. ${updated || 'N/D'}` };
  },
  popup: (p) => ({
    title: `THERMAL // ${p.sat || 'FIRMS'}`,
    rows: [
      ['POWER (FRP)', `${p.frp} MW`, '#ff7b00'],
      ['CONFIDENCE', p.conf],
      ['DATE / TIME', `${p.date} ${p.time || ''}`],
      ['CYCLE', p.dn === 'D' ? 'DAY' : p.dn === 'N' ? 'NIGHT' : 'N/A']
    ]
  })
});
