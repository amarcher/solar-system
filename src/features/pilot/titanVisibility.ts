import { BankCeiling, outsideStoneBand, waveLimit } from './krakenBounds';
import { skySelection } from './titanSkyVisibility';
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Matrix4,
  Vector3,
  type BufferGeometry,
  type InstancedBufferGeometry,
  type PerspectiveCamera,
} from 'three';

// Project the eye's four corner rays onto the ground. Any vertical plane
// through the eye with all four rays inside also contains their entire cone.
// The horizontal test works with head roll and asymmetric lenses.
// Near vertical, the four corners can surround the eye. Then only a
// conservative elevation bound can safely exclude the ground or water.
class Footprint {
  private world = new Matrix4();
  readonly corners = Array.from({ length: 4 }, () => new Vector3());
  private edges = Array.from({ length: 4 }, () => new Vector3());
  private count = 0;
  private slope = 0;

  update(eye: PerspectiveCamera, origin?: Matrix4) {
    // Three combines the tracking pose with the XR origin just before render.
    // Use this frame's pose without modifying either camera.
    const world = this.world.copy(eye.matrix);
    if (origin) world.premultiply(origin);
    this.count = 0;
    for (let i = 0; i < 4; i++) {
      this.corners[i]
        .set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0)
        .applyMatrix4(eye.projectionMatrixInverse)
        .transformDirection(world);
    }
    const [a, b, c, d] = this.corners;
    const lowY = Math.min(a.y, b.y, c.y, d.y);
    const highY = Math.max(a.y, b.y, c.y, d.y);
    // Every ray is a positive combination of corner rays. When all point
    // up (or down), none can be shallower than the shallowest corner.
    const y = lowY > 0 ? lowY : highY < 0 ? highY : 0;
    this.slope = y / Math.sqrt(Math.max(1e-6, 1 - y * y));
    for (let i = 0; i < 4; i++) {
      const ray = this.corners[i];
      const length = Math.hypot(ray.x, ray.z);
      if (length < 1e-6) continue;
      let x = ray.z / length,
        z = -ray.x / length;
      let low = 0,
        high = 0;
      for (let j = 0; j < 4; j++) {
        if (i === j) continue;
        const side = this.corners[j].x * x + this.corners[j].z * z;
        low = Math.min(low, side);
        high = Math.max(high, side);
      }
      if (low < 0 && high > 0) continue;
      if (low < 0) {
        x = -x;
        z = -z;
      }
      this.edges[this.count++].set(x, z, -x * world.elements[12] - z * world.elements[14]);
    }
  }

  get vertical() {
    return this.slope !== 0;
  }
  get above() {
    return this.slope > 0;
  }

  includes(x: number, z: number, radius: number, top = Infinity, bottom = -Infinity) {
    for (let i = 0; i < this.count; i++) {
      const edge = this.edges[i];
      if (edge.x * x + edge.y * z + edge.z < -radius) return false;
    }
    if (this.slope && (this.slope > 0 ? top !== Infinity : bottom !== -Infinity)) {
      const e = this.world.elements;
      const reach = ((this.slope > 0 ? top : bottom) - e[13]) / this.slope;
      if (reach < 0 || (x - e[12]) ** 2 + (z - e[14]) ** 2 > (reach + radius) ** 2) return false;
    }
    return true;
  }
}

// Match the stone vertex shader. Each cell may jitter across its full width.
// Pad by more than twice the largest radius for shell shaping, tilt and wear.
const fields = {
  distant: [1, 19, 1.25],
  rocks: [1, 6, 1.25],
  gravel: [4, 3, 0.16],
  bank: [1, 11.5, 2],
  talus: [2.5, 7.5, 0.65],
} as const;

// Horizontal coordinates of the knots in marineTerrain, waveVertex and
// XR_DUNES. Each axis is monotone. Snapping the inner knots can displace
// them by at most one metre per axis, included in the bounds below.
function reach(i: number, segments: number) {
  const g = Math.abs(i);
  if (segments === 144) {
    const q = i / 72;
    return q * (10 + 790 * q * q);
  }
  if (segments === 192) {
    const rim = Math.max(g - 64, 0) / 32;
    return Math.sign(i) * (g * 0.25 + Math.max(g - 48, 0) * 0.75 + rim ** 3 * 668);
  }
  const rim = Math.max(g - 32, 0) / 32;
  return Math.sign(i) * (g * 0.125 + rim * rim * (32 + rim * rim * 660));
}

