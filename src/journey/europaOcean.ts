import { routes } from './routes';
import type { ChapterLink } from './chapterLink';

export const oceanLesson = {
  id: 'dance-of-moons',
  index: routes['dance-of-moons'].chapters.findIndex((stop) => stop.scene === 'europa-flex'),
} satisfies ChapterLink;

export const oceanQuestion = 'Why might Europa’s ocean stay liquid?';

const heat =
  'For each trip Ganymede makes around Jupiter, Europa makes two and Io makes four. Their tugs in this repeating rhythm help keep Europa’s orbit slightly oval. As its distance from Jupiter changes, Jupiter’s tides flex Europa. Repeated bending releases heat that may help water stay liquid under the ice.';
const evidence =
  'Galileo measured a magnetic response at Europa that a layer of salty water could explain. This is indirect evidence. No camera has seen that ocean. The dive is an artist’s impression.';

// Keep questions separate from requests to travel. Relative questions only
// make sense when the current scene actually belongs to Europa.
export function europaOceanIntent(message: string, here?: string) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:please )?(?:(?:can|could|would) (?:we|you|i) )?(?:please )?/, '');
  const local = here === 'europa-ocean' || here === 'europa' || here === 'europa-flex';
  const request = /^(?:show (?:me|us)|see|watch) /;
  const topic = q.replace(request, '');
  if (
    /^(?:how do we know (?:that )?europa has an ocean|is there (?:really )?an ocean (?:on|under) europa)$/.test(
      q,
    ) ||
    (here === 'europa-ocean' &&
      /^(?:is (?:this|this ocean|the ocean) real|how do we know (?:it's|it is) there|has anyone been here)$/.test(
        q,
      ))
  )
    return evidence;
  const named =
    /^(?:why (?:does europa have|europa has) an ocean|why isn't europa's ocean frozen|why hasn't europa's ocean frozen|why might europa's ocean stay liquid|why (?:is europa's ocean|europa's ocean (?:is|stays)|europa stays) (?:still )?liquid|what keeps europa's (?:ocean|water) (?:from freezing|liquid)|why (?:doesn't europa's ocean|europa's ocean doesn't) freeze|how jupiter heats europa)$/;
  const relative =
    /^(?:what keeps (?:it|the water|this ocean|the ocean) (?:liquid|from freezing)|why is (?:it|the ocean|the water|this ocean) (?:still )?liquid|why isn't (?:it|the ocean|the water|this ocean) frozen|why doesn't (?:it|the ocean|the water) freeze|how (?:it|the water|the ocean) stays liquid)$/;
  if (!named.test(topic) && !(local && relative.test(topic))) return;
  return request.test(q) ? 'visit' : heat;
}
