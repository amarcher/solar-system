import { resonant, type ResonantMoon } from './resonance';
import type { ResonanceClock } from './alignment';
import { reciprocalGradient, relativeTide } from './moonReading';
import { namedPair, type PullStop, tidalExplanation } from './pullGuide';

const names = { io: 'Io', europa: 'Europa', ganymede: 'Ganymede', jupiter: 'Jupiter' };
const moons = ['io', 'europa', 'ganymede'] as const;
export type TideSource = { target: ResonantMoon; source: ResonantMoon };

export function readSource(target?: string, source?: string | null): TideSource | undefined {
  if (target && source && resonant(target) && resonant(source) && source !== target)
    return { target, source };
}

// Only explicit requests change the overlay. Numerical questions stay in MoonReading.
export function sourceRequest(message: string, focus?: string) {
  const text = message
    .toLowerCase()
    .replace(/’/g, "'")
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
  // Start a general request with a concrete example. The field brief
  // identifies the direction and distinguishes the arrows from Jupiter's bulge.
  if (/^(?:show (?:me |us )?|see |watch )(?:the )?(?:direct )?(?:tidal influence|tidal effects?|tides) (?:of jupiter's moons (?:on|upon) (?:each other|one another)|between jupiter's moons)$/.test(text))
    return { target: 'io' as const, field: readSource('io', 'europa') };
  const match =
    /^(?:show (?:me |us )?|see |watch |switch to )(?:the )?(io|europa|ganymede|jupiter)'s (?:direct )?(?:tides?|tidal arrows|tidal pull|tidal influence)(?: on (io|europa|ganymede|this moon|it))$/.exec(
      text,
    );
  if (!match) return;
  const target = resonant(match[2]) ? match[2] : focus;
  if (!target || !resonant(target) || match[1] === target) return;
  return { target, field: readSource(target, match[1]) };
}

export function nextSource(target: ResonantMoon, field?: TideSource) {
  const others = moons.filter((id) => id !== target);
  return readSource(target, others[field ? others.indexOf(field.source) + 1 : 0]);
}

export function sourceLabel(target: ResonantMoon, field?: TideSource) {
  return 'Show ' + names[field?.source ?? 'jupiter'] + '’s tide on ' + names[target];
}

// A moon's direct tidal gradient scales with separation cubed in the
// denominator. It shares the force extrema, but not the force ratio.
export function tideRange({ target, source }: TideSource) {
  const ratio = 1 / relativeTide(target, source, Math.PI);
  return (
    names[source] +
    '’s direct tidal gradient on ' +
    names[target] +
    ' is about ' +
    Number(ratio.toPrecision(2)) +
    ' times as strong when the moons line up on the same side of Jupiter as when they are on opposite sides. ' +
    'This compares stretching forces at fixed mean orbital radii. Bulge heights and heating rates depend on how the moon responds.'
  );
}

export function tideStopRequest(message: string) {
  const text = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:please )?(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
  if (
    /^how much (?:does (?:it|that tide|the tide|this tide) change|stronger is (?:it|that tide|the tide))$/.test(
      text,
    )
  )
    return 'compare';
  const match =
    /^(?:show(?: me| us)?|see|watch|pause at|go to) (?:the |its |their )?(strongest|weakest) (?:direct )?(?:tide|tidal pull)$/.exec(
      text,
    );
  if (match) return match[1] === 'strongest' ? 'strongest' : 'weakest';
}

export function tidePair(field?: TideSource) {
  return field && namedPair(field.source, field.target);
}

export function seekTide(
  clock: ResonanceClock,
  field: TideSource,
  stop: PullStop,
  circular: boolean,
  instant: boolean,
) {
  const pair = tidePair(field);
  if (pair) return clock.seekPull(pair, stop, circular, instant, 'tide');
}

export function fieldBrief(field?: TideSource) {
  if (!field) return tidalExplanation;
  const source = names[field.source],
    target = names[field.target];
  return (
    'The teal ring marks the source when visible. Teal arrows show ' +
    source +
    '’s direct tide on ' +
    target +
    '. They stretch along the line to ' +
    source +
    ' and squeeze across it. On the orbit map, the longer mint arc wraps the moon experiencing the stronger gradient from its partner. Jupiter still drives the globe’s exaggerated bulge. The arrows magnify this pair separately. Their brightness tracks the tidal gradient and their length uses a compressed scale. Distances use JPL mean orbital radii and the illustrated angle. Try “show the weakest tide” and “show the strongest tide”. Ask “How strong is ' +
    source +
    '’s tide on ' +
    target +
    '?” or say “Show Jupiter’s tide on ' +
    target +
    '”.'
  );
}

export function tideGuide(field?: TideSource) {
  return fieldBrief(field) + (field ? ' Offer “show me the reverse” or “which way is stronger?” for this pair.' : '');
}

// Resolve pronouns only while a companion's field is actually visible.
// An explanation must leave the camera and the simulation clock alone.
export function reciprocalTide(message: string, field?: TideSource, mapVisible = true, arrows = true) {
  if (!field) return;
  const text = message.toLowerCase().trim().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '').replace(/^please /, '');
  if (/^(?:what (?:are|do) (?:the|those|these) (?:two )?(?:(?:teal|green|mint|little|short|curved) )?(?:arcs|curves|bars)(?: mean| show)?|why (?:is (?:one|that|one of the arcs|that arc) (?:so much )?longer(?: than the other)?|are (?:the|those|these) arcs different(?: lengths)?))$/.test(text)) {
    if (!mapVisible) return;
    return { answer: 'The longer mint arc wraps the moon experiencing the stronger tidal gradient from its partner. The ratio stays fixed because the distance is the same both ways. ' +
      reciprocalGradient(field.source, field.target, arrows) };
  }
  if (/^(?:which (?:way|direction|tide) is stronger|which (?:one|moon) (?:raises|creates) the stronger tide|is (?:it|that|the tide) (?:the same|equal) (?:both ways|in both directions))$/.test(text))
    return { answer: reciprocalGradient(field.source, field.target, arrows) };
  if (/^(?:(?:show (?:me |us )?|see |watch )(?:the reverse|(?:it )?the other way(?: (?:a)?round)?|the reverse tide)|(?:swap|switch) (?:the |their )?(?:moons|roles|source and target)|reverse (?:it|the tide)|what about the other way(?: (?:a)?round)?)$/.test(text))
    return { change: { target: field.source, field: { target: field.source, source: field.target } } };
}
