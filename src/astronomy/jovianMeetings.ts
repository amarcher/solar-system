import { Vector3 } from 'three';
import { loadedEngine } from './AstronomyService';
import { referencePole } from './moonOrbitShape';

export const pairs = {
  inner: ['io', 'europa'],
  outer: ['europa', 'ganymede'],
} as const;
export type Pair = keyof typeof pairs;
export const pairNames = { inner: 'Io and Europa', outer: 'Europa and Ganymede' };
export const thirdMoon = { inner: 'Ganymede', outer: 'Io' } as const;

// Signed longitude relative to Europa, positive in the direction of motion.
export function thirdLongitude(pair: Pair, time: number) {
  return ((pair === 'inner' ? -separation('outer', time) : separation('inner', time)) * 180) / Math.PI;
}

const pole = referencePole('jupiter');
const hour = 3600000;

// Signed angle of the inner moon relative to the outer one around
// Jupiter's spin axis. Use the same geometric states as the dated scene.
export function separation(pair: Pair, time: number) {
  const A = loadedEngine();
  const states = A.JupiterMoons(new Date(time));
  const rotation = A.Rotation_EQJ_ECL();
  const [inner, outer] = pairs[pair].map((id) => {
    const v = A.RotateState(rotation, states[id]);
    return new Vector3(v.x, v.z, -v.y).projectOnPlane(pole);
  });
  return Math.atan2(pole.dot(new Vector3().crossVectors(outer, inner)), inner.dot(outer));
}

export function nextMeeting(pair: Pair, start: number) {
  return crossing(pair, start, 1);
}

// Search forward for the zero crossing or backward for the ±π wrap.
// In search order both events transition from negative to nonnegative.
function crossing(pair: Pair, start: number, direction: 1 | -1) {
  const angle = (offset: number) => separation(pair, Math.floor(start) + direction * offset);
  let lo = 0;
  let prev = angle(lo);
  for (let i = 0; i < 40; i++) {
    let hi = lo + 6 * hour;
    const next = angle(hi);
    if (prev < 0 && next >= 0) {
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (angle(mid) < 0) lo = mid;
        else hi = mid;
      }
      return Math.floor(start) + direction * hi;
    }
    lo = hi;
    prev = next;
  }
}

export function comparePull(pair: Pair, alignment: number) {
  const opposition = crossing(pair, alignment, -1);
  if (opposition === undefined) return;
  // The masses cancel in the force ratio. Use uncompressed 3D distances
  // at the two longitude crossings, which need not be distance extrema.
  const far = meetingDistance(pair, opposition);
  const near = meetingDistance(pair, alignment);
  return { opposition, far, near, ratio: (far / near) ** 2 };
}

export function meetingRequest(message: string, active?: Pair) {
  const text = message
    .toLowerCase()
    .replace(/[,.?!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  if (/^restore (?:my|the previous) (?:orrery )?time$/.test(text)) return { action: 'restore' } as const;
  if (active) {
    if (/^(?:show(?: me| us)?|put) (?:them|the moons|the pair) on opposite sides(?: of jupiter)?$/.test(text))
      return { action: 'opposition' } as const;
    if (/^(?:return to|go back to|show(?: me| us)?) (?:that|the|this|the same) alignment$/.test(text))
      return { action: 'alignment' } as const;
    if (/^(?:why does (?:this|that) alignment matter|how (?:much )?(?:does|did) their pull change|compare their (?:mutual )?pull|how (?:hard|strongly) (?:are they pulling|do they pull) on each other|how strong is their (?:mutual )?pull)(?: right now)?$/.test(text))
      return { action: 'pull' } as const;
    if (/^(?:show(?: me| us)?|watch|play) the next (?:one|alignment)$/.test(text))
      return { action: 'watch', pair: active } as const;
    if (/^(?:show(?: me| us)?|watch|play) the other pair$/.test(text))
      return { action: 'watch', pair: active === 'inner' ? 'outer' : 'inner' } as const;
    const target = text.replace(thirdMoon[active].toLowerCase(), 'the third moon');
    if (/^(?:where is|what about) the third moon(?: right now)?$/.test(target))
      return { action: 'locate', pair: active } as const;
  }
  for (const pair of ['inner', 'outer'] as const) {
    const [a, b] = pairs[pair];
    const phrase = text.replace(a + ' and ' + b, 'pair').replace(b + ' and ' + a, 'pair');
    if (phrase === text) continue;
    if (/^when (?:will|do) pair (?:next )?(?:line up|align)(?: next)?$/.test(phrase))
      return { action: 'predict', pair } as const;
    if (
      /^(?:show(?: me| us)?|watch|play|jump to) (?:the )?next (?:alignment of pair|pair alignment|time pair (?:line up|align))$/.test(
        phrase,
      )
    )
      return { action: 'watch', pair } as const;
  }
}

// Use the uncompressed, three-dimensional Jupiter-centred positions.
// An alignment is not a zero separation or necessarily closest approach.
export function meetingDistance(pair: Pair, time: number) {
  const A = loadedEngine();
  const states = A.JupiterMoons(new Date(time));
  const [a, b] = pairs[pair].map((id) => states[id]);
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * A.KM_PER_AU;
}
