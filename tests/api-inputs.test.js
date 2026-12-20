// Hostile-input pass over every public endpoint: handlers must answer with the JSON envelope, never throw,
// never reflect the input back, never reach a real upstream (fetch is stubbed to fail).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetBreakers } from '../api/_lib/backoff.js';
import { resetBuckets } from '../api/_lib/rateLimit.js';

const handlers = {};
for (const n of ['airspace', 'cables', 'cam', 'conflicts', 'intel-ai', 'news', 'outages', 'satellites', 'ships', 'spaceweather'])
  handlers[n] = (await import(`../api/${n}.js`)).default;
handlers.data = (await import('../api/data/[name].js')).default;

const EVIL = '<img src=x onerror=alert(1)>';
const OK_STATUS = [200, 400, 403, 404, 405, 413, 429, 502, 503];
const call = (name, path, init) => handlers[name](new Request(`https://aegis.test${path}`, init));

beforeEach(() => {
  resetBreakers();
  resetBuckets();
  delete process.env.GEMINI_API_KEY;
  delete process.env.WINDY_API_KEY;
  vi.stubGlobal('fetch', () => Promise.reject(new Error('network blocked in tests')));
});
afterEach(() => vi.unstubAllGlobals());

const GETS = [
  ['airspace', `/api/airspace?lat=${encodeURIComponent(EVIL)}&lon=NaN&zoom=Infinity`],
  ['airspace', '/api/airspace?lat=1e309&lon=-1e309&zoom=-5'],
  ['airspace', `/api/airspace?hex=${encodeURIComponent(EVIL)}`],
  ['airspace', '/api/airspace?hex='],
  ['cables', '/api/cables'],
  ['cam', `/api/cam?lat=${encodeURIComponent(EVIL)}&lon=999&radius=-1`],
  ['conflicts', '/api/conflicts'],
  ['intel-ai', `/api/intel-ai?mode=${encodeURIComponent(EVIL)}`],
  ['news', `/api/news?category=${encodeURIComponent(EVIL)}`],
  ['outages', '/api/outages'],
  ['satellites', '/api/satellites'],
  ['ships', `/api/ships?mmsi=${encodeURIComponent(EVIL)}`],
  ['spaceweather', '/api/spaceweather'],
  ['data', `/api/data/${encodeURIComponent('../../etc/passwd')}`],
  ['data', `/api/data/${encodeURIComponent(EVIL)}`]
];

describe('endpoints under hostile input', () => {
  for (const [name, path] of GETS) {
    it(`${path.slice(0, 60)}`, async () => {
      const res = await call(name, path);
      expect(OK_STATUS).toContain(res.status);
      const text = await res.text();
      expect(text).not.toContain('<img');
      expect(res.headers.get('access-control-allow-origin')).toBeNull();
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      if (name !== 'data' || res.status !== 200) expect(JSON.parse(text)).toHaveProperty('ok');
    });
  }

  it('cross-origin browser calls are refused where the endpoint is origin-checked', async () => {
    for (const n of ['intel-ai', 'outages', 'spaceweather']) expect((await call(n, `/api/${n}`, { headers: { origin: 'https://evil.test' } })).status).toBe(403);
  });
});

describe('intel-ai body validation', () => {
  const post = (body) => call('intel-ai', '/api/intel-ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  beforeEach(() => (process.env.GEMINI_API_KEY = 'test-key-not-real'));

  it('malformed JSON, oversize payloads and empty questions never reach the model', async () => {
    expect((await post('{not json')).status).toBe(400);
    expect((await post(JSON.stringify({ mode: 'ask', question: 'x'.repeat(7000) }))).status).toBe(413);
    expect((await post(JSON.stringify({ mode: 'ask', question: ' ' }))).status).toBe(400);
    expect((await post(JSON.stringify({ mode: 'area', areaContext: { lat: 'x' } }))).status).toBe(400);
  });
  it('rate limit answers 429 with Retry-After after the burst', async () => {
    const q = () => post(JSON.stringify({ mode: 'ask', question: 'che succede nel Mar Rosso?' }));
    let last;
    for (let i = 0; i < 8; i++) last = await q();
    expect(last.status).toBe(429);
    expect(Number(last.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});
