import { MathUtils } from 'three';
export const moonRoute = '/planets/earth/moons/moon';
export const shackletonTitle = 'Shackleton crater';
export const shackletonStory =
  'At the lunar south pole the Sun skims the horizon. Follow the light around Shackleton’s rim. Which parts of the floor never see it?';
export const shackletonCredit =
  'LRO laser terrain at 200 m spacing, true proportions. Simulated sunlight at 1.5° elevation. Three Earth days span about 37° in a mean 29.53-day lunar solar cycle. Blue marks shadow in all 96 samples. Surface detail, fill light, Sun size and speed are illustrative. The model cannot locate ice or predict a landing site.';
export const polarTitle = 'Ice on Mercury';
export const polarSource = 'https://science.nasa.gov/photojournal/in-prokofievs-shadow/';
export const altimeterSource =
  'https://pds-geosciences.wustl.edu/messenger/mess-e_v_h-mla-3_4-cdr_rdr-data-v2/messmla_2101/gdr/img/';
export const polarStory =
  'At Prokofiev, near Mercury’s north pole, even the midday Sun barely clears the horizon. A crater wall can keep part of the floor in permanent shadow. MESSENGER found evidence of exposed water ice here.';
export const polarCredit =
  'Blue marks areas that get no direct sun in our model, not measured ice. MESSENGER laser heights are interpolated. Relief is exaggerated 4×. Sun size, ambient light, surface detail and speed are illustrative.';
export const size = 321,
  frames = 96,
  samples = size * size;
export function readPolar(buffer: ArrayBuffer) {
  if (buffer.byteLength !== samples * (3 + frames)) throw Error('Incomplete polar relief');
  return {
    height: new Int16Array(buffer, 0, samples),
    cold: new Uint8Array(buffer, 2 * samples, samples),
    light: new Uint8Array(buffer, 3 * samples),
  };
}
export function polarSun(angle: number, lunar = false) {
  const t = (angle * Math.PI) / 180,
    lat = (85.77 * Math.PI) / 180;
  if (lunar) {
    const elevation = Math.PI / 120;
    return {
      east: Math.sin(t) * Math.cos(elevation),
      up: Math.sin(elevation),
      south: -Math.cos(t) * Math.cos(elevation),
      frame: (frames * (1 + angle / 360)) % frames,
    };
  }
  return {
    east: -Math.sin(t),
    up: Math.cos(t) * Math.cos(lat),
    south: Math.cos(t) * Math.sin(lat),
    frame: (frames * (1 + angle / 360)) % frames,
  };
}
// Mean synodic cycle, not a date-specific solar ephemeris.
// https://science.nasa.gov/svs/100-lunar-days-parts-i-and-ii-3/
export const threeDayTurn = 360 * 3 / 29.53;
export class PolarDay {
  interval?: { start: number; progress: number };
  get comparisonLabel() {
    return this.interval ? 'Restore starting light' : 'Show three days of sunlight';
  }
  compare(reduced: boolean) {
    this.interval = { start: this.angle, progress: 0 };
    if (reduced) this.advance(1);
  }
  private advance(step: number) {
    const interval = this.interval!;
    interval.progress = Math.min(1, interval.progress + step);
    this.angle = MathUtils.euclideanModulo(interval.start + interval.progress * threeDayTurn + 180, 360) - 180;
    return interval.progress === 1;
  }
  angle = -55;
  cold: boolean;
  readonly limit: number;
  constructor(lunar = false) {
    this.limit = lunar ? 180 : 90;
    if (lunar) this.angle = -180;
    this.cold = !lunar;
  }
  get toggleLabel() {
    return (this.cold ? 'Hide ' : 'Show ') + (this.limit === 180 ? 'persistent shadows' : 'cold traps');
  }
  failed = false;
  tick(dt: number) {
    if (this.interval) return this.advance(Math.min(dt, 0.1) / 5);
    this.angle = MathUtils.clamp(this.angle + (Math.min(dt, 0.1) * this.limit) / 15, -this.limit, this.limit);
    return this.angle === this.limit;
  }
  get phase() {
    if (this.limit === 180) return this.angle === 180 ? 'Sweep complete' : 'Polar sunlight';
    return this.angle === 0
      ? 'Local noon'
      : this.angle === 90
        ? 'Sunset'
        : this.angle < 0
          ? 'Morning'
          : 'Afternoon';
  }
}
