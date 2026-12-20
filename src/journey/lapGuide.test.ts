import { expect, it } from 'vitest';
import { ResonanceClock, moonRates } from '../features/pilot/alignment';
import { lapGuide } from './lapGuide';

it.each(moonRates)('follows one counted orbit at %sx across the phase wrap', (rate) => {
  const clock = new ResonanceClock(rate);
  clock.current = 29;
  const stages: string[] = [];
  const unsubscribe = clock.subscribe(() => {
    const stage = clock.lapStage();
    if (stage) stages.push(stage);
  });
  const guide = () => lapGuide('count', clock.lapStage(), false, false);
  clock.playLap();
  expect(guide()?.line).not.toContain('Four laps');
  for (let i = 0; i < (32 * 20) / rate + 2; i++) clock.advance(0.05);
  expect(stages).toEqual(['first', 'second', 'complete']);
  expect(clock.current).toBe(29);
  expect(guide()?.action).toBe('meeting');
  clock.revisit('io', true);
  expect(clock.current).toBe(8);
  expect(guide()?.line).toContain('Io and Europa line up');
  expect(guide()?.action).toBe('replayCount');
  clock.advance(0.1);
  expect(clock.current).toBe(8);
  clock.playLap('Replay this lap');
  expect(clock.current).toBe(29);
  expect(clock.completedOrbits('io')).toBe(0);
  unsubscribe();
});
it('withdraws the result on rewind and keeps a steady bulge separate from a pulse', () => {
  const clock = new ResonanceClock();
  clock.playLap('', true);
  const read = (circular = false) => lapGuide('stretch', clock.lapStage(), clock.lightingTracks, circular);
  clock.scrubPortrait(32);
  expect(read()?.line).toContain('Trace backward');
  clock.endScrub();
  expect(read()?.line).toContain('Four turns');
  expect(read(true)?.line).toContain('steady glow');
  clock.scrubPortrait(3);
  clock.endScrub();
  expect(read()?.line).toContain('Which moon');
  clock.clearLap();
  expect(read()).toBeUndefined();
  expect(lapGuide('rain', 'complete', true, false)).toBeUndefined();
  expect(lapGuide('stretch', 'second', false, false)).toBeUndefined();
});
