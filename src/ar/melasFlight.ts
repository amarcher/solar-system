import { Vector2, Vector3 } from 'three';
import { parallel } from '../features/pilot/melas';
import { readings, summitMarks, type Relief } from './melasModel';

// Same north-first grid and standard parallel as the tabletop. Local axes
// are east, up, south, in metres. The miniature uses one scale on all axes.
export const row = 463.0576672;
export const col = row * parallel();
export const metresPerUnit = 200;
export function altitude(grid: DataView, x: number, z: number) {
  return grid.getInt16(2 * ((128 + z) * 768 + 128 + x));
}

// Interpolate on the same triangle diagonal as the ground mesh.
export function floorAt(grid: DataView, x: number, z: number, col = row * parallel()) {
  const u = x / col,
    v = z / row,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const h00 = altitude(grid, i, j),
    h10 = altitude(grid, i + 1, j),
    h01 = altitude(grid, i, j + 1),
    h11 = altitude(grid, i + 1, j + 1);
  return a + b <= 1
    ? h00 + (h10 - h00) * a + (h01 - h00) * b
    : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
function site(index: number, col: number) {
  return new Vector3((index % 256) * col, 0, Math.floor(index / 256) * row);
}
// A first view from the low side of the escarpment. Visitors can replace
// the pair on the map, even after returning from this suggested flight.
export function suggestedCrossing(view: Relief): Relief {
  if (view.region === 'olympus')
    return {
      ...view,
      marks: summitMarks(),
    };
  return {
    ...view,
    marks: [
      [112, 123],
      [67, 79],
    ].map(([x, z]) => new Vector2(x / 255, 1 - z / 191)),
  };
}
export type CanyonAction = 'enter' | 'go' | 'hold' | 'restart' | 'back' | 'read';
export function canyonRequest(text: string, inside: boolean): CanyonAction | undefined {
  const q = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you|i) )?(?:please )?/, '');
  if (!inside && /^(?:enter|visit|fly through) (?:the )?(?:canyon|caldera)$/.test(q)) return 'enter';
  if (/^(?:fly|follow|start|take) (?:this|that|the|my|our) (?:route|path|flight)$/.test(q))
    return inside ? 'go' : 'enter';
  if (!inside) return;
  if (/^(?:fly|fly forward|start flying|continue|resume|keep flying|play)$/.test(q)) return 'go';
  if (/^(?:pause|hover|hold|stop|stop flying|hold position)$/.test(q)) return 'hold';
  if (/^(?:restart|start over|back to the start|replay|fly again)$/.test(q)) return 'restart';
  if (/^(?:go )?back(?: to (?:the )?(?:map|model|relief))?$/.test(q)) return 'back';
  if (
    /^(?:how (?:high|far) (?:are we|am i)|where are we|is (?:this|the terrain) real|how much farther)$/.test(
      q,
    )
  )
    return 'read';
}

export class MelasFlight {
  readonly col: number;
  readonly olympus: boolean;
  readonly eye = new Vector3();
  readonly anchor: Vector3;
  readonly start: Vector3;
  readonly end: Vector3;
  readonly length: number;
  readonly yaw: number;
  readonly grid: DataView;
  readonly path: number[];
  distance = 0;
  moving = false;
  speed = 0;
  constructor(view: Relief, anchor: Vector3, forward: Vector3) {
    this.anchor = anchor;
    const [a, b] = readings(view);
    if (!view.grid || !a || !b || a.index === b.index) throw Error('Select two different sites');
    this.grid = view.grid;
    this.olympus = view.region === 'olympus';
    const col = (this.col = row * parallel(view.region));
    this.start = site(a.index, col);
    this.end = site(b.index, col);
    this.length = this.start.distanceTo(this.end);
    this.yaw =
      Math.atan2(-forward.x, -forward.z) + Math.atan2(this.end.x - this.start.x, this.start.z - this.end.z);
    // Look ahead and behind for high ground, then smooth the clearance
    // envelope. Never turn the headset or pitch the horizon with the slope.
    const steps = Math.ceil(this.length / 100);
    const probe = new Vector3();
    const high = Array.from({ length: steps + 1 }, (_, i) => {
      const { x, z } = probe.lerpVectors(this.start, this.end, i / steps);
      const u = Math.floor(x / col),
        v = Math.floor(z / row);
      let top = -Infinity;
      for (let j = v - 1; j <= v + 2; j++)
        for (let k = u - 1; k <= u + 2; k++) top = Math.max(top, altitude(this.grid, k, j));
      return top + 500;
    });
    const envelope = high.map((h, i) => {
      for (let j = Math.max(0, i - 90); j <= Math.min(steps, i + 90); j++)
        h = Math.max(h, high[j] - Math.abs(j - i) * 42);
      return h;
    });
    this.path = envelope.map((_, i) => {
      let h = 0;
      for (let j = -10; j <= 10; j++) h += envelope[Math.min(steps, Math.max(0, i + j))];
      return h / 21 + 220;
    });
    this.place();
  }
  private place() {
    const t = this.distance / this.length;
    this.eye.lerpVectors(this.start, this.end, t);
    const at = t * (this.path.length - 1),
      i = Math.min(this.path.length - 2, Math.floor(at));
    this.eye.y = this.path[i] + (at - i) * (this.path[i + 1] - this.path[i]);
  }
  get arrived() {
    return this.distance >= this.length;
  }
  command(action: CanyonAction) {
    if (action === 'read') return;
    if (action === 'restart' || (action === 'go' && this.arrived)) {
      this.distance = 0;
      this.place();
    }
    this.moving = action === 'go';
    if (!this.moving) this.speed = 0;
  }
  advance(dt: number) {
    if (!this.moving) return false;
    const step = Math.min(0.05, dt);
    const cruise = Math.min(1300, this.length / 5);
    this.speed = Math.min(
      cruise,
      this.speed + step * cruise * 0.65,
      Math.sqrt(1.3 * cruise * (this.length - this.distance)),
    );
    this.distance = Math.min(this.length, this.distance + step * this.speed);
    this.place();
    if (!this.arrived) return false;
    this.command('hold');
    return true;
  }
  brief() {
    const clearance = this.eye.y - floorAt(this.grid, this.eye.x, this.eye.z, this.col);
    return (
      (this.olympus ? 'Olympus Mons summit on Mars. ' : 'Melas Chasma on Mars. ') +
      (this.arrived
        ? 'Hovering over the second pin.'
        : this.moving
          ? 'Flying toward the second pin.'
          : 'Hovering on the selected route.') +
      ' At this reading, about ' +
      Math.round(clearance / 10) * 10 +
      ' metres above the MOLA surface, ' +
      ((this.length - this.distance) / 1000).toFixed(2) +
      ' km remaining. The 1:200 model uses unexaggerated proportions. NASA MOLA gridded elevations include interpolation. Clouds, color, lighting and fine detail are illustrative. Offer “' +
      (this.moving ? 'hover' : this.arrived ? 'start over' : 'start flying') +
      '” or “back to the map”.'
    );
  }
}
