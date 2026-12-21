import { MathUtils } from 'three';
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
  if (buffer.byteLength !== samples * (3 + frames)) throw Error('Incomplete Mercury relief');
  return {
    height: new Int16Array(buffer, 0, samples),
    cold: new Uint8Array(buffer, 2 * samples, samples),
    light: new Uint8Array(buffer, 3 * samples),
  };
}
export function polarSun(angle: number) {
  const t = (angle * Math.PI) / 180,
    lat = (85.77 * Math.PI) / 180;
  return {
    east: -Math.sin(t),
    up: Math.cos(t) * Math.cos(lat),
    south: Math.cos(t) * Math.sin(lat),
    frame: (frames * (1 + angle / 360)) % frames,
  };
}
export class PolarDay {
  angle = -55;
  cold = true;
  failed = false;
  tick(dt: number) {
    this.angle = MathUtils.clamp(this.angle + Math.min(dt, 0.1) * 6, -90, 90);
    return this.angle === 90;
  }
  get phase() {
    return this.angle === 0
      ? 'Local noon'
      : this.angle === 90
        ? 'Sunset'
        : this.angle < 0
          ? 'Morning'
          : 'Afternoon';
  }
}
