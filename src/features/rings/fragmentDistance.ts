// Opposite radial faces in the original packing. Keep the identities
// fixed, including when a different block becomes the leading fragment.
export const markers = [591, 394] as const;
type Point = { x: number; y: number; z: number };
export type Fragment = (index: number, minute: number, wide: boolean) => Point;

function offset(fragment: Fragment, minute: number, wide: boolean) {
  const a = fragment(markers[0], minute, wide);
  const b = fragment(markers[1], minute, wide);
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function separation(fragment: Fragment, minute: number, wide: boolean) {
  const { x, y, z } = offset(fragment, minute, wide);
  return Math.hypot(x, y, z);
}

// Positions interpolate linearly between stored minutes. Solve for the
// first intersection with a sphere of the requested radius in relative
// coordinates. The distance can fall and rise within a single segment.
export function firstSeparation(
  fragment: Fragment,
  wide: boolean,
  metres: number,
  from: number,
  end: number,
) {
  if (!Number.isFinite(metres) || metres <= 0) return;
  let a = offset(fragment, from, wide);
  for (let start = from; start < end;) {
    const next = Math.min(end, Math.floor(start) + 1);
    const b = offset(fragment, next, wide);
    const x = b.x - a.x,
      y = b.y - a.y,
      z = b.z - a.z;
    const speed2 = x * x + y * y + z * z;
    const dot = a.x * x + a.y * y + a.z * z;
    const c = a.x * a.x + a.y * a.y + a.z * a.z - metres * metres;
    if (Math.abs(c) < 1e-7) return start;
    const d = dot * dot - speed2 * c;
    if (speed2 && d >= 0) {
      for (const root of [-Math.sqrt(d), Math.sqrt(d)]) {
        const u = (root - dot) / speed2;
        if (u >= 0 && u <= 1) return start + u * (next - start);
      }
    }
    start = next;
    a = b;
  }
}

export function distanceRequest(question: string) {
  const q = question.replace(/^(?:can|could|would) (?:you|we) /, '').replace(/’/g, "'");
  const match =
    /^(show(?: me| us)?|jump to|go to|stop|pause)(?: the simulation)? (?:at |when |once )?(?:(?:they|the (?:two )?(?:pieces|blocks|fragments))(?: are|'re| get| reach) )?(a|one|two|three|four|five|six|seven|eight|nine|ten|\d+(?:,\d{3})*(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|m|met(?:er|re)s?)(?: apart| of separation)?$/.exec(
      q,
    );
  if (!match) return;
  const numbers = ['a', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const value = numbers.includes(match[2])
    ? Math.max(1, numbers.indexOf(match[2]))
    : Number(match[2].replaceAll(',', ''));
  return {
    metres: value * (match[3].startsWith('k') ? 1000 : 1),
    wait: match[1] === 'stop' || match[1] === 'pause',
  };
}
