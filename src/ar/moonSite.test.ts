import { expect, it } from 'vitest';
import { Object3D, Quaternion, Vector3 } from 'three';
import { galileans, markedSkyQuestion } from '../features/pilot/galileanSky';
import { groundHeight, toSite } from '../features/pilot/relief';
import { stepOnMoon, markedView, moonSite, moonSpot, saveMoonView } from './moonSite';

it.each(galileans)('holds a tracked observer on rotating %s and follows the chosen bearing', (id) => {
  const head = new Vector3(0.6, 1.4, -0.23);
  const forward = new Vector3(0.8, 0, -0.6);
  const anchor = moonSite(id, head, forward);
  const center = new Vector3(20, -5, 44);
  const spin = new Quaternion();
  const origin = new Object3D();
  const step = () => {
    spin.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.007));
    origin.scale.setScalar(anchor.update(origin, center, spin, 0.19, 1 / 60));
    return origin
      .localToWorld(head.clone())
      .sub(center)
      .divideScalar(0.19)
      .applyQuaternion(spin.clone().invert());
  };
  const start = step();
  expect(step().distanceTo(start)).toBeLessThan(1e-10);
  const toward = forward.clone().applyQuaternion(origin.quaternion).applyQuaternion(spin.clone().invert());
  expect(toward.dot(new Vector3(-1, 0, 0))).toBeGreaterThan(0.75);
  expect(anchor.steer(true, new Vector3(0, -1, 0))).toBe(false);
  const right = new Vector3(0.6, 0, 0.8);
  const course = right.clone().applyQuaternion(origin.quaternion).applyQuaternion(spin.clone().invert());
  expect(anchor.steer(true, right)).toBe(true);
  expect(anchor.steer(true, forward)).toBe(false);
  for (let i = 0; i < 420; i++) {
    const p = step();
    expect(p.length() - 1 - groundHeight(toSite(p, new Vector3()), id)).toBeGreaterThan(0.0003);
  }
  const finish = step();
  expect(finish.clone().sub(start).dot(course)).toBeGreaterThan(0.005);
  expect(anchor.steer(false, forward)).toBe(true);
  expect(finish.distanceTo(step())).toBeLessThan(1e-10);
});

it.each(galileans)('returns to the marked %s coordinates and bearing after the globe moves', (id) => {
  const radius = 0.2;
  const normal = new Vector3(0.6, -0.7, 0.3).normalize();
  const center = new Vector3(-45, 2, 24);
  const frame = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.41);
  const touch = normal.clone().applyQuaternion(frame).multiplyScalar(radius).add(center);
  const mark = moonSpot(id, touch, center, frame);
  expect(mark.normal.distanceTo(normal)).toBeLessThan(1e-10);
  const landing = markedView(mark, center, frame, radius);
  const forward = new Vector3(0, 0, -1).applyQuaternion(landing.quaternion);
  const turned = forward.applyAxisAngle(normal.clone().applyQuaternion(frame), 1.22);
  const saved = saveMoonView(id, landing.position, turned, center, frame, radius);
  const nextFrame = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 1.74);
  const nextCenter = new Vector3(-10, 1, 48);
  const restored = markedView(saved, nextCenter, nextFrame, radius);
  const up = restored.position
    .clone()
    .sub(nextCenter)
    .normalize()
    .applyQuaternion(nextFrame.clone().invert());
  expect(up.distanceTo(normal)).toBeLessThan(1e-10);
  expect(restored.position.distanceTo(nextCenter)).toBeCloseTo(landing.position.distanceTo(center), 10);
  const heading = new Vector3(0, 0, -1)
    .applyQuaternion(restored.quaternion)
    .applyQuaternion(nextFrame.clone().invert());
  expect(heading.distanceTo(turned.applyQuaternion(frame.invert()))).toBeLessThan(1e-10);
});

it('limits the sky preview to questions about the marker', () => {
  expect(markedSkyQuestion('Stella, can I see Jupiter from there?')).toBe('Where is jupiter?');
  expect(markedSkyQuestion('Is Io visible from that spot?')).toBe('Where is io?');
  expect(markedSkyQuestion('Which moons can we see from the marked site?')).toBe(
    'Which moons are above the horizon?',
  );
  expect(markedSkyQuestion('Where is Jupiter?')).toBeUndefined();
  expect(markedSkyQuestion('Take me to that spot')).toBeUndefined();
});

it.each(galileans)('transports the room frame to a second site on %s independently of head pitch', (id) => {
  const head = new Vector3(0.32, 1.75, -0.71);
  const origin = new Object3D();
  const start = moonSite(id, head, new Vector3(1, 0, 0));
  const center = new Vector3(17, -4, 22);
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.48);
  const radius = 0.08;
  origin.scale.setScalar(start.update(origin, center, rotation, radius, 0));
  head.x += 0.56;
  const before = origin.localToWorld(head.clone());
  const room = origin.quaternion.clone();
  const mark = new Vector3(-0.63, 0.81, 0.014).normalize();
  const { anchor, previous } = stepOnMoon(id, origin, head, mark, center, rotation, radius);
  const spin = rotation.clone().invert();
  const from = before.clone().sub(center).applyQuaternion(spin).normalize();
  expect(previous.normal.distanceTo(from)).toBeLessThan(1e-9);
  const turn = new Quaternion().setFromUnitVectors(from, mark);
  const moved = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.3);
  const next = center.clone().negate();
  origin.scale.setScalar(anchor.update(origin, next, moved, radius, 0));
  const spot = origin.localToWorld(head.clone()).sub(next).applyQuaternion(moved.clone().invert());
  expect(spot.length() / radius - 1 - groundHeight(toSite(mark, new Vector3()), id)).toBeCloseTo(0.002, 8);
  expect(spot.normalize().distanceTo(mark)).toBeLessThan(1e-9);
  // A physical step changes the local vertical on a curved moon.
  // Preserve the projection of room-forward onto that tangent plane.
  const forward = new Vector3(0, 0, -1).applyQuaternion(room).applyQuaternion(spin).projectOnPlane(from).normalize();
  const heading = () => new Vector3(0, 0, -1).applyQuaternion(origin.quaternion);
  expect(heading().distanceTo(forward.clone().applyQuaternion(turn).applyQuaternion(moved))).toBeLessThan(1e-9);
  head.z -= 0.6;
  const back = moonSite(id, head, new Vector3(0, 0, -1), previous);
  back.update(origin, center, rotation, radius, 0);
  expect(origin.localToWorld(head.clone()).distanceTo(before)).toBeLessThan(1e-9);
  expect(heading().distanceTo(forward.applyQuaternion(rotation))).toBeLessThan(1e-9);
});
