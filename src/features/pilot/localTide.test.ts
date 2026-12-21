import { tideNormal, tideSiteAt, tideSiteRequest, tideSites } from './tideSites';
import { expect, it } from 'vitest';
import { Vector3, Vector4 } from 'three';
import { JupiterDisk } from './jupiterDisk';
import { localTide, localTideRequest } from './localTide';
import { galileans } from './galileanSky';

it('reproduces the point-mass differential field in the small-moon limit', () => {
  const d = 1e6;
  for (let step = -20; step <= 20; step++) {
    const x = step / 20,
      y = Math.sqrt(1 - x * x);
    const r = Math.hypot(d - x, y);
    // Subtract center acceleration before normalizing to the axial maximum.
    const dx = (((d - x) / r ** 3 - 1 / d ** 2) * d ** 3) / 2,
      dy = ((-y / r ** 3) * d ** 3) / 2;
    const t = localTide(x);
    expect(t.dx).toBeCloseTo(dx, 5);
    expect(t.dy).toBeCloseTo(dy, 5);
    expect(t.radial).toBeCloseTo(dx * x + dy * y, 5);
  }
  expect(localTide(1 / Math.sqrt(3)).radial).toBeCloseTo(0, 10);
  expect(localTide(1.00001).y).toBe(0);
});

it.each(galileans)('reads the observer on %s, independent of visual scale', (site) => {
  const disk = new JupiterDisk(site);
  expect(disk.command('Which way is Jupiter pulling here?')).toContain('Wait');
  const center = new Vector3(12, 2, 3);
  const host = new Vector4(2, 2, 3, 0.5);
  disk.setLight([{ id: site }], [host], new Vector4(12, 2, 3, 3), new Vector3(1, 0, 0));
  disk.update(new Vector3(2.5, 2, 3), center, 3, 0.01, true);
  expect(disk.command('Show me the local tide')).toContain('100%');
  expect(disk.tideVisible).toBe(true);
  disk.toggle(true);
  disk.update(new Vector3(1.5, 2, 3), center, 3, 0.01, true);
  expect(disk.command('Which way is Jupiter pulling here?')).toMatch(/far side.*outward.*100%/);
  disk.update(new Vector3(2, 2.5, 3), center, 3, 0.01, true);
  expect(disk.command('Explain the local tide')).toMatch(/inward.*50%/);
  expect(disk.command('Hide the local tide')).toContain('hidden');
  expect(disk.tideVisible).toBe(false);
  expect(disk.natural).toBe(true);
});
it('leaves orbital demonstrations and other moons to their existing handlers', () => {
  expect(localTideRequest("show me europa's tide on io")).toBeUndefined();
  expect(localTideRequest('compare tides')).toBeUndefined();
});

it('resolves the same sites by voice and headset ray without moving on questions or negations', () => {
  for (const site of tideSites) {
    expect(tideSiteRequest('Stella, please ' + site.name + '.')).toBe(site);
    expect(tideSiteAt(site.x / 512, 1 - site.y / 512)).toBe(site);
    expect(tideNormal(site).length()).toBe(1);
  }
  expect(tideSiteAt(.5, .5)).toBeUndefined();
  expect(tideSiteRequest('Don’t take me to the far side')).toBeUndefined();
  expect(tideSiteRequest('What is on the near side?')).toBeUndefined();
  expect(tideSiteRequest('Visit the far side of the Moon')).toBeUndefined();
});
