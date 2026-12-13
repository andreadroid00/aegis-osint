let TLE_CACHE = { ts: 0, items: [] };
const CACHE_TTL_MS = 6 * 3600 * 1000;

const TARGET_SATELLITES = [
  { name: 'ISS (ZARYA)', cat: 'ORBITAL STATION', swathKm: 350, color: '#00ff66' },
  { name: 'SENTINEL-1A', cat: 'RADAR SAR (ESA)', swathKm: 250, color: '#00f0ff' },
  { name: 'SENTINEL-2A', cat: 'OPTICAL RECON (ESA)', swathKm: 290, color: '#38bdf8' },
  { name: 'SENTINEL-2B', cat: 'OPTICAL RECON (ESA)', swathKm: 290, color: '#38bdf8' },
  { name: 'LANDSAT 8', cat: 'EARTH OBS (NASA)', swathKm: 185, color: '#ffb800' },
  { name: 'LANDSAT 9', cat: 'EARTH OBS (NASA)', swathKm: 185, color: '#ffb800' },
  { name: 'TERRA', cat: 'THERMAL / MODIS', swathKm: 400, color: '#ff7b00' },
  { name: 'AQUA', cat: 'THERMAL / MODIS', swathKm: 400, color: '#ff7b00' },
  { name: 'NOAA 20 (JPSS-1)', cat: 'VIIRS / FIRMS', swathKm: 500, color: '#d946ef' },
  { name: 'SUOMI NPP', cat: 'VIIRS / FIRMS', swathKm: 500, color: '#d946ef' }
];

function parseTleText(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const map = new Map();
  for (let i = 0; i < lines.length - 2; i++) {
    if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 ')) {
      const satName = lines[i].toUpperCase();
      map.set(satName, { line1: lines[i + 1], line2: lines[i + 2] });
      i += 2;
    }
  }
  return map;
}

async function fetchWithTimeout(url, ms = 4500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AEGIS-OSINT/4.0)',
        'Accept': 'text/plain,*/*'
      }
    });
    return r.ok ? await r.text() : '';
  } catch {
    return '';
  } finally {
    clearTimeout(id);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');

  if (TLE_CACHE.items.length > 0 && Date.now() - TLE_CACHE.ts < CACHE_TTL_MS) {
    return res.status(200).json({ source: 'CACHE', satellites: TLE_CACHE.items });
  }

  const urls = [
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=resource&FORMAT=tle',
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
    'https://www.amsat.org/tle/current/nasabare.txt'
  ];

  try {
    const responses = await Promise.all(urls.map(u => fetchWithTimeout(u, 4500)));
    const parsedMap = parseTleText(responses.join('\n'));
    const items = [];

    for (const target of TARGET_SATELLITES) {
      const exact = parsedMap.get(target.name);
      if (exact) {
        items.push({ ...target, ...exact });
        continue;
      }
      const shortKey = target.name.split(' ')[0];
      for (const [k, v] of parsedMap.entries()) {
        if (k.includes(target.name) || (shortKey.length >= 4 && k.includes(shortKey))) {
          items.push({ ...target, ...v });
          break;
        }
      }
    }

    if (items.length > 0) {
      TLE_CACHE = { ts: Date.now(), items };
      return res.status(200).json({ source: 'LIVE_TLE', satellites: items });
    }

    return res.status(200).json({ source: 'EMPTY', satellites: [] });
  } catch {
    return res.status(200).json({ source: 'ERROR', satellites: [] });
  }
}
