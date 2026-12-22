// North-up DISR mosaics. The printed circle and X are part of the sources.
// PIA06438.jpg and PIA06439-1.jpg are unmodified NASA Science deliveries.
const credit = 'ESA/NASA/JPL/University of Arizona';
const descent = {
  'huygens-descent': {
    id: 'huygens-descent',
    instrument: 'disr-descent',
    src: '/scenes/PIA06438.jpg',
    source: 'https://science.nasa.gov/resource/titans-surface-4/',
    credit: credit + ' · PIA06438',
    label: 'Huygens · 17–8 km',
    alt: 'Dark channels cut the bright highlands. A circle on the dotted probe track marks the lower mosaic.',
    x: 0.493,
    y: 0.493,
    radius: 0.054,
    next: 'huygens-low',
    action: 'Follow Huygens lower',
    brief:
      'Huygens descent mosaic from 17 to 8 km above Titan. Dark branches in the bright terrain look like channels. Methane rain may have helped carve them. The circle outlines the lower mosaic. Offer “go lower”.',
  },
  'huygens-low': {
    id: 'huygens-low',
    instrument: 'disr-descent',
    src: '/scenes/PIA06439.jpg',
    source: 'https://science.nasa.gov/resource/titans-surface-2/',
    credit: credit + ' · PIA06439',
    label: 'Huygens · 7–0.5 km',
    alt: 'A dotted white track crosses dark lanes. An X near the center marks the landing site.',
    x: 0.451,
    y: 0.543,
    radius: 0.033,
    next: 'huygens',
    action: 'See the touchdown photo',
    brief:
      'Huygens descent mosaic from 7 km down to 500 m above Titan. The X near the middle marks touchdown near the continuation of a channel. Offer “show me the touchdown photo”.',
  },
} as const;

export type DescentId = keyof typeof descent;
export function descentPhoto(id?: string) {
  return id === 'huygens-descent' || id === 'huygens-low' ? descent[id] : undefined;
}
export function descentBrief(id: DescentId) {
  const photo = descent[id];
  return (
    photo.brief +
    ' The white dots trace the probe’s ground track. North is up. These are images from the 2005 descent, assembled into a mosaic. This is a different site from Dragonfly’s planned landing area. ' +
    photo.credit +
    ' ' +
    photo.source
  );
}
