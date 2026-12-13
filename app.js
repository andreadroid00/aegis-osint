const NEWS_CHANNELS = {
  world: [
    { name: 'BBC WORLD', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
    { name: 'AL JAZEERA', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
    { name: 'THE GUARDIAN', url: 'https://www.theguardian.com/world/rss' },
    { name: 'DW WORLD', url: 'https://rss.dw.com/rdf/rss-en-world' }
  ],
  cyber: [
    { name: 'THE HACKER NEWS', url: 'https://feeds.feedburner.com/TheHackersNews' },
    { name: 'BLEEPINGCOMPUTER', url: 'https://www.bleepingcomputer.com/feed/' },
    { name: 'KREBS SECURITY', url: 'https://krebsonsecurity.com/feed/' }
  ],
  europe: [
    { name: 'FRANCE 24', url: 'https://www.france24.com/en/rss' },
    { name: 'BBC EUROPE', url: 'https://feeds.bbci.co.uk/news/world/europe/rss.xml' },
    { name: 'POLITICO EU', url: 'https://www.politico.eu/feed/' },
    { name: 'EURONEWS', url: 'https://www.euronews.com/rss' }
  ],
  italia: [
    { name: 'ANSA MONDO', url: 'https://www.ansa.it/sito/notizie/mondo/mondo_rss.xml' },
    { name: 'ANSA CRONACA', url: 'https://www.ansa.it/sito/notizie/cronaca/cronaca_rss.xml' },
    { name: 'RAI NEWS', url: 'https://www.rainews.it/rss/tutti' },
    { name: 'SOLE 24 ORE', url: 'https://www.ilsole24ore.com/rss/mondo.xml' }
  ]
};

const CRITICAL_NEWS_REGEX = /\b(war|attack|missile|airstrike|strike|invasion|nuclear|explosion|earthquake|tsunami|cyberattack|ransomware|zero-day|breach|blackout|sanctions|emergency|alert|hostage|military|guerra|attacco|missil|raid|invasione|nucleare|esplosione|terremoto|emergenza|allerta|ostaggi|militare|crisi|abbattuto|drone)\b/i;

const NEWS_GEO_HOTSPOTS = [
  { rx: /\b(ukraine|ucraina|kyiv|kiev|kharkiv|odessa|donbas)\b/i, label: 'UKRAINE', lon: 31.5, lat: 48.5, zoom: 5.8 },
  { rx: /\b(russia|moscow|mosca|kremlin|cremlino)\b/i, label: 'MOSCOW', lon: 37.6, lat: 55.7, zoom: 5.5 },
  { rx: /\b(gaza|israel|israele|tel aviv|jerusalem|gerusalemme|west bank)\b/i, label: 'LEVANT', lon: 34.8, lat: 31.5, zoom: 7.0 },
  { rx: /\b(iran|tehran|teheran|hormuz)\b/i, label: 'IRAN / HORMUZ', lon: 54.0, lat: 27.5, zoom: 5.8 },
  { rx: /\b(red sea|mar rosso|yemen|houthi|bab el-mandeb)\b/i, label: 'RED SEA', lon: 42.5, lat: 15.0, zoom: 6.0 },
  { rx: /\b(lebanon|libano|beirut|hezbollah)\b/i, label: 'LEBANON', lon: 35.5, lat: 33.9, zoom: 7.5 },
  { rx: /\b(syria|siria|damascus|damasco)\b/i, label: 'SYRIA', lon: 38.0, lat: 35.0, zoom: 6.5 },
  { rx: /\b(taiwan|taipei|strait of taiwan)\b/i, label: 'TAIWAN', lon: 121.0, lat: 24.0, zoom: 6.8 },
  { rx: /\b(china|cina|beijing|pechino|south china sea)\b/i, label: 'CHINA', lon: 116.4, lat: 39.9, zoom: 5.0 },
  { rx: /\b(north korea|corea del nord|pyongyang)\b/i, label: 'KOREA', lon: 125.7, lat: 39.0, zoom: 6.2 },
  { rx: /\b(italy|italia|roma|rome|milano|napoli|sicilia)\b/i, label: 'ITALY', lon: 12.5, lat: 41.9, zoom: 6.0 },
  { rx: /\b(france|francia|paris|parigi)\b/i, label: 'FRANCE', lon: 2.35, lat: 48.85, zoom: 6.0 },
  { rx: /\b(germany|germania|berlin|berlino)\b/i, label: 'GERMANY', lon: 13.4, lat: 52.5, zoom: 6.0 },
  { rx: /\b(uk|britain|london|londra)\b/i, label: 'UK', lon: -0.12, lat: 51.5, zoom: 6.0 },
  { rx: /\b(usa|united states|washington|pentagon|pentagono|new york)\b/i, label: 'USA', lon: -77.0, lat: 38.9, zoom: 5.5 }
];

const MIL_CALLSIGN_PREFIXES = [
  'NATO', 'RCH', 'CNV', 'IAM', 'MM', 'BAF', 'GAF', 'FAF', 'RAF',
  'USAF', 'NAVY', 'ARMY', 'PAT', 'RRR', 'ASY', 'FNY', 'HKY', 'PLF',
  'SHF', 'TUAF', 'FORTE', 'HOMER', 'JAKE', 'LAGR', 'NCHO', 'QID'
];

const FALLBACK_TLE_SATS = [
  {
    name: 'ISS (ZARYA)',
    cat: 'ORBITAL STATION',
    swathKm: 350,
    color: '#00ff66',
    line1: '1 25544U 98067A   26346.50000000  .00016717  00000-0  30125-3 0  9991',
    line2: '2 25544  51.6400 120.4500 0005500  85.2000 274.9500 15.50050000485001'
  },
  {
    name: 'SENTINEL-1A',
    cat: 'RADAR SAR (ESA)',
    swathKm: 250,
    color: '#00f0ff',
    line1: '1 39634U 14016A   26346.50000000  .00000120  00000-0  38000-4 0  9992',
    line2: '2 39634  98.1818  62.4000 0001300  88.5000 271.6000 14.59198000674005'
  },
  {
    name: 'SENTINEL-2A',
    cat: 'OPTICAL RECON (ESA)',
    swathKm: 290,
    color: '#38bdf8',
    line1: '1 40697U 15028A   26346.50000000  .00000090  00000-0  42000-4 0  9993',
    line2: '2 40697  98.5690 145.2000 0001200  92.1000 268.0000 14.30818000598004'
  },
  {
    name: 'SENTINEL-2B',
    cat: 'OPTICAL RECON (ESA)',
    swathKm: 290,
    color: '#38bdf8',
    line1: '1 42063U 17013A   26346.50000000  .00000095  00000-0  43000-4 0  9994',
    line2: '2 42063  98.5690 325.2000 0001200  91.4000 268.7000 14.30818000508008'
  },
  {
    name: 'LANDSAT 8',
    cat: 'EARTH OBS (NASA)',
    swathKm: 185,
    color: '#ffb800',
    line1: '1 39084U 13008A   26346.50000000  .00000110  00000-0  35000-4 0  9995',
    line2: '2 39084  98.2100 198.5000 0001400  95.0000 265.1000 14.57110000732009'
  },
  {
    name: 'LANDSAT 9',
    cat: 'EARTH OBS (NASA)',
    swathKm: 185,
    color: '#ffb800',
    line1: '1 49260U 21088A   26346.50000000  .00000105  00000-0  34000-4 0  9996',
    line2: '2 49260  98.2150  18.5000 0001350  94.2000 265.9000 14.57110000278002'
  },
  {
    name: 'NOAA 20 (JPSS-1)',
    cat: 'VIIRS / FIRMS',
    swathKm: 500,
    color: '#d946ef',
    line1: '1 43013U 17073A   26346.50000000  .00000075  00000-0  51000-4 0  9997',
    line2: '2 43013  98.7400 242.1000 0001500  82.0000 278.1000 14.19560000468001'
  }
];

const state = {
  channel: 'critical',
  allNews: [],
  expandedNewsIds: new Set(),
  newsSearchQuery: '',
  rightExpanded: false,
  leftWasOpenBeforeExpand: true,
  aiLoading: false,
  issCoords: null,
  issTrail: [],
  satTles: [],
  satPositions: [],
  cablesData: null,
  gpsJamHighCount: 0,
  firmsHighCount: 0,
  eqMajorCount: 0,
  whatIfMode: false,
  globeEnabled: true,
  radioPlaying: false,
  rawAircraft: [],
  lastAirTs: Date.now(),
  airProvider: 'RADAR',
  airHistory: new Map(),
  fetchedTraces: new Set(),
  selectedTrack: null,
  lockedTarget: null,
  activePopup: null,
  activeAirProps: null,
  expandedDossier: false,
  anomaliesOnly: false,
  terminatorEnabled: false,
  airAbort: null,
  camAbort: null,
  moveTimer: null,
  shipCountTimer: null,
  searchTimer: null,
  airLoading: false,
  isMoving: false,
  satEnabled: false,
  terrainEnabled: false,
  webcams: [],
  activeCam: null,
  camMode: 'player'
};

const DOM = {
  coords: document.getElementById('coords-display'),
  clock: document.getElementById('utc-clock'),
  airCount: document.getElementById('air-count'),
  shipsCount: document.getElementById('ships-count'),
  toggleAir: document.getElementById('toggle-air'),
  toggleShips: document.getElementById('toggle-ships'),
  toggleCams: document.getElementById('toggle-cams'),
  airType: document.getElementById('filter-air-type'),
  airAlt: document.getElementById('filter-air-alt'),
  airSearch: document.getElementById('filter-air-search'),
  logFeed: document.getElementById('log-feed'),
  geoInput: document.getElementById('geo-search'),
  geoResults: document.getElementById('geo-results'),
  btnSat: document.getElementById('btn-sat'),
  btn3d: document.getElementById('btn-3d'),
  btnGlobe: document.getElementById('btn-globe'),
  btnWhatIf: document.getElementById('btn-whatif'),
  btnAnomalies: document.getElementById('btn-anomalies'),
  btnTerminator: document.getElementById('btn-terminator'),
  tensionPill: document.getElementById('tension-pill'),
  tensionScore: document.getElementById('tension-score'),
  reconNextPass: document.getElementById('recon-next-pass')
};

function setLeftPanelVisible(visible) {
  const sb = document.getElementById('sidebar'), term = document.getElementById('terminal');
  const btn = document.getElementById('btn-toggle-left'), icon = document.getElementById('icon-left');
  sb.classList.toggle('hidden-left', !visible);
  term.classList.toggle('hidden-left', !visible);
  btn.classList.toggle('collapsed', !visible);
  icon.innerText = visible ? '▼ HIDE' : '▶ SHOW';
}

function toggleLeftPanel() {
  const sb = document.getElementById('sidebar');
  const isCurrentlyHidden = sb.classList.contains('hidden-left');
  if (isCurrentlyHidden && state.rightExpanded) setRightExpanded(false);
  setLeftPanelVisible(isCurrentlyHidden);
}

function setRightExpanded(expand) {
  const ip = document.getElementById('intel-panel');
  const bar = document.getElementById('right-drawer-bar');
  const btnTop = document.getElementById('btn-expand-right');
  const edgeIcon = document.getElementById('edge-expand-icon');
  const iconRight = document.getElementById('icon-right');
  const leftToggle = document.getElementById('btn-toggle-left');

  state.rightExpanded = expand;

  if (expand) {
    ip.classList.remove('hidden-right');
    bar.classList.remove('collapsed');
    if (iconRight) iconRight.innerText = '▼ HIDE';

    const sb = document.getElementById('sidebar');
    state.leftWasOpenBeforeExpand = !sb.classList.contains('hidden-left');
    setLeftPanelVisible(false);
    if (leftToggle) leftToggle.style.display = 'none';
  } else {
    if (leftToggle) leftToggle.style.display = '';
    if (state.leftWasOpenBeforeExpand && window.innerWidth > 768) {
      setLeftPanelVisible(true);
    }
  }

  ip.classList.toggle('expanded-right', expand);
  bar.classList.toggle('expanded-right', expand);
  if (btnTop) {
    btnTop.innerText = expand ? '⤡ REDUCE' : '⤢ EXPAND';
    btnTop.classList.toggle('active', expand);
  }
  if (edgeIcon) edgeIcon.innerText = expand ? '⤡' : '⤢';
}

function toggleRightExpand(e) {
  if (e) e.stopPropagation();
  setRightExpanded(!state.rightExpanded);
}

function toggleRightPanel() {
  const ip = document.getElementById('intel-panel');
  const btn = document.getElementById('right-drawer-bar'), icon = document.getElementById('icon-right');
  const isHidden = ip.classList.toggle('hidden-right');
  if (isHidden && state.rightExpanded) {
    setRightExpanded(false);
    ip.classList.add('hidden-right');
  }
  btn.classList.toggle('collapsed', isHidden);
  icon.innerText = isHidden ? '◀ SHOW' : '▼ HIDE';
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (state.whatIfMode) toggleWhatIfMode();
    if (state.rightExpanded) setRightExpanded(false);
  }
});

function addLog(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `log-entry ${type === 'warn' ? 'log-warn' : type === 'err' ? 'log-err' : ''}`;
  el.innerHTML = `<span class="log-time">[${new Date().toISOString().substr(11, 8)}]</span>${msg}`;
  DOM.logFeed.prepend(el);
  if (DOM.logFeed.children.length > 25) DOM.logFeed.lastChild.remove();
}

setInterval(() => {
  if (!document.hidden) DOM.clock.innerText = new Date().toISOString().substr(11, 8) + ' Z';
}, 1000);

const MAP_STYLES = {
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
};

const initialThemeAttr = document.documentElement.getAttribute('data-theme') || 'dark';

const map = new maplibregl.Map({
  container: 'map',
  style: MAP_STYLES[initialThemeAttr] || MAP_STYLES.dark,
  center: [14.5, 38.5],
  zoom: 5.5,
  renderWorldCopies: false,
  fadeDuration: 0,
  maxTileCacheSize: 140
});
map.addControl(new maplibregl.NavigationControl(), 'bottom-right');

function applySpaceSky() {
  const isLight = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light';
  try {
    if (typeof map.setSky === 'function') {
      map.setSky(
        isLight
          ? {
              'sky-color': '#cbd5e1',
              'horizon-color': '#e2e8f0',
              'fog-color': '#cbd5e1',
              'sky-horizon-blend': 0.5,
              'horizon-fog-blend': 0.5,
              'atmosphere-blend': 0.5
            }
          : {
              'sky-color': '#02050b',
              'horizon-color': '#0b223f',
              'fog-color': '#02050b',
              'sky-horizon-blend': 0.35,
              'horizon-fog-blend': 0.4,
              'atmosphere-blend': 0.85
            }
      );
    }
  } catch {}
}

function applyGlobeProjection() {
  try {
    if (typeof map.setProjection === 'function') {
      map.setProjection({ type: state.globeEnabled ? 'globe' : 'mercator' });
    }
    applySpaceSky();
  } catch {}
}

function toggleGlobeProjection() {
  state.globeEnabled = !state.globeEnabled;
  if (DOM.btnGlobe) DOM.btnGlobe.classList.toggle('active', state.globeEnabled);
  applyGlobeProjection();
  addLog(state.globeEnabled ? '3D GLOBE PROJECTION ON (FULL PLANET ZOOM)' : '2D MERCATOR PROJECTION ON');
}

