import { expect, it, vi } from 'vitest';
import { storyArchive, wantsStoryArchive } from './storyArchive';
import { newsBrief, recentNews } from './news';
import { headsetNews } from '../ar/headsetNews';

const now = Date.parse('2026-12-17T18:00Z');

it('keeps the release date separate from observation time and the fresh feed', () => {
  const stories = storyArchive('Mars', now);
  expect(new Set(stories.map(item => item.link)).size).toBe(16);
  expect(stories[0].published).toBe('2026-12-08');
  expect(stories[0].excerpt).toContain('2025');
  expect(newsBrief(stories)).toContain('Never present it as current news');
  expect(storyArchive(undefined, Date.parse('2026-12-01')).map(s=>s.title)).toEqual(['Voyager 1, a light-day from home', 'Dragonfly’s landing region on Titan gets a name', 'How Juno looked inside Io without landing', 'Why Ganymede’s auroras hint at an ocean', 'Cassini caught sunlight bouncing off a sea on Titan', 'Cassini catches a plume on Enceladus']);
  expect(storyArchive(undefined, Date.parse('2025-01-01')).map(s=>s.archived)).toEqual(['juno-io', 'ganymede-aurora', 'cassini-glint', 'cassini-plumes']);
  expect(storyArchive(undefined, Date.parse('2014-10-29')).map(s=>s.archived)).toEqual(['cassini-plumes']);
  expect(storyArchive(undefined, Date.parse('2012-03-11'))).toEqual([]);
});

it('only opens the archive on explicit requests', () => {
  expect(wantsStoryArchive('Stella, show me the NASA archive.')).toBe(true);
  expect(wantsStoryArchive('Read us archived stories')).toBe(true);
  for (const text of ['NASA news', 'What happened today?', 'Never open the NASA archive', 'Open the telescope archive'])
    expect(wantsStoryArchive(text)).toBe(false);
});

it('separates archived stories from network metadata even for the same item', async () => {
  const [item] = storyArchive(undefined, now);
  vi.spyOn(Date, 'now').mockReturnValue(now);
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([item])));
  try {
    const [fresh] = await recentNews();
    expect(fresh.link).toBe(item.link);
    expect(fresh.archived).toBeUndefined();
    expect(newsBrief([fresh])).toContain('NASA Science feed');
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});

it('keeps the headset in the archive through an image visit and fetches again for news', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  try {
    const load = vi.fn(async () => []);
    const photo = vi.fn(() => true);
    const guide = headsetNews(() => false, load, photo);
    expect(await guide.begin('Space news', true)).toContain('feed is unavailable');
    const story = await guide.begin('Open the NASA archive', false);
    expect(story).toContain('NASA archive');
    await guide.begin('Show me the image', false);
    expect(photo).toHaveBeenCalledWith('sn2023ono');
    expect(await guide.begin('Back to the story', false)).toBe(story);
    expect(await guide.begin('Next story', false)).toContain('Valle Grande');
    expect(load).toHaveBeenCalledTimes(1);
    expect(await guide.begin('Space news', true)).toContain('feed is unavailable');
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    vi.restoreAllMocks();
  }
});

it('offers the dated Dragonfly report separately and returns from its map', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  try {
    for (const topic of ['Titan','Dragonfly']) {
      const photo = vi.fn(() => true);
      const guide = headsetNews(() => false, async () => [storyArchive('Mars', now)[0]], photo);
      expect(await guide.open(topic)).toContain('September 2, 2026');
      expect(photo).not.toHaveBeenCalled();
      const story = await guide.begin('Open the NASA archive', false);
      expect(story).toContain('Ahmakiq Undae');
      await guide.begin('Show me the landing map', false);
      expect(photo).toHaveBeenLastCalledWith('landingMap');
      expect(await guide.begin('Back to the story', false)).toBe(story);
    }
  } finally {
    vi.restoreAllMocks();
  }
});

it('keeps Juno evidence, an unavailable cutaway and a return separate from live news', async () => {
  const visit=vi.fn(()=>false);
  const load=vi.fn(async()=>[storyArchive('Mars',now)[0]]);
  const guide=headsetNews(visit,load);
  expect(await guide.open('Io')).toContain('December 12, 2024');
  expect(guide.begin('Do not open the Juno story',false)).toBeUndefined();
  const story=await guide.begin('Open the Juno story',false);
  expect(story).toContain('NASA archive');
  expect(story).toContain('2024-12-12');
  expect(await guide.begin('How did Juno measure that?',false)).toContain('Juno and Galileo');
  expect(await guide.begin('Could there still be a deeper ocean?',false)).toContain('uncertain');
  expect(visit).not.toHaveBeenCalled();
  expect(await guide.begin('Show me inside Io',false)).toContain('unavailable');
  visit.mockReturnValue(true);
  expect(await guide.begin('Show me the cutaway',false)).toContain('illustrated Io cutaway');
  expect(visit).toHaveBeenCalledWith('inside-io');
  expect(await guide.begin('Back to the story',false)).toBe(story);
  expect(load).toHaveBeenCalledTimes(1);
});

