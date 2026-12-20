import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from 'three';
import { pad } from './scout';
import type { washPaths } from './washField';

type Tracks = ReturnType<typeof washPaths>;
export const bedWidth = 10;
const size = 256;
const pixels = size / bedWidth;

// An illustrated change in surface reflectance. Spread each track's weight
// over two short trails. Narrow streaks start at the first hop, wider fans
// settle toward the end. The airborne veil has no mapped landing point.
export function sandTransfer(paths: Tracks) {
  const field = new Float32Array(size * size);
  for (const { start, end, fine, size: radius } of paths) {
    if (fine) continue;
    const x = size * 0.5 + (start.x - pad.x) * pixels;
    const z = size * 0.5 + (start.z - pad.z) * pixels;
    const dx = (end.x - start.x) * pixels,
      dz = (end.z - start.z) * pixels;
    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      for (let side = 0; side < 2; side++) {
        const u = side ? 1 - 0.28 * t : 0.22 * t;
        const cx = x + u * dx - 0.5,
          cz = z + u * dz - 0.5;
        const reach = side ? 3.6 : 2.3;
        const weight = (side ? 1 : -1) * radius * 100 * (1 - t * 0.7);
        const left = Math.floor(cx - reach),
          top = Math.floor(cz - reach);
        // Compact biquadratic kernel, normalized by area.
        for (let row = top + 1; row <= cz + reach; row++) {
          for (let col = left + 1; col <= cx + reach; col++) {
            const r = 1 - ((row - cz) ** 2 + (col - cx) ** 2) / (reach * reach);
            if (r > 0) field[row * size + col] += (weight * r * r) / (reach * reach);
          }
        }
      }
    }
  }
  return field;
}

export function bedTexture(paths: Tracks) {
  const bytes = Uint8Array.from(sandTransfer(paths), (n) => 128 + Math.round(127 * Math.tanh(n * 0.8)));
  const map = new DataTexture(bytes, size, size, RedFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Leave the bed undisturbed until grains actually move. At low speed only
// a small fraction of the grains can be lifted. Shutdown leaves marks behind.
export function settleBed(level: number, strength: number, dt: number) {
  const target = Math.min(1, Math.max(0, (strength - 0.1) / 0.78));
  return level + Math.max(0, target - level) * -Math.expm1(-Math.min(0.08, Math.max(dt, 0)) * 0.85 * target);
}
