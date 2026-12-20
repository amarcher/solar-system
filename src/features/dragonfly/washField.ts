import { MathUtils, Vector3 } from 'three';
import { duneHeight } from '../pilot/titan';
import { pad, parkedPose } from './scout';
import { shafts } from './rotors';

export const sandNote =
  'Watch below the rotor hubs. Air pushed down by the rotors spreads along the ground. In this illustration, loose grains hop and a fine veil drifts farther. Darker patches show where grains leave and pale streaks show where they settle. The grain sizes, airflow, dust and marks are imagined.';
export const sandStudy = 'https://www.jhuapl.edu/sites/default/files/2024-09/34-03-Lorenz.pdf#page=10';

export function sandRequest(text: string) {
  if (
    /^(?:show|see)(?: me| us)? (?:the )?(?:(?:original|undisturbed) sand|sand before (?:takeoff|the flight|the experiment))$/.test(
      text,
    )
  )
    return 'before';
  if (
    /^(?:show|restore|bring back)(?: me| us)? (?:the )?(?:sand marks|disturbed sand|marks in the sand)$/.test(
      text,
    )
  )
    return 'after';
  if (
    /^(?:what (?:are|made) (?:those|these|the) (?:marks|streaks) (?:in|on) the sand|what happened to the sand)$/.test(
      text,
    )
  )
    return 'explain';
  if (
    /^(?:slow (?:the |their )?rotors(?: down)?|slow down the rotors|(?:less|weaker|reduce the) (?:rotor wash|downwash|airflow))$/.test(
      text,
    )
  )
    return 'gentle';
  if (
    /^(?:speed (?:the )?rotors up|speed up the rotors|(?:more|stronger|increase the) (?:rotor wash|downwash|airflow))$/.test(
      text,
    )
  )
    return 'strong';
  if (
    /^(?:test (?:the )?sand|(?:show|demonstrate)(?: me)? (?:the )?(?:rotor wash|downwash|sand experiment)|stir up (?:the )?sand)$/.test(
      text,
    )
  )
    return 'start';
  if (/^(?:stop|end) (?:the )?(?:rotor wash|downwash|sand experiment)$/.test(text)) return 'stop';
  if (
    /^(?:what is (?:rotor wash|downwash)|why (?:is the sand|are the grains) moving|is (?:this|the) dust real|what would the rotors tell us about the sand)$/.test(
      text,
    )
  )
    return 'explain';
}

export function washState() {
  return { seconds: 0, strength: 0 };
}

// Use the simulation clock so pausing freezes the particles as well as the
// vehicle. Air spreads and loses its ability to lift grains as the craft rises.
export function advanceWash(state: ReturnType<typeof washState>, dt: number, speed: number, height: number) {
  if (dt <= 0) return;
  const step = Math.min(0.08, dt);
  const target = speed ** 2 * (1 - MathUtils.smootherstep(height, 0.18, 1.55));
  state.strength = MathUtils.damp(state.strength, target, target > state.strength ? 2.1 : 4, step);
  if (state.strength < 0.001 && !target) state.strength = 0;
  if (state.strength) state.seconds += step;
  else state.seconds = 0;
}

// Metres in the landscape, independent of the model's pitch and of the
// observer. Short tracks stay near the pad. Longer ones drift downwind.
export function washPaths() {
  let seed = 4771;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const paths = [];
  for (const { x, z } of shafts) {
    const hub = new Vector3(x, 0.87, z).applyQuaternion(parkedPose).add(pad);
    for (let i = 0; i < 420; i++) {
      const fine = i < 60;
      const angle = Math.atan2(hub.z - pad.z, hub.x - pad.x) + (random() - 0.5) * 4.2;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const offset = 0.18 + 0.55 * random();
      const distance = fine ? 1.3 + 2.4 * random() : 0.36 + 1.5 * random();
      const start = new Vector3(hub.x + offset * dx, 0, hub.z + offset * dz);
      const end = new Vector3(start.x + distance * dx + (fine ? 0.52 : 0.04), 0, start.z + distance * dz);
      const mid = start.clone().lerp(end, 0.5);
      for (const p of [start, mid, end]) p.y = duneHeight(p.x, p.z);
      paths.push({
        start,
        mid,
        end,
        fine,
        phase: random(),
        seed: random(),
        duration: fine ? 1.25 + 0.85 * random() : 0.42 + 0.54 * random(),
        size: fine ? 0.16 + 0.4 * random() : 0.003 + 0.006 * random(),
      });
    }
  }
  return paths;
}
