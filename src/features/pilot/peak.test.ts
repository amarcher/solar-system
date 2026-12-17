import { readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { Quaternion, Vector2, Vector3 } from 'three';
import { loadPeak, peakGround, peakBody, peakMeters, peakPixel, summit } from './peak';
import { peakTile } from './peakMesh';
import { loadTycho, lunarRadius, floorSite, elevation } from './tycho';
import { tychoArrival } from './tychoFlight';
import { advanceFlight, adjustHeight } from './flight';
import { toBody, groundHeight } from './relief';

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public' + url)));
  try {
    await Promise.all([loadTycho(), loadPeak()]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('retains the original NAC summit location, height and 2 m grid', () => {
  expect(peakMeters(1539, 1607)).toBe(-948);
  expect(peakPixel(summit, new Vector2()).distanceTo(new Vector2(1539, 1607))).toBeLessThan(1e-6);
  expect(summit.distanceTo(peakBody(1539, 1608, new Vector3())) * lunarRadius).toBeCloseTo(2, 5);
  const peak = (peakGround(summit)! - 0.004) * lunarRadius;
  const floor = (peakGround(floorSite)! - 0.004) * lunarRadius;
  expect(peak).toBeCloseTo(-948, 4);
  expect(peak - floor).toBeGreaterThan(2400);
  expect(Math.abs(floor - elevation(floorSite)!.meters)).toBeLessThan(20);
});

it('draws the sampled summit and matches neighboring tile normals', () => {
  const a = peakTile(1536, 1600, 1, 1),
    b = peakTile(1600, 1600, 1, 1);
  const point = (tile: ReturnType<typeof peakTile>, index: number) =>
    new Vector3().fromBufferAttribute(tile.geometry.attributes.position, index);
  const sample = 7 * 65 + 3;
  expect(point(a, sample).length() * lunarRadius).toBeLessThan(128);
  const p = point(a, sample).add(a.origin);
  expect(p.distanceTo(summit.clone().multiplyScalar(1 + peakGround(summit)!)) * lunarRadius).toBeLessThan(
    0.001,
  );
  for (let i = 0; i <= 64; i++) {
    const first = point(a, i * 65 + 64).add(a.origin);
    const second = point(b, i * 65).add(b.origin);
    expect(first.distanceTo(second) * lunarRadius).toBeLessThan(0.001);
    for (const attr of ['normal', 'moonPosition']) {
      first.fromBufferAttribute(a.geometry.attributes[attr], i * 65 + 64);
      second.fromBufferAttribute(b.geometry.attributes[attr], i * 65);
      expect(first.distanceTo(second)).toBeLessThan(1e-6);
    }
  }
  a.geometry.dispose();
  b.geometry.dispose();
});

it.each([1, 0.01])('flies over the measured summit and across the edge at clearance factor %s', (factor) => {
  const aim = tychoArrival(),
    f = aim.cruise;
  f.moving = true;
  adjustHeight('moon', f, factor);
  const site = new Vector3(),
    p = new Vector3(),
    q = new Quaternion();
  let margin = Infinity,
    distance = Infinity;
  for (let i = 0; i < 3600; i++) {
    advanceFlight('moon', aim, 0.1);
    site.set(0, 0, 1).applyQuaternion(q.fromArray(f.orientation));
    margin = Math.min(margin, (f.height - groundHeight(site, 'moon')) * lunarRadius);
    toBody(site, p);
    distance = Math.min(distance, p.distanceTo(summit) * lunarRadius);
    if (peakGround(p) === undefined) break;
  }
  expect(distance).toBeLessThan(16);
  expect(peakGround(p)).toBeUndefined();
  expect(margin).toBeGreaterThan(17.9);
});
