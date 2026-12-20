import { IcosahedronGeometry, Vector3 } from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Published approximate widths from PIA07232. A single DISR image
// doesn't constrain the depth, back surfaces or detailed material.
export const widths = [0.15, 0.04] as const;

export function pebbleShape(index: 0 | 1) {
  const shell = new IcosahedronGeometry(1, index === 0 ? 21 : 13);
  shell.deleteAttribute('normal');
  shell.deleteAttribute('uv');
  const geometry = mergeVertices(shell);
  shell.dispose();
  const p = geometry.attributes.position,
    v = new Vector3();
  const noise = new ImprovedNoise();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const { x, y, z } = v;
    const relief = (f: number) => noise.noise(x * f + index * 47, y * f + 3.1, z * f + 0.79);
    const r = 1 + 0.145 * relief(1.7) + 0.04 * relief(4.1) + 0.013 * relief(9);
    // A broad, abraded face and a more rounded smaller companion.
    v.multiplyScalar(r);
    if (!index) {
      v.y = Math.min(0.69 + x * 0.06 + z * 0.13 + 0.04 * relief(3), v.y) * 0.62 + 0.09 * x;
      v.z *= 0.71;
      v.x += 0.12 * y;
    } else {
      v.y *= 0.89;
      v.z *= 0.91;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.center();
  const factor = widths[index] / geometry.boundingBox!.getSize(v).x;
  geometry.scale(factor, factor, factor);
  geometry.computeVertexNormals();
  return geometry;
}
