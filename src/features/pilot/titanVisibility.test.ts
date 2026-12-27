import { expect, it } from 'vitest';
import { TitanGridGeometry } from './titanGrid';
import {
  Euler,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  PerspectiveCamera,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { browserGrid, TitanVisibility } from './titanVisibility';

function field() {
  const mask = new TitanVisibility();
  const geometry = new InstancedBufferGeometry();
  const cells = [];
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) cells.push(i, j);
  const attribute = new InstancedBufferAttribute(new Float32Array(cells), 2);
  geometry.setAttribute('cell', attribute);
  const select = mask.field(geometry, 'distant');
  return { mask, geometry, attribute, select, cells };
}

it('keeps either eye’s visible cells during turns with asymmetric lenses, roll and a moving origin', () => {
  const { mask, geometry, attribute, select, cells } = field();
  const eyes = [-1, 1].map((side) => {
    const eye = new PerspectiveCamera(95, 1, 0.1, 400);
    eye.position.x = side * 0.032;
    eye.setViewOffset(1100, 1000, side < 0 ? 0 : 100, 0, 1000, 1000);
    return eye;
  });
  let visible = 0;
  const point = new Vector3();
  const origin = new Matrix4();
  for (let frame = 0; frame < 100; frame++) {
    const x = -26.01 + frame * 0.31,
      z = 246 - frame * 0.45;
    origin.makeRotationY(frame * 0.12).setPosition(x + 0.25, 3, z - 0.1);
    for (const eye of eyes) {
      eye.rotation.copy(
        new Euler(Math.sin(frame * 0.17) * 1.55, frame * 0.11, Math.sin(frame * 0.2) * 0.8, 'YXZ'),
      );
      eye.updateMatrix();
      eye.matrixWorldInverse.multiplyMatrices(origin, eye.matrix).invert();
    }
    mask.update(eyes, origin);
    select(x, z);
    let n = 0;
    for (let i = 0; i < cells.length; i += 2) {
      const a = cells[i],
        b = cells[i + 1];
      if (
        n < 2 * geometry.instanceCount &&
        attribute.array[n] === a &&
        attribute.array[n + 1] === b
      ) {
        n += 2;
        continue;
      }
      const px = Math.floor(x) + a + 0.5,
        pz = Math.floor(z) + b + 0.5;
      if (Math.hypot(px - x, pz - z) > 19) continue;
      for (const eye of eyes) {
        point
          .set(px + 0.45 * Math.sin(i), 3 + 12 * Math.sin(i + frame), pz + 0.45 * Math.cos(i))
          .project(eye);
        if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1) visible++;
      }
    }
    expect(n).toBe(geometry.instanceCount * 2);
  }
  expect(visible).toBe(0);
});

it('skips stationary uploads and restores every cell when stereo tracking is unavailable', () => {
  const { mask, geometry, attribute, select, cells } = field();
  const eye = new PerspectiveCamera(90, 1, 0.1, 250);
  mask.update([eye, eye]);
  select(0, 0);
  expect(geometry.instanceCount).toBeLessThan(cells.length / 4);
  const version = attribute.version;
  select(0, 0);
  expect(attribute.version).toBe(version);
  mask.update([]);
  select(0, 0);
  expect(geometry.instanceCount).toBe(cells.length / 2);
  expect([...attribute.array]).toEqual(cells);
});

it('addresses the same gravel cell from both dune triangles after a grid snap', () => {
  // Flat shader outputs come from the final index of each triangle.
  const geometry = new PlaneGeometry(1, 1, 128, 128);
  const index = geometry.index!;
  const corner = (i: number) => [(i % 129) - 64, 64 - Math.floor(i / 129)];
  for (let t = 0; t < index.count; t += 3) {
    const [a,b,c] = [0,1,2].map(j => corner(index.getX(t+j)));
    if (Math.max(...c.map(Math.abs)) > 29) continue;
    for (const axis of [0,1]) {
      const center = (a[axis]+b[axis]+c[axis])/3;
      const key = Math.floor((c[axis]-.5)/2);
      if (key !== Math.floor(center/2)) throw Error('Gravel cell mismatch at triangle '+t/3);
    }
  }
  geometry.dispose();
});

