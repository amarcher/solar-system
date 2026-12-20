import { moonRuler, pairLayout, type DiameterPair } from '../../voice/diameterPair';

export const pullSeconds = 2.6;
const pause = .65;

// Both eyes, both bodies and the light marker sample one clock per frame.
// Normalize all coordinates by the larger body's radius.
export class DistanceFrame {
  readonly items;
  readonly ruler;
  readonly close;
  readonly far;
  readonly reverse;
  progress = 0;
  elapsed = 0;
  distance = 0;
  span = 0;
  fade = 0;
  pulse = 0;
  direction = 1;
  angle = 0;
  scale = 0;

  constructor(pair: DiameterPair) {
    this.items = pairLayout(pair);
    this.ruler = moonRuler(pair);
    this.close = this.items[1].x - this.items[0].x;
    this.far = this.ruler ? 2*this.ruler.widths : this.close;
    this.reverse = this.ruler?.planet === pair.b;
  }

  update(spaced:boolean, reduced:boolean, dt:number, width:number, height:number) {
    const target = spaced && this.ruler ? 1 : 0;
    const step = Math.min(dt,.08)/pullSeconds;
    this.progress = reduced ? target : target ? Math.min(1,this.progress+step) : Math.max(0,this.progress-step);
    const t = this.progress**2*(3-2*this.progress);
    const [a,b] = this.items;
    this.distance = this.close * Math.pow(this.far / this.close, t);
    a.x = (a.extent - b.extent - this.distance)/2;
    b.x = a.x + this.distance;
    this.span = (this.distance + a.extent + b.extent)/2;
    // Open along the long axis of a portrait viewport. Keep both globes upright.
    this.angle = width < height*.8 ? -Math.PI/2*t : 0;
    const x = Math.max(Math.abs(a.x*Math.cos(this.angle))+a.extent,Math.abs(b.x*Math.cos(this.angle))+b.extent);
    const y = Math.max(Math.abs(a.x*Math.sin(this.angle))+a.extent,Math.abs(b.x*Math.sin(this.angle))+b.extent);
    const rings = a.extent > a.radius || b.extent > b.radius;
    this.scale = Math.min(.84*width/x,(rings ? .74 : .56+.12*t)*height/y);
    this.fade = Math.max(0,(t-.45)/.55);
    if (this.progress < 1 || !this.ruler || reduced) {
      this.elapsed = 0;
      this.direction = 0;
      return;
    }
    const leg = this.ruler.seconds + pause;
    const phase = this.elapsed % (2*leg);
    const returning = phase >= leg;
    const u = Math.min(1, (phase % leg)/this.ruler.seconds);
    const left = returning === this.reverse;
    this.pulse = left ? u : 1-u;
    this.direction = u === 1 ? 0 : left ? 1 : -1;
    this.elapsed += dt;
  }
}
