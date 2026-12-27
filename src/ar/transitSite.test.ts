import { expect, it } from 'vitest';
import { Object3D, Quaternion, Vector3 } from 'three';
import { eyeHeight, siteUp } from '../features/pilot/relief';
import { getMoonById } from '../data/moons';
import { moonVisualRadius } from '../utils/moonFraming';
import { transitRequest } from '../features/pilot/ioTransit';
import { transitSite } from './transitSite';

it('keeps the cone tip at the original tracked head position as Europa revolves, with room to lean', () => {
  const radius = moonVisualRadius(getMoonById('europa')!.diameter);
  const head = new Vector3(0.16, 1.65, -0.22);
  const facing = new Vector3(0.8, 0, -0.6);
  const anchor = transitSite(head, facing);
  const origin = new Object3D();
  for (let i = 0; i < 24; i++) {
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (i * Math.PI) / 12);
    const center = new Vector3(3, 0, 0).applyQuaternion(rotation);
    const tip = siteUp
      .clone()
      .multiplyScalar(eyeHeight('europa') * radius)
      .applyQuaternion(rotation)
      .add(center);
    origin.scale.setScalar(anchor.update(origin, center, rotation, radius, 1 / 60));
    expect(origin.localToWorld(head.clone()).distanceTo(tip)).toBeLessThan(1e-10);
    const leaning = head.clone().addScaledVector(facing, 0.15);
    expect(origin.localToWorld(leaning).distanceTo(tip) / origin.scale.x).toBeCloseTo(0.15, 8);
    const up = siteUp.clone().applyQuaternion(rotation);
    const toward = center.clone().negate().projectOnPlane(up).normalize();
    expect(facing.clone().applyQuaternion(origin.quaternion).dot(toward)).toBeCloseTo(1, 8);
  }
});

it('distinguishes a request to change perspective from a question or a replay', () => {
  expect(transitRequest('Stella, can we watch the Io transit from Europa?')).toBe('ice');
  expect(transitRequest('Show me this from the ice')).toBe('ice');
  expect(transitRequest('Why are there two shadows?')).toBe('shadows');
  expect(transitRequest('What are those dark spots on Jupiter?')).toBe('shadows');
  expect(transitRequest('Back to the model')).toBe('model');
  for (const q of [
    'How wide is Io from Europa?',
    'Pause at full transit',
    'Take me to Europa',
    'From Earth',
  ]) {
    expect(transitRequest(q)).toBeUndefined();
  }
});
