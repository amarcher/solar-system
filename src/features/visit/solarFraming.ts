import { MathUtils, Matrix4, Quaternion, Vector3, type Camera } from 'three';
import { orbitContextZoom, wholeOrbitZoom } from '../pilot/model';
import type { OrbitReference } from '../../sceneLayout/focusedSpace';

export function solarFraming() {
  const eye = new Vector3(),
    focus = new Vector3(),
    radial = new Vector3(),
    up = new Vector3();
  const direction = new Vector3(),
    basis = new Matrix4(),
    rotation = new Quaternion();
  const relative = new Quaternion(),
    identity = new Quaternion();
  return (
    camera: Camera,
    center: Vector3,
    sun: Vector3,
    aspect: number,
    zoom: number,
    radius: number,
    yaw: number,
    pitch: number,
    path?: OrbitReference,
    scale = 1,
  ) => {
    const amount = MathUtils.smootherstep(zoom, 1.05, orbitContextZoom);
    if (!amount || center.distanceToSquared(sun) < 1e-8) return 0;
    const wide = Math.min(1, aspect);
    const whole = MathUtils.smootherstep(zoom, orbitContextZoom, wholeOrbitZoom);
    radial.subVectors(center, sun).normalize();
    up.set(0, 1, 0);
    if (path) {
      // Estimate orbital north from the same ecliptic samples as the guide.
      up.fromArray(path.points)
        .cross(direction.fromArray(path.points, 3 * Math.floor(path.points.length / 12)))
        .normalize();
      if (up.y < 0) up.negate();
      up.addScaledVector(radial, -up.dot(radial)).normalize();
    }
    const altitude = MathUtils.clamp(0.14 + whole * 0.21 + pitch, -1.48, 1.48);
    direction
      .copy(radial)
      .applyAxisAngle(up, yaw + 0.81 * wide)
      .multiplyScalar(Math.cos(altitude))
      .addScaledVector(up, Math.sin(altitude));
    const orbitSize = Math.max(center.distanceTo(sun), (path?.maxRadius ?? 0) * scale);
    const range = MathUtils.lerp(radius, (orbitSize * 2.55) / wide, whole);
    eye.copy(center).lerp(sun, whole).addScaledVector(direction, range);
    // Bisect the two sightlines so the planet and Sun stay in frame even
    // for widely different ratios of moon-system size to solar distance.
    focus
      .subVectors(center, eye)
      .normalize()
      .lerp(direction.subVectors(sun, eye).normalize(), 0.5 + 0.5 * whole)
      .add(eye);

    // Swing around the planet instead of cutting through it when starting
    // on the opposite side. Keep a moving planet centered during the turn.
    if (amount < 1) {
      const distance = camera.position.distanceTo(center);
      basis.lookAt(eye, center, up);
      camera.quaternion.slerp(rotation.setFromRotationMatrix(basis), amount);
      camera.position
        .set(0, 0, MathUtils.lerp(distance, range, amount))
        .applyQuaternion(camera.quaternion)
        .add(center);
      relative.copy(rotation).invert();
      relative.multiply(rotation.setFromRotationMatrix(basis.lookAt(eye, focus, up)));
      camera.quaternion.multiply(relative.slerp(identity, 1 - amount));
      return amount;
    }
    camera.position.copy(eye);
    camera.quaternion.setFromRotationMatrix(basis.lookAt(eye, focus, up));
    return amount;
  };
}
