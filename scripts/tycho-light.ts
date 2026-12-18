// npx tsx scripts/tycho-light.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { loadTycho, elevation, tycho, lunarRadius, lunarNorth, east } from '../src/features/pilot/tycho';
import { loadPeak, peakGround } from '../src/features/pilot/peak';

globalThis.fetch = async (url) => new Response(readFileSync('public' + url));
await Promise.all([loadTycho(), loadPeak()]);
const p = new Vector3();
// Heights above Tycho's tangent plane, including lunar curvature. The
// two-channel encoding can be linearly filtered on mobile WebGL.
function heights(w: number, h: number, spacing: number, left: number, north: number) {
  const data = Buffer.alloc(w * h * 2);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      p.copy(tycho)
        .addScaledVector(east, (left + i * spacing) / lunarRadius)
        .addScaledVector(lunarNorth, (north - j * spacing) / lunarRadius)
        .normalize();
      const ground = peakGround(p);
      const radius =
        ground === undefined ? lunarRadius * 1.004 + (elevation(p)?.meters ?? 0) : lunarRadius * (1 + ground);
      const z = radius * p.dot(tycho) - lunarRadius * 1.004;
      data.writeUInt16BE(Math.round((z + 10000) * 4), 2 * (j * w + i));
    }
  return data;
}
writeFileSync(
  'public/terrain/tycho-light.bin',
  gzipSync(Buffer.concat([heights(1024, 1024, 128, -65472, 65472), heights(1024, 1792, 8, -8000, 2600)])),
);
