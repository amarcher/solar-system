import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { elevationGrid, skyline } from './skyRelief';
import { bearings } from './skyCoast';

const height = elevationGrid(gunzipSync(readFileSync('public/data/sky-relief.bin')));
const site = { latitude: 35.15, longitude: 138.73, elevation: 0 };

it('decodes the regional mean grid with continuous sampling at the date line', () => {
  expect(height(35.36, 138.73)).toBeGreaterThan(1900);
  expect(height(0, -150)).toBe(0);
  for (const lat of [-90, -75, 55, 90]) expect(height(lat, 180)).toBe(height(lat, -180));
  expect(() => elevationGrid(new Uint8Array(20))).toThrow();
});

it('places the Fuji massif to the north across the panorama seam and fades on flat ground', () => {
  const strip = skyline(height, site);
  const n = strip[0];
  expect(n).toBeLessThan(4);
  expect(Math.abs(n - strip[4 * (bearings - 1)])).toBeLessThan(4);
  expect(strip[bearings]).toBeGreaterThan(n + 25);
  expect(strip[3 * bearings]).toBeGreaterThan(n + 25);
  expect(strip[2]).toBe(255);
  expect(skyline(() => 1000, site)[2]).toBe(0);
});

it('traces eastward across the date line and keeps astronomical altitude out of the panorama', () => {
  const here = { latitude: 0, longitude: 179.9, elevation: 0 };
  const peak = (lat: number, lon: number) => (lon > 180 && Math.abs(lat) < 0.06 ? 2400 : 0);
  const strip = skyline(peak, here);
  expect(strip[bearings]).toBeLessThan(strip[3 * bearings]);
  expect(skyline(peak, { ...here, elevation: 456 })).toEqual(strip);
});
