import type {LocalLight} from '../pilot/localLight';
import { useMemo } from 'react';
import { Color, DoubleSide, MathUtils, PlaneGeometry, Vector3 } from 'three';

// Illustrative relief in the moon's local frame. Its center is the same
// northern, parent-facing site used by the landing camera.
const normal = new Vector3(-0.6, 0.8, 0);
const tangent = new Vector3(-0.8, -0.6, 0);
function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function noise(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y);
  const u = MathUtils.smoothstep(x - a, 0, 1),
    v = MathUtils.smoothstep(y - b, 0, 1);
  return MathUtils.lerp(
    MathUtils.lerp(hash(a, b), hash(a + 1, b), u),
    MathUtils.lerp(hash(a, b + 1), hash(a + 1, b + 1), u),
    v,
  );
}

function icePatch(radius: number) {
  const geo = new PlaneGeometry(0.46, 0.46, 256, 256);
  const pos = geo.attributes.position;
  const colors = pos.clone();
  const point = new Vector3(),
    color = new Color();
  const frost = new Color('#c4d8e4'),
    ridge = new Color('#f9f9f6'),
    seam = new Color('#773c2e');
  for (let i = 0; i < pos.count; i++) {
    // Concentrate samples nearest the viewer.
    const x = pos.getX(i),
      y = pos.getY(i);
    const u = x * (0.22 + Math.abs(x) * 3.4),
      v = y * (0.22 + Math.abs(y) * 3.4);
    const coarse = noise(u * 63, v * 63),
      fine = noise(u * 560, v * 560);
    const warp = 0.003 * coarse + 0.0006 * fine;
    const fault = Math.min(
      Math.abs(u - 0.031 + 0.28 * v + warp),
      Math.abs(u - 0.084 - 0.56 * v - warp),
      Math.abs(0.72 * u + 0.88 * v - 0.016 + warp),
      Math.abs(u - 0.009 - 0.05 * v - warp * 0.35),
    );
    const crack = 1 - MathUtils.smoothstep(fault, 0, 0.0016);
    const bank = 1 - MathUtils.smoothstep(Math.abs(fault - 0.0028), 0, 0.0025);
    const height = 0.00045 + coarse * 0.0011 + fine * 0.00042 + bank * 0.0009 - crack * 0.0005;
    const edge = MathUtils.smoothstep(Math.hypot(u, v), 0.16, 0.22);
    point.copy(normal).addScaledVector(tangent, u);
    point.z = v;
    point.setLength(radius * (1 + height - 0.005 * edge));
    pos.setXYZ(i, point.x, point.y, point.z);
    color
      .copy(frost)
      .lerp(ridge, coarse * 0.5 + bank * 0.5)
      .lerp(seam, crack * 0.8)
      .multiplyScalar(0.58 + 0.4 * fine + 0.12 * coarse);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  geo.setAttribute('color', colors);
  geo.computeVertexNormals();
  return geo;
}

export function IceField({ radius,lighting }: { radius: number;lighting?: LocalLight }) {
  const geometry = useMemo(() => icePatch(radius), [radius]);
  return (
    <mesh geometry={geometry} userData={{destination:{kind:'moon',id:'europa',name:'Europa'}}}>
      <meshStandardMaterial {...lighting?.terrain} vertexColors side={DoubleSide} roughness={0.89} />
    </mesh>
  );
}
