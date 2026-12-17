import { useThree } from '@react-three/fiber';
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import type CameraControls from 'camera-controls';
import { MathUtils, Vector3 } from 'three';
import type { SkyTrip } from '../../hooks/useSkyTrip';
import { planetChartDirection } from '../../sceneLayout/focusedSpace';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { getPlanetPosition } from '../../utils/planetPositions';
import type { Planet } from '../../types/celestialBody';

// A match cut between two different projections. The local sky and the
// compressed Orrery agree on the subject, not on distances or directions.
// Transport the eye in target space, never through the Sun at scene origin.
export function useSkyApproach(
  tripRef: SkyTrip | undefined,
  planet: Planet | undefined,
  controls: RefObject<CameraControls | null>,
  reduced: boolean,
  base: number,
  portrait: boolean,
) {
  const { gl, camera } = useThree();
  const far = planet ? Math.min(base * 7.5, Math.max(base * 3.5, planet.visualRadius * 85)) : base;
  const departure = useRef(1);
  const route = useRef({
    phase: 'idle' as 'idle' | 'in' | 'out' | 'done',
    elapsed: 0,
    direction: new Vector3(),
    eye: new Vector3(),
    range: 0,
    returnFrom: 1,
  });
  // The chart becomes legible only after its moons have separated.
  const guides = useCallback(
    (amount: number, scale = 1) => {
      Object.assign(camera.userData, { skyGuides: amount, skyScale: scale });
      gl.domElement
        .closest<HTMLElement>('[data-solar-canvas]')
        ?.style.setProperty('--sky-guides', String(amount));
    },
    [camera, gl],
  );
  useLayoutEffect(() => {
    const state = route.current;
    const journey = tripRef?.current;
    state.phase = 'idle';
    if (!tripRef || !journey || !planet || journey.id !== planet.id) return;
    if (!journey.started) {
      state.phase = 'in';
      if (!reduced) guides(0, far / base);
    }
    state.elapsed = 0;
    const retreat = () => {
      if (state.phase === 'out') return true;
      const c = controls.current;
      if (
        !c ||
        !state.elapsed ||
        reduced ||
        state.phase === 'done' ||
        (state.phase === 'idle' && c.distance > base * 1.05)
      )
        return false;
      state.returnFrom = departure.current;
      state.phase = 'out';
      state.elapsed = 0;
      c.getPosition(state.direction, false).sub(c.getTarget(state.eye, false));
      state.range = state.direction.length();
      state.direction.normalize();
      return true;
    };
    tripRef.current = { ...journey, retreat };
    return () => {
      departure.current = 1;
      guides(1);
      state.phase = 'idle';
      if (tripRef.current?.retreat === retreat)
        tripRef.current = { id: journey.id, started: tripRef.current.started };
    };
  }, [tripRef, planet, controls, reduced, base, far, guides]);

  function cancel() {
    const s = route.current;
    if (s.phase !== 'in' && s.phase !== 'out') return false;
    s.phase = 'idle';
    departure.current = 1;
    guides(1);
    return true;
  }
  function advance(center: Vector3, dt: number) {
    const s = route.current,
      c = controls.current;
    if (!planet || !c || s.phase === 'idle' || !tripRef?.current || tripRef.current.id !== planet.id)
      return false;
    if (s.phase === 'done') return true;
    const returning = s.phase === 'out';
    if (!returning && !s.elapsed) {
      const light = s.eye.subVectors(getPlanetPosition('sun') ?? new Vector3(), center);
      tripRef.current = { ...tripRef.current, started: true };
      // The satellite catalogue has no pole for moonless worlds.
      const pole =
        planet.id === 'jupiter' || planet.category.endsWith('giant')
          ? referencePole(planet.id)
          : new Vector3(0, 1, 0);
      s.direction.copy(planetChartDirection(pole, light, portrait));
      s.range = base;
    }
    const duration = returning ? 1.18 : 1.95;
    s.elapsed += Math.min(dt, 0.08);
    const t = reduced ? 1 : MathUtils.smoothstep(s.elapsed, 0, duration);
    const elapsed = s.elapsed / duration;
    departure.current = reduced
      ? 1
      : MathUtils.clamp(returning ? Math.min(1, (1 - elapsed) / 0.72) * s.returnFrom : elapsed / 0.69, 0, 1);
    // Geometric interpolation gives a steady change in apparent diameter.

    const range = s.range * Math.pow(far / s.range, returning ? t : 1 - t);
    guides(MathUtils.smoothstep(returning ? 1 - t : t, 0.53, 0.96), Math.max(1, range / base));
    s.eye.copy(s.direction).multiplyScalar(range).add(center);
    void c.setLookAt(...s.eye.toArray(), ...center.toArray(), false);
    if (t === 1) {
      s.phase = returning ? 'done' : 'idle';
      if (returning && history.state?.fromLocalSky === location.pathname) history.back();
    }
    return true;
  }
  return { advance, cancel, departure };
}
