import { describe, it, expect } from 'vitest';
import { encodeView, decodeView, viewUrl, viewFromLocation } from '../src/lib/urlState.js';

const NOW = Date.UTC(2026, 11, 20, 12);
const base = { center: [14.51234, 38.5], zoom: 6.456, bearing: 10, pitch: 20, layers: ['firms', 'aircraft'], globe: true };

describe('shareable view', () => {
  it('round-trips the view, rounding coordinates', () => {
    const v = decodeView(encodeView({ ...base, target: { id: 'abc123', coords: [12.5, 41.9] }, t: NOW - 3600_000 }), { now: NOW });
    expect(v).toMatchObject({
      center: [14.5123, 38.5],
      zoom: 6.46,
      bearing: 10,
      pitch: 20,
      globe: true,
      layers: ['firms', 'aircraft'],
      target: { id: 'abc123', coords: [12.5, 41.9] },
      t: NOW - 3600_000
    });
  });
  it('is URL-safe', () => {
    expect(encodeView(base)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it('rejects garbage without throwing', () => {
    for (const bad of [null, '', 'not base64!', '%%%', 'e30', btoa('[]'), 'x'.repeat(2500)]) expect(decodeView(bad)).toBeNull();
  });
  it('clamps out-of-range numbers and drops bad ids', () => {
    const raw = btoa(JSON.stringify({ c: [999, 99, 80, 9999, 400], l: ['ok', '<script>', 'A B', 5, 'x'.repeat(40)], s: { i: '<img onerror=1>', c: [1, 2] } }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const v = decodeView(raw);
    expect(v.center).toEqual([180, 85]);
    expect(v.zoom).toBe(22);
    expect(v.bearing).toBe(360);
    expect(v.pitch).toBe(85);
    expect(v.layers).toEqual(['ok']);
    expect(v.target).toBeNull();
  });
  it('ignores a timeline instant outside the 72 h window or in the future', () => {
    expect(decodeView(encodeView({ ...base, t: NOW - 100 * 3600_000 }), { now: NOW }).t).toBeNull();
    expect(decodeView(encodeView({ ...base, t: NOW + 3600_000 }), { now: NOW }).t).toBeNull();
  });
  it('builds a link that reads back and drops the hash and nointro', () => {
    const url = viewUrl({ href: 'https://aegis.test/app/?nointro&debug=1#c=1,2,3' }, base);
    expect(url).not.toContain('#');
    expect(url).not.toContain('nointro');
    expect(url).toContain('debug=1');
    const u = new URL(url);
    expect(viewFromLocation({ search: u.search }).center[0]).toBe(14.5123);
  });
});
