import { ioInteriorRequest } from '../features/pilot/ioInterior';

// The report and the peer-reviewed study appeared on the same date.
// https://www.nature.com/articles/s41586-024-08442-5
export const junoReport = {
  title: 'How Juno looked inside Io without landing',
  published: '2024-12-12',
  link: 'https://www.jpl.nasa.gov/news/nasas-juno-mission-uncovers-heart-of-jovian-moons-volcanic-rage/',
  excerpt: 'A thin shell over a global ocean of magma would flex easily under Jupiter’s pull. Io flexed much less than that. Gravity measurements from Juno’s December 2023 and February 2024 flybys point to a mostly solid interior with pockets of molten rock.',
};
export const junoOffer = 'Offer “How did Juno measure that?” or “Show me inside Io” for an illustrated cutaway. Wait for a request.';
export const junoOpening = 'Opening the illustrated Io cutaway. The shape changes and glow are exaggerated. Wait for the scene. Offer “turn off resonant tugs” to test the model or “back to the story”.';

export function junoStoryRequest(message:string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|read|show|see)(?: me| us)? (?:the )?(?:archived )?(?:nasa )?(?:juno(?: io)?|io) (?:story|article|report)(?: about io)?[.!?]?$/i.test(message.trim());
}

export function junoCutaway(message:string) {
  return ioInteriorRequest(message)==='open' ||
    /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|show|see)(?: me| us)? (?:the |that )?cutaway[.!?]?$/i.test(message.trim());
}

export function junoEvidence(message:string) {
  const q=message.trim().toLowerCase().replace(/^stella,? /,'').replace(/[.!?]+$/,'');
  if (/^how (?:did (?:juno|they|scientists|we|nasa) (?:measure|detect|find|figure out|know|learn|discover) (?:that|this|it|the flexing|io['’]s (?:tides|gravity|flexing)|how much io flexes)|do (?:we|they|scientists) know(?: that| this)?)$/.test(q))
    return 'In the 2024 study, scientists tracked tiny shifts in the radio signals from Juno and Galileo. Those shifts revealed changes in spacecraft speed as Io’s gravity tugged on each probe. Combining that with observations of Io’s motion let them measure its response to Jupiter’s tides. The cutaway is an illustration.';
  if (/^(?:does io have a magma ocean|could there (?:still )?be (?:a |an )?(?:deep |deeper )?(?:magma )?ocean|did (?:they|juno) rule out (?:a |the )?(?:magma )?ocean)$/.test(q))
    return 'The 2024 measurements argue against a shallow ocean of magma encircling Io. Local melt is still possible, and the data leave room for a much deeper molten layer. Its existence is uncertain.';
}
