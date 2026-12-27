import { Vector3, type Mesh, type CylinderGeometry, type ConeGeometry, type ShaderMaterial } from 'three';

import { moonVisualRadius } from '../../utils/moonFraming';

// From Europa, the normal Explore minimum makes nearby Io almost as wide
// as Jupiter. Keep it readable while exposing the bands behind it.
export const transitRadius = (diameter: number) => moonVisualRadius(diameter) * 0.38;

export const fullTransit = 'Io is fully projected against Jupiter.';
export const transitCue = 'Replaying from the start. Wait for confirmation that the entire disk of Io is in front of Jupiter as seen from Europa.';
export function transitStopRequest(message: string) {
  return /^(?:(?:hey )?stella,? )?(?:(?:can|could|would) (?:we|you) |please )?(?:(?:stop|pause|freeze|hold) (?:at (?:the )?full (?:io )?transit|when io (?:is|gets) (?:fully|completely|entirely) (?:in front of|inside|on) jupiter)|replay (?:the )?(?:io )?transit (?:until|to) full contact)[.!?]?$/i.test(message.trim());
}

// The two sight lines must be eye-relative, including the observer's height.
// A far-side alignment is an occultation, not a foreground transit.
export function diskContact(io: Vector3, jupiter: Vector3, ioRadius: number, planetRadius: number) {
  const near = io.length();
  const far = jupiter.length();
  const halfWidth = Math.asin(Math.min(1, ioRadius / near));
  const limb = Math.asin(Math.min(1, planetRadius / far));
  const gap = io.angleTo(jupiter);
  if (gap > halfWidth + limb) return 'The disks are separate.';
  if (near > far) return 'Io is behind Jupiter.';
  if (gap + halfWidth < limb) return fullTransit;
  return 'Io overlaps the limb of Jupiter.';
}

export type ShadowMesh = Mesh<CylinderGeometry, ShaderMaterial>;
export type SightlineMesh = Mesh<ConeGeometry, ShaderMaterial>;
const north = new Vector3(0, 1, 0),
  right = new Vector3();

export function placeSightline(
  cone: SightlineMesh,
  observer: Vector3,
  center: Vector3,
  r: number,
  fade: number,
) {
  // The base circle touches the sphere along the apparent limb.
  // Its plane lies R²/d in front of Jupiter's center.
  const distance = right.subVectors(observer, center).length();
  const length = distance - (r * r) / distance;
  const base = r * Math.sqrt(length / distance);
  right.normalize();
  cone.position.copy(observer).addScaledVector(right, -length / 2);
  cone.scale.set(base, length, base);
  cone.quaternion.setFromUnitVectors(north, right);
  cone.material.uniforms.fade.value = fade;
  cone.visible = cone.material.uniforms.fade.value > 0;
}

// The local lamp sends parallel rays. Intersect the ray behind Io with
// Jupiter's sunward surface. A grazing penumbra can outlast the center.
export function shadowCenter(io: Vector3, center: Vector3, sun: Vector3, radius: number, hit: Vector3) {
  hit.subVectors(io, center);
  const depth = hit.dot(sun);
  const chord2 = radius * radius - (hit.lengthSq() - depth * depth);
  if (depth <= 0 || chord2 <= 0) return false;
  hit.copy(io).addScaledVector(sun, Math.sqrt(chord2) - depth);
  return true;
}

export function shadowReport(hit: Vector3 | null, center: Vector3, observer: Vector3, moon: 'Io' | 'Europa' = 'Io') {
  if (!hit) return `The center of ${moon}’s shadow misses Jupiter.`;
  const facing = right.subVectors(hit, center).dot(observer) > right.dot(hit);
  return (
    `The center of ${moon}’s shadow falls on Jupiter’s ` +
    (facing ? 'observer-facing hemisphere.' : 'far hemisphere.')
  );
}

export function placeShadow(
  path: ShadowMesh,
  io: Vector3,
  hit: Vector3,
  center: Vector3,
  sun: Vector3,
  radius: number,
  fade: number,
) {
  const length = io.distanceTo(hit);
  const incidence = right.subVectors(hit, center).normalize().dot(sun);
  path.position.lerpVectors(io, hit, 0.5);
  path.scale.set(radius, length, radius);
  path.quaternion.setFromUnitVectors(north, sun);
  path.material.uniforms.fade.value = fade * Math.min(1, incidence * 4);
  path.visible = path.material.uniforms.fade.value > 0;
}
