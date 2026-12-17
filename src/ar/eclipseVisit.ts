import { Quaternion, Vector3 } from 'three';
import { eclipseFrame, europaEclipse } from '../features/pilot/europaEclipse';
import { SkyFrame } from '../features/pilot/skyFrame';
import { readView } from '../features/pilot/viewpoint';
import { moonSite } from './moonSite';

export function eclipseVisit(head: Vector3, facing: Vector3, search?: string) {
  const saved =
    search && new URLSearchParams(search).get('scene') === 'europa-eclipse'
      ? readView('europa-eclipse', search)
      : undefined;
  const pose = saved?.aim ?? europaEclipse().aim;
  const anchor = moonSite('europa', head, facing);
  const cruise = pose.cruise!;
  // Retain the visitor's headset pitch and roll. Only the horizontal
  // composition is carried into the room's forward direction.
  const orientation = new Quaternion()
    .fromArray(cruise.orientation)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), pose.yaw))
    .normalize();
  Object.assign(anchor.cruise, {
    height: cruise.height,
    clearance: cruise.clearance,
    orientation: orientation.toArray(),
  });
  return { anchor, frame: saved ? new SkyFrame(saved.phases) : eclipseFrame() };
}
