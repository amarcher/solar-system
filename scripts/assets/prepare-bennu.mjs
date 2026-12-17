// node scripts/assets/prepare-bennu.mjs /path/to/bennu_OLA_v21_PTM_very-high.glb
// NASA SVS #5069, OSIRIS-REx Laser Altimeter, Seabrook et al. (2022).
// https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a005000/a005069/bennu_OLA_v21_PTM_very-high.glb
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { MeshoptSimplifier as simplify, MeshoptEncoder as encode } from 'meshoptimizer';
const [file] = await Promise.all([readFile(process.argv[2]), simplify.ready, encode.ready]);
assert.equal(
  createHash('sha256').update(file).digest('hex'),
  '3fb1ab134535ccba6aba92dc33331d6fd6f6a2785ca9f87e89c04f223cca92bb',
);
const jsonSize = file.readUInt32LE(12);
const { accessors, bufferViews } = JSON.parse(file.toString('utf8', 20, 20 + jsonSize));
const offset = file.byteOffset + 28 + jsonSize;
const input = new Uint32Array(file.buffer, offset, accessors[0].count);
const positions = new Float32Array(file.buffer, offset + bufferViews[1].byteOffset, accessors[1].count * 3);
// Split into octants to bound peak simplifier memory. Preserve boundary
// vertices exactly until a final pass on the reunited surface.
// Keep the source triangles around the Nightingale Recon C target. Splitting
// along existing edges and locking the border avoids cracks at the join.
const nightingale = [];
const lat = (56.044 * Math.PI) / 180,
  lon = (42.051 * Math.PI) / 180;
const center = [
  0.22022 * Math.cos(lat) * Math.cos(lon),
  0.22022 * Math.cos(lat) * Math.sin(lon),
  0.22022 * Math.sin(lat),
];
const reduced = [];
for (let octant = 0; octant < 8; octant++) {
  const group = [];
  for (let i = 0; i < input.length; i += 3) {
    const a = input[i] * 3,
      b = input[i + 1] * 3,
      c = input[i + 2] * 3;
    let key = 0;
    for (let k = 0; k < 3; k++) if (positions[a + k] + positions[b + k] + positions[c + k] > 0) key |= 1 << k;
    if (key !== octant) continue;
    const target =
      key === 7 &&
      Math.hypot(positions[a] - center[0], positions[a + 1] - center[1], positions[a + 2] - center[2]) < 0.036
        ? nightingale
        : group;
    target.push(input[i], input[i + 1], input[i + 2]);
  }
  const [part] = simplify.simplify(new Uint32Array(group), positions, 3, 360000, 0.01, [
    'Sparse',
    'LockBorder',
  ]);
  reduced.push(part);
  console.log('octant', octant, part.length / 3);
}
const joined = new Uint32Array(reduced.reduce((n, p) => n + p.length, 0));
let cursor = 0;
for (const part of reduced) {
  joined.set(part, cursor);
  cursor += part.length;
}
const [global, error] = simplify.simplify(joined, positions, 3, 1500000, 0.01, ['Sparse', 'LockBorder']);
const indices = new Uint32Array(global.length + nightingale.length);
indices.set(global);
indices.set(nightingale, global.length);
console.log('source triangles at Nightingale', nightingale.length / 3);
const [remap, count] = encode.reorderMesh(indices, true, true);
// Kilometers to centimeters. Keep all coordinates in the source axes.
const packed = new Int16Array(count * 4);
for (let i = 0; i < remap.length; i++) {
  const j = remap[i];
  if (j < count) for (let k = 0; k < 3; k++) packed[4 * j + k] = Math.round(positions[3 * i + k] * 1e5);
}
const vertices = encode.encodeVertexBuffer(new Uint8Array(packed.buffer), count, 8);
const faces = encode.encodeIndexBuffer(
  new Uint8Array(indices.buffer, indices.byteOffset, indices.byteLength),
  indices.length,
  4,
);
const header = new Uint32Array([count, indices.length, vertices.length, faces.length]);
console.log({ count, triangles: indices.length / 3, error, bytes: vertices.length + faces.length });
await writeFile(
  'public/scenes/bennu-ola.bin',
  Buffer.concat([new Uint8Array(header.buffer), vertices, faces]),
);
