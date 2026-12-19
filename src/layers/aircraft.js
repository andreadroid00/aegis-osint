import { ctx } from '../core/ctx.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { addLayer, upsertGeoJson, setVisibility } from '../core/layerKit.js';
import { registerInteractive } from '../core/events.js';
import { openDossier, activeDossier, expandAction } from '../ui/dossier.js';
import * as tactical from '../core/tactical.js';
import * as history from '../core/trackHistory.js';
import { parseAircraft, interpolate, isEmergencySquawk, EMERGENCY_LABEL } from '../lib/aircraft.js';
import { quantizeCenter } from '../../api/_lib/airGrid.js';
import { trigger } from '../core/scheduler.js';
import { shareView, askAi } from '../ui/targetActions.js';
import { isVisible } from '../core/layerRegistry.js';
import { labelFont } from '../core/map.js';

const IDS = ['air-glow-layer', 'air-layer', 'air-labels-layer'];
let raw = []; // parsed properties of the latest report
let byId = new Map();
let lastTs = Date.now();
let provider = 'RADAR';
let abort = null;
let renderTimer = null;
let moveTimer = null;
let inited = false;
const filters = { type: 'all', alt: 'all', search: '' };

function dossierData(p, expanded) {
  const trk = store.get().tracked;
  const lock = store.get().locked;
  const tracked = trk?.kind === 'air' && trk.id === p.trackId;
  const locked = lock?.kind === 'air' && lock.id === p.trackId;
  const knots = p.gsKnots ? `${Math.round(p.gsKnots)} kn` : '0 kn';
  const mach = p.gsKnots > 180 ? `~M ${(p.gsKnots / 661.5).toFixed(2)}` : 'N/A';
  return {
    badge: p.mil ? 'MIL' : '',
    title: `AIR // ${p.callsign}`,
    rows: [
      ['MODEL', `${p.type} (${p.reg})`],
      ['ALTITUDE', p.alt],
      ['SPEED', p.vel],
      ['HEADING', p.hdg],
      ['SQUAWK', p.squawk || 'N/A']
    ],
    extra: [
      ['ALT (METRI)', p.altNum > 0 ? `${Math.round(p.altNum * 0.3048).toLocaleString('it-IT')} m` : '0 m'],
      ['SPEED (KN / MACH)', `${knots} / ${mach}`],
      ['ICAO HEX', p.hex || 'N/A'],
      ['COORDS', `${p.baseLat.toFixed(4)}°, ${p.baseLon.toFixed(4)}°`],
      ['TRAIL PTS', history.get(p.trackId).length]
    ],
    spark: [
      { label: 'QUOTA (FT)', values: history.getMetrics(p.trackId).alt, now: p.alt, color: '#00e5ff' },
      { label: 'VELOCITÀ (KN)', values: history.getMetrics(p.trackId).spd, now: knots, color: '#2bff88' }
    ],
    alert: EMERGENCY_LABEL[p.squawk] || '',
    links: p.hex ? [{ href: `https://globe.adsbexchange.com/?icao=${encodeURIComponent(p.hex)}`, label: 'ADSBX TELEMETRY' }] : [],
    actions: [expandAction(expanded), { id: 'trail', label: tracked ? 'STOP SCIA' : 'SCIA', active: tracked }, { id: 'lock', label: locked ? 'UNLOCK' : 'LOCK CAM', active: locked }, { id: 'share', label: 'CONDIVIDI' }, { id: 'ask', label: 'CHIEDI ALL\'AI' }]
  };
}

function openAir(p, coords) {
  const id = p.trackId;
  openDossier({
    id,
    coords,
    build: expanded => dossierData(byId.get(id) || p, expanded),
    onAction: (a, ctl) => {
      const cur = byId.get(id) || p;
      const c = ctl.popup.getLngLat();
      if (a === 'trail') tactical.toggleTrack({ kind: 'air', id, label: cur.callsign, color: cur.mil ? '#ff2a4b' : '#00f0ff', coords: [c.lng, c.lat], hdg: cur.hdgNum, speedKn: cur.gsKnots, hex: cur.hex });
      if (a === 'lock') tactical.toggleLock({ kind: 'air', id, label: cur.callsign, coords: [c.lng, c.lat] });
      if (a === 'share') shareView(cur.callsign, [c.lng, c.lat]);
      if (a === 'ask') askAi(`Cosa può dirmi su ${cur.callsign} (${cur.type}, ${cur.reg}) e sul contesto operativo in quest'area?`);
    }
  });
}

const labelPaint = light => ({
  'text-color': ['case', ['==', ['get', 'mil'], 1], light ? '#c4152b' : '#ff4a5e', light ? '#0f172a' : '#e6f1fa'],
  'text-halo-color': light ? 'rgba(248,251,255,0.92)' : 'rgba(5,13,23,0.9)'
});

