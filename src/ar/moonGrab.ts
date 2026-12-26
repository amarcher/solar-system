import type { PortraitDial } from '../features/pilot/portraitDial';
import { callistoTrack } from '../features/pilot/callistoTrack';
import { Matrix4, Quaternion, Ray, Vector3, type Object3D } from 'three';
import { phaseAt } from '../features/pilot/orbitDrag';
import { moonOrbitPoint } from '../astronomy/moonOrbitShape';
import type { ResonanceClock } from '../features/pilot/alignment';
import { beats, cycleSeconds, laplace, resonant } from '../features/pilot/resonance';

// At tabletop height the pointer may run almost parallel to Jupiter's
// equator. Search along the actual projected track near the grabbed moon,
// keeping the same branch when the near and far arcs visually overlap.
export function grabMoon(
  id: string,
  system: Object3D,
  origin: Object3D,
  clock: ResonanceClock,
  pose: XRPose,
) {
  if (!resonant(id)) return;
  const frame = system.getObjectByName('resonance-plane-' + id);
  const orbit = frame?.userData.orbit;
  if (!frame || !orbit) return;
  const world = frame.matrixWorld;
  const transform = new Matrix4();
  const rotation = new Quaternion();
  const ray = new Ray();
  const offset = new Vector3();
  const point = new Vector3();
  const initial = new Vector3(0, 0, -1).applyQuaternion(rotation.copy(pose.transform.orientation));
  const seconds = cycleSeconds / (2 * Math.PI * beats[id].turns);
  const time = clock.current;
  const elapsed = clock.lapElapsed;
  const mean = laplace(id, time) - orbit.current.value.periapsis;
  const project = (sample: XRPose) => {
    ray.origin.copy(sample.transform.position);
    ray.direction.set(0, 0, -1).applyQuaternion(rotation.copy(sample.transform.orientation));
    const turned = ray.direction.angleTo(initial) > 0.035;
    ray.applyMatrix4(transform.copy(world).invert().multiply(origin.matrixWorld));
    ray.origin.add(offset);
    return turned;
  };
  project(pose);
  moonOrbitPoint(orbit.current.value, orbit.current.radius, mean, point);
  // Preserve the contact offset so grabbing a limb doesn't jump to the center.
  ray.closestPointToPoint(point, offset).sub(point).negate();
  let angle = 0;
  const distance = (a: number) => {
    moonOrbitPoint(orbit.current.value, orbit.current.radius, mean + a, point);
    return ray.distanceSqToPoint(point);
  };
  return (sample: XRPose, moving: boolean) => {
    if (!project(sample) && !moving) return false;
    let step = 0.16;
    let best = distance(angle);
    for (let i = 0; i < 13; i++, step *= 0.5) {
      const before = distance(angle - step);
      const after = distance(angle + step);
      if (Math.min(before, after) < best) {
        angle += before < after ? -step : step;
        best = Math.min(before, after);
      }
    }
    if (elapsed !== undefined) clock.scrubPortrait(elapsed + angle * seconds);
    else clock.scrub(time + angle * seconds, true);
    return true;
  };
}

// The comparison is a physical row in scene space. Intersect the tracked
// ray with its plane so scrubbing still works after scaling or rotating it.
export function grabPortrait(row: Object3D, origin: Object3D, clock: ResonanceClock, pose: XRPose) {
  const local = new Matrix4().copy(row.matrixWorld).invert().multiply(origin.matrixWorld);
  const rotation = new Quaternion();
  const ray = new Ray();
  const project = (sample: XRPose) => {
    ray.origin.copy(sample.transform.position);
    ray.direction.set(0, 0, -1).applyQuaternion(rotation.copy(sample.transform.orientation));
    ray.applyMatrix4(local);
    if (Math.abs(ray.direction.z) < 0.08) return;
    const distance = -ray.origin.z / ray.direction.z;
    if (distance < 0) return;
    return ray.origin.x + ray.direction.x * distance;
  };
  const start = project(pose);
  if (start === undefined) return;
  const phase = clock.portraitTime;
  return (sample: XRPose, moving: boolean) => {
    const x = project(sample);
    if (x === undefined || (!moving && Math.abs(x - start) < 0.18)) return false;
    clock.scrubPortrait(phase + (x - start) * cycleSeconds / 8);
    return true;
  };
}

