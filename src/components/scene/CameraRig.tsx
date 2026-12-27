import type { Pair } from '../../astronomy/jovianMeetings';
import { EarthDeparture } from './EarthDeparture';
import { useSkyApproach } from './useSkyApproach';
import { systemFraming } from '../../sceneLayout/systemFraming';
import { PlanetPullback } from '../../features/visit/PlanetPullback';
import { orbitContextZoom, wholeOrbitZoom } from '../../features/pilot/model';
import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import {referencePole} from '../../astronomy/moonOrbitShape';
import {orreryMoonOrbitRadius, ringSystem} from '../../astronomy/moonSpacing';
import { focusLayoutShift, planetChartDistance, planetChartDirection } from '../../sceneLayout/focusedSpace';
import { isHomeStop } from '../../journey/home';
import { HomeFlight } from '../../sceneLayout/homeFlight';
import { useRef, useEffect, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import { clearOrbitOccluder } from '../../utils/orbitClearance';
import { chooseFollowView, halfDiagonalFov } from '../../utils/followClearance';
import { planetDisplayExtent } from '../../utils/planetExtent';
import { moonVisualRadius, moonFocusDistance } from '../../utils/moonFraming';
import { CameraControls } from '@react-three/drei';
import type { NavigationState, Planet } from '../../types/celestialBody';
import { getPlanetPosition, getMoonPosition, getSmallBodyPosition } from '../../utils/planetPositions';
import { getMissionPosition } from '../../utils/missionPositions';
import { getMoonById } from '../../data/moons';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { benchmarkMode } from '../../performance/benchmark';
import type CameraControlsImpl from 'camera-controls';

interface CameraRigProps {
  directPlanet?: string;
  framedPlanet?: React.RefObject<string | null>;
  meeting?: Pair;
  locate?: boolean;
  skyTrip?: import('../../hooks/useSkyTrip').SkyTrip;
  onWide?: (wide:boolean)=>void;
  nav: NavigationState;
  planets: Planet[];
  /** When set, camera continuously tracks this mission in orrery mode */
  orreryMissionId?: string;
  /**
   * A selected Rubin find in the system view. 'follow' flies to it and keeps
   * it centered so zoom and rotate work around it; 'orbit' frames its whole
   * path around the Sun (fitRadius, scene units).
   */
  rubinFocus?: { id: string; view: 'follow' | 'orbit'; fitRadius: number; bodyRadius: number } | null;
  /** A slow, drifting whole-system shot for narration (Stella's tour); the visitor can take over by dragging. */
  cinematicShot?: CinematicShot | null;
}

/**
 * scan: low across the planets toward the stars, sweeping like a survey
 * telescope. reveal: rise to a high, wide view and circle the whole system.
 */
export type CinematicShot = 'scan' | 'reveal';

const CINEMATIC_SHOTS: Record<CinematicShot, { position: [number, number, number]; target: [number, number, number]; drift: number }> = {
  scan: { position: [4, 2.4, 17], target: [-1.5, 0.4, 0], drift: 0.06 },
  reveal: { position: [0, 24, 19], target: [0, 0, 0], drift: 0.045 },
};
/** Long, eased flights between shots read as camera moves, not jumps. */
const CINEMATIC_SMOOTH_TIME = 2.2;

/** Follow distance in rock radii: the rock fills a good part of the view, orbit lines still visible. */
const RUBIN_FOLLOW_RADII = 14;

const SYSTEM_TARGET = { x: 0, y: 0, z: 0 };
const TWO_PI = Math.PI * 2;

/** Wrap accumulated orbit rotations so the next flight takes the short way round instead of unwinding every turn. */
function normalizeAzimuth(controls: CameraControlsImpl) {
  controls.azimuthAngle = ((controls.azimuthAngle % TWO_PI) + TWO_PI) % TWO_PI;
}

/**
 * Fly to a pose the short way round. camera-controls eases azimuth as a plain
 * number, so an end angle across the ±180° seam (or turns the visitor has
 * spun up) would otherwise circle the long way while pulling back.
 */
function flyTo(controls: CameraControlsImpl, position: readonly [number, number, number], target: readonly [number, number, number], transition = true) {
  void controls.setLookAt(...position, ...target, transition);
  controls.normalizeRotations();
}

function frameTitan(controls: CameraControlsImpl, moon: Vector3, distance: number, animate: boolean) {
  const sun = getPlanetPosition('sun') ?? new Vector3();
  const light = new Vector3().subVectors(sun, getPlanetPosition('saturn') ?? moon);
  if (!light.lengthSq()) light.set(0, 0, 1);
  const eye = light.normalize().applyAxisAngle(new Vector3(0, 1, 0), .94).multiplyScalar(distance).add(moon);
  flyTo(controls, eye.toArray(), moon.toArray(), animate);
}

// Share the final pose with direct links and reduced-motion navigation.
function planetOffset(planet: Planet, light: Vector3, aspect: number, fov: number,
  orrery: boolean, distance: number, earthView?: 'night' | 'day') {
  if (planet.id === 'earth' && earthView) {
    // Leave a crescent and fit the globe to the shorter edge.
    const span = .68 * Math.min(1, aspect);
    const range = planet.visualRadius / Math.sin(Math.atan(span * Math.tan(fov * Math.PI / 360)));
    return light.normalize().applyAxisAngle(new Vector3(0, 1, 0), earthView === 'night' ? 2.24 : .55)
      .multiplyScalar(range);
  }
  const axis = orrery ? referencePole(planet.id) :
    new Vector3(0, 1, 0).applyAxisAngle(new Vector3(0, 0, 1), planet.axialTilt * Math.PI / 180);
  return planetChartDirection(axis, light, aspect < 1).multiplyScalar(distance);
}

export function CameraRig({ directPlanet, framedPlanet, locate, meeting, skyTrip, onWide, nav, planets, orreryMissionId, rubinFocus = null, cinematicShot = null }: CameraRigProps) {
  const space = useFocusedSpace();
  const layoutScratch = useRef({ shift: new Vector3(), target: new Vector3(), end: new Vector3() });
  const controlsRef = useRef<CameraControlsImpl>(null);
  const { mode } = useAstronomy();
  const { size, camera } = useThree();
  const home = systemFraming(mode === 'orrery', size.width / size.height, camera instanceof PerspectiveCamera ? camera.fov : 50);
  const focus = !orreryMissionId && nav.level==='planet' ? planets.find(p=>p.id===nav.planetId) : undefined;
  const skyMoon = skyTrip && nav.level === 'moon' ? getMoonById(nav.moonId) : undefined;
  const destination = focus ?? skyMoon;
  const base = focus ? Math.max(focus.visualRadius*5+2,planetChartDistance(focus,size.width,size.height,mode)) : 1;
  const arrivalRange = skyMoon
    ? moonFocusDistance(moonVisualRadius(skyMoon.diameter, skyMoon.id, mode),
        camera instanceof PerspectiveCamera ? camera.fov : 50, size.width, size.height)
    : base;
  const lastBase = useRef(base);
  const arrival = useRef(directPlanet);
  const initialShot = useRef(new URLSearchParams(location.search).get('shot') === 'solar-orbit' && location.pathname === '/planets/'+focus?.id);
  const pairedShot = useRef<{ pair: Pair; previous: Vector3 } | null>(null);
  const manualView = useRef(false);
  const framedView = useRef<{ navKey: string; mode: string } | null>(null);
  const reducedMotion = useReducedMotion();
  // With reduced motion, camera transitions snap instead of flying.
  const approach = useSkyApproach(skyTrip, destination, controlsRef, reducedMotion, arrivalRange, size.width < size.height);
  const flightSmoothTime = reducedMotion ? 0.05 : 1.0;

  const trackingPlanetId = useRef<string | null>(null);
  // A guide command sets one destination. The next gesture is always free
  // to change it, including while the camera is easing toward the moon.
  const solarTrack = useRef<{ angle: number; elapsed: number } | null>(null);
  const appliedEarthView = useRef<NavigationState | null>(null);
  const appliedSpectrum = useRef<NavigationState | null>(null);
  const trackingMoonId = useRef<string | null>(null);
  const trackingMissionId = useRef<string | null>(null);
  const settled = useRef(false);
  const flyInDone = useRef(false);
  const flyInTime = useRef(0);
  const clearanceScratch = useRef({ position: new Vector3(), target: new Vector3(), endPosition: new Vector3(), endTarget: new Vector3(), corrected: new Vector3(), correctedEnd: new Vector3() });

  // Serialize nav so the effect only fires on actual changes
  const navKey = nav.level === 'moon'
    ? `moon:${nav.planetId}:${nav.moonId}`
    : nav.level === 'planet'
    ? `planet:${nav.planetId}`
    : nav.level === 'mission'
    ? `mission:${nav.missionId}`
    : nav.level;

  const rubinFocusId = nav.level === 'system' ? rubinFocus?.id ?? null : null;
  const rubinView = rubinFocus?.view ?? 'follow';
  const rubinFitRadius = rubinFocus?.fitRadius ?? 0;
  const rubinBodyRadius = rubinFocus?.bodyRadius ?? 0.05;
  const trackingRubinId = useRef<string | null>(null);
  const rubinScratch = useRef({ view: new Vector3(), origin: new Vector3() }).current;
  const wasTrackingRubin = useRef(false);
  const transfer = useRef<HomeFlight | null>(null);
  useLayoutEffect(() => {
    // Read the last settled pose before the navigation effect resets tracking.
    const from = framedPlanet?.current;
    const center = from && getPlanetPosition(from);
    transfer.current = center && from && nav.level === 'planet' && from !== nav.planetId &&
      framedView.current?.navKey === 'planet:' + from && framedView.current.mode === mode &&
      isHomeStop('home-' + from) && isHomeStop('home-' + nav.planetId) &&
      !reducedMotion && !skyTrip && !orreryMissionId
      ? new HomeFlight(from, camera.position.clone().sub(center)) : null;
  }, [nav, camera, framedPlanet, mode, reducedMotion, skyTrip, orreryMissionId]);
  useLayoutEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const firstFrame = !framedView.current;
    // The controls can be constructed before Sky restores the shared camera.
    // Clear their cached lens too, or they reapply it on the first update.
    if (firstFrame) controls.zoomTo(1, false);
    const viewChanged = framedView.current?.navKey !== navKey || framedView.current.mode !== mode;
    framedView.current = { navKey, mode };
    if (!viewChanged && focus && controls.distance > lastBase.current * 1.05) {
      controls.dollyTo(base * controls.distance / lastBase.current,false);
      lastBase.current=base;
      return;
    }
    lastBase.current=base;
    // Refit on rotation until the visitor or a directed shot takes over.
    if (viewChanged) {
      manualView.current = false;
      solarTrack.current = null;
    }
    if (!viewChanged && (nav.level === 'sun' || (nav.level === 'system' &&
      (manualView.current || rubinFocusId || cinematicShot || orreryMissionId)))) return;

    settled.current = false;
    flyInDone.current = false;
    flyInTime.current = 0;

    if (nav.level === 'system') {
      trackingPlanetId.current = null;
      trackingMoonId.current = null;
      trackingMissionId.current = null;
      controls.smoothTime = flightSmoothTime;
      flyTo(controls, [0, home.y, home.z], [0, 0, 0], viewChanged && !firstFrame && !reducedMotion);
      // System view settles immediately (no tracking needed)
      settled.current = true;
    } else if (nav.level === 'sun') {
      trackingPlanetId.current = null;
      trackingMoonId.current = null;
      trackingMissionId.current = null;
      controls.smoothTime = flightSmoothTime;
      flyTo(controls, [0, 2, 6], [0, 0, 0]);
      settled.current = true;
    } else if (nav.level === 'planet') {
      trackingPlanetId.current = nav.planetId;
      trackingMoonId.current = null;
      trackingMissionId.current = null;
      // Fly-in will be triggered in the first useFrame once we have a position
    } else if (nav.level === 'moon') {
      trackingPlanetId.current = nav.planetId;
      trackingMoonId.current = nav.moonId;
      trackingMissionId.current = null;
    } else if (nav.level === 'mission') {
      trackingPlanetId.current = null;
      trackingMoonId.current = null;
      trackingMissionId.current = nav.missionId;
      // Fly-in triggered once mission position is registered
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navKey, mode, size.width, size.height]);

  // Declared after the nav effect so returning to the system view re-applies
  // the Rubin framing instead of the default whole-system shot.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || nav.level !== 'system') return;
    if (rubinFocusId && rubinView === 'follow') {
      trackingRubinId.current = rubinFocusId;
      wasTrackingRubin.current = true;
      flyInDone.current = false;
      flyInTime.current = 0;
      settled.current = false;
      return;
    }
    trackingRubinId.current = null;
    controls.smoothTime = flightSmoothTime;
    // Same as the planet flights: without this, closing or switching views
    // unwinds every orbit the user spun, circling several times before settling.
    normalizeAzimuth(controls);
    if (rubinFocusId) {
      // Whole orbit: center on the Sun and pull back until the path fits.
      const vFov = (camera instanceof PerspectiveCamera ? camera.fov : 50) * Math.PI / 180;
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (size.width / size.height));
      controls.moveTo(SYSTEM_TARGET.x, SYSTEM_TARGET.y, SYSTEM_TARGET.z, true);
      controls.dollyTo(Math.max(controls.distance, rubinFitRadius / Math.sin(Math.min(vFov, hFov) / 2)), true);
      wasTrackingRubin.current = true;
    } else if (wasTrackingRubin.current) {
      // Deselected: hand the view back to the Sun without resetting the angle.
      controls.moveTo(SYSTEM_TARGET.x, SYSTEM_TARGET.y, SYSTEM_TARGET.z, true);
      controls.dollyTo(Math.max(controls.distance, 26), true);
      wasTrackingRubin.current = false;
    }
    settled.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rubinFocusId, rubinView, rubinFitRadius, nav.level]);

  // Declared after the Rubin effect so a shot wins over its deselect framing.
  const activeShot = nav.level === 'system' && !rubinFocusId ? cinematicShot : null;
  const shotDrift = useRef(0);
  useEffect(() => {
    const controls = controlsRef.current;
    shotDrift.current = 0;
    if (!controls || !activeShot) return;
    const shot = CINEMATIC_SHOTS[activeShot];
    controls.smoothTime = reducedMotion ? 0.05 : CINEMATIC_SMOOTH_TIME;
    flyTo(controls, shot.position, shot.target);
    if (reducedMotion) return;
    // Rotating the endpoint (with transition) layers the drift onto the flight.
    shotDrift.current = shot.drift;
    // Once the visitor grabs the camera, the drift stops fighting them.
    const stopDrift = () => { shotDrift.current = 0; };
    controls.addEventListener('controlstart', stopDrift);
    return () => controls.removeEventListener('controlstart', stopDrift);
  }, [activeShot, reducedMotion]);

  const siteDirection = useRef(new Vector3());
  useFrame(({scene}, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (focus?.id !== 'jupiter') pairedShot.current = null;
    if (destination) {
      const center = skyMoon ? getMoonPosition(skyMoon.id) : getPlanetPosition(destination.id);
      if (center && approach.advance(center,delta)) {
        // Keep the pullback guide dormant while the range is scripted.
        flyInDone.current = !!skyMoon || controls.distance <= base * 1.001;
        settled.current = true;
        initialShot.current = false;
        return;
      }
    }
    if (shotDrift.current) void controls.rotate(delta * shotDrift.current, 0, true);
    const flight = transfer.current;
    if (flight && focus && trackingPlanetId.current === focus.id && !locate && !meeting && !manualView.current) {
      const origin = getPlanetPosition(flight.from), destination = getPlanetPosition(focus.id);
      if (origin && destination && camera instanceof PerspectiveCamera && nav.level === 'planet') {
        const sun = getPlanetPosition('sun');
        const angle = Math.atan2((sun?.x ?? 0) - destination.x, (sun?.z ?? 0) - destination.z);
        if (!flight.progress || flight.aspect !== camera.aspect) {
          const light = new Vector3().subVectors(sun ?? new Vector3(), destination);
          if (nav.earthView && focus.id === 'earth') {
            appliedEarthView.current = nav;
            solarTrack.current = { angle, elapsed: 0 };
          }
          flight.aspect = camera.aspect;
          flight.aim(planetOffset(focus, light, camera.aspect, camera.fov, mode === 'orrery', base, nav.earthView));
        }
        const turn = angle - (solarTrack.current?.angle ?? angle);
        const projection = camera.projectionMatrix.elements;
        const halfFov = Math.atan(1 / Math.max(projection[0], projection[5]));
        flight.advance(delta, origin, destination, halfFov, Math.atan2(Math.sin(turn), Math.cos(turn)));
        if (flight.progress < .5) space.departure = flight.from;
        space.background.pullBack(flight.reveal);
        const { eye, target } = flight;
        void controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, false);
        if (flight.progress === 1) {
          transfer.current = null;
          settled.current = flyInDone.current = true;
          controls.smoothTime = .25;
          if (solarTrack.current) solarTrack.current = { angle, elapsed: 2.6 };
        }
        return;
      }
    }
    const focusedRaw = (nav.level === 'planet' || nav.level === 'moon') ? space.raw.get(nav.planetId) : undefined;
    if (focusedRaw && !orreryMissionId) {
      const s = layoutScratch.current;
      focusLayoutShift(space, focusedRaw, s.shift);
      if (s.shift.lengthSq() > 1e-16) {
        controls.getTarget(s.target, false).add(s.shift);
        controls.getTarget(s.end, true).add(s.shift);
        controls.moveTo(s.target.x, s.target.y, s.target.z, false);
        controls.moveTo(s.end.x, s.end.y, s.end.z, true);
        controls.update(0);
      }
    }
    if (benchmarkMode === 'orbit') void controls.rotate(delta * 0.15, 0, false);

    // After fly-in animation settles, reduce smooth time for responsive tracking
    if (!settled.current && flyInDone.current) {
      flyInTime.current += delta;
      if (flyInTime.current > 1.2) {
        settled.current = true;
        controls.smoothTime = 0.25;
      }
    }

    // --- Orrery mission: continuously track the spacecraft ---
    if (orreryMissionId) {
      const missionPos = getMissionPosition(orreryMissionId);
      if (missionPos) {
        if (!flyInDone.current) {
          controls.smoothTime = flightSmoothTime;
          controls.moveTo(missionPos.x, missionPos.y, missionPos.z, true);
          controls.dollyTo(4, true); // Frame Earth-Moon-trajectory system
          flyInDone.current = true;
          flyInTime.current = 0;
        } else {
          // Continuously follow the moving spacecraft
          controls.moveTo(missionPos.x, missionPos.y, missionPos.z, true);
        }
      }
      return; // Skip other tracking
    }

    // --- Track moving bodies ---
    if (trackingMissionId.current) {
      const missionPos = getMissionPosition(trackingMissionId.current);
      if (missionPos && !flyInDone.current) {
        controls.smoothTime = flightSmoothTime;
        controls.moveTo(missionPos.x, missionPos.y, missionPos.z, true);
        controls.dollyTo(0.12, true);
        flyInDone.current = true;
        flyInTime.current = 0;
      }
      // Once parked, do NOT continuously re-center — leave the user free
      // to orbit/pan around the (frozen) spacecraft.
    } else if (trackingMoonId.current) {
      const moonPos = getMoonPosition(trackingMoonId.current);
      const moon = getMoonById(trackingMoonId.current);
      if (moonPos && moon) {
        if (moon.id === 'titan' && nav.level === 'moon' && nav.moonId === moon.id &&
            nav.initialSpectrum && appliedSpectrum.current !== nav) {
          appliedSpectrum.current = nav;
          const radius = moonVisualRadius(moon.diameter, moon.id, mode);
          const fov = camera instanceof PerspectiveCamera ? camera.fov : 50;
          const framing = moonFocusDistance(radius, fov, size.width, size.height);
          const distance = framing / (nav.initialSpectrum === 'infrared' ? 1.85 : 1);
          void controls.zoomTo(1, !reducedMotion);
          if (flyInDone.current) {
            // Preserve the hemisphere the visitor has rotated into view.
            void controls.dollyTo(distance, !reducedMotion);
          } else {
            controls.smoothTime = flightSmoothTime;
            frameTitan(controls, moonPos, distance, !reducedMotion);
            flyInDone.current = true;
            flyInTime.current = 0;
          }
        } else if (!flyInDone.current) {
          const moonRadius = moonVisualRadius(moon.diameter, moon.id, mode);
          const dist = moonFocusDistance(moonRadius, camera instanceof PerspectiveCamera ? camera.fov : 50, size.width, size.height);
          controls.smoothTime = flightSmoothTime;
          if (moon.id === 'titan') {
            frameTitan(controls, moonPos, dist, !reducedMotion);
          } else if (trackingPlanetId.current === 'uranus') {
            // Voyager mapped the southern hemisphere. Move the camera to that
            // side; do not rotate the map or invent the unobserved north.
            flyTo(controls, [moonPos.x, moonPos.y - dist * 0.8, moonPos.z + dist * 0.6],
              [moonPos.x, moonPos.y, moonPos.z], !reducedMotion);
          } else {
            controls.moveTo(moonPos.x, moonPos.y, moonPos.z, !reducedMotion);
            controls.dollyTo(dist, !reducedMotion);
          }
          flyInDone.current = true;
          flyInTime.current = 0;
        } else {
          // At close range, smoothing a moving target can leave the moon
          // outside the frame. Preserve the user's orbit offset while tracking
          // its center exactly once the initial flight has settled.
          controls.moveTo(moonPos.x, moonPos.y, moonPos.z, !settled.current && !reducedMotion);
        }
      }
    } else if (trackingPlanetId.current) {
      const planet = planets.find(p => p.id === trackingPlanetId.current);
      const pos = getPlanetPosition(trackingPlanetId.current);
      if (planet && pos) {
        if (locate && planet.id === 'earth') {
          const pin = scene.getObjectByName('earth-site-pin');
          if (!pin) return;
          // The pin inherits the same axial tilt and spin as the texture.
          // Follow its outward normal across the date line without a full turn.
          const axis = pin.getWorldPosition(siteDirection.current).sub(pos).normalize();
          const yaw = Math.atan2(axis.x, axis.z) - controls.azimuthAngle;
          const pitch = Math.acos(Math.max(-1, Math.min(1, axis.y))) - controls.polarAngle;
          const blend = reducedMotion ? 1 : 1 - Math.exp(-delta * 6);
          const fov = camera instanceof PerspectiveCamera ? camera.fov : 50;
          const span = .68 * Math.min(1, size.width / size.height);
          const distance = planet.visualRadius / Math.sin(Math.atan(span * Math.tan(fov * Math.PI / 360)));
          solarTrack.current = null;
          appliedEarthView.current = nav;
          flyInDone.current = true;
          settled.current = true;
          controls.moveTo(pos.x, pos.y, pos.z, false);
          controls.rotate(Math.atan2(Math.sin(yaw), Math.cos(yaw)) * blend, pitch * blend, false);
          controls.dollyTo(controls.distance + (distance - controls.distance) * blend, false);
          controls.zoomTo(1, false);
        } else if (planet.id === 'jupiter' && meeting !== pairedShot.current?.pair) {
          // Frame all three resonant moons once. Orbit controls
          // remain free during playback. Preserve the original offset across pairs.
          const previous = pairedShot.current?.previous ??
            controls.getPosition(new Vector3(), true).sub(controls.getTarget(new Vector3(), true));
          let offset = previous.clone();
          if (meeting) {
            const outer = getMoonById('ganymede')!;
            const sun = getPlanetPosition('sun') ?? new Vector3();
            const pole = referencePole('jupiter');
            const light = new Vector3().subVectors(sun, pos);
            if (pole.dot(light) < 0) pole.negate();
            const tangent = light.projectOnPlane(pole).normalize();
            const span = orreryMoonOrbitRadius(outer) + .26;
            const aspect = size.width / size.height;
            const angle = Math.atan(Math.min(.40, .46 * aspect));
            offset = pole.addScaledVector(tangent, .28).normalize().multiplyScalar(span / Math.sin(angle));
            pairedShot.current = { pair:meeting, previous };
          } else pairedShot.current = null;
          controls.smoothTime = .42;
          flyTo(controls, offset.add(pos).toArray(), pos.toArray(), !reducedMotion);
          flyInDone.current = true;
          settled.current = false;
          flyInTime.current = 0;
        } else if (planet.id === 'earth' && nav.level === 'planet' && nav.planetId === planet.id &&
            nav.earthView && appliedEarthView.current !== nav) {
          const light = new Vector3().subVectors(getPlanetPosition('sun') ?? new Vector3(), pos);
          if (!light.lengthSq()) return;
          appliedEarthView.current = nav;
          solarTrack.current = { angle: Math.atan2(light.x, light.z), elapsed: 0 };
          initialShot.current = false;
          const eye = planetOffset(planet, light, size.width / size.height,
            camera instanceof PerspectiveCamera ? camera.fov : 50, mode === 'orrery', base, nav.earthView).add(pos);
          controls.smoothTime = flyInDone.current ? .56 : flightSmoothTime;
          void controls.zoomTo(1, !reducedMotion);
          flyTo(controls, eye.toArray(), pos.toArray(), !reducedMotion);
          settled.current = false;
          flyInDone.current = true;
          flyInTime.current = 0;
        } else if (!flyInDone.current) {
          const shot = initialShot.current;
          initialShot.current = false;
          const dist = base * (shot ? orbitContextZoom : 1);
          // Direct links have no prior camera pose to preserve. Start in
          // the planet system and ease in along the final sightline.
          const opening = arrival.current === planet.id && !manualView.current && !reducedMotion;
          arrival.current = undefined;
          const range = opening ? dist * 1.45 : dist;
          const animate = !opening && !shot && !reducedMotion;
          controls.smoothTime = opening ? .48 : flightSmoothTime;
          if(!shot && !manualView.current && (ringSystem(planet.id)||planet.id==='jupiter')){
            const light = new Vector3().subVectors(getPlanetPosition('sun') ?? new Vector3(), pos);
            const eye = planetOffset(planet, light, size.width / size.height,
              camera instanceof PerspectiveCamera ? camera.fov : 50, mode === 'orrery', range).add(pos);
            flyTo(controls,eye.toArray(),pos.toArray(),animate);
          }else{
            controls.moveTo(pos.x, pos.y, pos.z, animate);
            controls.dollyTo(range, animate);
          }
          if (opening) void controls.dollyTo(dist, true);
          flyInDone.current = true;
          flyInTime.current = 0;
        } else {
          // In Explore, Earth travels about ten degrees per second, even
          // during the approach. Keep the requested phase until a gesture.
          const track = solarTrack.current;
          if (track && appliedEarthView.current === nav) {
            const sun = getPlanetPosition('sun');
            const angle = Math.atan2((sun?.x ?? 0) - pos.x, (sun?.z ?? 0) - pos.z);
            const change = angle - track.angle;
            track.angle = angle;
            track.elapsed += delta;
            const turn = Math.atan2(Math.sin(change), Math.cos(change));
            // Only queue transitions on approach. A constantly moving target
            // may never fire the rest event that releases those listeners.
            if (track.elapsed >= 2.6 || reducedMotion) controls.azimuthAngle += turn;
            else if (turn) void controls.rotate(turn, 0, true);
          }
          // Preserve the focused body under accelerated time once the flight settles.
          controls.moveTo(pos.x, pos.y, pos.z, !settled.current && !reducedMotion);
        }
      }
    } else if (trackingRubinId.current && nav.level === 'system') {
      const pos = getSmallBodyPosition(trackingRubinId.current);
      if (pos) {
        if (!flyInDone.current) {
          controls.smoothTime = flightSmoothTime;
          // Arrive on the sunlit side so low sunlight rakes across the craters,
          // but never with a planet filling the background (e.g. Uranus behind
          // 2025 PN7 on some dates): try a few nearby angles and keep one clear.
          const sun = getPlanetPosition('sun') ?? rubinScratch.origin;
          const bodies = planets.flatMap((planet) => {
            const position = getPlanetPosition(planet.id);
            return position ? [{ position, radius: planetDisplayExtent(planet) * 1.3 }] : [];
          });
          const fov = camera instanceof PerspectiveCamera ? camera.fov : 50;
          const view = chooseFollowView(pos, sun, rubinBodyRadius * RUBIN_FOLLOW_RADII, bodies,
            halfDiagonalFov(fov, size.width / size.height), rubinScratch.view);
          flyTo(controls, [view.x, view.y, view.z], [pos.x, pos.y, pos.z], !reducedMotion);
          flyInDone.current = true;
          flyInTime.current = 0;
        } else {
          controls.moveTo(pos.x, pos.y, pos.z, !settled.current && !reducedMotion);
        }
      }
    }
  }, -1.5);

  // Drei updates controls at -1. Keep compact moon close-ups clear of their parent
  // before rendering, preserving both its current zoom and any fly-in endpoint.
  useFrame(() => {
    if (framedPlanet) {
      framedPlanet.current = nav.level === 'planet' && (settled.current || reducedMotion) &&
        trackingPlanetId.current === nav.planetId && flyInDone.current ? nav.planetId : null;
    }
    if (mode !== 'orrery' || nav.level !== 'moon' || orreryMissionId) return;
    const controls = controlsRef.current;
    const parentPosition = getPlanetPosition(nav.planetId);
    const parent = planets.find(planet => planet.id === nav.planetId);
    if (!controls || !parentPosition || !parent) return;
    const s = clearanceScratch.current;
    controls.getPosition(s.position, false);
    controls.getTarget(s.target, false);
    // Include clouds and a near-plane margin, even on a wide viewport.
    const radius = parent.visualRadius * 1.015 + 0.01;
    if (!clearOrbitOccluder(s.position, s.target, parentPosition, radius, s.corrected)) return;
    controls.getPosition(s.endPosition, true);
    controls.getTarget(s.endTarget, true);
    clearOrbitOccluder(s.endPosition, s.endTarget, parentPosition, radius, s.correctedEnd);
    controls.setLookAt(...s.corrected.toArray(), ...s.target.toArray(), false);
    controls.setLookAt(...s.correctedEnd.toArray(), ...s.endTarget.toArray(), true);
    controls.normalizeRotations();
    controls.update(0);
  }, -0.5);

  // Reset flyInDone when orrery mission changes
  useEffect(() => {
    if (orreryMissionId) {
      flyInDone.current = false;
      flyInTime.current = 0;
      settled.current = false;
    }
  }, [orreryMissionId]);

  // Distance constraints per nav level
  let minDist = mode === 'orrery' ? 3 : 15;
  let maxDist = Math.max(100, home.distance * 1.4);

  if (orreryMissionId) {
    minDist = 1;
    maxDist = 50;
  } else if (nav.level === 'sun') {
    minDist = 2;
    maxDist = 15;
  } else if (nav.level === 'planet') {
    const planet = planets.find(p => p.id === nav.planetId);
    if (planet) {
      minDist = planet.visualRadius * 1.5;
      maxDist = base * wholeOrbitZoom;
    }
  } else if (nav.level === 'moon') {
    const moon = getMoonById(nav.moonId);
    if (moon) {
      const moonRadius = moonVisualRadius(moon.diameter, moon.id, mode);
      minDist = moonRadius * 2;
      maxDist = moonRadius * 25 + 3;
    }
  } else if (nav.level === 'mission') {
    minDist = 0.02;
    maxDist = 8;
  } else if (rubinFocusId && rubinView === 'follow') {
    minDist = rubinBodyRadius * 3;
  }

  return (
    <>
    <CameraControls
      ref={controlsRef}
      onControl={() => {
        if (transfer.current) {
          transfer.current = null;
          appliedEarthView.current = nav;
        }
        if (approach.cancel()) flyInDone.current = true;
        manualView.current = true;
        solarTrack.current = null;
      }}
      minDistance={minDist}
      maxDistance={maxDist}
      maxPolarAngle={locate ? Math.PI : Math.PI * 0.85}
      draggingSmoothTime={0.1}
    />
    {skyTrip && destination && !reducedMotion && <EarthDeparture key={destination.id} id={destination.id} progress={approach.departure} />}
    {focus && <PlanetPullback key={mode+focus.id} planet={focus} base={base} controls={controlsRef} approachSet={flyInDone} onWide={onWide}/>}
    </>
  );
}
