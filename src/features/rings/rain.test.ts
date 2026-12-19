import { it, expect } from 'vitest';
import { RingVisit } from './edge';
import { rainLatitude, polarRadius, showRain } from './rain';
import { ringChapters, ringScene, ringDemo, visitRing } from '../../journey/rings';
import { journeyRequest } from '../../journey/outerWorlds';
import { linkedJourney } from '../../journey/routes';

it('ends every dipole path on the oblate atmosphere in either hemisphere', () => {
  for (const L of [1.26, 1.4, 1.63, 1.95]) {
    const lat = rainLatitude(L);
    expect(lat).toBeGreaterThan(Math.acos(Math.sqrt(1 / L)));
    for (const a of [lat, -lat]) {
      const r = L * Math.cos(a) ** 2;
      expect(Math.hypot(r * Math.cos(a), (r * Math.sin(a)) / polarRadius)).toBeCloseTo(1, 5);
    }
  }
});
it('only travels on an explicit request and restores each chapter', () => {
  expect(showRain('What is ring rain?')).toBe(false);
  expect(showRain('Show Saturn’s ring rain')).toBe(true);
  expect(journeyRequest('Start the Life and Death of Rings', false)).toBe('rings');
  expect(journeyRequest('How did the life and death of rings begin?', true)).toBeUndefined();
  const id = 'life-of-rings';
  ringChapters.forEach(({ scene }, index) =>
    expect(linkedJourney(new URLSearchParams({ journey: id, stop: scene }))).toEqual({ id, index }),
  );
  expect(linkedJourney(new URLSearchParams({ journey: id, stop: 'io' }))).toBeUndefined();
});
it('keeps paths, time and guidance independent, including reduced motion', () => {
  const v = new RingVisit(true);
  visitRing(v, 'ring-rain');
  expect(ringScene(v)).toBe('ring-rain');
  expect(v.rain?.visible).toBe(false);
  ringDemo(v, 'paths');
  expect(v.rain?.visible).toBe(true);
  v.advance(0.04, true);
  expect(v.rain?.seconds).toBe(0);
  v.command('resume', () => {});
  v.command('hide the paths', () => {});
  v.advance(0.05, true);
  expect(v.rain?.visible).toBe(false);
  expect(v.rain?.seconds).toBe(0.05);
  v.command('pause', () => {});
  v.command('show the paths', () => {});
  v.advance(0.05, true);
  expect(v.rain?.seconds).toBe(0.05);
  visitRing(v, 'ring-pan');
  expect(ringScene(v)).toBe('ring-pan');
  expect(v.rain).toBeUndefined();
});
