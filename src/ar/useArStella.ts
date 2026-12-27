import { skyTurns } from '../voice/sightline';
import { ringPhoto, ringPhotoRequest } from '../features/pilot/ringPhoto';
import { flightCue } from '../features/dragonfly/scoutGuide';
import { distanceReading, moonRuler, ringReading } from '../voice/diameterPair';
import {hint as descentHint} from '../features/venus/descent';
import { Dawn, hint as dawnHint } from '../features/mercury/dawn';
import { plates as plumePhotos } from '../features/plumes/photos';
import { Plumes, hint as plumeHint } from '../features/plumes/model';
import { plumeGuide } from '../features/pilot/ioEruption';
import { rainBrief } from '../features/pilot/titanRain';
import { cloudAction, type CloudFlight, type CloudAction } from './cloudFlight';
import { windRequest, windBrief } from '../features/pilot/jovianWind';
import { windowCommand, windowNames, windowBrief, type WindowWorld } from './worldWindows';
import {ioInteriorBrief,ioInteriorHint} from '../features/pilot/ioInterior';
import {edgeHint,type RingVisit} from '../features/rings/edge';
import { portraitHint } from '../features/pilot/portraitGuide';
import { asksPerseverance } from '../features/curiosity/singing';
import {welcome,welcomeConversation} from '../voice/welcome';
import { sceneSuggestions, spokenSuggestion } from '../voice/suggestions';
import { marsCommand } from '../features/curiosity/mars';
import { bennuCommand, type Bennu } from '../features/bennu/model';
import { ringHint } from '../components/scene/ringShadow';
import { mutualPullRequest, pullExplanation, type PullPair } from '../features/pilot/pullGuide';
import { selkAnswer } from '../features/dragonfly/selk';
import { backToTitanMap, glintAnswer } from '../features/dragonfly/mission';
import { partBrief, type CraftPart } from '../features/dragonfly/parts';
import { isPassage, type Passage } from '../features/pilot/flightControls';
import { StarDance } from '../features/gaia/model';
import { Sunsets } from '../features/sunsets/model';
import { orionRequest } from '../features/clipper/orion';
import { earthset } from '../data/earthset';
import { flybyRequest } from '../features/clipper/model';
import { goldCommand, goldDates } from '../voice/escapade';
import { clipperCommand } from '../voice/clipper';
import { terraDates, terraDateQuestion, terraCommand } from '../voice/terra';
import { photographic } from '../features/pilot/kraken';
import { jupiterPhotoRequest } from '../features/pilot/opal';
import { gale, galeAnswer, sunsetHint } from '../features/curiosity/sunset';
import { hexagonHint } from '../features/rings/hexagon';
import { goldPair, clipperPair, terraPair, opal, photoVisitRequest, titanPhotoSite, archiveRequest, photoBrief, type PhotoView } from './photoView';
import { flyoverIds, flyoverWorld, isFlyover } from '../features/pilot/expedition';
import { galileoContext } from '../features/pilot/galileoTerrain';
import { galilean, skyNames, type Companion } from '../features/pilot/galileanSky';
import {voyagerRequest,type Signal} from '../features/voyager/model';
import { discoveries, finishedDiscoveries, nextDiscovery, discoveryBrief } from '../voice/discovery';
import { browseJourneys, menuBrief } from './journeyGallery';
import { controlRequest } from './headsetControls';
import { apollo, apolloCommand } from '../features/pilot/apollo';
import { auroraPhoto, asksAuroraPhoto, backToAurora } from '../features/pilot/auroraPhoto';
import { ioPhoto, ioPhotoRequest, plumePhoto } from '../features/pilot/ioPhotos';
import { portraitBrief, ioReadingAnswer, requestedSite, type IoSite } from '../features/pilot/ioHeat';
import {isAlignment, isOrbitPace, type OrbitPace, type AlignmentRequest} from '../features/pilot/alignment';
import type { OrbitMode } from './arVoice';
import { keepView, nearbyRequest, earthRequest, titanRequest, guideRequest, createTurnGuard } from '../voice/guideRequests';
import { coronagraphRequest } from '../voice/coronagraph';
import { returnToReport } from '../voice/newsWorlds';
import { headsetNews } from './headsetNews';
import { newsTool } from '../voice/newsTopic';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { orbitHint, type PointOrbit } from '../voice/orbitGuide';
import { Conversation } from '@elevenlabs/client';
import { note } from './launch';
import { moonVisitRequest, FIRST_MESSAGE, UNSUPPORTED_REPLY, UNSUPPORTED_TOOLS, arSceneContext, bodyName, findBodyId, findMoonId } from './arVoice';

/** What the scene lets the voice guide do. */
export interface ArControls {
  journal?:(message:string)=>string|undefined;
  clouds?:CloudFlight;
  returnClouds?:boolean;
  cloudCommand:(action: CloudAction)=>string;
  skyJourney?:string;
  preparingCoast?:boolean;
  windowWorld?:WindowWorld;
  guidedWindow?:string;
  diveEntry?:string;
  openChapter?:(link:import('../journey/chapterLink').ChapterLink)=>boolean;
  previewWorld?:(world:WindowWorld)=>boolean;
  chapterChoice?: string;
  chapterStrip?: boolean;
  journey?:import('../journey/useJourney').Journey;
  ringVisit?:RingVisit;
  canyonCommand?:(message:string)=>string|undefined;
  jezero?: import('../features/curiosity/jezero').Jezero;
  photo?: PhotoView;
  windGrid?: Uint8Array | null;
  reducedWinds?: boolean;
  visitMap: () => boolean;
  fromMap: boolean;
  locatePhoto: (message: string) => boolean;
  showPhoto: (id: string, fromReport?: boolean, routeSeconds?: number) => boolean;
  section?:import('./jovianApproach').JovianApproach|import('./lunarShadow').LunarShadow|StarDance|Sunsets|import('../features/interior/jupiter').JupiterSection|Plumes|import('../features/ocean/dive').Dive|import('../features/mercury/dawn').Dawn|import('../features/venus/descent').Descent|import('./observatory').Observatory|import('../features/seasons/model').Seasons|import('../features/neptune/passage').Passage|import('../features/dot/model').BlueDot;
  rock?:Bennu;
  openBennu:(site?:boolean)=>boolean;
  signal?:Signal;
  craftStatus?:import('./rotorcraft').CraftStatus;
  openSignal:()=>boolean;
  showingJourneys?: boolean;
  openJourneys?: () => string;
  nearby: () => string;
  pointOrbit?: PointOrbit;
  showDiameters?:(pair:import('../voice/diameterPair').DiameterPair)=>boolean;
  diameterPair?:import('../voice/diameterPair').DiameterPair;
  localGallery?: import('../voice/suggestions').LocalGallery;
  choosePreview?: (message: string) => string | undefined;
  earthView: (side: 'day' | 'night') => boolean;
  spectrum: (infrared: boolean) => boolean;
  titanIR: boolean;
  requestControls: (action:'show'|'hide')=>void;
  virtual:boolean;
  spaceOn:boolean;
  markHorizon:()=>boolean;
  moonPin?: import('./moonSite').MoonSpot;
  diskBrief?:string;
  moonSite?: Companion;
  plumePaths?: boolean;
  liftCommand?: (question:string)=>string | undefined;
  liftStatus?: 'paused'|'rising';
  launchSite?: Companion;
  canLift?: boolean;
  riseEntry?: boolean;
  moonMoving?: boolean;
  sharedPaused?: boolean;
  pauseSharedSky: (paused: boolean) => void;
  eclipsePaused?: boolean;
  openEclipse: () => boolean;
  pauseEclipse: (paused: boolean) => void;
  moonMarker?: boolean;
  moonReturn?: boolean;
  confirmMoonStep: () => boolean;
  undoMoonStep: () => boolean;
  ioOrigin?: IoSite;
  visitMoon:(id:Companion)=>boolean;
  steerMoon:(moving:boolean)=>boolean;
  surface?:import('./titanSite').TitanSite;
  raining?:boolean;
  previousPassage?: boolean;
  duneMarker?: boolean;
  duneReturn?: boolean;
  savedSite?:import('./titanSite').TitanSite;
  orbitTitan:()=>boolean;
  returnToSite:()=>boolean;
  inspectDragonfly:()=>boolean;
  stepAround:(direction: -1 | 1) => boolean;
  byVehicle:boolean;
  component?: CraftPart;
  rotorsOn?:boolean;
  gentleWash?:boolean;
  bedHint?:string;
  scouting?:'paused'|'flying';
  followingScout?: boolean;
  scoutMotion?: boolean;
  holdScout?:(held:boolean)=>void;
  selectable:boolean;
  seaPaused?:boolean;
  titanMotion?:import('./titanSite').TitanMotion;
  titanAction:(action:import('./titanSite').TitanAction)=>boolean;
  land:(site:import('./titanSite').TitanSite, passage?: Passage)=>boolean;
  pauseSea:(paused:boolean)=>void;
  observation?: {site:IoSite;visible:boolean};
  markSite: (site:IoSite)=>void;
  transit:string;
  transitOnIce?:boolean;
  openPass:()=>boolean;
  setPassPaused:(paused:boolean)=>void;
  lineup:boolean;
  portraitHeat?:boolean;
  gravity?:string;
  compareTides:()=>boolean;
  insideIo?:boolean;
  openDetector?:()=>boolean;
  openIoCutaway?:()=>boolean;
  forcing?:string;
  ioFlex?:boolean;
  resonance:(target?:'io-flex'|'io'|'europa'|'ganymede'|'jupiter', pair?: PullPair)=>boolean;
  orbits: OrbitMode;
  pace:(action:OrbitPace|'slower'|'faster')=>string;
  paceStatus:string;
  alignment:string;
  geometry:string;
  sceneReading?: (question: string, sight?: import('../voice/sightline').Sightline) => string | undefined;
  align:(request:AlignmentRequest|'pause'|'play')=>string;
  compare: (mode:Exclude<OrbitMode,'all'>)=>boolean;
  /** Fly to a body, or back to the room view with null. False if the scene is not ready. */
  openDive: (link: import('../features/ocean/link').OceanLink) => boolean;
  openStudy: (body:'approach'|'shackleton'|'earth-year'|'saturn-year'|'lunar'|'solargraph'|'gaia'|'sunsets'|'rings'|'pale'|'neptune'|'uranus'|'earth'|'jupiter'|'enceladus'|'oceans'|'mercury'|'venus',query?:string)=>boolean;
  flyTo: (id: string | null) => boolean;
  /** One step back: from a moon to its planet, from a planet or the Sun to the room. False if the scene is not ready. */
  back: (toReport?:boolean) => boolean;
  refreshFlyby?:()=>void;
  focusId: () => string | null;
}

