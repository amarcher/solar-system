import { useEffect, useState } from 'react';

// Some phones support handheld AR. The room layout needs tracked hands or
// controllers, so offer AR alone only on a known headset. VR needs no UA hint.
export function useHeadsetRoom(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const xr = navigator.xr;
    if (!xr) return;
    let cancelled = false;
    const modes: XRSessionMode[] = ['immersive-vr'];
    if (/OculusBrowser|Quest|VisionOS/i.test(navigator.userAgent)) modes.push('immersive-ar');
    for (const mode of modes) {
      void xr.isSessionSupported(mode).then(
        supported => { if (!cancelled && supported) setAvailable(true); },
        () => { /* The browser may disallow individual session modes. */ },
      );
    }
    return () => { cancelled = true; };
  }, []);
  return available;
}