function passesFilter(p) {
  const emg = isEmergencySquawk(p.squawk);
  if (store.get().anomaliesOnly && !(p.mil === 1 || emg)) return false;
  if (filters.type === 'civ' && p.mil === 1) return false;
  if (filters.type === 'mil' && p.mil === 0) return false;
  if (filters.type === 'emg' && !emg) return false;
  if (filters.alt === 'high' && p.altNum <= 30000) return false;
  if (filters.alt === 'mid' && (p.altNum < 10000 || p.altNum > 30000)) return false;
  if (filters.alt === 'low' && p.altNum >= 10000) return false;
  const q = filters.search;
  return !q || p.callsign.includes(q) || p.type.includes(q) || p.reg.includes(q) || p.hex.includes(q);
}

let moving = false;

/** Re-position (dead reckoning) + filter + push to the map. Statistics are NOT recomputed here. */
function renderFrame(force = false) {
  const map = ctx.map;
  if (!map?.getSource('aircraft') || !isVisible('aircraft')) return;
  if (moving && !force && !store.get().locked) return;
  const dt = (Date.now() - lastTs) / 1000;
  const feats = [];
  let mil = 0;
  let lockedCoords = null;
  const trk = store.get().tracked;
  const lock = store.get().locked;
  let liveTracked = null;
  const dossier = activeDossier();

  for (const p of raw) {
    const [lon, lat] = interpolate(p, dt);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (trk?.kind === 'air' && trk.id === p.trackId) {
      history.record(p.trackId, lon, lat);
      liveTracked = { coords: [lon, lat], hdg: p.hdgNum, speedKn: p.gsKnots };
    }
    if (lock?.kind === 'air' && lock.id === p.trackId) lockedCoords = [lon, lat];
    if (dossier?.id === p.trackId) dossier.setLngLat([lon, lat]);
    if (!passesFilter(p)) continue;
    if (p.mil) mil++;
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: p });
  }
  map.getSource('aircraft').setData({ type: 'FeatureCollection', features: feats });
  setLayerStatus('aircraft', 'live', `${feats.length} VOLI (${mil} MIL)${store.get().anomaliesOnly ? ' [ANOM]' : ` [${provider}]`}`);
  if (liveTracked) tactical.render(liveTracked);
  if (lockedCoords && !moving) tactical.followLock(lockedCoords);
}

function startRenderLoop() {
  clearInterval(renderTimer);
  // Dead-reckoning step: 450 kn moves ~60 m in 0.5 s, so 1 Hz is invisible below z10 and saves CPU.
  const tick = () => {
    if (!document.hidden) renderFrame(false);
    const z = ctx.map.getZoom();
    renderTimer = setTimeout(tick, z > 9 ? 500 : 1000);
  };
  renderTimer = setTimeout(tick, 1000);
}

export const aircraftTools = {
  find(queryUpper) {
    const out = [];
    const dt = (Date.now() - lastTs) / 1000;
    for (const p of raw) {
      if (p.callsign.includes(queryUpper) || p.reg.includes(queryUpper) || p.type.includes(queryUpper) || p.hex.includes(queryUpper)) {
        const [lon, lat] = interpolate(p, dt);
        out.push({ kind: 'air', title: `${p.callsign} · ${p.type} (${p.reg})`, sub: `${p.alt} · ${p.vel}`, badge: p.mil ? 'MIL AIR' : 'AIR', badgeColor: p.mil ? 'var(--red)' : 'var(--cyan)', lon, lat, open: () => openAir(p, [lon, lat]) });
        if (out.length >= 5) break;
      }
    }
    return out;
  },
  /** Military aircraft and emergency squawks currently in the feed (regional coverage only). */
  notable() {
    return raw.filter(p => p.mil === 1 || isEmergencySquawk(p.squawk)).map(p => ({ id: p.trackId, callsign: p.callsign, type: p.type, lat: p.baseLat, lon: p.baseLon, mil: p.mil === 1, squawk: p.squawk, emergency: isEmergencySquawk(p.squawk), ts: lastTs }));
  },
  /** All aircraft within radiusKm of a point (used by WHAT-IF; real data, not just what is rendered). */
  within(lat, lon, radiusKm, haversine) {
    return raw.filter(p => haversine(lat, lon, p.baseLat, p.baseLon) <= radiusKm);
  }
};

