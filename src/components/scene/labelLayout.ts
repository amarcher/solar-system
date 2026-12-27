import { OrbitPointers } from '../../voice/orbitGuide';
import { createContext, type CSSProperties } from 'react';

export type Side = Exclude<keyof typeof directions, 'below'> | 'hidden';
type Leader = { dx: number; dy: number; start: number; end: number };
class Placements extends Map<string, Side> {
  readonly leaders = new Map<string, Leader>();
}
export const defaults = new Placements();

export function leaderStyle(leader?: Leader) {
  if (!leader) return;
  const { dx, dy, start, end } = leader;
  return {
    transform: 'translate(' + dx + 'px,' + dy + 'px)',
    '--angle': Math.atan2(-dy, -dx) + 'rad',
    '--gap': start + 'px',
    '--length': end - start + 'px',
  } as CSSProperties;
}

export const LabelLayout = createContext(defaults);

// Mutable frame data, independent of label visibility and React updates.
export class GlobeChart extends Map<string, ChartDisc> {
  readonly pointer = new OrbitPointers();
  private hover?: { id: string; until: number };
  private cue?: { id: string; second?: string; until: number };
  remaining(id: string) {
    const now = performance.now();
    if (this.cue && now < this.cue.until)
      return this.cue.id === id || this.cue.second === id ? this.cue.until - now : 0;
    return this.hover?.id === id ? this.hover.until - now : 0;
  }
  indicate(id: string, ms: number) {
    this.pointer.aim(0, id, 5000);
    this.hover = { id, until: performance.now() + ms };
  }
  highlight(id: string, ms: number, second?: string) {
    this.cue = { id, second, until: performance.now() + ms };
  }
  leave(id: string) {
    this.pointer.leave(0, id);
    if (this.hover?.id === id) this.hover = undefined;
  }
}
export const GlobeSizing = createContext<GlobeChart | null>(null);

export type ChartDisc = { scale: number; pixels: number; blocked?: boolean; x?: number; y?: number };
export const MoonSizing = createContext<GlobeChart | null>(null);

type Disc = {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  extent: number;
  blocked: boolean;
};
type Box = { x: number; y: number; half: number };

// Screen-space directions from the globe towards its name.
export const directions = {
  below: [0, 1],
  above: [0, -1],
  right: [1, 0],
  left: [-1, 0],
} as const;
const vertical = ['below', 'above'] as const;
const allSides = [...vertical, 'right', 'left'] as const;

