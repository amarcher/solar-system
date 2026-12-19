import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { position } from './trajectory';

// J2000 ecliptic frame, already converted to Three (X,Z,-Y).
// Keep distance in km until projection. The visible disk grows according
// to angular size, including when the observer is close to the limb.
const pole = referencePole('neptune');
export const radii = { neptune: 24764, triton: 1353.5, proteus: 210 };
export function geometryAt(track: DataView, t: number) {
  const voyager = position(track, 'voyager', t);
  const sun = position(track, 'sun', t);
  const triton = position(track, 'triton', t);
  const proteus = position(track, 'proteus', t);
  return { neptune: new Vector3(), triton, proteus, voyager, sun };
}

// Orient a synchronous moon with +X pointing toward Neptune and +Y
// toward its geographic north. The cross product reverses on Triton.
export function moonBasis(track: DataView, id: 'triton' | 'proteus', t: number) {
  const r = position(track, id, t);
  const v = position(track, id, t + 2).sub(position(track, id, t - 2));
  const y = r
    .clone()
    .cross(v)
    .normalize()
    .multiplyScalar(id === 'triton' ? -1 : 1);
  const x = r.negate().normalize();
  const z = x.clone().cross(y).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

export function instrument(
  state: ReturnType<typeof geometryAt>,
  target: 'neptune' | 'triton',
  aspect: number,
  zoom = 1,
) {
  const ray = state[target].clone().sub(state.voyager);
  const range = ray.length();
  ray.normalize();
  // The Voyager path passes close to the pole. Lock roll to the normal
  // of the encounter plane near periapsis. Triton uses planetary north.
  const vertical = target === 'neptune' ? new Vector3(-0.813483, 0.437662, 0.38301) : pole.clone();
  const side = ray.clone().cross(vertical).normalize();
  const up = side.clone().cross(ray).normalize();
  const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, up, ray.negate()));
  const angularRadius = Math.asin(radii[target] / range);
  // Automatic telephoto is a framing choice. Preserve a margin around
  // the entire disk during the pass and let magnification crop deliberately.
  const half = Math.atan(Math.tan(angularRadius) / (Math.min(1, aspect) * 0.78 * zoom));
  const fov = MathUtils.clamp(2 * half * MathUtils.RAD2DEG, 1.4, 150);
  return { rotation, fov, range, angularRadius };
}
