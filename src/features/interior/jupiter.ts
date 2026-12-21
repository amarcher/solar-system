import { FluxPath, satellites, nameOf, story, type Satellite } from './footprint';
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
  'At Jupiter, offer “Show me inside Jupiter” to open a cutaway, then “show me the fuzzy core” or “show the magnetic field”. Offer “trace Io’s footprint” for the link to Jupiter’s aurora.';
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
export function traceRequest(q: string): Satellite | undefined {
  const m = clean(q).match(
    /^(?:trace|show(?: me| us)?|see|follow|find|highlight) (?:the )?(?:(io|europa|ganymede|jupiter)['’]s )?(?:auroral? )?footprints?(?: on jupiter)?$/,
  );
  if (m && (m[1] || /jupiter|aurora/.test(clean(q)))) return satellites.find((id) => id === m[1]) ?? 'io';
}
export const namedSection = (q: string) =>
  !!traceRequest(q) || insideRequest(q) || (/\bjupiter\b/i.test(q) && !!requestedLayer(q));
export function enterSection(q: string) {
  const layer = requestedLayer(q);
  return !!traceRequest(q) || insideRequest(q) || layer === 'core' || layer === 'metal';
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
    [this.trace ?? '', this.layer ?? '', Math.round(this.target * 100), this.paused, this.map, this.notes].join(
      '/',
    );
  changed = () => this.listeners.forEach((fn) => fn());
  layer?: Layer;
  trace?: Satellite;
  path?: FluxPath;
  private previousZoom = 1;
  started = 0;
  neighbor(step: number) {
    return satellites[(satellites.indexOf(this.trace ?? 'io') + step + satellites.length) % satellites.length];
  }
  traceMoon(id: Satellite) {
    if (!this.trace) this.previousZoom = this.zoom;
    this.layer = 'metal';
    this.trace = id;
    this.path = new FluxPath(id);
    this.started = this.seconds;
    this.target = 0;
    this.pitch = 0.28;
    this.zoom = 1;
    if (this.reduced) this.opening = 0;
    this.changed();
  }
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
    this.path?.update(this.seconds - this.started);
    const opening = this.trace ? 0 : this.target;
    this.opening += (opening - this.opening) * (this.reduced ? 1 : 1 - Math.exp(-step * 6));
    if (Math.abs(this.opening - opening) < 0.003) this.opening = opening;
  }
  drag(amount: number, pitch = this.pitch) {
    if (this.trace) {
      this.target = amount;
      this.pitch = clamp(pitch, -1.5, 1.5);
      return;
    }
    this.opening = this.target = clamp(amount);
    this.pitch = clamp(pitch, -0.75, 0.75);
    if (this.target < 0.2) this.layer = undefined;
  }
  magnify(zoom: number) {
    this.zoom = clamp(zoom, 0.65, 2.5);
  }
  show(layer?: Layer, open = true) {
    if (this.trace) this.zoom = this.previousZoom;
    this.trace = undefined;
    this.path = undefined;
    this.layer = open ? layer : undefined;
    this.target = open ? (layer ? 1 : 0.8) : 0;
    this.pitch = 0;
    if (this.reduced) this.opening = this.target;
    this.changed();
  }
  tap(what: Layer | 'skin') {
    if (this.trace) return this.show('metal');
    if (what === 'skin') this.show(undefined, this.target < 0.2);
    else this.show(what === this.layer ? undefined : what);
  }
  brief() {
    if (this.trace)
      return (
        '[Inside Jupiter] ' +
        nameOf(this.trace) +
        ' auroral footprint. ' +
        story(this.trace) +
        ' This magnetic connection is distinct from tidal heating inside Io. ' +
        (this.paused ? 'Motion paused. ' : 'Motion on. ') +
        'Drag to turn. Offer “trace Europa’s footprint”, “next moon”, “show the magnetic field” or “back to Jupiter”.'
      );
    return (
      '[Inside Jupiter] ' +
      (this.target < 0.01
        ? 'Closed globe.'
        : Math.round(this.target * 100) +
          '% open. ' +
          (this.layer ? names[this.layer] + ' highlighted. ' + sections[this.layer] : 'Cutaway visible. ')) +
      ' ' +
      illustrated +
      (this.layer === 'metal' ? ' ' + fieldNote + ' Offer “trace Io’s footprint”.' : '') +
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
    const trace = traceRequest(q);
    if (trace) this.traceMoon(trace);
    else if (this.trace && /^(next|previous) (moon|footprint)$/.test(q))
      this.traceMoon(this.neighbor(q.startsWith('next') ? 1 : -1));
    else if (this.trace && /^(?:go )?back(?: to the (?:magnetic field|cutaway))?$/.test(q)) this.show('metal');
    else if (layer || insideRequest(q) || /^(?:open|reopen|split) (?:it|the (?:cutaway|planet)|jupiter)$/.test(q))
      this.show(layer);
    else if (/^(?:hide|clear|turn off) (?:the )?(?:highlight|magnetic field|field lines)$/.test(q)) this.show();
    else if (/^(?:close|fold|shut) (?:it|the (?:cutaway|planet)|jupiter)$/.test(q)) this.show(undefined, false);
    else if (/^(?:go )?back(?: to (?:jupiter|orbit|the model))?$|^(?:leave|exit) (?:the )?cutaway$/.test(q)) {
      back();
      return 'Leaving the Jupiter cutaway.';
    } else if (/^(?:pause|play|resume)(?: the motion)?$/.test(q)) {
      this.paused = q.startsWith('pause');
      this.changed();
    } else if (/^(?:what (?:is|am i looking at)|why|how|is |does |can |tell me|where)/.test(q))
      return this.brief() + ' Answer in place. ' + Object.values(sections).join(' ');
    else return;
    return this.brief();
  }
}
