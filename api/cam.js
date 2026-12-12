export const config = { runtime: 'edge' };

export default async function handler(req) {
  const apiKey = process.env.WINDY_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ webcams: [], error: 'MISSING_KEY' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '38.5').toFixed(3);
  const lon = parseFloat(searchParams.get('lon') || '14.5').toFixed(3);
  const radius = Math.min(Math.max(parseInt(searchParams.get('radius') || '200', 10), 10), 250);

  const url = `https://api.windy.com/webcams/api/v3/webcams?nearby=${lat},${lon},${radius}&limit=50&include=location,images,player`;

  try {
    const res = await fetch(url, {
      headers: {
        'x-windy-api-key': apiKey,
        'User-Agent': 'AEGIS-OSINT/3.0'
      }
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ webcams: [], error: `WINDY_${res.status}` }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const data = await res.json();
    const webcams = (data.webcams || [])
      .filter(w => w.status === 'active' && w.location)
      .map(w => {
        const p = w.player || {};
        const liveUrl = typeof p.live === 'string' ? p.live : (p.live?.embed || null);
        const dayUrl = typeof p.day === 'string' ? p.day : (p.day?.embed || null);
        const imgUrl = w.images?.current?.preview || w.images?.daylight?.preview || null;

        return {
          id: String(w.webcamId),
          title: w.title || 'LIVE WEBCAM',
          city: w.location.city || '',
          country: w.location.country || '',
          lat: w.location.latitude,
          lon: w.location.longitude,
          img: imgUrl,
          live: liveUrl,
          day: dayUrl
        };
      });

    return new Response(JSON.stringify({ webcams }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=60, stale-while-revalidate=120'
      }
    });
  } catch {
    return new Response(JSON.stringify({ webcams: [], error: 'FETCH_ERROR' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
