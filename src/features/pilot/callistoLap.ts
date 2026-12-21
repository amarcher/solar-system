import { getMoonById } from '../../data/moons';
import { cycleSeconds } from './resonance';

// Mean periods rounded to the app catalog's precision. The fourth track
// measures elapsed time, never the wrapped phase of the Laplace trio.
// https://ssd.jpl.nasa.gov/sats/elem/
const fraction = getMoonById('ganymede')!.orbitalPeriod / getMoonById('callisto')!.orbitalPeriod;
export const callistoTurns = (elapsed: number) => (elapsed / cycleSeconds) * fraction;

export function callistoRequest(text: string) {
  const command = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
  if (
    /^(?:add|include|compare|show|show me|bring in) callisto(?: too| to (?:the |this )?(?:count|lap)| with ganymede)?$/.test(
      command,
    )
  )
    return 'show';
  if (/^(?:hide|remove) callisto$/.test(command)) return 'hide';
}

export const callistoBrief =
  ' Callisto is visible on the mint comparison track. The hollow bead marks its illustrative starting point. Drag one of the inner three to change the time. ';

export function callistoReading(elapsed?: number) {
  return (
    (elapsed === undefined
      ? ''
      : 'Callisto has covered about ' +
        Math.round(100 * callistoTurns(elapsed)) +
        '% of an orbit since this count began. ') +
    'Callisto orbits farther out. It takes about 16.7 days to go around Jupiter, so it gets only 43% of the way around in one Ganymede orbit. It is outside the inner three moons’ 4:2:1 resonance.'
  );
}
