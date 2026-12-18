import { getHorizontalPosition, getMoonIllumination, nextMoonrise } from './AstronomyService';
import { compassPoint } from './skyFinder';
import type { ObserverLocation } from './types';

export const riseRate = 120;
const minute = 60_000;

// Leave the horizon fixed. Centre the shot on the midpoint bearing so
// the Moon can move sideways too, especially at high latitudes.
export function riseWindow(start: Date, site: ObserverLocation) {
  const rise = nextMoonrise(start, site);
  if (!rise) return null;
  const center = new Date(+rise + 15 * minute);
  const { azimuth } = getHorizontalPosition('moon', rise, site);
  const sun = getHorizontalPosition('sun', rise, site);
  const phase = Math.round(getMoonIllumination(rise) * 100);
  const description =
    'The Moon’s upper edge should rise at the selected site around ' +
    new Date(+rise + 30_000).toISOString().slice(0, 16).replace('T', ' ') +
    ' UTC, ' +
    compassPoint(azimuth) +
    ' (' +
    (Math.round(azimuth) % 360) +
    '° azimuth). ' +
    phase +
    '% illuminated. ' +
    (sun.altitude > 0 ? 'The Sun is up. ' : sun.altitude > -18 ? 'Twilight. ' : 'Dark sky. ') +
    'Assumes an unobstructed horizon and standard refraction. Local terrain, haze and weather can change visibility.';
  return { center, half: 25 * minute, description };
}
