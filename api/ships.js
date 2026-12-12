export const config = { runtime: 'edge' };

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const mmsi = (searchParams.get('mmsi') || '').replace(/\D/g, '');

  if (!mmsi) {
    return new Response(JSON.stringify({ error: 'Missing MMSI' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const res = await fetch(`https://ais.openwaters.io/v1/vessels/${mmsi}`, {
      headers: {
        'User-Agent': 'AEGIS-OSINT/3.2 (open-source-monitor)',
        'Accept': 'application/json'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.text();
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=30, stale-while-revalidate=60'
      }
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Vessel details unavailable' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
