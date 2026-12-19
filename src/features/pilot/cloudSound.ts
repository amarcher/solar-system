import { MathUtils, Vector3, type Matrix3 } from 'three';
import { weather, type CloudWorld } from './cloudWorld';
import { layer, noise, useEnvironmentSound } from './environmentSound';

// Artistic timbres. No measured wind speed or pressure is implied.
const profiles = {
  jupiter: { rumble: 105, edge: 610, rate: 0.59, air: 0.25 },
  saturn: { rumble: 158, edge: 420, rate: 0.37, air: 0.2 },
  uranus: { rumble: 124, edge: 325, rate: 0.24, air: 0.16 },
  neptune: { rumble: 185, edge: 945, rate: 0.92, air: 0.23 },
};

// Match the wrapped trilinear sampler in jovianClouds. Use the broad
// convective column before the finer curls and lighting are applied.
export function plumeStrength(data: Uint8Array, x: number, y: number, z: number) {
  const u = (x * 64) / 12 - 0.5,
    v = (y * 64) / 12 - 0.5,
    w = (z * 64) / 12 - 0.5;
  const a = Math.floor(u),
    b = Math.floor(v),
    c = Math.floor(w);
  let field = 0;
  for (let i = 0; i < 8; i++) {
    const dx = i & 1,
      dy = (i >> 1) & 1,
      dz = i >> 2;
    const index = 4 * (((a + dx) & 63) + 64 * ((b + dy) & 63) + 4096 * ((c + dz) & 63));
    const weight = (dx ? u - a : 1 - u + a) * (dy ? v - b : 1 - v + b) * (dz ? w - c : 1 - w + c);
    field += (weight * (data[index] * 0.65 + data[index + 3] * 0.35)) / 255;
  }
  return MathUtils.smoothstep(field, 0.54, 0.83);
}

export function windAt(world: CloudWorld, eye: Vector3, seconds: number, data: Uint8Array, source: Vector3) {
  const radius = eye.length();
  const x = eye.x / radius,
    y = eye.y / radius,
    z = eye.z / radius;
  const angle = seconds * 0.00077;
  const tower =
    world === 'jupiter'
      ? plumeStrength(
          data,
          100 * (x * Math.cos(angle) - z * Math.sin(angle)),
          180 * y,
          100 * (z * Math.cos(angle) + x * Math.sin(angle)),
        )
      : 0;
  const near = 1 - MathUtils.smoothstep(radius, 1.011, 1.033);
  // The shader rotates the lookup coordinates, so this tangent points
  // upwind. Pull the source down toward the active layer during a climb.
  const sign = Math.sign(weather[world].shear);
  source
    .set(-sign * z, 0, sign * x)
    .addScaledVector(eye, -0.48 + 0.4 * near + 0.46 * tower * near)
    .normalize();
  const t = seconds * profiles[world].rate;
  const gust =
    0.5 + 0.26 * Math.sin(t + 1.4 * Math.sin(0.41 * t + 8 * y)) + 0.17 * Math.sin(2.37 * t + 7 * x);
  return { near, gust, tower };
}

function cloudMix(ctx: AudioContext, bus: GainNode) {
  const low = layer(ctx, bus, 130, 8.17),
    broad = layer(ctx, bus, 270, 6.73);
  const { filter, gain } = noise(ctx, 700, 9.37);
  const jet = ctx.createPanner();
  jet.panningModel = 'HRTF';
  jet.rolloffFactor = 0;
  gain.connect(jet).connect(bus);
  const source = new Vector3();
  return (
    world: CloudWorld,
    eye: Vector3,
    seconds: number,
    field: Uint8Array,
    listenerToPlanet: Matrix3,
    moving: boolean,
  ) => {
    const { near, gust, tower } = windAt(world, eye, seconds, field, source);
    // Listener axes are the columns of this rotation. Use its transpose
    // so the default audio listener can stay fixed at the origin.
    const m = listenerToPlanet.elements,
      { x, y, z } = source;
    const side = x * m[0] + y * m[1] + z * m[2];
    const { rumble, edge, air } = profiles[world];
    const turbulence = near * (0.48 * gust + 0.52 * tower);
    const draft = (moving ? 0.29 : 0) + 0.52 * turbulence + 0.18 * gust;
    low(air * (0.44 + 0.44 * near + 0.5 * turbulence), -0.18 * side, rumble * (0.8 + 0.62 * turbulence));
    broad(0.035 + 0.07 * draft, 0.27 * side, 230 + 240 * draft);
    const now = ctx.currentTime;
    jet.positionX.setTargetAtTime(side, now, 0.035);
    jet.positionY.setTargetAtTime(x * m[3] + y * m[4] + z * m[5], now, 0.035);
    jet.positionZ.setTargetAtTime(x * m[6] + y * m[7] + z * m[8], now, 0.035);
    gain.gain.setTargetAtTime(0.016 + 0.126 * draft, now, 0.16);
    filter.frequency.setTargetAtTime(edge * (0.68 + 0.89 * draft), now, 0.19);
  };
}

export function useCloudSound(world: CloudWorld | undefined, talking: boolean, paused: boolean) {
  const name = world && world[0].toUpperCase() + world.slice(1);
  return useEnvironmentSound(
    name,
    talking,
    paused,
    cloudMix,
    'The wind is an artistic interpretation made from filtered noise. It responds to altitude, travel and where you look.' +
      (world === 'jupiter' ? ' The deeper gusts also follow the illustrated cloud towers.' : ''),
  );
}
export type CloudSound = ReturnType<typeof useCloudSound>;
