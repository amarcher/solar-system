import { getPlanetById } from '../data/planets';

// JPL light time for one AU https://ssd.jpl.nasa.gov/astro_par.html
// Compare representative orbital distances, independent of the scene's
// compressed scale, current viewing angle, or ephemeris date.
const secondsPerAU = 499.004783836;
export const arrivals = ['earth', 'jupiter', 'saturn', 'uranus', 'neptune'].map((id) => {
  const { name, distanceFromSun } = getPlanetById(id)!;
  const seconds = distanceFromSun * secondsPerAU;
  const minutes = Math.round(seconds / 60);
  const label = minutes < 60 ? minutes + 'm' : Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm';
  return { id, name, seconds, label };
});
export const lightDuration = arrivals.at(-1)!.seconds;
export const lightSpeedup = 600;
export const sunlightSource = 'https://ssd.jpl.nasa.gov/astro_par.html';
export const sunlightCue =
  'One flash spreads from the Sun to Earth, Jupiter, Saturn, Uranus and Neptune. We use average distances and enlarge the planets. Select one to visit it.';
export const solarLine = (reduced: boolean) =>
  sunlightCue + (reduced ? ' All arrivals are shown together.' : ' Each second stands for ten minutes.');

export class Sunlight {
  seconds = 0;
  private last?: number;
  readonly scene: string;
  readonly reduced: boolean;
  constructor(scene: string, reduced: boolean) {
    this.scene = scene;
    this.reduced = reduced;
    if (reduced) this.seconds = lightDuration;
  }
  advance(now: number, hidden = false) {
    if (!hidden && this.last !== undefined) {
      const delta = Math.max(0, Math.min(100, now - this.last));
      this.seconds = Math.min(lightDuration, this.seconds + (delta * lightSpeedup) / 1000);
    }
    this.last = hidden ? undefined : now;
    return this.seconds / lightDuration;
  }
  report() {
    const passed = arrivals.filter((a) => this.seconds >= a.seconds);
    const next = arrivals[passed.length];
    if (!next)
      return 'The light has reached all five orbital distances, including Neptune at about four hours and ten minutes.';
    const last = passed.at(-1);
    return (
      (last ? 'The flash has passed ' + last.name + '’s orbit. ' : 'The flash is inside Earth’s orbit. ') +
      next.name +
      ' is next. These are average distances.'
    );
  }
}

export function sunlightRequest(message: string) {
  const q = message
    .toLowerCase()
    .replace(/[.!?]/g, '')
    .trim()
    .replace(/^(?:stella,? )?(?:please |can (?:you|we) |could (?:you|we) )?/, '');
  if (
    /^(?:send|show|show me|follow|replay|watch) (?:a |the )?(?:(?:solar |sunlight |light )?flash(?: of light)?(?: from the sun)?|light from the sun|sunlight travel)$/.test(
      q,
    )
  )
    return 'play';
  const go =
    /^(?:visit|go to|take me to|jump to) (earth|jupiter|saturn|uranus|neptune)(?: on (?:the )?(?:map|journey))?$/.exec(
      q,
    );
  if (go) return arrivals.find((a) => a.id === go[1]);
  if (/^(?:stop|hide|close) (?:the )?(?:light |solar )?flash$/.test(q)) return 'hide';
  if (
    /^(?:where is the (?:light|flash)(?: now)?|which (?:worlds|planets) has (?:the light|it|the flash) reached)$/.test(
      q,
    )
  )
    return 'read';
}
