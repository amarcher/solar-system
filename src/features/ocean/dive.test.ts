import { expect, it } from 'vitest';
import { Dive, diveRequest } from './dive';
import { linkedJourney } from '../../journey/routes';
import { linkedStudy } from '../../ar/arLink';
import { journeyRequest } from '../../journey/outerWorlds';

it('distinguishes an invitation to dive from a question about the science', () => {
  expect(diveRequest('Could we go under Europa’s ice?')).toBe('europa');
  expect(diveRequest('Dive into the ocean of Enceladus', 'europa')).toBe('enceladus');
  expect(diveRequest('Dive under the ice', 'europa')).toBe('europa');
  expect(diveRequest('What might live under the ice?', 'europa')).toBeUndefined();
  expect(diveRequest('Dive under the ice', 'titan')).toBeUndefined();
  expect(journeyRequest('Start The Ocean Worlds', false)).toBe('oceans');
});
it('keeps illumination, motion and viewpoint independent', () => {
  const d = new Dive('enceladus', false);
  const command = (q: string) =>
    d.command(q, () => {
      throw Error('unexpected exit');
    });
  command('pause');
  command('Turn off the lamp');
  command('Descend to the seafloor');
  expect(d.deep).toBe(true);
  expect(d.light).toBe(false);
  expect(d.paused).toBe(true);
  command('Ascend to the ice');
  expect(d.deep).toBe(false);
  expect(d.brief()).toContain('Artist’s impression');
  d.drag(4, 9);
  expect(d.pitch).toBe(Math.PI / 2);
});
it('resumes the right web chapter and limits room launches to the stationary exhibit', () => {
  const query = 'journey=ocean-worlds&plumes=1';
  const moon = '/planets/saturn/moons/enceladus?';
  expect(linkedStudy(moon + query)).toBe('oceans');
  expect(linkedJourney(new URLSearchParams(query))?.index).toBe(0);
  for (const [scene, index] of [
    ['enceladus-ocean', 1],
    ['europa-ocean', 4],
  ] as const) {
    const q = 'journey=ocean-worlds&ocean=1&stop=' + scene;
    expect(linkedJourney(new URLSearchParams(q))?.index).toBe(index);
    expect(linkedStudy(moon + q)).toBeUndefined();
  }
});

it('describes the imagined cleft only under Europa’s ice', () => {
  const dive = new Dive('europa', false);
  expect(dive.brief()).toContain('layered cleft overhead is imagined');
  dive.depth(true);
  expect(dive.brief()).not.toContain('cleft');
  expect(new Dive('enceladus', false).brief()).not.toContain('cleft');
});
