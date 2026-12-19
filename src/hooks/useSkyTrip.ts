import type { SkyCamera, SkyFrame } from './useSkyMoments';
import { isSatellite } from '../astronomy/telescope';
import type { SkyBody } from '../astronomy/skyFinder';
import type { ObserverLocation } from '../astronomy/types';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import type { NavigationState } from '../types/celestialBody';
import { navToPath, pathToNav } from '../utils/routes';

export type SkyTrip = React.RefObject<{ id: string; fromAbove?: boolean; started?: boolean; retreat?: () => boolean } | null>;

function journey(target: NavigationState | null) {
  if (target?.level === 'planet') return { id: target.planetId };
  if (target?.level === 'moon' && (target.moonId === 'moon' || isSatellite(target.moonId)))
    return { id: target.moonId };
  return null;
}

// Keep observer coordinates out of browser history and shared URLs.
export function useSkyTrip(
  nav: NavigationState,
  navigate: (target: NavigationState) => void,
  aimTonight: (body?: SkyBody) => void,
  moments: { camera: React.RefObject<SkyCamera>; recall: (frame: SkyFrame) => void },
) {
  const { mode, setMode, setSite, visitingSite, observer } = useAstronomy();
  // Only opaque visit numbers enter browser history. The locations stay
  // in this tab and the home observer is restored after leaving the trip.
  const sites = useRef(new Map<number, ObserverLocation | null>());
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
  const departures = useRef(new Map<number, SkyFrame>());
  const [departure, setDeparture] = useState<number>();
  const restoring = useRef<number | undefined>(undefined);
  const forecasts = useRef(new Map<number, { tonight: Date; dark: boolean; target?: SkyBody }>());
  const openingTonight = useRef<number | null>(null);
  function visitTonight(tonight: Date, dark: boolean, target?: SkyBody) {
    history.replaceState({ ...history.state, globeMode: mode }, '');
    // At the system overview Sky shares the same URL, so useNavigation
    // won't create a destination entry for the Back gesture.
    if (nav.level === 'system') history.pushState({}, '');
    const key = crypto.getRandomValues(new Uint32Array(1))[0] + 1;
    forecasts.current.set(key, { tonight, dark, target });
    openingTonight.current = key;
    setMode('sky', { tonight, dark });
    aimTonight(target);
  }
  const launch = (target: NavigationState, fromAbove=false) => {
    const path = navToPath(target);
    if (mode !== 'sky' || path === location.pathname) return;
    const frame = moments.camera.current.frame;
    const key = crypto.getRandomValues(new Uint32Array(1))[0] + 1;
    if (frame) {
      const previous = history.state?.skyDeparture;
      departures.current.delete(previous);
      sites.current.delete(-previous);
      // A saved sky can temporarily override the observer without a globe pin.
      // The live site can subsequently change independently of the frozen frame.
      sites.current.set(-key, visitingSite ? observer : null);
      departures.current.set(key, frame);
    }
    setDeparture(frame ? key : undefined);
    history.replaceState({ ...history.state, localSky: path, skyDeparture: key }, '');
    pending.current = path;
    setAway(true);
    trip.current = journey(target);
    if(trip.current)trip.current.fromAbove=fromAbove;
    // Carry the sky clock through launch, including its speed. A normal
    // mode switch would restore the earlier fast-forward Orrery.
    setMode('orrery', 'carry');
    navigate(target);
  };

  // useNavigation has created the destination entry by this point.
  useEffect(() => {
    if (openingTonight.current && mode === 'sky') {
      history.replaceState({ ...history.state, tonight: openingTonight.current }, '');
      openingTonight.current = null;
    }
    if (pendingSite.current && mode === 'sky') {
      history.replaceState({ ...history.state, skySite: pendingSite.current }, '');
      pendingSite.current = null;
    }
    // Editing the observer cancels the pin, but this is still a Sky
    // entry. Null follows the home observer. Undefined is an unknown
    // entry (e.g. after reload), which must not restore a visit.
    const key = history.state?.skySite;
    if (mode === 'sky') {
      for (const id of [key, -history.state?.skyDeparture]) {
        if (sites.current.has(id)) sites.current.set(id, visitingSite ? observer : null);
      }
    }
    if (pending.current && pending.current === location.pathname) {
      history.replaceState(
        {
          ...history.state,
          fromLocalSky: pending.current,
          skyRoute: { session, departure, path: pending.current, steps: 1 },
        },
        '',
      );
      pending.current = null;
    }
    if (mode !== 'sky' && !(mode === 'orrery' && history.state?.fromLocalSky === location.pathname))
      setSite(null);
  }, [nav, mode, setSite, session, visitingSite, departure, observer]);

  // Navigation and the observer can both change during popstate. Keep
  // this listener attached until every handler has seen the same entry.
  const restore = useEffectEvent((event: PopStateEvent) => {
    setAway(event.state?.skyRoute?.session === session);
    const destination = event.state?.fromLocalSky ? pathToNav(location.pathname) : null;
    trip.current = journey(destination);
    const key = event.state?.skyRoute?.departure;
    setDeparture(departures.current.has(key) ? key : undefined);
    const restoreKey = restoring.current;
    restoring.current = undefined;
    const frame =
      restoreKey && restoreKey === event.state?.skyDeparture ? departures.current.get(restoreKey) : undefined;
    if (frame && event.state?.localSky) {
      setMode('sky', 'carry');
      moments.recall(frame);
      return;
    }
    const site = sites.current.get(event.state?.skySite ?? -event.state?.skyDeparture);
    if (site !== undefined) setSite(site);
    const forecast = forecasts.current.get(event.state?.tonight);
    // Forward reopens the same forecast. Returning from a planet carries
    // the running sky clock instead of rewinding to the start of the visit.
    if (forecast && site !== null && !event.state?.localSky) {
      setMode('sky', forecast);
      aimTonight(forecast.target);
    } else if (site !== undefined || event.state?.localSky) setMode('sky');
    else if (mode === 'sky' && event.state?.globeMode === 'artistic') setMode('artistic');
    else if (
      event.state?.fromLocalSky ||
      (mode === 'sky' && (location.pathname !== '/' || event.state?.globeMode === 'orrery'))
    )
      setMode('orrery');
  });
  useEffect(() => {
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  const returnToSky = useCallback(() => {
    if (
      mode === 'sky' &&
      (sites.current.has(history.state?.skySite) || forecasts.current.has(history.state?.tonight))
    ) {
      history.back();
      return true;
    }
    if (mode !== 'orrery' || history.state?.fromLocalSky !== location.pathname) return false;
    if (!trip.current?.retreat?.()) history.back();
    return true;
  }, [mode]);

  function returnToObserver(exact = false) {
    const state = history.state;
    const route = state?.skyRoute;
    if (
      route?.session !== session ||
      route.path !== location.pathname ||
      state.fromExplorer ||
      state.fromGallery ||
      state.fromMoonPicker ||
      !Number.isSafeInteger(route.steps) ||
      route.steps < 1 ||
      route.steps >= history.length
    )
      return false;
    if (exact) {
      if (!departure || route.departure !== departure || !departures.current.has(departure)) return false;
      restoring.current = departure;
    } else if (route.steps === 1) return returnToSky();
    history.go(-route.steps);
    return true;
  }

  return {
    launch,
    returnToSky,
    trip,
    visitSite,
    visitTonight,
    restoreLaunch: mode === 'orrery' && away && departure ? () => returnToObserver(true) : undefined,
    returnToObserver: mode === 'orrery' && away ? () => returnToObserver() : undefined,
  };
}
