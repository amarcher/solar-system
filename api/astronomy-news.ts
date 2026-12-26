import { lmcReport } from '../src/data/lmc.js';
import { gaiaReport } from '../src/data/gaia.js';
import { haumeaReport } from '../src/data/haumea.js';
import { detectorReport } from '../src/data/dragns.js';
import { spiralReport } from '../src/data/ngc1365.js';
import { solargraphReport, sunsetReport } from '../src/data/sunsets.js';
import { fornaxReport } from '../src/data/fornax.js';
import {voyagerReport} from '../src/data/voyager.js';
import { bennuReport } from '../src/data/bennu.js';
import { northernRelease, northernSummary } from '../src/data/northernCoalsack.js';
import { supernovaRelease, supernovaSummary } from '../src/data/supernova.js';
// Fixed RSS endpoints. A single center outage should not take down the other feeds.
const sources = [
  // Science publishes only ten items per page, sometimes several pages a day.
  ...[1, 2, 3, 4, 5].map(page => 'https://science.nasa.gov/feed/' + (page === 1 ? '' : '?paged=' + page)),
  'https://www.nasa.gov/centers-and-facilities/jpl/feed/',
  'https://www.nasa.gov/centers-and-facilities/goddard/feed/',
];
function field(item: string, name: string) {
  const raw = item.split('<' + name + '>')[1]?.split('</' + name + '>')[0] ?? '';
  return raw
    .replace(/^<!\[CDATA\[|\]\]>$/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d{1,5});/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&[^;\s]{1,10};/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// RSS descriptions may end mid-sentence. Keep completed sentences only.
function summary(text: string) {
  text = text.replace(/(?:^|\s)The post .+? appeared first on NASA(?: Science)?\s*\.\s*$/i, '').trim();
  const sentences = text.split(/(?<=[.!?])\s+(?!\d)/);
  let excerpt = '';
  for (const sentence of sentences) {
    if (!/[.!?]$/.test(sentence) || sentence.includes('[…]')) break;
    if (excerpt.length + sentence.length > 360) break;
    if (/^editors?[’']?s? note:/i.test(sentence)) continue;
    excerpt = (excerpt + ' ' + sentence).trim();
    if (excerpt.length >= 120 && !/\b(?:Dr|Mr|Ms|Prof|U\.S|e\.g|i\.e)\.$/.test(excerpt)) break;
  }
  return excerpt;
}
function bodySummary(item: string, link: string) {
  if (!link.includes('/image-article/apod-')) return summary(field(item, 'content:encoded').slice(0, 1200));
  // APOD embeds navigation and credits around a single explanation.
  // Skip the page furniture even if NASA changes the template.
  const paragraph = item.split('<content:encoded>')[1]?.split('</content:encoded>')[0]
    ?.match(/<strong>Explanation:\s*<\/strong>([\s\S]*?)<\/p>/i)?.[1];
  return paragraph ? summary(field('<p>' + paragraph + '</p>', 'p').replace(/\s+([.,!?])/g, '$1').slice(0, 1200)) : '';
}
export function newsItems(xml: string, now = Date.now()) {
  const articles = [];
  const seen = new Set<string>();
  for (const item of xml.split('<item>').slice(1)) {
    const title = field(item, 'title');
    const link = field(item, 'link');
    const date = Date.parse(field(item, 'pubDate'));
    if (
      (link !== detectorReport.link && !/^https:\/\/(science|www)\.nasa\.gov\/(?:missions|solar-system|universe|earth|image-article|news-release|science-research|solar-system-exploration)\//.test(
        link,
      )) ||
      seen.has(link)
    )
      continue;
    if (!title || title.length > 200 || !Number.isFinite(date) || date > now || now - date > 30 * 86400000)
      continue;
    const excerpt =
      (link === gaiaReport.link && gaiaReport.excerpt) ||
      (link === haumeaReport.link && haumeaReport.excerpt) ||
      (link === detectorReport.link && detectorReport.excerpt) ||
      (link === spiralReport.link && spiralReport.excerpt) ||
      (link === solargraphReport.link && solargraphReport.excerpt) ||
      (link === sunsetReport.link && sunsetReport.excerpt) ||
      (link === lmcReport.link && lmcReport.excerpt) ||
      (link === fornaxReport.link && fornaxReport.excerpt) ||
      (link === voyagerReport.link && voyagerReport.excerpt) ||
      (link === bennuReport.link && bennuReport.excerpt) ||
      (link === northernRelease && northernSummary) ||
      (link === supernovaRelease && supernovaSummary) ||
      summary(field(item, 'description')) ||
      bodySummary(item, link);
    if (
      !/\b(voyager|dragonfly|bennu|earth|sun|lunar|moons?|planet\w*|asteroid\w*|comet\w*|exoplanet\w*|solar|stars?|stellar|starlight|mercury|venus|mars|martian|jupiter|saturn|uranus|neptune|pluto|titan|europa|enceladus|webb|hubble|galax\w+|black hole|cosmic|supernova|nebula|space telescope|universe)\b/i.test(
        title + ' ' + excerpt,
      )
    )
      continue;
    seen.add(link);
    articles.push({ title, link, date, excerpt });
  }
  return articles
    .sort((a, b) => b.date - a.date)
    .slice(0, 64)
    .map(({ date, ...item }) => ({ ...item, published: new Date(date).toISOString().slice(0, 10) }));
}
export async function GET() {
  const feeds = await Promise.all(
    sources.map(async (source) => {
      try {
        const response = await fetch(source, { signal: AbortSignal.timeout(5200), redirect: 'error' });
        if (response.ok) return await response.text();
      } catch {
        /* Use the remaining sources. */
      }
      return '';
    }),
  );
  const items = newsItems(feeds.join('\n'));
  if (items.length)
    return Response.json(items, {
      headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=1800' },
    });
  return Response.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
