import { ctx } from '../core/ctx.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { addLayer, setVisibility } from '../core/layerKit.js';
import { registerInteractive } from '../core/events.js';
import { openDossier, expandAction } from '../ui/dossier.js';
import * as tactical from '../core/tactical.js';
import { decodeShipInfo, shipNavStatus, isMilShip, validCourse } from '../lib/ais.js';
import { isVisible } from '../core/layerRegistry.js';

const filters = { type: 'all', status: 'all', search: '' };
let countTimer = null;
let inited = false;

const typeExpr = ['to-number', ['coalesce', ['get', 'type'], ['get', 'ship_type'], 0]];
const sogExpr = ['to-number', ['coalesce', ['get', 'sog'], 0]];

function applyFilters() {
  const map = ctx.map;
  if (!map.getLayer('ships-layer')) return;
  const typeF = store.get().anomaliesOnly ? 'mil' : filters.type;
  const c = ['all', ['any', ['!', ['has', 'kind']], ['==', ['get', 'kind'], 'vessel'], ['==', ['get', 'kind'], 'sar']]];
  const between = (a, b) => ['all', ['>=', typeExpr, a], ['<=', typeExpr, b]];
  if (typeF === 'mil') c.push(['any', ['==', typeExpr, 35], ['==', typeExpr, 51], ['==', typeExpr, 55], ['==', ['get', 'kind'], 'sar']]);
  else if (typeF === 'tanker') c.push(between(80, 89));
  else if (typeF === 'cargo') c.push(between(70, 79));
  else if (typeF === 'pass') c.push(['any', between(60, 69), between(40, 49)]);
  else if (typeF === 'fish') c.push(['==', typeExpr, 30]);
  else if (typeF === 'pleasure') c.push(['any', ['==', typeExpr, 36], ['==', typeExpr, 37]]);
  else if (typeF === 'tug') c.push(['any', between(31, 34), between(50, 59)]);
  if (filters.status === 'moving') c.push(['>=', sogExpr, 1]);
  else if (filters.status === 'fast') c.push(['>=', sogExpr, 12]);
  else if (filters.status === 'moored') c.push(['<', sogExpr, 1]);
  if (filters.search) {
    c.push([
      'any',
      ['>=', ['index-of', filters.search, ['upcase', ['coalesce', ['get', 'name'], '']]], 0],
      ['>=', ['index-of', filters.search, ['to-string', ['coalesce', ['get', 'mmsi'], '']]], 0]
    ]);
  }
  map.setFilter('ships-layer', c);
  if (map.getLayer('ships-halo-layer')) map.setFilter('ships-halo-layer', c);
  scheduleCount();
}

function scheduleCount() {
  clearTimeout(countTimer);
  countTimer = setTimeout(updateCount, 250);
}

function updateCount() {
  const map = ctx.map;
  if (!map.getLayer('ships-layer') || !isVisible('ships')) return;
  try {
    const feats = map.queryRenderedFeatures({ layers: ['ships-layer'] });
    const seen = new Set();
    let mil = 0;
    let lockedFeat = null;
    const lock = store.get().locked;
    for (const f of feats) {
      const m = String(f.properties.mmsi || f.id);
      if (seen.has(m)) continue;
      seen.add(m);
      if (isMilShip(f.properties.type ?? f.properties.ship_type, f.properties.kind)) mil++;
      if (lock?.kind === 'ship' && lock.id === m) lockedFeat = f;
    }
    setStats('ships', { inView: seen.size, mil });
    setLayerStatus('ships', 'live', `${seen.size} NAVI IN VISTA${mil ? ` (${mil} MIL/SAR)` : ''}`);
    if (lockedFeat) tactical.followLock(lockedFeat.geometry.coordinates.slice());
  } catch {
    /* map not ready */
  }
}

