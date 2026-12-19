import { expect, it } from 'vitest';
import { advanceWash, sandRequest, washPaths, washState } from './washField';
import { advanceRotors, rotorMotion } from './rotors';
import { pad } from './scout';
import { duneHeight } from '../pilot/titan';

it('keeps explanations separate from an explicit experiment', () => {
  expect(sandRequest('test the sand')).toBe('start');
  expect(sandRequest('less rotor wash')).toBe('gentle');
  expect(sandRequest('speed up the rotors')).toBe('strong');
  expect(sandRequest('end the sand experiment')).toBe('stop');
  expect(sandRequest('is this dust real')).toBe('explain');
  for (const q of ['do not test the sand', 'is the wind stronger', 'fly', 'stop', 'more', 'start'])
    expect(sandRequest(q)).toBeUndefined();
});

it('follows rotor speed, freezes on pause, and settles after ascent or shutdown', () => {
  for (const hz of [30, 72, 120]) {
    const s = washState(),
      m = rotorMotion();
    const run = (goal: number, height = 0) => {
      for (let i = 0; i < 3 * hz; i++) {
        advanceRotors(m, goal > 0, 1 / hz, 0, goal);
        advanceWash(s, 1 / hz, m.speed, height);
      }
    };
    run(1);
    expect(s.strength).toBeGreaterThan(0.98);
    const held = { ...s };
    advanceWash(s, 0, 0, 2);
    expect(s).toEqual(held);
    run(0.52);
    expect(s.strength).toBeCloseTo(0.52 ** 2, 3);
    run(1, 3);
    expect(s).toEqual(washState());
    run(1);
    run(0);
    expect(s).toEqual(washState());
  }
});

it('pins all paths to the same dune surface and disperses grains beyond the four hubs', () => {
  const paths = washPaths();
  expect(paths).toEqual(washPaths());
  const distance = (fine: boolean) =>
    Math.max(...paths.filter((p) => p.fine === fine).map((p) => p.end.distanceTo(pad)));
  expect(distance(true)).toBeGreaterThan(distance(false));
  for (const { start, mid, end } of paths) {
    for (const p of [start, mid, end]) expect(p.y).toBe(duneHeight(p.x, p.z));
  }
});
