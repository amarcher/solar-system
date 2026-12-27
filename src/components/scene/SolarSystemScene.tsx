import { planetPreview } from './planetPreview';
import { flightEntry, riseLink, type FlightEntry } from '../../features/pilot/flightEntry';
import {Descent} from '../../features/venus/descent';
import {VenusLayer} from '../../features/venus/Venus';
import {BlueDot} from '../../features/dot/model';
import {DotLayer} from '../../features/dot/BlueDot';
import {Passage} from '../../features/neptune/passage';
import {EncounterLayer} from '../../features/neptune/Encounter';
import {Seasons} from '../../features/seasons/model';
import {SeasonLayer} from '../../features/seasons/Seasons';
import {Dawn} from '../../features/mercury/dawn';
import {SunriseLayer} from '../../features/mercury/Sunrise';
import {Dive} from '../../features/ocean/dive';
import { useOceanPreparation } from '../../features/ocean/useOceanPreparation';
import { useEntryIce } from '../../features/pilot/useEntryIce';
import { EntryIce } from '../../features/pilot/entryIceContext';
import {OceanLayer} from '../../features/ocean/Ocean';
import {PlumeLayer} from '../../features/plumes/Enceladus';
import {Plumes} from '../../features/plumes/model';
import { JupiterLayer } from '../../features/interior/JupiterModel';
import { EdgeLayer } from '../../features/rings/RingIce';
import { GaiaLayer } from '../../features/gaia/GaiaLayer';
import { SunsetLayer } from '../../features/sunsets/SunsetLayer';
import {OrionLayer} from '../../features/clipper/OrionWindow';
import {OrionFlyby} from '../../features/clipper/orion';
import {FlybyLayer} from '../../features/clipper/FlybyLayer';
import { MeetingPair } from './labelLayout';
import { JovianMeeting } from './JovianMeeting';
import { EarthSiteContext, type EarthPicker } from './earthSiteContext';
import {VoyagerLayer} from '../../features/voyager/VoyagerLayer';
import { BennuLayer } from '../../features/bennu/BennuLayer';
import { SystemLabels } from './SystemLabels';
import {AtlasLayer} from '../../features/atlas/AtlasLayer';
import { MoonLens } from '../../features/visit/MoonLens';
import type { Destination } from '../../features/visit/picking';
import { ShadowLayer } from '../../features/pilot/ShadowLayer';
import { TideLineup } from '../../features/pilot/TideLineup';
import { VisitRig } from '../../features/visit/VisitRig';
import type { Visit } from '../../features/visit/model';
import { PrepareArrival, PrepareJupiter } from './PrepareJupiter';
import { DeferTextures, usePlanetTexture, useTexturePath } from '../../utils/textures';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { MoonFrame } from '../../features/moonLab/scene';
import { Canvas, events, useThree, useFrame } from '@react-three/fiber';
import { Vector3, Quaternion, ACESFilmicToneMapping, DirectionalLight } from 'three';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import type { Moon, NavigationState, Planet } from '../../types/celestialBody';
import type { Mission } from '../../types/mission';
import { FlightSky, SystemSky } from './CelestialLayers';
import { CelestialBackdrop } from './CelestialBackdrop';
import { SunMesh } from './Sun';
import { PlanetOrbit } from './PlanetOrbit';
import { DebrisBelts } from './DebrisBelts';
import { CameraRig, type CinematicShot } from './CameraRig';
import { RealisticScene } from './RealisticScene';
import { rubinSceneExtent, rubinVisualRadius, type RubinAsteroid } from '../../data/rubinAsteroids';
import { SkyScene } from './SkyScene';
import { TerrestrialRig, type SkyLookRequest } from './TerrestrialRig';
import { AstronomyCtx, useAstronomy } from '../../astronomy/useAstronomy';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { benchmarkEnabled } from '../../performance/benchmark';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { GraphicsRecovery, RecoveryCover, AfterFirstFrame, type GraphicsState } from './GraphicsRecovery';
import { QualityMonitor } from '../../performance/QualityMonitor';
import { InlineTidesOverlay } from '../../lessons/tides/InlineTidesOverlay';
import type { TidesState } from '../../lessons/tides/model';
import { SceneBenchmark } from '../../performance/SceneBenchmark';
import { FocusedSpaceProvider } from '../../sceneLayout/FocusedSpaceProvider';
import { HeliocentricOrigin } from '../../sceneLayout/HeliocentricOrigin';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';

