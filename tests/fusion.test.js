import { describe, it, expect } from 'vitest';
import { computeFusion, scoreSignals, groupOfType } from '../src/lib/fusion.js';

const NOW = Date.UTC(2026, 11, 19, 12);
const sig = (type, lat, lon, intensity = 0.8, extra = {}) => ({ id: `${type}-${lat}-${lon}`, type, lat, lon, intensity, label: type, ts: NOW, ...extra });

describe('fusion engine', () => {
  it('maps types to independent groups', () => {
    expect(groupOfType('firms')).toBe('thermal');
    expect(groupOfType('eonet')).toBe('thermal');
    expect(groupOfType('mil')).toBe('air');
    expect(groupOfType('nope')).toBeNull();
  });

  it('does not alert on repeated signals of the SAME group', () => {
    const s = [sig('firms', 48.5, 31.5), sig('firms', 48.6, 31.6), sig('eonet', 48.55, 31.5)];
    expect(computeFusion(s, NOW)).toEqual([]);
  });

  it('raises an alert when two independent groups coincide', () => {
    const s = [sig('firms', 48.5, 31.5), sig('gpsjam', 48.6, 31.7)];
    const a = computeFusion(s, NOW);
    expect(a).toHaveLength(1);
    expect(a[0].groups).toBe(2);
    expect(a[0].score).toBeGreaterThan(30);
    expect(a[0].signals).toHaveLength(2);
  });

  it('merges neighbouring cells but not far-away signals', () => {
    const far = [sig('firms', 48.5, 31.5), sig('gpsjam', 20, 100)];
    expect(computeFusion(far, NOW)).toEqual([]);
  });

  it('more independent groups -> higher score, with a synergy bonus', () => {
    const two = scoreSignals([sig('firms', 1, 1), sig('gpsjam', 1, 1)], NOW);
    const four = scoreSignals([sig('firms', 1, 1), sig('gpsjam', 1, 1), sig('mil', 1, 1), sig('quake', 1, 1)], NOW);
    expect(four.score).toBeGreaterThan(two.score);
    expect(four.synergy).toBe(16);
    expect(two.synergy).toBe(0);
  });

  it('ignores signals older than the window and decays older ones', () => {
    const old = sig('firms', 5, 5, 0.8, { ts: NOW - 30 * 3600_000 });
    expect(scoreSignals([old, sig('gpsjam', 5, 5)], NOW).groups).toBe(1);
    const fresh = scoreSignals([sig('firms', 5, 5), sig('gpsjam', 5, 5)], NOW).score;
    const aged = scoreSignals([sig('firms', 5, 5, 0.8, { ts: NOW - 20 * 3600_000 }), sig('gpsjam', 5, 5)], NOW).score;
    expect(aged).toBeLessThan(fresh);
  });

  it('caps the score at 100, is deterministic and explains itself', () => {
    const s = ['firms', 'gpsjam', 'mil', 'quake', 'news', 'outage'].map((t) => sig(t, 10, 10, 1));
    const a = computeFusion(s, NOW);
    const b = computeFusion([...s].reverse(), NOW);
    expect(a[0].score).toBeLessThanOrEqual(100);
    expect(a[0].score).toBe(b[0].score);
    expect(a[0].explain.length).toBeGreaterThanOrEqual(7);
    expect(a[0].severity).toBe('CRITICA');
  });

  it('handles the antimeridian (neighbouring cells across ±180)', () => {
    const a = computeFusion([sig('firms', 0, 179.99), sig('gpsjam', 0, -179.99)], NOW);
    expect(a).toHaveLength(1);
  });

  it('absorbs weaker overlapping candidates into the strongest alert', () => {
    const s = [sig('firms', 30, 30), sig('gpsjam', 30, 30), sig('mil', 30.2, 30.2)];
    expect(computeFusion(s, NOW)).toHaveLength(1);
  });
});

describe('per-group windows', () => {
  it('keeps daily GPS-jam data for 48h while thermal data expires after 24h', () => {
    const jam = sig('gpsjam', 5, 5, 0.8, { ts: NOW - 40 * 3600_000 });
    const fire = sig('firms', 5, 5, 0.8, { ts: NOW - 40 * 3600_000 });
    expect(scoreSignals([jam, sig('mil', 5, 5)], NOW).groups).toBe(2);
    expect(scoreSignals([fire, sig('mil', 5, 5)], NOW).groups).toBe(1);
  });
});
