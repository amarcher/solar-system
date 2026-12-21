// NASA release, 21 December 2026. Keep the published image and its
// interpretation separate from the measured gravitational constraint.
// https://science.nasa.gov/asset/hubble/haumea-interior-illustration-no-labels/
// STScI-01M9ZSM10K0Q3HS7Q1QBWN955D, unmodified 1920 × 1080 rendition.
export const haumeaReport = {
  archived: 'haumea',
  title: 'Two moons reveal layers inside Haumea',
  link: 'https://science.nasa.gov/missions/hubble/nasas-hubble-data-helps-crack-egg-shaped-dwarf-planets-interior/',
  published: '2026-12-21',
  excerpt: 'How do you look inside a world in the Kuiper Belt? Astronomers tracked Haumea’s two moons with Hubble over 20 years. Their orbits revealed how gravity changes around the dwarf planet. A uniform interior could not explain the measurements. A rocky core wrapped in ice is one possible answer.',
};
export const haumea = {
  instrument: 'cutaway',
  label: 'Haumea · Artist’s concept',
  src: '/scenes/haumea.jpg',
  source: 'https://science.nasa.gov/asset/hubble/haumea-interior-illustration-no-labels/',
  credit: 'Artwork · NASA, ESA, CSA, Ralf Crawford (STScI)',
} as const;
export const layers = {
  core: { x: .395, y: .45, name: 'Possible rocky core' },
  mantle: { x: .224, y: .404, name: 'Possible icy mantle' },
  surface: { x: .703, y: .474, name: 'Illustrated surface' },
};
export const haumeaOffer = 'Offer “show me inside Haumea” for an artist’s cutaway.';
export const haumeaBrief = 'Artist’s concept of Haumea. Hubble tracked moons, not surface details. ' +
  haumeaReport.excerpt + ' Ground observers timed a star disappearing behind Haumea to constrain its shape. It spins once in about 3.9 hours. The composition and layer boundaries remain uncertain. Offer “find the core”, “show the icy mantle” or “zoom out”. NASA release December 21, 2026. ' + haumea.credit + ' ' + haumea.source;

export function haumeaCommand(message: string, context: boolean): keyof typeof layers | 'full' | undefined {
  const q = message.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '')
    .replace(/^(?:show|open|see|explore|find|locate|zoom in on|look at|look|go to) (?:me |us )?/, '')
    .replace(/^the /, '');
  if (/^(?:inside haumea|haumea(?:'s)?(?: (?:cutaway|interior|layers|illustration))?|(?:cutaway|illustration|interior) of haumea)$/.test(q))
    return 'full';
  if (!context) return;
  if (/^(?:full (?:image|view)|cutaway|illustration|inside|zoom out|pull back)$/.test(q)) return 'full';
  if (/^(?:rocky |rock-rich )?core$/.test(q)) return 'core';
  if (/^(?:(?:icy |ice-rich )?mantle|ice(?: layer)?)$/.test(q)) return 'mantle';
  if (q === 'surface') return 'surface';
}