import type { QuasiMoonPlayback } from '../../features/quasiMoon/types';
const QuasiMoonScene = lazy(() => import('../../features/quasiMoon/QuasiMoonScene'));

/**
 * Camera-relative fill light that activates when zoomed into a planet/moon.
 * Provides fill lighting when zoomed into a planet/moon.
 */
function FillLight({ active, moonId, planetId }: { active: boolean; moonId?: string; planetId?: string }) {
  const lightRef = useRef<DirectionalLight>(null);
  const { camera } = useThree();

  useFrame(() => {
    if (lightRef.current && active) {
      // Position the fill light near the camera, offset slightly above and right
      lightRef.current.position.copy(camera.position);
      const moonPosition = moonId ? getMoonPosition(moonId) : null;
      const planetPosition = planetId ? getPlanetPosition(planetId) : getPlanetPosition('sun');
      if (moonPosition) {
        // Close-up illumination follows the observed surface, rather than
        // pointing back toward the Sun at the world's origin.
        lightRef.current.target.position.set(moonPosition.x, moonPosition.y, moonPosition.z);
      } else {
        lightRef.current.position.y += 2;
        lightRef.current.position.x += 1;
        if (planetPosition) lightRef.current.target.position.copy(planetPosition);
        else lightRef.current.target.position.set(0, 0, 0);
      }
      lightRef.current.target.updateMatrixWorld();
    }
  });

  return (
    <directionalLight
      ref={lightRef}
      intensity={active ? (moonId ? 0.8 : 0.3) : 0}
      color="#ffffff"
    />
  );
}

interface SolarSystemSceneProps {
  draft?: import('../../features/journal/riseDraft').DraftControls;
  interior?: import('../../features/interior/jupiter').JupiterSection|Plumes|Dive|Dawn|Descent|Seasons|Passage|BlueDot;
  enteringRings?: boolean;
  ringVisit?: import('../../features/rings/edge').RingVisit;
  mapOpen?: boolean;
  enteringEuropa?: boolean;
  prepareJupiter?: boolean;
  entryScene?: 'kraken' | 'titan' | FlightEntry;
  meetingPlot?: HTMLDivElement | null;
  meeting?: import('../../astronomy/jovianMeetings').Pair;
  stormGuide?: import('../../features/pilot/stormGuide').StormGuide;
  orbitGuide?: React.RefObject<import('../../voice/orbitGuide').PointOrbit | null>;
  dance?:import('../../features/gaia/model').StarDance;
  sunsets?:import('../../features/sunsets/model').Sunsets;
  flyby?:import("../../features/clipper/model").Flyby;
  voyager?:import("../../features/voyager/model").Signal;
  bennu?: import('../../features/bennu/model').Bennu;
  atlas?: import('../../features/atlas/targets').Atlas | null;
  onWide?: (wide:boolean)=>void;
  planets: Planet[];
  moonsByPlanet: Record<string, Moon[]>;
  missions?: Mission[];
  nav: NavigationState;
  onPlanetClick: (planetId: string) => void;
  visit?: { planet: Planet; settings: Visit; navigate: (target: Destination) => void };
  moonGround?: boolean;
  moonFrame?: { state: React.RefObject<MoonFrame | null>; camera: React.ReactElement };
  onMoonClick: (planetId: string, moonId: string) => void;
  onSunClick: () => void;
  showLabels?: boolean;
  showBelts?: boolean;
  showConstellations?: boolean;
  deviceOrientation?: boolean;
  deviceHeadingRef?: React.RefObject<number | null>;
  devicePitchRef?: React.RefObject<number | null>;
  /** Sky mode: turn the view toward this point. */
  framedPlanet?: React.RefObject<string | null>;
  earthPicker?: EarthPicker;
  skyTrip?: import('../../hooks/useSkyTrip').SkyTrip;
  meteorNight?: import('../../astronomy/meteors').MeteorNight;
  skyLift?: import('../../sceneLayout/skyLift').SkyLift;
  skyTarget?: string | null;
  skyLook?: SkyLookRequest | null;
  recordLabels?: boolean;
  recorder?: React.RefObject<import('../../hooks/useSkyMoments').SkyCamera>;
  orreryMission?: Mission;
  /** Rubin Observatory finds shown in the orrery; null hides the layer. */
  rubin?: { asteroids: RubinAsteroid[]; selectedId: string | null; view: 'follow' | 'orbit'; onSelect: (id: string) => void } | null;
  quasiMoon?: QuasiMoonPlayback | null;
  tides?: TidesState | null;
  cinematicShot?: CinematicShot | null;
}

