import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { peakGround } from './peak';
import { floorSite, lunarRadius, elevation } from './tycho';
import { tychoArrival } from './tychoFlight';

type Engine = typeof import('astronomy-engine');
const pole = new Vector3(0, 1, 0);
const localEast = new Vector3().crossVectors(pole, floorSite).normalize();
const localNorth = new Vector3().crossVectors(floorSite, localEast);
const vector = ({ x, y, z }: { x: number; y: number; z: number }) => new Vector3(x, y, z);

export const exampleTime = '2026-12-18T01:00:00Z';
function siteAxes(site: Vector3) {
  if (site === floorSite) return { east: localEast, north: localNorth };
  const east = new Vector3().crossVectors(pole, site).normalize();
  return { east, north: new Vector3().crossVectors(site, east) };
}

export function datedAim(portrait = false, site = floorSite) {
  return {
    ...tychoArrival(6, siteAxes(site).north, site),
    dated: true,
    yaw: portrait ? -0.978 : -0.82,
    pitch: portrait ? 0.365 : 0.25,
    zoom: 1,
  };
}

export function horizontal(direction: Vector3, site = floorSite) {
  const { east, north } = siteAxes(site);
  const azimuth = Math.atan2(direction.dot(east), direction.dot(north));
  return {
    azimuth: MathUtils.euclideanModulo(MathUtils.radToDeg(azimuth), 360),
    altitude: MathUtils.radToDeg(Math.asin(MathUtils.clamp(direction.dot(site), -1, 1))),
  };
}

// EQJ -> IAU lunar frame. The pilot's zero meridian is -X and east is +Z.
// Translate by the observing site before normalizing, including parallax.
export function tychoSky(engine: Engine, timeMs: number, site = floorSite) {
  const time = new engine.AstroTime(new Date(timeMs));
  const axis = engine.RotationAxis(engine.Body.Moon, time);
  const north = vector(axis.north);
  const prime = new Vector3(-north.y, north.x, 0)
    .normalize()
    .applyAxisAngle(north, MathUtils.degToRad(axis.spin % 360));
  const east = new Vector3().crossVectors(north, prime);
  const fixed = (v: Vector3) => new Vector3(-v.dot(prime), v.dot(north), v.dot(east));
  const moon = vector(engine.GeoMoon(time));
  // Remove the rendering-only 0.004 radius lift from the floor elevation.
  const height = peakGround(site);
  const siteMeters = height === undefined ? -3370 : (height - 0.004) * lunarRadius + 6;
  const observer = site.clone().multiplyScalar((lunarRadius + siteMeters) / 1000);
  function body(v: Vector3, radiusKm: number) {
    const position = fixed(v.sub(moon)).multiplyScalar(engine.KM_PER_AU).sub(observer);
    const radius = Math.asin(radiusKm / position.length());
    const direction = position.normalize();
    return { direction, radius, ...horizontal(direction, site) };
  }
  const sun = body(vector(engine.GeoVector(engine.Body.Sun, time, true)), 695700);
  const earth = body(new Vector3(), 6378.137);
  const eq = engine.Rotation_EQD_EQJ(time).rot;
  const earthPole = fixed(new Vector3().fromArray(eq[2]));
  const greenwich = fixed(new Vector3().fromArray(eq[0])).applyAxisAngle(
    earthPole,
    MathUtils.degToRad(15 * engine.SiderealTime(time)),
  );
  const orientation = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(greenwich, earthPole, new Vector3().crossVectors(greenwich, earthPole)),
  );
  const separation = sun.direction.angleTo(earth.direction);
  const sunlight = visibleSun(separation, earth.radius, sun.radius);
  return { sun, earth, orientation, sunlight };
}

// The angular readout uses the ideal horizontal plane. For low Sun angles
// also check the measured skyline from the 6 m observation point.
export function rimElevation(azimuth: number, site = floorSite) {
  const { east, north } = siteAxes(site);
  const az = MathUtils.degToRad(azimuth);
  const ray = north.clone().multiplyScalar(Math.cos(az)).addScaledVector(east, Math.sin(az));
  const eye = site.clone().multiplyScalar(lunarRadius * (1 + peakGround(site)!) + 6);
  const p = new Vector3();
  let slope = -Infinity;
  for (let d = 8; d < 49000; d += d < 4500 ? 8 : 96) {
    p.copy(eye).addScaledVector(ray, d).normalize();
    const h = peakGround(p) ?? 0.004 + (elevation(p)?.meters ?? 0) / lunarRadius;
    p.multiplyScalar(lunarRadius * (1 + h)).sub(eye);
    slope = Math.max(slope, p.dot(site) / p.dot(ray));
  }
  return MathUtils.radToDeg(Math.atan(slope));
}

// Fraction of the apparent solar disk outside the larger Earth disk.
// Integrate the two circular segments on either side of their common chord.
export function visibleSun(distance: number, earth: number, sun: number) {
  if (distance >= earth + sun) return 1;
  if (distance <= earth - sun) return 0;
  const x = (distance ** 2 + sun ** 2 - earth ** 2) / (2 * distance);
  const segment = (radius: number, offset: number) => {
    const angle = Math.acos(MathUtils.clamp(offset / radius, -1, 1));
    return radius ** 2 * (angle - Math.sin(2 * angle) / 2);
  };
  return MathUtils.clamp(1 - (segment(sun, x) + segment(earth, distance - x)) / (Math.PI * sun ** 2), 0, 1);
}
