import { Vector3 } from 'three';
import { getMoonById } from '../../data/moons';
import { getPlanetById } from '../../data/planets';
import { flattening, tilt } from './field';

export const footprintSource =
  'https://science.nasa.gov/photojournal/pj-satellite-footprints-seen-in-jupiter-aurora/';
export const satellites = ['io', 'europa', 'ganymede'] as const;
export type Satellite = (typeof satellites)[number];
export function linkedTrace(search: string) {
  const id = new URLSearchParams(search).get('footprint');
  return satellites.find((s) => s === id);
}
export const nameOf = (id: Satellite) => getMoonById(id)!.name;
export function story(id: Satellite) {
  return (
    'Jupiter’s magnetic field sweeps past ' +
    nameOf(id) +
    '. Electric currents along the field help light up Jupiter’s upper atmosphere. Hubble saw these footprints in ultraviolet. Paths, colors, timing and scale are illustrated.'
  );
}

// Centered dipole in the rotating planet frame. Use the physical radius for
// the field equation and the oblate surface intersection, compress only
// the altitude shown. The starting longitude is chosen for visibility.
export const spin = 0.16;
export class FluxPath {
  readonly axis = new Vector3();
  readonly radial = new Vector3();
  readonly north = new Vector3();
  readonly south = new Vector3();
  readonly moon = new Vector3();
  private readonly periodRatio: number;
  private readonly radius: number;
  latitude = 0;
  shell = 0;
  constructor(id: Satellite) {
    const body = getMoonById(id)!;
    this.radius = body.distanceFromPlanet / 71492;
    this.periodRatio = getPlanetById('jupiter')!.rotationPeriod / (24 * body.orbitalPeriod);
  }
  update(seconds: number) {
    const phase = -spin * seconds;
    const phi = 0.48 + phase * this.periodRatio;
    this.axis.set(-Math.sin(tilt) * Math.cos(phase), Math.cos(tilt), -Math.sin(tilt) * Math.sin(phase));
    this.radial.set(Math.cos(phi), 0, Math.sin(phi));
    const s = this.axis.dot(this.radial);
    this.latitude = Math.asin(s);
    this.shell = this.radius / (1 - s * s);
    this.radial.addScaledVector(this.axis, -s).normalize();
    this.point(this.latitude, this.moon);
    this.end(1, this.north);
    this.end(-1, this.south);
  }
  point(lat: number, out: Vector3) {
    const c = Math.cos(lat),
      r = this.shell * c * c;
    return out
      .copy(this.radial)
      .multiplyScalar(c)
      .addScaledVector(this.axis, Math.sin(lat))
      .multiplyScalar(r > 1 ? 1 + 0.41 * Math.log(r) : r);
  }
  private end(sign: number, out: Vector3) {
    let lo = Math.acos(Math.sqrt(1 / this.shell)),
      hi = Math.acos(Math.sqrt(flattening / this.shell));
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      this.point(sign * mid, out);
      out.y /= flattening;
      if (out.lengthSq() > 1) lo = mid;
      else hi = mid;
    }
    out.normalize();
  }
}