function atOverview(view: ArControls | null) {
  return view?.focusId()===null && !view.preparingCoast && !view.surface && !view.photo && !view.section &&
    !view.signal && !view.rock && !view.diameterPair && !view.windowWorld && !view.diveEntry &&
    !view.skyJourney && !view.moonSite && !view.craftStatus && !view.journey?.active;
}

function headsetLocation(view:ArControls) {
  const world = view.focusId() ?? undefined;
  const surface = view.moonSite === 'europa' ? 'europa' :
    flyoverIds.find(id => flyoverWorld[id] === view.moonSite);
  const current = view.eclipsePaused !== undefined ? 'europa-eclipse' : surface ?? view.surface ?? (view.lineup ? 'tide-lineup' : view.transit ? 'io-transit' :
    view.orbits === 'all' ? undefined :
    world === 'io' ? (view.ioFlex ? 'io-flex' : 'io-heat') :
    world === 'europa' ? 'europa-flex' : world === 'ganymede' ? 'ganymede-flex' : 'resonance');
  return {world,current} as const;
}

function sceneDescription(id: string | null, view: ArControls | null) {
  if (view?.showingJourneys) return menuBrief;
  if (view?.chapterChoice) return 'Still in passthrough. The visitor is considering ' + view.chapterChoice +
    '. Only the visitor can select the star to enter space. The arrow returns to journey notes. Wait for arrival before describing the destination.';
  if (view?.preparingCoast) return 'Preparing Kraken Mare. Keep the current view until arrival is confirmed. Back cancels this request. Do not describe the shore yet.';
  if (view?.diameterPair) {
    const {a,b} = view.diameterPair;
    if(view.diameterPair.spaced) return '[Orbital distance] '+distanceReading(view.diameterPair);
    return '[Size comparison] ' + a.name + ' on the left (' + a.diameter + ' km across), ' +
      b.name + ' on the right (' + b.diameter + ' km). The spheres share a diameter scale. The gap, spin and lighting are illustrative.' + ringReading(view.diameterPair) + ' Say “back to orbits” to return.' + (moonRuler(view.diameterPair) ? ' Offer “show their real distance”.' : '');
  }
  if (view?.diveEntry) return 'The underwater view is waiting in the room. Only the visitor can enter the ocean. Invite them to select “' + view.diveEntry + '”. Wait for the dive before describing the scene.';
  const context = describeView(id, view) +
    (view?.chapterStrip ? ' Journey notes are open. Point to a picture for its title. Select a picture to choose a stop or the gold ring to close notes.' : '') +
    (view?.openJourneys?' Offer “show me the journeys” for a picture gallery without leaving the overview.':'') +
    (view?.previewWorld && !view.windowWorld?' Offer “open a window to Kraken Mare”, “open a window to Europa” or “open a window to Saturn’s rings” while keeping the room in sight.':'') + (!view?.windowWorld && view?.journey?.brief?' '+view.journey.brief:'');
  if (!view?.spaceOn) return context;
  return (view.virtual
    ? '[Go to space active] Immersive surface visits are enabled now. The earlier room limits no longer apply. Use explore_scene for requested Titan and Galilean moon visits. Cloud flights are available at Jupiter, Saturn, Uranus and Neptune. Invite “fly through Neptune’s clouds” and wait for a confirmed hover. Back to my room restores passthrough. '
    : '[Outside the spot] Return to the marked spot to enable immersive visits. ') + context;
}

