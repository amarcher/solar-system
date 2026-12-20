import { MathUtils, Vector3 } from 'three';
import { planetRingOuterMultiplier } from '../utils/planetExtent';

// The position, light source and orbit stay in the heliocentric frame.
// Only the illustrated radius changes. Keep a small disk for distant
// worlds without enlarging a body beyond its ordinary chart size.
export function backgroundScale(depth: number, extent: number, focal: number, reveal: number, sun = false) {
  const projected = Math.abs(depth) / (extent * focal);
  const limit = (sun ? 0.039 : 0.029) * projected;
  const local = Math.min(1, limit, Math.max(0.12, 0.007 * projected));
  return MathUtils.lerp(Math.max(1e-6, local), 1, reveal);
}

// One set of visual proportions per scene. In XR both eyes, the corona,
// controller ray and direct touch must all use the same sphere.
export class Background {
  reveal = 1;
  pullBack(amount: number) {
    this.reveal = amount;
  }
  private scales = new Map<string, number>();
  private ranges = new Map<string, number>();
  private axis = new Vector3();
  private origin = new Vector3();
  private delta = new Vector3();
  private focal = 1;

  begin(reveal: number, eye: Vector3, forward: Vector3 | null, focal: number) {
    this.reveal = reveal;
    this.scales.clear();
    this.ranges.clear();
    this.origin.copy(eye);
    this.focal = focal;
    if (forward) this.axis.copy(forward);
    else this.axis.setScalar(0);
  }

  place(id: string, center: Vector3, radius: number) {
    if (this.reveal === 1) return;
    this.delta.subVectors(center, this.origin);
    // In a room the observer can turn in any direction. A head turn
    // alone must never enlarge a planet near the edge of either eye.
    const depth = this.axis.lengthSq() ? this.axis.dot(this.delta) : this.delta.length();
    this.ranges.set(id, Math.abs(depth));
    const extent = radius * planetRingOuterMultiplier(id);
    this.scales.set(id, backgroundScale(depth, extent, this.focal, this.reveal, id === 'sun'));
  }

  // Web padding lives inside the scaled globe. It yields to visible
  // surfaces in sceneEvents, just like the overview's invisible targets.
  padding(id: string, shortEdge: number) {
    const range = this.ranges.get(id);
    if (!range) return 0;
    return (36 * range) / (shortEdge * this.focal * this.scale(id));
  }

  // Controller targets are independent meshes in scene coordinates.
  rayRadius(id: string) {
    return (this.ranges.get(id) ?? 0) * 0.016;
  }

  scale(id: string) {
    return this.scales.get(id) ?? 1;
  }
}
