export const config = { runtime: 'edge' };

async function resolveChannelLive(handle) {
  const path = handle.startsWith('channel/') || handle.startsWith('@') ? handle : `@${handle}`;
  const res = await fetch(`https://www.youtube.com/${path}/live`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cookie': 'SOCS=CAI'
    }
  });
  if (!res.ok) return null;
  const html = await res.text();

  // Estrae l'ID dello stream attualmente in diretta sul canale
  const canonical = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/);
  if (canonical) return canonical[1];

  const liveId = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  return liveId ? liveId[1] : null;
}

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const handle = searchParams.get('handle');
  const fallback = searchParams.get('fallback');

  if (!handle) {
    return new Response(JSON.stringify({ error: 'Missing handle' }), { status: 400 });
  }

  try {
    let videoId = await resolveChannelLive(handle);
    if (!videoId && fallback) {
      videoId = await resolveChannelLive(fallback);
    }
    return new Response(JSON.stringify({ videoId }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=120, stale-while-revalidate=300'
      }
    });
  } catch {
    return new Response(JSON.stringify({ videoId: null }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
