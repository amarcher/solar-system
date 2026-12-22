import { width, length } from './kraken';
import { swells } from './titan';

// waveVertex can multiply individual swells by at most 1.03 (windField).
// Shelf, mesh and distance filters only attenuate. Include rounding headroom.
export const waveLimit = 0.02 + 1.03 * swells.reduce((h, s) => h + Math.abs(s.amplitude), 0);

// Height bounds in metres for the unsmoothed one-metre coast map. Each
// 4 m square includes the support of bankVertex's cubic filter, its .044 m
// chip noise and a guard texel. Wrap both axes as the texture sampler does.
// Cache local squares for nearby grid tiles and upward-looking stone tests.
export class BankCeiling {
  private keys = new Int32Array(32 * 32).fill(-1);
  private heights = new Float32Array(32 * 32);
  private lows = new Float32Array(32 * 32);
  private data?: Uint8Array;

  use(data: Uint8Array) {
    if (data !== this.data) {
      this.data = data;
      this.keys.fill(-1);
    }
  }

  maximum(x: number, z: number, radius: number, range?: { bottom: number }) {
    const data = this.data;
    if (!data) return 45;
    let high = -20, low = 44;
    const right = Math.floor((x + radius) / 4),
      bottom = Math.floor((z + radius) / 4);
    for (let j = Math.floor((z - radius) / 4); j <= bottom; j++) {
      for (let i = Math.floor((x - radius) / 4); i <= right; i++) {
        const a = (i * 4 + width / 2) & (width - 1),
          b = (j * 4 + length / 2) & (length - 1);
        const slot = (i & 31) + 32 * (j & 31);
        const key = a + width * b;
        if (this.keys[slot] !== key) {
          let peak = 0, trough = 65535;
          for (let v = b - 3; v <= b + 7; v++) {
            const row = (v & (length - 1)) * width;
            for (let u = a - 3; u <= a + 7; u++) {
              const k = 4 * (row + (u & (width - 1)));
              const h = data[k] * 256 + data[k + 1];
              peak = Math.max(peak, h);
              trough = Math.min(trough, h);
            }
          }
          this.keys[slot] = key;
          this.lows[slot] = trough / 1024 - 20 - 0.15;
          this.heights[slot] = peak / 1024 - 20 + 0.15;
        }
        low = Math.min(low, this.lows[slot]);
        high = Math.max(high, this.heights[slot]);
      }
    }
    if (range) range.bottom = low;
    return high;
  }
}

// Before submitting a stereo stone, bound the first shore(p) test in
// TitanLandscape's XR_SEA shader over the *whole* jitter cell. Level-zero
// bilinear filtering cannot leave the range of its supporting texels.
// A red byte r bounds the RG height by [r/4 - 20, (r+1)/4 - 20] metres.
// Leave at least 25 cm for texture interpolation and coordinate rounding.
export function outsideStoneBand(data: Uint8Array, x: number, z: number, talus: boolean) {
  // Bank cells span one metre. Talus cells span 2/5 m and can straddle
  // a texel boundary. Include both endpoints, even across the map seam.
  const left = talus ? Math.floor((2 * x) / 5) : x;
  const right = talus ? Math.ceil((2 * x + 2) / 5) : x + 1;
  const start = talus ? Math.floor((2 * z) / 5) : z;
  const end = talus ? Math.ceil((2 * z + 2) / 5) : z + 1;
  let low = 255,
    high = 0;
  for (let j = start; j <= end; j++) {
    const row = ((j + length / 2) & (length - 1)) * width;
    for (let i = left; i <= right; i++) {
      const r = data[4 * (row + ((i + width / 2) & (width - 1)))];
      low = Math.min(low, r);
      high = Math.max(high, r);
    }
  }
  // Bank rejects below -2.5 m. Talus rejects outside ±0.94 m.
  return talus ? high < 75 || low >= 85 : high < 69;
}
