export const UA = 'AEGIS-OSINT/5.0 (open-source situational awareness; +https://aegis-osint-taupe.vercel.app)';

export async function fetchWithTimeout(url, { timeout = 5000, headers = {}, method = 'GET', body } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { method, body, signal: ctrl.signal, headers: { 'User-Agent': UA, ...headers } });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export class HttpError extends Error {
  constructor(status, message, retryAfter = null) {
    super(message || `HTTP ${status}`);
    this.status = status;
    this.retryAfter = retryAfter; // seconds, from the Retry-After header (429/503)
  }
}

// Missing or non-numeric header → null (Number(null) would be 0, i.e. "retry now"). HTTP-dates are ignored.
const retryAfterOf = (res) => {
  const h = res.headers?.get?.('retry-after');
  if (h == null || String(h).trim() === '') return null;
  const v = Number(h);
  return Number.isFinite(v) && v >= 0 ? v : null;
};

export async function fetchJson(url, opts = {}) {
  const res = await fetchWithTimeout(url, { ...opts, headers: { Accept: 'application/json', ...(opts.headers || {}) } });
  if (!res.ok) throw new HttpError(res.status, undefined, retryAfterOf(res));
  return res.json();
}

export async function fetchText(url, opts = {}) {
  const res = await fetchWithTimeout(url, opts);
  if (!res.ok) throw new HttpError(res.status, undefined, retryAfterOf(res));
  return res.text();
}
