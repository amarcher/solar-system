import { MathUtils } from 'three';
import { epoch, approach, closest, loadEncounter, position } from './trajectory';

export const sources = {
  mission: 'https://science.nasa.gov/mission/voyager/voyager-2/',
  maps: 'https://science.nasa.gov/photojournal/map-of-triton/',
  orbit: 'https://ssd.jpl.nasa.gov/sats/elem/',
  plume: 'https://science.nasa.gov/photojournal/tritons-dark-plume/',
  trajectory: 'https://ssd.jpl.nasa.gov/horizons/app.html',
};
export const title = 'Voyager 2 at Neptune';
export const duration = 54;
export type View = 'system' | 'neptune' | 'triton';
export const evidence =
  'Voyager 2 swept above Neptune’s north pole. Just over five hours later it passed Triton. Both views use the same flight path from JPL Horizons.';
export const retrograde =
  'Triton moves against Neptune’s spin. Compare it with Proteus, the inner moon, which moves with that spin. A backward orbit is evidence that Neptune probably captured Triton.';
export const plume =
  'Voyager 2 photographed a plume nearly 8 km tall on Triton. Wind carried the dark particles about 150 km westward. Nitrogen gas under pressure is one possible cause.';
export const credit =
  'Spacecraft positions and sunlight use JPL Horizons vectors. The view is a reconstruction with an adaptive lens. In a headset the globe stays anchored at a comfortable distance. Sizes in the overview, clouds, color and exposure are illustrative. Gray on Triton marks gaps in Voyager imagery.';
