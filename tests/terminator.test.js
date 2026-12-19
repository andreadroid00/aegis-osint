import { describe, it, expect } from 'vitest';
import { buildTerminatorGeoJSON, subsolarPoint, TWILIGHT_BANDS_DEG } from '../src/layers/terminator.js';

describe('terminator', () => {
  it('puts the sub-solar point where the sun is at the June solstice', () => {
    const s = subsolarPoint(new Date('2026-06-21T12:00:00Z'));
    expect(s.lat).toBeGreaterThan(23.2);
    expect(s.lat).toBeLessThan(23.6);
    expect(Math.abs(s.lon)).toBeLessThan(5); // ~ solar noon over Greenwich (equation of time < 2°)
  });

  it('is near the equator at the equinox', () => {
    expect(Math.abs(subsolarPoint(new Date('2026-03-20T12:00:00Z')).lat)).toBeLessThan(1);
  });

  it('builds one nested polygon per twilight depth, all valid GeoJSON', () => {
    for (const when of ['2026-03-20T12:00:00Z', '2026-06-21T03:00:00Z', '2026-12-21T21:30:00Z']) {
      const fc = buildTerminatorGeoJSON(new Date(when));
      expect(fc.features).toHaveLength(TWILIGHT_BANDS_DEG.length);
      for (const f of fc.features) {
        expect(['Polygon', 'MultiPolygon']).toContain(f.geometry.type);
        const rings = f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat();
        for (const ring of rings) {
          expect(ring.length).toBeGreaterThanOrEqual(4);
          expect(ring[0]).toEqual(ring[ring.length - 1]);
          for (const [lon, lat] of ring) {
            expect(lon).toBeGreaterThanOrEqual(-180.0001);
            expect(lon).toBeLessThanOrEqual(180.0001);
            expect(Math.abs(lat)).toBeLessThanOrEqual(90.0001);
          }
        }
      }
    }
  });
});
