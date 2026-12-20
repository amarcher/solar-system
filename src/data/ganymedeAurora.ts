export const auroraSource =
  'https://science.nasa.gov/missions/hubble/nasas-hubble-observations-suggest-underground-ocean-on-jupiters-largest-moon/';
export const auroraNote =
  'In Explore, the polar ribbons illustrate ultraviolet auroras seen by Hubble. Colors, shape, height and speed are artistic choices.';
export const auroraBrief =
  auroraNote +
  ' Jupiter’s changing magnetic field makes the auroras sway. Hubble saw about 2 degrees of rocking. A model without a conducting ocean predicted about 6 degrees. A salty ocean under the ice could generate a magnetic response that reduces the swing. This is indirect evidence. The animation is schematic, never a measurement or forecast. In Ganymede orbit offer “show me what Hubble saw” to inspect the 2015 composite.';

export const auroraReport = {
  title: 'Why Ganymede’s auroras hint at an ocean',
  link: auroraSource,
  published: '2015-03-12',
  excerpt:
    'Hubble saw two bands of ultraviolet light sway by about 2°. A model without an ocean predicted about 6°. Salt water beneath the ice could damp that motion. The image combines Hubble’s data in blue with Galileo’s view of the surface.',
};
export const auroraOffer =
  'Offer “show me the aurora model” to see an illustration of the rocking motion. Wait for a request.';
export const auroraOpening =
  'Opening Ganymede’s illustrated auroras. Wait for the scene, then offer “show me what Hubble saw” or “back to the story”.';
export function auroraStoryRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|read|show|see)(?: me| us)? (?:the )?(?:archived )?(?:nasa |hubble )?ganymede(?:[’']s)?(?: aurora[s]?| ocean)? (?:story|report|article)[.!?]?$/i.test(
    message.trim(),
  );
}
export function auroraModelRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|show|see|watch)(?: me| us)? (?:the )?(?:(?:ganymede[’']s )?auroras?|(?:aurora )?model|rocking motion)[.!?]?$/i.test(
    message.trim(),
  );
}