function updateTensionScore() {
  const milAir = state.rawAircraft.filter(a => a.properties.mil === 1).length;
  const emgAir = state.rawAircraft.filter(a => isEmergencySquawk(a.properties.squawk)).length;
  const critNews = state.allNews.filter(n => n.critical).length;
  const ewHigh = state.gpsJamHighCount || 0;
  const firmsHigh = state.firmsHighCount || 0;
  const eqMajor = state.eqMajorCount || 0;

  const airScore = Math.min(20, milAir * 0.8 + emgAir * 12);
  const newsScore = Math.min(25, (critNews / 45) * 25);
  const ewScore = Math.min(20, (ewHigh / 90) * 20);
  const thermalScore = Math.min(20, (firmsHigh / 180) * 20);
  const seismicScore = Math.min(15, eqMajor * 3.5);

  const score = Math.max(8, Math.min(99, Math.round(airScore + newsScore + ewScore + thermalScore + seismicScore)));
  if (DOM.tensionScore) DOM.tensionScore.innerText = `${score}/100`;
  if (DOM.tensionPill) DOM.tensionPill.classList.toggle('high', score >= 70);
}

function detectMilitaryAircraft(a, callsignUpper) {
  if (a.dbFlags && (Number(a.dbFlags) & 1)) return true;
  if (a.mil === true || Number(a.mil) === 1) return true;
  if (typeof a.desc === 'string' && /(military|air force|navy|army|defense|defence|fighter|tanker|recon)/i.test(a.desc)) {
    return true;
  }
  return MIL_CALLSIGN_PREFIXES.some(pfx => callsignUpper.startsWith(pfx));
}

function isEmergencySquawk(squawk) {
  return squawk === '7700' || squawk === '7600' || squawk === '7500';
}

function buildTerminatorGeoJSON(date = new Date()) {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const jd = date.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;

  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = (q + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad)) % 360;
  const e = 23.439 - 0.00000036 * d;
  const dec = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;

  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ra = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg / 15;
  let subsolarLon = (ra - gmst) * 15;
  subsolarLon = ((subsolarLon + 540) % 360) - 180;

  const nightPoleLat = dec >= 0 ? -90 : 90;
  const coords = [];

  for (let lon = -180; lon <= 180; lon += 2) {
    const ha = (lon - subsolarLon) * rad;
    let lat;
    if (Math.abs(dec) < 0.05) {
      lat = Math.cos(ha) >= 0 ? -89.9 : 89.9;
    } else {
      lat = Math.atan(-Math.cos(ha) / Math.tan(dec * rad)) * deg;
    }
    coords.push([lon, Number(lat.toFixed(3))]);
  }

  coords.push([180, nightPoleLat]);
  coords.push([-180, nightPoleLat]);
  coords.push(coords[0]);

  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [coords] }
    }]
  };
}

function updateTerminatorLayer() {
  if (!state.terminatorEnabled) {
    if (map.getLayer('terminator-layer')) map.setLayoutProperty('terminator-layer', 'visibility', 'none');
    return;
  }

  const geo = buildTerminatorGeoJSON(new Date());
  const isLight = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light';

  if (!map.getSource('terminator')) {
    map.addSource('terminator', { type: 'geojson', data: geo });
  } else {
    map.getSource('terminator').setData(geo);
  }

  if (!map.getLayer('terminator-layer')) {
    const layers = map.getStyle().layers || [];
    const targetBefore = layers.find(l =>
      ['cables-layer', 'ships-layer', 'air-layer', 'gpsjam-fill', 'firms-layer', 'cams-layer'].includes(l.id)
    )?.id;

    map.addLayer({
      id: 'terminator-layer',
      type: 'fill',
      source: 'terminator',
      layout: { visibility: 'visible' },
      paint: {
        'fill-color': isLight ? '#0f172a' : '#010308',
        'fill-opacity': isLight ? 0.24 : 0.44
      }
    }, targetBefore);
  } else {
    map.setLayoutProperty('terminator-layer', 'visibility', 'visible');
    map.setPaintProperty('terminator-layer', 'fill-color', isLight ? '#0f172a' : '#010308');
    map.setPaintProperty('terminator-layer', 'fill-opacity', isLight ? 0.24 : 0.44);
  }
}

function toggleDayNight() {
  state.terminatorEnabled = !state.terminatorEnabled;
  DOM.btnTerminator.classList.toggle('active', state.terminatorEnabled);
  updateTerminatorLayer();
  addLog(state.terminatorEnabled ? 'DAY/NIGHT SOLAR TERMINATOR ON' : 'DAY/NIGHT SOLAR TERMINATOR OFF');
}

function applyAnomaliesLayerFilters() {
  const on = state.anomaliesOnly;

  if (map.getLayer('gpsjam-fill') && map.getLayer('gpsjam-outline')) {
    const f = on ? ['==', ['get', 'level'], 'high'] : null;
    map.setFilter('gpsjam-fill', f);
    map.setFilter('gpsjam-outline', f);
  }

  if (map.getLayer('firms-layer')) {
    const f = on ? ['in', ['get', 'sev'], ['literal', ['high', 'extreme']]] : null;
    map.setFilter('firms-layer', f);
  }

  if (map.getLayer('eq-layer')) {
    const f = on ? ['>=', ['to-number', ['coalesce', ['get', 'mag'], 0]], 4.0] : null;
    map.setFilter('eq-layer', f);
  }
}

function toggleAnomaliesMode() {
  state.anomaliesOnly = !state.anomaliesOnly;
  DOM.btnAnomalies.classList.toggle('active', state.anomaliesOnly);
  applyShipFilters();
  applyAnomaliesLayerFilters();
  renderFilteredAircraft(true);
  addLog(state.anomaliesOnly ? 'ANOMALIES ONLY MODE: ACTIVE (MIL / EMG / HIGH EW)' : 'ANOMALIES ONLY MODE: OFF', state.anomaliesOnly ? 'warn' : 'info');
}

function toggleWhatIfMode() {
  state.whatIfMode = !state.whatIfMode;
  if (DOM.btnWhatIf) DOM.btnWhatIf.classList.toggle('active', state.whatIfMode);
  map.getCanvas().style.cursor = state.whatIfMode ? 'crosshair' : '';
  if (!state.whatIfMode && map.getSource('whatif-zone')) {
    map.getSource('whatif-zone').setData({ type: 'FeatureCollection', features: [] });
  }
  addLog(state.whatIfMode ? 'WHAT-IF SIMULATOR ACTIVE: CLICK ANY STRAIT OR CABLE ON MAP' : 'WHAT-IF SIMULATOR OFF', state.whatIfMode ? 'warn' : 'info');
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildCirclePolygon(lon, lat, radiusKm, steps = 48) {
  const coords = [];
  const latRad = (lat * Math.PI) / 180;
  const degLat = radiusKm / 111.32;
  const degLon = radiusKm / (111.32 * Math.max(Math.cos(latRad), 0.12));

  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    coords.push([Number((lon + degLon * Math.cos(ang)).toFixed(4)), Number((lat + degLat * Math.sin(ang)).toFixed(4))]);
  }
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } }]
  };
}

async function runWhatIfSimulation(lon, lat) {
  const radiusKm = 140;
  if (!map.getSource('whatif-zone')) {
    map.addSource('whatif-zone', { type: 'geojson', data: buildCirclePolygon(lon, lat, radiusKm) });
    map.addLayer({
      id: 'whatif-fill',
      type: 'fill',
      source: 'whatif-zone',
      paint: { 'fill-color': '#ffb800', 'fill-opacity': 0.18 }
    });
    map.addLayer({
      id: 'whatif-line',
      type: 'line',
      source: 'whatif-zone',
      paint: { 'line-color': '#ffb800', 'line-width': 2.5, 'line-dasharray': [3, 2] }
    });
  } else {
    map.getSource('whatif-zone').setData(buildCirclePolygon(lon, lat, radiusKm));
  }
  bringTrackLayersToTop();

  const impactedCables = [];
  if (state.cablesData?.features) {
    for (const f of state.cablesData.features) {
      const name = f.properties?.name || f.properties?.id;
      if (!name || impactedCables.includes(name)) continue;
      const geom = f.geometry;
      const lines = geom.type === 'MultiLineString' ? geom.coordinates : (geom.type === 'LineString' ? [geom.coordinates] : []);
      const hit = lines.some(line => line.some(pt => Array.isArray(pt) && haversineKm(lat, lon, pt[1], pt[0]) <= radiusKm));
      if (hit) impactedCables.push(name);
    }
  }

  let shipsCount = 0;
  let milShips = 0;
  if (map.getLayer('ships-layer')) {
    try {
      const sFeats = map.queryRenderedFeatures({ layers: ['ships-layer'] });
      for (const sf of sFeats) {
        const sc = sf.geometry?.coordinates;
        if (Array.isArray(sc) && haversineKm(lat, lon, sc[1], sc[0]) <= radiusKm) {
          shipsCount++;
          const t = Number(sf.properties?.type ?? sf.properties?.ship_type ?? 0);
          if (t === 35 || t === 51 || t === 55 || sf.properties?.kind === 'sar') milShips++;
        }
      }
    } catch {}
  }

  const airCount = state.rawAircraft.filter(a =>
    haversineKm(lat, lon, a.properties.baseLat, a.properties.baseLon) <= radiusKm
  ).length;

  const out = document.getElementById('ai-output');
  const ageEl = document.getElementById('ai-recap-age');

  const localSummaryHtml =
    `<div class="ai-h3">SIMULAZIONE WHAT-IF (${lat.toFixed(2)}°, ${lon.toFixed(2)}° · R=${radiusKm} KM)</div>` +
    `• <b>Cavi sottomarini nel raggio (${impactedCables.length}):</b> ${impactedCables.slice(0, 8).join(', ') || 'Nessun cavo dorsale rilevato'}<br>` +
    `• <b>Unità navali AIS bloccate:</b> ${shipsCount} totali (${milShips} militari/SAR)<br>` +
    `• <b>Velivoli nel settore:</b> ${airCount}<br><br>` +
    `<span style="color:var(--cyan);">Elaborazione scenario strategico AI in corso...</span>`;

  if (out) out.innerHTML = localSummaryHtml;
  if (ageEl) ageEl.innerText = 'WHAT-IF';

  addLog(`WHAT-IF @ ${lat.toFixed(2)}, ${lon.toFixed(2)} -> CABLES:${impactedCables.length} SHIPS:${shipsCount} AIR:${airCount}`, 'warn');

  try {
    const res = await fetch('/api/intel-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'cascade',
        simContext: {
          lat: Number(lat.toFixed(3)),
          lon: Number(lon.toFixed(3)),
          radiusKm,
          cables: impactedCables.slice(0, 8),
          shipsCount,
          milShips,
          airCount
        }
      })
    });
    const data = await res.json();
    if (out) {
      if (res.ok) {
        out.innerHTML = formatAiMarkdown(data.reply);
      } else {
        out.innerHTML =
          `<div class="ai-h3">SIMULAZIONE WHAT-IF (${lat.toFixed(2)}°, ${lon.toFixed(2)}° · R=${radiusKm} KM)</div>` +
          `• <b>Cavi sottomarini nel raggio (${impactedCables.length}):</b> ${impactedCables.slice(0, 8).join(', ') || 'Nessun cavo dorsale rilevato'}<br>` +
          `• <b>Unità navali AIS bloccate:</b> ${shipsCount} totali (${milShips} militari/SAR)<br>` +
          `• <b>Velivoli nel settore:</b> ${airCount}<br><br>` +
          `<span style="color:var(--amber);">Analisi AI non disponibile al momento: ${data.message || 'Quota API esaurita'}</span>`;
      }
    }
  } catch {
    if (out) out.innerHTML += '<br><span style="color:var(--red);">Errore di rete durante l\'analisi AI.</span>';
  }
}

map.on('click', e => {
  if (state.whatIfMode) runWhatIfSimulation(e.lngLat.lng, e.lngLat.lat);
});

function toggleLockTarget(kind, id, label, coords) {
  if (state.lockedTarget && state.lockedTarget.kind === kind && state.lockedTarget.id === id) {
    state.lockedTarget = null;
    addLog(`CAMERA UNLOCKED: ${label}`);
    return false;
  }
  state.lockedTarget = { kind, id, label, coords };
  if (Array.isArray(coords) && coords.length === 2) map.easeTo({ center: coords, duration: 350 });
  addLog(`CAMERA LOCKED -> ${label}`, 'warn');
  return true;
}

function releaseCameraLockOnDrag() {
  if (state.lockedTarget) {
    const prev = state.lockedTarget.label;
    state.lockedTarget = null;
    addLog(`CAMERA LOCK RELEASED (${prev})`);
  }
}

map.on('dragstart', releaseCameraLockOnDrag);

function projectPoint(lon, lat, bearingDeg, distanceNm) {
  const normBearing = (((Number(bearingDeg) || 0) % 360) + 360) % 360;
  const rad = normBearing * 0.0174532925;
  const dLat = (distanceNm / 60) * Math.cos(rad);
  const cosLat = Math.max(Math.cos(lat * 0.0174532925), 0.1);
  const dLon = (distanceNm / (60 * cosLat)) * Math.sin(rad);
  return [Number((lon + dLon).toFixed(5)), Number((lat + dLat).toFixed(5))];
}

function computeInterpolatedAirPos(p, dtSec) {
  let lon = Number(p.baseLon);
  let lat = Number(p.baseLat);
  const clampedDt = Math.min(Math.max(dtSec, 0), 8);
  if (p.gsKnots > 20 && p.altNum > 0 && clampedDt > 0) {
    const distNm = p.gsKnots * (clampedDt / 3600);
    const rad = (Number(p.hdgNum) || 0) * 0.0174532925;
    lat += (distNm / 60) * Math.cos(rad);
    lon += (distNm / (60 * Math.max(Math.cos(lat * 0.0174532925), 0.1))) * Math.sin(rad);
  }
  return [lon, lat];
}

function recordAircraftHistory(id, lon, lat, ts = Date.now()) {
  if (!id || Number.isNaN(lon) || Number.isNaN(lat)) return;
  let pts = state.airHistory.get(id);
  if (!pts) {
    pts = [];
    state.airHistory.set(id, pts);
  }
  const rounded = [Number(lon.toFixed(5)), Number(lat.toFixed(5)), ts];
  const last = pts[pts.length - 1];
  const distApprox = last ? Math.hypot(last[0] - rounded[0], last[1] - rounded[1]) : 999;
  if (!last || distApprox > 0.0005) {
    pts.push(rounded);
    if (pts.length > 600) pts.shift();
  }
  if (state.airHistory.size > 1500) {
    const firstKey = state.airHistory.keys().next().value;
    state.airHistory.delete(firstKey);
  }
}

async function fetchAircraftTrace(hex, trackId) {
  const cleanHex = String(hex || '').trim().toLowerCase();
  if (!cleanHex || state.fetchedTraces.has(cleanHex)) return;
  state.fetchedTraces.add(cleanHex);

  try {
    const res = await fetch(`/api/airspace?hex=${encodeURIComponent(cleanHex)}`);
    if (!res.ok) return;
    const data = await res.json();
    const trail = Array.isArray(data.trail) ? data.trail : [];
    if (!trail.length) return;

    const step = Math.max(1, Math.floor(trail.length / 400));
    const sampled = [];
    for (let i = 0; i < trail.length; i += step) {
      const pt = trail[i];
      if (Array.isArray(pt) && pt.length >= 2) {
        const pLon = Number(pt[0]);
        const pLat = Number(pt[1]);
        if (Number.isFinite(pLon) && Number.isFinite(pLat)) {
          sampled.push([Number(pLon.toFixed(5)), Number(pLat.toFixed(5)), 0]);
        }
      }
    }

    const existing = state.airHistory.get(trackId) || [];
    const merged = [...sampled, ...existing].slice(-600);
    state.airHistory.set(trackId, merged);

    if (state.selectedTrack && state.selectedTrack.kind === 'air' && state.selectedTrack.id === trackId) {
      renderTacticalTrack();
      addLog(`TRACCIA STORICA CARICATA (${merged.length} PT)`);
    }
  } catch {}
}

