import { Vector3 } from 'three';
import { getCelestialRotation, getHorizontalPosition, getMoonIllumination, skyNightAltitude } from './AstronomyService';
import { celestialRotationMatrix, equatorialToCartesian } from './celestialCoordinates';
import { compassPoint } from './skyFinder';
import type { ObserverLocation } from './types';

// IMO 2026 Meteor Shower Calendar, pp. 11, 20 and Table 5.
// https://www.imo.net/files/meteor-shower/cal2026.pdf
// Use the midpoint of the Perseid 02–04 UT maximum window. These are
// mean radiants near maximum, not ephemerides for arbitrary dates.
export const showers = {
  Perseids: { peak: Date.UTC(2026, 7, 13, 3), ra: 48, dec: 58 },
  Geminids: { peak: Date.UTC(2026, 11, 14, 14), ra: 112, dec: 33 },
  // IMO 2027 calendar, pp. 4, 6, 7, 11, 14 and Table 5. The
  // Perseid time is the midpoint of the 08–10 UT reference window.
  Quadrantids: { peak: Date.UTC(2027, 0, 4, 3, 25), ra: 230, dec: 49 },
  Lyrids: { peak: Date.UTC(2027, 3, 23, 1, 40), ra: 271, dec: 34 },
  'Eta Aquariids': { peak: Date.UTC(2027, 4, 6, 9), ra: 338, dec: -1 },
  '2027 Perseids': { peak: Date.UTC(2027, 7, 13, 9), ra: 48, dec: 58 },
  '2027 Geminids': { peak: Date.UTC(2027, 11, 14, 20), ra: 112, dec: 33 },
};
export type Shower = keyof typeof showers;
export const calendar: Record<number, string> = {
  2026: 'https://www.imo.net/files/meteor-shower/cal2026.pdf',
  2027: 'https://www.imo.net/files/data/calendar/cal2027.pdf',
};
export const noMeteors = 'No suitable dark hour here near that peak. Try another Earth site. The sky is unchanged.';
export const noUpcoming =
  'No upcoming dark hour found here in our selected showers through December 2027. The sky is unchanged.';
export const meteorButton = 'Preview a meteor shower';
export const meteorNote = 'Simulated streaks at an enhanced rate';

export function meteorRequest(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we|i) /, '')
    .replace(/^please /, '');
  if (
    /^(?:stop|hide|close|leave|end) (?:the )?(?:meteors|meteor shower|meteor replay|meteor preview|geminids|perseids|quadrantids|lyrids|eta aquariids)$/.test(
      q,
    )
  )
    return 'stop';
  if (
    /^(?:where (?:is the radiant|do (?:the meteors|they) come from)|why do (?:they|the meteors) (?:spread out|fan out)|are these (?:real|real meteors))$/.test(
      q,
    )
  )
    return 'explain';
  if (
    /^(?:when(?: is|'s| can (?:i|we) (?:see|watch))|what(?: is|'s)) (?:the )?next (?:meteor shower|shooting stars)(?: (?:here|from here|at this site))?$/.test(
      q,
    )
  )
    return 'when';
  const m =
    /^(show|preview|play|watch|replay|see|open|find)(?: me| us)? (?:the |a )?(?:(next|2026|2027) )?(perseids?|geminids?|quadrantids?|lyrids?|eta aquari+ds?|meteors|shooting stars|meteor shower)(?: meteor shower)?$/.exec(
      q,
    );
  if (!m) return;
  const [, verb, year, subject] = m;
  const named = subject.startsWith('perseid')
    ? 'Perseids'
    : subject.startsWith('geminid')
      ? 'Geminids'
      : subject.startsWith('quadrantid')
        ? 'Quadrantids'
        : subject.startsWith('lyrid')
          ? 'Lyrids'
          : subject.startsWith('eta ')
            ? 'Eta Aquariids'
            : undefined;
  if (year === 'next') return named ? undefined : 'next';
  if (!named) {
    if (year === '2026' || (!year && verb === 'replay')) return 'archive';
    return year === '2027' ? 'next' : 'either';
  }
  if (named === 'Perseids' || named === 'Geminids') {
    if (year === '2027') return named === 'Perseids' ? '2027 Perseids' : '2027 Geminids';
    return named;
  }
  return year === '2026' ? undefined : named;
}
export type MeteorAction = NonNullable<ReturnType<typeof meteorRequest>>;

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

