import { useCallback, useEffect, useRef } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import type { NavigationState } from '../types/celestialBody';
import { navToPath } from '../utils/routes';

// History carries only the body id. Keep the observing site in the live
// astronomy context so returning never puts coordinates in a shared URL.
export function useSkyTrip(nav: NavigationState, navigate: (target: NavigationState) => void) {
  const { mode, setMode, timeRef, setDate } = useAstronomy();
  const pending = useRef<string | null>(null);
  const launch = (target: NavigationState) => {
    const path = navToPath(target);
    if (mode !== 'sky' || path === location.pathname) return;
    history.replaceState({ ...history.state, localSky: path }, '');
    pending.current = path;
    // Carry the sky clock through launch, including its speed. A normal
    // mode switch would restore the earlier fast-forward Orrery.
    setDate(new Date(timeRef.current));
    setMode('orrery');
    navigate(target);
  };

  // useNavigation has created the destination entry by this point.
  useEffect(() => {
    if (pending.current && pending.current === location.pathname) {
      history.replaceState({ ...history.state, fromLocalSky: pending.current }, '');
      pending.current = null;
    }
  }, [nav]);

  useEffect(() => {
    const restore = (event: PopStateEvent) => {
      if (event.state?.localSky) setMode('sky');
      else if (event.state?.fromLocalSky || (mode === 'sky' && location.pathname !== '/')) setMode('orrery');
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [mode, setMode]);

  const returnToSky = useCallback(() => {
    if (mode !== 'orrery' || history.state?.fromLocalSky !== location.pathname) return false;
    history.back();
    return true;
  }, [mode]);

  return { launch, returnToSky };
}