async function openShip(f) {
  const p = f.properties || {};
  const coords = f.geometry.coordinates.slice();
  const mmsi = String(p.mmsi || f.id || 'N/A');
  let d = {
    name: (p.name || `MMSI ${mmsi}`).trim(),
    type: p.type ?? p.ship_type,
    kind: p.kind,
    sog: p.sog,
    course: validCourse(p.cog) ?? validCourse(p.hdg) ?? validCourse(p.heading),
    callsign: 'N/A',
    imo: 'N/A',
    dest: 'N/A'
  };
  const build = (expanded) => {
    const info = decodeShipInfo(d.type, d.kind);
    const sogOk = d.sog != null && Number(d.sog) < 102;
    const trk = store.get().tracked;
    const lock = store.get().locked;
    const tracked = trk?.kind === 'ship' && trk.id === mmsi;
    const locked = lock?.kind === 'ship' && lock.id === mmsi;
    return {
      badge: info.mil ? 'MIL/SAR' : '',
      title: `AIS // ${d.name}`,
      rows: [
        ['TYPE', info.label, info.color],
        ['MMSI', mmsi],
        ['SPEED', sogOk ? `${Math.round(Number(d.sog) * 1.852)} km/h` : 'N/A'],
        ['COURSE', d.course != null ? `${Math.round(d.course)}°` : 'N/A'],
        ['DEST', d.dest]
      ],
      extra: [
        ['NAV STATUS', shipNavStatus(d.sog)],
        ['SPEED (KTS)', sogOk ? `${Number(d.sog).toFixed(1)} kn` : 'N/A'],
        ['IMO / CALL', `${d.imo} / ${d.callsign}`],
        ['COORDS', `${coords[1].toFixed(4)}°, ${coords[0].toFixed(4)}°`]
      ],
      links: [{ href: `https://openwaters.io/ais/vessels/${encodeURIComponent(mmsi)}`, label: 'OPEN VESSEL TRACK' }],
      actions: [
        expandAction(expanded),
        { id: 'trail', label: tracked ? 'STOP ROTTA' : 'ROTTA', active: tracked },
        { id: 'lock', label: locked ? 'UNLOCK' : 'LOCK CAM', active: locked }
      ]
    };
  };
  const ctl = openDossier({
    id: mmsi,
    coords,
    build,
    onAction: (a) => {
      const info = decodeShipInfo(d.type, d.kind);
      const sog = d.sog != null && Number(d.sog) < 102 ? Number(d.sog) : 0;
      if (a === 'trail') tactical.toggleTrack({ kind: 'ship', id: mmsi, label: d.name, color: info.color, coords, hdg: d.course ?? 0, speedKn: sog });
      if (a === 'lock') tactical.toggleLock({ kind: 'ship', id: mmsi, label: d.name, coords });
    }
  });

  try {
    const res = await (await fetch(`/api/ships?mmsi=${encodeURIComponent(mmsi)}`)).json();
    if (!res.ok) return;
    const v = res.data;
    d = {
      name: (v.name || d.name).trim(),
      type: v.type ?? d.type,
      kind: v.kind || d.kind,
      sog: v.sog ?? d.sog,
      course: validCourse(v.cog) ?? validCourse(v.hdg) ?? d.course,
      callsign: (v.callsign || '').trim() || 'N/A',
      imo: v.imo || 'N/A',
      dest: (v.destination || '').trim() || 'N/A'
    };
    if (store.get().tracked?.id === mmsi) tactical.updateTracked({ hdg: d.course ?? 0, speedKn: Number(d.sog) < 102 ? Number(d.sog) : 0 });
    ctl.update();
  } catch {
    /* basic dossier from tile properties stays */
  }
}

export const shipTools = {
  find(queryUpper) {
    const map = ctx.map;
    if (!map.getLayer('ships-layer')) return [];
    const out = [];
    const seen = new Set();
    for (const f of map.queryRenderedFeatures({ layers: ['ships-layer'] })) {
      const sp = f.properties || {};
      const mmsi = String(sp.mmsi || f.id || '');
      if (!mmsi || seen.has(mmsi)) continue;
      if (
        String(sp.name || '')
          .toUpperCase()
          .includes(queryUpper) ||
        mmsi.includes(queryUpper)
      ) {
        seen.add(mmsi);
        const info = decodeShipInfo(sp.type ?? sp.ship_type, sp.kind);
        const c = f.geometry.coordinates.slice();
        out.push({
          kind: 'ship',
          title: (sp.name || `MMSI ${mmsi}`).trim(),
          sub: `MMSI ${mmsi} · ${info.label}`,
          badge: info.mil ? 'MIL/SAR' : 'AIS',
          badgeColor: info.color,
          lon: c[0],
          lat: c[1],
          open: () => openShip(f)
        });
        if (out.length >= 5) break;
      }
    }
    return out;
  },
  /** Rendered vessels within a radius (limited to what vector tiles currently expose). */
  within(lat, lon, radiusKm, haversine) {
    const map = ctx.map;
    if (!map.getLayer('ships-layer')) return { total: 0, mil: 0 };
    let total = 0;
    let mil = 0;
    const seen = new Set();
    // querySourceFeatures covers every loaded tile (also outside the viewport / below the label-collision limit), unlike queryRenderedFeatures
    for (const f of map.querySourceFeatures('vessels', { sourceLayer: 'vessels' })) {
      const m = String(f.properties.mmsi || f.id);
      const c = f.geometry?.coordinates;
      if (seen.has(m) || !Array.isArray(c) || haversine(lat, lon, c[1], c[0]) > radiusKm) continue;
      seen.add(m);
      total++;
      if (isMilShip(f.properties.type ?? f.properties.ship_type, f.properties.kind)) mil++;
    }
    return { total, mil };
  }
};

