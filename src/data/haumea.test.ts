import { expect, it } from 'vitest';
import { newsItems } from '../../api/astronomy-news';
import { storyArchive } from '../voice/storyArchive';
import { haumeaCommand, haumeaReport } from './haumea';

it('binds the science summary only to the verified release and retains a dated archive', () => {
  const report = (url: string) => '<item><title>Hubble studies Haumea</title><link>' + url +
    '</link><pubDate>2026-12-21T15:00:28Z</pubDate><description>A new survey of Haumea.</description></item>';
  const now = Date.parse('2026-12-22');
  expect(newsItems(report(haumeaReport.link),now)[0].excerpt).toBe(haumeaReport.excerpt);
  expect(newsItems(report(haumeaReport.link+'update/'),now)[0].excerpt).not.toContain('rocky core');
  const later = Date.parse('2027-02-01');
  expect(newsItems(report(haumeaReport.link),later)).toEqual([]);
  expect(storyArchive('Haumea',later)[0]).toEqual(haumeaReport);
});

it('keeps a generic core request local to Haumea', () => {
  expect(haumeaCommand('Can we look inside Haumea?',false)).toBe('full');
  expect(haumeaCommand('Find the core',false)).toBeUndefined();
  expect(haumeaCommand('Show the icy mantle',true)).toBe('mantle');
});
