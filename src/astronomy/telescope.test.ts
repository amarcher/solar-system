import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getHorizontalPosition, loadedEngine, preload } from './AstronomyService';
import { DEFAULT_OBSERVER } from './types';
import { behindJupiter, skyDirection, satellites, telescopeFrame } from './telescope';

beforeAll(async () => {
  await preload();
});
const date = new Date('2020-12-21T17:20:00Z');
const rad = Math.PI / 180;
function direction(altitude: number, azimuth: number) {
  const alt = altitude * rad,
    az = azimuth * rad;
  return new Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az));
}

it('projects the light-time corrected satellites onto the same side as a separate RA/Dec to horizon calculation', () => {
  const A = loadedEngine();
  const site = DEFAULT_OBSERVER;
  const observer = new A.Observer(site.latitude, site.longitude, site.elevation);
  const hor = getHorizontalPosition('jupiter', date, site);
  const center = direction(hor.altitude, hor.azimuth);
  const frame = telescopeFrame('jupiter', date, site, center);
  const eq = A.Equator(A.Body.Jupiter, date, observer, false, true);
  const moons = A.JupiterMoons(new Date(date.getTime() - (eq.dist / A.C_AUDAY) * 86400000));
  for (const [i, name] of satellites.entries()) {
    const m = moons[name];
    const combined = new A.Vector(eq.vec.x + m.x, eq.vec.y + m.y, eq.vec.z + m.z, eq.vec.t);
    const ofDate = A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(date), combined));
    const target = A.Horizon(date, observer, ofDate.ra, ofDate.dec, 'normal');
    const drawn = center.clone().addScaledVector(frame.offsets[i], frame.radius);
    const selected = skyDirection(name, date, site);
    expect(selected.hidden).toBe(false);
    expect(drawn.angleTo(direction(selected.altitude, selected.azimuth))).toBeLessThan(1e-7);
    // Differential refraction is omitted across this small field.
    expect((drawn.angleTo(direction(target.altitude, target.azimuth)) / rad) * 3600).toBeLessThan(4);
    expect(frame.offsets[i].length() * A.JUPITER_EQUATORIAL_RADIUS_KM).toBeCloseTo(
      Math.hypot(m.x, m.y, m.z) * A.KM_PER_AU,
      -1,
    );
  }
});

it('preserves Saturn’s signed ring opening through observer rotation and atmospheric bending', () => {
  const A = loadedEngine();
  for (const site of [DEFAULT_OBSERVER, { latitude: -34, longitude: 18, elevation: 40 }]) {
    const observer = new A.Observer(site.latitude, site.longitude, site.elevation);
    const eq = A.Equator(A.Body.Saturn, date, observer, false, true);
    const { north } = A.RotationAxis(A.Body.Saturn, A.MakeTime(date).AddDays(-eq.dist / A.C_AUDAY));
    const expected = -(north.x * eq.vec.x + north.y * eq.vec.y + north.z * eq.vec.z) / eq.dist;
    const sky = getHorizontalPosition('saturn', date, site);
    const center = direction(sky.altitude, sky.azimuth);
    const frame = telescopeFrame('saturn', date, site, center);
    expect(-frame.pole.dot(center)).toBeCloseTo(expected, 9);
    expect(new Vector3(0, 1, 0).applyQuaternion(frame.orientation).distanceTo(frame.pole)).toBeLessThan(1e-8);
    expect(frame.offsets).toHaveLength(0);
  }
});

it('distinguishes a far-side moon behind the oblate disc from one crossing the near side', () => {
  const direction = new Vector3(0, 0, -1);
  const pole = new Vector3(0, 1, 0);
  expect(behindJupiter(new Vector3(0.7, 0, -6), direction, pole)).toBe(true);
  expect(behindJupiter(new Vector3(0.7, 0, 6), direction, pole)).toBe(false);
  expect(behindJupiter(new Vector3(0, 0.96, -6), direction, pole)).toBe(false);
  expect(behindJupiter(new Vector3(0.96, 0, -6), direction, pole)).toBe(true);
  expect(behindJupiter(new Vector3(1.2, 0, -6), direction, pole)).toBe(false);
  expect(behindJupiter(new Vector3(2, 0, -6), direction, pole)).toBe(false);
});
