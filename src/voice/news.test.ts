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