interface Tile {
  x: number;
  z: number;
  radius: number;
  local: boolean;
  padded: number;
  indices: Uint16Array;
  slot: number;
  visible: boolean;
  next: boolean;
}

// Partition only the index list. Keep every vertex, cell diagonal and
// normal in the shader's original coordinate system, with one draw per eye.
function partition(geometry: BufferGeometry) {
  const index = geometry.index;
  if (!index || !(index.array instanceof Uint16Array)) return;
  const n = Math.sqrt(index.count / 6);
  if (n !== 128 && n !== 144 && n !== 192) return;
  const size = 8;
  const tiles: Tile[] = [];
  const data = new Uint16Array(index.count);
  let offset = 0;
  for (let row = 0; row < n; row += size) {
    const top = reach(n / 2 - row, n);
    const bottom = reach(n / 2 - row - size, n);
    for (let col = 0; col < n; col += size) {
      const left = reach(col - n / 2, n);
      const right = reach(col + size - n / 2, n);
      const start = offset;
      for (let r = row; r < row + size; r++) {
        const first = (r * n + col) * 6;
        data.set(index.array.subarray(first, first + size * 6), offset);
        offset += size * 6;
      }
      const x = (left + right) / 2,
        z = (top + bottom) / 2;
      const radius = Math.hypot(right - left, top - bottom) / 2 + (n === 144 ? 0.01 : 1.5);
      tiles.push({
        x,
        z,
        radius,
        // marineTerrain uses only the spline through knot 64. Beyond that
        // the wider mip footprint needs the global decoded height bound.
        local: n === 192 && row >= 32 && row < 160 && col >= 32 && col < 160,
        padded: radius + 0.04 + 0.035 * Math.hypot(x, z),
        indices: data.subarray(start, offset),
        slot: Infinity,
        visible: true,
        next: true,
      });
    }
  }
  index.setUsage(DynamicDrawUsage);
  // Keep tiles in their existing draw slots as the view moves. Fill holes
  // with incoming tiles or retained tiles displaced by a shorter draw range.
  const slots: Tile[] = [];
  const incoming: Tile[] = [];
  const stride = size * size * 6;
  const pack = (count: number) => {
    incoming.length = 0;
    for (const tile of tiles) {
      if (tile.next && (!tile.visible || tile.slot >= count)) incoming.push(tile);
      tile.visible = tile.next;
    }
    slots.length = count;
    geometry.setDrawRange(0, count * stride);
    if (!incoming.length) return;

    // Skip the largest clean span, bounding the driver cost at two uploads.
    let first = count, last = -1, gapStart = 0, gapEnd = 0, cursor = 0;
    for (let i = 0; i < count; i++) {
      if (slots[i]?.visible) continue;
      const tile = slots[i] = incoming[cursor++];
      tile.slot = i;
      index.array.set(tile.indices, i * stride);
      if (last < 0) first = i;
      else if (i - last - 1 > gapEnd - gapStart) {
        gapStart = last + 1;
        gapEnd = i;
      }
      last = i;
    }
    // A skipped draw can leave unconsumed changes from the previous pose.
    if (index.updateRanges.length) {
      index.clearUpdateRanges();
      index.addUpdateRange(0, count * stride);
    } else if (gapEnd - gapStart >= 8) {
      index.addUpdateRange(first * stride, (gapStart - first) * stride);
      index.addUpdateRange(gapEnd * stride, (last + 1 - gapEnd) * stride);
    } else index.addUpdateRange(first * stride, (last + 1 - first) * stride);
    index.needsUpdate = true;
  };
  return { pack, tiles, n };
}

export class TitanVisibility {
  private left = new Footprint();
  private right = new Footprint();
  private stereo = false;
  private coast?: BankCeiling;
  private heights?: Uint8Array;
  private vertical = false;
  private overhead?: BankCeiling;

  update(eyes: readonly PerspectiveCamera[], origin?: Matrix4, coast?: Uint8Array) {
    this.heights = coast;
    this.vertical = false;
    this.overhead = undefined;
    this.stereo = eyes.length === 2;
    if (!this.stereo) return;
    this.left.update(eyes[0], origin);
    this.right.update(eyes[1], origin);
    if (coast && (this.left.vertical || this.right.vertical)) {
      this.vertical = true;
      if (this.left.above || this.right.above) {
        this.overhead = this.coast ??= new BankCeiling();
        this.overhead.use(coast);
      }
    }
  }

  sky() {
    const select = skySelection();
    return (geometry?: BufferGeometry) =>
      select(geometry, this.stereo, this.left.corners, this.right.corners);
  }

