import { layer, useEnvironmentSound } from './environmentSound';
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
export function findBank(x: number, z: number) {
  const dry = titanFloor(x, z, true) > 0;
  let distance = 32,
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
  return { x: x + distance * east, z: z + distance * south, distance, east, south };
}

function titanMix(ctx: AudioContext, bus: GainNode) {
  const air = layer(ctx, bus, 160, 5.73);
  const gust = layer(ctx, bus, 480, 7.17);
  const water = layer(ctx, bus, 1200, 4.87);
  let bank: ReturnType<typeof findBank> | undefined;
  let lastX = Infinity,
    lastZ = Infinity;
  return (
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    mare: boolean,
    seconds: number,
  ) => {
    const t = ctx.currentTime;
    if (mare && (!bank || Math.hypot(x - lastX, z - lastZ) > 1)) {
      bank = findBank(x, z);
      lastX = x;
      lastZ = z;
    }
    const breath =
      0.52 + 0.21 * Math.sin(0.71 * t + 1.4 * Math.sin(0.23 * t)) + 0.17 * Math.sin(1.17 * t + 0.03 * x);
    const wind = 0.76 * rightX + 0.42 * rightZ;
    air(0.17 + 0.12 * breath, -0.25 * wind, 115 + 100 * breath);
    gust(0.064 * breath, wind, 330 + 390 * breath);
    if (mare && bank) {
      const side = bank.east * rightX + bank.south * rightZ;
      const distance = Math.hypot(bank.distance, y);
      const proximity = Math.max(0, 1 - distance / 32) / (1 + distance / 9);
      const breaking = wash(bank.x, bank.z, seconds) * proximity;
      const ripple = (wash(x, z, seconds) * 0.24) / (1 + Math.abs(y) / 4);
      water(0.48 * (breaking + ripple), 0.91 * side, 680 + 1450 * breaking);
    } else water(0, 0, 680);
  };
}

export function useTitanSound(visible: boolean, talking: boolean, paused: boolean) {
  const sound = useEnvironmentSound(
    visible ? 'Titan' : undefined,
    talking,
    paused,
    titanMix,
    'Titan wind and shoreline sounds are an artistic interpretation. The waves follow the illustrated sea.',
  );
  return {
    ...sound,
    update(
      x: number,
      y: number,
      z: number,
      rightX: number,
      rightZ: number,
      mare: boolean,
      seconds: number,
      hidden = false,
    ) {
      sound.render(hidden, x, y, z, rightX, rightZ, mare, seconds);
    },
  };
}
