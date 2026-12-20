import { describe, it, expect } from 'vitest';
import { html, raw, escapeHtml, safeUrl } from '../src/lib/escape.js';
import { haversineKm, destination, circleGeometry, splitLineAtAntimeridian, splitRingAtAntimeridian } from '../src/lib/geo.js';
import { formatAiMarkdown } from '../src/lib/markdown.js';
import { parseAircraft, interpolate } from '../src/lib/aircraft.js';
import { quantizeCenter } from '../api/_lib/airGrid.js';

describe('escape', () => {
  it('escapes html and attributes', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe('&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
  });
  it('html`` escapes interpolations but not nested html``/raw', () => {
    const evil = '<script>1</script>';
    expect(String(html`<b>${evil}</b>`)).toBe('<b>&lt;script&gt;1&lt;/script&gt;</b>');
    expect(String(html`<p>${html`<i>${evil}</i>`}${raw('<hr>')}</p>`)).toBe('<p><i>&lt;script&gt;1&lt;/script&gt;</i><hr></p>');
    expect(String(html`${[html`<a>`, '<'].map((x) => x)}`)).toBe('<a>&lt;');
  });
  it('safeUrl only allows http(s)', () => {
    expect(safeUrl('https://a.com/x?y=1')).toBe('https://a.com/x?y=1');
    expect(safeUrl('javascript:alert(1)')).toBe('');
    expect(safeUrl('data:text/html,<script>')).toBe('');
    expect(safeUrl('//evil.com')).toBe('');
    expect(safeUrl(null)).toBe('');
  });
  it('markdown cannot inject markup', () => {
    expect(formatAiMarkdown('### T\n- a <img src=x onerror=1>\n**b**')).toBe('<div class="ai-h3">T</div><br>• a &lt;img src=x onerror=1&gt;<br><b>b</b>');
  });
});

describe('geodesy', () => {
  it('haversine ~ known distance (Rome-Paris ≈ 1105 km)', () => {
    expect(haversineKm(41.9, 12.5, 48.85, 2.35)).toBeGreaterThan(1090);
    expect(haversineKm(41.9, 12.5, 48.85, 2.35)).toBeLessThan(1120);
  });
  it('destination round-trips distance', () => {
    const [lo, la] = destination(10, 45, 70, 300);
    expect(haversineKm(45, 10, la, lo)).toBeCloseTo(300, 0);
  });
  it('circle near the antimeridian is split into two valid polygons', () => {
    const g = circleGeometry(179.8, 0, 200);
    expect(g.type).toBe('MultiPolygon');
    for (const poly of g.coordinates) for (const [lo] of poly[0]) expect(Math.abs(lo)).toBeLessThanOrEqual(180.0001);
  });
  it('circle away from antimeridian is a single polygon, closed', () => {
    const g = circleGeometry(14.5, 38.5, 300);
    expect(g.type).toBe('Polygon');
    const r = g.coordinates[0];
    expect(r[0]).toEqual(r[r.length - 1]);
  });
  it('circle containing the pole covers the whole latitude cap without lon wrap artefacts', () => {
    const g = circleGeometry(0, 89, 500);
    const rings = g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map((p) => p[0]);
    const maxLat = Math.max(...rings.flat().map((p) => p[1]));
    expect(maxLat).toBe(90);
    for (const r of rings) for (const [lo] of r) expect(Math.abs(lo)).toBeLessThanOrEqual(180.0001);
  });
  it('splits a line crossing the antimeridian (both directions)', () => {
    const east = splitLineAtAntimeridian([
      [170, 0],
      [179, 10],
      [-179, 12],
      [-170, 20]
    ]);
    expect(east).toHaveLength(2);
    expect(east[0].at(-1)[0]).toBe(180);
    expect(east[1][0][0]).toBe(-180);
    const west = splitLineAtAntimeridian([
      [-170, 0],
      [-179, 10],
      [179, 12]
    ]);
    expect(west[0].at(-1)[0]).toBe(-180);
    expect(west[1][0][0]).toBe(180);
    expect(
      splitLineAtAntimeridian([
        [0, 0],
        [10, 10]
      ])
    ).toHaveLength(1);
  });
  it('splitRing leaves in-range rings untouched', () => {
    expect(
      splitRingAtAntimeridian([
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 0]
      ])
    ).toHaveLength(1);
  });
});

describe('aircraft', () => {
  it('parses and flags military / emergency', () => {
    const p = parseAircraft({ hex: 'ae1234', flight: 'RCH123 ', lat: 40, lon: 10, alt_baro: 31000, gs: 450, track: 90, squawk: '7700' });
    expect(p.mil).toBe(1);
    expect(p.callsign).toBe('RCH123');
    expect(p.squawk).toBe('7700');
    expect(parseAircraft({ lat: 'x', lon: 1 })).toBeNull();
  });
  it('interpolates eastward motion only for airborne', () => {
    const p = parseAircraft({ hex: 'a', lat: 0, lon: 0, alt_baro: 30000, gs: 360, track: 90 });
    const [lon, lat] = interpolate(p, 10);
    expect(lon).toBeGreaterThan(0.0166);
    expect(Math.abs(lat)).toBeLessThan(1e-6);
    expect(interpolate(parseAircraft({ hex: 'a', lat: 0, lon: 0, alt_baro: 'ground', gs: 360, track: 90 }), 10)).toEqual([0, 0]);
  });
});

describe('air grid', () => {
  it('nearby centres share a cache key', () => {
    const a = quantizeCenter(38.512, 14.49, 5);
    const b = quantizeCenter(38.63, 14.62, 5);
    expect(a).toEqual(b);
    expect(quantizeCenter(38.512, 14.49, 9).lat).toBe(38.5);
  });
});

import { minPathDistanceKm } from '../src/lib/geo.js';
describe('minPathDistanceKm', () => {
  it('catches a long straight segment that has no vertex nearby', () => {
    const line = {
      type: 'LineString',
      coordinates: [
        [0, 0],
        [20, 0]
      ]
    };
    expect(minPathDistanceKm(0.5, 10, line)).toBeLessThan(60); // ~55 km north of the midpoint
    expect(minPathDistanceKm(30, 10, line)).toBeGreaterThan(3000);
  });
  it('handles MultiLineString and unsupported geometry', () => {
    expect(
      minPathDistanceKm(0, 5, {
        type: 'MultiLineString',
        coordinates: [
          [
            [0, 10],
            [1, 10]
          ],
          [
            [4, 0],
            [6, 0]
          ]
        ]
      })
    ).toBeLessThan(13); // sampling tolerance is stepKm/2
    expect(minPathDistanceKm(0, 0, { type: 'Point', coordinates: [0, 0] })).toBe(Infinity);
  });
});
