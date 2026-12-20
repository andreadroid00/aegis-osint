import { describe, it, expect, vi, afterEach } from 'vitest';
import { isMilShip, decodeShipInfo, shipNavStatus, validCourse } from '../src/lib/ais.js';
import { formatRelativeTime, utcClock, hhmm, fmtCoord } from '../src/lib/format.js';
import { sparkline } from '../src/lib/spark.js';
import { formatAiMarkdown } from '../src/lib/markdown.js';
import { fetchWithTimeout, fetchJson, fetchText, HttpError, UA } from '../api/_lib/http.js';
import { ok, fail, isSameOrigin, clampNum } from '../api/_lib/respond.js';
import { resolveDataName, fetchDataFile } from '../api/_lib/dataBranch.js';
import { parseTleText, selectTargets, SAT_TARGETS } from '../api/_lib/satTargets.js';

afterEach(() => vi.unstubAllGlobals());

describe('ais', () => {
  it('flags military and SAR vessels, nothing else', () => {
    expect(isMilShip(35)).toBe(true);
    expect(isMilShip('55')).toBe(true);
    expect(isMilShip(70, 'sar')).toBe(true);
    expect(isMilShip(70)).toBe(false);
    expect(isMilShip(undefined)).toBe(false);
  });
  it('decodes every AIS type band', () => {
    const label = (c, k) => decodeShipInfo(c, k).label;
    expect([label(0, 'sar'), label(0, 'aton'), label(0, 'base')]).toEqual(['SEARCH & RESCUE', 'NAV AID / BUOY', 'BASE STATION']);
    expect([35, 51, 55, 85, 72, 64, 45, 30, 36, 37, 32, 55, 95].map((c) => label(c))).toEqual([
      'MILITARY OPS',
      'SEARCH & RESCUE',
      'LAW ENFORCEMENT',
      'TANKER',
      'CARGO',
      'PASSENGER',
      'HIGH SPEED CRAFT',
      'FISHING',
      'SAILING',
      'PLEASURE / YACHT',
      'TUG / SERVICE',
      'LAW ENFORCEMENT',
      'OTHER (95)'
    ]);
    expect(label(12)).toBe('TYPE 12');
    expect(label(null)).toBe('UNKNOWN / UNSPECIFIED');
    expect(decodeShipInfo(35).mil).toBe(true);
    expect(decodeShipInfo(70).mil).toBe(false);
  });
  it('navigation status from speed over ground', () => {
    expect([null, 'x', 102.3, 0.2, 3, 10, 20].map(shipNavStatus)).toEqual([
      'UNKNOWN',
      'UNKNOWN',
      'UNKNOWN',
      'AT ANCHOR / MOORED',
      'SLOW MANEUVER',
      'UNDERWAY / CRUISE',
      'HIGH SPEED TRANSIT'
    ]);
  });
  it('course 360+ and junk are "not available"', () => {
    expect([validCourse(90), validCourse(0), validCourse(360), validCourse(511), validCourse(null), validCourse('x')]).toEqual([90, 0, null, null, null, null]);
  });
});

describe('format', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0);
  it('relative time buckets', () => {
    expect(formatRelativeTime(0, now)).toBe('LIVE');
    expect(formatRelativeTime(now - 20_000, now)).toBe('ORA');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5m fa');
    expect(formatRelativeTime(now - 3 * 3600_000, now)).toBe('3h fa');
    expect(formatRelativeTime(now - 30 * 3600_000, now)).toBe('06:00 UTC');
    expect(formatRelativeTime(now + 60_000, now)).toBe('ORA'); // clock skew never goes negative
  });
  it('clock and coordinates', () => {
    expect(utcClock(new Date(now))).toBe('12:00:00 Z');
    expect(hhmm(now)).toBe('12:00Z');
    expect(fmtCoord(-33.8688, 151.2093)).toBe('33.8688° S, 151.2093° E');
    expect(fmtCoord(38.5, -14.25)).toBe('38.5000° N, 14.2500° W');
  });
});

describe('sparkline', () => {
  it('needs two finite points', () => {
    expect(sparkline([])).toBe('');
    expect(sparkline([1])).toBe('');
    expect(sparkline([1, NaN, undefined])).toBe('');
  });
  it('draws a polyline and keeps only vetted colours', () => {
    const svg = sparkline([1, 5, 3]);
    expect(svg).toContain('<polyline');
    expect(svg).toContain('var(--accent)');
    expect(sparkline([1, 2], { color: '#ff0000' })).toContain('#ff0000');
    expect(sparkline([1, 2], { color: '"><script>alert(1)</script>' })).not.toContain('script');
  });
  it('a flat series does not divide by zero', () => {
    expect(sparkline([4, 4, 4])).not.toMatch(/NaN|Infinity/);
  });
});

describe('markdown', () => {
  it('escapes before formatting: model output cannot inject markup', () => {
    const out = formatAiMarkdown('### Titolo\n- uno\n**forte** <img src=x onerror=alert(1)>');
    expect(out).toContain('<div class="ai-h3">Titolo</div>');
    expect(out).toContain('• uno');
    expect(out).toContain('<b>forte</b>');
    expect(out).not.toContain('<img');
    expect(out).toContain('&lt;img');
  });
});

