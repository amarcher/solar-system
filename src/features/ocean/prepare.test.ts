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
