import { expect, it } from 'vitest';
import { findBank, surfPatches, wash } from './titanSound';
import { titanFloor } from './titan';

it('locates the modeled shoreline from the Quest landing on the bank and the adjacent sea', () => {
  const x = -26,
    z = 246;
  const along = findBank(x, z);
  expect(along.distance).toBeLessThan(10);
  expect(titanFloor(x, z, true)).toBeGreaterThan(0);
  expect(titanFloor(along.x, along.z, true)).toBe(0);
  const back = findBank(along.x, along.z);
  expect(back.distance).toBeLessThanOrEqual(1);
  expect(titanFloor(back.x, back.z, true)).toBeGreaterThan(0);
});

it('uses position and wave time and reproduces a held wave exactly', () => {
  const a = wash(-26, 246, 1.5);
  expect(a).toBe(wash(-26, 246, 1.5));
  expect(wash(-26, 246, 2.5)).not.toBeCloseTo(a, 3);
  const profile = (x: number) => Array.from({ length: 24 }, (_, i) => wash(x, 246, i / 4));
  expect(profile(-21)).not.toEqual(profile(-26));
  for (let i = 0; i < 1500; i++) {
    const gain = wash(0, i / 10, i / 7);
    expect(gain).toBeGreaterThan(0);
    expect(gain).toBeLessThan(1);
  }
});

it('places separate wave sources on the rendered edge and preserves their order across the bank', () => {
  const near = findBank(-26, 246);
  const patches = surfPatches(-26, 246);
  expect(patches).toHaveLength(3);
  const across = surfPatches(near.x + near.east, near.z + near.south);
  expect(across).toHaveLength(3);
  const distance = (a: typeof near, b: typeof near) => Math.hypot(a.x - b.x, a.z - b.z);
  expect(distance(patches[1], across[1])).toBeLessThan(distance(patches[1], across[2]));
  for (const [i, p] of patches.entries()) {
    expect(titanFloor(p.x, p.z, true) > 0).toBe(!p.dry);
    expect(titanFloor(p.x - p.east * 0.06, p.z - p.south * 0.06, true) > 0).toBe(p.dry);
    for (const other of patches.slice(i + 1)) expect(distance(p, other)).toBeGreaterThan(3);
  }
});

it('does not put surf in open water or inland beyond the audible radius', () => {
  let silent = 0;
  for (let z = -160; z < 200; z += 8) {
    const bank = findBank(0, z);
    if (bank.distance < 32) continue;
    expect(surfPatches(0, z)).toEqual([]);
    silent++;
  }
  expect(silent).toBeGreaterThan(0);
});
