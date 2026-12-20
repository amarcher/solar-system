import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import type { Moon, NavigationState, Planet } from '../types/celestialBody';
import { useAstronomy } from '../astronomy/useAstronomy';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { getPlanetPosition, setPlanetPosition } from '../utils/planetPositions';
import { MAX_FOCUS_EXPANSION, advanceFocusSpace, createFocusSpace, focusedParent, localSystemExtent, requiredExpansion } from './focusedSpace';
import { FocusedSpaceContext } from './useFocusedSpace';

export function FocusedSpaceProvider({ nav, planets, moonsByPlanet, missionActive, special, children }: {
  nav: NavigationState; planets: Planet[]; moonsByPlanet: Record<string, Moon[]>; missionActive: boolean; special: boolean; children: ReactNode;
}) {
  const { mode } = useAstronomy();
  const reducedMotion = useReducedMotion();
  const frame = useRef(createFocusSpace());
  useLayoutEffect(() => {
    const space = frame.current;
    space.raw.clear(); space.paths.clear(); space.focusId = null;
    space.scale = 1; space.offset.set(0, 0, 0); space.clearance = 0;
  }, [mode]);
  useFrame(({ camera }, delta) => {
    const space = frame.current;
    space.departure = undefined;
    space.background.pullBack(0);
    const id = focusedParent(nav, mode, missionActive);
    const planet = planets.find(p => p.id === id);
    const extent = planet ? localSystemExtent(planet, moonsByPlanet[planet.id] ?? [], mode) : 0;
    const scale = id ? requiredExpansion(id, extent, planets, space.raw, space.paths) : 1;
    // The first Orrery frame after a sky launch is already a close-up.
    // Resolve spacing before drawing so the Sun doesn't sweep past the target.
    const launch = mode === 'orrery' && id ? camera.userData.skyScale ?? 1 : 1;
    // Keep the surrounding system outside the foreground Earth during
    // ascent. Only the heliocentric frame expands, never satellite orbits.
    const spacing = Math.min(MAX_FOCUS_EXPANSION, scale * launch);
    advanceFocusSpace(space, id, spacing, extent, delta, launch > 1 || reducedMotion || mode === 'sky' || missionActive || nav.level === 'mission');
    setPlanetPosition('sun', space.offset.x, space.offset.y, space.offset.z);
    if (camera instanceof PerspectiveCamera) {
      let radius = 40;
      for (const position of space.raw.values()) radius = Math.max(radius, position.length());
      const far = Math.max(600, 2 * (radius * space.scale + space.offset.length()) + 200);
      if (Math.abs(camera.far - far) > 0.5) { camera.far = far; camera.updateProjectionMatrix(); }
    }
  }, -3.5);
  const forward = useRef(new Vector3());
  // Read the camera after controls and PlanetPullback. The Moon lab and
  // surface visits have their own optics and presentation scales.
  useFrame(({ camera }) => {
    const space = frame.current;
    const family = special ? null : focusedParent(nav, mode, missionActive);
    const projection = camera.projectionMatrix.elements;
    const bg = space.background;
    bg.begin(family ? bg.reveal : 1, camera.position, family ? camera.getWorldDirection(forward.current) : null,
      Math.max(projection[0], projection[5]));
    if (!family || bg.reveal === 1) return;
    bg.place('sun', space.offset, 2);
    for (const planet of planets) {
      if (planet.id === family || planet.id === space.departure) continue;
      const center = getPlanetPosition(planet.id);
      if (center) bg.place(planet.id, center, planet.visualRadius);
    }
  }, -0.4);
  // The context exposes one stable imperative frame store, never React render state.
  // eslint-disable-next-line react-hooks/refs
  return <FocusedSpaceContext.Provider value={frame.current}>{children}</FocusedSpaceContext.Provider>;
}
