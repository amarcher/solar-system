import { skyTurns } from '../voice/sightline';
import { saveChapterRequest } from '../journey/bookmark';
import { useJournal } from '../features/journal/useJournal';
import {hint as descentHint} from '../features/venus/descent';
import {hint as dawnHint} from '../features/mercury/dawn';
import {hint as plumeHint} from '../features/plumes/model';
import {insideHint} from '../features/interior/jupiter';
import {welcome,welcomeConversation} from '../voice/welcome';
import { observationCommand, sceneSuggestions, spokenSuggestion } from '../voice/suggestions';
import { earthNightMap } from '../data/textureManifest';
import { ioReadingAnswer } from '../features/pilot/ioHeat';
import { newsQuery, newsTopic } from '../voice/newsTopic';
import { subscribeSpectrum, titanViewBrief } from '../utils/titanSpectrum';
import {namedFlight,terrainRequest,cloudRequest,nearbyRequest,earthRequest,titanRequest,keepView,guideRequest,guideBrief,createTurnGuard} from '../voice/guideRequests';
import { draftRequest, draftBrief } from '../features/journal/riseDraft';
import { riseRequest } from '../features/pilot/flightEntry';
import { asksAboutLunarPhases } from '../voice/lunarQuestion';
import type { MoonFrame } from '../features/moonLab/scene';
import { useCallback, useEffect, useRef, useState } from 'react';
// We bypass @elevenlabs/react's ConversationProvider and use the underlying
// @elevenlabs/client SDK directly. The React provider's state layer is
// broken on iOS Safari 18.7: useConversation reports `disconnected` within
// 1ms of `connected`, useRawConversation never populates, and
// useConversationClientTool registrations don't reach the live session —
// so tool calls vanish. Calling Conversation.startSession() directly
// works perfectly on the same device.
import { Conversation } from '@elevenlabs/client';

import type { Planet, Moon, NavigationState } from '../types/celestialBody';
import type { Mission } from '../types/mission';
import type { ViewMode, ObserverLocation } from '../astronomy/types';
import { getHorizontalPosition, getMoonIllumination, isReady, preload } from '../astronomy/AstronomyService';
import { compassPoint, SKY_FINDER_ORDER } from '../astronomy/skyFinder';
import { planets } from '../data/planets';
import { getMoonsByPlanet, getMoonById } from '../data/moons';
import { missions, getMissionById } from '../data/missions';
import { trackVoiceAgentActivated, trackVoiceAgentFailed, trackVoiceSessionConnected, trackVoiceSessionEnded } from '../utils/analytics';
import { categoryLabels } from '../utils/colors';
import { tidesVoiceContext, type TidesState } from '../lessons/tides/model';
import { sun } from '../data/sun';
import { mutualPullRequest } from '../features/pilot/pullGuide';
import { buildSceneContext, createSceneTools, parseTimeRate, type SceneToolHandlers, type SceneVoiceState } from '../voice/sceneTools';

interface ConversationCallbacks extends SceneToolHandlers {
  newsBrief?:string;
  lunar: { active: boolean; frame: React.RefObject<MoonFrame | null>; open: () => void };
  scene: Omit<SceneVoiceState, 'nav' | 'mode' | 'tides'>;
  currentNav: NavigationState;
  currentTides?: TidesState | null;
  currentMode: ViewMode;
  currentObserver: ObserverLocation;
  displayTime: Date;
  currentRate: number;
  onNavigatePlanet: (planetId: string) => void;
  onNavigateMoon: (planetId: string, moonId: string) => void;
  onNavigateSun: () => void;
  onTrackMission: (missionId: string) => void;
  onGoBack: () => void;
  onPeelSunLayer: (layerIndex: number) => void;
  onSwitchMode: (mode: ViewMode) => void;
  onSetDate: (date: Date) => void;
  onSetRate: (rate: number) => void;
  /** ElevenLabs refused a session for lack of credit: stop offering Stella for this visit. */
  onUnavailable?: () => void;
  /** A session failed like an out-of-credit refusal (possibly something else). */
  onSessionRefused?: () => void;
}

export type VoiceStatus = 'off' | 'connecting' | 'connected' | 'error';
export type MicError = 'timeout' | 'not-allowed' | 'device' | 'no-input' | 'unavailable' | null;

/** ElevenLabs refuses sessions with a quota/credit message when the account runs dry. */
const QUOTA_PATTERN = /quota|credit|exceed|limit reached/i;

function buildPlanetContext(planet: Planet, detailsVisible: boolean): string {
  const moons = getMoonsByPlanet(planet.id);
  const parts = [
    `[PLANET CLICK] The child just clicked on ${planet.name}.`,
    `It is a ${categoryLabels[planet.category]}, #${planet.orderFromSun} from the Sun.`,
    ...(planet.id === 'earth' ? [earthNightMap.coverage!, 'Offer “Show me Earth at night” or “Show me the day side” to turn the camera without changing the time.'] : []),
    `Diameter: ${planet.diameter.toLocaleString()} km. Mass: ${planet.mass}.`,
    `Gravity: ${planet.gravity} m/s². Mean temperature: ${planet.meanTemperature}°C.`,
    `Day length: ${Math.abs(planet.rotationPeriod)} hours${planet.rotationPeriod < 0 ? ' (retrograde rotation!)' : ''}.`,
    `Year length: ${planet.orbitalPeriod} Earth days. Distance from Sun: ${planet.distanceFromSun} AU.`,
    '',
    `[WHAT THE CHILD SEES]`,
    `- The 3D solar system scene in the background with the camera focused on ${planet.name}`,
    '- The distant Sun and other planets shrink in close-ups. Pull back to see the wider model. Use measurements for size comparisons.',
    detailsVisible ? `- Planet name, category, and key properties displayed` : '- Compact/cinema view hides property cards and moon lists; use these facts as reference, not visible text',
    `- ${planet.atmosphereComposition ? `Atmosphere: ${planet.atmosphereComposition}` : 'No significant atmosphere'}`,
  ];

  if (moons.length) {
    parts.push('Small moons are enlarged for visibility. Tap a visible moon to focus on it. Drag to change the viewing angle or zoom out to find more distant moons. Some names hide when crowded.');
  }
  if (detailsVisible && moons.length > 0) {
    parts.push(`- A list of ${moons.length} notable moons they can click on:`);
    moons.forEach(m => parts.push(`  • ${m.name}: ${m.notableFeature}`));
  }

  parts.push('', `[ABOUT]`, planet.summary);
  parts.push('', detailsVisible ? `[FUN FACTS on screen]` : '[REFERENCE FACTS — not displayed]');
  planet.funFacts.forEach((fact, i) => parts.push(`${i + 1}. ${fact}`));

  if (planet.discoveredBy) {
    parts.push('', `Discovered by ${planet.discoveredBy} (${planet.yearDiscovered}).`);
  }

  parts.push('', `Get excited about ${planet.name}! Reference what the child sees on screen.`);
  return parts.join('\n');
}

