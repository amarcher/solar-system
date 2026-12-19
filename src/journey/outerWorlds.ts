// Each beat names a view the visitor can also explore independently.
export const stops = [
  {
    scene: 'kraken',
    title: 'Kraken Mare',
    line: 'Watch the light break across the waves. On Titan, methane can fall as rain. Water here freezes hard as rock. This imagined shore is on a real sea of liquid hydrocarbons.',
    source: 'https://science.nasa.gov/saturn/moons/titan/facts/',
  },
  {
    scene: 'ice',
    title: 'Saturn’s rings',
    line: 'On Titan, ice can form the ground. Here, pieces of water ice orbit freely. Descend to the edge and watch the inner pieces slip ahead. We’ve sped up their drift twenty times.',
    source: 'https://science.nasa.gov/mission/cassini/faq/',
  },
  {
    scene: 'resonance',
    title: 'Jupiter’s rhythm',
    line: 'Follow Ganymede, the outermost of these three moons. In one of its laps, Europa goes around twice and Io goes around four times. Their repeated gravitational tugs help keep this rhythm.',
    source: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/',
  },
  {
    scene: 'tide-lineup',
    title: 'A tide in solid rock',
    line: 'Compare the outlines. As each moon’s distance from Jupiter changes, its tidal bulge changes too. We’ve exaggerated the flexing. Inside Io, that repeated squeeze generates heat that powers volcanoes.',
    source: 'https://science.nasa.gov/jupiter/jupiter-moons/io/facts/',
  },
  {
    scene: 'europa',
    title: 'A hidden ocean',
    line: 'Look down at the ridges, then up at Jupiter. Tidal heating may help keep an ocean of water liquid beneath Europa’s ice. We started at a sea under an orange sky and ended above a sea hidden from sight.',
    source: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/',
  },
] as const;
export type Stop = (typeof stops)[number]['scene'];
export type Action = 'start' | 'next' | 'previous' | 'pause' | 'resume' | 'finish' | 'repeat';
export const invitation =
  'Offer “start the Outer Worlds journey” for a visitor-paced trip from Titan through Saturn’s rings to Jupiter and Europa.';
export function journeyRequest(text: string, active: boolean): Action | undefined {
  const q = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you) )?(?:please )?/, '');
  if (
    /^(?:start|begin|restart|show me|take me (?:on|through)) (?:the |a |an )?outer worlds(?: journey| tour)?$/.test(
      q,
    )
  )
    return 'start';
  if (!active) return;
  if (/^(?:next stop|next chapter|continue (?:the )?(?:journey|tour)|take me to the next stop)$/.test(q))
    return 'next';
  if (/^(?:previous stop|last stop again|go back one stop)$/.test(q)) return 'previous';
  if (/^pause (?:the )?(?:journey|tour|guide)$/.test(q)) return 'pause';
  if (/^(?:resume|return to|rejoin) (?:the )?(?:journey|tour)$/.test(q)) return 'resume';
  if (/^(?:end|stop|finish|leave|exit) (?:the )?(?:journey|tour)$/.test(q)) return 'finish';
  if (/^(?:repeat (?:this|the) (?:stop|chapter)|tell me about this stop)$/.test(q)) return 'repeat';
}
export function destination(index: number, action: Action) {
  if (action === 'start') return 0;
  if (action === 'finish' || index < 0) return -1;
  if (action === 'previous') return Math.max(0, index - 1);
  if (action === 'next') return index + 1 === stops.length ? -1 : index + 1;
  return index;
}
