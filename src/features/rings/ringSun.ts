import { Vector3, MathUtils } from 'three';
import { ringFrames, saturnBands } from '../../data/ringBands';

import { polarRadius } from './rain';

export const entrySun = new Vector3(-0.929, 0.318, 0.188).normalize();
const start = Math.atan2(-entrySun.x, -entrySun.z);
const horizontal = Math.hypot(entrySun.x, entrySun.z);
const sineRadius = ringFrames.saturn.radius / saturnBands['Encke Gap'][0];
export const shadowCredit =
  'We compare two places along the same orbit at one season. The Sun and atmospheric glow are enlarged. We brighten the reflected light to keep the ice visible and widen the transition into shadow. The timing is illustrative.';
export const shadowSource = 'https://science.nasa.gov/image-article/apod-2012-december-22-saturn-at-night/';

// In the local frame Saturn is on -Z. Scale the polar coordinate to
// convert the oblate planet into a sphere before testing the solar ray.
export function solarClearance(sun: Vector3) {
  if (sun.z >= 0) return 1 - sineRadius;
  const lateral = Math.hypot(sun.x, sun.y / polarRadius);
  return lateral / Math.hypot(lateral, sun.z) - sineRadius;
}

export class RingSun {
  readonly direction = entrySun.clone();
  shadow = false;
  phase = 0;
  light = 1;
  get label() {
    return this.shadow ? 'Restore sunlight' : 'Enter Saturn’s shadow';
  }
  get moving() {
    return this.phase !== Number(this.shadow);
  }
  status(paused = false) {
    if (paused && this.moving) return 'The lighting comparison is paused. Say “resume” to continue.';
    if (this.moving) return this.shadow ? 'Moving toward Saturn’s shadow.' : 'Returning to sunlight.';
    return this.shadow ? 'Saturn is blocking the Sun from the nearby ice.' : 'The nearby ice is in sunlight.';
  }
  advance(seconds: number, instant: boolean) {
    if (!this.moving) return;
    const goal = Number(this.shadow);
    this.phase = instant
      ? goal
      : MathUtils.clamp(this.phase + (Math.sign(goal - this.phase) * seconds) / 6, 0, 1);
    // Ease into a stop just inside the limb so the backlit atmosphere
    // remains visible. Leave the local drift clock and head pose alone.
    const azimuth = MathUtils.lerp(start, 0.19, MathUtils.smoothstep(this.phase, 0, 1));
    this.direction.set(-horizontal * Math.sin(azimuth), entrySun.y, -horizontal * Math.cos(azimuth));
    this.light = MathUtils.smoothstep(solarClearance(this.direction), -0.018, 0.018);
  }
}
