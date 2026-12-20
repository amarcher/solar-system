import { expect, it } from 'vitest';
import {
  Euler,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { TitanVisibility } from './titanVisibility';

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
      if (n < 2 * geometry.instanceCount && attribute.array[n] === a && attribute.array[n + 1] === b) {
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
