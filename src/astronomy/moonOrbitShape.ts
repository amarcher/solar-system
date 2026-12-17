import { MathUtils, Quaternion, Vector3 } from 'three';
import { getPlanetById } from '../data/planets';
import catalog from '../data/moonElements.json';
import type { Moon } from '../types/celestialBody';
import { solveElliptic } from './keplerOrbit';

const rad = Math.PI / 180,
  turn = 2 * Math.PI;
export const MOON_LOG_SPREAD = 0.6;
export const UNMEASURED_SPIN_HOURS = 10;
export const MOON_PATH_SEGMENTS = 192;

function referenceElements(moon: Moon) {
  const orbit = catalog.moons[moon.id as keyof typeof catalog.moons];
  if (!orbit) throw Error('No orbital elements for ' + moon.id);
  return orbit;
}
export interface MoonOrbitShape {
  frame: Quaternion;
  eccentricity: number;
  periapsis: number;
  mean: number;
  logScale: number;
}
const x = new Vector3(1, 0, 0),
  y = new Vector3(0, 1, 0),
  z = new Vector3(0, 0, 1);
const tilt = new Quaternion();

// Ecliptic (X,Y,Z) maps to Three (X,Z,-Y). The directed pole includes
// retrograde motion. Never reverse the anomaly a second time.
function setPlane(frame: Quaternion, node: number, inclination: number) {
  frame.setFromAxisAngle(y, node).multiply(tilt.setFromAxisAngle(x, inclination));
}

export function referencePole(id: string) {
  return new Vector3().fromArray(catalog.poles[id as keyof typeof catalog.poles]).normalize();
}

export function moonOrbitShape(moon: Moon, mode: 'artistic' | 'orrery' = 'artistic'): MoonOrbitShape {
  const planet = getPlanetById(moon.parentPlanetId)!;
  const elements = referenceElements(moon);
  const frame = new Quaternion();
  setPlane(frame, elements.node * rad, elements.i * rad);
  if (mode === 'artistic') {
    // Rotate the whole orbital system from IAU space into Explore's
    // illustrative tilt. Uranus's IAU north is opposite its spin pole.
    const pole = referencePole(planet.id);
    if (planet.id === 'uranus') pole.negate();
    const display = y.clone().applyAxisAngle(z, planet.axialTilt * rad);
    frame.premultiply(new Quaternion().setFromUnitVectors(pole, display));
  }
  return {
    frame,
    eccentricity: elements.e,
    periapsis: elements.peri * rad,
    mean: elements.mean * rad,
    logScale: planet.visualRadius * MOON_LOG_SPREAD,
  };
}

export function trueAnomaly(E: number, e: number) {
  return Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e);
}

// Both the line and body live in the same non-spinning orbital frame.
// The log mapping preserves peri/apo ordering under visual compression.
function place(shape: MoonOrbitShape, radius: number, E: number, out: Vector3) {
  const e = shape.eccentricity;
  const distance = radius + shape.logScale * Math.log2(1 - e * Math.cos(E));
  const angle = shape.periapsis + trueAnomaly(E, e);
  return out.set(distance * Math.cos(angle), 0, -distance * Math.sin(angle));
}
export function moonOrbitPoint(shape: MoonOrbitShape, radius: number, mean: number, out: Vector3) {
  return place(shape, radius, solveElliptic(mean, shape.eccentricity), out);
}
export function moonOrbitPath(
  shape: MoonOrbitShape,
  radius: number,
  points = new Float32Array(MOON_PATH_SEGMENTS * 3),
) {
  const p = new Vector3();
  for (let i = 0; i < MOON_PATH_SEGMENTS; i++)
    place(shape, radius, (i * turn) / MOON_PATH_SEGMENTS, p).toArray(points, i * 3);
  return points;
}

export function moonOrbitReach(moon: Moon) {
  const e = referenceElements(moon).e;
  return getPlanetById(moon.parentPlanetId)!.visualRadius * MOON_LOG_SPREAD * Math.log2(1 + e);
}
export function moonSpinHours(moon: Moon): number {
  return moon.rotationPeriod ?? (moon.rotationUnknown ? UNMEASURED_SPIN_HOURS : moon.orbitalPeriod * 24);
}

const pending = new Map<string, Promise<DataView>>();
export function loadElements(id: string) {
  let request = pending.get(id);
  if (!request) {
    request = fetch('/data/moon-orbits/' + id + '.bin')
      .then(async (response) => {
        const bytes = await response.arrayBuffer();
        if (!response.ok || bytes.byteLength !== 10 * (1 + (catalog.last - catalog.first) / catalog.step))
          throw Error('Missing satellite elements for ' + id);
        return new DataView(bytes);
      })
      .catch((error) => {
        pending.delete(id);
        throw error;
      });
    pending.set(id, request);
  }
  return request;
}

// Interpolate slow elements, restoring whole revolutions from each moon's
// sidereal period. Outside the sampled interval propagate the nearest orbit.
export function sampleElements(shape: MoonOrbitShape, moon: Moon, jd: number, data?: DataView) {
  const period = moon.orbitalPeriod;
  if (!data) {
    shape.mean = referenceElements(moon).mean * rad + (turn * (jd - catalog.epoch)) / period;
    return;
  }
  const date = MathUtils.clamp(jd, catalog.first, catalog.last);
  const sample = (date - catalog.first) / catalog.step;
  const a = Math.min(Math.floor(sample), data.byteLength / 10 - 2);
  const t = sample - a;
  const start = a * 10,
    end = start + 10;
  const lerp = (v: number, w: number) => v + (w - v) * t;
  const phase = (offset: number, cycles: number) => {
    const u = data.getUint16(start + offset, true) / 65536;
    const v = data.getUint16(end + offset, true) / 65536;
    return turn * lerp(u, v + Math.round(cycles + u - v));
  };
  setPlane(
    shape.frame,
    phase(2, 0),
    (Math.PI * lerp(data.getUint16(start, true), data.getUint16(end, true))) / 65535,
  );
  const k = lerp(data.getInt16(start + 4, true), data.getInt16(end + 4, true)) / 32767;
  const h = lerp(data.getInt16(start + 6, true), data.getInt16(end + 6, true)) / 32767;
  shape.eccentricity = Math.hypot(k, h);
  shape.periapsis = Math.atan2(h, k);
  shape.mean = phase(8, catalog.step / period) - shape.periapsis + (turn * (jd - date)) / period;
}