it.each([128, 144, 192])(
  'keeps the %i grid intact for either eye through motion and tracking loss',
  (n) => {
    const geometry = new PlaneGeometry(1, 1, n, n);
    const index = geometry.index!;
    const original = index.array.slice();
    const mask = new TitanVisibility();
    const select = mask.grid();
    const eyes = [-1, 1].map((side) => {
      const eye = new PerspectiveCamera(95, 1, 0.01, 1800);
      eye.position.x = side * 0.032;
      eye.setViewOffset(1100, 1000, side < 0 ? 0 : 100, 0, 1000, 1000);
      return eye;
    });
    const origin = new Matrix4();
    const point = new Vector3();
    // Independently reconstruct the horizontal displacement at each grid knot.
    const axis = (i: number, center: number) => {
      const q = (i * 2) / n;
      const g = Math.abs(i);
      if (n === 144) return center + q * (10 + 790 * q * q);
      const dune = n === 128;
      const f = dune ? 2 : 1;
      const snapped = Math.floor(center * f) / f;
      const t = Math.min(1, Math.max(0, dune ? (g - 34) / 12 : (g - 54) / 11));
      const rim = Math.max(g - (dune ? 32 : 64), 0) / 32;
      const r = dune
        ? g / 8 + 32 * rim ** 2 + 660 * rim ** 4
        : g / 4 + 0.75 * Math.max(0, g - 48) + 668 * rim ** 3;
      return snapped + (center - snapped) * t * t * (3 - 2 * t) + Math.sign(i) * r;
    };
    const drawn = new Uint8Array((n + 1) ** 2);
    let skipped = 0;
    for (let frame = 0; frame < 40; frame++) {
      const x = -26.01 + frame * 0.31,
        z = 246 - frame * 0.45;
      origin.makeRotationY(frame * 0.32).setPosition(x + 0.25, 3, z - 0.1);
      for (const eye of eyes) {
        eye.rotation.set(
          Math.sin(frame * 0.17) * 1.55,
          frame * 0.11,
          Math.sin(frame * 0.2) * 0.8,
          'YXZ',
        );
        eye.updateMatrix();
        eye.matrixWorldInverse.multiplyMatrices(origin, eye.matrix).invert();
      }
      mask.update(eyes, origin);
      select(geometry, x, z);
      const version = index.version;
      select(geometry, x, z);
      expect(index.version).toBe(version);
      drawn.fill(0);
      const end = Math.min(geometry.drawRange.count, index.count);
      for (let j = 0; j < end; j += 6) drawn[index.array[j]] = 1;
      // Probe all four corners of each omitted tile, at different heights.
      for (let row = 0; row < n; row += 8)
        for (let col = 0; col < n; col += 8) {
          if (drawn[row * (n + 1) + col]) continue;
          skipped++;
          for (const eye of eyes)
            for (let k = 0; k < 4; k++) {
              point
                .set(
                  axis(col - n / 2 + 8 * (k & 1), x),
                  12 * Math.sin(row + col + frame),
                  axis(n / 2 - row - 8 * (k >> 1), z),
                )
                .project(eye);
              if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1)
                throw Error('Visible grid corner discarded');
            }
        }
    }
    expect(skipped).toBeGreaterThan(100);
    mask.update([]);
    select(geometry, 0, 0);
    expect(geometry.drawRange.count).toBe(index.count);
    const cells = new Set();
    for (let i = 0; i < index.count; i += 6) {
      const cell = index.array[i];
      cells.add(cell);
      const start = (cell - Math.floor(cell / (n + 1))) * 6;
      for (let j = 0; j < 6; j++)
        if (original[start + j] !== index.array[i + j])
          throw Error('Changed grid diagonal or winding');
    }
    expect(cells.size).toBe(n * n);
  },
);

