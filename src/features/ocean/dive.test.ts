import { expect, it } from 'vitest';
import { Dive, diveRequest, probeRequest } from './dive';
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

it.each(['europa', 'enceladus'] as const)('holds the probe mid-dive on %s and resumes from there', body => {
  const d = new Dive(body, false);
  const command = (q: string) => d.command(q, () => {});
  command('descend');
  for (let i = 0; i < 100; i++) d.advanceDepth(.02);
  const halfway = d.advanceDepth(0);
  expect(halfway).toBeGreaterThan(0);
  expect(halfway).toBeLessThan(31);
  expect(command('pause')).toContain('In open water');
  d.drag(1, .3);
  command('Turn off the lamp');
  expect(d.advanceDepth(4)).toBe(halfway);
  command('resume');
  expect(d.advanceDepth(.02)).toBeGreaterThan(halfway);
  command('ascend');
  expect(d.advanceDepth(.08)).toBeLessThan(halfway);
  for (let i = 0; i < 500; i++) d.advanceDepth(.02);
  expect(d.advanceDepth(0)).toBe(0);
  expect(d.brief()).toContain('Ice ceiling');
});

it('cuts directly between depths for reduced motion and tracked headsets', () => {
  for (const d of [new Dive('europa', true), new Dive('europa', false, true)]) {
    d.depth(true);
    expect(d.advanceDepth(0)).toBe(31);
    expect(d.brief()).toContain('Seafloor');
    d.depth(false);
    expect(d.advanceDepth(0)).toBe(0);
  }
});

it('runs a replayable cryobot arrival without moving the observer through the ocean', () => {
  const d = new Dive('europa', false);
  const say = (q: string) => d.command(q, () => {});
  expect(probeRequest('What is a cryobot?')).toBe(false);
  expect(probeRequest('Melt through Europa’s ice')).toBe(true);
  expect(say('Can you show me the cryobot?')).toContain('imagined design');
  expect(d.advanceProbe(0)).toBeGreaterThan(6);
  const y = d.advanceProbe(3);
  expect(y).toBeLessThan(5);
  say('pause');
  expect(d.advanceProbe(5)).toBe(y);
  say('resume');
  d.advanceProbe(5);
  expect(d.probeStage).toBe('arrived');
  expect(d.advanceDepth(7)).toBe(0);
  say('Replay the cryobot');
  expect(d.advanceProbe(0)).toBeGreaterThan(y);
  say('Descend');
  expect(d.probeStage).toBe('hidden');
  const still = new Dive('europa', true);
  still.showProbe();
  expect(still.probeStage).toBe('arrived');
  const other = new Dive('enceladus', false);
  other.showProbe();
  expect(other.probeStage).toBe('hidden');
});