export default {
  id: 'ships',
  label: 'MARITIME (AIS GLOBAL)',
  icon: '🚢',
  color: '#56b4e9',
  group: 'tracking',
  defaultVisible: true,
  filters: [
    {
      key: 'type',
      type: 'select',
      options: [
        ['all', 'TIPO: TUTTE'],
        ['mil', 'MILITARI / SAR / POL'],
        ['tanker', 'PETROLIERE / TANKER'],
        ['cargo', 'CARGO / CONTAINER'],
        ['pass', 'PASSEGGERI / TRAGH.'],
        ['fish', 'PESCHERECCI'],
        ['pleasure', 'YACHT / DIPORTO'],
        ['tug', 'RIMORCH. / SERVIZIO']
      ]
    },
    {
      key: 'status',
      type: 'select',
      options: [
        ['all', 'STATO: TUTTE'],
        ['moving', 'IN MOTO (>1 kn)'],
        ['fast', 'VELOCI (>12 kn)'],
        ['moored', 'FERME / ANCORA']
      ]
    },
    { key: 'search', type: 'text', placeholder: 'FILTRA NOME O MMSI (es. MSC, MAERSK, 247)...' }
  ],
  legend: [
    ['#ff4a5e', 'MIL'],
    ['#e69f00', 'TNK'],
    ['#56b4e9', 'CRG'],
    ['#f0e442', 'PAS'],
    ['#cc79a7', 'FSH'],
    ['#a58bff', 'YCT'],
    ['#d55e00', 'TUG'],
    ['#9aa8b6', 'OTH']
  ],

  init() {
    setLayerStatus('ships', 'loading', 'CONNECTING AIS...');
    this.onStyleReload();
    if (inited) return;
    inited = true;
    registerInteractive('ships-layer', { click: openShip });
    ctx.map.on('idle', scheduleCount);
    ctx.map.on('moveend', scheduleCount);
    store.subscribe((_s, patch) => patch.anomaliesOnly !== undefined && applyFilters());
  },

  onStyleReload() {
    const map = ctx.map;
    if (!map.getSource('vessels')) map.addSource('vessels', { type: 'vector', url: 'https://ais.openwaters.io/v1/vessels/tiles.json' });
    const sar = ['==', ['get', 'kind'], 'sar'];
    const between = (a, b) => ['all', ['>=', typeExpr, a], ['<=', typeExpr, b]];
    addLayer(
      map,
      {
        id: 'ships-halo-layer',
        type: 'circle',
        source: 'vessels',
        'source-layer': 'vessels',
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 3.5, 9, 9], 'circle-color': '#7fd7ff', 'circle-blur': 1, 'circle-opacity': store.get().perf ? 0 : 0.2 }
      },
      'ships'
    );
    addLayer(
      map,
      {
        id: 'ships-layer',
        type: 'symbol',
        source: 'vessels',
        'source-layer': 'vessels',
        layout: {
          'icon-image': [
            'case',
            ['any', ['==', typeExpr, 35], ['==', typeExpr, 51], ['==', typeExpr, 55], sar],
            'ship-mil',
            between(80, 89),
            'ship-tanker',
            between(70, 79),
            'ship-cargo',
            ['any', between(60, 69), between(40, 49)],
            'ship-pass',
            ['==', typeExpr, 30],
            'ship-fish',
            ['any', ['==', typeExpr, 36], ['==', typeExpr, 37]],
            'ship-pleasure',
            ['any', between(31, 34), between(50, 59)],
            'ship-tug',
            'ship-other'
          ],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.34, 6, 0.52, 10, 0.82],
          'icon-rotate': [
            'case',
            ['all', ['has', 'cog'], ['<', ['to-number', ['get', 'cog']], 360]],
            ['to-number', ['get', 'cog']],
            ['all', ['has', 'hdg'], ['<', ['to-number', ['get', 'hdg']], 360]],
            ['to-number', ['get', 'hdg']],
            ['all', ['has', 'heading'], ['<', ['to-number', ['get', 'heading']], 360]],
            ['to-number', ['get', 'heading']],
            0
          ],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true
        }
      },
      'ships'
    );
    applyFilters();
  },

  setFilter(key, value) {
    filters[key] = key === 'search' ? String(value).trim().toUpperCase() : value;
    applyFilters();
  },
  refilter: applyFilters,
  onPerf(perf) {
    if (ctx.map.getLayer('ships-halo-layer')) ctx.map.setPaintProperty('ships-halo-layer', 'circle-opacity', perf ? 0 : 0.2);
  },
  setVisible(_c, v) {
    setVisibility(ctx.map, ['ships-halo-layer', 'ships-layer'], v);
    if (v) scheduleCount();
    else setLayerStatus('ships', 'idle', 'LAYER OFF');
  },
  getStats: () => store.get().stats.ships
};
