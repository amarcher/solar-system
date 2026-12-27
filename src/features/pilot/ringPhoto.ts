// Original Cassini RGB composite. Focus is Mimas in the published image.
export const ringPhoto = {
  code: 'PIA06142',
  instrument: 'iss' as const,
  src: '/scenes/PIA06142.jpg',
  source: 'https://science.nasa.gov/photojournal/natures-canvas/',
  label: 'Cassini · 7 Nov 2004',
  credit: 'NASA/JPL/Space Science Institute',
  description: 'Mimas beside a stripe of sunlight above the dark shadow of Saturn’s B ring.',
  aspect: 1010 / 899,
  focus: { x: .842, y: .4, zoom: 4 },
};
export const ringPhotoLabel = 'Cassini’s photo of Saturn’s ring shadows';

export function ringPhotoRequest(text: string, open: boolean, crossing = false) {
  const q = text.trim().toLowerCase().replaceAll('’', "'").replace(/[.!?]+$/, '')
    .replace(/^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
  if (open) {
    if (/^(?:(?:go |take me )?back|return)(?: to (?:the |my )?(?:flight|clouds|model|ring shadows))?$|^close(?: the)? (?:photo|picture|image)$/.test(q)) return 'close';
    if (/^(?:zoom in|get closer|(?:zoom in on|find|show(?: me)?|where is) mimas)$/.test(q)) return 'spot';
    if (/^(?:zoom out|(?:show(?: me)? )?(?:the )?(?:full|whole) (?:photo|image|picture))$/.test(q)) return 'full';
  }
  if (crossing && /^(?:how do we know(?: that)?|show me the evidence|is (?:this|that) real)$/.test(q)) return 'full';
  if (/^(?:what did cassini see|(?:show(?: me| us)?|open|see|view) (?:the )?(?:(?:actual|real|original) )?(?:what cassini saw|cassini(?:'s)? (?:photo(?:graph)?|picture|image)(?: of (?:saturn's |the )?ring shadows)?))$/.test(q)) return 'full';
}

export function ringPhotoBrief(status: string, focused: boolean) {
  if (status !== 'ready') return status === 'failed'
    ? 'Cassini photo unavailable. Offer “back to flight”.'
    : 'Loading Cassini’s photo of the ring shadows. Wait for confirmation.';
  return [
    'Cassini’s RGB composite from 7 November 2004. The flight is an illustration of this effect, not a reconstruction of that day.',
    focused ? 'Close-up of Mimas. Offer “zoom out”.' : 'Offer “find Mimas” for a close look.',
    'Sunlight through the Cassini Division forms the bright blue stripe beside Mimas. Its white end is overexposed. The B ring casts the broad dark band below.',
    'Say “back to flight” to return.', ringPhoto.credit, ringPhoto.source,
  ].join(' ');
}
