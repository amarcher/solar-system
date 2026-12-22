import {
  FluxPath,
  satellites,
  nameOf,
  story,
  trio,
  auroraNote,
  type Trace,
  type Satellite,
} from './footprint';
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
  'At Jupiter, offer “Show me inside Jupiter” to open a cutaway, then “show me the fuzzy core” or “show the magnetic field”. Offer “trace Io’s footprint” for the link to Jupiter’s aurora or “compare all three footprints” for a polar view.';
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
export function traceRequest(q: string): Trace | undefined {
  if (
    /^(?:compare|show(?: me| us)?|see|trace) (?:all )?(?:the )?(?:(?:three |moon |auroral? )footprints(?: on jupiter)?|(?:jupiter['’]s |jovian )(?:auroras?|(?:three |auroral? )?footprints))$/.test(
      clean(q),
    )
  )
    return 'all';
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
    [
      this.comparing,
      this.trace ?? '',
      this.layer ?? '',
      Math.round(this.target * 100),
      this.paused,
      this.map,
      this.notes,
    ].join('/');
  changed = () => this.listeners.forEach((fn) => fn());
  layer?: Layer;
  trace?: Satellite;
  path?: FluxPath;
  paths?: ReturnType<typeof trio>;
  comparing = false;
  polar = 0;
  get footprint() {
    return this.comparing ? 'all' : this.trace;
  }
  private facing = 0;
  private previousZoom = 1;
  started = 0;
  neighbor(step: number) {
    return satellites[
      (satellites.indexOf(this.trace ?? 'io') + step + satellites.length) % satellites.length
    ];
  }
  traceMoon(id: Trace) {
    if (!this.trace) {
      this.previousZoom = this.zoom;
      this.started = this.seconds;
      this.zoom = 1;
      this.target = this.facing = 0;
      this.pitch = 0.28;
    }
    this.layer = 'metal';
    this.comparing = id === 'all';
    this.trace = id === 'all' ? (this.trace ?? 'io') : id;
    this.paths ??= trio(this.trace);
    this.path = this.paths[this.trace];
    if (!this.comparing) {
      this.path.update(this.seconds - this.started);
      const yaw = Math.atan2(this.path.moon.z, this.path.moon.x) - 0.48;
      this.target = (yaw + 2 * Math.PI * Math.round((this.facing - yaw) / (2 * Math.PI))) / 1.8;
    }
    this.advance(0);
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
  pick?: (u: number, v: number) => Layer | 'skin' | Satellite | undefined;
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
    const amount = this.reduced ? 1 : 1 - Math.exp(-step * 5);
    this.polar += (Number(this.comparing) - this.polar) * amount;
    if (Math.abs(this.polar - Number(this.comparing)) < 0.001) this.polar = Number(this.comparing);
    if (this.trace) {
      const goal = this.target * 1.8;
      this.facing += (goal - this.facing) * amount;
      if (Math.abs(goal - this.facing) < 0.0001) this.facing = goal;
    }
    if (this.paths && this.comparing)
      for (const id of satellites) this.paths[id].update(this.seconds - this.started);
    else this.path?.update(this.seconds - this.started);
    const opening = this.trace ? 0 : this.target;
    this.opening += (opening - this.opening) * (this.reduced ? 1 : 1 - Math.exp(-step * 6));
    if (Math.abs(this.opening - opening) < 0.003) this.opening = opening;
  }
  get rotation() {
    return this.trace ? this.facing : 0;
  }
  get elevation() {
    return clamp(this.pitch + this.polar * 0.94, -1.56, 1.56);
  }
  drag(amount: number, pitch = this.pitch) {
    if (this.trace) {
      this.target = amount;
      this.facing = amount * 1.8;
      this.pitch = clamp(pitch, -1.56 - this.polar * 0.94, 1.56 - this.polar * 0.94);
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
    this.comparing = false;
    this.paths = undefined;
    this.polar = 0;
    this.trace = undefined;
    this.path = undefined;
    this.layer = open ? layer : undefined;
    this.target = open ? (layer ? 1 : 0.8) : 0;
    this.pitch = 0;
    if (this.reduced) this.opening = this.target;
    this.changed();
  }
  tap(what: Layer | 'skin' | Satellite) {
    if (what === 'io' || what === 'europa' || what === 'ganymede')
      return this.traceMoon(this.comparing ? what : 'all');
    if (this.trace) return this.show('metal');
    if (what === 'skin') this.show(undefined, this.target < 0.2);
    else this.show(what === this.layer ? undefined : what);
  }
  brief() {
    if (this.comparing)
      return (
        '[Inside Jupiter] Three auroral footprints. ' +
        auroraNote +
        (this.paused ? ' Motion paused.' : ' Motion on.') +
        ' Select a moon or say “trace Europa’s footprint” to isolate one connection. Drag to turn. The main oval is separate from the moon spots.'
      );
    if (this.trace)
      return (
        '[Inside Jupiter] ' +
        nameOf(this.trace) +
        ' auroral footprint. ' +
        story(this.trace) +
        ' This magnetic connection is distinct from tidal heating inside Io. ' +
        (this.paused ? 'Motion paused. ' : 'Motion on. ') +
        'Drag to turn. Offer “compare all three footprints”, “trace Europa’s footprint”, “next moon”, “show the magnetic field” or “back to Jupiter”.'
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
    if (
      trace ||
      (this.trace &&
        /^(?:show|compare|trace)(?: me)? (?:all three|all (?:the )?footprints|all three footprints|the three footprints)(?: together)?$/.test(
          q,
        ))
    )
      this.traceMoon(trace ?? 'all');
    else if (this.comparing && /^(?:go )?back$/.test(q)) this.traceMoon(this.trace!);
    else if (this.trace && /^(next|previous) (moon|footprint)$/.test(q))
      this.traceMoon(this.neighbor(q.startsWith('next') ? 1 : -1));
    else if (this.trace && /^(?:go )?back(?: to the (?:magnetic field|cutaway))?$/.test(q))
      this.show('metal');
    else if (
      layer ||
      insideRequest(q) ||
      /^(?:open|reopen|split) (?:it|the (?:cutaway|planet)|jupiter)$/.test(q)
    )
      this.show(layer);
    else if (/^(?:hide|clear|turn off) (?:the )?(?:highlight|magnetic field|field lines)$/.test(q))
      this.show();
    else if (/^(?:close|fold|shut) (?:it|the (?:cutaway|planet)|jupiter)$/.test(q))
      this.show(undefined, false);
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
