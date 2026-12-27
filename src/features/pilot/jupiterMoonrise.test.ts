import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { JupiterMoonrise } from './jupiterMoonrise';
import { galileans } from './galileanSky';

it('shares one accelerated rotation and the 4:2:1 rates across a visit and return', () => {
  const state = { turn: 0 };
  const sky = new JupiterMoonrise(state);
  const read = (frame: JupiterMoonrise) =>
    ['jupiter', 'jupiter-spin', ...galileans].map(id => frame.angle(id, 1));
  const before = read(sky);
  for (let i = 0; i < 4800; i++) sky.advance(.1);
  const after = read(sky);
  const [, spin, io, europa, ganymede, callisto] = after.map((angle, i) => angle - before[i]);
  expect(spin).toBeCloseTo(2 * Math.PI, 8);
  expect(io).toBeCloseTo(2 * europa, 8);
  expect(europa).toBeCloseTo(2 * ganymede, 8);
  expect(callisto).toBeLessThan(ganymede / 2);
  expect(read(new JupiterMoonrise(structuredClone(state)))).toEqual(after);
  expect(sky.angle('saturn', 3)).toBe(3);
});

it('calculates directions relative to the observer and changes them when looking around', () => {
  const sky = new JupiterMoonrise({ turn: 0 });
  const up = new Vector3(0, 1, 0);
  const observe = (yaw: number) => sky.observe(new Vector3(0, 1, 0), up,
    new Quaternion().setFromAxisAngle(up, yaw),
    id => new Vector3(1, id === 'io' ? 2 : 0, -1));
  observe(0);
  expect(sky.reading('which moons are up')).toContain('Io 35° up 45° right');
  expect(sky.reading('where is europa')).toContain('below the horizon');
  observe(-Math.PI / 2);
  expect(sky.reading('where is io')).toContain('45° left');
  expect(sky.reading('fly to io')).toBeUndefined();
});

it('samples the staged sky for gravity questions without changing time or answering for an unrelated scene', () => {
  const state = { turn: 0 };
  const sky = new JupiterMoonrise(state);
  expect(sky.gravityReading('How far apart are Io and Europa?')).toContain('10° apart');
  expect(sky.gravityReading('How far apart are Europa and Ganymede?')).toContain('85° apart');
  expect(sky.gravityReading('Which moon raises the strongest tide on it?', 'io')).toContain('Europa raised a stronger direct tide than Ganymede');
  expect(sky.gravityReading('How strong is the pull between Io and Europa?')).toContain('equal and opposite');
  expect(sky.gravityReading('How far apart are Callisto and Europa?')).toBeUndefined();
  expect(sky.gravityReading('Show the pull between Io and Europa')).toBeUndefined();
  expect(sky.gravityReading('Is Io stretching?')).toBeUndefined();
  expect(state.turn).toBe(0);
  for (let i = 0; i < 4800; i++) sky.advance(.1);
  expect(sky.gravityReading('How far apart are Io and Europa?')).toContain('52° apart');
});
