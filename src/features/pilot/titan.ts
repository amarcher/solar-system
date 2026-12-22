import { photographic, shore } from './kraken';
import { MathUtils } from 'three';
import type { Aim } from './model';

// Metres in a local, illustrative wind field. Keep the CPU sampler and
// vertex shader in sync so the skids follow the visible dunes.
export function duneHeight(x: number, z: number) {
  // Long serpentine crests with a broad upwind apron and shorter slip face.
  // Round the peak over a few metres to avoid a hard normal seam.
  const along = 0.011 * x - 0.026 * z;
  const a =
    0.029 * x +
    0.015 * z +
    2.74 +
    0.46 * Math.sin(along) +
    0.14 * Math.sin(2.47 * along + 0.011 * x) +
    0.05 * Math.sin(5.3 * along + 0.043 * x);
  const flank = Math.sqrt(0.5049 - 0.5 * Math.cos(a)) - 0.07;
  const ridge = Math.max(0, 1 - flank * (1.18 + 0.35 * Math.sin(a)));
  const amplitude = 16 + 3.9 * Math.sin(0.015 * z + 0.013 * x) + 1.8 * Math.sin(along * 1.83);
  const base =
    1.28 * Math.sin(0.037 * z - 0.013 * x) +
    0.32 * Math.sin(0.124 * x + 0.031 * z) +
    0.18 * Math.cos(0.16 * z) +
    0.085 * Math.sin(0.33 * x - 0.21 * z);
  const swell = 0.5 + 0.5 * Math.cos(0.034 * z - 0.012 * x - 0.39 + 0.4 * Math.sin(0.03 * x + 0.015 * z));
  // A second family of lower crests branches away from the long dunes.
  // Let a spur thin out as the two crests meet. Keep the skid bed and
  // its surrounding rotor wash on their original slope.
  const bend = Math.sin(1.56 * along + 0.43 * a);
  const phase = 3.62 * a + 1.75 * bend + 0.46 * Math.sin(4.2 * along - a);
  const apron = 0.5 + 0.5 * Math.cos(phase);
  const spread = (1 - ridge) * (1.6 + 1.22 * Math.sin(0.87 * a - along));
  const spur = spread * apron ** 3 * MathUtils.smoothstep(x * x + z * z, 144, 1024);
  return base + amplitude * ridge ** 1.42 + 2.9 * swell * swell + spur;
}
// One parked rotorcraft, in metres from the illustrated touchdown.
// The skirt gives a low pass time to rise above the booms and antenna.
export const lander = { x: -0.15, z: -6.5, yaw: -0.36 };
export function nearLander(x: number, z: number) {
  return Math.hypot(x - lander.x, z - lander.z) < 3.25;
}
export function flightFloor(x: number, z: number) {
  const terrain = duneHeight(x, z);
  const distance = Math.hypot(x - lander.x, z - lander.z);
  return terrain + 1.95 * (1 - MathUtils.smootherstep(distance, 2.8, 6.35));
}
export type Descent = {
  elapsed: number;
  duration: number;
  startHeight: number;
  approach: boolean;
};

// A short authored approach into the interdune plain, followed by a vertical
// flare. Later landings are directly below the visitor's chosen position.
export function descend(aim: Aim, dt: number) {
  const f = aim.cruise!;
  const path = aim.descent!;
  const before = path.elapsed / path.duration;
  path.elapsed = Math.min(path.duration, path.elapsed + dt);
  const t = path.elapsed / path.duration;
  if (path.approach) {
    const remaining = (1 - t) ** 2.6;
    f.east = -14 * remaining;
    f.south = 60 * remaining;
    // Add the change to the visitor's pitch, so looking around never snaps back.
    const pitch = (u: number) => 0.34 * MathUtils.smootherstep(u, 0.04, 0.95);
    aim.pitch += pitch(t) - pitch(before);
  }
  const target = duneHeight(f.east, f.south) + 1.65;
  const progress = path.approach ? 1 - (1 - t) ** 2.1 : MathUtils.smootherstep(t, 0, 1);
  const floor = path.approach ? duneHeight(0, 0) + 1.65 : target;
  f.height = Math.max(target, MathUtils.lerp(path.startHeight, floor, progress));
  if (t === 1) {
    f.height = target;
    f.clearance = 9;
    f.tilt = 0;
    f.climb = 0;
    f.speed = 0;
    aim.grounded = true;
    aim.descent = undefined;
  }
}

