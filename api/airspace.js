export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=4, stale-while-revalidate=10');

  const lat = Number(req.query.lat ?? 38.5);
  const lon = Number(req.query.lon ?? 14.5);
  const zoom = Number(req.query.zoom ?? 6.0);
  const hex = String(req.query.hex || req.query.icao || '').trim().toLowerCase();

  const radiusNm = zoom <= 4.5 ? 250 : zoom <= 6.5 ? 180 : 120;

  // Se richiesto un singolo ICAO/HEX, prova a recuperare anche la traccia storica
  if (hex) {
    const traceEndpoints = [
      `https://api.airplanes.live/v2/trace/${encodeURIComponent(hex)}`,
      `https://api.adsb.lol/v2/trace/${encodeURIComponent(hex)}`
    ];

    for (const url of traceEndpoints) {
      try {
        const r = await fetch(url, {
          headers: { 'User-Agent': 'AEGIS-OSINT/3.6' },
          signal: AbortSignal.timeout(6000)
        });
        if (!r.ok) continue;
        const data = await r.json();
        const rawPts = Array.isArray(data.trace) ? data.trace : [];
        const trail = rawPts
          .map(pt => {
            if (Array.isArray(pt) && pt.length >= 3) {
              const pLat = Number(pt[1]);
              const pLon = Number(pt[2]);
              return Number.isFinite(pLat) && Number.isFinite(pLon) ? [pLon, pLat] : null;
            }
            if (pt && typeof pt === 'object') {
              const pLat = Number(pt.lat);
              const pLon = Number(pt.lon);
              return Number.isFinite(pLat) && Number.isFinite(pLon) ? [pLon, pLat] : null;
            }
            return null;
          })
          .filter(Boolean);

        return res.status(200).json({ hex, trail });
      } catch {
        // Prova endpoint successivo
      }
    }

    return res.status(200).json({ hex, trail: [] });
  }

  // Radar del settore
  const radarEndpoints = [
    `https://api.airplanes.live/v2/point/${lat.toFixed(3)}/${lon.toFixed(3)}/${radiusNm}`,
    `https://api.adsb.lol/v2/point/${lat.toFixed(3)}/${lon.toFixed(3)}/${radiusNm}`
  ];

  for (const url of radarEndpoints) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'AEGIS-OSINT/3.6' },
        signal: AbortSignal.timeout(7000)
      });
      if (!r.ok) continue;
      const data = await r.json();
      const ac = Array.isArray(data.ac) ? data.ac : [];
      return res.status(200).json({ ac });
    } catch {
      // Prova endpoint successivo
    }
  }

  return res.status(200).json({ ac: [] });
}
