import { Vector3 } from 'three';
import { getCelestialRotation, getHorizontalPosition, skyNightAltitude } from './AstronomyService';
import { celestialRotationMatrix, equatorialToCartesian } from './celestialCoordinates';
import type { ObserverLocation } from './types';

// IMO 2026 Meteor Shower Calendar, pp. 11, 20 and Table 5.
// https://www.imo.net/files/meteor-shower/cal2026.pdf
// Use the midpoint of the Perseid 02–04 UT maximum window. These are
// mean radiants near maximum, not ephemerides for arbitrary dates.
export const showers = {
  Perseids: { peak: Date.UTC(2026, 7, 13, 3), ra: 48, dec: 58 },
  Geminids: { peak: Date.UTC(2026, 11, 14, 14), ra: 112, dec: 33 },
};
export type Shower = keyof typeof showers;
export const meteorNote = '2026 meteor replay · Simulated streaks at an enhanced rate';
export const meteorStory =
  'The streaks are illustrative and much more frequent than in real time. Trace them backward toward the radiant. Nearly parallel paths look as if they spread from one direction, like railway tracks in perspective. The 2026 peak and approximate radiant come from the International Meteor Organization. This is a replay, not a forecast for tonight.';
export const noMeteors =
  'No dark sky with that radiant high enough at this site near the 2026 peak. Try another Earth site. The sky is unchanged.';

export function meteorRequest(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we|i) /, '')
    .replace(/^please /, '');
  if (/^(?:stop|hide|close|leave|end) (?:the )?(?:meteors|meteor shower|meteor replay|geminids|perseids)$/.test(q))
    return 'stop';
  if (
    /^(?:where (?:is the radiant|do (?:the meteors|they) come from)|why do (?:they|the meteors) (?:spread out|fan out)|are these (?:real|real meteors))$/.test(
      q,
    )
  )
    return 'explain';
  const m =
    /^(?:show|play|watch|replay|see|open|find)(?: me| us)? (?:the |a )?(?:2026 )?(perseids?|geminids?|meteors|shooting stars|meteor shower)(?: meteor shower)?$/.exec(
      q,
    );
  if (!m) return;
  return m[1].startsWith('perseid') ? 'Perseids' : m[1].startsWith('geminid') ? 'Geminids' : 'either';
}

export function radiant(id: Shower, date: Date, site: ObserverLocation) {
  const { ra, dec } = showers[id];
  const rotation = celestialRotationMatrix(getCelestialRotation('horizon', date, site), 'horizon');
  const direction = new Vector3(...equatorialToCartesian(ra, dec)).applyMatrix4(rotation);
  const altitude = (Math.asin(direction.y) * 180) / Math.PI;
  const azimuth = (360 + (Math.atan2(direction.x, -direction.z) * 180) / Math.PI) % 360;
  // Tangent toward increasing RA. A horizon-based axis would flip as the
  // radiant crosses the zenith, spinning every active streak at once.
  const across = new Vector3(...equatorialToCartesian(ra + 90, 0)).applyMatrix4(rotation);
  return { altitude, azimuth, direction, across };
}

export function meteorNight(id: Shower | 'either', site: ObserverLocation) {
  let best;
  let score = -Infinity;
  const ids: Shower[] = id === 'either' ? ['Geminids', 'Perseids'] : [id];
  for (const name of ids) {
    for (let i = -28; i <= 28; i++) {
      const date = new Date(showers[name].peak + i * 1800000);
      const point = radiant(name, date, site);
      if (point.altitude < 12) continue;
      const sun = getHorizontalPosition('sun', date, site).altitude;
      if (sun > skyNightAltitude) continue;
      const quality = point.altitude - Math.abs(i) * 0.65 + Math.min(6, -sun - 12);
      if (quality <= score) continue;
      best = { name, date, ...point, site };
      score = quality;
    }
  }
  return best;
}
export type MeteorNight = NonNullable<ReturnType<typeof meteorNight>>;
export function meteorBrief(night: MeteorNight) {
  return (
    night.name +
    ' replay at ' +
    night.date.toISOString() +
    '. Radiant at azimuth ' +
    Math.round(night.azimuth) +
    '°, ' +
    Math.round(night.altitude) +
    '° high. ' +
    meteorStory +
    ' Say “stop the meteors” to restore the previous sky.'
  );
}
