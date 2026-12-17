import { beforeAll, expect, it } from 'vitest';
import { preload, getHorizontalPosition } from './AstronomyService';
import { halfPass, ioShadowDistance, nextIoShadow } from './skyShadow';
import { DEFAULT_OBSERVER as site } from './types';
import { skyRequest } from '../voice/guideRequests';

beforeAll(async () => {
  await preload();
});
it('brackets a central Io shadow crossing in darkness at the chosen site', () => {
  const start = new Date('2026-12-17T00:00Z');
  const d = nextIoShadow(start, site)!;
  expect(d.toISOString()).toContain('2026-12-17T05:57:');
  expect(ioShadowDistance(d, site)).toBeLessThan(0.01);
  for (const delta of [-halfPass, 0, halfPass]) {
    const time = new Date(+d + delta);
    expect(getHorizontalPosition('sun', time, site).altitude).toBeLessThan(-6);
    expect(getHorizontalPosition('jupiter', time, site).altitude).toBeGreaterThan(10);
    expect(ioShadowDistance(time, site)).toBeLessThan(1);
  }
  expect(nextIoShadow(start, { ...site, latitude: -88 })).toBeNull();
  expect(nextIoShadow(d, site)!.getTime()).toBeGreaterThan(+d + halfPass);
});
it('respects factual questions, negations and a specific request for Europa’s staged scene', () => {
  expect(skyRequest('Stella, show me Io’s shadow on Jupiter')).toEqual({ kind: 'shadow' });
  expect(skyRequest('Restore my sky')).toEqual({ kind: 'restore' });
  for (const m of ["Do not show me Io's shadow", 'What is Io’s shadow?', 'Show me Io’s shadow from Europa'])
    expect(skyRequest(m)).toBeUndefined();
});
