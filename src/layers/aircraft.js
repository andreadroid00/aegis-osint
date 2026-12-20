import { ctx } from '../core/ctx.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { registerDeck, setDeckVisible, requestDeck } from '../core/deck.js';
import { lazyViz } from './deckLazy.js';
import { iconAtlas } from '../core/icons.js';
import { bump } from '../core/perfCounters.js';
import { registerInteractive } from '../core/events.js';
import { openDossier, activeDossier, expandAction } from '../ui/dossier.js';
import * as tactical from '../core/tactical.js';
import * as history from '../core/trackHistory.js';
import { parseAircraft, interpolate, isEmergencySquawk, EMERGENCY_LABEL } from '../lib/aircraft.js';
import { quantizeCenter } from '../../api/_lib/airGrid.js';
import { trigger } from '../core/scheduler.js';
import { shareView, askAi } from '../ui/targetActions.js';
import { isVisible } from '../core/layerRegistry.js';

const aircraftViz = lazyViz('aircraftViz');
let raw = []; // parsed properties of the latest report
let all = []; // feature-like wrappers of `raw`, created once per NEW report
let items = []; // `all` after filters (what is drawn)
let halo = []; // military + emergency subset of `items`
let posKey = 0; // bumped by the dead-reckoning tick: deck re-evaluates getPosition only then
let posDt = 0;
let lastReportTs = 0;
let lastStatus = '';
let icons = null;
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

const position = w => interpolate(w.properties, posDt);

function iconDefs() {
  return (icons ||= iconAtlas(['plane-civ', 'plane-mil']));
}

function status(state, text) {
  const key = `${state}|${text}`;
  if (key === lastStatus) return; // no store patch (and no UI repaint) when nothing changed
  lastStatus = key;
  bump('statusWrites');
  setLayerStatus('aircraft', state, text);
}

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

/** Filter the current report into the drawn set. Runs on NEW data or a filter change only. */
function rebuild() {
  items = all.filter(w => passesFilter(w.properties));
  halo = items.filter(w => w.properties.mil === 1 || isEmergencySquawk(w.properties.squawk));
  bump('airRebuilds');
  const mil = items.reduce((n, w) => n + (w.properties.mil ? 1 : 0), 0);
  status('live', `${items.length} VOLI (${mil} MIL)${store.get().anomaliesOnly ? ' [ANOM]' : ` [${provider}]`}`);
  requestDeck();
}

/** Dead-reckoning step: only the position attribute is refreshed; tracked/locked/dossier targets follow. */
function advance(force = false) {
  if (!isVisible('aircraft') || !raw.length) return;
  if (moving && !force && !store.get().locked) return;
  posDt = (Date.now() - lastTs) / 1000;
  posKey++;
  bump('airPositionTicks');
  requestDeck();
  const trk = store.get().tracked;
  const lock = store.get().locked;
  const dossier = activeDossier();
  if (trk?.kind === 'air' && byId.has(trk.id)) {
    const p = byId.get(trk.id);
    const [lon, lat] = interpolate(p, posDt);
    history.record(p.trackId, lon, lat);
    tactical.render({ coords: [lon, lat], hdg: p.hdgNum, speedKn: p.gsKnots });
  }
  if (lock?.kind === 'air' && byId.has(lock.id) && !moving) tactical.followLock(interpolate(byId.get(lock.id), posDt));
  if (dossier && byId.has(dossier.id)) dossier.setLngLat(interpolate(byId.get(dossier.id), posDt));
}

function startRenderLoop() {
  clearTimeout(renderTimer);
  // 450 kn moves ~60 m in 0.5 s, so 1 Hz is invisible below z10 and saves CPU.
  const tick = () => {
    if (!document.hidden) advance(false);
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
    registerDeck('aircraft', {
      visible: isVisible('aircraft'),
      build: f => aircraftViz({ items, halo, posKey, position, icons: iconDefs(), light: store.get().theme === 'light', perf: f.perf }, f)
    });
    registerInteractive('air-deck', { click: f => openAir(f.properties, interpolate(f.properties, (Date.now() - lastTs) / 1000)) });
    store.subscribe((_s, patch) => patch.anomaliesOnly !== undefined && rebuild());
    const map = ctx.map;
    map.on('movestart', () => {
      moving = true;
    });
    map.on('moveend', () => {
      moving = false;
      advance(true);
      clearTimeout(moveTimer);
      moveTimer = setTimeout(() => isVisible('aircraft') && this.refresh().catch(() => {}), 350);
    });
    startRenderLoop();
  },

  // deck.gl layers survive map.setStyle(): nothing to recreate
  onStyleReload() {},

  setFilter(key, value) {
    filters[key] = key === 'search' ? String(value).trim().toUpperCase() : value;
    rebuild();
  },
  refilter: () => rebuild(),

  setVisible(_c, v) {
    setDeckVisible('aircraft', v);
    if (!v) status('idle', 'LAYER OFF');
    else if (all.length) {
      lastStatus = '';
      rebuild();
    }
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
      bump('airPolls');
      // same report as last poll (CDN-cached response): nothing to rebuild, positions keep extrapolating
      if (json.ts && json.ts === lastReportTs) {
        bump('airSameReports');
        return;
      }
      lastReportTs = json.ts || 0;
      bump('airNewReports');
      lastTs = Date.now();
      provider = json.data.provider || provider;
      const parsed = json.data.ac.map(parseAircraft).filter(Boolean);
      raw = parsed;
      byId = new Map(parsed.map(p => [p.trackId, p]));
      all = parsed.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.baseLon, p.baseLat] }, properties: p }));
      posDt = 0;
      posKey++;
      for (const p of parsed) {
        history.record(p.trackId, p.baseLon, p.baseLat, lastTs);
        history.recordMetric(p.trackId, p.altNum, p.gsKnots);
      }
      // statistics only when NEW data arrives
      const emg = parsed.filter(p => isEmergencySquawk(p.squawk)).length;
      setStats('aircraft', { total: parsed.length, mil: parsed.filter(p => p.mil).length, emergency: emg, ts: lastTs, provider });
      activeDossier()?.update();
      rebuild();
    } catch (e) {
      if (e.name === 'AbortError') return;
      status(raw.length ? 'stale' : 'error', raw.length ? `DATI VECCHI (${Math.round((Date.now() - lastTs) / 1000)}s) · ${e.message}` : `ERRORE ADS-B: ${e.message}`);
      throw e;
    }
  },

  onPerf: () => requestDeck(),
  onTheme: () => requestDeck(),
  getStats: () => store.get().stats.aircraft,
  popup: p => dossierData(p, false),
  destroy() {
    clearTimeout(renderTimer);
    abort?.abort();
  }
};

export const refreshAircraftNow = () => trigger('layer:aircraft');
