import { useEffect, useMemo } from 'react';
import type { Sea } from './dive';
import type { OceanData } from './prepare';
import { prepareTerrain } from '../prepareTerrain';

// Preparing underwater terrain is speculative. A cold dive can always build
// locally. Never replace a mesh under a visitor when a late worker completes.
export function useOceanPreparation(nearby?: string, diving?: Sea) {
  const body = diving ?? nearby;
  const sea = body === 'europa' || body === 'enceladus' ? body : undefined;
  const cache = useMemo(() => (sea ? new Map<Sea, OceanData>() : undefined), [sea]);
  useEffect(() => {
    if (!sea || !cache || diving || cache.has(sea)) return;
    return prepareTerrain<OceanData>(import('./ocean.worker?worker&inline'), 'ocean-floor', sea, (data) => {
      if (data.body === sea) {
        cache.set(sea, data);
        performance.mark('ocean-floor-ready');
      }
    });
  }, [cache, sea, diving]);
  return cache;
}
