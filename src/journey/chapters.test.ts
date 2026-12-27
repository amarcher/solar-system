import { describe, expect, it } from 'vitest';
import { chapterRequest, destinations } from './chapters';
import { routes } from './routes';

describe('spoken journey navigation', () => {
  for (const { title, chapters } of Object.values(routes)) {
    it('can find each stop in ' + title, () => {
      chapters.forEach(({ scene, title }, i) => {
        expect(chapterRequest('Go to stop ' + (i + 1), chapters, 0)).toBe(i);
        expect(chapterRequest('Skip to the chapter called ' + title, chapters, 0)).toBe(i);
        expect(chapterRequest('Show me chapter ' + destinations[scene], chapters, 0)).toBe(i);
      });
      expect(chapterRequest('Return to the first stop', chapters, 1)).toBe(0);
      expect(chapterRequest('Take me to the last chapter', chapters, 0)).toBe(chapters.length - 1);
    });
  }
  const { chapters } = routes['ocean-worlds'];
  it('answers questions without launching the next scene', () => {
    expect(chapterRequest('What’s next?', chapters, 1)).toContain('Kraken Mare');
    expect(chapterRequest('Where are we going next?', chapters, 4)).toContain('final stop');
    expect(chapterRequest('List the stops', chapters, 0)).toContain('5. Europa’s ocean');
    expect(chapterRequest('Take me to stop 0', chapters, 0)).toContain('5 stops');
    expect(chapterRequest('Go to chapter six', chapters, 1)).toContain('5 stops');
    expect(chapterRequest('Stella, could you take me to stop three?', chapters, 1)).toBe(2);
    expect(chapterRequest('Jump to the third chapter', chapters, 0)).toBe(2);
  });
  it('leaves unrelated requests, negations and inactive journeys alone', () => {
    for (const q of ['Go to Jupiter', 'Why go to stop three?', 'Stop', 'Do not go to stop three',
      'Stop the flight', 'List my bookmarks', 'Take me to the next stop', 'Show me the third moon'])
      expect(chapterRequest(q, chapters, 1)).toBeUndefined();
    expect(chapterRequest('Skip to chapter 2', chapters, -1)).toBeUndefined();
  });
});
