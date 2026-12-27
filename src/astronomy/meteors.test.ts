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
import { meteorNight, meteorRequest, showers, meteorPlan, noUpcoming } from './meteors';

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
    expect(meteorNight('archive', { latitude: -70, longitude: 0, elevation: 0 })).toBeUndefined();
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

describe('upcoming meteor hours', () => {
  const site = { latitude: 51.48, longitude: 0, elevation: 0 };
  const start = Date.UTC(2026, 11, 27);
  it('distinguishes asking for a time from travel and named archive requests', () => {
    expect(meteorRequest('When is the next meteor shower here?')).toBe('when');
    expect(meteorRequest('Stella, show me the next meteor shower')).toBe('next');
    expect(meteorRequest('Replay the 2026 Geminids')).toBe('Geminids');
    expect(meteorRequest('Preview the 2027 Perseids')).toBe('2027 Perseids');
    expect(meteorRequest('Show me the 2026 Quadrantids')).toBeUndefined();
    expect(meteorRequest('Show me the Eta Aquarids')).toBe('Eta Aquariids');
    expect(meteorRequest('Show me the Eta Aquariids')).toBe('Eta Aquariids');
  });
  it('keeps the viewing hour distinct from the published maximum', () => {
    const plan = meteorNight('next', site, start)!;
    expect(plan.name).toBe('Quadrantids');
    expect(plan.peak).toBe(Date.UTC(2027, 0, 4, 3, 25));
    expect(meteorPlan(plan)).toContain('03:25 UTC');
    expect(meteorPlan(plan)).toContain('sky is unchanged');
    expect(meteorNight('next', site, +plan.date + 1)!.date.getTime()).toBeGreaterThan(+plan.date);
  });
  it('skips inaccessible radiants in southern winter and expires the calendar', () => {
    const south = { ...site, latitude: -70 };
    expect(meteorNight('next', south, start)?.name).toBe('Eta Aquariids');
    expect(meteorNight('next', { ...site, latitude: -33.87, longitude: 151.21 }, Date.UTC(2027, 3, 24))?.name).toBe(
      'Eta Aquariids',
    );
    expect(meteorNight('next', site, Date.UTC(2027, 11, 15))).toBeUndefined();
    expect(meteorPlan()).toBe(noUpcoming);
  });
  it.each(['Quadrantids', 'Lyrids', 'Eta Aquariids', '2027 Perseids', '2027 Geminids'] as const)(
    'samples a dark hour for %s',
    (id) => {
      const observer =
        id === 'Eta Aquariids'
          ? { ...site, latitude: -33.87, longitude: 151.21 }
          : { ...site, latitude: 40.73, longitude: -73.95 };
      const night = meteorNight(id, observer)!;
      expect(+night.date).toBeGreaterThan(start);
      for (let min = 0; min <= 60; min += 10) {
        const t = new Date(+night.date + min * 60000);
        expect(getHorizontalPosition('sun', t, night.site).altitude).toBeLessThanOrEqual(-12);
        const v = VectorFromSphere(new Spherical(showers[id].dec, showers[id].ra, 1), t);
        const h = HorizonFromVector(
          RotateVector(Rotation_EQJ_HOR(t, new Observer(observer.latitude, observer.longitude, 0)), v),
          '',
        );
        expect(h.lat).toBeGreaterThanOrEqual(12);
      }
    },
  );
});
