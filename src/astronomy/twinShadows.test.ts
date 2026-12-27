import { beforeAll, it, expect } from 'vitest';
import { preload, getHorizontalPosition } from './AstronomyService';
import { DEFAULT_OBSERVER as site } from './types';
import { nextTwinShadows, twinShadowView } from './twinShadows';
import { halfPass } from './skyShadow';
import { skyRequest } from '../voice/guideRequests';
beforeAll(async () => {
  await preload();
});
it('finds separate shadow cores during the December 15 published overlap', () => {
  // https://skyandtelescope.org/astronomy-news/explore-the-shadows-of-jupiters-moons/
  // 05:20–06:46 EST. Chicago stays dark through the replay.
  const chicago = { latitude: 41.88, longitude: -87.63, elevation: 180 };
  const result = nextTwinShadows(new Date('2026-12-15T00:00Z'), chicago)!;
  expect(result.toISOString().slice(0, 10)).toBe('2026-12-15');
  expect(+result).toBeGreaterThan(Date.parse('2026-12-15T10:20Z'));
  expect(+result).toBeLessThan(Date.parse('2026-12-15T11:46Z'));
  expect(twinShadowView(new Date('2026-12-15T10:00Z'), chicago)).toBeUndefined();
});
it('checks the site, sunlight, separate hits and full replay window', () => {
  const start = new Date('2026-12-17T00:00Z');
  const result = nextTwinShadows(start, site)!;
  expect(result.toISOString()).toBe('2026-12-19T00:19:00.000Z');
  expect(twinShadowView(result, site)?.direction).toBe('below');
  for (const n of [-10, 0, 10])
    expect(twinShadowView(new Date(+result + n * 60000), site)?.score).toBeGreaterThan(0);
  for (const d of [-halfPass, 0, halfPass]) {
    const at = new Date(+result + d);
    expect(getHorizontalPosition('jupiter', at, site).altitude).toBeGreaterThan(10);
    expect(getHorizontalPosition('sun', at, site).altitude).toBeLessThan(-6);
  }
  expect(nextTwinShadows(result, site)!.getTime()).toBeGreaterThan(+result + halfPass);
  expect(nextTwinShadows(start, { ...site, latitude: -89 })).toBeNull();
});
it('keeps the Earth view distinct from a staged transit or an eclipse', () => {
  for (const m of [
    'Show me two shadows on Jupiter',
    'Watch a double shadow transit from Earth',
    'Find Io and Europa’s shadows',
  ])
    expect(skyRequest(m)).toEqual({ kind: 'twins' });
  for (const m of [
    'Show me both shadows from Europa',
    'Do not show me two shadows on Jupiter',
    'Show me a double eclipse',
    'What is a double shadow transit?',
  ])
    expect(skyRequest(m)).toBeUndefined();
});
