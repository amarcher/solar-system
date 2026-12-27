import { auroraBrief } from '../data/ganymedeAurora';
import { sunsetHint } from '../features/curiosity/sunset';
import { hexagonHint } from '../features/rings/hexagon';
import {edgeHint} from '../features/rings/edge';
import { rockyWorld } from '../features/pilot/rockyWorld';
import { cloudWorld } from '../features/pilot/cloudWorld';
import { ringHint } from '../components/scene/ringShadow';
import { pullExplanation, type PullPair } from '../features/pilot/pullGuide';
import { orbitHint, type PointOrbit } from './orbitGuide';
import { isSkyTurn } from '../features/pilot/galileanSky';
import { discoveries, finishedDiscoveries, nextDiscovery, discoveryBrief } from './discovery';
import { isFlightControl, type FlightControl } from '../features/pilot/flightControls';
import { isAlignment, isOrbitPace, type OrbitPace, type AlignmentRequest } from '../features/pilot/alignment';
import { isLensRequest, type LensRequest } from '../features/pilot/optics';
import {astronomyNews} from './news';
import { newsTool } from './newsTopic';
import { isFlyover, isExpedition, type Expedition } from '../features/pilot/expedition';
import type { NavigationState } from '../types/celestialBody';
import type { ViewMode } from '../astronomy/types';
import type { QualityPreference } from '../performance/qualityPolicy';
import { textureManifest } from '../data/textureManifest';
import { tidesVoiceContext, TIDES_OVERLAY_STATE } from '../lessons/tides/model';
import { aphelionAu, COMPOSITION_NOTES, getRubinAsteroidById, RUBIN_KIND_LABELS, rubinAsteroids } from '../data/rubinAsteroids';

export interface SceneVoiceState {
  portraitChapter?: () => number | undefined;
  journey?: import('../journey/useJourney').Journey;
  expedition?: string;
  eclipseBrief?: string;
  flightWorld?: string;
  draft?: import('../features/journal/riseDraft').RiseDraft;
  composeRise?: (draft: import('../features/journal/riseDraft').RiseDraft) => void;
  startEuropaRise?: () => void;
  startPlanetFlight?: (world: import('../features/pilot/rockyWorld').FlightPlanet | 'olympus') => string;
  localGallery?: () => import('./suggestions').LocalGallery | undefined;
  choosePreview?: (message: string) => string | undefined;
  pointOrbit?: PointOrbit;
  canRestoreLaunch?: boolean;
  skyAction?: (message: string) => string | undefined;
  sceneReading?: (question: string, sight?: import('./sightline').Sightline) => string | undefined;
  ioReading?: import('../features/pilot/ioHeat').IoSite;
  activeScene?: Expedition;
  discovery?: Expedition;
  locateHeat?: (message:string)=>string|undefined;
  surfaceParent?: string;
  transit?: boolean;
  atlas?: string;
  canExplore?: boolean;
  quasiMoon?: 'earth' | 'sun' | null;
  nav: NavigationState;
  mode: ViewMode;
  tides: boolean;
  constellations: boolean;
  belts?: boolean;
  quality: QualityPreference;
  missionActive: boolean;
  detailsVisible: boolean;
  /** Rubin Observatory finds layer (Orrery only). */
  rubin: { visible: boolean; selectedId: string | null };
}
export interface SceneToolHandlers {
  onWorldScenes?: () => string;
  onEarthSite?: () => boolean;
  onEarthView?: (side: 'night' | 'day') => void;
  onTitanSpectrum?: (band: 'infrared' | 'haze') => void;
  onNews?:(topic?:string, period?:import('./newsTopic').PublicationWindow, headlines?:boolean)=>Promise<string>;
  onNewsTurn?:(message:string)=>string|undefined;
  onCloseNews?: (stepBack?: boolean) => void;
  onFlightAction?: (action:'jupiter-horizon'|'orbit'|'return-site'|FlightControl|OrbitPace|AlignmentRequest|LensRequest|'transit-above'|'transit-ice'|import('../features/pilot/galileanSky').SkyTurn | 'look-parent'|'return-dragonfly'|'inspect-dragonfly'|'shore'|'touchdown'|'fly'|'hover'|'pause'|'play'|'circular'|'eccentric')=>string;
  onExpedition?: (id:Expedition|'orbit', pair?: PullPair)=>void;
  onOpenQuasiMoon: (view: 'earth' | 'sun') => void;
  onSetRubin: (enabled: boolean) => void;
  onFocusRubin: (id: string, view: 'follow' | 'orbit') => void;
  onSetTides: (enabled: boolean) => void;
  onSetConstellations: (enabled: boolean) => void;
  onSetQuality: (preference: QualityPreference) => void;
}

