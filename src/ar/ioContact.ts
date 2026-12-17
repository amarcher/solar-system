import { Matrix3, Vector3, type Points } from 'three';
import { sites, type IoSite } from '../features/pilot/ioHeat';

// The map's local space is a unit sphere even when the tidal frame
// stretches and the visitor turns or resizes the entire room model.
export function ioContact() {
  const local = new Vector3();
  const surface = new Vector3();
  const eye = new Vector3();
  const candidate = new Vector3();
  const scaled = new Vector3();
  const linear = new Matrix3();
  return {
    // Radial distance from the deformed shell along the fingertip direction.
    gap(map: Points, tip: Vector3) {
      local.copy(tip);
      map.worldToLocal(local);
      surface.copy(local).normalize().applyMatrix4(map.matrixWorld);
      return local.lengthSq() < 1 ? 0 : surface.distanceTo(tip);
    },
    pick(map: Points, point: Vector3, viewer: Vector3, scale: number): IoSite | undefined {
      local.copy(point);
      map.worldToLocal(local).normalize();
      eye.copy(viewer);
      map.worldToLocal(eye);
      const positions = map.geometry.attributes.position;
      linear.setFromMatrix4(map.matrixWorld);
      // About three centimetres at the initial scale. Cap in body space
      // as well, so shrinking the model can't turn every tap into a hit.
      let best = (0.035 * scale) ** 2;
      let hit: IoSite | undefined;
      for (let i = 0; i < positions.count; i++) {
        candidate.fromBufferAttribute(positions, i);
        if (candidate.distanceToSquared(local) > 0.105 ** 2) continue;
        if (surface.subVectors(eye, candidate).normalize().dot(candidate) < 0.085) continue;
        const gap = scaled.subVectors(candidate, local).applyMatrix3(linear).lengthSq();
        if (gap < best) {
          best = gap;
          hit = sites[i];
        }
      }
      return hit;
    },
  };
}
