import { expect, it } from 'vitest';
import { Seasons, seasonEntry } from './model';
import { lunarGradient, tideReading } from './lunarTide';
import { restoreStudy, studyLink } from '../interior/studyLink';

it('shows the differential pull, not the acceleration of the whole Earth', () => {
  expect(lunarGradient(50)).toBe(8);
  expect(lunarGradient(150)).toBeCloseTo(8 / 27, 10);
  expect(tideReading(100)).toBe('384,400 km · 1× lunar tidal strength');
});

it('keeps unqualified commands local and questions observational', async () => {
  expect(seasonEntry('Stella, can you move the Moon closer to Earth?')).toMatchObject({
    world: 'earth',
    lunar: 50,
  });
  expect(seasonEntry('Move it closer')).toBeUndefined();
  expect(seasonEntry('Show me Europa’s tides')).toBeUndefined();
  expect(seasonEntry('Why does the Moon raise tides on Earth?')).toBeUndefined();
  const m = new Seasons(true, 'earth', true, true);
  await m.start();
  m.drag(-1, 0.32);
  m.magnify(1.5);
  m.seek(0.63);
  m.command('Explore lunar tides', () => {});
  expect(m.lunar).toBe(100);
  m.command('Move it closer', () => {});
  expect(m.command('Why two bulges?', () => {})).toContain('8×');
  m.command('resume', () => {});
  m.advance(0.04);
  expect(m.fraction).toBeGreaterThan(0);
  m.command('Go back', () => {
    throw Error('left orbit');
  });
  expect(m.lunar).toBeUndefined();
  expect(m).toMatchObject({
    world: 'earth',
    ringed: true,
    upright: true,
    paused: true,
    target: -1,
    pitch: 0.32,
    zoom: 1.5,
    fraction: 0.63,
  });
});
it('shares a paused comparison and rejects impossible or malformed positions', async () => {
  const m = new Seasons(false, 'uranus');
  await m.start();
  m.command('Move the moon closer', () => {});
  m.moveMoon(77);
  m.drag(0.54, 0.47);
  m.magnify(0.83);
  m.advance(0.06);
  const path = new URL(studyLink(m, 'https://example.org')!);
  const restored = new Seasons(false, 'uranus');
  expect(restoreStudy(restored, path.search)).toBe(true);
  expect(restored).toMatchObject({
    world: 'earth',
    lunar: 77,
    paused: true,
    target: 0.54,
    pitch: 0.47,
    zoom: 0.83,
  });
  expect(restored.fraction).toBeCloseTo(m.fraction, 9);
  for (const bad of ['earth,tide49', 'earth,tide151', 'saturn,tide77', 'earth,tide077', 'earth,tideNaN']) {
    const invalid = new Seasons(false);
    expect(restoreStudy(invalid, '?moment=1,' + bad + ',0,0,0,1')).toBe(false);
    expect(invalid.lunar).toBeUndefined();
  }
});
