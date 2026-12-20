// Collects normalised point signals (intensity 0..1) from the live layers for the fusion engine.
import { cellToLatLng } from 'h3-js';
import { store } from './store.js';
import * as registry from './layerRegistry.js';
import { aircraftTools } from '../layers/aircraft.js';
import { FUSION } from './fusionConfig.js';

const feats = (id) => registry.get(id)?.getData?.()?.features || [];
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const T = FUSION.thresholds;

/** FIRMS: acq date "YYYY-MM-DD" + time "HHMM" (UTC). */
const firmsTs = (p) => {
  const m = /^(\d{2})(\d{2})$/.exec(String(p.time || '').padStart(4, '0'));
  const t = Date.parse(`${p.date}T${m ? `${m[1]}:${m[2]}` : '12:00'}:00Z`);
  return Number.isFinite(t) ? t : undefined;
};

/** `replay`: only sources that have an archive take part (FIRMS, GPS jam, quakes, EONET); live-only feeds are left out. */
export function collectSignals(now = Date.now(), { replay = false } = {}) {
  const out = [];
  for (const f of feats('firms')) {
    const p = f.properties || {};
    if (Number(p.frp) < T.firmsFrp) continue;
    const [lon, lat] = f.geometry.coordinates;
    out.push({
      id: `firms:${lat.toFixed(3)},${lon.toFixed(3)}`,
      type: 'firms',
      lat,
      lon,
      intensity: clamp01(Number(p.frp) / 100),
      label: `FIRMS ${p.frp} MW`,
      ts: firmsTs(p),
      layer: 'firms'
    });
  }
  for (const f of feats('gpsjam')) {
    const p = f.properties || {};
    if (!(Number(p.pct) >= T.gpsjamPct) || !p.hex) continue;
    let c;
    try {
      c = cellToLatLng(p.hex);
    } catch {
      continue;
    }
    out.push({
      id: `gps:${p.hex}`,
      type: 'gpsjam',
      lat: c[0],
      lon: c[1],
      intensity: clamp01(Number(p.pct) / 40),
      label: `GPS jam ${p.pct}%`,
      ts: Date.parse(`${p.date}T00:00:00Z`) + 86_400_000 || undefined,
      layer: 'gpsjam' /* daily product: valid until the end of its day */
    });
  }
  for (const a of replay ? [] : aircraftTools.notable()) {
    out.push({
      id: `air:${a.id}`,
      type: a.emergency ? 'emergency' : 'mil',
      lat: a.lat,
      lon: a.lon,
      intensity: a.emergency ? 1 : 0.55,
      label: a.emergency ? `squawk ${a.squawk} ${a.callsign}` : `militare ${a.callsign} (${a.type})`,
      ts: a.ts || now,
      layer: 'aircraft'
    });
  }
  for (const f of feats('earthquakes')) {
    const p = f.properties || {};
    const mag = Number(p.mag);
    if (!(mag >= T.quakeMag)) continue;
    const [lon, lat] = f.geometry.coordinates;
    out.push({
      id: `eq:${f.id || p.code || `${lat},${lon}`}`,
      type: 'quake',
      lat,
      lon,
      intensity: clamp01((mag - 4) / 3),
      label: `M${mag} ${p.place || ''}`.trim(),
      ts: Number(p.time) || undefined,
      url: p.url,
      layer: 'earthquakes'
    });
  }
  for (const f of feats('hazards')) {
    const p = f.properties || {};
    const [lon, lat] = f.geometry.coordinates;
    out.push({
      id: `eonet:${p.title}`,
      type: 'eonet',
      lat,
      lon,
      intensity: 0.5,
      label: `${p.cat}: ${p.title}`,
      ts: Date.parse(`${p.date}T12:00:00Z`) || undefined,
      layer: 'hazards'
    });
  }
  // News: one signal per geotag label (country-level centroid), strength grows with the number of critical items.
  const byLabel = new Map();
  for (const n of store.get().news.items || []) {
    if (!n.critical || !n.geo) continue;
    const cur = byLabel.get(n.geo.label) || { geo: n.geo, items: [] };
    cur.items.push(n);
    byLabel.set(n.geo.label, cur);
  }
  for (const [label, { geo, items }] of replay ? [] : byLabel) {
    const top = items.slice().sort((a, b) => b.ts - a.ts)[0];
    out.push({
      id: `news:${label}`,
      type: 'news',
      lat: geo.lat,
      lon: geo.lon,
      intensity: clamp01(0.35 + 0.12 * items.length),
      label: `${items.length} notizie critiche · ${label}`,
      ts: top.ts,
      url: top.link,
      layer: 'conflicts'
    });
  }
  for (const f of replay ? [] : feats('outages')) {
    const p = f.properties || {};
    if (!(Number(p.severity) >= T.outageScore)) continue;
    const [lon, lat] = f.geometry.coordinates;
    out.push({
      id: `net:${p.code}`,
      type: 'outage',
      lat,
      lon,
      intensity: clamp01(Number(p.severity)),
      label: `outage ${p.name}`,
      ts: now,
      url: `https://ioda.inetintel.cc.gatech.edu/country/${encodeURIComponent(p.code)}`,
      layer: 'outages'
    });
  }
  return out;
}
