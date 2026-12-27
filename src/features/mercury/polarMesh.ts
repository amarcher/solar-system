// Same diagonal, winding and area-weighted normals as the original rotated
// PlaneGeometry. Round the heights to float32 before taking differences so
// the lighting matches the positions actually submitted to WebGL.
export async function polarMesh(height: Int16Array, lunar: boolean, size: number, xr: boolean) {
  // Split long tasks in stereo without relying on window RAF in an XR
  // session. Keep the inner loops synchronous so they can be optimized.
  let deadline = performance.now() + 3;
  async function blocks(count: number, stride: number, fill: (start: number, end: number) => void) {
    if (!xr) return fill(0, count);
    for (let start = 0; start < count; start += stride) {
      if (performance.now() >= deadline) {
        await new Promise(resolve => setTimeout(resolve, 0));
        deadline = performance.now() + 3;
      }
      fill(start, Math.min(start + stride, count));
    }
  }
  const position = new Float32Array(size * size * 3);
  const normal = new Float32Array(position.length);
  const last = size - 1;
  const index = new Uint32Array(last * last * 6);
  const step = 2 / last;
  let cursor = 0;
  await blocks(size, 16, (start, end) => {
    for (let row = start; row < end; row++) {
      for (let col = 0; col < size; col++) {
        const a = row * size + col;
        position[3 * a] = col * step - 1;
        position[3 * a + 1] = lunar ? height[a] / 32000 : (4 * (height[a] + 4200)) / 80000;
        position[3 * a + 2] = row * step - 1;
        if (row === last || col === last) continue;
        const b = a + size;
        index[cursor++] = a;
        index[cursor++] = b;
        index[cursor++] = a + 1;
        index[cursor++] = b;
        index[cursor++] = b + 1;
        index[cursor++] = a + 1;
      }
    }
  });
  await blocks(index.length, 3 * 8192, (start, end) => {
    for (let i = start; i < end; i += 3) {
      const a = 3 * index[i];
      const b = 3 * index[i + 1];
      const c = 3 * index[i + 2];
      const ax = position[a] - position[b];
      const ay = position[a + 1] - position[b + 1];
      const az = position[a + 2] - position[b + 2];
      const cx = position[c] - position[b];
      const cy = position[c + 1] - position[b + 1];
      const cz = position[c + 2] - position[b + 2];
      const x = cy * az - cz * ay;
      const y = cz * ax - cx * az;
      const z = cx * ay - cy * ax;
      for (let j = i; j < i + 3; j++) {
        const v = 3 * index[j];
        normal[v] += x;
        normal[v + 1] += y;
        normal[v + 2] += z;
      }
    }
  });
  await blocks(normal.length, 3 * 8192, (start, end) => {
    for (let i = start; i < end; i += 3) {
      const x = normal[i];
      const y = normal[i + 1];
      const z = normal[i + 2];
      const scale = 1 / Math.sqrt(x * x + y * y + z * z);
      normal[i] *= scale;
      normal[i + 1] *= scale;
      normal[i + 2] *= scale;
    }
  });
  return { position, normal, index };
}

export type PolarMesh = Awaited<ReturnType<typeof polarMesh>>;
