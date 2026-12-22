import { getHorizontalPosition, getMoonIllumination, loadedEngine } from './AstronomyService';
import type { SkyLook } from './skyFinder';
import type { ObserverLocation } from './types';

const planets = ['venus', 'jupiter', 'saturn', 'mars'] as const;
export type Neighbor = (typeof planets)[number];
const hour = 3600000;
const rad = Math.PI / 180;
export const pairLabel = 'Show the Moon near a planet';
export const noPair = 'No suitable Moon and planet pair found in the next 40 days here. Try another site or date.';
export const pairStory =
  'They appear close because we look in nearly the same direction to see both. The Moon is much nearer to us. The separation is between their centers. Brightness is illustrated. Weather and local obstructions can change what you see.';
export function pairRequest(message: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we|i) )?(?:please )?/, '');
  return /^(?:see|show(?: me| us)?|find|watch|frame) (?:the |a |the next )?(?:(?:moon (?:and|near|beside|next to|close to) (?:a |the )?(?:bright )?planet)|(?:planet (?:near|beside|next to) the moon)|(?:moon (?:and )?planet pair)|close pair)$/.test(
    q,
  );
}

export function pairAnswer(message: string, pair: MoonPair | undefined, date: Date, site: ObserverLocation) {
  if (
    !pair ||
    !/^(?:how (?:far apart are they|far away are they|close are they|many (?:moons|moon widths|degrees) (?:apart|fit between them))|are they (?:really )?(?:that close|close together)|which (?:one )?is (?:closer|farther away))$/i.test(
      message.trim().replace(/[.!?]+$/, ''),
    )
  )
    return;
  const A = loadedEngine();
  const observer = new A.Observer(site.latitude, site.longitude, site.elevation);
  const range = (body: import('astronomy-engine').Body) =>
    A.Equator(body, date, observer, true, true).dist * A.KM_PER_AU;
  const moon = range(A.Body.Moon);
  const planet = range(pair.name as import('astronomy-engine').Body);
  const { degrees } = pairLook(pair.id, date, site);
  const width = (2 * Math.asin(1737.4 / moon)) / rad;
  return (
    'At this simulated instant their centers are ' +
    degrees.toFixed(2) +
    '° apart, about ' +
    (degrees / width).toFixed(1) +
    ' Moon widths. ' +
    pair.name +
    ' is about ' +
    Math.round(planet / moon) +
    ' times as far from this observer as the Moon. ' +
    pairStory
  );
}

// The normalized sum gives the midpoint of the short arc, even across north.
export function pairGeometry(a: SkyLook, b: SkyLook) {
  const east = (p: SkyLook) => Math.cos(p.altitude * rad) * Math.sin(p.azimuth * rad);
  const north = (p: SkyLook) => Math.cos(p.altitude * rad) * Math.cos(p.azimuth * rad);
  const up = (p: SkyLook) => Math.sin(p.altitude * rad);
  const x = east(a) + east(b),
    y = up(a) + up(b),
    z = north(a) + north(b);
  return {
    azimuth: (Math.atan2(x, z) / rad + 360) % 360,
    altitude: Math.atan2(y, Math.hypot(x, z)) / rad,
    degrees:
      (2 * Math.asin(Math.min(1, Math.hypot(east(a) - east(b), up(a) - up(b), north(a) - north(b)) / 2))) / rad,
  };
}

export function pairLook(id: Neighbor, date: Date, site: ObserverLocation) {
  return pairGeometry(getHorizontalPosition('moon', date, site), getHorizontalPosition(id, date, site));
}

// Scout a whole hour of local sky. This is a viewing window on an hourly
// grid, not a prediction of exact conjunction or minimum separation.
export function nextPair(from: Date, site: ObserverLocation) {
  const first = Math.ceil(+from / hour) * hour;
  const half = hour / 2;
  for (let i = 0; i < 40 * 24; i++) {
    const center = new Date(first + i * hour + half);
    if (getHorizontalPosition('sun', center, site).altitude > -8) continue;
    const moon = getHorizontalPosition('moon', center, site);
    if (moon.altitude < 12 || moon.altitude > 74) continue;
    for (const id of planets) {
      const planet = getHorizontalPosition(id, center, site);
      const mid = pairGeometry(moon, planet);
      // Leave enough space between the enlarged discs in the headset.
      if (mid.degrees < 2.5 || mid.degrees > 5 || planet.altitude < 12) continue;
      const start = new Date(+center - half),
        end = new Date(+center + half);
      const edges = [start, end].map((date) => {
        const m = getHorizontalPosition('moon', date, site);
        const p = getHorizontalPosition(id, date, site);
        const { degrees } = pairGeometry(m, p);
        if (
          Math.min(m.altitude, p.altitude) < 12 ||
          Math.max(m.altitude, p.altitude) > 77 ||
          degrees < 2.2 ||
          getHorizontalPosition('sun', date, site).altitude > -8
        )
          return 0;
        return degrees;
      });
      if (!edges[0] || !edges[1] || getMoonIllumination(center) < 0.05) continue;
      const name = id[0].toUpperCase() + id.slice(1);
      const description =
        'Moon and ' +
        name +
        ' at the selected site, ' +
        center.toISOString().slice(0, 16).replace('T', ' ') +
        ' UTC, ' +
        mid.degrees.toFixed(2) +
        '° apart at the midpoint. ' +
        pairStory;
      return { id, name, center, half, description, mid, span: Math.max(mid.degrees, ...edges) };
    }
  }
}
export type MoonPair = NonNullable<ReturnType<typeof nextPair>>;
