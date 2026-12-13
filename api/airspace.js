const SECTOR_CACHE = new Map();
const CACHE_TTL_MS = 3000;

function getCacheKey(lat, lon, dist) {
  return `${lat.toFixed(1)}_${lon.toFixed(1)}_${dist}`;
}

function pruneCache() {
  if (SECTOR_CACHE.size <= 80) return;
  const now = Date.now();
  for (const [k, v] of SECTOR_CACHE.entries()) {
    if (now - v.ts > CACHE_TTL_MS * 4) SECTOR_CACHE.delete(k);
  }
  if (SECTOR_CACHE.size > 80) {
    const firstKey = SECTOR_CACHE.keys().next().value;
    SECTOR_CACHE.delete(firstKey);
  }
}

async function fetchWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'AEGIS-OSINT-Command/3.7'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3, stale-while-revalidate=6');

  const { lat, lon, zoom, hex } = req.query;

  // 1. Richiesta traccia storica per singolo ICAO hex
  if (hex) {
    const cleanHex = String(hex).trim().toLowerCase().replace(/[^0-9a-f]/g, '');
    if (!cleanHex) {
      return res.status(400).json({ error: 'INVALID_HEX', trail: [] });
    }

    const traceUrls = [
      `https://api.airplanes.live/v2/trace/${cleanHex}`,
      `https://api.adsb.lol/v2/trace/${cleanHex}`
    ];

    for (const url of traceUrls) {
      try {
        const data = await fetchWithTimeout(url, 5000);
        const rawTrace = Array.isArray(data.trace) ? data.trace : [];
        if (rawTrace.length > 0) {
          // Il formato trace v2 contiene [timestamp_offset, lat, lon, alt, gs, track, ...]
          const trail = rawTrace
            .map(pt => (Array.isArray(pt) && pt.length >= 3 ? [Number(pt[2]), Number(pt[1])] : null))
            .filter(pt => pt && Number.isFinite(pt[0]) && Number.isFinite(pt[1]));

          if (trail.length > 0) {
            return res.status(200).json({ hex: cleanHex, trail });
          }
        }
      } catch {}
    }

    return res.status(200).json({ hex: cleanHex, trail: [] });
  }

  // 2. Richiesta radar settore live con failover multi-provider
  const latNum = Number(lat);
  const lonNum = Number(lon);
  const zoomNum = Number(zoom) || 6;

  if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
    return res.status(400).json({ error: 'INVALID_COORDS', ac: [] });
  }

  const dist = zoomNum <= 4.5 ? 250 : zoomNum <= 6.5 ? 200 : zoomNum <= 8.5 ? 120 : 75;
  const cacheKey = getCacheKey(latNum, lonNum, dist);
  const cached = SECTOR_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return res.status(200).json(cached.payload);
  }

  const providers = [
    {
      name: 'AIRPLANES.LIVE',
      url: `https://api.airplanes.live/v2/point/${latNum.toFixed(3)}/${lonNum.toFixed(3)}/${dist}`
    },
    {
      name: 'ADSB.LOL',
      url: `https://api.adsb.lol/v2/point/${latNum.toFixed(3)}/${lonNum.toFixed(3)}/${dist}`
    },
    {
      name: 'ADSB.FI',
      url: `https://opendata.adsb.fi/api/v2/lat/${latNum.toFixed(3)}/lon/${lonNum.toFixed(3)}/dist/${dist}`
    }
  ];

  let emptyFallback = null;

  for (const provider of providers) {
    try {
      const data = await fetchWithTimeout(provider.url, 4500);
      const ac = Array.isArray(data.ac) ? data.ac : (Array.isArray(data.aircraft) ? data.aircraft : null);
      if (!ac) continue;

      const payload = {
        provider: provider.name,
        now: Date.now(),
        ac
      };

      if (ac.length > 0) {
        SECTOR_CACHE.set(cacheKey, { ts: Date.now(), payload });
        pruneCache();
        return res.status(200).json(payload);
      }

      if (!emptyFallback) emptyFallback = payload;
    } catch {}
  }

  if (emptyFallback) {
    return res.status(200).json(emptyFallback);
  }

  return res.status(502).json({ error: 'ALL_ADSB_PROVIDERS_UNAVAILABLE', ac: [] });
}
