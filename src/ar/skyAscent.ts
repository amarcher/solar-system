import { MathUtils, Quaternion, Vector3 } from 'three';
import { getCelestialRotation } from '../astronomy/AstronomyService';
import { celestialRotationMatrix } from '../astronomy/celestialCoordinates';
import { departureBasis } from '../sceneLayout/departure';
import { copyView, FOCUS_PLACEMENT, FOCUS_RADIUS_METERS, type View } from './arPlacement';
import type { Observatory } from './observatory';

const vertical = new Vector3(0, 1, 0);
export function skyRadius(id: string) {
  return id === 'moon' ? 3.1 : id === 'sun' ? 2.7 : id === 'jupiter' || id === 'venus' ? 1.25 : 0.84;
}

// Keep the local horizon level in tracking space. The scene comes to the
// visitor along one sightline. Neither eye nor the head is animated.
export function skyAscent(model: Observatory, id: string, gaze?: Vector3, stop = false) {
  const target = model.up.find((b) => b.id === id)!;
  const yaw = model.yaw + model.bearing * MathUtils.DEG2RAD;
  const direction = target.direction.clone().applyAxisAngle(vertical, yaw);
  const aim = gaze?.clone().normalize();
  // A button or spoken request can name something behind the visitor.
  // Only preserve the sky bearing when the light is already in view.
  // A journey arriving from Earth has no outgoing gaze to preserve.
  // Keep its actual sky direction even if the visitor looks straight down.
  if (aim && direction.dot(aim) < 0.78) direction.copy(aim);
  const stars = new Quaternion()
    .setFromAxisAngle(vertical, yaw)
    .multiply(
      new Quaternion().setFromRotationMatrix(
        celestialRotationMatrix(getCelestialRotation('horizon', new Date(model.time), model.site), 'horizon'),
      ),
    )
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 23.44 * MathUtils.DEG2RAD));
  const sun = model.sky.find((b) => b.id === 'sun')!;
  const basis = departureBasis(model.site, { azimuth: 0, altitude: 0 }, sun);
  const magnification = (FOCUS_RADIUS_METERS * 150) / (FOCUS_PLACEMENT.distance * skyRadius(id));
  return {
    direction,
    basis,
    yaw,
    stars,
    magnification,
    progress: 0,
    descending: false,
    stop,
    held: false,
    marker: false,
    point: new Vector3(),
    id,
  };
}
export type SkyAscent = ReturnType<typeof skyAscent>;

// Retrace the same sightline from wherever the visitor chose to turn
// around. The site, launch frame and projection belong to this session.
export function descend(route: SkyAscent): SkyAscent {
  return { ...route, descending: true, held: false, stop: false };
}

export function skyTravelTime(route: SkyAscent, elapsed: number, delta: number, duration: number) {
  if (route.held) return elapsed;
  const step = MathUtils.clamp(delta, 0, 0.06);
  // Give the visitor time to look down as Earth fills the lower hemisphere.
  if (route.descending) return Math.max(0, elapsed - step * 0.55);
  return Math.min(elapsed + step, duration * (route.stop ? stopProgress : 1));
}

export function climb(route: SkyAscent, to: View, head: Vector3, t: number, out: View) {
  route.progress = t;
  const f = MathUtils.smoothstep(t, 0, 1);
  copyView(to, out);
  // Start with nearly parallel sightlines. Putting a tiny bright speck
  // at the final arm's-length distance would suddenly change vergence.
  const range = FOCUS_PLACEMENT.distance * Math.pow(route.magnification, 1 - f);
  // After a visitor moves the model, begin at its actual distance. Blend
  // the adjustment away before the point rejoins the local star field.
  const correction = route.descending ? to.anchor.distanceTo(head) / FOCUS_PLACEMENT.distance : 1;
  out.anchor.copy(head).addScaledVector(route.direction, FOCUS_PLACEMENT.distance).lerp(to.anchor, f);
  out.anchor.sub(head).setLength(range * Math.pow(correction, f)).add(head);
  route.point.copy(out.anchor);
  return out;
}

export const stopProgress = 0.61;

export function ascentCommand(message: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
  if (
    /^(?:(?:rise|take me|fly|lift me) (?:up )?above (?:the )?earth|show me earth from (?:space|above))$/.test(
      q,
    )
  )
    return 'rise';
  if (
    /^(?:show|mark|find) (?:my |the )?(?:launch (?:point|site)|starting (?:point|site))$|^where (?:did we (?:start|launch)|did i (?:start|launch))\??$/.test(
      q,
    )
  )
    return 'mark';
  if (/^(?:hide|remove) (?:the |my )?(?:marker|launch (?:point|site))$/.test(q)) return 'hide';
  if (/^(?:descend|land|(?:fly|take me) (?:down|back) to (?:my |the )?(?:launch site|sky|earth))$/.test(q))
    return 'descend';
  if (/^(?:pause|stop|hold|hover)(?: here| the ascent| the descent| the flight)?$/.test(q)) return 'pause';
  if (/^(?:resume|continue|keep going|play)(?: the ascent| the descent| the flight)?$/.test(q)) return 'resume';
  if (
    /^(?:where are we|what am i (?:seeing|looking at)|what are (?:those|the) lights|is this (?:live|real))$/.test(
      q,
    )
  )
    return 'info';
}

export function ascentDescription(route: SkyAscent, name: string) {
  return (
    '[Sky departure] ' +
    (route.descending
      ? route.held
        ? 'Holding on the way down. Say “resume” to descend to the observing site.'
        : 'Descending to the observing site. Look down at Earth or say “pause” to hover.'
      : route.held
      ? 'Holding above Earth. Look down. Say “resume” to continue to ' + name + '.'
      : 'Rising toward ' +
        name +
        (route.stop ? ' with a planned stop above Earth.' : ' — say “pause” to hold the view.')) +
    (route.marker
      ? ' The gold circle marks the site directly below. Say “hide the marker”.'
      : route.held
        ? ' Say “mark my launch site” to find the starting point.'
        : '') +
    (route.descending ? ' Return to my sky skips the remaining descent.' : ' Return to my sky flies back.') +
    ' This is an illustrated flight. Sun direction and the stars use the launch site and time. Clouds and reflections are illustrated. Where available, the city lights use NASA’s 2016 Black Marble composite with enhanced color and brightness. Not live weather or current lights.'
  );
}
