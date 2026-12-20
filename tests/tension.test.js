import { describe, it, expect } from 'vitest';
import { computeTension, pushHistory, TENSION_COMPONENTS } from '../src/lib/tension.js';

describe('tension score', () => {
  it('component caps add up to 100', () => expect(TENSION_COMPONENTS.reduce((a, c) => a + c.cap, 0)).toBe(100));
  it('is 0 with no data, flags missing sources and ignores aircraft stats', () => {
    const t = computeTension({ aircraft: { mil: 500, emergency: 9 } });
    expect(t.score).toBe(0);
    expect(t.known).toBe(0);
  });
  it('every point is traceable and saturates at the cap', () => {
    const t = computeTension({ news: { critical: 9999 }, gpsjam: { high: 45 }, firms: { high: 0 }, earthquakes: { major: 2 }, conflicts: { total: 6 }, outages: { major: 1 } });
    expect(t.parts.find((p) => p.id === 'news').points).toBe(25);
    expect(t.parts.find((p) => p.id === 'ew').points).toBe(10);
    expect(t.known).toBe(6);
    expect(t.score).toBe(Math.round(t.parts.reduce((a, p) => a + p.points, 0)));
  });
  it('never exceeds 100', () =>
    expect(
      computeTension({ news: { critical: 1e6 }, gpsjam: { high: 1e6 }, firms: { high: 1e6 }, earthquakes: { major: 1e6 }, conflicts: { total: 1e6 }, outages: { major: 1e6 } })
        .score
    ).toBe(100));
});

describe('history', () => {
  it('keeps one sample per gap and drops anything older than 72h', () => {
    const H = 3600_000;
    let h = [];
    h = pushHistory(h, { t: 0, score: 10 });
    h = pushHistory(h, { t: 5 * 60_000, score: 12 });
    expect(h).toEqual([{ t: 5 * 60_000, score: 12 }]);
    h = pushHistory(h, { t: 80 * H, score: 30 });
    expect(h).toEqual([{ t: 80 * H, score: 30 }]);
  });
});
