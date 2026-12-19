import { BufferGeometry, Float32BufferAttribute, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { terrainMeters, rocks } from '../pilot/rockyWorld';

export function sequence(seed = 102) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
// Kilometres in a local tangent plane near Venera 13. Resolve progressively
// smaller ledges toward the landing site, keeping a flat pad at the origin.
export function slopes() {
  const random = sequence(),
    noise = new SimplexNoise({ random });
  const n = (x: number, z: number) => noise.noise(x, z);
  const rad = Math.PI / 180,
    lat = -7.5 * rad,
    lon = 303 * rad,
    r = rocks.venus.radius / 1000;
  const base = terrainMeters('venus', lon, lat);
  function height(x: number, z: number) {
    const d = Math.hypot(x, z);
    const dem = terrainMeters('venus', lon + x / (r * Math.cos(lat)), lat - z / r);
    const cone = Math.hypot(x + 0.42, z + 1.85);
    const hill = Math.max(0, 1 - cone / 1.64) ** 1.65;
    const basalt =
      0.086 * n(x * 0.63, z * 0.63) +
      0.034 * n(x * 2.5, z * 2.5) +
      0.009 * n(x * 10, z * 10) +
      0.003 * n(x * 30, z * 30);
    const escarpment =
      0.48 * hill - 0.117 * Math.exp(-cone * cone * 31) + basalt + 0.006 * Math.sin(basalt * 200);
    const ledges = 0.0023 * n(x * 53, z * 53) + 0.0008 * n(x * 190, z * 190) + 0.00028 * n(x * 440, z * 440);
    return (
      (dem - base) / 1000 -
      (d * d) / (2 * r) +
      escarpment * (1 - Math.exp(-d * d * 1.34)) +
      ledges * (1 - Math.exp(-d * d * 3200)) +
      (0.000055 * n(x * 750, z * 750) + 0.000031 * n(x * 3100, z * 3100)) * Math.min(1, d * 900)
    );
  }
  const g = new PlaneGeometry(2, 2, 288, 288).rotateX(-Math.PI / 2);
  const stretch = (t: number) => 0.015 * t + 0.54 * t ** 3 + 7 * t ** 7 + 158 * t ** 13;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = stretch(p.getX(i)),
      z = stretch(p.getZ(i));
    p.setXYZ(i, x, height(x, z), z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  // Broken polygonal plates, with a second lip and tilted top faces.
  const points: number[] = [],
    indices: number[] = [];
  function slab(x: number, z: number, w: number) {
    const N = 5 + Math.floor(4 * random());
    const y = height(x, z);
    const tilt = (random() - 0.5) * 0.23;
    const tall = (0.085 + random() * 0.29) * w;
    const shape = 0.48 + 0.62 * random();
    const a0 = random() * Math.PI * 2;
    const start = points.length / 3;
    const rim = Array.from({ length: N }, () => 0.77 + random() * 0.35);
    for (let j = 0; j < 5; j++) {
      const offset = [-2.5, 0.23, 0.49, 0.86, 1][j];
      const size = [0.85, 1, 0.95, 1, 0.85][j];
      for (let i = 0; i < N; i++) {
        const a = a0 + (i * Math.PI * 2) / N;
        const dx = Math.cos(a) * rim[i] * size * w,
          dz = Math.sin(a) * rim[i] * size * w * shape;
        points.push(x + dx, y + tall * (offset + 0.12 * random()) + tilt * dx, z + dz);
        const k = start + j * N + i,
          l = start + j * N + ((i + 1) % N);
        if (j) indices.push(k - N, k, l - N, k, l, l - N);
        if (j === 4 && i > 0 && i < N - 1) indices.push(start + 4 * N, l, k);
      }
    }
  }
  for (let i = 0; i < 2250; i++) {
    const a = random() * Math.PI * 2,
      d = 0.001 + random() ** 3 * 0.077;
    const w = 0.000012 + d * (0.012 + 0.074 * random() ** 4);
    slab(Math.cos(a) * d, Math.sin(a) * d, w);
  }
  for (let i = 0; i < 340; i++) {
    const a = random() * Math.PI * 2,
      d = 0.002 + random() ** 2 * 0.018;
    slab(Math.cos(a) * d, Math.sin(a) * d, 0.00024 + random() ** 3 * 0.00089);
  }
  const pieces = new BufferGeometry();
  pieces.setAttribute('position', new Float32BufferAttribute(points, 3));
  pieces.setIndex(indices);
  pieces.computeVertexNormals();
  return mergeGeometries([g, pieces]);
}
