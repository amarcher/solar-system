// Match the overview by its canonical URL. A passing mention of Roman
// in another story doesn't mean the same observations are available.
export const romanFirst = {
  link: 'https://www.nasa.gov/news-release/nasa-releases-first-images-from-nancy-grace-roman-space-telescope/',
  published: '2026-12-07',
  title: 'Roman’s first views of the universe',
  excerpt:
    'NASA released seven views. Explore five wide-field images here, then watch Roman’s coronagraph dim the glare of a nearby star.',
};

export const romanViews = [
  { id: 'roman-orion', label: 'Orion Nebula', src: '/scenes/roman-orion-preview.jpg' },
  { id: 'galactic-center', label: 'Milky Way core', src: '/scenes/galactic-center.webp' },
  { id: 'fornax-a', label: 'Fornax A', src: '/scenes/fornax-preview.webp' },
  { id: 'abell-3128', label: 'Abell 3128', src: '/scenes/abell/preview.webp' },
  { id: 'lmc', label: 'Large Magellanic Cloud', src: '/scenes/lmc-preview.webp' },
  { id: 'beta-carinae', label: 'Beta Carinae', src: '/scenes/beta-carinae.mp4#t=0.15' },
] as const;
export type RomanView = (typeof romanViews)[number]['id'];

export const romanChoices =
  'Six of the seven release views are available here. In order, five Roman images of Orion, the Milky Way core, Fornax A, Abell 3128 and the Large Magellanic Cloud, then the Beta Carinae coronagraph video. Offer a choice. Say “open the second image” or “play the video”. Wait for a selection.';

function command(message: string) {
  return message
    .toLowerCase()
    .trim()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:please )?(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
}

export function requestsRomanViews(message: string) {
  return /^(?:show(?: me| us)?|see|open|explore|browse) (?:the )?(?:roman(?:'s)? first (?:images|pictures|views)|first (?:images|pictures|views) from roman)$/.test(
    command(message),
  );
}

// This grammar is active only while choosing from this one story.
export function romanChoice(message: string): RomanView | 'list' | undefined {
  const text = command(message);
  if (
    /^(?:what (?:can i see|are the choices)|(?:show|list)(?: me| us)? (?:the )?(?:images|views|choices|picture|image|photo))$/.test(
      text,
    )
  )
    return 'list';
  const subject = text.replace(/^(?:show(?: me| us)?|open|play|watch|see|explore) /, '').replace(/^the /, '');
  if (/^(?:video|clip|coronagraph(?: sequence| video)?|beta carinae)$/.test(subject)) return 'beta-carinae';
  if (/^(?:orion|orion nebula)$/.test(subject)) return 'roman-orion';
  if (/^(?:galactic cent(?:er|re)|milky way(?: core| cent(?:er|re))?)$/.test(subject))
    return 'galactic-center';
  if (/^fornax(?: a)?$/.test(subject)) return 'fornax-a';
  if (/^(?:large magellanic cloud|lmc)$/.test(subject)) return 'lmc';
  if (/^abell ?3128$/.test(subject)) return 'abell-3128';
  const ordinal = subject
    .replace(/^(?:image|view|number|picture) /, '')
    .replace(/ (?:image|picture|view|one)$/, '');
  const positions = [
    ['first', 'one', '1'],
    ['second', 'two', '2'],
    ['third', 'three', '3'],
    ['fourth', 'four', '4'],
    ['fifth', 'five', '5'],
    ['sixth', 'six', '6'],
  ];
  const index = positions.findIndex((words) => words.includes(ordinal));
  return romanViews[index]?.id;
}
