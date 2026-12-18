import { expect, it, vi } from 'vitest';
import { headsetNews } from '../ar/headsetNews';
import { createTurnGuard } from './guideRequests';
import { newsTopic, selectReports } from './newsTopic';
import { newsWorlds, newsFollowUp, publicationAnswer } from './newsWorlds';
it.each([
  ['Jupiter’s icy moon Europa', ['jupiter', 'europa']],
  ['Moon phases on the Moon', ['moon']],
  ['Lunar craters', ['moon']],
  ['Martian ice', ['mars']],
  ['The moon Titan', ['titan']],
  ['Saturn’s moon Titan and the Moon', ['saturn', 'titan', 'moon']],
  ['The moon of Saturn', ['saturn']],
  ['The Moon and the moon Titan', ['moon', 'titan']],
  ['A lunar eclipse seen from Earth', ['moon', 'earth']],
  ['Saturn’s moon Titan and Titan’s dunes', ['saturn', 'titan']],
  ['A near-Earth asteroid', []],
  ['A super-Earth and a Neptune-sized planet', []],
  ['An Earth-like planet orbiting a nearby star', []],
  ['How stars form', []],
] as const)('offers relevant worlds for %s', (headline, expected) => {
  expect(newsWorlds(headline).map((w) => w.id)).toEqual(expected);
});
it('requires a choice for a multi-world story and handles precise follow-ups', () => {
  const worlds = newsWorlds('Jupiter and Europa');
  expect(newsFollowUp('Europa', worlds, worlds)?.target?.id).toBe('europa');
  expect(newsFollowUp('Europa', worlds)).toBeUndefined();
  expect(newsFollowUp('Show me that', worlds)?.question).toContain('Which world');
  expect(newsFollowUp('Can you show me that moon?', worlds)?.target?.id).toBe('europa');
  expect(newsFollowUp('Take me to Jupiter', worlds)?.target?.id).toBe('jupiter');
  expect(newsFollowUp("Don't show me Jupiter", worlds)).toBeUndefined();
  expect(newsFollowUp('Show me that', [])?.question).toContain('No matching');
  expect(newsFollowUp('Show me that', newsWorlds('Mars'))?.target?.id).toBe('mars');
});

const story = {
  title: 'A Gold View of the Blue Planet',
  excerpt: 'ESCAPADE flew by Earth en route to the Red Planet.',
  published: '2026-12-18',
  link: 'https://science.nasa.gov/earth/earth-observatory/a-gold-view-of-the-blue-planet/',
};

it('uses the report summary when the headline names no worlds', () => {
  expect(newsTopic('Any ESCAPADE news?')).toBe('ESCAPADE');
  expect(selectReports([story],'Mars')).toEqual([story]);
  const worlds = newsWorlds(story.title, story.excerpt);
  expect(worlds.map(w=>w.id)).toEqual(['earth','mars']);
  expect(newsFollowUp('Show me that planet',worlds)?.question).toContain('Earth or Mars');
  expect(newsFollowUp('Take me to the Red Planet',worlds)?.target?.id).toBe('mars');
  expect(newsWorlds('Mars rovers','Images sent to Earth').map(w=>w.id)).toEqual(['mars']);
  expect(newsWorlds('Bennu sample','Returned to Earth')).toEqual([]);
  expect(newsWorlds('Voyager 1','A light-day from Earth')).toEqual([]);
  expect(newsWorlds('New worlds','Earth Observatory saw a super-Earth and a Mars-sized body')).toEqual([]);
  expect(newsWorlds('Discovery','A red planet orbiting a distant star')).toEqual([]);
});

it('answers about the report date without mistaking an event or a clock command for a request', () => {
  expect(publicationAnswer('When was this published?',story)).toContain('2026-12-18');
  expect(publicationAnswer('When was the photo taken?',story)).toBeUndefined();
  expect(publicationAnswer('Go to December 18',story)).toBeUndefined();
  const turn = createTurnGuard();
  turn.begin('news');
  for (const name of ['set_time','show_rubin_finds','track_mission','go_back','navigate_to_planet'])
    expect(turn.duplicate(name)).toBe(true);
  expect(turn.duplicate('get_astronomy_news')).toBe(false);
  turn.begin();
  expect(turn.duplicate('set_time')).toBe(false);
});

it('keeps the same headset story through a publication question, choice and visit', async () => {
  const visit = vi.fn(()=>true);
  const guide = headsetNews(visit,async()=>[story]);
  const initial = await guide.begin('Any ESCAPADE news?',true);
  expect(initial).toContain('Earth, Mars');
  expect(await guide.begin('When did NASA publish this?',false)).toContain('2026-12-18');
  expect(await guide.begin('Show me that planet',false)).toContain('Which world');
  expect(visit).not.toHaveBeenCalled();
  await guide.begin('The second one',false);
  expect(visit).toHaveBeenCalledWith('mars');
  expect(await guide.begin('Back to the story',false)).toBe(initial);
});

it('resolves a trip only against the requested story and spoken options', () => {
  const worlds = newsWorlds('Europa, Jupiter and Saturn');
  const options = newsFollowUp('Take us to that planet', worlds)?.choices;
  expect(options?.map(w => w.id)).toEqual(['jupiter', 'saturn']);
  expect(newsFollowUp('The second one', worlds, options)?.target?.id).toBe('saturn');
  expect(newsFollowUp('The third one', worlds, options)?.question).toContain('Jupiter or Saturn');
  expect(newsFollowUp('Go there', worlds, options)?.choices).toEqual(options);
  expect(newsFollowUp('The second one', worlds)).toBeUndefined();
  expect(newsFollowUp('Take me there', worlds)?.question).toContain('Which world');
  expect(newsFollowUp('Could we fly there?', newsWorlds('Titan'))?.target?.id).toBe('titan');
  expect(newsFollowUp('Go there', [])?.question).toContain('No matching');
  for (const question of ['Do not take me there', 'How long to fly there?', 'Is the first one bigger?'])
    expect(newsFollowUp(question, worlds, options)).toBeUndefined();
});

it('keeps lunar and Titan reports distinct through a headset visit and return', async () => {
  const fly = vi.fn(() => true);
  const news = headsetNews(fly, async () => [
    { ...story, title: 'The moon Titan', excerpt: '', link: 'https://science.nasa.gov/missions/test-titan/' },
    { ...story, title: 'Lunar terrain', excerpt: '', link: 'https://science.nasa.gov/missions/test-moon/' },
  ]);
  expect(await news.begin('Any lunar news?', true)).toContain('Lunar terrain');
  expect(fly).not.toHaveBeenCalled();
  expect(await news.begin('Fly me to the Moon', false)).toContain('related model');
  expect(fly).toHaveBeenCalledWith('moon');
  expect(await news.begin('Back to the story', false)).toContain('Lunar terrain');
  expect(await news.begin('Any Titan news?', true)).toContain('The moon Titan');
  expect(await news.begin('Take me to that moon', false)).toContain('related model');
  expect(fly).toHaveBeenLastCalledWith('titan');
});
