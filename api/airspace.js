export default async function handler(req, res) {
  const { lat = 38.5, lon = 14.5, dist = 250 } = req.query;
  try {
    const response = await fetch(`https://api.adsb.lol/v2/point/${lat}/${lon}/${dist}`);
    if (!response.ok) throw new Error('Upstream error');
    const data = await response.json();
    res.setHeader('Cache-Control', 's-maxage=2, stale-while-revalidate');
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: 'Airspace feed unavailable', ac: [] });
  }
}