/** Read current state at invocation, never the state when the session started. */
export function createSceneTools(read: () => SceneVoiceState, handlers: () => SceneToolHandlers) {
  return {
    get_astronomy_news: newsTool((...filters) => (handlers().onNews ?? astronomyNews)(...filters)),
    explore_scene: ({scene}:{scene?:unknown}, pair?: PullPair)=>{
      if (scene === 'nearby') {
        const state = read();
        if (state.canExplore && (state.expedition || state.nav.level === 'system' || state.nav.level === 'planet' || state.nav.level === 'moon')) {
          const open = handlers().onWorldScenes;
          if (open) return open();
        }
        return 'Focus a planet or moon in Explore or Orrery first.';
      }
      if (scene === 'earth-site') {
        return handlers().onEarthSite?.()
          ? 'Opening Sky from the marked point on Earth. Wait for the local horizon update.'
          : 'Ask the visitor to tap a place on the focused Earth first.';
      }
      if (scene === 'earth-night' || scene === 'earth-day') {
        const state = read();
        const show = handlers().onEarthView;
        if (!show || !state.canExplore || state.mode === 'sky' || state.missionActive)
          return 'Return to Explore or Orrery first to see Earth from orbit.';
        const side = scene === 'earth-night' ? 'night' : 'day';
        show(side);
        return 'Turning toward Earth’s ' + side + ' side. The clock is unchanged. ' +
          'City lights use NASA’s 2016 Black Marble composite when available. Do not assume a particular continent or city is visible.';
      }
      if (scene === 'titan-infrared' || scene === 'titan-haze') {
        const state = read();
        const show = handlers().onTitanSpectrum;
        if (!show || !state.canExplore || state.mode === 'sky' || state.missionActive)
          return 'Return to Explore or Orrery first to see Titan’s wavelengths.';
        const band = scene === 'titan-infrared' ? 'infrared' : 'haze';
        show(band);
        return 'Moving to Titan’s ' + band + ' view. Wait for the Titan view confirmation before describing the image.';
      }
      if(scene==='jupiter-horizon' || scene==='return-site' || (scene==='orbit' && read().expedition))
        return handlers().onFlightAction?.(scene) ?? 'Open an immersive scene first.';
      if(isSkyTurn(scene)||isOrbitPace(scene)||isFlightControl(scene)||isAlignment(scene)||isLensRequest(scene)||scene==='transit-above'||scene==='transit-ice'||scene==='look-parent'||scene==='shore'||scene==='return-dragonfly'||scene==='inspect-dragonfly'||scene==='touchdown'||scene==='circular'||scene==='eccentric'||scene==='fly'||scene==='hover'||scene==='pause'||scene==='play')return handlers().onFlightAction?.(scene)??'Open an immersive scene first.';
      const open=handlers().onExpedition;
      if(!read().canExplore||!open)return 'Finish the current experience and return to Explore or Orrery first.';
      if(scene==='discover' || scene==='unseen'){
        const {nav, discovery, activeScene}=read();
        const world=nav.level==='moon'?nav.moonId:nav.level==='planet'?nav.planetId:undefined;
        const start=discovery ?? nextDiscovery('screen', activeScene, world);
        const next=scene==='unseen' ? discoveries.fresh('screen',start,activeScene) : start;
        if (!next) return finishedDiscoveries;
        open(next);
        return 'Preparing '+next+'. '+discoveryBrief(next);
      }
      if(scene==='orbit'){
        const state=read();
        if(!['planet','moon'].includes(state.nav.level))return 'Select a planet or moon outside immersive flight first.';
        open('orbit');
        return 'Opening the selected world in an illustrated orbit view. Wait for the scene confirmation.';
      }
      if(!isExpedition(scene))return 'Choose titan, kraken, europa, io-plains, ganymede-grooves, callisto-basin, europa-eclipse, io-transit, io-flex, europa-flex, ganymede-flex, io-heat, eclipse or resonance.';
      if (scene === 'resonance' && pair) {
        open(scene, pair);
        return 'Opening the illustrated 4:2:1 resonance. Wait for confirmation. ' + pullExplanation(pair);
      }
      open(scene);
      if(isFlyover(scene))return 'Opening an illustrated surface view. Wait for the camera and flight status. '+discoveryBrief(scene);
      if(scene==='europa-eclipse')return 'Opening a staged eclipse from Europa. Watch the sunlight on the ice as Io crosses the Sun.';
      if(scene==='io-transit')return 'Opening a staged Io transit from Europa. Wait for the local disk geometry.';
      if(scene==='europa-flex'||scene==='ganymede-flex')return 'Opening the illustrated tides on ' + (scene==='europa-flex'?'Europa':'Ganymede') + '. Wait for confirmation.';
      if(scene==='tide-lineup')return 'Opening three simultaneous tidal portraits. Wait for confirmation.';
      if(scene==='io-flex')return 'Opening a close-up of Io with exaggerated tidal deformation. Wait for confirmation.';
      if(scene==='io-heat')return 'Opening Io in the resonance model with historical Juno infrared detections. Wait for confirmation.';
      if(scene==='europa')return 'Opening an illustrated view from Europa’s ice toward Jupiter.';
      if(scene==='eclipse')return 'Preparing the 14 March 2025 eclipse from Tycho. Wait for lunar surface confirmation.';
      if(scene==='kraken')return 'Opening an illustrative wave scene at Kraken Mare. Wave heights and coastlines are imagined.';
      return scene==='titan'?'Opening a local artist’s impression of Titan. The haze hides Saturn. Invite the visitor to tap empty space and fly.':'Opening the 4:2:1 resonance illustration. Watch for golden links. Orbits and deformation are exaggerated.';
    },
    show_earth_companion: ({ view }: { view?: unknown }) => {
      const state = read();
      if (state.missionActive) return 'Close the mission replay before opening Earth\'s companion illustration.';
      const framing = view === 'solar-system' || view === 'sun' ? 'sun' : 'earth';
      if (state.quasiMoon === framing && state.nav.level === 'system') {
        return `Kamoʻoalewa is already open in the ${framing === 'earth' ? 'Follow companion' : 'Solar system'} view.`;
      }
      handlers().onOpenQuasiMoon(framing);
      return `Opened Kamoʻoalewa in the ${framing === 'earth' ? 'Follow companion' : 'Solar system'} view. The canonical link is /companions/kamo-oalewa.`;
    },
    set_earth_tides: ({ enabled }: { enabled?: unknown }) => {
      if (typeof enabled !== 'boolean') return 'Please provide enabled as true or false.';
      const state = read();
      if (enabled && state.mode === 'sky') return 'Earth tides are unavailable in Sky. Ask to switch to Explore or Orrery first.';
      if (enabled && state.missionActive) return 'Close the mission replay before turning on Earth tides.';
      if (state.tides === enabled) return `Earth tides are already ${enabled ? 'on' : 'off'}.`;
      handlers().onSetTides(enabled);
      return enabled ? 'Showing Earth with the combined Moon-and-Sun water envelope. Water shape is exaggerated; this is not a coastal tide forecast.' : 'Earth tides turned off.';
    },
    set_constellation_lines: ({ enabled }: { enabled?: unknown }) => {
      if (typeof enabled !== 'boolean') return 'Please provide enabled as true or false.';
      const state = read();
      if (state.mode === 'artistic') return 'Constellation lines are available in Orrery and Sky. Ask to switch modes first.';
      if (state.constellations !== enabled) handlers().onSetConstellations(enabled);
      return `Western constellation guide lines ${enabled ? 'on' : 'off'}. These are imagined patterns, not physical connections.`;
    },
    show_rubin_finds: ({ enabled }: { enabled?: unknown }) => {
      if (typeof enabled !== 'boolean') return 'Please provide enabled as true or false.';
      const state = read();
      if (state.mode !== 'orrery') return 'Rubin Observatory finds live in Orrery. Switch to Orrery first with switch_view_mode, then try again.';
      if (state.rubin.visible !== enabled) handlers().onSetRubin(enabled);
      return enabled
        ? `Showing ${rubinAsteroids.length} Rubin Observatory finds as small dots on their real orbits. Invite the child to pick one, or use focus_rubin_find.`
        : 'Rubin Observatory finds hidden.';
    },
    focus_rubin_find: ({ name, view }: { name?: unknown; view?: unknown }) => {
      const state = read();
      if (state.mode !== 'orrery') return 'Rubin Observatory finds live in Orrery. Switch to Orrery first with switch_view_mode, then try again.';
      if (state.missionActive) return 'Close the mission replay before visiting a Rubin find.';
      const match = findRubinAsteroid(String(name ?? ''));
      if (!match) return `No Rubin find matches "${String(name ?? '')}". Options: ${rubinAsteroids.map(a => `${a.name} (${a.headline})`).join('; ')}.`;
      const framing = view === 'orbit' ? 'orbit' : 'follow';
      handlers().onFocusRubin(match.id, framing);
      return `${framing === 'orbit' ? 'Showing the whole orbit of' : 'Flying to'} ${match.name}, "${match.headline}". ${match.rubinDiscovered ? 'Discovered by Rubin.' : 'Seen by Rubin; discovered earlier by others.'} ${match.blurb} Size: ${match.sizeText} The rock shape is an artist's guess.`;
    },
    set_display_quality: ({ preference }: { preference?: unknown }) => {
      if (preference !== 'auto' && preference !== 'smooth' && preference !== 'detailed') return 'Choose auto, smooth, or detailed.';
      if (read().quality !== preference) handlers().onSetQuality(preference);
      return `Display preference set to ${preference}. ${preference === 'detailed' ? 'Sharper available textures may use more power; missing terrain is not reconstructed.' : preference === 'smooth' ? 'Less detail can help motion; frame rate is not guaranteed.' : 'The app adjusts detail for the device.'}`;
    },
  };
}