function buildMoonContext(moon: Moon, planet: Planet, detailsVisible: boolean): string {
  return [
    `[MOON CLICK] The child is now looking at ${moon.name}, a moon of ${planet.name}.`,
    `Notable feature: ${moon.notableFeature}`,
    `Diameter: ${moon.diameter.toLocaleString()} km. Gravity: ${moon.gravity} m/s².`,
    `Temperature: ${moon.meanTemperature}°C. Orbital period: ${moon.orbitalPeriod} days.`,
    moon.orbitInclination !== undefined
      ? `Its mean orbital tilt is ${moon.orbitInclination}° and it follows an oval${moon.retrograde ? ', and it travels backwards compared with the big moons' : ''}. The displayed plane can differ from this mean value.`
      : '',
    moon.rotationUnknown ? 'Nobody has measured how fast it spins yet; the spin on screen is a guess.' : '',
    '',
    moon.summary,
    moon.id === 'titan' ? 'Invite the visitor to zoom in to switch from illustrated orange haze to Cassini’s warm-tinted 938 nm infrared surface mosaic. Zoom out to restore the haze. The app changes wavelengths as a teaching aid. Magnification alone cannot see through the haze. Do not assume their zoom level.' : '',
    '',
    detailsVisible ? `[FUN FACTS on screen]` : '[REFERENCE FACTS — compact/cinema hides the detail panel]',
    ...moon.funFacts.map((f, i) => `${i + 1}. ${f}`),
    '',
    moon.discoveredBy ? `Discovered by ${moon.discoveredBy} (${moon.yearDiscovered}).` : '',
    '',
    `Tell the child about this fascinating moon!`,
  ].filter(Boolean).join('\n');
}

function buildMissionContext(mission: Mission): string {
  return [
    `[MISSION REPLAY] The app is showing ${mission.name} (${mission.agency}).`,
    'A procedural trajectory illustration shows Earth, the Moon, and a spacecraft path. The user can pan and zoom. This is not live spacecraft telemetry or a verified current mission status.',
    'Do not claim the spacecraft is flying right now, give a current flight phase from the wall clock, or describe this illustrative curve as the exact flown path.',
  ].join('\n');
}

function buildSunContext(detailsVisible: boolean): string {
  return [
    `[SUN CLICK] The child just clicked on the Sun!`,
    `The Sun is a ${sun.spectralType} main-sequence star.`,
    `Diameter: ${sun.diameter.toLocaleString()} km. Surface temperature: ${sun.surfaceTemperature}°C. Core: ${sun.coreTemperature}.`,
    `Age: ${sun.age}. Luminosity: ${sun.luminosity}.`,
    '',
    `[WHAT THE CHILD SEES]`,
    `- ${detailsVisible ? "An interactive visualization where they can peel back the Sun’s layers" : "The Sun in the scene; compact/cinema view hides layer controls"}`,
    `- Layers from outside in: ${sun.layers.map(l => l.name).join(' → ')}`,
    detailsVisible ? `- Each layer shows its temperature and description when clicked` : `- Explain layers verbally; no peeling control is visible`,
    '',
    sun.summary,
    '',
    `[FUN FACTS on screen]`,
    ...sun.funFacts.map((f, i) => `${i + 1}. ${f}`),
    '',
    detailsVisible ? `Encourage the child to explore the layers.` : `Explain the Sun without claiming any layer was peeled.`,
  ].join('\n');
}

function buildOrreryContext(displayTime: Date, nav: NavigationState): string {
  const dateStr = displayTime.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const parts = [
    `[MODE: ORRERY] The user is viewing the real-time orrery — planet directions come from ephemerides for ${dateStr}, with compressed display distances.`,
    `Orbital data comes from astronomy-engine; body sizes, moon spacing, and focused-system spacing are illustrative, not one physical scale.`,
    `The user can scrub time forward/backward and change playback speed.`,
  ];
  if (nav.level === 'planet') {
    const planet = planets.find(p => p.id === nav.planetId);
    if (planet) {
      const moons = getMoonsByPlanet(planet.id);
      parts.push(``, `They're focused on ${planet.name} with ${moons.length} curated moons in the model. Some may be out of frame or behind the planet. Moon distances are visually compressed. Explore uses reference orbital planes and staged timing. The Orrery uses date-dependent orbital data, with approximate satellite paths.`);
    }
  }
  if ((nav.level === 'moon' || nav.level === 'planet') && nav.planetId === 'jupiter') {
    parts.push('The Orrery uses the selected instant for the Galilean moons. The Earth telescope sees earlier light. Offer “How old is the light from Jupiter?” and use the app’s calculated value. At Jupiter in the Orrery, offer “When will Io and Europa line up?” for a forecast or “Show me the next Europa and Ganymede alignment” for a timed approach. During an alignment, offer “Why does this alignment matter?”, “Show them on opposite sides”, “Go back to that alignment”, “Where is the third moon?”, “Show me the next one” or “Show me the other pair”. The separate resonance lesson stages the rhythm and exaggerates orbit shapes.');
  }
  parts.push(``, `You can navigate to any planet, moon, or the Sun — the navigation tools work in orrery mode too.`);
  parts.push(`You can also suggest they switch to Sky mode to see the night sky from Earth, or back to Explore mode for the playful view.`);
  return parts.join('\n');
}

