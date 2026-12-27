import { PlaneGeometry } from 'three';
import { expect, it } from 'vitest';
import { TitanGridGeometry } from './titanGrid';

it.each([128, 144, 192, 288, 384])('preserves every vertex and triangle of the %i grid', segments => {
  const reference = new PlaneGeometry(1, 1, segments, segments);
  const grid = new TitanGridGeometry(segments);
  for (const [before, after] of [
    [reference.attributes.position, grid.attributes.position],
    [reference.index!, grid.index!],
  ]) {
    expect(after.itemSize).toBe(before.itemSize);
    expect(after.array.constructor).toBe(before.array.constructor);
    expect(after.array.length).toBe(before.array.length);
    expect(after.array.every((value, i) => Object.is(value, before.array[i]))).toBe(true);
  }
  expect(Object.keys(grid.attributes)).toEqual(['position']);
});
