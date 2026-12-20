import { galleryRequest } from '../features/pilot/nearby';
import { gallery } from '../journey/gallery';
export { gallery };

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
