import { it, expect } from 'vitest';
import * as A from 'astronomy-engine';
import { azimuths, Sunsets, sunsetRequest } from './model';

it('tracks sunset bearings clockwise from north at the Santa Monica reference site', () => {
  const site = new A.Observer(34.01, -118.495, 0);
  for (const [i, az] of azimuths.entries()) {
    const t = A.SearchRiseSet(A.Body.Sun, site, -1, new Date(Date.UTC(2024, 11 + i, 21, 18)), 1)!;
    const eq = A.Equator(A.Body.Sun, t, site, true, true);
    expect(A.Horizon(t, site, eq.ra, eq.dec).azimuth).toBeCloseTo(az, 3);
  }
});
it('keeps explanations stationary, respects reduced motion and ends on the last winter sunset', () => {
  const view = new Sunsets(true);
  view.tick(0.1);
  expect(view.month).toBe(0);
  expect(sunsetRequest('Show me a year of sunsets')).toBe(true);
  expect(sunsetRequest('Why do sunsets move?')).toBe(false);
  const back = () => {};
  expect(view.command('Show me June', back)).toContain('29.3° north');
  expect(view.command('Why does it move?', back)).toContain('57 degrees');
  expect(view.month).toBe(6);
  view.toggle();
  for (let i = 0; i < 100; i++) view.tick(0.1);
  expect(view.date).toBe('December 21, 2025');
  expect(view.playing).toBe(false);
});
