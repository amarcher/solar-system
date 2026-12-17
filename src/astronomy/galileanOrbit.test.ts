import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getMoonById } from '../data/moons';
import { preload, loadedEngine } from './AstronomyService';
import { sampleGalileanOrbit } from './galileanOrbit';
import { moonOrbitShape, moonOrbitPoint } from './moonOrbitShape';
import { satellites, jovianLightTravel } from './telescope';
import { DEFAULT_OBSERVER } from './types';
import { lightReading } from '../voice/guideSky';

beforeAll(async () => {
  await preload();
});

it.each(satellites)(
  'keeps %s and its orbit in the J2000 ecliptic, including outside the element tables',
  (id) => {
    const A = loadedEngine();
    const shape = moonOrbitShape(getMoonById(id)!, 'orrery');
    for (const year of [2020, 1980, 1999, 2000, 2014, 2026, 2051, 2100, 2020]) {
      const date = new Date(Date.UTC(year, 11, 21, 17, 20));
      sampleGalileanOrbit(shape, id, date.getTime());
      const state = A.RotateState(A.Rotation_EQJ_ECL(), A.JupiterMoons(date)[id]);
      const position = new Vector3(state.x, state.z, -state.y);
      const normal = position.clone().cross(new Vector3(state.vx, state.vz, -state.vy));
      const drawn = moonOrbitPoint(shape, 2, shape.mean, new Vector3()).applyQuaternion(shape.frame);
      expect(drawn.angleTo(position)).toBeLessThan(1e-7);
      expect(new Vector3(0, 1, 0).applyQuaternion(shape.frame).angleTo(normal)).toBeLessThan(1e-7);
      expect(shape.eccentricity).toBeLessThan(0.025);
    }
  },
);

it('agrees with the independent Horizons Europa check between table dates', () => {
  const A = loadedEngine();
  const shape = moonOrbitShape(getMoonById('europa')!, 'orrery');
  sampleGalileanOrbit(shape, 'europa', A.AstroTime.FromTerrestrialTime(2461391 - 2451545).date.getTime());
  const drawn = moonOrbitPoint(shape, 2, shape.mean, new Vector3()).applyQuaternion(shape.frame);
  // JPL Horizons 502 relative to 599 at JD 2461391, same fixture as moonOrbitShape.test.
  const expected = new Vector3(258773.36, 23622.664, -617281.78);
  expect((drawn.angleTo(expected) * 180) / Math.PI).toBeLessThan(0.05);
});

it('keeps the delay and the orbital angle distinct, and takes the date from the simulation', () => {
  const at = new Date('2020-12-21T17:20Z');
  const io = jovianLightTravel(at, DEFAULT_OBSERVER, 'io');
  const europa = jovianLightTravel(at, DEFAULT_OBSERVER, 'europa');
  expect(Math.round(io.minutes)).toBe(49);
  expect(europa.minutes).toBe(io.minutes);
  expect(io.degrees).toBeCloseTo(6.91, 1);
  expect(europa.degrees).toBeCloseTo(3.48, 1);
  expect(lightReading('How old is this light?', at, DEFAULT_OBSERVER, 'europa')).toMatch(
    /49 minutes.*Europa moves about 3.5 degrees/,
  );
  expect(lightReading('How old is this light?', at, DEFAULT_OBSERVER, 'titan')).toBeUndefined();
  expect(lightReading('Why did we fly there?', at, DEFAULT_OBSERVER, 'io')).toBeUndefined();
  expect(
    lightReading('How old is the light from Jupiter?', new Date('2026-12-17T22:26Z'), DEFAULT_OBSERVER),
  ).toMatch(/40 minutes.*Io moves about 5.6 degrees/);
});
