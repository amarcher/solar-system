import { skyTurns, type Sightline } from '../../voice/sightline';
import { ringPhoto, ringPhotoLabel } from './ringPhoto';
import { useProjector } from './useProjector';
import { tideArrival, tideNormal, tideSiteRequest, type TideSite } from './tideSites';
import { callistoRequest } from './callistoLap';
import { isSelk, selkAnswer } from '../dragonfly/selk';
import { auroraRequest, useAuroraStudy, goldGuide } from './auroraStudy';
import { auroraNote, auroraSource } from '../../data/ganymedeAurora';
import { terrainExample } from './galileoTerrain';
import { moonLaunch } from './moonLaunch';
import { useJournal } from '../journal/useJournal';
import {sandStudy,sandNote} from '../dragonfly/washField';
import {scoutFlight,scoutNote} from '../dragonfly/scout';
import {useRotorDrive,rotorNote} from '../dragonfly/useRotorDrive';
import { usePlumePaths } from './usePlumePaths';
import { fountainSource, plumeStory } from './ioEruption';
import { useLightning, lightningSource } from './lightning';
import { useCloudSound } from './cloudSound';
import { useTideSound } from './tideSound';
import { useTitanSound } from './titanSound';
import { lunarArt } from './lunarGuide';
import { TychoCredit } from './TychoCredit';
import { sizeRequest, stretchLapRequest } from './portraitGuide';
import { MelasMap } from './MelasMap';
import { melasPair, summitMarks, reliefBrief, type Relief } from '../../ar/melasModel';
import { melasSite, melasRoute, summitPair, type MarsRegion } from './melas';
import { shadowAltitude, ringShadowRequest } from './saturnShadow';
import { RingSky } from './ringSky';
import { ringFrames } from '../../data/ringBands';
import { cloudWorld } from './cloudWorld';
import { RockyCredit } from '../../components/detail/RockyCredit';
import { planetFlight, rockyWorld, melasGrid, loadTerrain, type FlightPlanet } from './rockyWorld';
import { observationCommand, sceneSuggestions } from '../../voice/suggestions';
import { source as grainSource } from '../curiosity/mars';
import { useHeadsetRoom } from '../../hooks/useHeadsetRoom';
import { rainAnswer, rainSource, drySky, wetSky, weatherChange } from './titanRain';
import { compareMist, fogSource, hazeSource } from './titanMist';
import { TideProfile } from './TideProfile';
import { coastHardware, craftReading, hardware, detectorNote, sampleNote, type CraftPart } from '../dragonfly/parts';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { inspectFrom, showPart } from '../dragonfly/inspection';
import { newsQuery, newsTopic } from '../../voice/newsTopic';
import { StormGuide } from './stormGuide';
import { auroraPhoto, auroraPhotoLabel } from './auroraPhoto';
import { ioPhoto, plumePhoto } from './ioPhotos';
import { JupiterPhoto } from './JupiterPhoto';
import { useJupiterPhoto } from './useJupiterPhoto';
import { JupiterCredit } from '../../components/detail/JupiterCredit';
import { NeptuneCredit } from '../../components/detail/NeptuneCredit';
import { advanceHop, planHop } from './moonHop';
import { planReturn, advanceReturn, type DuneSite } from './dragonflyReturn';
import { waypointSky, landingSky, horizonSite, siteGeometry } from './landingSky';
import { LocalTide } from './LocalTideDiagram';
import { tideKey } from './localTide';
import { diskLabel, useJupiterDisk } from './jupiterDisk';
import { markedSkyQuestion, galilean, GalileanSky, skyNames, type Companion } from './galileanSky';
import { TitanMeter, titanSurfaceAnswer, type TitanAnswer } from './titanReading';
import { nearLander } from './titan';
import {backToTitanMap, mapCommand, mapPlate, type MapView} from '../dragonfly/mission';
import { TideGestures } from './TideGestures';
import { liftPhase, resonant } from './resonance';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { EuropaRise, riseLabel, riseLink, riseRequest } from './europaRise';
import { IoOrbitGuide } from './IoOrbitGuide';
import { discoveries, finishedDiscoveries, nextDiscovery } from '../../voice/discovery';
import { icons } from './icons';
import { shadowChapter, shadowSide, shadowMaximum, shadowSpeed, shadowRun, runningShadow } from '../../journey/shadow';
import { useCoast } from './useCoast';
import { coastReady, photographic } from './kraken';
import { glance, isPassage, passages, type FlightControl } from './flightControls';
import { forcingLabel, forcingBrief, forcingExplanation, forcingRequest, forcingReading, halfPower, powerNote, powerReading, powerSource, forcingNote } from './ioForcing';
import {flexRequest,holdFlex} from './flexMap';
import {flexHint,ioInteriorRequest,ioInteriorBrief,ioInteriorNote,ioInteriorSource} from './ioInterior';
import {portraitReading, type IoAnswer, ioObservation, ioSurfaceAnswer, ioNormal, brightest, brightnessRank, ioReadingAnswer, linkedSite,measurement,nextFainter,requestedSite,siteBrief,type IoSite} from './ioHeat';
import { IoHeatCredit } from './IoHeatCredit';
import { JournalButton } from '../journal/access';
import { CopyView } from './CopyView';
import { eclipseFrame, europaEclipse } from './europaEclipse';
import { MoonShadow, moonShadowRequest, shadowLabel, restoreLabel } from './moonShadow';
import { JupiterMoonrise } from './jupiterMoonrise';
import { SkyFrame } from './skyFrame';
import { readView, viewLink } from './viewpoint';
import { NearbyScenes } from './NearbyScenes';
import {readSource,tidePair,seekTide,reciprocalTide,tideStopRequest,tideRange,sourceRequest,nextSource,sourceLabel,fieldBrief,type TideSource} from './tideSource';
import { accelerationAnswer, accelerationRequest, nextPullPair, pairLabel, mutualPullRequest, followsPull, tidalRequest, pullExplanation, pullComparison, type PullStop, pullRequest, readPull, type PullPair } from './pullGuide';
import { relatedScenes, nearbyTitles, previewIndex, type Nearby } from './nearby';
import { passageStops, passageName } from './flightControls';
import { PassageStrip } from './PassageStrip';
import { FlightPanel } from './FlightPanel';
import { shoreline, coastContext } from './coastalGuide';
import { guideRequest, namedFlight, nearbyRequest } from '../../voice/guideRequests';
import { oneLapRequest, isNamedStop, openingStop, stopScene, isIoExtreme, ResonanceClock, type AlignmentRequest } from './alignment';
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { transitCue, transitStopRequest, transitRequest, transitShadows, transitButton, pairCue, type TransitStop } from './ioTransit';
import { commandShortcut, runFlightAction } from './flightAction';
import { flexScenes, flexTarget, flyoverWorld, isFlyover, type Flyover, isExpedition, orbitAt, type Expedition, type Host, type FlightSettings } from './expedition';
import { LensPicker } from './LensPicker';
import {
  takeAim,
  lensName,
  lensOrder,
  optics,
  opticalScale,
  setOptics,
  type LensRequest,
  type Lens,
} from './optics';
import { readShadow, shadowLink, shadowView, shadowRequest, shadowBrief, shadowPhase, shadowGeometry, type ShadowPerspective, type ShadowView } from './shadowView';
import { ShadowGestures } from './ShadowGestures';
import { EclipseControls } from './EclipseControls';
import {
  frameEclipse,
  eclipsePhase,
  readLens,
  eclipseAim,
  eclipseStart,
  eclipseEnd,
  eclipseRate,
} from './eclipse';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { TimeControls } from '../../components/ui/TimeControls';
import { preload } from '../../astronomy/AstronomyService';
import { datedAim, exampleTime } from './tychoSky';
import { loadHeights } from './datedLight';
import { TychoTargets } from './TychoTargets';
import { loadHorizons, sunriseAim, advanceSunrise } from './sunrise';
import { loadPeak } from './peak';
import { loadTycho } from './tycho';
import { tychoArrival } from './tychoFlight';
import { siteCruise, europaObserver, adjustHeight, canFly, landingCruise, launch, duneApproach, landHere } from './flight';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { getPlanetById } from '../../data/planets';
import { getMoonById } from '../../data/moons';

import type { Destination } from '../visit/picking';
import {
  surfacePitch,
  canFrameOrbit,
  nextOrbitZoom,
  orbitContextZoom,
  neutral,
  parseCommand,
  pullBack,
  travel,
  type Place,
  type Intent,
  type Aim,
} from './model';
import './pilot.css';

type Speech = {
  lang: string;
  start: () => void;
  abort: () => void;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
};
type SpeechCtor = new () => Speech;
const browser = window as Window & { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
type MapOrigin = { view: MapView; paused: boolean; seconds: number };
function shadowArrival(): { place: Place; aim: Aim } {
  return {
    place: { level: 'sky', planet: 'saturn', ringShadow: true },
    aim: { ...neutral(), pitch: -.38, cruise: {
      ...launch('saturn'), moving: false, tilt: 1, height: shadowAltitude, clearance: shadowAltitude,
    } },
  };
}

function planetArrival(planet: FlightPlanet, reduced: boolean, route?: ReturnType<typeof melasRoute>): { place: Place; aim: Aim } {
  const place: Place = { planet, level: 'sky' };
  if (planet === 'uranus') {
    const aim = { ...neutral(), pitch: .12 };
    return { place: { ...place, ringSky: true }, aim: reduced ? aim : { ...aim, cruise: { ...launch(planet), tilt: 1 } } };
  }
  if (planet === 'jupiter') {
    place.moonrise = { turn: 0 };
    const aim = { ...neutral(), pitch: .16, yaw: .44 };
    return { place, aim: reduced ? aim : { ...aim, cruise: { ...launch(planet), tilt: 1 } } };
  }
  if (planet === 'mars') {
    const cruise = { ...launch(planet), throttle: route?.region === 'olympus' ? .4 : 1, height: .0005, clearance: .0005, moving: !reduced, tilt: 1 };
    return {
      place: { ...place, melas: true, olympus: route?.region === 'olympus', mappedRoute: !!route, site: route?.site ?? melasSite() },
      aim: { ...neutral(), cruise, yaw: route?.yaw ?? -1.73, pitch: route ? -.09 : .045, zoom: .6,
        melasLeg: route && {remaining:route.remaining, yaw:route.yaw} },
    };
  }
  return { place, aim: reduced ? neutral() : { ...neutral(), cruise: launch(planet) } };
}
type Entry = { fromCloudPull?: boolean; coast?: { aim: Aim; paused: boolean }; fromReading?: IoSite; fromMap?: MapOrigin; fromSite?: boolean; place: Place; aim: Aim; step: number };
// A staged Explore alignment, independent of the dated Orrery.
const ringPlane = new URLSearchParams(location.search).get('shot') === 'ring-plane';
const iceShot =
  new URLSearchParams(location.search).get('shot') === 'ice' && location.pathname === '/planets/jupiter';
const transit =
  new URLSearchParams(location.search).get('shot') === 'transit' && location.pathname === '/planets/jupiter';
function initial(): Entry {
  const query = new URLSearchParams(location.search);
  const fly = query.has('fly') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moon = getMoonById(query.get('moon') ?? '');
  const planet = moon?.parentPlanetId ?? getPlanetById(location.pathname.split('/')[2])?.id ?? 'jupiter';
  const mare = moon?.id === 'titan' && query.get('shot') === 'kraken';
  const entry: Entry = {
    place: {
      planet,
      level:
        mare || query.has('land') || query.has('fly')
          ? moon
            ? 'surface'
            : 'sky'
          : query.has('system') && !moon
            ? 'system'
            : 'orbit',
      moon: moon?.id,
    },
    aim:
      fly && (moon ? (galilean(moon.id) || moon.id === 'moon' || moon.id === 'titan') : planetFlight(planet))
        ? { ...neutral(), cruise: launch(moon?.id ?? planet, mare) }
        : transit && !moon && !query.has('system')
          ? { yaw: 1.04, pitch: -0.13, zoom: 0.54 }
          : neutral(),
    step: 0,
  };
  if (mare) entry.aim.mare = true;
  else if (moon?.id === 'titan' && query.has('land') && !query.has('fly'))
    entry.aim = duneApproach(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (canFrameOrbit(entry.place) && query.get('shot') === 'solar-orbit') entry.aim.zoom = orbitContextZoom;
  const lens = lensName(query.get('lens'));
  if (lens) setOptics(entry.aim, entry.place, optics[lens].scale);
  return entry;
}
function Publish({ settings, host }: { settings: FlightSettings; host: Host }) {
  useLayoutEffect(() => {
    // The scene and canvas commit separately. Stop the shared clock before
    // publishing the geometry so the previous canvas cannot run one more tick.
    const clock = settings.pilot?.alignmentClock ?? settings.pilot?.surfaceClock;
    clock?.setPlaybackPaused(!!settings.paused);
    return host.publish(settings);
  }, [settings, host]);
  return null;
}
type FlightProps = { host: Host; saved: ReturnType<typeof readView> };

export default function PilotScene({ host }: { host: Host }) {
  const [coastLink] = useState(() => {
    if (host.start !== 'link') return host.start === 'kraken';
    const query = new URLSearchParams(location.search);
    return query.get('moon') === 'titan' && query.get('shot') === 'kraken';
  });
  const ready = useCoast(coastLink);
  if (!ready) return <PreparingSite host={host} label="Preparing the shore…" />;
  return <PreparedPilot host={host} />;
}

function PreparedPilot({host}: {host: Host}) {
  const [saved] = useState(() => readView(host.start, location.search, host.start==='orbit'?orbitAt(location.pathname)?.moon:undefined));
  return host.start === 'eclipse' ? <LunarReplay host={host} saved={saved} /> : <Flight host={host} saved={saved} />;
}

// Wait for the elevation and sky data before publishing a location to
// the renderer or Stella. Never show a placeholder planet while loading.
function LunarReplay({ host, saved }: FlightProps) {
  const { saveClock, setDate, setRate, setMode } = useAstronomy();
  const shared = !!host.skyWindow;
  const [restore] = useState(() => shared ? undefined : saveClock());
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadTycho(), loadPeak(), preload(), loadHeights()])
      .then(() => {
        if (cancelled) return;
        if (shared) { setState('ready'); return; }
        setMode('orrery');
        const guided = shadowChapter(new URLSearchParams(location.search));
        setDate(new Date(saved?.eclipseTime ?? (guided ? shadowMaximum : eclipseStart)));
        setRate(guided || saved || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : eclipseRate);
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) setState('failed');
      });
    return () => {
      cancelled = true;
      restore?.();
    };
  }, [shared, restore, saved, setMode, setDate, setRate]);
  if (state === 'ready') return <Flight host={host} saved={saved} />;
  return <PreparingSite host={host} label={state === 'failed' ? 'Tycho unavailable' : 'Loading Tycho…'} />;
}

