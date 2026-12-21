import { gm } from './moonGravity';
import { type ResonantMoon, resonant } from './resonance';

export const pullPairs = {
  'io-europa': ['io', 'europa'],
  'europa-ganymede': ['europa', 'ganymede'],
  'io-ganymede': ['io', 'ganymede'],
} as const satisfies Record<string, readonly [ResonantMoon, ResonantMoon]>;
export type PullPair = keyof typeof pullPairs;
export function readPull(value: string | null): PullPair | undefined {
  return value && Object.hasOwn(pullPairs, value) ? (value as PullPair) : undefined;
}
// Only a named pair or an explicit Jupiter request can leave another scene.
// Generic requests like “show gravity” belong to the current view.
export function mutualPullRequest(message: string): PullPair | undefined {
  const command = message.toLowerCase().replace(/’/g, "'").replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ').trim().replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:can|could|would|will) (?:you|we|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  const action = command.replace(/^(?:show(?: me| us)?|see|watch|explore) /, '');
  if (action === command) return;
  if (/^(?:how )?(?:jupiter'?s moons|the galilean moons) (?:affect|influence|interact with|(?:pull|tug) on) (?:one another|each other)$/.test(action)
    || /^(?:the )?(?:mutual gravity|gravitational pull|gravity) between jupiter'?s moons$/.test(action))
    return 'io-europa';
  const match = /^(?:(?:the )?(?:gravity|pull|gravitational pull|force) between (\w+) and (\w+)|(?:how )?(\w+) and (\w+) (?:affect|influence|interact with|(?:pull|tug) on) (?:each other|one another))$/.exec(action);
  if (!match) return;
  const a = match[1] ?? match[3], b = match[2] ?? match[4];
  return namedPair(a, b);
}

export function namedPair(a: string, b: string) {
  if (a !== b && resonant(a) && resonant(b)) return readPull(a + '-' + b) ?? readPull(b + '-' + a);
}

export function nextPullPair(pair: PullPair): PullPair {
  return pair === 'io-europa' ? 'europa-ganymede' : pair === 'europa-ganymede' ? 'io-ganymede' : 'io-europa';
}

export function pairLabel(pair: PullPair) {
  return 'Switch to ' + pullNames(nextPullPair(pair));
}

export function pullRequest(message: string, current?: PullPair, meeting?: PullPair): PullPair | 'off' | 'explain' | undefined {
  const text = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) you /, '')
    .replace(/^please /, '');
  if (meeting && /^(?:show|see) (?:me |us )?(?:their (?:mutual |gravitational )?(?:pull|gravity)|(?:the )?(?:gravity|pull|gravity arrows) (?:here|at this alignment|between (?:them|these two))|how they pull on each other)$/.test(text))
    return meeting;
  if (current && /^(?:(?:show (?:me |us )?|switch to |compare )?(?:the )?next (?:moon )?pair|switch (?:moon )?pairs)$/.test(text))
    return nextPullPair(current);
  if (/^(?:hide|remove|turn off) (?:the )?(?:gravity|pull|gravity arrows|pull arrows|arrows)$/.test(text))
    return 'off';
  if (/^what (?:are|do) (?:the |those )?(?:teal |turquoise |green )?arrows(?: mean| show)?$/.test(text))
    return 'explain';
  if (
    /^(?:show|turn on) (?:me |us )?(?:the )?(?:gravity|gravity arrows|pull arrows|mutual pull|moons[’'] pull|how the moons pull on (?:one another|each other))$/.test(
      text,
    )
  )
    return meeting ?? current ?? 'io-europa';
  return mutualPullRequest(message);
}
export type PullStop = 'strongest' | 'weakest';
export function pullStopRequest(message: string): PullStop | undefined {
  const text = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) you /, '')
    .replace(/^please /, '');
  const action = text.replace(/^(?:show (?:me |us )?|go to |pause at |stop at )/, '');
  if (action === text) return;
  if (
    /^(?:(?:the |their )?strongest (?:pull|attraction)|when (?:their|the) pull is strongest|when they(?: are|['’]re) closest(?: together)?)$/.test(
      action,
    )
  )
    return 'strongest';
  if (
    /^(?:(?:the |their )?weakest (?:pull|attraction)|when (?:their|the) pull is weakest|when they(?: are|['’]re) (?:farthest|furthest) apart|them on opposite sides(?: of jupiter)?)$/.test(
      action,
    )
  )
    return 'weakest';
}
// A named stop selects the pair and the phase together. Without names,
// only act on arrows the visitor can see or a held conjunction.
export function pullComparison(message: string, visible?: PullPair, returnPair?: PullPair) {
  const text = message.toLowerCase().replace(/’/g, "'").replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ').trim().replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:can|could|would) (?:you|we|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  if (visible && visible === returnPair &&
      /^(?:return to|go back to|show(?: me| us)?) (?:that|the|this|the same) alignment$/.test(text))
    return { pair: visible, stop: 'strongest' as const };
  const action = text.replace(/^(?:show(?: me| us)?|see|go to|pause at|stop at) /, '');
  if (action === text) return;
  const force = /^(?:the )?(strongest|weakest) (?:gravitational )?(?:pull|attraction) between (\w+) and (\w+)$/.exec(action);
  const positions = /^(?:when )?(\w+) and (\w+) (?:are )?(closest(?: together)?|farthest apart|furthest apart|on opposite sides(?: of jupiter)?)$/.exec(action);
  if (force) {
    const pair = namedPair(force[2], force[3]);
    const stop: PullStop = force[1] === 'strongest' ? 'strongest' : 'weakest';
    return pair && { pair, stop };
  }
  if (positions) {
    const pair = namedPair(positions[1], positions[2]);
    // Neighboring oppositions have an existing three-moon alignment cue.
    if (positions[3].startsWith('on opposite') && pair !== 'io-ganymede') return;
    const stop: PullStop = positions[3].startsWith('closest') ? 'strongest' : 'weakest';
    return pair && { pair, stop };
  }
  const stop = pullStopRequest(text);
  if (visible && stop) return { pair: visible, stop };
}

// Only a member of the highlighted pair carries the gravity lesson
// into a close-up. Other moons still use ordinary focus navigation.
export function followsPull(pair: PullPair | undefined, id: string) {
  return !!pair && pullPairs[pair].some(moon => moon === id);
}
export function pullNames(pair: PullPair) {
  return pullPairs[pair].map((id) => id[0].toUpperCase() + id.slice(1)).join(' and ');
}
export function accelerationRequest(message: string) {
  const text = message.toLowerCase().trim().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  if (/^(?:compare|show(?: me| us)?|switch to|see) (?:their |the |both )?(?:accelerations?|which (?:one|moon) accelerates more)$/.test(text)) return 'on';
  if (/^(?:(?:go |switch )?back to|show(?: me| us)?|restore|compare) (?:the |their )?(?:equal )?(?:forces?|force arrows)$/.test(text)
    || /^(?:hide|turn off) (?:the )?accelerations?$/.test(text)) return 'off';
  if (/^(?:which (?:one|moon|of them) accelerates (?:more|faster)|why (?:are the arcs different|does one accelerate more)|what do (?:those |the )?(?:pink |rose )?arcs (?:mean|show))$/.test(text)) return 'explain';
}

export function accelerationReading(pair: PullPair) {
  const [a,b] = pullPairs[pair];
  const [heavy,light] = gm[a] > gm[b] ? [a,b] : [b,a];
  const name = (id: ResonantMoon) => id[0].toUpperCase() + id.slice(1);
  return name(light) + ' is lighter. The same force gives it about ' +
    (gm[heavy] / gm[light]).toFixed(2) + ' times the acceleration of ' + name(heavy) +
    '. This compares only their pull on each other. Jupiter also accelerates both moons.';
}

export function accelerationAnswer(pair: PullPair, visible: boolean) {
  return accelerationReading(pair) + (visible
    ? ' The larger pink arc shows the greater acceleration.'
    : ' Say “compare accelerations” to see the difference.');
}

export function pullExplanation(pair: PullPair, acceleration = false) {
  if (acceleration) return 'Compare the pink arcs around ' + pullNames(pair) +
    '. The larger sweep means more acceleration. ' + accelerationReading(pair) +
    ' As the moons separate, both accelerations weaken together. Their ratio stays fixed. Ask “How much are they accelerating?” Try “next pair” or “show forces”. The illustrated orbits are unchanged.';
  return (
    'Teal arrows point toward each other on ' +
    pullNames(pair) +
    '. They fade to facing crescents up close. Equal and opposite forces. Say “compare accelerations” to see which moon responds more. Brighter means stronger for this pair. Say “next pair” to change moons at this phase. Ask “show me the weakest pull”, then “show me the strongest pull”. At either stop ask “How hard are they pulling on each other?” ' +
    'Estimated from their displayed angle and JPL mean orbital radii. These are guides to mutual gravity, not tidal stretching or a simulation of orbital feedback. Select either highlighted moon or ask to see its tides to compare Jupiter’s differential pull at the same phase. Back returns to this pair.'
  );
}

export const tidalExplanation =
  'Gold arrows point outward along the Jupiter line. Jupiter pulls the near side harder than the center and the far side less. Both sides still fall toward Jupiter. Blue arrows point inward across that line. ' +
  'The arrows compare Jupiter’s gravity with its pull at the center. Their lengths use the illustrated orbit’s inverse-cube strength, normalized for each moon. Ask “How strong is Jupiter’s tide on this moon?” for a snapshot. The arrows fade when you look straight along the Jupiter line. They do not show heat or surface speed.';
export function tidalRequest(message: string) {
  const text = message.toLowerCase().trim().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:you|we) /,'').replace(/^please /,'');
  if (/^(?:what (?:are|do) (?:the |those )?(?:(?:gold|blue|teal|tidal) )?arrows(?: mean| show)?|why does the far side bulge)$/.test(text))
    return 'explain';
  const match = /^(show|see|hide|remove|turn on|turn off) (?:me |us )?(?:the )?(?:jupiter['’]s )?(?:tidal arrows|tide arrows|tidal forces?|differential gravity|gravity arrows|arrows)$/.exec(text);
  if (match) return /^(hide|remove|turn off)$/.test(match[1]) ? 'off' : 'on';
}
