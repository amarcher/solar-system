import { Object3D, Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { callistoTrack, callistoSpan } from './callistoTrack';

it('picks only the measured portion and snaps near a tick on tap', () => {
  const frame = new Object3D();
  frame.userData.radius = 3.2;
  frame.position.set(3, 2, -2);
  frame.rotation.z = 0.7;
  frame.scale.setScalar(0.3);
  frame.updateMatrixWorld();
  const ray = new Ray(new Vector3(3, 4, 0));
  const pick = callistoTrack();
  const aim = (f: number) =>
    ray.lookAt(
      frame.localToWorld(
        new Vector3(Math.cos(f * callistoSpan), 0, -Math.sin(f * callistoSpan)).multiplyScalar(3.2),
      ),
    );
  expect(pick(frame, aim(0.51), 0.01)?.time).toBe(16);
  expect(pick(frame, aim(0.51), 0.01, 16)?.time).toBeCloseTo(16.32, 2);
  expect(pick(frame, aim(1.33), 0.01)).toBeUndefined();
  frame.visible = false;
  expect(pick(frame, aim(0.5), 0.01)).toBeUndefined();
});

it('keeps a near edge-on grab on its side of the fold', () => {
  const frame = new Object3D();
  frame.userData.radius = 1;
  const ray = new Ray(new Vector3(0, 0, -4));
  const a = callistoSpan * 0.8;
  ray.lookAt(new Vector3(Math.cos(a), 0, -Math.sin(a)));
  expect(callistoTrack()(frame, ray, 0.01, 24)?.time).toBeCloseTo(25.6, 1);
});
