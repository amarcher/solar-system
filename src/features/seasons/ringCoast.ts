import { MathUtils, Vector3 } from 'three';
import { ringFrames, saturnBands } from '../../data/ringBands';

export const latitudes = [0, 15, 30, 45, 60] as const;
export type Latitude = (typeof latitudes)[number];
export const coastCredit =
  'Imagined coast at sunset. Earth has no rings. The bands use Saturn’s proportions. The shoreline, color and visibility are artistic. The thin line at the equator is widened for clarity.';

// Facing south. West is +X, zenith +Y and north +Z. The setting Sun
// is on the horizon with polar projection sin(declination).
export function sunsetFrame(
  latitude: Latitude,
  declination: number,
  pole = new Vector3(),
  sun = new Vector3(),
) {
  const phi = latitude * MathUtils.DEG2RAD;
  pole.set(0, Math.sin(phi), Math.cos(phi));
  const z = Math.sin(declination * MathUtils.DEG2RAD) / pole.z;
  sun.set(Math.sqrt(Math.max(0, 1 - z * z)), 0, z);
}

// Elevation along the meridian facing the equator, in the same units
// of host radius as the orbital renderer.
export function bandElevation(latitude: Latitude, radius: number) {
  const phi = latitude * MathUtils.DEG2RAD;
  return Math.atan2(radius * Math.cos(phi) - 1, radius * Math.sin(phi)) * MathUtils.RAD2DEG;
}
export function coastReading(latitude: Latitude) {
  if (!latitude) return 'Equator · The rings pass overhead as a narrow line seen edge-on.';
  const [inner, outer] = saturnBands['B ring'];
  const middle = bandElevation(latitude, (inner + outer) / (2 * ringFrames.saturn.radius));
  return (
    latitude +
    '° N · The middle of the B ring is about ' +
    Math.abs(middle).toFixed(1) +
    '° ' +
    (middle < 0 ? 'below' : 'above') +
    ' the southern horizon.'
  );
}
export function coastRequest(q: string) {
  return /^(?:(?:let me |let us )?(?:stand|land|go) (?:under|beneath) (?:earth['’]s |the )?(?:imaginary )?rings|(?:show(?: me| us)?|see|watch) (?:the |earth['’]s )?(?:imaginary )?rings from (?:the )?(?:surface of (?:a ringed )?earth|earth['’]s surface|the ground on earth)|(?:show(?: me| us)?|see) (?:a )?ringed earth from (?:the )?(?:ground|surface))$/.test(
    q,
  );
}
