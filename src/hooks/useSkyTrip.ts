import type { ObserverLocation } from '../astronomy/types';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import type { NavigationState } from '../types/celestialBody';
import { navToPath, pathToNav } from '../utils/routes';

export type SkyTrip = React.RefObject<{ id: string; started?: boolean; retreat?: () => boolean } | null>;

function journey(target: NavigationState | null) {
  if (target?.level === 'planet') return { id: target.planetId };
  if (target?.level === 'moon' && target.moonId === 'moon') return { id: target.moonId };
  return null;
}

// Keep observer coordinates out of browser history and shared URLs.
export function useSkyTrip(nav: NavigationState, navigate: (target: NavigationState) => void) {
  const { mode, setMode, setSite, visitingSite } = useAstronomy();
  // Only opaque visit numbers enter browser history. The locations stay
  // in this tab and the home observer is restored after leaving the trip.
  const sites = useRef(new Map<number, ObserverLocation>());
  const pendingSite = useRef<number | null>(null);
  function visitSite(site: ObserverLocation) {
    history.replaceState({ ...history.state, globeMode: mode }, '');
    // A reload discards the table. Avoid reusing a key held by an older
    // entry if the visitor marks a different place after reloading.
    const key = crypto.getRandomValues(new Uint32Array(1))[0] + 1;
    sites.current.set(key, site);
    pendingSite.current = key;
    setSite(site);
  }

  // Never walk an old history chain after the observer table is lost on reload.
  const [session] = useState(() => crypto.getRandomValues(new Uint32Array(1))[0]);
  const [away, setAway] = useState(false);
  if (away && (nav.level === 'system' || nav.level === 'mission')) setAway(false);
  const trip: SkyTrip = useRef(null);
  const pending = useRef<string | null>(null);
  const launch = (target: NavigationState) => {
    const path = navToPath(target);
    if (mode !== 'sky' || path === location.pathname) return;
    const origin = { ...history.state, localSky: path };
    // Choosing geolocation or editing the observer cancels the pin.
    if (!visitingSite) delete origin.skySite;
    history.replaceState(origin, '');
    pending.current = path;
    setAway(true);
    trip.current = journey(target);
    // Carry the sky clock through launch, including its speed. A normal
    // mode switch would restore the earlier fast-forward Orrery.
    setMode('orrery', 'carry');
    navigate(target);
  };

  // useNavigation has created the destination entry by this point.
  useEffect(() => {
    if (pendingSite.current && mode === 'sky') {
      history.replaceState({ ...history.state, skySite: pendingSite.current }, '');
      pendingSite.current = null;
    }
    if (pending.current && pending.current === location.pathname) {
      history.replaceState({
        ...history.state, fromLocalSky: pending.current,
        skyRoute: { session, path: pending.current, steps: 1 },
      }, '');
      pending.current = null;
    }
    if (mode !== 'sky' && !(mode === 'orrery' && history.state?.fromLocalSky === location.pathname))
      setSite(null);
  }, [nav, mode, setSite, session]);

  // Navigation and the observer can both change during popstate. Keep
  // this listener attached until every handler has seen the same entry.
  const restore = useEffectEvent((event: PopStateEvent) => {
    setAway(event.state?.skyRoute?.session === session);
    const destination = event.state?.fromLocalSky ? pathToNav(location.pathname) : null;
    trip.current = journey(destination);
    const site = sites.current.get(event.state?.skySite);
    if (site) setSite(site);
    if (site || event.state?.localSky) setMode('sky');
    else if (mode === 'sky' && event.state?.globeMode === 'artistic') setMode('artistic');
    else if (event.state?.fromLocalSky || (mode === 'sky' && location.pathname !== '/')) setMode('orrery');
  });
  useEffect(() => {
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  const returnToSky = useCallback(() => {
    if (mode === 'sky' && visitingSite && history.state?.skySite) {
      history.back();
      return true;
    }
    if (mode !== 'orrery' || history.state?.fromLocalSky !== location.pathname) return false;
    if (!trip.current?.retreat?.()) history.back();
    return true;
  }, [mode, visitingSite]);

  function returnToObserver() {
    const state = history.state;
    const route = state?.skyRoute;
    if (route?.session !== session || route.path !== location.pathname || state.fromExplorer ||
        state.fromGallery || state.fromMoonPicker || !Number.isSafeInteger(route.steps) ||
        route.steps < 1 || route.steps >= history.length) return false;
    if (route.steps === 1) return returnToSky();
    history.go(-route.steps);
    return true;
  }

  return { launch, returnToSky, trip, visitSite,
    returnToObserver: mode === 'orrery' && away ? returnToObserver : undefined };
}
