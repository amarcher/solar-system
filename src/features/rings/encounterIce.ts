import { BufferGeometry, BufferAttribute, Vector3 } from 'three';

export const iceSeeds = [0.55, 0.91] as const;

// Build closed latitude rings about the impact axis with a single
// vertex at each pole. No UV seam or vertex welding on scene entry.
export function encounterIce(seed: number) {
  const steps = 48,
    sides = 88;
  const count = 2 + (steps - 1) * sides;
  const vertices = new BufferAttribute(new Float32Array(count * 3), 3);
  vertices.setXYZ(0, 1, 0, 0);
  vertices.setXYZ(count - 1, -1, 0, 0);
  const triangles = new Uint16Array(6 * sides * (steps - 1));
  let cursor = 0;
  function triangle(a: number, b: number, c: number) {
    triangles[cursor++] = a;
    triangles[cursor++] = b;
    triangles[cursor++] = c;
  }
  // Broken faces cut across the rounded mass. Constrain each plane
  // outside both poles so rotation preserves the two impact points.
  const cuts = Array.from({ length: 14 }, (_, i) => {
    const azimuth = i * 2.4 + seed * 9;
    const normal = new Vector3(.85 * Math.cos(i * 1.18 + seed * 8),
      Math.cos(azimuth), Math.sin(azimuth)).normalize();
    return { normal, depth: .818 + .105 * Math.sin(i * 4.5 + seed * 17) };
  });
  const v = new Vector3();
  for (let row = 1; row < steps; row++) {
    const theta = (Math.PI * row) / steps,
      r = Math.sin(theta);
    for (let j = 0; j < sides; j++) {
      const i = 1 + (row - 1) * sides + j;
      const next = j + 1 === sides ? i + 1 - sides : i + 1;
      if (row === 1) triangle(0, i, next);
      else {
        triangle(i - sides, i, next);
        triangle(i - sides, next, next - sides);
      }
      if (row === steps - 1) triangle(i, count - 1, next);
      // Taper relief at the poles to stay inside the contact planes.
      const phi = (2 * Math.PI * j) / sides;
      v.set(Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi));
      const a = v.x * 9 + seed * 65,
        b = v.y * 12 + seed * 65,
        c = v.z * 11 + seed * 65;
      const chip =
        Math.abs(Math.sin(a + b) * Math.sin(c - b)) + 0.4 * Math.abs(Math.sin(c * 2.7 + a) * Math.cos(b * 3));
      let radius = 1 + .044 * Math.sin(4 * v.y + seed * 21) * Math.cos(6 * v.z) * r * r;
      for (const { normal, depth } of cuts) {
        const facing = normal.dot(v);
        if (facing > depth / radius) radius = depth / facing;
      }
      v.multiplyScalar(radius + .054 * (chip - .55) * r * r);
      v.y *= .94;
      v.x *= 1 - .07 * r * r;
      vertices.setXYZ(i, v.x, v.y, v.z);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', vertices);
  geometry.setIndex(new BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  return geometry;
}
