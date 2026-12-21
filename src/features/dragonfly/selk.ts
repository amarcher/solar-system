// Lorenz et al. (2021), figures 7 and 8. Normalized image coordinates
// from the top left. These are framing centers, never landing coordinates.
export const selkRadar = {
  instrument: 'selk-radar',
  label: 'Selk · Cassini radar',
  src: '/scenes/selk-radar.jpg',
  credit:
    'Lorenz et al. (2021) · PSJ 2:24 · Fig. 7 · CC BY 4.0 · doi.org/10.3847/PSJ/abd08f · spaceexplorer.tech/scenes/selk-credit.txt',
  source: 'https://spaceexplorer.tech/scenes/selk-credit.txt',
} as const;

const impact = 'The impact may have melted ice, letting liquid water mix with organic material.';
export const selkDetails = {
  crater: {
    x: 0.48,
    y: 0.51,
    label: 'Selk Crater',
    cue: 'Look for the rough ring around the central patch. ' + impact,
  },
  dunes: {
    x: 0.77,
    y: 0.865,
    label: 'Linear dunes',
    cue: 'Look between the straight grid lines for fine, nearly parallel dark streaks. Those are dunes of organic sand, separated by brighter gaps.',
  },
} as const;
export type SelkView = 'selkRadar' | keyof typeof selkDetails;
export function isSelk(view?: string): view is SelkView {
  return view === 'selkRadar' || view === 'crater' || view === 'dunes';
}

export function selkBrief(view: SelkView) {
  return [
    'Cassini radar at Selk on Titan. Brightness shows radar echo strength. The square grid belongs to the researchers.',
    view === 'selkRadar'
      ? 'Selk is near the center. Individual dunes are visible at lower right.'
      : selkDetails[view].label + ' enlarged. ' + selkDetails[view].cue,
    'No touchdown point is known from this image. Offer “show me the crater”, “show me the dunes” or “back to the landing map”.',
    selkRadar.credit,
    selkRadar.source,
  ].join(' ');
}

export function selkAnswer(message: string, onRadar = false) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/[.!?]+$/, '');
  if (
    onRadar &&
    /^(?:what are (?:these|those|the) (?:lines|stripes|streaks)|why (?:is there|the) (?:a )?grid)$/.test(q)
  )
    return (
      'The straight square grid was added by researchers. ' +
      selkDetails.dunes.cue +
      ' Try “Show me the dunes”.'
    );
  if (/^where (?:is dragonfly (?:headed|going|going to land)|will dragonfly land)$/.test(q))
    return 'NASA plans to land Dragonfly in Ahmakiq Undae, a field of dunes south of Selk Crater on Titan. Try “Show me Dragonfly’s landing map”.';
  if (
    /^(?:why (?:visit |go to )?selk(?: crater)?|why (?:is selk(?: crater)?|is (?:the|this) crater) (?:so )?(?:important|interesting|special)|why (?:go|land) near selk(?: crater)?)$/.test(
      q,
    )
  )
    return (
      impact +
      ' Dragonfly will investigate what chemistry that mix could produce. Try “Show me Selk on radar”.'
    );
}
