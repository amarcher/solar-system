import { photographic } from './kraken';

export const fogSource = 'https://web.gps.caltech.edu/~mbrown/papers/ps/titanfog.pdf';
export const hazeSource = 'https://science.nasa.gov/saturn/moons/titan/facts/';
export const mistBrief = photographic
  ? ' Offer “lift the mist” for a temporary comparison. The mist over this northern sea is imagined.'
  : '';

// This is a viewing aid. Use wall time so it also works on a paused frame.
// The wave clock identifies this particular flight, including in stereo.
type Clock = { value: number };
const comparisons = new WeakMap<Clock, { start: number; instant: boolean }>();

export function mistAmount(clock?: Clock, now = performance.now()) {
  const comparison = clock && comparisons.get(clock);
  if (!comparison) return 1;
  const age = now - comparison.start;
  if (age >= 8000) {
    comparisons.delete(clock);
    return 1;
  }
  if (comparison.instant) return 0;
  const t = Math.min(1, Math.max(0, Math.min(age, 8000 - age) / 900));
  return 1 - t * t * (3 - 2 * t);
}

export function compareMist(text: string, clock: Clock, instant: boolean) {
  if (!photographic) return;
  const q = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '');
  if (
    !/^(?:(?:can|could|would) (?:you|we) )?(?:please )?(?:lift|remove|clear(?: away)?|hide|show (?:me|us) (?:this |the view )?without|see (?:this |it )?without) (?:the |that |this )?(?:drifting |low )?(?:fog|mist)$/.test(
      q,
    )
  )
    return;
  comparisons.set(clock, { start: performance.now(), instant });
  return 'Stay here. Lifting the simulated low mist for eight seconds. Watch the distant headlands and their reflections. Titan’s orange haze stays. The mist returns automatically.';
}
