import { ringChapters, type RingStop } from './rings';
import { stops } from './outerWorlds';

export const demonstrations = {
  wide: { icon: 'weakPull', label: 'See the wide orbit after three hours', prompt: 'Show me the end' },
  tear: { icon: 'stretch', label: 'Trace the breakup', prompt: 'Follow two pieces' },
  shepherd: { icon: 'gravity', label: 'Compare the wakes without Pan', prompt: 'Turn off Pan’s gravity' },
  descend: { icon: 'land', label: 'Go down to the ice', prompt: 'Descend' },
  paths: { icon: 'rain', label: 'Trace charged grains', prompt: 'Show the paths' },
  rain: { icon: 'rain', label: 'Start a methane shower', prompt: 'Make it rain' },
  pan: { icon: 'gravity', label: 'Explore Pan’s wakes', prompt: 'Show me Pan’s wakes' },
  count: { icon: 'lap', label: 'Count one Ganymede orbit', prompt: 'Play one Ganymede lap' },
  stretch: { icon: 'lap', label: 'Light the stretching tracks', prompt: 'Show me one lap of stretching' },
  europaPull: { icon: 'tidal', label: 'Show Europa’s tide on Io', prompt: 'Show Europa’s tide on Io' },
  ioPull: { icon: 'tidal', label: 'Show Io’s tide on Europa', prompt: 'Show Io’s tide on Europa' },
  loki: { icon: 'heat', label: 'Find Loki Patera', prompt: 'Show me Loki Patera' },
} as const;
export type Demo = keyof typeof demonstrations;

const europa = 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/';
const io = 'https://science.nasa.gov/jupiter/jupiter-moons/io/facts/';

const dance = [
  {
    scene: 'resonance',
    title: 'Three clocks',
    line: 'Pick the outermost of these three moons, Ganymede. Before it gets back here, how many times will Io pass its starting point? Start a count and follow the gold dots.',
    demo: 'count',
    discovery:
      'One lap for Ganymede, two for Europa, four for Io. Their gravity keeps this rhythm going. Over many orbits, repeated tugs also keep the paths slightly oval. Try tracing a moon backward.',
    source: europa,
  },
  {
    scene: 'tide-lineup',
    title: 'A tide in rock',
    line: 'Watch the moon edges against the dashed circles. As a moon swings closer to Jupiter, the difference in gravity across it grows. Light the tracks to see which moon changes shape fastest.',
    demo: 'stretch',
    discovery:
      'Each track lights as its moon widens. The light shows timing, not heat. We enlarged the stretch and matched the moons in size. Try circular paths. What happens to the changing bulges?',
    source: io,
  },
  {
    scene: 'io-flex',
    title: 'Pulling on Io',
    line: 'Imagine standing on the side of Io nearest Europa. Europa pulls you a little harder than it pulls the center of Io. Show that difference and find the arrows on the far side.',
    demo: 'europaPull',
    discovery:
      'The far side falls toward Europa more slowly than Io’s center does. That makes its arrow point away. These arrows magnify a tiny tide. Jupiter causes most of Io’s stretching.',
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
    line: 'Now stand back from Europa. Can a smaller world like Io raise a tide here too? Show Io’s pull. Trace a moon around its path and watch where the stretching points.',
    demo: 'ioPull',
    discovery:
      'Each moon tugs on the other. The arrows are rescaled for visibility. The big influence is the rhythm the moons maintain together. It keeps Europa flexing under Jupiter’s much stronger pull.',
    source: europa,
  },
  {
    scene: 'europa',
    title: 'Under the ice',
    line: 'Look down at the ridges. Beneath this imagined landscape, a salty ocean may be moving in the dark. The same process that heats Io’s rock could help keep water liquid under Europa’s ice.',
    source: europa,
  },
] as const;
export type Stop = RingStop | (typeof stops)[number]['scene'] | (typeof dance)[number]['scene'];
export type Chapter = {
  scene: Stop;
  title: string;
  line: string;
  source: string;
  demo?: Demo;
  discovery?: string;
};
export const routes = {
  'life-of-rings': { title: 'The Life and Death of Rings', chapters: ringChapters },
  'outer-worlds': { title: 'Outer Worlds', chapters: stops },
  'dance-of-moons': { title: 'The Dance of the Moons', chapters: dance },
} as const;
export type RouteId = keyof typeof routes;
export function linkedJourney(query: URLSearchParams, scene?: string | null) {
  const id = query.get('journey');
  if (id === 'life-of-rings') scene = query.get('stop') ?? scene ?? ringChapters[0].scene;
  if (id !== 'life-of-rings' && id !== 'outer-worlds' && id !== 'dance-of-moons') return;
  const index = routes[id].chapters.findIndex((s) => s.scene === scene);
  if (index >= 0) return { id, index } as const;
}
