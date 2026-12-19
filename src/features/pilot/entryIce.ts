import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { buildTile, catalog } from './relief';

// Pass only vertex and index arrays across the worker boundary. Every
// mesh owns its own GPU resources, even when the visitor returns later.
function pack(geometry: BufferGeometry) {
  const attributes = Object.entries(geometry.attributes).map(([name, attr]) => ({
    name, array: attr.array, size: attr.itemSize,
  }));
  const { center, radius } = geometry.boundingSphere!;
  return { attributes, indices: geometry.index!.array, center: center.toArray(), radius };
}

export function entryIce(radius: number) {
  const center = new Vector3(0, 0, 1); // siteUp in the local terrain basis
  return catalog().filter(t => t.center.distanceToSquared(center) <= .031 ** 2).map(tile => {
    const base = buildTile(tile, radius, 'europa');
    const fine = buildTile(tile, radius, 'europa', base);
    return { radius, key: tile.key, base: pack(base), fine: pack(fine) };
  });
}

export type IcePatch = ReturnType<typeof entryIce>[number];

export function iceGeometry(data: IcePatch['base']) {
  const g = new BufferGeometry();
  for (const {name, array, size} of data.attributes) g.setAttribute(name, new BufferAttribute(array, size));
  g.setIndex(new BufferAttribute(data.indices, 1));
  g.boundingSphere = new Sphere(new Vector3().fromArray(data.center), data.radius);
  g.userData.preparedIce = true;
  return g;
}
