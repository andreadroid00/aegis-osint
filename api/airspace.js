export const config = { runtime: 'edge' };

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const lat = searchParams.get('lat') || '38.5';
  const lon = searchParams.get('lon') || '14.5';
  const dist = searchParams.get('dist') || '250';

  const endpoints = [
    `https://api.airplanes.live/v2/point/${lat}/${lon}/${dist}`,
    `https://api.adsb.lol/v2/point/${lat}/${lon}/${dist}`,
    `https://api.adsb.fi/v2/point/${lat}/${lon}/${dist}`
  ];

  const fetchOne = async (url) => {
    const res = await fetch(url, { headers: { 'User-Agent': 'AEGIS-OSINT/2.6' } });
    if (!res.ok) throw new Error('Fail');
    const data = await res.json();
    return { ac: data.ac || data.aircraft || [], source: new URL(url).hostname };
  };

  try {
    const winner = await Promise.any(endpoints.map(fetchOne));
    return new Response(JSON.stringify(winner), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=2, stale-while-revalidate=4'
      }
    });
  } catch {
    return new Response(JSON.stringify({ ac: [], error: 'All feeds busy' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
