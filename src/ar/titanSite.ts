import { pad, type ScoutFlight } from '../features/dragonfly/scout';
import type { TitanView } from './titanView';
import { passages, type Passage } from '../features/pilot/flightControls';
import { duneHit, type DuneSite } from '../features/pilot/dragonflyReturn';
import { Ray, Quaternion, Vector3 } from 'three';
import { coastalCorridor, lander, flightFloor, nearLander, titanFloor } from '../features/pilot/titan';

export type TitanSite = 'titan' | 'kraken';
export type TitanAction = 'fly' | 'hover' | 'touchdown';
export type TitanMotion = 'ground' | 'flight' | 'hover' | 'landing';

export type Saved = { x: number; z: number; height: number; motion: TitanMotion; turn: Quaternion; bearing: number; screenEye?: number };

// Preserve the terrain position on return, even if the visitor shifted
// in the room. Never resume artificial motion just by entering a scene.
export function titanAnchor(site: TitanSite, head: Vector3, forward: Vector3, saved?: Saved | TitanView, passage?: Passage) {
  const mare = site === 'kraken';
  const stop = mare && passage ? passages[passage] : undefined;
  const x = saved?.x ?? (mare && !stop ? -26 : 0),
    z = saved?.z ?? (stop ? -stop : mare ? 246 : 0);
  const yaw = Math.hypot(forward.x, forward.z) < 0.01 ? 0 : Math.atan2(forward.x, -forward.z);
  // A browser snapshot stores the scene bearing. Add it to the initial
  // headset alignment once, keeping pitch, roll and lens under XR control.
  const turn = saved && 'turn' in saved ? saved.turn.clone()
    : new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw + (saved?.yaw ?? 0));
  const offset = new Vector3(head.x, 0, head.z).applyQuaternion(turn);
  // Seated or local reference spaces can report y near zero.
  offset.y = head.y < 0.4 ? head.y - 1.35 : 0;
  // Screen altitude measures the eye. The tracked rig sits below it.
  // Never bury the rig to reproduce a low shot for a tall visitor.
  const hover = saved && ('eye' in saved ? !saved.grounded : saved.motion !== 'ground');
  const motion: TitanMotion = stop || hover ? 'hover' : 'ground';
  let height: number;
  if (saved && 'height' in saved) height = saved.height;
  else {
    const floor = titanFloor(x, z, mare);
    height = saved && hover ? Math.max(floor, saved.eye - (head.y - offset.y)) : floor + (stop ? 3 : 0);
  }
  const position = new Vector3(x, height, z).sub(offset);
  return {
    x,
    z,
    mare,
    turn,
    position,
    offset,
    height,
    motion: motion as TitanMotion,
    // Keep the simulated heading separate from room alignment. Retain
    // the original screen height until the visitor starts moving.
    bearing: saved ? ('turn' in saved ? saved.bearing : saved.yaw) : 0,
    screenEye: saved && hover ? ('eye' in saved ? saved.eye : saved.screenEye) : undefined,
    course: new Vector3(),
    speed: 0,
    vertical: 0,
  };
}

export type TitanAnchor = ReturnType<typeof titanAnchor>;

export function steerTitan(a: TitanAnchor, action: TitanAction, forward: Vector3) {
  if (a.mare && action === 'touchdown') return false;
  if (action === 'touchdown' && nearLander(a.x, a.z)) {
    a.motion = 'hover';
    a.speed = a.vertical = 0;
    return false;
  }
  if (action === 'fly') {
    if (a.motion === 'flight') return false;
    // Capture yaw only once. Looking around, including down at the controls,
    // never turns the vehicle or changes its pitch.
    const course = forward.clone().setY(0);
    if (course.lengthSq() < 0.01) return false;
    a.course.copy(course.normalize().applyQuaternion(a.turn));
    a.bearing = Math.atan2(-a.course.x, -a.course.z);
    a.screenEye = undefined;
    a.motion = 'flight';
  } else {
    if (a.motion === 'ground') return false;
    if (action === 'touchdown') a.screenEye = undefined;
    a.motion = action === 'hover' ? 'hover' : 'landing';
  }
  a.speed = a.vertical = 0;
  return true;
}

// Only the scene origin moves. The XR runtime retains eye separation,
// tracking and projection. Use a broad terrain envelope to avoid riding
// individual ripples or snapping up when the next ridge comes into view.
export function advanceTitan(a: TitanAnchor, delta: number) {
  if (a.motion === 'ground' || a.motion === 'hover') return;
  const dt = Math.min(delta, 0.05);
  const ground = titanFloor(a.x, a.z, a.mare);
  let target = ground;
  if (a.motion === 'flight') {
    let speed;
    if (a.mare) {
      // Look along a two-metre-wide corridor, allowing for tracked head
      // movement as well as the rocks in front of the centre of the rig.
      target += 3;
      let clear = 14;
      for (let d = 0; d <= 14; d += 0.5) {
        const x = a.x + a.course.x * d,
          z = a.z + a.course.z * d;
        const floor = coastalCorridor(x, z, a.course.x, a.course.z);
        target = Math.max(target, floor + 3 - 0.035 * d * d);
        if (floor > a.height - 1.2) clear = Math.min(clear, d);
      }
      // Brake before the cliff instead of jumping vertically at its foot.
      speed = Math.max(0, Math.min(3, (clear - 2) * 0.85, (a.height - ground - 0.7) * 1.8));
    } else {
      target += 4;
      for (let d = 1; d <= 14; d++) {
        const floor = flightFloor(a.x + a.course.x * d, a.z + a.course.z * d);
        target = Math.max(target, floor + 4 - 0.04 * d * d);
      }
      speed = Math.max(0, Math.min(3, (a.height - ground - 1) * 1.8, (a.height + 5 - target) * 2));
    }
    a.speed += (speed - a.speed) * (1 - Math.exp(-1.2 * dt));
    a.x += a.course.x * a.speed * dt;
    a.z += a.course.z * a.speed * dt;
  }
  const rate = Math.max(-1, Math.min(1.5, (target - a.height) * 1.4));
  a.vertical += (rate - a.vertical) * (1 - Math.exp(-6 * dt));
  a.height = Math.max(titanFloor(a.x, a.z, a.mare), a.height + a.vertical * dt);
  if (a.motion === 'landing' && a.height - ground < 0.003) {
    a.height = ground;
    a.motion = 'ground';
    a.vertical = 0;
  }
  a.position.set(a.x, a.height, a.z).sub(a.offset);
}

