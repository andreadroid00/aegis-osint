import { describe, it, expect } from 'vitest';
import { formatAltitude, labelPriority, eligibleAtZoom, labelBox, declutter } from '../src/lib/labels.js';

describe('formatAltitude', () => {
  it('uses GND, feet and flight levels', () => {
    expect(formatAltitude(0, true)).toBe('GND');
    expect(formatAltitude(4520)).toBe('4500 ft');
    expect(formatAltitude(35000)).toBe('FL350');
    expect(formatAltitude(10049)).toBe('FL100');
    expect(formatAltitude(0)).toBe('');
  });
});

describe('labelPriority / eligibleAtZoom', () => {
  const civ = { trackId: 'a', mil: 0, altNum: 36000 };
  const low = { trackId: 'b', mil: 0, altNum: 8000 };
  const mil = { trackId: 'c', mil: 1, altNum: 5000 };
  const emg = { trackId: 'd', mil: 0, altNum: 2000, emergency: true };
  it('orders selected > emergency > military > altitude', () => {
    const order = [civ, low, mil, emg].sort((x, y) => labelPriority(y, 'b') - labelPriority(x, 'b')).map((p) => p.trackId);
    expect(order).toEqual(['b', 'd', 'c', 'a']);
  });
  it('gates by zoom', () => {
    expect(eligibleAtZoom(civ, 5, null)).toBe(false);
    expect(eligibleAtZoom(low, 5, 'b')).toBe(true);
    expect(eligibleAtZoom(low, 7, null)).toBe(false);
    expect(eligibleAtZoom(civ, 7, null)).toBe(true);
    expect(eligibleAtZoom(mil, 7, null)).toBe(true);
    expect(eligibleAtZoom(low, 8, null)).toBe(true);
  });
});

describe('declutter', () => {
  const opt = { size1: 12, size2: 11, offsetX: 10 };
  const cand = (id, x, y, prio, pin = false) => ({ id, x, y, prio, pin, box: labelBox(x, y, 'RYR1234', 'FL350', opt) });
  it('drops lower-priority overlapping labels and keeps disjoint ones', () => {
    const keep = declutter([cand('lo', 100, 100, 1), cand('hi', 105, 104, 5), cand('far', 400, 300, 1)], 800, 600);
    expect([...keep].sort()).toEqual(['far', 'hi']);
  });
  it('always keeps the pinned (selected) label', () => {
    const keep = declutter([cand('hi', 100, 100, 5), cand('sel', 102, 101, 0, true)], 800, 600);
    expect(keep.has('sel')).toBe(true);
  });
  it('avoids floating UI obstacles', () => {
    expect(declutter([cand('under', 100, 100, 1)], 800, 600, { obstacles: [{ x0: 0, y0: 0, x1: 300, y1: 200 }] }).size).toBe(0);
  });
  it('avoids viewport edges', () => {
    expect(declutter([cand('edge', 790, 300, 1)], 800, 600).size).toBe(0);
  });
  it('produces no overlaps among accepted labels (500 random)', () => {
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const cands = Array.from({ length: 500 }, (_, i) => cand(String(i), r() * 1400, r() * 860, r()));
    const keep = declutter(cands, 1440, 900);
    const boxes = cands.filter((c) => keep.has(c.id)).map((c) => c.box);
    let bad = 0;
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i],
          b = boxes[j];
        if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) bad++;
      }
    expect(bad).toBe(0);
    expect(keep.size).toBeGreaterThan(20);
  });
});
