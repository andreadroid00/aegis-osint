import { fetchWithTimeout, HttpError } from './http.js';

const REPO = (typeof process !== 'undefined' && process.env?.DATA_REPO) || 'andreadroid00/aegis-osint';
const BRANCH = 'data';

// Public name -> file in the orphan `data` branch. Only these are served.
export function resolveDataName(name) {
  const n = String(name || '').toLowerCase();
  if (n === 'firms') return 'firms.geojson';
  if (n === 'gpsjam') return 'gpsjam.geojson';
  if (n === 'tle') return 'tle.txt';
  if (n === 'meta') return 'meta.json';
  if (n === 'hist_index') return 'hist_index.json';
  if (/^hist_(firms|gpsjam)_\d{10}$/.test(n)) return `${n}.json`;
  return null;
}

export async function fetchDataFile(file) {
  const res = await fetchWithTimeout(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/${file}`, { timeout: 8000 });
  // 404 = dataset not generated yet (not the provider's fault, no backoff); other statuses count
  if (!res.ok) throw res.status === 404 ? new Error('DATA_404') : new HttpError(res.status, `DATA_${res.status}`);
  return { text: await res.text(), contentType: file.endsWith('.json') || file.endsWith('.geojson') ? 'application/json' : 'text/plain' };
}
