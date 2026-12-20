import { ctx } from '../core/ctx.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { registerDeck, setDeckVisible, requestDeck } from '../core/deck.js';
import { lazyViz } from './deckLazy.js';
import { iconAtlas } from '../core/icons.js';
import { bump } from '../core/perfCounters.js';
import { eligibleAtZoom, labelPriority, labelBox, declutter, iconPx, labelSizes } from '../lib/labels.js';
import { registerInteractive } from '../core/events.js';
import { openDossier, activeDossier, expandAction } from '../ui/dossier.js';
import * as tactical from '../core/tactical.js';
import * as history from '../core/trackHistory.js';
import { parseAircraft, interpolate, isEmergencySquawk, EMERGENCY_LABEL } from '../lib/aircraft.js';
import { quantizeCenter } from '../../api/_lib/airGrid.js';
import { every, cancel } from '../core/scheduler.js';
import { shareView, askAi } from '../ui/targetActions.js';
import { isVisible, isShown } from '../core/layerRegistry.js';

const aircraftViz = lazyViz('aircraftViz');
let raw = []; // parsed properties of the latest report
let all = []; // feature-like wrappers of `raw`, created once per NEW report
let items = []; // `all` after filters (what is drawn)
let halo = []; // military + emergency subset of `items`
let labels = []; // decluttered subset of `items` that carries a label
let labelOpts = { twoLine: false, size1: 12, size2: 11, offsetX: 12 };
let fontsReady = false;
let posKey = 0; // bumped by the dead-reckoning tick: deck re-evaluates getPosition only then
let posDt = 0;
let lastReportTs = 0;
let lastStatus = '';
let icons = null;
let byId = new Map();
let lastTs = Date.now();
let provider = 'RADAR';
let abort = null;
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
    actions: [
      expandAction(expanded),
      { id: 'trail', label: tracked ? 'STOP SCIA' : 'SCIA', active: tracked },
      { id: 'lock', label: locked ? 'UNLOCK' : 'LOCK CAM', active: locked },
      { id: 'share', label: 'CONDIVIDI' },
      { id: 'ask', label: "CHIEDI ALL'AI" }
    ]
  };
}

function openAir(p, coords) {
  const id = p.trackId;
  openDossier({
    id,
    coords,
    build: (expanded) => dossierData(byId.get(id) || p, expanded),
    onAction: (a, ctl) => {
      const cur = byId.get(id) || p;
      const c = ctl.popup.getLngLat();
      if (a === 'trail')
        tactical.toggleTrack({
          kind: 'air',
          id,
          label: cur.callsign,
          color: cur.mil ? '#ff2a4b' : '#00f0ff',
          coords: [c.lng, c.lat],
          hdg: cur.hdgNum,
          speedKn: cur.gsKnots,
          hex: cur.hex
        });
      if (a === 'lock') tactical.toggleLock({ kind: 'air', id, label: cur.callsign, coords: [c.lng, c.lat] });
      if (a === 'share') shareView(cur.callsign, [c.lng, c.lat]);
      if (a === 'ask') askAi(`Cosa può dirmi su ${cur.callsign} (${cur.type}, ${cur.reg}) e sul contesto operativo in quest'area?`);
    }
  });
}

const position = (w) => interpolate(w.properties, posDt);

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

/**
 * On the globe, a flight on the far side projects onto the visible disk; un-projecting that point lands on
 * the near side, far from the flight. Icons and labels ignore the depth buffer (so the globe never clips
 * them), therefore far-side flights must be dropped here.
 */
function globeVisible(map) {
  if (!store.get().globe || map.getZoom() >= 5) return null;
  return (p) => {
    const back = map.unproject(map.project([p.baseLon, p.baseLat]));
    const dLon = Math.abs(((back.lng - p.baseLon + 540) % 360) - 180);
    return Math.abs(back.lat - p.baseLat) < 1 && dLon < 1;
  };
}

/** Viewport + 35 % margin; on the globe also the visible hemisphere. */
function viewFilter() {
  const map = ctx.map;
  if (!map) return () => true;
  const onGlobe = globeVisible(map);
  if (map.getZoom() < 4) return onGlobe || (() => true);
  const b = map.getBounds();
  const w = b.getWest();
  const e = b.getEast();
  const s0 = b.getSouth();
  const n = b.getNorth();
  const mx = (e - w) * 0.35;
  const my = (n - s0) * 0.35;
  return (p) => {
    if (p.baseLat < s0 - my || p.baseLat > n + my) return false;
    let lon = p.baseLon;
    while (lon < w - mx) lon += 360;
    while (lon > e + mx) lon -= 360;
    if (lon < w - mx) return false;
    return !onGlobe || onGlobe(p);
  };
}

const selectedId = () => {
  const d = activeDossier();
  if (d && byId.has(d.id)) return d.id;
  const t = store.get().tracked;
  return t?.kind === 'air' ? t.id : null;
};

