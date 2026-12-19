import { saturnBands } from '../../data/ringBands';

// Co-rotating Hill frame. x along the orbit, z radially outward, distance
// in km, time in radians of Pan's orbit. Circular orbit at the midpoint
// of the PDS gap. JPL SAT415 nominal GM, SAT415 mean period.
// https://ssd.jpl.nasa.gov/sats/phys_par/ and https://ssd.jpl.nasa.gov/sats/elem/
const [inner, outer] = saturnBands['Encke Gap'];
export const halfGap = (outer - inner) / 2;
export const rate = (2 * Math.PI) / (0.575051 * 86400);
const mu = 0.00028 / (rate * rate);
export const duration = 48;
export const steps = 600;
type State = { x: number; z: number; u: number; v: number };

function slope({ x, z, u, v }: State, gravity: boolean) {
  const pull = gravity ? mu / (x * x + z * z) ** 1.5 : 0;
  return { x: u, z: v, u: -2 * v - x * pull, v: 2 * u + 3 * z - z * pull };
}

function plus(p: State, k: State, t: number) {
  return { x: p.x + k.x * t, z: p.z + k.z * t, u: p.u + k.u * t, v: p.v + k.v * t };
}

// Integrate once in the steady flow. Opposite lanes are related by
// central inversion. No collisions, self gravity or gap formation.
export function streamline(offset: number, gravity = true) {
  const dt = duration / steps;
  let p = { x: 0.75 * offset * duration, z: offset, u: -1.5 * offset, v: 0 };
  const path = [p];
  for (let i = 0; i < steps; i++) {
    const a = slope(p, gravity);
    const b = slope(plus(p, a, dt / 2), gravity);
    const c = slope(plus(p, b, dt / 2), gravity);
    const d = slope(plus(p, c, dt), gravity);
    p = plus(plus(plus(plus(p, a, dt / 6), b, dt / 3), c, dt / 3), d, dt / 6);
    path.push(p);
  }
  return path;
}

export const panBrief =
  'You’re moving with Pan in Saturn’s Encke Gap. The amber inner ice overtakes Pan. Pan overtakes the blue outer ice. Each pass gives the ice a gravitational tug. Watch for ripples ahead of Pan on the inner edge and behind it on the outer edge. Both views start with the gap open and Saturn’s gravity on. This illustration enlarges Pan and the ripples, compresses the length of the rings and speeds up time. Ice particles pass freely through one another.';
export function showPan(message: string) {
  return /^(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:we|you) )?(?:show(?: me| us)?|see|visit|go to|take me to|explore) (?:the )?(?:pan(?:['’]s (?:gravity|wake|wakes|waves))?|(?:moon )?pan in (?:the )?encke gap|ring wakes|wakes of pan)[.!?]?$/i.test(
    message.trim(),
  );
}
