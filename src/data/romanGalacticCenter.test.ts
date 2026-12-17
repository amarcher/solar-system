import { describe, expect, it } from 'vitest';
import { ROMAN_GALACTIC_CENTER, romanPixelToEquatorial, romanPixelToGalactic } from './romanGalacticCenter';

describe('Roman galactic-centre placement', () => {
  it('puts Sgr A* on the glowing core of the image', () => {
    const [a0, , , a3] = ROMAN_GALACTIC_CENTER.affine;
    const [ra, dec] = romanPixelToEquatorial(a0, a3);
    expect(ra).toBeCloseTo(266.41683, 3);
    expect(dec).toBeCloseTo(-29.00781, 3);
    // Independently, the warmest blurred region of the image sits at about (718, 1254).
    expect(Math.hypot(a0 - 718, a3 - 1254)).toBeLessThan(10);
  });

  it('spans the field NASA describes, with the galactic plane running across', () => {
    const { width, height } = ROMAN_GALACTIC_CENTER;
    const [lLeft] = romanPixelToGalactic(0, height / 2);
    const [lRight] = romanPixelToGalactic(width, height / 2);
    const [, bTop] = romanPixelToGalactic(width / 2, 0);
    const [, bBottom] = romanPixelToGalactic(width / 2, height);
    // 97,501 x 107,819 Roman pixels at 0.11 arcsec is 2.98 x 3.29 degrees.
    expect(lRight - lLeft).toBeCloseTo(2.98, 1);
    expect(bBottom - bTop).toBeCloseTo(3.29, 1);
  });
});