function ensureTrackLayers() {
  if (!map.getSource('tactical-trail')) {
    map.addSource('tactical-trail', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  }
  if (!map.getSource('tactical-projection')) {
    map.addSource('tactical-projection', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  }
  if (!map.getLayer('tactical-trail-layer')) {
    map.addLayer({
      id: 'tactical-trail-layer',
      type: 'line',
      source: 'tactical-trail',
      paint: { 'line-color': ['coalesce', ['get', 'color'], '#00ff66'], 'line-width': 3.2, 'line-opacity': 0.96 }
    });
  }
  if (!map.getLayer('tactical-projection-layer')) {
    map.addLayer({
      id: 'tactical-projection-layer',
      type: 'line',
      source: 'tactical-projection',
      paint: { 'line-color': ['coalesce', ['get', 'color'], '#ffb800'], 'line-width': 2.8, 'line-dasharray': [1, 0], 'line-opacity': 0.94 }
    });
  }
  bringTrackLayersToTop();
}

function bringTrackLayersToTop() {
  if (map.getLayer('tactical-trail-layer')) map.moveLayer('tactical-trail-layer');
  if (map.getLayer('tactical-projection-layer')) map.moveLayer('tactical-projection-layer');
}

function renderTacticalTrack() {
  if (!map.getSource('tactical-trail') || !map.getSource('tactical-projection')) return;

  const sel = state.selectedTrack;
  if (!sel) {
    map.getSource('tactical-trail').setData({ type: 'FeatureCollection', features: [] });
    map.getSource('tactical-projection').setData({ type: 'FeatureCollection', features: [] });
    return;
  }

  let liveCoords = sel.coords;
  let liveHdg = sel.hdg;
  let liveSpeedKn = sel.speedKn;

  if (sel.kind === 'air') {
    const dtSec = Math.min((Date.now() - state.lastAirTs) / 1000, 8);
    const match = state.rawAircraft.find(a => a.properties.trackId === sel.id);
    if (match) {
      const [iLon, iLat] = computeInterpolatedAirPos(match.properties, dtSec);
      liveCoords = [iLon, iLat];
      liveHdg = match.properties.hdgNum;
      liveSpeedKn = match.properties.gsKnots;
      recordAircraftHistory(sel.id, iLon, iLat, Date.now());
    }
  }

  const trailFeatures = [];
  if (sel.kind === 'air' && Array.isArray(liveCoords) && liveCoords.length === 2) {
    const hist = (state.airHistory.get(sel.id) || []).map(p => [p[0], p[1]]);
    let lineCoords = [...hist];

    if (lineCoords.length >= 2) {
      const lastPt = lineCoords[lineCoords.length - 1];
      if (Math.hypot(lastPt[0] - liveCoords[0], lastPt[1] - liveCoords[1]) > 0.0005) lineCoords.push(liveCoords);
    } else if (liveSpeedKn > 20) {
      const backNm = Math.max(liveSpeedKn * 0.45, 35);
      const backPt = projectPoint(liveCoords[0], liveCoords[1], (Number(liveHdg) + 180) % 360, backNm);
      lineCoords = [backPt, liveCoords];
    }

    if (lineCoords.length >= 2) {
      trailFeatures.push({
        type: 'Feature',
        properties: { color: '#00ff66' },
        geometry: { type: 'LineString', coordinates: lineCoords }
      });
    }
  }

  const projFeatures = [];
  if (Array.isArray(liveCoords) && liveCoords.length === 2) {
    if (sel.kind === 'air') {
      const horizonNm = Math.max((liveSpeedKn || 400) * 1.1, 80);
      const endPt = projectPoint(liveCoords[0], liveCoords[1], liveHdg, horizonNm);
      projFeatures.push({
        type: 'Feature',
        properties: { color: '#ffb800' },
        geometry: { type: 'LineString', coordinates: [liveCoords, endPt] }
      });
    } else if (sel.kind === 'ship') {
      const horizonNm = liveSpeedKn > 0.2 ? Math.max(liveSpeedKn * 1.0, 12) : 10;
      const endPt = projectPoint(liveCoords[0], liveCoords[1], liveHdg, horizonNm);
      projFeatures.push({
        type: 'Feature',
        properties: { color: sel.color || '#00ff66' },
        geometry: { type: 'LineString', coordinates: [liveCoords, endPt] }
      });
    }
  }

  bringTrackLayersToTop();
  map.getSource('tactical-trail').setData({ type: 'FeatureCollection', features: trailFeatures });
  map.getSource('tactical-projection').setData({ type: 'FeatureCollection', features: projFeatures });
}

function toggleTrackForTarget(kind, id, label, color, coords, hdg, speedKn, hex = '') {
  ensureTrackLayers();
  if (state.selectedTrack && state.selectedTrack.kind === kind && state.selectedTrack.id === id) {
    state.selectedTrack = null;
    renderTacticalTrack();
    addLog(`SCIA RIMOSSA: ${label}`);
    return false;
  }
  state.selectedTrack = { kind, id, label, color, coords, hdg, speedKn, hex };
  if (kind === 'air') {
    if (Array.isArray(coords) && coords.length === 2) recordAircraftHistory(id, coords[0], coords[1], Date.now());
    if (hex) fetchAircraftTrace(hex, id);
  }
  renderTacticalTrack();
  addLog(`SCIA ATTIVA: ${label}`);
  return true;
}

function formatAirDossierHtml(p, expanded, isTracked, isLocked) {
  const meters = p.altNum > 0 ? `${Math.round(p.altNum * 0.3048).toLocaleString()} m` : '0 m';
  const knots = p.gsKnots ? `${Math.round(p.gsKnots)} kn` : '0 kn';
  const mach = p.gsKnots > 180 ? `~M ${(p.gsKnots / 661.5).toFixed(2)}` : 'N/A';
  const emgMap = {
    '7700': 'EMERGENZA GENERALE (7700)',
    '7600': 'PERDITA COMUNICAZIONI RADIO (7600)',
    '7500': 'INTERFERENZA ILLECITA / HIJACK (7500)'
  };
  const emgAlert = emgMap[p.squawk] ? `<div class="dossier-alert">⚠ ${emgMap[p.squawk]}</div>` : '';

  const extraHtml = expanded ? `
    <div class="dossier-extra">
      <div class="dossier-row"><span class="dossier-k">ALT (METRI):</span><span class="dossier-v">${meters}</span></div>
      <div class="dossier-row"><span class="dossier-k">SPEED (KN / MACH):</span><span class="dossier-v">${knots} / ${mach}</span></div>
      <div class="dossier-row"><span class="dossier-k">ICAO HEX:</span><span class="dossier-v">${p.hex || 'N/A'}</span></div>
      <div class="dossier-row"><span class="dossier-k">COORDS:</span><span class="dossier-v">${Number(p.baseLat).toFixed(4)}°, ${Number(p.baseLon).toFixed(4)}°</span></div>
      <div class="dossier-row"><span class="dossier-k">TRAIL PTS:</span><span class="dossier-v">${(state.airHistory.get(p.trackId) || []).length}</span></div>
      ${emgAlert}
      <div class="gdelt-links"><a href="https://globe.adsbexchange.com/?icao=${encodeURIComponent(p.hex || '')}" target="_blank" rel="noopener">ADSBX TELEMETRY ↗</a></div>
    </div>
  ` : '';

  return `
    <div class="dossier-hdr">${p.mil ? '<span style="color:#ff2a4b;">[MIL]</span> ' : ''}AIR // ${p.callsign}</div>
    <div class="dossier-row"><span class="dossier-k">MODEL:</span><span class="dossier-v">${p.type} (${p.reg})</span></div>
    <div class="dossier-row"><span class="dossier-k">ALTITUDE:</span><span class="dossier-v">${p.alt}</span></div>
    <div class="dossier-row"><span class="dossier-k">SPEED:</span><span class="dossier-v">${p.vel}</span></div>
    <div class="dossier-row"><span class="dossier-k">HEADING:</span><span class="dossier-v">${p.hdg}</span></div>
    <div class="dossier-row"><span class="dossier-k">SQUAWK:</span><span class="dossier-v">${p.squawk || 'N/A'}</span></div>
    ${extraHtml}
    <div class="dossier-actions">
      <button type="button" class="dossier-btn ${expanded ? 'active' : ''}" data-action="expand">${expanded ? 'RIDUCI' : 'ESPANDI'}</button>
      <button type="button" class="dossier-btn trail-btn ${isTracked ? 'active' : ''}" data-action="trail">${isTracked ? 'STOP SCIA' : 'SCIA'}</button>
      <button type="button" class="dossier-btn lock-btn ${isLocked ? 'active' : ''}" data-action="lock">${isLocked ? 'UNLOCK' : 'LOCK CAM'}</button>
    </div>
  `;
}

function attachPopupControls(popup, renderFn) {
  const el = popup.getElement();
  if (!el) return;
  const btnExp = el.querySelector('[data-action="expand"]');
  const btnTrail = el.querySelector('[data-action="trail"]');
  const btnLock = el.querySelector('[data-action="lock"]');

  if (btnExp) {
    btnExp.addEventListener('click', e => {
      e.stopPropagation();
      state.expandedDossier = !state.expandedDossier;
      popup.setHTML(renderFn(state.expandedDossier));
      attachPopupControls(popup, renderFn);
    });
  }
  if (btnTrail) {
    btnTrail.addEventListener('click', e => {
      e.stopPropagation();
      if (typeof popup._onToggleTrail === 'function') popup._onToggleTrail();
      popup.setHTML(renderFn(state.expandedDossier));
      attachPopupControls(popup, renderFn);
    });
  }
  if (btnLock) {
    btnLock.addEventListener('click', e => {
      e.stopPropagation();
      if (typeof popup._onToggleLock === 'function') popup._onToggleLock();
      popup.setHTML(renderFn(state.expandedDossier));
      attachPopupControls(popup, renderFn);
    });
  }
}

function openAirDossierPopup(p, coords) {
  if (state.activePopup) state.activePopup.remove();
  state.expandedDossier = false;
  state.activeAirProps = p;
  const trackColor = p.mil ? '#ff2a4b' : '#00f0ff';
  const isTrackedNow = () => Boolean(state.selectedTrack && state.selectedTrack.kind === 'air' && state.selectedTrack.id === p.trackId);
  const isLockedNow = () => Boolean(state.lockedTarget && state.lockedTarget.kind === 'air' && state.lockedTarget.id === p.trackId);

  const popup = new maplibregl.Popup()
    .setLngLat(coords)
    .setHTML(formatAirDossierHtml(p, false, isTrackedNow(), isLockedNow()))
    .addTo(map);

  state.activePopup = popup;
  popup.on('close', () => {
    if (state.activePopup === popup) {
      state.activePopup = null;
      state.activeAirProps = null;
    }
  });

  popup._onToggleTrail = () => toggleTrackForTarget('air', p.trackId, p.callsign, trackColor, coords, p.hdgNum, p.gsKnots, p.hex);
  popup._onToggleLock = () => toggleLockTarget('air', p.trackId, p.callsign, coords);
  attachPopupControls(popup, exp => formatAirDossierHtml(state.activeAirProps || p, exp, isTrackedNow(), isLockedNow()));
}

function toggleSatellite() {
  state.satEnabled = !state.satEnabled;
  DOM.btnSat.classList.toggle('active', state.satEnabled);

  if (!map.getSource('satellite')) {
    map.addSource('satellite', {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19
    });
  }

  if (!map.getLayer('satellite-layer')) {
    const layers = map.getStyle().layers || [];
    const targetBefore = layers.find(l =>
      ['cables-layer', 'ships-layer', 'air-layer', 'gpsjam-fill', 'firms-layer', 'cams-layer'].includes(l.id)
    )?.id;

    map.addLayer({
      id: 'satellite-layer',
      type: 'raster',
      source: 'satellite',
      layout: { visibility: state.satEnabled ? 'visible' : 'none' },
      paint: { 'raster-opacity': 1.0 }
    }, targetBefore);
  } else {
    map.setLayoutProperty('satellite-layer', 'visibility', state.satEnabled ? 'visible' : 'none');
  }

  bringTrackLayersToTop();
  addLog(state.satEnabled ? 'SATELLITE IMAGERY ON' : 'SATELLITE IMAGERY OFF');
}

function toggle3DTerrain() {
  state.terrainEnabled = !state.terrainEnabled;
  DOM.btn3d.classList.toggle('active', state.terrainEnabled);

  if (!map.getSource('dem-terrain')) {
    map.addSource('dem-terrain', {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      encoding: 'terrarium',
      tileSize: 512,
      maxzoom: 11
    });
  }

  if (state.terrainEnabled) {
    map.setTerrain({ source: 'dem-terrain', exaggeration: 2.1 });
    const nextZoom = map.getZoom() < 9.5 ? 10.2 : map.getZoom();
    map.easeTo({ pitch: 55, zoom: nextZoom, duration: 450 });
    addLog('3D ELEVATION TERRAIN ON (512px / Z11)');
  } else {
    map.setTerrain(null);
    map.easeTo({ pitch: 0, duration: 350 });
    addLog('3D ELEVATION TERRAIN OFF');
  }
}

let isStyleSwitching = false;

function reapplyMapOverlaysAfterStyleChange() {
  applyGlobeProjection();
  if (state.satEnabled && map.getSource('satellite')) {
    const layers = map.getStyle().layers || [];
    const targetBefore = layers.find(l =>
      ['cables-layer', 'ships-layer', 'air-layer', 'gpsjam-fill', 'firms-layer', 'cams-layer'].includes(l.id)
    )?.id;
    if (!map.getLayer('satellite-layer')) {
      map.addLayer({
        id: 'satellite-layer',
        type: 'raster',
        source: 'satellite',
        layout: { visibility: 'visible' },
        paint: { 'raster-opacity': 1.0 }
      }, targetBefore);
    }
  }
  if (state.terrainEnabled && map.getSource('dem-terrain')) {
    map.setTerrain({ source: 'dem-terrain', exaggeration: 2.1 });
  }
  if (state.terminatorEnabled) updateTerminatorLayer();
  ensureTrackLayers();
  ensureAircraftLayer();
  syncAirLabelsTheme();
  initMaritimeAIS();
  loadSubseaCables();
  loadWeatherRadar();
  loadWebcams();
  renderFilteredAircraft(true);
  loadAircraft(true);
  loadGdeltMap();
  loadGpsJam();
  loadFirmsThermal();
  updateOrbitalConstellation();
  loadEarthquakes();
  loadNasaEvents();
}

function syncAirLabelsTheme() {
  if (!map.getLayer('air-labels-layer')) return;
  const isLight = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light';
  map.setPaintProperty('air-labels-layer', 'text-color', [
    'case', ['==', ['get', 'mil'], 1], '#ff2a4b', isLight ? '#0f172a' : '#e2f6ff'
  ]);
  map.setPaintProperty('air-labels-layer', 'text-halo-color', isLight ? 'rgba(248, 251, 255, 0.92)' : 'rgba(5, 13, 23, 0.9)');
}

function syncMapThemeStyle(theme) {
  const targetStyle = MAP_STYLES[theme] || MAP_STYLES.dark;
  const currentUrl = map.getStyle()?.sprite || '';
  const wantsLight = theme === 'light';
  const isLightLoaded = currentUrl.includes('positron');

  if (wantsLight === isLightLoaded && !isStyleSwitching) return;

  isStyleSwitching = true;
  map.once('style.load', () => {
    isStyleSwitching = false;
    reapplyMapOverlaysAfterStyleChange();
  });
  map.setStyle(targetStyle);
}

function syncThemeButton() {
  const btn = document.getElementById('btn-theme');
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  if (btn) {
    btn.innerText = current === 'dark' ? 'LIGHT' : 'DARK';
    btn.classList.toggle('active', current === 'light');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', current === 'dark' ? '#02050b' : '#dde7f2');
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('aegis_theme', next); } catch {}
  syncThemeButton();
  syncMapThemeStyle(next);
  addLog(`UI THEME -> ${next.toUpperCase()}`);
}

syncThemeButton();

function closeSearchResults() {
  DOM.geoResults.classList.remove('open');
  DOM.geoResults.innerHTML = '';
}

function findMatchingTargets(queryUpper) {
  const matches = [];
  const dtSec = Math.min((Date.now() - state.lastAirTs) / 1000, 8);

  for (let i = 0; i < state.rawAircraft.length; i++) {
    const p = state.rawAircraft[i].properties;
    if (p.callsign.includes(queryUpper) || p.reg.includes(queryUpper) || p.type.includes(queryUpper) || p.hex.includes(queryUpper)) {
      const [lon, lat] = computeInterpolatedAirPos(p, dtSec);
      matches.push({
        kind: 'air',
        title: `${p.callsign} · ${p.type} (${p.reg})`,
        sub: `${p.alt} · ${p.vel}`,
        badge: p.mil ? 'MIL AIR' : 'AIR',
        badgeColor: p.mil ? 'var(--red)' : 'var(--cyan)',
        lon,
        lat,
        airProps: p
      });
      if (matches.length >= 5) break;
    }
  }

  for (let i = 0; i < state.satPositions.length; i++) {
    const s = state.satPositions[i];
    if (s.name.toUpperCase().includes(queryUpper) || s.cat.toUpperCase().includes(queryUpper)) {
      matches.push({
        kind: 'sat',
        title: `🛰 ${s.name}`,
        sub: `${s.cat} · ALT ${Math.round(s.altKm)} km`,
        badge: 'SAT',
        badgeColor: 'var(--green)',
        lon: s.lon,
        lat: s.lat
      });
      if (matches.length >= 7) break;
    }
  }

  if (map.getLayer('ships-layer')) {
    try {
      const shipFeats = map.queryRenderedFeatures({ layers: ['ships-layer'] });
      const seenMmsi = new Set();
      for (let i = 0; i < shipFeats.length; i++) {
        const f = shipFeats[i];
        const sp = f.properties || {};
        const mmsi = String(sp.mmsi || f.id || '');
        if (!mmsi || seenMmsi.has(mmsi)) continue;
        const name = String(sp.name || '').toUpperCase();
        if (name.includes(queryUpper) || mmsi.includes(queryUpper)) {
          seenMmsi.add(mmsi);
          const coords = f.geometry.coordinates.slice();
          const info = decodeShipInfo(sp.type ?? sp.ship_type, sp.kind);
          matches.push({
            kind: 'ship',
            title: `${(sp.name || 'MMSI ' + mmsi).trim()}`,
            sub: `MMSI ${mmsi} · ${info.label}`,
            badge: info.mil ? 'MIL/SAR' : 'AIS',
            badgeColor: info.color,
            lon: coords[0],
            lat: coords[1],
            shipFeature: f
          });
          if (matches.length >= 10) break;
        }
      }
    } catch {}
  }

  return matches;
}

function renderSearchDropdown(targetMatches, geoItems) {
  let html = '';

  if (targetMatches.length > 0) {
    html += `<div class="search-group-hdr">LIVE RADAR, ORBIT & AIS TARGETS (${targetMatches.length})</div>`;
    html += targetMatches.map((t, idx) => `
      <div class="search-item" data-target-idx="${idx}">
        <div style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
          <strong style="color:var(--text-strong);">${t.title}</strong>
          <div style="font-size:9.5px; color:var(--text-dim);">${t.sub}</div>
        </div>
        <span class="search-badge" style="color:${t.badgeColor};">${t.badge}</span>
      </div>
    `).join('');
  }

  if (geoItems.length > 0) {
    html += `<div class="search-group-hdr">LOCATIONS & SECTORS</div>`;
    html += geoItems.map(it => `
      <div class="search-item" data-lat="${it.lat}" data-lon="${it.lon}" data-name="${it.display_name.replace(/"/g, '&quot;')}">
        <span>${it.display_name}</span>
        <span class="search-badge" style="color:var(--green);">GEO</span>
      </div>
    `).join('');
  }

  if (!html) {
    closeSearchResults();
    return;
  }

  DOM.geoResults.innerHTML = html;
  DOM.geoResults.classList.add('open');

  DOM.geoResults.querySelectorAll('[data-target-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const item = targetMatches[Number(el.dataset.targetIdx)];
      closeSearchResults();
      DOM.geoInput.blur();
      if (!item) return;
      map.flyTo({ center: [item.lon, item.lat], zoom: item.kind === 'sat' ? 3.5 : Math.max(map.getZoom(), 8.2), speed: 1.5 });
      if (item.kind === 'air' && item.airProps) openAirDossierPopup(item.airProps, [item.lon, item.lat]);
      else if (item.kind === 'ship' && item.shipFeature) openShipDossierFromFeature(item.shipFeature);
      addLog(`TARGET ACQUIRED: ${item.title}`);
    });
  });

  DOM.geoResults.querySelectorAll('[data-lat]').forEach(el => {
    el.addEventListener('click', () => {
      const lat = parseFloat(el.dataset.lat);
      const lon = parseFloat(el.dataset.lon);
      closeSearchResults();
      DOM.geoInput.value = el.dataset.name.split(',')[0];
      DOM.geoInput.blur();
      if (!Number.isNaN(lat) && !Number.isNaN(lon)) flyTo(lon, lat, 9.5);
    });
  });
}

