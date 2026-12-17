import { expect, it } from 'vitest';
import { horizonBand, orbitAt } from './expedition';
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
