import { angel, angelBrief, angelGuide } from './snowAngel';
import { lmc, lmcOffset, lmcGuide, lmcSpan } from './lmc';
import { spiral, spiralBrief } from './spiral';
import { fornax, fornaxBrief, fornaxOffset, fornaxSpan } from './fornax';
import { romanOrion, orionBrief } from './romanOrion';
import { abell, abellBrief } from './abell';
import { supernovaRelease } from '../../data/supernova';
import { ROMAN_GALACTIC_CENTER as core, romanPixelToEquatorial } from '../../data/romanGalacticCenter';
import { equatorialToCartesian } from '../../astronomy/celestialCoordinates';
import { MathUtils, PlaneGeometry, Vector3, Euler, Quaternion } from 'three';

// ESA/Hubble heic0601a. North up, east left. Keep the mosaic center
// separate from the SIMBAD position of M42 within the frame.
export const orion = {
  telescope: 'Hubble',
  label: 'Orion · Hubble',
  roll: 0,
  ratio: 1,
  ra: 15 * (5 + 35 / 60 + 9.73 / 3600),
  dec: -(5 + 24 / 60 + 50.32 / 3600),
  width: 30.03 / 60,
  src: '/scenes/heic0601a.jpg',
  source: 'https://esahubble.org/images/heic0601a/',
  credit:
    'NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team',
};

export const orionPair = {
  ...orion, telescope: 'Both', label: 'Hubble  ·  Roman',
  credit: orion.credit + ' · Roman · ' + romanOrion.credit + ' · Aligned crops',
};
export const orionOffer = ' Offer “compare Hubble and Roman” to line up the same field in Orion.';
export function orionDivider(message: string) {
  const text = message.trim().toLowerCase().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:could|can|would) (?:we|you) /, '')
    .replace(/^please /, '');
  if (/^(?:center|centre|reset) (?:the )?divider$|^show (?:me )?both(?: sides| images)?$/.test(text)) return .5;
  const side = /^(?:show (?:me )?)?(?:(?:only|just) (roman|hubble)|(roman|hubble) only)$/.exec(text);
  if (side) return (side[1] ?? side[2]) === 'roman' ? 0 : 1;
}

export const orionComparison = 'Hubble and ground-based data on the left, Roman infrared on the right. Drag the divider across the dark dust lane. Infrared can reveal stars obscured by dust. Filters, assigned colors, dates and resolution differ. Do not infer motion or changes over time. Approximate registration. Offer “Roman only”, “Hubble only” or “center the divider”. ' + orion.source + ' ' + romanOrion.source;

// Fit to common stellar peaks in the released JPEGs. The 2D transform
// uses bottom-left texture coordinates. See docs/assets/roman-orion.md.
export const orionFit = { a:490.57407, b:282.12369, x:1020.75212, y:1033.71902 };
export const romanUv = `
vec2 romanUv(vec2 uv) {
  vec2 p = uv - .5;
  vec2 q = mat2(${orionFit.a},-${orionFit.b},${orionFit.b},${orionFit.a}) * p;
  return (q + vec2(${orionFit.x},2000.-${orionFit.y})) / vec2(1913.,2000.);
}
`;

// Approximate tangent plate from two Gaia DR3 reference stars. The
// supernova itself is an independent check. See docs/assets/sn2023ono.md.
export const supernova = {
  telescope: 'Hubble',
  label: 'SN 2023ono · Hubble',
  ra: 43.60761732,
  dec: -22.50306492,
  width: 0.018238015,
  ratio: 452 / 512,
  roll: 2.65506981,
  src: '/scenes/sn2023ono.jpg',
  source: supernovaRelease,
  credit: 'NASA, ESA, STScI, R. Foley (UCSC) · Processing by A. Pagan (STScI)',
};

// ESA/Hubble potm2612a AVM metadata. Published north is left of up,
// so the camera rolls clockwise relative to the north-up chart.
export const northern = {
  telescope: 'Hubble',
  label: 'Northern Coalsack · Hubble',
  ra: 308.6694902433923,
  dec: 40.877022755398364,
  width: 3943 * 1.3884272781920949e-5,
  ratio: 3801 / 3943,
  roll: MathUtils.degToRad(-11.08),
  src: '/scenes/potm2612a.jpg',
  source: 'https://esahubble.org/images/potm2612a/',
  credit: 'ESA/Hubble & NASA, R. Sahai',
};