DOM.geoInput.addEventListener('input', () => {
  clearTimeout(state.searchTimer);
  const q = DOM.geoInput.value.trim();
  if (q.length < 2) {
    closeSearchResults();
    return;
  }
  const targetMatches = findMatchingTargets(q.toUpperCase());
  renderSearchDropdown(targetMatches, []);
  if (q.length < 3) return;

  state.searchTimer = setTimeout(async () => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`, {
        headers: { 'Accept': 'application/json' }
      });
      const items = await res.json();
      const freshTargets = findMatchingTargets(DOM.geoInput.value.trim().toUpperCase());
      renderSearchDropdown(freshTargets, Array.isArray(items) ? items : []);
    } catch {
      const freshTargets = findMatchingTargets(DOM.geoInput.value.trim().toUpperCase());
      renderSearchDropdown(freshTargets, []);
    }
  }, 320);
});

DOM.geoInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeSearchResults();
    DOM.geoInput.blur();
  }
});

document.addEventListener('click', e => {
  if (!e.target.closest('.search-box') && !e.target.closest('#geo-results')) closeSearchResults();
});

function loadSvgIcon(name, svgStr) {
  return new Promise(resolve => {
    const img = new Image(32, 32);
    img.onload = () => { if (!map.hasImage(name)) map.addImage(name, img); resolve(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  });
}

function bindPopup(layerId, htmlFn) {
  map.on('click', layerId, e => {
    if (state.whatIfMode) return;
    const coords = e.features[0].geometry.type === 'Point'
      ? e.features[0].geometry.coordinates.slice()
      : e.lngLat;
    new maplibregl.Popup().setLngLat(coords).setHTML(htmlFn(e.features[0].properties)).addTo(map);
  });
  map.on('mouseenter', layerId, () => { if (!state.whatIfMode) map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', layerId, () => { if (!state.whatIfMode) map.getCanvas().style.cursor = ''; });
}

let coordsRaf = null;
let lastLngLat = null;
map.on('mousemove', e => {
  lastLngLat = e.lngLat;
  if (!coordsRaf) {
    coordsRaf = requestAnimationFrame(() => {
      const lat = lastLngLat.lat, lng = lastLngLat.lng;
      DOM.coords.innerText = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
      coordsRaf = null;
    });
  }
});

function flyTo(lng, lat, zoom) {
  if (state.rightExpanded) setRightExpanded(false);
  map.flyTo({ center: [lng, lat], zoom, speed: 1.5 });
  addLog(`JUMP -> ${lat.toFixed(1)}, ${lng.toFixed(1)}`);
}

function jumpToISS() {
  if (state.issCoords) {
    if (state.rightExpanded) setRightExpanded(false);
    map.flyTo({ center: state.issCoords, zoom: 3.5, speed: 1.5 });
    addLog('LOCKED ON ISS');
  }
}

function drawRadioVisualizer() {
  const canvas = document.getElementById('radio-visualizer');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bars = 36;
  const barW = w / bars;
  for (let i = 0; i < bars; i++) {
    const amp = state.radioPlaying ? (0.2 + 0.8 * Math.abs(Math.sin(Date.now() * 0.006 + i * 0.45))) : 0.08;
    const bh = Math.max(2, amp * (h - 4));
    ctx.fillStyle = state.radioPlaying ? '#d946ef' : '#475569';
    ctx.fillRect(i * barW + 1, (h - bh) / 2, Math.max(2, barW - 2), bh);
  }
}

function toggleRadioAudio() {
  const audio = document.getElementById('radio-audio');
  const btn = document.getElementById('btn-radio-play');
  const status = document.getElementById('radio-status');
  const sel = document.getElementById('radio-freq-select');
  if (!audio) return;

  if (state.radioPlaying) {
    audio.pause();
    audio.src = '';
    state.radioPlaying = false;
    if (btn) { btn.innerText = '▶ LISTEN'; btn.classList.remove('active'); }
    if (status) status.innerText = 'STANDBY · SELECT FREQ';
    addLog('COMMS SDR STREAM STOPPED');
    return;
  }

  audio.src = sel.value;
  audio.play().then(() => {
    state.radioPlaying = true;
    if (btn) { btn.innerText = '■ STOP'; btn.classList.add('active'); }
    if (status) status.innerText = `LIVE · ${sel.options[sel.selectedIndex].text}`;
    addLog(`COMMS TUNED -> ${sel.options[sel.selectedIndex].text}`);
  }).catch(() => {
    if (status) status.innerText = 'STREAM BLOCKED OR OFFLINE';
    addLog('ATC AUDIO STREAM UNAVAILABLE', 'warn');
  });
}

function changeRadioChannel() {
  if (state.radioPlaying) {
    toggleRadioAudio();
    toggleRadioAudio();
  }
}

function decodeShipInfo(code, kind) {
  if (kind === 'sar') return { label: 'SEARCH & RESCUE', color: '#ff2a4b', mil: true };
  if (kind === 'aton') return { label: 'NAV AID / BUOY', color: '#94a3b8', mil: false };
  if (kind === 'base') return { label: 'BASE STATION', color: '#94a3b8', mil: false };

  const n = Number(code) || 0;
  if (n === 35) return { label: 'MILITARY OPS', color: '#ff2a4b', mil: true };
  if (n === 51) return { label: 'SEARCH & RESCUE', color: '#ff2a4b', mil: true };
  if (n === 55) return { label: 'LAW ENFORCEMENT', color: '#ff2a4b', mil: true };
  if (n >= 80 && n <= 89) return { label: 'TANKER', color: '#ff7b00', mil: false };
  if (n >= 70 && n <= 79) return { label: 'CARGO', color: '#00ff66', mil: false };
  if (n >= 60 && n <= 69) return { label: 'PASSENGER', color: '#38bdf8', mil: false };
  if (n >= 40 && n <= 49) return { label: 'HIGH SPEED CRAFT', color: '#38bdf8', mil: false };
  if (n === 30) return { label: 'FISHING', color: '#c084fc', mil: false };
  if (n === 36) return { label: 'SAILING', color: '#f472b6', mil: false };
  if (n === 37) return { label: 'PLEASURE / YACHT', color: '#f472b6', mil: false };
  if ((n >= 31 && n <= 34) || (n >= 50 && n <= 59)) return { label: 'TUG / SERVICE', color: '#facc15', mil: false };
  if (n >= 90 && n <= 99) return { label: `OTHER (${n})`, color: '#94a3b8', mil: false };
  return { label: n ? `TYPE ${n}` : 'UNKNOWN / UNSPECIFIED', color: '#94a3b8', mil: false };
}

function getShipNavStatus(sogNum) {
  if (sogNum == null || Number.isNaN(Number(sogNum)) || Number(sogNum) >= 102) return 'UNKNOWN';
  const v = Number(sogNum);
  if (v < 0.6) return 'AT ANCHOR / MOORED';
  if (v < 6) return 'SLOW MANEUVER';
  if (v < 14) return 'UNDERWAY / CRUISE';
  return 'HIGH SPEED TRANSIT';
}

function buildShipPopupHtml(d, expanded, isTracked, isLocked) {
  const { mil, name, color, label, mmsi, callsign, speedKnText, speedKmhText, course, dest, navStatus, coordsText, imo } = d;
  const extraHtml = expanded ? `
    <div class="dossier-extra">
      <div class="dossier-row"><span class="dossier-k">NAV STATUS:</span><span class="dossier-v">${navStatus}</span></div>
      <div class="dossier-row"><span class="dossier-k">SPEED (KTS):</span><span class="dossier-v">${speedKnText}</span></div>
      <div class="dossier-row"><span class="dossier-k">IMO / CALL:</span><span class="dossier-v">${imo} / ${callsign}</span></div>
      <div class="dossier-row"><span class="dossier-k">COORDS:</span><span class="dossier-v">${coordsText}</span></div>
      <div class="gdelt-links"><a href="https://openwaters.io/ais/vessels/${encodeURIComponent(mmsi)}" target="_blank" rel="noopener">OPEN VESSEL TRACK ↗</a></div>
    </div>
  ` : '';

  return `
    <div class="dossier-hdr">${mil ? '<span style="color:#ff2a4b;">[MIL/SAR]</span> ' : ''}AIS // ${name}</div>
    <div class="dossier-row"><span class="dossier-k">TYPE:</span><span class="dossier-v" style="color:${color};">${label}</span></div>
    <div class="dossier-row"><span class="dossier-k">MMSI:</span><span class="dossier-v">${mmsi}</span></div>
    <div class="dossier-row"><span class="dossier-k">SPEED:</span><span class="dossier-v">${speedKmhText}</span></div>
    <div class="dossier-row"><span class="dossier-k">COURSE:</span><span class="dossier-v">${course}</span></div>
    <div class="dossier-row"><span class="dossier-k">DEST:</span><span class="dossier-v">${dest}</span></div>
    ${extraHtml}
    <div class="dossier-actions">
      <button type="button" class="dossier-btn ${expanded ? 'active' : ''}" data-action="expand">${expanded ? 'RIDUCI' : 'ESPANDI'}</button>
      <button type="button" class="dossier-btn trail-btn ${isTracked ? 'active' : ''}" data-action="trail">${isTracked ? 'STOP ROTTA' : 'ROTTA'}</button>
      <button type="button" class="dossier-btn lock-btn ${isLocked ? 'active' : ''}" data-action="lock">${isLocked ? 'UNLOCK' : 'LOCK CAM'}</button>
    </div>
  `;
}

async function openShipDossierFromFeature(f) {
  if (state.activePopup) state.activePopup.remove();
  const p = f.properties || {};
  const coords = f.geometry.coordinates.slice();
  const mmsi = String(p.mmsi || f.id || 'N/A');
  const baseName = (p.name || `MMSI ${mmsi}`).trim();
  const baseInfo = decodeShipInfo(p.type ?? p.ship_type, p.kind);
  const initSog = p.sog;
  const rawCog = (p.cog != null && Number(p.cog) < 360) ? Number(p.cog)
    : ((p.hdg != null && Number(p.hdg) < 360) ? Number(p.hdg)
    : ((p.heading != null && Number(p.heading) < 360) ? Number(p.heading) : null));

  state.expandedDossier = false;

  let dossierData = {
    mil: baseInfo.mil,
    name: baseName,
    color: baseInfo.color,
    label: baseInfo.label,
    mmsi,
    callsign: 'N/A',
    imo: 'N/A',
    speedKnText: (initSog != null && Number(initSog) < 102) ? `${Number(initSog).toFixed(1)} kn` : 'N/A',
    speedKmhText: (initSog != null && Number(initSog) < 102) ? `${Math.round(Number(initSog) * 1.852)} km/h` : 'N/A',
    course: rawCog != null ? `${Math.round(rawCog)}°` : 'N/A',
    dest: 'N/A',
    navStatus: getShipNavStatus(initSog),
    coordsText: `${coords[1].toFixed(4)}°, ${coords[0].toFixed(4)}°`,
    hdgNum: rawCog != null ? rawCog : 0,
    sogNum: (initSog != null && Number(initSog) < 102) ? Number(initSog) : 0
  };

  const isTrackedNow = () => Boolean(state.selectedTrack && state.selectedTrack.kind === 'ship' && state.selectedTrack.id === mmsi);
  const isLockedNow = () => Boolean(state.lockedTarget && state.lockedTarget.kind === 'ship' && state.lockedTarget.id === mmsi);

  const popup = new maplibregl.Popup()
    .setLngLat(coords)
    .setHTML(buildShipPopupHtml(dossierData, false, isTrackedNow(), isLockedNow()))
    .addTo(map);

  state.activePopup = popup;
  popup.on('close', () => { if (state.activePopup === popup) state.activePopup = null; });

  popup._onToggleTrail = () => toggleTrackForTarget('ship', mmsi, dossierData.name, dossierData.color, coords, dossierData.hdgNum, dossierData.sogNum);
  popup._onToggleLock = () => toggleLockTarget('ship', mmsi, dossierData.name, coords);
  attachPopupControls(popup, exp => buildShipPopupHtml(dossierData, exp, isTrackedNow(), isLockedNow()));

  if (mmsi && mmsi !== 'N/A') {
    try {
      const raw = await (await fetch(`/api/ships?mmsi=${encodeURIComponent(mmsi)}`)).json();
      if (!raw || raw.error) return;
      const d = raw.properties || raw.vessel || raw;
      const name = (d.name || baseName).trim();
      const typeCode = d.type ?? d.ship_type ?? p.type ?? p.ship_type;
      const info = decodeShipInfo(typeCode, d.kind || p.kind);
      const sogNum = d.sog ?? p.sog;
      const dCog = (d.cog != null && Number(d.cog) < 360) ? Number(d.cog)
        : ((d.hdg != null && Number(d.hdg) < 360) ? Number(d.hdg)
        : ((d.heading != null && Number(d.heading) < 360) ? Number(d.heading) : rawCog));
      const validSog = sogNum != null && !Number.isNaN(Number(sogNum)) && Number(sogNum) < 102;

      dossierData = {
        mil: info.mil,
        name,
        color: info.color,
        label: info.label,
        mmsi,
        callsign: (d.callsign || d.call_sign || '').trim() || 'N/A',
        imo: String(d.imo || d.imo_number || 'N/A'),
        speedKnText: validSog ? `${Number(sogNum).toFixed(1)} kn` : dossierData.speedKnText,
        speedKmhText: validSog ? `${Math.round(Number(sogNum) * 1.852)} km/h` : dossierData.speedKmhText,
        course: dCog != null ? `${Math.round(dCog)}°` : dossierData.course,
        dest: (d.destination || '').trim() || 'N/A',
        navStatus: getShipNavStatus(sogNum),
        coordsText: `${coords[1].toFixed(4)}°, ${coords[0].toFixed(4)}°`,
        hdgNum: dCog != null ? dCog : 0,
        sogNum: validSog ? Number(sogNum) : 0
      };

      if (isTrackedNow()) {
        state.selectedTrack.hdg = dossierData.hdgNum;
        state.selectedTrack.speedKn = dossierData.sogNum;
        renderTacticalTrack();
      }

      popup.setHTML(buildShipPopupHtml(dossierData, state.expandedDossier, isTrackedNow(), isLockedNow()));
      attachPopupControls(popup, exp => buildShipPopupHtml(dossierData, exp, isTrackedNow(), isLockedNow()));
    } catch {}
  }
}

function applyShipFilters() {
  if (!map.getLayer('ships-layer')) return;

  const typeF = state.anomaliesOnly ? 'mil' : document.getElementById('filter-ship-type').value;
  const statusF = document.getElementById('filter-ship-status').value;
  const q = document.getElementById('filter-ship-search').value.trim().toUpperCase();

  const shipTypeExpr = ['to-number', ['coalesce', ['get', 'type'], ['get', 'ship_type'], 0]];
  const sogExpr = ['to-number', ['coalesce', ['get', 'sog'], 0]];

  const conditions = [
    'all',
    ['any', ['!', ['has', 'kind']], ['==', ['get', 'kind'], 'vessel'], ['==', ['get', 'kind'], 'sar']]
  ];

  if (typeF === 'mil') {
    conditions.push(['any', ['==', shipTypeExpr, 35], ['==', shipTypeExpr, 51], ['==', shipTypeExpr, 55], ['==', ['get', 'kind'], 'sar']]);
  } else if (typeF === 'tanker') {
    conditions.push(['all', ['>=', shipTypeExpr, 80], ['<=', shipTypeExpr, 89]]);
  } else if (typeF === 'cargo') {
    conditions.push(['all', ['>=', shipTypeExpr, 70], ['<=', shipTypeExpr, 79]]);
  } else if (typeF === 'pass') {
    conditions.push(['any', ['all', ['>=', shipTypeExpr, 60], ['<=', shipTypeExpr, 69]], ['all', ['>=', shipTypeExpr, 40], ['<=', shipTypeExpr, 49]]]);
  } else if (typeF === 'fish') {
    conditions.push(['==', shipTypeExpr, 30]);
  } else if (typeF === 'pleasure') {
    conditions.push(['any', ['==', shipTypeExpr, 36], ['==', shipTypeExpr, 37]]);
  } else if (typeF === 'tug') {
    conditions.push(['any', ['all', ['>=', shipTypeExpr, 31], ['<=', shipTypeExpr, 34]], ['all', ['>=', shipTypeExpr, 50], ['<=', shipTypeExpr, 59]]]);
  }

  if (statusF === 'moving') conditions.push(['>=', sogExpr, 1]);
  else if (statusF === 'fast') conditions.push(['>=', sogExpr, 12]);
  else if (statusF === 'moored') conditions.push(['<', sogExpr, 1]);

  if (q) {
    conditions.push([
      'any',
      ['>=', ['index-of', q, ['upcase', ['coalesce', ['get', 'name'], '']]], 0],
      ['>=', ['index-of', q, ['to-string', ['coalesce', ['get', 'mmsi'], '']]], 0]
    ]);
  }

  map.setFilter('ships-layer', conditions);
  scheduleShipCount();
}

function scheduleShipCount() {
  clearTimeout(state.shipCountTimer);
  state.shipCountTimer = setTimeout(updateShipCount, 250);
}

function updateShipCount() {
  if (!map.getLayer('ships-layer') || !DOM.toggleShips.checked) return;
  try {
    const feats = map.queryRenderedFeatures({ layers: ['ships-layer'] });
    const seen = new Set();
    let mil = 0;
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      const m = f.properties.mmsi || f.id;
      if (!seen.has(m)) {
        seen.add(m);
        const t = Number(f.properties.type ?? f.properties.ship_type ?? 0);
        if (t === 35 || t === 51 || t === 55 || f.properties.kind === 'sar') mil++;
      }
    }
    DOM.shipsCount.innerText = `${seen.size} NAVI IN VISTA${mil ? ` (${mil} MIL/SAR)` : ''}`;

    if (state.lockedTarget && state.lockedTarget.kind === 'ship') {
      const lockedFeat = feats.find(f => String(f.properties.mmsi || f.id) === state.lockedTarget.id);
      if (lockedFeat) {
        const nextCoords = lockedFeat.geometry.coordinates.slice();
        state.lockedTarget.coords = nextCoords;
        const cur = map.getCenter();
        if (Math.hypot(cur.lng - nextCoords[0], cur.lat - nextCoords[1]) > 0.0005) {
          map.easeTo({ center: nextCoords, duration: 400 });
        }
        if (state.activePopup) state.activePopup.setLngLat(nextCoords);
      }
    }
  } catch {}
}

function initMaritimeAIS() {
  try {
    if (!map.getSource('vessels')) {
      map.addSource('vessels', { type: 'vector', url: 'https://ais.openwaters.io/v1/vessels/tiles.json' });

      const vis = DOM.toggleShips.checked ? 'visible' : 'none';
      const beforeId = map.getLayer('air-layer') ? 'air-layer' : undefined;
      const shipTypeExpr = ['to-number', ['coalesce', ['get', 'type'], ['get', 'ship_type'], 0]];

      map.addLayer({
        id: 'ships-layer',
        type: 'symbol',
        source: 'vessels',
        'source-layer': 'vessels',
        layout: {
          'icon-image': [
            'case',
            ['any', ['==', shipTypeExpr, 35], ['==', shipTypeExpr, 51], ['==', shipTypeExpr, 55], ['==', ['get', 'kind'], 'sar']], 'ship-mil',
            ['all', ['>=', shipTypeExpr, 80], ['<=', shipTypeExpr, 89]], 'ship-tanker',
            ['all', ['>=', shipTypeExpr, 70], ['<=', shipTypeExpr, 79]], 'ship-cargo',
            ['any', ['all', ['>=', shipTypeExpr, 60], ['<=', shipTypeExpr, 69]], ['all', ['>=', shipTypeExpr, 40], ['<=', shipTypeExpr, 49]]], 'ship-pass',
            ['==', shipTypeExpr, 30], 'ship-fish',
            ['any', ['==', shipTypeExpr, 36], ['==', shipTypeExpr, 37]], 'ship-pleasure',
            ['any', ['all', ['>=', shipTypeExpr, 31], ['<=', shipTypeExpr, 34]], ['all', ['>=', shipTypeExpr, 50], ['<=', shipTypeExpr, 59]]], 'ship-tug',
            'ship-other'
          ],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.34, 6, 0.52, 10, 0.82],
          'icon-rotate': [
            'case',
            ['all', ['has', 'cog'], ['<', ['to-number', ['get', 'cog']], 360]], ['to-number', ['get', 'cog']],
            ['all', ['has', 'hdg'], ['<', ['to-number', ['get', 'hdg']], 360]], ['to-number', ['get', 'hdg']],
            ['all', ['has', 'heading'], ['<', ['to-number', ['get', 'heading']], 360]], ['to-number', ['get', 'heading']],
            0
          ],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'visibility': vis
        }
      }, beforeId);

      applyShipFilters();

      map.on('click', 'ships-layer', e => {
        if (!state.whatIfMode) openShipDossierFromFeature(e.features[0]);
      });

      map.on('mouseenter', 'ships-layer', () => { if (!state.whatIfMode) map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'ships-layer', () => { if (!state.whatIfMode) map.getCanvas().style.cursor = ''; });
      map.on('idle', scheduleShipCount);
    }
    bringTrackLayersToTop();
    addLog('MARITIME AIS CLASSIFIED NETWORK ONLINE');
  } catch {
    DOM.shipsCount.innerText = 'AIS STANDBY';
  }
}

async function loadWeatherRadar() {
  try {
    const data = await (await fetch('https://api.rainviewer.com/public/weather-maps.json')).json();
    const past = data?.radar?.past;
    if (!past || !past.length) return;
    const latest = past[past.length - 1];
    const tileUrl = `${data.host}${latest.path}/512/{z}/{x}/{y}/2/1_1.png`;
    const timeStr = new Date(latest.time * 1000).toISOString().substr(11, 5) + ' UTC';
    document.getElementById('weather-count').innerText = `RADAR LIVE (${timeStr})`;

    if (map.getLayer('weather-layer')) map.removeLayer('weather-layer');
    if (map.getSource('weather')) map.removeSource('weather');

    map.addSource('weather', { type: 'raster', tiles: [tileUrl], tileSize: 256, maxzoom: 7 });
    const vis = document.getElementById('toggle-weather').checked ? 'visible' : 'none';
    const beforeId = map.getLayer('cables-layer') ? 'cables-layer' : (map.getLayer('ships-layer') ? 'ships-layer' : undefined);
    map.addLayer({
      id: 'weather-layer', type: 'raster', source: 'weather',
      layout: { visibility: vis },
      paint: { 'raster-opacity': 0.55 }
    }, beforeId);
    bringTrackLayersToTop();
    addLog(`WEATHER RADAR SYNCED (${timeStr})`);
  } catch {
    document.getElementById('weather-count').innerText = 'RADAR STANDBY';
  }
}

async function loadSubseaCables() {
  try {
    const res = await fetch('/api/cables');
    if (!res.ok) throw new Error('Proxy');
    const data = await res.json();
    if (!data.features || !data.features.length) throw new Error('Empty');
    state.cablesData = data;
    document.getElementById('cables-count').innerText = `${data.features.length} DORSALI GLOBALI`;

    if (!map.getSource('cables')) {
      map.addSource('cables', { type: 'geojson', data, tolerance: 0.6 });
      const vis = document.getElementById('toggle-cables').checked ? 'visible' : 'none';
      const beforeId = map.getLayer('ships-layer') ? 'ships-layer' : undefined;
      map.addLayer({
        id: 'cables-layer', type: 'line', source: 'cables',
        layout: { visibility: vis },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#38bdf8'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.0, 7, 2.2],
          'line-opacity': 0.65
        }
      }, beforeId);
      bindPopup('cables-layer', p => `
        <div class="dossier-hdr">SUBSEA FIBER // TELEGEOGRAPHY</div>
        <div style="font-weight:700;">${p.name || 'UNKNOWN CABLE'}</div>
        <div class="dossier-row" style="margin-top:4px;"><span class="dossier-k">ID:</span><span class="dossier-v">${p.id || 'N/A'}</span></div>
      `);
    }
    bringTrackLayersToTop();
    addLog(`SUBSEA CABLES LOADED: ${data.features.length}`);
  } catch {
    document.getElementById('cables-count').innerText = 'FEED STANDBY';
  }
}

function setCctvMode(mode) {
  if (!state.activeCam) return;
  state.camMode = mode;
  const cam = state.activeCam;
  const iframe = document.getElementById('cctv-iframe'), img = document.getElementById('cctv-img');
  const btnP = document.getElementById('btn-cam-player'), btnI = document.getElementById('btn-cam-img');
  const playerUrl = cam.live || cam.day;

  if (mode === 'player' && playerUrl) {
    iframe.style.display = 'block'; img.style.display = 'none';
    iframe.src = playerUrl;
    btnP.classList.add('active'); btnI.classList.remove('active');
  } else {
    iframe.style.display = 'none'; iframe.src = '';
    img.style.display = 'block'; img.src = cam.img || '';
    btnI.classList.add('active'); btnP.classList.remove('active');
  }
}

function openCctv(cam, fly = false) {
  state.activeCam = cam;
  const loc = [cam.city, cam.country].filter(Boolean).join(', ');
  const feedType = cam.live ? 'LIVE STREAM' : (cam.day ? '24H TIMELAPSE / HD' : 'HD SNAPSHOT');
  document.getElementById('cctv-title').innerText = cam.title.toUpperCase();
  document.getElementById('cctv-meta').innerText = `${loc ? loc + ' | ' : ''}${cam.lat.toFixed(3)}°, ${cam.lon.toFixed(3)}° | ${feedType}`;
  document.getElementById('cctv-modal').classList.add('open');

  document.querySelectorAll('.cctv-chip').forEach(c => c.classList.toggle('active', c.dataset.id === cam.id));
  setCctvMode(cam.live || cam.day ? 'player' : 'img');
  if (fly) map.flyTo({ center: [cam.lon, cam.lat], zoom: Math.max(map.getZoom(), 8.0), speed: 1.4 });
  addLog(`CCTV LOCKED: ${cam.title}`);
}

function openFirstCam() {
  if (state.webcams.length > 0) openCctv(state.webcams[0], false);
  else addLog('NESSUNA WEBCAM IN QUESTO SETTORE', 'warn');
}

function closeCctv() {
  document.getElementById('cctv-modal').classList.remove('open');
  document.getElementById('cctv-iframe').src = '';
}

async function loadWebcams() {
  if (!DOM.toggleCams.checked) return;
  if (state.camAbort) state.camAbort.abort();
  state.camAbort = new AbortController();

  const c = map.getCenter();
  const radius = map.getZoom() > 8 ? 60 : (map.getZoom() > 6 ? 150 : 250);

  try {
    const res = await fetch(`/api/cam?lat=${c.lat.toFixed(3)}&lon=${c.lng.toFixed(3)}&radius=${radius}`, { signal: state.camAbort.signal });
    const json = await res.json();
    if (json.error === 'MISSING_KEY') {
      document.getElementById('cam-count').innerText = 'AGGIUNGI WINDY_API_KEY SU VERCEL';
      return;
    }

    state.webcams = json.webcams || [];
    document.getElementById('cam-count').innerText = `${state.webcams.length} CAM ATTIVE NEL SETTORE`;

    const switcher = document.getElementById('cctv-switcher');
    switcher.innerHTML = state.webcams.slice(0, 20).map(w =>
      `<button class="cctv-chip" data-id="${w.id}" title="${w.title}">${w.city || w.title}</button>`
    ).join('');
    switcher.querySelectorAll('.cctv-chip').forEach((btn, idx) => {
      btn.addEventListener('click', () => openCctv(state.webcams[idx], true));
    });

    const geojson = {
      type: 'FeatureCollection',
      features: state.webcams.map(w => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: [w.lon, w.lat] }, properties: { id: w.id }
      }))
    };

    if (map.getSource('webcams')) {
      map.getSource('webcams').setData(geojson);
    } else {
      map.addSource('webcams', { type: 'geojson', data: geojson });
      map.addLayer({
        id: 'cams-layer', type: 'symbol', source: 'webcams',
        layout: { 'icon-image': 'cam-icon', 'icon-size': 0.78, 'icon-allow-overlap': true }
      });
      map.on('click', 'cams-layer', e => {
        const cam = state.webcams.find(w => w.id === e.features[0].properties.id);
        if (cam) openCctv(cam, false);
      });
      map.on('mouseenter', 'cams-layer', () => map.getCanvas().style.cursor = 'pointer');
      map.on('mouseleave', 'cams-layer', () => map.getCanvas().style.cursor = '');
    }
    bringTrackLayersToTop();
  } catch (e) {
    if (e.name !== 'AbortError') document.getElementById('cam-count').innerText = 'CCTV FEED STANDBY';
  }
}

function ensureAircraftLayer() {
  if (!map.getSource('aircraft')) {
    map.addSource('aircraft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  }
  if (!map.getLayer('air-layer')) {
    map.addLayer({
      id: 'air-layer', type: 'symbol', source: 'aircraft',
      layout: {
        'visibility': DOM.toggleAir.checked ? 'visible' : 'none',
        'icon-image': ['case', ['==', ['get', 'mil'], 1], 'plane-mil', 'plane-civ'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.42, 6, 0.58, 10, 0.85],
        'icon-rotate': ['get', 'hdgNum'], 'icon-rotation-alignment': 'map',
        'icon-allow-overlap': true, 'icon-ignore-placement': true
      }
    });

    map.on('click', 'air-layer', e => {
      if (state.whatIfMode) return;
      const p = e.features[0].properties;
      const coords = e.features[0].geometry.coordinates.slice();
      openAirDossierPopup(p, coords);
    });

    map.on('mouseenter', 'air-layer', () => { if (!state.whatIfMode) map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'air-layer', () => { if (!state.whatIfMode) map.getCanvas().style.cursor = ''; });
  }

  if (!map.getLayer('air-labels-layer')) {
    const isLight = (document.documentElement.getAttribute('data-theme') || 'dark') === 'light';
    map.addLayer({
      id: 'air-labels-layer',
      type: 'symbol',
      source: 'aircraft',
      minzoom: 7.5,
      layout: {
        'visibility': DOM.toggleAir.checked ? 'visible' : 'none',
        'text-field': ['get', 'labelText'],
        'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 7.5, 9.5, 11, 11.5],
        'text-offset': [1.25, 0],
        'text-anchor': 'left',
        'text-allow-overlap': false,
        'text-ignore-placement': false,
        'text-optional': true
      },
      paint: {
        'text-color': ['case', ['==', ['get', 'mil'], 1], '#ff2a4b', isLight ? '#0f172a' : '#e2f6ff'],
        'text-halo-color': isLight ? 'rgba(248, 251, 255, 0.92)' : 'rgba(5, 13, 23, 0.9)',
        'text-halo-width': 1.5
      }
    });
  }
}

function renderFilteredAircraft(force = false) {
  if (!DOM.toggleAir.checked) return;
  if (state.isMoving && !force && !state.lockedTarget) return;
  ensureAircraftLayer();

  const typeF = DOM.airType.value;
  const altF = DOM.airAlt.value;
  const q = DOM.airSearch.value.trim().toUpperCase();
  const nowTs = Date.now();
  const dtSec = Math.min((nowTs - state.lastAirTs) / 1000, 8);
  const filtered = [];
  let milCount = 0;
  let lockedCoords = null;

  for (let i = 0; i < state.rawAircraft.length; i++) {
    const p = state.rawAircraft[i].properties;
    const [lon, lat] = computeInterpolatedAirPos(p, dtSec);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;

    if (state.selectedTrack && state.selectedTrack.kind === 'air' && state.selectedTrack.id === p.trackId) {
      recordAircraftHistory(p.trackId, lon, lat, nowTs);
    }

    if (state.lockedTarget && state.lockedTarget.kind === 'air' && state.lockedTarget.id === p.trackId) {
      lockedCoords = [lon, lat];
      state.lockedTarget.coords = lockedCoords;
    }

    if (state.activeAirProps && state.activeAirProps.trackId === p.trackId && state.activePopup) {
      state.activePopup.setLngLat([lon, lat]);
    }

    const isEmg = isEmergencySquawk(p.squawk);
    if (state.anomaliesOnly && !(p.mil === 1 || isEmg)) continue;

    if (typeF === 'civ' && p.mil === 1) continue;
    if (typeF === 'mil' && p.mil === 0) continue;
    if (typeF === 'emg' && !isEmg) continue;
    if (altF === 'high' && p.altNum <= 30000) continue;
    if (altF === 'mid' && (p.altNum < 10000 || p.altNum > 30000)) continue;
    if (altF === 'low' && p.altNum >= 10000) continue;
    if (q && !(p.callsign.includes(q) || p.type.includes(q) || p.reg.includes(q) || p.hex.includes(q))) continue;

    if (p.mil === 1) milCount++;
    filtered.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: p });
  }

  map.getSource('aircraft').setData({ type: 'FeatureCollection', features: filtered });
  DOM.airCount.innerText = `${filtered.length} VOLI (${milCount} MIL)${state.anomaliesOnly ? ' [ANOM]' : ` [${state.airProvider}]`}`;
  renderTacticalTrack();
  updateTensionScore();

  if (lockedCoords && !state.isMoving) {
    const cur = map.getCenter();
    if (Math.hypot(cur.lng - lockedCoords[0], cur.lat - lockedCoords[1]) > 0.0005) map.jumpTo({ center: lockedCoords });
    if (state.activePopup) state.activePopup.setLngLat(lockedCoords);
  }
}

async function loadAircraft(isManualMove = false) {
  if (!DOM.toggleAir.checked) return;
  if (state.airLoading && !isManualMove) return;

  if (isManualMove && state.airAbort) state.airAbort.abort();

  const ctrl = new AbortController();
  state.airAbort = ctrl;
  state.airLoading = true;

  const c = map.getCenter();
  try {
    const res = await fetch(
      `/api/airspace?lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}&zoom=${map.getZoom().toFixed(2)}`,
      { signal: ctrl.signal }
    );
    if (!res.ok) throw new Error('Proxy');
    const json = await res.json();

    const nowTs = Date.now();
    state.lastAirTs = nowTs;
    if (json.provider) state.airProvider = json.provider;

    const parsed = (json.ac || [])
      .filter(a => Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lon)))
      .map(a => {
        const lat = Number(a.lat);
        const lon = Number(a.lon);
        const callsign = (a.flight || a.r || a.hex || 'N/A').trim().toUpperCase();
        const hex = (a.hex || '').trim().toUpperCase();
        const isMil = detectMilitaryAircraft(a, callsign);
        const altNum = a.alt_baro === 'ground' ? 0 : (Number(a.alt_baro) || 0);
        const altShort = a.alt_baro === 'ground' ? 'GND' : (a.alt_baro ? `${a.alt_baro} ft` : '');
        const labelText = altShort ? `${callsign} · ${altShort}` : callsign;
        const trackId = hex || `${callsign}_${a.r || ''}`;
        recordAircraftHistory(trackId, lon, lat, nowTs);
        return {
          properties: {
            trackId,
            hex,
            baseLat: lat,
            baseLon: lon,
            gsKnots: Number(a.gs) || 0,
            callsign,
            labelText,
            type: (a.t || 'N/A').toUpperCase(),
            reg: (a.r || 'N/A').toUpperCase(),
            squawk: String(a.squawk || ''),
            altNum,
            alt: a.alt_baro === 'ground' ? 'GND' : (a.alt_baro ? `${a.alt_baro} ft` : 'N/A'),
            vel: a.gs ? `${Math.round(Number(a.gs) * 1.852)} km/h` : '0 km/h',
            hdgNum: Number(a.track) || 0,
            hdg: Number.isFinite(Number(a.track)) ? `${Math.round(Number(a.track))}°` : 'N/A',
            mil: isMil ? 1 : 0
          }
        };
      });

    if (parsed.length > 0 || state.rawAircraft.length === 0) {
      state.rawAircraft = parsed;
      if (state.activeAirProps) {
        const updated = parsed.find(item => item.properties.trackId === state.activeAirProps.trackId);
        if (updated) state.activeAirProps = updated.properties;
      }
    }

    ensureAircraftLayer();
    renderFilteredAircraft(true);
  } catch (e) {
    if (e.name !== 'AbortError' && state.rawAircraft.length === 0) DOM.airCount.innerText = 'RETRYING RADAR...';
  } finally {
    if (state.airAbort === ctrl) state.airLoading = false;
  }
}

function extractImg(item) {
  if (item.thumbnail && item.thumbnail.startsWith('http')) return item.thumbnail;
  if (item.enclosure && item.enclosure.link && item.enclosure.link.startsWith('http')) return item.enclosure.link;
  const m = (item.description || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

const cleanText = html => (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function detectNewsLocation(text) {
  for (let i = 0; i < NEWS_GEO_HOTSPOTS.length; i++) {
    if (NEWS_GEO_HOTSPOTS[i].rx.test(text)) return NEWS_GEO_HOTSPOTS[i];
  }
  return null;
}

function formatRelativeTime(ts) {
  if (!ts || Number.isNaN(ts)) return 'LIVE';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'ORA';
  if (diffMin < 60) return `${diffMin}m fa`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h fa`;
  return new Date(ts).toISOString().substr(11, 5) + ' UTC';
}

function setNewsChannel(ch, btn) {
  state.channel = ch;
  document.querySelectorAll('.news-tabs-grid .btn-tac').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderNewsList();
}

function toggleNewsExpand(id) {
  if (state.expandedNewsIds.has(id)) state.expandedNewsIds.delete(id);
  else state.expandedNewsIds.add(id);
  renderNewsList();
}

function renderNewsList() {
  const list = document.getElementById('news-list');
  const q = state.newsSearchQuery.trim().toLowerCase();

  let filtered = state.allNews;
  if (state.channel === 'critical') filtered = filtered.filter(n => n.critical);
  else if (state.channel === 'breaking') filtered = filtered.filter(n => n.breaking);
  else filtered = filtered.filter(n => n.category === state.channel);

  if (q) {
    filtered = filtered.filter(
      n => n.title.toLowerCase().includes(q) || n.desc.toLowerCase().includes(q) || n.src.toLowerCase().includes(q)
    );
  }

  if (!filtered.length) {
    list.innerHTML = `<div style="font-size:10px; color:var(--text-dim); text-align:center; margin-top:20px;">NESSUNA NOTIZIA IN QUESTA CATEGORIA</div>`;
    return;
  }

  list.innerHTML = filtered.slice(0, 45).map(a => {
    const isExp = state.expandedNewsIds.has(a.id);
    const cardCls = `news-card ${a.critical ? 'is-critical' : (a.breaking ? 'is-breaking' : '')} ${isExp ? 'expanded' : ''}`;
    const mapBtnHtml = a.geo
      ? `<button type="button" class="news-mini-btn map-btn" data-fly-lon="${a.geo.lon}" data-fly-lat="${a.geo.lat}" data-fly-zoom="${a.geo.zoom}">📍 ${a.geo.label}</button>`
      : '';

    return `
      <div class="${cardCls}" data-news-id="${a.id}">
        <div class="news-card-top" data-toggle-id="${a.id}">
          ${a.imgUrl ? `<img class="news-thumb" src="${a.imgUrl}" loading="lazy" onerror="this.style.display='none'" />` : ''}
          <div class="news-body">
            <div class="news-meta">
              <div class="news-pills">
                <span>${a.src}</span>
                ${a.critical ? '<span class="news-pill crit">CRITICA</span>' : ''}
                ${a.breaking ? '<span class="news-pill brk">ULTIMA ORA</span>' : ''}
              </div>
              <span>${formatRelativeTime(a.ts)}</span>
            </div>
            <div class="news-title">${a.title}</div>
            ${a.desc ? `<div class="news-desc">${a.desc}</div>` : ''}
          </div>
        </div>
        <div class="news-card-actions">
          <div style="display:flex; gap:5px; align-items:center;">
            <button type="button" class="news-mini-btn" data-toggle-id="${a.id}">${isExp ? 'RIDUCI' : 'ESPANDI'}</button>
            ${mapBtnHtml}
          </div>
          <a class="news-mini-btn" href="${a.link}" target="_blank" rel="noopener noreferrer">APRI FONTE ↗</a>
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll('[data-toggle-id]').forEach(el => {
    el.addEventListener('click', () => toggleNewsExpand(el.dataset.toggleId));
  });

  list.querySelectorAll('[data-fly-lon]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      flyTo(Number(el.dataset.flyLon), Number(el.dataset.flyLat), Number(el.dataset.flyZoom));
    });
  });
}

async function loadVerifiedNews(manual = false) {
  const list = document.getElementById('news-list');
  if (!state.allNews.length) {
    list.innerHTML = '<div style="font-size:10px; color:var(--text-dim); text-align:center; margin-top:20px;">DECRYPTING MULTI-CHANNEL WIRE...</div>';
  }

  try {
    const tasks = [];
    for (const [cat, feeds] of Object.entries(NEWS_CHANNELS)) {
      for (const f of feeds) {
        tasks.push(
          fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(f.url)}`)
            .then(r => r.json())
            .then(d =>
              (d.items || []).slice(0, 12).map(i => {
                const ts = i.pubDate ? Date.parse(i.pubDate.replace(' ', 'T') + 'Z') : Date.now();
                const validTs = Number.isNaN(ts) ? Date.now() : ts;
                const title = cleanText(i.title);
                const desc = cleanText(i.description || i.content);
                const combined = `${title} ${desc}`;
                const critical = CRITICAL_NEWS_REGEX.test(combined);
                const breaking = Date.now() - validTs <= 2 * 3600 * 1000;
                const geo = detectNewsLocation(combined);
                return {
                  id: `${cat}_${f.name}_${title.slice(0, 28)}`,
                  category: cat,
                  src: f.name,
                  title,
                  desc,
                  link: i.link,
                  imgUrl: extractImg(i),
                  ts: validTs,
                  timeStr: formatRelativeTime(validTs),
                  critical,
                  breaking,
                  geo
                };
              })
            )
            .catch(() => [])
        );
      }
    }

    const nested = await Promise.all(tasks);
    const seenTitles = new Set();
    const merged = [];

    for (const item of nested.flat().sort((a, b) => b.ts - a.ts)) {
      const key = item.title.toLowerCase();
      if (!key || seenTitles.has(key)) continue;
      seenTitles.add(key);
      merged.push(item);
    }

    if (merged.length > 0) state.allNews = merged;

    const critCount = state.allNews.filter(n => n.critical).length;
    const brkCount = state.allNews.filter(n => n.breaking).length;
    const critBadge = document.getElementById('crit-badge');
    const brkBadge = document.getElementById('brk-badge');
    if (critBadge) critBadge.innerText = critCount;
    if (brkBadge) brkBadge.innerText = brkCount;

    renderNewsList();
    updateTensionScore();
    checkScheduledAiRecap();

    if (manual) addLog(`WIRE SYNCED: ${state.allNews.length} NEWS (${critCount} CRIT / ${brkCount} BREAKING)`);
  } catch {
    addLog('WIRE ERROR', 'err');
  }
}

