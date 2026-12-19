import type { ResonantMoon } from './resonance';

// GM (km³/s²), Jupiter alone (NAIF body 599), and JPL JUP365 moons.
// https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc
// https://ssd.jpl.nasa.gov/sats/phys_par/
export const gm = { jupiter: 126686531.9003704, io: 5959.91547, europa: 3202.7121, ganymede: 9887.83275 };

// a = GM_other / separation². At the same instant the distance cancels.
// Normalize to the larger of the two accelerations, never to mesh size.
export function accelerationShare(body: ResonantMoon, other: ResonantMoon) {
  return gm[other] / Math.max(gm[body], gm[other]);
}