it('keeps the full visible sky in asymmetric eyes through roll, turns and tracking loss', () => {
  const mask = new TitanVisibility();
  const select = mask.sky();
  const sky = new SphereGeometry(420, 144, 88);
  const index = sky.index!;
  const all = index.array.slice();
  const position = sky.attributes.position;
  const eyes = [-1, 1].map((side) => {
    const camera = new PerspectiveCamera(96, 1, 0.01, 1000);
    camera.position.x = side * 0.032;
    camera.setViewOffset(1320, 1000, side < 0 ? 0 : 320, 0, 1000, 1000);
    return camera;
  });
  const origin = new Matrix4();
  const point = new Vector3();
  const clip = new Matrix4();
  // SphereGeometry omits two degenerate seam vertices at its poles.
  const used = new Set(all);
  const included = new Uint8Array(position.count);
  for (let frame = 0; frame < 64; frame++) {
    const turn = frame < 16 ? frame * 0.006 : frame * 0.27;
    origin.makeRotationY(turn * 0.58).setPosition(-26, 3, 246 + frame);
    for (const camera of eyes) {
      camera.rotation.set((Math.sin(turn) * Math.PI) / 2, turn, Math.cos(2 * turn), 'YXZ');
      camera.updateMatrix();
    }
    mask.update(eyes, origin);
    select(sky);
    expect(sky.drawRange.count).toBeLessThan(index.count);
    if (frame === 0 || frame === 1) expect(index.version).toBe(1);
    included.fill(0);
    for (let i = 0; i < sky.drawRange.count; i++) included[index.array[i]] = 1;
    for (const eye of eyes) {
      clip
        .multiplyMatrices(origin, eye.matrix)
        .setPosition(0, 0, 0)
        .invert()
        .premultiply(eye.projectionMatrix);
      for (const i of used) {
        if (included[i]) continue;
        point.fromBufferAttribute(position, i).applyMatrix4(clip);
        if (Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && Math.abs(point.z) <= 1)
          throw Error('Missing sky vertex ' + i + ' on turn ' + frame);
      }
    }
  }
  mask.update([]);
  select(sky);
  expect(sky.drawRange.count).toBe(index.count);
  // Compare triangle membership, allowing tile reordering.
  const triangles = (data: ArrayLike<number>) => {
    const keys = [];
    for (let i = 0; i < data.length; i += 3)
      keys.push(data[i] * 2 ** 32 + data[i + 1] * 65536 + data[i + 2]);
    return keys.sort((a, b) => a - b);
  };
  expect(triangles(index.array)).toEqual(triangles(all));
  mask.update(eyes, origin);
  select(sky);
  expect(sky.drawRange.count).toBeLessThan(index.count);
});

it.each([128, 144, 192])('streams complete %i grid prefixes through turns and skipped draws', n => {
  const grid = new PlaneGeometry(1, 1, n, n);
  const index = grid.index!;
  const gpu = index.array.slice();
  const mask = new TitanVisibility();
  const select = mask.grid();
  const eyes = [-.032, .032].map(x => {
    const eye = new PerspectiveCamera(90, 1, .01, 1800);
    eye.position.x = x;
    return eye;
  });
  let uploaded = 0, full = 0, partial = 0;
  for (let frame = 0; frame <= 360; frame++) {
    const angle = frame * Math.PI / 180;
    const z = 246 - frame * .05;
    for (const eye of eyes) {
      eye.rotation.set(1.56 * Math.sin(2 * angle), angle, 0, 'YXZ');
      eye.updateMatrix();
    }
    mask.update(frame === 360 ? [] : eyes, new Matrix4().makeTranslation(-26, 3, z));
    select(grid, -26, z);
    // Leave pending ranges intact when the renderer skips a draw.
    if (frame % 13 === 8) continue;
    expect(index.updateRanges.length).toBeLessThanOrEqual(2);
    const count = Math.min(grid.drawRange.count, index.count);
    if (index.updateRanges.length) full += count;
    for (const { start, count: length } of index.updateRanges) {
      gpu.set(index.array.subarray(start, start + length), start);
      uploaded += length;
      if (length < count) partial++;
    }
    index.clearUpdateRanges();
    for (let i = 0; i < count; i++)
      if (gpu[i] !== index.array[i]) throw Error('Stale index at frame ' + frame + ', element ' + i);
  }
  expect(partial).toBeGreaterThan(10);
  expect(uploaded).toBeLessThan(full * .8);
});

