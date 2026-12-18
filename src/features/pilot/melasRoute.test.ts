import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { melasRoute } from './melas';
import { advanceFlight, launch, orientFlight } from './flight';
import type { Aim } from './model';

function start(indices: string) {
  const leg = melasRoute(indices)!;
  const up = new Vector3().fromArray(leg.site);
  const east = new Vector3(0, 1, 0).cross(up).normalize();
  const aim: Aim = { yaw: leg.yaw, pitch: 0, zoom: 1, melasLeg: leg, cruise: { ...launch('mars'), tilt: 1 } };
  return { up, east, aim };
}

it.each(['26680-26744', '26744-26680', '0-49151', '49151-0', '0-1', '256-0'])(
  'flies %s and stops at the exact grid centre',
  (indices) => {
    const { up, east, aim } = start(indices);
    const target = melasRoute(indices.split('-').reverse().join('-'))!;
    for (let i = 0; i < 1800 && aim.cruise!.moving; i++) advanceFlight('mars', aim, 1 / 30);
    orientFlight(aim.cruise!, up, east);
    expect(aim.cruise!.moving).toBe(false);
    expect(up.distanceTo(new Vector3().fromArray(target.site))).toBeLessThan(1e-10);
  },
);

it('lets hover pause progress and steering release the route', () => {
  const { aim } = start('26680-26744');
  aim.cruise!.moving = false;
  const remaining = aim.melasLeg!.remaining;
  advanceFlight('mars', aim, 0.1);
  expect(aim.melasLeg!.remaining).toBe(remaining);
  aim.cruise!.moving = true;
  aim.yaw += 0.2;
  advanceFlight('mars', aim, 0.1);
  expect(aim.melasLeg).toBeUndefined();
  expect(aim.cruise!.moving).toBe(true);
});

it('rejects malformed points, duplicates and out-of-range cells', () => {
  for (const text of [null, '1-1', '0-49152', '1-2-3', '-2-3', '1-0.1', 'abc'])
    expect(melasRoute(text)).toBeUndefined();
});
