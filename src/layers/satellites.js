import { every, cancel } from '../core/scheduler.js';
import { ctx } from '../core/ctx.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { addLayer, upsertGeoJson, setVisibility, EMPTY_FC } from '../core/layerKit.js';
import { registerInteractive } from '../core/events.js';
import { openDossier } from '../ui/dossier.js';
import { circleFeature, lineFeature } from '../lib/geo.js';
// satellite.js (SGP4) is a lazy chunk: it loads with the first TLE response, off the map's critical path.
let O = null; // ../lib/orbit.js once loaded
const loadOrbit = async () => (O ||= await import('../lib/orbit.js'));
import { isVisible } from '../core/layerRegistry.js';
import { hhmm } from '../lib/format.js';

const MAX_TLE_AGE_DAYS = 30;
const IDS = ['recon-swaths-layer', 'recon-sats-layer', 'iss-trail-layer', 'sat-track-layer'];
let sats = []; // { ...meta, satrec }
let positions = [];
let issTrail = [];
let tleSource = null;
let passTimer = null;
let inited = false;
let trackFor = null; // sat name whose future ground track is drawn

function tick() {
  const map = ctx.map;
  if (!sats.length || !map?.getSource('recon-sats') || document.hidden) return;
  const now = new Date();
  const points = [];
  const swaths = [];
  positions = [];
  for (const s of sats) {
    const p = O.positionAt(s.satrec, now);
    if (!p) continue; // decayed / SGP4 error: never show an invented position
    positions.push({ name: s.name, cat: s.cat, lon: p.lon, lat: p.lat, altKm: p.altKm });
    points.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      properties: { name: s.name, cat: s.cat, alt: `${Math.round(p.altKm)} km`, color: s.color }
    });
    swaths.push(circleFeature(p.lon, p.lat, s.swathKm / 2, { name: s.name, color: s.color }, 48));
    if (s.id === 25544) {
      const last = issTrail[issTrail.length - 1];
      if (!last || Math.hypot(last[0] - p.lon, last[1] - p.lat) > 0.05) issTrail.push([p.lon, p.lat]);
      if (issTrail.length > 120) issTrail.shift();
    }
  }
  map.getSource('recon-sats').setData({ type: 'FeatureCollection', features: points });
  map.getSource('recon-swaths').setData({ type: 'FeatureCollection', features: swaths });
  const f = lineFeature(issTrail, { color: '#00ff66' });
  map.getSource('iss-trail').setData(f ? { type: 'FeatureCollection', features: [f] } : EMPTY_FC);
  const iss = positions.find((p) => p.name.includes('ISS')) || positions[0];
  setStats('satellites', { count: positions.length, iss: iss ? [iss.lon, iss.lat] : null });
  if (iss) setLayerStatus('satellites', 'live', `${iss.name} ${Math.round(iss.altKm)}km · ${positions.length} SATS LIVE · TLE ${tleSource}`);
}

function drawTrack() {
  const map = ctx.map;
  const s = sats.find((x) => x.name === trackFor);
  const lines = s ? O.groundTrack(s.satrec, new Date(), 90, 30) : [];
  const feats = lines.map((l) => ({ type: 'Feature', properties: { color: s.color }, geometry: { type: 'LineString', coordinates: l } }));
  map.getSource('sat-track')?.setData({ type: 'FeatureCollection', features: feats });
}

/** Real SGP4 pass prediction for the map centre (next 24 h). */
export function computePasses(point) {
  const from = new Date();
  const list = [];
  for (const s of sats) {
    for (const p of O.predictPasses(s.satrec, s.swathKm, point, from, 24)) list.push({ name: s.name, cat: s.cat, color: s.color, swathKm: s.swathKm, ...p });
  }
  list.sort((a, b) => a.start - b.start);
  return list.slice(0, 6);
}

