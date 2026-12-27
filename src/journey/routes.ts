import { sources } from '../features/ocean/dive';
import { ringChapters, type RingStop } from './rings';
import { shadowChapters, shadowChapter } from './shadow';
import { impossibleChapters, type ImpossibleStop } from './impossible';
import { footprintChapters, type FootprintStop } from './footprint';
import { homeChapters, type HomeStop } from './home';
import { stops } from './outerWorlds';

export const demonstrations = {
  rewindDawn: {icon:'sunrise',label:'Catch the first glimmer',prompt:'Show the first sunrise'},
  beach: {icon:'land',label:'Find Earth pressure',prompt:'Stop at one atmosphere'},
  conductor: {icon:'interior',label:'Reveal metallic hydrogen',prompt:'Show metallic hydrogen'},
  solstice: {icon:'circleOrbit',label:'Freeze northern summer',prompt:'Show northern summer'},
  tritonPass: {icon:'lens',label:'Meet Triton',prompt:'Show the sunlit approach to Triton'},
  tracks: {icon:'lens',label:'Find the wheel tracks',prompt:'Show the tracks'},
  layers: {icon:'lens',label:'Explore the layers',prompt:'Show the layers'},
  stones: {icon:'lineup',label:'Compare their sizes',prompt:'Compare pebbles'},
  sample: {icon:'lens',label:'Locate Nightingale',prompt:'Show the sample site'},
  ping: {icon:'lap',label:'Send a simulated signal',prompt:'Send a signal'},
  figures: { icon: 'starFigure', label: 'Trace the constellations', prompt: 'Show constellations' },
  darken: {icon:'occultation',label:'Watch the Moon turn copper',prompt:'Watch the Moon turn copper'},
  crossing: {icon:'circleOrbit',label:'Trace the Moon into shadow',prompt:'Trace the Moon into shadow'},
  daylight: {icon:'sunrise',label:'Watch sunlight return',prompt:'Watch sunlight return'},
  stripes: { icon: 'lens', label: 'Find the fractures', prompt: 'Show the tiger stripes' },
  seaFloor: { icon: 'land', label: 'Descend to the seafloor', prompt: 'Descend to the seafloor' },
  iceRoof: { icon: 'up', label: 'Ascend to the ice', prompt: 'Ascend to the ice' },
  vents: { icon: 'land', label: 'Visit the possible vents', prompt: 'Descend to the seafloor' },
  dark: { icon: 'light', label: 'See without the probe lamp', prompt: 'Turn off the lamp' },
  wide: { icon: 'weakPull', label: 'See the wide orbit after three hours', prompt: 'Show me the end' },
  tear: { icon: 'stretch', label: 'Trace the breakup', prompt: 'Follow two pieces' },
  modelPan: { icon: 'gravity', label: 'Return to the wake experiment', prompt: 'Back to the model' },
  restorePan: { icon: 'gravity', label: 'Bring back the wakes', prompt: 'Turn on Pan’s gravity' },
  shepherd: { icon: 'gravity', label: 'Compare the wakes without Pan', prompt: 'Turn off Pan’s gravity' },
  iceImpact: { icon: 'pause', label: 'Freeze at impact', prompt: 'Pause at contact' },
  iceBefore: { icon: 'replay', label: 'Two seconds before impact', prompt: 'Two seconds before impact' },
  iceAfter: { icon: 'pair', label: 'Compare the rebounds', prompt: 'Two seconds after impact' },
  descend: { icon: 'land', label: 'Go down to the ice', prompt: 'Descend' },
  paths: { icon: 'rain', label: 'Trace charged grains', prompt: 'Show the paths' },
  dunes: { icon: 'dunes', label: 'Land beside Dragonfly', prompt: 'Land beside Dragonfly' },
  collectGrains: { icon: 'lens', label: 'Follow a grain into Dragonfly', prompt: 'Show me how Dragonfly collects samples' },
  unpauseCraft: { icon: 'play', label: 'Resume the sample demonstration', prompt: 'Resume' },
  scout: { icon: 'fly', label: 'Launch a scouting flight', prompt: 'Fly Dragonfly' },
  traceScout: { icon: 'flightPath', label: 'Trace the scouting loop', prompt: 'Show the flight path' },
  stopScout: { icon:'pause', label:'Pause at the highest point', prompt:'Pause at the highest point' },
  keepFlying: { icon:'play', label:'Cancel the stop', prompt:'Cancel the stop' },
  resumeScout: { icon:'play', label:'Resume the scouting flight', prompt:'Resume flight' },
  hideScout: { icon: 'flightPath', label: 'Clear the scouting loop', prompt: 'Hide the flight path' },
  rain: { icon: 'rain', label: 'Start a methane shower', prompt: 'Make it rain' },
  angular: { icon:'angular', label:'Compare Jupiter’s apparent size', prompt:'Compare Jupiter’s apparent size' },
  pan: { icon: 'gravity', label: 'Explore Pan’s wakes', prompt: 'Show me Pan’s wakes' },
  meeting: { icon: 'alignment', label: 'Revisit Io and Europa’s first meeting', prompt: 'Show me the first Io and Europa alignment' },
  replayCount: { icon: 'replay', label: 'Replay the counted orbit', prompt: 'Replay this lap' },
  replayStretch: { icon: 'replay', label: 'Replay the stretching tracks', prompt: 'Replay one lap of stretching' },
  count: { icon: 'lap', label: 'Count one Ganymede orbit', prompt: 'Play one Ganymede lap' },
  stretch: { icon: 'lap', label: 'Light the stretching tracks', prompt: 'Show me one lap of stretching' },
  finishTide: { icon: 'alignment', label: 'Finish the alignment now', prompt: 'Finish the alignment now' },
  closeTide: { icon: 'strongPull', label: 'Compare the moons at their closest', prompt: 'Show the strongest tide' },
  distantTide: { icon: 'weakPull', label: 'Compare the moons on opposite sides', prompt: 'Show the weakest tide' },
  ioPeak: { icon: 'interior', label: 'Look inside Io at peak flex', prompt: 'Show me inside Io' },
  roundIo: { icon: 'unlink', label: 'Compare Io without resonant tugs', prompt: 'Turn off resonant tugs' },
  ovalIo: { icon: 'relink', label: 'Restore Io’s oval orbit', prompt: 'Restore resonant tugs' },
  returnPull: { icon: 'tidal', label: 'Return to Europa’s tide arrows', prompt: 'Close the cutaway' },
  europaPull: { icon: 'tidal', label: 'Show Europa’s tide on Io', prompt: 'Show Europa’s tide on Io' },
  ioPull: { icon: 'tidal', label: 'Show Io’s tide on Europa', prompt: 'Show Io’s tide on Europa' },
  comparePaths: { icon: 'flightPath', label: 'Compare plume heights', prompt: 'Compare plume heights' },
  hidePaths: { icon: 'flightPath', label: 'Hide plume paths', prompt: 'Hide plume paths' },
  lokiPhoto: { icon: 'photo', label: 'Compare Voyager and Juno at Loki', prompt: 'Show me the spacecraft image' },
  loki: { icon: 'heat', label: 'Find Loki Patera', prompt: 'Show me Loki Patera' },
} as const;
export type Demo = keyof typeof demonstrations;

