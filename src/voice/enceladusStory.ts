import { plates, photoRequest } from '../features/plumes/photos';

export const plumeReport = {
  title: 'Cassini catches a plume on Enceladus',
  link: plates.limb.source,
  published: '2012-03-12',
  excerpt:
    'Look for the faint spray below the crescent. Cassini took this photo on February 20, 2012, from about 134,000 km away. With the Sun behind Enceladus, ice grains above the south pole scattered light toward the camera.',
};

export const plumeOffer =
  'Offer “show me the photo” for the backlit crescent, then “back to the model” to explore the illustrated jets. The mosaic is a separate observation. Wait for a request.';

export function plumeStoryRequest(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:we|you) )?(?:please )?(?:open|read|show|see)(?: me| us)? (?:the )?(?:archived )?(?:nasa )?(?:(?:cassini )?enceladus(?: plume)? (?:story|report|article)|cassini (?:story|report|article) about enceladus)[.!?]?$/i.test(
    message.trim(),
  );
}

export function plumeStoryView(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:we|you) )?(?:please )?/, '');
  if (/^(?:show(?: me| us)?|open|explore|see) (?:the |that )?(?:plume model|model|plumes|jets)$/.test(q))
    return 'model';
  if (/^(?:show(?: me| us)?|open|see) (?:the |that )?(?:backlit )?crescent$/.test(q)) return 'limb';
  return photoRequest(q, true);
}

export function plumeEvidence(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?(?:stella,? )?/, '');
  if (
    /^(?:when (?:did cassini take (?:it|(?:this|that|the)(?: (?:photo|picture|image))?)|was (?:it|(?:this|that|the)(?: (?:photo|picture|image))?) taken)|what is the observation date)$/.test(
      q,
    )
  )
    return 'Cassini took the crescent image on February 20, 2012. NASA released it on March 12, 2012. Keep the current view.';
  if (
    /^(?:why (?:is (?:it|enceladus|the moon) (?:so )?dark|can we see the (?:plume|ice|jets))|where (?:is|was) the sun)$/.test(
      q,
    )
  )
    return 'In the crescent photograph the Sun and Cassini were 165 degrees apart as seen from Enceladus. The camera faced mostly night terrain. Ice scattered sunlight toward it. The model illustrates the jets and does not reproduce that camera angle. Answer in place.';
}
