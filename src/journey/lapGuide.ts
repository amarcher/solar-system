import { useSyncExternalStore } from 'react';
import type { ResonanceClock } from '../features/pilot/alignment';
import type { Demo } from './routes';

type Stage = ReturnType<ResonanceClock['lapStage']>;
type Cue = { action: Demo; line?: string };

export function lapGuide(
  demo: Demo | undefined,
  stage: Stage,
  lighting: boolean,
  circular: boolean,
): Cue | undefined {
  if (!stage || (demo !== 'count' && demo !== 'stretch')) return;
  if (stage === 'scrubbing')
    return { action: demo, line: 'Trace backward or forward. The dots follow the moons as you move.' };
  if (demo === 'stretch') {
    if (!lighting) return;
    const action = 'replayStretch';
    if (circular)
      return {
        action,
        line: 'On circles each moon stays the same distance from Jupiter. Watch the steady glow. A bulge remains even when its size stops changing.',
      };
    if (stage === 'complete')
      return {
        action,
        line: 'Four turns for Io, two for Europa, one for Ganymede. Repeated bending heats Io inside and powers its volcanoes. Try circular orbits. What happens to the pulses?',
      };
    return {
      action,
      line:
        stage === 'second'
          ? 'Follow one brightening track. Watch its moon widen against the dashed circle. The glow marks the timing of the stretch.'
          : 'Each track lights as its moon widens. We exaggerated the bulges. Which moon pulses fastest?',
    };
  }
  if (stage === 'complete')
    return {
      action: 'meeting',
      line: 'Four laps for Io, two for Europa, one for Ganymede. Io lined up with Europa twice. Europa lined up with Ganymede once. Revisit the first Io and Europa alignment.',
    };
  const action = 'replayCount';
  if (stage === 'io-europa' || stage === 'europa-ganymede') {
    const pair = stage === 'io-europa' ? 'Io and Europa' : 'Europa and Ganymede';
    return {
      action,
      line:
        pair +
        ' line up on the same side of Jupiter. Their repeated tugs help keep the real orbits slightly oval. That keeps Jupiter’s tides changing.',
    };
  }
  return {
    action,
    line:
      stage === 'second'
        ? 'Ganymede has covered at least half a lap. Europa has already circled Jupiter once. How many dots will Io fill by the end?'
        : 'Each filled dot counts an orbit. A gold diamond marks two neighbors lining up on the same side of Jupiter.',
  };
}
const ignore = () => () => {};
export function useLapGuide(demo: Demo | undefined, clock?: ResonanceClock, circular = false) {
  const source = demo === 'count' || demo === 'stretch' ? clock : undefined;
  const stage = useSyncExternalStore(source?.subscribe ?? ignore, () =>
    demo === 'stretch' && !source?.lightingTracks ? undefined : source?.lapStage(),
  );
  return lapGuide(demo, stage, !!source?.lightingTracks, circular);
}
