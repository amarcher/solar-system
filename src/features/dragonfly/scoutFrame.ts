import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { sampleScout, scoutDuration, scoutFlight } from './scout';

// Bound the whole vehicle, including banked blades, and the foot of its
// height ruler. Only the departure bearing changes the world-space loop.
function envelope(bearing: number) {
  const flight = scoutFlight(bearing, false);
  const points: Vector3[] = [];
  for (let i = 0; i <= scoutDuration * 3; i++) {
    sampleScout(flight, i / 3);
    const { position, rotation, height } = flight;
    for (const x of [-1.95, 1.95])
      for (const z of [-1.75, 1.75])
        points.push(new Vector3(x, 1.2, z).applyQuaternion(rotation).add(position));
    points.push(new Vector3(0, 2.15, 0).applyQuaternion(rotation).add(position));
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        points.push(new Vector3(x, -height, z).add(position));
  }
  return points;
}

// Ease into the limit instead of stopping abruptly as the craft banks.
// Allow a little tracking even in a tall viewport without chasing every climb.
function track(subject: number, min: number, max: number) {
  const center = (min + max) / 2;
  const room = Math.min(1.6, (max - min) / 2);
  return room > 0 ? center + room * Math.tanh((subject - center) / 4) : center;
}

export class ScoutFrame {
  private bearing = NaN;
  private points: Vector3[] = [];
  private right = new Vector3();
  private up = new Vector3();
  private back = new Vector3();
  private target = new Vector3();

  apply(eye: PerspectiveCamera, bearing: number, weight: number, naturalFov: number) {
    if (!weight) return;
    if (this.bearing !== bearing) {
      this.points = envelope(bearing);
      this.bearing = bearing;
    }
    const right = this.right.set(1, 0, 0).applyQuaternion(eye.quaternion);
    const up = this.up.set(0, 1, 0).applyQuaternion(eye.quaternion);
    const back = this.back.set(0, 0, 1).applyQuaternion(eye.quaternion);
    // Fit at the neutral lens so deliberate zoom can still crop the shot.
    const slope = Math.tan(MathUtils.degToRad(naturalFov / 2));
    const h = slope * eye.aspect * .89;
    const v = slope * .77;
    let left = Infinity, bottom = Infinity, rightmost = -Infinity, top = -Infinity;
    for (const p of this.points) {
      const x = p.dot(right), y = p.dot(up), z = p.dot(back);
      // At camera depth d, |x - center| <= h * (d - z).
      left = Math.min(left, x - h * z);
      rightmost = Math.max(rightmost, x + h * z);
      bottom = Math.min(bottom, y - v * z);
      top = Math.max(top, y + v * z);
    }
    const d = Math.max((rightmost - left) / (2 * h), (top - bottom) / (2 * v));
    // Keep following in the spare dimension without losing the near leg.
    const x = track(eye.position.dot(right), rightmost - h * d, left + h * d);
    const y = track(eye.position.dot(up), top - v * d, bottom + v * d);
    const target = this.target.copy(back).multiplyScalar(d).addScaledVector(right, x).addScaledVector(up, y);
    eye.position.lerp(target, weight);
  }
}
