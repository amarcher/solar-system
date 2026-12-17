import { describe, expect, it } from 'vitest';
import { planetVisit, lighting, readVisit, writeVisit } from './model';

describe('Explore visits', () => {
  it('uses inverse-square flux for the original orbit and the comparison', () => {
    const jupiter = readVisit('?explore=sky&light=1')!;
    expect(lighting(5.203, jupiter).flux).toBeCloseTo(0.03694, 4);
    expect(lighting(5.203, { ...jupiter, atEarthDistance: true })).toEqual({ au: 1, flux: 1 });
  });
  it('round trips a comparison while keeping unrelated URL state', () => {
    const url = new URL('https://example.org/planets/jupiter?source=class#bookmark');
    const visit = { view: 'sky' as const, sunlight: true, atEarthDistance: true, paused: false };
    writeVisit(url, visit);
    expect(readVisit(url.search)).toEqual(visit);
    writeVisit(url, null);
    expect(url.search + url.hash).toBe('?source=class#bookmark');
    expect(readVisit('?explore=other')).toBeNull();
  });
});

it('shares a moon landing without carrying it over to an unrelated planet', () => {
  const link = new URL('https://example.org/planets/jupiter?explore=surface&moon=europa');
  const surface = planetVisit('jupiter', readVisit(link.search)!);
  expect(surface.view).toBe('surface');
  expect(surface.moonId).toBe('europa');
  writeVisit(link, surface);
  expect(readVisit(link.search)).toEqual(surface);
  const other = planetVisit('mars', surface);
  expect(other.view).toBe('orbit');
  expect(other.moonId).toBeUndefined();
  expect(planetVisit('venus', readVisit('?explore=follow')!).view).toBe('orbit');
});
