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
  const axis = new Vector3(0.31, seed - 0.77, 0.49).normalize();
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
      const plane = Math.max(0, Math.abs(v.dot(axis)) - 0.74);
      v.multiplyScalar(1 + (0.065 * (chip - 0.55) - 0.78 * plane) * (1 - v.x * v.x));
      const shape = Math.sin(5 * v.y + seed * 21) * Math.cos(5 * v.z) + 0.48 * Math.sin(7 * v.x - 2 * v.z);
      v.y *= 0.86 * (1 + 0.105 * shape);
      v.z *= 0.91 * (1 + 0.105 * shape);
      v.x *= 1 - 0.09 * (1 - v.x * v.x) * (0.8 + 0.5 * shape);
      vertices.setXYZ(i, v.x, v.y, v.z);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', vertices);
  geometry.setIndex(new BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  return geometry;
}
