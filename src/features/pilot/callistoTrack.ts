import { Ray, Vector3, type Object3D } from 'three';
import { callistoTurns } from './callistoLap';
import { cycleSeconds } from './resonance';

// Project the visible 43% of Callisto's path, never the decorative remainder.
// Searching segments also works at tabletop height where a plane intersection
// is unstable. After contact stay near the last branch at a projected fold.
const segments = 64;
export const callistoSpan = 2 * Math.PI * callistoTurns(cycleSeconds);
const path = Array.from({ length: segments + 1 }, (_, i) => {
  const a = (i / segments) * callistoSpan;
  return new Vector3(Math.cos(a), 0, -Math.sin(a));
});

export function callistoTrack() {
  const a = new Vector3(),
    b = new Vector3(),
    nearest = new Vector3(),
    point = new Vector3();
  return (frame: Object3D, ray: Ray, tolerance: number, last?: number) => {
    for (let n: Object3D | null = frame; n; n = n.parent) if (!n.visible) return;
    const radius = frame.userData.radius;
    if (!(radius > 0)) return;
    const center = last === undefined ? 0 : Math.round((last * segments) / cycleSeconds);
    const range = last === undefined ? segments : 12;
    const start = Math.max(0, center - range);
    const end = Math.min(segments, center + range);
    let error = tolerance * tolerance;
    let time = -1;
    a.copy(path[start]).multiplyScalar(radius).applyMatrix4(frame.matrixWorld);
    for (let i = start; i < end; i++) {
      b.copy(path[i + 1])
        .multiplyScalar(radius)
        .applyMatrix4(frame.matrixWorld);
      const distance = ray.distanceSqToSegment(a, b, undefined, nearest);
      const depth = nearest.distanceToSquared(ray.origin);
      if (distance < error * depth) {
        error = distance / depth;
        time = (cycleSeconds * (i + a.distanceTo(nearest) / a.distanceTo(b))) / segments;
        point.copy(nearest);
      }
      a.copy(b);
    }
    if (time < 0) return;
    // Snap a tap near a small tick to an exact Io return. A drag is continuous.
    const tick = (Math.round((4 * time) / cycleSeconds) * cycleSeconds) / 4;
    if (last === undefined && Math.abs(time - tick) < 0.65) time = tick;
    return { time, point, error };
  };
}
