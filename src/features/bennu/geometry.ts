import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { BufferAttribute, BufferGeometry } from 'three';

// Matches scripts/assets/prepare-bennu.mjs. Convert from centimeters to meters.
export async function loadShape(signal: AbortSignal, preview = false) {
  const response = await fetch(preview ? '/scenes/bennu-preview.bin' : '/scenes/bennu-ola.bin', { signal });
  if (!response.ok) throw Error('Bennu model unavailable');
  const data = await response.arrayBuffer();
  const [n, m, v, f] = new Uint32Array(data, 0, 4);
  const expected = preview ? n === 6139 && m === 35982 : n === 295639 && m === 1773960;
  if (!expected || data.byteLength !== 16 + v + f) throw Error('Invalid Bennu model');
  await MeshoptDecoder.ready;
  signal.throwIfAborted();
  const packed = new Int16Array(n * 4),
    indices = new Uint32Array(m),
    positions = new Float32Array(n * 3);
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(packed.buffer), n, 8, new Uint8Array(data, 16, v));
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), m, 4, new Uint8Array(data, 16 + v, f));
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) positions[3 * i + k] = packed[4 * i + k] * 0.01;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}
