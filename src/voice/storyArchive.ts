import { angelReport } from '../features/atlas/snowAngel';
import { selfieReport } from '../features/curiosity/selfie';
import { lmcReport } from '../data/lmc';
import { plumeReport } from './enceladusStory';
import { spiralReport } from '../data/ngc1365';
export { glintAnswer } from '../features/dragonfly/mission';
import { source as landingSource, mapCommand, vimsSource } from '../features/dragonfly/mission';
import { gaiaReport } from '../data/gaia';
import { solargraphReport, sunsetReport } from '../data/sunsets';
import { auroraReport } from '../data/ganymedeAurora';
import { junoReport } from './junoStory';
import { romanFirst } from './romanViews';
import { fornaxReport } from '../data/fornax';
import { betaReport } from './coronagraph';
import { orionReport } from '../features/atlas/romanOrion';
import { selectReports } from './newsTopic';
import { bennuReport } from '../data/bennu';
import { northernRelease, northernSummary } from '../data/northernCoalsack';
import { supernovaRelease, supernovaSummary } from '../data/supernova';
import { voyagerReport } from '../data/voyager';
import { earthsetReport } from '../data/earthset';
import { haumeaReport } from '../data/haumea';
import { odysseyReport } from '../features/curiosity/odyssey';
import { marsReport } from '../features/curiosity/mars';
import { goldReport } from './escapade';
import { clipperReport } from './clipper';
import type { NewsItem } from './news';
import { terraReport } from './terra';

// Each story has a local interactive counterpart. Keep this collection
// separate from the rolling publication window and the live API.
const stories: Record<string, NewsItem> = {
  sn2023ono: {
    title: 'Hubble catches an exploding star',
    published: '2026-12-16',
    link: supernovaRelease,
    excerpt: supernovaSummary,
  },
  curiosity: { ...marsReport, title: 'Curiosity’s view across Valle Grande on Mars' },
  bennu: bennuReport,
  'northern-coalsack': {
    title: 'Hubble reveals the Northern Coalsack',
    published: '2026-12-15',
    link: northernRelease,
    excerpt: northernSummary,
  },
  'clipper-earth': clipperReport,
  escapade: goldReport,
  terra: terraReport,
  voyager: voyagerReport,
  lmc: lmcReport,
  'fornax-a': fornaxReport,
  s106: angelReport,
  'ngc1365': spiralReport,
  'roman-orion': orionReport,
  'beta-carinae': betaReport,
  roman: romanFirst,
  dragonfly: {
    title: 'Dragonfly’s landing region on Titan gets a name',
    published: '2026-09-02',
    link: landingSource,
    excerpt: 'Ahmakiq Undae spans about 810 km south of Selk Crater. Dragonfly will investigate material left by the impact. NASA’s map shows the region in purple. The dunes you can explore here are an artist’s impression.',
  },
  sunsets: sunsetReport,
  solargraph: solargraphReport,
  gaia: gaiaReport,
  'juno-io': junoReport,
  'ganymede-aurora': auroraReport,
  earthset: earthsetReport,
  haumea: haumeaReport,
  odyssey: odysseyReport,
  'curiosity-selfie': selfieReport,
  'cassini-glint': {
    title: 'Cassini caught sunlight bouncing off a sea on Titan',
    published: '2014-10-30',
    link: vimsSource,
    excerpt: 'On August 21, 2014, Cassini saw the Sun reflected in Kraken Mare. The glint was so bright it overwhelmed the infrared detector. For the first time, Cassini captured both the reflection and Titan’s northern seas together in one view.',
  },
  'cassini-plumes': plumeReport,
};

// Start with a relevant story if the failed search had a subject. Never
// imply the archive is a complete list or matches a live date filter.
export function storyArchive(topic?: string, now = Date.now()) {
  const available = Object.entries(stories)
    .filter(([, item]) => Date.parse(item.published) <= now)
    .map(([archived, item]) => ({ ...item, archived }));
  const first = selectReports(available, topic)[0];
  if (first) {
    const index = available.findIndex(item => item.link === first.link);
    return available.slice(index).concat(available.slice(0, index));
  }
  return available;
}

export const cassiniOffer = 'Offer “show me the reflection” to see the actual Cassini infrared mosaic. The separate flight is illustrated. Wait for a request.';
export const cassiniOpening = 'Opening the Cassini infrared mosaic. Wait for confirmation. Offer “find the glint” or “back to the story”.';

export function cassiniStoryRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|read|show|see)(?: me| us)? (?:the )?(?:archived )?(?:nasa )?(?:cassini(?: sunglint)?|kraken mare|sunglint) (?:story|article|report)(?: about (?:titan|kraken mare))?[.!?]?$/i.test(message.trim());
}

export function reflectionRequest(message: string) {
  return mapCommand(message) === 'vims' ||
    /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|see|show)(?: me| us)? (?:the |that )?(?:real |actual )?(?:reflection|sun ?glint|glint|image|photo|picture|mosaic)[.!?]?$/i.test(message.trim());
}

export function archiveHint(topic?: string, now = Date.now()) {
  if (topic === 'Enceladus' && now >= Date.parse(plumeReport.published))
    return ' A separate NASA archive story from March 12, 2012 shows ice shining below Enceladus. Offer “open the Enceladus story”. Wait for a request.';
  if (topic === 'Ganymede' && now >= Date.parse(auroraReport.published))
    return ' A separate NASA archive report from March 12, 2015 explores the ultraviolet auroras. Offer “open the Ganymede story”. Wait for a request.';
  if (/^(Cassini|Kraken Mare)$/i.test(topic ?? '') && now >= Date.parse(stories['cassini-glint'].published))
    return ' A separate NASA archive story from October 30, 2014 shows sunlight reflected by Kraken Mare. Offer “open the Cassini story”. Wait for a request.';
  if (/^(Io|Juno)$/i.test(topic ?? '') && now >= Date.parse(junoReport.published))
    return ' A separate NASA archive report from December 12, 2024 explains how Juno probed Io’s interior. Offer “open the Juno story”. Wait for the visitor to ask.';
  if (!/^(Titan|Dragonfly)$/i.test(topic ?? '') || now < Date.parse(stories.dragonfly.published)) return '';
  return ' A separate NASA archive story from September 2, 2026 covers Dragonfly’s planned Titan landing region. Offer “open the Dragonfly story”. Wait for the visitor to ask.';
}

export const landingOffer = 'Offer “show me the landing map” for the NASA image. The 3D dunes are illustrated. Never claim an exact touchdown point.';
export function landingMapRequest(message: string) {
  return mapCommand(message) === 'titan' ||
    /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|see|show(?: me| us)?) (?:the |that )?(?:landing (?:map|area|region)|map|image)[.!?]?$/i.test(message.trim());
}
export function dragonflyStoryRequest(message:string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:open|read|show|see)(?: me| us)? (?:the )?(?:archived )?(?:nasa )?dragonfly (?:story|article|report)[.!?]?$/i.test(message.trim());
}

export function wantsStoryArchive(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?(?:open|browse|explore|show(?: me| us)?|read(?: me| us)?) (?:the )?(?:nasa (?:story archive|archive|stories)|archived (?:nasa )?(?:stories|reports))$/i
    .test(message.trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' '));
}
