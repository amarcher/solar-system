import { readFileSync } from 'node:fs';
import catalog from '../data/moonElements.json';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getMoonById, getMoonsByPlanet, moons } from '../data/moons';
import { getPlanetById } from '../data/planets';
import { planetDisplayExtent } from '../utils/planetExtent';
import { moonVisualRadius } from '../utils/moonFraming';
import { exploreMoonOrbitRadius, orreryMoonBodyRadius, orreryMoonOrbitRadius } from './moonSpacing';
import {
  referencePole,
  sampleElements,
  MOON_PATH_SEGMENTS,
  moonOrbitPath,
  moonOrbitPoint,
  moonOrbitReach,
  moonOrbitShape,
  moonSpinHours,
} from './moonOrbitShape';

const TWO_PI = Math.PI * 2;
const sample = (id: string, meanAnomaly: number) => {
  const moon = getMoonById(id)!;
  const shape = moonOrbitShape(moon, 'orrery');
  return moonOrbitPoint(shape, orreryMoonOrbitRadius(moon), meanAnomaly, new Vector3()).applyQuaternion(
    shape.frame,
  );
};

function table(id: string) {
  const b = readFileSync('public/data/moon-orbits/' + id + '.bin');
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

describe('satellite planes', () => {
  // Independent Horizons output: REF_PLANE=B, center 500@699, JD 2456884 TDB.
  it.each(
    Object.entries({
      mimas: 1.56963,
      enceladus: 0.01321,
      tethys: 1.09288,
      dione: 0.03637,
      rhea: 0.36026,
      titan: 0.39326,
      hyperion: 1.08457,
      iapetus: 15.7017,
    }),
  )('matches Saturn-equatorial inclination for %s in both modes', (id, expected) => {
    const moon = getMoonById(id)!;
    for (const mode of ['artistic', 'orrery'] as const) {
      const shape = moonOrbitShape(moon, mode);
      if (mode === 'orrery') sampleElements(shape, moon, catalog.epoch, table(id));
      const pole =
        mode === 'artistic'
          ? new Vector3(0, 1, 0).applyAxisAngle(new Vector3(0, 0, 1), (26.73 * Math.PI) / 180)
          : referencePole('saturn');
      const normal = new Vector3(0, 1, 0).applyQuaternion(shape.frame);
      expect((normal.angleTo(pole) * 180) / Math.PI).toBeCloseTo(expected, 2);
    }
  });

  it('keeps Uranian moons moving with their tipped parent, while Triton runs backwards', () => {
    for (const [id, inclination] of [
      ['miranda', 4.425],
      ['ariel', 0.018],
      ['triton', 157.33],
      ['charon', 0.082],
    ] as const) {
      const moon = getMoonById(id)!;
      const pole = new Vector3(0, 1, 0).applyAxisAngle(
        new Vector3(0, 0, 1),
        (getPlanetById(moon.parentPlanetId)!.axialTilt * Math.PI) / 180,
      );
      const shape = moonOrbitShape(moon);
      const normal = moonOrbitPoint(shape, 2, 0, new Vector3())
        .cross(moonOrbitPoint(shape, 2, 0.1, new Vector3()))
        .applyQuaternion(shape.frame);
      expect((normal.angleTo(pole) * 180) / Math.PI).toBeCloseTo(inclination, 1);
    }
  });

  it('registers the moving center on the track in the same plane at every reference epoch', () => {
    for (const moon of moons.filter((m) => m.id !== 'moon')) {
      const data = table(moon.id);
      const shape = moonOrbitShape(moon, 'orrery');
      const ref = moonOrbitPoint(shape, 2, shape.mean, new Vector3()).applyQuaternion(shape.frame);
      sampleElements(shape, moon, catalog.epoch, data);
      const point = moonOrbitPoint(shape, 2, shape.mean, new Vector3()).applyQuaternion(shape.frame);
      expect(point.distanceTo(ref), moon.id).toBeLessThan(0.001);
      const path = moonOrbitPath(shape, 2);
      const at = (i: number) => new Vector3().fromArray(path, 3 * i).applyQuaternion(shape.frame);
      const normal = at(0).cross(at(48)).normalize();
      expect(Math.abs(point.dot(normal))).toBeLessThan(1e-9);
      expect(
        at(0).distanceTo(moonOrbitPoint(shape, 2, 0, new Vector3()).applyQuaternion(shape.frame)),
      ).toBeLessThan(1e-6);
    }
  });

  it('keeps the entire moon mesh clear of the rings at periapsis across the sample range', () => {
    for (const parent of ['saturn', 'uranus']) {
      const planet = getPlanetById(parent)!;
      for (const moon of getMoonsByPlanet(parent)) {
        const data = table(moon.id);
        const shape = moonOrbitShape(moon);
        expect(exploreMoonOrbitRadius(moon, 0.3)).toBe(orreryMoonOrbitRadius(moon));
        const extent =
          Math.max(moonVisualRadius(moon.diameter), orreryMoonBodyRadius(moon)) *
          (moon.shape === 'irregular' ? 2.6 : 1);
        let min = Infinity;
        for (let jd = catalog.first; jd <= catalog.last; jd += catalog.step) {
          sampleElements(shape, moon, jd, data);
          min = Math.min(
            min,
            moonOrbitPoint(shape, orreryMoonOrbitRadius(moon), 0, new Vector3()).length() - extent,
          );
        }
        expect(min, moon.id).toBeGreaterThan(planetDisplayExtent(planet));
      }
    }
  });

  it('keeps the displayed distance between compressed periapsis and apoapsis', () => {
    const moon = getMoonById('pasiphae')!;
    const radius = orreryMoonOrbitRadius(moon);
    const scale = getPlanetById('jupiter')!.visualRadius * 0.6;
    const distances = Array.from({ length: 720 }, (_, i) => sample('pasiphae', (i / 720) * TWO_PI).length());
    expect(Math.min(...distances)).toBeCloseTo(radius + scale * Math.log2(1 - catalog.moons.pasiphae.e), 6);
    expect(Math.max(...distances)).toBeCloseTo(radius + moonOrbitReach(moon), 4);
    expect(sample('pasiphae', 0).length()).toBeCloseTo(Math.min(...distances), 6);
  });

  it('sweeps retrograde moons the opposite way round from prograde ones', () => {
    const sweep = (id: string) => {
      const a = sample(id, 0.2),
        b = sample(id, 0.3);
      return Math.sign(a.z * b.x - a.x * b.z); // +1 = counterclockwise seen from above (+Y)
    };
    expect(sweep('himalia')).toBe(1);
    expect(sweep('valetudo')).toBe(1);
    expect(sweep('carme')).toBe(-1);
    expect(sweep('pasiphae')).toBe(-1);
  });

  it('never draws a captured moon inside Callisto, and lets Valetudo cross the backwards moons', () => {
    const range = (id: string) => {
      const moon = getMoonById(id)!;
      const path = moonOrbitPath(moonOrbitShape(moon)!, orreryMoonOrbitRadius(moon));
      expect(path.length).toBe(MOON_PATH_SEGMENTS * 3);
      const d = Array.from({ length: MOON_PATH_SEGMENTS }, (_, i) =>
        Math.hypot(path[i * 3], path[i * 3 + 1], path[i * 3 + 2]),
      );
      return [Math.min(...d), Math.max(...d)];
    };
    const callisto = orreryMoonOrbitRadius(getMoonById('callisto')!);
    for (const moon of getMoonsByPlanet('jupiter').filter((m) => m.orbitInclination !== undefined))
      expect(range(moon.id)[0]).toBeGreaterThan(callisto);
    // Real distances overlap too: Valetudo reaches 22.7 million km, Carme comes in to 17.1 million km.
    expect(range('valetudo')[1]).toBeGreaterThan(range('carme')[0]);
  });

  it('spins a moon with unknown rotation at the nominal rate instead of pretending it is tidally locked', () => {
    expect(moonSpinHours(getMoonById('himalia')!)).toBe(7.78);
    expect(moonSpinHours(getMoonById('carme')!)).toBe(10);
    expect(moonSpinHours(getMoonById('io')!)).toBeCloseTo(getMoonById('io')!.orbitalPeriod * 24);
  });
});

// Independent geometric position and velocity from JPL Horizons, J2000
// ecliptic, JD 2461391 TDB. Seven days after a stored sample.
const vectors = [
  ['mimas', 6129.5953, 159029.07, -89586.231, -14.476711, 1.1693763, 0.74500443],
  ['enceladus', -204450.41, -100670.84, 72513.376, 6.436078, -9.8122655, 4.5177198],
  ['tethys', -291659.14, 41767.653, 406.50768, -1.4067584, -9.8861844, 5.4011369],
  ['dione', -191985.52, 294356.91, -135562.23, -8.6081064, -4.2040743, 3.031451],
  ['rhea', 514810.01, 70567.122, -85712.841, -1.6417689, 7.4245688, -3.7791322],
  ['titan', 751027.18, -853836.83, 365543.43, 4.3379762, 3.091577, -2.0255189],
  ['hyperion', 1371645.7, -584942.31, 166881.4, 2.3996261, 3.8282227, -2.1451997],
  ['iapetus', -836923.6, -3376085.2, 944016.73, 3.0943943, -0.79875252, -0.43795256],
  ['miranda', 42727.702, -29782.231, -119143.48, -6.0034772, 1.4584839, -2.5171121],
  ['triton', 297628.35, 83231.624, -174225.57, -0.57461926, -3.4622768, -2.6366925],
  ['nereid', -2704112.2, 1724768.9, -40012.171, 0.31477099, -1.7078934, -0.096760353],
  ['phobos', -6307.148, -6600.498, 2675.6116, 1.2928411, -1.5096686, -0.6976038],
  ['europa', 258773.36, 617281.78, 23622.664, -12.744239, 5.2115972, -0.09860749],
  ['charon', 8010.6472, 14886.322, 9905.0264, 0.13628551, 0.040996205, -0.17186473],
] as const;
it.each(vectors)('interpolates %s between epochs without losing orbital phase', (id, x, y, z, dx, dy, dz) => {
  const moon = getMoonById(id)!;
  const shape = moonOrbitShape(moon, 'orrery');
  sampleElements(shape, moon, 2461391, table(id));
  const position = moonOrbitPoint(shape, 2, shape.mean, new Vector3()).applyQuaternion(shape.frame);
  const pole = new Vector3(0, 1, 0).applyQuaternion(shape.frame);
  const expected = new Vector3(x, z, -y);
  const normal = expected.clone().cross(new Vector3(dx, dz, -dy));
  expect((position.angleTo(expected) * 180) / Math.PI).toBeLessThan(0.3);
  expect((pole.angleTo(normal) * 180) / Math.PI).toBeLessThan(0.02);
});
