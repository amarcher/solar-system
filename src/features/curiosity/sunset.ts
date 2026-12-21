import type { ClipStatus } from '../../voice/coronagraph';

// PIA19401.gif, four original 1344×1080 photographs. Hold each for two
// seconds. No intervening frames or inferred exposure times.
// https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/p/i/a/PIA19401.gif
export const gale = {
  instrument: 'gale-sunset',
  label: 'Gale Crater · Mars',
  src: '/scenes/PIA19401.mp4',
  source: 'https://science.nasa.gov/resource/sunset-at-mars-gale-crater-curiosity/',
  credit:
    'NASA/JPL-Caltech/MSSS/Texas A&M Univ. · Curiosity Mastcam · PIA19401 · 2015 · 6 min 51 s in 4 frames · White-balanced',
  fps: 0.5,
  end: 3,
  aspect: 1344 / 1080,
} as const;

// Top-left origin. Keep the same ridge in frame as the Sun disappears.
export const galeCenter = { x: 0.346, y: 0.553 };
export const sunsetHint =
  'Offer “Show me a sunset on Mars” for four real Curiosity photographs taken from Gale Crater.';
const normalize = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '');

export function showGale(text: string) {
  return /^(?:(?:show|see|watch|play|open|visit|take|bring) (?:(?:me|us) )?(?:to )?)?(?:a |the )?(?:blue )?(?:(?:martian|mars|mars'|curiosity's|gale crater) (?:blue )?sunset|sun(?:set| set| going down) (?:on mars|(?:in|at) gale crater)|blue sunset)(?: sequence)?$/.test(
    normalize(text),
  );
}
export function galeDetail(text: string) {
  const request = normalize(text);
  if (
    /^(?:zoom in|closer|show (?:me )?the (?:blue (?:light|glow|halo)|sun)|zoom in on the sun)$/.test(request)
  )
    return true;
  if (
    /^(?:zoom out|full image|pull back|show (?:me )?the (?:whole|full) (?:photo|image|view))$/.test(request)
  )
    return false;
}
export function galeBrief(status: ClipStatus, detail: boolean) {
  if (status === 'loading') return 'Loading the sunset over Gale Crater. Wait for confirmation.';
  if (status === 'failed') return 'Curiosity’s sunset sequence could not load. Offer Back.';
  return [
    'Four Curiosity photographs of sunset over Gale Crater on Mars, taken across six minutes and 51 seconds in 2015. The Mastcam images are calibrated and white-balanced. Playback holds each for two seconds.',
    status === 'first' || status === 'last'
      ? 'Holding the ' + status + ' frame.'
      : 'Sequence ' + status + '.',
    'Look at the sky nearest the Sun. Fine Martian dust keeps more blue light close to the Sun’s direction while yellows and reds spread farther across the sky. In the last frame the Sun is behind the ridge.',
    detail ? 'Magnified view of the ridge. Offer “zoom out”.' : 'Offer “show me the blue glow”.',
    'Tap to play or pause. Drag across the image to scrub. Offer “first frame”, “last frame”, “replay” or “back”.',
    gale.credit,
    gale.source,
  ].join(' ');
}

// Keep a question about the colors or timing separate from transport.
export function galeAnswer(text: string) {
  const q = normalize(text);
  if (
    /^why (?:is|are|does|do) (?:it|that|this|the (?:sky|sun|light|glow|sunset)|(?:the )?(?:martian )?sunsets?(?: on mars)?) (?:look |appear |turn )?(?:so )?blue(?: on mars)?$/.test(
      q,
    )
  )
    return 'Look just around the Sun. Fine dust in Mars’s air keeps blue light concentrated near the Sun’s direction. Yellow and red light spread farther across the sky. The Sun itself has not turned blue.';
  if (
    /^(?:how long (?:did (?:this|that|it|the sunset) (?:take|last)|is (?:this|the) (?:video|sequence))|is (?:this|it) (?:sped up|real time|in real time))$/.test(
      q,
    )
  )
    return 'The four photographs span six minutes and 51 seconds. We hold each for two seconds, so playback lasts eight seconds. These are individual exposures.';
  if (
    /^(?:is (?:this|it|that) (?:real|a real (?:photo|sunset)|true colou?r)|are (?:these|those|the) colou?rs real|who (?:shot|took) (?:this|these)(?: photo(?:s)?)?)$/.test(
      q,
    )
  )
    return 'Curiosity took these four photographs with the left Mastcam at Gale Crater in 2015. The team calibrated and white-balanced the color. Mastcam sees a little less blue than our eyes do.';
}