// Approximate centers of the two heads measured on the release image.
// These are visual landmarks, not catalog positions.
export const globules = [
  { x: 195 / 640 - 0.5, y: 222 / 640 - northern.ratio / 2 },
  { x: 487 / 640 - 0.5, y: 425 / 640 - northern.ratio / 2 },
];

const roman = {
  telescope: 'Roman',
  label: 'Galactic center · Roman',
  src: core.texturePath,
  source: core.sourceUrl,
  credit: core.credit,
};
export function mosaicFor(id: string) {
  if (id === 's106') return angel;
  if (id === 'lmc') return lmc;
  if (id === 'fornax-a') return fornax;
  if (id === 'roman-orion') return romanOrion;
  if (id === 'orion-pair') return orionPair;
  if (id === 'abell-3128') return abell;
  if (id === 'northern-coalsack') return northern;
  if (id === 'ngc1365') return spiral;
  if (id === 'sn2023ono') return supernova;
  return id === 'galactic-center' ? roman : id === 'orion' ? orion : undefined;
}
export type Mosaic = typeof roman | typeof orion;

// Bend the Roman tessellation onto the celestial sphere. Galactic
// longitude runs rightward in the release, latitude runs down.
export function mosaicGeometry(image: Mosaic) {
  if ('width' in image) {
    const origin = image === lmc ? lmcOffset : image === fornax ? fornaxOffset : undefined;
    const side = 20 * Math.tan(MathUtils.degToRad(image.width / 2));
    return new PlaneGeometry(side, side * image.ratio)
      .translate(side * (origin?.x ?? 0), -side * (origin?.y ?? 0), 0)
      .rotateZ(image.roll)
      .applyQuaternion(new Quaternion().setFromEuler(rotation(image.ra, image.dec)))
      .translate(...equatorialToCartesian(image.ra, image.dec, 10));
  }
  const geometry = new PlaneGeometry(1, 1, 32, 32);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [ra, dec] = romanPixelToEquatorial(uv.getX(i) * core.width, (1 - uv.getY(i)) * core.height);
    position.setXYZ(i, ...equatorialToCartesian(ra, dec, 10));
  }
  return geometry;
}

