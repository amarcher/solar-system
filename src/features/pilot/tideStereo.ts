import { MathUtils, Vector3, type Camera, type Object3D } from 'three';
import type { ResonantMoon } from './resonance';

type Sources = Partial<Record<ResonantMoon, Object3D>>;

// Follow rendered bodies including the transform of the entire model in
// the room. The comparison portraits temporarily replace the orbital mix.
export class TideStereo {
  private orbit: Sources = {};
  private portrait: Sources = {};
  private offset = new Vector3();
  private head = new Vector3();
  private right = new Vector3();

  bind(layer: 'orbit' | 'portrait', id: ResonantMoon, object: Object3D) {
    const bank = this[layer];
    bank[id] = object;
    return () => {
      if (bank[id] === object) delete bank[id];
    };
  }

  pan(id: ResonantMoon, camera: Camera, width: number, eyes?: readonly Camera[]) {
    const portrait = this.portrait[id];
    const source = portrait ?? this.orbit[id];
    if (!source) return 0;
    if (eyes?.length === 2) {
      // Midpoint and ear axis remain valid when the user walks, rolls
      // their head or turns away. No falloff: loudness encodes stretch.
      this.head.setFromMatrixPosition(eyes[0].matrixWorld);
      this.right.setFromMatrixPosition(eyes[1].matrixWorld).sub(this.head);
      this.head.addScaledVector(this.right, 0.5);
      source.getWorldPosition(this.offset).sub(this.head).normalize();
      return 0.88 * this.offset.dot(this.right.normalize());
    }
    // Web portraits have a separate orthographic stage in CSS pixels.
    if (portrait) return 0.88 * MathUtils.clamp((2 * portrait.position.x) / Math.max(1, width), -1, 1);
    source.getWorldPosition(this.offset).applyMatrix4(camera.matrixWorldInverse);
    if (this.offset.z >= 0) return 0.88 * this.offset.normalize().x;
    return 0.88 * MathUtils.clamp(this.offset.applyMatrix4(camera.projectionMatrix).x, -1, 1);
  }
}
