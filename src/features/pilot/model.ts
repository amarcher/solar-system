import { rockyWorld } from './rockyWorld';
import { cloudWorld } from './cloudWorld';
import { MathUtils } from 'three';
import { planets } from '../../data/planets';
import { moons } from '../../data/moons';
import type { Destination } from '../visit/picking';

export type Place = {
  planet: string;
  level: 'system' | 'orbit' | 'sky' | 'surface';
  moon?: string;
  site?: number[];
  ringShadow?: boolean;
  ringSky?: boolean;
  moonrise?: { start?: number; turn: number };
  melas?: boolean;
  olympus?: boolean;
  mappedRoute?: boolean;
  // Body-fixed radial at the moment the viewer left this world.
  departure?: number[];
  ioOrigin?: import('./ioHeat').IoSite;
  feature?: 'tide-lineup' | 'tycho' | 'io-transit' | 'europa-eclipse';
  // Stable across camera changes. Only a new staging or replay resets the moons.
  flyover?: import('./expedition').Flyover;
  ioPass?: number;
  trace?: import('./ioTransit').Caster;
  observerOffset?: number[];
};
export type Aim = {
  dragonfly?: import('../dragonfly/inspection').Inspection;
  mare?: boolean;
  passage?: import('./flightControls').Passage;
  hop?: ReturnType<typeof import('./moonHop').planHop>;
  homeward?: ReturnType<typeof import('./dragonflyReturn').planReturn>;
  shoreRun?: import('./coastalGuide').ShoreRun;
  descent?: import('./titan').Descent;
  grounded?: boolean;
  optical?: number;
  manual?: boolean;
  course?: number;
  melasLeg?: { remaining:number; yaw:number };
  glance?: { from: number; fromPitch?: number; delta: number; elapsed: number; forward: boolean };
  siteTurn?: {normal:number[];elapsed:number;yaw:number;pitch:number};
  ioTurn?: { site: import('./ioHeat').IoSite; elapsed: number; yaw: number; pitch: number };
  sunAboveHorizon?: boolean;
  pan?: { rings?: boolean; solar?: boolean; opening?: { bearing: number; altitude: number }; bearing?: number; target?: import('./galileanSky').Companion; elapsed: number; yaw: number; pitch: number };
  dated?: boolean;
  eclipse?: import('./eclipse').EclipseLens;
  sunrise?: { seconds: number };
  cruise?: import('./flight').Cruise;
  yaw: number;
  pitch: number;
  zoom: number;
};
export const neutral = (): Aim => ({ yaw: 0, pitch: 0, zoom: 1 });
export type Intent =
  | 'back'
  | 'up'
  | 'home'
  | 'pause'
  | 'play'
  | 'light'
  | 'menu'
  | 'hide'
  | 'voice'
  | 'inspect'
  | 'settled'
  | 'land'
  | 'go'
  | 'fly'
  | 'hover'
  | 'faster'
  | 'slower'
  | 'higher'
  | 'lower'
  | 'clock'
  | 'sunrise'
  | 'cinema';
