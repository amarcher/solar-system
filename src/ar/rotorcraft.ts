import { Vector3, type Object3D } from 'three';
import type { Inspection } from '../features/dragonfly/inspection';
import { lander } from '../features/pilot/titan';
import { anchorInFront } from './arPlacement';

export function roomDragonfly(head: Vector3, forward: Vector3, inspection?: Inspection) {
  const anchor = anchorInFront(head, forward, { distance: 1.15, drop: 0.19 });
  const right = new Vector3(head.z - anchor.z, 0, anchor.x - head.x).normalize();
  const bearing = Math.atan2(-right.z, right.x);
  return {
    anchor, right, bearing,
    yaw: inspection ? lander.yaw - inspection.yaw : 1.08,
    pitch: inspection ? inspection.elevation - Math.atan2(.19, 1.15) : .32,
    zoom: 1,
  };
}
export type RoomCraft = ReturnType<typeof roomDragonfly>;
export type CraftStatus = 'loading' | 'ready' | 'failed';

// Pitch about the viewer's right, never the vehicle's nose. Keep the
// horizon level as the visitor turns the miniature to inspect another side.
export function orientCraft(rig: Object3D, craft: RoomCraft) {
  rig.rotation.set(craft.pitch, craft.bearing, 0, 'YXZ');
  rig.rotateY(craft.yaw);
}

export function craftGrip() {
  const center = new Vector3(),
    offset = new Vector3();
  let yaw = 0,
    pitch = 0,
    zoom = 1,
    span = 0,
    x = 0,
    y = 0;
  return (craft: RoomCraft, first: Vector3, second: Vector3 | undefined, regrip: boolean) => {
    if (second) {
      center.lerpVectors(first, second, 0.5);
      const distance = first.distanceTo(second);
      if (regrip || span < 0.04) {
        span = distance;
        zoom = craft.zoom;
        offset.subVectors(craft.anchor, center);
        return;
      }
      craft.zoom = Math.max(0.35, Math.min(1.85, (zoom * distance) / span));
      craft.anchor.addVectors(center, offset);
    } else {
      if (regrip) {
        yaw = craft.yaw;
        pitch = craft.pitch;
        x = first.dot(craft.right);
        y = first.y;
      }
      craft.yaw = yaw + 6 * (first.dot(craft.right) - x);
      craft.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + 6 * (y - first.y)));
    }
  };
}
