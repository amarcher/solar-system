import { beforeAll, expect, it } from 'vitest';
import { preload } from './AstronomyService';
import { DEFAULT_OBSERVER } from './types';
import { readShadowTime, shadowPath, sharedShadowSite } from './sharedShadows';
import { twinShadowView } from './twinShadows';

beforeAll(async () => {
  await preload();
});
it('shares only the UTC minute and accepts social tags without importing other scene state', () => {
  const center = new Date('2026-12-19T00:19Z');
  const query = '?sky=twins&at=2026-12-19T00:19Z';
  expect(shadowPath(center)).toBe('/' + query);
  expect(readShadowTime('/', query + '&utm_source=class&fbclid=demo')).toEqual(center);
  expect(readShadowTime('/ar', query)).toBeUndefined();
  for (const search of [
    query + '&at=another',
    query + '&sky=tonight',
    query + '&scene=kraken',
    query + '&lat=30',
    query.replace('12-19', '02-31'),
    query.replace('Z', ''),
  ])
    expect(readShadowTime('/', search)).toBeUndefined();
  expect(sharedShadowSite(center)).toEqual(DEFAULT_OBSERVER);
});
it('chooses a common night viewpoint even when Greenwich is in daylight', () => {
  const center = new Date('2026-12-15T11:00Z');
  expect(twinShadowView(center, DEFAULT_OBSERVER)).toBeUndefined();
  const site = sharedShadowSite(center)!;
  expect(site).toBeDefined();
  expect(twinShadowView(center, site)).toBeDefined();
  expect(sharedShadowSite(new Date('2026-12-19T12:00Z'))).toBeUndefined();
});
