import { expect, it } from 'vitest';
import { goldBrief, goldCommand, goldReport } from './escapade';
import { storyArchive } from './storyArchive';
import { newsWorlds } from './newsWorlds';

it('keeps both model visits when the Gold story ages out of the live feed', () => {
  const [story] = storyArchive('ESCAPADE', Date.parse('2027-02-01'));
  expect(story).toEqual(goldReport);
  expect(newsWorlds(story.title, story.excerpt).map(world => world.id)).toEqual(['earth', 'mars']);
  expect(storyArchive(undefined, Date.parse('2026-12-17')).some(s => s.link === story.link)).toBe(false);
  expect(goldBrief(50)).toContain('November 9, 2026');
  expect(goldBrief(50)).toContain('December 18, 2026');
});

it('keeps generic wavelength requests local to the current image', () => {
  expect(goldCommand('Show me ESCAPADE’s photos of Earth', false)).toBe(50);
  expect(goldCommand('Compare both', true)).toBe(50);
  expect(goldCommand('Can we see the night side?', true)).toBe(100);
  expect(goldCommand('Show me visible light', true)).toBe(0);
  for (const text of ['Show me infrared', 'Compare the images', 'Show me visible light'])
    expect(goldCommand(text, false)).toBeUndefined();
  for (const text of ['Don’t show me infrared', 'What is infrared?', 'Show me Europa Clipper’s view'])
    expect(goldCommand(text, true)).toBeUndefined();
});
