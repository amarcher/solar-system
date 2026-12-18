import { MathUtils, Vector3 } from 'three';
import type { ObserverLocation } from '../astronomy/types';
import type { SkyLook } from '../astronomy/skyFinder';

// Earth-fixed Cartesian frame. X is Greenwich, Y is 90 degrees east,
// and Z is the north pole. Preserve the chosen bearing even at the poles.
export function departureBasis(site: ObserverLocation, target: SkyLook, sun: SkyLook) {
  const rad = Math.PI / 180;
  const lat = site.latitude * rad,
    lon = site.longitude * rad;
  const up = new Vector3(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat));
  const east = new Vector3(-Math.sin(lon), Math.cos(lon), 0);
  const north = new Vector3().crossVectors(up, east);
  const bearing = (az: number) =>
    north
      .clone()
      .multiplyScalar(Math.cos(az * rad))
      .addScaledVector(east, Math.sin(az * rad));
  const forward = bearing(target.azimuth);
  const right = new Vector3().crossVectors(forward, up);
  const light = bearing(sun.azimuth)
    .multiplyScalar(Math.cos(sun.altitude * rad))
    .addScaledVector(up, Math.sin(sun.altitude * rad));
  return { up, forward, right, light, altitude: target.altitude * rad };
}

// The flight is staged. As the eye climbs vertically, tilt toward the
// receding horizon, then let the planet slip below the field of view.
// For a unit sphere the dip below the horizontal is acos(1 / eyeRadius).
export function departureView(progress: number, altitude: number) {
  const t = MathUtils.clamp(progress, 0, 1);
  const dip = 0.022 + 1.35 * MathUtils.smoothstep(t, 0, 0.97);
  const horizon =
    MathUtils.lerp(MathUtils.clamp(altitude, 0.08, 1.22), 0.084, MathUtils.smoothstep(t, 0, 0.34)) +
    0.46 * MathUtils.smoothstep(t, 0.54, 0.99);
  return { radius: 1 / Math.cos(dip), pitch: horizon - dip };
}
