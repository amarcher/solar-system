import { expect, it } from 'vitest';
import { guideRequest } from './guideRequests';
import { changePeriod, newsQuery, newsTopic, selectReports } from './newsTopic';

it.each([
  ['What’s new on Mars?', 'Mars'],
  ['Stella, could you read me the latest news from Hubble?', 'Hubble'],
  ['Show me any news about the Moon please.', 'Moon'],
  ['Is there any news about black holes?', 'black holes'],
  ['Any Io news?', 'Io'],
  ['Any news about the Celestial Snow Angel?', 'S106'],
  ['News about S 106', 'S106'],
  ['Any news about Juno?', 'Juno'],
  ['The latest Webb headlines', 'Webb'],
  ['What is the latest on the Milky Way?', 'Milky Way'],
])('recognizes a request for dated reports in %s', (message, topic) => {
  expect(guideRequest(message, true)).toBe('news');
  expect(newsTopic(message)).toBe(topic);
});

it.each([
  'Do not show me Mars news',
  'What is Mars like?',
  'Who writes the Hubble news?',
  'Any news on Mars then land on Titan?',
  'News about __proto__',
  'News about my friend',
])('keeps questions and unknown subjects out of the topic selector for %s', (message) => {
  expect(newsTopic(message)).toBeUndefined();
  expect(guideRequest(message, false)).not.toBe('news');
});

it('searches headlines and summaries by whole word without promoting comparisons', () => {
  const items = [
    'Mission to Europa',
    'Earth-sized planet',
    'Martian dunes',
    'Jupiter’s moon Io',
    'Lunar ice',
    'New asteroid',
  ].map((title, i) => ({
    title,
    excerpt: i === 0 ? 'NASA’s Europa Clipper flew past Earth.' : '',
    link: '',
    published: '',
  }));
  expect(selectReports(items, 'Io')).toEqual([items[3]]);
  expect(selectReports(items, 'Moon')).toEqual([items[4]]);
  expect(selectReports(items, 'Earth')).toEqual([items[0]]);
  expect(selectReports(items, 'Mars')).toEqual([items[2]]);
  expect(selectReports(items, 'Europa Clipper')).toEqual([items[0]]);
  expect(selectReports(items, 'asteroids')).toEqual([items[5]]);
  expect(selectReports(items, 'Titan')).toEqual([]);
  expect(selectReports(items)).toEqual(items);
});

it('resolves this world against the actual focus only when its kind matches', () => {
  expect(newsTopic('Any news about this moon?', 'moon')).toBe('Moon');
  expect(newsTopic('Any news about this moon?', 'titan')).toBe('Titan');
  expect(newsTopic('What’s new on this planet?', 'mars')).toBe('Mars');
  expect(newsTopic('What’s new on this planet?', 'titan')).toBeUndefined();
  expect(newsTopic('Is there news about this world?')).toBeUndefined();
  expect(newsTopic('News about Io', 'mars')).toBe('Io');
});

it.each([
  ['What’s new in space today?', undefined, '2027-01-01', '2027-01-01'],
  ['Stella, show me yesterday’s Hubble news.', 'Hubble', '2026-12-31', '2026-12-31'],
  ['Any news from Hubble this week?', 'Hubble', '2026-12-28', '2027-01-01'],
  ['This week’s NASA headlines', undefined, '2026-12-28', '2027-01-01'],
  ['News about Mars over the last seven days', 'Mars', '2026-12-26', '2027-01-01'],
])('restricts %s to actual UTC publication dates', (message, topic, first, last) => {
  expect(guideRequest(message, true)).toBe('news');
  expect(newsTopic(message)).toBe(topic);
  expect(newsQuery(message, Date.parse('2027-01-01T00:01Z')).period).toMatchObject({ first, last });
});

it('does not turn general date questions into a news request', () => {
  expect(guideRequest('What about yesterday?', true)).not.toBe('news');
  expect(guideRequest('Do not show yesterday’s Mars news', true)).not.toBe('news');
  expect(changePeriod('What about Mars yesterday?')).toBeUndefined();
  expect(newsQuery('What about yesterday?',Date.parse('2024-03-01')).period?.first).toBe('2024-02-29');
});
