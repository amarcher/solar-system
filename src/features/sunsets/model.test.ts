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

it('calculates local solar dates, including the opposite hemisphere and date line', async () => {
  for (const [latitude, longitude] of [
    [34.01, -118.495],
    [-33.86, 151.2],
    [0, 179.99],
    [0, -179.99],
  ]) {
    const view = new Sunsets(true, { latitude, longitude, elevation: 0 }, 2025);
    await view.ready;
    expect(view.status).toBe('ready');
    view.compare(true);
    expect(view.separation).toBeCloseTo(Math.abs(Number(view.samples[6]) - Number(view.samples[12])), 5);
    expect(view.command('How far apart are they?', () => {})).toContain(view.separation!.toFixed(1));
    view.seek(6);
    expect(view.bearing).toBeGreaterThan(290);
    if (latitude === 34.01) view.samples.forEach((value, i) => expect(value).toBeCloseTo(azimuths[i], 3));
    expect(view.brief()).not.toContain(String(longitude));
    expect(view.nearest((view.bearing - 270) / view.span)).toEqual(6);
  }
});
it('shows gaps in Tromsø without drawing or selecting fictitious sunsets', async () => {
  const view = new Sunsets(true, { latitude: 69.65, longitude: 18.96, elevation: 0 }, 2026);
  await view.ready;
  expect(view.reading).toContain('Polar night');
  expect(view.command('Compare June and December', () => {})).toMatch(/Polar day.*Polar night/);
  expect(view.comparing).toBe(false);
  expect(view.light).toBe(0);
  expect(view.command('Show me June', () => {})).toContain('Polar day');
  expect(view.light).toBe(0);
  expect(view.span).toBeGreaterThan(86);
  for (let i = 0; i <= 120; i++) {
    view.seek(i / 10);
    if (view.notice) expect(view.light).toBe(0);
  }
  expect(view.command('Show me March', () => {})).toContain('west');
  expect(view.light).toBe(1);
  for (const x of [-0.4, 0, 0.4]) expect(typeof view.samples[view.nearest(x)]).toBe('number');
});

it('pauses the year for two sunsets and selects the December of the same year', () => {
  const view = new Sunsets(false);
  const ask = (line: string) => view.command(line, () => {});
  view.tick(0.1);
  const before = view.month;
  expect(ask('Stella, can we compare June and December?')).toContain('57.3 degrees');
  view.tick(0.1);
  expect(view.month).toBe(before);
  expect(view.playing).toBe(false);
  expect(view.nearest(view.stops[12])).toBe(12);
  expect(view.nearest(view.stops[6])).toBe(6);
  ask('Show one sunset');
  expect(view.comparing).toBe(false);
  expect(view.month).toBe(before);
  ask('Show both sunsets');
  expect(ask('Show me December')).toContain('December 21, 2025');
  expect(view.comparing).toBe(false);
  view.compare(true);
  ask('Resume');
  expect(view.playing).toBe(true);
  expect(view.comparing).toBe(false);
});

it('recalculates every northern sunset and keeps California out of the explanation', async () => {
  const view = Sunsets.northernSky(true);
  const site = new Sunsets(true, { latitude: 60, longitude: 30, elevation: 0 }, 2025);
  await site.ready;
  site.samples.forEach((value, index) => {
    expect(view.samples[index]).toBeCloseTo(Number(value), 3);
    expect(Math.abs(view.stops[index])).toBeLessThan(0.4);
  });
  expect(view.command('Compare June and December', () => {})).toContain('105.5');
  expect(view.command('Why does it move?', () => {})).not.toContain('57 degrees');
  expect(view.command('Show me June', () => {})).toContain('55.1° north');
  expect(view.brief()).toContain('Saint Petersburg');
});
