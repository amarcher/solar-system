import { MathUtils, Matrix4, Quaternion, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { getMoonById } from '../../data/moons';
import { moonVisualRadius } from '../../utils/moonFraming';
import { configureLens } from '../visit/lens';
import { eyeHeight } from './relief';

export const riseLink = '/?scene=resonance&rise=europa';
export const riseLabel = 'Rise from Europa';
export const riseRequest = (text: string) =>
  /^(?:stella,? )?(?:(?:can|could|would) (?:we|you) |let['’]s |please )?(?:rise|lift off|launch|fly up|pull back) from (?:the (?:ice|surface) (?:of|on) )?europa(?: to (?:orbit|the resonant moons))?[.!?]?$/i.test(
    text.trim(),
  );
const north = new Vector3(0, 1, 0);
const radius = moonVisualRadius(getMoonById('europa')!.diameter);
const ease = MathUtils.smootherstep;
const mix = MathUtils.lerp;

// Work in the moving Jovian frame. The incoming camera is the live overview
// each frame, so the last part of the shot needs no cut or tracking handoff.
export class EuropaRise {
  elapsed = 0;
  private bearing?: number;
  private outward = new Vector3();
  private pole = new Vector3();
  private eye = new Vector3();
  private target = new Vector3();
  private orbit = new Vector3();
  private look = new Matrix4();
  private turn = new Quaternion();
  readonly duration: number;
  constructor(duration = 30) {
    this.duration = duration;
  }
  private exitSpeed = 0;
  release() {
    // Yield to a drag or pinch without cutting across the remaining distance.
    this.exitSpeed = Math.max(1, (this.duration * 0.79 - this.elapsed) / 2.4);
  }
  get progress() {
    return Math.min(1, this.elapsed / this.duration);
  }
  get ink() {
    return ease(this.progress, 0.41, 0.66);
  }
  frame(
    camera: PerspectiveCamera,
    lens: Vector2,
    center: Vector3,
    moon: Vector3,
    orientation: Quaternion,
    delta: number,
    paused = false,
  ) {
    this.elapsed += MathUtils.clamp(delta, 0, 0.1) * (this.exitSpeed || Number(!paused));
    const u = this.progress;
    if (u >= 0.79) return true;
    const { outward, pole, eye, target, orbit, look, turn } = this;
    outward.subVectors(moon, center).normalize();
    pole.copy(north).applyQuaternion(orientation);
    // Begin at the same body-fixed site as the default Europa landing.
    // Rise along the local vertical, then clear the north limb before
    // moving outward. The logarithmic lift gives the terrain time to recede.
    const lift = ease(u, 0.045, 0.51);
    const height = radius * eyeHeight('europa');
    const climb = radius * 0.003 * (Math.pow(1900, lift) - 1);
    const retreat = mix(-0.6, 1.02, MathUtils.smoothstep(climb, 0, 0.018));
    eye
      .copy(moon)
      .addScaledVector(outward, -0.6 * height + retreat * climb)
      .addScaledVector(pole, 0.8 * height + climb);
    const depart = ease(u, 0.45, 0.79);
    orbit.subVectors(camera.position, center);
    const start = eye.sub(center);
    const from = Math.atan2(start.x, start.z);
    const end = Math.atan2(orbit.x, orbit.z);
    const gap = end - from;
    // Unwrap the bearing across ±π so crossing the seam cannot reverse a turn.
    if (u <= 0.45) this.bearing = undefined;
    this.bearing = gap + 2 * Math.PI * Math.round(((this.bearing ?? 0) - gap) / (2 * Math.PI));
    const bearing = from + depart * this.bearing;
    const span = mix(Math.hypot(start.x, start.z), Math.hypot(orbit.x, orbit.z), depart);
    eye.set(span * Math.sin(bearing), mix(start.y, orbit.y, depart), span * Math.cos(bearing)).add(center);
    camera.position.copy(eye);
    // Keep ice in the lower third, then center Jupiter before the arcs appear.
    const horizon = 1 - ease(u, 0.41, 0.67);
    target.copy(center).addScaledVector(pole, -0.66 * horizon);
    turn.setFromRotationMatrix(look.lookAt(eye, target, pole.lerp(north, depart)));
    camera.quaternion.slerp(turn, 1 - ease(u, 0.59, 0.79));
    const wide = Math.min(1, camera.aspect);
    const lensBlend = 1 - ease(u, 0.23, 0.48);
    const fov = mix(104 + 65 * (1 - wide), camera.fov, ease(u, 0.32, 0.76));
    camera.fov = configureLens(lens, fov, camera.aspect, lensBlend);
    camera.near = mix(0.00004, camera.near, ease(u, 0.25, 0.5));
    camera.userData.groundId = lensBlend > 0 ? 'europa' : undefined;
    return false;
  }
}
