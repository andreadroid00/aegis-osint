import { describe, it, expect } from 'vitest';
import {
  stampToMs,
  msToStamp,
  parseIndex,
  snapshotAt,
  timelineRange,
  posToTime,
  firmsFromSnapshot,
  gpsFromSnapshot,
  quakesAt,
  tensionAt,
  formatInstant,
  HOUR
} from '../src/lib/timeline.js';

describe('timeline lib', () => {
  it('stamps round-trip and reject garbage', () => {
    const ms = Date.UTC(2026, 11, 20, 14);
    expect(stampToMs('2026122014')).toBe(ms);
    expect(msToStamp(ms)).toBe('2026122014');
    expect(stampToMs('20261220')).toBeNaN();
    expect(stampToMs('<img>')).toBeNaN();
  });
  it('parses and sorts the index, dropping invalid stamps', () => {
    const i = parseIndex({ firms: ['2026122014', 'x', '2026122002'], gpsjam: null });
    expect(i.firms).toEqual([stampToMs('2026122002'), stampToMs('2026122014')]);
    expect(i.gpsjam).toEqual([]);
  });
  it('picks the latest snapshot not after t (never the future)', () => {
    const s = [10, 20, 30];
    expect(snapshotAt(s, 25)).toBe(20);
    expect(snapshotAt(s, 30)).toBe(30);
    expect(snapshotAt(s, 9)).toBeNull();
  });
  it('range covers 72 h and the last slider position is LIVE', () => {
    const now = Date.UTC(2026, 11, 20, 14, 30);
    const r = timelineRange(now);
    expect(now - r.min).toBeGreaterThanOrEqual(72 * HOUR);
    expect(now - r.min).toBeLessThan(73 * HOUR);
    expect(posToTime(1, r)).toBeNull();
    expect(posToTime(0, r)).toBe(r.min);
    expect(posToTime(0.5, r) % HOUR).toBe(0);
  });
  it('builds FIRMS features with the properties the layer and fusion read', () => {
    const fc = firmsFromSnapshot({
      t: '2026-12-20T14:00:00Z',
      pts: [
        [10, 20, 120],
        [11, 21, 40],
        [12, 22, 5],
        ['x', 1, 1]
      ]
    });
    expect(fc.features).toHaveLength(3);
    expect(fc.features.map((f) => f.properties.sev)).toEqual(['extreme', 'high', 'mod']);
    expect(fc.features[0].properties).toMatchObject({ date: '2026-12-20', time: '1400' });
  });
  it('builds GPS features, skipping cells it cannot place', () => {
    const centre = (h) => {
      if (h === 'bad') throw new Error('no');
      return [40, 15];
    };
    const fc = gpsFromSnapshot(
      {
        t: 't',
        date: '2026-12-20',
        cells: [
          ['a', 40],
          ['b', 4],
          ['bad', 50],
          [5, 1]
        ]
      },
      centre
    );
    expect(fc.features.map((f) => [f.properties.hex, f.properties.level])).toEqual([
      ['a', 'high'],
      ['b', 'medium']
    ]);
    expect(fc.features[0].geometry.coordinates).toEqual([15, 40]);
  });
  it('quakes: only events that already happened', () => {
    const fc = { type: 'FeatureCollection', features: [{ properties: { time: 100 } }, { properties: { time: 300 } }] };
    expect(quakesAt(fc, 200).features).toHaveLength(1);
  });
  it('tension sample must be recent enough, otherwise unknown', () => {
    const h = [
      { t: 0, score: 10 },
      { t: 5 * HOUR, score: 30 }
    ];
    expect(tensionAt(h, 6 * HOUR).score).toBe(30);
    expect(tensionAt(h, 20 * HOUR)).toBeNull();
    expect(tensionAt(h, -1)).toBeNull();
  });
  it('formats an instant in UTC', () => {
    expect(formatInstant(Date.UTC(2026, 0, 5, 9, 7))).toBe('05/01 09:07Z');
  });
});
