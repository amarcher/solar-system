import { shackletonStory, shackletonCredit, PolarDay, polarStory, polarCredit, polarTitle } from './polar';
import { MathUtils } from 'three';
import { terrainSource } from '../pilot/rockyWorld';

export const title = 'Double sunrise on Mercury';
export const route = '/planets/mercury';
export const source = 'https://science.nasa.gov/mercury/facts/';
export const elements = 'https://ssd.jpl.nasa.gov/planets/approx_pos.html';
export const hint =
  'Offer “Show me the double sunrise on Mercury” or “Show me ice on Mercury”. In the scene, try “make the orbit circular” or “show the second sunrise”.';
export const credit =
  'Artist’s reconstruction near 89.31° E on the equator. Local craters, exposure, sunlight and glare are illustrative. Idealized orbit, zero tilt and a compressed clock. No calendar date is implied.';
export const explanation =
  'Mercury turns three times in two orbits. Near its closest pass, its orbital motion briefly outruns its spin. Watch the Sun peek out, slip back and rise again. Try a circular orbit at the same spin rate.';
export const start = -8.5,
  end = 11.5;
export const longitude = 89.3125;
const rad = Math.PI / 180;
// Equatorial observer. Choose the perihelion with 180° E facing the Sun.
// JPL mean elements at J2000. Three sidereal turns per two revolutions.
export function solar(day: number, circular = false) {
  const mean = (2 * Math.PI * day) / 87.969;
  const e = circular ? 0 : 0.20563593;
  let eccentric = mean;
  for (let i = 0; i < 5; i++)
    eccentric -= (eccentric - e * Math.sin(eccentric) - mean) / (1 - e * Math.cos(eccentric));
  const distance = 0.38709927 * (1 - e * Math.cos(eccentric));
  const anomaly = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(eccentric), Math.cos(eccentric) - e);
  const altitude = 1.5 * mean - anomaly + (longitude - 90) * rad;
  const radius = Math.asin(695700 / (149597870.7 * distance));
  const falling = Math.sqrt(1 - e * e) / (1 - e * Math.cos(eccentric)) ** 2 > 1.5;
  return { altitude, radius, distance, falling };
}
function clean(m: string) {
  return m
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
}
export function requestShackleton(message: string, atMoon = false) {
  const target = clean(message).match(
    /^(?:show(?: me| us)?|watch|see|visit|explore|take (?:me|us) to|open|go to|find) (?:the )?(.+)$/,
  )?.[1];
  return (
    !!target &&
    (/^(?:shackleton(?: crater)?(?: on the moon)?|(?:lunar|moon['’]s) south pole|south pole of the moon)$/.test(
      target,
    ) ||
      (atMoon && target === 'south pole'))
  );
}
export function requestIce(m: string, atMercury = false) {
  const q = clean(m);
  const match = q.match(
    /^(?:show(?: me| us)?|watch|see|visit|explore|take (?:me|us) to|open|go to|find) (?:the )?(mercury['’]s )?((?:polar |water )?ice|north pole|prokofiev(?: crater)?|permanent shadow|cold traps?)(?: (on mercury|at mercury['’]s north pole))?$/,
  );
  return !!match && (atMercury || !!match[1] || !!match[3] || match[2].startsWith('prokofiev'));
}
export function requestDawn(m: string, atMercury = false) {
  const q = clean(m);
  const match = q.match(
    /^(?:show(?: me| us)?|watch|see|play|visit|take (?:me|us) to|open) (?:the )?(mercury['’]s )?(double sunrise|sunrise|sun rise twice|sun rising twice|double dawn)( on mercury| from mercury)?$/,
  );
  return !!match && (atMercury || !!match[1] || !!match[3] || match[2].startsWith('double'));
}
export class Dawn {
  polar?: PolarDay;
  private saved?: { pitch: number; target: number; zoom: number; paused: boolean; scope: boolean };
  readonly reduced: boolean;
  day = start;
  circular = false;
  notes = false;
  scope = false;
  room = false;
  headset = false;
  paused: boolean;
  loaded = false;
  target = 0;
  pitch = -0.022;
  zoom = 1;
  readonly lunar: boolean;
  constructor(reduced: boolean, lunar = false) {
    this.lunar = lunar;
    this.reduced = reduced;
    this.paused = reduced;
    if (lunar) this.changeSite(true);
  }
  private listeners = new Set<() => void>();
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  changeSite(ice: boolean) {
    if ((!ice && this.lunar) || ice === !!this.polar) return;
    if (ice) {
      const { pitch, target, zoom, paused, scope } = this;
      this.saved = { pitch, target, zoom, paused, scope };
      this.polar = new PolarDay(this.lunar);
      this.scope = false;
      this.paused = this.reduced;
      this.center();
    } else {
      this.polar = undefined;
      Object.assign(this, this.saved);
      if (this.room) this.scope = false;
      this.saved = undefined;
    }
    this.loaded = false;
    this.notes = false;
    this.changed();
  }
  get phase() {
    if (this.polar) return this.polar.phase;
    return this.circular
      ? 'Circular orbit'
      : solar(this.day).falling
        ? 'Sun moving back'
        : this.day < 0
          ? 'First sunrise'
          : 'Second sunrise';
  }
  snapshot = () =>
    [
      this.loaded,
      this.polar?.cold,
      this.polar?.interval?.start,
      this.polar?.failed,
      this.paused ? this.polar?.angle : undefined,
      this.room,
      this.scope,
      this.phase,
      this.paused,
      this.notes,
      this.day === end,
      this.paused ? this.day : 0,
    ].join('/');
  changed() {
    this.listeners.forEach((cb) => cb());
  }
  ready() {
    this.loaded = true;
    this.changed();
  }
  tick(dt: number) {
    if (!this.loaded || this.paused) return;
    const prev = this.phase;
    if (this.polar) {
      this.paused = this.polar.tick(dt);
      if (this.paused || this.phase !== prev) this.changed();
      return;
    }
    this.day = Math.min(end, this.day + Math.min(0.1, dt) * 0.625);
    if (this.day === end) this.paused = true;
    if (this.paused || this.phase !== prev) this.changed();
  }
  seek(day: number) {
    this.paused = true;
    if (this.polar) {
      this.polar.interval = undefined;
      this.polar.angle = MathUtils.clamp(day, -this.polar.limit, this.polar.limit);
    }
    else this.day = MathUtils.clamp(day, start, end);
    this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    if (this.polar) {
      this.target = yaw;
      this.pitch = MathUtils.clamp(pitch, 0.12, Math.PI / 2);
      return;
    }
    this.target += ((yaw - this.target) * 0.18) / this.zoom;
    this.pitch = MathUtils.clamp(this.pitch + ((pitch - this.pitch) * 0.18) / this.zoom, -1.56, 1.56);
  }
  magnify(z: number) {
    this.zoom = this.polar
      ? MathUtils.clamp(z, 0.65, this.headset ? 1.22 : 3)
      : MathUtils.clamp(z, 0.16, 3.5);
  }
  center() {
    if (this.polar) {
      this.pitch = 0.84;
      this.target = 0.32;
      this.zoom = 1;
      return;
    }
    this.pitch = this.circular ? Math.max(-0.022, solar(this.day, true).altitude - 0.022) : -0.022;
    this.target = 0;
    this.zoom = 1;
  }
  replay() {
    if (this.polar) {
      this.polar.interval = undefined;
      this.polar.angle = -this.polar.limit;
    }
    else this.day = start;
    this.paused = false;
    this.center();
    this.changed();
  }
  compare() {
    this.circular = !this.circular;
    this.changed();
  }
  brief() {
    if (this.lunar && this.polar) {
      const status = this.polar.failed
        ? 'Terrain unavailable. Preview only.'
        : !this.loaded
          ? 'Loading terrain.'
          : (this.paused ? 'Paused. ' : 'Playing. ') +
            (this.polar.cold ? 'Shadow overlay on.' : 'Overlay off.');
      return (
        '[Shackleton crater] ' +
        status +
        (this.polar.interval
          ? (this.polar.interval.progress === 1 ? ' Three Earth days later.' : ' Comparing three Earth days.') +
            ' The gold arc traces sunlight from the starting point. Say “restore starting light” to compare.'
          : ' Try “show three days of sunlight”.') +
        ' ' +
        shackletonStory +
        ' ' +
        shackletonCredit +
        ' Offer “show persistent shadows”, “pause”, “replay” or “go back”.'
      );
    }
    if (this.polar)
      return (
        '[' +
        polarTitle +
        '] ' +
        (this.polar.failed
          ? 'Terrain unavailable. Offer “show the double sunrise”.'
          : !this.loaded
            ? 'Loading Prokofiev.'
            : this.phase +
              (this.paused ? ' paused. ' : ' playing. ') +
              (this.polar.cold ? 'Cold traps highlighted. ' : 'Overlay hidden. ')) +
        polarStory +
        ' ' +
        polarCredit +
        ' The Sun sweeps east to west through daylight at uniform hour angle. Offer “show noon”, “hide the cold traps”, “replay” or “show the double sunrise”.'
      );
    return (
      '[' +
      title +
      '] ' +
      (this.loaded ? this.phase + (this.paused ? ' paused.' : ' playing.') : 'Loading terrain.') +
      ' ' +
      (this.circular ? 'What-if circular orbit. The Sun only rises once.' : 'Mercury’s elliptical orbit.') +
      ' ' +
      explanation +
      ' ' +
      credit +
      ' ' +
      terrainSource('mercury') +
      (this.room
        ? ' A magnified view is in the room. The visitor can choose Go to space.'
        : this.headset
          ? this.scope
            ? ' Telescope open.'
            : ' Offer “open the telescope”.'
          : '') +
      ' Say “replay”, “pause”, “show the first sunrise”, “show the second sunrise”, “restore the real orbit” or “go back”.'
    );
  }
  command(message: string, back: () => void) {
    const q = clean(message);
    if (
      /^(?:back|go back|return to orbit)$/.test(q) ||
      q === (this.lunar ? 'back to the moon' : 'back to mercury')
    ) {
      back();
      return this.lunar ? 'Returning to the Moon.' : 'Returning to Mercury.';
    }
    if (requestIce(message, true) && !this.polar) {
      this.changeSite(true);
      return this.brief();
    }
    if (this.polar) {
      if (!this.lunar && requestDawn(message, true)) {
        this.changeSite(false);
        return this.brief();
      }
      if (this.polar.failed) return this.brief();
      if (this.lunar && /^(?:(?:show(?: me| us)?|advance|skip ahead|play) )?(?:(?:3|three) (?:earth )?days|(?:72|seventy[- ]two) hours)(?: of sunlight| later)?$/.test(q)) {
        this.polar.compare(this.reduced);
        this.paused = this.reduced;
      } else if (this.lunar && this.polar.interval && /^(?:restore starting light|back to the start|show the starting light)$/.test(q)) {
        this.seek(this.polar.interval.start);
      } else if (/^(?:replay|restart)(?: the day)?$/.test(q)) this.replay();
      else if (/^(?:pause|stop)(?: motion)?$/.test(q)) this.paused = true;
      else if (/^(?:resume|play)(?: motion)?$/.test(q)) {
        if (this.polar.interval?.progress === 1) this.polar.interval = undefined;
        if (!this.polar.interval && this.polar.angle === this.polar.limit) this.replay();
        this.paused = false;
      } else if (
        /^(show(?: me)?|hide|highlight|clear) (?:the )?(?:(?:persistent |permanent )?shadows?)$/.test(q) ||
        (!this.lunar && /^(show(?: me)?|hide|highlight|clear) (?:the )?(?:ice|cold traps?)$/.test(q))
      )
        this.polar.cold = !/^(hide|clear)/.test(q);
      else if (!this.lunar && /^(?:show(?: me)?|go to) (?:local )?(noon|midday|sunset|morning)$/.test(q))
        this.seek(q.endsWith('morning') ? -60 : q.endsWith('sunset') ? 90 : 0);
      else if (/^(?:why|how|where|what|is |tell me)/.test(q)) return this.brief();
      else return;
      this.changed();
      return this.brief();
    }
    if (/^(?:replay|restart)(?: the (?:double )?sunrise)?$/.test(q)) this.replay();
    else if (/^(?:pause|stop)(?: motion| the sunrise)?$/.test(q)) this.paused = true;
    else if (/^(?:resume|play)(?: motion| the sunrise)?$/.test(q)) {
      if (this.day === end) this.replay();
      this.paused = false;
    } else if (/^(?:make (?:the|its) orbit circular|(?:try|show|use) (?:a |the )?circular orbit)$/.test(q))
      this.circular = true;
    else if (/^(?:restore|show|use) (?:the )?(?:real|elliptical|original) orbit$/.test(q))
      this.circular = false;
    else if (
      /^(?:show(?: me)?|go to) (?:the )?(?:first sunrise|second sunrise|reversal|perihelion)$/.test(q)
    ) {
      this.circular = false;
      this.center();
      this.seek(q.includes('first') ? -4.5 : q.includes('second') ? 9 : q.includes('reversal') ? 4 : 0);
    } else if (/^(?:find the sun|recenter|center the sun)$/.test(q)) this.center();
    else if (this.headset && !this.room && /^(?:open|close|show|hide) (?:the )?telescope$/.test(q))
      this.scope = /^(?:open|show)/.test(q);
    else if (/^(?:why|how) .*(?:rise|sun|back|orbit)/.test(q)) return this.brief();
    else return;
    this.changed();
    return this.brief();
  }
}
