import { resonant } from '../pilot/resonance';
import { loadTerrain, rockyWorld, terrainReady } from '../pilot/rockyWorld';
import { turnToSite } from '../pilot/ioHeat';
import { EuropaSightline } from '../pilot/EuropaSightline';
import { TitanLandscape, type TitanView } from '../pilot/TitanLandscape';
import { ringOverviewDistance } from '../../sceneLayout/focusedSpace';
import { europaPitch, panToBody } from '../pilot/optics';
import { eclipseBearing, eclipseFragment, eclipseField, lenses } from '../pilot/eclipse';
import { tychoSky } from '../pilot/tychoSky';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { loadedEngine } from '../../astronomy/AstronomyService';
import { earthNightMap } from '../../data/textureManifest';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import type { DawnLight } from '../pilot/sunrise';
import { morningSun, advanceSunrise } from '../pilot/sunrise';
import { tycho } from '../pilot/tycho';
import { configureLens } from './lens';
import { advanceGlance } from '../pilot/flightControls';
import { uranusSkyFrame } from '../pilot/ringSky';
import { shadowFrame } from '../pilot/saturnShadow';
import { advanceFlight, orientFlight } from '../pilot/flight';
import { solarFraming } from './solarFraming';
import { SolarOrbitGuide } from './SolarOrbitGuide';
import { returnSite, canFrameOrbit, orbitContextZoom, wholeOrbitZoom, surfacePitch } from '../pilot/model';
import { eyeHeight, groundHeight, toSite } from '../pilot/relief';
import { bindInput } from '../pilot/input';
import { createPicker, type Destination } from './picking';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  type AmbientLight,
  DirectionalLight,
  Group,
  ShaderMaterial,
  MathUtils,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Vector2,
  Vector3,
} from 'three';
import { SunMesh } from '../../components/scene/Sun';
import { vertex, beams, glow } from '../../components/scene/SolarLight';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { Planet } from '../../types/celestialBody';
import { getMoonById } from '../../data/moons';
import { castsOn, transitReading, transitRadii, traceShadow, type ShadowMesh, diskContact, transitRadius, placeSightline, type SightlineMesh } from '../pilot/ioTransit';
import { galilean } from '../pilot/galileanSky';
import { horizonBand } from '../pilot/expedition';
import { europaObserver } from '../pilot/flight';
import { EclipseGuide } from '../pilot/EclipseGuide';
import { moonVisualRadius } from '../../utils/moonFraming';
import { getMoonOrientation, getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { lighting, type Visit } from './model';

const north = new Vector3(0, 1, 0);
const origin = new Vector3();
const ringAxis = new Vector3(0, 0, 1);
const mix = MathUtils.lerp;

export function VisitRig({
  titanOrbit,
  onLandscapeDrawn,
  composing,
  crossing,
  planet,
  navigate,
  visit,
  rotationRef,
}: {
  titanOrbit?: React.RefObject<import('postprocessing').EffectComposer | null>;
  onLandscapeDrawn?: () => void;
  composing?: boolean;
  crossing?: import('../rings/edge').RingVisit;
  planet: Planet;
  navigate: (target: Destination) => void;
  visit: Visit;
  rotationRef: React.RefObject<Quaternion>;
}) {
  const { gl, camera, scene } = useThree();
  const lens = useMemo(() => new Vector2(0, 1), []);
  const overview = useMemo(() => ringOverviewDistance(planet, 1, 'artistic'), [planet]);
  const equator = useMemo(
    () => new Quaternion().setFromAxisAngle(ringAxis, MathUtils.degToRad(planet.axialTilt)),
    [planet],
  );
  const framing = useRef(1);
  const replayLens = useRef({ lens: '', zoom: 1, pitch: 0 });
  const strength = useRef(Number(visit.view === 'surface'));
  const intendedFov = useRef(50);
  useLayoutEffect(() => {
    const near = camera instanceof PerspectiveCamera ? camera.near : 0.001;
    Object.assign(camera.userData, { moonLens: lens });
    return () => {
      // Both pilot and classic visits borrow the chart camera. Restore its
      // projection before the next rig computes a close-up distance.
      camera.up.copy(north);
      if (camera instanceof PerspectiveCamera) {
        Object.assign(camera, { fov: 50, near });
        camera.updateProjectionMatrix();
      }
      Reflect.deleteProperty(camera.userData, 'moonLens');
      Reflect.deleteProperty(camera.userData, 'groundId');
      Reflect.deleteProperty(camera.userData, 'solarReveal');
      Reflect.deleteProperty(camera.userData, 'floorView');
      Reflect.deleteProperty(camera.userData, 'terrainDetailMeters');
      Reflect.deleteProperty(camera.userData, 'tychoDawn');
    };
  }, [camera, lens]);
  const pilotRef = useRef(visit.pilot);
  const prototype = !!visit.pilot;
  const frameSolar = useMemo(() => solarFraming(), []);
  const orbitView = visit.pilot ? canFrameOrbit(visit.pilot.place) : visit.view === 'orbit' && !visit.moonId;
  const ambient = useRef<AmbientLight>(null);
  const comparison = useRef(0);
  const orbitZoom = useRef(1);
  const guide = useRef(0);
  const system = visit.pilot?.place.level === 'system';
  const action = useRef(navigate);
  useLayoutEffect(() => {
    pilotRef.current = visit.pilot;
    action.current = navigate;
  }, [navigate, visit.pilot]);
  const transfer = useRef<null | {
    offset: Vector3;
    orientation: Quaternion;
    fov: number;
    elapsed: number;
    source?: string;
    cloudMoon?: string;
    cloudRay?: Vector3;
    crossing?: { lastTurn: Quaternion; departureFocus: Vector3 };
  }>(null);
  const reduceMotion = useReducedMotion();
  // A saved shot opens at its endpoint, even on the first exported frame.
  const reduced = composing || !!visit.pilot?.rise || reduceMotion || visit.pilot?.instant;
  const crater = useRef<Mesh>(null);
  const shadowPath = useRef<ShadowMesh>(null);
  const europaPath = useRef<ShadowMesh>(null);
  const siteOffset = visit.pilot?.place.observerOffset;
  const eclipseSite = visit.pilot?.place.feature === 'europa-eclipse';
  const iceFlight = eclipseSite ? visit.pilot?.aim.cruise : undefined;
  const eclipseOffset = useMemo(() => eclipseSite
    ? new Vector3().fromArray(siteOffset ?? europaObserver(iceFlight)).multiplyScalar(moonVisualRadius(getMoonById('europa')!.diameter))
    : undefined, [siteOffset, eclipseSite, iceFlight]);
  const sightline = useRef<SightlineMesh>(null);
  const beacon = useRef<Mesh>(null);
  const returnPin = useRef<Mesh>(null);
  // A default landing is picked on the daylight side only once. Preserve
  // the flight basis with each history entry so Back follows planetary spin.
  const landingFrames = useRef(new WeakMap<import('../pilot/model').Place, { site: Vector3; heading: Vector3 }>());
  const departureFrame = useRef<number[] | undefined>(undefined);
  const sun = useRef<Group>(null);
  const dawnDisc = useRef<Mesh>(null);
  const eclipseDisc = useRef<Mesh>(null);
  const { settings } = useGraphicsQuality();
  const saving = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData;
  const night = useTexturePath(visit.pilot?.aim.dated && !saving && settings.bodyWidth >= 2048
    ? earthNightMap.variants[0].path : '');
  const eclipseUniforms = useMemo(
    () => ({
      earthFromDisc: { value: new Matrix4() },
      nightMap: { value: null },
      earthTan: { value: 0 },
      sunCenter: { value: new Vector2() },
      sunRadius: { value: 0 },
      sunlight: { value: 1 },
    }),
    [],
  );
  const skyEarth = useRef<Mesh>(null);
  const earthTexture = usePlanetTexture(planet.id === 'earth' ? 'earth' : '');
  const { timeRef } = useAstronomy();
  const datedFrame = useRef<{ time: number; site?: Vector3; sky: ReturnType<typeof tychoSky> } | null>(null);
  const morning = useRef<DawnLight>({ angle: 0, direction: new Vector3() });
  const flare = useMemo(() => ({ altitude: { value: 0 } }), []);
  const beamMaterial = useRef<ShaderMaterial>(null);
  const rays = useRef<Mesh>(null);
  const light = useRef<DirectionalLight>(null);
  const reveal = useRef(Number(visit.sunlight));
  const tracking = useRef({
    id: visit.moonId,
    elapsed: 1,
    lift: visit.moonId && prototype ? 0.29 : 0,
    from: new Vector3(),
    offset: new Vector3(),
    distance: 0,
    fromDistance: 0,
    fromRatio: 1,
    ratio: 1,
    lastNormal: new Vector3(),
    fromNormal: new Vector3(),
  });
  const titan = useRef<TitanView>({ amount: 0, yaw: 0, pitch: 0, field: 80 });
  const rock = prototype && rockyWorld(planet.id) ? planet.id : undefined;
  useLayoutEffect(() => {
    if (rock && visit.view === 'sky') void loadTerrain(rock);
  }, [rock, visit.view]);
  const flight = useRef(Number(visit.view !== 'orbit' && !rock));
  const active = useRef({
    moonrise: visit.pilot?.place.moonrise,
    feature: visit.pilot?.place.feature,
    toHotSpot: !!visit.pilot?.place.ioOrigin,
    cruise: visit.pilot?.aim.cruise,
    system,
    point: visit.pilot?.place.site,
    planetId: planet.id,
    view: visit.view,
    moonId: visit.moonId,
  });
  const aim = useRef({ yaw: 0, pitch: 0, zoom: 1 });
  const skyAim = useRef({ yaw: 0, pitch: 0, zoom: 1 });
  const { au, flux } = lighting(planet.distanceFromSun, visit);
  const scratch = useMemo(
    () => ({
      site: new Vector3(),
      shadowHit: new Vector3(),
      europaHit: new Vector3(),
      observer: new Vector3(),
      heading: new Vector3(),
      local: new Quaternion(),
      eye: new Vector3(),
      focus: new Vector3(),
      axis: new Vector3(),
      side: new Vector3(),
      normal: new Vector3(),
      radial: new Vector3(),
      gaze: new Vector3(),
      right: new Vector3(),
      up: new Vector3(),
      basis: new Matrix4(),
      identity: new Quaternion(),
      rotation: new Quaternion(),
      uniforms: { elapsed: { value: 0 }, opacity: { value: 0 } },
    }),
    [],
  );

  useLayoutEffect(() => {
    const el = gl.domElement;
    const touch = el.style.touchAction;
    el.style.setProperty('touch-action', 'none');
    const hit = createPicker(scene, camera, el);
    const shadowAt = (point: Vector3) => {
      const source = getPlanetPosition('sun'), center = getPlanetPosition('jupiter');
      if (!source || !center) return;
      const light = source.clone().sub(center).normalize();
      if (point.clone().sub(center).dot(light) <= 0) return;
      for (const id of ['io', 'europa'] as const) {
        const caster = getMoonPosition(id);
        if (caster && castsOn(point, caster, light, transitRadii[id])) return id;
      }
    };
    const pick = (x: number, y: number): Destination | undefined => {
      const site = titan.current;
      if (site.amount <= 0) {
        const place = pilotRef.current?.place;
        const trace = place?.feature === 'io-transit' && place.level === 'surface';
        const body = hit(x, y, trace ? shadowAt : undefined);
        const pin = returnPin.current;
        if (pin?.visible && place?.departure && body && body.id === (place.moon ?? place.planet) &&
            body.kind === (place.moon ? 'moon' : 'planet')) {
          const rect = el.getBoundingClientRect();
          const point = pin.position.clone().project(camera);
          const dx = x - rect.left - (point.x + 1) * rect.width / 2;
          const dy = y - rect.top - (1 - point.y) * rect.height / 2;
          if (Math.hypot(dx, dy) <= 22) return { ...body, feature: 'return-site' };
        }
        return body;
      }
      if (!prototype || site.amount < 1 || site.mare || site.cruise?.moving || site.descending || !site.pick)
        return;
      const rect = el.getBoundingClientRect();
      const hitPart = site.pick((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height);
      if (hitPart)
        return { kind: 'moon', id: 'titan', name: 'Dragonfly', feature: 'dragonfly', craftPart: typeof hitPart === 'string' ? hitPart : undefined };
    };
    if (prototype) {
      const unbind = bindInput(el, pick, () => pilotRef.current!, scene, camera, (x,y)=>{
        const rect=el.getBoundingClientRect();
        return titan.current.pathTime?.(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
      }, (x, y, body) => {
        if (body) {
          const markMoon = pilotRef.current?.markMoonSite;
          if (!markMoon || !body.groundPoint) return false;
          markMoon(body.groundPoint, x, y);
          return true;
        }
        const mark = pilotRef.current?.markDune;
        if (!mark) return false;
        const rect = el.getBoundingClientRect();
        const site = titan.current.duneSite?.(2*(x-rect.left)/rect.width-1, 1-2*(y-rect.top)/rect.height);
        if (!site) return false;
        mark(site, x, y);
        return true;
      });
      return () => {
        unbind();
        el.style.setProperty('touch-action', touch);
      };
    }
    const hint = document.createElement('span');
    hint.className = 'visit__hint';
    hint.hidden = true;
    el.parentElement?.appendChild(hint);
    let hoverTimer: number | undefined;
    let pressed: Destination | undefined;
    let startX = 0,
      startY = 0;
    function hide() {
      window.clearTimeout(hoverTimer);
      hint.hidden = true;
      el.style.removeProperty('cursor');
    }
    let drag: { x: number; y: number; id: number } | undefined;
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      hide();
      startX = e.clientX;
      startY = e.clientY;
      pressed = pick(startX, startY);
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      el.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!drag && e.pointerType === 'mouse') {
        const target = pick(e.clientX, e.clientY);
        if (!target) return hide();
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => move(e), 100);
        hint.textContent = target.name;
        hint.hidden = false;
        hint.style.transform =
          'translate(' +
          Math.min(innerWidth - 112, e.clientX + 14) +
          'px,' +
          Math.max(4, e.clientY - 34) +
          'px)';
        el.style.setProperty('cursor', 'pointer');
        return;
      }
      if (drag?.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) pressed = undefined;
      const a = flight.current > 0.5 ? skyAim.current : aim.current;
      a.yaw -= (e.clientX - drag.x) * 0.006;
      a.pitch = MathUtils.clamp(a.pitch + (e.clientY - drag.y) * 0.005, -1.2, 1.1);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
    function up(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      if (pressed && Math.hypot(e.clientX - startX, e.clientY - startY) <= 5) action.current(pressed);
      end();
    }
    function end() {
      pressed = undefined;
      drag = undefined;
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const a = flight.current > 0.5 ? skyAim.current : aim.current;
      a.zoom = MathUtils.clamp(
        a.zoom * Math.exp(e.deltaY * 0.001),
        0.55,
        active.current.view === 'orbit' && !active.current.moonId ? wholeOrbitZoom : 2,
      );
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', hide);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.style.setProperty('touch-action', touch);
      hide();
      hint.remove();
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', hide);
      el.removeEventListener('pointercancel', end);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', end);
      el.removeEventListener('wheel', wheel);
    };
  }, [camera, gl, scene, prototype]);

  // Read the same moving bodies as Explore. The Sun proxy compresses distance
  // along the actual solar bearing. Lighting stays parallel across the moons.
  useFrame(({ camera }, dt) => {
    const center = getPlanetPosition(planet.id),
      source = getPlanetPosition('sun');
    if (
      !center ||
      !source ||
      !sun.current ||
      !rays.current ||
      !light.current ||
      !(camera instanceof PerspectiveCamera)
    )
      return;
    const { axis, side, normal, radial, gaze, right, up, basis, rotation } = scratch;
    const r = planet.visualRadius;
    axis.subVectors(source, center).normalize();
    side.crossVectors(axis, north).normalize();
    const stage = active.current;
    const switchingPlanet = stage.planetId !== planet.id || stage.system !== system;
    const changing =
      switchingPlanet ||
      stage.point !== visit.pilot?.place.site ||
      stage.view !== visit.view ||
      stage.moonId !== visit.moonId;
    // Reverse the existing descent for Orbit, retaining its local frame until clear.
    const refocus =
      prototype && visit.view === 'orbit' && stage.moonId !== visit.moonId && flight.current > 0;
    const returning =
      !switchingPlanet && !refocus && visit.view === 'orbit' && flight.current > 0 && !transfer.current;
    if (changing && !returning) {
      // Carry the departure point with its moon while continually recomputing
      // the arrival pose. A new tap can redirect the camera in mid-flight.
      // A straight interpolation between two moon close-ups can cross
      // Jupiter. Use the lifted transfer even when both ends are in orbit.
      const betweenMoons = visit.pilot?.alignmentClock && stage.view === 'orbit' &&
        visit.view === 'orbit' && stage.moonId && visit.moonId && stage.moonId !== visit.moonId;
      const cloudMoon = stage.moonrise && stage.moonrise === visit.pilot?.place.moonrise
        ? stage.moonId ?? visit.moonId : undefined;
      const direct =
        !!cloudMoon ||
        betweenMoons ||
        guide.current > 0 ||
        refocus ||
        switchingPlanet ||
        !!transfer.current ||
        (flight.current > 0 && visit.view !== 'orbit');
      const sourceId = !switchingPlanet && stage.view === 'surface' ? stage.moonId : undefined;
      const anchor = sourceId && getMoonPosition(sourceId);
      transfer.current =
        direct && !reduced
          ? {
              source: sourceId,
              cloudMoon,
              cloudRay: cloudMoon && visit.view === 'orbit'
                ? getMoonPosition(cloudMoon)?.clone().sub(camera.position).normalize()
                    .applyQuaternion(camera.quaternion.clone().invert())
                : undefined,
              crossing: betweenMoons ? {
                lastTurn: camera.quaternion.clone(),
                // Reconstruct the current sightline, even on a mid-flight retarget.
                departureFocus: new Vector3(0, 0, -tracking.current.distance)
                  .applyQuaternion(camera.quaternion).add(camera.position).sub(center),
              } : undefined,
              offset: camera.position.clone().sub(anchor || center),
              orientation: camera.quaternion.clone(),
              fov: intendedFov.current,
              elapsed: 0,
            }
          : null;
      if (switchingPlanet) scratch.site.set(0, 0, 0);
      if (direct) flight.current = Number(visit.view !== 'orbit');
      stage.moonrise = visit.pilot?.place.moonrise;
      stage.feature = visit.pilot?.place.feature;
      stage.toHotSpot = !!visit.pilot?.place.ioOrigin;
      stage.system = system;
      if (stage.point && !visit.pilot?.place.site) scratch.site.set(0, 0, 0);
      stage.point = visit.pilot?.place.site;
      stage.planetId = planet.id;
      stage.view = visit.view;
      stage.moonId = visit.moonId;
      Object.assign(skyAim.current, { yaw: 0, pitch: 0, zoom: 1 });
    }
    const terrain = stage.view === 'sky' && rock;
    const waiting = terrain && !terrainReady(terrain);
    if (waiting) flight.current = 0;
    const down = !waiting && visit.view !== 'orbit' && stage.view === visit.view && stage.moonId === visit.moonId;
    const descending = stage.feature === 'tycho';
    const duration = eclipseSite ? 1.1 : stage.toHotSpot ? (down ? 2.55 : 1.8) : descending
      ? down
        ? 4.6
        : 2.2
      : stage.moonId === 'titan'
        ? 3.8
        : stage.view === 'surface'
          ? 1.45
          : 1;
    flight.current = reduced
      ? Number(down)
      : MathUtils.clamp(flight.current + ((down ? 1 : -1) * dt) / duration, 0, 1);
    const t = MathUtils.smootherstep(flight.current, 0, 1);
    const pose = visit.pilot?.aim;
    if (pose) Object.assign(visit.view === 'orbit' ? aim.current : skyAim.current, pose);
    const scale = pose && !pose.eclipse ? (visit.view === 'orbit' ? (pose.optical ?? 1) : pose.zoom) : 1;
    framing.current =
      reduced || Math.abs(framing.current - scale) < 0.0001
        ? scale
        : MathUtils.damp(framing.current, scale, 14, dt);
    const a = aim.current;
    orbitZoom.current = !orbitView || reduced ? a.zoom : MathUtils.damp(orbitZoom.current, a.zoom, 6, dt);
    const zoom = orbitZoom.current;
    const context = orbitView && !returning ? MathUtils.smootherstep(zoom, 1.05, orbitContextZoom) : 0;

    guide.current = context;
    // The planets read this after the camera moves. Use the rendered
    // pullback, including easing, rather than the requested zoom.
    camera.userData.solarReveal = system ? 1 : context;
    if (ambient.current) ambient.current.intensity = 0.24 + 0.55 * context;
    const aspect = camera.aspect;
    const wide = Math.min(1, aspect);
    reveal.current = reduced
      ? Number(visit.sunlight)
      : MathUtils.damp(reveal.current, Number(visit.sunlight), 10, dt);
    const offset = (1 - context) * reveal.current * mix(0.1, 1.55, wide) * r;
    // Keep the same rotating approach frame until the descent has aligned
    // to the terrain. Panning still turns the camera away from the site.
    if (visit.view === 'orbit' || switchingPlanet || t === 1)
      departureFrame.current = visit.moonId ? undefined : visit.pilot?.place.departure;
    const departure = departureFrame.current;
    const alongRings = visit.pilot?.ringPlane && overview > 0 && !system;
    const fit = alongRings ? overview * Math.max(0.7, 1 / aspect) : overview / wide;
    const fourth = Number(!!(visit.pilot?.resonance && !visit.moonId && !visit.pilot.cinema &&
      visit.view === 'orbit' && visit.pilot.alignmentClock?.comparingCallisto()));
    comparison.current = reduced || visit.pilot?.instant ? fourth : MathUtils.damp(comparison.current, fourth, 6, dt);
    const radius = Math.max(fit, (mix(7.2, 9.3, reveal.current) * r) / wide) * zoom * (1 + .34 * comparison.current);

    // Separate drag offsets for the two ends of the flight so arriving
    // always gives a level, unobstructed horizon.
    // Raise the default line of sight so the parent doesn't hide the
    // selected moon on the far side. Dragging still allows an edge-on view.
    const lift = prototype && visit.moonId ? 0.29 : 0;
    tracking.current.lift = reduced ? lift : MathUtils.damp(tracking.current.lift, lift, 6, dt);
    const elevation = MathUtils.clamp(
      (alongRings
        ? MathUtils.degToRad(4)
        : visit.pilot?.resonance && planet.id === 'jupiter' && !visit.moonId
          ? 0.96
          : 0.48) +
        tracking.current.lift +
        a.pitch,
      -1.48,
      1.48,
    );
    normal
      .copy(alongRings ? ringAxis : side)
      .applyAxisAngle(north, a.yaw + (alongRings ? 0.93 : 0))
      .multiplyScalar(Math.cos(elevation))
      .addScaledVector(north, Math.sin(elevation));
    if (alongRings) normal.applyQuaternion(equator);
    if (departure && !alongRings && !system) {
      up.fromArray(departure).applyQuaternion(rotationRef.current);
      const latitude = MathUtils.clamp(Math.asin(MathUtils.clamp(up.y, -1, 1)) + a.pitch, -1.48, 1.48);
      const azimuth = Math.atan2(up.x, up.z) + a.yaw + .22;
      normal.set(Math.sin(azimuth)*Math.cos(latitude), Math.sin(latitude), Math.cos(azimuth)*Math.cos(latitude));
    }
    // Express the initial site and its compass bearing once in body coordinates.
    // Thereafter only the mesh rotation moves this observer, including on pause.
    const { site, heading, local, eye, focus } = scratch;
    const planetView = visit.view === 'sky' && !stage.point ? visit.pilot?.place : undefined;
    const remembered = planetView && landingFrames.current.get(planetView);
    if (remembered) {
      site.copy(remembered.site);
      heading.copy(remembered.heading);
    } else if (planetView?.moonrise) {
      site.set(1, -.29, 0).normalize();
      heading.set(0, 0, -1);
    } else if (planetView?.ringShadow || planetView?.ringSky) {
      const sunlight = axis.clone().applyQuaternion(local.copy(rotationRef.current).invert());
      const frame = planetView.ringSky ? uranusSkyFrame(sunlight) : shadowFrame(sunlight);
      site.set(0, 1, 0).applyQuaternion(frame);
      heading.set(0, 0, -1).applyQuaternion(frame);
    } else if (stage.point) {
      site.fromArray(stage.point);
      heading.set(0, 1, 0).cross(site).normalize();
      if (!heading.lengthSq()) heading.set(1, 0, 0);
    } else if (!site.lengthSq()) {
      local.copy(rotationRef.current).invert();
      site
        .copy(side)
        // Begin on the morning side of slow rotators, with enough daylight
        // left for a pass even at Explore's accelerated orbital speed.
        .multiplyScalar(rock && rock !== 'mars' ? -1 : 1)
        .addScaledVector(axis, rock ? .48 : 0.12)
        .addScaledVector(north, -0.32)
        .normalize()
        .applyQuaternion(local);
      heading.copy(axis);
      if (rock) heading.applyAxisAngle(radial.copy(site).applyQuaternion(rotationRef.current), 1.23);
      heading.applyQuaternion(local);
    }
    if (planetView && !remembered) {
      landingFrames.current.set(planetView, { site: site.clone(), heading: heading.clone() });
    }
    eye.copy(center).addScaledVector(normal, radius).addScaledVector(axis, offset);
    if (crater.current) crater.current.visible = false;
    let framingRatio = 1;
    if (prototype && !system) {
      // Blend the camera's offset in parent space, sampling the moving
      // destination every frame. Once settled the focus has no tracking lag.
      const track = tracking.current;
      const target = visit.moonId && getMoonPosition(visit.moonId);
      if (track.id !== visit.moonId) {
        track.id = visit.moonId;
        track.from.copy(track.offset);
        track.fromNormal.copy(track.lastNormal);
        track.fromDistance = track.distance || radius;
        track.fromRatio = track.ratio;
        track.elapsed = switchingPlanet || transfer.current?.crossing || transfer.current?.cloudMoon ? 1 : 0;
      }
      track.elapsed += dt;
      const blend = reduced ? 1 : MathUtils.smootherstep(track.elapsed, 0, 0.72);
      const size = visit.moonId ? (visit.pilot?.place.ioPass && visit.moonId === 'io'
        ? transitRadius : moonVisualRadius)(getMoonById(visit.moonId)!.diameter) : 0;
      const overhead = visit.pilot?.place.feature === 'io-transit' && target;
      const lunar = target && visit.moonId === 'moon';

      // Frame the selected moon by its own apparent diameter. Place the
      // parent limb alongside it, retaining the rotating frame on drag.
      const caster = eclipseSite && target && getMoonPosition('io');
      if (caster) {
        // Look obliquely across the light path, keeping the illuminated
        // side and the polar observer visible while the moons move.
        const latitude = MathUtils.clamp(.97 + a.pitch, -1.48, 1.48);
        normal.copy(axis).applyAxisAngle(north, a.yaw - 1.01)
          .multiplyScalar(Math.cos(latitude)).addScaledVector(north, Math.sin(latitude));
      } else if (overhead) {
        // Look back toward the sunlit side so the paths end on visible
        // cloud bands. Stack the moons along the long axis in portrait.
        const portrait = aspect < .8;
        const latitude = MathUtils.clamp((portrait ? 1.12 : .74) + a.pitch, -1.4, 1.4);
        normal.set(0, Math.sin(latitude), Math.cos(latitude))
          .applyAxisAngle(north, a.yaw + (portrait ? Math.PI / 2 : .84))
          .applyQuaternion(getMoonOrientation('europa') ?? scratch.identity);
      } else if (target && visit.moonId && !lunar) {
        const body = getMoonOrientation(visit.moonId);
        // Fit the near limb through a tangent from the default eye.
        // Use the mean radius so the framing never tracks away the flexing.
        const meanRadius = visit.pilot?.resonance
          ? getMoonById(visit.moonId)!.orbitRadius
          : target.distanceTo(center);
        const limb = .64 * Math.atan(Math.tan(MathUtils.degToRad(25)) * Math.min(1.55, aspect));
        const angle = limb + Math.asin(Math.min(1, (r + 6 * size / wide * Math.sin(limb)) / meanRadius));
        const pitch = .2 + .26 * wide;
        const bearing = Math.asin(MathUtils.clamp(Math.cos(angle) / Math.cos(pitch), -1, 1));
        if (pose?.siteTurn || (pose?.ioTurn && visit.moonId === 'io' && visit.pilot?.ioHeat)) {
          turnToSite(pose,bearing,pitch,reduced ? 1 : dt);
          a.pitch=pose.pitch;
          a.yaw=pose.yaw;
        }
        const latitude = MathUtils.clamp(pitch + a.pitch, -1.48, 1.48);
        if (body) normal.set(0, Math.sin(latitude), Math.cos(latitude))
          .applyAxisAngle(north, a.yaw + bearing)
          .applyQuaternion(body);
      }
      if (lunar) {
        const body = getMoonOrientation('moon') ?? scratch.identity;
        if (pose?.siteTurn) {
          turnToSite(pose, -Math.PI / 2, -.45, reduced ? 1 : dt);
          a.pitch = pose.pitch;
          a.yaw = pose.yaw;
        }
        const latitude = MathUtils.clamp(-0.45 + a.pitch, -1.48, 1.48);
        normal
          .set(-Math.cos(latitude), Math.sin(latitude), 0)
          .applyAxisAngle(north, a.yaw)
          .applyQuaternion(body);
        const ring = crater.current;
        if (ring) {
          up.copy(tycho).applyQuaternion(body);
          ring.visible = !visit.pilot?.cinema && !down && t === 0 && blend === 1 && normal.dot(up) > 0.43;
          ring.position.copy(target).addScaledVector(up, size * 1.002);
          ring.quaternion.setFromUnitVectors(ringAxis, up);

          ring.scale.setScalar(size * (aspect < 0.8 ? 0.067 : 0.044));
        }
      }
      if (blend < 1 && track.fromNormal.lengthSq()) {
        rotation.setFromUnitVectors(track.fromNormal, normal).slerp(scratch.identity, 1 - blend);
        normal.copy(track.fromNormal).applyQuaternion(rotation);
      }
      track.lastNormal.copy(normal);
      const span = overhead ? MathUtils.smoothstep(a.zoom, .15, 1) : 0;
      // Open the framing as Io moves away. Bound the pullback so that
      // Europa stays legible long after the crossing.
      const separation = caster && target ? target.distanceTo(caster) : 0;
      const distance = caster
        ? Math.max(3 * size, (.48 + Math.min(1.6, separation) * 1.14) * a.zoom / wide)
        : overhead
        ? mix(6 * size / wide, r * 4.1 / Math.min(1, aspect * 1.25), span) * Math.max(1, a.zoom)
        : lunar
        ? size * Math.max(1.85, (3.05 * a.zoom) / wide)
        : target
          ? Math.max(
              2.8 * size,
              (6 * size * a.zoom) / wide,
            )
          : radius;

      if (target) track.offset.subVectors(target, center).multiplyScalar(1 - .7 * span * (1 - t));
      else track.offset.copy(axis).multiplyScalar(offset);
      if (caster && target) {
        const weight = .5 * MathUtils.smoothstep(a.zoom,.15,1) * (1-t) *
          (1-MathUtils.smoothstep(separation,1.15,2.8));
        track.offset.addScaledVector(right.subVectors(caster,target),weight);
      }
      track.offset.lerp(track.from, 1 - blend);
      let range = distance;
      if (target && visit.moonId === 'io' && (visit.view === 'orbit' || stage.toHotSpot) && !visit.pilot?.place.ioPass) {
        // The compressed Io orbit leaves less than a camera length between
        // Io and Jupiter. Ease inward before crossing the cloud deck's
        // tangent plane. Keep the apparent size of Io by widening the lens.
        const outward = right.subVectors(target, center);
        const orbit = outward.length();
        const inward = orbit > 0 ? -normal.dot(outward) / orbit : 0;
        if(inward>0 && orbit>1.12*r){
          const clearance=(orbit-1.12*r)/inward;
          range /= Math.pow(1+Math.pow(range/clearance,6),1/6);
          const floor=2.7*size;
          range = Math.min(distance, Math.max(floor, range));
          framingRatio = Math.sqrt((distance ** 2 - size ** 2) / (range ** 2 - size ** 2));
        }
      }
      track.distance = mix(track.fromDistance, range, blend);
      track.ratio = mix(track.fromRatio, framingRatio, blend);
      framingRatio = track.ratio;
      eye.copy(center).add(track.offset).addScaledVector(normal, track.distance);
    }
    camera.quaternion.setFromRotationMatrix(
      basis.lookAt(normal, origin, alongRings ? up.copy(north).applyQuaternion(equator) : north),
    );
    let pitch = prototype ? surfacePitch(false, 0, planet.id) : 0.26;
    let field = 89;
    const moon = stage.moonId ? getMoonById(stage.moonId) : undefined;
    const satellite = moon && getMoonPosition(moon.id);
    const landing = stage.view === 'surface' && !!moon && !!satellite;
    const relief = prototype && landing && (moon.id === 'moon' || galilean(moon.id));
    if (landing && moon && satellite) {
      // On the parent-facing hemisphere, high enough in latitude to see
      // both the horizon and the parent disk. Fly around the limb on approach.
      focus.copy(satellite);
      gaze.subVectors(center, satellite).normalize();
      up.copy(north).applyQuaternion(getMoonOrientation(moon.id) ?? scratch.identity);
      radial.copy(gaze).multiplyScalar(0.6).addScaledVector(up, 0.8).normalize();
      pitch = prototype ? surfacePitch(true, 0, moon.id) : 0.47;
      field = mix(140, relief ? 96 : 89, wide);
    } else {
      focus.copy(center);
      if (stage.view === 'follow' && satellite) {
        // A moving chase camera. Keep a constant angular separation from
        // the sub-moon point and look directly at the satellite.
        const distance = gaze.subVectors(satellite, center).length();
        gaze.normalize();
        radial.copy(gaze).applyAxisAngle(north, -Math.acos(Math.min(0.99, (r * 1.03) / distance)) + 0.38);
        gaze
          .multiplyScalar(distance)
          .addScaledVector(radial, -1.03 * r)
          .normalize();
        pitch = Math.asin(MathUtils.clamp(gaze.dot(radial), -1, 1));
        field = 80;
      } else {
        radial.copy(site).applyQuaternion(rotationRef.current);
        gaze.copy(heading).applyQuaternion(rotationRef.current);
      }
    }
    if (!returning) stage.cruise = pose?.cruise;
    const cruise = stage.cruise;
    const world = visit.moonId ?? planet.id;
    const meter = visit.pilot?.titanMeter;
    meter?.reset();
    // A source image holds the observer as well as the orbital clock.
    // Ordinary time controls can still freeze the moons during a flyover.
    if (cruise && pose && !visit.pilot?.photoBrief && !returning && t > 0.999 && !transfer.current) {
      advanceGlance(pose, reduced ? 2 : dt);
      if (world !== 'titan' || !visit.paused) {
        const descending = !!pose.descent || !!pose.shoreRun || !!pose.homeward || !!pose.hop;
        const followingRoute = !!pose.melasLeg && cruise.moving;
        const { east, south } = cruise;
        advanceFlight(world, pose, dt);
        if (followingRoute && !cruise.moving) visit.pilot?.send('settled');
        // A cliff can brake the rig below its requested throttle. Measure
        // actual horizontal travel, including the guided shore approach.
        meter?.travel(cruise.east - east, cruise.south - south, Math.min(dt, 0.1));
        if (descending && !pose.descent && !pose.shoreRun && !pose.homeward && !pose.hop) visit.pilot?.send('settled');
      }

      skyAim.current.yaw = pose.yaw;
      skyAim.current.pitch = pose.pitch;
    }
    if (cruise) {
      orientFlight(cruise, radial, gaze);
      if (cruise.peak) pitch += cruise.slope;
    }
    if (visit.pilot?.surfaceFootprint && t === 1 && !transfer.current && !returning) {
      const frame = landing ? getMoonOrientation(moon.id) : rotationRef.current;
      if (frame) up.copy(radial).applyQuaternion(local.copy(frame).invert()).normalize()
        .toArray(visit.pilot.surfaceFootprint);
    }
    const time = timeRef.current;
    const observerSite = pose?.eclipse ? lenses[pose.eclipse].site : undefined;
    if (pose?.dated && (datedFrame.current?.time !== time || datedFrame.current.site !== observerSite))
      datedFrame.current = { time, site: observerSite, sky: tychoSky(loadedEngine(), time, observerSite) };
    const sky = pose?.dated ? datedFrame.current?.sky : undefined;
    if (pose?.eclipse && sky) {
      // An eclipse preset can change sites. Cut between sites, but ease
      // magnification and composition together at a single observing site.
      const shot = replayLens.current;
      const ease = !reduceMotion && shot.lens === pose.eclipse && !pose.manual;
      const approach = (from: number, to: number) =>
        ease && Math.abs(from - to) > 0.00001 ? MathUtils.damp(from, to, 15, dt) : to;
      shot.lens = pose.eclipse;
      skyAim.current.zoom = shot.zoom = approach(shot.zoom, pose.zoom);
      skyAim.current.pitch = shot.pitch = approach(shot.pitch, pose.pitch);
      const bearing = eclipseBearing(pose, sky.sun, shot.zoom);
      skyAim.current.yaw = pose.yaw + bearing.yaw;
      pitch = bearing.pitch;
      field = eclipseField(pose.eclipse, aspect);
    } else replayLens.current.lens = '';
    if (pose && landing && moon?.id === 'europa' && !cruise && !pose.manual) {
      pitch = europaPitch(framing.current);
    }
    // Titan uses a separate metre-scale camera for its local terrain.
    // Keep its orbital handoff in globe units, even on high ridges.
    // Sample the rendered triangle under the eye in the rotating planet frame.
    const altitude = terrain && !waiting
      ? r * (1 + groundHeight(toSite(up.copy(radial).applyQuaternion(local.copy(rotationRef.current).invert()), right), terrain)
        + (cruise?.height ?? .00078))
      : cruise && moon?.id !== 'titan'
      ? (landing ? moonVisualRadius(moon.diameter) : r) * (1 + cruise.height)
      : landing && moon
        ? (visit.pilot?.place.ioPass && moon.id === 'io' ? transitRadius : moonVisualRadius)(moon.diameter) *
          (moon.shape === 'irregular' ? 1.45 : relief ? eyeHeight(moon.id) : 1.006)
        : r * 1.03;
    right.subVectors(eye, focus);
    const range = right.length();
    right.normalize();
    // Keep the selected detection in view until the close terrain fills
    // the frame. Use the same path in reverse when leaving the site.
    const align = terrain || descending || stage.toHotSpot ? MathUtils.smootherstep(t, 0, 0.39) : t;
    rotation.setFromUnitVectors(right, radial).slerp(scratch.identity, 1 - align);
    // Ease through the last few kilometres above the floor instead of
    // spending most of the descent far outside the globe.
    // A near-constant fractional change in clearance leaves time to
    // resolve the mosaic and the local terrain before lifting our gaze.
    const approachRange = stage.toHotSpot
      ? altitude + (range - altitude) * (Math.exp(-7 * t) - Math.exp(-7)) / (1 - Math.exp(-7))
      : terrain || descending
      ? altitude + (range - altitude) * (1 - t) ** 5
      : range * Math.pow(altitude / range, t);
    camera.position.copy(focus).addScaledVector(right.applyQuaternion(rotation), approachRange);
    gaze.addScaledVector(radial, -gaze.dot(radial)).normalize();
    if (terrain === 'mars' && pose) pose.sunAboveHorizon = radial.dot(axis) > 0;
    const ringView = visit.pilot?.ringView;
    if (ringView && !returning && t === 1 && !transfer.current)
      ringView.observe(radial, altitude / r, local.copy(rotationRef.current).invert());
    if ((landing || (ringView && pose?.pan?.rings) || (terrain === 'mars' && pose?.pan?.solar)) && pose?.pan && !returning && t === 1 && !transfer.current) {
      const destination = pose.pan.target ? getMoonPosition(pose.pan.target) : center;
      if (pose.pan.rings && ringView) {
        const sight = right.copy(ringView.sight).applyQuaternion(rotationRef.current);
        const lift = Math.min(.28, Math.asin(MathUtils.clamp(radial.dot(sight), 0, 1)) * .55);
        panToBody(pose, radial, gaze, sight, pitch + lift, reduced ? 2 : dt);
      } else if (pose.pan.solar) {
        // Put the Sun above center to keep a strip of landscape in the shot.
        // Follow the current lens without changing magnification or course.
        const half = MathUtils.degToRad(MathUtils.clamp(field * framing.current, 2, 124) / 2);
        const lift = Math.min(Math.atan(.54 * Math.tan(half)), Math.asin(MathUtils.clamp(radial.dot(axis), 0, 1)) * .78);
        panToBody(pose, radial, gaze, axis, pitch + lift, reduced ? 2 : dt);
      } else if (destination) panToBody(pose, radial, gaze, right.subVectors(destination, camera.position).normalize(), pitch, reduced ? 2 : dt);
      skyAim.current.yaw = pose.yaw;
      skyAim.current.pitch = pose.pitch;
    }
    gaze.applyAxisAngle(radial, skyAim.current.yaw);
    right.crossVectors(gaze, radial).normalize();
    const limit = prototype ? Math.PI / 2 : 1.48;
    gaze.applyAxisAngle(right, MathUtils.clamp(pitch + skyAim.current.pitch, -limit, limit));
    if (landing && visit.pilot?.place.feature === 'io-transit' && t > 0 && t < 1) {
      // Keep Jupiter in view through the lift. The normal descent points
      // down at the landing site, which would lose the entire crossing.
      eye.copy(center).addScaledVector(tracking.current.offset, 1 - MathUtils.smoothstep(t, 0, .55));
      camera.quaternion.setFromRotationMatrix(basis.lookAt(camera.position, eye, north));
    } else if (landing) {
      rotation.setFromRotationMatrix(basis.lookAt(camera.position, focus, north));
      camera.quaternion.slerp(rotation, MathUtils.smoothstep(t, 0, 0.45));
    }
    // Retain the horizontal right axis even at zenith and nadir, where
    // lookAt with the local vertical as up would have an ambiguous roll.
    up.crossVectors(right, gaze).normalize();
    rotation.setFromRotationMatrix(basis.makeBasis(right, up, gaze.negate()));
    camera.quaternion.slerp(
      rotation,
      stage.toHotSpot ? MathUtils.smoothstep(t, 0.38, 0.94) : descending ? MathUtils.smoothstep(t, 0.57, 0.89) : landing ? MathUtils.smoothstep(t, 0.36, 1) : t,
    );
    camera.near = landing || terrain ? mix(0.001, 0.00004, MathUtils.smoothstep(t, 0.72, 1)) : 0.001;
    const optical = visit.view === 'orbit' ? framing.current : 1;
    const surfaceZoom =
      !pose || pose.eclipse || visit.view === 'orbit' ? skyAim.current.zoom : framing.current;
    camera.fov = mix(50 * optical, MathUtils.clamp(field * surfaceZoom, pose ? 2 : 32, 124), t);
    if (framingRatio > 1)
      camera.fov = MathUtils.radToDeg(2*Math.atan(framingRatio*Math.tan(MathUtils.degToRad(camera.fov/2))));
    if (context > 0) {
      frameSolar(camera, center, source, aspect, zoom, radius, a.yaw, a.pitch);
    }
    if (system) {
      camera.position
        .copy(normal)
        .multiplyScalar((66 * a.zoom) / wide)
        .add(source);
      camera.lookAt(source);
      focus.copy(source);
    }
    const leg = transfer.current;
    if (leg && !reduced) {
      const previous = MathUtils.smootherstep(leg.elapsed, 0, 1.55);
      leg.elapsed += dt;
      const u = MathUtils.smootherstep(leg.elapsed, 0, 1.55);
      const departure = leg.source && getMoonPosition(leg.source);
      eye.copy(departure || center).add(leg.offset);
      // Rise above the orbital plane to clear intervening bodies.
      const mid = 4 * u * (1 - u);
      const lift = leg.crossing
        ? Math.min(3.4 * r, eye.distanceTo(camera.position) * 0.85)
        : Math.min(1.5 * r, eye.distanceTo(camera.position) * 0.48);
      // Preserve the moon's bearing in the sky camera before lifting the
      // eye. On return the sky has continued moving during the visit.
      const subject = leg.cloudMoon && getMoonPosition(leg.cloudMoon);
      if (subject) {
        if (leg.cloudRay) gaze.copy(leg.cloudRay);
        else gaze.subVectors(subject, camera.position).normalize()
          .applyQuaternion(rotation.copy(camera.quaternion).invert());
      }
      camera.position.lerp(eye, 1 - u).addScaledVector(north, mid * lift);
      right.subVectors(camera.position, center);
      const clearance = leg.cloudMoon ? 1.006 : 1.03;
      if (right.length() < clearance * r) camera.position.copy(center).add(right.setLength(clearance * r));
      let turning = false;
      if (subject) {
        // Ease the local ray toward screen center. Blending world-space
        // orientations alone can swing the moon outside a narrow viewport.
        const lock = MathUtils.smoothstep(visit.view === 'orbit' ? u : 1 - u, 0, .32);
        rotation.setFromUnitVectors(gaze, right.set(0, 0, -1)).slerp(scratch.identity, 1 - lock);
        gaze.applyQuaternion(rotation);
        rotation.copy(leg.orientation).slerp(camera.quaternion, u);
        gaze.applyQuaternion(rotation);
        camera.quaternion.setFromUnitVectors(gaze, right.subVectors(subject, camera.position).normalize())
          .multiply(rotation);
      } else if (leg.crossing) {
        const { departureFocus, lastTurn } = leg.crossing;
        // Keep a continuous horizon over the pole. Looking straight at
        // Jupiter with a fixed up axis can flip the camera at zenith.
        // Interpolate the remaining turn from the last frame. Choosing
        // the shortest path from departure afresh can reverse the turn
        // in a single frame as a fast-moving moon passes opposition.
        const step = u === 1 ? 1 : (u - previous) / (1 - previous);
        leg.orientation.slerp(camera.quaternion, step);
        camera.quaternion.copy(leg.orientation);
        gaze.set(0, 0, 1).applyQuaternion(camera.quaternion);
        // Follow a point in Jupiter's frame. Ease the aim from the first
        // moon to Jupiter at the top of the arc, then out to the moving
        // destination. Blending rotations alone can aim into empty space.
        eye.lerpVectors(departureFocus, tracking.current.offset, u).multiplyScalar(1 - mid);
        rotation.setFromUnitVectors(gaze, right.sub(eye).normalize());
        camera.quaternion.premultiply(rotation);
        // At double speed Io can sweep around the limb while we turn.
        // Limit angular speed and follow through until aligned on arrival.
        const limit = MathUtils.degToRad(270) * dt;
        turning = lastTurn.angleTo(camera.quaternion) > limit;
        lastTurn.rotateTowards(camera.quaternion, limit);
        camera.quaternion.copy(lastTurn);
      } else {
        rotation.setFromRotationMatrix(basis.lookAt(camera.position, focus, north));
        rotation.slerp(camera.quaternion, MathUtils.smoothstep(u, 0.42, 1));
        camera.quaternion.copy(leg.orientation).slerp(rotation, MathUtils.smoothstep(u, 0, 0.4));
      }
      camera.fov = mix(leg.fov, camera.fov, u);
      if (leg.crossing) {
        // Make room for both limbs on the way over. A fixed upper target
        // avoids accumulating extra zoom on repeated taps during a turn.
        const portrait = 1 - MathUtils.smoothstep(wide, .45, 1);
        const overviewFov = mix(72, 96, portrait);
        // In portrait the horizontal field is narrowest. Open it sooner,
        // before the departing moon reaches the edge of the screen.
        const widen = mix(mid, 1 - (1 - mid) ** 4, portrait);
        camera.fov = mix(camera.fov, Math.max(camera.fov, overviewFov), widen);
      }
      camera.near = 0.00004;
      if (u === 1 && !turning) transfer.current = null;
    } else transfer.current = null;
    if (ringView && t === 1 && !leg && !returning)
      ringView.heading.set(0,0,-1).applyQuaternion(camera.quaternion).applyQuaternion(local.copy(rotationRef.current).invert());
    if (visit.view === 'sky' && t === 1 && !leg)
      visit.pilot?.cloudSky?.observe(camera.position, radial, camera.quaternion, getMoonPosition);
    if (visit.pilot?.reportHorizon && landing && t === 1 && !leg) {
      const diskRadius = visit.pilot.jupiterDisk?.update(camera.position, center, r, dt, !!reduced) ?? r;
      const skyMeter = visit.pilot.galileanSky;
      if (skyMeter) {
        skyMeter.frame(camera.position, radial, camera.quaternion, center, diskRadius, scene, axis);
        for (const id of skyMeter.companions) {
          const position = getMoonPosition(id);
          const radius = visit.pilot.place.ioPass && id === 'io' ? transitRadius : moonVisualRadius;
          const shown = visit.pilot.jupiterDisk?.companion(id);
          if (position) skyMeter.record(id, shown?.center ?? position, shown?.radius ?? radius(getMoonById(id)!.diameter));
        }
      }
      const band = horizonBand(right.subVectors(center, camera.position).dot(radial), diskRadius);
      if (band !== visit.pilot.horizon) visit.pilot.reportHorizon(band);
    }
    const offsetFromEuropa = siteOffset;
    const cone = sightline.current;
    const observer = scratch.observer;
    if (offsetFromEuropa && satellite && moon && visit.pilot) {
      observer.fromArray(offsetFromEuropa).multiplyScalar(moonVisualRadius(moon.diameter))
        .applyQuaternion(getMoonOrientation(moon.id) ?? scratch.identity).add(satellite);
      const meter = visit.pilot.galileanSky;
      if (eclipseOffset && meter) {
        // Local eclipse answers belong to the marked observer, never to
        // the orbit camera or its current direction of view.
        meter.frame(observer, up.subVectors(observer,satellite).normalize(), scratch.identity, center, r, scene, axis);
        for (const id of meter.companions) {
          const position = getMoonPosition(id);
          if (position) meter.record(id,position,moonVisualRadius(getMoonById(id)!.diameter));
        }
      }
      if (cone) {
        placeSightline(cone, observer, center, r, visit.pilot.cinema ? 0 : 1 - MathUtils.smoothstep(t, 0, .35));
      }
    } else observer.copy(camera.position);
    const path = shadowPath.current, secondPath = europaPath.current;
    if (path) path.visible = false;
    if (secondPath) secondPath.visible = false;
    const pilot = visit.pilot;
    if (pilot && (path || pilot.reportCrossing) && (offsetFromEuropa || (landing && t === 1)) && !leg) {
      const io = getMoonPosition('io'), europa = getMoonPosition('europa');
      if (io && europa) {
        const fade = cone?.visible ? cone.material.uniforms.fade.value : 0;
        const trace = pilot.place.trace;
        const hit = traceShadow(path, io, scratch.shadowHit, center, axis, r, 'io',
          fade * (trace === 'io' ? 2.8 : trace ? .52 : 1.4));
        const second = traceShadow(secondPath, europa, scratch.europaHit, center, axis, r, 'europa',
          fade * (trace === 'europa' ? 2.1 : trace ? .42 : 1));
        if (pilot.reportCrossing) {
          const contact = diskContact(right.subVectors(io, observer), up.subVectors(center, observer), transitRadii.io, r);
          const { status, stop } = transitReading(contact, hit, second, center, observer);
          if (pilot.ioCrossing !== status) pilot.reportCrossing(status, stop);
        }
      }
    }
    if (returnPin.current) {
      const pin = returnPin.current;
      pin.visible = false;
      const site = pilot && returnSite(pilot);
      const id = pilot?.place.moon;
      const frame = id ? getMoonOrientation(id) : rotationRef.current;
      const origin = id ? satellite : center;
      if (site && frame && origin && visit.view === 'orbit' && !leg && t < .2 && context < .35) {
        const size = id && moon ? moonVisualRadius(moon.diameter) : r;
        const scale = id && resonant(id) ? pilot.alignmentClock?.figures[id].stretch ?? 1 : 1;
        // The tidal illustration stretches local X while conserving volume.
        // Transform the point by the scale and the normal by its inverse.
        const cross = 1 / Math.sqrt(scale);
        up.fromArray(site);
        pin.position.set(up.x * scale, up.y * cross, up.z * cross)
          .applyQuaternion(frame).multiplyScalar(size).add(origin);
        up.set(up.x / scale, up.y / cross, up.z / cross).normalize().applyQuaternion(frame);
        right.subVectors(camera.position, pin.position);
        const range = right.length();
        pin.visible = right.normalize().dot(up) > .12;
        // Lift along the sightline so the near limb cannot slice the ring.
        pin.position.addScaledVector(right, size * .18);
        const unit = 2 * (range - size*.18) * Math.tan(camera.fov * Math.PI / 360) / gl.domElement.clientHeight;
        pin.scale.setScalar(Math.min(.18*size, unit*11)*(1-MathUtils.smoothstep(t,0,.2))*
          (1-MathUtils.smoothstep(context,0,.35)));
        pin.quaternion.copy(camera.quaternion);
      }
    }
    if (beacon.current) {
      const pin = beacon.current;
      const preview = visit.pilot?.landingPreview;
      pin.visible = false;
      if (!visit.pilot?.cinema && moon && satellite && (preview || (landing && stage.point && t < 0.76))) {
        const size = moonVisualRadius(moon.diameter);
        if (preview) radial.fromArray(preview).applyQuaternion(getMoonOrientation(moon.id) ?? scratch.identity);
        pin.position.copy(satellite).addScaledVector(radial, size);
        pin.visible = right.subVectors(camera.position, pin.position).dot(radial) > 0;
        pin.quaternion.copy(camera.quaternion);
        // Lift the billboard along its sightline so the globe cannot cut
        // through half of the ring as a site approaches the limb.
        const lift = Math.min(size * 0.38, right.length() * 0.25);
        pin.position.addScaledVector(right.normalize(), lift);
        const marker = stage.toHotSpot ? .065 * (1 - MathUtils.smoothstep(t,.08,.44)) : .065 * (1 - t);
        pin.scale.setScalar(size * marker);
      } else if (stage.point && visit.view === 'sky' && t < 0.76 && !visit.pilot?.cinema) {
        pin.visible = true;
        pin.position.copy(center).addScaledVector(radial, r * 1.018);
        pin.quaternion.copy(camera.quaternion);
        pin.scale.setScalar(r * 0.085 * (1 - t));
      }
    }
    titan.current.amount = landing && moon.id === 'titan' ? MathUtils.smoothstep(t, 0.42, 1) : 0;
    titan.current.reportDragonfly = visit.pilot?.reportDragonfly;
    titan.current.inspection = pose?.dragonfly;
    titan.current.instant = reduced;
    titan.current.field = MathUtils.clamp((wide < 0.8 ? 86 : 68) * surfaceZoom, 3, 112);
    titan.current.pitch = MathUtils.clamp(-0.095 + skyAim.current.pitch, -Math.PI / 2, Math.PI / 2);
    titan.current.yaw = skyAim.current.yaw;
    if (meter && titan.current.amount === 1 && !pose?.dragonfly && !transfer.current)
      meter.place(!!pose?.mare, skyAim.current.yaw, cruise, titan.current.pitch);
    titan.current.cruise = cruise;
    titan.current.descending = !!pose?.descent;
    if (!returning) titan.current.mare = pose?.mare;
    titan.current.paused = visit.paused || (reduceMotion && !composing);
    intendedFov.current = camera.fov;
    const goal = landing ? MathUtils.smoothstep(t, 0.5, 1) : 0;
    strength.current = reduced ? goal : MathUtils.damp(strength.current, goal, 10, dt);
    // Start the split projection with identical lenses so the terrain
    // doesn't jump when the approaching moon moves into the foreground.
    const proximity = relief
      ? 1 -
        MathUtils.smoothstep(
          camera.position.distanceTo(satellite) / moonVisualRadius(moon.diameter),
          1.08,
          1.4,
        )
      : 1;
    const amount = strength.current < 0.001 ? 0 : strength.current * proximity;
    const target = camera.fov + amount * MathUtils.smoothstep(camera.fov, 45, 92) * (8 + 8 * (1 - wide));
    // Keep the low Sun and high Earth in frame together on portrait screens.
    const portrait = pose?.dated
      ? MathUtils.smoothstep(1 - aspect, 0, 0.5) * MathUtils.smoothstep(target, 100, 130)
      : 0;
    // Fit the departing Io beside Jupiter on narrow screens. Widen the
    // projected sky only at wide angles, leaving close-up lenses alone.
    const transitSky = pilot?.place.feature === 'io-transit'
      ? amount * (1 - MathUtils.smoothstep(aspect, .45, .78)) * MathUtils.smoothstep(target, 70, 105)
      : 0;
    camera.fov = configureLens(lens, target + 18 * portrait + transitSky * Math.min(50, 160 - target), aspect, amount);
    // The telephoto skyline is about 530 m away. Keep it at native 2 m
    // spacing even when its tiles would normally switch to coarse geometry.
    camera.userData.terrainDetailMeters = pose?.eclipse === 'telephoto' ? 640 : 0;
    camera.userData.floorView = descending && t > 0.8;
    camera.userData.groundId = relief && amount ? moon.id : undefined;
    const rise = visit.pilot?.rise;
    if (rise) {
      const europa = getMoonPosition('europa');
      const orientation = getMoonOrientation('europa');
      if (europa && orientation && rise.frame(camera, lens, center, europa, orientation, dt, visit.paused))
        visit.pilot?.finishRise?.();
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const clock = pose?.sunrise;
    const timed = pose?.dated;
    const dawn = (clock || timed) && descending && t >= 0.99 && satellite;
    if (eclipseDisc.current) eclipseDisc.current.visible = false;
    if (skyEarth.current) skyEarth.current.visible = false;
    camera.userData.tychoDawn = undefined;
    if (dawnDisc.current) dawnDisc.current.visible = !!dawn;
    if (dawn && satellite && dawnDisc.current) {
      const body = getMoonOrientation('moon') ?? scratch.identity;
      let angle = 0;
      let angularRadius = MathUtils.degToRad(0.266);
      morning.current.sky = undefined;
      if (sky && skyEarth.current) {
        morning.current.sky = sky;
        angle = sky.sun.altitude;
        angularRadius = sky.sun.radius;
        morning.current.direction.copy(sky.sun.direction).applyQuaternion(body);
        const globe = skyEarth.current;
        globe.visible = true;
        globe.position
          .copy(camera.position)
          .addScaledVector(up.copy(sky.earth.direction).applyQuaternion(body), 0.024);
        globe.scale.setScalar(0.024 * Math.sin(sky.earth.radius));
        globe.quaternion.copy(body).multiply(sky.orientation);
        const mask = eclipseDisc.current;
        if (mask && sky.sun.direction.angleTo(sky.earth.direction) < 3 * sky.earth.radius) {
          globe.visible = dawnDisc.current.visible = false;
          mask.visible = true;
          mask.position.copy(globe.position);
          mask.quaternion.setFromUnitVectors(ringAxis, up.negate());
          const radius = Math.tan(sky.earth.radius);
          mask.scale.setScalar(0.024 * radius * 12);
          up.copy(morning.current.direction).applyQuaternion(rotation.copy(mask.quaternion).invert());
          const uniforms = (mask.material as ShaderMaterial).uniforms;
          uniforms.sunCenter.value.set(up.x, up.y).divideScalar(-up.z * radius);
          uniforms.sunRadius.value = Math.tan(sky.sun.radius) / radius;
          uniforms.sunlight.value = sky.sunlight;
          uniforms.nightMap.value = night;
          uniforms.earthTan.value = radius;
          uniforms.earthFromDisc.value.makeRotationFromQuaternion(
            rotation.copy(globe.quaternion).invert().multiply(mask.quaternion),
          );
        }
      } else if (clock) {
        angle = advanceSunrise(clock, visit.paused ? 0 : Math.min(0.25, dt));
        morningSun(angle, 0, morning.current.direction).applyQuaternion(body);
      }
      // Lift the shadows in the backlit slope shot without clipping its sunlit edges.
      morning.current.shadowGain = pose?.eclipse === 'telephoto' ? 4 : 1;
      morning.current.angle = angle;
      axis.copy(morning.current.direction);
      camera.userData.tychoDawn = morning.current;
      const disc = dawnDisc.current;
      disc.position.copy(camera.position).addScaledVector(axis, 0.04);
      disc.quaternion.setFromUnitVectors(ringAxis, up.copy(axis).negate());
      disc.scale.setScalar(0.04 * Math.tan(angularRadius) * 64);
      (disc.material as ShaderMaterial).uniforms.altitude.value = angle;
    }
    const lamp = light.current;
    lamp.position.copy(center).addScaledVector(axis, 10);
    lamp.target.position.copy(center);
    lamp.target.updateMatrixWorld();
    // Compress exposure for readable textures. Only the HUD reports raw flux.
    lamp.intensity = system ? 0 : dawn ? 11 : 7 * Math.pow(flux, 0.23) + 3 * context;
    const approach = MathUtils.smoothstep(t, 0.7, 1);
    const distance = mix(4.1, 65, approach) * r;
    // In orbit use a diagram-sized source. Over the limb magnify the
    // apparent solar diameter equally across worlds, preserving 1 / AU.
    const disk = mix(
      0.56 * r * Math.pow(au, -0.16) * Math.max(reveal.current, t),
      (distance * 0.056) / au,
      approach,
    );
    // Some atmospheres draw the Sun on the parallel lighting ray.
    const glint = planet.id === 'uranus' && !!visit.pilot && !stage.moonId && approachRange < r * 1.06;
    sun.current.visible = !glint && !((terrain === 'venus' || terrain === 'mars') && t > .8) && !dawn && (system || reveal.current > 0.01 || t > 0.01);
    sun.current.position.copy(center).addScaledVector(axis, distance);
    // Parallel light reaches every moon along the same axis. At this
    // compressed range a planet-centered disk would drift off that ray
    // as the observer moves between the moons, mistiming eclipse contacts.
    if (landing && moon && galilean(moon.id))
      sun.current.position.lerp(camera.position, approach).addScaledVector(axis, distance * approach);
    sun.current.quaternion.copy(camera.quaternion);
    sun.current.scale.set(disk / 2, disk / 2, disk * 0.16);
    if (system || context > 0) {
      sun.current.visible = true;
      sun.current.position.copy(source);
      sun.current.scale.setScalar(system ? 1 : context);
    }
    const beam = rays.current;
    beam.visible = !context && !system && reveal.current > 0.01 && t < 0.4;
    if (beam.visible && beamMaterial.current) {
      const { uniforms } = beamMaterial.current;
      beam.position.copy(sun.current.position).addScaledVector(axis, -3.15 * r);
      normal.setFromMatrixColumn(camera.matrixWorld, 2);
      up.crossVectors(normal, axis).normalize();
      normal.crossVectors(axis, up).normalize();
      beam.quaternion.setFromRotationMatrix(basis.makeBasis(axis, up, normal));
      beam.scale.set(6.3 * r, 1.45 * r, 1);
      uniforms.opacity.value = reveal.current * (1 - MathUtils.smoothstep(t, 0, 0.4));
      if (!reduced && !visit.paused) uniforms.elapsed.value += dt;
    }
  }, -1);

  // The local Titan pass at priority 3 fills the viewport. Avoid resolving
  // the orbit MSAA target and blooming a sky that will be painted over.
  // Use this frame's landing blend so a reversal never reveals a blank sky.
  useFrame((_, dt) => {
    if (!titanOrbit?.current) return;
    if (titan.current.amount === 1 && !gl.xr.isPresenting) {
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      return;
    }
    const auto = gl.autoClear;
    try {
      gl.autoClear = true;
      titanOrbit.current.render(dt);
    } finally {
      gl.autoClear = auto;
    }
  }, titanOrbit ? 1 : 0);
  return (
    <>
      {eclipseOffset ? (
        <group visible={!visit.pilot?.cinema}>
          <EclipseGuide flight={flight} offset={eclipseOffset} radius={moonVisualRadius(getMoonById('io')!.diameter)} />
        </group>
      ) : siteOffset && (
        <EuropaSightline sightline={sightline} shadow={shadowPath} europaShadow={europaPath} />
      )}
      {planet.id === 'saturn' && <TitanLandscape onLandscapeDrawn={onLandscapeDrawn} drive={visit.pilot?.drive} crossing={crossing} sound={crossing ? undefined : visit.pilot?.titanSound} view={titan} shower={visit.pilot?.shower} clock={visit.pilot?.seaClock} />}
      {prototype && (
        <mesh ref={crater} visible={false}>
          <ringGeometry args={[0.86, 1, 64]} />
          <meshBasicMaterial
            color="#ffd18b"
            transparent
            opacity={0.92}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      {prototype && (
        <mesh name="Return to departure site" ref={returnPin} visible={false}>
          <ringGeometry args={[.57, 1.12, 48]} />
          <meshBasicMaterial color="#291605" toneMapped={false} depthWrite={false} />
          <mesh renderOrder={1}>
            <ringGeometry args={[.69, 1, 48]} />
            <meshBasicMaterial color="#ffd387" toneMapped={false} depthWrite={false} />
          </mesh>
        </mesh>
      )}
      {prototype && (
        <mesh ref={beacon} visible={false}>
          <ringGeometry args={[0.69, 1, 48]} />
          <meshBasicMaterial color="#ffd387" toneMapped={false} />
        </mesh>
      )}
      {orbitView && !visit.pilot?.cinema && <SolarOrbitGuide planet={planet} amount={guide} />}
      {system && <pointLight intensity={7} decay={0} />}
      <ambientLight ref={ambient} intensity={0.24} color="#b5d1ff" />
      <directionalLight ref={light} color="#fff6ea" />
      <mesh ref={eclipseDisc} visible={false} userData={{ dawnDisc: true }}>
        <planeGeometry />
        <shaderMaterial
          vertexShader={vertex}
          uniforms={eclipseUniforms}
          transparent
          depthWrite={false}
          fragmentShader={eclipseFragment}
        />
      </mesh>
      <mesh ref={skyEarth} visible={false} userData={{ dawnDisc: true }}>
        <sphereGeometry args={[1, 64, 48]} />
        <meshStandardMaterial key={earthTexture?.uuid} map={earthTexture} roughness={1} />
      </mesh>
      <mesh ref={dawnDisc} visible={false} userData={{ dawnDisc: true }}>
        <planeGeometry />
        <shaderMaterial
          vertexShader={vertex}
          uniforms={flare}
          transparent
          depthWrite={false}
          fragmentShader={`
            varying vec2 tex;
            uniform float altitude;
            void main(){
              float r=length(tex-.5)*64.;
              float disk=1.-smoothstep(.92,1.08,r);
              float glare=smoothstep(5.45,5.95,altitude)*(.88*exp(-max(0.,r-1.)*.48)+.22*exp(-r*.092));
              gl_FragColor=vec4(1.,.99,.94,min(1.,disk+glare*(1.-smoothstep(22.,32.,r))));
            }
          `}
        />
      </mesh>
      <group ref={sun}>
        <SunMesh paused={reduced || visit.paused} showLabel={false} />
        <mesh>
          <planeGeometry args={[12, 12]} />
          <shaderMaterial vertexShader={vertex} fragmentShader={glow} transparent depthWrite={false} />
        </mesh>
      </group>
      <mesh ref={rays}>
        <planeGeometry />
        <shaderMaterial
          ref={beamMaterial}
          uniforms={scratch.uniforms}
          vertexShader={vertex}
          fragmentShader={beams}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
