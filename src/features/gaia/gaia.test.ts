import { expect, it, vi } from 'vitest';
import { headsetNews } from '../../ar/headsetNews';
import { gaiaReport } from '../../data/gaia';
import { selectReports } from '../../voice/newsTopic';
import field from './field.json';
import { gaiaRequest, StarDance } from './model';
import { projectStar, stars } from './projection';

it('projects east left, north up and applies the declination factor only once', () => {
  const s = projectStar(['id', 88.52, -60, 80, 80, 40, 10, 1]);
  expect(s.start[0]).toBeCloseTo(0);
  expect(s.start[1]).toBeCloseTo(0);
  expect(s.drift[0]).toBeCloseTo(-1);
  expect(s.drift[1]).toBeCloseTo(0.5);
  // Earth at +X displaces the star towards -X, almost due east here.
  expect(s.cos[0]).toBeCloseTo(-1);
  expect(s.sin[1]).toBeLessThan(-0.98);
});
it('keeps the highlighted source and 63 distinct companions', () => {
  expect(new Set(field.map((row) => row[0])).size).toBe(64);
  expect(field[0][0]).toBe('4758877919212831104');
  expect(3261.56 / Number(field[0][3])).toBeCloseTo(42, 0);
  for (const star of stars)
    expect([...star.start, ...star.drift, ...star.cos, ...star.sin].every(Number.isFinite)).toBe(true);
});
it('keeps the model year through comparisons, holds reduced motion and stops at the end', () => {
  const s = new StarDance(true);
  s.tick(0.1);
  expect(s.time).toBe(2);
  const command = (q: string) => s.command(q, vi.fn());
  expect(command('Follow one star')).toContain('42 light-years');
  expect(command('Show just parallax')).toContain('Parallax only');
  expect(command("Don't show proper motion")).toBeUndefined();
  expect(s.mode).toBe(1);
  expect(command('Show proper motion')).toContain('Proper motion only');
  expect(s.time).toBe(2);
  command('Go to 2019');
  command('Resume');
  for (let i = 0; i < 60; i++) s.tick(0.1);
  expect(s.playing).toBe(false);
  expect(s.time).toBe(6);
  s.toggle();
  expect(s.time).toBe(0);
  expect(s.playing).toBe(true);
});
it('only opens on a request and restores the original headset report without fetching again', async () => {
  expect(gaiaRequest("Don't show me the star dance")).toBe(false);
  expect(gaiaRequest('Any news about Gaia?')).toBe(false);
  expect(selectReports([gaiaReport], 'Gaia')).toHaveLength(1);
  const visit = vi.fn(() => true),
    load = vi.fn(async () => [gaiaReport]);
  const guide = headsetNews(visit, load);
  const report = await guide.begin('Any news about Gaia?', true);
  expect(report).toContain(gaiaReport.link);
  await guide.begin('Show me the star dance', false);
  expect(visit).toHaveBeenCalledWith('gaia');
  expect(await guide.begin('Back to the story', false)).toBe(report);
  expect(load).toHaveBeenCalledTimes(1);
});
