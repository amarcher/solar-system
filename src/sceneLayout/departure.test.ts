import { it, expect } from 'vitest';
import { Vector3 } from 'three';
import { departureView, departureBasis } from './departure';

it('looks north with east at the right from the Greenwich meridian', () => {
  const { up, right, forward, light } = departureBasis(
    { latitude: 0, longitude: 0, elevation: 0 },
    { altitude: 35, azimuth: 0 },
    { altitude: 0, azimuth: 90 },
  );
  expect(up.toArray()).toEqual([1, 0, 0]);
  expect(forward.distanceTo(new Vector3(0, 0, 1))).toBeLessThan(1e-10);
  expect(right.distanceTo(new Vector3(0, 1, 0))).toBeLessThan(1e-10);
  expect(light.distanceTo(right)).toBeLessThan(1e-10);
});
it.each([-90, -35, 40.73, 90])('preserves the local light angle at latitude %s', (latitude) => {
  const site = { latitude, longitude: -179.9, elevation: 0 };
  const sun = { altitude: -22, azimuth: 110 };
  const a = departureBasis(site, { altitude: 40, azimuth: 9 }, sun);
  const b = departureBasis({ ...site, longitude: 180.1 }, { altitude: 40, azimuth: 99 }, sun);
  expect(a.light.dot(a.up)).toBeCloseTo(Math.sin((-22 * Math.PI) / 180), 10);
  expect(a.light.distanceTo(b.light)).toBeLessThan(1e-10);
  expect(b.forward.distanceTo(a.right)).toBeLessThan(1e-10);
  expect(a.forward.dot(a.up)).toBeCloseTo(0, 10);
});
it('keeps the destination above the limb while rising and clears the screen by handoff', () => {
  for (const altitude of [0, 0.35, 1.5]) {
    let previous = 1;
    for (let i = 0; i <= 100; i++) {
      const { radius, pitch } = departureView(i / 100, altitude);
      const separation = pitch + Math.acos(1 / radius);
      expect(radius).toBeGreaterThanOrEqual(previous);
      expect(separation).toBeGreaterThan(0.07);
      if (i === 50) expect(separation).toBeLessThan(0.14);
      if (i === 100) expect(separation).toBeGreaterThan((25 * Math.PI) / 180);
      previous = radius;
    }
  }
});
