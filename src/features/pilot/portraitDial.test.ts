import { expect, it } from 'vitest';
import { Group, Vector3 } from 'three';
import { ResonanceClock } from './alignment';
import { placeDial, portraitDial } from './portraitDial';
import { phaseAt } from './orbitDrag';

it('turns through zero, snaps close to a quarter turn and unwinds the same count', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(30, 8);
  const dial = portraitDial(clock, 'ganymede', Math.PI);
  dial.move(-0.004, -1);
  expect(clock.current).toBeCloseTo(6);
  expect(clock.completedOrbits('io')).toBe(2);
  expect(clock.mapSweep('io')).toBeCloseTo(2 * Math.PI);
  expect(clock.mapSweep('europa')).toBeCloseTo(Math.PI);
  dial.move(-1, 0);
  clock.endScrub();
  expect(clock.lapElapsed).toBeCloseTo(8);
  expect(clock.current).toBeCloseTo(30);
  expect(clock.turning).toBeUndefined();
  expect(clock.held).toBe(true);
});

it('turns an eccentric clock at the grabbed offset and ignores crossings of the center', () => {
  const clock = new ResonanceClock();
  clock.figures.io.eccentricity = 0.09;
  const dial = portraitDial(clock, 'io', Math.PI / 2);
  dial.move(-1, 0);
  expect(clock.current).toBeCloseTo(phaseAt('io', 0, Math.PI / 2, 0.09));
  const t = clock.current;
  dial.move(0.05, 0.05);
  dial.move(1, 0);
  expect(clock.current).toBe(t);
  clock.endScrub();
  clock.advance(0.05);
  expect(clock.current).toBeCloseTo(t + 0.05);
});

it('taps the nearest available occurrence on a bounded lap', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(0, 0);
  portraitDial(clock, 'io', -Math.PI / 2).tap();
  expect(clock.lapElapsed).toBeCloseTo(6);
  clock.restoreLap(0, 32);
  portraitDial(clock, 'io', Math.PI / 2).tap();
  expect(clock.lapElapsed).toBeCloseTo(26);
  expect(clock.held).toBe(true);
});

it('fits the hit surface to the projected limb from a tilted viewpoint', () => {
  const frame = new Group();
  const eye = new Vector3(-3, 1, 4);
  placeDial(frame, eye.clone());
  const tangent = frame.localToWorld(new Vector3(1, 0, 0));
  expect(tangent.length()).toBeCloseTo(1);
  expect(tangent.dot(eye.sub(tangent))).toBeCloseTo(0);
  placeDial(frame, new Vector3(0, 0.8, 0));
  expect(frame.visible).toBe(false);
});
