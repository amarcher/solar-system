import type { NewsItem } from '../../voice/news';

// Unchanged NASA/JPL-Caltech/ASU triptych. These are separate swaths.
// https://www.nasa.gov/wp-content/uploads/2026/12/1-odyssey-triptych-1.jpg
export const odysseyReport: NewsItem = {
  title: 'Mars Odyssey’s final views of Mars include Gale Crater',
  link: 'https://www.nasa.gov/missions/odyssey/nasa-odysseys-final-images-of-mars-show-cratered-landscape/',
  published: '2026-12-21',
  archived: 'odyssey',
  excerpt: 'Three of Odyssey’s last views show Mars from orbit. In the middle strip, look from the rim of Gale Crater at the top toward Mount Sharp below. Curiosity explored this crater beyond the edge of the frame.',
};
export const odyssey = {
  instrument: 'themis',
  label: 'Mars Odyssey · THEMIS',
  src: '/scenes/odyssey.jpg',
  source: odysseyReport.link,
  credit: 'NASA/JPL-Caltech/ASU · Mars Odyssey · THEMIS · 2026',
} as const;

// Image fractions, measured from the top left of the published JPEG.
export const odysseySpots = {
  rim: { x: .51, y: .16, name: 'Gale Crater rim' },
  mountain: { x: .434, y: .825, name: 'Mount Sharp' },
  dunes: { x: .904, y: .438, name: 'Bright dunes' },
  crater: { x: .168, y: .177, name: 'Left crater' },
};
export type OdysseySpot = keyof typeof odysseySpots;
export type OdysseyFocus = OdysseySpot | 'full';
export const odysseyOffer = 'Offer “show me the final images” for Odyssey’s three orbital views of Mars.';
export const odysseyBridge = 'This earlier panorama shows the same crater from the ground. Curiosity’s location is outside the Odyssey strip. Offer “back to Odyssey”.';
export const odysseyBrief = 'Mars Odyssey’s THEMIS images. Three separate strips. Gale Crater’s rim is at the top of the middle strip and Mount Sharp is at the bottom. The bright patch in the right crater is a dune field. Brightness in a thermal image does not tell us the sand’s visible color. The images preceded safe mode on November 6, 2026. The mission ended December 7. NASA published the images December 21. Curiosity’s position is outside the frame. Offer “find Mount Sharp”, “show the dunes” or “show me the view from the ground” for an earlier Curiosity panorama in Gale Crater. ' + odyssey.credit + ' ' + odyssey.source;

export function odysseyCommand(message: string, context: boolean): OdysseyFocus | 'rover' | undefined {
  const q = message.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/’/g,"'")
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  const subject = q.replace(/^(?:show|open|see|find|visit|take|zoom in on|go to|look at) (?:me |us )?(?:to )?/, '').replace(/^the /, '');
  if (/^(?:mars )?odyssey(?:'s)? (?:last |final )?(?:mars )?(?:images|photos|pictures|views)(?: of mars)?$/.test(subject)) return 'full';
  if (!context) return;
  if (/^back to (?:mars )?odyssey$/.test(q) || q==='zoom out' || q==='pull back') return 'full';
  if (/^(?:the )?(?:full |final |last |all three )?(?:images?|photos?|pictures?|triptych)$/.test(subject)) return 'full';
  if (/^(?:mount sharp|bottom of the middle strip)$/.test(subject)) return 'mountain';
  if (/^(?:gale(?: crater)?(?: rim)?|rim|crater rim)$/.test(subject)) return 'rim';
  if (/^(?:(?:bright |sand )?dunes|bright patch|right crater)$/.test(subject)) return 'dunes';
  if (subject === 'left crater') return 'crater';
  if (/^(?:curiosity(?:'s)?(?: panorama| view)?|(?:view from (?:the )?)?(?:ground|surface)|rover panorama)$/.test(subject)) return 'rover';
}
