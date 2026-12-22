import { galileanStates } from './galileanOrbit';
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
  const states = galileanStates(time);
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
  return { opposition, alignment, far, near, ...relativePull(far, near) };
}

// Point-mass force and leading radial tidal gradient, each relative to
// the same pair at opposition. The source mass cancels independently in
// each ratio. https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html
export function relativePull(far: number, distance: number) {
  const scale = far / distance;
  return { ratio: scale ** 2, gradient: scale ** 3 };
}

export type Comparison = NonNullable<ReturnType<typeof comparePull>>;
export function approachTime({ opposition, alignment }: Comparison, fraction: number) {
  return Math.round(opposition + Math.max(0, Math.min(1, fraction)) * (alignment - opposition));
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
    if (/^(?:show(?: me| us)?|open) (?:the )?(?:tidal |tide |pull |approach )?(?:graph|chart)$/.test(text))
      return { action: 'graph' } as const;
    if (/^(?:hide|close) (?:the )?(?:tidal |tide |pull |approach )?(?:graph|chart)$/.test(text))
      return { action: 'hide' } as const;
    if (/^(?:play|replay|watch|show(?: me| us)?) (?:the |that |this )?(?:whole |full )?approach(?: from opposition)?$/.test(text))
      return { action: 'replay' } as const;
    if (/^(?:pause|stop|resume) (?:the |that |this )?approach$/.test(text))
      return text.startsWith('resume') ? { action: 'resume' } as const : { action: 'pause' } as const;
    if (/^(?:compare (?:their |the )?(?:pull and tides|tides and pull)|how (?:strong (?:is|are) (?:their |the )?(?:direct )?(?:tide|tides|tidal gradient)|much (?:does|did) (?:their |the )?(?:direct )?(?:tide|tidal pull|tidal gradient) change)|what about (?:their |the )?tides)(?: right now)?$/.test(text))
      return { action: 'tide' } as const;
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
  const states = galileanStates(time);
  const [a, b] = pairs[pair].map((id) => states[id]);
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * A.KM_PER_AU;
}

// A shared encounter carries the selected crossing as well as the cursor.
// The same instant could otherwise be interpreted as a different *next* event.
export type MeetingLink = { pair: Pair; alignment: number; instant: number };
export function meetingLink(pair: Pair, comparison: Comparison, instant: number) {
  const params = new URLSearchParams({
    meeting: pair,
    alignment: String(comparison.alignment),
    instant: String(Math.max(comparison.opposition, Math.min(comparison.alignment, Math.round(instant)))),
  });
  return '/planets/jupiter?' + params;
}
export function readMeeting(search: string): MeetingLink | undefined {
  const params = new URLSearchParams(search);
  const pair = params.get('meeting');
  if (pair !== 'inner' && pair !== 'outer') return;
  if (['meeting', 'alignment', 'instant'].some(key => params.getAll(key).length !== 1)) return;
  const times = [params.get('alignment')!,params.get('instant')!];
  if (!times.every(t => /^-?\d{1,15}$/.test(t))) return;
  const [alignment,instant] = times.map(Number);
  if (instant > alignment || alignment - instant > 5 * 86400000) return;
  return { pair, alignment, instant };
}
export function resolveMeeting({pair,alignment,instant}: MeetingLink) {
  // Recompute from geometric states. Never treat an arbitrary timestamp
  // in a URL as a conjunction or extrapolate outside the encounter.
  if (nextMeeting(pair,alignment-60000)!==alignment) return;
  const comparison=comparePull(pair,alignment);
  if (comparison && instant>=comparison.opposition && instant<=alignment) return comparison;
}

export const approachSeconds = 16;
export function approachSamples(pair:Pair, comparison:Comparison) {
  return Array.from({length:101},(_,i)=>
    relativePull(comparison.far,meetingDistance(pair,approachTime(comparison,i/100))));
}
