import { planets } from '../data/planets';
import { moons } from '../data/moons';
import type { NewsItem } from './news';

// Only local vocabulary reaches the reader. No transcript is sent to the
// feed, interpolated into a regular expression or repeated in a tool reply.
const subjects = [
  ...planets.map((p) => p.name),
  ...moons.map((m) => m.name.replace(/^The /, '')),
  'Sun',
  'sunsets',
  'solargraph',
  'Terra',
  'Bennu',
  'Voyager',
  'Voyager 1',
  'Voyager 2',
  'Dragonfly',
  'MoonFall',
  'Juno',
  'Cassini',
  'Kraken Mare',
  'ESCAPADE',
  'Moon Joy',
  'Artemis II',
  'Haumea',
  'Odyssey',
  'Curiosity',
  'Perseverance',
  'Europa Clipper',
  'Gaia',
  'Hubble',
  'Webb',
  'Roman',
  'Beta Carinae',
  'Large Magellanic Cloud',
  'Fornax A',
  'NGC 1365',
  'S106',
  'Abell 3128',
  'Orion',
  'Milky Way',
  'Northern Coalsack',
  'black holes',
  'supernovae',
  'asteroids',
  'comets',
  'exoplanets',
  'galaxies',
  'nebulae',
  'stars',
];
const aliases: Record<string, string> = {
  sunset: 'sunsets',
  solstice: 'sunsets',
  'red planet': 'Mars',
  'mars odyssey': 'Odyssey',
  martian: 'Mars',
  lunar: 'Moon',
  'moon fall': 'MoonFall',
  'lunar drones': 'MoonFall',
  'artemis 2': 'Artemis II',
  'artemis two': 'Artemis II',
  'voyager one': 'Voyager 1',
  'voyager two': 'Voyager 2',
  's 106': 'S106',
  'snow angel': 'S106',
  'celestial snow angel': 'S106',
  'sh 2-106': 'S106',
  'sharpless 2-106': 'S106',
  'ngc1365': 'NGC 1365',
  'great barred spiral galaxy': 'NGC 1365',
  lmc: 'Large Magellanic Cloud',
  'ngc 1316': 'Fornax A',
  jwst: 'Webb',
  'james webb': 'Webb',
  'james webb space telescope': 'Webb',
  'hubble space telescope': 'Hubble',
  'roman space telescope': 'Roman',
  'orion nebula': 'Orion',
  'black hole': 'black holes',
  supernova: 'supernovae',
  supernovas: 'supernovae',
  'exploding stars': 'supernovae',
  asteroid: 'asteroids',
  comet: 'comets',
  exoplanet: 'exoplanets',
  galaxy: 'galaxies',
  nebula: 'nebulae',
  star: 'stars',
  "earth's moon": 'Moon',
};
// The feed supplies UTC publication days. Use the real clock even while
// a visitor is travelling through the past or future in the Orrery.
export type PublicationWindow = { first: string; last: string; label: string };
const dayMs = 86400000;
export function newsQuery(message: string, now = Date.now()) {
  const clean = message.toLowerCase().replace(/’/g, "'").replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/ please$/, '');
  const suffix = clean.match(/ (?:from |in |over |for )?(today|yesterday|this week|(?:the )?(?:last|past) (?:seven|7) days)$/);
  const prefix = clean.match(/\b(today|yesterday|this week)'s /);
  const when = suffix ?? prefix;
  if (!when || (suffix && prefix)) return { text: clean };
  const today = new Date(now);
  const day = (ago: number) => new Date(now - ago * dayMs).toISOString().slice(0,10);
  const last = day(when[1] === 'yesterday' ? 1 : 0);
  const first = when[1] === 'this week' ? day((today.getUTCDay() + 6) % 7)
    : when[1].endsWith('days') ? day(6) : last;
  const label = when[1] === 'this week' ? 'This week' : when[1].endsWith('days') ? 'Last 7 days'
    : when[1] === 'today' ? 'Today' : 'Yesterday';
  return { text: clean.replace(when[0], '').trim(), period: { first, last, label } };
}
// Only a reader with a verified snapshot should interpret a short follow-up.
export function changePeriod(message: string) {
  const { text, period } = newsQuery(message);
  if (period && /^(?:(?:what|how) about|and|just|only|show me|try)$/.test(text)) return period;
}
// A short follow-up changes only the named filter. Resolve known subjects
// locally and keep the original UTC bounds unless a new window is spoken.
export function refineNews(message: string, topic?: string, period?: PublicationWindow) {
  const query = newsQuery(message);
  const text = query.text.replace(/^(?:hey )?stella /, '').replace(/^please /, '');
  const subject = /^(?:what about|how about|and|just|only) (?:the )?(.+)$/.exec(text)?.[1];
  const next = subject && newsSubject(subject);
  if (next) return { topic: next, period: query.period ?? period };
  const dates = changePeriod(message);
  if (dates) return { topic, period: dates };
}
export function newsFilter(topic?: string, period?: PublicationWindow) {
  return [topic, period && period.label + ' UTC'].filter(Boolean).join(' · ');
}
export function publicationBrief(period?: PublicationWindow) {
  if (!period) return '';
  return 'Requested NASA publication dates in UTC: ' + period.first +
    (period.first === period.last ? '' : ' through ' + period.last) +
    '. These dates describe when the reports appeared. Do not imply the events happened then. ';
}
export function generalNews(message: string) {
  const {text,period} = newsQuery(message);
  return (!!period && /^what(?:'s| is| was) new$/.test(text)) ||
    /^what(?:'s| is| was) (?:new in (?:space|astronomy)|the latest (?:in|from) (?:space|astronomy|nasa))$/.test(text) ||
    /^(?:(?:show|give|read|tell|open|get|hear|see|check|share)(?: (?:me|us))? )?(?:the |some |any )?(?:latest |recent )?(?:(?:space|astronomy|science|nasa) )?(?:news|discoveries|headlines)$/.test(text);
}
export function newsTopic(message: string, focusId?: string | null) {
  const text = newsQuery(message).text
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:can|could|will|would) (?:you|we|i) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '')
    .replace(/^(?:show|give|read|tell|open|get|hear|see|check|share)(?: (?:me|us))? /, '');
  const query =
    text.match(
      /^(?:what(?:'s| is| was) (?:new|the latest)|(?:is there )?(?:the |some |any )?(?:latest |recent |new )?(?:nasa |space |astronomy )?(?:news|discoveries|headlines)) (?:on|about|from|for|with|in) (?:the )?(.+)$/,
    )?.[1] ?? text.match(/^(?:the |any )?(?:latest |recent )?(?:the )?(.+) (?:news|headlines)$/)?.[1];
  if (!query) return;
  if (focusId && /^(?:this|that) (?:world|moon|planet)$/.test(query)) {
    const moon = moons.find((m) => m.id === focusId);
    const planet = planets.find((p) => p.id === focusId);
    if (query.endsWith('planet') && !planet) return;
    if (query.endsWith('moon') && !moon) return;
    return (moon ?? planet)?.name.replace(/^The /, '');
  }
  return newsSubject(query);
}

export function newsSubject(query: string) {
  return (
    subjects.find((name) => name.toLowerCase() === query) ??
    (Object.hasOwn(aliases, query) ? aliases[query] : undefined)
  );
}

// A tool can arrive without a transcript. Only pass known subjects and
// UTC windows to the reader. Never widen an invalid request to all stories.
export function newsTool(
  open: (topic?: string, period?: PublicationWindow, headlines?: boolean) => Promise<string>,
) {
  return async (params: unknown = {}) => {
    const invalid = 'Unknown news filter. Ask for one astronomy subject or a supported publication period. Do not guess.';
    if (!params || typeof params !== 'object' || Array.isArray(params)) return invalid;
    const { topic, period, headlines } = params as Record<string, unknown>;
    if (headlines !== undefined && typeof headlines !== 'boolean') return invalid;
    const subject = typeof topic === 'string' && topic.length <= 80
      ? newsSubject(topic.trim().toLowerCase().replace(/’/g, "'").replace(/^the /, '')) : undefined;
    if (topic !== undefined && !subject) return invalid;
    if (period !== undefined && period !== 'today' && period !== 'yesterday' &&
        period !== 'this week' && period !== 'last 7 days') return invalid;
    const dates = period ? newsQuery('news ' + period).period : undefined;
    return open(subject, dates, headlines === true);
  };
}

const terms: Record<string, RegExp> = {
  S106: /\b(?:s ?106|sh(?:arpless)? ?2-106|celestial snow angel)\b/i,
  Moon: /\bthe moon\b/i,
  sunsets: /\b(?:sunsets?|solstices?)\b/i,
  Sun: /\b(?:sun|sunspots?|solar (?:flare|storm|wind|corona)\w*)\b/i,
  Webb: /\b(?:webb|jwst)\b/i,
  'black holes': /\bblack holes?\b/i,
  supernovae: /\b(?:supernovae?|supernovas|exploding stars?)\b/i,
  asteroids: /\basteroids?\b/i,
  comets: /\bcomets?\b/i,
  exoplanets: /\bexoplanets?\b/i,
  galaxies: /\bgalax(?:y|ies)\b/i,
  nebulae: /\bnebulae?\b/i,
  stars: /\b(?:stars?|stellar)\b/i,
};
export function selectReports(items: NewsItem[], topic?: string, period?: PublicationWindow) {
  if (period) items = items.filter(({published}) => published >= period.first && published <= period.last);
  if (!topic) return items;
  const match = terms[topic];
  return items.filter((item) => {
    const text = reportSubjects(item.title) + ' ' + reportSubjects(item.excerpt);
    return match
      ? match.test(text)
      : (' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ').includes(
          ' ' + topic.toLowerCase() + ' ',
        );
  });
}
export function noReport(topic: string) {
  return (
    'No match for ' +
    topic +
    ' in the available NASA headlines and summaries. Do not infer there is no news elsewhere. Offer “space news” for all available stories.'
  );
}

// Use the same subjects for filtering and visiting. A generic satellite
// reference ("the moon Titan") must not introduce Earth's Moon.
const satelliteNames = new Set(moons.map(m => m.id));
export function reportSubjects(text: string) {
  return text
    .replace(/’/g, "'")
    .replace(/\bthe moon\s+(\w+)/gi, (phrase, next: string) =>
      satelliteNames.has(next.toLowerCase()) || next.toLowerCase() === 'of' ? next : phrase)
    .replace(/\b(?:the moon|earth's moon|lunar|Moon(?= Base))\b/gi, 'the Moon')
    .replace(/\bthe Red Planet\b/g, 'Mars')
    .replace(/\bmartian\b/gi, 'Mars')
    .replace(/\bEarth Observatory\b/gi, '')
    .replace(/\b(?:Earth|Mars|Jupiter|Neptune|Saturn|Venus)[- ](?:like|sized?|mass|class)\b/gi, '')
    .replace(/\b(?:super|near)[- ]Earth\b/gi, '');
}