// While following a moon the globe stays in front of the visitor. Its
// orbital plane moves under the ray, so freeze a viewer-facing plane in
// tracking metres at contact. One diameter advances half of this moon's lap.
export function grabFocusedMoon(
  id: string, center: Vector3, radius: number, head: Vector3, clock: ResonanceClock, pose: XRPose,
) {
  if (!resonant(id) || radius <= 0) return;
  const normal = head.clone().sub(center).normalize();
  const right = new Vector3(normal.z, 0, -normal.x);
  if (right.lengthSq() < .001) right.set(1, 0, 0).projectOnPlane(normal);
  right.normalize();
  const rotation = new Quaternion();
  const ray = new Ray();
  const project = (sample: XRPose) => {
    ray.origin.copy(sample.transform.position).sub(center);
    ray.direction.set(0, 0, -1).applyQuaternion(rotation.copy(sample.transform.orientation));
    const slope = ray.direction.dot(normal);
    if (slope > -.15) return;
    const t = -ray.origin.dot(normal) / slope;
    if (t < 0) return;
    return ray.origin.dot(right) + t * ray.direction.dot(right);
  };
  const start = project(pose);
  if (start === undefined) return;
  let time: number | undefined;
  const period = cycleSeconds / beats[id].turns;
  return (sample: XRPose) => {
    const x = project(sample);
    if (x === undefined) return time !== undefined;
    const dx = x - start;
    if (time === undefined && Math.abs(dx) < Math.max(.025, radius * .1)) return false;
    // A tap candidate may have rested on the moving globe for a while.
    time ??= clock.portraitTime;
    clock.scrubPortrait(time + period * Math.max(-1, Math.min(1, dx / (4 * radius))));
    return true;
  };
}

// The orbit map faces the observer, independently of the system's tilt.
// Intersect in map units so a seated viewer, a controller and a pinch all
// use the same angular clock as a finger on the screen diagram.
export function grabMapMoon(
  id: keyof ResonanceClock['figures'],
  map: Object3D,
  origin: Object3D,
  clock: ResonanceClock,
  pose: XRPose,
  dial?: PortraitDial,
) {
  const transform = new Matrix4();
  const ray = new Ray();
  const rotation = new Quaternion();
  const point = new Vector3();
  const project = (sample: XRPose) => {
    ray.origin.copy(sample.transform.position);
    ray.direction.set(0, 0, -1).applyQuaternion(rotation.copy(sample.transform.orientation));
    // A surface updates the origin before controller input. The chart's
    // world matrix can still belong to the previous orbital longitude.
    map.updateWorldMatrix(true, false);
    ray.applyMatrix4(transform.copy(map.matrixWorld).invert().multiply(origin.matrixWorld));
    if (ray.direction.z >= -.1 || ray.origin.z <= 0) return false;
    ray.at(-ray.origin.z / ray.direction.z, point);
    return true;
  };
  if (!project(pose)) return;
  const start = point.clone();
  // The inset uses map units. Portraits use the globe radius.
  const threshold = dial ? .085 : 6;
  let dragging = false;
  return (sample: XRPose) => {
    if (!project(sample)) return dragging;
    if (!dragging && point.distanceToSquared(start) < threshold * threshold) return false;
    dragging = true;
    if (dial) {
      dial.move(point.x, point.y);
      return true;
    }
    // Ignore Jupiter's disk. Longitude is unstable near the center.
    if (point.lengthSq() >= 18 * 18) {
      const angle = Math.atan2(point.y, point.x);
      clock.scrubPhase(phaseAt(id, clock.current, angle, clock.figures[id].eccentricity));
    }
    return true;
  };
}

// Unlike a resonant moon this is an absolute scale. A grab can start on
// the unfilled portion and ends at either boundary of this same count.
export function grabCallisto(system: Object3D, origin: Object3D, clock: ResonanceClock, pose: XRPose, time: number) {
  const frame = system.getObjectByName('Callisto comparison');
  if (!frame) return;
  const track = callistoTrack();
  const rotation = new Quaternion();
  const initial = new Vector3(0, 0, -1).applyQuaternion(rotation.copy(pose.transform.orientation));
  const ray = new Ray();
  return (sample: XRPose, moving: boolean) => {
    if (!frame.parent || !clock.comparingCallisto()) return false;
    ray.direction.set(0, 0, -1).applyQuaternion(rotation.copy(sample.transform.orientation));
    if (!moving && ray.direction.angleTo(initial) < .035) return false;
    ray.origin.copy(sample.transform.position);
    ray.applyMatrix4(origin.matrixWorld);
    const hit = track(frame, ray, .14, time);
    if (hit) time = hit.time;
    clock.scrubPortrait(time);
    return true;
  };
}
