import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { elevation, floorSite, hitsTycho, loadTycho, lunarNorth, lunarRadius, tycho } from './tycho';
import { tychoArrival } from './tychoFlight';
import { advanceFlight, orientFlight } from './flight';
import { groundHeight, siteUp, toBody, toSite } from './relief';

it('maps the visible nearside crater and excludes the antipode and distant taps', () => {
  const phi = (0.5 - 11.22 / 360) * 2 * Math.PI + Math.PI;
  const theta = ((90 + 43.3) * Math.PI) / 180;
  const point = new Vector3(
    -Math.cos(phi) * Math.sin(theta),
    Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
  );
  expect(point.distanceTo(tycho)).toBeLessThan(1e-12);
  expect(hitsTycho(point)).toBe(true);
  expect(hitsTycho(point.clone().negate())).toBe(false);
  expect(hitsTycho(point.clone().addScaledVector(lunarNorth, 0.08).normalize())).toBe(false);
});

it('rejects broken downloads, then descends to the measured floor and lifts off smoothly', async () => {
  const bytes = readFileSync('public/terrain/tycho.bin');
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(
    '5087bfa71cd44c4db311ce40964ef81b4836d6971ed41c7233447e4b48bad1ea',
  );
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(new Response('missing')).mockResolvedValueOnce(new Response(bytes)),
  );
  try {
    await expect(loadTycho()).rejects.toThrow('Incomplete');
    await loadTycho();
    const floor = elevation(floorSite)!;
    expect(floor.weight).toBe(1);
    expect(floor.meters).toBeLessThan(-3200);
    const peak = new Vector3()
      .crossVectors(tycho, lunarNorth)
      .multiplyScalar(4800 / lunarRadius)
      .add(tycho)
      .normalize();
    expect(elevation(peak)!.meters - floor.meters).toBeGreaterThan(1100);
    expect(elevation(siteUp)).toBeUndefined();
    const aim = tychoArrival();
    const up = siteUp.clone();
    orientFlight(aim.cruise, up, new Vector3(-0.8, -0.6, 0));
    expect(up.distanceTo(floorSite)).toBeLessThan(1e-10);
    const site = toSite(up, new Vector3());
    expect(toBody(site, new Vector3()).distanceTo(floorSite)).toBeLessThan(1e-10);
    const height = aim.cruise.height;
    expect((height - groundHeight(site, 'moon')) * lunarRadius).toBeCloseTo(60);
    expect(Math.abs((height - 0.004) * lunarRadius - floor.meters - 60)).toBeLessThan(30);
    advanceFlight('moon', aim, 1);
    expect(aim.cruise.height).toBe(height);
    aim.cruise.moving = true;
    advanceFlight('moon', aim, 1 / 60);
    expect(aim.cruise.height).toBeGreaterThan(height);
    expect((aim.cruise.height - height) * lunarRadius).toBeLessThan(70);
  } finally {
    vi.unstubAllGlobals();
  }
});
