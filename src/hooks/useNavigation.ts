import { useState, useCallback, useEffect, useRef } from 'react';
import type { NavigationState } from '../types/celestialBody';
import { trackPlanetView, trackMoonView, trackSunView, trackExplorationMilestone } from '../utils/analytics';
import { navToPath, navToTitle, pathToLandingIntent, pathToNav, quasiMoonPath } from '../utils/routes';

/**
 * Read the initial nav state from the URL. Falls back to system view on
 * the server (no `window`) or on unknown paths.
 */
function initialNavFromUrl(): NavigationState {
  if (typeof window === 'undefined') return { level: 'system' };
  const nav = pathToNav(window.location.pathname);
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (nav.level === 'planet' && nav.planetId === 'earth' && (shot === 'night' || shot === 'day'))
    return { ...nav, earthView: shot };
  return nav;
}

export function useNavigation(companionView: 'earth' | 'sun' | null = null) {
  const [nav, setNav] = useState<NavigationState>(initialNavFromUrl);

  // True until we've processed the first nav → URL sync. Lets us
  // `replaceState` on the initial load (to normalize aliases like
  // /artemis → /missions/artemis-2 without adding a history entry).
  const isFirstSync = useRef(true);
  // Set when the nav change originated from a popstate event, so we
  // don't push/replace URL state in response to our own popstate handler.
  const skipNextUrlSync = useRef(false);

  // Sync URL + document title whenever nav state changes
  useEffect(() => {
    const companionOverview = nav.level === 'system' && companionView;
    document.title = companionOverview ? 'Kamoʻoalewa — Space Explorer' : navToTitle(nav);

    if (skipNextUrlSync.current) {
      skipNextUrlSync.current = false;
      isFirstSync.current = false;
      return;
    }

    const targetPath = companionOverview ? quasiMoonPath(companionOverview) : navToPath(nav);
    const currentPath = window.location.pathname;
    const fromCompanion = pathToLandingIntent(currentPath)?.kind === 'quasiMoon';
    const initializingCompanion = isFirstSync.current && fromCompanion && !companionView;
    if (currentPath !== targetPath && !initializingCompanion) {
      const replace = isFirstSync.current || (fromCompanion && nav.level === 'system');
      const state = companionView ? { companionView } : {};
      if (replace) window.history.replaceState(state, '', targetPath);
      else {
        // Count only consecutive world visits. Overlays manage their own history.
        const previous = history.state;
        const route = previous?.skyRoute;
        const onward = route?.path === currentPath && !previous.fromExplorer && !previous.fromGallery &&
          !previous.fromMoonPicker && (nav.level === 'planet' || nav.level === 'moon' || nav.level === 'sun');
        window.history.pushState(onward
          ? { skyRoute: { ...route, path: targetPath, steps: route.steps + 1 } }
          : state, '', targetPath);
      }
    }
    if (nav.level === 'planet' && nav.planetId === 'earth' && nav.earthView) {
      const url = new URL(window.location.href);
      if (url.searchParams.get('shot') !== nav.earthView) {
        url.searchParams.set('shot', nav.earthView);
        window.history.replaceState(window.history.state, '', url);
      }
    }
    isFirstSync.current = false;
  }, [nav, companionView]);

  // Listen for browser back/forward
  useEffect(() => {
    const handler = () => {
      skipNextUrlSync.current = true;
      setNav(initialNavFromUrl());
    };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);

  const goToSystem = useCallback(() => {
    setNav({ level: 'system' });
  }, []);

  const goToSun = useCallback(() => {
    setNav({ level: 'sun' });
    trackSunView();
  }, []);

  const goToPlanet = useCallback((planetId: string, earthView?: 'night' | 'day') => {
    setNav({ level: 'planet', planetId, earthView });
    trackPlanetView(planetId);
    trackExplorationMilestone(planetId);
  }, []);

  const goToMoon = useCallback((planetId: string, moonId: string, initialSpectrum?: 'infrared' | 'haze') => {
    setNav({ level: 'moon', planetId, moonId, initialSpectrum });
    trackMoonView(planetId, moonId);
  }, []);

  const goToMission = useCallback((missionId: string) => {
    setNav({ level: 'mission', missionId });
  }, []);

  const goBack = useCallback(() => {
    setNav((prev) => {
      switch (prev.level) {
        case 'moon':
          return { level: 'planet', planetId: prev.planetId };
        case 'planet':
        case 'sun':
        case 'mission':
          return { level: 'system' };
        default:
          return prev;
      }
    });
  }, []);

  return { nav, goToSystem, goToSun, goToPlanet, goToMoon, goToMission, goBack };
}
