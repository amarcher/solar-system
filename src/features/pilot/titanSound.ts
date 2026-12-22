import { Quaternion, Vector3 } from 'three';
import { rotorMix } from '../dragonfly/rotorSound';
import type { RotorMotion } from '../dragonfly/rotors';
import { layer, noise, useEnvironmentSound } from './environmentSound';
import { swells, titanFloor } from './titan';

// An artist's interpretation. The three long components also drive wash()
// in TitanLandscape. A crest and a softer retreat excite the gravel bank.
export function wash(x: number, z: number, seconds: number) {
  let height = 0,
    rise = 0;
  for (let i = 0; i < 3; i++) {
    const w = swells[i];
    const phase = x * w.x + z * w.z - seconds * w.omega + w.phase;
    height += w.amplitude * Math.sin(phase);
    rise -= w.amplitude * w.omega * Math.cos(phase);
  }
  return 0.09 + Math.max(0, height + 0.11) * (1.3 + 6 * Math.max(0, rise)) + Math.max(0, -rise) * 0.55;
}

// Seek the waterline from either side. The sound stays on the bank as
// the visitor turns. Only repeat the search after moving through terrain.
export function findBank(x: number, z: number, range = 32) {
  const dry = titanFloor(x, z, true) > 0;
  let distance = range,
    east = 0,
    south = 0;
  for (let i = 0; i < 24; i++) {
    const dx = Math.cos((i * Math.PI) / 12),
      dz = Math.sin((i * Math.PI) / 12);
    for (let d = 0.5; d < distance; d += d < 6 ? 0.5 : 1.5) {
      if (titanFloor(x + dx * d, z + dz * d, true) > 0 === dry) continue;
      distance = d;
      east = dx;
      south = dz;
      break;
    }
  }
  // Narrow the last step, staying on the opposite side of the boundary.
  if (distance < range) {
    let low = distance - (distance > 6 ? 1.5 : 0.5);
    for (let i = 0; i < 5; i++) {
      const d = (low + distance) / 2;
      if (titanFloor(x + east * d, z + south * d, true) > 0 === dry) low = d;
      else distance = d;
    }
  }
  return { x: x + distance * east, z: z + distance * south, distance, east, south, dry };
}

// Place three patches on the waterline rather than panning all the surf
// toward one point. Trace both ways along the local tangent, then correct
// each guess against the actual coast. Ignore duplicate hits on small rocks.
export function surfPatches(x: number, z: number) {
  const bank = findBank(x, z);
  if (bank.distance >= 32) return [];
  const patches = [bank];
  // The slope points inland from both sides. Sampling over several metres
  // keeps a small rock from reversing the order of the flanking voices.
  const h = (dx: number, dz: number) => titanFloor(bank.x + dx, bank.z + dz, true);
  const east = h(3, 0) - h(-3, 0),
    south = h(0, 3) - h(0, -3);
  const slope = Math.hypot(east, south);
  if (slope < 0.01) return patches;
  for (const side of [-6, 6]) {
    const edge = findBank(bank.x - (side * south) / slope, bank.z + (side * east) / slope, 5);
    if (edge.distance < 5 && patches.every((p) => Math.hypot(p.x - edge.x, p.z - edge.z) > 3)) patches.push(edge);
  }
  return patches;
}

function shoreline(ctx: AudioContext, bus: GainNode) {
  const voices = [4.87, 5.31, 6.13].map((duration) => {
    const { gain, filter } = noise(ctx, 1200, duration);
    const pan = ctx.createPanner();
    pan.panningModel = 'HRTF';
    // The distance envelope below already accounts for altitude and range.
    pan.rolloffFactor = 0;
    gain.connect(pan).connect(bus);
    return { gain: gain.gain, frequency: filter.frequency, pan };
  });
  const offset = new Vector3();
  const inverse = new Quaternion();
  let patches: ReturnType<typeof surfPatches> = [];
  let lastX = Infinity,
    lastZ = Infinity;
  return (x: number, y: number, z: number, orientation: Quaternion, seconds: number, mare: boolean) => {
    if (mare && Math.hypot(x - lastX, z - lastZ) > 1) {
      patches = surfPatches(x, z);
      lastX = x;
      lastZ = z;
    }
    const now = ctx.currentTime;
    inverse.copy(orientation).invert();
    voices.forEach(({ gain, frequency, pan }, i) => {
      const patch = patches[i];
      if (!mare || !patch) {
        gain.setTargetAtTime(0, now, 0.09);
        return;
      }
      // Keep the audio listener at the origin, as for the Dragonfly hubs.
      offset.set(patch.x - x, -y, patch.z - z).applyQuaternion(inverse);
      const d = offset.length();
      const proximity = Math.max(0, 1 - d / 32) / (1 + d / 9);
      const breaking = wash(patch.x, patch.z, seconds) * proximity;
      const level = (0.54 * breaking) / Math.sqrt(patches.length);
      gain.setTargetAtTime(level, now, 0.09);
      frequency.setTargetAtTime(680 + 1450 * breaking, now, 0.12);
      pan.positionX.setTargetAtTime(offset.x, now, 0.035);
      pan.positionY.setTargetAtTime(offset.y, now, 0.035);
      pan.positionZ.setTargetAtTime(offset.z, now, 0.035);
    });
  };
}

