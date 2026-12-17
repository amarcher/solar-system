import { MathUtils, Quaternion, Vector3, type Points } from 'three';
import { anchorInFront, FOCUS_PLACEMENT, type View } from './arPlacement';

// Rotate the whole teaching model about Io. Do not rotate the texture
// independently of the tidal axes or change the orbital clock.
export function ioTurn(index: number) {
  const anchor = new Vector3(),
    destination = new Vector3();
  const center = new Vector3(),
    scale = new Vector3(),
    body = new Quaternion();
  const initial = new Quaternion(),
    correction = new Quaternion(),
    swing = new Quaternion();
  const axis = new Vector3(),
    correctionForShape = new Quaternion();
  const direction = new Vector3(),
    eye = new Vector3();
  let elapsed = 0,
    started = false,
    inclined = false,
    initialScale = 1,
    goalScale = 1;
  return (map: Points, view: View, head: Vector3, dt: number, instant = false, forward?: Vector3) => {
    map.updateWorldMatrix(true, false);
    map.matrixWorld.decompose(center, body, scale);
    if (!started) {
      // Capture the body frame and the visitor's original line of sight
      // once. A lean after selection must still give natural parallax.
      initial.copy(view.turn).multiply(body);
      initialScale = view.scale;
      anchor.copy(view.anchor);
      destination.copy(anchor);
      const distance = head.distanceTo(anchor);
      if (
        distance < 0.8 ||
        distance > 2.6 ||
        (forward && eye.subVectors(anchor, head).normalize().dot(forward) < 0.7)
      ) {
        anchorInFront(head, forward ?? eye.set(0, 0, -1), FOCUS_PLACEMENT, destination);
      }
      eye.subVectors(head, destination);
      goalScale = MathUtils.clamp(initialScale, 0.45 / eye.length(), 0.53 / eye.length());
      eye.normalize();
      axis.fromBufferAttribute(map.geometry.attributes.position, index);
      direction.copy(axis);
      // Europa crosses Io's outward (+X) side at conjunction. Observe
      // low-latitude sites at an incline. Apply the correction below
      // relative to the ellipsoid so the changing bulge stays visible.
      inclined = direction.x > 0.3 && Math.abs(direction.y) < 0.48;
      if (inclined) {
        direction.setY(0).setLength(Math.sqrt(1 - 0.48 ** 2));
        direction.y = axis.y < 0 ? -0.48 : 0.48;
      }
      axis.copy(direction);
      direction.applyQuaternion(initial);
      correction.setFromUnitVectors(direction, eye);
      started = true;
    }
    elapsed += Math.min(dt, 0.1);
    const t = instant ? 1 : MathUtils.smootherstep(elapsed, 0, 1.35);
    swing.identity().slerp(correction, t);
    // A fixed viewing angle in stretched space pushes the marker toward
    // the limb. Ease the outward view down as the long axis increases.
    direction.copy(axis);
    if (inclined) {
      const sin = 0.48 - 0.09 * t * MathUtils.smootherstep(scale.x / scale.y, 1.14, 1.28);
      direction.setY(0).setLength(Math.sqrt(1 - sin * sin));
      direction.y = Math.sign(axis.y) * sin;
    }
    correctionForShape.setFromUnitVectors(direction, axis);
    view.turn.copy(swing).multiply(initial).multiply(correctionForShape).multiply(body.invert()).normalize();
    // Keep a close inspection inside the gap to the cloud deck, even
    // when the site faces Jupiter at the narrow end of the staged orbit.
    view.anchor.lerpVectors(anchor, destination, t);
    view.scale = MathUtils.lerp(initialScale, goalScale, t);
    return t === 1;
  };
}
