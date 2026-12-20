import { defineGeoJsonLayer, fetchEnvelope } from './_factory.js';
import { html, safeUrl } from '../lib/escape.js';
import { lazyViz } from './deckLazy.js';

export default defineGeoJsonLayer({
  id: 'conflicts',
  label: 'CONFLICTS (INTEL GEO)',
  icon: '✦',
  color: 'var(--magenta)',
  group: 'hazards',
  refreshEvery: 5 * 60_000,
  sourceId: 'gdelt',
  layers: [],
  deck: { build: lazyViz('conflictsViz'), animated: true, pickLayer: 'conflicts-deck' },
  async load() {
    const json = await fetchEnvelope('/api/conflicts');
    const data = json.data;
    // properties.links arrives as an array of plain data; MapLibre stringifies nested values in feature props.
    return {
      data,
      stats: { total: data.features.length, strong: data.features.filter((f) => Number(f.properties?.count) >= 20).length },
      text: `${data.features.length} HOTSPOTS (${json.source})`
    };
  },
  popup: (p) => {
    let links = [];
    try {
      links = typeof p.links === 'string' ? JSON.parse(p.links) : p.links || [];
    } catch {
      /* ignore */
    }
    return {
      title: `CONFLICT // ${p.name || 'SECTOR'}`,
      rows: [['HEADLINES', p.count]],
      body: html`${links.map((l) => (safeUrl(l.url) ? html`<a href="${safeUrl(l.url)}" target="_blank" rel="noopener noreferrer">[${l.src}] ${l.title}</a>` : ''))}`
    };
  }
});
