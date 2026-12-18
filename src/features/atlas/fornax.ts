import { fornaxReport } from '../../data/fornax';

// STScI AVM TAN metadata in the uncropped release, FITS pixel centers.
// https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M90ZZTSTZEH4SZN6SVCJZVN4.jpg
const width = 30237;
const height = 19976;
export const fornax = {
  telescope: 'Roman',
  label: 'Fornax A · Roman',
  ra: 50.6476631048,
  dec: -37.1624376742,
  width: (360 / Math.PI) * Math.atan((((width * 0.11) / 7200) * Math.PI) / 180),
  ratio: height / width,
  roll: (-57.00555 * Math.PI) / 180,
  src: '/scenes/fornax-a.webp',
  source: fornaxReport.link,
  credit: 'NASA, STScI, Caltech/IPAC',
};
// Shift the plane and the camera together. AVM uses a bottom-left origin.
export const fornaxOffset = {
  x: 0.5 - (13275 - 0.5) / width,
  y: (12243 - 0.5 - height / 2) / width,
};
export const fornaxBrief =
  'Roman recorded light through several filters, shown in assigned colors. Faint stellar streams surround Fornax A. The smaller spiral is NGC 1317. Offer “find Fornax A” or “find the spiral”.';
export const fornaxProcessing =
  'Processing by Alyssa Pagan, Joseph DePasquale, Robert Hurt, Dario Fadda and Maxime Rizzo.';
export const fornaxSpan = 0.64;
// Bright centers on NASA’s 7559 by 4994 rendition, in image widths.
function core(x: number, y: number, name: string, brief: string) {
  return { x: (x + 0.5) / 7559 - 0.5, y: ((y + 0.5) / 4994 - 0.5) * fornax.ratio, name, brief };
}
export const fornaxSpots = [
  core(
    3538,
    2279,
    'Fornax A',
    'Fornax A, also called NGC 1316, is the larger galaxy. Look for the dark dust near its bright center.',
  ),
  core(2784, 1873, 'NGC 1317', 'NGC 1317 is the smaller spiral. Trace its arms around the bright center.'),
];
export function fornaxRequest(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '');
  const name = q.match(
    /^(?:please )?(?:find|locate|show me|point out|where is|zoom in on) (?:the )?(.+)$/,
  )?.[1];
  if (!name) return;
  if (/^(?:fornax a|ngc ?1316|larger galaxy|dusty core)$/.test(name)) return 0;
  if (/^(?:ngc ?1317|smaller galaxy|spiral(?: galaxy)?)$/.test(name)) return 1;
}

// Native pixels from the same release as the wide plate. See docs/assets/fornax-a.md.
export const fornaxTiles = {
  field: [width, height],
  tile: [2560, 2304],
  regions: [
    { src: '/scenes/fornax-core.webp', transform: [1, 0, 12864, 7968] },
    { src: '/scenes/fornax-spiral.webp', transform: [1, 0, 9856, 6336] },
  ],
} as const;
