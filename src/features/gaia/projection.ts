import { Vector3 } from 'three';
import field from './field.json';

const rad = Math.PI / 180;
const obliquity = 23.43928 * rad;
const referenceRA = 88.52 * rad,
  referenceDec = -60 * rad;
const direction = (ra: number, dec: number) =>
  new Vector3(Math.cos(ra) * Math.cos(dec), Math.sin(ra) * Math.cos(dec), Math.sin(dec));
const center = direction(referenceRA, referenceDec);
const west = direction(referenceRA - Math.PI / 2, 0);
const north = direction(referenceRA, referenceDec + Math.PI / 2);
const scale = 45000 / 3600000;

// Differentiate the gnomonic projection at the J2016 catalog position.
// Gaia pmra already includes cos(dec). The observer displacement enters
// with the opposite sign. Its radial component cancels in the quotient.
export function projectStar(row: (string | number)[]) {
  const [, r, d, p, x, y, g, color] = row;
  const ra = +r * rad,
    dec = +d * rad;
  const v = direction(ra, dec);
  const z = center.dot(v);
  const u = west.dot(v) / z,
    w = north.dot(v) / z;
  function project(delta: Vector3) {
    const along = center.dot(delta);
    return [((west.dot(delta) - u * along) * scale) / z, ((north.dot(delta) - w * along) * scale) / z];
  }
  const motion = direction(ra + Math.PI / 2, 0)
    .multiplyScalar(+x)
    .addScaledVector(direction(ra, dec + Math.PI / 2), +y);
  return {
    start: [u / rad, w / rad],
    drift: project(motion),
    cos: project(new Vector3(-p, 0, 0)),
    sin: project(new Vector3(0, -p * Math.cos(obliquity), -p * Math.sin(obliquity))),
    magnitude: +g,
    color: +color,
  };
}
export const stars = field.map(projectStar);