function describeView(id: string | null, view: ArControls | null) {
  if(view?.skyJourney)return view.skyJourney;
  if(view?.section)return view.section.brief();
  if(view?.clouds)return view.clouds.brief();
  if(view?.windowWorld)return (view.guidedWindow ? '['+view.guidedWindow+' preview] Entering joins the journey at this window. Back cancels the preview. ' : '') + windowBrief(view.windowWorld);
  if (view?.ringVisit) return view.ringVisit.brief();
  if (view?.rock) return view.rock.brief() + ' Select Bennu to approach Nightingale. Select again for the whole asteroid. Drag to rotate and spread two hands to magnify.';
  if (view?.photo) {
    if (view.previewWorld && !view.virtual && titanPhotoSite(view.photo) === 'kraken')
      return photoBrief(view.photo, false) + ' Offer “take me there” to open a window onto an imagined Kraken Mare in the room. Closing it restores the map.';
    const site = view.virtual && titanPhotoSite(view.photo);
    return photoBrief(view.photo,view.virtual) + (view.jezero ? ' ' + view.jezero.brief : '') + (view.photo.earth && view.photo.status === 'ready'
      ? windBrief(view.photo.winds, view.windGrid, view.reducedWinds) : '') + (site === 'titan'
      ? ' Offer “land there” to stand beside Dragonfly in illustrated dunes, away from the crater. Back returns to this map.'
      : site === 'kraken' ? ' Offer “fly over Kraken Mare” to enter a stationary hover above an imagined coast. Back returns to this image.' : '');
  }
  if(view?.craftStatus){
    if(view.craftStatus==='loading')return 'Preparing the Dragonfly miniature. Wait for confirmation.';
    if(view.craftStatus==='failed')return 'Dragonfly could not load. Offer retry or back to Titan.';
    return 'Dragonfly miniature ready. The floating model is adapted from NASA’s printable rotorcraft. Colors and size are illustrative. Drag to rotate, use two hands to reposition and resize. Select the dish, rotors or skids to highlight them, repeat to clear. With nothing highlighted, select the body to return. You can always say “back to the model”. ' + partBrief(view.component) + (view.rotorsOn?' Rotor demo enabled. Offer “stop the rotors”.':' Offer “spin the rotors”.');
  }
  if(view?.signal)return view.signal.brief(true);
  if(view?.lineup) return '[Tidal comparison] By default the three portraits are equal in size. Io, Europa and Ganymede from left to right on opening. The dashed circles show equal-volume spheres. Gold, blue and violet dots track orbital longitude. Each deformation is independently exaggerated under fixed lighting. Compare timing only. Offer “play one lap” to stop after one Ganymede lap. Below each moon bright rims track time through an orbit. Solid dots count whole orbits. Select a moon to follow, drag one sideways to scrub, or go back to the orbits. ' +
    (view.orbits==='circular' ? 'Circular comparison. All three shapes stay steady.' : 'Eccentric orbits. During one violet lap Io flexes four times, Europa twice and Ganymede once. Mutual tugs help sustain eccentricity. Jupiter drives the flexing.') +
    ' ' + portraitHint + ' ' + portraitBrief(!!view.portraitHeat) + ' ' + [view.alignment,view.paceStatus,view.geometry].filter(Boolean).join(' ');
  if(view?.eclipsePaused !== undefined && !view.moonSite) return '[AR · Europa eclipse] The gold dot marks the observer on Europa. The blue tube traces the path of blocked sunlight behind Io. Staged with enlarged moons and compressed distances. Offer “what’s blocking the Sun?” or “back”. ' +
    (view.eclipsePaused ? 'Eclipse paused. Offer “resume”.' : 'Eclipse playing. Offer “pause” or “replay the Europa eclipse”.');
  const shared = view?.sharedPaused === undefined ? '' : view.sharedPaused
    ? ' Shared moon view. Orbits paused. Offer “resume”.'
    : ' Shared moon view. Orbits moving. Offer “pause”.';
  if (view?.riseEntry && !view.virtual)
    return '[AR · Europa launch site] Gold marks the ice. Ask the visitor to choose Enter Europa. Only then offer “Rise from Europa”.' + shared;
  if (shared && view && !view.virtual) return '[AR · ' + id + '] Gold marks the shared site on this moon.' + shared;
  if(view?.liftStatus && view.moonSite)return '[VR · '+skyNames[view.moonSite]+' ascent] '+view.liftStatus+'. The terrain shrinks into the 4:2:1 teaching model. Orbits, moon sizes and flexing are exaggerated. Offer “pause ascent”, “resume ascent” or “back to my spot”. The orbital clock is separate.';
  if(view?.moonSite) return '[VR · '+skyNames[view.moonSite]+'] '+(view.moonMoving
    ? 'Flying on a fixed bearing. Look around freely. Say “hover” or squeeze the trigger on empty space to hold.'
    : 'Hovering above the surface. Look in a level direction and say “start flying” to follow it.') +
    (view.canLift?' Say “rise from '+skyNames[view.moonSite]+'” to reveal the 4:2:1 model. ':'') +
    shared + (view.diskBrief?' '+view.diskBrief:'') + (view.eclipsePaused !== undefined ? ' Staged solar eclipse on Europa. Io can block the Sun over the ice. Enlarged moons and compressed distances. ' +
      (view.eclipsePaused ? 'Eclipse paused. Offer “resume”.' : 'Eclipse playing. Offer “pause” or “replay the Europa eclipse”.') : '') +
    (view.moonMarker ? ' Terrain marked. Offer “Can I see Jupiter from there?” for a preview without moving. Select the icon or say “fly there” to step to the marker. Say “cancel marker” to stay.'
      : view.moonMoving ? '' : ' Select nearby terrain to mark a destination.') +
    (view.moonReturn ? ' Say “back to my spot” for the previous surface viewpoint.' : '') +
    galileoContext(view.moonSite) +
    (view.moonSite === 'io' ? ' The lava and plume near the default plains launch are imagined. Look left of Jupiter at launch. Elsewhere the plume may be out of sight. The 72 km illustration uses enhanced color and 60× speed. Galileo measured roughly 75 km at Prometheus. '+plumeGuide(view.plumePaths)+' Offer “show me Galileo’s photo of the plume” to compare. Offer “show me Io flex” to explain the heat, then “back to my spot” to return in hover.' : '') +
    (view.ioOrigin ? ' Started at the coordinates of ' + view.ioOrigin.name + ' (' + view.ioOrigin.code + '). Juno measured infrared emission there.' : '') +
    ' Offer “show me the original Hubble map” for Jupiter’s clouds. This is an artist’s impression with exaggerated terrain. The sky follows the accelerated model. Jupiter may be behind you or below the horizon. Offer “where is Jupiter?” or “which moons are above the horizon?” for the current viewpoint. Ask “What’s blocking the Sun?” about simulated eclipses. Face a disk and ask “What am I looking at?” to identify it by head direction. After a match with no marker, offer “take me there” for orbital focus on the next request. Say “go back to orbit” to leave.' +
    (view.orbits === 'all' ? '' : ' The 4:2:1 cycle continues here on ' + view.orbits +
      ' orbits. The orbit map compares tidal gradients. The ground stays fixed. Hover stops travel. Pause holds the moons independently. ' +
      [view.alignment, view.paceStatus, view.geometry].filter(Boolean).join(' '));
  if (view?.scouting) {
    const location = view.followingScout
      ? 'Following alongside Dragonfly, with free head tracking. Say “watch from the dunes” to step back without stopping the flight. Select a point on the path to jump there and pause. '
      : 'The visitor stays on the dunes. ' + (view.scoutMotion ? 'Only on request, “follow Dragonfly” moves the visitor with the aircraft. ' : '') + flightCue;
    return '[VR · Titan] Dragonfly scouting flight ' + view.scouting + '. ' + location +
      ' This imagined loop stirs up loose sand and returns to the original skid marks. Offer “pause flight” or “resume flight”.';
  }
  if(view?.byVehicle)return '[VR · Titan] '+(view.scoutMotion ? '“Fly with Dragonfly” explicitly opts into a moving viewpoint for the scouting loop. ' : '')+(view.bedHint??'')+' Beside the parked Dragonfly on illustrated dunes. The printable model is roughly life-size. Offer “fly Dragonfly” to watch a scouting flight. Offer “step left” or “step right” for a stationary view from the next angle. Select the dish, rotors or skids to highlight them, repeat to clear. With nothing highlighted, select the body to return. You can always say “back to my spot”. Model adapted from NASA. The finish and placement are illustrative. Offer “test the sand” to watch imagined rotor wash below the hubs. ' + partBrief(view.component) + (view.rotorsOn ? (view.gentleWash ? ' Gentle airflow. Offer “more rotor wash”.' : ' Strong airflow. Offer “less rotor wash”.') + ' Offer “stop the rotors”.' : ' Offer “spin the rotors”.');
  const scene = arSceneContext(id, view?.virtual, view?.orbits, view?.alignment, view?.transit,
    view?.surface, view?.seaPaused, view?.observation, view?.savedSite,view?.titanMotion,view?.titanIR,view?.ioFlex,view?.spaceOn,view?.transitOnIce) +
      (view?.insideIo?' '+ioInteriorBrief+' '+(view.forcing ?? ''): id==='io' && !view?.surface?' '+ioInteriorHint:'')+
      (view?.surface==='kraken'?rainBrief(view.raining)+' Offer “inspect Dragonfly” to visit the separate dune site. Say “back to my spot” to return here.':'') +
      (view?.fromMap ? ' Say “back to the map” to restore the image and its zoom.' : '');
  if (view?.duneMarker) return scene + ' Dune marked. Select the landing icon or say “land there” to step to it. Say “cancel marker” to stay.';

  if (view?.duneReturn && view.titanMotion !== 'ground') return scene + ' Say “back to my spot” for the previous dune viewpoint.';
  if(view?.previousPassage) return scene + ' The previous viewpoint arrow or “back to my spot” returns to the spot you left without starting flight.';
  if(view?.launchSite)return [scene,view.alignment,view.paceStatus,view.geometry,'From '+skyNames[view.launchSite]+'. Offer “back to my spot” to return to that launch site in hover.'].filter(Boolean).join(' ');
  if(view?.moonPin && view.observation) return [scene,view.gravity,view.paceStatus,view.geometry,
    'The selected Juno coordinates are available for a VR hover. Offer “Can I see Jupiter from there?” or “land here”. The landscape and lava are an artist’s impression.'].filter(Boolean).join(' ');
  if(view?.moonPin) return scene + ' Offer “Can I see Jupiter from there?” to check the marked sky without travelling.' + (view.moonPin.view
    ? ' Your last viewpoint on this moon is saved. Offer “take me back to my spot” to restore it in hover.'
    : ' Site marked on the rotating moon. Offer “land here” to hover over the gold marker. It may have rotated out of view.');
  if (view?.surface === 'titan' && view.titanMotion === 'ground') return scene +
    (view.duneReturn ? ' Say “back to my spot” for the previous dune viewpoint.' : '') +
    ' Select nearby sand to mark a spot, then select the marker to step there.' +
    (view.selectable ? ' Select the parked vehicle or say “inspect Dragonfly” to step closer.' : '');
  if(view?.selectable)return scene+' Select the parked vehicle or say “inspect Dragonfly” to step closer.';
  return [scene,view?.returnClouds && 'You came from Jupiter’s clouds. Offer “back to the clouds” to return to a hover at the same spot. Landing is optional.',id && 'Distant globes shrink for clarity in close-up. Use the diameter comparison for relative sizes.',id==='mars'&&sunsetHint,id==='saturn'&&hexagonHint,id==='earth'&&'Offer “show me a lunar eclipse” for Earth’s shadow or “show me A Pale Blue Dot” for a trip from Voyager 1’s photograph to Earth.',id==='neptune'&&'Offer “show me Voyager 2 at Neptune” for the 1989 flyby, then “whole path” or “look at Triton”.',id==='uranus'&&'Offer “show me a year on Uranus” for seasonal light, then “compare Earth” or “compare Saturn”.',id==='earth'&&"Tap the focused Earth to mark a location, then ask for tonight’s sky. Default Greenwich. In the sky use ‘fly to Jupiter’ for a visible planet and ‘return to my sky’ to come back.",id==='venus'&&descentHint,id==='mercury'&&dawnHint,(id==="saturn" ||id==="enceladus")&&plumeHint,id==="saturn" && (view?.virtual ? edgeHint : 'Offer “fly through Saturn’s rings” to open a window. Select Enter to start the approach. Offer “show me Pan” for an experiment with ring wakes in the room or “show me a moon breaking apart” to compare tides.'),view?.pointOrbit && orbitHint,view?.pointOrbit && (id==="saturn" || id==="uranus") && ringHint,view?.gravity,view?.paceStatus,view?.geometry].filter(Boolean).join('\n');
}

