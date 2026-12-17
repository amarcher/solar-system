import { expect, it } from 'vitest';
import { newsWorlds, newsFollowUp } from './newsWorlds';
it.each([
  ['Jupiter’s icy moon Europa', ['jupiter', 'europa']],
  ['Moon phases on the Moon', ['moon']],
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
  expect(newsFollowUp('Europa', worlds, true)?.target?.id).toBe('europa');
  expect(newsFollowUp('Europa', worlds)).toBeUndefined();
  expect(newsFollowUp('Show me that', worlds)?.question).toContain('Which world');
  expect(newsFollowUp('Can you show me that moon?', worlds)?.target?.id).toBe('europa');
  expect(newsFollowUp('Take me to Jupiter', worlds)?.target?.id).toBe('jupiter');
  expect(newsFollowUp("Don't show me Jupiter", worlds)).toBeUndefined();
  expect(newsFollowUp('Show me that', [])?.question).toContain('No matching');
  expect(newsFollowUp('Show me that', newsWorlds('Mars'))?.target?.id).toBe('mars');
});
