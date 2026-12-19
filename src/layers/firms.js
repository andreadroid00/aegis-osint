import { defineGeoJsonLayer } from './_factory.js';
import { lazyViz } from './deckLazy.js';

export default defineGeoJsonLayer({
  id: 'firms',
  label: 'THERMAL ANOMALIES (FIRMS)',
  icon: '🔥',
  color: 'var(--amber)',
  group: 'hazards',
  refreshEvery: 30 * 60_000,
  sourceId: 'firms',
  anomalyFilter: ['in', ['get', 'sev'], ['literal', ['high', 'extreme']]],
  legend: [['#ff4a5e', 'FRP ≥100 MW'], ['#ff6b1a', 'FRP ≥35 MW'], ['#ffb020', 'MODERATO']],
  layers: [],
  deck: { build: lazyViz('firmsViz'), animated: true, pickLayer: 'firms-deck', anomalyPredicate: f => ['high', 'extreme'].includes(f.properties?.sev) },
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
