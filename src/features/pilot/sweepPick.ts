import {
  Mesh,
  Raycaster,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Scene,
  type Ray,
  type Camera,
  type Vector4,
} from 'three';
import type { ResonanceClock } from './alignment';
import { sweepDuration } from './resonance';

// The shader widens a zero-area strip. Measure the ray against its actual
// sampled centerline, including the eccentric or circular shape drawn now.
export function sweepPicker(scene: Scene) {
  const point = new Vector3();
  const a = new Vector3(),
    b = new Vector3(),
    nearest = new Vector3(),
    center = new Vector3();
  const raycaster = new Raycaster(),
    cursor = new Vector2();
  function pick(clock: ResonanceClock, ray: Ray, tolerance: number) {
    if (clock.scrubbing) return;
    let best = tolerance * tolerance,
      fraction = -1;
    for (const id of ['io', 'europa', 'ganymede']) {
      const arc = scene.getObjectByName(id + ' equal-time arc');
      if (!(arc instanceof Mesh) || !(arc.material instanceof ShaderMaterial)) continue;
      let visible = true;
      for (let n: import('three').Object3D | null = arc; n; n = n.parent) if (!n.visible) visible = false;
      const { reveal, disks, jupiter } = arc.material.uniforms;
      if (!visible || reveal.value < 0.95) continue;
      const masked = (disk: Vector4) =>
        disk.w > 0 && ray.distanceToPoint(center.set(disk.x, disk.y, disk.z)) < disk.w * 1.15;
      if (disks.value.some(masked)) return;
      const path = arc.geometry.attributes.position;
      const steps = path.count / 2 - 1;
      a.fromBufferAttribute(path, 0).applyMatrix4(arc.matrixWorld);
      for (let i = 1; i <= steps; i++) {
        b.fromBufferAttribute(path, i).applyMatrix4(arc.matrixWorld);
        const error = ray.distanceSqToSegment(a, b, undefined, nearest);
        const distance = nearest.distanceToSquared(ray.origin);
        if (error < best * distance) {
          const portion = (i - 1 + a.distanceTo(nearest) / a.distanceTo(b)) / steps;
          const planet = jupiter.value;
          center.set(planet.x, planet.y, planet.z);
          const hidden =
            planet.w > 0 &&
            center.distanceToSquared(ray.origin) < distance &&
            ray.distanceToPoint(center) < planet.w;
          if (portion > 0.025 && !hidden && (1 - portion) * sweepDuration <= (clock.lapElapsed ?? Infinity)) {
            best = error / distance;
            fraction = portion;
            point.copy(nearest);
          }
        }
        a.copy(b);
      }
    }
    if (fraction < 0) return;
    return { point, fraction, time: clock.portraitTime - (1 - fraction) * sweepDuration, clock };
  }
  return {
    pick,
    screen(clock: ResonanceClock, camera: Camera, el: HTMLCanvasElement, x: number, y: number, px: number) {
      const box = el.getBoundingClientRect();
      cursor.set((2 * (x - box.left)) / box.width - 1, 1 - (2 * (y - box.top)) / box.height);
      raycaster.setFromCamera(cursor, camera);
      return pick(clock, raycaster.ray, (2 * px) / (box.height * camera.projectionMatrix.elements[5]));
    },
  };
}
