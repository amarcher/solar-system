import {readDraft, type RiseDraft} from './features/journal/riseDraft';
import { summitPair } from './features/pilot/melas';
import { flightEntry } from './features/pilot/flightEntry';
import { auroraRequest } from './features/pilot/auroraStudy';
import {Descent,route as venusRoute,requestDescent} from './features/venus/descent';
import {restoreStudy} from './features/interior/studyLink';
import {BlueDot,dotRequest} from './features/dot/model';
import {Passage,passageRequest} from './features/neptune/passage';
import {Seasons,seasonEntry,seasonLaunch} from './features/seasons/model';
import {moonRoute} from './features/mercury/polar';
import {Dawn,requestShackleton,route as mercuryRoute,requestIce,requestDawn} from './features/mercury/dawn';
import { linkedOcean, type OceanStop } from './features/ocean/link';
import {Dive,diveRequest,probeRequest,europaRoute,type Sea} from './features/ocean/dive';
import {linkedExposure, type Exposure} from './features/plumes/photos';
import {Plumes,plumeRequest,route as plumeRoute} from './features/plumes/model';
import {linkedTrace} from './features/interior/footprint';
import {JupiterSection,namedSection,enterSection} from './features/interior/jupiter';
import {StudyDialog} from './features/interior/StudyDialog';
import {isRingStop,ringScene,visitRing,ringDemo,ringChapters,type RingStop} from './journey/rings';
import {showRain} from './features/rings/rain';
import {showBreakup} from './features/rings/breakup';
import { isShadowStop, shadowSide, shadowRun } from './journey/shadow';
import { demonstrateFootprint, isFootprintStop } from './journey/footprint';
import { homeWorld, isHomeStop } from './journey/home';
import { readChapter } from './journey/chapterLink';
import { skyCameraAngles } from './astronomy/skyFinder';
import { starts } from './journey/outerWorlds';
import { demonstrateImpossible, impossibleScene, isImpossibleStop } from './journey/impossible';
import { linkedJourney } from './journey/routes';
import {useJourneyNarration} from './journey/useJourneyNarration';
import {JourneyBar} from './journey/JourneyBar';
import {useJourney} from './journey/useJourney';
import { siteSunsetRequest } from './features/sunsets/model';
import { GaiaDialog } from './features/gaia/GaiaDialog';
import { SunsetDialog } from './features/sunsets/SunsetDialog';
import {FlybyDialog} from './features/clipper/FlybyDialog';
import { doubleBrief, doubleRequest } from './astronomy/doubleEclipse';
import { useJovianMeeting } from './hooks/useJovianMeeting';
import { rockyWorld } from './features/pilot/rockyWorld';
import { cloudWorld } from './features/pilot/cloudWorld';
import { nearby, titles } from './features/pilot/worldShortcuts';
import { WorldPeek } from './features/pilot/WorldPeek';
import {VoyagerDialog} from './features/voyager/VoyagerDialog';
import { JupiterPhoto } from './features/pilot/JupiterPhoto';
import { apollo, apolloCommand } from './features/pilot/apollo';
import { useJupiterPhoto } from './features/pilot/useJupiterPhoto';
import { StormGuide } from './features/pilot/stormGuide';
import {DragonflyMap} from './features/dragonfly/DragonflyMap';
import {backToTitanMap, mapPlate, type MapView} from './features/dragonfly/mission';
import {useDragonfly} from './features/dragonfly/useDragonfly';
import { returnToReport } from './voice/newsWorlds';
import { junoEvidence } from './voice/junoStory';
import {ioInteriorRequest} from './features/pilot/ioInterior';
import { requestedSite, type IoSite } from './features/pilot/ioHeat';
import { isNamedStop, openingStop, stopScene, type NamedStop } from './features/pilot/alignment';
import { runFlightAction } from './features/pilot/flightAction';
import { AtlasDialog } from './features/atlas/AtlasDialog';
import { useNewsReader } from './voice/useNewsReader';
import { BennuDialog } from './features/bennu/BennuDialog';
import { NewsReader } from './voice/NewsReader';
import {memo} from 'react';
import { EdgeDialog } from './features/rings/EdgeDialog';
import { usePlanetSequence } from './voice/usePlanetSequence';
import { PlanetSequence } from './voice/PlanetSequence';
import { showGale } from './features/curiosity/sunset';
import { showHexagon } from './features/rings/hexagon';
import { showPan, traceRequest, ringPhotoLink, daphnisRequest } from './features/rings/pan';
import { RingVisit, enterEdge } from './features/rings/edge';
import { WorldScenes } from './features/pilot/WorldScenes';
import { JournalProvider } from './features/journal/access';
import { ScenePicker } from './features/pilot/ScenePicker';
import type { PullPair } from './features/pilot/pullGuide';
import { sourceRequest } from './features/pilot/tideSource';
import {flexScenes,describeFlight,isExpedition,orbitAt,type Expedition,type Host,type FlightSettings} from './features/pilot/expedition';
import { VisitControls } from './features/visit/VisitControls';
import { planetVisit, readVisit, writeVisit, type Visit } from './features/visit/model';
import { lazy, Suspense, useEffectEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { pairAnswer, pairLook, pairRequest } from './astronomy/moonPair';
import { useSkyShadow } from './hooks/useSkyShadow';
import { useSkyIdle } from './hooks/useSkyIdle';
import { meteorBrief, meteorNight, meteorPlan, meteorRequest, noMeteors, noUpcoming, type MeteorNight } from './astronomy/meteors';
import { type SkyFrame, useSkyMoments, observationRequest } from './hooks/useSkyMoments';
import { useSkyTrip } from './hooks/useSkyTrip';
import { useNavigation } from './hooks/useNavigation';
import { useGraphicsQuality } from './performance/useGraphicsQuality';
import { useSolarConversation } from './hooks/useSolarConversation';
import { planets } from './data/planets';
import { getPlanetById } from './data/planets';
import { getMoonById, getMoonsByPlanet } from './data/moons';
import { missions, getMissionById } from './data/missions';
import { SolarSystemScene } from './components/scene/SolarSystemScene';
import { PlanetDetail } from './components/detail/PlanetDetail';
import { MoonDetail } from './components/detail/MoonDetail';
import { MoonTextureInfo } from './components/detail/MoonTextureInfo';
import { SunDetail } from './components/detail/SunDetail';
import { AstronomyProvider } from './astronomy/AstronomyContext';
import { useAstronomy } from './astronomy/useAstronomy';
import { OverviewDock } from './components/ui/OverviewDock';
import { ModeToggle } from './components/ui/ModeToggle';
import { TimeControls } from './components/ui/TimeControls';
import { returnSkyRequest, eclipseSideRequest } from './voice/guideRequests';
import { sunglintAnswer } from './sceneLayout/sunglint';
import { SkyLift, liftRequest, type LiftAction } from './sceneLayout/skyLift';
import { guideSky, tonightPlan, tonightFromSpace, lightReading } from './voice/guideSky';
import type { SkyBody } from './astronomy/skyFinder';
import { isSatellite, skyDirection } from './astronomy/telescope';
import type { SkyLookRequest } from './components/scene/TerrestrialRig';
import { useDeviceOrientation } from './astronomy/useDeviceOrientation';
import { trackModeSwitch, trackRubinFindView, trackRubinToggle, type RubinSource } from './utils/analytics';
import './App.css';
import { useTidesLesson } from './lessons/tides/useTidesLesson';
import { GraphicsQualityProvider } from './performance/GraphicsQualityProvider';
import { GraphicsSettings } from './components/ui/GraphicsSettings';
import { rubinAsteroids } from './data/rubinAsteroids';
import { RubinPanel } from './components/ui/RubinPanel';
import { StellaCallout } from './components/ui/StellaCallout';
import { useStellaStatus } from './voice/useStellaStatus';
import { useHeadsetRoom } from './hooks/useHeadsetRoom';
import { useReducedMotion } from './hooks/useReducedMotion';
import { StellaTour } from './components/ui/StellaTour';
import { useStellaTour } from './tour/useStellaTour';
import type { TourTarget } from './tour/tourScript';
import type { CinematicShot } from './components/scene/CameraRig';
import { navToPath, pathToLandingIntent } from './utils/routes';

import { REPLAY_START, type QuasiMoonView } from './features/quasiMoon/types';
import './features/quasiMoon/quasiMoon.css';
import { moonHash, readMoonScene, type MoonFrame } from './features/moonLab/scene';
import { getHorizontalPosition, nextHighMoon, preload } from './astronomy/AstronomyService';

type MoonPresentation = typeof import('./features/moonLab/presentation');
function MoonPending({ failed, back }: { failed: boolean; back: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="app__moon-pending" aria-label="Opening Moon phases"
      onCancel={event => { event.preventDefault(); back(); }}>
      <button type="button" onClick={back} aria-label="Back" title="Back">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {failed ? <span role="alert">Moon phases unavailable</span> :
        <span role="status" aria-label="Finding the Moon" className="app__scene-loading-spinner" />}
    </dialog>
  );
}

const QuasiMoonPanel = lazy(() => import('./features/quasiMoon/QuasiMoonPanel'));

// Read before useNavigation normalizes the URL to /.
const landingIntent = pathToLandingIntent(window.location.pathname);

function viewTransition(update: () => void, types: string[]) {
  if (!document.startViewTransition) {
    update();
    return;
  }
  document.startViewTransition({ update, types });
}

const mobileQuery = window.matchMedia('(max-width: 899px)');
function subscribeToMobile(cb: () => void) {
  mobileQuery.addEventListener('change', cb);
  return () => mobileQuery.removeEventListener('change', cb);
}
function getIsMobile() { return mobileQuery.matches; }

const emptySubscription=()=>()=>{};
const emptySection=()=>'';

function App({ lab, setLab }: { lab: number | null; setLab: (time: number | null) => void }) {
  const [moonGround, setMoonGround] = useState(false);
  const [lunar, setLunar] = useState<MoonPresentation | 'failed'>();
  const openingMoon = lab !== null;
  useEffect(() => {
    if (!openingMoon) return;
    let cancelled = false;
    import('./features/moonLab/presentation').then(
      presentation => { if (!cancelled) setLunar(presentation); },
      () => { if (!cancelled) setLunar('failed'); },
    );
    return () => { cancelled = true; };
  }, [openingMoon]);
  const moonFrame = useRef<MoonFrame | null>(null);
  const [quasiOpen, setQuasiOpen] = useState(false);
  const [quasiView, setQuasiView] = useState<QuasiMoonView>('earth');
  const { nav, goToSystem, goToSun, goToPlanet, goToMoon, goToMission, goBack } = useNavigation(quasiOpen ? quasiView : null);
  const { mode, setMode, setDate, setRate, displayTime, observer, engineReady, rate, timeRef, saveClock, setSite, visitingSite, locatingOnGlobe } = useAstronomy();
  const moon = openingMoon && engineReady && lunar !== 'failed' ? lunar : undefined;
  const [replay, setReplay] = useState<{ night: MeteorNight; frame: SkyFrame; restore: () => void }>();
  const moments = useSkyMoments(frame => {
    if (frame.meteor) beginReplay(frame.meteor, moments.camera.current.frame ?? frame);
    else setReplay(undefined);
    if (deviceOrientation.active) deviceOrientation.stop();
    setMoonJump(null);
    setSkyTarget(frame.selected);
    setSkyLook(previous => ({ pose: frame, key: (previous?.key ?? 0) + 1 }));
    setShowConstellations(frame.constellations);
    setShowLabels(frame.labels);
    setToolbarOpen(false);
  }, replay?.night);
  const { launch, restoreLaunch, returnToSky, returnToObserver, trip, visitSite, visitTonight } = useSkyTrip(nav, target => {
    if (target.level === 'planet') goToPlanet(target.planetId);
    if (target.level === 'moon') goToMoon(target.planetId, target.moonId);
    if (target.level === 'sun') goToSun();
  }, aimTonight, moments);
  const tides = useTidesLesson(nav);
  const graphics = useGraphicsQuality();
  const [quasiPlaying, setQuasiPlaying] = useState(false);
  const quasiDay = useRef(0);
  const quasiOwnsClock = useRef(false);
  const beforeQuasiRate = useRef(rate);
  const beforeQuasiDate = useRef(0);
  const { close: closeTides, state: tidesState } = tides;
  const [showLabels, setShowLabels] = useState(true);
  const [showBelts, setShowBelts] = useState(false);
  const [showConstellations, setShowConstellations] = useState(false);
  const [moonJump, setMoonJump] = useState<{ time: number; site: typeof observer; next: Date | null } | null>(null);
  const [skyTarget, setSkyTarget] = useState<string | null>(null);
  const [skyLook, setSkyLook] = useState<SkyLookRequest | null>(null);
  const [showRubin, setShowRubin] = useState(false);
  const [rubinSelectedId, setRubinSelectedId] = useState<string | null>(null);
  const [rubinView, setRubinView] = useState<'follow' | 'orbit'>('follow');
  const selectRubin = useCallback((id: string | null, source?: RubinSource) => {
    setRubinSelectedId(id);
    setRubinView('follow');
    if (id && source) trackRubinFindView(id, source);
  }, []);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [sunLayerOverride, setSunLayerOverride] = useState<number | null>(null);
  const [missionHudDismissed, setMissionHudDismissed] = useState(false);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [stellaBeckon, setStellaBeckon] = useState<'button' | 'menu' | null>(null);
  const stella = useStellaStatus();
  const headsetRoom = useHeadsetRoom();
  const [stellaRestingNotice, setStellaRestingNotice] = useState(false);
  const [orreryMissionActive, setOrreryMissionActive] = useState(false);
  const deviceOrientation = useDeviceOrientation();
  const isMobile = useSyncExternalStore(subscribeToMobile, getIsMobile);

  // Stella's narrated tour drives the scene with the same moves a visitor makes.
  const tourSceneRef = useRef({ navLevel: nav.level, rubinSelectedId });
  useEffect(() => { tourSceneRef.current = { navLevel: nav.level, rubinSelectedId }; });
  const [tourShot, setTourShot] = useState<CinematicShot | null>(null);
  const applyTourTarget = useCallback((target: TourTarget) => {
    setTourShot(target.shot ?? null);
    closeTides(false);
    if (tourSceneRef.current.navLevel !== 'system') goToSystem();
    setShowRubin(true);
    if (tourSceneRef.current.rubinSelectedId !== target.findId) selectRubin(target.findId, target.findId ? 'tour' : undefined);
    setRubinView(target.view ?? 'follow');
  }, [closeTides, goToSystem, selectRubin]);
  const tour = useStellaTour();
  const { start: beginTour } = tour;

  // The tour opens on today's sky at the Orrery's lively default, 1 day per
  // second, unless the visitor asked for reduced motion.
  const reducedMotion = useReducedMotion();
  const startTour = useCallback(() => {
    setToolbarOpen(false);
    setCinemaMode(false);
    setMode('orrery');
    setDate(new Date());
    if (!reducedMotion) setRate(86400);
    beginTour(applyTourTarget);
  }, [setMode, setDate, setRate, reducedMotion, beginTour, applyTourTarget]);

  // Opening a planet or leaving the Orrery means the visitor has taken over.
  const { stop: stopTour } = tour;
  const tourRunning = tour.phase !== 'idle' && tour.phase !== 'ready';
  useEffect(() => {
    if (tourRunning && (nav.level !== 'system' || mode !== 'orrery')) stopTour();
  }, [tourRunning, nav.level, mode, stopTour]);

  const [visit, setVisit] = useState<Visit | null>(() => readVisit(location.search));
  const visiting = useMemo(() => mode === 'artistic' && nav.level === 'planet' && !tides.state && !quasiOpen && visit
    ? planetVisit(nav.planetId, visit) : null, [mode, nav, tides.state, quasiOpen, visit]);
  const [wideOrbit, setWideOrbit] = useState(false);
  const [factsFor, setFactsFor] = useState<typeof nav | null>(null);
  const worldFocus = nav.level === 'planet' || nav.level === 'moon';
  const factsOpen = worldFocus && factsFor === nav && !cinemaMode && !visiting;
  const hideDetails = worldFocus ? !factsOpen : wideOrbit || cinemaMode || isMobile || !!visiting;
  useEffect(() => {
    const restore = () => {
      const next = readVisit(location.search);
      setVisit(next);
      if (next) setMode('artistic');
    };
    window.addEventListener('popstate',restore);
    return () => window.removeEventListener('popstate',restore);
  }, [setMode]);
  useEffect(() => {
    const url = new URL(location.href);
    if (!visiting && !readVisit(url.search)) return;
    writeVisit(url, visiting);
    history.replaceState(history.state, '', url);
  }, [visiting, nav]);
  useEffect(() => {
    if (!visiting || lab !== null) return;
    const back = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cinemaMode) setCinemaMode(false);
        else setVisit(null);
      }
    };
    window.addEventListener('keydown', back);
    return () => window.removeEventListener('keydown', back);
  }, [visiting, cinemaMode, lab]);
  function enterVisit() {
    setMode('artistic');
    setVisit({ view:'orbit', sunlight:true, atEarthDistance:false, paused:false });
  }
  const openQuasi = useCallback((view: QuasiMoonView = 'earth', showOverview = true) => {
    if (showOverview) goToSystem();
    setQuasiView(view);
    if (quasiOpen) return;
    stopTour();
    closeTides(false);
    beforeQuasiRate.current = rate;
    beforeQuasiDate.current = timeRef.current;
    setRate(0);
    setDate(new Date(REPLAY_START));
    setMode('orrery');
    selectRubin(null);
    setShowRubin(false);
    quasiDay.current = 0;
    quasiOwnsClock.current = true;
    setQuasiPlaying(!reducedMotion);
    setToolbarOpen(false);
    setQuasiOpen(true);
  }, [stopTour, closeTides, rate, setRate, setDate, setMode, timeRef, selectRubin, goToSystem, reducedMotion, quasiOpen]);
  const closeQuasi = useCallback(() => {
    setQuasiOpen(false);
    setQuasiPlaying(false);
    // The replay scene stays mounted for a frame or two; without this it writes
    // the replay date back over the restored one.
    quasiOwnsClock.current = false;
    setDate(new Date(beforeQuasiDate.current));
    setRate(beforeQuasiRate.current);
    requestAnimationFrame(() => (document.querySelector<HTMLButtonElement>('[data-earth-companion]') ?? document.querySelector<HTMLButtonElement>('.mode-toggle [aria-checked=true]'))?.focus());
  }, [setRate, setDate]);
  useEffect(() => {
    if (quasiOpen && (mode !== 'orrery' || nav.level === 'mission')) closeQuasi();
  }, [quasiOpen, mode, nav, closeQuasi]);
  useEffect(() => { if (reducedMotion) setQuasiPlaying(false); }, [reducedMotion]);
  const quasiPlayback = { dayRef: quasiDay, ownsClockRef: quasiOwnsClock, view: quasiView, playing: quasiPlaying };

  // Share links: /rubin[/find] opens the finds layer; /tour starts the tour;
  // /companions/kamo-oalewa opens this replay in its requested framing.
  useEffect(() => {
    if (!landingIntent) return;
    if (landingIntent.kind === 'tour') {
      startTour();
    } else if (landingIntent.kind === 'quasiMoon') {
      openQuasi(landingIntent.view);
    } else {
      setMode('orrery');
      setShowRubin(true);
      trackRubinToggle(true, 'link');
      if (landingIntent.findId) selectRubin(landingIntent.findId, 'link');
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const intent = pathToLandingIntent(window.location.pathname);
      const view = intent?.kind === 'quasiMoon' ? intent.view : event.state?.companionView;
      if (view === 'earth' || view === 'sun') openQuasi(view, false);
      else if (quasiOpen) closeQuasi();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [quasiOpen, openQuasi, closeQuasi]);

  // Reset the mission HUD dismissed state whenever the user (re-)enters
  // mission view, so the info card shows fresh on each visit.
  useEffect(() => {
    if (nav.level !== 'mission') setMissionHudDismissed(false);
  }, [nav.level]);

  useEffect(() => {
    if (mode !== 'sky') {
      setSkyLook(null);
      setMoonJump(null);
      // Stop device orientation tracking when leaving sky mode
      if (deviceOrientation.active) deviceOrientation.stop();
    }
    // When switching from Explore (with Artemis active) to Orrery, auto-start orrery mission
    if (mode === 'orrery' && nav.level === 'mission') {
      goToSystem();
      startOrreryMission();
    } else if (mode !== 'artistic' && nav.level === 'mission') {
      // Exit artistic mission mode for sky mode
      goToSystem();
    }
    // Clear orrery mission when leaving orrery mode
    if (mode !== 'orrery') {
      setOrreryMissionActive(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Compass tracking owns the camera, so a finder tap takes it back first.
  const findInSky = useCallback((body: SkyBody) => {
    if (deviceOrientation.active) deviceOrientation.stop();
    setMoonJump(null);
    setSkyTarget(body.id);
    setSkyLook((previous) => ({ id: body.id, azimuth: body.azimuth, altitude: body.altitude, key: (previous?.key ?? 0) + 1 }));
  }, [deviceOrientation]);

  const shadow = useSkyShadow((date,target,{rise,pair,twins} = {}) => {
    if (deviceOrientation.active) deviceOrientation.stop();
    setMoonJump(null);
    setSkyTarget(date ? target : null);
    const position = pair && date ? pairLook(pair.id,date,observer) : getHorizontalPosition(target,date ?? new Date(timeRef.current),observer);
    setSkyLook(previous => ({
      ...position,
      altitude:rise ? 3 : Math.max(0,position.altitude),
      id:date?target:undefined,
      shadow:twins ? 'twins' : !!date && !rise && !pair,
      pair,
      rise,
      horizon:!date || rise,
      immediate:true,
      key:(previous?.key ?? 0)+1,
    }));
  }, !!returnToObserver, () => {
    const frame = moments.camera.current.frame;
    if (!frame) return;
    const pose = { ...frame, selected: skyTarget };
    return () => {
      setSkyTarget(pose.selected);
      setSkyLook(previous => ({ pose, key: (previous?.key ?? 0) + 1 }));
    };
  });
  const offset = replay ? +displayTime - +replay.night.date : 0;
  if (
    replay &&
    (mode !== 'sky' ||
      shadow.kind ||
      replay.night.site !== observer ||
      offset < 0 ||
      offset >= 3600000 ||
      Math.abs(rate) > 1)
  )
    setReplay(undefined);
  function beginReplay(night: MeteorNight, frame: SkyFrame) {
    const clock = saveClock();
    setReplay({
      night,
      frame: replay?.frame ?? { ...frame, selected: skyTarget },
      restore: replay?.restore ?? (() => {
        setSite(visitingSite ? observer : null);
        clock();
      }),
    });
  }
  function meteors(request: ReturnType<typeof meteorRequest>) {
    if (!request || !engineReady || shadow.kind) return;
    if (request === 'when') return meteorPlan(meteorNight('next', observer));
    if (request === 'explain') return replay ? meteorBrief(replay.night) : undefined;
    if (request === 'stop') {
      if (!replay) return;
      replay.restore();
      setSkyTarget(replay.frame.selected);
      setSkyLook((previous) => ({ pose: replay.frame, key: (previous?.key ?? 0) + 1 }));
      setReplay(undefined);
      return 'Returned to the original sky and clock.';
    }
    const frame = moments.camera.current.frame;
    if (!frame) return;
    const night = meteorNight(request, observer);
    if (!night) return request === 'next' ? noUpcoming : noMeteors;
    beginReplay(night, frame);
    if (deviceOrientation.active) deviceOrientation.stop();
    setSkyTarget(null);
    setMoonJump(null);
    setDate(night.date);
    setRate(reducedMotion ? 0 : 1);
    setSkyLook((previous) => ({
      azimuth: night.azimuth,
      altitude: night.altitude,
      horizon: true,
      key: (previous?.key ?? 0) + 1,
    }));
    return meteorBrief(night);
  }
  const lastSkyMode = useRef(mode);
  // Reacquire the selected object once on return. The clock may have
  // advanced enough during the visit for it to set below the horizon.
  useEffect(() => {
    const returning = lastSkyMode.current === 'orrery' && mode === 'sky';
    lastSkyMode.current = mode;
    if (skyLook && 'pose' in skyLook) return;
    if (!returning || !engineReady || !skyTarget || !history.state?.localSky) return;
    if (skyTarget === shadow.riseBody && shadow.riseCenter) {
      const { azimuth } = getHorizontalPosition(skyTarget, shadow.riseCenter, observer);
      setSkyLook(previous => ({ id: skyTarget, azimuth, altitude: 3, horizon: true, rise: true, immediate: true, key: (previous?.key ?? 0) + 1 }));
      return;
    }
    const position = skyDirection(skyTarget, new Date(timeRef.current), observer);
    if (!position.hidden && position.altitude > 0) setSkyLook(previous => ({ id: skyTarget, ...position, immediate: true, key: (previous?.key ?? 0) + 1 }));
    else setSkyTarget(null);
  }, [mode, engineReady, skyTarget, timeRef, observer, shadow.riseCenter, shadow.riseBody, skyLook]);

  function selectSkyTarget(id: string) {
    if (!engineReady) return;
    const position = skyDirection(id, new Date(timeRef.current), observer);
    if(currentLift){
      if(currentLift.phase==='above' && !position.hidden && position.altitude>0){
        currentLift.destination=id;
        setSkyTarget(id);
      }
      return;
    }
    if (!position.hidden && position.altitude > 0) findInSky({ id, name: id, ...position });
  }
  const [lift,setLift]=useState<SkyLift>();
  const [,updateLift]=useState(0);
  const currentLift=mode==='sky' && lift?.origin.site===observer ? lift : undefined;
  useEffect(()=>{
    if(!lift)return;
    const cancel=()=>setLift(undefined);
    if(!currentLift)cancel();
    window.addEventListener('popstate',cancel);
    return ()=>window.removeEventListener('popstate',cancel);
  },[lift,currentLift]);
  function liftAction(action:LiftAction){
    if(action==='up' && !currentLift){
      const frame=moments.camera.current.frame;
      if(!frame || !engineReady || shadow.kind)return 'Return to an ordinary sky view to rise above Earth.';
      if(deviceOrientation.active)deviceOrientation.stop();
      setToolbarOpen(false);
      const view=new SkyLift({...frame,selected:skyTarget},depart=>{
        setLift(undefined);
        if(depart)launchFromSky(depart,true);
        else {
          setSkyTarget(view.origin.selected);
          setSkyLook(previous=>({pose:view.origin,key:(previous?.key??0)+1}));
        }
      },()=>updateLift(n=>n+1));
      setLift(view);
      return view.brief;
    }
    if(!currentLift)return;
    if(action==='mark'||action==='hide'){
      currentLift.marker=action==='mark';
      if(currentLift.marker && currentLift.phase==='above')currentLift.move('center');
      else currentLift.change();
    }else if(action==='continue'){
      const id=currentLift.destination;
      if(!id)return 'Descend and select a destination first.';
      const position=skyDirection(id,new Date(timeRef.current),observer);
      if(position.hidden||position.altitude<=0)return 'That object has set at the original site. Descend or choose another visible light.';
      currentLift.move('continue',position);
    }else if(action==='center'||action==='down')currentLift.move(action);
    return currentLift.brief;
  }
  function launchFromSky(id: string,fromAbove=false) {
    setLift(undefined);
    // Stella can launch directly, without a preceding tap on the finder.
    setSkyTarget(id === 'earth' || id === 'ceres' ? null : id);
    setToolbarOpen(false);
    if (isSatellite(id)) {
      launch({level:'moon',planetId:'jupiter',moonId:id},fromAbove);
      return;
    }
    launch(id === 'sun' ? { level: 'sun' } : id === 'moon'
      ? { level: 'moon', planetId: 'earth', moonId: 'moon' }
      : { level: 'planet', planetId: id },fromAbove);
  }
  function jumpToDusk(date: Date, opposite = false) {
    setMoonJump(null);
    setSkyTarget(null);
    setDate(date);
    setRate(0);
    if (deviceOrientation.active) deviceOrientation.stop();
    const sun = getHorizontalPosition('sun', date, observer);
    setSkyLook(previous => ({ azimuth: opposite ? (sun.azimuth + 180) % 360 : sun.azimuth, altitude: 8, horizon: true, key: (previous?.key ?? 0) + 1 }));
  }
  function enterSky() {
    setToolbarOpen(false);
    setSkyTarget(null);
    setCinemaMode(false);
    goToSystem();
    setMode('sky');
  }

  const handlePlanetClick = useCallback((planetId: string) => {
    closeTides(false);
    viewTransition(() => goToPlanet(planetId), ['detail-open']);
  }, [goToPlanet, closeTides]);

  const handleSunClick = useCallback(() => {
    closeTides(false);
    viewTransition(() => goToSun(), ['detail-open']);
  }, [goToSun, closeTides]);

  const moonsByPlanet = useMemo(() => {
    const map: Record<string, ReturnType<typeof getMoonsByPlanet>> = {};
    for (const p of planets) {
      const m = getMoonsByPlanet(p.id);
      if (m.length > 0) map[p.id] = m;
    }
    return map;
  }, []);

  const handleMoonClick = useCallback((moonId: string) => {
    if (nav.level === 'planet') {
      viewTransition(() => goToMoon(nav.planetId, moonId), ['detail-open']);
    }
  }, [nav, goToMoon]);

  const handleSceneMoonClick = useCallback((planetId: string, moonId: string) => {
    closeTides(false);
    viewTransition(() => goToMoon(planetId, moonId), ['detail-open']);
  }, [goToMoon, closeTides]);

  // A Rubin find tapped in the scene from a planet, moon or mission view:
  // close that view first, as the voice tool does, so the find can be framed.
  const selectRubinFromScene = useCallback((id: string) => {
    if (nav.level !== 'system') {
      closeTides(false);
      viewTransition(() => goToSystem(), ['detail-close']);
      voice.notifyNavClosed();
    }
    selectRubin(id, 'scene');
  }, [nav.level, goToSystem, closeTides, selectRubin]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleMissionToggle = useCallback(() => {
    if (nav.level === 'mission') {
      viewTransition(() => goToSystem(), ['detail-close']);
    } else {
      viewTransition(() => goToMission('artemis-2'), ['detail-open']);
    }
  }, [nav.level, goToSystem, goToMission]);

  const startOrreryMission = useCallback(() => {
    setOrreryMissionActive(true);
    const artemis = getMissionById('artemis-2');
    if (artemis) {
      setDate(new Date(artemis.launchDate));
      setRate(3600); // 1 hour per second — mission plays in ~4 min, rotation stays smooth
    }
  }, [setDate, setRate]);

  const handleOrreryMissionToggle = useCallback(() => {
    if (orreryMissionActive) {
      setOrreryMissionActive(false);
    } else {
      startOrreryMission();
    }
  }, [orreryMissionActive, startOrreryMission]);

  const canOpenLab = !quasiOpen && !tides.state && !orreryMissionActive && nav.level !== 'mission'
    && tour.phase === 'idle' && lab === null;
  const phaseTime = () => mode === 'artistic' ? Date.now() : Math.round(timeRef.current);
  function openLab() {
    if (!canOpenLab) return;
    setToolbarOpen(false);
    setLab(phaseTime());
  }

  function closeLab() {
    if (history.state?.fromMoonPicker) history.back();
    else setLab(null);
  }

  const [draft, setDraft] = useState<RiseDraft | undefined>(()=>readDraft(location.search));
  const [normalExpedition,setExpedition]=useState<Expedition|'link'|'orbit'|null>(readExpedition() ?? (prototype ? 'link' : null));
  const expedition = shadow.surface ? 'eclipse' : normalExpedition;
  const [published,setFlight]=useState<FlightSettings|null>(null);
  const flight = published?.skyDate && !shadow.surface ? null : published;
  const exitFlight=useCallback(()=>{
    if(readExpedition()){
      const url=new URL(location.href);
      url.searchParams.delete('scene');
      url.searchParams.delete('rise');
      if(url.searchParams.get('compare')==='aurora')url.searchParams.delete('compare');
      url.searchParams.delete('clouds');
      url.searchParams.delete('terrain');
      url.searchParams.delete('olympus');
      url.searchParams.delete('melas');
      url.searchParams.delete('rain');
      url.searchParams.delete('reach');
      url.searchParams.delete('coast');
      url.searchParams.delete('jiram');
      url.searchParams.delete('viewpoint');
      url.searchParams.delete('lap');
      url.searchParams.delete('pace');
      url.searchParams.delete('follow');
      url.searchParams.delete('fromPair');
      url.searchParams.delete('outline');
      url.searchParams.delete('section');
      url.searchParams.delete('part');
      url.searchParams.delete('phases');
      url.searchParams.delete('pull');
      url.searchParams.delete('tideSource');
      url.searchParams.delete('alignment');
      const state={...history.state};
      delete state.fromExplorer;
      history.replaceState(state,'',url);
    }
    setDraft(undefined);
    setExpedition(null);
    setFlight(null);
  },[]);
  const backFromFlight=useCallback(()=>{
    if(shadow.surface || (history.state?.fromExplorer && readExpedition())) history.back();
    else exitFlight();
  },[exitFlight, shadow.surface]);
  useEffect(()=>{
    const restore=()=>{
      if (prototype && !readExpedition() && expedition === 'link') return;
      setFlight(null);
      setDraft(readDraft(location.search));
      setExpedition(readExpedition() ?? (prototype ? 'link' : null));
      setToolbarOpen(false);
    };
    window.addEventListener('popstate',restore);
    return ()=>window.removeEventListener('popstate',restore);
  },[expedition]);
  const sequence = usePlanetSequence();
  const canExplore=!sequence.visible && canOpenLab && mode!=='sky' && !visiting;
  const openFlight = useCallback((next: Expedition | 'europa-rise' | 'orbit' | 'clouds' | 'terrain' | 'olympus' | 'inside-io' | 'dragns', stop?: NamedStop, site?: IoSite, pair?: PullPair, tide?: ReturnType<typeof sourceRequest>) => {
    if (!canExplore) return;
    const url=new URL(location.href);
    url.searchParams.delete('viewpoint');
    url.searchParams.delete('lap');
    url.searchParams.delete('pace');
    url.searchParams.delete('follow');
    url.searchParams.delete('fromPair');
    url.searchParams.delete('outline');
    url.searchParams.delete('part');
    url.searchParams.delete('phases');
    url.searchParams.delete('reach');
    url.searchParams.delete('rain');
    url.searchParams.delete('coast');
    if (next === 'clouds') url.searchParams.set('clouds','1');
    else url.searchParams.delete('clouds');
    url.searchParams.delete('olympus');
    url.searchParams.delete('melas');
    if (next === 'olympus') url.searchParams.set('olympus', summitPair);
    if (next === 'terrain' || next === 'olympus') url.searchParams.set('terrain','1');
    else url.searchParams.delete('terrain');
    if (next === 'dragns') url.searchParams.set('part','dragns');
    if (next === 'europa-rise') url.searchParams.set('rise', 'europa');
    else url.searchParams.delete('rise');
    const scene = next === 'europa-rise' ? 'resonance' : next === 'dragns' ? 'titan' : next === 'clouds' || next === 'terrain' || next === 'olympus' ? 'orbit' : next === 'inside-io' ? 'io-flex' : next;
    const fromJuno = next === 'inside-io' && url.searchParams.get('story') === 'juno-io';
    if (fromJuno) url.searchParams.delete('story');
    const fromLandingMap = next === 'titan' && history.state?.dragonflyStory && url.searchParams.get('observation') === 'dragonfly';
    const fromGlint = next === 'kraken' && history.state?.cassiniStory && url.searchParams.get('observation') === 'sunglint';
    const fromRadar = next === 'kraken' && url.searchParams.get('observation') === 'cassini';
    if (fromLandingMap || fromGlint || fromRadar) url.searchParams.delete('observation');
    url.searchParams.set('scene',scene);
    if (next === 'inside-io') url.searchParams.set('section', 'io');
    else url.searchParams.delete('section');
    if (next === 'io-heat' && site) url.searchParams.set('jiram', site.code);
    else url.searchParams.delete('jiram');
    url.searchParams.delete('tideSource');
    if (tide && next === flexScenes[tide.target]) {
      url.searchParams.set('pull', 'tides');
      if (tide.field) url.searchParams.set('tideSource', tide.field.source);
    } else if (next === 'resonance' && pair) url.searchParams.set('pull', pair);
    else url.searchParams.delete('pull');
    if (stop) url.searchParams.set('alignment', stop);
    else url.searchParams.delete('alignment');
    history.pushState({...history.state,fromExplorer:true,detectorStory:next==='dragns',dragonflyStory:!!fromLandingMap,cassiniStory:!!fromGlint,fromRadar,junoStory:fromJuno},'',url);
    setFactsFor(null);setToolbarOpen(false);setFlight(null);setExpedition(scene);
  }, [canExplore]);
  const openIoSite = (message: string) => {
    const site = requestedSite(message, nav.level === 'moon' && nav.moonId === 'io');
    if (!site || !canExplore) return;
    openFlight('io-heat', undefined, site);
    return 'Opening Juno’s infrared map of Io for ' + site.name + '. Wait for the site reading.';
  };
  const startFlight=(next:Expedition|'orbit', pair?: PullPair)=>{
    if(!canExplore)return;
    if(next === 'eclipse' && flight?.pilot.aim.eclipse) {
      flight.pilot.send('play');
      return;
    }
    if (flight?.pilot.explore && next!=='orbit' && next !== 'eclipse' && expedition !== 'eclipse') {
      flight.pilot.explore(next, pair);
      return;
    }
    openFlight(next, undefined, undefined, pair);
  };
  const scenePlanet=flight && getPlanetById(flight.pilot.place.planet);
  const news = useNewsReader(canExplore ? (target, restore) => {
    if (flight) {
      flight.pilot.visitReportWorld?.(target, restore);
      return;
    }
    const destination = target.kind === 'moon'
      ? {level: 'moon' as const, planetId: getMoonById(target.id)!.parentPlanetId, moonId: target.id}
      : {level: 'planet' as const, planetId: target.id};
    const path = navToPath(destination);
    if (destination.level === 'planet') handlePlanetClick(destination.planetId);
    else handleSceneMoonClick(destination.planetId, destination.moonId);
    return path;
  } : undefined, canExplore ? view => dragonfly.choose(view) : undefined,
    canExplore ? () => {
      if (expedition==='io-flex') reenter(n=>n+1);
      openFlight('inside-io');
    } : undefined, canExplore && !wideOrbit && !cinemaMode ? () => openAurora(false, true) : undefined,
    canExplore ? () => {
      if (expedition==='titan') reenter(n=>n+1);
      openFlight('dragns');
    } : undefined, canExplore && !flight && !wideOrbit && !cinemaMode ? () => {
      if(atMoon)history.pushState({fromExplorer:true},'',moonRoute);
      openDawn('shackleton');
      return moonRoute;
    } : undefined);
  const { backToReport } = news;
  const handleClose = useCallback(() => {
    if (backToReport() || returnToSky()) return;
    viewTransition(() => goToSystem(), ['detail-close']);
    voice.notifyNavClosed();
  }, [goToSystem, backToReport, returnToSky]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBack = useCallback(() => {
    if (tidesState) { closeTides(); return; }
    if (backToReport() || returnToSky()) return;
    viewTransition(() => goBack(), ['detail-close']);
  }, [goBack, tidesState, closeTides, backToReport, returnToSky]);

  // Keep the radar crop through lazy pilot startup, just as we keep
  // the ocean visible during the handoff to Europa's tide camera.
  const [departingMap, setDepartingMap] = useState<MapView>();
  const holdingMap = departingMap && (expedition === 'titan' || expedition === 'kraken') && !flight;
  if (departingMap && !holdingMap) setDepartingMap(undefined);
  const dragonfly = useDragonfly(view => {
    if (flight?.pilot.visitTitanMap && expedition !== 'eclipse') flight.pilot.visitTitanMap(view);
    else {
      setDepartingMap(view);
      startFlight('titan');
    }
  }, view => {
    if (flight?.pilot.aim.mare) return;
    if (flight?.pilot.visitTitanMap && expedition !== 'eclipse') flight.pilot.visitTitanMap(view);
    else {
      // A map opened from the overview has no PilotScene to keep its
      // return point. Let browser Back and Stella restore the same crop.
      if (!flight && canExplore && (view === 'polar' || view === 'kraken')) {
        const url = new URL(location.href);
        url.searchParams.set('observation', 'cassini');
        history.replaceState({...history.state, radarCrop: view}, '', url);
        setDepartingMap(view);
      }
      startFlight('kraken');
    }
  });
  const visibleMap = dragonfly.displayed ?? (holdingMap ? departingMap : undefined);
  // Resolve current planet/moon from nav state
  const currentPlanet = (nav.level === 'planet' || nav.level === 'moon')
    ? getPlanetById(nav.planetId)
    : undefined;
  const currentMoon = nav.level === 'moon'
    ? getMoonById(nav.moonId)
    : undefined;
  const world = currentMoon ?? currentPlanet;
  const worldDock = world && canExplore && !expedition;
  const gallery = useRef<HTMLDialogElement>(null);
  const openGallery = useRef<() => string>(null);
  const galleryChoice = useRef<import('./features/pilot/useScenePreview').GalleryChoice>(null);
  const localChoice = useRef<import('./features/pilot/useScenePreview').GalleryChoice>(null);
  const sceneChoices = useRef<HTMLDialogElement>(null);
  const [marked, mark] = useState<{view: typeof nav; site: typeof observer; locate?: boolean; x: number; y: number} | null>(null);
  const earthSite = marked?.view === nav ? marked.site : null;
  const sunsetsHere = () => {
    if (!earthSite) return;
    sceneChoices.current?.close();
    return news.openSiteSunsets(earthSite,displayTime.getUTCFullYear());
  };
  const locating = !!earthSite && !!marked?.locate;
  useEffect(() => {
    if (!locating) return;
    locatingOnGlobe.current = true;
    return () => { locatingOnGlobe.current = false; };
  }, [locating, locatingOnGlobe]);
  useEffect(() => {
    if (world?.id === 'earth' && !engineReady) void preload().catch(() => {});
  }, [world?.id, engineReady]);

  function aimTonight(target?: SkyBody) {
    setSkyTarget(target?.id ?? null);
    setSkyLook(previous => target ? { ...target, immediate: true, key: (previous?.key ?? 0) + 1 } : null);
  }
  function showTonight(tonight: Date, dark: boolean, target?: SkyBody) {
    if (earthSite && sceneChoices.current?.open) visitSite(earthSite);
    mark(null);
    sceneChoices.current?.close();
    gallery.current?.close();
    setFactsFor(null);
    setToolbarOpen(false);
    setCinemaMode(false);
    goToSystem();
    visitTonight(tonight, dark, target);
  }
  function openTonight() {
    const plan = tonightPlan(new Date(), earthSite ?? observer);
    if (typeof plan === 'string') return plan;
    showTonight(plan.at, plan.dark, plan.target);
  }
  const linkedSky = useRef(location.pathname === '/planets/earth' && new URLSearchParams(location.search).get('sky') === 'tonight');
  useEffect(() => {
    if (!linkedSky.current || !engineReady) return;
    linkedSky.current = false;
    if (location.pathname !== '/planets/earth') return;
    const plan = tonightPlan(new Date(), observer);
    if (typeof plan !== 'string') {
      goToSystem();
      visitTonight(plan.at, plan.dark, plan.target);
    }
  }, [engineReady, observer, goToSystem, visitTonight]);

  function skyAtPoint() {
    if (!earthSite) return;
    visitSite(earthSite);
    mark(null);
    sceneChoices.current?.close();
    enterSky();
  }
  const [ice,setIce] = useState<RingVisit>();
  const nearSaturn = !!worldDock && world.id === 'saturn' && !wideOrbit && !cinemaMode && !news.reader && !news.atlas && !dragonfly.view;
  const ringVisit = nearSaturn ? ice : undefined;
  if (ice && !nearSaturn) setIce(undefined);
  const [,refreshIce] = useState(0);
  const [departure,setDeparture]=useState<FlightSettings>();
  const leavingShore=ringVisit && !ringVisit.ready ? departure : undefined;
  if(departure && !leavingShore)setDeparture(undefined);
  const openIce = (pan=false,study=false,chapter?:RingStop) => {
    const view = new RingVisit(matchMedia('(prefers-reduced-motion: reduce)').matches, 'screen');
    if(!reducedMotion && flight?.pilot.activeScene==='kraken'){
      view.fromShore();
      setDeparture(flight);
    }
    view.pan=pan;
    if(study)view.openStudy();
    if(chapter)visitRing(view,chapter);
    else if(!pan && !study && !reducedMotion && !flight?.pilot.activeScene)view.flyIn();
    view.change = () => refreshIce(i => i + 1);
    setIce(view);
    return view;
  };
  const closeIce = useCallback(() => setIce(undefined), []);
  const journeyParams=new URLSearchParams(location.search);
  const diveLink=journeyParams.get('journey')==='dance-of-moons' && journeyParams.has('ocean');
  const journeyLink=diveLink || ['impossible-worlds','human-footprint','long-way-home'].includes(journeyParams.get('journey')??'')
    ? readChapter(location.pathname+location.search)
    : linkedJourney(journeyParams,expedition);
  const ringLink=useRef(location.pathname==='/planets/saturn' && journeyLink?.id==='life-of-rings'?ringChapters[journeyLink.index]?.scene:undefined);
  const linkedStudy=useRef(location.pathname==='/planets/saturn' && ['1','both'].includes(journeyParams.get('breakup') ?? ''));
  const linkedRings = useRef(location.pathname === '/planets/saturn' && new URLSearchParams(location.search).get('rings')==='1');
  const linkedPan = useRef(location.pathname === '/planets/saturn' && new URLSearchParams(location.search).get('pan')==='1');
  useEffect(()=>{
    if(!nearSaturn)return;
    if(ringLink.current){
      openIce(false,false,ringLink.current);
      ringLink.current=undefined;
      linkedRings.current=linkedPan.current=linkedStudy.current=false;
      return;
    }
    if(!(linkedRings.current||linkedPan.current||linkedStudy.current))return;
    const view = openIce(linkedPan.current && !linkedStudy.current,linkedStudy.current);
    const photo = ringPhotoLink(journeyParams.get('ringPhoto'));
    if (view.pan && journeyParams.get('icePaths')==='1') view.trace();
    if (view.pan && photo) {
      view.photograph(true, photo);
      const light = journeyParams.get('waveSun');
      if (photo !== 'pan' && (light === 'high' || light === 'low')) view.exploreWaves(light === 'high');
    }
    if (journeyParams.get('breakup')==='both') view.study?.showBoth(true);
    if (!view.diagram && new URLSearchParams(location.search).get('collision')==='1') {
      view.approach = 1;
      view.height = view.target = 0;
      view.command(view.reduced ? 'pause at contact' : 'replay collision', closeIce);
      if (new URLSearchParams(location.search).get('bounce') === 'elastic') view.compareBounce(true);
    }
    linkedRings.current=false;
    linkedStudy.current=false;
    linkedPan.current=false;
  });
  const showingStudy=ringVisit?.study ? (ringVisit.study.paired ? 'both' : '1') : undefined;
  const waveSun = ringVisit?.waves ? (ringVisit.waves.high ? 'high' : 'low') : undefined;
  const showingPhoto = ringVisit?.plate?.photo;
  const showingPan=!!ringVisit?.pan;
  const tracingPan=ringVisit?.tracing;
  const showingRings=!!ringVisit && !ringVisit.diagram && (!journeyLink || journeyLink.id==='outer-worlds');
  const showingContact=showingRings && ringVisit.target===0 && ringVisit.contactTime!==undefined;
  const showingElastic = showingContact && ringVisit.comparingBounce;
  useEffect(()=>{
    if(linkedRings.current||linkedPan.current||linkedStudy.current)return;
    const url=new URL(location.href);
    if(url.pathname!=='/planets/saturn')return;
    if(showingRings)url.searchParams.set('rings','1');
    else url.searchParams.delete('rings');
    if(showingContact)url.searchParams.set('collision','1');
    else url.searchParams.delete('collision');
    if (showingElastic) url.searchParams.set('bounce', 'elastic');
    else if (url.searchParams.get('bounce') === 'elastic') url.searchParams.delete('bounce');
    if(showingStudy)url.searchParams.set('breakup',showingStudy);
    else url.searchParams.delete('breakup');
    if (waveSun) url.searchParams.set('waveSun', waveSun);
    else url.searchParams.delete('waveSun');
    if (showingPhoto) url.searchParams.set('ringPhoto', showingPhoto);
    else url.searchParams.delete('ringPhoto');
    if(tracingPan)url.searchParams.set('icePaths','1');
    else url.searchParams.delete('icePaths');
    if(showingPan)url.searchParams.set('pan','1');
    else url.searchParams.delete('pan');
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  },[waveSun,tracingPan,showingPhoto,showingPan,showingStudy,showingRings,showingContact,showingElastic]);
  const atVenus=!!worldDock && world.id==='venus' && !wideOrbit && !cinemaMode;
  const atMercury=!!worldDock && world.id==='mercury' && !wideOrbit && !cinemaMode;
  const atJupiter = !!worldDock && world.id === 'jupiter' && !wideOrbit && !cinemaMode;
  const storm = useMemo(() => atJupiter ? new StormGuide() : undefined, [atJupiter]);
  const atMoon = !!worldDock && world.id === 'moon' && !wideOrbit && !cinemaMode;
  const linkedApollo = useRef(useMemo(() => location.pathname === '/planets/earth/moons/moon' &&
    new URLSearchParams(location.search).get('observation') === apollo.code, []));
  const opal = useJupiterPhoto(atJupiter || atMoon, true, () => {
    sceneChoices.current?.close();
    setToolbarOpen(false);
  }, atMoon ? apollo : undefined);
  const atEnceladus=!!worldDock&&world.id==='enceladus'&&!wideOrbit&&!cinemaMode;
  const atHomePlanet=!!worldDock&&world.id==='earth'&&!wideOrbit&&!cinemaMode;
  const atNeptune=!!worldDock&&world.id==='neptune'&&!wideOrbit&&!cinemaMode;
  const atUranus=!!worldDock&&world.id==='uranus'&&!wideOrbit&&!cinemaMode;
  const yearOrigin=atUranus?'uranus':atHomePlanet?'earth':nearSaturn?'saturn':undefined;
  const [section,setSection]=useState<JupiterSection|Plumes|Dive|Dawn|Descent|Seasons|Passage|BlueDot>();
  const atEuropa=!!worldDock&&world.id==='europa'&&!wideOrbit&&!cinemaMode;
  const interior=(section instanceof BlueDot?atHomePlanet:section instanceof Passage?atNeptune:section instanceof Seasons?section.origin===yearOrigin:section instanceof Descent?atVenus:section instanceof Dawn?(section.lunar?atMoon:atMercury):section instanceof Dive?(section.body==='europa'?atEuropa:atEnceladus):section instanceof Plumes?atEnceladus:atJupiter) && !opal.dialog && !news.reader && !news.atlas ? section:undefined;
  if(section && !interior)setSection(undefined);
  const closeInterior=()=>setSection(undefined);
  // The dialog and its controls close immediately. Keep its last live scene
  // on the canvas until the lazy pilot publishes the destination camera.
  const [departingOcean, setDepartingOcean] = useState<Dive>();
  const holdingOcean = departingOcean && expedition === 'europa-flex' && !flight && !interior;
  if (departingOcean && !holdingOcean) setDepartingOcean(undefined);
  const openInterior=(message='')=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    const model=new JupiterSection(reducedMotion);
    if(message)model.command(message,()=>{});
    setSection(model);
    return model;
  };
  const openBlueDot=(query?:string)=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);setExpedition(null);closeIce();
    if(!atHomePlanet){
      history.pushState({fromExplorer:true},'','/planets/earth');
      goToPlanet('earth');
    }
    const model=new BlueDot(reducedMotion);
    if(query)restoreStudy(model,query);
    setSection(model);
    return 'Opening A Pale Blue Dot. Wait for the planet to appear.';
  };
  const openEncounter=(query?:string)=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);setExpedition(null);closeIce();
    if(!atNeptune){
      history.pushState({fromExplorer:true},'','/planets/neptune');
      goToPlanet('neptune');
    }
    const model=new Passage(reducedMotion);
    if(query)restoreStudy(model,query);
    setSection(model);
    return 'Opening Voyager 2 at Neptune. Wait for the planet to appear.';
  };
  const openSeasons=(query?:string, origin: Seasons['origin']='uranus', upright=false, ringed=false, coast=false,lunar?:number)=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);setExpedition(null);closeIce();
    if(origin!==yearOrigin){
      history.pushState({fromExplorer:true},'','/planets/'+origin);
      goToPlanet(origin);
    }
    const model=new Seasons(reducedMotion,origin,upright,ringed);
    if(coast)model.stand();
    if(lunar)model.moveMoon(lunar);
    if(query)restoreStudy(model,query);
    setSection(model);
    if(model.lunar)return 'Opening lunar tides. '+model.reading;
    return 'Opening a year on '+model.name+'. Wait for the planet to appear.';
  };
  const openDescent=(query='')=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);setExpedition(null);closeIce();
    if(!atVenus){
      history.pushState({fromExplorer:true},'',venusRoute);
      goToPlanet('venus');
    }
    const model = new Descent(reducedMotion);
    model.restoreBalloon(query);
    setSection(model);
    return 'Opening the descent to Venus. Wait for the probe view.';
  };
  const openDawn=(site:'equator'|'prokofiev'|'shackleton'='equator')=>{
    const lunar=site==='shackleton';
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);setExpedition(null);closeIce();
    if(lunar&&!atMoon){
      history.pushState({fromExplorer:true},'',moonRoute);
      goToMoon('earth','moon');
    }else if(!lunar&&!atMercury){
      history.pushState({fromExplorer:true},'',mercuryRoute);
      goToPlanet('mercury');
    }
    const dawn=new Dawn(reducedMotion,lunar);
    if(site==='prokofiev')dawn.changeSite(true);
    setSection(dawn);
    if(site!=='equator')return dawn.brief();
    return 'Opening Mercury’s double sunrise. Wait for the terrain.';
  };
  const openOcean=useCallback((body:Sea, stop:OceanStop='ice')=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);
    setExpedition(null);
    closeIce();
    if(body==='europa'?!atEuropa:!atEnceladus){
      history.pushState({fromExplorer:true},'',body==='europa'?europaRoute:plumeRoute);
      goToMoon(body==='europa'?'jupiter':'saturn',body);
    }
    const view=new Dive(body,reducedMotion);
    view.arrive(stop);
    setSection(view);
    return 'Opening '+view.title+'. Wait for arrival.';
  },[atEuropa,atEnceladus,closeIce,goToMoon,reducedMotion]);
  function openAurora(compare: boolean, auroraStory = false) {
    sceneChoices.current?.close();
    closeIce();
    history.pushState({fromExplorer:true, auroraStory},'', '/planets/jupiter/moons/ganymede?scene=orbit'+(compare ? '&compare=aurora' : ''));
    goToMoon('jupiter','ganymede');
    setFactsFor(null);
    setToolbarOpen(false);
    if (expedition === 'orbit') reenter(n=>n+1);
    setFlight(null);
    setExpedition('orbit');
  }
  const tryLandscape=(message:string)=>{
    const polarLight = auroraRequest(message,world?.id==='ganymede');
    if(canExplore && !expedition && !interior && !wideOrbit && !cinemaMode && !gallery.current?.open &&
        (polarLight==='open' || polarLight==='compare')){
      openAurora(polarLight==='compare');
      return 'Opening Ganymede’s illustrated polar auroras. Wait for the scene update.';
    }
    if(!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof BlueDot)&&dotRequest(message))return openBlueDot();
    if(!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof Passage)&&passageRequest(message,atNeptune))return openEncounter();
    const year=seasonEntry(message,atUranus);
    if(year&&!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof Seasons))return openSeasons(undefined,year.world,year.upright,year.ringed,year.coast,year.lunar);
    if(!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof Descent)&&requestDescent(message,atVenus))return openDescent();
    if(!wideOrbit&&!cinemaMode&&!gallery.current?.open&&requestShackleton(message,atMoon))return openDawn('shackleton');
    if(!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof Dawn)&&requestIce(message,world?.id==='mercury'))return openDawn('prokofiev');
    if(!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof Dawn)&&requestDawn(message,world?.id==='mercury'))return openDawn();
    if(probeRequest(message)&&!wideOrbit&&!cinemaMode&&!gallery.current?.open)
      return interior instanceof Dive && interior.body==='europa' ? interior.command(message,closeInterior) : openOcean('europa','cryobot');
    const sea=diveRequest(message,expedition??world?.id);
    if(sea&&!wideOrbit&&!cinemaMode&&!gallery.current?.open&&!(interior instanceof Dive && interior.body===sea))return openOcean(sea);
  };
  const openPlumes=(message='',exposure?: Exposure)=>{
    sceneChoices.current?.close();
    setToolbarOpen(false);
    setFlight(null);setExpedition(null);closeIce();
    if(!atEnceladus){
      history.pushState({fromExplorer:true},'',plumeRoute);
      goToMoon('saturn','enceladus');
    }
    const view=new Plumes(reducedMotion);
    if(exposure)view.photograph(exposure);
    if(message)view.command(message,closeInterior);
    setSection(view);
    return 'Opening the south polar plumes of Enceladus.';
  };
  const linkedDot=useRef(location.pathname==='/planets/earth'&&new URLSearchParams(location.search).get('pale')==='1');
  const linkedEncounter=useRef(location.pathname==='/planets/neptune'&&new URLSearchParams(location.search).get('encounter')==='1');
  const linkedYear=useRef(seasonLaunch(location.pathname, location.search));
  const linkedDescent=useRef(location.pathname===venusRoute&&new URLSearchParams(location.search).get('descent')==='1');
  const linkedPole=useRef(location.pathname===moonRoute&&new URLSearchParams(location.search).get('site')==='shackleton');
  const linkedDawn=useRef(location.pathname===mercuryRoute&&new URLSearchParams(location.search).get('dawn')==='1');
  const linkedDive=useRef([europaRoute,plumeRoute].includes(location.pathname)&&new URLSearchParams(location.search).get('ocean')==='1');
  const linkedPlumes=useRef(location.pathname===plumeRoute && new URLSearchParams(location.search).get('plumes')==='1');
  const linkedInterior=useRef(location.pathname==='/planets/jupiter' && new URLSearchParams(location.search).get('inside')==='1');
  useEffect(()=>{
    if(atHomePlanet&&linkedDot.current){linkedDot.current=false;openBlueDot(location.search)}
    if(atNeptune&&linkedEncounter.current){linkedEncounter.current=false;openEncounter(location.search)}
    if(yearOrigin && linkedYear.current===yearOrigin){linkedYear.current=undefined;openSeasons(location.search,yearOrigin)}
    if(atVenus&&linkedDescent.current){linkedDescent.current=false;openDescent(location.search)}
    if(atMoon&&linkedPole.current){linkedPole.current=false;openDawn('shackleton')}
    if(atMercury&&linkedDawn.current){linkedDawn.current=false;openDawn(new URLSearchParams(location.search).get('site')==='prokofiev'?'prokofiev':'equator')}
    if((atEuropa||atEnceladus)&&linkedDive.current){
      linkedDive.current=false;linkedPlumes.current=false;
      openOcean(atEuropa?'europa':'enceladus',linkedOcean(location.pathname+location.search)?.stop);
    }
    if(atEnceladus&&linkedPlumes.current){linkedPlumes.current=false;openPlumes("",linkedExposure(location.search))}
    if (atMoon && linkedApollo.current) {
      linkedApollo.current = false;
      opal.show('full', apollo);
      const url = new URL(location.href);
      url.searchParams.delete('observation');
      history.replaceState(history.state, '', url);
    }
    if(atJupiter && linkedInterior.current){
      linkedInterior.current=false;
      const trace=linkedTrace(location.search);
      const model=openInterior();
      if(trace)model.traceMoon(trace);
    }
  });
  const cassiniId=interior instanceof Plumes ? interior.photo?.source.id : undefined;
  const oceanStop=interior instanceof Dive ? interior.link.stop : undefined;
  const prokofiev=interior instanceof Dawn && !!interior.polar;
  const balloon=interior instanceof Descent && interior.balloon ? (interior.thermal?'thermal':'1') : undefined;
  const footprint=interior instanceof JupiterSection?interior.footprint:undefined;
  useEffect(()=>{
    const url=new URL(location.href);
    if(linkedPole.current||linkedDot.current||linkedEncounter.current||linkedYear.current||linkedDescent.current||linkedDawn.current||linkedInterior.current||linkedPlumes.current||linkedDive.current)return;
    if(url.pathname===moonRoute){
      if(interior instanceof Dawn && interior.lunar)url.searchParams.set('site','shackleton');
      else if(url.searchParams.get('site')==='shackleton')url.searchParams.delete('site');
      if(url.href!==location.href)history.replaceState(history.state,'',url);
      return;
    }
    if(url.pathname===europaRoute||url.pathname===plumeRoute){
      if(oceanStop==='floor' && !url.searchParams.has('journey'))url.searchParams.set('depth','floor');
      else url.searchParams.delete('depth');
      if(oceanStop==='cryobot')url.searchParams.set('cryobot','1');
      else url.searchParams.delete('cryobot');
      url.searchParams.delete('ocean');
      url.searchParams.delete('plumes');
      if (cassiniId && !url.searchParams.has('journey')) url.searchParams.set('cassini',cassiniId);
      else url.searchParams.delete('cassini');
    }
    const yearPage=yearOrigin && url.pathname==='/planets/'+yearOrigin;
    if(yearPage && interior instanceof BlueDot)url.searchParams.delete('seasons');
    if(yearPage && interior instanceof Seasons){
      url.searchParams.delete('pale');
      url.searchParams.delete('chapter');
    }
    const key=yearPage && (interior instanceof Seasons || url.searchParams.has('seasons'))?'seasons':url.pathname==='/planets/earth'?'pale':url.pathname==='/planets/neptune'?'encounter':url.pathname==='/planets/uranus'?'seasons':url.pathname===venusRoute?'descent':url.pathname===mercuryRoute?'dawn':interior instanceof Dive||url.pathname===europaRoute?'ocean':url.pathname===plumeRoute?'plumes':url.pathname==='/planets/jupiter'?'inside':undefined;
    if(!key)return;
    if(key==='dawn'){
      if(prokofiev)url.searchParams.set('site','prokofiev');
      else if(url.searchParams.get('site')==='prokofiev')url.searchParams.delete('site');
    }
    if(key==='descent'){
      if(balloon)url.searchParams.set('balloon',balloon);
      else url.searchParams.delete('balloon');
    }
    if(key==='inside'){
      if(footprint)url.searchParams.set('footprint',footprint);
      else url.searchParams.delete('footprint');
    }
    if(interior)url.searchParams.set(key,'1');
    else {
      url.searchParams.delete(key);
      if(key==='pale')url.searchParams.delete('chapter');
      if(key==='pale'||key==='encounter'||key==='seasons')url.searchParams.delete('moment');
    }
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  },[interior,yearOrigin,footprint,prokofiev,cassiniId,balloon,oceanStop]);
  useSyncExternalStore(interior?.subscribe??emptySubscription,interior?.snapshot??emptySection);
  const meetings = useJovianMeeting(!!worldDock && world.id === 'jupiter' && mode === 'orrery');
  function readJupiter(message: string) {
    if(canExplore&&!expedition&&!interior&&!wideOrbit&&!cinemaMode&&!factsOpen&&!opal.brief&&!gallery.current?.open&&
      (nav.level==='system'||atJupiter)&&!meetings.pair&&doubleRequest(message)){
      const reply=meetings.showDouble();
      if(mode!=='orrery')setMode('orrery');
      if(nav.level==='system'){
        history.pushState({fromExplorer:true},'',navToPath({level:'planet',planetId:'jupiter'}));
        goToPlanet('jupiter');
      }
      return reply;
    }
    if ((nav.level === 'system' || atHomePlanet) && canExplore && !wideOrbit && !cinemaMode &&
      !expedition && !factsOpen && !gallery.current?.open && apolloCommand(message, false)) {
      sceneChoices.current?.close();
      linkedApollo.current = true;
      history.pushState({fromExplorer:true}, '', '/planets/earth/moons/moon');
      goToMoon('earth', 'moon');
      return 'Opening the Apollo 11 photograph at the Moon. Wait for the image.';
    }
    if (atMoon && !factsOpen && !gallery.current?.open) {
      const reply = opal.answer(message);
      if (reply) return reply;
    }
    const landscape=tryLandscape(message);if(landscape)return landscape;
    if((atEnceladus||nav.level==='system'&&canExplore&&!wideOrbit&&!cinemaMode)&&!gallery.current?.open&&plumeRequest(message,atEnceladus))return openPlumes(message);
    if(nav.level==='system' && canExplore && !wideOrbit && !cinemaMode && !gallery.current?.open && namedSection(message)){
      history.pushState({fromExplorer:true},'',navToPath({level:'planet',planetId:'jupiter'}));
      goToPlanet('jupiter');
      const model=openInterior(message);
      if(model.trace)return model.brief();
      return 'Opening Jupiter’s interior. Wait for the cutaway.';
    }
    if (canExplore && !expedition && !opal.brief && ioInteriorRequest(message)==='open') {
      sceneChoices.current?.close();
      openFlight('inside-io');
      return 'Opening the illustrated interior of Io. Wait for the cutaway.';
    }
    const tide = canExplore && !expedition && !opal.brief && sourceRequest(message, currentMoon?.id);
    if (tide) {
      sceneChoices.current?.close();
      openFlight(flexScenes[tide.target], undefined, undefined, undefined, tide);
      return 'Opening a direct tidal comparison. Wait for the scene to identify the source and target.';
    }
    if (atJupiter && !opal.brief && !factsOpen && !gallery.current?.open) {
      if(enterSection(message)){
        const model=openInterior(message);
        if(model.trace)return model.brief();
        return 'Opening Jupiter’s interior. Wait for the cutaway.';
      }
      const meeting = meetings.answer(message);
      if (meeting) return meeting;
    }
    if (mode === 'orrery' && !opal.brief && (nav.level === 'planet' || nav.level === 'moon') && nav.planetId === 'jupiter') {
      const reading = lightReading(message, new Date(timeRef.current), observer, nav.level === 'moon' ? nav.moonId : 'jupiter');
      if (reading) return reading;
    }
    if (!storm || factsOpen || gallery.current?.open) return;
    const photo = opal.answer(message);
    if (photo) return photo;
    const answer = storm.answer(message);
    if (answer) sceneChoices.current?.close();
    return answer;
  }
  function showWorldScenes() {
    const dialog = sceneChoices.current;
    if (!dialog || !worldDock || (document.querySelector('dialog[open]') && !dialog.open)) return;
    setToolbarOpen(false);
    if (!dialog.open) {
      dialog.showModal();
      dialog.focus();
    }
    return dialog;
  }
  function openSelected(id: string) {
    if (!worldDock || world.id !== id) return false;
    if (!cinemaMode && !wideOrbit) showWorldScenes();
    return true;
  }
  const orbitGuide = useRef<import('./voice/orbitGuide').PointOrbit | null>(null);
  // A detour can change the pilot's scene without changing host.start.
  // Re-entering that chapter must create a fresh pilot in this case too.
  const [journeyEntry, reenter] = useState(0);
  function skyHome(){
    return mode==='sky' && engineReady && !currentLift && !shadow.kind && !cinemaMode;
  }
  const framedPlanet=useRef<string|null>(null);
  const [arrivingHome,arriveHome]=useState(journeyLink?.id==='long-way-home' && journeyParams.get('stop')==='home-sky');
  const rover=news.reader?.panorama;
  const atHuygens=dragonfly.view && mapPlate(dragonfly.view)==='huygens';
  const exhibit=atHuygens ? 'huygens' : rover?.id ??
    (news.reader?.bennu ? 'bennu' : news.reader?.voyager ? 'voyager' : undefined);
  const observation=(atHuygens ? dragonfly.ready : rover?.ready ?? (news.reader?.bennu ?? news.reader?.voyager)?.status==='ready')
    ? exhibit : undefined;
  const journey = useJourney({
    titanView:flight?.pilot.place.moon==='titan' && flight.pilot.place.level==='surface' ? {
      raining:flight.pilot.shower?.enabled, approaching:!!flight.pilot.aim.descent,
      nearby:flight.pilot.nearDragonfly, drive:flight.pilot.drive,
    }:undefined,
    ringView:ringVisit ?? undefined,
    seafloor:interior instanceof Dive && interior.deep,
    plumePaths:flight?.pilot.plumePaths,
    lokiSelected:flight?.pilot.lastSpot?.code === 'JRM207',
    insideIo:flight?.pilot.insideIo, tideSource:flight?.pilot.tideSource, moonClock:flight?.pilot.alignmentClock, circular:flight?.pilot.circular,
    available:canExplore && !(interior instanceof JupiterSection) && !opal.brief && !news.reader && !news.atlas && !dragonfly.view && !shadow.surface && !cinemaMode && !wideOrbit,
    linked:journeyLink,
    planetReady: scene=>scene==='home-'+framedPlanet.current,
    demonstrate: (demo,prompt) => {
      if(demo==='dunes')return flight?.pilot.returnDragonfly?.();
      if(demo==='unpauseCraft' && flight?.pilot.drive){flight.pilot.send('play');return 'Resuming the demonstration.';}
      const study=demonstrateImpossible(interior,demo,reducedMotion);
      if(study)return study;
      if(observation)return demonstrateFootprint(demo,{
        rover:rover && (action=>rover.move(action)),
        stones:atHuygens ? ()=>dragonfly.choose('sizes') : undefined,
        rock:news.reader?.bennu,
        signal:news.reader?.voyager,
      });
      if(demo==='figures' && mode==='sky'){
        setShowConstellations(true);
        return 'Constellation figures enabled. Daylight can hide the stars.';
      }
      if(shadowRun(demo))return flight?.pilot.runEclipse?.(demo);
      if(interior)return interior.command(prompt,closeInterior);
      if(ringVisit){
        const result=ringDemo(ringVisit,demo);
        if(result)return result;
      }
      if (demo==='lokiPhoto') return flight?.pilot.sceneReading?.(prompt);
      if (demo==='loki') return flight?.pilot.locateHeat?.(prompt);
      return flight?.pilot.sceneReading?.(prompt);
    },
    here:impossibleScene(interior) ?? observation ?? (interior instanceof Plumes?'plumes':interior instanceof Dive?interior.body+'-ocean':ringVisit ? ringScene(ringVisit) :
      flight?.pilot.showEclipse ? 'shadow-'+(flight.pilot.shadowView?.perspective ?? 'tycho') : flight?.pilot.activeScene ??
      (skyHome() ? 'home-sky' : worldDock && !flight ? 'home-'+world.id : undefined)),
    visit: (target,restart) => {
      gallery.current?.close();
      sceneChoices.current?.close();
      setToolbarOpen(false);
      setFactsFor(null);
      if(isImpossibleStop(target)){
        if(target==='dawn')openDawn();
        else if(target==='descent')openDescent();
        else if(target==='seasons')openSeasons();
        else if(target==='encounter')openEncounter();
        else {
          setFlight(null);
          setExpedition(null);
          closeIce();
          goToPlanet('jupiter');
          openInterior();
        }
        return;
      }
      if(isFootprintStop(target)){
        closeInterior();
        closeIce();
        setFlight(null);
        setExpedition(null);
        dragonfly.close();
        news.close();
        if(location.pathname!=='/' || (location.search && journeyParams.get('journey')!=='human-footprint')){
          history.pushState({fromExplorer:true},'','/');
          goToSystem();
        }
        if(target==='huygens')dragonfly.choose('huygens');
        else if(target==='perseverance')news.openPerseverance();
        else if(target==='curiosity')news.openCuriosity();
        else if(target==='bennu')news.openBennu();
        else news.openVoyager();
        return;
      }
      if(isHomeStop(target)){
        closeInterior();
        closeIce();
        setFlight(null);
        setExpedition(null);
        if(target==='home-sky'){
          if(!engineReady)setMode('orrery');
          arriveHome(true);
        }else{
          if(mode==='sky')setMode('orrery');
          goToPlanet(homeWorld(target),target==='home-earth'?'night':undefined);
        }
        return;
      }
      if(target==='plumes'){openPlumes();return}
      if(target==='enceladus-ocean'||target==='europa-ocean'){openOcean(target==='enceladus-ocean'?'enceladus':'europa');return}
      if (target === 'europa-flex' && interior instanceof Dive && interior.body === 'europa')
        setDepartingOcean(interior);
      closeInterior();
      if(isShadowStop(target)){
        closeIce();
        if(flight?.pilot.showEclipse){
          flight.pilot.showEclipse(shadowSide(target),restart);
        }else{
          const url = new URL('/',location.origin);
          url.searchParams.set('scene','eclipse');
          url.searchParams.set('journey','standing-in-shadow');
          url.searchParams.set('stop',target);
          history.pushState({fromExplorer:true},'',url);
          goToSystem();
          setFlight(null);
          reenter(n=>n+1);
          setExpedition('eclipse');
        }
        return;
      }
      if(isRingStop(target)){
        if(ringVisit){visitRing(ringVisit,target);return;}
        history.pushState({},'',navToPath({level:'planet',planetId:'saturn'}));
        goToPlanet('saturn');
        setFlight(null);
        setExpedition(null);
        openIce(false,false,target);
        return;
      }
      // Keep this simulation's orbital phase, playback and back stack.
      if(target!=='kraken' && flight?.pilot.place.planet==='jupiter' &&
        flight.pilot.explore && !flight.skyDate){
        if(flight.pilot.tideSource)flight.pilot.sceneReading?.('Hide tidal arrows');
        flight.pilot.explore(target);
        return;
      }
      const planet = target==='kraken' ? 'saturn' : 'jupiter';
      const url = new URL(navToPath({level:'planet',planetId:planet}),location.origin);
      url.searchParams.set('scene',target);
      history.pushState({fromExplorer:true},'',url);
      goToPlanet(planet);
      setFlight(null);
      closeIce();
      reenter(n=>n+1);
      setExpedition(target);
    },
  });
  const enterHomeSky=useEffectEvent(()=>{
    arriveHome(false);
    if(journey.paused || journey.stop?.scene!=='home-sky')return;
    const site=earthSite ?? observer;
    const now=new Date();
    const plan=tonightPlan(now,site);
    const {at,dark,target}=typeof plan==='string'?{at:now,dark:true,target:undefined}:plan;
    if(earthSite)visitSite(site);
    showTonight(at,dark,target);
    if(reducedMotion)return;
    const [azimuth,polar]=skyCameraAngles(target ?? {azimuth:0,altitude:20},0);
    const view=new SkyLift({azimuth,polar,zoom:1,site,time:at.getTime(),selected:target?.id??null,
      constellations:showConstellations,labels:showLabels},()=>{
      setLift(undefined);
      aimTonight(target);
    },()=>updateLift(n=>n+1));
    view.arrive();
    setLift(view);
  });
  useEffect(()=>{
    if(arrivingHome && engineReady)enterHomeSky();
  },[arrivingHome,engineReady]);
  const homeEarth=journey.ready && journey.stop.scene==='home-earth';
  useEffect(()=>{
    if(journey.active && !journey.ready && !journey.paused && journey.id!=='human-footprint')return;
    const url=new URL(location.href);
    if(journey.id==='impossible-worlds' && journey.active && interior && isImpossibleStop(journey.stop.scene)){
      url.searchParams.set('journey',journey.id);
      url.searchParams.delete('moment');
    }else if(journey.id==='human-footprint' && journey.active && exhibit===journey.stop.scene){
      url.searchParams.set('observation',exhibit);
      url.searchParams.set('journey',journey.id);
    }else if(journey.active && journey.id==='long-way-home' && isHomeStop(journey.stop.scene)){
      url.searchParams.set('journey',journey.id);
      url.searchParams.set('stop',journey.stop.scene);
    }else if(journey.active && journey.id==='standing-in-shadow' && url.searchParams.get('scene')==='eclipse'){
      url.searchParams.set('journey',journey.id);
      url.searchParams.set('stop',journey.stop.scene);
      for(const key of ['viewpoint','shadow','roll'])url.searchParams.delete(key);
    }else if(journey.active && (journey.id==='ocean-worlds' || journey.diving) && interior && journey.ready){
      url.searchParams.set('journey',journey.id);
      url.searchParams.set('stop',journey.stop.scene);
    }else if(journey.active && (journey.id==='life-of-rings' || (journey.id==='outer-worlds' && journey.stop.scene==='ice')) && ringVisit && url.pathname==='/planets/saturn'){
      url.searchParams.set('journey',journey.id);
      url.searchParams.set('stop',journey.stop.scene);
    }else if(journey.onDunes && url.searchParams.get('scene')==='titan'){
      url.searchParams.set('journey',journey.id);
      url.searchParams.delete('stop');
    }else if(journey.active && journey.stop.scene===url.searchParams.get('scene')){
      url.searchParams.set('journey',journey.id);
      if(journey.id==='outer-worlds')url.searchParams.delete('stop');
    }else{
      if(['long-way-home','standing-in-shadow','ocean-worlds','dance-of-moons','life-of-rings','outer-worlds'].includes(url.searchParams.get('journey')??''))url.searchParams.delete('stop');
      url.searchParams.delete('journey');
    }
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  },[journey.diving,journey.onDunes,journey.active,journey.ready,journey.paused,journey.id,journey.stop,ringVisit,interior,exhibit]);
  const voice = useSolarConversation({
    onWorldScenes: () => {
      if (flight?.pilot.showNearby) return flight.pilot.showNearby();
      if (cinemaMode || wideOrbit) return 'Return to the standard world view first.';
      if (nav.level === 'system' && !expedition && !(mode === 'orrery' && showRubin) &&
          openGallery.current && (!document.querySelector('dialog[open]') || gallery.current?.open)) {
        setToolbarOpen(false);
        return openGallery.current();
      }
      const dialog = showWorldScenes();
      if (!dialog) return 'Focus a planet or moon and close other dialogs first.';
      const tiles = Array.from(dialog.querySelectorAll<HTMLElement>('[data-scene-title]'), b => b.dataset.sceneTitle);
      const actions = Array.from(dialog.querySelectorAll('button:not(header button, [data-scene-title]), header button[aria-label^="NASA news"], header .world-scenes__sky'),
        b => b.getAttribute('aria-label') ?? b.textContent).join(', ');
      return 'Opened ' + dialog.getAttribute('aria-label') + '. ' +
        (tiles.length ? 'Scene previews in order: ' + tiles.join(', ') + '. Offer “preview the first one”. ' : '') +
        'Other actions: ' + actions + '. Wait for the visitor to choose.';
    },
    newsBrief: news.brief,
    onNews: news.open,
    onNewsTurn: sequence.visible ? sequence.follow : dragonfly.view ? dragonfly.follow : news.reader || news.atlas ? news.follow :
      canExplore ? message => {
        if (showGale(message) && !ringVisit && !interior && !opal.dialog) {
          sequence.open('gale-sunset');
          return 'Opening Curiosity’s sunset over Gale Crater. Wait for confirmation.';
        }
        if (showHexagon(message) && !ringVisit && !interior && !opal.dialog) {
          sequence.open();
          return 'Opening Cassini’s polar sequence. Wait for confirmation.';
        }
        if(earthSite && sceneChoices.current?.open && siteSunsetRequest(message)) return sunsetsHere();
        if (history.state?.auroraStory && history.state?.fromExplorer && expedition==='orbit' && returnToReport(message)) {
          history.back();
          return 'Returning to the 2015 Ganymede report.';
        }
        if (history.state?.detectorStory && expedition==='titan' && returnToReport(message)) {
          history.back();
          return 'Returning to the Dragonfly instrument report.';
        }
        if (history.state?.junoStory && history.state?.fromExplorer && expedition==='io-flex') {
          if (returnToReport(message)) {
            history.back();
            return 'Returning to the archived NASA report about Io.';
          }
          const evidence=junoEvidence(message);
          if (evidence) return evidence;
        }
        if (flight && !flight.pilot.returnToMap && (history.state?.dragonflyStory || history.state?.cassiniStory || history.state?.fromRadar) && history.state?.fromExplorer && backToTitanMap(message)) {
          history.back();
          return history.state?.cassiniStory || history.state?.fromRadar ? 'Returning to the Cassini image.' : 'Returning to the NASA landing map.';
        }
        if (flight?.pilot.returnToMap && backToTitanMap(message)) {
          flight.pilot.returnToMap();
          return 'Returning to the previous Titan image. Wait for confirmation.';
        }
        return dragonfly.follow(message) ?? news.follow(message);
      } : undefined,
    onCloseNews: sequence.visible ? sequence.close : dragonfly.view ? step=>step?dragonfly.back():dragonfly.close() : news.reader || news.atlas ? (stepBack) => stepBack ? news.back() : news.close() : undefined,
    lunar: { active: lab !== null, frame: moonFrame, open: openLab },
    currentRate: rate,
    onEarthSite: () => {
      if (!earthSite || !sceneChoices.current?.open || world?.id !== 'earth') return false;
      skyAtPoint();
      return true;
    },
    onEarthView: side => {
      sceneChoices.current?.close();
      exitFlight();
      setToolbarOpen(false);
      closeTides(false);
      goToPlanet('earth', side);
    },
    onTitanSpectrum: band => {
      sceneChoices.current?.close();
      exitFlight();
      setToolbarOpen(false);
      goToMoon('saturn', 'titan', band);
    },
    onExpedition:startFlight,
    onFlightAction:action=>{
      if (!flight && worldDock && rockyWorld(world.id) && action === 'fly') {
        sceneChoices.current?.close();
        openFlight('terrain');
        return 'Opening the illustrated surface of ' + world.name + '. Wait for confirmation before describing motion.';
      }
      if (!flight && worldDock && cloudWorld(world.id) && action === 'fly') {
        sceneChoices.current?.close();
        openFlight('clouds');
        return 'Opening the illustrated clouds of ' + world.name + '. Wait for confirmation before describing motion.';
      }
      if (!flight && isNamedStop(action) && canExplore) {
        openFlight(stopScene(action), action);
        return openingStop(action);
      }
      if(!flight)return 'Open an immersive scene first.';
      return runFlightAction(flight.pilot, action);
    },
    scene: {
      draft,
      composeRise: draft || (!journey.active && !interior && !news.reader && !news.atlas && !opal.brief &&
        !ringVisit && !wideOrbit && !cinemaMode && (flight?.pilot.startRise ||
          (canExplore && !expedition && (atEuropa || atJupiter || nav.level==='system'))))
        ? value => {
          if(!expedition)openFlight('resonance');
          setDraft(value);
        } : undefined,
      portraitChapter: interior instanceof BlueDot ? () => interior.data ? interior.chapter : undefined : undefined,
      journey,
      startEuropaRise: canExplore && !expedition && !interior && !news.reader && !news.atlas && !opal.brief && !journey.active &&
        !ringVisit && !wideOrbit && !cinemaMode && (atEuropa || atJupiter || nav.level === 'system')
        ? () => openFlight('europa-rise') : undefined,
      startPlanetFlight: !canExplore || interior || news.reader || news.atlas || opal.brief || dragonfly.brief
        ? undefined : expedition ? flight?.pilot.startPlanetFlight : destination => {
          const planet = destination === 'olympus' ? 'mars' : destination;
          sceneChoices.current?.close();
          gallery.current?.close();
          // Set the destination path and flight flags in one history entry.
          // Back must return to the actual origin, without an intermediate dock.
          const url = new URL(navToPath({ level: 'planet', planetId: planet }), location.origin);
          url.searchParams.set('scene', 'orbit');
          if (destination === 'olympus') url.searchParams.set('olympus', summitPair);
          url.searchParams.set(rockyWorld(planet) ? 'terrain' : 'clouds', '1');
          history.pushState({ fromExplorer: true }, '', url);
          goToPlanet(planet);
          setFactsFor(null);
          setToolbarOpen(false);
          setFlight(null);
          setExpedition('orbit');
          return 'Opening the illustrated flight at ' + planet + '. Wait for the new viewpoint before describing motion.';
        },
      skyAction: shadow.surface ? message => {
        if (!eclipseSideRequest(message, 'earth')) return;
        backFromFlight();
        return 'Returning to the same eclipse from the original Earth site. Keep the current clock.';
      } : mode === 'sky' && !news.reader && !news.atlas && !flight && !opal.brief && !dragonfly.brief
        ? message => {
          const action=liftRequest(message);
          if(action && (action==='up'||currentLift))return liftAction(action);
          if(currentLift && observationRequest(message)==='departure'){
            setLift(undefined);
            moments.recall(currentLift.origin);
            return 'Returning to the original sky and lens at the paused launch time.';
          }
          if(currentLift)return sunglintAnswer(message) ?? currentLift.brief;
          const meteor=meteors(meteorRequest(message));
          if(meteor)return meteor;
          const shadowAnswer = skyTarget === 'jupiter' && shadow.answer(message);
          if (shadowAnswer) return shadowAnswer;
          const observation = moments.command(message);
          if (observation) return observation;
          if (shadow.kind === 'lunar' && eclipseSideRequest(message,'tycho')) {
            shadow.visitTycho();
            return 'Opening the same eclipse on the crater floor at Tycho. Wait for the surface view. The clock is shared.';
          }
          if (replay && pairRequest(message)) return 'Stop the meteor shower first to restore your sky.';
          return pairAnswer(message,shadow.pair,new Date(timeRef.current),observer) ??
            guideSky(message, new Date(timeRef.current), observer, skyTarget, {
            lens: lens => {
              if (deviceOrientation.active) deviceOrientation.stop();
              setSkyLook(previous => ({ lens, key: (previous?.key ?? 0) + 1 }));
            },
            shadow: shadow.command, find: findInSky, launch: launchFromSky, dusk: jumpToDusk, clear: () => setSkyTarget(null),
          });
        } : returnToObserver && !news.reader && !news.atlas && !expedition && !opal.brief && !dragonfly.brief && !tides.state && !quasiOpen
            ? message => {
                if (observationRequest(message) === 'departure') {
                  if (!restoreLaunch?.()) return 'No launch moment is available here.';
                  sceneChoices.current?.close();
                  return 'Restoring the original sky time, observer, direction and lens, paused. No other navigation needed.'
                }
                if (!returnSkyRequest(message) || !returnToObserver()) return;
                sceneChoices.current?.close();
                return 'Returning to the original observing site on Earth at the current simulation time. Do not call another navigation tool.';
              } : canExplore && !news.reader && !news.atlas && !expedition && !opal.brief && !dragonfly.brief && !showRubin
                ? message => {
                  if(world?.id==='earth'){
                    const answer=sunglintAnswer(message);
                    if(answer)return answer;
                  }
                  const pin = sceneChoices.current?.open ? earthSite : null;
                  if (world?.id === 'earth' && /^(?:stella,? )?(?:please )?(?:find me|find my location|show me my location|locate me)(?: on earth)?[.!?]?$/i.test(message.trim())) {
                    if (locating) return 'The approximate location is marked. Offer “show me tonight’s sky from there”.';
                    if (pin) return 'A globe site is selected. Close the site first to choose a different location.';
                    const button = showWorldScenes()?.querySelector<HTMLButtonElement>('.world-scenes__locate');
                    if (!button) return 'Open the Earth scenes menu to choose a site.';
                    button.focus();
                    return 'Ask the visitor to tap the crosshair beside Local sky to allow an approximate location for this visit, or tap a spot on the globe after closing. Do not claim location access.';
                  }
                  return tonightFromSpace(message, new Date(), observer, pin, showTonight);
                } : undefined,
      pointOrbit: !interior && !ringVisit && !opal.brief && canExplore && !cinemaMode && !wideOrbit && !expedition && !news.reader && !news.atlas &&
        !dragonfly.brief && (nav.level === 'planet' || (nav.level === 'system' && !(mode === 'orrery' && showRubin)))
        ? (message, session) => sceneChoices.current?.open || gallery.current?.open ? undefined : orbitGuide.current?.(message, session, inquireWorld) : undefined,
      ioReading: flight?.pilot.lastSpot,
      localGallery: worldDock && nav.level === 'planet' && !interior && !ringVisit && !wideOrbit && !cinemaMode && !journey.active ? () => {
        const dialog = sceneChoices.current;
        if (!dialog || (!dialog.open && document.querySelector('dialog[open]'))) return;
        const ids = Array.from(dialog.querySelectorAll<HTMLElement>('[data-scene-id]'), tile => tile.dataset.sceneId!);
        return {
          ids,
          focused: localChoice.current?.({ focused: true }),
          select: (id, preview) => {
            if (!ids.includes(id) || !showWorldScenes()) return;
            return localChoice.current?.({ id, preview });
          },
        };
      } : undefined,
      choosePreview: !news.reader && !news.atlas && !dragonfly.brief ? flight?.pilot.choosePreview ??
        (message => galleryChoice.current?.(message) ?? localChoice.current?.(message)) : undefined,
      sceneReading: interior ? message=>tryLandscape(message)??interior.command(message,closeInterior) : ringVisit ? message => ringVisit.command(message,closeIce)
        : nearSaturn ? message => {
          if(plumeRequest(message))return openPlumes(message);
          if(showRain(message)){
            sceneChoices.current?.close();
            openIce(false,false,'ring-rain').setPaths(true);
            return 'Showing ring rain at Saturn.';
          }
          if (daphnisRequest(message) || traceRequest(message)) {
            sceneChoices.current?.close();
            return openIce(true).command(message, closeIce);
          }
          if (!enterEdge(message) && !showPan(message) && !showBreakup(message)) return;
          sceneChoices.current?.close();
          openIce(showPan(message),showBreakup(message));
          if(showBreakup(message))return 'Opening the ice moon experiment.';
          return 'Opening the A ring at the Encke Gap. Wait for the view to load.';
        } : !news.reader && !news.atlas && !dragonfly.brief ? (flight?.pilot.sceneReading ? (message,sight)=>tryLandscape(message)??flight.pilot.sceneReading?.(message,sight):undefined) ?? (canExplore || storm || (mode === 'orrery' && nav.level === 'moon' && nav.planetId === 'jupiter') ? readJupiter : undefined) : undefined,
      flightWorld: flight && flight.pilot.place.level !== 'system'
        ? flight.pilot.place.moon ?? flight.pilot.place.planet : undefined,
      eclipseBrief:meetings.double&&atJupiter?doubleBrief(displayTime.getTime(),rate===0):undefined,
      canRestoreLaunch: !!restoreLaunch,
      activeScene:flight?.pilot.activeScene, discovery:flight?.pilot.discovery, locateHeat:news.reader||news.atlas||!canExplore ? undefined : flight?.pilot.locateHeat ?? openIoSite, transit: flight?.pilot.place.feature === 'io-transit' || flight?.pilot.place.feature === 'europa-eclipse', surfaceParent: flight?.pilot.lookParent ? flight.pilot.place.planet : undefined, atlas: sequence.brief ?? currentLift?.brief ?? (replay ? meteorBrief(replay.night) : undefined) ?? (interior ? interior.brief() : ringVisit ? ringVisit.brief() : opal.brief ?? dragonfly.brief ?? (news.atlas || news.reader?.sunsets || news.reader?.clip || news.reader?.terra || news.reader?.earthset || news.reader?.haumea || news.reader?.odyssey || news.reader?.panorama || news.reader?.voyager || news.reader?.bennu ? news.brief : undefined)), expedition:flight?describeFlight(flight):undefined, canExplore, quasiMoon: quasiOpen ? quasiView : null, belts: showBelts, detailsVisible: !hideDetails && !tides.state, constellations: showConstellations, quality: graphics.preference, missionActive: orreryMissionActive || nav.level === 'mission', rubin: { visible: showRubin, selectedId: rubinSelectedId } },
    onOpenQuasiMoon: openQuasi,
    onSetTides: (enabled) => {
      if (enabled) { goToPlanet('earth'); tides.open(); }
      else closeTides(false);
    },
    onSetConstellations: setShowConstellations,
    onSetRubin: (enabled) => { setShowRubin(enabled); trackRubinToggle(enabled, 'voice'); if (!enabled) selectRubin(null); },
    onFocusRubin: (id, view) => {
      closeTides(false);
      if (nav.level !== 'system') goToSystem();
      setShowRubin(true);
      selectRubin(id, 'voice');
      setRubinView(view);
    },
    onSetQuality: graphics.setPreference,
    currentNav: nav,
    currentTides: tides.state,
    currentMode: mode,
    currentObserver: observer,
    displayTime,
    onNavigatePlanet: id=>{
      if (mode === 'sky') return launchFromSky(id);
      if(flight){flight.pilot.send('go',{kind:'planet',id,name:getPlanetById(id)!.name});return}
      handlePlanetClick(id);
    },
    onNavigateMoon: (planetId, moonId) => {
      if (mode === 'sky') {
        setSkyTarget(moonId === 'moon' || isSatellite(moonId) ? moonId : planetId);
        return launch({ level: 'moon', planetId, moonId });
      }
      if(flight){flight.pilot.send('go',{kind:'moon',id:moonId,name:getMoonById(moonId)!.name});return}
      closeTides(false);
      viewTransition(() => goToMoon(planetId, moonId), ['detail-open']);
    },
    onNavigateSun: ()=>{if (mode === 'sky') return launchFromSky('sun'); exitFlight();handleSunClick()},
    onTrackMission: (missionId: string) => {
      closeTides(false);
      if (mode === 'orrery') { goToPlanet('earth'); startOrreryMission(); }
      else viewTransition(() => goToMission(missionId), ['detail-open']);
    },
    onGoBack: () => {
      if (sequence.visible) return sequence.close();
      if (ringVisit) { if(ringVisit.plate)ringVisit.leavePlate();else if(ringVisit.tracing)ringVisit.trace(false);else if(ringVisit.diagram)ringVisit.setPan(false);else closeIce(); return; }
      if(interior){if(interior instanceof Plumes && interior.leavePhoto())return;if(interior instanceof Seasons && interior.leaveExperiment())return;closeInterior();return;}
      if (opal.dialog) {opal.close();return;}
      if(flight?.pilot.closeChoices){flight.pilot.closeChoices();return;}
      if(flight){flight.pilot.send('back');return;}
      if(gallery.current?.open){gallery.current.close();return;}
      if(sceneChoices.current?.open){sceneChoices.current.close();return;}
      if(factsOpen){setFactsFor(null);return;}
      if (lab !== null) { closeLab(); return; }
      if (orreryMissionActive) { setOrreryMissionActive(false); return; }
      handleBack();
    },
    onPeelSunLayer: (layerIndex: number) => {
      if (nav.level !== 'sun') {
        handleSunClick();
      }
      setSunLayerOverride(layerIndex);
    },
    onSwitchMode: (nextMode) => { exitFlight(); if (nextMode === 'sky') { closeTides(false); enterSky(); } else setMode(nextMode); },
    onSetDate: setDate,
    onSetRate: setRate,
    onUnavailable: stella.markUnavailable,
    onSessionRefused: stella.reportRefusal,
  });

  useEffect(() => {
    if (!expedition && nav.level !== 'system') {
      voice.notifyNavChange(nav);
    }
  }, [nav]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if(!expedition)voice.notifyModeChange(mode);
    trackModeSwitch(mode);
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  function seeMoon(time: number) {
    const date = new Date(time);
    setLab(null);
    goToSystem();
    setDate(date);
    setRate(0);
    setMode('sky');
    setCinemaMode(false);
    setShowLabels(true);
    if (deviceOrientation.active) deviceOrientation.stop();
    const moon = getHorizontalPosition('moon', date, observer);
    setMoonJump(moon.altitude <= 0 ? { time, site: observer, next: nextHighMoon(date, observer) } : null);
    setSkyLook(previous => ({ ...moon, key: (previous?.key ?? 0) + 1 }));
  }

  const worldScenes = worldDock && !wideOrbit && (
    <WorldScenes orion={atMoon ? () => news.openOrion(true) : undefined} shackleton={atMoon?()=>openDawn('shackleton'):undefined} rise={atJupiter || atEuropa ? () => openFlight('europa-rise') : undefined} apollo={atMoon ? () => opal.show('full', apollo) : undefined} pale={atHomePlanet?openBlueDot:undefined} encounter={atNeptune?openEncounter:undefined} seasons={yearOrigin?()=>openSeasons(undefined,yearOrigin):undefined} descent={atVenus?openDescent:undefined} dawn={atMercury?openDawn:undefined} polar={atMercury?()=>openDawn('prokofiev'):undefined} dive={atEuropa||atEnceladus?()=>openOcean(atEuropa?'europa':'enceladus'):undefined} plumes={nearSaturn||atEnceladus?()=>openPlumes():undefined} footprint={atJupiter?()=>openInterior().traceMoon('io'):undefined} interior={atJupiter?()=>openInterior():undefined} odyssey={()=>news.openOdyssey('full',true)} galeSunset={()=>sequence.open('gale-sunset')} hexagon={sequence.open} ringVisit={openIce} breakup={()=>openIce(false,true)} observer={observer} locate={site => mark({
      view: nav, site, locate: true, x: window.innerWidth / 2, y: window.innerHeight / 2,
    })} tonight={homeEarth ? ()=>{journey.act('next');return undefined;} : openTonight} sunsets={sunsetsHere} restoreLaunch={restoreLaunch} returnToObserver={returnToObserver} site={earthSite} tap={earthSite ? marked : null} clearSite={() => mark(null)} terrain={() => openFlight('terrain')} olympus={() => openFlight('olympus')} clouds={() => openFlight('clouds')} localSky={earthSite ? skyAtPoint : enterSky} earthView={side => goToPlanet('earth', side)} survey={() => dragonfly.choose(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'aerial' : 'survey')} jupiterMap={atJupiter ? () => opal.show('full') : undefined} choice={localChoice} news={news.open} terra={()=>news.compareTerra()} curiosity={news.openCuriosity} perseverance={news.openPerseverance} dialog={sceneChoices} facts={() => setFactsFor(nav)} dragonfly={()=>dragonfly.choose('titan')} world={world} companion={world.id === 'earth' ? () => openQuasi() : undefined} phases={openLab} open={startFlight}
      compare={currentMoon?undefined:enterVisit} />
  );
  const currentMission = nav.level === 'mission'
    ? getMissionById(nav.missionId)
    : undefined;

  // Ticking clock for the mission progress HUD. Without this, the
  // "Day X of Y" counter is frozen at whatever day it was when the
  // user first entered mission view — because `currentMission` has
  // stable identity, so `useMemo([currentMission])` never recomputes.
  // Tick once per minute while in mission view (the day number only
  // changes once every 24h, so per-minute is plenty of precision).
  const [missionTick, setMissionTick] = useState(0);
  useEffect(() => {
    if (nav.level !== 'mission') return;
    const id = setInterval(() => setMissionTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, [nav.level]);

  // Mission progress (for HUD card). Recomputes every `missionTick`.
  const missionProgress = useMemo(() => {
    if (!currentMission) return null;
    const launch = Date.parse(currentMission.launchDate);
    const end = Date.parse(currentMission.endDate);
    const totalDays = Math.max(1, Math.round((end - launch) / 86_400_000));
    const elapsedDays = Math.max(0, Math.min(totalDays, Math.floor((Date.now() - launch) / 86_400_000) + 1));
    const isComplete = Date.now() > end;
    return { totalDays, elapsedDays, isComplete };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- missionTick is intentional to force recompute
  }, [currentMission, missionTick]);

  const host=useMemo(()=>expedition?{start:expedition,skyWindow:shadow.surface,openFlight,cryobot:()=>openOcean('europa','cryobot'),mapOpen:!!dragonfly.view,dragonfly:dragonfly.choose,news:news.open,followNews:news.follow,exit:backFromFlight,publish:setFlight,
    micNotice:voice.micError?(voice.micError==='not-allowed'?'Microphone permission denied. You can still type commands.':'Stella could not connect. You can still type commands.'):undefined,
    dismissNotice:voice.clearMicError,
    stella:voice.agentId && (voice.status!=='off'||stella.available)?voice.toggle:undefined,talking:voice.status!=='off'}:undefined,
    [expedition,shadow.surface,openFlight,openOcean,dragonfly.view,dragonfly.choose,news.open,news.follow,backFromFlight,voice.micError,voice.clearMicError,voice.agentId,stella.available,voice.toggle,voice.status]);
  const skyIdle = useSkyIdle(mode === 'sky' && !expedition && !toolbarOpen && lab === null);
  const overview = canExplore && nav.level === 'system' && !expedition && !(mode === 'orrery' && showRubin);
  const skyDock = mode === 'sky';
  const dock = overview || !!worldDock || skyDock;
  const skyControls = skyDock ? {
    idle: skyIdle, tracking: deviceOrientation.active,
    finder: {meteor:replay?.night,meteors,lift:currentLift,liftAction,album: moments.album, shadow,onDusk: jumpToDusk, selected: skyTarget, onLaunch: launchFromSky, planets, onFind: findInSky,
      onLab: canOpenLab ? openLab : undefined},
    compass: <>
          {deviceOrientation.supported && (
            <button
              className={`app__device-orient-btn${deviceOrientation.active ? ' app__device-orient-btn--active' : ''}`}
              onClick={deviceOrientation.active ? deviceOrientation.stop : deviceOrientation.start}
              type="button"
              aria-pressed={deviceOrientation.active}
              title={deviceOrientation.active ? 'Disable compass tracking' : 'Point phone at sky'}
              aria-label={deviceOrientation.active ? 'Disable compass tracking' : 'Point phone at sky'}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill={deviceOrientation.active ? 'currentColor' : 'none'} />
              </svg>
              <span>{deviceOrientation.active ? deviceOrientation.heading === null ? 'Finding north…' : 'Tracking' : 'Compass'}</span>
            </button>
          )}
          {deviceOrientation.unavailable && !deviceOrientation.denied && (
            <div className="app__device-orient-denied" role="status">No compass reading. Drag to look around.</div>
          )}
          {deviceOrientation.denied && (
            <div className="app__device-orient-denied">
              Compass access denied. Enable in browser settings.
            </div>
          )}
    </>,
  } : undefined;
  const heldWorld = useRef<string | null>(null);
  const holdScope = dock && !skyDock && !cinemaMode && !wideOrbit && !factsOpen && !news.reader && !news.atlas &&
    !dragonfly.view && !opal.dialog && tour.phase === 'idle' ? mode + ':' + (world?.id ?? 'system') : undefined;
  useEffect(() => {
    const id = heldWorld.current;
    heldWorld.current = null;
    const dialog = sceneChoices.current;
    if (id && holdScope && world?.id === id && dialog && !document.querySelector('dialog[open]')) {
      dialog.showModal();
      dialog.focus();
    }
  }, [holdScope, world?.id]);
  function inquireWorld(id: string, open: boolean) {
    const choices = nearby[id];
    if (!choices || !holdScope || document.querySelector('dialog[open]')) return;
    const name = (getMoonById(id) ?? getPlanetById(id))?.name;
    const list = choices.map(choice => titles[choice]).join(', ');
    if (!open) return 'At ' + name + ' the scenes are ' + list +
      '. Stay here. Offer “show me the scenes there” or hold the world until pictures appear and release.';
    inspectWorld(id);
    return 'Opening ' + name + ' scenes. Scene previews in order: ' + list +
      '. Offer “preview the first one”. Wait for the visitor to choose. No other navigation needed.';
  }
  function inspectWorld(id: string) {
    if (openSelected(id)) return;
    setToolbarOpen(false);
    heldWorld.current = id;
    const moon = getMoonById(id);
    if (moon) goToMoon(moon.parentPlanetId, id);
    else goToPlanet(id);
  }
  const scenes = canExplore ? (
    <ScenePicker pale={()=>openBlueDot()} resuming={journey.active?journey.id:undefined} journey={journey.available ? id=>journey.act(journey.active && journey.id===id?'resume':starts[id]) : undefined} dialog={gallery} choice={galleryChoice} show={openGallery}
      start={startFlight}
      earthNight={() => {
        setToolbarOpen(false);
        goToPlanet('earth','night');
      }}
      rings={()=>{
        setToolbarOpen(false);
        setFactsFor(null);
        goToPlanet('saturn');
        openIce();
      }}
      cutaway={()=>openFlight('inside-io')}
      voyager={()=>{setToolbarOpen(false);news.openVoyager()}}
      bennu={() => {
        setToolbarOpen(false);
        news.openBennu();
      }}
      image={id => {
        setToolbarOpen(false);
        news.openImage(id);
      }}
      tour={overview && voice.status === 'off' ? startTour : undefined}
      phases={openLab}
      phaseLink={() => '/' + moonHash(phaseTime())}
      news={() => {
        setToolbarOpen(false);
        void news.open();
      }}
    />
  ) : (
    canOpenLab && (
      <button
        className="app__toolbar-btn"
        type="button"
        aria-label="Open Moon phases"
        title="Moon phases"
        onClick={openLab}
      >
        <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" />
          <path d="M10 2a8 8 0 0 1 0 16q8 -8 0 -16" fill="#ffd18a" />
        </svg>
      </button>
    )
  );
  const prepareJupiter = journey.prepareJupiter || (journey.canPrepare && journey.available &&
    interior instanceof Dive && interior.body === 'europa' && (interior.notes || voice.status !== 'off'));
  const narration = useJourneyNarration(journey, voice.status !== 'off' || tourRunning);
  const journeyBar=journey.active && journey.available && !journey.arriving && <JourneyBar key={journey.id+journey.index} journey={journey} narration={narration}/>;
  const stellaButton = voice.agentId && (
    <button
      className={`app__toolbar-btn${voice.status !== 'off' ? ' app__toolbar-btn--voice-on' : ''}${stellaBeckon === 'button' ? ' app__toolbar-btn--beckon' : ''}`}
      data-stella-entry
      onClick={() => {
        // Out of credit or switched off: explain instead of opening the mic.
        if (!stella.available && voice.status === 'off') setStellaRestingNotice(true);
        else voice.toggle();
        setToolbarOpen(false);
      }}
      type="button"
      aria-label={
        !stella.available && voice.status === 'off'
          ? 'Stella is resting right now'
          : voice.status === 'off'
            ? 'Talk to Stella'
            : 'Stop Stella'
      }
      title={
        !stella.available && voice.status === 'off'
          ? 'Stella is resting right now'
          : voice.status === 'off'
            ? 'Talk to Stella'
            : 'Stop Stella'
      }
      data-resting={!stella.available || undefined}
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill={voice.status !== 'off' ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M12 1C12 1 14 8 16 10C18 12 23 12 23 12C23 12 18 12 16 14C14 16 12 23 12 23C12 23 10 16 8 14C6 12 1 12 1 12C1 12 6 12 8 10C10 8 12 1 12 1Z" />
      </svg>
    </button>
  );
  return (
    <div data-sky-idle={skyIdle || undefined} data-overview={dock || undefined} data-world={worldDock ? world.id : undefined} data-visiting={!!visiting || undefined} data-moon-scene={lab !== null || undefined} className={`app${cinemaMode ? ' app--cinema' : ''}`} data-nav-level={nav.level}>
      {!ringVisit && !interior && !observation && journeyBar}
      {ringVisit && <EdgeDialog guide={journeyBar} view={ringVisit} back={closeIce} talking={voice.status!=='off'}
        voice={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/>}
      {interior && <StudyDialog showOceanLesson={journey.available ? journey.showOceanLesson : undefined} narrating={narration?.enabled} guide={journeyBar} dive={atEnceladus?()=>openOcean('enceladus'):undefined} model={interior} back={closeInterior} talking={voice.status!=='off'}
        voice={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/>}
      {sequence.visible && <PlanetSequence {...sequence.props}
        talk={voice.agentId && voice.status==='off' && stella.available ? voice.toggle : undefined}
        hangUp={voice.status!=='off' ? voice.toggle : undefined}/>}
      {opal.dialog && <JupiterPhoto {...opal.dialog} talking={voice.status!=='off'}
        voice={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined} />}
      {visibleMap && <DragonflyMap headsetRoom={headsetRoom} descending={dragonfly.descending} origin={dragonfly.origin} pending={visibleMap !== dragonfly.view} guide={journeyBar} plateImage={dragonfly.plateImage} coastMemory={dragonfly.coastMemory} key={mapPlate(visibleMap)} flyover={dragonfly.flyover} report={dragonfly.report} view={visibleMap} choose={dragonfly.choose} back={dragonfly.back} land={dragonfly.land}
        talking={voice.status!=='off'} voice={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}
        notice={voice.micError?'Stella could not connect.':undefined}/>}
      {news.atlas ? <AtlasDialog atlas={news.atlas} browse={news.browsePhoto} back={news.back} hangUp={voice.status==='off'?undefined:voice.toggle} /> :
        news.reader?.plumes ? <StudyDialog model={news.reader.plumes} back={news.back} fromStory
          talking={voice.status!=='off'} voice={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/> :
        news.reader?.dance ? <GaiaDialog view={news.reader.dance} back={news.back}
          talking={voice.status!=='off'} stella={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/> :
        news.reader?.sunsets ? <SunsetDialog view={news.reader.sunsets} back={news.back}
          talking={voice.status!=='off'} stella={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/> :
        news.reader?.flyby ? <FlybyDialog view={news.reader.flyby} back={news.back}
          talking={voice.status!=='off'} stella={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/> :
        news.reader?.voyager ? <VoyagerDialog guide={journeyBar} view={news.reader.voyager} back={news.back}
          talking={voice.status!=='off'} stella={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}/> :
        news.reader?.bennu ? <BennuDialog guide={journeyBar} view={news.reader.bennu} back={news.back}
          talking={voice.status!=='off'} stella={voice.agentId && (voice.status!=='off'||stella.available) ? voice.toggle : undefined}
          notice={voice.micError ? 'Stella could not connect.' : undefined}/> :
        news.reader && <NewsReader guide={journeyBar} news={news} talk={voice.agentId && stella.available ? voice.toggle : undefined} hangUp={voice.status==='off'?undefined:voice.toggle}  />}
      {!expedition && <>
      {!dock && !visiting && !quasiOpen && !cinemaMode && mode === 'artistic' && (
        <header className="app-header">
          <p className="app-subtitle">
            {nav.level === 'planet' ? 'Click any moon to explore' :
             nav.level === 'moon' ? `Exploring ${currentMoon?.name ?? 'moon'}` :
             nav.level === 'sun' ? 'Exploring the Sun' :
             'Click any planet to explore'}
          </p>
        </header>
      )}

      {/* Announce the ephemeris wait even when the opening Sun is visible. */}
      {!quasiOpen && !openingMoon && mode !== 'artistic' && !engineReady && (
        <div className="app__scene-loading" role="status"
          data-home={mode === 'orrery' && nav.level === 'system' ? '' : undefined}>
          <span className="app__scene-loading-spinner" aria-hidden="true" />
          Calculating planet positions…
        </div>
      )}

      {lab !== null && (moon ? (
        <moon.Controls onGround={setMoonGround} onStopVoice={voice.status === 'off' ? undefined : voice.toggle} frameRef={moonFrame} key={lab} initialTime={lab} onClose={closeLab} onSky={seeMoon} />
      ) : (
        <MoonPending failed={lunar === 'failed'} back={closeLab} />
      ))}
      {visiting && currentPlanet && !cinemaMode && lab === null &&
        <VisitControls planet={currentPlanet} planets={planets} visit={visiting} change={setVisit}
          select={id => {
            setVisit(planetVisit(id,{...visiting,moonId:undefined,view:visiting.view==='surface'?'orbit':visiting.view}));
            goToPlanet(id);
          }} onLab={canOpenLab && currentPlanet.id === 'earth' ? openLab : undefined} />}
      </>}
      <WorldPeek scope={holdScope} open={inspectWorld}>
      <SolarSystemScene
        draft={draft && {value:draft, change:setDraft}}
        mapOpen={!!dragonfly.view}
        enteringEuropa={expedition === 'europa'}
        prepareJupiter={prepareJupiter || !!holdingOcean}
        entryScene={expedition === 'kraken' || expedition === 'titan' ? expedition :
          expedition === 'link' ? pilotBackdrop : flightEntry(expedition, journeyParams.get('rise'))}
        meeting={meetings.pair}
        meetingPlot={meetings.plot}
        stormGuide={storm}
        interior={news.reader?.plumes ?? (holdingOcean ? departingOcean : interior)}
        enteringRings={nearSaturn && (linkedRings.current || linkedPan.current)}
        ringVisit={ringVisit}
        orbitGuide={orbitGuide}
        key="universe"
        dance={news.reader?.dance}
        sunsets={news.reader?.sunsets}
        flyby={news.reader?.flyby}
        voyager={news.reader?.voyager}
        bennu={news.reader?.bennu}
        atlas={news.atlas}
        onWide={setWideOrbit}
        visit={leavingShore ? {planet:getPlanetById('saturn')!,settings:leavingShore,navigate:()=>{}} : flight && scenePlanet ? {planet:scenePlanet, settings:flight,navigate:()=>{}} : visiting && currentPlanet && !moon ? {
          planet: currentPlanet,
          settings: visiting,
          navigate: target => {
            if (target.kind === 'sun') return handleSunClick();
            if (target.kind === 'moon') {
              setVisit(current => current && {...current, view:'surface', moonId:target.id});
              return;
            }
            const same = target.id === currentPlanet.id;
            setVisit(current => current && {...current, view:'sky', moonId:same ? current.moonId : undefined});
            if (!same) goToPlanet(target.id);
          },
        } : undefined}
        moonGround={moonGround}
        moonFrame={moon ? { state: moonFrame, camera: <moon.Camera frame={moonFrame} /> } : undefined}
        quasiMoon={quasiOpen ? quasiPlayback : null}
        tides={tides.state}
        planets={planets}
        moonsByPlanet={moonsByPlanet}
        missions={missions}
        nav={flight && scenePlanet ? flight.pilot.place.level==='system'?{level:'system'}:{level:'planet',planetId:scenePlanet.id}:nav}
        onPlanetClick={id => { if (mode === 'sky') return selectSkyTarget(id); if (!openSelected(id)) handlePlanetClick(id); }}
        onMoonClick={visiting && lab === null
          ? (_, moonId) => setVisit(current => current && {...current, view:'surface', moonId})
          : mode === 'sky' ? (_, id) => selectSkyTarget(id) : (parent, id) => {
              if (!openSelected(id)) handleSceneMoonClick(parent, id);
            }}
        onSunClick={mode === 'sky' ? () => selectSkyTarget('sun') : handleSunClick}
        showLabels={!holdingOcean && !currentLift && !(skyDock && cinemaMode) && !skyIdle && !flight && showLabels && !wideOrbit && !(visiting && cinemaMode)}
        showBelts={showBelts}
        showConstellations={!currentLift && showConstellations}
        deviceOrientation={deviceOrientation.active}
        deviceHeadingRef={deviceOrientation.headingRef}
        devicePitchRef={deviceOrientation.pitchRef}
        framedPlanet={journey.active && journey.id==='long-way-home'?framedPlanet:undefined}
        earthPicker={worldDock && world.id === 'earth' && !wideOrbit && !cinemaMode ? {
          site: earthSite,
          locate: locating,
          select: (site, x, y) => { if (homeEarth || showWorldScenes()) mark({view: nav, site, x, y, locate:homeEarth}); },
        } : undefined}
        meteorNight={replay?.night}
        skyLift={currentLift}
        skyTarget={skyTarget}
        skyLook={skyLook}
        recorder={moments.camera} recordLabels={showLabels}
        skyTrip={(nav.level === 'planet' && skyTarget === nav.planetId) || (nav.level === 'moon' && nav.moonId === skyTarget) ? trip : undefined}
        orreryMission={orreryMissionActive ? getMissionById('artemis-2') : undefined}
        cinematicShot={tour.phase === 'idle' ? null : tourShot}
        rubin={showRubin ? { asteroids: rubinAsteroids, selectedId: rubinSelectedId, view: rubinView, onSelect: selectRubinFromScene } : null}
      />

      </WorldPeek>
      {prepareJupiter && !host && <Suspense fallback={null}><PilotScene host={null}/></Suspense>}
      {host?<Suspense fallback={<FlightRecovery back={host.exit} />}><PilotScene key={host.start+journeyEntry} host={host}/></Suspense>:<>
      {quasiOpen && nav.level === 'system' && <Suspense fallback={<div className="app__scene-loading" role="status">Finding Earth’s companion…</div>}>
        <QuasiMoonPanel {...quasiPlayback} onView={setQuasiView} onClose={closeQuasi} onPlay={() => setQuasiPlaying(value => !value)} />
      </Suspense>}
      {!worldDock && !wideOrbit && !visiting && !quasiOpen && hideDetails && !cinemaMode && !tides.state && !orreryMissionActive && mode !== 'sky' && nav.level === 'planet' && nav.planetId === 'earth' && <>
        {!worldScenes && canOpenLab && <button type="button" className="earth-companion earth-companion--compact" style={{bottom: 262}} onClick={openLab}>Why does the Moon change shape?</button>}
        <button type="button" data-earth-companion className="earth-companion earth-companion--compact" onClick={() => openQuasi()}>Earth has company…</button>
      </>}
      {mode === 'orrery' && showRubin && !cinemaMode && nav.level === 'system' && (
        <RubinPanel
          asteroids={rubinAsteroids}
          selectedId={rubinSelectedId}
          view={rubinView}
          onSelect={(id) => selectRubin(id, 'list')}
          onViewChange={setRubinView}
          onClose={() => { setShowRubin(false); trackRubinToggle(false, 'list'); selectRubin(null); }}
          onTour={tour.phase === 'idle' ? startTour : undefined}
        />
      )}

      <div className={`app__toolbar${toolbarOpen ? ' app__toolbar--open' : ''}`}>
        {dock ? <OverviewDock key={mode + (world?.id ?? '')} sky={skyControls} scenes={skyDock ? null : worldScenes || scenes} stella={stellaButton}
          meetings={atJupiter && mode === 'orrery' ? meetings : undefined}
          world={worldDock ? world.name : undefined}
          onBack={nav.level === 'moon' ? handleBack : handleClose}
          onFacts={() => { setToolbarOpen(false); setFactsFor(nav); }}
          more={toolbarOpen} setMore={setToolbarOpen} cinema={cinemaMode} setCinema={setCinemaMode}/> :
        <button
          className={`app__toolbar-toggle${stellaBeckon === 'menu' ? ' app__toolbar-toggle--beckon' : ''}`}
          onClick={() => setToolbarOpen(v => !v)}
          type="button"
          aria-label={toolbarOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={toolbarOpen}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {toolbarOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="4" y1="8" x2="20" y2="8" />
                <line x1="4" y1="14" x2="20" y2="14" />
              </>
            )}
          </svg>
        </button>}
        <div className="app__toolbar-items">
          <GraphicsSettings />
          {!skyDock && !overview && (!worldDock || worldScenes) && scenes}
          {mode !== 'sky' && (
            <button className={`app__toolbar-btn${showBelts ? ' app__toolbar-btn--active' : ''}`}
              type="button" aria-label={showBelts ? 'Hide asteroid and Kuiper belts' : 'Show asteroid and Kuiper belts'}
              title="Asteroid and Kuiper belts — enlarged markers" aria-pressed={showBelts}
              onClick={() => { setShowBelts(v => !v); setToolbarOpen(false); }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <ellipse cx="12" cy="12" rx="10" ry="6" strokeDasharray="1 2.5" transform="rotate(-25 12 12)" />
                <ellipse cx="12" cy="12" rx="6" ry="3.5" strokeDasharray="1 2" transform="rotate(-25 12 12)" />
                <circle cx="12" cy="12" r="1.5" fill="currentColor" />
              </svg>
            </button>
          )}
          {mode !== 'artistic' && (
            <button
              className="app__toolbar-btn"
              type="button"
              aria-label="Constellation lines"
              aria-pressed={showConstellations}
              title="Toggle Western constellation figures — imagined patterns connecting stars"
              onClick={() => { setShowConstellations(value => !value); setToolbarOpen(false); }}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="m5 5 6 5 8-6-3 15-5-9-6 8" opacity={showConstellations ? 1 : 0.4} />
                <g fill="currentColor" stroke="none">
                  <circle cx="5" cy="5" r="1.7" />
                  <circle cx="11" cy="10" r="1.7" />
                  <circle cx="19" cy="4" r="1.7" />
                  <circle cx="16" cy="19" r="1.7" />
                  <circle cx="5" cy="18" r="1.7" />
                </g>
              </svg>
            </button>
          )}
          {mode === 'orrery' && (
            <button
              className="app__toolbar-btn"
              type="button"
              aria-label="Rubin Observatory finds"
              aria-pressed={showRubin}
              title="Asteroids and far-off worlds seen by the Rubin Observatory"
              onClick={() => { if (showRubin) selectRubin(null); setShowRubin(!showRubin); trackRubinToggle(!showRubin, 'toolbar'); setToolbarOpen(false); }}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <ellipse cx="12" cy="12" rx="9.5" ry="4.5" transform="rotate(-20 12 12)" opacity={showRubin ? 1 : 0.4} />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
                <circle cx="20" cy="8.6" r="1.6" fill="currentColor" stroke="none" />
                <circle cx="5" cy="16" r="1.1" fill="currentColor" stroke="none" />
              </svg>
            </button>
          )}
          {!dock && stellaButton}
          <button
            className="app__toolbar-btn"
            onClick={() => { setShowLabels(v => !v); setToolbarOpen(false); }}
            type="button"
            aria-label={showLabels ? 'Hide labels' : 'Show labels'}
            title={showLabels ? 'Hide labels' : 'Show labels'}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16z" />
            </svg>
          </button>
          {(mode === 'artistic' || mode === 'orrery') && !orreryMissionActive && nav.level !== 'mission' && (
            <button className={`app__toolbar-btn${tides.state ? ' app__toolbar-btn--active' : ''}`} type="button"
              data-tides-entry aria-label="Earth tides" title="Earth tides" aria-pressed={!!tides.state}
              onClick={() => {
                if (tides.state) closeTides();
                else { goToPlanet('earth'); tides.open(); }
                setToolbarOpen(false);
              }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d="M3 14c3-4 5 4 9 0s6 4 9 0M3 19c3-4 5 4 9 0s6 4 9 0" />
                <path d="M15 3a4 4 0 1 0 5 5 4 4 0 0 1-5-5Z" />
              </svg>
            </button>
          )}
          {(mode === 'artistic' || mode === 'orrery') && (
            <button
              className={`app__toolbar-btn${(nav.level === 'mission' || orreryMissionActive) ? ' app__toolbar-btn--mission-on' : ''}`}
              onClick={() => {
                closeTides(false);
                if (mode === 'orrery') {
                  handleOrreryMissionToggle();
                } else {
                  handleMissionToggle();
                }
                setToolbarOpen(false);
              }}
              type="button"
              aria-label={
                orreryMissionActive ? 'Exit Artemis II replay' :
                nav.level === 'mission' ? 'Exit mission tracker' :
                mode === 'orrery' ? 'Replay Artemis II mission' :
                'Track Artemis II mission'
              }
              title={
                orreryMissionActive ? 'Exit Artemis II replay' :
                nav.level === 'mission' ? 'Exit mission tracker' :
                mode === 'orrery' ? 'Replay Artemis II mission' :
                'Track Artemis II mission'
              }
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
                <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
              </svg>
            </button>
          )}
          <button
            className={`app__toolbar-btn${cinemaMode ? ' app__toolbar-btn--active' : ''}`}
            onClick={() => { setCinemaMode(v => !v); setToolbarOpen(false); }}
            type="button"
            aria-label={cinemaMode ? 'Exit cinema mode' : 'Cinema mode'}
            title={cinemaMode ? 'Exit cinema mode' : 'Cinema mode'}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {cinemaMode ? (
                <>
                  <polyline points="4 14 10 14 10 20" />
                  <polyline points="20 10 14 10 14 4" />
                  <line x1="14" y1="10" x2="21" y2="3" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </>
              ) : (
                <>
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      <StellaCallout
        available={!!voice.agentId && stella.available}
        suppressed={overview || nav.level === 'planet' || nav.level === 'moon' || wideOrbit || !!visiting || lab !== null || mode === 'sky' || quasiOpen || cinemaMode || voice.status !== 'off' || tour.phase !== 'idle'}
        toolbarOpen={toolbarOpen}
        onVisibleChange={setStellaBeckon}
        onTour={startTour}
      />

      <StellaTour
        phase={tour.phase}
        step={tour.step}
        stepIndex={tour.stepIndex}
        total={tour.total}
        canTalk={!!voice.agentId && stella.available}
        onStart={startTour}
        onPause={tour.pause}
        onResume={tour.resume}
        onBack={tour.back}
        onNext={tour.next}
        onStop={tour.stop}
        onTalk={() => {
          tour.talk();
          if (voice.status === 'off') voice.toggle();
        }}
      />

      {(voice.micError || stellaRestingNotice) && (
        <button
          className="app__voice-error"
          onClick={() => { voice.clearMicError(); setStellaRestingNotice(false); }}
          type="button"
          aria-label="Dismiss message"
        >
          {stellaRestingNotice || voice.micError === 'unavailable' ? 'Stella is resting right now. Try again later. You can keep exploring!' :
           voice.micError === 'timeout' ? 'Microphone not responding. Try quitting audio apps, then restart your browser.' :
           voice.micError === 'not-allowed' ? 'Microphone access denied. Please allow mic access in browser settings.' :
           voice.micError === 'no-input' ? 'No audio input detected. Check your mic in System Settings.' :
           "Couldn't access your microphone. Check that one is connected."}
        </button>
      )}

      {headsetRoom && !cinemaMode && !quasiOpen && nav.level === 'system' && (
        <a className="app__room-link" href="/ar" aria-label="Open headset view" title="Open headset view">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M4 6h16q2 0 2 3v7q0 2-2 2h-4l-3-3h-2l-3 3H4q-2 0-2-2V9q0-3 2-3Z"/>
            <circle cx="7" cy="11.5" r="2"/><circle cx="17" cy="11.5" r="2"/>
          </svg>
        </a>
      )}

      {!cinemaMode && (
        <a
          className="app__credits-link"
          href="https://github.com/amarcher/solar-system#credits"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Credits and attribution"
          title="Credits and attribution"
        >
          Credits
        </a>
      )}

      {!worldDock && !visiting && nav.level !== 'system' && (hideDetails || nav.level === 'mission' || !!tides.state) && (
        <div className="app__cinema-nav">
          <button
            className="app__cinema-nav-btn"
            onClick={nav.level === 'moon' ? handleBack : handleClose}
            type="button"
            aria-label="Go back"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            {nav.level === 'moon' && currentMoon
              ? currentMoon.name
              : nav.level === 'planet' && currentPlanet
                ? currentPlanet.name
                : nav.level === 'sun'
                  ? 'Sun'
                  : nav.level === 'mission' && currentMission
                    ? currentMission.name
                    : 'Back'}
          </button>
        </div>
      )}

      {hideDetails && !toolbarOpen && nav.level === 'moon' && currentMoon && (
        <MoonTextureInfo moon={currentMoon} compact />
      )}

      {nav.level === 'mission' && currentMission && missionProgress && !missionHudDismissed && (
        <aside className="app__mission-hud" aria-label={`${currentMission.name} mission tracker`}>
          <div className="app__mission-hud-header">
            <span className="app__mission-hud-agency">NASA · LIVE</span>
            <button
              className="app__mission-hud-close"
              onClick={() => setMissionHudDismissed(true)}
              type="button"
              aria-label="Hide mission details"
            >
              ×
            </button>
          </div>
          <h2 className="app__mission-hud-title">{currentMission.name}</h2>
          <p className="app__mission-hud-progress">
            {missionProgress.isComplete
              ? `Mission complete · replaying ${missionProgress.totalDays}-day flight`
              : `Day ${missionProgress.elapsedDays} of ${missionProgress.totalDays}`}
          </p>
          <p className="app__mission-hud-summary">{currentMission.summary}</p>
          <p className="app__mission-hud-fact">
            <span className="app__mission-hud-fact-label">Did you know?</span>{' '}
            {currentMission.funFacts[0]}
          </p>
        </aside>
      )}

      {!hideDetails && nav.level === 'sun' && (
        <SunDetail
          onClose={handleClose}
          onLayerChange={(layerIndex) => {
            setSunLayerOverride(null);
            voice.notifyLayerChange(layerIndex);
          }}
          activeLayerOverride={sunLayerOverride}
        />
      )}

      {!tides.state && !hideDetails && nav.level === 'planet' && currentPlanet && (
        <PlanetDetail
          planet={currentPlanet}
          onDiscoverCompanion={!quasiOpen && currentPlanet.id === 'earth' && mode !== 'sky' && !orreryMissionActive ? () => openQuasi() : undefined}
          onClose={() => setFactsFor(null)}
          onMoonClick={handleMoonClick}
        />
      )}

      {!hideDetails && nav.level === 'moon' && currentPlanet && currentMoon && (
        <MoonDetail
          moon={currentMoon}
          onClose={() => setFactsFor(null)}
        />
      )}

      {!dock && !quasiOpen && mode !== 'artistic' && (
        <TimeControls
          missionActive={orreryMissionActive}
          onReplayMission={startOrreryMission}
        />
      )}
      {mode === 'sky' && (
        <>
          {!cinemaMode && moonJump && moonJump.site === observer && rate === 0 && displayTime.getTime() === moonJump.time && (
            <div className="moon-jump">
              <button aria-label="Dismiss Moon suggestion" onClick={() => setMoonJump(null)}>×</button>
              The Moon is below the horizon here.
              {moonJump.next && <button onClick={() => seeMoon(moonJump.next!.getTime())}>
                Jump to 10° above the horizon · {moonJump.next.toLocaleString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} UTC
              </button>}
            </div>
          )}
        </>
      )}
      {!dock && !(visiting && cinemaMode) && <ModeToggle />}

      </>}
      <Analytics />
      <SpeedInsights />
    </div>
  );
}

// Keep the arrival landscape and the same WebGL canvas alive through a
// stalled transfer. Only interrupt the visitor if the wait becomes noticeable.
function FlightRecovery({ back, failed = false }: { back: () => void; failed?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (failed) dialog.showModal();
    const timer = failed ? undefined : window.setTimeout(() => dialog.showModal(), 5000);
    return () => {
      clearTimeout(timer);
      dialog.close();
    };
  }, [failed]);
  return (
    <dialog ref={ref} className="app__flight-recovery" aria-label={failed ? "Flight unavailable" : "Loading flight"}
      onCancel={event => { event.preventDefault(); back(); }}>
      <button type="button" onClick={back} aria-label="Back" title="Back">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      {failed ? <span role="alert">Flight unavailable</span> : <span role="status">Loading flight…</span>}
      <button type="button" onClick={() => location.reload()} aria-label="Reload flight" title="Reload flight">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6" />
        </svg>
      </button>
    </dialog>
  );
}

function FlightUnavailable({ host }: { host: Host }) {
  return <FlightRecovery failed back={host.exit} />;
}

// A speculative import behind Saturn must stay silent. Retry a failed module
// fetch on real entry. A failed stylesheet needs a fresh document because
// Vite remembers the failed preload and skips it on a second import.
const loadPilot = () => import('./features/pilot/PilotScene');
const PilotScene = memo(lazy(async () => {
  const Flight = await loadPilot().then(module => module.default, (error: unknown) =>
    error instanceof TypeError
      ? lazy(() => loadPilot().catch(() => ({ default: FlightUnavailable })))
      : FlightUnavailable);
  return { default: ({ host }: { host: Host | null }) => host ? <Flight host={host} /> : null };
}));
function readExpedition(): Expedition | 'orbit' | null {
  const scene = new URLSearchParams(location.search).get('scene');
  if(scene==='orbit' && orbitAt(location.pathname))return 'orbit';
  return isExpedition(scene) ? scene : null;
}
const prototype = new URLSearchParams(location.search).get('pilot')==='1';
// Continue the HTML backdrop until Titan draws, without replacing the
// pilot link's saved camera, lens or flight with a preset expedition.
const arrival = document.getElementById('root')?.dataset.titanEntry;
const pilotBackdrop = arrival === 'kraken' || arrival === 'titan' ? arrival : undefined;
function AppWithProviders() {
  const [lab, setLabTime] = useState(() => readMoonScene(location.hash));
  useEffect(() => {
    const sync = () => setLabTime(readMoonScene(location.hash));
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  function setLab(time: number | null) {
    const url = new URL(location.href);
    url.hash = time === null ? '' : moonHash(time);
    if (time !== null && lab === null) {
      history.pushState({...history.state, fromMoonPicker: true}, '', url);
    } else {
      const state = {...history.state};
      if (time === null) delete state.fromMoonPicker;
      history.replaceState(state, '', url);
    }
    setLabTime(time);
  }
  return (
    <GraphicsQualityProvider>
      <AstronomyProvider initialExplore={prototype} suspended={!prototype && lab !== null}>
        <JournalProvider><App lab={lab} setLab={setLab} /></JournalProvider>
      </AstronomyProvider>
    </GraphicsQualityProvider>
  );
}

export default AppWithProviders;
