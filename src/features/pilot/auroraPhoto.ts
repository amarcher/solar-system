// Original 1400-square JPEG rendition, STScI-01EVVCDK1ZRFDPD3VJEMPMMD93.
// Focus is a point in the published composite, not a surface coordinate.
export const auroraPhoto = {
  code: 'ganymede-stis',
  instrument: 'stis' as const,
  src: '/scenes/ganymede-stis.jpg',
  source: 'https://science.nasa.gov/asset/hubble/ganymede-aurorae-stis/',
  label: 'Ganymede · Hubble UV + Galileo',
  credit: 'NASA, ESA, J. Saur (University of Cologne) · Globe NASA/JPL/Galileo Project',
  description: 'Blue bands show Hubble’s ultraviolet observations over a visible-light globe from Galileo.',
  aspect: 1,
  focus: { x: 0.68, y: 0.39, zoom: 2.5 },
};
export const auroraPhotoLabel = 'Hubble’s image of Ganymede’s auroras';
export function asksAuroraPhoto(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
  return /^(?:(?:show|open|see|view)(?: me| us)? (?:the )?(?:(?:real|actual|original) )?(?:hubble(?:'s)? (?:ultraviolet |uv )?(?:image|photo|observation|composite)(?: of (?:ganymede(?:'s auroras?)?|the auroras?))?|(?:ganymede(?:'s)? |aurora )(?:hubble )?(?:photo|image|composite)|what hubble saw)|what did hubble see(?: on ganymede)?)$/.test(
    q,
  );
}
export function backToAurora(message: string) {
  return /^(?:(?:go |take me )?back|return) to (?:ganymede|the (?:auroras?|model|comparison))[.!?]*$/i.test(
    message.trim(),
  );
}
export function auroraPhotoBrief(status: string, detail: boolean) {
  if (status !== 'ready')
    return status === 'failed'
      ? 'Ganymede composite unavailable. Offer to go back.'
      : 'Loading Ganymede’s composite. Wait for confirmation.';
  return [
    'Ganymede composite released March 12, 2015.',
    auroraPhoto.description,
    'Blue is assigned color. This single image cannot show the rocking motion or the ocean. The ocean is inferred from changes across observations.',
    detail ? 'A detail is enlarged.' : 'The full image is visible.',
    'Offer “back to Ganymede” to return to the illustration.',
    auroraPhoto.credit,
    auroraPhoto.source,
  ].join(' ');
}
