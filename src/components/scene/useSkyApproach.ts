import { useThree } from '@react-three/fiber';
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import type CameraControls from 'camera-controls';
import { MathUtils, Vector3 } from 'three';
import type { SkyTrip } from '../../hooks/useSkyTrip';
import { planetChartDirection } from '../../sceneLayout/focusedSpace';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { getPlanetPosition } from '../../utils/planetPositions';
import { LUNAR_ORRERY_RADIUS } from '../../astronomy/lunarOrrery';
import { getPlanetById } from '../../data/planets';
import type { Moon, Planet } from '../../types/celestialBody';

// A match cut between two different projections. The local sky and the
// compressed Orrery agree on the subject, not on distances or directions.
// Transport the eye in target space, never through the Sun at scene origin.
export function useSkyApproach(
  tripRef: SkyTrip | undefined,
  target: Planet | Moon | undefined,
  controls: RefObject<CameraControls | null>,
  reduced: boolean,
  chartRange: number,
  portrait: boolean,
) {
  const { gl, camera } = useThree();
  const planet = target && 'visualRadius' in target ? target : undefined;
  const lunar = target?.id === 'moon';
  // The compressed Earth-Moon gap cannot hold a distant camera. Stay
  // between the globes and interpolate the display size during transit.
  const gap = LUNAR_ORRERY_RADIUS - getPlanetById('earth')!.visualRadius * 1.12;
  const base = lunar ? gap * 0.84 : chartRange;
  // The Moon starts as a finder-sized disc. Keep distant planets
  // separated from it without expanding the local satellite orbit.
  const spacing = lunar ? 8 : 1;
  const far = planet ? Math.min(base * 7.5, Math.max(base * 3.5, planet.visualRadius * 85)) : lunar ? gap : base * 5;
  const departure = useRef(1);
  const route = useRef({
    phase: 'idle' as 'idle' | 'in' | 'out' | 'done',
    elapsed: 0,
    direction: new Vector3(),
    eye: new Vector3(),
    range: 0,
    returnFrom: 1,
    startScale: 1,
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
    if (!tripRef || !journey || !target || journey.id !== target.id) return;
    const control = controls.current;
    if (!journey.started) {
      state.phase = 'in';
      if (!reduced || lunar) guides(reduced ? 1 : 0, lunar ? spacing : far / base);
    }
    state.elapsed = 0;
    const retreat = () => {
      if (state.phase === 'out') {
        // A second Back finishes this trip without taking a second history step.
        state.elapsed = Infinity;
        return true;
      }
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
      state.startScale = camera.userData.lunarScale ?? 1;
      state.phase = 'out';
      state.elapsed = 0;
      c.getPosition(state.direction, false).sub(c.getTarget(state.eye, false));
      state.range = state.direction.length();
      state.direction.normalize();
      return true;
    };
    tripRef.current = { ...journey, retreat };
    return () => {
      if (lunar) {
        delete camera.userData.lunarScale;
        void control?.zoomTo(1, false);
        camera.zoom = 1;
        camera.updateProjectionMatrix();
      }
      departure.current = 1;
      guides(1);
      state.phase = 'idle';
      if (tripRef.current?.retreat === retreat)
        tripRef.current = { id: journey.id, started: tripRef.current.started, fromAbove:journey.fromAbove };
    };
  }, [tripRef, target, controls, reduced, base, far, guides, lunar, camera, spacing]);

  function cancel() {
    const s = route.current;
    if (s.phase !== 'in' && s.phase !== 'out') return false;
    s.phase = 'idle';
    if (lunar) Object.assign(camera.userData, { lunarScale: undefined });
    departure.current = 1;
    guides(1, spacing);
    return true;
  }
  function advance(center: Vector3, dt: number) {
    const s = route.current,
      c = controls.current;
    if (!target || !c || s.phase === 'idle' || !tripRef?.current || tripRef.current.id !== target.id)
      return false;
    if (s.phase === 'done') return true;
    const returning = s.phase === 'out';
    if (!returning && !s.elapsed) {
      const light = s.eye.subVectors(getPlanetPosition('sun') ?? new Vector3(), center);
      tripRef.current = { ...tripRef.current, started: true };
      if (planet) {
        const pole =
          planet.id === 'jupiter' || planet.category.endsWith('giant')
            ? referencePole(planet.id)
            : new Vector3(0, 1, 0);
        s.direction.copy(planetChartDirection(pole, light, portrait));
      } else if (!lunar) {
        // Approach the sunlit side from above the Jovian orbital plane.
        // Even at conjunction the path clears Jupiter and the other moons.
        const pole = referencePole('jupiter');
        s.direction.copy(light).projectOnPlane(pole).normalize().add(pole).normalize();
      } else if ('aspect' in camera) {
        void c.zoomTo(Math.min(0.72, 0.95 * camera.aspect), false);
      }
      s.range = base;
    }
    // Give the horizon time to rise under the selected light. Shorten a
    // reversal near departure so it doesn't linger just above the ground.
    const duration = returning ? MathUtils.lerp(0.7, 2.8, s.returnFrom) : 1.95;
    s.elapsed += Math.min(dt, 0.08);
    const t = reduced ? 1 : MathUtils.smoothstep(s.elapsed, 0, duration);
    const elapsed = s.elapsed / duration;
    departure.current = reduced || (!returning && tripRef.current.fromAbove)
      ? 1
      : MathUtils.clamp(returning ? Math.min(1, (1 - elapsed) / 0.82) * s.returnFrom : elapsed / 0.69, 0, 1);
    // Geometric interpolation gives a steady change in apparent diameter.

    const range = s.range * Math.pow(far / s.range, returning ? t : 1 - t);
    guides(
      MathUtils.smoothstep(returning ? 1 - t : t, 0.53, 0.96),
      lunar ? spacing : Math.max(1, range / base),
    );
    if (lunar) {
      const earth = getPlanetPosition('earth');
      if (!earth) return false;
      if (!returning) s.direction.subVectors(earth, center).normalize();
      const lunarScale = returning ? s.startScale * Math.pow(0.1 / s.startScale, t) : Math.pow(0.1, 1 - t);
      Object.assign(camera.userData, { lunarScale });
    }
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
