import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { approach } from './trajectory';
import { geometryAt, instrument, moonBasis, radii } from './camera';
const bytes = readFileSync('public/data/neptune-1989.bin');
const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
it('keeps both tracking cameras outside the limb and avoids roll flips', () => {
  for (const id of ['neptune', 'triton'] as const) {
    let last,
      min = Infinity,
      max = 0,
      precision = 1,
      margin = 0;
    for (let t = approach; t <= approach + 43200; t += 10) {
      const state = geometryAt(data, t);
      const { rotation, range, angularRadius, fov } = instrument(state, id, 1);
      min = Math.min(min, range - radii[id]);
      if (last) max = Math.max(max, rotation.angleTo(last));
      precision = Math.min(
        precision,
        new Vector3(0, 0, -1).applyQuaternion(rotation).dot(state[id].clone().sub(state.voyager).normalize()),
      );
      margin = Math.max(margin, Math.tan(angularRadius) / Math.tan((fov * Math.PI) / 360));
      last = rotation;
    }
    expect(min).toBeGreaterThan(4400);
    expect(max).toBeLessThan(0.025);
    expect(precision).toBeGreaterThan(0.999999);
    expect(margin).toBeCloseTo(0.78, 4);
  }
});
it('keeps each near side facing Neptune and distinguishes north from spin', () => {
  for (const id of ['triton', 'proteus'] as const) {
    const b = moonBasis(data, id, approach);
    expect(new Vector3(0, 1, 0).applyQuaternion(b).dot(referencePole('neptune'))).toBeGreaterThan(0.9);
    expect(
      new Vector3(1, 0, 0).applyQuaternion(b).dot(geometryAt(data, approach)[id].normalize()),
    ).toBeCloseTo(-1, 8);
  }
});
