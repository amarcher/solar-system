import { Vector3, type Group } from 'three';
import type { ResonanceClock } from './alignment';
import { beats, cycleSeconds, type ResonantMoon } from './resonance';
import { phaseAt } from './orbitDrag';

export const dialRadius = 1.265;
export const dialWidth = 0.13;

// The visible track sits in the plane of tangency to the reference sphere.
// Match the per-eye shader at the midpoint between the eyes for picking.
// Work in the portrait's local frame so scaling and turning the row are safe.
// Reuse the two basis vectors across frames and the three portraits.
const right = new Vector3();
const up = new Vector3();
export function placeDial(frame: Group, localEye: Vector3) {
  const distance = localEye.length();
  frame.visible = distance > 1;
  if (!frame.visible) return;
  const normal = localEye.normalize();
  right.set(normal.z, 0, -normal.x);
  if (right.lengthSq() < 0.0001) right.set(-normal.y, normal.x, 0);
  right.normalize();
  up.crossVectors(normal, right);
  frame.quaternion.setFromRotationMatrix(frame.matrix.makeBasis(right, up, normal));
  frame.position.copy(normal).multiplyScalar(1 / distance);
  frame.scale.setScalar(Math.sqrt(1 - 1 / (distance * distance)));
}

// A tap seeks the nearest occurrence. Turning anywhere on a track keeps
// the initial offset so picking up a moving dial never jumps the clock.
export function portraitDial(clock: ResonanceClock, id: ResonantMoon, angle: number) {
  let previous: number | undefined = angle;
  let arc = 0,
    applied = 0;
  return {
    id,
    tap() {
      const phase = phaseAt(id, clock.current, angle, clock.figures[id].eccentricity);
      let time = clock.portraitTime + (phase - clock.current);
      // A counted run has two ends. Pick the nearest occurrence inside
      // it instead of leaving the marker stuck at a clamped endpoint.
      if (clock.counting) {
        const period = cycleSeconds / beats[id].turns;
        if (time < -1e-7) time += period;
        else if (time > cycleSeconds + 1e-7) time -= period;
      }
      clock.selectSweep(time);
    },
    move(x: number, y: number) {
      if (x * x + y * y < 0.36) {
        previous = undefined;
        return;
      }
      const next = Math.atan2(y, x);
      if (previous !== undefined) {
        const delta = next - previous;
        arc += Math.atan2(Math.sin(delta), Math.cos(delta));
        // Let a sub-pixel miss land on the quarter-turn mark. Keep raw
        // travel independent so small inputs still leave a snapped angle.
        const quarter = Math.PI / 2;
        const stop = Math.round(arc / quarter) * quarter;
        const target = Math.abs(arc - stop) < 0.012 ? stop : arc;
        clock.turnPortrait(id, target - applied);
        applied = target;
      }
      previous = next;
    },
  };
}
export type PortraitDial = ReturnType<typeof portraitDial>;