const Photo = lazy(() => import('../../features/journal/Photo'));

const earthFocus: NavigationState = { level: 'planet', planetId: 'earth' };

export function SolarSystemScene(props: SolarSystemSceneProps) {
  const astronomy = useAstronomy();
  const lessonTime = useRef(0);
  // Keep the ordinary clock and navigation intact for Back. Only the scene
  // follows the lesson clock, including the real Earth rotation and Moon.
  // Tycho borrows the Orrery clock while keeping the surface scene mounted.
  const value = props.visit?.settings.pilot ? {...astronomy,mode:'artistic' as const} : props.moonFrame ? { ...astronomy, mode: props.moonGround ? 'sky' as const : 'orrery' as const, moonFrame: props.moonFrame.state, timeRef: lessonTime, rate: 0 } : astronomy;
  return <AstronomyCtx.Provider value={value}>
    <SceneCanvas {...props} nav={props.moonFrame ? earthFocus : props.nav} showLabels={props.moonFrame ? false : props.showLabels} />
  </AstronomyCtx.Provider>;
}

// Invisible tap padding must yield to an actual surface. Otherwise a
// foreground giant can steal a tap on a small planet behind its padding.
const sceneEvents: typeof events = (store) => {
  const center = new Vector3();
  return {
    ...events(store),
    filter: (hits,state) => {
      // Choose the closest projected centre when invisible tap areas overlap.
      // A visible globe still wins, including one behind a giant's padding.
      const distance = (object: typeof hits[number]['object']) => {
        object.getWorldPosition(center).project(state.camera);
        return Math.hypot((center.x-state.pointer.x)*state.size.width,(center.y-state.pointer.y)*state.size.height);
      };
      return hits.sort(({object:a},{object:b})=>{
        const priority=Number(!!a.userData.planetHitArea)-Number(!!b.userData.planetHitArea);
        if(priority || !a.userData.overview || !b.userData.overview)return priority;
        return distance(a)-distance(b);
      });
    },
  };
};

// Subscribe to the same cached maps as the three portraits during
// entry only. If a texture fails, release to the interactive color fallback.
function LineupOpening({ ready, planetReady = true, maxWidth }: {
  ready: () => void;
  planetReady?: boolean;
  maxWidth?: number;
}) {
  // MoonOrbit honors the graphics tier. The separate portrait lineup
  // always uses the default maps, even in smoother motion mode.
  const io = usePlanetTexture('io', { maxWidth });
  const europa = usePlanetTexture('europa', { maxWidth });
  const ganymede = usePlanetTexture('ganymede', { maxWidth });
  return <MapOpening loaded={!!(planetReady && io && europa && ganymede)} ready={ready} />;
}

function MoonOpening({ ready, resonance }: { ready: () => void; resonance?: boolean }) {
  // Wait for the same diffuse map as PlanetMesh. Its optional Hubble
  // overlay can continue to refine the bands on slow connections.
  const { settings } = useGraphicsQuality();
  const jupiter = usePlanetTexture('jupiter', { maxWidth: settings.bodyWidth });
  if (resonance) return <LineupOpening ready={ready} planetReady={!!jupiter} maxWidth={settings.bodyWidth} />;
  return <MapOpening loaded={!!jupiter} ready={ready} />;
}

function MapOpening({ loaded, ready }: { loaded: boolean; ready: () => void }) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setExpired(true), 1800);
    return () => clearTimeout(timeout);
  }, []);
  return expired || loaded ? <AfterFirstFrame ready={ready} /> : null;
}

