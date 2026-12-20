import { beforeAll, expect, it } from 'vitest';
import { preload } from '../../astronomy/AstronomyService';
import {
  shadowGeometry,
  shadowPhase,
  shadowView,
  shadowBasis,
  shadowRequest,
  readShadow,
  shadowLink,
} from './shadowView';
import { eclipseStart, eclipseEnd } from './eclipse';

beforeAll(async () => {
  await preload();
});

// Published times rounded to minutes. Atmospheric extent and the assumed
// Earth radius differ slightly between eclipse models.
// https://science.nasa.gov/solar-system/moon/what-you-need-to-know-about-the-march-2025-total-lunar-eclipse/
it('brackets all six NASA contacts during the March 14 replay', () => {
  const contacts = ['03:57', '05:09', '06:26', '07:31', '08:47', '10:00'];
  let phase = shadowPhase(shadowGeometry(eclipseStart));
  expect(phase).toBe('Full sunlight');
  expect(shadowView().instant(Date.parse('2026-01-01'))).toBe(eclipseEnd);
  const times: number[] = [];
  for (let t = eclipseStart; t <= eclipseEnd; t += 30000) {
    const next = shadowPhase(shadowGeometry(t));
    if (phase !== next) times.push(t);
    phase = next;
  }
  expect(times).toHaveLength(6);
  expect(phase).toBe('Full sunlight');
  for (const [i, stamp] of contacts.entries()) {
    expect(Math.abs(times[i] - Date.parse('2025-03-14T' + stamp + ':00Z')), stamp).toBeLessThanOrEqual(
      120000,
    );
  }
});
it('keeps the displacement in the shadow plane and the axes right-handed', () => {
  const view = shadowView();
  const g = shadowGeometry(Date.parse('2025-03-14T06:58Z'));
  expect(g.offset.dot(g.axis)).toBeCloseTo(0, 8);
  expect(g.offset.length() + 1).toBeLessThan(g.inner);
  for (const portrait of [false, true]) {
    for (const angle of [0, 0.5, 1.5, -3]) {
      view.turn(angle);
      const b = shadowBasis(g, view, portrait);
      expect(b.determinant()).toBeCloseTo(1, 8);
      expect(g.axis.clone().applyMatrix3(b.transpose()).z).toBeCloseTo(-Math.sin(0.51));
    }
  }
  view.perspective = 'earth';
  const b = shadowBasis(g, view, false);
  expect(g.towardEarth.clone().applyMatrix3(b.transpose()).z).toBeCloseTo(1);
});
it('keeps camera roll in shared eclipse views without changing unrelated links', () => {
  const v = shadowView();
  v.turn(7);
  const href = shadowLink('https://spaceexplorer.tech/?scene=eclipse&viewpoint=1', v)!;
  expect(readShadow(new URL(href).search)?.roll).toBeCloseTo(7 - 2 * Math.PI);
  expect(readShadow('?scene=eclipse&shadow=space&roll=NaN')?.roll).toBe(0);
  expect(readShadow('?scene=eclipse&shadow=space&shadow=earth')).toBeUndefined();
  expect(readShadow('?scene=titan&shadow=earth')).toBeUndefined();
  expect(shadowRequest('Show me this eclipse from space')).toBe('space');
  expect(shadowRequest('Show the Moon from Earth')).toBe('earth');
  expect(shadowRequest('Back to Tycho')).toBe('tycho');
  expect(shadowRequest('What is a shadow cone?')).toBeUndefined();
});
