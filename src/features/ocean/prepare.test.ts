import { expect, it } from 'vitest';
import { geology } from './geology';
import { oceanData, oceanGeometry } from './prepare';

it.each(['enceladus', 'europa'] as const)(
  'transfers the original %s floor and ice without changing the surface',
  (body) => {
    const original = geology(body);
    original.result.computeBoundingSphere();
    const raw = oceanData(body);
    const data = structuredClone(raw, {
      transfer: [raw.positions.buffer, raw.normals.buffer, raw.indices.buffer],
    });
    const restored = oceanGeometry(body, data);
    expect(restored.mouths).toEqual(original.mouths);
    expect(restored.result.boundingSphere!.equals(original.result.boundingSphere!)).toBe(true);
    for (const name of ['normal', 'position']) {
      const attr = restored.result.getAttribute(name);
      expect(attr.itemSize).toBe(3);
      expect(
        Buffer.from(attr.array.buffer).equals(Buffer.from(original.result.getAttribute(name).array.buffer)),
      ).toBe(true);
    }
    expect(
      Buffer.from(restored.result.index!.array.buffer).equals(
        Buffer.from(original.result.index!.array.buffer),
      ),
    ).toBe(true);
    expect(restored.result.userData.preparedOcean).toBe(true);
    expect(oceanGeometry(body, data).result === restored.result).toBe(false);
  },
);

it('keeps Europa’s cleft above the probe with both lips framing a recessed roof', () => {
  const { positions } = oceanData('europa');
  const section = [];
  let clearance = Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (y < -10) continue;
    clearance = Math.min(clearance, y);
    if (Math.abs(z + 7) < .13 && Math.abs(x) < 2) section.push({ x, y });
  }
  expect(clearance).toBeGreaterThan(1.5);
  expect(Math.max(...section.filter(p => Math.abs(p.x) < .6).map(p => p.y))).toBeGreaterThan(7);
  for (const side of [-1, 1]) {
    expect(Math.min(...section.filter(p => p.x * side > .65).map(p => p.y))).toBeLessThan(5);
  }
});
