import { MathUtils, type Vector3 } from 'three';
import type { lunarFrame } from './telescope';

// An exposure cue for the illustrated horizon, not measured illuminance.
// Integrate the lunar material's penumbra over strips of the projected disc.
// Each strip is weighted by its chord. No sampling outside eclipse season.
export function moonlight(
  direction: Vector3,
  { sunlight, shadow }: Pick<ReturnType<typeof lunarFrame>, 'sunlight' | 'shadow'>,
) {
  const altitude = direction.y / direction.length();
  if (!(altitude > 0)) return 0;
  const lit = MathUtils.clamp((1 - direction.dot(sunlight) / direction.length()) / 2, 0, 1);
  const level = lit ** 3 * MathUtils.smoothstep(altitude, 0, 0.17);
  if (!shadow) return level;
  const distance = shadow.offset.length();
  let direct = 0,
    area = 0;
  for (let i = 0; i < 24; i++) {
    const x = (i + 0.5) / 12 - 1;
    const chord = Math.sqrt(1 - x * x);
    area += chord;
    direct += chord * MathUtils.smoothstep(distance + x, shadow.inner, shadow.outer);
  }
  return (level * direct) / area;
}
