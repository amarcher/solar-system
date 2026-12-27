import { MathUtils, Quaternion, Vector3 } from 'three';
import { ringFrames, saturnBands, uranusBands } from '../../data/ringBands';
import { cloudShadowAnswer } from './cloudWorld';

// Staged glint below the arc, shared with the headset. Rotate the local
// meridian to reproduce the same light at any initial mesh longitude.
export const uranusSkySun = new Vector3(-.36, .78, .8).normalize();
export const ringLatitude = -Math.PI / 6;

export function uranusSkyFrame(sun: Vector3) {
  const yaw = Math.atan2(sun.x, sun.z) - Math.atan2(uranusSkySun.x, uranusSkySun.z);
  return new Quaternion().setFromAxisAngle(new Vector3(0,1,0), yaw)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0), Math.PI/2 - ringLatitude));
}

export function uranusSkySeason(tilt: number) {
  return Math.acos(uranusSkySun.y / Math.sin(MathUtils.degToRad(tilt)));
}

type RingWorld = 'saturn' | 'uranus';

function crest(world: RingWorld, eye: Vector3, out: Vector3) {
  const radius = world === 'uranus' ? uranusBands.Epsilon[0] : saturnBands['A ring'][1];
  return out.set(eye.x, 0, eye.z).setLength(radius / ringFrames[world].radius).sub(eye).normalize();
}

// Highest point of the chosen circular band is on the observer’s
// meridian. Work in the same rotating frame as the sky shader.
function ringBearing(world: RingWorld, eye: Vector3, heading: Vector3) {
  const up = eye.clone().normalize();
  if (Math.abs(eye.y) < .006) return 'The rings are nearly edge-on here at the equator. Fly away from the equator to open up the arc.';
  const target = world === 'uranus' ? 'Epsilon' : 'The outer edge of the A ring';
  const sight = crest(world, eye, new Vector3());
  const elevation = MathUtils.radToDeg(Math.asin(MathUtils.clamp(up.dot(sight), -1, 1)));
  if (elevation < 1) return target + ' is near or below the horizon from this latitude. Fly toward the equator.';
  const right = heading.clone().cross(up);
  const level = up.clone().cross(right);
  const turn = Math.round(MathUtils.radToDeg(Math.atan2(sight.dot(right), sight.dot(level))));
  const direction = right.lengthSq() < .001 ? 'toward the equator' : Math.abs(turn) < 6 ? 'straight ahead'
    : Math.abs(turn) + '° to your ' + (turn < 0 ? 'left' : 'right');
  return target + ' arches highest ' + direction + ', about ' + Math.round(elevation) + '° above the horizon. Clouds and haze can hide it.';
}

export function ringReading(world: RingWorld, question: string, eye: Vector3, heading?: Vector3) {
  const answer = cloudShadowAnswer(world, question);
  if (answer) return answer;
  if ((world === 'uranus' && /\bsaturn\b/i.test(question)) ||
      (world === 'saturn' && /\buranus\b/i.test(question))) return;
  if (/\bepsilon\b/i.test(question) && world !== 'uranus') return;
  if (heading && /\b(where|which way|how (?:high|far)|look|find|see)\b.*\b(rings?|epsilon)\b/i.test(question))
    return ringBearing(world, eye, heading);
  if (world === 'uranus') {
    if (/\b(rings?|strands?|lines?|arcs?|epsilon)\b/i.test(question))
      return 'The narrow arcs follow the equator of Uranus. Epsilon is the outermost arc we draw here, about 51,149 km from the planet’s center. We use measured radii but make the dark rings wider and brighter so you can see them. Ask where the rings are for directions.';
    return;
  }
  if (!/\b(rings?|gap|dark lane|division|cassini)\b/i.test(question)) return;
  return 'The dark lane between the bright B ring and the outer A ring is the Cassini Division. It contains narrow rings too. The rings circle Saturn’s equator, so their arc changes as you fly. We use measured ring radii with artistic brightness and simulated lighting.';
}

// The web camera can turn independently of the flight path. Keep the
// actual eye and heading in planet coordinates, including after a drag.
export class RingSky {
  readonly eye = new Vector3();
  readonly heading = new Vector3();
  readonly sight = new Vector3();

  readonly world: RingWorld;

  constructor(world: RingWorld) {
    this.world = world;
  }

  observe(up: Vector3, height: number, inverse: Quaternion) {
    this.eye.copy(up).multiplyScalar(height).applyQuaternion(inverse);
    crest(this.world, this.eye, this.sight);
  }

  get visible() {
    return Math.abs(this.eye.y) >= .006 && this.sight.dot(this.eye) >= Math.sin(MathUtils.degToRad(1)) * this.eye.length();
  }

  answer(text: string) {
    if (!this.eye.lengthSq()) return;
    return ringReading(this.world, text, this.eye, this.heading);
  }

  wantsPan(text: string) {
    const target = /^(?:(?:can|could) (?:we|you) )?(?:look (?:at|towards?)|face|turn (?:to|towards?)|show(?: me| us)?) (?:the )?(rings|epsilon(?: ring)?)[.!?]*$/i.exec(text.trim());
    return !!target && (this.world === 'uranus' || target[1].toLowerCase() === 'rings');
  }
}