document.getElementById('news-search-input').addEventListener('input', e => {
  state.newsSearchQuery = e.target.value;
  renderNewsList();
});

function toggleAiBox() {
  const box = document.getElementById('ai-intel-box');
  const panel = document.getElementById('intel-panel');
  const body = document.getElementById('ai-intel-body');
  const btn = document.getElementById('btn-ai-toggle');
  const btnExp = document.getElementById('btn-ai-expand');

  if (box.classList.contains('ai-full')) {
    box.classList.remove('ai-full');
    panel.classList.remove('ai-full-mode');
    if (btnExp) { btnExp.innerText = '⤢ FULL AI'; btnExp.classList.remove('active'); }
  }

  const collapsed = body.classList.toggle('collapsed');
  btn.innerText = collapsed ? '◀' : '▼';
}

function toggleAiExpand() {
  const box = document.getElementById('ai-intel-box');
  const panel = document.getElementById('intel-panel');
  const body = document.getElementById('ai-intel-body');
  const btn = document.getElementById('btn-ai-expand');
  const btnToggle = document.getElementById('btn-ai-toggle');

  body.classList.remove('collapsed');
  if (btnToggle) btnToggle.innerText = '▼';

  const isFull = box.classList.toggle('ai-full');
  panel.classList.toggle('ai-full-mode', isFull);
  if (btn) {
    btn.innerText = isFull ? '⤡ NEWS + AI' : '⤢ FULL AI';
    btn.classList.toggle('active', isFull);
  }
}

