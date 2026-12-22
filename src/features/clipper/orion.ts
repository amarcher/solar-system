import { MathUtils } from 'three';
import { Flyby, duration } from './model';
import { minuteSampler } from './minuteSampler';
import rows from './orion.json';

// Both flybys use the same ninety-minute transport. Guard the data boundary
// so a regenerated series cannot silently change its range.
if ((rows.length - 1) * 60 !== duration) throw new Error('Unexpected Orion encounter length');
const sample = minuteSampler(rows);
export const epoch = Date.UTC(2026, 3, 6, 22, 30);
export const moonRadius = 1737.4,
  earthRadius = 6371;
export function fromOrion(t: number) {
  const seconds = MathUtils.clamp(t, 0, duration);
  const craft = sample(seconds, 0);
  const earth = sample(seconds, 4).position.sub(craft.position);
  const moon = craft.position.negate();
  const altitude = moon.length() - moonRadius;
  const limb = moon.angleTo(earth) - Math.asin(moonRadius / moon.length());
  const angularRadius = Math.asin(earthRadius / earth.length());
  const sun = sample(seconds, 2).position.add(moon).normalize();
  const utc = new Date(epoch + Math.round(seconds) * 1000).toISOString().slice(11, 19);
  return { moon, earth, sun, altitude, limb, angularRadius, utc };
}

// Find the crossings of Earth's centre with a spherical Moon's apparent limb.
// These are geometric instants, not mission communications or shutter times.
function crossing(rising: boolean) {
  let a = rising ? duration / 2 : 0,
    b = rising ? duration : duration / 2;
  for (let i = 0; i < 25; i++) {
    const mid = (a + b) / 2;
    if (fromOrion(mid).limb < 0 === rising) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}
// Frame both crossings with a visible sliver of the sunlit hemisphere.
// The first bright part returns later than the first geometric contact.
export const setTime = crossing(false) - 32,
  riseTime = crossing(true) + 61;
export const orionOffer =
  'Offer “replay Earthset” to follow the simulated view from Orion through Earthrise.';
export function orionRequest(message: string, photo = false) {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could) (?:we|you) /, '')
    .replace(/^please /, '');
  return (
    /^(?:(?:play|replay|animate|watch) (?:the )?earth ?set|(?:show|watch|replay|play|see)(?: me| us)? (?:the )?(?:(?:artemis (?:ii|2|two)|orion) (?:lunar |moon )?flyby|earth ?set replay)|ride (?:with|aboard) orion)$/.test(
      q,
    ) ||
    (photo && /^(?:play|animate|replay)(?: (?:this|it|the flyby))?$/.test(q))
  );
}

export class OrionFlyby extends Flyby {
  override pan(dx: number, dy: number) {
    // Keep the tracked horizon within reach even after a long swipe.
    const sensitivity = .00032 / this.zoom;
    this.yaw = MathUtils.clamp(this.yaw - dx * sensitivity, -.035, .035);
    this.pitch = MathUtils.clamp(this.pitch - dy * sensitivity, -.035, .035);
  }
  override advance(dt: number) {
    if (!this.playing) return;
    // Slow down while the apparent discs touch. Cross the long occultation faster.
    const near = Math.min(Math.abs(this.seconds - setTime), Math.abs(this.seconds - riseTime));
    const speed = 26 + 154 * MathUtils.smoothstep(near, 115, 490);
    this.seconds = Math.min(duration, this.seconds + Math.min(dt, 0.1) * speed);
    if (this.seconds === duration) this.playing = false;
  }
  override brief(snapshot = true) {
    const intro =
      'Artemis II, April 6 2026. Illustrated tracking view from Orion using NASA/JPL Horizons geometric positions, spherical Moon, approximate surface orientation, variable zoom and speed. Not a recording. Earth disappears because Orion passes behind the Moon. Offer “show Earthrise”, “pause”, “replay Earthset” or “back to the photo”. ' +
      (this.playing ? 'Playing. ' : 'Paused. ');
    if (!snapshot && this.playing) return intro;
    const s = fromOrion(this.seconds);
    return (
      intro +
      s.utc +
      ' UTC, ' +
      Math.round(s.altitude) +
      ' km above the Moon. Earth is ' +
      (s.limb < -s.angularRadius
        ? 'hidden'
        : s.limb > s.angularRadius
          ? 'clear of the Moon'
          : this.seconds < duration / 2
            ? 'setting'
            : 'rising') +
      '.'
    );
  }
  override command(text: string) {
    const q = text
      .toLowerCase()
      .trim()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '')
      .replace(/^(?:can|could) (?:we|you) /, '');
    if (/^(?:show(?: me| us)? |jump to |go to |watch )?(?:the )?earth ?rise$/.test(q)) {
      this.camera(false);
      this.seek(riseTime);
    } else if (/^(?:show(?: me| us)? |jump to |go to )?(?:the )?earth ?set$/.test(q)) {
      this.camera(false);
      this.seek(setTime);
    } else if (/^(?:play|resume|continue)$/.test(q)) this.play();
    else if (/^(?:pause|stop|hold it there)$/.test(q)) this.playing = false;
    else if (/^(?:replay|restart)$/.test(q) || orionRequest(q)) {
      this.camera(false);
      this.seconds = 0;
      this.play();
    } else if (
      !/^(?:where is earth|what time is it|how high are we|why (?:is earth hidden|did earth disappear))$/.test(
        q,
      )
    )
      return;
    return this.brief();
  }
}