// Floating chrome over the map, in map-container pixels (only what is actually shown).
const OBSTACLE_SEL = '#topbar, #dock, #statusbar, .panel:not([hidden]), #sidebar:not([hidden]), #dossier-card.open';
function uiObstacles(map) {
  const r0 = map.getContainer().getBoundingClientRect();
  const out = [];
  for (const el of document.querySelectorAll(OBSTACLE_SEL)) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) out.push({ x0: r.left - r0.left - 4, y0: r.top - r0.top - 4, x1: r.right - r0.left + 4, y1: r.bottom - r0.top + 4 });
  }
  return out;
}

/**
 * Labels: zoom gating + priority + screen-space declutter (no overlaps, nothing cut at the edges).
 * Runs on new data, at moveend and on the position tick; cheap (projection of the drawn set only).
 */
function computeLabels() {
  const map = ctx.map;
  const z = map.getZoom();
  const sel = selectedId();
  const { size1, size2 } = labelSizes(z);
  const twoLine = z >= 8;
  labelOpts = { twoLine, size1, size2, offsetX: iconPx(z) * 0.55 + 3 };
  if (!fontsReady || !items.length) {
    labels = [];
    return;
  }
  const { clientWidth: W, clientHeight: H } = map.getContainer();
  const cands = [];
  for (const w of items) {
    const p = w.properties;
    if (!eligibleAtZoom(p, z, sel)) continue;
    const pt = map.project(position(w));
    if (pt.x < -50 || pt.y < -50 || pt.x > W + 50 || pt.y > H + 50) continue;
    const line2 = twoLine ? p.altLabel : '';
    cands.push({ id: p.trackId, w, prio: labelPriority(p, sel), pin: p.trackId === sel, box: labelBox(pt.x, pt.y, p.callsign, line2, labelOpts) });
  }
  const keep = declutter(cands, W, H, { obstacles: uiObstacles(map) });
  labels = cands.filter((c) => keep.has(c.id)).map((c) => c.w);
  bump('labelPasses');
}

/** Filter the current report into the drawn set. Runs on NEW data or a filter change only. */
function rebuild(reason = 'data') {
  const inView = viewFilter();
  items = all.filter((w) => inView(w.properties) && passesFilter(w.properties));
  halo = items.filter((w) => w.properties.mil === 1 || w.properties.emergency);
  bump(reason === 'view' ? 'airViewFilters' : 'airRebuilds');
  computeLabels();
  // the status counts every flight that passes the filters, not only those in view
  let total = 0;
  let mil = 0;
  for (const w of all) {
    if (!passesFilter(w.properties)) continue;
    total++;
    if (w.properties.mil) mil++;
  }
  status('live', `${total} VOLI (${mil} MIL)${store.get().anomaliesOnly ? ' [ANOM]' : ` [${provider}]`}`);
  requestDeck();
}

/** Dead-reckoning step: only the position attribute is refreshed; tracked/locked/dossier targets follow. */
function advance(force = false) {
  if (!isShown('aircraft') || !raw.length) return; // hidden or suspended (timeline replay): nothing to move
  if (moving && !force && !store.get().locked) return;
  posDt = (Date.now() - lastTs) / 1000;
  posKey++;
  bump('airPositionTicks');
  computeLabels();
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
  // 450 kn moves ~60 m in 0.5 s, so 1 Hz is invisible below z10 and saves CPU. Paused with the tab.
  every('air-tick', () => advance(false), 1000, { dynamic: () => (ctx.map.getZoom() > 9 ? 500 : 1000) });
}

export const aircraftTools = {
  find(queryUpper) {
    const out = [];
    const dt = (Date.now() - lastTs) / 1000;
    for (const p of raw) {
      if (p.callsign.includes(queryUpper) || p.reg.includes(queryUpper) || p.type.includes(queryUpper) || p.hex.includes(queryUpper)) {
        const [lon, lat] = interpolate(p, dt);
        out.push({
          kind: 'air',
          title: `${p.callsign} · ${p.type} (${p.reg})`,
          sub: `${p.alt} · ${p.vel}`,
          badge: p.mil ? 'MIL AIR' : 'AIR',
          badgeColor: p.mil ? 'var(--red)' : 'var(--cyan)',
          lon,
          lat,
          open: () => openAir(p, [lon, lat])
        });
        if (out.length >= 5) break;
      }
    }
    return out;
  },
  /** Military aircraft and emergency squawks currently in the feed (regional coverage only). */
  notable() {
    return raw
      .filter((p) => p.mil === 1 || isEmergencySquawk(p.squawk))
      .map((p) => ({
        id: p.trackId,
        callsign: p.callsign,
        type: p.type,
        lat: p.baseLat,
        lon: p.baseLon,
        mil: p.mil === 1,
        squawk: p.squawk,
        emergency: isEmergencySquawk(p.squawk),
        ts: lastTs
      }));
  },
  /** Debug: screen boxes of the labels currently drawn (overlap checks in the perf harness). */
  labelBoxes() {
    const map = ctx.map;
    return labels.map((w) => {
      const pt = map.project(position(w));
      return labelBox(pt.x, pt.y, w.properties.callsign, labelOpts.twoLine ? w.properties.altLabel : '', labelOpts);
    });
  },
  /** Debug: screen point and id of every flight that carries a label (icon/label consistency checks). */
  labelTargets() {
    const map = ctx.map;
    return labels.map((w) => ({ id: w.properties.trackId, ...map.project(position(w)) }));
  },
  /** All aircraft within radiusKm of a point (used by WHAT-IF; real data, not just what is rendered). */
  within(lat, lon, radiusKm, haversine) {
    return raw.filter((p) => haversine(lat, lon, p.baseLat, p.baseLon) <= radiusKm);
  }
};

