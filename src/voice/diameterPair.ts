import { moons } from '../data/moons';
import { planets } from '../data/planets';

type World = (typeof planets)[number] | (typeof moons)[number];
export type DiameterPair = { a: World; b: World };

const worlds = [...planets, ...moons];
function resolve(name: string) {
  return worlds.find(body => body.name.toLowerCase() === name || body.id === name);
}

// The gap is a layout choice. Only the two globe diameters share a physical scale.
// Normalize the larger radius to one, and center the combined silhouette.
export function pairLayout({a,b}: DiameterPair) {
  const max = Math.max(a.diameter, b.diameter);
  const left = a.diameter / max, right = b.diameter / max;
  return [
    { body: a, radius: left, x: -right - .15 },
    { body: b, radius: right, x: left + .15 },
  ];
}

// Keep shared comparisons separate from journeys, surface landings and sky links.
export function readDiameterLink(path: string) {
  const [base, query] = path.split('?');
  if (!['/', '/ar', '/ar/'].includes(base)) return;
  const params = new URLSearchParams(query);
  if (params.has('scene') || params.has('journey')) return;
  const ids = params.get('diameters')?.split(',');
  if (ids?.length !== 2) return;
  const [a,b] = ids.map(id => worlds.find(world => world.id === id));
  if (a && b && a !== b) return {a,b};
}

export function requestedPair(command: string, previous?: DiameterPair) {
  if (/^(?:show(?: me| us)?|see|put|compare) (?:them|both|those two|the two|their sizes) (?:side by side|to scale|at (?:their )?(?:real|actual|relative) sizes?)$/.test(command))
    return previous;
  const names = /^(?:show(?: me| us)?|see|put|compare) (.+?) (?:and|with|beside|next to) (.+?) (?:side by side|to scale|at (?:their )?(?:real|actual|relative) sizes?)$/.exec(command);
  if (!names) return;
  const a = resolve(names[1]), b = resolve(names[2]);
  if (a && b && a !== b) return {a,b};
}

// A single active comparison per canvas. Keep it independent of the guide's
// conversation memory so a tap or Escape also updates the spoken controls.
export class DiameterDisplay {
  private current?: DiameterPair;
  private readonly listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  snapshot = () => this.current;
  show = (pair: DiameterPair) => {
    this.current = pair;
    this.listeners.forEach(fn => fn());
  };
  close = () => {
    if (!this.current) return false;
    this.current = undefined;
    this.listeners.forEach(fn => fn());
    return true;
  };
}
