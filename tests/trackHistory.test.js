import { describe, it, expect } from 'vitest';
import * as h from '../src/core/trackHistory.js';

describe('trackHistory bounds', () => {
  it('caps points per aircraft and in total, and prunes aircraft gone for > 10 min', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 700; i++) h.record('A', i * 0.01, 0, t0);
    expect(h.get('A').length).toBe(h.LIMITS.perAircraft);
    h.record('B', 1, 1, t0);
    h.recordMetric('B', 30000, 400);
    h.prune(['A', 'B'], t0);
    h.prune(['A'], t0 + h.LIMITS.goneMs + 1);
    expect(h.get('B').length).toBe(0);
    expect(h.getMetrics('B').alt.length).toBe(0);
    expect(h.get('A').length).toBe(h.LIMITS.perAircraft);
    // the tracked aircraft is never pruned
    h.prune([], t0 + 3 * h.LIMITS.goneMs, 'A');
    expect(h.get('A').length).toBe(h.LIMITS.perAircraft);
    const old = h.LIMITS.totalPoints;
    h.LIMITS.totalPoints = 650;
    for (let i = 0; i < 100; i++) h.record('C', i * 0.01, 2, t0);
    expect(h.stats().points).toBeLessThanOrEqual(650);
    h.LIMITS.totalPoints = old;
  });
});