// A shared inspection has two locations. Preserve the original flight for
// Back and stand on the ground facing the vehicle from the selected side.
// Head tracking supplies the elevation; never import a camera tilt into VR.
export function enterTitan(view: TitanView, head: Vector3, forward: Vector3) {
  const original = titanAnchor(view.site, head, forward, view);
  if (!view.inspection) return { anchor: original };
  const { yaw } = view.inspection;
  const anchor = titanAnchor('titan', head, forward, {
    ...view, grounded: true, yaw,
    x: lander.x + 3.35 * Math.sin(yaw),
    z: lander.z + 3.35 * Math.cos(yaw),
  });
  return { anchor, previous: titanSpot(original, head) };
}

// Retain the visitor's horizontal room movement. Their current physical
// eye height and head orientation still come from XR on return.
export function titanSpot(anchor: TitanAnchor, head: Vector3): Saved {
  const here = head.clone().applyQuaternion(anchor.turn).add(anchor.position);
  return {
    x: here.x,
    z: here.z,
    height: anchor.height,
    motion: anchor.motion,
    turn: anchor.turn.clone(),
    bearing: anchor.bearing,
    screenEye: anchor.screenEye,
  };
}

// A deliberate step on the ground. Keep the direction of the real headset
// and both eye poses intact. Save where the visitor actually stood, which
// may differ from the original touchdown after walking in the room.
export function stepToDragonfly(anchor: TitanAnchor, head: Vector3) {
  if (anchor.mare || anchor.motion !== 'ground') return;
  const previous = titanSpot(anchor, head);
  const dx = previous.x - lander.x,
    dz = previous.z - lander.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.01 || distance > 24) return;
  const x = lander.x + (dx * 3.35) / distance,
    z = lander.z + (dz * 3.35) / distance;
  const destination = { ...previous, x, z, height: titanFloor(x, z) };
  return { anchor: titanAnchor('titan', head, new Vector3(), destination), previous };
}

// One intentional snap around the parked model. Rotate the origin by the
// same angle so the vehicle stays in front without steering the head.
// Start from the previous station, not a lean toward the controls.
export function circleDragonfly(anchor: TitanAnchor, head: Vector3, direction: -1 | 1) {
  const angle = direction * Math.PI / 4;
  const yaw = Math.atan2(anchor.x - lander.x, anchor.z - lander.z) + angle;
  const x = lander.x + 3.35 * Math.sin(yaw);
  const z = lander.z + 3.35 * Math.cos(yaw);
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle).multiply(anchor.turn);
  return titanAnchor('titan', head, new Vector3(), {
    x, z, height: titanFloor(x, z), turn, bearing: yaw, motion: 'ground',
  });
}

// The target ray is in the headset reference space. Move both origin
// and direction into the same metre-scale frame as the dune mesh.
export function pointDune(anchor: TitanAnchor, position: Vector3, orientation: Quaternion) {
  if (anchor.mare || anchor.motion !== 'ground') return;
  const start = position.clone().applyQuaternion(anchor.turn).add(anchor.position);
  const direction = new Vector3(0, 0, -1).applyQuaternion(orientation).applyQuaternion(anchor.turn);
  return duneHit(new Ray(start, direction));
}

export function stepToDune(anchor: TitanAnchor, head: Vector3, site: DuneSite) {
  const previous = titanSpot(anchor, head);
  const destination = { ...previous, ...site, height: titanFloor(site.x, site.z) };
  return { anchor: titanAnchor('titan', head, new Vector3(), destination), previous };
}

// Carry the inspection station with the aircraft, never the aircraft's
// rotation. The saved station remains the reference for landing and Back.
// Both eyes retain their real offsets and full six-degree head tracking.
export function followScout(station: TitanAnchor, flight: ScoutFlight, out: TitanAnchor) {
  const craft = flight.position;
  // Ease back along the original sightline as the rotorcraft banks.
  // The same clock drives takeoff, seeking and the approach to the pad.
  const room = .48 * flight.follow;
  const x = station.x + (craft.x - pad.x) + room * (station.x - pad.x);
  const z = station.z + (craft.z - pad.z) + room * (station.z - pad.z);
  out.x = x;
  out.z = z;
  out.height = Math.max(titanFloor(x, z), station.height + (craft.y - pad.y));
  out.position.set(x, out.height, z).sub(station.offset);
}
