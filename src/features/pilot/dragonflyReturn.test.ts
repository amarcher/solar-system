import { Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { guideRequest } from '../../voice/guideRequests';
import { duneHit, advanceReturn, planReturn, releaseReturn } from './dragonflyReturn';
import { advanceFlight, launch } from './flight';
import { neutral, type Aim } from './model';
import { lander, duneHeight, flightFloor } from './titan';

function route(x: number, z: number, height: number, yaw: number) {
  const cruise = launch('titan');
  Object.assign(cruise, { east: x, south: z, height: flightFloor(x, z) + height, speed: 1, tilt: 1 });
  const aim: Aim = { ...neutral(), cruise, yaw, course: yaw + 0.3 };
  aim.homeward = planReturn(aim);
  return aim;
}
it('returns to a level landing on the near side from many approach angles and distances', () => {
  let maxRise = 0,
    maxTurn = 0;
  for (let i = 0; i < 64; i++) {
    const distance = [0, 6, 20, 80, 150, 350, 960, 2400][i % 8];
    const a = i * 1.47;
    const aim = route(distance * Math.cos(a), distance * Math.sin(a), i % 3 === 0 ? 1.65 : 9, a);
    const f = aim.cruise!;
    for (let j = 0; j < 2000 && aim.homeward; j++) {
      const before = f.height,
        heading = aim.yaw;
      advanceFlight('titan', aim, 0.05);

      maxRise = Math.max(maxRise, Math.abs(f.height - before) / 0.05);
      maxTurn = Math.max(maxTurn, Math.abs(aim.yaw - heading) / 0.05);
      if (f.height - flightFloor(f.east, f.south) < 1.4499) throw Error('Low over terrain');
    }
    expect(aim.grounded).toBe(true);
    expect(f.moving).toBe(false);
    expect(f.height - duneHeight(f.east, f.south)).toBeCloseTo(1.65);
    expect(f.east - Math.sin(aim.yaw) * 6.5).toBeCloseTo(lander.x);
    expect(f.south - Math.cos(aim.yaw) * 6.5).toBeCloseTo(lander.z);
  }
  expect(maxRise).toBeLessThan(11);
  expect(maxTurn).toBeLessThan(2.3);
});
it('allows immediate arrival or cancellation without further drift', () => {
  const a = route(-36, -140, 9, 0.3);
  const b = structuredClone(a);
  advanceReturn(a, 1000);
  while (b.homeward) advanceFlight('titan', b, 0.033);
  expect(b).toEqual(a);
  const c = route(10, -70, 9, 0.3);
  advanceFlight('titan', c, 0.1);
  releaseReturn(c);
  const held = structuredClone(c);
  advanceFlight('titan', c, 0.1);
  expect(c).toEqual(held);
});
it('distinguishes return from inspection and fact questions', () => {
  expect(guideRequest('Stella, take me back to Dragonfly', true)).toBe('return-dragonfly');
  expect(guideRequest('Land beside Dragonfly', true)).toBe('return-dragonfly');
  expect(guideRequest('Inspect Dragonfly', true)).toBe('inspect-dragonfly');
  expect(guideRequest('Where is Dragonfly?', true)).toBeUndefined();
});

it('rises smoothly from a stationary position beside a boom', () => {
  const aim = route(lander.x + 3.3, lander.z, 1.65, 0);
  const f = aim.cruise!;
  f.height = duneHeight(f.east, f.south) + 1.65;
  f.moving = false;
  aim.homeward = planReturn(aim);
  expect(aim.homeward.duration).toBeLessThan(5);
  const y = f.height;
  advanceReturn(aim, 1 / 30);
  expect(f.height - y).toBeLessThan(0.01);
  expect(f.east).toBe(lander.x + 3.3);
});

it('picks the first visible dune and clears the intervening terrain and Dragonfly', () => {
  const eye = new Vector3(0, duneHeight(0, 0) + 1.65, 0);
  const pick = (x: number, y: number, z: number) => duneHit(new Ray(eye, new Vector3(x, y, z).normalize()));
  expect(pick(0, 1, 0)).toBeUndefined();
  expect(pick(0, -1, 0)).toBeUndefined();
  expect(pick(0, duneHeight(0, -6.5) - eye.y, -6.5)).toBeUndefined();
  let sites = 0;
  for (let i = 0; i < 90; i++) {
    const site = pick(Math.sin(i), -0.02 * (1 + (i % 10)), Math.cos(i));
    if (!site) continue;
    sites++;
    const f = { ...launch('titan'), moving: false };
    const aim: Aim = { ...neutral(), cruise: f };
    aim.homeward = planReturn(aim, site);
    f.moving = true;
    for (let j = 0; aim.homeward && j < 1200; j++) {
      advanceFlight('titan', aim, 0.033);
      if (f.height - flightFloor(f.east, f.south) < 1.4499) throw Error('Crossed safety floor');
    }
    expect(aim.grounded).toBe(true);
    expect(f.east).toBeCloseTo(site.x);
    expect(f.south).toBeCloseTo(site.z);
    expect(f.height).toBeCloseTo(duneHeight(site.x, site.z) + 1.65);
  }
  expect(sites).toBeGreaterThan(30);
});
