import { gm } from './moonGravity';
import { beats, type ResonantMoon } from './resonance';

export const insetMoons = ['io', 'europa', 'ganymede'] as const;
export const insetRadius = { io: 35, europa: 54, ganymede: 73 };
export const insetSize = { io: 6.6, europa: 5, ganymede: 5.4 };
export const insetPairs = [
  ['io', 'europa'],
  ['europa', 'ganymede'],
] as const;

// These rings use diagram spacing. Preserve each orbit's true longitude,
// including Europa's reversed apsides and the transition to circles.
export function insetDistance(id: ResonantMoon, angle: number, e: number) {
  return (insetRadius[id] * (1 - e * e)) / (1 + e * Math.cos(angle - beats[id].peri));
}

// The gradient on each receiver is proportional to the OTHER moon's
// GM. The common separation cubed cancels. Center the arcs away from
// each other so even at conjunction the dashed link stays unobstructed.
export const gradientRadius = 11;
// Preserve the arc length ratio. Vary only the stroke weight to show how
// both gradients change together, with a floor to keep weak tides visible.
export function gradientWidth(relative: number) {
  return 1 + 2.4 * Math.sqrt(relative);
}
export function gradientArc(receiver: ResonantMoon, other: ResonantMoon) {
  return (Math.PI * 11 / 9) * gm[other] / Math.max(gm[receiver], gm[other]);
}

export const mapHint = 'Beside the focused moon, a small orbit map shows Io in amber, Europa in cyan and Ganymede in violet. Gold links mark neighboring alignments. Spacing and sizes are illustrative. Drag any moon dot around its orbit to move all three through time. The tracks light up from the start of the drag. A fully lit track means at least one orbit. Release to keep the previous play or pause state. Select another dot to follow that moon, or the center to see all three orbits. Say “hide the orbit map” for a clear view. ';

export function mapRequest(question:string) {
  const command=question.trim().toLowerCase().replace(/[.!?]+$/, '');
  return /^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?(hide|dismiss|show|bring back|explain)(?: me| us)? (?:the |this )?(?:orbit|orbital|tide) map$/.exec(command)?.[1];
}
