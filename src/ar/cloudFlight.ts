import { MathUtils, Matrix4, Matrix3, Quaternion, Vector3 } from 'three';
import { ringFrames, saturnBands, uranusBands } from '../data/ringBands';
import { JovianSky } from './jovianSky';
import { shadowSun, shadowFrame, shadowAltitude, ringShadowRequest } from '../features/pilot/saturnShadow';
import { namedFlight, cloudRequest } from '../voice/guideRequests';
import { cloudShadowAnswer, weather } from '../features/pilot/cloudWorld';

export const cloudNames = { jupiter: 'Jupiter', saturn: 'Saturn', neptune: 'Neptune', uranus: 'Uranus' } as const;
type FlightWorld = keyof typeof cloudNames;
export function hasCloudFlight(id?: string | null): id is FlightWorld {
  return !!id && Object.hasOwn(cloudNames, id);
}

export type CloudAction = FlightWorld | 'shadow' | 'fly' | 'hover' | 'high' | 'low' | 'back' | 'pause' | 'resume';

export function cloudAction(
  message: string,
  inside: boolean,
  focus?: string | null,
): CloudAction | undefined {
  const target = namedFlight(message);
  if (hasCloudFlight(target)) return target;
  if (hasCloudFlight(focus) && cloudRequest(message, focus)) return focus;
  if (!inside) return;
  const text = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^please /, '');
  if (focus === 'saturn' && ringShadowRequest(text)) return 'shadow';
  if (/^(?:start flying|fly|fly forward|keep flying)$/.test(text)) return 'fly';
  if (/^(?:stop|hover|stop flying|hold position)$/.test(text)) return 'hover';
  if (/^(?:go higher|fly higher|rise|rise above the clouds|climb)$/.test(text)) return 'high';
  if (/^(?:go lower|fly lower|descend|descend into the clouds|dive)$/.test(text)) return 'low';
  if (/^(?:go )?back(?: to (?:orbit|the model))?$/.test(text) ||
      (hasCloudFlight(focus) && (text === 'back to ' + focus || text === 'go back to ' + focus))) return 'back';
  if (/^(?:pause|freeze)(?: the clouds)?$/.test(text)) return 'pause';
  if (/^(?:resume|play)(?: the clouds)?$/.test(text)) return 'resume';
}

// Reference space stays level. Only the local planet frame is transported
// around the sphere. Capture a course once so looking sideways never steers.
export class CloudFlight {
  readonly sky?: JovianSky;
  readonly frame = new Matrix3();
  readonly eye = new Vector3();
  readonly sun = new Vector3(-0.43, 0.78, 0.46).normalize();
  private readonly turn = new Quaternion();
  private readonly axis = new Vector3();
  private readonly step = new Quaternion();
  private shadowVisit = false;
  get onShadowRoute() { return this.shadowVisit; }
  private speed = 0;
  moving = false;
  paused = false;
  height = 0.017;
  target = 0.017;
  seconds = 0;

