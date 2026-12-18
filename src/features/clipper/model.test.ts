import { expect, it } from 'vitest';
import { closest, duration, encounter, Flyby, flybyRequest } from './model';

it('matches a separate JPL Horizons sample at 20:14:12 UT between minute samples', () => {
  const frame = encounter(2652);
  // -159, 500@399, ICRF geometric vectors, rotated into scene coordinates.
  const actual = frame.position.toArray().concat(frame.velocity.toArray());
  [9255.429667, -369.242077, -2531.912519, -3.042696, 7.573798, -12.248104].forEach((value, i) =>
    expect(actual[i]).toBeCloseTo(value, i < 3 ? 2 : 3),
  );
  expect(encounter(closest).utc).toBe('20:14:12');
  expect(encounter(closest).altitude).toBeCloseTo(3231.6, 1);
});
it('distinguishes Earth-relative and heliocentric speed', () => {
  expect(encounter(0).solarSpeed).toBeCloseTo(35.97, 2);
  expect(encounter(duration).solarSpeed).toBeCloseTo(39.73, 2);
  expect(encounter(duration).velocity.length()).toBeLessThan(encounter(closest).velocity.length());
});
it('keeps questions and camera switches independent of playback', () => {
  expect(flybyRequest('Show me the flyby', false)).toBe(false);
  expect(flybyRequest('Show me the flyby', true)).toBe(true);
  const f = new Flyby(true);
  expect(f.playing).toBe(false);
  f.command('closest approach');
  f.command('ride with Clipper');
  expect(f.aboard).toBe(true);
  expect(f.command('How did it speed up?')).toContain('relative to the Sun');
  expect(f.seconds).toBe(closest);
  f.play();
  f.command('show the whole path');
  f.advance(0.05);
  expect(f.seconds).toBeGreaterThan(closest);
});
