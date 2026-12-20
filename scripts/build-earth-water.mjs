// Run after scripts/build-sky-coast.py. Use the same Natural Earth
// land and lake boundaries as the Sky horizon, without shipping a
// second copy of the full-resolution shoreline or elevation data.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';

const raw = Uint8Array.from(gunzipSync(readFileSync('public/data/sky-coast.bin'))).buffer;
const stride = 16,
  width = 28800,
  height = 14400;
const offsets = new Uint32Array(raw, 0, height + 1);
const edges = new Uint16Array(raw, offsets.byteLength, offsets[height]);
const cols = width / stride,
  rows = height / stride;
const mask = new Uint8Array(cols * rows);
const line = new Uint8Array(width);
// Integrate all 256 land/water cells in each texel, south to north.
for (let y = 0; y < rows; y++) {
  const counts = new Uint16Array(cols);
  for (let j = y * stride; j < (y + 1) * stride; j++) {
    line.fill(1);
    for (let i = offsets[j]; i < offsets[j + 1]; i += 2) line.fill(0, edges[i], edges[i + 1]);
    for (let x = 0; x < width; x++) counts[x >> 4] += line[x];
  }
  for (let x = 0; x < cols; x++) mask[y * cols + x] = Math.round((counts[x] * 255) / (stride * stride));
}
writeFileSync('public/data/earth-water-v1.bin', gzipSync(mask, { level: 9 }));
