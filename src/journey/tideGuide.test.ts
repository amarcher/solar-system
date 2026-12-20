import { it, expect } from 'vitest';
import { ResonanceClock } from '../features/pilot/alignment';
import { seekTide } from '../features/pilot/tideSource';
import { tideCue } from './tideGuide';

const onIo = { source: 'europa', target: 'io' } as const;
const onEuropa = { source: 'io', target: 'europa' } as const;

it('explains only the visible field, in the right direction', () => {
  expect(tideCue('ioPull', onIo)).toBeUndefined();
  expect(tideCue('europaPull', onEuropa)).toBeUndefined();
  expect(tideCue('ioPull')).toBeUndefined();
  expect(tideCue('ioPull', onEuropa)?.line).toContain('1.86 times');
  expect(tideCue('europaPull', onIo)?.line).toContain('far arrow');
});

it('follows an animated approach, instant comparison and release without stale claims', () => {
  const clock = new ResonanceClock();
  const current = () => tideCue('europaPull', onIo, clock.directTideStage);
  const observed: string[] = [];
  const end = clock.subscribe(() => observed.push(current()?.action ?? 'moving'));
  seekTide(clock, onIo, 'strongest', false, false);
  expect(current()?.action).toBe('finishTide');
  for (let i = 0; i < 500; i++) clock.advance(1 / 60);
  expect(current()?.action).toBe('distantTide');
  seekTide(clock, onIo, 'weakest', false, true);
  expect(current()?.line).toContain('84 times');
  expect(observed).toEqual(['finishTide', 'distantTide', 'closeTide']);
  clock.release();
  expect(current()?.line).toContain('far arrow');
  clock.seekPull('io-europa', 'strongest', false, true, 'pull');
  expect(clock.directTideStage).toBeUndefined();
  clock.seekPull('io-ganymede', 'strongest', false, true, 'tide');
  expect(clock.directTideStage).toBeUndefined();
  end();
});

it('finishes the chosen alignment without advancing the chapter or affecting other seeks', () => {
  const clock = new ResonanceClock();
  seekTide(clock, onEuropa, 'strongest', false, false);
  clock.advance(0.05);
  expect(clock.finishTideApproach()).toBe(true);
  expect(clock.current).toBeCloseTo(8);
  expect(clock.directTideStage).toBe('strongest');
  expect(clock.finishTideApproach()).toBe(false);
  clock.seekPull('io-europa', 'weakest', false, false);
  expect(clock.finishTideApproach()).toBe(false);
  expect(clock.held).toBe(false);
});
