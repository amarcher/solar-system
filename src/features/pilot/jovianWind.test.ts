import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  center,
  count,
  gridHeight,
  gridWidth,
  sampleWind,
  steps,
  windPaths,
  windRequest,
} from './jovianWind';

const grid = readFileSync('public/scenes/grs-wfc3-2019.bin');
function read(west: number, latitude: number) {
  const velocity = { x: 0, y: 0 };
  sampleWind(grid, 310 - west - center.x, latitude + 40 - center.y, velocity);
  return velocity;
}

it('matches independent east and north velocities in the WFC3 field after resampling', () => {
  expect(grid.length).toBe(gridWidth * gridHeight * 2);
  // Original vx and vy in m/s, converted with the local angular metric.
  expect(read(287, -17.75).x * 1194000).toBeCloseTo(-143, -1);
  expect(read(287, -26.8).x * 1127000).toBeCloseTo(143, -1);
  expect(read(293, -23).y * 1123000).toBeCloseTo(-128, -1);
  expect(read(281, -23).y * 1123000).toBeCloseTo(114, -1);
  const core = read(287, -23);
  expect(Math.hypot(core.x, core.y)).toBeLessThan(0.00001);
  expect(read(180, 0)).toEqual({ x: 0, y: 0 });
});

it('integrates bounded, reproducible trails with faster westward motion at the north rim', () => {
  const paths = windPaths(grid);
  expect(paths.length).toBe(count * (steps + 1) * 2);
  let north = 0;
  for (let i = 0; i < paths.length; i += (steps + 1) * 2) {
    const x = paths[i],
      y = paths[i + 1];
    if (Math.abs(x) < 1.5 && y > 4 && y < 5.5) {
      expect(paths[i + 2] - x).toBeLessThan(-0.06);
      north++;
    }
  }
  expect(north).toBeGreaterThan(0);
});

it('keeps playback commands local to the storm', () => {
  expect(windRequest('Stella, show the winds around the Great Red Spot.', false)).toBe('flow');
  expect(windRequest('Show winds', true)).toBe('flow');
  expect(windRequest('Pause winds', true)).toBe('still');
  expect(windRequest('Hide winds', true)).toBe('off');
  expect(windRequest('How fast are the winds?', true)).toBeUndefined();
  expect(windRequest('Pause winds', false)).toBeUndefined();
  expect(windRequest('Don’t show winds on the Great Red Spot', true)).toBeUndefined();
});
