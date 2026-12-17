// npx tsx scripts/tycho-sunrise.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { loadTycho, elevation, tycho, lunarRadius, lunarNorth, east } from '../src/features/pilot/tycho';
import { loadPeak, peakGround } from '../src/features/pilot/peak';

globalThis.fetch = async (url) => new Response(readFileSync('public' + url));
await Promise.all([loadTycho(), loadPeak()]);
const p = new Vector3();
const radius = 1.004 * lunarRadius;
// Scan from east to west. Only the upper convex hull of the terrain to
// the east can block the Sun. Store the angle to its highest tangent.
function scan(width: number, height: number, spacing: number, left: number, north: number) {
  const result = new Uint8Array(width * height);
  const xs = new Float64Array(4096),
    zs = new Float64Array(4096);
  for (let j = 0; j < height; j++) {
    const y = north - j * spacing;
    let count = 0;
    function add(x: number) {
      p.copy(tycho)
        .addScaledVector(east, x / lunarRadius)
        .addScaledVector(lunarNorth, y / lunarRadius)
        .normalize();
      const peak = peakGround(p);
      const r = peak === undefined ? radius + (elevation(p)?.meters ?? 0) : lunarRadius * (1 + peak);
      const X = r * p.dot(east),
        Z = r * p.dot(tycho);
      const slope = (i: number) => (zs[i] - Z) / (xs[i] - X);
      while (count > 1 && slope(count - 1) <= slope(count - 2)) count--;
      const angle = count ? Math.atan(slope(count - 1)) : 0;
      xs[count] = X;
      zs[count++] = Z;
      return Math.min(255, Math.max(0, Math.round((angle * 1800) / Math.PI)));
    }
    // Include the far rim when computing the high-resolution floor map.
    for (let x = 65472; x > left + (width - 1) * spacing; x -= 128) add(x);
    for (let i = width - 1; i >= 0; i--) result[j * width + i] = add(left + i * spacing);
  }
  return result;
}
const regional = scan(1024, 1024, 128, -65472, 65472);
const local = scan(2048, 3584, 4, -8000, 2600);
console.log('floor horizon in tenths of a degree', local[3275 * 2048 + 1200]);
writeFileSync('public/terrain/tycho-east.bin', gzipSync(Buffer.concat([regional, local])));