function PreparingSite({host, label}: {host: Host; label: string}) {
  useEffect(() => {
    const leave = (event: KeyboardEvent) => {
      if (event.key === 'Escape') host.exit();
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [host]);
  return (
    <div className="pilot-panel">
      <button type="button" onClick={host.exit} aria-label="Back">
        ←
      </button>
      <span role="status">{label}</span>
      {host.talking && (
        <button type="button" onClick={host.stella} aria-label="End conversation">
          ■
        </button>
      )}
    </div>
  );
}

// These are body-fixed directions on the illustrated terrain. The Io
// viewpoint was picked on the globe to put Jupiter just over the lava.
function startFlyover(flyover: Flyover, reduced: boolean): Entry {
  const moon = flyoverWorld[flyover];
  const aim = moonLaunch(moon, false);
  // A narrow viewport otherwise cuts the vent off at the left edge.
  if (moon === 'io' && innerWidth < innerHeight * .82) {
    aim.yaw = .43;
    aim.zoom = 1.1;
  }
  // Keep Jupiter inside a narrow frame and leave room below for the terrain.
  // Only a fresh web arrival uses this crop. Saved views keep their bearings.
  if (innerWidth < innerHeight && (moon === 'ganymede' || moon === 'callisto')) {
    aim.yaw = moon === 'ganymede' ? .075 : .02;
    aim.pitch = moon === 'ganymede' ? -.41 : -.46;
  }
  aim.cruise.moving = !reduced;
  return {
    step: 0,
    place: { planet: 'jupiter', moon, level: 'surface', flyover },
    aim,
  };
}

function transitEntry(ioPass = 1): Entry {
  return {
    step: 0,
    place: { level: 'surface', planet: 'jupiter', moon: 'europa', feature: 'io-transit', ioPass },
    aim: { ...neutral(), zoom: .81 },
  };
}

// Frame the smaller illustrated deformations more closely while retaining Jupiter.
function tideView(moon: string) {
  return { ...neutral(), zoom: moon === 'ganymede' ? .64 : moon === 'europa' ? .72 : 1 };
}

function seaView(passage: string | null, moving: boolean): Aim {
  const aim = { ...neutral(), mare: true };
  if (!photographic || !isPassage(passage))
    return { ...aim, cruise: moving ? launch('titan', true) : undefined };
  const cruise = launch('titan', true);
  cruise.south = -passages[passage];
  cruise.height = cruise.clearance;
  cruise.moving = moving;
  return { ...aim, cruise, passage };
}

function Flight({ host, saved }: FlightProps) {
  const projector = useProjector();
  const headset = useHeadsetRoom();
  const openJournal = useJournal();
  const direct = host.start === 'link';
  const [guidedShadow] = useState(()=>host.start==='eclipse' && !host.skyWindow
    ? shadowChapter(new URLSearchParams(location.search)) : undefined);
  const stack = useRef<Array<{ entry: Entry; restore?: () => void }>>([]);
  const [titanMeter] = useState(() => new TitanMeter());
  const [skyFrame, setSkyFrame] = useState(() =>
    host.start === 'europa-eclipse' && !saved ? eclipseFrame() : new SkyFrame(saved?.phases));
  const [originalSea] = useState(() =>
    host.start === 'kraken' && saved ? new URLSearchParams(location.search) : undefined,
  );
  const [shower,setShower]=useState(()=>new URLSearchParams(location.search).get('rain')==='1' && host.start==='kraken'?wetSky:drySky);
  const [seaClock] = useState(() => ({ value: saved?.seaTime ?? 0 }));
  const [sharedSite] = useState(() =>
    (host.start === 'io-heat' || host.start === 'io-flex') && saved?.heat !== false
      ? linkedSite(location.search) : undefined,
  );
  const [entry, setEntry] = useState<Entry>(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isFlyover(host.start)) return startFlyover(host.start, reduced);
    switch (host.start) {
      case 'orbit': {
        const orbit = orbitAt(location.pathname)!;
        if (!orbit.moon && planetFlight(orbit.planet) && new URLSearchParams(location.search).get(rockyWorld(orbit.planet) ? 'terrain' : 'clouds') === '1') {
          const query = new URLSearchParams(location.search);
          if (orbit.planet === 'saturn' && query.get('shot') === 'ring-shadow')
            return { step: 0, ...shadowArrival() };
          const route = melasRoute(query.get('olympus'), 'olympus') ?? melasRoute(query.get('melas'));
          return { step: 0, ...planetArrival(orbit.planet, reduced, route) };
        }
        return {step:0, place: saved ? {...orbit,level:'surface'} : orbit,aim:saved?.aim ?? neutral()};
      }
      case 'link':
        return initial();
      case 'eclipse':
        return {
          step: 0,
          place: { level: 'surface', planet: 'earth', moon: 'moon', feature: 'tycho' },
          aim: host.skyWindow || guidedShadow ? eclipseAim('telescope') : saved?.aim ?? eclipseAim('telephoto'),
        };
      case 'europa-eclipse':
        return {step:0, ...europaEclipse(), ...(saved && {aim:saved.aim})};
      case 'io-transit':
        return transitEntry();
      case 'europa':
        return { step: 0, place: { level: 'surface', planet: 'jupiter', moon: 'europa' }, aim: neutral() };
      case 'europa-flex':
      case 'ganymede-flex':
        return { step: 0, place: { level: 'orbit', planet: 'jupiter', moon: flexTarget(host.start) }, aim: saved?.aim ?? tideView(flexTarget(host.start)!) };
      case 'io-flex':
      case 'io-heat': {
        const aim = saved?.aim ?? neutral();
        // Recenter using the recipient's viewport and the restored orbital phase.
        if (sharedSite) aim.ioTurn = { site: sharedSite, elapsed: 1, yaw: aim.yaw, pitch: aim.pitch };
        return { step: 0, place: { level: 'orbit', planet: 'jupiter', moon: 'io' }, aim };
      }
      case 'tide-lineup':
        return {step:0, place:{level:'orbit',planet:'jupiter',feature:'tide-lineup'},aim:neutral()};
      case 'resonance':
        return { step: 0, place: { level: 'orbit', planet: 'jupiter', moon: saved?.follow }, aim: saved?.aim ?? neutral() };
      case 'titan':
      case 'kraken':
        return {
          step: 0,
          place: { level: 'surface', planet: 'saturn', moon: 'titan' },
          aim: saved?.aim ?? (host.start === 'titan'
              ? duneApproach(reduced)
              : seaView(new URLSearchParams(location.search).get('reach'), !reduced)),
        };
    }
  });
  const { place } = entry;
  const cloudSky = useMemo(() => place.moonrise && new JupiterMoonrise(place.moonrise), [place.moonrise]);
  const surfaceFootprint = useMemo(() => {
    if (place.level === 'sky' && planetFlight(place.planet)) return [] as number[];
    if (place.level === 'surface' && !place.feature && !place.ioPass &&
        (galilean(place.moon) || place.moon === 'moon')) return [] as number[];
  }, [place]);
  const world = place.moon ?? place.planet;
  const cloudFlight = place.level === 'sky' && cloudWorld(world);
  const ringView = useMemo(() => place.level === 'sky' && (place.planet === 'uranus' || place.planet === 'saturn')
    ? new RingSky(place.planet) : undefined, [place]);
  const galileanSky = useMemo(() => galilean(world) ? new GalileanSky(world) : undefined, [world]);
  const flying = entry.aim.cruise?.moving;
  // Keep the last observation scoped to this landing. The renderer
  // reports a change only when a limb crosses the tangent plane.
  const [reading, setReading] = useState<{ place: Place; band: string }>();
  const watchSky = place.level === 'surface' &&
    (!!galileanSky || world === 'moon') && !entry.aim.dated && !entry.aim.sunrise;
  // The renderer mutates the camera at frame rate. Republish only when
  // the guide's local observation changes, never on every frame.
  useEffect(() => {
    if (!host.talking || !entry.aim.mare) return;
    const observation = coastContext(entry.aim);
    const timer = setInterval(() => {
      if (coastContext(entry.aim) !== observation) setEntry((prev) => (prev === entry ? { ...prev } : prev));
    }, 1500);
    return () => clearInterval(timer);
  }, [entry, host.talking]);
  const [modelReady, setModelReady] = useState(false);
  const overDunes = world === 'titan' && place.level === 'surface' && !entry.aim.mare;
  const { setMode, setDate, setRate, rate, timeRef, displayTime } = useAstronomy();
  const eclipse = !!entry.aim.eclipse;
  const [shadow, setShadow] = useState<ShadowView | undefined>(() => {
    if (!eclipse || host.skyWindow) return;
    if (!guidedShadow) return readShadow(location.search);
    const perspective = shadowSide(guidedShadow);
    if (perspective !== 'tycho') return {...shadowView(), perspective};
  });
  if (shadow && !eclipse) setShadow(undefined);
  function perspective(side: ShadowPerspective | 'tycho') {
    setShadow(side === 'tycho' ? undefined : {...(shadow ?? shadowView(host.skyWindow)),perspective:side});
    setPanel('clock');
  }
  const shared = !!host.skyWindow;
  const stopAt = useRef<number | undefined>(undefined);
  function showEclipse(side: ShadowPerspective | 'tycho', restart=false) {
    if(restart){
      stopAt.current=undefined;
      setRate(0);
      setDate(new Date(shadowMaximum));
      setEntry({...entry,aim:eclipseAim('telescope')});
    }
    perspective(side);
  }
  function runEclipse(demo:string) {
    const run=shadowRun(demo);
    if(!run) return;
    stopAt.current=run.end;
    setDate(new Date(run.start));
    setRate(shadowSpeed);
    setPanel('clock');
    return runningShadow;
  }
  useEffect(() => {
    if(rate && rate!==shadowSpeed)stopAt.current=undefined;
    if (!eclipse || !rate || shared) return;
    const timer = window.setInterval(() => {
      const end=stopAt.current ?? eclipseEnd;
      if (timeRef.current >= end) {
        stopAt.current=undefined;
        setRate(0);
        setDate(new Date(end));
      }
    }, 100);
    return () => clearInterval(timer);
  }, [shared, eclipse, rate, timeRef, setRate, setDate]);
  const dated = !!entry.aim.dated;
  const sequence = useRef(1);
  const pass = place.feature === 'io-transit' && place.level === 'surface';
  const abovePass = place.feature === 'io-transit' && place.level === 'orbit';
  const [crossing, setCrossing] = useState<{ place: Place; status: string }>();
  const europaPass = place.feature === 'europa-eclipse';
  const jupiterDisk = useJupiterDisk(watchSky && !pass && !europaPass ? galileanSky?.site : undefined, world===orbitAt(location.pathname)?.moon ? saved : undefined);
  const shareMoon = galileanSky && place.level === 'surface' && !place.ioPass;
  const mutual = europaPass && place.level === 'surface';
  const sharedEclipse = mutual && host.start === 'europa-eclipse' && !!saved?.phases && !entry.step;
  const aboveEclipse = europaPass && place.level === 'orbit';
  const [launchRise] = useState(() => !saved && host.start==='resonance' && new URLSearchParams(location.search).get('rise')==='europa');
  const [journey,setJourney] = useState(()=>launchRise ? new EuropaRise() : undefined);
  const [scenePaused, setPaused] = useState(saved?.paused ??
    (host.start === 'europa-eclipse' && matchMedia('(prefers-reduced-motion: reduce)').matches));
  const [stopPass, setStopPass] = useState<{ id: number; target: TransitStop }>();
  const [playedPass, setPlayedPass] = useState<number>();
  const holdPass = place.ioPass !== undefined && playedPass !== place.ioPass && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [clock] = useState(() => {
    const value = new ResonanceClock(launchRise ? 0.5 : saved?.pace);
    if (saved?.ioForcing) value.ioForcing = { ...saved.ioForcing };
    const stop = new URLSearchParams(location.search).get('alignment');
    if (!saved && isNamedStop(stop) && host.start === stopScene(stop))
      value.stage(stop, matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (saved?.phase !== undefined) {
      if (saved.lapElapsed !== undefined) value.restoreSnapshot(saved.phase, saved.lapElapsed, value.pace(), saved.callisto);
      else if (host.start === 'resonance' || (host.start === 'io-flex' && !saved.circular))
        value.restore(saved.phase, host.start === 'io-flex');
      else value.current = saved.phase;
    }
    return value;
  });
  useSyncExternalStore(clock.subscribe, clock.gesture);
  const callisto = useSyncExternalStore(clock.subscribe, clock.comparingCallisto);
  const pace = useSyncExternalStore(clock.subscribe, clock.pace);
  const alignment = useSyncExternalStore(clock.subscribe, clock.snapshot);
  const reducedMotion = useReducedMotion();
  const [playedMoons, setPlayedMoons] = useState(false);
  const [resonanceEnabled, setResonance] = useState(() =>
    !direct ? !!flexTarget(host.start) || host.start === 'resonance' || host.start === 'tide-lineup' || host.start === 'io-heat' || (host.start === 'orbit' && saved?.phase !== undefined) : new URLSearchParams(location.search).get('shot') === 'resonance',
  );
  const [field,setField] = useState<TideSource | undefined>(() => {
    if (saved) return saved.tideSource;
    const params = new URLSearchParams(location.search);
    if (params.get('pull') === 'tides') return readSource(flexTarget(host.start), params.get('tideSource'));
  });
  const [tides, setTides] = useState(() => new URLSearchParams(location.search).get('pull') === 'tides');
  const [gravity, setGravity] = useState<PullPair | undefined>(() =>
    saved?.fromPair ?? (host.start === 'resonance' ? readPull(new URLSearchParams(location.search).get('pull')) : undefined));
  const [acceleration, setAcceleration] = useState(() =>
    !!gravity && new URLSearchParams(location.search).get('quantity') === 'acceleration');
  const lineup = place.feature === 'tide-lineup';
  const resonance = lineup || resonanceEnabled;
  const comparing = resonance && place.planet === 'jupiter' && place.level === 'orbit';
  const overviewGravity = comparing && !place.moon && !lineup;
  const rise = overviewGravity ? journey : undefined;
  const canRise = overviewGravity || (world==='europa' && place.level==='surface' && !place.feature && !place.flyover);
  const countable = comparing && (!place.moon || resonant(place.moon));
  useEffect(() => {
    if (overviewGravity) return clock.followMeetings(pair => setGravity(active => active && pair));
  }, [clock, overviewGravity]);
  const pullPair = overviewGravity ? gravity : undefined;
  const resonantSky = resonance && watchSky && resonant(world) && !place.ioPass;
  const inCycle = comparing || resonantSky;
  useEffect(() => {
    if (!countable && !resonantSky) clock.clearLap();
  }, [countable, resonantSky, clock]);
  const holdMoons = inCycle && reducedMotion && !playedMoons;
  const onIo = watchSky && world === 'io';
  const paths = usePlumePaths(onIo, () => { if (flying) send('hover'); });
  const [playedPaths, setPlayedPaths] = useState(false);
  if (playedPaths && (!paths.visible || !reducedMotion)) setPlayedPaths(false);
  const holdPaths = paths.visible && reducedMotion && !playedPaths;
  const paused = dated
    ? rate === 0
    // Hold the starting alignment through the camera handoff.
    : (mutual && reading?.place !== place) || scenePaused || holdPaths || holdPass || holdMoons || (inCycle && clock.held);
  const lastSpeed = useRef(3600);
  useEffect(() => {
    if (!shared && (direct || dated)) setMode(dated ? 'orrery' : 'artistic');
  }, [shared, dated, setMode, direct]);
  useEffect(() => {
    if (dated && rate) lastSpeed.current = rate;
  }, [dated, rate]);
  const [reference, setReference] = useState(saved?.reference ?? !!flexTarget(host.start));
  const [portraitHeat, setPortraitHeat] = useState(!!saved?.portraitHeat);
  const [section,setSection]=useState(()=>host.start==='io-flex' && new URLSearchParams(location.search).get('section')==='io');
  const [heat, setHeat] = useState(saved?.heat ?? (!!sharedSite || !flexTarget(host.start)));
  const [circular, setCircular] = useState(saved?.circular ?? false);
  if (playedMoons && (!inCycle || !reducedMotion)) setPlayedMoons(false);
  useEffect(() => {
    if (!inCycle) {
      clock.release();
      clock.setPace('normal-speed');
    }
  }, [inCycle, clock]);
  useEffect(() => {
    if (world !== 'io' && clock.ioExtreme) {
      // Leaving a held close-up must not restart the moon system.
      if (clock.held) clock.pause(true);
      else clock.release();
    }
  }, [world, clock]);
  const [light, setLight] = useState(saved?.light ?? false);
  const [cinema, setCinema] = useState(false);
  const [instant, setInstant] = useState(false);
  const [stormGuide] = useState(() => new StormGuide());
  const waypointPress = useRef<number | null>(null);
  type Waypoint = { dune: DuneSite } | { moon: number[] };
  const [waypoint, setWaypoint] = useState<{target: Waypoint; x: number; y: number}>();
  const [panel, setPanel] = useState<'waypoint' | 'dock' | 'focus' | 'more' | 'nearby' | 'voice' | 'info' | 'clock' | 'lens' | null>(
    host.start === 'eclipse' ? 'clock' : sharedSite ? 'focus' : null,
  );
  const [selected, select] = useState<Destination | undefined>(() => sharedSite
    ? { kind: 'moon', id: 'io', name: 'Io', hotSpot: sharedSite } : undefined);
  const geology = place.level === 'surface' && selected && selected.id === place.moon ? terrainExample(selected.id) : undefined;
  const [suggestions] = useState(sceneSuggestions);
  const [nextSkyTurn] = useState(skyTurns);
  const skyScope = useMemo(() => ({ step: entry.step }), [entry.step]);
  const [message, setMessage] = useState<string | IoAnswer | TitanAnswer | {scene: Nearby; answer: string}>('');
  const [listening, setListening] = useState(false);
  const speech = useRef<Speech | null>(null);
  const planet = getPlanetById(place.planet)!;
  const current: Destination = place.moon
    ? { kind: 'moon', id: place.moon, name: getMoonById(place.moon)!.name }
    : { kind: 'planet', id: planet.id, name: planet.name };
  const tidalView = comparing && resonant(world);
  const tidalArrows = tidalView && tides;
  const tideSource = tidalArrows && field?.target===world ? field : undefined;
  const activeTidePair = tidePair(resonantSky ? jupiterDisk?.orbitField : tideSource);
  useEffect(() => clock.keepTidePair(activeTidePair), [clock, activeTidePair]);
  const nextField = tidalView ? nextSource(world,tideSource) : undefined;
  const outlined = comparing && resonant(world) && reference;
  const flexing = outlined && world === 'io';
  const showingHeat=comparing && world==='io' && heat;
  const insideIo=section && flexing && !heat;
  const ioDrive = useSyncExternalStore(clock.subscribe, clock.ioDrive);
  const tugsOff = ioDrive !== true;
  useEffect(() => {
    if (!insideIo || circular) clock.resetForcing();
  }, [insideIo, circular, clock]);
  useEffect(()=>{ if(section && !insideIo)setSection(false); },[section,insideIo]);
  function seeIo(open:boolean){
    if(open){
      if(!flexing)explore('io-flex');
      setHeat(false);
      select(undefined);
    }
    setSection(open);
    close();
  }
  // Replace the named destination only when switching scenes. A copied
  // viewpoint is a separate, explicit snapshot; never write per-frame URLs.
  const destination = place.flyover ?? (eclipse ? 'eclipse' : place.level === 'surface' && world === 'titan'
    ? entry.aim.mare ? 'kraken' : 'titan'
    : europaPass ? 'europa-eclipse'
    : pass || abovePass ? 'io-transit'
    : place.level === 'surface' && world === 'europa' && !(host.start==='orbit' && saved && entry.step===0) ? 'europa'
    : lineup ? 'tide-lineup' : outlined ? (saved?.follow === world && entry.step === 0 ? 'resonance' : flexScenes[world]) : showingHeat ? 'io-heat'
    : comparing && !place.moon ? 'resonance'
    : entry.step === 0 ? host.start : undefined);
  const related = relatedScenes(place, isExpedition(destination) ? destination : undefined, !!host.dragonfly);
  const atSea = !!entry.aim.mare && photographic;
  const choices = atSea ? passageStops.map(passageName) : related.map(id => nearbyTitles[id]);
  function openNearby(id: Nearby) {
    if (id === 'canyons' || id === 'huygens' || id === 'radar' || id === 'landingMap' || id === 'sunglint') {
      close();
      host.dragonfly?.(id === 'canyons' || id === 'huygens' ? id : id === 'radar' ? 'polar' : id === 'sunglint' ? 'vims' : 'titan');
    } else if (id === 'titan') changeSite(false, true);
    else explore(id);
  }
  function showNearby() {
    if (!choices.length) return 'No local scene previews at this location. Offer “show me another scene”.';
    clearCommand();
    setCinema(false);
    setPanel('nearby');
    return 'Opened nearby scenes. Previews from left to right: ' + choices.join(', ') +
      '. The view has not changed. Wait for the visitor to choose. Hold to identify or say “open the first one”.';
  }
  function choosePreview(message: string) {
    const index = previewIndex(message, choices.length);
    if (index === undefined) return;
    if (atSea) return flightControl(passageStops[index]);
    openNearby(related[index]);
    return 'Opening ' + choices[index] + '. Wait for confirmation before describing it.';
  }
  const activeScene = isExpedition(destination) ? destination : undefined;
  const discovery = nextDiscovery('screen', activeScene, world);
  useEffect(() => { discoveries.visit(activeScene); }, [activeScene]);
  useEffect(() => {
    if (direct || !destination) return;
    const url = new URL(location.href);
    if (!url.searchParams.has('scene')) return;
    const passage = destination === 'kraken' ? entry.aim.passage : undefined;
    const snapshot = destination === 'kraken' && entry.step === 0 ? originalSea : undefined;
    if (!rise && url.searchParams.get('rise')==='europa') url.searchParams.delete('rise');
    if (!insideIo || circular) url.searchParams.delete('forcing');
    if (insideIo) url.searchParams.set('section', 'io');
    else if (url.searchParams.get('section') === 'io') url.searchParams.delete('section');
    const wet=destination==='kraken' && shower.enabled;
    if (url.searchParams.get('scene') === destination &&
        url.searchParams.get('rain')===(wet?'1':null) &&
        url.searchParams.get('reach') === (passage ?? null) &&
        (!snapshot || url.searchParams.get('viewpoint') === snapshot.get('viewpoint'))) {
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      return;
    }
    url.searchParams.set('scene', destination);
    if(wet) url.searchParams.set('rain','1');
    else url.searchParams.delete('rain');
    url.searchParams.delete('jiram');
    url.searchParams.delete('part');
    url.searchParams.delete('pull');
    url.searchParams.delete('tideSource');
    url.searchParams.delete('fromPair');
    url.searchParams.delete('viewpoint');
    url.searchParams.delete('lap');
    url.searchParams.delete('coast');
    url.searchParams.delete('reach');
    if (passage) url.searchParams.set('reach', passage);
    if (snapshot) {
      for (const key of ['viewpoint', 'coast']) {
        const value = snapshot.get(key);
        if (value) url.searchParams.set(key, value);
      }
    }
    url.searchParams.delete('phases');
    url.searchParams.delete('pace');
    url.searchParams.delete('follow');
    url.searchParams.delete('outline');
    url.searchParams.delete('alignment');
    history.replaceState(history.state, '', url);
  }, [destination, direct, entry.aim.passage, entry.step, originalSea, shower.enabled,insideIo,circular,rise]);
  const profile = !lineup && comparing && !showingHeat && selected && resonant(selected.id) ? selected.id : undefined;
  const Notes = profile ? 'details' : 'div';
  const hotSpot=showingHeat && !cinema && (panel==='focus'||panel==='info'||panel==='voice') ? selected?.hotSpot : undefined;
  const fainter = hotSpot && nextFainter(hotSpot);
  const observationNote = hotSpot && ioObservation(hotSpot);
  const readingSite = showingHeat ? selected?.hotSpot : undefined;
  const atAuroras = place.level==='orbit' && world==='ganymede' && !comparing;
  const spacecraft = onIo ? plumePhoto : ioPhoto(readingSite?.code);
  const saturnCloud = cloudFlight && world === 'saturn';
  const opal = useJupiterPhoto(saturnCloud || (place.level !== 'system' && place.planet === 'jupiter'), false, close, saturnCloud ? ringPhoto : atAuroras ? auroraPhoto : spacecraft,
    host.start === 'europa' && new URLSearchParams(location.search).get('compare') === 'red-spot',
    host.start === 'europa' && new URLSearchParams(location.search).get('wind') === '1');
  const photo = opal.dialog;
  const comparingStorm = photo?.view === 'earth';
  const windLayer = comparingStorm && photo.winds !== 'off';
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('scene') === 'europa' && comparingStorm) url.searchParams.set('compare', 'red-spot');
    else if (url.searchParams.get('compare') === 'red-spot') url.searchParams.delete('compare');
    else return;
    if (windLayer) url.searchParams.set('wind', '1');
    else url.searchParams.delete('wind');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }, [comparingStorm, windLayer]);
  const landingTarget: Destination = readingSite
    ? { ...current, hotSpot: readingSite, site: ioNormal(readingSite).toArray() }
    : selected?.id === current.id && !selected.hotSpot ? selected : current;
  const info =
    selected?.kind === 'moon'
      ? getMoonById(selected.id)
      : selected?.kind === 'planet'
        ? getPlanetById(selected.id)
        : undefined;
  const clearCommand = useCallback(() => {
    suggestions.clear();
    const mic = speech.current;
    speech.current = null;
    mic?.abort();
    setListening(false);
    setMessage('');
  }, [suggestions]);
  function close() {
    clearCommand();
    setPanel(null);
  }
  const flightRequest = useRef(0);
  const [terrainStatus, setTerrainStatus] = useState('');
  const [chart,setChart] = useState<Relief>();
  const titan = world === 'titan' && place.level === 'surface';
  const [startComparison] = useState(() => host.start === 'orbit' &&
    new URLSearchParams(location.search).get('compare') === 'aurora');
  const aurora = useAuroraStudy(atAuroras, startComparison);
  useEffect(() => {
    const url = new URL(location.href);
    if (aurora.compare && url.searchParams.get('scene') === 'orbit' && orbitAt(url.pathname)?.moon === 'ganymede')
      url.searchParams.set('compare', 'aurora');
    else if (url.searchParams.get('compare') === 'aurora') url.searchParams.delete('compare');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }, [aurora.compare]);
  const lightning=useLightning(cloudFlight && world==='jupiter',reducedMotion);
  const windSound=useCloudSound(cloudFlight && !host.mapOpen && !photo && !chart ? world : undefined, !!host.talking, paused);
  const setRain=(enabled:boolean)=>setShower(weatherChange(shower,enabled,seaClock.value,paused||reducedMotion));
  const tideSound = useTideSound(countable && !host.mapOpen && !photo && !chart, !!host.talking, paused);
  const titanSound = useTitanSound(titan && !host.mapOpen && !photo && !chart, !!host.talking, paused);
  const inspectingCraft=titan && !!entry.aim.dragonfly && modelReady;
  const drive=useRotorDrive(inspectingCraft,paused,entry.aim.dragonfly?.part,()=>identifyPart('rotors'),()=>{
    const view=entry.aim.dragonfly!;
    if(reducedMotion){
      // A stationary wide view with room above the pad for liftoff.
      setEntry({...entry,aim:{...entry.aim,dragonfly:{...view,part:undefined,zoom:1.18,elevation:.09}}});
    }else identifyPart(undefined);
    return scoutFlight(view.yaw+Math.PI,reducedMotion);
  },setPaused,(flight,fixed)=>{
    const view=entry.aim.dragonfly!;
    setEntry({...entry,aim:{...entry.aim,dragonfly:{
      ...view,yaw:flight.bearing-Math.PI,elevation:fixed?.09:.34,zoom:fixed?1.18:1,framing:true,
    }}});
  });
  function openMelas(region: MarsRegion = place.olympus ? 'olympus' : 'melas') {
    if (chart?.region === region) return;
    close();
    const token = ++flightRequest.current;
    void loadTerrain('mars').then(()=>{
      if (token !== flightRequest.current) return;
      const grid=melasGrid(region);
      if (!grid) { setChart(undefined); setTerrainStatus('Elevation map unavailable'); return; }
      const marks = region === 'olympus' ? summitMarks() : [];
      setChart({region,grid,raised:false,marks});
    });
  }
  function flyMap() {
    const pair = chart && melasPair(chart);
    if (!pair) return;
    const route = melasRoute(pair, chart?.region);
    if (!route) return;
    setChart(undefined);
    const start=planetArrival('mars',reducedMotion,route);
    move(start.place,start.aim);
    close();
  }
  // Prepare only on demand. The old site stays interactive and supplies
  // the current clock, camera and Back destination until the handoff.
  const [pendingShore, setShore] = useState<{source: Entry; map?: MapView}>();
  const prepared = useCoast(!!pendingShore);
  const finishShore = useEffectEvent((request: NonNullable<typeof pendingShore>) => {
    if (request !== pendingShore) return;
    setShore(undefined);
    if (request.source !== entry || document.hidden) return;
    if (request.map) visitTitanMap(request.map);
    else changeSite(true);
  });
  useEffect(() => {
    if (!pendingShore) return;
    if (pendingShore.source !== entry || prepared) {
      finishShore(pendingShore);
      return;
    }
    const cancel = () => { if (document.hidden) setShore(undefined); };
    document.addEventListener('visibilitychange', cancel);
    return () => document.removeEventListener('visibilitychange', cancel);
  }, [pendingShore, prepared, entry]);
  function changeSite(mare: boolean, landing=false) {
    close();
    if (mare && photographic && !coastReady()) {
      setShore({source:entry});
      return;
    }
    const aim: Aim =
      !mare && (!flying||landing)
        ? duneApproach(instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        : { ...neutral(), mare };
    if (landing && aim.descent) setPaused(false);
    if (flying && !landing) aim.cruise = launch('titan', mare);
    move({ level: 'surface', planet: 'saturn', moon: 'titan' }, aim);
    setPanel(null);
  }
  function visitTitanMap(view: MapView) {
    close();
    const dunes = isSelk(view) || mapPlate(view) === 'landing';
    if (!dunes && photographic && !coastReady()) {
      setShore({source:entry, map:view});
      return;
    }
    const reduced = instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const aim = dunes ? duneApproach(reduced) : seaView(null, !reduced);
    move({ level: 'surface', planet: 'saturn', moon: 'titan' }, aim, false,
      { fromMap: { view, paused: scenePaused, seconds: seaClock.value } });
    if (aim.descent || aim.cruise?.moving) setPaused(false);
    setPanel(null);
  }
  const restoreMap = useCallback((origin: MapOrigin) => {
    seaClock.value = origin.seconds;
    setPaused(origin.paused);
    host.dragonfly?.(origin.view);
    setPanel(null);
  }, [host, seaClock]);
  function move(next: Place, arrival?: Aim, fromSite = false, origin?: Pick<Entry, 'fromReading' | 'fromMap' | 'fromCloudPull'>) {
    setJourney(undefined);
    flightRequest.current++;
    setTerrainStatus('');
    const keepAngle = place.level === 'orbit' && next.level === 'orbit' && next.planet === place.planet;
    // Capture the live body-fixed direction, including travel since landing.
    // Only a close orbit around that same world can offer a return ring.
    if (fromSite && next.level === 'orbit' && next.planet === place.planet &&
        next.moon === place.moon && surfaceFootprint?.length === 3) {
      const normal = [...surfaceFootprint];
      next = { ...next, departure: normal };
      // The ascent itself interpolates to this orbit. Resolve its bearing
      // once, leaving explicit lesson framing and subsequent drags alone.
      if (next.moon && !arrival)
        arrival = { ...neutral(), siteTurn: { normal, yaw: 0, pitch: 0, elapsed: 1 } };
    }
    if (place.moonrise && place.level === 'sky' && next.level === 'orbit' && galilean(next.moon)) {
      next = { ...next, moonrise: place.moonrise };
    }
    const nextEntry = {
      fromSite, ...origin,
      step: entry.step + 1,
      place: next,
      aim:
        arrival ??
        (next.feature === 'tycho'
          ? tychoArrival()
          : keepAngle
            ? { ...entry.aim, zoom: 1 }
            : { ...neutral(), cruise: landingCruise(next) }),
    };
    if (!direct) {
      // Keep playing through swaps between orbit and the portraits. A detour
      // into a separate simulation can reset both the clock and the view.
      if (comparing && !keepAngle && !next.ioOrigin) {
        const resumeClock = clock.checkpoint();
        stack.current.push({ entry, restore: () => {
          resumeClock();
          setResonance(true);
          setCircular(circular);
          setReference(reference);
          setTides(tides);setField(field);
          setHeat(heat);
          setPaused(scenePaused);
          setPlayedMoons(playedMoons);
        } });
      } else if (place.planet === 'jupiter' && next.planet === 'jupiter') {
        // A detour should never restart travel on return. Preserve the
        // exact flight orientation and the sky clock shared by both views.
        const departure = (next.moonrise || origin?.fromCloudPull) && entry.aim.cruise
          ? { ...entry, aim: { ...entry.aim, cruise: { ...entry.aim.cruise, moving: false, speed: 0 } } }
          : entry;
        const originalSite = fromSite && next === place ? location.href : undefined;
        // Back restores the presentation (including a hidden outline) while
        // a shared orbital clock continues through the change of viewpoint.
        stack.current.push({ entry: departure, restore: () => {
          if (origin?.fromCloudPull) {
            setGravity(gravity);
            setAcceleration(acceleration);
          }
          if (originalSite && new URL(originalSite).searchParams.has('viewpoint'))
            history.replaceState(history.state, '', originalSite);
          if (nextEntry.fromReading) restoreReading(entry.aim, nextEntry.fromReading);
          else if (next.ioOrigin && selected?.hotSpot) {
            select(selected);
            setPanel('focus');
          }
          setResonance(resonance);
          setReference(reference);
          setTides(tides);setField(field);
          setHeat(heat);
          if (!inCycle) {
            setCircular(circular);
            if (!(mutual && next.feature === 'europa-eclipse')) setPaused(scenePaused);
          }
        } });
      } else stack.current.push({ entry });
      // A staged eclipse resets orbital phases. Return to the exact sky
      // left behind, including a paused snapshot or a previous eclipse.
      if ((!mutual || sharedEclipse) && next.feature === 'europa-eclipse' && next.level === 'surface') {
        const prior = stack.current.at(-1)!;
        const restore = prior.restore;
        const before = skyFrame.snapshot();
        const previousLink = location.href;
        prior.restore = () => {
          restore?.();
          setSkyFrame(before);
          if (new URL(previousLink).searchParams.has('viewpoint'))
            history.replaceState(history.state, '', previousLink);
          setPaused(scenePaused);
        };
      }
    } else {
      history.replaceState({ pilot: entry }, '');
      history.pushState({ pilot: nextEntry }, '');
    }
    select(undefined);
    setEntry(nextEntry);
    if (!cinema) setPanel('dock');
  }
  // A recipient has no navigation stack. Give Back, pullback and the
  // inset the same parent without pushing the close-up onto a new stack.
  function returnToPair() {
    if (!saved?.fromPair || entry.step || !tidalView) return false;
    const parent = pullBack(place);
    const aim = neutral();
    const link = viewLink(location.origin, parent, {
      aim, paused, phase: clock.current, pace, lapElapsed: clock.lapElapsed, callisto,
      circular, heat, reference, light, acceleration, pullPair: gravity,
    });
    if (link) history.replaceState(history.state, '', link);
    select(undefined);
    setEntry({ step: 1, place: parent, aim });
    return true;
  }
  function previousView() {
    setJourney(undefined);
    if (!direct) {
      const previous = stack.current.pop();
      if (previous) {
        setEntry(previous.entry);
        previous.restore?.();
        if (entry.fromMap) restoreMap(entry.fromMap);
      }
      else if (!returnToPair()) host.exit();
    } else if (entry.step) history.back();
    else if (place.level !== 'system') send('up');
  }
  function returnToDunes() {
    close();
    if (entry.coast) {
      setPaused(entry.coast.paused);
      setEntry({ ...entry, aim: entry.coast.aim, coast: undefined });
      return 'Returning to your spot at Kraken Mare without starting flight.';
    }
    setEntry({ ...entry, aim: { ...entry.aim, dragonfly: undefined } });
    return 'Returning to the same view on Titan.';
  }
  function returnDragonfly() {
    if (!overDunes) {
      if (host.start === 'eclipse' || dated) host.openFlight('titan');
      else changeSite(false, true);
      return 'Opening the illustrated landing on Titan’s dunes.';
    }
    if (entry.aim.dragonfly) return 'Already inspecting Dragonfly.';
    if (entry.aim.homeward?.toSite) return 'Flying to the marked spot. Hover to stop before returning to Dragonfly.';
    if (entry.aim.homeward) return paused ? 'Resume to continue the return.' : 'Already approaching Dragonfly.';
    if (entry.aim.descent) return 'Finish the descent or hover first.';
    if (paused) return 'Resume time first to fly back to Dragonfly.';
    return flyDunes();
  }
  function flyDunes(site?: DuneSite) {
    const cruise = entry.aim.cruise ?? { ...launch('titan'), moving: false };
    const homeward = planReturn({ ...entry.aim, cruise }, site);
    const aim = {
      ...entry.aim, homeward, grounded: false, course: undefined, glance: undefined,
      cruise: { ...cruise, moving: true, speed: 0, climb: 0, tilt: 1 },
    };
    const skip = instant || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (skip) advanceReturn(aim, homeward.duration + homeward.turnTime);
    if (site) {
      move(place, aim, true);
      close();
      return skip ? 'Landed at the selected spot on Titan.' : 'Flying to the selected spot. Drag or say “hover” to stop.';
    }
    close();
    setEntry({ ...entry, aim });
    return skip ? 'Arrived beside the parked Dragonfly model.' :
      'Flying back to the parked Dragonfly model. Wait for touchdown. Drag or say “hover” to stop.';
  }
  const [partHint, setPartHint] = useState<CraftPart>();
  useEffect(() => {
    if (!partHint) return;
    const id = window.setTimeout(() => setPartHint(undefined), 2400);
    return () => window.clearTimeout(id);
  }, [partHint]);
  function identifyPart(part?: CraftPart, frame = false) {
    const view = entry.aim.dragonfly;
    if (!view) return;
    setEntry({ ...entry, aim: { ...entry.aim, dragonfly: frame && part ? showPart(view, part) : { ...view, part } } });
  }
  function enterInspection(part?: CraftPart) {
    if (entry.aim.dragonfly) return 'Already inspecting Dragonfly.';
    if (titan && entry.aim.mare) {
      const aim = duneApproach(true);
      const inspection = inspectFrom(aim);
      if (!inspection) return 'The parked model is unavailable.';
      aim.dragonfly = part ? showPart(inspection, part) : inspection;
      // A visit is a detour. Keep the live weather and the previous site
      // stack, but do not restart a flight when the visitor returns.
      const coast = { ...entry.aim, course: undefined, shoreRun: undefined };
      if (coast.cruise) coast.cruise = { ...coast.cruise, moving: false, speed: 0 };
      takeAim(coast, place);
      close();
      setEntry({ ...entry, aim, coast: { aim: coast, paused: scenePaused } });
      return 'Inspecting Dragonfly at the separate illustrated dune site. Wait for the model. Say “back to my spot” to return to Kraken Mare.';
    }
    if (overDunes && entry.aim.descent) return 'Still descending. Ask again after touchdown.';
    const inspection = overDunes && inspectFrom(entry.aim);
    if (inspection && !modelReady) return 'Dragonfly is not visible yet.';
    if (!inspection) return 'Land on Titan’s dunes or hover near the parked Dragonfly first.';
    close();
    setEntry({ ...entry, aim: { ...entry.aim, dragonfly: part ? showPart(inspection, part) : inspection } });
  }
  function inspectDragonfly() {
    return enterInspection() ?? 'Inspecting Dragonfly. Drag to circle the parked rotorcraft. Say “back to my spot” to return.';
  }
  function siteView(action: 'orbit' | 'return-site') {
    if (action === 'return-site') {
      if (entry.aim.dragonfly) return returnToDunes();
      if (!entry.fromSite) return 'No previous surface viewpoint here. Choose a site first.';
      close();
      select(undefined);
      previousView();
      return 'Returning to the previous surface viewpoint.';
    }
    if (lineup) {
      explore('resonance');
      return 'Returning to the three moons orbiting Jupiter.';
    }
    if (place.level === 'orbit') return 'Already in orbit around this world.';
    if (place.level === 'system') return 'Select a world first.';
    if (dated || entry.aim.sunrise) return 'Leave the timed lunar scene first.';
    if (entry.aim.dragonfly) return returnToDunes();
    send('up');
    return 'Pulling back to orbit around the current world.';
  }
  // Following the highlighted source keeps the same two moons in the
  // comparison. Use the portrait transition so Back restores the first view.
  function followTideSource(id?: string) {
    if (cinema || !tideSource || tideSource.source !== id) return false;
    const { source, target } = tideSource;
    explore(flexScenes[source]);
    setField({ target: source, source: target });
    return true;
  }

  function send(intent: Intent, target?: Destination) {
    if (pendingShore && (intent==='up' || intent==='back')) {
      setShore(undefined);
      return;
    }
    if (shadow && (intent==='back' || intent==='up')) return perspective('tycho');
    if (chart) {
      if(intent==='back') setChart(undefined);
      return;
    }
    if (shared && (intent === 'up' || intent === 'clock' || intent === 'back')) {
      host.exit();
      return;
    }
    if (photo) {
      if (intent === 'back') opal.close();
      return;
    }
    if (pass && intent === 'go' && target?.caster) intent = 'up';
    if (intent === 'go' && target?.feature === 'return-site' && place.departure && entry.fromSite) {
      siteView('return-site');
      return;
    }
    if (target?.feature === 'dragonfly' && (intent === 'go' || intent === 'inspect')) {
      if (entry.aim.dragonfly && (intent === 'inspect' || target.craftPart || entry.aim.dragonfly.part)) {
        const part = target.craftPart === entry.aim.dragonfly.part ? undefined : target.craftPart;
        identifyPart(part);
        setPartHint(part);
      } else if (entry.aim.dragonfly) returnToDunes();
      else inspectDragonfly();
      return;
    }
    if (entry.aim.dragonfly && (intent === 'back' || intent === 'up' || intent === 'land')) {
      returnToDunes();
      return;
    }
    if (intent === 'settled') {
      // The flight loop mutates the live aim. Publish arrival so another
      // site can be picked immediately, even with the clock paused.
      setEntry(previous => ({ ...previous, aim: { ...previous.aim } }));
      return;
    }
    if (intent === 'hide') {
      if (panel) close();
      return;
    }
    if (cinema && intent === 'inspect') return;
    if (intent === 'menu') {
      if (cinema) {
        setCinema(false);
        return;
      }
      clearCommand();
      // A second tap can arrive before WebGL gets the new panel state.
      setPanel((active) => active && active !== 'focus' ? null : eclipse ? 'clock' : 'dock');
      return;
    }
    if (intent === 'clock' && dated) {
      setCinema(false);
      if (eclipse) {
        setRate(0);
        setEntry({ ...entry, aim: datedAim() });
        setPanel('clock');
      } else setPanel(panel === 'clock' ? null : 'clock');
      return;
    }
    close();
    const framingOrbit = canFrameOrbit(place);
    switch (intent) {
      case 'clock': {
        if (place.feature !== 'tycho') break;
        const token = ++flightRequest.current;
        setTerrainStatus('Preparing lunar sky…');
        Promise.all([preload(), loadHeights()])
          .then(() => {
            if (token !== flightRequest.current) return;
            setTerrainStatus('');
            setCinema(false);
            setRate(0);
            setEntry({ ...entry, aim: datedAim(window.innerWidth < window.innerHeight) });
            setPanel('clock');
          })
          .catch(() => {
            if (token === flightRequest.current) setTerrainStatus('Sky unavailable. Please retry.');
          });
        break;
      }
      case 'sunrise': {
        if (place.feature !== 'tycho') break;
        const token = ++flightRequest.current;
        setTerrainStatus('Preparing sunrise…');
        loadHorizons()
          .then(() => {
            if (token !== flightRequest.current) return;
            setTerrainStatus('');
            setEntry({ ...entry, aim: sunriseAim() });
            setPaused(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
          })
          .catch(() => {
            if (token === flightRequest.current) setTerrainStatus('Sunrise unavailable. Try again.');
          });
        break;
      }
      case 'fly':
      case 'hover':
      case 'faster':
      case 'slower':
      case 'higher':
      case 'lower': {
        if (intent === 'fly' && place.level === 'orbit' && !place.moon && !place.feature && planetFlight(place.planet)) {
          move(travel(place, landingTarget, true), { ...neutral(), cruise: launch(place.planet) });
          break;
        }
        if (!canFly(place)) break;
        if (world === 'titan') setTerrainStatus('');
        const cruise = entry.aim.cruise ? { ...entry.aim.cruise } : launch(world, entry.aim.mare);
        cruise.moving = intent !== 'hover';
        if (world === 'titan' && cruise.moving) setPaused(false);
        if (intent !== 'fly' && intent !== 'hover') adjustCruise(cruise, intent);
        if (!cruise.moving) cruise.speed = 0;
        const aim = { ...entry.aim };
        takeAim(aim, place);
        if (!cruise.moving) aim.course = undefined;
        setEntry({
          ...entry,
          aim: {
            ...aim,
            dragonfly: undefined,
            shoreRun: undefined,
            homeward: undefined,
            hop: undefined,
            descent: undefined,
            grounded: false,
            sunrise: undefined,
            dated: undefined,
            eclipse: undefined,
            cruise,
          },
        });
        break;
      }
      case 'back':
        if (framingOrbit && entry.aim.zoom > 1.1) setEntry({ ...entry, aim: neutral() });
        else previousView();
        break;
      case 'up': {
        if (returnToPair()) break;
        if (lineup) { explore('resonance'); break; }
        const zoom = framingOrbit && nextOrbitZoom(entry.aim.zoom);
        if (zoom) setEntry({ ...entry, aim: { ...neutral(), zoom } });
        else if (place.level === 'surface' || place.level === 'sky') {
          const next = pullBack(place);
          if (place.melas) { next.melas = true; next.olympus = place.olympus; }
          if (pass && target?.caster) next.trace = target.caster;
          if (pass || mutual) next.observerOffset = europaObserver(entry.aim.cruise);
          move(next, undefined, !dated && !entry.aim.sunrise);
        } else if (place.level !== 'system') move(pullBack(place));
        break;
      }
      case 'home':
        move({ planet: place.planet, level: 'system' });
        break;
      case 'land':
      case 'go':
        if (!target) {
          setPanel('dock');
          break;
        }
        if (target.kind === 'sun') {
          select(target);
          setPanel('info');
          break;
        }
        if (intent === 'land' && overDunes && target.id === 'titan' && entry.aim.cruise) {
          if(nearLander(entry.aim.cruise.east,entry.aim.cruise.south))
            setTerrainStatus('Hovering above Dragonfly. Fly clear to land.');
          setEntry({
            ...entry,
            aim: landHere(
              entry.aim,
              instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            ),
          });
          setPaused(false);
          break;
        }
        if (target.id === current.id && (place.level === 'surface' || place.level === 'sky')) {
          setPanel('dock');
          break;
        }
        if (target.feature === 'tycho' && place.level === 'orbit' && place.moon === 'moon') {
          const token = ++flightRequest.current;
          setTerrainStatus('Loading Tycho…');
          Promise.all([loadTycho(), loadPeak()])
            .then(() => {
              if (token === flightRequest.current)
                move({ level: 'surface', planet: 'earth', moon: 'moon', feature: 'tycho' });
            })
            .catch(() => {
              if (token === flightRequest.current)
                setTerrainStatus('Terrain unavailable. Tap Tycho to retry.');
            });
          break;
        }
        if (intent === 'go' && followTideSource(target.id)) break;
        if (intent === 'go' && !cinema && resonant(target.id) && followsPull(pullPair, target.id)) {
          explore(flexScenes[target.id]);
          break;
        }
        if (intent === 'land') {
          const arrival =
            target.id === 'titan'
              ? duneApproach(instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
              : undefined;
          move(travel(place, target, true), arrival);
        } else {
          if (place.level !== 'orbit' || target.id !== current.id || (framingOrbit && entry.aim.zoom > 1.1))
            move(travel(place, target));
          select(target);
          if (!cinema) setPanel('focus');
        }
        break;
      case 'inspect':
        select(target ?? (hotSpot ? selected : current));
        setPanel('info');
        break;
      case 'pause':
        setStopPass(undefined);
        if (dated) setRate(0);
        else setPaused(true);
        break;
      case 'play':
        if (paths.visible && reducedMotion) setPlayedPaths(true);
        if (place.ioPass) setPlayedPass(place.ioPass);
        if (holdMoons) setPlayedMoons(true);
        if (inCycle && clock.held) clock.release();
        if (eclipse) {
          if (timeRef.current >= (host.skyWindow?.end ?? eclipseEnd))
            setDate(new Date(host.skyWindow?.start ?? eclipseStart));
          setRate(stopAt.current ? shadowSpeed : eclipseRate);
        } else if (dated) setRate(lastSpeed.current);
        else setPaused(false);
        break;
      case 'light':
        setLight((v) => !v);
        break;
      case 'cinema':
        setCinema((v) => !v);
        break;
      case 'voice':
        setMessage('');
        select(target ?? landingTarget);
        setPanel('voice');
        break;
    }
  }
  function chooseLens(lens: Lens) {
    if (shadow) setShadow(undefined);
    if (eclipse) {
      setEntry({ ...entry, aim: eclipseAim(lens) });
      if (panel === 'voice') close();
      return;
    }
    const aim = { ...entry.aim };
    setOptics(aim, place, optics[lens].scale);
    setEntry({ ...entry, aim });
    close();
  }
  function frame(request: LensRequest) {
    if (shadow) setShadow(undefined);
    if (lineup) return 'Choose a moon first to zoom in. The comparison keeps equal sizes.';
    if (request !== 'closer' && request !== 'farther') {
      chooseLens(request);
      const site = eclipse
        ? request === 'telephoto'
          ? ' from the peak slope'
          : ' from the crater floor'
        : '';
      return 'Selected ' + optics[request].name + ' framing' + site + '.';
    }
    const aim = { ...entry.aim };
    const previous = opticalScale(aim, place);
    if (aim.dragonfly && request === 'farther' && previous >= 1) return returnToDunes();
    const next = Math.max(
      aim.dragonfly ? 0.14 : 0.023,
      Math.min(aim.dragonfly ? 1.34 : 1.62, previous * (request === 'closer' ? 0.65 : 1 / 0.65)),
    );
    if (next === previous) {
      const result = 'Already at the lens limit.';
      if (panel === 'voice') setMessage(result);
      return result;
    }
    setOptics(aim, place, next);
    frameEclipse(aim);
    setEntry({ ...entry, aim });
    if (panel === 'voice') close();
    return (request === 'closer' ? 'Zoomed in' : 'Zoomed out') + ' at the current site. Playback unchanged.';
  }
  function explore(scene: Exclude<Expedition, 'eclipse'>, pair?: PullPair) {
    if (scene === 'resonance' && pair && cloudSky && place.level === 'sky') {
      close();
      clock.restoreSnapshot(cloudSky.comparisonTime(), undefined, 1);
      setGravity(pair);
      setAcceleration(false);
      setCinema(false);
      setCircular(true);
      setPaused(false);
      setResonance(true);
      move({ level: 'orbit', planet: 'jupiter' }, neutral(), false, { fromCloudPull: true });
      return;
    }
    if (scene === 'resonance' && pair) {
      if (pair !== gravity) clock.clearPullStop();
      setGravity(pair);
      setCinema(false);
    }
    if (scene === 'kraken' || scene === 'titan') return changeSite(scene === 'kraken');
    close();
    if (isFlyover(scene)) {
      const shot = startFlyover(scene, matchMedia('(prefers-reduced-motion: reduce)').matches);
      setResonance(false);
      setPaused(false);
      move(shot.place, shot.aim);
      setPanel(null);
      return;
    }
    if (scene === 'tide-lineup') {
      if (!comparing) {
        setPaused(false);
        setCircular(false);
      }
      setCinema(false);
      setResonance(true);
      if (!lineup) move({level:'orbit',planet:'jupiter',feature:'tide-lineup'},neutral());
      close();
      return;
    }
    // A layer change on the same globe keeps the visitor's composition.
    // Copy the mutable aim so dragging the new view cannot alter Back.
    const sameGlobe = (id: string) => comparing && place.level === 'orbit' && place.moon === id;
    const framed = (): Aim => ({ ...entry.aim, ioTurn: undefined, siteTurn: undefined });
    const target = flexTarget(scene);
    if (target) {
      setField(undefined);
      setCinema(false);
      if (!inCycle) {
        const lifting = watchSky && world === target && !place.ioPass && !mutual;
        if (lifting) {
          const moon = getMoonPosition(target);
          const parent = getPlanetPosition('jupiter');
          if (moon && parent) {
            const phase = liftPhase(target, moon.clone().sub(parent), planet.axialTilt);
            clock.restoreSnapshot(phase, undefined, pace);
          }
        }
        clock.release();
        setPaused((lifting && scenePaused) || reducedMotion);
        setCircular(false);
      }
      if (followsPull(pullPair, target)) setTides(true);
      setReference(true);
      setHeat(false);
      setResonance(true);
      select(undefined);
      if (!sameGlobe(target) || !outlined || showingHeat)
        move({ level: 'orbit', planet: 'jupiter', moon: target },
          sameGlobe(target) ? framed() : tideView(target), place.level === 'surface' && world === target,
          { fromReading: target === 'io' ? readingSite : undefined });
      setPanel(null);
      return;
    }
    if (scene === 'io-heat') {
      if (sameGlobe('io') && !showingHeat && entry.fromReading) {
        previousView();
        return;
      }
      setReference(false);
      setHeat(true);
      setResonance(true);
      if (!comparing) setCircular(false);
      if (!showingHeat || outlined)
        move({ level: 'orbit', planet: 'jupiter', moon: 'io' },
          sameGlobe('io') ? framed() : neutral(), place.level === 'surface' && world === 'io');
      setPanel(null);
      return;
    }
    if (scene === 'europa-eclipse') {
      const shot = europaEclipse();
      setSkyFrame(eclipseFrame());
      setResonance(false);
      setPaused(reducedMotion);
      if (mutual && !sharedEclipse) setEntry({...entry, ...shot});
      else {
        move(shot.place, shot.aim, watchSky);
        if (sharedEclipse) history.replaceState(history.state,'','/?scene=europa-eclipse');
      }
      close();
      return;
    }
    if (scene === 'io-transit') {
      const next = transitEntry(++sequence.current);
      setResonance(false);
      setPaused(false);
      if (pass) setEntry({ ...next, step: entry.step });
      else move(next.place, next.aim);
      return;
    }
    if (scene === 'europa') {
      move({ planet: 'jupiter', moon: 'europa', level: 'surface' });
      setPanel(null);
    } else {
      if (!resonantSky && !comparing) setCircular(false);
      setResonance(true);
      move({ level: 'orbit', planet: 'jupiter' });
    }
  }
  function shore() {
    if (world !== 'titan' || !entry.aim.mare || place.level !== 'surface') return 'Open Kraken Mare first.';
    if (paused) return 'Resume time first to fly toward the shore.';
    const aim = shoreline(
      { ...entry.aim, cruise: entry.aim.cruise ?? launch('titan', true) },
      instant || matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    if (!aim) return 'No clear approach here. Fly over open water and try again.';
    close();
    setEntry({ ...entry, aim });
    return undefined;
  }
  function compareShape(round: boolean) {
    if (round !== circular) clock.clearPullStop();
    // Keep the same longitude for a paused comparison. A circle has no
    // nearest or farthest point, so clear the previous stop's description.
    if (clock.ioExtreme) {
      setPaused(clock.held || paused);
      clock.release();
    }
    setCircular(round);
  }
  function align(request: AlignmentRequest) {
    if (!comparing) {
      if (!isNamedStop(request)) return 'Choose Io and Europa or Europa and Ganymede first.';
      close();
      if (host.start === 'eclipse' || dated) {
        host.openFlight(stopScene(request), request);
        return openingStop(request);
      }
      setCinema(false);
      setResonance(true);
      setCircular(false);
      setReference(isIoExtreme(request));
      setHeat(false);
      move({level:'orbit',planet:'jupiter',moon:isIoExtreme(request)?'io':undefined}, neutral());
      const previous = stack.current.at(-1);
      if (previous) previous.restore = () => {
        clock.release();
        setPaused(scenePaused);
        setCinema(cinema);
        setResonance(resonance);
        setCircular(circular);
        setReference(reference);
        setHeat(heat);
      };
      setPanel(null);
      setPaused(false);
      return clock.stage(request, instant || matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    close();
    if (isIoExtreme(request)) {
      setCircular(false);
      setReference(true);
      if (place.moon !== 'io') move({ level: 'orbit', planet: 'jupiter', moon: 'io' }, neutral());
      setPanel(null);
    } else if (place.moon || lineup) move({ level: 'orbit', planet: 'jupiter' }, neutral());
    setPaused(false);
    return clock.seek(request, instant || matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  const horizon = watchSky && reading?.place === place ? reading.band : undefined;
  const shadowVisit = skyFrame instanceof MoonShadow && skyFrame.site === world ? skyFrame : undefined;
  function showMoonShadow(action: 'stage' | 'restore', fromMenu = false) {
    if (!jupiterDisk || !galileanSky) return;
    if (resonantSky) return 'The resonance model holds the moons in step. Open a regular moon surface to stage a shadow.';
    if (action === 'restore') {
      if (!shadowVisit) return 'There is no earlier sky to restore here.';
      const { lens, natural } = shadowVisit.before;
      if (natural !== jupiterDisk.natural) jupiterDisk.toggle(natural);
      if (lens && !flying) setEntry({ ...entry, aim: { ...entry.aim, ...lens, pan: undefined } });
      setSkyFrame(shadowVisit.before.frame);
      setPaused(shadowVisit.before.paused);
      close();
      return 'Restored the earlier sky and playback state.';
    }
    if (flying) return 'Hover first to see the shadow from this spot.';
    if (!horizon) return 'Wait for the descent to finish.';
    if (!jupiterDisk.aboveHorizon() || galileanSky.jupiterWindow() !== undefined) {
      const message = 'The horizon or terrain blocks Jupiter’s center. Fly to a clearer spot first.';
      if (fromMenu) {
        setMessage(message);
        setPanel('voice');
      }
      return message;
    }
    const frame = new MoonShadow(jupiterDisk.site, skyFrame, scenePaused, jupiterDisk.natural, entry.aim);
    setSkyFrame(frame);
    setPaused(true);
    const aim = { ...entry.aim };
    takeAim(aim, place);
    aim.pan = { elapsed: 0, yaw: aim.yaw, pitch: aim.pitch };
    // Fit the disk to the shorter side, including portrait phones.
    const aspect = Math.min(1, window.innerWidth / window.innerHeight);
    aim.zoom = jupiterDisk.natural ? jupiterDisk.angle * 1.15 / aspect : 1;
    setEntry({ ...entry, aim });
    close();
    return frame.brief;
  }
  const marsSky = world === 'mars' && place.level === 'sky';
  function lookRings() {
    if (!ringView?.eye.lengthSq()) return 'Wait for the cloud descent to finish.';
    if (!ringView.visible) return ringView.answer('Where are the rings?')!;
    const aim = { ...entry.aim };
    takeAim(aim, place);
    if (aim.cruise?.moving) {
      aim.course ??= aim.yaw;
      aim.cruise = { ...aim.cruise, tilt: 1 };
    }
    aim.pan = { rings: true, elapsed: 0, yaw: aim.yaw, pitch: aim.pitch };
    close();
    setEntry({ ...entry, aim });
    return 'Turning toward the high point of the rings. Course unchanged. Haze may hide them.';
  }
  function lookSun() {
    if (!marsSky || entry.aim.sunAboveHorizon === undefined) return 'Wait for the Mars descent to finish.';
    if (!entry.aim.sunAboveHorizon) return 'The Sun is below the local horizon. Staying here.';
    const aim = { ...entry.aim };
    takeAim(aim, place);
    if (aim.cruise?.moving) {
      aim.course ??= aim.yaw;
      aim.cruise = { ...aim.cruise, tilt: 1 };
    }
    // Open up the summit's default flight shot for its higher morning Sun.
    // Keep any lens the visitor chose.
    if (place.olympus && aim.zoom === .6) aim.zoom = optics.natural.scale;
    aim.pan = { solar: true, elapsed: 0, yaw: aim.yaw, pitch: aim.pitch };
    close();
    setEntry({ ...entry, aim });
    return 'Turning toward the Sun over Mars. Terrain may obscure it. Course unchanged.';
  }
  function lookParent(target?:Companion) {
    if(target && !galileanSky)return 'Choose a site on a Galilean moon first.';
    const name = target ? skyNames[target] : galileanSky ? 'Jupiter' : 'Earth';
    if (!horizon) return 'Wait for the descent to finish.';
    if(target && galileanSky) {
      const blocked=galileanSky.blocked(target);
      if(blocked)return blocked;
    } else if (horizon === 'entirely below')
      return name + ' is below the local horizon. Fly around the moon to bring it into view.';
    const aim = { ...entry.aim };
    takeAim(aim, place);
    if (aim.cruise?.moving) {
      aim.course ??= aim.yaw;
      aim.cruise = { ...aim.cruise, tilt: 1 };
    }
    const opening = !target && !aim.cruise?.moving ? galileanSky?.jupiterWindow() : undefined;
    if (opening === null) return 'I could not find a clear view of Jupiter past the terrain. Staying here.';
    aim.pan = { target, opening, elapsed: 0, yaw: aim.yaw, pitch: aim.pitch };
    close();
    setEntry({ ...entry, aim });
    if (opening) return 'Turning toward Jupiter from here. Aiming at the exposed part above the horizon.';
    return 'Turning toward ' + name + ' from here. Terrain may obscure the view.';
  }
  function locateHeat(text:string) {
    const site = requestedSite(text, world === 'io', showingHeat ? selected?.hotSpot : undefined);
    if (site) return visitReading(site);
  }
  // Reacquire the measured coordinates on the rotating globe. A fixed
  // camera angle would leave the reading behind during a long comparison.
  const restoreReading = useCallback((aim: Aim, site: IoSite) => {
    aim.siteTurn = undefined;
    aim.ioTurn = { site, elapsed: 0, yaw: aim.yaw, pitch: aim.pitch };
    select({ kind: 'moon', id: 'io', name: 'Io', hotSpot: site });
    setPanel('focus');
  }, []);
  function visitReading(site:IoSite) {
    close();
    if (host.start === 'eclipse' || dated) {
      host.openFlight('io-heat', undefined, site);
      return 'Opening Io. Wait for the selected measurement.';
    }
    setCinema(false);
    const local = comparing && world === 'io';
    const aim = local ? entry.aim : neutral();
    if (!local) {
      setResonance(true);
      setReference(false);
      if (!comparing) setCircular(false);
      move({ level: 'orbit', planet: 'jupiter', moon: 'io' }, aim);
      const previous = stack.current.at(-1);
      if (previous) previous.restore = () => {
        setResonance(resonance);
        setReference(reference);
        setHeat(heat);
        setCircular(circular);
        setCinema(cinema);
      };
    }
    setHeat(true);
    restoreReading(aim, site);
    return 'Turning toward the selected site. '+siteBrief(site);
  }
  function adjustCruise(cruise: ReturnType<typeof launch>, action: 'higher' | 'lower' | 'faster' | 'slower') {
    const factor = action === 'faster' || action === 'higher' ? 1.4 : 1 / 1.4;
    if (action === 'higher' || action === 'lower') adjustHeight(world, cruise, factor);
    else cruise.throttle = Math.max(0.25, Math.min(2, cruise.throttle * factor));
  }
  function flightControl(action: FlightControl) {
    const unavailable = (reason: string) => {
      if (panel === 'voice') setMessage(reason);
      return reason;
    };
    if (isPassage(action)) {
      if (!entry.aim.mare || !photographic) return unavailable('Open the illustrated Kraken Mare flyover first.');
      const aim = seaView(action, !!flying);
      move({ ...place }, aim);
      close();
      return 'Jumped to the ' + action + ' in the illustrated sea. ' +
        (flying ? 'Flight mode retained.' : 'Hovering.') + ' Time controls unchanged.';
    }
    const aim = { ...entry.aim };
    if (action === 'look-glint') {
      if (!aim.mare || !titan || aim.shoreRun) return unavailable('Look from open water on Kraken Mare first.');
      aim.cruise = aim.cruise ? { ...aim.cruise } : { ...launch('titan', true), moving: false };
      glance(aim, action);
      if (!aim.cruise.moving) aim.course = undefined;
      setEntry({ ...entry, aim });
      close();
      return 'Turning toward the modeled reflection. Course unchanged. ' + titanMeter.glintCue();
    }
    if (!canFly(place) || !aim.cruise?.moving || aim.descent || aim.shoreRun || aim.homeward || aim.hop || dated || aim.sunrise)
      return unavailable('Start a free flight first.');
    if (action === 'higher' || action === 'lower' || action === 'faster' || action === 'slower') {
      if (paused) return unavailable('Resume the flight first.');
      const cruise = { ...aim.cruise };
      adjustCruise(cruise, action);
      if (cruise.throttle === aim.cruise.throttle && cruise.clearance === aim.cruise.clearance)
        return unavailable('Already at the flight limit in that direction.');
      aim.cruise = cruise;
    } else {
      glance(aim, action);
    }
    close();
    setEntry({ ...entry, aim });
    if (action === 'faster' || action === 'slower') return 'Flying ' + action + '. The simulation clock is unchanged.';
    if (action === 'higher' || action === 'lower') return 'Requested ' + action + ' terrain clearance. Terrain following stays on.';
    return 'Looking ' + action.slice(5) + ' relative to the flight path. Course unchanged.';
  }
  const choosingSite = place.level==='orbit' && !comparing && !place.ioPass && galilean(place.moon);
  function markHorizon() {
    if(!choosingSite || !galilean(place.moon))return 'Focus a Galilean moon in ordinary orbit view first.';
    const geometry=siteGeometry(place.moon);
    const normal=geometry && horizonSite(place.moon,geometry);
    if(!normal)return 'Wait for the globe to appear.';
    const site=normal.toArray();
    const {yaw,pitch}=entry.aim;
    const aim={...neutral(),yaw,pitch,siteTurn:{normal:site,yaw,pitch,elapsed:0}};
    close();
    setCinema(false);
    setEntry({...entry,aim});
    select({...current,site});
    setPanel('focus');
    return 'Marked a spot on '+current.name+' where Jupiter crosses the local horizon in the model. Wait for “land here”.';
  }
  function compareTide(stop: PullStop) {
    if (!tideSource) return;
    setCinema(false);
    close();
    setPaused(false);
    return seekTide(clock, tideSource, stop, circular, instant || reducedMotion);
  }
  function comparePull(stop: PullStop, pair = pullPair) {
    if (!pair) return;
    setGravity(pair);
    setCinema(false);
    close();
    setPaused(false);
    return clock.seekPull(pair, stop, circular, instant || reducedMotion);
  }
  function surfaceAnswer(question: string) {
    if (titan && host.dragonfly && entry.aim.dragonfly) {
      const answer = selkAnswer(question);
      if (answer) return {scene: 'landingMap' as const, answer};
    }
    if (titan && host.dragonfly && !entry.aim.dragonfly) return titanSurfaceAnswer(question, !!entry.aim.mare);
    if (world === 'io' && place.level === 'surface') {
      const answer=paths.answer(question);
      return answer ? {scene:'io-heat' as const,answer} : ioSurfaceAnswer(question);
    }
  }
  function playLap(request = '', light = false) {
    if (holdMoons) setPlayedMoons(true);
    setPaused(false);
    close();
    return clock.playLap(request, light);
  }
  function compareCallisto(request: 'show' | 'hide' | number) {
    close();
    if (typeof request === 'number') return clock.stopAtIoReturn(request);
    if (!clock.counting && request === 'show') playLap();
    return clock.compareCallisto(request === 'show');
  }
  function followPortrait(id: keyof typeof flexScenes) {
    explore(id === 'io' && portraitHeat ? 'io-heat' : flexScenes[id]);
  }
  function startRise(seconds=30, hold=false) {
    close();
    setGravity(undefined);
    setCircular(false);
    setCinema(false);
    setResonance(true);
    setLight(false);
    setPaused(hold);
    setPlayedMoons(true);
    clock.restoreSnapshot(0,undefined,.5);
    clock.release();
    if(overviewGravity)setEntry({...entry,aim:neutral()});
    else move({level:'orbit',planet:'jupiter'},neutral(),true);
    setJourney(new EuropaRise(seconds));
    setPanel(null);
  }
  const currentPass = crossing?.place === place ? crossing.status : undefined;
  const pendingStop = stopPass?.id === place.ioPass ? stopPass?.target : undefined;
  const nextStop = transitButton(paused, currentPass, pendingStop);
  function replayToContact(target: TransitStop = 'full') {
    explore('io-transit');
    setStopPass({ id: sequence.current, target });
    setPlayedPass(sequence.current);
    return target === 'pair' ? pairCue : transitCue;
  }

  const canVisitShadow = world === 'saturn' && (cloudFlight || place.level === 'orbit') && !shared && !dated;
  function visitShadow() {
    const arrival = shadowArrival();
    if (place.ringShadow) setEntry({ ...entry, ...arrival });
    else move(arrival.place, arrival.aim);
    close();
    return 'Hovering over Saturn’s northern clouds in a staged winter view. Offer “start flying” to cross the bright stripe.';
  }
  function sceneReading(question: string, sight?: Sightline) {
    if (entry.fromCloudPull && /^(?:go )?back to (?:the |jupiter[’']?s? )?clouds[.!?]*$/i.test(question.trim())) {
      close();
      previousView();
      return 'Returning to the saved hover in Jupiter’s clouds.';
    }
    if (cloudSky && !photo && !chart) {
      const gravityAnswer = cloudSky.gravityReading(question, place.moon);
      if (gravityAnswer) return gravityAnswer;
      const text = question.toLowerCase().trim().replace(/^(?:hey )?stella,? /, '').replace(/[?.!]+$/, '');
      if (place.level === 'sky') {
        const answer = cloudSky.reading(text);
        if (answer) return answer;
        const id = text.match(/^(?:focus on|fly to|go to|take me to) (io|europa|ganymede|callisto)$/)?.[1];
        if (galilean(id)) {
          send('go', { kind: 'moon', id, name: skyNames[id] });
          return 'Focusing on ' + skyNames[id] + ' from orbit. Wait for arrival.';
        }
      } else if (/^(?:go )?back to (?:the |jupiter[’']?s? )?clouds$/.test(text)) {
        close();
        previousView();
        return 'Returning to a hover at the same spot in Jupiter’s clouds.';
      }
    }
    if (saturnCloud) {
      const answer = opal.answer(question, place.ringShadow);
      if (answer) return answer;
    }
    if (canVisitShadow && ringShadowRequest(question)) return visitShadow();
    if (pass || abovePass) {
      const request = transitRequest(question);
      if (request === 'pair') return replayToContact('pair');
      if (request === 'shadows') return currentPass
        ? transitShadows(currentPass) : 'Wait for the view from Europa to settle before identifying shadows.';
      if (request === 'ice' || request === 'model') {
        if (request === 'ice' && abovePass) send('back');
        if (request === 'model' && pass) send('up');
        return request === 'ice' ? 'Returning to the same observer on Europa.' : 'Viewing the same transit from above Europa.';
      }
      if (transitStopRequest(question)) return replayToContact();
    }
    const light=aurora.answer(question);
    if(light)return light;
    if(!shared && !photo && !chart && !eclipse && auroraRequest(question,false)==='open'){
      setResonance(false);
      move({planet:'jupiter',moon:'ganymede',level:'orbit'},neutral());
      close();
      return 'Opening Ganymede’s illustrated polar auroras. Wait for the scene update.';
    }
    if (pendingShore && /^(?:cancel|stop|(?:go )?back)[.!?]*$/i.test(question.trim())) {
      setShore(undefined);
      return 'Cancelled the Kraken Mare request. Stay here.';
    }
    const side = eclipse && shadowRequest(question);
    if (side) {
      perspective(side);
      if (side==='tycho') return 'Back at Tycho at the same instant.';
      return side==='space' ? shadowBrief : 'Watching the Moon from Earth’s center, north up. The copper color is illustrative. Offer “show Earth’s shadow” or “back to Tycho”.';
    }
    if(canRise && riseRequest(question)){
      startRise();
      return 'Started the illustrated ascent from Europa to the 4:2:1 resonance overview. Jupiter stays in frame. The scene uses a staged site and clock.';
    }
    if (/^(?:stella,? )?(?:please )?(?:save|bookmark|keep) (?:this|my|the) (?:view|viewpoint|scene)(?: (?:in|to) (?:my |the )?journal)?[.!?]?$/i.test(question.trim())) {
      if(rise)return 'This is a moving journey. Offer to copy the replay link or save the overview after arrival.';
      if (!(titan || shareMoon || countable || (eclipse && !host.skyWindow))) return 'Saving a viewpoint is unavailable here.';
      openJournal({link:journalLink});
      return 'Opening a journal preview. Ask the visitor to choose Save on this device. Nothing has been saved yet.';
    }
    const shadowAction = jupiterDisk && moonShadowRequest(question, jupiterDisk.site);
    if (shadowAction) return showMoonShadow(shadowAction);
    if (resonantSky) {
      const response = jupiterDisk?.mapCommand(question, {
        hidden: cinema,
        reveal: () => { setCinema(false); close(); },
        seek: (field, stop) => {
          setPaused(false);
          return seekTide(clock, field, stop, circular, instant || reducedMotion);
        },
      });
      if (response) return response;
    }
    const tideSite = jupiterDisk && tideSiteRequest(question,jupiterDisk.tideVisible);
    if (jupiterDisk && tideSite) {
      setCinema(false);
      if(!jupiterDisk.tideVisible) jupiterDisk.toggleTide(true);
      return visitTideSite(tideSite);
    }
    const observation = jupiterDisk?.command(question, () => { setCinema(false); close(); });
    if (observation) return observation;
    if(comparing || (place.level==='orbit' && place.planet==='jupiter')){
      const forcing = comparing && !lineup && world === 'io' && forcingRequest(question, insideIo);
      if (forcing) {
        if (circular && forcing === 'power') return 'A circular orbit gives zero heating from eccentricity. Io can still be hot.';
        if (circular) return 'Restore eccentric orbits first. The circular comparison holds all three tracks round.';
        if (forcing === 'explain') return forcingExplanation;
        if (forcing === 'predict') return halfPower + ' Say “halve Io’s eccentricity” to try it.';
        if (forcing === 'power') return powerReading(clock.ioForcing);
        if (forcing === 'read') return forcingReading(clock.ioForcing);
        if (!insideIo) seeIo(true);
        if (forcing === 'reset') {
          clock.resetForcing();
          return 'Restored Io’s original illustrated orbit. ' + forcingBrief();
        }
        if (forcing === 'half') {
          clock.setForcing('half');
          return forcingBrief('half');
        }
        clock.setForcing(forcing === 'on');
        close();
        return forcingBrief(forcing === 'on') + (paused ? ' Resume to see the change.' : '');
      }
      const peak=insideIo && flexRequest(question);
      if(peak)return peak==='explain'?flexHint:holdFlex(clock,peak,circular);
      const action=ioInteriorRequest(question);
      if(action==='open'){seeIo(true);return ioInteriorBrief;}
      if(action==='close' && insideIo){seeIo(false);return 'The cutaway is closed. The same orbit continues.';}
      if(action==='explain' && insideIo)return ioInteriorBrief + (circular ? '' : ' ' + forcingBrief(ioDrive));
    }
    if (titan || cloudFlight) {
      if (ringView?.wantsPan(question)) return lookRings();
      const answer = ringView?.answer(question) ?? lightning.answer(question) ?? (titan?titanSound:windSound).answer(question);
      if (answer) return answer;
    }
    if (marsSky && /^(?:(?:can|could) (?:we|you) )?(?:look (?:at|towards?)|face|turn (?:to|towards?)|show(?: me| us)?) (?:the )?(?:martian )?sun[.!?]?$/i.test(question.trim())) return lookSun();
    if (world==='mars' && !shared && !dated && /^(?:show|open|visit|take|fly)(?: me| us)? (?:to |over )?(?:the )?(?:olympus mons|summit)(?: map)?[.!]?$/i.test(question.trim())) {
      openMelas('olympus');
      return 'Opening the Olympus Mons summit map. Offer “fly this route” to cross the western rim.';
    }
    if (world==='mars' && /^(?:show|open)(?: me)? (?:the )?(?:canyon|melas|route|elevation) map[.!]?$/i.test(question.trim())){
      const summit = (chart ? chart.region === 'olympus' : place.olympus) && !/canyon|melas/i.test(question);
      openMelas(summit ? 'olympus' : 'melas');
      return summit ? 'Opening the Olympus Mons elevation map.' : 'Opening the Melas Chasma elevation map. Select two points.';
    }
    if(chart && /^(?:fly (?:this|the) route|fly there)[.!]?$/i.test(question.trim())){
      if(!melasPair(chart)) return 'Pick a start and destination first.';
      flyMap();
      return 'Opening the selected route. Wait for the flight context.';
    }
    if (europaPass && /^(?:please )?(?:replay|restart) (?:it|(?:the |this )?(?:solar )?eclipse)[.!?]?$/i.test(question.trim())) {
      explore('europa-eclipse');
      return reducedMotion ? 'Ready to replay. Say “resume” to move the moons.' : 'Replaying the staged eclipse from Europa.';
    }
    if ((panel === 'waypoint' || panel === 'voice') && waypoint && /^(?:please )?(?:fly there|fly to (?:the |that )?(?:spot|marker)|land there|take me there)[.!?]?$/i.test(question.trim()))
      return flyToWaypoint(waypoint.target);
    if (lineup) {
      if (stretchLapRequest(question)) {
        if (cinema) return 'The tracks are hidden in cinema mode. Leave cinema mode to see the stretching guide.';
        return playLap(question, true);
      }
      const answer = clock.portraits.answer(question, {
        cinema, count: id => clock.completedOrbits(id), follow: followPortrait,
      }) ?? portraitReading(question, portraitHeat, setPortraitHeat);
      if (answer) return answer;
    }
    const music = tideSound.answer(question);
    if (music) return music;
    const fourth = overviewGravity && !cinema && callistoRequest(question);
    if (fourth) return compareCallisto(fourth);
    if (countable && oneLapRequest(question)) return playLap(question);
    const tally = countable && clock.lapReading(question);
    if (tally) return tally;
    if (place.level !== 'system' && place.planet === 'jupiter') {
      const map = opal.answer(question);
      if (map) return map;
      if (!lineup && !cinema && place.level !== 'sky') {
        const storm = stormGuide.answer(question);
        if (storm) {
          if (stormGuide.nearSide) close();
          return storm;
        }
      }
    }
    const reverse = reciprocalTide(question, cinema || eclipse ? undefined : tideSource, comparing && !hotSpot);
    if (reverse?.answer) return reverse.answer;
    const change = reverse?.change ?? (!eclipse && sourceRequest(question, world));
    if (change) {
      if (!tidalView || world !== change.target) explore(flexScenes[change.target]);
      setField(change.field);
      setTides(true);
      setCinema(false);
      close();
      return fieldBrief(change.field);
    }
    if (tideSource && !cinema) {
      const stop = tideStopRequest(question);
      if (stop === 'compare') return tideRange(tideSource);
      if (stop) return compareTide(stop);
    }
    if (tidalView) {
      const request = tidalRequest(question);
      if (request === 'explain') return tidalArrows && !cinema ? fieldBrief(tideSource) : undefined;
      if (request) {
        setField(undefined);
        setTides(request === 'on');
        if (request === 'on') setCinema(false);
        close();
        return request === 'on' ? fieldBrief() : 'Tidal arrows hidden.';
      }
    }
    if (overviewGravity) {
      const quantity = !cinema && pullPair && accelerationRequest(question);
      if (quantity && pullPair) {
        if (quantity === 'explain') return accelerationAnswer(pullPair, acceleration);
        setAcceleration(quantity === 'on');
        close();
        return pullExplanation(pullPair, quantity === 'on');
      }
      const comparison = pullComparison(question, cinema ? undefined : pullPair ?? clock.heldPair, clock.returnPair);
      if (comparison) return comparePull(comparison.stop, comparison.pair);
      const request = pullRequest(question, cinema ? undefined : pullPair, clock.heldPair);
      if (request === 'explain') return pullPair && !cinema ? pullExplanation(pullPair, acceleration) : undefined;
      if (request) {
        if (request !== pullPair) clock.clearPullStop();
        if (request === 'off') setAcceleration(false);
        setGravity(request === 'off' ? undefined : request);
        if (request !== 'off') setCinema(false);
        close();
        return request === 'off' ? 'Gravity guide hidden.' : pullExplanation(request, acceleration);
      }
    }
    if (titan && entry.aim.mare && coastHardware(question)) {
      const answer = craftReading(question, undefined, undefined, enterInspection);
      if (answer) return answer;
    }
    if (overDunes) {
      const spin=drive.command(question);
      if(spin)return spin;
      const answer = craftReading(question, entry.aim.dragonfly?.part, entry.aim.dragonfly ? identifyPart : undefined,
        part => entry.aim.dragonfly ? identifyPart(part, true) : enterInspection(part), !!drive.flight);
      if (answer) return answer;
    }
    if((choosingSite || readingSite) && galilean(place.moon)) {
      const query=markedSkyQuestion(question);
      if(query)return landingTarget.site ? landingSky(place.moon,landingTarget.site,planet.visualRadius,query)
        : 'Tap the moon to mark a spot first.';
    }
    if (aboveEclipse && /sun|shadow|eclipse|dark/i.test(question)) return galileanSky?.answer(question);
    if (horizon && galileanSky) {
      const query = markedSkyQuestion(question);
      if (query) {
        if (!waypoint || !('moon' in waypoint.target)) return 'Hold or right-click nearby terrain to mark a spot first.';
        const arrival = moonDeparture(galileanSky.site, waypoint.target.moon);
        advanceHop(arrival, arrival.hop.duration);
        return waypointSky(galileanSky, arrival, query);
      }
      const local = sight && !waypoint && !photo && !chart
        ? galileanSky.guide(question, sight, skyScope, id => {
            send('go', { kind: id === 'jupiter' ? 'planet' : 'moon', id, name: skyNames[id] });
            return true;
          })
        : galileanSky.answer(question);
      if (local) return local;
    }
    if (inCycle) return clock.answer(question, world, paused, resonantSky ? 'surface' : 'orbit', cinema ? undefined : pullPair);
    if (titan && !entry.aim.dragonfly) {
      if(entry.aim.mare) {
        const response = rainAnswer(question,setRain) ?? compareMist(question,seaClock,reducedMotion);
        if(response) return response;
      }
      return titanMeter.answer(question, !!entry.aim.mare);
    }
  }
  function startPlanetFlight(planet: FlightPlanet | 'olympus') {
    if (planet === 'olympus') {
      const start = planetArrival('mars', reducedMotion, melasRoute(summitPair, 'olympus'));
      move(start.place, start.aim);
      close();
      return 'Opening the Olympus Mons caldera flight on Mars. Wait for the new viewpoint.';
    }
    if (place.level === 'sky' && place.planet === planet) {
      if (!entry.aim.cruise?.moving) {
        send('fly');
        return 'Resuming flight from this site. Wait for the flight update.';
      }
      return 'Already flying here. Keep the current viewpoint.';
    }
    const arrival = planetArrival(planet, reducedMotion);
    move(arrival.place, arrival.aim);
    close();
    return 'Opening the illustrated flight at ' + planet + '. Wait for the new viewpoint before describing motion.';
  }
  function command(text: string) {
    const sight = nextSkyTurn();
    if (ringView?.wantsPan(text)) {
      const result = lookRings();
      if (!ringView.visible) setMessage(result);
      return;
    }
    if (canVisitShadow && ringShadowRequest(text)) return void visitShadow();
    if (pass || abovePass) {
      if (transitRequest(text) === 'pair') return void replayToContact('pair');
      if (transitStopRequest(text)) return void replayToContact();
    }
    const planet = namedFlight(text);
    if (planet && !dated && !shared) {
      startPlanetFlight(planet);
      return;
    }
    const suggestion = suggestions.reply(text, {platform:'screen',world,current:isExpedition(destination)?destination:undefined});
    if (suggestion && 'message' in suggestion) {
      const preview = suggestion.preview === 'polar' ? 'radar' : suggestion.preview;
      setMessage(preview && preview in nearbyTitles
        ? {scene:preview as Nearby,answer:suggestion.message}
        : suggestion.message);
      return;
    }
    const accepted = suggestion?.open;
    if (accepted === 'titan') {
      returnDragonfly();
      return;
    }
    if (accepted === 'curiosity' || accepted === 'polar' || accepted === 'clipper-earth')
      text = observationCommand[accepted];
    if (pilot.returnToMap && backToTitanMap(text)) {
      close();
      pilot.returnToMap();
      return;
    }
    if (nearbyRequest(text)) {
      setMessage(showNearby());
      return;
    }
    const map=mapCommand(text);
    if (host.dragonfly && map && map !== 'land' && map !== 'back' && map !== 'close' && map !== 'flyover') {
      close();
      host.dragonfly(map);
      return;
    }
    if (host.followNews?.(text)) {
      close();
      return;
    }
    const fourth = overviewGravity && !cinema && callistoRequest(text);
    if (fourth) { compareCallisto(fourth); return; }
    if (countable && oneLapRequest(text)) { playLap(text); return; }
    if (titan && entry.aim.mare && !entry.aim.dragonfly && compareMist(text,seaClock,reducedMotion)) {
      close();
      return;
    }
    const answer=surfaceAnswer(text) ?? sceneReading(text, sight) ?? ioReadingAnswer(text,world==='io',showingHeat?selected?.hotSpot:undefined);
    if (answer && lineup && sizeRequest(text)) { close(); return; }
    if(answer){setMessage(answer);return;}
    if(locateHeat(text))return;
    const parsed = parseCommand(text);
    const topic = newsTopic(text, place.level === 'system' ? undefined : place.moon ?? place.planet);
    const request = topic ? 'news' : guideRequest(text, true, watchSky ? place.planet : undefined, pass || abovePass || europaPass)
      ?? commandShortcut(text);
    const guide = isExpedition(accepted) ? accepted : request === 'discover' ? discovery
      : request === 'unseen' ? discoveries.fresh('screen', discovery, activeScene) : request;
    if (request === 'unseen' && !guide) { setMessage(finishedDiscoveries); return; }
    if (place.level === 'orbit' && landingTarget.site && parsed?.[0] === 'land' &&
        (!parsed[1] || parsed[1].id === landingTarget.id)) return send('land', landingTarget);
    if (guide === 'news') {
      close();
      host.news(topic, newsQuery(text).period, /\bheadlines\b/i.test(text));
      return;
    }
    if (isExpedition(guide)) {
      close();
      const pair = guide === 'resonance' ? mutualPullRequest(text) : undefined;
      if (guide === 'eclipse' && eclipse) send('play');
      else if (guide === 'eclipse' || host.start === 'eclipse') host.openFlight(guide, undefined, undefined, pair);
      else explore(guide, pair);
      return;
    }
    if (guide) {
      const result = runFlightAction(pilot, guide);
      if (panel === 'voice') setMessage(result);
      return;
    }
    if (
      place.level === 'surface' &&
      world === 'europa' &&
      !entry.aim.cruise &&
      /^(?:can we |please )?(?:zoom in on|show me|look at) jupiter[.!?]?$/i.test(text.trim())
    ) {
      setEntry({ ...entry, aim: { ...neutral(), zoom: optics.telephoto.scale } });
      close();
      return;
    }
    if (
      place.moon === 'moon' &&
      place.level === 'orbit' &&
      /^(?:fly to |visit |land (?:on |in )?)?tycho(?: crater)?[.!]?$/i.test(text.trim())
    ) {
      send('go', { ...current, feature: 'tycho' });
      return;
    }
    if (
      place.feature === 'tycho' &&
      /^(?:show |open )?(?:the )?(?:orrery time|clock|time controls)[.!]?$/i.test(text.trim())
    ) {
      send('clock');
      return;
    }
    if (place.feature === 'tycho' && /^(?:show |replay )?(?:the )?sunrise[.!]?$/i.test(text.trim())) {
      send('sunrise');
      return;
    }
    if (!parsed || (parsed[0] === 'go' && !parsed[1] && !selected)) {
      setMessage('Try “visit Europa”, “go back” or “pause”.');
      return;
    }
    send(parsed[0], parsed[1] ?? selected ?? current);
  }
  function listen() {
    if (!Recognizer || speech.current) return;
    let mic;
    try {
      mic = new Recognizer();
    } catch {
      setMessage('Speech unavailable. Type a command.');
      return;
    }
    speech.current = mic;
    mic.lang = 'en-US';
    setListening(true);
    setMessage('');
    mic.onresult = (e) => {
      if (speech.current === mic) command(e.results[0][0].transcript);
    };
    mic.onerror = () => {
      if (speech.current === mic) setMessage('Couldn’t hear a command. Try typing it below.');
    };
    mic.onend = () => {
      if (speech.current === mic) {
        speech.current = null;
        setListening(false);
      }
    };
    try {
      mic.start();
    } catch {
      mic.onerror();
      mic.onend();
    }
  }
  useEffect(() => {
    const cancelRequest = () => {
      flightRequest.current++;
    };
    if (!direct)
      return () => {
        cancelRequest();
        speech.current?.abort();
      };
    history.replaceState({ pilot: entry }, '');
    const pop = (e: PopStateEvent) => {
      if (e.state?.pilot) {
        flightRequest.current++;
        setTerrainStatus('');
        clearCommand();
        select(undefined);
        setEntry(e.state.pilot);
        const returning = e.state.pilot.step === entry.step - 1;
        if (entry.fromReading && returning) {
          setHeat(true);
          setReference(false);
          restoreReading(e.state.pilot.aim, entry.fromReading);
        } else if (entry.fromMap && returning) restoreMap(entry.fromMap);
        else {
          if (e.state.pilot.fromReading) {
            setHeat(false);
            setReference(true);
          }
          setPanel('dock');
        }
      }
    };
    window.addEventListener('popstate', pop);
    return () => {
      cancelRequest();
      window.removeEventListener('popstate', pop);
      speech.current?.abort();
    };
  }, [entry, direct, restoreMap, restoreReading, clearCommand]);
  useEffect(() => {
    if (!direct) return;
    const query = new URLSearchParams(location.search);
    const shot = query.get('shot'),
      replay = shot === 'tycho-eclipse',
      timed = replay || shot === 'tycho-sky';
    if ((!timed && shot !== 'tycho-sunrise') || location.pathname !== '/planets/earth') return;
    const token = ++flightRequest.current;
    Promise.all([loadTycho(), loadPeak(), timed ? Promise.all([preload(), loadHeights()]) : loadHorizons()])
      .then(() => {
        if (token !== flightRequest.current) return;
        setEntry({
          step: 0,
          place: { level: 'surface', planet: 'earth', moon: 'moon', feature: 'tycho' },
          aim: replay
            ? eclipseAim(readLens(query))
            : timed
              ? datedAim(window.innerWidth < window.innerHeight)
              : sunriseAim(),
        });
        if (replay) {
          const utc = Date.parse(query.get('utc') ?? '');
          const seek = utc >= eclipseStart && utc <= eclipseEnd;
          setDate(new Date(seek ? utc : eclipseStart));
          setRate(seek || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : eclipseRate);
          setPanel(seek ? 'clock' : null);
        } else if (timed) {
          const time = new Date(query.get('utc') ?? Date.now());
          setRate(0);
          setDate(Number.isFinite(time.getTime()) ? time : new Date());
          setPanel('clock');
        } else {
          setPaused(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
          setPanel(null);
        }
      })
      .catch(() => {
        if (token === flightRequest.current) setTerrainStatus('Tycho unavailable. Reload to retry.');
      });
  }, [direct, setDate, setRate]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        entry.aim.sunrise &&
        !(e.target instanceof HTMLInputElement) &&
        !e.altKey &&
        !e.metaKey &&
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const clock = entry.aim.sunrise;
        advanceSunrise(clock, e.key === 'ArrowLeft' ? -2 : 2);
        return;
      }
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pendingShore) setShore(undefined);
        else if (cinema) setCinema(false);
        else if (panel && panel !== 'dock' && panel !== 'focus') close();
        else if (shadow) perspective('tycho');
        else if (insideIo) seeIo(false);
        else if (flying || entry.aim.descent) send('hover');
        else send('back');
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      if (panel === 'waypoint' && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        send('voice');
        return;
      }
      if (lineup && ['1','2','3','4','z','l'].includes(e.key.toLowerCase())) return;
      const lens = lensOrder[Number(e.key) - 1];
      if (lens) {
        e.preventDefault();
        chooseLens(lens);
        return;
      }
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setCinema(false);
        const picker = eclipse ? 'clock' : 'lens';
        setPanel(panel === picker ? null : picker);
        return;
      }
      // The dock and journey notes keep focus for keyboard users. Preserve
      // native Space/Enter while allowing letter shortcuts such as V for Stella.
      if (e.target instanceof HTMLButtonElement && !e.target.closest('.tide-gestures') &&
          !(e.target.closest('.local-tide') && (e.key === 'ArrowDown' || /^[a-z]$/i.test(e.key))) &&
          !(e.target.closest('.pilot-panel[data-panel="dock"], .journey') && /^[a-z]$/.test(e.key))) return;
      if (lineup && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        clock.scrubPortrait(clock.portraitTime + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 2 : .25));
        clock.endScrub();
        return;
      }
      if (comparing && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        align(e.shiftKey ? 'replay-alignment' : 'alignment');
        return;
      }
      if (comparing && (world === 'io' || lineup) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        if (lineup) {
          setPortraitHeat(value => !value);
          close();
        } else toggleHeat();
        return;
      }
      if (comparing && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        compareShape(!circular);
        close();
        return;
      }
      if (e.key === 'ArrowDown' && (abovePass || aboveEclipse)) {
        e.preventDefault();
        send('back');
        return;
      }
      if (e.key === 'ArrowDown' && canFrameOrbit(place) && entry.aim.zoom > 1) {
        e.preventDefault();
        close();
        const zoom = entry.aim.zoom > orbitContextZoom + 0.1 ? orbitContextZoom : 1;
        setEntry({ ...entry, aim: { ...entry.aim, zoom } });
        return;
      }
      if (e.key === 'ArrowDown' && entry.fromSite) {
        e.preventDefault();
        if (!e.repeat) siteView('return-site');
        return;
      }
      if (inCycle && ['[', ']', '\\'].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) clock.setPace(e.key === '[' ? 'slower' : e.key === ']' ? 'faster' : 'normal-speed');
        return;
      }
      const controls: Record<string, Intent> = {
        t: 'clock',
        r: 'sunrise',
        f: flying ? 'hover' : 'fly',
        q: 'lower',
        e: 'higher',
        w: 'faster',
        s: 'slower',
      };
      const control = controls[e.key.toLowerCase()];
      if (
        canFly(place) &&
        control &&
        ((control !== 'sunrise' && control !== 'clock') || place.feature === 'tycho')
      ) {
        e.preventDefault();
        send(control);
        return;
      }
      const action: Record<string, Intent> = {
        ' ': paused ? 'play' : 'pause',
        ArrowUp: 'up',
        m: 'menu',
        l: 'land',
        v: 'voice',
        c: 'cinema',
        i: 'inspect',
        Home: 'home',
      };
      if (action[e.key]) {
        e.preventDefault();
        send(action[e.key], e.key === 'l' ? landingTarget : undefined);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  useEffect(() => {
    if (
      panel !== 'dock' &&
      panel !== 'focus' &&
      panel !== 'lens' &&
      !(panel === 'clock' && eclipse && !paused)
    )
      return;
    let timeout = 0;
    function fade() {
      if (
        (matchMedia('(hover:hover)').matches && document.querySelector('.pilot-panel button:hover')) ||
        document.querySelector(
          '.pilot-panel:has(:focus-visible, .pilot-hint), .tycho-eclipse:is(:hover,:focus-visible), .tycho-eclipse :focus-visible, .tycho-reading',
        )
      )
        timeout = window.setTimeout(fade, 600);
      else setPanel(null);
    }
    timeout = window.setTimeout(fade, 3200);
    return () => clearTimeout(timeout);
  }, [panel, entry, selected, eclipse, paused]);
  function journalLink() {
    // Hold this moment on return without interrupting the live flight.
    return snapshotLink(true);
  }
  function snapshotLink(hold = false) {
    if(rise)return hold ? undefined : location.origin+riseLink;
    return viewLink(location.origin, place, {
      aim: entry.aim, paused:hold || paused, eclipseTime: eclipse ? timeRef.current : undefined, skyFrame, meanSky:jupiterDisk?.natural, localTide:!cinema && jupiterDisk?.tideVisible, site: readingSite, seaTime: seaClock.value, rain:shower.enabled, phase: inCycle ? clock.current : undefined, pace,
      circular, heat, insideIo, ioForcing: clock.ioForcing, portraitHeat, reference, light, acceleration, pullPair, fromPair: gravity, tidalArrows, tideSource, lapElapsed: clock.lapElapsed, callisto,
    });
  }
  function openHeadset() {
    const link = snapshotLink();
    if (!link) return;
    const url = new URL(link);
    if (url.searchParams.get('scene') === 'orbit' && place.moon) url.searchParams.set('moon', place.moon);
    location.assign('/ar' + url.search);
  }
  function button(icon: keyof typeof icons, title: string, click: () => void, active = false) {
    return (
      <button
        type="button"
        aria-label={title}
        aria-description={icon === 'back' && entry.fromSite && !(canFrameOrbit(place) && entry.aim.zoom > 1.1)
          ? 'Return to your spot' : undefined}
        onClick={click}
        data-icon={icon}
        data-on={active}
        aria-pressed={['orbitMap', 'projector', 'angular', 'light', 'instant', 'resonance', 'sunrise', 'heat', 'gravity', 'acceleration', 'tidal', 'rain', 'flightPath'].includes(icon) ? active : undefined}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={icon === 'more' ? 3 : 1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icons[icon]} />
        </svg>
      </button>
    );
  }
  const comparisonButton =
    comparing &&
    button(
      circular ? 'oval' : 'circle',
      circular ? 'Restore eccentric orbits' : 'Compare circular orbits',
      () => {
        compareShape(!circular);
        close();
      },
      circular,
    );
  const pullOut = place.level !== 'system' && button('up', 'Pull back', () => send('up'));
  const lensButton = button('lens', 'Lens', () => setPanel('lens'));
  const flightButton =
    canFly(place) &&
    button(flying ? 'hover' : 'fly', flying ? 'Hover' : 'Fly', () => send(flying ? 'hover' : 'fly'));
  const switchSite =
    titan &&
    button(entry.aim.mare ? 'dunes' : 'waves', entry.aim.mare ? 'Titan dunes' : 'Kraken Mare', () =>
      changeSite(!entry.aim.mare),
    );
  const canLandHere = overDunes && !!entry.aim.cruise && !entry.aim.grounded && !entry.aim.descent;
  function landing(target: Destination) {
    const category = target.kind === 'planet' && getPlanetById(target.id)?.category;
    const label = target.hotSpot ? 'Land at ' + target.hotSpot.name :
      category === 'gas-giant' || category === 'ice-giant'
        ? 'View from ' + target.name + '’s cloud tops'
        : 'Land on ' + target.name;
    return button('land', label, () => send('land', target));
  }
  const tycho = place.feature === 'tycho';
  const nextAlignment = button('alignment', 'Next alignment', () => align('alignment'), !!alignment && !clock.ioExtreme);
  const firstAction = tideSource
    ? button('strongPull', 'Show strongest tide', () => compareTide('strongest'))
    : pullPair
    ? clock.returnPair === pullPair
      ? button('replay', 'Return to this alignment', () => comparePull('strongest'))
      : button('strongPull', 'Show strongest pull', () => comparePull('strongest'))
    : flexing && !circular
    ? clock.ioExtreme === 'io-near'
      ? button('relax', 'Io farthest from Jupiter', () => align('io-far'))
      : button('stretch', 'Io closest to Jupiter', () => align('io-near'))
    : aboveEclipse ? button('land', 'Back to the ice', () => send('back'))
    : mutual && !flying ? button('replay', 'Replay Europa eclipse', () => explore('europa-eclipse'))
    : pass ? pullOut : comparing
    ? nextAlignment
    : flightButton || pullOut;
  function toggleHeat() {
    close();
    setHeat(!heat);
    const site = selected?.hotSpot ?? entry.fromReading;
    if (!heat && site) restoreReading(entry.aim, site);
  }
  const heatButton = comparing && world === 'io' &&
    button('heat', 'Juno infrared hot spots', toggleHeat, heat);
  const secondAction = tideSource
    ? button('weakPull', 'Show weakest tide', () => compareTide('weakest'))
    : pullPair
    ? button('weakPull', 'Show weakest pull', () => comparePull('weakest'))
    : flexing && !circular ? heatButton : comparing
    ? clock.held && !clock.ioExtreme && !clock.opposite
      ? button('replay', 'Replay alignment', () => align('replay-alignment'))
      : comparisonButton
    : canLandHere
      ? button('land', 'Land here', () => send('land', current))
      : titan
        ? switchSite
        : tycho
          ? button('clock', 'Orrery time', () => send('clock'), dated)
          : lensButton;
  const commandButton =
    host.talking && host.stella
      ? button('voice', 'End conversation', host.stella, true)
      : button('voice', 'Voice or text command', () => send('voice'));
  // Keep the marked site while opening the command field. Dismissing
  // the action must also disarm a later, unrelated “fly there”.
  if (waypoint && panel !== 'waypoint' && panel !== 'voice') setWaypoint(undefined);
  function previewWaypoint() {
    const answer = sceneReading('Where is Jupiter from there?');
    if (!answer) return;
    waypointPress.current = null;
    setPanel('voice');
    setMessage(answer);
  }
  function markGround(target: Waypoint, x: number, y: number) {
    clearCommand();
    waypointPress.current = null;
    setWaypoint({target, x, y});
    setPanel('waypoint');
  }
  function moonDeparture(world: Companion, site: number[]) {
    const aim: Aim = { ...entry.aim, course: undefined };
    takeAim(aim, place);
    const cruise = entry.aim.cruise ?? launch(world);
    aim.cruise = { ...cruise, orientation: [...cruise.orientation], moving: true, speed: 0 };
    return { ...aim, hop: planHop(aim, world, site) };
  }
  function visitTideSite(site: TideSite) {
    if (!jupiterDisk) return;
    const id = jupiterDisk.site;
    const cruise = siteCruise(id, tideNormal(site));
    const pitch = Math.max(.06, Math.asin(site.cosine) - .12) - surfacePitch(true, 0, id);
    move(place, { ...neutral(), cruise, pitch }, true);
    close();
    return tideArrival(site);
  }
  function flyToWaypoint(target: Waypoint) {
    if ('dune' in target) return flyDunes(target.dune);
    if (!watchSky || !galilean(world)) return 'Choose a site on a Galilean moon first.';
    const aim = moonDeparture(world, target.moon);
    const skip = instant || reducedMotion;
    if (skip) advanceHop(aim, aim.hop.duration);
    move(place, aim, true);
    close();
    return skip ? 'Arrived at the selected site.' : 'Flying to the selected site. Drag or say “hover” to stop.';
  }
  const pilot = {
    rise,
    startRise: canRise ? startRise : undefined,
    finishRise: rise ? () => setJourney(undefined) : undefined,
    moonMarker: !!waypoint && 'moon' in waypoint.target,
    markMoonSite: watchSky && galilean(world) && !cinema && !flying && !entry.aim.pan
      ? (moon: number[], x: number, y: number) => markGround({moon}, x, y) : undefined,
    markDune: overDunes && !cinema && !paused && !flying && !entry.aim.dragonfly && !entry.aim.descent
      ? (dune: DuneSite, x: number, y: number) => markGround({dune}, x, y) : undefined,
    showEclipse: eclipse && !shared ? showEclipse : undefined,
    runEclipse: eclipse && !shared ? runEclipse : undefined,
    shadowView: eclipse ? shadow : undefined,
    preparingCoast: !!pendingShore,
    activeScene: isExpedition(destination) ? destination : undefined,
    discovery,
    showNearby,
    closeChoices: panel === 'more' || panel === 'nearby' ? close : undefined,
    choosePreview: (panel === 'more' || panel === 'nearby') && choices.length ? choosePreview : undefined,
    ringView,
    cloudSky,
    skyFrame: place.planet === 'jupiter' && !place.ioPass ? cloudSky ?? skyFrame : undefined,
    resumeSky: playedPaths || (europaPass || (!!saved?.phases && watchSky)) && !!galileanSky && !place.ioPass && !paused,
    stormGuide: cinema || photo || lineup ? undefined : stormGuide,
    photoBrief: chart ? reliefBrief(chart, 'browser') : opal.brief,
    sceneReading: (question: string, sight?: Sightline) => surfaceAnswer(question)?.answer ?? sceneReading(question, sight),
    markHorizon: choosingSite ? markHorizon : undefined,
    jupiterDisk,
    galileanSky: watchSky || aboveEclipse ? galileanSky : undefined,
    compareAurora:aurora.compare,
    plumePaths:paths.visible,
    lightning:lightning.storm,
    cloudSound: windSound.enabled ? windSound : undefined,
    drive: inspectingCraft?drive:undefined,
    tideSound: tideSound.enabled ? tideSound : undefined,
    titanSound: titanSound.enabled ? titanSound : undefined,
    titanMeter: titan ? titanMeter : undefined,
    seaClock, shower,
    nearDragonfly: overDunes && modelReady && !!inspectFrom(entry.aim),
    reportDragonfly: setModelReady,
    returnDragonfly,
    inspectDragonfly,
    visitTitanMap,
    returnToMap: entry.fromMap && !entry.aim.dragonfly ? previousView : undefined,
    visitReportWorld(target: Destination, restore: () => void) {
      const depth = stack.current.length;
      send('go', target);
      if (stack.current.length > depth) stack.current[depth].restore = restore;
    },
    horizon,
    flightControl,
    lookParent: watchSky ? lookParent : undefined,
    siteView,
    canReturnToSite: entry.fromSite,
    surfaceFootprint,
    startPlanetFlight: dated || shared || chart ? undefined : startPlanetFlight,
    reportHorizon: watchSky ? (band: string) => setReading({ place, band }) : undefined,
    landingTarget: place.level === 'orbit' &&
      (place.moon ? landingTarget.site : planetFlight(place.planet) && !place.feature)
      ? landingTarget : undefined,
    landingPreview: !readingSite && (panel === 'focus' || panel === 'voice') && place.level === 'orbit' && place.moon ? landingTarget.site : undefined,
    place,
    aim: entry.aim,
    send,
    explore,
    frame,
    shore,
    compareShape: (round: boolean) => {
      compareShape(round);
      close();
    },
    cinema,
    instant: instant || eclipse,
    transit,
    ioCrossing: (pass || abovePass) ? currentPass : undefined,
    reportCrossing: (pass || abovePass) ? (status: string, stop?: TransitStop) => {
      setCrossing({ place, status });
      if (stop && pendingStop === stop) {
        setStopPass(undefined);
        setPaused(true);
      }
    } : undefined,
    iceShot: iceShot || host.start === 'europa',
    ringPlane,
    resonance,
    surfaceClock: resonantSky ? clock : undefined,
    pullPair, acceleration,
    alignmentClock: comparing ? clock : undefined,
    align,
    tidalArrows, tideSource,
    tideReference: outlined,
    portraitHeat: lineup && portraitHeat,
    ioHeat: showingHeat, insideIo,
    hotSpot,
    lastSpot:showingHeat ? selected?.hotSpot : undefined,
    locateHeat,
    circular: inCycle && circular,
  };
  return (
    <div className="pilot" data-cinema={cinema} data-tycho={place.feature === 'tycho'}>
      {chart && <MelasMap view={chart} switchRegion={openMelas} close={()=>setChart(undefined)} fly={flyMap}
        mark={v=>setChart({...chart, marks:chart.marks.length===1 ? [...chart.marks,v] : [v]})}/>}
      {photo && <JupiterPhoto {...photo} voice={host.stella} talking={host.talking} />}
      <Publish
        host={host}
        settings={{
          view: place.level === 'system' ? 'orbit' : place.level,
          moonId: place.moon,
          sunlight: light,
          atEarthDistance: false,
          paused: dated || paused || !!host.mapOpen || !!photo || !!chart,
          skyDate: shared ? displayTime.toISOString().slice(0,10) : undefined,
          eclipseStatus:
            host.talking && entry.aim.eclipse
              ? (shadow ? shadowPhase(shadowGeometry(shadow.instant(displayTime.getTime()))) : eclipsePhase(displayTime.getTime(), entry.aim.eclipse)) + (paused ? ' · paused at ' + displayTime.toISOString().slice(11, 19) + ' UTC' : ' · playing')
              : undefined,
          pilot,
        }}
      />
      {jupiterDisk?.tideVisible && !cinema && <LocalTide disk={jupiterDisk} visit={visitTideSite}/>}
      {resonantSky && jupiterDisk?.orbitVisible && !cinema && (
        <IoOrbitGuide surface clock={clock} focus={world}
          source={jupiterDisk.orbitField?.source} follow={id => jupiterDisk.selectDot(id)} />
      )}
      {lineup && <TideGestures cinema={cinema} clock={clock} focus={followPortrait} menu={()=>send('menu')} hide={close}/>}
      {comparing && resonant(world) && !cinema && !hotSpot && (
        <IoOrbitGuide interior={insideIo && !circular} source={tidalArrows ? tideSource?.source ?? 'jupiter' : undefined} clock={clock} focus={world}
          compare={source => {
            const active = tidalArrows && source === (tideSource?.source ?? 'jupiter');
            setTides(!active);
            setField(active || source === 'jupiter' ? undefined : { target: world, source });
            close();
          }}
          follow={(id) => {
          if (world === id || followTideSource(id)) return;
          if (!id && returnToPair()) { close(); return; }
          move({ level: 'orbit', planet: 'jupiter', moon: id }, id && reference ? tideView(id) : neutral());
          close();
        }} />
      )}
      {host.micNotice && (
        <button className="app__voice-error" type="button" onClick={host.dismissNotice}>
          {host.micNotice}
        </button>
      )}
      {!cinema && partHint && partHint === entry.aim.dragonfly?.part && (
        <div className="pilot-terrain" role="status">{hardware[partHint].name}</div>
      )}
      {!panel && !cinema && projector.notice && <div className="pilot-terrain" role="status">{projector.notice}</div>}
      {terrainStatus && (
        <div className="pilot-terrain" role="status">
          {terrainStatus}
        </div>
      )}
      {shadow && eclipse && <ShadowGestures view={shadow} choose={perspective} menu={()=>send('menu')}/>}
      {panel === 'clock' && entry.aim.eclipse && !cinema && (
        <EclipseControls
          resume={()=>setRate(stopAt.current ? shadowSpeed : eclipseRate)} scrub={()=>{stopAt.current=undefined;}}
          side={shadow?.perspective} perspective={perspective}
          window={host.skyWindow}
          back={!direct ? () => send('back') : undefined}
          hangUp={host.talking ? host.stella : undefined}
          link={() => shadowLink(viewLink(location.origin, place, {
            aim: entry.aim, paused, eclipseTime: timeRef.current,
          }), shadow)}
          lens={entry.aim.eclipse}
          choose={chooseLens}
          voice={() => send('voice')}
          exit={() => send('clock')}
          hide={close}
        />
      )}
      {panel === 'clock' && dated && !eclipse && !cinema && (
        <div className="tycho-clock">
          <TimeControls precise>
            <TychoTargets
              onLook={(yaw, pitch) => setEntry({ ...entry, aim: { ...entry.aim, yaw, pitch } })}
            />
            <div className="tycho-actions">
              <button
                onClick={() => {
                  setDate(new Date(exampleTime));
                  setRate(600);
                  setEntry({ ...entry, aim: { ...datedAim(), yaw: -1.47, pitch: -0.16, zoom: 0.63 } });
                }}
              >
                Tycho sunrise
              </button>
              <button
                onClick={() => {
                  setDate(new Date(eclipseStart));
                  setRate(eclipseRate);
                  setEntry({ ...entry, aim: eclipseAim() });
                }}
              >
                Lunar eclipse
              </button>
              <button onClick={() => setPanel(null)}>Hide clock</button>
            </div>
          </TimeControls>
        </div>
      )}
      {panel === 'waypoint' && waypoint && !cinema && (
        <button type="button" className="pilot-waypoint" aria-label="Fly to this spot"
          title={'moon' in waypoint.target ? 'Fly to this spot · Hold to check Jupiter’s position' : 'Fly to this spot'}
          style={{left:waypoint.x, top:waypoint.y}}
          onPointerDown={event => { waypointPress.current = event.timeStamp; }}
          onContextMenu={event => {
            event.preventDefault();
            if ('moon' in waypoint.target && waypointPress.current !== null) previewWaypoint();
          }}
          onPointerCancel={() => { waypointPress.current = null; }}
          onClick={event => {
            // Some touch browsers retarget the original long-press click
            // to the newly mounted button. Require a fresh tap or keyboard.
            if (event.detail !== 0 && waypointPress.current === null) return;
            if (event.detail && 'moon' in waypoint.target && event.timeStamp - waypointPress.current! >= 500)
              previewWaypoint();
            else flyToWaypoint(waypoint.target);
          }}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M3 10 21 3l-7 18-3-8zM11 13 21 3"/>
          </svg>
        </button>
      )}
      {pendingShore && !panel && (
        <div className="pilot-panel">
          {button('back','Cancel Kraken Mare',()=>setShore(undefined))}
          <svg className="pilot-shore" role="progressbar" aria-label="Preparing Kraken Mare" viewBox="0 0 24 24">
            <path d={icons.waves} />
          </svg>
        </div>
      )}
      {panel && panel !== 'clock' && panel !== 'waypoint' && (
        <FlightPanel key={panel} panel={panel}>
          {panel === 'lens' && (
            <>
              <LensPicker
                active={lensOrder.find((key) => optics[key].scale === opticalScale(entry.aim, place))}
                choose={chooseLens}
              />
              {button('close', 'Close', close)}
            </>
          )}
          {panel === 'focus' && selected && hotSpot && (
            <>
              <div className="pilot-source">
                <strong>{hotSpot.name}</strong>
                <small>{measurement(hotSpot)} · 4.8 μm</small>
              </div>
              {landing(landingTarget)}
              <CopyView link={snapshotLink} />
              {headset && button('headset', 'Open this view in headset', openHeadset)}
              {button('info', 'Inspect hot spot', () => send('inspect',selected))}
              {button('close','Close',close)}
            </>
          )}
          {panel === 'focus' && selected && !hotSpot && (
            <>
              {button('back', 'Back', () => send('back'))}
              {choosingSite && landingTarget.site && !host.talking ? commandButton : <strong>{selected.name}</strong>}
              {landing(selected)}
              {comparisonButton}
              {button('info', 'Inspect', () => send('inspect', selected))}
              {button('more', 'More', () => setPanel('more'))}
            </>
          )}
          {panel === 'dock' && (
            <>
              {button('back', 'Back', () => send('back'))}
              {pullPair && button('pair', pairLabel(pullPair), () => {
                clock.clearPullStop();
                setGravity(nextPullPair(pullPair));
              })}
              {/* Remove the focused launch button on takeoff. Reusing it as
                  Lens would redirect Space from pausing to changing lenses. */}
              {inspectingCraft && !drive.flight && !paused && button('fly','Fly Dragonfly',drive.depart)}
              {(!inspectingCraft || drive.flight || paused) && (lineup ? button('resonance','Orbital resonance',()=>explore('resonance')) : entry.aim.dragonfly ? lensButton : firstAction)}
              {drive.flight && button('flightPath',drive.guideLabel,drive.toggleGuide,drive.flight.guide)}
              {drive.flight && button(drive.flight.fixed?'fly':'dunes',drive.flight.fixed?'Follow Dragonfly':'Watch from the dunes',()=>drive.watch(!drive.flight!.fixed))}
              {inspectingCraft && !drive.flight && (!paused || drive.running) && button(drive.running?'stop':'rotor',drive.label,drive.toggle,drive.running)}
              {(drive.sampling || drive.detecting) && button('lens', drive.detecting ? 'Show the drill' : 'Show DraGNS detectors',
                () => identifyPart(drive.detecting ? 'skids' : 'dragns', true))}
              {inspectingCraft && drive.compareBed && button('wind',drive.bedLabel,drive.toggleBed,drive.before)}
              {inspectingCraft && drive.running && !drive.flight && !paused &&
                button('wind',drive.washLabel,drive.toggleWash,!drive.gentle)}
              {lineup ? comparisonButton : !entry.aim.dragonfly && secondAction}
              {button(paused ? 'play' : 'pause', paused ? 'Resume' : 'Pause', () =>
                send(paused ? 'play' : 'pause'),
              )}
              {commandButton}
              {button('more', 'More', () => setPanel('more'))}
            </>
          )}
          {(panel === 'nearby' || panel === 'more') && (
            atSea ? <PassageStrip visit={flightControl} /> :
              related.length > 0 && <NearbyScenes choices={related} open={openNearby} />
          )}
          {panel === 'nearby' && button('close', 'Close scenes', close)}
          {panel === 'more' && (
            <>
              <div className="pilot-tools pilot-actions" role="group" aria-label="Scene actions">
                {jupiterDisk && !resonantSky && (shadowVisit || (!flying && horizon && horizon !== 'entirely below')) &&
                  button('moonShadow', shadowVisit ? restoreLabel : shadowLabel,
                    () => showMoonShadow(shadowVisit ? 'restore' : 'stage', true))}
                {resonantSky && jupiterDisk && button('orbitMap', jupiterDisk.orbitLabel,
                  () => { jupiterDisk.toggleMap(); close(); }, jupiterDisk.orbitVisible)}
                {jupiterDisk && button('tidal',jupiterDisk.tideLabel,()=>{jupiterDisk.toggleTide();close();},jupiterDisk.tideVisible)}
                {jupiterDisk && button('angular',diskLabel,()=>{jupiterDisk.toggle(); close();},jupiterDisk.natural)}
                {world==='mars' && button('radar',place.olympus?'Olympus Mons route map':'Melas Chasma route map',()=>openMelas())}
                {titan && entry.aim.mare && button('rotor', 'Inspect Dragonfly', inspectDragonfly)}
                {overDunes &&
                  modelReady &&
                  !entry.aim.dragonfly &&
                  inspectFrom(entry.aim) &&
                  button('lens', 'Inspect Dragonfly', inspectDragonfly)}
                {overDunes && modelReady && !entry.aim.dragonfly && !entry.aim.homeward &&
                  !entry.aim.descent && !paused && (flying || !inspectFrom(entry.aim)) &&
                  button('rotor', 'Return to Dragonfly', returnDragonfly)}
                {(pass || (mutual && !flying)) && flightButton}
                {!lineup && !pass && (canFly(place) || comparing || place.level === 'orbit') && pullOut}
                {!lineup && (comparing || titan || tycho || place.level === 'orbit') && lensButton}
                {!lineup && place.level === 'orbit' && landing(landingTarget)}
                {comparing && !lineup && !related.includes('tide-lineup') && button('lineup','Compare tides',()=>explore('tide-lineup'))}
                {lineup && button('heat', 'Juno infrared hot spots', () => { setPortraitHeat(!portraitHeat); close(); }, portraitHeat)}
                {insideIo && !circular && button('halfOrbit', ioDrive === 'half' ? 'Restore original orbit' : 'Halve Io’s eccentricity', () => {
                  if (ioDrive === 'half') clock.resetForcing();
                  else clock.setForcing('half');
                  close();
                }, ioDrive === 'half')}
                {insideIo && !circular && button(tugsOff ? 'relink' : 'unlink', forcingLabel(tugsOff), () => {
                  clock.setForcing(tugsOff);
                  close();
                }, tugsOff)}
                {comparing && world==='io' && button('interior',insideIo?'Close cutaway':'Inside Io',()=>seeIo(!insideIo),insideIo)}
                {(tideSource || !flexing || circular) && heatButton}
                {showingHeat && button('brightest','Brightest hot spot on Io',()=>visitReading(brightest))}
                {countable && button(tideSound.icon, tideSound.label, tideSound.cycle, tideSound.enabled)}
                {overviewGravity && clock.counting && button('bothOrbits', callisto ? 'Hide Callisto' : 'Compare Callisto',
                  () => compareCallisto(callisto ? 'hide' : 'show'), callisto)}
                {countable && (clock.counting
                  ? button('replay', 'Replay this lap', () => playLap('replay'))
                  : button('lap', 'Play one Ganymede lap', () => playLap()))}
                {inCycle && button('slow', pace === 1 ? 'Half speed' : 'Normal speed', () => {
                  clock.setPace(pace === 1 ? 'half-speed' : 'normal-speed');
                  close();
                }, pace !== 1)}
                {tidalView && button('tidal', tidalArrows ? 'Hide tidal arrows' : 'Show tidal arrows',
                  () => { setField(undefined);setTides(!tidalArrows); close(); }, tidalArrows)}
                {tidalView && tidalArrows && button('pair', sourceLabel(world,nextField),
                  () => { setField(nextField);close(); })}
                {overviewGravity && button('gravity', pullPair ? 'Hide gravity arrows' : 'Show gravity arrows', () => {
                  clock.clearPullStop();
                  setAcceleration(false);
                  setGravity(pullPair ? undefined : clock.heldPair ?? 'io-europa');
                  close();
                }, !!pullPair)}
                {pullPair && button('acceleration', acceleration ? 'Show equal forces' : 'Compare accelerations', () => {
                  setAcceleration(!acceleration);
                  close();
                }, acceleration)}
                {pullPair && nextAlignment}
                {comparing && !place.moon && !clock.opposite && !pullPair &&
                  button('opposite', 'Io and Europa on opposite sides', () => align('opposite-sides'))}
                {comparing && !outlined && !related.includes(resonant(world) ? flexScenes[world] : 'io-flex') && button('stretch', 'Watch ' + (resonant(world) ? current.name : 'Io') + ' flex',
                  () => explore(resonant(world) ? flexScenes[world] : 'io-flex'))}
                {(tideSource || (flexing && !circular)) && nextAlignment}
                {outlined && !insideIo && button('stretch', 'Hide reference outline', () => { setReference(false); close(); })}
                {(tideSource || pullPair || (flexing && !circular) || (comparing && clock.held && !clock.ioExtreme && !clock.opposite)) && comparisonButton}
                {aurora.focused && button('waves',aurora.label,()=>{aurora.toggle();close();},aurora.compare)}
                {cloudFlight && cloudSky && button('gravity', 'Show the pull between Io and Europa', () => explore('resonance', 'io-europa'))}
                {cloudFlight && world==='jupiter' && button('lightning',lightning.label,()=>{lightning.toggle();close();},!!lightning.storm)}
                {ringView?.world === 'uranus' && button('ringShadow', 'Look at the rings', () => {
                  const result = lookRings();
                  if (!ringView.visible) { setMessage(result); setPanel('voice'); }
                })}
                {marsSky && button('brightest', 'Look at the Sun', () => {
                  const result = lookSun();
                  if (!entry.aim.sunAboveHorizon) { setMessage(result); setPanel('voice'); }
                })}
                {saturnCloud && button('photo', ringPhotoLabel, () => opal.show('full', ringPhoto))}
                {canVisitShadow && button('ringShadow', place.ringShadow ? 'Return to ring shadows' : 'Visit ring shadows', visitShadow)}
                {cloudFlight && button(windSound.icon, windSound.label, windSound.cycle, windSound.enabled)}
                {titan && entry.aim.mare && button('rain',shower.enabled?'Stop the rain':'Make it rain',()=>setRain(!shower.enabled),shower.enabled)}
                {titan && button(titanSound.icon, titanSound.label, titanSound.cycle, titanSound.enabled)}
                {entry.aim.mare && !entry.aim.shoreRun && button('brightest', 'Look at the reflection', () => flightControl('look-glint'))}
                {onIo && button('flightPath', paths.label, () => {paths.toggle();close();}, paths.visible)}
                {onIo && button('plume', 'Galileo’s image of Io’s plumes', () => opal.show('full', plumePhoto))}
                {place.level !== 'system' && place.planet === 'jupiter' &&
                  (atAuroras ? button('photo', auroraPhotoLabel, () => opal.show('full', auroraPhoto)) : button('photo', 'Hubble map of Jupiter', () => opal.show('full')))}
                {world==='titan' && host.dragonfly && !related.includes('radar') && button('radar','Cassini radar',()=>{close();host.dragonfly?.('polar')})}
                {world==='titan' && host.dragonfly && !related.includes('radar') && button('photo','Dragonfly landing map',()=>{close();host.dragonfly?.('titan')})}
                {canLandHere && !related.includes('kraken') && switchSite}
                {entry.aim.mare &&
                  !paused &&
                  button('shore', 'Approach shoreline', () => {
                    const error = shore();
                    if (error) {
                      setPanel('voice');
                      setMessage(error);
                    }
                  })}
                {tycho &&
                  button(
                    'sunrise',
                    entry.aim.sunrise ? 'Replay sunrise' : 'Watch sunrise',
                    () => send('sunrise'),
                    !!entry.aim.sunrise,
                  )}
                {(entry.aim.sunrise || dated) &&
                  button('photo', 'Photo view', () => {
                    close();
                    setEntry({ ...entry, aim: tychoArrival() });
                  })}
                {(pass || abovePass) && button('transitStop', nextStop.label, () => replayToContact(nextStop.target), !!pendingStop)}
                {(pass || abovePass) && headset && button('headset', 'Open transit model in headset', () => location.assign('/ar?scene=io-transit'))}
                {canRise && button('up', riseLabel, () => startRise())}
                {world === 'europa' && place.level === 'surface' && host.cryobot &&
                  button('land', 'Watch a cryobot break through', host.cryobot)}
                {world === 'europa' && place.level === 'surface' && !related.includes('io-transit') &&
                  button(pass ? 'replay' : 'alignment', pass ? 'Replay Io transit' : 'Watch Io cross Jupiter',
                    () => explore('io-transit'))}
                {resonant(world) && !related.includes('resonance') &&
                  place.level === 'surface' &&
                  button('resonance', 'Orbital resonance', () => explore('resonance'))}
                {!lineup && place.planet === 'jupiter' && (resonance || !related.includes('resonance')) &&
                  place.level === 'orbit' &&
                  button(
                    'resonance',
                    related.includes('resonance') ? 'All Jupiter moons' : 'Orbital resonance',
                    () => {
                      setCircular(false);
                      if (place.ioPass) return explore('resonance');
                      setResonance(!resonance);
                      close();
                    },
                    resonance,
                  )}
              </div>
              <div className="pilot-tools" role="group" aria-label="View options">
                {button('info', 'About this scene', () => send('inspect', current))}
                {button('home', 'Solar system', () => send('home'))}
                {!lineup && place.level === 'orbit' && button('light', 'Sunlight', () => send('light'), light)}
                {button('cinema', 'Cinema', () => send('cinema'))}
                {'captureStream' in HTMLCanvasElement.prototype && button('projector',
                  projector.active ? 'Stop presenting' : 'Present in another window',
                  () => { projector.toggle(); close(); }, projector.active)}
                {button('instant', 'Instant transitions', () => setInstant((v) => !v), instant)}
              </div>
              <div className="pilot-tools" role="group" aria-label="Navigation">
                {button('back', 'Flight controls', () => setPanel('dock'))}
                {host.stella &&
                  button(
                    'stella',
                    host.talking ? 'End conversation' : 'Talk to Stella',
                    host.stella,
                    host.talking,
                  )}
                {place.ringShadow && <CopyView link={snapshotLink} label="Copy ring shadow flight link" />}
                {(titan || shareMoon || countable) && (
                  <><CopyView link={snapshotLink} />{!rise && <JournalButton target={{link:journalLink}} />}</>
                )}
                {headset && (rise || countable || titan || shareMoon) && button('headset', 'Open this view in headset', openHeadset)}
                {!direct
                  ? button('exit', 'Exit exploration', host.exit)
                  : button('exit', 'Exit prototype', () =>
                      location.assign('/planets/' + place.planet + '?explore=orbit'),
                    )}
                {button('close', 'Close', close)}
              </div>
            </>
          )}
          {panel === 'info' && selected && hotSpot && (
            <>
              <div className="pilot-reading">
                <strong>{hotSpot.name}</strong>
                <small>{hotSpot.code} · {Math.abs(hotSpot.lat)}°{hotSpot.lat<0?'S':'N'} · {hotSpot.west}°W</small>
                <small className="pilot-note">
                  <b>{measurement(hotSpot)}</b> · Juno average at 4.8 μm<br />
                  This ranks {brightnessRank(hotSpot)} of 266 by infrared brightness.
                  The reading alone can’t tell us the temperature or whether it’s erupting today.
                </small>
                {observationNote && <small className="pilot-note">
                  {observationNote.fact}{' '}
                  <a href={observationNote.source} target="_blank" rel="noreferrer">{observationNote.label}</a>
                </small>}
                <small className="pilot-note"><IoHeatCredit compact /></small>
              </div>
              {spacecraft && button('photo', 'Spacecraft image of ' + hotSpot.name, () => opal.show('full', spacecraft))}
              {hotSpot!==brightest && button('brightest','Brightest hot spot on Io',()=>visitReading(brightest))}
              {fainter && button('fainter','Next fainter hot spot',()=>visitReading(fainter))}
              {button('voice','Ask about this hot spot',()=>send('voice',selected))}
              {button('close','Close',close)}
            </>
          )}
          {panel === 'info' && selected && !hotSpot && (
            <>
              <div>
                <strong>{lineup ? 'Tidal comparison' : selected.name}</strong>
                {profile && <TideProfile id={profile} clock={clock} circular={circular} />}
                <Notes>
                {profile && <summary className="pilot-sources">Model &amp; sources</summary>}
                {place.level === 'sky' && rockyWorld(world) && (
                  <small className="pilot-note"><RockyCredit id={world} /></small>
                )}
                {place.level === 'surface' && world === 'moon' && selected.id === world && (
                  <small className="pilot-note">
                    {tycho ? <TychoCredit photo={!dated && !entry.aim.sunrise} /> : lunarArt}
                  </small>
                )}
                {place.ioOrigin && <small className="pilot-note">
                  Started at {place.ioOrigin.name} · {place.ioOrigin.code}. Juno measured infrared emission here.
                </small>}
                {world === 'io' && place.level === 'surface' && <small className="pilot-note">
                  Illustrated lava and terrain. Imagined vent, enhanced color and 60× playback.
                  {paths.visible && <> {plumeStory} <a href={plumePhoto.source} target="_blank" rel="noreferrer">Galileo plume heights</a>.</>}
                  {' '}Plume height inspired by{' '}
                  <a href="https://science.nasa.gov/image-article/apod-2002-june-22-io-the-prometheus-plume/" target="_blank" rel="noreferrer">Galileo at Prometheus</a>. Strands inspired by the larger plume at{' '}
                  <a href={fountainSource} target="_blank" rel="noreferrer">Tvashtar · New Horizons</a>.
                </small>}
                {(pass || abovePass) && (
                  <small className="pilot-note">
                    {abovePass
                      ? 'Gold shows Jupiter’s disk as seen from Europa. Blue follows Io’s shadow when it reaches Jupiter.'
                      : 'Watch for two crossings. Io passes in front of Jupiter, while its shadow follows the direction of sunlight.'}{' '}
                    Staged alignment with enlarged moons, compressed distances and accelerated motion.
                  </small>
                )}
                {jupiterDisk && <small className="pilot-note">{jupiterDisk.explanation}{' '}
                  {jupiterDisk.tideVisible && <>{tideKey}{' '}
                    <a href="https://cosmo.nyu.edu/roman/courses/astrophysics_2021/Astrophysics7.pdf#page=3" target="_blank" rel="noreferrer">NYU · Tidal forces ↗</a>{' '}
                  </>}
                  <a href="https://ssd.jpl.nasa.gov/planets/phys_par.html" target="_blank" rel="noreferrer">JPL · Radius ↗</a>{' '}
                  <a href="https://ssd.jpl.nasa.gov/sats/elem/" target="_blank" rel="noreferrer">JPL · Distances ↗</a>
                </small>}
                {lineup && portraitHeat && <small className="pilot-note"><IoHeatCredit /></small>}
                {lineup && <small className="pilot-note">Io, Europa and Ganymede normally appear at equal size. Ask “show me their real sizes” for a ten-second comparison using <a href="https://ssd.jpl.nasa.gov/sats/phys_par/" target="_blank" rel="noreferrer">JPL mean radii</a>. During a count, the bright rim tracks time through one orbit. Solid dots count completed orbits. Drag sideways to rewind or advance. Shared links hold the count. The dashed circles show spheres of equal volume. Stretch is magnified separately for each moon. Lighting is illustrative.</small>}
                {!lineup && resonance && place.planet === 'jupiter' && place.level === 'orbit' && (
                  <small className="pilot-note">
                    {!place.moon && 'Drag Io, Europa or Ganymede to change the time. Their bright trails span equal time. '}
                    {overviewGravity && callisto && <>Drag Callisto along the mint arc or select a dot for each completed Io orbit. In one Ganymede orbit it covers about 43% of a circle. The starting point and spacing are illustrative. <a href="https://ssd.jpl.nasa.gov/sats/elem/" target="_blank" rel="noreferrer">JPL orbital periods</a>{' '}</>}
                    {circular
                      ? 'Circular comparison. The moons keep the same rhythm. Each stays the same distance from Jupiter, so its tidal bulge holds steady in this model.'
                      : 'Io makes four circuits to Europa’s two and Ganymede’s one. Gold links mark alignments. Repeated tugs keep the orbits oval. Each moon stretches more as it nears Jupiter. Internal friction turns flexing into heat.'}{' '}
                    {outlined && !flexing && 'The dashed circle shows a sphere of the same volume. Each moon’s shape change is magnified separately. Drag violet Ganymede through one lap to compare the rhythm. '}
                    {insideIo && <>{ioInteriorNote} {forcingNote} {powerNote} <a href={powerSource} target="_blank" rel="noreferrer">Wisdom · Tidal heating</a>{' '} <a href={ioInteriorSource} target="_blank" rel="noreferrer">NASA · Inside Io</a>{' '}</>}
                    {flexing && 'Drag any moon in the inset. In one lap of violet Ganymede, blue Europa makes two and gold Io makes four. Orbit spacing is compressed. The dashed outline marks a sphere with the same volume as Io. Compare the limb nearest Jupiter with the top and bottom. On Io the solid surface can move by about 100 metres. '}
                    {tidalArrows && <>{fieldBrief(tideSource)} <a href="https://ssd.jpl.nasa.gov/sats/elem/" target="_blank" rel="noreferrer">JPL</a>{' '}</>}
                    {pullPair && <>{pullExplanation(pullPair, acceleration)} <a href={acceleration ? "https://ssd.jpl.nasa.gov/sats/phys_par/" : "https://ssd.jpl.nasa.gov/sats/elem/"} target="_blank" rel="noreferrer">JPL</a>{' '}</>}
                    Orbit shapes, pace and stretching are exaggerated. Shadows are brightened.{' '}
                    <a
                      href="https://science.nasa.gov/jupiter/jupiter-moons/io/facts/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      NASA
                    </a>
                  </small>
                )}
                {resonantSky && (
                  <small className="pilot-note">
                    The 4:2:1 orbital rhythm continues overhead. {circular ? 'Circular comparison.' : 'Orbit shapes are exaggerated.'} Pull back to see tidal stretching.
                  </small>
                )}
                {selected.id === 'io' && comparing && (
                  <small className="pilot-note">
                    <IoHeatCredit />
                  </small>
                )}
                {galilean(selected.id) && selected.id !== 'europa' && !comparing && (
                  <small className="pilot-note">
                    {selected.id === 'ganymede' && place.level === 'orbit'
                      ? <>{auroraNote} {aurora.compare && goldGuide} <a href={auroraSource} target="_blank" rel="noreferrer">NASA · Hubble</a>{' '}</>
                      : <>Artist’s impression of {skyNames[selected.id]}’s surface. Relief and lighting are illustrative.</>}
                    {geology && <> {geology.observation}{' '}
                      <a href={geology.source} target="_blank" rel="noreferrer">Galileo · {geology.reference}</a>{' '}</>}
                    {selected.id==='io' && ' Glowing fissures are imagined, separate from Juno measurements.'}
                    {!jupiterDisk?.natural && ' Jupiter and the moons are enlarged. ' }
                    <a href={'https://science.nasa.gov/jupiter/jupiter-moons/'+selected.id+'/facts/'}
                      target="_blank" rel="noreferrer">NASA · {skyNames[selected.id]}</a>
                  </small>
                )}
                {selected.id === 'europa' && (
                  <small className="pilot-note">
                    Artist’s impression of Europa’s ice. The ridges and fractures are generated.{' '}
                    {!jupiterDisk?.natural && 'Jupiter and its moons are enlarged for visibility. '}
                    {europaPass && 'Staged eclipse · Enlarged moons and compressed distances. Shadow lighting and ice are illustrative. '}
                    {pass && 'The transit is staged with compressed distances and time. '}
                    <a
                      href="https://science.nasa.gov/jupiter/jupiter-moons/europa/facts/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      NASA · Europa
                    </a>
                  </small>
                )}
                {cloudFlight && <small className="pilot-note">Wind sounds are imagined. The speaker cycles through soft, louder and off.</small>}
                {titan && <small className="pilot-note">Wind and shoreline sounds are imagined. The speaker cycles through soft, louder and off.</small>}
                {selected.id === 'titan' && entry.aim.mare && (
                  <small className="pilot-note">
                    Kraken Mare · Artist’s impression of a northern sea of methane and ethane. Shoreline, low mist and
                    waves are illustrative. Evidence for waves is indirect. The simulated rock grain uses texture statistics from{' '}
                    <a href={grainSource} target="_blank" rel="noreferrer">Curiosity on Mars · NASA/JPL-Caltech/MSSS</a>.{' '}
                    <a
                      href="https://science.nasa.gov/resource/titans-north-annotated-with-text/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Cassini radar
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://dspace.mit.edu/entities/publication/37eb57a7-a6aa-4bd4-888c-2729fcfe520b"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Wave research
                    </a>{' · '}
                    <a href={rainSource} target="_blank" rel="noreferrer">NASA · Methane rain</a> (shower imagined){' · '}
                    <a href={fogSource} target="_blank" rel="noreferrer">South polar fog study</a>{' · '}
                    <a href={hazeSource} target="_blank" rel="noreferrer">NASA · Haze</a>
                  </small>
                )}
                {selected.id === 'titan' && !entry.aim.mare && (
                  <small className="pilot-note">
                    {entry.aim.dragonfly && (drive.flight?scoutNote:drive.detecting?detectorNote:drive.sampling?sampleNote:rotorNote)+' '}
                    {entry.aim.dragonfly && (drive.running || entry.aim.dragonfly.part==='rotors') && <>
                      {sandNote}{' '}<a href={sandStudy} target="_blank" rel="noreferrer">APL · Sand experiment concept</a>{' · '}
                    </>}
                    {entry.aim.dragonfly?.part && (
                      <>{hardware[entry.aim.dragonfly.part].fact}{' '}
                        <a href={hardware[entry.aim.dragonfly.part].source} target="_blank" rel="noreferrer">NASA</a>{' · '}</>
                    )}
                    Artist’s impression inspired by Ahmakiq Undae, Dragonfly’s planned landing region south of Selk Crater. The icy stones recall
                    Huygens at a different site. Terrain, spacecraft finish and placement are illustrative.{' '}
                    <a href="https://science.nasa.gov/3d-resources/dragonfly/" target="_blank" rel="noreferrer">
                      Dragonfly model adapted from Gary Allen Backus / Backus Creative Imaging via NASA
                    </a>{' · '}
                    <a href="https://science.nasa.gov/mission/dragonfly/" target="_blank" rel="noreferrer">
                      NASA Dragonfly
                    </a>{' '}
                    ·{' '}
                    <a href="https://science.nasa.gov/mission/cassini/" target="_blank" rel="noreferrer">
                      Cassini–Huygens
                    </a>
                  </small>
                )}
                {cloudFlight && world !== 'neptune' && (
                  <small className="pilot-note">
                    Artist’s impression of {current.name}’s cloud tops. The shapes, colors and wind speeds are illustrative.{' '}
                    <a href={`https://science.nasa.gov/${world}/facts/`} target="_blank" rel="noreferrer">
                      NASA · {current.name}
                    </a>
                    {world==='uranus' && <> · <a href={ringFrames.uranus.source} target="_blank" rel="noreferrer">PDS · Ring radii</a> · Rings widened and brightened. Sun enlarged for visibility.{place.ringSky && ' Sun angle staged.'}</>}
                    {world==='saturn' && <> · <a href="https://science.nasa.gov/photojournal/natures-canvas/" target="_blank" rel="noreferrer">Cassini · Ring shadows</a> · Shadow strength is illustrative.</>}
                    {cloudSky && <> · The moonrise is staged. Moons are enlarged, distances compressed and a rotation lasts eight minutes. </>}
                    {world==='jupiter' && <> · <a href={lightningSource} target="_blank" rel="noreferrer">Juno lightning</a> · Glow location, color and timing are imagined.</>}
                  </small>
                )}
                {!lineup && place.planet === 'jupiter' && !cloudFlight && <small className="pilot-note"><JupiterCredit /></small>}
                {!lineup && place.planet === 'neptune' && <small className="pilot-note"><NeptuneCredit /></small>}
                </Notes>
                {lineup ? <small>Voyager and Galileo mosaics · NASA/JPL/USGS</small> : <small>{info ? info.diameter.toLocaleString() + ' km across' : 'Our star'}</small>}
              </div>
              {selected.id !== current.id &&
                selected.kind !== 'sun' &&
                button('go', 'Focus', () => send('go', selected))}
              {!lineup && (selected.id !== current.id || place.level === 'orbit') &&
                selected.kind !== 'sun' &&
                landing(selected)}
              {button('voice', 'Ask about this object', () => send('voice', selected))}
              {button('close', 'Close', close)}
            </>
          )}
          {panel === 'voice' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = String(new FormData(e.currentTarget).get('command'));
                command(text);
                e.currentTarget.reset();
              }}
            >
              {typeof message !== 'string' && <NearbyScenes choices={[message.scene]} open={openNearby} />}
              <small role="status">
                {typeof message !== 'string' ? message.answer : message ||
                  (listening
                    ? 'Listening…'
                    : Recognizer
                      ? 'One command. Your browser may send audio to its speech service.'
                      : 'Speech unavailable here. Type a command.')}
              </small>
              <div>
                {host.stella &&
                  !host.talking &&
                  button('stella', 'Talk to Stella', () => {
                    if (waypoint) setPanel('waypoint');
                    else close();
                    host.stella?.();
                  })}
                {!host.talking && Recognizer && button('voice', 'Listen once', listen, listening)}
                <input
                  aria-label="Command"
                  name="command"
                  placeholder={waypoint ? 'Fly there' : typeof message !== 'string' ? 'Ask Stella' : entry.aim.dragonfly ? 'Show me the antenna' : choosingSite ? (landingTarget.site ? 'Can I see Jupiter from there?' : 'Find a spot with Jupiter on the horizon') : readingSite ? 'Why is this spot so bright?' : showingHeat ? 'Show me the brightest hot spot' : entry.aim.mare ? 'Is this water?' : titan ? 'Is this real?' : watchSky && world === 'io' ? 'Why lava?' : watchSky && galileanSky ? 'Which moons are up?' : comparing ? 'Which moons are lining up?' : 'Take me to Europa'}
                  autoComplete="off"
                />
                <button type="submit" aria-label="Run command">
                  ↵
                </button>
                {button('close', 'Close', close)}
              </div>
            </form>
          )}
        </FlightPanel>
      )}
    </div>
  );
}
