import { useEffect, useMemo } from 'react';
import type { IcePatch } from './entryIce';
import { getMoonById } from '../../data/moons';
import { moonVisualRadius } from '../../utils/moonFraming';
import { prepareTerrain } from '../prepareTerrain';

// Prepare only the four tiles meeting at the usual Europa landing point.
// The stream never waits for this worker, including on a direct link.
export function useEntryIce(session?: XRSession | boolean | null, prepare = true) {
  const patches = useMemo(() => (session ? new Map<number, IcePatch>() : null), [session]);
  useEffect(() => {
    if (!patches || !prepare || patches.size) return;
    return prepareTerrain<IcePatch[]>(
      import('./entryIce.worker?worker&inline'),
      'europa-ice',
      moonVisualRadius(getMoonById('europa')!.diameter),
      (data) => {
        for (const patch of data) patches.set(patch.key, patch);
        performance.mark('europa-ice-ready');
      },
    );
  }, [patches, prepare]);
  return patches;
}
