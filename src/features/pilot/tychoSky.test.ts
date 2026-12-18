import { readFileSync } from 'node:fs';
import {
  frameEclipse,
  lenses,
  readLens,
  eclipseBearing,
  eclipseStart,
  eclipseEnd,
  eclipseAim,
} from './eclipse';
import { loadPeak } from './peak';
import { loadTycho } from './tycho';
import { loadHeights, heights } from './datedLight';
import { it, expect, beforeAll, vi } from 'vitest';
import * as engine from 'astronomy-engine';
import { tychoSky, rimElevation, exampleTime } from './tychoSky';
beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public' + url)));
  try {
    await Promise.all([loadTycho(), loadPeak(), loadHeights()]);
  } finally {
    vi.unstubAllGlobals();
  }
});
// JPL Horizons OBSERVER, coord@301, -11.365833,-43.646171,-3.37 km,
// quantities 4 and 13, airless apparent azimuth/elevation and diameter.
it.each([
  ['2026-12-15', 113.40915, -20.77892, 8.28181, 46.45224],
  ['2026-12-18', 87.08238, 4.96781, 5.4571, 50.55116],
  ['2027-01-01', 272.36163, 3.94175, 23.53929, 37.40032],
  ['2027-01-06', 223.32159, -36.25373, 17.59063, 39.05831],
] as const)('matches Horizons at Tycho on %s', (day, az, el, eaz, eel) => {
  const { sun, earth } = tychoSky(engine, Date.parse(day + 'T00:00:00Z'));

  expect(Math.abs(sun.azimuth - az)).toBeLessThan(0.08);
  expect(Math.abs(sun.altitude - el)).toBeLessThan(0.08);
  expect(Math.abs(earth.azimuth - eaz)).toBeLessThan(0.08);
  expect(Math.abs(earth.altitude - eel)).toBeLessThan(0.08);
});

it('matches the angular diameters from Horizons on December 18', () => {
  const sky = tychoSky(engine, Date.parse('2026-12-18T00:00:00Z'));
  const arcsec = (2 * 180 * 3600) / Math.PI;
  expect(Math.abs(sky.earth.radius * arcsec - 6849.712)).toBeLessThan(3);
  expect(Math.abs(sky.sun.radius * arcsec - 1948.761)).toBeLessThan(1);
});

it('starts the dated sunrise behind the rim and clears it by 04:00 UTC', () => {
  const { sun } = tychoSky(engine, Date.parse(exampleTime));
  const later = tychoSky(engine, Date.parse('2026-12-18T04:00:00Z')).sun;
  expect(sun.altitude).toBeGreaterThan(0);
  expect(sun.altitude).toBeLessThan(rimElevation(sun.azimuth));
  expect(later.altitude).toBeGreaterThan(rimElevation(later.azimuth));
  expect(heights!.rim.image.width).toBe(1024);
  expect(heights!.floor.image.height).toBe(1792);
});

// Local disk contacts from JPL Horizons at the same site, one-minute
// samples. These are not the umbral contact times for the entire Moon.
it('replays the March 14 eclipse from the crater floor', () => {
  const at = (utc: string) => tychoSky(engine, Date.parse('2025-03-14T' + utc + ':00Z'));
  const { sun, earth } = at('07:00');
  expect(Math.abs(sun.azimuth - 20.11117)).toBeLessThan(0.08);
  expect(Math.abs(sun.altitude - 44.64096)).toBeLessThan(0.08);
  expect(Math.abs(earth.azimuth - 20.28904)).toBeLessThan(0.08);
  expect(Math.abs(earth.altitude - 44.75588)).toBeLessThan(0.08);
  const arcsec = (2 * 180 * 3600) / Math.PI;
  expect(Math.abs(earth.radius * arcsec - 6573.505)).toBeLessThan(3);
  expect(Math.abs(sun.radius * arcsec - 1924.484)).toBeLessThan(1);
  expect(at('04:17').sunlight).toBe(1);
  expect(at('04:21').sunlight).toBeLessThan(1);
  expect(at('05:27').sunlight).toBeGreaterThan(0);
  expect(at('05:31').sunlight).toBe(0);
  expect(at('06:50').sunlight).toBe(0);
  expect(at('08:10').sunlight).toBe(0);
  expect(at('08:14').sunlight).toBeGreaterThan(0);
  expect(at('09:21').sunlight).toBeLessThan(1);
  expect(at('09:25').sunlight).toBe(1);
});

it('keeps the crater framing stationary while the telescope follows the Sun', () => {
  const first = tychoSky(engine, eclipseStart).sun;
  const last = tychoSky(engine, eclipseEnd).sun;
  const wide = eclipseAim('wide');
  const close = eclipseAim();
  for (const zoom of [1, 0.4, 0.32, 0.05]) {
    expect(eclipseBearing({ ...wide, zoom }, last)).toEqual(eclipseBearing(wide, first));
  }
  expect(eclipseBearing(close, first)).not.toEqual(eclipseBearing(close, last));
  for (const sun of [first, last]) {
    const bearing = eclipseBearing(close, sun);
    expect(bearing.yaw).toBeCloseTo((-sun.azimuth * Math.PI) / 180);
    expect(bearing.pitch).toBeCloseTo((sun.altitude * Math.PI) / 180);
  }
});

it('frames the eclipse above a measured ridge throughout telephoto playback', () => {
  const { site, pitch, field } = lenses.telephoto;
  const rim = rimElevation(20, site);
  expect(rim).toBeGreaterThan(pitch - field / 2);
  expect(rim).toBeLessThan(pitch);
  for (let t = eclipseStart; t <= eclipseEnd; t += 15 * 60000) {
    const sky = tychoSky(engine, t, site);
    for (const body of [sky.sun, sky.earth]) {
      const radius = (body.radius * 180) / Math.PI;
      expect(body.altitude - radius).toBeGreaterThan(rimElevation(body.azimuth, site));
      expect(body.altitude + radius).toBeLessThan(pitch + field / 2);
    }
  }
});

it('keeps previous framing links and accepts explicit lens presets', () => {
  expect(readLens(new URLSearchParams('framing=crater'))).toBe('wide');
  expect(readLens(new URLSearchParams('lens=unknown'))).toBe('telescope');
  for (const lens of Object.keys(lenses)) expect(readLens(new URLSearchParams({ lens }))).toBe(lens);
});

it('keeps Earth in the composition on a closer request without tracking or changing sites', () => {
  for (const lens of ['wide', 'natural', 'telephoto'] as const) {
    const aim = eclipseAim(lens);
    const site = aim.cruise;
    aim.zoom *= 0.65;
    frameEclipse(aim);
    expect(aim.cruise).toBe(site);
    const pitch = lenses[lens].pitch + (aim.pitch * 180) / Math.PI;
    for (const t of [eclipseStart, eclipseEnd]) {
      const { earth } = tychoSky(engine, t, lenses[lens].site);
      expect(Math.abs(pitch - earth.altitude) + (earth.radius * 180) / Math.PI).toBeLessThan(aim.zoom * 48);
    }
    aim.zoom /= 0.65;
    frameEclipse(aim);
    expect(aim.pitch).toBeCloseTo(0);
    aim.manual = true;
    aim.pitch = -0.15;
    aim.zoom *= 0.65;
    frameEclipse(aim);
    expect(aim.pitch).toBe(-0.15);
  }
});
