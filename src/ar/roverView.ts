import { singingCredit, singingSource } from '../features/curiosity/singing';
import { Vector2 } from 'three';
import { Panorama, frame, source, type Motion, type Pose } from '../features/curiosity/mars';

export const roverImage = {
  instrument: 'mastcam',
  label: 'Curiosity · Mars',
  src: '/scenes/curiosity/preview.webp',
  credit: 'NASA/JPL-Caltech/MSSS · PIA26807 · Curiosity Mastcam · Colors adjusted for Earth daylight',
  source,
} as const;

export const singingImage = {
  instrument: 'mastcam',
  label: 'Perseverance · Mars',
  src: '/scenes/perseverance/preview.webp',
  credit: singingCredit + ' · Mastcam-Z · Enhanced color · Audio NASA/JPL-Caltech · Jezero 2021',
  source: singingSource,
} as const;

export const aspect = 2.1;
export class RoverView extends Panorama {
  pose = this.frame(this.home, aspect);
  private start = this.pose;
  private grip = new Vector2();
  private motion?: { from: ReturnType<typeof frame>; to: ReturnType<typeof frame>; elapsed: number };

  go(action: Motion, instant: boolean) {
    this.seek(this.destination(action, this.pose, aspect), instant);
  }
  private seek(p: Pose, instant: boolean) {
    const to = this.frame(p, aspect);
    if (instant) {
      this.motion = undefined;
      this.pose = to;
    } else this.motion = { from: this.pose, to, elapsed: 0 };
  }
  advance(dt: number) {
    const move = this.motion;
    if (!move) return;
    move.elapsed += Math.min(dt, 0.06);
    const t = Math.min(1, move.elapsed / 0.85);
    const u = t * t * (3 - 2 * t);
    const { from, to } = move;
    this.pose = this.frame(
      {
        x: from.x + (to.x - from.x) * u,
        y: from.y + (to.y - from.y) * u,
        zoom: from.zoom * (to.zoom / from.zoom) ** u,
      },
      aspect,
    );
    if (t === 1) {
      this.pose = to;
      this.motion = undefined;
    }
  }
  press(point: Vector2) {
    this.motion = undefined;
    this.grip.copy(point);
    this.start = this.pose;
  }
  drag(point: Vector2) {
    const { x, y, w, h, zoom } = this.start;
    this.pose = this.frame(
      { x: x + (this.grip.x - point.x) * w, y: y + (point.y - this.grip.y) * h, zoom },
      aspect,
    );
  }
  tap(point: Vector2, instant: boolean) {
    const { x, y, w, h, zoom } = this.pose;
    this.seek(
      { x: x + (point.x - 0.5) * w, y: y + (0.5 - point.y) * h, zoom: zoom > 4 ? 1 : zoom * 2.25 },
      instant,
    );
  }
}
