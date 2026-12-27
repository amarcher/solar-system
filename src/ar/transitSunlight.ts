import { transitSunOffset } from '../features/pilot/ioTransit';
import { Vector3 } from 'three';
import { moonOrbitShape } from '../astronomy/moonOrbitShape';
import { getMoonById } from '../data/moons';

const normal = new Vector3(0, 1, 0).applyQuaternion(moonOrbitShape(getMoonById('io')!).frame);

// Both moons are staged to line up near the initial right-hand bearing.
// Offset the distant lamp behind the alignment so the shadow can be seen
// beside Io. Keep it in model space when the viewer moves or turns.
export function transitFrame(right: Vector3) {
  const bearing = right.clone().projectOnPlane(normal);
  if (bearing.lengthSq() < 1e-8) bearing.set(1, 0, 0).projectOnPlane(normal);
  bearing.normalize().applyAxisAngle(normal, -0.42);
  return { bearing, sunlight: bearing.clone().applyAxisAngle(normal, transitSunOffset) };
}
