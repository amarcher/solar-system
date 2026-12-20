import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { FOCUS_PLACEMENT, focusScale, type View } from './arPlacement';
import { type ResonantMoon, beats, cycleSeconds, displayEccentricity } from '../features/pilot/resonance';
import type { MoonSpot } from './moonSite';

const up = new Vector3(0, 1, 0);
const ease = MathUtils.smootherstep;
export const liftSeconds = 12;

// Match the outgoing moon's true longitude when entering the exaggerated
// teaching ellipse. The other two moons are staged by the 4:2:1 relation.
export function liftPhase(id: ResonantMoon, offset: Vector3) {
  const beat = beats[id];
  const trueAnomaly = Math.atan2(-offset.z, offset.x) - beat.peri;
  const e = displayEccentricity(id);
  const eccentric = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(trueAnomaly), e + Math.cos(trueAnomaly));
  const mean = eccentric - e * Math.sin(eccentric) + beat.peri - beat.offset;
  return (MathUtils.euclideanModulo(mean, 2 * Math.PI) * cycleSeconds) / (2 * Math.PI * beat.turns);
}

// A tracking-space miniature. The launch midpoint is fixed once. No eye,
// controller, projection or subsequent head pose is written by this path.
export function moonLift(
  spot: MoonSpot,
  origin: Object3D,
  head: Vector3,
  facing: Vector3,
  center: Vector3,
  rotation: Quaternion,
  jupiterRadius: number,
) {
  const inverse = rotation.clone().invert();
  const localTurn = inverse.clone().multiply(origin.quaternion);
  const launch = origin.localToWorld(head.clone()).sub(center).applyQuaternion(inverse);
  const scale = origin.scale.x;
  const finishScale = focusScale(jupiterRadius);
  const back = facing.clone().setY(0).negate();
  if (back.lengthSq() < 0.01) back.set(0, 0, 1);
  back.normalize();
  const anchor = head
    .clone()
    .addScaledVector(back, -FOCUS_PLACEMENT.distance)
    .addScaledVector(up, -FOCUS_PLACEMENT.drop);
  const side = spot.normal.y >= 0 ? 1 : -1;
  // Come out on the near side of the plane, clear of every orbit.
  const away = new Vector3(0.8, 0.6 * side, 0);
  const vertical = new Vector3(-0.6, 0.8 * side, 0);
  const target = new Quaternion()
    .setFromRotationMatrix(
      new Matrix4().makeBasis(new Vector3().crossVectors(vertical, away), vertical, away),
    )
    .multiply(new Quaternion().setFromUnitVectors(back, new Vector3(0, 0, 1)));
  const end = head.clone().sub(anchor).multiplyScalar(finishScale).applyQuaternion(target);
  const shift = new Vector3(),
    eye = new Vector3(),
    local = new Vector3(),
    toward = new Quaternion();
  // Ease out of the synchronous moon frame before releasing the model.
  // Integrate the actual turn so changing pace or pausing never resets it.
  const previous = rotation.clone(),
    step = new Quaternion(),
    detached = new Quaternion(),
    frame = new Quaternion();
  const identity = new Quaternion();
  let elapsed = 0;
  return {
    spot,
    anchor,
    frozenSky: origin.quaternion.clone().invert(),
    get ink() {
      return ease(elapsed / liftSeconds, 0.52, 0.9);
    },
    get done() {
      return elapsed >= liftSeconds;
    },
    update(
      origin: Object3D,
      moon: Vector3,
      attitude: Quaternion,
      jupiter: Vector3,
      delta: number,
      instant = false,
    ) {
      elapsed = instant ? liftSeconds : Math.min(liftSeconds, elapsed + MathUtils.clamp(delta, 0, 0.06));
      const t = elapsed / liftSeconds;
      const climb = ease(t, 0, 0.72);
      const clear = scale * 4 * Math.expm1(Math.log1p(0.86 / (scale * 4)) * climb);
      const above = ease(clear, 0, 0.34);
      const out = ease(t, 0.6, 1);
      step.copy(attitude).invert().multiply(previous);
      detached.premultiply(step.slerp(identity, 1 - ease(t, 0.68, 0.98)));
      previous.copy(attitude);
      frame.copy(attitude).multiply(detached);
      // Grow vertical clearance before shrinking the scene. Even an observer
      // directly underneath Jupiter must not ascend through its cloud deck.
      local
        .copy(launch)
        .addScaledVector(spot.normal, Math.min(clear, 0.12))
        .addScaledVector(up, side * clear * above);
      // Slide outboard only once the eye is clear of the satellite plane.
      // The globe moves into the lower field as the horizon recedes.
      local.x += 0.81 * ease(clear, 0.09, 0.86);
      eye.copy(local).applyQuaternion(attitude).add(moon);
      eye.lerp(shift.copy(end).applyQuaternion(frame).add(jupiter), out);
      toward.copy(localTurn).slerp(target, ease(t, 0.32, 0.96));
      origin.quaternion.copy(frame).multiply(toward);
      const units = MathUtils.lerp(scale + clear / 4, finishScale, out);
      origin.position.copy(eye).addScaledVector(shift.copy(head).applyQuaternion(origin.quaternion), -units);
      origin.scale.setScalar(units);
      return units;
    },
    finish(origin: Object3D, view: View, jupiter: Vector3) {
      view.focus.copy(jupiter);
      view.turn.copy(origin.quaternion).invert();
      view.anchor.copy(anchor);
      view.scale = finishScale;
    },
  };
}
