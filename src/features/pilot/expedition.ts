import { plumeGuide } from './ioEruption';
import { galileoContext } from './galileoTerrain';
import { MoonShadow, shadowHint, stagedHint } from './moonShadow';
import { goldGuide, studyHint } from './auroraStudy';
import { auroraBrief } from '../../data/ganymedeAurora';
import { flightCue } from '../dragonfly/scoutGuide';
import { eclipseSite, lunarArt, tychoRelief } from './lunarGuide';
import { portraitHint } from './portraitGuide';
import { rockyWorld, rocks, terrainSource } from './rockyWorld';
import { cloudWorld, weather } from './cloudWorld';
import { rainBrief } from './titanRain';
import { mistBrief } from './titanMist';
import { partBrief } from '../dragonfly/parts';
import { ganymedeMapNote } from '../../data/textureManifest';
import { galilean, skyNames } from './galileanSky';
import { photographic } from './kraken';
import { pullBrief } from './moonReading';
import {mission} from '../dragonfly/mission';
import { portraitBrief, ioHeatBrief,siteBrief } from './ioHeat';
import { pathToNav } from '../../utils/routes';
import { tideGuide } from './tideSource';
import { pullExplanation } from './pullGuide';
import { forcingBrief } from './ioForcing';
import { ioInteriorBrief, ioInteriorHint } from './ioInterior';
import { tideMusic, tideHint } from './tideSound';
import { callistoBrief } from './callistoLap';
import { resonant, sweepBrief } from './resonance';
import { alignmentBrief, pausedGeometry } from './alignment';
import { glintHint, titanReadingBrief } from './titanReading';
import { coastContext } from './coastalGuide';
import { returnSite, type Place, type Pilot } from './model';
import type { Visit } from '../visit/model';

export const flyoverIds = ['io-plains', 'ganymede-grooves', 'callisto-basin'] as const;
export type Flyover = (typeof flyoverIds)[number];
export const flyoverWorld = {
  'io-plains': 'io',
  'ganymede-grooves': 'ganymede',
  'callisto-basin': 'callisto',
} as const satisfies Record<Flyover, string>;
export function isFlyover(scene: string): scene is Flyover {
  return Object.hasOwn(flyoverWorld, scene);
}
export const flexScenes = { io: 'io-flex', europa: 'europa-flex', ganymede: 'ganymede-flex' } as const;
export function flexTarget(scene: string) {
  if (scene === 'io-flex') return 'io';
  if (scene === 'europa-flex') return 'europa';
  if (scene === 'ganymede-flex') return 'ganymede';
}
export const expeditions = [...flyoverIds, ...Object.values(flexScenes), 'tide-lineup', 'titan', 'kraken', 'resonance', 'io-heat', 'eclipse', 'europa', 'io-transit', 'europa-eclipse'] as const;
export type Expedition = (typeof expeditions)[number];
export function isExpedition(value: unknown): value is Expedition {
  return expeditions.some((id) => id === value);
}
export function orbitAt(path: string): Place | undefined {
  const nav = pathToNav(path);
  if (nav.level === 'planet') return { level: 'orbit', planet: nav.planetId };
  if (nav.level === 'moon') return { level: 'orbit', planet: nav.planetId, moon: nav.moonId };
}
export type FlightSettings = Visit & { pilot: Pilot; eclipseStatus?: string; skyDate?: string };
export type EclipseWindow = { start: number; end: number };
export type Host = {
  skyWindow?: EclipseWindow;
  start: Expedition | 'link' | 'orbit';
  publish: (settings: FlightSettings) => void;
  exit: () => void;
  openFlight: (scene: Expedition, stop?: import('./alignment').NamedStop, site?: import('./ioHeat').IoSite, pair?: import('./pullGuide').PullPair) => void;
  news: (topic?: string, period?: import('../../voice/newsTopic').PublicationWindow, headlines?: boolean) => void;
  cryobot?: () => void;
  mapOpen?:boolean;
  dragonfly?:(view:import('../dragonfly/mission').MapView)=>void;
  followNews?: (message: string) => string | undefined;
  stella?: () => void;
  talking: boolean;
  micNotice?: string;
  dismissNotice: () => void;
};
// Signed plane distance avoids guessing visibility from longitude. Both
// quantities are in the illustrated scene's units, including enlarged disks.
export function horizonBand(height: number, radius: number) {
  if (height < -radius) return 'entirely below';
  if (height > radius) return 'entirely above';
  return 'crossing';
}