function clean(m: string) {
  return m
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:could|can|would) (?:you|we) )?(?:please )?/, '');
}
export function passageRequest(m: string, nearby = false) {
  const q = clean(m).replace(/voyager two/g, 'voyager 2');
  return (
    /^(?:show(?: me| us)?|play|replay|ride|open|see|follow|watch|visit|start) (?:the )?(?:voyager 2(?:['’]s)? (?:flyby of |encounter with |at |near |passing |flying past )?(?:neptune|triton)(?: flyby)?|neptune flyby|triton flyby)$/.test(
      q,
    ) ||
    (nearby && /^(?:show me|replay|ride with|follow) voyager 2$/.test(q))
  );
}
// Speed up the long stretches and linger near the two closest approaches.
// The clock is common to all cameras. Matching slopes at the knots avoid
// speed jumps during the change from cruise to encounter.
const anchors = [
  [0, 0],
  [7, 2.9],
  [13, 3.75],
  [20, 4.1],
  [26, 5.3],
  [32, 8.0],
  [38, 8.9],
  [45, 9.5],
  [54, 12],
];
export function flightTime(elapsed: number) {
  const t = MathUtils.clamp(elapsed, 0, duration);
  const k = Math.max(
    1,
    anchors.findIndex(([x]) => x >= t),
  );
  const [a, start] = anchors[k - 1],
    [b, end] = anchors[k];
  const u = (t - a) / (b - a);
  const slope = (j: number) => (anchors[j + 1][1] - anchors[j][1]) / (anchors[j + 1][0] - anchors[j][0]);
  const tangent = (j: number) =>
    j === 0 ? slope(0) : j === anchors.length - 1 ? slope(j - 1) : 2 / (1 / slope(j - 1) + 1 / slope(j));
  return (
    approach +
    3600 *
      (MathUtils.lerp(start, end, u * u * (3 - 2 * u)) +
        (b - a) * u * (1 - u) * ((1 - u) * tangent(k - 1) - u * tangent(k)))
  );
}
export function seekTime(seconds: number) {
  let lo = 0,
    hi = duration;
  for (let j = 0; j < 34; j++) {
    const mid = (lo + hi) / 2;
    if (flightTime(mid) < seconds) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export class Passage {
  data?: DataView;
  failed = false;
  elapsed = 0;
  private pinned?: View;
  get exposure() {
    return this.auto && !this.paused ? Math.max(0.003, Math.min(1, Math.abs(this.elapsed - 26) * 3)) : 1;
  }
  get view(): View {
    return this.pinned ?? (this.elapsed < 26 ? 'neptune' : 'triton');
  }
  get auto() {
    return !this.pinned;
  }
  pick?: (x: number, y: number) => View | undefined;
  bindPicker(pick: NonNullable<Passage['pick']>) {
    this.pick = pick;
    return () => {
      this.pick = undefined;
    };
  }
  ride() {
    this.pinned = undefined;
    this.changed();
  }
  get other() {
    return this.view === 'triton' ? 'neptune' : 'triton';
  }
  // Navigation stops are rounded to the second immediately before
  // each minimum. This keeps the skip icon useful at either stop.
  get nextPass() {
    return this.seconds < approach + 14139 || this.seconds >= approach + 33006 ? 'neptune' : 'triton';
  }
  visit(id: 'triton' | 'neptune') {
    if (this.view !== 'system') this.pinned = undefined;
    this.pass(id);
  }
  paused: boolean;
  notes = false;
  zoom = 1;
  pitch = 0.64;
  target = -2.05;
  constructor(reduced: boolean) {
    this.paused = reduced;
  }
  private listeners = new Set<() => void>();
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  snapshot = () =>
    [
      this.view,
      this.auto,
      this.nextPass,
      !!this.data,
      this.failed,
      this.paused,
      this.notes,
      this.paused ? this.elapsed : Math.floor(this.elapsed / 3),
    ].join('/');
  changed() {
    this.listeners.forEach((cb) => cb());
  }
  async load() {
    try {
      this.data = await loadEncounter();
    } catch {
      this.failed = true;
    }
    this.changed();
  }
  get seconds() {
    return flightTime(this.elapsed);
  }
  get reading() {
    if (!this.data) return this.failed ? 'Encounter data unavailable' : 'Loading Voyager 2';
    const s = this.seconds;
    const probe = position(this.data, 'voyager', s);
    const n = probe.length(),
      t = probe.distanceTo(position(this.data, 'triton', s));
    const id = this.view === 'system' ? (n < t ? 'neptune' : 'triton') : this.view;
    return (
      new Date(epoch + 1000 * s).toISOString().slice(11, 19) +
      ' UTC · ' +
      (id === 'neptune' ? 'Neptune' : 'Triton') +
      ' · ' +
      Math.round(id === 'neptune' ? n : t).toLocaleString('en-US') +
      ' km from center'
    );
  }
  advance(dt: number) {
    if (!this.data || this.paused) return;
    const before = this.snapshot();
    this.elapsed = Math.min(duration, this.elapsed + Math.min(dt, 0.1));
    if (this.elapsed === duration) this.paused = true;
    if (before !== this.snapshot()) this.changed();
  }
  seek(t: number) {
    this.elapsed = MathUtils.clamp(t, 0, duration);
    this.paused = true;
    this.changed();
  }
  pass(body: Exclude<View, 'system'>) {
    if (this.data) this.seek(seekTime(closest(this.data, body).seconds));
  }
  look(id: View) {
    this.pinned = id;
    this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -1.52, 1.52);
  }
  magnify(z: number) {
    this.zoom = MathUtils.clamp(z, 0.6, 2.4);
  }
  brief() {
    if (!this.data) return this.reading;
    return (
      '[Voyager 2 · 25 August 1989] ' +
      this.reading +
      '. ' +
      (this.paused ? 'Paused. ' : 'Playing a 12-hour pass in 54 seconds with variable speed. ') +
      (this.view === 'system' ? 'Whole path. ' : 'Looking at ' + this.view + ' from the probe. ') +
      (this.auto ? 'The camera follows Neptune first, then Triton. ' : '') +
      evidence +
      ' ' +
      credit +
      ' Try “closest to Neptune”, “closest to Triton”, “look at Triton”, “whole path”, “ride with Voyager”, “resume”.'
    );
  }
  command(m: string, back: () => unknown) {
    const q = clean(m).replace(/^(?:show me|go to|jump to|stop at) (?:the )?/, '');
    if (/^(?:go )?back(?: to neptune)?$/.test(q)) {
      back();
      return 'Returning to Neptune.';
    }
    if (!this.data) return this.reading;
    const pass = q.match(/^(?:closest to |closest approach to |pass by )(neptune|triton)$/);
    const view = q.match(/^(?:look at |see |face )(neptune|triton)(?: from voyager 2)?$/);
    if (q === 'ride with voyager' || q === 'follow the flyby') this.ride();
    else if (pass) this.pass(pass[1] as Exclude<View, 'system'>);
    else if (view) this.look(view[1] as View);
    else if (/^(?:whole path|pull back|overview)$/.test(q)) this.look('system');
    else if (/^(?:resume|play|replay|restart)$/.test(q)) {
      if (this.elapsed >= duration || q.startsWith('rep') || q === 'restart') this.elapsed = 0;
      this.paused = false;
    } else if (/^(?:stop|pause|freeze)$/.test(q)) this.paused = true;
    else if (/(?:backward|retrograde|wrong way|opposite direction)/.test(q)) return retrograde;
    else if (/(?:geysers?|plumes?)/.test(q)) return plume;
    else if (!/^(?:how far|when|what time|where)/.test(q)) return;
    this.changed();
    return this.brief();
  }
}
