import { beforeAll, describe, expect, it } from 'vitest';
import {
  HorizonFromVector,
  Observer,
  RotateVector,
  Rotation_EQJ_HOR,
  Spherical,
  VectorFromSphere,
} from 'astronomy-engine';
import { preload, getHorizontalPosition } from './AstronomyService';
import { meteorNight, meteorRequest, showers } from './meteors';

beforeAll(preload);
describe('meteor replays', () => {
  it.each(['Geminids', 'Perseids'] as const)('places %s in the local star frame near maximum', (name) => {
    for (const site of [
      { latitude: 51.48, longitude: 0, elevation: 0 },
      { latitude: 35.68, longitude: 139.69, elevation: 0 },
    ]) {
      const night = meteorNight(name, site)!;
      const { date, azimuth, altitude } = night;
      expect(getHorizontalPosition('sun', date, site).altitude).toBeLessThanOrEqual(-12);
      expect(altitude).toBeGreaterThanOrEqual(12);
      const { peak, ra, dec } = showers[name];
      expect(Math.abs(+date - peak)).toBeLessThanOrEqual(14 * 3600000);
      const v = VectorFromSphere(new Spherical(dec, ra, 1), date);
      const h = HorizonFromVector(
        RotateVector(Rotation_EQJ_HOR(date, new Observer(site.latitude, site.longitude, 0)), v),
        '',
      );
      expect(night.direction.dot(night.across)).toBeCloseTo(0, 8);
      expect(night.across.length()).toBeCloseTo(1, 8);
      expect(azimuth).toBeCloseTo(h.lon, 7);
      expect(altitude).toBeCloseTo(h.lat, 7);
    }
  });
  it('leaves the Antarctic sky alone when neither radiant rises', () => {
    expect(meteorNight('either', { latitude: -70, longitude: 0, elevation: 0 })).toBeUndefined();
  });
  it('requires a request to watch rather than a question about tonight', () => {
    expect(meteorRequest('Stella, can we watch the Perseids?')).toBe('Perseids');
    expect(meteorRequest('Show me a meteor shower')).toBe('either');
    expect(meteorRequest('Will we see the Geminids tonight?')).toBeUndefined();
    expect(meteorRequest('Show me the meteors tonight')).toBeUndefined();
    expect(meteorRequest('Are these real meteors?')).toBe('explain');
    expect(meteorRequest('Stop the meteors')).toBe('stop');
  });
});
