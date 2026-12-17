import { Quaternion, Vector3 } from 'three';
import { ringFrames } from '../data/ringBands';
import { getHorizontalPosition, loadedEngine } from './AstronomyService';
import type { ObserverLocation } from './types';

export type SkyGiantId = 'jupiter' | 'saturn';
export const satellites = ['io', 'europa', 'ganymede', 'callisto'] as const;

// Apparent directions use the same site, of-date sky rotation and refraction
// as SkyScene. Keep internal offsets in equatorial planet radii.
export function telescopeFrame(id: SkyGiantId, date: Date, observer: ObserverLocation, apparent: Vector3) {
  const A = loadedEngine();
  const site = new A.Observer(observer.latitude, observer.longitude, observer.elevation);
  const body = id === 'jupiter' ? A.Body.Jupiter : A.Body.Saturn;
  const eq = A.Equator(body, date, site, false, true);
  const emitted = emissionTime(date, eq.dist);
  const pole = A.RotationAxis(body, emitted);
  const rot = A.Rotation_EQJ_HOR(date, site);
  const horizontal = (v: Parameters<typeof A.RotateVector>[1]) => {
    const h = A.RotateVector(rot, v);
    // HOR is north, west, zenith. Sky is east, up, south.
    return new Vector3(-h.y, h.z, -h.x);
  };
  // Apply the center's refraction as one rigid correction over the field.
  const bend = new Quaternion().setFromUnitVectors(
    horizontal(eq.vec).normalize(),
    apparent.clone().normalize(),
  );
  const radiusKm = id === 'jupiter' ? A.JUPITER_EQUATORIAL_RADIUS_KM : ringFrames.saturn.radius;
  const radiiPerAu = A.KM_PER_AU / radiusKm;
  const moons = id === 'jupiter' ? A.JupiterMoons(emitted) : null;
  return {
    pole: horizontal(pole.north).applyQuaternion(bend).normalize(),
    spin: ((pole.spin % 360) * Math.PI) / 180,
    radius: 1 / (eq.dist * radiiPerAu),
    offsets: moons
      ? satellites.map((name) =>
          horizontal(new A.Vector(moons[name].x, moons[name].y, moons[name].z, emitted))
            .applyQuaternion(bend)
            .multiplyScalar(radiiPerAu),
        )
      : [],
  };
}

export type SatelliteId = (typeof satellites)[number];
export function isSatellite(id: string): id is SatelliteId {
  return satellites.some((name) => name === id);
}

export const jupiterDiscScale = 1.65;

// Depth in the telescope's frame is positive away from Earth. Match the
// illustrated disc for picking; this is not a prediction of contact times.
export function behindJupiter(offset: Vector3, line: Vector3) {
  const depth = offset.dot(line);
  return depth > 0 && offset.lengthSq() - depth * depth < jupiterDiscScale ** 2;
}

export function skyDirection(id: string, date: Date, observer: ObserverLocation) {
  if (!isSatellite(id)) return { ...getHorizontalPosition(id, date, observer), hidden: false };
  const jupiter = getHorizontalPosition('jupiter', date, observer);
  const rad = Math.PI / 180;
  const alt = jupiter.altitude * rad,
    az = jupiter.azimuth * rad;
  const line = new Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az));
  const frame = telescopeFrame('jupiter', date, observer, line);
  const offset = frame.offsets[satellites.indexOf(id)];
  const hidden = jupiter.altitude <= 0 || behindJupiter(offset, line);
  line.addScaledVector(offset, frame.radius).normalize();
  return {
    altitude: Math.asin(line.y) / rad,
    azimuth: (Math.atan2(line.x, -line.z) / rad + 360) % 360,
    hidden,
  };
}

function emissionTime(date: Date, distanceAu: number) {
  const A = loadedEngine();
  return A.MakeTime(date).AddDays(-distanceAu / A.C_AUDAY);
}

// Compare directions around Jupiter independently of display compression.
export function jovianLightTravel(date: Date, observer: ObserverLocation, moon: SatelliteId) {
  const A = loadedEngine();
  const site = new A.Observer(observer.latitude, observer.longitude, observer.elevation);
  const { dist } = A.Equator(A.Body.Jupiter, date, site, false, true);
  const emitted = emissionTime(date, dist);
  const ray = (s: import('astronomy-engine').StateVector) => new Vector3(s.x, s.y, s.z);
  const earlier = ray(A.JupiterMoons(emitted)[moon]);
  const current = ray(A.JupiterMoons(date)[moon]);
  return { minutes: (1440 * dist) / A.C_AUDAY, degrees: (earlier.angleTo(current) * 180) / Math.PI };
}
