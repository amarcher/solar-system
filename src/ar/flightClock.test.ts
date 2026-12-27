import { expect, it } from 'vitest';
import { flightClock } from './flightClock';

it('uses presentation intervals independently of callback jitter and refresh changes', () => {
  const step = flightClock();
  const session = {visibilityState:'visible'} as const;
  const tick = (predictedDisplayTime: number, dt: number) => step({session, predictedDisplayTime}, dt);
  expect(tick(100, .3)).toBe(0);
  expect(tick(114, .023)).toBe(.014);
  expect(tick(128, .005)).toBe(.014);
  expect(tick(128, .005)).toBe(0);
  expect(tick(139, .017)).toBe(.011);
  expect(tick(167, .019)).toBe(.028);
  expect(tick(220, .053)).toBe(.05);
  expect(tick(17672, 17.452)).toBe(0);
  expect(tick(17686, .013)).toBe(.014);
});

it('holds on blur, resumption and session replacement', () => {
  const step = flightClock();
  const session: { visibilityState: XRSession['visibilityState'] } = { visibilityState: 'visible' };
  const tick = (predictedDisplayTime:number) => step({session,predictedDisplayTime}, .01);
  tick(10);
  expect(tick(20)).toBe(.01);
  session.visibilityState = 'visible-blurred';
  expect(tick(30)).toBe(0);
  session.visibilityState = 'visible';
  expect(tick(80)).toBe(0);
  expect(tick(90)).toBe(.01);
  expect(step({session:{...session},predictedDisplayTime:100},.01)).toBe(0);
});

it('falls back on runtimes without predictions and leaves window time uncapped', () => {
  const step = flightClock();
  const session = {visibilityState:'visible'} as const;
  expect(step({session}, .05)).toBe(0);
  expect(step({session}, .014)).toBe(.014);
  expect(step({session,predictedDisplayTime:NaN}, -2)).toBe(0);
  expect(step({session}, 17)).toBe(0);
  expect(step(undefined, .12)).toBe(.12);
  expect(step({session}, .012)).toBe(0);
});

it('keeps moving on slow continuous frames without catching up after suspension', () => {
  const step = flightClock();
  const session = { visibilityState: 'visible' } as const;
  const tick = (predictedDisplayTime: number) => step({session, predictedDisplayTime}, .6);
  tick(0);
  for (let i = 1; i <= 60; i++) expect(tick(i * 600)).toBe(.05);
  expect(tick(41000)).toBe(0);
  expect(tick(41600)).toBe(.05);
});
