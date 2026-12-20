import { Matrix4, Quaternion, Vector3 } from 'three';
import { getPlanetById } from '../data/planets';
import { sun } from '../data/sun';
import { ringFrames } from '../data/ringBands';
import { getHorizontalPosition, loadedEngine } from './AstronomyService';
import type { ObserverLocation } from './types';

export type SkyGiantId = 'jupiter' | 'saturn';
export const satellites = ['io', 'europa', 'ganymede', 'callisto'] as const;

// Apparent directions use the same site, of-date sky rotation and refraction
// as SkyScene. Keep internal offsets in equatorial planet radii.
function apparentFrame(
  body: import('astronomy-engine').Body,
  date: Date,
  observer: ObserverLocation,
  apparent: Vector3,
) {
  const A = loadedEngine();
  const site = new A.Observer(observer.latitude, observer.longitude, observer.elevation);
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
  // Carry the equator's node through the same rotations as the pole.
  // Aligning north alone would add a false spin as the horizon turns.
  const north = horizontal(pole.north).applyQuaternion(bend).normalize();
  const node = horizontal(new A.Vector(-pole.north.y, pole.north.x, 0, emitted))
    .applyQuaternion(bend)
    .normalize();
  const basis = new Matrix4().makeBasis(node, north, new Vector3().crossVectors(node, north));
  return { eq, emitted, horizontal, bend, north, pole, basis };
}

// Three's sphere has the map center at +X, north at +Y and east at -Z.
// The topocentric sight line naturally includes the observer's parallax.
export function lunarFrame(date: Date, observer: ObserverLocation, apparent: Vector3) {
  const A = loadedEngine();
  const { eq, basis, pole, horizontal, bend } = apparentFrame(A.Body.Moon, date, observer, apparent);
  const orientation = new Quaternion()
    .setFromRotationMatrix(basis)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ((pole.spin % 360) * Math.PI) / 180));
  const solar = horizontal(A.GeoVector(A.Body.Sun, date, true)).applyQuaternion(bend);
  const moon = horizontal(A.GeoMoon(date)).applyQuaternion(bend);
  const sunlight = solar.clone().sub(moon).normalize();
  const shadow = earthCone(solar, moon, A.KM_PER_AU, orientation);
  return { orientation, sunlight, shadow, radius: 1737.4 / (eq.dist * A.KM_PER_AU) };
}

// Astronomy Engine's EarthShadow convention, including the effective
// 88 km atmosphere. Keep all distances in lunar radii for the shader.
// Compute perpendicular displacement before scaling to avoid subtracting
// two large coordinates in fragment precision.
export function earthCone(solar: Vector3, moon: Vector3, kmPerAu: number, orientation: Quaternion, includeMiss = false) {
  const u = -moon.dot(solar) / solar.lengthSq();
  if (u <= 0) return null;
  const earth = 6371 + 88;
  const inner = (earth - u * (sun.diameter / 2 - earth)) / 1737.4;
  const outer = (earth + u * (sun.diameter / 2 + earth)) / 1737.4;
  const offset = moon.addScaledVector(solar, u).multiplyScalar(kmPerAu / 1737.4);
  if (!includeMiss && offset.length() > outer + 1) return null;
  const inverse = orientation.clone().invert();
  return {
    offset: offset.applyQuaternion(inverse),
    axis: solar.normalize().applyQuaternion(inverse),
    inner,
    outer,
  };
}

export type DiscPlanet = 'mercury' | 'venus' | 'mars' | 'uranus' | 'neptune';
export function isDiscPlanet(id?: string | null): id is DiscPlanet {
  return id === 'mercury' || id === 'venus' || id === 'mars' || id === 'uranus' || id === 'neptune';
}

export function planetDisc(id: DiscPlanet, date: Date, observer: ObserverLocation) {
  const A = loadedEngine();
  const planet = getPlanetById(id)!;
  const body = planet.name as import('astronomy-engine').Body;
  const { altitude, azimuth } = getHorizontalPosition(id, date, observer);
  const alt = (altitude * Math.PI) / 180,
    az = (azimuth * Math.PI) / 180;
  const apparent = new Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
  const { eq, emitted, basis, pole, horizontal, bend } = apparentFrame(body, date, observer, apparent);
  const orientation = new Quaternion()
    .setFromRotationMatrix(basis)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ((pole.spin % 360) * Math.PI) / 180));
  // The direction toward the Sun as seen from the planet differs
  // substantially from the Sun's direction in the observer's sky.
  const sunlight = horizontal(A.HelioVector(body, emitted)).negate().applyQuaternion(bend).normalize();
  return {
    orientation,
    sunlight,
    altitude,
    radius: planet.diameter / (2 * A.KM_PER_AU * eq.dist),
    fraction: (1 - apparent.dot(sunlight)) / 2,
  };
}

export function discRadius(id: 'sun' | 'moon', date: Date, observer: ObserverLocation) {
  const A = loadedEngine();
  const site = new A.Observer(observer.latitude, observer.longitude, observer.elevation);
  const body = id === 'moon' ? A.Body.Moon : A.Body.Sun;
  const radius = id === 'moon' ? 1737.4 : sun.diameter / 2;
  return radius / (A.KM_PER_AU * A.Equator(body, date, site, false, true).dist);
}

export function telescopeFrame(id: SkyGiantId, date: Date, observer: ObserverLocation, apparent: Vector3) {
  const A = loadedEngine();
  const { eq, emitted, horizontal, bend, north, pole, basis } = apparentFrame(
    id === 'jupiter' ? A.Body.Jupiter : A.Body.Saturn,
    date,
    observer,
    apparent,
  );
  const radiusKm = id === 'jupiter' ? A.JUPITER_EQUATORIAL_RADIUS_KM : ringFrames.saturn.radius;
  const radiiPerAu = A.KM_PER_AU / radiusKm;
  const moons = id === 'jupiter' ? A.JupiterMoons(emitted) : null;
  const solar = moons
    ? horizontal(A.HelioVector(A.Body.Jupiter, emitted)).negate().applyQuaternion(bend)
    : null;
  return {
    solarRadius: solar ? sun.diameter / (2 * A.KM_PER_AU * solar.length()) : 0,
    sunlight: solar?.normalize(),
    moonRadii: moons
      ? [A.IO_RADIUS_KM, A.EUROPA_RADIUS_KM, A.GANYMEDE_RADIUS_KM, A.CALLISTO_RADIUS_KM].map(
          (r) => r / radiusKm,
        )
      : [],
    pole: north,
    orientation: new Quaternion().setFromRotationMatrix(basis),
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

// Intersect the line from a moon to Earth with the same oblate surface
// as the rendered globe. Stretch the polar axis to reduce it to a sphere.
export const polarRatio = 66854 / 71492;
export function behindJupiter(offset: Vector3, line: Vector3, pole: Vector3) {
  const stretch = 1 / (polarRatio * polarRatio) - 1;
  const h = offset.dot(pole),
    k = line.dot(pole);
  const depth = offset.dot(line) + stretch * h * k;
  return depth > 0 && offset.lengthSq() + stretch * h * h - (depth * depth) / (1 + stretch * k * k) < 1;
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
  const hidden = jupiter.altitude <= 0 || behindJupiter(offset, line, frame.pole);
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
