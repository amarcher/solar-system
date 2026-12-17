import { MathUtils, Vector3 } from 'three';
import type { Aim, Place } from './model';

export const optics = {
  wide: { name: 'Panoramic', scale: 1 },
  natural: { name: 'Natural', scale: 0.81 },
  telephoto: { name: 'Telephoto', scale: 0.48 },
  telescope: { name: 'Telescope', scale: 0.14 },
};
export type Lens = keyof typeof optics;
export const lensOrder = Object.keys(optics) as Lens[];

export function lensName(value: string | null): Lens | undefined {
  const key = value?.toLowerCase();
  if (key === 'panoramic' || key === 'panorama') return 'wide';
  if (key === 'telescoped' || key === 'telescopic') return 'telescope';
  return lensOrder.find((lens) => lens === key);
}

export type LensRequest = Lens | 'closer' | 'farther';

export function isLensRequest(value: unknown): value is LensRequest {
  return value === 'closer' || value === 'farther' || lensOrder.some((key) => key === value);
}

// This matcher also runs on live transcripts. A question about a lens,
// a negation or a request to approach a named body must not move the camera.
export function lensCommand(text: string): LensRequest | undefined {
  const command = text
    .toLowerCase()
    .replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:can|could|will|would) (?:you|we|i) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  if (
    /^(?:(?:get|go|bring (?:me|us)|move|take (?:me|us)) (?:a (?:little|bit) )?closer|closer|zoom in)(?: on (?:that|this|it))?$/.test(
      command,
    )
  )
    return 'closer';
  if (
    /^(?:(?:(?:go|get|move) )?(?:farther|further|wider)(?: out| back)?|zoom out|pull back a (?:little|bit))$/.test(
      command,
    )
  )
    return 'farther';
  if (/^show (?:me|us) (?:the |more of the )?landscape$/.test(command)) return 'wide';
  const match = command.match(
    /^(?:(?:use|try|switch to|change to|show(?: me| us)?|see(?: this| that| it)?|go) )?(?:(?:a|the) )?(wide|panoram(?:a|ic)|natural|telephoto|telescop(?:e|ed|ic))(?: lens| view| mode)?$/,
  );
  return lensName(match?.[1] ?? null);
}

export function surface(place: Place) {
  return place.level === 'sky' || place.level === 'surface';
}

// Orbit zoom still moves the observer. Optical zoom changes the field
// independently, so a long lens never drags the camera inside a planet.
export function opticalScale(aim: Aim, place: Place) {
  if (aim.dragonfly) return aim.dragonfly.zoom;
  return surface(place) ? aim.zoom : (aim.optical ?? 1);
}

export function setOptics(aim: Aim, place: Place, scale: number) {
  if (aim.dragonfly) aim.dragonfly = { ...aim.dragonfly, zoom: MathUtils.clamp(scale, 0.14, 1.34) };
  else if (surface(place)) aim.zoom = scale;
  else aim.optical = scale;
}

// Only compose the untouched landing shot. After a drag or takeoff the
// viewer owns the direction, including while zooming across presets.
export function europaPitch(scale: number) {
  const { natural, telephoto, telescope } = optics;
  return (
    0.34 +
    0.05 * MathUtils.smoothstep(1 - scale, 0, 1 - natural.scale) -
    0.25 * MathUtils.smoothstep(natural.scale - scale, 0, natural.scale - telephoto.scale) +
    0.45 * MathUtils.smoothstep(telephoto.scale - scale, 0, telephoto.scale - telescope.scale)
  );
}

// Preserve the composed pitch when handing control to dragging or flight.
export function takeAim(aim: Aim, place: Place) {
  if (!aim.manual && !aim.cruise && place.level === 'surface' && place.moon === 'europa')
    aim.pitch += europaPitch(aim.zoom) - europaPitch(1);
  aim.glance = undefined;
  aim.pan = undefined;
  aim.siteTurn = undefined;
  aim.ioTurn = undefined;
  aim.manual = true;
}

const cross = new Vector3();
// Turn once along the shortest bearing. Use the actual eye-to-body ray,
// since parallax is visible in the compressed scene. Keep a grazing disk
// on the horizon even if its center is below the tangent plane.
export function panToBody(
  aim: Aim,
  up: Vector3,
  forward: Vector3,
  toward: Vector3,
  pitch: number,
  seconds: number,
) {
  const pan = aim.pan;
  if (!pan) return;
  const vertical = toward.dot(up);
  const sine = cross.crossVectors(up, forward).dot(toward);
  const cosine = forward.dot(toward);
  // Unwrap from the previous target so a moon passing behind the viewer
  // during the turn cannot reverse the camera halfway through.
  const previous = pan.bearing ?? pan.yaw;
  const bearing = Math.hypot(sine, cosine) < 1e-6 ? previous : Math.atan2(sine, cosine) + (pan.opening?.bearing ?? 0);
  const delta = bearing - previous;
  pan.bearing = previous + Math.atan2(Math.sin(delta), Math.cos(delta));
  pan.elapsed += seconds;
  const t = MathUtils.smootherstep(pan.elapsed, 0, 1.05);
  aim.yaw = MathUtils.lerp(pan.yaw, pan.bearing, t);
  const altitude = pan.opening?.altitude ?? Math.asin(MathUtils.clamp(vertical, 0, 1));
  aim.pitch = MathUtils.lerp(pan.pitch, altitude - pitch, t);
  if (t === 1) aim.pan = undefined;
}
