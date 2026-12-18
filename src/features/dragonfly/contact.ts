import { Mesh, type Intersection, Vector3 } from 'three';
import { assemblyPart } from './parts';

// Both models use the printable assembly number. XR stores the contact in
// mesh space at press time, before a two-hand gesture can move the model.
export function craftContact(hit: Pick<Intersection, 'object' | 'face' | 'point'>) {
  const { object, face } = hit;
  if (!(object instanceof Mesh) || !face) return;
  const finish = object.geometry.getAttribute('_finish');
  if (!finish) return;
  const local = 'localPoint' in hit && hit.localPoint instanceof Vector3
    ? hit.localPoint
    : object.worldToLocal(hit.point.clone());
  return assemblyPart(finish.getZ(face.a), local.y);
}
