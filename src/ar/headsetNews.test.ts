import { goldReport } from '../voice/escapade';
import { betaReport } from '../voice/coronagraph';
import { voyagerReport } from '../data/voyager';
import { expect, it, vi } from 'vitest';
import { headsetNews } from './headsetNews';
import type { NewsItem } from '../voice/news';

const stories = ['Jupiter and Europa', 'Mars'].map((title, i) => ({
  title,
  excerpt: 'Example.',
  published: '2026-12-10',
  link: 'https://science.nasa.gov/missions/' + i,
}));

it('keeps spoken reports in place and requires a choice before visiting a world', async () => {
  const fly = vi.fn(() => true);
  const load = vi.fn(async () => stories);
  const news = headsetNews(fly, load);
  const opening = news.begin('Space news', true);
  expect(news.open()).toBe(opening);
  expect(await opening).toContain(stories[0].link);
  expect(load).toHaveBeenCalledTimes(1);
  expect(await news.begin('Next story', false)).toContain(stories[1].link);
  expect(news.begin('How cold is Mars?', false, true)).toBeUndefined();
  expect(await news.begin('Previous story', false)).toContain(stories[0].link);
  expect(await news.begin('Show me that', false)).toContain('Which world');
  expect(fly).not.toHaveBeenCalled();
  expect(await news.begin('Europa', false)).toContain('related model');
  expect(fly).toHaveBeenCalledWith('europa');
  expect(news.begin('Next story', false)).toBeUndefined();
});

it('drops a late report when the visitor moves on', async () => {
  let finish!: (value: NewsItem[]) => void;
  const pending = new Promise<NewsItem[]>((resolve) => {
    finish = resolve;
  });
  const news = headsetNews(
    () => true,
    () => pending,
  );
  const first = news.begin('News', true);
  news.begin('Land on Titan', false);
  finish(stories);
  expect(await first).toContain('moved on');
  expect(news.begin('Next story', false)).toBeUndefined();
});

it('returns to the same spoken report after a visit without refetching or moving again', async () => {
  const load = vi.fn(async () => stories);
  const visit = vi.fn(() => true);
  const news = headsetNews(visit, load);
  await news.begin('Space news', true);
  await news.begin('Next story', false);
  await news.begin('Show me Mars', false);
  expect(news.begin('Why is Mars red?', false, true)).toBeUndefined();
  expect(news.begin("Don't go back to the story", false)).toBeUndefined();
  expect(await news.begin('Stella, take me back to the story', false)).toContain(stories[1].link);
  expect(await news.begin('Next story', false)).toContain(stories[0].link);
  expect(visit).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledTimes(1);
});

it('keeps a requested subject through duplicate calls, a detour and a missing story', async () => {
  const visit = vi.fn(() => true);
  const news = headsetNews(visit, async () => stories);
  const answer = news.begin('Any Mars news?', true);
  expect(news.open()).toBe(answer);
  expect(await answer).toContain(stories[1].link);
  expect(visit).not.toHaveBeenCalled();
  await news.begin('Show me that planet', false);
  expect(visit).toHaveBeenCalledWith('mars');
  expect(await news.begin('Back to the story', false)).toContain(stories[1].link);
  expect(await news.begin('News about Mimas', true)).toContain('No match for Mimas');
  expect(news.begin('Show me that', false)).toBeUndefined();
  expect(await news.begin('Space news', true)).toContain(stories[0].link);
  expect(visit).toHaveBeenCalledTimes(1);
});

it('looks up the current headset focus without navigating or substituting its parent', async () => {
  const visit = vi.fn();
  const news = headsetNews(visit, async () => stories);
  expect(await news.begin('News about this moon', false, false, 'europa')).toContain(stories[0].link);
  expect(await news.begin('News about this moon', false, false, 'io')).toContain('No match for Io');
  expect(visit).not.toHaveBeenCalled();
});