function copyAiOutput() {
  const txt = document.getElementById('ai-output')?.innerText || '';
  if (!txt) return;
  navigator.clipboard?.writeText(txt).then(() => addLog('AI BRIEFING COPIATO NEGLI APPUNTI')).catch(() => {});
}

function formatAiMarkdown(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^###\s*(.+)$/gm, '<div class="ai-h3">$1</div>')
    .replace(/^\*\s+(.+)$/gm, '• $1')
    .replace(/^-\s+(.+)$/gm, '• $1')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
}

function loadSavedAiRecap() {
  try {
    const saved = JSON.parse(localStorage.getItem('aegis_ai_recap') || 'null');
    const savedInterval = localStorage.getItem('aegis_ai_interval');
    if (savedInterval) document.getElementById('ai-auto-interval').value = savedInterval;
    if (saved && saved.reply) {
      document.getElementById('ai-output').innerHTML = formatAiMarkdown(saved.reply);
      const ageEl = document.getElementById('ai-recap-age');
      if (ageEl && saved.ts) ageEl.innerText = `UPD ${formatRelativeTime(saved.ts).toUpperCase()}`;
    }
  } catch {}
}

function checkScheduledAiRecap() {
  const hours = Number(document.getElementById('ai-auto-interval').value || 0);
  if (!hours || !state.allNews.length || state.aiLoading) return;
  try {
    const saved = JSON.parse(localStorage.getItem('aegis_ai_recap') || 'null');
    if (Date.now() - (saved?.ts || 0) >= hours * 3600 * 1000) generateAiRecap(false);
  } catch {}
}

