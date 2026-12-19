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
  constructor(status, message) {
    super(message || `HTTP ${status}`);
    this.status = status;
  }
}

export async function fetchJson(url, opts = {}) {
  const res = await fetchWithTimeout(url, { ...opts, headers: { Accept: 'application/json', ...(opts.headers || {}) } });
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

export async function fetchText(url, opts = {}) {
  const res = await fetchWithTimeout(url, opts);
  if (!res.ok) throw new HttpError(res.status);
  return res.text();
}
