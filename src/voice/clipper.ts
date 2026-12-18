import type { NewsItem } from './news';

// NASA/JPL-Caltech/ASU PIA26821. Keep the published two-panel image intact.
// https://www.nasa.gov/wp-content/uploads/2026/12/1-pia26821-clipper-ethemis-16x9-1.jpg
export const clipperImage = '/scenes/PIA26821.jpg';
export const clipperReport: NewsItem = {
  link: 'https://www.nasa.gov/missions/europa-clipper/nasas-europa-clipper-snaps-earth-images-on-way-to-jupiters-icy-moon/',
  published: '2026-12-09',
  title: 'Earth in infrared from Europa Clipper',
  excerpt:
    'On December 3, 2026, Europa Clipper used Earth’s gravity to speed up on its way to Jupiter. Its thermal camera scanned our planet on approach.',
};

export function clipperCommand(message: string, atReport: boolean, comparing: boolean) {
  const command = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  if (
    /^(?:show (?:me|us)|see|open|compare) (?:the )?(?:earth in infrared|infrared (?:images? of )?earth|europa clipper[’']?s? (?:infrared|thermal) (?:images?|view)(?: of earth)?)$/.test(
      command,
    )
  )
    return 50;
  if (!atReport) return;
  if (
    /^(?:show (?:me|us)|see|open|compare) (?:the |both )?(?:images?|pictures?|photos?|views|wavelengths)$/.test(
      command,
    )
  )
    return 50;
  if (!comparing) return;
  if (
    /^(?:show (?:me|us)|switch to|see) (?:the )?(?:longer wavelength|atmosphere|right side|temperature map)$/.test(
      command,
    )
  )
    return 0;
  if (
    /^(?:show (?:me|us)|switch to|see) (?:the )?(?:two wavelengths|left side|surface|continents|south america)$/.test(
      command,
    )
  )
    return 100;
}

export function clipperBrief(split: number) {
  const view =
    split === 100
      ? 'Only the two-band view is shown.'
      : split === 0
        ? 'Only the longer wavelength is shown.'
        : 'The visitor can slide the divider. Left is the two-band view. Right is the longer wavelength.';
  return (
    'NASA/JPL-Caltech/ASU PIA26821, Earth during Europa Clipper’s December 3, 2026 gravity assist. ' +
    'Both panels show infrared data from the same E-THEMIS scan at about 25 km per pixel. ' +
    view +
    ' In the two-band view, South America is left of center. Dark high clouds are cold. ' +
    'At the longer wavelength the atmosphere obscures the continents. Red represents warmer areas and blue cooler ones. Both views use assigned colors. ' +
    'Offer “show me South America”, “show me the atmosphere” or “compare both views”. ' +
    clipperReport.link
  );
}
