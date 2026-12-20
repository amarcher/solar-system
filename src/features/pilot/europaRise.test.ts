import { expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion, Vector2, Vector3 } from 'three';
import { EuropaRise, riseRequest } from './europaRise';
import { moonVisualRadius } from '../../utils/moonFraming';
import { getMoonById } from '../../data/moons';

it('requires a deliberate ascent request', () => {
  expect(riseRequest('Stella, could we rise from Europa?')).toBe(true);
  expect(riseRequest('Lift off from the surface of Europa')).toBe(true);
  expect(riseRequest('Do not rise from Europa.')).toBe(false);
  expect(riseRequest('What would a sunrise from Europa look like?')).toBe(false);
});

it.each([0.46, 9 / 16, 1, 16 / 9])(
  'clears the turning ice, tracks Jupiter and releases to the moving overview at aspect %s',
  (aspect) => {
    const shot = new EuropaRise();
    const camera = new PerspectiveCamera(50, aspect, 0.001, 600);
    const lens = new Vector2();
    const center = new Vector3(14, 0, -11);
    const north = new Vector3(0, 1, 0);
    const moon = new Vector3();
    const body = new Quaternion();
    const radius = moonVisualRadius(getMoonById('europa')!.diameter);
    const old = new Vector3();
    let done = false;
    for (let i = 0; i < 900; i++) {
      const time = i / 30;
      const phase = Math.PI + (time * Math.PI) / 16;
      moon.set(2, 0, 0).applyAxisAngle(north, phase).add(center);
      body.setFromAxisAngle(north, phase);
      camera.position
        .set(3.8, 5.3, 0)
        .applyAxisAngle(north, time * 0.075)
        .multiplyScalar(1 / Math.min(1, aspect))
        .add(center);
      camera.lookAt(center);
      camera.fov = 50;
      const end = camera.position.clone();
      done = shot.frame(camera, lens, center, moon, body, i ? 1 / 30 : 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const target = center.clone().project(camera);
      if (i === 0) {
        expect(camera.position.distanceTo(moon)).toBeCloseTo(radius * 1.0068, 6);
        expect(shot.ink).toBe(0);
      }
      if (i) expect(old.distanceTo(camera.position)).toBeLessThan(0.32);
      old.copy(camera.position);
      expect(camera.position.distanceTo(moon)).toBeGreaterThan(radius);
      expect(Math.hypot(target.x, target.y)).toBeLessThan(0.65);
      if (done) expect(camera.position.equals(end)).toBe(true);
    }
    expect(done).toBe(true);
    expect(shot.ink).toBe(1);
  },
);

it('can pause the ascent and hand control back without waiting for orbital time', () => {
  const shot = new EuropaRise();
  const frame = () =>
    shot.frame(
      new PerspectiveCamera(),
      new Vector2(),
      new Vector3(),
      new Vector3(2, 0, 0),
      new Quaternion(),
      1 / 30,
      true,
    );
  for (let i = 0; i < 30; i++) frame();
  expect(shot.elapsed).toBe(0);
  shot.release();
  expect(frame()).toBe(false);
  for (let i = 0; i < 74; i++) frame();
  expect(frame()).toBe(true);
});
