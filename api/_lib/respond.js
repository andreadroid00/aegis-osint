// Uniform JSON envelope: { ok, data, source, ts, error? }. No CORS headers: same-origin only.
const BASE = { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' };

export function ok(data, { source = 'AEGIS', cache = 's-maxage=60, stale-while-revalidate=300', status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify({ ok: true, data, source, ts: Date.now() }), {
    status,
    headers: { ...BASE, 'Cache-Control': cache, ...headers }
  });
}

export function fail(status, error, message = '', { cache = 'no-store', headers = {} } = {}) {
  return new Response(JSON.stringify({ ok: false, data: null, source: 'AEGIS', ts: Date.now(), error, message }), {
    status,
    headers: { ...BASE, 'Cache-Control': cache, ...headers }
  });
}

/** Reject cross-origin browser requests (defence in depth on top of "no CORS headers"). */
export function isSameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