export default {
  id: 'aircraft',
  label: 'AIRSPACE (MULTI-ADSB)',
  icon: '✈',
  color: 'var(--cyan)',
  group: 'tracking',
  defaultVisible: true,
  refreshEvery: 5000,
  filters: [
    { key: 'type', type: 'select', options: [['all', 'NATURA: TUTTI'], ['civ', 'SOLO CIVILI'], ['mil', 'SOLO MILITARI'], ['emg', 'EMERGENZE (7700)']] },
    { key: 'alt', type: 'select', options: [['all', 'QUOTA: TUTTE'], ['high', 'ALTA (>30k ft)'], ['mid', 'MEDIA (10k-30k)'], ['low', 'BASSA (<10k ft)']] },
    { key: 'search', type: 'text', placeholder: 'FILTRA CALLSIGN / TIPO (es. RYR, NATO, C130)...' }
  ],

  async init() {
    this.onStyleReload();
    if (inited) return;
    inited = true;
    registerInteractive('air-layer', { click: f => openAir(f.properties, f.geometry.coordinates.slice()) });
    const map = ctx.map;
    map.on('movestart', () => {
      moving = true;
    });
    map.on('moveend', () => {
      moving = false;
      renderFrame(true);
      clearTimeout(moveTimer);
      moveTimer = setTimeout(() => isVisible('aircraft') && this.refresh().catch(() => {}), 350);
    });
    startRenderLoop();
  },

  onStyleReload() {
    const map = ctx.map;
    upsertGeoJson(map, 'aircraft', { type: 'FeatureCollection', features: [] });
    // soft red halo ONLY where it carries information: military and emergency squawks
    addLayer(map, {
      id: 'air-glow-layer',
      type: 'circle',
      source: 'aircraft',
      filter: ['any', ['==', ['get', 'mil'], 1], ['in', ['get', 'squawk'], ['literal', ['7500', '7600', '7700']]]],
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 9, 8, 15], 'circle-color': '#ff4a5e', 'circle-blur': 0.9, 'circle-opacity': store.get().perf ? 0 : 0.42 }
    }, 'air');
    addLayer(map, {
      id: 'air-layer',
      type: 'symbol',
      source: 'aircraft',
      layout: {
        'icon-image': ['case', ['==', ['get', 'mil'], 1], 'plane-mil', 'plane-civ'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.42, 6, 0.58, 10, 0.85],
        'icon-rotate': ['get', 'hdgNum'],
        'icon-rotation-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true
      }
    }, 'air');
    const light = store.get().theme === 'light';
    addLayer(map, {
      id: 'air-labels-layer',
      type: 'symbol',
      source: 'aircraft',
      minzoom: 7.5,
      layout: {
        'text-field': ['get', 'labelText'],
        'text-font': labelFont(),
        'text-size': ['interpolate', ['linear'], ['zoom'], 7.5, 9.5, 11, 11.5],
        'text-offset': [1.25, 0],
        'text-anchor': 'left',
        'text-optional': true
      },
      paint: {
        ...labelPaint(light),
        'text-halo-width': 1.5
      }
    }, 'labels');
    renderFrame(true);
  },

  setFilter(key, value) {
    filters[key] = key === 'search' ? String(value).trim().toUpperCase() : value;
    renderFrame(true);
  },
  refilter: () => renderFrame(true),

  setVisible(_c, v) {
    setVisibility(ctx.map, IDS, v);
    if (!v) setLayerStatus('aircraft', 'idle', 'LAYER OFF');
  },

  async refresh() {
    abort?.abort();
    const ctrl = (abort = new AbortController());
    const c = ctx.map.getCenter();
    const z = ctx.map.getZoom();
    const q = quantizeCenter(c.lat, c.lng, z);
    try {
      const res = await fetch(`/api/airspace?lat=${q.lat}&lon=${q.lon}&zoom=${z.toFixed(1)}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'ADS-B');
      lastTs = Date.now();
      provider = json.data.provider || provider;
      const parsed = json.data.ac.map(parseAircraft).filter(Boolean);
      raw = parsed;
      byId = new Map(parsed.map(p => [p.trackId, p]));
      for (const p of parsed) {
        history.record(p.trackId, p.baseLon, p.baseLat, lastTs);
        history.recordMetric(p.trackId, p.altNum, p.gsKnots);
      }
      // statistics only when NEW data arrives
      const emg = parsed.filter(p => isEmergencySquawk(p.squawk)).length;
      setStats('aircraft', { total: parsed.length, mil: parsed.filter(p => p.mil).length, emergency: emg, ts: lastTs, provider });
      activeDossier()?.update();
      renderFrame(true);
    } catch (e) {
      if (e.name === 'AbortError') return;
      setLayerStatus('aircraft', raw.length ? 'stale' : 'error', raw.length ? `DATI VECCHI (${Math.round((Date.now() - lastTs) / 1000)}s) · ${e.message}` : `ERRORE ADS-B: ${e.message}`);
      throw e;
    }
  },

  onPerf(perf) {
    if (ctx.map.getLayer('air-glow-layer')) ctx.map.setPaintProperty('air-glow-layer', 'circle-opacity', perf ? 0 : 0.42);
  },
  onTheme() {
    if (!ctx.map.getLayer('air-labels-layer')) return;
    for (const [k, v] of Object.entries(labelPaint(store.get().theme === 'light'))) ctx.map.setPaintProperty('air-labels-layer', k, v);
  },
  getStats: () => store.get().stats.aircraft,
  popup: p => dossierData(p, false),
  destroy() {
    clearTimeout(renderTimer);
    abort?.abort();
  }
};

export const refreshAircraftNow = () => trigger('layer:aircraft');
