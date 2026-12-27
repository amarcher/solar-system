import { Vector3, type Mesh, type CylinderGeometry, type ConeGeometry, type ShaderMaterial } from 'three';

import { getMoonById } from '../../data/moons';
import { moonVisualRadius } from '../../utils/moonFraming';

// From Europa, the normal Explore minimum makes nearby Io almost as wide
// as Jupiter. Keep it readable while exposing the bands behind it.
export const transitRadius = (diameter: number) => moonVisualRadius(diameter) * 0.38;

const separate = 'The disks are separate.';
export const transitRadii = {
  io: transitRadius(getMoonById('io')!.diameter),
  europa: moonVisualRadius(getMoonById('europa')!.diameter),
};
export type Caster = keyof typeof transitRadii;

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
  if (gap > halfWidth + limb) return separate;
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

// The local lamp sends parallel rays. Intersect the ray behind a moon with
// Jupiter's sunward surface. A grazing penumbra can outlast the center.
export function shadowCenter(caster: Vector3, center: Vector3, sun: Vector3, radius: number, hit: Vector3) {
  hit.subVectors(caster, center);
  const depth = hit.dot(sun);
  const chord2 = radius * radius - (hit.lengthSq() - depth * depth);
  if (depth <= 0 || chord2 <= 0) return false;
  hit.copy(caster).addScaledVector(sun, Math.sqrt(chord2) - depth);
  return true;
}

function facingObserver(hit: Vector3, center: Vector3, observer: Vector3) {
  return right.subVectors(hit, center).dot(observer) > right.dot(hit);
}

export function shadowReport(hit: Vector3 | null, center: Vector3, observer: Vector3, moon: 'Io' | 'Europa' = 'Io') {
  if (!hit) return `The center of ${moon}’s shadow misses Jupiter.`;
  const facing = facingObserver(hit, center, observer);
  return (
    `The center of ${moon}’s shadow falls on Jupiter’s ` +
    (facing ? 'observer-facing hemisphere.' : 'far hemisphere.')
  );
}

// The solid surface hit has already passed the lens and occlusion tests.
// Use the same parallel ray and half-light boundary as solarVisibility.
export function castsOn(point: Vector3, caster: Vector3, sun: Vector3, radius: number) {
  const depth = right.subVectors(caster, point).dot(sun);
  return depth > 0 && right.addScaledVector(sun, -depth).lengthSq() < radius * radius;
}

export function traceShadow(
  path: ShadowMesh | null,
  caster: Vector3,
  hit: Vector3,
  center: Vector3,
  sun: Vector3,
  planetRadius: number,
  moon: Caster,
  fade: number,
) {
  const intersects = shadowCenter(caster, center, sun, planetRadius, hit);
  if (path) path.visible = false;
  if (!intersects) return null;
  if (!path || fade <= 0) return hit;
  const radius = transitRadii[moon];
  const length = caster.distanceTo(hit);
  const incidence = right.subVectors(hit, center).normalize().dot(sun);
  path.position.lerpVectors(caster, hit, 0.5);
  path.scale.set(radius, length, radius);
  path.quaternion.setFromUnitVectors(north, sun);
  path.material.uniforms.fade.value = fade * Math.min(1, incidence * 4);
  path.visible = path.material.uniforms.fade.value > 0;
  return hit;
}

// Stage the same alignment relative to the lamp on the web and in XR.
// The web also shows the outer moons. Start Ganymede away from conjunction
// so its enlarged shadow cannot cover the two being compared.
export const transitSunOffset = 0.46;
export const transitLead = { io: 1.26, europa: 0.63 };
export const pairCue = 'Replaying from the start. Wait until Io clears Jupiter and both shadow centers face Europa.';
export const pairContact = 'Io has cleared Jupiter with both shadow centers facing Europa.';
export type TransitStop = 'full' | 'pair';

export function transitReading(
  contact: string, ioHit: Vector3 | null, second: Vector3 | null, center: Vector3, observer: Vector3,
) {
  const pair = contact === separate && ioHit && second &&
    facingObserver(ioHit, center, observer) && facingObserver(second, center, observer);
  const stop: TransitStop | undefined = pair ? 'pair' : contact === fullTransit ? 'full' : undefined;
  const status = (pair ? pairContact : contact) + ' ' + shadowReport(ioHit, center, observer)
    + ' ' + shadowReport(second, center, observer, 'Europa');
  return { status, stop };
}

export function transitButton(paused: boolean, status?: string, pending?: TransitStop) {
  const pair = pending === 'pair' || (paused && status?.startsWith(fullTransit));
  return {
    target: pair ? 'pair' as const : 'full' as const,
    label: pair ? 'Replay and pause at both shadows' : 'Replay and pause at full transit',
  };
}

export function transitRequest(message: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '');
  if (/^(?:trace|follow) (?:both|the two|the) shadows$/.test(q)) return 'model';
  if (/^(?:(?:show|see|watch)(?: me| us)? (?:both|the two) shadows|(?:pause|stop|freeze|hold) (?:at (?:both|the two) shadows|when (?:both|the two) shadows (?:appear|are visible|are on jupiter)))$/.test(q))
    return 'pair';
  if (
    /^(?:why|which|what|where|is|are|whose|how) .*\b(?:shadows?|dark (?:patch(?:es)?|spots?|circles?))\b/.test(
      q,
    )
  )
    return 'shadows';
  if (
    /^(?:(?:(?:watch|see|show(?: me| us)?) (?:it |this |(?:the )?(?:io )?transit )?)?from (?:europa|the ice|europa['’]s surface)|(?:take me|go|fly|step) (?:down )?(?:to|onto) (?:the ice|the tip of the cone))$/.test(
      q,
    )
  )
    return 'ice';
  if (
    /^(?:(?:go |take me )?back to (?:the )?(?:model|cone|transit model|orbit)|pull back|show(?: me| us)? the (?:cone|transit model))$/.test(
      q,
    )
  )
    return 'model';
}

export function transitShadows(status: string) {
  return (
    'From the Europa observing site when you asked. ' +
    status +
    ' A transit follows your sightline. A shadow follows the sunlight, so Io can move off the disk while its shadow stays. ' +
    'When both centers face Europa, the larger footprint belongs to Europa in this scaled model. ' +
    'An edge can graze the planet or a moon can hide a spot. Do not assume both spots are in view.'
  );
}
