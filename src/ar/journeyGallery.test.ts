import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gallery, browseJourneys, gallerySelection } from './journeyGallery';
import { routes } from '../journey/routes';

it('packs the authored journeys into three rows of distinct local pictures', () => {
  expect(gallery).toHaveLength(9);
  expect(new Set(gallery.map((c) => c.path)).size).toBe(9);
  expect(gallery.map((c) => c.id).sort()).toEqual([...Object.keys(routes), 'pale'].sort());
  for (const [i, c] of gallery.entries()) {
    expect(existsSync('public/scenes/' + c.path)).toBe(true);
    expect(gallerySelection('open ' + c.title, -1)).toEqual({ index: i, describe: false });
    expect(gallerySelection('tell me about ' + c.title, 1)).toEqual({ index: i, describe: true });
  }
});

it('keeps browsing and questions separate from committing a destination', () => {
  expect(browseJourneys('Hey Stella, could we see the guided journeys?')).toBe(true);
  expect(browseJourneys('What tours are available?')).toBe(true);
  expect(browseJourneys('Start the ocean worlds')).toBe(false);
  expect(gallerySelection('What is that one?', -1)).toBeUndefined();
  expect(gallerySelection('Open number 10', 0)).toBeUndefined();
  expect(gallerySelection('Preview the ninth journey', -1)).toEqual({ index: 8, describe: true });
  expect(gallerySelection('Open that one', 8)).toEqual({ index: 8, describe: false });
  expect(gallerySelection('Tell me about the third one', 2)).toEqual({ index: 2, describe: true });
  expect(gallerySelection('Open the sixth tour', 2)).toEqual({ index: 5, describe: false });
  expect(gallerySelection('Open Kraken Mare', 0)).toBeUndefined();
});
