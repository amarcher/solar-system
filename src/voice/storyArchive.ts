import { source as landingSource, mapCommand } from '../features/dragonfly/mission';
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
  'fornax-a': fornaxReport,
  'roman-orion': orionReport,
  'beta-carinae': betaReport,
  roman: romanFirst,
  dragonfly: {
    title: 'Dragonfly’s landing region on Titan gets a name',
    published: '2026-09-02',
    link: landingSource,
    excerpt: 'Ahmakiq Undae spans about 810 km south of Selk Crater. Dragonfly will investigate material left by the impact. NASA’s map shows the region in purple. The dunes you can explore here are an artist’s impression.',
  },
  'juno-io': junoReport,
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

export function archiveHint(topic?: string, now = Date.now()) {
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
