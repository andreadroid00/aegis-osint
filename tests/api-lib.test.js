import { describe, it, expect, beforeEach, vi } from 'vitest';
import { canCall, onFailure, onSuccess, cooldownMs, isRetryable, guarded, resetBreakers, breakerState, BACKOFF } from '../api/_lib/backoff.js';
import { HttpError } from '../api/_lib/http.js';
import { takeToken, resetBuckets } from '../api/_lib/rateLimit.js';
import { createCache } from '../api/_lib/cache.js';
import { quantizeCenter, distNmForZoom, gridStepForZoom, sectorKey, zoomBucket } from '../api/_lib/airGrid.js';
import { collectFeeds } from '../api/_lib/newsService.js';
import { isSameOrigin } from '../api/_lib/respond.js';
import { logEvent } from '../api/_lib/log.js';
import { checkEdge, packageProblem, importsOf } from '../scripts/check-edge.mjs';
import { NEWS_RATE } from '../api/news.js';

describe('backoff (per-provider circuit breaker)', () => {
  beforeEach(resetBreakers);
  it('only 429, 5xx, timeouts and network errors count', () => {
    expect(isRetryable(new HttpError(429))).toBe(true);
    expect(isRetryable(new HttpError(503))).toBe(true);
    expect(isRetryable(new HttpError(404))).toBe(false);
    expect(isRetryable(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe(true);
  });
  it('cooldown grows exponentially and is capped', () => {
    const e = new HttpError(500);
    expect([1, 2, 3].map((n) => cooldownMs(n, e))).toEqual([BACKOFF.baseMs, BACKOFF.baseMs * 2, BACKOFF.baseMs * 4]);
    expect(cooldownMs(30, e)).toBe(BACKOFF.maxMs);
    expect(cooldownMs(1, new HttpError(429))).toBe(BACKOFF.rateLimitedMs);
    expect(cooldownMs(1, new HttpError(429, '', 12))).toBe(12_000); // Retry-After wins
  });
  it('a provider in cooldown is skipped, success resets it', () => {
    const t = 1_000_000;
    onFailure('p', new HttpError(502), t);
    expect(canCall('p', t + 1000)).toBe(false);
    expect(canCall('p', t + BACKOFF.baseMs + 1)).toBe(true);
    onFailure('p', new HttpError(502), t);
    expect(breakerState('p').fails).toBe(2);
    onSuccess('p');
    expect(breakerState('p').fails).toBe(0);
    onFailure('q', new HttpError(404), t);
    expect(canCall('q', t)).toBe(true);
  });
  it('guarded() does not call an open provider and logs failures as data', async () => {
    const log = vi.fn();
    const fn = vi.fn().mockRejectedValue(new HttpError(503));
    await expect(guarded('g', fn, log)).rejects.toThrow();
    await expect(guarded('g', fn, log)).rejects.toThrow('BREAKER_OPEN');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][1]).toMatchObject({ provider: 'g', status: 503 });
  });
});

describe('rate limits', () => {
  beforeEach(resetBuckets);
  it('token bucket: burst then refill', () => {
    const t = 0;
    for (let i = 0; i < 6; i++) expect(takeToken('k', { capacity: 6, refillPerSec: 1 / 20 }, t).allowed).toBe(true);
    const r = takeToken('k', { capacity: 6, refillPerSec: 1 / 20 }, t);
    expect(r.allowed).toBe(false);
    expect(r.retryAfter).toBe(20);
    expect(takeToken('k', { capacity: 6, refillPerSec: 1 / 20 }, 20_000).allowed).toBe(true);
  });
  it('news limit is documented values (20 burst, 1 per 3 s)', () => {
    expect(NEWS_RATE).toEqual({ capacity: 20, refillPerSec: 1 / 3 });
  });
});

describe('memory cache', () => {
  it('honours TTL, keeps a stale copy and stays bounded', () => {
    const c = createCache(2);
    c.set('a', 1);
    expect(c.get('a', 1000)).toBe(1);
    expect(c.get('a', -1)).toBeUndefined();
    expect(c.getStale('a')).toBe(1);
    c.set('b', 2);
    c.set('c', 3);
    expect(c.size()).toBe(2);
    expect(c.getStale('a')).toBeUndefined();
  });
});

