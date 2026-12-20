import { defineGeoJsonLayer, fetchEnvelope } from './_factory.js';
import { lazyViz } from './deckLazy.js';

export default defineGeoJsonLayer({
  id: 'spaceweather',
  label: 'SPACE WEATHER (NOAA)',
  icon: '☀',
  color: 'var(--ok)',
  group: 'environment',
  refreshEvery: 10 * 60_000,
  alwaysRefresh: true, // the topbar badge needs it even when the aurora oval is hidden
  sourceId: 'aurora',
  legend: [['#3cff96', 'OVALE AURORALE (≥10%)']],
  layers: [],
  deck: { build: lazyViz('auroraViz'), pickLayer: 'aurora-deck' },
  async load() {
    const { data: d } = await fetchEnvelope('/api/spaceweather');
    const features = (d.aurora?.points || []).map(([lon, lat, p]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { p } }));
    return {
      data: { type: 'FeatureCollection', features },
      stats: { kp: d.kp.current, g: d.gScale, flare: d.flare?.current || null, flareMax: d.flare?.max || null, impact: d.impact, series: d.kp.series.map((s) => s.kp) },
      text: `Kp ${d.kp.current ?? 'N/D'} · G${d.gScale}${d.flare?.current ? ` · ${d.flare.current}` : ''}`
    };
  }
});
