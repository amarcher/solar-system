import { studyHint } from '../features/pilot/auroraStudy';
import { auroraBrief } from '../data/ganymedeAurora';
import {insideHint} from '../features/interior/jupiter';
import { earthNightMap } from '../data/textureManifest';
import { mistBrief } from '../features/pilot/titanMist';
import { ganymedeMapNote } from '../data/textureManifest';
import { photographic } from '../features/pilot/kraken';
import { pullBrief } from '../features/pilot/moonReading';
import { glintHint, titanReadingBrief } from '../features/pilot/titanReading';
import type { TitanSite } from './titanSite';
import {alignmentBrief} from '../features/pilot/alignment';
import { ioHeatBrief, siteBrief, type IoSite } from '../features/pilot/ioHeat';
import { resonant, sweepBrief } from '../features/pilot/resonance';
import { planets } from '../data/planets';
import { getMoonById, getMoonsByPlanet, moons } from '../data/moons';
import { sun } from '../data/sun';
import { categoryLabels } from '../utils/colors';

// Explicit headset visits open in hover. A moon name alone still focuses
// the floating model, and a question should never start a flight.
export function moonVisitRequest(message: string) {
  const match = /^(?:hey )?(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:we|you|i) )?(?:land (?:me |us )?on|visit the surface of|fly (?:me |us )?(?:over|across)) (io|europa|ganymede|callisto)(?: please)?[.!?]?$/.exec(
    message.trim().toLowerCase().replace(/\s+/g, ' '),
  );
  switch (match?.[1]) {
    case 'europa': return 'europa';
    case 'io': return 'io-plains';
    case 'ganymede': return 'ganymede-grooves';
    case 'callisto': return 'callisto-basin';
  }
}

export type OrbitMode = 'all' | 'eccentric' | 'circular';

/**
 * What Stella, the voice guide, is told about the headset view, and how the
 * names she says are matched to bodies. Kept free of audio and React so it can
 * be tested.
 */

/** Tools the guide has in the flat-screen app that the headset view cannot carry out. */
export const UNSUPPORTED_TOOLS = [
  'peel_sun_layer', 'switch_view_mode', 'set_time', 'set_time_speed', 'show_earth_companion',
  'track_mission', 'set_earth_tides', 'set_constellation_lines', 'set_display_quality', 'show_rubin_finds', 'focus_rubin_find',
] as const;

export const UNSUPPORTED_REPLY = 'That is not available in the headset view. Here you can fly to the Sun, a planet or a moon, or go back.';

export const FIRST_MESSAGE = 'Hi! I’m Stella. The solar system is floating right here in your room. Name a world or say “surprise me”.';

/** The body a spoken name refers to: 'sun', a planet id, or null. */
export function findBodyId(spoken: unknown): string | null {
  const name = String(spoken ?? '').trim().toLowerCase().replace(/^the\s+/, '');
  if (!name) return null;
  if (name === 'sun' || name === sun.name.toLowerCase()) return 'sun';
  return planets.find((planet) => planet.name.toLowerCase() === name || planet.id === name)?.id ?? null;
}

/** The moon a spoken name refers to, or null. "The Moon" is Earth's. */
export function findMoonId(spoken: unknown): string | null {
  const name = String(spoken ?? '').trim().toLowerCase().replace(/^the\s+/, '');
  if (!name) return null;
  return moons.find((moon) => moon.name.toLowerCase() === name || moon.id === name)?.id ?? null;
}

export const bodyName = (id: string) =>
  (id === 'sun' ? sun.name : planets.find((planet) => planet.id === id)?.name ?? getMoonById(id)?.name ?? id);

const SETTING = [
  '[HEADSET VIEW] The child is wearing a mixed-reality headset. A small model of the solar system floats in their own room: the Sun, the planets, Pluto and Ceres, all orbiting.',
  'They can point and pinch, or poke a body with a finger, to fly to it, or ask you. Use navigate_to_planet, navigate_to_moon or navigate_to_sun to fly them there.',
  'go_back takes them one step back: from a moon to its planet, from a planet or the Sun to the room view.',
  'During a visit the room dims into a starry sky, the body is about as wide as a beach ball in front of them, and the other planets keep orbiting past.',
  'A planet\'s moons appear around it once they fly to that planet, and each moon can be visited too.',
  'They can also pinch and move a hand to slide the whole model, or pinch with both hands to stretch it bigger or smaller and turn it.',
  'A "Go to space" button below their view enables immersive visits including Kraken Mare without ending this conversation. Ask them to select it before landing, then use the latest view update. You cannot press it for them. If they step off their spot the room comes back, for safety.',
  'There are no detail panels or fact cards here. Say facts aloud.',
].join('\n');

