import { Vector3 } from 'three';
import { getMoonById } from '../../data/moons';

export function ioPlainsSite() {
  return new Vector3(-0.194662, 0.364677, 0.910559).normalize();
}

// An invented vent on the plains. Keep its bearing fixed in body space,
// including when the observer flies away or returns from the tides view.
export function ioVent() {
  const up = ioPlainsSite();
  const toward = new Vector3(-1, 0, 0).projectOnPlane(up).normalize().applyAxisAngle(up, 0.745);
  return up.multiplyScalar(Math.cos(0.099)).addScaledVector(toward, Math.sin(0.099));
}

const io = getMoonById('io')!;
const meters = io.diameter * 500;
// Galileo saw a ~45 mile plume at Prometheus. Use that height as a
// reference for ballistic grains under constant local gravity.
const height = 72000;
const speed = Math.sqrt(2 * height * io.gravity);
export const eruption = {
  apex: height / meters,
  flight: (2 * speed) / io.gravity,
  spread: 114 / speed,
};
