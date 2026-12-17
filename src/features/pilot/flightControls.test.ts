import { it, expect } from 'vitest';
import { advanceFlight, launch } from './flight';
import { advanceGlance, glance } from './flightControls';
import { neutral, type Aim } from './model';
import { shoreline } from './coastalGuide';

it.each(['titan', 'europa', 'moon', 'jupiter'])(
  'keeps the %s course through interrupted glances',
  (world) => {
    const straight: Aim = { ...neutral(), yaw: 0.42, mare: true, cruise: launch(world, true) };
    const eye = structuredClone(straight);
    for (let i = 0; i < 360; i++) {
      if (i === 1) glance(eye, 'look-left');
      if (i === 30) glance(eye, 'look-behind');
      if (i === 130) {
        expect(Math.cos(eye.yaw - straight.yaw)).toBeCloseTo(-1);
        glance(eye, 'look-right');
      }
      if (i === 230) {
        expect(Math.sin(eye.yaw - straight.yaw)).toBeCloseTo(-1);
        glance(eye, 'look-ahead');
      }
      const prev = eye.yaw;
      advanceGlance(eye, 1 / 60);
      expect(Math.acos(Math.cos(eye.yaw - prev))).toBeLessThan(0.09);
      advanceFlight(world, eye, 1 / 60);
      advanceFlight(world, straight, 1 / 60);
    }
    expect(eye.course).toBeUndefined();
    expect(eye.glance).toBeUndefined();
    expect(eye.cruise).toEqual(straight.cruise);
  },
);

it('starts a shoreline approach with the incoming velocity while looking sideways', () => {
  const aim: Aim = { ...neutral(), mare: true, cruise: launch('titan', true) };
  for (let i = 0; i < 90; i++) advanceFlight('titan', aim, 1 / 60);
  glance(aim, 'look-right');
  advanceGlance(aim, 2);
  const approach = shoreline(aim, false)!;
  expect(approach.course).toBeUndefined();
  advanceFlight('titan', approach, 0.01);
  expect(approach.cruise!.east).toBeCloseTo(aim.cruise!.east, 3);
  expect(approach.cruise!.south).toBeLessThan(aim.cruise!.south);
});

it('turns to the mirror direction without steering, including across the yaw wrap', () => {
  const aim: Aim = { ...neutral(), mare: true, cruise: launch('titan', true), yaw: 6.2, pitch: 1 };
  const course = structuredClone(aim);
  glance(aim, 'look-glint');
  expect(Math.abs(aim.glance!.delta)).toBeLessThan(0.4);
  for (let i = 0; i < 100; i++) {
    advanceGlance(aim, 1 / 60);
    advanceFlight('titan', aim, 1 / 60);
    advanceFlight('titan', course, 1 / 60);
  }
  expect(aim.cruise).toEqual(course.cruise);
  expect(aim.yaw - 2 * Math.PI).toBeCloseTo(Math.atan2(.26, .94));
  expect(aim.pitch - .095).toBeCloseTo(-Math.atan2(.24, Math.hypot(.26, .94)));
  glance(aim, 'look-ahead');
  advanceGlance(aim, 2);
  expect(aim.yaw).toBe(course.yaw);
  expect(aim.course).toBeUndefined();
});
