// STScI 2026-210a, ICRS TAN. The FITS origin is at bottom left.
// Keep the original reference pixel when projecting the downsampled image.
const width = 52205,
  height = 31171;
export const lmc = {
  telescope: 'Roman',
  label: 'Large Magellanic Cloud · Roman',
  ra: 80.1214985384,
  dec: -69.4588501401,
  width: (360 / Math.PI) * Math.atan((width * 0.11 * Math.PI) / 1296000),
  ratio: height / width,
  roll: (-82.345232 * Math.PI) / 180,
  src: '/scenes/lmc.webp',
  source: 'https://science.nasa.gov/asset/roman/large-magellanic-cloud/',
  credit:
    'NASA, STScI, Caltech/IPAC · Joseph DePasquale, Alyssa Pagan, Robert Hurt, Dario Fadda and Maxime Rizzo',
};
export const lmcOffset = { x: 0.5 - (27988 - 0.5) / width, y: (13338 - 0.5 - height / 2) / width };
export const lmcSpan = 0.74;
export const lmcBrief =
  'This is the central bar of a satellite galaxy about 163,000 light-years away in Dorado. Roman observed it on November 9–10, 2026. The mosaic was released December 7. Colors represent filters.';
export const lmcGuide = lmcBrief + ' Offer “find the star cluster” or “show me the S-shaped nebula”.';
export const lmcTiles = {
  field: [13051, 7793],
  tile: [1536, 1200],
  regions: [
    { src: '/scenes/lmc-cluster.webp', transform: [1, 0, 6818, 5128] },
    { src: '/scenes/lmc-nebula.webp', transform: [1, 0, 8132, 4920] },
  ],
} as const;
export const lmcSpots = lmcTiles.regions.map(({ transform }, i) => ({
  x: (transform[2] + 768) / 13051 - 0.5,
  y: ((transform[3] + 600) / 7793 - 0.5) * lmc.ratio,
  name: i ? 'S-shaped nebula' : 'NGC 1916',
  brief: i
    ? 'LHA 120-N 119 is a star-forming region. Follow the curved rims of glowing gas that make up the S.'
    : 'The bright knot is the star cluster NGC 1916. Look toward its edges to pick out individual stars.',
}));
export function lmcRequest(text: string) {
  const q = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/^(?:show(?: me| us)?|find|locate|point out|where is|zoom in on) (?:the )?/, '');
  if (/^(?:(?:star |globular )?cluster|ngc ?1916)$/.test(q)) return 0;
  if (/^(?:(?:s[- ]shaped )?nebula|(?:lha 120[- ]?)?n ?119)$/.test(q)) return 1;
}
