import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getHorizontalPosition, loadedEngine, preload } from './AstronomyService';
import { DEFAULT_OBSERVER } from './types';
import { planetDisc, lunarFrame, behindJupiter, skyDirection, satellites, telescopeFrame } from './telescope';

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

// JPL Horizons observer table, 301 from coord@399, quantities 10,13,14,15.
// East longitude is signed here. IAU rotation elements approximate the DE solution.
it.each([
  [1, 51.4769, -0.0005, 2020.197, 0.584128, -6.055003, 21.909171, -1.331987, 96.42686],
  [1, -33.92, 18.42, 2005.392, 0.507001, -7.393138, 21.909172, -1.331987, 96.30218],
  [25, 51.4769, -0.0005, 1941.665, -4.820108, -4.847384, 90.013237, -0.897362, 45.86886],
  [27, -33.92, 18.42, 1957.902, -2.492563, -7.482226, 65.706002, -0.840995, 68.50502],
])(
  'orients the lunar disc on January %i at latitude %f',
  (day, latitude, longitude, diameter, lon, lat, solarLon, solarLat, phase) => {
    const site = { latitude, longitude, elevation: 0 };
    const date = new Date(Date.UTC(2026, 0, day, 21));
    const hor = getHorizontalPosition('moon', date, site);
    const sight = direction(hor.altitude, hor.azimuth);
    const frame = lunarFrame(date, site, sight);
    const local = frame.orientation.clone().invert();
    const earth = sight.negate().applyQuaternion(local);
    const light = frame.sunlight.applyQuaternion(local);
    const errors = [
      Math.atan2(-earth.z, earth.x) / rad - lon,
      Math.asin(earth.y) / rad - lat,
      Math.atan2(-light.z, light.x) / rad - solarLon,
      Math.asin(light.y) / rad - solarLat,
    ];
    expect(Math.max(...errors.map(Math.abs))).toBeLessThan(0.02);
    expect(Math.abs((7200 * Math.asin(frame.radius)) / rad - diameter)).toBeLessThan(0.6);
    expect(Math.abs(50 * (1 + earth.dot(light)) - phase)).toBeLessThan(0.05);
  },
);

// NASA March 14 2025 milestones in UTC, rounded to minutes.
// https://science.nasa.gov/solar-system/skywatching/what-you-need-to-know-about-the-march-2025-total-lunar-eclipse/
it('moves the Earth cone across the Moon and fully clears the disc afterward', () => {
  const site = { latitude: 40.73, longitude: -73.95, elevation: 0 };
  function at(clock: string) {
    const date = new Date('2025-03-14T' + clock + ':00Z');
    const hor = getHorizontalPosition('moon', date, site);
    return lunarFrame(date, site, direction(hor.altitude, hor.azimuth)).shadow;
  }
  expect(at('03:50')).toBeNull();
  const before = at('05:30')!,
    peak = at('06:59')!,
    after = at('08:30')!;
  for (const edge of [before, after]) expect(Math.abs(edge.offset.length() - edge.inner)).toBeLessThan(1);
  expect(peak.offset.length() + 1).toBeLessThan(peak.inner);
  expect(before.offset.dot(after.offset)).toBeLessThan(0);
  expect(at('10:10')).toBeNull();
  expect(at('23:00')).toBeNull();
});

// JPL Horizons, observer coord@399 (-0.0005,51.4769,0), 18 UTC,
// quantities 10 and 13. The illuminated portion shrinks as Venus grows.
it.each([
  ['venus', '2025-01-01', 55.13345, 22.38977],
  ['venus', '2025-02-14', 27.45967, 39.07122],
  ['venus', '2025-03-05', 10.31337, 52.17363],
  ['mercury', '2025-03-05', 57.17241, 6.810821],
  ['mercury', '2025-03-10', 35.06949, 7.917263],
] as const)('models the phase and diameter of %s on %s', (id, day, percent, diameter) => {
  const frame = planetDisc(id, new Date(day + 'T18:00Z'), DEFAULT_OBSERVER);
  expect(Math.abs(100 * frame.fraction - percent)).toBeLessThan(0.03);
  expect(Math.abs((7200 * Math.asin(frame.radius)) / rad - diameter)).toBeLessThan(0.025);
});
