import { expect, it } from 'vitest';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { getCelestialRotation } from '../astronomy/AstronomyService';
import { celestialRotationMatrix } from '../astronomy/celestialCoordinates';
import {
  flightView,
  createView,
  FOCUS_PLACEMENT,
  FOCUS_RADIUS_METERS,
  focusScale,
  roomPosition,
} from './arPlacement';
import { Observatory } from './observatory';
import { ascentCommand, ascentDescription, climb, descend, skyTravelTime, skyAscent, skyRadius } from './skyAscent';

it('preserves the departing compass, sun altitude and selected light before framing Explore', async () => {
  const model = new Observatory({ latitude: 51.48, longitude: -0.001, elevation: 0 });
  await model.start(new Date('2026-12-17T01:30:00Z'));
  model.yaw = 0.21;
  const up = new Vector3(0, 1, 0);
  const bearing = model.yaw + model.bearing * MathUtils.DEG2RAD;
  const horizon = celestialRotationMatrix(
    getCelestialRotation('horizon', new Date(model.time), model.site),
    'horizon',
  );
  const heading = new Vector3(0, 0, -1).applyMatrix4(horizon).applyAxisAngle(up, bearing);
  const sun = model.sky.find((b) => b.id === 'sun')!;
  const head = new Vector3(0.1, 1.55, -0.35);
  for (const target of model.up) {
    const gaze = target.direction.clone().applyAxisAngle(up, bearing);
    const route = skyAscent(model, target.id, gaze);
    expect(descend(skyAscent(model,target.id)).direction.distanceTo(gaze)).toBeLessThan(1e-8);
    expect(route.direction.distanceTo(gaze)).toBeLessThan(1e-8);
    const equator = new Vector3(0, 0, -1)
      .applyAxisAngle(new Vector3(1, 0, 0), -23.44 * MathUtils.DEG2RAD)
      .applyQuaternion(route.stars);
    expect(equator.distanceTo(heading)).toBeLessThan(1e-8);
    expect(route.basis.light.dot(route.basis.up)).toBeCloseTo(sun.direction.y, 9);
    const to = createView();
    to.scale = focusScale(2);
    to.turn.copy(new Quaternion().setFromAxisAngle(up, 0.5));
    to.anchor.copy(head).addScaledVector(gaze, FOCUS_PLACEMENT.distance);
    let last = Infinity;
    for (let i = 0; i <= 180; i++) {
      to.focus.set(Math.cos(i * 0.006), 0, Math.sin(i * 0.006));
      const view = climb(route, to, head, i / 180, createView());
      const offset = roomPosition(view, to.focus).sub(head);
      expect(offset.length()).toBeLessThan(last);
      last = offset.length();
      if (i === 0) expect(FOCUS_RADIUS_METERS / last).toBeCloseTo(skyRadius(target.id) / 150, 9);
      expect(offset.normalize().distanceTo(gaze)).toBeLessThan(1e-8);
      expect(view.turn.equals(to.turn)).toBe(true);
    }
    expect(route.point.distanceTo(to.anchor)).toBeLessThan(1e-8);
    const down = descend(route);
    expect(down.descending).toBe(true);
    expect(route.descending).toBe(false);
    expect(ascentDescription(down, target.id)).toContain('Descending');
    const seconds = 2.8;
    let elapsed = seconds;
    const moved = to.anchor.clone().lerp(head, 0.25);
    to.anchor.copy(moved);
    const arriving = createView();
    climb(down, to, head, 1, arriving);
    expect(arriving.anchor.distanceTo(moved)).toBeLessThan(1e-8);
    expect(skyTravelTime(down, elapsed, -1, seconds)).toBe(elapsed);
    expect(skyTravelTime({ ...down, held: true }, elapsed, 10, seconds)).toBe(elapsed);
    for (let frame = 0; frame < 500 && elapsed > 0; frame++) {
      const next = skyTravelTime(down, elapsed, frame === 0 ? 3 : 1 / 72, seconds);
      expect(elapsed - next).toBeLessThan(0.04);
      elapsed = next;
      climb(down, to, head, elapsed / seconds, arriving);
      expect(arriving.anchor.clone().sub(head).normalize().distanceTo(gaze)).toBeLessThan(1e-8);
    }
    expect(elapsed).toBe(0);
    expect(FOCUS_RADIUS_METERS / arriving.anchor.distanceTo(head)).toBeCloseTo(skyRadius(target.id) / 150, 9);
    expect(ascentDescription(route, target.id)).not.toMatch(/51\.48/);
  }
});
it('distinguishes ascent, marking, holding and asking for information', () => {
  expect(ascentCommand('Stella, can we rise above Earth?')).toBe('rise');
  expect(ascentCommand('Where did we start?')).toBe('mark');
  expect(ascentCommand('Hide the marker')).toBe('hide');
  expect(ascentCommand('Take me down to my launch site')).toBe('descend');
  expect(ascentCommand('Resume the descent')).toBe('resume');
  expect(ascentCommand('Pause the ascent')).toBe('pause');
  expect(ascentCommand('Continue')).toBe('resume');
  expect(ascentCommand('What are the lights?')).toBe('info');
  expect(ascentCommand('Why did the Moon rise above Earth?')).toBeUndefined();
});

it('uses the exact moving focus even after a clock jump left an extreme starting scale', () => {
  const from = createView(),
    to = createView();
  from.focus.set(1e25, 0, 1e26);
  from.scale = 1e26;
  to.focus.set(-12, 0, -16);
  to.scale = focusScale(0.9);
  const point = new Vector3(0, 1.6, 0);
  const arc = new Vector3(3, 0, 0);
  expect(flightView(from, to, 1, arc, point, createView())).toEqual(to);
  to.focus.set(-12.1, 0, -15.9);
  expect(flightView(from, to, 1, arc, point, createView())).toEqual(to);
});
