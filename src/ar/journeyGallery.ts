import { chapters, title } from '../features/dot/model';
import { galleryRequest } from '../features/pilot/nearby';
import { routes, type RouteId } from '../journey/routes';

// Read across each row, the same order used for spoken selections.
// Keep the standalone Voyager story on its own timeline.
const covers = {
  'outer-worlds': [
    'kraken.webp',
    'Start on Titan’s shores, then explore Saturn’s rings and Jupiter’s moons.',
  ],
  'ocean-worlds': ['ocean-worlds.jpg', 'Look for water under the ice of Enceladus and Europa.'],
  'life-of-rings': ['ring-rain.jpg', 'See how gravity shapes Saturn’s rings, from a breakup to ring rain.'],
  'dance-of-moons': [
    'io-flex.webp',
    'Follow Jupiter’s moons and experiment with the forces that stretch Io.',
  ],
  'standing-in-shadow': ['copper-moon.webp', 'Watch one lunar eclipse from Earth, space and the Moon.'],
  'impossible-worlds': [
    'mercury-dawn.jpg',
    'Catch two sunrises in one morning on Mercury, then visit four more worlds.',
  ],
  'human-footprint': [
    'perseverance.webp',
    'Find the rover tracks on Mars and follow robots all the way to Voyager.',
  ],
  'long-way-home': ['neptune-pass.jpg', 'Follow sunlight from Neptune back to a night sky on Earth.'],
  pale: ['pale.jpg', 'Find Earth in Voyager’s photograph, then trace the journey that made it possible.'],
} satisfies Record<RouteId | 'pale', [string, string]>;

export const gallery = (Object.keys(covers) as (keyof typeof covers)[]).map((id) => {
  const [path, cue] = covers[id];
  const route = id === 'pale' ? { title, chapters } : routes[id];
  return { id, path, cue, title: route.title, count: route.chapters.length };
});

export const menuBrief =
  'Guided journeys, three rows from the upper left. ' +
  gallery.map((c) => c.title).join(', ') +
  '. Point to a picture, ask about one or say “open the second one”. Wait for a choice.';

const clean = (m: string) =>
  m
    .toLowerCase()
    .replace(/[,.!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');

export const browseJourneys = (message: string) =>
  /^(?:(?:show(?: me| us)?|see|open|browse|list|explore) (?:the |some |all |all the )?(?:guided )?(?:journeys|tours)|what (?:guided )?(?:journeys|tours) (?:are there|are available|do you have|can we take))$/.test(
    clean(message),
  );

export function gallerySelection(message: string, focus: number) {
  const q = clean(message);
  const named = /^(open|start|begin|play|choose|preview|tell me about|what is|what’s|what's) (.+)$/.exec(q);
  if (named) {
    const name = named[2].replace(/ (?:journey|tour)$/, '').replace(/^(?:the|a) /, '');
    const index = gallery.findIndex((c) => c.title.toLowerCase().replace(/^(?:the|a) /, '') === name);
    if (index >= 0)
      return { index, describe: !['open', 'start', 'begin', 'play', 'choose'].includes(named[1]) };
  }
  const result = galleryRequest(q.replace(/\b(?:journey|tour)\b/g, 'scene'), gallery.length, focus);
  if (result) return { index: result.index, describe: !!(result.preview || result.describe) };
}
