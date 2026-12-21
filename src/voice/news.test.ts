import { expect, it, vi } from 'vitest';
import { newsItems } from '../../api/astronomy-news';
import { astronomyNews } from './news';
const date = '2026-12-10';
function report(link = 'https://science.nasa.gov/missions/test/', published = date) {
  return (
    '<item><title>Jupiter &amp; Io</title><pubDate>' +
    published +
    '</pubDate><link>' +
    link +
    '</link><description><![CDATA[<p>Example of a dated report.</p>]]></description></item>'
  );
}
it('selects dated NASA items, rejects impersonation and removes markup', () => {
  const xml =
    report() +
    report('https://science.nasa.gov.example.com/missions/test/') +
    report(undefined, '2026-09-01') +
    report(undefined, '2027-01-01');
  expect(newsItems(xml, Date.parse(date))).toEqual([
    {
      title: 'Jupiter & Io',
      link: 'https://science.nasa.gov/missions/test/',
      published: date,
      excerpt: 'Example of a dated report.',
    },
  ]);
});
it.each(['Lunar ice', 'Martian dunes'])('admits %s without a second topic keyword', title => {
  const xml = report().replace('Jupiter &amp; Io', title);
  expect(newsItems(xml, Date.parse(date)).map(item => item.title)).toEqual([title]);
});

it('avoids making news claims when offline', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  try {
    expect(await astronomyNews()).toContain('Do not guess');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps observation dates intact, drops duplicates and sorts within a day', () => {
  const first = report().replace(
    'Example of a dated report.',
    'A flyby on Sept. 23, 2025, showed the planet.',
  );
  const second = report('https://science.nasa.gov/missions/second/', date + 'T15:00:00Z');
  const items = newsItems(first + second + first, Date.parse(date + 'T20:00:00Z'));
  expect(items).toHaveLength(2);
  expect(items[0].link).toContain('second');
  expect(items[1].excerpt).toBe('A flyby on Sept. 23, 2025, showed the planet.');
});

it('falls back to complete text for a truncated RSS description with an editorial correction', () => {
  const item = report()
    .replace('Example of a dated report.', 'Editors Note: Updated on Dec. 1, 2026. Some scientists […]')
    .replace(
      '</item>',
      '<content:encoded><![CDATA[<p>Researchers observed a moon.</p>]]></content:encoded></item>',
    );
  expect(newsItems(item, Date.parse(date))[0].excerpt).toBe('Researchers observed a moon.');
});

it('uses the checked summary only for the exact release and lets it expire', () => {
  const link = 'https://science.nasa.gov/missions/hubble/nasas-hubble-catches-an-exploding-star/';
  const xml = report(link).replace('Jupiter &amp; Io', 'Hubble catches an exploding star');
  expect(newsItems(xml, Date.parse(date))[0].excerpt).toContain('SN 2023ono');
  expect(newsItems(xml.replace(link, link + 'other/'), Date.parse(date))[0].excerpt).not.toContain(
    'SN 2023ono',
  );
  expect(newsItems(xml, Date.parse('2027-01-15'))).toEqual([]);
});

it('clarifies the ambiguous Coalsack feed only for the verified Cygnus report', () => {
  const link = 'https://science.nasa.gov/missions/hubble/hubble-reveals-the-darker-side-of-star-formation/';
  const xml = report(link, '2026-12-15').replace('Example of a dated report.', 'The Coalsack Nebula.');
  const now = Date.parse('2026-12-16');
  expect(newsItems(xml, now)[0].excerpt).toContain('Northern Coalsack in Cygnus');
  expect(newsItems(xml.replace(link, link + 'other/'), now)[0].excerpt).toBe('The Coalsack Nebula.');
  expect(newsItems(xml, Date.parse('2027-01-16'))).toEqual([]);
});

it('recognizes the solstice feature even with an empty APOD feed description, keeping the publication window',()=>{
 const link='https://science.nasa.gov/image-article/apod-2026-december-20-solstice-a-year-of-california-sunsets/';
 const xml=report(link,'2026-12-20').replace('Jupiter &amp; Io','A Year of California Sunsets').replace('Example of a dated report.', '');
 const items=newsItems(xml,Date.parse('2026-12-21'));
 expect(items[0].excerpt).toContain('December 2024 to December 2025');
 expect(newsItems(xml, Date.parse('2026-12-19'))).toHaveLength(0);
 expect(newsItems(xml, Date.parse('2027-01-22'))).toHaveLength(0);
});

it('reads APOD explanations without reading RSS boilerplate, navigation or credits aloud', () => {
  const feed = report('https://science.nasa.gov/image-article/apod-example/')
    .replace('Example of a dated report.', 'The post A spiral appeared first on NASA Science .')
    .replace('</item>', '<content:encoded><![CDATA[<p>Menu. Archive.</p><p><strong>Explanation:</strong> Stars light up the <a>dust</a>.</p><p>Tomorrow. Credits.</p>]]></content:encoded></item>');
  expect(newsItems(feed, Date.parse(date))[0].excerpt).toBe('Stars light up the dust.');
  expect(newsItems(feed.replace('Explanation:', 'Other:'), Date.parse(date))[0].excerpt).toBe('');
});

it('pairs a curated summary only with the exact NASA article', async () => {
  const { spiralReport } = await import('../data/ngc1365');
  const { reportImage, storyPhoto } = await import('../features/atlas/targets');
  const { link, published, excerpt } = spiralReport;
  expect(newsItems(report(link, published), Date.parse(published))[0].excerpt).toBe(excerpt);
  expect(reportImage(link)).toBeUndefined();
  expect(storyPhoto(link)).toMatchObject({ id: 'ngc1365', related: true });
  expect(storyPhoto(link + 'other/')).toBeUndefined();
});

it('allows only the reviewed SMD report, once and within the news window', async () => {
  const { detectorReport } = await import('../data/dragns');
  const xml = (url: string) => '<item><title>Dragonfly</title><link>'+url+'</link><pubDate>2026-12-18</pubDate></item>';
  const feed = xml(detectorReport.link).repeat(2) + xml(detectorReport.link + 'other/');
  expect(newsItems(feed, Date.parse('2026-12-21'))).toEqual([{...detectorReport, title:'Dragonfly', published:'2026-12-18'}]);
  expect(newsItems(feed, Date.parse('2027-02-01'))).toEqual([]);
});