export type StellaState = 'unavailable' | 'off' | 'connecting' | 'on' | 'error' | 'blocked';

const AGENT_ID = import.meta.env.VITE_ELEVENLABS_AGENT_ID as string | undefined;

/**
 * Stella, the voice guide, in the headset view. A lean cousin of
 * useSolarConversation: the same agent, but only the tools that make sense
 * when the solar system is floating in a room.
 */
export function useArStella(controls: RefObject<ArControls | null>) {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const [state, setState] = useState<StellaState>(AGENT_ID ? 'off' : 'unavailable');
  const conversation = useRef<Conversation | null>(null);
  // A session can end while the microphone prompt or connection is pending.
  // Never let a late connection survive Leave or overwrite a newer call.
  const activeCall = useRef<symbol | null>(null);

  const stop = useCallback(() => {
    if (activeCall.current) note('Stella: call stopped');
    activeCall.current = null;
    const live = conversation.current;
    conversation.current = null;
    live?.endSession().catch(() => { /* already closed */ });
    setState((current) => (current === 'unavailable' ? current : 'off'));
  }, []);

  const start = useCallback(async () => {
    if (!AGENT_ID || activeCall.current) return;
    const token = Symbol();
    activeCall.current = token;
    let speakingStarted = false;
    let allowed = false;
    setState('connecting');
    try {
      // Ask for the microphone first so a refusal is reported plainly.
      // Keep the microphone prompt in the user gesture, even when the
      // headset's permissions API is slow or missing.
      note('Stella: asking for the microphone');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      allowed = true;
      note('Stella: microphone allowed, connecting');

      if (activeCall.current !== token) return;
      const turn = createTurnGuard();
      const nextSkyTurn = skyTurns();
      const suggestions = sceneSuggestions();
      const news = headsetNews(id => id === 'close-plumes'
        ? controls.current?.section instanceof Plumes && controls.current.back(true)
        : id === 'plumes-limb' || id === 'plumes-jets' || id === 'plumes-model'
        ? controls.current?.openStudy('enceladus', id === 'plumes-model' ? undefined :
          'plumes=1&cassini=' + plumePhotos[id === 'plumes-jets' ? 'jets' : 'limb'].id) ?? false
        : id === 'close-shackleton'
        ? controls.current?.section instanceof Dawn && controls.current.section.lunar && controls.current.back(true)
        : id === 'shackleton' || id === 'gaia' || id === 'sunsets' || id === 'solargraph'
        ? controls.current?.openStudy(id) ?? false
        : id === 'close-dragns'
        ? !!controls.current?.craftStatus && controls.current.back(true)
        : id === 'dragns'
        ? controls.current?.openDetector?.() ?? false
        : id === 'inside-io'
        ? controls.current?.openIoCutaway?.() ?? false
        : id === 'bennu' || id === 'nightingale'
        ? controls.current?.openBennu(id === 'nightingale') ?? false
        : id === 'voyager'
        ? controls.current?.openSignal() ?? false
        : controls.current?.flyTo(id) ?? false, undefined, id => {
          const view = controls.current;
          if (!view) return false;
          return id ? view.showPhoto(id, true) : !!(view.photo || view.rock || view.section instanceof StarDance || view.section instanceof Sunsets) && view.back(true);
        });
      let sequence = 0;
      const stay = 'Keep the current view. Answer in place. No movement requested.';
      const explore = (scene?: string): string => {
        if (activeCall.current !== token) return 'Session ended.';
        const view = controls.current;
        if(scene==='eclipse')return view?.openStudy('lunar')?'Opening the lunar eclipse model. Wait for confirmation.':'Enter AR or VR first.';
        if(scene==='europa-eclipse') return view?.openEclipse()
          ? 'Opening the staged eclipse over Europa’s ice. Wait for the playback state.' : 'Enter AR or VR first.';
        if(view?.skyJourney && (scene==='pause'||scene==='play'))
          return view.sceneReading?.(scene) ?? 'Check the current destination.';
        if (view?.sharedPaused !== undefined && (scene === 'pause' || scene === 'play')) {
          view.pauseSharedSky(scene === 'pause');
          return scene === 'pause' ? 'Holding the orbits.' : 'Resuming the orbits.';
        }
        if(view?.eclipsePaused !== undefined && (scene==='pause'||scene==='play')){
          view.pauseEclipse(scene==='pause');
          return scene==='pause'?'Holding the eclipse.':'Resuming the eclipse.';
        }
        // The installed app starts in passthrough. Every supported landing
        // needs the same explicit switch, including requests from a map.
        const surfaceRequest = scene === 'kraken' || scene === 'titan' || scene === 'return-dragonfly'
          || scene === 'europa' || scene === 'jupiter-horizon' || (scene && isFlyover(scene));
        if (surfaceRequest && !view?.virtual) {
          if (!view) return 'The scene is loading. Wait for the model.';
          if (scene === 'kraken' && view.photo && view.previewWorld?.('kraken'))
            return 'Opening a window to Kraken Mare in the room. Wait for confirmation. Only the visitor can enter.';
          if(view.diveEntry) {
            view.requestControls('show');
            return 'The star opens the ocean. Ask the visitor to select it or go back to choose a different destination.';
          }
          if(view.windowWorld){
            view.requestControls('show');
            const destination=scene==='europa'||scene==='kraken'?scene:undefined;
            if(destination && destination!==view.windowWorld && view.previewWorld?.(destination))
              return 'Switching the window. Wait for confirmation. Only the visitor can enter.';
            return 'Still in the room. The star enters '+windowNames[view.windowWorld]+' only. For another destination, close this window first.';
          }
          if (view.spaceOn) return 'Return to the marked spot before landing.';
          view.requestControls('show');
          return 'Still in the room. Select the star icon “Go to space” below the model, then ask again. Stay in this call.';
        }
        if(scene==='jupiter-horizon') return view?.markHorizon()
          ? 'Marked a site where Jupiter crosses the local horizon. Wait for “land here”.'
          : 'Focus a Galilean moon in ordinary VR orbit view first.';
        if(scene && (isFlyover(scene) || scene==='europa')) {
          const moon = scene==='europa' ? scene : flyoverWorld[scene];
          return view?.visitMoon(moon) ? 'Opening a stationary VR viewpoint. Wait for confirmation.' : UNSUPPORTED_REPLY;
        }
        if (view?.moonPin && (scene==='touchdown' || scene==='return-site')) {
          return view.visitMoon(view.moonPin.id) ? 'Returning to the marked spot in hover.' : UNSUPPORTED_REPLY;
        }
        if(view?.moonSite) {
          if(scene==='orbit') return view.back() ? 'Returning to the model.' : UNSUPPORTED_REPLY;
          if(scene==='fly'||scene==='hover'||(scene==='pause' && view.orbits==='all')) return view.steerMoon(scene==='fly')
            ? 'Check the new flight status.' : 'Check motion and look toward the horizon to choose a heading.';
        }
        if (scene === 'nearby') {
          const items = controls.current?.nearby();
          return items ? 'Showing headset choices. Available now: ' + items : 'Focus a world first.';
        }
        if (scene === 'earth-night' || scene === 'earth-day') {
          const side = scene === 'earth-night' ? 'night' : 'day';
          if (!view?.earthView(side)) return 'Return to the floating model first.';
          return 'Turning the model toward Earth’s ' + side + ' side. The clock is unchanged. Do not assume a particular city is visible.';
        }
        if (scene === 'titan-infrared' || scene === 'titan-haze') {
          const view = controls.current;
          const infrared = scene === 'titan-infrared';
          const already = view?.focusId() === 'titan' && !view.surface && view.titanIR === infrared;
          if (!view?.spectrum(infrared)) return 'Wait for the model to finish moving.';
          if (already) return sceneDescription('titan', view);
          return 'Switching the floating Titan globe. Wait for confirmation of its wavelength.';
        }
        if (scene === 'discover' || scene === 'unseen') {
          const view = controls.current;
          if (!view) return UNSUPPORTED_REPLY;
          const {world,current} = headsetLocation(view);
          const platform = view.virtual ? 'vr' : 'ar';
          const start = nextDiscovery(platform, current, world);
          const next = scene === 'unseen' ? discoveries.fresh(platform, start, current) : start;
          if (!next) return finishedDiscoveries;
          const result = explore(next);
          return result === UNSUPPORTED_REPLY ? result : result + ' ' + discoveryBrief(next);
        }
        if(scene==='return-dragonfly')return controls.current?.land('titan')
          ? 'Returned to a stationary view at the illustrated Titan landing site.' : 'Wait for the model to finish loading before landing.';
        if(scene==='inspect-dragonfly'){
          if(controls.current?.craftStatus==='ready')return 'Already inspecting Dragonfly.';
          if(controls.current?.byVehicle)return 'Already beside Dragonfly.';
          const view=controls.current;
          if(view?.inspectDragonfly())return view.surface==='kraken'?'Opening Dragonfly at the separate dune site. Say “back to my spot” to return to Kraken Mare.':view.surface?'Stepping closer on the dunes.':'Opening the Dragonfly miniature.';
          return 'Focus Titan on the floating model or stand near Dragonfly on the dunes in VR first.';
        }
        if (scene==='orbit') return controls.current?.orbitTitan()
          ? 'Focusing Titan on the floating model.' : 'No VR surface is active.';
        if (scene==='return-site') return controls.current?.returnToSite()
          ? 'Returning to the saved Titan viewpoint.' : 'No saved Titan viewpoint in this session.';
        if (view?.photo && (scene === 'titan' || scene === 'kraken') && titanPhotoSite(view.photo) === scene)
          return view.visitMap() ? 'Opening the illustrated surface. Wait for confirmation.' : 'Wait for the map to finish loading.';
        if(scene==='titan'||scene==='kraken')return controls.current?.land(scene)
          ? 'Opening a stationary Titan view. Wait for confirmation.' : 'The scene is still loading. Try again when it appears.';
        if(controls.current?.surface && (scene==='fly'||scene==='hover'||scene==='touchdown'||(controls.current.surface==='titan'&&scene==='pause'))){
          if(scene==='touchdown' && controls.current.surface==='kraken'){
            if (controls.current.titanMotion==='flight') controls.current.titanAction('hover');
            return 'No water landing. Hold position and offer “take me to the shore”.';
          }
          const action=scene==='pause'?'hover':scene;
          if(!controls.current.titanAction(action))return action==='touchdown'?'Check the current view. If hovering above Dragonfly, fly clear of the model to land.': 'No change. Check current motion and face a level direction before taking off.';
          return 'Requested '+action+' over Titan. Wait for the scene confirmation.';
        }
        if (isPassage(scene) && controls.current?.surface === 'kraken' && photographic) {
          return controls.current.land('kraken', scene)
            ? 'Hovering over the ' + scene + ' in the illustrated Kraken Mare. Wait for a flight request.'
            : 'The passage is unavailable.';
        }
        if (scene==='shore' && controls.current?.surface==='kraken') {
          return controls.current.land('kraken')?'Returning to the starting bank.':'The shore is unavailable.';
        }
        if(controls.current?.scouting && (scene==='pause'||scene==='play')){
          controls.current.holdScout?.(scene==='pause');
          return scene==='pause'?'Scouting flight paused.':'Scouting flight resuming.';
        }
        if(controls.current?.surface && (scene==='pause'||scene==='play')){
          if(controls.current.surface!=='kraken')return 'Say “start flying” to fly in the direction you are facing.';
          controls.current.pauseSea(scene==='pause');
          return scene==='pause'?'Pausing the waves.':'Resuming the waves.';
        }
        if(scene==='io-transit')return controls.current?.openPass()
          ? 'Staging the transit. Wait for the Europa sightline update.' : UNSUPPORTED_REPLY;
        if(controls.current?.transit && (scene==='pause'||scene==='play')){
          controls.current.setPassPaused(scene==='pause');
          return scene==='pause'?'Holding the transit.':'Resuming the transit.';
        }
        if(isOrbitPace(scene)||scene==='slower'||scene==='faster')return controls.current?.pace(scene)??UNSUPPORTED_REPLY;
        if(isAlignment(scene)||scene==='play'||scene==='pause')return controls.current?.align(scene)??UNSUPPORTED_REPLY;
        if (scene==='circular' || scene==='eccentric') {
          if (!controls.current?.compare(scene)) return 'Open the 4:2:1 view of Jupiter first.';
          if (controls.current.moonSite) return 'Switched to ' + scene + ' orbits overhead. Return to the model to see tidal stretching.';
          return scene==='circular'?'Circular comparison selected. Watch the steady bulges.':'Eccentric orbits restored. Watch the flexing.';
        }
        if(scene==='tide-lineup')return controls.current?.compareTides()
          ? 'Opening the three tide portraits. Wait for confirmation.' : UNSUPPORTED_REPLY;
        if(scene==='europa-flex'||scene==='ganymede-flex')return controls.current?.resonance(scene==='europa-flex'?'europa':'ganymede')
          ? 'Opening an exaggerated tide. Compare the limb to the dashed circle.' : UNSUPPORTED_REPLY;
        if(scene==='io-flex')return controls.current?.resonance('io-flex')
          ? 'Opening the exaggerated tide on Io. Compare the limb with the dashed sphere. Offer “show Io at its closest”.' : UNSUPPORTED_REPLY;
        if(scene==='io-heat')return controls.current?.resonance('io')
          ? 'Opening Io with historical Juno infrared hot spots. Wait for the scene update.' : UNSUPPORTED_REPLY;
        return scene==='resonance' && controls.current?.resonance()
          ? 'Showing the exaggerated 4:2:1 illustration of Io, Europa and Ganymede.' : UNSUPPORTED_REPLY;
      };
      const fly = (id: string | null) => {
        if (activeCall.current !== token) return 'Session ended.';
        if (turn.holding()) return stay;
        if (turn.duplicate('navigate_to_planet')) return 'Scene already handled.';
        if (!controls.current?.flyTo(id)) return 'The solar system is not ready yet. Try again in a moment.';
        return id ? `Flying to ${bodyName(id)} now.` : 'Flying back to the room view.';
      };
      const unsupported = Object.fromEntries(UNSUPPORTED_TOOLS.map((tool) => [tool, () => UNSUPPORTED_REPLY]));
      const invited=atOverview(controls.current);
      const greet=welcomeConversation(invited);
      const live = await Conversation.startSession({
        agentId: AGENT_ID,
        connectionType: 'websocket',
        overrides: { agent: { firstMessage: invited ? welcome
          : controls.current?.virtual ? 'Hi, I’m Stella. Name a world or say “surprise me”.' : FIRST_MESSAGE } },
        clientTools: {
          ...unsupported,
          get_astronomy_news:newsTool(news.open),
          explore_scene:({scene}:{scene?:string})=>turn.holding()?stay:turn.duplicate('explore_scene')?'Scene already handled.':explore(scene),
          navigate_to_planet: (params: { name?: unknown }) => {
            const id = findBodyId(params?.name);
            return id ? fly(id) : `No planet found matching "${String(params?.name ?? '')}".`;
          },
          navigate_to_sun: () => fly('sun'),
          navigate_to_moon: (params: { name?: unknown }) => {
            const id = findMoonId(params?.name);
            return id ? fly(id) : `No moon found matching "${String(params?.name ?? '')}".`;
          },
          go_back: () => turn.holding()?stay:turn.duplicate('go_back') ? 'Scene already handled.' : (activeCall.current===token && (controls.current?.undoMoonStep() || controls.current?.back()) ? 'Going back one step.' : 'The solar system is not ready yet. Try again in a moment.'),
        },
        onMessage: ({source,message}) => {
          if (source !== 'user' || activeCall.current !== token) return;
          const current = ++sequence;
          const sight = nextSkyTurn();
          const request = (controls.current?.surface || controls.current?.moonSite) && /^(?:stella,? )?(?:please )?stop[.!]?$/i.test(message.trim())
            ? 'hover' : moonVisitRequest(message) ?? guideRequest(message, true);
          const hold = keepView(message);
          turn.begin(hold ? 'stay' : undefined);
          const here = controls.current;
          const journal=here?.journal?.(message);
          if(journal){
            greet(message);
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(journal);
            return;
          }
          const opening=greet(message,here && atOverview(here) ? here.virtual?'vr':'ar' : undefined);
          if(opening){
            turn.begin('discover');
            suggestions.clear();
            let answer:string;
            if(opening.kind==='window'){
              answer=here?.previewWorld?.('kraken') ? opening.cue : 'Stay here. The room window is not ready yet.';
            }else if(opening.kind==='open'){
              const result=explore(opening.scene);
              answer=result===UNSUPPORTED_REPLY ? result : result+' Wait for confirmation before offering this cue. '+opening.cue;
            }else answer=opening.message;
            conversation.current?.sendContextualUpdate(answer);
            return;
          }
          const liftReply=here?.liftCommand?.(message);
          if(liftReply){
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(liftReply);
            return;
          }
          if (here?.clouds?.world === 'saturn' && ringPhotoRequest(message, false, here.clouds.onShadowRoute) && here.showPhoto(ringPhoto.code)) {
            turn.begin('atlas');
            return;
          }
          if (here?.photo?.image === ringPhoto && ringPhotoRequest(message, true) === 'close') {
            turn.begin('atlas');
            here.back();
            return;
          }
          if (here?.returnClouds && /^(?:go )?back to (?:the |jupiter[’']?s? )?clouds[.!?]*$/i.test(message.trim())) {
            turn.begin('stay');
            if (here.back()) conversation.current?.sendContextualUpdate('Returning to your hover above Jupiter.');
            return;
          }
          if (here?.clouds?.sky && !hold) {
            const target = message.trim().toLowerCase().match(/^(?:please )?(?:focus on|fly to|take me to|go to) (io|europa|ganymede|callisto)[.!?]*$/)?.[1];
            if (target && galilean(target) && here.flyTo(target)) {
              turn.begin('stay');
              conversation.current?.sendContextualUpdate('Focusing on ' + skyNames[target] + ' from orbit. Wait for arrival.');
              return;
            }
          }
          const weather = cloudAction(message, !!here?.clouds, here?.clouds?.world ?? here?.focusId());
          if (weather && here) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(here.cloudCommand(weather));
            return;
          }
          if(here?.openJourneys && browseJourneys(message)){
            turn.begin('nearby');
            // Opening it triggers the same scene update as selecting the icon.
            const menu=here.openJourneys();
            if(here.showingJourneys)conversation.current?.sendContextualUpdate(menu);
            return;
          }
          const selection = controls.current?.choosePreview?.(message);
          if (selection) {
            suggestions.clear();
            turn.begin('nearby');
            conversation.current?.sendContextualUpdate(selection);
            return;
          }
          if(here?.preparingCoast && /^(?:stella,? )?(?:please )?(?:cancel|stop|(?:go )?back|close (?:the )?window)[.!?]*$/i.test(message.trim())){
            turn.begin('stay');
            here.back();
            conversation.current?.sendContextualUpdate('Cancelled the Kraken Mare request. Stay here.');
            return;
          }
          const windowRequest=windowCommand(message,here?.windowWorld);
          if(windowRequest && here){
            turn.begin('stay');
            here.requestControls('show');
            const reply=windowRequest==='close' ? (here.back()?'Window closed.':'Check the current view.') :
              windowRequest==='enter' || windowRequest===here.windowWorld
                ? 'Keep the window open. Only the visitor can enter. Select the star labeled “Enter '+windowNames[here.windowWorld!]+'”.' :
              here.previewWorld?.(windowRequest) ? 'Opening a window to '+windowNames[windowRequest]+'. Wait for the updated view.' :
              'Return to the room overview first to open a window.';
            conversation.current?.sendContextualUpdate(reply);
            return;
          }
          const guided = here?.journey?.command(message);
          if(guided){
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(guided.startsWith('Return to exploration')
              ? here?.windowWorld?'Select the star to enter the window, then ask again.':'Choose Go to space or return to the marked spot, then ask again.'
              : here?.diveEntry && guided.startsWith('Choose Go to space')
                ? 'Only the visitor can enter. Select “'+here.diveEntry+'”.' : guided);
            return;
          }
          if (request === 'europa-eclipse' || ((here?.sharedPaused !== undefined || here?.eclipsePaused !== undefined) && (request === 'play' || request === 'pause'))) {
            turn.begin(request);
            conversation.current?.sendContextualUpdate(explore(request));
            return;
          }
          if (here?.moonSite && (here.moonMarker || here.moonReturn)) {
            const words = message.trim().replace(/^(?:stella,? )?(?:please )?/i,'').replace(/[.!?]+$/,'');
            const step = here.moonMarker && /^(?:fly there|take me there|land there|step to (?:the )?marker)$/i.test(words);
            const undo = /^(?:go )?back(?: to my spot)?$/i.test(words) ||
              (here.moonMarker && /^(?:clear|cancel|remove) (?:the )?marker$/i.test(words));
            if (step || undo) {
              turn.begin('stay');
              if (step) here.confirmMoonStep();
              else here.undoMoonStep();
              return;
            }
          }
          const suggestion = suggestions.reply(message, here && !here.photo && !here.signal && !here.rock && !here.craftStatus
            ? {platform:here.virtual?'vr':'ar',...headsetLocation(here),gallery:here.localGallery} : undefined);
          if (suggestion) {
            turn.begin('discover');
            if ('message' in suggestion) {
              conversation.current?.sendContextualUpdate(suggestion.handled ? suggestion.message : spokenSuggestion(suggestion.message));
              return;
            }
            const id = suggestion.open;
            const answer = id === 'polar' || id === 'clipper-earth' || id === 'curiosity'
              ? here?.showPhoto(id) ? 'Opening the suggested image. Wait for confirmation.' : UNSUPPORTED_REPLY
              : explore(id);
            conversation.current?.sendContextualUpdate(answer);
            return;
          }
          const view = controls.current;
          if (view?.byVehicle) {
            const step = message.trim().match(/^(?:please )?(?:step|move) (left|right)(?: around (?:dragonfly|it))?[.!]?$/i);
            if (step && view.stepAround(step[1].toLowerCase() === 'left' ? -1 : 1)) {
              turn.begin('stay');
              conversation.current?.sendContextualUpdate('Stepped one eighth of the way around Dragonfly. Still on the dunes. Keep the new viewpoint.');
              return;
            }
          }
          const canyon = view?.canyonCommand?.(message);
          if(canyon){
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(canyon);
            return;
          }
          const listening = view?.jezero?.answer(message);
          if (listening) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(listening);
            return;
          }
          if (view?.photo?.image === earthset && !view.photo.fromReport && view.focusId() === 'moon' &&
              /^(?:(?:go )?back|return) to (?:the )?moon[.!?]?$/i.test(message.trim())) {
            turn.begin('atlas');
            view.back(true);
            return;
          }
          if (view?.photo?.flyby) {
            const result = view.photo.flyby.command(message);
            if(result) {
              turn.begin('atlas');
              view.refreshFlyby?.();
              conversation.current?.sendContextualUpdate(result);
              return;
            }
            if(/^(?:go )?back to (?:the )?(?:image|photo|infrared)[.!?]?$/i.test(message.trim())){
              turn.begin('atlas');
              view.back();
              return;
            }
          }
          if(view && orionRequest(message,view.photo?.image===earthset)){
            turn.begin('atlas');
            if(!view.showPhoto('orion-flyby',news.viewingEarthset())) conversation.current?.sendContextualUpdate(UNSUPPORTED_REPLY);
            return;
          }
          if(view && !news.viewingClipper() && flybyRequest(message,view.photo?.image===clipperPair)){
            turn.begin('atlas');
            if(!view.showPhoto('clipper-flyby')) conversation.current?.sendContextualUpdate(UNSUPPORTED_REPLY);
            return;
          }
          if (view?.rock && /^(?:(?:go )?back|back to (?:the )?model|close bennu)[.!?]?$/i.test(message.trim())) {
            turn.begin('stay');
            view.back();
            return;
          }
          if (view?.rock?.command(message)) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(view.rock.brief());
            return;
          }
          if (!news.viewingBennu() && bennuCommand(message,false) && view?.openBennu()) {
            turn.begin('stay');
            return;
          }
          if (!news.viewingRover() && asksPerseverance(message) && view?.showPhoto('perseverance')) {
            turn.begin('atlas');
            return;
          }
          if ((!view?.photo?.rover || view.photo.rover.singing) && !news.viewingRover() && !news.viewingSelfie() && !news.viewingOdyssey() && marsCommand(message,false,false) && view?.showPhoto('curiosity')) {
            turn.begin('atlas');
            return;
          }
          if (view?.photo?.rover && view.locatePhoto(message)) {
            turn.begin('atlas');
            return;
          }
          const cue = view?.pointOrbit?.(message, turn);
          if (cue && typeof cue !== 'string') {
            if ('rhythm' in cue) {
              turn.begin('resonance');
              conversation.current?.sendContextualUpdate(explore('resonance'));
            } else {
              turn.begin('stay');
              conversation.current?.sendContextualUpdate(view?.flyTo(cue.visit.id)
                ? 'Focusing ' + cue.visit.name + '. No more navigation needed.' : 'The view is not ready. Stay here.');
            }
            return;
          }
          if (cue) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(cue);
            return;
          }
          if (view?.photo && 'instrument' in view.photo.image) {
            const instrument = view.photo.image.instrument;
            const evidence = instrument === 'vims' ? glintAnswer(message) :
              instrument === 'landing' || instrument === 'selk-radar' ? selkAnswer(message, instrument === 'selk-radar' && view.photo.status === 'ready') : undefined;
            if (evidence) {
              turn.begin('stay');
              conversation.current?.sendContextualUpdate('Answer in place. ' + evidence);
              return;
            }
          }
          const mapSite = view?.photo && photoVisitRequest(view.photo, message);
          if (mapSite) {
            turn.begin('atlas');
            conversation.current?.sendContextualUpdate(explore(mapSite));
            return;
          }
          if (view?.fromMap && (backToTitanMap(message) || /^(?:go )?back[.!]?$/i.test(message.trim()))) {
            turn.begin('atlas');
            view.back();
            return;
          }
          const focus = view?.focusId();
          if (view && focus === 'ganymede' && !view.photo && asksAuroraPhoto(message) && view.showPhoto(auroraPhoto.code)) {
            turn.begin('atlas');
            return;
          }
          if (view?.photo?.image === apollo && apolloCommand(message, true) === 'close') {
            turn.begin('atlas');
            view.back();
            return;
          }
          if (view?.photo?.image === auroraPhoto && backToAurora(message)) {
            turn.begin('atlas');
            view.back();
            return;
          }
          const siteCode = view?.moonSite === 'io' ? plumePhoto.code : view?.observation?.site.code;
          const plate = ioPhoto(siteCode);
          if (view && !view.photo && siteCode && plate && ioPhotoRequest(message, plate) && view.showPhoto(siteCode)) {
            turn.begin('atlas');
            return;
          }
          if (view?.photo && 'instrument' in view.photo.image && view.photo.image.instrument === 'io' &&
              /^(?:(?:go |take me )?back|return) to io[.!?]*$/i.test(message.trim())) {
            turn.begin('atlas');
            view.back();
            return;
          }
          const inMap = view?.photo?.image === opal || !!view?.photo?.earth;
          const winds = windRequest(message, !!view?.photo?.earth);
          if (view && winds && (!view.photo || inMap)) {
            const done = view.photo?.earth ? view.locatePhoto(message) : view.showPhoto('storm-winds');
            if (done) {
              turn.begin('atlas');
              return;
            }
          }
          const jovian = focus === 'jupiter' || (focus && galilean(focus));
          const map = inMap || (!view?.photo && (jovian || /\bjupiter\b|\bgreat red spot\b/i.test(message)))
            ? jupiterPhotoRequest(message, inMap) : undefined;
          if (view && map) {
            const handled = map === 'close' ? view.back()
              : map === 'earth' || map === 'overlap'
                ? view.photo?.earth ? view.locatePhoto(message) : view.showPhoto(map === 'earth' ? 'earth-storm' : 'earth-over')
              : inMap && !view.photo?.earth ? view.locatePhoto(message)
              : view.showPhoto(map === 'spot' ? 'red-spot' : 'opal');
            if (handled) {
              turn.begin('atlas');
              return;
            }
          }
          if (view?.photo?.image === goldPair && terraDateQuestion(message)) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate('Answer in place. ' + goldDates);
            return;
          }
          if (view?.photo?.image !== goldPair && !news.viewingGold() &&
              goldCommand(message, false) !== undefined && view?.showPhoto('escapade')) {
            turn.begin('atlas');
            return;
          }
          if (view?.photo?.image !== clipperPair && !news.viewingClipper() && clipperCommand(message, false, false) !== undefined && view?.showPhoto('clipper-earth')) {
            turn.begin('atlas');
            return;
          }
          if (view?.photo?.image === terraPair && terraDateQuestion(message)) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate('Answer in place. ' + terraDates);
            return;
          }
          if (view?.photo?.image !== terraPair && !news.viewingTerra() && terraCommand(message, false) && view?.showPhoto('terra')) {
            turn.begin('atlas');
            return;
          }
          const sunset = view?.photo?.image === gale && galeAnswer(message);
          if (sunset) {
            turn.begin('stay');
            conversation.current?.sendContextualUpdate('Answer in place. ' + sunset);
            return;
          }
          const player = view?.photo?.player;
          const clip = coronagraphRequest(message, !!player, !!player);
          if (view && player && clip && !(clip === 'open' && view.photo && 'instrument' in view.photo.image && (view.photo.image.instrument === 'hexagon' || view.photo.image.instrument === 'gale-sunset')) && !(view.photo?.fromReport && returnToReport(message))) {
            turn.begin('atlas');
            if (clip === 'back') view.back();
            else player.run(clip === 'open' ? 'replay' : clip);
            return;
          }
          if (clip === 'open' && !news.viewingBeta() && view?.showPhoto('beta-carinae')) {
            turn.begin('atlas');
            return;
          }
          const image = archiveRequest(message, controls.current?.photo);
          if (image && !(image === 'earthset' && news.viewingEarthset()) && !(image === 'haumea' && news.viewingHaumea()) && !(image === 'curiosity-selfie' && news.viewingSelfie()) && !(image === 'odyssey' && news.viewingOdyssey()) && !(image === 'vims' && news.viewingCassini()) && !(image === 'landingMap' && news.viewingDragonfly()) && controls.current?.showPhoto(image)) {
            turn.begin('atlas');
            return;
          }
          if (controls.current?.locatePhoto(message)) {
            turn.begin('atlas');
            return;
          }
          if (controls.current?.photo && /^(?:(?:go )?back|back to (?:the )?(?:model|surface)|close (?:the )?(?:photo|image|map))[.!?]?$/i.test(message.trim())) {
            turn.begin('atlas');
            controls.current.back();
            return;
          }
          if(controls.current?.craftStatus && /^(?:(?:go )?back|(?:go )?back to (?:the )?(?:model|titan))[.!?]?$/i.test(message.trim())){
            turn.begin('atlas');
            controls.current.back();
            return;
          }
          const model=controls.current?.signal;
          if(model && /^(?:(?:go )?back|back to (?:the )?(?:model|signal))[.!?]?$/i.test(message.trim())){
            turn.begin('atlas');
            controls.current?.back();
            return;
          }
          const radioAnswer=model?.command(message,true);
          if(radioAnswer || (!news.viewingVoyager() && voyagerRequest(message,false))){
            turn.begin('atlas');
            const result=radioAnswer ?? (controls.current?.openSignal()?'Opening the Voyager signal in the headset.':UNSUPPORTED_REPLY);
            conversation.current?.sendContextualUpdate(result);
            return;
          }
          const report = news.begin(message, request === 'news', hold, controls.current?.surface ? 'titan' : controls.current?.focusId());
          if (report) {
            turn.begin('news');
            void report.then(text => {
              if (activeCall.current === token && sequence === current)
                conversation.current?.sendContextualUpdate(text);
            });
            return;
          }
          if (controls.current?.moonSite && /^back to (?:the model|orbit)[.!]?$/i.test(message.trim())) {
            turn.begin('orbit');
            conversation.current?.sendContextualUpdate(explore('orbit'));
            return;
          }
          if (request==='jupiter-horizon' || (controls.current?.moonPin && request==='touchdown') ||
              (request && (isFlyover(request) || request === 'europa')) ||
              (controls.current?.moonSite && request && ['fly','hover','pause','orbit'].includes(request))) {
            turn.begin(request);
            conversation.current?.sendContextualUpdate(explore(request));
            return;
          }
          const band = titanRequest(message, controls.current?.focusId() === 'titan' && !controls.current.surface);
          const earth = earthRequest(message, focus === 'earth' && !view?.surface && !view?.signal && !view?.photo);
          const local = nearbyRequest(message) ? 'nearby' : earth ?? band;
          if (local) {
            turn.begin(local);
            conversation.current?.sendContextualUpdate(explore(local));
            return;
          }
          const action = controlRequest(message);
          if(action && controls.current){
            turn.begin('controls');
            controls.current.requestControls(action);
            conversation.current?.sendContextualUpdate(action==='show'
              ? 'Revealing the headset controls below the scene.'
              : 'Hiding optional controls. Session exit and microphone controls stay available.');
            return;
          }
          const onIo=controls.current?.focusId()==='io' && !controls.current.signal && !controls.current.surface;
          const selected=onIo?controls.current?.observation?.site:undefined;
          // Head tracking owns the view. Give the same sightline as the
          // browser's camera turn, leaving movement to the wearer.
          const question = here?.surface === 'kraken' && request === 'look-glint'
            ? 'Where is the reflection?' : message;
          const reading=here?.sceneReading?.(question, sight) ?? ioReadingAnswer(message,onIo,selected);
          if(reading){
            turn.begin('stay');
            conversation.current?.sendContextualUpdate(sight.focused ? reading + ' Wait for arrival. No more navigation needed.' : 'Answer in place. '+reading);
            return;
          }
          const pair = request === 'resonance' && mutualPullRequest(message);
          if (pair && view?.resonance('jupiter', pair)) {
            turn.begin('resonance');
            conversation.current?.sendContextualUpdate(pullExplanation(pair));
            return;
          }
          const site = requestedSite(message, onIo,selected);
          if (site && controls.current) {
            const view = controls.current;
            if ((view.signal || view.focusId() !== 'io' || view.orbits === 'all' || view.surface || view.moonSite) && !view.resonance('io')) return;
            turn.begin('io-heat');
            view.markSite(site);
            return;
          }

          if (controls.current?.surface && (request==='fly'||request==='hover'||request==='touchdown'||(controls.current.surface==='kraken'&&(request==='shore'||isPassage(request))))) {
            turn.begin(request);
            conversation.current?.sendContextualUpdate(explore(request));
            return;
          }
          if (request==='return-dragonfly'||request==='inspect-dragonfly'||request==='discover'||request==='unseen' || request==='titan'||request==='kraken'||(controls.current?.virtual && (request==='orbit'||request==='return-site'))||(controls.current?.surface && (request==='pause'||request==='play'))||request==='io-transit'||(controls.current?.transit && (request==='pause'||request==='play'))||isOrbitPace(request)||((request==='slower'||request==='faster')&&controls.current&&controls.current.orbits!=='all')||isAlignment(request)||((request==='pause'||request==='play') && controls.current && controls.current.orbits!=='all')||request==='tide-lineup'||request==='io-flex'||request==='europa-flex'||request==='ganymede-flex'||request==='io-heat'||request==='resonance'||request==='circular'||request==='eccentric') {
            turn.begin(request);
            conversation.current?.sendContextualUpdate(explore(request));
          }
        },
        onModeChange: ({ mode }) => {
          if (activeCall.current !== token || speakingStarted || mode !== 'speaking') return;
          speakingStarted = true;
          note('Stella: first speaking event');
        },
        onDisconnect: (details) => {
          if (activeCall.current !== token) return;
          activeCall.current = null;
          conversation.current = null;
          const failed = !speakingStarted || details?.reason === 'error';
          note(failed ? 'Stella: call failed' : 'Stella: call ended');
          setState(failed ? 'error' : 'off');
        },
        onError: () => {
          if (activeCall.current === token) note('Stella: session error');
        },
      });
      if (activeCall.current !== token) {
        await live.endSession().catch(() => {});
        return;
      }
      conversation.current = live;
      setState('on');
      note('Stella: connected');
      live.sendContextualUpdate('Offer “send a signal to Voyager” to watch a two-day radio round trip to a spacecraft one light-day away. Offer “space news” or “news about Mars” for one dated NASA report. Wait for a verified feed response before describing it. Keep the model still for questions. Only move on an explicit request.');
      live.sendContextualUpdate(sceneDescription(controls.current?.focusId() ?? null, controls.current));
    } catch (error) {
      if (activeCall.current !== token) return;
      stop();
      const blocked = !allowed && error instanceof Error && error.name === 'NotAllowedError';
      note(blocked ? 'Stella: microphone denied' : allowed ? 'Stella: connection failed' : 'Stella: microphone unavailable');
      setState(blocked ? 'blocked' : 'error');
    }
  }, [controls, stop]);

  const toggle = useCallback(() => {
    if (activeCall.current) stop();
    else void start();
  }, [start, stop]);

  /** Tell Stella what the child is looking at now. */
  const describe = useCallback((focusId: string | null) => {
    const view = controls.current;
    if (view && !view.preparingCoast && !view.windowWorld) discoveries.visit(headsetLocation(view).current);
    try { conversation.current?.sendContextualUpdate(sceneDescription(focusId, view)); }
    catch (error) { console.error('[stella] context update failed:', error); }
  }, [controls]);

  useEffect(() => stop, [stop]);

  // Keep hangup reachable during a dropout, but don't invite a microphone
  // request for a new call when a headset is explicitly offline.
  const available: StellaState = online || state === 'on' || state === 'connecting' ? state : 'unavailable';
  return { state: available, toggle, stop, describe };
}

/** Ask for the microphone on the ordinary page, where the headset can show its permission prompt. */
export async function allowMicrophone(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}
