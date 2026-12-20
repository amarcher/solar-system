import { MathUtils, Spherical, Vector3 } from 'three';

const up = new Vector3(0, 1, 0);
const ease = MathUtils.smootherstep;

// Hold the departure globe on the way out, pass the center of the
// frame to the destination at chart scale, then close on its live position.
// All distances are rendered scene units, never actual travel distances.
export class HomeFlight {
  readonly from: string;
  readonly eye = new Vector3();
  readonly target = new Vector3();
  readonly end = new Spherical();
  private readonly start = new Spherical();
  private elapsed = 0;
  private turn = 0;
  private latitude = 0;
  aspect = 0;
  progress = 0;
  reveal = 0;

  constructor(from: string, offset: Vector3) {
    this.from = from;
    this.start.setFromVector3(offset);
  }

  aim(offset: Vector3) {
    this.end.setFromVector3(offset);
    const turn = this.end.theta - this.start.theta;
    this.turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    // Stay above or below the ecliptic while crossing the system. A
    // grazing path could fly through a globe or align the two silhouettes.
    this.latitude = (this.start.phi + this.end.phi > Math.PI ? -1 : 1) * 0.85;
  }

  advance(delta: number, a: Vector3, b: Vector3, halfFov: number, rotation = 0) {
    this.elapsed += MathUtils.clamp(delta, 0, 1 / 24);
    const t = (this.progress = Math.min(1, this.elapsed / 2.4));
    const pan = ease(t, 0.3, 0.7);
    this.reveal = ease(t, 0.13, 0.38) * (1 - ease(t, 0.62, 0.87));
    const turn = ease(t, 0, 1);
    const lift = ease(t, 0, 0.45) * (1 - ease(t, 0.55, 1));
    const yaw = this.start.theta + this.turn * turn + rotation * turn;
    const phi = MathUtils.lerp(
      MathUtils.lerp(this.start.phi, this.end.phi, turn),
      Math.PI / 2 - this.latitude,
      lift,
    );
    // At peak range the entire segment fits in the narrower side of
    // the frustum, even for a phone in portrait. Ease magnification in
    // log space so the small Earth is not lost on the first frame.
    const wide = Math.max(this.start.radius, this.end.radius, (0.66 * a.distanceTo(b)) / Math.sin(halfFov));
    const near = t < 0.5 ? this.start.radius : this.end.radius;
    const radius = near * (wide / near) ** lift;
    this.target.copy(a).lerp(b, pan);
    this.eye
      .set(0, Math.cos(phi), Math.sin(phi))
      .applyAxisAngle(up, yaw)
      .multiplyScalar(radius)
      .add(this.target);
  }
}
