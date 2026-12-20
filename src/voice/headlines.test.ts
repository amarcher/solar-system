import { describe, expect, it, vi } from 'vitest';
import { headlineTurn, refineHeadlines } from './headlines';
import { refineNews } from './newsTopic';
import { headsetNews } from '../ar/headsetNews';

const items = [
  'Earth-sized planet',
  'Hubble catches an exploding star',
  'Hubble views star formation',
  'Hubble at Mars',
  'Mars dust',
].map((title, i) => ({
  title,
  excerpt: i === 0 ? 'A comparison with Mars.' : '',
  published: '2026-12-15',
  link: 'https://science.nasa.gov/test-' + i,
}));
describe('choosing a spoken headline', () => {
  it.each([
    ['Stella, read me the supernova story', 1],
    ['The one about the exploding star', 1],
    ['Could you open the star formation article?', 2],
    ['The second one', 1],
  ])('%s', (message, index) => expect(headlineTurn(message, 0, items)).toEqual({ index }));
  it('uses only the current page of titles and keeps the original numbers', () => {
    expect(headlineTurn('The Hubble one', 0, items)?.error).toContain('among 2, 3');
    expect(headlineTurn('The Hubble one', 3, items)).toEqual({ index: 3 });
    for (const phrase of ['Mars', 'Earth', 'art', 'unlisted private phrase']) {
      const error = headlineTurn('Read the ' + phrase + ' story', 0, items)?.error;
      expect(error).toContain('No matching title');
      expect(error).not.toContain('unlisted private phrase');
    }
  });
  it.each([
    'Show me Mars',
    'Do not open the Hubble story',
    'Back to the story',
    'Open the archived Juno story',
    'Next story',
  ])('leaves %s alone', (message) => expect(headlineTurn(message, 0, items)).toBeUndefined());
  it('keeps dates when changing subjects and rejects unknown subjects', () => {
    const period = { label: 'Yesterday', first: '2026-12-15', last: '2026-12-15' };
    expect(refineNews('How about JWST?', 'Mars', period)).toEqual({ topic: 'Webb', period });
    expect(refineNews('What about Hubble today?', 'Mars', period)).toMatchObject({
      topic: 'Hubble',
      period: { label: 'Today' },
    });
    expect(refineNews('What about my address?', 'Mars', period)).toBeUndefined();
  });
  it('keeps a headset clarification and refinements in one snapshot, including after a miss', async () => {
    const load = vi.fn(async () => items);
    const visit = vi.fn(() => true);
    const news = headsetNews(visit, load);
    await news.begin('Read the headlines', true);
    expect(await news.begin('The Hubble story', false)).toContain('among 2, 3');
    expect(await news.begin('Just Hubble', false)).toContain('NASA headlines.');
    expect(await news.begin('The star formation one', false)).toContain(items[2].link);
    expect(await news.begin('And Titan?', false)).toContain('No match for Titan');
    expect(await news.begin('What about Hubble?', false)).toContain(items[1].link);
    expect(load).toHaveBeenCalledTimes(1);
    expect(visit).not.toHaveBeenCalled();
  });
});

it('returns to the original page of the feed when widening to all headlines', () => {
  expect(refineHeadlines('All headlines', items, items[4], false, 'Mars')).toMatchObject({
    headlines: true,
    items,
    index: 3,
    topic: undefined,
    period: undefined,
  });
  expect(refineHeadlines('All stories', items, items[4], true, 'Mars')).toMatchObject({
    headlines: false,
    index: 4,
  });
});
