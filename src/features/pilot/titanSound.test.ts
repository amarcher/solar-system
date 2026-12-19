import { expect, it } from 'vitest';
import { findBank, wash } from './titanSound';
import { titanFloor } from './titan';

it('locates the modeled shoreline from the Quest landing on the bank and the adjacent sea', () => {
  const x = -26, z = 246;
  const along = findBank(x,z);
  expect(along.distance).toBeLessThan(10);
  expect(titanFloor(x,z,true)).toBeGreaterThan(0);
  expect(titanFloor(along.x, along.z, true)).toBe(0);
  const back = findBank(along.x, along.z);
  expect(back.distance).toBeLessThanOrEqual(1);
  expect(titanFloor(back.x, back.z, true)).toBeGreaterThan(0);
});

it('uses position and wave time and reproduces a held wave exactly', () => {
  const a = wash(-26,246,1.5);
  expect(a).toBe(wash(-26,246,1.5));
  expect(wash(-26,246,2.5)).not.toBeCloseTo(a,3);
  const profile = (x: number) => Array.from({length:24}, (_,i)=>wash(x,246,i/4));
  expect(profile(-21)).not.toEqual(profile(-26));
  for(let i=0;i<1500;i++) {
    const gain = wash(0,i/10,i/7);
    expect(gain).toBeGreaterThan(0);
    expect(gain).toBeLessThan(1);
  }
});
