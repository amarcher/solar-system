export const angelReport = {
  title: 'The Celestial Snow Angel in Cygnus',
  link: 'https://science.nasa.gov/image-article/apod-2026-december-25-star-forming-region-s106-the-celestial-snow-angel/',
  published: '2026-12-25',
  excerpt:
    'A young star gives S106 its wings. NASA featured a Hubble and Subaru composite. Explore the same nebula here in a separate Hubble image released in 2011.',
};

// TAN reference grid in the original AVM metadata. See docs/assets/s106.md.
export const angel = {
  telescope: 'Hubble',
  label: 'S106 · Hubble',
  ra: 306.858585996,
  dec: 37.3776090512,
  width: 4356 * 1.09923571951e-5,
  ratio: 3202 / 4356,
  roll: (-72.24 * Math.PI) / 180,
  src: '/scenes/heic1118a.jpg',
  source: 'https://esahubble.org/images/heic1118a/',
  credit: 'NASA & ESA',
};
export const angelOffer =
  'Offer “show me the image” for a separate Hubble view from 2011. The December 2026 feature combines Hubble and Subaru data.';
export const angelBrief =
  'Hubble’s 2011 view of S106 in Cygnus. A belt of dust and gas around the young star S106 IR squeezes the middle of the nebula. Hot gas expands on either side, forming two wings. Blue represents glowing hydrogen.';
export const angelGuide = 'Offer “find the young star” or “show me the right wing”.';
export const angelSpots = [
  {
    name: 'Dusty waist',
    x: 0.439 - 0.5,
    y: (0.54 - 0.5) * angel.ratio,
    brief:
      'Look where the wings meet. The ring shows the dusty region hiding the young star S106 IR, roughly where the gas is pinched tight.',
  },
  {
    name: 'Right wing',
    x: 0.67 - 0.5,
    y: (0.51 - 0.5) * angel.ratio,
    brief:
      'Follow the blue ripples out from the narrow waist. Radiation from the star makes hydrogen glow. Hubble’s image maps that light to blue.',
  },
];

export function angelRequest(message: string) {
  const target = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '')
    .replace(/^(?:where is|find|locate|see|show (?:me|us)|point out|zoom in on) (?:the )?/, '');
  if (/^(?:(?:young |baby |hidden |central )?star|s ?106 ir|(?:dusty )?waist)$/.test(target)) return 0;
  if (/^(?:right|blue|right-hand) wing$/.test(target)) return 1;
}
