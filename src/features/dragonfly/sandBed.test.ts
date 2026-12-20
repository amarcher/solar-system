import { expect, it } from 'vitest';
import { bedTexture, bedWidth, sandTransfer, settleBed } from './sandBed';
import { washPaths } from './washField';
import { pad } from './scout';

it('moves grains from hop origins to deposits without wrapping across the pad', () => {
  const paths = washPaths();
  const field = sandTransfer(paths);
  const width = Math.sqrt(field.length);
  const map = bedTexture(paths);
  const mass = field.reduce((sum, v) => sum + v, 0);
  const moved = field.reduce((sum, v) => sum + Math.abs(v), 0);
  expect(moved).toBeGreaterThan(1000);
  expect(Math.abs(mass) / moved).toBeLessThan(0.005);
  const edges = map.image.data!.filter(
    (_, i) => i < width || i >= field.length - width || i % width === 0 || i % width === width - 1,
  );
  expect(new Set(edges)).toEqual(new Set([128]));
  const key = (p: typeof pad) =>
    Math.floor(width * (0.5 + (p.x - pad.x) / bedWidth)) +
    width * Math.floor(width * (0.5 + (p.z - pad.z) / bedWidth));
  const tracks = paths.filter((p) => !p.fine);
  expect(tracks.filter((p) => field[key(p.start)] < 0).length).toBeGreaterThan(0.85 * tracks.length);
  expect(tracks.filter((p) => field[key(p.end)] > 0).length).toBeGreaterThan(0.7 * tracks.length);
  expect(sandTransfer(paths.filter((p) => p.fine)).every((n) => n === 0)).toBe(true);
  map.dispose();
});

it('limits scouring at low speed, holds on pause and keeps marks after shutdown', () => {
  for (const hz of [30, 72, 120]) {
    let value = 0;
    for (let i = 0; i < 3 * hz; i++) value = settleBed(value, 0.27, 1 / hz);
    expect(value).toBeCloseTo(0.093, 2);
    expect(settleBed(value, 1, 0)).toBe(value);
    for (let i = 0; i < 4 * hz; i++) value = settleBed(value, 1, 1 / hz);
    expect(value).toBeCloseTo(0.97, 2);
    expect(settleBed(value, 0, 1)).toBe(value);
    expect(settleBed(value, 0.27, 0.05)).toBe(value);
  }
});
