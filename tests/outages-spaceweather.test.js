import { describe, it, expect } from 'vitest';
import { parseOutages, normaliseScore } from '../api/_lib/outages.js';
import { parseKp, parseFlare, parseAurora, kpScale, impactNote } from '../api/_lib/spaceweather.js';

const NOW = 1_800_000_000;
const ev = (code, score, from, until, datasource = 'bgp') => ({ entity: { code, name: code }, score, from, until, datasource });

describe('IODA parsing', () => {
  it('log-normalises scores to 0..1', () => {
    expect(normaliseScore(0)).toBe(0);
    expect(normaliseScore(1e3)).toBeCloseTo(0.5);
    expect(normaliseScore(1e9)).toBe(1);
  });
  it('keeps only ongoing events, merges sources per country, drops unknown codes', () => {
    const out = parseOutages(
      [ev('IT', 1e4, NOW - 7200, NOW), ev('IT', 1e5, NOW - 3600, NOW, 'ping-slash24'), ev('FR', 1e5, NOW - 9000, NOW - 5000), ev('ZZ', 1e5, NOW - 100, NOW)],
      NOW
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ code: 'IT', score: 1e5, sources: ['bgp', 'ping-slash24'] });
    expect(out[0].since).toBe((NOW - 7200) * 1000);
    expect(out[0].lat).toBeGreaterThan(30);
  });
  it('sorts by severity', () => {
    const out = parseOutages([ev('IT', 1e3, NOW - 10, NOW), ev('DE', 1e5, NOW - 10, NOW)], NOW);
    expect(out.map((o) => o.code)).toEqual(['DE', 'IT']);
  });
});

describe('NOAA SWPC parsing', () => {
  it('parses Kp series and maps to the G scale', () => {
    const k = parseKp([
      { time_tag: '2026-12-19T00:00:00', Kp: 2.33 },
      { time_tag: '2026-12-19T03:00:00', Kp: 5.67 },
      { time_tag: 'x', Kp: 'n/a' }
    ]);
    expect(k.current).toBe(5.67);
    expect(k.series).toHaveLength(2);
    expect([0, 4.9, 5, 6, 7, 8, 9].map(kpScale)).toEqual([0, 0, 1, 2, 3, 4, 5]);
  });
  it('parses the latest flare and handles empty input', () => {
    expect(parseFlare([{ current_class: 'M1.2', max_class: 'M2.0', max_time: '2026-12-19T10:00:00Z' }])).toMatchObject({ current: 'M1.2', max: 'M2.0' });
    expect(parseFlare([])).toBeNull();
  });
  it('thins the aurora grid and folds longitudes into -180..180', () => {
    const a = parseAurora({
      'Observation Time': 't',
      coordinates: [
        [0, 60, 30],
        [1, 60, 30],
        [200, 70, 50],
        [10, 10, 5]
      ]
    });
    expect(a.points).toEqual([
      [0, 60, 30],
      [-160, 70, 50]
    ]);
  });
  it('writes a cautious impact note', () => {
    expect(impactNote(0, 'B2')).toMatch(/nessun impatto/);
    expect(impactNote(3, 'X1.0')).toMatch(/GNSS/);
    expect(impactNote(0, 'M5.0')).toMatch(/HF/);
  });
});
