import { useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import type { SkyFrame, SkyCamera } from '../../hooks/useSkyMoments';
import { addAfterEffect, useFrame, useThree } from '@react-three/fiber';
import { CameraControls, CameraControlsImpl } from '@react-three/drei';

import type { LensRequest } from '../../features/pilot/optics';
import { pairLook, type MoonPair } from '../../astronomy/moonPair';
import { isDiscPlanet, planetDisc, discRadius, isSatellite, skyDirection } from '../../astronomy/telescope';
import { useAstronomy } from '../../astronomy/useAstronomy';
import * as AstronomyService from '../../astronomy/AstronomyService';
import {
  lookAtBody,
  openingLook,
  skyCameraAngles,
  type SkyBody,
  type SkyLook,
} from '../../astronomy/skyFinder';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/** Bodies the opening view may face; see openingLook. */
const OPENING_BODIES = ['venus', 'jupiter', 'mars', 'saturn', 'moon', 'mercury'];

/** A request to turn the view toward a point in the sky. `key` changes per request. */
export type SkyLookRequest =
  | { pose: SkyFrame; key: number }
  | (SkyLook & {
      id?: string;
      shadow?: boolean | 'twins';
      rise?: boolean;
      pair?: MoonPair;
      horizon?: boolean;
      immediate?: boolean;
      key: number;
    })
  | { lens: LensRequest; key: number };

const skyLenses = { wide: 1, natural: 2, telephoto: 10, telescope: 96 };

interface TerrestrialRigProps {
  lift?: import('../../sceneLayout/skyLift').SkyLift;
  recorder?: React.RefObject<SkyCamera>;
  labels?: boolean;
  constellations?: boolean;
  selected?: string | null;
  satelliteZoom: React.RefObject<number>;
  /** When true, camera follows device orientation instead of manual drag */
  deviceOrientation?: boolean;
  /** Ref to compass heading in degrees (0=N). Read per-frame. */
  headingRef?: React.RefObject<number | null>;
  /** Ref to camera altitude in degrees. Read per-frame. */
  pitchRef?: React.RefObject<number | null>;
  /** Turn toward this point (the finder's "show me Saturn"). */
  look?: SkyLookRequest | null;
}

/**
 * Camera fixed at the origin (observer on Earth), looking up/around
 * in altitude-azimuth style. Supports device orientation for mobile.
 */
export function TerrestrialRig({
  lift,
  selected,
  satelliteZoom,
  recorder,
  labels,
  constellations,
  deviceOrientation,
  headingRef,
  pitchRef,
  look,
}: TerrestrialRigProps) {
  const controlsRef = useRef<CameraControlsImpl>(null);
  const { engineReady, observer, timeRef } = useAstronomy();
  const reducedMotion = useReducedMotion();
  // Once the user has steered (drag or finder), the opening view stops re-aiming.
  const steered = useRef(false);
  const opened = useRef(false);
  const aim = useRef<(SkyLook & { id?: string; pair?: MoonPair }) | null>(null);
  const lastZoom = useRef(1);
  const canvas = useThree((s) => s.gl.domElement);
  const fixed = useRef<number | null>(null);
  useLayoutEffect(() => {
    const port = recorder?.current;
    if (!port) return;
    // Read the real framebuffer only on an explicit save. No continuous
    // readback, preserveDrawingBuffer or capture of the site's HTML.
    let detach: (() => void) | undefined;
    port.capture = (save) => {
      detach?.();
      detach = addAfterEffect(() => {
        detach?.();
        const frame = port.frame;
        if (!frame) return;
        const image = document.createElement('canvas');
        const ratio = Math.min(1, 560 / Math.max(canvas.width, canvas.height));
        image.width = Math.max(1, Math.round(canvas.width * ratio));
        image.height = Math.max(1, Math.round(canvas.height * ratio));
        let preview = '';
        try {
          const context = image.getContext('2d');
          if (context) {
            context.drawImage(canvas, 0, 0, image.width, image.height);
            preview = image.toDataURL('image/jpeg', 0.9);
          }
        } catch {
          /* An unavailable thumbnail must not lose the observation. */
        }
        save(frame, preview);
      });
    };
    return () => {
      detach?.();
      delete port.capture;
      delete port.frame;
    };
  }, [canvas, recorder]);

  // This camera is shared with the Orrery and Moon lab. Never leak Sky's
  // narrow field into the next flight, including an interrupted zoom.
  useLayoutEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const { camera } = controls;
    const initial = camera.zoom;
    const near = camera.near;
    // Keep enough depth precision for rings to pass behind a distant globe.
    camera.near = 0.5;
    camera.updateProjectionMatrix();
    const { ZOOM, TOUCH_ZOOM, NONE } = CameraControlsImpl.ACTION;
    controls.mouseButtons.wheel = ZOOM;
    controls.mouseButtons.right = NONE;
    controls.mouseButtons.middle = NONE;
    controls.touches.two = TOUCH_ZOOM;
    controls.touches.three = NONE;
    return () => {
      camera.near = near;
      camera.zoom = initial;
      camera.updateProjectionMatrix();
    };
  }, []);

  // The camera orbits a target 0.01 away, looking through it: a look
  // direction of (azimuth, altitude) is orbit angles (-azimuth, 90° + altitude).
  const turnTo = useCallback((target: SkyLook, animate: boolean) => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.rotateTo(...skyCameraAngles(target, controls.azimuthAngle), animate);
  }, []);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Position camera at origin, looking up initially
    // Match the constrained orbit distance so camera-controls cannot lift
    // the observer 50 units above the ground when it clamps the distance.
    controls.setLookAt(0, 0, 0, 0, 0.01, 0, false);
    controls.smoothTime = 0.25;

    const onSteer = () => {
      steered.current = true;
    };
    const onControl = () => {
      const { ROTATE, TOUCH_ROTATE } = CameraControlsImpl.ACTION;
      if (controls.currentAction & (ROTATE | TOUCH_ROTATE)) aim.current = null;
    };
    controls.addEventListener('controlstart', onSteer);
    controls.addEventListener('control', onControl);
    return () => {
      controls.removeEventListener('controlstart', onSteer);
      controls.removeEventListener('control', onControl);
    };
  }, []);

  // Open facing the planets rather than the (usually empty) zenith. Re-aim
  // when geolocation lands a moment later, unless the user has already steered.
  useEffect(() => {
    if (!engineReady || steered.current || deviceOrientation) return;
    const date = new Date(timeRef.current);
    const bodies: SkyBody[] = [];
    for (const id of OPENING_BODIES) {
      try {
        bodies.push({ id, name: id, ...AstronomyService.getHorizontalPosition(id, date, observer) });
      } catch {
        /* skip a body the engine cannot place */
      }
    }
    turnTo(openingLook(bodies, observer.latitude), opened.current && !reducedMotion);
    opened.current = true;
  }, [engineReady, observer, deviceOrientation, timeRef, turnTo, reducedMotion]);

  useEffect(() => {
    if (!look) return;
    steered.current = true;
    fixed.current = null;
    if ('pose' in look) {
      const { azimuth, polar, zoom, tracking, time } = look.pose;
      const c = controlsRef.current;
      if (!c) return;
      c.stop();
      c.rotateTo(azimuth, polar, false);
      c.zoomTo(zoom, false);
      lastZoom.current = zoom;
      c.azimuthRotateSpeed = c.polarRotateSpeed = 1 / zoom;
      // Preserve even an off-centre frame. A tracked telescope resumes
      // following the selected body only when its clock moves again.
      fixed.current = time;
      aim.current = tracking
        ? { id: tracking, azimuth: (-azimuth * 180) / Math.PI, altitude: (polar * 180) / Math.PI - 90 }
        : null;
      return;
    }
    if ('lens' in look) {
      let zoom =
        look.lens === 'closer'
          ? lastZoom.current * 3
          : look.lens === 'farther'
            ? lastZoom.current / 3
            : skyLenses[look.lens];
      // Fit a whole disc in the shorter viewport dimension. Manual zoom
      // can still fill the view with craters beyond this preset.
      if (aim.current?.pair && (look.lens==='closer'||look.lens==='telescope')) {
        const id=aim.current.pair.id;
        aim.current={id,...skyDirection(id,new Date(timeRef.current),observer)};
        turnTo(aim.current,false);
      }
      const target = aim.current?.id;
      const camera = controlsRef.current?.camera;
      if (
        look.lens === 'telescope' &&
        camera &&
        'fov' in camera &&
        engineReady &&
        (target === 'moon' || target === 'sun' || isDiscPlanet(target))
      ) {
        const date = new Date(timeRef.current);
        const radius = isDiscPlanet(target)
          ? planetDisc(target, date, observer).radius
          : discRadius(target, date, observer);
        zoom = (0.78 * Math.min(1, camera.aspect) * Math.tan((camera.fov * Math.PI) / 360)) / radius;
      }
      controlsRef.current?.zoomTo(zoom, !reducedMotion);
      return;
    }
    aim.current = look.horizon ? null : look;
    if (look.id && isSatellite(look.id) && lastZoom.current < 60) {
      controlsRef.current?.zoomTo(
        look.immediate ? satelliteZoom.current : skyLenses.telescope,
        !look.immediate && !reducedMotion,
      );
    }
    const controls = controlsRef.current;
    if (look.pair && controls && 'fov' in controls.camera) {
      const camera = controls.camera;
      const halfField = (look.pair.span * .76 + .35) * Math.PI / 180;
      controls.zoomTo(Math.max(1, Math.min(1,camera.aspect) * Math.tan(camera.fov * Math.PI / 360) / Math.tan(halfField)), false);
    } else if (look.rise && controls && 'fov' in controls.camera) {
      const camera = controls.camera;
      const tangent = Math.tan((camera.fov * Math.PI) / 360);
      controls.zoomTo(Math.max(1, Math.min(4, tangent / 0.14, (camera.aspect * tangent) / 0.125)), false);
    } else if (look.shadow && look.id === 'moon' && controls && 'fov' in controls.camera) {
      const camera = controls.camera;
      const radius = discRadius('moon', new Date(timeRef.current), observer);
      controls.zoomTo(
        (0.76 * Math.min(1, camera.aspect) * Math.tan((camera.fov * Math.PI) / 360)) / radius,
        false,
      );
    } else if (look.shadow && controls) {
      const A = AstronomyService.loadedEngine();
      const site = new A.Observer(observer.latitude, observer.longitude, observer.elevation);
      const { dist } = A.Equator(A.Body.Jupiter, new Date(timeRef.current), site, false, true);
      const radius = A.JUPITER_EQUATORIAL_RADIUS_KM / (dist * A.KM_PER_AU);
      const camera = controls.camera;
      if ('fov' in camera) {
        const fill = look.shadow === 'twins' ? 0.78 : 0.56;
        const zoom = (fill * Math.min(1, camera.aspect) * Math.tan((camera.fov * Math.PI) / 360)) / radius;
        controls.zoomTo(zoom, false);
      }
    } else if (look.horizon) controls?.zoomTo(1, !look.immediate && !reducedMotion);
    else if (lastZoom.current > 144) controls?.zoomTo(96, !reducedMotion);
    turnTo(look.pair || look.horizon || lastZoom.current > 1 ? look : lookAtBody(look), !look.immediate && !reducedMotion);
    // A request is identified by its key; the angles ride along with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look?.key]);

  // When device orientation is active, disable manual controls and drive
  // the camera from gyroscope/compass.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (deviceOrientation) {
      // Disable user drag so it doesn't fight the gyroscope
      aim.current = null;
      controls.zoomTo(1, false);
      controls.enabled = false;
    } else {
      controls.enabled = true;
    }
  }, [deviceOrientation]);

  useFrame((_,dt)=>{
    const c=controlsRef.current;
    if(!lift || !c)return;
    const pose=lift.advance({azimuth:c.azimuthAngle,polar:c.polarAngle,zoom:c.camera.zoom},dt,reducedMotion);
    if(!pose)return;
    aim.current=null;
    c.stop();
    c.rotateTo(pose.azimuth,pose.polar,false);
    c.zoomTo(pose.zoom,false);
    c.update(0);
  },-1.3);

  // A telescope aimed with the finder follows the selected body as Earth
  // turns. Any manual pan releases it. Use the same time sample as SkyScene.
  useFrame(() => {
    const controls = controlsRef.current;
    const target = aim.current;
    if (lift || !controls || !target?.id || !engineReady || deviceOrientation || (!target.pair && controls.camera.zoom < 10)) return;
    if (fixed.current !== null) {
      if (Math.trunc(timeRef.current) === fixed.current) return;
      fixed.current = null;
    }
    if (isSatellite(target.id) && controls.camera.zoom >= 60) satelliteZoom.current = controls.camera.zoom;
    if (target.pair) {
      const {center,half,id} = target.pair;
      if (Math.abs(timeRef.current - +center) > half + 1000) aim.current = null;
      else turnTo(pairLook(id,new Date(timeRef.current),observer), false);
      return;
    }
    const direction = skyDirection(target.id, new Date(timeRef.current), observer);
    if (direction.altitude <= 0) {
      aim.current = null;
      return;
    }
    aim.current = { ...direction, id: target.id };
    turnTo(direction, false);
  }, -1.5);

  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    // CameraControls pivots around a nearby target. Center the optical
    // projection on the observer so magnification cannot amplify parallax.
    controls.camera.position.set(0, 0, 0);
    lift?.orient(controls.camera.quaternion,controls.azimuthAngle,controls.polarAngle);
    controls.camera.updateMatrixWorld();
    const zoom = controls.camera.zoom;
    if (recorder && engineReady && !lift) {
      recorder.current.frame = {
        time: Math.trunc(timeRef.current),
        site: observer,
        selected: selected ?? null,
        zoom,
        azimuth: controls.azimuthAngle,
        polar: controls.polarAngle,
        tracking: aim.current?.pair ? undefined : aim.current?.id,
        labels: !!labels,
        constellations: !!constellations,
      };
    }
    if (zoom !== lastZoom.current) {
      lastZoom.current = zoom;
      // A wide view keeps the horizon. As it narrows, ease toward the
      // selected direction so low planets don't slide out of the lens.
      const target = aim.current;
      if (target && !target.pair) {
        const wide = lookAtBody(target);
        const altitude = target.altitude + (wide.altitude - target.altitude) / (zoom * zoom);
        turnTo({ azimuth: target.azimuth, altitude }, false);
      }
    }
    // CameraControls maps one viewport height to a whole turn. Let the
    // globe follow a fingertip at the current angular scale instead.
    const speed = lift && 'fov' in controls.camera
      ? -Math.tan(controls.camera.fov * Math.PI / 360) / Math.PI : 1;
    controls.azimuthRotateSpeed = controls.polarRotateSpeed = speed / zoom;
    if (!deviceOrientation || !headingRef || !pitchRef) return;

    const heading = headingRef.current;
    const altitude = pitchRef.current;
    if (heading === null || altitude === null) return;

    turnTo({ azimuth: heading, altitude }, false);
  });

  return (
    <CameraControls
      ref={controlsRef}
      minZoom={1}
      maxZoom={
        lift?.phase==='above'?6:isDiscPlanet(selected)
          ? 80000
          : look && 'shadow' in look && look.shadow && look.id === 'jupiter'
            ? look.shadow === 'twins' ? 6000 : 3400
            : 144
      }
      minDistance={0.01}
      maxDistance={0.01}
      dragToOffset={false}
      minPolarAngle={0}
      maxPolarAngle={Math.PI}
      draggingSmoothTime={0.08}
    />
  );
}
