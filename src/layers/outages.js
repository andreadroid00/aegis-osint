import { defineGeoJsonLayer, fetchEnvelope } from './_factory.js';
import { lazyViz } from './deckLazy.js';
import { cableTools } from './cables.js';
import { minVertexDistanceKm } from '../lib/geo.js';
import { formatRelativeTime } from '../lib/format.js';
import { safeUrl } from '../lib/escape.js';

const NEAR_KM = 450;
let memo = { cables: null, feats: null, value: null };

/** Cables with a vertex within NEAR_KM of the outage (country centre), nearest first, max 3 per outage. Heuristic: IODA is country-level. */
export function cablesNear(lat, lon, fc = cableTools.data()) {
  const out = [];
  for (const f of fc?.features || []) {
    const d = minVertexDistanceKm(lat, lon, f.geometry);
    if (d <= NEAR_KM) out.push({ name: f.properties?.name || f.properties?.id || 'cavo', d, geometry: f.geometry });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 3);
}

const lines = (g) => (g.type === 'MultiLineString' ? g.coordinates : g.type === 'LineString' ? [g.coordinates] : []);

function nearForAll(feats) {
  const fc = cableTools.data();
  if (memo.feats === feats && memo.cables === fc) return memo.value;
  const byOutage = new Map();
  const paths = [];
  for (const f of feats) {
    const [lon, lat] = f.geometry.coordinates;
    const near = cablesNear(lat, lon, fc);
    byOutage.set(
      f.properties.code,
      near.map((n) => n.name)
    );
    for (const n of near) for (const l of lines(n.geometry)) paths.push({ path: l });
  }
  memo = { feats, cables: fc, value: { byOutage, paths } };
  return memo.value;
}

export const outageNames = (code) => memo.value?.byOutage.get(code) || [];

export default defineGeoJsonLayer({
  id: 'outages',
  label: 'INTERNET OUTAGES (IODA)',
  icon: '⊘',
  color: 'var(--amber)',
  group: 'infra',
  refreshEvery: 10 * 60_000,
  sourceId: 'outages',
  legend: [
    ['#ff4a5e', 'GRAVE'],
    ['#ffb020', 'PARZIALE']
  ],
  layers: [],
  deck: {
    build: (feats, frame) => lazyViz('outagesViz')({ features: feats, cables: nearForAll(feats).paths }, frame),
    pickLayer: 'outages-deck'
  },
  async load() {
    const json = await fetchEnvelope('/api/outages');
    const list = json.data.outages || [];
    const data = {
      type: 'FeatureCollection',
      features: list.map((o) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [o.lon, o.lat] },
        properties: { code: o.code, name: o.name, severity: o.severity, sources: o.sources.join(', '), since: o.since, score: o.score }
      }))
    };
    const major = list.filter((o) => o.severity >= 0.7).length;
    return { data, stats: { total: list.length, major }, text: list.length ? `${list.length} PAESI CON CALI (${major} GRAVI)` : 'NESSUN OUTAGE IN CORSO' };
  },
  popup: (p) => ({
    title: `OUTAGE // ${String(p.name).toUpperCase()}`,
    rows: [
      ['SEVERITÀ (LOG)', `${Math.round(p.severity * 100)}%`, p.severity >= 0.7 ? '#ff4a5e' : '#ffb020'],
      ['FONTI IODA', p.sources],
      ['DA', p.since ? formatRelativeTime(Number(p.since)) : 'N/D'],
      ['CAVI VICINI', outageNames(p.code).join(', ') || `nessuno entro ${NEAR_KM} km`]
    ],
    links: safeUrl(`https://ioda.inetintel.cc.gatech.edu/country/${p.code}`)
      ? [{ href: `https://ioda.inetintel.cc.gatech.edu/country/${encodeURIComponent(p.code)}`, label: 'IODA' }]
      : [],
    extra: [['POSIZIONE', 'centro del paese (dato a livello nazionale)']]
  })
});
