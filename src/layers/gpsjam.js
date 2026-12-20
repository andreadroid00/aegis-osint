import { defineGeoJsonLayer } from './_factory.js';
import { lazyViz } from './deckLazy.js';
import { loadDataset } from '../lib/dataset.js';

export default defineGeoJsonLayer({
  id: 'gpsjam',
  label: 'EW // GPS JAMMING',
  icon: '📡',
  color: 'var(--red)',
  group: 'hazards',
  refreshEvery: 30 * 60_000,
  sourceId: 'gpsjam',
  legend: [
    ['#ff4a5e', 'ALTO ≥10%'],
    ['#ffb020', 'MEDIO 2-10%']
  ],
  layers: [],
  deck: { build: lazyViz('gpsjamViz'), pickLayer: 'gpsjam-deck', area: true, anomalyPredicate: (f) => f.properties?.level === 'high' },
  async load() {
    const { data, updated } = await loadDataset('gpsjam');
    const feats = data.features || [];
    const high = feats.filter((f) => f.properties?.level === 'high').length;
    return {
      data,
      stats: { total: feats.length, high, date: data.metadata?.date },
      text: `${feats.length} CELLE (${high} ALTE) · DATO ${data.metadata?.date || 'N/D'} · AGG. ${updated || 'N/D'}`
    };
  },
  popup: (p) => ({
    title: `EW // GPS JAMMING (${String(p.level).toUpperCase()})`,
    rows: [
      ['INTERFERENCE', `${p.pct}% AIRCRAFT`],
      ['AFFECTED / OK', `${p.bad} BAD / ${p.good} GOOD`],
      ['H3 CELL', p.hex],
      ['DATE', p.date]
    ]
  })
});
