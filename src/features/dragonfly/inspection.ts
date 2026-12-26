import type { CraftPart } from './parts';
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { lander, duneHeight } from '../pilot/titan';
import type { Aim } from '../pilot/model';

export type Inspection = { framing?: boolean; part?: CraftPart; yaw: number; elevation: number; zoom: number };
const center = new Vector3(lander.x, duneHeight(lander.x, lander.z) + 0.8, lander.z);

export function inspectFrom(aim: Aim): Inspection | undefined {
  if (aim.mare || aim.descent || aim.cruise?.moving) return;
  const { east = 0, south = 0, height = duneHeight(east, south) + 1.65 } = aim.cruise ?? {};
  if (Math.hypot(east - center.x, south - center.z, height - center.y) > 24) return;
  return { yaw: Math.atan2(east - center.x, south - center.z) + 0.59, elevation: 0.34, zoom: 1 };
}

// The dish folds along the centreline. The runners hide under the booms.
// Approach the nearer side and keep the whole selected assembly in view.
export function showPart(view: Inspection, part: CraftPart): Inspection {
  const side = Math.sin(view.yaw - lander.yaw) >= 0 ? 1 : -1;
  const yaw = lander.yaw + side * (part === 'rotors' ? 0.65 : Math.PI / 2);
  if (part === 'dragns') return { framing: true, part, yaw, elevation: 0.16, zoom: 0.82 };
  if (part === 'skids') return { framing: true, part, yaw, elevation: 0.12, zoom: 0.94 };
  if (part === 'rotors') return { framing: true, part, yaw, elevation: 1.22, zoom: 1 };
  // Look down the length of the vehicle so the folded dish fits even
  // in portrait. From the nose its offset cancels out its extra height.
  return { framing: true, part, yaw: lander.yaw + Math.PI, elevation: 1.08, zoom: 0.4 };
}

// The observer stays in the flight state. Only the rendered eye moves,
// along a spherical arc so a return from behind cannot cross the vehicle.
export class InspectionCamera {
  private blend = 0;
  private angle = 0;
  private elevation = 0.44;
  private zoom = 1;
  naturalFov = 72;
  private offset = new Vector3();
  apply(eye: PerspectiveCamera, view: Inspection | undefined, dt: number, instant: boolean) {
    if (!view && !this.blend) return;
    const original = this.offset.copy(eye.position).sub(center);
    const start = Math.atan2(original.x, original.z);
    const pitch = Math.atan2(original.y, Math.hypot(original.x, original.z));
    const radius = original.length();
    if (view) {
      if (!this.blend || instant) {
        this.angle = start + shortest(view.yaw - start);
        this.elevation = view.elevation;
        this.zoom = view.zoom;
      }
      // Limit the initial sweep when Stella changes the viewpoint.
      const delta = shortest(view.yaw - this.angle);
      const step = view.framing ? 3.2 * dt : Infinity;
      this.angle += MathUtils.clamp(MathUtils.damp(0, delta, 21, dt), -step, step);
      this.elevation += MathUtils.clamp(MathUtils.damp(0, view.elevation - this.elevation, 21, dt), -step, step);
      const turning = Math.abs(delta) > 0.45 || Math.abs(view.elevation - this.elevation) > 0.45;
      const zoom = view.framing && turning && view.part === 'antenna' ? Math.max(view.zoom, 0.88) : view.zoom;
      this.zoom = MathUtils.damp(this.zoom, zoom, 15, dt);
    } else if (this.blend === 1) {
      this.angle = start + shortest(this.angle - start);
    }
    this.blend = instant
      ? Number(!!view)
      : MathUtils.clamp(this.blend + ((view ? 1 : -1) * Math.min(dt, 0.08)) / 0.78, 0, 1);
    if (!this.blend) return;
    const t = MathUtils.smootherstep(this.blend, 0, 1);
    const yaw = MathUtils.lerp(start, this.angle, t);
    const tilt = MathUtils.lerp(pitch, this.elevation, t);
    // Back away above the rotors. At grazing angles reserve more
    // horizontal room for the nearest boom, especially on phones.
    const range = MathUtils.lerp(radius, 4.25 + 1.38 * Math.sin(tilt) ** 2, t);
    eye.position.setFromSphericalCoords(range, Math.PI / 2 - tilt, yaw).add(center);
    eye.rotation.set(
      MathUtils.lerp(eye.rotation.x, -tilt, t),
      yaw + shortest(eye.rotation.y - start) * (1 - t),
      0,
      'YXZ',
    );
    const fov =
      (2 *
        Math.atan(Math.max(0.455 + 0.18 * Math.sin(2 * tilt), (0.78 - 0.31 * Math.sin(tilt)) / eye.aspect)) *
        180) /
      Math.PI;
    this.naturalFov = MathUtils.clamp(fov, 7, 115);
    eye.fov = MathUtils.lerp(eye.fov, MathUtils.clamp(fov * this.zoom, 7, 115), t);
  }
  reset() {
    this.blend = 0;
  }
}
function shortest(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