// Probe both shoulders of a two-metre flight corridor. Use this for
// anticipation only. A turn must never teleport the eye up a side wall.
export function coastalCorridor(x: number, z: number, dx: number, dz: number) {
  return Math.max(
    titanFloor(x, z, true),
    titanFloor(x - dz, z + dx, true),
    titanFloor(x + dz, z - dx, true),
  );
}

export function titanFlight(aim: Aim, dt: number) {
  const flight = aim.cruise!;
  const speed = flight.speed * flight.throttle * (6 + Math.sqrt(flight.clearance) * 4);
  const course = aim.course ?? aim.yaw;
  const dx = -Math.sin(course),
    dz = -Math.cos(course);
  const { east, south, clearance } = flight;
  const sample = (distance: number, anticipate = true) => {
    const x = east + dx * distance,
      z = south + dz * distance;
    if (!aim.mare) return flightFloor(x, z);
    return anticipate ? coastalCorridor(x, z, dx, dz) : titanFloor(x, z, true);
  };
  // Follow a smooth upper envelope of the terrain ahead. Rising cliffs must
  // influence the flight early even if the pilot is still over open water.
  const horizon = Math.min(115, Math.max(10, speed * 4.6));
  // Keep a low skim over water, but allow another metre for projecting
  // rocks and peripheral vision on land. Blend this into the lookahead
  // target, never the hard height limit, so crossing a shore cannot snap.
  const headroom = aim.mare ? Math.max(0, 2.65 - clearance) : 0;
  const target = (floor: number) =>
    floor + clearance + headroom * MathUtils.smoothstep(floor, 0, 0.6);
  let goal = target(sample(0));
  let advance = speed * dt;
  // The rolling dunes can be followed at cruise speed. Reserve the longer
  // braking margin for the sheer banks at Kraken Mare.
  const braking = speed * 0.7 + 3;
  for (let d = 0.5; d <= horizon; d += 0.5) {
    const lead = Math.max(0, d - 3) / Math.max(speed, 3);
    const floor = sample(d);
    goal = Math.max(goal, target(floor) - 1.34 * lead * lead);
    // After an abrupt turn, ease off horizontal motion until there is
    // room to climb. Keep room for waves, stones and the camera near plane.
    // For dunes, account for the climb we can make before the crest.
    const availableClimb = aim.mare ? 0 : 4 * lead;
    if (floor > flight.height + availableClimb - 1.45 && d < braking) {
      advance = Math.min(advance, Math.max(0, d - 3) * dt * 1.7);
    }
  }
  const desired = MathUtils.clamp((goal - flight.height) * 2.2, -4, 5.5);
  flight.climb = MathUtils.damp(flight.climb, desired, 5, dt);
  flight.height = Math.max(flight.height + flight.climb * dt, sample(advance, false) + 1.45);
  flight.east = east + dx * advance;
  flight.south = south + dz * advance;
}

// Separate northern coastal landscape. Zero marks mean sea level, in metres.
export function coastHeight(x: number, z: number) {
  const inlet = 0.035 * x + 0.009 * z + 0.45 * Math.sin(0.043 * z) - 0.46;
  return (
    6.2 * Math.sin(inlet) +
    2.7 * Math.cos(0.035 * z - 0.014 * x) +
    1.4 * Math.sin(0.069 * x + 0.023 * z) +
    0.6 * Math.sin(0.18 * x - 0.07 * z) +
    0.27 * Math.sin(0.27 * x + 0.16 * z) +
    0.075 * Math.cos(0.62 * z - 0.23 * x) -
    1.3
  );
}
export function titanFloor(x: number, z: number, mare = false) {
  return mare ? Math.max(0, photographic ? shore(x, z) : coastHeight(x, z)) : duneHeight(x, z);
}

// Illustrated swell, in metres. Each component follows deep-water gravity
// dispersion on Titan. Wavelengths and amplitudes are artistic choices.
export const swells = [
  [0.42, 0.91, 13.4, 0.116, 0.2],
  [-0.16, 0.99, 7.8, 0.079, 1.3],
  [0.77, 0.63, 4.3, 0.052, 2.6],
  [-0.53, 0.84, 2.7, 0.034, 4.1],
  [0.31, 0.95, 1.4, 0.021, 1.9],
  [0.89, 0.44, 0.82, 0.011, 3.7],
  [-0.37, 0.93, 0.46, 0.007, 5.1],
].map(([x, z, length, amplitude, phase]) => {
  const k = (2 * Math.PI) / length;
  return {
    x: (x * k) / Math.hypot(x, z),
    z: (z * k) / Math.hypot(x, z),
    amplitude,
    phase,
    omega: Math.sqrt(1.35 * k),
  };
});