document.getElementById('ai-auto-interval').addEventListener('change', e => {
  try { localStorage.setItem('aegis_ai_interval', e.target.value); } catch {}
  checkScheduledAiRecap();
});

async function generateAiRecap(manual = true) {
  if (state.aiLoading) return;
  if (!state.allNews.length) {
    addLog('ATTENDI CARICAMENTO NOTIZIE PER IL RECAP', 'warn');
    return;
  }

  state.aiLoading = true;
  const out = document.getElementById('ai-output');
  const ageEl = document.getElementById('ai-recap-age');
  out.innerHTML = '<span style="color:var(--cyan);">ELABORAZIONE BRIEFING AI IN CORSO...</span>';
  if (ageEl) ageEl.innerText = 'ANALYZING...';

  try {
    const contextItems = [
      ...state.allNews.filter(n => n.critical || n.breaking).slice(0, 18),
      ...state.allNews.slice(0, 10)
    ].slice(0, 28);

    const res = await fetch('/api/intel-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'recap', items: contextItems })
    });
    const data = await res.json();

    if (!res.ok) {
      out.innerHTML = `<span style="color:var(--amber);">${data.message || 'Errore AI'}</span>`;
      if (ageEl) ageEl.innerText = 'SETUP REQ';
      return;
    }

    const nowTs = Date.now();
    out.innerHTML = formatAiMarkdown(data.reply);
    if (ageEl) ageEl.innerText = 'UPD ORA';
    try { localStorage.setItem('aegis_ai_recap', JSON.stringify({ reply: data.reply, ts: nowTs, model: data.model })); } catch {}
    if (manual) addLog(`AI INTEL RECAP GENERATO (${data.model || 'GEMINI'})`);
  } catch {
    out.innerHTML = '<span style="color:var(--red);">Connessione AI non disponibile.</span>';
    if (ageEl) ageEl.innerText = 'ERROR';
  } finally {
    state.aiLoading = false;
  }
}

async function runInfoWarAnalysis() {
  if (state.aiLoading || !state.allNews.length) return;
  state.aiLoading = true;
  const out = document.getElementById('ai-output');
  const ageEl = document.getElementById('ai-recap-age');
  out.innerHTML = '<span style="color:var(--magenta);">ANALISI DIVERGENZA NARRATIVA (INFO-WAR) IN CORSO...</span>';
  if (ageEl) ageEl.innerText = 'INFO-WAR';

  try {
    const res = await fetch('/api/intel-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'infowar', items: state.allNews.slice(0, 28) })
    });
    const data = await res.json();
    out.innerHTML = res.ok
      ? formatAiMarkdown(data.reply)
      : `<span style="color:var(--amber);">${data.message || 'Errore Info-War'}</span>`;
    addLog('INFO-WAR NARRATIVE ANALYSIS READY');
  } catch {
    out.innerHTML = '<span style="color:var(--red);">Errore di connessione Info-War.</span>';
  } finally {
    state.aiLoading = false;
  }
}

async function askAiIntel() {
  const input = document.getElementById('ai-question');
  const question = input.value.trim();
  if (!question || state.aiLoading || !state.allNews.length) return;

  state.aiLoading = true;
  const out = document.getElementById('ai-output');
  out.innerHTML = `<span style="color:var(--cyan);">ANALISI DOMANDA: "${question}"...</span>`;

  try {
    const res = await fetch('/api/intel-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'ask', question, items: state.allNews.slice(0, 28) })
    });
    const data = await res.json();
    if (!res.ok) {
      out.innerHTML = `<span style="color:var(--amber);">${data.message || 'Errore AI'}</span>`;
      return;
    }
    input.value = '';
    out.innerHTML = formatAiMarkdown(data.reply);
    addLog('AI INTEL Q&A COMPLETATA');
  } catch {
    out.innerHTML = '<span style="color:var(--red);">Connessione AI non disponibile.</span>';
  } finally {
    state.aiLoading = false;
  }
}

document.getElementById('ai-question').addEventListener('keydown', e => {
  if (e.key === 'Enter') askAiIntel();
});

loadSavedAiRecap();

// --- ORBITAL RECON CONSTELLATION + TRAIETTORIE ORBITALI ---
async function loadSatelliteTles() {
  try {
    const res = await fetch('/api/satellites');
    const data = res.ok ? await res.json() : null;
    if (Array.isArray(data?.satellites) && data.satellites.length > 0) {
      state.satTles = data.satellites;
      updateOrbitalConstellation();
      addLog(`ORBITAL TLE SYNCED (${data.source}): ${state.satTles.length} SATS`);
      return;
    }
  } catch {}

  if (!state.satTles.length) {
    state.satTles = FALLBACK_TLE_SATS;
    updateOrbitalConstellation();
    addLog(`ORBITAL CONSTELLATION ACTIVE (BACKUP TLE): ${state.satTles.length} SATS`);
  }
}

function buildOrbitTrackFeatures(sat, satrec, satLib, now) {
  const features = [];
  let currentSeg = [];
  let prevLon = null;

  for (let offsetMin = -30; offsetMin <= 30; offsetMin += 2) {
    const t = new Date(now.getTime() + offsetMin * 60 * 1000);
    const pv = satLib.propagate(satrec, t);
    if (!pv?.position || typeof pv.position === 'boolean') continue;

    const gmst = satLib.gstime(t);
    const geo = satLib.eciToGeodetic(pv.position, gmst);
    const lon = satLib.degreesLong(geo.longitude);
    const lat = satLib.degreesLat(geo.latitude);

    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;

    if (prevLon !== null && Math.abs(lon - prevLon) > 180) {
      if (currentSeg.length >= 2) {
        features.push({
          type: 'Feature',
          properties: { name: sat.name, color: sat.color || '#00f0ff' },
          geometry: { type: 'LineString', coordinates: currentSeg }
        });
      }
      currentSeg = [];
    }

    currentSeg.push([Number(lon.toFixed(4)), Number(lat.toFixed(4))]);
    prevLon = lon;
  }

  if (currentSeg.length >= 2) {
    features.push({
      type: 'Feature',
      properties: { name: sat.name, color: sat.color || '#00f0ff' },
      geometry: { type: 'LineString', coordinates: currentSeg }
    });
  }

  return features;
}

function updateOrbitalConstellation() {
  const satLib = window.satellite;
  if (!satLib) return;
  if (!state.satTles.length) state.satTles = FALLBACK_TLE_SATS;

  const now = new Date();
  const gmst = satLib.gstime(now);
  let center = { lat: 38.5, lng: 14.5 };
  try {
    if (map && typeof map.getCenter === 'function') center = map.getCenter();
  } catch {}

  const points = [];
  const orbits = [];
  const positions = [];
  let closestInfo = null;

  for (const sat of state.satTles) {
    try {
      const satrec = satLib.twoline2satrec(sat.line1, sat.line2);
      const pv = satLib.propagate(satrec, now);
      if (!pv?.position || typeof pv.position === 'boolean') continue;

      const geo = satLib.eciToGeodetic(pv.position, gmst);
      const lon = satLib.degreesLong(geo.longitude);
      const lat = satLib.degreesLat(geo.latitude);
      const altKm = Number(geo.height) || 400;

      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;

      const nameStr = String(sat.name || 'SAT');
      const catStr = String(sat.cat || 'ORBITAL');
      const colorStr = sat.color || '#00ff66';

      if (nameStr.toUpperCase().includes('ISS')) {
        state.issCoords = [lon, lat];
        if (state.issTrail.length && Math.abs(state.issTrail[state.issTrail.length - 1][0] - lon) > 180) state.issTrail.length = 0;
        state.issTrail.push([lon, lat]);
        if (state.issTrail.length > 80) state.issTrail.shift();
      }

      positions.push({ name: nameStr, cat: catStr, lon, lat, altKm });

      points.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lon, lat] },
        properties: { name: nameStr, cat: catStr, alt: `${Math.round(altKm)} km`, color: colorStr }
      });

      orbits.push(...buildOrbitTrackFeatures({ ...sat, name: nameStr, color: colorStr }, satrec, satLib, now));

      const distKm = haversineKm(center.lat, center.lng, lat, lon);
      if (!closestInfo || distKm < closestInfo.distKm) {
        closestInfo = { name: nameStr, cat: catStr, distKm };
      }
    } catch {}
  }

  state.satPositions = positions;

  const issEl = document.getElementById('iss-count');
  if (issEl && positions.length > 0) {
    const issPos = positions.find(p => p.name.toUpperCase().includes('ISS')) || positions[0];
    issEl.innerText = `${issPos.name} ${Math.round(issPos.altKm)}km · ${positions.length} SATS LIVE`;
  }

  if (DOM.reconNextPass && closestInfo) {
    const mins = Math.max(1, Math.round(closestInfo.distKm / 420));
    DOM.reconNextPass.innerText = `NEAREST RECON: ${closestInfo.name} (${Math.round(closestInfo.distKm)} km · ~${mins}m)`;
  }

  try {
    if (!map || !map.getStyle()) return;
    const vis = document.getElementById('toggle-iss')?.checked !== false ? 'visible' : 'none';
    const ptGeo = { type: 'FeatureCollection', features: points };
    const orbGeo = { type: 'FeatureCollection', features: orbits };

    if (!map.getSource('recon-orbits')) {
      map.addSource('recon-orbits', { type: 'geojson', data: orbGeo });
      map.addLayer({
        id: 'recon-orbits-layer',
        type: 'line',
        source: 'recon-orbits',
        layout: { visibility: vis },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#00f0ff'],
          'line-width': 1.6,
          'line-opacity': 0.55,
          'line-dasharray': [3, 2]
        }
      });
    } else {
      map.getSource('recon-orbits').setData(orbGeo);
      map.setLayoutProperty('recon-orbits-layer', 'visibility', vis);
    }

    if (!map.getSource('recon-sats')) {
      map.addSource('recon-sats', { type: 'geojson', data: ptGeo });
      map.addLayer({
        id: 'recon-sats-layer',
        type: 'circle',
        source: 'recon-sats',
        layout: { visibility: vis },
        paint: {
          'circle-radius': 6,
          'circle-color': ['coalesce', ['get', 'color'], '#00ff66'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff'
        }
      });
      bindPopup('recon-sats-layer', p => `
        <div class="dossier-hdr">ORBITAL // ${p.name}</div>
        <div class="dossier-row"><span class="dossier-k">SENSOR:</span><span class="dossier-v">${p.cat}</span></div>
        <div class="dossier-row"><span class="dossier-k">ALTITUDE:</span><span class="dossier-v" style="color:var(--green);">${p.alt}</span></div>
      `);
    } else {
      map.getSource('recon-sats').setData(ptGeo);
      map.setLayoutProperty('recon-sats-layer', 'visibility', vis);
    }

    if (map.getLayer('recon-orbits-layer')) map.moveLayer('recon-orbits-layer');
    if (map.getLayer('recon-sats-layer')) map.moveLayer('recon-sats-layer');

    if (state.issCoords && map.getSource('iss-trail')) {
      map.getSource('iss-trail').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: state.issTrail } });
    }
  } catch {}
}

