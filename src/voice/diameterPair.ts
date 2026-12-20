import { OrbitPointers } from './orbitPointers';
import { moons } from '../data/moons';
import { planets } from '../data/planets';

type World = (typeof planets)[number] | (typeof moons)[number];
export type DiameterPair = { a: World; b: World; spaced?: boolean };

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
  if (a && b && a !== b) {
    if (params.get('spacing') === 'orbit' && moonRuler({a,b})) return {a,b,spaced:true};
    return {a,b};
  }
}

export function requestedPair(command: string, previous?: DiameterPair) {
  if (/^(?:show(?: me| us)?|see|put|compare) (?:them|both|those two|the two|their sizes) (?:side by side|to scale|at (?:their )?(?:real|actual|relative) sizes?)$/.test(command))
    return previous && {a:previous.a,b:previous.b};
  const names = /^(?:show(?: me| us)?|see|put|compare) (.+?) (?:and|with|beside|next to) (.+?) (?:side by side|to scale|at (?:their )?(?:real|actual|relative) sizes?)$/.exec(command);
  if (!names) return;
  const a = resolve(names[1]), b = resolve(names[2]);
  if (a && b && a !== b) return {a,b};
}

// A single active comparison per canvas. Keep it independent of the guide's
// conversation memory so a tap or Escape also updates the spoken controls.
export class DiameterDisplay {
  private current?: DiameterPair;
  pointers = new OrbitPointers();
  private readonly turns = new Map<string, number>();
  turn(id:string, delta:number) {
    this.turns.set(id,this.rotation(id)+delta);
  }
  rotation(id:string) { return this.turns.get(id) ?? 0; }
  private readonly listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  snapshot = () => this.current;
  show = (pair: DiameterPair) => {
    this.pointers = new OrbitPointers();
    if (this.current?.a !== pair.a || this.current.b !== pair.b) this.turns.clear();
    this.current = pair;
    this.listeners.forEach(fn => fn());
  };
  toggleDistance = () => {
    const pair = this.current;
    if (pair && moonRuler(pair)) this.show({...pair, spaced:!pair.spaced});
  };
  close = () => {
    if (!this.current) return false;
    this.pointers = new OrbitPointers();
    this.turns.clear();
    this.current = undefined;
    this.listeners.forEach(fn => fn());
    return true;
  };
}

// Catalog orbital distance, not an instantaneous range. Pluto's outer
// satellites use barycentric elements, so don't present those as distances
// from Pluto. https://ssd.jpl.nasa.gov/sats/elem/
export function moonRuler({a,b}: DiameterPair) {
  const moon = 'parentPlanetId' in a ? a : 'parentPlanetId' in b ? b : undefined;
  const planet = moon === a ? b : a;
  if (!moon || moon.parentPlanetId !== planet.id || (planet.id === 'pluto' && moon.id !== 'charon')) return;
  const km = moon.distanceFromPlanet;
  // https://www.nist.gov/pml/special-publication-330/sp-330-section-2
  return {planet, moon, km, seconds:km / 299792.458, widths:km / planet.diameter};
}

export function distanceReading(pair: DiameterPair) {
  const ruler = moonRuler(pair);
  if (!ruler) return;
  const {planet,moon,km,widths,seconds} = ruler;
  return planet.name + ' and ' + moon.name + ' at a reference separation of ' +
    km.toLocaleString('en-US') + ' km center to center, about ' + +widths.toPrecision(3) +
    ' ' + planet.name + ' diameters. Sizes and distance share one scale. The actual distance varies. ' +
    'Light takes about ' + +seconds.toPrecision(3) + ' seconds each way in vacuum. ' +
    'When visible, ticks are one planet diameter apart. The gold pulse represents light, with a short pause at each end. Its glow is enlarged. ' +
    'Motion can be reduced. Offer “bring them together” or “back to orbits”.';
}

export function distanceRequest(command:string, pair?:DiameterPair) {
  if (pair && /^(?:show(?: me| us)? (?:how far apart they (?:really )?are|(?:their |the )?(?:real |actual )?(?:distance|separation|spacing)|(?:them )?(?:at )?(?:their )?real distance)|move them apart|pull back|send (?:a )?light pulse)$/.test(command))
    return pair;
  const names = /^(?:show(?: me| us)? |see )(?:(?:the )?(?:real |actual )?distance between (.+?) and (.+)|how far apart (.+?) and (.+?) (?:really )?are)$/.exec(command);
  if (names) {
    const a = resolve(names[1] ?? names[3]), b = resolve(names[2] ?? names[4]);
    if (a && b) return {a,b};
  }
}
