import { useSyncExternalStore } from 'react';
import type { ResonanceClock } from '../features/pilot/alignment';
import type { TideSource } from '../features/pilot/tideSource';
import { relativeTide } from '../features/pilot/moonReading';
import { gm } from '../features/pilot/moonGravity';
import { holdFlex } from '../features/pilot/flexMap';
import type { Demo } from './routes';

const orbits = 'https://ssd.jpl.nasa.gov/sats/elem/';
const masses = 'https://ssd.jpl.nasa.gov/sats/phys_par/';
const range = Math.round(1 / relativeTide('io', 'europa', Math.PI));
const reverse = (gm.io / gm.europa).toFixed(2);
type Cue = { action?: Demo; line: string; source?: string };

export function tideCue(
  demo: Demo | undefined,
  field?: TideSource,
  stage?: ResonanceClock['directTideStage'],
  { insideIo, circular, driven }: { insideIo?: boolean; circular?: boolean; driven?: boolean | 'half' } = {},
): Cue | undefined {
  const onIo = demo === 'europaPull';
  if (!onIo && demo !== 'ioPull') return;
  if (insideIo && onIo) {
    const source = 'https://science.nasa.gov/jupiter/jupiter-moons/io/facts/';
    if (circular)
      return {
        source,
        line: 'All three orbits are circular. Jupiter still raises a bulge. Restore eccentric orbits to compare the effect of the other moons.',
      };
    if (driven === 'half')
      return { action: 'ovalIo', source, line: 'At half eccentricity, just one of four arcs is gold. This model gives a quarter of the original heating from eccentricity.' };
    if (driven)
      return {
        source,
        action: 'returnPull',
        line: 'Jupiter supplies the main squeeze. Europa and Ganymede help keep it changing. Repeated bending heats Io from inside. The gold traces bending. It doesn’t measure temperature.',
      };
    return driven === false
      ? {
          action: 'ovalIo',
          source,
          line: 'Without the repeated tugs, Io’s orbit gradually rounds out. The round orbit shows the end of that slow change. Jupiter still raises a bulge. Less bending dims the gold seams. The rock can still be hot.',
        }
      : {
          action: 'roundIo',
          source,
          line: 'Europa and Ganymede help keep Io’s orbit oval. As Io moves nearer to Jupiter and farther away, its rock bends. Gold shows how fast the shape changes. What if those repeated tugs stopped?',
        };
  }
  if (field?.source !== (onIo ? 'europa' : 'io') || field.target !== (onIo ? 'io' : 'europa')) return;
  if (stage === 'approaching')
    return {
      action: 'finishTide',
      line: 'Watch the teal arrows.',
    };
  if (stage === 'strongest')
    return {
      action: 'distantTide',
      source: orbits,
      line: 'Both moons are on the same side of Jupiter. At their closest in this model, the teal arrows are brightest. What happens when Jupiter comes between them?',
    };
  if (stage === 'weakest')
    return {
      action: onIo && !circular ? 'ioPeak' : 'closeTide',
      source: orbits,
      line:
        'Jupiter is between the moons. In our model the direct tide between these moons is about ' +
        range +
        ' times stronger at closest approach than here. We compress the arrow lengths.',
    };
  return onIo
    ? {
        action: 'closeTide',
        line: 'Europa pulls less on Io’s far side than on its center. That makes the far arrow point away. The teal arrows magnify Europa’s tiny tide. Jupiter drives the big bulge.',
      }
    : {
        action: 'closeTide',
        source: masses,
        line:
          'Io is more massive. At the same distance, gravity from Io changes about ' +
          reverse +
          ' times as much per kilometer as gravity from Europa. We scale each set of arrows separately.',
      };
}

// Compare the two limiting cases at the same orbital phase. The free
// exploration controls still evolve the forcing gradually as time runs.
export function compareIo(clock: ResonanceClock, driven: boolean) {
  clock.setForcing(driven, driven ? 1 : 0);
  return driven
    ? 'Restored the illustrated oval orbit. Gold marks changing shape. It doesn’t measure temperature.'
    : 'Skipped to the round-orbit limit without repeated tugs. The rock has not instantly cooled.';
}

export function openPeak(clock: ResonanceClock, open: (prompt: string) => string | undefined) {
  if (clock.scrubbing) return 'Release the moon first.';
  if (clock.counting) return 'Finish the counted lap first.';
  if (!open('Show me inside Io')) return;
  open('Hide tidal arrows');
  return holdFlex(clock, 'next');
}

const idle = () => () => {};
export function useTideGuide(
  demo: Demo | undefined,
  clock?: ResonanceClock,
  field?: TideSource,
  insideIo = false,
  circular = false,
) {
  const active = field && (demo === 'europaPull' || demo === 'ioPull') ? clock : undefined;
  const stage = useSyncExternalStore(active?.subscribe ?? idle, () => active?.directTideStage);
  const experiment = insideIo && demo === 'europaPull' ? clock : undefined;
  const driven = useSyncExternalStore(experiment?.subscribe ?? idle, () => experiment?.ioForcing?.driven);
  return tideCue(demo, field, stage, { insideIo, circular, driven });
}
