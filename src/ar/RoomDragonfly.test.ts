import { it, expect } from 'vitest';
import { Object3D, Vector3 } from 'three';
import { craftGrip, orientCraft, roomDragonfly } from './rotorcraft';

it('turns across the viewer’s right axis even after facing sideways', () => {
  const head = new Vector3(3, 1.6, -2);
  const craft = roomDragonfly(head, new Vector3(1, -0.4, 0));
  const { yaw } = craft;
  const anchor = craft.anchor.clone();
  expect(anchor.x).toBeCloseTo(4.15);
  expect(anchor.y).toBeCloseTo(1.41);
  const grip = craftGrip();
  const hand = new Vector3(3.25, 1.2, -2);
  grip(craft, hand, undefined, true);
  hand.z += 0.1;
  grip(craft, hand, undefined, false);
  expect(craft.yaw - yaw).toBeCloseTo(0.6);
  expect(craft.anchor.equals(anchor)).toBe(true);
});

it('avoids jumps at handoff and bounds the size even if the hands cross', () => {
  const craft = roomDragonfly(new Vector3(), new Vector3(0, 1, 0));
  const grip = craftGrip();
  const left = new Vector3(),
    right = new Vector3();
  grip(craft, left, right, true);
  right.x = 0.2;
  grip(craft, left, right, false);
  expect(craft.zoom).toBe(1);
  right.x = 0.8;
  grip(craft, left, right, false);
  expect(craft.zoom).toBe(1.85);
  expect(craft.anchor.x).toBeCloseTo(0.3);
  right.x = 0;
  grip(craft, left, right, false);
  expect(craft.zoom).toBe(0.35);
  const before = craft.anchor.clone();
  grip(craft, left, undefined, true);
  expect(craft.anchor.equals(before)).toBe(true);
  expect(craft.yaw).toBeCloseTo(1.08);
});

it('matches the shared elevation and keeps the same side facing a visitor who turned', () => {
  const rig = new Object3D();
  const head = new Vector3(.25, 1.62, -.3);
  const view = { yaw: .62, elevation: .34, zoom: 1 };
  for (const angle of [0, .83, -1.5, Math.PI]) {
    const forward = new Vector3(-Math.sin(angle), -.2, -Math.cos(angle));
    const model = roomDragonfly(head, forward, view);
    orientCraft(rig, model);
    const normal = head.clone().sub(model.anchor).normalize().applyQuaternion(rig.quaternion.clone().invert());
    expect(Math.asin(normal.y)).toBeCloseTo(view.elevation, 7);
    expect(Math.atan2(normal.x,normal.z)).toBeCloseTo(view.yaw + .36, 7);
  }
});
