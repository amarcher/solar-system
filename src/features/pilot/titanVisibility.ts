import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Matrix4,
  Vector3,
  type InstancedBufferGeometry,
  type PerspectiveCamera,
} from 'three';

// Project the eye's four corner rays onto the ground. Any vertical plane
// through the eye with all four rays inside also contains their entire cone.
// This needs no height map and works with head roll and asymmetric lenses.
// Looking straight down (or up) can leave no safe edges. Keep the full circle.
class Footprint {
  private world = new Matrix4();
  private corners = Array.from({ length: 4 }, () => new Vector3());
  private edges = Array.from({ length: 4 }, () => new Vector3());
  private count = 0;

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

  includes(x: number, z: number, radius: number) {
    for (let i = 0; i < this.count; i++) {
      const edge = this.edges[i];
      if (edge.x * x + edge.y * z + edge.z < -radius) return false;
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

export class TitanVisibility {
  private left = new Footprint();
  private right = new Footprint();
  private stereo = false;

  update(eyes: readonly PerspectiveCamera[], origin?: Matrix4) {
    this.stereo = eyes.length === 2;
    if (!this.stereo) return;
    this.left.update(eyes[0], origin);
    this.right.update(eyes[1], origin);
  }

  field(geometry: InstancedBufferGeometry, kind: keyof typeof fields) {
    const [density, reach, extent] = fields[kind];
    const halfDiagonal = Math.SQRT1_2 / density;
    const radius = halfDiagonal + extent;
    const limit = (reach + halfDiagonal + 0.01) ** 2;
    const attribute = geometry.getAttribute('cell');
    const cells = attribute.array;
    const original = cells.slice();
    if (attribute instanceof InstancedBufferAttribute) attribute.setUsage(DynamicDrawUsage);

    // Keep the original order and world keys. Both eyes share this prefix.
    // No new buffers, geometry rebuilds or uploads for an unchanged list.
    return (x: number, z: number) => {
      const cx = Math.floor(Math.fround(Math.fround(x) * density));
      const cz = Math.floor(Math.fround(Math.fround(z) * density));
      let n = 0,
        dirty = false;
      for (let i = 0; i < original.length; i += 2) {
        const a = original[i],
          b = original[i + 1];
        if (this.stereo) {
          const px = (cx + a + 0.5) / density,
            pz = (cz + b + 0.5) / density;
          if ((px - x) ** 2 + (pz - z) ** 2 > limit) continue;
          if (!this.left.includes(px, pz, radius) && !this.right.includes(px, pz, radius)) continue;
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
