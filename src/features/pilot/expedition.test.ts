import { expect, it } from 'vitest';
import { describeFlight, horizonBand, orbitAt } from './expedition';
import { planets } from '../../data/planets';
import { moons } from '../../data/moons';
import { guideRequest } from '../../voice/guideRequests';

it('opens every world in orbit and rejects mismatched moon links', () => {
  for (const planet of planets)
    expect(orbitAt('/planets/' + planet.id)).toEqual({ level: 'orbit', planet: planet.id });
  for (const moon of moons)
    expect(orbitAt('/planets/' + moon.parentPlanetId + '/moons/' + moon.id)).toEqual({
      level: 'orbit',
      planet: moon.parentPlanetId,
      moon: moon.id,
    });
  for (const path of ['/', '/sun', '/planets/earth/moons/europa', '/planets/unknown'])
    expect(orbitAt(path)).toBeUndefined();
});
it('recognizes explicit requests to enter orbit from the world page', () => {
  expect(guideRequest('Stella, can we explore this orbit?', false)).toBe('orbit');
  expect(guideRequest('Open the orbit view', false)).toBe('orbit');
  expect(guideRequest('How long is this orbit?', false)).toBeUndefined();
  expect(guideRequest('Open the orbit view', true)).toBeUndefined();
});

it('checks both limbs of the enlarged disk against the surface tangent plane', () => {
  expect(horizonBand(-2.1, 2)).toBe('entirely below');
  expect(horizonBand(-2, 2)).toBe('crossing');
  expect(horizonBand(-1, 2)).toBe('crossing');
  expect(horizonBand(2, 2)).toBe('crossing');
  expect(horizonBand(2.1, 2)).toBe('entirely above');
});

it('gives Stella the eclipse viewpoint and distinguishes measured relief from illustrated detail', () => {
  for (const eclipse of ['wide', 'natural', 'telephoto', 'telescope'] as const) {
    const brief = describeFlight({
      view: 'surface', paused: true, atEarthDistance: false, sunlight: true,
      eclipseStatus: 'Totality', skyDate: '2026-03-03',
      pilot: {
        place: { level: 'surface', planet: 'earth', moon: 'moon', feature: 'tycho' },
        aim: { dated: true, eclipse, yaw: 0, pitch: 0, zoom: 1 },
        cinema: false, instant: true, send: () => {},
      },
    });
    expect(brief).toContain(eclipse === 'telephoto' ? 'Central peak slope, telephoto' : 'Crater floor, ' + eclipse);
    expect(brief).toContain('height samples are 2 m apart');
    expect(brief).toContain('illustrated');
    expect(brief).toContain('2026-03-03');
    expect(brief).toContain('Totality');
    expect(brief).not.toContain('14 March 2025');
  }
});

it('offers the moon return ring only when the saved site can be shown', () => {
  const pilot = {
    place: { level: 'orbit' as const, planet: 'jupiter', moon: 'io', departure: [0, 0, 1] },
    aim: { yaw: 0, pitch: 0, zoom: 1 },
    canReturnToSite: true, cinema: false, instant: false, send: () => {},
  };
  const settings = { view: 'orbit' as const, paused: false, atEarthDistance: false, sunlight: true, pilot };
  expect(describeFlight(settings)).toContain('Tap the ring to return');
  for (const state of [{ cinema: true }, { landingPreview: [0, 1, 0] }, { ioHeat: true }, { insideIo: true }]) {
    const brief = describeFlight({ ...settings, pilot: { ...pilot, ...state } });
    expect(brief).not.toContain('Tap the ring');
    expect(brief).toContain('take me back to my spot');
  }
  const fresh = describeFlight({ ...settings, pilot: { ...pilot, canReturnToSite: false } });
  expect(fresh).not.toContain('Tap the ring');
  expect(fresh).not.toContain('take me back to my spot');
});
