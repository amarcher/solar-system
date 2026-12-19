import { useEffect, useMemo } from 'react';
import type { IcePatch } from '../features/pilot/entryIce';
import { getMoonById } from '../data/moons';
import { moonVisualRadius } from '../utils/moonFraming';
import IceWorker from './entryIce.worker?worker&inline';

// Prepare only the four tiles meeting at the usual Europa landing point.
// The stream never waits for this worker, including on a direct link.
export function useEntryIce(session?: XRSession | null) {
  const patches = useMemo(() => new Map<number, IcePatch>(), []);
  useEffect(() => {
    if (!session) return;
    let worker: Worker;
    try {
      worker = new IceWorker({ name: 'europa-ice' });
    } catch {
      return;
    }
    worker.onmessage = ({ data }: MessageEvent<IcePatch[]>) => {
      for (const patch of data) patches.set(patch.key, patch);
      performance.mark('europa-ice-ready');
      worker.terminate();
    };
    worker.onerror = e => {
      e.preventDefault();
      worker.terminate();
    };
    worker.postMessage(moonVisualRadius(getMoonById('europa')!.diameter));
    return () => {
      worker.onmessage = null;
      worker.terminate();
      patches.clear();
    };
  }, [session, patches]);
  return patches;
}