it('offers Cassini only as a dated alternative and keeps evidence questions in the story', async () => {
  const load = vi.fn(async () => []);
  const photo = vi.fn(() => true);
  const visit = vi.fn(() => false);
  const news = headsetNews(visit, load, photo);
  const missing = await news.begin('Any news about Kraken Mare?', true);
  expect(missing).toContain('feed is unavailable');
  expect(missing).toContain('October 30, 2014');
  expect(photo.mock.calls.flat().filter(Boolean)).toEqual([]);
  const archived = await news.begin('Open the Cassini story', false);
  expect(archived).toContain('NASA archive');
  expect(archived).toContain('show me the reflection');
  expect(await news.begin('When was the image taken?', false, true)).toContain('August 21, 2014');
  expect(await news.begin('Does this prove there are waves?', false, true)).toContain('cannot resolve');
  expect(visit).not.toHaveBeenCalled();
  expect(photo.mock.calls.flat().filter(Boolean)).toEqual([]);
  await news.begin('Show me the reflection', false);
  expect(photo).toHaveBeenLastCalledWith('vims');
  expect(await news.begin('Back to the story', false)).toContain('Cassini caught sunlight');
  expect(load).toHaveBeenCalledTimes(1);
});

it('does not turn a mention or negation into a Cassini visit', () => {
  const photo = vi.fn(() => true);
  const news = headsetNews(() => false, async () => [], photo);
  for (const text of ['Do not open the Cassini story', 'What was the Cassini story?', 'Show me the reflection'])
    expect(news.begin(text, false)).toBeUndefined();
  expect(photo).not.toHaveBeenCalled();
});

it('offers Ganymede only after the Hubble release and keeps its archive context', () => {
  expect(storyArchive('Ganymede', Date.parse('2015-03-11')).some(s=>s.archived==='ganymede-aurora')).toBe(false);
  const report = storyArchive('Ganymede', Date.parse('2015-03-12'))[0];
  expect(report.archived).toBe('ganymede-aurora');
  expect(newsBrief([report])).toContain('Never present it as current news');
});

it('keeps the Enceladus observation separate from publication, live news and the Titan story', async () => {
  const visit = vi.fn(() => true);
  const load = vi.fn(async () => []);
  const guide = headsetNews(visit, load);
  expect(await guide.begin('Any news about Enceladus?', true)).toContain('open the Enceladus story');
  expect(load).toHaveBeenCalledOnce();
  expect(guide.begin('Do not open the Enceladus story', false)).toBeUndefined();
  const story = await guide.begin('Open the Cassini story about Enceladus', false);
  expect(story).toContain('2012-03-12');
  expect(story).toContain('NASA archive');
  expect(await guide.begin('When was this photo taken?', false)).toContain('February 20, 2012');
  expect(await guide.begin('Where was the Sun?', false)).toContain('165 degrees');
  expect(visit).not.toHaveBeenCalled();
  for (const [message, id] of [['Show me the photo', 'limb'], ['Show the mosaic', 'jets'], ['Explore the model', 'model']]) {
    await guide.begin(message, false);
    expect(visit).toHaveBeenLastCalledWith('plumes-' + id);
    expect(await guide.begin('Back to the story', false)).toBe(story);
    expect(visit).toHaveBeenLastCalledWith('close-plumes');
  }
  expect(await guide.begin('Open the Cassini story', false)).toContain('2014-10-30');
  expect(load).toHaveBeenCalledOnce();
});

it('keeps Curiosity’s record distinct from the earlier panorama report', () => {
  const selfie = (date: string) => storyArchive(undefined, Date.parse(date))
    .find(item => item.archived === 'curiosity-selfie');
  expect(selfie('2026-12-22')).toBeUndefined();
  expect(selfie('2026-12-23')?.published).toBe('2026-12-23');
  const panorama = storyArchive('Curiosity', Date.parse('2026-12-23'))[0];
  expect(panorama.link).not.toBe(selfie('2026-12-23')?.link);
});
