import { getHorizontalPosition, getMoonIllumination, nextRise, type RiseBody } from './AstronomyService';
import { compassPoint } from './skyFinder';
import type { ObserverLocation } from './types';

export const riseRate = 120;
const minute = 60_000;

// Leave the horizon fixed. Centre the shot on the midpoint bearing so
// the body can move sideways too, especially at high latitudes.
export function riseWindow(start: Date, site: ObserverLocation, target: RiseBody = 'moon') {
  const rise = nextRise(target, start, site);
  if (!rise) return null;
  const center = new Date(+rise + 15 * minute);
  const { azimuth } = getHorizontalPosition(target, rise, site);
  const sun = getHorizontalPosition('sun', rise, site);
  const name = target[0].toUpperCase() + target.slice(1);
  const moon = target === 'moon';
  const description =
    (moon ? 'The Moon’s upper edge' : name) +
    ' should rise at the selected site around ' +
    new Date(+rise + 30_000).toISOString().slice(0, 16).replace('T', ' ') +
    ' UTC, ' +
    compassPoint(azimuth) +
    ' (' +
    (Math.round(azimuth) % 360) +
    '° azimuth). ' +
    (moon ? Math.round(getMoonIllumination(rise) * 100) + '% illuminated. ' : '') +
    (sun.altitude > 0 ? 'The Sun is up. ' : sun.altitude > -18 ? 'Twilight. ' : 'Dark sky. ') +
    'Assumes an unobstructed horizon and standard refraction. Local terrain, haze and weather can change visibility.';
  return { rise, center, half: 25 * minute, description };
}
