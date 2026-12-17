import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { advanceFlight, europaObserver, siteCruise } from './flight';
import { advanceHop, planHop, stopHop } from './moonHop';
import type { Aim } from './model';
import { groundHeight, toSite } from './relief';

it.each(['europa', 'io', 'ganymede', 'callisto'] as const)(
  'crosses the pole above %s and stops over the marked site',
  (id) => {
    const start = new Vector3(-0.019, 1, 0).normalize();
    const target = new Vector3(0.02, 1, 0).normalize();
    const cruise = siteCruise(id, start);
    cruise.moving = true;
    const aim: Aim = { cruise, yaw: Math.PI * 4 + 0.2, pitch: 0, zoom: 1 };
    aim.hop = planHop(aim, id, target.toArray());
    const instant = structuredClone(aim);
    advanceHop(instant, instant.hop!.duration);
    let min = Infinity;
    for (let i = 0; i < 900 && aim.hop; i++) {
      const before = cruise.height;
      advanceFlight(id, aim, 1 / 60);
      const eye = new Vector3().fromArray(europaObserver(cruise));
      const ground = groundHeight(toSite(eye, new Vector3()), id);
      min = Math.min(min, eye.length() - 1 - ground);
      expect(Math.abs(before - cruise.height)).toBeLessThan(0.00015);
    }
    expect(min).toBeGreaterThan(0.00031);
    expect(cruise.moving).toBe(false);
    expect(new Vector3().fromArray(europaObserver(cruise)).normalize().distanceTo(target)).toBeLessThan(
      1e-10,
    );
    expect(aim).toEqual(instant);
  },
);
it('stays at the interruption point when a visitor takes control', () => {
  const cruise = siteCruise('europa', new Vector3(-1, 0, 0));
  const aim: Aim = { cruise, yaw: 0, pitch: 0, zoom: 1 };
  cruise.moving = true;
  aim.hop = planHop(aim, 'europa', [-1, 0.01, 0]);
  advanceHop(aim, 1);
  stopHop(aim);
  const stopped = structuredClone(aim);
  advanceFlight('europa', aim, 0.1);
  expect(aim).toEqual(stopped);
});
