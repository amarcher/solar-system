import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import { note, openedAsApp } from './launch';
import { framePace } from './framePace';

export function useFramePace(name: string, samples?: number) {
  const session = useXR(xr => xr.session);
  const meter = useMemo(() => session && openedAsApp && name ? framePace(name, samples) : undefined,
    [name, samples, session]);
  useEffect(() => {
    if (!meter || !session) return;
    session.addEventListener('visibilitychange', meter.interrupt);
    document.addEventListener('visibilitychange', meter.interrupt);
    return () => {
      session.removeEventListener('visibilitychange', meter.interrupt);
      document.removeEventListener('visibilitychange', meter.interrupt);
    };
  }, [meter, session]);
  useFrame((_, delta) => {
    if (!meter || !session) return;
    const entry = meter.sample(delta, session.visibilityState === 'visible' && !document.hidden, session.frameRate);
    if (entry) note(entry, 'pace');
  });
}
