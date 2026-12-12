export default async function handler(req, res) {
  const { lat = 38.5, lon = 14.5, dist = 250 } = req.query;
  const endpoints = [
    `https://api.airplanes.live/v2/point/${lat}/${lon}/${dist}`,
    `https://api.adsb.lol/v2/point/${lat}/${lon}/${dist}`,
    `https://api.adsb.fi/v2/point/${lat}/${lon}/${dist}`
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'AEGIS-OSINT-Monitor/2.5' }
      });
      clearTimeout(timeout);

      if (response.ok) {
        const data = await response.json();
        const ac = data.ac || data.aircraft || [];
        res.setHeader('Cache-Control', 's-maxage=2, stale-while-revalidate=4');
        return res.status(200).json({ ac, source: new URL(url).hostname });
      }
    } catch (e) {
      // Passa subito al provider successivo
    }
  }

  res.status(502).json({ error: 'All ADS-B feeds busy', ac: [] });
}
