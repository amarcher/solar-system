import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Spherical } from 'three';
import type CameraControls from 'camera-controls';
import type { Planet } from '../../types/celestialBody';
import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import { getPlanetPosition } from '../../utils/planetPositions';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { nextOrbitZoom, orbitContextZoom } from '../pilot/model';
import { SolarOrbitGuide } from './SolarOrbitGuide';
import { solarFraming } from './solarFraming';

export function PlanetPullback({
  planet,
  controls,
  approachSet,
  base,
  onWide,
}: {
  planet: Planet;
  approachSet: RefObject<boolean>;
  controls: RefObject<CameraControls | null>;
  base: number;
  onWide?: (wide: boolean) => void;
}) {
  const space = useFocusedSpace();
  const reduced = useReducedMotion();
  const amount = useRef(0);
  const frame = useMemo(() => solarFraming(), []);
  const scratch = useRef({
    angles: new Spherical(),
    end: new Spherical(),
    start: new Spherical(),
    active: false,
    wide: false,
  });
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const c = controls.current,
        state = scratch.current;
      if (
        !c ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,select,[contenteditable=true],[role=slider],[role=radio]'))
      )
        return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const zoom = c.getSpherical(state.end, true).radius / base;
      const next =
        e.key === 'ArrowUp' ? nextOrbitZoom(zoom) : zoom > orbitContextZoom + 0.1 ? orbitContextZoom : 1;
      if (next) void c.dollyTo(base * next, !reduced);
    }
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
    };
  }, [base, controls, reduced]);
  useEffect(() => () => onWide?.(false), [onWide]);
  // CameraControls keeps the visitor's drag and dolly. Apply the solar
  // framing after its update without feeding the offset back into the zoom.
  useFrame(({ camera, size }) => {
    const state = scratch.current,
      c = controls.current,
      center = getPlanetPosition(planet.id),
      sun = getPlanetPosition('sun');
    // Until CameraRig sets the planet destination the controls still point
    // at the system overview. Treating that radius as a manual pullback
    // unmounts the planet panel and closes any newly opened scene picker.
    if (!approachSet.current || !c || !center || !sun) return;
    const angles = c.getSpherical(state.angles, false);
    const requested = c.getSpherical(state.end, true).radius / base;
    const zoom = angles.radius / base;
    // Ignore the initial flight in from the system camera.
    if (!state.active && requested > 1.05) {
      state.active = true;
      state.start.copy(angles);
    }
    if (zoom <= 1.05 && requested <= 1.05) state.active = false;
    amount.current = state.active
      ? frame(
          camera,
          center,
          sun,
          size.width / size.height,
          zoom,
          angles.radius,
          angles.theta - state.start.theta,
          state.start.phi - angles.phi,
          space.paths.get(planet.id),
          space.scale,
        )
      : 0;
    space.background.pullBack(amount.current);
    const wide = amount.current > 0.08;
    if (wide !== state.wide) {
      state.wide = wide;
      onWide?.(wide);
    }
  }, -0.6);
  return <SolarOrbitGuide planet={planet} amount={amount} />;
}