async function loadGdeltMap() {
  try {
    const data = await (await fetch('/api/conflicts')).json();
    document.getElementById('gdelt-count').innerText = `${(data.features || []).length} HOTSPOTS`;
    if (map.getSource('gdelt')) map.getSource('gdelt').setData(data);
    else {
      map.addSource('gdelt', { type: 'geojson', data });
      map.addLayer({ id: 'gdelt-layer', type: 'circle', source: 'gdelt', paint: { 'circle-radius': ['interpolate', ['linear'], ['coalesce', ['get', 'count'], 1], 1, 5, 20, 14], 'circle-color': '#d946ef', 'circle-opacity': 0.7, 'circle-stroke-width': 1.5, 'circle-stroke-color': '#00f0ff' } });
      bindPopup('gdelt-layer', p => `<div class="dossier-hdr">CONFLICT // ${p.name || 'SECTOR'}</div><div class="gdelt-links">${p.html || ''}</div>`);
    }
    bringTrackLayersToTop();
  } catch { document.getElementById('gdelt-count').innerText = 'STANDBY'; }
}

async function loadGpsJam() {
  try {
    const res = await fetch('/data/gpsjam.geojson');
    if (!res.ok) throw new Error('Not ready');
    const data = await res.json();
    const feats = data.features || [];
    state.gpsJamHighCount = feats.filter(f => f.properties?.level === 'high').length;
    updateTensionScore();
    const dateTag = data.metadata?.date || 'LIVE';
    document.getElementById('gpsjam-count').innerText = `${feats.length} ZONE EW (${dateTag})`;

    if (map.getSource('gpsjam')) {
      map.getSource('gpsjam').setData(data);
    } else {
      map.addSource('gpsjam', { type: 'geojson', data });
      const vis = document.getElementById('toggle-gpsjam').checked ? 'visible' : 'none';
      const beforeId = map.getLayer('ships-layer') ? 'ships-layer' : undefined;

      map.addLayer({
        id: 'gpsjam-fill', type: 'fill', source: 'gpsjam', layout: { visibility: vis },
        paint: {
          'fill-color': ['match', ['get', 'level'], 'high', '#ff2a4b', '#ffb800'],
          'fill-opacity': ['match', ['get', 'level'], 'high', 0.42, 0.25]
        }
      }, beforeId);

      map.addLayer({
        id: 'gpsjam-outline', type: 'line', source: 'gpsjam', layout: { visibility: vis },
        paint: { 'line-color': ['match', ['get', 'level'], 'high', '#ff2a4b', '#ffb800'], 'line-width': 1, 'line-opacity': 0.75 }
      }, beforeId);

      bindPopup('gpsjam-fill', p => `
        <div class="dossier-hdr" style="color:${p.level === 'high' ? '#ff2a4b' : '#ffb800'};">EW // GPS JAMMING (${p.level.toUpperCase()})</div>
        <div class="dossier-row"><span class="dossier-k">INTERFERENCE:</span><span class="dossier-v">${p.pct}% AIRCRAFT</span></div>
        <div class="dossier-row"><span class="dossier-k">AFFECTED / OK:</span><span class="dossier-v">${p.bad} BAD / ${p.good} GOOD</span></div>
        <div class="dossier-row"><span class="dossier-k">H3 CELL:</span><span class="dossier-v">${p.hex}</span></div>
        <div class="dossier-row"><span class="dossier-k">DATE:</span><span class="dossier-v">${p.date}</span></div>
      `);
    }
    applyAnomaliesLayerFilters();
    bringTrackLayersToTop();
    addLog(`EW GPSJAM SYNCED: ${feats.length} HEX ZONES`);
  } catch {
    document.getElementById('gpsjam-count').innerText = 'RUN GITHUB ACTION';
  }
}

async function loadFirmsThermal() {
  try {
    const res = await fetch('/data/firms.geojson');
    if (!res.ok) throw new Error('Not ready');
    const data = await res.json();
    const feats = data.features || [];
    state.firmsHighCount = feats.filter(f => ['high', 'extreme'].includes(f.properties?.sev)).length;
    updateTensionScore();
    document.getElementById('firms-count').innerText = `${feats.length} HOTSPOTS`;

    if (map.getSource('firms')) {
      map.getSource('firms').setData(data);
    } else {
      map.addSource('firms', { type: 'geojson', data });
      const vis = document.getElementById('toggle-firms').checked ? 'visible' : 'none';
      const beforeId = map.getLayer('ships-layer') ? 'ships-layer' : undefined;

      map.addLayer({
        id: 'firms-layer', type: 'circle', source: 'firms', layout: { visibility: vis },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'frp'], 15, 3.5, 100, 9],
          'circle-color': ['match', ['get', 'sev'], 'extreme', '#ff2a4b', 'high', '#ff7b00', '#ffb800'],
          'circle-opacity': 0.78, 'circle-stroke-width': 1, 'circle-stroke-color': '#fff'
        }
      }, beforeId);

      bindPopup('firms-layer', p => `
        <div class="dossier-hdr" style="color:#ffb800;">THERMAL // ${p.sat || 'FIRMS'}</div>
        <div class="dossier-row"><span class="dossier-k">POWER (FRP):</span><span class="dossier-v" style="color:#ff7b00;">${p.frp} MW</span></div>
        <div class="dossier-row"><span class="dossier-k">CONFIDENCE:</span><span class="dossier-v">${p.conf}</span></div>
        <div class="dossier-row"><span class="dossier-k">DATE / TIME:</span><span class="dossier-v">${p.date} ${p.time || ''}</span></div>
        <div class="dossier-row"><span class="dossier-k">CYCLE:</span><span class="dossier-v">${p.dn === 'D' ? 'DAY' : (p.dn === 'N' ? 'NIGHT' : 'N/A')}</span></div>
      `);
    }
    applyAnomaliesLayerFilters();
    bringTrackLayersToTop();
    addLog(`FIRMS THERMAL SYNCED: ${feats.length} PTS`);
  } catch {
    document.getElementById('firms-count').innerText = 'STANDBY';
  }
}

async function loadEarthquakes() {
  try {
    const data = await (await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson')).json();
    state.eqMajorCount = (data.features || []).filter(f => Number(f.properties?.mag || 0) >= 4.5).length;
    updateTensionScore();
    document.getElementById('eq-count').innerText = `${data.features.length} EVENTS`;
    if (map.getSource('earthquakes')) map.getSource('earthquakes').setData(data);
    else {
      map.addSource('earthquakes', { type: 'geojson', data });
      map.addLayer({ id: 'eq-layer', type: 'circle', source: 'earthquakes', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 2.5, 4, 7.0, 20], 'circle-color': ['interpolate', ['linear'], ['get', 'mag'], 2.5, '#ffb800', 5.0, '#ff2a4b'], 'circle-opacity': 0.65, 'circle-stroke-width': 1, 'circle-stroke-color': '#fff' } });
      bindPopup('eq-layer', p => `<div class="dossier-hdr">SEISMIC // USGS</div><div class="dossier-row"><span class="dossier-k">MAG:</span><span class="dossier-v" style="color:#ff2a4b;">M ${p.mag}</span></div><div class="dossier-row"><span class="dossier-k">LOC:</span><span class="dossier-v">${p.place}</span></div>`);
    }
    applyAnomaliesLayerFilters();
    bringTrackLayersToTop();
  } catch {}
}

async function loadNasaEvents() {
  try {
    const json = await (await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=100')).json();
    const features = json.events.map(ev => {
      const g = ev.geometry[ev.geometry.length - 1];
      return g && g.type === 'Point' ? { type: 'Feature', geometry: g, properties: { title: ev.title, cat: ev.categories[0]?.title || 'Hazard', date: g.date.substr(0, 10) } } : null;
    }).filter(Boolean);
    document.getElementById('nasa-count').innerText = `${features.length} HAZARDS`;
    const geo = { type: 'FeatureCollection', features };
    if (map.getSource('nasa')) map.getSource('nasa').setData(geo);
    else {
      map.addSource('nasa', { type: 'geojson', data: geo });
      map.addLayer({ id: 'nasa-layer', type: 'circle', source: 'nasa', paint: { 'circle-radius': 6, 'circle-color': '#ff2a4b', 'circle-opacity': 0.85, 'circle-stroke-width': 2, 'circle-stroke-color': '#ffb800' } });
      bindPopup('nasa-layer', p => `<div class="dossier-hdr">NASA // ${p.cat.toUpperCase()}</div><div>${p.title}</div><div class="dossier-row" style="margin-top:4px;"><span class="dossier-k">DATE:</span><span class="dossier-v">${p.date}</span></div>`);
    }
    bringTrackLayersToTop();
  } catch {}
}

[DOM.airType, DOM.airAlt].forEach(el => el.addEventListener('change', () => renderFilteredAircraft(true)));
DOM.airSearch.addEventListener('input', () => renderFilteredAircraft(true));

['filter-ship-type', 'filter-ship-status'].forEach(id => document.getElementById(id).addEventListener('change', applyShipFilters));
document.getElementById('filter-ship-search').addEventListener('input', applyShipFilters);

map.on('movestart', () => {
  state.isMoving = true;
  clearTimeout(state.moveTimer);
});

map.on('moveend', () => {
  state.isMoving = false;
  clearTimeout(state.moveTimer);
  renderFilteredAircraft(true);
  updateOrbitalConstellation();
  state.moveTimer = setTimeout(() => {
    loadAircraft(true);
    loadWebcams();
    scheduleShipCount();
  }, 350);
});

const toggleLayer = (id, layers, cb) => document.getElementById(id).addEventListener('change', e => {
  const v = e.target.checked ? 'visible' : 'none';
  layers.forEach(l => { if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', v); });
  if (cb && e.target.checked) cb(true);
});

toggleLayer('toggle-ships', ['ships-layer'], scheduleShipCount);
toggleLayer('toggle-weather', ['weather-layer']);
toggleLayer('toggle-cables', ['cables-layer']);
toggleLayer('toggle-cams', ['cams-layer'], loadWebcams);
toggleLayer('toggle-air', ['air-layer', 'air-labels-layer'], () => loadAircraft(true));
toggleLayer('toggle-gdelt', ['gdelt-layer']);
toggleLayer('toggle-gpsjam', ['gpsjam-fill', 'gpsjam-outline']);
toggleLayer('toggle-firms', ['firms-layer']);
toggleLayer('toggle-iss', ['recon-sats-layer', 'recon-orbits-layer']);
toggleLayer('toggle-eq', ['eq-layer']);
toggleLayer('toggle-nasa', ['nasa-layer']);

if (window.innerWidth <= 768) { toggleLeftPanel(); toggleRightPanel(); }

map.on('load', async () => {
  applyGlobeProjection();

  const planeSvg = c => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="${c}" stroke="#03070c" stroke-width="1.2" d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>`;
  const shipSvg = c => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="${c}" stroke="#03070c" stroke-width="1.4" d="M12 2L17 10V21L12 18.5L7 21V10L12 2Z"/></svg>`;
  const camSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2" fill="#00ff66" stroke="#03070c" stroke-width="1.5"/><polygon points="16,10 22,7 22,17 16,14" fill="#00ff66" stroke="#03070c" stroke-width="1.5"/><circle cx="7" cy="11" r="2" fill="#03070c"/></svg>`;

  await Promise.all([
    loadSvgIcon('plane-civ', planeSvg('#00f0ff')),
    loadSvgIcon('plane-mil', planeSvg('#ff2a4b')),
    loadSvgIcon('ship-mil', shipSvg('#ff2a4b')),
    loadSvgIcon('ship-tanker', shipSvg('#ff7b00')),
    loadSvgIcon('ship-cargo', shipSvg('#00ff66')),
    loadSvgIcon('ship-pass', shipSvg('#38bdf8')),
    loadSvgIcon('ship-fish', shipSvg('#c084fc')),
    loadSvgIcon('ship-pleasure', shipSvg('#f472b6')),
    loadSvgIcon('ship-tug', shipSvg('#facc15')),
    loadSvgIcon('ship-other', shipSvg('#94a3b8')),
    loadSvgIcon('cam-icon', camSvg)
  ]);

  ensureTrackLayers();
  ensureAircraftLayer();
  drawRadioVisualizer();
  addLog('AEGIS v4.0 ORBITAL GLOBE + FUSION CORE READY');

  initMaritimeAIS();
  loadSubseaCables();
  loadWeatherRadar();
  loadWebcams();
  loadAircraft(true);
  updateOrbitalConstellation();
  loadSatelliteTles();
  loadVerifiedNews(true);
  loadGdeltMap();
  loadGpsJam();
  loadFirmsThermal();
  loadEarthquakes();
  loadNasaEvents();

  setInterval(() => {
    if (!document.hidden) {
      renderFilteredAircraft(false);
      if (state.radioPlaying) drawRadioVisualizer();
    }
  }, 300);

  setInterval(() => {
    if (!document.hidden) updateOrbitalConstellation();
  }, 2000);

  setInterval(() => {
    if (!document.hidden && !state.isMoving) loadAircraft(false);
  }, 5000);

  setInterval(() => {
    if (!document.hidden && state.terminatorEnabled) updateTerminatorLayer();
  }, 60000);

  setInterval(() => { if (!document.hidden) loadEarthquakes(); }, 60000);
  setInterval(() => { if (!document.hidden) loadVerifiedNews(false); }, 120000);
  setInterval(() => { if (!document.hidden) loadSatelliteTles(); }, 1800000);
  setInterval(() => { if (!document.hidden) loadGdeltMap(); }, 300000);
  setInterval(() => { if (!document.hidden) loadNasaEvents(); }, 300000);
  setInterval(() => { if (!document.hidden) loadWeatherRadar(); }, 600000);
});
