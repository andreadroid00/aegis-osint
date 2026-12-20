import { describe, it, expect } from 'vitest';
import { makeSatrec, positionAt, predictPasses, groundTrack } from '../src/lib/orbit.js';
import { haversineKm } from '../src/lib/geo.js';

// Real ISS element set (public CelesTrak data, epoch 2024-01-01). Used only as a deterministic test vector.
const ISS = {
  line1: '1 25544U 98067A   24001.50000000  .00016717  00000-0  30125-3 0  9990',
  line2: '2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350  1001'
};
const EPOCH = new Date(Date.UTC(2024, 0, 1, 12, 0, 0));

describe('orbit', () => {
  const rec = makeSatrec(ISS);
  it('propagates to a plausible LEO position', () => {
    const p = positionAt(rec, EPOCH);
    expect(p).not.toBeNull();
    expect(Math.abs(p.lat)).toBeLessThanOrEqual(51.7);
    expect(p.altKm).toBeGreaterThan(380);
    expect(p.altKm).toBeLessThan(440);
  });
  it('ground track is split at the antimeridian (no jumps)', () => {
    const lines = groundTrack(rec, EPOCH, 180, 30);
    for (const l of lines) for (let i = 1; i < l.length; i++) expect(Math.abs(l[i][0] - l[i - 1][0])).toBeLessThan(60);
  });
  it('finds passes whose footprint contains the observer, with consistent window', () => {
    const p0 = positionAt(rec, new Date(EPOCH.getTime() + 3 * 3600_000));
    const observer = { lat: p0.lat, lon: p0.lon }; // guaranteed visit near t0+3h
    const passes = predictPasses(rec, 350, observer, EPOCH, 24);
    expect(passes.length).toBeGreaterThan(0);
    const hit = passes.find((p) => Math.abs(p.tca - (EPOCH.getTime() + 3 * 3600_000)) < 120_000);
    expect(hit).toBeTruthy();
    for (const p of passes) {
      expect(p.end.getTime()).toBeGreaterThanOrEqual(p.start.getTime());
      expect(p.minDistKm).toBeLessThanOrEqual(175 + 1);
      // at TCA the satellite really is within half the swath
      const sp = positionAt(rec, p.tca);
      expect(haversineKm(observer.lat, observer.lon, sp.lat, sp.lon)).toBeLessThanOrEqual(175 + 1);
      expect(p.maxElevationDeg).toBeGreaterThan(-90);
    }
  });
  it('no pass for a point the inclination can never reach', () => {
    expect(predictPasses(rec, 100, { lat: 85, lon: 0 }, EPOCH, 24)).toHaveLength(0);
  });
});