function rotation(ra: number, dec: number) {
  return new Euler(MathUtils.degToRad(dec), MathUtils.degToRad(ra - 90), 0, 'YXZ');
}
export type Exposure = 'map' | 'loading' | 'photo' | 'error';
export function exposureBrief(state: Exposure, image?: Mosaic) {
  if (image === orionPair) {
    if (state === 'loading') return '[Sky map] Loading both Orion photographs. Wait for confirmation.';
    if (state === 'error') return 'The Orion comparison could not load. Offer the original photographs.';
    if (state === 'photo') return '[Sky map] ' + orionComparison;
    return '';
  }
  if (image === lmc) {
    if (state === 'loading') return '[Sky map] Loading the Large Magellanic Cloud mosaic.';
    if (state === 'error') return '[Sky map] Roman image unavailable. Only the direction is marked.';
    if (state === 'photo') return '[Sky map] ' + lmcGuide + ' Credit ' + lmc.credit + '. ' + lmc.source;
  }
  if (image === fornax) {
    if (state === 'loading') return '[Sky map] Loading Roman’s Fornax A image.';
    if (state === 'error') return '[Sky map] Fornax A image unavailable. Its direction is marked.';
    if (state === 'photo') return '[Sky map] ' + fornaxBrief + ' Credit ' + fornax.credit + '. ' + fornax.source;
  }
  if (image === romanOrion) {
    if (state === 'loading') return '[Sky map] Loading the Roman Orion Nebula mosaic.';
    if (state === 'error') return '[Sky map] Roman image unavailable. The Orion Nebula direction is mapped.';
    if (state === 'photo') return '[Sky map] ' + orionBrief + orionOffer + ' Credit ' + image.credit + '. ' + image.source;
  }
  if (image === abell) {
    if (state === 'loading') return '[Sky map] Loading Roman’s Abell 3128 field.';
    if (state === 'error') return '[Sky map] Image unavailable. The Abell 3128 direction is mapped.';
    if (state === 'photo') return '[Sky map] ' + abellBrief + ' Credit ' + abell.credit + '. ' + abell.source;
  }
  if (image === northern) {
    if (state === 'loading') return '[Sky map] Loading Hubble’s Northern Coalsack field in Cygnus.';
    if (state === 'error')
      return '[Sky map] The image is unavailable. The Northern Coalsack field is still mapped.';
    if (state === 'photo')
      return (
        '[Sky map] Hubble, released December 15, 2026. This is the Northern Coalsack in Cygnus, distinct from the southern Coalsack. Two dense globules have bright red rims. Ultraviolet radiation from nearby stars ionizes hydrogen as gas escapes. The red light comes from that gas. The frame may be cropped. Offer “show me the first globule” and “show me the other one”. Credit ' +
        northern.credit +
        '. Source ' +
        northern.source
      );
  }
  if (image === angel) {
    if (state === 'loading') return '[Sky map] Opening the 2011 Hubble view of S106. Wait for confirmation.';
    if (state === 'photo') return '[Sky map] ' + angelBrief + ' ' + angelGuide + ' Credit ' + angel.credit + '. ' + angel.source;
    return '[Sky map] Hubble image unavailable. The S106 field is marked.';
  }
  if (image === spiral) {
    if (state === 'loading') return '[Sky map] Opening a separate Webb infrared image of NGC 1365 from 2022. Wait for confirmation.';
    if (state === 'photo') return '[Sky map] ' + spiralBrief + ' Offer “find the galaxy center” or “show me the spiral arm”. Credit ' + spiral.credit + '. Source ' + spiral.source;
    return '[Sky map] Webb image unavailable. The field is marked.';
  }
  if (image === supernova) {
    if (state === 'loading') return '[Sky map] Loading the Hubble image of SN 2023ono.';
    if (state === 'error')
      return '[Sky map] Hubble image unavailable. The supernova direction is still mapped.';
    if (state === 'photo')
      return (
        '[Sky map] NASA released this Hubble image on December 16, 2026. SN 2023ono was discovered in 2023. It is the faint blue point just below the center of the edge-on galaxy ESO 480-G11, above the much brighter foreground star. Type Ia supernovae are distance indicators. Dust can dim and redden them. Observations in different filters help separate dust effects from intrinsic color. Offer “Where is the supernova?” to mark it. This is an archival image. Source ' +
        supernova.source
      );
  }
  if (image === roman) {
    if (state === 'loading') return '[Sky map] Loading the Roman mosaic. Wait for the image.';
    if (state === 'error')
      return '[Sky map] Roman image unavailable. The Galactic center chart is still available.';
    if (state === 'photo')
      return (
        '[Sky map] Roman infrared mosaic of the Galactic center, released December 7, 2026. NASA combined 28 fields of view. Offer “previous photo” for the wider Roman infrared field. The full mosaic contains about 300 million stars. This is a cropped, downsampled view with assigned colors. The center is shrouded in dust in visible light. Offer “where is Sagittarius A star?” to mark the direction. Do not claim to see a black hole directly. Credit NASA, STScI, Caltech/IPAC. Source ' +
        roman.source +
        ' . Drag, zoom or say “back to the map”.'
      );
  }
  if (state === 'loading')
    return '[Sky map] Loading the Hubble Orion mosaic. Wait for confirmation before describing the view.';
  if (state === 'error')
    return '[Sky map] The Hubble image could not load. The Orion star map is still available.';
  if (state === 'photo')
    return '[Sky map] The visitor is exploring the Orion Nebula in an archival Hubble mosaic with ground-based imagery, not a live view or necessarily the image in the news. The full mosaic contains over 3,000 stars. Ultraviolet light from the Trapezium stars is hollowing out a cavity in the nebula. Source https://esahubble.org/images/heic0601a/ . They can drag, zoom, or say “back to the map”.' + orionOffer;
  return '';
}

