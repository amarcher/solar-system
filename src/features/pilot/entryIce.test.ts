import { expect, it } from 'vitest';
import { BufferGeometry } from 'three';
import { getMoonById } from '../../data/moons';
import { moonVisualRadius } from '../../utils/moonFraming';
import { entryIce, iceGeometry } from './entryIce';
import { buildTile, catalog } from './relief';

function match(a: BufferGeometry, b: BufferGeometry) {
  expect(a.boundingSphere!.equals(b.boundingSphere!)).toBe(true);
  expect(Object.keys(a.attributes)).toEqual(Object.keys(b.attributes));
  for (const name of Object.keys(a.attributes)) {
    const left = a.getAttribute(name), right = b.getAttribute(name);
    expect(left.itemSize).toEqual(right.itemSize);
    expect(Buffer.from(left.array.buffer).equals(Buffer.from(right.array.buffer))).toBe(true);
  }
  expect(Buffer.from(a.index!.array.buffer).equals(Buffer.from(b.index!.array.buffer))).toBe(true);
}

it('reconstructs each landing tile exactly, including the transition to coarse ice', () => {
  const radius = moonVisualRadius(getMoonById('europa')!.diameter);
  const tiles = catalog();
  const patches = structuredClone(entryIce(radius));
  expect(new Set(patches.map(p=>p.key)).size).toBe(4);
  let bytes = 0;
  for (const patch of patches) {
    const tile = tiles[patch.key];
    const base = buildTile(tile, radius, 'europa');
    const fine = buildTile(tile, radius, 'europa', base);
    match(iceGeometry(patch.base), base);
    const first = iceGeometry(patch.fine);
    match(first, fine);
    first.dispose();
    const next = iceGeometry(patch.fine);
    expect(next.index).not.toBe(first.index);
    match(next, fine);
    for (const g of [patch.base, patch.fine]) {
      bytes += g.indices.byteLength;
      for (const a of g.attributes) bytes += a.array.byteLength;
    }
  }
  expect(bytes).toBeLessThan(10 * 1024 ** 2);
});