const europa = 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/';
const io = 'https://science.nasa.gov/jupiter/jupiter-moons/io/facts/';

const dance = [
  {
    scene: 'resonance',
    title: 'Three clocks',
    line: 'Pick the outermost of these three moons, Ganymede. Before it gets back here, how many times will Io pass its starting point? Start a count and follow the dots under each moon.',
    demo: 'count',
    source: europa,
  },
  {
    scene: 'tide-lineup',
    title: 'A tide in rock',
    line: 'Watch the moon edges against the dashed circles. As a moon swings closer to Jupiter, the difference in gravity across it grows. Light the tracks to see which moon changes shape fastest.',
    demo: 'stretch',
    source: io,
  },
  {
    scene: 'io-flex',
    title: 'Pulling on Io',
    line: 'Imagine standing on the side of Io nearest Europa. Europa pulls you a little harder than it pulls the center of Io. Show that difference and find the arrows on the far side.',
    demo: 'europaPull',
    source: io,
  },
  {
    scene: 'io-heat',
    title: 'A lake of lava',
    line: 'Bending solid rock over and over heats Io from within. Here the glows mark infrared detections by Juno. Find Loki Patera, a volcanic depression with islands surrounded by lava.',
    demo: 'loki',
    discovery:
      'Juno caught a reflection that suggests patches of lava as smooth as glass. Each marker summarizes observations from spacecraft passes. It cannot tell us which volcanoes are erupting today.',
    source: 'https://www.nasa.gov/missions/juno/nasas-juno-gives-aerial-views-of-mountain-lava-lake-on-io/',
  },
  {
    scene: 'europa-flex',
    title: 'The return tug',
    line: 'As Europa travels its slightly oval orbit, Jupiter’s pull changes. Watch the exaggerated bulge. Repeated bending releases heat that may help keep water liquid. Show Io’s much smaller tide, then step onto the ice.',
    demo: 'ioPull',
    source: europa,
  },
  {
    scene: 'europa',
    title: 'Across the ice',
    line: 'Look down at the ridges. Beneath this imagined landscape, a salty ocean may be moving in the dark. The same process that heats Io’s rock could help keep water liquid under Europa’s ice. Take the next step to go below.',
    source: europa,
  },
  {
    scene: 'europa-ocean',
    title: 'Where water meets rock',
    line: 'Look up at the underside of the ice. Galileo measured a magnetic response that a salty ocean could explain. Follow the probe light down to the rock. No probe has been here. We have shortened the dive.',
    demo: 'seaFloor',
    discovery: 'Look for the rocks in the light. If the ocean touches rock, water could pick up minerals here. Jupiter’s changing pull may help keep the water liquid. Rise back to the ice to see the other boundary.',
    source: europa,
  },
] as const;
const oceans = [
  {
    scene: 'plumes',
    title: 'A sample from space',
    line: 'Start with the spray above the south pole of Enceladus. Cassini flew through it. Can you find where it comes from?',
    demo: 'stripes',
    discovery:
      'Follow the four long fractures across the ice. The jets carry salt-rich grains. They gave us a way to sample an ocean without drilling.',
    source: 'https://science.nasa.gov/mission/cassini/science/enceladus/',
  },
  {
    scene: 'enceladus-ocean',
    title: 'A hot spring in the dark?',
    line: 'Imagine a probe just under the ice. Follow its lamp down to the rocky bottom. Look for something rising from the floor.',
    demo: 'vents',
    discovery:
      'Cassini found tiny grains of silica. They could form when hot water meets cold water. These vents are one guess at what that might look like.',
    source: sources.enceladus,
  },
  stops[0],
  {
    scene: 'europa',
    title: 'Ice that hides a sea',
    line: 'Try following a ridge with your eyes. We can see the broken surface of Europa. How could we tell if water moves beneath it? Think of Jupiter as a giant magnet.',
    source: europa,
  },
  {
    scene: 'europa-ocean',
    title: 'A hidden conductor',
    line: 'As Jupiter’s magnetic field changes around Europa, Galileo detected a response. A salty ocean that carries electric currents could explain it. Try switching off our probe lamp.',
    demo: 'dark',
    discovery:
      'Down here the Sun is hidden by kilometers of ice. Turn the lamp back on and look up. What would you want a real probe to find first?',
    source: europa,
  },
] as const;
export type Stop =
  | ImpossibleStop
  | FootprintStop
  | HomeStop
  | (typeof oceans)[number]['scene']
  | (typeof shadowChapters)[number]['scene']
  | RingStop
  | (typeof stops)[number]['scene']
  | (typeof dance)[number]['scene'];