export function buildSceneContext(state: SceneVoiceState): string {
  if (state.quasiMoon) return `[CURRENT SCENE FEATURES] Kamoʻoalewa is highlighted in the ordinary Orrery alongside the Sun and all the planets, with a gold solar orbit and an enlarged marker. All bodies share a dated replay that starts 8 Nov 2026 and keeps moving forward until paused. The asteroid uses saved daily JPL states through 8 Nov 2027, then a continuous two-body orbit approximation; the planets use the Orrery ephemeris. Distances are compressed and body sizes exaggerated. ${state.nav.level === 'system' ? `Camera: ${state.quasiMoon === 'earth' ? 'following the companion, still in the solar system' : 'whole solar system'}. The compact replay card has Solar system, Follow companion, pause, date picker and close controls.` : 'The visitor is exploring another body with the normal navigation. The companion remains in the scene; return to the solar-system overview to see its replay card.'} There is no isolated Earth-centered rotating-frame diagram. It is a solar-orbiting asteroid, not an Earth-captured moon or a visible second Moon. Mean diameter estimated at 18 ± 2 metres; discovered 27 Apr 2016. The replay drives the shared date; voice set_time/set_time_speed do not control it. show_earth_companion can open or reframe the illustration, but pause and date remain manual controls. Canonical link: /companions/kamo-oalewa. Normal planet navigation remains available.`;
  const lines = ['[CURRENT SCENE FEATURES]', `View: ${state.mode === 'artistic' ? 'Explore' : state.mode === 'orrery' ? 'Orrery' : 'Sky'}. Display preference: ${state.quality}.`];
  if (state.composeRise && typeof VideoEncoder !== 'undefined') lines.push('For a video request, offer “Create a 30-second video rising from Europa”. The visitor reviews the shot and starts rendering manually.');
  if (state.startEuropaRise) lines.push('Offer “Rise from Europa” for an illustrated flight from the ice to Jupiter’s 4:2:1 resonance. Wait for a request.');
  if (state.startPlanetFlight) lines.push('On a direct visitor request the app can fly over Mercury, Venus or Mars, or through the clouds of Jupiter, Saturn, Uranus or Neptune. Offer “Fly over Olympus Mons”, “Fly through Valles Marineris” or “Fly through Neptune’s clouds”. Wait for the flight context. These are illustrated views.');
  if (state.pointOrbit) lines.push(orbitHint);
  if (state.nav.level==='planet' && state.nav.planetId==='mars') lines.push(sunsetHint);
  if (state.pointOrbit && state.nav.level==='planet' && state.nav.planetId==='saturn') lines.push(edgeHint,hexagonHint);
  if (state.pointOrbit && state.nav.level==='planet' && ['saturn','uranus'].includes(state.nav.planetId)) lines.push(ringHint);
  lines.push('Earth’s Kamoʻoalewa companion illustration is available through show_earth_companion (default Follow companion framing) and at /companions/kamo-oalewa. It is separate from the 2025 PN7 quasi-moon find.');
  lines.push(state.detailsVisible ? (state.nav.level === 'system' ? 'Select a world to view its facts.' : 'Detail panels are visible.') : 'Detail panels and Sun peeling controls are hidden. Do not claim property cards or peelable layers are visible.');
  if (state.mode === 'artistic') lines.push('Explore uses illustrative motion and a star-rich artistic Milky Way panorama. It is not a dated sky chart. Constellation lines are unavailable here.');
  else lines.push(`The display-enhanced NASA/Gaia Milky Way background and catalog stars share the celestial frame. Brightness is enhanced, not a naked-eye visibility forecast. Western constellation guide lines are ${state.constellations ? 'on' : 'off'}; they are imagined patterns, not physical connections. The sky maps and telescope archive are separate from this background. There is no aurora control.`);
  if (state.mode !== 'sky' && !state.missionActive && (state.nav.level === 'planet' || state.nav.level === 'moon')) lines.push('Focused view spreads heliocentric positions and orbit paths apart to keep the local moon system readable. Body sizes and local moon offsets stay unchanged. Distances and sizes are illustrative, not one physical scale; do not infer collisions or forces from screen spacing.');
  if (state.canExplore && state.nav.level === 'system' && !state.expedition && !state.atlas)
    lines.push('Offer one next step. “Show me the scenes” opens the compass gallery. For a deep-sky question, offer “Find the Orion Nebula” or “Find Fornax A” for a sky map. Wait for confirmation before describing telescope imagery.');
  if (state.canExplore && !state.expedition && state.nav.level==='planet' && state.nav.planetId==='earth')
    lines.push('Tap a spot on Earth to mark it, then say “show me the sky from there” or choose Sky here. Local sky uses the chosen observer and simulation clock. Tonight picks a highlight for the real date at the pin or chosen site. Greenwich is the default.');
  if (state.canExplore && !state.expedition && state.nav.level==='planet' && rockyWorld(state.nav.planetId))
    lines.push(state.nav.planetId === 'mars'
      ? 'Offer “fly through Valles Marineris” for a southward flight along the wall of Melas Chasma or “fly over Olympus Mons” to climb the summit rim. Wait for an explicit request.'
      : 'Offer “fly over the terrain” for an illustrated flight. Wait for an explicit request.');
  if (state.canExplore && !state.expedition && state.nav.level==='planet' && cloudWorld(state.nav.planetId))
    lines.push('Offer “fly through the clouds” for a close atmospheric flight. It is an artist’s impression. Wait for an explicit request.');
  if(state.canExplore && (state.nav.level==='planet'||state.nav.level==='moon'))lines.push('Tap the focused globe again or say “show me nearby scenes” for choices. Tap empty space or move the mouse to reveal controls. Select the world name beside the info icon for facts, the chevron to go back, the compass for local scenes, and the clock in Orrery for time. For the selected world offer “explore this orbit”. It opens the illustrated orbit view. A tap focuses a body and landing is a separate choice.');
  if ((state.nav.level === 'planet' || state.nav.level === 'moon') && state.nav.planetId === 'jupiter')
    lines.push('Detailed views use Hubble’s June 2019 cloud map with illustrated poles when available. Fine wisps at high magnification are artistic detail. The fallback is illustrated. The weather and Great Red Spot longitude do not follow the date.');
  if (state.canExplore && !state.expedition && (state.nav.level === 'planet' || state.nav.level === 'moon') && state.nav.planetId === 'jupiter')
    lines.push('For a question about the moons, offer “show me how Jupiter’s moons influence one another”. The illustration compares Io, Europa and Ganymede. Wait for the scene before describing the arrows. Its exaggerated tides are separate from the Earth water layer.');
  if (state.canExplore && !state.expedition && state.nav.level === 'moon' && state.nav.moonId === 'titan')
    lines.push('For a landing request offer “land on Titan” for illustrated dunes and a parked Dragonfly model. Wait for touchdown before suggesting “inspect Dragonfly”. The real landing region can be seen with “show me the Dragonfly landing map”.');
  if (state.canExplore && !state.expedition && state.nav.level === 'planet' && state.nav.planetId === 'jupiter')
    lines.push('Offer “where is the Great Red Spot?” to follow it on this globe or “show me the original Hubble map” to inspect the source.');
  if (state.canExplore && !state.expedition && ((state.nav.level === 'planet' && state.nav.planetId === 'saturn') ||
      (state.nav.level === 'moon' && state.nav.moonId === 'titan')))
    lines.push('Offer “follow the coastline of Kraken Mare” to fly above Titan’s seas using Cassini radar for the broad shoreline. The route, light and terrain are illustrated. The separate low flight over methane waves has invented geography.');
  const beltsVisible = state.belts && state.mode !== 'sky' && state.nav.level !== 'sun' && state.nav.level !== 'mission' && !state.missionActive;
  lines.push(beltsVisible ? 'Asteroid and Kuiper belts are shown with enlarged illustrative markers. These are sparse, thick populations left over from planet formation, not dense Saturn-like rings or individually catalogued positions. The asteroid belt lies between Mars and Jupiter; the Kuiper Belt lies beyond Neptune. The menu has a show/hide belts toggle; no voice tool controls it yet.' : 'The illustrative asteroid and Kuiper belt layer is hidden in this view. A show/hide belts toggle is available in the Explore and Orrery menu.');
  if (state.nav.level === 'moon' && state.mode !== 'sky') {
    if (state.mode === 'artistic' && state.nav.moonId === 'ganymede' && !state.expedition) lines.push(auroraBrief);
    const asset = textureManifest.find(asset => asset.bodyId === (state.nav.level === 'moon' ? state.nav.moonId : '') && asset.kind === 'diffuse');
    lines.push(asset ? `Surface map: ${asset.coverage ?? 'A bundled surface map is available; do not assume complete observed coverage or exact current lighting.'} ${asset.illustration ? 'This surface is invented, not observed; never describe its craters or features as real.' : asset.provenance.status === 'verified' ? `Credit: ${asset.provenance.credit}.` : 'Individual source attribution remains under review.'} Texture loading or quality can limit visible detail.` : 'This moon has no mapped texture in the asset inventory; the rendered surface is an illustration. Do not describe visible photographic detail.');
  }
  lines.push(state.tides ? tidesVoiceContext(TIDES_OVERLAY_STATE) : 'Earth tides overlay is off. set_earth_tides can focus Earth and switch on the combined Sun-and-Moon water layer in Explore or Orrery outside mission replay. Only on/off is available; no arrows, source selector, phase presets, pause, or recording control.');
  lines.push('The tides illustration does not simulate tidal friction, Earth slowing down, or the Moon receding. Explain those separately if asked; never claim they are visible here.');
  if (state.mode === 'orrery') lines.push(...rubinContext(state.rubin));
  if (state.missionActive) lines.push('A mission replay is active. It is an illustrative trajectory, not live spacecraft telemetry.');
  return lines.join('\n');
}

