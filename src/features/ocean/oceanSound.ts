import { useEffect } from 'react';
import { Vector3 } from 'three';
import { layer, noise, useEnvironmentSound } from '../pilot/environmentSound';
import type { Dive } from './dive';

export function bearing(source: Vector3, listener: Vector3, right: Vector3) {
  const distance = source.distanceTo(listener);
  return (source.dot(right) - listener.dot(right)) / Math.max(1, distance);
}

// A diffuse bed, a resonant shifting seam in the ice and (only at the
// illustrated Enceladus chimneys) a current anchored to the nearest mouth.
function mix(ctx: AudioContext, bus: GainNode) {
  const left = layer(ctx, bus, 106, 5.7);
  const right = layer(ctx, bus, 132, 7.3);
  const flow = layer(ctx, bus, 440, 4.7);
  const seam = new Vector3(-5, 4, -4);
  const ice = noise(ctx, 360, 6.1);
  ice.filter.Q.value = 24;
  const pan = ctx.createStereoPanner();
  ice.gain.connect(pan).connect(bus);
  return (depth: number, ear: Vector3, side: Vector3, mouths: readonly Vector3[]) => {
    const t = ctx.currentTime;
    const swell = Math.sin(t * 0.74 + 0.7 * Math.cos(t * 0.49));
    left(0.46 + 0.08 * swell, -0.72, 132 - depth * 54 + 15 * Math.sin(t * 0.53));
    right(0.45 - 0.06 * swell, 0.72, 148 - depth * 52 - 16 * Math.sin(t * 0.69));
    const strain = Math.pow(0.5 + 0.5 * Math.sin(0.83 * t + 0.55 * Math.sin(0.63 * t)), 5);
    ice.filter.frequency.setTargetAtTime(318 + strain * 108 + 33 * swell, t, 0.09);
    ice.gain.gain.setTargetAtTime((1 - depth) ** 3 * (0.09 + 0.69 * strain), t, 0.12);
    pan.pan.setTargetAtTime(bearing(seam, ear, side), t, 0.06);
    if (mouths.length) {
      const vent = mouths.reduce((a, b) => (a.distanceToSquared(ear) < b.distanceToSquared(ear) ? a : b));
      flow(depth ** 4 * (0.24 + 0.05 * swell), bearing(vent, ear, side), 520 + swell * 105);
    }
  };
}

export function useOceanSound(dive: Dive | undefined, talking: boolean) {
  const sound = useEnvironmentSound(
    dive && 'ocean',
    talking,
    !!dive?.paused,
    mix,
    'These sounds are imagined. Listen for ice creaking above the current' +
      (dive?.body === 'enceladus' ? ' and rushing water near the possible vents.' : '.'),
    dive,
  );
  useEffect(() => dive?.attachSound(sound), [dive, sound]);
  return sound;
}
