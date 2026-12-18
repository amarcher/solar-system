import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getCelestialRotation, getHorizontalPosition, nextMoonrise, preload } from '../../astronomy/AstronomyService';
import { celestialRotationMatrix } from '../../astronomy/celestialCoordinates';
import { DEFAULT_OBSERVER } from '../../astronomy/types';
import { observerBasis } from './site';
import { readMoonScene } from './scene';

beforeAll(preload);

it.each([[51.4769, -.0005], [-33.87, 151.21], [0, -90], [89, 132]])(
  'matches the Sky horizon frame at latitude %d longitude %d', (latitude, longitude) => {
    const site = { latitude, longitude, elevation: 0 };
    for (const hour of [0, 6, 12, 18]) {
      const date = new Date(Date.UTC(2026, 11, 25, hour));
      const basis = observerBasis(date, site);
      const horizon = celestialRotationMatrix(getCelestialRotation('horizon',date,site),'horizon');
      const ecliptic = celestialRotationMatrix(getCelestialRotation('ecliptic',date,site),'ecliptic');
      const expected = ecliptic.multiply(horizon.invert());
      for (let i = 0; i < 3; i++) {
        const actual = new Vector3().setFromMatrixColumn(basis,i);
        expect(actual.distanceTo(new Vector3().setFromMatrixColumn(expected,i))).toBeLessThan(.00001);
      }
    }
  }
);

it('frames the upcoming local rise on either side of the horizon', () => {
  const t = readMoonScene('#moon-lab=2026-12-25T14:00:00.000Z/rise')!;
  const rise = nextMoonrise(new Date(t), DEFAULT_OBSERVER)!.getTime();
  expect(rise).toBeGreaterThan(t);
  expect(getHorizontalPosition('moon',new Date(rise-35*60000),DEFAULT_OBSERVER).altitude).toBeLessThan(0);
  expect(getHorizontalPosition('moon',new Date(rise+35*60000),DEFAULT_OBSERVER).altitude).toBeGreaterThan(0);
});
