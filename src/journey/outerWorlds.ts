// Each beat names a view the visitor can also explore independently.
export const stops = [
  {
    scene: 'kraken',
    title: 'Kraken Mare',
    demo: 'rain',
    discovery:
      'Look down at the spreading rings. Cassini found evidence of methane rain on Titan. The weather, waves and sound here are imagined.',
    line: 'Watch the light break across the waves. On Titan, methane can fall as rain. Water here freezes hard as rock. This imagined shore is on a real sea of liquid hydrocarbons.',
    source: 'https://science.nasa.gov/saturn/moons/titan/facts/',
  },
  {
    scene: 'ice',
    title: 'Saturn’s rings',
    demo: 'pan',
    line: 'On Titan, ice can form the ground. Here, pieces of water ice orbit freely. Descend to the edge and watch the inner pieces slip ahead. We’ve sped up their drift twenty times.',
    source: 'https://science.nasa.gov/mission/cassini/faq/',
  },
  {
    scene: 'resonance',
    title: 'Jupiter’s rhythm',
    demo: 'count',
    line: 'Follow Ganymede, the outermost of these three moons. In one of its laps, Europa goes around twice and Io goes around four times. Their repeated gravitational tugs help keep this rhythm.',
    source: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/',
  },
  {
    scene: 'tide-lineup',
    title: 'A tide in solid rock',
    demo: 'stretch',
    line: 'Compare the outlines. As each moon’s distance from Jupiter changes, its tidal bulge changes too. We’ve exaggerated the flexing. Inside Io, that repeated squeeze generates heat that powers volcanoes.',
    source: 'https://science.nasa.gov/jupiter/jupiter-moons/io/facts/',
  },
  {
    scene: 'europa',
    title: 'A hidden ocean',
    demo: 'angular',
    discovery: 'From Europa, Jupiter would span about 12 degrees at its equator, roughly 24 of our full Moons side by side. Switch between that width and the enlarged view. Notice how tiny the other moons become.',
    line: 'Look down at the ridges, then up at Jupiter. Tidal heating may help keep an ocean of water liquid beneath Europa’s ice. We started at a sea under an orange sky and ended above a sea hidden from sight.',
    source: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/',
  },
] as const;

export const starts = {
  'impossible-worlds':'impossible',
  'human-footprint':'footprint',
  'long-way-home':'home',
  'standing-in-shadow':'shadow',
  'dance-of-moons':'dance',
  'ocean-worlds':'oceans',
  'life-of-rings':'rings',
  'outer-worlds':'start',
} as const;
export type Action = (typeof starts)[keyof typeof starts]
  | 'next' | 'previous' | 'pause' | 'resume' | 'finish' | 'repeat' | 'demonstrate';
export function startingRoute(action:Action) {
  return (Object.keys(starts) as (keyof typeof starts)[]).find(id=>starts[id]===action);
}
export const invitation =
  'Offer “start The Impossible Worlds” for a double sunrise and surprising planets. Offer “start The Human Footprint” to follow robots from Mars to interstellar space. Offer “start The Long Way Home” to travel from Neptune to the visitor’s sky. Offer “start Standing in the Shadow” for one eclipse from Earth, space and Tycho. Offer “start The Ocean Worlds” to explore Enceladus, Titan and Europa. Offer “start the Outer Worlds journey” for a visitor-paced trip from Titan through Saturn’s rings to Jupiter and Europa. For a hands-on investigation of tides offer “start the Dance of the Moons”. For Saturn’s rings offer “start the Life and Death of Rings”.';
export function journeyRequest(text: string, active: boolean): Action | undefined {
  const q = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you) )?(?:please )?/, '');
  if (/^(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?impossible worlds(?: journey| tour)?$/.test(q))
    return 'impossible';
  if (/^(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?human footprint(?: journey| tour)?$/.test(q))
    return 'footprint';
  if (
    /^(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?ocean worlds(?: journey| tour)?$/.test(
      q,
    )
  )
    return 'oceans';
  if (
    /^(?:start|begin|restart|show me|take me (?:on|through)) (?:the |a |an )?outer worlds(?: journey| tour)?$/.test(
      q,
    )
  )
    return 'start';
  if (
    /^(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?dance of (?:the )?moons(?: journey| tour)?$/.test(
      q,
    )
  )
    return 'dance';
  if (
    /^(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?(?:life and death of (?:saturn['’]s )?rings(?: journey| tour)?|rings journey|saturn['’]s rings tour)$/.test(
      q,
    )
  )
    return 'rings';
  if (/^(?:(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?|take me the )long way home(?: journey| tour)?$/.test(q))
    return 'home';
  if (/^(?:start|begin|restart|show me|take me (?:on|through)) (?:the )?standing in the shadow(?: journey| tour)?$/.test(q))
    return 'shadow';
  if (!active) return;
  if (/^(?:show me this (?:step|stop)|try (?:this|the) experiment|run (?:the |this )?demonstration)$/.test(q))
    return 'demonstrate';
  if (/^(?:next stop|next chapter|continue (?:the )?(?:journey|tour)|take me to the next stop)$/.test(q))
    return 'next';
  if (/^(?:previous stop|last stop again|go back one stop)$/.test(q)) return 'previous';
  if (/^pause (?:the )?(?:journey|tour|guide)$/.test(q)) return 'pause';
  if (/^(?:resume|return to|rejoin) (?:the )?(?:journey|tour)$/.test(q)) return 'resume';
  if (/^(?:end|stop|finish|leave|exit) (?:the )?(?:journey|tour)$/.test(q)) return 'finish';
  if (/^(?:repeat (?:this|the) (?:stop|chapter)|tell me about this stop)$/.test(q)) return 'repeat';
}
export function destination(index: number, action: Action, count: number = stops.length) {
  if (startingRoute(action)) return 0;
  if (action === 'finish' || index < 0) return -1;
  if (action === 'previous') return Math.max(0, index - 1);
  if (action === 'next') return index + 1 === count ? -1 : index + 1;
  return index;
}
