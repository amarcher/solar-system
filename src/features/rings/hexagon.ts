import type { ClipStatus } from '../../voice/coronagraph';

// Eight projected Cassini mosaics. Silent, one keyframe per observation.
// https://science.nasa.gov/wp-content/uploads/2023/09/PIA17652.gif
export const hexagon = {
  instrument: 'hexagon',
  label: 'Saturn · False color',
  src: '/scenes/PIA17652.mp4',
  source: 'https://science.nasa.gov/photojournal/in-full-view-saturns-streaming-hexagon/',
  credit:
    'NASA/JPL-Caltech/SSI/Hampton University · Cassini PIA17652 · 10 Dec 2012 · 10 h in 8 frames · False color',
  fps: 2,
  end: 7,
} as const;

// Fixed crop, so the visitor can see the pale vortex travel. Top-left origin.
export const stormCenter = { x: 0.565, y: 0.74 };
export const hexagonHint =
  'Offer “Show me Saturn’s hexagon” to watch ten hours of north polar weather in Cassini’s false-color images.';
export function showHexagon(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:you|we|i) )?(?:show|see|play|explore|watch|open|visit|take) (?:(?:me|us) )?(?:to )?(?:the )?(?:saturn(?:['’]s)? )?(?:north polar |polar )?hexagon(?: on saturn| of saturn| movie| sequence)?[.!?]?$/i.test(
    message.trim(),
  );
}
export function hexagonDetail(text: string) {
  const request = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:stella,? )?(?:(?:can|could) (?:you|we) )?/, '');
  if (
    /^(?:zoom in|get closer|(?:follow|show(?: me| us)?|zoom in on) (?:the )?(?:pale |white )?(?:storm|vortex))$/.test(
      request,
    )
  )
    return true;
  if (/^(?:zoom out|full image|show (?:me )?(?:the )?(?:full image|whole hexagon))$/.test(request))
    return false;
}

export function hexagonBrief(status: ClipStatus, detail: boolean) {
  if (status === 'loading') return 'Loading Cassini’s Saturn hexagon. Wait for confirmation.';
  if (status === 'failed') return 'Cassini’s hexagon movie could not load. Offer Back.';
  return [
    'Cassini, Saturn’s north pole. ' +
      (status === 'first' || status === 'last'
        ? 'Holding the ' + status + ' frame.'
        : 'Sequence ' + status + '.'),
    'Eight false-color mosaics over ten hours on December 10, 2012. The view rotates with Saturn. The hexagon is a jet stream surrounding a central hurricane. A pale vortex about 3,500 km wide moves along the lower side.',
    detail ? 'Fixed 3× crop on the pale vortex. Offer “zoom out”.' : 'Offer “show me the pale storm”.',
    'Tap to play or pause, drag across to scrub. Offer “replay”, “first frame”, “last frame” or “back”.',
    hexagon.source,
  ].join(' ');
}