describe('ADS-B grid', () => {
  it('step and radius grow together by zoom bucket', () => {
    expect([3, 5, 7, 9.5].map(gridStepForZoom)).toEqual([1, 0.5, 0.25, 0.1]);
    expect([3, 5, 7, 9.5].map(distNmForZoom)).toEqual([250, 200, 120, 75]);
    expect(quantizeCenter(38.51, 14.49, 7.9).zoomBucket).toBe(8);
  });
  it('the bucket sent by the client maps to the same server key as the exact zoom', () => {
    for (const z of [3.3, 5.1, 6.4, 7.7, 8.4, 9.9, 12]) {
      const q = quantizeCenter(47.3, 9.1, z);
      expect(sectorKey(q.lat, q.lon, zoomBucket(z))).toBe(sectorKey(47.3, 9.1, z));
    }
  });
  it('quantisation never moves the query centre by more than 20 % of its radius', () => {
    for (const z of [4, 6, 8, 10]) {
      const halfDiagNm = (gridStepForZoom(z) * Math.SQRT2 * 60) / 2;
      expect(halfDiagNm / distNmForZoom(z)).toBeLessThan(0.2);
    }
  });
  it('simulated pan/zoom traffic: distinct keys (≈ upstream calls) drop vs a 0.1° grid', () => {
    let s = 3;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const reqs = Array.from({ length: 100 }, () => ({ lat: 47 + r() * 2, lon: 8 + r() * 3, z: 6.6 + r() * 1.8 }));
    const ours = new Set(reqs.map((q) => sectorKey(q.lat, q.lon, q.z))).size;
    const fine = new Set(reqs.map((q) => `${(Math.round(q.lat * 10) / 10).toFixed(1)}_${(Math.round(q.lon * 10) / 10).toFixed(1)}`)).size;
    expect(ours).toBeLessThan(fine);
  });
});

describe('news deadline', () => {
  it('answers by the deadline with the feeds that are in', async () => {
    const feeds = [{ name: 'fast' }, { name: 'slow' }];
    const load = (f) => (f.name === 'fast' ? Promise.resolve([{ id: 1 }]) : new Promise((res) => setTimeout(() => res([{ id: 2 }]), 400)));
    const t0 = Date.now();
    const r = await collectFeeds(feeds, load, 60);
    expect(Date.now() - t0).toBeLessThan(300);
    expect(r.fresh).toBe(1);
    expect(r.late).toBe(1);
    expect(r.items).toEqual([{ id: 1 }]);
  });
});

describe('respond / log', () => {
  it('same-origin check', () => {
    const req = (o) => new Request('https://aegis.test/api/x', { headers: o ? { origin: o } : {} });
    expect(isSameOrigin(req())).toBe(true);
    expect(isSameOrigin(req('https://aegis.test'))).toBe(true);
    expect(isSameOrigin(req('https://evil.test'))).toBe(false);
  });
  it('structured log: one JSON line', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logEvent('upstream_error', { endpoint: 'news', provider: 'x' }, 'warn');
    const line = JSON.parse(spy.mock.calls[0][0]);
    expect(line).toMatchObject({ level: 'warn', event: 'upstream_error', endpoint: 'news', provider: 'x' });
    spy.mockRestore();
  });
});

describe('check:edge', () => {
  it('parses imports', () => {
    expect(importsOf("import a from './a.js';\nexport { b } from \"../b.js\";\nconst c = await import('pkg');\n// import x from 'no'")).toEqual(['./a.js', '../b.js', 'pkg']);
  });
  it('flags h3-js (Node fs/path) and passes the current api/', () => {
    const root = new URL('..', import.meta.url).pathname;
    expect(packageProblem(root, 'h3-js')).toMatch(/Node module/);
    const { edge, problems } = checkEdge(root);
    expect(edge.length).toBeGreaterThan(5);
    expect(problems).toEqual([]);
  });
});
