export const tychoRelief =
  'Tycho uses orbital elevation maps. Across part of the central peak, height samples are 2 m apart. Fine dust and terrain beyond the maps are illustrated.';

export const lunarArt =
  'Artist’s impression of the lunar surface. Crater shapes outside the mapped Tycho region are generated.';

export function eclipseSite(lens: string) {
  return lens === 'telephoto' ? 'Central peak slope' : 'Crater floor';
}