export function describeFlight({ pilot, paused, eclipseStatus, skyDate }: FlightSettings) {
  if (pilot.preparingCoast) return 'Preparing Kraken Mare. The previous scene remains visible. Back cancels the request. Wait for arrival before describing the shore.';
  if (pilot.photoBrief) return pilot.photoBrief;
  const { place, aim } = pilot;
  const name = place.moon ?? place.planet;
  if(pilot.rise) return 'Illustrated ascent from Europa to the 4:2:1 resonance model. '+(paused?'Paused. ':'In motion. ')+
    'Jupiter stays in view. The camera leaves the ice, clears Europa and reveals Io, Europa and Ganymede on gold, blue and violet tracks. The terrain is imagined. Size, orbital shapes and timing are enhanced. Offer pause or resume. Do not claim any specific alignment.';

  if (place.feature === 'tide-lineup' && pilot.alignmentClock)
    return '[Tidal comparison] Portraits are equal in size by default. Order across or down: Io, Europa, Ganymede. Fixed light and orientation. Shapes are exaggerated independently, so compare timing only. ' +
      (pilot.tideSound ? tideMusic : tideHint) + ' ' +
      (pilot.cinema ? 'Guides hidden. ' : 'Dashes mark equal-volume spheres. Gold, blue and violet dots show orbital longitude around Jupiter. ') +
      (pilot.circular ? 'Circular comparison. Shapes stay steady as the dots orbit.' : 'Oval orbits. In one violet lap Io stretches four times, Europa twice, Ganymede once. The moons help maintain eccentricity and Jupiter drives the flexing.') +
      ' ' + (pilot.cinema ? '' : portraitHint + ' ') + portraitBrief(!!pilot.portraitHeat) + ' ' +
      (pilot.alignmentClock.counting
        ? ' ' + (paused && !pilot.alignmentClock.held ? 'Count paused. ' : pilot.alignmentClock.snapshot()) + ' Offer “how many laps so far?” or “replay this lap”. Drag within the counted lap to rewind. '
        : ' Offer “play one lap” to stop after one Ganymede orbit. ') +
      (pilot.cinema ? '' : 'Below each moon, bright rims track time through an orbit. Solid dots count whole orbits. ') +
      ' Offer “Which moons are stretching right now?” Drag sideways through time, tap a moon to follow it, or say “show me orbital resonance”. ' +
      (paused ? 'Paused. ' : 'Playing. ') + pilot.alignmentClock.paceBrief() + ' ' + pullBrief;
  if (pilot.shadowView) return '[Lunar eclipse] ' + (pilot.shadowView.perspective==='earth'
    ? 'Moon from the center of Earth, north up. Copper light is illustrative. '
    : 'Earth and Moon from space. Amber rim is the umbra, blue rim is the outer edge of partial shade. Axial distance compressed. Drag to rotate. ') +
    (skyDate ?? '14 March 2025') + ' ' + (eclipseStatus ?? '') + ' Offer “show Earth’s shadow”, “show the Moon from Earth” or “back to Tycho”. Time is shared.';
  if (aim.dated || aim.sunrise)
    return (
      '[Lunar surface] Tycho crater. ' + tychoRelief + ' Lighting is simulated. ' +
      (aim.eclipse
        ? (skyDate ?? '14 March 2025') + ' lunar eclipse replay. Earth crosses the Sun. Offer “show Earth’s shadow” for the view from space. The atmospheric glow is illustrative. City lights, when visible, use enhanced NASA Black Marble 2016 imagery. ' +
          eclipseSite(aim.eclipse) + ', ' + aim.eclipse + ' lens. ' +
          'Telephoto moves to the peak slope to frame the ridge. Other lenses use the floor. ' +
          (eclipseStatus ? ' ' + eclipseStatus + '.' : '') +
          (skyDate ? ' Same clock as the Earth view. Offer “back to Earth” to watch the Moon from the original site.'
            : ' The visitor can tap the link icon beside the lenses to share a paused view of this moment.')
        : aim.sunrise
          ? 'Illustrative sunrise.'
          : 'Sky follows the selected time.') +
      ' Leave via go_back.'
    );
  let scene = place.level === 'system' ? 'Solar system' : place.level + ' at ' + name;
  if (place.level === 'orbit' && name === 'ganymede') scene += '. ' + ganymedeMapNote;
  if (place.level === 'orbit' && !pilot.resonance) {
    scene +=
      ' — Illustrated orbit with enlarged bodies and compressed distances. Selecting a moon focuses it. Landing is a separate action. Tap empty space for flight controls. The dated Orrery is separate.';
    if (!place.moon && cloudWorld(place.planet)) scene += ' Offer “land here” to descend to the cloud tops and “start flying” there.';
    if (!place.moon && place.planet === 'saturn') scene += ' Offer “show me the ring shadows” to hover over the winter clouds.';
    if (name === 'titan') scene += ' Offer “show me Kraken Mare” or “land on Titan”.';
    if (name === 'europa') scene += ' Offer “show me Jupiter from Europa”.';
    if (name === 'moon') scene += ' Offer “show me the eclipse from Tycho”.';
    if (name === 'io') scene += ' Offer “fly over Io” for an imagined lava field or “show me Io’s hot spots” for historical Juno measurements. These views do not correspond to the same site.';
    if (name === 'ganymede') scene += ' ' + auroraBrief + ' ' + (pilot.compareAurora ? goldGuide + ' Offer “hide the gold trace” to return.' : studyHint);
    if (name === 'ganymede' || name === 'callisto')
      scene += ' Offer “fly over ' + skyNames[name] + '” for an illustrated landscape.';
    if (place.planet === 'jupiter') scene += ' Offer “show me orbital resonance”.';
  }
  if (place.level === 'orbit' && (galilean(name) || name === 'moon'))
    scene += pilot.landingTarget
      ? ' A landing site is selected. Offer “land here” to descend to that point. Wait for an explicit request.'
      : ' Tap the globe to mark a site, then say “land here”.';
  if (place.level === 'orbit' || place.level === 'system')
    scene += ' The flight sky uses brightness-enhanced catalog stars and the NASA/Gaia Milky Way. Planet positions and sizes are illustrative. Distant planets shrink for clarity near a moon system.';
  if (pilot.markHorizon)
    scene += pilot.landingTarget ? ' Offer “Can I see Jupiter from there?” for the marked sky without travelling.'
      : ' Offer “find a spot with Jupiter on the horizon” to mark one without descending.';
  if (pilot.returnToMap)
    scene += ' Offer “back to the map” to restore the previous Titan image and zoom.';
  if (returnSite(pilot))
    scene += ' A gold ring marks the departure point when it faces you in close orbit. Tap the ring to return.';
  if (pilot.canReturnToSite)
    scene += ' The previous viewpoint is saved. Offer “take me back to my spot” to restore it.';
  if (galilean(name) && name !== 'europa' && place.level === 'surface') {
    if (place.ioOrigin) scene += ' Started at the coordinates of ' + place.ioOrigin.name + ' (' + place.ioOrigin.code + '). Juno measured infrared emission here. The visitor can move away from that position.';
    scene += galileoContext(name);
    const target = name === 'io' ? 'Europa' : 'Io';
    scene += ' — '+(aim.cruise?.moving?'Flying over ':'Looking out from ')+skyNames[name]+
      '. The local terrain and lighting are an artist’s impression. '+(name==='io'?'The lava and plume near the default plains launch are imagined. Look left of Jupiter at launch. Elsewhere the plume may be out of sight. The 72 km illustration uses enhanced color and 60× speed. Galileo measured roughly 75 km at Prometheus. '+plumeGuide(pilot.plumePaths)+' Offer “show me Galileo’s photo of the plume” to compare. For the cause, offer “show me Io flex” and wait for consent. Offer “show me Io’s hot spots” to compare with historical Juno measurements from orbit. ':'')+'Motion is accelerated. Offer “start flying”, “hover”, “which moons are above the horizon?”, “look at '+target+'” or “look back at Jupiter”. A turn stays at this site and releases the camera.';
  }
  if (name === 'europa' && place.level === 'surface')
    scene +=
      ' — ' +
      (aim.cruise?.moving ? 'flying over' : aim.cruise ? 'hovering above' : 'standing on') +
      ' Europa’s ice. Offer “rise from Europa” for a staged ascent to the three resonant moons. The reddish fractures and ridges are an artist’s impression. Motion is accelerated. Ask “Which moons are above the horizon?” or “Where is Io?” for a live reading. “Look at Io”, “look at Ganymede” and “look at Callisto” turn once from here without landing or locking on. Offer “start flying”, “hover” or “show me Jupiter’s tides”.';
  if (place.feature === 'io-transit') scene += ' Offer “show me both shadows” to replay until Io clears Jupiter or “pause at full transit” to replay until Io is entirely in front of Jupiter as seen from Europa. ';
  if (place.ioPass && place.level === 'orbit')
    scene +=
      ' Same staged Io passage with compressed distances. Io travels on the inner orbit. ' +
      (place.feature === 'io-transit'
        ? 'The view pulled back from Europa. ' +
          (pilot.cinema ? '' : 'The gold cone spans Jupiter’s disk from the observer on Europa. When the shadow centers hit Jupiter, blue traces the paths behind Io and Europa away from the Sun. The wider one belongs to Europa. ') +
          (place.trace ? 'The visitor tapped the shadow of ' + (place.trace === 'io' ? 'Io' : 'Europa') + ' on Jupiter. ' : '') +
          'Say “back to the ice” to return. From the original observer: ' +
          (pilot.ioCrossing ?? 'wait for geometry.')
        : '');
  if (place.level === 'sky' && rockyWorld(place.planet)) {
    const region = place.olympus ? 'Olympus Mons' : 'Melas Chasma';
    if (aim.melasLeg) scene += ' Route between two selected MOLA samples in ' + region + ' on Mars. The flight stops at the second point. Drag to steer away. Lighting and spin are staged. ';
    else if (place.mappedRoute) scene += ' The selected route in ' + region + ' is no longer guiding the flight. ';
    else if (place.melas) scene += ' The flight starts at the southern scarp of Melas Chasma in Valles Marineris, heading south. Morning light and spin are staged. The visitor can steer away. ';
    if(place.planet==='mars') scene += ' This is an illustrated sky with high cloud streaks. Fine dust scatters blue light near the Sun. Offer “look at the Sun” to pan without steering, or “show me Olympus Mons” or “open the canyon map” to choose a route.';
    scene += (aim.cruise?.moving ? ' Flying over ' : ' Hovering above ') + rocks[place.planet].name +
      '. ' + terrainSource(place.planet) + ' The ' + rocks[place.planet].detail +
      ' are artistic details. Do not identify these as specific mapped features. Light and sky are illustrated. Offer “start flying” or “hover”.';
  }
  if (place.moonrise) scene += place.level === 'sky'
    ? ' Staged moonrise with compressed spacing and enlarged moons. One rotation lasts eight minutes. Ask “Which moons are up?” or “Where is Io?” Select a moon to focus in orbit. Ask “How hard are Io and Europa pulling on each other?” or “Show the pull between Io and Europa” for a paused overhead comparison. Say “Back to the clouds” to return.'
    : ' This is an orbital detour from Jupiter’s cloud flight. Offer “back to the clouds” for a hover at the same site.';
  if (place.level === 'sky' && cloudWorld(place.planet)) {
    scene += ' — ' + (aim.cruise?.moving ? 'Flying' : 'Hovering') +
      ' in an illustrated atmosphere. No solid landing surface. ' + weather[place.planet].brief +
      (pilot.ringView ? ' Offer “Where are the rings?” for a bearing or “Look at the rings” to turn without steering.' : '') +
      (place.ringSky ? ' The view starts 30 degrees south facing the equator. Sun angle staged. Rings widened and brightened.' : '') +
      (place.ringShadow ? ' Staged northern winter with a fixed Sun angle. Look slightly down. On the starting heading, fly from the A ring shadow across a bright stripe to the B ring shadow. Offer “show me Cassini’s photo” to compare the observation. Sharing returns to the start.'
        : place.planet==='saturn' ? ' Offer “show me the ring shadows” for a staged view above the clouds.' : '') +
      (place.planet==='jupiter' ? (pilot.lightning ? ' Lightning illustration on. Offer “hide lightning”.' : ' Offer “show lightning” for an optional illustrated glow in the clouds.') : '') +
      ' Offer “start flying” or “hover”. Drag to steer, wheel or pinch to change height in flight. Winds, lighting and cloud formations are illustrative, not live weather. The visitor can enable imagined wind with the speaker under More, or ask to mute it.';
  } else if (place.planet === 'jupiter') scene += ' Detailed views use Hubble’s June 2019 clouds with illustrated poles when available. Fine wisps at high magnification are artistic detail. Offer “where is the Great Red Spot?” for a temporary marker in the orbit and moon views, or “show me the original Hubble map” for the source image. The historical map stays fixed. Added wisps near the storm can move with June 2019 Hubble wind data. Offer “show the winds around the Great Red Spot”. Moon shadows are simulated separately.';
  if (place.feature === 'europa-eclipse' && place.level === 'orbit')
    scene += ' Looking down on Europa during the staged eclipse. Enlarged moons and compressed distances. ' +
      (pilot.cinema ? '' : 'Gold marks the ice observer. The blue guide follows blocked sunlight behind Io during the crossing. ') +
      'Ask “What is blocking the Sun?” to check at the saved spot. Say “back to the ice” to return without resetting time.';
  if (place.feature === 'europa-eclipse' && place.level === 'surface')
    scene += ' Staged solar eclipse on Europa. Io moves between the Sun and the ice. Enlarged moons, compressed distances and time. No historical date. Offer “show me the eclipse from above” to follow the shadow, “What’s blocking the Sun?” to check the current shadow or “replay the Europa eclipse” to start over. Do not assume Io is still covering the Sun.';
  if (place.feature === 'io-transit' && place.level === 'surface')
    scene +=
      ' Staged Io transit from Europa, with compressed distances and enlarged disks. No date prediction. Io orbits closer to Jupiter and overtakes Europa. ' +
      (pilot.ioCrossing ?? 'Wait for the viewing geometry.') +
      ' Check both shadow centers before identifying a dark patch. In this model Europa casts the larger shadow. The camera can turn away. Tap either shadow or say “trace both shadows” to pull back at the current time. Offer “show this from above” or “replay the Io transit”.';
  if (name === 'moon' && place.level === 'surface')
    scene +=
      ' — ' +
      (aim.cruise?.moving ? 'flying over' : 'looking out over') +
      (place.feature === 'tycho' ? ' Tycho crater. ' + tychoRelief + ' Peak photographs retain their original shadows.' : ' illustrative lunar terrain. ' + lunarArt) +
      ' Earth is enlarged. Offer “start flying” or “hover”.';
  if (pilot.horizon && place.level === 'surface') {
    const parent = galilean(name) ? 'Jupiter' : 'Earth';
    scene +=
      ' The illustrated disk of ' +
      parent +
      ' is ' +
      pilot.horizon +
      ' the local horizontal plane. This is a geometric estimate. Terrain and camera direction affect visibility. ' +
      'Do not claim it is in frame. Synchronous rotation keeps the same side facing the parent in this model. ' +
      'Flying around the moon changes the local horizon.' +
      (galilean(name) ? ' Ask “What am I looking at?” to check the disk at the center of the view. After a match, offer “take me there” for orbital focus on the next request. Ask “What’s blocking the Sun?” to check for an eclipse at this site. Mutual shadows use enlarged disks and compressed distances.' : '') +
      (pilot.horizon === 'entirely below' ? '' : ' Offer “look at ' + parent + '” to turn in place.');
  }
  if (name === 'titan' && aim.mare)
    scene +=
      ' — Kraken Mare, Titan’s largest northern sea. Methane and ethane are liquid here. The coastline, low mist and wave amplitudes are an artist’s impression. Evidence for waves is indirect. Offer “inspect Dragonfly” to visit the separate dune site, then “back to my spot” to return here. Offer “show me Cassini radar” to see the real seas, “show me Cassini’s glint” for near infrared, or “look at the reflection” to turn toward the simulated glint without steering. ' +
      (aim.cruise?.moving ? 'Flying. ' : 'Hovering. ') +
      (photographic ? 'More shows four coastal previews. Hold or hover to preview, tap to jump or ask “show me the narrows”. Headland, basin and islands also work. These are invented landmarks along a repeating 4.096 km route. ' : '') +
      coastContext(aim)+rainBrief(pilot.shower?.enabled);
  else if(pilot.drive?.flight)scene+=' Watching the NASA printable model over imagined Titan dunes. This scene does not show mission footage.';
  else if (name === 'titan' && place.level === 'surface')
    scene +=
      ' — ' +
      (aim.homeward
        ? aim.homeward.toSite ? 'flying to a visitor-selected landing spot' : 'returning to Dragonfly for touchdown'
        : aim.descent
        ? 'descending to land'
        : aim.cruise?.moving
          ? 'flying'
          : aim.cruise && !aim.grounded
            ? 'hovering'
            : 'landed') +
      ' over an artist’s impression of organic dunes under dense amber haze. The stones recall Huygens. Offer “Show me the Huygens photo” for the real surface at a different site. A parked model of Dragonfly near the starting point is adapted from NASA’s printable model. Colors and placement are illustrative. Fly clear before landing. This is not a surveyed site or Dragonfly footage. Dragonfly will investigate prebiotic chemistry. The haze obscures Saturn. Drag to steer, F to fly or hover, wheel controls clearance in flight. Land here or L sets down at the current position.';
  if (name === 'titan' && place.level === 'surface' && !aim.dragonfly)
    scene += ' ' + titanReadingBrief + (aim.mare ? mistBrief+glintHint+' Offer “How far to shore?”' : ' Offer “Where is Dragonfly?”');
  if (galilean(name) && place.level === 'surface') {
    if (aim.hop) scene += ' Flying to a selected site. Drag or say “hover” to stop.';
    else if (pilot.moonMarker)
      scene += ' Terrain marked. Offer “Can I see Jupiter from there?” or “Which moons are visible from there?” before “fly there”. Bearings assume the arrival heading. The sky keeps moving during flight.';
    else if (!aim.cruise?.moving)
      scene += ' Hold or right-click nearby terrain to mark it, then tap the arrow or say “fly there”.';
  }
  if (aim.homeward) scene += ' Guided flight. Wait for landing before suggesting inspection. Drag or hover cancels.';
  else if (place.level === 'surface' && name === 'titan' && !aim.mare && !aim.dragonfly && !aim.descent)
    scene += ' Offer “take me back to Dragonfly” to turn and land facing the parked model. While stationary, hold or right-click nearby sand, then tap the arrow or say “fly there” to land at the marked spot.';
  if (aim.cruise?.moving && !aim.shoreRun && !aim.descent && !aim.homeward && !aim.hop)
    scene += ' Free flight. Offer “look left”, “look right”, “look behind us” or “look ahead” to change the view without steering. “Fly lower”, “fly higher”, “fly faster” and “fly slower” adjust flight independently of time. Do not invent a speed or altitude.';
  if(pilot.drive?.flight)scene+=' [Dragonfly scouting flight] '+(pilot.drive.paused?'Paused.':'In progress.')+' Illustrative loop from the same tracks and back. Speed, path, rotor wash and sound are imagined. '+flightCue+' Offer “pause flight” or “resume flight”. '+(pilot.drive.flight.fixed?'Watching from the dunes. Offer “follow Dragonfly”.':'Following Dragonfly. Offer “watch from the dunes”.');
  else if(aim.dragonfly)scene+=' [Inspecting Dragonfly] '+(pilot.drive?.bedHint??'')+' The camera circles the parked model. The vehicle is stationary. Offer “fly Dragonfly” for a short scouting loop. Drag to rotate around it and use the lens to see details. Offer “back to my spot” to restore the same view. Tap a component to identify it and tap again to clear. “Show me the antenna” frames it. “Highlight the antenna” keeps the camera still. ' + partBrief(aim.dragonfly.part) + (pilot.drive?.running?' Rotor demo enabled. Loose grains and dust under the hubs are illustrative. Offer “stop the rotors” or '+(pilot.drive.gentle?'“more rotor wash”.':'“less rotor wash”.'):' Offer “test the sand” to see rotor wash or “spin the rotors”.');
  else if(name==='titan' && !aim.mare && place.level==='surface' && !aim.descent && !aim.cruise?.moving)scene+=' When near the parked model, tap it or say “inspect Dragonfly” to circle it. Offer “show me the skids” for a direct close-up.';
  if(place.moon==='titan')scene+=' '+mission+'Offer “show me the Dragonfly landing map”. The illustrated dunes have no precise coordinates.';
  if (pilot.resonance && place.planet === 'jupiter' && place.level === 'orbit')
    scene +=
      ' — Io (gold), Europa (blue) and Ganymede (violet) make 4, 2 and 1 circuits. ' + (pilot.startRise?'Offer “rise from Europa” for a staged ascent. ':'') +
      (pilot.cinema ? '' : 'Gold links mark neighboring conjunctions. ' + (place.moon ? '' : sweepBrief)) +
      (pilot.tideSound ? tideMusic : tideHint) + ' ' +
      'This is a staged illustration with exaggerated orbit shapes and deformation, and brightened shadows. ' +
      (pilot.circular
        ? 'Circular comparison. Same rhythm, constant distance for each moon, steady tidal bulge. Only eccentricity-driven flexing is modeled. Say “restore eccentric orbits” to compare.'
        : 'Repeated moon-to-moon tugs maintain orbital eccentricity. Jupiter’s differential pull grows stronger on approach. Repeated flexing generates internal heat. Say “compare circular orbits” to see the difference.') +
      ' ' +
      (!place.moon && !pilot.cinema ? pilot.pullPair ? pullExplanation(pilot.pullPair, pilot.acceleration) + ' ' : 'Offer “show me gravity arrows” for the held conjunction, otherwise Io and Europa. ' : '') +
      pullBrief + (pilot.alignmentClock?.paceBrief() ?? '') + ' ' +
      alignmentBrief(pilot.alignmentClock?.snapshot() ?? '') +
      (!pilot.cinema && !place.moon && pilot.alignmentClock?.comparingCallisto() ? callistoBrief : '') +
      (paused && pilot.alignmentClock && !pilot.alignmentClock.scrubbing
        ? ' ' + pausedGeometry(pilot.alignmentClock.current, !!pilot.circular, pilot.alignmentClock.ioForcing?.fraction) : '') +
      (place.moon ? ' The camera follows the moon around Jupiter. Offer “play one lap” to count. Above this moon a bright rim tracks time through an orbit. Solid dots count whole orbits. Ask “how many laps so far?”' : ' Drag a moon along its orbit to move all three through time. Tap Io for a close-up. Offer “compare the moons’ tides” for simultaneous portraits, “show me Europa’s tides” or “show me Ganymede flex”.');
  if (pilot.alignmentClock && resonant(name) && !pilot.cinema && !pilot.hotSpot)
    scene += ' In the inset, tap a moon to follow it, tap Jupiter to pull back, or drag along a ring to scrub all three. Gold is Io, blue is Europa and violet is Ganymede. The spoke identifies the followed moon.';
  if (pilot.tideReference && !pilot.cinema && (name === 'europa' || name === 'ganymede'))
    scene += ' The dashed outline is an equal-volume sphere for ' + (name === 'europa' ? 'Europa' : 'Ganymede') +
      '. Drag violet Ganymede once around the inset. On oval tracks count four cycles of stretching on Io, two on Europa and one on Ganymede per Ganymede lap. On circular tracks the shapes stay steady. Each moon has its own exaggerated scale. Never compare real bulge heights or heating rates from this illustration.';
  else if (pilot.tideReference && !pilot.cinema)
    scene += ' The dashed outline is an equal-volume sphere for comparison. The overhead orbit spacing is compressed. Trace one violet lap to see four cycles of Io widening and narrowing on oval orbits. Gold links mark alignment, not sudden heating. The banded disk identifies Jupiter, with sizes exaggerated. On the oval orbit, watch Io widen toward and away from Jupiter and narrow at the poles. On the circular orbit its shape stays constant. NASA describes solid tides up to about 100 metres on Io. The shape change here is greatly exaggerated. Offer “show Io at its closest” or “show Io at its farthest” to compare stops on the oval orbit.';
  else if (pilot.resonance && place.planet === 'jupiter' && place.level === 'orbit')
    scene += ' Offer “show me why Io has volcanoes” for a close-up of tidal flexing.';
  if (pilot.resonance && place.level === 'orbit' && place.planet === 'jupiter' && resonant(name) && !pilot.cinema)
    scene += (pilot.hotSpot ? '' : ' Hold another moon or Jupiter on the orbit map to toggle its direct tide without changing the camera. A dashed teal link identifies a moon pair.') +
      (pilot.tidalArrows ? ' ' + tideGuide(pilot.tideSource) + (pilot.tideSource ? ' Tap the highlighted moon on the orbit map to swap roles.' : '') : ' Offer “show tidal arrows” to see how Jupiter stretches both sides.');
  if(pilot.resonance && place.level==='orbit' && place.planet==='jupiter')scene+=' '+(pilot.insideIo
    ? ioInteriorBrief + (pilot.circular ? '' : ' ' + forcingBrief(pilot.alignmentClock?.ioDrive()))
    : ioInteriorHint);
  if (pilot.ioHeat) {
    scene += ' ' + ioHeatBrief + ' Tap a glow or say “Show me Loki Patera” or “Find Pele”.';
    if (pilot.landingTarget?.hotSpot) scene += ' Offer “Can I see Jupiter from there?” to preview this detection’s sky, then “land here” for the illustrated landscape at its coordinates.';
    if (pilot.hotSpot) scene += ' The link icon beside a selected reading copies a paused view centered on that observation.';
    if (pilot.lastSpot) scene += (pilot.hotSpot ? ' ' : ' Previous selection, marker hidden. ') + siteBrief(pilot.lastSpot);
  }
  else if (pilot.resonance && place.level === 'orbit' && place.planet === 'jupiter') scene += ' Offer “show me Io’s volcanoes”.';
  if (pilot.surfaceClock)
    scene += ' The 4:2:1 resonance model continues overhead at ' + pilot.surfaceClock.pace() +
      '×. The three moons follow ' + (pilot.circular ? 'circular' : 'exaggerated oval') +
      ' orbits. The orbit map compares tidal gradients. The ground stays fixed. An alignment around Jupiter need not be visible from here. Offer “which moons are up?” or “which moons are lining up?”.';
  if (pilot.surfaceClock && pilot.jupiterDisk) {
    scene += ' ' + pilot.surfaceClock.snapshot();
    if (!pilot.cinema) scene += ' ' + pilot.jupiterDisk.orbitHint;
  }
  if (pilot.jupiterDisk) scene += ' ' + pilot.jupiterDisk.brief;
  if (pilot.jupiterDisk && !pilot.surfaceClock)
    scene += ' ' + (pilot.skyFrame instanceof MoonShadow && pilot.skyFrame.site === name ? stagedHint : shadowHint);
  if (pilot.skyFrame)
    scene += ' Copy view link in More shares this site and the illustrated sky. It opens stationary with time paused. Resume advances the sky. Flight is separate.';
  if ((place.level === 'surface' && name === 'titan') ||
    (pilot.resonance && place.planet === 'jupiter' && place.level === 'orbit' && (!place.moon || resonant(name))))
    scene += ' In More, the link icon copies this viewpoint. The visitor must copy it themselves. Titan opens stationary. The resonance model opens paused at the shared phase and resumes at the sender’s selected speed.';
  return (
    '[Immersive Explore] ' +
    scene +
    '. ' +
    (paused ? 'Paused.' : 'Playing.') +
    ' No detail cards. Start with what is visible. Offer one action or observation, then let the visitor explore.'
  );
}
