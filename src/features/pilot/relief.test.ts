import { expect, it } from 'vitest';
import { Vector3, Ray } from 'three';
import {
  fineSegments,
  groundHeight,
  buildTile,
  catalog,
  direction,
  tilesAcross,
  toSite,
  toBody,
} from './relief';
import { surfacePitch } from './model';

it.each(['moon', 'europa', 'io', 'ganymede', 'callisto'] as const)('matches tile edges across cube faces and regenerates %s landmarks', (id) => {
  const tiles = catalog();
  const a = tiles[tilesAcross - 1],
    b = tiles[2 * tilesAcross ** 2];
  const first = buildTile(a, 0.14, id),
    other = buildTile(b, 0.14, id);
  const rebuilt = buildTile(a, 0.14, id);
  expect(first.attributes.position.array).toEqual(rebuilt.attributes.position.array);
  expect(first.attributes.normal.array.every(Number.isFinite)).toBe(true);
  for (let row = 0; row <= 40; row++) {
    const x = new Vector3().fromBufferAttribute(first.attributes.position, row * 41 + 40);
    const y = new Vector3().fromBufferAttribute(other.attributes.position, row * 41);
    expect(x.distanceTo(y)).toBeLessThan(1e-7);
    x.fromBufferAttribute(first.attributes.normal, row * 41 + 40);
    y.fromBufferAttribute(other.attributes.normal, row * 41);
    expect(x.distanceTo(y)).toBeLessThan(1e-6);
  }
  first.dispose();
  other.dispose();
  rebuilt.dispose();
});
it('round trips camera coordinates at every face', () => {
  for (let face = 0; face < 6; face++) {
    const p = direction(face, 14, 23, new Vector3());
    expect(toSite(toBody(p, new Vector3()), new Vector3()).distanceTo(p)).toBeLessThan(1e-10);
  }
});
it.each(['jupiter', 'moon', 'europa'])('retains full vertical look at %s', (id) => {
  expect(surfacePitch(id !== 'jupiter', 4, id)).toBe(Math.PI / 2);
  expect(surfacePitch(id !== 'jupiter', -4, id)).toBe(-Math.PI / 2);
});

it.each(['europa', 'moon', 'io', 'ganymede', 'callisto'] as const)('tracks both triangles of the rendered %s terrain on every cube face', (id) => {
  const tiles = catalog();
  for (let face = 0; face < 6; face++) {
    const tile = tiles[face * tilesAcross ** 2 + 24 * tilesAcross + 24];
    const coarse = buildTile(tile, 1, id);
    const geometry = buildTile(tile, 1, id, coarse);
    const vertex = (i: number) => new Vector3().fromBufferAttribute(geometry.attributes.position, i);
    for (const [du, dv] of [
      [0.2, 0.35],
      [0.8, 0.6],
    ]) {
      const p = direction(face, 24 + (34 + du) / fineSegments, 24 + (12 + dv) / fineSegments, new Vector3());
      const ray = new Ray(new Vector3(), toBody(p, new Vector3()));
      const stride = fineSegments + 1;
      const i = 12 * stride + 34;
      const hit = ray.intersectTriangle(
        vertex(i + 1),
        vertex(i + stride),
        vertex(du + dv < 1 ? i : i + stride + 1),
        false,
        new Vector3(),
      );
      expect(hit?.length()).toBeCloseTo(1 + groundHeight(p, id), 6);
    }
    geometry.dispose();
    coarse.dispose();
  }
});

it.each(['europa', 'moon', 'io', 'ganymede', 'callisto'] as const)(
  'joins fine %s tiles across cube faces and blends back to the original edge',
  (id) => {
    const tiles = catalog();
    const a = tiles[tilesAcross - 1],
      b = tiles[2 * tilesAcross ** 2];
    const base = buildTile(a, 1, id),
      neighbor = buildTile(b, 1, id);
    const left = buildTile(a, 1, id, base),
      right = buildTile(b, 1, id, neighbor);
    for (const name of ['position', 'normal', 'color']) {
      const stride = fineSegments + 1;
      for (let row = 0; row <= fineSegments; row++) {
        const i = row * stride + fineSegments;
        const x = new Vector3().fromBufferAttribute(left.attributes[name], i);
        const y = new Vector3().fromBufferAttribute(right.attributes[name], row * stride);
        expect(x.distanceTo(y)).toBeLessThan(1e-6);
        const t = (row * 40) / fineSegments;
        const low = Math.floor(t) * 41;
        x.fromBufferAttribute(left.attributes['base_' + name], i);
        y.fromBufferAttribute(neighbor.attributes[name], low);
        y.lerp(
          new Vector3().fromBufferAttribute(neighbor.attributes[name], Math.ceil(t) * 41),
          t - Math.floor(t),
        );
        expect(x.distanceTo(y)).toBeLessThan(1e-6);
      }
    }
    for (const tile of [left, right, base, neighbor]) tile.dispose();
  },
);

it.each(['io','ganymede','callisto'] as const)('keeps closed %s rocks in place as the ground subdivides', (id) => {
  const tile = catalog()[23];
  const coarse = buildTile(tile, 1, id);
  const fine = buildTile(tile, 1, id, coarse);
  const rocks = coarse.attributes.position.array.slice(3 * 41 ** 2);
  expect(rocks.length).toBeGreaterThan(0);
  expect(fine.attributes.position.array.slice(3 * (fineSegments + 1) ** 2)).toEqual(rocks);
  for (const [mesh, steps] of [[coarse, 40], [fine, fineSegments]] as const) {
    const triangles = mesh.index!.array.slice(6 * steps ** 2);
    const edges = new Map<number, number>();
    for (let i = 0; i < triangles.length; i++) {
      const a = triangles[i], b = triangles[i % 3 === 2 ? i - 2 : i + 1];
      const key = Math.min(a, b) * 65536 + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    expect(Math.min(...triangles)).toBe((steps + 1) ** 2);
    expect(Math.max(...triangles)).toBe(mesh.attributes.position.count - 1);
    expect(new Set(edges.values())).toEqual(new Set([2]));
    mesh.dispose();
  }
});