/** What the child is looking at right now, for the guide. */
export function arSceneContext(focusId:string|null,virtual=false,orbits:OrbitMode='all',alignment='',transit='',surface?:TitanSite,seaPaused=false,observation?:{site:IoSite;visible:boolean;arriving?:boolean},savedSite?:TitanSite,titanMotion:import('./titanSite').TitanMotion='ground',titanIR=false,ioFlex=false,spaceOn=false,transitOnIce=false):string {
  const rhythm = orbits!=='all' && !!focusId && (focusId==='jupiter' || resonant(focusId));
  const controls = 'Offer “show me something I haven’t seen before” to skip stops visited since launch, “surprise me” to choose one scene or “show me nearby scenes” to reveal available icons. Point at an icon briefly to see its name. The exit arrow stays available. Select the three dots, look down, pinch or click in empty space, or say “show controls” to reveal extra actions. ';
  const motion={
    flight:'Flying over the dunes on a fixed heading. Looking around does not steer. Select empty space to hover. Offer “hover” or “land here”.',
    hover:'Hovering over the dunes. Face a direction and say “start flying” to set a new course, or “land here”.',
    landing:'Descending vertically to the dunes. Say “hover” to hold position.',
    ground:'Stationary surface view. Face the desired direction and say “start flying” to lift off. Wait for an explicit request.'
  };
  const coast=titanMotion==='ground'?'On a rocky bank of Kraken Mare. Face a direction and say “start flying” to lift off. Wait for an explicit request.':
    (titanMotion==='flight'?'Flying at Kraken Mare on a fixed heading. Look around freely. Select empty space or say “hover” to stop.':'Hovering at Kraken Mare. Face a direction and say “start flying” to change course.')+
    ' Offer “take me to the shore” to return to the original bank. No landing on liquid. ';
  if(virtual && surface)return controls+'[VR · Titan] '+(surface==='titan'?motion[titanMotion]:coast)+
    (surface === 'kraken' && photographic ? mistBrief+glintHint+' The map icon opens four coastal previews. Select a picture or say “show me the narrows” to jump to a stationary hover. The headland, islands and basin are other artistic viewpoints.' : '') +
    ' The visitor can look around by turning their head. ' +
    (surface==='titan'
      ? 'Illustrated organic dunes inspired by Ahmakiq Undae, the Dragonfly landing region south of Selk Crater. No exact landing point is shown. Offer “show me Dragonfly’s landing map” for the region. The dark stones recall Huygens. Offer “Show me the Huygens photo” for the real surface at a different site. A parked Dragonfly model marks the starting area. Its finish and position are illustrative. Fly clear before landing. Offer “take me back to Dragonfly” for a stationary return to the starting site, or “show me Kraken Mare”.'
      : 'Liquid methane and ethane. Wave amplitudes are illustrative. Offer “show me Cassini radar” or “show me Cassini’s glint” to inspect observations. Travel stops while viewing them. '+(seaPaused?'Waves paused.':'Waves moving.')+' Offer “land on Titan” for the dunes.') +
    ' '+titanReadingBrief+' Saturn is hidden by haze. Artist’s impression, no mission footage or surveyed landing site. Offer “show me this from orbit” to focus Titan on the floating model.';
  const restore = virtual && savedSite
    ? 'Saved Titan viewpoint at ' + (savedSite === 'kraken' ? 'Kraken Mare' : 'the dunes') +
      '. Offer “take me back to my spot” to return. ' : '';
  const exit = spaceOn
    ? 'Back to my room restores passthrough. Stay on the spot.'
    : 'Only the headset Leave control exits VR. No passthrough.';
  const headset=controls+restore+(virtual?'[VR] A handheld-scale solar system floats against the stars. Point and select to focus. On a focused Galilean moon, select a point to mark it or use the up arrow to return to Jupiter. In the Juno view selection reads a hot spot. On other bodies select again to return. The viewer stays in place. '+exit+' Offer “land on Titan” for a stationary dunes view or “show me Kraken Mare” for the shore. Offer “show me Jupiter from Europa” or “fly over Io”, Ganymede or Callisto. These open in hover. Wait for “start flying” to move.':SETTING);
  if (transit && focusId==='jupiter' && virtual && transitOnIce) return controls +
    '[VR · Io transit] The visitor is on the ice on Europa, at the tip of the hidden gold cone. Look up toward Jupiter. ' +
    transit + ' Io is the round foreground moon. The dark patch on the clouds is where a moon blocks sunlight. Point at a shadow and pinch or press the trigger to trace it back to its moon. Use the current shadow report before identifying a patch. Contact is measured at the original site even if the visitor leans. ' +
    'This is an illustration with enlarged bodies, compressed distances and accelerated time, not a dated event. Offer “trace both shadows” or “back to the model” without resetting time, pause, resume or “show me both shadows” to replay until Io clears Jupiter or “pause at full transit” to replay. ' + exit;
  if (transit && focusId==='jupiter') return headset + ' Jupiter’s clouds use a historical map, with simulated lighting and illustrated fine wisps at high magnification.' +
    '\n[Io transit] The gold cone spans Jupiter’s disk from Europa. Blue follows the light blocked by Io and Europa when their shadow centers hit Jupiter. The wider path belongs to Europa. The visitor sees Jupiter, Io and Europa from outside. The observer for these readings is on Europa, independent of the headset. Other bodies are hidden during this illustration. ' +
    (virtual ? 'Offer “watch from Europa” to step to the tip of the cone without restarting. ' : 'Choose Go to space before watching from the ice. ') +
    'From the ice on Europa: ' + transit + ' Io orbits closer to Jupiter and overtakes Europa. ' +
    'Staged with enlarged bodies, compressed distances and accelerated time. No date prediction. ' +
    'Offer “show me both shadows” to replay until Io clears Jupiter or “pause at full transit” to replay until all of Io is in front of Jupiter from Europa, or pause, resume, replay the Io transit or go back to Jupiter. Do not claim the visitor has landed.';
  const clouds = focusId === 'jupiter' || (focusId && getMoonById(focusId)?.parentPlanetId === 'jupiter')
    ? (focusId==='jupiter' && !rhythm?' '+insideHint:'')+' Jupiter uses Hubble’s June 2019 cloud map with illustrated poles when available. Fine wisps at high magnification are artistic detail. This is historical weather. Added wisps near the storm can follow June 2019 winds. Offer “show the winds around the Great Red Spot”. In full space offer “fly through Jupiter’s clouds” for a stationary illustrated view with optional flight. Shadows are simulated separately.' : '';
  const setting = headset + clouds + (rhythm
    ? '\n'+pullBrief+alignmentBrief(alignment)+'\n[4:2:1 illustration] Io, Europa and Ganymede form the resonant trio. Gold links mark conjunctions. ' +
      (focusId==='jupiter' ? sweepBrief + 'Hold the trigger or pinch on a moon and trace its orbit to move all three through time. Release to continue if playing. A quick press focuses the moon. ' : 'Offer “play one lap”. During a count dots above the focused moon fill once per orbit. Hold the trigger or pinch on the focused moon and drag sideways to move all three through time. Drag one moon width to advance half its orbit. Release to continue if playing. Drag empty space to reposition the model. ') + 'Orbit shapes and tidal deformation are exaggerated. Shadows are brightened. The circle and ellipse controls change the orbits while keeping the rhythm. ' +
      (virtual && focusId !== 'jupiter' ? 'The landing icon opens a stationary viewpoint on this moon with the same orbital clock. Wait for a request. ' : '') +
      (focusId==='europa'||focusId==='ganymede' ? 'The dashed outline is a sphere with the same volume. On oval tracks Europa flexes twice and Ganymede once per Ganymede orbit. The magnification differs for each moon. ' : '') +
      (focusId==='io' && ioFlex ? 'The dashed outline marks a sphere of equal volume. The change in shape is magnified. Repeated flexing heats Io’s interior and powers volcanoes. Offer “show Io at its closest” or “show me Io’s volcanoes” to add historical Juno measurements. Never imply an eruption occurs at each closest approach. ' :
        focusId==='io' ? ioHeatBrief+' Say “watch Io flex” for the dashed reference without the lights. Offer “show Io at its closest” or “show Io at its farthest” to hold the illustrated tide. On this globe select individual lights or ask to find Pele or Loki Patera. Use the Jupiter arrow below Io to return. A named request turns the model to show the site. Touching a visible glow keeps the current angle. Both leave headset tracking and playback unchanged. ' +
        (observation ? (observation.arriving ? 'Turning the model to the selected reading. Wait for arrival. ' : observation.visible ? 'Reading displayed. ' : 'Previous reading, label hidden. ') + siteBrief(observation.site)+' ' : '') : '') +
      (orbits==='circular'
        ? 'Circular comparison. Distance to Jupiter stays constant for each moon. The bulge remains steady. Offer to restore eccentric orbits.'
        : 'Eccentric orbits. Mutual tugs help sustain eccentricity. Jupiter’s differential pull varies with distance, flexing the moons. Offer to compare circular orbits.')
    : '\nFrom the overview or Jupiter, offer “Show me a double eclipse” for Io and Europa. At Jupiter, offer “Show me the next Io and Europa alignment” for a dated encounter, or “Show me the dated Jupiter encounter” from the staged resonance. Io transit stages the crossing seen from Europa. The orbit icon opens the 4 : 2 : 1 resonance illustration. You can use explore_scene with resonance.');
  if (!focusId) return `${setting}\n\n[NOW] They are in the ${virtual?'VR overview':'room view'}, looking at the whole solar system on a tabletop scale. The overview enlarges planets for visibility and compresses distances. The extra enlargement fades out on approach. Offer “show me the scenes” for four pictures above the model. Point briefly for a preview or select one. ${virtual ? 'Kraken Mare and the dunes start with a stationary visit. The rings include a fly-in unless motion is reduced.' : 'The sea and ring views open windows in the room. The visitor chooses whether to enter. Dragonfly opens a model in the room.'} Offer “open the telescope archive” for Hubble and Roman photographs, available with the camera icon.`;
  if (focusId === 'sun') {
    return [
      setting, '',
      `[NOW] They just flew to the Sun and it fills the view in front of them.`,
      `Surface temperature: ${sun.surfaceTemperature}°C. Diameter: ${sun.diameter.toLocaleString()} km. Age: ${sun.age}.`,
      sun.summary, '', '[FACTS — not displayed]',
      ...sun.funFacts.map((fact, i) => `${i + 1}. ${fact}`),
    ].join('\n');
  }
  const moon = getMoonById(focusId);
  if (moon) {
    const parent = planets.find((p) => p.id === moon.parentPlanetId);
    return [
      setting, '',
      `[NOW] They just flew to ${moon.name}, a moon of ${parent?.name ?? 'a planet'}. It floats in front of them with ${parent?.name ?? 'its planet'} looming nearby.`,
      ...(virtual && !rhythm && moon.parentPlanetId==='jupiter' && ['io','europa','ganymede','callisto'].includes(focusId)
        ? ['Select a point on the globe to mark it. The land icon opens the marked spot or a preset view if none is marked. Offer “find a spot with Jupiter on the horizon” to mark a location. Wait for an explicit request.']
        : []),
      ...(focusId === 'io' && !rhythm ? ['The stretch icon opens Io’s tides. Use the volcano icon there to see Juno readings. The orbit icon opens the three-moon resonance.'] : []),
      ...(focusId === 'ganymede' ? [ganymedeMapNote, rhythm ? '' : auroraBrief + ' ' + studyHint] : []),
      ...(focusId === 'titan' ? [
        titanIR ? 'Cassini infrared selected. The warm-tinted 938 nm image reveals the surface beneath the haze. Offer “bring the haze back”.'
          : 'Illustrated visible haze hides the ground. Offer “show me Titan in infrared” to see the Cassini surface mosaic.',
        'Offer “show me Cassini radar” to find Titan’s seas or “show me Cassini’s glint” to see reflected sunlight. Offer “inspect Dragonfly” to open a floating rotorcraft model. Select it again to return.',
        'The lens and sunlight icons switch wavelengths without moving the viewer. Scaling the model does not change the spectrum.'
      ] : []),
      `Diameter: ${moon.diameter.toLocaleString()} km. Gravity: ${moon.gravity} m/s². Mean temperature: ${moon.meanTemperature}°C.`,
      `It circles ${parent?.name ?? 'its planet'} every ${moon.orbitalPeriod} Earth days. ${moon.notableFeature}.`,
      moon.summary, '', '[FACTS — not displayed]',
      ...moon.funFacts.map((fact, i) => `${i + 1}. ${fact}`),
    ].join('\n');
  }
  const planet = planets.find((p) => p.id === focusId);
  if (!planet) return setting;
  const planetMoons = getMoonsByPlanet(planet.id).filter(m=>!rhythm||resonant(m.id));
  return [
    setting, '',
    `[NOW] They just flew to ${planet.name} and it floats in front of them.`,
    `It is a ${categoryLabels[planet.category]}, #${planet.orderFromSun} from the Sun.`,
    ...(planet.id === 'mars' ? ['Offer “show me Valles Marineris” to measure elevations on a tabletop map of Melas Chasma, or “show me Olympus Mons” for the summit calderas.'] : []),
    ...(planet.id === 'earth' ? [earthNightMap.coverage!, 'Offer “Show me Earth at night” or “Show me the day side” to turn the floating model.'] : []),
    `Diameter: ${planet.diameter.toLocaleString()} km. Gravity: ${planet.gravity} m/s². Mean temperature: ${planet.meanTemperature}°C.`,
    `Day length: ${Math.abs(planet.rotationPeriod)} hours. Year length: ${planet.orbitalPeriod} Earth days.`,
    planetMoons.length
      ? `Moons they can see circling it and fly to: ${planetMoons.map((m) => m.name).join(', ')}.`
      : 'No moons are shown around it.',
    planet.summary, '', '[FACTS — not displayed]',
    ...planet.funFacts.map((fact, i) => `${i + 1}. ${fact}`),
  ].join('\n');
}
