import { MathUtils, Vector3 } from 'three';
import { getHeliocentricPosition, planetPole } from '../../astronomy/AstronomyService';

export type SeasonalWorld = 'uranus' | 'saturn' | 'earth';
const day = 86400000;
// Start at southern summer on each world. The initial dates bracket
// the extremum. The actual boundaries come from the changing Sun angle.
const ranges = {
  uranus: [Date.UTC(1985, 8, 28), 30688.5],
  saturn: [Date.UTC(2002, 9, 26), 10759.22],
  earth: [Date.UTC(2025, 11, 21), 365.256],
};
export function geometry(world: SeasonalWorld, time: number) {
  const date = new Date(time);
  const { x, y, z } = getHeliocentricPosition(world, date);
  const position = new Vector3(x, z, -y);
  const pole = new Vector3().copy(planetPole(world, date)).normalize();
  const sunlight = position.clone().normalize().negate();
  // Geographic north follows the IAU convention. On Uranus the spin is
  // retrograde, so the angular momentum points the other way.
  const latitude = Math.asin(MathUtils.clamp(pole.dot(sunlight), -1, 1)) * MathUtils.RAD2DEG;
  return { time, position, pole, sunlight, latitude };
}

export function seasonBoundaries(world: SeasonalWorld) {
  const [start, days] = ranges[world];
  const year = days * day;
  // Locate both crossings and both extremes independently. Eccentricity
  // makes the four intervals unequal. Return the next southern summer too.
  return Array.from({ length: 5 }, (_, i) => {
    const center = start + (i * year) / 4;
    let left = center - year * 0.09,
      right = center + year * 0.09;
    const score = (time: number) => {
      const a = geometry(world, time).latitude;
      return i % 2 ? -Math.abs(a) : i === 2 ? a : -a;
    };
    for (let j = 0; j < 40; j++) {
      const third = (right - left) / 3;
      if (score(left + third) > score(right - third)) right -= third;
      else left += third;
    }
    return Math.round((left + right) / 2);
  });
}

// The small orbit in the scene uses a common physical scale on all axes.
// Draw the Sun at the focus, preserving the distance change around the orbit.
export function orbitPath(world: SeasonalWorld, times: number[]) {
  const points = Array.from(
    { length: 361 },
    (_, i) => geometry(world, times[0] + ((times[4] - times[0]) * i) / 360).position,
  );
  const radius = Math.max(...points.map((p) => p.length()));
  const normal = points[0].clone().cross(points[90]).normalize();
  const spin = geometry(world, times[0]).pole.multiplyScalar(world === 'uranus' ? -1 : 1);
  return { points, radius, normal, tilt: normal.angleTo(spin) * MathUtils.RAD2DEG };
}
