import { expect, it } from 'vitest';
import { compareMist, mistAmount } from './titanMist';

it('temporarily lifts mist in one flight without changing its time', () => {
  const clock = { value: 21 };
  for (const text of ['Keep the mist', 'Is the mist real?', 'Do not lift the mist', 'Hide the controls'])
    expect(compareMist(text, clock, false)).toBeUndefined();
  expect(mistAmount(clock)).toBe(1);
  expect(compareMist('Stella, can we see it without the fog?', clock, false)).toContain('eight seconds');
  const now = performance.now();
  expect(mistAmount(clock, now + 450)).toBeCloseTo(.5, 1);
  expect(mistAmount(clock, now + 1200)).toBe(0);
  expect(mistAmount({ value: 21 }, now + 1200)).toBe(1);
  expect(mistAmount(clock, now + 7550)).toBeCloseTo(.5, 1);
  expect(mistAmount(clock, now + 8010)).toBe(1);
  compareMist('Lift the mist', clock, true);
  expect(mistAmount(clock)).toBe(0);
  expect(clock.value).toBe(21);
});
