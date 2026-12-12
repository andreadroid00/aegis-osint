export const config = { runtime: 'edge' };

export default async function handler() {
  const urls = [
    'https://api.gdeltproject.org/api/v2/geo/geo?query=(conflict%20OR%20airstrike%20OR%20missile%20OR%20war)&mode=PointData&format=GeoJSON&timespan=24h&maxpoints=100',
    'https://api.gdeltproject.org/api/v2/geo/geo?query=military&mode=PointData&format=GeoJSON&timespan=24h&maxpoints=80'
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'AEGIS-OSINT/2.6' }
      });
      if (!res.ok) continue;

      const text = await res.text();
      if (!text.trim().startsWith('{')) continue;

      const data = JSON.parse(text);
      if (data && data.features && data.features.length > 0) {
        return new Response(JSON.stringify(data), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 's-maxage=300, stale-while-revalidate=600'
          }
        });
      }
    } catch {
      // Passa al fallback
    }
  }

  return new Response(JSON.stringify({ type: 'FeatureCollection', features: [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