describe('http helpers', () => {
  const res = (status, body, headers = {}) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => body,
    text: async () => String(body)
  });
  it('sends an identifying User-Agent and aborts on timeout', async () => {
    let seen;
    vi.stubGlobal('fetch', (url, init) => {
      seen = init;
      return new Promise((_r, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    });
    await expect(fetchWithTimeout('https://x.test', { timeout: 20 })).rejects.toMatchObject({ name: 'AbortError' });
    expect(seen.headers['User-Agent']).toBe(UA);
  });
  it('fetchJson / fetchText return bodies and throw HttpError with Retry-After', async () => {
    vi.stubGlobal('fetch', async (url) => (url.includes('ok') ? res(200, { a: 1 }) : url.includes('limited') ? res(429, '', { 'retry-after': '12' }) : res(503, '')));
    expect(await fetchJson('https://x.test/ok')).toEqual({ a: 1 });
    expect(await fetchText('https://x.test/ok')).toBe('[object Object]');
    await expect(fetchJson('https://x.test/limited')).rejects.toMatchObject({ status: 429, retryAfter: 12 });
    await expect(fetchText('https://x.test/down')).rejects.toBeInstanceOf(HttpError);
    await expect(fetchText('https://x.test/down')).rejects.toMatchObject({ status: 503 });
    // BACKLOG BL-001: a missing Retry-After header currently yields 0 instead of null; the breaker ignores 0, so it is harmless
    await expect(fetchText('https://x.test/down')).rejects.toMatchObject({ retryAfter: null }); // BL-001: missing header → null, not 0;
  });
});

describe('respond', () => {
  it('envelope and headers', async () => {
    const r = ok({ x: 1 }, { source: 'T', cache: 's-maxage=5' });
    expect(r.headers.get('cache-control')).toBe('s-maxage=5');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    expect(await r.json()).toMatchObject({ ok: true, data: { x: 1 }, source: 'T' });
    const f = fail(429, 'RATE', 'msg', { headers: { 'Retry-After': '9' } });
    expect(f.status).toBe(429);
    expect(f.headers.get('cache-control')).toBe('no-store');
    expect(f.headers.get('retry-after')).toBe('9');
    expect(await f.json()).toMatchObject({ ok: false, data: null, error: 'RATE', message: 'msg' });
  });
  it('same-origin check rejects malformed origins', () => {
    expect(isSameOrigin(new Request('https://a.test/x', { headers: { origin: 'null' } }))).toBe(false);
  });
  it('clampNum', () => {
    expect([clampNum('5', 0, 10, 1), clampNum('50', 0, 10, 1), clampNum('-5', 0, 10, 1), clampNum('x', 0, 10, 1), clampNum(undefined, 0, 10, 3)]).toEqual([5, 10, 0, 1, 3]);
  });
});

describe('data branch', () => {
  it('serves only whitelisted names (no path traversal)', () => {
    expect(resolveDataName('FIRMS')).toBe('firms.geojson');
    expect(resolveDataName('tle')).toBe('tle.txt');
    expect(resolveDataName('hist_index')).toBe('hist_index.json');
    expect(resolveDataName('hist_firms_2026122014')).toBe('hist_firms_2026122014.json');
    for (const bad of ['../secrets', 'hist_firms_x', 'hist_firms_2026122014/../a', 'hist_other_2026122014', '', null, 'package']) expect(resolveDataName(bad)).toBeNull();
  });
  it('404 is "not generated yet", other statuses are provider errors', async () => {
    vi.stubGlobal('fetch', async (url) =>
      url.endsWith('firms.geojson')
        ? { ok: false, status: 404, headers: new Headers() }
        : url.endsWith('tle.txt')
          ? { ok: false, status: 500, headers: new Headers() }
          : { ok: true, status: 200, headers: new Headers(), text: async () => '{}' }
    );
    await expect(fetchDataFile('firms.geojson')).rejects.toThrow('DATA_404');
    await expect(fetchDataFile('tle.txt')).rejects.toBeInstanceOf(HttpError);
    expect(await fetchDataFile('meta.json')).toEqual({ text: '{}', contentType: 'application/json' });
  });
});

describe('satellite targets', () => {
  const tle = (name) => `${name}\n1 25544U 98067A   26353.93958333  .00016717  00000-0  30125-3 0  9990\n2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350  1001`;
  it('parses 3-line TLE blocks and ignores junk', () => {
    const p = parseTleText(`junk\n${tle('iss (zarya)')}\n\n${tle('OTHER')}\r\n`);
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ id: 25544, tleName: 'ISS (ZARYA)' });
    expect(parseTleText(null)).toEqual([]);
  });
  it('matches by NORAD id AND name sanity check (no fictitious elements)', () => {
    expect(selectTargets(parseTleText(tle('ISS (ZARYA)'))).map((t) => t.id)).toEqual([25544]);
    expect(selectTargets(parseTleText(tle('SOMETHING ELSE')))).toEqual([]);
    expect(new Set(SAT_TARGETS.map((t) => t.id)).size).toBe(SAT_TARGETS.length);
  });
});

import { ageLabel, staleText } from '../src/lib/format.js';
describe('ageLabel / staleText (BL-002)', () => {
  it('formats ages by unit', () => {
    expect(ageLabel(40_000)).toBe('40 S');
    expect(ageLabel(12 * 60_000)).toBe('12 MIN');
    expect(ageLabel(3 * 3600_000)).toBe('3 H');
    expect(ageLabel(5 * 86400_000)).toBe('5 G');
    expect(ageLabel(-1)).toBeNull();
    expect(ageLabel(NaN)).toBeNull();
  });
  it('stale status carries the age of the last good data', () => {
    const now = 1_000_000_000;
    expect(staleText(now - 7 * 60_000, 'Failed to fetch', now)).toBe('DATI VECCHI · 7 MIN FA · Failed to fetch');
    expect(staleText(0, 'x', now)).toBe('DATI VECCHI · x');
  });
});