  private readonly matrix = new Matrix4();
  readonly anchor: Vector3;
  readonly reduced: boolean;
  readonly world: FlightWorld;
  constructor(anchor: Vector3, forward: Vector3, reduced: boolean, world: FlightWorld = 'jupiter') {
    this.world = world;
    this.anchor = anchor;
    this.reduced = reduced;
    const yaw = Math.atan2(forward.x, -forward.z);
    // Face north from 30° south so the main rings clear the horizon.
    // Look east and a little north into the rising arc of the moons.
    if (world === 'jupiter') this.sky = new JovianSky();
    const latitude = world === 'saturn' || world === 'uranus' ? -Math.PI / 6 : this.sky ? MathUtils.degToRad(-24) : 0;
    if (world === 'saturn') this.sun.copy(shadowSun);
    // Stage the glint just below the ring arc. This is not a dated sky.
    if (world === 'uranus') this.sun.set(-.46, .78, .8).normalize();
    this.turn
      .setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2 - latitude)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw - (this.sky ? MathUtils.degToRad(68) : 0)));
    this.advance(0);
  }

  command(action: Exclude<CloudAction, FlightWorld | 'back'>, forward: Vector3) {
    if (action === 'shadow') {
      if (this.world !== 'saturn') return false;
      this.turn.copy(shadowFrame(this.sun, Math.atan2(forward.x, -forward.z)));
      this.shadowVisit = true;
      this.moving = false;
      this.speed = 0;
      this.height = this.target = shadowAltitude;
      this.advance(0);
    } else if (action === 'fly') {
      if (this.moving || Math.hypot(forward.x, forward.z) < 0.1) return false;
      this.axis.set(forward.z, 0, -forward.x).normalize();
      this.moving = true;
      this.paused = false;
    } else if (action === 'hover' || action === 'pause') {
      this.moving = false;
      this.speed = 0;
      this.target = this.height;
      if (action === 'pause') this.paused = true;
    } else if (action === 'resume') this.paused = false;
    else {
      this.target = action === 'high' ? 0.031 : 0.013;
      if (this.reduced || this.paused) this.height = this.target;
    }
    return true;
  }

  advance(delta: number) {
    const dt = this.paused ? 0 : Math.min(delta, 0.05);
    if (!this.reduced) this.seconds += dt;
    this.height = MathUtils.damp(this.height, this.target, 1.18, dt);
    if (this.moving) {
      this.speed = MathUtils.damp(this.speed, 0.006, 2.3, dt);
      this.turn.multiply(this.step.setFromAxisAngle(this.axis, this.speed * dt)).normalize();
    }
    this.frame.setFromMatrix4(this.matrix.makeRotationFromQuaternion(this.turn));
    this.eye.set(0, 1 + this.height, 0).applyQuaternion(this.turn);
    this.sky?.update(this.eye,this.sun,this.seconds);
  }

  get name() { return cloudNames[this.world]; }

  moonReading(question: string, heading: Vector3) {
    if (!this.sky) return;
    const text = question.toLowerCase().trim().replace(/^(?:hey )?stella,? /, '').replace(/[?.!]+$/, '');
    const named = text.match(/^where is (io|europa|ganymede|callisto)$/);
    if (named || /^(?:(?:which|what) moons (?:can (?:i|we) see|are (?:up|visible|those|these|overhead|in the sky))|where are the moons|are (?:those|the) moons (?:to scale|real))$/.test(text)) {
      return this.sky.reading(this.eye, heading.clone().applyMatrix3(this.frame), named?.[1]);
    }
  }

  // Highest point of the chosen circular band is on the observer’s
  // meridian. Work in the same rotating frame as the sky shader.
  private ringBearing(world: 'saturn' | 'uranus', heading: Vector3) {
    const up = this.eye.clone().normalize();
    if (Math.abs(this.eye.y) < .006) return 'The rings are nearly edge-on here at the equator. Fly away from the equator to open up the arc.';
    const radius = world === 'uranus' ? uranusBands.Epsilon[0] : saturnBands['A ring'][1];
    const target = world === 'uranus' ? 'Epsilon' : 'The outer edge of the A ring';
    const sight = new Vector3(up.x, 0, up.z).setLength(radius / ringFrames[world].radius).sub(this.eye).normalize();
    const elevation = MathUtils.radToDeg(Math.asin(MathUtils.clamp(up.dot(sight), -1, 1)));
    if (elevation < 1) return target + ' is near or below the horizon from this latitude. Fly toward the equator.';
    const right = heading.clone().applyMatrix3(this.frame).cross(up);
    const level = up.clone().cross(right);
    const turn = Math.round(MathUtils.radToDeg(Math.atan2(sight.dot(right), sight.dot(level))));
    const direction = right.lengthSq() < .001 ? 'toward the equator' : Math.abs(turn) < 6 ? 'straight ahead'
      : Math.abs(turn) + '° to your ' + (turn < 0 ? 'left' : 'right');
    return target + ' arches highest ' + direction + ', about ' + Math.round(elevation) + '° above the horizon. Clouds and haze can hide it.';
  }

  ringReading(question: string, heading?: Vector3) {
    const answer = cloudShadowAnswer(this.world, question);
    if (answer) return answer;
    if (this.world !== 'saturn' && this.world !== 'uranus') return;
    if (/\bepsilon\b/i.test(question) && this.world !== 'uranus') return;
    if (heading && /\b(where|which way|how (?:high|far)|look|find|see)\b.*\b(rings?|epsilon)\b/i.test(question))
      return this.ringBearing(this.world, heading);
    if (this.world === 'uranus') {
      if (/\b(rings?|strands?|lines?|arcs?|epsilon)\b/i.test(question))
        return 'The narrow arcs follow the equator of Uranus. Epsilon is the outermost arc we draw here, about 51,149 km from the planet’s center. We use measured radii but make the dark rings wider and brighter so you can see them. Ask where the rings are for directions.';
      return;
    }
    if (!/\b(rings?|gap|dark lane|division|cassini)\b/i.test(question)) return;
    return 'The dark lane between the bright B ring and the outer A ring is the Cassini Division. It contains narrow rings too. The rings circle Saturn’s equator, so their arc changes as you fly. We use measured ring radii with artistic brightness and simulated lighting.';
  }

  brief() {
    const site = this.world === 'uranus'
      ? ' You arrived facing the equator from 30 degrees south. The narrow rings are widened and brightened. Offer “Where are the rings?” for directions from your current heading.'
      : this.world !== 'saturn' ? '' : this.shadowVisit
      ? ' You arrived above the northern clouds. Look slightly down for a bright stripe between shadows. Fly on your arrival heading to cross it. Offer “show me Cassini’s photo” to see the observation.'
      : ' You arrived facing the equator from 30 degrees south. Offer “show me the ring shadows” for a stationary view from the other hemisphere.';
    return (
      '[VR · ' + this.name + ' clouds] ' +
      (this.paused ? 'Paused.' : this.moving ? 'Flying on a fixed bearing.' : 'Hovering.') +
      (this.target > this.height + 0.001
        ? ' Rising.'
        : this.target < this.height - 0.001
          ? ' Descending.'
          : this.height > 0.024
            ? ' Above the main cloud banks.'
            : ' Among the clouds.') +
      ' ' + weather[this.world].brief +
      site + ' This is an artist’s impression. Heights, colors, light and speed are illustrative. There is no solid landing surface. Offer “start flying”, “hover”, “rise above the clouds”, “descend” or “go back”.' +
      (this.world === 'jupiter' ? ' The Galilean moons follow staged circular orbits with disks enlarged 14 times. Offer “Which moons are up?” for current directions. Point and pinch or pull the trigger on a visible moon, or say “focus on Io” for an orbital view. Back returns here in a hover. Ask “How hard are Io and Europa pulling on each other?” or “Show the pull between Io and Europa” for a paused overhead comparison. Offer “show lightning” for an illustrated glow and “hide lightning” to clear it.'
        : ' The distant Sun is drawn as a small glint enlarged for visibility.') +
      ' Face a direction before starting. Looking around never steers. The visitor can enable imagined wind with the speaker icon, or ask to mute it.' +
      (this.reduced ? ' Cloud drift is off for reduced motion.' : '')
    );
  }
}
