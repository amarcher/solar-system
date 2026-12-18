import type { Pose } from './mars';

export const singingSource =
  'https://www.jpl.nasa.gov/images/pia26835-nasas-perseverance-views-layered-slopes-of-singing-canyon/';
export const singingCredit = 'NASA/JPL-Caltech/ASU/MSSS/L. Mehall · PIA26835';
export const singingBrief =
  'Perseverance looking toward Singing Canyon outside Jezero Crater on Mars. ' +
  singingCredit +
  '. This enhanced-color mosaic combines 36 Mastcam-Z images taken December 7, 2025, sol 1706. The report was published December 8, 2026. The rover’s two wheel tracks curve across darker rippled ground below pale rock bands. Offer “show me the wheel tracks”, “show me the layers”, “zoom in” or “back to the story”. It is one fixed viewpoint.';
export const singingHome: Pose = { x: 340, y: 61, zoom: 1 };
export const singingTiles = Array.from({ length: 60 }, (_, i) => {
  const x = (i % 15) * 1536,
    y = Math.floor(i / 15) * 1200;
  return { x, y, r: Math.min(22895, x + 1536), b: Math.min(4769, y + 1200) };
});

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a), 0, 1);

// 1450 units across the original mosaic. Keep the frame inside the
// overlapping Mastcam-Z exposures even at the narrow eastern edge.
export function singingFrame(p: Pose, aspect: number) {
  const zoom = clamp(p.zoom, 1, 9);
  const h = Math.min(94, 164 / aspect) / zoom,
    w = h * aspect;
  const right = 1138 + 250 * ramp(54 - h, 0, 22);
  const x = clamp(p.x, 12 + w / 2, right - w / 2);
  const l = x - w / 2,
    r = x + w / 2;
  const top = Math.max(
    70 - 42 * ramp(l, 92, 120) - 18 * ramp(l, 181, 205),
    14 +
      23 * ramp(r, 498, 545) +
      21 * ramp(r, 585, 630) +
      23 * ramp(r, 675, 716) +
      18 * ramp(r, 760, 805) +
      9 * ramp(r, 855, 924) +
      23 * ramp(r, 969, 977) +
      12 * ramp(r, 991, 1113) +
      52 * ramp(r, 1138, 1148) +
      26 * ramp(r, 1180, 1227),
  );
  const bottom =
    201 + 26 * ramp(l, 788, 804) + 8 * ramp(l, 860, 910) + 18 * ramp(l, 960, 972) + 20 * ramp(l, 1220, 1250);
  return { x, y: clamp(p.y, top + h / 2, bottom - h / 2), w, h, zoom };
}
export function singingRegion(p: Pose) {
  if (p.x > 110 && p.x < 198 && p.y > 119) return 'the lower slope near Perseverance’s curving wheel tracks';
  if (p.x > 970) return 'the descending right side of the mosaic';
  if (p.y > 160) return 'the darker rippled foreground';
  if (p.x < 530 && p.y < 87) return 'the crest above Singing Canyon';
  return 'the layered hillside at Singing Canyon';
}
export function asksPerseverance(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:we|you) )?(?:please )?(?:show(?: me| us)?|see|open|explore|look at|find|take me to) (?:the )?(?:perseverance(?:['’]s)? (?:mars )?(?:view|panorama|photo|image)|singing canyon(?: on mars)?)[.!?]?$/i.test(
    message.trim(),
  );
}
