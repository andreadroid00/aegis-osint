import { describe, it, expect } from 'vitest';
import { pointInRing, pointInAoi, normalizeAoi, evaluateAoi, DEFAULT_CONDITIONS } from '../src/lib/aoi.js';

const square = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10]
];
const mk = (shape, conditions = DEFAULT_CONDITIONS) => normalizeAoi({ id: 'a', name: 'A', shape, conditions });

describe('geometry', () => {
  it('ray casting', () => {
    expect(pointInRing(5, 5, square)).toBe(true);
    expect(pointInRing(15, 5, square)).toBe(false);
    expect(pointInRing(-1, 5, square)).toBe(false);
  });
  it('circle by great-circle distance', () => {
    const a = mk({ type: 'circle', lon: 12, lat: 42, radiusKm: 100 });
    expect(pointInAoi(a, 12.5, 42.2)).toBe(true);
    expect(pointInAoi(a, 15, 42)).toBe(false);
  });
});

describe('normalizeAoi', () => {
  it('rejects garbage and clamps values', () => {
    expect(normalizeAoi(null)).toBeNull();
    expect(normalizeAoi({ shape: { type: 'circle', lon: 'x', lat: 1, radiusKm: 5 } })).toBeNull();
    expect(
      normalizeAoi({
        shape: {
          type: 'polygon',
          ring: [
            [0, 0],
            [1, 1]
          ]
        }
      })
    ).toBeNull();
    const a = normalizeAoi({ shape: { type: 'circle', lon: 500, lat: 1, radiusKm: 99999 }, name: 'x'.repeat(100) });
    expect(a.shape).toMatchObject({ lon: 180, radiusKm: 3000 });
    expect(a.name).toHaveLength(40);
    expect(a.conditions.quake.mag).toBe(5);
  });
});

describe('evaluateAoi', () => {
  const data = {
    fusion: [
      { id: 'f1', lon: 5, lat: 5, score: 61, place: 'X', severity: 'ALTA', groups: 3 },
      { id: 'f2', lon: 50, lat: 5, score: 80, place: 'Y', severity: 'CRITICA', groups: 4 }
    ],
    aircraft: [
      { id: 'h1', lon: 4, lat: 4, callsign: 'RCH1', type: 'C17', mil: true, emergency: false },
      { id: 'h2', lon: 6, lat: 6, callsign: 'AB1', type: 'A320', mil: false, emergency: true, squawk: '7700' }
    ],
    firms: [
      { geometry: { coordinates: [3, 3] }, properties: { frp: 80 } },
      { geometry: { coordinates: [3, 4] }, properties: { frp: 20 } }
    ],
    quakes: [
      { id: 'q1', geometry: { coordinates: [2, 2] }, properties: { mag: 5.4, place: 'Z' } },
      { id: 'q2', geometry: { coordinates: [2, 3] }, properties: { mag: 3 } }
    ]
  };
  const poly = { type: 'polygon', ring: square };

  it('defaults: fusion, squawk and quake>=5 only', () => {
    const keys = evaluateAoi(mk(poly), data).map((e) => e.key.split(':')[0]);
    expect(keys.sort()).toEqual(['fusion', 'quake', 'squawk']);
  });
  it('honours optional conditions and thresholds', () => {
    const a = mk(poly, { fusion: false, mil: true, squawk: false, firms: { on: true, frp: 50 }, quake: { on: false, mag: 5 } });
    const ev = evaluateAoi(a, data);
    expect(ev.map((e) => e.key.split(':')[0]).sort()).toEqual(['firms', 'mil']);
  });
  it('is silent when disabled or when nothing is inside', () => {
    const a = mk(poly);
    a.enabled = false;
    expect(evaluateAoi(a, data)).toEqual([]);
    expect(evaluateAoi(mk({ type: 'circle', lon: -100, lat: -50, radiusKm: 50 }), data)).toEqual([]);
  });
  it('keys are stable (so notifications can be de-duplicated)', () => {
    const a = mk(poly);
    expect(evaluateAoi(a, data).map((e) => e.key)).toEqual(evaluateAoi(a, data).map((e) => e.key));
  });
});
