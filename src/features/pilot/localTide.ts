// https://cosmo.nyu.edu/roman/courses/astrophysics_2021/Astrophysics7.pdf#page=3
// Cross-section through the moon's center, Jupiter and the observer.
// +x points to Jupiter. Choose the reflected half with the observer above.
// In a freely falling frame the leading differential acceleration is
// GM R/d³ (3 n (n·u) - u), with n toward Jupiter and u the local vertical.
// Normalize by 2 GM R/d³ so display scale and the moon's size cancel.
export function localTide(cosine: number) {
  const x = Math.min(1, Math.max(-1, cosine));
  const y = Math.sqrt(1 - x * x);
  return { x, y, dx: x, dy: -y / 2, radial: (3 * x * x - 1) / 2 };
}

export const tideKey =
  'In this cross-section Jupiter is on the right. The white dot tracks your site on the upper half as you fly. Tap the upper arc to choose a site. The two diamonds mark where the tide acts sideways. Try “take me where the tide pulls sideways”. Choose a blue circle or say “take me to the near side”, “visit the far side” or “go to the dividing line”. Say “back to my spot” to return. Arrows show how Jupiter pulls compared with the moon’s center. Lengths are relative within each moon. The diagram shows tidal acceleration. Ground motion depends on the material below.';
export const tideHint = 'Offer “show the local tide” for a live cross-section at your feet or “take me where the tide pulls sideways” to visit a zero vertical tide site.';

export function tideReading(name: string, cosine?: number) {
  if (cosine === undefined) return 'Wait for the surface to appear.';
  const { x, radial } = localTide(cosine);
  const side =
    Math.abs(x) < 0.02
      ? 'near the dividing line between the near and far sides'
      : x > 0
        ? 'on the Jupiter-facing side'
        : 'on the far side';
  const percent = Math.round(100 * Math.abs(radial));
  const sideways = 1.5 * Math.abs(x) * Math.sqrt(1 - x * x);
  const direction =
    Math.abs(radial) < 0.02
      ? 'The tide here acts almost entirely sideways.'
      : (sideways > 2 * Math.abs(radial) ? 'Most of the tide acts sideways. ' : '') +
        'The vertical part of Jupiter’s tide points ' +
        (radial < 0 ? 'inward toward' : 'outward from') +
        ' the center, at about ' +
        percent +
        '% of the maximum outward tide on this moon at this distance.';
  const why =
    Math.abs(radial) < 0.02
      ? 'The outward stretch and inward squeeze nearly cancel along the local vertical.'
      : radial < 0
        ? 'Jupiter’s gravity draws material toward the line connecting the two worlds.'
        : x > 0
          ? 'Jupiter pulls more strongly here than at the center.'
          : 'Jupiter pulls the center more strongly than this far side. Both still fall toward Jupiter.';
  return (
    'On ' +
    name +
    ' you’re ' +
    side +
    '. Jupiter pulls the whole moon toward it. Compare your spot with the center. ' +
    direction +
    ' ' +
    why +
    ' This estimates differences in gravity. The amount of flexing also depends on what’s inside the moon.'
  );
}

export function localTideRequest(q: string) {
  if (
    /^(?:show|see|open|turn on)(?: me| us)? (?:the )?(?:local tide|tidal arrows|(?:jupiter's )?tides? (?:here|at my feet|under my feet))$/.test(
      q,
    )
  )
    return 'show';
  if (/^(?:hide|close|turn off) (?:the )?(?:local tide|tidal arrows|tide diagram|tides? here)$/.test(q))
    return 'hide';
  if (
    /^(?:(?:explain|describe|what is|what's|how strong is) (?:the )?(?:local tide|(?:jupiter's )?tide (?:like )?(?:here|at my feet|under my feet))|which way (?:is jupiter pulling|does jupiter pull)(?: (?:me|us))? here|(?:what|which) side (?:am i|are we) on)$/.test(
      q,
    )
  )
    return 'read';
}
