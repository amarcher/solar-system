import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getHorizontalPosition, preload } from './AstronomyService';
import { lunarFrame } from './telescope';
import { moonlight } from './moonlight';

beforeAll(async () => {
  await preload();
});

it('dims at quarter, fades near moonset and disappears below the horizon', () => {
  const direction = new Vector3(0, 150, 0);
  const full = { sunlight: new Vector3(0, -1, 0), shadow: null };
  expect(moonlight(direction, full)).toBe(1);
  expect(moonlight(direction, { ...full, sunlight: new Vector3(1, 0, 0) })).toBeCloseTo(0.125);
  expect(moonlight(direction, { ...full, sunlight: new Vector3(0, 1, 0) })).toBe(0);
  expect(moonlight(new Vector3(1, 0.02, 0), full)).toBeLessThan(0.01);
  expect(moonlight(new Vector3(1, -0.02, 0), full)).toBe(0);
});

it('follows the rendered eclipse from partial through totality and back', () => {
  const site = { latitude: 40.73, longitude: -73.95, elevation: 0 };
  function at(clock: string) {
    const date = new Date('2025-03-14T' + clock + ':00Z');
    const hor = getHorizontalPosition('moon', date, site);
    const alt = (hor.altitude * Math.PI) / 180,
      az = (hor.azimuth * Math.PI) / 180;
    const direction = new Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az));
    return moonlight(direction, lunarFrame(date, site, direction));
  }
  expect(at('03:50')).toBeGreaterThan(0.98);
  for (const partial of [at('05:30'), at('08:30')]) {
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(0.96);
  }
  expect(at('06:59')).toBe(0);
});
