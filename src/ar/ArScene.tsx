import { ringPhoto, ringPhotoLabel } from '../features/pilot/ringPhoto';
import { selfie, selfieCommand } from '../features/curiosity/selfie';
import { angleHint, orbitAngleRequest, frameOrbits } from './resonanceAngle';
import { earthset, earthsetSpots } from '../data/earthset';
import { haumea, layers } from '../data/haumea';
import { odyssey, odysseyCommand } from '../features/curiosity/odyssey';
import { tideArrival, tideNormal, tideSiteRequest, type TideSite } from '../features/pilot/tideSites';
import type { PortraitDial } from '../features/pilot/portraitDial';
import { callistoBrief, callistoRequest } from '../features/pilot/callistoLap';
import { LightPanel } from './LightPanel';
import { auroraRequest, useAuroraStudy, goldGuide } from '../features/pilot/auroraStudy';
import { DiameterDisplay, moonRuler } from '../voice/diameterPair';
import { DiameterView } from '../components/scene/DiameterView';
import { stageRoomMap } from '../utils/roomTexture';
import { initialPose, SETTLE_FRAMES } from './initialPose';
import { flightClock } from './flightClock';
import { useFramePace } from './useFramePace';
import {restoreStudy} from '../features/interior/studyLink';
import {BlueDot,dotRequest,title as dotTitle} from '../features/dot/model';
import {DotModel} from '../features/dot/BlueDot';
import {Passage as Encounter,passageRequest,title as encounterTitle} from '../features/neptune/passage';
import {JovianApproach,approachTitle,approachNote} from './jovianApproach';
import {JovianTable} from './JovianTable';
import {doubleRequest,readDouble,shadowIntro} from '../astronomy/doubleEclipse';
import {meetingRequest,readMeeting,type Pair as MeetingPair} from '../astronomy/jovianMeetings';
import {EncounterModel} from '../features/neptune/Encounter';
import { siteSunsetRequest, Sunsets, sunsetTitle } from '../features/sunsets/model';
import { StarDance, gaiaNotes, modes as gaiaModes } from '../features/gaia/model';
import { GaiaLayer } from '../features/gaia/GaiaLayer';
import { SunsetLayer } from '../features/sunsets/SunsetLayer';
import {Seasons,seasonEntry,seasonWorld} from '../features/seasons/model';
import {SeasonModel} from '../features/seasons/Seasons';
import {EarthSiteContext} from '../components/scene/earthSiteContext';
import {Observatory,siteFromNormal,ceilingRequest,nightRequest,fromSky,skyReturn,title as skyTitle} from './observatory';
import {EarthSky} from './EarthSky';
import {Descent,title as venusTitle,requestDescent,greenhouse,readout,balloonNote} from '../features/venus/descent';
import {Venus} from '../features/venus/Venus';
import {isShadowStop,type ShadowStop} from '../journey/shadow';
import {LunarShadow,lunarRequest} from './lunarShadow';
import {LunarShadowModel} from './LunarShadowModel';
import {shackletonTitle,shackletonStory,shackletonCredit,polarTitle,polarStory,polarCredit} from '../features/mercury/polar';
import {Dawn,requestShackleton,title as sunriseTitle,requestIce,requestDawn,explanation as sunriseExplanation} from '../features/mercury/dawn';
import {Sunrise} from '../features/mercury/Sunrise';
import { oceanQuestion } from '../journey/europaOcean';
import { useOceanSound } from '../features/ocean/oceanSound';
import type { OceanStop } from '../features/ocean/link';
import {Dive,credit,diveRequest,probeNote,probeRequest,type Sea} from '../features/ocean/dive';
import {Ocean} from '../features/ocean/Ocean';
import {Enceladus} from '../features/plumes/Enceladus';
import { linkedExposure, photoAction, plates, returnAction, type Exposure } from '../features/plumes/photos';
import {Plumes,plumeRequest,title as plumeTitle} from '../features/plumes/model';
import {nameOf,story,linkedTrace,compareLabel,auroraNote,type Trace,type Satellite} from '../features/interior/footprint';
import {namedSection,enterSection,JupiterSection,insideTitle,illustrated,sections,names,type Layer} from '../features/interior/jupiter';
import {JupiterModel} from '../features/interior/JupiterModel';
import { pairLabel as moonPairLabel } from '../astronomy/moonPair';
import {waveLabel,waveReturn,panPhotoLabel,panReturn,ringPhotos,daphnisRequest,plateReading} from '../features/rings/pan';
import {isRingStop,ringScene,visitRing,ringDemo,type RingStop} from '../journey/rings';
import {showRain} from '../features/rings/rain';
import {breakupLabel,showBreakup} from '../features/rings/breakup';
import {scoutFlight} from '../features/dragonfly/scout';
import {useEnvironmentSound} from '../features/pilot/environmentSound';
import {rotorMix} from '../features/dragonfly/rotorSound';
import {useRotorDrive,rotorNote} from '../features/dragonfly/useRotorDrive';
import { CloudFlight, cloudNames, hasCloudFlight, type CloudAction } from './cloudFlight';
import { EntryIce } from '../features/pilot/entryIceContext';
import { useEntryIce } from '../features/pilot/useEntryIce';
import { useOceanPreparation } from '../features/ocean/useOceanPreparation';
import { CloudFlightView } from './CloudFlightView';
import { useWindGrid } from '../features/pilot/jovianWind';
import { RoomWindow, type Placement } from './RoomWindow';
import { adjacentWindow, defaultWindow, windowBrief, windowNames, type WindowWorld } from './worldWindows';
import { ShoreWindow } from '../features/pilot/aperture';
import { routes, type RouteId, type Stop } from '../journey/routes';
import { gallery as journeys, gallerySelection, menuBrief } from './journeyGallery';
import { meteorButton } from '../astronomy/meteors';
import { destinations } from '../journey/chapters';
import { starts } from '../journey/outerWorlds';
import {useJourney} from '../journey/useJourney';
import { demonstrateImpossible, impossibleScene, isImpossibleStop } from '../journey/impossible';
import { demonstrateFootprint, isFootprintStop } from '../journey/footprint';
import { homeWorld, isHomeStop } from '../journey/home';
import {useJourneyNarration} from '../journey/useJourneyNarration';
import {useDotNarration} from '../features/dot/useDotNarration';
import {journeyCard,probeStrip} from './textSprite';
import { RingIce } from '../features/rings/RingIce';
import { traceLabel, traceRequest, showPan } from '../features/rings/pan';
import { enterEdge, flyThroughRings, RingVisit } from '../features/rings/edge';
import { useSiteJournal, type Site } from './siteJournal';
import type { MoonDisplay } from '../features/pilot/viewpoint';
import { riseLink } from '../features/pilot/flightEntry';
import { moonPose, moonReturn, moonView } from './moonView';
import { MoonShadow, moonShadowRequest, shadowLabel, restoreLabel, shadowHint, stagedHint } from '../features/pilot/moonShadow';
import { SkyFrame } from '../features/pilot/skyFrame';
import { stretchLapRequest } from '../features/pilot/portraitGuide';
import { EclipseGuide } from '../features/pilot/EclipseGuide';
import { eclipsePoint } from '../features/pilot/europaEclipse';
import { europaObserver } from '../features/pilot/flight';
import { eclipseVisit } from './eclipseVisit';
import { SurfaceSun } from './EuropaEclipse';
import { MelasFlightView } from './MelasFlightView';
import { MelasFlight, suggestedCrossing, canyonRequest, type CanyonAction } from './melasFlight';
import { surveyPath } from '../features/dragonfly/surveyLink';
import { melasLink, melasPair } from './melasModel';
import { useJezero } from '../features/curiosity/jezero';
import { marsCommand } from '../features/curiosity/mars';
import { RoomOrion } from '../features/clipper/OrionWindow';
import { OrionFlyby, setTime as earthsetTime, riseTime } from '../features/clipper/orion';
import { RoomFlyby } from '../features/clipper/FlybyLayer';
import { Flyby, closest } from '../features/clipper/model';
import { Bennu } from '../features/bennu/model';
import { RoomBennu } from './RoomBennu';
import { craftContact } from '../features/dragonfly/contact';
import { titanReturn, type TitanView } from './titanView';
import type { jupiterLesson } from './jupiterLesson';
import { recordCenter } from '../features/pilot/recordPick';
import { rainAnswer, rainfall, weatherChange, wetSky, type Shower } from '../features/pilot/titanRain';
import { compareMist } from '../features/pilot/titanMist';
import { ringAnswer, RingPointer, traceBand, type RingContact } from '../components/scene/ringShadow';
import { coastHardware, craftReading, type CraftPart } from '../features/dragonfly/parts';
import { StormGuide } from '../features/pilot/stormGuide';
import { NewsPhoto } from './NewsPhoto';
import { coastView, onReliefMarker, reliefTime, seekCoast } from './cassini';
import { earthSlide, stormScale } from '../features/pilot/stormScale';
import { goldPair, clipperPair, opal, placePhoto, titanPhotoSite, adjacentPhoto, archive, landmark, nextHaumeaLayer, lokiPanel, detailSpan, panDetail, pointOut, photoView, type PhotoView } from './photoView';
import { horizonSite, siteGeometry } from '../features/pilot/landingSky';
import { OrbitPointers, orbitDuration, createOrbitGuide } from '../voice/orbitGuide';
import { moonLift } from './moonLift';
import { terrainMark, stepOnMoon, markedView, moonSite, moonSpot, saveMoonView, type MoonSpot } from './moonSite';
import { diskLabel, useJupiterDisk } from '../features/pilot/jupiterDisk';
import { GalileanSky, markedSkyQuestion, galilean, skyNames, type Companion } from '../features/pilot/galileanSky';
import { getMoonOrientation } from '../utils/planetPositions';
import { RoomDragonfly } from './RoomDragonfly';
import { craftGrip, roomDragonfly, type RoomCraft, type CraftStatus } from './rotorcraft';
import {Signal} from '../features/voyager/model';
import {VoyagerRig} from '../features/voyager/VoyagerLayer';
import {SignalClock} from './SignalClock';
import { Portrait } from '../features/pilot/TideLineup';
import { lineupMoons } from '../features/pilot/tideLayout';
import { grabCallisto, grabFocusedMoon, grabMoon, grabPortrait, grabMapMoon } from './moonGrab';
import { headsetControls, headsetRows } from './headsetControls';
import { ioTurn } from './ioTurn';
import { ioContact } from './ioContact';
import { apollo } from '../features/pilot/apollo';
import { auroraPhoto, auroraPhotoLabel } from '../features/pilot/auroraPhoto';
import { ioPhoto, plumePhoto, voyager } from '../features/pilot/ioPhotos';
import { requestedSite, portraitReading, ioSurfaceAnswer, ioNormal, measurement, type IoSite } from '../features/pilot/ioHeat';
import type { Points } from 'three';
import { titanReading, titanSurfaceAnswer } from '../features/pilot/titanReading';
import { lander, nearLander, duneHeight } from '../features/pilot/titan';
import { usePlumePaths } from '../features/pilot/usePlumePaths';
import { useLightning } from '../features/pilot/lightning';
import { useCloudSound } from '../features/pilot/cloudSound';
import { useTideSound, tideMusic, tideHint } from '../features/pilot/tideSound';
import { useTitanSound } from '../features/pilot/titanSound';
import { TitanGround, PrepareTitan } from '../features/pilot/TitanLandscape';
import { circleDragonfly, followScout, enterTitan, pointDune, stepToDune, stepToDragonfly, titanSpot, type Saved, advanceTitan, steerTitan, titanAnchor, type TitanAction, type TitanSite } from './titanSite';
import { transitSite } from './transitSite';
import { transitFrame } from './transitSunlight';
import { TransitGuide } from './TransitGuide';
import { TransitTarget } from './TransitTarget';
import { transitRadius, type Caster } from '../features/pilot/ioTransit';
import {sweepPicker} from '../features/pilot/sweepPick';
import { transitCue, transitStopRequest, transitRequest, transitShadows, transitButton, pairCue, type TransitStop } from '../features/pilot/ioTransit';
import {oneLapRequest, isNamedStop, isIoExtreme, pausedGeometry, ResonanceClock} from '../features/pilot/alignment';
import { forcingLabel, forcingBrief, forcingExplanation, forcingRequest, forcingReading, halfPower, powerReading } from '../features/pilot/ioForcing';
import {flexRequest,holdFlex} from '../features/pilot/flexMap';
import {flexHint,ioInteriorBrief,ioInteriorRequest} from '../features/pilot/ioInterior';
import { SurfaceTide } from './SurfaceTide';
import { SurfaceOrbitMap, TideMap } from './TideMap';
import { mapHint, mapRequest } from '../features/pilot/orbitInset';
import {liftPhase, resonant} from '../features/pilot/resonance';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { XROrigin, useXR, useXRStore } from '@react-three/xr';
import { linkedPath, note } from './launch';
import type { SceneStatus } from './sceneStatus';
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, NormalBlending, PlaneGeometry, Quaternion, Vector2, Vector3,
  Camera, Color, Group, Mesh, type MeshBasicMaterial, type PointsMaterial, type Texture, type WebGLRenderer,
} from 'three';
import { planets } from '../data/planets';
import { getMoonsByPlanet, moons } from '../data/moons';
import { sun } from '../data/sun';
import { forgetMoonPosition, getMoonPosition, getPlanetPosition } from '../utils/planetPositions';
import { moonVisualRadius } from '../utils/moonFraming';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { GraphicsQualityContext, type GraphicsQuality } from '../performance/useGraphicsQuality';
import { QUALITY_SETTINGS } from '../performance/qualityPolicy';
import { PlanetOrbit } from '../components/scene/PlanetOrbit';
import { SunMesh } from '../components/scene/Sun';
import { celestialVertex } from '../components/scene/celestialShaders';
import { Background } from '../sceneLayout/background';
import { LaunchHorizon } from './LaunchHorizon';
import { selkAnswer, selkRadar } from '../features/dragonfly/selk';
import { sunglintAnswer } from '../sceneLayout/sunglint';
import { climb, descend, skyTravelTime, skyAscent, ascentCommand, ascentDescription, stopProgress, type SkyAscent } from './skyAscent';
import { PrepareJupiter } from '../components/scene/PrepareJupiter';
import { FlightSky } from '../components/scene/CelestialLayers';
import {
  ARRIVAL_PLACEMENT, arrivalTurn, anchorInFront, arcAround, copyView, hazardsFor, type Hazard, createGrab, createView, dragView, flightView, focusScale, keepClear, measureGrab, originForView, rollAbout, roomReveal, scenePosition, sharedRoll,
  FOCUS_PLACEMENT, PREVIEW_FOCUS_PLACEMENT, PREVIEW_PLACEMENT, ROOM_PLACEMENT, SAFE_SPOT, UNITS_PER_METER, ROOM_RADIUS_BOOST,
} from './arPlacement';
import { SpaceHands } from './SpaceHands';
import type { OrbitMode } from './arVoice';
import { coastReady, photographic } from '../features/pilot/kraken';
import {tidePair,seekTide,reciprocalTide,tideStopRequest,tideRange,sourceRequest,nextSource,sourceLabel,fieldBrief,tideGuide,type TideSource} from '../features/pilot/tideSource';
import { accelerationAnswer, accelerationRequest, nextPullPair, pairLabel, followsPull, tidalRequest, pullExplanation, pullComparison, pullRequest, type PullPair } from '../features/pilot/pullGuide';
import { coverPath, sceneIdForPoster } from '../features/pilot/sceneClips';
import { titles, type Shortcut } from '../features/pilot/worldShortcuts';
import { animatePoster, useHeadsetPreview } from './sceneClips';
import { galleryCue } from '../voice/discovery';
import { nearbyTitles, galleryRequest } from '../features/pilot/nearby';
import { passageName, passageStops, type Passage } from '../features/pilot/flightControls';
import { useTexturePath } from '../utils/textures';
import { orion, orionPair } from '../features/atlas/mosaics';
import { romanOrion } from '../features/atlas/romanOrion';
import { chapterPoster, controlIcon, passagePoster, type ControlIcon } from './controlIcon';
import { LABEL_ASPECT, createFlightHint, createGlowTexture, createLabelTexture } from './textSprite';
import { FINGERTIP, POKE_JOINTS, TOUCH_HOVER_METERS, TOUCH_REACH_METERS, bodyInReach, isPoking } from './arTouch';
import type { ArControls, StellaState } from './useArStella';

/** Matches SUN_RADIUS in components/scene/Sun.tsx. */
const SUN_RADIUS = 2;
/** Text heights in real metres, kept the same however far the view is zoomed. */
const LABEL_METERS = 0.035;
const FOCUSED_LABEL_METERS = 0.07;
/** The row of buttons that floats below the view and follows the viewer round the room. */
const BAR = { distance: 0.9, drop: 0.6, buttonHeight: 0.074, spacing: 0.09 };
/** How far the viewer can turn, in radians, or stray, in metres, before the buttons come back in front of them. */
const BAR_SLACK = { angle: 0.7, distance: 0.45 };
/** The dot shown where a hand or controller is pointing, in real metres across. */
const CURSOR_METERS = 0.03;
/** The smallest tap area, in real metres across half its width. Mercury itself is half a centimetre. */
const TAP_RADIUS_METERS = 0.045;
/** Nearest and farthest distance drawn, in metres. Far planets seen from a small one are over 150 m away. */
const CLIP_RANGE_METERS = [0.05, 500];
/** The dark sky that hides the room while visiting a body, in metres. */
const SKY_RADIUS_METERS = 400;
/** A dusk, not a blackout: the room stays clearly visible behind the stars. */
const SKY_DARKNESS = 0.55;
const FLIGHT_SECONDS = 2.8;
/** How long the room takes to give way to full space, and to come back. */
const SPACE_FADE_SECONDS = 1.5;
/** How far a pinching hand must travel, in metres, before the pinch is a drag and not a tap. */
const DRAG_START_METERS = 0.025;
/** Or how far a wrist must turn, in radians, while both hands are pinching. */
const DRAG_START_TURN = 0.2;
const TIDE_HOLD_MS = 500;
const TIDE_HOLD_TURN = .12;

type Grip = {
  start: Vector3;
  now: Vector3;
  turnStart: Quaternion;
  turnNow: Quaternion;
  placed: boolean;
  diameter?: {id:string; right:Vector3; direction:Vector3; last:number; lastY:number; up:Vector3};
  tideHold?: { target: string; source: string; since: number };
};

function cancelTideHold(grip: Grip) {
  if (!grip.tideHold) return;
  grip.tideHold = undefined;
  // A tracking interruption must not turn a hold into a flight or
  // an empty-space release that opens the controls.
  takeTap();
  pressedButton(true);
}

/** Planets are seen close up after a flight, so the headset gets the sharper textures. */
const HEADSET_QUALITY: GraphicsQuality = {
  preference: 'detailed',
  tier: 'standard',
  settings: QUALITY_SETTINGS.standard,
  setPreference: () => {},
  reportFrameWindow: () => {},
};

interface Body {
  id: string;
  name: string;
  radius: number;
  /** For a moon, the planet it circles. */
  parentId?: string;
}

const BODIES: Body[] = [
  { id: 'sun', name: sun.name, radius: SUN_RADIUS },
  ...planets.map((planet) => ({ id: planet.id, name: planet.name, radius: planet.visualRadius })),
];
/** Moons appear, and can be visited, once the viewer has flown to their planet. */
const MOON_BODIES: Body[] = moons.map((moon) => ({
  id: moon.id, name: moon.name, radius: moonVisualRadius(moon.diameter, moon.id), parentId: moon.parentPlanetId,
}));
const transitMoons = getMoonsByPlanet('jupiter').filter(m => m.id === 'io' || m.id === 'europa');
const BODY_BY_ID = new Map([...BODIES, ...MOON_BODIES].map((body) => [body.id, body]));

const SUN_POSITION = new Vector3();
/** Where a body is now, in scene units. A moon not yet drawn stands in at its planet. */
const positionOf = (body: Body): Vector3 => {
  if (body.id === 'sun') return SUN_POSITION;
  if (body.parentId) return getMoonPosition(body.id) ?? getPlanetPosition(body.parentId) ?? SUN_POSITION;
  return getPlanetPosition(body.id) ?? SUN_POSITION;
};
const bodyPosition = (id: string) => { const body = BODY_BY_ID.get(id); return body ? positionOf(body) : SUN_POSITION; };
const ignoreRaycast = () => null;
const jupiterTilt = planets.find(p => p.id === 'jupiter')!.axialTilt;
const roomUp = new Vector3(0,1,0);
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Scene units per metre right now. Written once a frame by the scene, read by every panel. */
const live = { background: new Background(), arrival: 2, radiusBoost: ROOM_RADIUS_BOOST, scale: UNITS_PER_METER, up: new Vector3(0, 1, 0) };
const visibleRadius = (body: Body) =>
  (body.radius + (body.parentId || body.id === 'sun' ? 0 : live.radiusBoost)) * live.background.scale(body.id);


/** Where a hand or controller is pointing right now, in scene units. */
const aim = { hardware: false, point: new Vector3(), target: null as object | null };
const setAim = (point: Vector3, target: object) => { aim.hardware = false; aim.point.copy(point); aim.target = target; };
// A second ray can rest on a planet while the first points at a control.
// Keep the control dwell independent of the order of pointer-move events.
let aimedControl: object | null = null;
const clearAim = (target: object) => {
  if (aim.target === target) aim.target = null;
  if (aimedControl === target) aimedControl = null;
};
const pointAt = (target: object, inspect = false, control = false) => ({
  onPointerMove: (e: Parameters<typeof craftContact>[0]) => {
    if (control) aimedControl = target;
    setAim(e.point, target);
    aim.hardware = inspect && !!craftContact(e);
  },
  onPointerOut: () => clearAim(target),
});

/**
 * A pinch or trigger pull is a tap if the hand lets go without moving, and a
 * drag of the selected resonant moon or the whole scene if it moves first.
 */
type Tap = { id: string; shadow?: {pass:number; site:ReturnType<typeof transitSite>; caster:Caster}; cloudHit?: { flight: CloudFlight; visible: Promise<boolean> }; tideSite?: TideSite; tideMap?: Group; dial?: PortraitDial; diameter?: string; earthNormal?:Vector3; section?:Layer|'skin'|Satellite; seconds?: number; part?: CraftPart; record?: 'io' | 'europa'; band?: RingContact; detail?: PhotoView['detail']; site?: IoSite; spot?: MoonSpot };
const pinch = { pendingTap: null as Tap | null, onButton: false };
const holdTap = (id: Tap) => { pinch.pendingTap = id; };
const takeTap = () => { const id = pinch.pendingTap; pinch.pendingTap = null; return id; };
const pressedButton = (pressed: boolean) => { pinch.onButton = pressed; };

const UNIT_PLANE = new PlaneGeometry(1, 1);
const viewerPosition = new Vector3();
const viewerNow = new Vector3();
const drift = new Vector3();
const neededNudge = new Vector3();

/** Stars for the dark sky, scattered evenly. The same sky every time. */
const STAR_GEOMETRY = (() => {
  const count = 1400;
  const positions = new Float32Array(count * 3);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    const radius = SKY_RADIUS_METERS * 0.95;
    positions.set([Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius], i * 3);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3));
})();

interface PanelProps {
  texture: Texture;
  aimTarget?: object;
  hint?: boolean;
  aboveTerrain?: boolean;
  /** Height in real metres; the width follows from `aspect`. */
  meters?: number;
  aspect?: number;
  /** Height in the units of the panel's parent instead: scene units for the glow, metres for room-fixed panels. */
  size?: number;
  /** Called every frame to move the panel; it then turns to face the viewer. */
  place: (panel: Mesh, height: number) => void;
  additive?: boolean;
  onClick?: () => void;
}

function TerrainMarker({id, point, confirm}: {id: Companion; point: Vector3; confirm: () => void}) {
  const {scene, camera} = useThree();
  const texture = useMemo(() => controlIcon('land', 'Step to marker', true), []);
  return <group name="Moon terrain marker">
    <Panel texture={texture} meters={.28} onClick={confirm} place={panel => {
      const terrain = scene.getObjectByName('surface-tiles-' + id);
      panel.visible = !!terrain?.visible;
      if (!terrain?.visible) return;
      terrain.localToWorld(panel.position.copy(point));
      const distance = panel.position.distanceTo(camera.getWorldPosition(viewerPosition));
      const scale = Math.max(.25 * live.scale, distance * .067);
      panel.scale.set(scale, scale, 1);
      panel.position.addScaledVector(live.up, .1 * live.scale + scale * .6);
    }}/>
  </group>;
}

function DuneMarker({ site, land }: { site: {x:number;z:number}; land: () => void }) {
  const camera = useThree(state => state.camera);
  const texture = useMemo(() => controlIcon('land', 'Land at marker', true), []);
  const ground = duneHeight(site.x, site.z);
  return <group name="Dune marker">
    <Panel texture={texture} meters={.28} onClick={land} place={panel => {
      panel.position.set(site.x, ground, site.z);
      const distance = panel.position.distanceTo(camera.getWorldPosition(viewerPosition));
      const scale = Math.max(.25, distance * .067);
      panel.scale.set(scale, scale, 1);
      panel.position.y += .1 + scale * .6;
    }} />
  </group>;
}

/**
 * A flat textured panel that faces the viewer and stays upright. Sprites are
 * not used: three.js sizes them in view space, so under a scaled viewer origin
 * they come out many times too large in the headset.
 */
function Panel({ texture, aimTarget, hint, aboveTerrain, meters = 0, aspect = 1, size, place, additive = false, onClick }: PanelProps) {
  const ref = useRef<Mesh>(null);
  const aiming = useMemo(() => pointAt(aimTarget ?? {}, false, !!aimTarget), [aimTarget]);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ camera }) => {
    const panel = ref.current;
    if (!panel) return;
    const height = size ?? meters * live.scale;
    panel.scale.set(height * aspect, height, 1);
    place(panel, height);
    // Upright in the room, however the scene has been tipped.
    panel.up.copy(live.up);
    panel.lookAt(camera.getWorldPosition(viewerPosition));
  });
  return (
    <mesh
      ref={ref}
      // A new control may mount between XR frames. Its first placement
      // sets both visibility and input after it has a room-space target.
      {...(aimTarget || hint ? { visible: false, pointerEvents: 'none' as const } : {})}
      name={hint ? 'Control hint' : aimTarget ? 'Control icon' : undefined}
      geometry={UNIT_PLANE}
      // Panels without a tap action never take input, so they cannot swallow a tap aimed at a planet.
      raycast={onClick ? undefined : ignoreRaycast}
      // Acting on the press, not the release: a hand wobbles off a small target before letting go.
      // Holding a button is not taking hold of the scene.
      onPointerDown={onClick && ((e) => { e.stopPropagation(); pressedButton(true); onClick(); })}
      {...(onClick ? aiming : null)}
    >
      <meshBasicMaterial map={texture} transparent depthTest={!aboveTerrain} depthWrite={false} toneMapped={false} blending={additive ? AdditiveBlending : NormalBlending} />
    </mesh>
  );
}

function OrionCaption() {
  const texture = useMemo(()=>createLabelTexture('Orion · Simulation',{wide:true}),[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh position-y={.575} raycast={()=>{}}>
    <planeGeometry args={[.88,.88/6]}/>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

function BodyLabel({ body, large, arrows, source, returnToJupiter }: {
  arrows: boolean;
  source?: TideSource['source'];
  body: Body;
  large: boolean;
  returnToJupiter?: () => void;
}) {
  const interactive = !!returnToJupiter;
  // The source can be behind the viewer. Keep both names on the same
  // world-space label, leaving Io's interactive return target unchanged.
  const comparison = !!source && !interactive;
  const title = interactive ? '↩ Jupiter'
    : source ? skyNames[source] + '’s tide on ' + body.name : body.name;
  const texture = useMemo(() => createLabelTexture(title, { button: interactive, wide: comparison }),
    [title, interactive, comparison]);
  return (
    <Panel
      texture={texture}
      key={interactive ? 'return' : 'label'}
      onClick={returnToJupiter}
      meters={comparison ? .09 : large ? FOCUSED_LABEL_METERS : LABEL_METERS}
      aspect={comparison ? 6 : LABEL_ASPECT}
      place={(panel, height) => {
        const position = bodyPosition(body.id);
        panel.position.copy(position).addScaledVector(live.up, -(visibleRadius(body) * (arrows ? 1.4 : 1) + height * 0.65));
      }}
    />
  );
}

function RingReading({ body, contact }: { body: Body; contact: RingContact }) {
  const {ring,feature}=contact;
  const texture=useMemo(()=>createLabelTexture(feature.label,{wide:true}),[feature]);
  return <Panel texture={texture} meters={.084} aspect={6}
    place={(panel,height)=>{
      const opacity=ring.material.uniforms.cueOpacity.value;
      panel.visible=ring.userData.band===feature && opacity>0;
      (panel.material as MeshBasicMaterial).opacity=opacity;
      panel.position.copy(bodyPosition(body.id)).addScaledVector(live.up,visibleRadius(body)*2.4+height*.65);
    }}/>;
}

function HeatReading({ site, arrows }: { site: IoSite; arrows: boolean }) {
  const texture = useMemo(() => createLabelTexture(site.name + ' · ' + measurement(site), {wide:true}), [site]);
  return <Panel texture={texture} meters={.105} aspect={6}
    place={(panel,height) => panel.position.copy(bodyPosition('io')).addScaledVector(live.up,visibleRadius(BODY_BY_ID.get('io')!)*(arrows ? 1.4 : 1)+height*.8)} />;
}

const STELLA_TEXT: Record<StellaState, string> = {
  unavailable: '',
  off: 'Talk to Stella',
  connecting: 'Calling Stella…',
  on: 'Stop Stella',
  error: 'Call failed · Retry',
  blocked: 'Allow mic · Retry',
};

type BarAction = { icon: ControlIcon; label: string; selected?: boolean; press: () => void; fixed?: boolean };

type BarButtonProps = { step?: number; journeySize?:number; titleAt?:(panel:Mesh)=>void; aboveTerrain?:boolean; voiceFocus?: string; clip?: ReturnType<typeof useHeadsetPreview>['playing']; previewScope?: string; hintBelow?:boolean; action: BarAction; place: (panel: Mesh) => void };

function SceneButton({ path, ...props }: BarButtonProps & { path: string }) {
  const poster = useTexturePath('/scenes/' + path);
  return <BarButton {...props} image={poster?.image instanceof HTMLImageElement ? poster.image : undefined} />;
}

function BarButton({ action, place, image, step, journeySize, titleAt, aboveTerrain, hintBelow, previewScope, clip, voiceFocus }: BarButtonProps & { image?: CanvasImageSource }) {
  const { icon, label, selected, press } = action;
  const target = useMemo(() => ({ label, previewScope, mic: icon === 'voice' || icon === 'muted' }), [label, previewScope, icon]);
  const texture = useMemo(
    () => step ? chapterPoster(image, label, step, !!selected)
      : image ? passagePoster(image, label, journeySize) : controlIcon(icon, label, !!selected),
    [icon, label, selected, image, step, journeySize],
  );
  useEffect(() => {
    if (clip?.id && image) return animatePoster(texture, image, clip.id);
  }, [clip, image, texture]);
  const flightHint = icon === 'fly' || icon === 'hover';
  const hint = useMemo(() => flightHint ? createFlightHint(label) : createLabelTexture(label, { wide: true, button:!!journeySize }),
    [flightHint, label, journeySize]);
  const button = useRef<Mesh | null>(null);
  const since = useRef<number | null>(null);
  const highlighted = () => voiceFocus ? voiceFocus === label : aimedControl === target;
  useEffect(() => () => clearAim(target), [target]);
  return (
    <>
      <Panel aboveTerrain={aboveTerrain} texture={texture} size={step ? .094 : image ? .092 : BAR.buttonHeight} aspect={image && !step ? 1.6 : 1} aimTarget={target} onClick={press}
        place={panel => {
          button.current = panel;
          place(panel);
          if (!panel.visible || panel.pointerEvents === 'none') clearAim(target);
          const pointed = panel.visible && highlighted();
          if (!pointed) since.current = null;
          else since.current ??= performance.now();
          if (pointed) panel.scale.multiplyScalar(1.1);
        }} />
      <Panel aboveTerrain={aboveTerrain} hint texture={hint} size={flightHint ? .086 : journeySize ? .066 : .047} aspect={flightHint ? 4 : 6} place={panel => {
        panel.pointerEvents = 'none';
        const source = button.current;
        panel.visible = !!source?.visible && highlighted() &&
          since.current !== null && performance.now() - since.current > 280;
        if (!panel.visible || !source) return;
        if(titleAt) titleAt(panel);
        else {
          panel.position.copy(source.position);
          panel.position.y += (hintBelow ? -1 : 1) * (flightHint ? .106 : .09);
        }
        (panel.material as MeshBasicMaterial).opacity = (source.material as MeshBasicMaterial).opacity;
      }} />
    </>
  );
}

/** A glowing dot where the hand or controller is pointing, so it is clear what a pinch will choose. */
function AimDot() {
  const texture = useMemo(() => createGlowTexture(), []);
  return (
    <Panel
      texture={texture}
      meters={CURSOR_METERS}
      additive
      place={(panel) => {
        panel.visible = aim.target != null;
        panel.position.copy(aim.point);
        (panel.material as MeshBasicMaterial).color.setHex(aim.hardware ? 0x20ffff : 0xffffff);
      }}
    />
  );
}

/**
 * An invisible ball around a body that takes the taps for it. The planets are
 * a centimetre or two across in the room view, far too small to point at.
 */
function TapTarget({ body, precise, ioMap, onTap, onHover, pointers }: { pointers: OrbitPointers; body: Body; precise: boolean; ioMap?: RefObject<Points | null>; onTap: (point:Vector3,normal?:Vector3) => void; onHover: (over: boolean) => void }) {
  const ref = useRef<Mesh>(null);
  const aiming = useMemo(() => pointAt({}), []);
  useFrame(() => {
    if (!ref.current) return;
    if (ioMap?.current) {
      const map = ioMap.current;
      map.updateWorldMatrix(true,false);
      map.matrixWorld.decompose(ref.current.position,ref.current.quaternion,ref.current.scale);
      return;
    }
    const frame = precise && getMoonOrientation(body.id);
    if (frame) {
      // The enlarged selection halo would shift a chosen site near the limb.
      ref.current.position.copy(bodyPosition(body.id));
      ref.current.quaternion.copy(frame);
      ref.current.scale.setScalar(body.radius);
      return;
    }
    ref.current.quaternion.identity();
    ref.current.position.copy(bodyPosition(body.id));
    // Preserve generous small targets, but cap the halo on a nearby
    // planet so its invisible edge cannot swallow a passing moon.
    const radius = visibleRadius(body);
    // The Earth pin is a location on the visible sphere, without a pick halo.
    if(precise&&body.id==='earth'){ref.current.scale.setScalar(radius);return}
    const halo = Math.min(radius * .25, .01 * live.scale);
    ref.current.scale.setScalar(Math.max(radius + halo, TAP_RADIUS_METERS * live.scale, live.background.rayRadius(body.id)));
  });
  return (
    <mesh
      ref={ref}
      name={`target-${body.id}`}
      onPointerDown={(e) => {
        e.stopPropagation();
        // XR records the contact before the orbit advances. A previous
        // world-space intersection can now be several volcanoes away.
        const local = 'localPoint' in e ? e.localPoint as Vector3 : undefined;
        onTap(ioMap?.current && local ? ioMap.current.localToWorld(local.clone()) : e.point, precise ? local?.clone().normalize() : undefined);
      }}
      // A moon can pass behind its parent. Match the press handler's
      // first hit so neither the label nor the aiming dot leaks through.
      onPointerOver={(e) => { e.stopPropagation(); onHover(true); }}
      onPointerMove={(e) => { e.stopPropagation(); pointers.aim(e.pointerId, body.id); aiming.onPointerMove(e); }}
      onPointerOut={e => { pointers.leave(e.pointerId, body.id); aiming.onPointerOut(); onHover(false); }}
    >
      <sphereGeometry args={ioMap || precise ? [1,64,48] : [1,16,12]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

// Outside the illustration's non-interactive group, like the body targets.
// Use angular distance to the drawn strip for both controller and hand rays.
function SweepTarget({clock}:{clock:ResonanceClock}) {
  const scene=useThree(s=>s.scene);
  const picker=useMemo(()=>sweepPicker(scene),[scene]);
  const mesh=useRef<Mesh>(null);
  const target=useMemo(()=>({}),[]);
  useEffect(()=>()=>{clearAim(target);clock.previewSweep();},[target,clock]);
  return <mesh ref={mesh} name="Moon trail" frustumCulled={false}
    raycast={(caster,hits)=>{
      const hit=picker.pick(clock,caster.ray,.016);
      if(!hit || !mesh.current)return;
      hits.push({object:mesh.current,point:hit.point,distance:hit.point.distanceTo(caster.ray.origin),uv:new Vector2(hit.fraction,hit.time)});
    }}
    onPointerMove={e=>{
      if(!e.uv)return;
      setAim(e.point,target);
      clock.previewSweep(e.uv.x, e.uv.x < 0 ? e.uv.y : -1);
    }}
    onPointerOut={()=>{clearAim(target);clock.previewSweep();}}
    onPointerDown={e=>{
      if(!e.uv)return;
      e.stopPropagation();
      holdTap({id:e.uv.x < 0 ? 'callisto-track' : 'moon-trail',seconds:e.uv.y});
    }}>
    <meshBasicMaterial visible={false}/>
  </mesh>;
}

// Size by apparent angle and require a visible diamond in at least one eye.
function RecordTarget({ inner }: { inner: 'io' | 'europa' }) {
  const ref = useRef<Mesh>(null);
  const aiming = useMemo(() => pointAt({}), []);
  const view = useMemo(() => new Camera(), []);
  const viewer = useMemo(() => new Vector3(), []);
  useFrame(({ gl, scene, camera }) => {
    const target = ref.current;
    if (!target) return;
    const line = scene.getObjectByName('Conjunction count ' + inner);
    const eyes = gl.xr.getCamera().cameras;
    target.visible = false;
    target.pointerEvents = 'none';
    if (!(line instanceof Mesh) || !line.visible || !target.parent || !eyes.length) return;
    const origin = camera.parent;
    if (!origin) return;
    origin.updateWorldMatrix(true, false);
    // Eye poses are in tracking metres until Three renders the frame.
    // Compose a scratch view without mutating either runtime camera.
    const eye = eyes.find(cam => {
      view.matrixWorld.multiplyMatrices(origin.matrixWorld, cam.matrix);
      view.matrixWorldInverse.copy(view.matrixWorld).invert();
      view.projectionMatrix.copy(cam.projectionMatrix);
      const m = cam.projectionMatrix.elements;
      return recordCenter(line, view, 2 / (.0028 * m[0]), 2 / (.0028 * m[5]));
    });
    if (!eye) return;
    line.getWorldPosition(target.position);
    target.scale.setScalar(.034 * target.position.distanceTo(viewer.setFromMatrixPosition(view.matrixWorld)));
    target.parent.worldToLocal(target.position);
    target.pointerEvents = 'auto';
    target.visible = true;
  });
  return (
    <mesh ref={ref} name={'Gold mark ' + inner} {...aiming}
      onPointerDown={e => {
        if (!ref.current?.visible) return;
        e.stopPropagation();
        holdTap({ id: 'record', record: inner });
      }}>
      <sphereGeometry args={[1, 12, 8]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

function MoonMarker({spot}: {spot:MoonSpot}) {
  const ref = useRef<Group>(null);
  const axis = useMemo(()=>new Vector3(0,0,1),[]);
  useFrame(()=>{
    const marker = ref.current;
    const rotation = getMoonOrientation(spot.id);
    const center = getMoonPosition(spot.id);
    if (!marker || !rotation || !center) return;
    const radius = BODY_BY_ID.get(spot.id)!.radius;
    marker.position.copy(spot.normal).applyQuaternion(rotation).multiplyScalar(radius*1.004).add(center);
    marker.quaternion.setFromUnitVectors(axis,spot.normal).premultiply(rotation);
    marker.scale.setScalar(radius*.052);
  });
  return <group ref={ref} name="Moon site marker" pointerEvents="none">
    <mesh raycast={ignoreRaycast}>
      <ringGeometry args={[.6,1.08,48]}/>
      <meshBasicMaterial color="#161017" toneMapped={false}/>
    </mesh>
    <mesh position-z={.015} raycast={ignoreRaycast}>
      <ringGeometry args={[.72,.98,48]}/>
      <meshBasicMaterial color="#ffcc72" toneMapped={false}/>
    </mesh>
    <mesh raycast={ignoreRaycast}>
      <sphereGeometry args={[.28,12,8]}/>
      <meshBasicMaterial color="#fff3cc" toneMapped={false}/>
    </mesh>
  </group>;
}

function SunGlow() {
  const texture = useMemo(() => createGlowTexture(), []);
  return <Panel texture={texture} size={SUN_RADIUS * 5} additive
    place={panel=>panel.scale.multiplyScalar(live.background.scale('sun'))} />;
}

const forward = new Vector3();
const roomHead = new Vector3();
const fingertip = new Vector3();
const fingerJoints = POKE_JOINTS.map(() => new Vector3());
/** Stands for a fingertip in the aiming-dot bookkeeping, one per hand. */
const FINGER_AIM = { left: {}, right: {}, none: {} };
const barIdeal = new Vector3();
const toBar = new Vector3();

/** Everything the per-frame flight animation keeps between frames. */
const createFlight = () => ({
  /** How far the room has given way to full space, from 0 to 1, and where the viewer stood when they asked for it. */
  space: 0,
  spot: new Vector3(),
  /** The hands or controllers pinching now, where each began, and whether they have moved enough to be dragging. */
  grips: new Map<XRInputSource, Grip>(),
  orbitFramed: false,
  orbitGoal: undefined as ReturnType<typeof frameOrbits> | undefined,
  earthView: undefined as { yaw: number; goal: Quaternion } | undefined,
  dragging: false,
  moonGrab: undefined as ReturnType<typeof grabMoon>,
  /** Set when the hands holding the scene change, so the drag carries on from where things are. */
  regrip: true,
  grabStart: createGrab(),
  grabNow: createGrab(),
  grabView: createView(),
  placed: false,
  readyToPlace: initialPose(),
  provisional: null as null | { head: Vector3; forward: Vector3; frames: number },
  /** Where the Sun rests in the room view, in metres. */
  home: new Vector3(),
  homeTurn:new Quaternion(),
  /** The middle of the row of buttons, in metres, where it is heading, and which way the row runs. */
  bar: new Vector3(),
  barTarget: new Vector3(),
  barRight: new Vector3(1, 0, 0),
  from: createView(),
  to: createView(),
  now: createView(),
  targetId: 'sun',
  /** A moon the viewer has asked for that is not drawn yet; the flight starts when it is. */
  awaitedId: null as string | null,
  awaitedFrames: 0,
  /**
   * Both ends of a flight keep orbiting while it is under way. It sets out in step with the body it is
   * leaving, so that body does not slide away underfoot, and is in step with its destination by half way,
   * so the destination glides in straight instead of swinging sideways as it orbits.
   */
  leavingId: 'sun',
  /** Where the flight began, measured from the body it is leaving, and where both bodies were then and are now. */
  leavingOffset: new Vector3(),
  leavingThen: new Vector3(),
  leavingNow: new Vector3(),
  arrivingThen: new Vector3(),
  /** How far the flight swings out to pass round anything in its way, in scene units. */
  arc: new Vector3(),
  /** Where the viewer's head was, in room metres, when the flight was planned. */
  head: new Vector3(),
  /** What the flight must not pass through, and the push that is keeping it out of anything that has drifted into its way. */
  inTheWay: [] as Hazard[],
  nudge: new Vector3(),
  fromDarkness: 0,
  toDarkness: 0,
  darkness: 0,
  elapsed: FLIGHT_SECONDS,
  /** The body each hand's fingertip is on, so one poke gives one flight. */
  touching: { left: null as string | null, right: null as string | null, none: null as string | null },
});

export type WebReturn = { href: string; label: string };
type SharedSky = { frame: SkyFrame; paused: boolean };

/**
 * The solar system at room scale. Tapping a body flies the viewer to it: the
 * room fades into a starry sky and the body grows to fill the view, while the
 * orbits carry on. A planet's moons appear once it is visited, and can be
 * visited in turn. Works in a headset session and, with the same layout, as an
 * ordinary on-screen preview before a session starts.
 */
interface ArSceneProps {
  moonLink?: ReturnType<typeof moonView>;
  linkedCoast?: boolean;
  eclipseLink?: string;
  titan?: TitanView;
  lesson?: ReturnType<typeof jupiterLesson>;
  /** Filled in by the scene so the voice guide can fly the viewer around. */
  controlsRef: RefObject<ArControls | null>;
  stella: StellaState;
  /** Kept up to date so the page can say how far the scene has got. */
  statusRef: RefObject<SceneStatus>;
  onStellaTap: () => void;
  /** Refresh the guide on focus, headset mode or comparison changes. */
  onFocusChange: (id: string | null) => void;
  /** Ends the headset session. */
  onLeave: () => void;
  onRoute: (route?: WebReturn) => void;
}

export function ArScene({ moonLink, linkedCoast, eclipseLink, titan, lesson, controlsRef, stella, statusRef, onStellaTap, onFocusChange, onLeave, onRoute }: ArSceneProps) {
  const origin = useRef<Group>(null);
  const system = useRef<Group>(null);
  const sky = useMemo(() => ({
    tint: { value: new Color('#02030a') }, opacity: { value: 0 },
  }), []);
  const stars = useRef<PointsMaterial>(null);
  const skyGroup = useRef<Group>(null);
  const realSky = useRef<Group>(null);
  const camera = useThree((state) => state.camera);
  const xr = useThree((state) => state.gl.xr);
  const canvas = useThree(state => state.gl.domElement);
  const store = useXRStore();
  const session = useXR((xr) => xr.session);
  const [diameters] = useState(() => new DiameterDisplay());
  const sizePair = useSyncExternalStore(diameters.subscribe, diameters.snapshot);
  const entryIce = useEntryIce(session);
  // Quest keeps the same immersive-ar session when the visitor chooses
  // Go to space. Scene actions and Stella follow the view they chose.
  const nativeVR = useXR(xr => xr.mode === 'immersive-vr');
  const [space, setSpace] = useState<{ session: typeof session; away: boolean } | null>(null);
  const [chapter,setChapter]=useState<string>();
  const [entryStop, setEntryStop] = useState<number>();
  const spaceOn = !!space && !!session && space.session === session;
  const virtual = nativeVR || (spaceOn && !space.away);
  const [infrared, setInfrared] = useState(false);
  const [displayedIR, setDisplayedIR] = useState(false);
  const [orbits,setOrbits]=useState<OrbitMode>('all');
  const reducedMotion = useReducedMotion();

  // A visit belongs to the session it began in; starting or ending a session returns to the room.
  const [visit, setVisit] = useState<{ id: string; session: typeof session; cloudOrigin?: CloudFlight; cloudTurn?: Quaternion; dive?: OceanStop } | null>(null);
  const focusId = visit && visit.session === session ? visit.id : null;
  const cloudOrigin = virtual && focusId ? visit?.cloudOrigin : undefined;
  type Lunar = {lift?:ReturnType<typeof moonLift>; liftHeld?:boolean; display?:MoonDisplay;session:typeof session; anchor: ReturnType<typeof moonSite>; moving:boolean; shared?: SharedSky; eclipse?:{frame: ReturnType<typeof eclipseVisit>['frame']; paused:boolean}; ioOrigin?: IoSite; marker?:Vector3; trail?:MoonSpot[]};
  type RingRoom = {ice:RingVisit;anchor:Vector3;yaw:number;departure?:{site:Landing;direction:Vector3}};
  type Preview = Placement & { guided?: RouteId } & (
    {world:'kraken';site:Landing;window:ShoreWindow} |
    {world:'europa';moon:Lunar} |
    {world:'rings';room:RingRoom}
  );
  type ModelExhibit = {session:typeof session} & (
    Preview | RingRoom | {section:JupiterSection|Plumes|Dive|LunarShadow|Dawn|Descent|Observatory|StarDance|Sunsets|Seasons|Encounter|JovianApproach|BlueDot;anchor:Vector3;right:Vector3;yaw:number} | {clouds:CloudFlight} | {model:Signal;anchor:Vector3;right:Vector3;yaw:number} | {craft:RoomCraft} | {rock:Bennu;anchor:Vector3;right:Vector3;yaw:number;spot?:Saved}
  );
  type Exhibit = ModelExhibit | {session:typeof session;photo: PhotoView;previous?:ModelExhibit;spot?:Saved;sharedShore?:TitanView};
  // Keep drawing the current view while PrepareTitan builds the coast. A
  // replacement exhibit supersedes the request, with no deferred callback
  // that could pull the visitor away from their next destination.
  type ShoreRequest =
    | {kind:'window'; guided?:RouteId}
    | {kind:'landing'; restore:boolean; passage?:Passage; fromMap?:Landing['fromMap']};
  type Waiting = {session:typeof session; shore:ShoreRequest; previous?:Exhibit};
  const [exhibit,setExhibit]=useState<Exhibit | Waiting>();
  const current = session && exhibit?.session===session ? exhibit : undefined;
  const waiting = current && 'shore' in current ? current : undefined;
  const active = current && 'shore' in current ? current.previous : current;
  const clouds = virtual && active && 'clouds' in active ? active.clouds : undefined;
  const display = active && 'photo' in active ? active : undefined;
  const photo = display?.photo;
  const canyon = virtual ? photo?.canyon : undefined;
  useEffect(()=>{
    if(!virtual && display?.photo.canyon)setExhibit({...display,photo:{...display.photo,canyon:undefined}});
  },[virtual,display]);
  const jezero = useJezero(photo?.rover?.singing && photo.status==='ready' ? photo.rover : undefined,session);
  const windGrid = useWindGrid(!!photo?.earth && photo.winds !== 'off');
  useEffect(() => {
    if (session && photo?.relief) {
      const href = melasLink(photo.relief);
      onRoute(href ? { href, label: 'Fly this route · Mars' } : undefined);
    }
  }, [session, photo?.relief, onRoute]);
  // Read the mutable clock on exit so even a drag in the last frame
  // returns to the point the visitor was actually looking at.
  useLayoutEffect(() => {
    const coast = photo?.coast;
    if (!session || !coast?.route || photo?.status !== 'ready') return;
    return () => {
      const href = surveyPath({ mode: coast.mode === 'coast' ? 'coast' : 'aerial', seconds: coast.clock.value });
      if (href) onRoute({ href, label: 'Continue over Kraken Mare' });
    };
  }, [session, photo?.coast, photo?.status, onRoute]);
  const changePhoto = (view: PhotoView) => {
    if (display) setExhibit({...display, photo:view});
  };
  const reportPhoto = useCallback((image: PhotoView['image'], status: PhotoView['status'], playback?:PhotoView['playback'],grid?:DataView) => {
    setExhibit(prev => prev && 'photo' in prev && prev.photo.image === image
      ? { ...prev, photo: { ...prev.photo, status, relief:prev.photo.relief && {...prev.photo.relief,grid}, playback:playback ?? prev.photo.playback } } : prev);
  }, []);
  const globe=active && 'section' in active?active:undefined;
  const portrait=globe?.section instanceof BlueDot?globe.section:undefined;
  const approach=globe?.section instanceof JovianApproach?globe.section:undefined;
  const encounter=globe?.section instanceof Encounter?globe.section:undefined;
  const dance=globe?.section instanceof StarDance?globe.section:undefined;
  const sunsets=globe?.section instanceof Sunsets?globe.section:undefined;
  const year=globe?.section instanceof Seasons?globe.section:undefined;
  const lookout=globe?.section instanceof Observatory?globe.section:undefined;
  const [earthPin,markEarth]=useState<{session:typeof session;normal:Vector3}>();
  const flightRef = useRef(createFlight());
  const [launchView,saveSky]=useState<{session:typeof session;model:Observatory;id:string;route?:SkyAscent;returnPath?:SkyAscent}>();
  const observed=launchView?.session===session&&launchView?.id===focusId?launchView.model:undefined;
  const ascent=observed && virtual && !active ? launchView?.route : undefined;
  useLayoutEffect(()=>{
    if(launchView?.route && !ascent){
      if(flightRef.current.targetId===launchView.id)flightRef.current.elapsed=FLIGHT_SECONDS;
      saveSky({...launchView,route:undefined});
    }
  },[launchView,ascent]);
  useLayoutEffect(()=>{
    if(lookout&&lookout.room===virtual){lookout.room=!virtual;lookout.changed()}
  },[lookout,virtual]);
  const descent=globe?.section instanceof Descent?globe.section:undefined;
  useLayoutEffect(()=>descent?.setRoom(!virtual),[descent,virtual]);
  const shadowReplay=globe?.section instanceof LunarShadow?globe.section:undefined;
  useEffect(()=>{
    if(!shadowReplay)return;
    shadowReplay.virtual=virtual;
    if(!virtual && (shadowReplay.crater||shadowReplay.loading))shadowReplay.show('space');
    else shadowReplay.changed();
  },[shadowReplay,virtual]);
  const dawn=globe?.section instanceof Dawn?globe.section:undefined;
  useLayoutEffect(()=>{
    if(dawn){
      dawn.room=!virtual;
      dawn.scope=false;
      dawn.changed();
    }
  },[dawn,virtual]);
  const dive=globe?.section instanceof Dive?globe.section:undefined;
  const oceanCache = useOceanPreparation(focusId ?? undefined, dive?.body);
  const plumes=globe?.section instanceof Plumes?globe.section:undefined;
  const section=globe?.section instanceof JupiterSection?globe.section:undefined;
  useLayoutEffect(()=>plumes?.setImmersive(virtual),[plumes,virtual]);
  const asteroid = active && 'rock' in active ? active : undefined;
  const portal = !spaceOn && !nativeVR && active && 'world' in active ? active : undefined;
  const ice = portal?.world==='rings' ? portal.room : active && 'ice' in active ? active : undefined;
  const rock = asteroid?.rock;
  const signal=active && 'model' in active ? active : undefined;
  const craft=active && 'craft' in active ? active.craft : undefined;
  const [craftStatus,setCraftStatus]=useState<CraftStatus>('loading');
  const showingCraft=!!craft && craftStatus==='ready';
  const [craftId,setCraftId]=useState(0);
  const [moveCraft]=useState(craftGrip);
  useEffect(()=>{if(craft)return ()=>clearAim(craft)},[craft]);
  const [idleSignal]=useState(()=>new Signal());
  const liveModel=photo?.rover ?? globe?.section ?? rock ?? signal?.model ?? idleSignal;
  const modelStatus=useSyncExternalStore(liveModel.subscribe,liveModel.snapshot);
  const rhythm = orbits !== 'all' && !!focusId && (focusId==='jupiter' || resonant(focusId));
  const [field,setField]=useState<TideSource>();
  const [tides,setTides] = useState(false);
  const [stormGuide] = useState(() => new StormGuide());
  const [acceleration,setAcceleration] = useState(false);
  const [gravity,setGravity] = useState<PullPair>();
  const [comparison,setComparison] = useState<{session:typeof session; turn:Quaternion; portraitHeat?:boolean; following?:string}>();
  const row = useRef<Group>(null);
  const [lampTarget] = useState(() => new Group());
  const [vehicleReady,setVehicleReady]=useState(false);
  const ambient = useRef<import('three').AmbientLight>(null);
  const [moonEye] = useState(()=>new Vector3());
  const [moonSun] = useState(()=>new Vector3());
  const [lunar,setLunar] = useState<Lunar>();
  const moon = virtual && session && lunar?.session === session ? lunar : undefined;
  const visiting = portal?.world==='europa' ? portal.moon : moon && !signal && !photo && !rock ? moon : undefined;
  const lift = visiting?.lift;
  const aurora = useAuroraStudy(focusId==='ganymede' && !visiting && !rhythm);
  const canLift = !!visiting && !portal && !visiting.eclipse && resonant(visiting.anchor.id);
  const passCounter = useRef(0);
  const [passState,setPass] = useState<{
    id: number; session: typeof session; bearing: Vector3; sunlight: Vector3;
    paused: boolean; trace?: Caster; stop?: TransitStop; status: string; site?: ReturnType<typeof transitSite>;
  }>();
  const pass = focusId === 'jupiter' && !rhythm && passState?.session === session ? passState : undefined;
  const passSite = virtual && !active ? pass?.site : undefined;
  const lunarAnchor = visiting?.anchor ?? passSite;
  const onMoon = !!lunarAnchor;
  const scene = useThree(state=>state.scene);
  useLayoutEffect(() => {
    if (!onMoon) return;
    // R3F uses the ArrayCamera as the user camera. Three's final
    // updateMatrixWorld removes the origin scale from its shared culling
    // matrix, while the two eyes still operate in metres. Restore the
    // same units for culling without touching either eye or projection.
    const previous = scene.onBeforeRender;
    scene.onBeforeRender = function(...args) {
      previous.apply(this,args);
      const viewer = args[2];
      if (viewer === xr.getCamera()) viewer.matrixWorldInverse.copy(viewer.matrixWorld).invert();
    };
    return () => {scene.onBeforeRender=previous};
  },[scene,xr,onMoon]);
  type Landing = {
    session: typeof session;
    site: TitanSite;
    anchor: ReturnType<typeof titanAnchor>;
    paused: boolean;
    window?:ShoreWindow;
    clock: { value: number };
    shower?: Shower;
    previous?: Saved;
    coast?: { spot: Saved; clock: { value: number }; paused: boolean; shower?: Shower; departure?: Saved };
    saved?: boolean;
    browsing?: boolean;
    departure?: Saved;
    dune?: {x:number;z:number};
    trail?: Saved[];
    fromMap?: { display: NonNullable<typeof display>; site?: Landing; moon?: typeof moon };
  };
  const [landing, setLanding] = useState<Landing>();
  const localSite = virtual && landing?.session === session ? landing : undefined;
  const comparisonHere = rhythm && session && comparison?.session===session ? comparison : undefined;
  const lineup = comparisonHere && !comparisonHere.following && focusId==='jupiter' && !active && !visiting ? comparisonHere : undefined;
  const fromRow = !!comparisonHere?.following && comparisonHere.following===focusId;
  const saved = localSite?.saved ? localSite : undefined;
  const surface = photo || rock || localSite?.saved ? undefined : localSite;
  const departure = ice?.departure;
  const ground = departure?.site ?? (portal?.world==='kraken'?portal.site:surface);
  // Titan clips its own terrain. The other windows composite a full sky and foreground.
  const [entry,setEntry]=useState<{pose:Placement; target:RingVisit | Lunar['anchor']}>();
  const entering=entry && (entry.target===ice?.ice || entry.target===visiting?.anchor);
  if(entry && !entering)setEntry(undefined);
  const aperture = portal?.world==='kraken' ? undefined : portal ?? (entering?entry.pose:undefined);
  const watchingEuropa = portal?.world==='europa';
  const jupiterDisk = useJupiterDisk(!portal && !visiting?.eclipse ? visiting?.anchor.id : undefined, visiting?.display);
  const plumePaths=usePlumePaths(moon?.anchor.id==='io',()=>{if(visiting?.moving)steerMoon(false)});
  const lightning=useLightning(clouds?.world === 'jupiter',reducedMotion);
  const windSound = useCloudSound(clouds?.world, stella === 'on' || stella === 'connecting', !!clouds?.paused);
  const [soundOrientation] = useState(() => new Quaternion());
  const [soundEye] = useState(() => new Vector3());
  const mapSite = rhythm && !lift && jupiterDisk && resonant(jupiterDisk.site) ? jupiterDisk : undefined;
  const surfaceMap = !!mapSite?.orbitVisible;
  const tidalView = rhythm && !!focusId && resonant(focusId) && !active && !lineup && !visiting && !surface;
  const tideSource=tidalView && tides && field?.target===focusId ? field : undefined;
  const activeTidePair = tidePair(mapSite?.orbitField ?? tideSource);
  const nextField=tidalView ? nextSource(focusId,tideSource) : undefined;
  const overviewGravity = rhythm && focusId === 'jupiter' && !active && !lineup && !visiting && !surface;
  const aimPin = useRef<MoonSpot | null>(null);
  const [pin,setPin] = useState<{session:typeof session;spot:MoonSpot;shared?:SharedSky;pose?:ReturnType<typeof moonPose> & MoonDisplay}>();
  const pickMoon = virtual && !active && !surface && !visiting && !rhythm && focusId && galilean(focusId) ? focusId : undefined;
  // Keep selection on the stretched globe available for Juno data.
  // A saved surface pose is independent of that exaggerated mesh.
  const cycleMoon = virtual && rhythm && !active && !visiting && focusId && resonant(focusId) ? focusId : undefined;
  // CloudFlightView owns time while visible. During an orbital detour it
  // unmounts, so tick the saved hover before the planet and moons sample it.
  const cloudOrbit = pickMoon && !clouds ? cloudOrigin : undefined;
  useFrame(({ gl }, delta) => {
    if (cloudOrbit && gl.xr.getSession()?.visibilityState === 'visible')
      cloudOrbit.advance(delta);
  }, -5);
  const landingMoon = pickMoon ?? cycleMoon;
  const launchSpot = overviewGravity && virtual && pin?.session===session ? pin?.spot : undefined;
  const savedSpot = landingMoon && pin?.session === session && pin?.spot.id === landingMoon ? pin.spot : undefined;
  const linkedPin = !visiting && !rhythm && !active && session && pin?.session === session &&
    pin.shared && pin.spot.id === focusId ? pin : undefined;
  const europaLaunch = useMemo(() => moonLink?.rise ? moonLink : moonView(riseLink)!, [moonLink]);
  const risePin = linkedPin?.pose === europaLaunch ? linkedPin : undefined;
  const riseEntry = !!risePin || visiting?.display === europaLaunch;
  const sharedSky = !rhythm ? visiting?.shared ?? linkedPin?.shared : undefined;
  // All planets participate in the same web snapshot. Keep the final
  // flight when the visitor backs out to the globe or ends XR directly.
  const returnSite = !rhythm && !visiting?.eclipse ? visiting?.anchor : undefined;
  const returnFrame = useMemo(() => sharedSky?.frame ?? (returnSite ? new SkyFrame() : undefined),
    [sharedSky?.frame, returnSite]);
  useLayoutEffect(() => {
    if (!returnFrame || portal) return;
    const source = returnSite ?? (linkedPin?.pose ? { id: linkedPin.pose.id, cruise: linkedPin.pose.site } : undefined);
    if (!source) return;
    return () => {
      const route = moonReturn(location.origin, source.id, source.cruise, returnFrame, jupiterDisk?.display ?? linkedPin?.pose);
      onRoute(route && { href: route.href, label: 'Continue on ' + skyNames[route.moon] });
    };
  }, [returnFrame, returnSite, linkedPin, onRoute, portal, jupiterDisk]);
  const shadowVisit = returnFrame instanceof MoonShadow && returnFrame.site === returnSite?.id ? returnFrame : undefined;
  function showMoonShadow(action: 'stage' | 'restore') {
    if (!visiting || !returnFrame || !returnSite || !jupiterDisk || lift) return;
    if (action === 'restore') {
      if (!shadowVisit) return 'There is no earlier sky to restore here.';
      const { natural, frame, paused } = shadowVisit.before;
      if (natural !== jupiterDisk.natural) jupiterDisk.toggle(natural);
      setLunar({ ...visiting, shared: { frame, paused } });
      return 'Restored the earlier sky and playback state.';
    }
    if (visiting.moving) return 'Hover first to see the shadow from this spot.';
    if (!jupiterDisk.aboveHorizon()) return 'Jupiter’s center is below the horizon. Fly to a clearer spot first.';
    const frame = new MoonShadow(jupiterDisk.site, returnFrame, sharedSky?.paused ?? reducedMotion, jupiterDisk.natural);
    setLunar({ ...visiting, shared: { frame, paused: true } });
    return frame.brief;
  }
  function pauseSharedSky(paused: boolean) {
    if (!sharedSky) return;
    const shared = { ...sharedSky, paused };
    if (visiting) setLunar({ ...visiting, shared });
    else if (linkedPin) setPin({ ...linkedPin, shared });
  }
  const byVehicle=!!surface?.previous;
  const [mark, setMark] = useState<{ model: object; part?: CraftPart }>();
  const inspected = showingCraft ? craft : byVehicle ? surface?.anchor : undefined;
  const component = inspected && mark?.model === inspected ? mark.part : undefined;
  const [scoutHeld,setScoutHeld]=useState(false);
  const holdScout=(held:boolean)=>setScoutHeld(held);
  if(!byVehicle && scoutHeld)holdScout(false);
  const drive=useRotorDrive(!!inspected && (byVehicle || showingCraft),scoutHeld,component,()=>{
    if(inspected)setMark({model:inspected,part:'rotors'});
  },byVehicle?()=>{
    const a=surface!.anchor;
    setMark(undefined);
    return scoutFlight(Math.atan2(lander.x-a.x,lander.z-a.z),true);
  }:undefined,holdScout,reducedMotion ? undefined : 'tracked');
  const chase = byVehicle && !reducedMotion && drive.flight && !drive.flight.fixed ? drive.flight : undefined;
  const station = surface?.anchor;
  const airborne = useMemo(() => station && { ...station, position: station.position.clone() }, [station]);
  const scoutScrub = drive.scrub;
  const titanSound = useTitanSound(!!surface && !signal, stella === 'on' || stella === 'connecting',
    scoutHeld || (!!surface?.anchor.mare && surface.paused));
  const miniatureSound=useEnvironmentSound(showingCraft?'Dragonfly':undefined,stella==='on'||stella==='connecting',false,rotorMix,rotorNote);
  // Give the stereo landscape a sustainable budget. Keep the room's
  // higher refresh rate outside Titan and Europa and restore it on return.
  const titanVisible = !!ground && !signal;
  const europaVisible = lunarAnchor?.id === 'europa';
  const landscape = titanVisible || europaVisible;
  useEffect(() => {
    if (!landscape || !session?.supportedFrameRates?.includes(72) || !session.updateTargetFrameRate) return;
    const previous = session.frameRate;
    if (!previous || previous <= 72) return;
    const target = (rate:number) => session.updateTargetFrameRate!(rate)
      .then(() => note('frame rate set to ' + rate))
      .catch(() => note('frame rate request unavailable'));
    void target(72);
    return () => { void target(previous); };
  }, [session, landscape]);
  useFramePace(titanVisible
    ? (ground.site === 'titan' ? 'Titan dunes ' : 'Kraken Mare ') +
      (portal ? 'window' : chase ? 'follow' : drive.flight ? 'scout' : ground.anchor.motion) +
      (ground.shower?.enabled ? ' rain' : '')
    : europaVisible ? 'Europa ' + (portal ? 'window' : passSite ? 'transit' : visiting?.moving ? 'flight' : 'hover') : '');
  const titanSite = surface?.anchor;
  const titanClock = surface?.clock;
  const raining=surface?.shower?.enabled;
  useLayoutEffect(() => {
    if (!titanSite || !titanClock) return;
    return () => onRoute(titanReturn(location.origin, titanSite, titanClock.value, byVehicle, component,raining));
  }, [titanSite, titanClock, byVehicle, component, onRoute,raining]);
  const selectable=vehicleReady && !signal && surface?.site==='titan' && surface.anchor.motion==='ground' &&
    (byVehicle || Math.hypot(surface.anchor.x-lander.x,surface.anchor.z-lander.z)<24);
  useEffect(()=>{
    if(selectable && surface)return ()=>clearAim(surface.anchor);
  },[selectable,surface]);
  const ioMap = useRef<Points>(null);
  const contacts = useMemo(() => ioContact(), []);
  // Two layers of the same tracked model. Switching never restarts the
  // orbital clock, refits the globe, or rotates the visitor's view.
  const [cutIo, setCutIo] = useState(false);
  const [ioFlex, setIoFlex] = useState(false);
  const insideIo=cutIo && tidalView && focusId==='io' && ioFlex;
  const inspecting = !ioFlex && rhythm && focusId === 'io' && !surface;
  const [reading,setReading] = useState<{site:IoSite; visible:boolean; turn?:ReturnType<typeof ioTurn>; arriving?:boolean; instant?:boolean}>();
  const skyOffset = useMemo(()=>new Quaternion(),[]);
  const guideHead = useMemo(()=>new Vector3(),[]);
  const observation = inspecting ? reading : undefined;
  const ioSelection = landingMoon === 'io' ? observation?.site : undefined;
  const markedSpot = useMemo<MoonSpot | undefined>(
    () => ioSelection ? { id: 'io', normal: ioNormal(ioSelection) } : savedSpot,
    [ioSelection, savedSpot],
  );
  const marked = observation?.visible ? observation.site : undefined;
  useEffect(() => {
    if (!reading?.visible || reading.arriving) return;
    const timer = window.setTimeout(()=>setReading(prev=>prev===reading ? {...prev,visible:false} : prev), 4500);
    return () => window.clearTimeout(timer);
  },[reading]);
  const [controls] = useState(headsetControls);
  // A short-lived row belongs to the view where it was requested. Never
  // let an ordinal spoken in another view operate a hidden destination.
  const [picker, setPicker] = useState<string>();

  const [table,setTable]=useState<{session:typeof session; frame:ReturnType<typeof eclipseVisit>['frame']; offset:Vector3; paused:boolean}>();
  const eclipse = session && !virtual && table?.session===session && focusId==='europa' && !rhythm ? table : undefined;
  const transit = pass ? (pass.paused ? 'Paused. ' : 'Playing. ') + pass.status +
    (pass.trace ? ' Selected shadow: ' + (pass.trace === 'io' ? 'Io' : 'Europa') + '. Its path is emphasized while it hits Jupiter.' : '') : '';
  const [clock]=useState(()=>new ResonanceClock());
  useEffect(() => clock.keepTidePair(activeTidePair), [clock, activeTidePair]);
  const callisto = useSyncExternalStore(clock.subscribe, clock.comparingCallisto);
  const pace=useSyncExternalStore(clock.subscribe,clock.pace);
  const gesture=useSyncExternalStore(clock.subscribe,clock.gesture);
  const countable = !!lineup || overviewGravity || tidalView;
  const tideSound = useTideSound(!!session && countable && !signal, stella === 'on' || stella === 'connecting', false);
  // Keep the same counted clock overhead on a surface visit and across
  // temporary exhibits, even while the orbit markers are hidden.
  useEffect(()=>{ if (!rhythm) clock.clearLap(); },[rhythm,clock]);
  useEffect(() => {
    if (overviewGravity) return clock.followMeetings(pair => setGravity(active => active && pair));
  }, [clock, overviewGravity]);
  const alignment=useSyncExternalStore(clock.subscribe,clock.snapshot);
  useEffect(()=>{if(!rhythm){clock.release();clock.setPace('normal-speed');}},[clock,rhythm]);
  const visibleOrbits = rhythm ? orbits : 'all';
  const ioDrive = useSyncExternalStore(clock.subscribe, clock.ioDrive);
  const tugsOff = ioDrive !== true;
  useEffect(() => {
    if (!insideIo || visibleOrbits !== 'eccentric') clock.resetForcing();
  }, [clock, insideIo, visibleOrbits]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // The planet whose moons are drawn: the last one visited, so they do not vanish mid-flight on the way out.
  const [moonsOf, setMoonsOf] = useState<string | null>(null);
  // A preview can add Jupiter's moons without disturbing the family
  // being tracked by the room model underneath it.
  const showingJupiterMoons=watchingEuropa || moonsOf==='jupiter';
  const drawsMoons=(id:string)=>id==='jupiter'?showingJupiterMoons:id===moonsOf;
  // The detailed sky is only fetched once somebody asks for it.
  const [skyWanted, setSkyWanted] = useState(false);
  const spaceDim = useRef(1);
  const spot = useRef<Mesh>(null);
  const spotMaterial = useRef<MeshBasicMaterial>(null);
  // True once the viewer has dragged the room view somewhere, so there is a way to put it back.
  const [moved, setMoved] = useState(false);

  // The viewer moves with the origin, so scaling the origin scales the viewer.
  useEffect(() => {
    const group = origin.current;
    if (!group) return;
    group.add(camera);
    return () => void group.remove(camera);
  }, [camera]);


  const placeControl = (panel:Mesh, fixed=false) => {
    const opacity = fixed ? 1 : controls.opacity;
    panel.visible = flightRef.current.placed && opacity > .03;
    (panel.material as MeshBasicMaterial).opacity = opacity;
    panel.pointerEvents = opacity > .35 ? 'auto' : 'none';
  };

  // Re-place the system in front of the viewer whenever a session starts or ends.
  useLayoutEffect(() => {
    const flight = flightRef.current;
    flight.earthView = undefined;
    flight.orbitFramed = false;
    flight.orbitGoal = undefined;
    skyOffset.identity();
    flight.placed = false;
    flight.awaitedId = null;
    flight.readyToPlace = initialPose();
    flight.provisional = null;
    statusRef.current.placed = false;
    statusRef.current.tracked = false;
    if (system.current) system.current.visible = false;
  }, [session, skyOffset, statusRef]);

  useEffect(() => {
    const status = statusRef.current;
    status.mounted = true;
    note('scene loaded');
    return () => { status.mounted = false; };
  }, [statusRef]);

  // The aggregate stereo camera can be offset from the physical head.
  // Use the midpoint in tracking space for both placement and interaction.
  const trackedHead = (target = new Vector3()) => {
    const eyes = xr.getCamera().cameras;
    return session && eyes.length === 2
      ? target.copy(eyes[0].position).lerp(eyes[1].position, .5)
      : target.copy(camera.position);
  };

  const heading = () => forward.set(0, 0, -1).applyQuaternion(camera.quaternion);

  /** Starts the flight itself, once the destination's place is known. */
  const takeOff = (body: Body | null) => {
    const flight = flightRef.current;
    flight.awaitedId = null;
    flight.orbitGoal = undefined;
    copyView(flight.now, flight.from);
    flight.leavingId = flight.targetId;
    flight.leavingThen.copy(flight.leavingNow.copy(flight.to.focus));
    flight.leavingOffset.subVectors(flight.from.focus, flight.leavingThen);
    flight.regrip = true;
    flight.fromDarkness = flight.darkness;
    flight.elapsed = 0;
    controls.collapse();
    controls.show((reducedMotion ? 0 : FLIGHT_SECONDS) + 3);
    if (body) {
      flight.targetId = body.id;
      flight.to.scale = focusScale(body.radius);
      flight.to.turn.copy(flight.from.turn);
      // Keep the planet inside the upward gaze that selected it. The visitor
      // retains head tracking throughout the transition.
      if(ascent && body.id===focusId)flight.to.anchor.copy(trackedHead()).addScaledVector(ascent.direction,FOCUS_PLACEMENT.distance);
      else if(lookout&&body.id!=='earth')flight.to.anchor.copy(trackedHead()).addScaledVector(heading(),FOCUS_PLACEMENT.distance);
      else anchorInFront(trackedHead(), heading(), session ? FOCUS_PLACEMENT : PREVIEW_FOCUS_PLACEMENT, flight.to.anchor);
      flight.toDarkness = SKY_DARKNESS;
    } else {
      flight.targetId = 'sun';
      flight.to.scale = UNITS_PER_METER;
      flight.to.turn.copy(flight.homeTurn);
      flight.to.anchor.copy(flight.home);
      flight.toDarkness = 0;
    }
    flight.arrivingThen.copy(flight.to.focus.copy(bodyPosition(flight.targetId)));
    // Everything drawn at the destination is something not to fly through, the destination included:
    // the flight ends beside it, and must not cut through it to get there.
    const family = body ? body.parentId ?? body.id : null;
    const drawn = [...BODIES, ...MOON_BODIES.filter((moon) => moon.parentId === family && getMoonPosition(moon.id))]
      .map((other) => ({ centre: positionOf(other), radius: other.radius }));
    flight.inTheWay = hazardsFor(flight.from, flight.to, trackedHead(flight.head), drawn);
    arcAround(flight.from, flight.to, flight.head, flight.inTheWay, flight.arc);
  };

  /** Fly to a body, or back to the room view when no body is given. */
  const flyTo = (body: Body | null, instant = false, requestedDive?: OceanStop, originClouds?: CloudFlight) => {
    const flight = flightRef.current;
    if (!flight.placed) return false;
    if (!body) setMoved(false);
    if (launchView && body?.id!==launchView.id) saveSky(undefined);
    diameters.close();
    setCue(undefined);
    setComparison(undefined);
    setExhibit(undefined);
    setReading(undefined);
    setIoFlex(false);
    setCutIo(false);
    setInfrared(false);
    setDisplayedIR(false);
    setLanding(undefined);setLunar(undefined);
    flight.earthView = undefined;
    setField(undefined);
    if (overviewGravity && body && followsPull(gravity, body.id)) setTides(true);
    else if (!body || !resonant(body.id)) setTides(false);
    setPass(undefined);
    setTable(undefined);
    if(!focusId || !body || (body.id!=='jupiter' && !resonant(body.id)))setOrbits('all');
    if (body) setMoonsOf(body.parentId ?? body.id);
    setPin(undefined);
    setVisit(body && { id: body.id, session, dive: requestedDive, cloudOrigin: originClouds });
    // A moon is only given a place once its planet's moons are drawn, a frame or two from now.
    // A linked surface or lesson owns the final heading and skips transit.
    // Install its target now so a late moon position cannot restart the flight.
    if (!instant && body?.parentId && !getMoonPosition(body.id)) { flight.awaitedId = body.id; flight.awaitedFrames = 0; }
    else takeOff(body);
    return true;
  };

  const focusCloudMoon = (id: Companion) => {
    if (!clouds?.sky) return false;
    clouds.command('hover', heading());
    return flyTo(BODY_BY_ID.get(id)!, false, undefined, clouds);
  };

  const setPortraitHeat = (portraitHeat: boolean) =>
    setComparison(current => current && { ...current, portraitHeat });
  const compareTides = () => {
    if (!session || !flyTo(BODY_BY_ID.get('jupiter')!)) return false;
    const flight = flightRef.current;
    const direction = heading();
    const yaw = Math.atan2(-direction.x, -direction.z);
    const turn = flight.to.turn.clone().invert().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw));
    setComparison({session,turn,portraitHeat: fromRow && comparisonHere?.portraitHeat});
    if (!rhythm) setOrbits('eccentric');
    return true;
  };
  const openSky=(restore?:Observatory,greenwich=false,ceiling=false,exact=false)=>{
    if(!session||!flyTo(BODY_BY_ID.get('earth')!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=restore && virtual ? restore.yaw : Math.atan2(-direction.x,-direction.z);
    const model=restore??new Observatory(!greenwich&&earthPin?.session===session?siteFromNormal(earthPin.normal):undefined);
    model.yaw=yaw;
    model.room=!virtual;
    if(restore){
      if(exact)model.setRunning(false);
      else model.tick();
    }else model.ceiling=ceiling;
    saveSky(undefined);
    setExhibit({session,section:model,anchor:trackedHead().clone(),right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return 'Opening the Earth observatory at '+model.place+'. Wait for the sky.';
  };
  const launchSky=(id:string,stop=false)=>{
    const body=BODY_BY_ID.get(id);
    if(!lookout||!body||!lookout.up.some(b=>b.id===id))return 'That body is below the horizon. Stay in the sky.';
    const route=virtual && !reducedMotion ? skyAscent(lookout,id,heading(),stop) : undefined;
    if(!flyTo(body))return 'Wait for placement.';
    if(route)skyOffset.copy(flightRef.current.to.turn).invert().multiply(route.stars);
    saveSky({session,model:lookout,id,route});
    if(route)return ascentDescription(route,body.name);
    return 'Flying to '+body.name+'. Say “return to my sky” to follow the clock or “restore my launch moment” to rewind.';
  };
  const returnSky=(exact=false)=>{
    if(!observed || !launchView)return;
    const path=ascent ?? launchView.returnPath;
    const flight=flightRef.current;
    if(!path || exact || !virtual || reducedMotion || path.descending || flight.awaitedId ||
      flight.targetId!==launchView.id || visiting || surface || active || (!ascent && flight.elapsed<FLIGHT_SECONDS))
      return openSky(observed,false,false,exact);
    if(!ascent){
      // A moved model behind the original sightline would pass through the
      // viewer on a straight interpolation. Use the instant return there.
      const head=trackedHead();
      if(flight.to.anchor.clone().sub(head).dot(path.direction)<=0)return openSky(observed);
      flight.head.copy(head);
    }
    const route=descend(path);
    saveSky({...launchView,route});
    controls.show(6);
    return ascentDescription(route,skyTitle(launchView.id));
  };
  const holdAscent=(held:boolean)=>{
    if(!ascent || !launchView)return;
    const route={...ascent,stop:false,held};
    saveSky({...launchView,route});
    controls.show();
    return ascentDescription(route,skyTitle(launchView.id));
  };
  const openBlueDot=(query?:string)=>{
    if(!session||!flyTo(BODY_BY_ID.get('earth')!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const anchor=anchorInFront(trackedHead(),direction,{distance:1.55,drop:.04});
    const model=new BlueDot(reducedMotion);
    if(query)restoreStudy(model,query);
    setExhibit({session,section:model,anchor,right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return 'Opening A Pale Blue Dot. Wait for the model.';
  };
  const openApproach=(pair:MeetingPair='inner',query?:string)=>{
    const link=query?readMeeting(query):undefined;
    const double=query?readDouble(query):undefined;
    if(query&&!link&&!double)return;
    if(!session||!flyTo(BODY_BY_ID.get('jupiter')!,true))return;
    holdTravel();takeTap();setHoveredId(null);setOrbits('all');
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const anchor=anchorInFront(trackedHead(),direction,{distance:1.55,drop:.04});
    const model=new JovianApproach(link?.pair??pair,reducedMotion);
    setExhibit({session,section:model,anchor,right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    void model.load(link,double);
    controls.show();
    if(double)return shadowIntro;
    return 'Opening the dated Jupiter encounter. Wait for orbital data.';
  };
  const openEncounter=(query?:string)=>{
    if(!session||!flyTo(BODY_BY_ID.get('neptune')!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const anchor=anchorInFront(trackedHead(),direction,{distance:1.55,drop:.04});
    const model=new Encounter(reducedMotion);
    if(query)restoreStudy(model,query);
    setExhibit({session,section:model,anchor,right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return 'Opening Voyager 2 at Neptune. Wait for the model.';
  };
  const sunsetSite=focusId==='earth' && session && earthPin?.session===session ? siteFromNormal(earthPin.normal) : undefined;
  const openEarthStudy=(study:'gaia'|'sunsets'|'solargraph',site?:ReturnType<typeof siteFromNormal>)=>{
    if(!session||!flyTo(BODY_BY_ID.get('earth')!,true))return false;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const anchor=trackedHead().clone();
    anchor.y+=.078;
    setExhibit({session,section:study==='gaia' ? new StarDance(reducedMotion) : study==='solargraph' ? Sunsets.northernSky(reducedMotion) : new Sunsets(reducedMotion,site),anchor,right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return true;
  };
  const openYear=(query?:string,origin: Seasons['origin']='uranus',upright=false,ringed=false,coast=false,lunar?:number)=>{
    if(!session||!flyTo(BODY_BY_ID.get(origin)!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const anchor=anchorInFront(trackedHead(),direction,{distance:1.55,drop:.04});
    const model=new Seasons(reducedMotion,origin,upright,ringed);
    if(coast)model.stand();
    if(lunar)model.moveMoon(lunar);
    if(query)restoreStudy(model,query);
    setExhibit({session,section:model,anchor,right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    if(model.lunar)return 'Opening lunar tides. '+model.reading;
    return 'Opening a year on '+model.name+'. Wait for the model.';
  };
  const openDescent=(query='')=>{
    if(!session||!flyTo(BODY_BY_ID.get('venus')!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const model=new Descent(reducedMotion);
    model.restoreBalloon(query);
    // Enter a stationary lookout in VR. An explicit play action can start the descent.
    if(virtual)model.paused=true;
    model.room=!virtual;
    setExhibit({session,section:model,anchor:trackedHead().clone(),right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return 'Opening Venus descent. Wait for the probe view.';
  };
  const openLunar=(query?:string,stop?:ShadowStop)=>{
    if(!session||!flyTo(BODY_BY_ID.get('earth')!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const model=new LunarShadow(reducedMotion,virtual,query);
    if(stop)model.visit(stop,true);
    setExhibit({session,section:model,anchor:trackedHead().clone(),right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return 'Opening the March 2025 lunar eclipse. Wait for scene confirmation.';
  };
  const openDawn=(site:'equator'|'prokofiev'|'shackleton'='equator')=>{
    const lunar=site==='shackleton';
    if(!session||!flyTo(BODY_BY_ID.get(lunar?'moon':'mercury')!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const model=new Dawn(reducedMotion,lunar);
    model.headset=true;model.room=!virtual;
    if(site==='prokofiev')model.changeSite(true);
    setExhibit({session,section:model,anchor:trackedHead().clone(),right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    if(site!=='equator')return model.brief();
    return 'Opening the double sunrise. Wait for the terrain.';
  };
  const openOcean=(body:Sea, entering=false, stop:OceanStop='ice')=>{
    if(!virtual && !entering) {
      if (diveEntry) {
        controls.show();
        return 'Only the visitor can enter. Select “'+diveEntry+'” or go back.';
      }
      if (spaceOn || active || journey.active || !session) return 'Choose Go to space first, then ask to dive again.';
      if (!flyTo(BODY_BY_ID.get(body)!,false,stop)) return;
      controls.show(4.5);
      return 'The moon is in the room. Only the visitor can enter the ocean. Invite them to select the star.';
    }
    if(!session||!flyTo(BODY_BY_ID.get(body)!,true))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const model=new Dive(body,reducedMotion,true);
    model.arrive(stop);
    setExhibit({session,section:model,anchor:trackedHead().clone(),right:new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),yaw});
    controls.show();
    return 'Opening '+model.title+'. Wait for arrival.';
  };
  const openPlumes=(message='',exposure?: Exposure)=>{
    if(!session || !flightRef.current.placed)return;
    if((focusId!=='enceladus'||active) && !flyTo(BODY_BY_ID.get('enceladus')!))return;
    holdTravel();takeTap();setHoveredId(null);
    const direction=heading();
    const yaw=Math.atan2(-direction.x,-direction.z);
    const right=new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const anchor=anchorInFront(trackedHead(),direction,{distance:1.24,drop:0});
    const model=new Plumes(reducedMotion,virtual,true);
    if(exposure)model.photograph(exposure);
    const answer=message?model.command(message,()=>{}):undefined;
    setExhibit({session,section:model,anchor,right,yaw});
    controls.show();
    return answer??'Opening Enceladus plumes.';
  };
  const openSection=(message='',trace?:Trace)=>{
    if(!session || !flightRef.current.placed)return;
    if(focusId!=='jupiter' && !flyTo(BODY_BY_ID.get('jupiter')!))return;
    holdTravel();
    takeTap();
    setHoveredId(null);
    const head=trackedHead();
    const anchor=anchorInFront(head,heading(),{distance:1.24,drop:.04});
    const right=new Vector3(head.z-anchor.z,0,anchor.x-head.x).normalize();
    const model=new JupiterSection(reducedMotion);
    if(trace)model.traceMoon(trace);
    else if(message)model.command(message,()=>{});
    setExhibit({session,section:model,anchor,right,yaw:Math.atan2(-right.z,right.x)});
    controls.show();
    if(model.trace)return model.brief();
    return 'Opening Jupiter’s cutaway. Wait for the model.';
  };
  const openBennu = (site = false) => {
    if (!session || !flightRef.current.placed) return false;
    holdTravel();
    takeTap();
    const {anchor,yaw} = placePhoto(trackedHead(),heading());
    const right = new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const model = new Bennu();
    if (site) model.aim(true);
    const spot = asteroid?.spot ?? display?.spot ?? (surface ? titanSpot(surface.anchor,trackedHead()) : undefined);
    setExhibit({session,rock:model,anchor,right,yaw,spot});
    controls.show(3);
    return true;
  };
  const openSignal=()=>{
    if(!session || !flightRef.current.placed)return false;
    const head=trackedHead();
    const anchor=anchorInFront(head,heading(),{distance:1.5,drop:.06});
    const right=new Vector3(head.z-anchor.z,0,anchor.x-head.x).normalize();
    setExhibit({session,model:new Signal(),anchor,right,yaw:Math.atan2(-right.z,right.x)});
    setHoveredId(null);
    takeTap();
    controls.show(4);
    return true;
  };
  function openDetector() {
    if (!session || !flightRef.current.placed || surface || drive.flight) return false;
    holdTravel();
    openMiniature(roomDragonfly(trackedHead(),heading()), 'dragns');
    return true;
  }
  function showCraft(){
    if(!session || focusId!=='titan'||surface||!flightRef.current.placed)return false;
    openMiniature(roomDragonfly(trackedHead(),heading()), craft && mark?.model === craft ? mark.part : undefined);
    return true;
  }
  function openMiniature(model: RoomCraft, part?: CraftPart) {
    setCraftId(n=>n+1);
    setCraftStatus('loading');
    setExhibit({session,craft:model});
    setMark(part ? {model,part} : undefined);
    setHoveredId(null);
    takeTap();
    controls.show(2);
  }
  function stepToMarker() {
    if (!surface?.dune || signal || surface.anchor.motion !== 'ground' || byVehicle) return false;
    const {anchor,previous} = stepToDune(surface.anchor, trackedHead(), surface.dune);
    setLanding({...surface, anchor, dune:undefined, trail:[...(surface.trail ?? []),previous]});
    controls.show(3);
    return true;
  }
  function previousDune() {
    const last = surface?.trail?.at(-1);
    if (!surface || !last) return false;
    const anchor = titanAnchor('titan',trackedHead(),heading(),last);
    setLanding({...surface,anchor,dune:undefined,trail:surface.trail?.slice(0,-1)});
    controls.show(3);
    return true;
  }
  function inspectDragonfly(part?: CraftPart){
    if(!surface)return showCraft();
    if (surface.site === 'kraken' && !signal && !photo) {
      const head = trackedHead();
      const step = stepToDragonfly(titanAnchor('titan', head, heading()), head);
      if (!step) return false;
      const coast = { spot: titanSpot(surface.anchor, head), clock: surface.clock,
        paused: surface.paused, shower: surface.shower, departure: surface.departure };
      if (part) setMark({model:step.anchor,part});
      setLanding({ session, site:'titan', ...step, coast, fromMap:surface.fromMap,
        clock:{value:0}, paused:reducedMotion });
      controls.show(2);
      return true;
    }
    if(!selectable || byVehicle)return false;
    const step=stepToDragonfly(surface.anchor,trackedHead());
    if(!step)return false;
    if (part) setMark({model:step.anchor,part});
    setLanding({...surface,...step,dune:undefined});
    controls.show(2);
    return true;
  }
  function stepAround(direction: -1 | 1) {
    if (drive.flight || !surface?.previous || surface.anchor.motion !== 'ground' || signal || photo) return false;
    const anchor = circleDragonfly(surface.anchor, trackedHead(), direction);
    if (component) setMark({ model: anchor, part: component });
    setLanding({ ...surface, anchor });
    controls.show(2);
    return true;
  }
  function leaveDragonfly(){
    if(!surface?.previous)return false;
    if (surface.coast) {
      const {spot, ...state} = surface.coast;
      const anchor = titanAnchor('kraken',trackedHead(),heading(),spot);
      setLanding({session,site:'kraken',anchor,fromMap:surface.fromMap,...state});
      controls.show(3);
      return true;
    }
    const anchor=titanAnchor('titan',trackedHead(),heading(),surface.previous);
    setLanding({...surface,anchor,previous:undefined});
    controls.show(2);
    return true;
  }
  function openEclipse(head=trackedHead(), direction=heading(), link?: string) {
    if (!session) return false;
    const yaw=Math.atan2(-direction.x,-direction.z);
    const {anchor, frame} = eclipseVisit(head,direction,link);
    const europa=BODY_BY_ID.get('europa')!;
    if (!flyTo(europa,true)) return false;
    setOrbits('all');
    flightRef.current.elapsed = FLIGHT_SECONDS;
    const paused=!!link || reducedMotion;
    if(virtual) setLunar({session,anchor,moving:false,eclipse:{frame,paused}});
    else {
      const view=flightRef.current.to;
      view.scale=.62;
      view.turn.setFromAxisAngle(new Vector3(0,1,0),yaw-.27)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),1.05));
      const offset=new Vector3().fromArray(europaObserver(anchor.cruise)).multiplyScalar(europa.radius);
      setTable({session,frame,offset,paused});
    }
    return true;
  }
  function pauseEclipse(paused:boolean) {
    if(eclipse)setTable({...eclipse,paused});
    if(visiting?.eclipse)setLunar({...visiting,eclipse:{...visiting.eclipse,paused}});
  }
  function riseFromMoon() {
    const view=origin.current;
    if (!session || !view || !canLift || !visiting || lift || session.visibilityState !== 'visible') return false;
    const id=visiting.anchor.id;
    const center=getMoonPosition(id), rotation=getMoonOrientation(id);
    if (!center || !rotation || !resonant(id)) return false;
    const head=trackedHead();
    const facing=heading().clone();
    const spot=saveMoonView(id,view.localToWorld(head.clone()),facing.clone().applyQuaternion(view.quaternion),center,rotation,BODY_BY_ID.get(id)!.radius);
    const route=moonLift(spot,view,head,facing,center,rotation,BODY_BY_ID.get('jupiter')!.radius);
    if (!rhythm) {
      const offset=center.clone().sub(bodyPosition('jupiter'));
      clock.restoreSnapshot(liftPhase(id,offset,jupiterTilt),undefined,.5);
      if(!sharedSky?.paused && !reducedMotion) clock.release();
      setOrbits('eccentric');
    }
    // Ease an angular-size comparison back to the illustrated model
    // during the first metre of ascent, before any orbit lines appear.
    if (jupiterDisk?.natural) jupiterDisk.toggle(false);
    visiting.anchor.steer(false,facing);
    setGravity(undefined);
    setComparison(undefined);
    setReading(undefined);
    setLunar({...visiting,moving:false,marker:undefined,lift:route,liftHeld:false});
    controls.show(3);
    return true;
  }
  function returnFromLift(){
    if (!lift || !visiting) return false;
    const anchor=moonSite(lift.spot.id,trackedHead(),heading(),lift.spot);
    setLunar({...visiting,lift:undefined,anchor});
    controls.show(3);
    return true;
  }
  function pauseLift(held:boolean) {
    if (lift && visiting) setLunar({...visiting,liftHeld:held});
  }
  const visitMoon = (id: Companion) => {
    if (!virtual || !session || !flyTo(BODY_BY_ID.get(id)!)) return false;
    // A linked pin carries the original heading and the clock the visitor
    // just controlled on the globe. A fresh pick must use its own location.
    const linked = linkedPin && linkedPin.spot === markedSpot && linkedPin.pose?.id === id ? linkedPin.pose : undefined;
    setLunar({
      session, anchor:linked ? linked.enter(trackedHead(),heading()) : moonSite(id,trackedHead(),heading(),launchSpot ?? markedSpot), moving:false,
      display: linked, shared: linked ? linkedPin?.shared : undefined,
      ioOrigin: id === 'io' ? ioSelection : undefined,
    });
    return true;
  };
  function confirmMoonStep() {
    return visiting?.marker && !visiting.moving ? stepToSpot(visiting.marker) : false;
  }
  function visitTideSite(site: TideSite) {
    return stepToSpot(tideNormal(site)) ? tideArrival(site) : 'Wait for the landing to finish.';
  }
  function stepToSpot(mark: Vector3) {
    if (portal || lift || !visiting || !origin.current) return false;
    const id = visiting.anchor.id;
    const center = getMoonPosition(id);
    const rotation = getMoonOrientation(id);
    if (!center || !rotation) return false;
    const {anchor,previous} = stepOnMoon(id,origin.current,trackedHead(),mark,
      center,rotation,BODY_BY_ID.get(id)!.radius);
    setLunar({...visiting,anchor,moving:false,marker:undefined,trail:[...(visiting.trail ?? []),previous]});
    return true;
  }
  function undoMoonStep() {
    if (!visiting || lift) return false;
    if (visiting.marker) {
      setLunar({...visiting,marker:undefined});
      return true;
    }
    const last = visiting.trail?.at(-1);
    if (!last) return false;
    const anchor = moonSite(last.id,trackedHead(),new Vector3(0,0,-1),last);
    setLunar({...visiting,anchor,moving:false,trail:visiting.trail?.slice(0,-1)});
    return true;
  }
  const steerMoon = (moving:boolean) => {
    if (portal || lift || !visiting || !visiting.anchor.steer(moving,heading())) return false;
    setLunar({...visiting,moving,marker:undefined});
    return true;
  };
  const waitForShore = (shore:ShoreRequest) => {
    if (!photographic || coastReady()) return false;
    setExhibit(prev => ({
      session, shore,
      previous:prev && prev.session===session ? ('shore' in prev ? prev.previous : prev) : undefined,
    }));
    takeTap();
    controls.show();
    return true;
  };
  const land = (site:TitanSite, restore = false, passage?: Passage, fromMap?: Landing['fromMap']) => {
    if (!virtual || !session || !flightRef.current.placed) return false;
    if (site==='kraken' && waitForShore({kind:'landing', restore, passage, fromMap})) return true;
    setExhibit(undefined);
    controls.show(3);
    setLunar(undefined);
    const head=trackedHead();
    // Re-anchor to the current physical pose, even if the visitor moved
    // while inspecting the model. Preserve wave phase across unmounts.
    const previous = restore && saved?.site === site ? saved : undefined;
    note(site === 'kraken' ? 'Surface: Kraken Mare' : 'Surface: Titan dunes');
    setLanding({
      session, site, anchor: titanAnchor(site, head, heading(),previous?.anchor,passage),
      fromMap: fromMap ?? previous?.fromMap ?? surface?.fromMap,
      trail: previous?.trail,
      departure: passage && surface?.anchor.mare ? titanSpot(surface.anchor, head) : previous?.departure,
      paused: previous?.paused ?? (site===surface?.site?surface.paused:reducedMotion),
      shower:previous?.shower ?? (site===surface?.site?surface.shower:undefined),
      clock: previous?.clock ?? (site===surface?.site?surface.clock:{value:0}),
    });
    setHoveredId(null);
    takeTap();
    return true;
  };
  function stageMoon(link: NonNullable<ArSceneProps['moonLink']>, head?: Vector3, direction?: Vector3) {
    if (!session || !flyTo(BODY_BY_ID.get(link.id)!, true)) return false;
    flightRef.current.elapsed = FLIGHT_SECONDS;
    const frame = link.frame();
    if (virtual) {
      setLunar({ session, anchor: link.enter(head ?? trackedHead(), direction ?? heading()), moving: false,
        display: link, shared: { frame, paused: reducedMotion || link.paused } });
    } else {
      const spot = { id: link.id, normal: link.normal };
      aimPin.current = spot;
      setPin({ session, spot, pose: link, shared: { frame, paused: !link.rise || reducedMotion } });
    }
    return true;
  }

  // Native VR enters the shared view directly. Installed room mode
  // first presents Cassini's map and waits for a deliberate visit.
  const linkedLanding = (view: TitanView, head: Vector3, direction: Vector3): Landing => ({
    session, site: view.site, ...enterTitan(view, head, direction),
    paused: view.paused || reducedMotion,
    shower: view.rain ? wetSky : undefined,
    clock: { value: view.seconds },
  });
  const visitMap = () => {
    if (!display || !virtual) return false;
    const site = titanPhotoSite(display.photo);
    if (!site) return false;
    // Stationary on arrival. Do not resume or advance the origin's clock
    // until the visitor has closed the image and returned to that site.
    const fromMap = { display, site: localSite, moon };
    if (site === 'kraken' && display.sharedShore) {
      if (!session || !flightRef.current.placed) return false;
      setExhibit(undefined);
      setLunar(undefined);
      setLanding({ ...linkedLanding(display.sharedShore, trackedHead(), heading()), fromMap });
      setHoveredId(null);
      controls.show(3);
      takeTap();
      return true;
    }
    return land(site, false, site === 'kraken' ? 'headland' : undefined, fromMap);
  };
  const restoreMap = (savedMap: NonNullable<Landing['fromMap']>) => {
    const { display, site, moon } = savedMap;
    // Recenter at the visitor's current physical pose, preserving crop,
    // credits and marker. The texture must report ready after remount.
    setLanding(site);
    setLunar(moon);
    setExhibit({ ...display, photo: { ...display.photo, ...placePhoto(trackedHead(), heading()), status: 'loading' } });
    takeTap();
    controls.show(3);
    return true;
  };
  const stagePass = (stop?: TransitStop) => {
    setExhibit(undefined);
    setLanding(undefined);setLunar(undefined);
    if (focusId !== 'jupiter' && !flyTo(BODY_BY_ID.get('jupiter')!)) return false;
    const flight = flightRef.current;
    const right = flight.barRight.clone().applyQuaternion(flight.now.turn.clone().invert());
    setOrbits('all');
    setPass({id:++passCounter.current,session,site:passSite,...transitFrame(right),stop,paused:!stop && reducedMotion,status:'Preparing the alignment.'});
    return true;
  };
  function transitView(onIce: boolean, trace?: Caster) {
    if (!pass || !session || active) return;
    if (onIce && !virtual) {
      controls.show(3);
      return spaceOn ? 'Return to the marked spot before watching from the ice.'
        : 'Choose Go to space first, then ask to watch from Europa. Keep the room model.';
    }
    if (onIce !== !!passSite) {
      const site = onIce ? transitSite(trackedHead(), heading()) : undefined;
      setPass(prev => prev?.id === pass.id ? { ...prev, site, trace } : prev);
      controls.show(3);
    }
    return onIce ? 'Watching the same transit from the ice on Europa. Look up toward Jupiter.'
      : 'Viewing the same transit from outside. The gold cone starts at the viewing site.';
  }
  const openPass = () => stagePass();
  const setPassPaused = (paused:boolean) => setPass(prev=>prev && {...prev,paused,stop:undefined});

  function cloudCommand(action: CloudAction) {
    if (!session || !virtual) {
      controls.show();
      return 'Only the visitor can enter space. Choose Go to space or return to the marked spot, then ask again.';
    }
    if (hasCloudFlight(action)) {
      if (clouds?.world === action) return clouds.brief();
      if (!flyTo(BODY_BY_ID.get(action)!, true)) return 'Wait for the model to appear.';
      setOrbits('all');
      setPicker(undefined);
      setExhibit({session, clouds:new CloudFlight(trackedHead(),heading(),reducedMotion,action)});
      controls.show();
      return 'Opening a stationary view among the illustrated clouds of ' + cloudNames[action] + '. Wait for confirmation.';
    }
    if (!clouds) return 'Open the clouds first.';
    if (action === 'back') {
      back();
      return 'Back to ' + clouds.name + '.';
    }
    if (!clouds.command(action,heading())) return clouds.moving ? 'Already flying.' : 'Look toward the horizon first.';
    setExhibit({session,clouds});
    controls.show();
    return clouds.brief();
  }

  const openIce = (pan=false,study=false,chapter?:RingStop) => {
    if (!session || (!virtual && (!pan && !study && !chapter || spaceOn))) return;
    const view = new RingVisit(reducedMotion);
    view.pan=pan;
    if(study)view.openStudy();
    if(chapter)visitRing(view,chapter);
    view.tabletop=!virtual;
    view.change = () => setExhibit(prev => prev && 'ice' in prev && prev.ice === view
      ? {...prev,departure:view.ready?undefined:prev.departure} : prev);
    const dir = heading();
    const yaw=Math.atan2(-dir.x,-dir.z);
    const departure = !reducedMotion && surface?.anchor.mare && !signal ? {
      site:surface,
      direction:new Vector3(-Math.sin(yaw),0,-Math.cos(yaw)).applyQuaternion(surface.anchor.turn),
    } : undefined;
    if(departure)view.fromShore();
    else if(!pan && !study && !chapter && !reducedMotion)view.flyIn();
    setExhibit({session,ice:view,anchor:trackedHead(),yaw,departure});
    controls.show();
    return view;
  };

  function pinFlight() {
    if (!visiting?.shared || lift || rhythm || portal) return false;
    const pose = { ...moonPose(visiting.anchor.id, visiting.anchor.cruise), ...jupiterDisk?.display };
    const spot = { id: pose.id, normal: pose.normal };
    aimPin.current = spot;
    setPin({ session, spot, pose, shared: visiting.shared });
    return true;
  }

  const returnToRoom = () => {
    // An opaque scene hides the space dome. Revealing it just to
    // fade it out would cover passthrough on the first frame back.
    if (!nativeVR && skyGroup.current?.visible === false) flightRef.current.space = 0;
    if (dive || ice || clouds || (display?.previous && 'clouds' in display.previous)) setExhibit(undefined);
    pinFlight();
    // A hidden flight must never resume when space is selected again.
    setLanding(undefined);
    setLunar(undefined);
    if (pass?.site) setPass(prev => prev && {...prev,site:undefined});
    setSpace(null);
    setPicker(undefined);
    controls.show();
    note('Space: back to room');
  };

  // Runs after the planets have moved this frame and before the panels are laid out.
  const flightStep = useMemo(() => flightClock(), []);
  useFrame(({ gl, camera: viewer }, delta, frame: XRFrame | undefined) => {
    const travelStep = flightStep(frame, delta);
    const flight = flightRef.current;
    if (!origin.current || !system.current) return;
    // The point sky needs neither a tracked position nor a texture fetch.
    // Read the XR mode synchronously while React catches up to session start.
    if (gl.xr.isPresenting && (!flight.placed || gl.xr.getSession() !== session) && skyGroup.current) {
      const vr = store.getState().mode === 'immersive-vr';
      skyGroup.current.visible = vr;
      if (vr) {
        sky.opacity.value = 1;
        if (stars.current) stars.current.opacity = 1;
        spaceDim.current = 0;
      }
    }
    // The first stereo frame can arrive before React receives the XR
    // session. Never show the flat preview at its old room coordinates.
    if (gl.xr.isPresenting && gl.xr.getSession() !== session) {
      flight.placed = false;
      statusRef.current.placed = false;
      system.current.visible = false;
      return;
    }
    // The app can be opened before the headset is worn. A provisional
    // placement keeps three-degree-of-freedom devices usable. When real
    // tracking arrives, align the room once without restarting the lesson,
    // clock, or flight. Hands and eyes share the corrected reference space.
    const provisional = flight.provisional;
    if (session && provisional && flight.placed && gl.xr.isPresenting) {
      const space = gl.xr.getReferenceSpace();
      const pose = space && frame?.getViewerPose(space);
      if (!pose || pose.emulatedPosition || session.visibilityState !== 'visible') {
        provisional.frames = 0;
      } else if (++provisional.frames >= SETTLE_FRAMES) {
        const facing = new Vector3(0, 0, -1).applyQuaternion(new Quaternion().copy(pose.transform.orientation));
        facing.y = 0;
        if (facing.lengthSq() > 1e-4) {
          const turn = new Quaternion().setFromUnitVectors(provisional.forward, facing.normalize());
          const offset = new Vector3().copy(pose.transform.position).sub(provisional.head.applyQuaternion(turn));
          gl.xr.setReferenceSpace(space.getOffsetReferenceSpace(new XRRigidTransform(offset, turn)));
          flight.provisional = null;
          statusRef.current.tracked = true;
          controls.show(4.5);
          note('room aligned to first tracked head pose');
        }
      }
    }
    if (!flight.placed) {
      let head = viewer.position;
      let direction = heading();
      if (session) {
        if (!gl.xr.isPresenting) return;
        const space = gl.xr.getReferenceSpace();
        const pose = space ? frame?.getViewerPose(space) : null;
        const visible = session.visibilityState === 'visible';
        const tracked = pose != null && !pose.emulatedPosition && visible;
        statusRef.current.tracked = tracked;
        // Only the room can realign a provisional anchor when tracking arrives.
        if (!flight.readyToPlace(pose, visible, delta, !nativeVR)) {
          if (visible && frame?.session === session) stageRoomMap(gl);
          return;
        }
        // The renderer's aggregate camera can sit at one eye. Anchor
        // both the room and the controls to the viewer's central pose.
        if (pose) {
          head = new Vector3().copy(pose.transform.position);
          direction = new Vector3(0,0,-1).applyQuaternion(new Quaternion().copy(pose.transform.orientation));
        } else head = trackedHead();
        if (!tracked && !nativeVR) {
          const flat = new Vector3(direction.x, 0, direction.z);
          if (flat.lengthSq() < 1e-6) flat.set(0, 0, -1);
          flight.provisional = { head: head.clone(), forward: flat.normalize(), frames: 0 };
        }
      }
      const arrival = session && (!linkedPath || linkedPath === '/') &&
        !moonLink && !eclipseLink && !titan && !lesson;
      if(arrival)arrivalTurn(direction,bodyPosition('saturn'),flight.homeTurn);
      else flight.homeTurn.identity();
      live.arrival=arrival&&!reducedMotion?0:2;
      anchorInFront(head, direction, arrival ? ARRIVAL_PLACEMENT : session ? ROOM_PLACEMENT : PREVIEW_PLACEMENT, flight.home);
      flight.bar.copy(anchorInFront(head, direction, BAR, flight.barTarget));
      flight.targetId = 'sun';
      flight.to.scale = UNITS_PER_METER;
      flight.to.turn.copy(flight.homeTurn);
      flight.to.anchor.copy(flight.home);
      flight.toDarkness = 0;
      flight.space = 0;
      flight.elapsed = FLIGHT_SECONDS;
      flight.placed = true;
      statusRef.current.placed = true;
      note(!session ? 'solar system placed on the page'
        : flight.provisional ? 'provisional room placement, waiting for head tracking'
        : 'solar system placed in the room');
      controls.show(4.5);
      if (session && moonLink) {
        flight.now.turn.identity();
        stageMoon(moonLink, head, direction);
        system.current.visible = false;
        return;
      }
      if (session && eclipseLink) {
        openEclipse(head,direction,eclipseLink);
        system.current.visible = false;
        return;
      }
      if (session && titan) {
        flight.now.turn.identity();
        flyTo(BODY_BY_ID.get('titan')!,true);
        flight.elapsed = FLIGHT_SECONDS;
        if (virtual) {
          const visit = linkedLanding(titan, head, direction);
          setLanding(visit);
          if (titan.inspection?.part) setMark({model: visit.anchor, part: titan.inspection.part});
        } else if (titan.inspection) {
          openMiniature(roomDragonfly(head, direction, titan.inspection), titan.inspection.part);
        } else if (linkedCoast) {
          // The installed shell opens in passthrough. Keep the room visible
          // and present the Cassini coast model with its route stopped.
          const view = photoView('aerial', head, direction);
          if (view) setExhibit({session, photo: view, sharedShore:titan});
        }
        system.current.visible = false;
        return;
      }
      if (session && lesson) {
        // Wait for a tracked pose before placing the lesson. Skip the
        // flight from the Sun and let the moon meshes mount before reveal.
        flight.now.turn.identity();
        if (lesson.lineup) { compareTides(); setPortraitHeat(lesson.portraitHeat); }
        else {
          flyTo(BODY_BY_ID.get(lesson.target)!,true);
          // Open the orbit gaps relative to the visitor's initial bearing.
          // Turn the whole model once. Leave the eyes and tracking alone.
          const yaw = Math.hypot(direction.x, direction.z) < 1e-6 ? 0 : Math.atan2(-direction.x, -direction.z);
          flight.to.turn.setFromAxisAngle(new Vector3(0, 1, 0), yaw)
            .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), .64));
        }
        if (!lesson.lineup && lesson.target === 'jupiter') {
          frameOrbits(flight.to, head, jupiterTilt)(0, true);
          flight.orbitFramed = true;
        }
        setOrbits(lesson.circular ? 'circular' : 'eccentric');
        setAcceleration(lesson.acceleration);
        setGravity(lesson.gravity);
        setTides(lesson.tides);
        setField(lesson.tideSource);
        setIoFlex(lesson.flex);
        setCutIo(lesson.insideIo);
        if (lesson.ioForcing) clock.setForcing(lesson.ioForcing.driven, lesson.ioForcing.fraction);
        if (lesson.site) {
          setReading({site: lesson.site, visible: true, turn: ioTurn(lesson.site.index), arriving: true, instant: true});
        }
        clock.restoreSnapshot(lesson.phase, lesson.elapsed, lesson.pace, lesson.callisto);
        flight.elapsed = FLIGHT_SECONDS;
        system.current.visible = false;
        return;
      }
      system.current.visible = true;
    }

    // If a moon is never drawn, the flight goes to where its planet is rather than never leaving.
    if (flight.awaitedId && (getMoonPosition(flight.awaitedId) || ++flight.awaitedFrames > 120)) takeOff(BODY_BY_ID.get(flight.awaitedId) ?? null);

    if (ascent && !reducedMotion && !flight.awaitedId) {
      if(session?.visibilityState==='visible')
        flight.elapsed=skyTravelTime(ascent,flight.elapsed,travelStep,FLIGHT_SECONDS);
      if(ascent.stop && flight.elapsed===FLIGHT_SECONDS*stopProgress)holdAscent(true);
    } else flight.elapsed = reducedMotion ? FLIGHT_SECONDS : Math.min(flight.elapsed + travelStep, FLIGHT_SECONDS);
    const progress = easeInOut(flight.elapsed / FLIGHT_SECONDS);
    // The destination keeps orbiting during and after the flight, and the view follows it. The start of
    // the flight is carried along with it, or the destination would drift sideways on its way in.
    flight.to.focus.copy(bodyPosition(flight.targetId));
    if(eclipse) flight.to.focus.x+=.23;
    // Face the pin toward the initial viewer once, when the rotating mesh
    // has mounted. Walking around the globe must still give real parallax.
    if (linkedPin && aimPin.current === linkedPin.spot) {
      const rotation = getMoonOrientation(linkedPin.spot.id);
      if (rotation) {
        const normal = linkedPin.spot.normal.clone().applyQuaternion(rotation);
        flight.to.turn.setFromUnitVectors(normal, trackedHead().clone().sub(flight.to.anchor).normalize());
        aimPin.current = null;
      }
    }
    if (flight.dragging || flight.targetId !== 'earth') flight.earthView = undefined;
    const earth = flight.earthView;
    if (earth && progress === 1) {
      // Rotate the model around its anchor. Keep the original viewing
      // direction so leaning or walking around the globe still works.
      const sun = Math.atan2(-flight.to.focus.x, -flight.to.focus.z);
      earth.goal.setFromAxisAngle(guideHead.set(0, 1, 0), earth.yaw - sun);
      if (reducedMotion) flight.to.turn.copy(earth.goal);
      else flight.to.turn.rotateTowards(earth.goal, Math.min(1.45 * delta, .12));
      if (realSky.current) skyOffset.copy(flight.to.turn).invert().multiply(realSky.current.quaternion);
    }
    // Open the teaching plane once on arrival. Head movements, counted
    // laps, pair changes and return flights must never re-aim the model.
    // Seen edge on, the two shadow paths can eclipse each other.
    // Tilt the model about its anchor, leaving head tracking untouched.
    const model = overviewGravity || (pass && !passSite && !active);
    if (!rhythm && !pass) flight.orbitFramed = false;
    else if (model && flight.dragging) flight.orbitFramed = true;
    if (!model || lift || launchSpot || flight.dragging || flight.targetId !== 'jupiter') {
      flight.orbitGoal = undefined;
    } else if (progress === 1) {
      if (!flight.orbitFramed) {
        flight.orbitFramed = true;
        flight.orbitGoal = frameOrbits(flight.to, trackedHead(), jupiterTilt, pass ? 'transit' : undefined);
      }
      if (flight.orbitGoal) {
        if (flight.orbitGoal(travelStep, reducedMotion)) flight.orbitGoal = undefined;
        if (realSky.current) skyOffset.copy(flight.to.turn).invert().multiply(realSky.current.quaternion);
      }
    }
    const guide = inspecting && !active && marked && reading?.turn;
    const map=ioMap.current;
    if(guide && map && progress===1 && !flight.dragging){
      const eyes=xr.getCamera().cameras;
      if(eyes.length===2)guideHead.copy(eyes[0].position).lerp(eyes[1].position,.5);
      else guideHead.copy(viewer.position);
      const arrived=guide(map,flight.to,guideHead,delta,reducedMotion || reading.instant,heading());
      // Do not carry the background sky around the visitor during an
      // automated turn. Keep the offset when manual manipulation resumes.
      if(realSky.current)skyOffset.copy(flight.to.turn).invert().multiply(realSky.current.quaternion);
      if(arrived && reading.arriving)setReading({...reading,arriving:false});
    }
    if (flight.elapsed < FLIGHT_SECONDS) {
      // A moon that is no longer drawn has no place; the flight leaves from where it last was.
      const leaving = BODY_BY_ID.get(flight.leavingId);
      if (leaving && (!leaving.parentId || getMoonPosition(leaving.id))) flight.leavingNow.copy(positionOf(leaving));
      const inStep = smooth(Math.min(Math.max((progress - 0.25) / 0.5, 0), 1));
      flight.from.focus.copy(flight.leavingNow).add(flight.leavingOffset)
        .addScaledVector(drift.subVectors(flight.to.focus, flight.arrivingThen).sub(flight.leavingNow).add(flight.leavingThen), inStep);
    }
    const direct = ascent && flight.targetId===focusId && !flight.awaitedId;
    const view = direct
      ? climb(ascent,flight.to,flight.head,flight.elapsed/FLIGHT_SECONDS,flight.now)
      : flightView(flight.from, flight.to, progress, flight.arc, flight.head, flight.now);
    if(direct && ascent.descending && flight.elapsed===0){
      openSky(observed);
      return;
    }
    if(direct && !ascent.descending && flight.elapsed>=FLIGHT_SECONDS)
      saveSky(prev=>prev?.route===ascent?{...prev,returnPath:ascent,route:undefined}:prev);
    // The route was planned with everything where it was at take-off; this keeps it clear of what has moved since.
    if (!direct && flight.elapsed < FLIGHT_SECONDS) {
      // It lets go over the last of the flight, so the arrival is exactly where the viewer was promised.
      const needed = keepClear(scenePosition(view, flight.head, viewerNow), flight.inTheWay, neededNudge)
        .multiplyScalar(1 - smooth(Math.max((progress - 0.85) / 0.15, 0)));
      flight.nudge.lerp(needed, 1 - Math.exp(-travelStep * 30));
      view.focus.add(flight.nudge);
    } else {
      flight.nudge.set(0, 0, 0);
    }
    originForView(view, origin.current.position);
    origin.current.quaternion.copy(view.turn).invert();
    if (row.current) row.current.position.copy(bodyPosition('jupiter'));
    system.current.visible = !sizePair && !globe && !clouds && !ice && !photo && !rock && !ground && !signal && !showingCraft;
    if(surface && !signal){
      const before=surface.anchor.motion;
      const a=surface.anchor;
      const blocked=!a.mare && nearLander(a.x,a.z);
      advanceTitan(a, travelStep);
      if(before!==a.motion || (!a.mare && blocked!==nearLander(a.x,a.z)))setLanding({...surface});
      const observer = chase && airborne ? airborne : a;
      if (chase && airborne) followScout(a, chase, airborne);
      origin.current.position.copy(observer.position);
      origin.current.quaternion.copy(a.turn);
      if (titanSound.enabled) {
        trackedHead(soundEye).applyQuaternion(a.turn).add(observer.position);
        soundOrientation.multiplyQuaternions(a.turn, camera.quaternion);
        titanSound.update(soundEye.x, soundEye.y, soundEye.z, soundOrientation,
          a.mare, surface.clock.value, session?.visibilityState !== 'visible',rainfall(surface.shower,surface.clock.value),byVehicle?drive.motion:undefined);
      }
    }
    if(ground && (portal || departure)){
      origin.current.position.copy(ground.anchor.position);
      origin.current.quaternion.copy(ground.anchor.turn);
    }
    // The real sky keeps its place against the planets, so it turns and tips with them.
    if(realSky.current){
      if(ice)realSky.current.quaternion.setFromAxisAngle(roomUp,ice.yaw);
      else realSky.current.quaternion.copy(view.turn).multiply(skyOffset);
    }
    live.scale = ground && !signal ? 1 : view.scale;
    if (lunarAnchor) {
      const id = lunarAnchor.id;
      const rotation = getMoonOrientation(id);
      const center = getMoonPosition(id);
      if (rotation && center) {
        if(lift && visiting){
          const jupiter=bodyPosition('jupiter');
          const dt=visiting.liftHeld || session?.visibilityState!=='visible' ? 0 : delta;
          live.scale=lift.update(origin.current,center,rotation,jupiter,dt,reducedMotion);
          realSky.current?.quaternion.copy(lift.frozenSky);
          if(ambient.current)ambient.current.intensity=.24+.46*lift.ink;
          if(lift.done){
            // Adopt the final moving miniature directly. A second flight
            // here would ease in from the pre-landing model and jump.
            lift.finish(origin.current,flight.to,jupiter);
            copyView(flight.to,flight.now);
            skyOffset.copy(origin.current.quaternion).multiply(lift.frozenSky);
            flight.targetId='jupiter';
            flight.elapsed=FLIGHT_SECONDS;
            flight.awaitedId=null;
            setVisit({id:'jupiter',session});
            setPin({session,spot:lift.spot});
            setLunar(undefined);
            controls.show(3);
          }
        }else{
          if(ambient.current)ambient.current.intensity=.24;
          live.scale = lunarAnchor.update(origin.current,center,rotation,BODY_BY_ID.get(id)!.radius,delta);
          realSky.current?.quaternion.copy(origin.current.quaternion).invert();
        }
      }
    }
    live.up.set(0, 1, 0).applyQuaternion(origin.current.quaternion);
    origin.current.scale.setScalar(live.scale);

    // The buttons stay put while the viewer looks around, and drift back in
    // front once the viewer has turned or walked away from them.
    const head = trackedHead(roomHead);
    if(portal && head.distanceTo(portal.head)>SAFE_SPOT.radius) setExhibit(undefined);
    else if (waiting) {
      // Only resolve in the original session and mode. Use the current
      // tracked pose and the same safe spot as an immediate arrival.
      const request = waiting.shore;
      const outside = spaceOn && Math.hypot(head.x-flight.spot.x,head.z-flight.spot.z)>SAFE_SPOT.radius;
      if (session?.visibilityState!=='visible' || outside ||
          (request.kind==='window' ? !canPreview : !virtual)) {
        setExhibit(waiting.previous);
      } else if (coastReady()) {
        if(request.kind==='window') previewWorld('kraken',request.guided);
        else land('kraken',request.restore,request.passage,request.fromMap);
      }
    }
    if (visiting) {
      origin.current.localToWorld(moonEye.copy(head));
      const jupiter = BODY_BY_ID.get('jupiter')!;
      jupiterDisk?.update(moonEye, positionOf(jupiter), jupiter.radius, delta, reducedMotion);
    }
    const ideal = anchorInFront(head, heading(), BAR, barIdeal);
    // Looking steeply down, at the buttons themselves, gives no reliable heading; leave them be.
    // A level gaze can still mean a controller is aiming at the microphone.
    const aimingMic = !!aimedControl && 'mic' in aimedControl && aimedControl.mic === true;
    controls.update(forward.y, delta, reducedMotion, !!session, !!surface || !!lunarAnchor || !!clouds, byVehicle, aimingMic);
    if (book.visible && controls.opacity < .03) book.close();
    if (chapter && (controls.opacity < .03 || session?.visibilityState !== 'visible')) setChapter(undefined);
    if (picker && (!compact || controls.opacity < .03)) setPicker(undefined);
    if (surface?.browsing && controls.opacity < .03) setLanding({ ...surface, browsing: false });
    const level = forward.setY(0).lengthSq() > 0.1;
    const turned = toBar.copy(flight.barTarget).sub(head).setY(0).angleTo(forward) > BAR_SLACK.angle;
    if (level && (turned || ideal.distanceTo(flight.barTarget) > BAR.distance + BAR_SLACK.distance || Math.abs(ideal.y - flight.barTarget.y) > BAR_SLACK.distance / 2)) {
      flight.barTarget.copy(ideal);
    }
    flight.bar.lerp(flight.barTarget, reducedMotion ? 1 : 1 - Math.exp(-delta * 5));
    // To the viewer's right: for a level heading (x, 0, z) that is (-z, 0, x).
    toBar.copy(flight.bar).sub(head).setY(0).normalize();
    flight.barRight.set(-toBar.z, 0, toBar.x);

    flight.darkness = flight.fromDarkness + (flight.toDarkness - flight.fromDarkness) * progress;
    // A grab or a flight always takes precedence over the short reveal.
    if (flight.dragging || flight.targetId!=='sun' || reducedMotion) live.arrival=2;
    else live.arrival=Math.min(2, live.arrival+Math.min(.08,delta));
    live.radiusBoost = visiting || ascent ? 0 : ROOM_RADIUS_BOOST * (1 - flight.darkness / SKY_DARKNESS) * smooth(Math.min(1,live.arrival/.85));
    // One cyclopean size for both eyes, including the touch and ray targets.
    // Pinching back toward tabletop scale restores the wider system.
    const local = focused && !active && !visiting && !surface && !ascent && !lineup && !pass && !eclipse && !sizePair;
    const pull = local ? smooth(Math.max(0,Math.min(1, (view.scale / focusScale(focused.radius) - 1.1) / 1.9))) : 1;
    const reveal = 1 - (1 - pull) * (flight.darkness / SKY_DARKNESS);
    live.background.begin(reveal,scenePosition(view,head,viewerNow),null,1.4);
    if (reveal < 1) {
      for (const body of BODIES) {
        if (body.id !== family)
          live.background.place(body.id,positionOf(body),body.radius + (body.id === 'sun' ? 0 : live.radiusBoost));
      }
    }
    if (!focusId && flight.elapsed >= FLIGHT_SECONDS && moonsOf) setMoonsOf(null);
    // Full space only holds on the viewer's spot: step off it and the room comes back.
    const fade = reducedMotion ? 1 : delta / SPACE_FADE_SECONDS;
    flight.space = Math.min(Math.max(flight.space + Math.min(Math.max((spaceOn ? 1 : 0) - flight.space, -fade), fade), 0), 1);
    const strayed = Math.hypot(head.x - flight.spot.x, head.z - flight.spot.z);
    if (spaceOn) {
      // The star dome can fade to passthrough. Solid terrain cannot, so
      // leave a surface on the first step out of the existing safe spot.
      const away = strayed > SAFE_SPOT.radius - (space.away ? .05 : 0);
      if (away && (localSite || moon || passSite || ice || clouds || (display?.previous && 'clouds' in display.previous))) {
        flight.space = 0;
        returnToRoom();
      } else if (away !== space.away) setSpace({session, away});
    }
    const immersion = nativeVR || (!!portal && !!aperture) ? 1 : flight.space * (1 - roomReveal(strayed));
    const skyOpacity = (globe || rock || showingCraft || eclipse) && !virtual ? immersion : flight.darkness + (1 - flight.darkness) * immersion;
    sky.opacity.value = ice?.ice.tabletop && !virtual ? 0 : skyOpacity;
    if (stars.current) stars.current.opacity = flight.darkness / SKY_DARKNESS * (1 - immersion);
    if (skyGroup.current) skyGroup.current.visible = !canyon && year?.coast===undefined && !dance && !sunsets && !lookout && !descent && !dawn && !shadowReplay?.crater && !dive && !(ice?.ice.tabletop && !virtual) && !clouds && (!ground || !!departure || !!signal) && skyOpacity > 0.002;
    // Keep the room's lightweight point sky. Drawing the invisible
    // galaxy can force a first texture upload during the return to AR.
    if (realSky.current) realSky.current.visible = immersion > 0;
    spaceDim.current = 1 - immersion;
    // A ring on the floor marks the spot, and stays lit to show the way back to it.
    if (spot.current && spotMaterial.current) {
      spot.current.visible = year?.coast===undefined && !lookout && !descent && !dawn && !shadowReplay?.crater && !dive && !clouds && !ice && !surface && !lunarAnchor && flight.space > 0.002;
      spot.current.position.set(flight.spot.x, 0.01, flight.spot.z);
      spotMaterial.current.opacity = flight.space * 0.6;
    }

    // A headset measures the clip range in metres. On a flat screen three.js
    // ignores the origin's scale for the view, so the range is in scene units.
    const unit = session ? 1 : view.scale;
    const near = lunarAnchor ? .16 : CLIP_RANGE_METERS[0] * unit;
    const far = (dawn||descent||shadowReplay?.crater)&&virtual?210000:dive?140:plumes && virtual ? 72000 : lunarAnchor ? 250 / live.scale : CLIP_RANGE_METERS[1] * unit;
    if ('near' in viewer && (viewer.near !== near || viewer.far !== far)) {
      viewer.near = near;
      viewer.far = far;
      viewer.updateProjectionMatrix();
    }
  }, -1);

  // Moons that are no longer drawn have no place; one kept from an earlier visit would send a flight astray.
  useEffect(() => () => {
    if (moonsOf && moonsOf!=='jupiter') for (const moon of getMoonsByPlanet(moonsOf)) forgetMoonPosition(moon.id);
  }, [moonsOf]);
  useEffect(()=>()=>{
    if(showingJupiterMoons)for(const moon of getMoonsByPlanet('jupiter'))forgetMoonPosition(moon.id);
  },[showingJupiterMoons]);

  const focused = focusId ? BODY_BY_ID.get(focusId) : undefined;
  // While visiting a planet or one of its moons, that planet's moons can be chosen too.
  const [cue, setCue] = useState<string[]>();
  const chartOpen = session && !active && !pass && !rhythm && !visiting && !surface && !focused?.parentId;
  useEffect(() => {
    if (!cue) return;
    const timer = window.setTimeout(() => setCue(undefined), orbitDuration);
    return () => window.clearTimeout(timer);
  }, [cue]);
  const pointed = chartOpen ? cue ?? (hoveredId ? [hoveredId] : []) : [];
  const family = focused ? focused.parentId ?? focused.id : null;
  const tappable = sizePair || ascent || eclipse || lineup || lunarAnchor || surface || active ? [] : family ? [...(pass && focused ? [focused] : BODIES), ...MOON_BODIES
    .filter(moon => moon.parentId === family && (!rhythm || resonant(moon.id)) && (!pass || moon.id==='io' || moon.id==='europa'))
    .map(moon => pass && moon.id === 'io'
      ? {...moon, radius: transitRadius(moons.find(m=>m.id==='io')!.diameter)}
      : moon)] : BODIES;
  /** One step back: from a moon to its planet, from anything else to the room. */
  const leaveGravity = () => {
    clock.clearPullStop();
    setAcceleration(false);
    setGravity(undefined);
    controls.show();
  };
  function flyCanyon(action:CanyonAction){
    if(!photo?.relief)return;
    if(!photo.relief.grid)return 'Wait for the Mars relief to load.';
    const relief=photo.relief.marks.length ? photo.relief : suggestedCrossing(photo.relief);
    if(!melasPair(relief))return 'Select a different second point on the relief first.';
    if(!virtual)return 'The map stays in the room. Enter full VR and select the route there, or use Fly this route after leaving XR.';
    if(action==='enter'){
      const flight=new MelasFlight(relief,trackedHead(),heading());
      changePhoto({...photo,relief,canyon:flight,credits:false});
      controls.show(6);
      return flight.brief();
    }
    if(!canyon)return;
    if(action==='back'){back();return 'Returned to the relief with both pins.'}
    canyon.command(action);
    if(action!=='read')changePhoto({...photo});
    return canyon.brief();
  }
  const back = (toReport = false) => {
    if (!toReport && chapter && !book.visible) {
      if (entryStop !== undefined) setEntryStop(undefined);
      else setChapter(undefined);
      controls.show();
      return true;
    }
    if (!toReport && plumes?.leavePhoto()) { controls.show(); return true; }
    if (waiting) { setExhibit(waiting.previous); controls.show(); return true; }
    if(book.visible){book.close();return true;}
    if (diameters.close()) return true;
    if(observed&&!active&&!visiting&&!surface&&!pass&&!lineup&&!rhythm&&!toReport)return !!returnSky();
    if(ice?.ice.study?.paired){ice.ice.study.showBoth(false);controls.show();return true;}
    if(ice?.ice.plate){ice.ice.leavePlate();controls.show();return true;}
    if(ice?.ice.tracing){ice.ice.trace(false);controls.show();return true;}
    if(ice?.ice.diagram && !ice.ice.tabletop){ice.ice.setPan(false);controls.show();return true;}
    if(shadowReplay && (shadowReplay.crater||shadowReplay.loading||shadowReplay.view.perspective==='earth')){
      shadowReplay.show('space');controls.show();return true;
    }
    if(year?.leaveExperiment()){controls.show();return true;}
    if (portal?.world === 'kraken' && portal.site.fromMap) return restoreMap(portal.site.fromMap);
    if (globe || ice || portal || clouds) {
      setExhibit(undefined);
      controls.show();
      return true;
    }
    if (photo && !toReport && 'instrument' in photo.image && photo.image.instrument === 'disr-descent') {
      if (photo.detail) { changePhoto({...photo,detail:undefined}); return true; }
      if (photo.image.id === 'huygens-low') return showPhoto('huygens-descent');
    }
    if (photo?.roverOrigin && !toReport) return showPhoto(photo.roverOrigin.id, photo.fromReport);
    if(photo?.pebbles && !toReport){
      changePhoto({...photo,pebbles:false});
      controls.show();
      return true;
    }
    if(photo?.descentOrigin && !toReport) return showPhoto(photo.descentOrigin);
    if(canyon && photo && !toReport){
      changePhoto({...photo,canyon:undefined});
      controls.show();
      return true;
    }
    if (photo?.flyby && !toReport) {
      changePhoto({...photo, flyby:undefined, status:'loading'});
      controls.show();
      return true;
    }
    if (browsing) { dismissPicker(); return true; }
    if (overviewGravity && gravity && !cloudOrigin) { leaveGravity(); return true; }
    if (craft || photo || rock) {
      const savedSpot = asteroid?.spot ?? display?.spot;
      if (savedSpot && localSite && !localSite.saved) {
        const anchor = titanAnchor(localSite.site, trackedHead(), heading(), savedSpot);
        setLanding({...localSite, anchor, browsing:false});
      }
      setExhibit(display?.previous);
      controls.show();
      return true;
    }
    if(signal){
      if(signal.model.inspect)signal.model.toggleInspect();
      else setExhibit(undefined);
      controls.show();
      return true;
    }
    if(lift)return returnFromLift();
    if (visiting) {
      const id = visiting.anchor.id;
      const center = getMoonPosition(id);
      const rotation = getMoonOrientation(id);
      const view = origin.current;
      if (!pinFlight() && center && rotation && view) {
        const eye = view.localToWorld(trackedHead().clone());
        const direction = heading().clone().applyQuaternion(view.quaternion);
        const spot = saveMoonView(id,eye,direction,center,rotation,BODY_BY_ID.get(id)!.radius);
        setPin({session,spot});
      }
      // The model can still be interpolating from an old orbital position
      // when the visitor leaves a short visit. Finish in the current frame
      // and bring the moon in front of the actual tracked head.
      const flight = flightRef.current;
      flight.elapsed = FLIGHT_SECONDS;
      anchorInFront(trackedHead(),heading(),FOCUS_PLACEMENT,flight.to.anchor);
      setLunar(undefined);
      controls.show(3);
      return true;
    }
    if (chase) { drive.watch(true); controls.show(); return true; }
    if (byVehicle)return leaveDragonfly();
    if (surface?.dune) { setLanding({...surface,dune:undefined}); return true; }
    if (previousDune()) return true;
    if (surface?.fromMap) return restoreMap(surface.fromMap);
    if (surface) { setLanding({...surface, saved:true}); controls.show(3); return true; }
    if (eclipse) return flyTo(BODY_BY_ID.get('europa')!);
    if (passSite) { transitView(false); return true; }
    if (pass) { setPass(undefined); return true; }
    if (lineup) { setComparison(undefined); controls.show(); return true; }
    if (fromRow) return compareTides();
    if (cloudOrigin && session && flyTo(BODY_BY_ID.get('jupiter')!,true)) {
      if (overviewGravity) {
        // Restore the orbital framing behind the clouds before the next
        // ordinary moon visit. Keep head tracking in the current pose.
        const flight = flightRef.current;
        if (visit?.cloudTurn) {
          flight.to.turn.copy(visit.cloudTurn);
          flight.elapsed = FLIGHT_SECONDS;
          if (realSky.current) skyOffset.copy(flight.to.turn).invert().multiply(realSky.current.quaternion);
        }
        leaveGravity();
        setOrbits('all');
        clock.release();
      }
      trackedHead(cloudOrigin.anchor);
      setExhibit({session,clouds:cloudOrigin});
      controls.show(3);
      return true;
    }
    return flyTo(focused?.parentId ? BODY_BY_ID.get(focused.parentId) ?? null : null);
  };
  // Resolve the surface feature on press. Release may come several frames later.
  const targetAt = (id:string, point:Vector3, normal?:Vector3):Tap => {
    if(id==='earth'&&chartOpen&&focusId==='earth'){
      const map=scene.getObjectByName('Earth map');
      if(map)return {id,earthNormal:map.worldToLocal(point.clone()).normalize()};
    }
    if (pickMoon && id === pickMoon) {
      const rotation = getMoonOrientation(id);
      if (normal) return {id,spot:{id:pickMoon,normal}};
      if (rotation) return {id,spot:moonSpot(pickMoon,point,bodyPosition(id),rotation)};
    }
    const map=ioMap.current;
    if (id==='io' && inspecting && map) {
      const viewer=camera.getWorldPosition(viewerPosition);
      return {id,site:contacts.pick(map,point,viewer,live.scale)};
    }
    return {id};
  };
  const pan = useRef<{start: NonNullable<PhotoView['detail']>; center: NonNullable<PhotoView['detail']>} | undefined>(undefined);
  const [bandReading,setBandReading] = useState<RingContact>();
  const ringId=chartOpen && (focusId==='saturn'||focusId==='uranus') ? focusId : null;
  const ringPointer=useMemo(()=>{
    if(!ringId)return null;
    const token={};
    return {
      id:ringId as typeof ringId,
      leave:()=>clearAim(token),
      move:(point:Vector3)=>setAim(point,token),
      press:(band:RingContact)=>holdTap({id:ringId,band}),
    };
  },[ringId]);
  const tap = ({id,shadow,cloudHit,tideSite,tideMap,dial,diameter,earthNormal,site,spot,detail,band,record,part,seconds,section:area}:Tap) => {
    if (book.visible) { book.close(); return; }
    if (shadow) {
      if (pass?.id === shadow.pass && passSite === shadow.site) transitView(false, shadow.caster);
      return;
    }
    if (cloudHit && galilean(id)) {
      void cloudHit.visible.then(visible => {
        if (visible && session?.visibilityState === 'visible' && controlsRef.current?.clouds === cloudHit.flight)
          focusCloudMoon(id);
      });
      return;
    }
    if (tideMap && visiting) {
      if (surfaceMap && (id === 'jupiter' || resonant(id))) mapSite?.selectDot(id === 'jupiter' ? undefined : id);
      return;
    }
    if (id === 'tide-site') {
      if (jupiterDisk?.tideVisible) {
        if (tideSite) visitTideSite(tideSite);
        else jupiterDisk.toggleTide(false);
      }
      return;
    }
    if (sizePair || diameter) {
      if (sizePair && diameter && (diameter===sizePair.a.id || diameter===sizePair.b.id)) {
        const target=BODY_BY_ID.get(diameter);
        if (target) flyTo(target);
      }
      return;
    }
    if(approach){
      if(id==='approach-seek' && seconds!==undefined)approach.seek(seconds);
      return;
    }
    if(portrait){
      if(id==='dot-photo')portrait.step(1);
      return;
    }
    if(encounter){
      if(id==='encounter-neptune')encounter.look('neptune');
      if(id==='encounter-triton')encounter.look('triton');
      if(id==='encounter-system')encounter.look('system');
      return;
    }
    if(dance){
      if(id==='gaia')dance.focus();
      return;
    }
    if(sunsets){
      if(id==='sunset' && seconds!==undefined)sunsets.seek(seconds);
      return;
    }
    if(year){
      if(id.startsWith('season-'))year.select(Number(id.slice(7)));
      return;
    }
    if(lookout){if(id.startsWith('sky-'))launchSky(id.slice(4));return}
    if(shadowReplay){
      if(id==='shadow-moon')shadowReplay.show(shadowReplay.view.perspective==='space'?'earth':'space');
      return;
    }
    if(dive||dawn||descent)return;
    if(earthNormal&&chartOpen&&focusId==='earth'){markEarth({session,normal:earthNormal});controls.show(5);return}
    if(plumes){
      if(id==='enceladus-ice')plumes.tap();
      return;
    }
    if(section){
      if(area)section.tap(area);
      return;
    }
    if (ice?.ice.diagram || canyon) return;
    if (photo?.flyby) {
      if (id==='flyby') controlFlyby(seconds);
      return;
    }
    if(id==='moon-trail' || id==='callisto-track'){
      if(overviewGravity && seconds!==undefined && (id==='moon-trail' || clock.comparingCallisto()))clock.selectSweep(seconds);
      return;
    }
    if (record) {
      if (overviewGravity) clock.revisit(record);
      return;
    }
    if(band){
      if(ringId && id===ringId){
        traceBand(band.ring,ringId,band.feature);
        setBandReading(band);
      }
      return;
    }
    if (rock) {
      if (id === 'bennu') rock.aim(rock.site === 'orbit');
      return;
    }
    if (photo) {
      if (detail && !photo.detail && 'instrument' in photo.image && photo.image.instrument === 'disr-descent' &&
          Math.hypot(detail.x-photo.image.x, 1-detail.y-photo.image.y) < photo.image.radius+.025) {
        showPhoto(photo.image.next);
        return;
      }
      if (photo.relief && detail) {
        const marks = photo.relief.marks.length === 1 ? [...photo.relief.marks, detail] : [detail];
        return changePhoto({...photo, relief:{...photo.relief,marks}});
      }
      if (photo.earth && detail) {
        photo.earth.direct = false;
        photo.earth.value = photo.earth.value > .5 ? 0 : 1;
        return;
      }
      if (photo.rover && detail) return photo.rover.tap(detail,reducedMotion);
      if (photo.coast) {
        if (photo.coast.route && photo.coast.mode !== 'survey' && detail && onReliefMarker(detail, photo.coast.clock.value))
          return showPhoto('survey');
        const seconds = photo.coast.route && detail ? reliefTime(detail) : undefined;
        if (seconds !== undefined) return changePhoto({...photo, coast: seekCoast(photo.coast, seconds)});
        return showPhoto(photo.coast.mode === 'coast' ? 'aerial' : 'coast');
      }
      if (photo.player) return photo.player.run('toggle');
      if (photo.image === apollo && !photo.detail && detail &&
        Math.hypot(detail.x-apollo.focus.x, detail.y-(1-apollo.focus.y)) < .08) {
        const visor = pointOut(photo, 'Find Neil Armstrong');
        if (visor) changePhoto(visor);
        return;
      }
      if (detail) changePhoto({...photo, galaxy:undefined, credits:false, marker: undefined, detail: photo.detail ? undefined : detail});
      return;
    }
    if (spot) {
      if (spot.id === pickMoon && spot.normal.lengthSq() > .99) {
        setPin({session,spot});
        controls.show(5);
      }
      return;
    }
    if ((part || component) && inspected && (id === 'miniature' || id === 'dragonfly')) {
      setMark({ model: inspected, part: component === part ? undefined : part });
      return;
    }
    if(craft){if(id==='miniature')back();return}
    if(id==='dragonfly'){
      if(byVehicle)leaveDragonfly();
      else inspectDragonfly();
      return;
    }
    if(signal){
      if(id==='voyager')signal.model.toggleInspect();
      else if(id==='transmit')signal.model.command('replay');
      controls.show();
      return;
    }
    if (dial) { if (lineup) dial.tap(); return; }
    if (lineup && resonant(id)) {
      if (flyTo(BODY_BY_ID.get(id)!)) {
        setIoFlex(id === 'io' && !lineup.portraitHeat);
        setComparison({...lineup, following:id});
      }
      return;
    }
    if (id==='io' && inspecting) {
      setReading(site ? {site,visible:true} : undefined);
      return;
    }
    // A completed hold already consumed the tap. A quick selection of
    // the active source instead follows it and preserves the comparison.
    if (tideSource && id === tideSource.source) {
      const { source, target } = tideSource;
      if (resonance(source === 'io' ? 'io-flex' : source))
        setField({ target: source, source: target });
      return;
    }
    if (tideMap) {
      if (tidalView && (resonant(id) || id==='jupiter')) {
        if (id===focusId) return;
        resonance(id==='io' ? 'io-flex' : id);
      }
      return;
    }
    if (id===focusId) back();
    else flyTo(BODY_BY_ID.get(id) ?? null);
  };

  /** A poke with an outstretched index finger chooses a body, the same as pointing and pinching. */
  const touchWithFingers = (gl: WebGLRenderer, flight: ReturnType<typeof createFlight>, scale: number) => {
    const frame = gl.xr.getFrame() as XRFrame | null;
    const space = gl.xr.getReferenceSpace();
    if (!session || !frame?.getJointPose || !space) return;
    for (const source of session.inputSources) {
      if (!source.hand) continue;
      const hand = source.handedness;
      const aimToken = FINGER_AIM[hand];
      let touched: Body | null = null;
      let near = false;
      const tracked = POKE_JOINTS.every((name, i) => {
        const joint = source.hand!.get(name);
        const pose = joint && frame.getJointPose!(joint, space);
        if (pose) fingerJoints[i].copy(pose.transform.position);
        return pose != null;
      });
      // Nothing can be chosen mid-flight: the bodies are rushing past the viewer's hands.
      if (tracked && isPoking(fingerJoints) && flight.elapsed >= FLIGHT_SECONDS && !flight.dragging) {
        // Joints come in room metres.
        scenePosition(flight.now, fingerJoints[FINGERTIP], fingertip);
        touched = bodyInReach(fingertip, tappable, positionOf, TOUCH_REACH_METERS * scale, visibleRadius);
        if (inspecting && ioMap.current && (!touched || touched.id==='io'))
          touched = contacts.gap(ioMap.current,fingertip) <= TOUCH_REACH_METERS*scale ? focused! : null;
        near = touched != null || bodyInReach(fingertip, tappable, positionOf, TOUCH_HOVER_METERS * scale, visibleRadius) != null;
      }
      if (near) setAim(fingertip, aimToken);
      else clearAim(aimToken);
      const id = touched?.id ?? null;
      if (id && id !== flight.touching[hand]) tap(targetAt(id,fingertip));
      flight.touching[hand] = id;
    }
  };
  const dropMoon = useCallback(() => {
    const flight = flightRef.current;
    if (!flight.moonGrab) return;
    flight.moonGrab = undefined;
    clock.endScrub();
    flight.regrip = true;
  }, [clock]);
  // One hand on a resonant moon moves the clock. Elsewhere it slides
  // the scene. A second hand always takes over model scale and rotation.
  const radioGrip=useRef({x:0,y:0,yaw:0,pitch:0,hours:0,span:0,zoom:1,moonDistance:0});
  const dragWithHands = (gl: WebGLRenderer, flight: ReturnType<typeof createFlight>) => {
    const frame = gl.xr.getFrame() as XRFrame | null;
    const space = gl.xr.getReferenceSpace();
    if (!frame || !space || flight.grips.size === 0) return;
    // Nothing can be dragged mid-flight, or by a hand that is holding a button.
    const focusedDrag = tidalView && !photo && (flight.moonGrab || pinch.pendingTap?.tideMap || pinch.pendingTap?.id === focusId);
    const canScrub = !signal && !photo && (overviewGravity || lineup || focusedDrag) && flight.grips.size === 1 && !pinch.onButton && flight.elapsed >= FLIGHT_SECONDS;
    if (!canScrub) dropMoon();
    if (pinch.onButton || flight.elapsed < FLIGHT_SECONDS) { flight.regrip = true; return; }
    let first: Grip | null = null;
    let second: Grip | null = null;
    for (const [source, grip] of flight.grips) {
      const pose = frame.getPose(sizePair ? source.targetRaySpace : source.gripSpace ?? source.targetRaySpace, space);
      if (!pose) { cancelTideHold(grip); flight.regrip = true; return; }
      grip.now.copy(pose.transform.position);
      grip.turnNow.copy(pose.transform.orientation);
      if (!grip.placed) { grip.start.copy(grip.now); grip.turnStart.copy(grip.turnNow); grip.placed = true; }
      const moving = grip.now.distanceTo(grip.start) > DRAG_START_METERS
        || (flight.grips.size > 1 && grip.turnNow.angleTo(grip.turnStart) > DRAG_START_TURN);
      if (sizePair) {
        // Handle a comparison locally. Never drag or scrub the hidden orrery.
        const id=pinch.pendingTap?.diameter;
        if (flight.grips.size !== 1 || session?.visibilityState !== 'visible') {
          takeTap();
          flight.dragging=true;
          return;
        }
        if (id && !grip.diameter) {
          // Store an owned axis. The scene's heading vector is reused every frame.
          const right=new Vector3(1,0,0).applyQuaternion(camera.quaternion);
          grip.diameter={id,right,direction:new Vector3(),last:0,lastY:0,up:new Vector3(0,1,0).applyQuaternion(camera.quaternion)};
        }
        const handle=grip.diameter;
        if (!handle) return;
        const {right,direction}=handle;
        const ray=direction.set(0,0,-1).applyQuaternion(grip.turnNow).dot(right)
          -direction.set(0,0,-1).applyQuaternion(grip.turnStart).dot(right);
        const x=grip.now.dot(right)-grip.start.dot(right)+.65*ray;
        const pitch=direction.set(0,0,-1).applyQuaternion(grip.turnNow).dot(handle.up)
          -direction.set(0,0,-1).applyQuaternion(grip.turnStart).dot(handle.up);
        const y=grip.now.dot(handle.up)-grip.start.dot(handle.up)+.65*pitch;
        if (!flight.dragging && !moving && Math.max(Math.abs(ray),Math.abs(pitch))<.08) return;
        flight.dragging=true;
        takeTap();
        diameters.turn(handle.id,(handle.last-x)/1.1);
        diameters.tip(handle.id,(handle.lastY-y)*5);
        handle.lastY=y;
        handle.last=x;
        return;
      }
      // A brief press still travels. Holding the original hit selects its
      // tide even if the moon moves away from the ray as time advances.
      const id = pinch.pendingTap?.id;
      const map = pinch.pendingTap?.tideMap;
      // A map press stays a tap or hold until the ray actually leaves
      // the dot. A wrist turn alone can move it around the entire orbit.
      if (map && id && resonant(id) && canScrub && origin.current) {
        const pointer = frame.getPose(source.targetRaySpace, space);
        if (!pointer || session?.visibilityState !== 'visible' || !map.parent) {
          takeTap();
          pressedButton(true);
          dropMoon();
          return;
        }
        flight.moonGrab ??= grabMapMoon(id, map, origin.current, clock, pointer, pinch.pendingTap?.dial);
        if (flight.moonGrab?.(pointer, false)) {
          grip.tideHold = undefined;
          flight.dragging = true;
          takeTap();
          return;
        }
        if (id === focusId) return;
      }
      if (tidalView && focused && id && id !== focusId && (id === 'jupiter' || resonant(id)) &&
          !flight.dragging && !moving && !browsing && flight.grips.size === 1 && origin.current &&
          session?.visibilityState === 'visible' && grip.turnNow.angleTo(grip.turnStart) < TIDE_HOLD_TURN) {
        const pointer = frame.getPose(source.targetRaySpace, space);
        if (!pointer) { cancelTideHold(grip); return; }
        if (grip.tideHold?.target !== focusId || grip.tideHold.source !== id)
          grip.tideHold = { target: focusId, source: id, since: performance.now() };
        if (performance.now() - grip.tideHold.since >= TIDE_HOLD_MS) {
          const showing = tides && id === (tideSource?.source ?? 'jupiter');
          setTides(!showing);
          setField(!showing && resonant(id) ? { target: focusId, source: id } : undefined);
          takeTap();
          flight.dragging = true;
          if (map && flight.moonGrab) {
            grip.tideHold = undefined;
            return;
          }
          // The observer follows the target. Use the visible globe as
          // the drag ruler, with the source's orbital period.
          const center = origin.current.worldToLocal(bodyPosition(focusId).clone());
          flight.moonGrab = grabFocusedMoon(id === 'jupiter' ? focusId : id, center,
            focused.radius / live.scale, trackedHead(), clock, pointer);
          grip.tideHold = undefined;
          return;
        }
      } else if (grip.tideHold && !moving && flight.grips.size === 1) {
        cancelTideHold(grip);
        return;
      } else grip.tideHold = undefined;
      if (map && flight.moonGrab) return;
      if (canScrub && system.current && origin.current && (flight.moonGrab || (!flight.dragging && pinch.pendingTap))) {
        const pointer = frame.getPose(source.targetRaySpace, space);
        if (!pointer) return;
        if (!flight.moonGrab) {
          if (id === 'callisto-track' && pinch.pendingTap?.seconds !== undefined) {
            flight.moonGrab = grabCallisto(system.current, origin.current, clock, pointer, pinch.pendingTap.seconds);
          } else if (focusedDrag && focusId && focused) {
            const center = origin.current.worldToLocal(bodyPosition(focusId).clone());
            flight.moonGrab = grabFocusedMoon(focusId, center, focused.radius / live.scale, trackedHead(), clock, pointer);
          } else {
            flight.moonGrab = row.current ? grabPortrait(row.current, origin.current, clock, pointer)
              : grabMoon(pinch.pendingTap!.id, system.current, origin.current, clock, pointer);
          }
        }
        if (flight.moonGrab) {
          if (flight.moonGrab(pointer, moving || flight.dragging)) {
            if (!flight.dragging && observation?.turn) setReading({site:observation.site,visible:observation.visible});
            flight.dragging = true;
            takeTap();
          }
          return;
        }
      }
      if (!flight.dragging && moving) {
        if(observation?.turn)setReading({site:observation.site,visible:observation.visible});
        flight.dragging = true;
        flight.regrip = true;
        takeTap();
        if (!focused && !signal) { setMoved(true); controls.show(); }
      }
      if (!first) first = grip;
      else if (!second) second = grip;
    }
    if (!flight.dragging || !first) return;
    if(craft){
      moveCraft(craft,first.now,second?.now,flight.regrip);
      flight.regrip=false;
      return;
    }
    if(globe){
      const model=globe.section;
      if((model instanceof Seasons && model.coast!==undefined)||model instanceof StarDance||model instanceof Sunsets||model instanceof Observatory||(model instanceof Dawn && !model.polar)||model instanceof Dive||model instanceof Descent)return; // Keep the landscape fixed in tracking space.
      const state=radioGrip.current;
      const x=first.now.dot(globe.right),y=first.now.y;
      const span=second?second.now.distanceTo(first.now):0;
      if(flight.regrip){
        Object.assign(state,{x,y,span,yaw:model.target,pitch:model.pitch,zoom:model.zoom,moonDistance:model instanceof Seasons?model.lunar??0:0});
        flight.regrip=false;
      }
      if(model instanceof Seasons && model.lunar && state.moonDistance && !second){
        model.moveMoon(state.moonDistance+(x-state.x)*250);
        return;
      }
      if((model instanceof LunarShadow||model instanceof Plumes||model instanceof BlueDot||model instanceof JovianApproach||model instanceof Encounter||model instanceof Seasons || model instanceof Dawn || (model instanceof JupiterSection && model.trace)) && second && state.span>.025)model.magnify(state.zoom*span/state.span);
      else model.drag(state.yaw+(second ? span-state.span : x-state.x)*3.4,state.pitch+(state.y-y)*3.1);
      return;
    }
    if (asteroid) {
      const model = asteroid.rock;
      const state = radioGrip.current;
      const x = first.now.dot(asteroid.right), y = first.now.y;
      const span = second ? second.now.distanceTo(first.now) : 0;
      if (flight.regrip) {
        model.release();
        model.command('pause');
        Object.assign(state,{x,y,span,yaw:model.yaw,pitch:model.pitch,zoom:model.zoom});
        flight.regrip=false;
      }
      if (second && state.span>.04) model.zoom = Math.max(.7, Math.min(32,state.zoom*span/state.span));
      model.yaw=state.yaw+(x-state.x)*5/model.zoom;
      model.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,state.pitch+(state.y-y)*5/model.zoom));
      return;
    }
    if(signal){
      const state=radioGrip.current;
      const model=signal.model;
      const x=first.now.dot(signal.right);
      const y=first.now.y;
      const span=second?second.now.distanceTo(first.now):0;
      if(flight.regrip){
        Object.assign(state,{x,y,span,yaw:model.yaw,pitch:model.pitch,hours:model.hours,zoom:model.zoom});
        flight.regrip=false;
      }
      if(model.inspect){
        model.yaw=state.yaw+(x-state.x)*6;
        model.pitch=state.pitch+(state.y-y)*6;
        if(second&&state.span>.04)model.zoom=Math.max(.6,Math.min(1.25,state.zoom*span/state.span));
      }else model.seek(state.hours+(x-state.x)*72);
      return;
    }
    if (flight.regrip) {
      // Start again from how the hands are now.
      first.turnStart.copy(first.turnNow);
      second?.turnStart.copy(second.turnNow);
      measureGrab(first.now, second?.now ?? null, 0, flight.grabStart);
      copyView(flight.to, flight.grabView);
      flight.regrip = false;
      return;
    }
    // Rolling both wrists forward or back, about the line between the hands, tips the scene over.
    measureGrab(first.now, second?.now ?? null, 0, flight.grabNow);
    if (second) {
      const axis = flight.grabNow.direction;
      flight.grabNow.roll = sharedRoll(rollAbout(axis, first.turnStart, first.turnNow), rollAbout(axis, second.turnStart, second.turnNow));
    }
    dragView(flight.grabView, flight.grabStart, flight.grabNow, flight.to);
  };

  // After the view has been worked out for this frame.
  useFrame(({ gl }) => {
    if (session?.visibilityState !== 'visible' || passSite || photo || (surface && !signal)) return;
    if (visiting) {
      // Only a press on the map can turn the clock. Never send a surface
      // gesture to the room manipulation code or move the tracked origin.
      const flight = flightRef.current;
      if (!surfaceMap || flight.grips.size !== 1 || !origin.current) return dropMoon();
      const press = pinch.pendingTap;
      if (!flight.moonGrab && !press?.tideMap) return;
      const [source] = flight.grips.keys();
      const space = gl.xr.getReferenceSpace();
      const pose = space && gl.xr.getFrame()?.getPose(source.targetRaySpace, space);
      if (!pose) return;
      if (press?.tideMap && resonant(press.id))
        flight.moonGrab ??= grabMapMoon(press.id, press.tideMap, origin.current, clock, pose);
      if (flight.moonGrab?.(pose, false)) {
        takeTap();
        flight.dragging = true;
      }
      return;
    }
    if (!clouds && !ice && !portal) dragWithHands(gl, flightRef.current);
    if(active || sizePair)return;
    touchWithFingers(gl, flightRef.current, live.scale);
  }, -1);

  // A pinch that ends without having moved is a tap on whatever it began on.
  const tapRef = useRef(tap);
  const terrainTap = useRef<(event: XRInputSourceEvent) => boolean>(() => false);
  const holdTravel = useCallback(() => {
    setExhibit(prev => {
      if(prev && 'photo' in prev && prev.photo.canyon?.moving){
        prev.photo.canyon.command('hold');
        return {...prev,photo:{...prev.photo}};
      }
      if (!prev || !('clouds' in prev)) return prev;
      prev.clouds.command('hover',forward);
      return {...prev};
    });
    setLunar(prev => {
      if(prev?.lift && !prev.liftHeld)return {...prev,liftHeld:true};
      if (!prev?.moving) return prev;
      prev.anchor.steer(false,forward);
      return {...prev,moving:false};
    });
    setLanding(prev => {
      if (!prev || prev.saved || !['flight','landing'].includes(prev.anchor.motion)) return prev;
      return {...prev, anchor: {...prev.anchor, motion:'hover',speed:0,vertical:0}};
    });
  }, []);
  useEffect(() => {
    if (!session) return;
    const flight = flightRef.current;
    // Never continue a powered flight blind. A trigger held across a GPU
    // reset also needs a fresh press before it can select a destination.
    let interrupted = false;
    // A system menu can return focus before the old selectend arrives.
    // Forget the grip as well as its tap, so release cannot start a flight
    // or fall through to an empty-space action.
    const cancelGesture = () => {
      scoutScrub.end();
      dropMoon();
      flight.grips.clear();
      flight.dragging = false;
      takeTap();
      pressedButton(false);
    };
    const lost = () => {
      interrupted = true;
      holdTravel();
      cancelGesture();
    };
    const restored = () => {
      if (interrupted) controls.show(4.5);
      interrupted = false;
    };
    const start = (event: XRInputSourceEvent) => {
      if (interrupted || session.visibilityState !== 'visible') return;
      // Respect a visitor who has already begun manipulating the room.
      flight.provisional = null;
      if (flight.grips.size === 0) { takeTap(); pressedButton(false); flight.dragging = false; }
      dropMoon();
      flight.grips.set(event.inputSource, { start: new Vector3(), now: new Vector3(), turnStart: new Quaternion(), turnNow: new Quaternion(), placed: false });
      flight.regrip = true;
    };
    const end = (event: XRInputSourceEvent) => {
      if (interrupted || session.visibilityState !== 'visible' || !flight.grips.has(event.inputSource)) return;
      dropMoon();
      scoutScrub.end();
      flight.grips.delete(event.inputSource);
      flight.regrip = true;
      if (flight.grips.size > 0) return;
      const id = takeTap();
      if (flight.dragging) controlsRef.current?.section?.changed();
      if (flight.dragging) controlsRef.current?.rock?.changed();
      if (id && !flight.dragging) tapRef.current(id);
      else if (!pinch.onButton && !flight.dragging) {
        if (!terrainTap.current(event)) {
          holdTravel();
          controls.expand();
        }
      }
      flight.dragging = false;
      pressedButton(false);
    };
    // Losing a tracked hand can remove the source without a selectend.
    // Cancel the gesture without treating the loss as a tap.
    const removed = (event: XRInputSourcesChangeEvent) => {
      for (const source of event.removed) {
        if (!flight.grips.delete(source)) continue;
        scoutScrub.end();
        dropMoon();
        takeTap();
        flight.regrip = true;
        if (!flight.grips.size) {
          flight.dragging = false;
          pressedButton(false);
        }
      }
    };
    const visibility = () => {
      if (session.visibilityState !== 'visible') {
        setExhibit(prev=>prev && 'shore' in prev ? prev.previous : prev);
        holdTravel();
        cancelGesture();
      }
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    session.addEventListener('visibilitychange', visibility);
    session.addEventListener('inputsourceschange', removed);
    session.addEventListener('selectstart', start);
    session.addEventListener('selectend', end);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      session.removeEventListener('visibilitychange', visibility);
      session.removeEventListener('inputsourceschange', removed);
      session.removeEventListener('selectstart', start);
      session.removeEventListener('selectend', end);
      cancelGesture();
    };
  }, [session,controls,dropMoon,holdTravel,controlsRef,canvas,scoutScrub]);

  const groundAim = ground && pointAt(ground.anchor, byVehicle);
  const toggleSpace = () => {
    if (spaceOn) return returnToRoom();
    trackedHead(flightRef.current.spot);
    setSkyWanted(true);
    setSpace({ session, away: false });
    note('Space: immersive visits enabled');
  };

  // Always within reach, wherever the viewer has flown or turned. Stella and leaving only make sense in a headset.
  const canPreview=!!session && !nativeVR && !spaceOn && (!active || !!portal) && (!rhythm || focusId==='jupiter') && !pass && !eclipse;
  // Room visitors can look through the radar map without enabling VR.
  // Limit the exception to the matching photo and a ready, reachable sea.
  const radarWindow = !!session && !nativeVR && !spaceOn && display &&
    'instrument' in display.photo.image && display.photo.image.instrument === 'radar' &&
    titanPhotoSite(display.photo) === 'kraken' ? display : undefined;
  const previewWorld=(world:WindowWorld, guided: RouteId | undefined = portal?.guided)=>{
    // Only Outer Worlds follows the whole carousel. Browsing away from
    // another shared chapter leaves its guide behind.
    if (portal && world !== portal.world && guided !== 'outer-worlds') guided = undefined;
    if (!(canPreview || (world === 'kraken' && radarWindow)) || !flightRef.current.placed) return false;
    if(world===portal?.world){
      if(waiting)setExhibit(waiting.previous);
      if (guided !== portal.guided) setExhibit({...portal,guided});
      return true;
    }
    const head=portal?.head ?? trackedHead();
    const direction=heading();
    const yaw=portal?.yaw ?? (Math.hypot(direction.x,direction.z)<.1?0:Math.atan2(-direction.x,-direction.z));
    const facing=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    const pose={session,world,head,yaw,guided};
    setPicker(undefined);
    if(world==='kraken'){
      if(waitForShore({kind:'window',guided}))return true;
      const anchor=titanAnchor('kraken',head,facing);
      const eye=head.clone().applyQuaternion(anchor.turn).add(anchor.position);
      const window=new ShoreWindow(eye);
      const fromMap = radarWindow ? { display: radarWindow } : undefined;
      setExhibit({...pose,world,window,site:{session,site:'kraken',anchor,clock:{value:0},paused:reducedMotion,window,fromMap}});
    }else{
      setSkyWanted(true);
      if(world==='rings'){
        const ice=new RingVisit(reducedMotion);
        if(!reducedMotion){
          ice.approach=.2;
          ice.paused=true;
        }
        ice.change=()=>setExhibit(prev=>{
          if(prev && 'ice' in prev && prev.ice===ice)return {...prev};
          if(prev && 'world' in prev && prev.world==='rings' && prev.room.ice===ice)return {...prev};
          return prev;
        });
        setExhibit({...pose,world,room:{ice,anchor:head,yaw}});
      }else{
        setExhibit({...pose,world,moon:{session,anchor:moonSite('europa',head,facing),moving:false}});
      }
    }
    takeTap();
    controls.show();
    return true;
  };
  const enterWindow=()=>{
    if(!portal || portal.head.distanceTo(trackedHead())>SAFE_SPOT.radius)return;
    const target=portal.world==='kraken'?'titan':portal.world==='rings'?'saturn':'europa';
    if(!flyTo(BODY_BY_ID.get(target)!))return;
    toggleSpace();
    if (portal.guided) {
      const scene = portal.world === 'rings' ? 'ice' : portal.world;
      const index = routes[portal.guided].chapters.findIndex(stop => stop.scene === scene);
      if (index >= 0) journey.joinChapter({id: portal.guided, index});
    }
    const opening=reducedMotion?undefined:{head:portal.head,yaw:portal.yaw};
    if(portal.world==='kraken'){
      portal.window.enter(reducedMotion);
      setLanding(portal.site);
    }else{
      // The sky inside the window is already fully lit.
      flightRef.current.space=1;
      if(opening)setEntry({pose:opening,target:portal.world==='rings'?portal.room.ice:portal.moon.anchor});
      if(portal.world==='rings'){
        if(portal.room.ice.approach < 1)portal.room.ice.paused=false;
        setExhibit({session,...portal.room});
      }
      else setLunar(portal.moon);
    }
    controls.show();
  };
  const setRain=(enabled:boolean)=>{
    if(surface?.anchor.mare)setLanding({...surface,shower:weatherChange(surface.shower,enabled,surface.clock.value,surface.paused||reducedMotion)});
  };
  const pauseSea = (paused:boolean) => {
    if(paused)holdTravel();
    setLanding(prev=>prev && {...prev,paused});
  };
  const titanAction = (action:TitanAction) => {
    if(!surface || drive.flight)return false;
    const before=surface.anchor.motion;
    if(!steerTitan(surface.anchor,action,heading())){
      // A rejected descent above Dragonfly can still brake into hover.
      if(before!==surface.anchor.motion)setLanding({...surface});
      return false;
    }
    setLanding({...surface,previous:undefined,dune:undefined});
    controls.show(2);
    return true;
  };
  const returnToSite = () => {
    if(lift)return returnFromLift();
    if(launchSpot)return visitMoon(launchSpot.id);
    if (!byVehicle && previousDune()) return true;
    if (surface?.departure) {
      const anchor = titanAnchor('kraken', trackedHead(), heading(), surface.departure);
      setLanding({ ...surface, anchor, browsing: false, departure: undefined });
      controls.show(3);
      return true;
    }
    return markedSpot?.view ? visitMoon(markedSpot.id) : leaveDragonfly() || !!saved && land(saved.site, true);
  };
  const orbitTitan = () => {
    if (!surface || !flyTo(BODY_BY_ID.get('titan')!)) return false;
    setLanding({...surface, previous:undefined, saved:true});
    return true;
  };
  function earthView(side: 'night' | 'day') {
    const flight = flightRef.current;
    if (!session || signal || flight.dragging || !flight.placed) return false;
    if (focusId !== 'earth' || photo || surface || visiting || showingCraft) {
      if (!flyTo(BODY_BY_ID.get('earth')!)) return false;
    }
    const towardViewer = trackedHead().sub(flight.to.anchor);
    const yaw = Math.atan2(towardViewer.x, towardViewer.z) - (side === 'night' ? 2.24 : .55);
    flight.earthView = { yaw, goal: new Quaternion() };
    return true;
  }
  function spectrum(showIR: boolean) {
    setExhibit(undefined);
    if (surface) {
      if (!orbitTitan()) return false;
    } else if (focusId !== 'titan' && !flyTo(BODY_BY_ID.get('titan')!)) return false;
    setInfrared(showIR);
    controls.show();
    return true;
  }
  function controlFlyby(seconds?:number) {
    if (!photo?.flyby) return;
    if (seconds !== undefined) photo.flyby.seek(seconds);
    else if (photo.flyby.playing) photo.flyby.playing=false;
    else photo.flyby.play();
    changePhoto({...photo});
  }
  function showPhoto(id: string, fromReport = false, routeSeconds?: number) {
    if (!session || !flightRef.current.placed) return false;
    const encounter = id==='clipper-flyby';
    const lunar = id==='orion-flyby';
    const view = (encounter && photo?.image===clipperPair) || (lunar && photo?.image===earthset) ? {...photo} : photoView(lunar?'earthset':encounter?'clipper-earth':id, trackedHead(), heading(), fromReport);
    if (!view) return false;
    if (lunar) view.flyby=new OrionFlyby(reducedMotion,true);
    if (encounter) view.flyby=new Flyby(reducedMotion,true);
    if (photo) {
      if (id === 'huygens' && 'instrument' in photo.image && photo.image.instrument === 'disr-descent')
        view.descentOrigin = photo.image.id;
      if ((photo.image === odyssey || photo.image === selfie) && id === 'curiosity') {
        if (photo.image === selfie) view.rover?.go('cordillera', true);
        view.roverOrigin = { id: photo.image === selfie ? 'curiosity-selfie' : 'odyssey', detail: photo.detail?.clone() };
        view.fromReport = photo.fromReport;
      }
      if (photo.roverOrigin && id === photo.roverOrigin.id) {
        view.detail = photo.roverOrigin.detail;
        view.fromReport = photo.fromReport;
      }
      view.anchor.copy(photo.anchor);
      view.yaw = photo.yaw;
      if ((photo.image === orion && view.image === orionPair) ||
          (photo.image === orionPair && view.image === orion)) view.detail = photo.detail?.clone();
      if (view.image === photo.image) {
        if (photo.relief) return true;
        if (photo.player) { photo.player.run('replay'); return true; }
        if (view.coast) view.coast = coastView(view.coast.mode, photo.coast);
        view.status = photo.status;
      }
    }
    if (view.coast && routeSeconds !== undefined) view.coast = seekCoast(view.coast, routeSeconds);
    holdTravel();
    takeTap();
    const previous = portal ? undefined : active && 'photo' in active ? active.previous : active;
    // Keep the spot across plate switches, even if the visitor walks
    // around the room while studying the image. Return at rest.
    const spot = display?.spot ?? (surface ? titanSpot(surface.anchor, trackedHead()) : undefined);
    setExhibit({ session, photo: view, previous, spot, sharedShore: view.coast ? display?.sharedShore : undefined });
    controls.show(3);
    return true;
  }
  const resonance: ArControls['resonance'] = (request = 'jupiter', pair) => {
    setField(undefined);
    const target = request === 'io-flex' ? 'io' : request;
    // Use the normal ascent to save the current tracked pose, including
    // any travel since landing, before switching to the same moon's tides.
    if (visiting && visiting.anchor.id === target && focusId === target) {
      const center = getMoonPosition(target);
      if (!rhythm && center && resonant(target)) {
        const offset = center.clone().sub(bodyPosition('jupiter'));
        const phase = liftPhase(target, offset, jupiterTilt);
        const held = clock.held;
        clock.restoreSnapshot(phase, undefined, clock.pace());
        if (!held) clock.release();
      }
      back();
    }
    const snapshot = target === 'jupiter' && pair && clouds?.sky;
    if (focusId !== target && !flyTo(BODY_BY_ID.get(target)!)) return false;
    if (snapshot && clouds) {
      // The orbital model is still hidden. Open it toward the tracked
      // head before revealing it, without rotating the visitor or stars.
      const flight = flightRef.current;
      const cloudTurn = flight.to.turn.clone();
      controls.collapse();
      anchorInFront(trackedHead(), heading(), {distance: 1.96, drop: .025}, flight.to.anchor);
      frameOrbits(flight.to, trackedHead(), jupiterTilt, 'above')(0, true);
      flight.elapsed = FLIGHT_SECONDS;
      flight.orbitFramed = true;
      flight.orbitGoal = undefined;
      if (realSky.current) skyOffset.copy(flight.to.turn).invert().multiply(realSky.current.quaternion);
      clouds.command('hover', heading());
      setVisit({ id: target, session, cloudOrigin: clouds, cloudTurn });
      setAcceleration(false);
      clock.restoreSnapshot(snapshot.orbit.comparisonTime(), undefined, 1);
      setOrbits('circular');
    }
    setExhibit(undefined);
    setLanding(undefined);
    setLunar(undefined);
    setPass(undefined);
    if (target === 'io') {
      setIoFlex(request === 'io-flex');
      setCutIo(false);
      // inspecting gates the marker, Stella and landing while flexing.
      // Returning rotates the exhibit back to the site, never the headset.
      if (ioFlex && request === 'io' && reading && focusId === 'io') {
        const { site } = reading;
        setReading({site, visible: true, turn: ioTurn(site.index), arriving: true});
      }
    }
    if (pair) {
      if (gravity !== pair) clock.clearPullStop();
      setGravity(pair);
    }
    if (target === 'jupiter') setComparison(undefined);
    else if (lineup) setComparison({ ...lineup, following: target });
    // Changing the focus must preserve a held conjunction, a moving
    // approach, and the visitor's circular comparison.
    if (!rhythm && !snapshot) setOrbits('eccentric');
    return true;
  };
  function openIoCutaway() {
    if (active || visiting || surface || !resonance('io-flex')) return false;
    setCutIo(true);
    return true;
  }
  const sea = surface?.anchor.mare && photographic;
  // Match a shared ascent link without restarting the session. The visitor
  // chooses when to leave passthrough and when to start the climb.
  function prepareEuropaRise() {
    if (session?.visibilityState !== 'visible' || !stageMoon(europaLaunch)) return false;
    controls.show(4.5);
    return true;
  }
  // Describe the same actions that will appear after focus changes. Only
  // the rendered row invokes them, with the new tracked pose and focus.
  function choicesFor(target: string | null) {
    const choices: (BarAction & { path?: string; cue?: string })[] = [];
    if (!session || active || visiting || pass || eclipse || byVehicle) return choices;
    const study = (id:Shortcut,icon:BarAction['icon'],press:BarAction['press']) =>
      choices.push({path:coverPath(id), label:titles[id], icon, cue:galleryCue(id), press});
    if (!target && !surface && !saved && !ascent && (virtual || canPreview)) {
      // In passthrough a selection opens a window or tabletop exhibit.
      // Entering full immersion is always a separate visitor action.
      choices.push({
        path:'earth-night.webp', icon:'lens', label:'Earth at night', press:()=>earthView('night'),
      },{
        path:'kraken.webp', icon:'waves', label:virtual ? 'Kraken Mare' : 'Window to Kraken Mare',
        cue:'Look for the Sun’s reflection on an illustrated methane and ethane sea on Titan.' + (virtual ? ' Start stationary at the shore.' : ' Look through a window from your room.'),
        press:()=>{
          if (!virtual) previewWorld('kraken');
          else if (flyTo(BODY_BY_ID.get('titan')!)) land('kraken');
        },
      },{
        path:virtual?'io-plains.webp':'io-heat.webp', icon:virtual?'land':'light',
        label:virtual?nearbyTitles['io-plains']:nearbyTitles['io-heat'],
        press:()=>virtual?visitMoon('io'):resonance('io'),
      },{
        path:'ring-ice.webp', icon:'orbit', label:virtual ? 'Visit the ring ice' : 'Window to Saturn’s rings',
        cue:virtual ? galleryCue('ring-ice') : 'Look through a window at the illustrated rings. The approach waits for you to enter.',
        press:()=>{
          if (!virtual) previewWorld('rings');
          else if (flyTo(BODY_BY_ID.get('saturn')!)) openIce();
        },
      },{
        path:'inside-io.webp', icon:'interior', label:'Inside Io', press:openIoCutaway,
      },{
        path:'titan.webp', icon:virtual?'land':'rotor', label:virtual?nearbyTitles.titan:'Inspect Dragonfly',
        cue:virtual ? galleryCue('titan') : 'Inspect a scale model of the rotorcraft here in the room.',
        press:()=>{
          if (!flyTo(BODY_BY_ID.get('titan')!)) return;
          if (virtual) land('titan');
          else openMiniature(roomDragonfly(trackedHead(),heading()));
        },
      });
    } else if (sea) {
      for (const stop of passageStops) choices.push({
        path: 'kraken-' + stop + '.webp', icon: 'shore', label: passageName(stop), cue:'An illustrated stop along Kraken Mare. The shore and waves are imagined.',
        press: () => land('kraken', false, stop),
      });
    } else if (surface?.site === 'titan' || (!surface && (target === 'titan' || target === 'saturn'))) {
      const saturn = !surface && target === 'saturn';
      if (!surface && virtual && !saved)
        choices.push({path:'titan.webp', icon:'land', label:nearbyTitles.titan, press:()=>land('titan')});
      if (virtual && !saved)
        choices.push({path:'kraken.webp', icon:'waves', label:nearbyTitles.kraken, press:()=>land('kraken')});
      choices.push({path:'PIA17655.jpg', icon:'radar', label:nearbyTitles.radar, cue:'The Cassini radar map shows the outlines of the northern seas on Titan.', press:()=>showPhoto('polar')});
      if (saturn || surface || !virtual || saved)
        choices.push({path:'ahmakiq.webp', icon:'photo', label:nearbyTitles.landingMap, cue:'See the region chosen for Dragonfly on Titan.', press:()=>showPhoto('landingMap')});
      if (saturn) choices.push({path:'hexagon.jpg',icon:'play',label:'Saturn’s hexagon',cue:'Ten hours of weather over the north pole in false color.',press:()=>showPhoto('hexagon')});
      if (surface || (saturn && (!virtual || saved))) choices.push({path:'PIA07232.jpg',icon:'photo',label:nearbyTitles.huygens, cue:'See the stones at the Huygens landing site on Titan.', press:()=>showPhoto('huygens')});
      if (!surface && !saturn) {
        choices.push({icon:infrared?'light':'lens', label:infrared?'Visible haze':'Cassini infrared', cue:'Switch how the globe of Titan is shown without landing.', press:()=>spectrum(!infrared)});
        if (!virtual || saved) choices.push({path:'titan.webp',icon:'rotor',label:'Inspect Dragonfly', cue:'Inspect a scale model of the rotorcraft.', press:showCraft});
      }
    } else if (!surface && target === 'mercury') {
      study('mercury-dawn','sunrise',()=>openDawn());
      study('prokofiev','iceCrystal',()=>openDawn('prokofiev'));
    } else if (!surface && target === 'venus') {
      study('venus-descent','land',()=>openDescent());
    } else if (!surface && (target === 'uranus' || target === 'neptune')) {
      if (virtual) study(target==='uranus'?'uranus-flight':'neptune-flight','wind',()=>cloudCommand(target));
      if (target==='uranus') study('uranus-year','light',()=>openYear());
      else study('neptune-pass','fly',()=>openEncounter());
    } else if (!surface && target === 'moon') {
      study('apollo11','photo',()=>showPhoto(apollo.code));
      study('shackleton','sunrise',()=>openDawn('shackleton'));
      study('orion-flyby','play',()=>showPhoto('orion-flyby'));
    } else if (!surface && target === 'mars') {
      choices.push({icon:'room',label:'Valles Marineris',cue:'Compare elevations in a 3D map of Melas Chasma.',press:()=>showPhoto('melas')});
      choices.push({icon:'room',label:'Olympus Mons',cue:'Measure the summit calderas on a 3D map.',press:()=>showPhoto('olympus')});
      choices.push({path:'odyssey.jpg',icon:'orbit',label:'Gale Crater from orbit',cue:'Find Mount Sharp in Mars Odyssey’s final images, then visit Curiosity.',press:()=>showPhoto('odyssey')});
      choices.push({path:'gale-sunset.jpg',icon:'play',label:'Sunset on Mars',cue:'Watch the Sun slip behind a ridge in four Curiosity photographs.',press:()=>showPhoto('gale-sunset')});
      choices.push({path:'perseverance.webp',icon:'photo',label:'Perseverance panorama',press:()=>showPhoto('perseverance')});
      choices.push({path:'curiosity.webp',icon:'photo',label:'Curiosity panorama',press:()=>showPhoto('curiosity')});
    } else if (!surface && target === 'earth' && !signal) {
      choices.push({ path: 'earth-night.webp', icon: 'lens', label: 'Earth at night', press: () => earthView('night') });
      choices.push({ path: 'earth-day.webp', icon: 'light', label: 'Earth by day', press: () => earthView('day') });
      choices.push({ path: 'terra/preview.jpg', icon: 'photo', label: 'Terra comparison', cue:'Compare two Terra views of the Gulf Coast.', press: () => showPhoto('terra') });
      choices.push({ path: clipperPair.src.slice('/scenes/'.length), icon: 'photo', label: 'Europa Clipper infrared', cue:'Compare thermal views of Earth from the Europa Clipper spacecraft.', press: () => showPhoto('clipper-earth') });
      choices.push({ path: goldPair.src.slice('/scenes/'.length), icon: 'photo', label: 'ESCAPADE Earth', cue: 'Compare infrared and visible light from Gold.', press: () => showPhoto('escapade') });
      choices.push({path:'bennu.webp', icon:'pinpoint', label:'Explore Bennu',press:()=>openBennu()});
    } else if (!surface && target && (target === 'jupiter' || resonant(target))) {
      if (!lineup && !rhythm && resonant(target)) {
        const key = `${target}-flex` as const;
        choices.push({path:key+'.webp', icon:'stretch', label:nearbyTitles[key],
          press:()=>resonance(target === 'io' ? 'io-flex' : target)});
      }
      if (!lineup) choices.push({path:'tide-lineup.webp',icon:'lineup',label:nearbyTitles['tide-lineup'],press:compareTides});
      if (lineup || rhythm) {
        for (const id of lineupMoons) {
          if (id === target) continue;
          const key = `${id}-flex` as const;
          choices.push({path:key+'.webp', icon:'stretch', label:nearbyTitles[key],
            press:()=>resonance(id === 'io' ? 'io-flex' : id)});
        }
      } else choices.push({path:'io-transit.webp',icon:'transit',label:nearbyTitles['io-transit'],press:openPass});
      if (!lineup && !rhythm)
        choices.push({path:'europa-eclipse.webp',icon:'transit',label:nearbyTitles['europa-eclipse'],press:()=>openEclipse()});
      if (lineup || !rhythm || target !== 'jupiter')
        choices.push({path:'resonance.webp',icon:'resonance',label:nearbyTitles.resonance,press:()=>resonance()});
      if (!rhythm && !lineup && target==='jupiter') study('io-footprint','footprint',()=>openSection('','io'));
      if (!rhythm && !lineup && (target === 'jupiter' || target === 'europa'))
        study('europa-rise', 'resonance', prepareEuropaRise);
    }
    return choices;
  }
  function pickerScope(id: string | null, items: BarAction[]) {
    return items.length ? [id, surface?.site, ...items.map(c=>c.label)].join('/') : undefined;
  }
  const scenes = choicesFor(focusId);
  const sceneScope = pickerScope(focusId, scenes);
  const overview = !!sceneScope && !focusId && !surface && !ascent && !departure && !portal;
  const showingJourneys = overview && picker==='journeys';
  const choices = showingJourneys ? journeys.map(({id,title,path,cue})=>({
    icon:'journey' as const, label:title, path, cue,
    press: ():void => {
      if(id==='pale')openBlueDot();
      else journey.act(starts[id]);
    },
  })) : scenes;
  const scope = showingJourneys ? 'journeys' : sceneScope;
  const [hideTideMap,setHideTideMap] = useState(false);
  const compact = !!scope && picker === scope;
  const browsing = compact || !!(sea && !active && surface?.browsing);
  const canMap = session && tidalView && !inspecting && !photo && !browsing && !sizePair;
  function pointedChoice() {
    const target = aimedControl;
    return target && 'previewScope' in target && target.previewScope === scope && 'label' in target
      ? choices.findIndex(item => item.label === target.label) : -1;
  }
  const clips = useHeadsetPreview(session, browsing ? scope : undefined,
    () => controls.opacity > .35 ? choices[pointedChoice()] : undefined, () => controls.show(10));
  const dismissPicker = () => {
    setPicker(undefined);
    if (compact) controls.hide();
    if (surface?.browsing) setLanding({...surface,browsing:false});
  };
  const openPicker = () => {
    controls.show(10);
    setPicker(sceneScope);
  };
  const openJourneys = () => {
    controls.show(14);
    setPicker('journeys');
    return menuBrief;
  };
  function inquireWorld(id: string, open: boolean) {
    const body = BODY_BY_ID.get(id);
    if (!body || !chartOpen || browsing) return;
    const items = choicesFor(id);
    const next = pickerScope(id, items);
    if (!next) return 'No scene previews for ' + body.name + ' in this headset view. Stay here.';
    const label = id === 'saturn' ? 'Saturn and Titan' : body.name;
    const list = items.map(item => item.label).join(', ');
    if (!open) return 'Available at ' + label + ': ' + list +
      '. Stay here. Offer “show me the scenes there”. Wait for a choice.';
    if (!flyTo(body)) return 'The model is not ready. Stay here.';
    controls.show(10);
    setPicker(next);
    return 'Opening ' + body.name + ' scenes. Left to right: ' + list +
      '. Point and select or say “open the first one”. No further navigation needed.';
  }
  const choose = (choice: BarAction) => {
    dismissPicker();
    choice.press();
  };

  const previewChapter = (scene: Stop, route: RouteId) => {
    if (scene !== 'ice' && scene !== 'kraken' && scene !== 'europa') return false;
    return previewWorld(scene==='ice'?'rings':scene,route);
  };
  const [homeArrival,setHomeArrival]=useState<Observatory>();
  const atHuygens=photo && 'instrument' in photo.image && photo.image.instrument==='disr';
  const exhibitStop=photo?.status==='ready' ? (atHuygens?'huygens':photo.rover?.id) :
    rock?.status==='ready' ? 'bennu' : signal?.model.status==='ready' ? 'voyager' : undefined;
  const journey = useJourney({
    seafloor:dive?.deep,
    plumePaths:plumePaths.visible,
    lokiSelected:observation?.site.code === 'JRM207' && !observation.arriving,
    titanView:virtual && surface ? {
      raining, approaching:surface.anchor.motion==='landing', nearby:selectable, drive:byVehicle?drive:undefined,
    }:undefined,
    ringView:ice?.ice,
    insideIo, tideSource, moonClock:rhythm ? clock : undefined, circular:visibleOrbits==='circular',
    previewChapter: canPreview ? previewChapter : undefined,
    planetReady: scene=>scene==='home-'+flightRef.current.targetId && flightRef.current.elapsed>=FLIGHT_SECONDS,
    stageDive: body => flyTo(BODY_BY_ID.get(body)!),
    session, available: !!session && (virtual || !spaceOn && !portal), room:!virtual,
    demonstrate:(demo,prompt)=>{
      setChapter(undefined);
      controls.show();
      if(demo==='dunes')return land('titan')?'Opening the illustrated dunes beside Dragonfly.':undefined;
      if(demo==='unpauseCraft' && byVehicle){holdScout(false);return 'Resuming the demonstration.';}
      const study=demonstrateImpossible(globe?.section,demo,reducedMotion);
      if(study)return study;
      if(exhibitStop)return demonstrateFootprint(demo,{
        rover:photo?.rover && (action=>photo.rover?.go(action,reducedMotion)),
        stones:atHuygens ? ()=>changePhoto({...photo,pebbles:true,credits:false}) : undefined,
        rock:rock ?? undefined,
        signal:signal?.model,
      });
      if(demo==='figures' && lookout){
        lookout.lines=true;
        lookout.changed();
        return 'Constellation figures enabled. Daylight can hide the stars.';
      }
      if(shadowReplay)return shadowReplay.demonstrate(demo);
      if(ice){
        const result=ringDemo(ice.ice,demo);
        if(result)return result;
      }
      if(dive && (demo==='seaFloor' || demo==='iceRoof'))return dive.command(prompt,back);
      if(demo==='lokiPhoto') return showPhoto('JRM207') ? 'Opening the Voyager and Juno comparison.' : undefined;
      if(demo==='loki'){
        const site=requestedSite(prompt);
        if(!site||!controlsRef.current)return;
        controlsRef.current.markSite(site);
        return 'Turning toward '+site.name+'. Wait for the selected observation.';
      }
      return controlsRef.current?.sceneReading?.(prompt);
    },
    here:impossibleScene(globe?.section) ?? exhibitStop ?? (lookout?.ready?'home-sky':shadowReplay?shadowReplay.stop:plumes?'plumes':dive?dive.body+'-ocean':ice ? ringScene(ice.ice) : active ? undefined :
      surface?.site ?? visiting?.anchor.id ?? (lineup ? 'tide-lineup' : rhythm && focusId==='jupiter' ? 'resonance'
        : tidalView && focusId==='io' ? (ioFlex?'io-flex':'io-heat')
        : tidalView && focusId==='europa' ? 'europa-flex' : chartOpen && !ascent && !browsing && focusId ? 'home-'+focusId : undefined)),
    visit: (target,restart)=>{
      holdTravel();
      takeTap();
      setPicker(undefined);
      controls.show();
      if(tideSource)setTides(false);
      if(isImpossibleStop(target)){
        if(target==='dawn')openDawn();
        else if(target==='descent')openDescent();
        else if(target==='inside')openSection();
        else if(target==='seasons')openYear();
        else openEncounter();
      }
      else if(isFootprintStop(target)){
        if(target==='bennu')openBennu();
        else if(target==='voyager')openSignal();
        else showPhoto(target);
      }
      else if(isHomeStop(target)){
        if(target==='home-sky'){
          if(!virtual || reducedMotion)openSky();
          else setHomeArrival(new Observatory(earthPin && earthPin.session===session ? siteFromNormal(earthPin.normal) : undefined));
        }else flyTo(BODY_BY_ID.get(homeWorld(target))!);
      }
      else if(isShadowStop(target)){
        if(shadowReplay)shadowReplay.visit(target,restart);
        else openLunar(undefined,target);
      }
      else if(target==='plumes')openPlumes();
      else if(target==='enceladus-ocean'||target==='europa-ocean')openOcean(target==='enceladus-ocean'?'enceladus':'europa');
      else if(isRingStop(target)){
        if(ice && ice.ice.tabletop===!virtual){
          visitRing(ice.ice,target);
        }else if(flyTo(BODY_BY_ID.get('saturn')!))openIce(false,false,target);
      }else if(target==='kraken'){
        if(flyTo(BODY_BY_ID.get('titan')!))land('kraken');
      }else if(target==='tide-lineup')compareTides();
      else if(target==='resonance')resonance();
      else if(target==='io-flex')resonance('io-flex');
      else if(target==='io-heat')resonance('io');
      else if(target==='europa-flex')resonance('europa');
      else visitMoon(target);
    },
  });
  // Prepare the local horizon while Earth stays in view. Passthrough
  // stays a window. Only full space can surround the visitor with sky.
  const enterHome=useEffectEvent((model:Observatory)=>{
    setHomeArrival(undefined);
    if(journey.stop?.scene!=='home-sky'||journey.paused||!session)return;
    const gaze=heading().clone();
    model.yaw=Math.atan2(-gaze.x,-gaze.z);
    const target=model.target;
    if(!virtual || reducedMotion || !target || !model.ready)return openSky(model);
    const body=BODY_BY_ID.get(target.id);
    if(!body || !flyTo(body,true))return openSky(model);
    const flight=flightRef.current;
    const route=descend(skyAscent(model,target.id));
    route.marker=true;
    route.progress=stopProgress;
    flight.elapsed=FLIGHT_SECONDS*stopProgress;
    flight.to.anchor.copy(flight.head).addScaledVector(route.direction,FOCUS_PLACEMENT.distance);
    skyOffset.copy(flight.to.turn).invert().multiply(route.stars);
    saveSky({session,model,id:target.id,route});
  });
  useEffect(()=>{
    if(!homeArrival)return;
    let live=true;
    void homeArrival.start().then(()=>{if(live)enterHome(homeArrival)});
    return ()=>{live=false};
  },[homeArrival,session]);
  // Shared dives start with the moon in the visitor's room. Only a
  // deliberate controller selection replaces the room with the ocean.
  const requestedDive = !journey.active && visit?.session === session ? visit?.dive : undefined;
  const pendingDive = !virtual && !active && !spaceOn && !surface && !visiting &&
    (focusId === 'europa' || focusId === 'enceladus') &&
    (requestedDive || (journey.active && !journey.paused && journey.stop.scene === focusId + '-ocean'))
    ? focusId : undefined;
  const diveEntry = pendingDive && (requestedDive === 'cryobot' ? 'Watch the cryobot'
    : 'Enter ' + (pendingDive === 'europa' ? 'Europa' : 'Enceladus') + ' ocean');
  if(chapter && (!journey.ready || chapter!==journey.stop.scene))setChapter(undefined);
  const [previousFlash,rememberFlash]=useState(journey.flash);
  if(previousFlash!==journey.flash){
    rememberFlash(journey.flash);
    if(journey.flash)setChapter(undefined);
  }
  const readingJourney = journey.ready && chapter===journey.stop.scene && !browsing;
  const enterStop = readingJourney && entryStop !== undefined && !virtual
    ? journey.stops[entryStop] : undefined;
  if (entryStop !== undefined && !enterStop) setEntryStop(undefined);
  // A picture in passthrough can only propose a destination. Consume the
  // explicit star press once, after the immersive rig is committed.
  const confirmedStop = useRef<number | undefined>(undefined);
  const visitConfirmed = useEffectEvent(() => {
    const target = confirmedStop.current;
    confirmedStop.current = undefined;
    if (target === undefined || !readingJourney || !virtual || session?.visibilityState !== 'visible') return;
    setChapter(undefined);
    journey.act(target);
  });
  useLayoutEffect(() => { visitConfirmed(); }, [virtual, session]);
  const chooseStop = (index: number) => {
    if (session?.visibilityState !== 'visible' || !readingJourney) return;
    if (index !== journey.index && journey.requiresSpace(journey.stops[index].scene)) {
      setEntryStop(index);
      controls.show(18);
      return;
    }
    controls.show(5);
    setChapter(undefined);
    if (index !== journey.index) journey.act(index);
  };
  const tychoEntry=!!shadowReplay && !virtual && !spaceOn && journey.active && !journey.paused &&
    journey.id==='standing-in-shadow' && (journey.needsSpace || journey.stop.scene==='shadow-tycho');
  const narration = useJourneyNarration(journey, stella==='on' || stella==='connecting', session);
  const selected=section?.layer;
  const traceMoon=section?.footprint;
  const showSectionNotes=section?.notes;
  const dotNote=portrait&&(portrait.failed?portrait.reading:portrait.notes?portrait.line+' · NASA/JPL-Caltech. Illustrated journey.':undefined);
  const dotListen=useDotNarration(portrait,stella==='on'||stella==='connecting',session);
  const approachInfo=approach?.failed?'Orbital data unavailable. Return to Jupiter.':approach?.notes?approachNote:undefined;
  const passNote=encounter&&(encounter.failed?encounter.reading:encounter.notes?'25 Aug 1989 · '+encounter.reading+'. JPL Horizons reconstruction. Moons enlarged on path. Adaptive lens, illustrative colors. Gray marks gaps in Voyager imagery.':undefined);
  const yearNote=year&&(year.failed?year.reading:year.notes?year.lunar?year.reading+' · Illustrated lunar stretch. Distance compressed. Local ocean levels vary.':year.coast!==undefined?year.reading+' Imaginary rings and coast at sunset.':year.ringed?year.ringNote:year.upright?year.name+' · '+year.comparison:(year.paused?year.reading:year.name+' · Northern '+year.season)+'. Amber marks north. Four dots mark equinoxes and solstices. Sizes and spin rates are illustrative.':undefined);
  const skyNote=lookout&&(lookout.failed?'Sky data unavailable. Return to Earth and try again.':lookout.pairNotice??(lookout.notes?lookout.reading+'. Simulated compass, enlarged lights and illustrative landscape.':undefined));
  const strip=!!descent?.instruments && !descent.notes;
  const venusNotes=descent?.notes?descent.balloon?balloonNote:greenhouse+' Illustrated descent, rocks and clouds. Magellan relief when available.':descent?.instruments?readout(descent.height)+(descent.balloon?' · '+descent.gasReading+' volume':''):undefined;
  const dawnNotes=dawn?.notes?dawn.polar?dawn.polar.failed?'Terrain unavailable. Showing the preview.':dawn.lunar?shackletonStory+' '+shackletonCredit:polarStory+' '+polarCredit:sunriseExplanation+' MESSENGER regional relief when available. Artist’s foreground. 20 days in 32 seconds.':undefined;
  const oceanSound = useOceanSound(virtual ? dive : undefined, stella==='on'||stella==='connecting'||!!narration?.enabled);
  const diveNotes=dive?.notes?(dive.body==='europa'?probeNote+' ':'')+dive.evidence+' '+credit:undefined;
  const enceladusPhoto = plumes?.photo;
  const plumeNotes=plumes?.notes?plumes.note:undefined;
  const danceNote=dance?.notes ? gaiaModes[dance.mode]+'. '+gaiaNotes : undefined;
  const sunsetNote=sunsets?.comparing && sunsets.notes ? sunsets.detail : sunsets?.site || sunsets?.northern ? (sunsets.notes ? sunsets.reading+'. '+sunsets.detail : sunsets.notice) : sunsets?.notes ? sunsets.reading+'. Santa Monica, looking west. Monthly sunset bearings. Enlarged Sun and illustrated coast inspired by NASA APOD, 20 Dec 2026.' : undefined;
  const plate=ice?.ice.plate;
  const plateNote=plate && (plate.notes||plate.status==='failed') ? plateReading(plate)+(plate.waves?'':' '+ringPhotos[plate.photo].credit) : undefined;
  const shadowNote=readingJourney ? undefined : shadowReplay?.note;
  const card=useMemo(()=>enterStop ? journeyCard(destinations[enterStop.scene],
    'Choose the star to enter space or the arrow to stay in your room.') : readingJourney && journey.narrative ? journeyCard(journey.stopTitle, journey.narrative):plateNote?journeyCard(plate?.photo==='pan'?'Pan':'Daphnis',plateNote):shadowNote?journeyCard('Lunar eclipse',shadowNote):danceNote?journeyCard('Gaia star dance',danceNote):sunsetNote?journeyCard(sunsetTitle,sunsetNote):dotNote?journeyCard(dotTitle,dotNote):approachInfo?journeyCard(approachTitle,approachInfo):passNote?journeyCard(encounterTitle,passNote):yearNote && year?journeyCard('A year on '+year.name,yearNote):skyNote?journeyCard('Earth sky',skyNote):strip&&venusNotes?probeStrip(venusNotes):venusNotes?journeyCard(venusTitle,venusNotes):dawnNotes?journeyCard(dawn?.lunar?shackletonTitle:dawn?.polar?polarTitle:sunriseTitle,dawnNotes):diveNotes?journeyCard('Under the ice',diveNotes):plumeNotes?enceladusPhoto?journeyCard('Cassini · '+enceladusPhoto.source.id,plumeNotes+' '+enceladusPhoto.source.credit):journeyCard(plumeTitle,plumeNotes+' Illustrated jets and relief. Sources: Cassini PIA14940 and PIA17188.'):showSectionNotes?traceMoon==='all'?journeyCard('Jupiter’s auroral footprints',auroraNote):traceMoon?journeyCard(nameOf(traceMoon),story(traceMoon)):journeyCard(selected?names[selected]:insideTitle,
    (selected?sections[selected]:'Pull your hands apart to open Jupiter. Select a region to learn more.')+(selected==='metal'?' Arcs show a simplified dipole. Colors and depths are illustrative.':' '+illustrated)):undefined,
    [enterStop,plate?.photo,plateNote,shadowNote,danceNote,sunsetNote,dotNote,approachInfo,passNote,year,yearNote,skyNote,strip,venusNotes,dawnNotes,dawn?.lunar,dawn?.polar,diveNotes,plumeNotes,enceladusPhoto,selected,traceMoon,showSectionNotes,readingJourney,journey.narrative,journey.stopTitle]);
  const canJournal = !!session && !active && !departure && !browsing && !sizePair && !ascent &&
    !journey.active && !pass && !rhythm && !visiting?.eclipse && !eclipse && (!spaceOn || virtual);
  const bookmark = surface ? () => titanReturn(location.origin, surface.anchor, surface.clock.value, byVehicle, component, raining)?.href
    : returnSite && returnFrame ? () => moonReturn(location.origin,returnSite.id,returnSite.cruise,returnFrame,jupiterDisk?.display)?.href
    : undefined;
  function restoreSite(site:Site){
    if(!session || !canJournal || !flightRef.current.placed)return false;
    if(site.chapter){
      if(surface || returnSite || portal)return false;
      return site.chapter.id==='pale'
        ? !!openBlueDot(site.entry.path.split('?')[1])
        : journey.openChapter(site.chapter);
    }
    const target=site.moon?.id ?? 'titan';
    if(!flyTo(BODY_BY_ID.get(target)!,true))return false;
    // Only this deliberate star press can enter space from the room.
    if(!virtual)toggleSpace();
    holdTravel();
    takeTap();
    setHoveredId(null);
    setOrbits('all');
    flightRef.current.elapsed=FLIGHT_SECONDS;
    const head=trackedHead(), facing=heading();
    if(site.moon){
      const moon=site.moon;
      setLunar({session,anchor:moon.enter(head,facing),moving:false,display:moon,
        shared:{frame:moon.frame(),paused:true}});
    }else{
      const visit=linkedLanding(site.titan,head,facing);
      setLanding(visit);
      if(site.titan.inspection?.part)setMark({model:visit.anchor,part:site.titan.inspection.part});
    }
    controls.show(3);
    return true;
  }
  const currentChapter = browsing || departure || ascent ? undefined
    : portrait?.data ? {id:'pale' as const,index:portrait.chapter}
    : journey.ready ? {id:journey.id,index:journey.index} : undefined;
  const book=useSiteJournal(session,virtual,canJournal,bookmark,restoreSite,()=>{
    if(portrait && !portrait.paused)portrait.command('pause',back);
    holdTravel();
    controls.collapse();
    controls.show(14);
  },currentChapter,!surface && !returnSite && !portal);
  const buttons: BarAction[] = [];
  const add = (icon: ControlIcon, label: string, press: () => void, selected = false, fixed = false) =>
    buttons.push({ icon, label, press, selected, fixed });
  const motion = (paused: boolean, toggle: () => void) =>
    add(paused ? 'play' : 'pause', paused ? 'Resume' : 'Pause', toggle);
  if(portal){
    add('back','Close window',back);
    add('previousPhoto','Previous window',()=>previewWorld(adjacentWindow(portal.world,-1)));
    add('stella','Enter '+windowNames[portal.world],enterWindow,!!portal.guided);
    add('nextPhoto','Next window',()=>previewWorld(adjacentWindow(portal.world,1)));
  } else if (departure) {
    add('back','Back to Saturn',back);
  } else if (clouds) {
    add('back','Back to '+clouds.name,back);
    add(clouds.moving?'hover':'fly',clouds.moving?'Hover':'Start flying',()=>cloudCommand(clouds.moving?'hover':'fly'));
    const high = clouds.target > .024;
    add(high?'land':'climb',high?'Descend into clouds':'Rise above clouds',()=>cloudCommand(high?'low':'high'));
    if (clouds.world === 'saturn') add('photo',ringPhotoLabel,()=>showPhoto(ringPhoto.code));
    if (clouds.world === 'jupiter') add('lightning',lightning.label,lightning.toggle,!!lightning.storm);
    if (clouds.sky) add('gravity', 'Show the pull between Io and Europa', () => resonance('jupiter', 'io-europa'));
    add(windSound.icon,windSound.label,windSound.cycle,windSound.enabled);
    if (!reducedMotion) motion(clouds.paused,()=>cloudCommand(clouds.paused?'resume':'pause'));
  } else if (ice) {
    const view = ice.ice;
    add('back',view.study?.paired?view.study.pairLabel:view.waves?waveReturn:view.plate && view.tracing?'Back to ice paths':view.plate || view.tracing?panReturn:view.diagram && !view.tabletop?'Back to ring ice':'Back to Saturn',back);
    const study=view.study;
    if(view.approach<1){
      add('nextPhoto','Skip approach',()=>view.command('skip approach',back));
    }else if(view.rain){
      add('rain',view.rain.visible?'Hide the paths':'Show the paths',()=>view.setPaths(!view.rain?.visible),view.rain.visible);
    }else if(study){
      if(study.status==='failed')add('replay','Retry ice moon',()=>study.replay());
      if(study.status==='ready'){
        if(!study.paired)add('bothOrbits',study.pairLabel,()=>study.showBoth());
        add('pair',study.traceLabel,()=>study.trace(),study.trails);
        if(!study.paired)add(study.wide?'strongPull':'weakPull',study.orbitLabel,()=>study.compare(),study.wide);
        add(study.paused?'play':'pause',study.playLabel,()=>study.play());
        add('replay','Restart experiment',()=>study.replay());
      }
    }else if(view.plate){
      const plate=view.plate;
      const photo = ringPhotos[plate.photo];
      if (view.waves) {
        add(view.waves.high?'sunrise':'light',view.waveAction,()=>view.exploreWaves(!view.waves?.high));
      } else {
      if (plate.photo!=='pan') add('sunrise',waveLabel,()=>view.exploreWaves());
      add('previousPhoto', ringPhotos[view.adjacentPhoto(-1)].title, () => view.turnPhoto(-1));
      if(plate.status==='ready')add('lens',plate.close?photo.full:photo.focus,()=>view.magnifyPan());
      add('nextPhoto', ringPhotos[view.adjacentPhoto(1)].title, () => view.turnPhoto(1));
      }
      add('info',view.waves?'Wave model notes':'Cassini photo notes',()=>{plate.notes=!plate.notes;view.change?.()},plate.notes);
    }else if(view.pan){
      add('photo',panPhotoLabel,()=>view.photograph());
      add('flightPath',view.tracing?'Hide ice paths':traceLabel,()=>view.trace(!view.tracing),view.tracing);
      add('gravity',view.gravity?'Turn off Pan’s gravity':'Restore Pan’s gravity',()=>view.togglePull(),view.gravity);
    }else{
      add('gravity','Show Pan’s wakes',()=>view.setPan(true));
      add('stretch',breakupLabel,()=>view.openStudy());
      add('rain','Show ring rain',()=>view.openRain());
      add(view.sun.shadow?'light':'occultation',view.sun.label,()=>view.selectShadow(),view.sun.shadow);
      if(view.target===0 && view.contactTime!==undefined){
        add('replay','Replay ice collision',()=>view.command('replay collision',back));
        add('pair',view.bounceLabel,()=>view.compareBounce(),view.comparingBounce);
      } else add('land','Descend to ring plane',()=>view.command('descend', back));
      if(view.target===10 && !reducedMotion)add('replay','Replay approach',()=>view.flyIn());
      else add('up','Rise above the rings',()=>view.command('rise', back),view.target>0);
    }
    if(!study&&!view.plate)motion(view.paused,()=>view.command(view.paused?'play':'pause',back));
  } else if(portrait){
    add('back','Back to Earth',back);
    if(portrait.data){
      add('previousPhoto','Previous stop',()=>portrait.step(-1));
      motion(portrait.paused,()=>portrait.command(portrait.paused?'resume':'pause',back));
      add('nextPhoto','Next stop',()=>portrait.step(1));
      if(portrait.chapter===7)add('lineup',portrait.ruler?'Restore size':'Show true scale',()=>portrait.compare(),portrait.ruler)
      else add('photo','Original photograph',()=>portrait.command('back to the photo',back));
      add('info',portrait.notes?'Hide Voyager notes':'About A Pale Blue Dot',()=>{
        portrait.notes=!portrait.notes;
        if(portrait.notes)portrait.command('pause',back);
        else portrait.changed();
      });
      if(portrait.notes && currentChapter)add('bookmark','Save chapter to journal',book.proposeChapter);
      if(dotListen)add(dotListen.enabled?'soundOff':'narrate',dotListen.label,dotListen.toggle,dotListen.enabled);
    }
  } else if(approach){
    add('back','Back to Jupiter',back);
    if(approach.double&&approach.comparison){
      motion(approach.paused,()=>approach.paused?approach.play():approach.seek(approach.fraction));
      add('occultation','Pause with both moons in shadow',()=>approach.command('pause when both are in shadow',back));
      add('replay','Restart double eclipse',()=>approach.play(true));
      add('clock',approach.graph?'Hide eclipse timeline':'Show eclipse timeline',()=>{approach.graph=!approach.graph;approach.changed()});
      add('info',approach.notes?'Hide eclipse notes':'About the double eclipse',()=>{approach.notes=!approach.notes;approach.changed()});
    }else if(approach.comparison){
      add('weakPull','Show on opposite sides of Jupiter',()=>approach.seek(0));
      motion(approach.paused,()=>approach.paused?approach.play():approach.seek(approach.fraction));
      add('strongPull','Show selected alignment',()=>approach.seek(1));
      add('nextPhoto','Next alignment',()=>approach.watch(approach.pair));
      add('moonPair',approach.pair==='inner'?'Europa and Ganymede':'Io and Europa',()=>approach.watch(approach.pair==='inner'?'outer':'inner'));
      add('occultation','Next eclipse in this approach',()=>approach.command('show me the next eclipse',back));
      add('clock',approach.graph?'Hide tide graph':'Show tide graph',()=>approach.command(approach.graph?'hide graph':'show graph',back));
      add('resonance','4 : 2 : 1 resonance',()=>resonance('jupiter'));
      add('info',approach.notes?'Hide approach notes':'About moon approaches',()=>{approach.notes=!approach.notes;approach.changed()});
    }
  } else if(encounter){
    add('back','Back to Neptune',back);
    if(encounter.data){
      add('previousPhoto','Closest to Neptune',()=>encounter.visit('neptune'));
      motion(encounter.paused,()=>encounter.command(encounter.paused?'resume':'pause',back));
      add('nextPhoto','Closest to Triton',()=>encounter.visit('triton'));
      add('fly',encounter.view==='system'?'Ride with Voyager':'Whole path',()=>encounter.view==='system'?encounter.ride():encounter.look('system'));
      add('lens',encounter.other==='triton'?'Look at Triton':'Look at Neptune',()=>encounter.look(encounter.other));
      add('info',encounter.notes?'Hide Voyager notes':'About Voyager 2',()=>{encounter.notes=!encounter.notes;encounter.changed()});
    }
  } else if(dance){
    const next=(dance.mode+1)%3;
    add('back','Back to Earth',back);
    add('previousPhoto','Previous year',()=>dance.seek(dance.time-1));
    motion(!dance.playing,()=>dance.toggle());
    add('nextPhoto','Next year',()=>dance.seek(dance.time+1));
    add('lens',dance.solo?'Show all stars':'Follow one star',()=>dance.focus(),dance.solo);
    add((['bothOrbits','lap','meteor'] as const)[next],gaiaModes[next],()=>dance.choose(next));
    add('info',dance.notes?'Hide Gaia notes':'About the star dance',()=>{dance.notes=!dance.notes;dance.changed()});
  } else if(sunsets){
    add('back','Back to Earth',back);
    add('previousPhoto','Previous month',()=>sunsets.seek(sunsets.index-1));
    motion(!sunsets.playing,()=>sunsets.toggle());
    add('nextPhoto','Next month',()=>sunsets.seek(sunsets.index+1));
    if(sunsets.canCompare)add('sunsetPair',sunsets.comparing?'Show one sunset':'Compare June and December',()=>sunsets.compare(!sunsets.comparing),sunsets.comparing);
    add('info',sunsets.notes?'Hide sunset notes':'About the sunsets',()=>{sunsets.notes=!sunsets.notes;sunsets.changed()});
  } else if(year){
    add('back',year.lunar?'Back to seasons':year.coast!==undefined?'Back to orbit':'Back to '+year.originName,back);
    if(year.data){
      if(year.lunar){
        add('previousPhoto','Move the Moon closer',()=>year.moveMoon(50));
        add('replay','Restore mean distance',()=>year.moveMoon());
        add('nextPhoto','Move the Moon farther away',()=>year.moveMoon(150));
        motion(year.paused,()=>year.command(year.paused?'resume':'pause',back));
      }else{
      add('previousPhoto',year.upright?'Previous reference date':'Previous season',()=>year.step(-1));
      motion(year.paused,()=>year.command(year.paused?'resume':'pause',back));
      add('nextPhoto',year.upright?'Next reference date':'Next season',()=>year.step(1));
      if(year.coast!==undefined){
        add('backLatitude','Previous latitude',()=>year.shiftLatitude(-1));
        add('nextStop','Next latitude',()=>year.shiftLatitude(1));
      }else{
      if(year.ringed)add('land','Stand beneath the rings',()=>year.stand());
      add('lens',year.close?'Whole orbit':'Follow planet',()=>year.toggle());
      if(year.world==='earth')add('moonPair','Explore lunar tides',()=>year.moveMoon());
      if(year.world==='earth')add('earthRings',year.ringLabel,()=>year.setRings(!year.ringed),year.ringed);
      add(year.upright?'tilted':'upright',year.tiltLabel,()=>year.setUpright(!year.upright),year.upright);
      add('lineup','Compare '+year.nextName,()=>year.compare(year.next));
      }
      }
      add('info',year.notes?'Hide season notes':year.lunar?'About lunar tides':'About planetary seasons',()=>{year.notes=!year.notes;year.changed()});
    }
  } else if(ascent && observed){
    add('back','Return to my sky',()=>returnSky());
    motion(ascent.held,()=>holdAscent(!ascent.held));
    if(ascent.held && launchView)add('pinpoint',ascent.marker?'Hide launch site':'Mark launch site',()=>
      saveSky({...launchView,route:{...ascent,marker:!ascent.marker}}),ascent.marker);
  } else if(lookout){
    add('back','Back to Earth',back);
    if(lookout.ready){
      if(!virtual)add('window',lookout.ceiling?'Sky window':'Sky on my ceiling',()=>{lookout.ceiling=!lookout.ceiling;lookout.changed()});
      motion(!lookout.running,()=>lookout.setRunning(!lookout.running));
      add('replay','Sky now',()=>lookout.now());
      if(!lookout.meteor)add('moonPair',lookout.pair?'Restore my sky':moonPairLabel,
        ()=>lookout.pair?lookout.restoreSky():lookout.showPair(),!!lookout.pair);
      if(lookout.canReplay && !lookout.pair)add('meteor',lookout.meteor?'Stop meteors and restore sky':meteorButton,
        ()=>lookout.playMeteors(lookout.meteor?'stop':'either'),!!lookout.meteor);
      add('previousPhoto','One hour earlier',()=>lookout.step(-1));
      add('nextPhoto','One hour later',()=>lookout.step(1));
      if(lookout.up.length>1)add('pinpoint','Next sky object',()=>lookout.next());
      if(virtual && !reducedMotion && lookout.target)add('climb','Rise above Earth',()=>launchSky(lookout.selected,true));
      if(lookout.target)add('fly','Fly to '+skyTitle(lookout.selected),()=>launchSky(lookout.selected));
      add('starFigure',lookout.lines?'Hide constellations':'Show constellations',()=>{lookout.lines=!lookout.lines;lookout.changed()},lookout.lines);
      add('info',lookout.notes || lookout.pairNotice?'Hide sky notes':'About this sky',()=>{
        lookout.notes=lookout.pairNotice?false:!lookout.notes;
        lookout.pairNotice=undefined;
        lookout.changed();
      });
    }
  } else if(descent){
    add('back','Back to Venus',back);
    add('replay','Replay descent',()=>descent.replay());
    motion(descent.paused,()=>descent.command(descent.paused?'resume':'pause',back));
    add('pressure',descent.instruments?'Hide instruments':'Show instruments',()=>descent.command(descent.instruments?'Hide instruments':'Show instruments',back));
    if(descent.height===0)add('infrared',descent.heat?'Hide infrared paths':'Show the greenhouse effect',()=>descent.setHeat(!descent.heat));
    else add('land','Land on Venus',()=>descent.stop(0));
    if(descent.instruments){
      add('balloon',descent.balloonLabel,()=>descent.setBalloon(!descent.balloon),descent.balloon);
      if(descent.balloon)add('gasTemp',descent.thermalLabel,()=>descent.setBalloon(true,!descent.thermal),descent.thermal);
    }
    if(descent.instruments)add('atmosphere','Stop at Earth pressure',()=>descent.stop(50.4));
    add('info',descent.notes?'Hide Venus notes':'About Venus descent',()=>{descent.notes=!descent.notes;descent.changed()});
  } else if(shadowReplay){
    const outside=!shadowReplay.crater&&!shadowReplay.loading&&shadowReplay.view.perspective==='space';
    add('back',outside?'Back to Earth':'Shadow model',back);
    motion(shadowReplay.paused,()=>shadowReplay.command(shadowReplay.paused?'resume':'pause',back));
    add('occultation','Show totality',()=>shadowReplay.command('show me totality',back));
    if(outside)add('lens','Moon from Earth',()=>shadowReplay.show('earth'));
    if(virtual&&!shadowReplay.crater)add('land','Look from Tycho',()=>void shadowReplay.land());
    add('replay','Replay lunar eclipse',()=>shadowReplay.command('replay',back));
    add('info',shadowReplay.notes?'Hide eclipse notes':'About the lunar eclipse',()=>{shadowReplay.notes=!shadowReplay.notes;shadowReplay.changed()});
  } else if(dawn){
    add('back',dawn.lunar?'Back to the Moon':'Back to Mercury',back);
    if(dawn.polar){
      add(dawn.lunar?'moonShadow':'iceCrystal',dawn.polar.toggleLabel,()=>dawn.command(dawn.polar!.toggleLabel,back));
      add('replay','Replay polar day',()=>dawn.replay());
      if(dawn.lunar)add(dawn.polar.interval?'previousPhoto':'sunrise',dawn.polar.comparisonLabel,()=>dawn.command(dawn.polar!.comparisonLabel,back));
      else add('sunrise',sunriseTitle,()=>dawn.changeSite(false));
      add('info',dawn.lunar?(dawn.notes?'Hide Shackleton notes':'About Shackleton'):dawn.notes?'Hide Prokofiev notes':'About Prokofiev',()=>{dawn.notes=!dawn.notes;dawn.changed()});
    }else{
    add('iceCrystal',polarTitle,()=>dawn.changeSite(true));
    add('replay','Replay sunrise',()=>dawn.replay());
    if(virtual)add('lens',dawn.scope?'Close telescope':'Open telescope',()=>dawn.command(dawn.scope?'close telescope':'open telescope',back));
    add(dawn.circular?'ellipseOrbit':'circleOrbit',dawn.circular?'Restore elliptical orbit':'Try a circular orbit',()=>dawn.compare());
    add('info',dawn.notes?'Hide sunrise notes':'About the double sunrise',()=>{dawn.notes=!dawn.notes;dawn.changed()});
    }
    motion(dawn.paused,()=>dawn.command(dawn.paused?'resume':'pause',back));
  } else if(dive){
    add('back','Back to '+dive.name,back);
    add(dive.deep?'up':'land',dive.deep?'Ascend to the ice':'Descend to the seafloor',()=>dive.depth(!dive.deep));
    add('light',dive.light?'Turn off the lamp':'Turn on the lamp',()=>dive.command(dive.light?'Turn off the lamp':'Turn on the lamp',back));
    if(dive.notes && dive.body==='europa' && virtual)
      add('replay','Show the cryobot',()=>dive.showProbe());
    if(dive.notes && dive.body==='europa' && virtual && journey.available)
      add('tidal',oceanQuestion,journey.showOceanLesson);
    if(virtual) add(oceanSound.icon,oceanSound.label,oceanSound.cycle,oceanSound.enabled);
    add('info',dive.notes?'Hide ocean notes':'About the ocean',()=>dive.showNotes(!dive.notes));
    motion(dive.paused,()=>dive.command(dive.paused?'resume':'pause',back));
  } else if(plumes && enceladusPhoto){
    add('back',returnAction,()=>back());
    if(enceladusPhoto.ready)add('lens',enceladusPhoto.detailLabel,()=>plumes.tap());
    add('photo',plates[enceladusPhoto.other].label,()=>plumes.photograph(enceladusPhoto.other));
    add('info',plumes.notes?'Hide photo notes':'Cassini photo notes',()=>{plumes.notes=!plumes.notes;plumes.changed()});
  } else if(plumes){
    if(virtual)add('land','Dive under the ice',()=>openOcean('enceladus'));
    add('back','Back to Enceladus',back);
    add(plumes.view==='limb'?'lens':'up',plumes.view==='limb'?'See tiger stripes':'Whole Enceladus',()=>plumes.tap());
    if(virtual)add('fly',plumes.view==='pass'?'Replay flyover':'Fly through the plumes',()=>plumes.go('pass'));
    add('plume',plumes.compare?'Hide paths':'Compare ice grains',()=>plumes.toggle());
    add('photo',photoAction,()=>plumes.photograph());
    add('info',plumes.notes?'Hide plume notes':'About the plumes',()=>{plumes.notes=!plumes.notes;plumes.changed()});
    motion(plumes.paused,()=>plumes.pause());
  } else if(section){
    add('back','Back to Jupiter',back);
    if(section.trace){
      add('lineup',section.comparing ? 'Trace '+nameOf(section.trace)+' alone' : compareLabel,()=>section.traceMoon(section.comparing?section.trace!:'all'),section.comparing);
      if(!section.comparing){
      add('previousPhoto','Trace '+nameOf(section.neighbor(-1)),()=>section.traceMoon(section.neighbor(-1)));
      add('nextPhoto','Trace '+nameOf(section.neighbor(1)),()=>section.traceMoon(section.neighbor(1)));
      }
      add('dipole','Show magnetic field',()=>section.show('metal'));
    }else{
    if(section.layer==='metal')add('footprint','Trace Io’s footprint',()=>section.traceMoon('io'));
    add('dipole',section.layer==='metal'?'Hide magnetic field':'Show magnetic field',()=>section.tap('metal'));
    add('interior',section.target<.2?'Open Jupiter':'Close cutaway',()=>section.tap('skin'));
    }
    add('info',section.notes?'Hide cutaway notes':'About the cutaway',()=>{section.notes=!section.notes;section.changed()});
    motion(section.paused,()=>section.command(section.paused?'resume':'pause',back));
  } else if (rock) {
    add('back', 'Back to model', back);
    if (rock.status === 'failed' || rock.status === 'coarse') add('replay','Retry Bennu',()=>openBennu());
    if (rock.status === 'ready') {
      const wide = rock.site === 'orbit' && rock.zoom < 2;
      add(wide?'pinpoint':'up', wide?'Nightingale sample site':'Whole asteroid',()=>rock.aim(wide));
    }
    if (rock.status !== 'loading' && rock.status !== 'failed') {
      add('light','Change the light',()=>rock.command('change the light'));
      motion(rock.paused,()=>rock.command(rock.paused?'resume':'pause'));
    }
  } else if(canyon){
    add('back',canyon.olympus?'Back to Olympus map':'Back to Melas map',()=>back());
    add(canyon.moving?'hover':canyon.arrived?'replay':'fly',canyon.moving?'Hover':canyon.arrived?'Fly again':'Start flying',()=>flyCanyon(canyon.moving?'hold':'go'));
    if(!canyon.moving&&canyon.distance>0&&!canyon.arrived)add('replay','Back to first pin',()=>flyCanyon('restart'));
  } else if (photo?.flyby) {
    if (photo.flyby instanceof OrionFlyby) {
      add('back','Back to photo',()=>back());
      add('land','Earthset',()=>controlFlyby(earthsetTime));
      add('up','Earthrise',()=>controlFlyby(riseTime));
    } else {
      add('back', 'Back to infrared', () => back());
      add('pinpoint','Closest approach',()=>controlFlyby(closest));
    }
    motion(!photo.flyby.playing,()=>controlFlyby());
    add('replay','Replay flyby',()=>{photo.flyby!.command('replay');changePhoto({...photo});});
  } else if (photo) {
    const approach = 'instrument' in photo.image && photo.image.instrument === 'disr-descent' ? photo.image : undefined;
    add('back', photo.image === ringPhoto ? 'Back to flight' : approach && photo.detail ? 'Back to mosaic' : approach?.id === 'huygens-low' ? 'Back to upper mosaic' : photo.roverOrigin ? (photo.roverOrigin.id === 'odyssey' ? 'Back to Odyssey' : 'Back to selfie') : photo.pebbles?'Back to photo':photo.descentOrigin?'Back to descent mosaic':(display?.spot || moon) ? 'Back to surface' : 'Back to model', back);
    if (atHuygens && photo.status==='ready' && !photo.pebbles && !photo.detail)
      add('up','Show Huygens descent',()=>showPhoto('huygens-descent'));
    if('instrument' in photo.image && photo.image.instrument==='disr' && photo.status==='ready')
      add('lineup',photo.pebbles?'Hide models':'Compare pebbles',()=>changePhoto({...photo,pebbles:!photo.pebbles,credits:false}),photo.pebbles);
    // Avoid implying that Kraken is the highlighted site on other seas.
    if (photo.image === orion || photo.image === romanOrion)
      add('lineup', 'Compare Hubble and Roman', () => showPhoto('orion-pair',photo.fromReport));
    if (photo.image===earthset) add('play','Replay Earthset',()=>showPhoto('orion-flyby'));
    if (photo.image===clipperPair) add('orbit','Earth flyby',()=>showPhoto('clipper-flyby'));
    const otherSea = photo.marker && (photo.feature === 'Punga Mare' || photo.feature === 'Ligeia Mare');
    const site = virtual && !otherSea && titanPhotoSite(photo);
    if (radarWindow) add('window', 'Window to Kraken Mare', () => previewWorld('kraken'));
    if (site) add(site === 'titan' ? 'land' : 'waves',
      site === 'titan' ? 'Visit illustrated dunes' : 'Hover over Kraken Mare', visitMap);
    const cassini = 'instrument' in photo.image;
    if (!cassini) add('previousPhoto', 'Previous photo', () => showPhoto(adjacentPhoto(photo, -1)));
    if (photo.image === orionPair) add('nextPhoto', 'Next photo', () => showPhoto('roman-orion'));
    if (photo.earth) {
      add('wind',photo.winds === 'off' ? 'Show winds' : 'Hide winds', () =>
        changePhoto({...photo, winds:photo.winds === 'off' ? 'flow' : 'off'}),photo.winds !== 'off');
      if (windGrid && !reducedMotion) add(photo.winds === 'flow' ? 'pause' : 'play',
        photo.winds === 'flow' ? 'Pause winds' : 'Resume winds',
        () => changePhoto({...photo, winds:photo.winds === 'flow' ? 'still' : 'flow'}));
      add('lineup', 'Hide Earth', () => showPhoto('red-spot'), true);
      add('lens', 'Full image', () => showPhoto('opal'));
    } else if (photo.image === opal && photo.status === 'ready') {
      add('lineup', 'Compare with Earth', () => showPhoto('earth-storm'));
    }
    const feature = landmark(photo);
    if (feature) add('pinpoint', feature, () => {
      const next = pointOut(photo, 'Find ' + feature);
      if (next) changePhoto(next);
    });
    if (photo.relief) {
      const relief = photo.relief;
      if (photo.status === 'ready') {
        add('room', relief.raised ? 'True scale' : 'Raise terrain', ()=>changePhoto({...photo,relief:{...relief,raised:!relief.raised}}));
        if (virtual && (!relief.marks.length || melasPair(relief)))
          add('fly',relief.marks.length?'Fly this route':relief.region==='olympus'?'Enter caldera':'Enter canyon',()=>flyCanyon('enter'));
        if (relief.marks.length) add('replay','Clear points',()=>changePhoto({...photo,relief:{...relief,marks:[]}}));
      }
    } else if (photo.image === earthset) {
      if (photo.status === 'ready') {
        const spots = Object.values(earthsetSpots);
        const current = spots.findIndex(p=>photo.detail?.x===p.x && photo.detail.y===1-p.y);
        const next = spots[(current+1)%spots.length];
        add('pinpoint',next.name,()=>changePhoto({...photo,credits:false,detail:new Vector2(next.x,1-next.y)}));
      }
    } else if (photo.image === haumea) {
      if (photo.status === 'ready') {
        const layer = nextHaumeaLayer(photo);
        const focus = (id: keyof typeof layers) => {
          const spot = layers[id];
          changePhoto({...photo, credits:false, detail:new Vector2(spot.x, 1-spot.y)});
        };
        add(layer,layer === 'core' ? 'Core' : layers[layer].name,()=>focus(layer));
        if (!photo.detail) add('mantle',layers.mantle.name,()=>focus('mantle'));
      }
    } else if (photo.image === odyssey || photo.image === selfie) {
      if (photo.status === 'ready') add('land', 'Open Curiosity panorama', () => showPhoto('curiosity', photo.fromReport));
    } else if (photo.rover) {
      const rover = photo.rover;
      if (photo.status === 'ready') {
        add('previousPhoto','Pan left',()=>rover.go('left',reducedMotion));
        if (rover.singing) {
          add('photo','Wheel tracks',()=>rover.go('tracks',reducedMotion));
          add(jezero.active?'soundOff':'soundHigh',jezero.label,jezero.toggle,jezero.active);
          if (jezero.playing) {
            const raw = jezero.state === 'original';
            add(raw?'wind':'soundLow',raw?'Filter rover noise':'Play original audio',()=>void jezero.start(raw?'filtered':'original'));
          }
        }
        add('home',rover.singing?'Singing Canyon':'Mishe Mokwa',()=>rover.go('home',reducedMotion));
        add('nextPhoto','Pan right',()=>rover.go('right',reducedMotion));
      }
    } else if (photo.player) {
      const player = photo.player;
      if (photo.status === 'ready') {
        if ('instrument' in photo.image && photo.image.instrument === 'gale-sunset' && !photo.detail) add('lens','Show blue glow',()=>changePhoto(pointOut(photo,'show the blue glow')!));
        if ('instrument' in photo.image && photo.image.instrument === 'hexagon' && !photo.detail) add('lens','Show pale storm',()=>changePhoto(pointOut(photo,'show the pale storm')!));
        if (photo.playback === 'last') add('replay','Replay sequence',()=>player.run('replay'));
        else motion(photo.playback !== 'playing',()=>player.run('toggle'));
      }
    } else if (photo.divider) {
      if (photo.status === 'ready') add('photo', photo.image === orionPair ? 'Center Orion divider' : photo.image === clipperPair || photo.image === goldPair ? 'Compare both wavelengths' : 'Compare both years', () => changePhoto({...photo, divider:{value:.5}}));
    } else if (photo.coast) {
      const mode = photo.coast.mode;
      if (mode === 'coast') add('room', 'Raise coastline', () => showPhoto('aerial'));
      else add('radar', 'Flatten to radar', () => showPhoto('coast'));
      add(mode === 'survey' ? 'pause' : 'play', mode === 'survey' ? 'Pause route' : 'Follow coast', () => showPhoto(mode === 'survey' ? 'aerial' : 'survey'));
      add('pinpoint', 'Locate Kraken Mare', () => showPhoto('kraken'));
    } else if (photo.image === apollo) {
      if (!photo.detail && photo.status === 'ready') add('lens', 'Find Neil Armstrong', () => {
        const next = pointOut(photo, 'Find Neil Armstrong');
        if (next) changePhoto(next);
      });
    } else if (approach) {
      if (photo.status === 'ready') add('land',approach.action,()=>showPhoto(approach.next));
    } else if ('instrument' in photo.image && (photo.image.instrument === 'iss' || photo.image.instrument === 'stis' || photo.image.instrument === 'io' || photo.image.instrument === 'channels')) {
      if ((photo.image === plumePhoto || photo.image === ioPhoto('JRM207')) && photo.detail) {
        const other = photo.image === plumePhoto
          ? photo.detail.y > .5 ? 'Prometheus' : 'Pillan'
          : photo.detail.x === voyager.x ? 'Juno' : 'Voyager 1';
        add('nextPhoto', 'Show ' + other, () => {
          const next = pointOut(photo, 'Show ' + other);
          if (next) changePhoto(next);
        });
      }
      if (!photo.detail && photo.status === 'ready') add('lens', photo.image === ringPhoto ? 'Find Mimas' : 'Zoom in', () => {
        const next = pointOut(photo, 'Zoom in');
        if (next) changePhoto(next);
      });
    } else if (photo.image === selkRadar) {
      add('photo', 'Back to landing map', () => showPhoto('selk', photo.fromReport));
    } else if ('instrument' in photo.image && photo.image.instrument === 'landing' && photo.feature === 'selk' && photo.marker) {
      add('radar', 'Open Selk radar', () => showPhoto('selkRadar', photo.fromReport));
    } else if (!photo.earth && photo.image !== opal && 'instrument' in photo.image) {
      const radar = photo.image.instrument === 'radar';
      if (radar && photo.feature === 'Ligeia Mare' && photo.marker)
        add('photo', 'Vid Flumina canyons', () => showPhoto('canyons'));
      if (radar && !otherSea) add('room', 'Kraken relief map', () => showPhoto('aerial'));
      add(radar ? 'photo' : 'radar', radar ? 'Cassini sunglint' : 'Cassini radar', () => showPhoto(adjacentPhoto(photo, 1)));
    } else if (!photo.earth && photo.image !== opal) add('nextPhoto', 'Next photo', () => showPhoto(adjacentPhoto(photo, 1)));
    if (photo.status === 'ready')
      add('info', photo.credits ? 'Hide credits' : photo.relief ? 'Terrain credits' : 'Photo credits', () => changePhoto({...photo, credits:!photo.credits}), photo.credits);
    if (photo.detail) add('lens', 'Full image', () => changePhoto({...photo,galaxy:undefined,credits:false,marker:undefined,detail:undefined}));
  } else if(craft){
    add('back',focusId === 'titan' ? 'Back to Titan' : 'Back to model',back);
    if(showingCraft){
      add(drive.running?'stop':'rotor',drive.label,drive.toggle,drive.running);
      if (drive.detecting || drive.sampling) add('lens', drive.detecting ? 'Show the drill' : 'Show DraGNS detectors',
        () => setMark({model:craft,part:drive.detecting ? 'skids' : 'dragns'}));
      add(miniatureSound.icon,miniatureSound.label,miniatureSound.cycle,miniatureSound.enabled);
    }
    if(craftStatus==='failed')add('replay','Retry Dragonfly',showCraft);
    if(craftStatus==='ready')add('home','Recenter Dragonfly',()=>{
      Object.assign(craft,roomDragonfly(trackedHead(),heading()));
    });
  }else if(signal){
    const model=signal.model;
    add('back',model.inspect?'Back to signal':'Back to model',back);
    if(!model.inspect && model.status==='ready'){
      add('lens','Inspect Voyager',()=>model.toggleInspect());
      add('replay','Send again',()=>model.command('replay'));
      if(model.hours<48)motion(model.paused,()=>model.play(model.paused));
    }
  } else if (eclipse) {
    add('back','Back to Europa',back);
    add('replay','Replay Europa eclipse',()=>openEclipse());
    motion(eclipse.paused,()=>pauseEclipse(!eclipse.paused));
  } else if (lift) {
    add('back','Return to launch site',returnFromLift);
    motion(!!visiting?.liftHeld,()=>pauseLift(!visiting?.liftHeld));
  } else if (visiting) {
    if (visiting.marker || visiting.trail?.length)
      add('back',visiting.marker ? 'Cancel marker' : 'Back to my spot',undoMoonStep);
    else add('up','Back to model',back);
    if (canLift) add('resonance','Rise from '+skyNames[visiting.anchor.id],riseFromMoon,false,riseEntry);
    if (jupiterDisk && returnSite && (shadowVisit || (!visiting.moving && jupiterDisk.aboveHorizon())))
      add('moonShadow', shadowVisit ? restoreLabel : shadowLabel, () => showMoonShadow(shadowVisit ? 'restore' : 'stage'));
    if (mapSite) add('orbitMap', mapSite.orbitLabel, () => mapSite.toggleMap(), surfaceMap);
    if (jupiterDisk && !lift) add('tidal',jupiterDisk.tideLabel,()=>jupiterDisk.toggleTide(),jupiterDisk.tideVisible);
    if (jupiterDisk) add('angular', diskLabel, ()=>jupiterDisk.toggle(), jupiterDisk.natural);
    add('photo', 'Hubble map of Jupiter', () => showPhoto('opal'));
    if (visiting.anchor.id === 'io') add('flightPath',plumePaths.label,plumePaths.toggle,plumePaths.visible);
    if (visiting.anchor.id === 'io') add('plume', 'Galileo’s image of Io’s plumes', () => showPhoto(plumePhoto.code));
    if (visiting.eclipse) {
      add('replay','Replay Europa eclipse',()=>openEclipse());
      motion(visiting.eclipse.paused,()=>pauseEclipse(!visiting.eclipse!.paused));
    }
    if (sharedSky) motion(sharedSky.paused, () => pauseSharedSky(!sharedSky.paused));
    if (visiting.moving) add('hover','Hover',()=>steerMoon(false));
    else add('fly','Start flying',()=>steerMoon(true));
    if (rhythm && !reducedMotion) {
      motion(clock.held, () => clock.held ? clock.release() : clock.pause());
      add('slow', pace === 1 ? 'Half speed' : 'Normal speed',
        () => clock.setPace(pace === 1 ? 'half-speed' : 'normal-speed'), pace !== 1);
    }
  } else if (surface) {
    add(titanSound.icon, titanSound.label, titanSound.cycle, titanSound.enabled);
    const returning = byVehicle || !!surface.trail?.length;
    if (chase) add('dunes','Watch from the dunes',back);
    else add(surface.dune || returning || surface.fromMap ? 'back' : 'up',
      surface.dune ? 'Cancel marker' : returning ? 'Back to my spot' : surface.fromMap ? 'Back to map' : 'Back to model', back);
    if (drive.flight){
      motion(scoutHeld,()=>holdScout(!scoutHeld));
      if (!chase && !reducedMotion) add('fly','Follow Dragonfly',()=>drive.watch(false));
      add('flightPath',drive.guideLabel,drive.toggleGuide,drive.flight.guide);
    }
    else if (byVehicle) {
      add('fly','Fly Dragonfly',drive.depart);
      add(drive.running?'stop':'rotor',drive.label,drive.toggle,drive.running);
      if ((drive.detecting || drive.sampling) && inspected) add('lens', drive.detecting ? 'Show the drill' : 'Show DraGNS detectors',
        () => setMark({model:inspected,part:drive.detecting ? 'skids' : 'dragns'}));
      if (drive.running) add('wind',drive.washLabel,drive.toggleWash,!drive.gentle);
      else if (drive.compareBed) add('wind',drive.bedLabel,drive.toggleBed,drive.before);
      add('previousPhoto', 'Step left around Dragonfly', () => stepAround(-1));
      add('nextPhoto', 'Step right around Dragonfly', () => stepAround(1));
    }
    if(selectable&&!byVehicle)add('lens','Inspect Dragonfly',()=>inspectDragonfly());
    const state=surface.anchor.motion;
    if(state==='flight'||state==='landing')add('hover','Hover',()=>titanAction('hover'));
    else if(!byVehicle)add('fly',surface.anchor.mare?'Fly over Kraken Mare':'Fly over dunes',()=>titanAction('fly'));
    if (surface.anchor.mare) {
      if (photographic) {
        add('passages', surface.browsing ? 'Close passages' : 'Browse passages',
          () => setLanding({ ...surface, browsing: !surface.browsing }), surface.browsing);
        if (surface.departure) add('back', 'Previous viewpoint', returnToSite);
      }
      add('radar','Cassini radar',()=>showPhoto('polar'));
      if(state!=='ground')add('shore','Return to bank',()=>land('kraken'));
      add('rotor', 'Inspect Dragonfly', () => inspectDragonfly());
      add('dunes', 'Titan dunes', () => land('titan'));
      add('rain',surface.shower?.enabled?'Stop the rain':'Make it rain',()=>setRain(!surface.shower?.enabled),!!surface.shower?.enabled);
      motion(surface.paused, () => pauseSea(!surface.paused));
    } else {
      if(!selectable && !byVehicle)add('rotor','Return to Dragonfly',()=>land('titan'));
      if((state==='flight'||state==='hover') && !nearLander(surface.anchor.x,surface.anchor.z))
        add('land','Land here',()=>titanAction('touchdown'));
      add('waves', 'Kraken Mare', () => land('kraken'));
    }
  } else if (overviewGravity && gravity) {
    if (cloudOrigin) add('up', 'Back to Jupiter clouds', back);
    else add('back', 'Hide gravity arrows', leaveGravity);
    add('pair', pairLabel(gravity), () => {
      clock.clearPullStop();
      setGravity(nextPullPair(gravity));
      controls.show();
    });
    add('acceleration', acceleration ? 'Show equal forces' : 'Compare accelerations', () => {
      setAcceleration(!acceleration);
      controls.show();
    }, acceleration);
    const returning = clock.returnPair === gravity;
    add(returning ? 'replay' : 'strongPull', returning ? 'Return to this alignment' : 'Show strongest pull', () => clock.seekPull(gravity, 'strongest', visibleOrbits === 'circular', reducedMotion));
    add('weakPull', 'Show weakest pull', () => clock.seekPull(gravity, 'weakest', visibleOrbits === 'circular', reducedMotion));
    if (!reducedMotion || clock.counting) motion(clock.held, () => clock.held ? clock.release() : clock.pause());
  } else {
    if(canPreview && !rhythm && (!focusId || ['titan','saturn','europa','jupiter'].includes(focusId))){
      const destination=defaultWindow(focusId);
      add('window','Window to '+windowNames[destination],()=>previewWorld(destination));
    }
    if (session && !focused) {
      add('photo', 'Telescope photos', () => showPhoto(archive[0]));
      add('play','Roman coronagraph sequence',()=>showPhoto('beta-carinae'));
    }
    if (launchSpot) add('land','Return to '+skyNames[launchSpot.id]+' launch site',returnToSite);
    if (landingMoon) {
      add('up',fromRow?'Back to comparison':cloudOrigin?'Back to Jupiter clouds':'Back to Jupiter',back);
      add('land', observation ? 'Land at ' + observation.site.name : markedSpot?.view ? 'Return to my spot' : markedSpot ? 'Visit marked site' :
        'Visit '+skyNames[landingMoon]+' surface',()=>visitMoon(landingMoon),!!markedSpot);
    }
    if (linkedPin && sharedSky) motion(sharedSky.paused, () => pauseSharedSky(!sharedSky.paused));
    if (fromRow && !landingMoon) add('back','Back to comparison',back);
    if (observation && ioPhoto(observation.site.code))
      add('photo', 'Spacecraft image of ' + observation.site.name, () => showPhoto(observation.site.code));
    else if (session && !lineup && !pass && aurora.focused)
      add('photo', auroraPhotoLabel, () => showPhoto(auroraPhoto.code));
    else if (session && !lineup && !pass && (focusId === 'jupiter' || (focusId && galilean(focusId))))
      add('photo', 'Hubble map of Jupiter', () => showPhoto('opal'));
    if (session && !sceneScope && !lineup && !pass && focusId === 'moon')
    {
      add('photo', apollo.label, () => showPhoto(apollo.code));
      add('sunrise',shackletonTitle,()=>openDawn('shackleton'));
    }
    if(session && focusId==='titan')add('radar','Cassini radar',()=>showPhoto('polar'));
    if(session && focusId==='titan')add('rotor','Inspect Dragonfly',showCraft);
    if(session&&observed&&!active)add('window','Return to my sky',()=>returnSky());
    if(chartOpen&&sunsetSite)add('sunrise','A year of sunsets here',()=>openEarthStudy('sunsets',sunsetSite));
    if(chartOpen&&focusId==='earth')add('window',earthPin?.session===session?'Sky from this spot':'Tonight’s sky · Greenwich',()=>journey.ready && journey.stop.scene==='home-earth'?journey.act('next'):openSky());
    if(session && focusId==='earth')add('radio','Voyager 1',openSignal);
    if(session && !active && (focusId==='enceladus'||focusId==='saturn'))add('plume',plumeTitle,()=>openPlumes());
    if(chartOpen && focusId==='earth')add('occultation','Lunar eclipse',()=>openLunar());
    if(chartOpen && focusId==='earth')add('photo',dotTitle,()=>openBlueDot());
    if(chartOpen && focusId==='neptune')add('fly',encounterTitle,()=>openEncounter());
    const seasonOrigin=seasonWorld(focusId);
    if(chartOpen && seasonOrigin)add('light','A year on '+BODY_BY_ID.get(seasonOrigin)!.name,()=>openYear(undefined,seasonOrigin));
    if(chartOpen && focusId==='venus')add('land',venusTitle,()=>openDescent());
    if(chartOpen && focusId==='mercury')add('sunrise',sunriseTitle,()=>openDawn());
    if(chartOpen && focusId==='jupiter'){
      add('clock',approachTitle,()=>openApproach());
      add('occultation','Play Jupiter’s double eclipse',()=>openApproach('inner','shadowPair=io-europa'));
    }
    if(chartOpen && focusId==='jupiter')add('interior',insideTitle,()=>openSection());
    if (virtual && hasCloudFlight(focusId) && !lineup && !pass) add('wind','Visit '+cloudNames[focusId]+' clouds',()=>cloudCommand(focusId));
    if(session && focusId==='saturn' && (virtual||!spaceOn))add('stretch',breakupLabel,()=>openIce(false,true));
    if (virtual && focusId === 'saturn') add('orbit','Visit the ring ice',()=>openIce());
    if (session && !spaceOn && !virtual && focusId==='saturn') add('gravity','Show Pan’s wakes',()=>openIce(true));
    if (focusId === 'saturn')
      add('lens', 'Focus Titan', () => flyTo(BODY_BY_ID.get('titan')!));
    if (focusId === 'titan')
      add(infrared ? 'light' : 'lens', infrared ? 'Visible haze' : 'Cassini infrared', () => spectrum(!infrared));
    if (virtual && saved)
      add(saved.anchor.mare ? 'shore' : 'dunes', saved.anchor.mare ? (saved.anchor.motion==='ground'?'Return to shore':'Return to hover') : 'Return to dunes', returnToSite);
    else if (virtual && (focusId === 'saturn' || focusId === 'titan'))
      add('land', 'Land on Titan', () => land('titan'));
    if (virtual && !saved && (focusId === 'titan' || focusId === 'saturn'))
      add('waves', 'Kraken Mare', () => land('kraken'));
    if (!lineup && !pass && (focused || moved)) add('home', focused ? 'Fly home' : 'Put it back', () => flyTo(null));
    if (pass) {
      if (passSite) add('up', 'Back to transit model', back);
      else {
        add('back', 'All moons', back);
        if (virtual) add('land', 'Watch from Europa', () => transitView(true));
      }
      add('replay', 'Replay', openPass);
      const nextStop = transitButton(pass.paused, pass.status, pass.stop);
      add('transitStop', nextStop.label, () => stagePass(nextStop.target), !!pass.stop);
      motion(pass.paused, () => setPassPaused(!pass.paused));
    } else if (focusId === 'jupiter') {
      if (lineup) {
        add('back','Back to orbits',back);
        add('heat','Juno infrared hot spots',()=>setPortraitHeat(!lineup.portraitHeat),false,!!lineup.portraitHeat);
      }
      else if (rhythm) {
        if (cloudOrigin) add('up', 'Back to Jupiter clouds', back);
        else add('back', 'All moons', () => setOrbits('all'));
        if (overviewGravity) add('gravity', 'Show gravity arrows', () => setGravity(clock.heldPair ?? 'io-europa'));
        if (session) add('lineup','Compare tides',compareTides);
      }
      else {
        add('resonance', '4 : 2 : 1 resonance', () => setOrbits('eccentric'));
        add('transit', 'Io transit', openPass);
      }
    }
    if (!rhythm && focusId && resonant(focusId)) {
      add('stretch', skyNames[focusId] + '’s tides', () => resonance(focusId === 'io' ? 'io-flex' : focusId));
      add('resonance', '4 : 2 : 1 resonance', () => {
        if (flyTo(BODY_BY_ID.get('jupiter')!)) setOrbits('eccentric');
      });
      if (focusId !== 'ganymede') add('transit', 'Io transit', openPass);
      else add('waves', aurora.label, aurora.toggle, aurora.compare);
    }
    if (rhythm) {
      if (tidalView && focusId === 'io')
        add(ioFlex ? 'heat' : 'stretch', ioFlex ? 'Juno infrared hot spots' : 'Watch Io flex',
          () => resonance(ioFlex ? 'io' : 'io-flex'));
      if (insideIo && visibleOrbits === 'eccentric') {
        add('halfOrbit', ioDrive === 'half' ? 'Restore original orbit' : 'Halve Io’s eccentricity',
          () => ioDrive === 'half' ? clock.resetForcing() : clock.setForcing('half'), ioDrive === 'half');
        add(tugsOff ? 'relink' : 'unlink', forcingLabel(tugsOff), () => clock.setForcing(tugsOff), tugsOff);
      }
      if(tidalView && focusId==='io')add('interior',insideIo?'Close cutaway':'Inside Io',()=>{
        if(insideIo)setCutIo(false);
        else if(resonance('io-flex'))setCutIo(true);
      },insideIo);
      if (tidalView) add('tidal', tides ? 'Hide tidal arrows' : 'Show tidal arrows', () => {setField(undefined);setTides(!tides);}, tides);
      if (tideSource) {
        add('strongPull', 'Show strongest tide', () => seekTide(clock,tideSource,'strongest',visibleOrbits === 'circular',reducedMotion));
        add('weakPull', 'Show weakest tide', () => seekTide(clock,tideSource,'weakest',visibleOrbits === 'circular',reducedMotion));
      }
      if (tidalView && tides) add('pair',sourceLabel(focusId,nextField),()=>setField(nextField));
      for (const mode of ['eccentric', 'circular'] as const) {
        if (lineup && mode === visibleOrbits) continue;
        const round = mode === 'circular';
        add(round ? 'circle' : 'oval', round ? 'Circular orbits' : 'Eccentric orbits', () => {
          if (clock.ioExtreme) clock.release();
          if (mode !== visibleOrbits) clock.clearPullStop();
          setOrbits(mode);
        }, visibleOrbits === mode);
      }
      if (!lineup && !reducedMotion) add('slow', pace === 1 ? 'Half speed' : 'Normal speed',
        () => clock.setPace(pace === 1 ? 'half-speed' : 'normal-speed'), pace !== 1);
      if (countable) {
        if (overviewGravity && clock.counting) add('bothOrbits',callisto ? 'Hide Callisto' : 'Compare Callisto',
          () => clock.compareCallisto(!callisto), callisto);
        if (clock.counting) add('replay', 'Replay this lap', () => clock.playLap('replay'));
        else add('lap', 'Play one Ganymede lap', () => clock.playLap());
        if (session && !signal) add(tideSound.icon, tideSound.label, tideSound.cycle, tideSound.enabled);
      }
      if (lineup && (!reducedMotion || clock.counting)) motion(clock.held,()=>clock.held ? clock.release() : clock.pause());
      else if (clock.held && (!reducedMotion || clock.counting)) add('play', 'Resume', () => clock.release());
      else add('alignment', 'Align moons', () => clock.seek('alignment', reducedMotion));
    }
  }
  if (browsing) {
    // Keep the second row clear for scene and passage previews.
    const fixed = buttons.filter(b => b.fixed);
    buttons.length = 0;
    add('close', showingJourneys ? 'Close journeys' : compact ? 'Close scenes' : 'Close passages', dismissPicker);
    if(overview && !journey.active){
      if(showingJourneys)add('passages','Nearby scenes',openPicker);
      else add('journey','Guided journeys',openJourneys);
    }
    buttons.push(...fixed);
  } else if (!ascent && scope && !sea && !(overviewGravity && gravity)) add('passages', 'Nearby scenes', openPicker);
  if (!ascent && !browsing && !departure && !portal && !journey.active && !active && focusId==='jupiter' && !surface && !visiting && (virtual || !spaceOn))
    add('lap','The Dance of the Moons journey',()=>journey.act('dance'));
  if(!ascent && !browsing && !journey.active && !active && focusId==='saturn' && !surface && !visiting && (virtual||!spaceOn))
    add('journey','The Life and Death of Rings journey',()=>journey.act('rings'));
  if(!browsing && !departure && !active && !surface && focusId==='enceladus' && !journey.active && (virtual||!spaceOn))
    add('journey','The Ocean Worlds journey',()=>journey.act('oceans'));
  if(!browsing && !departure && virtual && !active && !surface && (focusId==='europa'||focusId==='enceladus'))
    add('land','Dive under the ice',()=>openOcean(focusId));
  if(chartOpen && focusId==='mercury' && !journey.active && journey.available)
    add('journey','The Impossible Worlds journey',()=>journey.act('impossible'));
  if(chartOpen && focusId==='mars' && !journey.active && journey.available)
    add('journey','The Human Footprint journey',()=>journey.act('footprint'));
  if(chartOpen && focusId==='neptune' && !journey.active && journey.available)
    add('journey','The Long Way Home journey',()=>journey.act('home'));
  if(shadowReplay && !journey.active && journey.available)
    add('journey','Standing in the Shadow journey',()=>journey.act('shadow'));
  if (!ascent && !browsing && journey.available && !journey.arriving && !departure) {
    if (readingJourney) {
      buttons.length=0;
      add('close','Close journey notes',()=>setChapter(undefined));
      if (narration) add(narration.enabled ? 'soundOff' : 'narrate', narration.label, () => {
        if (!narration.enabled) setChapter(undefined);
        narration.toggle();
      }, narration.enabled);
      if (journey.demo) add(journey.demo.icon,journey.demo.label,()=>journey.act('demonstrate'));
      if(currentChapter)add('bookmark','Save chapter to journal',book.proposeChapter);
      add('pause','Pause journey',()=>journey.act('pause'));
      add('stop','End journey',()=>journey.act('finish'));
    } else if (journey.active) {
      if (!pendingDive && !(tychoEntry && journey.stop.scene==='shadow-tycho')) add('journey',journey.ready?'Journey notes':'Resume journey',()=>{
        if(journey.ready){
          setChapter(journey.stop.scene);
          controls.collapse();
          controls.show(18);
        }else journey.act('resume');
      }, journey.ready && !!narration?.enabled);
      if(journey.flash && journey.demo)add(journey.demo.icon,journey.demo.label,()=>journey.act('demonstrate'));
      if(journey.ready&&!journey.last&&!journey.needsSpace)add('nextPhoto','Next stop',()=>journey.act('next'));
      if(!journey.ready)add('close','End journey',()=>journey.act('finish'));
    } else if (overview) add('journey','Guided journeys',openJourneys);
  }
  if (sizePair) {
    buttons.length = 0;
    add('back', 'Return to orbits', diameters.close, false, true);
    if (moonRuler(sizePair)) add(sizePair.spaced?'contractPair':'expandPair',
      sizePair.spaced?'Bring worlds together':'Show orbital distance',diameters.toggleDistance);
  }
  if (book.visible) {
    buttons.length=0;
    for(const action of book.actions)buttons.push({...action,press:()=>{controls.show(14);action.press();}});
  } else if(canJournal) add('journal','Expedition journal',()=>book.open(!!bookmark));
  if (spaceOn) add('room', 'Back to my room', toggleSpace, false, true);
  else if (risePin && session && !nativeVR && !browsing && !portal && !book.visible) {
    add('stella', 'Enter Europa', () => {
      if (session.visibilityState !== 'visible') return;
      toggleSpace();
      setLunar({ session, anchor: europaLaunch.enter(trackedHead(), heading()), moving: false,
        display: europaLaunch, shared: risePin.shared });
      controls.show(4.5);
    }, true, true);
  }
  else if (tychoEntry && shadowReplay && !browsing) {
    add('stella','Enter Tycho',()=>{
      if(!shadowReplay.geometry)return;
      toggleSpace();
      shadowReplay.virtual=true;
      const index=journey.stops.findIndex(s=>s.scene==='shadow-tycho');
      journey.joinChapter({id:'standing-in-shadow',index});
      shadowReplay.visit('shadow-tycho');
    },true,true);
  }
  else if (pendingDive && diveEntry && !browsing) {
    add('stella', diveEntry, () => {
      if (session?.visibilityState !== 'visible') return;
      if (openOcean(pendingDive, true, requestedDive)) toggleSpace();
    },true,true);
  } else if (session && !nativeVR && !browsing && !portal && !book.visible)
    add('stella', 'Go to space', toggleSpace);
  if (enterStop && !book.visible) {
    buttons.length = 0;
    add('back', 'Back to journey notes', () => { setEntryStop(undefined); controls.collapse(); controls.show(18); });
    add('stella', 'Enter space · ' + destinations[enterStop.scene], () => {
      if (session?.visibilityState !== 'visible' || spaceOn || entryStop === undefined) return;
      confirmedStop.current = entryStop;
      toggleSpace();
    }, true);
  }
  if (waiting) {
    buttons.length=0;
    add('back','Cancel Kraken Mare',back,false,true);
    if (spaceOn) add('room', 'Back to my room', toggleSpace, false, true);
  }
  if (session && stella !== 'unavailable') {
    const active = stella === 'on' || stella === 'connecting';
    const icon = stella === 'on' ? 'stop' : stella === 'connecting' ? 'more' : (stella === 'error' || stella === 'blocked') ? 'muted' : 'voice';
    add(icon, STELLA_TEXT[stella], onStellaTap, active, active);
  }
  if (session) add('exit', 'Leave', onLeave, false, true);

  // Keep note actions in one row below the pictures, and journal controls together.
  // The general toolbar would hide some of them inside More in passthrough.
  const {primary,secondary} = book.visible || readingJourney
    ? {primary:buttons,secondary:[] as BarAction[]}
    : headsetRows(buttons, byVehicle, !focusId && !active && !surface);
  if (secondary.length) {
    const slot = primary.findIndex(b => b.icon === 'voice' || b.icon === 'muted' || b.icon === 'stop' || b.icon === 'exit');
    primary.splice(slot < 0 ? primary.length : slot, 0, {
      icon:'more', label:'More controls',
      press: () => controls.expanded ? controls.collapse() : controls.expand(),
    });
  }
  useLayoutEffect(() => {
    if (!chartOpen || browsing) diameters.close();
  }, [diameters, chartOpen, browsing]);
  useLayoutEffect(() => () => { diameters.close(); }, [diameters, session, virtual]);
  const {pointers, pointOrbit} = useMemo(() => {
    const pointers = new OrbitPointers();
    const pointOrbit = chartOpen && !browsing
    ? createOrbitGuide(focusId ?? undefined, (id, second) => {
        setCue(second ? [id, second] : [id]);
        return 'Tracing its orbit in gold for a few seconds. The viewer may need to look around. Do not assume the body is visible.';
      }, () => aimedControl ? undefined : pointers.read(), diameters) : undefined;
    return {pointers, pointOrbit};
  }, [chartOpen, browsing, focusId, diameters]);
  // The voice guide flies the viewer with the same moves as a tap.
  useEffect(() => {
    tapRef.current = tap;
    terrainTap.current = event => {
      if (book.visible) return false;
      if (!visiting && (surface?.site !== 'titan' || surface.anchor.motion !== 'ground' || signal || byVehicle || browsing)) return false;
      const space = xr.getReferenceSpace();
      if (!space) return false;
      const pose = event.frame.getPose(event.inputSource.targetRaySpace, space);
      if (!pose) return false;
      if (visiting) {
        if (portal || lift || visiting.moving || !origin.current) return false;
        const terrain = scene.getObjectByName('surface-tiles-' + visiting.anchor.id);
        if (!terrain?.visible) return false;
        const marker = terrainMark(terrain,origin.current,new Vector3().copy(pose.transform.position),
          new Quaternion().copy(pose.transform.orientation));
        if (!marker) return false;
        setLunar({...visiting,marker});
        return true;
      }
      if (!surface) return false;
      const site = pointDune(surface.anchor, new Vector3().copy(pose.transform.position),
        new Quaternion().copy(pose.transform.orientation));
      if (!site) return false;
      setLanding({...surface, dune:site});
      return true;
    };
    controlsRef.current = {
      preparingCoast:!!waiting, journal:book.command,
      clouds,cloudCommand, returnClouds: !!(cloudOrigin && (pickMoon || overviewGravity) && !book.visible && !sizePair),
      skyJourney:ascent && focusId ? ascentDescription(ascent,skyTitle(focusId)) : undefined,
      journey, chapterChoice: enterStop ? destinations[enterStop.scene] : undefined,
      chapterStrip: readingJourney && !book.visible,
      diveEntry,ringVisit:portal?undefined:ice?.ice,
      previewWorld:canPreview || radarWindow ? previewWorld : undefined, windowWorld:portal?.world, guidedWindow:portal?.guided ? routes[portal.guided].title : undefined,
      diameterPair:sizePair,
      showDiameters:pair=>{
        if (!flightRef.current.placed || !pointOrbit) return false;
        diameters.show(pair);
        return true;
      },
      openChapter:link=>flightRef.current.placed && journey.openChapter(link),
      openDive:({moon,stop})=>!!session && flightRef.current.placed && (!spaceOn || virtual) && !!openOcean(moon,false,stop),
      openStudy:(id,query)=>{
        // ArApp retries the link while the headset establishes its origin.
        if(!flightRef.current.placed || !session)return false;
        if(id==='rings')return virtual ? flyTo(BODY_BY_ID.get('saturn')!) : previewWorld('rings');
        if(id==='earth')return !!openSky(undefined,true);
        if(id==='gaia'||id==='sunsets'||id==='solargraph')return openEarthStudy(id);
        if(id==='pale')return !!openBlueDot(query);
        if(id==='neptune')return !!openEncounter(query);
        if(id==='uranus')return !!openYear(query);
        if(id==='earth-year'||id==='saturn-year')return !!openYear(query,id==='earth-year'?'earth':'saturn');
        if(id==='venus')return !!openDescent(query);
        if(id==='lunar')return !!openLunar(query);
        if(id==='approach')return !!openApproach('inner',query);
        if(id==='shackleton')return !!openDawn('shackleton');
        if(id==='mercury')return !!openDawn(new URLSearchParams(query).get('site')==='prokofiev'?'prokofiev':'equator');
        if(id!=='oceans')return !!(id==='jupiter'?openSection('',linkedTrace(query??'')):openPlumes('',linkedExposure(query??'')));
        if(!virtual && (spaceOn || portal))return false;
        journey.act('oceans');
        return true;
      },
      flyTo: (id) => {
        if(clouds?.sky && id && galilean(id))return focusCloudMoon(id);
        if (lookout && id && lookout.up.some(b=>b.id===id)) {launchSky(id);return true;}
        return flyTo(id ? BODY_BY_ID.get(id) ?? null : null);
      },
      back,
      focusId: () => portal ? (portal.world==='kraken'?'titan':portal.world==='rings'?'saturn':'europa') : focusId,
      pointOrbit: pointOrbit && ((message, session) => pointOrbit(message, session, inquireWorld)),
      lineup: !!lineup, portraitHeat: !!lineup?.portraitHeat, compareTides,
      gravity: aurora.compare ? goldGuide + ' Offer “hide the gold trace” to return.' : tidalView ? (canMap ? hideTideMap ? 'Orbit map hidden. Offer “show the orbit map”. ' : mapHint : '') + 'Hold a trigger or pinch on a neighboring resonant moon or Jupiter for half a second to toggle its tide. Drag sideways after the hold to scrub time. ' + (tideSource ? 'Briefly select the source moon to swap roles. ' : '') + (tides ? tideGuide(tideSource) : 'Offer “show tidal arrows” to see Jupiter’s differential pull.') : overviewGravity ? (gravity ? pullExplanation(gravity, acceleration) + ' ' : '') + angleHint : undefined,
      section:globe?.section,rock,openBennu,openDetector,signal:signal?.model,openSignal,
      photo,
      canyonCommand:photo?.relief ? message=>{
        const action=canyonRequest(message,!!canyon);
        if(action)return flyCanyon(action);
      }:undefined,
      jezero:photo?.rover?.singing ? jezero : undefined,
      reducedWinds: reducedMotion,
      windGrid,
      refreshFlyby:()=>{if(photo?.flyby)changePhoto({...photo});},
      visitMap,
      fromMap: !!surface?.fromMap && !byVehicle,
      locatePhoto(message) {
        if (photo?.image === odyssey && odysseyCommand(message, true) === 'rover') return showPhoto('curiosity', photo.fromReport);
        if (photo?.image === selfie && selfieCommand(message, true) === 'rover') return showPhoto('curiosity', photo.fromReport);
        if (photo?.roverOrigin?.id === 'curiosity-selfie' && /selfie/i.test(message) && selfieCommand(message, true)) return showPhoto('curiosity-selfie', photo.fromReport);
        if (photo?.roverOrigin?.id === 'odyssey' && /odyssey/i.test(message) && odysseyCommand(message, true)) return showPhoto('odyssey', photo.fromReport);
        if (photo?.rover && photo.status === 'ready') {
          const action = marsCommand(message,true,true,photo.rover.singing);
          if (action) {
            photo.rover.go(action,reducedMotion);
            return true;
          }
        }
        const next = photo && pointOut(photo, message);
        if (!next) return false;
        changePhoto(next);
        return true;
      },
      showPhoto,
      craftStatus:craft?craftStatus:undefined, component,rotorsOn:drive.running,gentleWash:drive.gentle,bedHint:drive.bedHint,followingScout:!!chase,scoutMotion:!reducedMotion,scouting:drive.flight?(scoutHeld?"paused":"flying"):undefined,holdScout,
      earthView,
      spectrum,
      titanIR: displayedIR,
      showingJourneys,
      openJourneys: overview && !journey.active && !book.visible && !sizePair && journey.available ? openJourneys : undefined,
      nearby: () => {
        if (sceneScope) {
          openPicker();
          return (!focusId && !surface ? 'Two rows, starting at the upper left. ' : 'Left to right: ') + scenes.map(c=>c.label).join(', ') +
            '. Point and select, say “open the second one”, or say “go back” to dismiss.';
        }
        controls.expand();
        return buttons.filter(b => !b.fixed).map(b => b.label).join(', ');
      },
      localGallery: chartOpen && focusId && !journey.active && !sizePair && sceneScope ? {
        ids: scenes.map(item => sceneIdForPoster(item.path)),
        focused: browsing && controls.opacity > .35 && clips.playing?.voice
          ? sceneIdForPoster(scenes.find(item => item.label === clips.playing?.label)?.path) : undefined,
        select: (id, preview) => {
          const item = scenes.find(choice => sceneIdForPoster(choice.path) === id);
          if (!item) return;
          if (!preview) {
            choose(item);
            return 'Requested ' + item.label + '. Wait for confirmation.';
          }
          openPicker();
          return (clips.start(item, true, sceneScope) ? 'Requested a silent preview of ' : 'Showing the still for ') +
            item.label + '. Stay here. Offer “open that one”.';
        },
      } : undefined,
      choosePreview: browsing ? message => {
        if (controls.opacity <= .35) return;
        if (/^(?:go back|back|close (?:the )?(?:scenes|choices|previews|journeys|tours))[.!]?$/i.test(message.trim())) {
          dismissPicker();
          return 'Closed choices. Stay here.';
        }
        const focus = clips.playing?.voice ? choices.findIndex(c=>c.label === clips.playing?.label) : pointedChoice();
        if(showingJourneys){
          const pick=gallerySelection(message,focus);
          if(!pick)return;
          const item=choices[pick.index];
          if(pick.describe){
            clips.start(item);
            return 'Answer in place. '+item.label+'. '+item.cue+' Wait for a selection.';
          }
          choose(item);
          return 'Requested '+item.label+'. Wait for confirmation.';
        }
        const request = galleryRequest(message, choices.length, focus, choices.map(c=>sceneIdForPoster(c.path)));
        if (!request) return;
        const item = choices[request.index];
        if (request.describe || request.preview) {
          controls.show(10);
          if (request.preview && clips.start(item))
            return 'Requested a silent preview of ' + item.label + '. Stay here. Wait for a selection.';
          const cue = item.cue ?? galleryCue(sceneIdForPoster(item.path));
          return 'Answer in place. Choice ' + (request.index + 1) + ' is ' + item.label +
            '. ' + cue + (request.preview ? ' Use the still picture.' : '') + ' Wait for an explicit selection.';
        }
        choose(item);
        return 'Requested ' + item.label + '. Wait for confirmation.';
      } : undefined,
      requestControls: action => {
        dismissPicker();
        if (action === 'show') controls.expand();
        else controls.hide();
      },
      observation, ioFlex,insideIo, openIoCutaway, forcing: insideIo && visibleOrbits==='eccentric' ? forcingBrief(ioDrive) : undefined,
      markSite: site => {
        setIoFlex(false);
        setCutIo(false);
        setReading({site,visible:true,turn:ioTurn(site.index),arriving:true});
      },
      virtual,
      spaceOn,
      orbits:signal?"all":visibleOrbits,
      surface:signal?undefined:surface?.site,
      markHorizon: () => {
        if (!pickMoon || !origin.current) return false;
        const geometry=siteGeometry(pickMoon);
        if (!geometry) return false;
        const towardViewer=origin.current.localToWorld(trackedHead().clone()).sub(geometry.center)
          .applyQuaternion(geometry.rotation.clone().invert()).normalize();
        const normal=horizonSite(pickMoon,geometry,.002,towardViewer);
        if(!normal)return false;
        setPin({session,spot:{id:pickMoon,normal}});
        controls.show(5);
        return true;
      },
      sharedPaused: sharedSky?.paused, pauseSharedSky,
      eclipsePaused:visiting?.eclipse?.paused ?? eclipse?.paused,openEclipse:()=>openEclipse(),pauseEclipse,
      moonMarker:!!visiting?.marker,moonReturn:!lift && !!visiting?.trail?.length,confirmMoonStep,undoMoonStep,
      liftStatus:lift ? (visiting?.liftHeld?'paused':'rising') : undefined,
      launchSite:launchSpot?.id,canLift,riseEntry,
      plumePaths:plumePaths.visible,moonPin:markedSpot,ioOrigin:visiting?.ioOrigin,moonSite:portal?undefined:visiting?.anchor.id,moonMoving:visiting?.moving,visitMoon,steerMoon,
      titanAction,inspectDragonfly,stepAround,byVehicle,selectable,
      titanMotion:surface?.anchor.motion,
      savedSite:saved?.site,
      previousPassage: !!surface?.departure,
      duneMarker: !signal && !!surface?.dune,
      duneReturn: !signal && !!surface?.trail?.length,
      returnToSite,
      orbitTitan,
      seaPaused:surface?.paused, raining:surface?.shower?.enabled,
      land: (site, passage) => land(site, false, passage),
      pauseSea,
      transitOnIce:!!passSite,
      transit:signal?"":transit,
      openPass,
      setPassPaused,
      pace: (action) => rhythm && !signal ? clock.setPace(action) : 'Open Jupiter’s orbital resonance scene first.',
      diskBrief: !lift && jupiterDisk ? jupiterDisk.brief + (mapSite ? ' ' + mapSite.orbitHint : '') + (returnSite ? ' ' + (shadowVisit ? stagedHint : shadowHint) : '') : undefined,
      liftCommand: question => {
        if(lift && /^(?:please )?(?:pause|hold|stop|resume|continue)(?:(?: the)? (?:lift|ascent|rise|flight))?[.!?]?$/i.test(question.trim())){
          const held=!/resume|continue/i.test(question);
          pauseLift(held);
          return held?'Ascent paused. The orbital clock is independent.':'Ascent resumed.';
        }
        if(lift && /^(?:go |take me )?back(?: to (?:my spot|the launch site|the surface))?[.!?]?$/i.test(question.trim())){
          returnFromLift();
          return 'Returning to your launch site in hover.';
        }
        if(launchSpot && /^(?:go |take me )?back to (?:my spot|the launch site|the surface)[.!?]?$/i.test(question.trim())){
          return returnToSite()?'Returning to your launch site in hover.':'Wait for the model.';
        }
        const rise=/^(?:stella,? )?(?:(?:can|could|would) (?:we|you) |please |let['’]s )?(?:rise|lift off|launch|fly up|pull back) from (?:the (?:ice|surface) (?:of|on) )?(europa|io|ganymede)(?: to (?:orbit|the resonant moons))?[.!?]?$/i.exec(question.trim());
        if (rise && risePin && !virtual && rise[1].toLowerCase() === 'europa')
          return 'Choose Enter Europa in your room first. Once on the ice, ask me to rise again.';
        if (rise?.[1].toLowerCase() === 'europa' && !visiting && !surface && !active && !pass &&
          !rhythm && !lineup && !browsing && !journey.active && !sizePair && (!focusId || focusId === 'jupiter' || focusId === 'europa')) {
          if (!prepareEuropaRise()) return 'Wait for the model to settle.';
          return virtual ? 'Opening Europa in hover. Wait for the ice, then offer “Rise from Europa” to begin moving.'
            : 'Gold marks the launch site. Ask the visitor to choose Enter Europa before the ascent.';
        }
        if(rise && canLift && visiting && rise[1].toLowerCase()===visiting.anchor.id){
          if (lift)return 'The ascent has already started.';
          return riseFromMoon()?'Opening the floating 4:2:1 model from your site. Wait for the scene update.':'Wait for the landing to settle.';
        }
      },
      sceneReading: (question, sight) => {
        if(lift)return;
        const request = pass && transitRequest(question);
        if (pass && request === 'shadows') return transitShadows(pass.status);
        if (request === 'pair') return stagePass('pair') ? pairCue : undefined;
        if (request) return transitView(request === 'ice');
        if (pass && transitStopRequest(question) && stagePass('full')) return transitCue;
        if (!active && !browsing && !surface && !visiting) {
          const light=aurora.answer(question);
          if(light)return light;
          if(auroraRequest(question,false)==='open'){
            if(!flyTo(BODY_BY_ID.get('ganymede')!))return 'Wait for placement.';
            setOrbits('all');
            return 'Opening Ganymede’s illustrated polar auroras. Wait for the scene update.';
          }
        }
        const shadowAction = jupiterDisk && moonShadowRequest(question, jupiterDisk.site);
        if (shadowAction) return showMoonShadow(shadowAction);
        const tideSite = jupiterDisk && tideSiteRequest(question,jupiterDisk.tideVisible);
        if (jupiterDisk && tideSite) {
          if(!jupiterDisk.tideVisible) jupiterDisk.toggleTide(true);
          return visitTideSite(tideSite);
        }
        const surfaceRequest = mapSite?.mapCommand(question, {
          hidden: !!photo,
          seek: (field, stop) => seekTide(clock, field, stop, visibleOrbits === 'circular', reducedMotion),
        });
        if (surfaceRequest) return surfaceRequest;
        const size=jupiterDisk?.command(question);
        if(size)return size;
        const map = canMap && mapRequest(question);
        if (map) {
          const hide=map==='hide' || map==='dismiss';
          if (map!=='explain') setHideTideMap(hide);
          if (hide || (map==='explain' && hideTideMap)) return 'Orbit map hidden. Say “show the orbit map” to restore it.';
          return mapHint;
        }
        const forcing = tidalView && focusId === 'io' && forcingRequest(question, insideIo);
        if (forcing) {
          if (visibleOrbits === 'circular' && forcing === 'power') return 'A circular orbit gives zero heating from eccentricity. Io can still be hot.';
          if (visibleOrbits === 'circular') return 'Restore eccentric orbits first. The circular comparison holds all three tracks round.';
          if (forcing === 'explain') return forcingExplanation;
          if (forcing === 'predict') return halfPower + ' Say “halve Io’s eccentricity” to try it.';
          if (forcing === 'power') return powerReading(clock.ioForcing);
          if (forcing === 'read') return forcingReading(clock.ioForcing);
          if (!insideIo && !openIoCutaway()) return 'Open Io’s cutaway first.';
          if (forcing === 'reset') {
            clock.resetForcing();
            return 'Restored Io’s original illustrated orbit. ' + forcingBrief();
          }
          if (forcing === 'half') {
            clock.setForcing('half');
            return forcingBrief('half');
          }
          clock.setForcing(forcing === 'on');
          return forcingBrief(forcing === 'on') + (clock.held ? ' Resume to see the change.' : '');
        }
        if(!active&&!browsing&&!surface&&!visiting&&lunarRequest(question))return openLunar();
        if(!globe&&chartOpen&&sunsetSite&&siteSunsetRequest(question)&&openEarthStudy('sunsets',sunsetSite))return 'Opening monthly sunset directions for the selected Earth site.';
        const peak=insideIo && flexRequest(question);
        if(peak)return peak==='explain'?flexHint:holdFlex(clock,peak,visibleOrbits==='circular');
        const slice=ioInteriorRequest(question);
        if(slice==='open' && openIoCutaway()) return ioInteriorBrief;
        if(slice==='close' && insideIo){setCutIo(false);return 'Io’s cutaway is closed.';}
        if(slice==='explain' && insideIo)return ioInteriorBrief + (visibleOrbits==='circular' ? '' : ' ' + forcingBrief(ioDrive));
        if(!active&&!browsing&&observed&&skyReturn(question))return returnSky(/launch moment/i.test(question));
        if(!active&&!surface&&!visiting&&!browsing&&!virtual&&ceilingRequest(question))return openSky(undefined,false,true);
        if(!active&&!surface&&!visiting&&!browsing&&nightRequest(question))return openSky(undefined,/greenwich/i.test(question));
        if(ascent || (chartOpen && focusId==='earth')){
          const answer=sunglintAnswer(question);
          if(answer)return answer;
        }
        const ascentAction=ascentCommand(question);
        if(observed && ascentAction==='descend' && !active && !browsing && !visiting && !surface)return returnSky();
        if(lookout && ascentAction==='rise'){
          if(!virtual)return 'Choose Go to space before rising above Earth.';
          if(reducedMotion)return 'The ascent is disabled for reduced motion. Select a visible destination to go there directly.';
          return launchSky(lookout.selected,true);
        }
        if(ascent && focusId){
          if(ascentAction==='pause'||ascentAction==='resume')return holdAscent(ascentAction==='pause');
          if((ascentAction==='mark'||ascentAction==='hide') && launchView){
            const route={...ascent,marker:ascentAction==='mark'};
            saveSky({...launchView,route});
            return ascentDescription(route,skyTitle(focusId));
          }
          if(ascentAction==='info')return ascentDescription(ascent,skyTitle(focusId));
        }
        const skyFlight=lookout&&fromSky(question);
        if(skyFlight)return launchSky(skyFlight);
        if(!active&&!browsing&&!surface&&!visiting&&!pass&&!lineup){
          if(!globe&&doubleRequest(question))return openApproach('inner','shadowPair=io-europa');
          const meeting=meetingRequest(question);
          if(meeting?.action==='watch' && !rhythm)return openApproach(meeting.pair);
          if(/^(?:show(?: me| us)?|open|watch) (?:the )?(?:dated jupiter encounter|jupiter['’]s moon approaches|dated moon approach)(?:[.!?])?$/i.test(question.trim()))return openApproach();
        }
        if(!active&&!browsing&&!surface&&!visiting&&!portrait&&dotRequest(question))return openBlueDot();
        if(!active&&!browsing&&!surface&&!visiting&&!encounter&&passageRequest(question,focusId==='neptune'))return openEncounter();
        const seasons=seasonEntry(question,focusId==='uranus');
        if(!active&&!browsing&&!surface&&!visiting&&seasons)return openYear(undefined,seasons.world,seasons.upright,seasons.ringed,seasons.coast,seasons.lunar);
        if(!active&&!browsing&&requestDescent(question,focusId==='venus'))return openDescent();
        if(!active&&!browsing&&requestShackleton(question,focusId==='moon'))return openDawn('shackleton');
        if(!active&&!browsing&&requestIce(question,focusId==='mercury'))return openDawn('prokofiev');
        if(!active&&!browsing&&requestDawn(question,focusId==='mercury'))return openDawn();
        if(probeRequest(question) && !browsing && (!active||globe) && dive?.body!=='europa')return openOcean('europa',false,'cryobot');
        const ocean=diveRequest(question,focusId??undefined);
        if(ocean && !browsing && (!active||globe) && dive?.body!==ocean)return openOcean(ocean);
        if(globe)return globe.section.command(question,back);
        if(!active && !surface && !visiting && !browsing && (!focusId||focusId==='saturn'||focusId==='enceladus') && plumeRequest(question,focusId==='enceladus'))return openPlumes(question);
        if(chartOpen && !browsing && (focusId==='jupiter'?enterSection(question):!focusId && namedSection(question)))return openSection(question);
        const cloudGravity = (clouds ?? cloudOrbit)?.sky?.orbit.gravityReading(question, pickMoon);
        if (cloudGravity) return cloudGravity;
        if (clouds) return clouds.moonReading(question,heading()) ?? clouds.ringReading(question,heading()) ?? (clouds.world === 'jupiter' ? lightning.answer(question) : undefined) ?? windSound.answer(question);
        if (ice && !portal) return ice.ice.command(question,back);
        if(canPreview && flyThroughRings(question) && previewWorld('rings'))return windowBrief('rings');
        if(chartOpen && focusId==='saturn' && showRain(question)){
          const view=openIce(false,false,'ring-rain');
          view?.setPaths(true);
          return view?.brief()??'Return to the marked spot first.';
        }
        if (chartOpen && focusId==='saturn' && daphnisRequest(question)) {
          return openIce(true)?.command(question,back) ?? 'Return to the marked spot first.';
        }
        if (chartOpen && focusId==='saturn' && traceRequest(question)) return openIce(true)?.command(question,back);
        if (chartOpen && focusId==='saturn' && (enterEdge(question)||showPan(question)||showBreakup(question))) {
          if (!virtual && (!showPan(question) && !showBreakup(question) || spaceOn)) {
            controls.show();
            return 'Select Go to space in the room or return to the marked spot, then ask again.';
          }
          openIce(showPan(question),showBreakup(question));
          if(showBreakup(question))return 'Opening the ice moon experiment.';
          return 'Opening the Encke Gap. Wait for confirmation.';
        }
        if (surface && !signal) {
          const sound = titanSound.answer(question);
          if (sound) return sound;
        }
        if (lineup) {
          if (stretchLapRequest(question)) return clock.playLap(question, true);
          const answer = clock.portraits.answer(question, {
            count: id => clock.completedOrbits(id), follow: id => tap({id}),
          }) ?? portraitReading(question, !!lineup.portraitHeat, setPortraitHeat);
          if (answer) return answer;
        }
        const shadows = chartOpen && !browsing && ringAnswer(question,focusId ?? undefined,system.current);
        if (shadows) return shadows;
        const music = tideSound.answer(question);
        if (music) return music;
        const fourth = overviewGravity && callistoRequest(question);
        if (fourth) {
          if (typeof fourth === 'number') return clock.stopAtIoReturn(fourth);
          if (!clock.counting && fourth === 'show') clock.playLap();
          return clock.compareCallisto(fourth === 'show');
        }
        if (countable && oneLapRequest(question)) return clock.playLap(question);
        const tally = countable && clock.lapReading(question);
        if (tally) return tally;
        if (!active && !lineup && family === 'jupiter') {
          const storm = stormGuide.answer(question);
          if (storm) return storm;
        }
        if (surface?.dune && !signal && !inspected) {
          if (/^(?:fly there|take me there|land there|land at (?:the )?marker)[.!?]?$/i.test(question.trim()))
            return stepToMarker() ? 'Moved to the marked dune. Head tracking remains active.' : 'Staying here.';
          if (/^(?:cancel|clear|remove) (?:the )?marker[.!?]?$/i.test(question.trim())) {
            setLanding({...surface,dune:undefined});
            return 'Marker cleared.';
          }
        }
        if (surface && inspected && !photo && !signal) {
          const answer = selkAnswer(question);
          if (answer) return answer;
        }
        if (surface && !photo && !signal && !inspected) {
          if (surface.anchor.mare) {
            const comparison = rainAnswer(question,setRain) ?? compareMist(question,surface.clock,reducedMotion);
            if(comparison) return comparison;
          }
          const answer = titanSurfaceAnswer(question, surface.anchor.mare);
          if (answer) return answer.answer;
        }
        if (visiting?.anchor.id === 'io') {
          const answer = plumePaths.answer(question) ?? ioSurfaceAnswer(question)?.answer;
          if (answer) return answer;
        }
        const reverse = reciprocalTide(question, tideSource, !!canMap && !hideTideMap);
        if (reverse?.answer) return reverse.answer;
        const change = reverse?.change ?? sourceRequest(question, focusId ?? undefined);
        if (change) {
          // A focused moon may still be in the ordinary orbit or surface view.
          // Use the same ascent and tracking handoff as the tidal portrait.
          if ((!tidalView || change.target !== focusId) &&
              !resonance(change.target === 'io' ? 'io-flex' : change.target)) return;
          setTides(true);
          setField(change.field);
          return fieldBrief(change.field);
        }
        if (tideSource) {
          const stop = tideStopRequest(question);
          if (stop === 'compare') return tideRange(tideSource);
          if (stop) return seekTide(clock,tideSource,stop,visibleOrbits === 'circular',reducedMotion);
        }
        if (tidalView) {
          const request = tidalRequest(question);
          if (request === 'explain') return tides ? fieldBrief(tideSource) : undefined;
          if (request) {
            setField(undefined);
            setTides(request === 'on');
            return request === 'on' ? fieldBrief() : 'Tidal arrows hidden.';
          }
        }
        if (overviewGravity || (pass && !passSite && !active)) {
          const angle = orbitAngleRequest(question);
          if (angle) {
            const flight = flightRef.current;
            if (flight.dragging || lift || launchSpot || flight.targetId !== 'jupiter')
              return 'Finish moving the model first.';
            flight.orbitFramed = true;
            flight.orbitGoal = frameOrbits(flight.to, trackedHead(), jupiterTilt, angle);
            return 'Turning the model ' + (angle === 'above' ? 'face on' : angle === 'edge' ? 'edge on' : 'to an oblique view') +
              '. The orbit clock is unchanged. ' + angleHint;
          }
        }
        if (overviewGravity) {
          const quantity = gravity && accelerationRequest(question);
          if (quantity && gravity) {
            if (quantity === 'explain') return accelerationAnswer(gravity, acceleration);
            setAcceleration(quantity === 'on');
            return pullExplanation(gravity, quantity === 'on');
          }
          const comparison = pullComparison(question, gravity ?? clock.heldPair, clock.returnPair);
          if (comparison) {
            setGravity(comparison.pair);
            return clock.seekPull(comparison.pair, comparison.stop, visibleOrbits === 'circular', reducedMotion);
          }
          const request = pullRequest(question, gravity, clock.heldPair);
          if (request === 'explain') return gravity ? pullExplanation(gravity, acceleration) : undefined;
          if (request) {
            if (gravity !== request) clock.clearPullStop();
            if (request === 'off') setAcceleration(false);
            setGravity(request === 'off' ? undefined : request);
            return request === 'off' ? 'Gravity guide hidden.' : pullExplanation(request, acceleration);
          }
        }
        if (surface?.site === 'kraken' && !signal && !photo && coastHardware(question)) {
          const answer = craftReading(question, undefined, undefined, part => inspectDragonfly(part)
            ? 'Opening the separate Dragonfly dune site. Wait for the parked model. Say “back to my spot” to return to Kraken Mare.'
            : 'The parked model is unavailable.');
          if (answer) return answer;
        }
        if ((inspected || surface?.site === 'titan') && !signal && !photo) {
          const spin=drive.command(question)??miniatureSound.answer(question);
          if(spin)return spin;
          const answer = craftReading(question, component,
            inspected ? part => setMark({ model: inspected, part }) : undefined,
            !inspected && surface?.site === 'titan' ? part => {
              if (!inspectDragonfly(part)) return 'Land near Dragonfly and wait for the model to appear first.';
            } : undefined, !!drive.flight);
          if (answer) return answer;
        }
        if (signal || pass || craft) return;
        if (eclipse && /sun|shadow|eclipse|dark/i.test(question)) {
          const eye=eclipsePoint(eclipse.offset,new Vector3());
          const io=getMoonPosition('io');
          if(!eye || !io)return;
          const sky=new GalileanSky('europa');
          const up=eye.clone().sub(bodyPosition('europa')).normalize();
          sky.frame(eye,up,new Quaternion(),bodyPosition('jupiter'),visibleRadius(BODY_BY_ID.get('jupiter')!),scene,moonSun);
          sky.record('io',io,BODY_BY_ID.get('io')!.radius);
          return sky.answer(question);
        }
        const preview = (visiting || markedSpot) && markedSkyQuestion(question);
        if (preview && visiting && !visiting.marker)
          return 'Select nearby terrain to mark a spot first.';
        const site = visiting?.anchor.id ?? (preview ? markedSpot?.id : undefined);
        if (site && origin.current) {
          const sky = new GalileanSky(site);
          const rotation = getMoonOrientation(site);
          const center = getMoonPosition(site);
          if (!rotation || !center) return 'Wait for the moon to appear.';
          const view = preview && !visiting && markedSpot
            ? markedView(markedSpot,center,rotation,BODY_BY_ID.get(site)!.radius)
            : origin.current;
          const eye = preview && !visiting ? view.position : view.localToWorld(trackedHead().clone());
          const up = new Vector3(0,1,0).applyQuaternion(view.quaternion);
          const attitude = preview ? view.quaternion : view.quaternion.clone().multiply(camera.quaternion);
          const parent = bodyPosition('jupiter');
          const sunlight = bodyPosition('sun').clone().sub(parent);
          sky.frame(eye, up, attitude, parent, jupiterDisk?.radius ?? visibleRadius(BODY_BY_ID.get('jupiter')!), scene, sunlight);
          for (const id of sky.companions) {
            const position = getMoonPosition(id);
            const shown = jupiterDisk?.companion(id);
            if (position) sky.record(id, shown?.center ?? position, shown?.radius ?? BODY_BY_ID.get(id)!.radius);
          }
          if (preview && visiting?.marker) {
            // The visitor may walk or turn between marking and asking.
            // Evaluate the same placement as confirmation on a spare origin.
            const head = trackedHead().clone();
            const radius = BODY_BY_ID.get(site)!.radius;
            const {anchor} = stepOnMoon(site,view,head,visiting.marker,center,rotation,radius);
            const destination = new Group();
            destination.scale.setScalar(anchor.update(destination,center,rotation,radius,0));
            return sky.atWaypoint(destination.localToWorld(head),
              new Vector3(0,1,0).applyQuaternion(destination.quaternion),
              destination.quaternion.clone().multiply(camera.quaternion),preview);
          }
          if (preview) return sky.answer(preview,true);
          const reading = sight && moon && !moon.marker
            ? sky.guide(question, sight, moon.anchor, id => flyTo(BODY_BY_ID.get(id)!))
            : sky.answer(question);
          return reading ?? (rhythm ? clock.answer(question, site, reducedMotion, 'surface') : undefined);
        }
        if (surface) return titanReading(question, () => {
          const a = surface.anchor;
          // Include tracked movement in eye height and bearing. Report only
          // simulated motion for speed, never the visitor's physical steps.
          const head = trackedHead().clone().applyQuaternion(a.turn).add(a.position);
          const view = heading().clone().applyQuaternion(a.turn);
          return {
            x: head.x, z: head.z, height: head.y, mare: a.mare, speed: a.speed,
            yaw: Math.atan2(-view.x, -view.z),
            pitch: Math.atan2(view.y, Math.hypot(view.x, view.z)),
            course: a.motion === 'flight' ? Math.atan2(-a.course.x, -a.course.z) : undefined,
          };
        });
        if (rhythm) return clock.answer(question, focusId ?? undefined, reducedMotion, 'orbit', overviewGravity ? gravity : undefined);
      },
      paceStatus: rhythm ? clock.paceBrief() + (countable ? ' ' + (tideSound.enabled ? tideMusic : tideHint) : '') : '',
      alignment:rhythm ? alignment + (overviewGravity && callisto ? callistoBrief : '') : '',
      geometry: rhythm && (clock.held || reducedMotion) && !clock.scrubbing
        ? pausedGeometry(clock.current, visibleOrbits === 'circular', clock.ioForcing?.fraction) : '',
      align:(request)=>{
        if(signal && isNamedStop(request))setExhibit(undefined);
        if (!rhythm && isNamedStop(request)) {
          const target = isIoExtreme(request) ? 'io' : 'jupiter';
          if (!flyTo(BODY_BY_ID.get(target)!)) return 'Wait for the model to finish moving.';
          setOrbits('eccentric');
          return clock.stage(request, reducedMotion);
        }
        if(!rhythm)return 'Open the 4:2:1 view of Jupiter first.';
        if(request==='pause'){
          clock.pause();
          return 'Moon orbits paused.';
        }
        if(request==='play'){
          clock.release();
          return reducedMotion && !clock.counting?'Reduced motion is on.':'Resuming the moon orbits.';
        }
        if(isIoExtreme(request)){
          if((visiting || focusId!=='io') && !flyTo(BODY_BY_ID.get('io')!))return 'Wait for the model to finish moving.';
          setOrbits('eccentric');
        } else if (focusId !== 'jupiter' && !flyTo(BODY_BY_ID.get('jupiter')!)) {
          return 'Wait for the model to finish moving.';
        }
        return clock.seek(request,reducedMotion);
      },
      compare:(mode)=>{
        if(signal||!rhythm)return false;
        if(clock.ioExtreme)clock.release();
        if(mode!==visibleOrbits)clock.clearPullStop();
        setOrbits(mode);
        return true;
      },
      resonance,
    };
    return () => { controlsRef.current = null; };
  });

  useEffect(() => {
    onFocusChange(focusId);
  }, [readingJourney,enterStop,canyon,canyon?.moving,canyon?.arrived,jezero.state,callisto,overviewGravity,tideSound.volume,countable,signal,aurora.compare,showingJourneys,waiting,lift,canLift,riseEntry,risePin,launchSpot,canMap,hideTideMap,sizePair,ascent,reducedMotion,windGrid,surfaceMap,mapSite,jupiterDisk?.tideVisible,jupiterDisk?.natural,journey.flash,journey.brief,component,drive.running,drive.gentle,drive.bedHint,drive.flight,scoutHeld,miniatureSound.enabled,titanSound.enabled,lineup,gravity,acceleration,tidalView,tides,tideSource,ioFlex,insideIo,ioDrive,active,craftStatus,modelStatus,selectable,focusId, displayedIR, visibleOrbits, alignment, pace, gesture, transit, passSite, virtual, spaceOn, eclipse, visiting, linkedPin, markedSpot, surface, saved, observation, onFocusChange]);

  const jupiterPaused = sharedSky ? sharedSky.paused
    : eclipse ? !!active || eclipse.paused
    : moon?.eclipse ? !visiting || moon.eclipse.paused
    : pass ? pass.paused
    : (reducedMotion && !(countable && clock.counting)) || (rhythm && clock.held);

  return (
    <GraphicsQualityContext.Provider value={HEADSET_QUALITY}>
      {session && journey.prepareJupiter && <PrepareJupiter/>}
      {session && photographic && <PrepareTitan session={session} />}
      <XROrigin ref={origin} scale={UNITS_PER_METER}>
        {jupiterDisk?.tideVisible && !lift && <SurfaceTide select={tideSite=>holdTap({id:'tide-site',tideSite})} key={jupiterDisk.site} disk={jupiterDisk} head={trackedHead} heading={heading}/>}
        {surfaceMap && mapSite && resonant(mapSite.site) && !photo && <SurfaceOrbitMap
          key={mapSite.site} focus={mapSite.site} source={mapSite.orbitField?.source} clock={clock} head={trackedHead} heading={heading}
          press={(id,tideMap)=>holdTap({id,tideMap})}/>}
        {canMap && !hideTideMap && <TideMap
          interior={insideIo && visibleOrbits==='eccentric'}
          peak={leg=>{takeTap();pressedButton(true);holdFlex(clock,leg);}}
          clock={clock} focus={focusId} source={tides ? tideSource?.source ?? 'jupiter' : undefined}
          head={trackedHead} anchor={()=>flightRef.current.elapsed >= FLIGHT_SECONDS ? flightRef.current.to.anchor : undefined}
          press={(id,tideMap)=>holdTap({id,tideMap})}/>}
        {sizePair && <DiameterView room pair={sizePair} display={diameters}
          select={body=>holdTap({id:'diameter',diameter:body.id})}/>}
        {ascent && <LaunchHorizon route={ascent}/>}
        {clouds && <CloudFlightView onMoon={(id,visible)=>holdTap({id,cloudHit:{flight:clouds,visible}})} lightning={lightning.storm} flight={clouds} sound={windSound.enabled ? windSound : undefined} />}
        {/* Fixed to the room, so the stars hold still while the planets fly past. */}
        <group ref={skyGroup} visible={false}>
          {/* Like the galaxy, place the backdrop at infinity per eye. A
              finite dome clips into patches at miniature surface scales. */}
          <mesh frustumCulled={false} renderOrder={-110} raycast={ignoreRaycast}>
            <sphereGeometry args={[SKY_RADIUS_METERS, 24, 16]} />
            <shaderMaterial uniforms={sky} vertexShader={celestialVertex} fragmentShader={`
              uniform vec3 tint;
              uniform float opacity;
              void main() {
                gl_FragColor = vec4(tint, opacity);
                #include <colorspace_fragment>
              }
            `} side={BackSide} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <points renderOrder={-9} geometry={STAR_GEOMETRY} raycast={ignoreRaycast}>
            <pointsMaterial ref={stars} color="#dfe6ff" size={2} sizeAttenuation={false} transparent opacity={0} depthWrite={false} toneMapped={false} />
          </points>
          {/* Full space: the real Milky Way and the real bright stars, where they are in the sky. */}
          {(virtual||skyWanted) && (
            <group ref={realSky} name="Room star field">
              <FlightSky headset dimRef={spaceDim} brightSurface={visiting?.anchor.id === 'io'} />
            </group>
          )}
        </group>
        {photo?.flyby && <group position={photo.anchor} rotation-y={photo.yaw}>
          {photo.flyby instanceof OrionFlyby
            ? <><OrionCaption/><RoomOrion view={photo.flyby} press={()=>holdTap({id:'flyby'})} ended={()=>changePhoto({...photo})}/></>
            : <RoomFlyby view={photo.flyby} press={seconds=>holdTap({id:'flyby',seconds})} ended={()=>changePhoto({...photo})}/>}

        </group>}
        {canyon && photo && <MelasFlightView flight={canyon} arrived={()=>{changePhoto({...photo});controls.show()}}/>}
        {photo && !canyon && !photo.flyby && <NewsPhoto windGrid={windGrid} key={photo.earth ? 'earth-storm' : photo.image === orionPair ? 'orion-pair' : photo.image.src} view={photo} report={reportPhoto} finishRoute={()=>changePhoto({...photo,coast:coastView('aerial',photo.coast)})}
          select={detail => {
            photo.rover?.press(detail);
            pan.current = photo.earth ? { start: detail, center: detail.clone().set(photo.earth.value, 0) } : photo.detail && { start: detail, center: photo.detail.clone().clampScalar(detailSpan(photo)/2,1-detailSpan(photo)/2) };
            holdTap({id:'photograph',detail});
          }}
          drag={uv => {
            const flight = flightRef.current;
            const grip = pan.current;
            if (photo.coast?.route) {
              const start = pinch.pendingTap?.detail;
              if (!start || flight.grips.size !== 1 || reliefTime(start) === undefined) return;
              if (!flight.dragging && start.distanceTo(uv) < .014) return;
              const seconds = reliefTime(uv, true);
              if (seconds === undefined) return;
              flight.dragging = true;
              if (photo.coast.mode === 'survey') changePhoto({...photo, coast: seekCoast(photo.coast, seconds)});
              else photo.coast.clock.value = seconds;
              return;
            }
            if (photo.rover) {
              const start = pinch.pendingTap?.detail;
              if (!start || flight.grips.size !== 1) return;
              if (!flight.dragging && start.distanceTo(uv)<.012) return;
              flight.dragging=true;
              photo.rover.drag(uv);
              return;
            }
            if (photo.divider && !photo.detail) {
              const start = pinch.pendingTap?.detail;
              if (!start || flight.grips.size !== 1) return;
              if (!flight.dragging && Math.abs(uv.x - start.x) < .018) return;
              flight.dragging = true;
              const value = Math.max(.01, Math.min(.99, uv.x));
              if (photo.divider.value === 0 || photo.divider.value === 1)
                changePhoto({...photo, divider:{value}});
              else photo.divider.value = value;
              return;
            }
            if (photo.player) {
              const start = pinch.pendingTap?.detail;
              if (!start || flight.grips.size !== 1) return;
              if (!flight.dragging && Math.abs(uv.x-start.x)<.025) return;
              flight.dragging=true;
              photo.player.seek(uv.x);
              return;
            }
            if (!grip || flight.grips.size !== 1 || pinch.pendingTap?.id !== 'photograph') return;
            if (!flight.dragging && grip.start.distanceTo(uv) < .018) return;
            flight.dragging = true;
            if (photo.earth) {
              photo.earth.direct = true;
              photo.earth.value = earthSlide(grip.center.x, uv.x - grip.start.x, stormScale(1, .5).travel);
              return;
            }
            if (!photo.detail) return;
            const detail = panDetail(grip.center, grip.start, uv, detailSpan(photo));
            if (photo.marker || (lokiPanel(photo) && !photo.detail.equals(detail))) changePhoto({...photo, detail, marker:undefined});
            else photo.detail.copy(detail);
          }} />}
        {craft && <group visible={showingCraft} onPointerDown={e=>{e.stopPropagation();holdTap({id:'miniature', part: craftContact(e)})}} {...pointAt(craft, true)}>
          <RoomDragonfly drive={drive} sound={miniatureSound.enabled?miniatureSound.render:undefined} part={component} key={craftId} craft={craft} report={setCraftStatus}/>
        </group>}
        {ice && <group position={ice.anchor} rotation-y={ice.yaw}>
          <RingIce view={ice.ice} tap={(wide)=>{pressedButton(true);if(ice.ice.waves)ice.ice.exploreWaves(!ice.ice.waves.high);else if(ice.ice.plate)ice.ice.magnifyPan();else if(ice.ice.rain)ice.ice.setPaths(!ice.ice.rain.visible);else if(ice.ice.study)ice.ice.study.compare(wide);else ice.ice.togglePull()}}/>
        </group>}
        {globe && portrait && <group name="Blue dot exhibit" position={globe.anchor} rotation-y={globe.yaw} scale={.66}>
          <DotModel model={portrait} xr tap={()=>holdTap({id:'dot-photo'})}/>
        </group>}
        {globe && approach && <group name="Jovian encounter" position={globe.anchor} rotation-y={globe.yaw}>
          <JovianTable model={approach} seek={fraction=>holdTap({id:'approach-seek',seconds:fraction})}/>
        </group>}
        {globe && encounter && <group name="Encounter exhibit" position={globe.anchor} rotation-y={globe.yaw} scale={.66}>
          <EncounterModel model={encounter} press={view=>holdTap({id:'encounter-'+view})}/>
        </group>}
        {globe && dance && <group position={globe.anchor} rotation-y={globe.yaw}>
          <GaiaLayer room immersive={virtual} view={dance} select={()=>holdTap({id:'gaia'})}/>
        </group>}
        {globe && sunsets && <group position={globe.anchor} rotation-y={globe.yaw}>
          <SunsetLayer room immersive={virtual} view={sunsets} select={month=>holdTap({id:'sunset',seconds:month})}/>
        </group>}
        {globe && year && <group name="Seasons exhibit" position={globe.anchor} rotation-y={globe.yaw} scale={.66}>
          <SeasonModel model={year} room={!virtual} press={index=>holdTap({id:'season-'+index})}/>
        </group>}
        {globe && lookout && <group name="Earth observatory" position={globe.anchor} rotation-y={globe.yaw}>
          <EarthSky model={lookout} choose={id=>holdTap({id:'sky-'+id})} aim={point=>setAim(point,lookout)} leave={()=>clearAim(lookout)}/>
        </group>}
        {globe && descent && <group name="Venus probe" position={globe.anchor} rotation-y={globe.yaw}>
          <Venus model={descent} xr/>
        </group>}
        {globe && shadowReplay && <group name="Lunar eclipse" position={globe.anchor} rotation-y={globe.yaw}>
          <LunarShadowModel model={shadowReplay} tap={()=>holdTap({id:'shadow-moon'})}/>
        </group>}
        {globe && dawn && <group name={dawn.lunar?'Shackleton lookout':'Mercury lookout'} position={globe.anchor} rotation-y={globe.yaw}>
          <Sunrise model={dawn} xr/>
        </group>}
        {globe && dive && virtual && <group name="Ocean exhibit" position={globe.anchor} rotation-y={globe.yaw}>
          <Ocean model={dive} cache={oceanCache} xr/>
        </group>}
        {globe && plumes && <group name="Enceladus exhibit" position={globe.anchor} rotation-y={globe.yaw}>
          <Enceladus model={plumes} xr press={()=>holdTap({id:'enceladus-ice'})}/>
        </group>}
        {globe && section && <group name="Jupiter exhibit"  position={globe.anchor} rotation-y={globe.yaw} scale={.415}>
          <JupiterModel model={section} press={area=>holdTap({id:'interior',section:area})}/>
        </group>}
        {asteroid && <group position={asteroid.anchor} rotation-y={asteroid.yaw} name="Bennu exhibit">
          <RoomBennu view={asteroid.rock} tap={()=>holdTap({id:'bennu'})}/>
        </group>}
        {signal && <group position={signal.anchor} rotation-y={signal.yaw} name="Voyager station">
          <group scale={.078} pointerEvents="none"><VoyagerRig view={signal.model} stereo/></group>
          <SignalClock view={signal.model}/>
          {signal.model.status==='ready' && (signal.model.inspect?['voyager']:['voyager','transmit']).map(id=>
            <mesh key={id} name={'target-'+id} position-x={signal.model.inspect?0:id==='voyager'?.42:-.624}
              onPointerDown={e=>{e.stopPropagation();holdTap({id})}} {...pointAt(signal.model)}>
              <sphereGeometry args={[signal.model.inspect?.31:id==='voyager'?.19:.295,24,16]}/>
              <meshBasicMaterial transparent opacity={0} depthWrite={false}/>
            </mesh>)}
        </group>}
        <SpaceHands hiddenRef={spaceDim} />
        <mesh ref={spot} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={ignoreRaycast}>
          <ringGeometry args={[SAFE_SPOT.radius - 0.02, SAFE_SPOT.radius, 64]} />
          <meshBasicMaterial ref={spotMaterial} color="#7fb4ff" transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
        {journey.flash && !book.visible && !browsing && !card && <LightPanel flash={journey.flash} select={world=>{
          pressedButton(true);
          journey.selectLight(world);
        }} place={panel=>{
          panel.visible=flightRef.current.placed;
          panel.position.copy(flightRef.current.bar);
          panel.position.y+=.16;
          panel.up.copy(live.up);
        }}/> }
        {book.card && <Panel texture={book.card} size={.29} aspect={1024/432} place={panel=>{
          placeControl(panel);
          panel.pointerEvents='none';
          panel.position.copy(flightRef.current.bar);
          panel.position.y+=.435;
        }}/>}
        <group renderOrder={readingJourney ? 1001 : 0}>
        {!book.visible && card && <Panel aboveTerrain={readingJourney} texture={card} size={strip ? .096 : .26} aspect={strip ? 7 : 3} place={panel=>{
          placeControl(panel);
          panel.pointerEvents='none';
          panel.position.copy(flightRef.current.bar);
          panel.position.y+=readingJourney ? .35 : strip ? .35 : .425;
        }}/>}
        {readingJourney && !book.visible && !enterStop && journey.stops.map(({scene}, i) => (
          <SceneButton key={scene} step={i+1} aboveTerrain path={'chapters/'+scene+'.jpg'}
            action={{ icon:'journey', label:`Stop ${i+1} · ${destinations[scene]}`,
              selected:i===journey.index, press:()=>chooseStop(i) }}
            place={panel=>{
              const flight=flightRef.current;
              placeControl(panel);
              panel.position.copy(flight.bar).addScaledVector(flight.barRight,(i-(journey.stops.length-1)/2)*.108);
              panel.position.y+=.14;
            }}
            titleAt={panel=>{
              panel.position.copy(flightRef.current.bar);
              panel.position.y+=.53;
            }}
          />
        ))}
        </group>
        {browsing && choices.map((choice, index) => {
          const props: BarButtonProps = {
            journeySize:showingJourneys ? journeys[index].count : undefined,
            titleAt:showingJourneys ? panel=>{
              panel.position.copy(flightRef.current.bar);
              panel.position.y += .56;
            } : undefined,
            previewScope: scope,
            voiceFocus: clips.playing?.voice ? clips.playing.label : undefined,
            hintBelow: !!focusId || !!surface || index>=3,
            clip: clips.playing?.label === choice.label ? clips.playing : undefined,
            action: {...choice, press:()=>choose(choice)},
            place: panel => {
              const flight = flightRef.current;
              placeControl(panel);
              // On arrival Saturn crosses the lower row at arm’s reach.
              // Keep the requested gallery clear of the tabletop and its hit targets.
              const home = !focusId && !surface;
              const offset = home ? ((index % 3) - 1) * (showingJourneys ? .26 : .245) : (index - (choices.length - 1) / 2) * .17;
              panel.position.copy(flight.bar).addScaledVector(flight.barRight, offset);
              panel.position.y += showingJourneys ? 1.045-Math.floor(index/3)*.17 : home ? (index<3 ? 1.01 : .82) : .19;
              if (home) {
                const factor = showingJourneys ? 1.53 : 1.4;
                panel.scale.x *= factor;
                panel.scale.y *= factor;
              }
            },
          };
          return choice.path
            ? <SceneButton key={choice.label} path={choice.path} {...props} />
            : <BarButton key={choice.label} {...props} />;
        })}
        {aperture && <RoomWindow placement={aperture} entering={!portal} onEntered={()=>setEntry(undefined)}/>}
        {/* A nearby ridge can cover both rows, including Leave, after returning
            from a photo. Keep only the requested toolbar above the terrain. */}
        <group renderOrder={aperture || lunarAnchor || readingJourney ? 1001 : 0}>
        {[primary,secondary].map((row, level) => row.map((action, index) => (
          <BarButton
            key={action.label}
            aboveTerrain={!!lunarAnchor || readingJourney}
            hintBelow={readingJourney || (!level && !!secondary.length)}
            action={{...action, press: () => { controls.show(); action.press(); }}}
            place={panel => {
              const flight = flightRef.current;
              placeControl(panel, action.fixed);
              if (level && !controls.expanded) {
                panel.visible = false;
                panel.pointerEvents = 'none';
              }
              const offset = (index - (row.length - 1) / 2) * BAR.spacing;
              panel.position.copy(flight.bar).addScaledVector(flight.barRight, offset);
              if (level) panel.position.y += .13;
              // Leave the skids clear even with the controls revealed.
              if(byVehicle && !signal && !readingJourney)panel.position.y-=.33;
            }}
          />
        )))}
        </group>
      </XROrigin>
      {(signal||showingCraft||selectable)&&<AimDot/>}
      {visiting?.marker && <TerrainMarker id={visiting.anchor.id} point={visiting.marker} confirm={confirmMoonStep}/>}
      {surface?.dune && !signal && <DuneMarker site={surface.dune} land={stepToMarker} />}
      {surface && !signal && <ambientLight intensity={1.2} />}
      {ground && !signal && <group onPointerOut={groundAim?.onPointerOut} onPointerMove={e=>{
        groundAim?.onPointerMove(e);
        if (selectable && e.object.name === 'Dragonfly flight path' && e.index !== undefined)
          scoutScrub.move(e.pointerId, drive.flight, e.index / 1000, drive.motion);
      }} onPointerDown={e=>{
        if(!selectable)return;
        e.stopPropagation();
        if(e.object.name==='Dragonfly flight path' && drive.flight?.guide && e.index!==undefined){
          takeTap();
          pressedButton(true);
          // A drag must never carry the headset back and forth. While
          // following, a deliberate press moves to one paused pose.
          if (chase) drive.seek(e.index / 1000);
          else drive.grabPath(e.pointerId, e.index / 1000);
          return;
        }
        holdTap({id:'dragonfly', part: byVehicle ? craftContact(e) : undefined});
      }}>
        <TitanGround drive={byVehicle?drive:undefined} passage={ice && departure ? {view:ice.ice,direction:departure.direction}:undefined}
          shower={ground.shower} window={ground.window} part={component} anchor={chase && airborne ? airborne : ground.anchor} mare={ground.anchor.mare} paused={ground.paused}
          clock={ground.clock} selectable={selectable} onVehicle={setVehicleReady}/>
      </group>}
      {/* XR hit testing traverses invisible groups. The hidden ring chart
          can otherwise intercept a ray meant for the exhibit in front. */}
      <group ref={system} visible={false} intersectChildren={!active}>
        {lineup && <group name="Tide comparison" ref={row} quaternion={lineup.turn}
          scale={BODY_BY_ID.get('jupiter')!.radius * .58}>
          <ambientLight intensity={.46} color="#d5e0ff"/>
          <primitive object={lampTarget}/>
          <directionalLight target={lampTarget} position={[-4,3,3]} intensity={4.2} color="#fff8ee"/>
          {lineupMoons.map(id=><Portrait key={id} id={id} heat={lineup.portraitHeat} clock={clock} cinema={false}
            grab={(moon,tideMap,dial)=>holdTap({id:moon,tideMap,dial})}/>)}
        </group>}
        <group visible={!lineup}>
        {/* Brighter than the flat-screen app: in a lit room an unlit night side reads as a black hole. */}
        <ambientLight ref={ambient} intensity={eclipse ? .75 : lunarAnchor ? .24 : pass ? 0.95 : 0.7} />
        {eclipse ? <EclipseGuide offset={eclipse.offset} axis={moonSun} radius={BODY_BY_ID.get('io')!.radius}/> : visiting ? <SurfaceSun eye={moonEye} axis={moonSun}/> : pass
          ? <directionalLight name="Transit sunlight" position={pass.sunlight} intensity={3.5} color="#fff8ee" />
          : <pointLight position={[0, 0, 0]} intensity={1.0} color="#fff8ee" decay={0} />}
        {!pass && !eclipse && !visiting && (!ascent || focusId==='sun') && <SunGlow />}
        {/* The bodies bring hit areas of their own from the flat-screen app, some larger than the
            tap targets below and so in front of them. Here the tap targets alone take input. */}
        <group pointerEvents="none">
        {pass && <TransitGuide key={pass.id} room={live} sunlight={pass.sunlight} onIce={!!passSite} trace={pass.trace}
          report={(status, stop) => setPass(prev => {
            if (prev?.id !== pass.id) return prev;
            if (stop && prev.stop === stop) return {...prev, status, paused:true, stop:undefined};
            return {...prev, status};
          })} />}
        <group visible={!pass && !eclipse && !visiting && (!ascent || focusId==='sun')}><SunMesh room={live.background} showLabel={false} paused={reducedMotion} /></group>
        <EntryIce.Provider value={entryIce}>
        <RingPointer.Provider value={ringPointer}>
        <EarthSiteContext.Provider value={chartOpen&&focusId==='earth'&&earthPin?.session===session ? {site:siteFromNormal(earthPin.normal),select:()=>{}}:undefined}>
        {planets.map((planet) => (
          <PlanetOrbit
            key={planet.id}
            planet={planet}
            roomDisk={jupiterDisk}
            roomLift={planet.id==='jupiter'?lift:undefined}
            roomPlumePaths={plumePaths.visible}
            roomSite={planet.id==='jupiter' ? lunarAnchor?.id : undefined}
            roomFrame={returnFrame ?? (planet.id==='jupiter' ? visiting?.eclipse?.frame ?? eclipse?.frame ?? cloudOrbit?.sky?.orbit ?? clouds?.sky?.orbit : undefined)}
            roomSun={planet.id==='jupiter' && (visiting || eclipse) ? moonSun : undefined}
            room={live}
            pointedIds={!focused || focused.id === planet.id ? pointed : undefined}
            stormGuide={planet.id==='jupiter' && !active && !lineup ? stormGuide : undefined}
            roomPass={planet.id==='jupiter'?pass:undefined}
            visible={ascent ? planet.id===family : (!pass && !eclipse && !visiting) || planet.id==='jupiter'}
            hideGlobe={!!ascent && focusId==='moon' && planet.id==='earth'}
            moons={drawsMoons(planet.id) ? (pass || eclipse ? transitMoons : getMoonsByPlanet(planet.id)) : undefined}
            showMoons={drawsMoons(planet.id)}
            showMoonLabels={false}
            tideSound={planet.id === 'jupiter' && tideSound.enabled ? tideSound : undefined}
            alignmentClock={rhythm && planet.id==='jupiter'?clock:undefined}
            circularOrbits={visibleOrbits==='circular'}
            ioMap={planet.id==='jupiter' ? ioMap : undefined}
            insideIo={insideIo}
            ioFlex={ioFlex}
            ioSpot={marked?.index}
            headsetSpectrum={planet.id === 'saturn' && moonsOf === 'saturn'
              ? { infrared: focusId === 'titan' && infrared, reducedMotion, displayedIR, displayed: setDisplayedIR }
              : undefined}
            roomAurora={aurora.focused ? aurora.compare ? 'compare' : 'normal' : undefined}
            selectedMoonId={lift ? undefined : focusId === 'moon' || focusId === 'titan' || (rhythm && focusId && resonant(focusId)) ? focusId : undefined}
            tideSource={tideSource}
            tidalArrows={tidalView && tides && planet.id === 'jupiter'}
            acceleration={acceleration}
            pullPair={overviewGravity && planet.id==='jupiter' ? gravity : undefined}
            showResonance={rhythm && (!visiting || !!lift) && family==='jupiter' && planet.id==='jupiter'}
            moonsInteractive={false}
            paused={planet.id === 'jupiter' ? jupiterPaused : sharedSky?.paused ?? reducedMotion}
            showLabel={false}
          />
        ))}
        </EarthSiteContext.Provider>
        </RingPointer.Provider>
        </EntryIce.Provider>
        </group>
        {ringId && focused && bandReading && bandReading.ring.userData.destination.id===ringId && <RingReading body={focused} contact={bandReading}/>}
        {pass && passSite && !book.visible && (['io','europa'] as const).map(moon =>
          <TransitTarget key={pass.id + moon} moon={moon} room={live} sunlight={pass.sunlight}
            select={caster=>{
              const target = {id:'transit-shadow',shadow:{pass:pass.id,site:passSite,caster}};
              if (flightRef.current.grips.size > 0) holdTap(target);
              else tap(target);
            }} />)}
        {overviewGravity && <SweepTarget clock={clock}/>}
        {overviewGravity && clock.counting && <>
          <RecordTarget inner="io" />
          <RecordTarget inner="europa" />
        </>}
        {tappable.map((body) => (
          <TapTarget pointers={pointers} key={body.id} body={body} precise={pickMoon===body.id||(body.id==='earth'&&!!chartOpen&&focusId==='earth')} ioMap={inspecting && body.id==='io' ? ioMap : undefined}
            onTap={(point,normal)=>{
              const target=targetAt(body.id,point,normal);
              if (flightRef.current.grips.size > 0) holdTap(target);
              else tap(target);
            }} onHover={(over) => setHoveredId((current) => (over ? body.id : current === body.id ? null : current))} />
        ))}
        {/* The name grows when pointed at, so it is clear what a tap will choose. */}
        {tappable.filter(body=>!session || body.id===focusId || pointed.includes(body.id) || body.id===hoveredId).map(body => (
          <BodyLabel
            key={body.id}
            body={body}
            arrows={tidalView && tides && body.id === focusId}
            source={body.id === tideSource?.target ? tideSource.source : undefined}
            returnToJupiter={inspecting && body.id === 'io' ? back : undefined}
            large={body.id === focusId || pointed.includes(body.id) || body.id === hoveredId}
          />
        ))}
        {linkedPin && !virtual && <MoonMarker spot={linkedPin.spot}/>}
        {pickMoon && markedSpot && <MoonMarker spot={markedSpot}/>}
        {marked && <HeatReading arrows={tidalView && tides} site={marked}/>}
        <AimDot />
        </group>
      </group>
    </GraphicsQualityContext.Provider>
  );
}
