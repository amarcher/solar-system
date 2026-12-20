import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Background, backgroundScale } from './background';
import { planetRingOuterMultiplier } from '../utils/planetExtent';

it('bounds the projected ring system across phone and desktop views and clears it on pullback', () => {
  const frame = new Background();
  const eye = new Vector3();
  const forward = new Vector3(0, 0, -1);
  const saturn = new Vector3(0, 0, -4);
  const extent = planetRingOuterMultiplier('saturn');
  expect(extent).toBeGreaterThan(2);
  for (const focal of [2.14, 4.65]) {
    frame.begin(0, eye, forward, focal);
    frame.place('saturn', saturn, 1);
    const local = frame.scale('saturn');
    expect((local * extent * focal) / 4).toBeCloseTo(0.029, 9);
    expect(frame.scale('earth')).toBe(1);
    expect((frame.padding('saturn', 390) * local * focal * 390) / 8).toBeCloseTo(18);
    frame.begin(0.5, eye, forward, focal);
    frame.place('saturn', saturn, 1);
    expect(frame.scale('saturn')).toBeCloseTo((local + 1) / 2);
    frame.begin(1, eye, forward, focal);
    expect(frame.scale('saturn')).toBe(1);
    expect(frame.padding('saturn', 390)).toBe(0);
    expect(saturn.toArray()).toEqual([0, 0, -4]);
  }
});

it('uses one size for the entire room and leaves the focused family alone', () => {
  const frame = new Background();
  frame.begin(0, new Vector3(), null, 1.4);
  frame.place('venus', new Vector3(3, 0, 4), 0.5);
  frame.place('mars', new Vector3(0, -5, 0), 0.5);
  expect(frame.scale('venus')).toBe(frame.scale('mars'));
  expect(frame.rayRadius('venus')).toBeCloseTo(0.08);
  expect(frame.scale('moon')).toBe(1);
  expect(frame.rayRadius('moon')).toBe(0);
});

it('keeps matrices invertible at the camera plane and never magnifies distant specks', () => {
  expect(backgroundScale(0, 1, 2, 0)).toBeGreaterThan(0);
  expect(backgroundScale(-2, 2, 2, 0, true)).toBeCloseTo(0.0195);
  expect(backgroundScale(1000, 0.1, 2, 0)).toBe(1);
});
