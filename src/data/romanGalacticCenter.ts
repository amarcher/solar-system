import { galacticToEquatorial } from '../astronomy/celestialCoordinates';

/**
 * Roman Space Telescope's first-light mosaic of the Milky Way's centre
 * (released 7 December 2026), placed on the sky by matching 90 of its stars
 * to 2MASS (0.38 px rms in this 1809 x 2000 rendition, about 2 arcseconds).
 * Recipe and source hash: docs/assets/roman-galactic-center.md.
 */
export const ROMAN_GALACTIC_CENTER = {
  texturePath: '/textures/roman/galactic_center_2k.jpg',
  width: 1809,
  height: 2000,
  /** Galactic l, b of Sgr A* in degrees; the affine below is relative to it. */
  sgrAGalactic: [-0.055752, -0.046159] as const,
  /** x = a0 + a1*dl + a2*db; y = a3 + a4*dl + a5*db (pixels, y down from the top). */
  affine: [714.5372, 607.6421, 6.0555, 1247.2955, -6.3588, 607.5992] as const,
  credit: 'NASA, STScI, Caltech/IPAC',
  sourceUrl: 'https://science.nasa.gov/asset/roman/galactic-center/',
} as const;

/** Image pixel (x right, y down) to galactic longitude/latitude in degrees. */
export function romanPixelToGalactic(x: number, y: number): [number, number] {
  const [a0, a1, a2, a3, a4, a5] = ROMAN_GALACTIC_CENTER.affine;
  const det = a1 * a5 - a2 * a4;
  const dx = x - a0;
  const dy = y - a3;
  const [l0, b0] = ROMAN_GALACTIC_CENTER.sgrAGalactic;
  return [l0 + (a5 * dx - a2 * dy) / det, b0 + (a1 * dy - a4 * dx) / det];
}

/** Image pixel to J2000 RA/Dec in degrees. */
export function romanPixelToEquatorial(x: number, y: number): [number, number] {
  const [l, b] = romanPixelToGalactic(x, y);
  return galacticToEquatorial(l, b);
}
