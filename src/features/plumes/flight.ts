import { enceladusSouth } from '../../data/textureManifest';
import { Vector3 } from 'three';
import { getMoonById } from '../../data/moons';

const moon = getMoonById('enceladus')!;
export const radius = moon.diameter * 500;
export const gravity = moon.gravity;
export const escapeSpeed = Math.sqrt(2 * gravity * radius);
export const separation = (moon.distanceFromPlanet * 1000) / radius;
export const atlas = enceladusSouth.provenance.sourceUrl;
export const survey = 'https://www.jpl.nasa.gov/images/pia17188-surveyors-map-of-enceladus-geyser-basin/';
export const cassini = 'https://science.nasa.gov/mission/cassini/science/enceladus/';
export const sourceSize = 9166;
export const crop = 4096;
export const polarTexture = enceladusSouth.variants[0].path;

// Selected centers read by eye on a 744 × 744 rendering of Cassini
// PIA17188 (1863 square). These are representative, not a vent catalog.
export const stripes = {
  Damascus: [
    [134, 269],
    [164, 303],
    [195, 351],
    [223, 378],
    [239, 425],
    [258, 468],
    [269, 500],
    [282, 510],
    [302, 532],
    [330, 572],
  ],
  Baghdad: [
    [178, 176],
    [210, 235],
    [251, 264],
    [296, 301],
    [327, 337],
    [354, 371],
    [377, 417],
    [400, 475],
    [409, 522],
    [422, 544],
    [461, 525],
    [490, 552],
  ],
  Cairo: [
    [274, 116],
    [359, 169],
    [389, 212],
    [416, 241],
    [449, 294],
    [470, 346],
    [489, 374],
    [513, 392],
    [539, 450],
    [545, 480],
  ],
  Alexandria: [
    [447, 78],
    [470, 143],
    [526, 235],
    [569, 275],
  ],
} as const;
// Register the two south stereographic maps by image correlation.
// +Y points south, -Z toward Saturn, +X right on the south-up map.
// 110 m/px at the pole. Inverse stereographic projection on a unit sphere.
export function vent(x: number, y: number) {
  const turn = (176.9 * Math.PI) / 180;
  const scale = (1.1 * 1863) / 744 / (sourceSize / 2);
  const u = scale * ((x - 372) * Math.cos(turn) - (y - 372) * Math.sin(turn));
  const v = scale * ((x - 372) * Math.sin(turn) + (y - 372) * Math.cos(turn));
  const q = u * u + v * v;
  return new Vector3(2 * u, 1 - q, 2 * v).divideScalar(1 + q);
}
export const sources = Object.values(stripes)
  .flat()
  .map(([x, y]) => vent(x, y));

// Velocity Verlet in a fixed, spherical two-body model. Positions in
// Enceladus radii, velocity in radii/s. Stop at the first impact or
// outside the view. Saturn, rotation and gas drag are omitted.
export function trajectory(speed: number, angle: number) {
  const step = 8,
    mu = gravity / radius;
  let x = 0,
    y = 1,
    vx = (speed * Math.sin(angle)) / radius,
    vy = (speed * Math.cos(angle)) / radius;
  const points = [[0, 1]];
  while (points.length < 1100) {
    const r = Math.hypot(x, y),
      h = (step * 0.5 * mu) / r ** 3;
    vx -= x * h;
    vy -= y * h;
    x += vx * step;
    y += vy * step;
    const next = Math.hypot(x, y);
    if (next < 1) {
      const t = (r - 1) / (r - next);
      const [a, b] = points.at(-1)!;
      points.push([a + (x - a) * t, b + (y - b) * t]);
      break;
    }
    points.push([x, y]);
    if (next > 3.7) break;
    const k = (step * 0.5 * mu) / next ** 3;
    vx -= x * k;
    vy -= y * k;
  }
  return { points, seconds: (points.length - 1) * step };
}
export const launches = [
  { speed: 145, angle: -0.37, color: '#ffbe54' },
  { speed: 310, angle: 0.34, color: '#65e5ff' },
] as const;
export const tests = launches.map((l) => trajectory(l.speed, l.angle));
// Compare at a shared time, including a short hold at the end.
export const period = Math.max(...tests.map((t) => t.seconds)) + 450;
export function sample(points: number[][], seconds: number, into: Vector3) {
  const u = Math.min(points.length - 1, Math.max(0, seconds / 8)),
    i = Math.floor(u);
  const a = points[i],
    b = points[Math.min(i + 1, points.length - 1)];
  return into.set(a[0] + (b[0] - a[0]) * (u - i), a[1] + (b[1] - a[1]) * (u - i), 0);
}
