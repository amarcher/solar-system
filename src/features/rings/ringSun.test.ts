import { expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { angularRadius, RingVisit } from './edge';
import { solarClearance, entrySun } from './ringSun';
import { polarRadius } from './rain';

it('matches the equatorial and polar limbs of the rendered oblate globe', () => {
  const k = Math.tan(angularRadius);
  expect(solarClearance(new Vector3(k, 0, -1))).toBeCloseTo(0, 10);
  expect(solarClearance(new Vector3(0, k * polarRadius, -1))).toBeCloseTo(0, 10);
  expect(solarClearance(new Vector3(0, k, -1))).toBeGreaterThan(0);
  expect(solarClearance(new Vector3(0, 0, 1))).toBeGreaterThan(0);
});

it('preserves height, heading and ice motion, pauses the crossing, then returns to the same Sun', () => {
  const v = new RingVisit(false);
  const back = vi.fn();
  v.rendered();
  expect(v.command('Can we enter Saturn’s shadow?', back)).toContain('Moving');
  let partial = 0;
  for (let i = 0; i < 400; i++) {
    const before = v.sun.light;
    v.advance(1 / 60, false);
    expect(v.sun.light).toBeLessThanOrEqual(before);
    if (v.sun.light > 0 && v.sun.light < 1) partial++;
    expect(v.sun.direction.y).toBe(entrySun.y);
    if (i === 180) {
      v.command('pause', back);
      const held = v.sun.phase;
      v.advance(0.05, false);
      expect(v.sun.phase).toBe(held);
      v.command('resume', back);
    }
  }
  expect(partial).toBeGreaterThan(6);
  expect(v.sun.light).toBe(0);
  expect(v.seconds).toBeCloseTo(400 / 60);
  expect([v.height, v.angle, v.pitch]).toEqual([10, 0.12, -0.11]);
  expect(v.command('Why did the ice go dark?', back)).toContain('blocking');
  expect(v.command('Restore sunlight', back)).toContain('Returning');
  for (let i = 0; i < 110; i++) v.advance(0.06, false);
  expect(v.sun.direction.distanceTo(entrySun)).toBeLessThan(1e-9);
  expect(back).not.toHaveBeenCalled();
});

it('keeps the light comparison local and snaps for reduced motion or a held frame', () => {
  const v = new RingVisit(true);
  v.command('Enter the shadow', vi.fn());
  expect(v.sun.light).toBe(0);
  expect(v.paused).toBe(true);
  const flight = new RingVisit(false);
  flight.flyIn();
  flight.command('Enter the shadow', vi.fn());
  expect(flight.sun.shadow).toBe(false);
  flight.command('Skip approach', vi.fn());
  flight.command('Pause', vi.fn());
  flight.selectShadow();
  expect(flight.sun.light).toBe(0);
  flight.flyIn();
  expect(flight.sun.light).toBe(1);
});
