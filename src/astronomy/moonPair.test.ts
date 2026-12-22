import { beforeAll, expect, it } from 'vitest';
import { getHorizontalPosition, preload } from './AstronomyService';
import { DEFAULT_OBSERVER } from './types';
import { pairAnswer, nextPair, pairGeometry, pairRequest, pairLook } from './moonPair';
import { Observatory } from '../ar/observatory';

beforeAll(async () => {
  await preload();
});

it('centers the short great-circle arc across north', () => {
  const pair = pairGeometry({ altitude: 60, azimuth: 358 }, { altitude: 60, azimuth: 2 });
  expect(Math.min(pair.azimuth, 360 - pair.azimuth)).toBeCloseTo(0);
  expect(pair.altitude).toBeGreaterThan(60);
  expect(pair.degrees).toBeCloseTo(2, 3);
});

it('uses site-specific apparent positions over an entire dark hour', () => {
  const from = new Date('2026-12-17T01:30Z');
  const dates = new Set<number>();
  for (const site of [
    DEFAULT_OBSERVER,
    { latitude: 40.73, longitude: -73.95, elevation: 0 },
    { latitude: -33.86, longitude: 151.2, elevation: 0 },
  ]) {
    const pair = nextPair(from, site)!;
    expect(pair).toBeDefined();
    dates.add(+pair.center);
    expect(+pair.center - pair.half).toBeGreaterThanOrEqual(+from);
    for (let i = -30; i <= 30; i += 2) {
      const at = new Date(+pair.center + i * 60000);
      const moon = getHorizontalPosition('moon', at, site);
      const planet = getHorizontalPosition(pair.id, at, site);
      expect(Math.min(moon.altitude, planet.altitude)).toBeGreaterThanOrEqual(12);
      expect(getHorizontalPosition('sun', at, site).altitude).toBeLessThanOrEqual(-8);
      const mid = pairLook(pair.id, at, site);
      expect(pairGeometry(mid, moon).degrees).toBeCloseTo(pairGeometry(mid, planet).degrees, 7);
      expect(mid.degrees).toBeLessThanOrEqual(pair.span + 0.01);
    }
  }
  expect(dates.size).toBeGreaterThan(1);
});

it('does not move a polar daylight observer or promise an event', async () => {
  const model = new Observatory({ latitude: 89, longitude: 0, elevation: 0 });
  await model.start(new Date('2026-06-01T00:00Z'));
  const time = model.time;
  expect(model.showPair()).toContain('No suitable');
  expect(model.time).toBe(time);
  expect(model.pair).toBeUndefined();
});

it('returns to the same ceiling, target and clock after a room observation', async () => {
  const model = new Observatory();
  await model.start(new Date('2026-12-17T01:30Z'));
  model.room = model.ceiling = true;
  model.setRunning(false);
  const { time, selected, bearing } = model;
  const ask = (message: string) => model.command(message, () => {});
  expect(ask('Can we see the Moon next to a bright planet?')).toContain('sky window');
  expect(ask('How far apart are they?')).toMatch(/Moon widths.*times as far/);
  expect(model.bearing).toBe(bearing);
  expect(model.target?.id).toBe(model.pair?.id);
  expect(ask('Restore my sky')).toContain('original sky');
  expect(model).toMatchObject({ time, selected, bearing, ceiling: true, running: false });
  expect(pairRequest('Fly to the Moon')).toBe(false);
});

// JPL Horizons observer tables, targets 301 and 599 at coord@399,
// SITE_COORD=-0.0005,51.4769,0, APPARENT=REFRACTED, quantities 4,13,20.
// Separations derived independently from the two directions at each epoch.
it('matches the Greenwich Moon–Jupiter field and range ratio from Horizons', () => {
  const pair = nextPair(new Date('2026-12-17T01:30Z'), DEFAULT_OBSERVER)!;
  expect(pair.id).toBe('jupiter');
  expect(pair.center.toISOString()).toBe('2027-01-24T01:30:00.000Z');
  const gaps = [-1, 0, 1].map(
    (i) => pairLook('jupiter', new Date(+pair.center + i * pair.half), DEFAULT_OBSERVER).degrees,
  );
  [2.346547, 2.521495, 2.708838].forEach((expected, i) => expect(Math.abs(gaps[i] - expected)).toBeLessThan(0.01));
  const answer = pairAnswer('How far apart are they?', pair, pair.center, DEFAULT_OBSERVER);
  expect(answer).toContain('4.5 Moon widths');
  expect(answer).toContain('1849 times');
});
