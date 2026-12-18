import { useMemo } from 'react';
import { OrbitStroke } from './OrbitStroke';
import { orbitRibbon } from './orbitRibbon';

// The ordinary room orbits are fixed in their own planes. Resonance and
// transit scenes have moving guide geometry and supply their own cues.
export function HeadsetTrack({ id, points }: { id: string; points: Float32Array }) {
  const shape = useMemo(() => orbitRibbon(points), [points]);
  return <OrbitStroke name={'pointed-orbit-' + id} shape={shape} stereo />;
}