const halfHour = 1800000;
const events = (Object.keys(showers) as Shower[]).sort((a, b) => showers[a].peak - showers[b].peak);

// Search in real UTC, independent of a replay or a visitor's simulation
// clock. Keep the entire displayed hour dark and the radiant clear of the
// horizon. The score is a viewing preference, never a meteor count.
function viewingHour(id: Shower, site: ObserverLocation, from: number) {
  const { peak } = showers[id];
  if (peak < from) return;
  let best;
  let score = -Infinity;
  for (let i = -28; i < 28; i++) {
    const date = new Date(peak + i * halfHour);
    if (+date < from) continue;
    const point = radiant(id, date, site);
    if (point.altitude < 12) continue;
    const mid = new Date(+date + halfHour);
    const end = new Date(+date + 2 * halfHour);
    const sun = getHorizontalPosition('sun', mid, site).altitude;
    if (
      sun > skyNightAltitude ||
      [date, end].some((t) => getHorizontalPosition('sun', t, site).altitude > skyNightAltitude)
    )
      continue;
    const altitude = radiant(id, mid, site).altitude;
    if (altitude < 12 || radiant(id, end, site).altitude < 12) continue;
    const moon = getHorizontalPosition('moon', mid, site).altitude;
    const phase = getMoonIllumination(mid);
    const penalty = Math.max(0, Math.sin((moon * Math.PI) / 180)) * phase * 24;
    // Prefer the narrow Quadrantid maximum more strongly than the
    // broader showers. Do not describe this viewing hour as the peak.
    const quality = altitude - Math.abs(i + 1) * (id === 'Quadrantids' ? 5 : 1) + Math.min(6, -sun - 12) - penalty;
    if (quality <= score) continue;
    best = { id, name: id.replace(/^2027 /, ''), date, peak, ...point, site, moon, phase, quality };
    score = quality;
  }
  return best;
}

export type MeteorNight = NonNullable<ReturnType<typeof viewingHour>>;

export function meteorNight(request: Shower | 'archive' | 'either' | 'next', site: ObserverLocation, now = Date.now()) {
  if (request === 'either' || request === 'next') {
    for (const id of events) {
      const night = viewingHour(id, site, now);
      if (night) return night;
    }
    if (request === 'next') return;
  }
  // Never describe an archival fallback as the next shower.
  if (request === 'archive' || request === 'either') {
    const nights = [viewingHour('Geminids', site, -Infinity), viewingHour('Perseids', site, -Infinity)];
    return nights.filter((night) => !!night).sort((a, b) => b.quality - a.quality)[0];
  }
  return viewingHour(request, site, -Infinity);
}

function utc(time: number) {
  return new Date(time).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

export function meteorStamp(night: MeteorNight) {
  return utc(+night.date);
}

function meteorKind(night: MeteorNight) {
  return +night.date > Date.now() ? 'preview' : 'replay';
}

function meteorConditions(night: MeteorNight) {
  return (
    'Radiant ' +
    compassPoint(night.azimuth) +
    ' · ' +
    Math.round(night.altitude) +
    '° up at start. Midway, the Moon is ' +
    (night.moon <= 0
      ? 'below the horizon.'
      : Math.round(night.phase * 100) + '% lit and ' + Math.round(night.moon) + '° up.')
  );
}

export function meteorPlan(night?: MeteorNight) {
  if (!night) return noUpcoming;
  return (
    night.name +
    ' — our next selected viewing hour here starts ' +
    meteorStamp(night) +
    '. ' +
    meteorConditions(night) +
    ' The International Meteor Organization estimates maximum activity near ' +
    utc(night.peak) +
    '. Timing can shift by hours. Weather and local light pollution are unknown. ' +
    'Offer “Show me the next meteor shower” for an illustration. The sky is unchanged.'
  );
}

export function meteorBrief(night: MeteorNight) {
  return (
    night.name +
    ' ' +
    meteorKind(night) +
    ' at ' +
    meteorStamp(night) +
    '. ' +
    meteorConditions(night) +
    ' This is a viewing hour. The estimated peak is around ' +
    utc(night.peak) +
    '. Actual timing and visibility can vary. The streaks are illustrative and much more frequent than in real time. Trace them backward toward the radiant. Nearly parallel paths appear to fan out in perspective. ' +
    'The approximate radiant and peak come from the International Meteor Organization. No individual streaks are predicted. Say “stop the meteors” to restore the previous sky.'
  );
}
