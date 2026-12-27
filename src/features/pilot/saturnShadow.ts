import { MathUtils, Quaternion, Vector3 } from 'three';

// One illustrated season and course for the headset and the web flight.
// At this latitude the near bank is under the A ring and the heading
// crosses sunlight through the Cassini Division on its way to the B ring.
export const shadowSun = new Vector3(-.84, -.38, .38).normalize();
export const shadowAltitude = .031;
export const shadowPath = '/planets/saturn?scene=orbit&clouds=1&shot=ring-shadow';

export function shadowSeason(tiltDegrees: number) {
  // Explore tilts the pole about Z. With the planet at (cos a,0,sin a)
  // the direction to the Sun dotted with the pole is cos(a) sin(tilt).
  return Math.acos(shadowSun.y / Math.sin(MathUtils.degToRad(tiltDegrees)));
}

export function shadowFrame(sun: Vector3, yaw = 0) {
  return new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(sun.x, sun.z))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(90 - 28.9)))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw + Math.PI + .94));
}

export function ringShadowRequest(text: string) {
  return /^(?:(?:can|could) (?:you|we) )?(?:show(?: me| us)?|take (?:me|us) (?:to|under)|visit|fly (?:through|under)) (?:the |saturn['’]s )?ring shadows?[.!?]*$/i.test(text.trim());
}
