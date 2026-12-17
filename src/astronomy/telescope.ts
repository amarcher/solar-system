import { Quaternion, Vector3 } from 'three';
import { ringFrames } from '../data/ringBands';
import { loadedEngine } from './AstronomyService';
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
  const emitted = A.MakeTime(date).AddDays(-eq.dist / A.C_AUDAY);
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
