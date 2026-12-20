import { expect, it } from 'vitest';
import { noonShadow, shadowReading } from './earthRings';
import { seasonEntry, Seasons } from './model';
import { restoreStudy, studyLink } from '../interior/studyLink';
import { ringFrame } from '../../data/ringBands';

it('requires a deliberate experiment and never installs rings on the real Earth', () => {
  for (const q of [
    'Give Earth rings',
    'Show me Earth with Saturn’s rings',
    'Stella, could you put rings around Earth?',
    'What if Earth had rings?',
  ])
    expect(seasonEntry(q)).toEqual({ world: 'earth', upright: false, ringed: true });
  for (const q of [
    'Does Earth have rings?',
    'Show me Saturn’s rings',
    'Don’t give Earth rings',
    'Remove the rings',
  ])
    expect(seasonEntry(q)).toBeUndefined();
  expect(ringFrame('earth')).toBeUndefined();
});

it('locates the shadow in the winter hemisphere and reverses the ray back to the B ring', () => {
  expect(shadowReading(0)).toContain('parallel');
  for (const latitude of [-23.44, -12, 0.32, 13, 23.44]) {
    const spot = noonShadow(latitude)!;
    expect(spot * latitude).toBeLessThan(0);
    const phi = (spot * Math.PI) / 180;
    const r = Math.cos(phi) - Math.sin(phi) / Math.tan((latitude * Math.PI) / 180);
    expect(r).toBeCloseTo((91975 + 117500) / (2 * 60268), 9);
  }
});

it('keeps ring and tilt controls independent of time and clears the illustration on departure', async () => {
  const year = new Seasons(false, 'earth');
  await year.start();
  year.stop(0);
  const t = year.time;
  expect(year.command('Give Earth rings', () => {})).toContain('Imaginary Earth');
  expect(year.command('Where is the ring shadow?', () => {})).toContain('north at local noon');
  expect(year.command('Does Earth have rings?', () => {})).toContain('Earth has no rings');
  expect(year.ringed).toBe(true);
  year.select(6);
  expect(year.command('Where is the ring shadow?', () => {})).toContain('parallel');
  const url = new URL(studyLink(year, 'https://spaceexplorer.tech')!);
  const copy = new Seasons(false, 'earth');
  expect(restoreStudy(copy, url.search.replace('earth', 'saturn'))).toBe(false);
  expect(restoreStudy(copy, url.search)).toBe(true);
  await copy.start();
  expect(copy).toMatchObject({ upright: true, ringed: true, paused: true });
  year.command('Remove the rings', () => {});
  expect(year.time).toBe(t);
  expect(year.upright).toBe(true);
  expect(year.ringed).toBe(false);
  copy.compare('uranus');
  copy.compare('earth');
  expect(copy.ringed).toBe(false);
});
