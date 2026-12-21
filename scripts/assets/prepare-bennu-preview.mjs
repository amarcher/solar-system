// Run after prepare-bennu.mjs. Keep the same OLA v21 axes and centimetre grid.
import { readFile, writeFile } from 'node:fs/promises';
import { MeshoptDecoder, MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const data = await readFile('public/scenes/bennu-ola.bin');
const [n, m, v] = new Uint32Array(data.buffer, data.byteOffset, 4);
const vertices = new Int16Array(n * 4);
const indices = new Uint32Array(m);
MeshoptDecoder.decodeVertexBuffer(new Uint8Array(vertices.buffer), n, 8, data.subarray(16, 16 + v));
MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), m, 4, data.subarray(16 + v));
const [faces, error] = MeshoptSimplifier.simplify(indices, Float32Array.from(vertices), 4, 36000, 0.03);
const [remap, count] = MeshoptEncoder.reorderMesh(faces, true, true);
const packed = new Int16Array(count * 4);
for (let i = 0; i < n; ++i) {
  if (remap[i] < count) packed.set(vertices.subarray(4 * i, 4 * i + 4), 4 * remap[i]);
}
const points = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(packed.buffer), count, 8);
const triangles = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(faces.buffer, faces.byteOffset, faces.byteLength), faces.length, 4);
const header = new Uint32Array([count, faces.length, points.length, triangles.length]);
const result = Buffer.concat([new Uint8Array(header.buffer), points, triangles]);
console.log({count, triangles: faces.length / 3, error, bytes: result.length});
await writeFile('public/scenes/bennu-preview.bin', result);