function buildSkyContext(displayTime: Date, observer: ObserverLocation): string {
  const up: string[] = [];
  if (isReady()) {
    for (const id of SKY_FINDER_ORDER) {
      if (id === 'ceres') continue; // No horizontal ephemeris for Ceres.
      const { altitude, azimuth } = getHorizontalPosition(id, displayTime, observer);
      if (altitude > 0) up.push(`${id} ${Math.round(altitude)}° up ${compassPoint(azimuth)}`);
    }
  }
  return [
    `[MODE: SKY] View from the selected observing site at ${displayTime.toISOString()}.`,
    isReady() ? `Above the horizon: ${up.join(', ') || 'no finder targets'}. The Moon is ${Math.round(getMoonIllumination(displayTime) * 100)}% illuminated.` : 'Sky positions are loading.',
    'These are calculated directions, not a reading of where the phone points. Daylight, weather, terrain and brightness can prevent seeing them. Do not claim the viewer can see every marker.',
    `They're looking up at the real sky with 8,400 stars from the Yale Bright Star Catalog positioned accurately.`,
    `Planets and the Sun are shown at their true altitude/azimuth positions. Objects below the horizon are hidden.`,
    'The horizon is an artist’s impression informed by regional Natural Earth shorelines and NOAA ETOPO relief. Regional color and city glow can use fixed Solar System Scope and NASA Black Marble 2016 maps. Distant ridges can follow regional elevation profiles shifted below the geometric horizon to keep low objects visible. Individual lights, trees and rock layers are invented from regional colors. Never identify local vegetation or geology from this rendering. Never infer actual visibility behind a mountain. At night the Moon can cast a silver path on open water. Direction, phase and eclipse shadow inform the effect. Brightness and waves are illustrated. This is not a live light pollution reading. It can fall back to generic hills. Never identify exact terrain, weather, buildings or a visitor’s location from this view.',
    `There's a compass on the ground showing N/E/S/W directions. The fading dock has a magnifier for objects above the horizon, Dusk and Moon phases. Its pin opens location and phone compass controls when supported. Its clock opens the UTC date, time and speed. Tap the sky to wake controls. Tap a marker or pick a body in the finder to aim, then the rocket to travel.`,
    ``,
    `Sky uses enlarged markers. At telescope zoom it draws Jupiter with four Galilean moon positions and Saturn with tilted rings. Selecting Mercury, Venus, Mars, Uranus or Neptune and asking for “telescope” frames the disc with calculated illumination. Venus shows illustrated clouds. Some sizes are exaggerated. The cloud maps are illustrations. In Sky, “show me a lunar eclipse” looks for a total lunar eclipse high enough to watch from here. During this replay “show me this eclipse from Tycho” switches to the crater at the same time. Copper coloring during totality is illustrative. The Moon can be in Earth's shadow even at full phase. “Show me Io’s shadow” searches for an upcoming shadow crossing from the selected site and opens a close telescope replay. “Show me two shadows on Jupiter” searches for a dark observing window with Io and Europa casting separate shadows on Jupiter from this Earth site. Use “restore my sky” to restore the clock. This differs from the staged transit viewed from Europa. Some moons can be hidden or outside the field. Find Io, Europa, Ganymede or Callisto by name, or select Jupiter and reopen the finder for moon choices. “Fly there” opens the selected moon in the Orrery. Offer “How old is the light from Jupiter?” for the calculated delay and moon motion. Never promise visibility or infer exact transits. Aimed telescope views follow the selected body until a manual pan. User-requested time, speed, constellation, quality, and mode changes are supported; use their tools and honor the returned limitations.`,
    'For a private observation, offer “save this sky” or “restore my last saved sky”. The finder holds the last 12 saves until reload. Recall pauses at the captured time and restores the observing site and lens. These requests run locally.',
    'After selecting a light in ordinary Sky, offer “Rise above Earth” for a stop above the observing site. There, “Mark my launch site” shows a circle, “Continue” flies to the selected body and “Return to my sky” descends.',
    'Offer “When is the next meteor shower?” for a selected dark hour here. Use the returned UTC time, never assume this site is home. “Show me the next meteor shower” previews it only on request. “Replay the 2026 Perseids” or “Replay the 2026 Geminids” opens an illustration. Say “stop the meteors” to return.',
    'In Sky, offer “What’s up tonight?” for a forecast at the selected site, “Show me tonight’s sky” for a guided view, “Show the Moon near a planet” for a close pair and “restore my sky” to return, “Jump to dusk”, “Show me the Belt of Venus” for the pink arch opposite sunset or add “at dawn”, “When is moonrise?” for a prediction, “Watch moonrise” for a fixed horizon replay, “When does Jupiter rise?” for a time without moving, “Watch Jupiter rise” for a replay (also works for other planets), “restore my sky” to leave, “Find Jupiter” to aim, “telescope” to narrow the view, “panoramic” to reset, and “Fly there” for the selected marker. These commands run locally. Follow the returned result and never launch just to point something out.',
    `- Point out bright stars, planets, or constellations that should be visible`,
    `- Explain what they're looking at if they ask`,
    `- Suggest they try different times or locations to see different skies`,
    ``,
    `For an explicit request to fly to a planet, moon or the Sun, use its navigation tool directly. This opens the Orrery at the sky time. Flights from Sky to the Moon enlarge its disc for clarity and approach the Earth-facing side. On planet and Moon flights Earth’s curved horizon is an illustrated departure based on the observing site and sunlight, with enhanced night lights when available. Flight distances and times are compressed. Use go_back to return. For questions about the view, stay here.`,
  ].join('\n');
}

function buildFirstMessage(nav: NavigationState, canExplore = false): string | undefined {
  switch (nav.level) {
    case 'sun':
      return `Hi there! I'm Stella, your space guide! Wow, you're checking out the Sun — the biggest, most powerful thing in our whole solar system! Did you know you can peel back its layers to see what's inside? Try clicking on a layer, or ask me anything about our amazing star!`;
    case 'planet': {
      const planet = planets.find(p => p.id === nav.planetId);
      if (!planet) return undefined;
      return `Hi, I’m Stella. What would you like to know about ${planet.name}?` +
        (canExplore ? ' Or say “surprise me” and I’ll pick a scene.' : '');
    }
    case 'moon': {
      const moon = getMoonById(nav.moonId);
      if (!moon) return undefined;
      return `Hi, I’m Stella. What caught your eye on ${moon.name}?` +
        (canExplore ? ' Say “surprise me” for a new view.' : '');
    }
    case 'system':
      return canExplore ? welcome : undefined;
    case 'mission': {
      const mission = getMissionById(nav.missionId);
      if (!mission) return undefined;
      return `Hi there! I'm Stella, your space guide! Whoa — you found the secret mission tracker! That's the ${mission.name} trajectory illustration. Want to explore the path around Earth and the Moon?`;
    }
    default:
      return undefined;
  }
}

function buildContextForNav(nav: NavigationState, detailsVisible: boolean): string | null {
  switch (nav.level) {
    case 'sun':
      return buildSunContext(detailsVisible);
    case 'planet': {
      const planet = planets.find(p => p.id === nav.planetId);
      return planet ? buildPlanetContext(planet, detailsVisible) : null;
    }
    case 'moon': {
      const planet = planets.find(p => p.id === nav.planetId);
      const moon = getMoonById(nav.moonId);
      return planet && moon ? buildMoonContext(moon, planet, detailsVisible) : null;
    }
    case 'mission': {
      const mission = getMissionById(nav.missionId);
      return mission ? buildMissionContext(mission) : null;
    }
    default:
      return null;
  }
}

