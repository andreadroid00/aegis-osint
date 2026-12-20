import { describe, it, expect } from 'vitest';
import { matchScore, norm } from '../src/lib/fuzzy.js';

describe('palette matcher', () => {
  it('ignores case and accents', () => {
    expect(norm('Città')).toBe('citta');
    expect(matchScore('citta', 'Vai a Città del Messico')).not.toBeNull();
  });
  it('ranks exact < prefix < substring < multi-token', () => {
    const s = (t) => matchScore('gps', t);
    expect(matchScore('gps', 'GPS')).toBe(0);
    expect(s('GPS jamming')).toBeLessThan(s('Attiva GPS jamming'));
    expect(matchScore('gps jamming', 'jamming del GPS')).toBe(4);
  });
  it('returns null on no match and 0 for an empty query', () => {
    expect(matchScore('xyz', 'GPS')).toBeNull();
    expect(matchScore('', 'anything')).toBe(0);
  });
});
