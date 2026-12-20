import { expect, it, vi } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { liftRadius, liftRequest, SkyLift } from './skyLift';

const frame = {
  azimuth: -7,
  polar: 2.1,
  zoom: 96,
  time: 123,
  selected: 'saturn',
  site: { latitude: 20, longitude: -40, elevation: 0 },
  labels: false,
  constellations: false,
};

it('lets the observer drag in both directions over the launch site', () => {
  const view = new SkyLift(frame, vi.fn(), vi.fn());
  const high = view.advance(frame, 0, true)!;
  expect(high.zoom).toBe(1);
  const rotation = new Quaternion();
  for (const delta of [-0.2, 0, 0.2]) {
    view.orient(rotation, high.azimuth, high.polar + delta);
    const ray = new Vector3(0, 0, -1).applyQuaternion(rotation);
    expect(ray.y).toBeCloseTo(-Math.cos(delta));
    expect(ray.z).toBeCloseTo(-Math.sin(delta) * Math.cos(frame.azimuth));
  }
  expect(view.brief).not.toContain('-40');
});

it('can reverse an unfinished rise and recover the telescope', async () => {
  const finish = vi.fn();
  const view = new SkyLift(frame, finish, vi.fn());
  let pose = view.advance(frame, 0, false)!;
  for (let i = 0; i < 90; i++) pose = view.advance(pose, 1 / 60, false)!;
  expect(view.height).toBeGreaterThan(0);
  view.move('down');
  const last = view.advance(pose, 0, true)!;
  expect(last.zoom).toBeCloseTo(frame.zoom);
  expect(last.polar).toBeCloseTo(frame.polar);
  expect(view.height).toBe(0);
  await Promise.resolve();
  expect(finish).toHaveBeenCalledWith(null);
});

it('continues along the sky direction without descending', async () => {
  const finish = vi.fn();
  const view = new SkyLift(frame, finish, vi.fn());
  const high = view.advance(frame, 0, true)!;
  view.move('continue', { azimuth: 90, altitude: 30 });
  const last = view.advance(high, 0, true)!;
  const rotation = new Quaternion();
  view.orient(rotation, last.azimuth, last.polar);
  expect(new Vector3(0, 0, -1).applyQuaternion(rotation).y).toBeCloseTo(0.5);
  expect(view.height).toBe(1);
  await Promise.resolve();
  expect(finish).toHaveBeenCalledWith('saturn');
});

it('fits portrait views and distinguishes rising from a rise prediction', () => {
  expect(liftRadius(1, 0.5, 50)).toBeGreaterThan(liftRadius(1, 1.5, 50));
  expect(liftRequest('Stella, can we rise above Earth?')).toBe('up');
  expect(liftRequest('When does Jupiter rise?')).toBeUndefined();
  expect(liftRequest('Mark my launch site')).toBe('mark');
});

it('arrives over the chosen site and hands back the local horizon exactly once', async () => {
  const finish = vi.fn();
  const view = new SkyLift(frame, finish, vi.fn());
  view.arrive();
  expect(view.marker).toBe(true);
  expect(view.height).toBe(1);
  const first = view.advance(frame, 0, false)!;
  const rotation = new Quaternion();
  view.orient(rotation, first.azimuth, first.polar);
  expect(new Vector3(0, 0, -1).applyQuaternion(rotation).y).toBeCloseTo(-1);
  for (let i = 0; i < 200; i++) {
    const before = view.height;
    view.advance(first, 1 / 60, false);
    expect(view.height).toBeLessThanOrEqual(before);
  }
  await Promise.resolve();
  expect(view.height).toBe(0);
  expect(finish).toHaveBeenCalledExactlyOnceWith(null);
});
