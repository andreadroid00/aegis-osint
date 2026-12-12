export const config = { runtime: 'edge' };

export default async function handler() {
  try {
    const res = await fetch('https://www.submarinecablemap.com/api/v3/cable/cable-geo.json', {
      headers: { 'User-Agent': 'AEGIS-OSINT/3.1' }
    });
    if (!res.ok) throw new Error('Upstream error');
    const data = await res.text();
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=86400, stale-while-revalidate=86400'
      }
    });
  } catch {
    return new Response(JSON.stringify({ type: 'FeatureCollection', features: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