// These chapters have different scales and no continuous camera path.
// The ring chapter includes both the ice field and Pan's wake experiment.
const dissolves: readonly [Stop, Stop][] = [
  ['ice', 'resonance'],
  ['resonance', 'tide-lineup'],
  ['tide-lineup', 'europa'],
  ['tide-lineup', 'io-flex'],
];
export function dissolveChapters(from: Stop, to: Stop) {
  return dissolves.some(([a, b]) => (from === a && to === b) || (from === b && to === a));
}

export type Chapter = {
  scene: Stop;
  title: string;
  line: string;
  listen?: string;
  source: string;
  demo?: Demo;
  discovery?: string;
};
export const routes = {
  'impossible-worlds': {title:'The Impossible Worlds',chapters:impossibleChapters},
  'human-footprint': {title:'The Human Footprint',chapters:footprintChapters},
  'long-way-home': { title: 'The Long Way Home', chapters: homeChapters },
  'standing-in-shadow': {title:'Standing in the Shadow',chapters:shadowChapters},
  'ocean-worlds': { title: 'The Ocean Worlds', chapters: oceans },
  'life-of-rings': { title: 'The Life and Death of Rings', chapters: ringChapters },
  'outer-worlds': { title: 'Outer Worlds', chapters: stops },
  'dance-of-moons': { title: 'The Dance of the Moons', chapters: dance },
} as const;
export type RouteId = keyof typeof routes;
export function linkedJourney(query: URLSearchParams, scene?: string | null) {
  const id = query.get('journey');
  if (id === 'impossible-worlds') {
    if (query.has('scene') || query.has('stop') || query.has('moment') || query.has('viewpoint') || query.getAll('journey').length!==1) return;
    const flags=impossibleChapters.filter(c=>query.has(c.scene));
    if(flags.length>1 || flags.some(c=>query.getAll(c.scene).length!==1 || query.get(c.scene)!=='1'))return;
    const index=impossibleChapters.findIndex(c=>c.scene===(flags[0]?.scene ?? scene));
    if(index>=0)return {id,index} as const;
    return;
  }
  if (id === 'human-footprint') {
    if (query.has('scene') || query.has('atlas') || query.has('story') || query.has('viewpoint') || query.has('stop') || query.getAll('observation').length>1 || query.getAll('journey').length!==1) return;
    const index = footprintChapters.findIndex(s => s.scene === (query.get('observation') ?? scene));
    if (index >= 0) return { id, index } as const;
    return;
  }
  if (id === 'long-way-home') {
    if (query.has('scene') || query.has('viewpoint') || query.getAll('stop').length > 1 || query.getAll('journey').length !== 1) return;
    const index = homeChapters.findIndex(s => s.scene === (query.get('stop') ?? scene));
    if (index >= 0) return { id, index } as const;
    return;
  }
  if (id === 'standing-in-shadow') {
    const target = scene === 'eclipse' ? shadowChapter(query) : !query.has('scene') ? scene : undefined;
    const index = shadowChapters.findIndex(chapter=>chapter.scene===target);
    if(index>=0)return {id,index} as const;
    return;
  }
  if (id === 'outer-worlds' && scene === 'titan' && query.get('scene') === scene && !query.has('stop') && !query.has('viewpoint') &&
      query.getAll('scene').length === 1 && query.getAll('journey').length === 1) scene = 'kraken';
  if (id === 'outer-worlds' && query.get('stop') === 'ice' && !scene) {
    const mode = query.has('pan') ? 'pan' : 'rings';
    if (query.has('breakup') || query.has('scene') || (mode === 'pan' && query.has('rings')) ||
        query.getAll(mode).length !== 1 || query.get(mode) !== '1' || query.getAll('stop').length !== 1) return;
    scene = 'ice';
  }
  if (id === 'life-of-rings') scene = query.get('stop') ?? scene ?? ringChapters[0].scene;
  if (id === 'dance-of-moons' && !scene && query.get('ocean') === '1' && query.get('stop') === 'europa-ocean')
    scene = 'europa-ocean';
  if (id === 'ocean-worlds' && !scene)
    scene = query.get('plumes') === '1' ? 'plumes' : query.get('ocean') === '1' ? query.get('stop') : null;
  if (id !== 'ocean-worlds' && id !== 'life-of-rings' && id !== 'outer-worlds' && id !== 'dance-of-moons')
    return;
  const index = routes[id].chapters.findIndex((s) => s.scene === scene);
  if (index >= 0) return { id, index } as const;
}