// Two independent beds of short, irregular impacts. Keep the soft hiss
// between drops. The rain follows the same envelope as the sea shader.
function patter(ctx: AudioContext, bus: GainNode, side: number) {
  const source = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, side < 0 ? 198571 : 221093, 24000);
  const samples = buffer.getChannelData(0);
  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    if (Math.random() < 0.0037) energy = 0.21 + 0.65 * Math.random() ** 3;
    samples[i] = (0.094 + energy) * (2 * Math.random() - 1);
    energy *= 0.991;
  }
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1650 + side * 170;
  filter.Q.value = 0.63;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const pan = ctx.createStereoPanner();
  pan.pan.value = side;
  source.connect(filter).connect(gain).connect(pan).connect(bus);
  source.start();
  return (v: number) => gain.gain.setTargetAtTime(v, ctx.currentTime, 0.075);
}

function titanMix(ctx: AudioContext, bus: GainNode) {
  let rotor: ReturnType<typeof rotorMix> | undefined;
  const air = layer(ctx, bus, 160, 5.73);
  const gust = layer(ctx, bus, 480, 7.17);
  const ripple = layer(ctx, bus, 850, 3.83);
  const right = new Vector3();
  let surf: ReturnType<typeof shoreline> | undefined;
  let showers: ReturnType<typeof patter>[] | undefined;
  return (
    x: number,
    y: number,
    z: number,
    orientation: Quaternion,
    mare: boolean,
    seconds: number,
    rain: number,
    motion?: RotorMotion,
  ) => {
    if (motion?.speed && !rotor) rotor = rotorMix(ctx, bus);
    rotor?.(mare ? undefined : motion);
    const t = ctx.currentTime;
    if (mare && !surf) surf = shoreline(ctx, bus);
    surf?.(x, y, z, orientation, seconds, mare);
    right.set(1, 0, 0).applyQuaternion(orientation);
    const breath =
      0.52 + 0.21 * Math.sin(0.71 * t + 1.4 * Math.sin(0.23 * t)) + 0.17 * Math.sin(1.17 * t + 0.03 * x);
    const wind = 0.76 * right.x + 0.42 * right.z;
    air(0.17 + 0.12 * breath, -0.25 * wind, 115 + 100 * breath);
    gust(0.064 * breath, wind, 330 + 390 * breath);
    if (rain > 0 && !showers) showers = [patter(ctx, bus, -0.73), patter(ctx, bus, 0.73)];
    if (showers) for (const channel of showers) channel(mare ? rain * (0.19 + 0.048 * breath) : 0);
    // Only hear water directly below when over the sea.
    const near = mare && titanFloor(x, z, true) === 0 ? wash(x, z, seconds) / (1 + Math.abs(y) / 4) : 0;
    ripple(0.115 * near, 0, 850 + 500 * near);
  };
}

export function useTitanSound(visible: boolean, talking: boolean, paused: boolean) {
  const sound = useEnvironmentSound(
    visible ? 'Titan' : undefined,
    talking,
    paused,
    titanMix,
    'Titan wind, rain, rotors and shoreline sounds are an artistic interpretation. The surf follows the illustrated waves at up to three spots on the shore. Turn your head or rotate the view to hear where they break.',
  );
  return {
    ...sound,
    update(
      x: number,
      y: number,
      z: number,
      orientation: Quaternion,
      mare: boolean,
      seconds: number,
      hidden = false,
      rain = 0,
      motion?: RotorMotion,
    ) {
      sound.render(hidden, x, y, z, orientation, mare, seconds, rain, motion);
    },
  };
}