it('offers Voyager instead of sending a visitor to Earth from its milestone report', async () => {
  const visit = vi.fn(() => true);
  const load = vi.fn(async () => [voyagerReport, ...stories]);
  const news = headsetNews(visit, load);
  expect(await news.begin('Space news', true)).toContain('send a signal to Voyager');
  expect(await news.begin('Show me that', false)).toContain('Opening Voyager');
  expect(visit).toHaveBeenCalledWith('voyager');
  expect(await news.begin('Back to the story', false)).toContain(voyagerReport.link);
  expect(await news.begin('Next story', false)).toContain(stories[0].link);
  expect(load).toHaveBeenCalledTimes(1);
});

it('offers photographs only for the exact verified release and returns to its index', async () => {
  const { supernovaRelease } = await import('../data/supernova');
  const open = vi.fn(() => true);
  const story = { ...stories[0], title: 'Hubble catches an exploding star' };
  const news = headsetNews(vi.fn(), async () => [story, { ...story, link: supernovaRelease }], open);
  expect(await news.begin('News about supernovae', true)).not.toContain('matching telescope photo');
  expect(await news.begin('Show me the image', false)).toContain('No matching');
  const report = await news.begin('Next story', false);
  expect(report).toContain('matching telescope photo');
  expect(await news.begin('Do not show me the photo', false, true)).toBeUndefined();
  expect(open).not.toHaveBeenCalledWith('sn2023ono');
  await news.begin('Can we see the photo from this story?', false);
  expect(open).toHaveBeenCalledWith('sn2023ono');
  expect(await news.begin('Back to the story', false)).toBe(report);
  expect(open).toHaveBeenLastCalledWith();
});

it('keeps the subject during a date refinement without fetching or moving the scene', async () => {
  const fly = vi.fn(() => true);
  const load = vi.fn(async () => stories.map((item,i) => ({
    ...item, published: new Date(Date.now()-i*86400000).toISOString().slice(0,10),
  })));
  const news = headsetNews(fly,load);
  expect(await news.begin('Any Mars news today?',true)).toContain('No match for Mars');
  expect(await news.begin('What about yesterday?',false)).toContain('Spoken report 1 of 1');
  expect(await news.open()).toContain('"title":"Mars"');
  expect(await news.begin('All stories',false)).toContain('Spoken report 2 of 2');
  expect(load).toHaveBeenCalledTimes(1);
  expect(fly).not.toHaveBeenCalled();
});

it('plays Roman only for the matching report and returns to the same place in the queue', async () => {
  const photo = vi.fn(() => true);
  const news = headsetNews(() => false, async () => [stories[0], betaReport], photo);
  await news.begin('Space news', true);
  expect(news.begin('Play the video', false, true)).toBeUndefined();
  expect(await news.begin('Next story', false)).toContain('play the video');
  await news.begin('Play the video', false);
  expect(photo).toHaveBeenCalledWith('beta-carinae');
  expect(await news.begin('Back to the story', false)).toContain(betaReport.link);
  expect(await news.begin('Previous story', false)).toContain(stories[0].link);
});

it('distinguishes Terra publication from observations and returns to that story', async () => {
  const { terraReport } = await import('../voice/terra');
  const photo = vi.fn(() => true);
  const news = headsetNews(() => false, async () => [terraReport, ...stories], photo);
  expect(await news.begin('Space news', true)).toContain('compare the images');
  const answer = await news.begin('When were these images taken?', false, true);
  expect(answer).toMatch(/December 17, 2026.*February 24, 2000.*November 30, 2026/);
  expect(photo).not.toHaveBeenCalledWith('terra');
  expect(await news.begin('Compare both', false)).toContain('Opening the Terra');
  expect(photo).toHaveBeenCalledWith('terra');
  expect(await news.begin('Back to the story', false)).toContain(terraReport.link);
  expect(await news.begin('Next story', false)).toContain(stories[0].link);
});

it('only opens the Clipper comparison on its own report and restores the story index', async () => {
  const { clipperReport } = await import('../voice/clipper');
  const photo = vi.fn(() => true);
  const news = headsetNews(() => false, async () => [stories[0], clipperReport, stories[1]], photo);
  await news.begin('Space news', true);
  news.begin('Compare both images', false, true);
  expect(photo).not.toHaveBeenCalledWith('clipper-earth');
  expect(await news.begin('Next story', false)).toContain(clipperReport.link);
  expect(await news.begin('Compare both images', false)).toContain('Opening the Europa Clipper');
  expect(photo).toHaveBeenCalledWith('clipper-earth');
  expect(await news.begin('Back to the story', false)).toContain(clipperReport.link);
  expect(await news.begin('Show me the flyby', false)).toContain('JPL prediction');
  expect(photo).toHaveBeenCalledWith('clipper-flyby');
  expect(await news.begin('Back to the story', false)).toContain(clipperReport.link);
  expect(await news.begin('Next story', false)).toContain(stories[1].link);
});

