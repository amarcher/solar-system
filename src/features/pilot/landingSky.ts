import { Matrix4, Quaternion, Vector3 } from 'three';
import { getMoonById } from '../../data/moons';
import { getMoonOrientation, getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { moonVisualRadius } from '../../utils/moonFraming';
import { toBody } from './relief';
import type { Aim } from './model';
import { siteCruise } from './flight';
import { GalileanSky, type Companion } from './galileanSky';

export function siteGeometry(id: Companion) {
  const rotation = getMoonOrientation(id);
  const center = getMoonPosition(id);
  const parent = getPlanetPosition('jupiter');
  if (!center || !rotation || !parent) return;
  return {
    rotation,
    center,
    parent,
    sun: getPlanetPosition('sun'),
    radius: moonVisualRadius(getMoonById(id)!.diameter),
  };
}

// The line to Jupiter's center must be tangent at the observer, including
// the sampled terrain height. Work in the rotating moon's own coordinates.
export function horizonSite(
  id: Companion,
  geometry: NonNullable<ReturnType<typeof siteGeometry>>,
  clearance?: number,
  preferred?: Vector3,
) {
  const { rotation, center, parent, radius, sun } = geometry;
  const axis = parent.clone().sub(center).applyQuaternion(rotation.clone().invert());
  const distance = axis.length();
  if (distance <= radius * 1.1) return;
  axis.normalize();
  // The desktop camera can turn to either limb. Prefer the one catching
  // sunlight. VR supplies the direction facing the visitor instead.
  const light = sun?.clone().sub(parent).applyQuaternion(rotation.clone().invert());
  const strip = (preferred?.clone() ?? new Vector3(0, 0.35, light && light.z < 0 ? -1 : 1)).projectOnPlane(
    axis,
  );
  if (strip.lengthSq() < 1e-8) {
    if (Math.abs(axis.z) < 0.9) strip.set(0, 0, 1);
    else strip.set(0, 1, 0);
    strip.projectOnPlane(axis);
  }
  strip.normalize();
  const at = (t: number) =>
    strip
      .clone()
      .multiplyScalar(Math.sqrt(1 - t * t))
      .addScaledVector(axis, t);
  let low = 0,
    high = 1;
  for (let i = 0; i < 20; i++) {
    const t = (low + high) / 2;
    const height = siteCruise(id, at(t), undefined, clearance).height;
    if (distance * t < radius * (1 + height)) low = t;
    else high = t;
  }
  return at((low + high) / 2);
}

export function landingSky(id: Companion, normal: number[], jupiterRadius: number, question: string) {
  const geometry = siteGeometry(id);
  if (!geometry) return 'Wait for the moon to appear.';
  const { rotation, center, parent, radius } = geometry;
  const site = new Vector3().fromArray(normal).normalize();
  const cruise = siteCruise(id, site);
  const up = site.applyQuaternion(rotation);
  const eye = center.clone().addScaledVector(up, radius * (1 + cruise.height));
  const gaze = parent.clone().sub(eye).projectOnPlane(up);
  if (gaze.lengthSq() < 1e-8) gaze.set(0, 1, 0).applyQuaternion(rotation);
  const attitude = new Quaternion().setFromRotationMatrix(
    new Matrix4().lookAt(eye, eye.clone().add(gaze), up),
  );
  const sky = new GalileanSky(id);
  sky.frame(eye, up, attitude, parent, jupiterRadius);
  for (const other of sky.companions) {
    const point = getMoonPosition(other);
    if (point) sky.record(other, point, moonVisualRadius(getMoonById(other)!.diameter));
  }
  return sky.answer(question, true);
}

// Sample a completed copy of the planned flight. The orbit camera faces
// Jupiter by default, but a surface hop ends looking along its own track.
export function waypointSky(sky: GalileanSky, arrival: Aim, question: string) {
  const geometry = siteGeometry(sky.site);
  if (!geometry || !arrival.cruise) return 'Wait for the moon to appear.';
  const { rotation, center, radius } = geometry;
  const frame = new Quaternion().fromArray(arrival.cruise.orientation);
  const world = (v: Vector3) => toBody(v.applyQuaternion(frame), new Vector3()).applyQuaternion(rotation);
  const up = world(new Vector3(0, 0, 1));
  const forward = world(new Vector3(Math.cos(arrival.yaw), Math.sin(arrival.yaw), 0));
  const eye = center.clone().addScaledVector(up, radius * (1 + arrival.cruise.height));
  const attitude = new Quaternion().setFromRotationMatrix(
    new Matrix4().lookAt(eye, eye.clone().add(forward), up),
  );
  return sky.atWaypoint(eye, up, attitude, question);
}
