import { it, expect } from 'vitest';
import { ResonanceClock } from '../features/pilot/alignment';
import { seekTide } from '../features/pilot/tideSource';
import { compareIo, openPeak, tideCue } from './tideGuide';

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
  expect(observed).toEqual(['finishTide', 'distantTide', 'ioPeak']);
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

it('compares the two end states at one held phase, then offers the arrows again', () => {
  const clock = new ResonanceClock();
  seekTide(clock, onIo, 'weakest', false, true);
  expect(tideCue('europaPull', onIo, 'weakest')?.action).toBe('ioPeak');
  const actions: string[] = [];
  expect(
    openPeak(clock, (q) => {
      actions.push(q);
      return 'ok';
    }),
  ).toContain('flex peak');
  expect(actions).toEqual(['Show me inside Io', 'Hide tidal arrows']);
  const phase = clock.current;
  const cue = () =>
    tideCue('europaPull', undefined, undefined, { insideIo: true, driven: clock.ioForcing?.driven });
  expect(cue()?.action).toBe('roundIo');
  compareIo(clock, false);
  clock.advance(0.1);
  expect(clock.ioForcing?.fraction).toBe(0);
  expect(cue()?.action).toBe('ovalIo');
  compareIo(clock, true);
  clock.advance(0.1);
  expect(clock.ioForcing?.fraction).toBe(1);
  expect(cue()?.action).toBe('returnPull');
  expect(clock.held).toBe(true);
  expect(clock.current).toBe(phase);
});

it('keeps the alignment loop on Europa and avoids a flex peak on circular orbits', () => {
  expect(tideCue('ioPull', onEuropa, 'weakest')?.action).toBe('closeTide');
  expect(tideCue('europaPull', onIo, 'weakest', { circular: true })?.action).toBe('closeTide');
  expect(
    tideCue('europaPull', undefined, undefined, { insideIo: true, circular: true })?.action,
  ).toBeUndefined();
  const clock = new ResonanceClock();
  expect(openPeak(clock, () => undefined)).toBeUndefined();
  expect(clock.held).toBe(false);
});
