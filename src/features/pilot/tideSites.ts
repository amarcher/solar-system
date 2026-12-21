import { Vector3 } from 'three';

// MoonOrbit keeps body -X facing Jupiter. The top of this symmetric
// section represents one of the points 90 degrees from that axis.
export const tideSites = [
  { id: 'far', x: 89, y: 256, name: 'Visit the far side', normal: [1, 0, 0] },
  {
    id: 'side',
    x: 216,
    y: 129,
    name: 'Visit the dividing line',
    normal: [0, 0, 1],
  },
  {
    id: 'near',
    x: 343,
    y: 256,
    name: 'Visit the near side',
    normal: [-1, 0, 0],
  },
] as const;
export type TideSite = (typeof tideSites)[number];

export function tideNormal(site: TideSite) {
  return new Vector3(...site.normal);
}

export function tideSiteAt(u: number, v: number) {
  return tideSites.find(({ x, y }) => Math.hypot(u * 512 - x, (1 - v) * 512 - y) <= 84);
}

export function tideSiteRequest(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
  const match =
    /^(?:take (?:me|us) to|go to|visit|jump to) (?:the )?(near side|far side|dividing line)$/.exec(
      q,
    );
  if (match) return tideSites.find((site) => site.id === match[1].split(' ')[0]) ?? tideSites[1];
}

export function tideArrival(site: TideSite) {
  const where =
    site.id === 'near'
      ? 'On the near side. Look up for Jupiter. Here it pulls harder than at the center.'
      : site.id === 'far'
        ? 'On the far side. Jupiter is beneath us. It pulls the center harder than it pulls us, so the relative arrow points out here too.'
        : 'On the dividing line. Jupiter’s tide points inward here, halfway as strong as the outward tide at either end.';
  return where + ' Say “back to my spot” to return.';
}