// Offsets in image widths from the center of the plate.
// Constrain the view to actual pixels, including on a viewport rotation.
export class Plate {
  readonly image?: Mosaic;
  constructor(image?: Mosaic) {
    this.image = image;
    this.reset();
  }
  get maxScale() {return this.image === abell ? 86 : this.image === lmc || this.image === fornax ? 18 : 6;}
  get span() {
    return this.image === roman ? .86 : this.image === romanOrion ? .8 : this.image === lmc ? lmcSpan : this.image === fornax ? fornaxSpan : 1;
  }
  height(aspect: number) {
    // Exclude the irregular, unobserved border of the release mosaic.
    return this.image === roman
      ? 0.86 / (Math.max(aspect, core.width / core.height) * this.scale)
      : this.span / (Math.max(this.image && 'ratio' in this.image ? 1 / this.image.ratio : 1, aspect) * this.scale);
  }
  x = 0;
  y = 0;
  scale = 1;
  // A portrait crop can be too close to the left edge for a landscape
  // screen (and vice versa). Keep its subject centered by zooming just
  // enough to avoid exposing the unobserved margins, up to the usual cap.
  fitCenter(aspect: number) {
    const width = this.span;
    const ratio = this.image && 'ratio' in this.image ? this.image.ratio : core.height / core.width;
    const available = Math.min((width - 2 * Math.abs(this.x)) / aspect, width * ratio - 2 * Math.abs(this.y));
    const height = this.height(aspect);
    if (available < height - 1e-7) this.scale = Math.min(this.maxScale, this.scale * height / Math.max(available, 1e-7));
  }
  locateSupernova() {
    this.x = (263.27 - 256) / 512;
    this.y = (236.3 - 226) / 512;
    this.scale = Math.max(1.65, this.scale);
  }
  locateCore() {
    this.x = core.affine[0] / core.width - 0.5;
    this.y = (core.affine[3] - core.height / 2) / core.width;
    this.scale = Math.max(1.6, this.scale);
  }
  reset() {
    // Portrait crops would cut both globules in half. Begin on the larger
    // one with both bright stars below it. Wide frames clamp back to center.
    this.x = this.image === northern ? globules[0].x : this.image === fornax ? -.082 : 0;
    this.y = 0;
    this.scale = 1;
  }
  view(aspect: number) {
    const height = this.height(aspect);
    if (this.image === roman) {
      const maxX = (0.86 - height * aspect) / 2,
        maxY = ((0.86 * core.height) / core.width - height) / 2;
      this.x = MathUtils.clamp(this.x, -maxX, maxX);
      this.y = MathUtils.clamp(this.y, -maxY, maxY);
      const x = core.width * (0.5 + this.x),
        y = core.height * 0.5 + this.y * core.width;
      const [ra, dec] = romanPixelToEquatorial(x, y);
      // Follow the local direction of increasing pixel X while panning.
      const [r, d] = romanPixelToEquatorial(x + 1, y);
      const right = new Vector3(...equatorialToCartesian(r, d)).applyQuaternion(
        new Quaternion().setFromEuler(rotation(ra, dec)).invert(),
      );
      return { ra, dec, roll: Math.atan2(right.y, right.x), fov: (height * core.width) / 607.6 };
    }
    const plate = this.image && 'ratio' in this.image ? this.image : orion;
    const span = this.span;
    const limitX = (span - height * aspect) / 2;
    const limitY = (span * plate.ratio - height) / 2;
    this.x = MathUtils.clamp(this.x, -limitX, limitX);
    this.y = MathUtils.clamp(this.y, -limitY, limitY);
    if (plate === lmc || plate === abell || plate === romanOrion || plate === fornax) {
      // At high magnification pan in the calibrated tangent plane.
      const fov = 2 * MathUtils.radToDeg(Math.atan(height * Math.tan(MathUtils.degToRad(plate.width / 2))));
      return {ra:plate.ra, dec:plate.dec, roll:plate.roll, fov};
    }
    // Panning follows the displayed image axes, including camera roll.
    const c = Math.cos(plate.roll),
      s = Math.sin(plate.roll);
    return {
      roll: plate.roll,
      ra: plate.ra - ((this.x * c + this.y * s) * plate.width) / Math.cos(MathUtils.degToRad(plate.dec)),
      dec: plate.dec + (this.x * s - this.y * c) * plate.width,
      fov: plate.width * height,
    };
  }
}
