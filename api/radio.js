export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const STREAMS = {
    lirf: 'https://s1-bos.liveatc.net/lirf_app',
    jfk: 'https://s1-bos.liveatc.net/kjfk9_s',
    lhr: 'https://s1-fmt2.liveatc.net/egll_twr',
    lax: 'https://s1-bos.liveatc.net/klax_twr',
    ord: 'https://s1-bos.liveatc.net/kord_twr',
    atl: 'https://s1-bos.liveatc.net/katl_twr',
    bos: 'https://s1-bos.liveatc.net/kbos_twr'
  };

  const ch = String(req.query.ch || 'lirf').toLowerCase();
  const targetUrl = STREAMS[ch] || STREAMS.lirf;

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Icy-MetaData': '0'
      }
    });

    if (!upstream.ok || !upstream.body) {
      return res.status(502).json({ error: 'UPSTREAM_OFFLINE', status: upstream.status });
    }

    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-cache, no-store');

    const reader = upstream.body.getReader();
    req.on('close', () => {
      try { reader.cancel(); } catch {}
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({ error: 'STREAM_PROXY_ERROR', message: err.message });
    } else {
      res.end();
    }
  }
}
