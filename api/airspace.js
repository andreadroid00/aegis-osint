export const config = { runtime: 'edge' };

async function fetchSector(lat, lon, dist) {
  const endpoints = [
    `https://api.airplanes.live/v2/point/${lat}/${lon}/${dist}`,
    `https://api.adsb.lol/v2/point/${lat}/${lon}/${dist}`,
    `https://api.adsb.fi/v2/point/${lat}/${lon}/${dist}`
  ];

  const fetchOne = async (url) => {
    const res = await fetch(url, { headers: { 'User-Agent': 'AEGIS-OSINT/2.6' } });
    if (!res.ok) throw new Error('Fail');
    const data = await res.json();
    return data.ac || data.aircraft || [];
  };

  try {
    return await Promise.any(endpoints.map(fetchOne));
  } catch {
    return [];
  }
}

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '38.5');
  const lon = parseFloat(searchParams.get('lon') || '14.5');
  const zoom = parseFloat(searchParams.get('zoom') || '5.2');

  try {
    let allAc = [];

    if (zoom <= 5.5) {
      // Modalità Wide: 4 settori paralleli da 250nm attorno al centro
      const dLat = 3.2;
      const dLon = 4.2;
      const points = [
        [lat + dLat, lon - dLon],
        [lat + dLat, lon + dLon],
        [lat - dLat, lon - dLon],
        [lat - dLat, lon + dLon]
      ];
      const results = await Promise.all(
        points.map(([pLat, pLon]) => fetchSector(pLat.toFixed(2), pLon.toFixed(2), 250))
      );
      allAc = results.flat();
    } else {
      // Modalità Zoom: raggio dinamico veloce
      const dist = zoom >= 7.5 ? 110 : 250;
      allAc = await fetchSector(lat.toFixed(2), lon.toFixed(2), dist);
    }

    // Deduplica per codice hex univoco dell'aereo
    const uniqueMap = new Map();
    for (const a of allAc) {
      if (a && a.hex && a.lat && a.lon) uniqueMap.set(a.hex, a);
    }

    return new Response(JSON.stringify({ ac: Array.from(uniqueMap.values()) }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=2, stale-while-revalidate=4'
      }
    });
  } catch {
    return new Response(JSON.stringify({ ac: [], error: 'Feed busy' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