export function useSolarConversation({ newsBrief, lunar, scene, onNews, onNewsTurn, onCloseNews, onFlightAction, onWorldScenes, onEarthSite, onEarthView, onTitanSpectrum, onExpedition, onOpenQuasiMoon, onSetRubin, onFocusRubin, onSetTides, onSetConstellations, onSetQuality, currentNav, currentTides = null, currentMode, currentObserver, displayTime, currentRate, onNavigatePlanet, onNavigateMoon, onNavigateSun, onTrackMission, onGoBack, onPeelSunLayer, onSwitchMode, onSetDate, onSetRate, onUnavailable, onSessionRefused }: ConversationCallbacks) {
  const openJournal = useJournal();
  const agentId = import.meta.env.VITE_ELEVENLABS_AGENT_ID as string | undefined;

  // Live Conversation instance from @elevenlabs/client. We hold this in
  // a ref so callbacks can read the latest value without re-rendering.
  const convRef = useRef<Conversation | null>(null);

  // Optimistic session-active flag flipped synchronously on toggle click
  // so the UI button doesn't lag behind the user's action. Cleared on
  // onDisconnect or stop.
  const [sessionStarted, setSessionStarted] = useState(false);

  // Status & speaking state, set from the SDK callbacks at session level.
  const [rawStatus, setRawStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [micError, setMicError] = useState<MicError>(null);
  const onUnavailableRef = useRef(onUnavailable);
  useEffect(() => { onUnavailableRef.current = onUnavailable; }, [onUnavailable]);
  const onSessionRefusedRef = useRef(onSessionRefused);
  useEffect(() => { onSessionRefusedRef.current = onSessionRefused; }, [onSessionRefused]);
  const pendingNavRef = useRef<NavigationState | null>(null);
  const currentNavRef = useRef<string | null>(null);
  const latestNavRef = useRef<NavigationState>(currentNav);
  const tidesRef = useRef(currentTides);
  const sceneRef = useRef<SceneVoiceState>({ ...scene, nav: currentNav, mode: currentMode, tides: !!currentTides });
  const sceneHandlersRef = useRef({ onNews, onNewsTurn, onCloseNews, onFlightAction, onWorldScenes, onEarthSite, onEarthView, onTitanSpectrum, onExpedition, onOpenQuasiMoon, onSetRubin, onFocusRubin, onSetTides, onSetConstellations, onSetQuality });
  useEffect(() => {
    sceneRef.current = { ...scene, nav: currentNav, mode: currentMode, tides: !!currentTides };
    sceneHandlersRef.current = { onNews, onNewsTurn, onCloseNews, onFlightAction, onWorldScenes, onEarthSite, onEarthView, onTitanSpectrum, onExpedition, onOpenQuasiMoon, onSetRubin, onFocusRubin, onSetTides, onSetConstellations, onSetQuality };
  }, [scene, currentNav, currentMode, currentTides, onNews, onNewsTurn, onCloseNews, onFlightAction, onWorldScenes, onEarthSite, onEarthView, onTitanSpectrum, onExpedition, onOpenQuasiMoon, onSetRubin, onFocusRubin, onSetTides, onSetConstellations, onSetQuality]);
  const hadTidesContext = useRef(false);

  // Refs to navigation handlers so client tools always invoke the LATEST
  // closure even though clientTools are passed once at session start.
  // Without this, a tool call halfway through a session would fire
  // against stale React state.
  const handlersRef = useRef({ onNavigatePlanet, onNavigateMoon, onNavigateSun, onTrackMission, onGoBack, onPeelSunLayer, onSwitchMode, onSetDate, onSetRate });

  // Keep mode/observer/time refs for contextual updates
  const modeRef = useRef(currentMode);
  const observerRef = useRef(currentObserver);
  const displayTimeRef = useRef(displayTime);
  const rateRef = useRef(currentRate);
  useEffect(() => { rateRef.current = currentRate; }, [currentRate]);
  const lunarRef = useRef(lunar);
  useEffect(() => { lunarRef.current = lunar; }, [lunar]);
  const sceneContext = useCallback(() => {
    if (lunarRef.current.active) {
      const frame = lunarRef.current.frame.current;
      const view = !frame ? 'Opening' : frame.ground ? (frame.landing < 1 ? 'Descending to the rotating observer marker' : 'From Earth, fixed local heading') : frame.shot < .5 ? 'Earth' : frame.shot < 1.55 ? 'Above the orbit' : 'Moon locked';
      const phase = frame ? new Date(frame.time).toISOString() + ' ' + frame.phase + ', ' + Math.round(frame.fraction * 100) + '% of the disk lit.' : '';
      const clock = frame?.playing ? 'Playback speed ' + frame.rate + '×.' : 'Time is paused.';
      return '[Moon phases] ' + view + '. ' + phase + ' ' + clock + ' The flight shows Earth, sunlight across the Moon’s orbit, then the same Moon from Earth. Distances are compressed. Explain what the viewer sees. They can select the marker to descend or Watch moonrise to run the next local rise. The clock changes site, date and speed. Only go_back is available.';
    }
    const journey=sceneRef.current.journey?.brief ?? '';
    if(sceneRef.current.draft)return draftBrief(sceneRef.current.draft);
    if(sceneRef.current.atlas)return sceneRef.current.atlas+' '+journey;
    if(sceneRef.current.eclipseBrief)return sceneRef.current.eclipseBrief;
    if(sceneRef.current.expedition)return sceneRef.current.expedition+' '+journey;
    return [
    buildSceneContext(sceneRef.current),journey,
    sceneRef.current.canRestoreLaunch?'Offer “restore my launch moment” for the paused original sky and lens or “return to my sky” to keep the clock moving. These are local actions.':'',
    latestNavRef.current.level==='planet'&&latestNavRef.current.planetId==='earth'&&modeRef.current!=='sky'?'Offer “show me A Pale Blue Dot” for Voyager 1’s photograph and the route back to Earth.':'',
    latestNavRef.current.level==='planet'&&latestNavRef.current.planetId==='neptune'&&modeRef.current!=='sky'?'Offer “show me Voyager 2 at Neptune” to explore the encounter, then “whole path” or “look at Triton”.':'',
    latestNavRef.current.level==='planet'&&latestNavRef.current.planetId==='uranus'&&modeRef.current!=='sky'?'Offer “show me a year on Uranus” for seasonal light, then “compare Earth” or “compare Saturn”.':'',
    latestNavRef.current.level==='planet'&&latestNavRef.current.planetId==='venus'&&modeRef.current!=='sky'?descentHint:'',
    latestNavRef.current.level==='planet'&&latestNavRef.current.planetId==='mercury'&&modeRef.current!=='sky'?dawnHint:'',
    ((latestNavRef.current.level==='moon'&&latestNavRef.current.moonId==='enceladus')||(latestNavRef.current.level==='planet'&&latestNavRef.current.planetId==='saturn'))&&!sceneRef.current.expedition&&modeRef.current!=='sky'?plumeHint:'',
    latestNavRef.current.level==='planet' && latestNavRef.current.planetId==='jupiter' && !sceneRef.current.expedition && modeRef.current!=='sky' ? insideHint : '',
    modeRef.current === 'sky' ? buildSkyContext(displayTimeRef.current, observerRef.current)
      : modeRef.current === 'orrery' ? buildOrreryContext(displayTimeRef.current, latestNavRef.current) : '',
    modeRef.current !== 'artistic' ? `Simulation snapshot: ${displayTimeRef.current.toISOString()}; rate ${rateRef.current} simulated seconds per real second. This snapshot advances while the rate is nonzero.` : '',
  ].filter(Boolean).join('\n');
  }, []);

  useEffect(() => {
    latestNavRef.current = currentNav;
    tidesRef.current = currentTides;
    handlersRef.current = {
      onNavigatePlanet,
      onNavigateMoon,
      onNavigateSun,
      onTrackMission,
      onGoBack,
      onPeelSunLayer,
      onSwitchMode,
      onSetDate,
      onSetRate,
    };
    modeRef.current = currentMode;
    observerRef.current = currentObserver;
    displayTimeRef.current = displayTime;
  }, [
    currentNav,
    currentTides,
    currentMode,
    currentObserver,
    displayTime,
    onNavigatePlanet,
    onNavigateMoon,
    onNavigateSun,
    onTrackMission,
    onGoBack,
    onPeelSunLayer,
    onSwitchMode,
    onSetDate,
    onSetRate,
  ]);

  // Abort flag for in-flight startSession. If the user clicks stop
  // while the start path is still awaiting Conversation.startSession,
  // we set this flag. When the promise resolves, the start path tears
  // down the new session immediately — preventing the "double session"
  // bug where rapid stop+start leaks two live sessions.
  const startAbortRef = useRef(false);

  // Build the clientTools record passed to Conversation.startSession.
  // Tools dispatch through handlersRef so they always hit the current
  // React closures, not whatever was captured at session-start time.
  const buildClientTools = useCallback(() => ({
    ...createSceneTools(() => sceneRef.current, () => sceneHandlersRef.current),
    navigate_to_planet: (params: { name?: unknown }) => {
      console.log('[voice] navigate_to_planet called:', params);
      try {
        const name = String(params.name ?? '');
        const match = planets.find(p =>
          p.name.toLowerCase() === name.toLowerCase() || p.id === name.toLowerCase()
        );
        if (!match) return `No planet found matching "${name}"`;
        handlersRef.current.onNavigatePlanet(match.id);
        return `Navigated to ${match.name}`;
      } catch (err) {
        console.error('[voice] navigate_to_planet failed:', err);
        return `Navigation failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    navigate_to_moon: (params: { name?: unknown }) => {
      console.log('[voice] navigate_to_moon called:', params);
      try {
        const name = String(params.name ?? '');
        for (const planet of planets) {
          const moons = getMoonsByPlanet(planet.id);
          const moon = moons.find(m =>
            m.name.toLowerCase() === name.toLowerCase() || m.id === name.toLowerCase()
          );
          if (moon) {
            handlersRef.current.onNavigateMoon(planet.id, moon.id);
            return `Navigated to ${moon.name} (moon of ${planet.name})`;
          }
        }
        return `No moon found matching "${name}"`;
      } catch (err) {
        console.error('[voice] navigate_to_moon failed:', err);
        return `Navigation failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    navigate_to_sun: () => {
      console.log('[voice] navigate_to_sun called');
      try {
        handlersRef.current.onNavigateSun();
        return 'Navigated to the Sun';
      } catch (err) {
        console.error('[voice] navigate_to_sun failed:', err);
        return `Navigation failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    track_mission: (params: { name?: unknown }) => {
      console.log('[voice] track_mission called:', params);
      try {
        const rawName = params.name;
        const query = (typeof rawName === 'string' ? rawName : 'artemis').toLowerCase();
        const match = missions.find(m =>
          m.name.toLowerCase().includes(query) ||
          m.id.toLowerCase().includes(query) ||
          query.includes(m.name.toLowerCase()) ||
          query.includes(m.id.toLowerCase())
        );
        if (!match) return 'That mission is not available. The app supports the Artemis II trajectory replay.';
        if (modeRef.current === 'sky') return 'Mission replay is unavailable in Sky. Switch to Explore or Orrery first.';
        handlersRef.current.onTrackMission(match.id);
        return `Opened the ${match.name} trajectory illustration. It is a replay, not live spacecraft telemetry.`;
      } catch (err) {
        console.error('[voice] track_mission failed:', err);
        return `Mission tracker failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    go_back: () => {
      console.log('[voice] go_back called');
      try {
        handlersRef.current.onGoBack();
        return 'Went back';
      } catch (err) {
        console.error('[voice] go_back failed:', err);
        return `Go back failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    set_time: (params: { date?: unknown }) => {
      console.log('[voice] set_time called:', params);
      try {
        if (modeRef.current === 'artistic') return 'Explore uses illustrative motion. Switch to Orrery or Sky before setting simulation time.';
        const dateStr = String(params.date ?? '');
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return `Could not parse date "${dateStr}"`;
        handlersRef.current.onSetDate(d);
        return `Time set to ${d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`;
      } catch (err) {
        return `Failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    set_time_speed: (params: { speed?: unknown }) => {
      console.log('[voice] set_time_speed called:', params);
      try {
        if (modeRef.current === 'artistic') return 'Explore uses illustrative motion. Switch to Orrery or Sky before changing simulation speed.';
        const rate = parseTimeRate(params.speed);
        if (rate === null) return 'Choose a finite time speed up to one month per second, such as paused, real-time, 1 hour, or 1 day.';
        handlersRef.current.onSetRate(rate);
        const labels: Record<number, string> = { 0: 'Paused', 1: '1x (real-time)', 600: '10 min/sec', 3600: '1 hr/sec', 86400: '1 day/sec' };
        return `Time speed set to ${labels[rate] ?? `${rate}x`}`;
      } catch (err) {
        return `Failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    switch_view_mode: (params: { mode?: unknown }) => {
      console.log('[voice] switch_view_mode called:', params);
      try {
        const modeStr = String(params.mode ?? '').toLowerCase();
        const modeMap: Record<string, ViewMode> = {
          explore: 'artistic', artistic: 'artistic',
          orrery: 'orrery', 'real-time': 'orrery', realistic: 'orrery',
          sky: 'sky', 'night sky': 'sky', terrestrial: 'sky',
        };
        const target = modeMap[modeStr];
        if (!target) return `Unknown mode "${modeStr}". Available: explore, orrery, sky`;
        handlersRef.current.onSwitchMode(target);
        const labels: Record<ViewMode, string> = { artistic: 'Explore', orrery: 'Orrery', sky: 'Sky' };
        return `Switched to ${labels[target]} mode`;
      } catch (err) {
        console.error('[voice] switch_view_mode failed:', err);
        return `Mode switch failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
    peel_sun_layer: (params: { layer?: unknown }) => {
      console.log('[voice] peel_sun_layer called:', params);
      try {
        if (!sceneRef.current.detailsVisible) return 'Sun layer controls are hidden in compact or cinema view. I can explain the layers, but cannot show peeling here.';
        if (modeRef.current === 'sky') return 'Sun layers are unavailable in Sky. Switch to Explore or Orrery first.';
        const layerName = String(params.layer ?? '');
        const idx = sun.layers.findIndex(l => l.name.toLowerCase() === layerName.toLowerCase());
        if (idx === -1) {
          return `No layer found matching "${layerName}". Available layers: ${sun.layers.map(l => l.name).join(', ')}`;
        }
        handlersRef.current.onPeelSunLayer(idx);
        const layer = sun.layers[idx];
        return `Peeled to ${layer.name} layer (${layer.temperature}). ${layer.description.slice(0, 120)}...`;
      } catch (err) {
        console.error('[voice] peel_sun_layer failed:', err);
        return `Sun layer failed: ${(err as Error)?.message ?? 'unknown error'}`;
      }
    },
  }), []);

  const toggle = useCallback(async () => {
    if (!agentId) return;

    if (sessionStarted) {
      // Stop path
      setSessionStarted(false);
      setIsSpeaking(false);
      setRawStatus('disconnected');
      // Signal any in-flight startSession to abort when its promise
      // resolves. Without this, a fast stop+start sequence leaves the
      // first session orphaned but still alive.
      startAbortRef.current = true;
      const conv = convRef.current;
      convRef.current = null;
      if (conv) {
        try {
          await conv.endSession();
        } catch {
          // Session may already be closed
        }
      }
      return;
    }

    // Start path
    startAbortRef.current = false;
    setSessionStarted(true);
    setRawStatus('connecting');

    // Prepare local sky calculations while the voice session connects.
    if (!isReady()) void preload().catch(() => {});
    trackVoiceAgentActivated();
    const session = { requestedAt: performance.now(), connectedAt: 0, userTurns: 0, agentTurns: 0 };

    // Pre-flight getUserMedia inside the user gesture to trigger the mic
    // permission prompt early (so the SDK's later acquisition uses cached
    // perm) AND to keep user activation alive for iOS audio.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
    } catch (err) {
      const error = err as DOMException;
      if (error.name === 'NotAllowedError') setMicError('not-allowed');
      else setMicError('device');
      trackVoiceAgentFailed(error.name === 'NotAllowedError' ? 'mic_denied' : 'mic_unavailable');
      setSessionStarted(false);
      setRawStatus('disconnected');
      return;
    }

    const turn=createTurnGuard();
    const nextSkyTurn = skyTurns();
    const suggestions=sceneSuggestions();
    let currentNews:Promise<string>|undefined;
    const scenes=createSceneTools(()=>sceneRef.current,()=>sceneHandlersRef.current);

    const atOverview = (state: SceneVoiceState) =>
      state.canExplore && state.nav.level === 'system' && !state.expedition && !state.atlas &&
      !sceneHandlersRef.current.onCloseNews && !lunarRef.current.active && !state.missionActive &&
      !document.querySelector('dialog[open]') && !(state.mode === 'orrery' && state.rubin.visible);
    const navAtStart = latestNavRef.current;
    const firstMessage = sceneRef.current.atlas || sceneRef.current.expedition ? 'Hi, I’m Stella. What caught your eye here?' : tidesRef.current ? 'Hi! We’re exploring why Earth has tides. Let’s look at how gravity pulls differently across our planet.' : navAtStart.level === 'sun' && !sceneRef.current.detailsVisible ? 'Hi! I’m Stella. You’re exploring the Sun. What would you like to know about our star?' : buildFirstMessage(navAtStart, navAtStart.level==='system' ? atOverview(sceneRef.current) : sceneRef.current.canExplore);
    const greet = welcomeConversation(firstMessage === welcome);
    if (navAtStart.level !== 'system') {
      pendingNavRef.current = navAtStart;
    }

    try {
      const conv = await Conversation.startSession({
        agentId,
        connectionType: 'websocket',
        clientTools: Object.fromEntries(Object.entries(buildClientTools()).map(([name, tool]) => [
          name, (params: Record<string, unknown>) => {
            if(sceneRef.current.draft)return 'Camera open. Keep the shot in place. Only the visitor can start rendering.';
            if(name==='get_astronomy_news' && currentNews)return currentNews;
            if(turn.holding() && turn.duplicate(name))return 'No change made. Answer the question in place or acknowledge the visitor’s request to stay here. '+sceneContext();
            if(turn.duplicate(name))return 'The app already handled this scene request. Keep the current view. '+sceneContext();
            if(name==='go_back' && sceneHandlersRef.current.onCloseNews){
              sceneHandlersRef.current.onCloseNews(true);
              if (sceneRef.current.atlas) return 'Stepped back one level. Follow the updated scene context.';
              return 'Closed the news reader.';
            }
            if (lunarRef.current.active && name !== 'go_back') return sceneContext();
            if (sceneRef.current.expedition && !['get_astronomy_news','explore_scene','go_back','navigate_to_planet','navigate_to_moon','navigate_to_sun','switch_view_mode'].includes(name))return 'Leave immersive exploration first using go_back.';
            if(name!=='get_astronomy_news')sceneHandlersRef.current.onCloseNews?.();
            return tool(params);
          },
        ])),
        ...(firstMessage && {
          overrides: { agent: { firstMessage } },
        }),
        onConnect: () => {
          setRawStatus('connected');
          session.connectedAt = performance.now();
          trackVoiceSessionConnected(session.connectedAt - session.requestedAt);
          // NOTE: We can't send queued nav context here — onConnect fires
          // INSIDE the awaited Conversation.startSession() call, so
          // convRef.current hasn't been assigned yet. The send happens
          // immediately after the await resolves below.
        },
        onDisconnect: (details?: { reason?: string; message?: string; closeReason?: string }) => {
          const refusal = `${details?.message ?? ''} ${details?.closeReason ?? ''}`;
          if (details?.reason !== 'user' && QUOTA_PATTERN.test(refusal)) {
            trackVoiceAgentFailed('out_of_credit');
            setMicError('unavailable');
            onUnavailableRef.current?.();
            onSessionRefusedRef.current?.();
          } else if (details?.reason === 'error' && !session.connectedAt) {
            trackVoiceAgentFailed('connect_failed');
            setMicError('unavailable');
            onSessionRefusedRef.current?.();
          }
          if (session.connectedAt) {
            trackVoiceSessionEnded((performance.now() - session.connectedAt) / 1000, session.userTurns, session.agentTurns);
            session.connectedAt = 0;
          }
          setRawStatus('disconnected');
          setIsSpeaking(false);
          setSessionStarted(false);
          convRef.current = null;
        },
        onError: (err: unknown) => {
          console.error('[voice] session error:', err);
        },
        onMessage: (m: { source?: string; message?: string }) => {
          // Only turn counts go to analytics. Never persist message text.
          if (m.source === 'user') {
            session.userTurns++;
            const sight = nextSkyTurn();
            const state=sceneRef.current;
            currentNews=undefined;
            const draft = draftRequest(m.message ?? '', state.draft);
            const camera = document.querySelector<HTMLDialogElement>('dialog.scene-photo[open]');
            if (state.draft || (draft && !document.querySelector('dialog[open]'))) {
              turn.begin('stay');
              suggestions.clear();
              const busy = camera?.querySelector('progress, video, [role=alert]');
              let answer: string;
              if (busy) answer = 'The video settings are locked. Use the camera controls to review, cancel or reset.';
              else if (state.draft && camera && /^(?:go back|back|close (?:the )?camera|cancel(?: (?:the )?draft)?)[.!?]?$/i.test(m.message?.trim() ?? '')) {
                camera.close();
                answer = 'Closing the camera without rendering.';
              } else if (typeof draft === 'string') answer = draft;
              else if (!state.composeRise || !('VideoEncoder' in window)) answer = 'Video composition is unavailable here. No changes made.';
              else if (draft) {
                state.composeRise(draft);
                answer = draftBrief(draft);
              } else answer = draftBrief(state.draft!);
              convRef.current?.sendContextualUpdate(answer);
              return;
            }
            const opening=greet(m.message ?? '', atOverview(state)?'screen':undefined);
            if(opening && opening.kind!=='window'){
              turn.begin('discover');
              suggestions.clear();
              const answer=opening.kind==='open'
                ? scenes.explore_scene({scene:opening.scene})+' '+opening.cue
                : opening.message;
              convRef.current?.sendContextualUpdate(answer);
              return;
            }
            const atTitan = !state.expedition && state.nav.level === 'moon' && state.nav.moonId === 'titan';
            const focus = state.expedition ? state.flightWorld : state.mode === 'sky' ? undefined
              : state.nav.level === 'moon' ? state.nav.moonId
              : state.nav.level === 'planet' ? state.nav.planetId : undefined;
            const topic = m.message ? newsTopic(m.message, focus) : undefined;
            const request = !m.message || lunarRef.current.active ? undefined
              : topic ? 'news' : nearbyRequest(m.message) ? 'nearby'
              : terrainRequest(m.message, focus, !state.expedition) ?? cloudRequest(m.message, focus) ?? earthRequest(m.message, focus === 'earth' && !state.expedition) ?? titanRequest(m.message, atTitan) ?? guideRequest(m.message, !!state.expedition, state.surfaceParent, state.transit);
            turn.begin(m.message && keepView(m.message) ? 'stay' : undefined);
            const journal = document.querySelector<HTMLDialogElement>('dialog.logbook[open]');
            if (journal) {
              turn.begin('stay');
              if (/^(?:stella,? )?(?:(?:close|dismiss) (?:my |the )?(?:expedition )?journal|(?:go )?back)[.!?]?$/i.test(m.message?.trim() ?? '')) {
                journal.close();
                convRef.current?.sendContextualUpdate('Journal closed. The previous view is still open.');
              } else {
                convRef.current?.sendContextualUpdate('The local journal is open. Let the visitor select or save by hand. You cannot read saved entries. Offer “close the journal”.');
              }
              return;
            }
            if (/^(?:stella,? )?(?:please )?(?:open|show|show me|see) (?:my |the )?(?:expedition |exploration )?journal[.!?]?$/i.test(m.message?.trim() ?? '')) {
              turn.begin('stay');
              openJournal();
              convRef.current?.sendContextualUpdate('Opening the local journal. Let the visitor choose an entry. You cannot read saved entries.');
              return;
            }
            if (saveChapterRequest(m.message ?? '')) {
              turn.begin('stay');
              const route = state.journey;
              const portrait = state.portraitChapter?.();
              const chapter = portrait !== undefined
                ? { id: 'pale' as const, index: portrait }
                : route?.ready ? { id: route.id, index: route.index } : undefined;
              if (chapter) openJournal({ chapter });
              convRef.current?.sendContextualUpdate(chapter
                ? 'Opening the private journal. Only the visitor can confirm saving this chapter.'
                : 'Visit a guided journey stop before saving a chapter.');
              return;
            }
            const guided = m.message && !lunarRef.current.active && state.journey?.command(m.message);
            if(guided){
              turn.begin('stay');
              convRef.current?.sendContextualUpdate(guided);
              return;
            }
            const sky = m.message && !lunarRef.current.active && state.skyAction?.(m.message);
            if (sky) {
              turn.begin('sky-action');
              convRef.current?.sendContextualUpdate(sky);
              return;
            }
            const destination = m.message && !lunarRef.current.active && state.startPlanetFlight
              ? namedFlight(m.message) : undefined;
            if (destination && state.startPlanetFlight) {
              turn.begin('planet-flight');
              convRef.current?.sendContextualUpdate(state.startPlanetFlight(destination));
              return;
            }
            const suggest = suggestions.reply(m.message ?? '', state.canExplore && !state.atlas &&
              !sceneHandlersRef.current.onCloseNews && !lunarRef.current.active && !state.missionActive
              ? {platform:'screen',world:focus,current:state.activeScene,gallery:state.localGallery?.()} : undefined);
            if (suggest) {
              turn.begin('discover');
              if ('message' in suggest) {
                convRef.current?.sendContextualUpdate(suggest.handled ? suggest.message : spokenSuggestion(suggest.message));
                return;
              }
              const id = suggest.open;
              const answer = id === 'curiosity' || id === 'polar' || id === 'clipper-earth'
                ? sceneHandlersRef.current.onNewsTurn?.(observationCommand[id])
                : id === 'titan' && state.activeScene === 'kraken'
                  ? scenes.explore_scene({scene:'return-dragonfly'})
                  : scenes.explore_scene({scene:id});
              convRef.current?.sendContextualUpdate(answer ?? 'The suggested view is unavailable. Stay here.');
              return;
            }
            const preview = m.message && state.choosePreview?.(m.message);
            if (preview) {
              turn.begin('nearby');
              convRef.current?.sendContextualUpdate(preview);
              return;
            }
            if (state.startEuropaRise && m.message && riseRequest(m.message) && !document.querySelector('dialog[open]') &&
              (state.nav.level !== 'system' || atOverview(state))) {
              turn.begin('stay');
              state.startEuropaRise();
              convRef.current?.sendContextualUpdate('Opening Rise from Europa. Wait for the scene before describing motion. Offer pause or resume.');
              return;
            }
            const cue = m.message && state.pointOrbit?.(m.message, turn);
            if (cue && typeof cue !== 'string') {
              if ('rhythm' in cue) {
                turn.begin('resonance');
                convRef.current?.sendContextualUpdate(scenes.explore_scene({scene:'resonance'}));
              } else {
                turn.begin('stay');
                const body = cue.visit;
                if ('parentPlanetId' in body) handlersRef.current.onNavigateMoon(body.parentPlanetId, body.id);
                else handlersRef.current.onNavigatePlanet(body.id);
                convRef.current?.sendContextualUpdate('Focusing ' + body.name + '. Wait for the scene update. No more navigation needed.');
              }
              return;
            }
            const reading=m.message && (cue ?? state.sceneReading?.(m.message, sight) ?? ioReadingAnswer(m.message,focus==='io',state.ioReading));
            if(reading){
              turn.begin('stay');
              convRef.current?.sendContextualUpdate(sight.focused ? reading + ' Wait for arrival. No more navigation needed.' : 'Answer in place. '+reading);
              return;
            }
            const follow=m.message && sceneHandlersRef.current.onNewsTurn?.(m.message);
            const heat=m.message && !follow && state.locateHeat?.(m.message);
            if(heat){
              turn.begin('io-heat');
              convRef.current?.sendContextualUpdate(heat);
            }else if(follow){
              turn.begin(state.atlas || follow.startsWith('[Sky map]') ? 'atlas' : 'news');
              currentNews=Promise.resolve(follow);
              if(!follow.startsWith('NASA Science feed'))convRef.current?.sendContextualUpdate(follow);
            }else if(request==='news'){
              turn.begin('news');
              currentNews=sceneHandlersRef.current.onNews?.(topic, newsQuery(m.message ?? '').period, /\bheadlines\b/i.test(m.message ?? '')) ?? scenes.get_astronomy_news();
            }else if(request && state.canExplore){
              sceneHandlersRef.current.onCloseNews?.();
              turn.begin(request);
              const result=scenes.explore_scene({scene:request}, request === 'resonance' && m.message ? mutualPullRequest(m.message) : undefined);
              convRef.current?.sendContextualUpdate(result);
            }else if(!state.expedition && m.message && asksAboutLunarPhases(m.message)) lunarRef.current.open();
          }
          else if (m.source === 'ai') session.agentTurns++;
        },
        onStatusChange: (s: { status: string }) => {
          if (s.status === 'connected' || s.status === 'connecting' || s.status === 'disconnected') {
            setRawStatus(s.status);
          }
        },
        onModeChange: (m: { mode: string }) => {
          setIsSpeaking(m.mode === 'speaking');
        },
        onDebug: () => {
          // Debug messages handled by SDK
        },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- callbacks not all in public type
      } as any);

      // If the user clicked stop while we were awaiting the startSession
      // promise, abort: tear down this brand-new session immediately
      // instead of installing it. This prevents the orphaned-session
      // bug where a stop+start race leaves two live sessions.
      if (startAbortRef.current) {
        startAbortRef.current = false;
        try {
          await conv.endSession();
        } catch {
          // Session may already be closed
        }
        return;
      }
      convRef.current = conv;
      try {
        conv.sendContextualUpdate(sceneContext());
        if(sceneRef.current.canExplore)conv.sendContextualUpdate(guideBrief);
      }
      catch (error) { console.error('[voice] scene context failed:', error); }

      // Now that convRef is populated, flush any queued nav context.
      // This is necessary because onConnect fires INSIDE the await
      // above, before convRef.current = conv runs.
      if(sceneRef.current.expedition){
        pendingNavRef.current=null;
      } else if (tidesRef.current) {
        pendingNavRef.current = null;
        try {
          conv.sendContextualUpdate(tidesVoiceContext(tidesRef.current));
          hadTidesContext.current = true;
        } catch (err) {
          console.error('[voice] sendContextualUpdate failed:', err);
        }
      } else if (pendingNavRef.current) {
        const queuedNav = pendingNavRef.current;
        pendingNavRef.current = null;
        const ctx = buildContextForNav(queuedNav, sceneRef.current.detailsVisible);
        if (ctx) {
          try {
            conv.sendContextualUpdate(ctx);
          } catch (err) {
            console.error('[voice] sendContextualUpdate failed:', err);
          }
        }
      }
    } catch (err) {
      console.error('[voice] startSession failed:', err);
      const outOfCredit = QUOTA_PATTERN.test(String((err as Error)?.message ?? err));
      trackVoiceAgentFailed(outOfCredit ? 'out_of_credit' : 'connect_failed');
      if (outOfCredit) onUnavailableRef.current?.();
      onSessionRefusedRef.current?.();
      setSessionStarted(false);
      setRawStatus('disconnected');
      // The mic already worked (pre-flight above); the session itself failed.
      setMicError('unavailable');
    }
  }, [agentId, sessionStarted, buildClientTools, sceneContext, openJournal]);

  useEffect(() => {
    if (!convRef.current || rawStatus !== 'connected') return;
    if (!currentTides && !hadTidesContext.current) return;
    hadTidesContext.current = !!currentTides;
    const context = currentTides ? tidesVoiceContext(currentTides) : buildContextForNav(currentNav, sceneRef.current.detailsVisible);
    // Allow the Earth layer and navigation to settle before describing them.
    const timer = window.setTimeout(() => {
      if (!context || !convRef.current) return;
      try { convRef.current.sendContextualUpdate(context); }
      catch (error) { console.error('[voice] lesson context update failed:', error); }
    }, currentTides ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [currentTides, currentNav, rawStatus]);

  useEffect(() => {
    if (!convRef.current || rawStatus !== 'connected') return;
    try { convRef.current.sendContextualUpdate(sceneContext()); }
    catch (error) { console.error('[voice] scene context failed:', error); }
  }, [scene.journey?.brief, scene.atlas, scene.expedition, scene.eclipseBrief, lunar.active, currentNav, currentMode, currentTides, scene.quasiMoon, scene.constellations, scene.belts, scene.quality, scene.missionActive, scene.detailsVisible, scene.rubin.visible, scene.rubin.selectedId, currentRate, currentObserver, rawStatus, sceneContext]);

  useEffect(() => {
    if (rawStatus !== 'connected' || (!lunar.active && currentMode === 'artistic')) return;
    let previous = sceneContext();
    const timer = window.setInterval(() => {
      const next = sceneContext();
      if (next === previous) return;
      previous = next;
      try { convRef.current?.sendContextualUpdate(next); }
      catch (error) { console.error('[voice] time context failed:', error); }
    }, lunar.active ? 1500 : 10000);
    return () => window.clearInterval(timer);
  }, [lunar.active, rawStatus, currentMode, sceneContext]);

  const viewingTitan = currentNav.level === 'moon' && currentNav.moonId === 'titan' &&
    currentMode !== 'sky' && !scene.expedition && !scene.atlas && !lunar.active;
  useEffect(() => {
    if (!viewingTitan || rawStatus !== 'connected') return;
    let timer: number;
    const update = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const brief = titanViewBrief();
        if (!brief) return;
        try { convRef.current?.sendContextualUpdate(brief); }
        catch (error) { console.error('[voice] Titan view update failed:', error); }
      }, 320);
    };
    update();
    const unsubscribe = subscribeSpectrum(update);
    return () => { unsubscribe(); window.clearTimeout(timer); };
  }, [viewingTitan, rawStatus, currentNav]);

  const clearMicError = useCallback(() => setMicError(null), []);

  const notifyNavChange = useCallback((nav: NavigationState) => {
    if (!agentId) return;
    const key = JSON.stringify(nav);
    if (currentNavRef.current === key) return;
    currentNavRef.current = key;
    const ctx = buildContextForNav(nav, sceneRef.current.detailsVisible);
    if (!ctx) return;
    if (convRef.current && rawStatus === 'connected') {
      try {
        convRef.current.sendContextualUpdate(ctx);
      } catch (err) {
        console.error('[voice] sendContextualUpdate failed:', err);
      }
    } else {
      pendingNavRef.current = nav;
    }
  }, [agentId, rawStatus]);

  const notifyLayerChange = useCallback((layerIndex: number) => {
    if (!agentId || !convRef.current || rawStatus !== 'connected') return;
    const layer = sun.layers[layerIndex];
    const peeledLayers = sun.layers.slice(0, layerIndex).map(l => l.name);
    const deeperLayers = sun.layers.slice(layerIndex + 1).map(l => l.name);
    convRef.current.sendContextualUpdate(
      [
        `[SUN LAYER PEELED] The child just peeled to the ${layer.name} layer!`,
        peeledLayers.length > 0
          ? `They've peeled past: ${peeledLayers.join(', ')}.`
          : `This is the outermost layer.`,
        `Now viewing: ${layer.name} — ${layer.temperature}.`,
        layer.description,
        deeperLayers.length > 0
          ? `Deeper layers they can still explore: ${deeperLayers.join(', ')}.`
          : `This is the innermost layer — the core! They've peeled all the way down!`,
        '',
        `React with excitement about what they just revealed! Share a cool fact about this layer.`,
      ].join('\n')
    );
  }, [agentId, rawStatus]);

  const notifyNavClosed = useCallback(() => {
    if (!agentId || !convRef.current || rawStatus !== 'connected') return;
    currentNavRef.current = null;
    convRef.current.sendContextualUpdate(
      '[CLOSED] The child returned to the solar system overview. ' +
      'Encourage them to explore a planet, moon, or the Sun!'
    );
  }, [agentId, rawStatus]);

  const notifyModeChange = useCallback((mode: ViewMode) => {
    if (!agentId || !convRef.current || rawStatus !== 'connected') return;
    let ctx: string;
    if (mode === 'orrery') {
      ctx = buildOrreryContext(displayTimeRef.current, latestNavRef.current);
    } else if (mode === 'sky') {
      ctx = buildSkyContext(displayTimeRef.current, observerRef.current);
    } else {
      ctx = '[MODE: EXPLORE] The user switched back to the playful artistic view. ' +
        'All navigation tools work normally. Encourage them to explore!';
    }
    try {
      convRef.current.sendContextualUpdate(ctx);
    } catch (err) {
      console.error('[voice] sendContextualUpdate (mode) failed:', err);
    }
  }, [agentId, rawStatus]);

  // The same story must be in context whether it was selected by touch, voice or keyboard.
  useEffect(() => {
    if (!newsBrief || scene.atlas || rawStatus !== 'connected') return;
    try { convRef.current?.sendContextualUpdate(newsBrief); }
    catch (error) { console.error('[voice] news context failed:', error); }
  }, [newsBrief, rawStatus, scene.atlas]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      convRef.current?.endSession().catch(() => { /* swallow */ });
      convRef.current = null;
    };
  }, []);

  // Derived UI status: optimistic on user intent, upgrades when SDK confirms.
  let status: VoiceStatus = 'off';
  if (sessionStarted) {
    status = rawStatus === 'connected' ? 'connected' : 'connecting';
  }

  return {
    status,
    isSpeaking,
    micError,
    clearMicError,
    notifyNavChange,
    notifyNavClosed,
    notifyLayerChange,
    notifyModeChange,
    toggle,
    agentId,
  };
}
