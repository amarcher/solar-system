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
  terra: terraReport,
  voyager: voyagerReport,
  'fornax-a': fornaxReport,
  'roman-orion': orionReport,
  'beta-carinae': betaReport,
  roman: romanFirst,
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

export function wantsStoryArchive(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?(?:open|browse|explore|show(?: me| us)?|read(?: me| us)?) (?:the )?(?:nasa (?:story archive|archive|stories)|archived (?:nasa )?(?:stories|reports))$/i
    .test(message.trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' '));
}
