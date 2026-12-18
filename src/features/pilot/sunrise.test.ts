import { readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { MathUtils, Vector3 } from 'three';
import {
  advanceSunrise,
  morningSun,
  solarElevation,
  sunriseAim,
  sunriseDuration,
  loadHorizons,
  horizons,
} from './sunrise';
import { east, floorSite, elevation, lunarRadius, tycho, loadTycho } from './tycho';
import { loadPeak, peakGround } from './peak';

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public' + url)));
  try {
    await Promise.all([loadTycho(), loadPeak(), loadHorizons()]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('clears the measured eastern rim at the floor map angle', () => {
  const eye = floorSite.clone().multiplyScalar(lunarRadius * (1 + peakGround(floorSite)!));
  let max = -Infinity,
    blocker = 0;
  for (let distance = 4; distance < 65000; distance += distance < 4000 ? 4 : 64) {
    const p = eye.clone().addScaledVector(east, distance).normalize();
    const radius = lunarRadius * (1 + (peakGround(p) ?? 0.004 + elevation(p)!.meters / lunarRadius));
    const ray = p.multiplyScalar(radius).sub(eye);
    const angle = MathUtils.radToDeg(Math.atan2(ray.dot(tycho), ray.dot(east)));
    if (angle > max) {
      max = angle;
      blocker = distance;
    }
  }
  const angle = Number(horizons!.floor.image.data![3275 * 2048 + 1200]) / 10;
  expect(blocker).toBeGreaterThan(30000);
  expect(blocker).toBeLessThan(51000);
  expect(Math.abs(angle - max)).toBeLessThan(0.1);
  expect(solarElevation(0)).toBeLessThan(angle);
  expect(solarElevation(10)).toBeGreaterThan(angle);
});

it('keeps the solar axis in the same lunar frame as the horizon maps', () => {
  const pole = new Vector3(0, 1, 0);
  for (const rotation of [0, 1, Math.PI]) {
    const sun = morningSun(8, rotation, new Vector3()).applyAxisAngle(pole, -rotation);
    expect(sun.dot(tycho)).toBeCloseTo(Math.sin(MathUtils.degToRad(8)), 10);
    expect(sun.dot(east)).toBeCloseTo(Math.cos(MathUtils.degToRad(8)), 10);
  }
});

it('pauses, rewinds and holds the final light without moving the observer', () => {
  const aim = sunriseAim(),
    site = structuredClone(aim.cruise);
  expect(aim.cruise.moving).toBe(false);
  const angle = advanceSunrise(aim.sunrise, 6);
  expect(advanceSunrise(aim.sunrise, 0)).toBe(angle);
  expect(advanceSunrise(aim.sunrise, -10)).toBe(solarElevation(0));
  expect(advanceSunrise(aim.sunrise, 100)).toBe(solarElevation(sunriseDuration));
  expect(aim.cruise).toEqual(site);
});