export default {
  id: 'aircraft',
  label: 'AIRSPACE (MULTI-ADSB)',
  icon: '✈',
  color: 'var(--cyan)',
  group: 'tracking',
  defaultVisible: true,
  essential: true, // keeps polling during map gestures
  refreshEvery: 5000,
  filters: [
    {
      key: 'type',
      type: 'select',
      options: [
        ['all', 'NATURA: TUTTI'],
        ['civ', 'SOLO CIVILI'],
        ['mil', 'SOLO MILITARI'],
        ['emg', 'EMERGENZE (7700)']
      ]
    },
    {
      key: 'alt',
      type: 'select',
      options: [
        ['all', 'QUOTA: TUTTE'],
        ['high', 'ALTA (>30k ft)'],
        ['mid', 'MEDIA (10k-30k)'],
        ['low', 'BASSA (<10k ft)']
      ]
    },
    { key: 'search', type: 'text', placeholder: 'FILTRA CALLSIGN / TIPO (es. RYR, NATO, C130)...' }
  ],

  async init() {
    this.onStyleReload();
    if (inited) return;
    inited = true;
    registerDeck('aircraft', {
      visible: isVisible('aircraft'),
      build: (f) => aircraftViz({ items, halo, labels, labelOpts, posKey, position, icons: iconDefs(), light: store.get().theme === 'light', perf: f.perf }, f)
    });
    registerInteractive('air-deck', { click: (f) => openAir(f.properties, interpolate(f.properties, (Date.now() - lastTs) / 1000)) });
    store.subscribe((_s, patch) => {
      if (patch.anomaliesOnly !== undefined) rebuild('filter');
      else if (patch.globe !== undefined && all.length) rebuild('view');
      else if (patch.tracked !== undefined) computeLabels();
    });
    // deck.gl rasterises its glyph atlas once: wait for the bundled font, never bake a fallback font
    Promise.all(['700 13px "JetBrains Mono"', '400 11px "JetBrains Mono"'].map((f) => document.fonts.load(f)))
      .catch(() => {})
      .then(() => {
        fontsReady = true;
        computeLabels();
        requestDeck();
      });
    const map = ctx.map;
    map.on('movestart', () => {
      moving = true;
    });
    // While the globe turns, flights cross the horizon: refresh the visible set ~8 times a second.
    let lastCull = 0;
    map.on('move', () => {
      if (!all.length || !store.get().globe || map.getZoom() >= 5) return;
      const t = performance.now();
      if (t - lastCull < 120) return;
      lastCull = t;
      rebuild('view');
    });
    map.on('rotate', requestDeck); // icon angles follow the bearing
    map.on('moveend', () => {
      moving = false;
      if (all.length) rebuild('view'); // culling + labels for the new viewport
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
    rebuild('filter');
  },
  refilter: () => rebuild('filter'),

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
      const res = await fetch(`/api/airspace?lat=${q.lat}&lon=${q.lon}&zoom=${q.zoomBucket}`, { signal: ctrl.signal });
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
      byId = new Map(parsed.map((p) => [p.trackId, p]));
      all = parsed.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.baseLon, p.baseLat] }, properties: p }));
      posDt = 0;
      posKey++;
      for (const p of parsed) {
        history.record(p.trackId, p.baseLon, p.baseLat, lastTs);
        history.recordMetric(p.trackId, p.altNum, p.gsKnots);
      }
      const trk = store.get().tracked;
      history.prune(byId.keys(), lastTs, trk?.kind === 'air' ? trk.id : null);
      // statistics only when NEW data arrives
      const emg = parsed.filter((p) => isEmergencySquawk(p.squawk)).length;
      setStats('aircraft', { total: parsed.length, mil: parsed.filter((p) => p.mil).length, emergency: emg, ts: lastTs, provider });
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
  popup: (p) => dossierData(p, false),
  destroy() {
    cancel('air-tick');
    abort?.abort();
  }
};
