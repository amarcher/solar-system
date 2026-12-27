import { shore } from './kraken';
import { reflectionPitch, reflectionYaw } from './seaLight';

// Unfold the two equal-angle rays at mean sea level. In plan view
// they continue along the same bearing, with a V-shaped height profile.
const dx = -Math.sin(reflectionYaw);
const dz = -Math.cos(reflectionYaw);
const slope = -Math.tan(reflectionPitch);

// shore() is piecewise linear over a 25 cm grid split along x = z
// in each cell. A straight ray only needs testing at triangle edges.
function crossings(origin: number, velocity: number) {
  const step = .25 / Math.abs(velocity);
  const cell = origin * 4 * Math.sign(velocity);
  return { next: (Math.floor(cell) + 1 - cell) * step, step };
}

export function glintPath(x: number, z: number, height: number) {
  const distance = height / slope;
  const at = (d: number) => shore(x + d * dx, z + d * dz);
  if (at(distance) >= 0) return { distance, state: 'land' } as const;

  // The encoded coast tops out below 45 m. Skip the sections where
  // even the tallest possible ridge cannot cut the ray.
  const reach = 45 / slope;
  const start = Math.max(0, distance - reach);
  const east = x + dx * start;
  const south = z + dz * start;
  const a = crossings(east, dx);
  const b = crossings(south, dz);
  const c = crossings(east - south, dx - dz);
  for (;;) {
    const offset = Math.min(a.next, b.next, c.next);
    const d = start + offset;
    if (!(offset <= reach * 2 && d <= distance + reach)) break;
    if (at(d) >= Math.abs(distance - d) * slope)
      return { distance, state: d < distance ? 'hidden' : 'shadow' } as const;
    if (offset === a.next) a.next += a.step;
    if (offset === b.next) b.next += b.step;
    if (offset === c.next) c.next += c.step;
  }
  return { distance, state: 'open' } as const;
}