it('refreshes stereo stone bands at a grid snap or coast change and restores missing views', () => {
  const mask = new TitanVisibility();
  const eye = new PerspectiveCamera(90, 1, 0.01, 100);
  const geometry = new InstancedBufferGeometry();
  const cell = new InstancedBufferAttribute(new Float32Array([0, -2]), 2);
  geometry.setAttribute('cell', cell);
  const select = mask.field(geometry, 'bank');
  const deep = new Uint8Array(1024 * 4096 * 4);
  const shoal = deep.slice();
  shoal[4 * ((2048 - 2) * 1024 + 512 + 2)] = 80;
  const count = (x: number, data?: Uint8Array, stereo = true) => {
    mask.update(stereo ? [eye, eye] : [], undefined, data);
    select(x, 0);
    return geometry.instanceCount;
  };
  expect(count(0, shoal)).toBe(0);
  expect(count(0.99, shoal)).toBe(0);
  expect(count(1, shoal)).toBe(1);
  expect(count(1, deep)).toBe(0);
  expect(count(1)).toBe(1);
  expect(count(1, deep)).toBe(0);
  expect(count(1, deep, false)).toBe(1);
  expect(count(1, deep)).toBe(0);
  expect(count(1, shoal)).toBe(1);
});

it('keeps visible browser grid cells during turns, vertical views and live changes of terrain', () => {
  const eye = new PerspectiveCamera(72, 1, .04, 2500);
  const point = new Vector3();
  for (const n of [288, 384]) {
    const geometry = new TitanGridGeometry(n);
    const index = geometry.index!;
    const select = browserGrid();
    const drawn = new Uint8Array((n + 1) ** 2);
    const shapes = ['bank', 'dunes', 'procedural'] as const;
    for (let frame = 0; frame < 36; frame++) {
      const shape = n === 288 ? 'waves' : shapes[frame % shapes.length];
      const x = frame * .71 - 13, z = -1105 + frame * 2.19;
      eye.aspect = frame % 2 ? 390 / 844 : 1.6;
      eye.updateProjectionMatrix();
      eye.position.set(x + 3, 4, z - 2);
      eye.rotation.set(frame % 5 ? Math.sin(frame) * .7 : -Math.PI / 2, frame * .35, .1, 'YXZ');
      eye.updateMatrixWorld();
      select(geometry, eye, x, z, shape);
      const version = index.version;
      select(geometry, eye, x, z, shape);
      expect(index.version).toBe(version);
      const end = Math.min(geometry.drawRange.count, index.count);
      if (!(frame % 5)) expect(end).toBe(index.count);
      if (frame === 1) expect(end).toBeLessThan(index.count * .6);
      drawn.fill(0);
      for (let i = 0; i < end; i += 6) drawn[index.array[i]] = 1;
      expect(drawn.reduce((sum, cell) => sum + cell, 0)).toBe(end / 6);
      const axis = (i: number, center: number) => {
        const q = i * 2 / n;
        if (shape === 'waves') return center + 10 * q + 790 * q ** 3;
        if (shape === 'procedural') return center + 15 * q + 740 * q ** 3;
        const g = Math.abs(i);
        const dune = shape === 'dunes';
        const snap = dune ? Math.floor(2 * center) / 2 : Math.floor(center);
        const t = Math.max(0, Math.min(1, dune ? (g - 119) / 13 : (g - 134) / 11));
        const rim = Math.max(0, dune ? (g - 120) / 72 : (g - 144) / 48);
        const r = dune
          ? g / 8 + .375 * Math.max(0, g - 120) + 235 * rim ** 2 + 420 * rim ** 3
          : g / 4 + .75 * Math.max(0, g - 104) + 638 * rim ** 3;
        return snap + t * t * (3 - 2 * t) * (center - snap) + Math.sign(i) * r;
      };
      for (let row = 0; row < n; row += 16)
        for (let col = 0; col < n; col += 16) {
          if (drawn[row * (n + 1) + col]) continue;
          for (let k = 0; k < 4; k++) {
            point.set(axis(col - n / 2 + 16 * (k & 1), x), Math.sin(row + col) * 6,
              axis(n / 2 - row - 16 * (k >> 1), z)).project(eye);
            if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1)
              throw Error('Discarded visible ' + shape + ' corner');
          }
        }
    }
  }
});
