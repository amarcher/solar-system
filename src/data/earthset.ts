// NASA ART002E009288. Full frame resized to 3840 × 2560 for 4K texture limits.
// https://www.nasa.gov/wp-content/uploads/2026/04/art002e009288orig-1.jpg
export const earthsetReport = {
  archived: 'earthset',
  title: 'Moon Joy brings Artemis II to Orlando',
  link: 'https://www.nasa.gov/news-release/nasa-moon-joy-exhibit-shares-artemis-ii-with-orlando-travelers/',
  published: '2026-12-21',
  excerpt:
    'The Artemis II astronauts picked photographs and shared their memories of the flight for Moon Joy, a NASA exhibit at Orlando International Airport. What did it feel like to see Earth disappear behind the Moon?',
};
export const earthset = {
  instrument: 'artemis-ii',
  label: 'Earthset · Artemis II',
  src: '/scenes/earthset.jpg',
  source: 'https://www.nasa.gov/image-article/earthset/',
  credit: 'NASA · Artemis II crew · 6 April 2026',
} as const;
export const earthsetSpots = {
  earth: { x: 0.46, y: 0.48, name: 'Crescent Earth' },
  horizon: { x: 0.627, y: 0.63, name: 'Lunar horizon' },
  craters: { x: 0.344, y: 0.855, name: 'Impact craters' },
};
export const earthsetOffer =
  'Offer “show me Earthset”, a related Artemis II photograph. Do not claim it was selected for the exhibit.';
export const earthsetNotes =
  'Watch where the bright tip of Earth meets the lunar horizon. As Orion flew around the Moon, the Moon blocked more and more of the crew’s view of home. The crescent comes from sunlight illuminating just part of the side of Earth facing the crew.';
export const earthsetBrief =
  'Earthset, a photograph from Orion during the lunar flyby. ' +
  earthsetNotes +
  ' Offer “zoom in on Earth”, “find the horizon”, “show the craters” or “full photo”. ' +
  earthset.credit +
  ' ' +
  earthset.source;

export function earthsetCommand(
  message: string,
  viewing: boolean,
): keyof typeof earthsetSpots | 'full' | undefined {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '')
    .replace(/^(?:show|open|see|explore|find|locate|zoom in on|look at) (?:me |us )?/, '')
    .replace(/^the /, '');
  if (
    /^(?:earth ?set(?: (?:photo|image))?|artemis (?:ii|2|two) (?:earth ?set|photo|photograph|image))$/.test(q)
  )
    return 'full';
  if (!viewing) return;
  if (/^(?:full (?:image|photo|view)|zoom out|pull back)$/.test(q)) return 'full';
  if (/^(?:earth|crescent(?: earth)?)$/.test(q)) return 'earth';
  if (/^(?:lunar )?horizon$/.test(q)) return 'horizon';
  if (/^(?:(?:impact|lunar) )?craters?$/.test(q)) return 'craters';
}
