import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { planets } from '../../data/planets';
import { ringShadowRequest, shadowFrame, shadowSeason, shadowSun } from './saturnShadow';

it('reproduces the headset sunlight and bearing for any cloud longitude', () => {
  const tilt = planets.find(p => p.id === 'saturn')!.axialTilt;
  const angle = shadowSeason(tilt);
  const sun = new Vector3(-Math.cos(angle), 0, -Math.sin(angle))
    .applyAxisAngle(new Vector3(0, 0, 1), -tilt * Math.PI / 180);
  const headset = shadowSun.clone().applyQuaternion(shadowFrame(shadowSun).invert());
  for (const longitude of [0, 1.5, 3.9]) {
    const local = sun.clone().applyAxisAngle(new Vector3(0, 1, 0), longitude);
    const frame = shadowFrame(local);
    expect(local.applyQuaternion(frame.invert()).distanceTo(headset)).toBeLessThan(1e-10);
  }
});

it('distinguishes a shadow visit from a question or an instruction to stay', () => {
  expect(ringShadowRequest('Could you take us under Saturn’s ring shadows?')).toBe(true);
  expect(ringShadowRequest('Show me the ring shadows')).toBe(true);
  expect(ringShadowRequest('Where is the ring shadow?')).toBe(false);
  expect(ringShadowRequest('What are those bright stripes?')).toBe(false);
  expect(ringShadowRequest('Do not take me to the ring shadows')).toBe(false);
});
