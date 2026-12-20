import { useState } from 'react';
import { MathUtils, Vector3, Vector4, type Matrix3 } from 'three';

export const lightningSource =
  'https://science.nasa.gov/photojournal/nasas-juno-mission-captures-lightning-on-jupiter/';
export const lightningNote =
  'Juno saw lightning glowing inside a vortex near Jupiter’s north pole. Some lightning on Jupiter may form in clouds of ammonia and water. Here the placement, color, scale and slow glow are imagined.';

export function lightningRequest(message: string) {
  const q = message
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .trim()
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
  if (
    /^(?:show(?: me| us)?|see|watch|enable|turn on|start) (?:the |some )?(?:jovian )?lightning(?: on jupiter)?$/.test(
      q,
    )
  )
    return 'on';
  if (/^(?:hide|disable|stop|turn off) (?:the )?lightning$/.test(q)) return 'off';
  if (
    /^(?:what (?:was|is) (?:that|the) (?:glow|flash)|is (?:that|the) lightning real|(?:tell me about|explain) (?:the )?lightning|does jupiter have lightning)$/.test(
      q,
    )
  )
    return 'explain';
}

// One soft pulse at a time. Choose a new cloud bank only in darkness.
// Coordinates match the wind rotation in jovianClouds. A head turn or
// change of course must not drag a glowing cloud across the sky.
const north = new Vector3(0, 1, 0);
const bearings = [0.07, -0.32, 0.22, -0.12];
const starts = [0, 8, 20, 27];
const repeat = 37;
export class JovianLightning {
  private start?: number;
  private last = -1;
  private readonly up = new Vector3();
  private readonly bearing = new Vector3();
  private readonly cell = new Vector3();
  readonly steady: boolean;
  constructor(steady: boolean) {
    this.steady = steady;
  }
  sample(out: Vector4, eye: Vector3, frame: Matrix3, seconds: number, paused: boolean) {
    if (this.start === undefined) this.start = seconds - (paused ? 1.1 : 0);
    const age = Math.max(0, seconds - this.start);
    const phase = age % repeat;
    const index = this.steady ? 0 : phase < starts[1] ? 0 : phase < starts[2] ? 1 : phase < starts[3] ? 2 : 3;
    const cycle = this.steady ? 0 : Math.floor(age / repeat) * starts.length + index;
    const t = phase - starts[index];
    if (cycle !== this.last) {
      this.last = cycle;
      const up = this.up.copy(eye).normalize();
      const bearing = this.bearing.set(0, 0, -1).applyMatrix3(frame).projectOnPlane(up);
      if (bearing.lengthSq() < 0.001) bearing.set(0, -1, 0).applyMatrix3(frame).projectOnPlane(up);
      bearing.normalize().applyAxisAngle(up, bearings[index]);
      this.cell
        .copy(up)
        .multiplyScalar(100)
        .addScaledVector(bearing, 4.6 + 1.2 * (cycle % 2))
        .setLength(100.54)
        .applyAxisAngle(north, -seconds * 0.00077);
    }
    const power = this.steady
      ? 0.74
      : MathUtils.smoothstep(t, 0.12, 1.1) * (1 - MathUtils.smoothstep(t, 1.1, 3.4));
    out.set(this.cell.x, this.cell.y, this.cell.z, power);
  }
}

export function useLightning(active: boolean, reduced: boolean) {
  const [storm, setStorm] = useState<JovianLightning>();
  if (storm && (!active || storm.steady !== reduced)) setStorm(undefined);
  function change(enabled: boolean) {
    if (!enabled) setStorm(undefined);
    else if (!storm) setStorm(new JovianLightning(reduced));
    return enabled
      ? (reduced ? 'Steady cloud glow enabled. ' : 'Slow lightning glow enabled. ') + lightningNote
      : 'Lightning off.';
  }
  return {
    storm,
    label: storm ? 'Hide lightning' : 'Show lightning',
    toggle: () => change(!storm),
    answer(message: string) {
      if (!active) return;
      const action = lightningRequest(message);
      if (action === 'explain') return lightningNote;
      if (action) return change(action === 'on');
    },
  };
}
