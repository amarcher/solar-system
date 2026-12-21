import { DynamicDrawUsage, Vector3, type BufferGeometry, type SphereGeometry } from 'three';

// marineSky adds cameraPosition to each knot. Only the direction matters,
// even while leaning, flying or switching between eyes. Include extra sky
// so small changes in head direction don't require another index upload.
const margin = 0.05;
const sides = [
  [0, 1],
  [1, 3],
  [3, 2],
  [2, 0],
];

function partition(geometry: SphereGeometry) {
  const { widthSegments: w, heightSegments: h, radius } = geometry.parameters;
  const index = geometry.index;
  if (
    !index ||
    !(index.array instanceof Uint16Array) ||
    w !== 144 ||
    h !== 88 ||
    index.count !== 6 * w * (h - 1)
  )
    return;
  const position = geometry.attributes.position;
  const data = new Uint16Array(index.count);
  const point = new Vector3();
  const patches = [];
  let end = 0;
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 8) {
      const start = end;
      const center = new Vector3().fromBufferAttribute(position, (y + 2) * (w + 1) + x + 4);
      let extent = 0;
      for (let row = y; row < y + 4; row++) {
        // SphereGeometry skips one degenerate triangle per cell at each pole.
        const stride = row === 0 || row === h - 1 ? 3 : 6;
        const first = Math.max(0, 2 * row - 1) * w * 3 + stride * x;
        data.set(index.array.subarray(first, first + 8 * stride), end);
        end += 8 * stride;
      }
      for (let i = start; i < end; i++) {
        point.fromBufferAttribute(position, data[i]);
        extent = Math.max(extent, center.distanceToSquared(point));
      }
      // A ball enclosing all vertices also encloses each triangle interior.
      patches.push({
        center,
        bound: Math.sqrt(extent) + margin * radius,
        indices: data.subarray(start, end),
      });
    }
  }
  index.setUsage(DynamicDrawUsage);
  return { index, patches };
}

export function skySelection() {
  let current: BufferGeometry | undefined;
  let cache: ReturnType<typeof partition>;
  const planes = Array.from({ length: 8 }, () => new Vector3());
  const previous = planes.map(() => new Vector3());
  let filtered = false;
  function visible(center: Vector3, bound: number, start: number) {
    for (let i = start; i < start + 4; i++) if (planes[i].dot(center) < -bound) return false;
    return true;
  }
  return (geometry: BufferGeometry | undefined, stereo: boolean, left: Vector3[], right: Vector3[]) => {
    if (!geometry) return;
    if (geometry !== current) {
      current = geometry;
      cache = geometry.type === 'SphereGeometry' ? partition(geometry as SphereGeometry) : undefined;
      filtered = false;
    }
    if (!cache) return;
    const { index, patches } = cache;
    if (!stereo) {
      if (!filtered) return;
      // The index prefix was overwritten. Restore the complete mesh.
      filtered = false;
    } else {
      let changed = !filtered;
      for (let i = 0; i < 8; i++) {
        const corners = i < 4 ? left : right;
        const [a, b] = sides[i % 4];
        const normal = planes[i].crossVectors(corners[a], corners[b]).normalize();
        if (normal.dot(corners[3 - a]) < 0) normal.negate();
        // The plane distance at any knot changes by at most radius times
        // the change in unit normal. Compare with the last upload, not last frame.
        if (normal.distanceToSquared(previous[i]) > (margin * 0.95) ** 2) changed = true;
      }
      if (!changed) return;
      filtered = true;
      for (let i = 0; i < 8; i++) previous[i].copy(planes[i]);
    }
    let length = 0;
    for (const { center, bound, indices } of patches) {
      if (filtered && !visible(center, bound, 0) && !visible(center, bound, 4)) continue;
      index.array.set(indices, length);
      length += indices.length;
    }
    geometry.setDrawRange(0, length);
    index.clearUpdateRanges();
    index.addUpdateRange(0, length);
    index.needsUpdate = true;
  };
}
