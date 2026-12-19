import { Float32BufferAttribute, PlaneGeometry } from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { terrainMeters, rocks, terrainMapped } from '../pilot/rockyWorld';
import { longitude } from './dawn';

// Kilometres in a tangent frame. -Z is east. The eye is just above a
// weathered outcrop. All relief below the DEM sample spacing is artistic.
const radius = rocks.mercury.radius / 1000;
export function ridge() {
  let seed = 203;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const noise = new SimplexNoise({ random });
  const n = (x: number, y: number) => noise.noise(x, y);
  const craters = Array.from({ length: 180 }, () => {
    const r = 0.018 + random() ** 3 * 1.1;
    const z = -r * (2 + 24 * random());
    const x = (random() - 0.5) * (Math.abs(z) + r * 5);
    return { x, z, r };
  });
  const base = terrainMeters('mercury', (longitude * Math.PI) / 180, 0) / 1000;
  const simulated = !terrainMapped('mercury');
  function height(x: number, z: number) {
    const d = Math.hypot(x, z);
    let h =
      terrainMeters('mercury', (longitude * Math.PI) / 180 - z / radius, -x / radius) / 1000 -
      base -
      (d * d) / (2 * radius);
    // Weathered escarpment, then patch in small impact basins below it.
    h += 0.095 * Math.exp(-d * d * 12) - 0.097;
    if (simulated) h += 0.21 * Math.exp(-((z + 34) ** 2) / 20);
    const size = Math.min(1, d * 0.44);
    h +=
      size *
      (0.027 * n(x * 0.64, z * 0.64) +
        0.011 * n(x * 2, z * 2) +
        0.005 * n(x * 6, z * 6) +
        0.002 * n(x * 14, z * 14));
    h += Math.min(1, d * 10) * (0.00065 * n(x * 48, z * 48) + 0.00024 * n(x * 120, z * 120));
    if (d < 40)
      for (const c of craters) {
        const dx = Math.abs(x - c.x);
        if (dx > c.r * 1.55 || Math.abs(z - c.z) > c.r * 1.55) continue;
        const s = Math.hypot(dx, z - c.z) / c.r;
        h += c.r * (0.046 * Math.exp(-36 * (s - 1) ** 2) - 0.115 * Math.max(0, 1 - s * s) ** 2);
      }
    return h;
  }
  const w = 256,
    h = 320;
  const g = new PlaneGeometry(2, 2, w, h).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const horizon = new Float32Array(p.count);
  const stretch = (x: number) => 0.55 * x + 5 * x ** 3 + 95 * x ** 7;
  for (let i = 0; i < p.count; i++) {
    const x = stretch(p.getX(i)),
      z = stretch(p.getZ(i));
    p.setXYZ(i, x, height(x, z), z);
  }
  // For parallel rays at the equator the Sun travels directly up and down.
  // Sweep toward the west and keep the upper convex hull of all eastern
  // samples. Its tangent gives each vertex its own time of first light.
  for (let col = 0; col <= w; col++) {
    const stack: number[] = [];
    for (let i = col; i < p.count; i += w + 1) {
      const slope = (j: number) => (p.getY(j) - p.getY(i)) / (p.getZ(i) - p.getZ(j));
      while (stack.length > 1 && slope(stack[stack.length - 1]) <= slope(stack[stack.length - 2]))
        stack.pop();
      horizon[i] = stack.length ? Math.atan(slope(stack[stack.length - 1])) : -Math.PI / 2;
      stack.push(i);
    }
  }
  g.setAttribute('horizon', new Float32BufferAttribute(horizon, 1));
  g.computeVertexNormals();
  let skyline = -1;
  for (let i = w / 2; p.getZ(i) < 0; i += w + 1)
    skyline = Math.max(skyline, Math.atan2(p.getY(i), -p.getZ(i)));
  return { g, skyline };
}
