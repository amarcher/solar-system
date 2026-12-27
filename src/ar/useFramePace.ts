import { useEffect, useMemo, useRef } from 'react';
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
  const first = useRef<XRSession | null>(null);
  useFrame((_, delta, frame) => {
    // React can already have the session while the canvas still runs on
    // window RAF. Don't charge the wait for XR's first callback to the GPU.
    if (!meter || !session || frame?.session !== session) return;
    const visible = session.visibilityState === 'visible' && !document.hidden;
    if (visible && name === 'Launch' && first.current !== session) {
      first.current = session;
      note('first visible XR callback');
    }
    const entry = meter.sample(delta, visible, session.frameRate);
    if (entry) note(entry, 'pace');
  });
}
