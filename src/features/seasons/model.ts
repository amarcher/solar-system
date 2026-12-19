import { MathUtils } from 'three';
import { preload } from '../../astronomy/AstronomyService';
import { geometry, orbitPath, seasonBoundaries, type SeasonalWorld } from './orbit';

export const worlds = ['uranus', 'saturn', 'earth'] as const;
export const title = 'A year on Uranus';
export const credit =
  'A dated orbit and geographic poles. The worlds, haze, ring widths, Sun and spin speeds are illustrative. The amber tip marks geographic north. Each comparison plays one local year in the same time.';
export const source = 'https://science.nasa.gov/helio-and-you-seasons-on-earth-mars-and-beyond/';
const clean = (q: string) =>
  q
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
export function seasonRequest(message: string, local = false) {
  const q = clean(message);
  return (
    /^(?:show(?: me| us)?|watch|play|open|see|explore) (?:the )?(?:seasons (?:of|on) uranus|uranus['’]s? seasons|a year on uranus|uranus through (?:the )?seasons)$/.test(
      q,
    ) ||
    (local && /^(?:show(?: me)?|play|see|watch) (?:the )?(?:seasons|a year)$/.test(q))
  );
}
function calculate(world: SeasonalWorld) {
  const times = seasonBoundaries(world);
  const orbit = orbitPath(world, times);
  const dates = times.map((t) => geometry(world, t));
  return { world, times, orbit, dates };
}
const cache = new Map<SeasonalWorld, ReturnType<typeof calculate>>();
export class Seasons {
  world: SeasonalWorld = 'uranus';
  data?: ReturnType<typeof calculate>;
  failed = false;
  notes = false;
  paused: boolean;
  close = false;
  target = 0.42;
  pitch = 0.56;
  zoom = 1;
  fraction = 0;
  readonly reduced: boolean;
  pick?: (x: number, y: number) => number | undefined;
  bindPicker(pick: NonNullable<Seasons['pick']>) {
    this.pick = pick;
    return () => {
      this.pick = undefined;
    };
  }
  select(index: number) {
    if (index === 4) this.toggle();
    else if (index === 5) {
      this.close = false;
      this.changed();
    } else if (index >= 0 && index < 4) this.stop(index);
  }
  get next() {
    return worlds[(worlds.indexOf(this.world) + 1) % worlds.length];
  }
  get nextName() {
    return this.next[0].toUpperCase() + this.next.slice(1);
  }
  constructor(reduced: boolean) {
    this.reduced = reduced;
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
      this.world,
      !!this.data,
      this.failed,
      this.notes,
      this.paused,
      this.close,
      this.paused ? this.fraction : this.quarter,
    ].join('/');
  changed() {
    this.listeners.forEach((f) => f());
  }
  async start() {
    try {
      await preload();
      this.install(this.world);
    } catch {
      this.failed = true;
      this.changed();
    }
  }
  get name() {
    return this.world[0].toUpperCase() + this.world.slice(1);
  }
  get time() {
    const t = this.data?.times;
    return t ? t[0] + (t[4] - t[0]) * this.fraction : 0;
  }
  get quarter() {
    const times = this.data?.times;
    if (!times) return 0;
    return times.slice(1, 4).filter((t) => this.time >= t - 1).length;
  }
  private last?: ReturnType<typeof geometry> & { world: SeasonalWorld };
  get frame() {
    const time = this.time;
    if (this.last?.world !== this.world || this.last.time !== time)
      this.last = { world: this.world, ...geometry(this.world, time) };
    return this.last;
  }
  get reading() {
    if (!this.data) return this.failed ? 'Orbit data unavailable' : 'Loading orbit';
    const at = this.frame;
    const date = new Date(at.time).toISOString().slice(0, 10);
    const angle = Math.abs(at.latitude);
    return (
      this.name +
      ' · ' +
      date +
      ' · ' +
      (angle < 0.05
        ? 'Sun over equator'
        : angle.toFixed(1) + '° ' + (at.latitude > 0 ? 'N' : 'S') + ' subsolar latitude')
    );
  }
  compare(world: SeasonalWorld) {
    if (this.data) this.install(world);
  }
  private install(world: SeasonalWorld) {
    const q = this.quarter;
    const initial = this.data?.times;
    const part = initial ? (this.time - initial[q]) / (initial[q + 1] - initial[q]) : 0;
    if (!cache.has(world)) cache.set(world, calculate(world));
    this.world = world;
    this.data = cache.get(world)!;
    const t = this.data.times;
    if (initial) this.fraction = (t[q] - t[0] + (t[q + 1] - t[q]) * part) / (t[4] - t[0]);
    this.changed();
  }
  seek(value: number) {
    if (!Number.isFinite(value)) return;
    this.fraction = MathUtils.clamp(value, 0, 1);
    this.paused = true;
    this.changed();
  }
  stop(index: number) {
    const t = this.data?.times;
    if (t) this.seek((t[index] - t[0]) / (t[4] - t[0]));
  }
  step(direction: number) {
    const t = this.data?.times;
    if (!t) return;
    const index = t.findIndex((date) => Math.abs(this.time - date) < 1000);
    this.stop(((index >= 0 ? index + direction : this.quarter + (direction > 0 ? 1 : 0)) + 4) % 4);
  }
  advance(dt: number) {
    if (this.paused || !this.data) return;
    const q = this.quarter;
    this.fraction = (this.fraction + Math.min(dt, 0.075) / 36) % 1;
    if (q !== this.quarter) this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -1.52, 1.52);
  }
  magnify(value: number) {
    this.zoom = MathUtils.clamp(value, 0.55, 2.1);
  }
  toggle() {
    this.close = !this.close;
    this.changed();
  }
  get season() {
    return ['winter', 'spring', 'summer', 'autumn'][this.fraction === 1 ? 0 : this.quarter];
  }
  brief(live = false) {
    if (!this.data) return this.reading;
    return (
      '[Planetary seasons] ' +
      (this.paused || live ? this.reading : this.name) +
      '. Northern ' +
      this.season +
      '. ' +
      this.data.orbit.tilt.toFixed(1) +
      '° spin tilt. ' +
      (this.paused ? 'Paused. ' : 'Playing one local year in 36 seconds. ') +
      credit +
      ' Compare matching points in each season. ' +
      (this.world === 'earth'
        ? 'The Earth comparison follows one Earth year. '
        : 'One orbit here takes about ' +
          Math.round((this.data.times[4] - this.data.times[0]) / 31557600000) +
          ' Earth years. ') +
      (this.world === 'uranus'
        ? 'Uranus turns backwards. The spin axis points opposite the marked geographic north pole. During each polar summer the Sun stays up for decades at that pole. '
        : '') +
      ' At equinox the Sun is directly above the equator. At a solstice the Sun reaches its greatest angular distance from the equator. Offer “northern summer”, “equinox”, “compare Earth”, “compare Saturn”, “closer”, “whole orbit” or “resume”.'
    );
  }
  command(message: string, back: () => unknown) {
    const q = clean(message).replace(/^(?:show(?: me)?|go to|jump to|stop at) (?:the )?/, '');
    if (/^(?:go )?back(?: to uranus)?$/.test(q)) {
      back();
      return 'Returning to Uranus.';
    }
    if (!this.data) return this.reading;
    const compare = q.match(/^(?:compare (?:with |to )?|switch to )(uranus|saturn|earth)$/);
    if (compare) this.compare(compare[1] as SeasonalWorld);
    else if (
      /^(?:northern summer|northern summer solstice|north(?:ern)? (?:summer )?solstice|summer solstice)$/.test(
        q,
      )
    )
      this.stop(2);
    else if (/^(?:southern summer|northern winter|winter solstice|southern solstice)$/.test(q)) this.stop(0);
    else if (/^(?:(?:spring|northern spring|first) )?equinox$/.test(q)) this.stop(1);
    else if (/^(?:autumn|fall|second) equinox$/.test(q)) this.stop(3);
    else if (q === 'next season') this.step(1);
    else if (q === 'previous season') this.step(-1);
    else if (/^(?:pause|stop|freeze)$/.test(q)) this.paused = true;
    else if (/^(?:play|resume|continue)$/.test(q)) this.paused = false;
    else if (/^(?:closer|zoom in|close up)$/.test(q)) this.close = true;
    else if (/^(?:whole orbit|pull back|zoom out)$/.test(q)) this.close = false;
    else if (!/^(?:what (?:season|year) is it|where is the sun|what am i seeing)$/.test(q)) return;
    this.changed();
    return this.brief(true);
  }
}
