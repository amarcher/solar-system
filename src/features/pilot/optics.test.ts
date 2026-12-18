import { Vector3 } from 'three';
import { advanceFlight, launch } from './flight';
import type { Aim } from './model';
import { panToBody } from './optics';
import { expect, it } from 'vitest';
import { neutral, surfacePitch, type Place } from './model';
import { europaPitch, lensCommand, lensName, opticalScale, optics, setOptics, takeAim } from './optics';

it.each([
  ['Can we get closer on that?', 'closer'],
  ['Can we see this telescoped?', 'telescope'],
  ['Show me a panoramic view', 'wide'],
  ['Natural', 'natural'],
  ['Use the telephoto lens, please.', 'telephoto'],
  ['Zoom in', 'closer'],
  ['Go wider', 'farther'],
  ['Go back', undefined],
])('recognizes lens requests without intercepting navigation: %s', (text, result) => {
  expect(lensCommand(text)).toBe(result);
});

it('accepts panoramic links and preserves wide links', () => {
  expect(lensName('panoramic')).toBe('wide');
  expect(lensName('wide')).toBe('wide');
  expect(lensName('constructor')).toBeUndefined();
});

it('preserves the observer and the panned direction while changing surface lenses', () => {
  const place: Place = { level: 'surface', planet: 'jupiter', moon: 'europa' };
  const aim = neutral();
  setOptics(aim, place, optics.telephoto.scale);
  const composed = europaPitch(aim.zoom);
  takeAim(aim, place);
  expect(surfacePitch(true, aim.pitch, 'europa')).toBeCloseTo(composed);
  aim.pitch += 0.13;
  takeAim(aim, place);
  setOptics(aim, place, optics.telescope.scale);
  expect(surfacePitch(true, aim.pitch, 'europa')).toBeCloseTo(composed + 0.13);
  expect(opticalScale(aim, place)).toBe(optics.telescope.scale);
});

it('keeps optical zoom separate from orbital distance', () => {
  const aim = { ...neutral(), zoom: 0.72 };
  const orbit: Place = { planet: 'saturn', level: 'orbit' };
  setOptics(aim, orbit, optics.telephoto.scale);
  expect(aim.zoom).toBe(0.72);
  expect(opticalScale(aim, orbit)).toBe(optics.telephoto.scale);
});

it('turns through the short arc, yields to a drag, and leaves the flight path alone', () => {
  const start = () => ({ ...neutral(), yaw: Math.PI - 0.1, cruise: launch('europa') });
  const reference = start();
  const aim: Aim = start();
  aim.course = aim.yaw;
  aim.pan = { elapsed: 0, yaw: aim.yaw, pitch: 0 };
  const up = new Vector3(0, 1, 0),
    forward = new Vector3(0, 0, 1);
  const target = forward.clone().applyAxisAngle(up, -Math.PI + 0.1);
  for (let i = 0; i < 90; i++) {
    advanceFlight('europa', reference, 1 / 60);
    advanceFlight('europa', aim, 1 / 60);
    panToBody(aim, up, forward, target, 0.34, 1 / 60);
    expect(Math.abs(aim.yaw - Math.PI)).toBeLessThan(0.101);
    expect(aim.cruise?.orientation).toEqual(reference.cruise.orientation);
  }
  expect(aim.pan).toBeUndefined();
  expect(aim.yaw).toBeCloseTo(Math.PI + 0.1);
  aim.pan = { elapsed: 0.25, yaw: aim.yaw, pitch: 0 };
  takeAim(aim, { level: 'surface', moon: 'europa', planet: 'jupiter' });
  expect(aim.pan).toBeUndefined();
});

it('keeps turning smoothly when a moving moon crosses the rear bearing', () => {
  const aim: Aim = { ...neutral(), pan: { yaw: 0, pitch: 0, elapsed: 0, target: 'io' } };
  const up = new Vector3(0, 1, 0);
  const forward = new Vector3(0, 0, 1);
  for (let i = 0; i <= 63; i++) {
    const old = aim.yaw;
    const target = forward.clone().applyAxisAngle(up, Math.PI + (i - 32) * 0.002);
    panToBody(aim, up, forward, target, 0, 1 / 60);
    expect(Math.abs(aim.yaw - old)).toBeLessThan(0.11);
  }
  expect(aim.yaw).toBeGreaterThan(Math.PI);
  expect(aim.pan).toBeUndefined();
});

it('turns to an exposed patch on the short arc across the bearing seam', () => {
  const opening = { bearing: 0.12, altitude: 0.24 };
  const aim: Aim = { ...neutral(), yaw: Math.PI - 0.05 };
  aim.pan = { opening, elapsed: 0, yaw: aim.yaw, pitch: 0 };
  const up = new Vector3(0, 1, 0);
  const forward = new Vector3(0, 0, -1);
  const center = forward.clone().negate();
  panToBody(aim, up, forward, center, 0.34, 0.5);
  expect(aim.yaw).toBeGreaterThan(Math.PI - 0.05);
  panToBody(aim, up, forward, center, 0.34, 0.6);
  expect(aim.yaw).toBeCloseTo(Math.PI + 0.12);
  expect(aim.pitch).toBeCloseTo(-0.10);
  expect(aim.pan).toBeUndefined();
});
