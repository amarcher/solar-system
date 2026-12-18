// The crop's AVM header is position-only. Registration, measured transforms
// and a check against Gaia DR3 are documented in docs/assets/abell-3128.md.
export const abell = {
  telescope: 'Roman',
  label: 'Abell 3128 · Roman',
  ra: 52.671116,
  dec: -52.575943,
  width: 0.865022,
  ratio: 3322 / 7159,
  roll: (-75.46 * Math.PI) / 180,
  src: '/scenes/abell/cluster.webp',
  source:
    'https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-cosmic-confetti-sprinkled-in-distant-galaxy-cluster/',
  credit: 'NASA, Caltech/IPAC, STScI',
};
export const abellProcessing =
  'Processing by Robert Hurt, Alyssa Pagan, Joseph DePasquale, Dario Fadda, Vihang Mehta and Maxime Rizzo.';
export const abellBrief =
  'Roman’s infrared view of Abell 3128 was released on December 7, 2026. The cluster is about 800 million light-years away. Some galaxies in the frame are far behind it. Offer “find the gravitational lens” or “show me the jellyfish galaxy”.';

// Similarity in raster coordinates, x right and y down. Both NASA details
// have 1200 × 675 pixels. Compose with the 50% → cropped 25% transform.
function region(
  name: string,
  file: string,
  a: number,
  b: number,
  tx: number,
  ty: number,
  u: number,
  v: number,
  brief: string,
) {
  const scale = 0.51669;
  const x = scale * (a * u - b * v + tx) - 142.54;
  const y = scale * (b * u + a * v + ty) - 1035.97;
  return {
    name,
    src: '/scenes/abell/' + file + '.jpg',
    brief,
    transform: [scale * a, scale * b, scale * tx - 142.54, scale * ty - 1035.97] as const,
    x: x / 7159 - 0.5,
    y: (y - 1661) / 7159,
  };
}
export const abellSpots = [
  region(
    'Gravitational lens',
    'lens',
    0.330370455,
    0.14128709,
    5252.84676,
    5224.11681,
    604,
    334,
    'Look for a thin blue arc beside the amber galaxy. The galaxy bends light from another galaxy farther away. Both lie beyond Abell 3128.',
  ),
  region(
    'Jellyfish galaxy',
    'jellyfish',
    0.314822244,
    -0.250289715,
    6317.67782,
    4170.15706,
    476,
    256,
    'Look for wisps trailing from one side of this spiral. Stars can form in gas stripped from a galaxy as it travels through hot cluster gas.',
  ),
];
export function abellRequest(message: string) {
  const subject = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .match(
      /^(?:(?:can|could) (?:we|you) )?(?:please )?(?:where is|where['’]s|locate|mark|find|show (?:me|us)|see|point out|zoom in on) (?:the |that )?(.+)$/,
    )?.[1];
  if (!subject) return;
  if (/^(?:gravitational lens(?:ing)?|lens|blue arc)$/.test(subject)) return 0;
  if (/^jellyfish(?: galaxy)?$/.test(subject)) return 1;
}