export type Pilot = {
  rise?: import('./europaRise').EuropaRise;
  startRise?: (duration?: number, hold?: boolean) => void;
  finishRise?: () => void;
  jupiterDisk?: import('./jupiterDisk').JupiterDisk;
  moonMarker?: boolean;
  markMoonSite?: (site: number[], x: number, y: number) => void;
  markDune?: (site: import('./dragonflyReturn').DuneSite, x: number, y: number) => void;
  skyFrame?: import('./skyFrame').SkyFrame;
  ringView?: import('./ringSky').RingSky;
  cloudSky?: import('./jupiterMoonrise').JupiterMoonrise;
  resumeSky?: boolean;
  showEclipse?: (side:'earth'|'space'|'tycho', restart?:boolean) => void;
  runEclipse?: (demo:string) => string | undefined;
  shadowView?: import('./shadowView').ShadowView;
  preparingCoast?: boolean;
  activeScene?: import('./expedition').Expedition;
  discovery?: import('./expedition').Expedition;
  compareAurora?: boolean;
  lightning?: import('./lightning').JovianLightning;
  cloudSound?: import('./cloudSound').CloudSound;
  drive?:import('../dragonfly/useRotorDrive').RotorDrive;
  tideSound?: ReturnType<typeof import('./tideSound').useTideSound>;
  titanSound?: ReturnType<typeof import('./titanSound').useTitanSound>;
  titanMeter?: import('./titanReading').TitanMeter;
  choosePreview?: (message: string) => string | undefined;
  showNearby?: () => string;
  closeChoices?: () => void;
  stormGuide?: import('./stormGuide').StormGuide;
  photoBrief?: string;
  sceneReading?: (question: string, sight?: import('../../voice/sightline').Sightline) => string | undefined;
  shower?: import('./titanRain').Shower;
  seaClock?: { value: number };
  canReturnToSite?: boolean;
  surfaceFootprint?: number[];
  startPlanetFlight?: (world: import('./rockyWorld').FlightPlanet | 'olympus') => string;
  siteView?: (action: 'orbit' | 'return-site') => string;
  landingPreview?: number[];
  markHorizon?: () => string;
  landingTarget?: Destination;
  horizon?: string;
  galileanSky?: import('./galileanSky').GalileanSky;
  lookParent?: (target?:import('./galileanSky').Companion) => string;
  reportHorizon?: (band: string) => void;
  place: Place;
  aim: Aim;
  flightControl?: (action: import('./flightControls').FlightControl) => string;
  nearDragonfly?: boolean;
  reportDragonfly?: (ready: boolean) => void;
  returnDragonfly?: () => string;
  inspectDragonfly?: () => string;
  visitTitanMap?: (view: import('../dragonfly/mission').MapView) => void;
  returnToMap?: () => void;
  shore?: () => string | undefined;
  frame?: (request: import('./optics').LensRequest) => string;
  explore?: (scene: Exclude<import('./expedition').Expedition, 'eclipse'>, pair?: import('./pullGuide').PullPair) => void;
  compareShape?: (circular: boolean) => void;
  visitReportWorld?: (target: Destination, restore: () => void) => void;
  send: (intent: Intent, target?: Destination) => void;
  cinema: boolean;
  instant: boolean;
  transit?: boolean;
  ioCrossing?: string;
  reportCrossing?: (status: string, stop?: import('./ioTransit').TransitStop) => void;
  iceShot?: boolean;
  ringPlane?: boolean;
  tideSource?: import('./tideSource').TideSource;
  tidalArrows?: boolean;
  tideReference?: boolean;
  portraitHeat?: boolean;
  insideIo?: boolean;
  plumePaths?: boolean;
  ioHeat?: boolean;
  lastSpot?: import('./ioHeat').IoSite;
  hotSpot?: import('./ioHeat').IoSite;
  locateHeat?: (message: string) => string | undefined;
  resonance?: boolean;
  surfaceClock?: import('./alignment').ResonanceClock;
  acceleration?: boolean;
  pullPair?: import('./pullGuide').PullPair;
  alignmentClock?: import('./alignment').ResonanceClock;
  align?: (request: import('./alignment').AlignmentRequest) => string;
  circular?: boolean;
};
// Share availability with Stella. Actual visibility also depends on the camera.
export function returnSite(pilot: Pilot) {
  if (pilot.place.level !== 'orbit' || !pilot.canReturnToSite || pilot.cinema ||
      pilot.insideIo || pilot.ioHeat || pilot.landingPreview) return;
  return pilot.place.departure;
}

