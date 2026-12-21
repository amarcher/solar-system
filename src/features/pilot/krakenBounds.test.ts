import { expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import { width, length, shore, coastline } from './kraken';
import { BankCeiling, waveLimit } from './krakenBounds';
import { TitanVisibility } from './titanVisibility';

function look(pitch: number, y: number) {
  const eye = new PerspectiveCamera(88, 1, 0.01, 1800);
  eye.rotation.x = pitch;
  eye.position.y = y;
  eye.updateMatrix();
  return eye;
}

it('drops an invisible sea, keeps a low eye, and restores the water for a level gaze', () => {
  const map = new Uint8Array(width * length * 4);
  const mask = new TitanVisibility();
  const water = new PlaneGeometry(1, 1, 144, 144);
  const select = mask.grid();
  const up = look(Math.PI / 2, 2);
  const low = look(Math.PI / 2, waveLimit - 0.2);
  const level = look(0, 2);
  const count = (eyes: PerspectiveCamera[]) => {
    mask.update(eyes, undefined, map);
    select(water, 0, 0);
    return Math.min(water.drawRange.count, water.index!.count);
  };
  expect(count([up, up])).toBe(0);
  expect(count([up, low])).toBeGreaterThan(0);
  expect(count([up, up])).toBe(0);
  expect(count([level, up])).toBeGreaterThan(0);
  expect(count([up, up])).toBe(0);
  expect(count([])).toBe(water.index!.count);
});

it('bounds the spline at the map seams, after wrapping, and across cache collisions', () => {
  const ceiling = new BankCeiling();
  ceiling.use(coastline());
  for (const x of [511.8, -512.2, 33.9, -26, 0, 122.6]) {
    for (const z of [-2048.2, 2047.7, 240.84, 368.9, 246, 1271.23, 246]) {
      const peak = ceiling.maximum(x, z, 2);
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        if (shore(x + 2 * Math.cos(angle), z + 2 * Math.sin(angle)) > peak)
          throw Error('Unsafe coast bound');
      }
    }
  }
});

it('retains visible nearby bank knots through snaps, roll, steep view changes and stereo offsets', () => {
  const map = coastline();
  const mask = new TitanVisibility();
  const select = mask.grid();
  const grid = new PlaneGeometry(1, 1, 192, 192);
  const index = grid.index!;
  const drawn = new Uint8Array(193 * 193);
  const v = new Vector3();
  let rejected = 0,
    visible = 0;
  for (let step = 0; step < 35; step++) {
    const x = -30.001 + step * 0.5,
      z = 242 + step * 0.25;
    const y = shore(x, z) + 0.7;
    const origin = new Matrix4().makeRotationY(step * 0.3).setPosition(x, y, z);
    const eyes = [-1, 1].map((side) => {
      const eye = look(0.8 + 0.76 * Math.sin(step * 0.34), 0);
      eye.setViewOffset(1160, 1000, side < 0 ? 0 : 160, 0, 1000, 1000);
      eye.rotation.z = Math.sin(step) * 0.5;
      eye.position.x = side * 0.035;
      eye.updateMatrix();
      eye.matrixWorldInverse.multiplyMatrices(origin, eye.matrix).invert();
      return eye;
    });
    mask.update(eyes, origin, map);
    select(grid, x, z);
    drawn.fill(0);
    for (let i = 0; i < Math.min(index.count, grid.drawRange.count); i++) drawn[index.array[i]] = 1;
    for (let j = -48; j <= 48; j += 2)
      for (let i = -48; i <= 48; i += 2) {
        const a = Math.floor(x) + i * 0.25,
          b = Math.floor(z) + j * 0.25;
        const kept = drawn[(96 - j) * 193 + 96 + i];
        if (!kept) rejected++;
        const h = shore(a, b);
        for (const eye of eyes) {
          v.set(a, h, b).project(eye);
          if (Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) <= 1) {
            visible++;
            if (!kept) throw Error('Visible coast knot culled');
          }
        }
      }
  }
  expect(rejected).toBeGreaterThan(1000);
  expect(visible).toBeGreaterThan(100);
});
