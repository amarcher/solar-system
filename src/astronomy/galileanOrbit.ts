import type { JupiterMoonsInfo } from 'astronomy-engine';
import { Vector3 } from 'three';
import { loadedEngine } from './AstronomyService';
import type { MoonOrbitShape } from './moonOrbitShape';
import type { SatelliteId } from './telescope';

const up = new Vector3(0, 1, 0);
let last: { time: number; states: JupiterMoonsInfo } | undefined;

// A single engine evaluation returns all four moons. The Orrery shows
// geometric positions at its clock time, without Earth's light-time delay.
export function galileanStates(time:number) {
  if (last?.time !== time) last = { time, states: loadedEngine().JupiterMoons(new Date(time)) };
  return last.states;
}

export function sampleGalileanOrbit(shape: MoonOrbitShape, id: SatelliteId, time: number) {
  const A = loadedEngine();
  const s = A.RotateState(A.Rotation_EQJ_ECL(), galileanStates(time)[id]);
  const position = new Vector3(s.x, s.z, -s.y);
  const velocity = new Vector3(s.vx, s.vz, -s.vy);
  const momentum = new Vector3().crossVectors(position, velocity);
  const h = momentum.length();
  const distance = position.length();
  const mu = A.MassProduct(A.Body.Jupiter);

  // Fit the instantaneous two-body ellipse for the orbit guide. The
  // radial and transverse velocities give e sin(nu) and e cos(nu).
  const sin = (position.dot(velocity) * h) / (distance * mu);
  const cos = (h * h) / (distance * mu) - 1;
  const e = Math.hypot(sin, cos);
  const anomaly = Math.atan2(sin, cos);
  const eccentric = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(anomaly), e + Math.cos(anomaly));

  // Choose a stable local basis even when the ascending node crosses 0.
  shape.frame.setFromUnitVectors(up, momentum.normalize());
  position.applyQuaternion(shape.frame.clone().invert());
  shape.eccentricity = e;
  shape.periapsis = Math.atan2(-position.z, position.x) - anomaly;
  shape.mean = eccentric - e * Math.sin(eccentric);
}