export function travel(p: Place, t: Destination, land = false): Place {
  const planet = t.kind === 'moon' ? moons.find((m) => m.id === t.id)!.parentPlanetId : t.id;
  const encounter = p.ioPass && planet === 'jupiter' ? { ioPass: p.ioPass } : {};
  if (t.kind === 'moon')
    return {
      ...encounter,
      level: land ? 'surface' : 'orbit',
      planet,
      moon: t.id,
      ...(land && t.site && { site: t.site }),
      ...(land && t.site && t.id === 'io' && t.hotSpot && { ioOrigin: t.hotSpot }),
    };
  if (t.kind === 'sun') return { planet: p.planet, level: 'system' };
  return land
    ? { ...encounter, planet, level: 'sky', site: t.site }
    : { ...encounter, planet, level: 'orbit' };
}
export function pullBack(p: Place): Place {
  const encounter = p.ioPass ? { ioPass: p.ioPass } : {};
  if ((p.feature === 'io-transit' || p.feature === 'europa-eclipse') && p.level === 'surface') return { ...p, level: 'orbit' };
  if (p.level === 'surface') return { ...encounter, level: 'orbit', planet: p.planet, moon: p.moon };
  if (p.level === 'sky' || p.moon) return { ...encounter, level: 'orbit', planet: p.planet };
  return { level: 'system', planet: p.planet };
}
export function surfacePitch(moon: boolean, offset: number, id?: string) {
  return MathUtils.clamp(
    (id === 'titan'
      ? -0.095
      : id === 'moon'
        ? 0.23
        : id === 'europa'
          ? 0.34
          : rockyWorld(id) ? -0.06 : cloudWorld(id)
            ? 0.09
            : moon
              ? 0.47
              : 0.26) + offset,
    -Math.PI / 2,
    Math.PI / 2,
  );
}
export function parseCommand(text: string): [Intent, Destination?] | undefined {
  const s = text
    .toLowerCase()
    .replace(/[.,!?]/g, '')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  if (/^(fly|start flying|cruise)$/.test(s)) return ['fly'];
  if (/^(hover|stop flying)$/.test(s)) return ['hover'];
  if (s === 'faster' || s === 'slower') return [s];
  if (s === 'higher' || s === 'lower') return [s];
  if (/^(go |take me )?back$/.test(s)) return ['back'];
  if (/^(ascend|up|go up|orbit|pull back|zoom out)$/.test(s)) return ['up'];
  if (/^(home|solar system|go home)$/.test(s)) return ['home'];
  if (/^(pause|stop|freeze)( time| motion)?$/.test(s)) return ['pause'];
  if (/^(resume|play|start)( time| motion)?$/.test(s)) return ['play'];
  if (/^(sunlight|toggle sunlight)$/.test(s)) return ['light'];
  if (/^(what is that|what's that|inspect)$/.test(s)) return ['inspect'];
  if (/^(go there|take me there)$/.test(s)) return ['go'];
  if (/^(?:land( here)?|touch down|set (?:me|us) down(?: here)?)$/.test(s)) return ['land'];
  const name = s
    .replace(/^(take (?:me|us) to|show (?:me|us)|fly to|go to|land on|focus on|follow|visit|see) /, '')
    .replace(/^the /, '');
  const m = moons.find((m) => m.name.toLowerCase().replace(/^the /, '') === name || m.id === name);
  const body = m ?? planets.find((p) => p.id === name);
  if (body)
    return [
      s.startsWith('land on ') ? 'land' : 'go',
      { kind: m ? 'moon' : 'planet', id: body.id, name: body.name },
    ];
}

// Controllers supply the same resolved world and local site as a touch ray.
// Tabletop selection must not transport the viewer out of the anchored model.
export function resolveGesture(
  environment: 'screen' | 'tabletop' | 'immersive',
  gesture: 'select' | 'hold' | 'menu' | 'back',
  target?: Destination,
): [Intent, Destination?] {
  if (gesture === 'menu' || gesture === 'back') return [gesture];
  if (!target) return ['menu'];
  return [gesture === 'hold' || environment === 'tabletop' ? 'inspect' : 'go', target];
}

// Keep the local moons mounted while widening from a planet to its solar orbit.
export function canFrameOrbit(place: Place) {
  return place.level === 'orbit' && !place.moon;
}
export const orbitContextZoom = 1.9;
export const wholeOrbitZoom = 9;
export function nextOrbitZoom(zoom: number) {
  if (zoom < orbitContextZoom - 0.05) return orbitContextZoom;
  if (zoom < wholeOrbitZoom - 0.05) return wholeOrbitZoom;
}
