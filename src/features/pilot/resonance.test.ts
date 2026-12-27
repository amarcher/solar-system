import { phaseAt } from './orbitDrag';
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getMoonById } from '../../data/moons';
import { moonOrbitShape, moonOrbitPoint } from '../../astronomy/moonOrbitShape';
import { moonVisualRadius } from '../../utils/moonFraming';
import { meanAtLongitude, liftPhase, laplace, stretch, teachingOrbit, cycleSeconds, type ResonantMoon } from './resonance';

it('keeps the Laplace angle at 180 degrees and separates the enlarged moons for a full cycle', () => {
  const ids: ResonantMoon[] = ['io', 'europa', 'ganymede'];
  const bodies = ids.map((id) => {
    const moon = getMoonById(id)!;
    return { id, moon, orbit: teachingOrbit(moonOrbitShape(moon), id, 3.13), position: new Vector3() };
  });
  let closest = Infinity;
  for (let i = 0; i <= 1024; i++) {
    const time = (i * cycleSeconds) / 1024;
    const [a, b, c] = ids.map((id) => laplace(id, time));
    expect(Math.cos(a - 3 * b + 2 * c)).toBeCloseTo(-1, 10);
    const radii = bodies.map(({ id, moon, position, orbit }) => {
      const mean = laplace(id, time) - orbit.periapsis;
      moonOrbitPoint(orbit, moon.orbitRadius, mean, position);
      const recovered = meanAtLongitude(
        Math.atan2(-position.z, position.x),
        orbit.periapsis,
        orbit.eccentricity,
      );
      expect(Math.cos(recovered - mean)).toBeCloseTo(1, 12);
      const { x, side } = stretch(id, mean);
      expect(x * side * side).toBeCloseTo(1, 10);
      return moonVisualRadius(moon.diameter) * x;
    });
    for (const j of [0, 1])
      closest = Math.min(
        closest,
        bodies[j].position.distanceTo(bodies[j + 1].position) - radii[j] - radii[j + 1],
      );
  }
  expect(closest).toBeGreaterThan(0);
  expect(ids.map((id) => (laplace(id, cycleSeconds) - laplace(id, 0)) / (2 * Math.PI))).toEqual([4, 2, 1]);
});

it('holds a static bulge on circular orbits and peaks at closest approach on oval ones', () => {
  for (const id of ['io', 'europa', 'ganymede'] as const) {
    const near = stretch(id, 0),
      far = stretch(id, Math.PI);
    const fixed = stretch(id, 0, 0);
    expect(fixed.x).toBeGreaterThan(far.x);
    expect(near.x).toBeGreaterThan(fixed.x);
    for (let i = 0; i < 360; i++) {
      const angle = (i * Math.PI) / 180;
      expect(stretch(id, angle, 0)).toEqual(fixed);
      const figure = stretch(id, angle);
      expect(figure.x).toBeGreaterThanOrEqual(far.x - 1e-10);
      expect(figure.x).toBeLessThanOrEqual(near.x + 1e-10);
      expect(figure.x * figure.side ** 2).toBeCloseTo(1, 10);
    }
  }
});

it.each(['io', 'europa', 'ganymede'] as const)(
  'keeps the correct %s revolution across the seam on both orbits',
  (id) => {
    for (const e of [0, 0.0425, 0.085]) {
      const orbit = { ...teachingOrbit(moonOrbitShape(getMoonById(id)!), id, 3.13), eccentricity: e };
      for (let t = 0; t < cycleSeconds; t += 0.03125) {
        const p = moonOrbitPoint(orbit, 1.6, laplace(id, t) - orbit.periapsis, new Vector3());
        const longitude = Math.atan2(-p.z, p.x);
        expect(phaseAt(id, t - 0.1, longitude, e)).toBeCloseTo(t, 7);
        expect(phaseAt(id, t + 0.1, longitude, e)).toBeCloseTo(t, 7);
      }
    }
  },
);

for (const id of ['io', 'europa', 'ganymede'] as const) {
  it('preserves ' + id + ' direction across both changes of orbital plane', () => {
    const moon = getMoonById(id)!;
    const ordinary = moonOrbitShape(moon);
    const tilt = 3.13;
    const model = teachingOrbit(ordinary, id, tilt);
    const point = (orbit: typeof model, mean: number) =>
      moonOrbitPoint(orbit, moon.orbitRadius, mean, new Vector3()).applyQuaternion(orbit.frame).normalize();
    for (let i = 0; i < 64; ++i) {
      const start = point(ordinary, i * Math.PI / 32);
      const time = liftPhase(id, start, tilt);
      const shown = point(model, laplace(id, time) - model.periapsis);
      const local = shown.clone().applyQuaternion(ordinary.frame.clone().invert());
      const back = point(ordinary, meanAtLongitude(Math.atan2(-local.z, local.x), ordinary.periapsis, ordinary.eccentricity));
      // Small out-of-plane separation remains because only the lesson is coplanar.
      expect(start.angleTo(shown)).toBeLessThan(.01);
      expect(shown.angleTo(back)).toBeLessThan(.01);
      expect(start.angleTo(back)).toBeLessThan(.0001);
    }
  });
}
