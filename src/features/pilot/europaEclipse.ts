import { Vector3 } from 'three';
import { getMoonOrientation, getMoonPosition } from '../../utils/planetPositions';
import { launch } from './flight';
import type { Aim, Place } from './model';
import { SkyFrame } from './skyFrame';

// An Explore composition, never an ephemeris. Begin 2.2 simulation seconds
// before Io covers the Sun from this ridge. Keep the other large moons off
// the solar ray. Unrelated bodies retain their existing positions.
export function eclipseFrame() {
  const lead = 2.2;
  return new SkyFrame(
    new Map([
      ['jupiter', 2.8553648849 + 0.075 * lead],
      ['io', 3.5640371206 - (0.5 / 1.769) * lead],
      ['europa', -0.0651134222 - (0.5 / 3.551) * lead],
      ['ganymede', 3.4],
      ['callisto', 0.6],
    ]),
  );
}

export function europaEclipse(): { place: Place; aim: Aim } {
  const cruise = launch('europa');
  cruise.orientation = [0.181508, -0.11439, -0.316776, 0.923917];
  cruise.height = 0.006288;
  cruise.clearance = 0.001;
  cruise.moving = false;
  return {
    place: { level: 'surface', planet: 'jupiter', moon: 'europa', feature: 'europa-eclipse' },
    aim: { yaw: 0, pitch: -0.13, zoom: 1, manual: true, cruise },
  };
}

// Keep the observer at the actual height of the saved camera, even if the
// visitor moves their head or turns the miniature in their hands.
export function eclipsePoint(offset: Vector3, out: Vector3) {
  const rotation = getMoonOrientation('europa'),
    center = getMoonPosition('europa');
  if (rotation && center) return out.copy(offset).applyQuaternion(rotation).add(center);
}
