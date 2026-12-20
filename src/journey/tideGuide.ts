import { useSyncExternalStore } from 'react';
import type { ResonanceClock } from '../features/pilot/alignment';
import type { TideSource } from '../features/pilot/tideSource';
import { relativeTide } from '../features/pilot/moonReading';
import { gm } from '../features/pilot/moonGravity';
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
): Cue | undefined {
  const onIo = demo === 'europaPull';
  if (!onIo && demo !== 'ioPull') return;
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
      action: 'closeTide',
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

const idle = () => () => {};
export function useTideGuide(demo: Demo | undefined, clock?: ResonanceClock, field?: TideSource) {
  const active = field && (demo === 'europaPull' || demo === 'ioPull') ? clock : undefined;
  const stage = useSyncExternalStore(active?.subscribe ?? idle, () => active?.directTideStage);
  return tideCue(demo, field, stage);
}
