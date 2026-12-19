import { beforeAll, expect, it } from 'vitest';
import { preload } from '../../astronomy/AstronomyService';
import { geometry, seasonBoundaries, orbitPath } from './orbit';
beforeAll(async () => {
  await preload();
});

// Geometric latitude from the negative Sun-to-Uranus ICRF vector and
// the BODY799 pole in NAIF pck00011.tpc. Horizons target 799, origin
// 500@10, geometric vectors, 1985-01-01 to 2070-01-01, 30-day steps.
// https://ssd.jpl.nasa.gov/horizons/app.html
// https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc
it.each([
  ['1985-09-28', -82.230387],
  ['2008-01-01', 0.262789],
  ['2030-04-05', 82.22967],
  ['2050-02-19', -0.221309],
  ['2069-10-07', -82.229959],
] as const)('agrees with Horizons and the IAU pole at %s', (d, latitude) => {
  expect(Math.abs(geometry('uranus', Date.parse(d)).latitude - latitude)).toBeLessThan(0.005);
});
it.each([
  ['uranus', 97.77],
  ['saturn', 26.73],
  ['earth', 23.44],
] as const)('keeps %s in its orbital plane', (id, tilt) => {
  const times = seasonBoundaries(id);
  const path = orbitPath(id, times);
  expect(Math.abs(path.tilt - tilt)).toBeLessThan(0.15);
  const lat = times.map((t) => geometry(id, t).latitude);
  expect(lat[0]).toBeLessThan(-23);
  expect(lat[1]).toBeCloseTo(0, 3);
  expect(lat[2]).toBeGreaterThan(23);
  expect(lat[3]).toBeCloseTo(0, 3);
  expect(lat[4]).toBeLessThan(-23);
  expect(Math.abs(times[1] - times[0] - (times[4] - times[0]) / 4)).toBeGreaterThan(3600000);
  for (const p of path.points) expect(Math.abs(p.dot(path.normal) / path.radius)).toBeLessThan(0.002);
});