  grid() {
    let current: BufferGeometry | undefined;
    let cache: ReturnType<typeof partition>;
    return (geometry: BufferGeometry | undefined, x: number, z: number) => {
      if (!geometry) return;
      if (current !== geometry) {
        current = geometry;
        cache = partition(geometry);
      }
      if (!cache) return;
      const { pack, tiles, n } = cache;
      const vertical = this.vertical && n !== 128;
      // The decoded RG range is [-20,44), with room for interpolation and chips.
      const bottom = !vertical ? -Infinity : n === 144 ? -waveLimit : -21;
      const limit = !vertical ? Infinity : n === 144 ? waveLimit : 45;
      // Keep a small guard band around both eyes. A missing visible tile
      // always forces a rebuild. A few extra tiles can stay resident through
      // head jitter instead of uploading both grids on every small turn.
      let missing = false, count = 0, extra = 0;
      for (const tile of tiles) {
        const a = x + tile.x,
          b = z + tile.z;
        const top = this.overhead && tile.local ? this.overhead.maximum(a, b, tile.radius) : limit;
        const required =
          !this.stereo ||
          this.left.includes(a, b, tile.radius, top, bottom) ||
          this.right.includes(a, b, tile.radius, top, bottom);
        if (required && !tile.visible) missing = true;
        tile.next =
          required ||
          this.left.includes(a, b, tile.padded, top, bottom) ||
          this.right.includes(a, b, tile.padded, top, bottom);
        if (tile.next) count++;
        else if (tile.visible) extra++;
      }
      // Preserve the jitter allowance unless the entire surface has left
      // both eyes. Then even the final few tiles can skip their draw call.
      if (!missing && (!extra || (count && extra <= tiles.length * 0.045))) return;
      pack(count);
    };
  }

  field(geometry: InstancedBufferGeometry, kind: keyof typeof fields) {
    const marine = kind === 'bank' || kind === 'talus';
    const [density, reach, extent] = fields[kind];
    const halfDiagonal = Math.SQRT1_2 / density;
    const radius = halfDiagonal + extent;
    const limit = (reach + halfDiagonal + 0.01) ** 2;
    const attribute = geometry.getAttribute('cell');
    const cells = attribute.array;
    const original = cells.slice();
    if (attribute instanceof InstancedBufferAttribute) attribute.setUsage(DynamicDrawUsage);

    // Only snapping to a new cell changes the samples under a stone.
    // Cache by the original instance index, independent of eye or draw order.
    const band = marine ? new Int8Array(original.length / 2) : undefined;
    let previous: Uint8Array | undefined, lastX = 0, lastZ = 0;

    // Keep the original order and world keys. Both eyes share this prefix.
    // No new buffers, geometry rebuilds or uploads for an unchanged list.
    return (x: number, z: number) => {
      const cx = Math.floor(Math.fround(Math.fround(x) * density));
      const cz = Math.floor(Math.fround(Math.fround(z) * density));
      // TALUS fades out beyond .53 m from the wash. Bank slabs can sit
      // higher, so bound their anchors using the actual coast samples.
      const heights = this.heights;
      if (band && (heights !== previous || lastX !== cx || lastZ !== cz)) {
        band.fill(0);
        previous = heights;
        lastX = cx;
        lastZ = cz;
      }
      const bottom = marine && this.vertical ? -21 - extent : -Infinity;
      let n = 0,
        dirty = false;
      for (let i = 0; i < original.length; i += 2) {
        const a = original[i],
          b = original[i + 1];
        if (this.stereo) {
          const px = (cx + a + 0.5) / density,
            pz = (cz + b + 0.5) / density;
          if ((px - x) ** 2 + (pz - z) ** 2 > limit) continue;
          const top =
            marine && this.overhead
              ? (kind === 'talus' ? 0.6 : this.overhead.maximum(px, pz, halfDiagonal)) + extent
              : Infinity;
          if (
            !this.left.includes(px, pz, radius, top, bottom) &&
            !this.right.includes(px, pz, radius, top, bottom)
          )
            continue;
          if (band && heights) {
            const slot = i / 2;
            if (!band[slot]) band[slot] = outsideStoneBand(heights, cx + a, cz + b, kind === 'talus') ? -1 : 1;
            if (band[slot] < 0) continue;
          }
        }
        if (cells[n] !== a || cells[n + 1] !== b) {
          cells[n] = a;
          cells[n + 1] = b;
          dirty = true;
        }
        n += 2;
      }
      if (dirty) attribute.needsUpdate = true;
      geometry.instanceCount = n / 2;
    };
  }
}
