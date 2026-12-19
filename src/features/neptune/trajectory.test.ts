import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { approach, closest, span, position } from './trajectory';
import { referencePole } from '../../astronomy/moonOrbitShape';
const file = readFileSync('public/data/neptune-1989.bin');
const data = new DataView(file.buffer, file.byteOffset, file.length);
it('resolves the actual order, center distances and times of the encounters', () => {
  const n = closest(data, 'neptune'),
    t = closest(data, 'triton');
  // Independent one-second Horizons searches, Voyager 2 (-32) relative
  // to 500@899 and 500@801, UTC. Distances are to each center, in km.
  expect(n.date.toISOString().slice(0, 19)).toBe('1989-08-25T03:55:40');
  expect(t.date.toISOString().slice(0, 19)).toBe('1989-08-25T09:10:07');
  expect(n.distance).toBeCloseTo(29236.032, 1);
  expect(t.distance).toBeCloseTo(39734.365, 1);
});
it('joins hourly and minute spacecraft vectors without a discontinuity', () => {
  for (const t of [approach, approach + 43200]) {
    const r = position(data, 'voyager', t);
    expect(position(data, 'voyager', t - 0.001).distanceTo(r)).toBeLessThan(0.04);
    expect(position(data, 'voyager', t + 0.001).distanceTo(r)).toBeLessThan(0.04);
  }
});
it('keeps Triton retrograde and Proteus prograde relative to Neptune', () => {
  const pole = referencePole('neptune');
  for (let t = 0; t < span; t += 3000) {
    for (const id of ['triton', 'proteus'] as const) {
      const normal = position(data, id, t)
        .cross(position(data, id, t + 5))
        .normalize();
      expect(normal.dot(pole) * (id === 'triton' ? -1 : 1)).toBeGreaterThan(0.9);
    }
  }
});