/** Match a spoken name, designation, nickname or headline ("the speedy spinner", "atlas", "quasi moon"). */
export function findRubinAsteroid(query: string) {
  const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const q = normalize(query);
  if (!q) return undefined;
  const compact = q.replace(/ /g, '');
  const exact = rubinAsteroids.find(a => [a.name, a.designation].some(n => normalize(n).replace(/ /g, '').includes(compact)));
  if (exact) return exact;
  const words = q.split(' ').filter(w => w.length >= 3 && !['the', 'and', 'one', 'that'].includes(w));
  let best: (typeof rubinAsteroids)[number] | undefined;
  let bestScore = 0;
  for (const a of rubinAsteroids) {
    const text = normalize(`${a.name} ${a.headline} ${RUBIN_KIND_LABELS[a.kind]}`);
    const score = words.reduce((sum, w) => sum + (text.includes(w) ? 1 : 0), 0);
    if (score > bestScore) { best = a; bestScore = score; }
  }
  return best;
}

function rubinContext({ visible, selectedId }: SceneVoiceState['rubin']): string[] {
  if (!visible) return ['Rubin Observatory finds layer is off. show_rubin_finds can turn it on (Orrery only) to show hand-picked asteroids, comets, and distant worlds the Vera C. Rubin Observatory discovered or photographed; focus_rubin_find flies to one by name or nickname.'];
  const lines = [`Rubin Observatory finds layer is on: ${rubinAsteroids.length} hand-picked objects shown as small colored dots, each moving on its real orbit (two-body approximation from JPL elements). Picking one draws its orbit and shows a short card. "Discovered by Rubin" means MPC credits Rubin with the discovery; "Seen by Rubin" means Rubin photographed an object found earlier. Rubin found over 11,000 new asteroids in about six weeks of 2025 testing. Its public data currently runs through mid-July 2026, so this is not a live feed.`];
  const selected = selectedId ? getRubinAsteroidById(selectedId) : undefined;
  if (selected) {
    lines.push(`Selected: ${selected.name} (${RUBIN_KIND_LABELS[selected.kind]}), "${selected.headline}". ${selected.rubinDiscovered ? 'Discovered by Rubin.' : 'Seen by Rubin, discovered earlier by others.'} Card text: ${selected.blurb}Size: ${selected.sizeText} Likely make-up: ${selected.compositionNote ?? COMPOSITION_NOTES[selected.composition]} The 3D rock is procedural art: shape invented, colors guessed from its orbit family, drawn far larger than true scale.`);
    if (selected.orbitEstimated) lines.push('This orbit comes from only a short stretch of observations and may change as astronomers learn more.');
    if (aphelionAu(selected) > 50) lines.push('The orrery squeezes distance logarithmically, so this far-out path looks much smaller than it really is.');
  }
  return lines;
}

export function parseTimeRate(value: unknown): number | null {
  const speeds: Record<string, number> = {
    paused: 0, pause: 0, stop: 0, 'real-time': 1, '1x': 1, normal: 1, realtime: 1,
    '1 minute': 60, '10 minutes': 600, '10 min': 600,
    '1 hour': 3600, '1 hr': 3600, '1 day': 86400, '1 month': 2592000,
  };
  const text = String(value ?? '').trim().toLowerCase();
  if (!text) return null;
  const rate = Object.hasOwn(speeds, text) ? speeds[text] : Number(text);
  return Number.isFinite(rate) && Math.abs(rate) <= 2592000 ? rate : null;
}
