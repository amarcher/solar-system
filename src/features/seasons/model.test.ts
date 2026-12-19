import { expect, it } from 'vitest';
import { Seasons, seasonRequest } from './model';
it('compares the same point in each uneven season and preserves playback', async () => {
  const year = new Seasons(false);
  await year.start();
  const { times } = year.data!;
  const fraction = (times[1] + 0.4 * (times[2] - times[1]) - times[0]) / (times[4] - times[0]);
  year.seek(fraction);
  expect(year.season).toBe('spring');
  year.command('Compare Saturn', () => {});
  const saturn = year.data!.times;
  expect((year.time - saturn[1]) / (saturn[2] - saturn[1])).toBeCloseTo(0.4, 9);
  expect(year.paused).toBe(true);
  year.command('Resume', () => {});
  year.compare('earth');
  year.compare('uranus');
  expect(year.fraction).toBeCloseTo(fraction, 9);
  expect(year.paused).toBe(false);
  year.advance(0.05);
  expect(year.fraction).toBeGreaterThan(fraction);
});
it('lands on each marked crossing, pauses and wraps in either direction', async () => {
  const year = new Seasons(true);
  await year.start();
  year.advance(1);
  expect(year.fraction).toBe(0);
  for (const i of [1, 2, 3, 0]) {
    year.step(1);
    expect(year.quarter).toBe(i);
    expect(year.paused).toBe(true);
  }
  year.step(-1);
  expect(year.quarter).toBe(3);
  year.select(2);
  expect(year.frame.latitude).toBeCloseTo(82.23, 1);
  year.select(4);
  expect(year.close).toBe(true);
  year.select(5);
  expect(year.close).toBe(false);
  expect(year.frame.latitude).toBeCloseTo(82.23, 1);
});
it('uses local seasons commands at Uranus and avoids unrelated questions', () => {
  expect(seasonRequest('Show me the seasons')).toBe(false);
  expect(seasonRequest('Show me the seasons', true)).toBe(true);
  expect(seasonRequest('Stella, can you show me a year on Uranus?')).toBe(true);
  expect(seasonRequest('How long is a year on Uranus?')).toBe(false);
});
