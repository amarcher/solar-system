import { moonFraming } from '../features/pilot/moonLaunch';
import { ioPlainsSite } from '../features/pilot/ioEruption';
import { Raycaster, Matrix4, Quaternion, Vector3, Object3D } from 'three';
import { advanceFlight, siteCruise } from '../features/pilot/flight';
import type { Companion } from '../features/pilot/galileanSky';
import { groundHeight, siteUp, toSite } from '../features/pilot/relief';

// Flight uses +X forward and +Z up. WebXR uses -Z forward and +Y up.
// Keep the tracked pose intact. Parallel transport moves the origin only.
const axes = new Matrix4().makeBasis(new Vector3(-0.8, -0.6, 0), new Vector3(0, 0, 1), siteUp);
const body = new Quaternion().setFromRotationMatrix(axes);
const headset = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0)),
);

export type MoonSpot = {
  id: Companion;
  normal: Vector3;
  view?: { bearing: Vector3; clearance: number };
};

// The local direction stays fixed to the spinning mesh. The world-space
// contact (or headset midpoint) is only valid for the frame that supplied it.
export function moonSpot(id: Companion, contact: Vector3, center: Vector3, rotation: Quaternion): MoonSpot {
  const normal = contact.clone().sub(center).applyQuaternion(rotation.clone().invert()).normalize();
  return { id, normal };
}

export function saveMoonView(
  id: Companion,
  eye: Vector3,
  heading: Vector3,
  center: Vector3,
  rotation: Quaternion,
  radius: number,
): MoonSpot {
  const spot = moonSpot(id, eye, center, rotation);
  const bearing = heading.clone().applyQuaternion(rotation.clone().invert()).projectOnPlane(spot.normal);
  const ground = groundHeight(toSite(spot.normal, new Vector3()), id);
  const clearance = Math.max(0.0005, eye.distanceTo(center) / radius - 1 - ground);
  return { ...spot, view: { bearing, clearance } };
}

// Evaluate the same stationary pose as entry without moving the XR origin.
export function markedView(mark: MoonSpot, center: Vector3, rotation: Quaternion, radius: number) {
  const view = new Object3D();
  const anchor = moonSite(mark.id, new Vector3(), new Vector3(0, 0, -1), mark);
  anchor.update(view, center, rotation, radius, 0);
  return view;
}

export function moonSite(id: Companion, head: Vector3, facing: Vector3, mark?: MoonSpot) {
  const site = id === 'io' ? ioPlainsSite() : siteUp;
  const spot = mark?.id === id ? mark : undefined;
  // Frame both the vent and Jupiter only on the default arrival.
  const bearing = id === 'io' && !spot
    ? new Vector3(-1, 0, 0).applyAxisAngle(site, moonFraming.io.yaw)
    : spot?.view?.bearing;
  const cruise = siteCruise(id, spot?.normal ?? site, bearing, spot?.view?.clearance ?? 0.002);
  cruise.clearance = 0.002;
  cruise.throttle = 0.14;
  cruise.tilt = 1;
  const aim = { cruise, yaw: 0, pitch: 0, zoom: 1 };
  const offset = head.clone();
  const yaw = Math.hypot(facing.x, facing.z) < 0.1 ? 0 : Math.atan2(facing.x, -facing.z);
  const align = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  const turn = new Quaternion(),
    vector = new Vector3();
  return {
    id,
    cruise,
    steer(move: boolean, direction: Vector3) {
      if (move && (cruise.moving || Math.hypot(direction.x, direction.z) < 0.2)) return false;
      if (move) aim.yaw = yaw - Math.atan2(direction.x, -direction.z);
      cruise.moving = move;
      cruise.speed = 0;
      return true;
    },
    update(origin: Object3D, center: Vector3, rotation: Quaternion, radius: number, delta: number) {
      advanceFlight(id, aim, delta);
      // In this miniature landscape the moon radius spans 3,000 room metres.
      const scale = radius / 3000;
      origin.quaternion
        .copy(rotation)
        .multiply(body)
        .multiply(turn.fromArray(cruise.orientation))
        .multiply(headset)
        .multiply(align);
      origin.position
        .copy(center)
        .addScaledVector(vector.set(0, 1, 0).applyQuaternion(origin.quaternion), radius * (1 + cruise.height))
        .addScaledVector(vector.copy(offset).applyQuaternion(origin.quaternion), -scale);
      return scale;
    },
  };
}

// XR rays are in reference-space metres. Intersect only the rendered terrain
// in scene units, then retain the hit in the rotating moon frame.
export function terrainMark(terrain: Object3D, origin: Object3D, position: Vector3, orientation: Quaternion) {
  const start = origin.localToWorld(position.clone());
  const direction = new Vector3(0, 0, -1).applyQuaternion(orientation).transformDirection(origin.matrixWorld);
  const ray = new Raycaster(start, direction);
  const hit = ray.intersectObjects(terrain.children, false)[0];
  return hit && terrain.worldToLocal(hit.point);
}

// Save room-forward, independent of where the user is looking. Transport
// it along the short arc so neither confirmation nor Back steers the head.
export function stepOnMoon(
  id: Companion,
  origin: Object3D,
  head: Vector3,
  mark: Vector3,
  center: Vector3,
  rotation: Quaternion,
  radius: number,
) {
  const forward = new Vector3(0, 0, -1);
  const previous = saveMoonView(
    id,
    origin.localToWorld(head.clone()),
    forward.clone().applyQuaternion(origin.quaternion),
    center,
    rotation,
    radius,
  );
  const normal = mark.clone().normalize();
  const bearing = previous
    .view!.bearing.clone()
    .applyQuaternion(new Quaternion().setFromUnitVectors(previous.normal, normal));
  const anchor = moonSite(id, head, forward, { id, normal, view: { bearing, clearance: 0.002 } });
  return { anchor, previous };
}
