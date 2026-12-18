// Center and orientation from NASA's embedded AVM tangent-plane solution.
// The chart target is M42, slightly off the mosaic center. See docs/assets/roman-orion.md.
export const romanOrion = {
  telescope: 'Roman', label: 'Orion · Roman',
  ra: 83.85476718, dec: -5.41652994, roll: 29.8909574 * Math.PI / 180,
  width: 1.69033333, ratio: 2000 / 1913,
  src: '/scenes/roman-orion.jpg',
  source: 'https://science.nasa.gov/asset/roman/orion-nebula/',
  credit: 'NASA, STScI, Caltech/IPAC',
};
export const orionReport = {
  link: 'https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth/',
  title: 'Roman looks into the Orion Nebula',
  published: '2026-12-07',
  excerpt: 'Roman’s infrared mosaic reveals newborn stars and jets in the dust around Orion’s stellar nursery.',
};
export const orionBrief = 'Roman’s infrared view of the Orion Nebula was released on December 7, 2026. Colors represent filters. Dust hides young stars, some of which send out jets. Offer “next photo” to compare the narrower Hubble mosaic. The images have different scales, orientations and filters.';
