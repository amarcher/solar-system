import { preload } from '../astronomy/AstronomyService';
import { eclipseStart, eclipseEnd, eclipseRate } from '../features/pilot/eclipse';
import { readView } from '../features/pilot/viewpoint';
import {
  readShadow,
  shadowView,
  shadowPhase,
  shadowGeometry,
  shadowRequest,
  shadowBrief,
  type Geometry,
} from '../features/pilot/shadowView';
import { loadTycho } from '../features/pilot/tycho';

import {
  shadowMaximum,
  shadowRun,
  shadowSide,
  shadowSpeed,
  runningShadow,
  type ShadowStop,
} from '../journey/shadow';

export const maximum = shadowMaximum;
export function lunarRequest(s: string) {
  return (
    /^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:you|we|i) )?(?:please )?(?:show(?: me| us)?|watch|see|play|open) (?:a |the )?(?:total )?lunar eclipse[.!?]*$/i.test(
      s.trim(),
    ) || shadowRequest(s) === 'space'
  );
}
export class LunarShadow {
  view;
  time;
  paused;
  target = 0;
  pitch = 0;
  zoom = 1;
  notes = false;
  failed = false;
  crater = false;
  loading = false;
  terrainFailed = false;
  geometry?: Geometry;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  changed() {
    this.listeners.forEach((f) => f());
  }
  get phase() {
    return this.geometry ? shadowPhase(this.geometry) : this.failed ? 'Unavailable' : 'Loading';
  }
  snapshot = () =>
    [
      this.phase,
      this.speed,
      this.paused,
      this.paused && this.time,
      this.view.perspective,
      this.notes,
      this.crater,
      this.loading,
      this.terrainFailed,
      this.virtual,
    ].join('/');
  virtual: boolean;
  constructor(reduced: boolean, virtual: boolean, search = '') {
    this.virtual = virtual;
    this.view = readShadow(search) ?? shadowView();
    this.target = this.view.roll;
    const saved = readView('eclipse', search)?.eclipseTime;
    this.time = saved ?? eclipseStart;
    this.paused = reduced || saved !== undefined;
  }
  async init() {
    try {
      await preload();
      this.geometry = shadowGeometry(this.time);
    } catch {
      this.failed = true;
    }
    this.changed();
  }
  private until?: number;
  get speed() {
    return this.until ? shadowSpeed : eclipseRate;
  }
  get stop() {
    if (!this.geometry || this.loading || this.terrainFailed) return;
    return this.crater ? 'shadow-tycho' : 'shadow-' + this.view.perspective;
  }
  visit(stop: ShadowStop, restart = false) {
    if (restart) this.seek(maximum, true);
    this.notes = false;
    const side = shadowSide(stop);
    if (side === 'tycho') void this.land();
    else this.show(side);
  }
  demonstrate(demo: string) {
    const run = shadowRun(demo);
    if (!run || !this.geometry) return;
    this.until = run.end;
    this.time = run.start;
    this.geometry = shadowGeometry(this.time);
    this.paused = false;
    this.changed();
    return runningShadow;
  }
  tick(dt: number) {
    if (!this.geometry || this.paused) return;
    const before = this.phase;
    const end = this.until ?? eclipseEnd;
    this.time = Math.min(end, this.time + Math.min(dt, 0.1) * 1000 * this.speed);
    this.geometry = shadowGeometry(this.time);
    this.paused = this.time === end;
    if (this.paused) this.until = undefined;
    if (this.paused || before !== this.phase) this.changed();
  }
  seek(time: number, paused: boolean) {
    this.until = undefined;
    this.time = this.view.instant(time);
    if (this.geometry) this.geometry = shadowGeometry(this.time);
    this.paused = paused;
    this.changed();
  }
  drag(yaw: number, pitch: number) {
    if (this.crater || this.view.perspective === 'earth') return;
    this.target = yaw;
    this.pitch = pitch;
    this.view.turn(yaw + pitch);
  }
  magnify(s: number) {
    if (!this.crater) this.zoom = Math.min(1.55, Math.max(0.55, s));
  }
  show(side: 'earth' | 'space') {
    this.crater = this.loading = this.terrainFailed = false;
    this.view.perspective = side;
    this.changed();
  }
  private loadId = 0;
  async land() {
    if (!this.virtual || this.loading || this.crater) return;
    const id = ++this.loadId;
    this.loading = true;
    this.terrainFailed = false;
    this.changed();
    try {
      await loadTycho();
      if (id === this.loadId && this.loading && this.virtual) this.crater = true;
    } catch {
      if (id === this.loadId && this.loading) this.terrainFailed = true;
    }
    if (id === this.loadId) {
      this.loading = false;
      this.changed();
    }
  }
  get note() {
    if (this.failed) return 'Eclipse unavailable. Go back and try again.';
    if (this.terrainFailed) return 'Tycho terrain unavailable. Try again or keep watching here.';
    if (this.loading) return 'Loading Tycho…';
    if (!this.notes) return;
    return this.crater
      ? 'Tycho · Measured relief, illustrated surface and atmospheric glow. Sun, Earth and their separation enlarged together 8×. Look up.'
      : '14 March 2025 · ' +
          this.phase +
          ' · ' +
          (this.paused ? new Date(this.time).toISOString().slice(11, 16) + ' UTC' : this.speed + '×') +
          '. Amber marks full shadow, blue partial shadow. Shortened distance, illustrative colors. LRO and NASA Black Marble.';
  }
  brief() {
    return (
      'Lunar eclipse replay, 14 March 2025. ' +
      this.phase +
      ' across the Moon. ' +
      (this.paused ? 'Paused' : 'Playing at ' + this.speed + '×') +
      ' at ' +
      new Date(this.time).toISOString() +
      '. ' +
      (this.crater
        ? 'Looking up from Tycho. Local coverage differs from whole-Moon totality. Angular sizes and separation enlarged 8×.'
        : this.view.perspective === 'earth'
          ? 'Moon seen from Earth.'
          : 'Spatial model. Select the Moon for a view from Earth.') +
      ' Offer “show me totality”, “show me the eclipse from space” or “show me the Moon from Earth”. ' +
      (this.virtual ? 'Offer “show me the eclipse from Tycho”.' : 'Tycho requires VR.') +
      ' ' +
      shadowBrief
    );
  }
  command(s: string, back: () => unknown) {
    const side = shadowRequest(s);
    const q = s
      .trim()
      .toLowerCase()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:stella,? )?(?:please )?/, '');
    if (side === 'tycho') {
      if (!this.virtual) return 'Choose VR before visiting Tycho.';
      void this.land();
      return this.crater ? this.brief() : 'Loading Tycho. Wait for confirmation.';
    }
    if (side) this.show(side);
    else if (/^(?:show me |jump to |skip to )?(?:maximum eclipse|totality)$/.test(q))
      this.seek(maximum, true);
    else if (/^(?:replay|restart)(?: the (?:lunar )?eclipse)?$/.test(q)) this.seek(eclipseStart, false);
    else if (/^(?:pause|play|resume)(?: the (?:lunar )?eclipse)?$/.test(q)) {
      if (this.time === eclipseEnd && !q.startsWith('pause')) this.seek(eclipseStart, false);
      else {
        this.paused = q.startsWith('pause');
        this.changed();
      }
    } else if (/^(?:go )?back$/.test(q)) {
      back();
      return 'Stepping back.';
    } else return;
    return this.brief();
  }
}
