import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { coastIndex, skyCoast, bearings } from './skyCoast';

const index = coastIndex(Uint8Array.from(gunzipSync(readFileSync('public/data/sky-coast.bin'))).buffer);

const { land, roughness } = index;

it('distinguishes continents, ocean and inland water in the shipped asset', () => {
  expect(land(51.4769, -0.0005)).toBe(true);
  expect(land(40.73, -73.95)).toBe(true);
  expect(land(-23.55, -46.63)).toBe(true);
  expect(land(44, -87)).toBe(false);
  expect(land(0, -150)).toBe(false);
  expect(land(-90, 0)).toBe(true);
  expect(land(90, 0)).toBe(false);
  expect(land(0, 180)).toBe(land(0, -180));
});

it('places the Pacific west of the San Francisco coast and the Atlantic east of Miami', () => {
  const sf = skyCoast(index, { latitude: 37.76, longitude: -122.51, elevation: 0 });
  const miami = skyCoast(index, { latitude: 25.79, longitude: -80.13, elevation: 0 });
  expect(sf[bearings * 3 + 1]).toBe(0);
  expect(sf[bearings + 1]).toBeGreaterThan(100);
  expect(miami[bearings + 1]).toBe(0);
  expect(miami[bearings * 3 + 1]).toBeGreaterThan(100);
});

it('keeps an open ocean horizon around the longitude seam', () => {
  const ocean = skyCoast(index, { latitude: 0, longitude: 180, elevation: 0 });
  expect(ocean.every((v) => v === 0)).toBe(true);
});

it('distinguishes the Himalaya from the Great Plains and the open ocean', () => {
  expect(roughness(27.99, 86.925)).toBeGreaterThan(0.8);
  expect(roughness(38.8, -98)).toBeLessThan(0.35);
  expect(roughness(0, -150)).toBe(0);
});

it('preserves the terrain strip and samples land colors and city glow by bearing', () => {
  const place = { latitude: 37.76, longitude: -122.51, elevation: 0 };
  const strip = skyCoast(index, place, {
    surface: () => new Uint8ClampedArray([160, 110, 58]),
    lights: () => new Uint8ClampedArray([255, 255, 255]),
  });
  expect(strip.slice(0, bearings * 4)).toEqual(skyCoast(index, place));
  const east = bearings * 5;
  const west = bearings * 7;
  expect([...strip.slice(east, east + 3)]).toEqual([160, 110, 58]);
  expect(strip[east + 3]).toBeGreaterThan(100);
  expect([...strip.slice(west, west + 4)]).toEqual([0, 0, 0, 0]);
});

it('keeps unlit areas dark and rejects blue pixels on narrow coastlines', () => {
  const strip = skyCoast(
    index,
    { latitude: 40.73, longitude: -73.95, elevation: 0 },
    {
      surface: () => new Uint8ClampedArray([5, 35, 135]),
      lights: () => new Uint8ClampedArray([7, 7, 7]),
    },
  );
  expect(strip.slice(bearings * 4).every((value) => value === 0)).toBe(true);
});

it('projects water coverage south to north and keeps lake and ocean highlights off land',()=>{
  const pixels=gunzipSync(readFileSync('public/data/earth-water-v1.bin'));
  const cols=1800,rows=900;
  expect(pixels.length).toBe(cols*rows);
  const at=(lat:number,lon:number)=>pixels[Math.floor((lat+90)*rows/180)*cols+Math.floor((lon+180)*cols/360)];
  expect(at(0,-150)).toBe(255);
  expect(at(44,-87)).toBe(255);
  expect(at(51.5,0)).toBe(0);
  expect(at(-80,0)).toBe(0);
  expect(at(0,-179.95)).toBe(at(0,179.95));
  expect(pixels.some(v=>v>0 && v<255)).toBe(true);
});