function SceneCanvas({ draft, framedPlanet, recorder, recordLabels, interior, ringVisit, enteringRings, prepareJupiter, enteringEuropa, mapOpen, entryScene, meeting, meetingPlot, stormGuide, orbitGuide, dance, sunsets,flyby,voyager,bennu, atlas, onWide, visit, moonFrame, planets, moonsByPlanet, missions = [], nav, onPlanetClick, onMoonClick, onSunClick, showLabels: requestedLabels = true, showBelts = false, showConstellations = false, deviceOrientation, deviceHeadingRef, devicePitchRef, earthPicker, skyTrip, skyLift, meteorNight, skyTarget, skyLook = null, orreryMission, rubin = null, tides = null, cinematicShot = null, quasiMoon = null }: SolarSystemSceneProps) {
  // A drag that loops back to its origin still generates a browser click.
  // Track the whole gesture before R3F dispatches that click to a globe.
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  // Keep the simulation mounted behind direct links. Only defer maps on
  // first entry, so a return from orbit never discards already visible maps.
  const [initialEntry, setInitialEntry] = useState(!!entryScene);
  // Only a document launch needs a static Saturn frame. In-app arrivals
  // keep their live approach, including the crossing from Kraken Mare.
  const [ringOpening, setRingOpening] = useState(() => {
    const id = document.getElementById('root')?.dataset.flightEntry;
    return id === 'pan-wakes' || id === 'ring-approach' ? id : undefined;
  });
  if (ringOpening && !enteringRings && !ringVisit) setRingOpening(undefined);
  // A gallery launch clears the visit while the new pilot loads. Keep
  // the same first frame as a direct link until its replacement draws.
  const flight = flightEntry(entryScene);
  const [pendingFlight, setPendingFlight] = useState(flight);
  const opening = !visit ? flight : pendingFlight === flight ? pendingFlight : undefined;
  if (pendingFlight !== opening) setPendingFlight(opening);
  const openingCover = useRef<HTMLDivElement>(null);
  const deferOrbitMaps = !!entryScene;
  const pilot = visit?.settings.pilot;
  const [savedPhoto, setPhotoPath] = useState(() => location.search.endsWith('&compose=photo')
    ? location.pathname + location.search.slice(0, -'&compose=photo'.length) : undefined);
  const renderer = useRef<import('@react-three/fiber').RootState['get'] | null>(null);
  const [graphics, setGraphics] = useState<GraphicsState>('ready');
  const lost = graphics === 'lost';
  const [manual, setManual] = useState(false);
  const photoPath = draft ? riseLink : savedPhoto;
  const mapCovered = mapOpen && !photoPath;
  const [output, resize] = useState<{ width: number; height: number }>();
  const site = pilot?.place;
  const dive = interior instanceof Dive ? interior.body : undefined;
  // Previous stop clears the old pilot before its replacement is mounted.
  // Keep both terrain sets through that render, then follow the actual site.
  const nearby = interior instanceof Plumes ? 'enceladus' : site?.moon ?? (enteringEuropa ? 'europa' : undefined);
  const oceanCache = useOceanPreparation(nearby, dive);
  const entryIce = useEntryIce(dive === 'europa' || nearby === 'europa', dive === 'europa');
  const lineup = site?.feature === 'tide-lineup' ? pilot?.alignmentClock : undefined;
  const lunarLighting = pilot?.aim.sunrise || pilot?.aim.dated;
  const onTitan = site?.level === 'surface' && site.moon === 'titan';
  const titanBackdrop = onTitan ? pilot?.aim.mare ? 'kraken' : 'titan' : undefined;
  const orbitEffects = useRef<import('postprocessing').EffectComposer>(null);
  const drawOrbit = !interior && !ringVisit && !pilot?.shadowView;
  const titanPass = onTitan && visit?.planet.id === 'saturn' && drawOrbit;
  const covered = initialEntry && deferOrbitMaps && (!visit || onTitan);
  // The gallery closes before the lazy pilot publishes its first visit.
  // Hold the matching landscape over the orbit view on every new launch.
  // A live pilot handles its own moon-to-moon flights without this cover.
  const target = entryScene === 'kraken' || entryScene === 'titan' ? entryScene : undefined;
  const landscapeCover = useRef<HTMLDivElement>(null);
  const [arrival, setArrival] = useState(target);
  const poster = !visit ? target : onTitan && arrival === target ? arrival : undefined;
  if (poster !== arrival) setArrival(poster);
  function revealLandscape() {
    const cover = landscapeCover.current;
    const remove = () => setArrival(current => current === poster ? undefined : current);
    // Inspection links open beside the craft. Blend from the wide dune
    // poster only once the terrain pass has actually drawn the landing site.
    if (!cover || !pilot?.aim.dragonfly || !cover.animate) return remove();
    if (cover.getAnimations().length) return;
    const fade = cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
    fade.onfinish = remove;
  }
  // Begin decoding the inline globe before the canvas mounts. Only a
  // direct planet link starts here, never a flight from another scene.
  const [landing] = useState(() => {
    if (nav.level !== 'planet' || !planetPreview(nav.planetId) ||
        location.pathname !== '/planets/' + nav.planetId || location.hash) return null;
    // Social referrals still open on the planet. A shot, lesson or saved
    // viewpoint supplies its own framing and should never inherit ours.
    const keys = Array.from(new URLSearchParams(location.search).keys());
    return keys.every(key => /^(utm_.*|fbclid|igsh|igshid|gclid)$/i.test(key)) ? nav : null;
  });
  const directPlanet = landing === nav ? landing.planetId : undefined;
  useTexturePath(directPlanet ? planetPreview(directPlanet) : '');
  const [firstLight, setFirstLight] = useState(() => !!document.getElementById('root')?.hasAttribute('data-first-light'));
  const showLabels = requestedLabels && !covered && !poster && !opening;
  const deferring = !!(initialEntry && deferOrbitMaps && (covered || lineup || lunarLighting));
  useEffect(() => {
    if (initialEntry && !deferring) setInitialEntry(false);
  }, [initialEntry, deferring]);
  function revealFlight() {
    const remove = firstLight
      ? () => setFirstLight(false)
      : () => setPendingFlight(current => current === opening ? undefined : current);
    const cover = openingCover.current;
    if (!cover?.animate || reducedMotion || opening === 'eclipse' || opening === 'tide-lineup') return remove();
    if (cover.getAnimations().length) return;
    // The live sky has advanced since the still was captured.
    const fade = cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    fade.onfinish = remove;
  }
  const planetRotation = useRef(new Quaternion());
  const satelliteZoom = useRef(96);
  const rubinSelection = rubin?.asteroids.find((a) => a.id === rubin.selectedId);
  const rubinFocus = rubinSelection && rubin
    ? { id: rubinSelection.id, view: rubin.view, fitRadius: rubinSceneExtent(rubinSelection) * 1.1, bodyRadius: rubinVisualRadius(rubinSelection.diameterKm) }
    : null;
  const { mode } = useAstronomy();
  if (firstLight && (mode !== 'orrery' || nav.level !== 'system' || visit || entryScene)) setFirstLight(false);
  const [benchmarkReport, setBenchmarkReport] = useState('Preparing benchmark…');
  const [benchmarkRun, setBenchmarkRun] = useState(0);
  const reducedMotion = useReducedMotion();
  const { settings } = useGraphicsQuality();
  const isZoomedIn = nav.level === 'planet' || nav.level === 'moon' || nav.level === 'sun' || nav.level === 'mission';
  // Planet and moon detail views keep the full system visible so kids can
  // orbit the camera around the focused body and understand its surroundings.
  // Sun and mission views retain their purpose-built isolated framing.
  const hidesSystemContext = nav.level === 'sun' || nav.level === 'mission';
  const focusedPlanetId = (nav.level === 'planet' || nav.level === 'moon') ? nav.planetId : null;
  const moonChart = !visit && !moonFrame && !orreryMission && mode!=='sky' && nav.level==='planet'
    ? planets.find(p=>p.id===nav.planetId) : undefined;
  const overviewLighting = !isZoomedIn && !rubin && !quasiMoon && !orreryMission && !cinematicShot;
  const paused = visit?.settings.paused || nav.level === 'mission' || (reducedMotion && !visit?.settings.pilot?.resumeSky);

  // Group missions by their frame planet so each PlanetOrbit gets only its own.
  const missionsByPlanet = useMemo(() => {
    const map: Record<string, Mission[]> = {};
    for (const m of missions) {
      if (m.frame.kind === 'planet-local') {
        (map[m.frame.planetId] ??= []).push(m);
      }
    }
    return map;
  }, [missions]);

  return (
    <div data-solar-canvas data-titan-backdrop={titanBackdrop} style={{ position: 'fixed', inset: 0, zIndex: 0, ...output }}
      onPointerDownCapture={e => {
        if (!(e.target instanceof HTMLCanvasElement)) return;
        press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: !e.isPrimary };
      }}
      onPointerMoveCapture={e => {
        const p = press.current;
        if (p && e.buttons && (p.id !== e.pointerId || Math.hypot(e.clientX-p.x, e.clientY-p.y) > 7))
          p.moved = true;
      }}
      onPointerCancelCapture={() => { if (press.current) press.current.moved = true; }}
      onClickCapture={e => {
        if (e.target instanceof HTMLCanvasElement && !visit && press.current?.moved) e.stopPropagation();
        press.current = null;
      }}
    >
      {/* Titan maps animate independently. Allow texture and scene updates
          to prepare the return view without rendering every hidden frame. */}
      <Canvas
        frameloop={manual || lost ? 'never' : mapCovered ? 'demand' : 'always'}
        events={sceneEvents}
        dpr={output ? 1 : [1, settings.dpr]}
        camera={{ position: [0, 35, 50], fov: 50, near: 0.001, far: 600 }}
        gl={{ antialias: true, alpha: false, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.75 }}
        // Hide only the canvas itself from assistive tech — NOT the container,
        // which also hosts the <Html> label buttons that must stay reachable.
        onCreated={({ gl, get }) => {
          renderer.current = get;
          gl.domElement.setAttribute('aria-hidden', 'true');
        }}
      >
        <GraphicsRecovery change={setGraphics} />
        {firstLight && <AfterFirstFrame ready={revealFlight} />}
        {graphics === 'restoring' && <AfterFirstFrame ready={() => setGraphics('ready')} />}
        {opening && visit && graphics === 'ready' && (lineup
          ? <LineupOpening ready={revealFlight} />
          : opening === 'eclipse' || opening === 'tide-lineup'
            ? <AfterFirstFrame ready={revealFlight} />
            : <MoonOpening ready={revealFlight} resonance={opening === 'resonance'} />)}
        <EntryIce.Provider value={entryIce}>
        <FocusedSpaceProvider special={!!visit || !!moonFrame} nav={nav} planets={planets} moonsByPlanet={moonsByPlanet} missionActive={!!orreryMission || nav.level === 'mission'}>
        {/* Keep the same pixel grid throughout a shot. A mid-replay DPR
            change resamples the fine detail directly beneath the observer. */}
        {!mapCovered && !output && !pilot?.aim.eclipse && <QualityMonitor />}
        {benchmarkEnabled && <SceneBenchmark key={`${mode}:${JSON.stringify(nav)}:${benchmarkRun}`} scenario={`${mode}:${JSON.stringify(nav)}`} onReport={setBenchmarkReport} />}
        {/* Planets and rings shade each other analytically without shadow maps. */}
        <EarthSiteContext.Provider value={earthPicker}>
        <MeetingPair.Provider value={meeting}>
        <SystemLabels onPlanetClick={onPlanetClick} onMoonClick={onMoonClick} orbitGuide={orbitGuide} parent={moonChart} overview={overviewLighting && !visit && !moonFrame && mode!=='sky'} explore={mode === 'artistic'} planets={planets} enabled={showLabels && !visit && !moonFrame && mode !== 'sky' && (!isZoomedIn || !!moonChart)}>
        <DeferTextures.Provider value={!!covered}>
        <group visible={!covered}>
        {!visit && !moonFrame && mode !== 'sky' && (
          <>
            <ambientLight intensity={overviewLighting ? 0.48 : isZoomedIn ? 0.2 : 0.1} />
            <FillLight active={isZoomedIn || overviewLighting} moonId={nav.level === 'moon' ? nav.moonId : undefined} planetId={focusedPlanetId ?? undefined} />
            <HeliocentricOrigin><pointLight
              position={[0, 0, 0]}
              intensity={overviewLighting ? 3.2 : 1.0}
              color="#fff8ee"
              decay={0}
            /></HeliocentricOrigin>
          </>
        )}

        {mode === 'artistic' ? (
          <>
            {!visit ? (
              <group rotation-x={-23.4393 * Math.PI / 180}><SystemSky /></group>
            ) : !visit.settings.pilot?.aim.dated && (visit.settings.pilot ? (
              <FlightSky brightSurface={visit.settings.pilot.place.level === 'surface' && visit.settings.pilot.place.moon === 'io'} />
            ) : <CelestialBackdrop />)}
            <group visible={!visit && (!hidesSystemContext || nav.level === 'sun')}>
              <HeliocentricOrigin><SunMesh
                overview={!isZoomedIn}
                onClick={hidesSystemContext && nav.level !== 'sun' ? undefined : onSunClick}
                showLabel={showLabels && !isZoomedIn}
                paused={paused}
              /></HeliocentricOrigin>
            </group>
            <group visible={!hidesSystemContext}>
              {!visit && showBelts && !hidesSystemContext && <DebrisBelts paused={paused} showLabels={showLabels && !isZoomedIn} />}
            </group>

            {planets.map((planet) => {
              const isFocused = focusedPlanetId === planet.id;
              const planetMissions = missionsByPlanet[planet.id];
              const planetHostsActiveMission = nav.level === 'mission'
                && planetMissions?.some((m) => m.id === nav.missionId);
              const visibleMissions = planetHostsActiveMission ? planetMissions : undefined;
              const showThisPlanetMoons = isFocused || !!planetHostsActiveMission;
              const isVisible = !lineup && (!hidesSystemContext || isFocused || !!planetHostsActiveMission)
                && (!lunarLighting || isFocused);
              return (
                <DeferTextures.Provider key={planet.id} value={!!covered || (deferring && !isVisible)}>
                  <PlanetOrbit
                    stormGuide={isFocused ? stormGuide : undefined}
                    overview={!visit && !isZoomedIn}
                    planet={planet}
                    moons={moonsByPlanet[planet.id] || []}
                    missions={visibleMissions}
                    visit={visit?.settings}
                    rotationRef={visit && isFocused ? planetRotation : undefined}
                    onClick={!visit && isVisible ? () => onPlanetClick(planet.id) : undefined}
                    onMoonClick={(moonId) => onMoonClick(planet.id, moonId)}
                    paused={paused}
                    showLabel={!visit && showLabels && (!isZoomedIn || isFocused)}
                    showMoonLabels={showLabels && isFocused && (!visit || visit.settings.view === 'orbit')}
                    showMoons={showThisPlanetMoons}
                    selectedMoonId={nav.level === 'moon' && isFocused ? nav.moonId : undefined}
                    visible={isVisible}
                  />
                </DeferTextures.Provider>
              );
            })}
          </>
        ) : mode === 'orrery' ? (
          <RealisticScene
            stormGuide={stormGuide}
            teachingPhases={!!moonFrame}
            planets={planets}
            moonsByPlanet={moonsByPlanet}
            nav={nav}
            onPlanetClick={onPlanetClick}
            onMoonClick={onMoonClick}
            onSunClick={onSunClick}
            showLabels={showLabels}
            showConstellations={!moonFrame && showConstellations}
            showBelts={showBelts}
            activeMission={orreryMission}
            rubin={rubin}
            paused={reducedMotion}
          />
        ) : (
          <SkyScene
            meteorNight={meteorNight}
            lift={skyLift}
            selected={skyTarget}
            planets={planets}
            nav={nav}
            onPlanetClick={onPlanetClick}
            onMoonClick={onMoonClick}
            onSunClick={onSunClick}
            showLabels={showLabels}
            showConstellations={!moonFrame && showConstellations}
          />
        )}

        </group>
        </DeferTextures.Provider>
        {meeting && <JovianMeeting pair={meeting} plot={meetingPlot} />}
        </SystemLabels>
        </MeetingPair.Provider>
        </EarthSiteContext.Provider>
        {quasiMoon && mode === 'orrery' && <Suspense fallback={null}><QuasiMoonScene {...quasiMoon} overview={nav.level === 'system'} /></Suspense>}
        {tides && <InlineTidesOverlay />}

        {visit ? <VisitRig titanOrbit={titanPass ? orbitEffects : undefined} onLandscapeDrawn={poster ? revealLandscape : undefined} composing={!!output} crossing={ringVisit} navigate={visit.navigate} planet={visit.planet} visit={visit.settings} rotationRef={planetRotation}/> : moonFrame ? (
          moonFrame.camera
        ) : mode === 'sky' ? (
          <TerrestrialRig
            lift={skyLift}
            selected={skyTarget}
            satelliteZoom={satelliteZoom}
            deviceOrientation={deviceOrientation}
            headingRef={deviceHeadingRef}
            pitchRef={devicePitchRef}
            look={skyLook}
            recorder={recorder} labels={recordLabels} constellations={showConstellations}
          />
        ) : (
          <CameraRig directPlanet={directPlanet} framedPlanet={framedPlanet} locate={earthPicker?.locate && !!earthPicker.site} meeting={meeting} skyTrip={mode==='orrery' && !moonFrame ? skyTrip : undefined} onWide={tides || quasiMoon ? undefined : onWide} nav={nav} planets={planets} orreryMissionId={orreryMission?.id} rubinFocus={quasiMoon ? { id: 'kamo-oalewa', view: quasiMoon.view === 'earth' ? 'follow' : 'orbit', fitRadius: 14, bodyRadius: .4 } : rubinFocus} cinematicShot={cinematicShot} />
        )}

        {/* Suspend the orbit pass while a local scene owns the frame. Remounting it on each return allocates new GPU targets. */}
        {/* Postprocessing requires a live context to read the framebuffer's alpha mode. */}
        {!lost && (visit || (!reducedMotion && settings.bloom)) && (
          <EffectComposer ref={orbitEffects} enabled={drawOrbit && !titanPass} multisampling={settings.bloom && !reducedMotion ? 8 : 0}>
            <>
              {!reducedMotion && settings.bloom && (
                <Bloom intensity={1.2} luminanceThreshold={0.9} luminanceSmoothing={0.3} mipmapBlur />
              )}
              {visit && <MoonLens />}
            </>
          </EffectComposer>
        )}
        {pilot?.shadowView && <ShadowLayer view={pilot.shadowView}/>}
        {lineup && <TideLineup clock={lineup} heat={visit?.settings.pilot?.portraitHeat} cinema={!!visit?.settings.pilot?.cinema}/> }
        {dance&&!atlas&&<GaiaLayer view={dance}/>}
        {sunsets&&!atlas&&<SunsetLayer view={sunsets}/>}
        {flyby&&!atlas&&(flyby instanceof OrionFlyby ? <OrionLayer view={flyby}/> : <FlybyLayer view={flyby}/>)}
        {voyager&&!atlas&&<VoyagerLayer view={voyager}/>}
        {bennu && !atlas && <BennuLayer view={bennu}/>}
        {interior instanceof BlueDot?<DotLayer model={interior}/>:interior instanceof Passage?<EncounterLayer model={interior}/>:interior instanceof Seasons?<SeasonLayer model={interior}/>:interior instanceof Descent?<VenusLayer model={interior}/>:interior instanceof Dawn?<SunriseLayer model={interior}/>:interior instanceof Dive?<OceanLayer model={interior} cache={oceanCache}/>:interior instanceof Plumes?<PlumeLayer model={interior}/>:interior && <JupiterLayer model={interior}/>}
        {framedPlanet && nav.level === 'planet' && !visit && !moonFrame && !covered && mode !== 'sky' &&
          <PrepareArrival key={nav.planetId} planet={nav.planetId} moons={moonsByPlanet[nav.planetId] ?? []} />}
        {prepareJupiter && <PrepareJupiter background={dive === 'europa' ? planets : undefined}/>}
        {ringVisit && <EdgeLayer view={ringVisit} onDrawn={ringOpening ? () => setRingOpening(undefined) : undefined} />}
        {atlas && <AtlasLayer atlas={atlas}/>}
        </FocusedSpaceProvider>
        </EntryIce.Provider>
      </Canvas>
      {graphics !== 'ready' && <RecoveryCover titan={titanBackdrop} />}
      {graphics === 'ready' && firstLight && <div key="first-light" ref={openingCover} aria-hidden="true" data-first-light />}
      {graphics === 'ready' && ringOpening && <div aria-hidden="true" data-flight-entry={ringOpening} />}
      {graphics === 'ready' && opening && <div key={opening} ref={openingCover} aria-hidden="true" data-flight-entry={opening} />}
      {graphics === 'ready' && poster && <div key={poster} ref={landscapeCover} aria-hidden="true" data-titan-entry={poster} />}
      {photoPath && <Suspense fallback={null}>
        <Photo draft={draft} path={photoPath} visit={visit?.settings} renderer={renderer} manual={manual} setManual={setManual} resize={resize} close={() => {
          if (manual) return location.replace(photoPath);
          resize(undefined);
          draft?.change(undefined);
          setPhotoPath(undefined);
          const url = new URL(location.href);
          url.searchParams.delete('compose');
          history.replaceState(history.state, '', url);
        }} />
      </Suspense>}
      {benchmarkEnabled && (
        <aside style={{ position: 'fixed', right: 8, top: 8, zIndex: 10000, background: '#080d18ee', color: '#fff', padding: 12, maxHeight: '85vh', overflow: 'auto', width: 330, fontSize: 11 }} aria-label="Scene benchmark">
          <button type="button" onClick={() => setBenchmarkRun((n) => n + 1)}>Restart measurement</button>
          <pre data-testid="benchmark-report" style={{ whiteSpace: 'pre-wrap' }}>{benchmarkReport}</pre>
        </aside>
      )}
    </div>
  );
}