it('keeps the sample site tied to the Bennu report and restores it after inspection', async () => {
  const { bennuReport } = await import('../data/bennu');
  const visit = vi.fn(() => true);
  const close = vi.fn(() => true);
  const news = headsetNews(visit, async () => [stories[0], bennuReport], close);
  await news.begin('Space news', true);
  expect(news.begin('Show me the sample site', false, true)).toBeUndefined();
  expect(visit).not.toHaveBeenCalled();
  expect(await news.begin('Next story', false)).toContain(bennuReport.link);
  expect(await news.begin('Show me the sample site', false)).toContain('laser model');
  expect(visit).toHaveBeenCalledWith('nightingale');
  expect(await news.begin('Back to the story', false)).toContain(bennuReport.link);
  expect(await news.begin('Show me that asteroid', false)).toContain('laser model');
  expect(visit).toHaveBeenLastCalledWith('bennu');
});

it('opens the rover mosaic from the corresponding report and restores that exact story', async () => {
  const { marsReport } = await import('../features/curiosity/mars');
  const photo = vi.fn(() => true);
  const news = headsetNews(() => false, async () => [stories[0],marsReport],photo);
  await news.begin('Space news',true);
  news.begin('Show me the panorama',false,true);
  expect(photo).not.toHaveBeenCalledWith('curiosity');
  expect(await news.begin('Next story',false)).toContain(marsReport.link);
  expect(await news.begin('Show me the panorama',false)).toContain('Opening Curiosity');
  expect(photo).toHaveBeenCalledWith('curiosity');
  expect(await news.begin('Back to the story',false)).toContain(marsReport.link);
});

it('numbers a partial final headline page locally and follows the same snapshot back', async () => {
  const page = Array.from({length:5},(_,i)=>({...stories[0],title:'Title '+i,link:stories[0].link+i}));
  const load = vi.fn(async()=>page);
  const visit = vi.fn(()=>true);
  const news = headsetNews(visit,load);
  const first = await news.begin('Read the headlines',true);
  expect(first).toContain('Title 2');
  expect(first).not.toContain('Title 3');
  expect(await news.begin('Next headlines',false)).toContain('Title 4');
  expect(await news.begin('Third one',false)).toContain('not on this page');
  expect(await news.begin('Read the second story',false)).toContain(page[4].link);
  expect(await news.begin('Back to the headlines',false)).toContain('Title 3');
  expect(await news.begin('More headlines',false)).toEqual(first);
  expect(load).toHaveBeenCalledTimes(1);
  expect(visit).not.toHaveBeenCalled();
});

it('opens the requested Gold camera and restores the spoken report without another fetch', async () => {
  const photo = vi.fn(() => true);
  const load = vi.fn(async () => [{ ...goldReport, archived: undefined }]);
  const news = headsetNews(() => false, load, photo);
  const report = await news.begin('Any ESCAPADE news?', true);
  expect(report).toContain('compare both images');
  expect(await news.begin('When were these pictures taken?', false)).toContain('November 9, 2026');
  for (const [message, id] of [
    ['Show me infrared', 'escapade-ir'],
    ['Show me visible light', 'escapade-visible'],
    ['Compare both', 'escapade'],
  ]) {
    await news.begin(message, false);
    expect(photo).toHaveBeenLastCalledWith(id);
    expect(await news.begin('Back to the story', false)).toBe(report);
  }
  expect(load).toHaveBeenCalledTimes(1);
});

