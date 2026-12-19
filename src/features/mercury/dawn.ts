import { MathUtils } from 'three';
import { terrainSource } from '../pilot/rockyWorld';

export const title = 'Double sunrise on Mercury';
export const route = '/planets/mercury';
export const source = 'https://science.nasa.gov/mercury/facts/';
export const elements = 'https://ssd.jpl.nasa.gov/planets/approx_pos.html';
export const hint =
  'Offer “Show me the double sunrise on Mercury”. In the scene, try “make the orbit circular” or “show the second sunrise”.';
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
export function requestDawn(m: string, atMercury = false) {
  const q = clean(m);
  const match = q.match(
    /^(?:show(?: me| us)?|watch|see|play|visit|take (?:me|us) to|open) (?:the )?(mercury['’]s )?(double sunrise|sunrise|sun rise twice|sun rising twice|double dawn)( on mercury| from mercury)?$/,
  );
  return !!match && (atMercury || !!match[1] || !!match[3] || match[2].startsWith('double'));
}
export class Dawn {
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
  get phase() {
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
    this.day = Math.min(end, this.day + Math.min(0.1, dt) * 0.625);
    if (this.day === end) this.paused = true;
    if (this.paused || this.phase !== prev) this.changed();
  }
  seek(day: number) {
    this.paused = true;
    this.day = MathUtils.clamp(day, start, end);
    this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target += ((yaw - this.target) * 0.18) / this.zoom;
    this.pitch = MathUtils.clamp(this.pitch + ((pitch - this.pitch) * 0.18) / this.zoom, -1.56, 1.56);
  }
  magnify(z: number) {
    this.zoom = MathUtils.clamp(z, 0.16, 3.5);
  }
  center() {
    this.pitch = this.circular ? Math.max(-0.022, solar(this.day, true).altitude - 0.022) : -0.022;
    this.target = 0;
    this.zoom = 1;
  }
  replay() {
    this.day = start;
    this.paused = false;
    this.center();
    this.changed();
  }
  compare() {
    this.circular = !this.circular;
    this.changed();
  }
  brief() {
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
    if (/^(?:back|go back|back to mercury|return to orbit)$/.test(q)) {
      back();
      return 'Returning to Mercury.';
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
