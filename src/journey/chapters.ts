import type { Chapter, Stop } from './routes';

// Short, distinct destinations for the filmstrip and spoken itinerary.
// The narrative title can be a question and may not name the world.
export const destinations: Record<Stop, string> = {
  kraken: 'Kraken Mare on Titan',
  ice: 'Inside Saturn’s rings',
  resonance: 'Jupiter’s orbital rhythm',
  'tide-lineup': 'Tides in rock',
  'io-flex': 'Io’s changing shape',
  'io-heat': 'Io’s lava lake',
  'europa-flex': 'Europa’s pull',
  europa: 'Europa’s ice',
  'europa-ocean': 'Europa’s ocean',
  plumes: 'Enceladus’s geysers',
  'enceladus-ocean': 'Enceladus’s ocean',
  'shadow-earth': 'Eclipse from Earth',
  'shadow-space': 'Eclipse from space',
  'shadow-tycho': 'Eclipse from Tycho',
  'ring-wide': 'A moon near Saturn',
  'ring-close': 'Moon breakup',
  'ring-pan': 'Pan’s wakes',
  'ring-rain': 'Ring rain',
  'home-neptune': 'Neptune',
  'home-uranus': 'Uranus',
  'home-saturn': 'Saturn',
  'home-jupiter': 'Jupiter',
  'home-earth': 'Earth',
  'home-sky': 'Local sky',
  dawn: 'Mercury’s sunrise',
  descent: 'Venus’s atmosphere',
  inside: 'Inside Jupiter',
  seasons: 'Uranus’s seasons',
  encounter: 'Triton',
  perseverance: 'Perseverance',
  curiosity: 'Curiosity',
  huygens: 'Huygens',
  bennu: 'Bennu',
  voyager: 'Voyager',
};

const numbers = ['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
const ordinals = ['zeroth','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
const clean = (text: string) => text.toLowerCase().replace(/[’']/g, '').replace(/[,.!?]/g, ' ').replace(/\s+/g,' ').trim();

export function chapterRequest(message: string, stops: readonly Chapter[], index: number) {
  if (!stops[index]) return;
  const q = clean(message)
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you) )?(?:please )?/, '')
    .replace(/ please$/, '');
  const describe = (i: number) => (i + 1) + '. ' + destinations[stops[i].scene];
  const stay = (line: string) => 'Answer in place. ' + line;
  if (/^(?:whats next|what is next|where (?:are we going|do we go) next|whats the next (?:stop|chapter))$/.test(q))
    return stay(index + 1 < stops.length ? 'Next stop is ' + describe(index + 1) + '.' : 'This is the final stop.');
  if (/^(?:(?:list|name|what are|tell me) (?:all )?(?:the |our )?(?:stops|chapters)|where (?:are we|am i) (?:on|in) (?:the |this )?(?:tour|journey))$/.test(q))
    return stay('Bookmark at stop ' + (index + 1) + '. ' + stops.map((_, i) => describe(i)).join(', ') +
      '. Offer a jump by number. Wait for the visitor to choose.');
  // Require explicit intent. A question about a chapter or the verb
  // “stop” must never start a trip.
  const request = /^(?:go to|jump to|skip to|take me to|go back to|return to|show me) (?:the )?(.+)$/.exec(q)?.[1];
  if (!request) return;
  const number = /^(?:stop|chapter) (?:number )?(\d+|\w+)$/.exec(request)?.[1];
  const ordinal = /^(\w+) (?:stop|chapter)$/.exec(request)?.[1];
  let target: number;
  if (number && (/^\d+$/.test(number) || numbers.includes(number))) {
    target = (/^\d+$/.test(number) ? Number(number) : numbers.indexOf(number)) - 1;
  } else if (ordinal && ['last','final'].includes(ordinal)) {
    target = stops.length - 1;
  } else if (ordinal && ordinals.includes(ordinal)) {
    target = ordinals.indexOf(ordinal) - 1;
  } else {
    // Keep ordinary planet requests with the navigation tools.
    const title = /^(?:chapter|stop) (?:called )?(.+)$/.exec(request)?.[1];
    if (!title) return;
    target = stops.findIndex(s => clean(s.title) === title || clean(destinations[s.scene]) === title);
    if (target < 0) return;
  }
  return stops[target] ? target : stay('There are ' + stops.length + ' stops. Ask which one they want.');
}
