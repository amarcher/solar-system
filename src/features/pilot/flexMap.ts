import type { ResonanceClock } from './alignment';
import { insetRadius } from './orbitInset';
import { beats, cycleSeconds, displayEccentricity } from './resonance';
import { flexAtAnomaly } from './ioInterior';

const period = cycleSeconds / beats.io.turns;
const a = insetRadius.io;

// Stationary points of sin(E)/(1-e cos(E))^5 satisfy
// 4e cos²(E) + cos(E) - 5e = 0. Rationalize the positive root near e=0.
export function flexPeak(e: number) {
  const c = (10 * e) / (1 + Math.sqrt(1 + 80 * e * e));
  const s = Math.sqrt(1 - c * c);
  const offset = ((Math.acos(c) - e * s) * period) / (2 * Math.PI);
  return { x: a * (c - e), y: a * Math.sqrt(1 - e * e) * s, offset, power: flexAtAnomaly(Math.acos(c), e) };
}

// One half of the illustrated orbit in eccentric anomaly. Mirror it for
// the return leg. Thickness samples the same cue as the cutaway material.
export function flexBand(e: number) {
  const b = a * Math.sqrt(1 - e * e);
  const points = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= 48; i++) {
      const E = (Math.PI * (side > 0 ? i : 48 - i)) / 48;
      const width = side * 3.8 * flexAtAnomaly(E, e);
      points.push(
        ((a + width) * Math.cos(E) - a * e).toFixed(2) + ',' + ((b + width) * Math.sin(E)).toFixed(2),
      );
    }
  }
  return 'M' + points.join('L') + 'Z';
}

export type FlexLeg = 'inbound' | 'outbound' | 'next';
export function flexRequest(q: string): FlexLeg | 'explain' | undefined {
  const text = q
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
  if (
    /^(?:what are|explain) (?:the |those |these )?(?:copper |orange |gold |bright )?(?:arcs|diamonds)(?: on (?:the map|io['’]s orbit))?$/.test(
      text,
    )
  )
    return 'explain';
  if (
    /^(?:show(?: me| us)? (?:when|where) io flexes fastest|show(?: me| us)? (?:when|where) the seams (?:glow|shine) brightest)$/.test(
      text,
    )
  )
    return 'next';
  const m =
    /^(?:show(?: me| us)?|go to|pause at|jump to) (?:the )?(?:(inbound|outbound|next) )?(?:flex(?:ing)? peak|peak flexing|brightest seams)$/.exec(
      text,
    );
  if (m) return m[1] === 'inbound' || m[1] === 'outbound' ? m[1] : 'next';
}

export function holdFlex(clock: ResonanceClock, leg: FlexLeg, circular = false) {
  if (circular)
    return 'The circular comparison has no changing distance tide. Restore eccentric orbits first.';
  const e = displayEccentricity('io') * (clock.ioForcing?.fraction ?? 1);
  const peak = flexPeak(e);
  if (peak.power < 0.01)
    return 'The orbit is almost round. Restore resonant tugs and resume to bring back the two peaks.';
  if (clock.scrubbing) return 'Release the moon first.';
  const t = clock.current % period;
  const out = peak.offset,
    back = period - out;
  const inbound = leg === 'inbound' || (leg === 'next' && t >= out - 0.0001 && t < back - 0.0001);
  let delta = (inbound ? back : out) - t;
  if (delta < -0.0001) delta += period;
  if (clock.counting && clock.portraitTime + delta > cycleSeconds)
    return 'Finish the counted lap first. This peak falls beyond the end.';
  clock.pause(true);
  clock.scrubPhase(clock.current + delta);
  clock.endScrub();
  return (
    'Paused on the ' +
    (inbound ? 'inbound' : 'outbound') +
    ' flex peak. Io is moving ' +
    (inbound ? 'toward' : 'away from') +
    ' Jupiter here. The illustrated tide changes fastest here. It is strongest at closest approach, where its rate of change briefly falls to zero. The seams do not measure heat.'
  );
}