/** Click-a-point UI: next passes of the EO/SAR constellation over (lon, lat) with times, and a 90-min ground track on demand. */
export function showPassesAt(lon, lat) {
  if (!sats.length) return ctx.log('PASSAGGI NON DISPONIBILI: TLE NON CARICATI', 'warn');
  const list = computePasses({ lon, lat }).filter((p) => p.end.getTime() > Date.now());
  const names = [...new Set(list.map((p) => p.name))].slice(0, 3);
  openDossier({
    id: `passes:${lon.toFixed(2)},${lat.toFixed(2)}`,
    coords: [lon, lat],
    keepView: true,
    build: () => ({
      title: `PASSAGGI // ${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      badge: 'SGP4',
      rows: list.length ? list.map((p) => [p.name, `${hhmm(p.start)}–${hhmm(p.end)} · EL ${Math.round(p.maxElevationDeg)}°`, p.color]) : [['PROSSIME 24 H', 'nessun passaggio']],
      extra: [['METODO', 'SGP4 su TLE ≤30 giorni; "passaggio" = il punto è dentro lo swath nominale']],
      actions: names.map((n, i) => ({ id: `track:${i}`, label: trackFor === n ? `NASCONDI ${n.split(' ')[0]}` : `ORBITA 90′ ${n.split(' ')[0]}`, active: trackFor === n }))
    }),
    onAction: (a) => {
      const n = names[Number(String(a).split(':')[1])];
      if (!n) return;
      trackFor = trackFor === n ? null : n;
      drawTrack();
    }
  });
}

function schedulePasses() {
  clearTimeout(passTimer);
  passTimer = setTimeout(() => {
    if (!sats.length) return;
    const c = ctx.map.getCenter();
    const point = { lon: c.lng, lat: c.lat };
    store.set({ passes: { point, list: computePasses(point), ts: Date.now() } });
  }, 700);
}

export const satTools = {
  find(q) {
    return positions
      .filter((s) => s.name.toUpperCase().includes(q) || s.cat.toUpperCase().includes(q))
      .slice(0, 3)
      .map((s) => ({
        kind: 'sat',
        title: `🛰 ${s.name}`,
        sub: `${s.cat} · ALT ${Math.round(s.altKm)} km`,
        badge: 'SAT',
        badgeColor: 'var(--green)',
        lon: s.lon,
        lat: s.lat,
        zoom: 3.5
      }));
  },
  issCoords: () => store.get().stats.satellites?.iss
};

function openSat(f) {
  const p = f.properties;
  openDossier({
    id: p.name,
    coords: f.geometry.coordinates.slice(),
    build: () => ({
      title: `ORBITAL // ${p.name}`,
      rows: [
        ['SENSOR', p.cat],
        ['ALTITUDE', p.alt, '#00ff66']
      ],
      actions: [{ id: 'track', label: trackFor === p.name ? 'NASCONDI ORBITA' : 'ORBITA 90′', active: trackFor === p.name }]
    }),
    onAction: (a) => {
      if (a !== 'track') return;
      trackFor = trackFor === p.name ? null : p.name;
      drawTrack();
    }
  });
}

export default {
  id: 'satellites',
  label: 'ORBITAL RECON & ISS',
  icon: '🛰',
  color: 'var(--cyan)',
  group: 'space',
  defaultVisible: true,
  refreshEvery: 30 * 60_000,
  alwaysRefresh: true,

  init() {
    this.onStyleReload();
    if (inited) return;
    inited = true;
    registerInteractive('recon-sats-layer', { click: openSat });
    ctx.map.on('moveend', () => isVisible('satellites') && schedulePasses());
    every('sat-tick', tick, 2000);
  },

  onStyleReload() {
    const map = ctx.map;
    upsertGeoJson(map, 'recon-swaths', EMPTY_FC);
    upsertGeoJson(map, 'recon-sats', EMPTY_FC);
    upsertGeoJson(map, 'iss-trail', EMPTY_FC);
    upsertGeoJson(map, 'sat-track', EMPTY_FC);
    addLayer(
      map,
      { id: 'recon-swaths-layer', type: 'fill', source: 'recon-swaths', paint: { 'fill-color': ['coalesce', ['get', 'color'], '#00f0ff'], 'fill-opacity': 0.1 } },
      'fills'
    );
    addLayer(
      map,
      { id: 'iss-trail-layer', type: 'line', source: 'iss-trail', paint: { 'line-color': '#00ff66', 'line-width': 1.6, 'line-opacity': 0.7, 'line-dasharray': [2, 2] } },
      'sats'
    );
    addLayer(
      map,
      {
        id: 'sat-track-layer',
        type: 'line',
        source: 'sat-track',
        paint: { 'line-color': ['coalesce', ['get', 'color'], '#00f0ff'], 'line-width': 1.8, 'line-opacity': 0.85, 'line-dasharray': [3, 2] }
      },
      'sats'
    );
    addLayer(
      map,
      {
        id: 'recon-sats-layer',
        type: 'circle',
        source: 'recon-sats',
        paint: { 'circle-radius': 6, 'circle-color': ['coalesce', ['get', 'color'], '#00ff66'], 'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' }
      },
      'sats'
    );
    tick();
    drawTrack();
  },

  setVisible: (_c, v) => setVisibility(ctx.map, IDS, v),

  async refresh() {
    try {
      const [res] = await Promise.all([fetch('/api/satellites').then((r) => r.json()), loadOrbit()]);
      if (!res.ok || !res.data?.satellites?.length) throw new Error(res.message || 'TLE non disponibili');
      const all = res.data.satellites.map((s) => ({ ...s, satrec: O.makeSatrec(s) }));
      // Refuse stale element sets (> MAX_TLE_AGE_DAYS): an old TLE yields confidently wrong positions.
      sats = all.filter((s) => O.tleAgeDays(s.satrec) <= MAX_TLE_AGE_DAYS);
      if (!sats.length) throw new Error(`TLE OBSOLETI (>${MAX_TLE_AGE_DAYS} GIORNI)`);
      tleSource = res.data.source;
      ctx.log(`ORBITAL TLE SYNCED (${tleSource}): ${sats.length} SATS`);
      tick();
      schedulePasses();
    } catch (e) {
      if (!sats.length) setLayerStatus('satellites', 'error', 'DATI NON DISPONIBILI (TLE)');
      else setLayerStatus('satellites', 'stale', 'TLE NON AGGIORNATI');
      throw e;
    }
  },

  getStats: () => store.get().stats.satellites,
  destroy() {
    cancel('sat-tick');
    clearTimeout(passTimer);
  }
};
