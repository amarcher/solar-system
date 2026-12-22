import { expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import { width, length, shore, coastline } from './kraken';
import { BankCeiling, outsideStoneBand, waveLimit } from './krakenBounds';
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
      const range = { bottom: Infinity };
      const peak = ceiling.maximum(x, z, 2, range);
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        const height = shore(x + 2 * Math.cos(angle), z + 2 * Math.sin(angle));
        if (height > peak || height < range.bottom)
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
      const eye = look(1.55 * Math.sin(step * 0.34), 0);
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

it('keeps mixed, marginal and wrapped shore cells for the GPU', () => {
  const map = new Uint8Array(width * length * 4);
  const set = (x: number, z: number, r: number) => {
    map[4 * (x + width / 2 + width * (z + length / 2))] = r;
  };
  expect(outsideStoneBand(map, 511, 2047, false)).toBe(true);
  set(-512, -2048, 69);
  expect(outsideStoneBand(map, 511, 2047, false)).toBe(false);
  // The talus cell at -3 spans [-1.2,-0.8]. All nine sample
  // positions can matter, including the positive corner at (0,0).
  expect(outsideStoneBand(map, -3, -3, true)).toBe(true);
  set(0, 0, 75);
  expect(outsideStoneBand(map, -3, -3, true)).toBe(false);
  set(0, 0, 200);
  expect(outsideStoneBand(map, -3, -3, true)).toBe(false);
  for (let j = -2; j <= 0; j++) for (let i = -2; i <= 0; i++) set(i, j, 85);
  expect(outsideStoneBand(map, -3, -3, true)).toBe(true);
  set(-2, -2, 84);
  expect(outsideStoneBand(map, -3, -3, true)).toBe(false);
});

it('only skips cells rejected by the shader across sampled jitter positions', () => {
  const map = coastline();
  const sample = (x: number, z: number) => {
    const i = Math.floor(x),
      j = Math.floor(z);
    let h = 0;
    for (let a = i; a <= i + 1; a++)
      for (let b = j; b <= j + 1; b++) {
        const k = 4 * (((a + width / 2) & (width - 1)) + width * ((b + length / 2) & (length - 1)));
        h += (1 - Math.abs(x - a)) * (1 - Math.abs(z - b)) * (256 * map[k] + map[k + 1]);
      }
    return h / 1024 - 20;
  };
  for (const talus of [false, true]) {
    let skipped = 0;
    const density = talus ? 2.5 : 1;
    for (let k = 0; k < 10000; k++) {
      const i = ((k * 37) % 3201) - 1600,
        j = ((k * 137) % 11001) - 5500;
      if (!outsideStoneBand(map, i, j, talus)) continue;
      skipped++;
      for (const u of [0, 0.13, 0.57, 1])
        for (const v of [0, 0.41, 0.95, 1]) {
          const h = sample((i + u) / density, (j + v) / density);
          if (talus ? Math.abs(h) <= 0.94 : h >= -2.5) throw Error('Culled a potential shore stone');
        }
    }
    expect(skipped).toBeGreaterThan(100);
  }
});

it('retains wave crests and troughs for either eye through canted turns and tracking loss', () => {
  const mask = new TitanVisibility();
  const select = mask.grid();
  const grid = new PlaneGeometry(1, 1, 144, 144);
  const index = grid.index!;
  const drawn = new Uint8Array(145 ** 2);
  const point = new Vector3();
  const axis = (i: number) => {
    const q = i / 72;
    return q * (10 + 790 * q * q);
  };
  const map = coastline();
  let visible = 0;
  for (let frame = 0; frame < 48; frame++) {
    const x = -26 + frame * 0.24, z = 246 - frame * 0.38;
    const origin = new Matrix4().makeRotationY(frame * 0.51).setPosition(x, 3, z);
    const eyes = [-1, 1].map(side => {
      const eye = look(1.5 * Math.sin(frame * 0.31), 0);
      eye.rotation.y = side * 0.13;
      eye.rotation.z = Math.sin(frame) * 0.58;
      eye.position.x = side * 0.032;
      eye.setViewOffset(1200, 1000, side < 0 ? 0 : 200, 0, 1000, 1000);
      eye.updateMatrix();
      eye.matrixWorldInverse.multiplyMatrices(origin, eye.matrix).invert();
      return eye;
    });
    mask.update(eyes, origin, map);
    select(grid, x, z);
    drawn.fill(0);
    for (let i = 0; i < Math.min(index.count, grid.drawRange.count); i++) drawn[index.array[i]] = 1;
    for (let j = -72; j <= 72; j += 3) for (let i = -72; i <= 72; i += 3)
      for (const eye of eyes) for (const h of [-waveLimit, waveLimit]) {
        point.set(x + axis(i), h, z + axis(j)).project(eye);
        if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1) {
          visible++;
          if (!drawn[(72 - j) * 145 + i + 72]) throw Error('Visible wave knot culled');
        }
      }
  }
  expect(visible).toBeGreaterThan(1000);
  mask.update([]);
  select(grid, 0, 0);
  expect(grid.drawRange.count).toBe(index.count);
});

it('refreshes snapped bank bounds when a new coast arrives without a pose change', () => {
  const mask = new TitanVisibility();
  const select = mask.grid();
  const grid = new PlaneGeometry(1, 1, 192, 192);
  const eyes = [look(-Math.PI / 2, 3), look(-Math.PI / 2, 3)];
  const below = new Uint8Array(width * length * 4);
  const above = new Uint8Array(below.length).fill(255);
  const center = 96 * 193 + 96;
  const drawn = (map: Uint8Array) => {
    mask.update(eyes, undefined, map);
    select(grid, -1e-9, 0.999999999);
    return grid.index!.array.subarray(0, grid.drawRange.count).includes(center);
  };
  expect(drawn(above)).toBe(false);
  expect(drawn(below)).toBe(true);
  expect(drawn(above)).toBe(false);
});
