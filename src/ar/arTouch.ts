import type { Vector3 } from 'three';

/**
 * Touching a body with a fingertip in the headset. Worked out here rather than
 * with the pointer library's touch pointer, which measures its reach in scene
 * units: far too small in the room view and far too large after flying in.
 */

/** How close a fingertip must come to a body's surface, in real metres. */
export const TOUCH_REACH_METERS = 0.03;
/** How close before the aiming dot appears on the fingertip, in real metres. */
export const TOUCH_HOVER_METERS = 0.1;
/** How straight the index finger must be to count as a poke: 1 is perfectly straight. */
const STRAIGHT_ENOUGH = 0.9;

/** How far apart the thumb and index fingertips must be, in metres. Closer than this is a pinch, which belongs to pointing. */
const PINCH_GAP_METERS = 0.035;

/** The four joints of the index finger from the knuckle outwards, then the thumb tip, as the headset names them. */
export const POKE_JOINTS = [
  'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip', 'thumb-tip',
] as const;
/** Where the index fingertip sits in POKE_JOINTS. */
export const FINGERTIP = 3;

/**
 * True when the index finger is stretched out and clear of the thumb. A hand
 * that is relaxed, in a fist or pinching cannot set off a flight by brushing
 * past a planet. `joints` are in the order of POKE_JOINTS, in metres.
 */
export function isPoking(joints: readonly Vector3[]): boolean {
  let along = 0;
  for (let i = 1; i <= FINGERTIP; i++) along += joints[i].distanceTo(joints[i - 1]);
  if (along === 0 || joints[0].distanceTo(joints[FINGERTIP]) / along < STRAIGHT_ENOUGH) return false;
  return joints[FINGERTIP].distanceTo(joints[FINGERTIP + 1]) >= PINCH_GAP_METERS;
}

export interface Touchable {
  id: string;
  radius: number;
}

/**
 * The body whose surface is nearest the fingertip and within `reach` of it,
 * or null. Everything is in scene units.
 */
export function bodyInReach<T extends Touchable>(tip: Vector3, bodies: readonly T[], positionOf: (body: T) => Vector3, reach: number, radius: (body:T)=>number = body=>body.radius): T | null {
  let nearest: T | null = null;
  let nearestGap = reach;
  for (const body of bodies) {
    const gap = tip.distanceTo(positionOf(body)) - radius(body);
    if (gap <= nearestGap) {
      nearest = body;
      nearestGap = gap;
    }
  }
  return nearest;
}
