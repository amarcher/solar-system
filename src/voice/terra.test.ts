import { expect, it } from 'vitest';
import { frameTerra, terraBrief, terraCommand, terraHome } from './terra';

it.each([
  [390, 844],
  [960, 600],
  [1024, 1024],
])('fits and clamps a shared crop at %i by %i', (w, h) => {
  const fit = frameTerra({ ...terraHome, zoom: 0 }, w, h);
  expect(Math.max(fit.width / w, fit.height / h)).toBeCloseTo(1);
  expect(fit.x).toBeCloseTo(0.5);
  expect(fit.y).toBeCloseTo(0.5);
  const close = frameTerra({ ...terraHome, x: -2, y: 4, zoom: 40 }, w, h);
  expect(close.zoom).toBe(6);
  expect(close.left).toBeCloseTo(0);
  expect(close.top + close.height).toBeCloseTo(h);
});

it('only takes generic requests within the relevant story or comparison', () => {
  expect(terraCommand('Show me 2000', false)).toBeUndefined();
  expect(terraCommand('Zoom in', true)).toBeUndefined();
  expect(terraCommand('What happened in 2000?', true, terraHome)).toBeUndefined();
  expect(terraCommand('Can we see Terra’s parting shot?', false)).toEqual(terraHome);
  const pose = { ...terraHome, x: 0.32, zoom: 3 };
  const first = terraCommand('Show me two thousand', true, pose)!;
  expect(first).toEqual({ ...pose, split: 100 });
  expect(terraBrief(first)).toContain('Only 2000');
  const last = terraCommand('Show me the last image', true, first)!;
  expect(terraBrief(last)).toContain('Only 2026');
  expect(terraCommand('Compare both', true, last)).toEqual(pose);
});
