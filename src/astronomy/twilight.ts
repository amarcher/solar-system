import { getHorizontalPosition, loadedEngine } from './AstronomyService';
import type { ObserverLocation } from './types';

export const beltStory =
  'The pink Belt of Venus is reddened sunlight scattered back toward you. The blue-gray band beneath it is Earth’s own shadow in the atmosphere. It climbs as the Sun sets and sinks before sunrise. The colors and height are illustrative. Venus itself is unrelated.';
export const noBelt =
  'The Sun does not cross this twilight level here in the next 24 hours. Keep the current time and view.';

export function beltRequest(message: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you) )?(?:please )?/, '');
  if (
    /^(?:what(?:'s| is)|explain|tell me about) (?:the |that |this )?(?:belt of venus|pink (?:band|arch)|blue (?:band|shadow)|twilight arch)$/.test(
      q,
    )
  )
    return 'explain';
  const show =
    /^(?:show(?: me| us)?|find|see|look at|take me to) (?:the )?(?:belt of venus|twilight arch|earth's shadow in the sky)(?: (at dawn|before sunrise|at dusk|after sunset))?$/.exec(
      q,
    );
  if (show) return show[1] === 'before sunrise' || show[1] === 'at dawn' ? 'dawn' : 'dusk';
}

// Choose a representative clear twilight, not a visibility forecast.
// Match the apparent Sun used in the horizon shader, including refraction.
export function nextBelt(date: Date, site: ObserverLocation, phase: 'dawn' | 'dusk' = 'dusk') {
  const A = loadedEngine();
  const observer = new A.Observer(site.latitude, site.longitude, site.elevation);
  return A.SearchAltitude(
    A.Body.Sun,
    observer,
    phase === 'dawn' ? 1 : -1,
    date,
    1,
    -3 + A.InverseRefraction('normal', -3),
  )?.date;
}

export function beltBearing(date: Date, site: ObserverLocation) {
  return (getHorizontalPosition('sun', date, site).azimuth + 180) % 360;
}
