import { expect, it } from 'vitest';
import { MathUtils, Vector3 } from 'three';
import { Seasons, seasonEntry } from './model';
import { restoreStudy, studyLink } from '../interior/studyLink';
import { latitudes, sunsetFrame, bandElevation } from './ringCoast';

it.each(latitudes)('projects a setting Sun and the B ring at %d degrees north', (latitude) => {
  const pole = new Vector3(),
    sun = new Vector3();
  for (const declination of [-23.44, 0, 23.44]) {
    sunsetFrame(latitude, declination, pole, sun);
    expect(sun.length()).toBeCloseTo(1);
    expect(sun.y).toBe(0);
    expect(sun.x).toBeGreaterThan(0);
    expect(sun.dot(pole)).toBeCloseTo(Math.sin(declination * MathUtils.DEG2RAD));
  }
  const r = (91975 + 117500) / (2 * 60268);
  const a = bandElevation(latitude, r) * MathUtils.DEG2RAD;
  const site = new Vector3(0, 1, 0);
  const ray = new Vector3(0, Math.sin(a), -Math.cos(a));
  const distance = Math.sqrt(r * r - Math.cos(a) ** 2) - Math.sin(a);
  const q = site.addScaledVector(ray, distance);
  expect(q.dot(pole)).toBeCloseTo(0, 9);
  expect(q.length()).toBeCloseTo(r, 9);
  expect(a < 0).toBe(latitude === 60);
});
it('keeps the year moving and restores the visitor’s framing', async () => {
  const m = new Seasons(false, 'earth', false, true);
  await m.start();
  m.drag(-1, 0.3);
  m.magnify(1.5);
  m.command('Stand beneath the rings', () => {});
  m.advance(0.05);
  expect(m.fraction).toBeGreaterThan(0);
  m.shiftLatitude(1);
  expect(m.coast).toBe(45);
  m.drag(0.25, 0.75);
  m.command('Back to orbit', () => {});
  expect([m.coast, m.target, m.pitch, m.zoom, m.paused]).toEqual([undefined, -1, 0.3, 1.5, false]);
  m.stand();
  m.compare('saturn');
  expect(m.coast).toBeUndefined();
  expect(m.ringed).toBe(false);
});
it('restores an equatorial sunset and rejects impossible sites', async () => {
  expect(seasonEntry('Show me ringed Earth from the ground')).toMatchObject({ world: 'earth', coast: true });
  expect(seasonEntry('Show me Saturn’s rings from the ground')).toBeUndefined();
  const m = new Seasons(true, 'earth', true, true);
  await m.start();
  m.stand(0);
  m.seek(0.4);
  m.drag(-1.2, 0.4);
  const link = new URL(studyLink(m, 'https://example.com')!);
  const copy = new Seasons(false, 'earth');
  expect(restoreStudy(copy, link.search.replace('coast0', 'coast90'))).toBe(false);
  expect(restoreStudy(copy, link.search.replace('earth', 'saturn'))).toBe(false);
  expect(restoreStudy(copy, link.search)).toBe(true);
  expect(copy).toMatchObject({
    coast: 0,
    ringed: true,
    upright: true,
    paused: true,
    target: -1.2,
    pitch: 0.4,
    fraction: 0.4,
  });
});
