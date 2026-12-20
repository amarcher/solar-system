import { it, expect } from 'vitest';
import { Matrix3, Vector3, Vector4 } from 'three';
import { JovianLightning, lightningRequest } from './lightning';

const frame = new Matrix3();
const eye = new Vector3(0, 1.017, 0);
const turned = new Matrix3().set(-1, 0, 0, 0, 1, 0, 0, 0, -1);

it('advects each illuminated bank with the wind instead of following the viewer', () => {
  const event = new JovianLightning(false);
  const out = new Vector4();
  event.sample(out, eye, frame, 10, false);
  expect(out.w).toBe(0);
  const initial = out.toArray().slice(0, 3);
  event.sample(out, new Vector3(0.1, 1, 0), turned, 11.1, false);
  expect(out.toArray().slice(0, 3)).toEqual(initial);
  expect(out.w).toBeCloseTo(1);
  expect(new Vector3(...initial).length()).toBeCloseTo(100.54);
  event.sample(out, eye, turned, 18, false);
  expect(out.w).toBe(0);
  expect(out.z).toBeGreaterThan(0);
});

it('holds reduced motion steady and advances gradually over several cycles', () => {
  const steady = new JovianLightning(true),
    running = new JovianLightning(false);
  const a = new Vector4(),
    b = new Vector4();
  steady.sample(a, eye, frame, 0, false);
  steady.sample(b, eye, turned, 60, false);
  expect(a).toEqual(b);
  let prior = 0,
    peaks = 0;
  for (let i = 0; i < 60 * 32; i++) {
    running.sample(b, eye, frame, i / 60, false);
    if (prior < 0.99 && b.w >= 0.99) peaks++;
    expect(Math.abs(b.w - prior)).toBeLessThan(0.027);
    prior = b.w;
  }
  expect(peaks).toBe(4);
});

it('separates questions from deliberate changes', () => {
  expect(lightningRequest('Can we see some lightning?')).toBe('on');
  expect(lightningRequest('Is the lightning real?')).toBe('explain');
  expect(lightningRequest('Turn off the lightning')).toBe('off');
  expect(lightningRequest('Do not show lightning')).toBeUndefined();
  expect(lightningRequest('Show lightning on Earth')).toBeUndefined();
});
