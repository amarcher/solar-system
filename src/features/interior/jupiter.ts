import { fieldNote } from './field';
export const insideSource = 'https://science.nasa.gov/jupiter/jupiter-facts/';
export const insideTitle = 'Inside Jupiter';
export const sections = {
  core: 'Juno’s gravity measurements suggest a fuzzy core. Heavy material mixes into the surrounding hydrogen. There may be no sharp edge to find.',
  metal:
    'Deep down, pressure makes hydrogen conduct electricity like a metal. As this fluid moves, electric currents help generate Jupiter’s magnetic field.',
  clouds:
    'There is no solid surface to land on. Below the clouds, pressure grows and the hydrogen gradually becomes a dense fluid.',
};
export type Layer = keyof typeof sections;
export const names: Record<Layer, string> = {
  core: 'Diffuse core',
  metal: 'Metallic hydrogen',
  clouds: 'Beneath the clouds',
};
export const illustrated =
  'Artist’s cutaway. Colors, motion and depths are illustrative. The yellow glow marks the mixing region. Jupiter has no burning center.';
export const insideHint =
  'At Jupiter, offer “Show me inside Jupiter” to open a cutaway, then “show me the fuzzy core” or “show the magnetic field”.';
function clean(message: string) {
  return message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|would|could) (?:we|you|i) /, '')
    .replace(/^please /, '');
}
export function insideRequest(q: string) {
  return /^(?:(?:show(?: me| us)?|see|look|peek|go|take (?:me|us)|look at|explore|open|reveal) (?:the |a )?(?:inside (?:of )?jupiter|jupiter['’]s (?:interior|inside|layers|cutaway|(?:fuzzy |diffuse )?core)|(?:interior|cutaway|layers) of jupiter|jupiter (?:interior|cutaway))|(?:cut|slice|split) (?:open jupiter|jupiter open|jupiter in half))$/.test(
    clean(q),
  );
}
export function requestedLayer(q: string): Layer | undefined {
  const match = clean(q).match(
    /^(?:show(?: me| us)?|see|find|highlight|mark|reveal|point (?:to|out)|locate|focus on) (?:the |its |jupiter['’]s )?((?:fuzzy |dilute |diffuse )?core|(?:liquid )?metallic hydrogen|hydrogen layer|magnetic field|outer layers?|atmosphere|cloud layer)$/,
  );
  if (!match) return;
  return match[1].endsWith('core')
    ? 'core'
    : match[1].includes('hydrogen') || match[1] === 'magnetic field'
      ? 'metal'
      : 'clouds';
}
export const namedSection = (q: string) =>
  insideRequest(q) || (/\bjupiter\b/i.test(q) && !!requestedLayer(q));
export function enterSection(q: string) {
  const layer = requestedLayer(q);
  return insideRequest(q) || layer === 'core' || layer === 'metal';
}
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
// The fractional boundaries are hit regions on this illustration. They
// deliberately overlap in the shader and are never reported as depths.
export const region = (r: number): Layer => (r < 0.37 ? 'core' : r < 0.77 ? 'metal' : 'clouds');
export class JupiterSection {
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () =>
    [this.layer ?? '', Math.round(this.target * 100), this.paused, this.map, this.notes].join('/');
  changed = () => this.listeners.forEach((fn) => fn());
  layer?: Layer;
  map = 'loading';
  target = 0.8;
  opening = 0;
  pitch = 0;
  zoom = 1;
  field = 0;
  seconds = 0;
  paused = false;
  pick?: (u: number, v: number) => Layer | 'skin' | undefined;
  reportMap(map: string) {
    this.map = map;
    this.changed();
  }
  bindPicker(pick: NonNullable<JupiterSection['pick']>) {
    this.pick = pick;
    return () => {
      this.pick = undefined;
    };
  }
  notes = false;
  readonly reduced: boolean;
  constructor(reduced: boolean) {
    this.reduced = reduced;
    this.paused = reduced;
    if (reduced) this.opening = this.target;
  }
  advance(dt: number) {
    const step = clamp(dt, 0, 0.06);
    if (!this.paused) this.seconds += step;
    const sign = this.layer === 'metal' ? 1 : -1;
    this.field = clamp(this.field + sign * (this.reduced ? 1 : step * 1.48));
    this.opening += (this.target - this.opening) * (this.reduced ? 1 : 1 - Math.exp(-step * 6));
    if (Math.abs(this.opening - this.target) < 0.003) this.opening = this.target;
  }
  drag(amount: number, pitch = this.pitch) {
    this.opening = this.target = clamp(amount);
    this.pitch = clamp(pitch, -0.75, 0.75);
    if (this.target < 0.2) this.layer = undefined;
  }
  magnify(zoom: number) {
    this.zoom = clamp(zoom, 0.65, 2.5);
  }
  show(layer?: Layer, open = true) {
    this.layer = open ? layer : undefined;
    this.target = open ? (layer ? 1 : 0.8) : 0;
    this.pitch = 0;
    if (this.reduced) this.opening = this.target;
    this.changed();
  }
  tap(what: Layer | 'skin') {
    if (what === 'skin') this.show(undefined, this.target < 0.2);
    else this.show(what === this.layer ? undefined : what);
  }
  brief() {
    return (
      '[Inside Jupiter] ' +
      (this.target < 0.01
        ? 'Closed globe.'
        : Math.round(this.target * 100) +
          '% open. ' +
          (this.layer ? names[this.layer] + ' highlighted. ' + sections[this.layer] : 'Cutaway visible. ')) +
      ' ' +
      illustrated +
      (this.layer === 'metal' ? ' ' + fieldNote : '') +
      ' Cloud image: ' +
      this.map +
      '. ' +
      (this.paused ? 'Motion paused. ' : 'Motion on. ') +
      'Drag sideways or spread two hands to open. Select the cut face. Offer “show the core”, “show the magnetic field”, “close the cutaway” or “back to Jupiter”.'
    );
  }
  command(message: string, back: () => void) {
    const q = clean(message),
      layer = requestedLayer(q);
    if (layer || insideRequest(q) || /^(?:open|reopen|split) (?:it|the (?:cutaway|planet)|jupiter)$/.test(q))
      this.show(layer);
    else if (/^(?:hide|clear|turn off) (?:the )?(?:highlight|magnetic field|field lines)$/.test(q))
      this.show();
    else if (/^(?:close|fold|shut) (?:it|the (?:cutaway|planet)|jupiter)$/.test(q))
      this.show(undefined, false);
    else if (/^(?:go )?back(?: to (?:jupiter|orbit|the model))?$|^(?:leave|exit) (?:the )?cutaway$/.test(q)) {
      back();
      return 'Leaving the Jupiter cutaway.';
    } else if (/^(?:pause|play|resume)(?: the motion)?$/.test(q)) {
      this.paused = q === 'pause';
      this.changed();
    } else if (/^(?:what (?:is|am i looking at)|why|how|is |does |can |tell me|where)/.test(q))
      return this.brief() + ' Answer in place. ' + Object.values(sections).join(' ');
    else return;
    return this.brief();
  }
}
