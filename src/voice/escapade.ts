import type { NewsItem } from './news';

// NASA Earth Observatory, visible and IR originals, respectively
// https://assets.science.nasa.gov/content/dam/science/esd/eo/images/iotd/2026/a-gold-view-of-the-blue-planet/escapade_earth_20261109_lrg.jpg
// https://assets.science.nasa.gov/content/dam/science/esd/eo/images/iotd/2026/a-gold-view-of-the-blue-planet/escapade_earth_ir_20261109_lrg.jpg
export const goldVisible = '/scenes/escapade-20261109.jpg';
export const goldInfrared = '/scenes/escapade-ir-20261109.jpg';
export const goldReport: NewsItem = {
  link: 'https://science.nasa.gov/earth/earth-observatory/a-gold-view-of-the-blue-planet/',
  published: '2026-12-18',
  title: 'ESCAPADE’s farewell view of Earth en route to Mars',
  excerpt: 'On its way to Mars, ESCAPADE’s Gold spacecraft photographed Earth in visible light and thermal infrared on November 9, 2026.',
  archived: 'escapade',
};

export const goldDates = 'Gold took both pictures on November 9, 2026, about three hours after closest approach. NASA published them on December 18, 2026.';
export const goldCredit = 'ESCAPADE team · Adapted by Michala Garrison, NASA Earth Observatory';

export function goldCommand(message: string, atReport: boolean) {
  const command = message.toLowerCase().trim().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  const subject = /^(?:show(?: me| us)?|compare|see|open|switch to) (?:the |both )?(.+)$/.exec(command)?.[1];
  if (!subject) return;
  if (/^escapade(?:[’']s)? (?:earth )?(?:images?|photos?|pictures?|views)(?: of earth)?$/.test(subject)) return 50;
  if (!atReport) return;
  if (/^(?:images?|photos?|pictures?|views|wavelengths|both|visible and infrared)$/.test(subject)) return 50;
  if (/^(?:infrared|thermal(?: infrared)?|night side)(?: view| image| photo)?$/.test(subject)) return 100;
  if (/^(?:visible(?: light)?|day side)(?: view| image| photo)?$/.test(subject)) return 0;
}

export function goldBrief(split: number) {
  const view = split === 100 ? 'Thermal infrared.' : split === 0 ? 'Visible light.' :
    'Infrared on the left, visible light on the right.';
  return '[ESCAPADE · Earth] ' + view + ' ' + goldDates +
    ' VISIONS recorded sunlight reflected by the day side and heat emitted on both sides. Cooler cloud tops stand out against warmer land and ocean in infrared. The disks are aligned approximately. Offer “show me infrared”, “show me visible light” or “compare both”. ' + goldCredit + '. ' + goldReport.link;
}