it('distinguishes the Webb companion from the APOD photograph and preserves the story', async () => {
  const { spiralReport } = await import('../data/ngc1365');
  const photo = vi.fn(() => true);
  const reader = headsetNews(() => false, async () => [spiralReport], photo);
  const story = await reader.begin('Space news about NGC 1365', true);
  expect(story).toContain('separate 2022 infrared observation');
  expect(story).not.toContain('matching telescope photo');
  expect(await reader.begin('Show me the Webb image', false)).toContain('separate 2022');
  expect(photo).toHaveBeenCalledWith('ngc1365');
  expect(await reader.begin('Back to the story', false)).toBe(story);
});

it('waits for a choice to open the detector model and returns to the same report', async () => {
  const { detectorReport } = await import('../data/dragns');
  const visit = vi.fn(() => true);
  const news = headsetNews(visit, async () => [{...detectorReport, published:'2026-12-18', title:'Dragonfly on Titan'}]);
  expect(await news.begin('Any Dragonfly news?', true)).toContain('show me the detectors');
  expect(visit).not.toHaveBeenCalled();
  expect(await news.begin('Show me that instrument', false)).toContain('DraGNS');
  expect(visit).toHaveBeenCalledWith('dragns');
  expect(await news.begin('back to the story', false)).toContain(detectorReport.link);
});

it('follows the solargraph to northern sunsets and returns to the same report', async () => {
  const { solargraphReport } = await import('../data/sunsets');
  const visit = vi.fn(() => true);
  const news = headsetNews(visit, async () => [solargraphReport]);
  expect(await news.begin('Any news about the solargraph?', true)).toContain('northern sunsets');
  expect(visit).not.toHaveBeenCalled();
  await news.begin('Show me a year of sunsets', false);
  expect(visit).toHaveBeenCalledWith('solargraph');
  expect(await news.begin('Back to the story', false)).toContain(solargraphReport.link);
});

it('returns from Odyssey to the same news item without reloading the feed', async () => {
  const { odysseyReport } = await import('../features/curiosity/odyssey');
  const photo = vi.fn(() => true);
  const load = vi.fn(async () => [stories[0], odysseyReport]);
  const news = headsetNews(() => false, load, photo);
  await news.begin('Space news',true);
  expect(await news.begin('Next story',false)).toContain('final images');
  expect(news.viewingOdyssey()).toBe(true);
  expect(await news.begin('Show me the final images',false)).toContain('Opening Odyssey');
  expect(photo).toHaveBeenCalledWith('odyssey');
  expect(await news.begin('Back to the story',false)).toContain(odysseyReport.link);
  expect(load).toHaveBeenCalledTimes(1);
});

it('keeps the lunar drone report available after visiting the illustrative pole', async () => {
  const report = {
    title: 'MoonFall lunar drones', excerpt: 'A mission in development.', published: '2026-12-23',
    link: 'https://www.nasa.gov/missions/moonfall/nasas-moonfall-lunar-drones-taking-shape-at-jpl/',
  };
  const visit = vi.fn(() => true);
  const news = headsetNews(visit, async () => [report]);
  expect(await news.begin('Any news about Moon Fall?', false)).toContain('72 hours');
  expect(await news.begin('How can they fly without air?', false)).toContain('six small rocket engines');
  expect(await news.begin('Why three days?', false)).toContain('fixed solar arrays');
  expect(await news.begin('Show me the south pole', false)).toContain('illustration');
  expect(visit).toHaveBeenCalledWith('shackleton');
  expect(await news.begin('Back to the report', false)).toContain(report.link);
  expect(visit).toHaveBeenLastCalledWith('close-shackleton');
});

it('returns from the related S106 Hubble view to the December feature', async () => {
  const { angelReport } = await import('../features/atlas/snowAngel');
  const open = vi.fn(() => true);
  const news = headsetNews(vi.fn(), async () => [angelReport], open);
  const report = await news.begin('News about S106', true);
  expect(report).toContain('Hubble and Subaru');
  open.mockClear(); // Starting a news session closes any previous photograph.
  await news.begin('Show me the Webb image', false, true);
  expect(open).not.toHaveBeenCalled();
  expect(await news.begin('Show me the Hubble image', false)).toContain('separate 2011 Hubble');
  expect(open).toHaveBeenCalledWith('s106');
  expect(await news.begin('Back to the story', false)).toBe(report);
});
