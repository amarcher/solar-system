import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { earthSite, formatObserver, surfacePoint } from './earthSite';

it.each([
  [0, 0, [1, 0, 0]],
  [0, 90, [0, 0, -1]],
  [0, -90, [0, 0, 1]],
  [0, -180, [-1, 0, 0]],
  [90, 0, [0, 1, 0]],
  [-90, 0, [0, -1, 0]],
] as const)('maps latitude %d longitude %d to the Earth texture', (latitude, longitude, direction) => {
  const point = earthSite({ x: longitude / 360 + 0.5, y: latitude / 180 + 0.5 });
  expect(point).toEqual({ latitude, longitude, elevation: 0 });
  const sample = new Vector3(...surfacePoint(point, 1));
  expect(sample.distanceTo(new Vector3(...direction))).toBeLessThan(1e-10);
});
it('joins the map seam and formats coordinates consistently', () => {
  expect(earthSite({ x: 1, y: 0.5 })).toEqual(earthSite({ x: 0, y: 0.5 }));
  expect(formatObserver(earthSite({ x: 0.9, y: 0.375 }))).toBe('22.5S, 144.0E');
});