export function labelPositions(
  discs: Disc[],
  width: number,
  height: number,
  overview: boolean,
  parent?: string,
  previous = defaults,
) {
  const result = new Placements();
  const placed: Box[] = [];
  const system = overview && !parent;
  for (const body of discs) {
    const { id } = body;
    if (body.blocked || id === parent) {
      result.set(id, 'hidden');
      continue;
    }
    // Allow up to four pixels of transparent button padding outside the
    // viewport so edge planets can still have a centred caption.
    const half = body.name.length * (system ? 3.25 : 3.6) + 9;
    const inset = system ? half - 4 : half;
    const options: readonly (keyof typeof directions)[] = system && body.extent === 1 ? allSides : vertical;
    // Keep a working placement as bodies move. At first layout favour
    // outward labels for ringed planets to leave space for inner planets.
    const last = system && previous.get(id);
    const outward = system && body.extent > 1 && body.y < height / 2;
    const preferred = last && last !== 'hidden' ? last : outward ? 'above' : 'below';
    const order =
      options.includes(preferred) && preferred !== 'below'
        ? [preferred, ...options.filter((side) => side !== preferred)]
        : options;
    const side = order.find((candidate) => {
      const [dx, dy] = directions[candidate];
      const x = body.x + dx * (body.radius + half + 2);
      const y = body.y + dy * (body.radius + 12);
      if (x < inset || x + inset > width || y < 11 || y + 11 > height) return false;
      if (placed.some((p) => Math.abs(p.x - x) < p.half + half && Math.abs(p.y - y) < 23)) return false;
      for (const d of discs) {
        if (d === body) continue;
        const gapX = Math.max(0, Math.abs(d.x - x) - half);
        const gapY = Math.max(0, Math.abs(d.y - y) - 11);
        if (system ? gapX ** 2 + gapY ** 2 < d.radius ** 2 : Math.max(gapX, gapY) < d.radius) return false;
        // A lateral caption can otherwise look attached to a neighbour.
        if (dx && Math.hypot(d.x - x, d.y - y) - d.radius < half + 2) return false;
      }
      placed.push({ x, y, half });
      return true;
    });
    if (side !== 'below') result.set(id, side ?? 'hidden');
  }
  // A second pass keeps every successful direct placement. For crowded
  // inner planets, try a short leader to genuinely empty space.
  const lines: { x: number; y: number; ux: number; uy: number; length: number }[] = [];
  if (system)
    for (const body of discs) {
      if (
        result.get(body.id) !== 'hidden' ||
        body.blocked ||
        body.extent > 1 ||
        body.x < 0 ||
        body.x > width ||
        body.y < 0 ||
        body.y > height
      )
        continue;
      const half = body.name.length * 3.25 + 10;
      const attempt = (dx: number, dy: number) => {
        const x = body.x + dx,
          y = body.y + dy;
        if (x < half || x + half > width || y < 16 || y + 15 > height) return false;
        if (placed.some((p) => Math.abs(p.x - x) < p.half + half && Math.abs(p.y - y) < 24)) return false;
        const length = Math.hypot(dx, dy);
        const ux = dx / length,
          uy = dy / length;
        const start = Math.ceil(Math.min(half / Math.abs(ux), 12 / Math.abs(uy)));
        const end = Math.floor(length - body.radius - 3);
        if (end - start < 8) return false;
        for (const d of discs) {
          if (d === body) continue;
          const radius = d.radius * d.extent + 3;
          if (Math.hypot(Math.max(0, Math.abs(d.x - x) - half), Math.max(0, Math.abs(d.y - y) - 12)) < radius)
            return false;
          const along = Math.max(0, Math.min(length, (d.x - body.x) * ux + (d.y - body.y) * uy));
          if (Math.hypot(body.x + along * ux - d.x, body.y + along * uy - d.y) < radius) return false;
        }
        // Keep the next name and its connector clear of earlier lines.
        for (const line of lines) {
          for (let r = 0; r <= line.length; r += 3) {
            const px = line.x + line.ux * r - x,
              py = line.y + line.uy * r - y;
            if (Math.abs(px) < half + 2 && Math.abs(py) < 13) return false;
            const along = -(px * ux + py * uy);
            if (along >= start && along <= end && Math.abs(px * uy - py * ux) < 4) return false;
          }
        }
        for (let r = start; r <= end; r += 3) {
          if (placed.some((p) => Math.abs(p.x - x + r * ux) < p.half + 1 && Math.abs(p.y - y + r * uy) < 12))
            return false;
        }
        placed.push({ x, y, half });
        lines.push({ x: x - end * ux, y: y - end * uy, ux, uy, length: end - start });
        result.leaders.set(body.id, { dx, dy, start, end });
        return true;
      };
      const keep = previous.leaders.get(body.id);
      if (keep && attempt(keep.dx, keep.dy)) continue;
      // Prefer a short diagonal away from the Sun. Quantize offsets so
      // orbital motion does not cause a React render on every layout pass.
      const bearing = Math.atan2(body.y - height / 2, body.x - width / 2);
      // Try narrower gaps only if all the usual offsets missed. Never
      // trade away clearance from another label, globe or connector.
      search: for (const steps of [16, 64]) {
        const step = (2 * Math.PI) / steps;
        const base = Math.round(bearing / step);
        for (const length of [38, 50, 64, 80, 96]) {
          for (let i = 0; i < steps; i++) {
            const index = base + (i % 2 ? -(i + 1) / 2 : i / 2);
            if (steps === 64 && index % 4 === 0) continue;
            const angle = index * step;
            if (attempt(Math.round(length * Math.cos(angle)), Math.round(length * Math.sin(angle))))
              break search;
          }
        }
      }
    }
  return result;
}

export function sameLayout(a: Placements, b: Placements) {
  return (
    a.size === b.size &&
    [...a].every(([id, side]) => b.get(id) === side) &&
    a.leaders.size === b.leaders.size &&
    [...a.leaders].every(([id, line]) => {
      const other = b.leaders.get(id);
      return other && line.dx === other.dx && line.dy === other.dy && line.end === other.end;
    })
  );
}

export const MeetingPair = createContext<import('../../astronomy/jovianMeetings').Pair | undefined>(undefined);
