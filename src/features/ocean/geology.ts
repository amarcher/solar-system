import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, PlaneGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import type { Sea } from './dive';

export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const vents = [
  [0.35, -7, 6, 1],
  [-1, -6, 3.6, 0.63],
  [1.5, -7, 4.3, 0.61],
  [-5, -10, 5.7, 0.96],
  [6, -13, 8, 1.3],
  [-6, -8, 3, 0.54],
  [4, 9, 6, 1],
];
const floor = -34;
// Shared sculpted meshes for both eyes. Leave the vertical descent corridor open.
export function geology(sea: Sea) {
  const random = generator(sea === 'europa' ? 37 : 11);
  const noise = new SimplexNoise({ random });
  const n = (x: number, z: number) => noise.noise(x, z);
  function relief(x: number, z: number, roof: boolean) {
    const ridge = x + 0.87 * n(x * 0.14, z * 0.1) + 0.19 * n(x * 0.7, z * 0.5);
    const rough = 0.29 * n(x * 0.9, z * 0.86) + 0.12 * n(x * 2, z * 2) + 0.06 * n(x * 5, z * 5);
    if (roof) {
      const seam = Math.abs(Math.sin(ridge * 0.64 + z * 0.11));
      if (sea === 'europa') {
        // A blind cleft in the underside, widening toward the probe. Both
        // walls belong to the same continuous grid, including the dark apex.
        const drift = n(x * .16, z * .21);
        const across = x + .52 * z + 3.55 + .38 * drift + .11 * rough;
        const width = .85 + .22 * n(z * .26, 5);
        const wall = Math.exp(-((across / width) ** 4) * 2.5);
        const lip = Math.exp(-5 * (Math.abs(across) - width) ** 2);
        return 4.7 + .65 * drift + .68 * rough + .68 * seam ** .4
          + 3.55 * wall - .86 * lip - .47 * Math.cos(z * .63 + x * .37);
      }
      return 5.8 + 1.55 * n(x * 0.21, z * 0.14) + rough + 1.6 * Math.pow(seam, 4) - 1.7 * Math.exp(-seam * 7);
    }
    return floor + (1.35 * n(x * 0.2, z * 0.22) + rough) * Math.min(1, Math.hypot(x, z) / 6);
  }
  const meshes: BufferGeometry[] = [];
  for (const roof of [true, false]) {
    const g = new PlaneGeometry(2, 2, 224, 224).rotateX(roof ? Math.PI * 0.5 : -Math.PI * 0.5);
    const stretch = (v: number) => 12 * v + 32 * v ** 5;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = stretch(p.getX(i)),
        z = stretch(p.getZ(i));
      p.setXYZ(i, x, relief(x, z, roof), z);
    }
    g.computeVertexNormals();
    g.deleteAttribute('uv');
    meshes.push(g);
  }
  for (let i = 0; i < 610; i++) {
    const roof = i < 160;
    const x = (random() - 0.5) * 34,
      z = (random() - 0.5) * 34;
    if (Math.hypot(x, z) < 3.4) continue;
    const r = 0.055 + 1.05 * random() ** 3;
    // Skip hanging boulders without shifting the seeded seafloor sequence.
    if (roof && sea === 'europa') {
      random(); // rotation
      continue;
    }
    const g = new IcosahedronGeometry(1, sea === 'europa' && !roof && r > .55 ? 2 : 1);
    g.scale(r, r * (roof ? 1.8 : 1), r * 1.55);
    // Keep the two large terrain grids indexed when batching the rubble.
    g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (sea === 'europa' && !roof) {
      // Fractured faces and broader bases. Sample the same warp for every
      // duplicate corner of the icosahedron so the facets stay joined.
      const vertices = g.attributes.position;
      for (let j = 0; j < vertices.count; j++) {
        const u = vertices.getX(j), v = vertices.getY(j), w = vertices.getZ(j);
        const scale = 1 + .21 * n(x + u * 1.9, z + w * 1.6 + v) - .14 * v / r;
        vertices.setXYZ(j, u * scale, v * scale * .74, w * scale * .76);
      }
      const smooth = g.attributes.normal.clone();
      g.computeVertexNormals();
      const normal = g.attributes.normal;
      const blended = new Vector3();
      const original = new Vector3();
      for (let j = 0; j < normal.count; j++) {
        blended.fromBufferAttribute(normal, j).lerp(original.fromBufferAttribute(smooth, j), .55).normalize();
        normal.setXYZ(j, blended.x, blended.y, blended.z);
      }
    }
    g.rotateY(random() * 0.75);
    g.translate(x, relief(x, z, roof), z);
    g.deleteAttribute('uv');
    meshes.push(g);
  }
  if (sea === 'enceladus')
    for (const [x, z, h, r] of vents) {
      const points: number[] = [],
        faces: number[] = [];
      const base = relief(x, z, false);
      for (let j = 0; j <= 42; j++) {
        const t = Math.min(1, j / 39);
        const radius =
          r *
          (j === 42
            ? 0.08
            : j === 41
              ? 0.18
              : j === 40
                ? 0.36
                : 0.48 + 1.2 * (1 - t) ** 5 + 0.19 * n(13 * t, z));
        for (let i = 0; i < 40; i++) {
          const a = (i * Math.PI) / 20;
          const w =
            radius * (1 + 0.34 * n(Math.cos(a) * 2 + z, Math.sin(a) * 2 + t * 3) + 0.13 * n(i, t * 23));
          points.push(
            x + w * Math.sin(a) + 0.25 * Math.sin(t * 7) * (1 - t),
            base - 0.8 + (h + 0.8) * t + 0.12 * n(i, z) - (j === 42 ? 0.76 : 0),
            z + w * Math.cos(a),
          );
          if (j > 0) {
            const k = 40 * j + i,
              l = 40 * j + ((i + 1) % 40);
            faces.push(k - 40, l - 40, k, k, l - 40, l);
          }
        }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(points, 3));
      g.setIndex(faces);
      g.computeVertexNormals();
      meshes.push(g);
    }
  const result = mergeGeometries(meshes);
  const mouths = vents.map(([x, z, h]) => new Vector3(x, relief(x, z, false) + h, z));
  return { result, mouths };
}
