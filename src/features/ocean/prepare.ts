import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { Sea } from './dive';
import { geology } from './geology';

// Cache only immutable CPU arrays. Each mounted scene owns its GPU resources.
export function oceanData(body: Sea) {
  const { result, mouths } = geology(body);
  result.computeBoundingSphere();
  return {
    body,
    positions: result.attributes.position.array as Float32Array,
    normals: result.attributes.normal.array as Float32Array,
    indices: result.index!.array as Uint32Array,
    mouths: mouths.map((m) => m.toArray()),
    center: result.boundingSphere!.center.toArray(),
    radius: result.boundingSphere!.radius,
  };
}
export type OceanData = ReturnType<typeof oceanData>;
export function oceanGeometry(body: Sea, data?: OceanData) {
  if (data?.body !== body) return geology(body);
  const result = new BufferGeometry();
  result.setAttribute('position', new BufferAttribute(data.positions, 3));
  result.setAttribute('normal', new BufferAttribute(data.normals, 3));
  result.setIndex(new BufferAttribute(data.indices, 1));
  result.boundingSphere = new Sphere(new Vector3().fromArray(data.center), data.radius);
  result.userData.preparedOcean = true;
  return { result, mouths: data.mouths.map((m) => new Vector3().fromArray(m)) };
}
